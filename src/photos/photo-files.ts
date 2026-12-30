export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * A espera: onde a foto fica entre o envio e o registro. Separada, para o S3 poder apagar sozinho o que
 * ninguém registrou. O caminho leva o dono: só se registra um arquivo que a própria pessoa enviou.
 */
export const uploadKey = (ownerId: string, photoId: string) => `uploads/${ownerId}/${photoId}`
export const originalKey = (ownerId: string, photoId: string) => `originals/${ownerId}/${photoId}`
export const thumbnailKey = (photoId: string) => `thumbnails/${photoId}.webp`
