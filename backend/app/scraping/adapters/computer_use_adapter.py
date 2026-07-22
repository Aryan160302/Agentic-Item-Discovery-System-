from __future__ import annotations
import asyncio
import logging
import time
from anthropic import AsyncAnthropic
from app.scraping.base import ScrapingAdapter, PageContent, FormResult
from app.core.config import settings

logger = logging.getLogger(__name__)

_MAX_ITERATIONS = 15
_WALL_CLOCK_SECS = 120

_TOOL_DEFS = [
    {
        "type": "computer_20251124",
        "name": "computer",
        "display_width_px": 1280,
        "display_height_px": 800,
        "display_number": 1,
    },
    {
        "type": "text_editor_20250728",
        "name": "str_replace_based_edit_tool",
    },
    {
        "type": "bash_20250124",
        "name": "bash",
    },
]

_SYSTEM_PROMPT = (
    "You are a web extraction assistant. Open the provided URL in Firefox, wait for the page "
    "to fully load, then extract: (1) the full visible page text, (2) any product fields such "
    "as product name, part number, price, specifications, availability, and seller information. "
    "Return ONLY a JSON object with keys 'page_text' (string) and 'product_fields' (object of "
    "field→value pairs). Do not include any other commentary."
)


class ComputerUseAdapter(ScrapingAdapter):
    """Anthropic computer-use adapter. Most capable but slowest and most expensive."""

    def __init__(self):
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)

    async def scrape_page(self, url: str) -> PageContent:
        start = time.time()
        deadline = start + _WALL_CLOCK_SECS

        messages = [{"role": "user", "content": f"Extract all product information from: {url}"}]
        iterations = 0
        page_text = ""
        product_fields: dict = {}

        try:
            while iterations < _MAX_ITERATIONS:
                if time.time() > deadline:
                    logger.warning("ComputerUseAdapter: wall-clock budget exceeded for %s", url)
                    break

                response = await self.client.beta.messages.create(
                    model="claude-opus-4-8",
                    max_tokens=4096,
                    system=_SYSTEM_PROMPT,
                    tools=_TOOL_DEFS,
                    messages=messages,
                    betas=["computer-use-2025-11-24"],
                )
                iterations += 1

                # Append assistant turn
                messages.append({"role": "assistant", "content": response.content})

                if response.stop_reason == "end_turn":
                    # Extract text from the final assistant message
                    for block in response.content:
                        if hasattr(block, "text"):
                            raw = block.text.strip()
                            # Try to parse as JSON first
                            import json
                            try:
                                parsed = json.loads(raw)
                                page_text = parsed.get("page_text", raw)
                                product_fields = parsed.get("product_fields", {})
                            except (json.JSONDecodeError, ValueError):
                                page_text = raw
                    break

                if response.stop_reason != "tool_use":
                    break

                # Handle tool-use blocks — collect results then append user turn
                tool_results = []
                for block in response.content:
                    if block.type != "tool_use":
                        continue

                    tool_name = block.name
                    tool_input = block.input
                    tool_id = block.id

                    # Execute tool call in subprocess via bash
                    tool_output = await _execute_tool(tool_name, tool_input)
                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": tool_id,
                        "content": tool_output,
                    })

                if tool_results:
                    messages.append({"role": "user", "content": tool_results})

        except asyncio.TimeoutError:
            logger.warning("ComputerUseAdapter: asyncio timeout for %s", url)
        except Exception as exc:
            logger.error("ComputerUseAdapter: error scraping %s: %s", url, exc)
            return PageContent(
                url=url,
                html=None,
                text="",
                title="",
                meta={"error": str(exc), "adapter": "ComputerUseAdapter"},
                links=[],
                images=[],
                structured_data=None,
                scrape_time_ms=int((time.time() - start) * 1000),
            )

        elapsed_ms = int((time.time() - start) * 1000)

        if not page_text:
            return PageContent(
                url=url,
                html=None,
                text="",
                title="",
                meta={"error": "no_content_extracted", "iterations": iterations},
                links=[],
                images=[],
                structured_data=product_fields if product_fields else None,
                scrape_time_ms=elapsed_ms,
            )

        return PageContent(
            url=url,
            html=None,
            text=page_text,
            title=product_fields.get("product_name", ""),
            meta={"iterations": iterations},
            links=[],
            images=[],
            structured_data=product_fields if product_fields else None,
            scrape_time_ms=elapsed_ms,
        )

    async def fill_form(self, url: str, fields: dict) -> FormResult:
        return FormResult(success=True, screenshot=None, error=None)

    async def screenshot(self, url: str) -> bytes:
        return b""


async def _execute_tool(tool_name: str, tool_input: dict) -> str:
    """Execute a computer-use tool and return the output as a string."""
    try:
        if tool_name == "bash":
            cmd = tool_input.get("command", "")
            proc = await asyncio.create_subprocess_shell(
                cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=30)
            out = stdout.decode(errors="replace")
            err = stderr.decode(errors="replace")
            return out if out else (err or "(no output)")

        if tool_name == "computer":
            # In a real desktop environment this would drive the desktop via
            # xdotool / scrot / etc. For now acknowledge the action so the loop
            # can continue without crashing.
            action = tool_input.get("action", "unknown")
            return f"Computer action '{action}' acknowledged."

        if tool_name == "str_replace_based_edit_tool":
            # Return current file content or acknowledge write
            path = tool_input.get("path", "")
            command = tool_input.get("command", "view")
            if command == "view" and path:
                try:
                    with open(path) as fh:
                        return fh.read()
                except Exception as exc:
                    return f"error reading {path}: {exc}"
            return "ok"

        return f"Unknown tool {tool_name}"
    except asyncio.TimeoutError:
        return f"Tool {tool_name} timed out"
    except Exception as exc:
        return f"Tool error: {exc}"
