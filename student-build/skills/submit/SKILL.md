---
name: submit
description: Take a finished piece of work to an open pull request that a teammate can review, or review a teammate's. Runs the checks, looks for what the change could break, has the student explain it in their own words, and asks the right person to approve. Use when the user says "/submit", "$submit", "submit this", "open a PR", "I'm done", "ready for review", or "/submit review 12", "review my teammate's change".
---

# submit, get finished work reviewed

| Typed | What to do |
|---|---|
| `/submit` | Submit the current branch |
| `/submit review 12` | Help review pull request 12 |
| `/submit fix 12` | Answer the review on your own pull request 12 |

## Submit

**1. Look at what is there.** The branch, `git status`, and the full difference from `main`. On `main`? Make a
branch; the changes come along. More than one piece of work, or more than about 400 lines a person wrote?
Offer to split it, and say where. Leave out anything that does not belong: other people's changes, debugging
lines, notes, secrets, real client data.

**2. Bring in the latest `main`** with `git fetch` and `git merge origin/main`. If the same lines changed in
both, explain what each side wanted and let the student decide.

**3. Check it.**
- Run `node scripts/checks.mjs --ci`. If something fails, fix the cause.
- If the change touches code other features use, follow the `regression-check` skill.
- Open the app and use it as the person it is for, including once with something wrong: an empty form, a slow
  connection, a second click. Take a picture if anyone can see the change.
- If it adds or finishes a standard feature, update its line in `FOUNDATION.md`.

**4. The student explains it.** Ask these one at a time, and wait:

1. What changed, and for whom?
2. What could this break?
3. How do you know it works?

Do not answer for them. If an answer is wrong or thin, teach that part in a few sentences, pointing at the
real lines, and ask again. Put **their** answers in the pull request, corrected only for facts. This is not a
test to pass; it is how they find out what they do not know yet, before the client does.

**5. Open it.** Push the branch and open the pull request with the project's template filled in, including
what was not tested. Ask the teammate to review. `CODEOWNERS` adds the mentor when the change touches a risky
part; say so if it did. Give the student the link and one line they can send to the teammate.

Do not merge it. After approval, the student merges with "Squash and merge" and deletes the branch.

## Review

You are helping the reviewer think, not approving for them. **Never approve on their behalf.**

1. Check out the change with `gh pr checkout <n>`, and run the app.
2. Have them try it, following the author's steps, as the person it is for. Then try to break it.
3. Read the difference yourself. Tell them the two or three places that deserve attention and why, starting
   with anything that could lose data, show it to the wrong person, or send something to a real person.
4. Ask them: does it do what it says? Is there already a part of the app that does this? Could you fix it at
   night if it broke?
5. Draft comments from what **they** found. Each says what happens, where, and what would fix it. Mark each
   one **must fix** or **suggestion**. Post them when they say yes.

## Fix

Read every comment. Fix what is clear and answer each one with what changed. Where the student disagrees,
help them say why in a sentence. Run the checks, push, and ask for another look.
