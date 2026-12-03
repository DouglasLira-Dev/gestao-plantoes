/**
 * Repository de Plantões.
 *
 * REGRA DE ISOLAMENTO: toda leitura passa por `usuario_id` diretamente.
 * O `usuario_id` no Plantao é sempre preenchido (mesmo para extras avulsos).
 */
const prisma = require('../../shared/prisma/client');

async function listarPorMes(usuarioId, { inicioMes, fimMes }) {
  return prisma.plantao.findMany({
    where: {
      usuario_id: usuarioId,
      data_hora_inicio: { gte: inicioMes, lt: fimMes },
    },
    orderBy: { data_hora_inicio: 'asc' },
  });
}

async function buscarOverride(usuarioId, vinculoId, dataHoraInicio) {
  return prisma.plantao.findFirst({
    where: {
      vinculo_id: vinculoId,
      data_hora_inicio: dataHoraInicio,
      usuario_id: usuarioId,
    },
  });
}

async function buscarPorId(usuarioId, id) {
  return prisma.plantao.findFirst({
    where: { id, usuario_id: usuarioId },
  });
}

async function criar(dados) {
  return prisma.plantao.create({ data: dados });
}

async function atualizar(id, dados) {
  return prisma.plantao.update({ where: { id }, data: dados });
}

async function cancelar(id) {
  return prisma.plantao.update({
    where: { id },
    data: { status: 'CANCELADO' },
  });
}

async function excluir(id) {
  return prisma.plantao.delete({ where: { id } });
}

async function listarParaSobreposicao(usuarioId, { inicioMes, fimMes }) {
  return prisma.plantao.findMany({
    where: {
      usuario_id: usuarioId,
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