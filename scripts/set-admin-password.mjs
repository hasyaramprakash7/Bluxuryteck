#!/usr/bin/env node
// Sets the /admin password on Cloudflare without ever storing it in plain text.
// Prompts for the password (hidden), hashes it with salted PBKDF2-SHA256 and
// saves only the hash as the ADMIN_PASSWORD_HASH Worker secret.
//
//   npm run set-admin-password
import { spawn } from "node:child_process";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import readline from "node:readline";

const ITERATIONS = 100_000; // Cloudflare Workers' PBKDF2 maximum
const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.startsWith(question)) rl.output.write(question);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

const pw = await askHidden("New admin password: ");
if (pw.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}
if ((await askHidden("Repeat password: ")) !== pw) {
  console.error("Passwords don't match. Nothing was changed.");
  process.exit(1);
}

const salt = randomBytes(16);
const hash = pbkdf2Sync(pw, salt, ITERATIONS, 32, "sha256");
const stored = `pbkdf2-sha256$${ITERATIONS}$${b64url(salt)}$${b64url(hash)}`;

console.log("Saving hash to Cloudflare as ADMIN_PASSWORD_HASH...");
// NODE_USE_SYSTEM_CA: trust the Windows certificate store, so wrangler can reach
// Cloudflare when antivirus/VPN software inspects HTTPS ("fetch failed" otherwise).
const child = spawn("npx wrangler secret put ADMIN_PASSWORD_HASH", {
  stdio: ["pipe", "inherit", "inherit"],
  shell: true,
  env: { ...process.env, NODE_USE_SYSTEM_CA: "1" },
});
child.stdin.end(stored);
child.on("exit", (code) => {
  if (code === 0) console.log("Done. Sign in at https://bluxurytech.com/admin with the new password.");
  process.exit(code ?? 1);
});
