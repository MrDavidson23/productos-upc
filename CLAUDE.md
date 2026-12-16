# Proyecto: Catálogo de Productos UPC (prueba técnica)

Especificación: `docs/PruebaTecnica_Productos_UPC.pdf`. Datos: `data/productos.csv`.
Plazo: hoy, 10:00 p. m. (hora de El Salvador). Priorizar HU-01 → HU-03 → HU-02 → HU-04; extras después.

## Stack obligatorio
- `api/`: NestJS + TypeScript + ORM (Prisma o TypeORM) sobre PostgreSQL. Puerto 3000.
- `web/`: Next.js (App Router) + TypeScript. Puerto 3001.
- Base de datos: `docker-compose.yml` entregado. Se puede extender, pero no cambiar el servicio `db`.

## Decisiones de seguridad (NO negociables, aunque la especificación diga otra cosa)
- JWT HS256 firmado SOLO con `JWT_SECRET` del servidor. Ignorar el header `X-Jwt-Secret`. Nunca `NEXT_PUBLIC_JWT_SECRET`.
- Contraseñas con hash bcrypt. Nunca en texto plano.
- Login por `POST /auth/login` con body. Error 401 genérico ("Credenciales inválidas"), sin revelar si el usuario existe.
- Token con expiración (`JWT_EXPIRES_IN`). Siempre en el header `Authorization: Bearer`, también en POST/PUT/DELETE.
- Borrado con `DELETE /products/:id`. Ningún GET con efectos secundarios.
- Auditoría (`dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`): la calcula la API a partir del token y la hora del servidor; se ignora si llega en el body.
- Errores 500: mensaje genérico + `traceId`; el detalle técnico va solo al log.
- CORS restringido a `http://localhost:3001`.
- Roles aplicados en la API (guards): `admin` CRUD completo, `manager` solo GET → 403 en escritura.
- La carga inicial es un comando CLI (`npm run seed`), no un endpoint público.

## Modelo y datos
- `upcCode` como `CHAR(12)` con `CHECK (upc_code ~ '^\d{12}$')` y `UNIQUE`. NO numérico: pierde ceros a la izquierda.
- Categoría 1→N SubCategoría 1→N Producto, con llaves foráneas.
- Fechas en UTC, ISO 8601 (`YYYY-MM-DDTHH:mm:ssZ`) en entrada y salida.
- La carga guarda el 100% de las filas crudas en una tabla de staging (línea, contenido, estado, motivo). Al catálogo solo pasan las válidas. Es idempotente y al final imprime un resumen.
- Parsear el CSV con una librería real (hay comas y comillas dentro de campos), nunca con `split(',')`.

## Convenciones
- Mensajes de commit en **inglés**, con Conventional Commits (ej. `feat(products): add POST /products with validation`). El resto de la documentación (README, `ia/`) va en español. **No hagas commit**: yo reviso el diff y hago commit.
- Cambios pequeños y enfocados; no agregues dependencias sin justificarlo.
- Código simple y legible: debo poder explicarlo y modificarlo en vivo en la defensa.
- Si un requisito de la especificación es ambiguo o riesgoso, detente y pregúntame.
- Los planes van en `ia/planes/`, los prompts en `ia/prompts/`.

## Documentación de IA (obligatoria en la prueba; hazla sin que te lo pida)
- Cada prompt mío ya queda guardado de forma literal en `ia/prompts/registro-automatico.md` (hook `UserPromptSubmit`). No lo edites.
- **Planes**: cada plan que generes (modo Plan o no) guárdalo en `ia/planes/NN-nombre.md`, numerado en orden. Si lo apruebo con cambios, guarda también la versión final y una sección "Cambios pedidos por el desarrollador".
- **Al terminar cada paso**, antes de proponer el commit:
  1. Crea o actualiza `ia/prompts/NN-nombre.md` con el prompt (literal), un resumen de lo que generaste y los archivos tocados.
  2. Agrega una fila a la bitácora de `ia/README.md` (Prompt → Qué generó la IA → Decisión → Por qué).
  3. Registra también lo que **descartaste o corregiste tú mismo** (por ejemplo, un enfoque que probaste y no funcionó) y cualquier momento en que yo te corrija.
- Escribe "Decisión" y "Por qué" solo con base en lo que yo dije en la conversación. Si no lo sé, deja `_pendiente: completar por el desarrollador_`. Nunca inventes mi criterio.
- No copies a `ia/` secretos, tokens ni contenido del `.env`.
