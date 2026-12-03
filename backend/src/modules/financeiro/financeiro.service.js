/**
 * Service Financeiro.
 *
 * Agrega totais (previsto × realizado) a partir da lista consolidada
 * de plantões do mês. NÃO acessa banco — só consome plantao.service.listarMes.
 * Isso garante que calendário e financeiro mostrem os mesmos números.
 *
 * Regras:
 * - CANCELADO não entra em nenhum total.
 * - PREVISTO soma em previsto_centavos.
 * - REALIZADO soma em realizado_centavos.
 * - EXTRA segue a mesma regra de status (não tem tratamento especial no valor).
 * - Valores em centavos (inteiros). O front formata.
 * - Isolamento por usuário vem do listarMes.
 */

const plantaoService = require("../plantoes/plantao.service");

function erroDominio(code, message, status = 400, extras = {}) {
  return { code, message, status, ...extras };
}

/**
 * Valida o formato do mês. Lança VALIDACAO se inválido.
 */
function validarMes(mes) {
  if (typeof mes !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
    throw erroDominio("VALIDACAO", "Dados inválidos.", 400, {
      detalhes: [{ campo: "mes", mensagem: 'mes deve ser "YYYY-MM"' }],
    });
  }
}

/**
 * Retorna o resumo financeiro do mês.
 *
 * Estrutura:
 * {
 *   mes,
 *   fuso,
 *   total: {
 *     plantoes, previsto_centavos, realizado_centavos,
 *     cancelados, extras
 *   },
 *   por_vinculo: [
 *     { vinculo_id, vinculo_nome, plantoes, previsto_centavos, realizado_centavos }
 *   ]
 * }
 */
async function resumoMes(usuarioId, mes) {
  validarMes(mes);

  const lista = await plantaoService.listarMes(usuarioId, mes);
  const { fuso, plantoes = [] } = lista;

  // Agregadores
  const total = {
    plantoes: 0,
    previsto_centavos: 0,
    realizado_centavos: 0,
    cancelados: 0,
    extras: 0,
  };
  const porVinculoMap = new Map();

  for (const p of plantoes) {
    // Contagens gerais (independente de status)
    total.plantoes += 1;
    if (p.status === "CANCELADO") total.cancelados += 1;
    if (p.origem === "EXTRA") total.extras += 1;

    // Valores: CANCELADO não soma
    if (p.status === "PREVISTO") {
      total.previsto_centavos += p.valor_centavos || 0;
    } else if (p.status === "REALIZADO") {
      total.realizado_centavos += p.valor_centavos || 0;
    }

    // Agrupamento por vínculo
    // Extras avulsos (vinculo_id === null) vão para a chave "__avulso__".
    const chave = p.vinculo_id || "__avulso__";
    if (!porVinculoMap.has(chave)) {
      porVinculoMap.set(chave, {
        vinculo_id: p.vinculo_id || null,
        vinculo_nome: p.vinculo_id ? p.vinculo_nome : "Avulso",
        plantoes: 0,
        previsto_centavos: 0,
        realizado_centavos: 0,
      });
    }
    const ag = porVinculoMap.get(chave);
    ag.plantoes += 1;
    if (p.status === "PREVISTO") ag.previsto_centavos += p.valor_centavos || 0;
    else if (p.status === "REALIZADO") ag.realizado_centavos += p.valor_centavos || 0;
  }

  const por_vinculo = Array.from(porVinculoMap.values()).sort((a, b) => {
    // Ordena por nome, com "Avulso" por último
    if (a.vinculo_id === null && b.vinculo_id !== null) return 1;
    if (b.vinculo_id === null && a.vinculo_id !== null) return -1;
    return a.vinculo_nome.localeCompare(b.vinculo_nome);
  });

  return {
    mes,
    fuso,
    total,
    por_vinculo,
  };
}

module.exports = {
  resumoMes,
};