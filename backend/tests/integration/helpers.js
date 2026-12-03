const request = require('supertest');

const { app, prisma } = require('./setup');

/**
 * Limpa todas as tabelas na ordem correta (filhas primeiro).
 */
async function limparBanco() {
  await prisma.plantao.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.vinculo.deleteMany();
  await prisma.configuracaoUsuario.deleteMany();
  await prisma.usuario.deleteMany();
}

/**
 * Registra um usuário. Retorna o usuário criado (sem senha_hash).
 */
async function registrarUsuario(dados = {}) {
  const body = {
    nome: 'Teste',
    email: `u-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@x.com`,
    senha: 'senha123',
    ...dados,
  };
  const res = await request(app).post('/api/auth/registro').send(body);
  return { usuario: res.body.usuario, body };
}

/**
 * Faz login. Retorna { token, cookie }.
 * O cookie é o header `set-cookie` (array com 1 ou mais strings).
 */
async function login(email, senha) {
  const res = await request(app).post('/api/auth/login').send({ email, senha });
  if (res.status !== 200) {
    throw new Error(`Login falhou (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return {
    token: res.body.access_token,
    cookie: res.headers['set-cookie'] || [],
    usuario: res.body.usuario,
  };
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Combina registrar + login. Retorna { usuario, token, cookie, email, senha }.
 */
async function criarUsuarioELogar(overrides = {}) {
  const { usuario, body } = await registrarUsuario(overrides);
  const { token, cookie } = await login(body.email, body.senha);
  return { usuario, token, cookie, email: body.email, senha: body.senha };
}

/**
 * Cria um vínculo. Retorna o vínculo criado.
 */
async function criarVinculo(token, overrides = {}) {
  const body = {
    nome: 'Hosp Teste',
    tipo_escala: 'X12_36',
    hora_inicio: '07:00',
    hora_fim: '19:00',
    data_ancora: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
    valor_plantao: 100000,
    ...overrides,
  };
  const res = await request(app).post('/api/vinculos').set(authHeader(token)).send(body);
  if (res.status !== 201) {
    throw new Error(`Criar vínculo falhou (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.vinculo;
}

module.exports = {
  app,
  prisma,
  request,
  limparBanco,
  registrarUsuario,
  login,
  authHeader,
  criarUsuarioELogar,
  criarVinculo,
};