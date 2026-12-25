import { BadRequestException, NotFoundException, PayloadTooLargeException } from '@nestjs/common'
import type { ThumbnailQueue } from '../queue/thumbnail-queue'
import type { FileStorage } from '../storage/file-storage'
import type { Photo } from './photo'
import { MAX_PHOTO_BYTES } from './photo-files'
import type { PhotosRepository } from './photos.repository'
import { PhotosService } from './photos.service'

const ANA = { id: 'ana' }
const PHOTO: Photo = {
  id: 'foto-1',
  ownerId: 'ana',
  caption: 'Praia',
  contentType: 'image/png',
  status: 'processing',
  createdAt: '2027-01-01T00:00:00.000Z',
}

describe('PhotosService', () => {
  const stat = vi.fn<FileStorage['stat']>()
  const create = vi.fn<PhotosRepository['create']>()
  const findById = vi.fn<PhotosRepository['findById']>()
  const send = vi.fn<ThumbnailQueue['send']>()
  let service: PhotosService

  beforeEach(() => {
    vi.resetAllMocks()
    const storage = { stat, createDownloadUrl: async () => '/url' } as unknown as FileStorage
    service = new PhotosService({ create, findById } as unknown as PhotosRepository, storage, { send })
  })

  it('recusa registrar um arquivo maior que o limite, que o S3 não barraria no envio', async () => {
    stat.mockResolvedValue({ size: MAX_PHOTO_BYTES + 1, contentType: 'image/png' })

    await expect(service.register(ANA, 'foto-1', 'Praia')).rejects.toThrow(PayloadTooLargeException)
    expect(create).not.toHaveBeenCalled()
  })

  it('só a primeira vez vai para a fila da miniatura', async () => {
    stat.mockResolvedValue({ size: 10, contentType: 'image/png' })
    create.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    findById.mockResolvedValue(PHOTO)

    await service.register(ANA, 'foto-1', 'Praia')
    await service.register(ANA, 'foto-1', 'Praia')

    expect(send.mock.calls).toEqual([[{ photoId: 'foto-1' }]])
  })

  it('id já usado por outra pessoa responde como inexistente', async () => {
    stat.mockResolvedValue({ size: 10, contentType: 'image/png' })
    create.mockResolvedValue(false)
    findById.mockResolvedValue({ ...PHOTO, ownerId: 'bia' })

    await expect(service.register(ANA, 'foto-1', 'Praia')).rejects.toThrow(NotFoundException)
  })

  it.each(['abc', '', Buffer.from('{}').toString('base64url'), Buffer.from('["a"]').toString('base64url')])(
    'recusa o cursor inválido %j com 400',
    async (cursor) => {
      await expect(service.list(ANA, cursor)).rejects.toThrow(BadRequestException)
    },
  )
})
