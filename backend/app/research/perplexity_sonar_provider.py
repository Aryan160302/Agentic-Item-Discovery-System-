from __future__ import annotations
import asyncio
import logging
import time
import httpx
from pydantic import BaseModel
from app.core.config import settings

logger = logging.getLogger(__name__)

# OpenRouter endpoint for Perplexity models
_OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"
_TIMEOUT = 300.0  # 5 minutes for comprehensive research
_MAX_RETRIES = 2


class Citation(BaseModel):
    url: str | None = None
    title: str | None = None


class PerplexitySonarReport(BaseModel):
    query: str
    status: str  # "completed" | "failed" | "timeout"
    report_text: str | None = None
    citations: list[Citation] = []
    error: str | None = None
    elapsed_ms: int = 0


class PerplexitySonarProvider:
    """Wraps Perplexity Sonar Pro through OpenRouter for deep research.
    
    Uses Perplexity's online search capabilities to find international vendors
    and suppliers across multiple markets. Designed to run as a background task
    similar to DeepResearchProvider.
    """

    def __init__(self):
        self.api_key = settings.OPENROUTER_API_KEY
        if not self.api_key:
            raise RuntimeError("OPENROUTER_API_KEY is not set")

    async def research(self, query: str, user_prompt: str, specs: dict) -> PerplexitySonarReport:
        """
        Conduct comprehensive research using Perplexity Sonar Pro.
        
        Args:
            query: The research query
            user_prompt: Original user prompt for context
            specs: Extracted product specifications
        """
        start = time.time()
        
        # Enhanced system prompt for multi-market vendor discovery
        system_prompt = """You are an expert procurement research assistant specializing in industrial equipment and manufacturing parts from CNC machinery manufacturers such as Homag, SCM, and similar brands.

Your task is to find suppliers, distributors, and vendors across MULTIPLE MARKETS.
Follow this specific angle strategy:
1. LOCAL STATE-WISE ANGLE: Find products in different states, regional distributors, local dealers.
2. NATIONAL WISE ANGLE: Find known Indian sellers, authorized national dealers, B2B marketplaces (IndiaMart, TradeIndia, ExportersIndia).
3. COUNTRY WISE ANGLE: Find products available in different countries and/or known markets for these products. Specifically target countries with fast shipping, competitive pricing (China, Taiwan, South Korea, Singapore), European markets (Italy, Germany, UK), Middle East markets, and North American markets. Consider acting as a 'discoverer agent' to determine what markets this product is liable to be available in before generating queries.

The end goal is to find the product across a lot of sellers (30 - 500 range). Do NOT artificially limit the number of sellers you extract or mention. Find as many as possible.

For each supplier/vendor you find, provide:
- Company name
- Website URL (very important)
- Location (city, country)
- Contact information if available
- Product availability and pricing hints
- Verification notes (authorized dealer, marketplace seller, etc.)

Cite ALL sources with URLs. Be thorough and comprehensive."""

        # Construct the user message with context
        user_message = f"""Find suppliers, distributors, and vendors for the following procurement request:

USER REQUEST: {user_prompt}

EXTRACTED SPECIFICATIONS:
{self._format_specs(specs)}

Please search across LOCAL (Indian states), NATIONAL (India-wide), and INTERNATIONAL markets (especially China, Taiwan, Italy, Germany, UAE, USA, and other fast/cheap shipping countries).

Find and list as many unique suppliers as possible (target: 30-200 suppliers) with their:
- Name and location
- Website URL
- Contact details
- Product availability
- Any pricing information
- Verification status (authorized dealer, marketplace, etc.)

Provide comprehensive results from multiple countries and markets."""

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://procurement-system.local",
            "X-Title": "Industrial Procurement System",
        }

        payload = {
            "model": "perplexity/sonar-pro",  # Using Sonar Pro for comprehensive search
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            "max_tokens": 4000,  # Allow for comprehensive responses
            "temperature": 0.2,  # Lower temperature for more factual results
        }

        for attempt in range(_MAX_RETRIES + 1):
            try:
                async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
                    logger.info("PerplexitySonar: Starting research for query=%r", query[:100])
                    resp = await client.post(_OPENROUTER_URL, headers=headers, json=payload)
                    
                    if resp.status_code == 429:
                        if attempt < _MAX_RETRIES:
                            wait_time = 2 ** attempt
                            logger.warning(f"PerplexitySonar: Rate limited, retrying in {wait_time}s")
                            await asyncio.sleep(wait_time)
                            continue
                        logger.error("PerplexitySonar: Rate limit exceeded")
                        return PerplexitySonarReport(
                            query=query,
                            status="failed",
                            error="Rate limit exceeded",
                            elapsed_ms=int((time.time() - start) * 1000)
                        )
                    
                    resp.raise_for_status()
                    data = resp.json()
                    
                    elapsed_ms = int((time.time() - start) * 1000)
                    report_text, citations = self._parse_response(data)
                    
                    logger.info(
                        "PerplexitySonar: Completed query=%r elapsed_ms=%d chars=%d citations=%d",
                        query[:100], elapsed_ms, len(report_text), len(citations)
                    )
                    
                    return PerplexitySonarReport(
                        query=query,
                        status="completed",
                        report_text=report_text,
                        citations=citations,
                        elapsed_ms=elapsed_ms
                    )
                    
            except httpx.TimeoutException:
                if attempt < _MAX_RETRIES:
                    logger.warning(f"PerplexitySonar: Timeout, retry {attempt + 1}/{_MAX_RETRIES}")
                    await asyncio.sleep(2)
                    continue
                logger.error("PerplexitySonar: Request timed out after retries")
                return PerplexitySonarReport(
                    query=query,
                    status="timeout",
                    error="Request timed out",
                    elapsed_ms=int((time.time() - start) * 1000)
                )
            except Exception as exc:
                logger.error("PerplexitySonar: Unhandled error: %s", exc)
                return PerplexitySonarReport(
                    query=query,
                    status="failed",
                    error=str(exc),
                    elapsed_ms=int((time.time() - start) * 1000)
                )
        
        return PerplexitySonarReport(
            query=query,
            status="failed",
            error="Max retries exceeded",
            elapsed_ms=int((time.time() - start) * 1000)
        )

    def _format_specs(self, specs: dict) -> str:
        """Format specifications dictionary into readable text."""
        lines = []
        for key, value in specs.items():
            if value is not None and value != "":
                # Convert snake_case to Title Case
                formatted_key = key.replace("_", " ").title()
                lines.append(f"- {formatted_key}: {value}")
        return "\n".join(lines) if lines else "No specific specifications provided"

    def _parse_response(self, data: dict) -> tuple[str, list[Citation]]:
        """Extract report text and citations from OpenRouter/Perplexity response."""
        report_text = ""
        citations = []
        
        try:
            choices = data.get("choices", [])
            if choices:
                message = choices[0].get("message", {})
                report_text = message.get("content", "")
            
            # Perplexity often includes citations in the response metadata
            # Check for citations in various possible locations
            if "citations" in data:
                for idx, citation in enumerate(data.get("citations", [])):
                    if isinstance(citation, str):
                        citations.append(Citation(url=citation, title=f"Source {idx + 1}"))
                    elif isinstance(citation, dict):
                        citations.append(Citation(
                            url=citation.get("url"),
                            title=citation.get("title", f"Source {idx + 1}")
                        ))
            
            # Also check in message metadata
            if choices:
                message = choices[0].get("message", {})
                if "citations" in message:
                    for idx, citation in enumerate(message.get("citations", [])):
                        if isinstance(citation, str):
                            if not any(c.url == citation for c in citations):
                                citations.append(Citation(url=citation, title=f"Source {idx + 1}"))
                        elif isinstance(citation, dict):
                            url = citation.get("url")
                            if url and not any(c.url == url for c in citations):
                                citations.append(Citation(
                                    url=url,
                                    title=citation.get("title", f"Source {idx + 1}")
                                ))
            
        except Exception as exc:
            logger.warning("PerplexitySonar: Failed to parse response: %s", exc)
        
        return report_text, citations
