#!/usr/bin/env node
/**
 * Runs before every shell command an agent makes, in Claude Code and in Codex.
 * Both send JSON on stdin; exit 2 with a message on stderr stops the command
 * and tells the agent why.
 *
 * It catches the common mistakes early. It is not a lock: the rule that cannot
 * be skipped is the branch protection on GitHub.
 *
 * The mentor's own computer: git config student-build.role mentor
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

let p = {};
try {
  p = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}
const raw = p.tool_input?.command;
const text = Array.isArray(raw) ? raw.join(" ") : raw || "";
if (!text) process.exit(0);

const git = (...a) => {
  try {
    return execFileSync("git", a, { cwd: p.cwd || process.cwd(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const handoff = () => {
  try {
    return readFileSync(join(git("rev-parse", "--show-toplevel"), "HANDOFF.md"), "utf8");
  } catch {
    return "";
  }
};
const stop = (m) => {
  process.stderr.write(m + "\n");
  process.exit(2);
};

// Quoted text (a commit message that mentions "git push") is not a command.
const bare = text.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2\b/g, " ").replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, (q) =>
  /\s/.test(q) ? " Q " : q.slice(1, -1),
);
/** Between two commits, only release notes and version numbers differ. */
const onlyNotes = (a, b) => git("diff", "--no-renames", "--name-only", a, b).split("\n").filter(Boolean).every((f) => {
  if (/(^|\/)(package|package-lock)\.json$/.test(f)) return git("diff", "--unified=0", a, b, "--", f).split("\n").filter((l) => /^[-+](?![-+]{2} )/.test(l)).every((l) => /^[-+]\s*"version":\s*"[^"]*",?\s*$/.test(l));
  return /(^|\/)(change-?log|release-?notes|releases|version)(\.\w+)?$/i.test(f);
});
const parts = bare.split(/&&|\|\||[;|\n]/).map((s) => s.trim());
const mentor = git("config", "--get", "student-build.role") === "mentor";
const isMain = (b) => /^(refs\/heads\/)?(main|master)$/.test(b);

