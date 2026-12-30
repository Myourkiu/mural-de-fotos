import { join } from 'node:path'
import { Module, type DynamicModule } from '@nestjs/common'
import type { AppConfig } from '../config'
import { FILE_STORAGE } from '../storage/file-storage'
import { DiskStorage } from './disk-storage'
import { LocalFilesController } from './local-files.controller'

/** Os arquivos numa pasta do computador, com o endereço que faz o papel do S3. */
@Module({})
export class LocalStorageModule {
  static register({ dataDir, jwtSecret }: AppConfig): DynamicModule {
    return {
      module: LocalStorageModule,
      global: true,
      controllers: [LocalFilesController],
      providers: [
        { provide: DiskStorage, useFactory: () => new DiskStorage(join(dataDir, 'files'), jwtSecret) },
        { provide: FILE_STORAGE, useExisting: DiskStorage },
      ],
      exports: [FILE_STORAGE],
    }
  }
}
