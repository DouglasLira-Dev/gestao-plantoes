/**
 * Service de Plantões (modelo híbrido).
 *
 * Responsabilidades:
 * - listarMes: gerar calculados + mesclar overrides/extras + detectar conflitos.
 * - criarOverride: marcar um plantão calculado (status/observação/valor).
 * - atualizarOverride: editar um override/extra.
 * - criarExtra: lançar plantão fora da escala.
 * - cancelar / excluir: operações sobre override/extra.
 *
 * Schema real (não o planejamento original):
 * - data_hora_inicio / data_hora_fim (DateTime)
 * - tipo: "DIURNO" | "NOTURNO"
 * - origem: "REGULAR" | "EXTRA"
 * - observacoes (plural)
 * - valor_centavos
 * - @@unique([vinculo_id, data_hora_inicio])
 */
const plantaoRepo = require('./plantao.repository');
const vinculoRepo = require('../vinculos/vinculo.repository');
const { calcularPlantoesDoMes } = require('../escalas/escala.calculator');
const { localParaUTC, intervaloDoMes } = require("../../shared/utils/datas");


// Erros de domínio

function erroDominio(code, message, status = 400, extras = {}) {
  return { code, message, status, ...extras };
}

function lancarValidacao(detalhes) {
  throw erroDominio('VALIDACAO', 'Dados inválidos.', 400, { detalhes });
}


// Helpers de data/hora


/** "HH:mm" → minutos desde meia-noite. */
function horaParaMinutos(hhmm) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Date (absoluto) → "HH:mm" no fuso. */
function formatarHora(date, fuso) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return fmt.format(date);
}

/** Date (absoluto) → Date UTC meia-noite do dia no fuso. */
function extrairData(date, fuso) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const partes = fmt.formatToParts(date);
  const obj = {};
  for (const p of partes) {
    if (p.type !== "literal") obj[p.type] = p.value;
  }
  return new Date(Date.UTC(Number(obj.year), Number(obj.month) - 1, Number(obj.day)));
}

/** Converte o retorno do calculator para o formato interno (com timestamps). */
function plantaoCalculadoParaItem(calc, vinculo, fuso) {
  // O calculator retorna `data` e `data_fim` como Date UTC meia-noite + hora_inicio/hora_fim strings.
  // Reconstruímos os timestamps absolutos de início e fim no fuso.
  const [hI, mI] = calc.hora_inicio.split(":").map(Number);
  const [hF, mF] = calc.hora_fim.split(":").map(Number);

  // Data de início no fuso
  const yI = calc.data.getUTCFullYear();
  const moI = calc.data.getUTCMonth() + 1;
  const dI = calc.data.getUTCDate();

  // Data de fim no fuso (pode ser dia seguinte)
  const yF = calc.data_fim.getUTCFullYear();
  const moF = calc.data_fim.getUTCMonth() + 1;
  const dF = calc.data_fim.getUTCDate();

  function localParaUTC(a, mm, d, h, min) {
    const comoUTC = Date.UTC(a, mm - 1, d, h, min, 0, 0);
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: fuso,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23",
    });
    const partes = fmt.formatToParts(new Date(comoUTC));
    const obj = {};
    for (const p of partes) if (p.type !== "literal") obj[p.type] = p.value;
    const local = Date.UTC(
      Number(obj.year), Number(obj.month) - 1, Number(obj.day),
      Number(obj.hour), Number(obj.minute), Number(obj.second), 0
    );
    return new Date(comoUTC - (local - comoUTC));
  }

  const inicio = localParaUTC(yI, moI, dI, hI, mI);
  const fim = localParaUTC(yF, moF, dF, hF, mF);

  return {
    id: null,
    vinculo_id: vinculo.id,
    vinculo_nome: vinculo.nome,
    data_hora_inicio: inicio,
    data_hora_fim: fim,
    data: calc.data,
    hora_inicio: calc.hora_inicio,
    hora_fim: calc.hora_fim,
    data_fim: calc.data_fim,
    valor_centavos: vinculo.valor_plantao,
    tipo: vinculo.hora_inicio < "12:00" ? "DIURNO" : "NOTURNO",
    origem: "CALCULADO",
    status: "PREVISTO",
    observacoes: null,
    conflito: false,
  };
}

