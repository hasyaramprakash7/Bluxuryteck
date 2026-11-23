import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download, LogOut, Search, X, Paperclip, Mail, Phone, MessageSquare, Trash2, RefreshCw,
  Inbox, TrendingUp, Clock, Trophy, Moon, Sun, ChevronLeft, ChevronRight, Lock,
} from "lucide-react";
import { api, connectLive, ApiError } from "./api.js";
import "./admin.css";

const STATUSES = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "proposal", label: "Proposal sent" },
  { id: "won", label: "Won" },
  { id: "lost", label: "Lost" },
];
const STATUS_LABEL = Object.fromEntries(STATUSES.map((s) => [s.id, s.label]));
const PRIORITIES = ["low", "normal", "high"];

/* ------------------------------------------------------------------ */
/*  Formatting                                                          */
/* ------------------------------------------------------------------ */
const nf = new Intl.NumberFormat("en-IN");
const dtf = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

function relTime(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return dayFmt.format(new Date(iso));
}

function bytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

function waLink(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

/* ------------------------------------------------------------------ */
/*  Theme                                                               */
/* ------------------------------------------------------------------ */
function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("blt-theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch { /* ignore */ }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("blt-theme", theme); } catch { /* ignore */ }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === "dark" ? "light" : "dark"))];
}

/* ------------------------------------------------------------------ */
/*  Login                                                               */
/* ------------------------------------------------------------------ */
function Login({ onDone }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(password);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-login">
      <form className="adm-card adm-login-card" onSubmit={submit}>
        <div className="adm-brand"><span className="adm-dot" /> B LUXURY <b>TECH</b></div>
        <h1>Sales console</h1>
        <p className="adm-muted">Sign in to manage incoming leads.</p>
        <label htmlFor="pw">Admin password</label>
        <div className="adm-input-icon">
          <Lock size={16} />
          <input id="pw" type="password" autoComplete="current-password" autoFocus
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <div className="adm-error" role="alert">{error}</div>}
        <button className="adm-btn primary" disabled={busy || !password}>{busy ? "Signing in…" : "Sign in"}</button>
        <a className="adm-muted adm-small" href="/">← Back to website</a>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  KPI tiles + charts                                                  */
/* ------------------------------------------------------------------ */
function Kpis({ stats }) {
  const delta = stats.last7 - stats.prev7;
  const tiles = [
    { icon: Inbox, label: "Total leads", value: nf.format(stats.total), sub: `${stats.today} today` },
    {
      icon: TrendingUp, label: "Last 7 days", value: nf.format(stats.last7),
      sub: stats.prev7 || stats.last7 ? `${delta >= 0 ? "+" : ""}${delta} vs previous 7 days` : "No leads yet",
    },
    { icon: Clock, label: "Awaiting first contact", value: nf.format(stats.unhandled), sub: "Status: New", warn: stats.unhandled > 0 },
    {
      icon: Trophy, label: "Win rate", value: stats.winRate == null ? "—" : `${Math.round(stats.winRate * 100)}%`,
      sub: `${stats.byStatus.won} won · ${stats.byStatus.lost} lost`,
    },
  ];
  return (
    <div className="adm-kpis">
      {tiles.map(({ icon: Icon, label, value, sub, warn }) => (
        <div key={label} className="adm-card adm-kpi">
          <div className="adm-kpi-label"><Icon size={15} /> {label}</div>
          <div className="adm-kpi-value">{value}</div>
          <div className={`adm-kpi-sub${warn ? " warn" : ""}`}>{sub}</div>
        </div>
      ))}
    </div>
  );
}

function DailyChart({ daily }) {
  const [hover, setHover] = useState(null);
  const days = useMemo(() => {
    const map = Object.fromEntries(daily.map((d) => [d.day, d.n]));
    const out = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
      const key = d.toISOString().slice(0, 10);
      out.push({ key, date: d, n: map[key] || 0 });
    }
    return out;
  }, [daily]);
  const max = Math.max(1, ...days.map((d) => d.n));
  const ticks = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];
  const total = days.reduce((n, d) => n + d.n, 0);

  return (
    <div className="adm-card adm-chart">
      <div className="adm-card-head">
        <h2>Leads per day</h2>
        <span className="adm-muted adm-small">Last 30 days · {nf.format(total)} total</span>
      </div>
      <div className="adm-bars-wrap">
        <div className="adm-yaxis" aria-hidden="true">
          {ticks.slice().reverse().map((t) => <span key={t} style={{ bottom: `${(t / max) * 100}%` }}>{t}</span>)}
        </div>
        <div className="adm-bars" role="img" aria-label={`Leads per day over the last 30 days, ${total} in total`}
          onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => <div key={t} className="adm-grid" style={{ bottom: `${(t / max) * 100}%` }} />)}
          {days.map((d, i) => (
            <div key={d.key} className="adm-bar-col" onMouseEnter={() => setHover(i)}>
              <div className="adm-bar" style={{ height: d.n ? `${(d.n / max) * 100}%` : 0 }} data-active={hover === i} />
            </div>
          ))}
          {hover != null && (
            <div className="adm-tip" style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}>
              <b>{nf.format(days[hover].n)}</b> lead{days[hover].n === 1 ? "" : "s"}
              <span>{dayFmt.format(days[hover].date)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="adm-xaxis adm-small adm-muted">
        <span>{dayFmt.format(days[0].date)}</span>
        <span>{dayFmt.format(days[14].date)}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

function Breakdown({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="adm-card adm-breakdown">
      <div className="adm-card-head"><h2>{title}</h2></div>
      {rows.length === 0 && <p className="adm-muted adm-small">No data yet.</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.label} title={`${r.label}: ${r.n}`}>
            <span className="adm-bd-label">{r.label}</span>
            <span className="adm-bd-track"><span style={{ width: `${(r.n / max) * 100}%` }} /></span>
            <span className="adm-bd-val">{nf.format(r.n)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Lead detail drawer                                                  */
/* ------------------------------------------------------------------ */
function LeadDrawer({ id, onClose, onChanged, refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.lead(id)
      .then((d) => { if (!cancelled) { setData(d); setError(""); } })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [id, refreshKey]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const mutate = async (fn) => {
    setBusy(true);
    try {
      const next = await fn();
      if (next?.lead) setData(next);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const lead = data?.lead;
  const wa = lead && waLink(lead.phone);

  return (
    <>
      <div className="adm-scrim" onClick={onClose} />
      <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label="Lead details">
        <div className="adm-drawer-head">
          <div>
            <div className="adm-ref">{lead?.ref || "…"}</div>
            <h2>{lead?.name || "Loading…"}</h2>
            {lead?.company && <div className="adm-muted">{lead.company}</div>}
          </div>
          <button className="adm-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {error && <div className="adm-error">{error}</div>}

        {lead && (
          <div className="adm-drawer-body">
            <div className="adm-actions">
              <a className="adm-btn" href={`mailto:${lead.email}?subject=${encodeURIComponent(`Your project brief ${lead.ref} — BLuxury Tech`)}`}>
                <Mail size={15} /> Email
              </a>
              {lead.phone && <a className="adm-btn" href={`tel:${lead.phone.replace(/\s/g, "")}`}><Phone size={15} /> Call</a>}
              {wa && <a className="adm-btn" href={wa} target="_blank" rel="noopener noreferrer"><MessageSquare size={15} /> WhatsApp</a>}
            </div>

            <div className="adm-two">
              <label>
                Status
                <select value={lead.status} disabled={busy}
                  onChange={(e) => mutate(() => api.update(id, { status: e.target.value }))}>
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
              <label>
                Priority
                <select value={lead.priority} disabled={busy}
                  onChange={(e) => mutate(() => api.update(id, { priority: e.target.value }))}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}
                </select>
              </label>
            </div>

            <dl className="adm-dl">
              <dt>Email</dt><dd><a href={`mailto:${lead.email}`}>{lead.email}</a></dd>
              <dt>Phone</dt><dd>{lead.phone || "—"}</dd>
              <dt>Focus</dt><dd>{lead.focus || "—"}</dd>
              <dt>Timeline</dt><dd>{lead.timeline || "—"}</dd>
              <dt>Budget</dt><dd>{lead.budget || "—"}</dd>
              <dt>Country</dt><dd>{lead.country || "—"}</dd>
              <dt>Received</dt><dd>{dtf.format(new Date(lead.created_at))}</dd>
            </dl>

            <section>
              <h3>Project brief</h3>
              <p className="adm-brief">{lead.notes || <span className="adm-muted">No brief provided.</span>}</p>
            </section>

            <section>
              <h3>Attachments</h3>
              {data.attachments.length === 0 ? (
                <p className="adm-muted adm-small">None.</p>
              ) : (
                <ul className="adm-files">
                  {data.attachments.map((a) => (
                    <li key={a.id}>
                      <a href={api.fileUrl(a.id)}><Paperclip size={14} /> {a.filename}</a>
                      <span className="adm-muted adm-small">{bytes(a.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3>Activity</h3>
              <form className="adm-note-form" onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                mutate(async () => {
                  const r = await api.addNote(id, note);
                  setNote("");
                  return r;
                });
              }}>
                <textarea placeholder="Add an internal note — call summary, next step…" value={note}
                  onChange={(e) => setNote(e.target.value)} rows={3} maxLength={4000} />
                <button className="adm-btn primary" disabled={busy || !note.trim()}>Add note</button>
              </form>
              <ol className="adm-timeline">
                {data.events.map((ev) => (
                  <li key={ev.id} className={`ev-${ev.type}`}>
                    <div>{ev.body}</div>
                    <time className="adm-muted adm-small" dateTime={ev.created_at}>{dtf.format(new Date(ev.created_at))}</time>
                  </li>
                ))}
              </ol>
            </section>

            <section className="adm-danger">
              {confirmDelete ? (
                <div className="adm-confirm">
                  <span>Delete this lead and its files permanently? This can't be undone.</span>
                  <div className="adm-actions">
                    <button className="adm-btn danger" disabled={busy}
                      onClick={() => mutate(async () => { await api.remove(id); onClose(); })}>
                      Delete permanently
                    </button>
                    <button className="adm-btn" onClick={() => setConfirmDelete(false)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <button className="adm-btn ghost-danger" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /> Delete lead</button>
              )}
            </section>
          </div>
        )}
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Dashboard                                                           */
/* ------------------------------------------------------------------ */
function readUrlState() {
  const p = new URLSearchParams(location.search);
  return { status: p.get("status") || "", q: p.get("q") || "", page: Number(p.get("page")) || 1, lead: Number(p.get("lead")) || null };
}

function Dashboard({ onSignedOut, theme, toggleTheme }) {
  const [initial] = useState(readUrlState);
  const [stats, setStats] = useState(null);
  const [list, setList] = useState(null);
  const [status, setStatus] = useState(initial.status);
  const [query, setQuery] = useState(initial.q);
  const [q, setQ] = useState(initial.q);
  const [page, setPage] = useState(initial.page);
  const [openId, setOpenId] = useState(initial.lead);
  const [live, setLive] = useState({ state: "connecting", online: 1 });
  const [toasts, setToasts] = useState([]);
  const [tick, setTick] = useState(0); // bump to reload everything
  const [error, setError] = useState("");

  const handleAuthError = useCallback((err) => {
    if (err instanceof ApiError && err.status === 401) onSignedOut();
    else setError(err.message);
  }, [onSignedOut]);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => { setQ(query.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [query]);

  // Keep filters in the URL so a view can be bookmarked or shared with the team.
  useEffect(() => {
    const p = new URLSearchParams();
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    if (page > 1) p.set("page", String(page));
    if (openId) p.set("lead", String(openId));
    const s = p.toString();
    history.replaceState(null, "", `/admin${s ? `?${s}` : ""}`);
  }, [status, q, page, openId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, l] = await Promise.all([
          api.stats(),
          api.leads({ ...(status && { status }), ...(q && { q }), page }),
        ]);
        if (!cancelled) { setStats(s); setList(l); setError(""); }
      } catch (err) {
        if (!cancelled) handleAuthError(err);
      }
    })();
    return () => { cancelled = true; };
  }, [status, q, page, tick, handleAuthError]);

  const toastId = useRef(0);
  const pushToast = useCallback((text) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 6000);
  }, []);

  useEffect(() => connectLive({
    onStatus: (state) => setLive((l) => ({ ...l, state })),
    onEvent: (ev) => {
      if (ev.type === "hello" || ev.type === "presence") {
        setLive({ state: "live", online: ev.online });
        return;
      }
      if (ev.type === "lead.created") {
        pushToast(`New lead: ${ev.lead.name}${ev.lead.company ? ` · ${ev.lead.company}` : ""}`);
      }
      if (ev.type === "lead.deleted") setOpenId((cur) => (cur === ev.id ? null : cur));
      setTick((t) => t + 1);
    },
  }), [pushToast]);

  const signOut = async () => {
    try { await api.logout(); } finally { onSignedOut(); }
  };

  const totalPages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;
  const filterParams = { ...(status && { status }), ...(q && { q }) };

  return (
    <div className="adm-shell">
      <header className="adm-top">
        <div className="adm-brand"><span className="adm-dot" /> B LUXURY <b>TECH</b> <span className="adm-tag">Sales console</span></div>
        <div className="adm-top-right">
          <span className={`adm-live ${live.state}`} title="Updates arrive instantly over a live connection">
            <span className="adm-live-dot" />
            {live.state === "live" ? `Live · ${live.online} online` : live.state === "reconnecting" ? "Reconnecting…" : "Connecting…"}
          </span>
          <button className="adm-icon-btn" onClick={() => setTick((t) => t + 1)} aria-label="Refresh"><RefreshCw size={16} /></button>
          <button className="adm-icon-btn" onClick={toggleTheme} aria-label="Toggle theme">{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button className="adm-btn" onClick={signOut}><LogOut size={15} /> <span>Sign out</span></button>
        </div>
      </header>

      <main className="adm-main">
        {error && <div className="adm-error">{error}</div>}

        {stats ? (
          <>
            <Kpis stats={stats} />
            <div className="adm-charts">
              <DailyChart daily={stats.daily} />
              <Breakdown title="Pipeline" rows={STATUSES.map((s) => ({ label: s.label, n: stats.byStatus[s.id] }))} />
              <Breakdown title="Top engineering focus" rows={stats.byFocus.map((f) => ({ label: f.focus, n: f.n }))} />
            </div>
          </>
        ) : (
          <div className="adm-kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="adm-card adm-kpi adm-skel" />)}</div>
        )}

        <section className="adm-card adm-table-card">
          <div className="adm-table-head">
            <div className="adm-tabs" role="tablist">
              <button role="tab" aria-selected={!status} onClick={() => { setStatus(""); setPage(1); }}>
                All <span>{stats ? nf.format(stats.total) : ""}</span>
              </button>
              {STATUSES.map((s) => (
                <button key={s.id} role="tab" aria-selected={status === s.id} onClick={() => { setStatus(s.id); setPage(1); }}>
                  {s.label} <span>{stats ? nf.format(stats.byStatus[s.id]) : ""}</span>
                </button>
              ))}
            </div>
            <div className="adm-table-tools">
              <div className="adm-input-icon">
                <Search size={15} />
                <input type="search" placeholder="Search name, email, company, ref…" value={query}
                  onChange={(e) => setQuery(e.target.value)} aria-label="Search leads" />
              </div>
              <a className="adm-btn" href={api.csvUrl(filterParams)}><Download size={15} /> Export CSV</a>
            </div>
          </div>

          <div className="adm-table-scroll">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Lead</th><th>Focus</th><th>Budget</th><th>Status</th><th>Priority</th><th>Received</th>
                </tr>
              </thead>
              <tbody>
                {list?.leads.map((l) => (
                  <tr key={l.id} onClick={() => setOpenId(l.id)} tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setOpenId(l.id)} aria-selected={openId === l.id}>
                    <td>
                      <div className="adm-lead-name">
                        {l.name}
                        {l.attachment_count > 0 && <Paperclip size={13} aria-label={`${l.attachment_count} attachments`} />}
                      </div>
                      <div className="adm-muted adm-small">{l.company ? `${l.company} · ` : ""}{l.email}</div>
                    </td>
                    <td className="adm-small">{l.focus || "—"}</td>
                    <td className="adm-small">{l.budget || "—"}</td>
                    <td><span className={`adm-pill st-${l.status}`}>{STATUS_LABEL[l.status]}</span></td>
                    <td><span className={`adm-prio pr-${l.priority}`}>{l.priority}</span></td>
                    <td className="adm-small" title={dtf.format(new Date(l.created_at))}>{relTime(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {list && list.leads.length === 0 && (
              <div className="adm-empty">
                <Inbox size={28} />
                <p>{q || status ? "No leads match these filters." : "No leads yet. New briefs from the website will appear here instantly."}</p>
              </div>
            )}
          </div>

          {list && list.total > list.pageSize && (
            <div className="adm-pager">
              <span className="adm-muted adm-small">
                {(page - 1) * list.pageSize + 1}–{Math.min(page * list.pageSize, list.total)} of {nf.format(list.total)}
              </span>
              <button className="adm-icon-btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
              <button className="adm-icon-btn" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
            </div>
          )}
        </section>
      </main>

      {openId && (
        <LeadDrawer id={openId} refreshKey={tick} onClose={() => setOpenId(null)} onChanged={() => setTick((t) => t + 1)} />
      )}

      <div className="adm-toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className="adm-toast"><span className="adm-live-dot" /> {t.text}</div>)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Root                                                                */
/* ------------------------------------------------------------------ */
export default function AdminApp() {
  const [authed, setAuthed] = useState(null);
  const [theme, toggleTheme] = useTheme();

  useEffect(() => {
    document.title = "Sales console · BLuxury Tech";
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    api.me().then((r) => setAuthed(r.authenticated)).catch(() => setAuthed(false));
  }, []);

  if (authed === null) return <div className="adm-login"><div className="adm-muted">Loading…</div></div>;
  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  return <Dashboard onSignedOut={() => setAuthed(false)} theme={theme} toggleTheme={toggleTheme} />;
}
