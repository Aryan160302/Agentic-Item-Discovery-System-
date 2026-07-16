from __future__ import annotations
from pydantic import BaseModel, Field
from app.agents.base import create_agent

class ClassifiedResult(BaseModel):
    url: str
    title: str
    snippet: str
    result_type: str = Field(description="One of: direct_product, potential_seller, form_fill, unknown")
    confidence: float = Field(ge=0.0, le=1.0)

class ClassificationResult(BaseModel):
    classified: list[ClassifiedResult]

SYSTEM_PROMPT = """
Classify search results into three categories based on the URL, title, and snippet:
1. direct_product: A page listing a specific purchasable product matching the requirement
2. potential_seller: A business/company page that likely sells this type of part but no direct listing visible
3. form_fill: A page with an inquiry/RFQ form where requirements can be submitted
Assess confidence 0.0-1.0 for each classification. If a result clearly doesn't match any category, classify as unknown with low confidence.
"""

classifier_agent = create_agent(
    name="classifier_agent",
    model_type="fast",
    system_prompt=SYSTEM_PROMPT,
    result_type=ClassificationResult
)
