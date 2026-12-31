#!/usr/bin/env node
/**
 * The one set of checks, run before a push and by GitHub on every pull request.
 *
 *   node scripts/checks.mjs        the "run" commands in checks.json
 *   node scripts/checks.mjs --ci   install first, then "run", then "ci". On a laptop it installs only if the packages changed
 *   node scripts/checks.mjs --pushing <commit>...   what the pre-push hook runs: looks for keys in those commits
 *   node scripts/checks.mjs --keys <folder>   only look for keys, in a project's whole history
 *
 * Also refuses a committed .env file and anything shaped like a real key.
 */
import { readFileSync, existsSync, statSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const only = process.argv[2] === "--keys";
const root = only ? resolve(process.argv[3] || ".") : join(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const ci = process.argv.includes("--ci"), heads = process.argv[2] === "--pushing" ? process.argv.slice(3).filter((s) => /^[0-9a-f]{40,64}$/.test(s)) : ["HEAD"];
if (!heads.length) heads.push("HEAD");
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

const env = (only ? git("log", "HEAD", "--name-only", "--format=") : [git("ls-files"), ...heads.map((h) => git("ls-tree", "-r", "--name-only", h))].join("\n")).split("\n").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.(example|sample|template)$/.test(f));
if (env.length && only) fail(`${[...new Set(env)].join(", ")} is in the history. Taking it out of the newest version is not enough: replace every key it held, and start the project from a fresh copy without the old history.`);
if (env.length) fail(`${[...new Set(env)].join(", ")} is in git. Remove it (git rm --cached <file>), add it to .gitignore, and replace every key it held.`);

const KEY = [
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/, /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}/, /\bsk_live_[A-Za-z0-9]{16,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bAKIA[0-9A-Z]{16}\b/, /\bxox[abpr]-[A-Za-z0-9-]{20,}/,
  /\bsb_secret_[A-Za-z0-9_-]{20,}/, /\bAIza[0-9A-Za-z_-]{35}\b/, /\brk_live_[A-Za-z0-9]{16,}/, /\bre_[A-Za-z0-9]{8}_[A-Za-z0-9]{20,}/,
  /\bpostgres(?:ql)?:\/\/[^:\s]+:[A-Za-z0-9%!_.-]{10,}@[\w.-]+\.supabase\.(?:co|com)\b/,
];
/** Supabase's older admin key looks like its public one, and says which it is inside. The local one is the same for everybody. */
const admin = (line) => [...line.matchAll(/\beyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)].some((m) => { try { const j = JSON.parse(Buffer.from(m[1], "base64url")); return j.role === "service_role" && j.iss !== "supabase-demo"; } catch { return false; } });
const base = !only && ["origin/main", "origin/master"].find((b) => git("rev-parse", "--verify", b).trim());
let file = "";
for (const head of heads) for (const line of git("log", "-p", "--no-color", "--unified=0", base ? `${base}..${head}` : head).split("\n")) {
  if (line.startsWith("+++ ")) file = line.slice(6);
  else if (line.startsWith("+") && (KEY.some((k) => k.test(line)) || admin(line)))
    fail(`a commit adds something shaped like a real key, in ${file}. Tell your mentor, and replace the key first. Taking it out in a new commit is not enough, because the old commit still has it. On that branch:
  1. Take the key out of the file.
  2. git add that file
  3. git reset --soft ${base ? `$(git merge-base ${base} HEAD)` : "<the last commit without it>"}
  4. git commit
Steps 3 and 4 turn the branch's commits into one that never had it. If the branch was already on GitHub: git push --force-with-lease`);
}
console.log("ok  no keys or .env files in these commits");
if (only) process.exit(0);

if (!existsSync("checks.json")) fail("checks.json is missing.");
const c = JSON.parse(readFileSync("checks.json", "utf8"));
if (!c.run?.length) fail('checks.json has no "run" commands, so nothing was tested. Add the command that tests this app.');
// Installing again under a running app stops it, so a laptop does it only when the list of packages is newer than what is here.
const inApp = (f) => (c.folder ? c.folder + "/" : "") + f, when = (f) => (existsSync(f) ? statSync(f).mtimeMs : 0);
const fresh = !process.env.CI && when(inApp("package-lock.json")) > 0 && when(inApp("node_modules/.package-lock.json")) >= Math.max(when(inApp("package-lock.json")), when(inApp("package.json")));
const state = () => git("status", "--porcelain", "--untracked-files=no"), before = state();
for (const cmd of [...(ci && c.install && !fresh ? [c.install] : []), ...c.run, ...(ci ? c.ci || [] : [])]) {
  console.log(`\n>   ${cmd}`);
  const r = spawnSync(cmd, { shell: true, stdio: "inherit" });
  if (r.status !== 0) fail(`"${cmd}" failed. Read the first error above.`);
}
if (state() !== before) console.log(`\nNOTE  the checks themselves changed files that are in git. Leave these out of your commit, and tell your mentor, who can take them out of git:\n${state().split("\n").filter((l) => !before.split("\n").includes(l)).join("\n")}`);
console.log("\nok  every check passed");
