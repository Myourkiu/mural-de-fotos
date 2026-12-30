import { ConfigError, readConfig } from './config'

const JWT_SECRET = 'segredo-de-teste-com-32-caracteres-ou-mais'

describe('readConfig', () => {
  it('tem valores padrão para tudo, menos o segredo', () => {
    expect(readConfig({ JWT_SECRET })).toEqual({
      host: '127.0.0.1',
      port: 18300,
      jwtSecret: JWT_SECRET,
      dataDir: 'data',
      devLoginEnabled: false,
      s3: null,
    })
  })

  it('só abre para a rede quando HOST pede, como no container', () => {
    expect(readConfig({ JWT_SECRET, HOST: '0.0.0.0' }).host).toBe('0.0.0.0')
  })

  it('aceita outra porta', () => {
    expect(readConfig({ JWT_SECRET, PORT: '4000' }).port).toBe(4000)
  })

  it('STORAGE=s3 guarda as fotos no bucket, em us-east-1 se nada disser outra região', () => {
    const env = { JWT_SECRET, STORAGE: 's3', S3_BUCKET: 'mural-teste' }
    expect(readConfig(env).s3).toEqual({ bucket: 'mural-teste', region: 'us-east-1' })
    expect(readConfig({ ...env, AWS_REGION: 'sa-east-1' }).s3?.region).toBe('sa-east-1')
  })

  it('STORAGE=local ignora o bucket', () => {
    expect(readConfig({ JWT_SECRET, STORAGE: 'local', S3_BUCKET: 'mural-teste' }).s3).toBeNull()
  })

  it('recusa STORAGE=s3 sem o bucket e um STORAGE desconhecido', () => {
    expect(() => readConfig({ JWT_SECRET, STORAGE: 's3' })).toThrow(/S3_BUCKET/)
    expect(() => readConfig({ JWT_SECRET, STORAGE: 'S4' })).toThrow(/STORAGE/)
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
