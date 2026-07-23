from __future__ import annotations
import logging
import time
from app.scraping.base import ScrapingAdapter, PageContent, FormResult
from app.core.config import settings

logger = logging.getLogger(__name__)

class GeminiAdapter(ScrapingAdapter):
    """Fallback adapter using Gemini to fetch and extract info when other methods fail."""

    async def scrape_page(self, url: str) -> PageContent:
        start = time.time()
        
        from app.agents.base import create_agent
        from pydantic import BaseModel, Field

        class ExtractionResult(BaseModel):
            page_text: str = Field(description="The main textual content found at the URL.")
            product_name: str | None = Field(default=None)
            part_number: str | None = Field(default=None)
            price: str | None = Field(default=None)
            specifications: dict[str, str] = Field(default_factory=dict)
            availability: str | None = Field(default=None)
            seller_info: dict[str, str] = Field(default_factory=dict)

        agent = create_agent(
            name="gemini_scraper",
            model_type="fast",
            system_prompt=(
                "You are a web extraction assistant. "
                "Fetch the given URL and extract the full visible page text and any product fields. "
                "Return them as a JSON object. Ensure you retrieve the live page content."
            ),
            result_type=ExtractionResult
        )

        try:
            result = await agent.run(f"Extract all product information from this URL: {url}")
            elapsed = int((time.time() - start) * 1000)
            
            product_fields = result.data.model_dump(exclude={"page_text"})
            product_fields = {k: v for k, v in product_fields.items() if v}
            
            return PageContent(
                url=url,
                html=None,
                text=result.data.page_text,
                title=result.data.product_name or "",
                meta={"adapter": "GeminiAdapter"},
                links=[],
                images=[],
                structured_data=product_fields if product_fields else None,
                scrape_time_ms=elapsed,
            )
        except Exception as exc:
            logger.error("GeminiAdapter: error scraping %s: %s", url, exc)
            return PageContent(
                url=url,
                html=None,
                text="",
                title="",
                meta={"error": str(exc), "adapter": "GeminiAdapter"},
                links=[],
                images=[],
                structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000),
            )

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        from app.scraping.base import FormResult
        return FormResult(success=False, screenshot=None, error="GeminiAdapter does not support filling forms.")

    async def screenshot(self, url: str) -> bytes:
        raise NotImplementedError("GeminiAdapter does not support screenshots.")
