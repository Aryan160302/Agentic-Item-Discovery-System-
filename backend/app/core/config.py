from __future__ import annotations
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    PROJECT_NAME: str = "Parts Finder API"
    
    # API Keys
    GEMINI_API_KEY: str | None = None
    # Separate key for grounded search / Deep Research (Interactions API) — kept
    # distinct from GEMINI_API_KEY since it's billed/rate-limited independently.
    GEMINI_DEEP_RESEARCH_API_KEY: str | None = None
    SERPER_API_KEY: str | None = None
    TAVILY_API_KEY: str | None = None
    # Kept for future re-activation
    PERPLEXITY_API_KEY: str | None = None
    BRAVE_API_KEY: str | None = None
    BROWSERBASE_API_KEY: str | None = None
    BROWSERBASE_PROJECT_ID: str | None = None
    ANTHROPIC_API_KEY: str | None = None
    DECODO_API_KEY: str | None = None
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/parts_finder"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

settings = Settings()
