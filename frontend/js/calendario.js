/**
 * Calendário mensal — modelo híbrido.
 * Carrega GET /plantoes?mes=YYYY-MM, renderiza grade, oferece ações.
 */


// Estado

let mesAtual = null; // "YYYY-MM"
let dados = null; // resposta do GET
let plantaoSelecionado = null;
let vinculos = [];

// Referências do DOM
let elTitulo, elSeletorMes, elResumo, elGrade, elMensagem;
let elModalDetalhe, elDetalheConteudo, elBotaoFecharDetalhe;
let elModalExtra, elFormExtra, elExtraErro, elExtraVinculo, elBotaoSalvarExtra;

// Helpers de formatação

function formatarHorario(p) {
  return `${p.hora_inicio}–${p.hora_fim}`;
}

function obterDiaNoFuso(iso, fuso) {
  // iso é "YYYY-MM-DD" do backend (já derivado no fuso)
  // Como o backend já entrega no fuso, basta extrair o dia.
  return Number(iso.slice(8, 10));
}

function obterMesAtual() {
  const d = new Date();
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  return `${ano}-${mes}`;
}


// Mensagens

function exibirMensagem(texto, tipo = "sucesso") {
  elMensagem.textContent = texto;
  elMensagem.className = `mensagem-global visivel mensagem-global--${tipo}`;
  setTimeout(() => elMensagem.classList.remove("visivel"), 5000);
}

function tratarErroApi(erro) {
  const mensagens = {
    CONFLITO_HORARIO: "Plantão se sobrepõe a outro. Verifique os horários.",
    OVERRIDE_JA_EXISTE: "Já existe um registro para este plantão.",
    PLANTAO_NAO_CALCULADO: "Este plantão não existe na escala.",
    PLANTAO_NAO_ENCONTRADO: "Plantão não encontrado.",
    VINCULO_NAO_ENCONTRADO: "Vínculo não encontrado.",
    VALIDACAO: "Dados inválidos. Verifique o formulário.",
  };
  return mensagens[erro.code] || erro.message || "Erro inesperado.";
}

// Carregamento

async function carregarVinculos() {
  try {
    const data = await apiFetch("/vinculos?apenasAtivos=true");
    vinculos = data.vinculos || [];
    const options = vinculos
      .map((v) => `<option value="${v.id}">${escapeHtml(v.nome)}</option>`)
      .join("");
    elExtraVinculo.innerHTML = `<option value="">— Avulso (sem vínculo) —</option>${options}`;
  } catch (err) {
    console.error("Erro ao carregar vínculos:", err);
  }
}

async function carregarMes() {
  try {
    const data = await apiFetch(`/plantoes?mes=${mesAtual}`);
    dados = data;
    renderizarTitulo();
    renderizarResumo();
    renderizarGrade();
  } catch (err) {
    exibirMensagem(tratarErroApi(err), "erro");
  }
}

async function carregarResumoFinanceiro() {
  try {
    await carregarResumo(mesAtual);
    renderizarResumo("resumo-financeiro");
  } catch (err) {
    const container = document.getElementById("resumo-financeiro");
    if (container) {
      container.innerHTML = `<p class="resumo-financeiro__vazio">Erro ao carregar resumo financeiro.</p>`;
    }
  }
}

// Renderização

function renderizarTitulo() {
  elTitulo.textContent = formatarMes(mesAtual);
  elSeletorMes.value = mesAtual;
}

function renderizarResumo() {
  if (!dados) return;
  const lista = dados.plantoes || [];
  const total = lista.length;
  const realizados = lista.filter((p) => p.status === "REALIZADO");
  const previstos = lista.filter((p) => p.status === "PREVISTO");

  const soma = (arr) => arr.reduce((acc, p) => acc + (p.valor_centavos || 0), 0);

  elResumo.innerHTML = `
    <span>Total: <strong>${total}</strong> plantões</span>
    <span>Previsto: <strong>${formatarMoeda(soma(previstos))}</strong> (${previstos.length})</span>
    <span>Realizado: <strong>${formatarMoeda(soma(realizados))}</strong> (${realizados.length})</span>
  `;
}

