# Builder-Consultant Harness

**How AI Foundry teams build real software together with Claude Code.** One person builds a first version in a day or two. The rest of
the team joins it with one pasted line, then everyone builds, reviews and releases from there. Each step has a skill: a command you
type in Claude Code that knows how that step is done here.

![The skills as a loop. The first time: discuss, initial build, handoff, join the team, build. Every time after: discuss, build, send, review, release, tour, and back to discuss.](./docs/skills-loop.svg)

## Where do you start?

| You are | Start with |
|---|---|
| **A student joining an app** | The one line your professor sends you. It sets up your computer, downloads the app and starts [`/onboard`](./student-build/skills/onboard/SKILL.md). [What to expect](./student-build/README.md) |
| **Anyone starting an app** | [`/initial-build`](./skills/initial-build/SKILL.md), then [`/handoff`](./skills/handoff/SKILL.md) when it is ready for a team. [The method](./docs/CALL-TO-PROTOTYPE.md) |
| **A professor or lead with an app already**, handing it to a team | [`/handoff`](./skills/handoff/SKILL.md) |
| **A developer with an app already**, staying on it | [New app or existing app](./docs/NEW-OR-EXISTING.md), then [how to install the harness](./docs/ADOPT.md) |

## How it works

### The first time

1. **Discuss.** `/listen` follows the first call and keeps the notes. Everyone on the call agrees to it first.
2. **Initial build.** Whoever starts the app runs `/initial-build`. It learns the client's field, then builds one job from start to finish on synthetic
   data. It keeps a list of the standard features, such as sign-in and the feedback button, so none is forgotten.
3. **Hand off.** `/handoff` adds the student pack, writes the handoff page and the first tasks, and has a fresh agent start from a clean
   copy to prove that a newcomer can.
4. **Join the team.** Each student accepts two invitations, to the Claude Team and to the GitHub repository, and pastes one line. `/onboard`
   checks that they have signed, sets up the computer, explains the app, and takes one tiny change all the way through
   a teammate's review.

### Every time after

1. **Discuss** what to do next, with `/listen` on a call or `/listen solo` while you walk the app alone.
2. **Build.** For something new: `/mockup` or a clickable `/prototype` to agree on the look, `/spec` to agree on what done means, `/build-spec` to build it. For something
   broken: `/fix-bug`, which shows you the fix before building it.
3. **Send.** `/open-pr` runs the checks, shows what changed as Today next to After, and asks the one person who reviews it.
4. **Review.** `/review-pr` helps that person use the change and try to break it. They decide. It never approves for them.
5. **Release.** `/release` puts the merged work live, with release notes, and confirms the right version is running.
6. **Tour.** Once a week, whoever released last runs `/tour`: a short video and a list of things to try. What people say goes
   into the next discussion.

## What we ask of every team

Every Foundry team builds in this harness. These seven things are part of every project, because clients trust us with their work and
teammates build on yours. The rest is there when you need it.

1. **Sign your Foundry letter first.** Once it's signed, you can see the client's material and get to work.
2. **Do client work in `foundry`.** It opens Claude Code on the Foundry's account, so your personal one stays separate.
3. **Start with synthetic data.** Sometimes the work needs real data. Check with your professor, take only what you need, and keep it out of the
   repository, demos and screenshots.
4. **Keep passwords and keys private.** They stay out of the code, the chat and screenshots. Teammates hand them over in person.
5. **Send your work with `/open-pr`, and let a teammate look at it.** A second person catches what you can't see in your own work. If a check
   fails, fix the cause.
6. **Leave the live database to a release.** The one on your computer is yours to experiment with, break and rebuild.
7. **Bring new promises, dates and prices to your professor** before you say yes to a client.

The loop above is how we usually work: talk, mock it up, agree on what done means, build. Skip a step when it doesn't help. Everything else
is a resource to pick up when you need it.

## Who approves a change

One person, never two, and never the author. Use the first row that fits. The professor sets the trust switch for each project.

| Change | Trust switch off | Trust switch on |
|---|---|---|
| **The professor's own** | Nobody | Nobody |
| **Risky:** sign-in, permissions, the database, stored records, payments, deleting, a new package, the project's own rules | The professor | The teammate |
| **Anything else** | The teammate | The teammate |
| **A release.** Everything in it was approved when it merged | Nobody. The professor does it | Nobody. Anyone on the team does it |

## All 25 skills

**Every team uses these**

