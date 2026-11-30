document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("form-registro");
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

    const nome = form.nome.value.trim();
    const email = form.email.value.trim();
    const senha = form.senha.value;
    const confirmacao = form.confirmacao.value;

    if (senha !== confirmacao) {
      mostrarErro("As senhas não conferem.");
      return;
    }

    botao.disabled = true;
    botao.textContent = "Cadastrando...";

    try {
      await registrar({ nome, email, senha });
      // Registro OK: redireciona para o login (sem auto-login, como planejado)
      window.location.href = "index.html";
    } catch (err) {
      mostrarErro(err.message || "Falha ao cadastrar.");
      botao.disabled = false;
      botao.textContent = "Cadastrar";
    }
  });
});