import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import { startTestApp } from '../test-utils/testApp'

describe('GET /health', () => {
  let app: NestExpressApplication

  beforeAll(async () => {
    app = await startTestApp()
  })

  afterAll(() => app.close())

  it('responde 200 sem token', async () => {
    const response = await request(app.getHttpServer()).get('/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ status: 'ok' })
  })
})
