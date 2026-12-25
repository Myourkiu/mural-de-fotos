import { Logger } from '@nestjs/common'
import { decodeJwt } from 'jose'
import { startTestApp, type TestApp } from '../test-utils/testApp'
import { listPhotoIds, PNG, publishPhoto } from '../test-utils/testPhotos'

describe('DELETE /photos/:id', () => {
  let test: TestApp
  let ana: { Authorization: string }
  let bia: { Authorization: string }
  let anaId: string

  beforeEach(async () => {
    test = await startTestApp()
    ana = await test.login('ana@exemplo.com')
    bia = await test.login('bia@exemplo.com')
    anaId = decodeJwt(ana.Authorization.replace('Bearer ', '')).sub!
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await test.close()
  })

  const remove = (id: string, auth: { Authorization: string }) => test.api().delete(`/photos/${id}`).set(auth)
  const original = (id: string) => `originals/${anaId}/${id}`
  const thumbnail = (id: string) => `thumbnails/${id}.webp`

  it('quem enviou apaga: some do mural e somem os dois arquivos', async () => {
    const [id, other] = [await publishPhoto(test, ana), await publishPhoto(test, ana)]
    await test.storage.write(thumbnail(id), PNG, 'image/webp')

    await remove(id, ana).expect(204)

    expect(await listPhotoIds(test, ana)).toEqual([other])
    expect(await test.storage.stat(original(id))).toBeNull()
    expect(await test.storage.stat(thumbnail(id))).toBeNull()
    expect(await test.storage.stat(original(other))).not.toBeNull()
  })

  it('a foto de outra pessoa responde igual a uma que não existe, e continua no mural', async () => {
    const id = await publishPhoto(test, ana)

    const notMine = await remove(id, bia).expect(404)
    const missing = await remove('01990000-0000-7000-8000-000000000000', bia).expect(404)

    expect(notMine.body).toEqual(missing.body)
    expect(await listPhotoIds(test, ana)).toEqual([id])
    expect(await test.storage.stat(original(id))).not.toBeNull()
  })

  it('sem login responde 401 e não apaga', async () => {
    const id = await publishPhoto(test, ana)

    await test.api().delete(`/photos/${id}`).expect(401)

    expect(await listPhotoIds(test, ana)).toEqual([id])
  })

  it('apagar de novo, ou com um id sem sentido, responde 404', async () => {
    const id = await publishPhoto(test, ana)
    await remove(id, ana).expect(204)

    await remove(id, ana).expect(404)
    await remove('nada', ana).expect(404)
  })

  it('se os arquivos não puderem ser apagados, a foto sai do mural e o erro vai para o log', async () => {
    const id = await publishPhoto(test, ana)
    const deleteFile = vi.spyOn(test.storage, 'delete').mockRejectedValue(new Error('disco indisponível'))
    const logError = vi.spyOn(Logger.prototype, 'error')

    await remove(id, ana).expect(204)

    expect(await listPhotoIds(test, ana)).toEqual([])
    // Tenta os dois: a falha no primeiro não pode deixar o segundo para trás.
    expect(deleteFile.mock.calls.map(([key]) => key).sort()).toEqual([original(id), thumbnail(id)].sort())
    expect(logError).toHaveBeenCalledWith(expect.stringContaining(id))
  })
})
