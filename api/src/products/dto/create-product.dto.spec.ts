import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create-product.dto';

const VALID_BODY = {
  upcCode: '036000291452', // UPC-A real, dígito verificador correcto
  upcDescription: 'Producto de prueba',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-ENE',
};

describe('CreateProductDto', () => {
  it('acepta un body completo y válido', async () => {
    const dto = plainToInstance(CreateProductDto, VALID_BODY);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rechaza un body sin upcCode, categoryCode ni subCategoryCode', async () => {
    const dto = plainToInstance(CreateProductDto, { upcDescription: 'Solo la descripción' });
    const errors = await validate(dto);
    const properties = errors.map((error) => error.property);

    expect(properties).toEqual(expect.arrayContaining(['upcCode', 'categoryCode', 'subCategoryCode']));
  });

  it('rechaza un upcCode con dígito verificador UPC-A inválido', async () => {
    // Id 106 de data/productos.csv: 12 dígitos, pero el dígito verificador no da (ia/planes/01-analisis.md).
    const dto = plainToInstance(CreateProductDto, { ...VALID_BODY, upcCode: '600133890832' });
    const errors = await validate(dto);
    const upcCodeError = errors.find((error) => error.property === 'upcCode');

    expect(upcCodeError).toBeDefined();
  });
});
