import pytest
from app import db


async def test_isolamento_recibos(urls, dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp) VALUES ('Dra A','dra_rec@a.com','dra-rec-a','CRP 16/101') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp) VALUES ('Dr B','dr_rec@b.com','dr-rec-b','CRP 16/102') RETURNING id")
    pa = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone,cpf) VALUES ($1,'Paciente A','5527999990010','111.222.333-44') RETURNING id", a)

    # Dra A cria recibo
    await dono.execute("""
        INSERT INTO recibos (profissional_id, paciente_id, numero_recibo, valor, valor_extenso, forma_pagamento, mes_referencia, datas_sessoes, descricao, token_validacao)
        VALUES ($1, $2, 'REC-2026-0001', 600.00, 'seiscentos reais', 'pix', '11/2026', ARRAY['02/11/2026', '09/11/2026'], '4 sessões de psicoterapia', 'tok-rec-123')
    """, a, pa)

    # Dr B tenta ler
    db.profissional_atual.set(b)
    from app.config import settings
    settings.database_url = urls["app"]
    await db.connect()

    recibos_b = await db.pool.fetch("SELECT * FROM recibos")
    assert len(recibos_b) == 0, "Dr B não deve ver recibos da Dra A"

    # Dra A lê
    db.profissional_atual.set(a)
    recibos_a = await db.pool.fetch("SELECT * FROM recibos")
    assert len(recibos_a) == 1
    assert recibos_a[0]["numero_recibo"] == "REC-2026-0001"
    assert float(recibos_a[0]["valor"]) == 600.00

    await db.disconnect()
    db.profissional_atual.set(None)


async def test_validacao_publica_recibo(dono):
    p = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp,cpf_cnpj) VALUES ('Dra Recibo','rec@p.com','dra-rec','CRP 16/555','123.456.789-00') RETURNING id")
    pac = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone,cpf) VALUES ($1,'Paciente Recibo','5527999990011','987.654.321-11') RETURNING id", p)

    await dono.execute("""
        INSERT INTO recibos (profissional_id, paciente_id, numero_recibo, valor, valor_extenso, forma_pagamento, mes_referencia, datas_sessoes, descricao, token_validacao)
        VALUES ($1, $2, 'REC-2026-0099', 400.00, 'quatrocentos reais', 'pix', '11/2026', ARRAY['05/11/2026', '12/11/2026'], 'Psicoterapia clínica', 'tok-recibo-publico-valid')
    """, p, pac)

    rec = await dono.fetchrow("SELECT * FROM fn_validar_recibo_publico('tok-recibo-publico-valid')")
    assert rec is not None
    assert rec["profissional_crp"] == "CRP 16/555"
    assert rec["paciente_nome"] == "Paciente Recibo"
    assert rec["paciente_cpf"] == "987.654.321-11"
    assert rec["valor_extenso"] == "quatrocentos reais"

    invalido = await dono.fetchrow("SELECT * FROM fn_validar_recibo_publico('tok-inexistente')")
    assert invalido is None


async def test_api_emitir_e_listar_recibos(cliente, dono):
    p = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp,cpf_cnpj,clerk_user_id) VALUES ('Dra Recibo API','rec_api@psi.com','dra-rec-api','CRP 16/888','111.111.111-11','user_recibo_e2e') RETURNING id")
    pac = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'Mariana Consulta','5527999990012') RETURNING id", p)
    H = {"x-teste-clerk": "user_recibo_e2e"}

    # 1. Emitir recibo informando CPF do paciente
    resp = await cliente.post(f"/pacientes/{pac}/recibos", headers=H, json={
        "valor": 750.50,
        "mes_referencia": "11/2026",
        "forma_pagamento": "pix",
        "datas_sessoes": ["03/11/2026", "10/11/2026", "17/11/2026"],
        "paciente_cpf": "333.444.555-66"
    })
    assert resp.status_code == 201
    dados = resp.json()
    assert dados["valor"] == 750.50
    assert "setecentos e cinquenta reais e cinquenta centavos" in dados["valor_extenso"]
    assert "REC-2026-" in dados["numero_recibo"]
    token = dados["token_validacao"]
    recibo_id = dados["id"]

    # 2. Listar recibos do paciente
    lista = await cliente.get(f"/pacientes/{pac}/recibos", headers=H)
    assert lista.status_code == 200
    assert len(lista.json()) == 1
    assert lista.json()[0]["numero_recibo"] == dados["numero_recibo"]

    # 3. Obter detalhes do recibo
    detalhe = await cliente.get(f"/recibos/{recibo_id}", headers=H)
    assert detalhe.status_code == 200
    assert detalhe.json()["paciente_cpf"] == "333.444.555-66"
    assert detalhe.json()["profissional_crp"] == "CRP 16/888"

    # 4. Rota pública de validação sem token
    pub = await cliente.get(f"/publico/recibos/validar/{token}")
    assert pub.status_code == 200
    assert pub.json()["paciente_nome"] == "Mariana Consulta"
    assert pub.json()["paciente_cpf"] == "333.444.555-66"
