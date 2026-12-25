import { Controller, Get } from '@nestjs/common'
import { decodeJwt, SignJWT, UnsecuredJWT } from 'jose'
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator'
import { readConfig } from '../config'
import { JWT_SECRET, startTestApp, type TestApp } from '../test-utils/testApp'

/** Uma rota sem marca nenhuma, como a que alguém esqueceria de proteger. */
@Controller('probe')
class ProbeController {
  @Get()
  whoAmI(@CurrentUser() user: AuthUser) {
    return user
  }
}

const key = (secret: string) => new TextEncoder().encode(secret)
const nowInSeconds = () => Math.floor(Date.now() / 1000)
const signToken = (claims: { sub?: string; exp?: number }, secret = JWT_SECRET) =>
  new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).sign(key(secret))

describe('autenticação', () => {
  let test: TestApp

  beforeAll(async () => {
    test = await startTestApp({ controllers: [ProbeController] })
  })

  afterAll(() => test.close())

  const probe = (authorization?: string) => {
    const request = test.api().get('/probe')
    return authorization === undefined ? request : request.set('Authorization', authorization)
  }

  describe('POST /dev/login', () => {
    const login = (body: object) => test.api().post('/dev/login').send(body)
    const subOf = async (email: string) => decodeJwt((await login({ email }).expect(200)).body.token).sub

    it('devolve um token que abre as rotas', async () => {
      const { body } = await login({ email: 'ana@exemplo.com' }).expect(200)

      const response = await probe(`Bearer ${body.token}`).expect(200)
      expect(response.body).toEqual({ id: decodeJwt(body.token).sub })
    })

    it('o mesmo e-mail é sempre a mesma pessoa, com maiúscula ou espaço em volta', async () => {
      const first = await subOf('ana@exemplo.com')

      expect(first).toBeTruthy()
      expect(await subOf('ana@exemplo.com')).toBe(first)
      expect(await subOf('  Ana@Exemplo.com ')).toBe(first)
    })

    it('e-mails diferentes são pessoas diferentes', async () => {
      expect(await subOf('ana@exemplo.com')).not.toBe(await subOf('bia@exemplo.com'))
    })

    it('o token vence', async () => {
      const { body } = await login({ email: 'ana@exemplo.com' }).expect(200)

      expect(decodeJwt(body.token).exp).toBeGreaterThan(nowInSeconds())
    })

    it.each([{}, { email: '' }, { email: 'sem-arroba' }, { email: 42 }, { email: null }])(
      'recusa %j com 400',
      async (body) => {
        await login(body).expect(400)
      },
    )
  })

  describe('login de desenvolvimento desligado', () => {
    it('a rota não existe', async () => {
      const closed = await startTestApp({ devLoginEnabled: false })
      try {
        await closed.api().post('/dev/login').send({ email: 'ana@exemplo.com' }).expect(404)
      } finally {
        await closed.close()
      }
    })

    it.each([undefined, '', 'false', '1', 'TRUE'])('fica desligado com DEV_LOGIN_ENABLED=%j', (value) => {
      expect(readConfig({ JWT_SECRET, DEV_LOGIN_ENABLED: value }).devLoginEnabled).toBe(false)
    })

    it('liga só com "true"', () => {
      expect(readConfig({ JWT_SECRET, DEV_LOGIN_ENABLED: 'true' }).devLoginEnabled).toBe(true)
    })
  })

  describe('guard', () => {
    it('rota sem marca nenhuma exige token', async () => {
      await probe().expect(401)
    })

    it('/health continua pública', async () => {
      await test.api().get('/health').expect(200)
    })

    it.each(['', 'Bearer', 'Bearer ', 'Bearer abc', 'Basic YTpi'])('recusa o cabeçalho %j', async (header) => {
      await probe(header).expect(401)
    })

    it('recusa token vencido', async () => {
      await probe(`Bearer ${await signToken({ sub: 'ana', exp: nowInSeconds() - 60 })}`).expect(401)
    })

    it('recusa token assinado com outra chave', async () => {
      const token = await signToken({ sub: 'ana', exp: nowInSeconds() + 60 }, 'outra-chave-com-32-caracteres-ou-mais!')
      await probe(`Bearer ${token}`).expect(401)
    })

    it('recusa token sem assinatura (alg none)', async () => {
      const token = new UnsecuredJWT({ sub: 'ana', exp: nowInSeconds() + 60 }).encode()
      await probe(`Bearer ${token}`).expect(401)
    })

    it('recusa token sem prazo ou sem pessoa', async () => {
      await probe(`Bearer ${await signToken({ sub: 'ana' })}`).expect(401)
      await probe(`Bearer ${await signToken({ exp: nowInSeconds() + 60 })}`).expect(401)
    })
  })
})
