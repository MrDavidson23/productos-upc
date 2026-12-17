# 11 · HU-E2: `GET /health` + Docker (paso 17 de `02-plan.md`)

**Herramienta:** Claude Code · **HU:** HU-E2 (extra)

## Prompt
```
Implementa HU-E2 (paso 17 de ia/planes/02-plan.md):

1. GET /health sin auth: responde 200 con { status: "ok", database: "up" } si un SELECT 1 a la BD funciona, y 503 con database: "down" si no. Sin detalles internos en la respuesta.
2. Dockerfile para api/ (multi-stage, node 22, npm ci, prisma generate, nest build) y un servicio "api" en docker-compose.yml con healthcheck sobre /health. No modifiques el servicio db. Pon el servicio api detrás de un profile ("full") para que `docker compose up -d` siga levantando solo la BD y no choque con `npm run start:dev` en el puerto 3000. Dentro del contenedor, DATABASE_URL debe apuntar al host "db", no a localhost.
3. Actualiza el README: sección opcional "Levantar la API con Docker" (docker compose --profile full up -d) y cambia la línea que dice que docker-compose.yml "no se modifica".
4. Pasa a español neutro, sin voseo, el README ("Abrí", "acá", "le pega", "alcanza").

Verifica: docker compose ps muestra api (healthy); curl /health → 200; detén la BD y confirma 503. Además, prueba las migraciones desde una base vacía: crea una BD temporal en el mismo Postgres, corre prisma migrate deploy y el seed contra ella, confirma el resumen y bórrala.
Crea ia/prompts/11-health.md, agrega la fila a la bitácora y propón el commit. No hagas commit.
```

## Resultado

### 1) `GET /health`
`src/health/{health.service,health.controller,health.module}.ts`. `HealthService.isDatabaseUp()` hace `this.prisma.$queryRaw\`SELECT 1\`` dentro de un `try/catch`; el controller no tiene `@UseGuards` (a propósito: tiene que ser alcanzable sin token). Si la base no responde, en vez de armar la respuesta a mano se lanza `new ServiceUnavailableException({ status: 'error', database: 'down' })` — como es una `HttpException`, el filtro global ya existente (`http-exception.filter.ts`) la deja pasar con ese cuerpo exacto, sin agregar nada del stack ni del error real de Postgres.

### 2) `Dockerfile` + servicio `api` en `docker-compose.yml`

**Bug no previsto, encontrado y corregido antes de poder levantar el contenedor:** el generador de Prisma (`prisma-client`) decide la extensión de sus imports internos (`"./internal/class.js"` vs `"./internal/class.ts"`) tratando de detectarla sola a partir del `tsconfig` del proyecto. Con las mismas versiones exactas de `prisma`, `@prisma/client` y `typescript` (confirmado comparando ambos entornos), esa detección da un resultado distinto en Linux/musl (la imagen `node:22-alpine`) que en macOS: adentro del contenedor generaba `"./internal/class.ts"` — un archivo que no existe después de compilar — y la API moría al arrancar con `MODULE_NOT_FOUND`. Se corrigió fijando `importFileExtension = "js"` explícito en el generador de `schema.prisma`, para sacar esa detección automática (no confiable entre plataformas) de la ecuación. Verificado generando el cliente en ambos entornos después del cambio: los dos dan `.js`.

**Diseño del `Dockerfile`** (multi-stage):
- Etapa `build` (`node:22-alpine` + `python3 make g++`, necesarios porque `bcrypt` tiene un addon nativo y no siempre hay un binario prearmado para `musl`): `npm ci` (dispara `postinstall: prisma generate`) → `nest build` → `npm prune --omit=dev` (saca `prisma`, `typescript`, `jest`, etc. ya con todo compilado, sin recompilar nada nativo).
- Etapa `runtime` (`node:22-alpine` limpia, sin toolchain de build): copia `package.json`, el `node_modules` ya podado y `dist/` de la etapa anterior. `CMD ["node", "dist/main.js"]`.
- `api/.dockerignore` excluye `node_modules`, `dist` y `src/generated` del contexto de build — crítico: sin esto, el `COPY . .` de la etapa `build` sobrescribiría el cliente de Prisma recién generado *dentro* del contenedor con el del host, y peor, copiaría el `node_modules` del host (con un `bcrypt` compilado para macOS) encima del que `npm ci` acababa de instalar para Linux.
- La imagen **no** migra ni siembra datos sola al arrancar: solo corre `node dist/main.js`. Las migraciones/seed se hacen desde el host (sección 3 del README), contra el mismo Postgres expuesto en `localhost:5432`.

