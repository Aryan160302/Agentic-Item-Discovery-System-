from __future__ import annotations
import os
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.models.openrouter import OpenRouterModel
from pydantic_ai.providers.openrouter import OpenRouterProvider
from app.core.config import settings

# All pydantic-ai agents route through OpenRouter's OpenAI-compatible API rather
# than calling Google directly. This does NOT cover:
# - DeepResearchProvider (Gemini's Interactions/Deep Research agent API — not a
#   chat-completions endpoint, so it stays on the direct google-genai client)
# - ComputerUseAdapter (Anthropic's computer-use tool-calling beta — not exposed
#   through OpenRouter, so it stays on the direct anthropic client)
_provider = OpenRouterProvider(api_key=settings.OPENROUTER_API_KEY or "")

fast_model = OpenRouterModel('google/gemini-3.6-flash-lite', provider=_provider)
complex_model = OpenRouterModel('google/gemini-3.6-flash-lite', provider=_provider)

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
