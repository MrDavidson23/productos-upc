# 01 · Auditoría de requisitos y datos

**Modo:** Plan (solo lectura) · **Herramienta:** Claude Code

## Prompt
```
Lee docs/PruebaTecnica_Productos_UPC.pdf, data/productos.csv, docker-compose.yml y .env.example.
No escribas código todavía.

Las historias las redactó un Product Owner no técnico y pueden contener requisitos
contradictorios, inseguros o técnicamente incorrectos. Quiero que actúes como revisor senior:

1. Lista cada requisito problemático (seguridad, modelado, REST, contradicciones entre
   documentos) con: cita del requisito, riesgo concreto y alternativa recomendada.
2. Audita el CSV fila por fila con un script (no a ojo): columnas mal formadas, UPC inválidos
   (longitud, caracteres, dígito verificador UPC-A, ceros a la izquierda), Ids y UPC duplicados,
   códigos vacíos o en minúscula, subcategorías que no pertenecen a su categoría, fechas
   inválidas o no ISO, UpdatedDate < DateAdded.
3. Propón cómo cumplir "cargar todas las filas sin perder registros" sin violar las reglas de
   negocio (UPC único, subcategoría ∈ categoría).

Entrega el resultado como markdown para guardarlo en ia/planes/01-analisis.md.
```

## Resultado
- Entregable: [`planes/01-analisis.md`](../planes/01-analisis.md).
- Script de auditoría (nuevo, reutilizable): [`planes/scripts/audit_csv.py`](../planes/scripts/audit_csv.py) — se corre con `python3 ia/planes/scripts/audit_csv.py data/productos.csv`.
- Archivos tocados: `ia/planes/01-analisis.md` (nuevo), `ia/planes/scripts/audit_csv.py` (nuevo). No se tocó código de `api/` ni `web/`.
- Lo que yo mismo corregí durante la tarea: la primera versión de la regla "subcategoría pertenece a categoría" comparaba, para cada `SubCategoryCode`, el conjunto de `CategoryCode` con los que aparece; como el archivo trae una sola fila con la categoría equivocada (Id 112, `LAC-LEC` con `CategoryCode=BEB`), esa primera versión marcaba como "problema" las 12 filas que usan `LAC-LEC` (incluidas las 11 correctas), no solo la fila realmente mala. La corregí para comparar cada fila contra la categoría más frecuente de esa subcategoría (mayoría), lo que deja un único hallazgo real (Id 112) y confirma el número que ya traía `00-hallazgos-revision-inicial.md`.

## Revisión
- Comparado con `planes/00-hallazgos-revision-inicial.md`: confirma los mismos hallazgos; sin diferencias.
- El desarrollador corrigió los puntos 1 a 3 de lo que generé:
  1. La sección 2 decía "17 líneas" y la sección 5 decía "confirma las 18" — inconsistente. Corregido: son 17 líneas con defectos reales; las filas 109/110 (comas y comillas dentro del campo) no son un defecto, solo prueban que hace falta un parser CSV real.
  2. Faltaba el requisito del token en `localStorage` (riesgo de XSS), que sí estaba en `00-hallazgos-revision-inicial.md`. Agregado a la tabla de la sección 1 como "aceptado para la prueba y documentado; lo ideal es una cookie httpOnly".
  3. El diseño de staging acumulaba una fila nueva por corrida (`run_id`). Corregido a staging idempotente: una fila por línea del archivo, con upsert por `source_line`, sin `run_id` — porque `CLAUDE.md` exige que la carga sea idempotente y no debe duplicar nada, ni siquiera en staging.
- Decisiones sobre los supuestos que quedaban abiertos (alcance de `SubCategoryCode`, auditoría del seed, desempate de UPC, Id 113, Id 117): ver sección 4 de `planes/01-analisis.md` y la bitácora en `ia/README.md`.
