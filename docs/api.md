# API

Endereço local: `http://localhost:18300`. Toda rota pede `Authorization: Bearer <token>`, salvo as marcadas como
públicas.

| Rota | O que faz | Resposta |
|---|---|---|
| `GET /health` (pública) | Diz se o app está de pé | 200 `{ status }` |
| `POST /dev/login` (pública) | Troca `{ email }` por um token de 8 horas. Só existe com `DEV_LOGIN_ENABLED=true` | 200 `{ token }` |
| `POST /photos/upload-url` | Recebe `{ contentType, size }` e devolve onde enviar o arquivo | 201 `{ photoId, uploadUrl }` |
| `PUT <uploadUrl>` (pública, assinada) | Envia o arquivo, com o mesmo `Content-Type` declarado | 200 |
| `POST /photos` | Registra `{ photoId, caption }`. Repetir devolve a mesma foto | 201, uma foto |
| `GET /photos?cursor=` | O mural de todos, 20 por vez, da mais nova para a mais antiga | 200 `{ items, nextCursor }` |
| `DELETE /photos/:id` | Apaga de vez uma foto própria | 204 |

`uploadUrl`, `photoUrl` e `thumbnailUrl` valem 5 minutos. Com as fotos no disco, são endereços
relativos (`/local-files/...`); no S3, completos. Quem usa só repassa a URL, sem montar nem ler.

## Uma foto

```json
{
  "id": "5b0f7d0e-6a53-4f0e-9d0a-1f1c7a0f5a11",
  "caption": "Praia",
  "status": "ready",
  "createdAt": "2027-01-01T12:00:00.000Z",
  "mine": true,
  "photoUrl": "/local-files/originals/…",
  "thumbnailUrl": "/local-files/thumbnails/…"
}
```

- `status`: `processing` (miniatura na fila), `ready` ou `failed` (3 tentativas sem sucesso).
- `thumbnailUrl` é `null` enquanto não está `ready`.
- `mine` diz se quem pediu é o dono. O e-mail do dono não aparece; o id dele, sem significado fora do app,
  faz parte do caminho em `photoUrl`.

## Limites

- Foto JPEG, PNG ou WebP, até 10 MB. HEIC, o padrão do iPhone, não é aceito.
- Legenda de 1 a 200 letras, sem contar espaços em volta.
- Miniatura em WebP, com 400 px de largura. Foto menor não é esticada.

## Erros

O corpo é o do Nest: `{ statusCode, message, error }`. Em erro de validação, `message` é uma lista.

| Status | Quando |
|---|---|
| 400 | Corpo inválido, campo desconhecido, tipo de arquivo não aceito ou cursor inválido |
| 401 | Sem token, ou token vencido ou inválido |
| 403 | URL assinada vencida, alterada ou usada para outra ação |
| 404 | Foto que não existe, de outra pessoa, ou registrada sem o arquivo enviado |
| 413 | Foto maior que 10 MB |
