from __future__ import annotations
import os
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.models.google import GoogleModel
from pydantic_ai.providers.google import GoogleProvider
from app.core.config import settings

_provider = GoogleProvider(api_key=settings.GEMINI_API_KEY or "")

fast_model = GoogleModel('gemini-2.5-flash', provider=_provider)
complex_model = GoogleModel('gemini-2.5-pro', provider=_provider)

# Factory function to create agents with consistent dependencies
def create_agent(name: str, model_type: str = "fast", system_prompt: str = "", result_type=str) -> Agent:
    model = complex_model if model_type == "complex" else fast_model
    return Agent(
        model=model,
        name=name,
        system_prompt=system_prompt,
        output_type=result_type,
        retries=3
    )
