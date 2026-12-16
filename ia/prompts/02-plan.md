# 02 · Plan de implementación

**Modo:** Plan (solo lectura) · **Herramienta:** Claude Code

## Prompt
```
Con base en ia/planes/01-analisis.md (revisado por mí) y las decisiones de CLAUDE.md,
genera un plan de implementación con:

- Esquema de BD: tablas, llaves, índices, constraints (incluye tabla de staging de importación
  que guarde el 100% de las filas crudas con estado y motivo de rechazo).
- Lista final de endpoints (método, ruta, auth, rol, códigos de respuesta), señalando dónde
  difiere de la especificación y por qué.
- Estructura de módulos NestJS y de páginas/componentes Next.js.
- Secuencia de pasos pequeños, cada uno con su mensaje de commit (Conventional Commits),
  en este orden de prioridad: HU-01 → HU-03 → HU-02 → HU-04 → HU-E3 → HU-E2 → HU-E1.
- Estimación de tiempo por paso; el límite es hoy a las 10:00 p. m.

Guárdalo como ia/planes/02-plan.md. No implementes nada.
```

## Resultado
- Entregable: [`planes/02-plan.md`](../planes/02-plan.md).
- Contenido: esquema de BD (`categoria`, `subcategoria`, `producto`, `product_staging`, `usuario`; ORM Prisma), tabla final de endpoints con su diferencia frente al PDF y por qué, estructura de módulos de `api/` y de páginas/componentes de `web/`, y secuencia de 20 pasos con commit Conventional Commits y tiempo estimado por paso (orden HU-01→HU-03→HU-02→HU-04→HU-E3→HU-E2→HU-E1).
- Archivos tocados: `ia/planes/02-plan.md` (nuevo). No se tocó código de `api/` ni `web/` (siguen con solo `.gitkeep`).

## Revisión
- Cambios que hice al plan antes de aprobarlo y por qué: pedí 6 ajustes a la primera versión, incorporados en la versión final de `planes/02-plan.md` (sección "Cambios pedidos por el desarrollador" de ese mismo documento):
  1. Formato exacto de fechas (`YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos) centralizado en un helper (`iso-date.util.ts`).
  2. Contrato de `POST /auth/login` con body `{ username, password }` (`username` = correo, nombre de campo tomado del PDF).
  3. Contrato de `producto` en camelCase con los nombres del PDF, incluyendo cómo se arman `categoryCode`/`subCategoryCode` en la respuesta a partir del `JOIN` con `subcategoria`/`categoria`.
  4. HU-E2: el healthcheck de `/health` también se conecta al servicio de la API en `docker-compose.yml` (sin tocar el servicio `db`).
  5. Front: logout explícito (HU-03 criterio 6) y que cualquier `401` limpie el token y redirija a `/login`.
  6. El seed hace upsert de los usuarios `admin`/`manager`, no solo insert, para que siga siendo idempotente.
