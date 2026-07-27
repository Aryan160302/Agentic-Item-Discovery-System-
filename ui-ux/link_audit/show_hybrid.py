import json
from pathlib import Path
d = json.loads((Path(__file__).parent / "hybrid_inventory.json").read_text(encoding="utf-8"))
print("=== 14 HYBRID PARTS ===")
for i, c in enumerate(d):
    print(f"{i:2} | {c['code']:12} | ref={c['reference']} | {str(c['description'])[:75]}")
print("\n=== COUNTS ===")
gt = gu = 0
for c in d:
    n = c["num_candidates"]; wu = sum(1 for x in c["candidates"] if x["listing_url"])
    gt += n; gu += wu; tc = c["tier_counts"]
    print(f"{c['code']:12} cands={n:4} url={wu:4} HC={tc['high_confidence']:3} REL={tc['relevant']:4} REJ={tc['rejected']:4}")
print(f"TOTAL cands={gt} with_url={gu}")