function renderizarGrade() {
  if (!dados) return;
  const [ano, mes] = mesAtual.split("-").map(Number);

  const porDia = window.CalendarioUtils.agruparPlantoesPorDia(dados.plantoes || [], dados.fuso);
  const semanas = window.CalendarioUtils.obterMatrizDoMes(ano, mes);

  // Cabeçalho
  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  let html = diasSemana
    .map((d) => `<div class="calendario-grade__cabecalho">${d}</div>`)
    .join("");

  const hoje = new Date();

  for (const semana of semanas) {
    for (const celula of semana) {
      const { dia, doMes } = celula;
      const classes = ["calendario-celula"];
      if (!doMes) classes.push("calendario-celula--outro-mes");
      if (
        doMes &&
        hoje.getFullYear() === ano &&
        hoje.getMonth() + 1 === mes &&
        hoje.getDate() === dia
      ) {
        classes.push("calendario-celula--hoje");
      }

      let itens = "";
      if (doMes) {
        const chaveDia = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
        const plantoes = porDia.get(chaveDia) || [];
        itens = plantoes.map((p) => criarItemPlantao(p)).join("");
      }

      html += `<div class="${classes.join(" ")}">
        <span class="calendario-celula__dia">${dia}</span>
        ${itens}
      </div>`;
    }
  }

  elGrade.innerHTML = html;

  // Eventos de clique nos itens
  elGrade.querySelectorAll("[data-plantao-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = Number(el.dataset.plantaoIdx);
      abrirDetalhe(dados.plantoes[idx]);
    });
  });
}

function criarItemPlantao(p) {
  // Encontrar o índice global do plantão em dados.plantoes
  const idx = dados.plantoes.indexOf(p);
  const classes = ["calendario-item"];
  if (p.status === "REALIZADO") classes.push("calendario-item--realizado");
  if (p.status === "CANCELADO") classes.push("calendario-item--cancelado");
  if (p.origem === "EXTRA") classes.push("calendario-item--extra");
  if (p.conflito) classes.push("calendario-item--conflito");

  const badgeExtra = p.origem === "EXTRA" ? '<span class="calendario-item__badge">extra</span>' : "";
  const badgeConflito = p.conflito ? ' ⚠' : "";

  return `<button type="button" class="${classes.join(" ")}" data-plantao-idx="${idx}" title="${escapeHtml(p.vinculo_nome)} — ${formatarHorario(p)}">
    ${formatarHorario(p)} ${escapeHtml(p.vinculo_nome)}${badgeExtra}${badgeConflito}
  </button>`;
}

// Detalhe

function abrirDetalhe(p) {
  plantaoSelecionado = p;
  const temId = !!p.id;
  const ehExtra = p.origem === "EXTRA";
  const ehCalculado = p.origem === "CALCULADO";
  const ehOverride = p.origem === "OVERRIDE";

  const botoes = [];

  if (p.status !== "REALIZADO") {
    botoes.push(`<button type="button" class="botao botao--primario" data-acao="realizado">Marcar realizado</button>`);
  }
  if (p.status !== "CANCELADO") {
    botoes.push(`<button type="button" class="botao botao--secundario" data-acao="cancelar">Cancelar</button>`);
  }
  if (!ehCalculado) {
    botoes.push(`<button type="button" class="botao botao--perigo" data-acao="excluir">Excluir</button>`);
  }

  elDetalheConteudo.innerHTML = `
    <div class="detalhe__linha"><strong>Vínculo:</strong> ${escapeHtml(p.vinculo_nome)}</div>
    <div class="detalhe__linha"><strong>Data:</strong> ${formatarDataBR(p.data)}</div>
    <div class="detalhe__linha"><strong>Horário:</strong> ${formatarHorario(p)}</div>
    <div class="detalhe__linha"><strong>Valor:</strong> ${formatarMoeda(p.valor_centavos)}</div>
    <div class="detalhe__linha"><strong>Status:</strong> ${p.status}</div>
    <div class="detalhe__linha"><strong>Origem:</strong> ${p.origem}</div>
    <div class="detalhe__obs">
      <label for="detalhe-obs"><strong>Observações:</strong></label>
      <textarea id="detalhe-obs" rows="2" placeholder="Adicionar observação...">${escapeHtml(p.observacoes || "")}</textarea>
      <button type="button" class="botao botao--secundario" id="botao-salvar-obs" style="margin-top:var(--esp-2);width:auto;">Salvar observação</button>
    </div>
    <div class="modal__acoes" style="margin-top:var(--esp-4);">
      ${botoes.join(" ")}
    </div>
  `;

  elDetalheConteudo.querySelectorAll("[data-acao]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const acao = btn.dataset.acao;
      if (acao === "realizado") marcarRealizado(p);
      else if (acao === "cancelar") cancelarPlantao(p);
      else if (acao === "excluir") excluirPlantao(p);
    });
  });

  elDetalheConteudo
    .querySelector("#botao-salvar-obs")
    .addEventListener("click", () => editarObservacao(p));

  elModalDetalhe.showModal();
}

