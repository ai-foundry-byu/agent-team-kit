---
name: database
description: Set up and change a project's database quickly and safely. Gives each app its own local database that anyone can break and rebuild, makes every change a file in git, tests who can see what, and keeps production for releases. Supabase by default, and any other database through one settings file. Use when the user says "/database", "set up the database", "add a table", "add a column", "change the schema", "write a migration", "reset the database", "make synthetic data", "who can see this table", "which database am I on", or before any other skill changes a table, a permission or stored records.
---

# database, break it locally, protect it live

Two databases, two sets of rules. The **local** one is on this computer, holds synthetic data, and can be wiped
at any moment without asking. The **live** one holds what people entered, and changes only in a release.

| Typed | What to do |
|---|---|
| `/database` | Say where things stand: which database the app points at, what is new since `main`, what is missing below |
| `/database setup` | Set up the local database, synthetic data and tests |
| `/database add a due date to invoices` | Make that change, all the way through |
| `/database reset` | Rebuild the local one |

`DB=<this skill's folder>/db.mjs`, run with `node`.

## The parts

| Part | Where | Why |
|---|---|---|
| **Local database** | Docker, one per app | Every change is tried here first |
| **Change files** | `supabase/migrations/`, in git | The only way tables change, so every copy of the database matches |
| **Synthetic data** | `supabase/seed.sql`, or a script | One command gives a realistic app again |
| **Permission tests** | `supabase/tests/` | Proves one customer cannot see another's records |
| **`database.json`** | Top of the project | This project's own commands, so nobody guesses |
| **Live database** | Hosted | Changed only by the `release` or `promote` skill |

**Staging** is worth adding when the app has real users. Until then it is one more thing to keep in step.

## Before anything else

Run `node $DB where`. It prints the address behind each setting, and never a password. **If one says REMOTE, stop and
say so.** An app on `localhost` can still be using the live database.

## Setup

1. **Docker.** Docker Desktop on Windows; Docker Desktop, OrbStack or Colima on a Mac. All of Supabase wants about 7 GB
   of memory, so stop the apps you are not using (`npx supabase stop` in each one keeps its data).
2. **Start it.** `npx supabase init` if there is no `supabase/` folder, then `npx supabase start`. If another app already
   uses the ports, give this one its own numbers and `project_id` in `supabase/config.toml`.
3. **Point the app at it.** Put the local address and keys that `start` prints in `.env.local`. Names only go in
   `.env.example`. No key to the live database belongs on a computer where people build.
4. **`node $DB init`** writes `database.json`. Read each command. For a database it does not know, fill in the same
   commands for that tool.
5. **Synthetic data.** An ordinary week, the odd cases, and **two organizations**, so a leak between them can be seen.
   The same result every time.
6. **`node $DB rebuild`** makes the database from nothing and runs its tests. When that works, the setup is done.
7. **Checks.** Add `node .claude/skills/database/db.mjs check` to `run` in `checks.json`, and the same with `rebuild` to
   `ci`, so GitHub rebuilds the database on every pull request. Leave off `rebuild` if the app has no local database.

**An app that already has a live database and no change files:** its owner runs `npx supabase db pull` once, which
writes the first file from what is there. Rebuild locally from that before changing anything.

## Make a change

**Go fast here. Nothing on this computer needs approval.**

1. **Try it.** Change the local database any way that is quick, until the app works.
2. **Write it down.** Make the file (`new` in `database.json`), and put the final change in it. `npx supabase db diff` can
   write it from what you tried; read it, because it misses changes to records.
3. **Say who can see it.** A new table gets its rules in the same file: who can read, add, change and remove. On
   Supabase that is row level security, and a table without it may be open to anyone with the app's public key. A new
   table can also need a grant (`grant select on orders to authenticated;`): the grant says who may use the table at all,
   and the rules say which records. "Permission denied for table" means the grant is missing. Limit
   records by owner or organization in the database itself, not only in the app's code.
4. **Test the rule,** both ways: the right person can, and a person from the other organization cannot.
5. **Update the synthetic data** so the new part has something in it, and the generated types if the app uses them.
6. **`node $DB rebuild`**, then **`node $DB check`**. Fix each `STOP`. Read each `LOOK`, decide, and carry it into the
   Schema or Data diff.
7. **Use the app.** Then submit it like any other work. The file goes in the same pull request as the code that needs it.

**Never edit a change file that is merged.** It has already run somewhere and will not run again. Add another.
Before it is merged, change it as often as you like, and rebuild.

**Two people changed the database?** Bring in `main` and rebuild. If two files share a number, renumber the newer one.

## Changes that reach the live database

The rules get strict here, because undoing the code does not bring a record back.

**Add first, remove later.** For a few minutes the old app runs on the new tables. So a rename or a removal takes two
releases:

1. Add the new column, write to both, and copy the old values over.
2. In a later release, when nothing uses the old one, remove it.

Adding a table, or a column that may be empty, is safe in one release. That covers most changes.

**The person releasing** (never a student, unless `HANDOFF.md` says so):

1. Runs `preview` from `database.json`, and compares the list with what was reviewed. A file nobody expected is a stop.
2. Checks that there is a backup from today. Supabase's paid plans make one daily; on a free one, export it first
   (`npx supabase db dump`, once for the tables and once with `--data-only`), to somewhere private.
3. Runs `apply`, **before** the new app goes live.
4. Opens the live app and uses what changed.

A change to real records also needs its Data diff approved first, however small. The
[`changes`](../changes/SKILL.md) skill makes it.

**If it goes wrong,** put the old app back first: it still works if you only added. Then fix the database with a new
change file. Restoring a backup loses everything entered since, so that is last, and the owner's decision.

## Rules

- **Do not connect an agent to the live database** through an MCP server or a key. If the owner needs answers from it,
  use a read-only connection, limited to that one project.
- **Never copy live records to this computer.** Make synthetic ones with the same shape. To reproduce a bug, copy the
  shape of the record, not the person.
- **Stop only your own app's database.** `supabase stop --all --no-backup` and `docker volume prune` erase the local
  databases of every other project here.
- **Say what you ran and where.** "Rebuilt the local database" and "changed the live one" must never be confused.

## What `check` cannot see

It reads SQL files by their words. It does not know whether a rule is right, how large a table is, or what a function does
inside. The tests and a person decide that.

**What comes next:** [`changes`](../changes/SKILL.md) draws the Schema or Data diff, and `/open-pr` sends it for review.
