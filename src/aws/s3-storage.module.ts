import { Module, type DynamicModule } from '@nestjs/common'
import type { S3Config } from '../config'
import { FILE_STORAGE } from '../storage/file-storage'
import { createS3Client, S3Storage } from './s3-storage'

/** Os arquivos no S3. */
@Module({})
export class S3StorageModule {
  static register({ bucket, region }: S3Config): DynamicModule {
    return {
      module: S3StorageModule,
      global: true,
      providers: [{ provide: FILE_STORAGE, useFactory: () => new S3Storage(createS3Client(region), bucket) }],
      exports: [FILE_STORAGE],
    }
  }
}
