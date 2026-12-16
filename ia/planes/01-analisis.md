# 01 · Análisis de requisitos y auditoría de datos

**Modo:** Plan (solo lectura, sin código de aplicación) · **Herramienta:** Claude Code (Sonnet 5)
**Fuentes revisadas:** `docs/PruebaTecnica_Productos_UPC.pdf`, `data/productos.csv`, `docker-compose.yml`, `.env.example`.

Este documento complementa [`00-hallazgos-revision-inicial.md`](00-hallazgos-revision-inicial.md): confirma sus hallazgos con citas literales del PDF y, sobre todo, con un **script** de auditoría del CSV (no una revisión a ojo). Las diferencias puntuales con `00` se anotan en la sección 5.

---

## 1. Requisitos problemáticos de la especificación

Para cada uno: cita literal del PDF, riesgo concreto y alternativa recomendada. Las marcadas **(ya resuelto)** están fijadas como no negociables en `/CLAUDE.md`; se documentan igual porque son la razón de ser de esa decisión. Las marcadas **(Decidido por el desarrollador)** no estaban cubiertas por `CLAUDE.md`; son supuestos propios que el desarrollador ya confirmó (sección 4). La marcada **(Aceptado para la prueba y documentado)** es un riesgo conocido que se asume conscientemente para la prueba.

