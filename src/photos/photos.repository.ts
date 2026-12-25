import type { Photo, PhotoStatus } from './photo'

export const PHOTOS_REPOSITORY = Symbol('PHOTOS_REPOSITORY')

/** A última foto da página anterior. */
export type PageStart = Pick<Photo, 'createdAt' | 'id'>

/**
 * Os dados das fotos. Hoje é o SQLite; depois, o DynamoDB. Por isso só há o que ele faz bem: buscar
 * por id, listar por data e escrever com condição, numa operação só.
 */
export interface PhotosRepository {
  /** Devolve `false`, sem mudar nada, se o id já existe. */
  create(photo: Photo): Promise<boolean>
  findById(id: string): Promise<Photo | null>
  /** Da mais nova para a mais antiga, a partir da foto seguinte a `after`. */
  list(limit: number, after?: PageStart): Promise<Photo[]>
  /** Devolve `false` se a foto não existe mais. */
  updateStatus(id: string, status: PhotoStatus): Promise<boolean>
  /** Só apaga se for do dono. Devolve `false` se não existe ou é de outra pessoa. */
  deleteOwned(id: string, ownerId: string): Promise<boolean>
}
