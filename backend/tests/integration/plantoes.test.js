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

test('1) GET sem mes → 400', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p1@x.com' });
  const res = await request(app).get('/api/plantoes').set(authHeader(token));
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDACAO');
});

test('2) GET com mês da âncora → plantões calculados', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p2@x.com' });
  await criarVinculo(token);
  const res = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  assert.equal(res.status, 200);
  assert.ok(res.body.plantoes.length > 0);
  assert.equal(res.body.plantoes[0].origem, 'CALCULADO');
  assert.equal(res.body.plantoes[0].status, 'PREVISTO');
});

test('3) GET mês antes da âncora → []', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p3@x.com' });
  await criarVinculo(token);
  const res = await request(app).get('/api/plantoes?mes=2025-12').set(authHeader(token));
  assert.equal(res.status, 200);
  assert.equal(res.body.plantoes.length, 0);
});

test('4) POST override REALIZADO → GET mostra OVERRIDE', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p4@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id,
    data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
    status: 'REALIZADO',
  });
  assert.equal(res.status, 201);
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  const item = get.body.plantoes.find((p) => p.status === 'REALIZADO');
  assert.ok(item);
  assert.equal(item.origem, 'OVERRIDE');
});

test('5) POST override em data não calculada → 400 PLANTAO_NAO_CALCULADO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p5@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id,
    data_hora_inicio: new Date(Date.UTC(2026, 0, 6, 10, 0)).toISOString(), // 06/01 não é plantão de X12_36 com âncora 05/01
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'PLANTAO_NAO_CALCULADO');
});

test('6) POST override duplicado → 409 OVERRIDE_JA_EXISTE', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p6@x.com' });
  const v = await criarVinculo(token);
  const dh = new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString();
  await request(app).post('/api/plantoes/override').set(authHeader(token)).send({ vinculo_id: v.id, data_hora_inicio: dh });
  const res = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({ vinculo_id: v.id, data_hora_inicio: dh });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'OVERRIDE_JA_EXISTE');
});

test('7) POST extra → 201, aparece no GET com origem EXTRA', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p7@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-14', hora_inicio: '08:00', hora_fim: '14:00', valor_centavos: 50000,
  });
  assert.equal(res.status, 201);
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  const item = get.body.plantoes.find((p) => p.origem === 'EXTRA');
  assert.ok(item);
});

test('8) POST extra com sobreposição → 409', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p8@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-05', hora_inicio: '08:00', hora_fim: '10:00', valor_centavos: 50000,
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'CONFLITO_HORARIO');
});

test('9) Encostamento exato NÃO é conflito', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p9@x.com' });
  const v = await criarVinculo(token);
  // Cria extra 22:00-23:00 em 05/01 (não conflita com 07:00-19:00)
  const res = await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-05', hora_inicio: '19:00', hora_fim: '21:00', valor_centavos: 30000,
  });
  assert.equal(res.status, 201);
});

test('10) POST extra noturno → data_fim = dia seguinte', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p10@x.com' });
  const v = await criarVinculo(token);
  const res = await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-14', hora_inicio: '19:00', hora_fim: '07:00', valor_centavos: 50000,
  });
  assert.equal(res.status, 201);
  // Confere no GET
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  const item = get.body.plantoes.find((p) => p.origem === 'EXTRA');
  assert.equal(item.data, '2026-01-14');
  assert.equal(item.data_fim, '2026-01-15');
});

test('11) Conflito entre vínculos diferentes → 409', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p11@x.com' });
  const vA = await criarVinculo(token, { nome: 'Hosp A' });
  const vB = await criarVinculo(token, { nome: 'Hosp B', data_ancora: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString() });
  // vA e vB se sobrepõem em 05/01 07:00-19:00. Tentar criar extra em vA na mesma janela vai conflitar com vB.
  const res = await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: vA.id, data: '2026-01-05', hora_inicio: '08:00', hora_fim: '10:00', valor_centavos: 50000,
  });
  assert.equal(res.status, 409);
});

test('12) PUT /:id para CANCELADO → 200, não valida sobreposição', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p12@x.com' });
  const v = await criarVinculo(token);
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  const res = await request(app).put(`/api/plantoes/${ov.body.plantao.id}`).set(authHeader(token)).send({ status: 'CANCELADO' });
  assert.equal(res.status, 200);
  assert.equal(res.body.plantao.status, 'CANCELADO');
});

test('13) GET após cancelar → CANCELADO, fora de conflitos', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p13@x.com' });
  const v = await criarVinculo(token);
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  await request(app).put(`/api/plantoes/${ov.body.plantao.id}`).set(authHeader(token)).send({ status: 'CANCELADO' });
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  const item = get.body.plantoes.find((p) => p.id === ov.body.plantao.id);
  assert.equal(item.status, 'CANCELADO');
  assert.equal(item.conflito, false);
});

test('14) PATCH /:id/cancelar → 200', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p14@x.com' });
  const v = await criarVinculo(token);
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  const res = await request(app).patch(`/api/plantoes/${ov.body.plantao.id}/cancelar`).set(authHeader(token));
  assert.equal(res.status, 200);
});

test('15) DELETE /:id de override → 200, GET volta a CALCULADO', async () => {
  const { token } = await criarUsuarioELogar({ email: 'p15@x.com' });
  const v = await criarVinculo(token);
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  await request(app).delete(`/api/plantoes/${ov.body.plantao.id}`).set(authHeader(token));
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  const item = get.body.plantoes.find((p) => p.vinculo_id === v.id && p.data === '2026-01-05');
  assert.equal(item.origem, 'CALCULADO');
});

test('16) Acesso a plantão de outro usuário → 404', async () => {
  const a = await criarUsuarioELogar({ email: 'pa@x.com' });
  const b = await criarUsuarioELogar({ email: 'pb@x.com' });
  const vA = await criarVinculo(a.token);
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(a.token)).send({
    vinculo_id: vA.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  const res = await request(app).delete(`/api/plantoes/${ov.body.plantao.id}`).set(authHeader(b.token));
  assert.equal(res.status, 404);
});

test('17) GET detecta conflito pré-existente (defensivo)', async () => {
  const { token, usuario } = await criarUsuarioELogar({ email: 'p17@x.com' });
  const v = await criarVinculo(token);
  // Insere 2 extras sobrepostos direto no banco (bypass da validação)
  const dh1 = new Date(Date.UTC(2026, 0, 20, 10, 0));
  const dh2 = new Date(Date.UTC(2026, 0, 20, 11, 0));
  await prisma.plantao.createMany({
    data: [
      { usuario_id: usuario.id, vinculo_id: v.id, data_hora_inicio: dh1, data_hora_fim: new Date(dh1.getTime() + 2 * 60 * 60 * 1000), duracao_horas: 2, tipo: 'DIURNO', origem: 'EXTRA', status: 'PREVISTO', valor_centavos: 10000 },
      { usuario_id: usuario.id, vinculo_id: v.id, data_hora_inicio: dh2, data_hora_fim: new Date(dh2.getTime() + 2 * 60 * 60 * 1000), duracao_horas: 2, tipo: 'DIURNO', origem: 'EXTRA', status: 'PREVISTO', valor_centavos: 10000 },
    ],
  });
  const get = await request(app).get('/api/plantoes?mes=2026-01').set(authHeader(token));
  assert.equal(get.status, 200);
  assert.ok(get.body.conflitos.length > 0);
});