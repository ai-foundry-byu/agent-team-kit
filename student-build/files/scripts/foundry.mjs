#!/usr/bin/env node
/**
 * The `foundry` command: client work in Claude Code, on the Foundry's Claude account, kept apart from a personal one.
 *
 *   foundry                  open the project you are in, or your only one, or pick from a list
 *   foundry <project>        open one project
 *   foundry start <owner/repo>  everything from sign-in to the first session. Safe to stop and run again
 *   foundry add <owner/repo> download another project, and open it
 *   foundry login            sign in to the Foundry's Claude account
 *   foundry chrome [address] open the Foundry's Chrome profile
 *   foundry done --url <address>  the last step of /onboard: checks that the app really runs here
 *   foundry ls | check | setup
 *
 * start.sh and start.ps1, at the top of the kit, install what is missing and then run "start".
 *
 * Two hooks call this file before each prompt. "guard" (Foundry account) refuses a folder outside the Foundry folder.
 * "guard-project" (in each client project) refuses any other account. They catch mistakes. They do not stop someone determined.
 */
import { existsSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, realpathSync, copyFileSync, chmodSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import { homedir } from "node:os";
import { basename, delimiter, join, relative, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = 4; // Raise this with every change. The newest copy a computer has seen is the one it keeps.
const win = process.platform === "win32", mac = process.platform === "darwin", home = homedir();
const HUB = join(home, "foundry"), CONFIG = join(home, ".claude-foundry"), BIN = join(home, ".local", "bin"), SELF = join(CONFIG, "foundry.mjs");
const NODE = join(home, ".local", "share", "foundry-node", "bin"), TODO = join(CONFIG, "start.json"), OPENER = join(CONFIG, "open-in-foundry-chrome");
const say = (m) => console.log(m), stop = (m, code = 1) => { console.error(m); process.exit(code); };
const real = (p) => { let r = resolve(p); try { r = realpathSync.native(r); } catch {} return win || mac ? r.toLowerCase() : r; };
const inside = (p, top) => { const r = relative(real(top), real(p)); return r === "" || (r !== ".." && !r.startsWith(".." + sep) && !isAbsolute(r)); };
const projects = () => (existsSync(HUB) ? readdirSync(HUB, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(HUB, d.name, ".git"))).map((d) => d.name).sort() : []);

/** Settings for the Foundry account. Keys in the shell would be used instead of the account, so they are taken out. */
const env = { ...process.env, CLAUDE_CONFIG_DIR: CONFIG };
const PATH = Object.keys(env).find((k) => k.toUpperCase() === "PATH") || "PATH";
env[PATH] = [existsSync(NODE) ? NODE : "", env[PATH], BIN].filter(Boolean).join(delimiter);
// On a Mac, sign-in pages open in the Foundry's Chrome profile and not in the personal one.
if (mac && existsSync(OPENER)) env.BROWSER = OPENER;
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) delete env[k];

/** Find a program. Windows needs its full name, and a .cmd file needs a shell. */
const find = (name) => {
  const names = win ? [name + ".exe", name + ".cmd"] : [name];
  // Folder by folder, the way Windows itself looks, so the first one on the PATH is the one that runs.
  for (const d of env[PATH].split(delimiter)) for (const n of names) if (d && existsSync(join(d, n))) return join(d, n);
};
const run = (name, args, opt = {}) => {
  const at = find(name);
  if (!at) return { status: 127, stdout: "" };
  const cmd = /\.cmd$/i.test(at), q = (s) => `"${String(s).replace(/"/g, '\\"')}"`;
  return cmd ? spawnSync([at, ...args].map(q).join(" "), { env, stdio: "inherit", encoding: "utf8", shell: true, ...opt }) : spawnSync(at, args, { env, stdio: "inherit", encoding: "utf8", ...opt });
};

/** Which account the Foundry settings are signed in to. */
function account() {
  if (!find("claude")) return { problem: "Claude Code is missing. Install it: https://code.claude.com/docs/en/setup" };
  let a;
  try { a = JSON.parse(run("claude", ["auth", "status"], { stdio: ["ignore", "pipe", "ignore"] }).stdout); } catch { return { problem: "Could not read which Claude account this is. Update Claude Code: claude update" }; }
  if (!a.loggedIn) return { problem: "Not signed in to the Foundry's Claude account yet. Run: foundry login" };
  if (!/^(team|enterprise)$/i.test(a.subscriptionType || "")) return { problem: `This is signed in as ${a.email || "a personal account"}, which is not a Team account. Run: foundry login` };
  return { email: a.email, org: a.orgName };
}

