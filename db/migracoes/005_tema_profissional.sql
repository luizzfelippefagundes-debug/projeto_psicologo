-- Tema visual por profissional. Aditiva: quem já existe (Jamilly) fica no 'classico'.
-- 'landing' = paleta verde-azulado da landing page (Plus Jakarta Sans).
ALTER TABLE profissionais
  ADD COLUMN IF NOT EXISTS tema varchar(20) NOT NULL DEFAULT 'classico'
  CHECK (tema IN ('classico', 'landing'));
