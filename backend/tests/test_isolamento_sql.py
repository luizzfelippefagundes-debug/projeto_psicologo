import asyncpg
import pytest


async def _semear(dono):
    """Cria A e B e uma linha mínima de A em cada tabela principal. Devolve ids."""
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@iso.com','a-iso') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@iso.com','b-iso') RETURNING id")
    loc = await dono.fetchval("INSERT INTO locais (profissional_id,nome) VALUES ($1,'SEGREDO-A') RETURNING id", a)
    pac = await dono.fetchval(
        "INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'SEGREDO-A','5527900000001') RETURNING id", a)
    await dono.execute(
        "INSERT INTO sessoes (profissional_id,paciente_id,local_id,data_hora) VALUES ($1,$2,$3, now() + interval '1 day')", a, pac, loc)
    await dono.execute(
        "INSERT INTO regras_horario (profissional_id,local_id,dia_semana,hora_inicio,hora_fim) VALUES ($1,$2,1,'08:00','12:00')", a, loc)
    await dono.execute(
        "INSERT INTO anamnese_respostas (profissional_id,paciente_id,token,tipo_formulario) VALUES ($1,$2,'tok-a','adulto')", a, pac)
    await dono.execute(
        "INSERT INTO bloqueios_horario (profissional_id,data_inicio,data_fim,motivo) VALUES ($1, now(), now() + interval '1 hour','SEGREDO-A')", a)
    return a, b


async def _como(urls, pid):
    c = await asyncpg.connect(urls["app"])
    await c.execute("SELECT set_config('app.profissional_id', $1, false)", "" if pid is None else str(pid))
    return c


async def test_b_nao_ve_nada_de_a_em_nenhuma_tabela(urls, dono):
    a, b = await _semear(dono)
    c = await _como(urls, b)
    tabelas = [r["tablename"] for r in await dono.fetch(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename NOT IN ('_migracoes','convites')")]
    for t in tabelas:
        assert await c.fetchval(f'SELECT count(*) FROM "{t}" WHERE {"id" if t == "profissionais" else "profissional_id"} = $1', a) == 0, t
    await c.close()


async def test_a_ve_os_proprios_dados(urls, dono):
    a, _ = await _semear(dono)
    c = await _como(urls, a)
    assert await c.fetchval("SELECT count(*) FROM pacientes") == 1
    await c.close()


async def test_b_nao_altera_nem_apaga_dados_de_a(urls, dono):
    a, b = await _semear(dono)
    c = await _como(urls, b)
    assert await c.execute("UPDATE pacientes SET nome='HACK'") == "UPDATE 0"
    assert await c.execute("DELETE FROM pacientes") == "DELETE 0"
    assert await c.execute("DELETE FROM sessoes") == "DELETE 0"
    with pytest.raises(asyncpg.PostgresError):   # não pode inserir linha em nome de A
        await c.execute("INSERT INTO locais (profissional_id,nome) VALUES ($1,'x')", a)
    await c.close()
    assert await dono.fetchval("SELECT nome FROM pacientes WHERE profissional_id=$1", a) == "SEGREDO-A"


async def test_sem_contexto_nada_visivel(urls, dono):
    await _semear(dono)
    c = await _como(urls, None)
    for t in ("profissionais", "pacientes", "sessoes", "locais", "anamnese_respostas", "regras_horario", "bloqueios_horario"):
        assert await c.fetchval(f'SELECT count(*) FROM "{t}"') == 0, t
    await c.close()
