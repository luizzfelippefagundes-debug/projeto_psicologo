-- 013_transmissoes_whatsapp.sql
-- Configuração de mensagens e histórico de transmissões em massa (Aniversários, Natal, Ano Novo) com RLS.

CREATE TABLE IF NOT EXISTS transmissoes_config (
    profissional_id INTEGER PRIMARY KEY REFERENCES profissionais(id) ON DELETE CASCADE,
    aniversario_auto BOOLEAN NOT NULL DEFAULT false,
    aniversario_hora SMALLINT NOT NULL DEFAULT 9 CHECK (aniversario_hora BETWEEN 6 AND 21),
    aniversario_mensagem TEXT NOT NULL DEFAULT 'Olá, {nome}! 🎂 Feliz aniversário! Desejo a você um novo ciclo repleto de saúde, paz e realizações. Um abraço, {profissional}!',
    natal_mensagem TEXT NOT NULL DEFAULT 'Olá, {nome}! 🎄 Desejo a você e sua família um Feliz Natal, cheio de paz, luz e momentos especiais. Um forte abraço, {profissional}!',
    ano_novo_mensagem TEXT NOT NULL DEFAULT 'Olá, {nome}! ✨ Desejo um Feliz Ano Novo com muita saúde, equilíbrio e conquistas neste novo ciclo. Conte comigo! Abraço, {profissional}.',
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transmissoes_envios (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER REFERENCES pacientes(id) ON DELETE SET NULL,
    tipo VARCHAR(32) NOT NULL CHECK (tipo IN ('aniversario', 'natal', 'ano_novo', 'personalizada')),
    ano_referencia SMALLINT NOT NULL DEFAULT EXTRACT(YEAR FROM CURRENT_DATE),
    telefone VARCHAR(32) NOT NULL,
    paciente_nome VARCHAR(255) NOT NULL,
    mensagem TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'enviado' CHECK (status IN ('enviado', 'erro')),
    erro_detalhe TEXT,
    enviado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transmissoes_envios_prof_tipo_ano
    ON transmissoes_envios (profissional_id, tipo, ano_referencia, paciente_id);

CREATE INDEX IF NOT EXISTS idx_transmissoes_envios_prof_data
    ON transmissoes_envios (profissional_id, enviado_em DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE transmissoes_config TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE transmissoes_envios TO app_user;
GRANT USAGE, SELECT ON SEQUENCE transmissoes_envios_id_seq TO app_user;

ALTER TABLE transmissoes_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON transmissoes_config;
CREATE POLICY isolamento ON transmissoes_config
    USING (profissional_id = app_profissional_id())
    WITH CHECK (profissional_id = app_profissional_id());

ALTER TABLE transmissoes_envios ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON transmissoes_envios;
CREATE POLICY isolamento ON transmissoes_envios
    USING (profissional_id = app_profissional_id())
    WITH CHECK (profissional_id = app_profissional_id());
