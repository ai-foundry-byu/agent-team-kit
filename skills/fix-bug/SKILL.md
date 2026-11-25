---
name: fix-bug
description: Load an in-app bug report by id straight from the database and start fixing it. Use when the user says "fix bug <id>", "/fix-bug <id>", pastes a bug_reports id, or clicks "Open in Claude Code" in the /admin/bugs inbox (which copies `/fix-bug <id>` to the clipboard). Pulls the report row, reconstructs the session timeline, downloads the screenshot, and begins diagnosis with full native context already loaded.
---

# fix-bug, load a bug report and fix it

A teacher filed a bug through the in-app feedback widget. The report lives in the
`bug_reports` table (the source of truth) with a rich context bundle: route,
breadcrumbs, console + network rings, environment, and a screenshot in the
private `feedback` storage bucket. This skill pulls all of it locally so you can
fix the bug with the same context the teacher had.

## Input

A `bug_reports` id (full UUID or the short 8-char prefix shown in the inbox).
Call it `$ID`.

## Procedure

1. **Load env.** The connection string and Supabase keys are in
   `.env.local`: `DATABASE_URL`, `PUBLIC_SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`. Read them from there; do not hardcode.

2. **Fetch the row** with psql, as JSON. If given a short prefix, match on
   `id::text LIKE '<prefix>%'`:

   ```bash
   psql "$DATABASE_URL" -At -c \
     "select row_to_json(b) from bug_reports b where id::text like '$ID%' limit 1;"
   ```

   If no row, stop and say so.

3. **Materialize the bundle** under `.bugs/<short-id>/`:
   - `context.json`, the row's `context` field, pretty-printed (raw timeline,
     console, network, env).
   - `report.md`, a readable summary: the teacher's `expectation`, `route`,
     `app_version`, failed requests, console errors, and the breadcrumb trail.
     (The same shape `buildRepairMarkdown` produces in
     `src/lib/server/feedback/bug-reports.ts`, reuse that format.)

4. **Download the screenshot** if `screenshot_path` is set (service-role read of
   the private bucket):

   ```bash
   curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
     "$PUBLIC_SUPABASE_URL/storage/v1/object/feedback/<screenshot_path>" \
     -o .bugs/<short-id>/screenshot.png
   ```

5. **Read everything in, lead with what the teacher saw and said.** Start with
   the two human inputs, in this order:
   1. **View `screenshot.png` first** (you read PNGs natively, the marked-up
      screen is real multimodal context). Look at what they circled, where they
      were, and what the UI actually shows.
   2. **Read the teacher's narrative**, the `expectation` in `report.md`, in
      their own words: what they expected and what they got.

   Only then bring in the telemetry to corroborate: read `context.json` and the
   rest of `report.md` (failed request + console error, breadcrumbs, env) and the
   candidate files those point at. The screenshot and narrative are the primary
   account; the rings confirm and localize it.

