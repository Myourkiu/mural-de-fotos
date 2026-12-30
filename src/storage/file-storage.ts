export const FILE_STORAGE = Symbol('FILE_STORAGE')

export interface FileInfo {
  size: number
  contentType: string
}

/** Onde ficam as fotos e miniaturas: uma pasta no disco ou um bucket do S3. */
export interface FileStorage {
  /** URL temporária que deixa enviar um arquivo desse tipo, sem token. */
  createUploadUrl(key: string, contentType: string): Promise<string>
  /** URL temporária que deixa ver o arquivo, sem token. */
  createDownloadUrl(key: string): Promise<string>
  /** Tamanho e tipo do arquivo, ou `null` se ele não existe. */
  stat(key: string): Promise<FileInfo | null>
  read(key: string): Promise<Buffer>
  write(key: string, content: Buffer, contentType: string): Promise<void>
  /** Muda o arquivo de lugar, com o tipo dele. Se ele não está em `from`, não faz nada. */
  move(from: string, to: string): Promise<void>
  /** Apagar o que não existe não é erro. */
  delete(key: string): Promise<void>
}
