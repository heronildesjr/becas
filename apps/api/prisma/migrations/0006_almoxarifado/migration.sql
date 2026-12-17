-- CreateEnum
CREATE TYPE "status_unidade" AS ENUM ('DISPONIVEL', 'SEPARADA', 'EM_USO', 'HIGIENIZACAO', 'MANUTENCAO', 'EXTRAVIADA', 'BAIXADA');

-- CreateEnum
CREATE TYPE "tipo_movimento" AS ENUM ('ENTRADA_COMPRA', 'ENTRADA_LEGADO', 'SAIDA', 'RETORNO', 'TRANSFERENCIA_LOCAL', 'MUDANCA_CONDICAO', 'RESTAURACAO', 'ENVIO_HIGIENIZACAO', 'RETORNO_HIGIENIZACAO', 'ENVIO_MANUTENCAO', 'RETORNO_MANUTENCAO', 'AJUSTE_INVENTARIO', 'EXTRAVIO', 'BAIXA');

-- CreateEnum
CREATE TYPE "motivo_baixa" AS ENUM ('DESGASTE', 'AVARIA', 'EXTRAVIO', 'VENDA', 'DOACAO');

-- CreateEnum
CREATE TYPE "tipo_local" AS ENUM ('SALA', 'ESTANTE', 'ARARA', 'PRATELEIRA', 'CAIXA', 'OUTRO');

-- CreateEnum
CREATE TYPE "tipo_lote" AS ENUM ('COMPRA', 'LEGADO');

