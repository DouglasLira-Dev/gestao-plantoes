const { z } = require('zod');

const registroSchema = z.object({
  nome: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter ao menos 2 caracteres')
    .max(100, 'Nome deve ter no máximo 100 caracteres'),
  email: z
    .string({ required_error: 'E-mail é obrigatório' })
    .email('E-mail inválido'),
  senha: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(6, 'Senha deve ter ao menos 6 caracteres')
    .max(100, 'Senha deve ter no máximo 100 caracteres'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'E-mail é obrigatório' })
    .email('E-mail inválido'),
  senha: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(1, 'Senha é obrigatória'),
});

/**
 * Valida `dados` contra `schema`.
 * Retorna { sucesso: true, dados } ou { sucesso: false, erro }.
 * Não lança — o controller decide como responder.
 */
function validar(schema, dados) {
  const resultado = schema.safeParse(dados);
  if (resultado.success) {
    return { sucesso: true, dados: resultado.data };
  }
  return {
    sucesso: false,
    erro: resultado.error.issues.map((i) => ({
      campo: i.path.join('.'),
      mensagem: i.message,
    })),
  };
}

module.exports = {
  registroSchema,
  loginSchema,
  validar,
};