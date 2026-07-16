from __future__ import annotations
from abc import ABC, abstractmethod
from pydantic import BaseModel

class SearchResult(BaseModel):
    url: str
    title: str
    snippet: str
    provider: str
    rank: int

class SearchProvider(ABC):
    @abstractmethod
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        pass
