# 00 · Revisión inicial (antes de crear el repo)

**Herramienta:** Claude (app de escritorio)
**Fecha:** 2026-12-16

Esta conversación de planificación ocurrió antes de crear el repositorio. Por decisión del desarrollador, sus prompts no se guardan de forma literal; aquí solo queda un resumen de lo que se pidió y de lo que generó la IA. Los prompts de las sesiones de Claude Code sí se registran completos en [`registro-automatico.md`](registro-automatico.md).

## Qué se pidió y qué generó la IA

1. **Revisión de la especificación.** Se compartieron el PDF, el `docker-compose.yml`, el README del paquete, el CSV y las indicaciones de entrega, y se pidió una opinión sin construir nada todavía.
   La IA leyó todo y ejecutó un script de validación sobre el CSV. Encontró requisitos problemáticos (de seguridad, REST y modelado) y 18 filas del CSV con problemas, y propuso dos caminos: "seguro y defendible" o "híbrido". El detalle está en [`../planes/00-hallazgos-revision-inicial.md`](../planes/00-hallazgos-revision-inicial.md).
2. **Flujo de trabajo con Claude Code.** Se pidió la mejor forma de planificar y detectar esos errores con Claude Code.
   La IA propuso la estructura del repo, un `CLAUDE.md` con las decisiones fijas, el flujo de trabajo (modo Plan → revisión humana → un prompt por paso → commit manual) y los prompts 01 y 02.
3. **Creación del repositorio.** La IA creó la estructura, `CLAUDE.md`, `.gitignore` y la carpeta `ia/`.
4. **Documentación automática.** La IA agregó el hook que registra los prompts de Claude Code y fijó la convención de commits en inglés.

## Decisión tomada
**Camino seguro.** En cada requisito inseguro se implementa la alternativa correcta y se documenta la desviación.
