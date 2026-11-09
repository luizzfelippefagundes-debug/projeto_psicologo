"""Aplica db/schema_base.sql (só se o banco estiver vazio) e db/migracoes/*.sql em ordem.
Uso: DATABASE_URL_MIGRACAO=... APP_USER_SENHA=... python scripts/migrar.py"""
import asyncio
import os
import sys
from pathlib import Path

import asyncpg

RAIZ = Path(__file__).resolve().parents[2]


async def migrar(url: str, app_user_senha: str) -> None:
    conn = await asyncpg.connect(url)
    try:
        ja_tem = await conn.fetchval("SELECT to_regclass('public.profissionais') IS NOT NULL")
        if not ja_tem:
            await conn.execute((RAIZ / "db" / "schema_base.sql").read_text())
        await conn.execute(
            "CREATE TABLE IF NOT EXISTS _migracoes (nome TEXT PRIMARY KEY, aplicada_em TIMESTAMPTZ NOT NULL DEFAULT now())"
        )
        pasta = RAIZ / "db" / "migracoes"
        for arq in sorted(pasta.glob("*.sql")) if pasta.exists() else []:
            if await conn.fetchval("SELECT 1 FROM _migracoes WHERE nome = $1", arq.name):
                continue
            async with conn.transaction():
                await conn.execute(arq.read_text())
                await conn.execute("INSERT INTO _migracoes (nome) VALUES ($1)", arq.name)
            print(f"aplicada {arq.name}")
        # papel de aplicação: sem BYPASSRLS, sem ser dono
        existe = await conn.fetchval("SELECT 1 FROM pg_roles WHERE rolname = 'app_user'")
        if not existe:
            await conn.execute(await conn.fetchval(
                "SELECT format('CREATE ROLE app_user LOGIN NOBYPASSRLS NOSUPERUSER PASSWORD %L', $1::text)", app_user_senha))
        else:
            # mantém a senha do papel em sincronia com APP_USER_SENHA (idempotente)
            await conn.execute(await conn.fetchval("SELECT format('ALTER ROLE app_user PASSWORD %L', $1::text)", app_user_senha))
        await conn.execute("GRANT USAGE ON SCHEMA public TO app_user")
        await conn.execute("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user")
        await conn.execute("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user")
        await conn.execute("REVOKE ALL ON _migracoes FROM app_user")
        await conn.execute("GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO app_user")
    finally:
        await conn.close()


if __name__ == "__main__":
    url = os.environ["DATABASE_URL_MIGRACAO"]
    if "jamil" in url.lower():
        sys.exit("recusado: URL parece ser do sistema da Jamilly")
    asyncio.run(migrar(url, os.environ["APP_USER_SENHA"]))
