-- Migration manual: regras do estoque (F3) que o Prisma não modela. As mesmas regras são validadas
-- antes no @becas/shared e nos services; aqui fica a rede no banco.

ALTER TABLE "variante"
  -- RA-07: mínimo opcional; nulo quer dizer "sem alerta".
  ADD CONSTRAINT "variante_estoque_minimo" CHECK ("estoque_minimo" IS NULL OR "estoque_minimo" BETWEEN 0 AND 100000);

ALTER TABLE "kit_item"
  -- D-097: cor fixa só em item de regra FIXA, sempre com a chave normalizada junto.
  ADD CONSTRAINT "kit_item_cor_fixa" CHECK ("cor_fixa" IS NULL OR "regra_cor" = 'FIXA'),
  ADD CONSTRAINT "kit_item_cor_fixa_chave"
    CHECK (("cor_fixa" IS NULL) = ("cor_fixa_chave" IS NULL)
      AND ("cor_fixa_chave" IS NULL OR ("cor_fixa_chave" <> '' AND "cor_fixa_chave" = lower("cor_fixa_chave"))));

ALTER TABLE "contagem"
  -- RA-06: abre-se por local, por tipo, ou pelos dois.
  ADD CONSTRAINT "contagem_escopo" CHECK ("local_id" IS NOT NULL OR "tipo_peca_id" IS NOT NULL),
  ADD CONSTRAINT "contagem_seq" CHECK ("seq_abertura" >= 0),
  -- Datas e autores acompanham o estado.
  ADD CONSTRAINT "contagem_aprovada"
    CHECK (("status" = 'APROVADA') = ("aprovada_por_id" IS NOT NULL AND "aprovada_em" IS NOT NULL)),
  ADD CONSTRAINT "contagem_cancelada"
    CHECK (("status" = 'CANCELADA') = ("cancelada_por_id" IS NOT NULL AND "cancelada_em" IS NOT NULL
      AND btrim(COALESCE("motivo_cancelamento", '')) <> '')),
  ADD CONSTRAINT "contagem_encerrada" CHECK ("status" = 'ABERTA' OR "encerrada_em" IS NOT NULL OR "status" = 'CANCELADA'),
  ADD CONSTRAINT "contagem_ajuste" CHECK ("operacao_ajuste_id" IS NULL OR "status" = 'APROVADA');

ALTER TABLE "contagem_item"
  ADD CONSTRAINT "contagem_item_qtd"
    CHECK ("qtd_sistema" >= 0 AND ("qtd_contada" IS NULL OR "qtd_contada" >= 0)),
  -- Unidade vale 0 ou 1; encontrado não estava no retrato.
  ADD CONSTRAINT "contagem_item_unidade"
    CHECK ("unidade_id" IS NULL OR ("qtd_sistema" <= 1 AND COALESCE("qtd_contada", 0) <= 1)),
  ADD CONSTRAINT "contagem_item_encontrado" CHECK ("origem" = 'ESPERADO' OR "qtd_sistema" = 0),
  -- Balde sempre tem local; contado sempre com marca do livro e autor.
  ADD CONSTRAINT "contagem_item_balde_local" CHECK ("unidade_id" IS NOT NULL OR "local_id" IS NOT NULL),
  ADD CONSTRAINT "contagem_item_contado"
    CHECK (("qtd_contada" IS NULL) = ("seq_contagem" IS NULL AND "contado_por_id" IS NULL AND "contado_em" IS NULL));

-- Um item por unidade e um por balde em cada contagem.
CREATE UNIQUE INDEX "contagem_item_unidade_unica" ON "contagem_item" ("contagem_id", "unidade_id") WHERE "unidade_id" IS NOT NULL;
CREATE UNIQUE INDEX "contagem_item_balde_unico"
  ON "contagem_item" ("contagem_id", "variante_id", "condicao", "local_id") WHERE "unidade_id" IS NULL;
