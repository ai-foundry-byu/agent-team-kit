# Builder-Consultant Harness

**How a professor and a student team build real software together with Claude Code.** The professor builds a first version in a day or two.
Students join it with one pasted line, then build, review and release from there. Each step has a skill: a command you
type in Claude Code that knows how that step is done here.

![The skills as a loop. The first time: discuss, prototype, handoff, join the team, build. Every time after: discuss, build, send, review, release, tour, and back to discuss.](./docs/skills-loop.svg)

## Where do you start?

| You are | Start with |
|---|---|
| **A student joining an app** | The one line your professor sends you. It sets up your computer, downloads the app and starts [`/onboard`](./student-build/skills/onboard/SKILL.md). [What to expect](./student-build/README.md) |
| **A professor or lead starting an app** | [`/prototype`](./skills/prototype/SKILL.md), then [`/handoff`](./skills/handoff/SKILL.md) when it is ready for a team. [The method](./docs/CALL-TO-PROTOTYPE.md) |
| **A developer with an app already** | [New app or existing app](./docs/NEW-OR-EXISTING.md), then [how to install the harness](./docs/ADOPT.md) |

## How it works

### The first time

1. **Discuss.** `/listen` follows the first call and keeps the notes. Everyone on the call agrees to it first.
2. **Prototype.** The professor runs `/prototype`. It learns the client's field, then builds one job from start to finish on synthetic
   data. It keeps a list of the standard features, such as sign-in and the feedback button, so none is forgotten.
3. **Hand off.** `/handoff` adds the student pack, writes the handoff page and the first tasks, and has a fresh agent start from a clean
   copy to prove that a newcomer can.
4. **Join the team.** Each student accepts two invitations, to the Claude Team and to the GitHub repository, and pastes one line. `/onboard`
   checks that they have signed the client's terms, sets up the computer, explains the app, and takes one tiny change all the way through
   a teammate's review.

### Every time after

1. **Discuss** what to do next, with `/listen` on a call or `/listen solo` while you walk the app alone.
2. **Build.** For something new: `/mockup` to agree on the look, `/spec` to agree on what done means, `/build-spec` to build it. For something
   broken: `/fix-bug`, which shows you the fix before building it.
3. **Send.** `/open-pr` runs the checks, shows what changed as Today next to After, and asks the one person who reviews it.
4. **Review.** `/review-pr` helps that person use the change and try to break it. They decide. It never approves for them.
5. **Release.** `/release` puts the merged work live, with release notes, and confirms the right version is running.
6. **Tour.** Once a week, whoever released last runs `/tour`: a short video and a list of things to try. What people say goes
   into the next discussion.

## What is required, and what is there to help

| | What it means | What is in it |
|---|---|---|
| **Required** | Every Foundry team does this, on every project | The ten rules below, and the five required skills |
| **The usual way** | How we work unless there is a reason not to. Say the reason when you skip a step | The rest of the loop above |
| **Resources** | Take what helps, when it helps | Every other skill, the build specs, the guides and the memory pack |

### The ten rules

1. **Sign first.** Nobody sees a client's material before signing that client's terms.
2. **Client work happens in `foundry`,** on the Foundry's Claude account, never on a personal one.
3. **Synthetic data by default.** Real data comes onto a computer only when the work needs it and the professor has agreed. It never goes in the
   repository, a demo, a screenshot or an automated test, and it is deleted when the work is done.
4. **No password or key** in the code, the chat, a screenshot or a commit.
5. **Nobody on the team commits to `main`.** Each piece of work has its own branch and goes out with `/open-pr`.
6. **One person who did not write a change approves it.** The professor's own changes are the exception.
7. **A failing check gets fixed,** never skipped or loosened.
8. **The live database changes only in a release,** or when the professor asks for it.
9. **New promises, dates, prices and scope go to the professor** before anyone says yes. Everyone on a call agrees before `/listen` follows it.
10. **Every standard feature has an answer before a handoff:** done, not yet, or not needed, with the reason. [The list](./prototype/FOUNDATION.md)

Checks enforce some of these, such as the approval on GitHub and the block on pushing to `main`. The rest depend on people.
Using this outside the Foundry? Keep the rules that fit you.

## Who approves a change

One person, never two, and never the author. Use the first row that fits. The professor sets the trust switch for each project.

| Change | Trust switch off | Trust switch on |
|---|---|---|
| **The professor's own** | Nobody | Nobody |
| **Risky:** sign-in, permissions, the database, stored records, payments, deleting, a new package, the project's own rules | The professor | The teammate |
| **Anything else** | The teammate | The teammate |
| **A release.** Everything in it was approved when it merged | Nobody. The professor does it | Nobody. Anyone on the team does it |

## All 24 skills

**Required**

| Skill | What it does | Who |
|---|---|---|
| [`/handoff`](./skills/handoff/SKILL.md) | Gets an app ready so a team can start without asking the person who built it | Professor |
| [`/onboard`](./student-build/skills/onboard/SKILL.md) | Takes a student from two invitations to a first merged change, once for each computer | Each student |
| [`/open-pr`](./student-build/skills/open-pr/SKILL.md) | Checks finished work, shows what changed, and sends it to its reviewer. Also answers their comments | Everyone |
| [`/review-pr`](./student-build/skills/review-pr/SKILL.md) | Helps you judge a teammate's change by using it, and drafts your comments | Everyone |
| [`/release`](./skills/release/SKILL.md) | Puts merged work live, with release notes, and confirms the right version is running | Professor, or the team with the trust switch on |

