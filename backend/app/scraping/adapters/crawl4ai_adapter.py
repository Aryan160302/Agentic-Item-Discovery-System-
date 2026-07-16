from __future__ import annotations
import time
from app.scraping.base import ScrapingAdapter, PageContent, FormResult

class Crawl4AIAdapter(ScrapingAdapter):
    """Fast, free, local scraping adapter using crawl4ai."""
    
    async def scrape_page(self, url: str) -> PageContent:
        try:
            from crawl4ai import AsyncWebCrawler
        except Exception as e:
            raise RuntimeError(f"crawl4ai requires Python 3.10+ (Current error: {e})")
            
        start = time.time()
        async with AsyncWebCrawler(verbose=True) as crawler:
            result = await crawler.arun(url=url)
            
            return PageContent(
                url=url,
                html=result.html,
                text=result.markdown,
                title=result.metadata.get('title', ''),
                meta=result.metadata,
                links=[],  # Could extract from result.links
                images=[], # Could extract from result.media
                structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000)
            )

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        # Crawl4AI isn't built for interactive form filling
        raise NotImplementedError("Crawl4AIAdapter cannot fill forms")

    async def screenshot(self, url: str) -> bytes:
        try:
            from crawl4ai import AsyncWebCrawler
        except Exception:
            raise RuntimeError("crawl4ai requires Python 3.10+")
            
        async with AsyncWebCrawler(verbose=True) as crawler:
            result = await crawler.arun(url=url, screenshot=True)
            if result.screenshot:
                import base64
                return base64.b64decode(result.screenshot)
            return b""