function fecharDetalhe() {
  elModalDetalhe.close();
  plantaoSelecionado = null;
}

// Ações

async function marcarRealizado(p) {
  try {
    if (p.id) {
      await apiFetch(`/plantoes/${p.id}`, { method: "PUT", body: { status: "REALIZADO" } });
    } else {
      await apiFetch(`/plantoes/override`, {
        method: "POST",
        body: {
          vinculo_id: p.vinculo_id,
          data_hora_inicio: combinarDataHora(p.data, p.hora_inicio),
          status: "REALIZADO",
        },
      });
    }
    fecharDetalhe();
    exibirMensagem("Plantão marcado como realizado.", "sucesso");
    await carregarMes();
  } catch (err) {
    exibirMensagem(tratarErroApi(err), "erro");
  }
}

async function cancelarPlantao(p) {
  if (!confirm(`Cancelar o plantão de ${p.vinculo_nome} em ${formatarDataBR(p.data)}?`)) return;
  try {
    if (p.id) {
      await apiFetch(`/plantoes/${p.id}/cancelar`, { method: "PATCH" });
    } else {
      await apiFetch(`/plantoes/override`, {
        method: "POST",
        body: {
          vinculo_id: p.vinculo_id,
          data_hora_inicio: combinarDataHora(p.data, p.hora_inicio),
          status: "CANCELADO",
        },
      });
    }
    fecharDetalhe();
    exibirMensagem("Plantão cancelado.", "sucesso");
    await carregarMes();
  } catch (err) {
    exibirMensagem(tratarErroApi(err), "erro");
  }
}

async function editarObservacao(p) {
  const texto = elDetalheConteudo.querySelector("#detalhe-obs").value.trim();
  try {
    if (p.id) {
      await apiFetch(`/plantoes/${p.id}`, {
        method: "PUT",
        body: { observacoes: texto || null },
      });
    } else {
      await apiFetch(`/plantoes/override`, {
        method: "POST",
        body: {
          vinculo_id: p.vinculo_id,
          data_hora_inicio: combinarDataHora(p.data, p.hora_inicio),
          observacoes: texto || null,
        },
      });
    }
    fecharDetalhe();
    exibirMensagem("Observação salva.", "sucesso");
    await carregarMes();
  } catch (err) {
    exibirMensagem(tratarErroApi(err), "erro");
  }
}

async function excluirPlantao(p) {
  if (!confirm(`Excluir o plantão de ${p.vinculo_nome} em ${formatarDataBR(p.data)}?`)) return;
  try {
    await apiFetch(`/plantoes/${p.id}`, { method: "DELETE" });
    fecharDetalhe();
    exibirMensagem("Plantão excluído.", "sucesso");
    await carregarMes();
  } catch (err) {
    exibirMensagem(tratarErroApi(err), "erro");
  }
}

function combinarDataHora(data, hora) {
  return `${data}T${hora}:00.000Z`;
}

// Modal de extra

function abrirModalExtra() {
  elFormExtra.reset();
  elExtraErro.classList.remove("visivel");
  elExtraErro.textContent = "";
  document.getElementById("campo-vinculo-avulso").hidden = true;
  elModalExtra.showModal();
  elExtraVinculo.focus();
}

function fecharModalExtra() {
  elModalExtra.close();
}

