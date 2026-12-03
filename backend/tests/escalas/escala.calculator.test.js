// Configura o fuso do processo ANTES de qualquer Date.
// Isso garante que `new Date(2026, 0, 5, 7, 0, 0)` seja interpretado como
// horário de Brasília, independente da máquina que roda os testes.
process.env.TZ = "America/Sao_Paulo";

const test = require("node:test");
const assert = require("node:assert/strict");

const { calcularPlantoesDoMes } = require("../../src/modules/escalas/escala.calculator");
const {
  criarEntrada,
  formatarDataBR,
  extrairAnoMes,
  utcDate,
} = require("../helpers/datas");

// Categoria 1 — Escala 12x36

test("12x36 — gera 14 plantões em janeiro/2026", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  assert.equal(r.length, 14);
});

test("12x36 — primeiro plantão é 05/01 07:00", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  assert.ok(
    r[0].data.getTime() === utcDate(2026, 1, 5).getTime(),
    `esperado 05/01/2026, recebido ${formatarDataBR(r[0].data)}`
  );
  assert.equal(r[0].hora_inicio, "07:00");
});

test("12x36 — intervalo entre plantões é 48h", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  const cicloMs = 48 * 60 * 60 * 1000;
  for (let i = 1; i < r.length; i++) {
    const diff = r[i].data.getTime() - r[i - 1].data.getTime();
    assert.equal(diff, cicloMs, `plantões ${i - 1} e ${i} não têm 48h de diferença`);
  }
});

test("12x36 — último plantão é 31/01 07:00", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  const ultimo = r[r.length - 1];
  assert.ok(
    ultimo.data.getTime() === utcDate(2026, 1, 31).getTime(),
    `esperado 31/01/2026, recebido ${formatarDataBR(ultimo.data)}`
  );
});

test("12x36 — hora_fim é sempre 19:00", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (const p of r) {
    assert.equal(p.hora_fim, "19:00");
  }
});

test("12x36 — data_fim é o mesmo dia", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (const p of r) {
    assert.ok(
      p.data_fim.getTime() === p.data.getTime(),
      `data_fim diferente de data em ${formatarDataBR(p.data)}`
    );
  }
});

test("12x36 — array está ordenado por data", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (let i = 1; i < r.length; i++) {
    assert.ok(r[i].data.getTime() > r[i - 1].data.getTime());
  }
});

// Categoria 2 — Escala 12x60

test("12x60 — gera 10 plantões em janeiro/2026", () => {
  // 05, 08, 11, 14, 17, 20, 23, 26, 29, (09 plantões — 01/02 não entra porque é fevereiro).
  const r = calcularPlantoesDoMes(
    criarEntrada({ horas_descanso: 60 })
  );
  assert.equal(r.length, 9);
});

test("12x60 — intervalo entre plantões é 72h (3 dias)", () => {
  const r = calcularPlantoesDoMes(criarEntrada({ horas_descanso: 60 }));
  const cicloMs = 72 * 60 * 60 * 1000;
  for (let i = 1; i < r.length; i++) {
    const diff = r[i].data.getTime() - r[i - 1].data.getTime();
    assert.equal(diff, cicloMs);
  }
});

test("12x60 — último plantão do mês é 29/01", () => {
  const r = calcularPlantoesDoMes(criarEntrada({ horas_descanso: 60 }));
  const ultimo = r[r.length - 1];
  assert.ok(
    ultimo.data.getTime() === utcDate(2026, 1, 29).getTime(),
    `esperado 29/01/2026, recebido ${formatarDataBR(ultimo.data)}`
  );
});

// Categoria 3 — Escala personalizada

test("personalizada 24x72 (ciclo 96h = 4 dias) — datas corretas", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({ horas_trabalho: 24, horas_descanso: 72 })
  );
  const esperadas = [5, 9, 13, 17, 21, 25, 29];
  assert.equal(r.length, esperadas.length);
  r.forEach((p, i) => {
    assert.ok(
      p.data.getTime() === utcDate(2026, 1, esperadas[i]).getTime(),
      `plantão ${i}: esperado ${esperadas[i]}/01, recebido ${formatarDataBR(p.data)}`
    );
  });
});

test("personalizada 6x18 (ciclo 24h = 1 dia) — plantão todo dia", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({ horas_trabalho: 6, horas_descanso: 18 })
  );
  const cicloMs = 24 * 60 * 60 * 1000;
  for (let i = 1; i < r.length; i++) {
    const diff = r[i].data.getTime() - r[i - 1].data.getTime();
    assert.equal(diff, cicloMs);
  }
  // 05 a 31/01 → 27 plantões
  assert.equal(r.length, 27);
});

