#!/usr/bin/env node
/**
 * A new private project on GitHub, for a student team. For the mentor, from the kit.
 *
 *   node project.mjs new client  <name> [--from <folder>] [--team user1,user2]        shows what it will do
 *   node project.mjs new product <name> [--from <folder>] [--team user1,user2] --go   does it
 *   node project.mjs invite <repo> user1,user2 [--go]
 *   node project.mjs protect <repo> [--trust | --reviews <app id>] [--busy] [--go]              put the rules on a project already there
 *        --trust: the team approves everything. --reviews: the project's Reviews page decides, through that GitHub App
 *        --busy: a pull request need not have the newest main in it. For a project whose owner pushes to main many times a day
 *   node project.mjs access                                                           who can see each private project
 *
 * --org picks another organization. Students are invited to one project, not to the organization, so each sees only its own.
 * Safe to run again: it skips what is done. It never deletes, never makes a project public, and never pushes over one.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf("--" + n); return i < 0 ? "" : args[i + 1] || ""; };
const GO = args.includes("--go"), ORG = opt("org") || "ai-foundry-byu", KIT = join(dirname(fileURLToPath(import.meta.url)), "..");
const stop = (m) => { console.error("STOP  " + m); process.exit(1); };
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 1 << 28, ...o }); return { ok: r.status === 0, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() }; };
const gh = (...a) => run("gh", a), api = (path, ...a) => gh("api", path, ...a);
const send = (method, path, body) => run("gh", ["api", "-X", method, path, "--input", "-"], { input: JSON.stringify(body) });
const people = (s) => s.split(",").map((x) => x.trim().replace(/^@/, "")).filter(Boolean);

/** A private project is only private if the organization does not open it to every member. */
function closed() {
  const r = api(`orgs/${ORG}`, "--jq", ".default_repository_permission");
  if (!r.ok) stop(`Could not read ${ORG}. Sign in as an owner: gh auth status`);
  if (r.out !== "none") stop(`Every member of ${ORG} can open every private project in it (base permission: ${r.out || "unknown"}).\n      Change it to "No permission" first: https://github.com/organizations/${ORG}/settings/member_privileges`);
}
function invite(repo, who) {
  for (const u of who) {
    if (!/^[A-Za-z0-9-]+$/.test(u)) stop(`"${u}" is not a GitHub username.`);
    const p = api(`users/${u}`, "--jq", '.login + " (" + (.name // "no name shown") + ")"');
    if (!p.ok) stop(`There is no GitHub user named ${u}.`);
    if (!GO) { console.log(`would invite ${p.out} to ${ORG}/${repo}, able to change code and not settings`); continue; }
    const r = send("PUT", `repos/${ORG}/${repo}/collaborators/${u}`, { permission: "push" });
    r.ok ? console.log(`ok    ${p.out} is invited: https://github.com/${ORG}/${repo}/invitations`) : stop(`Could not invite ${u}: ${r.err}`);
  }
}
/**
 * The rules on main: passing checks, and one person who is not the author. A new commit cancels the approval.
 * A file listed in CODEOWNERS needs that one approval to come from the mentor, unless --trust says the team approves everything.
 * With --reviews, the project's Reviews page decides who approves, and reports it as the "Foundry review" check. GitHub then asks
 * for no approval of its own, because it would ask for a person every time. Owners of the organization can skip all of it.
 */
