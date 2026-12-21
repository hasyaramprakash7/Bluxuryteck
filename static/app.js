/* BLuxury Tech — static version of src/App.jsx (vanilla JS, no build step) */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- */
  /*  Config                                                          */
  /* ---------------------------------------------------------------- */
  var WHATSAPP_NUMBER = "917893828468";
  var CONTACT_EMAIL = "info@bluxurytech.com";
  // Each interactive project build is its own plain-HTML page in /work/.
  var DEMO_BASE = "work/";
  // Where the contact form posts. Same endpoint the React build uses (Cloudflare Worker).
  var LEADS_ENDPOINT = "/api/leads";

  var MAX_FILES = 3;
  var MAX_UPLOAD_MB = 10;
  var PREVIEW_W = 1280;
  var PREVIEW_H = 800;

  var PROJECTS = [
    // Titles and copy describe exactly what each demo shows (brand names are fictional concepts)
    { id: "ecomers", num: "01", title: "OKTA/9", subtitle: "360° product turntable", category: "E-commerce · Fashion",
      description: "Drag-to-rotate jacket turntable built from video frames, with detail hotspots, a size picker and an animated add-to-bag.",
      tags: ["Canvas", "E-commerce"], accent: "#0B6E3C", image: "assets/m2.webp" },
    { id: "ecomwomen", num: "02", title: "MAISON VELL", subtitle: "Spring Summer 2027", category: "Luxury · Fashion",
      description: "Drag, scroll or arrow through a depth-blurred runway of six looks, with a synced product rail and a rolling \"Look\" counter.",
      tags: ["Sprite sheet", "Motion"], accent: "#16A35A", image: "assets/m1.webp" },
    { id: "rk1", num: "03", title: "ZAPLINE", subtitle: "Trade smarter, faster, safer", category: "Fintech · Trading",
      description: "Launch page for an on-chain trading app: glowing horizon arc, star field and a full trading dashboard with KPIs and a sales chart.",
      tags: ["Canvas", "Dashboard UI"], accent: "#0B6E3C", image: "assets/m6.webp" },
    { id: "rk2", num: "04", title: "NIVAL", subtitle: "Cyberspace identity", category: "AI · Digital identity",
      description: "Avatar studio with a cursor spotlight that reveals the android's inner layer, five switchable identities and a staged intro.",
      tags: ["Canvas mask", "Motion"], accent: "#16A35A", image: "assets/m3.webp" },
    { id: "rk3", num: "05", title: "STUDIO A", subtitle: "Crafted digital experiences", category: "Creative agency",
      description: "Cinematic studio site with liquid-glass UI, a word-by-word blur-in headline and looping video backdrops across two sections.",
      tags: ["Video", "Glass UI"], accent: "#0B6E3C", image: "assets/m7.webp" },
    { id: "rk4", num: "06", title: "ECLIPSIO", subtitle: "Personal brand builder", category: "Creator · Brand",
      description: "Hero for a personal-brand website builder: a live eclipse video, glowing rim buttons and an endless logo marquee.",
      tags: ["Video", "Animation"], accent: "#5b3bd1", image: "assets/m4.webp" },
    { id: "rk5", num: "07", title: "APOGEE", subtitle: "Elevate your essential data", category: "Data · Analytics",
      description: "Analytics landing with a full-screen video hero, a glass revenue card and an animated 32-bar growth chart.",
      tags: ["Video", "Data viz"], accent: "#16A35A", image: "assets/m5.webp" }
  ];

  /* ---------------------------------------------------------------- */
  /*  Helpers                                                         */
  /* ---------------------------------------------------------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function waUrl(text) { return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text); }
  function gmailUrl(subject) {
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(CONTACT_EMAIL) +
      (subject ? "&su=" + encodeURIComponent(subject) : "");
  }
  function formatBytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Fill WhatsApp / Gmail links from data attributes
  $$("[data-wa]").forEach(function (a) { a.href = "https://wa.me/" + (a.getAttribute("data-wa-num") || WHATSAPP_NUMBER) + "?text=" + encodeURIComponent(a.getAttribute("data-wa")); });
  $$("[data-gmail]").forEach(function (a) { a.href = gmailUrl(a.getAttribute("data-gmail")); });
  $("#year").textContent = new Date().getFullYear();

  /* ---------------------------------------------------------------- */
  /*  Theme                                                           */
  /* ---------------------------------------------------------------- */
  var sceneColors = null; // set by the 3D scene once it starts
  function getTheme() { return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("blt-theme", theme); } catch (e) { /* ignore */ }
    $$("[data-theme-toggle]").forEach(function (b) {
      b.textContent = theme === "dark" ? b.getAttribute("data-label-light") : b.getAttribute("data-label-dark");
    });
    if (sceneColors) sceneColors();
  }
  applyTheme(getTheme());
  $$("[data-theme-toggle]").forEach(function (b) {
    b.addEventListener("click", function () { applyTheme(getTheme() === "dark" ? "light" : "dark"); });
  });

  /* ---------------------------------------------------------------- */
  /*  Mobile menu + smooth jumps                                      */
  /* ---------------------------------------------------------------- */
  var nav = $("#main-nav");
  var toggle = $("#menu-toggle");
  function setMenu(open) {
    nav.classList.toggle("open", open);
    toggle.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
  window.addEventListener("resize", function () { if (window.innerWidth > 900) setMenu(false); });
  document.addEventListener("mousedown", function (e) {
    if (nav.classList.contains("open") && !e.target.closest("header")) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) setMenu(false);
  });
  $$(".nav-extra a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });

  function jump(id) {
    setMenu(false);
    var target = document.getElementById(id);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $$("[data-jump]").forEach(function (node) {
    node.addEventListener("click", function (e) { e.preventDefault(); jump(node.getAttribute("data-jump")); });
  });
  $("[data-top]").addEventListener("click", function (e) {
    e.preventDefault(); setMenu(false); window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Hide the phone contact bar while the contact form is on screen
  var mCta = $("#m-cta");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      mCta.classList.toggle("hide", entries[0].isIntersecting);
    }, { threshold: 0.05 }).observe($("#audit"));
  }

  /* ---------------------------------------------------------------- */
  /*  Phone-only folds: services "see all" + tech stack toggle        */
  /* ---------------------------------------------------------------- */
  $("#svc-more").addEventListener("click", function () {
    $("#svc-grid").classList.remove("collapsed");
    this.hidden = true;
  });
  $("#stack-toggle").addEventListener("click", function () {
    var box = $("#stack-box");
    var open = box.classList.toggle("collapsed") === false;
    this.textContent = open ? "Hide" : "Show";
    this.setAttribute("aria-expanded", String(open));
  });

  /* ---------------------------------------------------------------- */
  /*  3D tilt cards                                                   */
  /* ---------------------------------------------------------------- */
  $$(".card.tilt").forEach(function (card) {
    card.addEventListener("mousemove", function (e) {
      if (reduceMotion) return;
      var r = card.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = "perspective(900px) rotateX(" + (-y * 8).toFixed(2) + "deg) rotateY(" + (x * 8).toFixed(2) + "deg) translateY(-4px)";
    });
    card.addEventListener("mouseleave", function () { card.style.transform = ""; });
  });

  /* ---------------------------------------------------------------- */
  /*  Portfolio cards                                                 */
  /* ---------------------------------------------------------------- */
  var ARROW_SVG = '<svg class="i" width="16" height="16" aria-hidden="true"><use href="#i-arrow-up-right"/></svg>';

  function openProject(p) {
    window.location.href = DEMO_BASE + p.id + ".html";
  }
  // Old deep links (bluxurytech.com/#ecomers) still open the right project
  function followProjectHash() {
    var hash = window.location.hash.replace(/^#/, "");
    for (var i = 0; i < PROJECTS.length; i++) {
      if (PROJECTS[i].id === hash) { window.location.replace(DEMO_BASE + hash + ".html"); return; }
    }
  }
  followProjectHash();
  window.addEventListener("hashchange", followProjectHash);

  function renderMedia(wrap, p) {
    // Shimmer while the screenshot loads
    var shimmer = el("div", "pf-shimmer-wrap");
    var glow = el("div", "glow");
    glow.style.background = "radial-gradient(circle at 30% 40%, " + p.accent + "33 0%, transparent 55%)";
    var bar = el("div", "pf-shimmer");
    bar.style.background = "linear-gradient(90deg, transparent 0%, " + p.accent + "22 50%, transparent 100%)";
    bar.style.backgroundSize = "200% 100%";
    shimmer.appendChild(glow);
    shimmer.appendChild(bar);
    wrap.insertBefore(shimmer, wrap.firstChild);

    var img = new Image();
    img.onload = function () {
      var media = el("div", "pf-media");
      media.style.backgroundImage = 'url("' + p.image + '")';
      // Tall screenshots slowly pan top → bottom on hover
      if (img.naturalHeight / img.naturalWidth > (PREVIEW_H / PREVIEW_W) * 1.1) media.classList.add("can-pan");
      wrap.replaceChild(media, shimmer);
    };
    img.onerror = function () {
      var fb = el("div", "pf-fallback");
      fb.style.background = "radial-gradient(circle at 50% 50%, " + p.accent + "24, var(--pf-media-bg) 72%)";
      var inner = el("div");
      var n = el("div", "n", p.num); n.style.color = p.accent;
      inner.appendChild(n);
      inner.appendChild(el("div", "t", p.title));
      inner.appendChild(el("div", "s", p.subtitle));
      fb.appendChild(inner);
      wrap.replaceChild(fb, shimmer);
    };
    img.src = p.image;
  }

  var gallery = $("#pf-gallery");
  PROJECTS.forEach(function (p, i) {
    var card = el("div", "pf-card");
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.setAttribute("aria-label", "Open " + p.title);
    card.style.animationDelay = i * 60 + "ms";

    var wrap = el("div", "pf-media-wrap");
    wrap.appendChild(el("span", "pf-num-badge", p.num));
    var arrow = el("span", "pf-arrow");
    arrow.style.borderColor = p.accent + "66";
    arrow.style.background = p.accent + "22";
    arrow.style.color = p.accent;
    arrow.innerHTML = ARROW_SVG;
    wrap.appendChild(arrow);
    renderMedia(wrap, p);

    var body = el("div", "pf-body");
    var head = el("div");
    var cat = el("div", "pf-cat", p.category); cat.style.color = p.accent;
    head.appendChild(cat);
    head.appendChild(el("h3", null, p.title));
    head.appendChild(el("p", "pf-sub", p.subtitle));
    body.appendChild(head);
    body.appendChild(el("p", "pf-desc", p.description));
    var tags = el("div", "pf-tags");
    p.tags.forEach(function (t) { tags.appendChild(el("span", "pf-tag-pill", t)); });
    body.appendChild(tags);

    card.appendChild(wrap);
    card.appendChild(body);

    card.addEventListener("click", function () { openProject(p); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openProject(p); }
    });
    ["mouseenter", "focus"].forEach(function (ev) { card.addEventListener(ev, function () { card.classList.add("engaged"); }); });
    ["mouseleave", "blur"].forEach(function (ev) { card.addEventListener(ev, function () { card.classList.remove("engaged"); }); });

    gallery.appendChild(card);
  });

  var moreBtn = $("#pf-more");
  if (PROJECTS.length > 3) {
    moreBtn.textContent = "See all " + PROJECTS.length + " projects";
    moreBtn.addEventListener("click", function () { gallery.classList.remove("collapsed"); moreBtn.hidden = true; });
  } else {
    moreBtn.hidden = true;
  }

  /* ---------------------------------------------------------------- */
  /*  Contact form                                                    */
  /* ---------------------------------------------------------------- */
  var form = $("#lead-form");
  var msg = $("#form-msg");
  var submitBtn = $("#submit-btn");
  var fileInput = $("#files");
  var fileList = $("#file-list");
  var fileHint = $("#file-hint");
  var okPanel = $("#lead-ok");
  var files = [];
  var submitting = false;

  function setMsg(text, isError) {
    msg.textContent = text;
    msg.classList.toggle("err", !!isError);
  }
  function setFieldErrors(errs) {
    $$("[data-err]", form).forEach(function (span) {
      var key = span.getAttribute("data-err");
      var text = errs[key];
      span.textContent = text || "";
      span.hidden = !text;
      var input = form.elements[key];
      if (input && input.setAttribute && key !== "files") {
        if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
      }
    });
  }
  function fieldError(key, text) {
    var span = $('[data-err="' + key + '"]', form);
    span.textContent = text || "";
    span.hidden = !text;
  }

  function renderFiles() {
    fileList.innerHTML = "";
    fileList.hidden = files.length === 0;
    files.forEach(function (f, i) {
      var li = el("li");
      li.appendChild(el("span", null, f.name + " · " + formatBytes(f.size)));
      var rm = el("button", null, "Remove");
      rm.type = "button";
      rm.addEventListener("click", function () { files.splice(i, 1); renderFiles(); });
      li.appendChild(rm);
      fileList.appendChild(li);
    });
    var full = files.length >= MAX_FILES;
    fileInput.disabled = full;
    fileHint.textContent = full
      ? "Maximum " + MAX_FILES + " files attached"
      : "RFP, spec, wireframes — PDF, Office, images or ZIP, up to " + MAX_UPLOAD_MB + " MB";
  }
  function addFiles(list) {
    var next = files.concat(Array.prototype.slice.call(list || [])).slice(0, MAX_FILES);
    var total = next.reduce(function (n, f) { return n + f.size; }, 0);
    if (total > MAX_UPLOAD_MB * 1024 * 1024) {
      fieldError("files", "Attachments must be " + MAX_UPLOAD_MB + " MB or less in total.");
      return;
    }
    fieldError("files", "");
    files = next;
    renderFiles();
  }
  fileInput.addEventListener("change", function () { addFiles(fileInput.files); fileInput.value = ""; });
  var drop = $("#file-drop");
  drop.addEventListener("dragover", function (e) { e.preventDefault(); });
  drop.addEventListener("drop", function (e) { e.preventDefault(); addFiles(e.dataTransfer.files); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (submitting) return;
    var name = form.elements.name.value.trim();
    var email = form.elements.email.value.trim();
    var errs = {};
    if (name.length < 2) errs.name = "Please enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Please enter a valid email address.";
    setFieldErrors(errs);
    if (Object.keys(errs).length) { setMsg("Please check the highlighted fields.", true); return; }

    var body = new FormData(form);
    body.delete("files");
    files.forEach(function (f) { body.append("files", f, f.name); });

    submitting = true;
    submitBtn.disabled = true;
    submitBtn.querySelector("span").textContent = "Sending…";
    setMsg("Sending your brief securely…", false);

    fetch(LEADS_ENDPOINT, { method: "POST", body: body })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok) {
            setFieldErrors(data.details || {});
            setMsg(data.error || "We couldn't send your brief. Please try again.", true);
            return;
          }
          showSuccess(data.ref, name);
        });
      })
      .catch(function () {
        setMsg("Network error — please check your connection, or message us on WhatsApp.", true);
      })
      .then(function () {
        submitting = false;
        submitBtn.disabled = false;
        submitBtn.querySelector("span").textContent = "Submit Project Brief";
      });
  });

  function showSuccess(ref, name) {
    $("#ok-name").textContent = name.split(" ")[0];
    $("#ok-ref").textContent = ref;
    $("#ok-mail").href = gmailUrl("Project brief " + ref);
    $("#ok-wa").href = waUrl("Hello BLuxury Tech, I just submitted a project brief (ref " + ref + ").");
    setMsg("", false);
    ["name", "company", "email", "phone", "notes"].forEach(function (k) { form.elements[k].value = ""; });
    files = [];
    renderFiles();
    form.hidden = true;
    okPanel.hidden = false;
  }
  $("#ok-again").addEventListener("click", function () { okPanel.hidden = true; form.hidden = false; });

  /* ---------------------------------------------------------------- */
  /*  Three.js background scene                                       */
  /* ---------------------------------------------------------------- */
  function startScene() {
    var canvas = $("#scene");
    var THREE = window.THREE;
    if (!THREE) { canvas.style.display = "none"; return; }
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true }); }
    catch (e) { canvas.style.display = "none"; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    var cv = function (n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); };

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.z = 7;
    var group = new THREE.Group();
    scene.add(group);

    var knotMat = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.9 });
    var knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.6, 0.4, 180, 24), knotMat);
    var coreMat = new THREE.MeshStandardMaterial({ flatShading: true, metalness: 0.7, roughness: 0.25 });
    var core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), coreMat);
    var ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.012, 8, 220), ringMat);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.01, 8, 220), ringMat);
    ring.rotation.x = Math.PI / 2.4;
    ring2.rotation.y = Math.PI / 2.6;
    group.add(knot, core, ring, ring2);

    var N = 700, pos = new Float32Array(N * 3);
    for (var i = 0; i < N; i++) {
      var r = 5 + Math.random() * 7, a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(b) * Math.cos(a);
      pos[i * 3 + 1] = r * Math.sin(b) * Math.sin(a);
      pos[i * 3 + 2] = r * Math.cos(b);
    }
    var pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    var pm = new THREE.PointsMaterial({ size: 0.035, transparent: true, opacity: 0.8 });
    var pts = new THREE.Points(pg, pm);
    scene.add(pts);

    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    var l1 = new THREE.PointLight(0x16a35a, 2.2, 30); l1.position.set(4, 3, 4);
    var l2 = new THREE.PointLight(0xffffff, 1.2, 30); l2.position.set(-4, -3, 3);
    scene.add(l1, l2);

    sceneColors = function () {
      var g = new THREE.Color(cv("--green")), f = new THREE.Color(cv("--fg"));
      knotMat.color.copy(g); ringMat.color.copy(f); pm.color.copy(g);
      coreMat.color.copy(f); l1.color.copy(g);
    };
    sceneColors();

    function size() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    size();

    var mx = 0, my = 0, target = 0, prog = 0, fade = 1;
    window.addEventListener("pointermove", function (e) {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    });
    // Phones: keep the shape sharp above the hero badge, fade it out from the badge down,
    // so the headline and paragraph sit on a clean background.
    var badge = document.querySelector(".hero .eyebrow");
    function fadeBelowBadge() {
      if (!badge || window.innerWidth > 900) {
        canvas.style.webkitMaskImage = canvas.style.maskImage = "";
        return;
      }
      var r = badge.getBoundingClientRect();
      var start = Math.round(r.top), end = Math.round(r.bottom + 40);
      var g = "linear-gradient(to bottom, #000 0px, #000 " + start + "px, transparent " + end + "px)";
      canvas.style.webkitMaskImage = g;
      canvas.style.maskImage = g;
    }
    window.addEventListener("resize", fadeBelowBadge);

    function onScroll() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      target = h > 0 ? window.scrollY / h : 0;
      // Keep the shape behind the hero only, so it never sits under body text
      var vh = window.innerHeight;
      // Faint enough on desktop that it never competes with headings and card text
      var floor = window.innerWidth <= 900 ? 0 : 0.06;
      var k = Math.min(1, Math.max(0, (window.scrollY - vh * 0.45) / (vh * 0.6)));
      fade = 1 - k * (1 - floor);
      canvas.style.opacity = fade.toFixed(3);
      canvas.style.visibility = fade === 0 ? "hidden" : "visible";
      fadeBelowBadge();
    }
    window.addEventListener("resize", size);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    function frame(t) {
      requestAnimationFrame(frame);
      if (fade === 0) return; // hidden: skip rendering to save battery
      prog += (target - prog) * 0.06;
      var wide = window.innerWidth > 900;
      // Phones: a smaller, crisp shape that sits in the space above the headline
      var s = wide ? 1 : 0.5;
      var spin = reduceMotion ? 0 : t * 0.00022;
      group.rotation.y = prog * Math.PI * 3 + spin + mx * 0.7;
      group.rotation.x = prog * 1.1 + my * 0.5;
      // Sit the shape in the right part of the screen, clear of the headline.
      // halfW = half the visible width at the group's depth; never closer in than the original 2.3.
      var halfW = Math.tan((camera.fov / 2) * Math.PI / 180) * camera.position.z * camera.aspect;
      group.position.x = wide ? Math.cos(prog * Math.PI * 3) * Math.max(2.3, halfW * 0.74) : 0;
      group.position.y = wide ? 0 : 2.45 - prog * 1.2;
      group.scale.setScalar(s * (1 + Math.sin(prog * Math.PI) * 0.25));
      camera.position.z = 7 + prog * 2.5;
      knot.rotation.z = reduceMotion ? 0 : t * 0.00012;
      core.rotation.x = reduceMotion ? 0 : t * 0.0004;
      core.rotation.y = reduceMotion ? 0 : t * 0.0006;
      pts.rotation.y = reduceMotion ? 0 : t * 0.00003;
      pts.rotation.x = prog * 0.6;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(frame);
  }
  startScene();
  // Live app inside a phone frame: draw it at phone size and scale it to fit the screen
  function fitLive() { document.querySelectorAll(".dev-screen[data-live]").forEach(function (box) { var f = box.querySelector("iframe"); if (!f || !box.clientWidth) return; var base = Number(box.getAttribute("data-live")) || 390, k = box.clientWidth / base; f.style.width = base + "px"; f.style.height = Math.round(box.clientHeight / k) + "px"; f.style.transform = "scale(" + k + ")"; }); }
  fitLive(); window.addEventListener("resize", fitLive); window.addEventListener("load", fitLive);

})();

