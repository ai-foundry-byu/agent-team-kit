---
name: review-pr
description: Help someone review a teammate's pull request (PR). Checks it out, shows what changed, checks that page against the code, has the reviewer try it and try to break it, points at the two or three places that matter most, and drafts comments. Never approves for them. Use when the user says "/review-pr 12", "$review-pr 12", "review my teammate's change", "look at this PR", or is asked for a review. To send your own work, or to answer comments on it, use open-pr.
---

# review-pr, help a person judge a teammate's change

`/review-pr 12` reviews pull request 12. With no number, run `gh pr list --search "review-requested:@me"` and offer the oldest.

You are helping the reviewer think, not approving for them. **Never approve on their behalf.**

1. Check out the change with `gh pr checkout <n>`, and show them the "What changed" page.
2. **Check the page against the code.** Run `changes.mjs` yourself. A missing diff, or something the page does
   not mention, is the first thing to tell them.
3. Run the app and have them try it, following "Try it", as the person it is for. Then try to break it.
4. Tell them the two or three places that deserve attention and why, starting with anything that could lose
   data, show it to the wrong person, or send something to a real person.
5. Draft comments from what they found, using the page's numbers. Each says what happens, where, and what would
   fix it. Mark each one **must fix** or **suggestion**. Post them when they say yes.

**Nobody approves their own work.** If the user wrote this pull request, say so and stop.

**When they are done,** they choose on GitHub: approve, or ask for changes. Tell them the page to do it on. The author
answers with `/open-pr fix 12`. Once it is approved, the author merges it.

**What comes next:** the `release` skill, when enough approved work is ready to go live.