function chrome(url) {
  const args = ["--profile-directory=Foundry", ...(url ? [url] : [])];
  if (mac) return spawnSync("open", ["-na", "Google Chrome", "--args", ...args]).status === 0;
  const at = win ? [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean).map((d) => join(d, "Google", "Chrome", "Application", "chrome.exe")).find(existsSync) : find("google-chrome") || find("chromium");
  if (!at) return false;
  spawn(at, args, { detached: true, stdio: "ignore" }).unref();
  return true;
}

const ask = async (q) => { if (!process.stdin.isTTY) return null; const { createInterface } = await import("node:readline/promises"), r = createInterface({ input: process.stdin, output: process.stdout }); const a = await r.question(q); r.close(); return a.trim(); };
const gitIn = (dir, ...a) => (spawnSync("git", ["-C", dir, ...a], { encoding: "utf8", env }).stdout || "").trim();
const version = (f) => +(/^const VERSION = (\d+)/m.exec(existsSync(f) ? readFileSync(f, "utf8") : "")?.[1] || 0);

async function open(name, args = []) {
  const a = account();
  if (a.problem) stop("STOP  " + a.problem);
  const dir = join(HUB, name);
  say(`${name}, as ${a.email} (${a.org})`);
  process.chdir(dir);
  const newer = join(dir, "scripts", "foundry.mjs");
  if (version(newer) > version(SELF)) copyFileSync(newer, SELF);
  // Until /onboard is finished here, every start goes back to it.
  if (!args.length && existsSync(join(dir, ".claude", "skills", "onboard")) && !gitIn(dir, "config", "--get", "foundry.onboarded") && gitIn(dir, "config", "--get", "student-build.role") !== "mentor") args = ["/onboard"];
  process.exit(run("claude", ["--chrome", ...args], { cwd: dir }).status ?? 1);
}

function setup() {
  for (const d of [HUB, CONFIG, BIN]) mkdirSync(d, { recursive: true });
  const me = fileURLToPath(import.meta.url);
  if (real(me) !== real(SELF) && version(me) >= version(SELF)) copyFileSync(me, SELF);
  if (mac) { writeFileSync(OPENER, '#!/bin/sh\nexec open -na "Google Chrome" --args --profile-directory=Foundry "$1"\n'); chmodSync(OPENER, 0o755); env.BROWSER = OPENER; }
  // Two forms, because Git Bash does not find a .cmd by its short name.
  const sh = join(BIN, "foundry"), was = existsSync(sh) ? readFileSync(sh, "utf8") : "";
  if (was && !was.includes(".claude-foundry")) stop(`STOP  ${sh} is already a different command. Nothing there was changed.`);
  writeFileSync(sh, '#!/bin/sh\nPATH="$PATH:$HOME/.local/bin:$HOME/.local/share/foundry-node/bin"\nexec node "$HOME/.claude-foundry/foundry.mjs" "$@"\n');
  chmodSync(sh, 0o755);
  if (win) writeFileSync(join(BIN, "foundry.cmd"), '@echo off\r\nnode "%USERPROFILE%\\.claude-foundry\\foundry.mjs" %*\r\n');
  const f = join(CONFIG, "settings.json");
  let s = {};
  if (existsSync(f)) try { s = JSON.parse(readFileSync(f, "utf8")); } catch { stop(`STOP  ${f} could not be read. Fix it and run this again.`); }
  if (!JSON.stringify(s).includes("foundry.mjs")) ((s.hooks ||= {}).UserPromptSubmit ||= []).push({ hooks: [{ type: "command", command: "node", args: [SELF, "guard"] }] });
  writeFileSync(f, JSON.stringify(s, null, 2) + "\n");
  say(`ok    the foundry command, its settings (${CONFIG}) and its folder (${HUB})`);
  // start.sh and start.ps1 add to the PATH for themselves, so they pass on what it was.
  const was2 = (process.env.FOUNDRY_PATH_WAS ?? process.env.PATH ?? process.env.Path ?? "").split(delimiter), on = (x) => was2.some((d) => d && real(d) === real(x));
  if (!on(BIN) || (existsSync(NODE) && !on(NODE))) {
    if (win) {
      const r = spawnSync("powershell.exe", ["-NoProfile", "-Command", "$p=[Environment]::GetEnvironmentVariable('Path','User'); if (($p -split ';') -notcontains $env:FOUNDRY_BIN) { [Environment]::SetEnvironmentVariable('Path', ($p.TrimEnd(';') + ';' + $env:FOUNDRY_BIN).TrimStart(';'), 'User') }"], { env: { ...process.env, FOUNDRY_BIN: BIN } });
      say(r.status === 0 ? `ok    added ${BIN} to your PATH. The foundry command works in a new terminal window, not in this one` : `FIX   add ${BIN} to your PATH`);
    } else {
      const rc = join(home, /bash/.test(process.env.SHELL || "") ? (mac ? ".bash_profile" : ".bashrc") : ".zshrc"), line = 'export PATH="$HOME/.local/bin:' + (existsSync(NODE) ? "$HOME/.local/share/foundry-node/bin:" : "") + '$PATH"';
      const now = existsSync(rc) ? readFileSync(rc, "utf8") : "";
      if (!now.includes(line)) writeFileSync(rc, (now && !now.endsWith("\n") ? now + "\n" : now) + line + "\n");
      say(`ok    ${rc} adds ${BIN} to your PATH`);
      say("NOTE  the foundry command works in a new terminal window, not in this one.");
    }
  }
}

