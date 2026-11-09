import contextvars

import asyncpg

from app.config import settings

# id do profissional da requisição atual; None = sem contexto (nenhuma linha visível)
profissional_atual: contextvars.ContextVar[int | None] = contextvars.ContextVar("profissional_atual", default=None)


class _Aquisicao:
    def __init__(self, pool: asyncpg.Pool):
        self._pool = pool
        self._conn: asyncpg.Connection | None = None

    async def __aenter__(self) -> asyncpg.Connection:
        self._conn = await self._pool.acquire()
        try:
            valor = profissional_atual.get()
            await self._conn.execute(
                "SELECT set_config('app.profissional_id', $1, false)", "" if valor is None else str(valor)
            )
        except BaseException:
            await self._pool.release(self._conn)
            raise
        return self._conn

    async def __aexit__(self, *exc) -> None:
        conn, self._conn = self._conn, None
        try:
            await conn.execute("RESET app.profissional_id")
        finally:
            await self._pool.release(conn)


class TenantPool:
    """Mesma interface usada pelo código (acquire/fetch/fetchrow/fetchval/execute), mas toda
    conexão sai com o contexto de profissional da requisição e volta limpa."""

    def __init__(self, pool: asyncpg.Pool):
        self._pool = pool

    def acquire(self) -> _Aquisicao:
        return _Aquisicao(self._pool)

    async def fetch(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetch(*a, **k)

    async def fetchrow(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetchrow(*a, **k)

    async def fetchval(self, *a, **k):
        async with self.acquire() as c:
            return await c.fetchval(*a, **k)

    async def execute(self, *a, **k):
        async with self.acquire() as c:
            return await c.execute(*a, **k)

    async def close(self) -> None:
        await self._pool.close()


pool: TenantPool | None = None


async def connect() -> None:
    global pool
    # min_size=0 (o default do asyncpg é 10) — com um mínimo fixo, o pool mantém
    # essas conexões abertas pra sempre, mesmo sem uso nenhum, o que impede o
    # compute do banco (Neon) de suspender por inatividade (scale to zero) e
    # estoura a cota de horas de compute do plano bem antes do mês fechar. Com
    # min_size=0, as conexões ociosas fecham sozinhas (max_inactive_connection_lifetime,
    # 5 min por padrão) e o compute consegue dormir de verdade.
    # A URL deve ser a DIRETA (sem "-pooler"): o contexto é definido por conexão.
    pool = TenantPool(await asyncpg.create_pool(settings.database_url, min_size=0, max_size=10))


async def disconnect() -> None:
    if pool is not None:
        await pool.close()
