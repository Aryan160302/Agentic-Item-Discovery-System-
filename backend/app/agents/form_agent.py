from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent

class FormResult(BaseModel):
    form_fields: dict
    filled_values: dict
    can_auto_submit: bool

SYSTEM_PROMPT = """
Analyze web forms on inquiry/RFQ pages. Identify all form fields, determine what values to fill based on the procurement requirement. Map requirement fields to form fields intelligently (e.g., "product description" -> part name + specs).
"""

form_agent = create_agent(
    name="form_analyzer_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=FormResult
)