async function login() {
  if (!find("claude")) stop("STOP  Claude Code is missing. Install it: https://code.claude.com/docs/en/setup");
  say(`
Signing in to the Foundry's Claude account. Your own Claude account and Chrome stay as they are.
  First, open the email inviting you to the Claude Team, and accept it with the address it was sent to.
`);
  const opened = chrome("https://claude.ai/login");
  say(`${opened ? "A separate Chrome window is opening. It is your Foundry profile." : "Open Chrome and add a profile named Foundry."}
  1. In that window, sign in to Claude with the address that was invited.
  2. Add the Claude extension there, and sign in to it the same way: https://claude.com/chrome
`);
  await ask("Press Enter when both are done. ");
  say(mac ? "Now the same account for Claude Code. The page opens in that window: approve it there.\n" : "Now the same account for Claude Code. Press c to copy the address, and paste it into THAT window.\nIf a page opens in your usual Chrome, close it.\n");
  run("claude", ["auth", "login", "--claudeai"]);
  return account();
}

/** From nothing to the first session. Each step is skipped when it is already done. */
async function start(repo) {
  setup();
  if (!repo) try { repo = JSON.parse(readFileSync(TODO, "utf8")).repo; } catch {}
  if (repo) writeFileSync(TODO, JSON.stringify({ repo }));
  for (const [n, at] of [["git", "https://git-scm.com/downloads"], ["gh", "https://cli.github.com"], ["claude", "https://code.claude.com/docs/en/setup"]]) if (!find(n)) stop(`STOP  ${n} is missing. Install it: ${at}. Then run this again.`);
  let a = account();
  for (let i = 0; a.problem; i++) {
    if (i) { say("\nNot yet: " + a.problem); if ((await ask("Press Enter to try the sign-in again, or type q to stop here: ")) !== "") stop("Stopped. To go on later, type: foundry"); }
    a = await login();
  }
  say(`ok    Claude: ${a.email} (${a.org})`);
  const signedIn = () => run("gh", ["auth", "status", "--hostname", "github.com"], { stdio: "ignore" }).status === 0;
  if (!signedIn()) { say("\nSigning in to GitHub, with your own GitHub account."); run("gh", ["auth", "login", "--hostname", "github.com", "--git-protocol", "https", "--web"]); }
  if (!signedIn()) stop("STOP  GitHub sign-in did not finish. To go on, type: foundry");
  run("gh", ["auth", "setup-git"], { stdio: "ignore" });
  const me = (() => { try { return JSON.parse(run("gh", ["api", "user"], { stdio: ["ignore", "pipe", "ignore"] }).stdout); } catch { return null; } })();
  say(`ok    GitHub${me ? ": " + me.login : ""}`);
  // Git signs every commit with a name. Fill it in only if it is blank, with GitHub's private address.
  if (me && !gitIn(home, "config", "--global", "user.name")) gitIn(home, "config", "--global", "user.name", me.name || me.login);
  if (me && !gitIn(home, "config", "--global", "user.email")) gitIn(home, "config", "--global", "user.email", `${me.id}+${me.login}@users.noreply.github.com`);
  if (!repo) { rmSync(TODO, { force: true }); return projects().length ? pick([]) : say("\nReady. Your mentor gives you a project name. Then type: foundry add <owner/repo>"); }
  const name = await download(repo);
  rmSync(TODO, { force: true });
  await open(name);
}

