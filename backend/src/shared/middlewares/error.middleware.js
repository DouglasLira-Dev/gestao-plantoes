const env = require('../../config/env');

/**
 * Middleware de erro central.
 * Espera erros no formato { code, message, status } (lançados pelos services)
 * ou ZodError (fallback).
 */
// eslint-disable-next-line no-unused-vars
function errorMiddleware(err, req, res, next) {
  // Erros de domínio: { code, message, status }
  if (err && err.code && err.status) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message },
    });
  }

  // ZodError (fallback — validações em camadas profundas)
  if (err && err.name === 'ZodError' && Array.isArray(err.issues)) {
    return res.status(400).json({
      error: {
        code: 'VALIDACAO',
        message: 'Dados inválidos.',
        detalhes: err.issues.map((i) => ({
          campo: i.path.join('.'),
          mensagem: i.message,
        })),
      },
    });
  }

  // Erro inesperado
  // eslint-disable-next-line no-console
  console.error('[error]', err);
  const mensagem =
    env.NODE_ENV === 'production'
      ? 'Erro interno do servidor.'
      : err?.message || 'Erro interno do servidor.';
  return res.status(500).json({
    error: { code: 'ERRO_INTERNO', message: mensagem },
  });
}

module.exports = errorMiddleware;