# 07 · Guards de JWT/roles + manejo global de errores (pasos 5 y 6 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-03/HU-04 (paso 5), transversal (paso 6)

## Prompt
```
Implementa los pasos 5 y 6 de ia/planes/02-plan.md.

Paso 5: JwtAuthGuard (verifica Authorization: Bearer con JWT_SECRET del servidor; 401 si falta, es inválido o expiró) + RolesGuard con decorador @Roles + decorador @CurrentUser. Protege los endpoints de categories (admin y manager).
Paso 6: ValidationPipe global (whitelist: true, 400 indicando el campo que falta), filtro global de excepciones (500 con mensaje genérico + traceId en la respuesta; el detalle y el traceId van solo al log) y CORS restringido a http://localhost:3001.

Dos mejoras en auth: si el usuario no existe, haz igual un bcrypt.compare contra un hash fijo para que el tiempo de respuesta no revele si el correo existe. En categories, normaliza categoryCode a mayúsculas.

Fuera de alcance: productos y Front.
Al terminar, muéstrame curl para: categories sin token (401), con token inválido (401), con token de manager (200), login con body vacío (400 con el campo), y un error forzado que demuestre el 500 con traceId. Crea ia/prompts/07-guards-errores.md, agrega la fila a la bitácora y propón un commit por paso. No hagas commit.
```

## Resultado

### Paso 5 — `JwtAuthGuard` + `RolesGuard` + `@Roles` + `@CurrentUser`
- `src/auth/jwt-payload.interface.ts`: `JwtPayload` ahora vive separado de `auth.service.ts` para que guards/decoradores lo importen sin acoplarse al servicio.
- `src/auth/types/express-request.d.ts`: amplía `Express.Request` con `user?: JwtPayload`. Por estar dentro de `src/`, `tsconfig.build.json` la incluye automáticamente — **no** hace falta importarla desde ningún archivo (lo intenté primero con `import '../types/express-request'` en los guards y rompía en runtime: un `import` de solo efectos secundarios de un `.d.ts` se compila a un `require(...)` real, y ese archivo no emite ningún `.js`. Se quitaron esos imports).
- `src/auth/decorators/roles.decorator.ts` (`@Roles(...role)` → metadata) y `src/auth/decorators/current-user.decorator.ts` (`@CurrentUser()` → `request.user`).
- `src/auth/guards/jwt-auth.guard.ts`: exige `Authorization: Bearer <token>`; sin header, con otro esquema, con token inválido o expirado → `401` (mensajes distintos entre sí, pero esto es interno/depuración, no es el caso de "no revelar" de HU-03, que aplica solo al login).
- `src/auth/guards/roles.guard.ts`: lee `@Roles(...)` con `Reflector`; sin el decorador, solo exige estar autenticado; si hay roles y el del token no está en la lista, `403`.
- `CategoriesController`: `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('admin', 'manager')` a nivel de controller (cubre los dos endpoints).
- Para que `CategoriesModule` pueda instanciar `JwtAuthGuard` (que necesita `JwtService`), `AuthModule` ahora reexporta `JwtModule` (`exports: [JwtModule]`) y `CategoriesModule` importa `AuthModule`.

### Paso 6 — `ValidationPipe`, filtro global, CORS (`src/main.ts`)
- `app.useGlobalPipes(new ValidationPipe({ whitelist: true }))`: los mensajes de `class-validator` (p. ej. `"username should not be empty"`) ya indican el campo sin configuración extra.
- `src/common/filters/http-exception.filter.ts` (`@Catch()`, sin argumentos = atrapa todo): si la excepción ya es una `HttpException` (401/403/404/400 de `ValidationPipe`, etc.) la deja pasar tal cual — ya es clara por sí misma. Si es cualquier otra cosa (un error que no se anticipó), genera un `traceId` (`randomUUID()`), loguea el detalle completo (`exception.stack`) etiquetado con ese `traceId`, y responde `500` con un mensaje genérico + el mismo `traceId` (nunca el stack).
- `app.enableCors({ origin: 'http://localhost:3001' })`.

### Las dos mejoras pedidas
- **Mitigación de timing en login** (`auth.service.ts`): antes, si el usuario no existía, la función devolvía `null` sin llamar a `bcrypt.compare` — eso es mucho más rápido que cuando sí hay un hash real que comparar (bcrypt es deliberadamente lento), así que el tiempo de respuesta por sí solo ya delataba si un correo existía. Ahora siempre se llama `bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH)` — con un hash fijo (de una contraseña inventada, no es ninguna credencial real) cuando el usuario no existe. Medido empíricamente: ambos casos tardan ~70-80ms, prácticamente lo mismo (ver tabla de abajo).
- **Normalización de `categoryCode`** (`categories.service.ts`): `findSubcategories` ahora hace `trim().toUpperCase()` sobre el parámetro antes de buscar — mismo criterio del seed (`01-analisis.md` §3.2) — así `/categories/beb/subcategories` encuentra lo mismo que `/categories/BEB/subcategories`.

