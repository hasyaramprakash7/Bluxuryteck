// Admin API: everything here requires a valid session (checked in index.js).
import { HttpError, json, readJson } from "./http.js";
import { broadcast } from "./services.js";

export const STATUSES = ["new", "contacted", "qualified", "proposal", "won", "lost"];
export const PRIORITIES = ["low", "normal", "high"];

const PAGE_SIZE = 25;

function leadFilters(url) {
  const where = [];
  const args = [];
  const status = url.searchParams.get("status");
  if (status && STATUSES.includes(status)) {
    where.push("status = ?");
    args.push(status);
  }
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (q) {
    const like = `%${q.replace(/[!%_]/g, (c) => "!" + c)}%`;
    const cols = ["name", "email", "company", "ref", "notes"];
    where.push("(" + cols.map((c) => `${c} LIKE ? ESCAPE '!'`).join(" OR ") + ")");
    args.push(...cols.map(() => like));
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", args };
}

export async function listLeads(url, env) {
  const page = Math.max(1, parseInt(url.searchParams.get("page") || "1", 10) || 1);
  const { sql, args } = leadFilters(url);

  const [rows, total] = await env.DB.batch([
    env.DB.prepare(
      `SELECT l.id, l.ref, l.name, l.email, l.phone, l.company, l.focus, l.timeline, l.budget,
              l.status, l.priority, l.country, l.created_at, l.updated_at,
              (SELECT COUNT(*) FROM lead_attachments a WHERE a.lead_id = l.id) AS attachment_count
       FROM leads l ${sql}
       ORDER BY l.created_at DESC
       LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    ).bind(...args),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM leads ${sql}`).bind(...args),
  ]);

  return json({ leads: rows.results, total: total.results[0].n, page, pageSize: PAGE_SIZE });
}

export async function getLead(id, env) {
  const [lead, attachments, events] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM leads WHERE id = ?").bind(id),
    env.DB.prepare(
      "SELECT id, filename, content_type, size, created_at FROM lead_attachments WHERE lead_id = ? ORDER BY id",
    ).bind(id),
    env.DB.prepare("SELECT id, type, body, created_at FROM lead_events WHERE lead_id = ? ORDER BY created_at DESC, id DESC").bind(id),
  ]);
  if (!lead.results.length) throw new HttpError(404, "Lead not found.");
  return json({ lead: lead.results[0], attachments: attachments.results, events: events.results });
}

export async function updateLead(id, request, env) {
  const body = await readJson(request);
  const current = await env.DB.prepare("SELECT id, ref, status, priority FROM leads WHERE id = ?").bind(id).first();
  if (!current) throw new HttpError(404, "Lead not found.");

  const stmts = [];
  if (body.status !== undefined && body.status !== current.status) {
    if (!STATUSES.includes(body.status)) throw new HttpError(422, "Unknown status.");
    stmts.push(
      env.DB.prepare("UPDATE leads SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").bind(body.status, id),
      env.DB.prepare("INSERT INTO lead_events (lead_id, type, body) VALUES (?, 'status', ?)").bind(
        id,
        `Status changed from ${current.status} to ${body.status}`,
      ),
    );
  }
  if (body.priority !== undefined && body.priority !== current.priority) {
    if (!PRIORITIES.includes(body.priority)) throw new HttpError(422, "Unknown priority.");
    stmts.push(
      env.DB.prepare("UPDATE leads SET priority = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").bind(body.priority, id),
      env.DB.prepare("INSERT INTO lead_events (lead_id, type, body) VALUES (?, 'priority', ?)").bind(
        id,
        `Priority changed from ${current.priority} to ${body.priority}`,
      ),
    );
  }
  if (stmts.length) {
    await env.DB.batch(stmts);
    await broadcast(env, { type: "lead.updated", id, ref: current.ref });
  }
  return getLead(id, env);
}

