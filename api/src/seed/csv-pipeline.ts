/**
 * Pipeline puro (sin I/O, sin Prisma) que decide, fila por fila, qué pasa con
 * cada línea de data/productos.csv: a qué estado de staging va y, si es `OK`,
 * los datos listos para upsertear en el catálogo. Reglas: ia/planes/01-analisis.md §3.
 *
 * Nunca se "adivina" nada: todo lo que no pasa una regla se rechaza con un
 * motivo. Lo único que se corrige es normalización segura (trim + mayúsculas
 * en los códigos, trim del UPC) — ver `validators.ts`.
 */
import { parse } from 'csv-parse/sync';
import {
  isUpcCheckDigitValid,
  isUpcFormatValid,
  normalizeCode,
  normalizeUpc,
  parseIsoDateStrict,
} from './validators';

export const EXPECTED_HEADERS = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

type Header = (typeof EXPECTED_HEADERS)[number];
type RawRecord = Record<Header, string>;

export type StagingStatus =
  | 'OK'
  | 'DUPLICADO_EXACTO'
  | 'UPC_CONFLICTO'
  | 'ERROR_FORMATO'
  | 'ERROR_VALIDACION';

export interface StagingRecord {
  sourceLine: number;
  rawContent: Record<string, unknown>;
  status: StagingStatus;
  reason: string | null;
}

/** Fila que pasó todas las reglas y está lista para entrar al catálogo. */
export interface CatalogProductInput {
  sourceLine: number;
  /** Columna `Id` del CSV (no el número de línea): solo trazabilidad, puede repetirse. */
  csvId: number;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  addedBy: string;
  updatedDate: Date;
  modifiedBy: string;
}

export interface PipelineResult {
  totalDataRows: number;
  staging: StagingRecord[];
  products: CatalogProductInput[];
}

export function processCsv(rawCsv: string): PipelineResult {
  const rows: string[][] = parse(rawCsv, {
    relax_column_count: true,
    skip_empty_lines: true,
  });

  const [header, ...dataRows] = rows;
  if (EXPECTED_HEADERS.join(',') !== header.join(',')) {
    throw new Error(
      `Encabezado inesperado en el CSV. Se esperaba [${EXPECTED_HEADERS.join(', ')}] y se encontró [${header.join(', ')}].`,
    );
  }

  const staging: StagingRecord[] = [];
  const products: CatalogProductInput[] = [];

  // "Primera fila válida gana" para ambas reglas de conflicto (ia/planes/01-analisis.md §4.3):
  // a qué categoría pertenece cada subcategoría, y qué fila es dueña de cada UpcCode.
  const subcategoryOwner = new Map<string, string>(); // subCategoryCode -> categoryCode
  const upcOwner = new Map<string, { sourceLine: number; raw: string[] }>(); // upcCode -> primera fila

  dataRows.forEach((fields, index) => {
    const sourceLine = index + 2; // la línea 1 es el encabezado

    if (fields.length !== EXPECTED_HEADERS.length) {
      staging.push({
        sourceLine,
        rawContent: { fields },
        status: 'ERROR_FORMATO',
        reason: `Se esperaban ${EXPECTED_HEADERS.length} columnas y llegaron ${fields.length} (coma sin comillas en algún campo de texto).`,
      });
      return;
    }

    const record = Object.fromEntries(
      EXPECTED_HEADERS.map((headerName, i) => [headerName, fields[i]]),
    ) as RawRecord;
    const rawContent: Record<string, unknown> = record;

    const missingField = EXPECTED_HEADERS.find((headerName) => record[headerName].trim() === '');
    if (missingField) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `${missingField} es obligatorio y llegó vacío.`,
      });
      return;
    }

    const upc = normalizeUpc(record.UpcCode);
    if (!isUpcFormatValid(upc)) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `UpcCode "${record.UpcCode}" no son 12 dígitos numéricos.`,
      });
      return;
    }
    if (!isUpcCheckDigitValid(upc)) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `UpcCode "${upc}" no pasa el dígito verificador UPC-A.`,
      });
      return;
    }

    const dateAdded = parseIsoDateStrict(record.DateAdded);
    if (!dateAdded) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `DateAdded "${record.DateAdded}" no es una fecha ISO 8601 válida.`,
      });
      return;
    }
    const updatedDate = parseIsoDateStrict(record.UpdatedDate);
    if (!updatedDate) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `UpdatedDate "${record.UpdatedDate}" no es una fecha ISO 8601 válida.`,
      });
      return;
    }
    if (updatedDate.getTime() < dateAdded.getTime()) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `UpdatedDate (${record.UpdatedDate}) es anterior a DateAdded (${record.DateAdded}).`,
      });
      return;
    }

    const categoryCode = normalizeCode(record.CategoryCode);
    const subCategoryCode = normalizeCode(record.SubCategoryCode);
    const owningCategory = subcategoryOwner.get(subCategoryCode);
    if (owningCategory === undefined) {
      subcategoryOwner.set(subCategoryCode, categoryCode);
    } else if (owningCategory !== categoryCode) {
      staging.push({
        sourceLine,
        rawContent,
        status: 'ERROR_VALIDACION',
        reason: `SubCategoryCode "${subCategoryCode}" ya pertenece a la categoría "${owningCategory}" (primera fila que la usó); esta fila trae CategoryCode "${categoryCode}".`,
      });
      return;
    }

    const previousOwner = upcOwner.get(upc);
    if (previousOwner) {
      const isExactDuplicate = fields.every((value, i) => value === previousOwner.raw[i]);
      staging.push({
        sourceLine,
        rawContent,
        status: isExactDuplicate ? 'DUPLICADO_EXACTO' : 'UPC_CONFLICTO',
        reason: isExactDuplicate
          ? `Fila idéntica a la línea ${previousOwner.sourceLine} (mismo UpcCode y mismo contenido); no se vuelve a cargar.`
          : `UpcCode "${upc}" ya fue usado por la línea ${previousOwner.sourceLine} con otro contenido; esta fila no se carga.`,
      });
      return;
    }
    upcOwner.set(upc, { sourceLine, raw: fields });

    staging.push({ sourceLine, rawContent, status: 'OK', reason: null });
    products.push({
      sourceLine,
      csvId: Number(record.Id),
      upcCode: upc,
      upcDescription: record.UpcDescription,
      categoryCode,
      subCategoryCode,
      dateAdded,
      addedBy: record.AddedBy,
      updatedDate,
      modifiedBy: record.ModifiedBy,
    });
  });

  return { totalDataRows: dataRows.length, staging, products };
}
