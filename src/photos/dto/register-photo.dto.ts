import { Transform } from 'class-transformer'
import { IsString, IsUUID, Length } from 'class-validator'

export class RegisterPhotoDto {
  @IsUUID(undefined, { message: 'O id da foto não é válido.' })
  photoId!: string

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Escreva uma legenda.' })
  @Length(1, 200, { message: 'A legenda precisa ter de 1 a 200 letras.' })
  caption!: string
}
