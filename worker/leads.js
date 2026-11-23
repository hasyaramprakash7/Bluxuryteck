// Public lead intake: POST /api/leads (multipart/form-data)
import { HttpError, json, clientIp } from "./http.js";
import { broadcast, rateLimit } from "./services.js";

const MAX_FILES = 3;
const ALLOWED_EXT = /\.(pdf|docx?|pptx?|xlsx?|csv|txt|md|png|jpe?g|webp|zip)$/i;

const LIMITS = { name: 120, email: 254, phone: 32, company: 160, focus: 80, timeline: 80, budget: 80, notes: 5000 };

function field(form, key) {
  const v = form.get(key);
  if (typeof v !== "string") return "";
  return v.trim().slice(0, LIMITS[key]);
}

function makeRef() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return "BLT-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function safeFilename(name) {
  const cleaned = String(name || "file")
    .replace(/[\\/]/g, "_")
    .replace(/[^\w.\- ()]/g, "")
    .trim()
    .slice(-120);
  return cleaned || "file";
}

export async function createLead(request, env, ctx) {
  const ip = clientIp(request);
  const perHour = Number(env.LEAD_LIMIT_PER_HOUR) || 5; // briefs per IP per hour
  const limit = await rateLimit(env, `lead:${ip}`, perHour, 60 * 60);
  if (!limit.allowed) {
    throw new HttpError(429, `Too many submissions. Please try again in ${Math.ceil(limit.retryAfter / 60)} min.`);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    throw new HttpError(400, "Please submit the form again.");
  }

  // Honeypot: real users never see or fill this field.
  if (field(form, "website")) return json({ ok: true, ref: makeRef() }, { status: 201 });

  const lead = {
    name: field(form, "name"),
    email: field(form, "email").toLowerCase(),
    phone: field(form, "phone"),
    company: field(form, "company"),
    focus: field(form, "focus"),
    timeline: field(form, "timeline"),
    budget: field(form, "budget"),
    notes: field(form, "notes"),
  };

  const errors = {};
  if (lead.name.length < 2) errors.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email)) errors.email = "Please enter a valid email address.";
  if (lead.phone && !/^[+\d][\d\s()-]{6,}$/.test(lead.phone)) errors.phone = "Please enter a valid phone number.";

  const maxBytes = Number(env.MAX_UPLOAD_MB || 10) * 1024 * 1024;
  const files = form.getAll("files").filter((f) => typeof f === "object" && f.size > 0);
  if (files.length > MAX_FILES) errors.files = `You can attach up to ${MAX_FILES} files.`;
  const totalBytes = files.reduce((n, f) => n + f.size, 0);
  if (totalBytes > maxBytes) errors.files = `Attachments must be ${env.MAX_UPLOAD_MB || 10} MB or less in total.`;
  if (files.some((f) => !ALLOWED_EXT.test(f.name))) {
    errors.files = "Allowed files: PDF, Word, PowerPoint, Excel, CSV, TXT, images or ZIP.";
  }

  if (Object.keys(errors).length) throw new HttpError(422, "Please check the highlighted fields.", errors);

  const ref = makeRef();
  const cf = request.cf || {};

  const row = await env.DB.prepare(
    `INSERT INTO leads (ref, name, email, phone, company, focus, timeline, budget, notes, ip, country, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     RETURNING id, ref, created_at`,
  )
    .bind(
      ref,
      lead.name,
      lead.email,
      lead.phone || null,
      lead.company || null,
      lead.focus || null,
      lead.timeline || null,
      lead.budget || null,
      lead.notes || null,
      ip,
      cf.country || null,
      (request.headers.get("User-Agent") || "").slice(0, 300),
    )
    .first();

  // Store attachments in R2, then record them in D1.
  const attachments = [];
  for (const file of files) {
    const filename = safeFilename(file.name);
    const key = `leads/${ref}/${crypto.randomUUID()}-${filename}`;
    await env.FILES.put(key, file.stream(), {
      httpMetadata: { contentType: file.type || "application/octet-stream" },
      customMetadata: { leadRef: ref, originalName: filename },
    });
    attachments.push({ key, filename, type: file.type || null, size: file.size });
  }

  const stmts = attachments.map((a) =>
    env.DB.prepare(
      "INSERT INTO lead_attachments (lead_id, r2_key, filename, content_type, size) VALUES (?, ?, ?, ?, ?)",
    ).bind(row.id, a.key, a.filename, a.type, a.size),
  );
  stmts.push(
    env.DB.prepare("INSERT INTO lead_events (lead_id, type, body) VALUES (?, 'created', ?)").bind(
      row.id,
      "Lead submitted via website form",
    ),
  );
  await env.DB.batch(stmts);

  ctx.waitUntil(
    broadcast(env, {
      type: "lead.created",
      lead: {
        id: row.id,
        ref,
        name: lead.name,
        company: lead.company || null,
        focus: lead.focus || null,
        created_at: row.created_at,
      },
    }),
  );

  return json({ ok: true, ref }, { status: 201 });
}
