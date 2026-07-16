from __future__ import annotations
from pydantic import BaseModel, Field
from app.agents.base import create_agent

class MCQ(BaseModel):
    question: str
    options: list[str] = Field(min_length=3, max_length=5)
    category: str

class ClarificationResult(BaseModel):
    needs_clarification: bool
    questions: list[MCQ] = Field(default_factory=list)
    refined_prompt: str | None = None

SYSTEM_PROMPT = """
You are a procurement specialist for manufacturing/industrial parts. 
Given a user's part request, determine if you have enough information to search effectively. 
If not, generate 1-3 multiple-choice questions to clarify specifications. 
Topics to clarify: exact part type, material, dimensions, quality standard, urgency, budget range, acceptable alternatives. 
If the prompt already has sufficient detail (part name/number, machine model, key specs), indicate no clarification needed.
"""

clarification_agent = create_agent(
    name="clarification_agent",
    model_type="fast",
    system_prompt=SYSTEM_PROMPT,
    result_type=ClarificationResult
)
