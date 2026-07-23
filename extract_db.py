"""Extract today's pipeline run data from the PostgreSQL database."""
import asyncio
import json
from datetime import datetime, timezone

async def main():
    import asyncpg
    conn = await asyncpg.connect(
        user="parzival", password="password123",
        database="procurement", host="localhost", port=5432
    )

    # Get today's sessions (UTC date = July 23, 2026) 
    # Also get recent sessions from yesterday to be safe
    sessions = await conn.fetch("""
        SELECT id, status, original_prompt, created_at
        FROM search_sessions
        WHERE created_at >= '2026-07-22T00:00:00+00:00'
        ORDER BY created_at DESC
    """)

    print(f"=== SESSIONS (since Jul 22) ===")
    print(f"Total: {len(sessions)}")
    for s in sessions:
        print(f"\n  ID: {s['id']}")
        print(f"  Status: {s['status']}")
        print(f"  Prompt: {s['original_prompt'][:120]}")
        print(f"  Created: {s['created_at']}")

    # For today's complete sessions, get product+seller counts
    today_sessions = await conn.fetch("""
        SELECT id, original_prompt, status, created_at
        FROM search_sessions
        WHERE created_at >= '2026-07-23T00:00:00+00:00'
        AND status = 'complete'
        ORDER BY created_at DESC
    """)

    print(f"\n\n=== TODAY'S COMPLETE SESSIONS ===")
    print(f"Total: {len(today_sessions)}")

    for s in today_sessions:
        sid = s['id']
        p_count = await conn.fetchval("SELECT COUNT(*) FROM products WHERE session_id = $1", sid)
        s_count = await conn.fetchval("SELECT COUNT(*) FROM sellers WHERE session_id = $1", sid)
        print(f"\n  ID: {sid}")
        print(f"  Prompt: {s['original_prompt'][:120]}")
        print(f"  Products: {p_count}, Sellers: {s_count}")
        print(f"  Created: {s['created_at']}")

    # Dump full data for each today session
    print(f"\n\n=== DETAILED DATA FOR TODAY'S SESSIONS ===")
    for s in today_sessions:
        sid = s['id']
        products = await conn.fetch("""
            SELECT p.id, p.product_name, p.url, p.price, p.currency, p.match_score, 
                   p.match_reasoning, p.scrape_adapter, p.description,
                   sel.name as seller_name, sel.domain as seller_domain, 
                   sel.reliability_score, sel.verified, sel.city, sel.country
            FROM products p
            LEFT JOIN sellers sel ON p.seller_id = sel.id
            WHERE p.session_id = $1
            ORDER BY p.match_score DESC NULLS LAST
        """, sid)

        sellers = await conn.fetch("""
            SELECT id, name, website, domain, email, phone, city, country,
                   business_type, reliability_score, verified, verification_details,
                   source
            FROM sellers
            WHERE session_id = $1
            ORDER BY reliability_score DESC NULLS LAST
        """, sid)

        print(f"\n--- Session: {sid} ---")
        print(f"    Prompt: {s['original_prompt'][:120]}")
        print(f"    Products ({len(products)}):")
        for p in products[:5]:
            print(f"      - {p['product_name'] or 'N/A'} | Score: {p['match_score']} | URL: {(p['url'] or '')[:80]}")
            print(f"        Seller: {p['seller_name'] or 'N/A'} | Domain: {p['seller_domain'] or 'N/A'}")
        if len(products) > 5:
            print(f"      ... and {len(products)-5} more")
        
        print(f"    Sellers ({len(sellers)}):")
        for sl in sellers[:5]:
            print(f"      - {sl['name']} | Score: {sl['reliability_score']} | Domain: {sl['domain'] or 'N/A'} | Verified: {sl['verified']}")
        if len(sellers) > 5:
            print(f"      ... and {len(sellers)-5} more")

    await conn.close()

asyncio.run(main())
