/** O que muda de um ambiente para outro. Vem das variáveis de ambiente, lidas uma vez só, ao ligar. */
export interface AppConfig {
  /** De onde se alcança o app. O padrão é só este computador: o login de desenvolvimento não pede senha. */
  host: string
  port: number
  /** Chave que assina os tokens de login. */
  jwtSecret: string
  /** A pasta do banco e das fotos. */
  dataDir: string
  /** Liga o login só com e-mail, sem senha. Nunca num endereço público. */
  devLoginEnabled: boolean
}

export class ConfigError extends Error {}

const DEFAULT_PORT = 18300

/** O HS256 pede uma chave de pelo menos 256 bits: 32 caracteres. */
const MIN_SECRET_LENGTH = 32

/** Falha ao ligar, dizendo o que falta, em vez de falhar no primeiro pedido de alguém. */
export function readConfig(env: Record<string, string | undefined>): AppConfig {
  const jwtSecret = env.JWT_SECRET?.trim() ?? ''
  if (jwtSecret.length < MIN_SECRET_LENGTH) {
    throw new ConfigError(`A variável JWT_SECRET é obrigatória e precisa de ${MIN_SECRET_LENGTH} caracteres ou mais.`)
  }

  const port = env.PORT ? Number(env.PORT) : DEFAULT_PORT
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new ConfigError('A variável PORT precisa ser um número de porta, de 0 a 65535.')
  }
  return {
    host: env.HOST?.trim() || '127.0.0.1',
    port,
    jwtSecret,
    dataDir: env.DATA_DIR?.trim() || 'data',
    devLoginEnabled: env.DEV_LOGIN_ENABLED === 'true',
  }
}