async function salvarExtra(event) {
  event.preventDefault();
  elExtraErro.classList.remove("visivel");

  const vinculo_id = elExtraVinculo.value || null;
  const vinculo_nome_avulso = document.getElementById("extra-vinculo-nome").value.trim() || null;
  const data = elFormExtra.data.value;
  const hora_inicio = elFormExtra.hora_inicio.value;
  const hora_fim = elFormExtra.hora_fim.value;
  const valorTexto = elFormExtra.valor.value;
  const observacoes = elFormExtra.observacoes.value.trim() || undefined;

  if (!data || !hora_inicio || !hora_fim || !valorTexto) {
    return exibirErroExtra("Preencha todos os campos obrigatórios.");
  }
  if (!vinculo_id && !vinculo_nome_avulso) {
    return exibirErroExtra("Selecione um vínculo ou informe o nome do local avulso.");
  }
  const valor_centavos = converterReaisParaCentavos(valorTexto);
  if (Number.isNaN(valor_centavos) || valor_centavos < 0) {
    return exibirErroExtra("Valor inválido.");
  }

  elBotaoSalvarExtra.disabled = true;
  elBotaoSalvarExtra.textContent = "Salvando...";
  try {
    const body = { data, hora_inicio, hora_fim, valor_centavos, observacoes };
    if (vinculo_id) body.vinculo_id = vinculo_id;
    else body.vinculo_nome_avulso = vinculo_nome_avulso;
    await apiFetch(`/plantoes/extra`, { method: "POST", body });
    fecharModalExtra();
    exibirMensagem("Extra lançado.", "sucesso");
    await carregarMes();
  } catch (err) {
    exibirErroExtra(tratarErroApi(err));
  } finally {
    elBotaoSalvarExtra.disabled = false;
    elBotaoSalvarExtra.textContent = "Salvar";
  }
}

function exibirErroExtra(msg) {
  elExtraErro.textContent = msg;
  elExtraErro.classList.add("visivel");
}

// Navegação

function navegarMes(delta) {
  const [ano, mes] = mesAtual.split("-").map(Number);
  const d = new Date(ano, mes - 1 + delta, 1);
  mesAtual = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  carregarMes();
}

function irParaHoje() {
  mesAtual = obterMesAtual();
  carregarMes();
}

// Inicialização

async function init() {
  const ok = await validarSessao();
  if (!ok) {
    window.location.href = "index.html";
    return;
  }

  elTitulo = document.getElementById("titulo-mes");
  elSeletorMes = document.getElementById("seletor-mes");
  elResumo = document.getElementById("resumo-mes");
  elGrade = document.getElementById("grade-calendario");
  elMensagem = document.getElementById("mensagem-global");
  elModalDetalhe = document.getElementById("modal-detalhe");
  elDetalheConteudo = document.getElementById("detalhe-conteudo");
  elBotaoFecharDetalhe = document.getElementById("botao-fechar-detalhe");
  elModalExtra = document.getElementById("modal-extra");
  elFormExtra = document.getElementById("form-extra");
  elExtraErro = document.getElementById("modal-extra-erro");
  elExtraVinculo = document.getElementById("extra-vinculo");
  elBotaoSalvarExtra = document.getElementById("botao-salvar-extra");

  document.getElementById("botao-mes-anterior").addEventListener("click", () => navegarMes(-1));
  document.getElementById("botao-proximo-mes").addEventListener("click", () => navegarMes(1));
  document.getElementById("botao-hoje").addEventListener("click", irParaHoje);
  document.getElementById("botao-novo-extra").addEventListener("click", abrirModalExtra);
  document.getElementById("botao-cancelar-extra").addEventListener("click", fecharModalExtra);
  document.getElementById("botao-imprimir").addEventListener("click", () => {
    window.open(`calendario-impressao.html?mes=${mesAtual}`, "_blank");
  });
  elBotaoFecharDetalhe.addEventListener("click", fecharDetalhe);
  elFormExtra.addEventListener("submit", salvarExtra);
    elExtraVinculo.addEventListener("change", () => {
    const avulso = !elExtraVinculo.value;
    document.getElementById("campo-vinculo-avulso").hidden = !avulso;
  });
  elSeletorMes.addEventListener("change", (e) => {
    if (e.target.value) {
      mesAtual = e.target.value;
      carregarMes();
    }
  });

  mesAtual = obterMesAtual();
  await Promise.all([carregarVinculos(), carregarMes()]);
}

document.addEventListener("DOMContentLoaded", init);