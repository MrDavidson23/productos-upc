-- Renombra producto.source_line_id -> producto.source_id.
--
-- Escrita a mano (no generada con `prisma migrate dev`, que no corre en modo
-- no interactivo) a propósito como un RENAME COLUMN, no un DROP+ADD: la
-- columna venía guardando el número de línea del archivo en vez del valor de
-- la columna Id del CSV (el dato real que ia/planes/02-plan.md pedía), pero
-- el nombre ya era correcto para lo que debía ser. Un RENAME preserva los
-- valores existentes; el valor en sí se corrige reseedando (`npm run seed`),
-- que hace upsert por upc_code y sobreescribe source_id con el Id correcto.
ALTER TABLE "producto" RENAME COLUMN "source_line_id" TO "source_id";
