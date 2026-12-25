import { Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import type { AuthenticatedRequest } from './current-user.decorator'
import { IS_PUBLIC } from './public.decorator'
import { TOKEN_VERIFIER, type TokenVerifier } from './token-verifier'

/** Vale para todas as rotas: a que ninguém marcou com `@Public()` nasce fechada. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(TOKEN_VERIFIER) private readonly tokens: TokenVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()])) return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? '')?.[1]
    if (!token) throw new UnauthorizedException('Entre para continuar.')
    try {
      request.user = await this.tokens.verify(token)
    } catch {
      throw new UnauthorizedException('Seu acesso não vale mais. Entre de novo.')
    }
    return true
  }
}
