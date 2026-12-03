/**
 * Calculadora de datas de escala.
 *
 * Função pura: recebe dados de um vínculo + um mês e devolve a lista
 * de plantões daquele mês, com data, hora_inicio, hora_fim e data_fim.
 *
 * Sem banco, sem Express, sem efeitos colaterais.
 *
 * Decisões:
 * - A escala NÃO retrocede antes da âncora (B1). Meses anteriores → [].
 * - Um plantão pertence ao mês da sua DATA DE INÍCIO.
 * - Fuso: recebido como parâmetro, aplicado via Intl (sem dependência).
 * - Cálculo em ms (Date.getTime), arredondado ao minuto ao formatar.
 */

const {
  MINUTOS_POR_HORA,
  MINUTOS_POR_DIA,
  HORAS_POR_DIA,
} = require("./escala.constants");

// Helpers internos

/**
 * "07:00" → { horas: 7, minutos: 0 }
 * Lança Error se inválido (programação defensiva — o service já validou).
 */
function parseHoraInicio(hora_inicio) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora_inicio);
  if (!m) {
    throw new Error(`hora_inicio inválida: ${hora_inicio}`);
  }
  return { horas: Number(m[1]), minutos: Number(m[2]) };
}

/**
 * "YYYY-MM" → { ano, mes } (mes 1–12).
 * Lança Error se inválido.
 */
function parseMes(mes) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mes);
  if (!m) {
    throw new Error(`mes inválido: ${mes} (esperado "YYYY-MM")`);
  }
  return { ano: Number(m[1]), mes: Number(m[2]) };
}

/**
 * Constrói um Date a partir de componentes no fuso informado.
 *
 * Estratégia: usamos o truque do "offset do fuso" para descobrir qual
 * Date UTC corresponde a uma data/hora "local" no fuso alvo.
 * Assim funciona com qualquer fuso (inclusive com DST), sem dependência.
 */
function dataLocalParaUTC(ano, mes, dia, hora, minuto, fuso) {
  // 1. Criamos o instante como se fosse UTC.
  const comoUTC = Date.UTC(ano, mes - 1, dia, hora, minuto, 0, 0);

  // 2. Descobrimos qual é esse instante no fuso alvo.
  const formatador = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  // 3. Medimos o offset: quanto o fuso está "à frente" de UTC naquele instante.
  const partes = formatador.formatToParts(new Date(comoUTC));
  const obj = {};
  for (const p of partes) {
    if (p.type !== "literal") obj[p.type] = p.value;
  }
  const comoLocal = Date.UTC(
    Number(obj.year),
    Number(obj.month) - 1,
    Number(obj.day),
    Number(obj.hour),
    Number(obj.minute),
    Number(obj.second),
    0
  );
  const offset = comoLocal - comoUTC; // ms

  // 4. O instante UTC real é o "comoUTC" menos o offset.
  return new Date(comoUTC - offset);
}

/**
 * "2026-12" no fuso → timestamp (ms) do primeiro instante do mês.
 */
function inicioDoMes(mesStr, fuso) {
  const { ano, mes } = parseMes(mesStr);
  return dataLocalParaUTC(ano, mes, 1, 0, 0, fuso).getTime();
}

/**
 * "2026-12" no fuso → timestamp (ms) do primeiro instante do mês seguinte.
 */
function fimDoMes(mesStr, fuso) {
  const { ano, mes } = parseMes(mesStr);
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  return dataLocalParaUTC(proximoAno, proximoMes, 1, 0, 0, fuso).getTime();
}

/**
 * Timestamp (ms) do primeiro plantão, dado data_ancora (Date), hora_inicio
 * e o fuso. A data_ancora é interpretada como o dia no fuso.
 */
function montarTimestampAncora(data_ancora, hora_inicio, fuso) {
  const { horas, minutos } = parseHoraInicio(hora_inicio);

  // Extrai ano/mes/dia do data_ancora NO FUSO informado.
  // (data_ancora é um instante absoluto; o "dia" depende do fuso.)
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const partes = fmt.formatToParts(data_ancora);
  const obj = {};
  for (const p of partes) {
    if (p.type !== "literal") obj[p.type] = p.value;
  }

  return dataLocalParaUTC(
    Number(obj.year),
    Number(obj.month),
    Number(obj.day),
    horas,
    minutos,
    fuso
  ).getTime();
}

