const bcrypt = require('bcryptjs');
const repository = require('./usuario.repository');

const BCRYPT_CUSTO = 10;

/**
 * Erros de domínio no formato { code, message, status }.
 * O middleware de erro (Bloco 7) vai mapear isso para a resposta HTTP.
 */
function erroDominio(code, message, status = 400) {
  return { code, message, status };
}

/**
 * Remove senha_hash de um objeto usuário antes de devolver para a camada HTTP.
 */
function semSenhaHash(usuario) {
  if (!usuario) return usuario;
  // eslint-disable-next-line no-unused-vars
  const { senha_hash, ...resto } = usuario;
  return resto;
}

/**
 * Registra um novo usuário.
 * - Valida duplicidade de e-mail.
 * - Gera hash bcrypt (custo 10).
 * - Cria Usuario + ConfiguracaoUsuario em transação.
 *
 * Retorna o usuário SEM senha_hash.
 */
async function registrar({ nome, email, senha }) {
  const existente = await repository.buscarPorEmail(email);
  if (existente) {
    throw erroDominio(
      'EMAIL_JA_CADASTRADO',
      'Já existe um usuário com este e-mail.',
      409
    );
  }

  const senha_hash = await bcrypt.hash(senha, BCRYPT_CUSTO);

  const usuario = await repository.criarUsuarioComConfig({
    nome,
    email,
    senha_hash,
  });

  return semSenhaHash(usuario);
}

/**
 * Busca o perfil do usuário (dados + configuração).
 * Lança USUARIO_NAO_ENCONTRADO (404) se não existir.
 */
async function buscarPerfil(usuarioId) {
  const usuario = await repository.buscarPorId(usuarioId);
  if (!usuario) {
    throw erroDominio(
      'USUARIO_NAO_ENCONTRADO',
      'Usuário não encontrado.',
      404
    );
  }

  const { configuracao, ...dados } = usuario;
  return {
    usuario: semSenhaHash(dados),
    configuracao: configuracao || null,
  };
}

module.exports = {
  registrar,
  buscarPerfil,
};