// Databases: anything goes on this computer. The live one changes only in a release, by the mentor.
const LOCAL = /^(localhost|127(\.\d+){3}|\[?::1\]?|0\.0\.0\.0|host\.docker\.internal)$/i;
const setting = (name) => {
  if (process.env[name]) return process.env[name];
  const top = git("rev-parse", "--show-toplevel") || ".";
  for (const f of [".env.local", ".env"]) {
    const p2 = join(top, f), m = existsSync(p2) && new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=\\s*["']?([^"'\\n]+)`, "m").exec(readFileSync(p2, "utf8"));
    if (m) return m[1];
  }
  return "";
};
const farHost = (s) => [...s.matchAll(/\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/(?:[^@/\s]*@)?(\[[^\]]+\]|[^:/?\s"',]+)/gi)].map((m) => m[1]).find((h) => !LOCAL.test(h));
// "npm run ship" is only a name. Read what it runs too, and the project's own list of commands only the mentor types.
const json = (f) => { try { return JSON.parse(readFileSync(join(git("rev-parse", "--show-toplevel") || ".", f), "utf8")); } catch { return {}; } };
// An app in a folder has its own scripts, beside the ones at the top.
const inFolder = json("checks.json").folder || json("database.json").folder, allScripts = { ...(inFolder ? json(join(inFolder, "package.json")).scripts : {}), ...json("package.json").scripts };
const plain = (s) => s.trim().replace(/^(npx|pnpm exec|yarn|bunx)\s+(--?[\w-]+\s+)*/, "").replace(/\s+/g, " ");
if (!mentor) for (let i = 0; i < parts.length && i < 50; i++) {
  const flags = "(?:(?:--?(?:prefix|dir|cwd|C|w|workspace|filter)[ =]\\S+|--?[\\w-]+(?:=\\S+)?)\\s+)*";
  const name = new RegExp(`\\b(?:npm|pnpm|yarn|bun)\\s+${flags}(?:run(?:-script)?\\s+)?${flags}([\\w:.-]+)`).exec(parts[i])?.[1], scripts = allScripts, body = name && scripts[name], only = json("foundry.json").mentorOnly || [];
  if (name && only.includes(name)) stop(`"${name}" is for the mentor. foundry.json lists it.`);
  const put = only.find((o) => o.includes("=") && new RegExp(`(^|\\s)(export\\s+|set\\s+|\\$env:)?${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`).test(parts[i]));
  if (put) stop(`${put} is for the mentor. foundry.json lists it.`);
  // The file a mentor's command runs, typed directly. A file that an everyday command runs too is not held back.
  const files = (s = "") => s.match(/[\w./-]+\.(?:[mc]?[jt]s|sh|py)\b/g)?.map((f) => f.replace(/^\.\//, "")) || [];
  const free = Object.entries(scripts).filter(([n]) => !only.includes(n)).flatMap(([, b]) => files(b)), everyday = Object.entries(scripts).some(([n, b]) => !only.includes(n) && b.split(/&&|\|\||;/).some((s) => s.trim() === parts[i].trim())),
    mine = [...only.flatMap((o) => files(scripts[o])).filter((f) => !free.includes(f)), ...(everyday ? [] : only.filter((o) => !scripts[o] && !o.includes("=")).flatMap(files))];
  const typed = !/^(cat|less|head|tail|sed|grep|rg|git|code|wc|ls|diff|prettier|eslint)\b/.test(parts[i]) && files(parts[i]).find((f) => mine.some((m) => f === m || f.endsWith("/" + m)));
  if (typed) stop(`${typed} is for the mentor. foundry.json lists it, or the command that runs it.`);
  // A tool a mentor's command calls, typed directly, such as "npx cap sync". One that an everyday command calls too is not held back.
  const steps = (s = "") => s.split(/&&|\|\||;/).map(plain).filter((s) => /\s/.test(s) && !/^(npm|pnpm|yarn|bun|node|cd|echo|rm|mkdir|cp|git)\b/.test(s));
  const daily = Object.entries(scripts).filter(([n]) => !only.includes(n)).flatMap(([, b]) => steps(b)), tool = only.flatMap((o) => steps(scripts[o])).find((s) => !daily.includes(s) && (plain(parts[i]) === s || plain(parts[i]).startsWith(s + " ")));
  if (tool) stop(`"${tool}" is for the mentor. A command that foundry.json lists runs it.`);
  if (body) parts.push(...body.split(/&&|\|\||;/).map((s) => s.trim()).filter((s) => !parts.includes(s)));
}
// Docker can hold the same port as an app, so killing whatever is on a port can stop every database on the computer.
if (/\blsof\b[^\n;&]*\|\s*xargs\b[^\n;&|]*\bkill\b|\bkill\b[^\n;&|]*(\$\(|`)\s*lsof\b|\bfuser\s+(-\w+\s+)*-\w*k|\bkill-port\b/.test(bare)) stop("This stops whatever is on that port, which can be Docker and every database in it. Run lsof alone, check that the command is your own server, then kill that process id.");
const starts = /^(.*\bsupabase\s(?:.*\s)?)start\b(.*)$/.exec(json("database.json").start || ""), stopDb = starts ? `${starts[1]}stop${/\s--workdir[= ]\S+/.exec(starts[2])?.[0] || ""}` : "npx supabase stop";
const teamReleases = /trust switch:[*\s]*on\b/i.test(handoff());
for (const c of parts) if (!mentor && !teamReleases && /\bvercel\b.*(\s--prod\b|\s(promote|rollback|alias)\b)|\bgh\s+(release\s+create|workflow\s+run)\b|\bnetlify\s+deploy\b.*\s--prod\b|\b(fly|flyctl|wrangler|firebase)\s+deploy\b/.test(c)) stop("This puts the app live, and HANDOFF.md says the mentor does that. Send your work with the open-pr skill.");
for (const c of parts) {
  if (/\bsupabase\s(.*\s)?stop\b/.test(c) && /--all\b/.test(c) && /--no-backup\b/.test(c)) stop(`This erases the local database of every project on this computer. Stop only this project's: ${stopDb}`);
  if (/\bdocker\s+(volume\s+(prune|rm)|system\s+prune\b.*--volumes)\b/.test(c)) stop("This can erase the local databases of other projects. Use the database skill to rebuild this one.");
  if (mentor) continue;
  const why = "The live database changes only in a release, which the mentor runs. Try it on the local one: see the database skill.";
  const full = c.replace(/\$\{?(?:env:)?([A-Za-z_]\w*)\}?/gi, (all, n) => setting(n) || all);
  const sb = full.match(/\bsupabase\s+(?:--?[\w-]+(?:[= ]\S+)?\s+)*?(db\s+(?:push|reset|query|dump)|migration\s+(?:up|down|repair|squash)|seed|test\s+db)\b(.*)$/);
  if (sb) {
    const far = /--(linked|project-ref|remote)\b/.test(sb[0]) || (/--db-url\b/.test(sb[2]) && !!farHost(sb[2]));
    const pushes = /^db\s+(push|dump)$/.test(sb[1]) && !/--(local|db-url)\b/.test(sb[2]);
    if ((far || pushes) && !/--(dry-run|help)\b/.test(sb[2])) stop(why);
  }
  if (/\b(psql|pg_dump|pg_restore|mysql|mongosh)\b/.test(full) && farHost(full)) stop(why);
  if (/\bprisma\s+(migrate\s+(deploy|reset|dev|resolve)|db\s+(push|execute|seed))\b|\bdrizzle-kit\s+(push|migrate)\b/.test(full) && farHost(setting("DATABASE_URL"))) stop(why);
}

for (const c of parts) {
  const m = c.match(/(?:^|\s)git\s+(?:-C\s+\S+\s+|-c\s+\S+\s+)*([a-z-]+)(.*)$/);
  if (!m) {
    if (/\bgh\s+pr\s+merge\b.*--admin\b/.test(c) && !mentor) stop("--admin skips the review and the checks. Ask a teammate to review instead.");
    continue;
  }
  const [, sub, rest] = m;
  const words = rest.split(/\s+/).filter(Boolean);

  if (/(^|\s)--no-verify\b/.test(rest) || (sub === "commit" && words.some((w) => /^-[a-z]*n[a-z]*$/.test(w) && !/^-[a-z]*m/.test(w))))
    stop("--no-verify skips the checks. Run node scripts/checks.mjs, read what failed, and fix the cause.");
  if (sub === "config" && /student-build\./.test(rest) && !/--get/.test(rest))
    stop("Only a person sets this, by typing it in their own terminal.");
  if (sub === "config" && /core\.hooksPath/.test(rest) && !/--get/.test(rest) && !/^(config\s+)?core\.hooksPath$/.test(rest.trim()) && !/\.githooks\b/.test(rest))
    stop("This would turn off the project's checks.");

  if (sub === "push") {
    if (words.some((w) => w === "--force" || /^-[a-z]*f[a-z]*$/.test(w) || w.startsWith("+")))
      stop("A force push can erase a teammate's work. If your own branch really was rewritten, use --force-with-lease on that branch.");
    if (words.some((w) => w === "--mirror" || w === "--all")) stop("Push one branch at a time: git push -u origin <branch>.");
    if (!mentor) {
      const refs = words.filter((w) => !w.startsWith("-")).slice(1);
      const targets = refs.length ? refs.map((r) => (r.includes(":") ? r.split(":").pop() : r)) : [git("branch", "--show-current")];
      if (targets.some((t) => isMain(t === "HEAD" ? git("branch", "--show-current") : t)))
        stop("main only changes through a pull request. Make a branch (git switch -c <short-name>), push that, and use the open-pr skill. If you had committed on main, put it back after making the branch: git branch -f main origin/main");
      if (words.includes("--tags") || words.includes("--follow-tags")) stop("Push one version tag by name: git push origin v1.2.3.");
      // A version tag can release the app, so it must point at work that was approved and merged.
      for (const r of refs.filter((x) => /^(refs\/tags\/)?v\d/.test(x.split(":").pop()))) {
        if (/^[-*\s]*(who releases:[*\s]*(the\s+)?(mentor|professor) only|trust switch:[*\s]*off\b)/im.test(handoff())) stop("HANDOFF.md says the mentor releases this app.");
        const sha = git("rev-parse", "--verify", "--quiet", r.split(":")[0].replace(/^\+/, "") + "^{commit}");
        if (!sha) stop("Make the tag first, on its own, then push it. The release skill has the steps.");
        // One commit on top of main is fine when it holds only the release notes and the version.
        const from = git("merge-base", sha, "origin/main");
        if (from !== sha && !(from && git("rev-list", "--count", `${from}..${sha}`) === "1" && onlyNotes(from, sha))) stop("That version holds work that is not in main on GitHub yet. It goes through open-pr first. The release skill adds only the notes and the version.");
      }
    }
  }
  if (sub === "commit" && !mentor && isMain(git("branch", "--show-current")) && git("rev-parse", "--verify", "HEAD")) {
    // `git switch -c x && git commit` changes branch before the commit runs.
    if (!parts.some((q) => /\bgit\s+(switch\s+-c|checkout\s+-b|switch\s+(?!main|master)\S|checkout\s+(?!main|master|--)\S)/.test(q)))
      stop("You are on main. Make a branch first: git switch -c <short-name>. Your changes come with you.");
  }
  if (sub === "reset" && words.includes("--hard")) stop("This throws away unsaved work for good. Undo one file with git restore <file>, or commit first.");
  if (sub === "clean" && words.some((w) => /^-[a-zA-Z]*f/.test(w))) stop("This deletes files git has never saved. List them with git clean -n and ask the student which to remove.");
  if (sub === "add" && words.some((w) => /(^|\/)\.env(\.(?!example|sample|template)\w+)*$/.test(w)))
    stop("That file holds passwords and keys. It stays on your computer. Put names without values in .env.example.");
}
process.exit(0);