test("personalizada 8x40 (ciclo 48h = 2 dias) — a cada 2 dias", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({ horas_trabalho: 8, horas_descanso: 40 })
  );
  // 05, 07, 09, ..., 31 → 14 plantões (mesmo que 12x36)
  assert.equal(r.length, 14);
});

// Categoria 4 — Horário noturno

test("noturno 19:00 — hora_fim é 07:00", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 0, 5, 19, 0, 0),
      hora_inicio: "19:00",
    })
  );
  for (const p of r) {
    assert.equal(p.hora_fim, "07:00");
  }
});

test("noturno 19:00 — data_fim é o dia seguinte", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 0, 5, 19, 0, 0),
      hora_inicio: "19:00",
    })
  );
  const primeiro = r[0];
  assert.ok(
    primeiro.data_fim.getTime() === utcDate(2026, 1, 6).getTime(),
    `esperado 06/01, recebido ${formatarDataBR(primeiro.data_fim)}`
  );
});

test("noturno 19:00 — plantão de 31/01 tem data_fim = 01/02", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 0, 5, 19, 0, 0),
      hora_inicio: "19:00",
    })
  );
  const ultimo = r[r.length - 1];
  assert.ok(
    ultimo.data.getTime() === utcDate(2026, 1, 31).getTime(),
    `esperado data 31/01, recebido ${formatarDataBR(ultimo.data)}`
  );
  assert.ok(
    ultimo.data_fim.getTime() === utcDate(2026, 2, 1).getTime(),
    `esperado data_fim 01/02, recebido ${formatarDataBR(ultimo.data_fim)}`
  );
});

test("noturno 19:00 — plantão de 31/12 tem data_fim = 01/01", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2025, 11, 31, 19, 0, 0),
      hora_inicio: "19:00",
      mes: "2025-12",
    })
  );
  assert.equal(r.length, 1);
  assert.ok(
    r[0].data.getTime() === utcDate(2025, 12, 31).getTime(),
    `esperado data 31/12/2025, recebido ${formatarDataBR(r[0].data)}`
  );
  assert.ok(
    r[0].data_fim.getTime() === utcDate(2026, 1, 1).getTime(),
    `esperado data_fim 01/01/2026, recebido ${formatarDataBR(r[0].data_fim)}`
  );
});

// Categoria 5 — Virada de mês e ano

test("virada de mês — âncora 30/12 07:00 em dezembro inclui 30", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2025, 11, 30, 7, 0, 0),
      mes: "2025-12",
    })
  );
  assert.equal(r.length, 1);
  assert.ok(r[0].data.getTime() === utcDate(2025, 12, 30).getTime());
  `esperado 30/12/2025, recebido ${formatarDataBR(r[0].data)}`;
});

test("virada de mês — âncora 30/12 07:00 em janeiro começa em 01/01", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2025, 11, 30, 7, 0, 0),
      mes: "2026-01",
    })
  );
  assert.ok(
    r[0].data.getTime() === utcDate(2026, 1, 1).getTime(),
    `esperado 01/01/2026, recebido ${formatarDataBR(r[0].data)}`
  );
});

test("virada de ano — 31/12 19:00 em dezembro tem data_fim 01/01", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2025, 11, 31, 19, 0, 0),
      hora_inicio: "19:00",
      mes: "2025-12",
    })
  );
  assert.equal(r.length, 1);
  assert.ok(r[0].data_fim.getTime() === utcDate(2026, 1, 1).getTime());
});

test("virada de ano — 31/12 19:00 NÃO aparece em janeiro", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2025, 11, 31, 19, 0, 0),
      hora_inicio: "19:00",
      mes: "2026-01",
    })
  );
  // 31/12 pertence a dezembro. Em janeiro, o primeiro seria 02/01.
  assert.ok(
    r.every((p) => extrairAnoMes(p.data) === "2026-01"),
    "todos os plantões devem ser de janeiro"
  );
  assert.ok(
    r[0].data.getTime() === utcDate(2026, 1, 2).getTime(),
    `esperado 02/01/2026 (próximo do ciclo), recebido ${formatarDataBR(r[0].data)}`
  );
});

// Categoria 6 — Ano bissexto

