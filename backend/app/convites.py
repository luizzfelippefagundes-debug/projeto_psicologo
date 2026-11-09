"""Uso: DATABASE_URL_MIGRACAO=... python -m app.convites email1@x.com email2@y.com"""
import asyncio
import os
import sys

import asyncpg


async def main(emails: list[str]) -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL_MIGRACAO"])
    for e in emails:
        await conn.execute("INSERT INTO convites (email) VALUES ($1) ON CONFLICT DO NOTHING", e.strip())
        print(f"convidado: {e.strip()}")
    await conn.close()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
