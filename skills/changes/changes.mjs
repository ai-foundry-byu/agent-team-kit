#!/usr/bin/env node
/**
 * Work out which of the five diffs a change needs, and later, whether the page
 * still describes the code.
 *
 *   node changes.mjs                          what changed since main, sorted by kind
 *   node changes.mjs --save changes/<name>    record what the page was made from
 *   node changes.mjs --still changes/<name> [commit]
 *                                             is that still the code, here or at that commit?
 *
 * --base <ref> compares with something other than main. Reads only git and the
 * project's files; --save writes one file, changes.json, in the folder named.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? (opt[argv[i].slice(2)] = argv[++i] ?? "") : rest.push(argv[i]);
const git = (...a) => execFileSync("git", ["-c", "core.quotepath=off", ...a], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).replace(/\n$/, "");
const tryGit = (...a) => { try { return git(...a); } catch { return null; } };
try { process.chdir(git("rev-parse", "--show-toplevel")); } catch { console.error("This is not a git project."); process.exit(1); }
const blobHere = (f) => (fs.existsSync(f) && fs.statSync(f).isFile() ? git("hash-object", "--", f) : null);

if ("still" in opt) {
  const file = path.join(opt.still, "changes.json");
  if (!fs.existsSync(file)) { console.error(`${file} is not there. Make the page again.`); process.exit(1); }
  const was = JSON.parse(fs.readFileSync(file, "utf8")), at = rest[0];
  if (at && !tryGit("rev-parse", "--verify", `${at}^{commit}`)) { console.error(`There is no commit ${at} here. Try git fetch.`); process.exit(1); }
  const now = (f) => (at ? tryGit("rev-parse", `${at}:${f}`) : blobHere(f));
  const moved = Object.entries(was.files).filter(([f, blob]) => now(f) !== blob).map(([f]) => f);
  // Before merging, a file the page never saw also makes it out of date.
  const extra = at ? [] : changed(was.base).map((c) => c.file).filter((f) => !(f in was.files));
  if (!moved.length && !extra.length) { console.log(`SAME  every file is as the page describes${at ? ` at ${at}` : ""}`); process.exit(0); }
  for (const f of moved) console.log(`DIFFERENT  ${f}`);
  for (const f of extra) console.log(`NEW        ${f}`);
  process.exit(2);
}

const main = ["origin/main", "main", "origin/master", "master"].find((r) => tryGit("rev-parse", "--verify", r));
const from = opt.base || main;
if (!from) { console.error("No main branch to compare with. Name one with --base."); process.exit(1); }
const base = tryGit("merge-base", from, "HEAD");
if (!base) { console.error(`Cannot compare with ${from}.`); process.exit(1); }

/** Every file that differs from `base`, saved or not, except the pages themselves. */
function changed(base) {
  const out = git("diff", "--no-renames", "--numstat", "-z", base).split("\0").filter(Boolean).map((l) => { const [a, d, ...f] = l.split("\t"); return { file: f.join("\t"), add: +a || 0, del: +d || 0 }; });
  for (const f of git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean)) out.push({ file: f, add: fs.readFileSync(f, "utf8").split("\n").length - 1, del: 0, untracked: true });
  return out.filter((c) => !/^(changes|receipts|\.review)\//.test(c.file));
}
const list = changed(base);
if (!list.length) { console.log(`Nothing has changed since ${from}.`); process.exit(0); }

