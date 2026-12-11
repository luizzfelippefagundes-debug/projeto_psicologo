-- 016_tipos_atendimento.sql
-- Tipos de atendimento (planos) por profissional: cada um com seu valor e sua
-- duração. Um mesmo paciente pode usar todos. Substitui o valor único de
-- profissionais.valor_consulta como fonte do preço (o campo continua existindo
-- como tabela base/fallback e é o que alimenta a semente abaixo).

CREATE TABLE IF NOT EXISTS tipos_atendimento (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    nome VARCHAR(80) NOT NULL,
    -- 'sessao'  = cobra por encontro (valor = preço de cada sessão)
    -- 'fechado' = cobra o processo inteiro (valor = total; sessoes_previstas = quantos encontros)
    cobranca VARCHAR(10) NOT NULL DEFAULT 'sessao' CHECK (cobranca IN ('sessao', 'fechado')),
    valor NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (valor >= 0),
    sessoes_previstas INTEGER CHECK (sessoes_previstas IS NULL OR sessoes_previstas > 0),
    duracao_minutos INTEGER NOT NULL DEFAULT 50 CHECK (duracao_minutos BETWEEN 10 AND 480),
    cor VARCHAR(20),
    descricao TEXT,
    -- aparece na página pública de agendamento (/agendar/<slug>)
    publico BOOLEAN NOT NULL DEFAULT TRUE,
    ativo BOOLEAN NOT NULL DEFAULT TRUE,
    ordem INTEGER NOT NULL DEFAULT 0,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (profissional_id, nome)
);

ALTER TABLE tipos_atendimento ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON tipos_atendimento;
CREATE POLICY isolamento ON tipos_atendimento
    USING (profissional_id = app_profissional_id())
    WITH CHECK (profissional_id = app_profissional_id());

CREATE INDEX IF NOT EXISTS idx_tipos_atendimento_prof
    ON tipos_atendimento (profissional_id, ativo, ordem);

ALTER TABLE sessoes
    ADD COLUMN IF NOT EXISTS tipo_atendimento_id INTEGER REFERENCES tipos_atendimento(id) ON DELETE SET NULL;

ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS tipo_atendimento_padrao_id INTEGER REFERENCES tipos_atendimento(id) ON DELETE SET NULL;

-- Semente: os quatro formatos de atendimento, para todo profissional que já existe.
-- O preço de partida é o valor de consulta que já estava configurado; o de valor
-- fechado entra zerado de propósito, para ser preenchido na tela (não inventamos preço).
INSERT INTO tipos_atendimento (profissional_id, nome, cobranca, valor, sessoes_previstas, duracao_minutos, ordem, publico)
SELECT p.id, t.nome, t.cobranca,
       CASE WHEN t.cobranca = 'sessao' THEN COALESCE(p.valor_consulta, 0) ELSE 0 END,
       t.sessoes_previstas, t.duracao, t.ordem, t.publico
FROM profissionais p
CROSS JOIN (VALUES
    ('Primeira Consulta',          'sessao',  NULL::integer, 60, 1, TRUE),
    ('Plano de Acompanhamento',    'sessao',  NULL::integer, 50, 2, TRUE),
    ('Consulta Unitária',          'sessao',  NULL::integer, 50, 3, TRUE),
    ('Avaliação Neuropsicológica', 'fechado', NULL::integer, 90, 4, FALSE)
) AS t(nome, cobranca, sessoes_previstas, duracao, ordem, publico)
ON CONFLICT (profissional_id, nome) DO NOTHING;
