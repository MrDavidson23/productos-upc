# 08 · Módulo `products` (pasos 7 a 10 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-02, HU-04

## Prompt
```
Implementa los pasos 7 a 10 de ia/planes/02-plan.md: módulo products.

- GET /products y GET /products/:id (admin y manager). GET /:id con id no numérico → 400; inexistente → 404.
- POST /products y PUT /products/:id (solo admin): body { upcCode, upcDescription, categoryCode, subCategoryCode } validado con DTO (400 indicando el campo; upcCode de 12 dígitos con dígito verificador UPC-A válido, reutilizando validators.ts del seed). Normaliza los códigos a mayúsculas. La subcategoría debe existir y pertenecer a la categoría (400). UPC duplicado → 409, también en PUT si choca con otro producto. Auditoría (dateAdded, addedBy, updatedDate, modifiedBy) calculada desde @CurrentUser y la hora del servidor; si llegan en el body se descartan.
- DELETE /products/:id (solo admin) → 204; inexistente → 404.
- Respuesta con el contrato del plan (camelCase, categoryCode y subCategoryCode, fechas con toIsoSeconds sin milisegundos).
- Manager en POST/PUT/DELETE → 403.

Ajustes de pasada: fija algorithms: ['HS256'] al verificar el token y pasa a español neutro (sin voseo) los mensajes propios y los de validación de los DTO.

Al terminar, muéstrame curl para cada caso (incluidos 400, 403, 404, 409 y un POST que mande dateAdded/addedBy falsos y demuestre que se ignoran). Crea ia/prompts/08-productos.md, agrega la fila a la bitácora y propón un commit por endpoint. No hagas commit.
```

## Resultado

### Ajustes de pasada (antes de productos)
- `jwt-auth.guard.ts`: `verifyAsync` ahora fija `algorithms: ['HS256']`. Sin esto, `jsonwebtoken` acepta cualquier algoritmo que el propio token declare en su header — fijarlo evita que un token manipulado (p. ej. firmado con un algoritmo distinto, o el clásico ataque `alg: none`) se cuele.
- `roles.guard.ts`: `"No tenés permisos para esta acción"` → `"No tiene permisos para realizar esta acción."` (neutro, sin voseo). Fue el único mensaje propio en voseo en todo `src/` (grep por `tenés|podés|sos |querés` no encontró más).
- `login.dto.ts`: mensajes explícitos en español (`class-validator` normalmente responde en inglés — `"username should not be empty"` — si no se le da un `message`).

### Módulo `products`
- `src/products/validators/is-valid-upc.decorator.ts`: decorador `@IsValidUpc()` para `class-validator` que reutiliza **las mismas funciones** de `src/seed/validators.ts` (`isUpcFormatValid`, `isUpcCheckDigitValid`) — ni se reescribió ni se duplicó la regla del dígito verificador UPC-A.
- `dto/create-product.dto.ts` / `dto/update-product.dto.ts` (`UpdateProductDto extends CreateProductDto`, mismo contrato porque el plan ya eligió `PUT` como reemplazo completo, no `PATCH`): **no declaran** `dateAdded`/`addedBy`/`updatedDate`/`modifiedBy` — el `ValidationPipe` global (`whitelist: true`, ya activo desde el paso 6) los descarta solos si llegan en el body, sin código extra.
- `products.service.ts`: `categoryCode`/`subCategoryCode` se normalizan con `normalizeCode` (trim + mayúsculas, de `seed/validators.ts`) antes de buscar — igual que en `categories.service.ts`. `upcCode` **no** se recorta: a diferencia del CSV heredado, acá es una API nueva y se exige el valor ya limpio (lo rechaza `@IsValidUpc()` si trae espacios). `assertSubcategoryBelongsToCategory` valida en este orden: ¿existe `categoryCode`? ¿existe `subCategoryCode`? ¿la subcategoría pertenece a esa categoría? — las tres son `400` (son errores del body, no de un recurso de la URL). El conflicto de `upcCode` es `409` en `create` (ya existe) y en `update` (le pertenece a un `id` distinto); si el producto conserva su propio `upcCode` al editar, no es conflicto consigo mismo.
- Auditoría: `create` pone `dateAdded`/`updatedDate` en `new Date()` y `addedBy`/`modifiedBy` en `currentUser.username` (el correo del JWT); `update` **no toca** `dateAdded`/`addedBy` (quedan de la creación original), solo refresca `updatedDate`/`modifiedBy`.
- Respuesta (`toResponse`): mapea camelCase con `categoryCode`/`subCategoryCode` armados vía `include: { subcategoria: { include: { categoria: true } } }`, y fechas con `toIsoSeconds` (sin milisegundos) — el contrato exacto de `ia/planes/02-plan.md` §2.
- `GET /products/:id`, `PUT /products/:id`, `DELETE /products/:id`: `id` se valida con un `ParseIntPipe` compartido (`exceptionFactory` propio, para que el mensaje de "no es un número" también quede en español) en vez de código manual.
- `ProductsController`: `@UseGuards(JwtAuthGuard, RolesGuard)` a nivel de controller; `@Roles('admin', 'manager')` en los `GET`, `@Roles('admin')` en `POST`/`PUT`/`DELETE`. `DELETE` usa `@HttpCode(HttpStatus.NO_CONTENT)` (Nest por defecto responde `200` en `DELETE`).
- `ProductsModule` importa `AuthModule` (igual que `CategoriesModule`) para que `JwtAuthGuard` tenga acceso a `JwtService`.

