---
name: onboard
description: Get a student ready to build on this app. Checks that they have signed the client's terms, works out their computer and coding tool, fixes what is missing, checks that they can open the repository and the shared files, teaches them what they inherited, and takes them through one small practice change to an open pull request. Use the first time someone opens the project, on a new computer, or when the user says "/onboard", "$onboard", "set me up", "help me get started", "I just joined", or "is my setup right".
---

# onboard, from a fresh clone to a first change

**Before this:** the mentor ran `handoff` and sent two invitations.
**After this:** the first task in `HANDOFF.md`, with `mockup` or `spec`, or `fix-bug` for something broken.

The student may be new to git, to this app, or to both. Do the work, explain each step in a sentence, and
ask only what you cannot find out. Never ask them to paste a password or key into the chat.

**Do everything you can yourself.** Stop only for what needs their hands: a sign-in, a laptop password, an installer window, or the
keys from their mentor. Each time, say exactly what to click, wait, and then check that it worked. Never say a step is done because they said so.

**It can be stopped at any point.** Every step below checks first and skips what is already done, so start from the top each time.
If they have finished before on this computer, do steps 1 to 4 and stop.

## 1. Have they signed?

Ask first: "Have you signed your Foundry letter?" If not, that comes before anything else, and their mentor has it. Then read only the
"Confidentiality" line of `HANDOFF.md`. If it says there is nothing else to sign, go on. If there is a form to sign, such as the client's terms or BYU's
assignment form for a Foundry product, the same rule holds. If the client has terms to sign, have the student open their own signed copy, where
that line says it is. If they have no signed copy, or the line is blank, **stop there**: do step 2 up to installing the packages, and give them one line to send the
mentor. Until it is signed, do not open `field/`, the client's files or the notes from a call, and do not explain the client's work.

## 2. Get the computer ready

They should be here because they typed `foundry`. Run `node scripts/foundry.mjs check`. If it does not say `ok`, stop: have them close
this and paste the line their mentor sent, which signs them in to the Foundry's Claude account. **Client work never happens on a personal
one.** The rule in one line: everything in `~/foundry` uses the Foundry account, and nothing else does.

Then, in order:

1. **`node scripts/doctor.mjs`.** `FIX` lines come first: the app cannot run without them. `note` lines are for some skills. Show one short list
   of what is missing and what each is for, ask once, and install it all. Docker Desktop has its own installer: open its page, tell them which
   file, and wait until `docker info` answers. On Windows it may ask to restart. Say that typing `foundry` afterward comes back here.
2. **Keys.** The team shares one set. If the doctor says some are missing, tell them: "Ask your mentor or a teammate for the keys. They run
   `node scripts/keys.mjs share` and AirDrop you the file, or hand it over on a USB stick. Put it in Downloads." Run
   `node scripts/keys.mjs take --wait`, which picks it up when it arrives. Never by chat, Slack, email or GitHub. While waiting, go on to
   "Teach them what they inherited". If nobody can send them today, go on with whatever runs without them, and say what does not.
3. **Install the packages,** with the command in `checks.json`. If npm lists vulnerabilities, leave them: `npm audit fix` changes the versions for everyone, and that is
   the mentor's call.
4. **Start the app** with `npm run dev` in the background, unless `HANDOFF.md` gives another command. If it has a database, that starts the local one, fills it and writes its settings.
   The first time takes a few minutes. Say so.
5. **See it work.** Open it with `node scripts/foundry.mjs chrome <address>`, sign in as the demo person in `HANDOFF.md` if it has a sign-in, and finish the main job once.
6. **`node scripts/foundry.mjs done --url <address>`.** It checks the computer again and that the app answers. Only its `ok` means ready. Until then,
   typing `foundry` brings them back here.

**In the Foundry Chrome profile,** have them name it "Foundry", pick a color unlike their own, and sign in to GitHub there.

**When something fails twice,** stop trying variations. Say what failed, in one line they can send their mentor, and do the next thing that does not need it.

## 3. Can they reach everything?

Tell them where things go, in five lines, from [`WHERE-THINGS-GO.md`](../../../docs/WHERE-THINGS-GO.md). Then check the two places they need:

