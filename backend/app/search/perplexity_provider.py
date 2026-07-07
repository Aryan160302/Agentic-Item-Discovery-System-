from __future__ import annotations
import asyncio
import logging
import httpx
from app.search.base import SearchProvider, SearchResult
from app.core.config import settings

logger = logging.getLogger(__name__)

_PERPLEXITY_URL = "https://api.perplexity.ai/chat/completions"
_TIMEOUT = 20.0
_MAX_RETRIES = 2


class PerplexityProvider(SearchProvider):
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        if not settings.PERPLEXITY_API_KEY:
            raise RuntimeError("PERPLEXITY_API_KEY is not set")

        headers = {
            "Authorization": f"Bearer {settings.PERPLEXITY_API_KEY}",
            "Content-Type": "application/json",
        }
        # sonar model returns cited web results inline
        payload = {
            "model": "sonar",
            "messages": [
                {"role": "system", "content": "You are a procurement search assistant. Return factual search results."},
                {"role": "user", "content": f"Find suppliers and product pages for: {query}"},
            ],
            "max_tokens": 1024,
            "return_citations": True,
        }

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    resp = await client.post(_PERPLEXITY_URL, headers=headers, json=payload)
                    if resp.status_code == 429:
                        if attempt < _MAX_RETRIES:
                            await asyncio.sleep(1.5 ** attempt)
                            continue
                        logger.warning("Perplexity rate limit hit, returning empty")
                        return []
                    resp.raise_for_status()
                    data = resp.json()
                    return _parse(data)
            except httpx.TimeoutException:
                if attempt < _MAX_RETRIES:
                    await asyncio.sleep(1.0)
                    continue
                logger.warning("Perplexity search timed out for query: %s", query)
                return []
            except Exception as e:
                logger.error("Perplexity search error: %s", e)
                return []
        return []


def _parse(data: dict) -> list[SearchResult]:
    results = []
    citations = data.get("citations", [])
    content = ""
    choices = data.get("choices", [])
    if choices:
        content = choices[0].get("message", {}).get("content", "")

    for rank, url in enumerate(citations, start=1):
        results.append(SearchResult(
            url=url,
            title=f"Perplexity result {rank}",
            snippet=content[:200] if rank == 1 else "",
            provider="perplexity",
            rank=rank,
        ))
    return results