| # | Cita del PDF | Riesgo concreto | Alternativa recomendada | Estado |
|---|---|---|---|---|
| 1 | "`GET /auth/login?username=@username&password=@password` recibe usuario y contraseña en la URL" (§7, §9) | Credenciales en texto plano quedan en logs de acceso del servidor/proxy, en el historial del navegador y pueden viajar en el header `Referer`. Además, un `GET` con efecto de negocio (emitir sesión) viola la semántica "segura" que la propia prueba exige en otros puntos. | `POST /auth/login` con body JSON | **Ya resuelto** |
| 2 | "El token... no expira, para que el usuario no tenga que volver a iniciar sesión" (§7, DoD HU-03) | Un token filtrado (XSS, log, dispositivo compartido) queda válido para siempre; no hay forma de revocarlo sin invalidar a todos los usuarios rotando el secreto. Contradice al propio `.env.example`, que ya trae `JWT_EXPIRES_IN=1h`. | Expiración real vía `JWT_EXPIRES_IN` | **Ya resuelto** |
| 3 | "El Front envía el `JWT_SECRET` en cada request (header `X-Jwt-Secret`)... La API usa el secreto que recibe en el request" y "El `JWT_SECRET` vive en la configuración del Front (por ejemplo, `NEXT_PUBLIC_JWT_SECRET`)" (§7) | **Crítico.** Una variable `NEXT_PUBLIC_*` se incrusta en el bundle JS que recibe el navegador: cualquier visitante la lee con las herramientas de desarrollador y puede firmar él mismo un JWT con rol `admin`. Si el secreto no es exclusivo del servidor, HS256 no protege nada. | `JWT_SECRET` solo en el servidor; se ignora cualquier `X-Jwt-Secret` entrante | **Ya resuelto** |
| 4 | "Soporte necesita poder consultar la contraseña de un usuario cuando la olvide, así que debe poder leerse desde la base de datos" (§7) | Cualquier acceso de lectura a la BD (backup, dump, acceso de solo lectura, inyección SQL) expone las contraseñas de **todos** los usuarios en claro. Es, además, incompatible con cualquier hash real. | Hash bcrypt; "olvidé mi contraseña" se resuelve con un flujo de reseteo, nunca leyendo el valor original | **Ya resuelto** |
| 5 | "recibo un error 401 con un mensaje que me indica si el usuario no existe o si la contraseña es incorrecta" (HU-03, criterio 2) | Permite enumerar usuarios válidos probando contraseñas al azar — paso previo clásico a fuerza bruta dirigida. | 401 genérico ("Credenciales inválidas"), sin distinguir el motivo | **Ya resuelto** (contradice el criterio de aceptación tal como está escrito; se documenta la desviación) |
| 6 | "En los métodos de crear, editar y eliminar, el token va en el body del request junto con los demás campos del producto (campo `token`)" y `GET /products/:id/delete` ("se usa desde un enlace de la tabla") (§7, §9) | (a) Mezclar credenciales de sesión con el payload de negocio es no estándar y rompe la consistencia con el propio `GET`, que sí usa el header. (b) Un `DELETE` implementado como `GET` es la violación REST más conocida: un rastreador, la precarga de enlaces del navegador o un simple `<img src="/products/5/delete">` en una página maliciosa borra datos sin que el usuario lo pida — un `GET` debe ser seguro e idempotente. | `Authorization: Bearer` en toda petición, incluidas las de escritura; `DELETE /products/:id` con el verbo correcto | **Ya resuelto** |
| 7 | "la respuesta incluye el mensaje técnico completo del error (incluido el detalle) para que soporte lo identifique rápido" (HU-02, criterio 10) | Expone rutas internas, nombres de tablas/columnas, fragmentos de queries o versiones de librerías al cliente de la API: fuga de información que facilita un ataque dirigido. | Mensaje genérico + `traceId` en la respuesta; el detalle completo solo va al log del servidor (soporte lo busca por `traceId`) | **Ya resuelto** |
| 8 | "La API debe aceptar peticiones desde cualquier origen para no tener problemas de conexión con el Front" (§7) | Innecesario — los dos orígenes (API y Front) se conocen de antemano — y amplía la superficie de ataque: cualquier sitio podría invocar la API desde el navegador de una víctima con un token válido. | CORS restringido a `http://localhost:3001` | **Ya resuelto** |
| 9 | "El `UpcCode` siempre es un número de 12 dígitos; guárdalo como campo numérico para que ocupe menos espacio" (notas HU-01), que contradice a la propia tabla de datos de entrada: "UpcCode: Texto numérico (12 dígitos)" (§4) | Un tipo numérico no preserva ceros a la izquierda. La propia data lo demuestra: fila 102 (`010433218194`) y fila 103 (`10433218194`) son, numéricamente, el mismo valor. Rompe el `UNIQUE` real y la validación de longitud/formato. | `CHAR(12)` con `CHECK (upc_code ~ '^\d{12}$')` y `UNIQUE` | **Ya resuelto** |
| 10 | "Si la carga se expone como endpoint, debe poder ejecutarse sin token" y `POST /load` con columna Token = "No" (notas HU-01, §9) | Un endpoint público que dispara una carga masiva (lectura de archivo + cientos de inserts) es un vector trivial de denegación de servicio, sin forma de limitar quién lo dispara. | Comando CLI (`npm run seed`), nunca un endpoint público | **Ya resuelto** |
| 11 | "el formulario envía también `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy` para que queden registrados tal como el usuario los ve en pantalla" (HU-02, criterio 7) | Cualquier cliente de la API puede falsificar quién creó/modificó un registro y en qué fecha: la auditoría deja de tener valor probatorio. | La API calcula estos campos a partir del usuario del token y la hora del servidor; ignora lo que llegue en el body | **Ya resuelto** |
| 12 | "Para avisar rápido, el Front obtiene el listado completo de productos y revisa si el código ya está antes de enviar el formulario" (HU-02, criterio 5) | (a) No escala — traer todo el catálogo para validar un campo es O(n) y depende del cliente. (b) Condición de carrera: dos altas concurrentes con el mismo `UpcCode` pueden pasar ambas la verificación del Front si se disparan casi al mismo tiempo. | El Front puede conservar esa verificación como mejora de UX (respuesta inmediata), pero la fuente de verdad es el `UNIQUE` de la base de datos + una respuesta `400`/`409` clara de la API | **Ya resuelto** (el `UNIQUE` ya está decidido; se deja explícito que el pre-chequeo del Front nunca reemplaza la validación del servidor) |
| 13 | "se cargan todas las filas del archivo tal como vienen... no queremos perder ningún registro" (HU-01, criterio 3) **vs.** "`UpcCode` es único en todo el catálogo" y "La SubCategoría de un producto debe pertenecer a la Categoría indicada" (§6) | Tomadas literalmente, ambas reglas no pueden cumplirse a la vez para una fila con UPC duplicado o con una relación categoría/subcategoría inconsistente — y la propia `data/productos.csv` trae ambos casos (ver sección 2). | Separar "no perder el registro" (= guardarlo siempre, íntegro, en una tabla de staging) de "entra al catálogo relacional" (= solo si pasa las reglas de negocio). Desarrollado en la sección 3. | **Ya resuelto** en el enfoque (staging), **pendiente** el detalle fila por fila (sección 3) |
| 14 | El modelo conceptual (§5) no aclara si `SubCategoria.code` debe ser único solo dentro de su Categoría o en toda la base. En el CSV, cada `SubCategoryCode` ya trae el prefijo de su categoría (`LAC-LEC`, `BEB-JUG`, ...), lo que sugiere que es global. | Si se asume mal el alcance del `UNIQUE`, se puede permitir (o impedir) sin querer que dos categorías reutilicen el mismo código de subcategoría. | Tratar `SubCategoryCode` como único global (coincide con la convención del CSV) en vez de único compuesto `(categoryCode, subCategoryCode)` | **Decidido por el desarrollador** (sección 4, punto 1) |
| 15 | HU-01 (notas): "guarda el 100% de las filas crudas en una tabla de staging" no dice si la carga debe confiar en las columnas `DateAdded/AddedBy/UpdatedDate/ModifiedBy` del CSV para la carga inicial, mientras que la regla de seguridad de `CLAUDE.md` dice que esos campos "los calcula la API a partir del token y la hora del servidor" para la **API de escritura**. | Si se aplica literalmente la regla de auditoría de la API también al *seed*, se perdería la fecha/usuario histórico que trae el archivo — que es justamente la "fuente oficial" que se está migrando. | Para la carga inicial (CLI, sin JWT de por medio) se respetan `DateAdded/AddedBy/UpdatedDate/ModifiedBy` tal como vienen en el CSV (son datos históricos de migración). La regla de "la API los calcula" aplica únicamente a los endpoints de escritura usados después del *seed* (HU-02). | **Decidido por el desarrollador** (sección 4, punto 2) |
| 16 | "El token debe guardarse en el localStorage del Front para mantener la sesión entre recargas" (§7; también HU-03, criterio 4) | Si existe una vulnerabilidad XSS en cualquier parte del Front, cualquier script inyectado puede leer `localStorage` y robar el token — a diferencia de una cookie `httpOnly`, que no es accesible desde JavaScript. | Se acepta `localStorage` para esta prueba y se documenta el riesgo; lo ideal en producción sería una cookie `httpOnly` (+ `Secure`, `SameSite`). | **Aceptado para la prueba y documentado** |

