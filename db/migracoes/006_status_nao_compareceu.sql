-- A API já aceita status 'nao_compareceu' (PATCH /sessoes/{id}), mas o CHECK do banco não.
-- Só amplia a lista de valores aceitos; nenhuma linha existente muda.
ALTER TABLE sessoes DROP CONSTRAINT IF EXISTS sessoes_status_check;
ALTER TABLE sessoes ADD CONSTRAINT sessoes_status_check
  CHECK (status IN ('confirmada', 'reservado', 'cancelada', 'concluida', 'nao_compareceu'));
