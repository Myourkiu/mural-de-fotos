import { Controller, Get } from '@nestjs/common'

/** Diz se o app está de pé. É o que o Docker e, depois, o ECS consultam. */
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' }
  }
}