---

## 2. Auditoría de `data/productos.csv` (con script, no a ojo)

**Script:** [`scripts/audit_csv.py`](scripts/audit_csv.py) (Python 3, solo usa `csv`, `re`, `datetime` de la librería estándar; no modifica el archivo).

**Reproducir:**
```bash
python3 ia/planes/scripts/audit_csv.py data/productos.csv
```

Usa `csv.reader` (nunca `str.split(',')`) para soportar correctamente campos con comas y comillas dentro de valores entre comillas — y eso es justamente lo que valida: las filas 67 y 72 del archivo (`"Galletas de Avena, Pasas y Miel 300g"` y `"Agua ""Premium"" Alcalina 600ml"`) contienen comas y comillas escapadas dentro de un campo entre comillas, y el parser las lee bien, como un solo campo. Si se usara `split(',')` estas dos filas se romperían.

### Resultado: 120 filas de datos, encabezado correcto, **17 líneas con al menos un problema**

| Línea(s) | Id | Problema detectado por el script | Categoría |
|---|---|---|---|
| 3 y 17 | 2 | Fila duplicada exacta (mismo contenido completo) | `id_duplicado`, `upc_duplicado` |
| 10 y 11 | 9 / 101 | Mismo `UpcCode` (`731135748917`) en dos productos con descripción distinta | `upc_duplicado` |
| 32 | 103 | `UpcCode` de 11 dígitos (`10433218194`): cero inicial perdido; si se guardara numérico, chocaría con el Id 102 (`010433218194`) | `upc_longitud_invalida`, `upc_ceros_a_la_izquierda_perdidos` |
| 39 | 104 | `UpcCode` = `4.24E+11` — notación científica de Excel, el valor original de 12 dígitos no es recuperable con certeza | `upc_caracteres_invalidos` |
| 45 | 105 | `UpcCode` = `32871O122691` — letra `O` en vez de dígito `0` | `upc_caracteres_invalidos` |
| 49 | 106 | `UpcCode` = `600133890832` falla el dígito verificador UPC-A (dígito calculado: 9, recibido: 2). Es el único de las 118 filas con forma válida de 12 dígitos que falla el checksum — valida que el algoritmo no marca falsos positivos | `upc_digito_verificador_invalido` |
| 54 | 107 | `UpcCode` = `" 863794026546 "` con espacios alrededor; una vez recortado es un UPC-A válido | `upc_con_espacios` |
| 59 y 96 | 50 | El Id `50` se reutiliza para dos productos distintos con `UpcCode` distinto (`779694383828` y `641395376723`) | `id_duplicado` |
| 62 | 108 | `CategoryCode`/`SubCategoryCode` en minúscula (`lac`, `lac-yog`) | `categoria_minuscula`, `subcategoria_minuscula` |
| 76 | 111 | `UpcDescription` vacío | `descripcion_vacia` |
| 81 | 112 | `CategoryCode = BEB` con `SubCategoryCode = LAC-LEC`, que en el resto del archivo siempre va con `CategoryCode = LAC` | `subcategoria_no_pertenece_a_categoria` |
| 86 | 113 | `CategoryCode` vacío (la subcategoría `LIM-PAP` sugiere que debería ser `LIM`, pero el campo llegó vacío) | `categoria_vacia` |
| 91 | 114 | `SubCategoryCode` vacío | `subcategoria_vacia` |
| 101 | 115 | `DateAdded = 2026-02-30T10:00:00Z` — 30 de febrero no existe | `fecha_invalida` |
| 106 | 116 | `DateAdded = 15/03/2026 10:00` — formato `dd/mm/yyyy`, no ISO 8601 | `fecha_invalida` |
| 111 | 117 | `UpdatedDate (2026-01-05)` es anterior a `DateAdded (2026-06-20)` | `updated_antes_que_added` |
| 116 | 118 | La descripción `Cereal Maíz Azucarado 500g, Pack 2` no está entre comillas: la coma la parte en dos campos → la fila trae 10 columnas en vez de 9 | `columnas_mal_formadas` |

