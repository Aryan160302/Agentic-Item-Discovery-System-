from __future__ import annotations
import asyncio
import logging
import time
from browserbase import Browserbase
from app.scraping.base import ScrapingAdapter, PageContent, FormResult
from app.core.config import settings

logger = logging.getLogger(__name__)


def _bb_connect_url(api_key: str, session_id: str) -> str:
    return f"wss://connect.browserbase.com?apiKey={api_key}&sessionId={session_id}"


class BrowserBaseAdapter(ScrapingAdapter):
    """Cloud browser adapter using Browserbase. Good for JS-heavy sites."""

    def __init__(self):
        self.bb = Browserbase(api_key=settings.BROWSERBASE_API_KEY)

    async def scrape_page(self, url: str) -> PageContent:
        start = time.time()

        def _sync_scrape():
            session = self.bb.sessions.create(project_id=settings.BROWSERBASE_PROJECT_ID)
            try:
                result = self.bb.helpers.load(url, text_content=True, session_id=session.id)
                return result
            finally:
                try:
                    self.bb.sessions.complete(session.id)
                except Exception:
                    pass

        text = await asyncio.to_thread(_sync_scrape)

        return PageContent(
            url=url,
            html=None,
            text=text or "",
            title="",
            meta={},
            links=[],
            images=[],
            structured_data=None,
            scrape_time_ms=int((time.time() - start) * 1000),
        )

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
        connect_url = _bb_connect_url(settings.BROWSERBASE_API_KEY, session.id)

        try:
            async with async_playwright() as p:
                browser = await p.chromium.connect_over_cdp(connect_url)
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
            await asyncio.to_thread(self.bb.sessions.complete, session.id)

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
        connect_url = _bb_connect_url(settings.BROWSERBASE_API_KEY, session.id)

        try:
            async with async_playwright() as p:
                browser = await p.chromium.connect_over_cdp(connect_url)
                ctx = browser.contexts[0] if browser.contexts else await browser.new_context()
                page = ctx.pages[0] if ctx.pages else await ctx.new_page()
                await page.goto(url, wait_until="networkidle", timeout=30_000)
                data = await page.screenshot(full_page=True)
                await browser.close()
                return data
        finally:
            await asyncio.to_thread(self.bb.sessions.complete, session.id)
