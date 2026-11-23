// BLuxury Tech — Cloudflare Worker entry.
// Serves /api/*; everything else is the React site from static assets.
import { HttpError, json, errorResponse, assertSameOrigin, clientIp, readJson, match } from "./http.js";
import { passwordMatches, createSessionCookie, clearSessionCookie, isAuthenticated, requireAdmin } from "./auth.js";
import { createLead } from "./leads.js";
import { listLeads, getLead, updateLead, addNote, deleteLead, downloadAttachment, stats, exportCsv } from "./admin.js";
import { rateLimit, connectLive } from "./services.js";

export { LeadHub } from "./durable/LeadHub.js";
export { RateLimiter } from "./durable/RateLimiter.js";

function leadId(params) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(404, "Lead not found.");
  return id;
}

async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method;

  if (method !== "GET" && method !== "HEAD") assertSameOrigin(request);

  // ---- Public ----------------------------------------------------------
  if (path === "/api/health") return json({ ok: true, time: new Date().toISOString() });

  if (path === "/api/leads" && method === "POST") return createLead(request, env, ctx);

  // ---- Admin session ---------------------------------------------------
  if (path === "/api/admin/login" && method === "POST") {
    const limit = await rateLimit(env, `login:${clientIp(request)}`, Number(env.LOGIN_LIMIT_PER_15MIN) || 8, 15 * 60);
    if (!limit.allowed) throw new HttpError(429, "Too many sign-in attempts. Try again in a few minutes.");
    const { password } = await readJson(request);
    if (!(await passwordMatches(env, password))) throw new HttpError(401, "Incorrect password.");
    return json({ ok: true }, { headers: { "Set-Cookie": await createSessionCookie(env, request) } });
  }
  if (path === "/api/admin/logout" && method === "POST") {
    return json({ ok: true }, { headers: { "Set-Cookie": clearSessionCookie() } });
  }
  if (path === "/api/admin/me" && method === "GET") {
    return json({ authenticated: await isAuthenticated(env, request) });
  }

  // ---- Admin (authenticated) ------------------------------------------
  if (path.startsWith("/api/admin/")) {
    await requireAdmin(env, request);

    if (path === "/api/admin/live") {
      const origin = request.headers.get("Origin");
      if (origin && origin !== url.origin) throw new HttpError(403, "Cross-origin WebSocket blocked.");
      return connectLive(env, request);
    }
    if (path === "/api/admin/stats" && method === "GET") return stats(env);
    if (path === "/api/admin/leads" && method === "GET") return listLeads(url, env);
    if (path === "/api/admin/leads.csv" && method === "GET") return exportCsv(url, env);

    let p;
    if ((p = match("/api/admin/leads/:id", path))) {
      const id = leadId(p);
      if (method === "GET") return getLead(id, env);
      if (method === "PATCH") return updateLead(id, request, env);
      if (method === "DELETE") return deleteLead(id, env);
    }
    if ((p = match("/api/admin/leads/:id/notes", path)) && method === "POST") {
      return addNote(leadId(p), request, env);
    }
    if ((p = match("/api/admin/files/:id", path)) && method === "GET") {
      const id = Number(p.id);
      if (!Number.isInteger(id)) throw new HttpError(404, "File not found.");
      return downloadAttachment(id, env);
    }
  }

  throw new HttpError(404, "Not found.");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env, ctx);
      } catch (err) {
        return errorResponse(err);
      }
    }
    // Static assets are served before the Worker runs; this is only reached
    // when no asset matched and SPA fallback is off.
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
  },
};
