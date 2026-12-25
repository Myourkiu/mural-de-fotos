import { join } from 'node:path'
import { Module, type DynamicModule } from '@nestjs/common'
import type { AppConfig } from '../config'
import { PHOTOS_REPOSITORY } from '../photos/photos.repository'
import { FILE_STORAGE } from '../storage/file-storage'
import { DiskStorage } from './disk-storage'
import { LocalFilesController } from './local-files.controller'
import { SqlitePhotosRepository } from './sqlite-photos.repository'

/** As peças que rodam no computador. É este módulo que as da AWS vão substituir, uma por vez. */
@Module({})
export class LocalModule {
  static register({ dataDir, jwtSecret }: AppConfig): DynamicModule {
    return {
      module: LocalModule,
      global: true,
      controllers: [LocalFilesController],
      providers: [
        { provide: DiskStorage, useFactory: () => new DiskStorage(join(dataDir, 'files'), jwtSecret) },
        { provide: FILE_STORAGE, useExisting: DiskStorage },
        { provide: PHOTOS_REPOSITORY, useFactory: () => new SqlitePhotosRepository(dataDir) },
      ],
      exports: [FILE_STORAGE, PHOTOS_REPOSITORY],
    }
  }
}