const TRUST = args.includes("--trust"), PAGE = args.includes("--reviews") ? opt("reviews") : null;
if (PAGE !== null && !/^\d+$/.test(PAGE)) stop("--reviews needs the number of the GitHub App that reports the review, so nothing else can report it.");
if (TRUST && PAGE) stop("With a Reviews page, the trust switch is on that page. Use --reviews alone.");
const RULES = PAGE ? "a pull request, passing checks and an approval on the Reviews page" : `a pull request, passing checks and one approval${TRUST ? " from any teammate" : ", the mentor's for risky files"}`;
/** A version tag can put the app live, so with the trust switch off only an owner of the organization makes one. Nobody moves or removes one. */
function releases(repo) {
  const name = "Version tags", all = api(`repos/${repo}/rulesets`, "--jq", `.[] | select(.name == "${name}") | .id`), id = all.out.split("\n")[0];
  const body = { name, target: "tag", enforcement: "active", conditions: { ref_name: { include: ["refs/tags/v*"], exclude: [] } }, bypass_actors: [{ actor_id: 1, actor_type: "OrganizationAdmin", bypass_mode: "always" }], rules: [...(TRUST ? [] : [{ type: "creation" }]), { type: "update" }, { type: "deletion" }] };
  const r = send(id ? "PUT" : "POST", `repos/${repo}/rulesets${id ? "/" + id : ""}`, body);
  let on = {}; try { on = JSON.parse(api(`repos/${repo}/rulesets/${id || JSON.parse(r.out).id}`).out); } catch {}
  const kinds = (on.rules || []).map((x) => x.type), good = r.ok && on.enforcement === "active" && body.rules.every((x) => kinds.includes(x.type)) && kinds.includes("creation") === !TRUST;
  console.log(good ? `ok    version tags are protected: ${TRUST ? "the team makes them" : "only the mentor makes them"}, and nobody moves one` : `NOTE  version tags are NOT protected, so anyone who can change code can release: ${r.err || "GitHub kept something else"}`);
  return good;
}
function protect(repo) {
  const path = `repos/${repo}/branches/main/protection`, need = PAGE ? [{ context: "checks" }, { context: "Foundry review", app_id: +PAGE }] : [{ context: "checks" }];
  // GitHub takes one of these two lists. Only the second can say which app must report a check.
  const list = PAGE ? { checks: need } : { contexts: ["checks"] };
  const p = send("PUT", path, { required_status_checks: { strict: !args.includes("--busy"), ...list }, enforce_admins: false, required_pull_request_reviews: { required_approving_review_count: PAGE ? 0 : 1, require_code_owner_reviews: !PAGE && !TRUST, dismiss_stale_reviews: !PAGE }, restrictions: null, allow_force_pushes: false, allow_deletions: false });
  if (!p.ok) return console.log(/upgrade|403/i.test(p.err + p.out) ? `NOTE  main is NOT protected. ${ORG}'s GitHub plan does not allow it on private projects. It needs GitHub Team` : `NOTE  main is NOT protected: ${p.err}`), false;
  // Read it back. What GitHub kept is what counts.
  let on = {}; try { on = JSON.parse(api(path).out); } catch {}
  const v = on.required_pull_request_reviews, has = (c) => (!c.app_id && on.required_status_checks?.contexts?.includes(c.context)) || (on.required_status_checks?.checks || []).some((x) => x.context === c.context && (!c.app_id || x.app_id === c.app_id));
  const missing = Object.entries({
    "a pull request": !!v, ...(PAGE ? { "no second approval on GitHub": v?.required_approving_review_count === 0 } : {
      "one approval": v?.required_approving_review_count === 1, [TRUST ? "the team approving risky files" : "the mentor for risky files"]: !!v?.require_code_owner_reviews === !TRUST, "a new commit cancels the approval": v?.dismiss_stale_reviews }),
    ...Object.fromEntries(need.map((c) => [c.context === "checks" ? "passing checks" : "the Reviews page", has(c)])), "no rewriting history": on.allow_force_pushes?.enabled === false, "no deleting main": on.allow_deletions?.enabled === false,
  }).filter(([, ok]) => !ok).map(([k]) => k);
  const tags = releases(repo);
  console.log(missing.length ? `NOTE  main is only partly protected. Missing: ${missing.join(", ")}` : `ok    main is protected: ${RULES}`);
  return !missing.length && tags;
}

