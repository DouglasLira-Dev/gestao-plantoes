document.addEventListener("DOMContentLoaded", async () => {
  const elSaudacao = document.getElementById("saudacao");
  const elSubtitulo = document.getElementById("subtitulo");
  const botaoSair = document.getElementById("botao-sair");

  // 1. Valida a sessão ao carregar.
  //    Se falhar, o apiFetch já limpou o token; redirecionamos.
  const ok = await validarSessao();
  if (!ok) {
    window.location.href = "index.html";
    return;
  }

  // 2. Preenche a saudação.
  const usuario = getUsuarioAtual();
  elSaudacao.textContent = `Olá, ${usuario?.nome || usuario?.email || "usuário"}!`;
  elSubtitulo.textContent = "Você está autenticado. O painel de plantões virá em breve.";

  // 3. Logout.
  botaoSair.addEventListener("click", async () => {
    botaoSair.disabled = true;
    botaoSair.textContent = "Saindo...";
    try {
      await logout();
    } finally {
      window.location.href = "index.html";
    }
  });
});