from __future__ import annotations
import time
import asyncio
from app.scraping.base import ScrapingAdapter, PageContent, FormResult
from app.core.config import settings

class DecodoAdapter(ScrapingAdapter):
    """Scraping adapter using Decodo Scraper API."""

    def __init__(self):
        if not settings.DECODO_API_KEY:
            raise RuntimeError(
                "DECODO_API_KEY is not set. "
                "Add it to your .env file or environment before starting the server."
            )
        self._api_key = settings.DECODO_API_KEY

    async def scrape_page(self, url: str) -> PageContent:
        start = time.time()
        api_key = self._api_key

        def _sync_request():
            import requests
            api_url = "https://scraper-api.decodo.com/v2/scrape"
            payload = {
                "url": url,
                "proxy_pool": "premium",
                "headless": "html"
            }
            headers = {
                "accept": "application/json",
                "content-type": "application/json",
                "authorization": f"Basic {api_key}"
            }
            response = requests.post(api_url, json=payload, headers=headers, timeout=25)
            response.raise_for_status()
            return response.json()
            
        try:
            data = await asyncio.to_thread(_sync_request)
            # The API returns a JSON. We need to parse out the HTML.
            html_content = None
            if "results" in data and len(data["results"]) > 0:
                html_content = data["results"][0].get("content")
            
            if not html_content:
                html_content = str(data)
            
            # Simple text extraction (fallback)
            text_content = html_content[:5000] if html_content else ""
            
            end = time.time()
            return PageContent(
                url=url,
                html=html_content,
                text=text_content,
                title="Decodo Scrape Result",
                meta={},
                links=[],
                images=[],
                structured_data=None,
                scrape_time_ms=int((end - start) * 1000)
            )
        except Exception as e:
            end = time.time()
            return PageContent(
                url=url,
                html=None,
                text=f"Error scraping with Decodo: {e}",
                title="Error",
                meta={},
                links=[],
                images=[],
                structured_data=None,
                scrape_time_ms=int((end - start) * 1000)
            )

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        raise NotImplementedError("DecodoAdapter cannot fill forms")

    async def screenshot(self, url: str) -> bytes:
        # Currently not supported via Decodo HTML endpoint in this snippet
        return b""
