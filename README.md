# Catálogo de Productos UPC

Prueba técnica full-stack: NestJS (API) · Next.js (Front) · PostgreSQL.

- Especificación original: [`docs/PruebaTecnica_Productos_UPC.pdf`](docs/PruebaTecnica_Productos_UPC.pdf)
- Análisis de requisitos problemáticos y auditoría del CSV: [`ia/planes/01-analisis.md`](ia/planes/01-analisis.md)
- Plan de implementación: [`ia/planes/02-plan.md`](ia/planes/02-plan.md)
- Uso de IA: [`ia/README.md`](ia/README.md)

## 1. Requisitos

- **Node.js 20 LTS o 22 LTS**, con `npm`.
- **Docker Desktop** (o Docker Engine + Docker Compose v2) funcionando.
- Puertos libres: **5432** (PostgreSQL), **3000** (API) y **3001** (Front).

## 2. Levantar la base de datos

Este repositorio ya trae el archivo `.env` versionado (a propósito, para que no haya que configurar nada) — **no hace falta** copiarlo desde `.env.example`.

```bash
docker compose up -d
docker compose ps   # el servicio "db" debe quedar (healthy)
```

## 3. Levantar la API

```bash
cd api
npm install
npx prisma migrate deploy   # crea las tablas si no existen (idempotente)
npm run seed                 # carga data/productos.csv al catálogo
npm run start:dev            # queda escuchando en el puerto 3000
```

`npm install` ya deja todo listo: su propio `postinstall` corre `prisma generate` (genera el cliente de Prisma) sin ningún paso manual extra.

### Qué imprime `npm run seed`

Lee `data/productos.csv`, guarda el 100% de sus filas en una tabla de staging (con su estado y motivo de rechazo) y solo pasa al catálogo las que cumplen las reglas de negocio. Al terminar imprime un resumen así:

```
--- Resumen de la carga ---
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

- **OK**: filas que pasaron todas las validaciones y quedaron cargadas (o actualizadas) en el catálogo.
- **DUPLICADO_EXACTO**: la misma línea exacta (mismo UPC y mismo contenido) ya estaba cargada; no se repite.
- **UPC_CONFLICTO**: un UPC repetido con contenido distinto; gana la primera fila válida del archivo, la(s) siguiente(s) quedan marcadas aquí.
- **ERROR_FORMATO**: la fila no tiene las 9 columnas esperadas (p. ej. una coma sin comillas en el texto).
- **ERROR_VALIDACION**: algún campo obligatorio vacío, UPC con formato o dígito verificador inválido, fecha no ISO, `UpdatedDate` anterior a `DateAdded`, o una subcategoría que no pertenece a la categoría de la fila.

El detalle fila por fila de por qué cada una cae en su estado está en [`ia/planes/01-analisis.md`](ia/planes/01-analisis.md) (sección 2) y queda también en la tabla `product_staging` de la base de datos. `npm run seed` se puede correr las veces que haga falta: es idempotente (upsert por código/UPC natural), nunca duplica nada.

### Alternativa: levantar la API con Docker

Para probar la imagen de producción de la API en un contenedor, en vez de `npm run start:dev` (HU-E2):

```bash
docker compose --profile full up -d --build
docker compose ps   # "db" y "api" deben quedar (healthy)
curl http://localhost:3000/health
```

Usa el mismo Postgres del paso 2 — dentro del contenedor, `DATABASE_URL` apunta al host `db` (la red interna de Compose), no a `localhost`. Si todavía no se corrieron `npx prisma migrate deploy` y `npm run seed` del paso 3 ni una vez, hay que hacerlo antes (desde `api/` en el host, con Postgres expuesto en `localhost:5432`): la imagen de Docker no migra ni siembra datos por su cuenta al arrancar, solo corre la API ya compilada.

Por defecto (`docker compose up -d`, sin `--profile`) sigue levantando solo `db`, como en el paso 2 — el servicio `api` queda detrás del perfil `full` a propósito, para no chocar con `npm run start:dev` en el mismo puerto 3000 durante el desarrollo normal.

### Pruebas automatizadas (HU-E1, extra)

```bash
cd api
npm test
```

Son pruebas unitarias con Jest; no necesitan Docker ni una base de datos real (`PrismaService`, `UsersService` y `JwtService` van simulados con mocks), corren en un par de segundos. Cubren: validación de `CreateProductDto` (campos obligatorios, dígito verificador UPC-A), `ProductsService` (UPC duplicado → 409, subcategoría que no pertenece a la categoría → 400, auditoría calculada del usuario del token y la hora del servidor, nunca del body), `AuthService` (login válido y el mismo error tanto para usuario inexistente como para contraseña incorrecta), `RolesGuard` (un admin pasa, un manager en una ruta de admin recibe 403) y el dígito verificador UPC-A que también usa el seed.

## 4. Levantar el Front

En otra terminal, con la API ya corriendo:

```bash
cd web
npm install
npm run dev   # queda escuchando en el puerto 3001
```

Abrir `http://localhost:3001/login` en el navegador.

