/**
 * Contratos de dados da calculadora de escalas.
 *
 * Este arquivo NÃO tem código executável — só JSDoc.
 * Serve para documentar a entrada e a saída esperadas, e guiar
 * a implementação (Bloco 20) e os testes (Bloco 21).
 *
 * @typedef {Object} EntradaCalculo
 * @property {Date}   data_ancora     Data do primeiro plantão (já convertida pelo service de vínculos).
 * @property {string} hora_inicio     "HH:mm" — hora de início do plantão.
 * @property {number} horas_trabalho  Duração do plantão em horas.
 * @property {number} horas_descanso  Duração do descanso em horas.
 * @property {string} mes             "YYYY-MM" — mês a calcular.
 * @property {string} [fuso_horario]  Fuso (ex.: "America/Sao_Paulo"). Informativo no MVP.
 */

/**
 * @typedef {Object} PlantaoCalculado
 * @property {Date}   data            Data de início do plantão.
 * @property {string} hora_inicio     "HH:mm" — copiada da entrada.
 * @property {string} hora_fim        "HH:mm" — calculada (hora_inicio + horas_trabalho), com virada de dia.
 * @property {Date}   data_fim        Data de término (pode ser o dia seguinte).
 */

/**
 * @typedef {PlantaoCalculado[]} SaidaCalculo
 */

/**
 * A calculadora NÃO lança erros de negócio.
 * Assume entradas válidas (já validadas pelo service de vínculos).
 * Se receber entrada estruturalmente inválida (ex.: horas_trabalho ≤ 0),
 * lança Error genérico (programação defensiva).
 *
 * Contrato de "pertence ao mês":
 * - Um plantão pertence ao mês da sua DATA DE INÍCIO.
 * - Plantão que começa em 31/12 e termina em 01/01 pertence a dezembro.
 */

module.exports = {};