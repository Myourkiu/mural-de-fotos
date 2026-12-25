import { Transform } from 'class-transformer'
import { IsString, IsUUID, Length } from 'class-validator'

export class RegisterPhotoDto {
  // O UUID vale em maiúsculas, mas seria outro id para o banco e o mesmo arquivo para o disco do Windows.
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsUUID(undefined, { message: 'O id da foto não é válido.' })
  photoId!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Escreva uma legenda.' })
  @Length(1, 200, { message: 'A legenda precisa ter de 1 a 200 letras.' })
  caption!: string
}
