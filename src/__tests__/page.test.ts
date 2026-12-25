import { startTestApp, type TestApp } from '../test-utils/testApp'

describe('página', () => {
  let test: TestApp

  beforeAll(async () => {
    test = await startTestApp()
  })

  afterAll(() => test.close())

  it('abre em / sem login', async () => {
    const response = await test.api().get('/').expect(200)

    expect(response.headers['content-type']).toContain('text/html')
    expect(response.text).toContain('Mural de Fotos')
  })

  it('nunca escreve texto de alguém como HTML', async () => {
    const { text } = await test.api().get('/')

    expect(text).toContain('textContent')
    expect(text).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/)
  })
})
