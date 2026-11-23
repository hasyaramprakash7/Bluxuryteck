# BLuxury Tech — website & sales console

The public website for **BLuxury Tech** (B Luxury Private Limited) and the internal
sales console the team uses to manage incoming project leads. Everything runs on
Cloudflare as a single Worker.

| | |
|---|---|
| **Website** | `/` — React 19 + Vite, Three.js hero, portfolio, project-brief form |
| **Sales console** | `/admin` — leads dashboard with live updates, pipeline, notes, CSV export |
| **API** | `/api/*` — Cloudflare Worker |

## Architecture

```
Browser ──► Cloudflare Worker (worker/index.js)
              ├─ static assets   React site + admin console (dist/client)
              ├─ D1  (DB)        leads, attachments metadata, activity timeline
              ├─ R2  (FILES)     uploaded RFPs / specs / screenshots
              ├─ Durable Object  LeadHub     – WebSocket hub; pushes new/updated leads to every open dashboard
              └─ Durable Object  RateLimiter – per-IP limits on the lead form (5/hour) and admin sign-in (8/15 min)
```

**Lead flow:** a visitor submits the brief → the Worker validates it, checks the
RateLimiter, writes the lead to D1, streams attachments to R2, and tells LeadHub,
which pushes it to every signed-in admin in real time. The visitor gets a reference
number (e.g. `BLT-7K2M9Q`) and an optional WhatsApp follow-up link.

**Admin auth:** one shared password (`ADMIN_PASSWORD` secret) is exchanged for a
12-hour HMAC-signed, `HttpOnly`, `SameSite=Strict` cookie. State-changing requests
reject foreign `Origin` headers.

## Project layout

```
src/
  App.jsx              public website (form posts to /api/leads)
  admin/               sales console (AdminApp.jsx, api.js, admin.css)
  main.jsx             routes /admin → console, everything else → website
worker/
  index.js             router + exports the Durable Object classes
  leads.js             public lead intake (validation, R2 upload, D1 insert)
  admin.js             admin endpoints (list, detail, update, notes, delete, stats, CSV, file download)
  auth.js              password check + signed session cookie
  durable/LeadHub.js   live WebSocket hub (hibernation API)
  durable/RateLimiter.js
migrations/            D1 schema (applied with wrangler)
wrangler.jsonc         Worker, D1, R2 and Durable Object bindings
```

## Local development

Requires Node 20+.

```bash
npm install
cp .dev.vars.example .dev.vars      # then set ADMIN_PASSWORD and SESSION_SECRET
npm run db:migrate:local            # creates the local D1 tables (run while the dev server is stopped)
npm run dev                         # http://localhost:5173  ·  console at /admin
```

`npm run dev` runs the real Worker inside Vite via `@cloudflare/vite-plugin`, with
local D1, R2 and Durable Objects stored in `.wrangler/state`. Delete that folder to
reset local data.

## First deploy

```bash
npx wrangler login
npx wrangler d1 create bluxurytech-leads        # copy the database_id into wrangler.jsonc
npx wrangler r2 bucket create bluxurytech-lead-files
npm run db:migrate:remote
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET          # any long random string
npm run deploy
```

Then attach the custom domain (`bluxurytech.com`) to the `bluxurytech` Worker in the
Cloudflare dashboard → Workers & Pages → bluxurytech → Settings → Domains & Routes.

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Website + API + console locally |
| `npm run build` | Production build into `dist/` |
| `npm run deploy` | Build and deploy the Worker |
| `npm run db:migrate:local` / `:remote` | Apply new files in `migrations/` |
| `npm run lint` | ESLint |

To change the schema, add a new numbered file in `migrations/` (never edit an
applied one) and run the migrate command for each environment.

## API

| Method | Path | Auth | |
|---|---|---|---|
| POST | `/api/leads` | public | multipart form: name, email, phone, company, focus, timeline, budget, notes, files (≤3, ≤10 MB total) |
| GET | `/api/health` | public | health check |
| POST | `/api/admin/login` · `/logout` | — | `{ password }` → session cookie |
| GET | `/api/admin/stats` | admin | KPIs, pipeline, daily counts |
| GET | `/api/admin/leads?status=&q=&page=` | admin | paginated list |
| GET / PATCH / DELETE | `/api/admin/leads/:id` | admin | detail · `{ status, priority }` · delete with files |
| POST | `/api/admin/leads/:id/notes` | admin | `{ body }` |
| GET | `/api/admin/leads.csv` | admin | CSV export (respects filters) |
| GET | `/api/admin/files/:id` | admin | download an attachment from R2 |
| GET (WS) | `/api/admin/live` | admin | live event stream |
