/**
 * Menu de navegação compartilhado.
 * Injeta o HTML em #menu, marca o item ativo e configura o botão "Sair".
 *
 * Ordem de carregamento: config.js → api.js → auth.js → nav.js → <página>.js
 * nav.js depende de auth.logout() e de isAutenticado().
 */

const ITENS_MENU = [
  { label: "Dashboard", href: "dashboard.html" },
  { label: "Vínculos", href: "vinculos.html" },
  { label: "Calendário", href: "calendario.html" },
];

function renderizarMenu() {
  const container = document.getElementById("menu");
  if (!container) return;

  const pathname = window.location.pathname;

  const itensHtml = ITENS_MENU.map((item) => {
    // Comparação robusta: pega o "final" do pathname (ex.: "/vinculos.html")
    const ativo = pathname.endsWith("/" + item.href) || pathname.endsWith(item.href);
    return `<li><a href="${item.href}"${ativo ? ' class="ativo"' : ""}>${item.label}</a></li>`;
  }).join("");

  container.innerHTML = `
    <nav class="menu">
      <ul class="menu__lista">
        ${itensHtml}
        <li class="menu__sair"><button type="button" id="btn-sair" class="botao botao--secundario">Sair</button></li>
      </ul>
    </nav>
  `;

  document.getElementById("btn-sair").addEventListener("click", async () => {
    try {
      await logout();
    } finally {
      window.location.href = "index.html";
    }
  });
}

function initNav() {
  renderizarMenu();
}

// Síncrono no DOMContentLoaded — evita depender de ordem com scripts de página
// (todos os scripts clássicos já estão carregados nesse ponto).
document.addEventListener("DOMContentLoaded", initNav);