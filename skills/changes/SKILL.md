---
name: changes
description: Show what a piece of work changes, as up to five diffs a person can judge without reading code. Screen (what people see), Flow (what happens behind it), Schema (tables, and who can see what), Data (real records) and Code. Works out which apply, draws Today next to After with numbered changes, and puts them on one "What changed" page. Use when the user says "/changes", "what changed?", "show me the change", "before and after", "process diff", "data diff", "schema diff", "UI diff", or "/changes plan" before coding, to approve a change first. Other skills use it too, such as submit, fix-bug and tour. For the plain code diff only, use the tool's own /diff.
---

# changes, see what is different before you approve it

A code diff shows what changed in the files. Most of the people who have to approve a change need to see what
changed for them. This makes that visible.

| Typed | What to do |
|---|---|
| `/changes` | Work out which diffs apply to the work so far, and make the page |
| `/changes plan` | The same, before any code is written, and wait for approval |
| `/changes screen` | Only that one. Also `flow`, `schema`, `data` and `code` |

This skill does not change the app, change a record, or send anything.

## The five

| Diff | The question it answers | How to make it |
|---|---|---|
| **Screen** | What will people see differently? | [`screen.md`](./screen.md) |
| **Flow** | What happens differently behind the screen? | [`flow.md`](./flow.md) |
| **Schema** | Did the tables change, or who can see or change what? | [`schema.md`](./schema.md) |
| **Data** | Which real records change, and can it be undone? | [`data.md`](./data.md) |
| **Code** | What changed in the files? | The tool's own diff, or the pull request's |

Open only the pages you need.

**Schema and Data are separate on purpose.** Undoing the code does not bring back a changed record. So a Data
diff is approved **before** the change runs, by the mentor or the owner, however small it is.

## 1. Which ones?

Run `node <this folder>/changes.mjs`. It sorts the changed files and lists what needs a careful look. **It goes
by file names and a few words, so read the change yourself and correct it.** Watch for these, which it misses:

- A permission decided in the app's code is a Flow diff, and always goes under "Careful look".
- A computed number that moves, such as a score, price or total, is a Data diff even if no record is written.
- A shared function can change screens that no changed file mentions. Find who calls it.

Code always applies. For the rest, say in one line why each was left out. A change too small to picture, such
as a typo, needs only its line in "What changed".

**For a plan,** there are no files yet. Read enough code to know what you would change, change nothing, and
decide from that. If there is an approved preview from `fix-bug`, or a mockup and spec, use it. Do not draw it
a second time.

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

Make `changes/<date>-<short-name>/README.md`, with its pictures beside it. It is saved in git with the work.
Keep the pictures small: crop to the part that changed.

```
# <What a person can do now, in one line>

**For:** <who>. **Try it:** <address, demo person, steps>
<the count line>

## What changed
1. <one line each, numbered as in the pictures>

## Screen | Flow | Schema | Data        <- only the ones that apply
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

**If there was an approved plan,** add a section, "Built as approved?", with one line per number: `matches`, or
what is different and why. Get After from what was built, not from the plan. A difference goes to the user
before anything is sent.

**For a plan,** make the same page with "Not built yet" under the title. Then **stop and wait** for approval.
Change the same page when they ask for something different, and write who approved it and when.

## Who uses this

| Before | This skill | After |
|---|---|---|
| `fix-bug`, `mockup` and `spec` settle what the change should be | shows it | `submit` puts it in the pull request |
| | | `release` and `promote` write release notes from it |
| | | `tour` takes its stops from it |

Each of those runs `changes.mjs --still <folder> <commit>` first. **SAME** means the page can be reused.
**DIFFERENT** means look at those parts again.
