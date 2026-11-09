-- 004_pacotes_sessoes: Gestão e Controle de Pacotes de Sessões Psicológicas

-- 1) Tabela de Pacotes de Sessões
CREATE TABLE IF NOT EXISTS pacotes_sessoes (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    nome VARCHAR(100) NOT NULL,
    quantidade_total INTEGER NOT NULL CHECK (quantidade_total > 0),
    quantidade_utilizada INTEGER NOT NULL DEFAULT 0 CHECK (quantidade_utilizada >= 0),
    valor_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo', 'concluido', 'cancelado')),
    status_pagamento VARCHAR(20) NOT NULL DEFAULT 'pago' CHECK (status_pagamento IN ('pago', 'pendente')),
    forma_pagamento VARCHAR(30) DEFAULT 'pix',
    data_contratacao DATE NOT NULL DEFAULT CURRENT_DATE,
    data_validade DATE,
    observacoes TEXT,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2) RLS Multi-tenant
ALTER TABLE pacotes_sessoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON pacotes_sessoes;
CREATE POLICY isolamento ON pacotes_sessoes 
    USING (profissional_id = app_profissional_id()) 
    WITH CHECK (profissional_id = app_profissional_id());

-- 3) Vincular sessão ao pacote
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS pacote_id INTEGER REFERENCES pacotes_sessoes(id) ON DELETE SET NULL;
