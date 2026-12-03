const test = require('node:test');
const assert = require('node:assert/strict');

const {
  app,
  request,
  limparBanco,
  registrarUsuario,
  login,
  authHeader,
  criarUsuarioELogar,
  prisma,
} = require('./helpers');

test.beforeEach(async () => {
  await limparBanco();
});

test.after(async () => {
  await prisma.$disconnect();
});

test('1) registro válido → 201, sem senha_hash', async () => {
  const res = await request(app).post('/api/auth/registro').send({
    nome: 'Ana', email: 'ana@x.com', senha: 'senha123',
  });
  assert.equal(res.status, 201);
  assert.ok(res.body.usuario.id);
  assert.equal(res.body.usuario.email, 'ana@x.com');
  assert.equal(res.body.usuario.senha_hash, undefined);
});

test('2) registro com email duplicado → 409 EMAIL_JA_CADASTRADO', async () => {
  await registrarUsuario({ email: 'dup@x.com' });
  const res = await request(app).post('/api/auth/registro').send({
    nome: 'Outro', email: 'dup@x.com', senha: 'senha123',
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'EMAIL_JA_CADASTRADO');
});

test('3) registro com payload inválido → 400 VALIDACAO', async () => {
  const res = await request(app).post('/api/auth/registro').send({
    nome: 'A', email: 'x', senha: '1',
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDACAO');
});

test('4) login válido → 200 + cookie', async () => {
  const { body } = await registrarUsuario({ email: 'login@x.com' });
  const res = await request(app).post('/api/auth/login').send({
    email: body.email, senha: body.senha,
  });
  assert.equal(res.status, 200);
  assert.ok(res.body.access_token);
  assert.ok(Array.isArray(res.headers['set-cookie']));
  assert.match(res.headers['set-cookie'][0], /refresh_token=/);
});

test('5) login com senha errada → 401', async () => {
  const { body } = await registrarUsuario({ email: 'wrong@x.com' });
  const res = await request(app).post('/api/auth/login').send({
    email: body.email, senha: 'errada',
  });
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'CREDENCIAIS_INVALIDAS');
});

test('6) /me com token → 200', async () => {
  const { token } = await criarUsuarioELogar({ email: 'me@x.com' });
  const res = await request(app).get('/api/auth/me').set(authHeader(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.usuario.email, 'me@x.com');
  assert.ok(res.body.configuracao);
});

test('7) /me sem token → 401 TOKEN_AUSENTE', async () => {
  const res = await request(app).get('/api/auth/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'TOKEN_AUSENTE');
});

test('8) /me com token inválido → 401 TOKEN_INVALIDO', async () => {
  const res = await request(app).get('/api/auth/me').set(authHeader('token_invalido'));
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'TOKEN_INVALIDO');
});

test('9) refresh com cookie → 200 + rotação', async () => {
  const { cookie } = await criarUsuarioELogar({ email: 'refresh@x.com' });
  const cookieStr = cookie.find((c) => c.startsWith('refresh_token=')).split(';')[0];
  const res = await request(app).post('/api/auth/refresh').set('Cookie', cookieStr);
  assert.equal(res.status, 200);
  assert.ok(res.body.access_token);
  assert.ok(Array.isArray(res.headers['set-cookie']));
});

test('10) refresh reutilizando token antigo → 401', async () => {
  const { cookie } = await criarUsuarioELogar({ email: 'reuse@x.com' });
  const cookieStr = cookie.find((c) => c.startsWith('refresh_token=')).split(';')[0];
  await request(app).post('/api/auth/refresh').set('Cookie', cookieStr);
  const res = await request(app).post('/api/auth/refresh').set('Cookie', cookieStr);
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'REFRESH_INVALIDO');
});

test('11) logout → 204 + cookie limpo', async () => {
  const { cookie } = await criarUsuarioELogar({ email: 'logout@x.com' });
  const cookieStr = cookie.find((c) => c.startsWith('refresh_token=')).split(';')[0];
  const res = await request(app).post('/api/auth/logout').set('Cookie', cookieStr);
  assert.equal(res.status, 204);
});

test('12) refresh após logout → 401', async () => {
  const { cookie } = await criarUsuarioELogar({ email: 'postlogout@x.com' });
  const cookieStr = cookie.find((c) => c.startsWith('refresh_token=')).split(';')[0];
  await request(app).post('/api/auth/logout').set('Cookie', cookieStr);
  const res = await request(app).post('/api/auth/refresh').set('Cookie', cookieStr);
  assert.equal(res.status, 401);
});