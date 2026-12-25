import { createHmac } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import type { AuthUser } from './current-user.decorator'
import type { TokenVerifier } from './token-verifier'

/** Emite e confere os tokens do login de desenvolvimento. Sai de cena quando o Cognito entrar. */
export class DevTokens implements TokenVerifier {
  private readonly key: Uint8Array

  constructor(private readonly secret: string) {
    this.key = new TextEncoder().encode(secret)
  }

  /** O id sai do e-mail: o mesmo e-mail é sempre a mesma pessoa, sem precisar de cadastro. */
  issue(email: string): Promise<string> {
    const id = createHmac('sha256', this.secret).update(`user\n${email}`).digest('hex').slice(0, 32)
    return new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject(id).setExpirationTime('8h').sign(this.key)
  }

  async verify(token: string): Promise<AuthUser> {
    // `requiredClaims`: sem ela, um token sem prazo valeria para sempre.
    const { payload } = await jwtVerify(token, this.key, { algorithms: ['HS256'], requiredClaims: ['exp', 'sub'] })
    if (!payload.sub) throw new Error('Token sem pessoa.')
    return { id: payload.sub }
  }
}
