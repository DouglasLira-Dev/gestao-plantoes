/**
 * Página de impressão do calendário.
 * Lê ?mes=YYYY-MM, valida sessão, carrega plantões + resumo financeiro,
 * renderiza grade + resumo + legenda, e configura os botões.
 */

let mesAtual = null;
let dadosPlantoes = null;
let dadosResumo = null;
let usuario = null;

// Referências do DOM
let elMesTitulo, elUsuarioInfo, elGeradoEm, elResumo, elGrade, elLegenda, elRodapeData;

function obterMesDaURL() {
  const params = new URLSearchParams(window.location.search);
  const mes = params.get("mes");
  if (mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return mes;
  // fallback: mês atual
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

async function carregarDados(mes) {
  const [plantoesRes, resumoRes] = await Promise.all([
    apiFetch(`/plantoes?mes=${mes}`),
    apiFetch(`/financeiro?mes=${mes}`),
  ]);
  dadosPlantoes = plantoesRes;
  dadosResumo = resumoRes.resumo;
}

function renderizarCabecalho() {
  elMesTitulo.textContent = window.CalendarioUtils.formatarMes(mesAtual);
  const nome = usuario?.nome || usuario?.email || "Usuário";
  elUsuarioInfo.textContent = `Usuário: ${nome}`;
  const agora = new Date();
  elGeradoEm.textContent = `Gerado em ${agora.toLocaleString("pt-BR")}`;
  elRodapeData.textContent = agora.toLocaleString("pt-BR");
}

function renderizarResumo() {
  if (!dadosResumo) return;
  const { total } = dadosResumo;
  elResumo.innerHTML = `
    <div class="resumo-item"><strong>Plantões:</strong> ${total.plantoes}</div>
    <div class="resumo-item"><strong>Previsto:</strong> ${formatarMoeda(total.previsto_centavos)}</div>
    <div class="resumo-item"><strong>Realizado:</strong> ${formatarMoeda(total.realizado_centavos)}</div>
    <div class="resumo-item"><strong>Cancelados:</strong> ${total.cancelados}</div>
    <div class="resumo-item"><strong>Extras:</strong> ${total.extras}</div>
  `;
}

function formatarPlantaoImpressao(p) {
  const horario = window.CalendarioUtils.formatarHorario(p);
  const nome = p.vinculo_nome || "Avulso";
  const status = {
    PREVISTO: "Previsto",
    REALIZADO: "Realizado",
    CANCELADO: "Cancelado",
  }[p.status] || p.status;
  const origem = p.origem === "EXTRA" ? " (extra)" : "";
  const conflito = p.conflito ? " ⚠" : "";
  const texto = `${horario} — ${nome}${origem} (${status})${conflito}`;
  if (p.status === "CANCELADO") return `<s>${escapeHtml(texto)}</s>`;
  return escapeHtml(texto);
}

function renderizarGrade() {
  if (!dadosPlantoes) return;
  const [ano, mes] = mesAtual.split("-").map(Number);

  const porDia = window.CalendarioUtils.agruparPlantoesPorDia(dadosPlantoes.plantoes || [], dadosPlantoes.fuso);
  const semanas = window.CalendarioUtils.obterMatrizDoMes(ano, mes);

  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

  let html = `<table>
    <thead>
      <tr>${diasSemana.map((d) => `<th>${d}</th>`).join("")}</tr>
    </thead>
    <tbody>`;

  for (const semana of semanas) {
    html += "<tr>";
    for (const celula of semana) {
      const { dia, doMes } = celula;
      const classes = ["dia-celula"];
      if (!doMes) classes.push("dia-celula--outro-mes");

      let itens = "";
      if (doMes) {
        const chaveDia = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
        const plantoes = porDia.get(chaveDia) || [];
        itens = plantoes
          .map((p) => `<div class="plantao-item${p.conflito ? " plantao-conflito" : ""}">${formatarPlantaoImpressao(p)}</div>`)
          .join("");
      }

      html += `<td class="${classes.join(" ")}">
        <div class="dia-numero">${dia}</div>
        ${itens}
      </td>`;
    }
    html += "</tr>";
  }

  html += "</tbody></table>";
  elGrade.innerHTML = html;
}

function renderizarLegenda() {
  elLegenda.innerHTML = `
    <span><strong>Legenda:</strong></span>
    <span>(Previsto)</span>
    <span>(Realizado)</span>
    <span>(Cancelado — riscado)</span>
    <span>(extra)</span>
    <span>⚠ conflito</span>
  `;
}

function configurarBotoes() {
  document.getElementById("btn-imprimir").addEventListener("click", imprimirEmPaisagem);
  document.getElementById("btn-fechar").addEventListener("click", () => window.close());
}

/**
 * Imprime em paisagem (A4 landscape) via iframe.
 * O navegador respeita @page dentro de iframes, então a impressão
 * sai em paisagem SEM depender do usuário mudar no diálogo.
 */
function imprimirEmPaisagem() {
  // 1. Cria o iframe
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  // 2. Copia o conteúdo (sem a barra de ações)
  const conteudo = document.body.cloneNode(true);

  // Remove .no-print do conteúdo copiado
  conteudo.querySelectorAll(".no-print").forEach((el) => el.remove());

  // 3. Injeta o CSS + @page no iframe
  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <style>
          @page { size: A4 landscape; margin: 0.5cm; }
          ${obterCssImpressao()}
        </style>
      </head>
      <body class="pagina-impressao">
        ${conteudo.innerHTML}
      </body>
    </html>
  `);
  doc.close();

  // 4. Espera o iframe renderizar e imprime
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    // Remove o iframe após 1s
    setTimeout(() => document.body.removeChild(iframe), 1000);
  }, 300);
}

/**
 * Retorna o CSS de impressão (do <link rel="stylesheet" href="css/impressao.css">)
 * como texto, para injetar no iframe.
 */
function obterCssImpressao() {
  // Tenta pegar o CSS via fetch (síncrono não dá, mas o arquivo já está em cache)
  // Alternativa: hardcode do CSS crítico
  return `
    body.pagina-impressao { background: #fff; color: #000; font-family: system-ui, sans-serif; padding: 0; margin: 0; }
    .cabecalho-impressao { border-bottom: 1.5pt solid #000; padding-bottom: 0.4rem; margin-bottom: 0.6rem; }
    .cabecalho-impressao h1 { font-size: 13pt; margin-bottom: 0.15rem; }
    .cabecalho-impressao p { font-size: 8pt; margin: 0.05rem 0; }
    .resumo-impressao { padding: 0.3rem 0.5rem; margin-bottom: 0.6rem; font-size: 8pt; display: flex; flex-wrap: wrap; gap: 1rem; border: 1px solid #000; }
    .resumo-item strong { font-weight: 600; }
    .grade-impressao table { width: 100%; table-layout: fixed; border-collapse: collapse; }
    .grade-impressao th, .grade-impressao td { width: 14.28%; }
    .grade-impressao th { background: #fff; border: 0.75pt solid #000; font-size: 8pt; padding: 0.2rem; }
    .grade-impressao td.dia-celula { border: 0.75pt solid #000; height: auto; min-height: 4.5rem; padding: 0.2rem; font-size: 7pt; vertical-align: top; }
    .dia-celula--outro-mes { background: #fff; color: #bbb; }
    .dia-numero { font-size: 8pt; font-weight: 700; margin-bottom: 0.15rem; }
    .plantao-item { font-size: 7pt; line-height: 1.15; margin-bottom: 0.1rem; word-break: break-word; }
    .plantao-item.plantao-conflito { border-left: 1pt solid #000; padding-left: 0.15rem; }
    .legenda-impressao { margin-top: 0.6rem; padding-top: 0.3rem; border-top: 0.75pt solid #000; font-size: 7pt; display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .rodape-impressao { margin-top: 1rem; padding-top: 0.3rem; border-top: 0.75pt solid #000; font-size: 7pt; color: #000; text-align: center; }
    .grade-impressao tr { page-break-inside: avoid; }
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function init() {
  // Referências
  elMesTitulo = document.getElementById("mes-titulo");
  elUsuarioInfo = document.getElementById("usuario-info");
  elGeradoEm = document.getElementById("gerado-em");
  elResumo = document.getElementById("resumo-financeiro");
  elGrade = document.getElementById("grade-calendario");
  elLegenda = document.getElementById("legenda");
  elRodapeData = document.getElementById("rodape-data");

  // Mês
  mesAtual = obterMesDaURL();

  // Sessão
  const ok = await validarSessao();
  if (!ok) {
    window.location.href = "index.html";
    return;
  }
  usuario = getUsuarioAtual();

  // Dados
  try {
    await carregarDados(mesAtual);
  } catch (err) {
    elGrade.innerHTML = `<p style="color:#c00;">Erro ao carregar dados: ${escapeHtml(err.message || "desconhecido")}</p>`;
    configurarBotoes();
    return;
  }

  // Render
  renderizarCabecalho();
  renderizarResumo();
  renderizarGrade();
  renderizarLegenda();
  configurarBotoes();
}

document.addEventListener("DOMContentLoaded", init);