/**
 * Toda fecha que la API (y la carga inicial) lee o escribe usa exactamente
 * `YYYY-MM-DDTHH:mm:ssZ`, sin milisegundos (cambio pedido por el desarrollador
 * en ia/planes/02-plan.md). Centralizado acá para no repetir el formateo ni la
 * validación en cada lugar que toca una fecha.
 */

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** Formatea una fecha a ISO 8601 UTC sin milisegundos, p. ej. 2026-01-15T14:30:00Z. */
export function toIsoSeconds(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Parsea una fecha que debe venir exactamente en `ISO_DATE_REGEX`. Devuelve
 * `null` si el formato no coincide o si la fecha no existe (p. ej. 30 de
 * febrero: `Date` la "normaliza" en vez de rechazarla, así que se valida
 * también que los campos resultantes coincidan con los de entrada).
 */
export function parseIsoDateStrict(value: string): Date | null {
  if (!ISO_DATE_REGEX.test(value)) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return toIsoSeconds(date) === value ? date : null;
}