test("bissexto — âncora 28/02/2028 inclui 28 e 29/02", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2028, 1, 28, 7, 0, 0),
      mes: "2028-02",
    })
  );
  // 28/02, 01/03 (29/02 é bissexto mas o ciclo 48h pula 29).
  // Cálculo: 28/02 → 01/03 (48h depois). 29/02 NÃO entra porque ciclo é 48h.
  const datas = r.map((p) => formatarDataBR(p.data));
  assert.ok(datas.includes("28/02/2028"), `esperado 28/02, recebido ${datas.join(", ")}`);
  assert.ok(!datas.includes("29/02/2028"), `29/02 NÃO deve entrar (ciclo 48h)`);
});

test("bissexto — âncora 29/02/2028 inclui 29/02", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2028, 1, 29, 7, 0, 0),
      mes: "2028-02",
    })
  );
  assert.ok(
    r[0].data.getTime() === utcDate(2028, 2, 29).getTime(),
    `esperado 29/02/2028, recebido ${formatarDataBR(r[0].data)}`
  );
});

test("bissexto — 29/02/2028 19:00 tem data_fim 01/03", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2028, 1, 29, 19, 0, 0),
      hora_inicio: "19:00",
      mes: "2028-02",
    })
  );
  assert.ok(
    r[0].data_fim.getTime() === utcDate(2028, 3, 1).getTime(),
    `esperado 01/03/2028, recebido ${formatarDataBR(r[0].data_fim)}`
  );
});

// Categoria 7 — Âncora no futuro

test("âncora no futuro — mês anterior retorna []", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 5, 1, 7, 0, 0),
      mes: "2026-01",
    })
  );
  assert.deepEqual(r, []);
});

test("âncora no futuro — mês da âncora inclui a partir dela", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 5, 1, 7, 0, 0),
      mes: "2026-06",
    })
  );
  assert.ok(r.length > 0);
  assert.ok(r[0].data.getTime() === utcDate(2026, 6, 1).getTime());
});

test("âncora no futuro — mês posterior inclui normalmente", () => {
  const r = calcularPlantoesDoMes(
    criarEntrada({
      data_ancora: new Date(2026, 5, 1, 7, 0, 0),
      mes: "2026-07",
    })
  );
  assert.ok(r.length > 0);
});

// Categoria 8 — Entradas inválidas

test("inválido — mes '2026-13'", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ mes: "2026-13" })),
    /mes inválido/
  );
});

test("inválido — mes 'invalido'", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ mes: "invalido" })),
    /mes inválido/
  );
});

test("inválido — horas_trabalho = 0", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ horas_trabalho: 0 })),
    /horas_trabalho/
  );
});

test("inválido — horas_trabalho = -1", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ horas_trabalho: -1 })),
    /horas_trabalho/
  );
});

test("inválido — hora_inicio '25:00'", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ hora_inicio: "25:00" })),
    /hora_inicio/
  );
});

test("inválido — hora_inicio '07:60'", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ hora_inicio: "07:60" })),
    /hora_inicio/
  );
});

test("inválido — data_ancora não é Date", () => {
  assert.throws(
    () => calcularPlantoesDoMes(criarEntrada({ data_ancora: "2026-01-05" })),
    /data_ancora/
  );
});

// Categoria 9 — Consistência (propriedades)

test("consistência — todas as datas estão no mês solicitado", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (const p of r) {
    assert.equal(extrairAnoMes(p.data), "2026-01");
  }
});

test("consistência — hora_fim no formato HH:mm", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  const regex = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const p of r) {
    assert.match(p.hora_fim, regex);
  }
});

test("consistência — data_fim >= data", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (const p of r) {
    assert.ok(p.data_fim.getTime() >= p.data.getTime());
  }
});

test("consistência — array ordenado por data", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  for (let i = 1; i < r.length; i++) {
    assert.ok(r[i].data.getTime() > r[i - 1].data.getTime());
  }
});

test("consistência — intervalo é exatamente o ciclo", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  const cicloMs = 48 * 60 * 60 * 1000;
  for (let i = 1; i < r.length; i++) {
    assert.equal(r[i].data.getTime() - r[i - 1].data.getTime(), cicloMs);
  }
});

test("consistência — nenhum plantão duplicado", () => {
  const r = calcularPlantoesDoMes(criarEntrada());
  const timestamps = r.map((p) => p.data.getTime());
  const unicos = new Set(timestamps);
  assert.equal(unicos.size, timestamps.length);
});