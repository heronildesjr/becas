-- Migration manual: regras de catálogo que o Prisma não modela.
-- As mesmas regras são validadas antes, nos schemas do @becas/shared; aqui fica a rede no banco.

-- Limiares de reavaliação (RC-04): até 5 valores, sem nulo, positivos e estritamente crescentes.
-- CHECK não aceita subconsulta, por isso a regra mora numa função imutável.
CREATE FUNCTION limiares_validos(limiares integer[]) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT cardinality(limiares) <= 5
     AND array_position(limiares, NULL) IS NULL
     AND coalesce((
       SELECT bool_and(v > 0 AND (anterior IS NULL OR v > anterior))
       FROM (SELECT v, lag(v) OVER (ORDER BY i) AS anterior
             FROM unnest(limiares) WITH ORDINALITY AS t(v, i)) s
     ), true)
$$;

ALTER TABLE "tipo_peca"
  -- INSERVIVEL nunca é apta (CONTEXT 2.3): não pode ser o mínimo para locação.
  ADD CONSTRAINT "tipo_peca_condicao_min_apta" CHECK ("condicao_min_locacao" <> 'INSERVIVEL'),
  ADD CONSTRAINT "tipo_peca_limiares_validos" CHECK (limiares_validos("limiares_reavaliacao")),
  -- Tipo por quantidade não tem contador de usos por peça: sem limiares.
  ADD CONSTRAINT "tipo_peca_limiares_so_unitario"
    CHECK ("rastreio" = 'UNITARIO' OR cardinality("limiares_reavaliacao") = 0),
  ADD CONSTRAINT "tipo_peca_prep_dias" CHECK ("prep_dias" BETWEEN 0 AND 30),
  ADD CONSTRAINT "tipo_peca_higienizacao_dias" CHECK ("higienizacao_dias" BETWEEN 0 AND 60),
  ADD CONSTRAINT "tipo_peca_nome_chave" CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave"));

ALTER TABLE "tamanho"
  ADD CONSTRAINT "tamanho_ordem" CHECK ("ordem" >= 0),
  ADD CONSTRAINT "tamanho_rotulo_chave" CHECK ("rotulo_chave" <> '' AND "rotulo_chave" = lower("rotulo_chave")),
  -- Medidas em centímetros inteiros; a máxima nunca fica abaixo da mínima.
  ADD CONSTRAINT "tamanho_medidas" CHECK (
    ("medida_min" IS NULL OR "medida_min" > 0) AND ("medida_max" IS NULL OR "medida_max" > 0)
    AND ("medida_min" IS NULL OR "medida_max" IS NULL OR "medida_max" >= "medida_min"));

ALTER TABLE "kit_item"
  ADD CONSTRAINT "kit_item_qtd" CHECK ("qtd" BETWEEN 1 AND 99),
  ADD CONSTRAINT "kit_item_ordem" CHECK ("ordem" >= 0),
  ADD CONSTRAINT "kit_item_condicao_min_apta" CHECK ("condicao_min" IS NULL OR "condicao_min" <> 'INSERVIVEL');

ALTER TABLE "grade"    ADD CONSTRAINT "grade_nome_chave"    CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave"));
ALTER TABLE "modelo"   ADD CONSTRAINT "modelo_nome_chave"   CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave"));
ALTER TABLE "kit"      ADD CONSTRAINT "kit_nome_chave"      CHECK ("nome_chave" <> '' AND "nome_chave" = lower("nome_chave"));
ALTER TABLE "variante" ADD CONSTRAINT "variante_cor_chave"  CHECK ("cor_chave" <> '' AND "cor_chave" = lower("cor_chave"));
