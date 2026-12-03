const { z } = require('zod');

const MES_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const HORA_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const listarMesSchema = z.object({
  mes: z
    .string({ required_error: "mes é obrigatório" })
    .regex(MES_REGEX, 'mes deve ser "YYYY-MM"'),
});

const criarOverrideSchema = z.object({
  vinculo_id: z
    .string({ required_error: "vinculo_id é obrigatório" })
    .min(1, "vinculo_id é obrigatório"),
  data_hora_inicio: z
    .string({ required_error: "data_hora_inicio é obrigatório" })
    .datetime({ message: "data_hora_inicio deve ser ISO datetime" }),
  status: z
    .enum(["PREVISTO", "REALIZADO", "CANCELADO"], {
      errorMap: () => ({
        message: "status deve ser PREVISTO, REALIZADO ou CANCELADO",
      }),
    })
    .optional(),
  observacoes: z.string().max(500).optional().nullable(),
  valor_centavos: z.number().int().min(0).optional(),
});

const atualizarOverrideSchema = z
  .object({
    status: z
      .enum(["PREVISTO", "REALIZADO", "CANCELADO"])
      .optional(),
    observacoes: z.string().max(500).optional().nullable(),
    valor_centavos: z.number().int().min(0).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "Pelo menos um campo deve ser informado",
  });

const criarExtraSchema = z.object({
  vinculo_id: z.string({ required_error: "vinculo_id é obrigatório" }).min(1),
  data: z
    .string({ required_error: "data é obrigatória" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'data deve ser "YYYY-MM-DD"'),
  hora_inicio: z
    .string({ required_error: "hora_inicio é obrigatório" })
    .regex(HORA_REGEX, "hora_inicio deve ser HH:mm"),
  hora_fim: z
    .string({ required_error: "hora_fim é obrigatório" })
    .regex(HORA_REGEX, "hora_fim deve ser HH:mm"),
  valor_centavos: z
    .number({ required_error: "valor_centavos é obrigatório" })
    .int()
    .min(0),
  observacoes: z.string().max(500).optional().nullable(),
});

function validar(schema, dados) {
  const resultado = schema.safeParse(dados);
  if (resultado.success) {
    return { sucesso: true, dados: resultado.data };
  }
  return {
    sucesso: false,
    erro: resultado.error.issues.map((i) => ({
      campo: i.path.join(".") || "(raiz)",
      mensagem: i.message,
    })),
  };
}

module.exports = {
  listarMesSchema,
  criarOverrideSchema,
  atualizarOverrideSchema,
  criarExtraSchema,
  validar,
};