/** Converte um Plantao do banco para o formato interno. */
function plantaoBancoParaItem(p, vinculo, fuso) {
  return {
    id: p.id,
    vinculo_id: p.vinculo_id,
    vinculo_nome: vinculo ? vinculo.nome : null,
    data_hora_inicio: p.data_hora_inicio,
    data_hora_fim: p.data_hora_fim,
    data: extrairData(p.data_hora_inicio, fuso),
    hora_inicio: formatarHora(p.data_hora_inicio, fuso),
    hora_fim: formatarHora(p.data_hora_fim, fuso),
    data_fim: extrairData(p.data_hora_fim, fuso),
    valor_centavos: p.valor_centavos,
    tipo: p.tipo,
    origem: p.origem === "EXTRA" ? "EXTRA" : "OVERRIDE",
    status: p.status,
    observacoes: p.observacoes,
    conflito: false,
  };
}

/** Duas Datas representam o mesmo instante (ms)? */
function mesmoInstante(a, b) {
  return a.getTime() === b.getTime();
}

/**
 * Detecta sobreposição entre dois plantões (timestamps absolutos).
 * Encostamento exato (fim == início) NÃO é sobreposição.
 */
function haSobreposicao(a, b) {
  return (
    a.data_hora_inicio.getTime() < b.data_hora_fim.getTime() &&
    b.data_hora_inicio.getTime() < a.data_hora_fim.getTime()
  );
}

/**
 * Valida se o candidato se sobrepõe a algum plantão do mês.
 * Inclui calculados + extras + overrides (exceto CANCELADO e ignorarId).
 * Lança CONFLITO_HORARIO se houver sobreposição.
 *
 * @param {string} usuarioId
 * @param {Object} candidato — { vinculo_id, data_hora_inicio, data_hora_fim }
 * @param {string} mes — "YYYY-MM"
 * @param {string} fuso
 * @param {Object} [opcoes]
 * @param {string} [opcoes.ignorarId] — id a ignorar (edição)
 */
async function validarSobreposicao(usuarioId, candidato, mes, fuso, opcoes = {}) {
  const { ignorarId, ignorarVinculoId, ignorarDataInicioMs } = opcoes;

  const todos = await gerarListaConsolidada(usuarioId, mes, fuso, {
    incluirCancelados: false,
    ignorarId,
  });

  for (const p of todos) {
    // Ignora o próprio candidato:
    // 1. por id (edição de override/extra que já está no banco)
    // 2. por vinculo_id + timestamp (override novo sobre plantão calculado puro)
    if (ignorarId && p.id === ignorarId) continue;
    if (
      ignorarVinculoId &&
      ignorarDataInicioMs !== undefined &&
      p.vinculo_id === ignorarVinculoId &&
      p.data_hora_inicio.getTime() === ignorarDataInicioMs
    ) {
      continue;
    }

    if (haSobreposicao(candidato, p)) {
      throw erroDominio(
        "CONFLITO_HORARIO",
        "Plantão se sobrepõe a outro.",
        409,
        {
          conflito_com: {
            vinculo_id: p.vinculo_id,
            vinculo_nome: p.vinculo_nome,
            data: p.data.toISOString().slice(0, 10),
            hora_inicio: p.hora_inicio,
            hora_fim: p.hora_fim,
          },
        }
      );
    }
  }
}

/**
 * Gera a lista consolidada do mês (calculados + overrides + extras).
 * Usada por listarMes E por validarSobreposicao.
 */
