-- 014_senha_financeiro.sql
-- Trava de acesso por senha na área financeira (agora renomeada no menu para "Instrumentos").

ALTER TABLE profissionais
    ADD COLUMN IF NOT EXISTS financeiro_senha_hash VARCHAR(140),
    ADD COLUMN IF NOT EXISTS financeiro_senha_salt VARCHAR(32);
