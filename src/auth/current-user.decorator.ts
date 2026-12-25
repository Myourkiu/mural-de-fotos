import { createParamDecorator, type ExecutionContext } from '@nestjs/common'
import type { Request } from 'express'

/** Quem fez o pedido. Vem sempre do token, nunca do corpo. */
export interface AuthUser {
  id: string
}

export type AuthenticatedRequest = Request & { user?: AuthUser }

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthenticatedRequest>().user,
)
