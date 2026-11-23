/* Shared "project viewer" chrome for every demo page in /work/.
   Adds the floating "← Portfolio" button and the project badge, exactly like
   the React ProjectViewer did. Reads <body data-num data-title data-accent>. */
(function () {
  "use strict";
  var b = document.body;
  var num = b.getAttribute("data-num") || "";
  var title = b.getAttribute("data-title") || "";
  var accent = b.getAttribute("data-accent") || "#16A35A";

  var css = document.createElement("style");
  css.textContent =
    ".pv-back{position:fixed;left:20px;bottom:20px;z-index:2147483647;display:flex;align-items:center;gap:8px;" +
    "border-radius:999px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.85);padding:10px 16px;" +
    "font:600 11px/1 Manrope,system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.15em;text-transform:uppercase;" +
    "color:#fff;cursor:pointer;backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);transition:all .3s;text-decoration:none}" +
    ".pv-back:hover{transform:scale(1.05);background:#000}" +
    ".pv-back svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}" +
    ".pv-badge{position:fixed;right:20px;bottom:20px;z-index:2147483647;pointer-events:none;display:none;border-radius:999px;" +
    "border:1px solid rgba(255,255,255,.15);background:rgba(0,0,0,.7);padding:8px 16px;backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px)}" +
    ".pv-badge div{display:flex;align-items:center;gap:8px}" +
    ".pv-badge i{width:6px;height:6px;border-radius:999px}" +
    ".pv-badge span{font:10px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.2em;color:rgba(255,255,255,.7)}" +
    "@media (min-width:640px){.pv-badge{display:block}}";
  document.head.appendChild(css);

  var back = document.createElement("a");
  back.className = "pv-back";
  back.href = "/#portfolio";
  back.style.boxShadow = "0 12px 40px -10px " + accent + "55";
  back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>Portfolio';
  back.addEventListener("click", function (e) {
    // Came from our own portfolio? Go back so the browser restores the scroll position.
    var fromHere = document.referrer && document.referrer.indexOf(location.origin) === 0 && history.length > 1;
    if (fromHere) { e.preventDefault(); history.back(); }
  });

  var badge = document.createElement("div");
  badge.className = "pv-badge";
  badge.innerHTML = '<div><i></i><span></span></div>';
  badge.querySelector("i").style.background = accent;
  badge.querySelector("span").textContent = num + " · " + title;

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") back.click(); });

  function mount() { document.body.appendChild(back); document.body.appendChild(badge); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