6. **Verify the claim is real, BEFORE touching any code.** A report is a user's
   account of what they saw PLUS, usually, their theory about the cause. The
   account may be right while the theory is wrong, and users routinely
   misinterpret working behavior as broken. Do not inherit their diagnosis.
   Separate the two:
   - **Observation**, what actually happened on screen (anchor this in the
     screenshot and the teacher's narrative, then corroborate with the
     breadcrumbs + network/console rings).
   - **Their theory**, *why* they think it happened ("it only sees X", "it
     never saves", "the button is broken"). Treat this as a hypothesis to
     **disprove**, not a spec to implement.

   Then establish ground truth before deciding anything:
   - **Read the actual code path** the complaint names and check whether the
     behavior they want already exists. The most common false fix is *adding
     something that is already there*, verify presence/absence in the code, do
     not assume from the report.
   - **Reproduce the behavior.** If the rings carry a thrown error or a failed
     request, that is your repro, confirm the code path produces it. If it is a
     **quality/behavior complaint with no error** (nothing failed in telemetry),
     the rings cannot confirm it, reproduce it live: run the app (the `/run`
     skill or `pnpm dev`) and, when feasible, open the **exact entity from the
     report** (the `route`/ids in the row) and drive the same action. Inspect the
     real payload/DOM, not your assumption of it.
   - **Record the repro when it helps (optional, only when it makes sense).** If
     the bug is a sequence of UI steps you can drive, record a clean GIF of the
     reproduction: own dev server on a fresh port (never 5173), dry-run the flow
     once WITHOUT recording to learn the element refs, then record a clean take
     (hover, screenshot, click, screenshot) and verify by reading URLs in tool
     results, not pixels. The GIF both proves the bug and is a watchable artifact
     to attach to the close-the-loop note. Full recipe and when-to-use:
     `docs/DRIVING-THE-APP.md`. Skip it when it does not apply (a thrown-error or
     backend-only repro) or is not possible (cannot reproduce, no browser).

   Classify the result, and only ONE outcome leads to a code change:

   | Finding | Action |
   |---|---|
   | **Real bug**, reproduced | step 7 (change preview), then step 8 (fix) once approved |
   | **Works as designed** (their theory was wrong; behavior is correct) | do NOT fix, close `by_design` with a kind note (step 10's close path) |
   | **Misunderstanding / UX confusion** (right that it's confusing, wrong that it's broken) | usually a clarity/affordance change, not the fix they asked for, decide deliberately, or close `by_design` |
   | **Cannot reproduce** | do not guess-fix, note what you tried and leave it `open` (or ask the reporter for the missing detail) |

   When the verdict is "not a bug", say so plainly and close it honestly, a
   respectful "we looked, here's how it actually works" beats shipping a change
   that fixes nothing. Surface a genuinely uncertain call to the user rather than
   forcing it.

7. **Change preview: diff the change before you code it.** A code diff shows
   what changes in the code; a change preview is the same thing for what a
   person sees, what happens, or what is stored. Every fix is a decision, and
   the user approves it from the preview, not from a code diff or a paragraph.
   Once the bug is verified real and you know the fix's shape (read enough code
   to know what you would change, change nothing), STOP and build ONE preview,
   in the lane that fits:

   | The fix changes... | Lane |
   |---|---|
   | anything a person sees (a control, copy, a warning, a badge, a layout, a report someone reads) | **Screen diff**: the real screen today next to after the fix, a local mockup |
   | nothing on screen: a save, what travels where, a background job, a permission, timing | **Flow diff**: what happens today next to after the fix, a shareable page |
   | stored rows or a computed number: a backfill, a migration that rewrites data, anything that moves a score or a total | **Data diff**: the data today next to after the fix, a shareable page |
   | more than one of these | the lane of the change the user would notice first, plus a second lane when the hidden half is the bigger decision |

   No preview only for a change too small to picture (a typo, a one-line guard
   with no behaviour a person could notice); say "too small for a preview" out
   loud. Several reports with one cause get one preview covering all of them.

   **Diff conventions, every lane.** These are what make a code diff fast to
   review; carry them over.
   - **One base.** Today and After are the same frame with only the change
     different: the same frozen screen, the same stations in the same order,
     the same rows. Draw Today from what the repro and the code path actually
     showed, then copy it and apply only the fix. Never draw the two sides
     independently. Label the panels "Today" and "After the fix".
   - **Today next to After the fix, both shown exactly as they are.** Two
     panels side by side in every lane, the same stations / regions / rows in
     the same order, nothing dimmed. The Today side carries NO diff marks: it
     shows what exists today, and where it breaks it gets a red border and a
     short red sentence saying what goes wrong. The After side marks only what
     the fix introduces: `+` new (green highlight), `−` removed by the fix
     (red, struck through), `~` changed by the fix (amber, old value struck,
     new value beside it). Never put `−` or strike-through on something the
     BUG loses: a reader takes `−` as "the fix removes this". (A unified
     single flow with untouched lines dimmed was tried and read worse than
     the plain pair.)
   - **Numbered hunks.** Each change carries a numbered marker on the picture
     (1, 2, 3), keyed to a numbered "What changes" list, so the user can say
     "hunk 2 is wrong". The same numbers are reused in step 9's as-built check.
   - **A stat line** at the top, like a code diff's `2 files, +40 −12`:
     "1 screen · 2 regions changed · 1 new state", "1 step changed · 3
     settings now carried · 0 removed", "214 rows · 37 change · median +0.0".
   - **Context.** A "What does not change" block: existing data, other
     screens, other paths.
   - **The report, in the reporter's words.** A header block per report: the
     id linked to its inbox page, reporter, date, page, and the report text
     verbatim. The reporter's SCREENSHOT goes only into a LOCAL screen diff,
     never onto a hosted page: screenshots carry other people's names and
     data, and publishing sends them to an outside service.

   The approval readout ALWAYS carries the preview link (the `file://` mockup
   or the page URL), the report links, the problem and cause statements, the
   one-sentence fix and the files. Then WAIT. Do not touch code until the user
   approves the preview (or a revision of it). Iterate on the same file or the
   same URL.

   **Screen diff.** A high-fidelity mockup built with the `mockup` skill, in
   ONE gitignored file (e.g. `.mockups/bug-<short-id>.html`):
   - **Today** = the reproduced screen, as the reporter hit it: freeze the
     surface from your local app on the reporter's data (a shell, see
     `docs/MOCKUP-SHELLS-SPEC.md`) or derive from an existing shell. Where it
     breaks: a red outline on the region and a short red sentence beside it,
     nothing else changed.
   - **After the fix** = a copy of that same frozen screen with ONLY the change
     applied, each changed region outlined green (`+`) or amber (`~`) with its
     hunk number, plus any new state it introduces (a warning, an empty state,
     an error) as its own panel.
   - Side by side. Zoomed crops of the changed regions when the screen is
     large, with a link to each full screen. A flip toggle (Today and After in
     the same frame) is optional, for a change too small to spot side by side.
   - The reporter's screenshot beside Today, as the evidence.
   A copy-only fix still gets a screen diff when the wording is the decision.

   **Flow diff.** One self-contained, private, shareable HTML page (a Claude
   artifact works well) explaining the change in plain language to someone who
   does not read code. In order:
   - **Header**: eyebrow `Change preview · flow diff · bug <id>`, a title
     naming the effect in user terms, the stat line, one lede paragraph, the
     report blocks.
   - **A legend line**: "Left: exactly what happens today. Right: exactly what
     happens after the fix", then the marks the After side uses.
   - **Today | After the fix, one pair per behaviour the fix changes**: two
     columns, each a top-to-bottom flow of stations (where the data lives or
     the step it passes through, named as a person would: "Teacher shares",
     "Library keeps", "Colleague gets", never table names) joined by labelled
     arrows, with the numbered hunk on the same station in both columns. Use
     the reporter's real (non-identifying) data where it makes it concrete
     ("graded 89 papers in points"). The columns stack on a phone.
   - **Three facts**: who is affected; what does not change; risk and rollout
     (migration, flag or not, order).
   - **For you to approve**: the judgement calls, each in one or two
     sentences, then the files touched, last and small.
   Light and dark themes, one column on a phone, plain words.

   **Data diff.** Same page shape as the flow diff, with the data in place of
   the stations. Read-only queries only; never write to measure.
   - **Scope**: which rows the change touches and how they were found (the
     predicate in plain words), with the count.
   - **Sample**: 5 to 10 rows as a Today table next to an After the fix table,
     same rows in the same order, marks on the After side only; ids shortened,
     personal names never shown (use "Student 1").
   - **Distribution** when a number moves: Today and After on the same axis,
     as a small chart or a table of buckets, plus the median and the spread.
     Eval numbers for a scoring change go here, as information, not as a gate.
   - **Reversibility**: what undoes it if it is wrong.

