const test = require('node:test');
const assert = require('node:assert/strict');

const {
  app,
  request,
  limparBanco,
  criarUsuarioELogar,
  criarVinculo,
  authHeader,
  prisma,
} = require('./helpers');

test.beforeEach(async () => { await limparBanco(); });
test.after(async () => { await prisma.$disconnect(); });

test('1) criar X12_36 com horas erradas → 201, normalizadas 12/36', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v1@x.com' });
  const res = await request(app).post('/api/vinculos').set(authHeader(token)).send({
    nome: 'Hosp A', tipo_escala: 'X12_36',
    hora_inicio: '07:00', hora_fim: '19:00',
    data_ancora: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
    valor_plantao: 100000,
    horas_trabalho: 99, horas_descanso: 99,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.vinculo.horas_trabalho, 12);
  assert.equal(res.body.vinculo.horas_descanso, 36);
});

test('2) criar PERSONALIZADA sem dias/datas → 400 VALIDACAO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v2@x.com' });
  const res = await request(app).post('/api/vinculos').set(authHeader(token)).send({
    nome: 'Hosp P', tipo_escala: 'PERSONALIZADA',
    hora_inicio: '07:00', hora_fim: '19:00',
    data_ancora: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
    valor_plantao: 100000,
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDACAO');
});

test('3) criar com hora_inicio inválida → 400', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v3@x.com' });
  const res = await request(app).post('/api/vinculos').set(authHeader(token)).send({
    nome: 'Hosp X', tipo_escala: 'X12_36',
    hora_inicio: '25:00', hora_fim: '19:00',
    data_ancora: new Date().toISOString(), valor_plantao: 100000,
  });
  assert.equal(res.status, 400);
});

test('4) isolamento: A não vê vínculos de B', async () => {
  const a = await criarUsuarioELogar({ email: 'a@x.com' });
  const b = await criarUsuarioELogar({ email: 'b@x.com' });
  await criarVinculo(a.token, { nome: 'A Hosp' });
  await criarVinculo(b.token, { nome: 'B Hosp' });

  const resA = await request(app).get('/api/vinculos').set(authHeader(a.token));
  assert.equal(resA.body.vinculos.length, 1);
  assert.equal(resA.body.vinculos[0].nome, 'A Hosp');

  const resB = await request(app).get('/api/vinculos').set(authHeader(b.token));
  assert.equal(resB.body.vinculos.length, 1);
  assert.equal(resB.body.vinculos[0].nome, 'B Hosp');
});

test('5) GET /:id de outro usuário → 404', async () => {
  const a = await criarUsuarioELogar({ email: 'a5@x.com' });
  const b = await criarUsuarioELogar({ email: 'b5@x.com' });
  const vA = await criarVinculo(a.token);
  const res = await request(app).get(`/api/vinculos/${vA.id}`).set(authHeader(b.token));
  assert.equal(res.status, 404);
});

test('6) atualizar mudando tipo para X12_60 → horas 12/60', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v6@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).put(`/api/vinculos/${v.id}`).set(authHeader(token))
    .send({ tipo_escala: 'X12_60' });
  assert.equal(res.status, 200);
  assert.equal(res.body.vinculo.horas_trabalho, 12);
  assert.equal(res.body.vinculo.horas_descanso, 60);
});

test('7) atualizar de outro usuário → 404', async () => {
  const a = await criarUsuarioELogar({ email: 'a7@x.com' });
  const b = await criarUsuarioELogar({ email: 'b7@x.com' });
  const v = await criarVinculo(a.token);
  const res = await request(app).put(`/api/vinculos/${v.id}`).set(authHeader(b.token)).send({ nome: 'hack' });
  assert.equal(res.status, 404);
});

test('8) PATCH /ativo → 200, ativo: false', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v8@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).patch(`/api/vinculos/${v.id}/ativo`).set(authHeader(token)).send({ ativo: false });
  assert.equal(res.status, 200);
  assert.equal(res.body.vinculo.ativo, false);
});

test('9) excluir sem plantões → EXCLUIDO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v9@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).delete(`/api/vinculos/${v.id}`).set(authHeader(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.acao, 'EXCLUIDO');
  const get = await request(app).get(`/api/vinculos/${v.id}`).set(authHeader(token));
  assert.equal(get.status, 404);
});

test('10) excluir com plantão REALIZADO → INATIVADO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v10@x.com' });
  const v = await criarVinculo(token);
  // Cria override REALIZADO em 05/01
  await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id,
    data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
    status: 'REALIZADO',
  });
  const res = await request(app).delete(`/api/vinculos/${v.id}`).set(authHeader(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.acao, 'INATIVADO');
  assert.equal(res.body.motivo, 'POSSUI_PLANTOES_REALIZADOS');
  const get = await request(app).get(`/api/vinculos/${v.id}`).set(authHeader(token));
  assert.equal(get.body.vinculo.ativo, false);
});

test('11) excluir com extra não realizado → EXCLUIDO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'v11@x.com' });
  const v = await criarVinculo(token);
  await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-14', hora_inicio: '08:00', hora_fim: '14:00', valor_centavos: 50000,
  });
  const res = await request(app).delete(`/api/vinculos/${v.id}`).set(authHeader(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.acao, 'EXCLUIDO');
});

test('12) sem token → 401 em qualquer rota', async () => {
  const res = await request(app).get('/api/vinculos');
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, 'TOKEN_AUSENTE');
});