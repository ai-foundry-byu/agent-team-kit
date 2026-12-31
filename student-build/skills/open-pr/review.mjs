#!/usr/bin/env node
/**
 * The project's Reviews page, from the command line. A project has one when its foundry.json says so:
 *   { "reviews": "https://example.org/app" }     the page is at /reviews there
 * Nobody needs a key. What is published goes to a temporary branch on GitHub, and the page's GitHub App takes it from there.
 * GitHub tells it which account pushed. "reviewsApp" names that App, if it is not "foundry-reviews".
 *
 *   node review.mjs where            "page <address>" or "github"
 *   node review.mjs read [number]    what the reviewer sent back about this branch, or that change
 *   node review.mjs send <folder>    publish <folder>/review.json as a draft, and open it
 *   node review.mjs send <folder> --check   build it and say what would go. Sends nothing
 *
 * review.json holds what a person or an agent writes: title, changes, risk, screens, logic, schema, data, code, flags, checks, answers.
 * Its "files" are [{ "id": "ask-before", "path": "ask-before.png" }]. The repository, branch, commits and sizes are filled in here.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join, resolve, sep } from "node:path";

const [cmd, ...rest] = process.argv.slice(2), arg = rest.find((a) => !a.startsWith("--"));
const stop = (m) => { console.error("STOP  " + m); process.exit(1); };
const out = (c, a) => { try { return execFileSync(c, a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const git = (...a) => out("git", a);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const top = git("rev-parse", "--show-toplevel") || stop("This is not a git project.");
let page = "", bot = "";
if (existsSync(join(top, "foundry.json"))) try { const f = JSON.parse(readFileSync(join(top, "foundry.json"), "utf8")); page = String(f.reviews || "").replace(/\/$/, ""); bot = `${f.reviewsApp || "foundry-reviews"}[bot]`; } catch { stop("foundry.json could not be read."); }
if (page && !/^(https:\/\/|http:\/\/((?:[\w-]+\.)?localhost|127\.0\.0\.1)(:|\/|$))/.test(page)) stop("The reviews address in foundry.json must start with https://");
if (cmd === "where") { console.log(page ? `page ${page}/reviews` : "github"); process.exit(0); }
if (!["read", "send"].includes(cmd)) stop("See the top of this file: where, read [number], send <folder>");
if (!page) stop('This project is reviewed on GitHub. foundry.json has no "reviews" address.');

// The same shapes the page refuses. Checked here first, because a key that reaches GitHub has to be replaced.
const KEYS = [/\bsk-ant-[\w-]{20,}/, /\bsk-(?!ant-)(?:proj-|svcacct-)?[\w-]{32,}/, /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{40,})/, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[\w-]{35}/, /\bxox[abprs]-[A-Za-z0-9-]{20,}/, /\b[sr]k_live_[A-Za-z0-9]{20,}/, /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/, /\bsb_secret_[\w-]{20,}/, /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/, /\bpostgres(?:ql)?:\/\/[^\s:@/]+:[^\s@/]+@(?!localhost|127\.0\.0\.1|\[::1\])/];
const noKeys = (where, s) => { if (KEYS.some((k) => k.test(s))) stop(`There is a real key in ${where}. Take it out and replace that key. Nothing was sent.`); };
const gh = (path, ...more) => { const r = spawnSync("gh", ["api", path, ...more], { encoding: "utf8", maxBuffer: 1 << 28 }); if (r.error) stop("GitHub's command line tool, gh, is not installed."); try { return r.status === 0 ? JSON.parse(r.stdout) : null; } catch { return null; } };
const repo = (/[/:]([^/:]+\/[^/]+?)(?:\.git)?\/?$/.exec(git("config", "--get", "remote.origin.url")) || [])[1] || stop("This project has no address on GitHub.");
const branch = git("branch", "--show-current");

if (cmd === "read") {
  const pull = JSON.parse(out("gh", ["pr", "view", ...(arg || branch ? [arg || branch] : []), "-R", repo, "--json", "number,state,headRefOid"]) || "null");
  if (!pull) { if (arg) stop(`Could not find change ${arg} in ${repo}.`); console.log(JSON.stringify({ review: null, why: "Nothing from this branch was sent for review yet. Notes on a draft are on its page: Copy for Claude carries them." }, null, 2)); process.exit(0); }
  // Only what the page's own App wrote. Nobody can sign up for a name that ends in [bot].
  const said = (gh(`repos/${repo}/issues/${pull.number}/comments?per_page=100`, "--paginate", "--slurp") || stop("GitHub did not give the comments. Try again.")).flat().filter((c) => c.user?.type === "Bot" && c.user.login === bot);
  const parts = said.flatMap((c) => [...c.body.matchAll(/<!-- review-feedback:1 (\S+) (\d+)\/(\d+) ([\w+/=]+) -->/g)]), last = parts.at(-1), mine = last ? parts.slice(-last[3]) : [];
  if (last && (mine.length !== +last[3] || mine.some((p, i) => p[1] !== last[1] || +p[2] !== i + 1))) stop(`Part of the review did not reach GitHub. Read it at ${page}/reviews`);
  const review = last ? JSON.parse(Buffer.from(mine.map((p) => p[4]).join(""), "base64").toString("utf8")) : { comments: [], overall: [] };
  console.log(JSON.stringify({ review: { number: pull.number, state: pull.state, ...review, ...(last && review.commit !== pull.headRefOid ? { note: "The branch has newer commits than the ones this review is about." } : {}) } }, null, 2));
} else {
  if (!arg || !existsSync(join(arg, "review.json"))) stop("Name the folder that holds review.json.");
  if (branch.startsWith("foundry-review/")) stop("Names that start with foundry-review/ are for published drafts. Rename this branch first: git branch -m <short-name>");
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
    if (!/^[a-z0-9][a-z0-9-]{0,59}$/.test(f.id)) stop(`${f.path}: its id is a short name in lower case, such as ask-before.`);
    bytes.set(f.id, readFileSync(at));
    if (type === "text/html") noKeys(f.path, String(bytes.get(f.id)));
    return { id: f.id, type, bytes: bytes.get(f.id).length, sha256: createHash("sha256").update(bytes.get(f.id)).digest("hex") };
  });
  const review = { ...j, format: 1, repo, branch, commit, base, files };
  noKeys("review.json", JSON.stringify(review));
  if (rest.includes("--check")) { console.log(JSON.stringify(review, null, 2)); process.exit(0); }
  // One commit with no history, made without touching this folder or its branch. vercel.json keeps a host from trying to put it live.
  const put = (args, input) => { const r = spawnSync("git", args, { input, maxBuffer: 1 << 28 }); if (r.status !== 0) stop(`git could not store the review: ${String(r.stderr).trim()}`); return String(r.stdout).trim(); };
  const blob = (b) => put(["hash-object", "-w", "--stdin"], b), tree = (rows) => put(["mktree"], rows.map(([kind, id, name]) => `${kind === "tree" ? "040000" : "100644"} ${kind} ${id}\t${name}\n`).join(""));
  const inside = tree([...bytes].map(([id, b]) => ["blob", blob(b), id]));
  const all = tree([...(bytes.size ? [["tree", inside, "files"]] : []), ["blob", blob(JSON.stringify(review)), "review.json"], ["blob", blob('{ "git": { "deploymentEnabled": false } }\n'), "vercel.json"]]);
  // The time makes each try a new commit, so an old answer is never taken for this one's.
  const sent = put(["commit-tree", all, "-m", `Review draft for ${branch}, ${new Date().toISOString()}`]), to = `refs/heads/foundry-review/${branch}`;
  // --no-verify: the project's checks are for its code, which was pushed and checked already. This commit holds none.
  const pushed = spawnSync("git", ["push", "--quiet", "--force", "--no-verify", "origin", `${sent}:${to}`], { encoding: "utf8" });
  if (pushed.status !== 0) stop(`GitHub did not take the draft: ${pushed.stderr.trim()}`);
  console.log("...   sent to GitHub. Waiting for the Reviews page");
  const until = Date.now() + Number(process.env.REVIEW_WAIT_SECONDS || 120) * 1000;
  let said;
  while (!said && Date.now() < until) {
    await wait(2000);
    said = gh(`repos/${repo}/commits/${sent}/check-runs?check_name=${encodeURIComponent("Foundry draft")}`)?.check_runs?.find((c) => c.status === "completed");
  }
  if (!said) stop(`The Reviews page has not answered. Nobody was sent anything, and it is safe to run this again. If it happens twice, tell your mentor that ${repo} may not be connected to the page.`);
  if (said.conclusion !== "success") stop(said.output?.summary || "The page refused this and did not say why.");
  const url = new URL(said.details_url, page).href, site = new URL(page).origin;
  console.log(`ok    the draft is ready, and only its author can see it: ${url}`);
  if (new URL(url).origin === site && !process.env.CI) {
    const helper = join(top, "scripts/foundry.mjs");
    const [c, a] = existsSync(helper) && existsSync(join(homedir(), ".claude-foundry", "foundry.mjs")) ? [process.execPath, [helper, "chrome", url]] : process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["explorer.exe", [url]] : ["xdg-open", [url]];
    spawn(c, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
  }
}
