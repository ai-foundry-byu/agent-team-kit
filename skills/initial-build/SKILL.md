---
name: initial-build
description: Build the first version of an app in a day or two, with the standard features included, so a team can take it over. Works out whether the app is new or existing, runs learn-field, builds one complete path, puts it live, tests the hard part, and brings in sign-in, synthetic data, release notes, the feedback loop, demo mode and View as when each is cheapest to add. Tracks all of it in FOUNDATION.md. Use when the user says "/initial-build", "start a new app", "spin up the first version", "first version", "set up this app the right way", "what's due next", or "what have we not built yet".
---

# initial-build, a first version a team can build on

**Before this:** a first call, followed with `listen`.
**After this:** `handoff`, when a team takes it over.

You run the method in `docs/CALL-TO-PROTOTYPE.md` and make sure the standard features are not forgotten. The
user decides what matters and what is good enough. You keep the order, do the work, and say what is due.

**The kit** is the folder two levels above this skill's real location (follow the link if the skill is
linked). If `initial-build/FOUNDATION.md` is not there, clone
`https://github.com/ai-foundry-byu/builder-consultant-harness` to a temporary folder and use that.

| Typed | What to do |
|---|---|
| `/initial-build` | Start, or carry on from wherever `FOUNDATION.md` says |
| `/initial-build bike shop repairs` | Start a new one, for this |
| `/initial-build status` | The count, what is due next, and what you would skip. Build nothing |
| `/initial-build skip staging, no real users until March` | Record "not needed" or "not yet", with the reason |

## What to give it

**One sentence is enough to start:** who it is for and what they need to finish. Everything else makes the first
version closer to right. Look for these in the project folder before asking, and ask for what is missing **once,
in one message**. Then start with what there is.

| Give it | Why | If there is none |
|---|---|---|
| **The call transcript,** or `/listen` notes | The client's own words, requests and exceptions. The most useful thing on this list | Your notes, or tell it what you remember. It counts as your account, not the client's |
| **What they use today:** a form, a spreadsheet, screenshots, the old app | The real fields and odd cases | It becomes a question for the client |
| **What was promised:** the proposal, letter or emails, and any date | What the first version must have | It proposes the first path and you decide |
| **What may not leave this computer:** an agreement, or real records in the files | Decides which tools, searches and repositories are allowed | It treats the client as confidential: it searches for the field, never for them |
| **Their logo, colors, website** | Makes it look like theirs | It uses something plain |
| **Your own opinion:** the hard part, an app you like | Saves a round | It proposes, and you react |

Put files in the project's `client/` folder and list it in `.gitignore`. At the handoff they move to [their own place](../../docs/WHERE-THINGS-GO.md). The parts the project relies on go into
`field/` in plain words, and into receipts. Real records are for understanding the shape only: never load them
into the app.

## Every session

If the project has a `FOUNDATION.md`, run `node <kit>/initial-build/check.mjs .` first. Tell the user in two or
three lines where things stand and what you suggest next. Then go on; do not wait for a yes.

**Keep the page true.** Mark a feature done only after you have used it on the running app, and write where or
how. An agent's report that it was built is not proof.

**Keep receipts.** From the first day, the project has a `receipts/` folder: the call, the research, the test of the
hard part, and each decision the user makes, saved with the `receipts` skill. When the user or a client asks
"how do you know?", the answer is a number they can open.

## 1. New or existing?

Answer the questions in `docs/NEW-OR-EXISTING.md` from what you can see: the folder, the history, the live
address. Tell the user which it is and what that changes. Ask only if you cannot tell whether real people or
real data are involved, because that decides what is safe.

- **New:** create the project and its repository (private unless they say otherwise), and go to step 2.
- **New, replacing something:** the same. The old system is a source for step 2.
- **Existing:** do "Existing app: the first day" on that page before changing anything. Then fill in
  `FOUNDATION.md` as an inspection: what is there already, in some form? Theirs counts as done if it does the
  job. Do not replace it to match a spec.

