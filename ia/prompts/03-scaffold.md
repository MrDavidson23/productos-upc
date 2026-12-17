# 03 · Scaffold de `api/` y `web/`

**Herramienta:** Claude Code · **HU:** Paso 0 de `planes/02-plan.md` (preparación, previo a HU-01)

## Prompt
```
Implementa el paso 0 de ia/planes/02-plan.md: scaffold de api/ y web/.

Alcance:
- api/: proyecto NestJS (TypeScript, npm) con `nest new` usando --skip-git (no debe crear un repo git anidado). Instala prisma, @prisma/client, @nestjs/jwt, @nestjs/config, bcrypt, class-validator, class-transformer y csv-parse. Justifica brevemente cada dependencia.
- web/: Next.js con App Router, TypeScript, ESLint, sin src/. El script dev debe correr en el puerto 3001.
- Borra api/.gitkeep y web/.gitkeep. Verifica que .gitignore cubra node_modules, dist y .next de ambos proyectos.

Fuera de alcance: no escribas lógica de negocio, schema de Prisma, ni toques docker-compose.yml ni .env.

Criterios: `npm run start:dev` en api/ responde en el puerto 3000 y `npm run dev` en web/ en el 3001.
Al terminar: muéstrame cómo probarlo, crea ia/prompts/03-scaffold.md según la plantilla, agrega la fila a la bitácora y propón el mensaje de commit. No hagas commit.
```

## Resultado

### `api/`
- `nest new api --skip-git --package-manager npm --skip-install --type cjs --no-observe --skip-skills` (CommonJS + Jest, no git anidado, sin `@nestjs/observe` ni skills de agente — el `--type` por defecto de la CLI más reciente es ESM+Vitest, se forzó `cjs` porque HU-E1 pide pruebas con Jest).
- `npm install` (dependencias base del scaffold) y luego las pedidas, con su justificación:
  - `@prisma/client` — cliente generado del ORM elegido en `02-plan.md`, se necesita en runtime para consultar la BD.
  - `prisma` (dev) — CLI del ORM: `prisma migrate dev`, `prisma generate`.
  - `@nestjs/jwt` — firmar/verificar el JWT HS256 de HU-03 sin reinventar la lógica de `jsonwebtoken`.
  - `@nestjs/config` — cargar `JWT_SECRET`/`JWT_EXPIRES_IN`/`DATABASE_URL` desde `.env` con el patrón estándar de Nest.
  - `bcrypt` — hash de contraseñas (no negociable en `CLAUDE.md`).
  - `class-validator` + `class-transformer` — validación declarativa de los DTO de `POST`/`PUT /products` (400 con el campo que falta) y transformación de los querystrings/body.
  - `csv-parse` — parsear `data/productos.csv` con una librería real en el seed (nunca `split(',')`, exigencia de `01-analisis.md`).
- Se borró el `AGENTS.md` que genera `nest new` por defecto (no aporta al proyecto; la documentación para agentes ya vive en `/CLAUDE.md` e `ia/`).
- Se agregó `*.tsbuildinfo` a `.gitignore` (quedaba un `tsconfig.build.tsbuildinfo` suelto tras compilar) y se limpiaron `api/dist/`, `web/.next/`.

### `web/`
- `create-next-app web --typescript --eslint --app --use-npm --no-tailwind --disable-git --no-agents-md --import-alias "@/*" --yes` (sin `src/`, que es el comportamiento por defecto al no pasar `--src-dir`; sin Tailwind porque `02-plan.md` no pide ninguna librería de estilos y no hay que agregar dependencias sin justificarlas).
- Se cambió `package.json`: `"dev": "next dev -p 3001"` y `"start": "next start -p 3001"` (el puerto 3001 es el que usa `web/` en todo `CLAUDE.md`/`02-plan.md`).
- `next dev` regenera `AGENTS.md` en cada arranque aunque se haya excluido al crear el proyecto (es un comportamiento del dev server, no del scaffold inicial); se desactivó con `agentRules: false` y `experimental.agentUpgrade: false` en `next.config.ts`, y se borró el archivo generado.

### Verificación realizada
```bash
# api/ en el puerto 3000
cd api && npm run start:dev
curl -i http://localhost:3000/        # → 200

# web/ en el puerto 3001 (en otra terminal)
cd web && npm run dev
curl -i http://localhost:3001/        # → 200
```
Ambos se probaron en este turno (arrancando en background y haciendo `curl`) y respondieron `200`; los procesos se detuvieron después. También corrí `npm test` en `api/` para confirmar que el suite de Jest que trae el scaffold pasa (1/1).

### Archivos tocados
- Nuevo: todo `api/` y `web/` (scaffold completo de NestJS y Next.js, con `package-lock.json` de cada uno).
- Borrados: `api/.gitkeep`, `web/.gitkeep`.
- Modificado: `.gitignore` (se agregó `*.tsbuildinfo`).
- Sin tocar, como pedía el alcance: `docker-compose.yml`, `.env`, lógica de negocio, `prisma/schema.prisma`.

## Revisión
- Aceptado: Scaffold completo de `api/` y `web/`; los puertos 3000 y 3001; quitar los `AGENTS.md` que generan ambas CLIs.
- Modificado (y por qué): Nada en este paso. En la revisión apareció `prisma` en 8.0.0-rc.43 (versión preliminar) y `@prisma/client` en 7.10.1; lo corregí al inicio del paso 04.
- Descartado (y por qué): Nada.
- Commit(s): `4aaa038 chore(repo): scaffold NestJS api and Next.js web projects`
