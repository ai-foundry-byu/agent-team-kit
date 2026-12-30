# Skills reference

The kit bundles twenty-two skills (under `skills/`) as worked examples: `build-spec`, `changes`, `database`, `initial-build`, `fix-bug`, `handoff`, `learn-field`, `listen`, `merge-worktree`, `mockup`, `promote`, `release`, `receipts`, `regression-check`, `remove-flag`, `share-memory`, `spec`, `stage`, `tour`, `user-test`, `userflow-map` and `ux-critique`. Most come from the real project they were built in, so their *specifics* are project-bound (table names, file paths, the deploy host) while the *patterns* generalize; `merge-worktree` is kit-native (worktree-mode integration), and `spec`, `build-spec`, `mockup` and `share-memory` have been generalized to drop in as-is, taking project commands from your CLAUDE.md. They are here to show the kinds of skill an AI-native team should write for itself. Treat the project-specific paths inside them as placeholders to adapt.

## What a skill is, and why it matters for a team

A skill is a `SKILL.md` file with YAML frontmatter (a `name` and a `description`) and a body of instructions. Claude Code reads the description to decide when the skill is relevant, and when a user's phrasing matches ("fix bug 1234", "ship it", "did I break anything"), it loads the body and follows the procedure.

In other words, a skill is **an executable playbook.** For a single developer that is a convenience. For an AI-native *team* it is something more important: it is how you encode "the way we do things here" so that it executes **consistently across every person and every agent.** Three reasons that matters:

- **Institutional knowledge stops living in one person's head.** The safe way to cut a release, the discipline for catching regressions, the steps to triage a bug, written as skills, they are shared and version-controlled, not tribal.
- **The right way becomes the default way.** A skill bakes in the guardrails (verify before you fix, never chain commit-and-push, run the tests) so an agent doesn't have to be reminded each time and a teammate's agents behave the same as yours.
- **They are shared like any other tracked file.** Because the kit's `.gitignore` tracks `.claude/skills/`, a skill one of you writes is on the other's machine at the next pull, auto-discovered, no setup.

Below, each example, what it does, why the pattern is valuable, and what is project-specific you would swap.

---

## The skills in order

Each one leaves something the next one reads. That is how they know about each other. The first time runs across
the top. After that, the work goes around the loop.

![The skills as a loop: discuss, build, open PR, review, release, tour, and back to discuss. The first time only, discuss leads to prototype, handoff and join the team.](skills-loop.svg)

**P** is the professor, mentor or owner. **L** is the team lead (Senior PM). **S** is a student or developer (PM, or
FDE, a forward deployed engineer, on client work). Bold means they usually run it; plain means they can. **L** and
**S** get the same skills, because the lead builds too.

The first column is the usual order. **6,N** is sixth the first time, then again any time. **N** has no fixed place.

| Order | Skill | Who | When | Leaves | Read by |
|---|---|---|---|---|---|
| 1,N | `listen` on a call, `listen solo` alone | **P L S** | Before the first build, and any time you discuss or improve the app. Everyone on a call agrees first | Notes and findings | `initial-build`, `mockup`, `spec`, `build-spec`, `fix-bug` |
| 2, 3 | `initial-build`, which runs `learn-field` | **P** | The first two days | `field/FIELD.md`, `FOUNDATION.md` | `mockup`, `user-test`, `handoff` |
| 4 | `handoff` | **P** | Ready for a team | `HANDOFF.md` | `onboard` |
| 5 | `onboard` | **L S** | Once per computer | Their first merged change | |
| 6,N | `mockup`, which also makes clickable prototypes | P **L S** | A new feature or screen | The approved mockup | `spec` |
| 7,N | `spec` | P **L S** | The look is agreed | The approved spec | `build-spec`, `changes` |
| 8,N | `build-spec` | P **L S** | The spec is approved | A finished feature | `open-pr` |
| N | or `fix-bug`, which shows you the fix before coding it | P **L S** | Someone reported a problem | A finished fix | `open-pr` |
| 9 to 11,N | `open-pr`, which runs `regression-check` and `changes` | P **L S** | It is ready for a teammate | An open pull request, and the "What changed" page | the reviewer, `release`, `tour` |
| 12,N | `review-pr` | P **L S** | A teammate asks. Nobody approves their own. Risky parts also need P | A merged change | `release` |
| 13,N | `release` | P **L S** | Merged work is ready. A teammate approves the release too | Release notes, a version | `tour` |
| N | or `stage`, then `promote` | **P** | It changes the live database, or needs a private trial first | Release notes, a version | `tour` |
| 14,N | `tour` | P **L S** | Once a week, for everything that went live. Whoever released last makes it | What each person has been shown | the next `tour` |
| N | The feedback button | Anyone using the app | Someone hits a problem | A bug report | `fix-bug` |

