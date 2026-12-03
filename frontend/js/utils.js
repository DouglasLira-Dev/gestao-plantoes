/**
 * Helpers compartilhados entre as telas.
 * Scripts clássicos compartilham escopo global, então essas funções
 * ficam disponíveis em qualquer página que inclua utils.js.
 */

function formatarMoeda(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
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

function formatarMes(mes) {
  const [ano, m] = mes.split("-").map(Number);
  const d = new Date(ano, m - 1, 1);
  const nome = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

function formatarData(iso) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function formatarDataBR(dataStr) {
  // dataStr = "YYYY-MM-DD"
  const [a, m, d] = dataStr.split("-");
  return `${d}/${m}/${a}`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}