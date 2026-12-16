#!/usr/bin/env python3
"""Auditoria fila por fila de data/productos.csv (solo lectura, no modifica nada)."""
import csv
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

PATH = sys.argv[1] if len(sys.argv) > 1 else "data/productos.csv"

EXPECTED_COLS = ["Id", "UpcDescription", "UpcCode", "CategoryCode", "SubCategoryCode",
                  "DateAdded", "UpdatedDate", "AddedBy", "ModifiedBy"]
ISO_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$")


def upca_check_digit_ok(upc12: str) -> bool:
    """Valida el digito verificador UPC-A (ultimo digito) sobre los 12 digitos."""
    digits = [int(c) for c in upc12]
    payload, check = digits[:11], digits[11]
    odd_sum = sum(payload[0::2])   # posiciones 1,3,5,7,9,11 (1-indexed) -> impares
    even_sum = sum(payload[1::2])  # posiciones 2,4,6,8,10
    total = odd_sum * 3 + even_sum
    calc_check = (10 - (total % 10)) % 10
    return calc_check == check


def parse_iso(s):
    if not s or not ISO_RE.match(s):
        return None
    try:
        return datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    except ValueError:
        return None  # p.ej. 2026-02-30 (dia invalido) -> strptime lo rechaza


with open(PATH, newline="", encoding="utf-8") as f:
    raw_lines = f.read().splitlines()

rows = []
with open(PATH, newline="", encoding="utf-8") as f:
    reader = csv.reader(f)
    header = next(reader)
    header_ok = header == EXPECTED_COLS
    for i, row in enumerate(reader, start=2):  # linea 1 es el header
        rows.append((i, row))

print(f"Archivo: {PATH}")
print(f"Encabezado esperado: {EXPECTED_COLS}")
print(f"Encabezado leido:    {header}")
print(f"Encabezado OK: {header_ok}")
print(f"Total filas de datos (segun parser csv): {len(rows)}")
print(f"Total lineas fisicas (incluye header): {len(raw_lines)}")
print()

problems = defaultdict(list)  # categoria -> lista de (linea, detalle)
ids_seen = defaultdict(list)
upc_seen = defaultdict(list)
parsed_records = []

for lineno, row in rows:
    detail = {"lineno": lineno, "raw": row}

    if len(row) != len(EXPECTED_COLS):
        problems["columnas_mal_formadas"].append(
            (lineno, f"{len(row)} columnas en vez de {len(EXPECTED_COLS)} -> {row}")
        )
        parsed_records.append({**detail, "valid_shape": False})
        continue

    rec = dict(zip(EXPECTED_COLS, row))
    parsed_records.append({**detail, "valid_shape": True, "rec": rec})

    _id = rec["Id"].strip()
    desc = rec["UpcDescription"]
    upc_raw = rec["UpcCode"]
    upc = upc_raw.strip()
    cat = rec["CategoryCode"].strip()
    subcat = rec["SubCategoryCode"].strip()
    date_added_raw = rec["DateAdded"]
    updated_date_raw = rec["UpdatedDate"]
    added_by = rec["AddedBy"].strip()
    modified_by = rec["ModifiedBy"].strip()

    if not _id:
        problems["id_vacio"].append((lineno, "Id vacio"))
    else:
        ids_seen[_id].append(lineno)

    if not desc.strip():
        problems["descripcion_vacia"].append((lineno, f"UpcDescription vacio (Id={_id})"))

    if not upc:
        problems["upc_vacio"].append((lineno, f"UpcCode vacio (Id={_id})"))
    else:
        if upc_raw != upc_raw.strip():
            problems["upc_con_espacios"].append(
                (lineno, f"UpcCode con espacios: {upc_raw!r} (Id={_id})")
            )
        if not upc.isdigit():
            problems["upc_caracteres_invalidos"].append(
                (lineno, f"UpcCode no es solo digitos: {upc!r} (Id={_id})")
            )
        else:
            if len(upc) != 12:
                problems["upc_longitud_invalida"].append(
                    (lineno, f"UpcCode con {len(upc)} digitos (se esperan 12): {upc!r} (Id={_id})")
                )
                if len(upc) < 12:
                    problems["upc_ceros_a_la_izquierda_perdidos"].append(
                        (lineno, f"UpcCode {upc!r} parece tener ceros a la izquierda perdidos (Id={_id})")
                    )
            else:
                if not upca_check_digit_ok(upc):
                    problems["upc_digito_verificador_invalido"].append(
                        (lineno, f"UpcCode {upc!r} falla el digito verificador UPC-A (Id={_id})")
                    )
        upc_seen[upc].append(lineno)

    if not cat:
        problems["categoria_vacia"].append((lineno, f"CategoryCode vacio (Id={_id})"))
    elif cat != cat.upper():
        problems["categoria_minuscula"].append((lineno, f"CategoryCode en minuscula: {cat!r} (Id={_id})"))

    if not subcat:
        problems["subcategoria_vacia"].append((lineno, f"SubCategoryCode vacio (Id={_id})"))
    elif subcat != subcat.upper():
        problems["subcategoria_minuscula"].append((lineno, f"SubCategoryCode en minuscula: {subcat!r} (Id={_id})"))

    da = parse_iso(date_added_raw)
    ud = parse_iso(updated_date_raw)
    if da is None:
        problems["fecha_invalida"].append((lineno, f"DateAdded invalida/no-ISO: {date_added_raw!r} (Id={_id})"))
    if ud is None:
        problems["fecha_invalida"].append((lineno, f"UpdatedDate invalida/no-ISO: {updated_date_raw!r} (Id={_id})"))
    if da is not None and ud is not None and ud < da:
        problems["updated_antes_que_added"].append(
            (lineno, f"UpdatedDate {updated_date_raw} < DateAdded {date_added_raw} (Id={_id})")
        )

    if not added_by:
        problems["added_by_vacio"].append((lineno, f"AddedBy vacio (Id={_id})"))
    if not modified_by:
        problems["modified_by_vacio"].append((lineno, f"ModifiedBy vacio (Id={_id})"))