While building: `database`, for anything that touches a table, a permission or stored records.

At any point: `changes`, to see what changed so far, and `receipts`, `user-test`, `ux-critique`, `share-memory`, `userflow-map`, `merge-worktree`, `remove-flag`. In a project without pull
requests, run `changes` where the table says `open-pr`.

---

## `release`, wrap a dangerous, irreversible action in a guarded procedure

**What it does.** Turns "ship it" into road A of the [release pipeline](./RELEASE-PIPELINE.md): release HEAD of `main` straight to production. It lands your own outstanding work, syncs, applies production migrations, figures out what has shipped since the last release, writes customer-facing release notes, bumps the version, commits just those files, tags `v<version>`, and pushes `main` and the tag together with `--atomic` (the final tag is what deploys production; a plain push to `main` runs CI only). Then it watches the deploy, smokes the deployed commit, and reports what skipped staging. It encodes hard-won guardrails: stage only release files, never sweep in unrelated work, and never chain commit-tag-push in one command (because a blocked commit would still let the tag and push fire, deploying the wrong commit). Use it for small, safe work; riskier work goes through `stage` and `promote`.

**Why the pattern matters.** Some actions are high-stakes and irreversible: a production deploy, a release, a data migration. Those are exactly the actions you do *not* want an agent improvising. A skill turns the risky action into a checklist with the failure modes pre-empted. The general lesson: **for any action that is expensive to get wrong, write the skill that makes the safe path the only path.**

**Project-specific to swap.** `src/lib/content/releases.ts` as the notes file, the version files, the check and migrate commands, the status endpoints, the CI workflow name and the smoke script.

---

## `regression-check`, encode your "did I break something else" discipline

**What it does.** Before finalizing a change to shared code, it runs a structured pass: map the blast radius (find every caller of what you changed, up to the user-facing features), judge whether each affected feature's behavior changed and whether that was intended, lock the intended behavior with a *behavior* test (not an implementation test), and run the test nets. It ends with an honest summary of blast radius, findings, and coverage added.

**Why the pattern matters.** The single most common regression is changing a shared function and only verifying the feature you were working on, while a different feature that funnels through the same code silently breaks. This skill is the disciplined pass that catches it. The general lesson: **encode your team's definition-of-done and verification rituals as skills**, so the careful pass happens by default instead of being the thing everyone skips under time pressure. This one generalizes almost unchanged to any codebase.

**Project-specific to swap.** The example paths (`src/lib/domains`, the rubric-save anecdote) and the test commands.

---

## `changes`, show a change to someone who does not read code

**What it does.** Works out which of five diffs a piece of work needs (Screen, Flow, Schema, Data, Code), and makes one page with Today next to After and every change numbered. It runs when the work is done, and checks that what was built is what was approved. It records the files it describes, so `open-pr`, `release` and `tour` can tell whether the page is still true.

**Why the pattern matters.** When agents write the code, the reviewer's job is to judge the effect. A code diff hides a permission change and says nothing about records in the live database. A Data diff gets its own approval, because undoing the code does not undo it.

**Project-specific to swap.** The file patterns at the top of `changes.mjs`, and how a screen is captured.

---

## `database`, make the safe way the fast way

**What it does.** Gives each app its own local database that anyone can break and rebuild with one command. Every change is a
file in git, checked by a script for the mistakes that lose data or show it to the wrong person, and tried on a database built
from nothing. The live database changes only in a release. `database.json` holds the project's own commands, so it is not tied to Supabase.

**Why the pattern matters.** People get careful, and slow, when every experiment might touch something real. Putting all of the caution at
one door, the release, lets everyone move fast behind it.

