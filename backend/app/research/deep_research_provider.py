from __future__ import annotations
import asyncio
import logging
import time
from google import genai
from pydantic import BaseModel
from app.core.config import settings

logger = logging.getLogger(__name__)

_AGENT = "deep-research-preview-04-2026"
_POLL_INTERVAL_S = 10
# The agent itself caps at 60 min; we give up a bit earlier so the caller's
# background task can't run forever if the API stalls.
_MAX_WAIT_S = 45 * 60


class Citation(BaseModel):
    url: str | None = None
    title: str | None = None


class DeepResearchReport(BaseModel):
    query: str
    status: str  # "completed" | "failed" | "timeout"
    report_text: str | None = None
    citations: list[Citation] = []
    error: str | None = None
    elapsed_ms: int = 0


class DeepResearchProvider:
    """Wraps the Gemini Deep Research agent (Interactions API).

    Unlike ScrapingAdapter/SearchProvider, this takes a natural-language research
    query (not a URL), does its own web discovery via Google Search, and returns
    a synthesized, cited report over minutes rather than seconds. Callers must
    always run this as a background task — never await it inline in a
    request/response or per-URL scraping path.
    """

    def __init__(self):
        api_key = settings.GEMINI_DEEP_RESEARCH_API_KEY or settings.GEMINI_API_KEY
        self._client = genai.Client(api_key=api_key)

    async def research(self, query: str) -> DeepResearchReport:
        start = time.time()
        try:
            interaction = await self._client.aio.interactions.create(
                input=query,
                agent=_AGENT,
                background=True,
            )
        except Exception as exc:
            logger.error("DeepResearch: failed to start query=%r: %s", query, exc)
            return DeepResearchReport(query=query, status="failed", error=str(exc))

        interaction_id = interaction.id
        logger.info("DeepResearch: started id=%s query=%r", interaction_id, query)

        while True:
            elapsed_s = time.time() - start
            if elapsed_s > _MAX_WAIT_S:
                logger.warning("DeepResearch: timed out id=%s after %.0fs", interaction_id, elapsed_s)
                return DeepResearchReport(
                    query=query, status="timeout", elapsed_ms=int(elapsed_s * 1000),
                )

            try:
                interaction = await self._client.aio.interactions.get(interaction_id)
            except Exception as exc:
                logger.warning("DeepResearch: poll failed id=%s: %s", interaction_id, exc)
                await asyncio.sleep(_POLL_INTERVAL_S)
                continue

            if interaction.status == "completed":
                elapsed_ms = int((time.time() - start) * 1000)
                text, citations = _parse_result(interaction)
                logger.info(
                    "DeepResearch: completed id=%s elapsed_ms=%d chars=%d citations=%d",
                    interaction_id, elapsed_ms, len(text), len(citations),
                )
                return DeepResearchReport(
                    query=query, status="completed", report_text=text,
                    citations=citations, elapsed_ms=elapsed_ms,
                )

            if interaction.status == "failed":
                elapsed_ms = int((time.time() - start) * 1000)
                logger.error("DeepResearch: failed id=%s error=%s", interaction_id, interaction.error)
                return DeepResearchReport(
                    query=query, status="failed", error=str(interaction.error), elapsed_ms=elapsed_ms,
                )

            await asyncio.sleep(_POLL_INTERVAL_S)


def _parse_result(interaction) -> tuple[str, list[Citation]]:
    """Best-effort extraction of report text + citations.

    Verified against a real completed interaction (2026-07-09):
    - The final consolidated report is on the top-level `output_text` field,
      NOT necessarily on the last step (the last step's text block can be the
      final report, but earlier steps may hold intermediate drafts, and any
      of those steps may carry an image block alongside/instead of text).
    - Citations are per-text-block `annotations` of type "url_citation"
      (url + start_index/end_index into THAT block's text, no title) — and
      they are commonly attached to an earlier draft step, not the step whose
      text became the final `output_text`. So citations must be collected by
      scanning every step's content blocks, not just the last one.

    Defensive by design: the Interactions API is in preview and this shape
    may still shift between SDK versions.
    """
    text = getattr(interaction, "output_text", None) or ""
    if not text:
        try:
            parts = [
                block.text
                for step in interaction.steps
                for block in step.content
                if getattr(block, "type", None) == "text" and getattr(block, "text", None)
            ]
            text = "".join(parts)
        except Exception as exc:
            logger.warning("DeepResearch: failed to parse fallback text: %s", exc)

    citations: list[Citation] = []
    seen_urls: set[str] = set()
    try:
        for step in interaction.steps:
            for block in step.content:
                for ann in getattr(block, "annotations", None) or []:
                    if getattr(ann, "type", None) != "url_citation":
                        continue
                    url = getattr(ann, "url", None)
                    if url and url not in seen_urls:
                        seen_urls.add(url)
                        citations.append(Citation(url=url, title=getattr(ann, "title", None)))
    except Exception as exc:
        logger.warning("DeepResearch: failed to parse citations: %s", exc)

    return text, citations
