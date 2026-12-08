-- 010_bot_multitenant_rls.sql
-- Funções SECURITY DEFINER para o bot WhatsApp resolver o tenant (instância Evolution)
-- e listar profissionais com bot ativo mantendo RLS ativo via app_user.

CREATE OR REPLACE FUNCTION fn_profissional_id_por_whatsapp_instance(p_instance text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE whatsapp_instance = p_instance $$;

CREATE OR REPLACE FUNCTION fn_listar_profissionais_bot_ativos() RETURNS SETOF integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE whatsapp_instance IS NOT NULL AND whatsapp_instance <> '' $$;

REVOKE ALL ON FUNCTION fn_profissional_id_por_whatsapp_instance(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_listar_profissionais_bot_ativos() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION fn_profissional_id_por_whatsapp_instance(text) TO app_user;
GRANT EXECUTE ON FUNCTION fn_listar_profissionais_bot_ativos() TO app_user;
