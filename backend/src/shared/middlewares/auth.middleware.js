const jwt = require('jsonwebtoken');
const env = require('../../config/env');

/**
 * Middleware de autenticação.
 * Lê Authorization: Bearer <token>, valida o JWT e injeta req.usuario.
 * Responde 401 com { error: { code, message } } em qualquer falha.
 */
function authMiddleware(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: { code: 'TOKEN_AUSENTE', message: 'Token de acesso ausente.' },
    });
  }

  const token = header.slice('Bearer '.length).trim();

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.usuario = { id: payload.sub, email: payload.email };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: { code: 'TOKEN_EXPIRADO', message: 'Token de acesso expirado.' },
      });
    }
    return res.status(401).json({
      error: { code: 'TOKEN_INVALIDO', message: 'Token de acesso inválido.' },
    });
  }
}

module.exports = authMiddleware;