import { startTestApp, type TestApp } from '../test-utils/testApp'

describe('GET /health', () => {
  let test: TestApp

  beforeAll(async () => {
    test = await startTestApp()
  })

  afterAll(() => test.close())

  it('responde 200 sem token', async () => {
    const response = await test.api().get('/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })
})
