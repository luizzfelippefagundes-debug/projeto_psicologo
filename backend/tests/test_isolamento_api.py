import re

from app.main import app
from tests.test_isolamento_sql import _semear


async def _ids(dono, a):
    return {
        "paciente_id": await dono.fetchval("SELECT id FROM pacientes WHERE profissional_id=$1", a),
        "local_id": await dono.fetchval("SELECT id FROM locais WHERE profissional_id=$1", a),
        "sessao_id": await dono.fetchval("SELECT id FROM sessoes WHERE profissional_id=$1", a),
        "regra_id": await dono.fetchval("SELECT id FROM regras_horario WHERE profissional_id=$1", a),
        "bloqueio_id": await dono.fetchval("SELECT id FROM bloqueios_horario WHERE profissional_id=$1", a),
    }


def _rotas_protegidas():
    for r in app.routes:
        deps = [d.call.__name__ for d in getattr(r, "dependant").dependencies] if hasattr(r, "dependant") else []
        if "get_current_profissional_id" in deps:
            yield r


async def test_b_nao_ve_dado_de_a_em_nenhuma_rota_get(cliente, dono):
    a, b = await _semear(dono)
    await dono.execute("UPDATE profissionais SET clerk_user_id='user_b' WHERE id=$1", b)
    ids = await _ids(dono, a)
    vistas, puladas = [], []
    for r in _rotas_protegidas():
        if "GET" not in r.methods:
            continue
        caminho = r.path
        params = re.findall(r"{(\w+)(?::\w+)?}", caminho)
        if any(p not in ids for p in params):
            puladas.append(caminho)
            continue
        for p in params:
            caminho = re.sub(r"{%s(?::\w+)?}" % p, str(ids[p]), caminho)
        resp = await cliente.get(caminho, headers={"x-teste-clerk": "user_b"},
                                 params={"inicio": "2000-01-01", "fim": "2100-01-01"})
        vistas.append((caminho, resp.status_code))
        assert "SEGREDO-A" not in resp.text, f"vazou em GET {caminho}"
        assert resp.status_code in (200, 204, 307, 400, 403, 404, 405, 422, 501), (caminho, resp.status_code)
    print("GET testados:", vistas)
    print("GET pulados (cobertos pelo teste de SQL):", puladas)
    assert len(vistas) >= 10, vistas   # garante que a descoberta de rotas funcionou


async def test_b_nao_altera_nem_apaga_dado_de_a_pela_api(cliente, dono):
    a, b = await _semear(dono)
    await dono.execute("UPDATE profissionais SET clerk_user_id='user_b' WHERE id=$1", b)
    ids = await _ids(dono, a)
    H = {"x-teste-clerk": "user_b"}
    for url in (f"/pacientes/{ids['paciente_id']}", f"/locais/{ids['local_id']}",
                f"/regras-horario/{ids['regra_id']}", f"/bloqueios/{ids['bloqueio_id']}"):
        resp = await cliente.delete(url, headers=H)
        assert resp.status_code in (403, 404, 405), (url, resp.status_code)
    for url in (f"/pacientes/{ids['paciente_id']}", f"/sessoes/{ids['sessao_id']}"):
        resp = await cliente.patch(url, headers=H, json={"nome": "HACK", "status": "cancelada"})
        assert resp.status_code in (400, 403, 404, 405, 422), (url, resp.status_code)
    assert await dono.fetchval("SELECT count(*) FROM pacientes WHERE id=$1", ids["paciente_id"]) == 1
    assert await dono.fetchval("SELECT count(*) FROM locais WHERE id=$1", ids["local_id"]) == 1
    assert await dono.fetchval("SELECT count(*) FROM regras_horario WHERE id=$1", ids["regra_id"]) == 1
    assert await dono.fetchval("SELECT count(*) FROM bloqueios_horario WHERE id=$1", ids["bloqueio_id"]) == 1
    assert await dono.fetchval("SELECT nome FROM pacientes WHERE id=$1", ids["paciente_id"]) == "SEGREDO-A"
    assert await dono.fetchval("SELECT status FROM sessoes WHERE id=$1", ids["sessao_id"]) != "cancelada"
