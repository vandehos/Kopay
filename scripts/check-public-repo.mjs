// Pre-push guard for Kopay's public repo. Fails closed on anything that
// looks like a secret or a private-only file. Run before any public push:
//   node scripts/check-public-repo.mjs
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const skipDirs = new Set(["node_modules", "dist", ".git", ".vite", "coverage"]);
const forbiddenNames = [
  /^\.env($|\.(?!example$))/, /\.pem$/, /\.key$/, /\.p12$/, /\.pfx$/,
  /^id_(rsa|ed25519)/, /secret/i, /credential/i, /^wallet\.json$/, /keypair/i,
];
const secretPatterns = [
  [/VITE_[A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD|CREDENTIAL)/, "secret in a VITE_ variable (bundled into public JS)"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key block"],
  [/\b(sk|pk)_(live|test)_[A-Za-z0-9]{16,}/, "API secret key"],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}/, "GitHub token"],
  [/\bAKIA[0-9A-Z]{16}\b/, "AWS access key"],
  [/\b0x[0-9a-fA-F]{64}\b/, "64-hex value (possible private key) — verify manually"],
];
const textExt = /\.(ts|tsx|js|mjs|json|md|html|css|svg|txt|example|gitignore)$/i;
let problems = 0, scanned = 0;

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const rel = relative(root, path);
    if (statSync(path).isDirectory()) {
      if (!skipDirs.has(name)) walk(path);
      continue;
    }
    if (forbiddenNames.some((re) => re.test(name))) {
      console.error(`FORBIDDEN FILE: ${rel}`); problems++; continue;
    }
    if (!textExt.test(name) && name !== ".gitignore") continue;
    scanned++;
    const body = readFileSync(path, "utf8");
    for (const [re, label] of secretPatterns) {
      if (re.test(body)) { console.error(`SUSPECT: ${rel} — ${label}`); problems++; }
    }
  }
}
walk(root);
console.log(`Scanned ${scanned} text files.`);
if (problems) { console.error(`FAIL: ${problems} problem(s). Do not push.`); process.exit(1); }
console.log("OK: no secret patterns or forbidden files. Still read the file list whole before pushing.");
