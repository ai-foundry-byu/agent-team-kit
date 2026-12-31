---
name: database
description: Set up and change a project's database quickly and safely. Gives each app its own local database that anyone can break and rebuild, makes every change a file in git, tests who can see what, and keeps production for releases. Supabase by default, and any other database through one settings file. Use when the user says "/database", "set up the database", "add a table", "add a column", "change the schema", "write a migration", "reset the database", "make synthetic data", "who can see this table", "which database am I on", or before any other skill changes a table, a permission or stored records.
---

# database, break it locally, protect it live

**Before this:** `spec` or `build-spec` needs a table, a permission or a stored record.
**After this:** back to that skill. `changes` draws the Schema or Data diff, and `open-pr` sends it for review.

Two databases, two sets of rules. The **local** one is on this computer, holds synthetic data, and can be wiped
at any moment without asking. The **live** one holds what people entered, and changes only in a release.

| Typed | What to do |
|---|---|
| `/database` | Say where things stand: which database the app points at, what is new since `main`, what is missing below |
| `/database setup` | Set up the local database, synthetic data and tests |
| `/database add a due date to invoices` | Make that change, all the way through |
| `/database reset` | Rebuild the local one |
| `/database fix live: the comment on order 12 is wrong` | Correct live records now. Owner only. See below |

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

Run `node $DB where`. It prints the address behind each setting, and never a password. **If one says REMOTE and no
local one replaces it, stop and say so.** An app on `localhost` can still be using the live database.

## How local and live relate

Both follow one list of change files, kept in git. The list run in order builds the structure from nothing. A change runs on
the local database while it is being built, and on the live one at a release. **The structure ends up the same in both. The records
never do:** local has synthetic data, live has real data, and nothing copies between them.

**One `.env.local` holds everything.** The app's own names (`DATABASE_URL`) are the hosted database, for whoever has them. The same
names with `LOCAL_` in front (`LOCAL_DATABASE_URL`) are this computer's. Nothing in the code is renamed.

## Setup

1. **Docker.** Docker Desktop on Windows; Docker Desktop, OrbStack or Colima on a Mac.
2. **`npx supabase init`** if there is no `supabase/config.toml`. An older app can have the folder and not that file. If another app already uses the ports, give this one its own numbers
   and `project_id` in `supabase/config.toml`. For another database, write its own start command in step 4.
3. **`.env.example`**, at the top of the project, lists the database names the app reads, with no values. The starter has the usual ones: take the `#` off.
4. **`node $DB init`** writes `database.json`. Read each command. It leaves out the parts of Supabase the app does not seem to use,
   because all of it wants about 7 GB of memory. If something is missing later, take its name out of `start`. For a database it does
   not know, fill in the same commands for that tool. **An app in a folder of its own** (`app/`, `web/`) is found there, and `folder` says where.
   Leave its files where they are.
5. **Make local the default** in `package.json`, keeping the app's own start command (`next dev` here):

   ```json
   "dev": "node .claude/skills/database/db.mjs run next dev",
   "dev:live": "next dev"
   ```

   `run` does everything a teammate would otherwise have to remember. It starts the database if it is off, writes the `LOCAL_` lines into
   `.env.local`, and adds any change that arrived with new code. If the change files differ from what the database was built from, it builds
   it again. Then it runs the command with the local settings in place, and stops if any address is not on this computer. Start tests, seeds
   and one-off scripts through it too. If the project already picks its database another way, keep that way, as long as local is the default.
6. **Synthetic data** in `supabase/seed.sql`. An ordinary week, the odd cases, and **two organizations**, so a leak between them can be
   seen. The same result every time.
7. **`node $DB rebuild`** makes the database from nothing and runs its tests. When that works, the setup is done.
8. **Checks.** Add `node .claude/skills/database/db.mjs check` to `run` in `checks.json`, and the same with `rebuild` to
   `ci`, so GitHub rebuilds the database on every pull request. Leave off `rebuild` if the app has no local database.

**An app that already has a live database and no change files:** its owner runs `npx supabase db pull` once, which
writes the first file from what is there. Rebuild locally from that before changing anything.

**An older app whose change files do not rebuild.** Common, and it shows at step 7. Fix it before a team joins:

| What you see | Usual cause | What to do |
|---|---|---|
| A column or table "does not exist", or "already exists" | The first file was copied from the live database after later changes had run | Add what is missing to that first file, with `if not exists`, and list the file under `"repaired": ["<path>"]` in `database.json`. It has already run on the live database and will not run there again. Every edit must be one the live database already has |
| "Permission denied for table", on many tables | The live project gives the app's roles every new table, and the local one does not | Look at the live grants, or ask the owner to. If they are that broad, put the same `alter default privileges ... grant` lines in `supabase/roles.sql`, which runs only locally |

A repair must leave the local structure the same as the live one. The owner confirms it with `node $DB live`.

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

1. Runs `node $DB live`. It compares the live structure with the change files the live database has run. If someone changed it by
   hand, it names the difference and stops. Write that difference as a change file first.
2. Runs `preview` from `database.json`, and compares the list with what was reviewed. A file nobody expected is a stop.
3. Checks that there is a backup from today. Supabase's paid plans make one daily; on a free one, export it first
   (`npx supabase db dump`, once for the tables and once with `--data-only`), to somewhere private.
4. Runs `apply`, **before** the new app goes live.
5. Opens the live app and uses what changed.

A change file that touches real records also needs its Data diff approved first, however small. The
[`changes`](../changes/SKILL.md) skill makes it.

**If it goes wrong,** put the old app back first: it still works if you only added. Then fix the database with a new
change file. Restoring a backup loses everything entered since, so that is last, and the owner's decision.

## Fix live data by hand

**For the owner,** who asked for it, on their own computer. A wrong comment, a stuck record, a duplicate. No pull request, no
release, no Data diff. It takes a minute:

1. **Look.** Use `DATABASE_URL` from `.env.local` to select the exact records, and show them: how many, and the values now.
2. **Save them** as they are, to `~/live-fixes/<app>/<date>-<name>.json`, outside the project. That file is the undo.
3. **Say it in one line:** "Change 3 comments in orders, from X to Y." If the owner already said exactly that, and the count
   matches, do it. Ask only if the count is a surprise, or it deletes something.
4. **Change it in one transaction** that checks the count, and rolls back if it is different:
   `begin; update ... where id in (...); -- 3 rows?  commit;`. Always name the records by id.
5. **Look again,** in the app as well, and say what changed and where the undo file is.

**The same fix twice?** The app has a bug or is missing a button. Offer `fix-bug`.
**The tables themselves** still change only through a change file, or the local copy stops matching.

## Rules

- **Live by request only.** Use the hosted database when the owner asked for something live, and say so before running it.
  Do not leave an agent connected to the live database through an MCP server. If the owner needs answers from it,
  use a read-only connection, limited to that one project.
- **Never copy live records into the local database,** a test or a prompt for someone else. (An undo file is fine.) Make synthetic ones with the same shape. To reproduce a bug, copy the
  shape of the record, not the person.
- **Stop only your own app's database.** `supabase stop --all --no-backup` and `docker volume prune` erase the local
  databases of every other project here.
- **Say what you ran and where.** "Rebuilt the local database" and "changed the live one" must never be confused.

## What `check` cannot see

It reads SQL files by their words. It does not know whether a rule is right, how large a table is, or what a function does
inside. The tests and a person decide that.
