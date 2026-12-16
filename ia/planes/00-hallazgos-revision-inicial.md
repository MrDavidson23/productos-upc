# 00 · Hallazgos de la revisión inicial

## Requisitos problemáticos de la especificación

| # | Requisito | Riesgo | Decisión |
|---|---|---|---|
| 1 | El Front envía `X-Jwt-Secret` y la API firma y valida con ese secreto | **Crítico**: cualquiera puede generar un token `admin` con su propio secreto; `NEXT_PUBLIC_*` expone el secreto en el bundle | Secreto solo en el servidor; el header se ignora |
| 2 | Contraseñas legibles desde la BD | Texto plano | Hash bcrypt; soporte usa un reseteo |
| 3 | Token sin expiración | Un token robado sirve para siempre | `JWT_EXPIRES_IN` (el `.env.example` ya dice 1h y contradice al PDF) |
| 4 | `GET /auth/login?username&password` | Credenciales en logs, historial y proxies | `POST /auth/login` con body |
| 5 | 401 que distingue "usuario no existe" de "contraseña incorrecta" | Enumeración de usuarios | Mensaje genérico |
| 6 | `GET /products/:id/delete` | GET con efectos (crawlers, prefetch, CSRF) | `DELETE /products/:id` |
| 7 | Token en el body para POST/PUT/DELETE | No estándar, inconsistente | `Authorization: Bearer` en todo |
| 8 | Error 500 con el mensaje técnico completo | Fuga de información interna | Mensaje genérico + `traceId`; detalle en el log |
| 9 | El Front envía `DateAdded/AddedBy/UpdatedDate/ModifiedBy` | Auditoría falsificable | La calcula la API (token + hora del servidor) |
| 10 | El Front descarga todo el catálogo para validar el UPC | No escala, condición de carrera | `UNIQUE` en la BD + 409; validación previa opcional en el Front |
| 11 | CORS desde cualquier origen | Superficie innecesaria | Solo `http://localhost:3001` |
| 12 | `/load` sin token | Cualquiera puede ejecutar la carga | Comando CLI `npm run seed` |
| 13 | Token en `localStorage` | Riesgo ante XSS | Se acepta para la prueba y se documenta; lo ideal es una cookie httpOnly |
| 14 | UpcCode como campo numérico | Pierde ceros iniciales (`010433218194` → `10433218194`) | `CHAR(12)` + `CHECK ^\d{12}$` |

## Problemas en `data/productos.csv` (120 filas de datos)

| Línea | Id | Problema |
|---|---|---|
| 3 y 17 | 2 | Fila duplicada exacta |
| 10 y 11 | 9 / 101 | Mismo UPC `731135748917` |
| 32 | 103 | UPC de 11 dígitos (cero inicial perdido; choca con 102 si es numérico) |
| 39 | 104 | `4.24E+11`: notación científica de Excel, irrecuperable |
| 45 | 105 | `32871O122691`: letra O en lugar de cero |
| 49 | 106 | Dígito verificador UPC-A inválido (el único del archivo) |
| 54 | 107 | Espacios alrededor del UPC |
| 59 y 96 | 50 | Id repetido para dos productos distintos |
| 62 | 108 | Códigos en minúscula (`lac`, `lac-yog`) |
| 67 / 72 | 109 / 110 | Comas y comillas escapadas dentro del campo (requiere un parser real) |
| 76 | 111 | Descripción vacía |
| 81 | 112 | Categoría `BEB` con subcategoría `LAC-LEC` |
| 86 | 113 | Categoría vacía (deducible del prefijo `LIM-PAP`) |
| 91 | 114 | Subcategoría vacía |
| 101 | 115 | Fecha inexistente `2026-02-30` |
| 106 | 116 | Fecha no ISO `15/03/2026 10:00` |
| 111 | 117 | `UpdatedDate` anterior a `DateAdded` |
| 116 | 118 | Coma sin comillas en la descripción: 10 columnas |

## Contradicción central y propuesta
"Cargar todas las filas tal como vienen" frente a "UPC único y obligatorio" y "la subcategoría pertenece a la categoría".

**Propuesta:** tabla de staging que guarda el 100% de las filas crudas (línea, contenido, estado, motivo). Las correcciones seguras se aplican automáticamente (trim, mayúsculas, categoría deducida del prefijo). Lo irrecuperable se rechaza con motivo. La carga es idempotente (upsert por `upc_code`; staging por hash del archivo + línea) y al final muestra un resumen con categorías, subcategorías, productos cargados, corregidos y rechazados.

## Otros supuestos
- Las categorías solo traen código; se asignan nombres (BEB=Bebidas, LAC=Lácteos, SNK=Snacks, PAN=Panadería, LIM=Limpieza).
- El `.env` se versiona porque lo pide la prueba (solo valores de desarrollo).
- Carpeta `ia/planes/` en minúscula, como indica el PDF (el correo dice `Planes/`).
