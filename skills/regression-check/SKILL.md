---
name: regression-check
description: Impact-analysis + behavior-test pass before finalizing a change, to catch regressions in OTHER features that share code with what you touched. Use when the user says "regression check", "/regression-check", "did I break anything", "check for regressions", or when open-pr runs it for a change that touches shared/domain code (server or business logic, a form or API handler, sign-in, or a component many pages use). Especially after changing a function with multiple callers.
---

# regression-check, catch what you broke elsewhere

**Before this:** the change is built. `open-pr` runs this once, for code that other features use, so no other skill needs to.
**After this:** back to `open-pr`. In a project with no pull requests, run it yourself before the commit, then `changes`.

Most regressions come from one move: changing **shared code** (a
function many features funnel through) and only verifying the feature you were
working on. A real example: a guard that refuses empty saves
fixed an import bug and silently broke "Start over", because both go through the
one save function.

This skill is the disciplined pass that catches that. Run it BEFORE finalizing a
change, not after the user reports a break.

## When it's worth running

Run it when the change touches code other features depend on:
- business logic or server code that several features call
- a form or API handler, sign-in, or code that runs on every request
- a component used on several pages
- a DB migration, an RLS policy, or a shared validation schema

Skip it for leaf changes with no shared blast radius (a single page's copy, one
component's styling, a new isolated route).

## The pass

Work through these in order. Be concrete, name real callers and real features,
not categories.

### 1. Map the blast radius
For each symbol you changed (function, action, schema, exported component):
- Find every caller. Use the editor's find-references or:
  `git grep -n "<symbolName>"`
- For a function whose signature or behavior changed, walk callers up to the UI:
  who calls it, and who calls them, until you reach a user-facing feature.

Produce a short list: **symbol → callers → the user features behind them.**

### 2. Judge each affected feature
For every feature in that list, answer in one line: *does my change alter its
behavior, and is that alteration intended?* Flag anything where the answer is
"changes it, and that's NOT what I wanted." That flag is a regression, fix it
before moving on.

Pay special attention to features that depend on the OPPOSITE of what you just
added. (Added a guard that blocks empties? The feature that legitimately empties
is the one at risk.)

**Flagged code has two lives; judge both.** If a changed symbol sits behind a
release flag, or takes a flag as a parameter, the feature list above runs twice:
once with the flag on, once off. Most users are on the OFF path until the
rollout finishes, so a change that is only right with the flag on is a
regression for nearly everyone. Check the callers that leave an optional flag
parameter out: they run off in production even when the flag reads "on for
everyone" (`docs/RELEASE-FLAGS-SPEC.md`, R43).

### 3. Lock it with a behavior test
For the change AND for each at-risk feature, make sure a test asserts the
**user-facing behavior**, not the implementation. The tell that a test is the
wrong kind: it passes while the feature is broken. "The guard refuses empties" is
an implementation test. "Start over empties the rubric and it stays empty on
reload" is a behavior test, that's the one that catches the regression.

Pick the cheapest layer that still exercises the real path:
- **Unit** for pure logic, fast, preferred.
- **Integration** for a feature flow through real code (action/persist/db with a
  mock or test client), the sweet spot for shared-code changes.
- **End to end** (a browser test) for a full journey from the screen to the database. Slower; reserve for the few flows
  that justify it.

For flagged code, the tests cover both states: the feature with the flag on,
and the unchanged behaviour with it off (forced through the env override, not by
editing a shared environment's audience).

Add the missing test(s). If a behavior genuinely can't be tested cheaply, say so
explicitly rather than skipping silently.

### 4. Run the nets
- Always the project's own checks: `node scripts/checks.mjs --ci` where the student pack is installed, otherwise
  the commands in CLAUDE.md, AGENTS.md or `package.json`.
- If you touched a journey that has a browser test, run that too.
- Report what ran and what passed. If something's red, it's a finding, not noise.

## Output

End with a tight summary:
- **Blast radius:** symbols changed → features affected.
- **Findings:** any regressions caught (and how fixed), or "none".
- **Coverage added:** the behavior test(s) now guarding this, by name.
- **For the reviewer:** if another feature's behavior changed on purpose, list it as a change
  (the [`changes`](../changes/SKILL.md) skill), because nobody will see it in the changed files.
- **Nets run:** check / test / e2e results.

Keep it honest: if you couldn't reach a feature with a test, name the gap so the
human can decide.
