import json, re

with open(r"C:\Users\parzival\Downloads\hybrid-final-report 1.html", "r", encoding="utf-8") as f:
    html = f.read()

match = re.search(r'<script id="report-data" type="application/json">(.*?)</script>', html, re.DOTALL)
data = json.loads(match.group(1))

print("=== SUMMARY ===")
for k, v in data["summary"].items():
    print(f"  {k}: {v}")

print(f"\n=== ALL 14 PARTS ===")
for i, p in enumerate(data["parts"]):
    cands = p["candidates"]
    tiers = {}
    for c in cands:
        t = c.get("tier", "unknown")
        tiers[t] = tiers.get(t, 0) + 1
    print(f"\n[{i+1}] {p['code']}")
    print(f"    Desc: {p['description'][:100]}")
    print(f"    Manufacturer: {p.get('manufacturer', 'N/A')}")
    print(f"    Reference: {p.get('reference', 'N/A')}")
    print(f"    Total candidates: {len(cands)}")
    print(f"    Tiers: {tiers}")
