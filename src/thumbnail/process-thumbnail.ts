import sharp from 'sharp'
import { originalKey, thumbnailKey } from '../photos/photo-files'
import type { PhotosRepository } from '../photos/photos.repository'
import type { ThumbnailMessage } from '../queue/thumbnail-queue'
import type { FileStorage } from '../storage/file-storage'

const WIDTH = 400

/** O formato de verdade, e não o que a pessoa declarou. O sharp também abriria SVG, que é código. */
const FORMATS = ['jpeg', 'png', 'webp']

interface Pieces {
  photos: PhotosRepository
  storage: FileStorage
}

/**
 * Gera a miniatura de uma foto. Não conhece o Nest nem a fila: hoje quem chama é a fila local; depois,
 * a Lambda. Pode rodar duas vezes com a mesma mensagem, porque a SQS pode entregar repetido.
 */
export async function processThumbnail({ photoId }: ThumbnailMessage, { photos, storage }: Pieces): Promise<void> {
  const photo = await photos.findById(photoId)
  if (!photo) return

  const thumbnail = await resize(await storage.read(originalKey(photo.ownerId, photoId)))
  await storage.write(thumbnailKey(photoId), thumbnail, 'image/webp')

  // A foto pode ter sido apagada enquanto a miniatura era feita: ninguém mais apagaria este arquivo.
  if (!(await photos.updateStatus(photoId, 'ready'))) await storage.delete(thumbnailKey(photoId))
}

/** Depois da última tentativa. A foto continua no mural, sem miniatura. */
export async function markThumbnailFailed({ photoId }: ThumbnailMessage, { photos }: Pick<Pieces, 'photos'>) {
  await photos.updateStatus(photoId, 'failed')
}

async function resize(original: Buffer): Promise<Buffer> {
  const image = sharp(original)
  const { format } = await image.metadata()
  if (!FORMATS.includes(format)) throw new Error(`Formato de foto não aceito: ${format}`)
  // `rotate` sem ângulo aplica a rotação que o celular grava na foto.
  return image.rotate().resize({ width: WIDTH, withoutEnlargement: true }).webp().toBuffer()
}
