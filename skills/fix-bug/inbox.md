# A report in the app's own inbox

For the owner's computer only: it reads the live database with a key. Nobody on a student team needs this page. They
start from a pasted report, a link or a picture.

It assumes the [feedback loop](../../docs/FEEDBACK-LOOP-SPEC.md): a `bug_reports` table and a private `feedback` bucket for
screenshots. If the project has its own command for this, such as `bug:show <id>`, use that instead.

## Get it

1. The settings are in `.env.local`: `DATABASE_URL`, the Supabase address and `SUPABASE_SERVICE_ROLE_KEY`. Never print them.
2. The row. The id is the full one, or the 8 characters the inbox shows:

   ```bash
   psql "$DATABASE_URL" -At -c \
     "select row_to_json(b) from bug_reports b where id::text like '$ID%' limit 1;"
   ```

   No row? Stop and say so.
3. The picture, if `screenshot_path` is set:

   ```bash
   curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
     "$SUPABASE_URL/storage/v1/object/feedback/<screenshot_path>" \
     -o .bugs/<short-id>/screenshot.png
   ```

   If it is missing, go on without it.
4. In `.bugs/<short-id>/`, save `context.json` (the row's `context`, as it came) and `report.md`: their words, the page, the app version,
   failed requests, console errors, and the steps that led there.

This only reads. Change nothing in the live database from here.

## Close it

Where the project has the commit hook, the commit closes the report. Name the bug, and write one warm, plain sentence
for the person who reported it:

```
fix(orders): a failed save now says why (bug 84b05db6)

Bug-Note: Saving an order now tells you what went wrong instead of spinning.
```

- A fix needs the `Bug-Note:`. Without it the hook warns and leaves the report open.
- **Not a bug?** Use `Bug-Resolution:` with `noise`, `duplicate`, `wontfix` or `by_design`.
- **The notice waits for the release.** The person should hear "fixed" when they can use the fix. If the hook sends it at
  the commit, close the report by hand after the release instead, and leave the bug's id out of the commit's first line.
  The `release` skill sends what was held.
