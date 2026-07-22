"""Quick sanity check: confirms OPENROUTER_API_KEY can reach both Gemini and
Claude Sonnet through OpenRouter's OpenAI-compatible API.

Usage:
    cd backend && python3 scripts/check_openrouter.py

Reads OPENROUTER_API_KEY from backend/.env (via app.core.config.settings).
"""
from __future__ import annotations
import asyncio
import sys

from openai import AsyncOpenAI

sys.path.insert(0, ".")
from app.core.config import settings  # noqa: E402

MODELS = [
    ("google/gemini-2.5-flash", "Gemini 2.5 Flash"),
    ("google/gemini-2.5-pro", "Gemini 2.5 Pro"),
    ("anthropic/claude-sonnet-5", "Claude Sonnet 5"),
]


async def check_model(client: AsyncOpenAI, model_slug: str, label: str) -> None:
    try:
        resp = await client.chat.completions.create(
            model=model_slug,
            messages=[{"role": "user", "content": "Reply with exactly one word: OK"}],
            max_tokens=10,
        )
        text = (resp.choices[0].message.content or "").strip()
        print(f"[OK]   {label:20s} ({model_slug}) -> {text!r}")
    except Exception as exc:
        print(f"[FAIL] {label:20s} ({model_slug}) -> {exc}")


async def main() -> None:
    api_key = settings.OPENROUTER_API_KEY
    if not api_key or "REPLACE_ME" in api_key:
        print("OPENROUTER_API_KEY is not set in backend/.env — paste your real key and re-run.")
        sys.exit(1)

    client = AsyncOpenAI(api_key=api_key, base_url="https://openrouter.ai/api/v1")
    await asyncio.gather(*(check_model(client, slug, label) for slug, label in MODELS))


if __name__ == "__main__":
    asyncio.run(main())
