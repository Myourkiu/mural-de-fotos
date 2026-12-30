# Desenvolvimento

## Ligar o app

1. `npm ci`
2. Copie o `.env.example` para `.env`.
3. Gere o `JWT_SECRET` e cole no `.env`: `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`
4. `npm run dev` e abra <http://localhost:18300>.

## Variáveis de ambiente

| Variável | Obrigatória | O que é |
|---|---|---|
| `JWT_SECRET` | sim | Assina os tokens de login e as URLs das fotos, com 32 caracteres ou mais |
| `DEV_LOGIN_ENABLED` | não (desligado) | `true` liga o login só com e-mail, sem senha. Nunca num endereço público |
| `HOST` | não (`127.0.0.1`) | De onde se alcança o app. O padrão é só este computador. No container, `0.0.0.0` |
| `PORT` | não (18300) | Porta da API |
| `DATA_DIR` | não (`data`) | Pasta do banco e, sem o S3, das fotos. No container, `/data` |
| `STORAGE` | não (`local`) | `local` guarda as fotos no disco; `s3`, no bucket |
| `S3_BUCKET` | só com `STORAGE=s3` | Nome do bucket |
| `AWS_REGION` | não (`us-east-1`) | Região do bucket |

`src/config.ts` lê tudo uma vez, ao ligar. Se algo falta ou está errado, o app não sobe e diz qual variável é.

## Fotos no S3

1. Entre na AWS com `aws login`. O app usa essa credencial, que é temporária: nenhuma chave vai no `.env`.
2. No `.env`, ponha `STORAGE=s3`, o `S3_BUCKET` e outro `DATA_DIR`, como `data-s3`. O banco guarda só os dados das
   fotos: com a mesma pasta, o mural mostraria fotos que ficaram no disco.
3. `npm run dev`.

O bucket é privado e precisa de duas configurações: o CORS, com a origem `http://localhost:18300`, o método `PUT`
e o cabeçalho `content-type`; e uma regra de ciclo de vida que apaga `uploads/` depois de 1 dia. O `GET` fica fora
do CORS porque a página mostra as fotos com `<img>`, que não precisa dele. O Docker Compose continua com as fotos no
disco.

## Docker

`docker compose up --build` monta a imagem e liga o app na mesma porta, lendo o `JWT_SECRET` do `.env`. Pare o
`npm run dev` antes. As fotos ficam no volume `data`: sobrevivem ao container e somem com
`docker compose down -v`. A porta só abre neste computador, porque o login não pede senha.

## Testes

- `*.spec.ts`, ao lado do código: uma peça sozinha.
- `src/__tests__/*.test.ts`: a API inteira, montada por `createApp` como em produção, numa pasta temporária.
- O S3 é testado sem conta da AWS: assinar é uma conta local, e os pedidos ao bucket são falsos. O bucket de
  verdade é conferido à mão.
- `src/__tests__/architecture.arch.test.ts`: a trava dos imports.

O teste vem antes do código, e precisa ser visto falhando. A tela não tem teste automático: confira no navegador.

O CI roda lint, testes, build e a montagem da imagem em todo PR.

## Git

Trabalho na `dev`, com PR para a `main`. Commits em Conventional Commits, em inglês, só o título, com até 2
arquivos.
