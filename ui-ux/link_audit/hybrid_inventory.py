"""Build a per-part link inventory from the hybrid report and print descriptions."""
import json
from pathlib import Path

data = json.loads((Path(__file__).parent / "hybrid_data.json").read_text(encoding="utf-8"))
parts = data["parts"]

print("=== HYBRID PART DESCRIPTIONS ===")
for i, p in enumerate(parts):
    print(f"[{i}] code={p.get('code')} ref={p.get('reference')} mfr={p.get('manufacturer')}")
    print(f"     {p.get('description')}")

inventory = []
for p in parts:
    cands = p.get("candidates", [])
    tier_counts = {"high_confidence": 0, "relevant": 0, "rejected": 0}
    listing_urls = []
    for c in cands:
        tier = c.get("tier")
        if tier in tier_counts:
            tier_counts[tier] += 1
        lu = c.get("listing_url")
        listing_urls.append({
            "listing_url": lu,
            "domain": c.get("domain"),
            "tier": tier,
            "match_type": c.get("match_type"),
            "listing_title": c.get("listing_title"),
            "company_name": c.get("company_name"),
            "overall_score": c.get("overall_score"),
            "authorization_status": c.get("authorization_status"),
            "sources": c.get("sources") or [],
        })
    inventory.append({
        "code": p.get("code"),
        "description": p.get("description"),
        "reference": p.get("reference"),
        "manufacturer": p.get("manufacturer"),
        "num_candidates": len(cands),
        "tier_counts": tier_counts,
        "reported_tier_counts": p.get("tier_counts"),
        "candidates": listing_urls,
    })

Path(Path(__file__).parent / "hybrid_inventory.json").write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding="utf-8")

print("\n=== PER-PART LINK COUNTS ===")
grand_total = 0
grand_with_url = 0
for inv in inventory:
    n = inv["num_candidates"]
    with_url = sum(1 for c in inv["candidates"] if c["listing_url"])
    grand_total += n
    grand_with_url += with_url
    tc = inv["tier_counts"]
    print(f"{inv['code']:12} cands={n:4} with_listing_url={with_url:4} "
          f"HC={tc['high_confidence']:3} REL={tc['relevant']:4} REJ={tc['rejected']:4}")
print(f"\nGRAND candidates={grand_total}  with_listing_url={grand_with_url}")