**The usual way**

| Skill | What it does | Who |
|---|---|---|
| [`/listen`](./skills/listen/SKILL.md) | Follows a call, or you alone walking the app, and turns what is said into notes, research and first fixes | Everyone |
| [`/prototype`](./skills/prototype/SKILL.md) | Builds the first working version in a day or two, with the standard features tracked | Professor |
| [`/mockup`](./skills/mockup/SKILL.md) | Shows how a change will look, on a copy of the real screen, before any code is written | Everyone |
| [`/spec`](./skills/spec/SKILL.md) | Writes down what was decided and what done means, then stops for approval | Everyone |
| [`/build-spec`](./skills/build-spec/SKILL.md) | Builds an approved spec one item at a time, and proves each requirement is met | Everyone |
| [`/fix-bug`](./skills/fix-bug/SKILL.md) | Proves a reported bug is real, shows you the fix, then builds and tests it | Everyone |
| [`/tour`](./skills/tour/SKILL.md) | Takes one person through what is new: a short video, then things to try | Everyone |

**These run inside the others,** so you rarely type them

| Skill | What it does | Who |
|---|---|---|
| [`/learn-field`](./skills/learn-field/SKILL.md) | Learns the client's line of work from start to finish before anything is built for it | Professor |
| [`/database`](./skills/database/SKILL.md) | Changes tables, permissions and stored records. The live database changes only in a release, except for a fix the owner makes by hand | Everyone |
| [`/regression-check`](./skills/regression-check/SKILL.md) | Finds what else a change could have broken, and adds tests that would catch it | Everyone |
| [`/changes`](./skills/changes/SKILL.md) | Shows what changed as Today next to After, for people who do not read code | Everyone |
| [`/receipts`](./skills/receipts/SKILL.md) | Keeps proof of what was read, tested and decided, so anyone can check it later | Everyone |

**Resources**

| Skill | What it does | Who |
|---|---|---|
| [`/user-test`](./skills/user-test/SKILL.md) | Sends agents to do real people's jobs in the app, fixes what is clearly broken, and reports the rest | Everyone |
| [`/share-memory`](./skills/share-memory/SKILL.md) | Moves a lesson from your own Claude memory into the project, so the team's agents know it too | Everyone |
| [`/stage`](./skills/stage/SKILL.md) | Puts a build on a private copy of the live app, where customers cannot see it | Professor |
| [`/promote`](./skills/promote/SKILL.md) | Releases exactly the build that was tried on staging | Professor |
| [`/merge-worktree`](./skills/merge-worktree/SKILL.md) | Brings one agent's separate copy of the work back into the main one | Professor |
| [`/remove-flag`](./skills/remove-flag/SKILL.md) | Removes a feature's on/off switch from the code once everyone has the feature | Professor |
| [`/userflow-map`](./skills/userflow-map/SKILL.md) | Keeps a map of every screen and how people move between them | Professor |

[The skills reference](./docs/SKILLS.md) says what each one leaves for the next.

## Where everything goes

| What | Where | Who can open it |
|---|---|---|
| **Findings, decisions and requirements** | The project's repository, in `field/` | The project's team |
| **Transcripts, recordings and the client's files** | The project's shared library | The same people as the repository |
| **Agreements, people and staffing** | The Foundry app | Each person sees their own, and the professor sees all of it |
| **Prices, letters and private notes** | The professor's own storage | The professor |
| **How we build** | This harness | Everyone. It is public, so it never names a client or a student |

The shared library is being tried on one client first. [The details](./docs/WHERE-THINGS-GO.md)

## What is not finished

- `/listen` follows a call live only on a Mac. On Windows it works from the transcript afterward.
- The Foundry's Reviews page is being tried on a practice project. Every other project reviews changes on GitHub.

## Resources for developers

| You want to | Read |
|---|---|
| Install the harness in an app you have | [`ADOPT.md`](./docs/ADOPT.md) |
| See what a student team receives | [The student pack](./student-build/README.md) |
| See how a first version is built | [The prototype pack](./prototype/README.md) |
| Run several agents at once, or find any file here | [Running many agents, setup, and the full reference](./docs/PARALLEL-AGENTS.md) |
| Know what the automatic checks stop | [`HOOKS.md`](./docs/HOOKS.md) |
| Add one feature to your own app | A build spec, written for a coding agent to follow: [sign-in](./docs/SIGN-IN-SPEC.md), [feedback button](./docs/FEEDBACK-LOOP-SPEC.md), [demo mode](./docs/DEMO-MODE-SPEC.md), [View as](./docs/IMPERSONATION-SPEC.md), [sidebar](./docs/SIDEBAR-SPEC.md), [release flags](./docs/RELEASE-FLAGS-SPEC.md), [staging](./docs/STAGING-TWIN-SPEC.md), [sprint planning](./docs/SPRINT-COLLABORATION-SPEC.md) |
| Know why it is built this way | [`DESIGN-NOTES.md`](./docs/DESIGN-NOTES.md) |
