import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Type } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { AppConfig } from '../config'
import { createApp } from '../createApp'
import type { MemoryQueue } from '../local/memory-queue'
import { THUMBNAIL_QUEUE } from '../queue/thumbnail-queue'
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage'

export const JWT_SECRET = 'segredo-de-teste-com-32-caracteres-ou-mais'

export interface TestApp {
  app: NestExpressApplication
  storage: FileStorage
  /** Um cliente novo a cada pedido: `api().get('/photos')`. */
  api: () => ReturnType<typeof request>
  /** Entra com o e-mail e devolve o cabeçalho pronto. */
  login: (email: string) => Promise<{ Authorization: string }>
  /** Espera a fila terminar o que tem. */
  idle: () => Promise<void>
  close: () => Promise<void>
}

interface Options extends Partial<AppConfig> {
  /** Rotas só do teste. */
  controllers?: Type[]
}

/** A API inteira, montada como em produção, com os dados numa pasta temporária. */
export async function startTestApp({ controllers, ...config }: Options = {}): Promise<TestApp> {
  const dataDir = mkdtempSync(join(tmpdir(), 'mural-'))
  const app = await createApp(
    { host: '127.0.0.1', port: 0, jwtSecret: JWT_SECRET, dataDir, devLoginEnabled: true, s3: null, ...config },
    { logger: false, controllers },
  )
  await app.init()
  const api = () => request(app.getHttpServer())

  return {
    app,
    storage: app.get<FileStorage>(FILE_STORAGE),
    api,
    async login(email) {
      const response = await api().post('/dev/login').send({ email })
      return { Authorization: `Bearer ${response.body.token}` }
    },
    idle: () => app.get<MemoryQueue>(THUMBNAIL_QUEUE).idle(),
    async close() {
      await app.close()
      rmSync(dataDir, { recursive: true, force: true })
    },
  }
}
