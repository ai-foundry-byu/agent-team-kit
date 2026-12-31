#!/usr/bin/env node
/**
 * Hand this app's keys to a teammate, in person. Prints names, never values.
 *
 *   node scripts/keys.mjs share          writes one file to Downloads, to AirDrop or put on a USB stick
 *   node scripts/keys.mjs share --live   the same, with the live database, live payment and admin keys
 *   node scripts/keys.mjs make           makes up this computer's own sign-in secrets, which nobody shares
 *   node scripts/keys.mjs take [file]    adds the file's keys to .env.local here, then deletes the file
 *   node scripts/keys.mjs take --replace ... and replaces values that are different here
 *   node scripts/keys.mjs take --wait    ... and waits up to 9 minutes for the file to arrive
 *
 * With no file, take looks in Downloads, where AirDrop puts it. Not the Desktop: iCloud and OneDrive often copy that online.
 */
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync, rmSync, chmodSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

const from = process.cwd();
process.chdir(join(import.meta.dirname, ".."));
const stop = (m) => { console.error("STOP  " + m); process.exit(1); };
const parse = (t) => new Map([...t.matchAll(/^[ \t]*(?:export[ \t]+)?([A-Za-z_]\w*)[ \t]*=[ \t]*("(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^\n]*)/gm)].map((m) => [m[1], m[2].trim()]));
let name = "";
try { name = basename(execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()).replace(/\.git$/, ""); } catch {}
name = (name || basename(process.cwd())).replace(/[^\w.-]+/g, "-") + "-keys";
const [cmd, ...rest] = process.argv.slice(2), has = (f) => rest.includes(f), MINE = ".env.local";

/** What signs people in. Whoever holds the live one can sign in as anybody, and a made-up one works just as well on a laptop. */
const signs = (k) => !/OAUTH|CLIENT/.test(k) && (/(SESSION|COOKIE|JWT|AUTH|SIGNING|ENCRYPTION|CSRF)\w*(SECRET|KEY|SALT|PASSWORD)$/.test(k) || /(ACCESS|PASSWORD)_HASH$/.test(k));

if (cmd === "make") {
  const example = [".env.example", ".env.sample"].find((f) => existsSync(f));
  if (!example) stop("There is no .env.example to read the names from.");
  if (spawnSync("git", ["check-ignore", "-q", MINE]).status !== 0) stop(".env.local is not ignored by git. Add it to .gitignore first.");
  let text = existsSync(MINE) ? readFileSync(MINE, "utf8") : "";
  const mine = parse(text), add = [...parse(readFileSync(example, "utf8")).keys()].filter((k) => signs(k) && !/HASH$/.test(k) && !/^(NEXT_PUBLIC|VITE|PUBLIC)_|SUPABASE/.test(k) && !mine.get(k));
  for (const k of add) { const line = `${k}=${randomBytes(32).toString("hex")}`; text = mine.has(k) ? text.replace(new RegExp(`^[ \\t]*(?:export[ \\t]+)?${k}[ \\t]*=[^\\n]*`, "m"), line) : text + (text && !text.endsWith("\n") ? "\n" : "") + line + "\n"; }
  if (add.length) { writeFileSync(MINE, text, { mode: 0o600 }); chmodSync(MINE, 0o600); }
  console.log(add.length ? "Made up for this computer: " + add.join(", ") : "Nothing to make up.");
} else if (cmd === "share") {
  if (!existsSync(MINE)) stop("There is no .env.local here.");
  const all = parse(readFileSync(MINE, "utf8"));
  // The names are ordinary, so look at where an address points and at how a key starts.
  const far = (v) => { const h = /^["']?[a-z][\w+.-]*:\/\/(?:[^@/\s]*@)?(\[[^\]]+\]|[^:/?\s"']+)/i.exec(v)?.[1]; return !!h && !/^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0|host\.docker\.internal)$/i.test(h); };
  const hosted = [...all].some(([k, v]) => /SUPABASE.*URL/.test(k) && far(v));
  // Some projects keep the address, the user and the password of the database in separate settings.
  const DB = /^(LIVE_|PROD_)?(DB|PG|DATABASE|POSTGRES|MYSQL|SUPABASE_DB)_?(HOST\w*|USER\w*|PASS\w*|NAME|PORT)$/, near = (v) => /^["']?(localhost|127(\.\d+){3}|::1|0\.0\.0\.0|host\.docker\.internal)["']?$/i.test(v);
  const hosts = [...all].filter(([k, v]) => v && DB.test(k) && /HOST/.test(k)).map(([, v]) => v), local = hosts.length > 0 && hosts.every(near);
  // Any other password, a code that lets someone in, or the private half of a pair: held back too, since nobody can tell from the name what it opens.
  const opens = (k) => (/PASS(WORD|WD|PHRASE)?$/.test(k) && !DB.test(k)) || /(STAFF|ADMIN|INVITE|ACCESS|SIGNUP)_(CODE|PIN)$/.test(k) || /_PRIVATE(_KEY)?$/.test(k);
  const isLive = (k, v) => (DB.test(k) && !local) || opens(k) || /^(VERCEL_TOKEN|SUPABASE_ACCESS_TOKEN)$/.test(k) || /^["']?(sk|rk)_live_/.test(v) || signs(k) || /(^|_)ADMIN_(API_)?(KEY|TOKEN|SECRET|PASSWORD)$/.test(k) || (/DATABASE|POSTGRES|MYSQL|MONGO|(^|_)DB_/.test(k) && far(v)) || (hosted && /SERVICE_ROLE|SUPABASE_SECRET|DB_PASSWORD|SUPABASE_ACCESS_TOKEN/.test(k));
  // Each computer writes its own LOCAL_ database settings, when the app has a database.json.
  const full = [...all].filter(([k, v]) => v && !(k.startsWith("LOCAL_") && existsSync("database.json"))), send = full.filter(([k, v]) => has("--live") || !isLive(k, v)), held = full.filter(([k, v]) => !has("--live") && isLive(k, v)).map(([k]) => k);
  const down = join(homedir(), "Downloads"), file = join(existsSync(down) ? down : homedir(), name + ".env");
  writeFileSync(file, send.map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(`Wrote ${send.length} keys to ${file}\n  ${send.map(([k]) => k).join(", ")}`);
  if (held.length) console.log(`Left out, because they may reach live data, a release, real money, an admin account or everyone's sign-in: ${held.join(", ")}. Add --live to include them.`);
  if (held.some((k) => signs(k) && !/HASH$/.test(k))) console.log("Each person makes up their own sign-in secrets: node scripts/keys.mjs make");
  console.log("Mac to Mac: AirDrop it. Otherwise: a USB stick. Then delete it. They run: node scripts/keys.mjs take");
} else if (cmd === "take") {
  if (spawnSync("git", ["check-ignore", "-q", MINE]).status !== 0) stop(".env.local is not ignored by git. Add it to .gitignore first.");
  const given = rest.find((a) => !a.startsWith("--")), down = join(homedir(), "Downloads");
  const look = () => given ? resolve(from, given) : (existsSync(down) ? readdirSync(down) : []).filter((f) => f.startsWith(name) && f.endsWith(".env")).map((f) => join(down, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
  let found = look();
  for (let i = 0; has("--wait") && i < 270 && !(found && existsSync(found)); i++) { if (!i) console.log("Waiting for the keys to arrive in Downloads..."); await new Promise((r) => setTimeout(r, 2000)); found = look(); }
  if (!found || !existsSync(found)) stop(`No file named ${name}.env in Downloads. Give its path: node scripts/keys.mjs take <file>`);
  if (dirname(resolve(found)) === process.cwd() && basename(found).startsWith(".env")) stop("That is this project's own settings file.");
  const theirs = parse(readFileSync(found, "utf8"));
  if (!theirs.size) stop("That file has no keys in it. Nothing was changed.");
  let text = existsSync(MINE) ? readFileSync(MINE, "utf8") : "";
  const mine = parse(text), added = [], changed = [], kept = [];
  for (const [k, v] of theirs) {
    if (!mine.has(k)) { text += (text && !text.endsWith("\n") ? "\n" : "") + `${k}=${v}\n`; added.push(k); }
    else if (mine.get(k) === v) continue;
    else if (!mine.get(k) || has("--replace")) {
      const at = new RegExp(`^([ \\t]*(?:export[ \\t]+)?${k}[ \\t]*=[ \\t]*)("(?:[^"\\\\]|\\\\[\\s\\S])*"|'[^']*'|[^\\n]*)`, "m");
      text = text.replace(at, (_, a) => a + v); changed.push(k);
    } else kept.push(k);
  }
  writeFileSync(MINE, text, { mode: 0o600 });
  chmodSync(MINE, 0o600);
  if (added.length) console.log("Added: " + added.join(", "));
  if (changed.length) console.log("Filled in: " + changed.join(", "));
  if (kept.length) console.log(`Different here, and kept: ${kept.join(", ")}. Run it again with --replace to use theirs. The file is still at ${found}`);
  else { rmSync(found); console.log("Deleted " + found); }
  if (!added.length && !changed.length && !kept.length) console.log("You already had all of them.");
} else { console.error("node scripts/keys.mjs share [--live] | make | take [file] [--replace]"); process.exit(1); }
