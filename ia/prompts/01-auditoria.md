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

## Revisión (llenar después)
- Comparado con `planes/00-hallazgos-revision-inicial.md`, ¿qué encontró y qué se le escapó?
- ¿Qué acepté, modifiqué o descarté?
