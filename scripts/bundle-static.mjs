// Assembles the plain-HTML site into pages/out-static for Cloudflare Pages.
//   static/         – the site (index, /work demo pages, /admin console)
//   public/         – shared extras (privacy page, robots, sitemap, headers, Google verification)
// pages/functions/ (the /api proxy to the Worker) is picked up by `wrangler pages deploy`
// because it runs from the pages/ folder.
import { rmSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "pages/out-static");

rmSync(out, { recursive: true, force: true });
cpSync(resolve(root, "static"), out, { recursive: true });
for (const f of ["_headers", "privacy.html", "robots.txt", "sitemap.xml", "googleb081b259cfb69e77.html", "favicon.svg"]) {
  cpSync(resolve(root, "public", f), resolve(out, f));
}

// The React build had hashed file names under /assets, so it could cache them forever.
// The static site's images keep fixed names, so cache them for a day instead.
// Also: always use HTTPS (HSTS, 6 months; subdomains not included so none can be locked out).
const headersPath = resolve(out, "_headers");
let headers = readFileSync(headersPath, "utf8")
  .replace(/\/assets\/\*\n\s+Cache-Control:[^\n]*/, "/assets/*\n  Cache-Control: public, max-age=86400");
if (!headers.includes("Strict-Transport-Security")) {
  headers = headers.replace(/^\/\*\n/m, "/*\n  Strict-Transport-Security: max-age=15552000\n");
}
writeFileSync(headersPath, headers);

// Cache-busting: browsers keep .css/.js for hours, so tag every local stylesheet/script
// link with a hash of the file's contents. A changed file gets a new URL and loads at once.
import { readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative, sep } from "node:path";

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? htmlFiles(p) : n.endsWith(".html") ? [p] : [];
  });
}
let tagged = 0;
for (const file of htmlFiles(out)) {
  const html = readFileSync(file, "utf8").replace(
    /(<(?:link|script)\b[^>]*?\b(?:href|src)=")([^"?#:]+\.(?:css|js))(")/g,
    (m, pre, url, post) => {
      const target = url.startsWith("/") ? join(out, url) : join(dirname(file), url);
      if (!relative(out, target).split(sep).every((s) => s !== "..")) return m;
      let v;
      try { v = createHash("sha256").update(readFileSync(target)).digest("hex").slice(0, 10); } catch { return m; }
      tagged++;
      return `${pre}${url}?v=${v}${post}`;
    }
  );
  writeFileSync(file, html);
}

console.log(`Bundled static site into pages/out-static (${tagged} asset links versioned)`);
