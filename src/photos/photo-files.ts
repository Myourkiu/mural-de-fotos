export const MAX_PHOTO_BYTES = 10 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** O caminho leva o dono: só se registra um arquivo que a própria pessoa enviou. */
export const originalKey = (ownerId: string, photoId: string) => `originals/${ownerId}/${photoId}`
export const thumbnailKey = (photoId: string) => `thumbnails/${photoId}.webp`
