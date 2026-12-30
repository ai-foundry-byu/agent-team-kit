#!/usr/bin/env node
/**
 * Is this computer ready to work on this app? Turns on the project's git
 * checks, reports the rest, and changes nothing else. Prints one line each:
 * ok, FIX (with what to do), or note.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

process.chdir(join(dirname(fileURLToPath(import.meta.url)), ".."));
const out = (cmd, ...a) => {
  try {
    return execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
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
const example = [".env.example", ".env.sample"].find((f) => existsSync(f));
if (example) {
  const mine = [".env", ".env.local"].filter((f) => existsSync(f)).flatMap(names);
  const missing = names(example).filter((n) => !mine.includes(n));
  missing.length ? fix(`Your .env is missing: ${missing.join(", ")}. HANDOFF.md says who to ask.`) : ok("every setting in " + example + " has a value here");
}
if (Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length && !existsSync("node_modules")) {
  const c = existsSync("checks.json") ? JSON.parse(readFileSync("checks.json", "utf8")) : {};
  fix(`Packages are not installed. Type: ${c.install || "npm install"}`);
}
for (const s of existsSync(".agents/skills") ? readdirSync(".agents/skills") : []) {
  const [a, b] = [`.agents/skills/${s}/SKILL.md`, `.claude/skills/${s}/SKILL.md`];
  if (existsSync(a) && (!existsSync(b) || readFileSync(a, "utf8") !== readFileSync(b, "utf8")))
    note(`the ${s} skill differs between Codex (.agents) and Claude Code (.claude). Copy the newer one over the other.`);
}
console.log(fixes ? `\n${fixes} thing${fixes > 1 ? "s" : ""} to fix.` : "\nReady.");
process.exit(fixes ? 1 : 0);
