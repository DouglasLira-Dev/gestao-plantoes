/**
 * Cliente HTTP do frontend.
 *
 * Responsabilidades:
 * - Anexar Authorization: Bearer <access> automaticamente
 * - Sempre enviar cookies (credentials: 'include')
 * - Em 401, tentar refresh UMA vez e repetir a requisição
 * - Se o refresh falhar, limpar estado e redirecionar para o login
 * - Normalizar erros no formato { status, code, message }
 */

/**
 * @param {string} path - caminho relativo à API (ex.: "/auth/login")
 * @param {object} options - { method, body, headers, _retry }
 *   _retry: interno, marca que já tentamos refresh nesta chamada
 */
async function apiFetch(path, options = {}) {
  const { method = "GET", body, headers = {}, _retry = false } = options;
  const url = `${API_BASE_URL}${path}`;

  const finalHeaders = { ...headers };
  if (body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const token = typeof getAccessToken === "function" ? getAccessToken() : null;
  if (token) {
    finalHeaders["Authorization"] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  let res;
  try {
    res = await fetch(url, {
      method,
      headers: finalHeaders,
      credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw {
        status: 408,
        code: "TIMEOUT",
        message: "A requisição demorou muito. Tente novamente.",
      };
    }
    throw err;
  }

  // Sucesso
  if (res.ok) {
    if (res.status === 204) return null;
    return res.json();
  }

  // 401 — tenta refresh UMA vez (exceto se já estamos na rota /auth/refresh)
  if (res.status === 401 && !_retry && !path.endsWith("/auth/refresh")) {
    const refreshOk = await refreshAccessToken();
    if (refreshOk) {
      return apiFetch(path, { ...options, _retry: true });
    }
    // Refresh falhou: limpa estado e manda pro login
    clearAccessToken();
    if (typeof setUsuarioAtual === "function") setUsuarioAtual(null);
    if (typeof window !== "undefined" && !window.location.pathname.endsWith("index.html")) {
      window.location.href = "index.html";
    }
    throw { status: 401, code: "SESSAO_EXPIRADA", message: "Sessão expirada." };
  }

  // Outros erros: tenta extrair { error: { code, message } }
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* corpo não é JSON */
  }
  const code = payload?.error?.code || "ERRO_DESCONHECIDO";
  const message = payload?.error?.message || `Erro HTTP ${res.status}`;
  throw { status: res.status, code, message };
}

/**
 * Tenta renovar o access token via cookie de refresh.
 * Retorna true se conseguiu (e já guardou o novo token em memória),
 * false caso contrário.
 */
async function refreshAccessToken() {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data?.access_token) return false;
    setAccessToken(data.access_token);
    return true;
  } catch {
    return false;
  }
}