#!/usr/bin/env node
/**
 * The local database, and what is about to change in the live one.
 *
 *   node db.mjs init           write database.json for this project, once
 *   node db.mjs run <command>  run a command on the LOCAL database. Starts it and brings it up to date first
 *   node db.mjs rebuild        wipe the local one, make it again from the change files, and run its tests
 *   node db.mjs check          read the new change files for risky steps
 *   node db.mjs where          which database each setting points at. Never prints a password
 *   node db.mjs live           before a release: does the live database match the change files it has run?
 *
 * One .env.local holds everything. The app's own names (DATABASE_URL) are the hosted database, for whoever has them. The
 * same names with LOCAL_ in front (LOCAL_DATABASE_URL) are this computer's, and "run" puts those in their place.
 * database.json holds this project's own commands, so it works with any database.
 */
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync, mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { connect } from "node:net";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { basename, join, relative } from "node:path";

const git = (...a) => { try { return execFileSync("git", ["-c", "core.quotepath=off", ...a], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const top = git("rev-parse", "--show-toplevel");
if (!top) { console.error("This is not a git project."); process.exit(1); }
process.chdir(top);
const read = (f) => readFileSync(f, "utf8");
/** Where the app is, when it is not at the top: "folder" in database.json. Its supabase/ or prisma/ folder is in there too. */
const FOLDER = (() => { try { return JSON.parse(read("database.json")).folder || ""; } catch { return ""; } })();
const inApp = (...p) => [FOLDER, ...p].filter(Boolean).join("/"), SUPA = `npx supabase${FOLDER ? ` --workdir ${FOLDER}` : ""}`;
const KINDS = {
  supabase: { kind: "supabase", changes: "supabase/migrations", start: "npx supabase start", reset: "npx supabase db reset --local", new: "npx supabase migration new {name}", update: "npx supabase migration up --local", test: "npx supabase test db --local", preview: "npx supabase db push --dry-run --linked", apply: "npx supabase db push --linked" },
  prisma: { kind: "prisma", changes: "prisma/migrations", start: "", reset: "npx prisma migrate reset --force", new: "npx prisma migrate dev --name {name}", update: "npx prisma migrate deploy", test: "", preview: "npx prisma migrate status", apply: "npx prisma migrate deploy" },
  other: { kind: "", changes: "", start: "", reset: "", new: "", update: "", test: "", preview: "", apply: "" },
};
const config = () => {
  if (!existsSync("database.json")) { console.error("There is no database.json. Run: node db.mjs init"); process.exit(1); }
  return JSON.parse(read("database.json"));
};

const DATA = /DATABASE|SUPABASE|POSTGRES|MYSQL|MONGO|REDIS|(^|_)(DB|PG)(_|$|HOST)|^DIRECT_URL$/i;
const NAMES = [".env", ".env.local", ".env.development", ".env.development.local"], FILES = [...(FOLDER ? NAMES.map((f) => inApp(f)) : []), ...NAMES];
const pairs = (f) => [...read(f).matchAll(/^[ \t]*(?:export[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*(?:"([^"\n]*)"|'([^'\n]*)'|([^#\r\n]*))/gm)].map((m) => [m[1], (m[2] ?? m[3] ?? m[4] ?? "").trim()]);
/** The LOCAL_ database settings, under the names the app uses. */
const locals = () => Object.fromEntries(FILES.filter((f) => existsSync(f)).flatMap(pairs).filter(([k, v]) => v && k.startsWith("LOCAL_") && DATA.test(k.slice(6))).map(([k, v]) => [k.slice(6), v]));
const hostOf = (name, value) => (/^[a-z][\w+.-]*:\/\/(?:[^@/\s]*@)?(\[[^\]]+\]|[^:/?\s,]+)/i.exec(value)?.[1] ?? (/HOST$/i.test(name) ? value.trim() : "")).replace(/^\[|\]$/g, "").toLowerCase();
/** Every database address in this shell or a .env file, by name. "covered" means a LOCAL_ one takes its place in "run". */
function addresses() {
  const mine = locals(), found = [], add = (name, value, from) => { const host = DATA.test(name) && hostOf(name, value); if (host) found.push({ name, host, value, from, covered: !name.startsWith("LOCAL_") && !!mine[name] }); };
  for (const [k, v] of Object.entries(process.env)) add(k, v, "this shell");
  for (const f of FILES) if (existsSync(f)) for (const [k, v] of pairs(f)) add(k, v, f);
  return found;
}
const local = (h) => /^(localhost|127(\.\d+){3}|::1|0\.0\.0\.0|host\.docker\.internal)$|\.(localhost|test)$/.test(h);

const stop = (m) => { console.error("STOP  " + m); process.exit(1); };
/** An app in a folder of its own does not read the .env files at the top, so they are passed to it. */
const passed = () => (FOLDER ? Object.fromEntries(NAMES.filter((f) => existsSync(f)).flatMap(pairs).filter(([k, v]) => v && !k.startsWith("LOCAL_"))) : {});
const env = () => ({ ...passed(), ...process.env, ...locals() });
const sh = (command, opt = {}) => spawnSync(command, { shell: true, stdio: "inherit", encoding: "utf8", maxBuffer: 1 << 28, env: env(), ...opt });

/** Nothing below may reach a database that is not on this computer. */
function onlyLocal(c, why) {
  const bad = addresses().filter((x) => x.name.startsWith("LOCAL_") && !local(x.host));
  if (bad.length) stop(`${bad.map((x) => x.name).join(", ")} must be an address on this computer.`);
  const far = addresses().filter((x) => !local(x.host) && !x.covered);
  if (far.length) stop(`${why}, and these are not on this computer:\n` + far.map((x) => `  ${x.name} -> ${x.host}  (${x.from})`).join("\n") + `\nGive each a local one in .env.local, with LOCAL_ in front of its name.`);
  if (/--(linked|remote|project-ref|db-url)\b/.test([c.start, c.reset, c.test, c.update].join(" "))) stop("start, reset, update and test in database.json must only touch the local database.");
}
/** A Supabase project's local addresses and keys, written into .env.local with LOCAL_ in front. */
function fill(c) {
  if (c.kind !== "supabase") return;
  const file = ".env.local", all = [".env.example", ".env.sample", ...FILES].filter((f) => existsSync(f)).flatMap(pairs).map(([k]) => k);
  const names = [...new Set(all.filter((k) => !k.startsWith("LOCAL_") && DATA.test(k)))];
  if (!names.length) return;
  if (spawnSync("git", ["check-ignore", "-q", file]).status !== 0) stop(".env.local is not ignored by git. Add it to .gitignore first.");
  const r = sh(`${SUPA} status -o json`, { stdio: ["ignore", "pipe", "ignore"] });
  let v; try { v = JSON.parse(r.stdout.slice(r.stdout.indexOf("{"))); } catch { return; }
  const value = (n) => (/SUPABASE_URL$/.test(n) ? v.API_URL : /(DATABASE|POSTGRES|DB)_(\w+_)?URL$|(DATABASE|POSTGRES|DB)_URL|^DIRECT_URL$/.test(n) ? v.DB_URL : /ANON_KEY$/.test(n) ? v.ANON_KEY : /PUBLISHABLE_(\w+_)?KEY$/.test(n) ? v.PUBLISHABLE_KEY : /SERVICE_ROLE(_KEY)?$/.test(n) ? v.SERVICE_ROLE_KEY : /SUPABASE_SECRET_KEY$/.test(n) ? v.SECRET_KEY : /JWT_SECRET$/.test(n) ? v.JWT_SECRET : "");
  let text = existsSync(file) ? read(file) : "";
  const was = text, now = existsSync(file) ? Object.fromEntries(pairs(file)) : {}, add = [];
  for (const n of names) {
    const x = value(n), k = "LOCAL_" + n;
    if (!x || now[k] === x) continue;
    if (k in now) text = text.replace(new RegExp(`^([ \\t]*(?:export[ \\t]+)?${k}[ \\t]*=).*$`, "m"), (_, a) => a + x); else add.push(`${k}=${x}`);
  }
  if (add.length) text = (text && !text.endsWith("\n") ? text + "\n" : text) + (/^# This computer's database/m.test(text) ? "" : (text ? "\n" : "") + "# This computer's database. Written by db.mjs, and used by npm run dev.\n") + add.join("\n") + "\n";
  const blank = names.filter((n) => !value(n) && /(ANON|PUBLISHABLE|SERVICE_ROLE|SECRET)(_\w*)?(_KEY)?$/.test(n) && /SUPABASE/.test(n));
  if (blank.length) console.log(`NOTE  Supabase gave no local value for ${blank.join(", ")}. If "start" in database.json leaves out gotrue (sign-in), its keys are not made. Take gotrue out of that list.`);
  if (text !== was) { writeFileSync(file, text, { mode: 0o600 }); console.log(`ok    .env.local has this computer's database settings`); }
}
/** What the local database was last built from. Kept beside git's own files, so it is never committed. */
const stamp = () => join(git("rev-parse", "--git-common-dir") || ".", "harness-database.json");
function built(c) {
  const h = (f) => createHash("sha256").update(read(f).replace(/\r\n/g, "\n")).digest("hex").slice(0, 16), walk = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : []);
  const seeds = [inApp("supabase/seed.sql"), ...walk(inApp("supabase/seeds")), inApp("prisma/seed.ts"), inApp("prisma/seed.js")].filter((f) => existsSync(f));
  return { files: Object.fromEntries((c.changes ? walk(c.changes) : []).sort().map((f) => [f.replaceAll("\\", "/"), h(f)])), seed: seeds.map(h).join() };
}
const remember = (c) => writeFileSync(stamp(), JSON.stringify(built(c)));
const reach = (host, port) => new Promise((done) => { const s = connect({ host, port, timeout: 1500 }); s.on("connect", () => { s.destroy(); done(true); }); for (const e of ["error", "timeout"]) s.on(e, () => { s.destroy(); done(false); }); });
async function up() {
  for (const v of Object.values(locals())) { const m = /^(postgres\w*|mysql|mongodb):\/\/(?:[^@/]*@)?(\[[^\]]+\]|[^:/?]+):(\d+)/i.exec(v); if (m) return reach(m[2].replace(/^\[|\]$/g, ""), +m[3]); }
  for (const v of Object.values(locals())) { const m = /^http:\/\/([^:/]+):(\d+)/i.exec(v); if (m) return reach(m[1], +m[2]); }
  return false;
}
/** Supabase calls itself "already running" when its containers are there but were stopped in Docker. "supabase stop" clears them and keeps the data. */
function begin(c) {
  if (sh(c.start).status === 0) return;
  const again = /^(.*\bsupabase\s(?:.*\s)?)start\b(.*)$/.exec(c.start), dir = /\s--workdir[= ]\S+/.exec(again?.[2])?.[0] || "";
  if (again && spawnSync("docker", ["info"], { stdio: "ignore" }).status === 0) {
    console.log("It did not start. Clearing the stopped containers and trying once more. The data stays.");
    if (sh(`${again[1]}stop${dir}`).status === 0 && sh(c.start).status === 0) return;
  }
  stop("The local database did not start. Is Docker open? Read the first error above.");
}
/** Started, settings written, and holding the same changes as this branch. */
async function ready(c) {
  if (c.start && !(await up())) {
    console.log(`Starting the local database. The first time takes a few minutes.\n>   ${c.start}`);
    begin(c);
    fill(c);
  } else if (c.start && !Object.keys(locals()).length) fill(c);
  onlyLocal(c, "this would use whatever .env.local points at");
  if (c.start && !Object.keys(locals()).length) stop("There are no LOCAL_ database settings in .env.local, and .env.example names none to fill in.");
  const now = built(c); let was = null;
  try { was = JSON.parse(read(stamp())); } catch {}
  if (was && JSON.stringify(was) === JSON.stringify(now)) return;
  const added = was && was.seed === now.seed && Object.entries(was.files).every(([f, h]) => now.files[f] === h);
  if (c.update && (added || !was)) {
    console.log(was ? "The local database is behind this branch. Adding the new changes." : "Checking that the local database has every change.");
    if (sh(c.update).status === 0) return remember(c);
    if (!was) stop("The local database does not match the change files. This wipes it and builds it again: node " + relative(process.cwd(), fileURLToPath(import.meta.url)).replaceAll("\\", "/") + " rebuild");
  }
  if (c.reset) {
    console.log("The local database was built from different change files. Building it again. It only holds synthetic data.");
    if (sh(c.reset).status !== 0) stop("It could not be built. Read the first error above.");
    remember(c);
  }
}
/** Compare the live structure with the change files the live database says it has run. */
function live() {
  const c = config();
  if (c.kind !== "supabase") stop('This comparison is written for Supabase. For another database, use its own: Prisma has "npx prisma migrate diff".');
  const url = addresses().find((x) => !x.name.startsWith("LOCAL_") && /^postgres/i.test(x.value) && (process.env.HARNESS_TEST_LIVE || !local(x.host)));
  if (!url) stop("There is no live database address here. The person who releases has it.");
  console.log(`Reading ${url.host}. Nothing there is changed.`);
  const q = (a) => `"${a}"`, quiet = { stdio: ["ignore", "pipe", "pipe"], env: process.env };
  const l = sh(`npx supabase migration list --db-url ${q(url.value)} --output-format json`, quiet);
  let ran; try { const j = JSON.parse(l.stdout.slice(l.stdout.search(/[[{]/))); ran = (Array.isArray(j) ? j : j.migrations ?? j.data?.migrations ?? j.data).map((m) => m.remote ?? m.Remote ?? "").filter(Boolean); } catch { stop("Could not read which changes the live database has run.\n" + (l.stderr || l.stdout || "").replaceAll(url.value, "<address>").trim().slice(-400)); }
  const mine = readdirSync(c.changes).filter((f) => /^\d+_.*\.sql$/.test(f)), id = (f) => f.split("_")[0];
  const lost = ran.filter((v) => !mine.some((f) => id(f) === v)), waiting = mine.filter((f) => !ran.includes(id(f)));
  const tmp = mkdtempSync(join(homedir(), ".harness-compare-"));
  let diff = "", failed = "";
  try {
    mkdirSync(join(tmp, "supabase", "migrations"), { recursive: true });
    copyFileSync(inApp("supabase/config.toml"), join(tmp, "supabase", "config.toml"));
    for (const f of mine) if (ran.includes(id(f))) copyFileSync(join(c.changes, f), join(tmp, "supabase", "migrations", f));
    const d = sh(`npx supabase --workdir ${q(tmp)} db diff --db-url ${q(url.value)} --schema public --output-format json`, quiet);
    if (d.status !== 0) failed = (d.stderr || "").replaceAll(url.value, "<address>").trim().slice(-600);
    // Only a readable answer counts. Anything else must not look like "no differences".
    let said; try { said = JSON.parse(d.stdout.slice(d.stdout.indexOf("{"))).diff; } catch {}
    if (typeof said !== "string") failed ||= "Supabase's answer could not be read. Update it: npm i -D supabase@latest"; 
    diff = clean(said || "").split(";").map((x) => x.trim()).filter((x) => /^(create|alter|drop|grant|revoke|comment)\b/i.test(x)).join(";\n");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  if (failed) stop("The comparison did not finish:\n" + failed);
  console.log(waiting.length ? `Waiting to run there: ${waiting.join(", ")}` : "Nothing is waiting to run there.");
  if (lost.length) console.log(`STOP  the live database ran changes that are not in this project: ${lost.join(", ")}`);
  if (diff) console.log(`STOP  the live structure was changed by hand. These are in the live database and in no change file:\n${diff}\nWrite them as a change file first, so every copy has them.`);
  if (lost.length || diff) process.exit(1);
  console.log("ok    the live database matches the change files it has run");
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "init") {
  if (existsSync("database.json")) { console.log("database.json is already here."); process.exit(0); }
  // At the top, or in the folder that holds the app.
  const nested = (k) => [...new Set(git("ls-files", "--", `*/${k}/*`).split("\n").filter((f) => !/node_modules|(^|\/)\./.test(f)).map((f) => f.slice(0, f.indexOf(`/${k}/`))))];
  const kind = existsSync("supabase") || nested("supabase/migrations").length ? "supabase" : existsSync("prisma") || nested("prisma").length ? "prisma" : "other", c = { ...KINDS[kind] };
  const homes = kind === "other" || existsSync(kind) ? [] : nested(kind === "supabase" ? "supabase/migrations" : "prisma"), folder = homes[0] || "";
  if (homes.length > 1) stop(`There is more than one database here: ${homes.join(", ")}. Write database.json by hand for the one the team uses, with "folder" naming where it is.`);
  if (folder) {
    if (/\s/.test(folder)) stop(`The folder "${folder}" has a space in its name, which these commands cannot use. Rename it first.`);
    if (kind === "supabase") for (const k of Object.keys(c)) c[k] = c[k].replace("npx supabase ", `npx supabase --workdir ${folder} `);
    else for (const k of Object.keys(c)) if (c[k].startsWith("npx prisma ")) c[k] += ` --schema ${folder}/prisma/schema.prisma`;
    c.changes = `${folder}/${c.changes}`; c.folder = folder;
  }
  if (kind === "supabase") {
    // All of Supabase wants about 7 GB of memory. Leave out what this app does not use.
    const uses = (re) => !!git("grep", "-lE", re, "--", "*.ts", "*.tsx", "*.js", "*.jsx", "*.mjs", "*.svelte", "*.vue", "*.py", ":!.claude", ":!.agents");
    const out = ["logflare", "vector", "imgproxy", ...(uses("\\.channel\\(") ? [] : ["realtime"]), ...(uses("\\.storage($|[^A-Za-z0-9_])") ? [] : ["storage-api"]), ...(existsSync([folder, "supabase/functions"].filter(Boolean).join("/")) ? [] : ["edge-runtime"])];
    c.start += " -x " + out.join(",");
  }
  writeFileSync("database.json", JSON.stringify(c, null, 2) + "\n");
  console.log(kind === "other" ? "Wrote database.json with blanks. Fill in this project's own commands." : `Wrote database.json for ${kind}${folder ? `, in ${folder}/` : ""}. Read each command before using it.`);
  if (kind === "supabase" && !existsSync(join(folder, "supabase", "config.toml"))) console.log(`NOTE  there is no supabase/config.toml, and nothing starts without it. Run: npx supabase${folder ? ` --workdir ${folder}` : ""} init`);
  else if (kind === "supabase") {
    // Supabase names a project after its folder, and two projects with one name share one database.
    const name = readFileSync(join(folder, "supabase", "config.toml"), "utf8").match(/^\s*project_id\s*=\s*"([^"]*)"/m)?.[1];
    if (folder && name === folder.split("/").pop()) console.log(`NOTE  project_id in ${folder}/supabase/config.toml is "${name}". Another project with that name would share this database. Use the repository's name.`);
  }
} else if (cmd === "where") {
  const a = addresses();
  if (!a.length) console.log("No database address found in this shell or the .env files.");
  for (const x of a) console.log(`${local(x.host) ? "LOCAL " : "REMOTE"} ${x.name} -> ${x.host}  (${x.from})`);
  const far = a.filter((x) => !local(x.host));
  if (far.length && far.every((x) => x.covered)) console.log('\nnpm run dev and "db.mjs run" use the LOCAL ones. Any other command uses the REMOTE ones.');
  process.exit(far.some((x) => !x.covered) ? 2 : 0);
} else if (cmd === "run") {
  if (!rest.length) stop("Name the command: db.mjs run next dev");
  await ready(config());
  // Stopping this stops the app too. Otherwise the app keeps its port after "npm run dev" is gone.
  const win = process.platform === "win32", line = rest.map((a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(" ");
  // "exec" puts the app in the shell's place. Linux's shell would otherwise stay between them and keep the signal to itself.
  const app = spawn(win ? line : `exec env ${line}`, { shell: true, stdio: "inherit", env: env() });
  for (const s of ["SIGTERM", "SIGHUP", "SIGINT"]) process.on(s, () => (win ? spawnSync("taskkill", ["/pid", String(app.pid), "/t", "/f"]) : s !== "SIGINT" && app.kill(s)));
  app.on("error", () => process.exit(1));
  app.on("exit", (code) => process.exit(code ?? 1));
} else if (cmd === "rebuild") {
  const c = config();
  onlyLocal(c, "this wipes a database");
  if (!c.reset) stop('database.json has no "reset" command.');
  for (const k of ["start", "reset", "test"]) if (c[k]) {
    if (k === "start" && (await up())) continue;
    console.log(`\n>   ${c[k]}`);
    if (k === "start") { begin(c); fill(c); continue; }
    const r = sh(c[k], { stdio: ["inherit", k === "test" ? "pipe" : "inherit", "inherit"] });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.status !== 0) stop(`"${c[k]}" failed. Read the first error above.`);
    if (k === "reset") remember(c);
    // Supabase calls it a success when it ran nothing.
    if (k === "test" && /NOTESTS|Files=0\b/.test(r.stdout)) stop("no test ran. Either there are none yet (put one in supabase/tests/), or Docker cannot see this folder: keep the project inside your home folder.");
  }
  console.log(c.test ? "\nok  rebuilt from nothing, and its tests pass" : "\nok  rebuilt from nothing. There are no database tests yet");
} else if (cmd === "live") live();
else if (cmd === "check") check();
else { console.error("node db.mjs init | where | check | rebuild"); process.exit(1); }

function check() {
  const c = config(), out = [], stop = (f, m) => out.push(["STOP", f, m]), look = (f, m) => out.push(["LOOK", f, m]);
  if (!c.changes) { console.log('LOOK  database.json does not say where the change files are ("changes").'); return; }
  const main = ["origin/main", "main", "origin/master", "master"].find((r) => git("rev-parse", "--verify", "--quiet", r));
  const base = main && git("merge-base", main, "HEAD");
  const was = new Set(base ? git("ls-tree", "-r", "--name-only", base, "--", c.changes).split("\n").filter(Boolean) : []);
  const now = [...new Set([...git("ls-files", "--", c.changes).split("\n"), ...git("ls-files", "--others", "--exclude-standard", "--", c.changes).split("\n")])].filter((f) => f && existsSync(f));
  for (const f of was) if (/\.sql$/.test(f)) {
    if (!existsSync(f)) stop(f, "was deleted. It has already run somewhere. Add a new change that undoes it");
    else if (git("hash-object", "--", f) === git("rev-parse", `${base}:${f}`)) continue;
    else if (c.repaired?.includes(f)) look(f, 'was repaired after it was merged ("repaired" in database.json). It will not run again on the live database. Check that the repair only makes a rebuild from nothing work');
    else stop(f, "was edited after it was merged. It will not run again. Add a new change instead");
  }
  const sql = now.filter((f) => /\.sql$/.test(f)), added = sql.filter((f) => !was.has(f)), numbers = {};
  for (const f of sql) { const n = /^(\d+)[_-]/.exec(basename(f))?.[1]; if (n) (numbers[n] ||= []).push(f); }
  for (const [n, fs] of Object.entries(numbers)) if (fs.length > 1 && fs.some((f) => added.includes(f))) stop(fs.join(" and "), `share the number ${n}. Renumber the new one`);
  const text = {};
  for (const f of added) text[f] = clean(read(f));
  const all = Object.values(text).join("\n");
  for (const f of added) for (const s of text[f].split(";").map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean)) {
    const t = s.length > 90 ? s.slice(0, 87) + "..." : s;
    if (/^truncate\b/i.test(s) || /^delete from\b(?!.*\bwhere\b)/i.test(s)) stop(f, `removes every record: ${t}`);
    else if (/^update\b(?!.*\bwhere\b)/i.test(s)) look(f, `changes every record: ${t}`);
    else if (/^(update|delete)\b/i.test(s)) look(f, `changes records, so it needs a Data diff: ${t}`);
    if (/^drop (table|schema|type|materialized view)\b/i.test(s) || /\bdrop column\b/i.test(s) || /^alter table\b.*\bdrop (?!column|constraint|default|not null|expression|identity)/i.test(s)) look(f, `loses what is stored there: ${t}`);
    if (/\brename (to|column)\b/i.test(s)) look(f, `breaks the version that is live until the new one is up: ${t}`);
    if (/\bset not null\b/i.test(s) || (/^alter table\b.*\badd (column )?/i.test(s) && /\bnot null\b/i.test(s) && !/\bdefault\b|\bgenerated\b|\bidentity\b/i.test(s))) look(f, `fails if a record already there has no value: ${t}`);
    if (/\balter column\b.*\btype\b/i.test(s)) look(f, `rewrites the column, and can lock the table: ${t}`);
    if (/^create (unique )?index (?!concurrently)/i.test(s)) look(f, `blocks writes to a large table while it builds: ${t}`);
    if (/\bsecurity definer\b/i.test(s) && !/\bset search_path\b/i.test(s)) look(f, `runs with its owner's rights and sets no search_path: ${t}`);
    if (/^create policy\b/i.test(s) && /\b(using|with check) ?\( ?true ?\)/i.test(s)) look(f, `lets in everyone the rule applies to: ${t}`);
    if (/\bdisable row level security\b/i.test(s)) stop(f, `turns off the rules on who can see what: ${t}`);
    const made = /^create table (?:if not exists )?((?:"?\w+"?\.)?"?\w+"?)/i.exec(s)?.[1];
    if (made && c.kind === "supabase") {
      const [name, schema = "public"] = made.replaceAll('"', "").split(".").reverse();
      if (schema.toLowerCase() === "public" && !new RegExp(`alter table (if exists )?(only )?("?public"?\\.)?"?${name}"? enable row level security`, "i").test(all.replace(/\s+/g, " "))) stop(f, `makes the table ${name} with no row level security, so anyone with the app's public key may be able to read it`);
    }
  }
  if (now.some((f) => !was.has(f) && !/\.(sql|toml|json|md)$/.test(f))) look(c.changes, "has change files that are not SQL. Read those yourself");
  for (const [k, f, m] of out) console.log(`${k}  ${f}: ${m}`);
  const n = out.filter((x) => x[0] === "STOP").length;
  console.log(out.length ? `\n${n} to fix, ${out.length - n} to look at, in ${added.length} new change file${added.length === 1 ? "" : "s"}` : `ok  ${added.length} new change file${added.length === 1 ? "" : "s"}, nothing risky found`);
  process.exitCode = n ? 1 : 0;
}
/** Without comments, text values and function bodies, so only real statements are read. */
function clean(s) {
  return s.replace(/\$(\w*)\$[\s\S]*?\$\1\$|'(?:[^']|'')*'|--[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m[0] === "$" || m[0] === "'" ? "''" : " "));
}
