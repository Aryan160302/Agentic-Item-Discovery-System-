"""Scoring helpers shared by the scrape and deep-research pipelines.

Two scores reach the UI and both are 0-100:

* match_score      — how well a product matches the requirement. Produced by an
                     LLM, so it is normalized and clamped here before anything
                     downstream (the ComputerUse quality gate, the UI) reads it.
* reliability_score — how trustworthy a seller looks. Derived deterministically
                     from the contact/registration signals we actually managed to
                     extract, never guessed.
"""
from __future__ import annotations

from datetime import datetime, timezone
from urllib.parse import urlparse

# Marketplace hosts: a listing there says nothing about the seller owning
# infrastructure, so it does not earn the own-domain signal.
_MARKETPLACE_DOMAINS = {
    "indiamart.com", "tradeindia.com", "exportersindia.com", "justdial.com",
    "alibaba.com", "made-in-china.com", "amazon.in", "amazon.com", "flipkart.com",
    "ebay.com", "aliexpress.com",
}

# Free/site-builder hosts carry the same caveat as marketplaces.
_FREE_HOSTS = {"wixsite.com", "blogspot.com", "wordpress.com", "weebly.com", "business.site"}

# Weights sum to 100. Each is the number of points a present signal contributes.
_W_EMAIL = 12
_W_PHONE = 10
_W_WEBSITE = 12
_W_OWN_DOMAIN = 12
_W_ADDRESS = 10
_W_BUSINESS_TYPE = 6
_W_GST = 18
_W_TENURE_MAX = 20
# Tenure saturates here: 20+ years earns the full _W_TENURE_MAX.
_TENURE_SATURATION_YEARS = 20


def normalize_match_score(raw: float | int | None) -> float | None:
    """Coerce an agent-reported match score onto the canonical 0-100 scale.

    Agents have historically been prompted on both a 0-1 and a 0-100 scale, and an
    LLM will occasionally hand back 1.0 meaning "perfect" or 150 meaning nothing at
    all. A value in [0, 1] is read as a fraction; everything else is clamped.
    """
    if raw is None:
        return None
    try:
        score = float(raw)
    except (TypeError, ValueError):
        return None
    if score != score:  # NaN
        return None
    if 0.0 < score <= 1.0:
        score *= 100.0
    return round(max(0.0, min(100.0, score)), 1)


def _host(url: str | None) -> str | None:
    if not url:
        return None
    try:
        netloc = urlparse(url if "//" in url else f"//{url}").netloc.lower()
    except ValueError:
        return None
    if netloc.startswith("www."):
        netloc = netloc[4:]
    return netloc.split(":")[0] or None


def _is_own_domain(url: str | None) -> bool:
    host = _host(url)
    if not host:
        return False
    return not any(
        host == known or host.endswith(f".{known}")
        for known in _MARKETPLACE_DOMAINS | _FREE_HOSTS
    )


def _years_in_business(year_established: int | None) -> int:
    if not year_established:
        return 0
    current = datetime.now(timezone.utc).year
    if year_established < 1800 or year_established > current:
        return 0
    return current - year_established


def compute_reliability(seller: dict) -> tuple[float | None, dict]:
    """Score a seller 0-100 from the signals present on its extracted record.

    Returns (score, details). The score is None when we found no trust signal at
    all beyond a name — the caller must render that as unrated rather than
    substituting a number, because a fabricated score is worse than none.
    """
    website = seller.get("website") or seller.get("source_url")
    email = seller.get("email")
    phone = seller.get("phone")
    address = seller.get("address") or seller.get("city")
    business_type = seller.get("business_type")
    gst = seller.get("gst_number")
    years = _years_in_business(seller.get("year_established"))
    own_domain = _is_own_domain(website)

    tenure_points = round(
        min(years, _TENURE_SATURATION_YEARS) / _TENURE_SATURATION_YEARS * _W_TENURE_MAX, 1
    )

    # (present, points, label shown as a chip in the UI when present)
    signals: list[tuple[bool, float, str]] = [
        (bool(gst), _W_GST, "GST registered"),
        (bool(email), _W_EMAIL, "Email listed"),
        (bool(website), _W_WEBSITE, "Website"),
        (own_domain, _W_OWN_DOMAIN, "Own domain"),
        (bool(phone), _W_PHONE, "Phone listed"),
        (bool(address), _W_ADDRESS, "Physical address"),
        (bool(business_type), _W_BUSINESS_TYPE, str(business_type or "")[:40]),
        (years > 0, tenure_points, f"{years} yrs in business"),
    ]

    earned = sum(points for present, points, _ in signals if present)
    positive = [label for present, _, label in signals if present and label]

    # A bare name with no contact route, no site and no registration is unrated.
    if not any((website, email, phone, gst)):
        return None, {
            "score": None,
            "positive_signals": [],
            "verified": False,
            "years_in_business": years,
            "basis": "No contact, website, or registration signal was found for this seller.",
        }

    score = round(min(100.0, earned), 1)
    return score, {
        "score": score,
        "positive_signals": positive,
        # "Verified" means a government registration identifier, not a high score.
        "verified": bool(gst),
        "years_in_business": years,
        "basis": f"{len(positive)} of {len(signals)} trust signals present.",
        "signals": {label or "business type": present for present, _, label in signals},
    }
