# Solo mode: walk your own app and say what you see

The user is alone, clicking through an app and talking: what works, what does not, what is confusing. There is
nobody to ask and nothing to follow up, so everything heard is feedback on the screen in front of them. The aim: every
remark is tied to its screen, and the clear fixes are built while they keep walking. Follow `SKILL.md` for
everything this page does not change.

## Start

    python3 $CALL start <app name> --solo

On Windows, `SKILL.md` says what to write in place of `python3`.

Then `follow` under Monitor, as usual. Every word from the microphone is the user's. Snapshots are checked every 5
seconds, and each batch shows the picture that was on screen as each thing was said. Sound from the
computer (a video, a notification) is labelled "Computer sound" and is not feedback.

It needs a **meeting recording** in the transcriber. Dictation, where words are typed into a text box, does not
write the file this reads. If nothing is recording, say that first.

Reply in one line: listening, which app, and that you will save questions for a pause. Then, quietly, find
the app's code, how it runs, its open bug reports, and `personas/USERS.md` if there is one. If its code is not here
(someone else's product), collect findings only and build nothing.

## While they walk

- **Do not interrupt.** End most turns with nothing, or a few words ("Got it: 3 on Settings"). Hold questions until they
  ask, say "pause", or finish. Speak up only if the recording stopped or they are about to lose or send something real.
- **Tie each remark to its screen.** Read the picture for any batch that holds a remark: "this" and "that button" mean
  what is on it. Note the page, the thing, their exact words, and the picture's path.
- **Sort each remark:** *works* (keep it), *broken*, *confusing*, *idea*, or *question*. Keep what works: later fixes
  must not remove it.
- **Notice what is not said.** Clicking back and forth, a long hunt, or "wait, where did it go" is a finding even
  if they move on. Mark it as something you saw, not something they said.
- **The latest word wins.** People change their mind while thinking aloud. Update the finding; do not keep both.

## What starts work

| What was heard | What to do |
|---|---|
| "Fix that", "change this to...", "let's do that" | Build it in an agent. Say so in one line, and "say stop to cancel". |
| Something is plainly broken: an error, a dead link, a typo | Find the cause and build the fix. |
| "Maybe", "I wonder", "it could" | Note it. Do not build, unless they later say to. |
| "This is confusing", "I don't like this" | Find out why it is that way. Bring one proposed change, or a mockup, at the pause. |
| "How does this work?" | Look it up in the code. Answer at the pause, or at once if they are waiting. |
| The same complaint on several screens | One finding, one fix. |

"Which skill takes it from here" in `SKILL.md` applies here too: broken goes to `fix-bug`, a new look to `mockup`, a larger idea to
`spec`.

**Wait until they leave the screen** before starting, since the next sentence often changes the first. An
explicit "fix that now" starts at once.

**Never change the app they are walking.** Build in a separate worktree, on another port, so the screen does not
shift under them. Show a finished fix at a pause, with its own address. The usual limits hold: merging, releasing,
sending, deleting, live data, and anything about access or security need their typed go. A project's stricter rule wins.

## Finish

When they say they are done:

1. `python3 $CALL stop`, and stop the Monitor task.
2. Go through `timeline.md` once from the top, and add any remark you missed. With Wispr, check the wording against the
   cleaned-up transcript when it is ready.
3. Write `notes.md`: the findings, grouped by screen in the order walked. Each has its kind, their words, the
   picture, and where it stands (fixed on a branch, needs you, not started).
4. Finish the fixes under way. Combine them and test the combined result.
5. Tell them, in this order: what needs their decision (one line each, with your recommendation), what is
   fixed and where to see it, what is noted and not started, and what they said works.
6. Offer a second walk of only the changed screens. A fix is done when they have seen it.

Take the walk on synthetic data where you can: the pictures keep whatever is on the screen.
