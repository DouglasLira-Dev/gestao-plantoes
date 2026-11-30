const path = require('path');
const { z } = require('zod');

// Carrega o .env explicitamente a partir da raiz do backend,
// independente do cwd de quem inicia o processo.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(3000),
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET deve ter ao menos 32 caracteres'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET deve ter ao menos 32 caracteres'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    FRONTEND_ORIGIN: z.string().url().default('http://localhost:3000'),
  })
  .refine((data) => data.JWT_SECRET !== data.JWT_REFRESH_SECRET, {
    message: 'JWT_SECRET e JWT_REFRESH_SECRET devem ser diferentes',
    path: ['JWT_REFRESH_SECRET'],
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const detalhes = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(
    `[env] Variáveis de ambiente inválidas:\n${detalhes}\n` +
      `[env] Verifique o arquivo .env (use .env.example como base).`
  );
  process.exit(1);
}

const env = Object.freeze(parsed.data);

module.exports = env;