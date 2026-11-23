// Small HTTP helpers shared by the API routes.

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function json(data, init = {}) {
  const headers = new Headers(init.headers);
  for (const [k, v] of Object.entries(BASE_HEADERS)) if (!headers.has(k)) headers.set(k, v);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(err) {
  if (err instanceof HttpError) {
    return json({ error: err.message, details: err.details }, { status: err.status });
  }
  console.error("Unhandled error", err?.stack || err);
  return json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
}

export async function readJson(request) {
  const type = request.headers.get("Content-Type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "Expected a JSON body.");
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}

/** Reject cross-site requests to state-changing endpoints. */
export function assertSameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return; // non-browser clients / same-origin navigations
  if (origin !== new URL(request.url).origin) throw new HttpError(403, "Cross-origin request blocked.");
}

export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "127.0.0.1";
}

/** Tiny path matcher: match("/api/leads/:id", "/api/leads/42") -> { id: "42" } */
export function match(pattern, path) {
  const p = pattern.split("/");
  const s = path.split("/");
  if (p.length !== s.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(s[i]);
    else if (p[i] !== s[i]) return null;
  }
  return params;
}