-- CreateTable
CREATE TABLE "local" (
    "id" UUID NOT NULL,
    "pai_id" UUID,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "tipo" "tipo_local" NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "local_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fornecedor" (
    "id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "nome_chave" TEXT NOT NULL,
    "contato" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lote_entrada" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "tipo" "tipo_lote" NOT NULL,
    "data" DATE NOT NULL,
    "fornecedor_id" UUID,
    "obs" TEXT,
    "importacao_hash" TEXT,
    "importacao_arquivo" TEXT,
    "criado_por_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lote_entrada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lote_item" (
    "id" UUID NOT NULL,
    "lote_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,
    "variante_id" UUID NOT NULL,
    "condicao" "condicao" NOT NULL,
    "local_id" UUID NOT NULL,
    "qtd" INTEGER NOT NULL,
    "custo_unit" INTEGER,

    CONSTRAINT "lote_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unidade" (
    "id" UUID NOT NULL,
    "numero" SERIAL NOT NULL,
    "codigo" TEXT NOT NULL,
    "variante_id" UUID NOT NULL,
    "condicao" "condicao" NOT NULL,
    "status" "status_unidade" NOT NULL DEFAULT 'DISPONIVEL',
    "local_id" UUID,
    "lote_item_id" UUID,
    "custo" INTEGER,
    "usos" INTEGER NOT NULL DEFAULT 0,
    "usos_na_ultima_avaliacao" INTEGER NOT NULL DEFAULT 0,
    "adquirida_em" DATE NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "unidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saldo" (
    "variante_id" UUID NOT NULL,
    "condicao" "condicao" NOT NULL,
    "local_id" UUID NOT NULL,
    "qtd" INTEGER NOT NULL DEFAULT 0,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "saldo_pkey" PRIMARY KEY ("variante_id","condicao","local_id")
);

-- CreateTable
CREATE TABLE "saldo_fora" (
    "variante_id" UUID NOT NULL,
    "condicao" "condicao" NOT NULL,
    "status" "status_unidade" NOT NULL,
    "qtd" INTEGER NOT NULL DEFAULT 0,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "saldo_fora_pkey" PRIMARY KEY ("variante_id","condicao","status")
);

-- CreateTable
CREATE TABLE "movimento" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "operacao_id" UUID NOT NULL,
    "tipo" "tipo_movimento" NOT NULL,
    "unidade_id" UUID,
    "variante_id" UUID NOT NULL,
    "qtd" INTEGER NOT NULL,
    "condicao_de" "condicao",
    "condicao_para" "condicao" NOT NULL,
    "status_de" "status_unidade",
    "status_para" "status_unidade" NOT NULL,
    "local_de_id" UUID,
    "local_para_id" UUID,
    "motivo" TEXT,
    "motivo_baixa" "motivo_baixa",
    "origem_ref" TEXT,
    "lote_item_id" UUID,
    "usuario_id" UUID NOT NULL,
    "em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "arquivo" (
    "id" UUID NOT NULL,
    "chave" TEXT NOT NULL,
    "tipo_mime" TEXT NOT NULL,
    "tamanho_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "criado_por_id" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "arquivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimento_foto" (
    "movimento_id" UUID NOT NULL,
    "arquivo_id" UUID NOT NULL,
    "ordem" INTEGER NOT NULL,

    CONSTRAINT "movimento_foto_pkey" PRIMARY KEY ("movimento_id","arquivo_id")
);

-- CreateIndex
CREATE INDEX "local_pai_id_idx" ON "local"("pai_id");

-- CreateIndex
CREATE UNIQUE INDEX "local_pai_id_nome_chave_key" ON "local"("pai_id", "nome_chave");

-- CreateIndex
CREATE UNIQUE INDEX "fornecedor_nome_chave_key" ON "fornecedor"("nome_chave");

-- CreateIndex
CREATE UNIQUE INDEX "lote_entrada_numero_key" ON "lote_entrada"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "lote_entrada_importacao_hash_key" ON "lote_entrada"("importacao_hash");

-- CreateIndex
CREATE INDEX "lote_entrada_fornecedor_id_idx" ON "lote_entrada"("fornecedor_id");

-- CreateIndex
CREATE INDEX "lote_entrada_data_idx" ON "lote_entrada"("data");

-- CreateIndex
CREATE INDEX "lote_item_lote_id_ordem_idx" ON "lote_item"("lote_id", "ordem");

-- CreateIndex
CREATE INDEX "lote_item_variante_id_idx" ON "lote_item"("variante_id");

-- CreateIndex
CREATE UNIQUE INDEX "unidade_numero_key" ON "unidade"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "unidade_codigo_key" ON "unidade"("codigo");

-- CreateIndex
CREATE INDEX "unidade_variante_id_idx" ON "unidade"("variante_id");

-- CreateIndex
CREATE INDEX "unidade_local_id_idx" ON "unidade"("local_id");

-- CreateIndex
CREATE INDEX "unidade_status_idx" ON "unidade"("status");

-- CreateIndex
CREATE INDEX "unidade_condicao_idx" ON "unidade"("condicao");

-- CreateIndex
CREATE INDEX "unidade_lote_item_id_idx" ON "unidade"("lote_item_id");

-- CreateIndex
CREATE INDEX "saldo_local_id_idx" ON "saldo"("local_id");

-- CreateIndex
CREATE UNIQUE INDEX "movimento_seq_key" ON "movimento"("seq");

-- CreateIndex
CREATE INDEX "movimento_unidade_id_seq_idx" ON "movimento"("unidade_id", "seq");

-- CreateIndex
CREATE INDEX "movimento_variante_id_seq_idx" ON "movimento"("variante_id", "seq");

-- CreateIndex
CREATE INDEX "movimento_operacao_id_idx" ON "movimento"("operacao_id");

-- CreateIndex
CREATE INDEX "movimento_em_idx" ON "movimento"("em");

-- CreateIndex
CREATE INDEX "movimento_tipo_idx" ON "movimento"("tipo");

-- CreateIndex
CREATE UNIQUE INDEX "arquivo_chave_key" ON "arquivo"("chave");

-- CreateIndex
CREATE INDEX "movimento_foto_arquivo_id_idx" ON "movimento_foto"("arquivo_id");

-- AddForeignKey
ALTER TABLE "local" ADD CONSTRAINT "local_pai_id_fkey" FOREIGN KEY ("pai_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote_entrada" ADD CONSTRAINT "lote_entrada_fornecedor_id_fkey" FOREIGN KEY ("fornecedor_id") REFERENCES "fornecedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote_entrada" ADD CONSTRAINT "lote_entrada_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote_item" ADD CONSTRAINT "lote_item_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lote_entrada"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote_item" ADD CONSTRAINT "lote_item_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lote_item" ADD CONSTRAINT "lote_item_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidade" ADD CONSTRAINT "unidade_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidade" ADD CONSTRAINT "unidade_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unidade" ADD CONSTRAINT "unidade_lote_item_id_fkey" FOREIGN KEY ("lote_item_id") REFERENCES "lote_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo" ADD CONSTRAINT "saldo_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo" ADD CONSTRAINT "saldo_local_id_fkey" FOREIGN KEY ("local_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saldo_fora" ADD CONSTRAINT "saldo_fora_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_local_de_id_fkey" FOREIGN KEY ("local_de_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_local_para_id_fkey" FOREIGN KEY ("local_para_id") REFERENCES "local"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_lote_item_id_fkey" FOREIGN KEY ("lote_item_id") REFERENCES "lote_item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento" ADD CONSTRAINT "movimento_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arquivo" ADD CONSTRAINT "arquivo_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento_foto" ADD CONSTRAINT "movimento_foto_movimento_id_fkey" FOREIGN KEY ("movimento_id") REFERENCES "movimento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimento_foto" ADD CONSTRAINT "movimento_foto_arquivo_id_fkey" FOREIGN KEY ("arquivo_id") REFERENCES "arquivo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
