/**
 * Calculadora de datas de escala.
 * Suporta:
 * - X12_36 / X12_60: ciclo fixo (horas_trabalho + horas_descanso).
 * - PERSONALIZADA:
 *   - por dias_semana (array 0..6)
 *   - por datas_especificas (array "YYYY-MM-DD")
 */

const { MINUTOS_POR_HORA } = require("./escala.constants");

function parseHoraInicio(hora_inicio) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora_inicio);
  if (!m) throw new Error(`hora_inicio inválida: ${hora_inicio}`);
  return { horas: Number(m[1]), minutos: Number(m[2]) };
}

function parseMes(mes) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes);
  if (!m) throw new Error(`mes inválido: ${mes} (esperado "YYYY-MM")`);
  return { ano: Number(m[1]), mes: Number(m[2]) };
}

function dataLocalParaUTC(ano, mes, dia, hora, minuto, fuso) {
  const comoUTC = Date.UTC(ano, mes - 1, dia, hora, minuto, 0, 0);
  const formatador = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  });
  const partes = formatador.formatToParts(new Date(comoUTC));
  const obj = {};
  for (const p of partes) if (p.type !== "literal") obj[p.type] = p.value;
  const comoLocal = Date.UTC(
    Number(obj.year), Number(obj.month) - 1, Number(obj.day),
    Number(obj.hour), Number(obj.minute), Number(obj.second), 0
  );
  const offset = comoLocal - comoUTC;
  return new Date(comoUTC - offset);
}

function inicioDoMes(mesStr, fuso) {
  const { ano, mes } = parseMes(mesStr);
  return dataLocalParaUTC(ano, mes, 1, 0, 0, fuso).getTime();
}

function fimDoMes(mesStr, fuso) {
  const { ano, mes } = parseMes(mesStr);
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  return dataLocalParaUTC(proximoAno, proximoMes, 1, 0, 0, fuso).getTime();
}

function montarTimestampAncora(data_ancora, hora_inicio, fuso) {
  const { horas, minutos } = parseHoraInicio(hora_inicio);
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const partes = fmt.formatToParts(data_ancora);
  const obj = {};
  for (const p of partes) if (p.type !== "literal") obj[p.type] = p.value;
  return dataLocalParaUTC(
    Number(obj.year), Number(obj.month), Number(obj.day),
    horas, minutos, fuso
  ).getTime();
}

function formatarHora(timestamp, fuso) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuso, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  return fmt.format(new Date(timestamp));
}

function extrairData(timestamp, fuso) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const partes = fmt.formatToParts(new Date(timestamp));
  const obj = {};
  for (const p of partes) if (p.type !== "literal") obj[p.type] = p.value;
  return new Date(Date.UTC(Number(obj.year), Number(obj.month) - 1, Number(obj.day)));
}

// ----- modo ciclo (X12_36 / X12_60) -----
function calcularPorCiclo(entrada) {
  const { data_ancora, hora_inicio, horas_trabalho, horas_descanso, mes, fuso_horario } = entrada;

  if (!(data_ancora instanceof Date) || Number.isNaN(data_ancora.getTime())) {
    throw new Error("data_ancora deve ser um Date válido");
  }
  if (typeof horas_trabalho !== "number" || horas_trabalho <= 0) {
    throw new Error("horas_trabalho deve ser > 0");
  }
  if (typeof horas_descanso !== "number" || horas_descanso < 0) {
    throw new Error("horas_descanso deve ser >= 0");
  }

  const cicloMs = (horas_trabalho + horas_descanso) * MINUTOS_POR_HORA * 60 * 1000;
  const trabalhoMs = horas_trabalho * MINUTOS_POR_HORA * 60 * 1000;
  const inicioMesMs = inicioDoMes(mes, fuso_horario);
  const fimMesMs = fimDoMes(mes, fuso_horario);
  const primeiroPlantaoMs = montarTimestampAncora(data_ancora, hora_inicio, fuso_horario);

  if (primeiroPlantaoMs >= fimMesMs) return [];

  let nMin;
  if (primeiroPlantaoMs >= inicioMesMs) {
    nMin = 0;
  } else {
    nMin = Math.floor((inicioMesMs - primeiroPlantaoMs) / cicloMs);
    if (primeiroPlantaoMs + nMin * cicloMs < inicioMesMs) nMin += 1;
  }

  const resultado = [];
  for (let n = nMin; ; n++) {
    const inicioMs = primeiroPlantaoMs + n * cicloMs;
    if (inicioMs >= fimMesMs) break;
    if (inicioMs < inicioMesMs) continue;
    const fimMs = inicioMs + trabalhoMs;
    resultado.push({
      data: extrairData(inicioMs, fuso_horario),
      hora_inicio,
      hora_fim: formatarHora(fimMs, fuso_horario),
      data_fim: extrairData(fimMs, fuso_horario),
    });
  }
  return resultado;
}

// ----- modo dias da semana (PERSONALIZADA) -----
function calcularPorDiasSemana(entrada) {
  const { dias_semana, hora_inicio, hora_fim, mes, fuso_horario } = entrada;
  const inicioMs = inicioDoMes(mes, fuso_horario);
  const fimMs = fimDoMes(mes, fuso_horario);
  const [hI, mI] = hora_inicio.split(":").map(Number);
  const [hF, mF] = hora_fim.split(":").map(Number);

  const resultado = [];
  const cursor = new Date(inicioMs);
  while (cursor.getTime() < fimMs) {
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth() + 1;
    const d = cursor.getUTCDate();
    const diaSemana = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (dias_semana.includes(diaSemana)) {
      const fimPlantao = dataLocalParaUTC(y, m, d, hF, mF, fuso_horario);
      resultado.push({
        data: new Date(Date.UTC(y, m - 1, d)),
        hora_inicio,
        hora_fim,
        data_fim: extrairData(fimPlantao.getTime(), fuso_horario),
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return resultado;
}

// ----- modo datas específicas (PERSONALIZADA) -----
function calcularPorDatasEspecificas(entrada) {
  const { datas_especificas, hora_inicio, hora_fim, mes } = entrada;
  const resultado = [];
  for (const dataStr of datas_especificas) {
    const [a, m, d] = dataStr.split("-").map(Number);
    if (`${a}-${String(m).padStart(2, "0")}` !== mes) continue;
    resultado.push({
      data: new Date(Date.UTC(a, m - 1, d)),
      hora_inicio,
      hora_fim,
      data_fim: new Date(Date.UTC(a, m - 1, d)),
    });
  }
  return resultado;
}

function calcularPlantoesDoMes(entrada) {
  const {
    tipo_escala, data_ancora, hora_inicio, horas_trabalho, horas_descanso,
    mes, fuso_horario = "America/Sao_Paulo",
    dias_semana, datas_especificas, hora_fim,
  } = entrada;

  if (tipo_escala === "PERSONALIZADA") {
    if (Array.isArray(dias_semana) && dias_semana.length > 0) {
      return calcularPorDiasSemana({ dias_semana, hora_inicio, hora_fim, mes, fuso_horario });
    }
    if (Array.isArray(datas_especificas) && datas_especificas.length > 0) {
      return calcularPorDatasEspecificas({ datas_especificas, hora_inicio, hora_fim, mes });
    }
    return [];
  }

  return calcularPorCiclo({ data_ancora, hora_inicio, horas_trabalho, horas_descanso, mes, fuso_horario });
}

module.exports = {
  calcularPlantoesDoMes,
  calcularPorCiclo,
  calcularPorDiasSemana,
  calcularPorDatasEspecificas,
};