import { Body, Controller, HttpCode, Post } from '@nestjs/common'
import { DevLoginDto } from './dev-login.dto'
import { DevTokens } from './dev-tokens'
import { Public } from './public.decorator'

/** Entra só com o e-mail, sem senha. Existe apenas com `DEV_LOGIN_ENABLED=true` (veja `app.module.ts`). */
@Public()
@Controller('dev')
export class DevLoginController {
  constructor(private readonly tokens: DevTokens) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() { email }: DevLoginDto) {
    return { token: await this.tokens.issue(email) }
  }
}
