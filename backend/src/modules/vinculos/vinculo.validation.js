const { z } = require('zod');

const TIPO_ESCALA_VALORES = ['X12_36', 'X12_60', 'PERSONALIZADA'];
const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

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
  hora_inicio: z
    .string({ required_error: 'hora_inicio é obrigatória' })
    .regex(HORA_REGEX, 'hora_inicio deve estar no formato HH:mm'),
  hora_fim: z
    .string({ required_error: 'hora_fim é obrigatória' })
    .regex(HORA_REGEX, 'hora_fim deve estar no formato HH:mm'),
  data_ancora: z
    .string({ required_error: 'data_ancora é obrigatória' })
    .datetime({ message: 'data_ancora deve ser ISO datetime válida' }),
  valor_plantao: z
    .number({ invalid_type_error: 'valor_plantao deve ser número' })
    .int('valor_plantao deve ser inteiro (centavos)')
    .min(0, 'valor_plantao deve ser ≥ 0'),
  ativo: z.boolean().default(true),
};

/**
 * Normaliza campos conforme tipo_escala.
 * - X12_36: horas_trabalho=12, horas_descanso=36.
 * - X12_60: horas_trabalho=12, horas_descanso=60.
 * - PERSONALIZADA: horas_trabalho/descanso=null; exige dias_semana OU datas_especificas.
 */
function aplicarRegrasPorTipo(data, ctx) {
  if (data.tipo_escala === 'X12_36') {
    data.horas_trabalho = 12;
    data.horas_descanso = 36;
    data.dias_semana = null;
    data.datas_especificas = null;
    return;
  }
  if (data.tipo_escala === 'X12_60') {
    data.horas_trabalho = 12;
    data.horas_descanso = 60;
    data.dias_semana = null;
    data.datas_especificas = null;
    return;
  }
  // PERSONALIZADA
  data.horas_trabalho = null;
  data.horas_descanso = null;
  const temDias = Array.isArray(data.dias_semana) && data.dias_semana.length > 0;
  const temDatas = Array.isArray(data.datas_especificas) && data.datas_especificas.length > 0;
  if (!temDias && !temDatas) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dias_semana'],
      message: 'Para PERSONALIZADA, informe dias_semana OU datas_especificas',
    });
  }
  if (temDias && temDatas) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['dias_semana'],
      message: 'Informe apenas dias_semana OU datas_especificas, não ambos',
    });
  }
}

const criarVinculoSchema = z
  .object({
    ...camposBase,
    horas_trabalho: z.number().int().min(0).optional(),
    horas_descanso: z.number().int().min(0).optional(),
    dias_semana: z.array(z.number().int().min(0).max(6)).optional().nullable(),
    datas_especificas: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => aplicarRegrasPorTipo(data, ctx));

const atualizarVinculoSchema = z
  .object({
    nome: camposBase.nome.optional(),
    tipo_escala: camposBase.tipo_escala.optional(),
    hora_inicio: camposBase.hora_inicio.optional(),
    hora_fim: camposBase.hora_fim.optional(),
    data_ancora: camposBase.data_ancora.optional(),
    valor_plantao: camposBase.valor_plantao.optional(),
    ativo: z.boolean().optional(),
    horas_trabalho: z.number().int().min(0).optional().nullable(),
    horas_descanso: z.number().int().min(0).optional().nullable(),
    dias_semana: z.array(z.number().int().min(0).max(6)).optional().nullable(),
    datas_especificas: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .optional()
      .nullable(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: 'Pelo menos um campo deve ser informado',
  })
  .superRefine((data, ctx) => {
    if (data.tipo_escala) {
      aplicarRegrasPorTipo(data, ctx);
    }
  });

const atualizarAtivoSchema = z.object({
  ativo: z.boolean({ required_error: 'ativo é obrigatório' }),
});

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