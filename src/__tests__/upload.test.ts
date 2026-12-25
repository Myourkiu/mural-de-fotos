import { decodeJwt } from 'jose'
import { startTestApp, type TestApp } from '../test-utils/testApp'
import { PNG, requestUploadUrl } from '../test-utils/testPhotos'

const TEN_MB = 10 * 1024 * 1024
const MINUTE = 60_000

describe('envio com URL assinada', () => {
  let test: TestApp
  let ana: { Authorization: string }
  let anaId: string

  beforeAll(async () => {
    test = await startTestApp()
    ana = await test.login('ana@exemplo.com')
    anaId = decodeJwt(ana.Authorization.replace('Bearer ', '')).sub!
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  afterAll(() => test.close())

  const newUpload = async () => (await requestUploadUrl(test, ana).expect(201)).body
  const originalOf = (photoId: string) => `originals/${anaId}/${photoId}`
  const send = (url: string, content: Buffer = PNG, type = 'image/png') =>
    test.api().put(url).set('Content-Type', type).send(content)
  /** Troca uma parte da URL, que é relativa, sem mexer no resto. */
  const change = (url: string, edit: (parsed: URL) => void) => {
    const parsed = new URL(url, 'http://localhost')
    edit(parsed)
    return parsed.pathname + parsed.search
  }

  describe('POST /photos/upload-url', () => {
    it('exige login', async () => {
      await test.api().post('/photos/upload-url').send({ contentType: 'image/png', size: 10 }).expect(401)
    })

    it('devolve um id novo e uma URL a cada pedido', async () => {
      const [first, second] = [await newUpload(), await newUpload()]

      expect(first).toEqual({ photoId: expect.any(String), uploadUrl: expect.any(String) })
      expect(first.photoId).not.toBe(second.photoId)
    })

    it.each(['image/jpeg', 'image/png', 'image/webp'])('aceita %s', async (contentType) => {
      await requestUploadUrl(test, ana, { contentType }).expect(201)
    })

    it.each(['image/heic', 'image/svg+xml', 'text/html', '', null])('recusa o tipo %j com 400', async (contentType) => {
      await requestUploadUrl(test, ana, { contentType }).expect(400)
    })

    it('aceita 10 MB exatos e recusa um byte a mais com 413', async () => {
      await requestUploadUrl(test, ana, { size: TEN_MB }).expect(201)
      await requestUploadUrl(test, ana, { size: TEN_MB + 1 }).expect(413)
    })

    it.each([0, -1, 1.5, '10', null])('recusa o tamanho %j com 400', async (size) => {
      await requestUploadUrl(test, ana, { size }).expect(400)
    })
  })

  describe('PUT na URL', () => {
    it('guarda o arquivo na pasta de quem pediu, sem token no pedido', async () => {
      const { photoId, uploadUrl } = await newUpload()
      await send(uploadUrl).expect(200)

      expect(await test.storage.read(originalOf(photoId))).toEqual(PNG)
      expect(await test.storage.stat(originalOf(photoId))).toEqual({ size: PNG.length, contentType: 'image/png' })
    })

    it('vale até 5 minutos e depois responde 403', async () => {
      const [inTime, late] = [await newUpload(), await newUpload()]
      const start = Date.now()
      vi.useFakeTimers({ toFake: ['Date'] })

      vi.setSystemTime(start + 4 * MINUTE)
      await send(inTime.uploadUrl).expect(200)

      vi.setSystemTime(start + 5 * MINUTE + 2000)
      await send(late.uploadUrl).expect(403)
      expect(await test.storage.stat(originalOf(late.photoId))).toBeNull()
    })

    it.each<[string, (url: URL) => void]>([
      ['a assinatura', (url) => url.searchParams.set('signature', 'a'.repeat(64))],
      ['o prazo', (url) => url.searchParams.set('expires', String(Date.now() + 60 * MINUTE))],
      ['o arquivo', (url) => (url.pathname = url.pathname.replace(/[^/]+$/, 'outra-foto'))],
      ['a pessoa', (url) => (url.pathname = url.pathname.replace(anaId, 'bia'))],
    ])('com %s alterado(a), responde 403 e não guarda nada', async (_name, edit) => {
      const { photoId, uploadUrl } = await newUpload()
      await send(change(uploadUrl, edit)).expect(403)

      expect(await test.storage.stat(originalOf(photoId))).toBeNull()
      expect(await test.storage.stat(originalOf('outra-foto'))).toBeNull()
    })

    it.each(['signature', 'expires'])('sem %s, responde 403', async (name) => {
      const { uploadUrl } = await newUpload()
      await send(change(uploadUrl, (url) => url.searchParams.delete(name))).expect(403)
    })

    it('enviar outro tipo de arquivo responde 403', async () => {
      const { photoId, uploadUrl } = await newUpload()
      await send(uploadUrl, Buffer.from('<script>'), 'text/html').expect(403)

      expect(await test.storage.stat(originalOf(photoId))).toBeNull()
    })

    it('mais de 10 MB de verdade responde 413, mesmo tendo declarado menos', async () => {
      const { photoId, uploadUrl } = await newUpload()
      await send(uploadUrl, Buffer.alloc(TEN_MB + 1)).expect(413)

      expect(await test.storage.stat(originalOf(photoId))).toBeNull()
    })
  })

  describe('GET na URL', () => {
    it('a URL de leitura mostra o arquivo com o tipo certo, sem token', async () => {
      const { photoId, uploadUrl } = await newUpload()
      await send(uploadUrl).expect(200)

      const response = await test
        .api()
        .get(await test.storage.createDownloadUrl(originalOf(photoId)))
        .expect(200)
      expect(response.headers['content-type']).toBe('image/png')
      expect(response.headers['x-content-type-options']).toBe('nosniff')
      expect(response.body).toEqual(PNG)
    })

    it('a URL de envio não lê, e a de leitura não envia', async () => {
      const { photoId, uploadUrl } = await newUpload()
      await send(uploadUrl).expect(200)

      await test.api().get(uploadUrl).expect(403)
      await send(await test.storage.createDownloadUrl(originalOf(photoId)), Buffer.from('outro')).expect(403)
      // Sem o tipo, só a ação diferencia as duas assinaturas.
      await test
        .api()
        .put(await test.storage.createDownloadUrl(originalOf(photoId)))
        .expect(403)
      expect(await test.storage.read(originalOf(photoId))).toEqual(PNG)
    })

    it('arquivo que não existe responde 404', async () => {
      await test
        .api()
        .get(await test.storage.createDownloadUrl(originalOf('nada')))
        .expect(404)
    })
  })
})
