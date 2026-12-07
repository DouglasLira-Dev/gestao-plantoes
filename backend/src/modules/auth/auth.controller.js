const env = require('../../config/env');
const usuarioService = require('../usuarios/usuario.service');
const authService = require('./auth.service');
const { registroSchema, loginSchema, validar } = require('./auth.validation');

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_COOKIE_PATH = '/api/auth';
const SETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

function opcoesCookieRefresh() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: REFRESH_COOKIE_PATH,
    maxAge: SETE_DIAS_MS,
  };
}

function validacaoFalhou(res, erro) {
  return res.status(400).json({
    error: { code: 'VALIDACAO', message: 'Dados inválidos.', detalhes: erro },
  });
}

async function registrar(req, res, next) {
  try {
    const v = validar(registroSchema, req.body);
    if (!v.sucesso) return validacaoFalhou(res, v.erro);

    const usuario = await usuarioService.registrar(v.dados);
    return res.status(201).json({ usuario });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const v = validar(loginSchema, req.body);
    if (!v.sucesso) return validacaoFalhou(res, v.erro);

    const { access_token, refresh_token, usuario } = await authService.login(v.dados);

    res.cookie(REFRESH_COOKIE_NAME, refresh_token, opcoesCookieRefresh());
    return res.status(200).json({ access_token, usuario });
  } catch (err) {
    return next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const refreshTokenRecebido = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!refreshTokenRecebido) {
      return res.status(401).json({
        error: { code: 'REFRESH_INVALIDO', message: 'Refresh token inválido.' },
      });
    }

    const { access_token, refresh_token } = await authService.refresh(refreshTokenRecebido);

    res.cookie(REFRESH_COOKIE_NAME, refresh_token, opcoesCookieRefresh());
    return res.status(200).json({ access_token });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const refreshTokenRecebido = req.cookies?.[REFRESH_COOKIE_NAME];
    if (refreshTokenRecebido) {
      await authService.logout(refreshTokenRecebido);
    }
    res.clearCookie(REFRESH_COOKIE_NAME, { path: REFRESH_COOKIE_PATH });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
}

async function me(req, res, next) {
  try {
    const { usuario, configuracao } = await usuarioService.buscarPerfil(req.usuario.id);
    return res.status(200).json({ usuario, configuracao });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  registrar,
  login,
  refresh,
  logout,
  me,
};