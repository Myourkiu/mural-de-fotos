import { startTestApp, type TestApp } from '../test-utils/testApp'
import { listPhotoIds, PNG, publishPhoto, requestUploadUrl } from '../test-utils/testPhotos'

type Auth = { Authorization: string }

describe('mural', () => {
  let test: TestApp
  let ana: Auth
  let bia: Auth

  beforeEach(async () => {
    test = await startTestApp()
    ana = await test.login('ana@exemplo.com')
    bia = await test.login('bia@exemplo.com')
  })

  afterEach(() => test.close())

  const register = (auth: Auth, body: object) => test.api().post('/photos').set(auth).send(body)
  const list = async (auth: Auth, cursor?: string) =>
    (
      await test
        .api()
        .get('/photos')
        .query(cursor ? { cursor } : {})
        .set(auth)
        .expect(200)
    ).body
  const upload = async (auth: Auth): Promise<string> => {
    const { body } = await requestUploadUrl(test, auth).expect(201)
    await test.api().put(body.uploadUrl).set('Content-Type', 'image/png').send(PNG).expect(200)
    return body.photoId
  }

  describe('POST /photos', () => {
    it('registra a foto enviada, ainda sem miniatura', async () => {
      const photoId = await upload(ana)
      const { body } = await register(ana, { photoId, caption: '  Praia  ' }).expect(201)

      expect(body).toEqual({
        id: photoId,
        caption: 'Praia',
        status: 'processing',
        createdAt: expect.any(String),
        mine: true,
        photoUrl: expect.any(String),
        thumbnailUrl: null,
      })
    })

    it('exige login', async () => {
      await test.api().post('/photos').send({ photoId: 'x', caption: 'Praia' }).expect(401)
      await test.api().get('/photos').expect(401)
    })

    it('sem o arquivo enviado, responde 404', async () => {
      const { body } = await requestUploadUrl(test, ana).expect(201)
      await register(ana, { photoId: body.photoId, caption: 'Praia' }).expect(404)
    })

    it('com o arquivo de outra pessoa, responde 404', async () => {
      await register(bia, { photoId: await upload(ana), caption: 'Praia' }).expect(404)
      expect(await listPhotoIds(test, bia)).toEqual([])
    })

    it('aceita legenda de 200 letras e recusa vazia, em branco ou maior com 400', async () => {
      const photoId = await upload(ana)
      for (const caption of ['', '   ', 'a'.repeat(201), null, undefined, 42]) {
        await register(ana, { photoId, caption }).expect(400)
      }
      await register(ana, { photoId, caption: 'a'.repeat(200) }).expect(201)
    })

    it('recusa um id que não é de foto com 400', async () => {
      await register(ana, { photoId: '../fora', caption: 'Praia' }).expect(400)
    })

    it('depois do registro, a URL de envio não troca mais a foto', async () => {
      const { body } = await requestUploadUrl(test, ana).expect(201)
      const send = (content: Buffer) =>
        test.api().put(body.uploadUrl).set('Content-Type', 'image/png').send(content).expect(200)

      await send(PNG)
      await register(ana, { photoId: body.photoId, caption: 'Praia' }).expect(201)
      await send(Buffer.from('outra coisa'))
      await register(ana, { photoId: body.photoId, caption: 'Praia' }).expect(201)

      const { items } = await list(ana)
      expect((await test.api().get(items[0].photoUrl).expect(200)).body).toEqual(PNG)
    })

    it('registrar duas vezes deixa uma foto só, com a primeira legenda', async () => {
      const photoId = await upload(ana)
      await register(ana, { photoId, caption: 'Primeira' }).expect(201)
      const { body } = await register(ana, { photoId, caption: 'Segunda' }).expect(201)

      // O disco do Windows acharia o mesmo arquivo com o id em maiúsculas.
      await register(ana, { photoId: photoId.toUpperCase(), caption: 'Terceira' }).expect(201)

      expect(body.caption).toBe('Primeira')
      expect(await listPhotoIds(test, ana)).toEqual([photoId])
    })
  })

  describe('GET /photos', () => {
    it('todos veem o mural inteiro, da mais nova para a mais antiga, sabendo quais são suas', async () => {
      const first = await publishPhoto(test, ana, 'Da Ana')
      const second = await publishPhoto(test, bia, 'Da Bia')

      const { items, nextCursor } = await list(bia)
      expect(items.map((p: { id: string; mine: boolean }) => [p.id, p.mine])).toEqual([
        [second, true],
        [first, false],
      ])
      expect(nextCursor).toBeNull()
    })

    it('a foto abre pela URL temporária, e quem enviou não aparece na resposta', async () => {
      await publishPhoto(test, ana)
      const { items } = await list(bia)

      expect((await test.api().get(items[0].photoUrl).expect(200)).body).toEqual(PNG)
      expect(JSON.stringify(items)).not.toContain('ana@exemplo.com')
      expect(items[0]).not.toHaveProperty('ownerId')
    })

    it('traz 20 por vez, sem repetir nem pular, mesmo com fotos do mesmo instante', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      try {
        const ids: string[] = []
        for (let i = 0; i < 21; i++) ids.push(await publishPhoto(test, ana))

        const page1 = await list(ana)
        expect(page1.items).toHaveLength(20)
        const page2 = await list(ana, page1.nextCursor)
        expect(page2.items).toHaveLength(1)
        expect(page2.nextCursor).toBeNull()

        const seen = [...page1.items, ...page2.items].map((p: { id: string }) => p.id)
        expect(seen.sort()).toEqual(ids.sort())
      } finally {
        vi.useRealTimers()
      }
    })

    it('cursor inválido responde 400', async () => {
      await test.api().get('/photos').query({ cursor: 'abc' }).set(ana).expect(400)
    })
  })
})
