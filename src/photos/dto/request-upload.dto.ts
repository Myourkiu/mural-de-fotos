import { IsIn, IsInt, Min } from 'class-validator'
import { PHOTO_TYPES } from '../photo-files'

export class RequestUploadDto {
  @IsIn(PHOTO_TYPES, { message: 'Envie uma foto JPEG, PNG ou WebP.' })
  contentType!: string

  @IsInt({ message: 'O tamanho da foto precisa ser um número inteiro de bytes.' })
  @Min(1, { message: 'A foto está vazia.' })
  size!: number
}
