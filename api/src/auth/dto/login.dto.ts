import { IsNotEmpty, IsString } from 'class-validator';

// Nombre de campo "username" tomado literalmente del PDF (§7), aunque el
// valor sea un correo — cambio pedido por el desarrollador en ia/planes/02-plan.md.
// La validación con class-validator no se activa todavía: el ValidationPipe
// global es del paso 6 (ia/planes/02-plan.md).
export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
