#!/usr/bin/env node
/**
 * The project's Reviews page, from the command line. A project has one when its foundry.json says so:
 *   { "reviews": "https://example.org/app" }     the page is at /reviews there, and its addresses at /api/reviews
 *
 *   node review.mjs where            "page <address>" or "github"
 *   node review.mjs key              save the key copied from the page. Reads the clipboard and never prints it
 *   node review.mjs read [number]    where this branch, or that change, stands: comments, answers and notes
 *   node review.mjs send <folder>    publish <folder>/review.json as a draft, and open it
 *   node review.mjs send <folder> --check   build it and say what would go. Sends nothing
 *
 * review.json holds what a person or an agent writes: title, changes, risk, screens, logic, schema, data, code, flags, checks, answers.
 * Its "files" are [{ "id": "ask-before", "path": "ask-before.png" }]. The repository, branch, commits and sizes are filled in here.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, resolve, sep } from "node:path";

const [cmd, ...rest] = process.argv.slice(2), arg = rest.find((a) => !a.startsWith("--"));
const stop = (m) => { console.error("STOP  " + m); process.exit(1); };
const out = (c, a) => { try { return execFileSync(c, a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const git = (...a) => out("git", a);
const top = git("rev-parse", "--show-toplevel") || stop("This is not a git project.");
let page = "";
if (existsSync(join(top, "foundry.json"))) try { page = String(JSON.parse(readFileSync(join(top, "foundry.json"), "utf8")).reviews || "").replace(/\/$/, ""); } catch { stop("foundry.json could not be read."); }
if (page && !/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:|\/|$))/.test(page)) stop("The reviews address in foundry.json must start with https://");
if (cmd === "where") { console.log(page ? `page ${page}/reviews` : "github"); process.exit(0); }
if (!["key", "read", "send"].includes(cmd)) stop("See the top of this file: where, key, read [number], send <folder>");
if (!page) stop('This project is reviewed on GitHub. foundry.json has no "reviews" address.');

// The key stays outside every project, and goes only to the site it was made on.
const dir = join(homedir(), ".claude-foundry"), store = join(dir, "review-key.json"), site = new URL(page).origin;
if (cmd === "key") {
  const copied = process.platform === "darwin" ? out("pbpaste", []) : process.platform === "win32" ? out("powershell.exe", ["-NoProfile", "-Command", "Get-Clipboard"]) : out("xclip", ["-o", "-selection", "clipboard"]) || out("wl-paste", []);
  const m = /^(?:FOUNDRY_REVIEW_KEY=)?(frev_[\w-]{40,})$/.exec(copied.trim());
  if (!m) stop(`The clipboard does not hold a review key. Open ${page}/reviews, click "Key for Claude Code", then Copy, and run this again.`);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(store, JSON.stringify({ site, FOUNDRY_REVIEW_KEY: m[1] }) + "\n", { mode: 0o600 });
  console.log("ok    the key is saved, outside every project");
  process.exit(0);
}
let key = process.env.FOUNDRY_REVIEW_KEY || "";
if (!key && existsSync(store)) { const k = JSON.parse(readFileSync(store, "utf8")); if (k.site === site) key = k.FOUNDRY_REVIEW_KEY; }
const needKey = () => key || stop(`No review key on this computer. The student opens ${page}/reviews, clicks "Key for Claude Code", then Copy. Then run: node ${process.argv[1]} key`);
async function api(path, body) {
  let r;
  try { r = await fetch(`${page}/api/reviews${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${needKey()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body), redirect: "error" }); } catch { stop(`Could not reach ${page}`); }
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok) stop(r.status === 401 ? "The page does not know this key. Make a new one there, copy it, and run: review.mjs key" : `${j.error || `The page answered ${r.status}`}`);
  return j;
}
const repo = (/[/:]([^/:]+\/[^/]+?)(?:\.git)?\/?$/.exec(git("config", "--get", "remote.origin.url")) || [])[1] || stop("This project has no address on GitHub.");
const branch = git("branch", "--show-current");

if (cmd === "read") {
  const b = arg ? out("gh", ["pr", "view", arg, "-R", repo, "--json", "headRefName", "--jq", ".headRefName"]) || stop(`Could not find change ${arg} in ${repo}.`) : branch;
  console.log(JSON.stringify(await api(`?repo=${encodeURIComponent(repo)}&branch=${encodeURIComponent(b)}`), null, 2));
} else {
  if (!arg || !existsSync(join(arg, "review.json"))) stop("Name the folder that holds review.json.");
  if (!branch || /^(main|master)$/.test(branch)) stop("This is main. Make a branch first: git switch -c <short-name>");
  if (git("status", "--porcelain")) stop("There is work here that is not committed. Commit it, or leave it out, first.");
  const commit = git("rev-parse", "HEAD");
  git("fetch", "-q", "origin");
  if (git("rev-parse", `origin/${branch}`) !== commit) stop(`GitHub does not have the newest commit yet. Run: git push -u origin ${branch}`);
  const base = git("merge-base", "origin/main", "HEAD") || stop("Could not find where this branch left main.");
  if (base === commit) stop("Nothing here is new. It is all in main.");
  let j; try { j = JSON.parse(readFileSync(join(arg, "review.json"), "utf8")); } catch (e) { stop(`review.json could not be read: ${e.message}`); }
  if (j.base && j.base !== base) stop("main moved after the before pictures were taken. Take them again at " + base.slice(0, 7) + ', and put that commit in "base".');
  const TYPE = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".html": "text/html" }, bytes = new Map(), root = resolve(arg);
  const files = (j.files || []).map((f) => {
    const at = resolve(root, String(f.path)), type = TYPE[extname(at).toLowerCase()];
    if (!at.startsWith(root + sep) || !existsSync(at)) stop(`${f.path} is not in ${arg}.`);
    if (!type) stop(`${f.path}: a picture is PNG, JPEG or WebP, and App logic is one HTML file.`);
    bytes.set(f.id, readFileSync(at));
    return { id: f.id, type, bytes: bytes.get(f.id).length, sha256: createHash("sha256").update(bytes.get(f.id)).digest("hex") };
  });
  const review = { ...j, format: 1, repo, branch, commit, base, files };
  if (rest.includes("--check")) { console.log(JSON.stringify(review, null, 2)); process.exit(0); }
  const up = await api("/upload", review);
  for (const f of up.files || []) {
    const mine = files.find((x) => x.id === f.id) || stop("The page asked for a file that is not in review.json.");
    const r = await fetch(new URL(f.url, page), { method: "PUT", headers: { "Content-Type": mine.type }, body: bytes.get(f.id) }).catch(() => null); // No key here: the address is the permission.
    if (!r?.ok) stop(`${f.id} did not arrive (${r?.status || "no answer"}). Run this again.`);
  }
  const done = await api("/finish", { upload: up.upload }), url = new URL(done.url, page).href;
  console.log(`ok    the draft is ready, and only its author can see it: ${url}`);
  if (new URL(url).origin === site && !process.env.CI) {
    const helper = join(top, "scripts/foundry.mjs");
    const [c, a] = existsSync(helper) && existsSync(join(dir, "foundry.mjs")) ? [process.execPath, [helper, "chrome", url]] : process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["explorer.exe", [url]] : ["xdg-open", [url]];
    spawn(c, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  }
}
