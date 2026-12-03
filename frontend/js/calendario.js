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

function formatarMoeda(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function converterReaisParaCentavos(texto) {
  if (typeof texto !== "string") return NaN;
  const limpo = texto.replace(/[R$\s.]/g, "").replace(",", ".");
  const valor = parseFloat(limpo);
  if (Number.isNaN(valor)) return NaN;
  return Math.round(valor * 100);
}

function formatarMes(mes) {
  const [ano, m] = mes.split("-").map(Number);
  const d = new Date(ano, m - 1, 1);
  const nome = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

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

  // Agrupar plantões por dia (usando `data` que já vem no fuso)
  const porDia = new Map();
  for (const p of dados.plantoes || []) {
    const dia = obterDiaNoFuso(p.data, dados.fuso);
    if (!porDia.has(dia)) porDia.set(dia, []);
    porDia.get(dia).push(p);
  }

  // Cabeçalho
  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  let html = diasSemana
    .map((d) => `<div class="calendario-grade__cabecalho">${d}</div>`)
    .join("");

  // Primeiro dia do mês e dia da semana (0 = domingo)
  const primeiro = new Date(ano, mes - 1, 1);
  const diaSemanaInicio = primeiro.getDay(); // 0 = domingo
  const ultimoDia = new Date(ano, mes, 0).getDate();

  // Dias do mês anterior (esmaecidos)
  const mesAnterior = new Date(ano, mes - 1, 0);
  const ultimoDiaAnterior = mesAnterior.getDate();
  for (let i = diaSemanaInicio - 1; i >= 0; i--) {
    const dia = ultimoDiaAnterior - i;
    html += `<div class="calendario-celula calendario-celula--outro-mes">
      <span class="calendario-celula__dia">${dia}</span>
    </div>`;
  }

  // Dias do mês
  const hoje = new Date();
  const ehHoje = (dia) =>
    hoje.getFullYear() === ano &&
    hoje.getMonth() + 1 === mes &&
    hoje.getDate() === dia;

  for (let dia = 1; dia <= ultimoDia; dia++) {
    const plantoes = (porDia.get(dia) || []).sort((a, b) =>
      a.hora_inicio.localeCompare(b.hora_inicio)
    );
    const classes = [
      "calendario-celula",
      ehHoje(dia) ? "calendario-celula--hoje" : "",
    ].filter(Boolean).join(" ");

    const itens = plantoes.map((p) => criarItemPlantao(p)).join("");
    html += `<div class="${classes}">
      <span class="calendario-celula__dia">${dia}</span>
      ${itens}
    </div>`;
  }

  // Dias do próximo mês (esmaecidos)
  const totalCelulas = diaSemanaInicio + ultimoDia;
  const restantes = (7 - (totalCelulas % 7)) % 7;
  for (let i = 1; i <= restantes; i++) {
    html += `<div class="calendario-celula calendario-celula--outro-mes">
      <span class="calendario-celula__dia">${i}</span>
    </div>`;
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

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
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

function formatarDataBR(dataStr) {
  // dataStr = "YYYY-MM-DD"
  const [a, m, d] = dataStr.split("-");
  return `${d}/${m}/${a}`;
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