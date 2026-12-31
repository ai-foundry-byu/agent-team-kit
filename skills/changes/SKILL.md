---
name: changes
description: Show what a piece of work changes, as up to five diffs a person can judge without reading code. Screens (what people see), App logic (how it works underneath), Schema (tables, and who can see what), Data (real records) and Code. Works out which apply, draws Today next to After with numbered changes, and puts them on one "What changed" page. Use when the user says "/changes", "what changed?", "show me the change", "before and after", "app logic diff", "data diff", "schema diff", or "UI diff". Other skills use it too, such as open-pr, fix-bug and tour. For the plain code diff only, use the tool's own /diff.
---

# changes, show what changed

**Before this:** `fix-bug`, `mockup` or `spec` settled what the change should be, and it is built.
**After this:** `open-pr` sends it for review. `release` and `promote` write release notes from it, and `tour` takes its stops from it.

A code diff shows what changed in the files. Most of the people who have to approve a change need to see what
changed for them. This makes that visible.

| Typed | What to do |
|---|---|
| `/changes` | Work out which diffs apply to the work so far, and make the page |
| `/changes screen` | Only that one. Also `logic`, `schema`, `data` and `code` |

This skill does not change the app, change a record, or send anything.

## The five

| Diff | The question it answers | How to make it |
|---|---|---|
| **Screens** | What will people see differently? | [`screen.md`](./screen.md) |
| **App logic** | What does the app do differently underneath? | [`app-logic.md`](./app-logic.md) |
| **Schema** | Did the tables change, or who can see or change what? | [`schema.md`](./schema.md) |
| **Data** | Which real records change, and can it be undone? | [`data.md`](./data.md) |
| **Code** | What changed in the files? | The tool's own diff, or the pull request's |

Open only the pages you need.

**Schema and Data are separate on purpose.** Undoing the code does not bring back a changed record. So a Data
diff is approved **before** the change runs, however small it is: by the owner, the mentor, or the teammate when the project's
trust switch is on.

## 1. Which ones?

Run `node <this folder>/changes.mjs`. It sorts the changed files and lists what needs a careful look. **It goes
by file names and a few words, so read the change yourself and correct it.** Watch for these, which it misses:

- A permission decided in the app's code is an App logic diff, and always goes under "Careful look".
- A computed number that moves, such as a score, price or total, is a Data diff even if no record is written.
- A shared function can change screens that no changed file mentions. Find who calls it.

Code always applies. For the rest, say in one line why each was left out. A change too small to picture, such
as a typo, needs only its line in "What changed".

**It describes finished work.** To agree on something before it is built, use `mockup` and `spec`; `fix-bug` draws its own
preview. If one of those was approved, start from its pictures. Do not draw them a second time.

## 2. Rules for every diff

These are what make a code diff quick to review.

- **One base.** Today and After are the same picture with only the change different. Draw Today from what the
  app does, not from memory. Copy it, then apply the change.
- **Side by side,** both as they are, nothing dimmed. Marks go on the After side only: `+` new, `−` removed by
  this change, `~` changed. If Today is broken, outline where, with one short red sentence. Never use `−` for
  something the bug loses.
- **Number each change,** in the picture and in the list, so someone can say "2 is wrong".
- **A count at the top:** "1 screen · 2 parts changed", "214 records · 37 change".
- **Say what does not change:** other screens, existing records, other kinds of user.
- **No real person's data.** Use demo mode or synthetic data. A picture from a bug report stays on this
  computer: it can show other people's names.

## 3. The page

**Does this project have a Reviews page?** `foundry.json` then has a `reviews` address. Follow [`reviews-page.md`](./reviews-page.md) instead of
the rest of this section, except "Built as approved?": a difference still goes to the user before anything is sent.

Otherwise make `changes/<date>-<short-name>/README.md`, with its pictures beside it. It is saved in git with the work.
Keep the pictures small: crop to the part that changed.

```
# <What a person can do now, in one line>

**For:** <who>. **Try it:** <address, demo person, steps>
<the count line>

## What changed
1. <one line each, numbered as in the pictures>

## Screens | App logic | Schema | Data        <- only the ones that apply
<Today next to After>

## Careful look
<anything about sign-in, permissions, records, money, messages to real people, or new packages. Or "Nothing here">

## Does not change
## Not tested
```

Write it for someone who does not read code. No file names above "Careful look".

Then, after the last code edit, run `node <this folder>/changes.mjs --save changes/<date>-<short-name>`. It records the files the page
describes, so a later skill can tell whether the page is still true. Show the user the page, and say in two or
three lines what matters most.

**If a mockup, spec or bug preview was approved,** add a section, "Built as approved?", with one line per number: `matches`, or
what is different and why. Get After from what was built, not from what was approved. A difference goes to the user
before anything is sent. **Bring what was approved into the page's folder:** its picture, cropped, and the
requirements it had to meet, in plain words. Mockups, specs and `.bugs/` stay on your computer, so without this a teammate
cannot check. Never copy a reporter's own screenshot or name.

## Using a page again

Before a later skill uses a page, it runs `changes.mjs --still <folder> <commit>`. **SAME** means the page can be reused.
**DIFFERENT** means look at those parts again. On a Reviews page the record is the merged review, with its list of changes in the pull request.
