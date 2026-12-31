# Student build pack

What a student team gets when a mentor hands them an app: the rules, skills, lessons and checks they need to
build on it well. It is the second of two packs. The first, [`initial-build/`](../initial-build/README.md), is how
the first version gets built.

**Students do not install it.** The mentor puts it in the project before the handoff, so it arrives with the
code. Each student accepts two invitations (the Claude Team and the GitHub
repository) and pastes one line, once. It works from any folder, on a computer with nothing installed.

On a Mac, in Terminal:

```
bash -c "$(curl -fsSL https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.sh)" -- <owner/repo>
```

On Windows, in PowerShell:

```
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.ps1))) <owner/repo>
```

It installs what is missing, signs them in, downloads the project and opens it in Claude Code, where `/onboard` starts by itself. If it is
interrupted, the same line, or `foundry`, goes on from there.

## The `foundry` command

It opens client projects in Claude Code on the Foundry's Team account, which the mentor manages, and leaves the student's own
account alone.

| | Personal | Foundry |
|---|---|---|
| Command | `claude` | `foundry` |
| Settings and conversations | `~/.claude` | `~/.claude-foundry` |
| Projects | Anywhere | `~/foundry` |
| Chrome profile | Their own | "Foundry", with its own Claude extension |

Two checks run before each prompt. A client project refuses any account but the Foundry's, and the Foundry's account refuses any folder
outside `~/foundry`. `foundry` also refuses to start on an account that is not on a Team plan. These catch mistakes. They do not
stop someone determined, because students control their own computers.

A project outside the AI Foundry can delete `foundry.json`, which turns the project's check off. The mentor is exempt in
their own copy, with `git config student-build.role mentor`.

## What is in it

| Part | What it does | Can it be skipped? |
|---|---|---|
| **Instructions** in `AGENTS.md`; `CLAUDE.md` points to it | How this team builds | Yes. It is guidance |
| **Skills**: `onboard`, `open-pr`, `review-pr`, `changes`, `spec`, `build-spec`, `mockup`, `prototype`, `database`, `fix-bug`, `regression-check`, `release`, `user-test`, `tour`, `learn-field`, `receipts`, `share-memory`, `listen` | The way to do each common job | Yes |
| **Lessons** in `.claude/team-memory/` | Fourteen short ones, and the team adds its own | Yes |
| **The guard**, before an agent runs a command | Stops commits and pushes to `main`, force pushes, skipped checks, and lost work | Yes, in a tool with no hooks |
| **Checks before a push** | The project's tests, and a search for keys | Yes, on purpose |
| **Checks and review on GitHub** | The same tests, plus one approval: a teammate's, or the mentor's for risky parts | **No, once branch protection is on** |

The last line is the one to rely on. The others make it rare that anything gets that far.

**One person approves each change, never two, and never its author.** The mentor's own changes go straight out.

| | Trust switch off | Trust switch on |
|---|---|---|
| **Risky changes:** sign-in, permissions, the database, payments, the project's own rules | The mentor | The teammate |
| **Every other change** | The teammate | The teammate |
| **Releases,** which need no approval of their own | The mentor | Anyone on the team |

The switch is a line in `HANDOFF.md`, plus the rule on GitHub: `project.mjs protect <repo> --trust --go`. Once a week, whoever made the last
release makes a tour of everything new.

**Where a change is reviewed.** On GitHub, as a pull request. A project whose `foundry.json` has a `reviews` address uses that Reviews page instead: the
author sees a private draft and sends it, and the reviewer comments and approves there. Few projects have one so far.

**Where everything else goes** (findings, transcripts, client files, agreements, prices): [one page](../docs/WHERE-THINGS-GO.md).

## Which tools it works in

| | Instructions | Skills | Guard | Push checks | GitHub |
|---|---|---|---|---|---|
| Claude Code (client work: terminal only, through `foundry`) | Yes | Yes | Yes | Yes | Yes |
| Codex | Yes | Yes | After the student approves it once with `/hooks` | Yes | Yes |
| Another agent that reads `AGENTS.md` | Yes | By asking it to read the file | No | Yes | Yes |
| No agent | | | No | Yes | Yes |

`listen` follows a call live only in Claude Code, on a Mac with [Yogurt](https://github.com/FrigadeHQ/yogurt) (free) or [Wispr Flow](https://wisprflow.ai), or on
Windows with Yogurt. Elsewhere it works from the meeting tool's transcript afterward.

The skills are copied to `.claude/skills` and `.agents/skills`, because each tool looks in its own place and
linked folders are unreliable on Windows. `scripts/doctor.mjs` says so if the two drift apart.

## For the mentor

`/handoff` does all of this and more. By hand:

```
node student-build/install.mjs /path/to/project --only
node student-build/install.mjs /path/to/project --check
```

The first adds the pack. `--only` also removes the kit's other skills, such as `stage` and `promote`, which
need keys to the live system, and the parts made for one person running many agents. The second lists what is still blank. It never commits and never touches the app's code. Running
it again updates what nobody has edited, and lists what it kept.

On the mentor's own computer, `git config student-build.role mentor` lets them push to `main`.

**Where projects live.** One GitHub organization, one private repository per project: `client-<name>` or `product-<name>`. Students are
invited to their project and not to the organization, so each sees only their own. `project.mjs` sets one up, and
`node student-build/project.mjs access` lists who can open each one. When a client owns the code, transfer the repository to them at the end.

**A client with its own GitHub organization keeps the repository there from the start.** The pack works the same way: `foundry add <owner>/<repo>`.
The client decides who gets in and what the rules are, so ask them to invite each student to the one repository and to protect `main`.

**Turn on branch protection,** or the last row of the table is not true. `project.mjs` does it for a new project, and
`project.mjs protect <repo>` for one already there, with `--trust` or `--reviews <app id>` when they apply. GitHub does not enforce it on private
repositories in a free organization, so check the plan before the first client project.
([About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

## The files

| File | What it is |
|---|---|
| `pack.json` | Which skills, lessons and documents go in. Change the pack here |
| `project.mjs` | Makes the private repository, protects it, and invites the students |
| `install.mjs` | Puts it in a project, or updates it |
| `files/` | The instructions, handoff page, guard, checks, and GitHub settings |
| `skills/` | The skills only student teams need: `onboard`, `open-pr`, `review-pr` |
| `memories/` | The three lessons only students need |
