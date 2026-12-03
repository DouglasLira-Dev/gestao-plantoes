/**
 * Tela de vínculos.
 * Suporta X12_36, X12_60 e PERSONALIZADA (por dias da semana ou datas específicas).
 */

let vinculos = [];
let vinculoEmEdicao = null;
let apenasAtivos = true;
let datasEspecificas = []; // acumulador do modo "datas"

let elLista, elMensagemGlobal, elFiltroAtivos;
let elModal, elModalTitulo, elModalErro, elForm;
let elCamposPersonalizada, elTipoEscala;
let elModoDias, elModoDatas, elCheckboxesDias, elInputDataExtra, elBotaoAddData, elListaDatas;
let elBotaoSalvar, elBotaoCancelar, elBotaoNovo;

// Formatação

function formatarMoeda(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatarData(iso) {
  return new Date(iso).toLocaleDateString("pt-BR");
}
function formatarEscala(v) {
  if (v.tipo_escala === "X12_36") return "12x36";
  if (v.tipo_escala === "X12_60") return "12x60";
  if (v.tipo_escala === "PERSONALIZADA") {
    if (v.dias_semana) {
      const nomes = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
      const dias = JSON.parse(v.dias_semana).map((d) => nomes[d]).join(", ");
      return `Personalizada (${dias})`;
    }
    if (v.datas_especificas) {
      const qtd = JSON.parse(v.datas_especificas).length;
      return `Personalizada (${qtd} data${qtd > 1 ? "s" : ""})`;
    }
  }
  return "Personalizada";
}
function dataParaInputDate(iso) {
  return new Date(iso).toISOString().slice(0, 10);
}
function converterReaisParaCentavos(texto) {
  if (typeof texto !== "string") return NaN;
  const limpo = texto.replace(/[R$\s.]/g, "").replace(",", ".");
  const valor = parseFloat(limpo);
  if (Number.isNaN(valor)) return NaN;
  return Math.round(valor * 100);
}
function centavosParaReaisInput(centavos) {
  return (centavos / 100).toFixed(2).replace(".", ",");
}
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// Mensagens

function exibirMensagem(texto, tipo = "sucesso") {
  elMensagemGlobal.textContent = texto;
  elMensagemGlobal.className = `mensagem-global visivel mensagem-global--${tipo}`;
  setTimeout(() => elMensagemGlobal.classList.remove("visivel"), 5000);
}
function exibirErroForm(erro) {
  let texto = erro.message || "Dados inválidos.";
  if (Array.isArray(erro.detalhes) && erro.detalhes.length > 0) {
    texto = erro.detalhes.map((d) => `${d.campo}: ${d.mensagem}`).join(" | ");
  }
  elModalErro.textContent = texto;
  elModalErro.classList.add("visivel");
}
function limparErroForm() {
  elModalErro.textContent = "";
  elModalErro.classList.remove("visivel");
}

// Carregamento e renderização

async function carregarVinculos() {
  try {
    const data = await apiFetch(`/vinculos?apenasAtivos=${apenasAtivos}`, { method: "GET" });
    vinculos = data.vinculos || [];
    renderizarLista();
  } catch (err) {
    exibirMensagem(err.message || "Erro ao carregar vínculos.", "erro");
  }
}
function renderizarLista() {
  elLista.innerHTML = "";
  if (vinculos.length === 0) {
    const vazio = document.createElement("div");
    vazio.className = "estado-vazio";
    vazio.innerHTML = `<p>Nenhum vínculo cadastrado${apenasAtivos ? " ativo" : ""}.</p>
      <button type="button" class="botao botao--primario" id="botao-primeiro-vinculo">Criar primeiro vínculo</button>`;
    elLista.appendChild(vazio);
    document.getElementById("botao-primeiro-vinculo").addEventListener("click", abrirModalCriacao);
    return;
  }
  vinculos.forEach((v) => elLista.appendChild(criarCard(v)));
}
function criarCard(v) {
  const card = document.createElement("article");
  card.className = "card-vinculo" + (v.ativo ? "" : " card-vinculo--inativo");
  card.innerHTML = `
    <div class="card-vinculo__topo">
      <span class="card-vinculo__nome">${escapeHtml(v.nome)}</span>
      <span class="badge ${v.ativo ? "badge--ativo" : "badge--inativo"}">${v.ativo ? "Ativo" : "Inativo"}</span>
    </div>
    <div class="card-vinculo__info">
      <span><strong>Escala:</strong> ${escapeHtml(formatarEscala(v))}</span>
      <span><strong>Horário:</strong> ${escapeHtml(v.hora_inicio)}–${escapeHtml(v.hora_fim || "?")}</span>
      <span><strong>Âncora:</strong> ${formatarData(v.data_ancora)}</span>
      <span><strong>Valor:</strong> ${formatarMoeda(v.valor_plantao)}</span>
    </div>
    <div class="card-vinculo__acoes">
      <button type="button" class="botao botao--secundario" data-acao="editar">Editar</button>
      <button type="button" class="botao botao--secundario" data-acao="alternar">${v.ativo ? "Desativar" : "Ativar"}</button>
      <button type="button" class="botao botao--perigo" data-acao="excluir">Excluir</button>
    </div>
  `;
  card.querySelector('[data-acao="editar"]').addEventListener("click", () => abrirModalEdicao(v));
  card.querySelector('[data-acao="alternar"]').addEventListener("click", () => alternarAtivo(v));
  card.querySelector('[data-acao="excluir"]').addEventListener("click", () => excluirVinculo(v));
  return card;
}

// Modal

function abrirModalCriacao() {
  vinculoEmEdicao = null;
  datasEspecificas = [];
  elModalTitulo.textContent = "Novo vínculo";
  elForm.reset();
  elAtivoCheckbox().checked = true;
  atualizarCamposPersonalizada();
  atualizarModoPersonalizada();
  renderizarListaDatas();
  limparErroForm();
  elModal.showModal();
  document.getElementById("nome").focus();
}
function abrirModalEdicao(v) {
  vinculoEmEdicao = v;
  datasEspecificas = v.datas_especificas ? JSON.parse(v.datas_especificas) : [];
  elModalTitulo.textContent = "Editar vínculo";
  elForm.nome.value = v.nome;
  elForm.tipo_escala.value = v.tipo_escala;
  elForm.hora_inicio.value = v.hora_inicio;
  elForm.hora_fim.value = v.hora_fim || "";
  elForm.data_ancora.value = dataParaInputDate(v.data_ancora);
  elForm.valor_plantao.value = centavosParaReaisInput(v.valor_plantao);
  elForm.ativo.checked = !!v.ativo;

  if (v.tipo_escala === "PERSONALIZADA") {
    if (v.dias_semana) {
      const dias = JSON.parse(v.dias_semana);
      elForm.querySelector('input[name="modo_personalizada"][value="dias"]').checked = true;
      elCheckboxesDias.querySelectorAll("input[type=checkbox]").forEach((cb) => {
        cb.checked = dias.includes(Number(cb.value));
      });
    } else if (v.datas_especificas) {
      elForm.querySelector('input[name="modo_personalizada"][value="datas"]').checked = true;
    }
  }

  atualizarCamposPersonalizada();
  atualizarModoPersonalizada();
  renderizarListaDatas();
  limparErroForm();
  elModal.showModal();
  document.getElementById("nome").focus();
}
function fecharModal() {
  elModal.close();
  vinculoEmEdicao = null;
}

function atualizarCamposPersonalizada() {
  const personalizada = elForm.tipo_escala.value === "PERSONALIZADA";
  elCamposPersonalizada.hidden = !personalizada;
}
function atualizarModoPersonalizada() {
  const modo = elForm.querySelector('input[name="modo_personalizada"]:checked').value;
  elModoDias.hidden = modo !== "dias";
  elModoDatas.hidden = modo !== "datas";
}
function renderizarListaDatas() {
  elListaDatas.innerHTML = datasEspecificas
    .sort()
    .map((d) => `<li style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.25rem;">
      <span>${d}</span>
      <button type="button" class="botao botao--perigo" style="width:auto; padding:0.125rem 0.5rem; font-size:0.75rem;" data-data="${d}">Remover</button>
    </li>`)
    .join("");
  elListaDatas.querySelectorAll("button[data-data]").forEach((btn) => {
    btn.addEventListener("click", () => {
      datasEspecificas = datasEspecificas.filter((d) => d !== btn.dataset.data);
      renderizarListaDatas();
    });
  });
}

function elAtivoCheckbox() {
  return document.getElementById("ativo");
}

// Submit

async function aoSubmeterForm(event) {
  event.preventDefault();
  limparErroForm();

  const nome = elForm.nome.value.trim();
  const tipo_escala = elForm.tipo_escala.value;
  const hora_inicio = elForm.hora_inicio.value;
  const hora_fim = elForm.hora_fim.value;
  const dataStr = elForm.data_ancora.value;
  const valorTexto = elForm.valor_plantao.value;
  const ativo = elForm.ativo.checked;

  if (!nome) return exibirErroForm({ message: "Nome é obrigatório." });
  if (!hora_inicio || !hora_fim) return exibirErroForm({ message: "Horário de início e fim são obrigatórios." });
  if (!dataStr) return exibirErroForm({ message: "Data âncora é obrigatória." });

  const valor_plantao = converterReaisParaCentavos(valorTexto);
  if (Number.isNaN(valor_plantao) || valor_plantao < 0) return exibirErroForm({ message: "Valor por plantão inválido." });

  // Combinar data + hora_inicio no fuso de SP
  const data_ancora = new Date(`${dataStr}T${hora_inicio}:00-03:00`).toISOString();

  const payload = {
    nome,
    tipo_escala,
    hora_inicio,
    hora_fim,
    data_ancora,
    valor_plantao,
    ativo,
  };

  if (tipo_escala === "PERSONALIZADA") {
    const modo = elForm.querySelector('input[name="modo_personalizada"]:checked').value;
    if (modo === "dias") {
      const dias = Array.from(elCheckboxesDias.querySelectorAll("input[type=checkbox]:checked"))
        .map((cb) => Number(cb.value));
      if (dias.length === 0) return exibirErroForm({ message: "Selecione pelo menos um dia da semana." });
      payload.dias_semana = dias;
    } else {
      if (datasEspecificas.length === 0) return exibirErroForm({ message: "Adicione pelo menos uma data." });
      payload.datas_especificas = [...datasEspecificas].sort();
    }
  }

  elBotaoSalvar.disabled = true;
  elBotaoSalvar.textContent = vinculoEmEdicao ? "Salvando..." : "Criando...";

  try {
    if (vinculoEmEdicao) {
      await apiFetch(`/vinculos/${vinculoEmEdicao.id}`, { method: "PUT", body: payload });
      exibirMensagem("Vínculo atualizado.", "sucesso");
    } else {
      await apiFetch(`/vinculos`, { method: "POST", body: payload });
      exibirMensagem("Vínculo criado.", "sucesso");
    }
    fecharModal();
    await carregarVinculos();
  } catch (err) {
    if (err.code === "VALIDACAO" || err.detalhes) exibirErroForm(err);
    else exibirErroForm({ message: err.message || "Erro ao salvar vínculo." });
  } finally {
    elBotaoSalvar.disabled = false;
    elBotaoSalvar.textContent = "Salvar";
  }
}

// Ativar/desativar + excluir

async function alternarAtivo(v) {
  const acao = v.ativo ? "desativar" : "ativar";
  if (!confirm(`Deseja ${acao} o vínculo "${v.nome}"?`)) return;
  try {
    await apiFetch(`/vinculos/${v.id}/ativo`, { method: "PATCH", body: { ativo: !v.ativo } });
    exibirMensagem(`Vínculo ${v.ativo ? "desativado" : "ativado"}.`, "sucesso");
    await carregarVinculos();
  } catch (err) {
    exibirMensagem(err.message || "Erro ao alterar status.", "erro");
  }
}
async function excluirVinculo(v) {
  const msg = `Tem certeza que deseja excluir "${v.nome}"?\n\nSe houver plantões realizados, o vínculo será apenas inativado.`;
  if (!confirm(msg)) return;
  try {
    const res = await apiFetch(`/vinculos/${v.id}`, { method: "DELETE" });
    if (res.acao === "INATIVADO") exibirMensagem("Vínculo inativado pois possui plantões realizados.", "aviso");
    else exibirMensagem("Vínculo excluído.", "sucesso");
    await carregarVinculos();
  } catch (err) {
    exibirMensagem(err.message || "Erro ao excluir vínculo.", "erro");
  }
}

// Init

async function init() {
  const ok = await validarSessao();
  if (!ok) { window.location.href = "index.html"; return; }

  elLista = document.getElementById("lista-vinculos");
  elMensagemGlobal = document.getElementById("mensagem-global");
  elFiltroAtivos = document.getElementById("filtro-ativos");
  elModal = document.getElementById("modal-vinculo");
  elModalTitulo = document.getElementById("modal-titulo");
  elModalErro = document.getElementById("modal-erro");
  elForm = document.getElementById("form-vinculo");
  elCamposPersonalizada = document.getElementById("campos-personalizada");
  elTipoEscala = document.getElementById("tipo_escala");
  elModoDias = document.getElementById("modo-dias");
  elModoDatas = document.getElementById("modo-datas");
  elCheckboxesDias = document.getElementById("checkboxes-dias");
  elInputDataExtra = document.getElementById("input-data-extra");
  elBotaoAddData = document.getElementById("botao-add-data");
  elListaDatas = document.getElementById("lista-datas");
  elBotaoSalvar = document.getElementById("botao-salvar");
  elBotaoCancelar = document.getElementById("botao-cancelar");
  elBotaoNovo = document.getElementById("botao-novo");

  elBotaoNovo.addEventListener("click", abrirModalCriacao);
  elBotaoCancelar.addEventListener("click", fecharModal);
  elForm.addEventListener("submit", aoSubmeterForm);
  elTipoEscala.addEventListener("change", atualizarCamposPersonalizada);
  elForm.querySelectorAll('input[name="modo_personalizada"]').forEach((r) =>
    r.addEventListener("change", atualizarModoPersonalizada)
  );
  elBotaoAddData.addEventListener("click", () => {
    const d = elInputDataExtra.value;
    if (!d) return;
    if (!datasEspecificas.includes(d)) {
      datasEspecificas.push(d);
      renderizarListaDatas();
    }
    elInputDataExtra.value = "";
  });
  elFiltroAtivos.addEventListener("change", () => {
    apenasAtivos = elFiltroAtivos.checked;
    carregarVinculos();
  });

  await carregarVinculos();
}

document.addEventListener("DOMContentLoaded", init);