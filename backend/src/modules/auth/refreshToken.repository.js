const prisma = require('../../shared/prisma/client');

/**
 * Persiste um refresh token (já hasheado).
 */
async function criar({ usuario_id, token_hash, expira_em }) {
  return prisma.refreshToken.create({
    data: { usuario_id, token_hash, expira_em },
  });
}

/**
 * Busca um refresh token válido: não revogado e não expirado.
 * Retorna o registro ou null.
 */
async function buscarValido(token_hash) {
  return prisma.refreshToken.findFirst({
    where: {
      token_hash,
      revogado: false,
      expira_em: { gt: new Date() },
    },
  });
}

/**
 * Revoga um token específico (pelo hash).
 * Idempotente: se não existir, updateMany simplesmente afeta 0 linhas.
 * Retorna { count }.
 */
async function revogar(token_hash) {
  return prisma.refreshToken.updateMany({
    where: { token_hash },
    data: { revogado: true },
  });
}

/**
 * Revoga todos os tokens de um usuário.
 * Reservado para "logout de todos os dispositivos" no futuro.
 * Retorna { count }.
 */
async function revogarTodosDoUsuario(usuario_id) {
  return prisma.refreshToken.updateMany({
    where: { usuario_id, revogado: false },
    data: { revogado: true },
  });
}

module.exports = {
  criar,
  buscarValido,
  revogar,
  revogarTodosDoUsuario,
};