| Skill | What it does |
|---|---|
| [`/handoff`](./skills/handoff/SKILL.md) | Gets an app ready so a team can start without asking the person who built it |
| [`/onboard`](./student-build/skills/onboard/SKILL.md) | Takes a student from two invitations to a first merged change, once for each computer |
| [`/open-pr`](./student-build/skills/open-pr/SKILL.md) | Checks finished work, shows what changed, and sends it to its reviewer. Also answers their comments |
| [`/review-pr`](./student-build/skills/review-pr/SKILL.md) | Helps you judge a teammate's change by using it, and drafts your comments |
| [`/release`](./skills/release/SKILL.md) | Puts merged work live, with release notes, and confirms the right version is running |

**How we usually work**

| Skill | What it does |
|---|---|
| [`/listen`](./skills/listen/SKILL.md) | Follows a call, or you alone walking the app, and turns what is said into notes, research and first fixes |
| [`/initial-build`](./skills/initial-build/SKILL.md) | Builds the first working version in a day or two, with the standard features tracked |
| [`/mockup`](./skills/mockup/SKILL.md) | Shows how a change will look, on a copy of the real screen, before any code is written |
| [`/prototype`](./skills/prototype/SKILL.md) | Makes a clickable version of an idea, across several screens, to react to before building it |
| [`/spec`](./skills/spec/SKILL.md) | Writes down what was decided and what done means, then stops for approval |
| [`/build-spec`](./skills/build-spec/SKILL.md) | Builds an approved spec one item at a time, and proves each requirement is met |
| [`/fix-bug`](./skills/fix-bug/SKILL.md) | Proves a reported bug is real, shows you the fix, then builds and tests it |
| [`/tour`](./skills/tour/SKILL.md) | Takes one person through what is new: a short video, then things to try |

**These run inside the others,** so you rarely type them

| Skill | What it does |
|---|---|
| [`/learn-field`](./skills/learn-field/SKILL.md) | Learns the client's line of work from start to finish before anything is built for it |
| [`/database`](./skills/database/SKILL.md) | Changes tables, permissions and stored records. The live database changes only in a release, except for a fix the owner makes by hand |
| [`/regression-check`](./skills/regression-check/SKILL.md) | Finds what else a change could have broken, and adds tests that would catch it |
| [`/changes`](./skills/changes/SKILL.md) | Shows what changed as Today next to After, for people who do not read code |
| [`/receipts`](./skills/receipts/SKILL.md) | Keeps proof of what was read, tested and decided, so anyone can check it later |

**There when you need them**

| Skill | What it does |
|---|---|
| [`/user-test`](./skills/user-test/SKILL.md) | Sends agents to do real people's jobs in the app, fixes what is clearly broken, and reports the rest |
| [`/share-memory`](./skills/share-memory/SKILL.md) | Moves a lesson from your own Claude memory into the project, so the team's agents know it too |
| [`/stage`](./skills/stage/SKILL.md) | Puts a build on a private copy of the live app, where customers cannot see it |
| [`/promote`](./skills/promote/SKILL.md) | Releases exactly the build that was tried on staging |
| [`/merge-worktree`](./skills/merge-worktree/SKILL.md) | Brings one agent's separate copy of the work back into the main one |
| [`/remove-flag`](./skills/remove-flag/SKILL.md) | Removes a feature's on/off switch from the code once everyone has the feature |
| [`/userflow-map`](./skills/userflow-map/SKILL.md) | Keeps a map of every screen and how people move between them |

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

- `/listen` follows a call live on a Mac, and now on Windows with Yogurt. The Windows side passed test calls on machines in the cloud, but nobody has used it on a real call. [Make a test recording first](./skills/listen/SKILL.md#yogurt-on-windows).
- The Foundry's Reviews page is being tried on a practice project. Every other project reviews changes on GitHub.

## Resources for developers

| You want to | Read |
|---|---|
| Install the harness in an app you have | [`ADOPT.md`](./docs/ADOPT.md) |
| See what a student team receives | [The student pack](./student-build/README.md) |
| See how the initial build works | [The initial build pack](./initial-build/README.md) |
| Run several agents at once, or find any file here | [Running many agents, setup, and the full reference](./docs/PARALLEL-AGENTS.md) |
| Know what the automatic checks stop | [`HOOKS.md`](./docs/HOOKS.md) |
| Add one feature to your own app | A build spec, written for a coding agent to follow: [sign-in](./docs/SIGN-IN-SPEC.md), [feedback button](./docs/FEEDBACK-LOOP-SPEC.md), [demo mode](./docs/DEMO-MODE-SPEC.md), [View as](./docs/IMPERSONATION-SPEC.md), [sidebar](./docs/SIDEBAR-SPEC.md), [release flags](./docs/RELEASE-FLAGS-SPEC.md), [staging](./docs/STAGING-TWIN-SPEC.md), [sprint planning](./docs/SPRINT-COLLABORATION-SPEC.md) |
| Know why it is built this way | [`DESIGN-NOTES.md`](./docs/DESIGN-NOTES.md) |
