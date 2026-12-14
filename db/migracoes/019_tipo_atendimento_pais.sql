-- Adiciona 'pais' como opção válida em tipo_atendimento dos pacientes
ALTER TABLE pacientes
    DROP CONSTRAINT IF EXISTS pacientes_tipo_atendimento_check;

ALTER TABLE pacientes
    ADD CONSTRAINT pacientes_tipo_atendimento_check
    CHECK (tipo_atendimento IN ('individual', 'casal', 'pais'));
