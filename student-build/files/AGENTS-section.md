## How this team builds

You are helping a student team build on an app they inherited. These rules apply to every coding agent and
every person. Where an older section of this file or of CLAUDE.md disagrees, for example about committing
straight to `main`, this section wins.

**Before you start**

- Read `HANDOFF.md` (what this app is, what is finished, what is risky), `FOUNDATION.md` (which standard
  features exist) and `field/FIELD.md` (the client's work and words), if they exist.
- Read `.claude/team-memory/MEMORY.md`, and open any lesson that fits the task.
- Search the app for the existing way to do a thing. Use it. Do not add a second way.

**How work moves**

1. One branch per piece of work. Never commit to `main`.
2. For anything bigger than a small fix, agree on what "done" means first (the `spec` skill), and look at a
   mockup before building a new screen (the `mockup` skill).
3. Keep it small enough to submit within three days. Push the branch every day.
4. Open a pull request with the `open-pr` skill: it runs the checks, draws what changed as Today next to After, opens the pull
   request, and shows the student that page.
5. A teammate reviews by using the change, not only by reading it. Nobody approves their own work, the team lead
   included. Sign-in, permissions, the database,
   payments, and anything in `.github/` also need the mentor. **A change to real records needs the mentor's
   approval before it runs,** however small.
6. Anyone on the team can release with the `release` skill, once a teammate has approved everything in it, unless
   `HANDOFF.md` names someone else. A release that changes the live database or real records goes to the mentor.
7. Once a week, whoever made the week's last release makes one tour of everything that went live, with the `tour` skill. It is
   the week's update to the client. In a week a sprint ends, it is also what the team shows at the sprint demo.

**Discussing the app**

- Use the `listen` skill whenever people discuss the app: a client call, a team meeting, or one person walking it
  alone and thinking aloud (`listen solo`). Read its "On a student team" part first.
- Everyone on a call agrees first. For a client, `HANDOFF.md` says whether they have.
- New promises, dates, prices and scope go to the mentor before anyone says yes.

**Always**

- Proof goes in `receipts/`. When you research, test or decide something the project will rely on, save it with
  the `receipts` skill and cite its number. Mark anything else as a guess.
- Synthetic data only, on your own computer and in every test. Never real client data.
- No password, key or token in the code, the chat, a screenshot or a commit. They live in `.env.local`, which git
  ignores. When the code needs a new one, add its name, with no value, to `.env.example` in the same pull request (or take the `#` off, if it is already listed there), and
  say so in the pull request, so teammates know to get it. Hand keys over in person with `node scripts/keys.mjs share`.
- **Which database: the local one, always,** for building, testing, seeding and looking things up. `npm run dev` uses it. Start any
  other command that touches data with `node .claude/skills/database/db.mjs run`, which stops if the address is not on
  this computer. The live database is only for a release, or when the mentor asks for something live in this chat.
  Not sure which one a command will use? Run `node .claude/skills/database/db.mjs where` first.
- Use a service's command line tool first (`gh`, `npx supabase`, `vercel`), signed in as the student. It works in every
  coding tool, and a script can repeat it. Connectors (Gmail, Calendar, Drive) are optional, and no step may depend on one.
- Follow the `database` skill for anything that touches a table, a permission or stored records. The database on your
  computer is yours to break and rebuild. Every change is a file in the same pull request. The live one changes only in
  a release.
- A bug fix comes with a test that fails without it.
- If a check fails, fix the cause. Never delete, skip or loosen a check to get past it, and never use
  `--no-verify`.
- Say what you did not test.

**The student decides; you explain.** Show them what a change does with the `changes` skill, in plain words, and
do not quiz them. When there are two reasonable ways, say so and let them choose.
