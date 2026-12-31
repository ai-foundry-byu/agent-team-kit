// The student pack, on this computer: install it in an empty project, then use what it installed.
//   node --test tests/harness.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, chmodSync, readFileSync, existsSync, readdirSync, realpathSync, cpSync, statSync, rmSync } from "node:fs";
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
  for (const c of ["git push origin main", "git push origin HEAD:main", "supabase db push", "npx supabase db push --linked", "npx supabase --workdir app db push --linked", "supabase --debug --workdir=app db push", "supabase --linked db reset", "supabase db reset --linked", "supabase stop --all --no-backup", "docker volume prune -f", 'psql "postgresql://a:b@db.x.supabase.co:5432/postgres" -c "select 1"', "git add .env.local -f"]) assert.equal(guard(c), 2, c);
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co:5432/postgres\r\nLOCAL_DB=postgresql://a:b@localhost:5432/postgres\r\n");
  assert.equal(guard('psql "$DATABASE_URL"'), 2); assert.equal(guard('psql "$LOCAL_DB"'), 0);
  assert.equal(guard("psql $env:DATABASE_URL", "PowerShell"), 2); assert.equal(guard("psql $env:LOCAL_DB", "PowerShell"), 0);
});

test("the guard reads what a named command runs, and keeps going live for whoever releases", () => {
  const was = readFileSync(join(app, "package.json"), "utf8"), f = readFileSync(join(app, "foundry.json"), "utf8"), h = readFileSync(join(app, "HANDOFF.md"), "utf8");
  put("package.json", JSON.stringify({ name: "shop", scripts: { dev: "next dev", ship: "node ship.mjs", live: "npm run build && npx vercel deploy --prod", wipe: "supabase db push" } })); put("foundry.json", '{"mentorOnly":["ship"]}');
  for (const c of ["npm run ship", "npm run live", "npm run wipe", "npx vercel --prod", "vercel promote x", "gh release create v1.0.0", "gh workflow run publish"]) assert.equal(guard(c), 2, c);
  for (const c of ["npm run dev", "npx vercel", "vercel env ls", "npm test"]) assert.equal(guard(c), 0, c);
  // The same command by another spelling, by its file, or by the setting that points it at live data.
  put("foundry.json", '{"mentorOnly":["ship","LIVE=1"]}'); put("package.json", JSON.stringify({ name: "shop", scripts: { ship: "node scripts/ship.mjs", db: "tsx scripts/db.ts", dev: "next dev" } }));
  for (const c of ["npm run -s ship", "npm --silent run ship", "npm --prefix web run ship", "node scripts/ship.mjs", "node ./scripts/ship.mjs --now", "LIVE=1 npm run db", "export LIVE=1", 'LIVE="1" npx tsx scripts/invite.ts']) assert.equal(guard(c), 2, c);
  for (const c of ["npm run -s dev", "npm run db", "npx tsx scripts/db.ts", "cat scripts/ship.mjs", "git diff scripts/ship.mjs", "LIVE=10 npm run db", "npm --prefix web run dev"]) assert.equal(guard(c), 0, c);
  // A script with no short name is listed by its file. The everyday command that only checks with it still runs.
  // An app in a folder: its own scripts count, and so does the tool a mentor's script calls.
  const cj = join(app, "checks.json"), checks = existsSync(cj) ? readFileSync(cj, "utf8") : null; put("checks.json", '{"folder":"inner"}'); put("inner/package.json", JSON.stringify({ scripts: { "cap:sync": "npx cap sync", "bug:done": "node scripts/bug-done.cjs", dev: "next dev" } })); put("foundry.json", '{"mentorOnly":["cap:sync","bug:done"]}');
  for (const c of ["npx cap sync", "npx cap sync ios", "npm --prefix inner run cap:sync", "node inner/scripts/bug-done.cjs"]) assert.equal(guard(c), 2, c);
  for (const c of ["npx cap doctor", "npx next dev", "npx supabase --workdir app migration up --local", "npx supabase --workdir app db push --dry-run --linked", "npx supabase --workdir app stop"]) assert.equal(guard(c), 0, c);
  rmSync(join(app, "inner"), { recursive: true }); checks === null ? rmSync(cj) : put("checks.json", checks);
  put("foundry.json", '{"mentorOnly":["tools/copy.py"]}'); put("package.json", JSON.stringify({ name: "shop", scripts: { test: "python3 tools/copy.py --check" } }));
  for (const c of ["python3 tools/copy.py", "./tools/copy.py", "cd x && python3 tools/copy.py --all"]) assert.equal(guard(c), 2, c);
  for (const c of ["npm test", "python3 tools/copy.py --check", "cat tools/copy.py", "python3 tools/other.py"]) assert.equal(guard(c), 0, c);
  put("package.json", JSON.stringify({ name: "shop", scripts: { live: "npm run build && npx vercel deploy --prod", ship: "node ship.mjs" } })); put("foundry.json", '{"mentorOnly":["ship"]}');
  put("HANDOFF.md", h.replace(/\*\*Trust switch:\*\*.*/, "**Trust switch:** on")); assert.equal(guard("npm run live"), 0); assert.equal(guard("npm run ship"), 2);
  put("package.json", was); put("foundry.json", f); put("HANDOFF.md", h);
});

test("the guard stops killing by port, which can take Docker down", () => {
  for (const c of ["lsof -ti tcp:3000 -sTCP:LISTEN | xargs kill", "lsof -ti:3000 | xargs -r kill -9", "kill -9 $(lsof -ti:3000)", "npx kill-port 3000"]) assert.equal(guard(c), 2, c);
  for (const c of ["lsof -nP -iTCP:3000", "kill 4312", "git commit -m 'never lsof -ti:3000 | xargs kill'"]) assert.equal(guard(c), 0, c);
});

