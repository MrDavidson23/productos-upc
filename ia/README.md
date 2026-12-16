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
| 01 | Auditoría | _pendiente_ | | |
| 02 | Plan | _pendiente_ | | |

## Desviaciones de la especificación (resumen)
Ver la tabla completa en [`planes/00-hallazgos-revision-inicial.md`](planes/00-hallazgos-revision-inicial.md). También se resumirá en la sección *Supuestos y decisiones* del README principal.
