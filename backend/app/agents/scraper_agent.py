from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent
from app.schemas.requirement import RequirementSchema

class ScrapedProduct(BaseModel):
    product_name: str | None
    price: float | None
    currency: str | None
    in_stock: bool | None
    specs: dict | None
    images: list[str] | None

class ScrapedSeller(BaseModel):
    name: str
    website: str | None
    email: str | None
    phone: str | None
    address: str | None
    city: str | None
    country: str | None
    business_type: str | None
    # Feed the reliability score in app/utils/scoring.py — never inferred, only
    # taken from what the page actually states.
    year_established: int | None = None
    gst_number: str | None = None

class ScraperResult(BaseModel):
    product: ScrapedProduct
    seller: ScrapedSeller
    match_score: float
    match_reasoning: str

SYSTEM_PROMPT = """
You are a procurement research agent, You have received a scraped product webpage raw text and the user's actual query/requirement.
look at the passed page text content in the context of the user query to extract:
1. Product details: name, specs, price, availability, images
2. Seller details: name, contact info, website, business type, and — only if the
   page states them — the year the business was established and its GST number.
3. match_score: 0-100, how well this product matches the requirement. Use 100 for
   an exact part-number match, and lower it for substitutes, unclear specs, or
   missing price/availability.
4. match_reasoning: one short sentence justifying the score.
Be thorough but objective. If information isn't available on the page, report it
as null. Do not guess a seller's age, registration number, or contact details.
"""

# The scraper agent uses gemini-2.0-pro (complex model) because it handles large DOMs/HTML better
scraper_agent = create_agent(
    name="scraper_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=ScraperResult
)

# TODO: Add tools (scrape_page, extract_seller_info, check_seller_reputation) to this agent
