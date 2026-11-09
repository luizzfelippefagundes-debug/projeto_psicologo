import os
import uuid

import asyncpg
import pytest_asyncio

from scripts.migrar import migrar

ADMIN = os.environ.get("TESTE_ADMIN_URL", "postgresql://postgres:postgres@127.0.0.1:55432/postgres")
SENHA_APP = "senha_app_teste"


@pytest_asyncio.fixture(scope="session")
async def urls():
    nome = f"clinic_teste_{uuid.uuid4().hex[:8]}"
    admin = await asyncpg.connect(ADMIN)
    await admin.execute(f'CREATE DATABASE "{nome}"')
    base = ADMIN.rsplit("/", 1)[0]
    dono = f"{base}/{nome}"
    await migrar(dono, SENHA_APP)
    host = base.split("@", 1)[1]
    app = f"postgresql://app_user:{SENHA_APP}@{host}/{nome}"
    yield {"dono": dono, "app": app}
    await admin.execute(f'DROP DATABASE "{nome}" WITH (FORCE)')
    await admin.close()


@pytest_asyncio.fixture
async def dono(urls):
    c = await asyncpg.connect(urls["dono"])
    yield c
    await c.close()


@pytest_asyncio.fixture
async def app_conn(urls):
    c = await asyncpg.connect(urls["app"])
    yield c
    await c.close()
