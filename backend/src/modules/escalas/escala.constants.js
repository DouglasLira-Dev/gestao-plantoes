/**
 * Constantes de escalas de plantão.
 * Fonte única de verdade para 12x36 e 12x60.
 */

const ESCALA_12X36 = Object.freeze({
  horas_trabalho: 12,
  horas_descanso: 36,
});

const ESCALA_12X60 = Object.freeze({
  horas_trabalho: 12,
  horas_descanso: 60,
});

const MINUTOS_POR_HORA = 60;
const MINUTOS_POR_DIA = 1440;
const HORAS_POR_DIA = 24;

/**
 * Retorna a definição fixa de uma escala.
 * Para PERSONALIZADA, lança erro — nesse caso, o cálculo usa as horas do vínculo.
 *
 * @param {string} tipo_escala - "X12_36" | "X12_60" | "PERSONALIZADA"
 * @returns {{ horas_trabalho: number, horas_descanso: number }}
 * @throws {Error} se PERSONALIZADA ou tipo inválido
 */
function obterDefinicaoEscala(tipo_escala) {
  if (tipo_escala === "X12_36") return ESCALA_12X36;
  if (tipo_escala === "X12_60") return ESCALA_12X60;
  if (tipo_escala === "PERSONALIZADA") {
    throw new Error(
      "Escala PERSONALIZADA não tem definição fixa — use as horas do vínculo."
    );
  }
  throw new Error(`Tipo de escala inválido: ${tipo_escala}`);
}

module.exports = {
  ESCALA_12X36,
  ESCALA_12X60,
  MINUTOS_POR_HORA,
  MINUTOS_POR_DIA,
  HORAS_POR_DIA,
  obterDefinicaoEscala,
};