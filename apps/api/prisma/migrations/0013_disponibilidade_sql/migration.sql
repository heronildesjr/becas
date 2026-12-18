-- Migration manual: regras da disponibilidade (F5) que o Prisma não modela. As mesmas regras são
-- validadas antes no @becas/shared e no DisponibilidadeService; aqui fica a rede no banco.
-- Períodos: colunas date com dias inclusivos; o intervalo é daterange(inicio, fim, '[]'), que o
-- Postgres guarda como [inicio, fim + 1).

-- Igualdade de uuid dentro de um índice GiST (exclusion constraint da alocação). Extensão
-- confiável: o dono do banco cria sem superusuário.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "reserva"
  ADD CONSTRAINT "reserva_qtd" CHECK ("qtd" > 0),
  -- RN-02: o bloqueio contém o período do cliente (buffers nunca negativos).
  ADD CONSTRAINT "reserva_datas"
    CHECK ("retirada" <= "devolucao" AND "inicio" <= "retirada" AND "devolucao" <= "fim"),
  -- INSERVIVEL nunca é exigência mínima (CONDICOES_MINIMAS no shared).
  ADD CONSTRAINT "reserva_condicao_minima" CHECK ("condicao_minima" <> 'INSERVIVEL'),
  ADD CONSTRAINT "reserva_origem_ref" CHECK (btrim("origem_ref") <> ''),
  -- Liberada é inativa, com data; ativa não tem dados de liberação.
  ADD CONSTRAINT "reserva_liberada"
    CHECK ("ativa" = ("liberada_em" IS NULL)
      AND ("ativa" OR btrim(COALESCE("motivo_liberacao", '')) <> ''));

-- Consulta de reservas ativas de uma variante que cruzam um período.
CREATE INDEX "reserva_variante_periodo_idx" ON "reserva"
  USING gist ("variante_id", daterange("inicio", "fim", '[]')) WHERE "ativa";

ALTER TABLE "alocacao_unidade"
  ADD CONSTRAINT "alocacao_unidade_datas" CHECK ("inicio" <= "fim"),
  ADD CONSTRAINT "alocacao_unidade_liberada" CHECK ("ativa" = ("liberada_em" IS NULL)),
  -- RN-06 e CONTEXT §4.4 item 3: a mesma unidade nunca em duas alocações ativas que se cruzam.
  -- Alocações adjacentes (uma termina no dia anterior ao início da outra) não se cruzam.
  ADD CONSTRAINT "alocacao_unidade_sem_sobreposicao"
    EXCLUDE USING gist ("unidade_id" WITH =, daterange("inicio", "fim", '[]') WITH &&) WHERE ("ativa");

ALTER TABLE "demanda_negada"
  ADD CONSTRAINT "demanda_negada_qtd" CHECK ("qtd" > 0 AND "livre" >= 0 AND "livre" < "qtd"),
  ADD CONSTRAINT "demanda_negada_datas"
    CHECK ("retirada" <= "devolucao" AND "inicio" <= "retirada" AND "devolucao" <= "fim"
      AND "dia_falta" BETWEEN "inicio" AND "fim"),
  ADD CONSTRAINT "demanda_negada_origem_ref" CHECK (btrim("origem_ref") <> '');
