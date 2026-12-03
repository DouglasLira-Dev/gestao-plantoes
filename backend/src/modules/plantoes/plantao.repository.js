/**
 * Repository de Plantões.
 *
 * REGRA DE ISOLAMENTO: toda leitura passa por `usuario_id` (via relação com Vinculo).
 * O service valida o dono antes de chamar atualizar/cancelar/excluir;
 * o repository reforça o filtro duplo (defesa em profundidade).
 *
 * O repository é "burro": não valida regra de negócio, não converte tipos,
 * não lança erros de domínio. Só executa queries.
 *
 * Schema:
 * - data_hora_inicio / data_hora_fim (DateTime) — extremos absolutos do plantão.
 * - tipo: "DIURNO" | "NOTURNO" (período).
 * - origem: "REGULAR" | "EXTRA" (gerado pela calculadora vs. lançado manualmente).
 * - status: "PREVISTO" | "REALIZADO" | "CANCELADO".
 * - @@unique([vinculo_id, data_hora_inicio]) — chave do override.
 */
const prisma = require('../../shared/prisma/client');

/**
 * Busca todos os plantões do usuário com data_hora_inicio em [inicioMes, fimMes).
 * Inclui REGULAR e EXTRA, de qualquer status (o caller decide o que filtrar).
 */
async function listarPorMes(usuarioId, { inicioMes, fimMes }) {
  return prisma.plantao.findMany({
    where: {
      vinculo: { usuario_id: usuarioId },
      data_hora_inicio: { gte: inicioMes, lt: fimMes },
    },
    orderBy: { data_hora_inicio: 'asc' },
  });
}

/**
 * Busca o override (REGULAR) de um vínculo em uma data/hora específica.
 * A unique composta (vinculo_id, data_hora_inicio) garante no máximo 1.
 * Retorna null se não existir.
 */
async function buscarOverride(usuarioId, vinculoId, dataHoraInicio) {
  return prisma.plantao.findFirst({
    where: {
      vinculo_id: vinculoId,
      data_hora_inicio: dataHoraInicio,
      vinculo: { usuario_id: usuarioId },
    },
  });
}

/**
 * Busca um plantão por id, garantindo que pertence ao usuário.
 * Retorna null se não existir OU se for de outro usuário.
 */
async function buscarPorId(usuarioId, id) {
  return prisma.plantao.findFirst({
    where: {
      id,
      vinculo: { usuario_id: usuarioId },
    },
  });
}

/**
 * Cria um plantão (REGULAR ou EXTRA).
 * Espera todos os campos já validados/normalizados pelo service.
 */
async function criar(dados) {
  return prisma.plantao.create({ data: dados });
}

/**
 * Atualiza um plantão. O service já validou dono via buscarPorId.
 */
async function atualizar(id, dados) {
  return prisma.plantao.update({ where: { id }, data: dados });
}

/**
 * Marca status = CANCELADO. Idempotente se já estiver cancelado.
 */
async function cancelar(id) {
  return prisma.plantao.update({
    where: { id },
    data: { status: 'CANCELADO' },
  });
}

/**
 * Remove um plantão. O service valida dono antes.
 */
async function excluir(id) {
  return prisma.plantao.delete({ where: { id } });
}

/**
 * Lista plantões do usuário no intervalo, EXCLUINDO CANCELADO.
 * Usado pela validação de sobreposição (Bloco 23): cancelado libera o horário.
 */
async function listarParaSobreposicao(usuarioId, { inicioMes, fimMes }) {
  return prisma.plantao.findMany({
    where: {
      vinculo: { usuario_id: usuarioId },
      data_hora_inicio: { gte: inicioMes, lt: fimMes },
      status: { not: 'CANCELADO' },
    },
    orderBy: { data_hora_inicio: 'asc' },
  });
}

module.exports = {
  listarPorMes,
  buscarOverride,
  buscarPorId,
  criar,
  atualizar,
  cancelar,
  excluir,
  listarParaSobreposicao,
};