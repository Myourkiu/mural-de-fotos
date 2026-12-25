import { SetMetadata } from '@nestjs/common'

export const IS_PUBLIC = 'isPublic'

/** Abre a rota para quem não entrou. Sem esta marca, toda rota exige token. */
export const Public = () => SetMetadata(IS_PUBLIC, true)
