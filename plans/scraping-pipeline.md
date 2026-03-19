# Scraping Pipeline

## Overview

The scraping pipeline processes direct product links in parallel using an adapter pattern that supports three different scraping backends.

## Adapter Pattern

```
ScrapingAdapter (ABC)
  |
  |-- Crawl4AIAdapter      (tried first - free, fast)
  |-- BrowserBaseAdapter    (tried second - cloud browser, JS-heavy)
  |-- ComputerUseAdapter    (tried last - expensive, complex sites)
```

### Base Interface

```python
# backend/app/scraping/base.py
class ScrapingAdapter(ABC):
    @abstractmethod
    async def scrape_page(self, url: str) -> PageContent: ...

    @abstractmethod
    async def fill_form(self, url: str, fields: dict) -> FormResult: ...

    @abstractmethod
    async def screenshot(self, url: str) -> bytes: ...

class PageContent(BaseModel):
    url: str
    html: str | None
    text: str
    title: str
    meta: dict
    links: list[str]
    images: list[str]
    structured_data: dict | None   # JSON-LD / schema.org if present
    scrape_time_ms: int
```

### AdapterFactory

```python
# backend/app/scraping/adapter_factory.py
class AdapterFactory:
    """Tries adapters in priority order. Falls back on failure."""

    def __init__(self):
        self.adapters: list[ScrapingAdapter] = [
            Crawl4AIAdapter(),
            BrowserBaseAdapter(),
            ComputerUseAdapter(),
        ]

    async def scrape(self, url: str) -> tuple[PageContent, str]:
        """Returns (content, adapter_name_used)"""
        for adapter in self.adapters:
            try:
                content = await adapter.scrape_page(url)
                if content.text and len(content.text) > 100:
                    return content, adapter.__class__.__name__
            except Exception:
                continue
        raise ScrapingError(f"All adapters failed for {url}")
```

## Adapter Implementations

### Crawl4AIAdapter
- **File**: `backend/app/scraping/crawl4ai_adapter.py`
- **Cost**: Free (open source)
- **Strengths**: Fast, lightweight, good for static/simple pages
- **Weaknesses**: Can't handle heavy JS rendering, captchas
- **Library**: `crawl4ai` Python package

### BrowserBaseAdapter
- **File**: `backend/app/scraping/browserbase_adapter.py`
- **Cost**: Paid (cloud browser sessions)
- **Strengths**: Full browser rendering, handles JS-heavy sites
- **Weaknesses**: Slower, costs per session
- **API**: BrowserBase REST API for browser session management

### ComputerUseAdapter
- **File**: `backend/app/scraping/computer_use_adapter.py`
- **Cost**: Expensive (Anthropic API)
- **Strengths**: Can handle captchas, multi-step navigation, complex UIs
- **Weaknesses**: Slowest, most expensive
- **API**: Anthropic Computer Use API

## Parallel Scraping Flow

For N direct_product URLs (typically 30-50):

1. Limit concurrency with `asyncio.Semaphore(10)`
2. For each URL:
   a. `AdapterFactory.scrape(url)` -> `PageContent`
   b. `ScraperAgent` analyzes `PageContent`:
      - Extracts product name, specs, price, images
      - Extracts seller name, contact info
      - Computes `match_score` vs requirement
   c. `ScraperAgent` researches seller:
      - Searches "{seller_name} reviews"
      - Checks domain signals
      - Looks for scam indicators
      - Computes `reliability_score`
   d. Upsert Seller (deduplicate by domain)
   e. Insert Product
   f. Emit SSE event: `product_found`
3. On all URLs processed, emit `pipeline_complete`

## Retry Policy

- On adapter failure: try next adapter in chain
- All adapters failed: mark product as `scrape_status=failed`, continue pipeline
- No retries for individual adapters (fallback chain serves as retry)

## Seller Reliability Research

For each seller found during scraping:

```python
async def check_seller_reputation(seller_name: str, domain: str) -> ReliabilityReport:
    # 1. Search for reviews: "{seller_name} reviews"
    # 2. Check if domain is on known B2B platforms (IndiaMart, TradeIndia)
    # 3. Look for GST registration
    # 4. Check domain age heuristics
    # 5. Aggregate into reliability score

class ReliabilityReport(BaseModel):
    reviews_count: int
    avg_rating: float | None
    platform_verified: bool
    business_age_years: int | None
    has_gst: bool
    scam_indicators: list[str]
    positive_signals: list[str]
    final_score: float              # 0.0 to 1.0
```
