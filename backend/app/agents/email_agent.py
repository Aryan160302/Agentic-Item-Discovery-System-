from __future__ import annotations
from pydantic import BaseModel
from app.agents.base import create_agent

class EmailResult(BaseModel):
    subject: str
    body_html: str
    body_text: str

SYSTEM_PROMPT = """
Compose professional procurement inquiry emails. The email should:
- Introduce the company briefly
- Specify the exact part needed with all specifications
- Request pricing, availability, and lead time
- Ask about MOQ (minimum order quantity)
- Tone: professional, concise, B2B
- Include a clear call to action
"""

email_agent = create_agent(
    name="email_composer_agent",
    model_type="fast",
    system_prompt=SYSTEM_PROMPT,
    result_type=EmailResult
)
