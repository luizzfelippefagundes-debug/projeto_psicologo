async def test_sem_token_401(cliente):
    assert (await cliente.get("/auth/me")).status_code == 401


async def test_usuario_sem_perfil_403_sem_acesso(cliente):
    r = await cliente.get("/auth/me", headers={"x-teste-clerk": "user_desconhecido"})
    assert r.status_code == 403
    assert r.json()["detail"] == "sem-acesso"


async def test_onboarding_sem_convite_nao_cria(cliente, dono):
    r = await cliente.post("/auth/onboarding", headers={"x-teste-clerk": "user_a"},
                           json={"email": "a@a.com", "nome": "Ana"})
    assert r.status_code == 403
    assert await dono.fetchval("SELECT count(*) FROM profissionais") == 0


async def test_onboarding_com_convite_cria_e_me_funciona(cliente, dono):
    await dono.execute("INSERT INTO convites (email) VALUES ('a@a.com')")
    r = await cliente.post("/auth/onboarding", headers={"x-teste-clerk": "user_a"},
                           json={"email": "A@a.com", "nome": "Ana Souza"})
    assert r.status_code == 201
    me = await cliente.get("/auth/me", headers={"x-teste-clerk": "user_a"})
    assert me.status_code == 200 and me.json()["nome"] == "Ana Souza"
