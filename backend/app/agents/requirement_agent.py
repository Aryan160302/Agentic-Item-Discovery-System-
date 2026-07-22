from __future__ import annotations
from app.agents.base import create_agent
from app.schemas.requirement import RequirementSchema

SYSTEM_PROMPT = """
Extract structured procurement requirements from the user's prompt and clarification answers. 
Be precise about part numbers, dimensions, materials, and quality standards. 
If information is not explicitly stated, leave it null rather than guessing.
"""

requirement_agent = create_agent(
    name="requirement_agent",
    model_type="complex",
    system_prompt=SYSTEM_PROMPT,
    result_type=RequirementSchema
)
