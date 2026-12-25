import 'reflect-metadata'
import type { LoggerService } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import type { AppConfig } from './config'

interface Options {
  logger?: LoggerService | false
}

/** Monta a API sem abrir a porta. Os testes usam a mesma montagem que vai para o ar. */
export async function createApp(config: AppConfig, { logger }: Options = {}): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config), {
    abortOnError: false,
    ...(logger !== undefined && { logger }),
  })
  app.disable('x-powered-by')
  app.enableShutdownHooks()
  return app
}
