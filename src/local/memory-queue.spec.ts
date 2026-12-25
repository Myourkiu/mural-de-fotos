import { Logger } from '@nestjs/common'
import type { ThumbnailMessage } from '../queue/thumbnail-queue'
import { MemoryQueue } from './memory-queue'

describe('MemoryQueue', () => {
  const process = vi.fn<(message: ThumbnailMessage) => Promise<void>>()
  const giveUp = vi.fn<(message: ThumbnailMessage) => Promise<void>>()
  let queue: MemoryQueue

  beforeEach(() => {
    vi.resetAllMocks()
    queue = new MemoryQueue(process, giveUp, 1)
  })

  // As falhas aqui são de propósito: sem isto, elas encheriam a saída dos testes.
  beforeAll(() => Logger.overrideLogger(false))

  const processed = () => process.mock.calls.map(([message]) => message.photoId)

  it('quem envia não espera o processamento', async () => {
    let finish = () => {}
    process.mockReturnValue(new Promise((resolve) => (finish = resolve)))

    await queue.send({ photoId: 'a' })

    finish()
    await queue.idle()
    expect(processed()).toEqual(['a'])
  })

  it('tenta de novo e, dando certo, não desiste', async () => {
    process.mockRejectedValueOnce(new Error('falhou'))
    await queue.send({ photoId: 'a' })
    await queue.idle()

    expect(processed()).toEqual(['a', 'a'])
    expect(giveUp).not.toHaveBeenCalled()
  })

  it('desiste depois de 3 tentativas e segue para a próxima mensagem', async () => {
    process.mockImplementation(async ({ photoId }) => {
      if (photoId === 'ruim') throw new Error('falhou')
    })
    await queue.send({ photoId: 'ruim' })
    await queue.send({ photoId: 'boa' })
    await queue.idle()

    expect(processed()).toEqual(['ruim', 'ruim', 'ruim', 'boa'])
    expect(giveUp.mock.calls).toEqual([[{ photoId: 'ruim' }]])
  })

  it('uma falha ao desistir não trava a fila', async () => {
    process
      .mockRejectedValueOnce(new Error('1'))
      .mockRejectedValueOnce(new Error('2'))
      .mockRejectedValueOnce(new Error('3'))
    giveUp.mockRejectedValue(new Error('banco fora'))
    await queue.send({ photoId: 'ruim' })
    await queue.send({ photoId: 'boa' })
    await queue.idle()

    expect(processed().at(-1)).toBe('boa')
  })

  it('ao desligar, termina a mensagem atual e descarta as outras', async () => {
    let finish = () => {}
    process.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await queue.send({ photoId: 'atual' })
    await queue.send({ photoId: 'outra' })
    await vi.waitFor(() => expect(process).toHaveBeenCalled())

    const closing = queue.onModuleDestroy()
    finish()
    await closing

    expect(processed()).toEqual(['atual'])
    expect(giveUp).not.toHaveBeenCalled()
  })
})
