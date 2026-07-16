from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent


class ExtractedSeller(BaseModel):
    name: str
    website: str | None
    email: str | None
    phone: str | None
    city: str | None
    country: str | None
    business_type: str | None


class ExtractedProduct(BaseModel):
    product_name: str
    url: str | None
    price: float | None
    currency: str | None
    in_stock: bool | None
    seller_name: str | None
    match_score: float
    match_reasoning: str


class DeepResearchExtraction(BaseModel):
    products: list[ExtractedProduct]
    sellers: list[ExtractedSeller]


SYSTEM_PROMPT = """
You are a procurement data extractor. You are given a long, cited market-research
report about a part the user wants to buy, plus the user's original requirement.

Extract every concrete purchasable offer and every named seller/distributor:
1. products: each specific offer with a price or listing. Use the numeric price only
   (no currency symbols) and put the currency code in `currency`.
2. sellers: each distributor, retailer, or marketplace named in the report.
3. match_score: 0-100, how well the offer matches the user's requirement.
   Use 100 for an exact part-number match at a named seller, lower it for
   substitutes, unclear specs, or missing price/availability.
4. match_reasoning: one short sentence justifying the score.

Only include entries actually supported by the report. If a field is not stated,
return null rather than guessing. Do not invent URLs — use the source URL the
report cites for that seller, or null.
"""

# Uses the complex model: the report is long (20k+ chars) and the extraction is
# a structured read across many tables, not a quick classification.
deep_research_extractor_agent = create_agent(
    name="deep_research_extractor_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=DeepResearchExtraction,
)