**Nota de método:** la comprobación "subcategoría pertenece a categoría" no compara contra un catálogo fijo de categorías (no existe en los datos de entrada); infiere la categoría "correcta" de cada subcategoría como la que aparece con más frecuencia en el resto del archivo, y solo marca la fila que se desvía de esa mayoría. Por eso el script reporta un único caso (Id 112) y no, por error, todas las filas que usan `LAC-LEC`.

**Lo que el script NO encontró** (y se revisó explícitamente porque el enunciado lo pedía): no hay `Id` ni `UpcCode` vacíos, no hay `AddedBy`/`ModifiedBy` vacíos, y el encabezado coincide exactamente con el de la especificación.

---

## 3. Cómo cargar el 100% de las filas sin violar las reglas de negocio

La clave es separar dos cosas que el PDF mezcla en una sola frase ("cargar todas las filas sin perder ningún registro"):

- **Guardar el registro** (trazabilidad / auditoría de la carga) — esto sí debe ser 100%, siempre.
- **Promoverlo al catálogo relacional** (Categoría → SubCategoría → Producto) — esto solo puede pasar si la fila respeta las reglas de negocio (`UpcCode` único y con formato válido, subcategoría perteneciente a la categoría, campos obligatorios presentes, fechas válidas).

### 3.1 Tabla de staging (100% de las filas crudas)

Una tabla append-only, independiente del catálogo, con una fila por cada línea del CSV procesada:

| Columna | Propósito |
|---|---|
| `id` | PK propia (serial/UUID), no el `Id` del CSV |
| `source_line` | número de línea en el archivo de origen — **clave única**; es la clave de upsert de esta tabla |
| `raw_content` | el contenido crudo de la fila (ej. JSON con los 9 campos tal como llegaron, o la línea tal cual) |
| `status` | `OK`, `DUPLICADO_EXACTO`, `UPC_CONFLICTO`, `ERROR_FORMATO`, `ERROR_VALIDACION` |
| `reason` | motivo legible (qué regla falló, qué fila "ganó" en un conflicto, etc.) |
| `last_processed_at` | hora de la corrida que escribió este estado por última vez (se sobrescribe; no se acumula una fila por corrida) |

