# Screens diff

The real screen today, next to after the change.

**If only words or looks change,** take the Today picture before editing anything. That is all this needs.

**After it is built:** take both pictures from the running app, at the same size, signed in as the same demo
person, on the same records. For Today, run the main branch in a second folder (`git worktree add`) on any free
port. The same local database will do, unless the change touches the database: then give it its own, seeded the same way and for the same date. Install its packages, and pass the port to the app's own start command (`npm run dev -- -p 3005`). Remove the folder after. Do not stash or switch the user's work.

**Before it is built:** make one file with the `mockup` skill. Today is the frozen real screen. After is a copy
of it with only the change applied.

- **To take them,** use what the project has: its browser tests, a browser the agent can drive, or Playwright from a
  folder outside the project. Do not add a package to the app for this. The outlines and numbers can be drawn on the
  page in the browser just before the picture. Name the files `<screen>-today.png` and `<screen>-after.png`.
- **Look at every picture** before using it: nothing cut off, every number visible.
- Outline each changed part on the After side, with its number. Green for new, amber for changed.
- Any new state the change brings, such as a warning, an empty list or an error, gets its own picture.
- Large screen: crop to the changed part, with enough around it to recognize the page.
- Something a phone user would notice gets a phone picture too.
- A change of wording is still a screen diff when the wording is the decision.
- Something that moves or takes steps: a short clip of the After, if the project has a way to film one.
