-- Desconto padrão por paciente e registro de desconto aplicado por sessão.
ALTER TABLE pacientes
  ADD COLUMN IF NOT EXISTS desconto_padrao_percentual NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS valor_sessao_personalizado NUMERIC(10,2);

ALTER TABLE sessoes
  ADD COLUMN IF NOT EXISTS desconto_valor NUMERIC(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS desconto_percentual NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS desconto_motivo TEXT;