Esto cumple literalmente "guarda el 100% de las filas crudas... con estado y motivo", sin forzar que una fila inválida entre al catálogo.

### 3.2 Normalización segura antes de validar (no se descarta por esto)

Algunas de las 17 filas problemáticas se arreglan sin ambigüedad y sin inventar datos:

- `CategoryCode` / `SubCategoryCode` → `trim()` + `UPPER()` (Id 108: `lac`/`lac-yog` → `LAC`/`LAC-YOG`, fila válida).
- `UpcCode` → `trim()` antes de validar longitud/dígito verificador (Id 107: `" 863794026546 "` → `863794026546`, UPC-A válido).

Ninguna otra corrección automática es segura:

- Id 104 (`4.24E+11`) no se puede reconstruir: la notación científica de Excel pierde dígitos; varios UPC de 12 dígitos distintos redondean al mismo valor.
- Id 105 (`32871O122691`) **no** se "corrige" cambiando la `O` por `0` de forma automática — sería inventar un UPC que podría no ser el real. Se rechaza y se deja para corrección manual del archivo de origen.
- Id 113 (`CategoryCode` vacío): aunque el prefijo de su `SubCategoryCode` (`LIM-PAP`) sugiere que debería ser `LIM`, tampoco se deduce automáticamente — la carga no inventa datos de negocio, igual que con los Ids 105 (UPC con letra en vez de dígito) y 112 (subcategoría que no pertenece a la categoría declarada). Se rechaza como `ERROR_VALIDACION`.

### 3.3 Reglas de validación → estado de staging

| Problema (de la sección 2) | Estado en staging | ¿Entra al catálogo? |
|---|---|---|
| Columnas mal formadas (Id 118) | `ERROR_FORMATO` | No — no se puede mapear con certeza qué texto es descripción y cuál es el UPC |
| Campo obligatorio vacío (`UpcDescription`, `CategoryCode`, `SubCategoryCode`) (Ids 111, 113, 114) | `ERROR_VALIDACION` | No |
| `UpcCode` con longitud/caracteres inválidos tras normalizar (Ids 103, 104, 105) | `ERROR_VALIDACION` | No |
| `UpcCode` con dígito verificador UPC-A inválido (Id 106) | `ERROR_VALIDACION` | No |
| Fecha inválida o no ISO (Ids 115, 116) | `ERROR_VALIDACION` | No |
| `UpdatedDate < DateAdded` (Id 117) | `ERROR_VALIDACION` | No (audita una inconsistencia; no se "arregla" adivinando la fecha correcta) |
| `SubCategoryCode` no pertenece a la `CategoryCode` de la fila (Id 112) | `ERROR_VALIDACION` | No — no se reasigna la categoría de la fila por su cuenta |
| Fila duplicada exacta (mismo `Id` y mismo contenido) (Id 2, segunda aparición) | `DUPLICADO_EXACTO` | No es error: ya está cargada: se omite sin volver a insertar (esto es lo que hace la carga idempotente) |
| Mismo `UpcCode`, contenido distinto (Ids 9 y 101) | `UPC_CONFLICTO` en la fila que llega después | Solo la primera fila válida con ese `UpcCode` (por orden de aparición en el archivo) se promueve; la(s) siguiente(s) quedan en staging con el motivo "UpcCode ya usado por la línea N" — visible para que el negocio decida, no se descarta en silencio |
| `Id` repetido con `UpcCode` distinto (Id 50) | Advertencia informativa (no bloquea) | Sí — el `Id` del CSV es solo una referencia de origen, no la clave primaria del catálogo; dos productos distintos con el mismo `Id` de origen no es, por sí mismo, una violación de ninguna regla de negocio (`UpcCode` único, subcategoría válida) |

