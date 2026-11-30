const crypto = require('crypto');

/**
 * Gera uma string aleatória criptograficamente segura.
 * Usada para o refresh token (o valor em claro vai pro cookie; o hash vai pro banco).
 *
 * @param {number} bytes - quantidade de bytes de entropia (default 64 = 128 hex chars)
 * @returns {string} hex string com `bytes * 2` caracteres
 */
function gerarStringAleatoria(bytes = 64) {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Gera o hash SHA-256 de um token, em hex.
 * Usado para persistir refresh tokens sem armazenar o valor em claro.
 * SHA-256 é suficiente aqui (o token já tem 512 bits de entropia;
 * não precisamos de bcrypt para "proteger" um segredo de alta entropia).
 */
function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Comparação de strings em tempo constante.
 * Evita timing attacks em verificações de token/hash.
 * Retorna false (sem lançar) se os buffers tiverem tamanhos diferentes —
 * timingSafeEqual exige buffers do mesmo tamanho.
 */
function compararHash(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

module.exports = {
  gerarStringAleatoria,
  hashToken,
  compararHash,
};