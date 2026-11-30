/**
 * Estado de autenticação do cliente.
 * O access token fica APENAS em memória (nunca em localStorage) — mitiga XSS.
 * O refresh token fica em cookie HttpOnly, inacessível ao JS.
 */

let accessToken = null;
let usuarioAtual = null;

function setAccessToken(token) {
  accessToken = token;
}

function getAccessToken() {
  return accessToken;
}

function clearAccessToken() {
  accessToken = null;
}

function getUsuarioAtual() {
  return usuarioAtual;
}

function setUsuarioAtual(usuario) {
  usuarioAtual = usuario;
}

function isAutenticado() {
  return !!accessToken;
}

/**
 * Login. Em caso de sucesso, guarda access_token + usuário em memória.
 * Lança erro { status, code, message } em caso de falha.
 */
async function login(email, senha) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: { email, senha },
  });
  setAccessToken(data.access_token);
  setUsuarioAtual(data.usuario);
  return data.usuario;
}

/**
 * Registro. NÃO faz login automático (decisão do planejamento):
 * após registrar, o usuário é redirecionado ao login.
 */
async function registrar({ nome, email, senha }) {
  const data = await apiFetch("/auth/registro", {
    method: "POST",
    body: { nome, email, senha },
  });
  return data.usuario;
}

/**
 * Logout. Revoga o refresh token no servidor e limpa o estado local.
 * Tolerante a falha de rede: mesmo se o servidor não responder,
 * limpamos o estado local (o cookie será limpo pela resposta do servidor,
 * se chegar; se não, o refresh falhará na próxima tentativa).
 */
async function logout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } finally {
    clearAccessToken();
    setUsuarioAtual(null);
  }
}

/**
 * Valida a sessão atual: tenta /auth/me.
 * Se funcionar, atualiza usuarioAtual e retorna true.
 * Se não, retorna false (apiFetch já limpou o token e/ou redirecionou).
 */
async function validarSessao() {
  try {
    const data = await apiFetch("/auth/me");
    setUsuarioAtual(data.usuario);
    return true;
  } catch (err) {
    return false;
  }
}