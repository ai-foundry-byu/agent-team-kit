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
const parts = bare.split(/&&|\|\||[;|\n]/).map((s) => s.trim());
const mentor = git("config", "--get", "student-build.role") === "mentor";
const isMain = (b) => /^(refs\/heads\/)?(main|master)$/.test(b);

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
        stop("main only changes through a pull request. Make a branch (git switch -c <short-name>), push that, and use the submit skill.");
      if (words.includes("--tags") || words.includes("--follow-tags")) stop("Push one version tag by name: git push origin v1.2.3.");
      // A version tag can release the app, so it must point at work that was approved and merged.
      for (const r of refs.filter((x) => /^(refs\/tags\/)?v\d/.test(x.split(":").pop()))) {
        if (/^[-*\s]*who releases:[*\s]*(the\s+)?(mentor|professor) only/im.test(handoff())) stop("HANDOFF.md says only the mentor releases this app.");
        const sha = git("rev-parse", "--verify", "--quiet", r.split(":")[0].replace(/^\+/, "") + "^{commit}");
        if (!sha) stop("Make the tag first, on its own, then push it. The release skill has the steps.");
        if (git("merge-base", sha, "origin/main") !== sha) stop("That version is not merged into main on GitHub yet. A teammate approves it first: use the release skill.");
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
