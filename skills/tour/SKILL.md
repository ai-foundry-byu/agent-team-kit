---
name: tour
description: After shipping, write a short guided tour of what changed for one particular person, such as a manager, client or stakeholder. It opens with a short video of what is new, then lists the things to try, each with a link, a picture and its moment in the video. Covers what went live since their last tour (the last 24 hours the first time), walks every step on the live app first, and builds one polished HTML file, plus a PDF, to attach to an email. Use when the user says "/tour", "show my boss what's new", "what should they try", "walk them through the update", "checklist of what shipped", "email what changed", or "make the sprint demo agenda" (or sprint review). For customer release notes, use release. For testing the app, use user-test.
---

# tour, have someone experience what shipped

**Before this:** `release` or `promote` put the work live.
**After this:** what the reader says goes to `fix-bug`, or to `listen` when you talk about it.

Release notes tell everyone what changed. A tour takes one person through it: open this, do this, and you
will see this. When they finish, they have used everything new that matters to them.

**The video comes first, then the list.** Someone with one minute watches. Someone with ten tries each thing.

## What the user can type

The command alone is enough.

| Typed | What to do |
|---|---|
| `/tour` | Everything live since the last tour. The first time, the last 24 hours |
| `/tour for Dana` | The same, for that reader, from **their** last tour |
| `/tour since Friday`, `/tour since v1.4` | That period instead |
| `/tour the new checkout` | Only that part |
| `/tour short` | The three stops that matter most |
| `/tour for the sprint demo` | Everything live since the last sprint demo, as the agenda for the meeting |
| `/tour again` | Rebuild the last one over the same period, with the user's changes |

## 1. Settle the reader and the period

**Reader.** Use who the user names, or the reader of the last tour. If there is neither, write for "your
manager", leave the name blank, and say so. Work out what they care about, which role they sign in with, and
which device they use. If `personas/USERS.md` or `field/FIELD.md` exists, read it.

**Period.** Find this reader's last sent tour: `tour:last <reader>` if the project has it, otherwise
`tours.json` at the top of the project (or an older `.tours/log.json`). Start from where that one ended. With no
earlier tour, use the last 24 hours; if nothing went live in that time, use the latest release. State the
period in the chat, with the commits it runs between.

**Only what is live.** Find the commit the live app is serving (its status page, the hosting tool, or the
release tag) and stop there. A merged change that is not deployed, or is behind a flag that is off for this
reader, is not on the tour.

## 2. Turn changes into things to do

Read the commits, release notes and diffs in the period, then **look at the app**, because commit messages
leave things out.

**Start from the "What changed" pages** when the project has a `changes/` folder. For each page added in the
period, run `node <the changes skill>/changes.mjs --still changes/<name> <the live commit>`:

- **SAME**: what went live is what the page describes. Reuse its one-line title, who it is for, "Try it" and the
  After pictures.
- **DIFFERENT**: later work changed those files. Use the page as a lead, and look at the app for what is true now.

**No `changes/` folder,** because the project has a Reviews page? Use the merged pull requests in the period:
`gh pr list --state merged --json number,title,body,mergedAt`. Each description lists what changed.

Either way, walk it on the live app (step 3). The page was written for a reviewer, on a test copy, so rewrite the
words for this reader. Several pages often make one stop. A period can also hold work with no page, so
check the commits too.

Sort what you find:

| Kind | Where it goes |
|---|---|
| A new or changed screen, feature or flow this reader can reach | A stop |
| Several commits that made one thing | One stop, described as it works now |
| Added and then removed in the period | Leave out |
| Speed, data, security or backend work with an effect they would care about | One line under "Also changed" |
| Internal cleanup | Leave out |

Order the stops as one trip through the app, so each starts near where the last one ended. **Put the most
important one first**, in case it is the only one they do. Aim for 3 to 8 stops and under 10 minutes. With
more, keep the best 8 and list the rest in one line each.

**Each stop is one line, in this order:**

1. **What's new**, in one short sentence about the reader: "You can record checks yourself."
2. **Try it**: a command starting with a verb, in the words on the screen, under 80 characters: "Record a check
   for Ina Cole." It links to that exact screen.
3. **See it**: a picture when the screen looks different. It shows small and opens when clicked, so crop it with
   the change near the top left.

If a stop needs a paragraph, either it is two stops or the app is hard to use. Leave out how it was built, how
long each stop takes, and what the reader should think of it.

