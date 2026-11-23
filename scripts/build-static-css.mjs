// Compiles the Tailwind classes used by the plain-HTML pages into ordinary CSS files,
// so the static site ships no Tailwind runtime.
//   node scripts/build-static-css.mjs
// Output:
//   static/work/tw.css   – classes used by the portfolio demo pages (static/work/*.html|js)
//   static/admin/tw.css  – classes used by the admin dashboard (static/admin/*.html|js)
import { compile, optimize } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function build(dir) {
  const base = resolve(root, "static", dir);
  if (!existsSync(base)) return;
  const input = '@import "tailwindcss";';
  const compiler = await compile(input, { base, onDependency: () => {} });
  const scanner = new Scanner({ sources: [{ base, pattern: "**/*.{html,js}", negated: false }] });
  const candidates = scanner.scan();
  const css = compiler.build(candidates);
  const { code } = optimize(css, { minify: true });
  const out = resolve(base, "tw.css");
  writeFileSync(out, code);
  console.log(`static/${dir}/tw.css  ${(code.length / 1024).toFixed(1)} KB  (${candidates.length} candidates)`);
}

await build("work");
await build("admin");
