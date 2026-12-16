-- CreateTable
CREATE TABLE "categoria" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subcategoria" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "categoria_id" INTEGER NOT NULL,

    CONSTRAINT "subcategoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "producto" (
    "id" SERIAL NOT NULL,
    "upc_code" CHAR(12) NOT NULL,
    "upc_description" VARCHAR(255) NOT NULL,
    "subcategoria_id" INTEGER NOT NULL,
    "source_line_id" INTEGER,
    "date_added" TIMESTAMPTZ NOT NULL,
    "added_by" VARCHAR(100) NOT NULL,
    "updated_date" TIMESTAMPTZ NOT NULL,
    "modified_by" VARCHAR(100) NOT NULL,

    CONSTRAINT "producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_staging" (
    "id" SERIAL NOT NULL,
    "source_line" INTEGER NOT NULL,
    "raw_content" JSONB NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "reason" TEXT,
    "last_processed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_staging_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" VARCHAR(20) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categoria_code_key" ON "categoria"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subcategoria_code_key" ON "subcategoria"("code");

-- CreateIndex
CREATE INDEX "subcategoria_categoria_id_idx" ON "subcategoria"("categoria_id");

-- CreateIndex
CREATE UNIQUE INDEX "producto_upc_code_key" ON "producto"("upc_code");

-- CreateIndex
CREATE INDEX "producto_subcategoria_id_idx" ON "producto"("subcategoria_id");

-- CreateIndex
CREATE UNIQUE INDEX "product_staging_source_line_key" ON "product_staging"("source_line");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- AddForeignKey
ALTER TABLE "subcategoria" ADD CONSTRAINT "subcategoria_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "producto_subcategoria_id_fkey" FOREIGN KEY ("subcategoria_id") REFERENCES "subcategoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CHECK constraints agregados a mano: el lenguaje de esquema de Prisma 7 no
-- tiene un atributo `@@check` (no es expresable en prisma/schema.prisma),
-- así que se agregan aquí directamente sobre el SQL generado.
-- Ver ia/planes/02-plan.md §1 y ia/planes/01-analisis.md para el porqué de cada regla.

-- CheckConstraint: UpcCode siempre 12 dígitos (nunca numérico, para no perder ceros a la izquierda).
ALTER TABLE "producto" ADD CONSTRAINT "producto_upc_code_format" CHECK ("upc_code" ~ '^[0-9]{12}$');

-- CheckConstraint: el status de staging solo puede ser uno de los 5 valores del pipeline de carga.
ALTER TABLE "product_staging" ADD CONSTRAINT "product_staging_status_check" CHECK ("status" IN ('OK', 'DUPLICADO_EXACTO', 'UPC_CONFLICTO', 'ERROR_FORMATO', 'ERROR_VALIDACION'));

-- CheckConstraint: los únicos roles del sistema son admin y manager (HU-03/HU-04).
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_role_check" CHECK ("role" IN ('admin', 'manager'));
