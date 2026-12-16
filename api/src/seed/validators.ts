/**
 * Normalización "segura" y validaciones de una fila del CSV, tal como las
 * decidió el desarrollador en ia/planes/01-analisis.md §3.2/§3.3:
 *   - Sólo se normaliza lo que no cambia el significado del dato: trim +
 *     mayúsculas en los códigos, trim del UPC. Nada más se corrige (no se
 *     deducen categorías vacías, no se arregla una letra por un dígito, etc.).
 *   - Todo lo demás que no pase las reglas de abajo se rechaza con un motivo,
 *     nunca se adivina.
 */
import { ISO_DATE_REGEX, parseIsoDateStrict } from '../common/utils/iso-date.util';

const UPC_DIGITS_REGEX = /^\d{12}$/;

export function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeUpc(value: string): string {
  return value.trim();
}

/** Longitud y caracteres: exactamente 12 dígitos (nunca ceros a la izquierda perdidos, nunca letras). */
export function isUpcFormatValid(upc: string): boolean {
  return UPC_DIGITS_REGEX.test(upc);
}

/**
 * Dígito verificador UPC-A (el último de los 12 dígitos). Ver
 * ia/planes/scripts/audit_csv.py, de donde se portó este cálculo 1:1.
 */
export function isUpcCheckDigitValid(upc12: string): boolean {
  const digits = upc12.split('').map(Number);
  const payload = digits.slice(0, 11);
  const check = digits[11];
  const oddSum = payload.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0);
  const evenSum = payload.filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0);
  const total = oddSum * 3 + evenSum;
  const calculatedCheck = (10 - (total % 10)) % 10;
  return calculatedCheck === check;
}

export { ISO_DATE_REGEX, parseIsoDateStrict };
