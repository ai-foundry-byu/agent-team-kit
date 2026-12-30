# Schema diff

The shape of the database, and who can read or change what is in it. It is in the code, as a migration file,
and it can be tested on a copy.

| | Today | After |
|---|---|---|
| **<Table, in plain words>** (`table_name`) | what it holds | `+` `~` `−` what is different |

Then, in plain words:

1. **Who can see or change it,** for each kind of user, before and after. A new table with no rule is a problem,
   even if nothing uses it yet. Read the rule itself, not its name.
2. **What happens to records that are already there.** A new required column needs a value for old rows. If the
   migration fills it in, or removes a column that holds something, that is also a **Data diff**.
3. **Can the old version of the app run on the new tables,** for the minutes when both exist? If not, say the
   order.
4. **How to go back.**

Run the migration on a disposable copy before showing this, and say that you did. Link the file. Say if its number clashes
with one on the main branch.
