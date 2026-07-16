from __future__ import annotations
import asyncio
import logging
import httpx
from app.search.base import SearchProvider, SearchResult
from app.core.config import settings

logger = logging.getLogger(__name__)

_SERPER_URL = "https://google.serper.dev/search"
_TIMEOUT = 10.0
_MAX_RETRIES = 2


class SerperProvider(SearchProvider):
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        if not settings.SERPER_API_KEY:
            raise RuntimeError("SERPER_API_KEY is not set")

        headers = {
            "X-API-KEY": settings.SERPER_API_KEY,
            "Content-Type": "application/json",
        }
        payload = {"q": query, "num": min(num_results, 10), "gl": "in", "hl": "en"}

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    resp = await client.post(_SERPER_URL, headers=headers, json=payload)
                    if resp.status_code == 429:
                        if attempt < _MAX_RETRIES:
                            await asyncio.sleep(1.5 ** attempt)
                            continue
                        logger.warning("Serper rate limit hit, returning empty")
                        return []
                    resp.raise_for_status()
                    return _parse(resp.json())
            except httpx.TimeoutException:
                if attempt < _MAX_RETRIES:
                    await asyncio.sleep(1.0)
                    continue
                logger.warning("Serper search timed out for query: %s", query)
                return []
            except Exception as e:
                logger.error("Serper search error: %s", e)
                return []
        return []


def _parse(data: dict) -> list[SearchResult]:
    results = []
    for rank, item in enumerate(data.get("organic", []), start=1):
        results.append(SearchResult(
            url=item.get("link", ""),
            title=item.get("title", ""),
            snippet=item.get("snippet", ""),
            provider="serper",
            rank=rank,
        ))
    # Also pull in any knowledge graph / answer box links when present
    if "knowledgeGraph" in data:
        kg = data["knowledgeGraph"]
        if kg.get("website"):
            results.append(SearchResult(
                url=kg["website"],
                title=kg.get("title", ""),
                snippet=kg.get("description", ""),
                provider="serper",
                rank=len(results) + 1,
            ))
    return results
