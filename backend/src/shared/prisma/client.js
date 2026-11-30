const { PrismaClient } = require('@prisma/client');

/**
 * Instância única do PrismaClient.
 *
 * Em desenvolvimento, o nodemon recarrega o processo a cada alteração.
 * Sem o cache em globalThis, cada reload criaria uma nova instância e
 * esgotaria as conexões do banco. Em produção, uma instância por processo
 * é o comportamento desejado — então o cache global só é usado fora de prod.
 */
const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['warn', 'error']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__prisma = prisma;
}

module.exports = prisma;