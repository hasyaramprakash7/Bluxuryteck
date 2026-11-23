/* BLuxury Tech — admin sales console (plain JS port of src/admin/AdminApp.jsx).
   Talks to the same Worker API; the session is an HttpOnly cookie, so no tokens here. */
(function () {
  "use strict";

  /* ================================================================== */
  /*  Constants + formatting                                             */
  /* ================================================================== */
  var STATUSES = [
    { id: "new", label: "New" },
    { id: "contacted", label: "Contacted" },
    { id: "qualified", label: "Qualified" },
    { id: "proposal", label: "Proposal sent" },
    { id: "won", label: "Won" },
    { id: "lost", label: "Lost" }
  ];
  var STATUS_LABEL = {};
  STATUSES.forEach(function (s) { STATUS_LABEL[s.id] = s.label; });
  var PRIORITIES = ["low", "normal", "high"];

  var nf = new Intl.NumberFormat("en-IN");
  var dtf = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
  var dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

  function relTime(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + "m ago";
    if (s < 86400) return Math.floor(s / 3600) + "h ago";
    if (s < 86400 * 7) return Math.floor(s / 86400) + "d ago";
    return dayFmt.format(new Date(iso));
  }
  function bytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1048576) return Math.round(n / 1024) + " KB";
    return (n / 1048576).toFixed(1) + " MB";
  }
  function waLink(phone) {
    var digits = String(phone || "").replace(/\D/g, "");
    return digits.length >= 8 ? "https://wa.me/" + digits : null;
  }
  // Everything that comes from a lead is untrusted text — escape before it touches innerHTML
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ================================================================== */
  /*  Icons (Lucide, same set as the React build)                        */
  /* ================================================================== */
  var P = {
    download: '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    clip: '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
    mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
    phone: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
    msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    trend: '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    trophy: '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'
  };
  function icon(name, size, extra) {
    return '<svg class="lucide" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || "") + ">" + P[name] + "</svg>";
  }

  /* ================================================================== */
  /*  API                                                                */
  /* ================================================================== */
  function ApiError(status, message) { this.status = status; this.message = message; }
  ApiError.prototype = Object.create(Error.prototype);

  function request(path, opts) {
    opts = opts || {};
    return fetch(path, {
      method: opts.method || "GET",
      credentials: "same-origin",
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new ApiError(res.status, data.error || "Request failed (" + res.status + ")");
        return data;
      });
    });
  }
  function qs(params) { return new URLSearchParams(params).toString(); }
  var api = {
    me: function () { return request("/api/admin/me"); },
    login: function (password) { return request("/api/admin/login", { method: "POST", body: { password: password } }); },
    logout: function () { return request("/api/admin/logout", { method: "POST" }); },
    stats: function () { return request("/api/admin/stats"); },
    leads: function (params) { return request("/api/admin/leads?" + qs(params)); },
    lead: function (id) { return request("/api/admin/leads/" + id); },
    update: function (id, patch) { return request("/api/admin/leads/" + id, { method: "PATCH", body: patch }); },
    addNote: function (id, body) { return request("/api/admin/leads/" + id + "/notes", { method: "POST", body: { body: body } }); },
    remove: function (id) { return request("/api/admin/leads/" + id, { method: "DELETE" }); },
    csvUrl: function (params) { return "/api/admin/leads.csv?" + qs(params); },
    fileUrl: function (attachmentId) { return "/api/admin/files/" + attachmentId; }
  };

  /* Live feed from the LeadHub Durable Object. Reconnects with backoff. */
  function connectLive(handlers) {
    var ws, closed = false, retry = 0, pingTimer, retryTimer;
    function open() {
      var proto = location.protocol === "https:" ? "wss:" : "ws:";
      ws = new WebSocket(proto + "//" + location.host + "/api/admin/live");
      ws.onopen = function () {
        retry = 0;
        handlers.onStatus("live");
        pingTimer = setInterval(function () { if (ws.readyState === 1) ws.send("ping"); }, 30000);
      };
      ws.onmessage = function (e) {
        if (e.data === "pong") return;
        try { handlers.onEvent(JSON.parse(e.data)); } catch (err) { /* ignore malformed */ }
      };
      ws.onclose = function () {
        clearInterval(pingTimer);
        if (closed) return;
        handlers.onStatus("reconnecting");
        retryTimer = setTimeout(open, Math.min(30000, 1000 * Math.pow(2, retry++)));
      };
    }
    open();
    return function () { closed = true; clearInterval(pingTimer); clearTimeout(retryTimer); if (ws) ws.close(); };
  }

  /* ================================================================== */
  /*  Theme                                                              */
  /* ================================================================== */
  function getTheme() { return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function toggleTheme() {
    var t = getTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("blt-theme", t); } catch (e) {}
    var b = document.getElementById("theme-btn");
    if (b) b.innerHTML = icon(t === "dark" ? "sun" : "moon", 16);
  }

  var app = document.getElementById("app");

  /* ================================================================== */
  /*  Login                                                              */
  /* ================================================================== */
  function showLogin() {
    if (stopLive) { stopLive(); stopLive = null; }
    app.innerHTML =
      '<div class="adm-login"><form class="adm-card adm-login-card" id="login-form">' +
        '<div class="adm-brand"><span class="adm-dot"></span> B LUXURY <b>TECH</b></div>' +
        "<h1>Sales console</h1>" +
        '<p class="adm-muted">Sign in to manage incoming leads.</p>' +
        '<label for="pw">Admin password</label>' +
        '<div class="adm-input-icon">' + icon("lock", 16) + '<input id="pw" type="password" autocomplete="current-password" autofocus /></div>' +
        '<div class="adm-error" role="alert" id="login-err" hidden></div>' +
        '<button class="adm-btn primary" id="login-btn" disabled>Sign in</button>' +
        '<a class="adm-muted adm-small" href="/">← Back to website</a>' +
      "</form></div>";
    var form = document.getElementById("login-form"), pw = document.getElementById("pw"),
        btn = document.getElementById("login-btn"), err = document.getElementById("login-err");
    pw.focus();
    pw.addEventListener("input", function () { btn.disabled = !pw.value; });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      btn.disabled = true; btn.textContent = "Signing in…"; err.hidden = true;
      api.login(pw.value).then(function () { showDashboard(); }).catch(function (e2) {
        err.textContent = e2.message; err.hidden = false;
        btn.disabled = !pw.value; btn.textContent = "Sign in";
      });
    });
  }

  /* ================================================================== */
  /*  Dashboard                                                          */
  /* ================================================================== */
  var S = null;          // dashboard state
  var stopLive = null;
  var searchTimer = null;

  function readUrlState() {
    var p = new URLSearchParams(location.search);
    return { status: p.get("status") || "", q: p.get("q") || "", page: Number(p.get("page")) || 1, lead: Number(p.get("lead")) || null };
  }
  function writeUrlState() {
    var p = new URLSearchParams();
    if (S.status) p.set("status", S.status);
    if (S.q) p.set("q", S.q);
    if (S.page > 1) p.set("page", String(S.page));
    if (S.openId) p.set("lead", String(S.openId));
    var s = p.toString();
    history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
  }
  function filterParams() {
    var o = {};
    if (S.status) o.status = S.status;
    if (S.q) o.q = S.q;
    return o;
  }
  function handleError(err) {
    if (err instanceof ApiError && err.status === 401) { showLogin(); return; }
    S.error = err.message;
    renderError();
  }

  function showDashboard() {
    var init = readUrlState();
    S = { status: init.status, q: init.q, page: init.page, openId: init.lead, stats: null, list: null,
          live: { state: "connecting", online: 1 }, error: "", loadSeq: 0 };

    app.innerHTML =
      '<div class="adm-shell">' +
        '<header class="adm-top">' +
          '<div class="adm-brand"><span class="adm-dot"></span> B LUXURY <b>TECH</b> <span class="adm-tag">Sales console</span></div>' +
          '<div class="adm-top-right">' +
            '<span class="adm-live connecting" id="live" title="Updates arrive instantly over a live connection"><span class="adm-live-dot"></span><span id="live-text">Connecting…</span></span>' +
            '<button class="adm-icon-btn" id="refresh-btn" aria-label="Refresh">' + icon("refresh", 16) + "</button>" +
            '<button class="adm-icon-btn" id="theme-btn" aria-label="Toggle theme">' + icon(getTheme() === "dark" ? "sun" : "moon", 16) + "</button>" +
            '<button class="adm-btn" id="signout-btn">' + icon("logout", 15) + " <span>Sign out</span></button>" +
          "</div>" +
        "</header>" +
        '<main class="adm-main">' +
          '<div class="adm-error" id="dash-err" hidden></div>' +
          '<div id="stats-area"><div class="adm-kpis">' + [0, 1, 2, 3].map(function () { return '<div class="adm-card adm-kpi adm-skel"></div>'; }).join("") + "</div></div>" +
          '<section class="adm-card adm-table-card">' +
            '<div class="adm-table-head">' +
              '<div class="adm-tabs" role="tablist" id="tabs"></div>' +
              '<div class="adm-table-tools">' +
                '<div class="adm-input-icon">' + icon("search", 15) + '<input type="search" id="search" placeholder="Search name, email, company, ref…" aria-label="Search leads" /></div>' +
                '<a class="adm-btn" id="csv-btn">' + icon("download", 15) + " Export CSV</a>" +
              "</div>" +
            "</div>" +
            '<div class="adm-table-scroll">' +
              '<table class="adm-table"><thead><tr><th>Lead</th><th>Focus</th><th>Budget</th><th>Status</th><th>Priority</th><th>Received</th></tr></thead><tbody id="rows"></tbody></table>' +
              '<div id="empty"></div>' +
            "</div>" +
            '<div id="pager"></div>' +
          "</section>" +
        "</main>" +
        '<div id="drawer-root"></div>' +
        '<div class="adm-toasts" aria-live="polite" id="toasts"></div>' +
      "</div>";

    var search = document.getElementById("search");
    search.value = S.query = S.q;
    search.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { S.q = search.value.trim(); S.page = 1; load(); }, 300);
    });
    document.getElementById("refresh-btn").addEventListener("click", load);
    document.getElementById("theme-btn").addEventListener("click", toggleTheme);
    document.getElementById("signout-btn").addEventListener("click", function () {
      api.logout().catch(function () {}).then(showLogin);
    });

    renderTabs();
    load();
    if (S.openId) openDrawer(S.openId);

    stopLive = connectLive({
      onStatus: function (state) { S.live.state = state; renderLive(); },
      onEvent: function (ev) {
        if (ev.type === "hello" || ev.type === "presence") { S.live = { state: "live", online: ev.online }; renderLive(); return; }
        if (ev.type === "lead.created") pushToast("New lead: " + ev.lead.name + (ev.lead.company ? " · " + ev.lead.company : ""));
        if (ev.type === "lead.deleted" && S.openId === ev.id) closeDrawer();
        load();
        if (S.openId) loadDrawer();
      }
    });
  }

  function load() {
    var seq = ++S.loadSeq;
    writeUrlState();
    var params = filterParams();
    params.page = S.page;
    Promise.all([api.stats(), api.leads(params)]).then(function (r) {
      if (seq !== S.loadSeq) return; // a newer request superseded this one
      S.stats = r[0]; S.list = r[1]; S.error = "";
      renderError(); renderStats(); renderTabs(); renderTable();
    }).catch(function (err) { if (seq === S.loadSeq) handleError(err); });
  }

  function renderError() {
    var e = document.getElementById("dash-err");
    if (!e) return;
    e.textContent = S.error;
    e.hidden = !S.error;
  }
  function renderLive() {
    var el = document.getElementById("live");
    if (!el) return;
    el.className = "adm-live " + S.live.state;
    document.getElementById("live-text").textContent =
      S.live.state === "live" ? "Live · " + S.live.online + " online" : S.live.state === "reconnecting" ? "Reconnecting…" : "Connecting…";
  }

  /* ---------- KPI tiles + charts ---------- */
  function renderStats() {
    var st = S.stats;
    var delta = st.last7 - st.prev7;
    var tiles = [
      { icon: "inbox", label: "Total leads", value: nf.format(st.total), sub: st.today + " today" },
      { icon: "trend", label: "Last 7 days", value: nf.format(st.last7), sub: st.prev7 || st.last7 ? (delta >= 0 ? "+" : "") + delta + " vs previous 7 days" : "No leads yet" },
      { icon: "clock", label: "Awaiting first contact", value: nf.format(st.unhandled), sub: "Status: New", warn: st.unhandled > 0 },
      { icon: "trophy", label: "Win rate", value: st.winRate == null ? "—" : Math.round(st.winRate * 100) + "%", sub: st.byStatus.won + " won · " + st.byStatus.lost + " lost" }
    ];
    var kpis = '<div class="adm-kpis">' + tiles.map(function (t) {
      return '<div class="adm-card adm-kpi"><div class="adm-kpi-label">' + icon(t.icon, 15) + " " + esc(t.label) + "</div>" +
        '<div class="adm-kpi-value">' + esc(t.value) + '</div><div class="adm-kpi-sub' + (t.warn ? " warn" : "") + '">' + esc(t.sub) + "</div></div>";
    }).join("") + "</div>";

    var charts = '<div class="adm-charts">' + dailyChart(st.daily) +
      breakdown("Pipeline", STATUSES.map(function (s) { return { label: s.label, n: st.byStatus[s.id] }; })) +
      breakdown("Top engineering focus", st.byFocus.map(function (f) { return { label: f.focus, n: f.n }; })) + "</div>";

    document.getElementById("stats-area").innerHTML = kpis + charts;
    bindChart();
  }

  var chartDays = [];
  function dailyChart(daily) {
    var map = {};
    daily.forEach(function (d) { map[d.day] = d.n; });
    var today = new Date(), days = [];
    for (var i = 29; i >= 0; i--) {
      var d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
      var key = d.toISOString().slice(0, 10);
      days.push({ key: key, date: d, n: map[key] || 0 });
    }
    chartDays = days;
    var max = Math.max.apply(null, [1].concat(days.map(function (d) { return d.n; })));
    var ticks = max <= 4 ? Array.from({ length: max + 1 }, function (_, i) { return i; }) : [0, Math.round(max / 2), max];
    var total = days.reduce(function (n, d) { return n + d.n; }, 0);
    chartDays.max = max;

    return '<div class="adm-card adm-chart">' +
      '<div class="adm-card-head"><h2>Leads per day</h2><span class="adm-muted adm-small">Last 30 days · ' + nf.format(total) + " total</span></div>" +
      '<div class="adm-bars-wrap">' +
        '<div class="adm-yaxis" aria-hidden="true">' + ticks.slice().reverse().map(function (t) { return '<span style="bottom:' + (t / max) * 100 + '%">' + t + "</span>"; }).join("") + "</div>" +
        '<div class="adm-bars" id="bars" role="img" aria-label="Leads per day over the last 30 days, ' + total + ' in total">' +
          ticks.map(function (t) { return '<div class="adm-grid" style="bottom:' + (t / max) * 100 + '%"></div>'; }).join("") +
          days.map(function (d, i) { return '<div class="adm-bar-col" data-i="' + i + '"><div class="adm-bar" style="height:' + (d.n ? (d.n / max) * 100 + "%" : 0) + '" data-active="false"></div></div>'; }).join("") +
          '<div class="adm-tip" id="bar-tip" hidden></div>' +
        "</div>" +
      "</div>" +
      '<div class="adm-xaxis adm-small adm-muted"><span>' + dayFmt.format(days[0].date) + "</span><span>" + dayFmt.format(days[14].date) + "</span><span>Today</span></div>" +
    "</div>";
  }
  function bindChart() {
    var bars = document.getElementById("bars"), tip = document.getElementById("bar-tip");
    if (!bars) return;
    function setHover(i) {
      Array.prototype.forEach.call(bars.querySelectorAll(".adm-bar"), function (b, j) { b.setAttribute("data-active", String(j === i)); });
      if (i == null) { tip.hidden = true; return; }
      var d = chartDays[i];
      tip.hidden = false;
      tip.style.left = ((i + 0.5) / chartDays.length) * 100 + "%";
      tip.innerHTML = "<b>" + nf.format(d.n) + "</b> lead" + (d.n === 1 ? "" : "s") + "<span>" + dayFmt.format(d.date) + "</span>";
    }
    Array.prototype.forEach.call(bars.querySelectorAll(".adm-bar-col"), function (col) {
      col.addEventListener("mouseenter", function () { setHover(Number(col.getAttribute("data-i"))); });
    });
    bars.addEventListener("mouseleave", function () { setHover(null); });
  }
  function breakdown(title, rows) {
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r.n; })));
    return '<div class="adm-card adm-breakdown"><div class="adm-card-head"><h2>' + esc(title) + "</h2></div>" +
      (rows.length === 0 ? '<p class="adm-muted adm-small">No data yet.</p>' : "") +
      "<ul>" + rows.map(function (r) {
        return '<li title="' + esc(r.label + ": " + r.n) + '"><span class="adm-bd-label">' + esc(r.label) + "</span>" +
          '<span class="adm-bd-track"><span style="width:' + (r.n / max) * 100 + '%"></span></span>' +
          '<span class="adm-bd-val">' + nf.format(r.n) + "</span></li>";
      }).join("") + "</ul></div>";
  }

  /* ---------- tabs, table, pager ---------- */
  function renderTabs() {
    var st = S.stats;
    var tabs = [{ id: "", label: "All", n: st ? st.total : null }].concat(STATUSES.map(function (s) { return { id: s.id, label: s.label, n: st ? st.byStatus[s.id] : null }; }));
    var box = document.getElementById("tabs");
    box.innerHTML = tabs.map(function (t) {
      return '<button role="tab" data-status="' + t.id + '" aria-selected="' + (S.status === t.id) + '">' + esc(t.label) + " <span>" + (t.n == null ? "" : nf.format(t.n)) + "</span></button>";
    }).join("");
    Array.prototype.forEach.call(box.children, function (b) {
      b.addEventListener("click", function () { S.status = b.getAttribute("data-status"); S.page = 1; renderTabs(); load(); });
    });
    document.getElementById("csv-btn").href = api.csvUrl(filterParams());
  }

  function renderTable() {
    var list = S.list, rows = document.getElementById("rows");
    rows.innerHTML = list.leads.map(function (l) {
      return '<tr data-id="' + l.id + '" tabindex="0" aria-selected="' + (S.openId === l.id) + '">' +
        '<td><div class="adm-lead-name">' + esc(l.name) +
          (l.attachment_count > 0 ? icon("clip", 13, ' aria-label="' + l.attachment_count + ' attachments"') : "") + "</div>" +
          '<div class="adm-muted adm-small">' + (l.company ? esc(l.company) + " · " : "") + esc(l.email) + "</div></td>" +
        '<td class="adm-small">' + esc(l.focus || "—") + "</td>" +
        '<td class="adm-small">' + esc(l.budget || "—") + "</td>" +
        '<td><span class="adm-pill st-' + esc(l.status) + '">' + esc(STATUS_LABEL[l.status]) + "</span></td>" +
        '<td><span class="adm-prio pr-' + esc(l.priority) + '">' + esc(l.priority) + "</span></td>" +
        '<td class="adm-small" title="' + esc(dtf.format(new Date(l.created_at))) + '">' + esc(relTime(l.created_at)) + "</td>" +
      "</tr>";
    }).join("");
    Array.prototype.forEach.call(rows.children, function (tr) {
      var id = Number(tr.getAttribute("data-id"));
      tr.addEventListener("click", function () { openDrawer(id); });
      tr.addEventListener("keydown", function (e) { if (e.key === "Enter") openDrawer(id); });
    });

    document.getElementById("empty").innerHTML = list.leads.length === 0
      ? '<div class="adm-empty">' + icon("inbox", 28) + "<p>" + (S.q || S.status ? "No leads match these filters." : "No leads yet. New briefs from the website will appear here instantly.") + "</p></div>"
      : "";

    var pager = document.getElementById("pager");
    if (list.total > list.pageSize) {
      var totalPages = Math.max(1, Math.ceil(list.total / list.pageSize));
      pager.innerHTML = '<div class="adm-pager"><span class="adm-muted adm-small">' +
        ((S.page - 1) * list.pageSize + 1) + "–" + Math.min(S.page * list.pageSize, list.total) + " of " + nf.format(list.total) + "</span>" +
        '<button class="adm-icon-btn" id="prev-pg" aria-label="Previous page"' + (S.page <= 1 ? " disabled" : "") + ">" + icon("left", 16) + "</button>" +
        '<button class="adm-icon-btn" id="next-pg" aria-label="Next page"' + (S.page >= totalPages ? " disabled" : "") + ">" + icon("right", 16) + "</button></div>";
      document.getElementById("prev-pg").addEventListener("click", function () { S.page -= 1; load(); });
      document.getElementById("next-pg").addEventListener("click", function () { S.page += 1; load(); });
    } else {
      pager.innerHTML = "";
    }
  }

  /* ---------- toasts ---------- */
  function pushToast(text) {
    var box = document.getElementById("toasts");
    if (!box) return;
    var t = document.createElement("div");
    t.className = "adm-toast";
    t.innerHTML = '<span class="adm-live-dot"></span> ';
    t.appendChild(document.createTextNode(text));
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, 6000);
  }

  /* ================================================================== */
  /*  Lead detail drawer                                                 */
  /* ================================================================== */
  var D = null; // drawer state

  function onDrawerKey(e) { if (e.key === "Escape") closeDrawer(); }

  function openDrawer(id) {
    S.openId = id;
    D = { id: id, data: null, error: "", busy: false, confirmDelete: false, note: "" };
    writeUrlState();
    document.addEventListener("keydown", onDrawerKey);
    renderDrawer();
    loadDrawer();
    if (S.list) renderTable();
  }
  function closeDrawer() {
    S.openId = null;
    D = null;
    document.removeEventListener("keydown", onDrawerKey);
    document.getElementById("drawer-root").innerHTML = "";
    writeUrlState();
    if (S.list) renderTable();
  }
  function loadDrawer() {
    var id = D.id;
    api.lead(id).then(function (d) {
      if (!D || D.id !== id) return;
      D.data = d; D.error = ""; renderDrawer();
    }).catch(function (err) {
      if (!D || D.id !== id) return;
      D.error = err.message; renderDrawer();
    });
  }
  function mutate(fn) {
    D.busy = true; renderDrawer();
    return fn().then(function (next) {
      if (D && next && next.lead) D.data = next;
      load();
    }).catch(function (err) {
      if (D) D.error = err.message;
    }).then(function () {
      if (D) { D.busy = false; renderDrawer(); }
    });
  }

  function renderDrawer() {
    var root = document.getElementById("drawer-root");
    if (!D) { root.innerHTML = ""; return; }
    // (D.note is kept current by the textarea's input handler, so typing survives re-renders)

    var lead = D.data && D.data.lead;
    var wa = lead && waLink(lead.phone);
    var html =
      '<div class="adm-scrim" id="scrim"></div>' +
      '<aside class="adm-drawer" role="dialog" aria-modal="true" aria-label="Lead details">' +
        '<div class="adm-drawer-head"><div>' +
          '<div class="adm-ref">' + esc(lead ? lead.ref : "…") + "</div>" +
          "<h2>" + esc(lead ? lead.name : "Loading…") + "</h2>" +
          (lead && lead.company ? '<div class="adm-muted">' + esc(lead.company) + "</div>" : "") +
        '</div><button class="adm-icon-btn" id="drawer-close" aria-label="Close">' + icon("x", 18) + "</button></div>" +
        (D.error ? '<div class="adm-error">' + esc(D.error) + "</div>" : "");

    if (lead) {
      var dis = D.busy ? " disabled" : "";
      html +=
        '<div class="adm-drawer-body">' +
          '<div class="adm-actions">' +
            '<a class="adm-btn" href="mailto:' + esc(lead.email) + "?subject=" + encodeURIComponent("Your project brief " + lead.ref + " — BLuxury Tech") + '">' + icon("mail", 15) + " Email</a>" +
            (lead.phone ? '<a class="adm-btn" href="tel:' + esc(lead.phone.replace(/\s/g, "")) + '">' + icon("phone", 15) + " Call</a>" : "") +
            (wa ? '<a class="adm-btn" href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer">' + icon("msg", 15) + " WhatsApp</a>" : "") +
          "</div>" +
          '<div class="adm-two">' +
            "<label>Status<select id=\"sel-status\"" + dis + ">" + STATUSES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === lead.status ? " selected" : "") + ">" + s.label + "</option>"; }).join("") + "</select></label>" +
            "<label>Priority<select id=\"sel-prio\"" + dis + ">" + PRIORITIES.map(function (p) { return '<option value="' + p + '"' + (p === lead.priority ? " selected" : "") + ">" + p[0].toUpperCase() + p.slice(1) + "</option>"; }).join("") + "</select></label>" +
          "</div>" +
          '<dl class="adm-dl">' +
            '<dt>Email</dt><dd><a href="mailto:' + esc(lead.email) + '">' + esc(lead.email) + "</a></dd>" +
            "<dt>Phone</dt><dd>" + esc(lead.phone || "—") + "</dd>" +
            "<dt>Focus</dt><dd>" + esc(lead.focus || "—") + "</dd>" +
            "<dt>Timeline</dt><dd>" + esc(lead.timeline || "—") + "</dd>" +
            "<dt>Budget</dt><dd>" + esc(lead.budget || "—") + "</dd>" +
            "<dt>Country</dt><dd>" + esc(lead.country || "—") + "</dd>" +
            "<dt>Received</dt><dd>" + esc(dtf.format(new Date(lead.created_at))) + "</dd>" +
          "</dl>" +
          "<section><h3>Project brief</h3><p class=\"adm-brief\">" + (lead.notes ? esc(lead.notes) : '<span class="adm-muted">No brief provided.</span>') + "</p></section>" +
          "<section><h3>Attachments</h3>" +
            (D.data.attachments.length === 0 ? '<p class="adm-muted adm-small">None.</p>' :
              '<ul class="adm-files">' + D.data.attachments.map(function (a) {
                return '<li><a href="' + api.fileUrl(a.id) + '">' + icon("clip", 14) + " " + esc(a.filename) + '</a><span class="adm-muted adm-small">' + bytes(a.size) + "</span></li>";
              }).join("") + "</ul>") +
          "</section>" +
          "<section><h3>Activity</h3>" +
            '<form class="adm-note-form" id="note-form">' +
              '<textarea id="note" placeholder="Add an internal note — call summary, next step…" rows="3" maxlength="4000"></textarea>' +
              '<button class="adm-btn primary" id="note-btn"' + (D.busy || !D.note.trim() ? " disabled" : "") + ">Add note</button>" +
            "</form>" +
            '<ol class="adm-timeline">' + D.data.events.map(function (ev) {
              return '<li class="ev-' + esc(ev.type) + '"><div>' + esc(ev.body) + '</div><time class="adm-muted adm-small" datetime="' + esc(ev.created_at) + '">' + esc(dtf.format(new Date(ev.created_at))) + "</time></li>";
            }).join("") + "</ol>" +
          "</section>" +
          '<section class="adm-danger">' +
            (D.confirmDelete
              ? '<div class="adm-confirm"><span>Delete this lead and its files permanently? This can\'t be undone.</span><div class="adm-actions">' +
                  '<button class="adm-btn danger" id="del-yes"' + dis + ">Delete permanently</button>" +
                  '<button class="adm-btn" id="del-no">Cancel</button></div></div>'
              : '<button class="adm-btn ghost-danger" id="del-ask">' + icon("trash", 15) + " Delete lead</button>") +
          "</section>" +
        "</div>";
    }
    html += "</aside>";
    root.innerHTML = html;

    var id = D.id;
    document.getElementById("scrim").addEventListener("click", closeDrawer);
    document.getElementById("drawer-close").addEventListener("click", closeDrawer);
    if (!lead) return;

    document.getElementById("sel-status").addEventListener("change", function (e) { var v = e.target.value; mutate(function () { return api.update(id, { status: v }); }); });
    document.getElementById("sel-prio").addEventListener("change", function (e) { var v = e.target.value; mutate(function () { return api.update(id, { priority: v }); }); });

    var note = document.getElementById("note"), noteBtn = document.getElementById("note-btn");
    note.value = D.note;
    note.addEventListener("input", function () { D.note = note.value; noteBtn.disabled = D.busy || !note.value.trim(); });
    document.getElementById("note-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var text = note.value;
      if (!text.trim()) return;
      mutate(function () { return api.addNote(id, text).then(function (r) { if (D) D.note = ""; return r; }); });
    });

    var ask = document.getElementById("del-ask");
    if (ask) ask.addEventListener("click", function () { D.confirmDelete = true; renderDrawer(); });
    var no = document.getElementById("del-no");
    if (no) no.addEventListener("click", function () { D.confirmDelete = false; renderDrawer(); });
    var yes = document.getElementById("del-yes");
    if (yes) yes.addEventListener("click", function () {
      mutate(function () { return api.remove(id).then(function () { closeDrawer(); }); });
    });
  }

  /* ================================================================== */
  /*  Boot                                                               */
  /* ================================================================== */
  api.me().then(function (r) { if (r.authenticated) showDashboard(); else showLogin(); })
    .catch(function () { showLogin(); });
})();
