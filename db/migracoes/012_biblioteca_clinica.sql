-- 012_biblioteca_clinica.sql
-- Biblioteca de Testes, Questionários e Materiais Clínicos por profissional (com RLS).

CREATE TABLE IF NOT EXISTS biblioteca_arquivos (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    categoria VARCHAR(120) NOT NULL DEFAULT 'Geral',
    titulo VARCHAR(255) NOT NULL,
    nome_arquivo VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
    tamanho_bytes INTEGER NOT NULL DEFAULT 0,
    token VARCHAR(64) NOT NULL UNIQUE,
    dados BYTEA NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_biblioteca_arquivos_prof_cat
    ON biblioteca_arquivos (profissional_id, categoria, titulo);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE biblioteca_arquivos TO app_user;
GRANT USAGE, SELECT ON SEQUENCE biblioteca_arquivos_id_seq TO app_user;

ALTER TABLE biblioteca_arquivos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON biblioteca_arquivos;
CREATE POLICY isolamento ON biblioteca_arquivos
    USING (profissional_id = app_profissional_id())
    WITH CHECK (profissional_id = app_profissional_id());

CREATE OR REPLACE FUNCTION fn_profissional_id_por_token_biblioteca(p_token text) RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$ SELECT profissional_id FROM biblioteca_arquivos WHERE token = p_token $$;

REVOKE ALL ON FUNCTION fn_profissional_id_por_token_biblioteca(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION fn_profissional_id_por_token_biblioteca(text) TO app_user;
