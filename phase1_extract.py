"""Phase 1: Extract structured data from both our pipeline DB and the base report
for the 6 overlapping parts. Outputs a single JSON file for Phase 2+3."""
import asyncio
import json
import re

# --- 1. Parse base report ---
with open(r"C:\Users\parzival\Downloads\hybrid-final-report 1.html", "r", encoding="utf-8") as f:
    html = f.read()
m = re.search(r'<script id="report-data" type="application/json">(.*?)</script>', html, re.DOTALL)
base_data = json.loads(m.group(1))

# The 6 parts our pipeline ran on today
MATCHED_PARTS = {
    "CC72100016": "e3485219-4eee-417b-b134-8e0cd3575dd5",
    "2914A0100":  "f01361f9-45fa-4d02-aaf8-846b964488fd",
    "CCCL450002": "c31b4c2a-4f5a-4f43-a3ef-ef36d5347595",
    "2131A0319":  "cca11151-c6b3-4889-9650-ee4e0babac4e",
    "AS38300001": "6ac4f0f3-5afd-4180-b9fb-0d185f43a81f",
    "CCD4200108": "d89922a4-6c00-4985-9540-25423acfa5cb",
}

# Extract base report data for the 6 parts
base_parts = {}
for p in base_data["parts"]:
    if p["code"] in MATCHED_PARTS:
        candidates = []
        for c in p["candidates"]:
            candidates.append({
                "company_name": c.get("company_name", "Unknown"),
                "domain": c.get("domain"),
                "tier": c.get("tier"),
                "overall_score": c.get("overall_score"),
                "technical_score": c.get("technical_score"),
                "trust_score": c.get("trust_score"),
                "evidence_score": c.get("evidence_score"),
                "contactability_score": c.get("contactability_score"),
                "match_type": c.get("match_type"),
                "listing_url": c.get("listing_url"),
                "listing_title": c.get("listing_title", ""),
                "country": c.get("country"),
                "source": c.get("source"),
                "trust_signals": c.get("trust_signals", []),
                "red_flags": c.get("red_flags", []),
                "authorization_status": c.get("authorization_status"),
            })
        base_parts[p["code"]] = {
            "description": p["description"],
            "manufacturer": p.get("manufacturer"),
            "reference": p.get("reference"),
            "total_candidates": len(p["candidates"]),
            "high_confidence": sum(1 for c in p["candidates"] if c.get("tier") == "high_confidence"),
            "relevant": sum(1 for c in p["candidates"] if c.get("tier") == "relevant"),
            "rejected": sum(1 for c in p["candidates"] if c.get("tier") == "rejected"),
            "candidates": candidates,  # all tiers
        }

# --- 2. Extract our pipeline DB data ---
async def extract_pipeline():
    import asyncpg
    conn = await asyncpg.connect(
        user="parzival", password="password123",
        database="procurement", host="localhost", port=5432
    )

    pipeline_parts = {}
    for code, sid in MATCHED_PARTS.items():
        uid = __import__("uuid").UUID(sid)

        # Get session prompt
        session = await conn.fetchrow(
            "SELECT original_prompt FROM search_sessions WHERE id = $1", uid
        )

        # Get products with seller join
        products = await conn.fetch("""
            SELECT p.id, p.product_name, p.url, p.price, p.currency, p.price_range,
                   p.match_score, p.match_reasoning, p.description, p.scrape_adapter,
                   p.specs,
                   s.name as seller_name, s.domain as seller_domain, s.website as seller_website,
                   s.email as seller_email, s.phone as seller_phone,
                   s.city as seller_city, s.country as seller_country,
                   s.reliability_score, s.verified, s.business_type, s.source as seller_source
            FROM products p
            LEFT JOIN sellers s ON p.seller_id = s.id
            WHERE p.session_id = $1
            ORDER BY p.match_score DESC NULLS LAST
        """, uid)

        # Get all sellers
        sellers = await conn.fetch("""
            SELECT id, name, website, domain, email, phone, city, country,
                   business_type, reliability_score, verified, verification_details,
                   source, source_url
            FROM sellers
            WHERE session_id = $1
            ORDER BY reliability_score DESC NULLS LAST
        """, uid)

        pipeline_parts[code] = {
            "session_id": sid,
            "prompt": session["original_prompt"] if session else "",
            "product_count": len(products),
            "seller_count": len(sellers),
            "products": [
                {
                    "id": str(p["id"]),
                    "name": p["product_name"] or "Unknown",
                    "url": p["url"] or "",
                    "price": float(p["price"]) if p["price"] else None,
                    "currency": p["currency"],
                    "match_score": float(p["match_score"]) if p["match_score"] else None,
                    "match_reasoning": p["match_reasoning"] or "",
                    "description": p["description"] or "",
                    "scrape_adapter": p["scrape_adapter"],
                    "seller_name": p["seller_name"] or "Unknown",
                    "seller_domain": p["seller_domain"],
                    "seller_website": p["seller_website"],
                    "seller_email": p["seller_email"],
                    "seller_phone": p["seller_phone"],
                    "seller_city": p["seller_city"],
                    "seller_country": p["seller_country"],
                    "reliability_score": float(p["reliability_score"]) if p["reliability_score"] else None,
                    "verified": p["verified"],
                }
                for p in products
            ],
            "sellers": [
                {
                    "id": str(s["id"]),
                    "name": s["name"],
                    "website": s["website"],
                    "domain": s["domain"],
                    "email": s["email"],
                    "phone": s["phone"],
                    "city": s["city"],
                    "country": s["country"],
                    "business_type": s["business_type"],
                    "reliability_score": float(s["reliability_score"]) if s["reliability_score"] else None,
                    "verified": s["verified"],
                    "source": s["source"],
                }
                for s in sellers
            ],
        }

    await conn.close()
    return pipeline_parts

pipeline_parts = asyncio.run(extract_pipeline())

# --- 3. Combine and save ---
combined = {
    "base_report_summary": base_data["summary"],
    "matched_parts": {},
}

for code in MATCHED_PARTS:
    combined["matched_parts"][code] = {
        "base": base_parts.get(code, {}),
        "pipeline": pipeline_parts.get(code, {}),
    }

with open("verification_data.json", "w", encoding="utf-8") as f:
    json.dump(combined, f, indent=2, default=str)

print("Phase 1 complete. Saved verification_data.json")
for code in MATCHED_PARTS:
    bp = base_parts.get(code, {})
    pp = pipeline_parts.get(code, {})
    print(f"  {code}:")
    print(f"    Base: {bp.get('total_candidates', 0)} candidates ({bp.get('high_confidence', 0)} HC, {bp.get('relevant', 0)} REL)")
    print(f"    Pipeline: {pp.get('product_count', 0)} products, {pp.get('seller_count', 0)} sellers")
    # Count URLs we can verify
    urls = [p["url"] for p in pp.get("products", []) if p.get("url") and p["url"].startswith("http")]
    print(f"    Verifiable URLs: {len(urls)}")
