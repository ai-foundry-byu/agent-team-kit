#!/usr/bin/env node
/**
 * Put the student build pack into a project. Safe to run again: it updates
 * what nobody has edited and leaves the rest alone.
 *
 *   node student-build/install.mjs <project>          install or update
 *   node student-build/install.mjs <project> --only   also remove the kit's
 *        other skills (stage, promote, merge-worktree, ...), when unedited
 *   node student-build/install.mjs <project> --take release,fix-bug   use the pack's
 *        version of a skill the project already had under the same name
 *   node student-build/install.mjs <project> --check  say what is left to fill in
 *   node student-build/install.mjs <project> --checks only the checks (install.sh uses this)
 *
 * Works on Mac, Windows and Linux. Never commits, never touches app code.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { relink } from "./relink.mjs";

const PACK = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.join(PACK, "..");
const args = process.argv.slice(2);
const target = path.resolve(args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--take") || ".");
const at = (...p) => path.join(target, ...p);
const read = (f) => fs.readFileSync(f, "utf8");
const has = (f) => fs.existsSync(f);
const say = (tag, m) => console.log(`${tag.padEnd(5)} ${m}`);
if (!has(at(".git"))) { console.error(`${target} is not a git project.`); process.exit(1); }
if (path.resolve(KIT) === target) { console.error("That is the kit itself."); process.exit(1); }

const pack = JSON.parse(read(path.join(PACK, "pack.json")));
const RECORD = at(".student-build.json");
const old = has(RECORD) ? JSON.parse(read(RECORD)) : { files: {} };
const files = {};
const hash = (s) => createHash("sha256").update(s.replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);
/** The same file, whatever its links point to: relink.mjs changes only those. */
const loose = (s) => hash(s.replace(/\]\([^)\s]*\)/g, "]()"));
const kept = [], gone = [];
const git = (...a) => { try { return execFileSync("git", ["-C", target, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };

/** The kit's parts for one person running many agents on one main. */
const SOLO = ["bootstrap.sh", "worktree-commands.sh", ...["bash-guard.mjs", "bash-guard.sh", "dev-port.mjs", "session-release.mjs"].map((f) => "scripts/hooks/" + f)];
const willExist = (r) => has(at(r)) || pack.docs.some((d) => r === `docs/${d}`) || [...pack.skills, ...pack.packSkills].some((s) => new RegExp(`^\\.(claude|agents)/skills/${s}/`).test(r));
/** The folder that holds the app, when it is not at the top. "" when it is, or when there is no telling. */
const apps = () => git("ls-files", "--", "*/package.json").split("\n").filter((f) => f && f.split("/").length < 4 && !/node_modules|(^|\/)\./.test(f)).map((f) => path.posix.dirname(f)).filter((d) => JSON.parse(read(at(d, "package.json"))).scripts?.dev);
const WEB = /^(next|vite|nuxt|astro|@sveltejs\/kit|@remix-run\/|react-scripts|expo|express|fastify|hono)/;
function folder() {
  if (has(at("checks.json"))) { const f = JSON.parse(read(at("checks.json"))).folder; if (f) return f; }
  if (has(at("package.json"))) return "";
  const all = apps(), web = all.filter((d) => { const p = JSON.parse(read(at(d, "package.json"))); return Object.keys({ ...p.dependencies, ...p.devDependencies }).some((n) => WEB.test(n)); });
  return web.length === 1 ? web[0] : all.length === 1 ? all[0] : "";
}
const APP = folder(), inApp = (...p) => path.posix.join(APP || ".", ...p);
const pkgJson = () => (has(at("package.json")) ? JSON.parse(read(at("package.json"))) : {});
const nodeVersion = () => String(Math.max(22, ...[pkgJson(), APP ? JSON.parse(read(at(APP, "package.json"))) : {}].map((p) => +(/\d+/.exec(p.engines?.node || "") || [0])[0])));
const appName = () => pkgJson().name || path.basename(target);
/** One of those parts, edited in this project. */
const changed = (f) => has(at(f)) && hash(read(at(f))) !== hash(read(path.join(KIT, f.replace("scripts/hooks/", "hooks/scripts/"))));
/** Drop settings entries whose script --only just removed. */
function unhook() {
  const f = at(".claude/settings.json");
  if (!has(f)) return;
  const j = JSON.parse(read(f)), dead = SOLO.filter((s) => s.startsWith("scripts/hooks/") && !has(at(s)));
  for (const [ev, groups] of Object.entries(j.hooks || {})) {
    for (const g of groups) g.hooks = (g.hooks || []).filter((h) => !dead.some((d) => `${h.command} ${(h.args || []).join(" ")}`.includes(d)));
    j.hooks[ev] = groups.filter((g) => g.hooks.length);
    if (!j.hooks[ev].length) delete j.hooks[ev];
  }
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
}

/** Write a file unless the team has edited it since we last wrote it. */
function put(rel, text, { ours = [], once = false } = {}) {
  const f = at(rel);
  // Deleted here since we last wrote it: that was a decision, so leave it out.
  if (!has(f) && old.files[rel]) { files[rel] = old.files[rel]; gone.push(rel); return; }
  if (has(f)) {
    const now = read(f);
    if (hash(now) === hash(text)) { files[rel] = hash(text); return; }
    const known = old.files[rel] === hash(now) || ours.some((o) => loose(o) === loose(now));
    if (once || !known) { if (old.files[rel]) files[rel] = old.files[rel]; if (!once) kept.push(rel); return; }
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  if (/\.githooks/.test(rel)) fs.chmodSync(f, 0o755);
  files[rel] = hash(text);
}
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));

function check() {
  const todo = [];
  for (const f of ["HANDOFF.md", "FOUNDATION.md"]) if (!has(at(f))) todo.push(`${f} is missing`);
  if (has(at("database.json")) && JSON.parse(read(at("database.json"))).start && !/db\.mjs run/.test(pkgJson().scripts?.dev || "")) todo.push('"npm run dev" does not start on the local database. The database skill, Setup step 5, says how');
  const reads = new Set([...git("grep", "-hoE", "env\\.[A-Z][A-Z0-9_]+", "--", "*.js", "*.jsx", "*.ts", "*.tsx", "*.mjs", "*.cjs", "*.svelte", "*.vue", ":!scripts", ":!.claude", ":!.agents").matchAll(/env\.(\w+)/g)].map((m) => m[1]));
  const sample = [".env.example", ".env.sample"].find((f) => has(at(f))), off = sample ? [...read(at(sample)).matchAll(/^#\s*([A-Z][A-Z0-9_]*)=(.*)$/gm)].filter((m) => !/#\s*optional\b/i.test(m[2])).map((m) => m[1]).filter((n) => reads.has(n)) : [];
  if (off.length) todo.push(`${sample}: the app reads ${off.join(", ")}. Take the # off each one the app cannot run without. For one it can, keep the # and end the line with "# optional"`);
  if (git("ls-files", "--", "supabase/*", "*/supabase/*.sql", "prisma/schema.prisma", "*/prisma/schema.prisma") && !has(at("database.json"))) todo.push("this app has a database and no database.json, so students have no local one. Run the database skill's setup, or if students do not need one, write database.json with blanks and say why in HANDOFF.md");
  if (has(at("HANDOFF.md")) && /<[A-Za-z][^>\n]*>/.test(read(at("HANDOFF.md")).replace(/<!--[\s\S]*?-->|<https?:[^>]*>|`[^`\n]*`/g, ""))) todo.push("HANDOFF.md still has <blanks>");
  if (has(at(".github/CODEOWNERS")) && read(at(".github/CODEOWNERS")).includes("REPLACE-WITH-MENTOR")) todo.push(".github/CODEOWNERS has no mentor");
  if (!has(at("checks.json")) || !JSON.parse(read(at("checks.json"))).run?.length) todo.push("checks.json has no commands, so nothing is tested");
  if (has(at("HANDOFF.md")) && !/trust switch:/i.test(read(at("HANDOFF.md")))) todo.push('HANDOFF.md has no "Trust switch" line. Copy it from the pack\'s (student-build/files/HANDOFF.md)');
  if (!has(at("package.json")) && apps().length > 1 && !APP) todo.push(`there is more than one app here (${apps().join(", ")}) and no package.json at the top. Add one whose "dev" starts the one the team works on, and "folder" in checks.json naming it`);
  for (const f of ["CLAUDE.md", "AGENTS.md"])
    if (has(at(f)) && read(at(f)).includes("## Concurrent agents on `main`")) todo.push(`${f} still tells agents to commit straight to main (the "Concurrent agents" section)`);
  for (const m of pack.notForStudents.memories) if (has(at(".claude/team-memory", m))) todo.push(`.claude/team-memory/${m} is for the mentor, not a student team`);
  if (has(at(".githooks/pre-push")) && !read(at(".githooks/pre-push")).includes("student-build:")) todo.push(".githooks/pre-push is an older one that lets anyone push to main. Replace it with the pack's (student-build/files/githooks/pre-push)");
  const edited = SOLO.filter(changed), solo = SOLO.filter((f) => has(at(f)) && !changed(f) && !(f.startsWith("scripts/hooks/") && edited.some((e) => e.startsWith("scripts/hooks/"))));
  if (edited.length) say("NOTE", `${edited.join(", ")} ${edited.length > 1 ? "were" : "was"} edited here and stay${edited.length > 1 ? "" : "s"}. Made for one person running many agents, so make sure it is only for the mentor`);
  if (solo.length) todo.push(`made for one person running many agents, not a team: ${solo.join(", ")}`);
  const extra = kitOnly();
  if (extra.length) todo.push(`skills not meant for students: ${extra.join(", ")}`);
  todo.forEach((t) => say("TODO", t));
  // Not wrong, but the team gets them too, so someone should decide.
  const own = has(at(".claude/skills")) ? fs.readdirSync(at(".claude/skills")).filter((s) => has(at(".claude/skills", s, "SKILL.md")) && ![...pack.skills, ...pack.packSkills].includes(s)) : [];
  if (own.length) say("LOOK", `this project's own skills go to the team: ${own.join(", ")}. Remove any that push, release, or reach live data or accounts`);
  if (has(at(".claude/settings.json"))) {
    let hooks = {}; try { hooks = JSON.parse(read(at(".claude/settings.json"))).hooks || {}; } catch {}
    const theirs = Object.entries(hooks).flatMap(([ev, gs]) => gs.flatMap((g) => (g.hooks || []).map((h) => `${ev}: ${[h.command, ...(h.args || [])].join(" ").slice(0, 100)}`))).filter((h) => !/student-guard\.mjs|foundry\.mjs/.test(h));
    if (theirs.length) say("LOOK", `.claude/settings.json runs this project's own commands on every student's computer:\n      ${theirs.join("\n      ")}`);
  }
  if (!todo.length) say("ok", "ready to hand over");
  return todo.length;
}
function kitOnly() {
  const mine = new Set([...pack.skills, ...pack.packSkills]);
  const d = at(".claude/skills");
  return has(d) ? fs.readdirSync(d).filter((s) => !mine.has(s) && has(path.join(KIT, "skills", s))) : [];
}
if (args.includes("--check")) process.exit(check() ? 1 : 0);
if (args.includes("--checks")) {
  put("scripts/checks.mjs", read(path.join(PACK, "files/scripts/checks.mjs")));
  detectChecks();
  process.exit(0);
}

// First, so that nothing below links to what this removes.
if (args.includes("--only")) {
  for (const s of kitOnly()) {
    const src = path.join(KIT, "skills", s), dst = at(".claude/skills", s);
    const same = walk(dst).every((f) => { const k = path.join(src, path.relative(dst, f)); return has(k) && loose(read(k)) === loose(read(f)); });
    if (same) { fs.rmSync(dst, { recursive: true }); say("ok", `removed the ${s} skill`); } else say("NOTE", `the ${s} skill differs from the kit's copy, so it stays. Delete it if nobody here changed it`);
  }

  // The hooks call each other, so one that was edited here keeps them all.
  const hooks = SOLO.filter((f) => f.startsWith("scripts/hooks/")), mine = hooks.filter(changed);
  if (mine.length) say("NOTE", `${mine.join(", ")} ${mine.length > 1 ? "were" : "was"} edited here, so ${hooks.filter((f) => has(at(f))).join(", ")} stay. They are made for one person running many agents. Make them run only for the mentor`);
  for (const f of SOLO.filter((f) => !(mine.length && hooks.includes(f)))) {
    if (changed(f)) say("NOTE", `${f} was edited here, so it stays. It is made for one person running many agents`); else fs.rmSync(at(f), { force: true });
  }
  unhook();
  // Links to what was just removed go to GitHub.
  for (const f of has(at("docs")) ? walk(at("docs")).filter((f) => f.endsWith(".md")) : []) {
    const now = read(f), next = now.replace(/\]\(\.\.\/\.claude\/(skills\/[^)\s]+)\)/g, (all, s) => (has(at(".claude", s.split("#")[0])) || !has(path.join(KIT, s.split("#")[0])) ? all : `](https://github.com/ai-foundry-byu/builder-consultant-harness/blob/main/${s})`));
    if (next !== now) fs.writeFileSync(f, next);
  }
}

// Skills: one copy where Claude Code looks, one where Codex looks.
const skills = [...pack.skills.map((s) => path.join(KIT, "skills", s)), ...pack.packSkills.map((s) => path.join(PACK, "skills", s))];
const take = args.includes("--take") ? (args[args.indexOf("--take") + 1] || "").split(",") : [], theirs = [];
for (const dir of skills) {
  const s = path.basename(dir), mine = at(".claude/skills", s, "SKILL.md"), rel0 = `.claude/skills/${s}/SKILL.md`;
  // A skill the project already had under this name. Half of each would be worse than either, so it is one or the other.
  const other = has(mine) && !old.files[rel0] && loose(read(mine)) !== loose(read(path.join(dir, "SKILL.md")));
  if (other && !take.includes(s)) { theirs.push(s); continue; }
  if (other) for (const home of [".claude/skills", ".agents/skills"]) { const d = at(home, s); if (fs.lstatSync(d, { throwIfNoEntry: false })) fs.rmSync(d, { recursive: true }); }
  for (const f of walk(dir)) {
    const src = read(f);
    const from = path.relative(KIT, f).split(path.sep).join("/");
    const rel = path.relative(dir, f).split(path.sep).join("/");
    for (const home of [".claude/skills", ".agents/skills"]) {
      const to = `${home}/${path.basename(dir)}/${rel}`;
      put(to, relink(src, from, to, willExist), { ours: [src] });
    }
  }
}
for (const d of pack.docs) { const src = read(path.join(KIT, "docs", d)); put(`docs/${d}`, relink(src, `docs/${d}`, `docs/${d}`, willExist), { ours: [src] }); }
for (const f of ["scripts/hooks/student-guard.mjs", "scripts/checks.mjs", "scripts/doctor.mjs", "scripts/keys.mjs", "scripts/foundry.mjs"]) put(f, read(path.join(PACK, "files", f)));
put(".github/workflows/checks.yml", read(path.join(PACK, "files/github/checks.yml")).replace("NODE_VERSION", nodeVersion()));
if (![".github/PULL_REQUEST_TEMPLATE.md", "PULL_REQUEST_TEMPLATE.md", "docs/pull_request_template.md"].some((f) => has(at(f)) && !old.files[".github/pull_request_template.md"]))
  put(".github/pull_request_template.md", read(path.join(PACK, "files/github/pull_request_template.md")));
if (["CODEOWNERS", "docs/CODEOWNERS"].some((f) => has(at(f)))) say("NOTE", "this project already has a CODEOWNERS file: add the mentor's folders to it by hand");
else put(".github/CODEOWNERS", read(path.join(PACK, "files/github/CODEOWNERS")), { once: true });
put("HANDOFF.md", read(path.join(PACK, "files/HANDOFF.md")), { once: true });
const inner = APP && [".env.example", ".env.sample"].map((f) => at(APP, f)).find(has);
if (!has(at(".env.sample"))) put(".env.example", inner ? `# The names of this app's keys. No values here: this file is on GitHub.\n# Your own copy, with values, is .env.local, here at the top of the project and not in ${APP}/. It never leaves your computer except\n# through: node scripts/keys.mjs share\n#\n# A line without a # is one the app cannot run without. For one it can, keep the # and end the line with "# optional".\n\n${read(inner)}` : read(path.join(PACK, "files/env.example")), { once: true });
put("foundry.json", '{\n  "note": "Client work: opens only with the Foundry\'s Claude account, through the foundry command. A project outside the AI Foundry can delete this file."\n}\n', { once: true });

// Lessons: add the missing ones, with their index lines.
const TM = ".claude/team-memory";
const lessons = [...pack.memories.map((m) => path.join(KIT, "memory-pack", m)), ...fs.readdirSync(path.join(PACK, "memories")).map((m) => path.join(PACK, "memories", m))];
// The full kit has more lessons than a student team gets, so drop the links to the ones left out.
const known = new Set(lessons.map((f) => path.basename(f, ".md"))), L = "\\[\\[[\\w-]+\\]\\]";
const onlyKnown = (s) => s.replace(new RegExp(`(\\s*\\(|\\s*\\bSee\\s+|,?\\s+(?:see|per)\\s+)(${L}(?:(?:,\\s*|\\s+and\\s+)${L})*)(\\)|\\.)?`, "g"), (all, lead, list, end = "") => {
  const keep = [...list.matchAll(/\[\[([\w-]+)\]\]/g)].map((m) => m[1]).filter((n) => known.has(n));
  if (keep.length) return keep.length === list.split("[[").length - 1 ? all : lead + keep.map((n) => `[[${n}]]`).join(", ") + end;
  return end === "." && !/See/.test(lead) ? "." : "";
});
let index = has(at(TM, "MEMORY.md")) ? read(at(TM, "MEMORY.md")) : "# What this team has learned\n\n";
for (const f of lessons) {
  const name = path.basename(f), text = onlyKnown(read(f));
  put(`${TM}/${name}`, text);
  if (has(at(TM, name)) && !index.includes(`(${name})`)) {
    const hook = (text.match(/^description:\s*"?(.*?)"?\s*$/m) || [, ""])[1];
    const title = name.replace(".md", "").replaceAll("-", " ");
    index = index.replace(/\n*$/, "\n") + (index.trim().split("\n").length === 1 ? "\n" : "") + `- [${title[0].toUpperCase()}${title.slice(1)}](${name}): ${hook}\n`;
  }
}
fs.writeFileSync(at(TM, "MEMORY.md"), index);

// Instructions: AGENTS.md holds them, CLAUDE.md points to it.
const A = "<!-- student-build:start -->", Z = "<!-- student-build:end -->";
const block = `${A}\n${read(path.join(PACK, "files/AGENTS-section.md")).trim()}\n${Z}`;
const hadClaude = has(at("CLAUDE.md")) && !/^@AGENTS\.md\s*$/m.test(read(at("CLAUDE.md")).trim().split("\n")[0]);
let agents = has(at("AGENTS.md")) ? read(at("AGENTS.md")) : `# ${appName()}\n\n${hadClaude ? "This project's own instructions are in `CLAUDE.md`. Read that file too, before changing any code.\n\n" : ""}`;
agents = agents.includes(A) ? agents.slice(0, agents.indexOf(A)) + block + agents.slice(agents.indexOf(Z) + Z.length) : `${agents.trimEnd()}\n\n${block}\n`;
fs.writeFileSync(at("AGENTS.md"), agents);
const claude = has(at("CLAUDE.md")) ? read(at("CLAUDE.md")) : "";
if (!/^@AGENTS\.md\s*$/m.test(claude)) fs.writeFileSync(at("CLAUDE.md"), claude ? `${claude.trimEnd()}\n\n@AGENTS.md\n` : "@AGENTS.md\n");

// Hooks: merged into what is there, once.
function mergeHook(rel, entry, event = "PreToolUse", script = "student-guard.mjs") {
  const f = at(rel);
  let j = {};
  if (has(f)) { try { j = JSON.parse(read(f)); } catch { say("NOTE", `${rel} could not be read, so the guard was not added to it`); return; } }
  if (JSON.stringify(j).includes(script)) return;
  ((j.hooks ||= {})[event] ||= []).push(entry);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(j, null, 2) + "\n");
}
mergeHook(".claude/settings.json", { matcher: "Bash|PowerShell", hooks: [{ type: "command", command: "node", args: ["${CLAUDE_PROJECT_DIR}/scripts/hooks/student-guard.mjs"] }] });
mergeHook(".claude/settings.json", { hooks: [{ type: "command", command: "node", args: ["${CLAUDE_PROJECT_DIR}/scripts/foundry.mjs", "guard-project"] }] }, "UserPromptSubmit", "foundry.mjs");
mergeHook(".codex/hooks.json", { matcher: "^Bash$", hooks: [{ type: "command", command: 'node "$(git rev-parse --show-toplevel)/scripts/hooks/student-guard.mjs"', commandWindows: "node scripts/hooks/student-guard.mjs", statusMessage: "Checking the command" }] });

// The checks: detected once, then the team's to edit.
detectChecks();
function detectChecks() {
  if (has(at("checks.json"))) return;
  const c = { ...(APP ? { folder: APP } : {}), install: "", run: [], ci: [] }, inside = (f) => has(at(inApp(f)));
  if (inside("package.json")) {
    const s = JSON.parse(read(at(inApp("package.json")))).scripts || {};
    const pm = inside("pnpm-lock.yaml") ? "pnpm" : inside("yarn.lock") ? "yarn" : inside("bun.lock") || inside("bun.lockb") ? "bun" : "npm";
    c.install = { pnpm: "pnpm install --frozen-lockfile", yarn: "yarn install --frozen-lockfile", bun: "bun install --frozen-lockfile", npm: inside("package-lock.json") ? "npm ci" : "npm install" }[pm];
    const real = (n) => s[n] && !/no test specified/.test(s[n]) && !/--watch/.test(s[n]);
    const there = { npm: `npm --prefix ${APP}`, pnpm: `pnpm --dir ${APP}`, yarn: `yarn --cwd ${APP}`, bun: `bun --cwd ${APP}` }[pm], call = APP ? there : pm;
    if (APP) c.install = c.install.replace(pm, there);
    for (const n of [["typecheck", "check", "type-check"], ["lint"], ["test:unit", "test"]]) { const k = n.find(real); if (k === undefined || (/^test/.test(k) && Object.entries(s).some(([x, b]) => /^(type-?check|check|lint)$/.test(x) && c.run.some((y) => y.includes(` run ${x}`)) && /\b(vitest|jest|playwright|node --test|run test|npm test)\b/.test(b)))) continue; c.run.push(`${call} run ${k}${/^vitest( |$)/.test(s[k]) && !/ run\b/.test(s[k]) ? " -- --run" : ""}`); }
    if (inside("tsconfig.json") && !["typecheck", "check", "type-check"].some(real)) say("NOTE", `no script checks the types. Add "typecheck": "tsc --noEmit" to ${inApp("package.json")}, and "${call} run typecheck" to "run" in checks.json`);
    if (real("build")) c.ci.push(`${call} run build`);
  }
  fs.writeFileSync(at("checks.json"), JSON.stringify(c, null, 2) + "\n");
  if (APP) startFromTop(c);
  const left = inside("package.json") ? Object.entries(JSON.parse(read(at(inApp("package.json")))).scripts || {}).filter(([n, b]) => /^(check|verify|e2e|test)/.test(n) && !/--watch|no test specified/.test(b) && !c.run.concat(c.ci).some((y) => new RegExp(` run ${n}( |$)`).test(y))).map(([n]) => n) : [];
  if (left.length) say("NOTE", `package.json also has ${left.join(", ")}. If the checks above do not already cover ${left.length > 1 ? "them, add them" : "it, add it"} to checks.json: a quick one to "run", a slow one to "ci"`);
  say(c.run.length ? "ok" : "NOTE", c.run.length ? `checks.json will run: ${[...c.run, ...c.ci].join(", ")}` : "found no tests to run: fill in checks.json");
}

/** An app in a folder of its own still starts from the top, where the .env.local, the skills and the checks are. */
function startFromTop(c) {
  say("ok", `the app is in ${APP}/. "npm run dev" at the top starts it, and .env.local goes at the top`);
  if (has(at("package.json"))) return;
  const s = JSON.parse(read(at(APP, "package.json"))).scripts || {}, call = /^(\S+ \S+ \S+)/.exec(c.install)[1], db = has(at(APP, "supabase")) || has(at(APP, "prisma")) || has(at("supabase"));
  const scripts = Object.fromEntries(["dev", "build", "test", "lint", "typecheck"].filter((n) => s[n]).map((n) => [n, `${n === "dev" && db ? "node .claude/skills/database/db.mjs run " : ""}${call} run ${n}${/^npm /.test(call) ? " --" : ""}`]));
  fs.writeFileSync(at("package.json"), JSON.stringify({ name: path.basename(target).toLowerCase().replace(/[^a-z0-9-]+/g, "-"), private: true, description: `Starts the app in ${APP}/ from the top of the project. Its packages are in ${APP}/package.json.`, scripts }, null, 2) + "\n");
}

// Git's own hook, for people and tools the agent hooks do not cover.
const hp = git("config", "--get", "core.hooksPath");
if ((hp && hp !== ".githooks") || has(at(".husky"))) say("NOTE", `this project already runs git hooks from ${hp || ".husky"}: add "node scripts/checks.mjs" to its pre-push`);
else {
  put(".githooks/pre-push", read(path.join(PACK, "files/githooks/pre-push")), { ours: [read(path.join(KIT, "hooks/githooks/pre-push"))] });
  git("config", "core.hooksPath", ".githooks");
  git("add", "--chmod=+x", ".githooks/pre-push");
}

// Line endings and sharing rules.
const add = (rel, lines) => { const now = has(at(rel)) ? read(at(rel)) : ""; const want = lines.filter((l) => !now.split(/\r?\n/).includes(l)); if (want.length) fs.writeFileSync(at(rel), (now ? now.trimEnd() + "\n" : "") + want.join("\n") + "\n"); };
add(".gitattributes", [".githooks/* text eol=lf"]);
add(".gitignore", [".env", ".env.*", "!.env.example", "!.env.sample", ".claude/settings.local.json", ".mockups/", ".specs/", ".bugs/", ".tours/", ".review/"]);
if (git("check-ignore", "--no-index", ".env.example")) fs.appendFileSync(at(".gitignore"), "!.env.example\n"); // The last rule wins, so the exception goes after the rule.
const probe = [".claude/settings.json", ".claude/skills/onboard/SKILL.md", `${TM}/MEMORY.md`, ".student-build.json", ".agents/skills/onboard/SKILL.md", ".codex/hooks.json"].filter((f) => git("check-ignore", "--no-index", f));
if (probe.length) say("NOTE", `.gitignore hides ${probe.join(", ")} from the team. Change the rule that covers it (for example ".claude/" to ".claude/*" with "!.claude/skills/")`);

gone.length && say("NOTE", `left out, because they were deleted here: ${gone.join(", ")}`);
for (const [rel, h] of Object.entries(old.files)) if (!files[rel] && has(at(rel)) && hash(read(at(rel))) === h) files[rel] = h;
fs.writeFileSync(RECORD, JSON.stringify({ version: pack.version, files }, null, 2) + "\n");
if (theirs.length) say("KEPT", `this project already had its own ${theirs.join(", ")}, so the pack's ${theirs.length > 1 ? "were" : "was"} not added. The team's flow needs the pack's: run this again with --take ${theirs.join(",")}. Move anything true only of this app into CLAUDE.md first`);
kept.forEach((k) => say("KEPT", `${k} differs from the pack's, so it was left alone. Compare the two`));
say("ok", `student build pack ${pack.version} is in ${target}`);
console.log("\nStill to do:");
check();
