---
name: fix-bug
description: Take a bug report from anywhere (the app's inbox, a GitHub issue, a pasted message, a picture), prove it is real before touching code, show the fix as Today next to After for approval, build it, and prove it works. Use when the user says "/fix-bug", "/fix-bug <id>", "fix this bug", "this is broken", pastes a bug report or its id, or clicks "Open in Claude Code" in the app's bug inbox.
---

# fix-bug, prove it, show the fix, then fix it

**Before this:** a report, from the app's feedback button, an issue, a tour or a call followed with `listen`.
**After this:** `open-pr`, which uses the page you just made and checks the other features that use the same code. In a project with no pull requests, run
[`regression-check`](../regression-check/SKILL.md) if other features use it.

A report is what someone saw, plus their guess about why. What they saw is usually right. The guess often is not.

| Typed | What to do |
|---|---|
| `/fix-bug` and a pasted message, picture or link | Start from that |
| `/fix-bug` after a call or a solo walk | Take each thing marked broken in the `listen` notes, with its picture and the exact words |
| `/fix-bug 12` | GitHub issue 12: `gh issue view 12 --comments` |
| `/fix-bug 84b05db6` | A report in the app's own inbox. See [`inbox.md`](./inbox.md). Owner's computer only |

No id and nothing pasted? Ask what they saw, on which page, and what they expected. One message.

## 1. Take it in

Make `.bugs/<short-id>/` (use the issue number, or a short name) and keep everything about this bug there. **It stays on
this computer.** Git ignores it, because reports and pictures can hold real people's names. Check with `git check-ignore .bugs`, and add
it to `.gitignore` if that prints nothing.

Then read, in this order:

1. **The picture.** What did they mark, where were they, what does the screen show?
2. **Their words.** What they expected, and what they got.
3. **The rest:** failed requests, console errors, the steps before it, the app version. Use these to check the first two.

## 2. Is it real?

**Do this before touching any code.** Separate what happened from why they think it happened. Try to disprove the why.

- **Read the code the report is about.** Does what they want already exist? The most common wrong fix adds something
  that is already there.
- **Make it happen again,** in the running app, as the same kind of user, on the same page, with data of the same
  shape on the local database. An error in the report is a lead: confirm the code produces it.
- **Is it behind a feature switch?** Then use the setting that person had. Many bugs are in code most people are not running yet.
- **Record it** if it is a series of steps: a short clip shows the bug now and the fix later
  ([how](../../docs/DRIVING-THE-APP.md)).

| What you found | What to do |
|---|---|
| **A real bug,** and you made it happen | Go on |
| **It works as intended** | Do not fix it. Say how it works, and draft a kind reply |
| **It works, but it confuses people** | Usually a clearer label or message, not what they asked for. Ask the user |
| **You cannot make it happen** | Do not guess. Say what you tried, and what to ask the person |

When you are not sure which one it is, bring it to the user.

## 3. Show the fix before coding it

Read enough to know what you would change, and change nothing. Draw "Proposed fix, not built yet" in
`.bugs/<short-id>/preview.html`, following sections 1 and 2 of the [`changes`](../changes/SKILL.md) skill: Today next to After, each
change numbered, and what does not change. Draw Today from what you saw happen.

Put the report at the top, in the person's own words. Several reports with one cause get one preview. **Too small to
draw,** such as a typo? Say so and go on to step 4.

Then give the user the preview, the cause in one sentence, the fix in one sentence, and the files. **Wait for their yes.**

## 4. Fix it

1. **Write a test that fails** because of the bug, where a test can reach it.
2. **Build what was approved.** If you find it should be different, go back with a new picture.
3. **Fix the cause you found,** not the one they guessed.
4. If it touches a table, a permission or stored records, use the [`database`](../database/SKILL.md) skill.

## 5. Prove it

Do again exactly what made it happen, with the same data. Then run [`changes`](../changes/SKILL.md), whose "Built as approved?"
compares it with the preview, number by number. Anything that differs goes to the user before the commit.

## 6. Finish

Commit it with the bug's number and one plain sentence on what is better now. For a GitHub issue, put `Fixes #12` in the
commit message, which closes the issue when it merges. Merging closes nothing in an app's own inbox unless the project says it does: check that the
report really closed. For the app's inbox, see "Close it" in `inbox.md`.

**The person who reported it hears "fixed" when it is live,** not when it is committed. Write the sentence now, and say it is
waiting for the release.

Tell the user the cause, what changed, and the sentence for the reporter.

