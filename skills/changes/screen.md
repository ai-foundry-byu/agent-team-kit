# Screen diff

The real screen today, next to after the change.

**After it is built:** take both pictures from the running app, at the same size, signed in as the same demo
person, on the same records. For Today, run the main branch in a second folder (`git worktree add`), on its own
port, and remove it after. Do not stash or switch the user's work.

**Before it is built:** make one file with the `mockup` skill. Today is the frozen real screen. After is a copy
of it with only the change applied.

- Outline each changed part on the After side, with its number. Green for new, amber for changed.
- Any new state the change brings, such as a warning, an empty list or an error, gets its own picture.
- Large screen: crop to the changed part, with enough around it to recognize the page.
- Something a phone user would notice gets a phone picture too.
- A change of wording is still a screen diff when the wording is the decision.
- Something that moves or takes steps: a short clip of the After, if the project has a way to film one.
