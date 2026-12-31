---
name: review-pr
description: Help someone review a teammate's change. Checks out its branch, shows what changed, checks that against the code, has the reviewer try it and try to break it, points at the two or three places that matter most, and drafts comments. Never approves for them. Use when the user says "/review-pr 12", "$review-pr 12", "review my teammate's change", "look at this PR", or is asked for a review. To send your own work, or to answer comments on it, use open-pr.
---

# review-pr, help a person judge a teammate's change

**Before this:** the author ran `open-pr`.
**After this:** if it goes back, the author runs `/open-pr fix 12`. Once it is approved and merged, it waits for `release`.

`/review-pr 12` reviews change 12. With no number, run `gh pr list --search "review-requested:@me"` and offer the oldest, or
use the number shown on the Reviews page.

You are helping the reviewer think, not approving for them. **Never approve, send back or merge on their behalf.**
**Nobody approves their own work.** If the user wrote this change, say so and stop.

Run `node <the open-pr skill's folder>/review.mjs where`. `page` means they read, comment and decide on the project's Reviews page.
`github` means they do it on the pull request.

1. Check out the change with `gh pr checkout <n>`. Open what changed: the Reviews page, or the "What changed" page in the pull request.
2. **Check it against the code.** Run the `changes` skill's `changes.mjs` yourself. A missing diff, or something nobody
   mentioned, is the first thing to tell them.
3. Run the app (in a new copy, the install command in `checks.json` first, then `npm run dev`) and have them try it as the person it is for. Then try
   to break it: at phone width, as each kind of user, and in every other place that shows the same thing.
4. Tell them the two or three places that deserve attention and why, starting with anything that could lose
   data, show it to the wrong person, or send something to a real person.
5. Draft comments from what they found, using the letters or numbers of the changes. Each says what happens, where, and what would
   fix it. Mark each one **must fix** or **suggestion**.

**When they are done:**

| Where | Comments | The decision |
|---|---|---|
| Reviews page | They paste them in, where each belongs. Nobody sees one until they click **Send back** | **Approve** or **Send back**, on the page. Approving on GitHub does not count |
| GitHub | Post them when they say yes | On the pull request, under **Files changed**, the green **Review changes** button: **Approve** or **Request changes**. In the terminal, they type `gh pr review <n> --approve` or `--request-changes --body "..."`. The author merges it |

A change is reviewed by one person. If this one is risky and the trust switch in `HANDOFF.md` is off, that person is the mentor.
