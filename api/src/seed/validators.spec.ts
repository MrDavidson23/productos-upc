import { isUpcCheckDigitValid } from './validators';

describe('isUpcCheckDigitValid', () => {
  it('acepta un UPC-A válido', () => {
    expect(isUpcCheckDigitValid('036000291452')).toBe(true);
  });

  it('rechaza el Id 106 de data/productos.csv (600133890832), que falla el dígito verificador', () => {
    // Confirmado en ia/planes/01-analisis.md: es el único de las 118 filas
    // con forma válida de 12 dígitos que falla el checksum UPC-A.
    expect(isUpcCheckDigitValid('600133890832')).toBe(false);
  });
});
