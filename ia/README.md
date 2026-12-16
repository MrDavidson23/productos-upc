# Uso de IA en esta prueba

## Herramientas
| Herramienta | Uso |
|---|---|
| Claude (Claude Code, app de escritorio) | Revisión inicial de requisitos, auditoría del CSV, planificación, implementación asistida por pasos |

## Método de trabajo
1. **Revisión antes de programar**: leí la especificación con la IA, buscando requisitos inseguros o contradictorios y errores en el CSV ([`prompts/00-revision-inicial.md`](prompts/00-revision-inicial.md), [`planes/00-hallazgos-revision-inicial.md`](planes/00-hallazgos-revision-inicial.md)).
2. **Contexto fijo**: las decisiones de seguridad y modelado quedaron en [`/CLAUDE.md`](../CLAUDE.md), para que cada sesión de Claude Code las respete.
3. **Planificación en modo Plan** (solo lectura): auditoría (prompt 01) y plan de implementación (prompt 02). Reviso y edito cada plan antes de aprobarlo.
4. **Implementación por pasos pequeños**: un prompt por paso del plan. Reviso el diff, lo pruebo y hago el commit yo.
5. **Registro automático de prompts**: un hook de Claude Code (`.claude/hooks/log-prompt.sh`, evento `UserPromptSubmit`) guarda el texto literal de cada prompt, con hora, en [`prompts/registro-automatico.md`](prompts/registro-automatico.md). Los archivos `prompts/NN-*.md` agregan el contexto y la revisión de cada paso.
6. **Documentación al cerrar cada paso**: `CLAUDE.md` le pide a Claude Code guardar sus planes en `planes/` y actualizar esta bitácora. Las columnas "Decisión" y "Por qué" las reviso y completo yo.

## Bitácora: aceptado / modificado / descartado

| # | Prompt | Qué generó la IA | Decisión | Por qué |
|---|---|---|---|---|
| 00 | Revisión inicial | Lista de trampas de seguridad, de modelado y de datos | Aceptado | Coincide con mi lectura. Elegí el "camino seguro": implementar la alternativa correcta y documentar cada desviación |
| 00 | Revisión inicial | Opción "híbrida" (mantener la forma del contrato inseguro) | Descartado | Prefiero no exponer endpoints inseguros aunque los pida la especificación |
| 01 | Auditoría | Tabla de requisitos problemáticos con cita literal del PDF (14 puntos) + auditoría del CSV con script propio (`ia/planes/scripts/audit_csv.py`, confirma 17/18 filas de `00`) + diseño de staging para cargar el 100% sin romper `UpcCode` único / subcategoría∈categoría | Corregido: aclaré que son 17 líneas con defectos (109/110 no son defecto); agregué el riesgo del token en `localStorage`; staging idempotente (upsert por `source_line`, sin `run_id`). Confirmado: `SubCategoryCode` único global; la carga inicial respeta la auditoría del CSV; el conflicto de UPC lo gana la primera fila válida; los Ids 113 y 117 se rechazan sin deducir ni reinterpretar datos | Consistencia del documento; el riesgo de `localStorage` ya estaba aceptado en `00` y no podía faltar; `CLAUDE.md` exige que la carga sea idempotente (staging incluido); son datos históricos de migración que no quiero perder; el conflicto de UPC necesita una regla simple y determinista que no pierda el registro; la carga no debe inventar datos de negocio (igual que con los Ids 105 y 112) |
| 02 | Plan | Esquema de BD (Prisma: `categoria`, `subcategoria`, `producto`, `product_staging`, `usuario`), tabla final de endpoints con diferencias frente al PDF, estructura de módulos de `api/`/`web/`, y 20 pasos con commit y tiempo estimado (HU-01→HU-03→HU-02→HU-04→HU-E3→HU-E2→HU-E1) | _pendiente: completar por el desarrollador_ | _pendiente: completar por el desarrollador_ |
| 03 | Scaffold (paso 0) | `nest new api` (CommonJS+Jest, sin git anidado, sin `@nestjs/observe`) + dependencias (`@prisma/client`, `prisma`, `@nestjs/jwt`, `@nestjs/config`, `bcrypt`, `class-validator`, `class-transformer`, `csv-parse`); `create-next-app web` (App Router, TS, ESLint, sin `src/`, sin Tailwind) con `dev`/`start` en el puerto 3001; se quitó el `AGENTS.md` que generan ambas CLIs por defecto | _pendiente: completar por el desarrollador_ | _pendiente: completar por el desarrollador_ |
| 04 | Esquema de BD (paso 1) | Alineó `prisma`/`@prisma/client` a `7.10.1` estable (el devDependency había quedado en un release candidate `8.0.0-rc.43`); `prisma/schema.prisma` con los 5 modelos de `02-plan.md` (snake_case vía `@map`/`@@map`), `prisma7.config.ts` para leer `DATABASE_URL` del `.env` de la raíz, migración inicial aplicada contra el Postgres del docker-compose, con los 3 `CHECK` (formato de `upc_code`, `status` de staging, `role` de usuario) agregados a mano al SQL porque Prisma no los soporta en el lenguaje de esquema | _pendiente: completar por el desarrollador_ | _pendiente: completar por el desarrollador_ |
| 05 | Seed (paso 2) | `npm run seed` idempotente: `csv-pipeline.ts` (parseo con `csv-parse`, normalización segura, 100% de las filas a `product_staging`, "gana la primera fila válida" para conflicto de UPC y subcategoría∈categoría), `validators.ts` (dígito verificador UPC-A, fechas ISO estrictas), `iso-date.util.ts`; upsert del catálogo y de los usuarios admin/manager con bcrypt. Tuvo que resolver dos problemas de build no previstos: el generador de Prisma emite TypeScript fuente (no JS), y `nest build` solo compila `src/` — se corrigió moviendo el cliente generado a `src/generated/` y compilando siempre antes de correr el seed | _pendiente: completar por el desarrollador_ | _pendiente: completar por el desarrollador_ |

## Desviaciones de la especificación (resumen)
Ver la tabla completa en [`planes/00-hallazgos-revision-inicial.md`](planes/00-hallazgos-revision-inicial.md). También se resumirá en la sección *Supuestos y decisiones* del README principal.
