# 05 · `npm run seed` (paso 2 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-01 (paso 2 de `planes/02-plan.md`)

## Prompt
```
Implementa el paso 2 de ia/planes/02-plan.md: `npm run seed`.

Antes, dos ajustes chicos: renombra api/prisma7.config.ts a prisma.config.ts (nombre estándar de Prisma) y agrega "postinstall": "prisma generate" en api/package.json para que un clon nuevo funcione. Instala @prisma/adapter-pg para el PrismaClient.

Alcance: api/src/seed/ (seed.ts, csv-pipeline.ts, validators.ts) y el helper api/src/common/utils/iso-date.util.ts. Fuera de alcance: módulos de Nest, endpoints, Front.
Reglas (las de ia/planes/01-analisis.md §3, con mis decisiones):
- Parseo con csv-parse; el 100% de las líneas va a product_staging con upsert por source_line, estado y motivo.
- Normalización segura: trim + mayúsculas en códigos, trim del UPC. Nada más se corrige.
- Rechazos: columnas mal formadas, campos obligatorios vacíos, UPC inválido (longitud, caracteres, dígito verificador UPC-A), fechas no ISO o inválidas, UpdatedDate < DateAdded, subcategoría que no pertenece a su categoría.
- UPC duplicado: gana la primera fila válida; la otra queda como UPC_CONFLICTO. Duplicado exacto: DUPLICADO_EXACTO.
- Catálogo con upsert por código natural; auditoría tomada del CSV; upsert de admin y manager con bcrypt.
- Idempotente: correrlo dos veces deja los mismos conteos.
- Al final imprime el resumen: filas leídas, cargadas, rechazadas por estado, categorías, subcategorías, productos.
Al terminar: córrelo dos veces, muéstrame ambos resúmenes y un SELECT status, count(*) FROM product_staging GROUP BY status; crea ia/prompts/05-seed.md, agrega la fila a la bitácora y propón el commit. No hagas commit.
```

## Resultado

### 0) Los dos ajustes previos
- El rename `prisma7.config.ts` → `prisma.config.ts` ya estaba hecho (quedó así en el commit `460a0f1` del paso anterior); solo lo confirmé (`git ls-files`, `prisma migrate status` sigue leyendo `prisma.config.ts` sin problema).
- `"postinstall": "prisma generate"` agregado a `api/package.json`.
- `@prisma/adapter-pg` + `pg` (runtime) y `@types/pg` (dev) instalados. En Prisma 7 el `PrismaClient` ya no se conecta solo con `DATABASE_URL`: necesita un *driver adapter* explícito — `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })` (ver `seed.ts`).

### 1) Dos problemas de build no previstos en `02-plan.md`, resueltos antes de poder compilar

**a) El generador `prisma-client` siempre emite TypeScript fuente, no JS compilado.** Sus archivos (`client.ts`, etc.) importan entre sí con especificadores `.js` (`"./internal/class.js"`) que en realidad apuntan a archivos `.ts` — una convención ESM moderna que solo funciona si el propio proyecto compila ese código con `tsc` (TypeScript 5.7+ lo resuelve bien; lo confirmé con `tsc --noEmit`). Correrlo con `ts-node` rompe (`ts-node` no remapea `.js`→`.ts` en CommonJS). Decisión: **compilar siempre con `nest build` antes de ejecutar el seed**, nunca con `ts-node`.

**b) `nest build` usa `tsconfig.build.json`, que restringe `rootDir`/`include` a `src/`.** El cliente generado vivía en `api/generated/` (fuera de `src/`), así que `nest build` lo rechazaba (`TS6059: File ... is not under 'rootDir'`). Solución: moví el `output` del generador a `../src/generated/prisma` (o sea, físicamente `api/src/generated/prisma`) para que quede dentro del árbol que `nest build` sí compila. Actualicé el `.gitignore` (`api/generated/` → `api/src/generated/`) y el import en `seed.ts`.

Con eso, `"seed": "nest build && node dist/seed/seed.js"` en `api/package.json`: siempre compila antes de correr, así nunca queda desactualizado.

### 2) `api/src/common/utils/iso-date.util.ts`
`toIsoSeconds()` (formatea sin milisegundos) y `parseIsoDateStrict()`. Este último hace *round-trip*: `new Date('2026-02-30T10:00:00Z')` en Node no lanza error, la "normaliza" a `2026-03-02T10:00:00.000Z` (confirmado probándolo); por eso la validación no es solo una regex, también compara que `toIsoSeconds(date)` dé exactamente el string de entrada — así si la fecha "rebota" a otro día, se detecta y se rechaza.

### 3) `api/src/seed/validators.ts`
`normalizeCode` (trim + mayúsculas), `normalizeUpc` (solo trim), `isUpcFormatValid` (12 dígitos), `isUpcCheckDigitValid` (dígito verificador UPC-A, portado 1:1 de `ia/planes/scripts/audit_csv.py`).

