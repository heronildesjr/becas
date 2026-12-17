-- Migration manual: o Prisma não modela CHECK constraints.
-- Garante que o e-mail do usuário seja sempre gravado em minúsculas, o que torna a
-- unicidade (usuario_email_key) insensível a maiúsculas. A normalização acontece
-- antes, nos schemas do shared; este check é a rede de segurança no banco.
ALTER TABLE "usuario"
  ADD CONSTRAINT "usuario_email_minusculo" CHECK ("email" = lower("email"));
