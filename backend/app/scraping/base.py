from __future__ import annotations
from abc import ABC, abstractmethod
from pydantic import BaseModel

class FormResult(BaseModel):
    success: bool
    screenshot: bytes | None
    error: str | None

class PageContent(BaseModel):
    url: str
    html: str | None
    text: str
    title: str
    meta: dict
    links: list[str]
    images: list[str]
    structured_data: dict | None
    scrape_time_ms: int

class ScrapingAdapter(ABC):
    @abstractmethod
    async def scrape_page(self, url: str) -> PageContent:
        pass

    @abstractmethod
    async def fill_form(self, url: str, fields: dict) -> FormResult:
        pass

    @abstractmethod
    async def screenshot(self, url: str) -> bytes:
        pass