for _id, lns in ids_seen.items():
    if len(lns) > 1:
        problems["id_duplicado"].append((lns[0], f"Id={_id} aparece en lineas {lns}"))

for upc, lns in upc_seen.items():
    if len(lns) > 1:
        problems["upc_duplicado"].append((lns[0], f"UpcCode={upc!r} aparece en lineas {lns}"))

# Subcategoria vs categoria: la categoria "canonica" de cada subcategoria es la mas
# frecuente entre todas las filas; se marcan las filas que se desvian de esa mayoria.
subcat_to_categories = defaultdict(Counter)
for pr in parsed_records:
    if not pr.get("valid_shape"):
        continue
    rec = pr["rec"]
    cat = rec["CategoryCode"].strip().upper()
    subcat = rec["SubCategoryCode"].strip().upper()
    if cat and subcat:
        subcat_to_categories[subcat][cat] += 1

canonical_category = {s: c.most_common(1)[0][0] for s, c in subcat_to_categories.items()}

for pr in parsed_records:
    if not pr.get("valid_shape"):
        continue
    lineno = pr["lineno"]
    rec = pr["rec"]
    _id = rec["Id"].strip()
    cat = rec["CategoryCode"].strip().upper()
    subcat = rec["SubCategoryCode"].strip().upper()
    if not cat or not subcat:
        continue  # ya reportado como categoria_vacia / subcategoria_vacia
    esperado = canonical_category.get(subcat)
    if esperado is not None and cat != esperado:
        problems["subcategoria_no_pertenece_a_categoria"].append(
            (lineno, f"SubCategoryCode={subcat!r} pertenece a CategoryCode={esperado!r} segun el resto del archivo, "
                     f"pero esta fila trae CategoryCode={cat!r} (Id={_id})")
        )

order = [
    "columnas_mal_formadas", "id_vacio", "id_duplicado", "descripcion_vacia",
    "upc_vacio", "upc_con_espacios", "upc_caracteres_invalidos", "upc_longitud_invalida",
    "upc_ceros_a_la_izquierda_perdidos", "upc_digito_verificador_invalido", "upc_duplicado",
    "categoria_vacia", "categoria_minuscula", "subcategoria_vacia", "subcategoria_minuscula",
    "subcategoria_no_pertenece_a_categoria", "fecha_invalida", "updated_antes_que_added",
    "added_by_vacio", "modified_by_vacio",
]

total_problem_rows = set()
for key in order:
    items = problems.get(key, [])
    print(f"## {key} ({len(items)})")
    for lineno, detail in items:
        total_problem_rows.add(lineno)
        print(f"  L{lineno}: {detail}")
    print()

print(f"RESUMEN: {len(total_problem_rows)} lineas con al menos un problema detectado, de {len(rows)} filas de datos.")