export async function addNote(id, request, env) {
  const body = await readJson(request);
  const text = String(body.body || "").trim().slice(0, 4000);
  if (!text) throw new HttpError(422, "Note cannot be empty.");
  const lead = await env.DB.prepare("SELECT ref FROM leads WHERE id = ?").bind(id).first();
  if (!lead) throw new HttpError(404, "Lead not found.");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO lead_events (lead_id, type, body) VALUES (?, 'note', ?)").bind(id, text),
    env.DB.prepare("UPDATE leads SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").bind(id),
  ]);
  await broadcast(env, { type: "lead.updated", id, ref: lead.ref });
  return getLead(id, env);
}

export async function deleteLead(id, env) {
  const lead = await env.DB.prepare("SELECT ref FROM leads WHERE id = ?").bind(id).first();
  if (!lead) throw new HttpError(404, "Lead not found.");
  const { results } = await env.DB.prepare("SELECT r2_key FROM lead_attachments WHERE lead_id = ?").bind(id).all();
  if (results.length) await env.FILES.delete(results.map((r) => r.r2_key));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM lead_events WHERE lead_id = ?").bind(id),
    env.DB.prepare("DELETE FROM lead_attachments WHERE lead_id = ?").bind(id),
    env.DB.prepare("DELETE FROM leads WHERE id = ?").bind(id),
  ]);
  await broadcast(env, { type: "lead.deleted", id, ref: lead.ref });
  return json({ ok: true });
}

export async function downloadAttachment(attachmentId, env) {
  const att = await env.DB.prepare("SELECT r2_key, filename, content_type FROM lead_attachments WHERE id = ?")
    .bind(attachmentId)
    .first();
  if (!att) throw new HttpError(404, "File not found.");
  const obj = await env.FILES.get(att.r2_key);
  if (!obj) throw new HttpError(404, "File is missing from storage.");
  return new Response(obj.body, {
    headers: {
      "Content-Type": att.content_type || "application/octet-stream",
      "Content-Length": String(obj.size),
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(att.filename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function stats(env) {
  const [totals, byStatus, byFocus, daily] = await env.DB.batch([
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
              SUM(created_at >= strftime('%Y-%m-%dT00:00:00Z','now')) AS today,
              SUM(created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-7 days')) AS last7,
              SUM(created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-14 days')
                  AND created_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-7 days')) AS prev7,
              SUM(status = 'won') AS won,
              SUM(status = 'lost') AS lost,
              SUM(status = 'new') AS unhandled
       FROM leads`,
    ),
    env.DB.prepare("SELECT status, COUNT(*) AS n FROM leads GROUP BY status"),
    env.DB.prepare(
      "SELECT COALESCE(focus, 'Unspecified') AS focus, COUNT(*) AS n FROM leads GROUP BY 1 ORDER BY n DESC LIMIT 6",
    ),
    env.DB.prepare(
      `SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS n FROM leads
       WHERE created_at >= strftime('%Y-%m-%dT00:00:00Z','now','-29 days')
       GROUP BY day ORDER BY day`,
    ),
  ]);
  const t = totals.results[0];
  return json({
    total: t.total || 0,
    today: t.today || 0,
    last7: t.last7 || 0,
    prev7: t.prev7 || 0,
    unhandled: t.unhandled || 0,
    winRate: t.won + t.lost > 0 ? t.won / (t.won + t.lost) : null,
    byStatus: Object.fromEntries(STATUSES.map((s) => [s, byStatus.results.find((r) => r.status === s)?.n || 0])),
    byFocus: byFocus.results,
    daily: daily.results,
  });
}

function csvCell(v) {
  if (v == null) return "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportCsv(url, env) {
  const { sql, args } = leadFilters(url);
  const { results } = await env.DB.prepare(
    `SELECT ref, created_at, status, priority, name, email, phone, company, focus, timeline, budget, country, notes
     FROM leads ${sql} ORDER BY created_at DESC`,
  )
    .bind(...args)
    .all();
  const cols = ["ref", "created_at", "status", "priority", "name", "email", "phone", "company", "focus", "timeline", "budget", "country", "notes"];
  const lines = [cols.join(","), ...results.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bluxurytech-leads-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