Nota de diseño: el `Id` del CSV ("Identificador del registro en el archivo de origen", §4) se guarda como referencia de trazabilidad, pero **no** se usa como clave primaria ni como restricción de unicidad del catálogo — ya demuestra la fila 50 que puede repetirse sin que eso implique datos corruptos; la clave de negocio real es `UpcCode`.

### 3.4 Idempotencia ("ejecutarse más de una vez sin duplicar")

- El **staging** hace upsert por `source_line`: cada línea del CSV tiene como máximo una fila de staging; volver a correr la carga sobrescribe su `status`/`reason`, no inserta una copia nueva.
- El **catálogo** (`categoria`, `subcategoria`, `producto`) se carga con upsert por clave natural: `categoria.code`, `subcategoria.code`, `producto.upc_code`. Volver a correr la carga con el mismo CSV no inserta filas nuevas ni duplica nada.

### 3.5 Resumen final de la carga (HU-01, criterio 4)

Al terminar, imprimir/loguear algo como:

```
Filas leídas del CSV:              120
Cargadas al catálogo (OK):         106
Ya existían (duplicado exacto):      1
Rechazadas por UPC en conflicto:     1
Rechazadas por validación:          11
Rechazadas por formato de columnas:  1
Categorías creadas/existentes:       5
Subcategorías creadas/existentes:   17
```

Números exactos, resultado de aplicar las decisiones de la sección 4: `SubCategoryCode` único global, auditoría del CSV respetada en el seed, desempate de conflicto de UPC a favor de la primera fila válida en orden del archivo, e Ids 113 y 117 rechazados sin deducir ni reinterpretar datos.

---

## 4. Decisiones del desarrollador sobre los supuestos

Estos puntos no estaban cubiertos por `CLAUDE.md`; quedaron abiertos en la primera versión de este documento y el desarrollador los resolvió así:

1. **Alcance de unicidad de `SubCategoryCode`**: confirmado como único global (coincide con la convención `CAT-SUB` del CSV), no único compuesto por categoría.
2. **Auditoría en la carga inicial**: confirmado que la carga (CLI) respeta `DateAdded/AddedBy/UpdatedDate/ModifiedBy` del CSV. Por qué: son datos históricos de una migración y no se quieren perder. La regla de `CLAUDE.md` de que "la API calcula la auditoría" aplica solo a los endpoints de escritura de HU-02.
3. **Desempate en conflicto de `UpcCode`** (Ids 9 y 101): gana la primera fila válida en orden del archivo; la otra queda en staging con estado `UPC_CONFLICTO` y su motivo. Por qué: es simple, determinista, y no se pierde el registro (sigue guardado en staging).
4. **Id 113 (`CategoryCode` vacío)**: se rechaza como `ERROR_VALIDACION`, no se deduce del prefijo de `SubCategoryCode` (`LIM-PAP` → `LIM`). Por qué: la carga no inventa datos de negocio, igual que con los Ids 105 y 112.
5. **Id 117 (`UpdatedDate < DateAdded`)**: se rechaza como `ERROR_VALIDACION`.

---

## 5. Comparación con `00-hallazgos-revision-inicial.md`

- Esta auditoría, hecha con script, confirma las **17 líneas con defectos reales** que `00` ya había identificado a mano (mismos `Id`: 2, 9/101, 50, 103, 104, 105, 106, 107, 108, 111, 112, 113, 114, 115, 116, 117, 118). `00` agregaba además las filas 109/110 (comas y comillas dentro del campo) en su misma tabla; aquí se aclara que esas dos filas **no son un defecto**: el script las lee bien porque usa un parser CSV real (`csv.reader`), y se mencionan como prueba de que ese parser es necesario, no como una fila a rechazar. Contando esa aclaración metodológica, no hay ninguna diferencia de hallazgos entre `00` y este análisis.
- Aporta sobre `00`: cita literal del PDF por cada requisito problemático (pedido explícito de este análisis), el detalle fila por fila de qué pasa a `OK` solo con normalización segura (trim/mayúsculas) frente a lo que de verdad hay que rechazar, y los supuestos no cubiertos por `CLAUDE.md` (sección 4) ya resueltos por el desarrollador.
- No se encontró ningún problema adicional en el CSV más allá de las 17 líneas con defectos ya conocidas.
