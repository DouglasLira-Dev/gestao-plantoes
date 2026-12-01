const { z } = require('zod');

const TIPO_ESCALA_VALORES = ['X12_36', 'X12_60', 'PERSONALIZADA'];

const horaRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Campos base compartilhados entre criar e atualizar.
 * A validação cruzada (PERSONALIZADA exige horas) fica no superRefine.
 */
const camposBase = {
  nome: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, 'Nome deve ter ao menos 2 caracteres')
    .max(100, 'Nome deve ter no máximo 100 caracteres'),
  tipo_escala: z.enum(TIPO_ESCALA_VALORES, {
    errorMap: () => ({
      message: 'tipo_escala deve ser X12_36, X12_60 ou PERSONALIZADA',
    }),
  }),
  horas_trabalho: z
    .number({ invalid_type_error: 'horas_trabalho deve ser número' })
    .int('horas_trabalho deve ser inteiro')
    .min(0, 'horas_trabalho deve ser ≥ 0')
    .optional(),
  horas_descanso: z
    .number({ invalid_type_error: 'horas_descanso deve ser número' })
    .int('horas_descanso deve ser inteiro')
    .min(0, 'horas_descanso deve ser ≥ 0')
    .optional(),
  data_ancora: z
    .string({ required_error: 'data_ancora é obrigatória' })
    .datetime({ message: 'data_ancora deve ser ISO datetime válida' }),
  hora_inicio: z
    .string({ required_error: 'hora_inicio é obrigatória' })
    .regex(horaRegex, 'hora_inicio deve estar no formato HH:mm'),
  valor_plantao: z
    .number({ invalid_type_error: 'valor_plantao deve ser número' })
    .int('valor_plantao deve ser inteiro (centavos)')
    .min(0, 'valor_plantao deve ser ≥ 0'),
  ativo: z.boolean().default(true),
};

/**
 * Regra cruzada: se PERSONALIZADA, exige horas_trabalho > 0 e horas_descanso > 0.
 * Para X12_36 / X12_60, o service sobrescreve com 12/36 ou 12/60 — não validamos aqui.
 */
function aplicarRegraPersonalizada(data, ctx) {
  if (data.tipo_escala !== 'PERSONALIZADA') return;

  if (!data.horas_trabalho || data.horas_trabalho <= 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['horas_trabalho'],
      message: 'horas_trabalho > 0 é obrigatório para PERSONALIZADA',
    });
  }
  if (!data.horas_descanso || data.horas_descanso <= 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['horas_descanso'],
      message: 'horas_descanso > 0 é obrigatório para PERSONALIZADA',
    });
  }
}

const criarVinculoSchema = z
  .object(camposBase)
  .superRefine(aplicarRegraPersonalizada);

/**
 * Atualização: todos os campos opcionais, mas pelo menos um deve estar presente.
 * O superRefine da PERSONALIZADA só roda se tipo_escala vier no payload.
 * (Se não vier, o service busca o vínculo atual e valida lá.)
 */
const atualizarVinculoSchema = z
  .object({
    nome: camposBase.nome.optional(),
    tipo_escala: camposBase.tipo_escala.optional(),
    horas_trabalho: camposBase.horas_trabalho,
    horas_descanso: camposBase.horas_descanso,
    data_ancora: camposBase.data_ancora.optional(),
    hora_inicio: camposBase.hora_inicio.optional(),
    valor_plantao: camposBase.valor_plantao.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Pelo menos um campo deve ser informado',
  })
  .superRefine((data, ctx) => {
    if (data.tipo_escala === 'PERSONALIZADA') {
      aplicarRegraPersonalizada(data, ctx);
    }
  });

const atualizarAtivoSchema = z.object({
  ativo: z.boolean({ required_error: 'ativo é obrigatório' }),
});

/**
 * Reutiliza o padrão do módulo de auth.
 */
function validar(schema, dados) {
  const resultado = schema.safeParse(dados);
  if (resultado.success) {
    return { sucesso: true, dados: resultado.data };
  }
  return {
    sucesso: false,
    erro: resultado.error.issues.map((i) => ({
      campo: i.path.join('.') || '(raiz)',
      mensagem: i.message,
    })),
  };
}

module.exports = {
  criarVinculoSchema,
  atualizarVinculoSchema,
  atualizarAtivoSchema,
  validar,
};