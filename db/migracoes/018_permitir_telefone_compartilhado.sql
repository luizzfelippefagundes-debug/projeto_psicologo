-- Permite que familiares (ex: mãe e filha, responsável e criança, casal)
-- compartilhem o mesmo número de telefone/WhatsApp na mesma clínica.
ALTER TABLE pacientes
    DROP CONSTRAINT IF EXISTS pacientes_profissional_id_telefone_key;

CREATE INDEX IF NOT EXISTS idx_pacientes_profissional_telefone
    ON pacientes (profissional_id, telefone);
