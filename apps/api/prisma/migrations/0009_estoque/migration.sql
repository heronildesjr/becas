-- CreateEnum
CREATE TYPE "status_contagem" AS ENUM ('ABERTA', 'EM_REVISAO', 'APROVADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "origem_item_contagem" AS ENUM ('ESPERADO', 'ENCONTRADO');

-- CreateEnum
CREATE TYPE "situacao_item_contagem" AS ENUM ('OK', 'FALTA', 'SOBRA', 'LOCAL', 'PENDENCIA', 'ALTERADO');

-- AlterTable
ALTER TABLE "kit_item" ADD COLUMN     "cor_fixa" TEXT,
ADD COLUMN     "cor_fixa_chave" TEXT;

-- AlterTable
ALTER TABLE "variante" ADD COLUMN     "estoque_minimo" INTEGER;

-- CreateTable
CREATE TABLE "contagem" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "status" "status_contagem" NOT NULL DEFAULT 'ABERTA',
    "local_id" UUID,
    "tipo_peca_id" UUID,
    "cega" BOOLEAN NOT NULL DEFAULT true,
    "obs" TEXT,
    "seq_abertura" INTEGER NOT NULL,
    "aberta_por_id" UUID NOT NULL,
    "aberta_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "encerrada_em" TIMESTAMPTZ(3),
    "aprovada_por_id" UUID,
    "aprovada_em" TIMESTAMPTZ(3),
    "operacao_ajuste_id" UUID,
    "cancelada_por_id" UUID,
    "cancelada_em" TIMESTAMPTZ(3),
    "motivo_cancelamento" TEXT,

    CONSTRAINT "contagem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contagem_local" (
    "contagem_id" UUID NOT NULL,
    "local_id" UUID NOT NULL,

    CONSTRAINT "contagem_local_pkey" PRIMARY KEY ("contagem_id","local_id")
);

-- CreateTable
CREATE TABLE "contagem_item" (
    "id" UUID NOT NULL,
    "contagem_id" UUID NOT NULL,
    "origem" "origem_item_contagem" NOT NULL,
    "variante_id" UUID NOT NULL,
    "unidade_id" UUID,
    "condicao" "condicao" NOT NULL,
    "local_id" UUID,
    "local_contado_id" UUID,
    "qtd_sistema" INTEGER NOT NULL,
    "qtd_contada" INTEGER,
    "seq_contagem" INTEGER,
    "contado_por_id" UUID,
    "contado_em" TIMESTAMPTZ(3),
    "zerado_no_encerramento" BOOLEAN NOT NULL DEFAULT false,
    "qtd_sistema_final" INTEGER,
    "divergencia" INTEGER,
    "situacao" "situacao_item_contagem",

    CONSTRAINT "contagem_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contagem_numero_key" ON "contagem"("numero");

-- CreateIndex
CREATE INDEX "contagem_status_idx" ON "contagem"("status");

-- CreateIndex
CREATE INDEX "contagem_local_local_id_idx" ON "contagem_local"("local_id");

-- CreateIndex
CREATE INDEX "contagem_item_contagem_id_idx" ON "contagem_item"("contagem_id");

-- CreateIndex
CREATE INDEX "contagem_item_unidade_id_idx" ON "contagem_item"("unidade_id");

-- AddForeignKey
ALTER TABLE "contagem" ADD CONSTRAINT "contagem_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem" ADD CONSTRAINT "contagem_tipo_peca_id_fkey" FOREIGN KEY ("tipo_peca_id") REFERENCES "tipo_peca"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem" ADD CONSTRAINT "contagem_aberta_por_id_fkey" FOREIGN KEY ("aberta_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem" ADD CONSTRAINT "contagem_aprovada_por_id_fkey" FOREIGN KEY ("aprovada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem" ADD CONSTRAINT "contagem_cancelada_por_id_fkey" FOREIGN KEY ("cancelada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_local" ADD CONSTRAINT "contagem_local_contagem_id_fkey" FOREIGN KEY ("contagem_id") REFERENCES "contagem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_local" ADD CONSTRAINT "contagem_local_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_contagem_id_fkey" FOREIGN KEY ("contagem_id") REFERENCES "contagem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_local_contado_id_fkey" FOREIGN KEY ("local_contado_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contagem_item" ADD CONSTRAINT "contagem_item_contado_por_id_fkey" FOREIGN KEY ("contado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