**`docker-compose.yml`**: nuevo servicio `api` (`build: { context: ./api }`, `profiles: ["full"]`, `depends_on: db: condition: service_healthy`, `healthcheck` con `wget` — ya viene en BusyBox, no hace falta instalar nada — sobre `/health`). `DATABASE_URL` se arma en el propio `environment:` del servicio reemplazando `localhost` por `db` (el nombre del servicio en la red interna de Compose), interpolando `${POSTGRES_USER}`/`${POSTGRES_PASSWORD}`/`${POSTGRES_DB}` del mismo `.env` de la raíz que ya usa `db`. El servicio `db` no se tocó.

### 3) y 4) README
Nueva subsección "Alternativa: levantar la API con Docker" dentro de la sección 3 (no un apartado nuevo, para no tener que renumerar el resto del documento), con el comando, la aclaración de que `DATABASE_URL` apunta a `db` adentro del contenedor, y que hay que correr migración+seed al menos una vez desde el host si todavía no se hizo. La línea de la sección 9 que decía que `docker-compose.yml` "no se modifica" ahora dice que el servicio `db` no se toca pero el `api` se agregó (perfil `full`). Se agregó `GET /health` a la tabla de endpoints y `health/`/`Dockerfile` al árbol de la sección 9.

Se corrigieron las 4 voseo/expresiones señaladas ("Abrí" → "Abrir ... en el navegador", "acá" → "aquí" (dos apariciones), "le pega" → "le hace las peticiones", "alcanza con" → "basta con") y, al rescanear todo el archivo, no quedó ningún otro rastro de voseo.

### Verificación

```bash
docker compose up -d                     # sigue levantando SOLO "db"
docker compose --profile full up -d --build
docker compose ps
```
```
NAME             STATUS
prueba-upc-api   Up ... (healthy)
prueba-upc-db    Up ... (healthy)
```

```bash
curl -i http://localhost:3000/health
# HTTP/1.1 200 OK
# {"status":"ok","database":"up"}

docker compose stop db
curl -i http://localhost:3000/health
# HTTP/1.1 503 Service Unavailable
# {"status":"error","database":"down"}
```

Con la base caída, además de que `/health` ya daba 503, esperé los reintentos del propio healthcheck de Docker (`interval: 10s`, `retries: 5`) y confirmé que `docker compose ps` termina mostrando `prueba-upc-api` como `(unhealthy)` — el healthcheck de Docker y el endpoint están de acuerdo. Reinicié `db` y, tras los reintentos siguientes, `api` volvió a `(healthy)` y `/health` a `200`.

**Migraciones + seed contra una base vacía nueva**, en el mismo Postgres de siempre:
```bash
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -c "CREATE DATABASE productos_upc_migracion_test;"
DATABASE_URL="postgresql://prueba:prueba123@localhost:5432/productos_upc_migracion_test" npx prisma migrate deploy
DATABASE_URL="postgresql://prueba:prueba123@localhost:5432/productos_upc_migracion_test" npm run seed
```
Las 2 migraciones se aplicaron limpias desde cero (`init` + el rename de `source_id`) y el seed dio el mismo resumen de siempre (120 leídas, 106 OK, 1 duplicado exacto, 1 conflicto de UPC, 1 error de formato, 11 de validación, 5 categorías, 17 subcategorías). Confirma que el esquema y el seed son reproducibles contra cualquier base nueva, no solo la que ya veníamos usando. Borré la base de prueba al final:
```bash
docker exec -i prueba-upc-db psql -U prueba -d productos_upc -c "DROP DATABASE productos_upc_migracion_test;"
```

Al terminar, bajé el contenedor `api` del perfil `full` (`docker compose --profile full rm -sf api`) para dejar el estado por defecto: solo `db` corriendo, igual que antes de este paso.

### Archivos tocados
- Nuevo: `api/Dockerfile`, `api/.dockerignore`, `api/src/health/{health.service,health.controller,health.module}.ts`.
- Modificado: `api/src/app.module.ts` (importa `HealthModule`), `api/prisma/schema.prisma` (`importFileExtension = "js"`), `docker-compose.yml` (servicio `api`), `README.md` (sección Docker opcional, tabla de endpoints, estructura del repo, voseo corregido).

## Revisión
- Aceptado: se verificó que la imagen construye y el contenedor queda healthy, que `/health` responde 200 con la BD arriba y 503 con la BD abajo, y que las migraciones y el seed funcionan desde una base vacía. El servicio `api` va detrás del perfil `full` para no chocar con `npm run start:dev` en el puerto 3000. El cambio `importFileExtension = "js"` en `schema.prisma` corrigió un fallo real que solo aparecía en Linux, dentro de Docker.
- Modificado (y por qué): nada.
- Descartado (y por qué): nada.
- Commit(s): `4cec4ec feat(health): add GET /health endpoint and wire it into docker-compose`