### Cómo probarlo

```bash
cd api && npm run build && node dist/main.js
```

**1) `GET /categories` sin token:**
```bash
curl -i http://localhost:3000/categories
```
```
HTTP/1.1 401 Unauthorized
{"message":"Token no provisto.","error":"Unauthorized","statusCode":401}
```

**2) Con token inválido:**
```bash
curl -i http://localhost:3000/categories -H "Authorization: Bearer token-basura"
```
```
HTTP/1.1 401 Unauthorized
{"message":"Token inválido o expirado.","error":"Unauthorized","statusCode":401}
```

**3) Con token de manager (200):**
```bash
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' | jq -r .accessToken)
curl -i http://localhost:3000/categories -H "Authorization: Bearer $TOKEN"
```
```
HTTP/1.1 200 OK
[{"code":"BEB","name":"Bebidas"},{"code":"LAC","name":"Lácteos"},{"code":"LIM","name":"Limpieza"},{"code":"PAN","name":"Panadería"},{"code":"SNK","name":"Snacks"}]
```
(también probé `GET /categories/beb/subcategories` con ese mismo token: `200` con `[{"code":"BEB-AGU"},{"code":"BEB-ENE"},{"code":"BEB-GAS"},{"code":"BEB-JUG"}]` — confirma la normalización)

**4) Login con body vacío (400 con el campo):**
```bash
curl -i -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{}'
```
```
HTTP/1.1 400 Bad Request
{"message":["username should not be empty","username must be a string","password should not be empty","password must be a string"],"error":"Bad Request","statusCode":400}
```

**5) Error forzado que demuestra el 500 + `traceId`:** en vez de un endpoint de prueba falso, usé una falla real: detuve el contenedor de la base (`docker compose stop db`) con un token válido ya emitido, y llamé a `GET /categories` (la verificación del JWT no depende de la base, así que el guard deja pasar; la falla ocurre adentro, en el `findMany` de Prisma):
```bash
docker compose stop db
curl -i http://localhost:3000/categories -H "Authorization: Bearer $TOKEN"
```
```
HTTP/1.1 500 Internal Server Error
{"statusCode":500,"message":"Ocurrió un error inesperado. Si persiste, contactá a soporte con este traceId.","traceId":"27ddc3bf-8404-43ae-973b-d8a7eb362a0d"}
```
Y en el log del proceso (no en la respuesta):
```
[ERROR] [UnhandledException] traceId=27ddc3bf-8404-43ae-973b-d8a7eb362a0d PrismaClientKnownRequestError:
Invalid `this.prisma.categoria.findMany()` invocation in .../categories.service.js:21:38
...
```
Reinicié la base (`docker compose start db`) y repetí la misma petición: volvió a dar `200` con el catálogo completo, confirmando que no quedó nada roto.

### Archivos tocados
- Nuevo: `api/src/auth/jwt-payload.interface.ts`, `api/src/auth/types/express-request.d.ts`, `api/src/auth/decorators/{roles,current-user}.decorator.ts`, `api/src/auth/guards/{jwt-auth,roles}.guard.ts`, `api/src/common/filters/http-exception.filter.ts`.
- Modificado: `api/src/auth/auth.module.ts` (exporta `JwtModule`), `api/src/auth/auth.service.ts` (mitigación de timing), `api/src/categories/categories.controller.ts` (guards + `@Roles`), `api/src/categories/categories.module.ts` (importa `AuthModule`), `api/src/categories/categories.service.ts` (normaliza `categoryCode`), `api/src/main.ts` (`ValidationPipe`, filtro global, CORS).
- Sin tocar, como pedía el alcance: productos, Front.

## Revisión
- Aceptado: Guards, `ValidationPipe`, filtro de 500 con `traceId` y CORS. Probado con curl: sin token, token inválido, token firmado con otro secreto (401), manager (200), body vacío (400), JSON mal formado (400), CORS y tiempos del login.
- Modificado (y por qué): Las 2 mejoras las pedí yo: hash falso para que el tiempo del login no revele si el correo existe, y `categoryCode` en mayúsculas.
- Descartado (y por qué): Nada. Agrupé los 4 commits propuestos en 3 porque el hash falso y los guards estaban en el mismo archivo.
- Commit(s): `6aedca7 feat(auth): add JWT and role guards, protect categories, harden login timing`, `0cc99a0 fix(categories): normalize categoryCode to uppercase before lookup` y `3008e3d feat(api): add global exception filter, validation pipe and CORS config`
