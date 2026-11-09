-- 002_prontuario_e_documentos: Evolução Clínica CFP e Emissão de Documentos Psicológicos

-- 1) Adicionar CRP e dados profissionais na tabela profissionais
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS crp VARCHAR(30);
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS especialidade VARCHAR(100) DEFAULT 'Psicologia Clínica';
ALTER TABLE profissionais ADD COLUMN IF NOT EXISTS endereco_consultorio TEXT;

-- 2) Prontuário estruturado CFP (Resolução CFP nº 01/2009)
CREATE TABLE IF NOT EXISTS prontuario_evolucoes (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    sessao_id INTEGER REFERENCES sessoes(id) ON DELETE SET NULL,
    data_registro DATE NOT NULL DEFAULT CURRENT_DATE,
    demanda TEXT NOT NULL,
    intervencao TEXT NOT NULL,
    evolucao TEXT NOT NULL,
    encaminhamentos TEXT,
    notas_confidenciais TEXT, -- anotações protegidas do terapeuta (não saem no documento do paciente)
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS para prontuario_evolucoes
ALTER TABLE prontuario_evolucoes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON prontuario_evolucoes;
CREATE POLICY isolamento ON prontuario_evolucoes 
    USING (profissional_id = app_profissional_id()) 
    WITH CHECK (profissional_id = app_profissional_id());

-- 3) Documentos Psicológicos Emitidos (Atestados, Declarações de Comparecimento, Relatórios)
CREATE TABLE IF NOT EXISTS documentos_psicologicos (
    id SERIAL PRIMARY KEY,
    profissional_id INTEGER NOT NULL REFERENCES profissionais(id) ON DELETE CASCADE,
    paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    tipo VARCHAR(40) NOT NULL CHECK (tipo IN ('declaracao_comparecimento', 'atestado_psicologico', 'relatorio_psicologico', 'encaminhamento')),
    titulo VARCHAR(200) NOT NULL,
    conteudo_texto TEXT NOT NULL,
    data_emissao DATE NOT NULL DEFAULT CURRENT_DATE,
    token_validacao VARCHAR(64) NOT NULL UNIQUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS para documentos_psicologicos
ALTER TABLE documentos_psicologicos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS isolamento ON documentos_psicologicos;
CREATE POLICY isolamento ON documentos_psicologicos 
    USING (profissional_id = app_profissional_id()) 
    WITH CHECK (profissional_id = app_profissional_id());

-- Função pública para validar autenticidade do documento emitido por QR Code / link público
CREATE OR REPLACE FUNCTION fn_validar_documento_publico(p_token text)
RETURNS TABLE (
    documento_id integer,
    tipo varchar,
    titulo varchar,
    conteudo_texto text,
    data_emissao date,
    paciente_nome varchar,
    profissional_nome varchar,
    profissional_crp varchar
)
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
    SELECT 
        d.id AS documento_id,
        d.tipo,
        d.titulo,
        d.conteudo_texto,
        d.data_emissao,
        p.nome AS paciente_nome,
        pr.nome AS profissional_nome,
        pr.crp AS profissional_crp
    FROM documentos_psicologicos d
    JOIN pacientes p ON p.id = d.paciente_id
    JOIN profissionais pr ON pr.id = d.profissional_id
    WHERE d.token_validacao = p_token;
$$;

REVOKE ALL ON FUNCTION fn_validar_documento_publico(text) FROM PUBLIC;
