# Arquitetura - Gestão de Plantões

## Visão geral

Aplicação web para controle de escalas de plantão, com backend Node.js + Express + Prisma + SQLite e frontend HTML/CSS/JS puro.

## Camadas
```
┌─────────────────────────────────────────────────────┐
│ Frontend (HTML/CSS/JS) │
│ - Servido pelo Express (express.static) │
│ - api.js: fetch com refresh automático │
└──────────────────────┬──────────────────────────────┘
│ HTTP
┌──────────────────────▼──────────────────────────────┐
│ Backend (Express) │
│ ┌──────────────────────────────────────────────┐ │
│ │ Controller (req/res → service) │ │
│ └──────────────────────┬───────────────────────┘ │
│ ┌──────────────────────▼───────────────────────┐ │
│ │ Service (regras de negócio) │ │
│ └──────────────────────┬───────────────────────┘ │
│ ┌──────────────────────▼───────────────────────┐ │
│ │ Repository (Prisma) │ │
│ └──────────────────────┬───────────────────────┘ │
└─────────────────────────┼───────────────────────────┘
│ SQL
┌─────────────────────────▼───────────────────────────┐
│ Banco (SQLite em dev, PostgreSQL em produção) │
└─────────────────────────────────────────────────────┘
```

# Módulos
```
| Módulo | Responsabilidade |
|---|---|
| `auth` | Registro, login, refresh (rotação), logout, `/me` |
| `usuarios` | Perfil, configuração |
| `vinculos` | CRUD de vínculos (locais de trabalho + escalas) |
| `escalas` | Calculadora pura de datas (ciclo, dias, datas específicas) |
| `plantoes` | Service híbrido (calculados + overrides + extras) + sobreposição |
| `financeiro` | Agregação de resumo (previsto × realizado) |
```

## Modelo de dados

- **Usuario** 1:1 **ConfiguracaoUsuario** (JSON de preferências)
- **Usuario** 1:N **RefreshToken** (rotação, multi-dispositivo)
- **Usuario** 1:N **Vinculo** (locais de trabalho)
- **Vinculo** 1:N **Plantao** (REGULAR = gerado; EXTRA = avulso)

### Escalas suportadas

- **X12_36**: 12h trabalho + 36h descanso (ciclo 48h).
- **X12_60**: 12h trabalho + 60h descanso (ciclo 72h).
- **PERSONALIZADA**: por dias da semana OU datas específicas.

## Segurança

- **Access token JWT** (curto, 15min) com `sub` e `email`.
- **Refresh token** opaco (128 hex chars), hash SHA-256 no banco, cookie HttpOnly + SameSite=Strict + Path=/api/auth.
- **Rotação** de refresh a cada uso (revoga o anterior).
- **Timing attack** mitigado (bcrypt.compare contra hash fictício quando o e-mail não existe).
- **Isolamento** por `usuario_id` em todas as queries.

## Fluxo de autenticação

1. POST /api/auth/registro → 201
2. POST /api/auth/login → + access_token (body) + refresh (cookie HttpOnly)
3. GET /api/auth/me (Authorization: Bearer) → 200
4. POST /api/auth/refresh (cookie) → 200 + novo par (rotação)
5. POST /api/auth/logout (cookie) → 204 + revoga no banco

## Testes

- **Unitários da calculadora** (`tests/escalas/`): 40 testes, sem banco.
- **Integração** (`tests/integration/`): 49 testes, banco `test.db` isolado.
- **CI** (GitHub Actions): lint + testes em cada push/PR.

## Decisões de design

- **SQLite em dev** (migração para PostgreSQL planejada).
- **Enums como String** (SQLite/Prisma 5 não suporta enums nativos). Validação via Zod.
- **Valores monetários em centavos** (Int) — evita float.
- **Plantão pertence ao mês da data de início** (decisão de negócio).
- **Cancelado libera o horário** (não entra em conflito).
- **Encostamento não é conflito** (07:00–19:00 + 19:00–07:00 é permitido).