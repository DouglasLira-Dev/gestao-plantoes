# Gestão de Plantões

Aplicação web para controle de escalas de plantão (12x36, 12x60, personalizadas), com múltiplos vínculos, cálculo automático das datas no mês, validação de sobreposição e resumo financeiro previsto × realizado.

## Status

**MVP concluído** — módulos de auth, vínculos, escalas, plantões e financeiro.

![CI](https://github.com/DouglasLira-Dev/gestao-plantoes/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

## Stack

- **Frontend:** HTML, CSS, JavaScript puro (servido pelo Express)
- **Backend:** Node.js 20+ + Express
- **Banco:** SQLite (dev), migração futura para PostgreSQL
- **ORM:** Prisma 5
- **Autenticação:** JWT (access) + refresh token em cookie HttpOnly
- **Testes:** `node --test` (unitários da calculadora + integração das rotas)
- **CI:** GitHub Actions (lint + testes)
- **Lint:** ESLint 9 (flat config)

## Funcionalidades

- ✅ Autenticação (registro, login, refresh com rotação, logout, `/me`)
- ✅ Vínculos: CRUD, normalização de horas (12x36, 12x60, personalizada)
- ✅ Escalas: calculadora de datas (ciclo, dias da semana, datas específicas)
- ✅ Plantões: modelo híbrido (calculados + overrides + extras), validação de sobreposição, cancelamento
- ✅ Calendário mensal interativo com ações (marcar realizado, cancelar, editar observação, excluir, lançar extra avulso)
- ✅ Financeiro: resumo previsto × realizado por vínculo e total
- ✅ Testes: 40 unitários (calculadora) + 49 integração (rotas)
- ✅ CI: lint + testes em cada push/PR

## Estrutura
```
gestao-plantoes/
├── backend/ # API Express + Prisma + testes
├── frontend/ # HTML/CSS/JS puro
├── docs/ # Arquitetura e API
└── .github/workflows # CI
```

## Pré-requisitos

- **Node.js 20 LTS** (ou superior)
- **Git**

## Como rodar

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env   # edite com segredos fortes (ver backend/README.md)
npx prisma migrate dev
npm run dev
```
O servidor sobe em `http://localhost:3000`.

### 2. Frontend

O frontend é servido pelo próprio Express. Abra `http://localhost:3000/` no navegador.

### 3. Testes

```bash
cd backend
npm test        # 49 testes de integração
npm run lint    # ESLint
```

## Documentação

- [docs/ARQUITETURA.md](/docs/ARQUITETURA.md) — camadas, modelo de dados, segurança.

- [docs/API.md](/docs/API.md) — rotas, payloads, códigos de erro.

- [backend/README.md](/backend/README.md) — setup, scripts, variáveis de ambiente.

- [frontend/README.md](/frontend/README.md) — estrutura do front, fluxo de auth.

## Scripts (backend)

| **Comando** | **O que faz** |
| :-- | :-- |
| `npm run dev` | Sobe com nodemon (reload automático) |
| `npm start` | Sobe com node (sem reload) |
| `npm test` | Roda a suíte (pretest aplica schema no test.db) |
| `npm run lint` | ESLint |
| `npm run prisma:migrate` | Aplica migrações |
| `npm run prisma:studio` | Abre Prisma Studio |

## Segurança

- Access token JWT (15min), refresh token em cookie HttpOnly + SameSite=Strict + Path=/api/auth.

- Rotação de refresh a cada uso.

- Timing attack mitigado no login.

- Isolamento por `usuario_id` em todas as queries.

- Senhas com bcrypt (custo 10).

## Licença

Este projeto está licenciado sob a [MIT License](LICENSE).