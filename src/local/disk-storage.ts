import { createHmac, timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { FileInfo, FileStorage } from '../storage/file-storage'

const URL_LIFETIME_MS = 5 * 60_000

/** Partes com letras, números, `-` e `_`, com no máximo um ponto no meio: nada de `..`, `\` ou `C:`. */
const SAFE_KEY = /^[\w-]+(\.[\w-]+)?(\/[\w-]+(\.[\w-]+)?)*$/

export interface SignedRequest {
  method: 'PUT' | 'GET'
  key: string
  expires: string
  signature: string
  /** Só no envio: o tipo também é assinado, para ninguém trocar uma foto por uma página. */
  contentType?: string
}

/** Faz o papel do S3 numa pasta do computador, com URLs assinadas pelo próprio back. */
export class DiskStorage implements FileStorage {
  constructor(
    private readonly root: string,
    private readonly secret: string,
  ) {}

  async createUploadUrl(key: string, contentType: string): Promise<string> {
    return this.signedUrl('PUT', key, contentType)
  }

  async createDownloadUrl(key: string): Promise<string> {
    return this.signedUrl('GET', key)
  }

  /** Diz se o pedido traz uma assinatura nossa, para este arquivo e esta ação, ainda no prazo. */
  isAllowed({ signature, ...request }: SignedRequest): boolean {
    const expected = Buffer.from(this.sign(request))
    const received = Buffer.from(signature)
    return (
      received.length === expected.length &&
      timingSafeEqual(received, expected) &&
      Date.now() <= Number(request.expires) &&
      SAFE_KEY.test(request.key)
    )
  }

  async stat(key: string): Promise<FileInfo | null> {
    const paths = this.pathsOf(key)
    try {
      const [{ size }, contentType] = await Promise.all([stat(paths.content), readFile(paths.type, 'utf8')])
      return { size, contentType }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.pathsOf(key).content)
  }

  async write(key: string, content: Buffer, contentType: string): Promise<void> {
    const paths = await this.preparePaths(key)
    await writeFile(paths.type, contentType)
    await writeFile(paths.content, content)
  }

  async move(from: string, to: string): Promise<void> {
    const target = await this.preparePaths(to)
    if (!(await this.stat(from))) return
    const source = this.pathsOf(from)
    await rename(source.type, target.type)
    await rename(source.content, target.content)
  }

  async delete(key: string): Promise<void> {
    const paths = this.pathsOf(key)
    await rm(paths.content, { force: true })
    await rm(paths.type, { force: true })
  }

  /** Os caminhos de um arquivo que vai ser gravado, com as pastas já criadas. */
  private async preparePaths(key: string) {
    const paths = this.pathsOf(key)
    await Promise.all([paths.content, paths.type].map((path) => mkdir(dirname(path), { recursive: true })))
    return paths
  }

  /** O disco não guarda o tipo do arquivo, como o S3 faz: ele fica ao lado, em `.types/`. */
  private pathsOf(key: string) {
    this.assertSafe(key)
    return { content: join(this.root, key), type: join(this.root, '.types', key) }
  }

  private assertSafe(key: string) {
    if (!SAFE_KEY.test(key)) throw new Error('Caminho de arquivo inválido.')
  }

  private signedUrl(method: 'PUT' | 'GET', key: string, contentType?: string): string {
    this.assertSafe(key)
    const expires = String(Date.now() + URL_LIFETIME_MS)
    const signature = this.sign({ method, key, expires, contentType })
    return `/local-files/${key}?${new URLSearchParams({ expires, signature })}`
  }

  private sign({ method, key, expires, contentType = '' }: Omit<SignedRequest, 'signature'>): string {
    return createHmac('sha256', this.secret)
      .update(['local-files', method, key, expires, contentType].join('\n'))
      .digest('hex')
  }
}
