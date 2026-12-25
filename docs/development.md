# Desenvolvimento

## Ligar o app

1. `npm ci`
2. Copie o `.env.example` para `.env`.
3. Gere o `JWT_SECRET` e cole no `.env`: `node -e "console.log(crypto.randomBytes(32).toString('hex'))"`
4. `npm run dev` e abra <http://localhost:18300/health>.

## Variáveis de ambiente

| Variável | Obrigatória | O que é |
|---|---|---|
| `JWT_SECRET` | sim | Chave que assina os tokens de login, com 32 caracteres ou mais |
| `PORT` | não (18300) | Porta da API |

`src/config.ts` lê tudo uma vez, ao ligar. Se algo falta ou está errado, o app não sobe e diz qual variável é.

## Testes

- `*.spec.ts`, ao lado do código: uma peça sozinha.
- `src/__tests__/*.test.ts`: a API inteira, montada por `createApp` como em produção.

O teste vem antes do código, e precisa ser visto falhando.

## Git

Trabalho na `dev`, com PR para a `main`. Commits em Conventional Commits, em inglês, só o título, com até 2
arquivos.
