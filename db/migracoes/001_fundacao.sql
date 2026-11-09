-- 001_fundacao: login via Clerk, convites e isolamento por linha.

-- 1) Identidade
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS clerk_user_id TEXT UNIQUE;
ALTER TABLE profissionais ALTER COLUMN senha_hash DROP NOT NULL;

CREATE TABLE IF NOT EXISTS convites (
    id SERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    usado_em TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS convites_email_unico ON convites (lower(email));

-- 2) Tabelas sem profissional_id (levantamento da Tarefa 3)
ALTER TABLE anamnese_respostas ADD COLUMN IF NOT EXISTS profissional_id INTEGER REFERENCES profissionais(id) ON DELETE CASCADE;
UPDATE anamnese_respostas a SET profissional_id = p.profissional_id
  FROM pacientes p WHERE p.id = a.paciente_id AND a.profissional_id IS NULL;
ALTER TABLE anamnese_respostas ALTER COLUMN profissional_id SET NOT NULL;

ALTER TABLE whatsapp_mensagens_processadas ADD COLUMN IF NOT EXISTS profissional_id INTEGER REFERENCES profissionais(id) ON DELETE CASCADE;

-- 3) Contexto e RLS
CREATE OR REPLACE FUNCTION app_profissional_id() RETURNS integer
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.profissional_id', true), '')::integer $$;

DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name FROM information_schema.columns c
    JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name AND tb.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public' AND c.column_name = 'profissional_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS isolamento ON %I', t);
    EXECUTE format('CREATE POLICY isolamento ON %I USING (profissional_id = app_profissional_id()) WITH CHECK (profissional_id = app_profissional_id())', t);
  END LOOP;
END $$;

ALTER TABLE profissionais ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON profissionais;
CREATE POLICY isolamento ON profissionais USING (id = app_profissional_id()) WITH CHECK (id = app_profissional_id());

-- convites: ninguém da aplicação lê ou grava direto (só as funções abaixo e o dono)
ALTER TABLE convites ENABLE ROW LEVEL SECURITY;

-- 4) Funções SECURITY DEFINER (rodam como dono; app_user só executa)
CREATE OR REPLACE FUNCTION fn_profissional_id_por_clerk(p_clerk text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE clerk_user_id = p_clerk $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_slug(p_slug text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE slug = p_slug $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_anamnese(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT profissional_id FROM anamnese_respostas WHERE token = p_token $$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_plaud_token(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT id FROM profissionais WHERE plaud_webhook_token = p_token $$;

-- Cria o profissional SOMENTE se o e-mail estiver convidado e não usado. Devolve o id, ou NULL.
CREATE OR REPLACE FUNCTION fn_criar_profissional_por_convite(p_clerk text, p_email text, p_nome text, p_slug text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE existente integer; novo integer; conv integer;
BEGIN
  SELECT id INTO existente FROM profissionais WHERE clerk_user_id = p_clerk;
  IF existente IS NOT NULL THEN RETURN existente; END IF;
  SELECT id INTO conv FROM convites WHERE lower(email) = lower(p_email) AND usado_em IS NULL FOR UPDATE;
  IF conv IS NULL THEN RETURN NULL; END IF;
  INSERT INTO profissionais (nome, email, clerk_user_id, slug) VALUES (p_nome, p_email, p_clerk, p_slug) RETURNING id INTO novo;
  UPDATE convites SET usado_em = now() WHERE id = conv;
  RETURN novo;
END $$;

REVOKE ALL ON FUNCTION fn_criar_profissional_por_convite(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_profissional_id_por_clerk(text), fn_profissional_id_por_slug(text),
  fn_profissional_id_por_token_anamnese(text), fn_profissional_id_por_plaud_token(text) FROM PUBLIC;