**Project-specific to swap.** `database.json`. The script's checks read SQL files.

---

## `fix-bug`, load real external context and enforce a verify-first process

**What it does.** It takes a report from anywhere: a pasted message, a picture, a GitHub issue, call notes, or the app's own inbox (`inbox.md`, on the owner's computer only). Critically, it enforces a discipline: **verify the bug is real before touching code.** It separates what the user *observed* from their *theory* of the cause, makes you reproduce the behavior and read the actual code path, and classifies the result, only a reproduced real bug leads to a fix; "works as designed" gets closed with a kind note. Before any code, it builds a **change preview**, a diff of the fix in one of three lanes (a **screen diff** mockup, a **flow diff** page, or a **data diff** page), Today next to After the fix with numbered hunks, and waits for approval; after the fix, it checks what was built against that preview hunk by hunk. The person who reported it is told when the fix is live.

**Why the pattern matters.** Two patterns in one. First, **skills can load external context** (here, the report, its picture and the steps before it) so the agent starts a task fully informed instead of guessing. Second, and more broadly, it encodes **process discipline that resists a default failure mode**, the urge to implement the user's guessed cause without confirming the bug exists. The general lesson: when a task has a tempting wrong shortcut, the skill is where you put the "stop and verify first" gate. Third, the change preview moves the approval from the code diff to a diff of what a person sees, what happens, or what is stored, which is what a non-coder can actually judge, and the same preview becomes the acceptance test.

**Project-specific to swap.** The `bug_reports` table shape, the feedback storage bucket, and the close-the-loop git hook.

---

## `userflow-map`, maintain a living, shared team artifact

**What it does.** Maintains a data-driven map of the app's screens and transitions (a state machine). The JSON is the source of truth; the visual graph and tables are generated. It also runs a feedback loop: flag an issue on any screen or element by address, and it becomes a tracked punch-list item that you later resolve.

**Why the pattern matters.** A two-person team needs a *shared mental model* of the product, and mental models drift when they live only in two separate heads. This skill keeps that model in a version-controlled, regenerable artifact both people's agents read and update. The general lesson: **skills can curate the shared knowledge artifacts a team relies on** (an architecture map, a glossary, a flow doc), keeping them current as a byproduct of work instead of a doc that rots.

**Project-specific to swap.** Essentially all of it (the `docs/userflow/` layout and schema); keep the *idea* of a tracked, generated, single-source-of-truth artifact with a feedback loop.

---

## `ux-critique`, judge whether a flow makes sense, not only whether it works

**What it does.** Drives the app in a real browser through one key flow, against the [disposable environment](./DISPOSABLE-ENVIRONMENT.md) and never prod. At each step it reads the code behind the route, writes down what should happen, takes one action, observes the result, and records a finding only where reality differs from the prediction. Each finding is filed on the screen where it was found, through the same [feedback pipeline](./FEEDBACK-LOOP-SPEC.md) as real user reports (tagged `source: ux-critic`), so it lands in the same inbox and hands off to `fix-bug`. A run ends with one self-contained annotated HTML report of its findings.

**Why the pattern matters.** Crawlers and tests answer "did it break". They cannot answer "is the next step obvious" or "is this what a user expected". A written prediction next to an observation turns that judgment into a concrete, triageable report instead of an opinion. The skill also keeps a `taste.md` file of the owner's verdicts on past findings (real or intended), which is what stops later runs from repeating known noise. The output is a list to triage, never a pass/fail gate, because model judgment varies run to run.

**Project-specific to swap.** The disposable-environment launch and sign-in, the dev-only feedback-submit hook (`window.__uxCritic.submit`), the report script and its path, and `taste.md`.

---

## `initial-build` and `handoff`, a first version a team can take over

**What they do.** `initial-build` runs the method from a first call to a prototype, and brings in the standard features (sign-in, synthetic data, release notes, feedback, demo mode) when each is cheapest to add. It tracks them in `FOUNDATION.md`. `handoff` gives every unanswered feature an answer, puts in the [student build pack](../student-build/README.md), writes the handoff page, and has a newcomer try to start from a fresh copy.

**Why the pattern matters.** Everyone means to add the feedback loop and never decides not to. A page where each feature is done, not yet with a task, or not needed with a reason makes leaving something out a decision.

