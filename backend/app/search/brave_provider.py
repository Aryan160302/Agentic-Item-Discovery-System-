from __future__ import annotations
import asyncio
import logging
import httpx
from app.search.base import SearchProvider, SearchResult
from app.core.config import settings

logger = logging.getLogger(__name__)

_BRAVE_URL = "https://api.search.brave.com/res/v1/web/search"
_TIMEOUT = 10.0
_MAX_RETRIES = 2


class BraveProvider(SearchProvider):
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        if not settings.BRAVE_API_KEY:
            raise RuntimeError("BRAVE_API_KEY is not set")

        headers = {
            "Accept": "application/json",
            "Accept-Encoding": "gzip",
            "X-Subscription-Token": settings.BRAVE_API_KEY,
        }
        params = {"q": query, "count": min(num_results, 20)}

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    resp = await client.get(_BRAVE_URL, headers=headers, params=params)
                    if resp.status_code == 429:
                        if attempt < _MAX_RETRIES:
                            await asyncio.sleep(1.5 ** attempt)
                            continue
                        logger.warning("Brave rate limit hit, returning empty")
                        return []
                    resp.raise_for_status()
                    data = resp.json()
                    return _parse(data, query)
            except httpx.TimeoutException:
                if attempt < _MAX_RETRIES:
                    await asyncio.sleep(1.0)
                    continue
                logger.warning("Brave search timed out for query: %s", query)
                return []
            except Exception as e:
                logger.error("Brave search error: %s", e)
                return []
        return []


def _parse(data: dict, query: str) -> list[SearchResult]:
    results = []
    web = data.get("web", {}).get("results", [])
    for rank, item in enumerate(web, start=1):
        results.append(SearchResult(
            url=item.get("url", ""),
            title=item.get("title", ""),
            snippet=item.get("description", ""),
            provider="brave",
            rank=rank,
        ))
    return results