async function gerarListaConsolidada(usuarioId, mes, fuso, { incluirCancelados = true, ignorarId = null } = {}) {
  // 1. Vínculos ativos
  const vinculos = await vinculoRepo.listar(usuarioId, { apenasAtivos: true });
  const vinculosPorId = new Map(vinculos.map((v) => [v.id, v]));

  // 2. Calculados de cada vínculo
  const calculados = [];
  for (const v of vinculos) {
    const itens = calcularPlantoesDoMes({
      data_ancora: v.data_ancora,
      hora_inicio: v.hora_inicio,
      horas_trabalho: v.horas_trabalho,
      horas_descanso: v.horas_descanso,
      mes,
      fuso_horario: fuso,
    });
    for (const c of itens) {
      calculados.push(plantaoCalculadoParaItem(c, v, fuso));
    }
  }

  // 3. Overrides e extras do banco
  const { inicio, fim } = intervaloDoMes(mes, fuso);
  const doBanco = await plantaoRepo.listarPorMes(usuarioId, { inicioMes: inicio, fimMes: fim });
  const overridesPorChave = new Map();
  const extras = [];
  for (const p of doBanco) {
    if (p.origem === "EXTRA") {
      extras.push(plantaoBancoParaItem(p, vinculosPorId.get(p.vinculo_id), fuso));
    } else {
      const chave = `${p.vinculo_id}|${p.data_hora_inicio.getTime()}`;
      overridesPorChave.set(chave, plantaoBancoParaItem(p, vinculosPorId.get(p.vinculo_id), fuso));
    }
  }

  // 4. Mesclar overrides nos calculados
  const mesclados = calculados.map((c) => {
    const chave = `${c.vinculo_id}|${c.data_hora_inicio.getTime()}`;
    const ov = overridesPorChave.get(chave);
    if (ov) {
      return {
        ...ov,
        origem: "OVERRIDE",
        // valor: se o override tem valor (sempre tem, herdado ou congelado), usa
        valor_centavos: ov.valor_centavos,
      };
    }
    return c;
  });

  // 5. Adicionar extras
  const lista = [...mesclados, ...extras];

  // 6. Filtrar cancelados (se pedido)
  let filtrada = lista;
  if (!incluirCancelados) {
    filtrada = filtrada.filter((p) => p.status !== "CANCELADO");
  }

  // 7. Ignorar id específico (edição)
  if (ignorarId) {
    filtrada = filtrada.filter((p) => p.id !== ignorarId);
  }

  // 8. Ordenar por data_hora_inicio
  filtrada.sort((a, b) => a.data_hora_inicio.getTime() - b.data_hora_inicio.getTime());

  return filtrada;
}

// Funções públicas

async function listarMes(usuarioId, mes) {
  if (typeof mes !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) {
    lancarValidacao([{ campo: "mes", mensagem: 'mes deve ser "YYYY-MM"' }]);
  }

  const fuso = "America/Sao_Paulo"; // TODO: ler de ConfiguracaoUsuario quando existir

  const lista = await gerarListaConsolidada(usuarioId, mes, fuso, { incluirCancelados: true });

  // Detectar conflitos (pares sobrepostos)
  const conflitos = [];
  for (let i = 0; i < lista.length; i++) {
    for (let j = i + 1; j < lista.length; j++) {
      if (lista[i].status === "CANCELADO" || lista[j].status === "CANCELADO") continue;
      if (haSobreposicao(lista[i], lista[j])) {
        lista[i].conflito = true;
        lista[j].conflito = true;
        conflitos.push({
          a: { id: lista[i].id, vinculo_id: lista[i].vinculo_id, data: lista[i].data.toISOString().slice(0, 10), hora_inicio: lista[i].hora_inicio, hora_fim: lista[i].hora_fim },
          b: { id: lista[j].id, vinculo_id: lista[j].vinculo_id, data: lista[j].data.toISOString().slice(0, 10), hora_inicio: lista[j].hora_inicio, hora_fim: lista[j].hora_fim },
        });
      }
    }
  }

  return {
    mes,
    fuso,
    plantoes: lista.map(limparItemParaResposta),
    conflitos,
  };
}

/** Remove campos internos (Date de timestamps) da resposta. */
function limparItemParaResposta(p) {
  return {
    id: p.id,
    vinculo_id: p.vinculo_id,
    vinculo_nome: p.vinculo_nome,
    data: p.data.toISOString().slice(0, 10),
    hora_inicio: p.hora_inicio,
    hora_fim: p.hora_fim,
    data_fim: p.data_fim.toISOString().slice(0, 10),
    valor_centavos: p.valor_centavos,
    tipo: p.tipo,
    origem: p.origem,
    status: p.status,
    observacoes: p.observacoes,
    conflito: p.conflito,
  };
}

/**
 * Cria um override (REGULAR) para um plantão calculado existente.
 * Entrada: { vinculo_id, data_hora_inicio (ISO), status?, observacoes?, valor_centavos? }.
 * A data_hora_inicio deve bater EXATAMENTE com a de um plantão calculado.
 */
