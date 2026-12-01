const repository = require('./vinculo.repository');
const {
  criarVinculoSchema,
  atualizarVinculoSchema,
  atualizarAtivoSchema,
  validar,
} = require('./vinculo.validation');


// Erros de domínio

function erroDominio(code, message, status = 400, extras = {}) {
  return { code, message, status, ...extras };
}

function lancarValidacao(detalhes) {
  throw erroDominio('VALIDACAO', 'Dados inválidos.', 400, { detalhes });
}

function lancarNaoEncontrado() {
  throw erroDominio(
    'VINCULO_NAO_ENCONTRADO',
    'Vínculo não encontrado.',
    404
  );
}


// Helpers internos (não exportados)


/**
 * Normaliza horas_trabalho / horas_descanso conforme tipo_escala.
 * - X12_36 → 12 / 36 (sobrescreve)
 * - X12_60 → 12 / 60 (sobrescreve)
 * - PERSONALIZADA → mantém o que veio (já validado > 0)
 */
function normalizarHoras(tipoEscala, horasTrabalho, horasDescanso) {
  if (tipoEscala === 'X12_36') {
    return { horas_trabalho: 12, horas_descanso: 36 };
  }
  if (tipoEscala === 'X12_60') {
    return { horas_trabalho: 12, horas_descanso: 60 };
  }
  // PERSONALIZADA
  return {
    horas_trabalho: horasTrabalho,
    horas_descanso: horasDescanso,
  };
}

/**
 * Converte data_ancora de string ISO para Date.
 * Lança VALIDACAO se a string for inválida (defesa extra — o Zod já validou
 * formato, mas Date() é quem confirma que é uma data real).
 */
function converterDataAncora(dataAncora) {
  const d = new Date(dataAncora);
  if (Number.isNaN(d.getTime())) {
    throw erroDominio(
      'VALIDACAO',
      'Dados inválidos.',
      400,
      {
        detalhes: [
          { campo: 'data_ancora', mensagem: 'data_ancora inválida' },
        ],
      }
    );
  }
  return d;
}


// Serviços públicos


async function listar(usuarioId, { apenasAtivos = false } = {}) {
  return repository.listar(usuarioId, { apenasAtivos });
}

async function buscarPorId(usuarioId, id) {
  const vinculo = await repository.buscarPorId(usuarioId, id);
  if (!vinculo) lancarNaoEncontrado();
  return vinculo;
}

async function criar(usuarioId, dados) {
  const v = validar(criarVinculoSchema, dados);
  if (!v.sucesso) lancarValidacao(v.erro);

  const horas = normalizarHoras(
    v.dados.tipo_escala,
    v.dados.horas_trabalho,
    v.dados.horas_descanso
  );

  const data_ancora = converterDataAncora(v.dados.data_ancora);

  return repository.criar({
    usuario_id: usuarioId,
    nome: v.dados.nome,
    tipo_escala: v.dados.tipo_escala,
    horas_trabalho: horas.horas_trabalho,
    horas_descanso: horas.horas_descanso,
    data_ancora,
    hora_inicio: v.dados.hora_inicio,
    valor_plantao: v.dados.valor_plantao,
    ativo: v.dados.ativo,
  });
}

async function atualizar(usuarioId, id, dados) {
  // 1. Garante dono e existência.
  const atual = await buscarPorId(usuarioId, id);

  // 2. Valida payload.
  const v = validar(atualizarVinculoSchema, dados);
  if (!v.sucesso) lancarValidacao(v.erro);

  // 3. Determina tipo_escala efetivo.
  const tipoEfetivo = v.dados.tipo_escala ?? atual.tipo_escala;

  // 4. Normaliza horas conforme tipo efetivo.
  //    Se o tipo mudou, sobrescreve. Se não, recalcula com as horas atuais
  //    (que podem ter vindo no payload ou não).
  const horas = normalizarHoras(
    tipoEfetivo,
    v.dados.horas_trabalho ?? atual.horas_trabalho,
    v.dados.horas_descanso ?? atual.horas_descanso
  );

  // 5. Monta payload final (só campos que vieram + horas normalizadas).
  const payload = { ...v.dados, ...horas };

  if (payload.data_ancora !== undefined) {
    payload.data_ancora = converterDataAncora(payload.data_ancora);
  }

  // 6. Persiste.
  return repository.atualizar(id, payload);
}

async function atualizarAtivo(usuarioId, id, ativo) {
  // 1. Garante dono e existência.
  await buscarPorId(usuarioId, id);

  // 2. Valida payload.
  const v = validar(atualizarAtivoSchema, { ativo });
  if (!v.sucesso) lancarValidacao(v.erro);

  // 3. Persiste.
  return repository.atualizarAtivo(id, v.dados.ativo);
}

/**
 * Exclusão híbrida:
 * - Sem plantões realizados → exclusão real (transação).
 * - Com plantões realizados → soft delete (ativo = false).
 *
 * Retorna { acao: 'EXCLUIDO' | 'INATIVADO', motivo? }.
 */
async function excluir(usuarioId, id) {
  // 1. Garante dono e existência.
  await buscarPorId(usuarioId, id);

  // 2. Conta realizados.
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