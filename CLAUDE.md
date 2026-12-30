# CLAUDE.md — Mural de Fotos

Referência rápida para agentes de IA. Para o detalhe, veja [docs/INDEX.md](docs/INDEX.md).

Projeto de estudo de AWS. O app roda inteiro no computador, e cada peça é trocada por um serviço da AWS, uma por
vez. Já trocada: as fotos, no S3, com `STORAGE=s3`.
Prefira o simples: cada peça precisa ser fácil de explicar numa entrevista.

## Comandos

Node 24. Copie o `.env.example` para `.env` e preencha o `JWT_SECRET`.

```bash
npm run dev      # liga e remonta a cada mudança, em http://localhost:18300
npm test         # Vitest
npm run lint     # ESLint e Prettier (npm run format arruma)
npm run build    # confere os tipos e monta dist/main.js
npm start        # liga o que foi montado
docker compose up --build   # o mesmo app, na imagem que vai para a AWS
```

## Arquitetura

NestJS 12 e TypeScript, montado pelo Vite. Caminho de um pedido: guard → controller → service → interface →
peça local ou da AWS. Visão completa: [docs/architecture.md](docs/architecture.md).

```
src/
├── main.ts        # Liga: lê a configuração e abre a porta
├── createApp.ts   # Monta a API; os testes usam a mesma montagem
├── app.module.ts  # O que o Nest conhece
├── config.ts      # As variáveis de ambiente
├── auth/          # Guard, @Public(), @CurrentUser() e o login de desenvolvimento
├── health/        # GET /health
├── photos/        # Rotas, regras e a interface do repositório
├── thumbnail/     # processThumbnail: a função que vira Lambda
├── storage/       # Interface dos arquivos (S3)
├── queue/         # Interface da fila (SQS)
├── local/         # As versões que rodam no computador: disco, SQLite e memória
├── aws/           # As versões da AWS: S3
├── test-utils/    # A API inteira para os testes
└── __tests__/     # Testes da API inteira e da arquitetura
public/index.html  # A página, sem framework
```

## Regras críticas

1. **Regra de negócio não conhece a infraestrutura.** `photos/` e `thumbnail/` só importam interfaces, nunca
   `local/`, `aws/` nem `@aws-sdk`. É o que permite trocar uma peça sem mexer no resto. `thumbnail/` também não importa
   o Nest, porque vai rodar na Lambda. Trava: `src/__tests__/architecture.arch.test.ts`.
2. **O repositório só tem operações que o DynamoDB faz bem**: buscar por id, listar por data e escrever com
   condição. Nada de `OFFSET`, `JOIN` ou busca por texto, que depois não teriam para onde ir.
3. **Toda rota exige token.** A que ninguém marcou com `@Public()` nasce fechada.
4. **O dono vem do token, nunca do corpo**, e foto de outra pessoa responde 404, igual a uma que não existe.
5. **A mesma mensagem pode chegar duas vezes.** `processThumbnail` precisa dar o mesmo resultado: a SQS repete
   entregas.
6. **Segredo só em variável de ambiente, sem valor padrão.** Sem `JWT_SECRET` o app não sobe: um valor padrão
   no repositório público deixaria qualquer um assinar tokens.
7. **Código em inglês, prosa em português.** Comentários, telas, descrições de teste e documentos em português.
8. **`plans/` não vai para o Git.** Antes de um push, `git log --all -- plans` deve vir vazio.
9. **O trabalho vai para a `dev`** e entra na `main` por PR. Commits em Conventional Commits, em inglês, só o
   título, com até 2 arquivos (o código e o teste dele) e sem citar IA.
10. **Documento anda junto com o código**, na mesma entrega.

## Armadilhas

| Armadilha | O certo |
|---|---|
| `import type` de uma classe injetada | `import` comum: o Nest descobre o que injetar pelo tipo, que o `import type` apaga |
| Achar que teste verde garante os tipos | O Vitest não confere tipos: rode `npm run build` |
| Confiar no tipo ou no tamanho que a pessoa declarou | O tamanho é conferido no registro, e o formato, ao gerar a miniatura |
| `jwtVerify` sem `requiredClaims` | Um token sem prazo valeria para sempre |
| Tirar o `requestChecksumCalculation` do cliente do S3 | A URL de envio levaria a soma de verificação de um arquivo vazio |
| `innerHTML` na página | `textContent`: a legenda é texto de outra pessoa |
| Trocar o `JWT_SECRET` com fotos guardadas | O id de cada pessoa sai dele: as fotos antigas ficam sem dono |
| `LIMIT` com desempate só pela data | A lista ordena por data **e** id, ou a página seguinte pularia fotos do mesmo instante |
