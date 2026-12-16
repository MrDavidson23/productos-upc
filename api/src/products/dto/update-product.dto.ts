import { CreateProductDto } from './create-product.dto';

// PUT /products/:id reemplaza el producto completo (ia/planes/02-plan.md: se
// eligió solo PUT, no PATCH), así que el body exige los mismos campos que al
// crear. Clase separada para que el contrato de cada endpoint quede explícito
// aunque hoy sea idéntico.
export class UpdateProductDto extends CreateProductDto {}