async function criarOverride(usuarioId, dados) {
  const { vinculo_id, data_hora_inicio, status, observacoes, valor_centavos } = dados;

  if (!vinculo_id || !data_hora_inicio) {
    lancarValidacao([
      { campo: "vinculo_id", mensagem: "obrigatório" },
      { campo: "data_hora_inicio", mensagem: "obrigatório" },
    ]);
  }

  const vinculo = await vinculoRepo.buscarPorId(usuarioId, vinculo_id);
  if (!vinculo) {
    throw erroDominio("VINCULO_NAO_ENCONTRADO", "Vínculo não encontrado.", 404);
  }

  const inicioMs = new Date(data_hora_inicio).getTime();
  if (Number.isNaN(inicioMs)) {
    lancarValidacao([{ campo: "data_hora_inicio", mensagem: "data inválida" }]);
  }

  const dataInicio = new Date(inicioMs);
  const mes = `${dataInicio.getUTCFullYear()}-${String(dataInicio.getUTCMonth() + 1).padStart(2, "0")}`;
  const fuso = "America/Sao_Paulo";

  // 1. Verificar que o plantão calculado existe
  const calculados = calcularPlantoesDoMes({
    data_ancora: vinculo.data_ancora,
    hora_inicio: vinculo.hora_inicio,
    horas_trabalho: vinculo.horas_trabalho,
    horas_descanso: vinculo.horas_descanso,
    mes,
    fuso_horario: fuso,
  });
  const itemCalc = calculados.find((c) => {
    const calcItem = plantaoCalculadoParaItem(c, vinculo, fuso);
    return calcItem.data_hora_inicio.getTime() === inicioMs;
  });
  if (!itemCalc) {
    throw erroDominio(
      "PLANTAO_NAO_CALCULADO",
      "Não existe plantão calculado nesta data/hora para este vínculo.",
      400
    );
  }

  // 2. Verificar duplicidade
  const existente = await plantaoRepo.buscarOverride(usuarioId, vinculo_id, dataInicio);
  if (existente) {
    throw erroDominio("OVERRIDE_JA_EXISTE", "Já existe override para este plantão.", 409);
  }

  // 3. Montar item calculado (com data_hora_inicio/fim)
  const item = plantaoCalculadoParaItem(itemCalc, vinculo, fuso);

  // 4. Validar sobreposição se não for cancelado
  //    Ignora o próprio plantão (que ainda não tem id no banco) pelo par
  //    (vinculo_id, timestamp). Sem isso, o override conflita consigo mesmo.
  const statusFinal = status || "PREVISTO";
  if (statusFinal !== "CANCELADO") {
    await validarSobreposicao(usuarioId, item, mes, fuso, {
      ignorarVinculoId: vinculo_id,
      ignorarDataInicioMs: item.data_hora_inicio.getTime(),
    });
  }

  // 5. Criar
  return plantaoRepo.criar({
    vinculo_id,
    data_hora_inicio: item.data_hora_inicio,
    data_hora_fim: item.data_hora_fim,
    duracao_horas: vinculo.horas_trabalho,
    tipo: item.tipo,
    origem: "REGULAR",
    status: statusFinal,
    valor_centavos: valor_centavos !== undefined ? valor_centavos : vinculo.valor_plantao,
    observacoes: observacoes || null,
  });
}

async function atualizarOverride(usuarioId, id, dados) {
  const atual = await plantaoRepo.buscarPorId(usuarioId, id);
  if (!atual) {
    throw erroDominio("PLANTAO_NAO_ENCONTRADO", "Plantão não encontrado.", 404);
  }

  const { status, observacoes, valor_centavos } = dados;
  const statusFinal = status !== undefined ? status : atual.status;

  // Se não está cancelando, valida sobreposição (ignorando o próprio id)
  if (statusFinal !== "CANCELADO") {
    const fuso = "America/Sao_Paulo";
    const mes = `${atual.data_hora_inicio.getUTCFullYear()}-${String(atual.data_hora_inicio.getUTCMonth() + 1).padStart(2, "0")}`;
    await validarSobreposicao(usuarioId, atual, mes, fuso, { ignorarId: id });
  }

  const dadosAtualizacao = {};
  if (status !== undefined) dadosAtualizacao.status = status;
  if (observacoes !== undefined) dadosAtualizacao.observacoes = observacoes;
  if (valor_centavos !== undefined) dadosAtualizacao.valor_centavos = valor_centavos;

  return plantaoRepo.atualizar(id, dadosAtualizacao);
}

