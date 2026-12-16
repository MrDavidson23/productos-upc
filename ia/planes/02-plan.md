# 02 · Plan de implementación

**Modo:** Plan (solo lectura, sin código) · **Herramienta:** Claude Code (Sonnet 5)
**Base:** [`01-analisis.md`](01-analisis.md) (revisado y decidido por el desarrollador) y `/CLAUDE.md`.

**ORM elegido:** Prisma. Migraciones reproducibles con `prisma migrate dev` (cumple el DoD de HU-01: "modelo creado... de forma reproducible"), tipos generados automáticamente, y más simple de explicar en vivo en la defensa que TypeORM con decoradores de entidad. `CLAUDE.md` deja la elección libre entre Prisma y TypeORM.

---

## 1. Esquema de base de datos

**`categoria`**
| Columna | Tipo | Constraint |
|---|---|---|
| `id` | `SERIAL` | PK |
| `code` | `VARCHAR(20)` | `NOT NULL UNIQUE` |
| `name` | `VARCHAR(100)` | `NOT NULL` — diccionario fijo en el seed (`BEB`→Bebidas, `LAC`→Lácteos, `SNK`→Snacks, `PAN`→Panadería, `LIM`→Limpieza; supuesto de `00-hallazgos-revision-inicial.md`), porque el CSV no trae un nombre legible |

**`subcategoria`**
| Columna | Tipo | Constraint |
|---|---|---|
| `id` | `SERIAL` | PK |
| `code` | `VARCHAR(20)` | `NOT NULL UNIQUE` — único **global** (decisión del desarrollador, `01-analisis.md` §4.1) |
| `categoria_id` | `INT` | `NOT NULL REFERENCES categoria(id)`, índice explícito (Postgres no indexa FKs automáticamente) |

Sin columna `name`: el modelo conceptual (§5 del PDF) no le da nombre a SubCategoría, solo `code` y la FK a Categoría.

**`producto`**
| Columna | Tipo | Constraint |
|---|---|---|
| `id` | `SERIAL` | PK |
| `upc_code` | `CHAR(12)` | `NOT NULL UNIQUE`, `CHECK (upc_code ~ '^\d{12}$')` |
| `upc_description` | `VARCHAR(255)` | `NOT NULL` |
| `subcategoria_id` | `INT` | `NOT NULL REFERENCES subcategoria(id)`, índice explícito — la categoría se obtiene por `JOIN` vía `subcategoria.categoria_id` (3FN; cumple HU-01 criterio 1 sin duplicar el dato) |
| `source_line_id` | `INT` | `NULL` — guarda el `Id` del CSV solo como referencia de trazabilidad, **no** es `UNIQUE`/PK (el archivo repite el `Id` 50 para dos productos distintos sin que sea un error de negocio; ver `01-analisis.md` §3.3) |
| `date_added` | `TIMESTAMPTZ` | `NOT NULL` |
| `added_by` | `VARCHAR(100)` | `NOT NULL` |
| `updated_date` | `TIMESTAMPTZ` | `NOT NULL` |
| `modified_by` | `VARCHAR(100)` | `NOT NULL` |

**`product_staging`** (100% de las filas crudas del CSV; diseño de `01-analisis.md` §3.1, idempotente)
| Columna | Tipo | Constraint |
|---|---|---|
| `id` | `SERIAL` | PK |
| `source_line` | `INT` | `NOT NULL UNIQUE` — clave de upsert: cada línea del CSV tiene como máximo una fila de staging |
| `raw_content` | `JSONB` | `NOT NULL` — los 9 campos crudos tal como llegaron |
| `status` | `VARCHAR(20)` | `NOT NULL CHECK (status IN ('OK','DUPLICADO_EXACTO','UPC_CONFLICTO','ERROR_FORMATO','ERROR_VALIDACION'))` |
| `reason` | `TEXT` | `NULL` |
| `last_processed_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

**`usuario`** (HU-03)
| Columna | Tipo | Constraint |
|---|---|---|
| `id` | `SERIAL` | PK |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` — bcrypt, nunca texto plano |
| `role` | `VARCHAR(20)` | `NOT NULL CHECK (role IN ('admin','manager'))` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT now()` |

El seed hace **upsert** (por `email`) de `admin@prueba.local` y `manager@prueba.local` con hash bcrypt de `Admin123!`/`Manager123!` — así volver a correrlo no falla contra el `UNIQUE` ni duplica usuarios.

**Formato de fechas:** toda fecha que la API devuelve o acepta usa exactamente `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos. Se centraliza en un helper `api/src/common/utils/iso-date.util.ts`:
- `toIsoSeconds(date: Date): string` — formatea sin milisegundos (usa `date.toISOString().replace(/\.\d{3}Z$/, 'Z')` o formateo manual).
- `ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/` — valida cualquier fecha de entrada.

