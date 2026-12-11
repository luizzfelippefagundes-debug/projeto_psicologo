-- 015_pacientes_ativo.sql
-- Coluna usada pela área de Transmissões pra saber quais pacientes recebem
-- mensagens automáticas (aniversário, natal, ano novo).
ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS ativo BOOLEAN NOT NULL DEFAULT true;
