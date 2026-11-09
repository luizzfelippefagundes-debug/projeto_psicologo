import pytest
from app import db


async def test_isolamento_prontuario_evolucoes(urls, dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('Dra A','dra@a.com','dra-a') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('Dr B','dr@b.com','dr-b') RETURNING id")
    pa = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'Paciente A','5527999990001') RETURNING id", a)
    
    # Dra A cria evolução
    await dono.execute("""
        INSERT INTO prontuario_evolucoes (profissional_id, paciente_id, demanda, intervencao, evolucao, notas_confidenciais)
        VALUES ($1, $2, 'Ansiedade', 'TCC Reestruturacao', 'Boa adesao', 'Segredo terapeuta A')
    """, a, pa)
    
    # Dr B tenta ler
    db.profissional_atual.set(b)
    from app.config import settings
    settings.database_url = urls["app"]
    await db.connect()
    
    evolucoes_b = await db.pool.fetch("SELECT * FROM prontuario_evolucoes")
    assert len(evolucoes_b) == 0, "Dr B nao deve ver evolucoes da Dra A"
    
    # Dra A lê
    db.profissional_atual.set(a)
    evolucoes_a = await db.pool.fetch("SELECT * FROM prontuario_evolucoes")
    assert len(evolucoes_a) == 1
    assert evolucoes_a[0]["demanda"] == "Ansiedade"
    
    await db.disconnect()
    db.profissional_atual.set(None)


async def test_validacao_publica_documento(dono):
    p = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp) VALUES ('Dra Teste','teste@p.com','dra-t','CRP 16/1234') RETURNING id")
    pac = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'Paciente Doc','5527999990002') RETURNING id", p)
    
    await dono.execute("""
        INSERT INTO documentos_psicologicos (profissional_id, paciente_id, tipo, titulo, conteudo_texto, token_validacao)
        VALUES ($1, $2, 'declaracao_comparecimento', 'Declaração', 'Declaramos comparecimento...', 'tok-valido-123')
    """, p, pac)
    
    doc = await dono.fetchrow("SELECT * FROM fn_validar_documento_publico('tok-valido-123')")
    assert doc is not None
    assert doc["profissional_crp"] == "CRP 16/1234"
    assert doc["paciente_nome"] == "Paciente Doc"
    
    invalido = await dono.fetchrow("SELECT * FROM fn_validar_documento_publico('tok-inexistente')")
    assert invalido is None


async def test_api_criar_e_listar_evolucao_e_documento(cliente, dono):
    p = await dono.fetchval("INSERT INTO profissionais (nome,email,slug,crp,clerk_user_id) VALUES ('Dra Ana','ana@psi.com','dra-ana','CRP 16/999','user_ana_e2e') RETURNING id")
    pac = await dono.fetchval("INSERT INTO pacientes (profissional_id,nome,telefone) VALUES ($1,'Paciente Teste','5527999990003') RETURNING id", p)
    H = {"x-teste-clerk": "user_ana_e2e"}

    # 1. Criar evolução
    resp = await cliente.post(f"/pacientes/{pac}/evolucoes", headers=H, json={
        "paciente_id": pac,
        "demanda": "Luto parental",
        "intervencao": "Acolhimento e psicoeducação",
        "evolucao": "Paciente expressou angústia de forma contida.",
        "encaminhamentos": "Retorno semanal"
    })
    assert resp.status_code == 201
    
    # 2. Listar evoluções
    lista = await cliente.get(f"/pacientes/{pac}/evolucoes", headers=H)
    assert lista.status_code == 200
    assert len(lista.json()) == 1
    assert lista.json()[0]["demanda"] == "Luto parental"

    # 3. Emitir documento
    doc_resp = await cliente.post(f"/pacientes/{pac}/documentos", headers=H, json={
        "tipo": "declaracao_comparecimento",
        "titulo": "Declaração de Comparecimento",
        "conteudo_texto": "Declaro para os devidos fins que compareceu..."
    })
    assert doc_resp.status_code == 201
    token = doc_resp.json()["token_validacao"]

    # 4. Validar rota pública do documento sem login
    pub = await cliente.get(f"/publico/documentos/validar/{token}")
    assert pub.status_code == 200
    assert pub.json()["paciente_nome"] == "Paciente Teste"
    assert pub.json()["profissional_crp"] == "CRP 16/999"

    # 5. Obter detalhes completos para impressão
    doc_id = doc_resp.json()["id"]
    detalhes = await cliente.get(f"/documentos/{doc_id}", headers=H)
    assert detalhes.status_code == 200
    dados_doc = detalhes.json()
    assert dados_doc["id"] == doc_id
    assert dados_doc["profissional_nome"] == "Dra Ana"
    assert dados_doc["paciente_nome"] == "Paciente Teste"
    assert dados_doc["tipo"] == "declaracao_comparecimento"

