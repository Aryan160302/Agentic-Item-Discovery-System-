from __future__ import annotations
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Parts Finder API"
    
    # API Keys
    # Routes the pydantic-ai agents (Gemini + Claude Sonnet chat-completions) through
    # OpenRouter instead of calling Google/Anthropic directly. See agents/base.py.
    OPENROUTER_API_KEY: str | None = None
    GEMINI_API_KEY: str | None = None
    # Separate key for grounded search / Deep Research (Interactions API) — kept
    # distinct from GEMINI_API_KEY since it's billed/rate-limited independently.
    # NOTE: this is Google's dedicated Interactions/Deep Research agent API, not a
    # plain chat-completions call, so it cannot be routed through OpenRouter.
    GEMINI_DEEP_RESEARCH_API_KEY: str | None = None
    SERPER_API_KEY: str | None = None
    TAVILY_API_KEY: str | None = None
    # Kept for future re-activation
    PERPLEXITY_API_KEY: str | None = None
    BROWSERBASE_API_KEY: str | None = None
    BROWSERBASE_PROJECT_ID: str | None = None
    # Used directly by ComputerUseAdapter (Anthropic's computer-use tool-calling
    # beta) — not available through OpenRouter's OpenAI-compatible API.
    ANTHROPIC_API_KEY: str | None = None
    DECODO_API_KEY: str | None = None
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/parts_finder"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

settings = Settings()
