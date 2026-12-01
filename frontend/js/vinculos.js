/**
 * Tela de vínculos.
 * Carrega lista, cria/edita via modal, ativa/desativa, exclui (híbrido).
 * Toda comunicação com o backend via apiFetch (refresh automático já embutido).
 */

// ---------- Estado local ----------
let vinculos = [];
let vinculoEmEdicao = null; // null = criação; objeto = edição
let apenasAtivos = true;

// ---------- Referências do DOM (preenchidas em init) ----------
let elLista, elMensagemGlobal, elFiltroAtivos;
let elModal, elModalTitulo, elModalErro, elForm;
let elCamposPersonalizada, elTipoEscala;
let elBotaoSalvar, elBotaoCancelar, elBotaoNovo;


// Formatação

function formatarMoeda(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarData(iso) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function formatarEscala(v) {
  if (v.tipo_escala === "X12_36") return "12x36";
  if (v.tipo_escala === "X12_60") return "12x60";
  return `Personalizada (${v.horas_trabalho}h/${v.horas_descanso}h)`;
}

function dataParaInputDate(iso) {
  return new Date(iso).toISOString().slice(0, 10);
}

function inputDateParaISO(dateStr) {
  return new Date(dateStr + "T00:00:00.000Z").toISOString();
}

function converterReaisParaCentavos(texto) {
  if (typeof texto !== "string") return NaN;
  const limpo = texto
    .replace(/[R$\s.]/g, "")
    .replace(",", ".");
  const valor = parseFloat(limpo);
  if (Number.isNaN(valor)) return NaN;
  return Math.round(valor * 100);
}

function centavosParaReaisInput(centavos) {
  return (centavos / 100).toFixed(2).replace(".", ",");
}


// Mensagens

function exibirMensagem(texto, tipo = "sucesso") {
  elMensagemGlobal.textContent = texto;
  elMensagemGlobal.className = `mensagem-global visivel mensagem-global--${tipo}`;
  setTimeout(() => {
    elMensagemGlobal.classList.remove("visivel");
  }, 5000);
}

function exibirErroForm(erro) {
  let texto = erro.message || "Dados inválidos.";
  if (Array.isArray(erro.detalhes) && erro.detalhes.length > 0) {
    texto = erro.detalhes
      .map((d) => `${d.campo}: ${d.mensagem}`)
      .join(" | ");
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
    const data = await apiFetch(
      `/vinculos?apenasAtivos=${apenasAtivos}`,
      { method: "GET" }
    );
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
    vazio.innerHTML = `
      <p>Nenhum vínculo cadastrado${apenasAtivos ? " ativo" : ""}.</p>
      <button type="button" class="botao botao--primario" id="botao-primeiro-vinculo">
        Criar primeiro vínculo
      </button>
    `;
    elLista.appendChild(vazio);
    document
      .getElementById("botao-primeiro-vinculo")
      .addEventListener("click", abrirModalCriacao);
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
      <span class="badge ${v.ativo ? "badge--ativo" : "badge--inativo"}">
        ${v.ativo ? "Ativo" : "Inativo"}
      </span>
    </div>
    <div class="card-vinculo__info">
      <span><strong>Escala:</strong> ${escapeHtml(formatarEscala(v))}</span>
      <span><strong>Início:</strong> ${formatarData(v.data_ancora)} às ${escapeHtml(v.hora_inicio)}</span>
      <span><strong>Valor:</strong> ${formatarMoeda(v.valor_plantao)}</span>
    </div>
    <div class="card-vinculo__acoes">
      <button type="button" class="botao botao--secundario" data-acao="editar">Editar</button>
      <button type="button" class="botao botao--secundario" data-acao="alternar">
        ${v.ativo ? "Desativar" : "Ativar"}
      </button>
      <button type="button" class="botao botao--perigo" data-acao="excluir">Excluir</button>
    </div>
  `;

  card.querySelector('[data-acao="editar"]').addEventListener("click", () => abrirModalEdicao(v));
  card.querySelector('[data-acao="alternar"]').addEventListener("click", () => alternarAtivo(v));
  card.querySelector('[data-acao="excluir"]').addEventListener("click", () => excluirVinculo(v));

  return card;
}

// Escapa HTML para evitar XSS em valores vindos do usuário (nome, etc.)
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


// Modal

function abrirModalCriacao() {
  vinculoEmEdicao = null;
  elModalTitulo.textContent = "Novo vínculo";
  elForm.reset();
  elAtivoCheckbox().checked = true;
  atualizarCamposPersonalizada();
  limparErroForm();
  elModal.showModal();
  document.getElementById("nome").focus();
}

function abrirModalEdicao(v) {
  vinculoEmEdicao = v;
  elModalTitulo.textContent = "Editar vínculo";
  elForm.nome.value = v.nome;
  elForm.tipo_escala.value = v.tipo_escala;
  elForm.data_ancora.value = dataParaInputDate(v.data_ancora);
  elForm.hora_inicio.value = v.hora_inicio;
  elForm.valor_plantao.value = centavosParaReaisInput(v.valor_plantao);
  elForm.ativo.checked = !!v.ativo;
  if (v.tipo_escala === "PERSONALIZADA") {
    elForm.horas_trabalho.value = v.horas_trabalho;
    elForm.horas_descanso.value = v.horas_descanso;
  } else {
    elForm.horas_trabalho.value = "";
    elForm.horas_descanso.value = "";
  }
  atualizarCamposPersonalizada();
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
  if (!personalizada) {
    // Limpa para não enviar lixo (o backend sobrescreve, mas é boa prática)
    elForm.horas_trabalho.value = "";
    elForm.horas_descanso.value = "";
  }
}

function elAtivoCheckbox() {
  return document.getElementById("ativo");
}


// Submit (criar / editar)

async function aoSubmeterForm(event) {
  event.preventDefault();
  limparErroForm();

  const nome = elForm.nome.value.trim();
  const tipo_escala = elForm.tipo_escala.value;
  const dataStr = elForm.data_ancora.value;
  const hora_inicio = elForm.hora_inicio.value;
  const valorTexto = elForm.valor_plantao.value;
  const ativo = elForm.ativo.checked;

  if (!nome) {
    return exibirErroForm({ message: "Nome é obrigatório." });
  }
  if (!dataStr) {
    return exibirErroForm({ message: "Data âncora é obrigatória." });
  }
  if (!hora_inicio) {
    return exibirErroForm({ message: "Hora de início é obrigatória." });
  }

  const valor_plantao = converterReaisParaCentavos(valorTexto);
  if (Number.isNaN(valor_plantao) || valor_plantao < 0) {
    return exibirErroForm({ message: "Valor por plantão inválido." });
  }

  const payload = {
    nome,
    tipo_escala,
    data_ancora: inputDateParaISO(dataStr),
    hora_inicio,
    valor_plantao,
    ativo,
  };

  if (tipo_escala === "PERSONALIZADA") {
    const ht = Number(elForm.horas_trabalho.value);
    const hd = Number(elForm.horas_descanso.value);
    if (!ht || ht <= 0 || !hd || hd <= 0) {
      return exibirErroForm({ message: "Para escala personalizada, informe horas de trabalho e descanso > 0." });
    }
    payload.horas_trabalho = ht;
    payload.horas_descanso = hd;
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
    if (err.code === "VALIDACAO" || err.detalhes) {
      exibirErroForm(err);
    } else {
      exibirErroForm({ message: err.message || "Erro ao salvar vínculo." });
    }
  } finally {
    elBotaoSalvar.disabled = false;
    elBotaoSalvar.textContent = "Salvar";
  }
}


// Ativar/desativar

async function alternarAtivo(v) {
  const acao = v.ativo ? "desativar" : "ativar";
  if (!confirm(`Deseja ${acao} o vínculo "${v.nome}"?`)) return;
  try {
    await apiFetch(`/vinculos/${v.id}/ativo`, {
      method: "PATCH",
      body: { ativo: !v.ativo },
    });
    exibirMensagem(`Vínculo ${v.ativo ? "desativado" : "ativado"}.`, "sucesso");
    await carregarVinculos();
  } catch (err) {
    exibirMensagem(err.message || "Erro ao alterar status.", "erro");
  }
}


// Excluir (híbrido)

async function excluirVinculo(v) {
  const msg =
    `Tem certeza que deseja excluir "${v.nome}"?\n\n` +
    `Se houver plantões realizados, o vínculo será apenas inativado.`;
  if (!confirm(msg)) return;

  try {
    const res = await apiFetch(`/vinculos/${v.id}`, { method: "DELETE" });
    if (res.acao === "INATIVADO") {
      exibirMensagem(
        "Vínculo inativado pois possui plantões realizados.",
        "aviso"
      );
    } else {
      exibirMensagem("Vínculo excluído.", "sucesso");
    }
    await carregarVinculos();
  } catch (err) {
    exibirMensagem(err.message || "Erro ao excluir vínculo.", "erro");
  }
}


// Inicialização

async function init() {
  // 1. Sessão
  const ok = await validarSessao();
  if (!ok) {
    window.location.href = "index.html";
    return;
  }

  // 2. Referências
  elLista = document.getElementById("lista-vinculos");
  elMensagemGlobal = document.getElementById("mensagem-global");
  elFiltroAtivos = document.getElementById("filtro-ativos");
  elModal = document.getElementById("modal-vinculo");
  elModalTitulo = document.getElementById("modal-titulo");
  elModalErro = document.getElementById("modal-erro");
  elForm = document.getElementById("form-vinculo");
  elCamposPersonalizada = document.getElementById("campos-personalizada");
  elTipoEscala = document.getElementById("tipo_escala");
  elBotaoSalvar = document.getElementById("botao-salvar");
  elBotaoCancelar = document.getElementById("botao-cancelar");
  elBotaoNovo = document.getElementById("botao-novo");

  // 3. Eventos
  elBotaoNovo.addEventListener("click", abrirModalCriacao);
  elBotaoCancelar.addEventListener("click", fecharModal);
  elForm.addEventListener("submit", aoSubmeterForm);
  elTipoEscala.addEventListener("change", atualizarCamposPersonalizada);

  elFiltroAtivos.addEventListener("change", () => {
    apenasAtivos = elFiltroAtivos.checked;
    carregarVinculos();
  });

  // 4. Carga inicial
  await carregarVinculos();
}

document.addEventListener("DOMContentLoaded", init);