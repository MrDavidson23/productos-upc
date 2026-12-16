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

## Revisión (llenar después)
- Cambios que hice al plan antes de aprobarlo y por qué.
