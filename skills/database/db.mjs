#!/usr/bin/env node
/**
 * The parts of database work that should come out the same every time.
 *
 *   node db.mjs init      write database.json for this project, once
 *   node db.mjs where     which database does this project point at? Never prints a password
 *   node db.mjs check     read the change files added since main, and say what is risky
 *   node db.mjs rebuild   make the local database again from nothing, then run its tests
 *
 * database.json holds this project's own commands, so it works with any database:
 *   { "kind": "supabase", "changes": "supabase/migrations", "start": "...", "reset": "...",
 *     "new": "... {name}", "test": "...", "preview": "...", "apply": "..." }
 *
 * rebuild refuses unless every database address it can find is on this computer. check exits 1 on a STOP.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { basename } from "node:path";

const git = (...a) => { try { return execFileSync("git", ["-c", "core.quotepath=off", ...a], { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; } };
const top = git("rev-parse", "--show-toplevel");
if (!top) { console.error("This is not a git project."); process.exit(1); }
process.chdir(top);
const read = (f) => readFileSync(f, "utf8");
const KINDS = {
  supabase: { kind: "supabase", changes: "supabase/migrations", start: "npx supabase start", reset: "npx supabase db reset --local", new: "npx supabase migration new {name}", test: "npx supabase test db --local", preview: "npx supabase db push --dry-run --linked", apply: "npx supabase db push --linked" },
  prisma: { kind: "prisma", changes: "prisma/migrations", start: "", reset: "npx prisma migrate reset --force", new: "npx prisma migrate dev --name {name}", test: "", preview: "npx prisma migrate status", apply: "npx prisma migrate deploy" },
  other: { kind: "", changes: "", start: "", reset: "", new: "", test: "", preview: "", apply: "" },
};
const config = () => {
  if (!existsSync("database.json")) { console.error("There is no database.json. Run: node db.mjs init"); process.exit(1); }
  return JSON.parse(read("database.json"));
};

const OVER = ".env.localdb.local"; // the local database, under the same names as .env.local, laid on top of it
const pairs = (f) => [...read(f).matchAll(/^[ \t]*(?:export[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*(?:"([^"\n]*)"|'([^'\n]*)'|([^#\r\n]*))/gm)].map((m) => [m[1], (m[2] ?? m[3] ?? m[4] ?? "").trim()]);
const over = existsSync(OVER) ? Object.fromEntries(pairs(OVER)) : {};
/** Every database or Supabase address in this shell or in a local .env file, by name. "covered" means the local file replaces it. */
function addresses() {
  const found = [], add = (name, value, from) => {
    if (!/DATABASE|SUPABASE|POSTGRES|MYSQL|MONGO|REDIS|(^|_)(DB|PG)(_|$|HOST)/i.test(name)) return;
    const url = /^[a-z][\w+.-]*:\/\/(?:[^@/\s]*@)?(\[[^\]]+\]|[^:/?\s,]+)/i.exec(value)?.[1] ?? (/HOST$/i.test(name) ? value.trim() : "");
    if (url) found.push({ name, host: url.replace(/^\[|\]$/g, "").toLowerCase(), from, covered: from !== OVER && !!over[name] });
  };
  for (const [k, v] of Object.entries(process.env)) add(k, v, "this shell");
  for (const f of [".env", ".env.local", ".env.development", ".env.development.local", OVER]) if (existsSync(f)) for (const [k, v] of pairs(f)) add(k, v, f);
  return found;
}
const local = (h) => /^(localhost|127(\.\d+){3}|::1|0\.0\.0\.0|host\.docker\.internal)$|\.(localhost|test)$/.test(h);

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "init") {
  if (existsSync("database.json")) { console.log("database.json is already here."); process.exit(0); }
  const kind = existsSync("supabase") ? "supabase" : existsSync("prisma") ? "prisma" : "other";
  writeFileSync("database.json", JSON.stringify(KINDS[kind], null, 2) + "\n");
  console.log(kind === "other" ? "Wrote database.json with blanks. Fill in this project's own commands." : `Wrote database.json for ${kind}. Read each command before using it.`);
} else if (cmd === "where") {
  const a = addresses();
  if (!a.length) console.log("No database address found in this shell or the .env files.");
  for (const x of a) console.log(`${local(x.host) ? "LOCAL " : "REMOTE"} ${x.name} -> ${x.host}  (${x.from})`);
  const far = a.filter((x) => !local(x.host));
  if (far.length && far.every((x) => x.covered)) console.log(`\n"db.mjs run <command>" uses the LOCAL ones, from ${OVER}. A command without it uses the REMOTE ones.`);
  process.exit(far.some((x) => !x.covered) ? 2 : 0);
} else if (cmd === "run") {
  if (!rest.length) { console.error("Name the command: db.mjs run npm run dev"); process.exit(1); }
  if (!existsSync(OVER)) { console.error(`STOP  there is no ${OVER}, so this would use whatever .env.local points at. The database skill makes it.`); process.exit(1); }
  const bad = addresses().filter((x) => !local(x.host) && !x.covered);
  if (bad.length) { console.error(`STOP  these are not on this computer, and ${OVER} does not replace them:\n` + bad.map((x) => `  ${x.name} -> ${x.host}  (${x.from})`).join("\n")); process.exit(1); }
  process.exit(spawnSync(rest.join(" "), { shell: true, stdio: "inherit", env: { ...process.env, ...over } }).status ?? 1);
} else if (cmd === "rebuild") {
  const c = config(), far = addresses().filter((x) => !local(x.host) && !x.covered);
  if (far.length) { console.error("STOP  this wipes a database, and these are not on this computer:\n" + far.map((x) => `  ${x.name} -> ${x.host}  (${x.from})`).join("\n")); process.exit(1); }
  if (/--(linked|remote|project-ref|db-url)\b/.test([c.start, c.reset, c.test].join(" "))) { console.error("STOP  start, reset and test in database.json must only touch the local database."); process.exit(1); }
  if (!c.reset) { console.error('STOP  database.json has no "reset" command.'); process.exit(1); }
  for (const k of ["start", "reset", "test"]) if (c[k]) {
    console.log(`\n>   ${c[k]}`);
    const r = spawnSync(c[k], { shell: true, stdio: ["inherit", k === "test" ? "pipe" : "inherit", "inherit"], encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, ...over } });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.status !== 0) { console.error(`\nSTOP  "${c[k]}" failed. Read the first error above.`); process.exit(1); }
    // Supabase calls it a success when it ran nothing.
    if (k === "test" && /NOTESTS|Files=0\b/.test(r.stdout)) { console.error("\nSTOP  no test ran. Either there are none yet (put one in supabase/tests/), or Docker cannot see this folder: keep the project inside your home folder."); process.exit(1); }
  }
  console.log(c.test ? "\nok  rebuilt from nothing, and its tests pass" : "\nok  rebuilt from nothing. There are no database tests yet");
} else if (cmd === "check") check();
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
    else if (git("hash-object", "--", f) !== git("rev-parse", `${base}:${f}`)) stop(f, "was edited after it was merged. It will not run again. Add a new change instead");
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
