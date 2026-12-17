-- Migration manual: regras do almoxarifado que o Prisma não modela.
-- As mesmas regras são validadas antes, no @becas/shared e no AlmoxarifadoService; aqui fica a rede no banco.

-- Saldo nunca negativo (CONTEXT 4.4, ponto 1).
ALTER TABLE "saldo"
  ADD CONSTRAINT "saldo_qtd_nao_negativa" CHECK ("qtd" >= 0);

ALTER TABLE "saldo_fora"
  ADD CONSTRAINT "saldo_fora_qtd_nao_negativa" CHECK ("qtd" >= 0),
  -- Só o que está fora do almoxarifado e ainda é do acervo tem projeção aqui.
  ADD CONSTRAINT "saldo_fora_status" CHECK ("status" IN ('EM_USO', 'HIGIENIZACAO', 'MANUTENCAO'));

ALTER TABLE "unidade"
  -- Maiúsculas, dígitos e hífen, de 3 a 20 caracteres (RA-08: o código é imutável e nunca reaproveitado;
  -- a unicidade vem do índice único e de a unidade nunca ser apagada).
  ADD CONSTRAINT "unidade_codigo_formato" CHECK ("codigo" ~ '^[A-Z0-9][A-Z0-9-]{2,19}$'),
  ADD CONSTRAINT "unidade_usos" CHECK ("usos" >= 0 AND "usos_na_ultima_avaliacao" BETWEEN 0 AND "usos"),
  ADD CONSTRAINT "unidade_custo" CHECK ("custo" IS NULL OR "custo" >= 0),
  -- RA-04: só disponível e separada têm local; fora disso o status explica onde a peça está.
  ADD CONSTRAINT "unidade_local_por_status"
    CHECK (("status" IN ('DISPONIVEL', 'SEPARADA')) = ("local_id" IS NOT NULL)),
  -- RC-03: a peça deixa de ser nova no primeiro uso concluído.
  ADD CONSTRAINT "unidade_nova_sem_uso" CHECK ("condicao" <> 'NOVA' OR "usos" = 0);

ALTER TABLE "movimento"
  ADD CONSTRAINT "movimento_qtd" CHECK ("qtd" > 0 AND ("unidade_id" IS NULL OR "qtd" = 1)),
  -- A origem vem inteira (condição e status) ou não vem.
  ADD CONSTRAINT "movimento_origem_inteira" CHECK (("status_de" IS NULL) = ("condicao_de" IS NULL)),
  -- Só entrada e ajuste de inventário (sobra) nascem sem origem.
  ADD CONSTRAINT "movimento_sem_origem"
    CHECK ("status_de" IS NOT NULL OR "tipo" IN ('ENTRADA_COMPRA', 'ENTRADA_LEGADO', 'AJUSTE_INVENTARIO')),
  ADD CONSTRAINT "movimento_entrada"
    CHECK ("tipo" NOT IN ('ENTRADA_COMPRA', 'ENTRADA_LEGADO')
      OR ("status_de" IS NULL AND "status_para" = 'DISPONIVEL' AND "lote_item_id" IS NOT NULL)),
  -- RA-04 no livro: local só acompanha disponível e separada, na origem e no destino.
  ADD CONSTRAINT "movimento_local_de"
    CHECK (COALESCE("status_de" IN ('DISPONIVEL', 'SEPARADA'), false) = ("local_de_id" IS NOT NULL)),
  ADD CONSTRAINT "movimento_local_para"
    CHECK (("status_para" IN ('DISPONIVEL', 'SEPARADA')) = ("local_para_id" IS NOT NULL)),
  -- RC-06: o enum condicao é declarado da melhor para a pior, então ">=" quer dizer "igual ou pior".
  ADD CONSTRAINT "movimento_condicao_so_piora"
    CHECK ("tipo" = 'RESTAURACAO' OR "condicao_de" IS NULL OR "condicao_para" >= "condicao_de"),
  ADD CONSTRAINT "movimento_restauracao"
    CHECK ("tipo" <> 'RESTAURACAO' OR ("condicao_para" < "condicao_de" AND "condicao_para" <> 'NOVA')),
  -- Nada volta a ser nova.
  ADD CONSTRAINT "movimento_nova_so_de_nova"
    CHECK ("condicao_para" <> 'NOVA' OR "condicao_de" IS NULL OR "condicao_de" = 'NOVA'),
  -- RA-05: baixa tem motivo do enum e leva a baixada; só a baixa tem esse motivo.
  ADD CONSTRAINT "movimento_baixa"
    CHECK ((("tipo" = 'BAIXA') = ("motivo_baixa" IS NOT NULL)) AND ("tipo" <> 'BAIXA' OR "status_para" = 'BAIXADA')),
  -- RC-05 e RC-06: restauração, extravio e envio à manutenção exigem texto; mudança de condição exige quando muda.
  ADD CONSTRAINT "movimento_motivo"
    CHECK ("tipo" NOT IN ('RESTAURACAO', 'EXTRAVIO', 'ENVIO_MANUTENCAO') OR btrim(COALESCE("motivo", '')) <> ''),
  ADD CONSTRAINT "movimento_mudanca_com_motivo"
    CHECK ("tipo" <> 'MUDANCA_CONDICAO' OR "condicao_para" = "condicao_de" OR btrim(COALESCE("motivo", '')) <> ''),
  -- RA-06: ajuste de inventário sempre aponta a contagem que o gerou.
  ADD CONSTRAINT "movimento_ajuste_com_origem"
    CHECK ("tipo" <> 'AJUSTE_INVENTARIO' OR btrim(COALESCE("origem_ref", '')) <> '');

ALTER TABLE "lote_item"
  ADD CONSTRAINT "lote_item_qtd" CHECK ("qtd" BETWEEN 1 AND 5000),
  ADD CONSTRAINT "lote_item_custo" CHECK ("custo_unit" IS NULL OR "custo_unit" >= 0),
  ADD CONSTRAINT "lote_item_ordem" CHECK ("ordem" >= 0);

ALTER TABLE "lote_entrada"
  ADD CONSTRAINT "lote_entrada_hash" CHECK ("importacao_hash" IS NULL OR "importacao_hash" ~ '^[0-9a-f]{64}$');

ALTER TABLE "local"
  ADD CONSTRAINT "local_nome_chave" CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave")),
  ADD CONSTRAINT "local_pai_diferente" CHECK ("pai_id" IS NULL OR "pai_id" <> "id");

ALTER TABLE "fornecedor"
  ADD CONSTRAINT "fornecedor_nome_chave" CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave"));

ALTER TABLE "arquivo"
  ADD CONSTRAINT "arquivo_tamanho" CHECK ("tamanho_bytes" BETWEEN 1 AND 2097152),
  ADD CONSTRAINT "arquivo_tipo" CHECK ("tipo_mime" IN ('image/jpeg', 'image/png', 'image/webp')),
  ADD CONSTRAINT "arquivo_sha256" CHECK ("sha256" ~ '^[0-9a-f]{64}$');

ALTER TABLE "movimento_foto"
  ADD CONSTRAINT "movimento_foto_ordem" CHECK ("ordem" BETWEEN 0 AND 2);
