document.addEventListener("DOMContentLoaded", async () => {
  const elSaudacao = document.getElementById("saudacao");
  const elSubtitulo = document.getElementById("subtitulo");

  // 1. Valida a sessão ao carregar.
  const ok = await validarSessao();
  if (!ok) {
    window.location.href = "index.html";
    return;
  }

  // 2. Preenche a saudação.
  const usuario = getUsuarioAtual();
  elSaudacao.textContent = `Olá, ${usuario?.nome || usuario?.email || "usuário"}!`;
  elSubtitulo.textContent = "Você está autenticado. O painel de plantões virá em breve.";
});