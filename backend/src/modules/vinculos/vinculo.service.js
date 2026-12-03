const repository = require('./vinculo.repository');
const {
  criarVinculoSchema,
  atualizarVinculoSchema,
  atualizarAtivoSchema,
  validar,
} = require('./vinculo.validation');

function erroDominio(code, message, status = 400, extras = {}) {
  return { code, message, status, ...extras };
}

function lancarValidacao(detalhes) {
  throw erroDominio('VALIDACAO', 'Dados inválidos.', 400, { detalhes });
}

function lancarNaoEncontrado() {
  throw erroDominio('VINCULO_NAO_ENCONTRADO', 'Vínculo não encontrado.', 404);
}

function converterDataAncora(dataAncora) {
  const d = new Date(dataAncora);
  if (Number.isNaN(d.getTime())) {
    throw erroDominio('VALIDACAO', 'data_ancora inválida', 400, {
      detalhes: [{ campo: 'data_ancora', mensagem: 'data_ancora inválida' }],
    });
  }
  return d;
}

function serializarJSON(valor) {
  if (valor === null || valor === undefined) return null;
  return JSON.stringify(valor);
}

async function listar(usuarioId, { apenasAtivos = false } = {}) {
  return repository.listar(usuarioId, { apenasAtivos });
}

async function buscarPorId(usuarioId, id) {
  const v = await repository.buscarPorId(usuarioId, id);
  if (!v) lancarNaoEncontrado();
  return v;
}

async function criar(usuarioId, dados) {
  const v = validar(criarVinculoSchema, dados);
  if (!v.sucesso) lancarValidacao(v.erro);
  const d = v.dados;

  return repository.criar({
    usuario_id: usuarioId,
    nome: d.nome,
    tipo_escala: d.tipo_escala,
    hora_inicio: d.hora_inicio,
    hora_fim: d.hora_fim,
    data_ancora: converterDataAncora(d.data_ancora),
    valor_plantao: d.valor_plantao,
    ativo: d.ativo,
    horas_trabalho: d.horas_trabalho ?? null,
    horas_descanso: d.horas_descanso ?? null,
    dias_semana: serializarJSON(d.dias_semana),
    datas_especificas: serializarJSON(d.datas_especificas),
  });
}

async function atualizar(usuarioId, id, dados) {
  const atual = await buscarPorId(usuarioId, id);
  const v = validar(atualizarVinculoSchema, dados);
  if (!v.sucesso) lancarValidacao(v.erro);
  const d = v.dados;

  const tipoEfetivo = d.tipo_escala ?? atual.tipo_escala;
  let horasTrabalho = d.horas_trabalho !== undefined ? d.horas_trabalho : atual.horas_trabalho;
  let horasDescanso = d.horas_descanso !== undefined ? d.horas_descanso : atual.horas_descanso;
  let diasSemana = d.dias_semana !== undefined
    ? d.dias_semana
    : atual.dias_semana ? JSON.parse(atual.dias_semana) : null;
  let datasEspecificas = d.datas_especificas !== undefined
    ? d.datas_especificas
    : atual.datas_especificas ? JSON.parse(atual.datas_especificas) : null;

  if (tipoEfetivo === 'X12_36') {
    horasTrabalho = 12; horasDescanso = 36;
    diasSemana = null; datasEspecificas = null;
  } else if (tipoEfetivo === 'X12_60') {
    horasTrabalho = 12; horasDescanso = 60;
    diasSemana = null; datasEspecificas = null;
  } else if (tipoEfetivo === 'PERSONALIZADA') {
    horasTrabalho = null; horasDescanso = null;
    const temDias = Array.isArray(diasSemana) && diasSemana.length > 0;
    const temDatas = Array.isArray(datasEspecificas) && datasEspecificas.length > 0;
    if (!temDias && !temDatas) {
      lancarValidacao([{ campo: 'dias_semana', mensagem: 'informe dias_semana OU datas_especificas' }]);
    }
    if (temDias && temDatas) {
      lancarValidacao([{ campo: 'dias_semana', mensagem: 'informe apenas um dos dois' }]);
    }
  }

  const payload = {
    nome: d.nome ?? atual.nome,
    tipo_escala: tipoEfetivo,
    hora_inicio: d.hora_inicio ?? atual.hora_inicio,
    hora_fim: d.hora_fim ?? atual.hora_fim,
    data_ancora: d.data_ancora ? converterDataAncora(d.data_ancora) : atual.data_ancora,
    valor_plantao: d.valor_plantao ?? atual.valor_plantao,
    ativo: d.ativo ?? atual.ativo,
    horas_trabalho: horasTrabalho,
    horas_descanso: horasDescanso,
    dias_semana: serializarJSON(diasSemana),
    datas_especificas: serializarJSON(datasEspecificas),
  };

  return repository.atualizar(id, payload);
}

async function atualizarAtivo(usuarioId, id, ativo) {
  await buscarPorId(usuarioId, id);
  const v = validar(atualizarAtivoSchema, { ativo });
  if (!v.sucesso) lancarValidacao(v.erro);
  return repository.atualizarAtivo(id, v.dados.ativo);
}

async function excluir(usuarioId, id) {
  await buscarPorId(usuarioId, id);
  const realizados = await repository.contarPlantoesRealizados(id);
  if (realizados === 0) {
    await repository.excluirComPlantoesNaoRealizados(id);
    return { acao: 'EXCLUIDO' };
  }
  await repository.atualizarAtivo(id, false);
  return { acao: 'INATIVADO', motivo: 'POSSUI_PLANTOES_REALIZADOS' };
}

module.exports = {
  listar,
  buscarPorId,
  criar,
  atualizar,
  atualizarAtivo,
  excluir,
};