**Detalle de compilación no previsto:** `@CurrentUser() user: JwtPayload` en un parámetro de método decorado rompía con `TS1272` (`isolatedModules` + `emitDecoratorMetadata` exigen `import type` para un tipo usado solo en una firma decorada). Se corrigió importando `JwtPayload` con `import type` en `products.controller.ts`.

### Cómo probarlo

```bash
cd api && npm run build && node dist/main.js
```

```bash
ADMIN=$(curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' | jq -r .accessToken)
MANAGER=$(curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' | jq -r .accessToken)
```

| # | Caso | Código | Respuesta |
|---|---|---|---|
| 1 | `GET /products` (admin) | 200 | listado completo, contrato camelCase |
| 2 | `GET /products/1` (manager) | 404 | `No existe un producto con id 1.` |
| 3 | `GET /products/abc` | 400 | `id debe ser un número.` |
| 4 | `GET /products/999999` | 404 | `No existe un producto con id 999999.` |
| 5 | `POST /products` (manager) | 403 | `No tiene permisos para realizar esta acción.` |
| 6 | `POST /products` body `{}` | 400 | los 4 campos obligatorios, uno por mensaje |
| 7 | `POST` con UPC de 11 dígitos | 400 | `upcCode debe tener 12 dígitos numéricos con un dígito verificador UPC-A válido.` |
| 8 | `POST` con UPC de 12 dígitos y dígito verificador inválido (`600133890832`, el mismo que falla en `01-analisis.md`) | 400 | mismo mensaje que el caso 7 |
| 9 | `POST` con `categoryCode` inexistente | 400 | `categoryCode "ZZZ" no existe.` |
| 10 | `POST` con `subCategoryCode` que no pertenece a `categoryCode` | 400 | `subCategoryCode "LAC-LEC" no pertenece a categoryCode "BEB".` |
| 11 | `POST` con `upcCode` ya existente | 409 | `Ya existe un producto con upcCode "795106933306".` |
| 12 | `POST` válido, con `dateAdded`/`addedBy`/`updatedDate`/`modifiedBy` falsos en el body, y códigos en minúscula | 201 | `dateAdded`/`updatedDate` = hora real del servidor (no `1999-01-01`), `addedBy`/`modifiedBy` = `admin@prueba.local` (no el email falso), `categoryCode`/`subCategoryCode` normalizados a mayúsculas |
| 13 | `PUT /products/:id` (reemplazo completo, admin) | 200 | `updatedDate`/`modifiedBy` cambian; `dateAdded`/`addedBy` quedan igual que al crear |
| 14 | `PUT` con el `upcCode` de **otro** producto existente | 409 | `Ya existe otro producto con upcCode "795106933306".` |
| 15 | `DELETE /products/:id` (manager) | 403 | `No tiene permisos para realizar esta acción.` |
| 16 | `DELETE /products/:id` (admin) | 204 | sin body |
| 17 | `GET` ese mismo `id` después de borrarlo | 404 | `No existe un producto con id ...` |
| 18 | `DELETE /products/999999` | 404 | `No existe un producto con id 999999.` |

Después de las pruebas verifiqué `SELECT count(*) FROM producto;` → `106`, igual que antes: el producto de prueba quedó borrado, no se filtró nada a la base real.

### Archivos tocados
- Nuevo: `api/src/products/{products.controller,products.service,products.module}.ts`, `api/src/products/dto/{create-product,update-product}.dto.ts`, `api/src/products/validators/is-valid-upc.decorator.ts`.
- Modificado: `api/src/app.module.ts` (importa `ProductsModule`), `api/src/auth/dto/login.dto.ts` (mensajes en español), `api/src/auth/guards/jwt-auth.guard.ts` (`algorithms: ['HS256']`), `api/src/auth/guards/roles.guard.ts` (mensaje sin voseo).
- Sin tocar, como pedía el alcance: Front.

## Revisión
- Aceptado: _pendiente: completar por el desarrollador_
- Modificado (y por qué): _pendiente: completar por el desarrollador_
- Descartado (y por qué): _pendiente: completar por el desarrollador_
- Commit(s): propuestos, no ejecutados (uno por endpoint/ajuste, como se pidió):
  1. `fix(auth): pin jwt verification to HS256 and use neutral spanish messages`
  2. `feat(products): add GET endpoints for listing and detail`
  3. `feat(products): add POST /products with validation and server-computed audit`
  4. `feat(products): add PUT /products/:id with validation`
  5. `feat(products): add DELETE /products/:id`
