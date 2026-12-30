import { Module, type DynamicModule, type Type } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { AuthGuard } from './auth/auth.guard'
import { DevLoginController } from './auth/dev-login.controller'
import { DevTokens } from './auth/dev-tokens'
import { TOKEN_VERIFIER } from './auth/token-verifier'
import { S3StorageModule } from './aws/s3-storage.module'
import type { AppConfig } from './config'
import { HealthController } from './health/health.controller'
import { LocalStorageModule } from './local/local-storage.module'
import { LocalModule } from './local/local.module'
import { PhotosController } from './photos/photos.controller'
import { PhotosService } from './photos/photos.service'

@Module({})
export class AppModule {
  /** `extraControllers`: rotas que só os testes acrescentam. */
  static register(config: AppConfig, extraControllers: Type[] = []): DynamicModule {
    return {
      module: AppModule,
      imports: [
        config.s3 ? S3StorageModule.register(config.s3) : LocalStorageModule.register(config),
        LocalModule.register(config),
      ],
      controllers: [
        HealthController,
        PhotosController,
        ...(config.devLoginEnabled ? [DevLoginController] : []),
        ...extraControllers,
      ],
      providers: [
        PhotosService,
        { provide: DevTokens, useFactory: () => new DevTokens(config.jwtSecret) },
        { provide: TOKEN_VERIFIER, useExisting: DevTokens },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    }
  }
}
