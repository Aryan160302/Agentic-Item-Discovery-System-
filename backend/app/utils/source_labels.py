from __future__ import annotations

# Canonical tag shown in the UI for whichever agent surfaced a result.
# Kept short so it fits Product.scrape_adapter / Seller.source (String(32)).
DEEP_RESEARCH = "DeepResearch"
PERPLEXITY_SONAR = "PerplexitySonar"


def normalize_source(name: str | None) -> str | None:
    """Turn an adapter class name into the tag persisted and shown in the UI.

    "Crawl4AIAdapter" -> "Crawl4AI", "ComputerUseAdapter" -> "ComputerUse".
    Non-adapter sources ("DeepResearch", "BestPartial") pass through unchanged.
    """
    if not name:
        return None
    if name.endswith("Adapter"):
        name = name[: -len("Adapter")]
    return name[:32]
