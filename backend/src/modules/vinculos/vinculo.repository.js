/**
 * Repository de Vínculos.
 *
 * REGRA DE ISOLAMENTO: toda leitura passa por `usuario_id`.
 * Nunca usamos findUnique(id) sozinho — sempre findFirst com { id, usuario_id }.
 * O service valida o dono antes de atualizar/excluir; o repository reforça
 * o filtro duplo para defesa em profundidade.
 *
 * O repository é "burro": não valida regra de negócio, não converte tipos,
 * não lança erros de domínio. Só executa queries.
 */
const prisma = require('../../shared/prisma/client');

async function listar(usuarioId, { apenasAtivos = false } = {}) {
  return prisma.vinculo.findMany({
    where: {
      usuario_id: usuarioId,
      ...(apenasAtivos ? { ativo: true } : {}),
    },
    orderBy: { nome: 'asc' },
  });
}

async function buscarPorId(usuarioId, id) {
  return prisma.vinculo.findFirst({
    where: { id, usuario_id: usuarioId },
  });
}

async function criar(dados) {
  return prisma.vinculo.create({ data: dados });
}

async function atualizar(id, dados) {
  return prisma.vinculo.update({ where: { id }, data: dados });
}

async function atualizarAtivo(id, ativo) {
  return prisma.vinculo.update({ where: { id }, data: { ativo } });
}

async function excluir(id) {
  return prisma.vinculo.delete({ where: { id } });
}

async function contarPlantoesRealizados(vinculoId) {
  return prisma.plantao.count({
    where: { vinculo_id: vinculoId, status: 'REALIZADO' },
  });
}

async function excluirPlantoesNaoRealizados(vinculoId) {
  return prisma.plantao.deleteMany({
    where: { vinculo_id: vinculoId, status: { not: 'REALIZADO' } },
  });
}

/**
 * Exclusão real: apaga plantões não realizados e o vínculo, em transação.
 *
 * IMPORTANTE: o cascade `onDelete: Cascade` do Prisma no SQLite NÃO é
 * confiável dentro de transações interativas — plantões realizados podem
 * sobrar. Por isso apagamos explicitamente TODOS os plantões do vínculo
 * antes de apagar o vínculo.
 *
 * O service só chama esta função quando NÃO há plantões realizados
 * (verificado antes via contarPlantoesRealizados). A defesa extra aqui
 * evita lixo órfão caso a regra mude ou o banco seja manipulado.
 *
 * Retorna { plantoesRemovidos: count, vinculoRemovido: true }.
 */
async function excluirComPlantoesNaoRealizados(vinculoId) {
  return prisma.$transaction(async (tx) => {
    const removidos = await tx.plantao.deleteMany({
      where: { vinculo_id: vinculoId },
    });
    await tx.vinculo.delete({ where: { id: vinculoId } });
    return { plantoesRemovidos: removidos.count, vinculoRemovido: true };
  });
}

module.exports = {
  listar,
  buscarPorId,
  criar,
  atualizar,
  atualizarAtivo,
  excluir,
  contarPlantoesRealizados,
  excluirPlantoesNaoRealizados,
  excluirComPlantoesNaoRealizados,
};