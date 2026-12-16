import { IsNotEmpty, IsString } from 'class-validator';

// Nombre de campo "username" tomado literalmente del PDF (§7), aunque el
// valor sea un correo — cambio pedido por el desarrollador en ia/planes/02-plan.md.
export class LoginDto {
  @IsString({ message: 'username debe ser un texto.' })
  @IsNotEmpty({ message: 'username es obligatorio.' })
  username!: string;

  @IsString({ message: 'password debe ser un texto.' })
  @IsNotEmpty({ message: 'password es obligatorio.' })
  password!: string;
}
