export const apiBase = import.meta.env.VITE_API_URL || "";

const getCookie = (name) => {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&")}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
};

const getCsrfCookieName = (path) => {
  if (path.startsWith("/api/admin")) return "mtl_admin_csrf";
  return "mtl_client_csrf";
};

export const apiFetch = async (path, options = {}) => {
  const { timeoutMs = 15000, signal, ...rest } = options;
  const controller = new AbortController();
  let timeoutId;

  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  }

  const method = String(rest.method || "GET").toUpperCase();
  const headers = { ...(rest.headers || {}) };
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrfCookie = getCookie(getCsrfCookieName(path));
    if (csrfCookie && !headers["x-csrf-token"]) {
      headers["x-csrf-token"] = csrfCookie;
    }
  }

  try {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const trimmedApiBase = apiBase.endsWith("/") ? apiBase.slice(0, -1) : apiBase;
    const fullUrl = `${trimmedApiBase}${normalizedPath}`;

    const res = await fetch(fullUrl, {
      ...rest,
      headers,
      credentials: "include",
      signal: controller.signal
    });
    if (!res.ok) {
      let message = "Request failed";
      try {
        const data = await res.json();
        message = data?.error || message;
      } catch (err) {
        // ignore parsing errors
      }
      const error = new Error(message);
      error.status = res.status;
      throw error;
    }
    if (res.status === 204) return null;
    return await res.json();
  } catch (err) {
    if (err?.name === "AbortError") {
      const error = new Error("Request timed out");
      error.status = 408;
      throw error;
    }
    if (err?.name === "TypeError") {
      const error = new Error("Network error");
      error.status = 0;
      throw error;
    }
    throw err;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};
