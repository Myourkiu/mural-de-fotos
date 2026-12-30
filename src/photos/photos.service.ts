import { randomUUID } from 'node:crypto'
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common'
import type { AuthUser } from '../auth/current-user.decorator'
import { THUMBNAIL_QUEUE, type ThumbnailQueue } from '../queue/thumbnail-queue'
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage'
import type { Photo } from './photo'
import { MAX_PHOTO_BYTES, originalKey, thumbnailKey, uploadKey } from './photo-files'
import { PHOTOS_REPOSITORY, type PageStart, type PhotosRepository } from './photos.repository'

const PAGE_SIZE = 20

const notFound = () => new NotFoundException('Foto não encontrada.')
const tooLarge = () => new PayloadTooLargeException('A foto pode ter até 10 MB.')

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name)

  constructor(
    @Inject(PHOTOS_REPOSITORY) private readonly photos: PhotosRepository,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    @Inject(THUMBNAIL_QUEUE) private readonly thumbnails: ThumbnailQueue,
  ) {}

  async requestUpload(user: AuthUser, contentType: string, size: number) {
    if (size > MAX_PHOTO_BYTES) throw tooLarge()
    const photoId = randomUUID()
    return { photoId, uploadUrl: await this.storage.createUploadUrl(uploadKey(user.id, photoId), contentType) }
  }

  async register(user: AuthUser, photoId: string, caption: string) {
    // Pedido repetido: devolve a que já existe, sem criar outra nem mexer no arquivo.
    const existing = await this.photos.findById(photoId)
    if (existing) return this.registeredView(user, existing)

    // Sai da espera antes de ser conferida: a URL de envio, ainda no prazo, já não alcança o arquivo.
    const key = originalKey(user.id, photoId)
    await this.storage.move(uploadKey(user.id, photoId), key)
    const file = await this.storage.stat(key)
    if (!file) throw notFound()
    // O tamanho declarado no pedido da URL pode ser mentira, e a URL do S3 não limita o envio.
    if (file.size > MAX_PHOTO_BYTES) {
      await this.storage.delete(key)
      throw tooLarge()
    }

    const photo: Photo = {
      id: photoId,
      ownerId: user.id,
      caption,
      contentType: file.contentType,
      status: 'processing',
      createdAt: new Date().toISOString(),
    }
    if (await this.photos.create(photo)) {
      await this.thumbnails.send({ photoId })
      return this.toView(user, photo)
    }

    // Outro pedido igual chegou junto e registrou primeiro.
    return this.registeredView(user, await this.photos.findById(photoId))
  }

  async list(user: AuthUser, cursor?: string) {
    const after = cursor === undefined ? undefined : decodeCursor(cursor)
    // Pede uma a mais para saber se há outra página.
    const found = await this.photos.list(PAGE_SIZE + 1, after)
    const page = found.slice(0, PAGE_SIZE)
    return {
      items: await Promise.all(page.map((photo) => this.toView(user, photo))),
      nextCursor: found.length > PAGE_SIZE ? encodeCursor(page[page.length - 1]) : null,
    }
  }

  async delete(user: AuthUser, id: string): Promise<void> {
    if (!(await this.photos.deleteOwned(id, user.id))) throw notFound()

    // O registro sai primeiro: se um arquivo falhar, sobra um sem dono, e não uma foto quebrada no mural.
    const keys = [originalKey(user.id, id), thumbnailKey(id)]
    const results = await Promise.allSettled(keys.map((key) => this.storage.delete(key)))
    results.forEach((result, index) => {
      if (result.status === 'rejected') this.logger.error(`Arquivo sem dono: ${keys[index]} (${result.reason})`)
    })
  }

  private registeredView(user: AuthUser, photo: Photo | null) {
    if (photo?.ownerId !== user.id) throw notFound()
    return this.toView(user, photo)
  }

  /** O que a tela recebe. O e-mail do dono não vai junto: basta saber se a foto é de quem pediu. */
  private async toView(user: AuthUser, photo: Photo) {
    const { id, caption, status, createdAt, ownerId } = photo
    return {
      id,
      caption,
      status,
      createdAt,
      mine: ownerId === user.id,
      photoUrl: await this.storage.createDownloadUrl(originalKey(ownerId, id)),
      thumbnailUrl: status === 'ready' ? await this.storage.createDownloadUrl(thumbnailKey(id)) : null,
    }
  }
}

const encodeCursor = ({ createdAt, id }: PageStart) =>
  Buffer.from(JSON.stringify([createdAt, id])).toString('base64url')

function decodeCursor(cursor: string): PageStart {
  try {
    const [createdAt, id] = JSON.parse(Buffer.from(cursor, 'base64url').toString())
    if (typeof createdAt === 'string' && typeof id === 'string') return { createdAt, id }
  } catch {
    // Cai no erro abaixo, igual a um cursor com o formato errado.
  }
  throw new BadRequestException('O cursor não é válido.')
}
