import { registerDecorator, ValidationOptions } from 'class-validator';
import { isUpcCheckDigitValid, isUpcFormatValid } from '../../seed/validators';

/**
 * Reutiliza las mismas reglas de UPC del seed (ia/planes/01-analisis.md):
 * exactamente 12 dígitos y dígito verificador UPC-A válido. A diferencia del
 * CSV, acá no se tolera espacio alrededor: es una API nueva, no un archivo
 * heredado, así que se exige un valor ya limpio.
 */
export function IsValidUpc(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isValidUpc',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isUpcFormatValid(value) && isUpcCheckDigitValid(value);
        },
        defaultMessage(): string {
          return 'upcCode debe tener 12 dígitos numéricos con un dígito verificador UPC-A válido.';
        },
      },
    });
  };
}
