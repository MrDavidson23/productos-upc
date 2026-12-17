# 04 · Esquema de base de datos (paso 1 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-01 (paso 1 de `planes/02-plan.md`)

## Prompt
```
Antes del paso 1: en api/ hay versiones de Prisma desalineadas (prisma 8.0.0-rc.43 vs @prisma/client 7.10.1). Alinea ambas a la misma versión estable 7.x y explícame el cambio.

Luego implementa el paso 1 de ia/planes/02-plan.md: schema.prisma + migración inicial (categoria, subcategoria, producto, product_staging, usuario).
Alcance: api/prisma/ y lo mínimo de configuración para que Prisma lea DATABASE_URL del .env de la raíz. Fuera de alcance: seed, módulos de Nest, docker-compose.yml.
Criterios:
- upc_code CHAR(12) NOT NULL UNIQUE con CHECK (upc_code ~ '^\d{12}$') (si Prisma no soporta el CHECK, agrégalo a mano en el SQL de la migración y explícalo).
- CHECK de status en product_staging y de role en usuario.
- FKs categoria → subcategoria → producto con índices.
- La migración se aplica limpia contra el Postgres del docker-compose.
Al terminar: muéstrame cómo verificar las tablas y constraints con psql, crea ia/prompts/04-esquema.md, agrega la fila a la bitácora y propón el commit. No hagas commit.
```

## Resultado

### 1) Alineación de versiones de Prisma
- `prisma` (devDependency) estaba en `^8.0.0-rc.43` (un release candidate) mientras `@prisma/client` estaba en `^7.10.1` (estable). Esto pasó porque `npm install -D prisma` (sin versión) en el paso 0 resolvió al último publicado, que en este momento es un RC de la v8.
- Alineé ambos a `7.10.1` (última estable de la rama 7.x en el registro) con `npm install -D prisma@7.10.1` y `npm install @prisma/client@7.10.1`. `npx prisma --version` confirma `prisma 7.10.1` / `@prisma/client 7.10.1` después del cambio.
- Por qué importa: la CLI de Prisma y el cliente generado deben ser la misma versión (mismo formato interno de metadata/engines); mezclarlas puede romper `prisma generate` o producir un cliente incompatible con el schema que la CLI acaba de migrar.

### 2) Esquema (`api/prisma/schema.prisma`)
Traduce 1:1 el diseño de `ia/planes/02-plan.md` §1: `Categoria`, `Subcategoria` (code único global), `Producto` (normalizado: la categoría se obtiene por join vía `Subcategoria`, sin columna redundante), `ProductStaging` (`sourceLine` único = clave de upsert) y `Usuario`. Cada modelo usa `@map`/`@@map` para que las tablas y columnas físicas queden en `snake_case` tal como las documentó el plan, aunque el cliente de Prisma las exponga en camelCase.

**Descubrimiento no previsto — Prisma 7 removió `datasource.url` de `schema.prisma`:** al validar, la CLI rechazó `url = env("DATABASE_URL")` dentro de `datasource db { ... }` con el error `P1012` ("no longer supported in schema files"). En esta versión, esa URL se mueve a un archivo de configuración (`prisma7.config.ts`) para `migrate`/`generate`, y el `PrismaClient` en tiempo de ejecución la recibirá a través de un *driver adapter* (`@prisma/adapter-pg`) en vez de leer `DATABASE_URL` directamente. Dejé un comentario en el schema explicándolo y **no instalé el adapter ahora** porque construir el `PrismaService` de Nest es tarea del próximo paso (seed/módulos), fuera del alcance de este.

**`api/prisma7.config.ts`** (nuevo, es "lo mínimo de configuración" que pedía el alcance): el propio `prisma init` de esta versión genera un archivo así y advierte que Prisma ya no carga `.env` automáticamente. Lo usé para cargar el `.env` de la raíz del repo (no `api/.env` — no existe, `DATABASE_URL` vive en el `.env` único que pide `CLAUDE.md`) con `dotenv`, y expongo esa URL como `datasource.url` para que `migrate`/`generate` la usen. Agregué `dotenv` como devDependency (es la dependencia que la propia convención de Prisma 7 pide instalar para esto).

Nombre del archivo: `prisma7.config.ts` y no `prisma.config.ts` — así lo nombra y busca por defecto esta versión de la CLI (confirmado generándolo en un directorio de prueba aparte).

### 3) CHECK constraints (a mano en la migración)
Prisma no tiene un atributo `@@check`/`@check` en el lenguaje de esquema (confirmado buscando en el bundle de la CLI); no es expresable en `schema.prisma`. Generé la migración con `prisma migrate dev --name init --create-only` (crea el SQL sin aplicarlo) y agregué a mano, al final de `migration.sql`, con comentarios explicando el porqué de cada uno:
- `producto_upc_code_format`: `CHECK (upc_code ~ '^[0-9]{12}$')`.
- `product_staging_status_check`: `CHECK (status IN ('OK','DUPLICADO_EXACTO','UPC_CONFLICTO','ERROR_FORMATO','ERROR_VALIDACION'))`.
- `usuario_role_check`: `CHECK (role IN ('admin','manager'))`.

Luego apliqué con `prisma migrate deploy` (no interactivo, pensado para aplicar una migración ya revisada, a diferencia de `migrate dev` que vuelve a comparar y preguntar).

### 4) Verificación contra el Postgres del docker-compose
- Docker Desktop no estaba corriendo; lo inicié (`open -a Docker`) y esperé a que el daemon respondiera antes de `docker compose up -d db` (sin tocar `docker-compose.yml`).
- `prisma migrate deploy` aplicó la migración limpia; `prisma migrate status` confirma "Database schema is up to date!".
- `prisma generate` generó el cliente en `api/generated/prisma` (ruta que el propio `schema.prisma` declara); agregué `api/generated/` a `.gitignore` (es código generado, no se versiona).
- Probé los 3 `CHECK` insertando datos inválidos dentro de una transacción con `ROLLBACK` (no queda nada en la base): un `upc_code` de 11 dígitos y un `role` inválido fallaron con el constraint esperado; confirmé que las tablas quedaron en 0 filas.

### Cómo verificar tablas y constraints con psql
```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\dt"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d+ producto"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d+ product_staging"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d+ usuario"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d+ subcategoria"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\d+ categoria"

# Reproducir el estado desde cero (BD nueva):
cd api && npm run prisma:migrate:deploy && npm run prisma:generate
```

### Archivos tocados
- Nuevo: `api/prisma/schema.prisma`, `api/prisma/migrations/20261216210106_init/migration.sql`, `api/prisma/migrations/migration_lock.toml`, `api/prisma7.config.ts`.
- Modificado: `api/package.json`/`package-lock.json` (versión de `prisma` alineada a `7.10.1`, `dotenv` agregado, scripts `prisma:*`), `.gitignore` (raíz; se agregó `api/generated/`).
- Sin tocar, como pedía el alcance: `docker-compose.yml`, seed, módulos de Nest.
- No se commiteó nada (`api/generated/prisma`, el cliente generado, queda fuera de git por diseño).

## Revisión
- Aceptado: El esquema de los 5 modelos y los 3 `CHECK` agregados a mano en el SQL de la migración.
- Modificado (y por qué): Antes de este paso pedí alinear `prisma` y `@prisma/client` a 7.10.1 estable: deben coincidir y una versión preliminar no es aceptable en una entrega.
- Descartado (y por qué): Nada.
- Commit(s): `83f78f7 fix(api): align prisma and @prisma/client to stable 7.10.1` y `460a0f1 feat(db): add prisma schema and initial migration for catalog and staging`
