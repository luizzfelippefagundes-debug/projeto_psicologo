async def test_webhook_whatsapp_desligado_404(cliente):
    r = await cliente.post("/webhook/whatsapp", json={})
    assert r.status_code == 404


async def test_agendamento_publico_enxerga_so_o_proprio_profissional(cliente, dono):
    a = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('A','a@p.com','dra-a') RETURNING id")
    b = await dono.fetchval("INSERT INTO profissionais (nome,email,slug) VALUES ('B','b@p.com','dr-b') RETURNING id")
    await dono.execute("INSERT INTO locais (profissional_id,nome) VALUES ($1,'Sala A'),($2,'Sala B')", a, b)
    r = await cliente.get("/publico/profissional/dra-a")
    assert r.status_code == 200
    corpo = r.text
    assert "Sala A" in corpo and "Sala B" not in corpo
    assert (await cliente.get("/publico/profissional/nao-existe")).status_code == 404
