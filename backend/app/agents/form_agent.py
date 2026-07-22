from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent

class FormResult(BaseModel):
    form_fields: dict
    filled_values: dict
    can_auto_submit: bool
# NOTE: Zuhair said that (on 21/07/2026) the form fill feature is deffered now 
# as we'll present to the client immediatly with whatever we have and add the 
# form fill feature as a additional paid feature - currently the focus is on
# finding as many sellers as possible for the query.

#RFQ means "Request For Quotation" - Industrial supplier websites sometimes have
# a "ask the seller the price" instead of a buy now button, where you inquire and
# then the seller replies with a quote
SYSTEM_PROMPT = """
Analyze web forms on inquiry/RFQ pages. Identify all form fields, determine what values to fill based on the procurement requirement. Map requirement fields to form fields intelligently (e.g., "product description" -> part name + specs).
"""

form_agent = create_agent(
    name="form_analyzer_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=FormResult
)
