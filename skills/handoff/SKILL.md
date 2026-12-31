---
name: handoff
description: Hand an app over to a student team or another developer. Checks that every standard feature has an answer, puts in the student build pack (instructions, skills, lessons, guard, checks), writes HANDOFF.md and the first tasks, proves the app runs from a fresh copy, and sets up reviews on GitHub. Use when the user says "/handoff", "hand this to the students", "give this to the team", "get this ready for someone else", or "is this ready to hand over".
---

# handoff, so the team can start without you

**Before this:** `initial-build`, with `user-test` run on it. An app from somewhere else can start here.
**After this:** each student runs `onboard`.

The test of a handoff: someone who has never seen this app opens it, understands it, and has a first change
approved, without asking the person who built it.

`<kit>` below is the folder that holds this harness. Its location is worked out as in the `initial-build` skill. `/handoff check` does steps 1 and 5 only and
changes nothing in the project.

**Before you start:** the project needs a repository on GitHub, private unless the user says otherwise. If there
is none, offer to create it, and wait for their yes: on `main`, with everything committed,
`node <kit>/student-build/project.mjs new client <name> --from .` (or `new product`) shows what it will do, and `--go` does it. Make it now, before the
branch in step 2, because what is there becomes `main` with no review. On the mentor's own computer, ask **them** to type
`git config student-build.role mentor`, or the guard you are about to install will stop their own work.

If the user is not there to answer and told you to go on, choose the cautious option, and list every choice you
made for them at the end.

**Is this repository where the work happens?** If the user works in another folder and copies code here, or publishes from there, a student's merged change
can be overwritten, or never reach the live app. Make the repository the one place everyone works, or have a tested way to bring merged changes back
before the next copy. No student starts until one of these is true.

**Does a merge put the app live?** Look at the host's settings and in `.github/workflows/`: Vercel and Netlify publish every change to `main` unless
told not to. The pack tells students that merged is not live, so make it true before anyone joins. On Vercel, put
`"git": {"deploymentEnabled": {"main": false}}` in `vercel.json` and release from a version tag ([`RELEASE-PIPELINE.md`](../../docs/RELEASE-PIPELINE.md)). This changes how the user
releases, so they decide. If they keep it, say so at the top of `HANDOFF.md`, and turn the trust switch off, so nothing goes live without them.

## 1. What is missing?

Run `node <kit>/initial-build/check.mjs . --handoff`. If there is no `FOUNDATION.md`, copy it in and fill it by
inspecting the app. **Test three or four of the "done" rows yourself** on the running app, starting with
roles: sign in as the least powerful kind of user and try to open what they should not see, by address and
not only by menu.

Go through the unanswered ones with the user, together, with your suggestion for each. "Not yet" is a good
answer when it has a task.

Then run the receipts check (`receipt.mjs --check`, in the `receipts` skill). Fix what it finds, and make sure
nothing in `receipts/` is private from the team.

## 2. Put in the student pack

**First, look for work that is only on this computer:** `git fetch`, then `git status -sb` and `git log --branches --not --remotes --oneline`. Tell the user
what is there. Start the branch from GitHub's `main`, not from a local one that is ahead, and agree when the rest goes up. Pushing it may put it live.

**Then find out what a merge does.** If the host publishes every push to `main`, say so at the top of `HANDOFF.md` and in "How a release goes live", and offer the
user the other way: publish only on a release. Until that changes, the mentor merges.

**And what a branch gets.** If the host builds a preview of every branch, list the names of the settings it gives a preview (on Vercel, `vercel env ls preview`;
names only, never values). A preview runs whatever a student pushed. If it has a key to the live database, a student's code has it too, so **nobody is invited until
the user takes the live keys out of previews** or gives previews a test database. A setting in the repository is not enough, because a branch can change it.

On a branch:

```
node <kit>/student-build/install.mjs . --only
```

Read what it prints and settle each line. `KEPT` matters most, because an older file is still in charge:

- **A skill with the same name.** The team's flow needs the pack's. Move anything true only of this app into `CLAUDE.md`, then run it again with
  `--take <names>`. The old one stays in git's history.
- **`.githooks/pre-push`:** use the pack's. An older one lets anyone push to `main`.
- **`LOOK` lines** list the user's own skills and automatic commands that the team would get too. Remove any that push, release, give
  access or reach live data.

Then:

- **`checks.json`**: run each command. All must pass today, and `git status` must be the same afterward: a file the build rewrites
  comes out of git (`git rm --cached`, and a line in `.gitignore`). For an app with no tests, write one for the main
  path first.
