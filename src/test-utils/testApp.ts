import type { NestExpressApplication } from '@nestjs/platform-express'
import type { AppConfig } from '../config'
import { createApp } from '../createApp'

export const TEST_CONFIG: AppConfig = { port: 0, jwtSecret: 'segredo-de-teste-com-32-caracteres-ou-mais' }

/** A API inteira, montada como em produção, sem abrir porta fixa. */
export async function startTestApp(config: Partial<AppConfig> = {}): Promise<NestExpressApplication> {
  const app = await createApp({ ...TEST_CONFIG, ...config }, { logger: false })
  await app.init()
  return app
}
