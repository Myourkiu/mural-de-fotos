# Arquitetura

O app é um back só, em NestJS, com uma página simples. Cada peça que vai virar um serviço da AWS fica atrás de
uma interface: o contrato diz o que a peça faz, e não como.

## Peças

| Interface | Local (`src/local/`) | Na AWS | O que é igual nos dois |
|---|---|---|---|
| `FileStorage` | `DiskStorage`: pasta no disco | `S3Storage` (em `src/aws/`), **já pronta** | URL temporária assinada: o arquivo não passa pela regra de negócio |
| `PhotosRepository` | `SqlitePhotosRepository` | DynamoDB | Só busca por id, lista por data e escrita com condição |
| `ThumbnailQueue` | `MemoryQueue` | SQS | Quem envia não espera; 3 tentativas e depois desiste, como a DLQ |
| `TokenVerifier` | `DevTokens` (em `src/auth/`) | Cognito | O back só confere um JWT; quem emite é outro |
| `processThumbnail` | chamada pela fila local | Lambda | Recebe as peças de que precisa e não conhece o Nest |

Só o S3 já tem as duas versões, e `STORAGE` escolhe: `AppModule` liga o `LocalStorageModule` ou o
`S3StorageModule`. O resto ainda é só local, no `LocalModule`, e será trocado uma peça por vez.

## O caminho de uma foto

```mermaid
sequenceDiagram
    participant P as Página
    participant B as Back
    participant A as Arquivos
    participant F as Fila
    P->>B: POST /photos/upload-url (tipo e tamanho)
    B-->>P: id da foto e URL assinada, válida por 5 minutos
    P->>A: PUT na URL, com o arquivo, que fica em uploads/
    P->>B: POST /photos (id e legenda)
    B->>A: move para originals/
    B->>A: o arquivo existe? qual o tamanho?
    B->>F: gerar miniatura
    B-->>P: foto em processing
    F->>A: lê o original e grava a miniatura
    F->>B: marca ready ou failed
```

## Decisões

- **O envio não passa pela regra de negócio.** No S3, o back nem vê os bytes: ele só assina a URL. É o que
  permite um container pequeno.
- **A foto espera em `uploads/` até ser registrada.** O S3 apaga por pasta e idade, sem saber o que foi registrado:
  sem a pasta separada, a limpeza levaria as fotos boas. Mover antes de conferir também impede que a URL de envio,
  ainda no prazo, troque o arquivo depois da conferência.
- **O tipo do arquivo faz parte da assinatura.** Enviar outro tipo com a mesma URL é recusado.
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
- **Quem envia e não registra a foto deixa um arquivo em `uploads/`.** No S3, a regra de ciclo de vida apaga; no
  disco, ele fica.
- **No computador, a URL do S3 pode vencer antes dos 5 minutos.** Ela para junto com a credencial do `aws login`.
- **O login de desenvolvimento não tem senha.** Por isso o app só abre neste computador, a menos que `HOST` diga
  outra coisa.
- **A foto original vai como foi enviada**, com o que o celular gravou nela, como o lugar. A miniatura sai limpa.
- **Se a fila recusar a mensagem, a foto fica em `processing`.** A fila em memória nunca recusa; a SQS pode, e isso
  se resolve junto com ela.

## Onde esta parte termina

A conta da AWS está pronta, e o S3 é a primeira peça trocada. Faltam, uma por vez, DynamoDB, Cognito, SQS e Lambda. Depois, a mesma
imagem do Docker vai para o ECR e o Fargate.