**Project-specific to swap.** The rows of `FOUNDATION.md`, and `student-build/pack.json`. The student pack has three more skills, `onboard`, `open-pr` and `review-pr`, which `install.sh` does not install.

---

## `receipts`, show where it came from

**What it does.** Keeps a permanent, numbered folder of proof at the top of the project: snapshots of pages and reviews, moments and transcripts from demo videos, data files with how they were gathered, any other file, test results and decisions. Claims cite the number. A check finds missing files, changed files, and claims that cite something nobody could open. One page lists them all.

**Why the pattern matters.** Agents write with the same confidence whether they read a page or guessed. Asking for the receipt separates the two, and the next person does not have to repeat the research.

**Project-specific to swap.** Where the folder lives when the repository is public or the client's terms are strict.

---

## `learn-field`, know the work before building for it

**What it does.** Reads what the project already has, then follows one real case from start to finish: as the thing that moves, as each person it reaches, and as the data. It fills a map of seven areas (work, people, money, rules, information, alternatives, failure), sends agents only where the map is thin, and checks the result by giving a fresh agent nothing but the file and asking it a new employee's questions. It studies the products that already do this, from their demos, help pages, reviews and prices, and writes a brief with pictures. It names the hard part, saves `field/FIELD.md`, and teaches the user the short version.

**Why the pattern matters.** Agents build confidently in fields they have only guessed at, and context learned in one conversation is lost to the next. A checked file that every agent reads fixes both. The user still learns enough to notice a bad answer.

**Project-specific to swap.** Where private notes are kept, the confidentiality rules, and any area a field needs beyond the seven. The method it belongs to is in [`CALL-TO-PROTOTYPE.md`](./CALL-TO-PROTOTYPE.md).

---

## `tour`, have someone experience what shipped

**What it does.** Finds what went live since a particular reader's last tour (the last 24 hours the first time) and turns it into a flat list of 3 to 8 stops: what is new in one sentence, a command to try that links to the screen, and a small picture that opens when clicked. The agent walks every stop on the live app first. It makes one HTML file, with a PDF beside it, to attach to an email, and saves a permanent copy to the app's admin-only Tours tab, beside the release notes ([`SIDEBAR-SPEC.md`](./SIDEBAR-SPEC.md)). `/tour for the sprint demo` makes the same list the agenda for the meeting.

**Why the pattern matters.** Teams using agents ship faster than their managers and clients can follow, and release notes are written for everyone and read by few. Trying a change produces better feedback than reading about it. Walking the tour first also catches broken links and wrong permissions before the reader does.

**Project-specific to swap.** How to find the live commit, the demo account for each role, the `tour:save` command, and who counts as an admin.

---

## `user-test`, send agents to use the app as specific people

**What it does.** On its first run in a project, reads the project to work out who its users are, questions its own list, and saves the answer to `personas/USERS.md`. Then it proposes three to five people who differ in what they know and what they fear, waits for approval, then sends one agent as each. Every persona gets a real job to finish, its own browser and its own copy of the data, and is told not to read the code. The main session reproduces the findings, fixes the clear problems without asking, and sends the same person back plus one new one. It ends with a report page built as a table. Each decision is a row with a suggestion, its size, and buttons to approve or decline, and opens to a drawer with screenshots and a note. **Copy all** puts every answer on the clipboard to paste into Claude Code, which builds what was approved. A second tab lists what was fixed, with before and after pictures.

**Why the pattern matters.** A persona has usually been a description on a slide that the team tries to keep in mind. An agent can act on that description: open the app, attempt the job, and report where it stopped. The descriptions then become something you rerun at every release. Personas do not replace real users: they find what is broken or unclear, not whether anyone wants the product.

**Project-specific to swap.** The filled-in `BRIEF.md` (address, sign-in, browser command, known gaps, confidentiality) and the persona cards in the project's `personas/` folder.

---

## `merge-worktree`, encode a guarded multi-step operation

**What it does.** From the cockpit (on `main`, clean tree), it integrates a finished worktree worker's branch: verify you are on main with a clean tree, merge, surface conflicts instead of guessing, prune the worktree, and stop short of pushing.

