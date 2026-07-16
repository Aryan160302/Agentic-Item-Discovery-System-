from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent


class SellerVerdict(BaseModel):
    # Must echo the seller name exactly as given so the caller can join verdicts
    # back onto the extracted seller rows by name.
    seller_name: str
    # True only when the report gives concrete, corroborated evidence the seller
    # is a real distributor/retailer that plausibly supplies the requested part.
    verified: bool
    confidence: float  # 0-100
    basis: str  # one short sentence justifying the verdict
    concerns: list[str]  # red flags, empty when none


class VerificationResult(BaseModel):
    verdicts: list[SellerVerdict]


SYSTEM_PROMPT = """
You are a procurement verification agent. A market-research report was mined for
sellers/distributors of a part the user wants to buy. Deep-research reports are
known to hallucinate — inventing distributors, attaching stale or made-up prices,
or citing a company that does not actually sell the part. Your job is to judge, for
each candidate seller, whether the REPORT ITSELF actually supports it.

You are given the user's requirement, the full research report, and the list of
candidate seller names extracted from it. For every candidate, return a verdict:

1. verified: true only when ALL of the following hold in the report:
   - the seller is named as an actual distributor/retailer/marketplace for this
     part or category (not a passing mention, not the OEM being researched),
   - there is a corroborating detail — a website/domain, contact, location, or a
     concrete offer/price — tied to that seller,
   - nothing in the report contradicts it.
   Otherwise verified: false.
2. confidence: 0-100, how sure you are of the verdict given the evidence.
3. basis: one short sentence pointing at the evidence (or its absence).
4. concerns: short flags, e.g. "no website or contact in report",
   "only mentioned once in passing", "price looks like an outlier",
   "marketplace listing, not a vetted seller", "possible hallucination —
   not clearly tied to this part". Empty list when there are none.

Return exactly one verdict per candidate seller, echoing seller_name verbatim.
Judge only from the report — never invent facts to justify a seller.
"""

# Complex model: judging grounding across a 20k+ char report is a careful read,
# not a quick classification. Runs once over the whole seller set, not per seller.
verification_agent = create_agent(
    name="verification_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=VerificationResult,
)
