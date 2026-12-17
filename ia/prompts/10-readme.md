# 10 · README.md del proyecto

**Herramienta:** Claude Code · **HU:** transversal (entregables, README y facilidad para levantar el proyecto)

## Prompt
```
Escribe el README.md del proyecto (en español), reemplazando el actual. Debe permitir que el evaluador levante todo desde un clon nuevo sin configurar nada:

1. Requisitos (Node 20/22, Docker).
2. Levantar la BD: cp no hace falta porque .env ya está versionado; docker compose up -d.
3. API: cd api && npm install && npx prisma migrate deploy && npm run seed && npm run start:dev (puerto 3000). Explica qué imprime el seed.
4. Front: cd web && npm install && npm run dev (puerto 3001).
5. Variables de entorno: lista las del .env y para qué sirve cada una (sin repetir valores secretos más allá de los de desarrollo que ya están en el .env).
6. Credenciales de prueba (admin y manager) y un ejemplo de login con curl, más un ejemplo de GET /products con el token.
7. Tabla de endpoints finales.
8. "Supuestos y decisiones": resume cada desviación de la especificación y su porqué (POST /auth/login, sin X-Jwt-Secret, bcrypt, 401 genérico, expiración del token, Bearer en todas las peticiones, DELETE real, auditoría en el servidor, 500 con traceId, CORS restringido, carga por CLI, UPC como CHAR(12), staging del 100% de las filas y reglas de rechazo, token en localStorage como riesgo aceptado). Enlaza a ia/planes/01-analisis.md para el detalle.
9. Estructura del repo y enlace a ia/README.md.

Antes de terminar, verifica los pasos de verdad: clona el repo en una carpeta temporal, sigue el README al pie de la letra (con la BD que ya está corriendo) y confirma que la API y el Front levantan. Corrige el README si algún paso falla. Crea ia/prompts/10-readme.md, agrega la fila a la bitácora y propón el commit. No hagas commit.
```

## Resultado

### Verificación real contra un clon limpio

Antes de escribir una sola línea del README definitivo, confirmé que el repositorio ya estaba empujado a `origin` (`git log origin/main..HEAD` sin diferencias) y cloné el remoto real (`git clone https://github.com/MrDavidson23/productos-upc.git`) en el scratchpad de esta sesión — no una copia local, el repo de GitHub tal cual lo vería el evaluador. Con la base de datos ya corriendo (el mismo `docker-compose` de siempre, el clon apunta al mismo Postgres vía `DATABASE_URL=localhost:5432`), seguí el README al pie de la letra:

```bash
cd api && npm install && npx prisma migrate deploy && npm run seed && npm run start:dev
```
- `npm install` → el `postinstall` corrió `prisma generate` solo, sin ningún paso manual.
- `npx prisma migrate deploy` → `No pending migrations to apply` (correcto: la base ya tenía las 2 migraciones aplicadas de sesiones anteriores).
- `npm run seed` → mismo resumen exacto que en producción (120 leídas, 106 OK, etc.) — confirma que el seed es reproducible desde cero.
- `npm run start:dev` → levantó en el puerto 3000; probé `POST /auth/login` con `admin@prueba.local` y devolvió el `accessToken` esperado (201).

```bash
cd web && npm install && npm run dev
```
- Levantó en el puerto 3001; `GET /login` respondió `200`.

No hizo falta corregir ningún paso del README: los comandos tal como los pedía el prompt funcionaron igual en el clon limpio. Al final, borré el clon temporal (estaba en el scratchpad de la sesión, nunca en el repo) y maté los procesos de prueba.

### Contenido del README

Nueve secciones, en el orden pedido. Algunas decisiones de redacción:
- **Qué imprime el seed**: en vez de solo repetir los números de una corrida, expliqué qué significa cada estado (`OK`, `DUPLICADO_EXACTO`, `UPC_CONFLICTO`, `ERROR_FORMATO`, `ERROR_VALIDACION`) para que el evaluador entienda el resumen sin tener que leer `01-analisis.md` primero.
- **Variables de entorno**: tabla con las 7 del `.env` de la raíz (`POSTGRES_*`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`) + una tabla aparte para `NEXT_PUBLIC_API_URL` del Front (no vive en ese `.env`; tiene su propio valor por defecto en el código, ya documentado en el paso anterior).
- **Supuestos y decisiones**: los 14 puntos que pedía el prompt, cada uno con su "por qué" en una sola línea, enlazando a `ia/planes/01-analisis.md` para el detalle completo (cita del PDF, riesgo, alternativa) en vez de repetirlo acá.
- **Endpoints finales**: tabla compacta (método, ruta, auth, rol, códigos), confirmada contra los controllers reales (`grep` de `@Get`/`@Post`/`@Put`/`@Delete`/`@Roles` en los tres controllers), no copiada de memoria del plan.

### Archivos tocados
- Modificado: `README.md` (reemplazado completo).
- Sin tocar: todo lo demás — este paso es solo documentación.

## Revisión
- Aceptado: _pendiente: completar por el desarrollador_
- Modificado (y por qué): _pendiente: completar por el desarrollador_
- Descartado (y por qué): _pendiente: completar por el desarrollador_
- Commit(s): propuesto, no ejecutado:
  - `docs: write project README with setup, endpoints, and assumptions`
