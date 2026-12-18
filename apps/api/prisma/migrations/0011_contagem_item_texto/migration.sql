-- Migration manual (F3, revisão pós-B6): texto e caso da classificação gravados na aprovação, e
-- CHECKs da contagem refeitos com os dois lados explícitos. As mesmas regras valem antes no
-- @becas/shared e nos services; aqui fica a rede no banco.

-- 7a: instantâneo do texto da classificação (pendência e alteração) e a linha da tabela do §2.4
-- que classificou o item, gravados na aprovação e nunca regerados depois.
ALTER TABLE "contagem_item"
  ADD COLUMN "texto" TEXT,
  ADD COLUMN "caso" INTEGER;

ALTER TABLE "contagem_item"
  -- Texto só em pendência e alteração (situação nula também exige texto nulo).
  ADD CONSTRAINT "contagem_item_texto"
    CHECK ("texto" IS NULL OR ("situacao" IS NOT NULL AND "situacao" IN ('PENDENCIA', 'ALTERADO'))),
  ADD CONSTRAINT "contagem_item_caso" CHECK ("caso" IS NULL OR "caso" BETWEEN 1 AND 15);

-- F3-REV-03: o CHECK da 0010 só exigia "algum" dos três quando havia quantidade contada. Agora os
-- quatro campos andam juntos: todos nulos (não contado) ou todos preenchidos (contado).
ALTER TABLE "contagem_item" DROP CONSTRAINT "contagem_item_contado";
ALTER TABLE "contagem_item"
  ADD CONSTRAINT "contagem_item_contado"
    CHECK (("qtd_contada" IS NULL AND "seq_contagem" IS NULL AND "contado_por_id" IS NULL AND "contado_em" IS NULL)
      OR ("qtd_contada" IS NOT NULL AND "seq_contagem" IS NOT NULL AND "contado_por_id" IS NOT NULL AND "contado_em" IS NOT NULL)),
  -- Unidade lida (quantidade 1) sempre diz onde foi lida.
  ADD CONSTRAINT "contagem_item_lida_com_local"
    CHECK ("unidade_id" IS NULL OR "qtd_contada" IS DISTINCT FROM 1 OR "local_contado_id" IS NOT NULL);
