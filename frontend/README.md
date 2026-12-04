# Frontend — Gestão de Plantões

Interface web em HTML, CSS e JavaScript puro (sem framework).

## Como o front é servido

O frontend **não** tem build nem servidor próprio. Ele é servido pelo **próprio Express** do backend, via `express.static`, em:

http://localhost:3000/

Ou seja: suba o backend (`npm run dev` em `backend/`) e acesse `http://localhost:3000/` no navegador. O `app.js` monta `express.static(path.join(__dirname, '../../frontend'))`.

## Fluxo de autenticação

1. **Cadastro** (`registro.html`): usuário preenche nome, e-mail, senha e confirmação. Ao enviar, o front chama `POST /api/auth/registro`. Em sucesso, redireciona para `index.html` (sem auto-login).
2. **Login** (`index.html`): usuário preenche e-mail e senha. O front chama `POST /api/auth/login`, guarda o `access_token` **em memória** (variável global) e o servidor seta o cookie `refresh_token` (HttpOnly). Redireciona para `dashboard.html`.
3. **Sessão** (`dashboard.html`): ao carregar, chama `GET /api/auth/me` para validar. Se o `access_token` em memória estiver ausente (aba nova), o `api.js` tenta `POST /api/auth/refresh` automaticamente via cookie. Em sucesso, exibe a saudação.
4. **Logout**: chama `POST /api/auth/logout`, que revoga o refresh no banco e limpa o cookie. O front limpa o estado local e volta para `index.html`.

## Refresh automático (anti-loop)

O `api.js` implementa:

-   Em `res.status === 401` **e** a URL **não** é `/auth/refresh` **e** é a primeira tentativa → chama `refreshAccessToken()` e **repete** a requisição original uma única vez.
-   Se a repetição também der 401 → limpa tokens, redireciona para `index.html`  e lança erro.
-   Se a URL **é** `/auth/refresh` e deu 401 → não tenta refresh (evita recursão).

O parâmetro interno `_retry` marca que já tentamos refresh nesta chamada.

## Estrutura de arquivos
```
frontend/
├── index.html              # login
├── registro.html           # cadastro
├── dashboard.html          # dashboard protegido
├── vinculos.html           # CRUD de vínculos
├── calendario.html         # calendário mensal + resumo financeiro
├── css/
│   ├── base.css            # reset, variáveis, tipografia
│   ├── components.css      # campos, botões, cards, menu
│   └── calendario.css      # grade do calendário
└── js/
    ├── config.js           # API_BASE_URL
    ├── utils.js            # helpers compartilhados
    ├── api.js              # apiFetch + refreshAccessToken
    ├── auth.js             # estado de auth
    ├── nav.js              # menu compartilhado
    ├── financeiro.js       # resumo financeiro
    ├── login.js
    ├── registro.js
    ├── dashboard.js
    ├── vinculos.js
    └── calendario.js
```

## Ordem de carregamento dos scripts

Em **todas** as páginas:

config.js → utils.js → api.js → auth.js → nav.js → financeiro.js → <página>.js


`api.js` referencia funções de `auth.js` (`getAccessToken`, `setAccessToken`, `clearAccessToken`, `setUsuarioAtual`). Como scripts clássicos compartilham escopo global, o `api.js` só precisa que essas funções **existam no momento da chamada** (runtime), não no carregamento. Mas a ordem acima é a mais segura.

## Segurança no cliente

- O **access token nunca vai para `localStorage`** (mitiga XSS). Fica só em memória.
- O **refresh token** fica em cookie `HttpOnly` — inacessível a JavaScript.
- `credentials: 'include'` em todas as chamadas `fetch` para enviar o cookie.
- Em produção, trocar `API_BASE_URL` em `config.js` para o domínio real (HTTPS).

## Notas

- Não há bundler, transpilador ou minificador. O código roda direto no navegador.
- CSS usa variáveis CSS (`:root`) e classes utilitárias simples.
- O dashboard é um **placeholder** — o painel de plantões (vínculos, escalas, financeiro) virá nos próximos módulos.