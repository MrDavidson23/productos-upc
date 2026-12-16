# 06 · Fix de `source_id` + categories y login (pasos 3 y 4 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-01 (fix), HU-01/HU-02 (paso 3), HU-03 (paso 4)

## Prompt
```
Primero un ajuste del paso 2: producto.source_line_id guarda el número de línea del archivo, pero el plan dice que debe guardar el Id del CSV. Guarda ahí el Id de la fila (columna Id) y renombra la columna a source_id con una migración nueva. Vuelve a correr el seed y confirma que el Id 108 queda con source_id = 108.

Luego implementa los pasos 3 y 4 de ia/planes/02-plan.md:
- Paso 3: módulo categories con GET /categories y GET /categories/:categoryCode/subcategories (404 si la categoría no existe). Crea un PrismaService con @prisma/adapter-pg para que lo usen todos los módulos.
- Paso 4: POST /auth/login con body { username, password } → { accessToken }. bcrypt.compare, JWT HS256 firmado con JWT_SECRET del servidor y expiración JWT_EXPIRES_IN, con sub, username y role en el payload. 401 genérico "Credenciales inválidas" sin revelar si el usuario existe. Ignora cualquier header X-Jwt-Secret.
Fuera de alcance: guards (paso 5), productos, Front.
Al terminar: muéstrame curl para cada endpoint (login válido, usuario inexistente, contraseña incorrecta: los dos últimos deben dar la misma respuesta), crea ia/prompts/06-categorias-login.md, agrega la fila a la bitácora y propón un commit por paso. No hagas commit.
```

## Resultado

### 0) Fix: `producto.source_id` guarda el `Id` del CSV, no el número de línea
`ia/planes/02-plan.md` §1 decía explícitamente que esa columna era "el `Id` del CSV, solo trazabilidad"; en el paso 2 la implementé mal (guardaba `sourceLine`, el número de línea física del archivo, calculado como `index + 2`). Corregido:
- `schema.prisma`: `sourceLineId`/`source_line_id` → `sourceId`/`source_id`.
- Migración nueva (no se tocó la ya aplicada): `prisma/migrations/20261216212219_rename_source_line_id_to_source_id/migration.sql`, escrita a mano con `ALTER TABLE "producto" RENAME COLUMN "source_line_id" TO "source_id"` — un `RENAME` en vez de `DROP`+`ADD` para no perder los 106 valores que ya existían (`prisma migrate dev` avisó de esto y además no corre en modo no interactivo; se generó el SQL a mano siguiendo el mismo criterio que las `CHECK` del paso 1).
- `csv-pipeline.ts`: `CatalogProductInput` ahora lleva también `csvId` (la columna `Id`, parseada a número), separado de `sourceLine` (que se sigue usando solo para el número de línea en `product_staging` y en los mensajes de motivo).
- `seed.ts`: el upsert de `producto` usa `sourceId: product.csvId`, y ahora **también** lo actualiza en la rama `update` del upsert (antes solo se fijaba en `create`, así que un re-seed nunca hubiera corregido el dato viejo).

Corrí `npm run seed` de nuevo y verifiqué:
```sql
SELECT upc_code, upc_description, source_id FROM producto WHERE source_id = 108;
--    upc_code    |    upc_description     | source_id
-- 235116155942 | Yogur Bebible Fresa 1L |       108
```
También confirmé que el Id 50 (duplicado a propósito en el CSV) sigue repartido en dos productos distintos con `source_id = 50` cada uno, sin violar ninguna restricción (no es `UNIQUE`, tal como pedía el plan).

### 1) `PrismaService` (paso 3)
`src/prisma/prisma.service.ts` extiende `PrismaClient`, recibe `ConfigService` y arma el driver adapter (`new PrismaPg({ connectionString: configService.getOrThrow('DATABASE_URL') })`) — así no se repite esta construcción en cada módulo. `src/prisma/prisma.module.ts` lo exporta como `@Global()`: cualquier módulo que se importe en `AppModule` (directa o indirectamente) puede inyectar `PrismaService` sin volver a importar `PrismaModule`.

Esto exigió cablear `ConfigModule.forRoot({ isGlobal: true, envFilePath: ... })` en `AppModule` (no existía todavía): `DATABASE_URL`/`JWT_SECRET`/`JWT_EXPIRES_IN` se leen del `.env` de la raíz del repo, resuelto contra `process.cwd()` (igual que en `seed.ts`/`prisma.config.ts` — se asume que los scripts de npm siempre corren con cwd `api/`).

### 2) `categories` (paso 3)
`GET /categories` devuelve `[{ code, name }]`; `GET /categories/:categoryCode/subcategories` devuelve `[{ code }]` o `404` con un mensaje claro si la categoría no existe. Sin guards todavía (comentario explícito en el controller) — llegan en el paso 5.

