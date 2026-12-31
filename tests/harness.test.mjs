// The student pack, on this computer: install it in an empty project, then use what it installed.
//   node --test tests/harness.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, readFileSync, existsSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";

const kit = join(import.meta.dirname, ".."), base = realpathSync(mkdtempSync(join(tmpdir(), "harness ")));
const home = join(base, "home"), app = join(base, "my app");
for (const d of [join(home, "Downloads"), app]) mkdirSync(d, { recursive: true });
const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: join(home, ".gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
for (const k of Object.keys(env)) if (/DATABASE|SUPABASE|POSTGRES/i.test(k)) delete env[k];
// Nothing here takes a minute. Something waiting for a person is stopped, and named.
const run = (cmd, args, more = {}) => { const r = spawnSync(cmd, args, { cwd: app, env, encoding: "utf8", timeout: 60000, ...more }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") + (r.error?.code === "ETIMEDOUT" ? `\nTIMED OUT: ${cmd} ${args.join(" ")}` : "") }; };
const git = (...a) => { const r = run("git", a); assert.equal(r.code, 0, `git ${a.join(" ")}\n${r.out}`); return r.out.trim(); };
const node = (...a) => run(process.execPath, a);
const put = (f, t) => { mkdirSync(join(app, f, ".."), { recursive: true }); writeFileSync(join(app, f), t); };

test("the pack installs in a project whose folder has a space", () => {
  git("init", "-q", "-b", "main"); git("config", "user.name", "T"); git("config", "user.email", "t@example.com");
  git("remote", "add", "origin", "https://github.com/example/shop.git");
  put("package.json", '{"name":"shop","scripts":{"test":"node -e 0"}}');
  git("add", "-A"); git("commit", "-qm", "first");
  const r = node(join(kit, "student-build", "install.mjs"), app);
  assert.equal(r.code, 0, r.out);
  const { skills, packSkills } = JSON.parse(readFileSync(join(kit, "student-build", "pack.json"), "utf8"));
  for (const dir of [".claude/skills", ".agents/skills"]) assert.deepEqual(readdirSync(join(app, dir)).sort(), [...skills, ...packSkills].sort());
  for (const f of ["AGENTS.md", "HANDOFF.md", "scripts/doctor.mjs", "scripts/keys.mjs", ".githooks/pre-push"]) assert.ok(existsSync(join(app, f)), f);
  // The starter list of keys is there, asks nobody for anything yet, and reaches git without a value in it.
  const list = readFileSync(join(app, ".env.example"), "utf8"); assert.match(list, /^# OPENAI_API_KEY=$/m); assert.doesNotMatch(list, /^[^#\n]*\w+=/m); assert.doesNotMatch(list, /^# \w+=.+/m);
  put("ai.ts", "process.env.OPENAI_API_KEY"); git("add", "-A");
  assert.ok(git("ls-files").split("\n").includes(".env.example"));
  assert.match(node(join(kit, "student-build", "install.mjs"), app, "--check").out, /reads OPENAI_API_KEY\. Take the # off/);
  git("rm", "-qf", "ai.ts"); git("commit", "-qm", "pack", "--no-verify");
});

const guard = (command, tool = "Bash") => run(process.execPath, [join(app, "scripts/hooks/student-guard.mjs")], { input: JSON.stringify({ tool_name: tool, cwd: app, tool_input: { command } }) }).code;
test("the guard allows everyday work and stops the rest", () => {
  git("switch", "-qc", "feat");
  for (const c of ['git commit -m "never git push origin main"', "git push -u origin feat", "npx supabase db reset --local", "supabase db push --local", "supabase db push --dry-run --linked", "npx prisma migrate dev --name x"]) assert.equal(guard(c), 0, c);
  for (const c of ["git push origin main", "git push origin HEAD:main", "supabase db push", "npx supabase db push --linked", "supabase db reset --linked", "supabase stop --all --no-backup", "docker volume prune -f", 'psql "postgresql://a:b@db.x.supabase.co:5432/postgres" -c "select 1"', "git add .env.local -f"]) assert.equal(guard(c), 2, c);
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co:5432/postgres\r\nLOCAL_DB=postgresql://a:b@localhost:5432/postgres\r\n");
  assert.equal(guard('psql "$DATABASE_URL"'), 2); assert.equal(guard('psql "$LOCAL_DB"'), 0);
  assert.equal(guard("psql $env:DATABASE_URL", "PowerShell"), 2); assert.equal(guard("psql $env:LOCAL_DB", "PowerShell"), 0);
});

test("the pre-push check stops a push to main", () => {
  const far = join(base, "far.git"); run("git", ["init", "-q", "--bare", far]);
  git("remote", "set-url", "origin", far); git("config", "core.hooksPath", ".githooks");
  const r = run("git", ["push", "origin", "main"]);
  assert.notEqual(r.code, 0); assert.match(r.out, /Stopped: main only changes/);
  git("remote", "set-url", "origin", "https://github.com/example/shop.git");
});

test("the doctor finds what is missing, and never prints a value", () => {
  put(".env.example", "AI_KEY=\n"); put(".env.local", "DATABASE_URL=postgresql://a:topsecret@db.x.supabase.co/postgres\n");
  put("pay.ts", "fetch(process.env.STRIPE_KEY)"); git("add", "pay.ts");
  const r = node("scripts/doctor.mjs");
  assert.match(r.out, /missing: AI_KEY\./); assert.match(r.out, /reads STRIPE_KEY/); assert.match(r.out, /points at db\.x\.supabase\.co/);
  assert.doesNotMatch(r.out, /topsecret/); assert.doesNotMatch(r.out, /not ignored by git/);
});

test("keys pass from one person to another, live ones held back", () => {
  put(".env.local", 'AI_KEY=sk-1$&x\r\nPEM="line one\nline two"\r\nDATABASE_URL=postgresql://a:b@db.x.supabase.co/postgres\r\nSTRIPE_SECRET_KEY=sk_live_1\r\nOPENAI_ADMIN_KEY=z\r\n');
  const file = join(home, "Downloads", "shop-keys.env"), s = node("scripts/keys.mjs", "share");
  assert.equal(s.code, 0, s.out); assert.match(s.out, /Left out.*: DATABASE_URL, STRIPE_SECRET_KEY, OPENAI_ADMIN_KEY\./); assert.doesNotMatch(s.out, /sk-1/);
  put(".env.local", "AI_KEY=\nPORT=4000");
  const t = node("scripts/keys.mjs", "take");
  assert.equal(t.code, 0, t.out); assert.equal(existsSync(file), false);
  assert.equal(readFileSync(join(app, ".env.local"), "utf8"), 'AI_KEY=sk-1$&x\nPORT=4000\nPEM="line one\nline two"\n');
});

test("the database check reads change files, and rebuild refuses a database that is not local", () => {
  const db = ".claude/skills/database/db.mjs";
  put("supabase/migrations/1_a.sql", "create table orders (id int);\r\nalter table orders enable row level security;\r\n");
  assert.equal(node(db, "init").code, 0);
  let r = node(db, "check"); assert.equal(r.code, 0, r.out);
  put("supabase/migrations/2_b.sql", "create table bills (id int);\r\ndelete from orders;\r\n");
  r = node(db, "check"); assert.equal(r.code, 1); assert.match(r.out, /bills with no row level security/); assert.match(r.out, /removes every record/);
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co/postgres\n");
  r = node(db, "rebuild"); assert.equal(r.code, 1); assert.match(r.out, /not on this computer/);
  // One file: the app's name is the hosted one, and LOCAL_ in front is this computer's.
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co/postgres\r\nLOCAL_DATABASE_URL=postgresql://a:b@127.0.0.1:54322/postgres\r\nPARSER=live\r\nLOCAL_PARSER=no\r\n");
  const cfg = JSON.parse(readFileSync(join(app, "database.json"), "utf8")), quiet = { ...cfg, start: "", update: "node -e 0", reset: "node -e 0", test: "" };
  put("database.json", JSON.stringify(quiet));
  put("show.cjs", "console.log('uses ' + process.env.DATABASE_URL + ' ' + (process.env.PARSER || ''))");
  r = node(db, "run", "node", "show.cjs"); assert.equal(r.code, 0, r.out); assert.match(r.out, /uses postgresql:\/\/a:b@127\.0\.0\.1:54322\/postgres \r?\n$/);
  assert.equal(node(db, "where").code, 0);
  // Up to date says nothing. A new file is added. A changed old file means building again.
  assert.doesNotMatch(node(db, "run", "node", "show.cjs").out, /behind|again/);
  put("supabase/migrations/3_c.sql", "select 1;"); assert.match(node(db, "run", "node", "show.cjs").out, /behind this branch/);
  put("supabase/migrations/3_c.sql", "select 2;"); assert.match(node(db, "run", "node", "show.cjs").out, /Building it again/);
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co/postgres\nLOCAL_DATABASE_URL=postgresql://a:b@db.y.supabase.co/postgres\n");
  r = node(db, "run", "node", "show.cjs"); assert.equal(r.code, 1); assert.match(r.out, /must be an address on this computer/); assert.equal(node(db, "rebuild").code, 1);
  put("database.json", JSON.stringify(cfg)); put(".env.local", "A=1\n");
  r = node(db, "live"); assert.equal(r.code, 1); assert.match(r.out, /no live database address/);
});

test("the changes script sorts a change and knows when its page is out of date", () => {
  put("web/page.tsx", "export default () => <button>Save</button>\n");
  const c = ".claude/skills/changes/changes.mjs"; let r = node(c, "--save", "changes/x"); assert.equal(r.code, 0, r.out);
  r = node(c, "--still", "changes/x"); assert.match(r.out, /SAME/);
  put("web/page.tsx", "export default () => <button>Send</button>\n");
  r = node(c, "--still", "changes/x"); assert.match(r.out, /DIFFERENT/);
});

test("foundry sets itself up, opens only on a Team account, and each account stays in its own folders", () => {
  const win = process.platform === "win32", bin = join(base, "bin"), me = join(home, ".claude-foundry", "foundry.mjs"), hub = join(home, "foundry");
  mkdirSync(bin, { recursive: true });
  // A stand-in for Claude Code: says which account it is on, and prints how it was started.
  writeFileSync(join(bin, "fake.mjs"), 'if (process.argv[2] === "auth") console.log(JSON.stringify({ loggedIn: process.env.FAKE !== "out", subscriptionType: process.env.FAKE || "team", email: "s@example.com", orgName: "Org" })); else console.log("OPENED", process.cwd(), process.env.CLAUDE_CONFIG_DIR, "key=" + (process.env.ANTHROPIC_API_KEY || "none"), JSON.stringify(process.argv.slice(2)));');
  if (win) writeFileSync(join(bin, "claude.cmd"), `@"${process.execPath}" "${join(bin, "fake.mjs")}" %*\r\n`);
  else { writeFileSync(join(bin, "claude"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "fake.mjs")}" "$@"\n`); chmodSync(join(bin, "claude"), 0o755); }
  const PATHS = [bin, join(home, ".local", "bin"), env.PATH || env.Path].join(delimiter), e = { ...env, PATH: PATHS, ANTHROPIC_API_KEY: "mine" };
  delete e.Path; delete e.CLAUDE_CONFIG_DIR; delete e.CLAUDE_PROJECT_DIR; delete e.GITHUB_ACTIONS;
  const f = (args, more = {}) => run(process.execPath, [me, ...args], { env: { ...e, ...more.env }, cwd: more.cwd || app, input: more.input ?? "" });
  for (let i = 0; i < 2; i++) { const r = run(process.execPath, [join(app, "scripts/foundry.mjs"), "setup"], { env: e }); assert.equal(r.code, 0, r.out); }
  assert.equal(JSON.parse(readFileSync(join(home, ".claude-foundry", "settings.json"), "utf8")).hooks.UserPromptSubmit.length, 1);
  assert.match(f([]).out, /No projects yet/);
  const from = join(base, "shop.git"); run("git", ["clone", "-q", "--bare", app, from]);
  let r = f(["add", from]); assert.equal(r.code, 0, r.out);
  const mine = join(hub, "shop");
  r = f(["add", "../evil/.."]); assert.notEqual(r.code, 0);
  // Typed the way a student types it, from somewhere else.
  r = win ? spawnSync("foundry", { env: e, cwd: base, shell: true, encoding: "utf8", timeout: 60000 }) : spawnSync("foundry", [], { env: e, cwd: base, encoding: "utf8" });
  assert.match(r.stdout || "", /OPENED .*shop .*\.claude-foundry key=none \["--chrome","\/onboard"\]/, (r.stdout || "") + (r.stderr || ""));
  assert.match(f(["shop", "two words"]).out, /\["--chrome","two words"\]/);
  assert.match(f(["shop"], { env: { FAKE: "max" } }).out, /not a Team account/); assert.match(f(["shop"], { env: { FAKE: "out" } }).out, /Not signed in/);
  assert.match(f(["other"]).out, /No project named other/);
  const cwd = (d) => JSON.stringify({ cwd: d, prompt: "hi" });
  assert.equal(f(["guard"], { input: cwd(mine) }).code, 0); assert.equal(f(["guard"], { input: cwd(base) }).code, 2); assert.equal(f(["guard"], { input: cwd(hub + "-other") }).code, 2);
  const p = (more) => f(["guard-project"], { cwd: mine, env: { CLAUDE_PROJECT_DIR: mine, ...more } }).code;
  assert.equal(p({}), 2); assert.equal(p({ CLAUDE_CONFIG_DIR: join(home, ".claude") }), 2); assert.equal(p({ CLAUDE_CONFIG_DIR: join(home, ".claude-foundry") }), 0);
  assert.ok(readFileSync(join(mine, ".claude", "settings.json"), "utf8").includes("guard-project"));
  run("git", ["-C", mine, "config", "student-build.role", "mentor"]); assert.equal(p({}), 0);
  run("git", ["-C", mine, "config", "--unset", "student-build.role"]);

  // The first day, interrupted. The GitHub invitation is not accepted yet, so the download fails.
  writeFileSync(join(bin, "gh.mjs"), 'import { spawnSync } from "node:child_process"; const a = process.argv.slice(2); if (a[0] === "api") console.log(JSON.stringify({ login: "sam", id: 7, name: "Sam" })); if (a[0] === "repo") process.exit(process.env.INVITED ? spawnSync("git", ["clone", "-q", process.env.INVITED, a[3]]).status : 1);');
  if (win) writeFileSync(join(bin, "gh.cmd"), `@"${process.execPath}" "${join(bin, "gh.mjs")}" %*\r\n`);
  else { writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "gh.mjs")}" "$@"\n`); chmodSync(join(bin, "gh"), 0o755); }
  r = f(["start", "team/bikes"]); assert.equal(r.code, 1, r.out); assert.match(r.out, /team\/bikes\/invitations/); assert.match(r.out, /type: foundry/);
  assert.equal(git("config", "--global", "user.email"), "7+sam@users.noreply.github.com");
  // Later, only "foundry". It remembers the project, and goes on to /onboard until that is finished.
  r = f([], { env: { INVITED: from } }); assert.equal(r.code, 0, r.out); assert.match(r.out, /OPENED .*bikes .*\/onboard/);
  const bikes = join(hub, "bikes"); assert.match(f(["bikes"]).out, /\/onboard/);
  r = f(["done", "--url", "http://localhost:9"], { cwd: bikes }); assert.equal(r.code, 1); assert.notEqual(run("git", ["-C", bikes, "config", "foundry.onboarded"]).code, 0);
  run("git", ["-C", bikes, "config", "foundry.onboarded", "2027-01-05"]); assert.doesNotMatch(f(["bikes"]).out, /\/onboard/);
});

test("a release tag may add only the notes and the version, and only with the trust switch on", () => {
  const src = join(base, "shop2"), far = join(base, "shop2.git"); mkdirSync(join(src, "src"), { recursive: true }); run("git", ["init", "-q", "--bare", far]);
  const g = (...a) => { const r = run("git", ["-C", src, ...a]); assert.equal(r.code, 0, r.out); return r.out.trim(); }, w = (f, t) => writeFileSync(join(src, f), t);
  const ask = (command) => run(process.execPath, [join(app, "scripts/hooks/student-guard.mjs")], { cwd: src, input: JSON.stringify({ tool_name: "Bash", cwd: src, tool_input: { command } }) });
  g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com"); g("remote", "add", "origin", far);
  w("package.json", '{\n  "version": "1.0.0",\n  "x": 1\n}\n'); w("src/releases.ts", "1\n"); w("app.js", "1\n"); w("HANDOFF.md", "- **Trust switch:** on: the team does both\n");
  g("add", "-A"); g("commit", "-qm", "a"); g("push", "-q", "-u", "origin", "main");
  const cut = (n, more) => { g("switch", "-q", "-c", `r${n}`, "main"); w("package.json", `{\n  "version": "1.0.${n}",\n  "x": 1\n}\n`); w("src/releases.ts", `${n}\n`); more?.(); g("add", "-A"); g("commit", "-qm", "r"); g("tag", `v1.0.${n}`); };
  cut(1); assert.equal(ask("git push origin v1.0.1").code, 0);
  cut(2, () => w("app.js", "2\n")); assert.match(ask("git push origin v1.0.2").out, /not in main/);
  cut(3, () => w("package.json", '{\n  "version": "1.0.3",\n  "x": 2\n}\n')); assert.equal(ask("git push origin v1.0.3").code, 2);
  w("HANDOFF.md", "- **Trust switch:** off: the mentor approves risky changes and releases\n"); assert.match(ask("git push origin v1.0.1").out, /the mentor releases/);
});

test("a change goes to the Reviews page as a draft, and the key goes nowhere else", async () => {
  const src = join(base, "towels"), far = join(base, "practice-towels.git"), rv = join(app, ".claude/skills/open-pr/review.mjs"), key = "frev_" + "k".repeat(43); mkdirSync(join(src, ".review/towels"), { recursive: true }); run("git", ["init", "-q", "--bare", far]);
  const g = (...a) => { const r = run("git", ["-C", src, ...a]); assert.equal(r.code, 0, r.out); return r.out.trim(); };
  // Not spawnSync: the page below answers from this same process.
  const go = (args, more = {}) => new Promise((ok) => { const c = spawn(process.execPath, [rv, ...args], { cwd: src, env: { ...env, CI: "1", ...more } }); let out = ""; c.stdout.on("data", (d) => (out += d)); c.stderr.on("data", (d) => (out += d)); c.on("close", (code) => ok({ code, out })); });
  const seen = [], server = createServer((q, a) => { let b = []; q.on("data", (d) => b.push(d)); q.on("end", () => { b = Buffer.concat(b); seen.push({ at: `${q.method} ${q.url}`, auth: q.headers.authorization, type: q.headers["content-type"], b }); const j = (c, o) => { a.writeHead(c, { "content-type": "application/json" }); a.end(JSON.stringify(o)); };
    if (q.method === "PUT") return j(200, {}); if (q.headers.authorization !== `Bearer ${key}`) return j(401, {});
    if (q.url.endsWith("/upload")) { const r = JSON.parse(b); return r.title === "bad" ? j(422, { error: "title: too short" }) : j(200, { upload: "u1", files: r.files.map((f) => ({ id: f.id, url: `/put/${f.id}` })) }); }
    if (q.url.endsWith("/finish")) return j(200, { url: "/app/reviews/towels/draft/1" }); j(200, { review: null }); }); });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com"); g("config", `url.${far}.insteadOf`, "https://github.com/example/practice-towels.git"); g("remote", "add", "origin", "https://github.com/example/practice-towels.git");
    const page = `http://127.0.0.1:${server.address().port}/app`, w = (f, t) => writeFileSync(join(src, f), t);
    w(".gitignore", ".review/\n"); g("add", "-A"); g("commit", "-qm", "a"); assert.match((await go(["where"])).out, /^github/); assert.match((await go(["read"])).out, /reviewed on GitHub/);
    w("foundry.json", JSON.stringify({ reviews: page })); g("add", "-A"); g("commit", "-qm", "b"); g("push", "-q", "-u", "origin", "main"); assert.match((await go(["where"])).out, /^page .*\/app\/reviews/);
    const review = (more = {}) => w(".review/towels/review.json", JSON.stringify({ title: "Towels", changes: [{ id: "A", title: "x" }], risk: { seen: true }, files: [{ id: "ask-after", path: "a.png" }], ...more })); review(); w(".review/towels/a.png", "png");
    const e = { FOUNDRY_REVIEW_KEY: key }, send = ["send", ".review/towels"]; let r = await go(send, e); assert.match(r.out, /This is main/);
    g("switch", "-q", "-c", "count"); w("t.js", "1"); g("add", "-A"); g("commit", "-qm", "c"); assert.match((await go(send, e)).out, /git push -u origin count/); g("push", "-q", "-u", "origin", "count");
    r = await go(send); assert.equal(r.code, 1); assert.match(r.out, /No review key/);
    r = await go(send, { FOUNDRY_REVIEW_KEY: "frev_wrong" }); assert.match(r.out, /does not know this key/);
    // A key saved for one site is not sent to another.
    mkdirSync(join(home, ".claude-foundry"), { recursive: true }); const saved = join(home, ".claude-foundry/review-key.json"); writeFileSync(saved, JSON.stringify({ site: "https://elsewhere.example", FOUNDRY_REVIEW_KEY: key }));
    seen.length = 0; assert.match((await go(["read"])).out, /No review key/); assert.equal(seen.length, 0);
    writeFileSync(saved, JSON.stringify({ site: new URL(page).origin, FOUNDRY_REVIEW_KEY: key }));
    r = await go(send); assert.equal(r.code, 0, r.out); assert.match(r.out, /only its author can see it: .*\/app\/reviews\/towels\/draft\/1/); assert.ok(!r.out.includes(key));
    const up = JSON.parse(seen.find((x) => /upload$/.test(x.at)).b); assert.equal(up.repo, "example/practice-towels"); assert.equal(up.branch, "count"); assert.equal(up.commit, g("rev-parse", "HEAD")); assert.equal(up.base, g("rev-parse", "main")); assert.deepEqual(Object.keys(up.files[0]), ["id", "type", "bytes", "sha256"]);
    const put = seen.find((x) => x.at.startsWith("PUT")); assert.equal(put.auth, undefined); assert.equal(put.type, "image/png"); assert.equal(String(put.b), "png");
    review({ title: "bad" }); assert.match((await go(send)).out, /title: too short/); review({ files: [{ id: "x", path: "../../.gitignore" }] }); assert.match((await go(send)).out, /is not in/);
    assert.match((await go(["read"])).out, /"review": null/);
  } finally { server.close(); }
});

test("the skills agree: each says what comes before and after, and every command they name exists", () => {
  const dirs = [["skills"], ["student-build", "skills"]].flatMap((d) => readdirSync(join(kit, ...d)).map((s) => join(kit, ...d, s))), names = new Set(dirs.map((d) => d.split(/[\\/]/).pop()));
  // Built into the tools people run these in.
  const TOOL = new Set(["code-review", "security-review", "hooks", "skills", "diff", "help", "clear", "resume", "loop"]);
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.md$/.test(e.name) ? [join(d, e.name)] : []));
  const wrong = [];
  for (const d of dirs) {
    const text = readFileSync(join(d, "SKILL.md"), "utf8"), name = d.split(/[\\/]/).pop();
    assert.match(text, new RegExp(`^name: ${name}$`, "m"));
    if (name !== "initial-build") { assert.match(text, /^\*\*Before this:\*\* /m, name); assert.match(text, /^\*\*After this:\*\* /m, name); }
    for (const [line] of text.matchAll(/^\*\*(?:Before|After) this:\*\* .*$/gm)) for (const [, n] of line.matchAll(/`\/?([a-z-]+)`/g)) assert.ok(names.has(n) || n === "main", `${name} names ${n}`);
    for (const f of walk(d)) {
      const t = readFileSync(f, "utf8");
      // `/name` or `/name something`, in code marks or quotes. An address such as `/department` is not a command.
      for (const [, n] of t.matchAll(/[`"]\/([a-z][a-z-]+)(?=[ `"])/g)) if (!names.has(n) && !TOOL.has(n) && !PLACES.has(n)) wrong.push(`${f} names /${n}`);
      for (const [, to] of t.matchAll(/\]\((\.{1,2}\/[^)#\s]+\.(?:md|mjs))/g)) if (!existsSync(join(f, "..", to))) wrong.push(`${f} links to ${to}`);
    }
  }
  assert.deepEqual(wrong, []);
  const all = dirs.flatMap(walk).filter((f) => !f.includes("initial-build")).map((f) => readFileSync(f, "utf8")).join("\n");
  for (const old of [/\/initial-build/, /changes\/flow|\(\.\/flow\.md/, /\bFlow diff/, /[Oo]ffer to split/, /approves the release/, /release needs a teammate/]) assert.doesNotMatch(all, old);
});
const PLACES = new Set([]);

test("a new project is private, clean and closed to everyone else before anything is sent", () => {
  const win = process.platform === "win32", bin = join(base, "bin2"), log = join(base, "calls.txt"), src = join(base, "house"), far = join(base, "house.git");
  for (const d of [bin, src]) mkdirSync(d, { recursive: true });
  writeFileSync(log, ""); run("git", ["init", "-q", "--bare", far]);
  // A stand-in for GitHub: remembers what was asked for.
  writeFileSync(join(bin, "gh.mjs"), 'import fs from "node:fs"; const a = process.argv.slice(2).join(" "), L = process.env.LOG, seen = fs.readFileSync(L, "utf8"); fs.appendFileSync(L, a + "\\n"); const made = seen.includes("repo create"); if (/^api orgs/.test(a)) console.log(process.env.BASEP); else if (/visibility$/.test(a)) { if (!made) { console.error("HTTP 404"); process.exit(1); } console.log(process.env.VIS || "private"); } else if (/^api users/.test(a)) console.log("sam (Sam)"); else if (/protection/.test(a)) { if (!process.env.TEAM) { console.error("Upgrade to GitHub Team (HTTP 403)"); process.exit(1); } if (/PUT/.test(a)) fs.writeFileSync(L + ".rules", fs.readFileSync(0)); else { const w = JSON.parse(fs.readFileSync(L + ".rules", "utf8")); if (process.env.TEAM === "partly") w.required_pull_request_reviews.dismiss_stale_reviews = false; console.log(JSON.stringify({ ...w, allow_force_pushes: { enabled: w.allow_force_pushes }, allow_deletions: { enabled: w.allow_deletions } })); } }');
  if (win) { writeFileSync(join(bin, "gh.cmd"), `@"${process.execPath}" "${join(bin, "gh.mjs")}" %*\r\n`); } else { writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "gh.mjs")}" "$@"\n`); chmodSync(join(bin, "gh"), 0o755); }
  const e = { ...env, PATH: [bin, env.PATH || env.Path].join(delimiter), LOG: log, BASEP: "none" }; delete e.Path;
  const g = (...a) => run("git", ["-C", src, ...a]), p = (args, more = {}) => run(process.execPath, [join(kit, "student-build/project.mjs"), ...args], { env: { ...e, ...more } }), calls = () => readFileSync(log, "utf8");
  g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com"); writeFileSync(join(src, "a.txt"), "a"); g("add", "-A"); g("commit", "-qm", "a");
  const cmd = ["new", "product", "House Tool", "--from", src, "--team", "sam"], keys = () => run(process.execPath, [join(kit, "student-build/files/scripts/checks.mjs"), "--keys", src]);
  if (win) return; // The real gh is a program Windows can start. This stand-in is not.
  let r = p(cmd, { BASEP: "read" }); assert.equal(r.code, 1); assert.match(r.out, /Every member .* can open every private project/);
  r = p(cmd); assert.equal(r.code, 0, r.out); assert.match(r.out, /would make ai-foundry-byu\/product-house-tool, private/); assert.match(r.out, /Nothing was changed/); assert.doesNotMatch(calls(), /create|PUT/);
  // A key that was committed once and removed later still counts, and so does an .env file.
  const jwt = (role) => "eyJhbGciOiJIUzI1NiJ9." + Buffer.from(JSON.stringify({ iss: "supabase", role })).toString("base64url") + ".abc";
  assert.equal(keys().code, 0); writeFileSync(join(src, "k.txt"), jwt("anon")); g("add", "-A"); g("commit", "-qm", "public key"); assert.equal(keys().code, 0);
  writeFileSync(join(src, "k.txt"), jwt("service_role")); g("add", "-A"); g("commit", "-qm", "x"); g("rm", "-q", "k.txt"); g("commit", "-qm", "y");
  assert.equal(keys().code, 1); r = p([...cmd, "--go"]); assert.equal(r.code, 1); assert.doesNotMatch(calls(), /create|PUT/); g("reset", "-q", "--hard", "HEAD~3");
  writeFileSync(join(src, ".env"), "A=1"); g("add", "-f", ".env"); g("commit", "-qm", "e"); g("rm", "-q", ".env"); g("commit", "-qm", "f"); assert.equal(keys().code, 1); g("reset", "-q", "--hard", "HEAD~2");
  assert.equal(run(process.execPath, [join(kit, "student-build/files/scripts/checks.mjs"), "--keys", base]).code, 1);
  // GitHub made it public anyway: nothing is sent.
  r = p([...cmd, "--go"], { VIS: "public" }); assert.equal(r.code, 1); assert.equal(run("git", ["-C", far, "rev-parse", "main"]).code !== 0, true); writeFileSync(log, "");
  g("config", `url.${far}.insteadOf`, "https://github.com/ai-foundry-byu/product-house-tool.git");
  r = p([...cmd, "--go"]); assert.equal(r.code, 0, r.out); assert.match(r.out, /NOT protected.*GitHub Team/); assert.match(r.out, /sam \(Sam\) is invited/); assert.match(r.out, /start\.sh\)" -- ai-foundry-byu\/product-house-tool/);
  assert.equal(run("git", ["-C", far, "rev-parse", "main"]).out, g("rev-parse", "HEAD").out);
  // On GitHub Team the rules go on, and are read back.
  writeFileSync(log, ""); r = p(["protect", "product-house-tool"]); assert.match(r.out, /Nothing was changed/); assert.doesNotMatch(calls(), /PUT/);
  r = p(["protect", "product-house-tool", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out); assert.match(r.out, /main is protected/);
  const rules = () => JSON.parse(readFileSync(log + ".rules", "utf8"));
  assert.equal(rules().required_pull_request_reviews.require_code_owner_reviews, true);
  r = p(["protect", "product-house-tool", "--trust", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out); assert.match(r.out, /from any teammate/);
  assert.equal(rules().required_pull_request_reviews.require_code_owner_reviews, false); assert.equal(rules().required_pull_request_reviews.required_approving_review_count, 1);
  r = p(["protect", "product-house-tool", "--reviews", "77", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out);
  assert.equal(rules().required_pull_request_reviews.required_approving_review_count, 0); assert.deepEqual(rules().required_status_checks.checks, [{ context: "checks" }, { context: "Foundry review", app_id: 77 }]);
  assert.equal(p(["protect", "product-house-tool", "--reviews"]).code, 1); assert.equal(p(["protect", "product-house-tool", "--reviews", "77", "--trust"]).code, 1);
  r = p(["protect", "product-house-tool", "--go"], { TEAM: "partly" }); assert.equal(r.code, 1); assert.match(r.out, /partly protected.*new commit cancels/);
  assert.equal(p(["protect", "product-house-tool", "--go"]).code, 1); assert.equal(p(["protect", "../other"]).code, 1);
  r = p(["new", "client", "other", "--from", src, "--go"]); assert.equal(r.code, 1); assert.match(r.out, /already belongs to/);
});
