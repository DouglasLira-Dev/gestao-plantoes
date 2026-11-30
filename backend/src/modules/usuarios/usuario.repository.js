const prisma = require('../../shared/prisma/client');

/**
 * Busca um usuário pelo e-mail.
 * Retorna o usuário (com senha_hash) ou null.
 * Usado pelo service de auth/registro para checar duplicidade
 * e pelo service de login para validar credenciais.
 */
async function buscarPorEmail(email) {
  return prisma.usuario.findUnique({
    where: { email },
  });
}

/**
 * Busca um usuário pelo id, incluindo a configuração (1:1).
 * Retorna null se não existir.
 */
async function buscarPorId(id) {
  return prisma.usuario.findUnique({
    where: { id },
    include: { configuracao: true },
  });
}

/**
 * Cria Usuario + ConfiguracaoUsuario atomicamente.
 * Se qualquer um falhar, nada é persistido.
 *
 * Espera receber `senha_hash` já pronto (o hashing é responsabilidade
 * do service, não do repository).
 *
 * Retorna o usuário criado COM senha_hash — o service remove antes
 * de devolver para a camada HTTP.
 */
async function criarUsuarioComConfig({ nome, email, senha_hash }) {
  return prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.create({
      data: { nome, email, senha_hash },
    });

    await tx.configuracaoUsuario.create({
      data: { usuario_id: usuario.id },
      // preferencias usa o default "{}" do schema
    });

    return usuario;
  });
}

module.exports = {
  buscarPorEmail,
  buscarPorId,
  criarUsuarioComConfig,
};