- **A long test suite.** What runs before a push should take about a minute: put the rest under `ci`. GitHub stops after 20 minutes, so split a longer one
  in `.github/workflows/checks.yml` and keep a last job named `checks` that needs all the parts.
- **What only the user types:** list the names of `package.json` commands that go live or touch live data under `"mentorOnly"` in `foundry.json`, such as
  `["ship", "db:push"]`. Add a setting that points a command at live data the same way, such as `"LIVE=1"`,
  and a script with no short name by its file, such as `"tools/refresh.sh"`. The guard stops the team's agents from running them.
- **The README's first lines** tell a newcomer where to start: type `/onboard`, or read `HANDOFF.md`. Mark any command there that only the user runs.
- **Known security problems.** Run the package manager's audit, such as `npm audit --omit=dev`. Update what is critical or high in what the app runs on, in its own
  commit, and run every check after. If the app is already live, say so: the live one has the same problem until the next release.
- **What the team may read.** Look in `field/`, `docs/` and the history for quotes from calls, names of the client's people, candid remarks, prices and private links.
  Students get all of it, history included. Show the user the list, by file and line, before anyone is invited.
- **What the computer needs** beyond Node: list each one under `"needs"` in `checks.json`, and the doctor checks it on every student's computer:
  `{ "run": "python3 --version", "match": "3\\.1[2-9]", "say": "Python 3.12 or newer: https://www.python.org/downloads" }`. GitHub needs the same tools: put
  their setup steps in `.github/actions/setup/action.yml`, which the checks use when it is there and updates to the pack leave alone.
- **Not a web app?** Add a `package.json` with no packages, whose `dev` starts whatever a newcomer should see first. `FOUNDATION.md` can say
  "not needed" often.
- **`.github/CODEOWNERS`**: put in the mentor's GitHub name, and add this app's folders for sign-in,
  permissions, database changes and payments. This is the list of risky files. The mentor approves a change to one,
  or the teammate does once the trust switch is on. Either way it is one approval, never two.
- **`CLAUDE.md`**: remove the section about many agents committing straight to `main`, and anything personal
  to the builder. Keep what describes the app.
- **Lessons**: read each file in `.claude/team-memory/`. Remove one
  if it is about something this app or team does not have, repeats `AGENTS.md`, or is the builder's own taste. Add what the builder
  learned about this app that the code does not show, using the `share-memory` skill.

## 3. Write HANDOFF.md

Fill in every part from the code, `FOUNDATION.md`, `field/FIELD.md` and the history. Ask the user only for
what is in their head: what the client was promised, whether client calls may be recorded and used with an AI assistant, whether each person must sign confidentiality terms and where the signed copies are, what not to touch, who to ask about what, and how to reach them. **Leave out
anything the client's terms keep private from the team,** and tell the user what you left out.

**The trust switch** starts off, unless the user says otherwise. It decides two things:

| | Off | On |
|---|---|---|
| Risky changes | The mentor approves | The teammate approves |
| Releases | The mentor | The team |

A release needs no approval of its own, because everything in it was approved when it merged. The mentor's own changes are never reviewed.
To turn it on later, the mentor changes the line in `HANDOFF.md` and runs `project.mjs protect <repo> --trust --go`, or turns it on for the project's Reviews page.

**The weekly tour** is made by whoever made the week's last release. Ask which day it goes out and who receives it.

**Where everything goes.** Go through [`docs/WHERE-THINGS-GO.md`](../../docs/WHERE-THINGS-GO.md) with the user, and sort what is here now:

- What was learned goes in `field/`, in plain words, with the date of the call it came from.
- Transcripts, recordings and the client's files, such as those in `client/`, go to the project's shared library in BYU's Microsoft system. It has the same name
  as the repository and the same people. **It is being tried on one client first,** so ask whether this project has one. If it does, put the link
  in `HANDOFF.md`. If not, say "none yet", and the user keeps those files.
- Prices, letters and private notes stay in the user's own OneDrive. Check that none are in the repository **or its history**.

"Yours now" holds one tiny practice change per student, for `/onboard`, and then three to five tasks, smallest
first. The practice change shows on a screen and touches no risky file, no database and no service. The first task can be finished in a day and seen on the screen. Give each one a line on what done looks like. If the project uses a task board, put them there and
link to it.

## 4. Try it as a newcomer

Clone the branch into a new folder inside the home folder, because Docker often cannot see the system's temporary one. Do not copy anything from the working folder, including `.env`.
Give a fresh agent only that folder and this: "You are a new student developer. Run the onboard skill. Get the
app running and explain what it is for. Write down everything you had to guess."

