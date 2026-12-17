-- Migration manual: ajuste das regras de catálogo da 0004 (que não é editada: já foi aplicada).
-- Nota sobre a 0004: o comentário de cima diz que as regras repetem as do @becas/shared, mas o
-- CHECK "kit_item_qtd" nasceu com teto de 99 e o shared limita a quantidade do item a 20.
-- Esta migration alinha o banco ao shared. Conferido antes: nenhuma linha existente viola.

ALTER TABLE "kit_item" DROP CONSTRAINT "kit_item_qtd";
ALTER TABLE "kit_item" ADD CONSTRAINT "kit_item_qtd" CHECK ("qtd" BETWEEN 1 AND 20);

-- limiares_validos() devolve NULL para um array nulo e um CHECK aceita NULL: sem esta regra
-- a coluna aceitaria nulo e a função de validação seria ignorada.
ALTER TABLE "tipo_peca"
  ADD CONSTRAINT "tipo_peca_limiares_nao_nulo" CHECK ("limiares_reavaliacao" IS NOT NULL);
