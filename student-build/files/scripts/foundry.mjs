#!/usr/bin/env node
/**
 * The `foundry` command: client work in Claude Code, on the Foundry's Claude account, kept apart from a personal one.
 *
 *   foundry                  open the project you are in, or your only one, or pick from a list
 *   foundry <project>        open one project
 *   foundry add <owner/repo> download a project from GitHub into the Foundry folder, and open it
 *   foundry login            sign in to the Foundry's Claude account
 *   foundry chrome [address] open the Foundry's Chrome profile
 *   foundry ls | check
 *   node foundry.mjs setup   put the command on this computer. Safe to run again
 *
 * Two hooks call this file before each prompt. "guard" (Foundry account) refuses a folder outside the Foundry folder.
 * "guard-project" (in each client project) refuses any other account. They catch mistakes. They do not stop someone determined.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, realpathSync, copyFileSync, chmodSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import { homedir } from "node:os";
import { basename, delimiter, join, relative, resolve, sep, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const win = process.platform === "win32", mac = process.platform === "darwin", home = homedir();
const HUB = join(home, "foundry"), CONFIG = join(home, ".claude-foundry"), BIN = join(home, ".local", "bin"), SELF = join(CONFIG, "foundry.mjs");
const say = (m) => console.log(m), stop = (m, code = 1) => { console.error(m); process.exit(code); };
const real = (p) => { let r = resolve(p); try { r = realpathSync.native(r); } catch {} return win || mac ? r.toLowerCase() : r; };
const inside = (p, top) => { const r = relative(real(top), real(p)); return r === "" || (r !== ".." && !r.startsWith(".." + sep) && !isAbsolute(r)); };
const projects = () => (existsSync(HUB) ? readdirSync(HUB, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(HUB, d.name, ".git"))).map((d) => d.name).sort() : []);

/** Settings for the Foundry account. Keys in the shell would be used instead of the account, so they are taken out. */
const env = { ...process.env, CLAUDE_CONFIG_DIR: CONFIG };
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY"]) delete env[k];

