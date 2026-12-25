import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common'
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator'
import { ListPhotosDto } from './dto/list-photos.dto'
import { RegisterPhotoDto } from './dto/register-photo.dto'
import { RequestUploadDto } from './dto/request-upload.dto'
import { PhotosService } from './photos.service'

@Controller('photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post('upload-url')
  requestUpload(@CurrentUser() user: AuthUser, @Body() { contentType, size }: RequestUploadDto) {
    return this.photos.requestUpload(user, contentType, size)
  }

  @Post()
  register(@CurrentUser() user: AuthUser, @Body() { photoId, caption }: RegisterPhotoDto) {
    return this.photos.register(user, photoId, caption)
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() { cursor }: ListPhotosDto) {
    return this.photos.list(user, cursor)
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.photos.delete(user, id)
  }
}
