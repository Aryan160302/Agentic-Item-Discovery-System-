from __future__ import annotations
import asyncio
import logging
import time
import uuid
from urllib.parse import urlparse
from app.scraping.base import ScrapingAdapter, PageContent

logger = logging.getLogger(__name__)

# ComputerUse fires only when cheaper adapters all yielded < this many chars
_MIN_USEFUL_TEXT = 500
# ComputerUse fires only when fewer than this many high-confidence products exist
_HIGH_SCORE_THRESHOLD = 70
_HIGH_SCORE_MIN_COUNT = 3
# Per-adapter hard timeout — a single unresponsive page must never stall the pipeline
_ADAPTER_TIMEOUT_S = 30
# ComputerUse is inherently slower (agentic browser), so it gets a longer ceiling
_COMPUTER_USE_TIMEOUT_S = 60


class ScrapingError(Exception):
    pass


class SessionScrapeContext:
    """Tracks per-session adapter outcomes so the quality gate has signal."""

    def __init__(self, session_id: str | None = None):
        self.session_id = session_id or str(uuid.uuid4())
        # List of match_score values for products found this session
        self.product_scores: list[float] = []

    def record_product_score(self, score: float) -> None:
        self.product_scores.append(score)

    @property
    def high_score_count(self) -> int:
        return sum(1 for s in self.product_scores if s >= _HIGH_SCORE_THRESHOLD)


