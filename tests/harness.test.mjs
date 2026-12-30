// The student pack, on this computer: install it in an empty project, then use what it installed.
//   node --test tests/harness.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const kit = join(import.meta.dirname, ".."), base = realpathSync(mkdtempSync(join(tmpdir(), "harness ")));
const home = join(base, "home"), app = join(base, "my app");
for (const d of [join(home, "Downloads"), app]) mkdirSync(d, { recursive: true });
const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: join(home, ".gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
for (const k of Object.keys(env)) if (/DATABASE|SUPABASE|POSTGRES/i.test(k)) delete env[k];
const run = (cmd, args, more = {}) => { const r = spawnSync(cmd, args, { cwd: app, env, encoding: "utf8", ...more }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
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
  git("add", "-A"); git("commit", "-qm", "pack", "--no-verify");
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
  assert.equal(node(db, "run", "node show.cjs").code, 1);
  put("show.cjs", "console.log('uses ' + process.env.DATABASE_URL)");
  put(".env.localdb.local", "DATABASE_URL=postgresql://a:b@127.0.0.1:54322/postgres\r\n");
  r = node(db, "run", "node", "show.cjs"); assert.equal(r.code, 0, r.out); assert.match(r.out, /uses postgresql:\/\/a:b@127\.0\.0\.1:54322\/postgres\r?\n$/);
  assert.equal(node(db, "where").code, 0);
  put(".env.local", "DATABASE_URL=postgresql://a:b@db.x.supabase.co/postgres\nOTHER_DATABASE_URL=postgresql://a:b@db.y.supabase.co/postgres\n");
  assert.equal(node(db, "run", "node", "show.cjs").code, 1);
});

test("the changes script sorts a change and knows when its page is out of date", () => {
  put("web/page.tsx", "export default () => <button>Save</button>\n");
  const c = ".claude/skills/changes/changes.mjs"; let r = node(c, "--save", "changes/x"); assert.equal(r.code, 0, r.out);
  r = node(c, "--still", "changes/x"); assert.match(r.out, /SAME/);
  put("web/page.tsx", "export default () => <button>Send</button>\n");
  r = node(c, "--still", "changes/x"); assert.match(r.out, /DIFFERENT/);
});
