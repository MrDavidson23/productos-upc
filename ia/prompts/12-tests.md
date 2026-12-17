# 12 · HU-E1: pruebas unitarias con Jest (paso 18 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-E1 (extra)

## Prompt
```
Implementa HU-E1 (paso 18 de ia/planes/02-plan.md): pruebas unitarias con Jest en api/, sin base de datos real (mock de PrismaService), para que corran rápido y sin Docker.

Deben cubrir al menos:
- Campos obligatorios: CreateProductDto rechaza body sin upcCode, categoryCode o subCategoryCode, y un UPC con dígito verificador inválido (usa validate de class-validator).
- UPC único: ProductsService.create lanza ConflictException (409) si el UPC ya existe; update también si choca con otro producto.
- Subcategoría que no pertenece a la categoría → BadRequestException.
- Auditoría: create usa el usuario del token y la hora del servidor.
- Login: AuthService devuelve accessToken con credenciales válidas, y la misma UnauthorizedException para usuario inexistente y para contraseña incorrecta.
- Permisos por rol: RolesGuard deja pasar a admin, lanza ForbiddenException (403) para manager en una ruta con @Roles('admin').
- Validador UPC-A del seed: acepta un UPC válido y rechaza el Id 106 (600133890832).

Borra o arregla los tests de ejemplo del scaffold si fallan. Agrega al README cómo correrlos (npm test en api/). Corre npm test y muéstrame el resumen. Crea ia/prompts/12-tests.md, agrega la fila a la bitácora y propón el commit. No hagas commit.
```

## Resultado

### Tests de ejemplo del scaffold
`src/app.controller.spec.ts` ya pasaba (sigue probando el `AppController` de "Hello World" que trae el scaffold, todavía registrado en `AppModule`) — no se tocó, el prompt pedía borrar/arreglar solo si fallaban. `test/app.e2e-spec.ts` (y su `test/jest-e2e.json`) tampoco se tocaron: corren con un comando aparte (`npm run test:e2e`, no `npm test`) y bootean el `AppModule` completo —con `PrismaModule` real— así que sí necesitan la base de datos; quedan fuera del alcance de "sin base de datos real" que pedía este paso.

### Bug no previsto: Jest no resuelve el cliente generado por Prisma
Al correr el primer test que tocaba `PrismaService` (por lo tanto `src/generated/prisma/client.ts`), Jest rompía con `Cannot find module './internal/class.js'`. Es la misma clase de problema que ya había aparecido con Docker (`ia/prompts/11-health.md`): el generador escribe imports con extensión `.js` que en realidad apuntan a archivos `.ts`, una convención que solo `tsc` compilando el proyecto completo sabe resolver. `ts-jest` transpila cada archivo por separado y no hace esa resolución, así que Jest nunca encuentra un `./internal/class.js` real en disco.

A diferencia de Docker (ahí la solución fue fijar `importFileExtension = "js"` en el generador para que la extensión generada fuera siempre correcta y consistente entre plataformas), acá el problema es otro: la extensión que genera Prisma ya es la correcta (`.js`), el que no la resuelve es el propio Jest. La solución fue en `api/jest.config.ts`: un `moduleNameMapper` (`'^(\\.{1,2}/.*)\\.js$': '$1'`) que le saca el `.js` final a cualquier import relativo antes de que Jest intente resolverlo — así, con `moduleFileExtensions: ['js', 'json', 'ts']` ya configurado, Jest encuentra solo el `.ts` que sí existe. Es el workaround documentado para este mismo problema en proyectos que mezclan TypeScript "nodenext" con Jest.

