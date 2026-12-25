import type { AuthUser } from './current-user.decorator'

export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER')

/** Confere um token e diz de quem ele é. Hoje o emissor é o próprio back; depois, o Cognito. */
export interface TokenVerifier {
  /** Rejeita se o token não vale. */
  verify(token: string): Promise<AuthUser>
}
