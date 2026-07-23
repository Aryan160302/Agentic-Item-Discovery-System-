"""Extract today's sessions and match against base report 14 parts."""
import asyncio
import json, re

# Load base report parts
with open(r"C:\Users\parzival\Downloads\hybrid-final-report 1.html", "r", encoding="utf-8") as f:
    html = f.read()
match = re.search(r'<script id="report-data" type="application/json">(.*?)</script>', html, re.DOTALL)
base_data = json.loads(match.group(1))

base_parts = []
for p in base_data["parts"]:
    base_parts.append({
        "code": p["code"],
        "description": p["description"][:100],
        "manufacturer": p.get("manufacturer"),
        "reference": p.get("reference"),
    })

# Print the 14 base items
print("=== BASE REPORT: 14 PARTS ===")
for i, bp in enumerate(base_parts):
    print(f"  [{i+1}] {bp['code']} — {bp['description']}")

async def main():
    import asyncpg
    conn = await asyncpg.connect(
        user="parzival", password="password123",
        database="procurement", host="localhost", port=5432
    )

    # Get today's complete sessions  
    today = await conn.fetch("""
        SELECT id, original_prompt, status, created_at
        FROM search_sessions
        WHERE created_at >= '2026-07-23T00:00:00+00:00'
        AND status = 'complete'
        ORDER BY created_at ASC
    """)

    print(f"\n=== TODAY'S COMPLETE SESSIONS: {len(today)} ===")
    for s in today:
        print(f"  {s['id']} | {s['original_prompt'][:100]} | {s['created_at']}")

    # Try to match them to base parts
    print(f"\n=== MATCHING ===")
    matched = []
    for s in today:
        prompt = s['original_prompt'].upper()
        for bp in base_parts:
            code = bp['code'].upper()
            ref = (bp['reference'] or '').upper()
            desc_words = bp['description'].upper()[:50]
            # Match by code, reference, or description keywords
            if code in prompt or (ref and ref in prompt) or desc_words[:30] in prompt:
                p_count = await conn.fetchval("SELECT COUNT(*) FROM products WHERE session_id = $1", s['id'])
                s_count = await conn.fetchval("SELECT COUNT(*) FROM sellers WHERE session_id = $1", s['id'])
                matched.append({
                    "session_id": str(s['id']),
                    "prompt": s['original_prompt'][:120],
                    "base_code": bp['code'],
                    "base_desc": bp['description'],
                    "product_count": p_count,
                    "seller_count": s_count,
                })
                print(f"  MATCH: {bp['code']} <-> Session {s['id']}")
                print(f"    Our pipeline: {p_count} products, {s_count} sellers")
                break
        else:
            print(f"  NO MATCH for session: {s['original_prompt'][:80]}")

    # Deduplicate: if multiple sessions match same code, pick latest
    seen_codes = {}
    for m in matched:
        code = m["base_code"]
        if code not in seen_codes:
            seen_codes[code] = m
        else:
            # Keep the one with more products
            if m["product_count"] > seen_codes[code]["product_count"]:
                seen_codes[code] = m

    print(f"\n=== FINAL MATCHED PARTS: {len(seen_codes)} / 14 ===")
    for code, m in seen_codes.items():
        print(f"  {code}: {m['product_count']} products, {m['seller_count']} sellers (session: {m['session_id'][:8]})")

    unmatched = [bp['code'] for bp in base_parts if bp['code'] not in seen_codes]
    print(f"\n=== UNMATCHED BASE PARTS ({len(unmatched)}) ===")
    for u in unmatched:
        desc = next(bp['description'] for bp in base_parts if bp['code'] == u)
        print(f"  {u}: {desc}")

    await conn.close()

asyncio.run(main())