### Archivos de prueba nuevos
- `src/products/dto/create-product.dto.spec.ts`: `validate()` de `class-validator` sobre instancias armadas con `plainToInstance` — un body completo no da errores, un body sin `upcCode`/`categoryCode`/`subCategoryCode` los marca los tres, y el UPC del Id 106 (`600133890832`, el mismo que ya se sabe inválido por `01-analisis.md`) falla en `upcCode` por el dígito verificador.
- `src/products/products.service.spec.ts`: `PrismaService` mockeado a mano (un objeto plano con `jest.fn()` en los métodos que `ProductsService` realmente usa), inyectado vía `overrideProvider`/`useValue` en un `TestingModule`. Casos: `create` con UPC ya existente → `ConflictException`; `create` con subcategoría de otra categoría → `BadRequestException`; `create` usa `currentUser.username` y `new Date()` para la auditoría (se verifica comparando contra un rango `before`/`after` alrededor de la llamada, y que `dateAdded === updatedDate` al crear); `update` con el UPC de *otro* producto → `ConflictException`; `update` conservando su propio UPC → no es conflicto consigo mismo.
- `src/auth/auth.service.spec.ts`: `UsersService`/`JwtService` mockeados; `bcrypt` corre de verdad (un solo hash en un test es rápido, no hace falta mockearlo) con una contraseña de prueba. Confirma el `accessToken` con credenciales válidas y que usuario inexistente/contraseña incorrecta tiran la *misma* `UnauthorizedException` (mismo `getStatus()` y mismo `message`).
- `src/auth/guards/roles.guard.spec.ts`: en vez de armar un controller de juguete con `@Roles('admin')` real (la primera versión lo hacía así, pero `oxlint --type-aware` marcaba la referencia al método sin invocar como "unbound-method"), se simula directamente lo que el decorador + `Reflector` resolverían (`jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin'])`) — más simple y sin el aviso del linter. Un admin pasa; un manager tira `ForbiddenException`.
- `src/seed/validators.spec.ts`: `isUpcCheckDigitValid` acepta un UPC-A real válido y rechaza el `600133890832` del Id 106.

### Resumen de `npm test`
```
Test Suites: 6 passed, 6 total
Tests:       15 passed, 15 total
Snapshots:   0 total
Time:        1.249 s
```
(1 del scaffold + 3 del DTO + 5 de `ProductsService` + 2 de `AuthService` + 2 de `RolesGuard` + 2 del validador UPC-A = 15.)

También corrí `npm run lint` (quedó en 0 avisos, dos warnings de `oxlint --type-aware` en los tests nuevos se corrigieron: un spread sobre un tipo de clase en vez de una interfaz plana, y el "unbound-method" ya mencionado) y `nest build` (los `.spec.ts` quedan afuera de `dist/`, como ya los excluye `tsconfig.build.json`). Nada de esto tocó Docker ni la base de datos real en ningún momento.

### README
Nueva subsección "Pruebas automatizadas (HU-E1, extra)" dentro de la sección 3, junto a la alternativa de Docker: el comando (`npm test` en `api/`) y qué cubre cada grupo de pruebas.

### Archivos tocados
- Nuevo: `api/src/products/dto/create-product.dto.spec.ts`, `api/src/products/products.service.spec.ts`, `api/src/auth/auth.service.spec.ts`, `api/src/auth/guards/roles.guard.spec.ts`, `api/src/seed/validators.spec.ts`.
- Modificado: `api/jest.config.ts` (`moduleNameMapper` para el cliente de Prisma), `README.md` (sección de pruebas).
- Sin tocar: `src/app.controller.spec.ts`, `test/app.e2e-spec.ts`, `test/jest-e2e.json` (ya pasaban / no corren con `npm test`).

## Revisión
- Aceptado: los 15 tests en 6 suites pasan en poco más de un segundo y cubren lo que pide HU-E1 (campos obligatorios, UPC único, login y permisos por rol), más la regla subcategoría∈categoría, la auditoría calculada en el servidor y el validador UPC-A con el Id 106 real del CSV. No necesitan base de datos ni Docker, así que el evaluador los puede correr sin preparar nada.
- Modificado (y por qué): nada.
- Descartado (y por qué): nada.
- Commit(s): `96d3745 test(api): add unit tests for product validation, UPC uniqueness, auth and roles`