test("a tour finds the browser of an app in a subfolder, and can be rehearsed", () => {
  const p = mkdtempSync(join(tmpdir(), "tour-app-")), pw = join(p, "web", "node_modules", "playwright"); mkdirSync(pw, { recursive: true });
  writeFileSync(join(p, "package.json"), "{}"); writeFileSync(join(p, "checks.json"), '{"folder":"web"}'); writeFileSync(join(p, "web", "package.json"), "{}");
  writeFileSync(join(pw, "index.js"), 'const page = { goto: async () => {}, evaluate: async () => {}, pdf: async (o) => require("fs").writeFileSync(o.path, "pdf") }; exports.chromium = { launch: async () => ({ newPage: async () => page, close: async () => {} }) };');
  const tour = { title: "New", line: "1 stop.", stops: [{ new: "A thing.", do: "Open it", url: "http://localhost:3000" }] }, file = join(p, "tour.json");
  const make = () => run(process.execPath, [join(kit, "skills", "tour", "page.mjs"), file, "--pdf", p]);
  writeFileSync(file, JSON.stringify(tour)); assert.match(make().out, /only works on your computer/);
  writeFileSync(file, JSON.stringify({ ...tour, practice: true })); const r = make(); assert.equal(r.code, 0, r.out); assert.equal(readFileSync(join(p, "tour.pdf"), "utf8"), "pdf"); assert.match(readFileSync(join(p, "tour.html"), "utf8"), /Practice copy/);
  rmSync(p, { recursive: true, force: true });
});

