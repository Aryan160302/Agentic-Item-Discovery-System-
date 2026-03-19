# Search Pipeline

## Overview

The search pipeline generates diverse query variants and executes them across multiple search providers in parallel to maximize coverage.

## Phase 1: Query Generation

**Agent**: QueryGeneratorAgent

Generates 5 query variants per requirement:

| Variant | Template | Purpose |
|---------|----------|---------|
| india_local | `"{part_name} {part_number} buy India"` | Find Indian suppliers |
| cheapest | `"cheapest {part_name} alternative to {oem}"` | Budget options |
| alternative | `"{part_name} equivalent replacement {specs}"` | Compatible alternatives |
| exact_spec | `"{part_name} {material} {dimensions} supplier"` | Spec-precise match |
| b2b_portal | `"{part_name} B2B wholesale IndiaMart TradeIndia"` | B2B marketplace listings |

## Phase 2: Parallel Search Execution

Each of the 5 queries is sent to all 3 providers = 15 parallel API calls.

### Provider: Gemini Grounding Search
- **API**: `google.generativeai` with grounding enabled
- **Per query**: Up to 10 grounded results with URLs
- **Total**: 5 x 10 = up to 50 results

### Provider: Perplexity Search
- **API**: `POST https://api.perplexity.ai/chat/completions`
- **Model**: `sonar` (online search model)
- **Per query**: Extract URLs from citations, up to 10
- **Total**: Up to 50 results

### Provider: Brave Search
- **API**: `GET https://api.search.brave.com/res/v1/web/search`
- **Per query**: Up to 10 web results
- **Total**: Up to 50 results

**Grand total raw results**: Up to 150 URLs (before dedup)

## Phase 3: Deduplication

1. Normalize URLs:
   - Strip tracking parameters (utm_*, ref, source, etc.)
   - Remove trailing slashes
   - Remove `www.` prefix
   - Lowercase domain
2. Group by normalized URL
3. Keep highest-ranked version of each unique URL
4. Expected unique results: ~80-120

## Phase 4: Classification

**Agent**: ClassifierAgent

Processes results in batches of 20. Classifies each into:
- `direct_product` (30-50 URLs typically)
- `potential_seller` (30-50 URLs)
- `form_fill` (10-20 URLs)
- `unknown` (filtered out)

Each classification includes a confidence score (0.0-1.0).

## Phase 5: Dispatch

Results are dispatched to three parallel pipelines:
- `direct_product` -> Scraping Pipeline (see [scraping-pipeline.md](scraping-pipeline.md))
- `potential_seller` -> Email Pipeline (EmailComposerAgent)
- `form_fill` -> Form Analysis Pipeline (FormAnalyzerAgent)

## Search Provider Interface

```python
# backend/app/search/base.py
class SearchProvider(ABC):
    @abstractmethod
    async def search(self, query: str, num_results: int = 10) -> list[SearchResult]:
        ...

class SearchResult(BaseModel):
    url: str
    title: str
    snippet: str
    provider: str
    rank: int
```

## URL Normalization

```python
# backend/app/utils/url_utils.py
def normalize_url(url: str) -> str:
    """Strip tracking params, trailing slashes, www prefix, lowercase domain."""
    ...

def deduplicate_results(results: list[SearchResult]) -> list[SearchResult]:
    """Group by normalized URL, keep highest-ranked version."""
    ...
```
