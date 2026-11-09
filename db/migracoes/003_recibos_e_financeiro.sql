-- 003_recibos_e_financeiro: Emissão de Recibos de Reembolso/IRPF e Controle Financeiro

-- 1) Dados fiscais e de pagamento
ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS cpf VARCHAR(20);
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS cpf_cnpj VARCHAR(25);
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS chave_pix VARCHAR(100);

-- 2) Pagamento nas sessões
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS status_pagamento VARCHAR(20) DEFAULT 'pendente';
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS valor_cobrado NUMERIC(10, 2);
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS forma_pagamento VARCHAR(30);
ALTER TABLE sessoes ADD COLUMN IF NOT EXISTS data_pagamento DATE;

-- 3) Tabela de Recibos Oficiais
CREATE TABLE IF NOT EXISTS recibos (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    numero_recibo VARCHAR(30) NOT NULL,
    valor NUMERIC(10, 2) NOT NULL,
    valor_extenso TEXT NOT NULL,
    forma_pagamento VARCHAR(30) NOT NULL DEFAULT 'pix',
    mes_referencia VARCHAR(20) NOT NULL,
    datas_sessoes TEXT[] NOT NULL DEFAULT '{}',
    descricao TEXT NOT NULL,
    token_validacao VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'emitido' CHECK (status IN ('emitido', 'cancelado')),
    data_emissao DATE NOT NULL DEFAULT CURRENT_DATE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS para recibos
ALTER TABLE recibos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON recibos;
CREATE POLICY isolamento ON recibos 
    USING (profissional_id = app_profissional_id()) 
    WITH CHECK (profissional_id = app_profissional_id());

-- 4) Função pública para auditoria e validação por Planos de Saúde e Receita Federal
CREATE OR REPLACE FUNCTION fn_validar_recibo_publico(p_token text)
RETURNS TABLE (
    recibo_id integer,
    numero_recibo varchar,
    valor numeric,
    valor_extenso text,
    forma_pagamento varchar,
    mes_referencia varchar,
    datas_sessoes text[],
    descricao text,
    status varchar,
    data_emissao date,
    paciente_nome varchar,
    paciente_cpf varchar,
    profissional_nome varchar,
    profissional_crp varchar,
    profissional_cpf_cnpj varchar
)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
    SELECT 
        r.id AS recibo_id,
        r.numero_recibo,
        r.valor,
        r.valor_extenso,
        r.forma_pagamento,
        r.mes_referencia,
        r.datas_sessoes,
        r.descricao,
        r.status,
        r.data_emissao,
        p.nome AS paciente_nome,
        p.cpf AS paciente_cpf,
        pr.nome AS profissional_nome,
        pr.crp AS profissional_crp,
        pr.cpf_cnpj AS profissional_cpf_cnpj
    FROM recibos r
    JOIN pacientes p ON p.id = r.paciente_id
    JOIN profissionais pr ON pr.id = r.profissional_id
    WHERE r.token_validacao = p_token;
$$;

REVOKE ALL ON FUNCTION fn_validar_recibo_publico(text) FROM PUBLIC;
