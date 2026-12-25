import { ConfigError, readConfig } from './config'

const JWT_SECRET = 'segredo-de-teste-com-32-caracteres-ou-mais'

describe('readConfig', () => {
  it('tem valores padrão para tudo, menos o segredo', () => {
    expect(readConfig({ JWT_SECRET })).toEqual({
      port: 18300,
      jwtSecret: JWT_SECRET,
      dataDir: 'data',
      devLoginEnabled: false,
    })
  })

  it('aceita outra porta', () => {
    expect(readConfig({ JWT_SECRET, PORT: '4000' }).port).toBe(4000)
  })

  it.each([undefined, '', '   '])('sem JWT_SECRET (%j), recusa citando a variável', (value) => {
    expect(() => readConfig({ JWT_SECRET: value })).toThrow(ConfigError)
    expect(() => readConfig({ JWT_SECRET: value })).toThrow(/JWT_SECRET/)
  })

  it('recusa um JWT_SECRET curto sem mostrar o valor', () => {
    expect(() => readConfig({ JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET/)
    expect(() => readConfig({ JWT_SECRET: 'curto' })).not.toThrow(/"curto"/)
  })

  it.each(['abc', '-1', '70000', '1.5'])('recusa a porta %s', (PORT) => {
    expect(() => readConfig({ JWT_SECRET, PORT })).toThrow(/PORT/)
  })
})
