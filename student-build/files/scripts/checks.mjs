#!/usr/bin/env node
/**
 * The one set of checks, run before a push and by GitHub on every pull request.
 *
 *   node scripts/checks.mjs        the "run" commands in checks.json
 *   node scripts/checks.mjs --ci   install first, then "run", then "ci"
 *   node scripts/checks.mjs --keys <folder>   only look for keys, in a project's whole history
 *
 * Also refuses a committed .env file and anything shaped like a real key.
 */
import { readFileSync, existsSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const only = process.argv[2] === "--keys";
const root = only ? resolve(process.argv[3] || ".") : join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const ci = process.argv.includes("--ci");
const fail = (m) => {
  console.error("\nSTOPPED: " + m);
  process.exit(1);
};
const git = (...a) => {
  try {
    return execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    // Reading everything has to mean everything. A history that cannot be read is not a clean one.
    if (only) fail(`could not read this project's history (git ${a[0]}).`);
    return "";
  }
};

const env = git(...(only ? ["log", "HEAD", "--name-only", "--format="] : ["ls-files"])).split("\n").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.(example|sample|template)$/.test(f));
if (env.length && only) fail(`${[...new Set(env)].join(", ")} is in the history. Taking it out of the newest version is not enough: replace every key it held, and start the project from a fresh copy without the old history.`);
if (env.length) fail(`${env.join(", ")} is in git. Remove it (git rm --cached <file>), add it to .gitignore, and replace every key it held.`);

const KEY = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/, /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}/, /\bsk_live_[A-Za-z0-9]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bxox[abpr]-[A-Za-z0-9-]{20,}/,
  /\bsb_secret_[A-Za-z0-9_-]{20,}/, /\bAIza[0-9A-Za-z_-]{35}\b/, /\brk_live_[A-Za-z0-9]{16,}/, /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}/,
  /\bpostgres(?:ql)?:\/\/[^:\s]+:[A-Za-z0-9%!_.-]{10,}@[\w.-]+\.supabase\.(?:co|com)\b/,
];
/** Supabase's older admin key looks like its public one, and says which it is inside. The local one is the same for everybody. */
const admin = (line) => [...line.matchAll(/\beyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)].some((m) => { try { const j = JSON.parse(Buffer.from(m[1], "base64url")); return j.role === "service_role" && j.iss !== "supabase-demo"; } catch { return false; } });
const base = !only && ["origin/main", "origin/master"].find((b) => git("rev-parse", "--verify", b).trim());
const range = base && git("merge-base", base, "HEAD").trim();
let file = "";
for (const line of git("log", "-p", "--no-color", "--unified=0", range ? `${range}..HEAD` : "HEAD").split("\n")) {
  if (line.startsWith("+++ ")) file = line.slice(6);
  else if (line.startsWith("+") && (KEY.some((k) => k.test(line)) || admin(line)))
    fail(`a commit adds something shaped like a real key, in ${file}. Tell your mentor, replace the key first, then take it out.`);
}
console.log("ok  no keys or .env files in these commits");
if (only) process.exit(0);

if (!existsSync("checks.json")) fail("checks.json is missing.");
const c = JSON.parse(readFileSync("checks.json", "utf8"));
if (!c.run?.length) fail('checks.json has no "run" commands, so nothing was tested. Add the command that tests this app.');
for (const cmd of [...(ci && c.install ? [c.install] : []), ...c.run, ...(ci ? c.ci || [] : [])]) {
  console.log(`\n>   ${cmd}`);
  const r = spawnSync(cmd, { shell: true, stdio: "inherit" });
  if (r.status !== 0) fail(`"${cmd}" failed. Read the first error above.`);
}
console.log("\nok  every check passed");
