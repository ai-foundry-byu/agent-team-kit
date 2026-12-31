#!/usr/bin/env bash
# builder-consultant-harness, convenience commands for launching NAMED Claude Code sessions.
#
# Source this from your shell rc so the functions are always available:
#   echo 'source /path/to/builder-consultant-harness/worktree-commands.sh' >> ~/.zshrc
# (or paste the functions in). Works in bash and zsh.
#
# Every launcher does three things that matter when juggling many agents:
#   - skips permissions (--dangerously-skip-permissions),
#   - enables remote control (--remote-control), so the session shows up in the
#     Claude app and you can tend it from your phone while away from the machine,
#   - sets a session NAME (--name), which shows in the /resume picker AND the
#     terminal title. Names follow the branch convention: lowercase-with-dashes,
#     i.e. the name you pass, as-is. Naming is how you tell a dozen windows apart
#     and find a past conversation later, do it for every session.
#
# Worktree mode: keep ONE pinned terminal on `cockpit` (dashboard on main);
# every other terminal is `wt <name>` (a worker in its own worktree).
# Stay-on-main mode: use `cs <name>` for each named agent in the shared tree.

# wt <name>, WORKER: a fresh git worktree + a session named <name>, permissions
# skipped. Your per-task terminal (worktree mode). Claude Code's --worktree puts
# the worktree at .claude/worktrees/<name> on a new branch worktree-<name>.
#   wt grading-fix     # session "grading-fix", branch "worktree-grading-fix"
wt() {
  if [ -z "${1:-}" ]; then echo "usage: wt <name> [claude args...]"; return 1; fi
  local name="$1"; shift
  claude --worktree "$name" --name "$name" --dangerously-skip-permissions --remote-control "$@"
  # Tip: add --tmux to put each worker in its own tmux session.
}

# cockpit, DASHBOARD: a named Claude session in the MAIN checkout (on main),
# permissions skipped. Does the integration (merging worker branches) and the
# push. Run from the repo root. Names itself "<repo>-cockpit".
cockpit() {
  local repo; repo=$(basename "$(git rev-parse --show-toplevel 2>/dev/null)" 2>/dev/null)
  claude --name "${repo:+$repo-}cockpit" --dangerously-skip-permissions --remote-control "$@"
}

# cs <name>, "claude session": a named Claude session in the CURRENT directory
# (no worktree), permissions skipped. The stay-on-main launcher, every terminal
# you open is `cs <name>`, so /resume and your terminal titles show a real name
# instead of a path. Two letters by design; rename to a single `c` if that's
# free in your shell.
#   cs rubric-copy   # session "rubric-copy"
cs() {
  if [ -z "${1:-}" ]; then echo "usage: cs <name> [claude args...]"; return 1; fi
  local name="$1"; shift
  claude --name "$name" --dangerously-skip-permissions --remote-control "$@"
}

# wtls, list active worktrees + branches (a read-only glance).
wtls() { git worktree list; }

# Integration (merging a finished worker's branch into main) is NOT a shell
# command, you do it from inside the cockpit session by asking Claude, which
# runs the `merge-worktree` skill (clean-tree check, conflict surfacing, prune,
# and it stops short of pushing). Just say: "integrate grading-fix".
