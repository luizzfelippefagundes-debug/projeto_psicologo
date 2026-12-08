-- 011_origem_pasta_paciente.sql
-- Separa o selo de origem/convênio da pasta (origem_pasta) das tags clínicas do paciente.

ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS origem_pasta VARCHAR(80);

-- Migra os pacientes já importados da Lorraini (profissional_id = 3) de tags para origem_pasta
UPDATE pacientes
SET origem_pasta = 'Economic Saúde NV',
    tags = array_remove(COALESCE(tags, ARRAY[]::text[]), 'Economic Saúde NV')
WHERE profissional_id = 3
  AND COALESCE(tags, ARRAY[]::text[]) @> ARRAY['Economic Saúde NV'];
