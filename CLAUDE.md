# CLAUDE.md — Mural de Fotos

Referência rápida para agentes de IA. Para o detalhe, veja [docs/INDEX.md](docs/INDEX.md).

Projeto de estudo de AWS. Nesta parte o app roda inteiro no computador, sem conta nem pacote da AWS.
Prefira o simples: cada peça precisa ser fácil de explicar numa entrevista.

## Comandos

Node 24. Copie o `.env.example` para `.env` e preencha o `JWT_SECRET`.

```bash
npm run dev      # liga e remonta a cada mudança, em http://localhost:18300
npm test         # Vitest
npm run lint     # ESLint e Prettier
npm run build    # confere os tipos e monta dist/main.js
npm start        # liga o que foi montado
```

## Arquitetura

NestJS 12 e TypeScript, montado pelo Vite.

```
src/
├── main.ts        # Liga: lê a configuração e abre a porta
├── createApp.ts   # Monta a API; os testes usam a mesma montagem
├── app.module.ts  # O que o Nest conhece
├── config.ts      # As variáveis de ambiente
├── health/        # GET /health
├── test-utils/    # A API inteira para os testes
└── __tests__/     # Testes da API inteira
```

## Regras críticas

1. **Segredo só em variável de ambiente, sem valor padrão.** Sem `JWT_SECRET` o app não sobe: um valor
   padrão no repositório público deixaria qualquer um assinar tokens.
2. **Código em inglês, prosa em português.** Comentários, telas, descrições de teste e documentos em português.
3. **`plans/` não vai para o Git.** Antes de um push, `git log --all -- plans` deve vir vazio.
4. **O trabalho vai para a `dev`** e entra na `main` por PR. Commits em Conventional Commits, em inglês, só o
   título, com até 2 arquivos (o código e o teste dele) e sem citar IA.
5. **Documento anda junto com o código**, na mesma entrega.

## Armadilhas

| Armadilha | O certo |
|---|---|
| `import type` de uma classe injetada | `import` comum: o Nest descobre o que injetar pelo tipo, que o `import type` apaga |
| Achar que teste verde garante os tipos | O Vitest não confere tipos: rode `npm run build` |