**Why the pattern matters.** Some operations have a strict safe sequence and a tempting unsafe shortcut. A skill encodes the guards (clean-tree check, never blind-resolve a conflict, never push) so the operation is reliable every time. It also illustrates the launchers-vs-operations rule: starting a session is a shell command, but an operation you run mid-session with judgment is a skill.

**Kit-native** (not from the origin project); it pairs with worktree mode, see [`WORKTREE-MODE.md`](./WORKTREE-MODE.md).

---

## `spec` and `build-spec`, put a human gate between exploring and building

**What they do.** `spec` turns an exploration (a conversation, a mockup) into `.specs/<slug>/spec.md` plus a punch list, and stops for approval. `build-spec` works that punch list item by item, committing each, and is done only when every acceptance criterion is closed by its verifier. Each criterion is tagged `walk` (checked in a browser: by default a hand-driven check sheet of clickable URLs), `unit` (a test) or `structure` (an architecture guard or grep).

**Why the pattern matters.** The decisions that make a feature good are made while exploring and die at compaction. Writing them down, with the rejected options and why, stops the build from re-litigating them. The tags give the spec teeth: a markdown assertion has none, but "closed by this test" or "Expect: X is NOT in the list" does. And the approval gate puts the cheapest iteration (editing a spec) before the expensive one (rewriting a diff). The general lesson: **for anything bigger than a one-line fix, make the agent show you the plan in a form you can edit, and define done as evidence, not as a diff that looks right.**

**The Access and release section.** The template requires one: first, every way the feature differs by person or organisation, each with its lever (role, entitlement, preference, flag) and exactly where it lives; then how the feature reaches people (release flag, permanent kill switch, rehearse on staging, or no flag), the seam, whose flags apply, the off path and the rollout, decided before code exists because the answer shapes the code. A release flag brings three standard criteria (a user without it does not see it; off behaves as before; every server action checks it), and `build-spec` builds with the flag forced on and reports the result as "shipped dark" with its release step, so nobody mistakes a dark feature for a live one. See [`RELEASE-FLAGS-SPEC.md`](./RELEASE-FLAGS-SPEC.md).

**Project-specific to swap.** Nothing in the skills; fill the template's "Constraints in this repo" from your CLAUDE.md, and name your typecheck and test commands there. Walk mode needs a walk harness ([`WALKS-AND-SWEEPS-SPEC.md`](./WALKS-AND-SWEEPS-SPEC.md)); without one, the check sheet covers it.

---

## `mockup`, make design iteration fast and faithful

**What it does.** Produces a throwaway, high-fidelity HTML mockup in `.mockups/` and hands back a clickable link. Its best path edits a frozen snapshot of the real page (see [`MOCKUP-SHELLS-SPEC.md`](./MOCKUP-SHELLS-SPEC.md)), so only the idea is new and the surrounding chrome is exactly the app. Without the freezer, it writes a standalone page in the app's own tokens and vocabulary.

**Why the pattern matters.** A user can judge a picture far faster than a paragraph, and a mockup that looks subtly unlike the app gets judged on the wrong things. The skill also carries the hard-won editing rules (never splice frozen HTML by line range, never loop a replace-first, look at the render before handing it over) because the worst mockup failures are invisible in the diff.

**Project-specific to swap.** Your surface list and recipes, once you build the freezer.

---

## `share-memory`, turn one person's lessons into the team's

**What it does.** Promotes a personal Claude Code memory into the project's tracked `.claude/team-memory/` folder, which the `team-memory` SessionStart hook loads into every teammate's session. It picks (or surveys and proposes), scrubs credentials, customer data and names, generalizes the memory while keeping its concrete reason, moves it, deletes the personal copy so the two cannot drift, and commits.

**Why the pattern matters.** Memory is the one piece of a Claude Code setup that stays on one machine, so in a team of two each person's agents keep re-learning what the other's already know. Promoting deliberately, one scrubbed memory at a time, shares the lesson without leaking the personal folder's names, accounts and production details.

**Project-specific to swap.** Nothing.

---

## `listen`, on a call or on your own

**What it does.** Follows a live meeting through a local transcript and screen pictures, and makes the session a cockpit: agents research and build in the background, and the person on the call gets short answers they can say aloud and one ready decision at a time. It reads the kind of call first (existing product, exploration, client work, anything else), because the right help differs: a bug call wants a cause and a fix, and an exploration wants research and good questions, not a build.