const TEST = /(^|\/)(tests?|__tests__|e2e|fixtures)\/|\.(test|spec)\.\w+$/i, WORDS = /\.(md|mdx|txt)$/i;
const LOCK = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|poetry\.lock|uv\.lock|Gemfile\.lock)$/;
const MIGRATION = /(^|\/)(migrations?|migrate)\/|\.sql$|schema\.(prisma|rb|ts|js|py|sql)$/i;
const SCREEN = /\.(svelte|vue|tsx|jsx|astro|html|erb|hbs|ejs|css|scss|sass|less)$|(^|\/)(public|static)\/.*\.(svg|png|jpe?g|webp)$/i;
const CODE = /\.(m?[jt]sx?|cjs|py|rb|go|rs|java|kt|swift|php|cs|sh|svelte|vue)$/i;
const ROWS = /^\s*(update\s+[\w."]+\s+set|insert\s+into|delete\s+from|truncate|merge\s+into)\b|\bdrop\s+(table|column)\b/im;
// Many small apps keep their tables and pages in ordinary code files.
const TABLES = /\b(create\s+(unique\s+)?(table|index)|alter\s+table)\b/i, NEAR_TABLE = /\bcreate\s+table\b/i, COLUMN = /^\s*["'`]?\w+["'`]?\s+(text|integer|int|bigint|real|numeric|boolean|uuid|jsonb?|date|timestamp\w*|varchar|char|blob)\b(?!\s*[:=(]\s*[^)\d])/im;
const MARKUP = /<(a|b|body|button|dd|div|dl|dt|fieldset|footer|form|h[1-6]|header|img|input|label|li|main|nav|ol|option|p|section|select|small|span|strong|summary|svg|table|tbody|td|textarea|th|tr|ul)(\s[^<]*)?>/i;
// Code that sets what a page shows without any markup in the line.
const SHOWS = /\.(placeholder|textContent|innerText|innerHTML|ariaLabel|className|classList|style)\b|\bcreateElement\(/;
const RULES = /\b(create|alter|drop)\s+policy\b|row level security|^\s*(grant|revoke)\s/im;
const ACCESS = /(^|[/_.-])(auth\w*|permissions?|roles?|polic(y|ies)|middleware|session|login|sign-?in|access)([/_.-]|$)/i;
const OUTSIDE = /\b(sendMail|sendEmail|resend|twilio|stripe|webhook)\b|payment/i;

// The project's own list of files that need a named approver. The last matching line wins, as on GitHub.
const owners = ["CODEOWNERS", ".github/CODEOWNERS", "docs/CODEOWNERS"].filter((f) => fs.existsSync(f)).slice(-1)
  .flatMap((f) => fs.readFileSync(f, "utf8").split("\n")).map((l) => l.replace(/#.*/, "").trim().split(/\s+/)).filter((p) => p[0])
  .map(([p, ...who]) => {
    const deep = !p.replace(/\/$/, "").includes("/");
    const re = p.replace(/^\//, "").replace(/\/$/, "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\/|\*\*|\*|\?/g, (m) => ({ "**/": "(.*/)?", "**": ".*", "*": "[^/]*", "?": "[^/]" })[m]);
    return { re: new RegExp(`^${deep ? "(.*/)?" : ""}${re}${p.endsWith("/") ? "/" : "(/|$)"}`), who: p === "*" ? [] : who };
  });
const approver = (f) => owners.filter((o) => o.re.test(f)).at(-1)?.who.join(" ") || "";

const added = (c) => (c.untracked ? fs.readFileSync(c.file, "utf8") : git("diff", "--no-renames", "--unified=0", base, "--", c.file).split("\n").filter((l) => l[0] === "+" && !l.startsWith("+++")).map((l) => l.slice(1)).join("\n"));
const why = { screen: [], logic: [], schema: [], data: [], code: [] }, look = [];
for (const c of list) {
  why.code.push(c.file);
  // First, because the rules themselves are ordinary text files.
  if (approver(c.file)) look.push(`${c.file}: on the project's list of risky files (${approver(c.file)})`);
  else if (LOCK.test(c.file) && !list.some((x) => /(^|\/)package\.json$/.test(x.file))) look.push(`${c.file}: outside packages`);
  if (TEST.test(c.file) || WORDS.test(c.file) || LOCK.test(c.file)) continue;
  const text = c.add < 20000 ? added(c) : "";
  const code = CODE.test(c.file) && !SCREEN.test(c.file), whole = code && fs.existsSync(c.file) ? fs.readFileSync(c.file, "utf8") : "";
  const sql = MIGRATION.test(c.file) || (code && (TABLES.test(text) || (NEAR_TABLE.test(whole) && COLUMN.test(text))));
  if (sql) why.schema.push(c.file);
  if ((MIGRATION.test(c.file) && ROWS.test(text)) || /backfill|data-changes\//i.test(c.file)) why.data.push(c.file), look.push(`${c.file}: adds, changes or removes records`);
  if (SCREEN.test(c.file) || (code && (MARKUP.test(text) || SHOWS.test(text)))) why.screen.push(c.file);
  if (!MIGRATION.test(c.file) && CODE.test(c.file) && (!SCREEN.test(c.file) || /\b(fetch|onsubmit|action=|use server|mutate|insert|update|delete)\b/i.test(text))) why.logic.push(c.file);
  if (RULES.test(text) || ACCESS.test(c.file)) look.push(`${c.file}: who can see or do what`);
  if (OUTSIDE.test(text)) look.push(`${c.file}: money, or messages to real people`);
  if (/^(\.github|\.githooks)\//.test(c.file) || /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|Gemfile|go\.mod)$/.test(c.file)) look.push(`${c.file}: outside packages, or how the project is checked`);
}
const sum = (k) => list.reduce((n, c) => n + c[k], 0);
console.log(`${list.length} file${list.length === 1 ? "" : "s"} · +${sum("add")} −${sum("del")} · since ${from} (${base.slice(0, 7)})\n`);
for (const [k, f] of Object.entries(why)) console.log(`${(k === "logic" ? "app logic" : k).padEnd(9)} ${f.length ? `yes   ${f.slice(0, 6).join(", ")}${f.length > 6 ? `, and ${f.length - 6} more` : ""}` : "no"}`);
if (look.length) console.log(`\nCareful look\n${look.map((l) => `  ${l}`).join("\n")}`);
console.log("\nThis is sorted by file name and a few words in the code, so a no can be wrong. Read the change before you trust it.");

if ("save" in opt) {
  if (!opt.save) { console.error("Name the folder: --save changes/<name>"); process.exit(1); }
  fs.mkdirSync(opt.save, { recursive: true });
  const files = Object.fromEntries(list.map((c) => [c.file, blobHere(c.file)]));
  fs.writeFileSync(path.join(opt.save, "changes.json"), JSON.stringify({ base, head: git("rev-parse", "HEAD"), saved: new Date().toISOString().slice(0, 10), files }, null, 2) + "\n");
  console.log(`\nSaved ${path.join(opt.save, "changes.json")}`);
}
