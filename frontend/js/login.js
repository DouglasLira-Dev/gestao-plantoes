document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form-login");
  const elErro = document.getElementById("mensagem-erro");
  const botao = form.querySelector("button[type=submit]");

  function mostrarErro(msg) {
    elErro.textContent = msg;
    elErro.classList.add("visivel");
  }

  function limparErro() {
    elErro.textContent = "";
    elErro.classList.remove("visivel");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limparErro();

    const email = form.email.value.trim();
    const senha = form.senha.value;

    if (!email || !senha) {
      mostrarErro("Preencha e-mail e senha.");
      return;
    }

    botao.disabled = true;
    botao.textContent = "Entrando...";

    try {
      await login(email, senha);
      window.location.href = "dashboard.html";
    } catch (err) {
      mostrarErro(err.message || "Falha ao entrar.");
      botao.disabled = false;
      botao.textContent = "Entrar";
    }
  });
});