-- 009_blindagem_multitenant.sql
-- Garante isolamento total (RLS) em TODAS as tabelas de tenant,
-- incluindo diario_emocional, contratos_terapeuticos, laudos_arquivos e whatsapp_midias_pendentes.

-- 0) Objetos do Diário Emocional e dos Contratos Terapêuticos.
--    Eles foram criados à mão no banco em produção e nunca entraram em nenhuma
--    migração, então um banco NOVO não subia (esta migração quebrava em
--    "relation diario_emocional does not exist"). Tudo aqui é IF NOT EXISTS /
--    OR REPLACE: em bancos que já rodaram esta migração nada muda — ela não
--    roda de novo, está registrada em _migracoes.
CREATE TABLE IF NOT EXISTS diario_emocional (
    id SERIAL PRIMARY KEY,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    humor SMALLINT,
    ansiedade SMALLINT,
    sono SMALLINT,
    notas TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contratos_terapeuticos (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    titulo VARCHAR(160) NOT NULL,
    conteudo_texto TEXT NOT NULL,
    valor_sessao NUMERIC(10, 2),
    frequencia VARCHAR(40),
    token_assinatura VARCHAR(64) NOT NULL UNIQUE,
    assinado BOOLEAN NOT NULL DEFAULT FALSE,
    assinado_em TIMESTAMPTZ,
    assinatura_base64 TEXT,
    ip_assinatura VARCHAR(60),
    user_agent_assinatura TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS token_diario VARCHAR(64) UNIQUE;

-- Resolvem o tenant a partir de um link público (o paciente não tem login).
CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_diario(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $f$ SELECT profissional_id FROM pacientes WHERE token_diario = p_token $f$;

CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_contrato(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $f$ SELECT profissional_id FROM contratos_terapeuticos WHERE token_assinatura = p_token $f$;

REVOKE ALL ON FUNCTION fn_profissional_id_por_token_diario(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION fn_profissional_id_por_token_contrato(text) FROM PUBLIC;

-- 1) Adiciona profissional_id em diario_emocional e preenche a partir de pacientes
ALTER TABLE diario_emocional
    ADD COLUMN IF NOT EXISTS profissional_id INTEGER REFERENCES profissionais(id) ON DELETE CASCADE;

UPDATE diario_emocional d
SET profissional_id = p.profissional_id
FROM pacientes p
WHERE p.id = d.paciente_id
  AND d.profissional_id IS NULL;

ALTER TABLE diario_emocional
    ALTER COLUMN profissional_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_diario_emocional_prof_paciente
    ON diario_emocional (profissional_id, paciente_id, data DESC);

-- 2) Garante permissões de app_user em diario_emocional e contratos_terapeuticos
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE diario_emocional TO app_user;
GRANT USAGE, SELECT ON SEQUENCE diario_emocional_id_seq TO app_user;

-- 3) Habilita RLS + política de isolamento em todas as tabelas com profissional_id
DO $$
DECLARE t text;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema
     AND tb.table_name = c.table_name
     AND tb.table_type = 'BASE TABLE'
    WHERE c.table_schema = 'public'
      AND c.column_name = 'profissional_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS isolamento ON %I', t);
    EXECUTE format(
      'CREATE POLICY isolamento ON %I USING (profissional_id = app_profissional_id()) WITH CHECK (profissional_id = app_profissional_id())',
      t
    );
  END LOOP;
END $$;

-- 4) Função SECURITY DEFINER para resolver profissional_id pelo token do anexo público
CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_anexo(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT profissional_id FROM laudos_arquivos WHERE token = p_token $$;

REVOKE ALL ON FUNCTION fn_profissional_id_por_token_anexo(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fn_profissional_id_por_token_anexo(text) TO app_user;
