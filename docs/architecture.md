# Arquitetura

O app é um back só, em NestJS, com uma página simples. Cada peça que vai virar um serviço da AWS fica atrás de
uma interface: o contrato diz o que a peça faz, e não como.

## Peças

| Interface | Agora (`src/local/`) | Depois | O que já é igual |
|---|---|---|---|
| `FileStorage` | `DiskStorage`: pasta no disco | S3 | URL temporária assinada: o arquivo não passa pela regra de negócio |
| `PhotosRepository` | `SqlitePhotosRepository` | DynamoDB | Só busca por id, lista por data e escrita com condição |
| `ThumbnailQueue` | `MemoryQueue` | SQS | Quem envia não espera; 3 tentativas e depois desiste, como a DLQ |
| `TokenVerifier` | `DevTokens` (em `src/auth/`) | Cognito | O back só confere um JWT; quem emite é outro |
| `processThumbnail` | chamada pela fila local | Lambda | Recebe as peças de que precisa e não conhece o Nest |

`LocalModule` junta as versões locais. É ele que os adaptadores da AWS vão substituir, um por vez.

## O caminho de uma foto

```mermaid
sequenceDiagram
    participant P as Página
    participant B as Back
    participant A as Arquivos
    participant F as Fila
    P->>B: POST /photos/upload-url (tipo e tamanho)
    B-->>P: id da foto e URL assinada, válida por 5 minutos
    P->>A: PUT na URL, com o arquivo
    P->>B: POST /photos (id e legenda)
    B->>A: o arquivo existe? qual o tamanho?
    B->>F: gerar miniatura
    B-->>P: foto em processing
    F->>A: lê o original e grava a miniatura
    F->>B: marca ready ou failed
```

## Decisões

- **O envio não passa pela regra de negócio.** No S3, o back nem verá os bytes: ele só assina a URL. É o que
  permite um container pequeno.
- **O arquivo é conferido no registro.** A URL do S3 não limita o tamanho do envio, então o back confere depois.
- **O formato é conferido ao gerar a miniatura.** O tipo declarado pode ser mentira. O `sharp` abre o arquivo e
  só JPEG, PNG e WebP passam.
- **Ao apagar, o registro sai antes dos arquivos.** Se um arquivo falhar, sobra um sem dono, o que é melhor que
  uma foto quebrada no mural. O erro vai para o log.
- **A foto pode ser apagada enquanto a miniatura é feita.** `processThumbnail` percebe, ao marcar `ready`, que a
  foto não existe mais e descarta o arquivo que acabou de criar.

## Limites aceitos

- **A fila em memória perde mensagens se o app reiniciar**, e a foto fica em `processing`. É o problema que a SQS
  resolve.
- **Quem pede uma URL e não registra a foto deixa um arquivo sem dono.** No S3, uma regra de ciclo de vida apaga.
- **Até a URL vencer, quem a pediu pode reenviar o arquivo por cima.** No S3 é igual.
- **O login de desenvolvimento não tem senha.** Por isso o app só abre neste computador, a menos que `HOST` diga
  outra coisa.
- **A foto original vai como foi enviada**, com o que o celular gravou nela, como o lugar. A miniatura sai limpa.
- **Se a fila recusar a mensagem, a foto fica em `processing`.** A fila em memória nunca recusa; a SQS pode, e isso
  se resolve junto com ela.

## Onde esta parte termina

Aqui não há conta, credencial, pacote nem recurso da AWS. A parte seguinte começa pela segurança da conta (MFA,
usuário do IAM e alerta de gasto) e troca uma peça por vez: S3, DynamoDB, Cognito, SQS e Lambda. Depois, a mesma
imagem do Docker vai para o ECR e o Fargate.
