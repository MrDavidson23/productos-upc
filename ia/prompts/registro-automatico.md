# Registro automático de prompts

Generado por el hook `.claude/hooks/log-prompt.sh` (UserPromptSubmit). Texto literal de cada prompt enviado a Claude Code en este proyecto.

---

### 2026-12-16 12:27:15 CST · sesión `d2b98e44`

````text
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
````

---

### 2026-12-16 13:14:34 CST · sesión `d2b98e44`

````text
Revisé ia/planes/01-analisis.md. Aplica estos cambios (solo en ese archivo, ia/prompts/01-auditoria.md e ia/README.md; no escribas código):

Correcciones:
1. Inconsistencia: la sección 2 dice 17 líneas con problemas y la sección 5 dice "confirma las 18". Aclara que son 17 líneas con defectos y que 109/110 (comas y comillas dentro del campo) no son defectos, solo exigen un parser real.
2. Falta un requisito problemático que estaba en 00-hallazgos: el token en localStorage (riesgo ante XSS). Agrégalo a la tabla de la sección 1 como "aceptado para la prueba y documentado; lo ideal es una cookie httpOnly".

Mis decisiones sobre los supuestos (quita el "pendiente" de cada uno):
3. Staging idempotente, no acumulativo: una fila por línea del archivo con clave única (línea del archivo) y upsert. Quita run_id. Por qué: CLAUDE.md exige que la carga sea idempotente y volver a correr el seed no debe duplicar nada.
4. La carga inicial respeta DateAdded/AddedBy/UpdatedDate/ModifiedBy del CSV. La regla de que la API calcula la auditoría aplica solo a los endpoints de escritura (HU-02). Por qué: son datos históricos de una migración y no quiero perderlos.
5. Conflicto de UPC (Ids 9 y 101): gana la primera fila válida en orden del archivo; la otra queda en staging como UPC_CONFLICTO con su motivo. Por qué: es simple, determinista y no se pierde el registro.
6. Id 113 (categoría vacía): se rechaza como ERROR_VALIDACION, no se deduce del prefijo. Por qué: la carga no inventa datos, igual que con los Ids 105 y 112.
7. Confirmo los otros dos supuestos: SubCategoryCode es único global, y el Id 117 (UpdatedDate < DateAdded) se rechaza.

Recalcula el resumen esperado de la sección 3.5 con estas reglas (sin "~"). Actualiza la fila 01 de la bitácora en ia/README.md con estas decisiones y sus porqués, y registra en ia/prompts/01-auditoria.md que yo corregí los puntos 1-3.
````