Copy `initial-build/FOUNDATION.md` into the project and fill in the first two lines. For a new app, install the
kit (`install.sh`), then fit it to this stack: the commands in `checks.json`, the port and start command in
`dev-port.mjs`, and the database patterns in `bash-guard.mjs`. Do not edit `.githooks/pre-push`; it reads
`checks.json`. For an existing app, add the kit in the layers that page lists.

## 2. Learn the work

Run `/learn-field`. Take these from `field/FIELD.md`, because the standard features need them:

| From the field | Becomes |
|---|---|
| The people in the ride | The kinds of user, and who sees whom |
| The words of the field | The words on the screen |
| The ordinary case and the hard case | The first path, and the synthetic data |
| The hard part | What step 5 tests |
| Expected, loved, hated and missing features, in `field/COMPETITORS.md` | What the first path must have, what to do better, and what to leave out |

If the brief is thin, propose the fewest kinds of user the job needs and mark them as a guess, with a question
for the client.

Propose the kinds of user, the first path, the hard part, and how this will be better than what people can
buy today, in one short message. If they could simply buy it, say that first. **This is the one place to
stop and wait for the user.** A wrong answer here costs the whole first day. If nobody is
there to answer and they told you to go on, write the choice in `FOUNDATION.md` as a guess and go on.

## 3. One complete path, on a sound base

Build one job from start to finish, even if it passes between two people, in the client's words. While building it, and not after,
put in what touches every record: owners on every record and every query, roles checked on the server, sign-in built from
`docs/SIGN-IN-SPEC.md`, who changed what, one switch for anything sent outside, and synthetic data from a script. Add the sidebar, version
number and release notes as the frame around it, and one automatic test of the path.

**The database.** Run `/database setup` before the first table, so every change from the first one is a file, tried locally.

**Synthetic data.** One command rebuilds it, with the same result each time. Give it enough to look like an
ordinary week, the hard case from the field, a second organization to prove nothing leaks, and names, phones
and addresses that cannot belong to anyone (`example.com`, 555-01xx). It must refuse to run against a database
it did not make.

**The change log, short version:** who, for whom, what, when, before and after, written by the database and
impossible to edit. The full rules are R35 in the impersonation spec.

**The frame, short version:** the main places, the account menu, the version number, and a menu that works on a
phone. Leave dragging, dots and the rest of the sidebar spec for later. If it is taking longer than the path, stop and finish the path.

## 4. Live the same day

Put it at a real address. Then build the feedback loop before adding features, so that every reaction from
now on is captured with the page it was about. Check it by sending one report and reading it back.

**If it may not go live yet,** run it on this computer, build the feedback loop there, and mark the address "not
yet" with what it is waiting for.

## 5. The hard part

**First agree what would count as working,** and what the simplest method would score, such as a person's rule
of thumb. Then build the smallest real version of the thing that makes the rest pointless if it fails, and show the user
where it is wrong. If it does not work, say so plainly and stop here with them. **Do not go on to step 6 to
have something to show.**

Results on synthetic data show how the method behaves, not how accurate it is: you made up the answers it is
being tested against. Say so beside every number, save the test as a receipt, and name the smallest test on real records.

## 6. The rest

Add the client's other main requests, and demo mode, View as and tours, from their specs. Give each to its own
agent when the work divides cleanly. Read the spec's "check that it is done" part yourself, and run it on the
app.

If time is short, prefer finishing the hard part over any of these. Mark them "not yet" with a task. They make
good early work for the team.

## 7. Check it, then hand it over

Run `/user-test`. Then `/handoff`.

## Rules

- **Synthetic data by default.** Real data only when the work needs it and the user agrees, and never in git, a demo or a test. Read the confidentiality terms before anything goes into a search, a shared
  repository or another tool.
- **Going live is the user's decision,** each time, once anyone outside the team can see it.
- **Say what is simulated,** on the screen and in the notes, as you build it.
- **Build from the spec,** not from memory. If a spec does not fit this app, say why in `FOUNDATION.md`, and
  tell the user if the spec should change.
