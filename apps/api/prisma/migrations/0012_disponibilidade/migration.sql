-- CreateTable
CREATE TABLE "reserva" (
    "id" UUID NOT NULL,
    "variante_id" UUID NOT NULL,
    "qtd" INTEGER NOT NULL,
    "condicao_minima" "condicao" NOT NULL,
    "retirada" DATE NOT NULL,
    "devolucao" DATE NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "expira_em" TIMESTAMPTZ(3),
    "origem_ref" TEXT NOT NULL,
    "criado_por_id" UUID,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "liberada_em" TIMESTAMPTZ(3),
    "liberada_por_id" UUID,
    "motivo_liberacao" TEXT,

    CONSTRAINT "reserva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alocacao_unidade" (
    "id" UUID NOT NULL,
    "reserva_id" UUID NOT NULL,
    "unidade_id" UUID NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "liberada_em" TIMESTAMPTZ(3),

    CONSTRAINT "alocacao_unidade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "demanda_negada" (
    "id" UUID NOT NULL,
    "variante_id" UUID NOT NULL,
    "qtd" INTEGER NOT NULL,
    "condicao_minima" "condicao" NOT NULL,
    "retirada" DATE NOT NULL,
    "devolucao" DATE NOT NULL,
    "inicio" DATE NOT NULL,
    "fim" DATE NOT NULL,
    "livre" INTEGER NOT NULL,
    "dia_falta" DATE NOT NULL,
    "origem_ref" TEXT NOT NULL,
    "usuario_id" UUID,
    "em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "demanda_negada_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "reserva_origem_ref_idx" ON "reserva"("origem_ref");

-- CreateIndex
CREATE INDEX "alocacao_unidade_reserva_id_idx" ON "alocacao_unidade"("reserva_id");

-- CreateIndex
CREATE INDEX "demanda_negada_variante_id_em_idx" ON "demanda_negada"("variante_id", "em");

-- CreateIndex
CREATE INDEX "demanda_negada_em_idx" ON "demanda_negada"("em");

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reserva" ADD CONSTRAINT "reserva_liberada_por_id_fkey" FOREIGN KEY ("liberada_por_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alocacao_unidade" ADD CONSTRAINT "alocacao_unidade_reserva_id_fkey" FOREIGN KEY ("reserva_id") REFERENCES "reserva"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alocacao_unidade" ADD CONSTRAINT "alocacao_unidade_unidade_id_fkey" FOREIGN KEY ("unidade_id") REFERENCES "unidade"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demanda_negada" ADD CONSTRAINT "demanda_negada_variante_id_fkey" FOREIGN KEY ("variante_id") REFERENCES "variante"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "demanda_negada" ADD CONSTRAINT "demanda_negada_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
