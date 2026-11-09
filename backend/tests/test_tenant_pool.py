import pytest_asyncio

from app import db


@pytest_asyncio.fixture
async def pool(urls, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "database_url", urls["app"])
    await db.connect()
    yield db.pool
    await db.disconnect()


async def _dois(dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@t.com','a-t') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@t.com','b-t') RETURNING id")
    await dono.execute("INSERT INTO locais (profissional_id, nome) VALUES ($1,'LA'), ($2,'LB')", a, b)
    return a, b


async def test_sem_contexto_nada_visivel(pool, dono):
    await _dois(dono)
    db.profissional_atual.set(None)
    async with pool.acquire() as conn:
        assert await conn.fetchval("SELECT count(*) FROM locais") == 0


async def test_contexto_isola_e_nao_vaza_entre_usos(pool, dono):
    a, b = await _dois(dono)
    db.profissional_atual.set(a)
    async with pool.acquire() as conn:
        assert [r["nome"] for r in await conn.fetch("SELECT nome FROM locais")] == ["LA"]
    db.profissional_atual.set(b)
    assert [r["nome"] for r in await pool.fetch("SELECT nome FROM locais")] == ["LB"]
    db.profissional_atual.set(None)
    assert await pool.fetchval("SELECT count(*) FROM locais") == 0
