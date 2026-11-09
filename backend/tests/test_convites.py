import asyncpg
import pytest


async def test_sem_convite_nao_cria(app_conn, dono):
    r = await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_x','x@x.com','X','x')")
    assert r is None
    assert await dono.fetchval("SELECT count(*) FROM profissionais WHERE email='x@x.com'") == 0


async def test_com_convite_cria_uma_vez(app_conn, dono):
    await dono.execute("INSERT INTO convites (email) VALUES ('Ana@Clinica.com')")
    a = await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_ana','ana@clinica.com','Ana','ana')")
    assert a is not None
    # idempotente para o mesmo usuário
    assert await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_ana','ana@clinica.com','Ana','ana')") == a
    # convite já usado não serve para outro usuário
    assert await app_conn.fetchval("SELECT fn_criar_profissional_por_convite('user_outro','ana@clinica.com','Outra','outra')") is None
    assert await app_conn.fetchval("SELECT fn_profissional_id_por_clerk('user_ana')") == a


async def test_app_user_nao_le_convites_nem_cria_direto(app_conn):
    assert await app_conn.fetchval("SELECT count(*) FROM convites") == 0   # RLS sem política: nada visível
    with pytest.raises(asyncpg.PostgresError):
        await app_conn.execute("INSERT INTO profissionais (nome,email) VALUES ('Z','z@z.com')")
