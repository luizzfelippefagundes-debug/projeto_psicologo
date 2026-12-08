-- Armazenamento de arquivos enviados pelo WhatsApp (fotos/PDFs de laudos e documentos)
CREATE TABLE IF NOT EXISTS laudos_arquivos (
    token VARCHAR(64) PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    nome_arquivo VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
    dados BYTEA NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS whatsapp_midias_pendentes (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    telefone_admin VARCHAR(30) NOT NULL,
    message_id VARCHAR(120),
    nome_arquivo VARCHAR(255) NOT NULL,
    mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
    tamanho_bytes INTEGER NOT NULL DEFAULT 0,
    dados BYTEA NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wpp_midias_pendentes_busca
    ON whatsapp_midias_pendentes (profissional_id, telefone_admin, criado_em DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE laudos_arquivos TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE whatsapp_midias_pendentes TO app_user;
GRANT USAGE, SELECT ON SEQUENCE whatsapp_midias_pendentes_id_seq TO app_user;
