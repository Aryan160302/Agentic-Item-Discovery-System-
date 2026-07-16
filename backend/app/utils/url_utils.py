from __future__ import annotations
from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode
from app.search.base import SearchResult

def normalize_url(url: str) -> str:
    """Strip tracking params, trailing slashes, www prefix, lowercase domain."""
    try:
        parsed = urlparse(url)
        
        # Lowercase and remove www.
        netloc = parsed.netloc.lower()
        if netloc.startswith("www."):
            netloc = netloc[4:]
            
        # Remove trailing slash from path
        path = parsed.path
        if path.endswith("/") and len(path) > 1:
            path = path[:-1]
            
        # Filter tracking parameters
        tracking_params = {"utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "source"}
        query = parse_qsl(parsed.query)
        filtered_query = [(k, v) for k, v in query if k.lower() not in tracking_params]
        new_query = urlencode(filtered_query)
        
        # Reconstruct URL
        return urlunparse((parsed.scheme, netloc, path, parsed.params, new_query, parsed.fragment))
    except Exception:
        return url

def deduplicate_results(results: list[SearchResult]) -> list[SearchResult]:
    """Group by normalized URL, keep highest-ranked version (lowest rank number)."""
    seen = {}
    
    for res in results:
        norm_url = normalize_url(res.url)
        if norm_url not in seen:
            seen[norm_url] = res
        else:
            # Keep the one with the better rank (assuming lower number = better)
            if res.rank < seen[norm_url].rank:
                seen[norm_url] = res
                
    return list(seen.values())
