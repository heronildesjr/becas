-- Migration manual: cada baixa só pode ser corrigida uma vez (RA-05).
-- A correção é uma ENTRADA_LEGADO com origem_ref = 'baixa:<id do movimento de baixa>'. O motor confere
-- antes, mas duas correções simultâneas da mesma baixa passam pela conferência juntas: o índice único
-- parcial é a rede que deixa só uma vencer (a outra recebe a violação, tratada como 409).
CREATE UNIQUE INDEX "movimento_correcao_de_baixa_unica"
  ON "movimento" ("origem_ref")
  WHERE "tipo" = 'ENTRADA_LEGADO' AND "origem_ref" LIKE 'baixa:%';
