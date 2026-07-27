"""Phase 3: Compare results from today's pipeline run with the base report.
Outputs structured metrics to comparison_metrics.json."""
import json

# Load base data and verification results
with open("verification_data.json", "r", encoding="utf-8") as f:
    v_data = json.load(f)

with open("verification_results.json", "r", encoding="utf-8") as f:
    v_results = json.load(f)

comparison = {}

for code, info in v_data["matched_parts"].items():
    base = info["base"]
    pipeline = info["pipeline"]
    ver = v_results.get(code, {})
    
    # 1. Base Sellers
    base_sellers = {s["company_name"].lower().strip(): s for s in base.get("candidates", [])}
    base_hc_rel = {s["company_name"].lower().strip(): s for s in base.get("candidates", []) if s.get("tier") in ["high_confidence", "relevant"]}
    
    # 2. Pipeline Sellers
    pipe_sellers = {s["name"].lower().strip(): s for s in pipeline.get("sellers", [])}
    
    # Overlap
    overlap_all = set(base_sellers.keys()) & set(pipe_sellers.keys())
    overlap_hc_rel = set(base_hc_rel.keys()) & set(pipe_sellers.keys())
    
    # URL metrics
    total_checked = ver.get("total_checked", 0)
    alive = ver.get("alive", 0)
    dead = ver.get("dead", 0)
    keyword_matched = ver.get("with_keywords", 0)
    
    comparison[code] = {
        "description": base["description"],
        "base_stats": {
            "total_candidates": base["total_candidates"],
            "high_confidence": base["high_confidence"],
            "relevant": base["relevant"],
            "rejected": base["rejected"],
        },
        "pipeline_stats": {
            "product_count": pipeline["product_count"],
            "seller_count": pipeline["seller_count"],
        },
        "overlap": {
            "total_shared_sellers": len(overlap_all),
            "shared_hc_rel_sellers": len(overlap_hc_rel),
            "shared_seller_names": list(overlap_all),
        },
        "verification": {
            "total_checked": total_checked,
            "alive": alive,
            "dead": dead,
            "keyword_matched": keyword_matched,
            "liveness_rate": (alive / total_checked * 100) if total_checked > 0 else 0,
            "accuracy_rate": (keyword_matched / total_checked * 100) if total_checked > 0 else 0,
        }
    }

with open("comparison_metrics.json", "w", encoding="utf-8") as f:
    json.dump(comparison, f, indent=2)

print("Phase 3 complete. Saved comparison_metrics.json")
for code, comp in comparison.items():
    print(f"\n{code}:")
    print(f"  Base vs. Pipeline Sellers: {comp['base_stats']['total_candidates']} vs. {comp['pipeline_stats']['seller_count']}")
    print(f"  Shared Sellers: {comp['overlap']['total_shared_sellers']}")
    print(f"  Checked URLs Liveness: {comp['verification']['liveness_rate']:.1f}%")
