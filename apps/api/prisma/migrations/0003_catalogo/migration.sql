-- CreateEnum
CREATE TYPE "rastreio" AS ENUM ('UNITARIO', 'QUANTIDADE');

-- CreateEnum
CREATE TYPE "condicao" AS ENUM ('NOVA', 'SEMINOVA', 'USADA', 'DESGASTADA', 'INSERVIVEL');

-- CreateEnum
CREATE TYPE "regra_cor" AS ENUM ('FIXA', 'POR_TURMA');

-- CreateTable
CREATE TABLE "grade" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "grade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tamanho" (
    "id" UUID NOT NULL,
    "grade_id" UUID NOT NULL,
    "rotulo" TEXT NOT NULL,
    "rotulo_chave" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "medida_min" INTEGER,
    "medida_max" INTEGER,

    CONSTRAINT "tamanho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tipo_peca" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "rastreio" "rastreio" NOT NULL,
    "grade_id" UUID NOT NULL,
    "condicao_min_locacao" "condicao" NOT NULL DEFAULT 'USADA',
    "limiares_reavaliacao" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "prep_dias" INTEGER NOT NULL DEFAULT 1,
    "higienizacao_dias" INTEGER NOT NULL DEFAULT 2,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "tipo_peca_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "modelo" (
    "id" UUID NOT NULL,
    "tipo_peca_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "descricao" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "modelo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "variante" (
    "id" UUID NOT NULL,
    "modelo_id" UUID NOT NULL,
    "tamanho_id" UUID NOT NULL,
    "cor" TEXT NOT NULL,
    "cor_chave" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "variante_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kit" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "descricao" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "kit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kit_item" (
    "id" UUID NOT NULL,
    "kit_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "tipo_peca_id" UUID NOT NULL,
    "modelo_id" UUID,
    "qtd" INTEGER NOT NULL DEFAULT 1,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "regra_cor" "regra_cor" NOT NULL DEFAULT 'FIXA',
    "condicao_min" "condicao",

    CONSTRAINT "kit_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "grade_nome_chave_key" ON "grade"("nome_chave");

-- CreateIndex
CREATE INDEX "tamanho_grade_id_ordem_idx" ON "tamanho"("grade_id", "ordem");

-- CreateIndex
CREATE UNIQUE INDEX "tamanho_grade_id_rotulo_chave_key" ON "tamanho"("grade_id", "rotulo_chave");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_peca_nome_chave_key" ON "tipo_peca"("nome_chave");

-- CreateIndex
CREATE INDEX "tipo_peca_grade_id_idx" ON "tipo_peca"("grade_id");

-- CreateIndex
CREATE UNIQUE INDEX "modelo_tipo_peca_id_nome_chave_key" ON "modelo"("tipo_peca_id", "nome_chave");

-- CreateIndex
CREATE INDEX "variante_tamanho_id_idx" ON "variante"("tamanho_id");

-- CreateIndex
CREATE UNIQUE INDEX "variante_modelo_id_tamanho_id_cor_chave_key" ON "variante"("modelo_id", "tamanho_id", "cor_chave");

-- CreateIndex
CREATE UNIQUE INDEX "kit_nome_chave_key" ON "kit"("nome_chave");

-- CreateIndex
CREATE INDEX "kit_item_kit_id_ordem_idx" ON "kit_item"("kit_id", "ordem");

-- CreateIndex
CREATE INDEX "kit_item_tipo_peca_id_idx" ON "kit_item"("tipo_peca_id");

-- CreateIndex
CREATE INDEX "kit_item_modelo_id_idx" ON "kit_item"("modelo_id");

-- AddForeignKey
ALTER TABLE "tamanho" ADD CONSTRAINT "tamanho_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tipo_peca" ADD CONSTRAINT "tipo_peca_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "grade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "modelo" ADD CONSTRAINT "modelo_tipo_peca_id_fkey" FOREIGN KEY ("tipo_peca_id") REFERENCES "tipo_peca"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variante" ADD CONSTRAINT "variante_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "modelo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "variante" ADD CONSTRAINT "variante_tamanho_id_fkey" FOREIGN KEY ("tamanho_id") REFERENCES "tamanho"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kit_item" ADD CONSTRAINT "kit_item_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "kit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kit_item" ADD CONSTRAINT "kit_item_tipo_peca_id_fkey" FOREIGN KEY ("tipo_peca_id") REFERENCES "tipo_peca"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kit_item" ADD CONSTRAINT "kit_item_modelo_id_fkey" FOREIGN KEY ("modelo_id") REFERENCES "modelo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
