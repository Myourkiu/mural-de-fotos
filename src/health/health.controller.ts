import { Controller, Get } from '@nestjs/common'
import { Public } from '../auth/public.decorator'

/** Diz se o app está de pé. É o que o Docker e, depois, o ECS consultam. */
@Public()
@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' }
  }
}
