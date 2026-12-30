---
name: handoff
description: Hand an app over to a student team or another developer. Checks that every standard feature has an answer, puts in the student build pack (instructions, skills, lessons, guard, checks), writes HANDOFF.md and the first tasks, proves the app runs from a fresh copy, and sets up reviews on GitHub. Use when the user says "/handoff", "hand this to the students", "give this to the team", "get this ready for someone else", or "is this ready to hand over".
---

# handoff, so the team can start without you

The test of a handoff: someone who has never seen this app opens it, understands it, and has a first change
approved, without asking the person who built it.

The kit's location is worked out as in the `initial-build` skill. `/handoff check` does steps 1 and 5 only and
changes nothing in the project.

**Before you start:** the project needs a repository on GitHub, private unless the user says otherwise. If there
is none, offer to create it, and wait for their yes. On the mentor's own computer, ask **them** to type
`git config student-build.role mentor`, or the guard you are about to install will stop their own work.

If the user is not there to answer and told you to go on, choose the cautious option, and list every choice you
made for them at the end.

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

On a branch:

```
node <kit>/student-build/install.mjs . --only
```

Read what it prints and settle each line, `KEPT` above all: it means an older file is still in charge. Then:

- **`checks.json`**: run each command. All must pass today. For an app with no tests, write one for the main
  path first.
- **`.github/CODEOWNERS`**: put in the mentor's GitHub name, and add this app's folders for sign-in,
  permissions, database changes and payments. A change to the database or to real records must always reach the
  mentor.
- **`CLAUDE.md`**: remove the section about many agents committing straight to `main`, and anything personal
  to the builder. Keep what describes the app.
- **Lessons**: read each file in `.claude/team-memory/`. Remove one
  if it is about something this app or team does not have, repeats `AGENTS.md`, or is the builder's own taste. Add what the builder
  learned about this app that the code does not show, using the `share-memory` skill.

## 3. Write HANDOFF.md

Fill in every part from the code, `FOUNDATION.md`, `field/FIELD.md` and the history. Ask the user only for
what is in their head: what the client was promised, whether client calls may be recorded and used with an AI assistant, what not to touch, who to ask about what, and how to reach them. **Leave out
anything the client's terms keep private from the team,** and tell the user what you left out.

**Who releases:** the team, unless the user says otherwise. Each change and each release needs a teammate's approval, and
whoever made the week's last release makes the weekly tour. Ask which day it goes out and who receives it. A release that changes the live database or real records stays with the mentor.

"Yours now" holds one tiny practice change per student, for `/onboard`, and then three to five tasks, smallest
first. The first can be finished in a day and seen on the screen. Give each one a line on what done looks like. If the project uses a task board, put them there and
link to it.

## 4. Try it as a newcomer

Clone the branch into a new temporary folder. Do not copy anything from the working folder, including `.env`.
Give a fresh agent only that folder and this: "You are a new student developer. Run the onboard skill. Get the
app running and explain what it is for. Write down everything you had to guess."

Fix the project or the page for each guess. Then do it again with another fresh agent, until it gets through.
Remove the temporary folder and stop anything it started.

## 5. The checks nobody can skip

Look at whether `main` is protected: `gh api repos/<owner>/<repo>/branches/main/protection`.

**Not on GitHub yet?** `node <kit>/student-build/project.mjs new client <name> --from . --team <usernames>` shows what it will do, and `--go`
does it: a private repository named `client-<name>` (or `product-<name>`), a search of the whole history for keys, the code, the
protection below, and an invitation for each student to that one project. It refuses if every member of the organization could open it.
The user says yes before `--go`.

If not, show the user what you will turn on, and **do it when they agree**, since it changes how everyone
works: a pull request for every change, one approval, code owner approval, the `checks` job passing, and no
force pushes.

```
gh api -X PUT repos/<owner>/<repo>/branches/main/protection --input - <<'JSON'
{ "required_status_checks": { "strict": true, "contexts": ["checks"] },
  "enforce_admins": false,
  "required_pull_request_reviews": { "required_approving_review_count": 1, "require_code_owner_reviews": true },
  "restrictions": null, "allow_force_pushes": false, "allow_deletions": false }
JSON
```

If GitHub refuses because of the plan, tell the user plainly: until that changes, review is an agreement and
nothing enforces it. GitHub Team costs a few dollars a person each month. Teachers can apply to have it free through GitHub Education.

`enforce_admins: false` lets the mentor act in an emergency, so do not make students admins. Give them write
access.

**Keys.** The team uses the same service keys as the mentor (AI, email, maps). `node scripts/keys.mjs share` writes them to one file
to AirDrop, and leaves out three kinds: the live database, live payment keys and admin keys. The mentor can add those with `--live` for a person who needs
them. Three things keep a shared key from hurting: set a monthly spending limit at each service that has one, use one key per app so
replacing it breaks nothing else, and replace them when the team ends.

**Prove the team can release without one.** Pushing a version tag, or merging, must put the app live by itself, with the
keys held by GitHub or the host. If a release needs the mentor's laptop today, fix that, or write "mentor only"
beside "Who releases" for now.

## 6. Finish

Run `node <kit>/student-build/install.mjs . --check`. It must say ready. Open the pull request for the user to
merge; do not merge it or invite anyone yourself.

Then give the user:

1. What the team gets, in three lines, and what is still "not yet".
2. The message to send them, ready to paste: which two invitations to accept (the Claude Team and the GitHub
   repository), the line for their computer with this project's name in it, who to ask, and the first task.

   On a Mac, in Terminal:

   ```
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/ai-foundry-byu/agent-team-kit/main/start.sh)" -- <owner/repo>
   ```

   On Windows, in PowerShell:

   ```
   & ([scriptblock]::Create((irm https://raw.githubusercontent.com/ai-foundry-byu/agent-team-kit/main/start.ps1))) <owner/repo>
   ```

   It installs what is missing, signs them in, downloads the project and opens it, and `/onboard` starts by itself. After that they type
   `foundry`. The mentor sends both invitations first, and brings the keys: `node scripts/keys.mjs share`.
3. An agenda for a half-hour walkthrough. The students drive.

A handoff is finished when each student's practice change is merged, not when the message is sent. Offer to
check in two days.