/**
 * Timestamp (ms) → "HH:mm" no fuso informado.
 */
function formatarHora(timestamp, fuso) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return fmt.format(new Date(timestamp));
}

/**
 * Timestamp (ms) → Date representando o dia no fuso.
 * Retorna um Date UTC "meia-noite do dia local" — para uso interno
 * e para o campo `data` / `data_fim` da saída.
 */
function extrairData(timestamp, fuso) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const partes = fmt.formatToParts(new Date(timestamp));
  const obj = {};
  for (const p of partes) {
    if (p.type !== "literal") obj[p.type] = p.value;
  }
  return new Date(Date.UTC(Number(obj.year), Number(obj.month) - 1, Number(obj.day)));
}

// Função principal

/**
 * Calcula os plantões de um mês a partir dos dados de um vínculo.
 *
 * @param {Object} entrada
 * @param {Date}   entrada.data_ancora
 * @param {string} entrada.hora_inicio   "HH:mm"
 * @param {number} entrada.horas_trabalho
 * @param {number} entrada.horas_descanso
 * @param {string} entrada.mes           "YYYY-MM"
 * @param {string} [entrada.fuso_horario="America/Sao_Paulo"]
 * @returns {Array<{ data: Date, hora_inicio: string, hora_fim: string, data_fim: Date }>}
 */
function calcularPlantoesDoMes(entrada) {
  const {
    data_ancora,
    hora_inicio,
    horas_trabalho,
    horas_descanso,
    mes,
    fuso_horario = "America/Sao_Paulo",
  } = entrada;

  // ----- Validações defensivas -----
  if (!(data_ancora instanceof Date) || Number.isNaN(data_ancora.getTime())) {
    throw new Error("data_ancora deve ser um Date válido");
  }
  if (typeof horas_trabalho !== "number" || horas_trabalho <= 0) {
    throw new Error("horas_trabalho deve ser > 0");
  }
  if (typeof horas_descanso !== "number" || horas_descanso < 0) {
    throw new Error("horas_descanso deve ser >= 0");
  }

  // ----- Constantes -----
  const cicloHoras = horas_trabalho + horas_descanso;
  const cicloMs = cicloHoras * MINUTOS_POR_HORA * 60 * 1000;
  const trabalhoMs = horas_trabalho * MINUTOS_POR_HORA * 60 * 1000;

  // ----- Intervalo do mês -----
  const inicioMesMs = inicioDoMes(mes, fuso_horario);
  const fimMesMs = fimDoMes(mes, fuso_horario);

  // ----- Primeiro plantão (âncora) -----
  const primeiroPlantaoMs = montarTimestampAncora(data_ancora, hora_inicio, fuso_horario);

  // Se a âncora está depois do fim do mês, não há plantões.
  if (primeiroPlantaoMs >= fimMesMs) return [];

  // Se a âncora está antes do início do mês, calculamos n_min.
  // Se a âncora está dentro do mês, n_min = 0.
  let nMin;
  if (primeiroPlantaoMs >= inicioMesMs) {
    nMin = 0;
  } else {
    nMin = Math.floor((inicioMesMs - primeiroPlantaoMs) / cicloMs);
    // Garantir que o plantão em nMin seja >= inicioMes (arredondamento).
    if (primeiroPlantaoMs + nMin * cicloMs < inicioMesMs) {
      nMin += 1;
    }
  }

  // ----- Iteração -----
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

  // Ordenação (defensiva — o loop já gera em ordem crescente)
  resultado.sort((a, b) => {
    const ta = a.data.getTime() + (parseHoraInicio(a.hora_inicio).horas * 60 + parseHoraInicio(a.hora_inicio).minutos) * 60 * 1000;
    const tb = b.data.getTime() + (parseHoraInicio(b.hora_inicio).horas * 60 + parseHoraInicio(b.hora_inicio).minutos) * 60 * 1000;
    return ta - tb;
  });

  return resultado;
}

module.exports = { calcularPlantoesDoMes };