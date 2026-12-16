import { IsNotEmpty, IsString } from 'class-validator';
import { IsValidUpc } from '../validators/is-valid-upc.decorator';

// dateAdded/addedBy/updatedDate/modifiedBy no se declaran a propósito: el
// ValidationPipe global (whitelist: true) los descarta si llegan en el body;
// la API los calcula siempre desde @CurrentUser() y la hora del servidor
// (/CLAUDE.md, ia/planes/01-analisis.md #11).
export class CreateProductDto {
  @IsString({ message: 'upcCode debe ser un texto.' })
  @IsValidUpc()
  upcCode!: string;

  @IsString({ message: 'upcDescription debe ser un texto.' })
  @IsNotEmpty({ message: 'upcDescription es obligatorio.' })
  upcDescription!: string;

  // Se valida que exista y pertenezca a categoryCode en ProductsService
  // (requiere consultar el catálogo, no es una regla de forma del DTO).
  @IsString({ message: 'categoryCode debe ser un texto.' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio.' })
  categoryCode!: string;

  @IsString({ message: 'subCategoryCode debe ser un texto.' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio.' })
  subCategoryCode!: string;
}
