---
name: open-pr
description: Take a finished piece of work to the person who reviews it. Brings in the latest main, runs the checks, tries the change in the app, shows what changed as Today next to After, and publishes a draft on the project's Reviews page, or opens a pull request (PR) on GitHub where a project has no Reviews page. Also answers the review of your own work. Use when the user says "/open-pr", "$open-pr", "open a PR", "submit this", "I'm done", "ready for review", or "/open-pr fix 12", "answer the comments". To review a teammate's work, use review-pr.
---

# open-pr, get finished work reviewed

**Before this:** `build-spec` or `fix-bug`, or any finished change.
**After this:** the reviewer uses `review-pr`. If they send it back, `/open-pr fix`. Once it is merged, `release`.

A **pull request**, or PR, asks to add your work to the shared version, `main`. Merged does not mean live. A release does that.

| Typed | What to do |
|---|---|
| `/open-pr` | Send the current branch, or refresh what was already sent |
| `/open-pr fix 12` | Answer the review of your own change 12 |
| `/open-pr fix` | Change a draft on the Reviews page, from the notes you left on it |

## Who approves it

Exactly one row applies. Take the first that fits. If you are not sure, take the higher one.

| | The change | Who approves |
|---|---|---|
| 1 | **The mentor wrote it** | Nobody. It goes straight out |
| 2 | **Risky:** sign-in, permissions, the database, stored records, payments, deleting, a new package, or the project's own rules and checks | The mentor. With the **trust switch** on, the teammate |
| 3 | **Someone using the app would notice it** | The teammate |
| 4 | **Nobody would notice it, and it is not risky** | The teammate, until Claude's own review runs where the author cannot skip it |

One person approves, never two, and never the author. `HANDOFF.md` says whether the trust switch is on. The checks must pass every time.

## Open

**1. Look at what is there.** The branch, `git status`, and the full difference from `main`. On `main`? Make a
branch; the changes come along. Did this branch's last review already merge? Start a new branch from `main` with only the
new work. Leave out anything that does not belong: other people's changes, debugging lines, notes, secrets, real client data.
**A long change is fine.** Group its list of changes by topic.

**If the request contradicts itself or leaves out a choice,** build the reading that is easier to undo, and put the
choice first on the page as one question.

**2. Bring in the latest `main`.** Commit the work first, then `git fetch` and `git merge origin/main`. If the same lines changed in
both, explain what each side wanted and let the student decide.

**3. Check it.**
- **Stop the running app first,** then run `node scripts/checks.mjs --ci`. It builds the app and, if there is a local database, makes it again from
  the synthetic data, so say so if the student has records there they want to keep. If something fails, fix the cause. Start the app again afterward.
- Does other code use what changed? Follow the `regression-check` skill. This is the one place it runs.
- **Risky, or nobody would notice it (rows 2 and 4)? Look for bugs in the code.** In Claude Code, run the built-in
  `/code-review medium`. In another tool, give a fresh agent only the difference from `main` and ask for mistakes. Confirm each one before
  fixing it. For sign-in, permissions, payments or anything from outside, run `/security-review` too. For row 3, trying the
  change in the app is enough, unless you see a reason to look closer.
- If the code reads a new setting, its name is in `.env.example`. `node scripts/doctor.mjs` lists any that are not.
- If the change touches a table, a permission or stored records, run the checks in the `database` skill.
- If it touches sign-in, compare it with `docs/SIGN-IN-SPEC.md`.
- Open the app and use it as the person it is for, including once with something wrong: an empty form, a slow
  connection, a second click.
- If it adds or finishes a standard feature, update its line in `FOUNDATION.md`.

**4. Show what changed** with the `changes` skill. If a mockup, spec or bug preview was approved, it says whether this is what
was approved.

**A change to real records does not run until the person in row 2 has approved it,** however small. It can be sent for
review first. Synthetic data does not count.

**5. Go straight on.** Typing `/open-pr` means "I am done", so do not ask again. Stop and ask first only if what was built
differs from what was approved.

**6. Send it.** Run `node <this folder>/review.mjs where`. It says which of these two this project uses.

### `page`: the Reviews page

1. Push the branch. Do not run `gh pr create`: sending the draft opens the pull request.
2. `node <this folder>/review.mjs send <the changes folder>`. It adds the repository, branch and commits, puts the review on a
   temporary branch on GitHub, waits for the page to take it in, and opens the draft. If the page refuses, it says why: fix that and send again.
   Leave branches named `foundry-review/...` alone. The page deletes them.
3. Tell the student, in one or two lines, what to look at first. Only they can see the draft. **They click Send for review.** Never
   click it for them. The page picks the reviewer from the files that changed.
4. Once approved, it is merged from the page.

There is no key to set up. If it says the page does not know whose GitHub account this is, the mentor adds the student's GitHub username on the
Reviews page, under **GitHub accounts**. Give the student one line to send them.

### `github`: a pull request

1. Commit the "What changed" page. Push the branch and open the pull request. Its description is the page. Pictures need full
   addresses there, using the commit so they last:
   `https://github.com/<owner>/<repo>/blob/<commit>/changes/<name>/<picture>?raw=true`. Link the page too.
2. Ask the one reviewer from the table: `gh pr edit <number> --add-reviewer <username>`. The usernames are under "The team" in `HANDOFF.md`; if theirs is missing, ask the student, use it, and tell the mentor to add it. Do not edit `HANDOFF.md` on this branch. For row 2 with the trust switch off, GitHub already asked the mentor, from
   `CODEOWNERS`, so do not ask the teammate too. Give the student the link and one line they can send.
3. **Then show them the "What changed" page,** with two or three lines on what matters most. If something in it is not what
   they meant, change it and push again.
4. **Stay until the checks finish:** `gh pr checks --watch`, in the background. If one fails, fix the cause and push
   again. If `main` moved and they clash, do step 2 of "Open" again.
5. Do not merge it. After approval, the student merges with "Squash and merge" and deletes the branch. **Where every merge goes live**
   ("How a release goes live" in `HANDOFF.md`) and the trust switch is off, the mentor merges it instead: tell the student to ask.

**After it is merged,** say whether it is live. Where every merge goes live, it is: open the live app and look. Anywhere else it is merged and not live yet,
and waits for a release: the mentor's, or with the trust switch on, the team's, with the `release` skill.

**When more work is added,** do steps 2 to 6 again. It updates the same review.

## Fix

**Read the review.** On the Reviews page: `node <this folder>/review.mjs read 12`, or no number for this branch. It prints the comments
the reviewer sent back. Notes on a draft that was never sent come with the prompt: the page's **Copy for Claude** button carries them. No notes there? Ask for them. On GitHub: `gh pr view 12 --comments`, and
`gh api repos/<owner>/<repo>/pulls/12/comments` for the ones on lines.

Work on that change's own branch. Fix what is clear. Where the student disagrees, help them say why in a sentence. Then do steps 2 to 6 again. If only the
"What changed" page or its description changed, skip step 3: the checks before a push are enough.

- **Reviews page:** put a draft answer to each question in `answers`, by comment number. The author checks them before they go. If
  they already wrote an answer on the page, theirs stays.
- **GitHub:** a push does not change the description, so send it again: `gh pr edit <number> --body-file <the page>`, with the picture addresses on the
  new commit. Answer each comment with what changed. Then ask for another look: `gh pr edit <number> --add-reviewer <username>`.