### 3) `auth` (paso 4)
`UsersModule`/`UsersService.findByEmail` (nuevo, lo pedía la estructura de `02-plan.md`) + `AuthModule`/`AuthService`/`AuthController`:
- `POST /auth/login` recibe `{ username, password }` (`LoginDto` con `class-validator`, sin `ValidationPipe` activo todavía — eso es del paso 6).
- `AuthService.login` busca por `email` (=`username`), compara con `bcrypt.compare`, y **el mismo** `UnauthorizedException('Credenciales inválidas')` cubre tanto "no existe" como "contraseña incorrecta" — nunca se distingue el motivo.
- El JWT lo firma `@nestjs/jwt` (`JwtModule.registerAsync`) con `secret: JWT_SECRET` y `expiresIn: JWT_EXPIRES_IN`, payload `{ sub, username, role }`.
- En ningún lugar del código se lee el header `X-Jwt-Secret`; lo probé mandándolo con un valor inventado y el login funciona igual (ver curls abajo).

**Detalle de tipos no previsto:** `expiresIn` de `@nestjs/jwt` espera `number | StringValue` (`StringValue` es un tipo de la librería `ms`, no un `string` genérico); `JWT_EXPIRES_IN` sale de `ConfigService` como `string`. Lo casteé a `StringValue` (`import type { StringValue } from 'ms'`) en vez de `as any`, para no perder la forma del tipo.

### Cómo probarlo

```bash
cd api && npm run build && node dist/main.js
```

```bash
# Categorías y subcategorías
curl -i http://localhost:3000/categories
curl -i http://localhost:3000/categories/BEB/subcategories
curl -i http://localhost:3000/categories/ZZZ/subcategories   # 404

# Login válido
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'

# Login válido, con X-Jwt-Secret inventado (debe ignorarse)
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" -H "X-Jwt-Secret: lo-que-sea" \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}'

# Usuario inexistente
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"no-existe@prueba.local","password":"loquesea"}'

# Contraseña incorrecta (usuario sí existe)
curl -i -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"incorrecta"}'
```

**Resultados obtenidos en este turno:**

| Caso | Código | Body |
|---|---|---|
| `GET /categories` | 200 | `[{"code":"BEB","name":"Bebidas"},{"code":"LAC","name":"Lácteos"},{"code":"LIM","name":"Limpieza"},{"code":"PAN","name":"Panadería"},{"code":"SNK","name":"Snacks"}]` |
| `GET /categories/BEB/subcategories` | 200 | `[{"code":"BEB-AGU"},{"code":"BEB-ENE"},{"code":"BEB-GAS"},{"code":"BEB-JUG"}]` |
| `GET /categories/ZZZ/subcategories` | 404 | `{"message":"No existe la categoría \"ZZZ\".","error":"Not Found","statusCode":404}` |
| Login admin válido | 201 | `{"accessToken":"eyJhbGci...`} — payload decodificado: `{"sub":2,"username":"admin@prueba.local","role":"admin","iat":...,"exp":...}`, `exp - iat = 3600` (= `JWT_EXPIRES_IN=1h`) |
| Login manager válido + `X-Jwt-Secret` falso | 201 | Igual de bien — el header no se usa en ningún lado |
| Usuario inexistente | 401 | `{"message":"Credenciales inválidas","error":"Unauthorized","statusCode":401}` |
| Contraseña incorrecta | 401 | **Byte por byte la misma respuesta** que "usuario inexistente" |

### Archivos tocados
- Nuevo: `api/prisma/migrations/20261216212219_rename_source_line_id_to_source_id/migration.sql`, `api/src/prisma/{prisma.service,prisma.module}.ts`, `api/src/categories/{categories.service,categories.controller,categories.module}.ts`, `api/src/users/{users.service,users.module}.ts`, `api/src/auth/{auth.service,auth.controller,auth.module}.ts`, `api/src/auth/dto/login.dto.ts`.
- Modificado: `api/prisma/schema.prisma` (rename de campo), `api/src/seed/csv-pipeline.ts` y `api/src/seed/seed.ts` (fix de `source_id`), `api/src/app.module.ts` (wiring de `ConfigModule`, `PrismaModule`, `CategoriesModule`, `UsersModule`, `AuthModule` — un solo archivo, cubre tanto el paso 3 como el 4; ver nota de commits).
- Sin tocar, como pedía el alcance: guards, productos, Front.

## Revisión
- Aceptado: _pendiente: completar por el desarrollador_
- Modificado (y por qué): _pendiente: completar por el desarrollador_
- Descartado (y por qué): _pendiente: completar por el desarrollador_
- Commit(s): propuestos, no ejecutados (3, no 2: el fix de `source_id` queda aparte porque corrige el paso 2 ya commiteado):
  1. `fix(seed): store csv Id column as producto.source_id instead of file line number`
  2. `feat(categories): add read-only categories and subcategories endpoints`
  3. `feat(auth): add POST /auth/login with JWT HS256 and generic 401`

  Nota: `api/src/app.module.ts` quedó editado en un solo paso (cablea Prisma/Categories y Users/Auth a la vez); si querés el historial perfectamente separado por paso, se puede dividir con `git add -p api/src/app.module.ts` antes de los commits 2 y 3. Si no, con incluirlo entero en el commit 3 alcanza.
