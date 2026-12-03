/**
 * Helpers de conversão de data/hora no fuso.
 * Usados pela calculadora de escalas e pelo service de plantões.
 */

/**
 * Constrói um Date (UTC) a partir de ano/mês/dia/hora/minuto no fuso informado.
 * Funciona com qualquer fuso (inclusive DST), sem dependência.
 */
function localParaUTC(ano, mes, dia, hora, minuto, fuso) {
  const comoUTC = Date.UTC(ano, mes - 1, dia, hora, minuto, 0, 0);

  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  });
  const partes = fmt.formatToParts(new Date(comoUTC));
  const obj = {};
  for (const p of partes) {
    if (p.type !== "literal") obj[p.type] = p.value;
  }
  const local = Date.UTC(
    Number(obj.year), Number(obj.month) - 1, Number(obj.day),
    Number(obj.hour), Number(obj.minute), Number(obj.second), 0
  );
  return new Date(comoUTC - (local - comoUTC));
}

/** "YYYY-MM" → { inicio: Date, fim: Date } (fim exclusivo). */
function intervaloDoMes(mesStr, fuso) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mesStr);
  if (!m) return null;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const proximoAno = mes === 12 ? ano + 1 : ano;
  const proximoMes = mes === 12 ? 1 : mes + 1;
  return {
    inicio: localParaUTC(ano, mes, 1, 0, 0, fuso),
    fim: localParaUTC(proximoAno, proximoMes, 1, 0, 0, fuso),
  };
}

module.exports = { localParaUTC, intervaloDoMes };