---
name: tour
description: After shipping, write a short guided tour of what changed for one particular person, such as a manager, client or stakeholder. A numbered checklist with links and screenshots that has them open the app and try each new screen, feature and flow. Covers what went live since their last tour (the last 24 hours the first time), walks every step on the live app first, and builds one polished HTML file, plus a PDF, to attach to an email. Use when the user says "/tour", "show my boss what's new", "what should they try", "walk them through the update", "checklist of what shipped", "email what changed", or "make the sprint demo agenda" (or sprint review). For customer release notes, use push. For testing the app, use user-test.
---

# tour, have someone experience what shipped

Release notes tell everyone what changed. A tour takes one person through it: open this, do this, and you
will see this. When they finish, they have used everything new that matters to them.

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

**Period.** Read `.tours/log.json` in the project. Start from where this reader's last tour ended. With no
earlier tour, use the last 24 hours; if nothing went live in that time, use the latest release. State the
period in the chat, with the commits it runs between.

**Only what is live.** Find the commit the live app is serving (its status page, the hosting tool, or the
release tag) and stop there. A merged change that is not deployed, or is behind a flag that is off for this
reader, is not on the tour.

## 2. Turn changes into things to do

Read the commits, release notes and diffs in the period, then **look at the app**, because commit messages
leave things out. Sort what you find:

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

Each stop has:

- **A title** that says what they can now do.
- **A link that opens that exact screen.**
- **What to do**: one to three actions, with the real button labels.
- **What they will see**, so they can tell that it worked.
- **A screenshot** when the screen looks different. Add a before picture only when the difference is the point.

Say plainly when something is simulated, unfinished or uses synthetic data. A reader who finds out alone will
doubt the rest.

## 3. Walk it first

Follow your own tour on the live app, as this reader: same role, same kind of screen, starting from the
page's first link. [`user-test`'s `browser.mjs`](../user-test/browser.mjs) can drive it. A stop stays only
if its link opens the right screen for that role and what you see matches what you wrote. If one is broken,
leave it off and tell the user before they send anything.

**Take care with steps that do something real.** On the live app, do not send, buy, delete or change real
records. If a stop needs that, use a demo account, or have the reader stop before the last button. Tell the
reader when a step sends or saves something.

**Pictures must not show real people's data.** Take them on synthetic data, using the test copy at the same
version if the live one has real records. Crop to the part that changed, with enough around it to recognize
the page. Outline the new button if it is easy to miss.

## The sprint demo version

The tour is the agenda: the group goes through the stops in order, in the live app. Everything above still
applies, with these differences:

- **Period:** since the last sprint demo, logged under the reader "sprint demo".
- **Open with the sprint goal** and whether it was met, in one or two plain sentences (`goal`).
- **Each stop gets** a time, the person who built it, and the question the group should answer (`minutes`,
  `who`, `ask`). Drop a stop that needs no reaction; list it under "Smaller things".
- **Someone other than the builder drives.** Watching a stakeholder use it shows more than a presentation does.
- **Say what was planned and not finished**, and why (`missed`). A demo that shows only successes is not
  one the group can plan from.
- **End with the decisions needed** in place of the one question (`decide`).
- **Fit the meeting.** Stops take at most two thirds of the time. Ask how long it is if you do not know;
  assume 30 minutes.

Send it the day before, so people can try the stops and arrive with opinions. During the meeting, write what
people say under its stop number. Afterward, turn each into a bug, a decision or a backlog item. If the
project has a Sprint page
([`SPRINT-COLLABORATION-SPEC.md`](../../docs/SPRINT-COLLABORATION-SPEC.md)), take the goal, the unfinished
cards and the builders from it, and link to it.

## 4. Build the page

Write `tour.json` in `.tours/<date>-<reader>/`, with the pictures beside it, and build the page with
[`page.mjs`](./page.mjs) (the format is in the comment at its top):

    node <path>/page.mjs .tours/<date>-<reader>/tour.json --pdf <the project>

It makes one HTML file with everything inside it, and a PDF of the same page. The reader opens the file, works
down the steps, and ticks each one, which folds it away. They can type notes beside a step; **Copy my notes**
puts those in a reply. Ticks and notes stay in their own browser, and nothing is sent anywhere. The PDF has the
links and pictures but no notes. Use the app's own main color for `accent`.

Keep `.tours/` out of git. Look at the page and the PDF once, then open the page in the browser.

Write as the user, to one person: plain and short, with no commit numbers and no developer words. Never put a
password in it; say which account to use. End with **one question** the user wants answered, because "let me
know what you think" gets little back.

**The user sends it.** Give them a cover note of two or three sentences in whatever form they usually get
emails: what is new, how long it takes, and to download the file and open it in a browser. Name both files.
Some mail systems block or warn about HTML attachments, and many phones show only a preview of one, so attach
the PDF too.

## 5. Record it

Add to `.tours/log.json`: reader, date, first and last commit, the live address, and the stop titles. The
next tour for that reader starts at the last commit. If the user says this one was never sent, remove its
entry so nothing is skipped.

In the chat, give the period, the number of stops and minutes, anything you left off and why, and the file's
full path.

## When the reader replies

Match their numbers to the stops. Treat a problem as a bug report, and an opinion as a decision for the user.
If they got stuck on a step, look at the screen before blaming the instructions: a tour that is hard to follow
often means the app is.