## 5. Variables de entorno

Todas viven en el **único** `.env` de la raíz del repo (lo usan tanto `docker-compose.yml` como la API; ver `/CLAUDE.md`):

| Variable | Para qué sirve |
|---|---|
| `POSTGRES_DB` | Nombre de la base de datos que crea el contenedor de Postgres. |
| `POSTGRES_USER` | Usuario de Postgres (lo usan `docker-compose.yml` y `DATABASE_URL`). |
| `POSTGRES_PASSWORD` | Contraseña de ese usuario (valor de desarrollo, ya incluido). |
| `POSTGRES_PORT` | Puerto en el que Docker publica Postgres en `localhost` (5432 por defecto). |
| `DATABASE_URL` | Cadena de conexión completa que usa Prisma (API) para hablar con la base. |
| `JWT_SECRET` | Secreto con el que la API firma y verifica los JWT (HS256). Vive **solo** en el servidor; el Front nunca lo conoce ni lo envía. |
| `JWT_EXPIRES_IN` | Vigencia del token (p. ej. `1h`). Pasado ese tiempo, la API responde 401 y el Front vuelve a `/login`. |

El Front (`web/`) solo necesita una variable propia, **sin secretos**, con un valor por defecto que ya apunta a la API local:

| Variable | Para qué sirve | Valor por defecto |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | URL base de la API a la que el navegador le hace las peticiones. | `http://localhost:3000` (si no se define, `web/lib/api-client.ts` ya la usa) |

No hace falta crear ningún `.env` en `web/` para correr esto en local; si se necesita apuntar a otra API, basta con un `web/.env.local` con esa variable.

## 6. Credenciales de prueba

La carga inicial (`npm run seed`) deja listos estos dos usuarios:

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Consultar, crear, editar y eliminar productos |
| `manager@prueba.local` | `Manager123!` | `manager` | Solo consultar (`GET`) |