**Solo mode.** `/listen solo` follows one person walking their own app and thinking aloud. Each remark is tied to the picture that was on screen, sorted (works, broken, confusing, idea, question), and clear fixes are built on a separate copy so the app does not change under them. Questions wait for a pause. It ends with findings by screen and a second walk of what changed.

**Why the pattern matters.** Feedback decays quickly: by the time notes become tickets, the detail and the person who gave it are gone. Working it live means the answer, the mockup or the fix can be checked with that person before the call ends. The general lesson: **separate what a conversation can approve from what needs a deliberate act.** Talk is a fine trigger for work that is easy to throw away and a bad one for anything that is not, so the line is drawn by how reversible the work is, not by how sure anyone sounded.

**Project-specific to swap.** Nothing in the skill. It needs a Mac with Yogurt or Wispr Flow, or another transcriber that can write the format at the top of `call.py`. Install it in `~/.claude/skills/`, since calls are not tied to one repo.

---

## `stage` and `promote`, two roads to production with one honest rule

**What they do.** `stage` puts a release candidate on the staging twin: commit your own work, sync, apply pending migrations to the STAGING database through a wrapper that refuses the prod project, run the parity checker and stop on drift, tag `v<next>-rcN`, push `main` and the tag atomically, then watch the deploy from a backgrounded shell loop and smoke-test the deployed commit. `promote` ships to production exactly the commit staging is serving: it reads that SHA from the twin's status endpoint, refuses if it is not on `main`, if prod is not its ancestor, if CI was not green on it, or if a destructive migration is in range, then builds the release in a temporary worktree and merges it back so the tag stays an ancestor of `main`.

**Why the pattern matters.** A ship skill that tags HEAD quietly carries every commit made after the rehearsal into production. Splitting "put it where people can try it" from "send what they tried" makes the rehearsal mean something, and keeps the fast road (ship straight from `main`) for the small, safe work it suits. The general lesson: **when a step exists to verify something, the next step must consume exactly what was verified.** See [`RELEASE-PIPELINE.md`](./RELEASE-PIPELINE.md) and [`STAGING-TWIN-SPEC.md`](./STAGING-TWIN-SPEC.md).

**Project-specific to swap.** The staging and prod URLs, the status endpoint's commit field, your staging-only migrate wrapper, your parity checker, the CI job names, and the version-bump files.

---

## `remove-flag`, make finishing a release part of the release

**What it does.** Takes a release flag out of the code once its feature is on for everyone: checks the flags report says ready, asks whether the feature needs a permanent kill switch (then it becomes an operational env flag instead), deletes the registry entry so the compiler names every call site, keeps the "on" branch and deletes the "off" branch at each, leaves the table row until the change has deployed, closes the cleanup task, and commits once.

**Why the pattern matters.** Flags are cheap to add and expensive to forget; a codebase with dozens of half-removed flags has two code paths everywhere and nobody knows which one runs. A cap test, a cleanup task filed when a flag reaches everyone, and a one-command removal turn "we should clean that up" into a routine. See [`RELEASE-FLAGS-SPEC.md`](./RELEASE-FLAGS-SPEC.md).

**Project-specific to swap.** The registry path, the server gate helpers' names, and the bug-queue close path.

---

## Writing your own

A skill is just `skills/<name>/SKILL.md` with frontmatter:

```markdown
---
name: my-skill
description: One or two sentences on WHAT it does and WHEN to use it, including the trigger phrases a user would say. Claude reads this to decide relevance, so be concrete about the triggers.
---

# my-skill, one-line purpose

The procedure, written as you'd brief a careful colleague: the steps, the
guardrails, the failure handling, and what "done" looks like.
```

The description is load-bearing: it is the only thing Claude sees when deciding whether the skill applies, so name the trigger phrases explicitly. Put skills under your project's `.claude/skills/` (the kit's `.gitignore` tracks that directory, so they travel to the team automatically). For an AI-native team, treat your skills as a growing, shared library of "how we do things here", every time you find yourself explaining the same careful procedure to an agent twice, that is a skill waiting to be written.