8. **Diagnose and fix (only a verified real bug).** Build exactly the approved
   preview's After, hunk by hunk; a deviation found while coding goes back to
   the user with an updated preview, not into the diff. With the repro in hand, find
   the responsible code and apply the fix per the repo's normal workflow. Fix the
   actual failure you reproduced, not the user's guessed cause if verification
   showed it was elsewhere.
   - **Check the reporter's flag state first.** If the surface is behind a release
     flag, the reporter saw the on path or the off path depending on their
     audience (and, on shared or background surfaces, the resource owner's).
     Reproduce in THAT state with the env override, fix it there, and make sure
     the fix does not change the other state unless it should. A bug reported
     from a pilot user is often in code most users are not running yet.

9. **Prove the fix: the approved preview is the acceptance test.** Before
   committing, re-run the step 6 repro against the fixed code (same data, same
   route, same action; record the after-take if you recorded a GIF). Then
   capture what you actually built in the preview's own lane and compare it
   with the approved After, hunk by hunk. Screen diff: freeze the fixed screen
   from your local app and add it to the same mockup file as a third column,
   "As built". Flow diff: re-trace the code path you changed and redraw the
   After from it. Data diff: re-run the queries against the fixed code. Add an
   **As built** section to the preview, one line per numbered hunk: `matches`,
   or what differs and why, each linked to the code that implements it (file
   and function), and republish to the same URL. Any hunk that does not match
   is a deviation: it goes back to the user before the commit, never silently
   into it. A preview skipped as "too small" skips this too. Lock the repro in
   a test written first against the unfixed code, where one can reach it.

10. **Close the loop in the commit.** Closing is not a separate step you have to
   remember, it is bound to the commit by a `post-commit` git hook
   (`.githooks/post-commit`). Reference the bug id and carry the customer-facing
   note as a trailer, and the hook stamps the row resolved **and** notifies the
   reporter automatically (via the same `pnpm bug:resolve` → `resolveBug()` path
   the admin UI uses). So the fix and its closure are one action:

   ```
   fix(grade): re-run surfaces the failure reason (bug 84b05db6)

   Bug-Note: Re-run now tells you why it could not run instead of spinning silently.

   Co-Authored-By: …
   ```

   - The `Bug-Note:` is shown to the reporter on their /account "Your feedback"
     drawer AND is the body of the in-app notification. Write ONE warm, plain
     sentence (no internal jargon, no file names). It is REQUIRED for a fix, 
     commit without it and the hook **warns** and leaves the row `open` (the DB
     CHECK refuses a noteless `fixed`). Recover with `git commit --amend` (the
     hook re-fires) or run `pnpm bug:resolve "$ID" --note "…"` manually.
   - **Not a real bug?** Close it with the honest reason via a `Bug-Resolution:`
     trailer, `noise | duplicate | wontfix | by_design` (these read to the
     reporter as a neutral "Reviewed"; a note is optional). For a duplicate, run
     `pnpm bug:resolve "$ID" --resolution duplicate --duplicate-of <id>` (the
     hook handles note + resolution trailers, not duplicate-of).
   - The hook is a no-op on any commit without a `(bug <id>)` tag, and it can
     never fail the commit, it only stamps and, on a gap, warns.

11. **`.bugs/` is local-only.** It is gitignored; never commit report bundles
   (they contain student PII from screenshots and prompts).

12. **Close-out report to the user.** Link the preview with its As built
    verdict ("built matches preview", or the hunks that differ), quote the
    reporter-facing `Bug-Note` verbatim, and name the cause in one sentence.

## Notes

- The DB row is canonical and always current, prefer re-querying over any stale
  local copy.
- If the screenshot 404s or capture failed at report time, proceed without it;
  the structured context usually pinpoints the bug on its own.
