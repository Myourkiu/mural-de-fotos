import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import type { FileInfo, FileStorage } from '../storage/file-storage'

const URL_LIFETIME_SECONDS = 5 * 60

/** Sem `credentials`, o SDK procura sozinho: no computador, acha as do `aws login`; na nuvem, as da role. */
export function createS3Client(region: string, credentials?: S3ClientConfig['credentials']): S3Client {
  return new S3Client({
    region,
    ...(credentials && { credentials }),
    // O padrão poria na URL de envio a soma de verificação de um arquivo vazio: ao assinar, a foto não existe.
    requestChecksumCalculation: 'WHEN_REQUIRED',
  })
}

/** Guarda as fotos num bucket privado do S3. */
export class S3Storage implements FileStorage {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
  ) {}

  async createUploadUrl(key: string, contentType: string): Promise<string> {
    const command = new PutObjectCommand({ ...this.at(key), ContentType: contentType })
    return getSignedUrl(this.client, command, {
      expiresIn: URL_LIFETIME_SECONDS,
      // Sem isto, o tipo ficaria fora da assinatura, e daria para enviar uma página no lugar da foto.
      signableHeaders: new Set(['content-type']),
    })
  }

  async createDownloadUrl(key: string): Promise<string> {
    return getSignedUrl(this.client, new GetObjectCommand(this.at(key)), { expiresIn: URL_LIFETIME_SECONDS })
  }

  async stat(key: string): Promise<FileInfo | null> {
    try {
      const { ContentLength, ContentType } = await this.client.send(new HeadObjectCommand(this.at(key)))
      return { size: ContentLength ?? 0, contentType: ContentType ?? '' }
    } catch (error) {
      if (isMissing(error)) return null
      throw error
    }
  }

  async read(key: string): Promise<Buffer> {
    const { Body } = await this.client.send(new GetObjectCommand(this.at(key)))
    return Buffer.from(await Body!.transformToByteArray())
  }

  async write(key: string, content: Buffer, contentType: string): Promise<void> {
    await this.client.send(new PutObjectCommand({ ...this.at(key), Body: content, ContentType: contentType }))
  }

  /** O S3 não tem "mover": copia, lá dentro mesmo, e só depois apaga. */
  async move(from: string, to: string): Promise<void> {
    try {
      await this.client.send(new CopyObjectCommand({ ...this.at(to), CopySource: `${this.bucket}/${from}` }))
    } catch (error) {
      if (isMissing(error)) return
      throw error
    }
    await this.delete(from)
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand(this.at(key)))
  }

  private at(key: string) {
    return { Bucket: this.bucket, Key: key }
  }
}

/** O mesmo "não existe" tem dois nomes: `NotFound` ao descrever e `NoSuchKey` ao copiar. */
const isMissing = (error: unknown) => error instanceof Error && ['NotFound', 'NoSuchKey'].includes(error.name)