Fix the project or the page for each guess. Then do it again with another fresh agent, until it gets through.
Remove that folder and stop anything it started.

## 5. The checks nobody can skip

**Not on GitHub yet?** Switch to `main` first. `node <kit>/student-build/project.mjs new client <name> --from . --team <usernames>` shows what it will do, and `--go`
does it: a private repository named `client-<name>` (or `product-<name>`), a search of the whole history for keys, the code, the
protection below, and an invitation for each student to that one project. It refuses if every member of the organization could open it.
The user says yes before `--go`. **Leave out `--team` until each student has signed the client's confidentiality terms.** Then
`project.mjs invite <repo> <usernames>`.

**Protect `main` and version tags.** With the trust switch off, only an owner of the organization can make a `v*` tag, so a release waits for the mentor on
GitHub too, and not only on a laptop. The rules change how everyone works, so show the user what this prints, and add `--go` when they agree:

```
node <kit>/student-build/project.mjs protect <repo>
```

| This project | Add | What `main` then requires |
|---|---|---|
| Reviewed on GitHub, trust switch off | | Passing checks and one approval. For a file in `CODEOWNERS`, the mentor's |
| Reviewed on GitHub, trust switch on | `--trust` | Passing checks and one approval, from any teammate |
| Reviewed on the Reviews page | `--reviews <the GitHub App's id>` | Passing checks and the page's own "Foundry review" check. The page holds the trust switch |

The Reviews page is live for few projects so far. Use it only when the user says this project is set up there: add
`"reviews": "<the app's address>"` to `foundry.json`, and the skills use it from then on. Then the mentor opens the Reviews page, clicks **GitHub accounts**,
and enters each student's GitHub username. Without it, the page cannot tell whose change it is.

**Watch the checks run on GitHub at least twice** before anyone joins: `gh pr checks <number> --watch`. Its computer is slower and has no graphics card, so tests with
a time limit, tests that run side by side and tests of smooth movement fail there now and then, on work that is fine. Give those longer limits when `process.env.CI`
is set, and run browser tests one at a time.

A project in another organization, such as a client's own, is protected by whoever runs it, with the same rules.

If GitHub refuses because of the plan, tell the user plainly: until that changes, review is an agreement and
nothing enforces it. GitHub Team costs a few dollars a person each month. Teachers can apply to have it free through GitHub Education.

Owners of the organization can skip these rules, which is how the mentor's own changes go straight out. So do not make students
owners or admins. Give them write access.

**Does the user push to `main` many times a day?** Then add `--busy`. Otherwise every student's pull request falls behind each time, and has to be brought up
to date and checked again before it can merge. The checks also run on `main` after each merge, so a clash still shows.

**Keys.** The team uses the same service keys as the mentor (AI, email, maps). `node scripts/keys.mjs share` writes them to one file
to AirDrop, and leaves out three kinds: the live database, live payment keys and admin keys. The mentor can add those with `--live` for a person who needs
them. Three things keep a shared key from hurting: set a monthly spending limit at each service that has one, use one key per app so
replacing it breaks nothing else, and replace them when the team ends.

**Can the team release without the mentor's laptop?** It matters once the trust switch is on. Pushing a version tag, or merging, must put the app live by itself, with the
keys held by GitHub or the host. If a release needs the mentor's laptop today, fix that, or leave the
switch off for now.

## 6. Finish

Run `node <kit>/student-build/install.mjs . --check`. It must say ready. Open the pull request for the user to
merge; do not merge it or invite anyone yourself. GitHub does not let anyone approve their own pull request, so the user, as an owner of the
organization, merges it without an approval once the checks pass: `gh pr merge <number> --merge --admin`, or "Merge without waiting for
requirements" on the page. Their own later changes go out the same way.

Then give the user:

1. What the team gets, in three lines, and what is still "not yet".
2. The message to send them, ready to paste: what to sign first, which two invitations to accept (the Claude Team and the GitHub
   repository), the link to the shared library if there is one, the line for their computer with this project's name in it, who to ask, and the first task.

   On a Mac, in Terminal:

   ```
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.sh)" -- <owner/repo>
   ```

   On Windows, in PowerShell:

   ```
   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ai-foundry-byu/builder-consultant-harness/main/start.ps1))) <owner/repo>
   ```

   It installs what is missing, signs them in, downloads the project and opens it, and `/onboard` starts by itself. After that they type
   `foundry`. The mentor checks that each person has signed, sends the invitations, and brings the keys: `node scripts/keys.mjs share`.
3. An agenda for a half-hour walkthrough. The students drive.

A handoff is finished when each student's practice change is merged, not when the message is sent. Offer to
check in two days.