test("the pre-push check stops a push to main", () => {
  const far = join(base, "far.git"); run("git", ["init", "-q", "--bare", far]);
  git("remote", "set-url", "origin", far); git("config", "core.hooksPath", ".githooks");
  const r = run("git", ["push", "origin", "main"]);
  assert.notEqual(r.code, 0); assert.match(r.out, /Stopped: main only changes/); assert.match(r.out, /git branch -f main origin\/main/);
  // A version tag from a plain terminal, which the agent's guard never sees.
  const page = readFileSync(join(app, "HANDOFF.md"), "utf8"); put("HANDOFF.md", page.replace(/\*\*Trust switch:\*\*.*/, "**Trust switch:** off")); git("tag", "v0.0.1");
  const t = run("git", ["push", "origin", "v0.0.1"]); assert.notEqual(t.code, 0); assert.match(t.out, /the mentor does that/); git("tag", "-d", "v0.0.1"); put("HANDOFF.md", page);
  // A key on a branch is caught whichever branch the folder is on, and still after a later commit takes it out.
  const push = (b) => run("git", ["push", "origin", b]), key = "sk-" + "ant-" + "x".repeat(30);
  git("switch", "-qc", "leak"); put("k.ts", `const k = "${key}"`); git("add", "-A"); git("commit", "-qm", "k", "--no-verify"); git("switch", "-q", "main");
  let p = push("leak"); assert.notEqual(p.code, 0); assert.match(p.out, /shaped like a real key, in k\.ts/); assert.doesNotMatch(p.out, /xxxxx/);
  git("switch", "-q", "leak"); git("rm", "-qf", "k.ts"); git("commit", "-qm", "out", "--no-verify"); p = push("leak"); assert.notEqual(p.code, 0); assert.match(p.out, /git reset --soft/);
  // The way out that it prints works.
  git("reset", "-q", "--soft", "main"); put("fine.txt", "x"); git("add", "-A"); git("commit", "-qm", "clean", "--no-verify"); p = push("leak"); assert.equal(p.code, 0, p.out);
  git("switch", "-q", "main"); git("branch", "-qD", "leak");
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

test("the secret that signs people in is never shared, and each computer makes its own", () => {
  const old = readFileSync(join(app, ".env.example"), "utf8"), mine = readFileSync(join(app, ".env.local"), "utf8");
  put(".env.example", "SESSION_SECRET=\nNEXTAUTH_SECRET=\nGOOGLE_OAUTH_CLIENT_SECRET=\n"); put(".env.local", "SESSION_SECRET=live-one\nACCESS_HASH=h\nGOOGLE_OAUTH_CLIENT_SECRET=g\n");
  const s = node("scripts/keys.mjs", "share"); assert.match(s.out, /Left out.*SESSION_SECRET, ACCESS_HASH/); assert.match(s.out, /keys\.mjs make/);
  const file = join(home, "Downloads", "shop-keys.env"); assert.equal(readFileSync(file, "utf8"), "GOOGLE_OAUTH_CLIENT_SECRET=g\n"); rmSync(file);
  put(".env.local", "SESSION_SECRET=\r\n"); assert.match(node("scripts/doctor.mjs").out, /Make up this computer's own NEXTAUTH_SECRET/);
  const m = node("scripts/keys.mjs", "make"); assert.equal(m.code, 0, m.out); const now = readFileSync(join(app, ".env.local"), "utf8");
  assert.match(now, /^SESSION_SECRET=[0-9a-f]{64}$/m); assert.match(now, /^NEXTAUTH_SECRET=[0-9a-f]{64}$/m); assert.doesNotMatch(now, /GOOGLE/); assert.doesNotMatch(m.out, /[0-9a-f]{64}/);
  assert.match(node("scripts/keys.mjs", "make").out, /Nothing to make up/); put(".env.example", old); put(".env.local", mine);
});

test("a database kept in separate settings, and codes that let someone in, are never shared", () => {
  const mine = readFileSync(join(app, ".env.local"), "utf8"), file = join(home, "Downloads", "shop-keys.env"), share = (text) => { put(".env.local", text); const s = node("scripts/keys.mjs", "share"); const got = readFileSync(file, "utf8"); rmSync(file); return { ...s, got }; };
  let s = share("DB_HOST=db.example.com\nDB_USER=u\nDB_PASSWORD=p\nSUPABASE_DB_PASSWORD=p\nSTAFF_CODE=c\nVAPID_PRIVATE=v\nVAPID_PUBLIC=w\nSMTP_PASSWORD=m\nMAPS_KEY=k\n");
  assert.equal(s.got, "VAPID_PUBLIC=w\nMAPS_KEY=k\n", s.out);
  s = share("DB_HOST=localhost\nDB_USER=u\nDB_PASSWORD=p\n"); assert.equal(s.got, "DB_HOST=localhost\nDB_USER=u\nDB_PASSWORD=p\n", s.out); put(".env.local", mine);
});

test("the pack keeps .env.example in git, and its lessons link only to lessons that are there", () => {
  const p = join(base, "other app"); mkdirSync(p); const at = { cwd: p }; run("git", ["init", "-q", "-b", "main"], at); writeFileSync(join(p, ".gitignore"), ".env*\n!.env.example\n"); writeFileSync(join(p, "package.json"), '{"name":"o","scripts":{"typecheck":"tsc","check":"node all.mjs"}}');
  const r = run(process.execPath, [join(kit, "student-build", "install.mjs"), p]); assert.equal(r.code, 0, r.out); assert.match(r.out, /also has check/);
  assert.equal(run("git", ["check-ignore", "--no-index", ".env.example"], at).code, 1); assert.equal(run("git", ["check-ignore", "--no-index", ".env.production"], at).code, 0);
  const dir = join(p, ".claude", "team-memory"), all = readdirSync(dir); for (const f of all) for (const [, n] of readFileSync(join(dir, f), "utf8").matchAll(/\[\[([\w-]+)\]\]/g)) assert.ok(all.includes(n + ".md"), `${f} links to ${n}`);
});

test("the database check reads change files, and rebuild refuses a database that is not local", async () => {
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
  // Stopping "run" stops the app it started, so nothing is left holding the port.
  if (process.platform !== "win32") {
    put("stay.cjs", "console.log('app ' + process.pid); setInterval(() => {}, 1000)");
    const p = spawn(process.execPath, [db, "run", "node", "stay.cjs"], { cwd: app, env }), pid = await new Promise((ok) => { let s = ""; p.stdout.on("data", (d) => { s += d; const m = /app (\d+)\n/.exec(s); if (m) ok(+m[1]); }); });
    const over = new Promise((ok) => p.on("exit", ok)); p.kill(); await over; await new Promise((ok) => setTimeout(ok, 300));
    let left = true; try { process.kill(pid, 0); process.kill(pid, "SIGKILL"); } catch { left = false; }
    assert.equal(left, false, "the app was still running after run was stopped");
  }
  // Containers stopped in Docker: Supabase says it is already running, so it is stopped and started again, keeping the data.
  if (process.platform !== "win32") {
    const bin = join(base, "npx bin"); mkdirSync(bin, { recursive: true });
    writeFileSync(join(bin, "npx"), '#!/bin/sh\necho "$@" >> calls.txt\ncase "$2" in start) [ -f cleared ] || { echo "supabase start is already running."; exit 1; } ;; stop) touch cleared ;; esac\n'); writeFileSync(join(bin, "docker"), "#!/bin/sh\n"); for (const f of ["npx", "docker"]) chmodSync(join(bin, f), 0o755);
    put("database.json", JSON.stringify({ ...quiet, start: "npx supabase start -x studio --workdir app" }));
    const at = readFileSync(join(app, ".env.local"), "utf8"); put(".env.local", at.replace("127.0.0.1:54322", "127.0.0.1:9"));   // nothing answers on 9
    r = run(process.execPath, [db, "run", "node", "show.cjs"], { env: { ...env, PATH: bin + delimiter + env.PATH } }); assert.equal(r.code, 0, r.out);
    assert.deepEqual(readFileSync(join(app, "calls.txt"), "utf8").split("\n").slice(0, 3), ["supabase start -x studio --workdir app", "supabase stop --workdir app", "supabase start -x studio --workdir app"]); put("database.json", JSON.stringify(quiet)); put(".env.local", at);
  }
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
  // Words on a page that are set from ordinary code count as a screen.
  put("web/box.ts", "export const a = 1;\n"); assert.doesNotMatch(node(c).out, /screen[^\n]*box\.ts/i);
  put("web/box.ts", "box.placeholder = 'Ask a question';\n"); assert.match(node(c).out, /screens?\s+(yes|.*box\.ts)/i);
  // The rules are text files, and changing one is still risky.
  put("HANDOFF.md", readFileSync(join(app, "HANDOFF.md"), "utf8") + "\nx\n"); assert.match(node(c).out, /HANDOFF\.md: on the project's list of risky files/);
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
  writeFileSync(join(bin, "gh.mjs"), 'import { spawn, spawnSync } from "node:child_process"; const a = process.argv.slice(2); if (a[0] === "api") console.log(JSON.stringify({ login: "sam", id: 7, name: "Sam" })); if (a[0] === "repo") process.exit(process.env.INVITED ? spawnSync("git", ["clone", "-q", process.env.INVITED, a[3]]).status : 1);');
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

test("a change goes to the Reviews page through GitHub, with no key", { skip: process.platform === "win32" && "the real gh is a program Windows can start; this stand-in is not" }, () => {
  const src = join(base, "towels"), far = join(base, "practice-towels.git"), rv = join(app, ".claude/skills/open-pr/review.mjs"), bin = join(base, "bin3"), says = join(base, "gh-says.json"), calls = join(base, "gh-calls.txt");
  for (const d of [join(src, ".review/towels"), join(src, ".hooks"), bin]) mkdirSync(d, { recursive: true }); run("git", ["init", "-q", "--bare", far]);
  // A stand-in for gh: it answers from a file, and writes down what it was asked.
  writeFileSync(join(bin, "gh.mjs"), `import fs from "node:fs"; const a = process.argv.slice(2).join(" "); fs.appendFileSync(${JSON.stringify(calls)}, a + "\\n"); const s = JSON.parse(fs.readFileSync(${JSON.stringify(says)}, "utf8"));
    const v = a.includes("check-runs") ? s.runs : a.includes("/comments") ? s.comments : a.startsWith("pr view") ? s.pr : null; if (!v) process.exit(1); console.log(JSON.stringify(v));`);
  writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "gh.mjs")}" "$@"\n`); chmodSync(join(bin, "gh"), 0o755);
  const g = (...a) => { const r = run("git", ["-C", src, ...a]); assert.equal(r.code, 0, r.out); return r.out.trim(); }, w = (f, t) => writeFileSync(join(src, f), t), gh = (o) => writeFileSync(says, JSON.stringify(o));
  const go = (args, more = {}) => run(process.execPath, [rv, ...args], { cwd: src, env: { ...env, PATH: [bin, env.PATH].join(delimiter), CI: "1", REVIEW_WAIT_SECONDS: "5", ...more } });
  const run1 = (conclusion, summary = "") => ({ runs: { check_runs: [{ status: "completed", conclusion, details_url: "https://reviews.example/app/reviews/towels/draft/1", output: { summary } }] } });
  g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com"); g("config", `url.${far}.insteadOf`, "https://github.com/example/practice-towels.git"); g("remote", "add", "origin", "https://github.com/example/practice-towels.git");
  w(".gitignore", ".review/\n.hooks/\n"); g("add", "-A"); g("commit", "-qm", "a"); assert.match(go(["where"]).out, /^github/); assert.match(go(["read"]).out, /reviewed on GitHub/);
  w("foundry.json", JSON.stringify({ reviews: "https://reviews.example/app" })); g("add", "-A"); g("commit", "-qm", "b"); g("push", "-q", "-u", "origin", "main"); assert.match(go(["where"]).out, /^page https:\/\/reviews\.example\/app\/reviews/);
  const review = (more = {}) => w(".review/towels/review.json", JSON.stringify({ title: "Towels", changes: [{ id: "A", title: "x" }], risk: { seen: true }, files: [{ id: "ask-after", path: "a.png" }], ...more })); review(); w(".review/towels/a.png", "png");
  const send = ["send", ".review/towels"], at = "foundry-review/count"; gh(run1("success"));
  assert.match(go(send).out, /This is main/);
  g("switch", "-q", "-c", "count"); w("t.js", "1"); g("add", "-A"); g("commit", "-qm", "c"); assert.match(go(send).out, /git push -u origin count/); g("push", "-q", "-u", "origin", "count");
  // The project's own checks stop every ordinary push, and do not run for this one.
  w(".hooks/pre-push", "#!/bin/sh\necho CHECKS RAN\nexit 1\n"); chmodSync(join(src, ".hooks/pre-push"), 0o755); g("config", "core.hooksPath", ".hooks"); assert.match(run("git", ["-C", src, "push", "origin", "count:other"]).out, /CHECKS RAN/);
  const before = [g("rev-parse", "HEAD"), g("branch", "--show-current"), g("branch", "--list"), g("status", "--porcelain")];
  let r = go(send); assert.equal(r.code, 0, r.out); assert.match(r.out, /only its author can see it: https:\/\/reviews\.example\/app\/reviews\/towels\/draft\/1/); assert.doesNotMatch(r.out, /CHECKS RAN/);
  assert.deepEqual([g("rev-parse", "HEAD"), g("branch", "--show-current"), g("branch", "--list"), g("status", "--porcelain")], before, "nothing here moved");
  const there = (...a) => run("git", ["-C", far, ...a]).out.trim();
  assert.equal(there("rev-list", "--count", at), "1"); assert.deepEqual(there("ls-tree", "-r", "--name-only", at).split("\n"), ["files/ask-after", "review.json", "vercel.json"]); assert.equal(there("show", `${at}:files/ask-after`), "png"); assert.match(there("show", `${at}:vercel.json`), /"deploymentEnabled": false/);
  const up = JSON.parse(there("show", `${at}:review.json`)); assert.deepEqual([up.repo, up.branch, up.commit, up.base], ["example/practice-towels", "count", g("rev-parse", "HEAD"), g("rev-parse", "main")]); assert.deepEqual(Object.keys(up.files[0]), ["id", "type", "bytes", "sha256"]);
  // It waits on the commit it pushed, and each try is a new one.
  const first = there("rev-parse", at); assert.match(readFileSync(calls, "utf8"), new RegExp(`commits/${first}/check-runs`)); go(send); assert.notEqual(there("rev-parse", at), first);
  // What the page says reaches the person, and so does silence.
  gh(run1("failure", "The Foundry app does not know whose GitHub account sam is.")); r = go(send); assert.equal(r.code, 1); assert.match(r.out, /does not know whose GitHub account sam is/);
  gh({ runs: { check_runs: [] } }); r = go(send, { REVIEW_WAIT_SECONDS: "1" }); assert.equal(r.code, 1); assert.match(r.out, /has not answered\. .*safe to run this again/);
  // A key never leaves this computer.
  const now = there("rev-parse", at); review({ title: `k ${"sk-ant-"}${"a1B2".repeat(10)}` }); r = go(send); assert.match(r.out, /a real key in review\.json/); assert.doesNotMatch(r.out, /a1B2/);
  w(".review/towels/l.html", `<!doctype html>${"ghp_"}${"a1B2".repeat(9)}`); review({ files: [{ id: "l", path: "l.html" }] }); assert.match(go(send).out, /a real key in l\.html/); assert.equal(there("rev-parse", at), now);
  review({ files: [{ id: "x", path: "../../.gitignore" }] }); assert.match(go(send).out, /is not in/); review({ files: [{ id: "../x", path: "a.png" }] }); assert.match(go(send).out, /short name in lower case/);
  // What the reviewer sent back: the newest whole set, from the page's App and nobody else.
  assert.match(go(["read"]).out, /"review": null/);
  const head = g("rev-parse", "HEAD"), set = (text, round, n = 1, commit = head) => { const d = Buffer.from(JSON.stringify({ commit, comments: [{ number: 1, kind: "must", text }], overall: [] })).toString("base64"), k = Math.ceil(d.length / n); return Array.from({ length: n }, (_, i) => ({ user: { type: "Bot", login: "foundry-reviews[bot]" }, body: `x\n\n<!-- review-feedback:1 ${round} ${i + 1}/${n} ${d.slice(i * k, (i + 1) * k)} -->` })); };
  const pr = { number: 7, state: "OPEN", headRefOid: head }, fake = (c, user) => ({ ...c, user }), read = (...comments) => { gh({ pr, comments: [comments] }); return go(["read", "7"]).out; };
  let out = JSON.parse(read(...set("older", "r1"), ...set("the newest words", "r2", 3), fake(set("from a person", "r3")[0], { type: "User", login: "foundry-reviews" }), fake(set("from another app", "r4")[0], { type: "Bot", login: "github-actions[bot]" })));
  assert.equal(out.review.comments[0].text, "the newest words"); assert.equal(out.review.number, 7); assert.equal(out.review.note, undefined);
  assert.match(JSON.parse(read(...set("a", "r1", 1, "f".repeat(40)))).review.note, /newer commits/); assert.match(read(...set("words", "r1", 3).slice(1)), /did not reach GitHub/); assert.deepEqual(JSON.parse(read()).review.comments, []);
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
    assert.match(text, /^\*\*Before this:\*\* /m, name); assert.match(text, /^\*\*After this:\*\* /m, name);
    for (const [line] of text.matchAll(/^\*\*(?:Before|After) this:\*\* .*$/gm)) for (const [, n] of line.matchAll(/`\/?([a-z-]+)`/g)) assert.ok(names.has(n) || n === "main", `${name} names ${n}`);
    for (const f of walk(d)) {
      const t = readFileSync(f, "utf8");
      // `/name` or `/name something`, in code marks or quotes. An address such as `/department` is not a command.
      for (const [, n] of t.matchAll(/[`"]\/([a-z][a-z-]+)(?=[ `"])/g)) if (!names.has(n) && !TOOL.has(n) && !PLACES.has(n)) wrong.push(`${f} names /${n}`);
      for (const [, to] of t.matchAll(/\]\((\.{1,2}\/[^)#\s]+\.(?:md|mjs))/g)) if (!existsSync(join(f, "..", to))) wrong.push(`${f} links to ${to}`);
    }
  }
  assert.deepEqual(wrong, []);
  const all = dirs.flatMap(walk).map((f) => readFileSync(f, "utf8")).join("\n");
  for (const old of [/ai-foundry-byu\/agent-team-kit/, /changes\/flow|\(\.\/flow\.md/, /\bFlow diff/, /[Oo]ffer to split/, /approves the release/, /release needs a teammate/]) assert.doesNotMatch(all, old);
});
const PLACES = new Set([]);

test("an app in a folder of its own is found, with its database, its settings and its tests", () => {
  const dir = join(base, "nested"), at = (f, t) => { mkdirSync(join(dir, f, ".."), { recursive: true }); writeFileSync(join(dir, f), t); }, get = (f) => readFileSync(join(dir, f), "utf8");
  const g = (...a) => run("git", ["-C", dir, ...a]), n = (...a) => run(process.execPath, a, { cwd: dir }), pack = (...a) => n(join(kit, "student-build", "install.mjs"), dir, ...a);
  mkdirSync(dir); g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com");
  at("app/package.json", '{"name":"shop","scripts":{"dev":"next dev","test":"vitest","build":"next build"},"dependencies":{"next":"1"}}'); at("app/package-lock.json", "{}");
  at("video/package.json", '{"name":"clips","scripts":{"dev":"remotion studio"},"dependencies":{"remotion":"1"}}');
  at("app/.env.example", "DATABASE_URL=\nAI_KEY=\n# AI_MODEL=\n"); at("app/lib/ai.ts", 'process.env.AI_KEY; process.env.AI_MODEL; db.storage\n  .from("x")');
  at("app/supabase/migrations/1_a.sql", "create table orders (id int);\nalter table orders enable row level security;\n");
  at(".claude/skills/release/SKILL.md", "the owner's own"); at(".claude/skills/grant/SKILL.md", "gives access"); at(".claude/settings.json", '{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"node mine.mjs"}]}]}}');
  g("add", "-A"); g("commit", "-qm", "a");
  let r = pack(); assert.equal(r.code, 0, r.out);
  assert.deepEqual(JSON.parse(get("checks.json")), { folder: "app", install: "npm --prefix app ci", run: ["npm --prefix app run test -- --run"], ci: ["npm --prefix app run build"] });
  assert.equal(JSON.parse(get("package.json")).scripts.dev, "node .claude/skills/database/db.mjs run npm --prefix app run dev --");
  // A setting the app can run without is marked, and then nothing asks for it.
  assert.match(get(".env.example"), /^AI_KEY=$/m); assert.match(pack("--check").out, /reads AI_MODEL\./);
  at(".env.example", get(".env.example").replace("# AI_MODEL=", "# AI_MODEL=  # optional")); assert.doesNotMatch(pack("--check").out, /AI_MODEL/);
  r = n("scripts/doctor.mjs"); assert.doesNotMatch(r.out, /AI_MODEL/); assert.match(r.out, /missing: AI_KEY/); assert.match(r.out, /not installed\. Type: npm --prefix app ci/);
  const was = get("checks.json"); at("checks.json", JSON.stringify({ ...JSON.parse(was), needs: [{ run: "node --version", match: "v\\d", say: "Node" }, { run: "node --version", match: "^v1\\.", say: "Node 1: https://example.com" }] }));
  r = n("scripts/doctor.mjs"); assert.match(r.out, /ok    Node\r?\n/); assert.match(r.out, /FIX   This app needs Node 1: https/); at("checks.json", was);
  // A skill the project already had is one or the other, never half of each. Its own skills and commands are pointed out.
  assert.match(r = pack().out, /KEPT .*its own release/); assert.match(r, /LOOK .*grant/); assert.match(r, /SessionStart: node mine\.mjs/);
  assert.equal(get(".claude/skills/release/SKILL.md"), "the owner's own"); assert.ok(!existsSync(join(dir, ".agents/skills/release")));
  assert.doesNotMatch(pack("--take", "release").out, /KEPT .*release/); assert.match(get(".claude/skills/release/SKILL.md"), /^---\r?\nname: release/); assert.ok(existsSync(join(dir, ".agents/skills/release/SKILL.md")));
  // The database, where it is.
  const db = ".claude/skills/database/db.mjs"; r = n(db, "init"); assert.equal(r.code, 0, r.out); assert.match(r.out, /no supabase\/config\.toml.*--workdir app init/);
  // Supabase names it after the folder, and two projects named "app" would share one database.
  const kept = readFileSync(join(dir, "database.json"), "utf8"); mkdirSync(join(dir, "app/supabase"), { recursive: true }); writeFileSync(join(dir, "app/supabase/config.toml"), 'project_id = "app"\n');
  rmSync(join(dir, "database.json")); assert.match(n(db, "init").out, /project_id .* is "app"/);
  rmSync(join(dir, "app/supabase/config.toml")); writeFileSync(join(dir, "database.json"), kept);
  const c = JSON.parse(get("database.json")); assert.equal(c.changes, "app/supabase/migrations"); assert.equal(c.reset, "npx supabase --workdir app db reset --local"); assert.doesNotMatch(c.start, /storage-api/);
  // The app's own settings files count too, and what is in the one at the top reaches the app.
  at("database.json", JSON.stringify({ ...c, start: "", update: "node -e 0", reset: "node -e 0", test: "" })); at(".env.local", "AI_KEY=k\nLOCAL_DATABASE_URL=postgresql://a:b@127.0.0.1:5/p\n"); at("show.cjs", "console.log(process.env.AI_KEY, process.env.DATABASE_URL)");
  assert.match(n(db, "run", "node", "show.cjs").out, /k postgresql:\/\/a:b@127\.0\.0\.1:5\/p/);
  at("app/.env.local", "POSTGRES_URL=postgresql://a:b@db.x.supabase.co/p\n"); r = n(db, "run", "node", "show.cjs"); assert.equal(r.code, 1); assert.match(r.out, /POSTGRES_URL -> db\.x\.supabase\.co  \(app\/\.env\.local\)/); rmSync(join(dir, "app/.env.local"));
  // A merged file is not edited, unless the owner says it was repaired so that it rebuilds.
  g("add", "-A"); g("commit", "-qm", "b", "--no-verify"); g("switch", "-qc", "fix"); at("app/supabase/migrations/1_a.sql", get("app/supabase/migrations/1_a.sql") + "alter table orders add column if not exists note text;\n");
  assert.match(n(db, "check").out, /STOP .*edited after it was merged/); at("database.json", JSON.stringify({ ...c, repaired: ["app/supabase/migrations/1_a.sql"] })); r = n(db, "check"); assert.equal(r.code, 0, r.out); assert.match(r.out, /LOOK .*repaired/);
});

// A stand-in for Yogurt's helper. Two lines are there at the start, and one more is said every 5 seconds.
const YOGURT = `import datetime, json, os, sys, time
born = os.path.join(os.path.dirname(__file__), "born")
if not os.path.exists(born): open(born, "w").close()
start = os.path.getmtime(born)
said = ["Can we look at the café page?", "Sure → it is slow today.", "I will send a draft on Friday.", "Thank you.", "One more thing.", "The list needs a search."]
for raw in sys.stdin:
    m = json.loads(raw)
    if "id" not in m: continue
    r = {"serverInfo": {"name": "yogurt"}}
    if m["method"] == "tools/call":
        n = min(len(said), 2 + int((time.time() - start) / 5))
        r = {"content": [{"type": "text", "text": json.dumps({"meeting_id": "m1", "start": datetime.datetime.fromtimestamp(start, datetime.timezone.utc).isoformat().replace("+00:00", "Z"), "transcribing_live": True,
             "lines": [{"start_ms": i * 5000, "end_ms": i * 5000 + 900, "speaker": "Me" if i % 2 == 0 else "Them", "is_me": i % 2 == 0, "text": t} for i, t in enumerate(said[:n])]})}]}
    print(json.dumps({"jsonrpc": "2.0", "id": m["id"], "result": r}), flush=True)
`;
test("a hook the owner edited keeps the ones it works with, and a missing type check is pointed out", () => {
  const dir = join(base, "edited"), hook = (f) => join(dir, "scripts/hooks", f), src = (f) => readFileSync(join(kit, "hooks/scripts", f), "utf8"), g = (...a) => run("git", ["-C", dir, ...a]);
  mkdirSync(join(dir, "scripts/hooks"), { recursive: true }); g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com");
  writeFileSync(join(dir, "package.json"), '{"name":"e","scripts":{"dev":"vite","test":"node -e 0"}}'); writeFileSync(join(dir, "tsconfig.json"), "{}");
  writeFileSync(hook("bash-guard.mjs"), src("bash-guard.mjs") + "// mine\n"); writeFileSync(hook("session-release.mjs"), src("session-release.mjs")); g("add", "-A"); g("commit", "-qm", "a");
  const only = () => run(process.execPath, [join(kit, "student-build", "install.mjs"), dir, "--only"]);
  const r = only(); assert.equal(r.code, 0, r.out); assert.ok(existsSync(hook("session-release.mjs")), r.out); assert.match(r.out, /bash-guard\.mjs was edited here/); assert.match(r.out, /no script checks the types/);
  writeFileSync(hook("bash-guard.mjs"), src("bash-guard.mjs")); only(); for (const f of ["bash-guard.mjs", "session-release.mjs"]) assert.ok(!existsSync(hook(f)), f);
});

test("listen follows a call from start to stop, and carries on after a crash", async () => {
  const win = process.platform === "win32", dir = join(base, "listen here"), calls = join(base, "my calls"), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  cpSync(join(kit, "skills", "listen", "scripts"), dir, { recursive: true }); writeFileSync(join(dir, "stand_in.py"), YOGURT);
  // Windows has a python3 that only opens the Store, so ask each name for its version.
  const [py, ...first] = (win ? [["py", "-3"], ["python"], ["python3"]] : [["python3"]]).find(([c, ...a]) => /^Python 3/.test(run(c, [...a, "--version"]).out)) ?? assert.fail("no Python");
  const e = { ...env, LISTEN_HOME: calls, LISTEN_ME: "Sam", LISTEN_APP: "yogurt", YOGURT_MCP: join(dir, "stand_in.py") }, args = [...first, "-u", join(dir, "call.py")];
  const call = (...a) => { const r = run(py, [...args, ...a], { env: e }); assert.equal(r.code, 0, `${a.join(" ")}\n${r.out}`); return r.out; };
  const until = async (what, yes) => { for (const end = Date.now() + 40000; !yes(); await wait(300)) assert.ok(Date.now() < end, `waited for ${what}\n${heard}`); };
  let heard = "", folder;
  try {
    // Pictures only on Windows: a Mac asks a person to allow them first.
    const began = call("start", "Shop review", "--with", "Alex", "--every", "2", ...(win ? [] : ["--no-snaps"]));
    folder = began.split(/\r?\n/)[0]; assert.match(began, /Yogurt: recording, 2 lines so far/); if (win) assert.doesNotMatch(folder, /\\/);
    const follow = spawn(py, [...args, "follow"], { env: e }); let ended = false;
    follow.stdout.setEncoding("utf8").on("data", (t) => (heard += t)); follow.stderr.on("data", (t) => (heard += t)); follow.on("close", () => (ended = true));
    await until("the first lines", () => /M Sam: Can we look at the café page\?/.test(heard) && /M Alex: Sure → it is slow today\./.test(heard));
    await until("a line said later", () => /Sam: I will send a draft on Friday\./.test(heard));
    assert.match(call("status"), /recorder: running \| lines: [3-6]/); assert.match(call("recent"), /^\d{1,2}:\d\d:\d\d [AP]M Sam: Can we/m);
    if (win) {
      const p = call("snap").trim(), jpg = readFileSync(p); assert.equal(jpg.readUInt16BE(0), 0xffd8); assert.ok(statSync(p).size > 2000);
      await until("a picture by itself", () => readdirSync(folder).some((f) => /^\d{8}-\d{6}\.jpg$/.test(f)));
    }
    process.kill(Number(readFileSync(join(folder, "recorder.pid"), "utf8")), "SIGKILL");
    await until("the crash to be noticed", () => /the recorder is not running/.test(heard)); assert.match(call("status"), /recorder: stopped/);
    call("resume"); await until("the recorder", () => /recorder: running/.test(call("status")));
    assert.match(call("stop"), /^[3-6] lines, \d+ snapshots/); await until("the end", () => ended); assert.match(heard, /Call ended\./);
    assert.doesNotMatch(heard, /Traceback|snapshots are failing/); assert.match(call("status"), /recorder: stopped/);
    const line = readFileSync(join(folder, "timeline.md"), "utf8"); assert.match(line, /^# Shop review, [A-Z][a-z]+ \d{1,2}, \d{4}$/m); assert.match(line, /Alex: Sure → it is slow today\./);
    assert.equal(readFileSync(join(folder, "recorder.log"), "utf8"), "");
  } finally { if (folder) run(py, [...args, "stop"], { env: e }); }
});

test("a new project is private, clean and closed to everyone else before anything is sent", () => {
  const win = process.platform === "win32", bin = join(base, "bin2"), log = join(base, "calls.txt"), src = join(base, "house"), far = join(base, "house.git");
  for (const d of [bin, src]) mkdirSync(d, { recursive: true });
  writeFileSync(log, ""); run("git", ["init", "-q", "--bare", far]);
  // A stand-in for GitHub: remembers what was asked for.
  writeFileSync(join(bin, "gh.mjs"), 'import fs from "node:fs"; const a = process.argv.slice(2).join(" "), L = process.env.LOG, seen = fs.readFileSync(L, "utf8"); fs.appendFileSync(L, a + "\\n"); const made = seen.includes("repo create"); if (/^api orgs/.test(a)) console.log(process.env.BASEP); else if (/visibility$/.test(a)) { if (!made) { console.error("HTTP 404"); process.exit(1); } console.log(process.env.VIS || "private"); } else if (/^api users/.test(a)) console.log("sam (Sam)"); else if (/rulesets/.test(a)) { const R = L + ".tags"; if (!process.env.TEAM) { console.error("HTTP 403"); process.exit(1); } if (/POST|PUT/.test(a)) { fs.writeFileSync(R, fs.readFileSync(0)); console.log(JSON.stringify({ id: 5 })); } else if (/jq/.test(a)) { if (fs.existsSync(R)) console.log("5"); } else console.log(fs.readFileSync(R, "utf8")); } else if (/protection/.test(a)) { if (!process.env.TEAM) { console.error("Upgrade to GitHub Team (HTTP 403)"); process.exit(1); } if (/PUT/.test(a)) fs.writeFileSync(L + ".rules", fs.readFileSync(0)); else { const w = JSON.parse(fs.readFileSync(L + ".rules", "utf8")); if (process.env.TEAM === "partly") w.required_pull_request_reviews.dismiss_stale_reviews = false; console.log(JSON.stringify({ ...w, allow_force_pushes: { enabled: w.allow_force_pushes }, allow_deletions: { enabled: w.allow_deletions } })); } }');
  if (win) { writeFileSync(join(bin, "gh.cmd"), `@"${process.execPath}" "${join(bin, "gh.mjs")}" %*\r\n`); } else { writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, "gh.mjs")}" "$@"\n`); chmodSync(join(bin, "gh"), 0o755); }
  const e = { ...env, PATH: [bin, env.PATH || env.Path].join(delimiter), LOG: log, BASEP: "none" }; delete e.Path;
  const g = (...a) => run("git", ["-C", src, ...a]), p = (args, more = {}) => run(process.execPath, [join(kit, "student-build/project.mjs"), ...args], { env: { ...e, ...more } }), calls = () => readFileSync(log, "utf8");
  g("init", "-q", "-b", "main"); g("config", "user.name", "T"); g("config", "user.email", "t@example.com"); writeFileSync(join(src, "a.txt"), "a"); g("add", "-A"); g("commit", "-qm", "a");
  const cmd = ["new", "product", "House Tool", "--from", src, "--team", "sam"], keys = () => run(process.execPath, [join(kit, "student-build/files/scripts/checks.mjs"), "--keys", src]);
  if (win) return; // The real gh is a program Windows can start. This stand-in is not.
  let r = p(cmd, { BASEP: "read" }); assert.equal(r.code, 1); assert.match(r.out, /Every member .* can open every private project/);
  r = p(cmd); assert.equal(r.code, 0, r.out); assert.match(r.out, /would make ai-foundry-byu\/product-house-tool, private/); assert.match(r.out, /Nothing was changed/); assert.doesNotMatch(calls(), /create|PUT/);
  // What is on a branch would become main with nobody looking at it.
  g("switch", "-qc", "handoff"); r = p([...cmd, "--go"]); assert.equal(r.code, 1); assert.match(r.out, /on the branch "handoff"/); assert.doesNotMatch(calls(), /create|PUT/); g("switch", "-q", "main");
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
  r = p(["protect", "product-house-tool", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out); assert.match(r.out, /main is protected/); assert.match(r.out, /only the mentor makes them/);
  const tags = () => JSON.parse(readFileSync(log + ".tags", "utf8")).rules.map((x) => x.type); assert.deepEqual(tags(), ["creation", "update", "deletion"]);
  const rules = () => JSON.parse(readFileSync(log + ".rules", "utf8"));
  assert.equal(rules().required_pull_request_reviews.require_code_owner_reviews, true);
  r = p(["protect", "product-house-tool", "--trust", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out); assert.match(r.out, /from any teammate/); assert.deepEqual(tags(), ["update", "deletion"]);
  assert.equal(rules().required_status_checks.strict, true); r = p(["protect", "product-house-tool", "--busy", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out); assert.equal(rules().required_status_checks.strict, false); p(["protect", "product-house-tool", "--trust", "--go"], { TEAM: "yes" });
  assert.equal(rules().required_pull_request_reviews.require_code_owner_reviews, false); assert.equal(rules().required_pull_request_reviews.required_approving_review_count, 1);
  r = p(["protect", "product-house-tool", "--reviews", "77", "--go"], { TEAM: "yes" }); assert.equal(r.code, 0, r.out);
  assert.equal(rules().required_pull_request_reviews.required_approving_review_count, 0); assert.deepEqual(rules().required_status_checks.checks, [{ context: "checks" }, { context: "Foundry review", app_id: 77 }]);
  assert.equal(p(["protect", "product-house-tool", "--reviews"]).code, 1); assert.equal(p(["protect", "product-house-tool", "--reviews", "77", "--trust"]).code, 1);
  r = p(["protect", "product-house-tool", "--go"], { TEAM: "partly" }); assert.equal(r.code, 1); assert.match(r.out, /partly protected.*new commit cancels/);
  assert.equal(p(["protect", "product-house-tool", "--go"]).code, 1); assert.equal(p(["protect", "../other"]).code, 1);
  r = p(["new", "client", "other", "--from", src, "--go"]); assert.equal(r.code, 1); assert.match(r.out, /already belongs to/);
});
