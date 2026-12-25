import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
  NotFoundException,
  Param,
  Put,
  HttpCode,
  Query,
  StreamableFile,
} from '@nestjs/common'
import { Public } from '../auth/public.decorator'
import { DiskStorage, type SignedRequest } from './disk-storage'

/** O endereço das URLs assinadas. É público porque quem dá a permissão é a assinatura, como no S3. */
@Public()
@Controller('local-files')
export class LocalFilesController {
  constructor(private readonly storage: DiskStorage) {}

  @Put('*path')
  @HttpCode(200)
  async upload(
    @Param('path') path: string | string[],
    @Query() query: Record<string, unknown>,
    @Headers('content-type') contentType: string | undefined,
    @Body() body: unknown,
  ) {
    const key = this.allowedKey('PUT', path, query, contentType)
    await this.storage.write(key, Buffer.isBuffer(body) ? body : Buffer.alloc(0), contentType!)
  }

  @Get('*path')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'private, max-age=300')
  async download(@Param('path') path: string | string[], @Query() query: Record<string, unknown>) {
    const key = this.allowedKey('GET', path, query)
    const info = await this.storage.stat(key)
    if (!info) throw new NotFoundException('Arquivo não encontrado.')
    return new StreamableFile(await this.storage.read(key), { type: info.contentType })
  }

  private allowedKey(
    method: SignedRequest['method'],
    path: string | string[],
    { expires, signature }: Record<string, unknown>,
    contentType?: string,
  ): string {
    const key = Array.isArray(path) ? path.join('/') : path
    const signed = typeof expires === 'string' && typeof signature === 'string'
    if (!signed || !this.storage.isAllowed({ method, key, expires, signature, contentType })) {
      throw new ForbiddenException('Este endereço não vale mais.')
    }
    return key
  }
}
