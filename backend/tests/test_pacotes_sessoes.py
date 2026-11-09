import pytest
from app import db


async def test_ciclo_completo_pacote_e_vinculo_sessoes(cliente, dono):
    p = await dono.fetchval(
        "INSERT INTO profissionais (nome, email, slug, clerk_user_id) VALUES ('Psi Pacotes', 'pacotes@psi.com', 'psi-pacotes', 'user_pacotes_test') RETURNING id"
    )
    pac = await dono.fetchval(
        "INSERT INTO pacientes (profissional_id, nome, telefone) VALUES ($1, 'Paciente Pacote', '5527999990005') RETURNING id",
        p,
    )
    H = {"x-teste-clerk": "user_pacotes_test"}

    # 1. Criar pacote de 4 sessões por R$ 600
    res_pacote = await cliente.post(
        f"/pacientes/{pac}/pacotes",
        headers=H,
        json={
            "nome": "Pacote Mensal - 4 Sessões",
            "quantidade_total": 4,
            "valor_total": 600.00,
            "forma_pagamento": "Pix",
            "status_pagamento": "pago",
            "observacoes": "1 sessão por semana às terças",
        },
    )
    assert res_pacote.status_code == 201
    pacote_id = res_pacote.json()["id"]

    # 2. Listar pacotes do paciente
    lista = await cliente.get(f"/pacientes/{pac}/pacotes", headers=H)
    assert lista.status_code == 200
    assert len(lista.json()) == 1
    pct = lista.json()[0]
    assert pct["id"] == pacote_id
    assert pct["quantidade_total"] == 4
    assert pct["quantidade_utilizada"] == 0
    assert pct["status"] == "ativo"

    # 3. Criar uma sessão para o paciente e vincular ao pacote
    local_id = await dono.fetchval(
        "INSERT INTO locais (profissional_id, nome) VALUES ($1, 'Consultório Principal') RETURNING id",
        p,
    )
    s1 = await dono.fetchval(
        """
        INSERT INTO sessoes (profissional_id, paciente_id, local_id, data_hora, duracao_minutos, status, status_pagamento)
        VALUES ($1, $2, $3, now(), 50, 'confirmada', 'pendente')
        RETURNING id
        """,
        p,
        pac,
        local_id,
    )

    vinculo = await cliente.post(
        f"/sessoes/{s1}/vincular-pacote",
        headers=H,
        json={"pacote_id": pacote_id},
    )
    assert vinculo.status_code == 200

    # 4. Verificar detalhes do pacote com a sessão vinculada
    detalhe = await cliente.get(f"/pacotes/{pacote_id}", headers=H)
    assert detalhe.status_code == 200
    assert detalhe.json()["quantidade_utilizada"] == 1
    assert len(detalhe.json()["sessoes"]) == 1
    assert detalhe.json()["sessoes"][0]["id"] == s1
    assert detalhe.json()["sessoes"][0]["status_pagamento"] == "pago"


async def test_isolamento_multi_tenant_pacotes(cliente, dono):
    p1 = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,clerk_user_id) VALUES ('Psi 1','p1@psi.com','psi-1','user_psi1') RETURNING id")
    p2 = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,clerk_user_id) VALUES ('Psi 2','p2@psi.com','psi-2','user_psi2') RETURNING id")
    pac1 = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'Pac 1','5527999990006') RETURNING id", p1)

    H1 = {"x-teste-clerk": "user_psi1"}
    H2 = {"x-teste-clerk": "user_psi2"}

    # Psi 1 cria pacote
    res = await cliente.post(f"/pacientes/{pac1}/pacotes", headers=H1, json={
        "nome": "Pacote Exclusivo",
        "quantidade_total": 5,
        "valor_total": 750.00,
    })
    assert res.status_code == 201
    pacote_id = res.json()["id"]

    # Psi 2 tenta ler ou listar pacote de Pac 1
    lista_psi2 = await cliente.get(f"/pacientes/{pac1}/pacotes", headers=H2)
    assert lista_psi2.status_code == 200
    assert len(lista_psi2.json()) == 0, "Psi 2 não pode ver pacotes do paciente de Psi 1"

    detalhe_psi2 = await cliente.get(f"/pacotes/{pacote_id}", headers=H2)
    assert detalhe_psi2.status_code == 404, "Psi 2 não pode ver detalhes do pacote de Psi 1"