1. **The repository:** `gh repo view --json viewerPermission`. It should say `WRITE`.
2. **The shared library,** if `HANDOFF.md` links to one: open the link in the Foundry Chrome profile, where they sign in with their BYU account, and look for the
   client's files. If it says they need access, give them one line for the mentor. If there is no link, this project does not have one yet.

**Reviews.** Run `node <the open-pr skill's folder>/review.mjs where`. If it says `page`, there is no key to set up:

1. Open that address. They sign in to the Foundry app, and should see **Reviews**. If not, they are not on the project's team yet: give them one line for the mentor.
2. Run `gh api user --jq .login`. Ask the student to send that username to the mentor, who adds it on the Reviews page under **GitHub accounts**. That is how the
   page knows a change is theirs. If the mentor already did it when inviting them, skip this.

If it says `github`, there is nothing to set up.

## 4. Check the tool

Work out which tool you are running in. Ask if you cannot tell.

| Tool | How to start a skill | Check this |
|---|---|---|
| **Claude Code, terminal** | `/open-pr` | It was opened by typing `foundry` |
| **Claude Code, VS Code, desktop app or cloud** | | Not for client work: they use whichever account is signed in there. Edit files in any editor, and run Claude in its terminal with `foundry` |
| **Codex, terminal, editor or app** | `$open-pr`, or `/skills` | For client work, only on an account the mentor gave them. The project is trusted, and the hook is approved once: type `/hooks` and read it first. Until then the guard does not run. Codex also asks before it writes to git or starts the app's server: approve those. If it cannot ask, it fails with "operation not permitted" |
| **Anything else** | "Follow `.agents/skills/open-pr/SKILL.md`" | It reads `AGENTS.md`. The guard does not run, but the checks before a push and on GitHub still do |

**Prove the guard works:** make a branch-safe test by running `git push --dry-run origin HEAD:main`. It should
be refused with a message about pull requests, before git runs it. If it is not, say so and find out why.

## 5. Teach them what they inherited

Read `HANDOFF.md`, `FOUNDATION.md`, `field/FIELD.md` if there is one, and the main folders. Then tell them, in about ten
plain lines: who uses this app, what those people need to finish, what is real and what is simulated, the
hard part, and what is theirs now.

**On a Mac with Claude Code, set up `listen` now,** not five minutes before their first client call: run its `check`,
then have them do the click-through below with `/listen solo` on, saying what they like and what confuses them.
Their remarks make good first tasks. Anywhere else, show them how to save a transcript from the team's
meeting tool. If setup takes more than ten minutes, make it a task and go on.

With the app running, have **them** click through "See it in ten minutes". Then ask three questions, one at a
time, and explain what they miss:

1. Who is this for, and what were they doing before it existed?
2. Where does the information on the main screen come from?
3. Which part would you be most careful about changing, and why?

## 6. One small change, all the way through

Use a practice change from `HANDOFF.md`. If none is left, pick something real and tiny with them: a label, a spacing problem, a missing message. Something you can see
on the screen. Then go through the whole route once:

1. `git switch -c <short-name>`.
2. Find the file together. Show how you found it.
3. Take a picture of the screen as it is now. Then change it, and look at it in the app.
4. Commit, then use the `open-pr` skill. It shows them what they changed. Go through it with them:
   Today next to After, the number on the picture and the line in the code it stands for. This is how every change
   on this team is reviewed.
5. On a Reviews page, they click **Send for review**. Their teammate reviews it, and they review the teammate's.

They are started when that change is merged. Where every merge goes live ("How a release goes live" in `HANDOFF.md`), they are started when it is
approved, and the mentor decides when it merges. Tell them what comes next: the first task under "Yours
now" in `HANDOFF.md`, beginning with the `spec` skill if it is more than a small fix.

## Updating the pack

The kit improves. To bring in the latest, on a branch:

```
git clone --depth 1 https://github.com/ai-foundry-byu/builder-consultant-harness <a temporary folder>
node <that folder>/student-build/install.mjs .
```

It replaces only files nobody here has edited, and lists the ones it kept. Send the result with `open-pr` like any other
change. It touches the project's own rules, so it counts as risky.
