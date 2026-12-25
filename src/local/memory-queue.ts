import { setTimeout as sleep } from 'node:timers/promises'
import { Logger, type OnModuleDestroy } from '@nestjs/common'
import type { ThumbnailMessage, ThumbnailQueue } from '../queue/thumbnail-queue'

const MAX_ATTEMPTS = 3

type Handler = (message: ThumbnailMessage) => Promise<void>

/**
 * Faz o papel da SQS na memória do processo, uma mensagem por vez. Se o app reiniciar, o que estava na
 * fila se perde: é o problema que a SQS resolve.
 */
export class MemoryQueue implements ThumbnailQueue, OnModuleDestroy {
  private readonly logger = new Logger(MemoryQueue.name)
  private readonly closing = new AbortController()
  private last: Promise<void> = Promise.resolve()

  constructor(
    private readonly process: Handler,
    /** Chamado depois da última tentativa, como a DLQ da SQS. */
    private readonly giveUp: Handler,
    private readonly retryDelayMs = 500,
  ) {}

  async send(message: ThumbnailMessage): Promise<void> {
    this.last = this.last.then(() => this.run(message))
  }

  /** Espera a fila esvaziar. */
  idle(): Promise<void> {
    return this.last
  }

  /** Termina a mensagem atual e descarta as outras, antes de o banco fechar. */
  async onModuleDestroy() {
    this.closing.abort()
    await this.last
  }

  /** Nunca rejeita: uma mensagem ruim não pode travar as seguintes. */
  private async run(message: ThumbnailMessage): Promise<void> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      if (this.closing.signal.aborted) return
      try {
        return await this.process(message)
      } catch (error) {
        this.logger.warn(`Miniatura de ${message.photoId}, tentativa ${attempt} de ${MAX_ATTEMPTS}: ${error}`)
      }
      if (attempt < MAX_ATTEMPTS) await sleep(this.retryDelayMs, null, { signal: this.closing.signal }).catch(() => {})
    }
    try {
      await this.giveUp(message)
    } catch (error) {
      this.logger.error(`Não deu para marcar a falha de ${message.photoId}: ${error}`)
    }
  }
}
