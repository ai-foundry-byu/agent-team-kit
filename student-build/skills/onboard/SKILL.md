---
name: onboard
description: Get a student ready to build on this app. Works out their computer and coding tool, fixes what is missing, teaches them what they inherited, and takes them through one small practice change to an open pull request. Use the first time someone opens the project, on a new computer, or when the user says "/onboard", "$onboard", "set me up", "help me get started", "I just joined", or "is my setup right".
---

# onboard, from a fresh clone to a first change

The student may be new to git, to this app, or to both. Do the work, explain each step in a sentence, and
ask only what you cannot find out. Never ask them to paste a password or key into the chat.

If they have done this before on this computer, do steps 1 and 2 and stop.

## 1. Check the computer

Run `node scripts/doctor.mjs`. If `node` is not found, help them install the current LTS from nodejs.org,
have them restart their tool, and run it again.

**`FIX` lines** come first: the app cannot be built without them. **`note` lines** are for some skills only. Show the student one
list of what is missing and what each thing is for, and ask once before installing. Then install what you can, one at a time.

Leave these to the student, because they involve signing in, a password or a secret: Docker Desktop's installer, `gh auth
login`, and getting the keys.

**Keys:** the team shares one set. A teammate or the mentor runs `node scripts/keys.mjs share` and AirDrops the file, or hands it over
on a USB stick for Windows. Then run `node scripts/keys.mjs take` here: it puts the keys in `.env.local` and deletes the file. Never by
chat, Slack, email or GitHub. If the app has a
database, the `database` skill then makes a local one and writes `.env.localdb.local`. Run the doctor again until it says Ready.

**After pulling new work,** run it again if the app stops working: a teammate may have added a key.

## 2. Check the tool

Work out which tool you are running in. Ask if you cannot tell.

| Tool | How to start a skill | Check this |
|---|---|---|
| **Claude Code, terminal** | `/open-pr` | Started from the project's top folder |
| **Claude Code, VS Code** | `/open-pr` in the panel | The project folder itself is open, not its parent |
| **Claude Code, desktop app** | `/open-pr` in the Code tab | A local session with this folder chosen |
| **Claude Code, in the cloud** | `/open-pr` | It works on a copy at GitHub, so their `.env` is not there. Fine for code and tests, not for running the app with real services |
| **Codex, terminal, editor or app** | `$open-pr`, or `/skills` | The project is trusted, and the hook is approved once: type `/hooks` and read it first. Until then the guard does not run. Codex also asks before it writes to git or starts the app's server: approve those. If it cannot ask, it fails with "operation not permitted" |
| **Anything else** | "Follow `.agents/skills/open-pr/SKILL.md`" | It reads `AGENTS.md`. The guard does not run, but the checks before a push and on GitHub still do |

**Prove the guard works:** make a branch-safe test by running `git push --dry-run origin HEAD:main`. It should
be refused with a message about pull requests, before git runs it. If it is not, say so and find out why.

## 3. Teach them what they inherited

Read `HANDOFF.md`, `FOUNDATION.md`, `field/FIELD.md` and the main folders. Then tell them, in about ten
plain lines: who uses this app, what those people need to finish, what is real and what is simulated, the
hard part, and what is theirs now.

**On a Mac with Claude Code, set up `listen` now,** not five minutes before their first client call: run its `check`,
then have them do the click-through below with `/listen solo` on, saying what they like and what confuses them.
Their remarks make good first tasks. Anywhere else, show them how to save a transcript from the team's
meeting tool. If setup takes more than ten minutes, make it a task and go on.

Start the app and have **them** click through "See it in ten minutes". Then ask three questions, one at a
time, and explain what they miss:

1. Who is this for, and what were they doing before it existed?
2. Where does the information on the main screen come from?
3. Which part would you be most careful about changing, and why?

## 4. One small change, all the way through

Use a practice change from `HANDOFF.md`. If none is left, pick something real and tiny with them: a label, a spacing problem, a missing message. Something you can see
on the screen. Then go through the whole route once:

1. `git switch -c <short-name>`.
2. Find the file together. Show how you found it.
3. Change it and look at it in the app.
4. Commit, then use the `open-pr` skill. It opens the pull request and makes their first "What changed" page. Go through it with them:
   Today next to After, the number on the picture and the line in the code it stands for. This is how every change
   on this team is reviewed.
5. Their teammate reviews it, and they review the teammate's.

They are started when that pull request is merged. Tell them what comes next: the first task under "Yours
now" in `HANDOFF.md`, beginning with the `spec` skill if it is more than a small fix.

## Updating the pack

The kit improves. To bring in the latest, on a branch:

```
git clone --depth 1 https://github.com/ai-foundry-byu/agent-team-kit <a temporary folder>
node <that folder>/student-build/install.mjs .
```

It replaces only files nobody here has edited, and lists the ones it kept. Submit the result like any other
change.