class AdapterFactory:
    """Tries adapters in priority order with a quality gate before ComputerUse."""

    def __init__(self):
        from app.scraping.adapters.httpx_adapter import HttpxAdapter
        from app.scraping.adapters.crawl4ai_adapter import Crawl4AIAdapter
        from app.scraping.adapters.browserbase_adapter import BrowserBaseAdapter
        from app.scraping.adapters.gemini_adapter import GeminiAdapter
        from app.scraping.adapters.decodo_adapter import DecodoAdapter

        # BrowserBase is intentionally NOT in the scrape fallback chain: its API is
        # burst-rate-limited (HTTP 429 after 5 req/min) and takes 45-57s to fail,
        # which stalls the pipeline. It is retained only for interactive form filling.
        self.browserbase_adapter = BrowserBaseAdapter()
        self._cheap_adapters: list[ScrapingAdapter] = [
            HttpxAdapter(),
            Crawl4AIAdapter(),
            self.browserbase_adapter,
            DecodoAdapter(),
        ]
        self._gemini_adapter = GeminiAdapter()

    async def scrape(
        self,
        url: str,
        ctx: SessionScrapeContext | None = None,
        db=None,
        session_id: str | None = None,
    ) -> tuple[PageContent, str]:
        """
        Fallback sequence: Crawl4AI → BrowserBase → Decodo → (gate) ComputerUse.

        The quality gate only lets ComputerUse run when:
          (a) all cheaper adapters returned < 500 chars, AND
          (b) fewer than 3 products in this session have match_score >= 70.
        """
        domain = _domain(url)
        sid_str = (ctx.session_id if ctx else None) or session_id

        # --- cheap adapters ---
        best_content: PageContent | None = None
        best_len = 0

        for adapter in self._cheap_adapters:
            adapter_name = adapter.__class__.__name__
            t0 = time.time()
            try:
                content = await asyncio.wait_for(
                    adapter.scrape_page(url), timeout=_ADAPTER_TIMEOUT_S
                )
                latency_ms = int((time.time() - t0) * 1000)
                text_len = len(content.text) if content.text else 0

                logger.info(
                    "scrape url=%s adapter=%s outcome=success latency_ms=%d text_len=%d",
                    url, adapter_name, latency_ms, text_len,
                )
                await _record_attempt(
                    db, sid_str, url, domain, adapter_name,
                    success=True, latency_ms=latency_ms, text_length=text_len,
                )

                if text_len > _MIN_USEFUL_TEXT:
                    return content, adapter_name

                # Keep the best partial result
                if text_len > best_len:
                    best_content = content
                    best_len = text_len

            except asyncio.TimeoutError:
                latency_ms = int((time.time() - t0) * 1000)
                logger.warning(
                    "scrape url=%s adapter=%s outcome=timeout latency_ms=%d",
                    url, adapter_name, latency_ms,
                )
                await _record_attempt(
                    db, sid_str, url, domain, adapter_name,
                    success=False, latency_ms=latency_ms, error=f"timeout>{_ADAPTER_TIMEOUT_S}s",
                )
            except Exception as exc:
                latency_ms = int((time.time() - t0) * 1000)
                logger.warning(
                    "scrape url=%s adapter=%s outcome=failure latency_ms=%d error=%s",
                    url, adapter_name, latency_ms, exc,
                )
                await _record_attempt(
                    db, sid_str, url, domain, adapter_name,
                    success=False, latency_ms=latency_ms, error=str(exc),
                )

        # --- quality gate ---
        if ctx is not None and ctx.high_score_count >= _HIGH_SCORE_MIN_COUNT:
            logger.info(
                "scrape url=%s: Gemini gate blocked — session already has %d high-score products",
                url, ctx.high_score_count,
            )
            if best_content:
                return best_content, "BestPartial"
            raise ScrapingError(f"All cheap adapters failed and Gemini gated for {url}")

        # --- Gemini Fallback ---
        cu_name = self._gemini_adapter.__class__.__name__
        t0 = time.time()
        try:
            logger.info("scrape url=%s adapter=%s: escalating to GeminiAdapter", url, cu_name)
            content = await asyncio.wait_for(
                self._gemini_adapter.scrape_page(url), timeout=_COMPUTER_USE_TIMEOUT_S
            )
            latency_ms = int((time.time() - t0) * 1000)
            text_len = len(content.text) if content.text else 0

            logger.info(
                "scrape url=%s adapter=%s outcome=success latency_ms=%d text_len=%d",
                url, cu_name, latency_ms, text_len,
            )
            await _record_attempt(
                db, sid_str, url, domain, cu_name,
                success=bool(text_len > 0), latency_ms=latency_ms, text_length=text_len,
            )

            if text_len > 0:
                return content, cu_name

        except Exception as exc:
            latency_ms = int((time.time() - t0) * 1000)
            logger.error(
                "scrape url=%s adapter=%s outcome=failure latency_ms=%d error=%s",
                url, cu_name, latency_ms, exc,
            )
            await _record_attempt(
                db, sid_str, url, domain, cu_name,
                success=False, latency_ms=latency_ms, error=str(exc),
            )

        if best_content:
            return best_content, "BestPartial"

        raise ScrapingError(f"All adapters failed for {url}")

    async def evaluate_all(self, url: str) -> dict[str, PageContent | str]:
        """Runs ALL adapters concurrently to compare speed and extraction quality."""
        results = {}

        async def run_adapter(adapter: ScrapingAdapter):
            name = adapter.__class__.__name__
            try:
                t0 = time.time()
                content = await adapter.scrape_page(url)
                if content.scrape_time_ms == 0:
                    content.scrape_time_ms = int((time.time() - t0) * 1000)
                return name, content
            except Exception as exc:
                return name, f"Error: {exc}"

        tasks = [run_adapter(a) for a in [*self._cheap_adapters, self._gemini_adapter]]
        completed = await asyncio.gather(*tasks)
        for name, result in completed:
            results[name] = result
        return results


async def _record_attempt(
    db,
    session_id: str | None,
    url: str,
    domain: str | None,
    adapter: str,
    *,
    success: bool,
    latency_ms: int,
    text_length: int | None = None,
    error: str | None = None,
) -> None:
    """Best-effort DB write — never raises."""
    if db is None:
        return
    try:
        from app.models.scrape_attempt import ScrapeAttempt
        row = ScrapeAttempt(
            session_id=uuid.UUID(session_id) if session_id else None,
            url=url,
            domain=domain,
            adapter=adapter,
            success=success,
            latency_ms=latency_ms,
            text_length=text_length,
            error=error,
        )
        db.add(row)
        await db.commit()
    except Exception as exc:
        logger.debug("ScrapeAttempt write failed (non-fatal): %s", exc)


def _domain(url: str) -> str | None:
    try:
        return urlparse(url).netloc.lower().lstrip("www.") or None
    except Exception:
        return None
