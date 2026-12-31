#!/usr/bin/env node
/**
 * Is this computer ready to work on this app? Turns on the project's git
 * checks, reports the rest, and changes nothing else. Prints one line each:
 * ok, FIX (needed to build on this app, with what to do), or note (needed only for some skills).
 *
 * Keys: one .env.local. A LOCAL_ name is this computer's database, and db.mjs writes it. .env.example lists the names,
 * and grows with the app. keys.mjs hands the service keys to a teammate.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { totalmem } from "node:os";
import { dirname, join } from "node:path";

process.chdir(join(dirname(fileURLToPath(import.meta.url)), ".."));
const out = (cmd, ...a) => {
  try {
    return execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const mentor = out("git", "config", "--get", "student-build.role") === "mentor";
let fixes = 0;
const ok = (m) => console.log("ok    " + m);
const note = (m) => console.log("note  " + m);
const fix = (m) => (fixes++, console.log("FIX   " + m));

ok(`${{ darwin: "Mac", win32: "Windows", linux: "Linux" }[process.platform] || process.platform}, Node ${process.versions.node}`);
const pkg = existsSync("package.json") ? JSON.parse(readFileSync("package.json", "utf8")) : {};
const need = +(/\d+/.exec(pkg.engines?.node || "") || [20])[0];
if (+process.versions.node.split(".")[0] < need) fix(`This app needs Node ${need} or newer. Install it from nodejs.org.`);

const hp = out("git", "config", "--get", "core.hooksPath");
if (!hp && existsSync(".githooks/pre-push")) {
  out("git", "config", "core.hooksPath", ".githooks");
  ok("git checks turned on for this computer");
} else if (hp && hp !== ".githooks") note(`this project's git checks live in ${hp}`);
else ok("git checks are on");

out("git", "config", "user.name") && out("git", "config", "user.email")
  ? ok(`commits are signed as ${out("git", "config", "user.name")}`)
  : fix('Git does not know who you are: git config --global user.name "Your Name", and the same for user.email.');
/github\.com/.test(out("git", "remote", "get-url", "origin")) ? ok("connected to GitHub") : fix("No GitHub address. Clone the project instead of downloading a zip.");
if (!out("gh", "--version")) fix("The GitHub command line tool is missing: https://cli.github.com");
else spawnSync("gh", ["auth", "status"], { stdio: "ignore" }).status === 0 ? ok("signed in to GitHub") : fix("Not signed in to GitHub. Type: gh auth login");

const names = (f) => [...readFileSync(f, "utf8").matchAll(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => m[1]);
const DATA = /DATABASE|SUPABASE|POSTGRES|MYSQL|MONGO|(^|_)DB(_|$)|^DIRECT_URL$/, DB = [".claude/skills/database/db.mjs", ".agents/skills/database/db.mjs"].find((f) => existsSync(f));
const example = [".env.example", ".env.sample"].find((f) => existsSync(f)), hasDb = existsSync("database.json") && !!JSON.parse(readFileSync("database.json", "utf8")).start;
const mine = [".env", ".env.local"].filter((f) => existsSync(f)).flatMap(names);
if (example) {
  const missing = names(example).filter((n) => !n.startsWith("LOCAL_") && !mine.includes(n) && !(DATA.test(n) && mine.includes("LOCAL_" + n)));
  const data = missing.filter((n) => DATA.test(n)), keys = missing.filter((n) => !DATA.test(n));
  const own = keys.filter((n) => !/OAUTH|CLIENT|SUPABASE|PUBLIC/.test(n) && /(SESSION|COOKIE|JWT|AUTH|SIGNING|ENCRYPTION|CSRF)\w*(SECRET|KEY|SALT)$/.test(n)), asked = keys.filter((n) => !own.includes(n));
  if (own.length) fix(`Make up this computer's own ${own.join(", ")}: node scripts/keys.mjs make`);
  if (asked.length) fix(`Your .env.local is missing: ${asked.join(", ")}. Ask a teammate to run: node scripts/keys.mjs share`);
  if (data.length) fix(hasDb ? `No local database settings yet: ${data.join(", ")}. This starts it and writes them: node ${DB} run node -v` : `No database settings: ${data.join(", ")}. The database skill sets up a local one.`);
  if (!missing.length) ok("every setting in " + example + " has a value here");
}
// A setting the code reads that nobody listed breaks the app for the next person.
const listed = example ? [...names(example), ...[...readFileSync(example, "utf8").matchAll(/^#\s*([A-Z][A-Z0-9_]*)=.*#\s*optional\b/gim)].map((m) => m[1])] : [];
const used = new Set([...out("git", "grep", "-hoE", "(process\\.env\\.|import\\.meta\\.env\\.)[A-Z][A-Z0-9_]+", "--", "*.js", "*.jsx", "*.ts", "*.tsx", "*.mjs", "*.mts", "*.cjs", "*.vue", "*.svelte", ":!scripts", ":!checks", ":!tests", ":!test", ":!*/scripts/*", ":!.claude", ":!.agents").matchAll(/env\.([A-Z][A-Z0-9_]+)/g)].map((m) => m[1]));
const unlisted = [...used].filter((n) => !listed.includes(n) && !/^(NODE_ENV|CI|PORT|HOME|PATH|TMPDIR|DEBUG|DEV|PROD|MODE|SSR|BASE_URL|VERCEL\w*|AWS_LAMBDA\w*|NEXT_RUNTIME|GITHUB_\w+)$/.test(n));
if (unlisted.length) note(`the code reads ${unlisted.slice(0, 8).join(", ")}${unlisted.length > 8 ? ` and ${unlisted.length - 8} more` : ""}, but .env.example does not list ${unlisted.length > 1 ? "them" : "it"}. Add the name, with no value. If the app runs without it, write it as "# NAME=  # optional".`);
for (const f of [".env", ".env.local"].filter((f) => existsSync(f))) {
  for (const m of readFileSync(f, "utf8").matchAll(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*["']?[a-z][\w+.-]*:\/\/(?:[^@/\s]*@)?(\[[^\]]+\]|[^:/?\s"']+)/gim))
    if (DATA.test(m[1]) && !mine.includes("LOCAL_" + m[1]) && !/^(localhost|127(\.\d+){3}|\[::1\]|0\.0\.0\.0|host\.docker\.internal)$/i.test(m[2]))
      note(`${m[1]} in ${f} points at ${m[2]}, not at this computer, so the app here uses that database. The database skill can add a local one beside it, named LOCAL_${m[1]}.`);
  if (spawnSync("git", ["check-ignore", "-q", f]).status !== 0) fix(`${f} is not ignored by git, so its keys could be committed. Add it to .gitignore.`);
}
const c = existsSync("checks.json") ? JSON.parse(readFileSync("checks.json", "utf8")) : {}, top = c.folder ? c.folder + "/" : "";
const inner = top && existsSync(top + "package.json") ? JSON.parse(readFileSync(top + "package.json", "utf8")) : {};
if ((Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length && !existsSync("node_modules")) || (Object.keys({ ...inner.dependencies, ...inner.devDependencies }).length && !existsSync(top + "node_modules"))) {
  fix(`Packages are not installed. Type: ${c.install || "npm install"}`);
}
// What this project needs beyond Node, from checks.json.
for (const n of c.needs || []) {
  const r = spawnSync(n.run, { shell: true, encoding: "utf8", timeout: 20000 });
  r.status === 0 && new RegExp(n.match || "").test((r.stdout || "") + (r.stderr || "")) ? ok(n.say.split(/:\s/)[0]) : fix(`This app needs ${n.say}`);
}
if (existsSync("foundry.json") && !mentor && !process.env.GITHUB_ACTIONS) {
  const r = spawnSync(process.execPath, ["scripts/foundry.mjs", "check"], { encoding: "utf8" });
  r.status === 0 ? ok(r.stdout.trim().replace(/^ok\s+/, "")) : fix((r.stderr || "").trim().replace(/^FIX\s+/, "") || "The foundry command could not check the Claude account.");
}

// The app has to start on the local database unless it is told otherwise.
if (hasDb && pkg.scripts?.dev && !/db\.mjs run/.test(pkg.scripts.dev)) note('"npm run dev" does not go through "db.mjs run", so it uses whatever .env.local points at. The database skill says how to change it.');
const starts = hasDb && /^(.*\bsupabase\s(?:.*\s)?)start\b(.*)$/.exec(JSON.parse(readFileSync("database.json", "utf8")).start || ""), stopDb = starts ? `${starts[1]}stop${/\s--workdir[= ]\S+/.exec(starts[2])?.[0] || ""}` : "npx supabase stop";
const memory = Math.round(totalmem() / 2 ** 30);
if (hasDb && memory < 12) note(`this computer has ${memory} GB of memory. Close other apps while the local database runs, and stop it when you finish: ${stopDb}`);

// Tools that only some skills need.
const all = { ...pkg.dependencies, ...pkg.devDependencies, ...inner.dependencies, ...inner.devDependencies }, mac = process.platform === "darwin", win = process.platform === "win32";
if (hasDb && /supabase|docker/.test(readFileSync("database.json", "utf8"))) {
  if (!out("docker", "--version")) fix("Docker is missing. The local database runs in it: https://www.docker.com/products/docker-desktop");
  else spawnSync("docker", ["info"], { stdio: "ignore", timeout: 15000 }).status === 0 ? ok("Docker is running, for the local database") : fix("Docker is installed but not running. Open it, and wait until it says it is ready.");
}
if (all.playwright || all["@playwright/test"]) {
  const where = (existsSync("node_modules") || existsSync(top + "node_modules")) && out("node", "-e", "for(const n of ['playwright','@playwright/test'])try{console.log(require(require.resolve(n,{paths:['./','./" + top + "']})).chromium.executablePath());break}catch{}");
  if (where) existsSync(where) ? ok("Playwright has its browser") : note("Playwright has no browser yet. /user-test, /tour and /receipts need it: npx playwright install chromium");
} else if (all["playwright-core"]) note("This project has playwright-core, which uses the Chrome already on this computer. /user-test, /tour and /receipts work with it if Chrome is installed.");
else if (!Object.keys(all).length) note("Playwright is not in this project, which has no packages. /user-test, /tour and /receipts need it: install it in a temporary folder outside the project when one of them asks.");
else note("Playwright is not in this project. /user-test, /tour and /receipts need it. Ask your mentor before adding it: npm i -D playwright, then npx playwright install chromium");
out("ffmpeg", "-version") ? ok("ffmpeg, for tour videos") : note(`ffmpeg is missing. The /tour video needs it: ${mac ? "brew install ffmpeg" : win ? "winget install Gyan.FFmpeg" : "sudo apt install ffmpeg"}`);
if (win && spawnSync("bash", ["--version"], { stdio: "ignore" }).status !== 0) note("Git Bash was not found. It comes with Git for Windows (https://git-scm.com/downloads/win), and some skills write their commands for it. /listen needs it to follow a call.");
if (win) {
  // Windows has a python3 that only points to the Store, so each name is asked for its version.
  const py = ["py -3", "python", "python3"].find((c) => /^Python 3\.(9|\d\d)/.test(out(...c.split(" "), "--version")));
  py ? ok(`Python, for /listen. On this computer it is called ${py}`) : note("Python is missing. /listen needs it: winget install Python.Python.3.13");
}
if (mac && !out("python3", "--version")) note("Python is missing. /listen needs it: xcode-select --install");
if (existsSync(".vercel") || existsSync("vercel.json")) spawnSync("vercel --version", { shell: true, stdio: "ignore" }).status === 0 ? ok("Vercel command line tool, for whoever releases") : note("The Vercel command line tool is missing. Only whoever releases needs it: npm i -g vercel");

for (const s of existsSync(".agents/skills") ? readdirSync(".agents/skills") : []) {
  const [a, b] = [`.agents/skills/${s}/SKILL.md`, `.claude/skills/${s}/SKILL.md`];
  if (existsSync(a) && !existsSync(b)) note(`the ${s} skill is here for Codex (.agents) and not for Claude Code (.claude). Copy it over if Claude Code should have it.`);
  else if (existsSync(a) && readFileSync(a, "utf8") !== readFileSync(b, "utf8"))
    note(`the ${s} skill differs between Codex (.agents) and Claude Code (.claude). Copy the newer one over the other.`);
}
console.log(fixes ? `\n${fixes} thing${fixes > 1 ? "s" : ""} to fix.` : "\nReady.");
process.exit(fixes ? 1 : 0);
