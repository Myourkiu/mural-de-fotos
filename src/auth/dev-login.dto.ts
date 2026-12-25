import { Transform } from 'class-transformer'
import { IsEmail } from 'class-validator'

export class DevLoginDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Escreva um e-mail válido.' })
  email!: string
}
