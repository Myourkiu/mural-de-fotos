import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { DiskStorage } from '../local/disk-storage'
import { SqlitePhotosRepository } from '../local/sqlite-photos.repository'
import { originalKey, thumbnailKey } from '../photos/photo-files'
import { markThumbnailFailed, processThumbnail } from './process-thumbnail'

const image = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: 'tomato' } })

describe('processThumbnail', () => {
  let dir: string
  let storage: DiskStorage
  let photos: SqlitePhotosRepository

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'mural-thumb-'))
    storage = new DiskStorage(join(dir, 'files'), 'segredo')
    photos = new SqlitePhotosRepository(dir)
  })

  afterEach(() => {
    photos.onApplicationShutdown()
    rmSync(dir, { recursive: true, force: true })
  })

  const addPhoto = async (content: Buffer) => {
    await storage.write(originalKey('ana', 'foto'), content, 'image/jpeg')
    await photos.create({
      id: 'foto',
      ownerId: 'ana',
      caption: 'Praia',
      contentType: 'image/jpeg',
      status: 'processing',
      createdAt: '2027-01-01T00:00:00.000Z',
    })
  }
  const run = () => processThumbnail({ photoId: 'foto' }, { photos, storage })
  const thumbnail = async () => sharp(await storage.read(thumbnailKey('foto'))).metadata()
  const status = async () => (await photos.findById('foto'))?.status

  it('gera um WebP de 400 px de largura, na mesma proporção, e marca a foto como pronta', async () => {
    await addPhoto(await image(1000, 500).jpeg().toBuffer())
    await run()

    expect(await thumbnail()).toMatchObject({ format: 'webp', width: 400, height: 200 })
    expect((await storage.stat(thumbnailKey('foto')))?.contentType).toBe('image/webp')
    expect(await status()).toBe('ready')
  })

  it('não estica foto menor que 400 px', async () => {
    await addPhoto(await image(100, 50).png().toBuffer())
    await run()

    expect(await thumbnail()).toMatchObject({ width: 100, height: 50 })
  })

  it('respeita a rotação que o celular grava na foto', async () => {
    await addPhoto(await image(1000, 500).withMetadata({ orientation: 6 }).jpeg().toBuffer())
    await run()

    expect(await thumbnail()).toMatchObject({ width: 400, height: 800 })
  })

  it('a mesma mensagem duas vezes dá o mesmo resultado', async () => {
    await addPhoto(await image(1000, 500).jpeg().toBuffer())
    await run()
    const first = await storage.read(thumbnailKey('foto'))
    await run()

    expect(await storage.read(thumbnailKey('foto'))).toEqual(first)
    expect(await status()).toBe('ready')
  })

  it.each([
    ['texto', Buffer.from('não sou uma imagem')],
    ['arquivo vazio', Buffer.alloc(0)],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')],
  ])('falha com %s, sem marcar como pronta nem deixar miniatura', async (_name, content) => {
    await addPhoto(content)

    await expect(run()).rejects.toThrow()
    expect(await status()).toBe('processing')
    expect(await storage.stat(thumbnailKey('foto'))).toBeNull()

    await markThumbnailFailed({ photoId: 'foto' }, { photos })
    expect(await status()).toBe('failed')
  })

  it('ignora a mensagem de uma foto já apagada', async () => {
    await run()
    expect(await storage.stat(thumbnailKey('foto'))).toBeNull()
  })

  it('descarta a miniatura se a foto for apagada no meio do trabalho', async () => {
    await addPhoto(await image(1000, 500).jpeg().toBuffer())
    const write = storage.write.bind(storage)
    vi.spyOn(storage, 'write').mockImplementation(async (...args) => {
      await photos.deleteOwned('foto', 'ana')
      await write(...args)
    })
    await run()

    expect(await storage.stat(thumbnailKey('foto'))).toBeNull()
  })
})
