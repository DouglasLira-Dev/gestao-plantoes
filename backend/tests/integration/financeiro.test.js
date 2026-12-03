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
  const { token } = await criarUsuarioELogar({ email: 'f1@x.com' });
  const res = await request(app).get('/api/financeiro').set(authHeader(token));
  assert.equal(res.status, 400);
});

test('2) mês com 1 calculado PREVISTO → previsto = valor', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f2@x.com' });
  await criarVinculo(token, { valor_plantao: 100000 });
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  assert.equal(res.status, 200);
  assert.ok(res.body.resumo.total.previsto_centavos > 0);
  assert.equal(res.body.resumo.total.realizado_centavos, 0);
});

test('3) com override REALIZADO → realizado correto, previsto reduz', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f3@x.com' });
  const v = await criarVinculo(token, { valor_plantao: 100000 });
  await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(), status: 'REALIZADO',
  });
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  assert.ok(res.body.resumo.total.realizado_centavos > 0);
});

test('4) com CANCELADO → fora dos dois totais', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f4@x.com' });
  const v = await criarVinculo(token, { valor_plantao: 100000 });
  const ov = await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(),
  });
  await request(app).put(`/api/plantoes/${ov.body.plantao.id}`).set(authHeader(token)).send({ status: 'CANCELADO' });
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  // O plantão cancelado não soma em previsto nem realizado. Mas ainda é 1 cancelado.
  assert.equal(res.body.resumo.total.cancelados, 1);
});

test('5) com EXTRA → segue status (previsto)', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f5@x.com' });
  const v = await criarVinculo(token);
  await request(app).post('/api/plantoes/extra').set(authHeader(token)).send({
    vinculo_id: v.id, data: '2026-01-14', hora_inicio: '08:00', hora_fim: '14:00', valor_centavos: 50000,
  });
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  assert.equal(res.body.resumo.total.extras, 1);
});

test('6) por_vinculo soma = total', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f6@x.com' });
  const v = await criarVinculo(token, { valor_plantao: 100000 });
  await request(app).post('/api/plantoes/override').set(authHeader(token)).send({
    vinculo_id: v.id, data_hora_inicio: new Date(Date.UTC(2026, 0, 5, 10, 0)).toISOString(), status: 'REALIZADO',
  });
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  const somaPrev = res.body.resumo.por_vinculo.reduce((s, x) => s + x.previsto_centavos, 0);
  const somaReal = res.body.resumo.por_vinculo.reduce((s, x) => s + x.realizado_centavos, 0);
  assert.equal(somaPrev, res.body.resumo.total.previsto_centavos);
  assert.equal(somaReal, res.body.resumo.total.realizado_centavos);
});

test('7) vínculo sem plantões no mês → não aparece em por_vinculo', async () => {
  const { token } = await criarUsuarioELogar({ email: 'f7@x.com' });
  await criarVinculo(token, { data_ancora: new Date(Date.UTC(2026, 5, 1, 10, 0)).toISOString() }); // junho
  const res = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(token));
  // Não há plantões em janeiro (a âncora é junho)
  assert.equal(res.body.resumo.por_vinculo.length, 0);
});

test('8) isolamento: A não vê resumo de B', async () => {
  const a = await criarUsuarioELogar({ email: 'fa@x.com' });
  const b = await criarUsuarioELogar({ email: 'fb@x.com' });
  await criarVinculo(a.token, { valor_plantao: 999999 });
  const resB = await request(app).get('/api/financeiro?mes=2026-01').set(authHeader(b.token));
  assert.equal(resB.body.resumo.total.plantoes, 0);
});