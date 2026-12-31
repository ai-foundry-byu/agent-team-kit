---
name: prototype
description: Build a clickable, multi-screen prototype of an idea, with a numbered storyboard, so people can walk through it and react before anything is built. Uses frozen copies of the real screens when the app exists, or standalone pages when it does not. Use when the user says "/prototype", "prototype this", "make it clickable", "storyboard", "screen N: change ...", or for a design round across several screens. For one screen or one change, use mockup. To build the first working version of a new app, use initial-build.
---

# prototype, several screens someone can click through

**Before this:** `listen`, or an idea of your own.
**After this:** `spec` once people agree on it.

| You want | Use |
|---|---|
| One screen, or one change to a screen | `mockup` |
| Several linked screens to click through and react to | This skill |
| The first working version of a new app | `initial-build` |

A prototype is thrown away once the real thing is built. It lives in `.mockups/`, which git ignores. The rules in the
[`mockup`](../mockup/SKILL.md) skill apply here too: the app's own look, realistic synthetic data, and a look at every screen before
you hand it over.

## When the app already exists

The replacement for a Figma round on an app that already exists.

1. **Build it** from your own dev server: `mock:flow --port <your port>`
   (add `--mobile` for a phone-width round). It freezes every registered surface
   into `.mockups/flow/NN-<surface>.html`, rewires the app's links between the
   screens, and writes a numbered storyboard, `index.html`.
2. **Serve it and hand over the http link**: run `mock:serve` in the background
   and give the user `http://127.0.0.1:<port>/flow/`. Not the `file://` path: an
   editor opens that as source, and the links between screens go nowhere.
3. **The user walks it and marks it up by number**: "screen 3: move the next
   action above the stage rail." Edit **that screen's file in place**
   (`.mockups/flow/03-<surface>.html`), using the `mockup` skill's shell path:
   grep, read the range, Edit. Links point at file names, so they keep working, and the
   server sends no-store, so a refresh shows the change. Check each edited screen
   with `mock:check --shot` and read the screenshot.
4. **Keep a running list of every change agreed in the round.** It is the punch
   list for building the round into the app, and the natural input to `/spec`.
5. **Never re-run `mock:flow` once screens carry edits.** It rebuilds every
   screen from the app and throws the edits away. Re-run only to start a fresh
   round after the app itself changed.
6. **A screen the app does not have yet:** copy the nearest screen to a new
   number, change it, link to it from where a user would click, and add its card
   to `index.html` by copying an existing card.

Forms in the prototype do not submit (the flow bar says so), and links to routes
the prototype lacks say "Not in the prototype yet". Arrow keys step through
screens; Escape returns to the storyboard.

No `mock:flow` in the project? `docs/MOCKUP-SHELLS-SPEC.md` sections 9 and 10
specify it; it is a small addition once the shell freezer exists.

## When there is no app yet

Write one standalone HTML page per screen, with the `mockup` skill's fresh path, in `.mockups/flow/`. Number them, link them the way a
person would move through them, and add an `index.html` that shows every screen as a numbered card. Then follow steps 2 to 4 above.