if (args[0] === "access") {
  const base = api(`orgs/${ORG}`, "--jq", ".default_repository_permission").out;
  console.log(`Every member of ${ORG}, on every private project: ${base === "none" ? "no access" : base || "could not be read"}\n`);
  const list = gh("repo", "list", ORG, "--visibility", "private", "--limit", "500", "--json", "name", "--jq", ".[].name");
  if (!list.ok) stop("Could not list the projects: " + list.err);
  for (const r of list.out.split("\n").filter(Boolean)) console.log(`${r}: ${api(`repos/${ORG}/${r}/collaborators`, "--paginate", "--jq", '.[] | .login + " (" + .role_name + ")"').out.split("\n").join(", ")}`);
} else if (args[0] === "invite" && args[2]) {
  closed(); invite(args[1], people(args[2]));
  if (!GO) console.log("\nNothing was changed. Add --go to do it.");
} else if (args[0] === "protect" && args[1]) {
  if (!/^[A-Za-z0-9._-]+$/.test(args[1])) stop("Give the project's name, without the organization.");
  if (!api(`repos/${ORG}/${args[1]}/branches/main`, "--jq", ".name").ok) stop(`${ORG}/${args[1]} has no main branch to protect.`);
  if (GO) { if (!protect(`${ORG}/${args[1]}`)) process.exit(1); }
  else console.log(`would require ${RULES} before anything reaches main in ${ORG}/${args[1]}\n\nNothing was changed. Add --go to do it.`);
} else if (args[0] === "new" && ["client", "product"].includes(args[1]) && args[2] && !args[2].startsWith("--")) {
  const slug = args[2].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), name = slug.startsWith(args[1] + "-") ? slug : `${args[1]}-${slug}`, repo = `${ORG}/${name}`, team = people(opt("team"));
  if (!slug) stop("Give the project a name.");
  const from = args.includes("--from") ? resolve(opt("from") || stop("--from needs a folder")) : "", git = (...a) => run("git", ["-C", from, ...a]);
  closed();
  const there = api(`repos/${repo}`, "--jq", ".visibility");
  if (there.ok && there.out !== "private") stop(`${repo} is already there, and it is ${there.out}.`);
  if (!there.ok && !/404|Not Found/i.test(there.err + there.out)) stop("Could not check GitHub: " + there.err);
  if (from) {
    if (!existsSync(join(from, ".git"))) stop(`${from} is not a git project.`);
    const branch = git("branch", "--show-current").out;
    if (!["main", "master"].includes(branch)) stop(`That folder is on the branch "${branch}", and what is there becomes main on GitHub, with no review. Switch to main first: git switch main. Then run this, and push "${branch}" as a pull request.`);
    if (git("status", "--porcelain").out) stop("There is work in that folder that is not committed. Commit it first.");
    const at = git("remote", "get-url", "origin").out;
    if (at && !at.replace(/\.git$/, "").toLowerCase().endsWith(`/${repo}`.toLowerCase()) && !at.replace(/\.git$/, "").toLowerCase().endsWith(`:${repo}`.toLowerCase())) stop(`That folder already belongs to ${at.replace(/\/\/[^@/]*@/, "//")}. To move that project, with its history and issues, use Transfer ownership in its GitHub settings.`);
    // The whole history goes to GitHub, so an old commit with a key in it counts.
    const k = run(process.execPath, [join(KIT, "student-build/files/scripts/checks.mjs"), "--keys", from]);
    if (!k.ok) stop("The history has a key or a .env file in it, so it was not sent:\n" + (k.err || k.out));
    console.log("ok    no keys or .env files in its history");
  }
  console.log(`${there.ok ? "ok    there already:" : GO ? "making" : "would make"} ${repo}, private`);
  if (!GO) { if (from) console.log(`would send ${basename(from)} and its history`); console.log(`would require ${RULES} before anything reaches main`); }
  else {
    if (!there.ok) { const r = gh("repo", "create", repo, "--private"); if (!r.ok) stop("GitHub did not make it: " + r.err); }
    if (api(`repos/${repo}`, "--jq", ".visibility").out !== "private") stop(`${repo} is not private. Nothing was sent to it.`);
    if (from) {
      if (!git("remote", "get-url", "origin").ok) git("remote", "add", "origin", `https://github.com/${repo}.git`);
      const r = git("push", "-u", "origin", "HEAD:main"); if (!r.ok) stop("The code did not go up: " + r.err);
      console.log("ok    the code is on GitHub");
      protect(repo);
    } else console.log("NOTE  it is empty. After the first push to main, run this again with --from to protect it");
  }
  invite(name, team);
  if (!GO) console.log("\nNothing was changed. Add --go to do it.");
  else console.log(`\nNext: /handoff in the project. Then send the team this, with the invitation link above:\n\nMac, in Terminal:\nbash -c "$(curl -fsSL https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.sh)" -- ${repo}\n\nWindows, in PowerShell:\n& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.ps1))) ${repo}`);
} else { console.error("See the top of this file: new client|product <name>, invite <repo> <people>, protect <repo>, access"); process.exit(1); }
