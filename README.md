# Mural de Fotos

Projeto de estudo de AWS: a pessoa entra, envia uma foto com legenda e o sistema gera a miniatura em segundo
plano. Todo mundo vê o mural, e cada um só apaga as próprias fotos.

Nesta primeira parte o app roda inteiro no computador. Cada peça que vai virar um serviço da AWS fica atrás de
uma interface, para depois ser trocada sem mexer na regra de negócio.

| Peça | Agora | Depois |
|---|---|---|
| Fotos e miniaturas | pasta no disco, com URL assinada | S3 |
| Dados das fotos | SQLite | DynamoDB |
| Fila da miniatura | memória | SQS |
| Geração da miniatura | função chamada pela fila | Lambda |
| Login | JWT do próprio back | Cognito |
| Execução | Docker Compose | ECR e ECS com Fargate |

## Rodar

Com Docker e Node 24. Primeiro copie o `.env.example` para `.env` e preencha o `JWT_SECRET` com o que este
comando mostrar:

```bash
node -e "console.log(crypto.randomBytes(32).toString('hex'))"
```

Depois:

```bash
docker compose up --build
```

Abra <http://localhost:18300> e entre com qualquer e-mail. Sem Docker, use `npm ci` e `npm run dev`.

## Por dentro

NestJS 12, TypeScript, SQLite do próprio Node, `sharp` e Vitest. Comece por
[docs/architecture.md](docs/architecture.md), que mostra o caminho de uma foto e o porquê de cada escolha. O
resto está em [docs/INDEX.md](docs/INDEX.md).
