import { IsOptional, IsString } from 'class-validator'

export class ListPhotosDto {
  @IsOptional()
  @IsString({ message: 'O cursor não é válido.' })
  cursor?: string
}
