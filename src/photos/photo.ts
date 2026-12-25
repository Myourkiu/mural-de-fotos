export type PhotoStatus = 'processing' | 'ready' | 'failed'

export interface Photo {
  id: string
  ownerId: string
  caption: string
  contentType: string
  /** Como está a miniatura. A foto aparece no mural em qualquer estado. */
  status: PhotoStatus
  /** Data em ISO 8601. */
  createdAt: string
}
