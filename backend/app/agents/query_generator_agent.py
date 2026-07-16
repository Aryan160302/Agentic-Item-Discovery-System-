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
Generate 5 diverse search query variants for procurement research of industrial/manufacturing parts. 
Each variant should target a different angle:
1. india_local: "{part} buy India" - focus on Indian suppliers
2. cheapest: "cheapest {part} alternative" - budget options
3. alternative: "{part} equivalent replacement" - compatible alternatives
4. exact_spec: "{part} {material} {dimensions} supplier" - spec-precise search
5. b2b_portal: "{part} IndiaMart TradeIndia wholesale" - B2B marketplace focus
Queries should be concise, keyword-rich, optimized for web search.
"""

query_generator_agent = create_agent(
    name="query_generator_agent",
    model_type="fast",
    system_prompt=SYSTEM_PROMPT,
    result_type=QueryGenerationResult
)
