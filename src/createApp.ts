import 'reflect-metadata'
import { join } from 'node:path'
import { ValidationPipe, type LoggerService, type Type } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import type { AppConfig } from './config'
import { MAX_PHOTO_BYTES } from './photos/photo-files'

interface Options {
  logger?: LoggerService | false
  controllers?: Type[]
}

/** Monta a API sem abrir a porta. Os testes usam a mesma montagem que vai para o ar. */
export async function createApp(
  config: AppConfig,
  { logger, controllers }: Options = {},
): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config, controllers), {
    abortOnError: false,
    ...(logger !== undefined && { logger }),
  })
  app.disable('x-powered-by')
  // Só o envio da foto manda bytes. No S3 isso não passa pelo back.
  app.useBodyParser('raw', { type: 'image/*', limit: MAX_PHOTO_BYTES })
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  // `public/` fica ao lado tanto de `src/`, nos testes, quanto de `dist/`.
  app.useStaticAssets(join(import.meta.dirname, '..', 'public'))
  app.enableShutdownHooks()
  return app
}
