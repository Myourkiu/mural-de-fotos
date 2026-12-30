import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3'
import { createS3Client, S3Storage } from './s3-storage'

const BUCKET = 'mural-teste'
const failure = (name: string) => Object.assign(new Error(name), { name })

/** Sem conta da AWS: assinar é uma conta local, e os pedidos param no `send`, que aqui é falso. */
describe('S3Storage', () => {
  const client = createS3Client('us-east-1', { accessKeyId: 'AKIAFALSA', secretAccessKey: 'segredo-falso' })
  const storage = new S3Storage(client, BUCKET)
  const send = vi.spyOn(client, 'send') as unknown as ReturnType<typeof vi.fn>
  /** O que foi pedido ao S3, na ordem. */
  const sent = () => send.mock.calls.map(([command]) => [command.constructor, command.input])

  beforeEach(() => send.mockReset().mockResolvedValue({}))

  describe('URL de envio', () => {
    const upload = async (type = 'image/png') => new URL(await storage.createUploadUrl('uploads/ana/1', type))

    it('aponta para o arquivo no bucket, vale 5 minutos e não fala com a AWS', async () => {
      const url = await upload()

      expect(url.origin + url.pathname).toBe(`https://${BUCKET}.s3.us-east-1.amazonaws.com/uploads/ana/1`)
      expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
      expect(send).not.toHaveBeenCalled()
    })

    it('prende o tipo do arquivo na assinatura', async () => {
      expect((await upload()).searchParams.get('X-Amz-SignedHeaders')).toBe('content-type;host')
    })

    it('não leva a soma de verificação de um arquivo vazio, que não bateria com a foto', async () => {
      expect([...(await upload()).searchParams.keys()].filter((name) => /checksum/i.test(name))).toEqual([])
    })

    it('não mostra o segredo que a assinou', async () => {
      expect((await upload()).href).not.toContain('segredo-falso')
    })
  })

  it('a URL de leitura vale 5 minutos e só para o arquivo pedido', async () => {
    const url = new URL(await storage.createDownloadUrl('originals/ana/1'))

    expect(url.pathname).toBe('/originals/ana/1')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300')
    expect(url.searchParams.get('x-id')).toBe('GetObject')
  })

  it('descreve um arquivo sem baixá-lo', async () => {
    send.mockResolvedValue({ ContentLength: 10, ContentType: 'image/png' })

    expect(await storage.stat('originals/ana/1')).toEqual({ size: 10, contentType: 'image/png' })
    expect(sent()).toEqual([[HeadObjectCommand, { Bucket: BUCKET, Key: 'originals/ana/1' }]])
  })

  it('arquivo que não existe vira null, mas falta de permissão continua sendo erro', async () => {
    send.mockRejectedValueOnce(failure('NotFound'))
    expect(await storage.stat('originals/ana/nada')).toBeNull()

    send.mockRejectedValueOnce(failure('AccessDenied'))
    await expect(storage.stat('originals/ana/1')).rejects.toThrow('AccessDenied')
  })

  it('lê, grava e apaga', async () => {
    const content = Buffer.from('conteúdo')
    send.mockResolvedValueOnce({ Body: { transformToByteArray: async () => new Uint8Array(content) } })

    expect(await storage.read('originals/ana/1')).toEqual(content)
    await storage.write('thumbnails/1.webp', content, 'image/webp')
    await storage.delete('originals/ana/1')

    expect(sent()).toEqual([
      [GetObjectCommand, { Bucket: BUCKET, Key: 'originals/ana/1' }],
      [PutObjectCommand, { Bucket: BUCKET, Key: 'thumbnails/1.webp', Body: content, ContentType: 'image/webp' }],
      [DeleteObjectCommand, { Bucket: BUCKET, Key: 'originals/ana/1' }],
    ])
  })

  describe('mudar de lugar', () => {
    const copy = { Bucket: BUCKET, Key: 'originals/ana/1', CopySource: `${BUCKET}/uploads/ana/1` }
    const move = () => storage.move('uploads/ana/1', 'originals/ana/1')

    it('copia e só depois apaga: o S3 não tem "mover"', async () => {
      await move()
      expect(sent()).toEqual([
        [CopyObjectCommand, copy],
        [DeleteObjectCommand, { Bucket: BUCKET, Key: 'uploads/ana/1' }],
      ])
    })

    it('se o arquivo já não está lá, não faz nada', async () => {
      send.mockRejectedValueOnce(failure('NoSuchKey'))
      await move()
      expect(sent()).toEqual([[CopyObjectCommand, copy]])
    })

    it('se a cópia falhar, não apaga o arquivo', async () => {
      send.mockRejectedValueOnce(failure('SlowDown'))
      await expect(move()).rejects.toThrow('SlowDown')
      expect(sent()).toEqual([[CopyObjectCommand, copy]])
    })
  })
})
