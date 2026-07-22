from __future__ import annotations
import asyncio
import logging
import time
from browserbase import Browserbase
from app.scraping.base import ScrapingAdapter, PageContent, FormResult
from app.core.config import settings

logger = logging.getLogger(__name__)


class BrowserBaseAdapter(ScrapingAdapter):
    """Cloud browser adapter using Browserbase. Good for JS-heavy sites."""

    def __init__(self):
        self.bb = Browserbase(api_key=settings.BROWSERBASE_API_KEY)

    def _release_session(self, session_id: str) -> None:
        """Best-effort session release — current SDK exposes this as an update()
        call with status=REQUEST_RELEASE, not a dedicated complete() method."""
        try:
            self.bb.sessions.update(
                session_id,
                status="REQUEST_RELEASE",
                project_id=settings.BROWSERBASE_PROJECT_ID,
            )
        except Exception as exc:
            logger.debug("BrowserBaseAdapter: session release failed (non-fatal): %s", exc)

    async def scrape_page(self, url: str) -> PageContent:
        start = time.time()

        try:
            from playwright.async_api import async_playwright
        except ImportError:
            return PageContent(
                url=url, html=None, text="", title="",
                meta={"error": "playwright not installed", "adapter": "BrowserBaseAdapter"},
                links=[], images=[], structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000),
            )

        if not settings.BROWSERBASE_API_KEY or not settings.BROWSERBASE_PROJECT_ID:
            return PageContent(
                url=url, html=None, text="", title="",
                meta={"error": "BrowserBase credentials not configured", "adapter": "BrowserBaseAdapter"},
                links=[], images=[], structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000),
            )

        def _create_session():
            return self.bb.sessions.create(project_id=settings.BROWSERBASE_PROJECT_ID)

        session = await asyncio.to_thread(_create_session)

        try:
            async with async_playwright() as p:
                browser = await p.chromium.connect_over_cdp(session.connect_url)
                ctx = browser.contexts[0] if browser.contexts else await browser.new_context()
                page = ctx.pages[0] if ctx.pages else await ctx.new_page()

                await page.goto(url, wait_until="networkidle", timeout=30_000)
                text = await page.inner_text("body")
                title = await page.title()
                await browser.close()

                return PageContent(
                    url=url,
                    html=None,
                    text=text or "",
                    title=title or "",
                    meta={},
                    links=[],
                    images=[],
                    structured_data=None,
                    scrape_time_ms=int((time.time() - start) * 1000),
                )
        except Exception as exc:
            logger.error("BrowserBaseAdapter: error scraping %s: %s", url, exc)
            return PageContent(
                url=url, html=None, text="", title="",
                meta={"error": str(exc), "adapter": "BrowserBaseAdapter"},
                links=[], images=[], structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000),
            )
        finally:
            await asyncio.to_thread(self._release_session, session.id)

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        try:
            from playwright.async_api import async_playwright
        except ImportError:
            return FormResult(success=False, screenshot=None, error="playwright not installed")

        if not settings.BROWSERBASE_API_KEY or not settings.BROWSERBASE_PROJECT_ID:
            return FormResult(success=False, screenshot=None, error="BrowserBase credentials not configured")

        def _create_session():
            return self.bb.sessions.create(project_id=settings.BROWSERBASE_PROJECT_ID)

        session = await asyncio.to_thread(_create_session)

        try:
            async with async_playwright() as p:
                browser = await p.chromium.connect_over_cdp(session.connect_url)
                ctx = browser.contexts[0] if browser.contexts else await browser.new_context()
                page = ctx.pages[0] if ctx.pages else await ctx.new_page()

                await page.goto(url, wait_until="networkidle", timeout=30_000)

                for field_key, value in fields.items():
                    # Try locators in preference order: label > name attr > id attr > placeholder
                    candidates = [
                        page.get_by_label(field_key),
                        page.locator(f"[name='{field_key}']"),
                        page.locator(f"#{field_key}"),
                        page.get_by_placeholder(field_key),
                    ]
                    filled = False
                    for loc in candidates:
                        try:
                            if await loc.count() > 0:
                                await loc.first.fill(str(value), timeout=5_000)
                                filled = True
                                break
                        except Exception:
                            continue
                    if not filled:
                        logger.warning("fill_form: could not find field %r on %s", field_key, url)

                # Submit: prefer an explicit submit button, fallback to Enter key
                try:
                    submit_loc = page.locator(
                        "button[type='submit'], input[type='submit'], [role='button'][type='submit']"
                    )
                    if await submit_loc.count() > 0:
                        await submit_loc.first.click(timeout=5_000)
                    else:
                        await page.keyboard.press("Enter")
                    await page.wait_for_load_state("networkidle", timeout=10_000)
                except Exception as exc:
                    logger.warning("fill_form: submit step failed for %s: %s", url, exc)

                confirmation = await page.inner_text("body")
                await browser.close()
                return FormResult(success=True, screenshot=None, error=None)

        except Exception as exc:
            logger.error("fill_form error for %s: %s", url, exc)
            return FormResult(success=False, screenshot=None, error=str(exc))
        finally:
            await asyncio.to_thread(self._release_session, session.id)

    async def screenshot(self, url: str) -> bytes:
        try:
            from playwright.async_api import async_playwright
        except ImportError:
            return b""

        if not settings.BROWSERBASE_API_KEY or not settings.BROWSERBASE_PROJECT_ID:
            return b""

        def _create_session():
            return self.bb.sessions.create(project_id=settings.BROWSERBASE_PROJECT_ID)

        session = await asyncio.to_thread(_create_session)

        try:
            async with async_playwright() as p:
                browser = await p.chromium.connect_over_cdp(session.connect_url)
                ctx = browser.contexts[0] if browser.contexts else await browser.new_context()
                page = ctx.pages[0] if ctx.pages else await ctx.new_page()
                await page.goto(url, wait_until="networkidle", timeout=30_000)
                data = await page.screenshot(full_page=True)
                await browser.close()
                return data
        finally:
            await asyncio.to_thread(self._release_session, session.id)
