import { startTestApp, type TestApp } from '../test-utils/testApp'
import { requestUploadUrl } from '../test-utils/testPhotos'

describe('com STORAGE=s3', () => {
  let test: TestApp

  beforeAll(async () => {
    vi.stubEnv('AWS_ACCESS_KEY_ID', 'AKIAFALSA')
    vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'segredo-falso')
    test = await startTestApp({ s3: { bucket: 'mural-teste', region: 'us-east-1' } })
  })

  afterAll(async () => {
    vi.unstubAllEnvs()
    await test.close()
  })

  it('a URL de envio aponta para a espera do bucket, e não para o back', async () => {
    const ana = await test.login('ana@exemplo.com')
    const { body } = await requestUploadUrl(test, ana).expect(201)

    expect(body.uploadUrl).toMatch(/^https:\/\/mural-teste\.s3\.us-east-1\.amazonaws\.com\/uploads\//)
    expect(new URL(body.uploadUrl).pathname).toContain(body.photoId)
  })

  it('o endereço dos arquivos locais nem existe', async () => {
    await test.api().get('/local-files/originals/ana/1').expect(404)
  })
})
