/**
 * Módulo de resumo financeiro.
 * Consome GET /api/financeiro?mes=YYYY-MM e renderiza no container indicado.
 * Reutilizável no calendário (e futuro dashboard).
 *
 * Depende de:
 * - utils.js (formatarMoeda, formatarMes, escapeHtml)
 * - api.js (apiFetch)
 * - auth.js (validarSessao — opcional; cada página já valida)
 */

let resumoAtual = null;

async function carregarResumo(mes) {
  try {
    const data = await apiFetch(`/financeiro?mes=${mes}`);
    resumoAtual = data.resumo;
    return resumoAtual;
  } catch (err) {
    resumoAtual = null;
    throw err;
  }
}

function renderizarResumo(containerId = "resumo-financeiro") {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!resumoAtual) {
    container.innerHTML = "";
    return;
  }

  const { mes, total, por_vinculo } = resumoAtual;

  if (total.plantoes === 0) {
    container.innerHTML = `
      <div class="resumo-financeiro">
        <p class="resumo-financeiro__vazio">Nenhum plantão em ${formatarMes(mes)}.</p>
      </div>
    `;
    return;
  }

  const cards = `
    <div class="resumo-financeiro__cards">
      ${criarCardTotal("Plantões", total.plantoes, "numero")}
      ${criarCardTotal("Previsto", formatarMoeda(total.previsto_centavos), "previsto")}
      ${criarCardTotal("Realizado", formatarMoeda(total.realizado_centavos), "realizado")}
      ${criarCardTotal("Cancelados", total.cancelados, "cancelado")}
      ${criarCardTotal("Extras", total.extras, "extra")}
    </div>
  `;

  const linhas = por_vinculo
    .map((v) => criarLinhaVinculo(v))
    .join("");

  const tabela = `
    <table class="resumo-financeiro__tabela">
      <thead>
        <tr>
          <th>Vínculo</th>
          <th>Plantões</th>
          <th>Previsto</th>
          <th>Realizado</th>
        </tr>
      </thead>
      <tbody>${linhas}</tbody>
    </table>
  `;

  container.innerHTML = `
    <div class="resumo-financeiro">
      <h3 class="resumo-financeiro__titulo">Resumo de ${formatarMes(mes)}</h3>
      ${cards}
      ${tabela}
    </div>
  `;
}

function criarCardTotal(rotulo, valor, classe) {
  return `
    <div class="resumo-card resumo-card--${classe}">
      <span class="resumo-card__rotulo">${escapeHtml(rotulo)}</span>
      <span class="resumo-card__valor">${escapeHtml(String(valor))}</span>
    </div>
  `;
}

function criarLinhaVinculo(v) {
  return `
    <tr>
      <td>${escapeHtml(v.vinculo_nome)}</td>
      <td>${v.plantoes}</td>
      <td>${formatarMoeda(v.previsto_centavos)}</td>
      <td>${formatarMoeda(v.realizado_centavos)}</td>
    </tr>
  `;
}

function limparResumo(containerId = "resumo-financeiro") {
  const container = document.getElementById(containerId);
  if (container) container.innerHTML = "";
  resumoAtual = null;
}