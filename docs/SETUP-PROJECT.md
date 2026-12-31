# Setting the kit up in a project

The full step-by-step for all three situations is in [`ADOPT.md`](./ADOPT.md): the prerequisites, the no-nesting install pattern, and the solo-brownfield / new-pair / adding-a-second paths. This page is just the reference tables those paths lean on.

## The installer, in one line

From your project root, after committing your working tree (so you can review what's added):

```bash
gh repo clone ai-foundry-byu/builder-consultant-harness /tmp/builder-consultant-harness
/tmp/builder-consultant-harness/install.sh "$PWD"
rm -rf /tmp/builder-consultant-harness
```

The kit is run *against* your repo, not nested inside it. `install.sh` is idempotent and safe on a built-out repo, and never touches your source. What it installs:

| Lands at | What | On re-run |
|---|---|---|
| `scripts/hooks/*` | every hook script: `agent-coord.mjs`, `arch-check.mjs`, `bash-guard.mjs`, `bash-guard.sh`, `dev-port.mjs`, `file-size-budget.mjs`, `file-size-nudge.mjs`, `import-boundaries.mjs`, `session-release.mjs`, `team-memory.mjs` | overwritten |
| `.githooks/post-merge` | migration-awareness git hook | overwritten |
| `.githooks/pre-commit`, `.githooks/pre-push` | the git gates (architecture guard before a commit, check and tests before a push) | copied only if absent; an existing one is flagged for a hand merge |
| `.claude/settings.json` | Claude Code hook wiring | copied only if absent; an existing one is flagged for a hand merge |
| `.claude/skills/*` | every skill in the kit (see [`SKILLS.md`](./SKILLS.md)) | overwritten |
| `.claude/team-memory/` | team memory, seeded from the kit's `memory-pack/` (its `README.md` is the pack's `TEAM-MEMORY-README.md`) | seeded once; left alone if the folder exists |
| `bootstrap.sh` | collaborator setup | overwritten |
| `worktree-commands.sh` | the `wt` / `cockpit` / `cs` / `wtls` launchers | overwritten |
| `docs/FEEDBACK-LOOP-SPEC.md`, `docs/SIDEBAR-SPEC.md`, `docs/DRIVING-THE-APP.md`, `docs/MOCKUP-SHELLS-SPEC.md` | build specs and the app-driving guide | overwritten |
| `docs/RELEASE-PIPELINE.md`, `docs/STAGING-TWIN-SPEC.md`, `docs/RELEASE-FLAGS-SPEC.md` | the release pipeline docs the `release`, `stage`, `promote` and `remove-flag` skills point at | overwritten |

It also **appends**, guarded so a re-run never duplicates:

- to `.gitignore`: the `.claude` share rules (`.claude/*`, `!.claude/settings.json`, `!.claude/skills/`; if you already have a blanket `.claude/` ignore it tells you what to change and leaves the file alone), `.mockups/`, `.specs/`, and `!.claude/team-memory/`;
- to `CLAUDE.md`: three sections, the concurrent-agents rules (stay-on-main), working discipline, and mockups and design iteration.

And it sets `core.hooksPath = .githooks`.


## Customize for your stack

The defaults assume Supabase + pnpm. Edit:

- `scripts/hooks/bash-guard.mjs`, `SCHEMA_RE` (the commands that serialize behind the schema lock) and `PSQL_DDL_RE` (the ad-hoc-DDL block; remove it if you don't use psql).
- `scripts/hooks/dev-port.mjs`, the config block: `POOL_LOW`/`POOL_HIGH` (the agent port pool), `RESERVED_PORT` (your dev server's default port, kept for the human), and `START_HINT` (your stack's dev-server command). Give each app its own non-overlapping pool if you run several at once.
- `.githooks/post-merge`, the migrations directory it watches.
- `.githooks/pre-push`, `CHECK_CMD` and `TEST_CMD`. They default to `pnpm -s check` and `pnpm -s test`; on an npm or yarn project (or one with no `check` script) every push is blocked until you change them.
- `scripts/hooks/file-size-budget.mjs`, `isGoverned`: the extensions and the root it covers. The root defaults to `src/`, and `arch-check.mjs` scans `src/` when run with no files. In a layout without `src/` (a default Next.js app-router project keeps code in `app/`), the file-size guard checks nothing until you change it. `BUDGET`, `FROZEN` and `EXEMPT` are in the same file.
- `scripts/hooks/import-boundaries.mjs`, `RESTRICTED_RE`, `RESTRICTED_MODULE` and `ALLOWLIST`, if you use the import-boundary guard.

## What gets committed vs stays local

- **Committed (shared):** everything in the table above (`scripts/hooks/*`, `.githooks/*`, `.claude/settings.json`, `.claude/skills/*`, `.claude/team-memory/`, `bootstrap.sh`, `worktree-commands.sh`, the copied `docs/`), the CLAUDE.md sections, the `.gitignore` lines.
- **Local per machine:** `.claude/settings.local.json` (personal config), and `core.hooksPath` (each clone sets it once; `bootstrap.sh` does it).
- **Never tracked:** `.git/.wg-agent/` coordination state (it lives inside `.git`).

## Verify

Start a fresh session and try a blocked command (`git add -A`, or an inline `psql ... ALTER TABLE ...`), the guard should refuse with an explanation. A normal `ls` or `git status` should be untouched and fast.