/* Full phone screen with Back: Bluxury Social and the appointment booking page */
(function(){var ov=null,open=false,last=null,SOCIAL='https://bluxury-social-media.pages.dev/';
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}
function close(fromPop){if(!open)return;open=false;if(ov){ov.remove();ov=null}document.documentElement.classList.remove('pv-lock');if(!fromPop&&location.hash==='#phone-full')history.back();if(last&&last.focus)last.focus()}
function show(src,title,from){if(open)return;open=true;last=from||null;ov=document.createElement('div');ov.className='pv';ov.setAttribute('role','dialog');ov.setAttribute('aria-label',title);
ov.innerHTML='<div class="pv-phone"><div class="pv-bar"><button type="button" class="pv-back" aria-label="Back">&#8249; Back</button><b>'+esc(title)+'</b><a class="pv-ext" href="'+esc(src)+'" target="_blank" rel="noopener noreferrer">Open in tab</a></div><iframe class="pv-frame" src="'+esc(src)+'" title="'+esc(title)+'" allow="clipboard-write; camera; microphone" referrerpolicy="no-referrer"></iframe></div>';
document.body.appendChild(ov);document.documentElement.classList.add('pv-lock');
ov.querySelector('.pv-back').addEventListener('click',function(){close(false)});
ov.addEventListener('click',function(e){if(e.target===ov)close(false)});
history.pushState({pv:1},'','#phone-full')}
var sb=document.getElementById('pvOpen');if(sb)sb.addEventListener('click',function(){show(SOCIAL,'Bluxury Social',sb)});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="vendor-client-ai-booking"]');if(!a||a.closest('.pv'))return;if(e.metaKey||e.ctrlKey||e.shiftKey||e.button===1)return;e.preventDefault();show(a.href,'Book an appointment',a)});
document.addEventListener('keydown',function(e){if(e.key==='Escape')close(false)});
window.addEventListener('popstate',function(){if(open)close(true)});})();
