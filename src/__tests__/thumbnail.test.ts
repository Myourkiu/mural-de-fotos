import sharp from 'sharp'
import { startTestApp, type TestApp } from '../test-utils/testApp'
import { publishPhoto } from '../test-utils/testPhotos'

describe('miniatura em segundo plano', () => {
  let test: TestApp
  let ana: { Authorization: string }

  beforeAll(async () => {
    test = await startTestApp()
    ana = await test.login('ana@exemplo.com')
  })

  afterAll(() => test.close())

  const find = async (id: string) => {
    const { body } = await test.api().get('/photos').set(ana).expect(200)
    return body.items.find((photo: { id: string }) => photo.id === id)
  }

  it('depois de registrada, a foto ganha a miniatura', async () => {
    const photo = await find(await publishPhoto(test, ana))
    expect(photo.status).toBe('ready')

    const response = await test.api().get(photo.thumbnailUrl).expect(200)
    expect(response.headers['content-type']).toBe('image/webp')
    expect((await sharp(response.body).metadata()).format).toBe('webp')
  })

  it('um arquivo que não é imagem vira "failed" e continua no mural', async () => {
    const photo = await find(await publishPhoto(test, ana, 'Quebrada', Buffer.from('não sou uma imagem')))

    expect(photo).toMatchObject({ caption: 'Quebrada', status: 'failed', thumbnailUrl: null })
  })
})
