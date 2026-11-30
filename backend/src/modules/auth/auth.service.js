const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const env = require('../../config/env');
const usuarioRepository = require('../usuarios/usuario.repository');
const refreshTokenRepository = require('./refreshToken.repository');
const { gerarStringAleatoria, hashToken } = require('../../shared/utils/token.utils');

/**
 * Erro de domínio: { code, message, status }.
 */
function erroDominio(code, message, status = 400) {
  return { code, message, status };
}

/**
 * Converte a string de expiração (ex.: "7d", "15m") em uma data absoluta.
 * jsonwebtoken aceita strings, mas o banco precisa de Date.
 *
 * Suporta: <n>s, <n>m, <n>h, <n>d. Se inválido, assume 7 dias.
 */
function calcularExpiracao(expiresIn) {
  const match = /^(\d+)([smhd])$/.exec(expiresIn);
  if (!match) {
    // fallback conservador: 7 dias
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }
  const valor = Number(match[1]);
  const unidade = match[2];
  const ms =
    unidade === 's' ? valor * 1000 :
    unidade === 'm' ? valor * 60 * 1000 :
    unidade === 'h' ? valor * 60 * 60 * 1000 :
    /* d */           valor * 24 * 60 * 60 * 1000;
  return new Date(Date.now() + ms);
}

/**
 * Gera o access token (JWT) para um usuário.
 * Reutilizado por login e refresh.
 */
function gerarAccessToken(usuario) {
  return jwt.sign(
    { sub: usuario.id, email: usuario.email },
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

/**
 * Emite um par (access_token, refresh_token) e persiste o hash do refresh.
 * Retorna { access_token, refresh_token, expira_em_refresh }.
 */
async function emitirTokens(usuario) {
  const access_token = gerarAccessToken(usuario);

  const refresh_token = gerarStringAleatoria(64);
  const token_hash = hashToken(refresh_token);
  const expira_em = calcularExpiracao(env.JWT_REFRESH_EXPIRES_IN);

  await refreshTokenRepository.criar({
    usuario_id: usuario.id,
    token_hash,
    expira_em,
  });

  return { access_token, refresh_token, expira_em_refresh: expira_em };
}

/**
 * Login com e-mail e senha.
 * Lança CREDENCIAIS_INVALIDAS (401) se o usuário não existir ou a senha não bater.
 * Retorna { access_token, refresh_token, usuario: { id, nome, email } }.
 */
async function login({ email, senha }) {
  const usuario = await usuarioRepository.buscarPorEmail(email);

  // bcrypt.compare só roda se o usuário existir; se não existir, simulamos um
  // hash fictício para gastar tempo parecido e não vazar (timing) a existência do e-mail.
  const senhaOk = usuario
    ? await bcrypt.compare(senha, usuario.senha_hash)
    : await bcrypt.compare(senha, '$2a$10$invalidoinvalidoinvalidoinvalidoinvalidoinvalidoinvalido.');

  if (!usuario || !senhaOk) {
    throw erroDominio(
      'CREDENCIAIS_INVALIDAS',
      'E-mail ou senha inválidos.',
      401
    );
  }

  const tokens = await emitirTokens(usuario);

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
  };
}

/**
 * Refresh com rotação.
 * - Valida o refresh recebido (hash + não revogado + não expirado).
 * - Revoga o token atual.
 * - Emite novo par.
 *
 * Lança REFRESH_INVALIDO (401) se o token não for válido.
 */
async function refresh(refreshTokenRecebido) {
  if (!refreshTokenRecebido) {
    throw erroDominio('REFRESH_INVALIDO', 'Refresh token inválido.', 401);
  }

  const token_hash = hashToken(refreshTokenRecebido);
  const registro = await refreshTokenRepository.buscarValido(token_hash);

  if (!registro) {
    throw erroDominio('REFRESH_INVALIDO', 'Refresh token inválido.', 401);
  }

  // Rotação: revoga o atual ANTES de emitir o novo.
  await refreshTokenRepository.revogar(token_hash);

  const usuario = await usuarioRepository.buscarPorId(registro.usuario_id);
  if (!usuario) {
    // Cenário raro: token válido mas usuário deletado entre a emissão e o refresh.
    throw erroDominio('REFRESH_INVALIDO', 'Refresh token inválido.', 401);
  }

  const tokens = await emitirTokens(usuario);

  return {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
  };
}

/**
 * Logout: revoga o refresh token recebido.
 * Idempotente — não lança se o token não existir.
 */
async function logout(refreshTokenRecebido) {
  if (!refreshTokenRecebido) return;
  const token_hash = hashToken(refreshTokenRecebido);
  await refreshTokenRepository.revogar(token_hash);
}

module.exports = {
  login,
  refresh,
  logout,
};