Say so in the line when something is simulated or unfinished ("Receipts are simulated for now"). A reader who
finds out alone will doubt the rest.

## 3. Walk it first

Follow your own tour on the live app, as this reader: same role, same kind of screen, starting from the
page's first link. [`user-test`'s `browser.mjs`](../user-test/browser.mjs) can drive it. A stop stays only
if its link opens the right screen for that role and what you see matches what you wrote. If one is broken,
leave it off and tell the user before they send anything.

**Take care with steps that do something real.** On the live app, do not send, buy, delete or change real
records. If a stop needs that, use a demo account, or have the reader stop before the last button. Tell the
reader when a step sends or saves something.

**Pictures must not show real people's data.** Take them in the app's demo mode if it has one
([`DEMO-MODE-SPEC.md`](../../docs/DEMO-MODE-SPEC.md)). Otherwise take them on synthetic data, using the test copy at the same
version if the live one has real records. Crop to the part that changed, with enough around it to recognize
the page. Outline the new button if it is easy to miss.

## 4. Make the video

One clip per stop, 5 to 15 seconds each, under 2 minutes in all, showing exactly what the stop says to try.

- **Look for one first.** If the release already has a video (its release notes, or clips made with each change), use it: put
  it in `tour.json` as `video`, with `at` on each stop it shows.
- **Otherwise film the stops as you walk them,** in the demo or on synthetic data, never on real records. Playwright's
  `recordVideo` at 1280 by 800 works. Start each clip on the right screen (`from` cuts off signing in), type at a
  speed a person can follow, and hold the result for a second.
- **Join them:** `node <path>/video.mjs .tours/<date>-<reader>/tour.json <the project>`. It puts a card with "What's new" before
  each clip and records where each stop begins. It needs `ffmpeg`. There is no sound, so the cards carry the words.
- **Watch it once** before anyone else does: nothing private, no error, no long wait.

A video over 7 MB is too big to email. Shorten it, or put it where this reader can open it and add `video.url`. If nothing
on the tour can be seen on a screen, or a clip cannot be made, leave the video out and say so.

## The sprint demo version

The same list is the agenda: the group takes the tour together in the live app, in order. It covers everything
since the last sprint demo (log it under the reader "sprint demo") and adds only:

- the sprint goal and whether it was met, in one line (`goal`);
- who built each stop (`who`);
- what was planned and not finished (`missed`), and the decisions needed (`decide`), one line each.

Have someone other than the builder drive. Watching a person use it shows more than a presentation does.

## 5. Build the page

Write `tour.json` in `.tours/<date>-<reader>/`, with the pictures beside it, and build the page with
[`page.mjs`](./page.mjs) (the format is in the comment at its top):

    node <path>/page.mjs .tours/<date>-<reader>/tour.json --pdf <the project>

It makes one HTML file with the video and pictures inside it, and a PDF of the same page with every picture showing. The
video is at the top. Under it is a flat list: what is new, try it, see it. "Watch at 0:12" jumps to that moment. Tick a stop when it is done, and click a picture to enlarge it.
There is nothing to fill in.
Use the app's own main color for `accent`.

Keep `.tours/` out of git: the videos are large. Look at both once, then open the page in the browser. **Cut every word that does not
help the reader take the tour.** No commit numbers, developer words or passwords.

**The user sends it.** Give them a cover note of two or three sentences in whatever form they usually get
emails: what is new, how long it takes, and to download the file and open it in a browser. Name both files.
Some mail systems block or warn about HTML attachments, and many phones show only a preview of one, so attach
the PDF too.

## 6. Record it

**Save it in the app** when the project has a Tours tab on its release notes page (admins only; section 4 of
the version chip part of [`SIDEBAR-SPEC.md`](../../docs/SIDEBAR-SPEC.md)). Run `tour:save <folder>` and give
the user the address it prints. Saving again before it is sent replaces the same tour. When the user says they
sent it, run `tour:save --sent <id>`. The next tour for that reader starts where the last **sent** one ended,
so an unsent tour skips nothing.

**If the project has no Tours tab,** add an entry to `tours.json` (reader by role, date, first and last commit,
stop titles, sent or not), and offer once to build the tab from the spec. Do not put tours in the
release-notes file: that ships to every user.

In the chat, give the period, the number of stops and minutes, anything you left off and why, and the file's
full path.

## When the reader replies

Treat a problem as a bug report and an opinion as a decision for the user. If they got stuck, look at the
screen before blaming the instructions: a tour that is hard to follow often means the app is.
