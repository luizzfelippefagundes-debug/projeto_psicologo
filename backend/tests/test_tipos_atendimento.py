import pytest
from app import db


async def _profissional(dono, sufixo="t1"):
    return await dono.fetchval(
        "INSERT INTO profissionais (nome, email, slug, clerk_user_id, valor_consulta) "
        f"VALUES ('Psi {sufixo}', '{sufixo}@psi.com', 'psi-{sufixo}', 'user_{sufixo}', 400) RETURNING id"
    )


async def test_crud_e_isolamento_dos_tipos(cliente, dono):
    p1 = await _profissional(dono, "tipos1")
    p2 = await _profissional(dono, "tipos2")
    H1 = {"x-teste-clerk": "user_tipos1"}
    H2 = {"x-teste-clerk": "user_tipos2"}

    # a semente da migração 016 já criou os quatro formatos para quem existia antes;
    # para profissionais criados direto no banco pelo teste, começa vazio.
    assert (await cliente.get("/tipos-atendimento", headers=H1)).json() == []

    criado = await cliente.post("/tipos-atendimento", headers=H1, json={
        "nome": "Avaliação Neuropsicológica",
        "cobranca": "fechado",
        "valor": 3000,
        "sessoes_previstas": 6,
        "duracao_minutos": 90,
        "publico": False,
        "ordem": 4,
    })
    assert criado.status_code == 201, criado.text
    tipo = criado.json()
    assert tipo["valor"] == 3000.0 and tipo["sessoes_previstas"] == 6

    # nome repetido no mesmo profissional não passa
    repetido = await cliente.post("/tipos-atendimento", headers=H1, json={"nome": "Avaliação Neuropsicológica"})
    assert repetido.status_code == 409

    # o outro profissional não enxerga nem consegue editar
    assert (await cliente.get("/tipos-atendimento", headers=H2)).json() == []
    assert (await cliente.patch(f"/tipos-atendimento/{tipo['id']}", headers=H2, json={"valor": 1})).status_code == 404

    editado = await cliente.patch(f"/tipos-atendimento/{tipo['id']}", headers=H1, json={"valor": 3200.50})
    assert editado.status_code == 200 and editado.json()["valor"] == 3200.5

    # validações
    assert (await cliente.post("/tipos-atendimento", headers=H1, json={"nome": "X", "cobranca": "mensal"})).status_code == 400
    assert (await cliente.post("/tipos-atendimento", headers=H1, json={"nome": "X", "valor": -1})).status_code == 400
    assert (await cliente.post("/tipos-atendimento", headers=H1, json={"nome": "X", "duracao_minutos": 5})).status_code == 400


async def test_tipo_na_sessao_na_baixa_e_no_paciente(cliente, dono):
    p = await _profissional(dono, "tipos3")
    H = {"x-teste-clerk": "user_tipos3"}
    pac = await dono.fetchval(
        "INSERT INTO pacientes (profissional_id, nome, telefone) VALUES ($1, 'Paciente Tipos', '5527999990011') RETURNING id", p)
    loc = await dono.fetchval("INSERT INTO locais (profissional_id, nome) VALUES ($1, 'Sala 1') RETURNING id", p)

    primeira = (await cliente.post("/tipos-atendimento", headers=H, json={
        "nome": "Primeira Consulta", "valor": 400, "duracao_minutos": 90})).json()

    # agendar usando o tipo: a duração vem do tipo quando não é informada
    nova = await cliente.post("/sessoes", headers=H, json={
        "paciente_id": pac, "local_id": loc,
        "data_hora": "2027-03-10T14:00:00-03:00",
        "tipo_atendimento_id": primeira["id"],
    })
    assert nova.status_code == 201, nova.text
    sessao = nova.json()
    assert sessao["duracao_minutos"] == 90
    assert sessao["tipo_atendimento_id"] == primeira["id"]

    # tipo de outro profissional é recusado
    p2 = await _profissional(dono, "tipos4")
    alheio = await dono.fetchval(
        "INSERT INTO tipos_atendimento (profissional_id, nome, valor) VALUES ($1, 'Outro', 100) RETURNING id", p2)
    recusada = await cliente.post("/sessoes", headers=H, json={
        "paciente_id": pac, "local_id": loc,
        "data_hora": "2027-03-11T14:00:00-03:00",
        "tipo_atendimento_id": alheio,
    })
    assert recusada.status_code == 404

    # baixa de pagamento pode gravar/corrigir o tipo
    baixa = await cliente.patch(f"/sessoes/{sessao['id']}/pagamento", headers=H, json={
        "status_pagamento": "pago", "forma_pagamento": "Pix",
        "valor_cobrado": 350.0, "desconto_valor": 50.0, "desconto_percentual": 12.5,
        "tipo_atendimento_id": primeira["id"],
    })
    assert baixa.status_code == 200, baixa.text
    assert baixa.json()["sessao"]["tipo_atendimento_id"] == primeira["id"]

    # tipo padrão do paciente
    pat = await cliente.patch(f"/pacientes/{pac}", headers=H, json={"tipo_atendimento_padrao_id": primeira["id"]})
    assert pat.status_code == 200
    assert pat.json()["tipo_atendimento_padrao_id"] == primeira["id"]
    assert (await cliente.get(f"/pacientes/{pac}", headers=H)).json()["tipo_atendimento_padrao_id"] == primeira["id"]

    # apagar um tipo em uso apenas desativa
    apagar = await cliente.delete(f"/tipos-atendimento/{primeira['id']}", headers=H)
    assert apagar.status_code == 200 and apagar.json()["desativado"] is True
    assert (await cliente.get("/tipos-atendimento", headers=H)).json() == []
    assert len((await cliente.get("/tipos-atendimento?incluir_inativos=true", headers=H)).json()) == 1


async def test_tipos_publicos_no_link_de_agendamento(cliente, dono):
    p = await _profissional(dono, "tipos5")
    H = {"x-teste-clerk": "user_tipos5"}
    await dono.execute("INSERT INTO locais (profissional_id, nome) VALUES ($1, 'Sala')", p)
    await cliente.post("/tipos-atendimento", headers=H, json={"nome": "Consulta Unitária", "valor": 400})
    await cliente.post("/tipos-atendimento", headers=H, json={"nome": "Avaliação", "valor": 3000, "publico": False})

    publico = await cliente.get("/publico/profissional/psi-tipos5")
    assert publico.status_code == 200, publico.text
    nomes = [t["nome"] for t in publico.json()["tipos_atendimento"]]
    assert nomes == ["Consulta Unitária"]
