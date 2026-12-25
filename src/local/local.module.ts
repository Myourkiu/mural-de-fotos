import { join } from 'node:path'
import { Module, type DynamicModule } from '@nestjs/common'
import type { AppConfig } from '../config'
import { PHOTOS_REPOSITORY, type PhotosRepository } from '../photos/photos.repository'
import { THUMBNAIL_QUEUE } from '../queue/thumbnail-queue'
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage'
import { markThumbnailFailed, processThumbnail } from '../thumbnail/process-thumbnail'
import { DiskStorage } from './disk-storage'
import { LocalFilesController } from './local-files.controller'
import { MemoryQueue } from './memory-queue'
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
        {
          provide: THUMBNAIL_QUEUE,
          inject: [PHOTOS_REPOSITORY, FILE_STORAGE],
          useFactory: (photos: PhotosRepository, storage: FileStorage) =>
            new MemoryQueue(
              (message) => processThumbnail(message, { photos, storage }),
              (message) => markThumbnailFailed(message, { photos }),
            ),
        },
      ],
      exports: [FILE_STORAGE, PHOTOS_REPOSITORY, THUMBNAIL_QUEUE],
    }
  }
}
