# API — Gestão de Plantões

Base URL: `http://localhost:3000/api`

Todas as rotas (exceto auth) exigem `Authorization: Bearer <access_token>`.

## Auth
---
### POST /auth/registro

```json
{   "nome": "Ana",
    "email": "ana@x.com",
    "senha": "senha123" 
}
```
201 `{"usuario": {"id", "nome", "email", ...} }`
---
### POST /auth/login

```json
{   "email": "ana@x.com",
    "senha": "senha123"
}
```
200 `{"access_token": "...", "usuario": {...} }` + cookie `refresh_token`.
---
### POST /auth/refresh

200 `{ "access_token": "..." }` + novo cookie (rotação).
---
### POST /auth/logout

204 + cookie limpo.
---
## GET /auth/me

200 `{ "usuario": {...}, "configuracao": {...} }`
---

## Vinculos

### GET /Vinculos?apenasAtivos=true

200 `{ "vinculos": [...] }`
---

### POST /vinculos

```json
{
    "nome": "Hospital A",
    "tipo_escala": "X12_36",
    "hora_inicio": "07:00",
    "hora_fim": "19:00",
    "data_ancora": "2026-01-05T10:00:00.000Z",
    "valor_plantao": 100000,
    "dias_semana": [1, 3],       // se PERSONALIZADA
    "datas_especificas": null     // OU
}
```

201 `{ "vinculo": {...} }`

### PUT /vinculos/:id

Body parcial. **200** `{ "vinculo": {...} }`

### PATCH /vinculos/:id/ativo

`{ "ativo": false }` → 200

### DELETE /vinculos/:id

200 `{ "acao": "EXCLUIDO" }` ou `{ "acao": "INATIVO", "motivo": "POSSUI_PLANTOES_REALIZADOS" }`
---

## Plantões

### GET /plantoes?mes=2026-01

200 `{ "mes", "fuso", "plantoes": [...], "conflitos": [...] }`

Cada plantão:
```json
{
    "id": "c..." | null,
    "vinculo_id": "c..." | null,
    "vinculo_nome": "Hospital A",
    "data": "2026-01-05",
    "hora_inicio": "07:00",
    "hora_fim": "19:00",
    "data_fim": "2026-01-05",
    "valor_centavos": 100000,
    "tipo": "DIURNO",
    "origem": "CALCULADO" | "OVERRIDE" | "EXTRA",
    "status": "PREVISTO" | "REALIZADO" | "CANCELADO",
    "observacoes": null,
    "conflito": false
}
```

### POST /plantoes/override
```json
{
    "vinculo_id": "c...",
    "data_hora_inicio": "2026-01-05T10:00:00.000Z",
    "status": "REALIZADO",
    "observacoes": "ok"
}
```
201 `{ "plantao": {...} }`

### PATCH /plantoes/:id/cancelar

200 `{ "plantao": {...} }`

### DELETE /plantoes/:id

200 `{ "acao": "EXCLUIDO" }`
---

## Financeiro

### GET /financeiro?mes=2026-01

**200**
```json
{
  "resumo": {
    "mes": "2026-01",
    "fuso": "America/Sao_Paulo",
    "total": {
      "plantoes": 14,
      "previsto_centavos": 1400000,
      "realizado_centavos": 100000,
      "cancelados": 0,
      "extras": 1
    },
    "por_vinculo": [
      {
        "vinculo_id": "c...",
        "vinculo_nome": "Hospital A",
        "plantoes": 14,
        "previsto_centavos": 1400000,
        "realizado_centavos": 100000
      }
    ]
  }
}
```

## Códigos de erro

| **Code** | **Status** | **Quando** |
| :--- | :--- | :--- |
| `VALIDACAO` | 400 | payload inválido |
| `CREDENCIAIS_INVALIDAS` | 401 | login errado|
| `TOKEN_AUSENTE / TOKEN_EXPIRADO / TOKEN_INVALIDO` | 401 | auth |
| `REFRESH_INVALIDO` | 401 | refresh inválido |
| `VINCULO_NAO_ENCONTRADO` | 404 | vínculo não existe/não é do usuário |
| `PLANTAO_NAO_ENCONTRADO` | 404 | plantão não existe/não é do usuário |
| `PLANTAO_NAO_CALCULADO` | 400	| override em data não calculada |
| `OVERRIDE_JA_EXISTE` | 409 | override duplicado |
| `CONFLITO_HORARIO` | 409 | sobreposição |
| `EMAIL_JA_CADASTRADO` | 409 | registro duplicado | 
| `ERRO_INTERNO` | 500 | inesperado |