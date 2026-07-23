import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

async def run():
    engine = create_async_engine('postgresql+asyncpg://parzival:password123@localhost:5432/procurement')
    async with engine.connect() as conn:
        result = await conn.execute(text('SELECT id, status, created_at FROM search_sessions ORDER BY created_at DESC LIMIT 5;'))
        for row in result.fetchall():
            print(row)
    await engine.dispose()

asyncio.run(run())
