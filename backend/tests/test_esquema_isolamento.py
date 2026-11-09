# convites não pertence a nenhum profissional (anterior ao cadastro): exige só RLS, sem política.
async def test_toda_tabela_tem_profissional_id_e_rls(dono):
    tabelas = [r["tablename"] for r in await dono.fetch(
        "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_migracoes'")]
    sem_coluna, sem_rls = [], []
    for t in tabelas:
        if t == "profissionais":
            continue
        tem = t == "convites" or await dono.fetchval(
            "SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='profissional_id'", t)
        if not tem:
            sem_coluna.append(t)
        if not await dono.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass", f"public.{t}"):
            sem_rls.append(t)
    if not await dono.fetchval("SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profissionais'::regclass"):
        sem_rls.append("profissionais")
    assert not sem_coluna, f"tabelas sem profissional_id: {sem_coluna}"
    assert not sem_rls, f"tabelas sem RLS: {sem_rls}"


async def test_app_user_nao_burla_rls(dono):
    r = await dono.fetchrow("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname='app_user'")
    assert r["rolsuper"] is False and r["rolbypassrls"] is False
    dono_tabelas = await dono.fetchval(
        "SELECT count(*) FROM pg_tables WHERE schemaname='public' AND tableowner='app_user'")
    assert dono_tabelas == 0