/**
 * Cria um EXTRA. Entrada: { vinculo_id, data (YYYY-MM-DD), hora_inicio (HH:mm), hora_fim (HH:mm), valor_centavos, observacoes? }.
 * O service calcula data_hora_inicio e data_hora_fim absolutos (data_fim = data se hora_fim > hora_inicio; senão data + 1 dia).
 */
async function criarExtra(usuarioId, dados) {
  const { vinculo_id, data, hora_inicio, hora_fim, valor_centavos, observacoes } = dados;

  if (!vinculo_id || !data || !hora_inicio || !hora_fim || valor_centavos === undefined) {
    lancarValidacao([{ campo: "geral", mensagem: "vinculo_id, data, hora_inicio, hora_fim, valor_centavos são obrigatórios" }]);
  }

  const vinculo = await vinculoRepo.buscarPorId(usuarioId, vinculo_id);
  if (!vinculo) {
    throw erroDominio("VINCULO_NAO_ENCONTRADO", "Vínculo não encontrado.", 404);
  }

  // Validar horas
  const minInicio = horaParaMinutos(hora_inicio);
  const minFim = horaParaMinutos(hora_fim);
  if (minInicio === null || minFim === null) {
    lancarValidacao([{ campo: "hora", mensagem: "hora_inicio e hora_fim devem ser HH:mm" }]);
  }

  // Validar data
  const mData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!mData) {
    lancarValidacao([{ campo: "data", mensagem: 'data deve ser "YYYY-MM-DD"' }]);
  }
  const [, aStr, mStr, dStr] = mData;
  const ano = Number(aStr);
  const mes = Number(mStr);
  const dia = Number(dStr);

  const fuso = "America/Sao_Paulo";

  // Converter para timestamps absolutos no fuso
  function localParaUTC(a, mm, d, h, min) {
    const comoUTC = Date.UTC(a, mm - 1, d, h, min, 0, 0);
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: fuso,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hourCycle: "h23",
    });
    const partes = fmt.formatToParts(new Date(comoUTC));
    const obj = {};
    for (const p of partes) if (p.type !== "literal") obj[p.type] = p.value;
    const local = Date.UTC(
      Number(obj.year), Number(obj.month) - 1, Number(obj.day),
      Number(obj.hour), Number(obj.minute), Number(obj.second), 0
    );
    return new Date(comoUTC - (local - comoUTC));
  }

  const inicio = localParaUTC(ano, mes, dia, Math.floor(minInicio / 60), minInicio % 60);
  // Se hora_fim <= hora_inicio, data_fim = data + 1 dia
  const diaFim = minFim <= minInicio ? dia + 1 : dia;
  const fim = localParaUTC(ano, mes, diaFim, Math.floor(minFim / 60), minFim % 60);

  const duracaoHoras = Math.round((fim.getTime() - inicio.getTime()) / (60 * 60 * 1000));

  const item = {
    vinculo_id,
    vinculo_nome: vinculo.nome,
    data_hora_inicio: inicio,
    data_hora_fim: fim,
    valor_centavos,
  };

  await validarSobreposicao(usuarioId, item, `${ano}-${String(mes).padStart(2, "0")}`, fuso);

  return plantaoRepo.criar({
    vinculo_id,
    data_hora_inicio: inicio,
    data_hora_fim: fim,
    duracao_horas: duracaoHoras,
    tipo: minInicio < 12 * 60 ? "DIURNO" : "NOTURNO",
    origem: "EXTRA",
    status: "PREVISTO",
    valor_centavos,
    observacoes: observacoes || null,
  });
}

async function cancelar(usuarioId, id) {
  const atual = await plantaoRepo.buscarPorId(usuarioId, id);
  if (!atual) {
    throw erroDominio("PLANTAO_NAO_ENCONTRADO", "Plantão não encontrado.", 404);
  }
  return plantaoRepo.cancelar(id);
}

async function excluir(usuarioId, id) {
  const atual = await plantaoRepo.buscarPorId(usuarioId, id);
  if (!atual) {
    throw erroDominio("PLANTAO_NAO_ENCONTRADO", "Plantão não encontrado.", 404);
  }
  await plantaoRepo.excluir(id);
  return { acao: "EXCLUIDO" };
}

module.exports = {
  listarMes,
  criarOverride,
  atualizarOverride,
  criarExtra,
  cancelar,
  excluir,
};