### 4) `api/src/seed/csv-pipeline.ts`
Función pura `processCsv(rawCsv)` (sin Prisma, sin I/O) que parsea con `csv-parse/sync` en modo array (`relax_column_count: true`, sin `columns: true`) — así una fila con el número de columnas equivocado no revienta el parseo entero, queda disponible para detectarla y mandarla a `ERROR_FORMATO` (lo comprobé con un CSV de prueba y después con el archivo real: confirma exactamente 120 filas de datos y la fila 116/Id 118 con 10 columnas, igual que la auditoría de `01-analisis.md`).

Decisión de diseño no explicitada en el prompt: tanto el conflicto de UPC como "¿a qué categoría pertenece esta subcategoría?" se resuelven con la misma regla, **en una sola pasada, en orden del archivo** ("gana la primera fila válida que llega"): un `Map` recuerda la primera categoría con la que apareció cada `SubCategoryCode`, y otro recuerda la primera fila con cada `UpcCode`. Elegí esto en vez de la heurística de "mayoría" que usa `audit_csv.py` (que es válida para *auditar* pero no para *decidir* en una carga real) porque es consistente con la regla de UPC que el desarrollador ya fijó, determinista, y no necesita una pasada previa.

Orden de las validaciones por fila (se detiene en la primera que falla): formato de columnas → campos obligatorios → formato de UPC → dígito verificador → fechas ISO → `UpdatedDate < DateAdded` → subcategoría∈categoría → duplicado/conflicto de UPC.

Solo se normaliza (trim/mayúsculas) lo que la regla permite: `UpcDescription`, `AddedBy` y `ModifiedBy` se guardan tal cual vienen en el CSV, nunca recortados.

### 5) `api/src/seed/seed.ts`
Carga el `.env` de la raíz (`dotenv`, resuelto contra `process.cwd()` — se asume que `npm run seed` corre con cwd `api/`, que es como `npm run <script>` siempre lo deja), arma el `PrismaClient` con `@prisma/adapter-pg`, hace upsert del 100% de las filas a `product_staging` (clave `source_line`), upsert de las filas `OK` a `categoria`/`subcategoria`/`producto` (con los nombres de categoría del diccionario fijo de `00-hallazgos-revision-inicial.md`), upsert de `admin@prueba.local`/`manager@prueba.local` con `bcrypt.hash` (10 rounds), y el resumen final.

### Verificación: dos corridas + SQL

**Primera corrida:**
```
Filas leídas del CSV: 120
  OK: 106
  DUPLICADO_EXACTO: 1
  UPC_CONFLICTO: 1
  ERROR_FORMATO: 1
  ERROR_VALIDACION: 11
Categorías en catálogo: 5
Subcategorías en catálogo: 17
Productos en catálogo: 106
Usuarios listos para login: admin@prueba.local, manager@prueba.local
```

**Segunda corrida (idéntica):**
```
Filas leídas del CSV: 120
  OK: 106
  DUPLICADO_EXACTO: 1
  UPC_CONFLICTO: 1
  ERROR_FORMATO: 1
  ERROR_VALIDACION: 11
Categorías en catálogo: 5
Subcategorías en catálogo: 17
Productos en catálogo: 106
Usuarios listos para login: admin@prueba.local, manager@prueba.local
```

**`SELECT status, count(*) FROM product_staging GROUP BY status;`**
```
      status      | count
-------------------+-------
 DUPLICADO_EXACTO |     1
 ERROR_FORMATO    |     1
 ERROR_VALIDACION |    11
 OK               |   106
 UPC_CONFLICTO    |     1
(5 rows)
```

Los números coinciden exactamente con los de `ia/planes/01-analisis.md` (sección 3.5) y `02-plan.md`. Además revisé a mano, contra `product_staging`, los 19 `source_line` que ya conocíamos problemáticos (3/17 duplicado exacto, 10/11 conflicto de UPC, 32/39/45/49 UPC inválido, 54/62 normalizados a `OK`, 76/81/86/91 campos/relación inválidos, 96 `OK` — Id duplicado pero sin conflicto real, 101/106/111 fechas, 116 formato) y cada uno trae el motivo esperado.

### Archivos tocados
- Nuevo: `api/src/common/utils/iso-date.util.ts`, `api/src/seed/validators.ts`, `api/src/seed/csv-pipeline.ts`, `api/src/seed/seed.ts`.
- Modificado: `api/prisma/schema.prisma` (generator: `output` a `../src/generated/prisma`, `moduleFormat = "cjs"`), `api/package.json`/`package-lock.json` (`postinstall`, script `seed`, dependencias nuevas), `.gitignore` (ruta del cliente generado).
- Sin tocar, como pedía el alcance: módulos de Nest, endpoints, Front.

## Revisión
- Aceptado: El seed completo. Lo corrimos dos veces con el mismo resumen (120 leídas, 106 OK, 14 rechazadas), que coincide con la auditoría.
- Modificado (y por qué): Pedí renombrar `prisma7.config.ts` a `prisma.config.ts` (nombre estándar) y agregar `postinstall: prisma generate` para que un clon nuevo funcione.
- Descartado (y por qué): Nada. Un detalle que se corrigió en el paso 06: `source_line_id` guardaba el número de línea en vez del `Id` del CSV.
- Commit(s): Hice un solo commit en lugar de los 2 propuestos: `7343599 feat(seed): implement idempotent CSV load into staging and catalog`
