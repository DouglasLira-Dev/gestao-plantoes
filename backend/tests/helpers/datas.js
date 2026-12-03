/**
 * Helpers para os testes de data.
 * Nenhuma dependência externa — só Date e Intl.
 */

/**
 * Cria uma entrada de calculadora com defaults + overrides.
 * Default: âncora 2026-01-05 07:00 (fuso SP), 12/36, mês 2026-01.
 */
function criarEntrada(overrides = {}) {
  return {
    data_ancora: new Date(2026, 0, 5, 7, 0, 0), // 05/01/2026 07:00 local
    hora_inicio: "07:00",
    horas_trabalho: 12,
    horas_descanso: 36,
    mes: "2026-01",
    fuso_horario: "America/Sao_Paulo",
    ...overrides,
  };
}

/**
 * Compara ano/mês/dia (ignora hora). Usa o fuso local do processo.
 */
function mesmaData(dateA, dateB) {
  return (
    dateA.getUTCFullYear() === dateB.getUTCFullYear() &&
    dateA.getUTCMonth() === dateB.getUTCMonth() &&
    dateA.getUTCDate() === dateB.getUTCDate()
  );
}

/**
 * Formata "dd/mm/aaaa" no fuso UTC (os helpers de teste trabalham em UTC).
 */
function formatarDataBR(date) {
  const d = String(date.getUTCDate()).padStart(2, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const y = date.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * "YYYY-MM" de um Date (em UTC).
 */
function extrairAnoMes(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Cria Date UTC a partir de ano/mês/dia (1-indexado).
 * Útil para comparar com `data` / `data_fim` da saída (que são UTC meia-noite).
 */
function utcDate(ano, mes, dia) {
  return new Date(Date.UTC(ano, mes - 1, dia));
}

module.exports = {
  criarEntrada,
  mesmaData,
  formatarDataBR,
  extrairAnoMes,
  utcDate,
};