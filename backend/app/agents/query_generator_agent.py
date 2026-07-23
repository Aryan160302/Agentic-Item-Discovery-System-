from __future__ import annotations
from pydantic import BaseModel, Field
from app.agents.base import create_agent
from app.schemas.requirement import RequirementSchema

class SearchQuery(BaseModel):
    text: str
    variant: str
    rationale: str

class QueryGenerationResult(BaseModel):
    queries: list[SearchQuery]
SYSTEM_PROMPT = """
Generate diverse search query variants for procurement research of industrial/manufacturing parts.
You must use the following specific angle strategy to generate queries:

1. THE LOCAL STATE-WISE ANGLE:
   (e.g., products in different states, local dealers, state-specific authorized centers)
   - "{part} suppliers in Maharashtra / Karnataka / Tamil Nadu / Gujarat / Delhi"
   - "{part} dealers in [major industrial cities]"

2. THE NATIONAL-WISE ANGLE:
   (e.g., known Indian sellers, country-wide distributors)
   - "{part} suppliers India"
   - "{part} IndiaMart TradeIndia Exporters India"
   - "buy {part} India best price"

3. THE COUNTRY-WISE ANGLE:
   (e.g., product available in different countries and/or known markets for these products)
   - Use a 'discoverer agent' mindset to determine what markets this product is liable to be available in before query generation.
   - For example: "{part} suppliers China", "{part} suppliers Taiwan Korea Singapore", "{part} suppliers Italy Germany UAE USA".
   
The end goal is to find the product across a lot of sellers (30 - 500 range). 
Do NOT set any limitations on how many sellers can be shown. Generate queries that are highly likely to surface unique, accurate results across all of these angles.

Generate 15-20 queries covering ALL these angles. Prioritize queries that will find authorized dealers, 
manufacturers, B2B marketplaces, and distributors across different countries.
Queries should be concise, keyword-rich, and optimized for web search engines.
"""

query_generator_agent = create_agent(
    name="query_generator_agent",
    model_type="fast",
    system_prompt=SYSTEM_PROMPT,
    result_type=QueryGenerationResult
)
