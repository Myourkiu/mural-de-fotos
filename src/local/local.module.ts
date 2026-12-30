import { Module, type DynamicModule } from '@nestjs/common'
import type { AppConfig } from '../config'
import { PHOTOS_REPOSITORY, type PhotosRepository } from '../photos/photos.repository'
import { THUMBNAIL_QUEUE } from '../queue/thumbnail-queue'
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage'
import { markThumbnailFailed, processThumbnail } from '../thumbnail/process-thumbnail'
import { MemoryQueue } from './memory-queue'
import { SqlitePhotosRepository } from './sqlite-photos.repository'

/** As peças que ainda só rodam no computador. As da AWS vão substituir uma por vez, como o S3 já faz. */
@Module({})
export class LocalModule {
  static register({ dataDir }: AppConfig): DynamicModule {
    return {
      module: LocalModule,
      global: true,
      providers: [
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
      exports: [PHOTOS_REPOSITORY, THUMBNAIL_QUEUE],
    }
  }
}
