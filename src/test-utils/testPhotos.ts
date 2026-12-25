import type { TestApp } from './testApp'

/** Uma imagem PNG de verdade, de 1 x 1 pixel. */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

type Auth = { Authorization: string }

/** Pede a URL e devolve a resposta inteira. */
export const requestUploadUrl = ({ api }: TestApp, auth: Auth, body: object = {}) =>
  api()
    .post('/photos/upload-url')
    .set(auth)
    .send({ contentType: 'image/png', size: PNG.length, ...body })

/** O caminho inteiro de uma foto: pede a URL, envia o arquivo, registra e espera a miniatura. Devolve o id. */
export async function publishPhoto(test: TestApp, auth: Auth, caption = 'Uma foto', content = PNG): Promise<string> {
  const { body } = await requestUploadUrl(test, auth).expect(201)
  await test.api().put(body.uploadUrl).set('Content-Type', 'image/png').send(content).expect(200)
  await test.api().post('/photos').set(auth).send({ photoId: body.photoId, caption }).expect(201)
  await test.idle()
  return body.photoId
}

export async function listPhotoIds({ api }: TestApp, auth: Auth): Promise<string[]> {
  const { body } = await api().get('/photos').set(auth).expect(200)
  return body.items.map((photo: { id: string }) => photo.id)
}