/** Copy a project from GitHub into the Foundry folder. */
async function download(repo) {
  const name = basename(repo).replace(/\.git$/, ""), to = join(HUB, name), address = existsSync(repo) || /^(https?|ssh|file):|^git@/.test(repo);
  if (!/^[\w.-]+$/.test(name) || /^\.+$/.test(name)) stop("That is not a GitHub project: " + repo);
  mkdirSync(HUB, { recursive: true });
  while (!existsSync(join(to, ".git"))) {
    if (existsSync(to) && readdirSync(to).length) stop(`STOP  ${to} is there but is not a project. Move it, then type: foundry`);
    if ((address ? run("git", ["clone", repo, to]) : run("gh", ["repo", "clone", repo, to])).status === 0) break;
    say(`\nThat did not download. Most often the GitHub invitation is not accepted yet.${address ? "" : `\n  Accept it here, signed in as the same GitHub account: https://github.com/${repo}/invitations`}`);
    if ((await ask("Press Enter to try again, or type q to stop here: ")) !== "") stop("Stopped. To go on later, type: foundry");
  }
  return name;
}

/** The end of /onboard. "Ready" means the app answered, on this computer's database, and not only that tools are there. */
async function done(url) {
  const top = gitIn(process.cwd(), "rev-parse", "--show-toplevel");
  if (!top || !existsSync(join(top, "scripts", "doctor.mjs"))) stop("STOP  Run this inside the project.");
  const d = spawnSync(process.execPath, [join(top, "scripts", "doctor.mjs")], { cwd: top, encoding: "utf8", env });
  if (d.status !== 0) stop("STOP  The computer check is not clean yet:\n" + (d.stdout || "").split("\n").filter((l) => l.startsWith("FIX")).join("\n"));
  if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url || "")) stop("STOP  Start the app, then give its address: --url http://localhost:3000");
  let r; try { r = await fetch(url, { signal: AbortSignal.timeout(60000) }); } catch { stop(`STOP  Nothing answered at ${url}. Start the app with npm run dev.`); }
  if (r.status >= 400) stop(`STOP  ${url} answered with an error (${r.status}).`);
  gitIn(top, "config", "foundry.onboarded", new Date().toISOString().slice(0, 10));
  say(`ok    Ready. The app runs on this computer. From now on, type: foundry`);
}

async function pick(args) {
  const all = projects(), here = all.find((p) => inside(process.cwd(), join(HUB, p)));
  if (here) return open(here, args);
  if (all.length === 1) return open(all[0], args);
  if (!process.stdin.isTTY) stop("Which one? foundry <project>\n" + all.join("\n"));
  all.forEach((p, i) => say(`  ${i + 1}  ${p}`));
  const n = await ask("Which project? "), it = all[+n - 1] || all.find((p) => p === n);
  return it ? open(it, args) : stop("No project was picked.");
}

/** What a hook was told, as JSON. */
const told = () => { try { return JSON.parse(readFileSync(0, "utf8")); } catch { return {}; } };

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === "guard") {
  const cwd = told().cwd || process.cwd();
  if (!inside(cwd, HUB)) stop(`This is the Foundry's Claude account, and ${cwd} is not a Foundry project. For your own work, close this and type: claude`, 2);
} else if (cmd === "guard-project") {
  const top = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const mentor = spawnSync("git", ["-C", top, "config", "--get", "student-build.role"], { encoding: "utf8" }).stdout?.trim() === "mentor";
  if (mentor || process.env.GITHUB_ACTIONS || !existsSync(join(top, "foundry.json"))) process.exit(0);
  const mine = process.env.CLAUDE_CONFIG_DIR;
  if (!mine || real(mine) !== real(CONFIG)) stop("This is a client project, and this is not the Foundry's Claude account. Close this, and in a terminal type: foundry\n(First time? Paste the line your mentor sent you.)", 2);
} else if (cmd === "setup") { setup(); say("\nNext: foundry start <owner/repo>"); }
else if (cmd === "start") await start(rest[0]);
else if (cmd === "login") { const a = await login(); a.problem ? stop("\nSTOP  " + a.problem) : say(`\nok    signed in as ${a.email} (${a.org}). Your personal account is unchanged: plain "claude" still uses it.`); }
else if (cmd === "chrome") chrome(rest[0]) || stop("Chrome was not found.");
else if (cmd === "ls") say(projects().join("\n") || "No projects yet. Run: foundry add <owner/repo>");
else if (cmd === "check") { const a = account(); a.problem ? stop("FIX   " + a.problem) : say(`ok    Foundry account: ${a.email} (${a.org})`); }
else if (cmd === "done") await done(rest[rest.indexOf("--url") + 1]);
else if (cmd === "add") rest[0] ? await open(await download(rest[0])) : stop("Name the project: foundry add <owner/repo>");
else {
  const all = projects();
  if (cmd && !cmd.startsWith("-")) all.includes(cmd) ? await open(cmd, rest) : stop(`No project named ${cmd} in ${HUB}.${all.length ? " You have: " + all.join(", ") : ""}\nTo download one: foundry add <owner/repo>`);
  else if (!cmd && existsSync(TODO)) await start();
  else if (!all.length) stop("No projects yet. Your mentor gives you a name. Then: foundry start <owner/repo>");
  else await pick(cmd ? [cmd, ...rest] : []);
}
