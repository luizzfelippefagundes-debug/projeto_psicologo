-- 017_superadmin.sql
-- Funções auxiliares SECURITY DEFINER para suporte/superadmin (ex.: noroestesistemastech@gmail.com)
-- inspecionar contas de profissionais com segurança sem afrouxar a RLS de usuários comuns.

CREATE OR REPLACE FUNCTION fn_email_profissional_por_clerk(p_clerk text) RETURNS text
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT email FROM profissionais WHERE clerk_user_id = p_clerk $$;

CREATE OR REPLACE FUNCTION fn_admin_profissional_existe(p_id integer) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT EXISTS (SELECT 1 FROM profissionais WHERE id = p_id) $$;

CREATE OR REPLACE FUNCTION fn_admin_listar_profissionais()
RETURNS TABLE (
    id integer,
    nome varchar,
    email varchar,
    slug varchar,
    crp varchar
)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
    SELECT id, nome, email, slug, crp
    FROM profissionais
    ORDER BY lower(nome) ASC, id ASC
$$;

REVOKE ALL ON FUNCTION fn_email_profissional_por_clerk(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_admin_profissional_existe(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_admin_listar_profissionais() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION fn_email_profissional_por_clerk(text) TO app_user;
GRANT EXECUTE ON FUNCTION fn_admin_profissional_existe(integer) TO app_user;
GRANT EXECUTE ON FUNCTION fn_admin_listar_profissionais() TO app_user;

-- Garante convite liberado para a conta superadmin da Noroeste Sistemas
INSERT INTO convites (email) VALUES ('noroestesistemastech@gmail.com') ON CONFLICT DO NOTHING;
