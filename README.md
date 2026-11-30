# Gestão de Plantões

Aplicação web para controle de escalas de plantão (12x36, 12x60, personalizadas), com múltiplos vínculos, cálculo automático das datas no mês e controle de receita prevista e realizada.

## Status

Em desenvolvimento — módulo de autenticação.

## Stack

- **Frontend:** HTML, CSS, JavaScript puro
- **Backend:** Node.js + Express
- **Banco:** SQLite (migração futura para PostgreSQL)
- **ORM:** Prisma
- **Autenticação:** JWT (access token) + refresh token em cookie HttpOnly

## Estrutura de pastas
```
gestao-plantoes/
├── backend/
│ ├── src/
│ │ ├── modules/
│ │ │ ├── auth/
│ │ │ ├── usuarios/
│ │ │ ├── vinculos/
│ │ │ ├── escalas/
│ │ │ ├── plantoes/
│ │ │ └── financeiro/
│ │ ├── shared/
│ │ │ ├── middlewares/
│ │ │ ├── utils/
│ │ │ └── prisma/
│ │ └── config/
│ ├── prisma/
│ └── tests/
├── frontend/
└── docs/
```


## Pré-requisitos

- Node.js LTS
- Git

## Como rodar

Consulte os READMEs internos:

- [backend/README.md](backend/README.md)
- [frontend/README.md](frontend/README.md)

## Documentação

A documentação detalhada ficará em `docs/` (a ser criado).