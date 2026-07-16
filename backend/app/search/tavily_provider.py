from __future__ import annotations
import asyncio
import logging
import httpx
from app.search.base import SearchProvider, SearchResult
from app.core.config import settings

logger = logging.getLogger(__name__)

_TAVILY_URL = "https://api.tavily.com/search"
_TIMEOUT = 20.0
_MAX_RETRIES = 2


class TavilyProvider(SearchProvider):
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        if not settings.TAVILY_API_KEY:
            raise RuntimeError("TAVILY_API_KEY is not set")

        payload = {
            "api_key": settings.TAVILY_API_KEY,
            "query": query,
            "search_depth": "advanced",
            "max_results": min(num_results, 10),
            "include_answer": False,
            "include_raw_content": False,
        }

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    resp = await client.post(_TAVILY_URL, json=payload)
                    if resp.status_code == 429:
                        if attempt < _MAX_RETRIES:
                            await asyncio.sleep(1.5 ** attempt)
                            continue
                        logger.warning("Tavily rate limit hit, returning empty")
                        return []
                    resp.raise_for_status()
                    return _parse(resp.json())
            except httpx.TimeoutException:
                if attempt < _MAX_RETRIES:
                    await asyncio.sleep(1.0)
                    continue
                logger.warning("Tavily search timed out for query: %s", query)
                return []
            except Exception as e:
                logger.error("Tavily search error: %s", e)
                return []
        return []


def _parse(data: dict) -> list[SearchResult]:
    results = []
    for rank, item in enumerate(data.get("results", []), start=1):
        results.append(SearchResult(
            url=item.get("url", ""),
            title=item.get("title", ""),
            snippet=item.get("content", ""),
            provider="tavily",
            rank=rank,
        ))
    return results
