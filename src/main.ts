import { ConfigError, readConfig } from './config'
import { createApp } from './createApp'

try {
  const config = readConfig(process.env)
  const app = await createApp(config)
  await app.listen(config.port, config.host)
} catch (error) {
  // Configuração errada é de quem liga o app: a mensagem basta, sem a pilha de chamadas.
  console.error(error instanceof ConfigError ? error.message : error)
  process.exit(1)
}
