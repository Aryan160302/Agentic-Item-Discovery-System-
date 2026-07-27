import asyncio
import asyncpg

async def main():
    conn = await asyncpg.connect('postgresql://parzival:password123@localhost:5432/procurement')
    rows = await conn.fetch('SELECT id, original_prompt, status, created_at FROM search_sessions ORDER BY created_at DESC LIMIT 10')
    for r in rows:
        p_count = await conn.fetchval('SELECT COUNT(*) FROM products WHERE session_id = $1', r['id'])
        s_count = await conn.fetchval('SELECT COUNT(*) FROM sellers WHERE session_id = $1', r['id'])
        print(f"ID: {r['id']} | Status: {r['status']} | Products: {p_count} | Sellers: {s_count} | Prompt: {r['original_prompt'][:50]}")
    await conn.close()

if __name__ == '__main__':
    asyncio.run(main())
