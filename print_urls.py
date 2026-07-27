"""Load verification_data.json and print top 10 URLs per part for verification."""
import json

with open("verification_data.json", "r", encoding="utf-8") as f:
    data = json.load(f)

for code, info in data["matched_parts"].items():
    pipeline = info["pipeline"]
    products = pipeline.get("products", [])
    # Get top 10 products with valid HTTP URLs, sorted by match_score desc
    valid = [p for p in products if p.get("url", "").startswith("http")]
    top10 = valid[:10]
    print(f"\n=== {code}: {pipeline.get('prompt', '')[:80]} ===")
    for i, p in enumerate(top10):
        print(f"  [{i+1}] Score:{p['match_score']} | {p['name'][:60]}")
        print(f"      Seller: {p['seller_name']} | URL: {p['url'][:100]}")