Se usa en el mapeo de respuesta de `products.service.ts` (`dateAdded`/`updatedDate`) y en el seed, que ya debe parsear el CSV con ese mismo formato (`01-analisis.md`).

---

## 2. Endpoints finales

| Método | Ruta | Auth | Rol | Códigos | Diferencia con la especificación y por qué |
|---|---|---|---|---|---|
| `POST` | `/auth/login` | No | — | 200, 401 | PDF: `GET` con querystring + header `X-Jwt-Secret`. Aquí: `POST` con body `{ "username": "...", "password": "..." }` (`username` = correo; se conserva el nombre de campo del PDF aunque el valor sea un email), respuesta `{ "accessToken": "..." }`, sin `X-Jwt-Secret` (secreto solo en el servidor), token con expiración (`JWT_EXPIRES_IN`), 401 genérico sin distinguir el motivo (`01-analisis.md` #1, #2, #3, #5) |
| `GET` | `/products` | Sí (`Authorization: Bearer`) | admin, manager | 200, 401 | Igual que la especificación |
| `GET` | `/products/:id` | Sí | admin, manager | 200, 404, 401 | Igual que la especificación |
| `POST` | `/products` | Sí | admin | 201, 400, 409, 401, 403 | PDF: token en el body (campo `token`); auditoría enviada por el Front. Aquí: token solo en el header; la API calcula la auditoría a partir del usuario del token y la hora del servidor, ignora esos campos si llegan en el body; se agrega 409 explícito en UPC duplicado (el PDF no define el código, solo dice "no se guarda") (`01-analisis.md` #6, #11) |
| `PUT` | `/products/:id` | Sí | admin | 200, 400, 404, 409, 401, 403 | PDF ofrecía `PUT`/`PATCH` de forma ambigua para la misma ruta; se deja solo `PUT` (reemplazo completo) para no mantener dos semánticas distintas sobre el mismo recurso |
| `DELETE` | `/products/:id` | Sí | admin | 204, 404, 401, 403 | PDF: `GET /products/:id/delete`. Aquí: verbo `DELETE` real — un `GET` no puede tener efectos secundarios (`01-analisis.md` #6) |
| `GET` | `/categories` | Sí | admin, manager | 200, 401 | Igual que la especificación |
| `GET` | `/categories/:categoryCode/subcategories` | Sí | admin, manager | 200, 404, 401 | Igual que la especificación |
| `POST` | `/load` | — | — | — | **No se implementa.** PDF lo ofrece como opción pública sin token; `CLAUDE.md` exige CLI (`npm run seed`), nunca endpoint público (`01-analisis.md` #10) |
| `GET` | `/health` (HU-E2, extra) | No | — | 200 | No está en la especificación; se agrega solo si alcanza el tiempo, para el healthcheck de `docker-compose` |

Transversal a todos los endpoints protegidos: CORS restringido a `http://localhost:3001`; filtro global de excepciones (500 → mensaje genérico + `traceId`, detalle técnico solo al log); `ValidationPipe` global (400 con el campo que falta); en cualquier respuesta `401` el Front borra el token y redirige a `/login`.

### Contrato de `producto` en la API

El body de `POST`/`PUT` y la respuesta usan los nombres de campo del PDF en camelCase.

Body de `POST`/`PUT /products`:
```json
{
  "upcCode": "795106933306",
  "upcDescription": "Bebida Energizante Sin Azúcar 473ml Pack 6",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-ENE"
}
```

Respuesta (de `POST`, `PUT`, y de cada elemento de `GET /products` / `GET /products/:id`):
```json
{
  "id": 1,
  "upcCode": "795106933306",
  "upcDescription": "Bebida Energizante Sin Azúcar 473ml Pack 6",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-ENE",
  "dateAdded": "2025-11-26T17:03:38Z",
  "addedBy": "admin@prueba.local",
  "updatedDate": "2025-11-30T17:03:38Z",
  "modifiedBy": "admin@prueba.local"
}
```

`categoryCode` y `subCategoryCode` de la respuesta se arman en `products.service.ts` con un `JOIN`: `producto.subcategoria_id` → `subcategoria.code` y `subcategoria.categoria_id` → `categoria.code`. La base de datos no guarda `categoryCode` directamente en `producto` (ver sección 1: normalizado vía `subcategoria`).

---

## 3. Estructura de módulos — `api/` (NestJS)

```
api/src/
  main.ts                      # bootstrap, CORS, ValidationPipe, filtro global
  app.module.ts
  auth/
    auth.module.ts
    auth.controller.ts         # POST /auth/login
    auth.service.ts            # bcrypt.compare + firma JWT (HS256, JWT_SECRET, JWT_EXPIRES_IN)
    dto/login.dto.ts           # { username, password }
    guards/jwt-auth.guard.ts
    guards/roles.guard.ts
    decorators/roles.decorator.ts
    decorators/current-user.decorator.ts
  users/
    users.module.ts
    users.service.ts           # lookup por email (= username) para auth y upsert del seed
  categories/
    categories.module.ts
    categories.controller.ts   # GET /categories, GET /categories/:code/subcategories
    categories.service.ts
  products/
    products.module.ts
    products.controller.ts
    products.service.ts        # valida UPC único, subcategoría∈categoría, calcula auditoría, mapea categoryCode/subCategoryCode
    dto/create-product.dto.ts
    dto/update-product.dto.ts
  common/
    filters/http-exception.filter.ts   # 500 genérico + traceId; log con el detalle
    utils/iso-date.util.ts             # toIsoSeconds(), ISO_DATE_REGEX — fechas sin milisegundos
  health/                       # HU-E2
    health.controller.ts
    health.module.ts
  seed/
    seed.ts                     # entrypoint de `npm run seed`
    csv-pipeline.ts              # parseo (csv-parse), normalización, validación, staging
    validators.ts                # trim/upper, dígito verificador UPC-A, fechas ISO (ISO_DATE_REGEX)
prisma/
  schema.prisma
  migrations/
```

---

## 4. Estructura de páginas/componentes — `web/` (Next.js, App Router)

```
web/app/
  layout.tsx
  login/page.tsx                 # HU-03
  products/
    page.tsx                     # listado (HU-02 criterio 1 / HU-04)
    [id]/page.tsx                 # detalle (HU-02 criterio 2 / HU-04)
    new/page.tsx                  # alta (solo admin)
    [id]/edit/page.tsx             # edición (solo admin)
web/lib/
  api-client.ts                  # fetch wrapper: agrega Authorization: Bearer <token>; si la respuesta es 401, borra el token y redirige a /login
  auth.ts                        # login(), logout() (borra token y redirige a /login — HU-03 criterio 6), token en localStorage (riesgo aceptado, `01-analisis.md` #16), rol decodificado del JWT
web/components/
  Navbar.tsx                      # botón de logout; oculta crear/editar/eliminar si el rol es manager (HU-04)
  ProductsTable.tsx
  ProductForm.tsx                 # crear/editar; select Categoría→SubCategoría dependiente (HU-02 criterio 6 y HU-E3)
  ConfirmDialog.tsx                # confirmación de borrado (HU-02 criterio 8)
  RouteGuard.tsx                   # redirige a /login si no hay token
```

---

## 5. Secuencia de pasos, commits y tiempos

Orden de prioridad: HU-01 → HU-03 → HU-02 → HU-04 → HU-E3 → HU-E2 → HU-E1. Tiempos en minutos de trabajo efectivo, acumulado desde que se empieza a programar — comparar el acumulado contra el tiempo real que queda hasta las 10:00 p. m. y cortar en HU-04 si hace falta (los extras son opcionales).

| # | Paso | Commit (Conventional Commits) | Min | Acum. |
|---|---|---|---|---|
| 0 | Scaffold `nest new api`, `next new web` (App Router, TS); instalar `prisma`, `@nestjs/jwt`, `bcrypt`, `class-validator`, `csv-parse` | `chore(repo): scaffold NestJS api and Next.js web projects` | 20 | 0:20 |
| **HU-01** | | | | |
| 1 | `schema.prisma` + migración inicial: `categoria`, `subcategoria`, `producto`, `product_staging`, `usuario` | `feat(db): add prisma schema and initial migration for catalog and staging` | 25 | 0:45 |
| 2 | `npm run seed`: parseo real del CSV, normalización, pipeline de validación, upsert idempotente a staging y catálogo, **upsert de `admin`/`manager`** (bcrypt), resumen final | `feat(seed): implement idempotent CSV load into staging and catalog` | 50 | 1:35 |
| 3 | Módulo `categories` (sin guard todavía — se protege en el paso 5) | `feat(categories): add read-only categories and subcategories endpoints` | 20 | 1:55 |
| **HU-03** | | | | |
| 4 | `POST /auth/login` con body `{username, password}` → `{accessToken}`: bcrypt + JWT HS256 (`JWT_SECRET`, `JWT_EXPIRES_IN`), 401 genérico | `feat(auth): add POST /auth/login with JWT HS256 and generic 401` | 35 | 2:30 |
| 5 | `JwtAuthGuard` + `RolesGuard` + decoradores; proteger `categories` (cierra el paso 3) | `feat(auth): add JWT guard and role guard, protect categories endpoints` | 20 | 2:50 |
| 6 | Filtro global de excepciones (500 genérico + `traceId`), `ValidationPipe` global, CORS a `localhost:3001` | `feat(api): add global exception filter, validation pipe and CORS config` | 25 | 3:15 |
| **HU-02** | | | | |
| 7 | `GET /products`, `GET /products/:id` con guards; helper `iso-date.util.ts` usado en la serialización de `dateAdded`/`updatedDate` | `feat(products): add GET endpoints for listing and detail` | 30 | 3:45 |
| 8 | `POST /products`: DTO camelCase (`upcCode`/`upcDescription`/`categoryCode`/`subCategoryCode`), UPC único (409), subcategoría∈categoría, auditoría calculada por el servidor, respuesta con `categoryCode`/`subCategoryCode` mapeados vía `JOIN` | `feat(products): add POST /products with validation and server-computed audit` | 45 | 4:30 |
| 9 | `PUT /products/:id`: mismas validaciones y contrato, 404 | `feat(products): add PUT /products/:id with validation` | 30 | 5:00 |
| 10 | `DELETE /products/:id` | `feat(products): add DELETE /products/:id` | 15 | 5:15 |
| 11 | Front: `api-client` (interceptor de 401 → borra token y redirige a `/login`) + `auth.ts` (login/**logout**) + página de login | `feat(web): add login/logout and API client with bearer auth and 401 interceptor` | 45 | 6:00 |
| 12 | Front: listado y detalle de productos | `feat(web): add products listing and detail pages` | 40 | 6:40 |
| 13 | Front: formulario crear/editar (select Categoría→SubCategoría dependiente, validación de campos obligatorios, pre-chequeo de UPC contra el listado como mejora de UX) | `feat(web): add product create/edit form with client-side validation` | 50 | 7:30 |
| 14 | Front: eliminar con confirmación | `feat(web): add product delete with confirmation` | 20 | 7:50 |
| **HU-04** | | | | |
| 15 | Front: botón de logout en `Navbar`; ocultar crear/editar/eliminar para `manager` (la API ya devuelve 403 desde los pasos 8–10) | `feat(web): add logout button and hide write actions for manager role` | 20 | 8:10 |
| **— checkpoint: alcance obligatorio (HU-01 a HU-04) completo en ~8h10 —** | | | | |
| **HU-E3** (extra) | | | | |
| 16 | Verificar/ajustar que cambiar la Categoría limpie la SubCategoría ya seleccionada (si no quedó cubierto por el paso 13) | `feat(web): clear subcategory selection when category changes` | 10 | 8:20 |
| **HU-E2** (extra) | | | | |
| 17 | `GET /health` (estado de la API y de la conexión a la BD) **+** agregar el servicio `api` a `docker-compose.yml` con `healthcheck` sobre `/health` (sin tocar el servicio `db`) | `feat(health): add GET /health endpoint and wire it into docker-compose` | 35 | 8:55 |
| **HU-E1** (extra) | | | | |
| 18 | Tests Jest: campos obligatorios, UPC único, login, permisos por rol | `test(api): add unit tests for product validation, UPC uniqueness and auth` | 45 | 9:40 |
| **Cierre** | | | | |
| 19 | README (levantar BD/API/Front, `npm run seed`, variables de entorno, credenciales y ejemplo de login, Supuestos y decisiones) | `docs: complete README with setup instructions and assumptions` | 20 | 10:00 |

---

## Cambios pedidos por el desarrollador

1. **Fechas**: la API debe devolver y aceptar exactamente `YYYY-MM-DDTHH:mm:ssZ` (sin milisegundos), con un helper (`iso-date.util.ts`) usado al serializar productos.
2. **Login**: `POST /auth/login` con body `{ username, password }` (`username` = correo, se conserva el nombre de campo del PDF). Respuesta `{ accessToken }`.
3. **Contrato de productos** en camelCase con los nombres del PDF: el body de `POST`/`PUT` usa `upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`; la respuesta incluye además `id`, `categoryCode`, `subCategoryCode`, `dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`.
4. **HU-E2**: agregar, en el paso del `/health`, el servicio de la API en `docker-compose.yml` con `healthcheck` sobre `/health` (sin modificar el servicio `db`).
5. **Front**: agregar logout (HU-03 criterio 6) y que cualquier `401` borre el token y redirija a `/login`.
6. **Seed**: hace upsert de los usuarios `admin` y `manager` para seguir siendo idempotente.
