// Fetch helpers for the admin API. Session is an HttpOnly cookie, so no tokens here.

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  me: () => request("/api/admin/me"),
  login: (password) => request("/api/admin/login", { method: "POST", body: { password } }),
  logout: () => request("/api/admin/logout", { method: "POST" }),
  stats: () => request("/api/admin/stats"),
  leads: (params) => request(`/api/admin/leads?${new URLSearchParams(params)}`),
  lead: (id) => request(`/api/admin/leads/${id}`),
  update: (id, patch) => request(`/api/admin/leads/${id}`, { method: "PATCH", body: patch }),
  addNote: (id, body) => request(`/api/admin/leads/${id}/notes`, { method: "POST", body: { body } }),
  remove: (id) => request(`/api/admin/leads/${id}`, { method: "DELETE" }),
  csvUrl: (params) => `/api/admin/leads.csv?${new URLSearchParams(params)}`,
  fileUrl: (attachmentId) => `/api/admin/files/${attachmentId}`,
};

/**
 * Live feed from the LeadHub Durable Object. Reconnects with backoff.
 * Returns a cleanup function.
 */
export function connectLive({ onEvent, onStatus }) {
  let ws;
  let closed = false;
  let retry = 0;
  let pingTimer;
  let retryTimer;

  const open = () => {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${proto}//${location.host}/api/admin/live`);
    ws.onopen = () => {
      retry = 0;
      onStatus?.("live");
      pingTimer = setInterval(() => ws.readyState === 1 && ws.send("ping"), 30000);
    };
    ws.onmessage = (e) => {
      if (e.data === "pong") return;
      try {
        onEvent?.(JSON.parse(e.data));
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = () => {
      clearInterval(pingTimer);
      if (closed) return;
      onStatus?.("reconnecting");
      retryTimer = setTimeout(open, Math.min(30000, 1000 * 2 ** retry++));
    };
  };

  open();
  return () => {
    closed = true;
    clearInterval(pingTimer);
    clearTimeout(retryTimer);
    ws?.close();
  };
}