/** Find a program. Windows needs its full name, and a .cmd file needs a shell. */
const find = (name) => {
  const names = win ? [name + ".exe", name + ".cmd"] : [name];
  for (const n of names) for (const d of [...(process.env.PATH || process.env.Path || "").split(delimiter), BIN]) if (d && existsSync(join(d, n))) return join(d, n);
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

async function open(name, args = []) {
  const a = account();
  if (a.problem) stop("STOP  " + a.problem);
  const dir = join(HUB, name);
  say(`${name}, as ${a.email} (${a.org})`);
  process.chdir(dir);
  process.exit(run("claude", ["--chrome", ...args], { cwd: dir }).status ?? 1);
}

function setup() {
  for (const d of [HUB, CONFIG, BIN]) mkdirSync(d, { recursive: true });
  const me = fileURLToPath(import.meta.url);
  if (real(me) !== real(SELF)) copyFileSync(me, SELF);
  // Two forms, because Git Bash does not find a .cmd by its short name.
  const sh = join(BIN, "foundry"), was = existsSync(sh) ? readFileSync(sh, "utf8") : "";
  if (was && !was.includes(".claude-foundry")) stop(`STOP  ${sh} is already a different command. Nothing there was changed.`);
  writeFileSync(sh, '#!/bin/sh\nexec node "$HOME/.claude-foundry/foundry.mjs" "$@"\n');
  chmodSync(sh, 0o755);
  if (win) writeFileSync(join(BIN, "foundry.cmd"), '@echo off\r\nnode "%USERPROFILE%\\.claude-foundry\\foundry.mjs" %*\r\n');
  const f = join(CONFIG, "settings.json");
  let s = {};
  if (existsSync(f)) try { s = JSON.parse(readFileSync(f, "utf8")); } catch { stop(`STOP  ${f} could not be read. Fix it and run this again.`); }
  if (!JSON.stringify(s).includes("foundry.mjs")) ((s.hooks ||= {}).UserPromptSubmit ||= []).push({ hooks: [{ type: "command", command: "node", args: [SELF, "guard"] }] });
  writeFileSync(f, JSON.stringify(s, null, 2) + "\n");
  say(`ok    the foundry command, its settings (${CONFIG}) and its folder (${HUB})`);
  if (!(process.env.PATH || process.env.Path || "").split(delimiter).some((d) => d && real(d) === real(BIN))) {
    if (win) {
      const r = spawnSync("powershell.exe", ["-NoProfile", "-Command", "$p=[Environment]::GetEnvironmentVariable('Path','User'); if (($p -split ';') -notcontains $env:FOUNDRY_BIN) { [Environment]::SetEnvironmentVariable('Path', ($p.TrimEnd(';') + ';' + $env:FOUNDRY_BIN).TrimStart(';'), 'User') }"], { env: { ...process.env, FOUNDRY_BIN: BIN } });
      say(r.status === 0 ? `ok    added ${BIN} to your PATH` : `FIX   add ${BIN} to your PATH`);
    } else {
      const rc = join(home, /bash/.test(process.env.SHELL || "") ? (mac ? ".bash_profile" : ".bashrc") : ".zshrc"), line = 'export PATH="$HOME/.local/bin:$PATH"';
      const now = existsSync(rc) ? readFileSync(rc, "utf8") : "";
      if (!now.includes(line)) writeFileSync(rc, (now && !now.endsWith("\n") ? now + "\n" : now) + line + "\n");
      say(`ok    ${rc} adds ${BIN} to your PATH`);
    }
  }
  if (!find("git")) say("FIX   Git is missing: https://git-scm.com/downloads");
  if (!find("gh")) say("FIX   The GitHub command line tool is missing: https://cli.github.com");
  else if (run("gh", ["auth", "status"], { stdio: "ignore" }).status !== 0) say("FIX   Not signed in to GitHub. Run: gh auth login");
  if (!find("claude")) say("FIX   Claude Code is missing: https://code.claude.com/docs/en/setup");
  say("\nOpen a new terminal window, then:\n  1. foundry login\n  2. foundry add <owner/repo>, which your mentor gives you\n  3. type /onboard");
}

async function login() {
  if (!find("claude")) stop("STOP  Claude Code is missing. Install it: https://code.claude.com/docs/en/setup");
  const opened = chrome("https://claude.ai/login");
  say(`${opened ? "A separate Chrome window is opening. It is your Foundry profile." : "Open Chrome and add a profile named Foundry."}

  1. In that window, sign in to Claude with the account your mentor invited to the Team.
  2. Add the Claude extension there and sign in with the same account: https://claude.com/chrome
  3. Come back here. The next step prints a sign-in address. Press c to copy it, and paste it into THAT window.
     If a page opens in your usual Chrome, close it: it is your personal profile.
`);
  if (process.stdin.isTTY) { const { createInterface } = await import("node:readline/promises"); const r = createInterface({ input: process.stdin, output: process.stdout }); await r.question("Press Enter when steps 1 and 2 are done. "); r.close(); }
  run("claude", ["auth", "login", "--claudeai"]);
  const a = account();
  if (a.problem) stop("\nSTOP  " + a.problem);
  say(`\nok    signed in as ${a.email} (${a.org}). Your personal account is unchanged: it is still what plain "claude" uses.`);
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
  if (!mine || real(mine) !== real(CONFIG)) stop("This is a client project, and this is not the Foundry's Claude account. Close this, and in a terminal type: foundry\n(First time? node scripts/foundry.mjs setup)", 2);
} else if (cmd === "setup") setup();
else if (cmd === "login") await login();
else if (cmd === "chrome") chrome(rest[0]) || stop("Chrome was not found.");
else if (cmd === "ls") say(projects().join("\n") || "No projects yet. Run: foundry add <owner/repo>");
else if (cmd === "check") { const a = account(); a.problem ? stop("FIX   " + a.problem) : say(`ok    Foundry account: ${a.email} (${a.org})`); }
else if (cmd === "add") {
  if (!rest[0]) stop("Name the project: foundry add <owner/repo>");
  const name = basename(rest[0]).replace(/\.git$/, ""), to = join(HUB, name);
  if (!/^[\w.-]+$/.test(name) || /^\.+$/.test(name)) stop("That is not a GitHub project: " + rest[0]);
  if (!existsSync(to)) {
    mkdirSync(HUB, { recursive: true });
    const r = existsSync(rest[0]) || /^(https?|ssh|file):|^git@/.test(rest[0]) ? run("git", ["clone", rest[0], to]) : run("gh", ["repo", "clone", rest[0], to]);
    if (r.status !== 0) stop("STOP  That did not download. Check the name, and that you are signed in: gh auth status");
  }
  await open(name);
} else {
  const all = projects(), here = all.find((p) => inside(process.cwd(), join(HUB, p)));
  if (cmd && !cmd.startsWith("-")) all.includes(cmd) ? await open(cmd, rest) : stop(`No project named ${cmd} in ${HUB}.${all.length ? " You have: " + all.join(", ") : ""}\nTo download one: foundry add <owner/repo>`);
  const args = cmd ? [cmd, ...rest] : [];
  if (here) await open(here, args);
  if (!all.length) stop("No projects yet. Run: foundry add <owner/repo>, which your mentor gives you");
  if (all.length === 1) await open(all[0], args);
  if (!process.stdin.isTTY) stop("Which one? foundry <project>\n" + all.join("\n"));
  const { createInterface } = await import("node:readline/promises"), r = createInterface({ input: process.stdin, output: process.stdout });
  all.forEach((p, i) => say(`  ${i + 1}  ${p}`));
  const n = (await r.question("Which project? ")).trim(); r.close();
  const pick = all[+n - 1] || all.find((p) => p === n);
  pick ? await open(pick, args) : stop("No project was picked.");
}
