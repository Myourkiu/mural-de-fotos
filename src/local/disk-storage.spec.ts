import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DiskStorage } from './disk-storage'

describe('DiskStorage', () => {
  let root: string
  let storage: DiskStorage

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mural-disk-'))
    storage = new DiskStorage(join(root, 'files'), 'segredo-de-teste-com-32-caracteres-ou-mais')
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('guarda, descreve, lê e apaga um arquivo', async () => {
    const content = Buffer.from('conteúdo')
    await storage.write('originals/ana/1', content, 'image/png')

    expect(await storage.stat('originals/ana/1')).toEqual({ size: content.length, contentType: 'image/png' })
    expect(await storage.read('originals/ana/1')).toEqual(content)

    await storage.delete('originals/ana/1')
    expect(await storage.stat('originals/ana/1')).toBeNull()
  })

  it('muda um arquivo de lugar, com o tipo dele', async () => {
    const content = Buffer.from('conteúdo')
    await storage.write('uploads/ana/1', content, 'image/png')
    await storage.move('uploads/ana/1', 'originals/ana/1')

    expect(await storage.stat('uploads/ana/1')).toBeNull()
    expect(await storage.read('originals/ana/1')).toEqual(content)
    expect(await storage.stat('originals/ana/1')).toEqual({ size: content.length, contentType: 'image/png' })
  })

  it('mudar de lugar um arquivo que não existe não mexe no destino', async () => {
    await storage.write('originals/ana/1', Buffer.from('a'), 'image/png')
    await storage.move('uploads/ana/1', 'originals/ana/1')

    expect(await storage.read('originals/ana/1')).toEqual(Buffer.from('a'))
  })

  it('apagar um arquivo que não existe não é erro, como no S3', async () => {
    await expect(storage.delete('originals/ana/nada')).resolves.toBeUndefined()
  })

  it.each(['../fora', 'originals/../../fora', '..\\fora', '/fora', 'C:\\fora', 'originals/./1', 'a//b', 'a\0b', ''])(
    'recusa o caminho %j em toda operação',
    async (key) => {
      await expect(storage.write(key, Buffer.from('x'), 'image/png')).rejects.toThrow()
      await expect(storage.read(key)).rejects.toThrow()
      await expect(storage.stat(key)).rejects.toThrow()
      await expect(storage.delete(key)).rejects.toThrow()
      await expect(storage.move(key, 'originals/1')).rejects.toThrow()
      await expect(storage.move('originals/1', key)).rejects.toThrow()
      await expect(storage.createUploadUrl(key, 'image/png')).rejects.toThrow()
      await expect(storage.createDownloadUrl(key)).rejects.toThrow()
      expect(existsSync(join(root, 'fora'))).toBe(false)
    },
  )
})
