export const THUMBNAIL_QUEUE = Symbol('THUMBNAIL_QUEUE')

export interface ThumbnailMessage {
  photoId: string
}

/** Quem pede miniaturas. Hoje a fila fica na memória; depois, na SQS. */
export interface ThumbnailQueue {
  /** Volta assim que a mensagem entra na fila, sem esperar a miniatura. */
  send(message: ThumbnailMessage): Promise<void>
}
