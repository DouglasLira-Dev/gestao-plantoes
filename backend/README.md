# Backend — Gestão de Plantões

![CI](https://github.com/DouglasLira-Dev/gestao-plantoes/actions/workflows/ci.yml/badge.svg)

API Express + Prisma + SQLite para o sistema de gestão de plantões.

## Pré-requisitos

- Node.js LTS (testado com v20.x)
- Git

## Setup

A partir de `backend/`:

```bash
# 1. Instalar dependências
npm install

# 2. Criar o .env a partir do exemplo
#    (Windows PowerShell)
Copy-Item .env.example .env
#    (Linux/macOS/Git Bash)
cp .env.example .env

# 3. Gerar segredos fortes para JWT e substituir no .env
#    Windows PowerShell:
$s1 = -join ((1..128) | ForEach-Object { '{0:x}' -f (Get-Random -Max 16) })
$s2 = -join ((1..128) | ForEach-Object { '{0:x}' -f (Get-Random -Max 16) })
Write-Host "JWT_SECRET=$s1"
Write-Host "JWT_REFRESH_SECRET=$s2"
#    Linux/macOS:
#    openssl rand -hex 64   (gere dois, um para cada variável)

# 4. Aplicar migrações e gerar o client Prisma
npx prisma migrate dev

# 5. Subir o servidor em modo desenvolvimento
npm run dev
```

O servidor sobe em http://localhost:3000 (ou na porta definida em `PORT` no `.env`).

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` | Sobe com `nodemon` (reload automático) |
| `npm start` | Sobe com `node` (sem reload) |
| `npm run prisma:generate` | Gera o Prisma Client |
| `npm run prisma:migrate` | Aplica migrações pendentes em dev |
| `npm run prisma:studio` | Abre o Prisma Studio (UI do banco) |
| `npm test` | Roda a suíte completa (89 testes) |
| `npm run test:integration` | Só os testes de integração (49) |
| `npm run test:escalas` | Só os testes da calculadora (40) |
| `npm run lint` | ESLint |
| `npm run lint:fix` | ESLint com correção automática |

## Variáveis de ambiente

Ver `.env.example`. O `env.js` valida com Zod e não sobe se algo estiver inválido:

| **Variável** | **Obrigatória** | **Default** | **Observação** |
| --- | --- | --- | --- |
| `PORT` | não | `3000` |  |
| `NODE_ENV` | não | `development` | `development` , `production` , `test` |
| `DATABASE_URL` | **sim** | -- | SQLite local: `file:./dev.db` |
| `JWT_SECRET` | **sim** | -- | ≥ 32 chars |
| `JWT_REFRESH_SECRET` | **sim** | -- | ≥ 32 chars, **diferente** de `JWT_SECRET` |
| `JWT_ACCESS_EXPIRES_IN` | não | `15m` | formato `15m`, `1h`, `7d` |
| `JWT_REFRESH_EXPIRES_IN` | não | `7d` | |
| `FRONTEND_ORIGIN` | não | `http://localhost:3000` | usado no CORS |

## Rotas da API

### Auth

| **Método** | **Rota** | **Autenticado** | **Corpo** | **Resposta** |
| --- | --- | --- | --- |
| POST | `/api/auth/registro` | não | `{ nome, email, senha }` | `201 { usuario }` |
| POST | `/api/auth/login` | não | `{ email, senha }` | `200 { access_token, usuario }` + cookie `refresh_token` |
| POST | `/api/auth/refresh` | cookie | -- | `200 { access_token }` + novo cookie |
| POST | `/api/auth/logout` | cookie | -- | `204` + cookie limpo |
| GET | `/api/auth/me` | Bearer | -- | `200 { usuario, configuracao }` |

## Códigos de erro

Formato: `{ error: { code, message } }` (e `detalhes` em erros de validação).

| **Code** | **Status** | **Quando** |
| :--- | :--- | :--- | :--- |
| `VALIDACAO` | 400 | Zod falhou |
| `CREDENCIAIS_INVALIDAS` | 401 | e-mail ou senha errados |
| `REFRESH_INVALIDO` | 401 | cookie ausente, inválido, revogado ou expirado |
| `TOKEN_AUSENTE` | 401 | sem header `Authorization: Bearer` |
| `TOKEN_EXPIRADO` | 401 | JWT expirado |
| `TOKEN_INVALIDO` | 401 | JWT inválido |
| `USUARIO_NAO_ENCONTRADO` | 404 | `/me` com usuário deletado |
| `EMAIL_JA_CADASTRADO` | 409 | registro com e-mail duplicado |
| `ROTA_NAO_ENCONTRADA` | 404 | rota `/api/*` inexistente |
| `ERRO_INTERNO` | 500 | erro inesperado |

## Estruturas de pastas

```
backend/
├── prisma/
│   ├── schema.prisma           # modelo de dados
│   ├── migrations/             # migrações versionadas
│   └── dev.db                  # SQLite local (gitignored)
├── src/
│   ├── modules/
│   │   ├── auth/               # login, refresh, logout, me
│   │   ├── usuarios/           # registro e perfil
│   │   ├── vinculos/           # CRUD de vínculos + normalização de horas
│   │   ├── escalas/            # calculadora de datas (ciclo, dias, datas)
│   │   ├── plantoes/           # modelo híbrido + sobreposição
│   │   └── financeiro/         # resumo previsto x realizado
│   ├── shared/
│   │   ├── middlewares/        # auth, error
│   │   ├── utils/              # token.utils
│   │   └── prisma/             # client singleton
│   ├── config/
│   │   └── env.js              # validação de variáveis
│   ├── app.js                  # Express app (middlewares, rotas)
│   └── server.js               # bootstrap (app.listen)
└── tests/                      # unitários (escalas)
```

## Notas sobre o banco

- **SQLite** em dev. A migração para PostgreSQL está prevista.
- **Enums** não são suportados pelo conector SQLite no Prisma 5.x. Os campos `tipo_escala`, `tipo` e `status` são `String` com valores válidos documentados no `schema.prisma`. A validação fica no service (Zod).
- Valores monetários são **Int em centavos.**
- O singleton do `PrismaClient` em `src/shared/prisma/client.js` evita esgotar conexões com o reload do `nodemon`.

## Segurança

- Access token JWT com `sub` e `e-mail`, expiração curta (default 15m).
- Refresh token **opaco** (não-JWT), com 512 bits de entropia, persistido como **hash SHA-256** no banco. O valor em claro só existe no cookie HttpOnly.
- **Rotação:** cada refresh revoga o token anterior e emite um novo par.
- **Logout** revoga o refresh token no banco (não só limpa o cookie).
- **Timing attack no login:** quando o e-mail não existe, ainda rodamos `bcrypt.compare` contra hash fictício para gastar tempo parecido.
- Cookie: `HttpOnly`, `SameSite=Strict`, `Secure` em produção, `Path=/api/auth`.

## Testes

A suíte de testes é composta por:

- **Testes unitários da calculadora** (`tests/escalas/`): 40 testes, sem banco.
- **Testes de integração** (`tests/integration/`): 49 testes, com banco `test.db` isolado.

### Como rodar

```bash
cd backend
npm install
npm test
```

O que acontece:

1. `pretest` aplica o schema no `prisma/test.db` (banco de teste) e regenera o Prisma Client.
2. `test` roda a suíte (`node --test --test-concurrency=1`).
3. Cada teste limpa o banco no `beforeEach`.
4. O banco de dev (`prisma/dev.db`) **não é tocado.**

### **Rodar só integração**

```bash
npm run test:integration
```

### **Rodar só a calculadora**

```bash
npm run test:escalas
```

### **Limpar o banco de teste**

O `test.db` é recriado no próximo `npm test`. Se quiser apagar manualmente:

```bash
rm prisma/test.db
# ou no PowerShell:
Remove-Item prisma/test.db
```

### **CI**

O `.env.test` é **versionado** (com segredos falsos), então a suíte roda em qualquer máquina sem configuração extra. No CI, o `pretest` roda automaticamente via `npm test`.

## CI

O workflow `.github/workflows/ci.yml` roda a suíte de testes em cada push na `main` e em cada pull request. O status aparece no badge acima.

O CI:
1. Instala dependências com `npm ci`.
2. Roda `npm test` (que aplica o schema no `test.db` e executa os 49 testes).

 Não há segredos reais no CI, o `.env.test` tem segredos falsos versionados.

## Lint

O projeto usa **ESLint 9** com flat config (`eslint.config.js`).

```bash
npm run lint        # verifica
npm run lint:fix    # corrige automaticamente
```

### Regras principais:

- `no-unused-vars` (com `_` para args ignorados)
- `no-var`, `prefer-const`, `eqeqeq`
- `no-throw-literal`
- `no-console` (só `warn`/`error` permitidos; `log` vira aviso)

Testes (`tests/**`) têm regras relaxadas (permitem `console.log`).

O CI roda `npm run lint` **antes** de `npm test`, se o lint falhar, o merge fica bloqueado.