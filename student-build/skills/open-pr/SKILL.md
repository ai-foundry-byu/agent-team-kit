---
name: open-pr
description: Take a finished piece of work to an open pull request (PR) that a teammate can review. Runs the checks, looks for bugs in the code, tries the change in the app, makes the "What changed" page by itself, opens the pull request, and asks the right person to approve. Also answers the review comments on your own pull request. Use when the user says "/open-pr", "$open-pr", "open a PR", "submit this", "I'm done", "ready for review", or "/open-pr fix 12", "answer the comments". To review a teammate's work, use review-pr.
---

# open-pr, get finished work in front of a teammate

A **pull request**, or PR, asks the team to add your work to the shared version. Nothing is added until a teammate approves.

| Typed | What to do |
|---|---|
| `/open-pr` | Open one for the current branch, or refresh the pull request that is already open |
| `/open-pr fix 12` | Answer the review on your own pull request 12 |

## Open

**1. Look at what is there.** The branch, `git status`, and the full difference from `main`. On `main`? Make a
branch; the changes come along. More than one piece of work, or more than about 400 lines a person would have to
read? Offer to split it, and say where. Leave out anything that does not belong: other people's changes,
debugging lines, notes, secrets, real client data.

**If the request contradicts itself or leaves out a choice,** build the reading that is easier to undo, and put the
choice at the top of the page as one question.

**2. Bring in the latest `main`.** Commit the work first, then `git fetch` and `git merge origin/main`. If the same lines changed in
both, explain what each side wanted and let the student decide.

**3. Check it.**
- Run `node scripts/checks.mjs --ci`. If something fails, fix the cause.
- **Look for bugs in the code.** In Claude Code, run the built-in `/code-review medium`. In another tool, give a fresh agent only
  the difference from `main` and ask for mistakes: wrong results, lost data, missing cases, the wrong person seeing
  something. Confirm each one before fixing it. If the change touches sign-in, permissions, payments or anything
  from outside, run `/security-review` too, or ask the fresh agent that question.
- If the code reads a new setting, its name is in `.env.example`. `node scripts/doctor.mjs` lists any that are not.
- If the change touches a table, a permission or stored records, run the checks in the `database` skill.
- If the change touches code other features use, follow the `regression-check` skill.
- Open the app and use it as the person it is for, including once with something wrong: an empty form, a slow
  connection, a second click.
- If it adds or finishes a standard feature, update its line in `FOUNDATION.md`.

**4. Make the "What changed" page** with the `changes` skill, and commit it. It covers what is different, for
whom, what needs a careful look, and what was not tested. If a mockup, spec or bug preview was approved, it says whether this is what
was approved.

**A Data diff stops here until the mentor has approved it,** however small. The pull request can open, marked as a
draft, but the change to real records does not run. Synthetic data does not count.

**5. Go straight on, except in two cases.** Typing `/open-pr` means "I am done", so do not ask again. Stop and ask first only if:
- the change touches real records (step 4), or
- what was built differs from what was approved.

**6. Open it.** Push the branch and open the pull request. Its description is the page. Pictures need full
addresses there, using the commit so they last:
`https://github.com/<owner>/<repo>/blob/<commit>/changes/<name>/<picture>?raw=true`. Link the page too. The code
diff is GitHub's own.

Ask the teammate to review, with the `review-pr` skill. `CODEOWNERS` adds the mentor when the change touches a risky part; say so if it did.
**A Schema or Data diff always needs the mentor,** so ask them yourself if it did not. Give the student the link
and one line they can send to the teammate.

**Then show them the "What changed" page,** with two or three lines on what matters most. It is for their information. If
something in it is not what they meant, change it and push again: nobody has merged anything yet.

**Stay until the checks finish:** `gh pr checks --watch`, in the background. If one fails, read why, fix the cause, and push
again. If `main` moved and they clash, do step 2 again. A teammate's comments go through `/open-pr fix`, with the student.

Do not merge it. Nobody approves their own work, the team lead included. After approval, the student merges with "Squash
and merge" and deletes the branch. Then say it is merged and not released yet, and offer the `release` skill if
`HANDOFF.md` lets the team release.

**When more work is added,** do steps 2 to 6 again on the same pull request. `changes.mjs --still <folder>` says
whether the page is out of date.

## Fix

Read every comment. Fix what is clear and answer each one with what changed. Where the student disagrees,
help them say why in a sentence. Then run `/open-pr` again, and ask for another look.