### Ejemplo de login (curl)

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
```

```json
{ "accessToken": "eyJhbGciOiJIUzI1NiIs..." }
```

### Ejemplo de `GET /products` con el token

```bash
TOKEN="pegar aquí el accessToken de la respuesta anterior"
curl http://localhost:3000/products -H "Authorization: Bearer $TOKEN"
```

## 7. Endpoints finales

| Método | Ruta | Auth | Rol | Códigos de respuesta |
|---|---|---|---|---|
| `POST` | `/auth/login` | No | — | 201, 400, 401 |
| `GET` | `/categories` | Sí (`Bearer`) | admin, manager | 200, 401 |
| `GET` | `/categories/:categoryCode/subcategories` | Sí | admin, manager | 200, 401, 404 |
| `GET` | `/products` | Sí | admin, manager | 200, 401 |
| `GET` | `/products/:id` | Sí | admin, manager | 200, 400, 401, 404 |
| `POST` | `/products` | Sí | admin | 201, 400, 401, 403, 409 |
| `PUT` | `/products/:id` | Sí | admin | 200, 400, 401, 403, 404, 409 |
| `DELETE` | `/products/:id` | Sí | admin | 204, 401, 403, 404 |
| `GET` | `/health` | No | — | 200, 503 |

El detalle de cada endpoint (contrato exacto del body/respuesta, y en qué difiere de la especificación original) está en [`ia/planes/02-plan.md`](ia/planes/02-plan.md) (sección 2).

## 8. Supuestos y decisiones

La especificación original (`docs/PruebaTecnica_Productos_UPC.pdf`) trae varios requisitos inseguros, contradictorios o técnicamente incorrectos. Se revisaron uno por uno en [`ia/planes/01-analisis.md`](ia/planes/01-analisis.md) (con cita literal, riesgo concreto y alternativa) antes de escribir código; aquí el resumen de cada desviación:

- **`POST /auth/login` con body**, no `GET` con usuario/contraseña en la URL: credenciales en una URL quedan en logs y en el historial del navegador.
- **Sin `X-Jwt-Secret`**: el JWT_SECRET vive solo en el servidor. Si el Front pudiera decidir con qué secreto se firma (como pedía la especificación), cualquiera podría forjar un token de `admin`.
- **Contraseñas con `bcrypt`**, nunca en texto plano: ni siquiera para que "soporte" las consulte — un reseteo es la forma correcta de resolver una contraseña olvidada.
- **401 genérico** ("Credenciales inválidas"), sin decir si el usuario existe o la contraseña está mal: evita que alguien use el mensaje de error para enumerar cuentas válidas.
- **El token expira** (`JWT_EXPIRES_IN`), no "nunca vence" como pedía el PDF: un token robado no debe servir para siempre.
- **`Authorization: Bearer` en todas las peticiones**, incluidas `POST`/`PUT`/`DELETE` — nunca el token dentro del body del producto.
- **`DELETE /products/:id` real**, no un `GET /products/:id/delete`: un `GET` no debe tener efectos secundarios (lo puede disparar un rastreador o la precarga del navegador sin que nadie lo pida).
- **Auditoría calculada en el servidor** (`dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`): se toman del usuario del token y la hora del servidor; si llegan en el body de `POST`/`PUT`, se ignoran — si no, cualquiera podría falsificar quién creó o modificó un producto.
- **Errores 500 genéricos + `traceId`**: el detalle técnico completo (stack) solo va al log del servidor, nunca a la respuesta — evita filtrar rutas internas o detalles de la base de datos.
- **CORS restringido a `http://localhost:3001`**, no "cualquier origen": no hay necesidad real de abrirlo más.
- **Carga inicial por CLI** (`npm run seed`), nunca como endpoint público: un `POST /load` sin token sería un vector trivial de denegación de servicio.
- **`upcCode` como `CHAR(12)`**, no numérico: un tipo numérico pierde los ceros a la izquierda (el propio CSV de origen trae un caso real de esto).
- **Staging del 100% de las filas + reglas de rechazo**: "cargar todas las filas sin perder ninguna" y "UPC único"/"subcategoría∈categoría" no pueden cumplirse las dos a la vez con datos inválidos — se separó "guardar el registro" (100%, en staging, con motivo) de "entra al catálogo" (solo si pasa las reglas).
- **Token en `localStorage`**: riesgo aceptado y documentado para esta prueba (un XSS podría leerlo); lo correcto en producción sería una cookie `httpOnly`.

Detalle completo de cada punto, con la cita exacta del PDF y el riesgo concreto: [`ia/planes/01-analisis.md`](ia/planes/01-analisis.md).

## 9. Estructura del repositorio

```
.
├── api/                  # NestJS + Prisma + PostgreSQL (puerto 3000)
│   ├── prisma/           # schema.prisma y migraciones
│   ├── src/
│   │   ├── auth/         # login, guards de JWT/roles
│   │   ├── categories/   # GET /categories (solo lectura)
│   │   ├── products/     # CRUD de productos
│   │   ├── health/       # GET /health (HU-E2)
│   │   ├── seed/         # npm run seed (carga inicial del CSV)
│   │   └── prisma/       # PrismaService compartido
│   └── Dockerfile        # imagen de producción de la API (HU-E2)
├── web/                  # Next.js App Router (puerto 3001)
│   ├── app/              # páginas: /login, /products, /products/:id, etc.
│   ├── components/       # Navbar, RouteGuard, ProductForm, ...
│   └── lib/               # api-client, auth, clientes de products/categories
├── data/productos.csv    # fuente oficial que carga `npm run seed`
├── docs/                 # especificación original (PDF)
├── docker-compose.yml    # servicio "db" (no se modifica) + "api" opcional (perfil "full", HU-E2)
├── .env                  # único archivo de variables de entorno del proyecto
└── ia/                   # uso de IA documentado — ver ia/README.md
```

Documentación completa del uso de IA en esta prueba (herramientas, prompts, planes, qué se aceptó/corrigió/descartó de cada paso): [`ia/README.md`](ia/README.md).
