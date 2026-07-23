import asyncio
import re
import time
from html import unescape
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from app.scraping.base import ScrapingAdapter, PageContent, FormResult

EMAIL_PATTERN = re.compile(
    r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE
)
PHONE_PATTERN = re.compile(
    r"(?<!\d)(?:\+\d{1,3}[\s().-]*)?(?:\d[\s().-]*){7,14}\d(?!\d)"
)

def extract_contacts(soup: BeautifulSoup, base_url: str, text: str) -> dict:
    emails = sorted(set(EMAIL_PATTERN.findall(text)))[:8]
    phones = []
    for match in PHONE_PATTERN.findall(text):
        cleaned = re.sub(r"\s+", " ", match).strip(" .-")
        digits = re.sub(r"\D", "", cleaned)
        if 8 <= len(digits) <= 16 and cleaned not in phones:
            phones.append(cleaned)

    contact_pages: list[str] = []
    messaging_links: list[str] = []
    for anchor in soup.find_all("a", href=True):
        href = str(anchor["href"]).strip()
        label = anchor.get_text(" ", strip=True).casefold()
        absolute = urljoin(base_url, href)
        if any(token in label or token in href.casefold() for token in ["contact", "inquiry", "enquiry", "rfq"]):
            if absolute.startswith(("http://", "https://")) and absolute not in contact_pages:
                contact_pages.append(absolute)
        if any(token in href.casefold() for token in ["wa.me", "whatsapp", "wechat", "zalo.me"]):
            if absolute not in messaging_links:
                messaging_links.append(absolute)
                
    return {
        "emails": emails,
        "phones": phones[:8],
        "contact_pages": contact_pages[:5],
        "messaging_links": messaging_links[:5],
    }

def html_to_visible_text(soup: BeautifulSoup, limit: int) -> str:
    for tag in soup(["script", "style", "noscript", "svg", "canvas", "template"]):
        tag.decompose()
    chunks = []
    for element in soup.select("h1, h2, h3, h4, p, li, td, th, address"):
        value = " ".join(element.get_text(" ", strip=True).split())
        if value and value not in chunks:
            chunks.append(value)
        if sum(len(item) for item in chunks) >= limit:
            break
    return unescape("\n".join(chunks))[:limit]

class HttpxAdapter(ScrapingAdapter):
    """
    Extremely fast, cheap HTTP-only scraper.
    Pulls raw HTML, extracts visible text, and parses contact info.
    """
    def __init__(self, max_text_len: int = 15000):
        self.max_text_len = max_text_len
        self.headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        }

    async def scrape_page(self, url: str) -> PageContent:
        t0 = time.time()
        
        async with httpx.AsyncClient(headers=self.headers, timeout=15.0, follow_redirects=True) as client:
            try:
                response = await client.get(url)
            except Exception as e:
                return PageContent(
                    url=url, html=None, text="", title="",
                    meta={"error": str(e)}, links=[], images=[], structured_data=None,
                    scrape_time_ms=int((time.time() - t0) * 1000)
                )
            
        content_type = response.headers.get("content-type", "")
        if "text/html" not in content_type.lower():
            return PageContent(
                url=str(response.url), html=None, text="", title="",
                meta={"error": f"Unsupported content type: {content_type}"},
                links=[], images=[], structured_data=None,
                scrape_time_ms=int((time.time() - t0) * 1000)
            )

        soup = BeautifulSoup(response.text, "html.parser")
        
        title = ""
        if soup.title and soup.title.get_text(strip=True):
            title = soup.title.get_text(" ", strip=True)
            
        meta = soup.find("meta", attrs={"name": re.compile("^description$", re.I)})
        meta_description = str(meta.get("content", "")).strip() if meta else ""
        
        visible_text = html_to_visible_text(soup, self.max_text_len)
        
        combined_text = "\n".join(part for part in [title, meta_description, visible_text] if part)
        combined_text = combined_text[:self.max_text_len]
        
        contacts = extract_contacts(soup, str(response.url), combined_text)

        return PageContent(
            url=str(response.url),
            html=response.text,
            text=combined_text,
            title=title,
            meta={"contacts": contacts, "meta_description": meta_description},
            links=[],
            images=[],
            structured_data=None,
            scrape_time_ms=int((time.time() - t0) * 1000)
        )

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        from app.scraping.base import FormResult
        return FormResult(success=False, screenshot=None, error="HttpxAdapter does not support filling forms.")

    async def screenshot(self, url: str) -> bytes:
        raise NotImplementedError("HttpxAdapter does not support screenshots.")
