# Sprint collaboration, a build spec

A stack-agnostic specification for **how a small team of developers and their coding agents plan a sprint and then review what actually got done**, card by card, inside the app they are building. One page with two modes: **Plan**, where the backlog becomes each developer's ranked list, and **Review**, where every card becomes a demo of what shipped: the live page, a video, before and after screenshots, the release it went out in, and the diff.

It is built on the [feedback loop](./FEEDBACK-LOOP-SPEC.md): a card is a `bug_reports` row, the inbox is the same inbox, and a commit closes a card the same way it closes a report. It pairs with the bundled [`fix-bug`](../skills/fix-bug/SKILL.md) and [`release`](../skills/release/SKILL.md) skills. Like the other specs here it is a spec, not code, and assumes **Postgres + Supabase**, naming the generic equivalent where that matters.

It was designed in two passes. A first version was built and used in a production app (LawGrader), and the team found it too busy to read. This version was redesigned from first principles against that experience, and the lessons from both are in section 17.

---

## 1. What it is, in one paragraph

Everything anyone wants done lives in one **inbox**: reports from the Feedback widget, and cards a developer or an agent adds by hand. Planning is dragging cards from the inbox onto a developer's **plan** for the sprint, in rank order. Nothing is copied: a card on a plan is the same row, with an owner, a sprint and a rank set on it. Work happens in Claude Code sessions; commits that name a card attach to it and close it, and work done without a card lands in the author's **Unplanned work**, a stack of demos that shows only in Review, so nothing is lost and nothing clutters the plan. When the sprint ends (or any time during it), **Review** shows the same plan grouped by what happened, and opening a card shows its **Demo**: what shipped, where to see it live, and the exact change.

### 1.1 The development and accountability loop

The whole spec serves one loop. It has six phases, and four actors share the work: **anyone** (who reports and hears back), the **developer** (who decides and answers for the result), the **agent** (Claude Code, which does the work), and **automation** (hooks, the push webhook and the app, which record it). Every phase leaves a record, so the human review at the end can show what was asked, who took it, what changed, and proof that it works in production.

| Phase | Who acts | What happens | What it records |
|---|---|---|---|
| **1. Request** | Anyone, developer, agent | A feature request, bug or idea enters the inbox: a Feedback widget report with its screenshot, **+ New card** on the Sprint page, or `/file-card` from Claude Code. The inbox is the whole backlog. | The card and its ticket id; the reporter's words and screenshot |
| **2. Plan** | Developer (agent may propose) | The developer drags cards onto their plan for the sprint, in rank order. `/plan-next-sprint` can propose a plan, which the developer approves. | Owner, sprint, rank; planned (on the plan before the sprint started) or added mid-sprint |
| **3. Build** | Agent | `/take` or `/fix-bug` starts a Claude Code session on the card. Its commits name the card with `Bug-Progress:`. | Commits that name the card |
| **4. Agentic demo** | Agent | Before the closing commit, the agent runs `/show-it`, which films a short captioned clip of the change and takes after screenshots (section 12). | The clip and screenshots |
| **5. Commit and ship** | Agent, then developer, then automation | The closing commit (`(bug <id>)` with a `Bug-Note:`) closes the card; the post-commit hook takes screenshots if `/show-it` did not and nudges if there is no clip. The developer pushes and runs `/ship`: the webhook records every commit on its card, and `/ship` writes the release notes, joins the clips into a release video, and tells the reporter once the deploy is live. | The card closed by its commit; the release, its notes line and its video |
| **6. Human review** | Developers together | Review mode: each developer's plan grouped by what happened, a Demo for every card, each developer's Unplanned work, and Present for the meeting. Follow-ups become new cards in the inbox, and the loop starts again. | Planned done out of planned, with added and unplanned work counted separately |

**Work with no card** skips only Request and Plan. It is committed as it goes. When the agent finishes it, `/show-it` (run with no card) films it the same way and makes an entry in that developer's Unplanned work from the session's commits. It is then pushed, recorded and shipped like any other work, and appears in Human review once it is in a release.

**The demo shows shipped work.** The clip is filmed at phase 4, while the change is fresh, but Review presents it as the demo of what went out: the release that carried it, its notes line, and the live page. Work that has not shipped is listed in Review so the plan can be checked, but it is not demonstrated as done (open question Q11).

**What the review can answer, and where the answer was recorded:**

| Question in the review | Answered by | Recorded in phase |
|---|---|---|
| What was asked, and by whom? | The report or card, with the reporter's words and screenshot | 1. Request |
| Who said they would do it, and when? | Owner, sprint and rank; planned or added | 2. Plan |
| What was actually changed? | Every commit on the card, with its diff and a link to it | 3. Build, 5. Commit and ship |
| Does it work? | The clip, before and after screenshots, and Open it live | 4. Agentic demo, 5. Commit and ship |
| Did it reach people? | The release it shipped in, its notes line, and the reporter told | 5. Commit and ship |
| What got done that nobody planned? | Each developer's Unplanned work: entries with demos, then other commits | 4. Agentic demo |
| Did we do what we said? | Planned done out of planned, kept apart from added and unplanned work | 6. Human review |

## 2. Why this is worth building

Agentic development is fast. A developer with a few Claude Code sessions can ship more in a day than they can remember by Friday, and much of it was never planned. Commit logs and release notes record it, but nobody reads a commit log in a meeting. What a small team needs is:

- **One place where requests go**, whoever or whatever made them, so planning starts from the full backlog.
- **A plan that is cheap to make and cheap to change**: drag, rank, done. No points, no estimates, no status columns.
- **A way to go back, card by card, over what actually got done**, with the proof attached: the live page, a video, the screenshots, the release note, the diff. That is the review a fast team needs and rarely gets.
- **Honest counts.** Work that was planned, work that was added after the sprint started, and work that was only discovered afterward are different things, and the review should show all three without anyone keeping score by hand.

## 3. Vocabulary

| Term | Meaning |
|---|---|
| **Card** | One `bug_reports` row: a widget report, or an item added by hand or by an agent. The unit of planning and of review. |
| **Inbox** | Every open card that is on no plan. It is the backlog. Its tabs also show planned cards, marked. |
| **Plan** | One developer's ranked list of cards for one sprint. The page's middle column in Plan mode, and its left column in Review. |
| **Sprint** | A fixed window, named by its dates ("Sprint ending Fri, Nov 20"), never by a number. Length and boundary are team settings (section 5.3). |
| **Developer** | A person who builds the app. A grant, separate from any role inside the product (section 4). |
| **Origin** | Where a card came from: `widget`, or `hand` (added on the page or through Claude Code). |
| **Plan kind** | When a card joined the plan: `planned` (on the plan when the sprint started) or `added` (put on during the sprint). Separate from origin. |
| **Unplanned work** | One stack per developer per sprint, in Review only: a contents list, then a demo for each **entry**, then **other commits**. Never planned or assigned. |
| **Entry** | One piece of work done without a card, made by `/show-it` when the agent finishes it, from that session's commits since its last entry. It has the same demo as a card. |
| **Other commits** | Commits that name no card and belong to no entry. Diffs only. |
| **Proof** | Everything that shows what became of a card: its commits and diffs, the release that carried them, the live page, a video, screenshots. |
| **Demo** | The Review mode's view of one card, built from its proof. |
| **Present** | A Review state that hides the plan column and steps through every card that has something to show. |

## 4. Who sees it

**R1.** Sprint is visible only to people holding a **developer grant**. Developer is not a role inside the product (faculty, admin, customer, student): it says who builds the app, and it cuts across every program or tenant the app serves. A product admin may or may not be a developer; a developer may hold no admin role at all.

**R2.** Store the grant where the app keeps relationships, not in a release flag or an env var (see [`RELEASE-FLAGS-SPEC.md`](./RELEASE-FLAGS-SPEC.md), section 14, the six levers). A row in the grants table with no tenant, or a small `app_developers` table, both work. The UI asks one capability function, `can(viewer, 'sprint')`.

**R3.** The developer grant has no rank. It never changes who a person may impersonate under [`IMPERSONATION-SPEC.md`](./IMPERSONATION-SPEC.md).

**R4.** **Where it sits in the navigation.** Default: one more section in the existing rail, `Build`, holding one item, `Sprint`, shown only to developers in every program or tenant view. The inbox lives inside Sprint, so a developer does not also need a separate Feedback inbox item; non-developer admins keep theirs where it is. Use a separate admin area instead only when the app already has one, or when admins who must not see developer tools share the rail (the original LawGrader case: school admins inside `/admin`).

**R4a.** **Lanes.** In an app that serves several programs or tenants, each with its own rail, the Build section shows only in a lane where the developer already holds a product role there. The grant never opens a program to anyone: a developer with a role only in program B sees Build in B's rail and has no access to A at all. (First build, 2026-11-12: Scott holds roles in both lanes and sees Build in both; JD, a leader in one, sees it only there.)

**R4b.** **Cards are filtered by program in the database.** A developer reads cards only from programs where they hold a role, enforced by row-level security, not by the page. On another developer's plan, cards the viewer cannot read show at most as a count ("+3 in Strategy"), never a title, id or reporter; a count that needs a function returns numbers only.

**R4c.** **The grant has no program and no rank.** A small `app_developers` table (`user_id`, `granted_by`, `since`, `until`) fits better than the grants table when that table requires a program. Developer never affects impersonation (R3).

**R5.** Every write is checked on the server against the grant (row-level security on the plan columns, or the server action's guard). Hiding the rail item is not access control.

## 5. The data model

### 5.1 Cards are feedback rows

No new table for cards. Add plan columns to `bug_reports` from the feedback-loop spec:

| Column | Type | Meaning |
|---|---|---|
| `source` | text | Already exists. Add `'planning'` for cards added by hand. |
| `origin` | text | `widget` / `hand`. Derivable from `source` for old rows. |
| `plan_owner` | uuid null | The developer whose plan it is on. Null = in the inbox. |
| `plan_sprint` | date null | The sprint's end date. Null = in the inbox. |
| `plan_order` | numeric null | Fractional rank; ranks 1..n are computed on read. Inserting between two cards takes the midpoint. |
| `plan_kind` | text null | `planned` / `added`, set when the card joins a plan (R12). |
| `planned_at` | timestamptz null | When it joined the current plan. |
| `planned_by` | uuid null | Who put it there (a person; an agent acts as its person, section 10). |
| `title` | text | Cards added by hand need a title; widget reports may use their summary. |
| `demo_url` | text null | A Loom or other video link. |
| `after_shot_path` | text null | Storage path of the "after" screenshot. The "before" is the report's own screenshot. |

**R6.** There is **no sprints table**. A sprint is its end date, and rollover is derived on read: an open card whose `plan_sprint` is earlier than the current sprint is **carried**, and shows on the current sprint's plan with a "carried over" mark, in its old order, below the cards planned for this sprint. No job runs at the boundary.

**R7.** Done is not a column. A card's state is derived (section 9) from its commits and the releases that carried them.

### 5.2 Commits and releases

| Table | Columns | Notes |
|---|---|---|
| `repo_commits` | `sha` (pk), `subject`, `body`, `author_email`, `committed_at`, `claude_session` null, `release` null, `files_changed`, `lines_added`, `lines_deleted` | One row per commit that reached the main branch. Idempotent on `sha`. |
| `commit_cards` | `sha`, `card_id`, `how` (`closes` / `names` / `attached`), `created_by`, `created_at` | Which commits are on which card. The only place that decides it (R18). |
| `unplanned_entries` | `id`, `owner`, `sprint`, `title`, `program`, `route`, `claude_session`, `created_at` | One row per entry, written by `/show-it` (R38). |
| `entry_commits` | `entry_id`, `sha` | The commits an entry covers. A commit is in at most one entry and never also on a card. |
| `releases` | `version` (pk), `released_at`, `summary`, `lines` (text[]) | One row per release, written by the ship step from the same source as the release-notes page. |

**R8.** A commit with no `commit_cards` row, no `entry_commits` row and a non-release subject is one of its author's **other commits** for the sprint containing `committed_at`. That is derived on read. Unplanned work is not a card: it is the developer's entries plus their other commits for the sprint.

### 5.3 Sprint settings

**R9.** Two settings, kept in one config module: the sprint **length** (one or two weeks) and the **boundary** (a weekday and a local time in the team's time zone, for example Friday 5 pm America/Denver, which is when the team meets). The sprint containing a moment is computed from these with a real time-zone library, never a fixed UTC offset, so a boundary does not drift by an hour across daylight saving time.

**R10.** Sprints are named by their dates everywhere: "Sprint ending Fri, Nov 20", with the range "Nov 7 to Nov 20" beside it.

**R10a.** A sprint's working days may be shorter than its length. The first build uses one-week sprints that run Monday to Saturday: the boundary is the local midnight that ends Saturday, Sunday belongs to the next sprint, and the sprint is named by its Saturday ("Sprint ending Sat, Nov 14", "Nov 9 to Nov 14"). Planned versus added (R12) uses the boundary, so a card put on the plan on Sunday or later counts as added. A team that reviews whenever it likes needs no meeting time in the setting; the review is open at any point in the sprint.

## 6. The page: two modes with different jobs

The page has a mode toggle, **Plan | Review**, and sprint arrows. The two modes answer different questions, so **each has its own rules**. A rule that holds in one mode is not assumed to hold in the other (section 17, lesson L1).

| | Plan | Review |
|---|---|---|
| **Job** | Decide what each developer does next | Go back over what actually got done, card by card |
| **Columns** | Inbox · Plan · Details | Plan · Overview, which becomes Demo when a card is open |
| **Plan column** | Ranked, editable, drag in and out | Read-only, grouped by outcome |
| **Right column** | Details: the request and the plan line | Overview of the sprint, or one card's Demo |
| **Sprint arrows** | This sprint and the next | This sprint and earlier ones |
| **Default** | Opens here (open question Q1) | |

**R11.** The arrows move only in the direction the mode looks. In Plan, ‹ is disabled on the current sprint (tooltip: "Past sprints are in Review") and › goes one sprint ahead at most. In Review, › is disabled on the current sprint (tooltip: "Future sprints are in Plan"). Each view is a URL (`?mode=review&sprint=2026-11-20&card=<id>`), so Back works and a view can be sent to a teammate.

## 7. Plan mode

Three columns: **Inbox · Plan · Details**.

### 7.1 Inbox (the backlog)

- Header: "Inbox", the subtitle "the backlog", and a **+ New card** button.
- Tabs: **Not on a plan** (default, with a count) and **All open** (planned cards included, each marked "On <Name>'s plan").
- One filter row only: the program or tenant, if the app has more than one, as chips. Severity, kind, reporter, claim and cluster filters stay out until the inbox is long enough to need them (lesson L2).
- Each card: an origin icon (chat bubble for a widget report, pencil for a card added by hand), the title, and one muted line: program, reporter role or adder, and age.
- The inbox loads from the same query as the feedback inbox. It is the real inbox, not a copy.

**+ New card** opens a form in the Details column: Title (required), Program, Why ("What was asked for, and by whom"), Page (a route). **Add to the inbox** creates a `bug_reports` row with `source='planning'`, `origin='hand'` and **no owner**. Choosing who does it is a separate act: dragging it onto a plan. Toast: "Added to the inbox. Drag it onto a plan when you decide who does it."

### 7.2 Plan

- One section per developer: avatar, name, "<d> of <n> done", a thin progress bar.
- Cards in rank order with a rank number, a state chip (section 9), a program chip, and, when it applies, an **Unplanned** chip (plan kind `added`) and a "carried over" mark.
- **Drag** from the inbox onto a developer to put a card on their plan; within or between plans to reorder or reassign; back onto the inbox to take it off. Dropping on a card inserts before it.
- Touch and keyboard: the Details column offers the same moves as buttons ("Put on <Name>'s plan", "Take off the plan"), so dragging is never the only way.
- **Unplanned work does not appear in Plan.** It is work nobody chose, and there is nothing left to decide about it. This is the one way the plan column differs between the two modes: Review adds Unplanned work, Plan does not. A card dragged on mid-sprint is chosen work, so it stays in Plan with its Unplanned chip.

**R12.** Plan kind is set when a card joins a plan, from one rule: if the sprint it joins has not started, `planned`; if it has started, `added`. Moving a card between developers or reordering it does not change its plan kind. The toast says which it was: "On JD's plan, marked unplanned: this sprint started Nov 7." or "On JD's plan for the next sprint, as planned."

**R13.** Taking a card off the plan clears owner, sprint, order, kind and `planned_at`, and returns it to the inbox. Its commits stay attached.

### 7.3 Details

**R14.** In Plan, a card looks the same whether it is clicked in the inbox or on a plan. This rule is local to Plan mode.

Details shows, top to bottom:

1. State chip and program chip.
2. Title.
3. Origin line: "Reported through the Feedback widget by a student on Oct 9 · ticket 2ee3ae19 · /app/login", or "Added by hand by <name> on Nov 10". When an agent made it: "Added by hand by <name>, through Claude Code".
4. Plan line: "<Name>'s plan · #2 · sprint ends Nov 20 · planned", with **Take off the plan**; or "In the inbox, not on a plan", with **Put on <Name>'s plan** for each developer.
5. **The request**: the reporter's words, duplicates ("Same request as 3fb39389"), the report's screenshot, and **Copy /fix-bug <id>**, **Open the page**, **Ask the reporter** (the feedback loop's reporter thread).
6. **What became of it**: five steps (On a plan, Started, Committed, Released, Reporter told; the last reads "No reporter" for cards without one), the commits, and the release line. A card that is built or done shows this block above the request.


## 8. Review mode

Two columns: **Plan · Overview/Demo**. Review cannot change the plan: no drag, no plan buttons, no ticking commits. It may attach evidence (an after screenshot, a video link), because that changes the record of what happened, not the plan.

### 8.1 Plan, grouped by outcome

- One section per developer: "planned <d> of <n> done · <k> unplanned".
- Inside each section, cards grouped by state in this order: **Done**, **Built, not live**, **In progress**, **Not started**, then **Unplanned work**: one card per developer, "<n> entries · <k> other commits".
- Cards show the same chips as in Plan. Clicking one opens its Demo.

### 8.2 Overview (nothing selected)

Kept short on purpose (lesson L2):

- A headline: "Planned: <d> of <n> done". Planned counts only `plan_kind='planned'`; added work and unplanned entries never inflate it.
- One sentence: the day of the sprint, how many cards were added, how many are built and waiting to ship, how many commits are loose.
- **Loose ends**: cards that are built but not live ("Run `/ship` to release it and tell the reporter"), and the count of other commits ("They are listed at the bottom of each developer's Unplanned work; running `/show-it` in the session that made them turns them into an entry").
- One table, a row per developer: Planned, Done, Added, Unplanned entries, Commits on cards, Other commits.

### 8.3 Demo (a card is open)

**R15.** The pane header reads **Demo** with a breadcrumb "Overview › this card"; Esc and the breadcrumb return to Overview. Demo is built to show the work, not to restate the request. Top to bottom:

1. **State, program, plan kind** chips, and the **Present** button.
2. **Title.**
3. **Where it is live.**
   - Done: "Live in v0.1.50 since Nov 10 · strategy.byu.edu/app/feedback" and **Open it live**, a real link to the card's page on production. If the card's program is not live at that address yet, the button is disabled with the reason as its tooltip.
   - Built, not live: "It goes live with the next `/ship`; until then, show it from a local build." Open it live is disabled.
   - Otherwise: one line, "Nothing to demo yet. In progress, #1 on <Name>'s plan, 1 commit so far."
4. **Shipped in.** The release that carried the card's last commit: version, date, a link to that release's entry on the release-notes page, the release's summary, and its lines with **this card's line highlighted**, then "<n> other changes shipped in the same release." A card with commits in no release yet reads "Not in a release yet. The next `/ship` puts it in the release notes."
5. **Show it.** The clip `/show-it` filmed when the card was finished, then **before and after screenshots side by side** (desktop, with phone a click away). The before is the screenshot attached to the original report; the after was taken by the commit hook. A live screenshot from production replaces the after once one exists. What each artifact is, who makes it and when is the contract in section 12.1; a missing artifact gets one line saying how to make it, never an empty frame.
6. **What changed.** "<n> commits · <f> files · +<a> −<d>", then each commit as a collapsible row: sha, subject, +/− and day; opened, its files with +/− and its diff, with a link to the full diff on the code host. The first commit starts open.
7. **What was asked.** The request, the origin line, and whether the reporter was told ("The reporter was told in My tickets on Nov 10", or "The reporter is told when it ships").

### 8.5 Unplanned work, a stack of cards in one

**R38.** Opening a developer's Unplanned work shows, in one scrolling pane:

1. A header ("Scott's unplanned work") with **Present**, and one line saying what it is: work done this sprint without a card, each entry made by `/show-it` at the end of a piece of work.
2. **Contents**: one row per entry (number, title, state chip, "clip" or "no clip", commit count), then a row for Other commits. Clicking a row scrolls to it.
3. **Each entry's demo**, laid out exactly like a card's Demo (section 8.3), except that **What was asked** becomes **Where it came from**: "Unplanned work by <name>. `/show-it` made this entry at the end of the work, <date>, from <n> commits in one Claude session."
4. **Other commits**: the commits with no entry, as collapsible diffs, with one line saying how to give them an entry.

Entries are not cards. They cannot be planned, assigned, ranked or linked to a reporter, and they never appear in the inbox or in Plan. If something in an entry needs follow-up, that is a new card in the inbox. An entry's state is derived like a card's (section 9): done when its commits are in a live release, otherwise built, not live.

### 8.4 Present

**R16.** **Present** hides the plan column, centers the Demo, and shows **‹ Previous**, "<i> of <n>", **Next ›** and **Exit**. The run is every card on the current sprint with something to show (any commit, clip or after screenshot), then that developer's unplanned entries, in the plan column's order: per developer, Done, Built, In progress, Not started, then entries. An entry presented on its own has a breadcrumb back to its stack ("Overview › Scott's unplanned work › this entry"). The arrow keys step; the first Esc leaves Present, the second returns to Overview. This is how the team runs a sprint review: one developer drives, everyone watches each card's live page, video and diff in turn.

## 9. Card state, derived

**R17.** State comes from the card's commits and releases, in this order:

| State | When |
|---|---|
| **Done** | A commit that closes the card is in a release that is live. |
| **Built, not live** | A commit closes the card, and that commit is in no live release. |
| **In progress** | The card has at least one commit that names it, or someone took it (`/take`, `/fix-bug`). |
| **Not started** | None of the above. |

"Reporter told" is the feedback loop's notification state, shown only for widget reports.

## 10. Commits reach the page

**R18.** Which commits are on which card is decided in one place, `commit_cards`. The plan, the counts, the state and the Demo all read it. Nothing re-parses commit subjects at read time.

**R19.** **Recording.** Every commit that reaches the main branch is recorded once in `repo_commits`. The primary path is a push webhook from the code host to the app (HMAC-verified; an unverified request gets a 401 and writes nothing). A backfill command (`sprint:commits --since <date>`) reads local git and fills gaps; running it twice changes nothing. Do not record from the local `post-commit` hook alone: it misses commits made on other machines and records shas that change on rebase or are never pushed.

**R20.** **Card references.** A commit names a card through the feedback loop's grammar: `(bug <id>)` in the subject closes it (`how='closes'`); a `Bug-Progress: (bug <id>)` trailer names it without closing (`how='names'`). A body that merely quotes an id is not a reference. A commit may name several cards.

**R21.** **Unplanned work** collects, per developer per sprint, every recorded commit whose author maps to that developer, that names no card, and whose subject is not a release commit (`chore(release)` or the project's equivalent). A commit that an entry covers shows inside that entry; the rest are other commits. Release commits are recorded but never counted as work.

**R22.** **Authors.** A commit's author email maps to a developer through a small map of each developer's addresses. An author who maps to no one shows by git name, in an "Unassigned" Unplanned work card. If agent sessions commit under one person's identity, all agent work lands in that person's card; the page shows it as it is (open question Q2).

**R23.** **No card at session start.** A Claude Code session that starts work on no card does **not** create a card. Sessions are often exploratory and abandoned, and creating a card for each one clutters the plan. The first evidence that work happened is a commit, and the commit is what lands in Unplanned work. This supersedes the "create and tell" rule of the first version (lesson L4).

**R24.** **Releases.** The ship step (the kit's [`release`](../skills/release/SKILL.md) skill, or your `/ship`) writes the `releases` row from the same source as the release-notes page and stamps `repo_commits.release` on every commit it carried, once the deploy is verified live. Each release-notes line that comes from a card records the card id, so the Demo can highlight it.

## 11. Agents plan and file cards too

Everything a developer does on the page, an agent can do from Claude Code, through the same server functions.

**R25.** **One write path.** The page and the agent commands call the same functions (`addCard`, `planCard`, `unplanCard`, `reorderCard`, `makeEntry`, `attachEvidence`), so plan kind, ranks and the release-commit rule live in one place. No script writes plan columns with raw SQL.

**R26.** **Agents act as their developer.** An agent's command authenticates as the developer running it (a personal token or the developer's session), and the database rules that allow a developer allow it. It does not use the service key, which bypasses row security; a second developer's machine should never need it.

**R27.** **Every change is logged with its actor** in the feedback loop's `bug_events`: `planned`, `unplanned`, `reordered`, `added`, `entry_made`, `evidence_added`, each with the person and, when an agent did it, the Claude session. The Details origin line and a card's history read this.

The commands (names are suggestions; avoid colliding with any student or product skills you already ship):

| Command | Does |
|---|---|
| `/file-card "<title>"` | Adds a card to the inbox with no owner, origin `hand`, through Claude Code. |
| `/plan-next-sprint` | Reads the inbox, open and carried cards, and each developer's last two sprints; proposes a ranked plan per developer with a one-line reason per card; writes it only after the developer approves. Cards it places before the sprint starts count as planned. |
| `/take <id>` | Marks the card in progress for the running developer and loads its context. `/fix-bug <id>` does the same for a widget report. |
| `/show-it <id>` | Films the card's clip and takes its after screenshots before the closing commit (section 12.3). |
| `/sprint-readout` | Writes the Overview as text: headline, per-developer lines, loose ends. |

**R28.** An agent may propose, but nothing reaches a plan without a person's approval in the session or a person's drag on the page. Adding to the inbox needs no approval, since the inbox is the backlog.

## 12. The demo is made when the work is committed

Nobody goes back after a sprint to record demos. The moment to make one is when the agent finishes the card: the app is running, the change is fresh, and the agent knows exactly what it did. So demo artifacts are produced **at commit time**, by a skill the agent runs and a hook that backs it up, and the Demo pane only displays what was made then. This draws on LawGrader's release reels, where `/build-spec` films a narrated clip of every visible change and `/ship` joins the clips into one video per release.

### 12.1 What the Demo region contains (the contract)

| Artifact | Made by | When | Shown for |
|---|---|---|---|
| **Diff** per commit, with a link to the commit on the code host | Commit recording (R19), no extra work | When the commit reaches main | Every card with commits, and Unplanned work |
| **Before** screenshot | The Feedback widget | When the report was filed | Widget reports |
| **After** screenshots, desktop and phone, of the card's page | The post-commit capture (R31), automatically | Right after a commit that closes a card | Cards with a page and a visible change |
| **Clip**: a 10 to 30 second video of the change, with captions and optional narration | [`/show-it`](#123-the-show-it-skill) (R30) | Just before the commit that closes the card | Cards with a visible change |
| **Live** screenshot from production | An agent after the deploy (R34), optional | After the release is live | Done cards with a page |
| **Release** line, release notes link, release video | The ship step (R24, R33) | At release | Done cards |

**R29.** The Demo pane shows only these artifacts, in this order: live status and Open it live; Shipped in (release line, notes link, release video); the clip; before and after (or live) screenshots side by side; What changed (diffs); What was asked. An artifact that does not exist is left out, with one quiet line saying what would make it ("No clip: run `/show-it <id>`"), never an empty frame.

### 12.2 Where artifacts live

**R35.** Artifacts are written locally to `.demos/<card>/` (gitignored), named by the commit they belong to (`<sha>-desktop.png`, `<sha>-phone.png`, `clip.mp4`, `clip.vtt`, `poster.jpg`, `demo.json`), then uploaded to a **private** storage bucket (`demos/<card>/...`) that only developers can read, with one `card_demos` row each:

| Column | Meaning |
|---|---|
| `card_id`, `sha` | The card, and the commit the artifact shows |
| `kind` | `clip` / `after_desktop` / `after_phone` / `live` |
| `path` | Storage path; the page signs a short-lived URL |
| `created_by`, `claude_session`, `created_at` | Who made it |
| `meta` | jsonb: route, viewport, duration, beats, narration text |

**R36.** Upload happens when the commit is pushed (the `pre-push` gate already runs; it uploads `.demos/` for the commits being pushed, best-effort, and never fails the push). So a second developer sees a built-but-not-live card's demo as soon as its commit is on main, not only after a release.

**R37.** Demos never contain a real user's data. Capture runs against the local stack with seed data, or against production signed in as a **fixture account** whose every visible row is demo data, with writes blocked after sign-in (LawGrader's `scripts/reel/fixtures.ts` is the reference: it refuses to film unless everything the account can see, read through its own access rules, is fixture data).

### 12.3 The show-it skill

**R30.** `/show-it <card>` is the agent's last step before the commit that closes a card with a visible change. Run with no card at the end of unplanned work, `/show-it` makes an **entry** instead: it asks for or writes a title, takes the commits this Claude session made since its last entry (by the `Claude-Session` trailer), and films and screenshots the same way. It:

1. Reads the card: its page, what was asked, the plan line.
2. Uses the agent's running dev server (the kit's `dev-port` hook assigns the port) or starts one.
3. Writes a short **beats** file: each beat is one action, one caption line (optionally voiced), and the control to highlight. The clip shows the change as the person who asked for it would use it, no longer than 30 seconds.
4. Films it, renders `clip.mp4` with captions and a poster frame, and takes the after screenshots at desktop and phone width.
5. Watches its own clip (or reads its frames) and refilms if a beat shows the wrong thing.
6. Writes `demo.json` and tells the user the path in one line, so they can watch it before the commit.

For the recorder, see [`DRIVING-THE-APP.md`](./DRIVING-THE-APP.md); LawGrader's `scripts/reel/` (`run.ts` films beats with Playwright, `episode.ts` times them into an episode, a Remotion studio renders it, `release.ts` joins a release) is a working implementation to copy from.

### 12.4 The commit hook

**R31.** A **post-commit** hook runs on every commit and does three things, all in the background so the commit returns at once:

- If the commit **closes a card** (`(bug <id>)` with no `Bug-Progress`) and changes files the project marks as visible (a configurable glob, for example `src/routes/**`, `src/components/**`, `*.css`), it takes the after screenshots of the card's page on the agent's dev server, if one is running, and saves them under `.demos/<card>/`. If no server is running it writes a one-line note to the hook log and skips.
- If that commit has no `clip.mp4` in `.demos/<card>/`, it prints one line: "No clip for <id>. Run `/show-it <id>` and amend nothing: the clip attaches to the card, not the commit." It never blocks a commit; a hotfix may have nothing to show.
- If the commit names no card, it takes no screenshots: the work is unplanned, and its demo comes from `/show-it` making an entry when the agent finishes it. Until then the commit shows under Other commits.

**R32.** The hook's capture and the skill share one capture module, so the screenshots look the same whichever made them.

### 12.5 At release

**R33.** The ship step joins the clips of every card the release carries into one **release video** (title card, then each clip with its card title), uploads it beside the release's notes, and links it from the release-notes page for developers. A release with no clips uploads nothing, and a failure here is reported and never fails the release (LawGrader's `reel:release` behaves this way).

**R34.** Optional: once the deploy is live, an agent signs in as a fixture account, opens each done card's page on production and saves a `live` screenshot. The Demo shows it in place of the local after screenshot, labelled "Live, <date>".

### 12.6 Skills this spec pairs with

| Skill | Status in the kit | Role |
|---|---|---|
| [`fix-bug`](../skills/fix-bug/SKILL.md) | ships | Takes a widget report, fixes it, closes it with the commit |
| [`release`](../skills/release/SKILL.md) | ships; extend | Writes `releases`, stamps commits, joins clips into the release video (R24, R33) |
| `show-it` | to write | Films the clip and takes the after screenshots before the closing commit (R30) |
| `take` | to write | Marks a card in progress for the running developer and loads its context |
| `file-card` | to write | Adds a card to the inbox through Claude Code |
| `plan-next-sprint` | to write | Proposes a ranked plan per developer, writes it on approval (R28) |
| `sprint-readout` | to write | The Overview as text, for a meeting or a channel |

## 13. What is deliberately left out

- Points, sizes, estimates, capacity. Every card counts as one.
- Status columns (Kanban to do / doing / done). Lists are priority; status is a chip and a grouping in Review.
- Goals per sprint, sprint numbers, a Close sprint button. Sprints roll over by themselves.
- An AI sweep that groups loose commits into proposed cards. The agent that did the work makes the entry with `/show-it`, which groups the commits better than a sweep can afterward. Add a sweep later if other commits pile up.
- Splitting unplanned commits into cards, and creating a card for each piece of unplanned work automatically. See section 16.
- A Shipped column in Review. It existed to catch commits on no card; Unplanned work catches them on the plan instead.

## 14. Build checklist

1. The developer grant, its capability function, and the Build rail item (R1 to R5).
2. Migration: the plan columns on `bug_reports`; `repo_commits`, `commit_cards`, `releases`; RLS that lets developers write plan columns and nobody else; reviewed by a human before it runs anywhere.
3. The sprint module: length, boundary, time zone, `sprintFor(moment)`, carried derivation; unit-tested across a daylight saving change (R6, R9, R10).
4. The one write path: `addCard`, `planCard`, `unplanCard`, `reorderCard`, `makeEntry`, `attachEvidence`, each writing `bug_events` (R12, R13, R25, R27).
5. Commit recording: the push webhook with signature check, the backfill command, the reference parser, the author map, the release-commit rule (R18 to R22).
6. The ship step writes `releases`, stamps commits, and records card ids on release lines (R24).
7. State derivation (R17).
8. Plan mode: inbox with tabs and program chips, + New card, the plan with drag and button equivalents, Details (R11 to R14).
9. Review mode: plan grouped by outcome, Overview, Demo, the Unplanned work stack, Present over cards and entries, breadcrumb, Esc, arrow keys, URLs (R11, R15, R16, R38).
10. Agent commands over the same functions, authenticated as the developer (R25 to R28).
11. Demo artifacts (section 12): the private bucket and `card_demos`; the shared capture module; `/show-it`; the post-commit capture and reminder with the project's visible-files glob; upload in `pre-push`; the release video in the ship step; the fixture-account guard (R29 to R37).

## 15. Test checklist

**Access**
- A non-developer admin has no Sprint item, gets a 403 from the page and a refusal from every write, including a hand-made request.
- A developer with no product role sees Sprint and nothing else extra.
- Impersonating a developer does not grant Sprint writes (impersonation is read-only).

**Plan**
- A card added with + New card is in the inbox, with no owner.
- Dragging onto the current sprint sets `added`; onto the next sprint sets `planned`; moving between developers keeps the kind.
- Taking a card off returns it to the inbox and keeps its commits.
- The same card opened from the inbox and from the plan renders identical Details.
- An open card from last sprint shows on this sprint as carried, below this sprint's cards, with no job having run.

**Commits**
- The webhook rejects a bad signature and writes nothing; the same push twice records once.
- `(bug X)` closes X; `Bug-Progress: (bug X)` names X without closing; a quoted id in the body does nothing.
- A commit naming no card and covered by no entry lands in its author's Other commits for the right sprint, including one made at 4:59 pm and one at 5:01 pm on the boundary day.
- `chore(release)` is recorded and never appears in Unplanned work or any count.
- `/show-it` on unplanned work makes one entry from exactly that session's commits since its previous entry; they leave Other commits and appear in the entry.
- Unplanned work never appears in Plan mode or in the inbox, and no control can plan or assign an entry.

**Review**
- The planned headline ignores added cards and unplanned entries.
- A done card's Demo has a working Open it live link, the release with its line highlighted, and the diff.
- A built card's Demo says it is not live and disables the link.
- Present steps through exactly the cards with something to show; Esc leaves Present, then returns to Overview; Back in the browser works.
- No control in Review changes owner, sprint, order or kind (check the network log while clicking everything).

**Demo artifacts**
- A commit that closes a card and changes a visible file leaves desktop and phone screenshots in `.demos/<card>/` within seconds, and the commit itself returns at once.
- The same commit with no dev server running skips capture, logs one line, and still commits.
- A closing commit with no clip prints the `/show-it` line once; a commit naming no card prints nothing.
- `/show-it` refuses to film a target that is neither the local stack nor a fixture account whose visible data is all fixture data.
- After `git push`, the artifacts are in the private bucket and a second developer sees them in Demo; a failed upload does not fail the push.
- A non-developer cannot read a demo file, even with its path.
- The ship step's release video contains each clip in the release once, and a release with no clips uploads nothing.

**Agents**
- An agent command with no developer identity is refused.
- A plan proposed by an agent writes nothing until approved.
- Every agent write appears in `bug_events` with the person and the session.

## 16. Considered and rejected

| Option | Why not |
|---|---|
| A sprints table | A sprint is its end date; rollover derived on read needs no job and cannot drift. |
| Kanban columns by status | Lists are priority; status is a chip in Plan and a grouping in Review. |
| Developers side by side as columns | Leaves no room for the card on click, which is what you want. |
| One rule for both modes ("a card looks the same everywhere") | Plan and Review have different jobs. In Plan, a card is a request to decide on; in Review it is a demo of the result. Holding Review to Plan's rule made the Demo a copy of Details (lesson L1). |
| Review with three columns (a Shipped rail of releases and commits) | Its job was catching commits on no card. Unplanned work does that on the plan, so the third column added reading and no information. |
| Creating a card when a session starts work on no card | Sessions are often abandoned; the plan filled with cards for work that never happened (lesson L4). |
| Choosing an owner when adding a card | Adding and assigning are separate decisions; the inbox is where unassigned work waits. |
| Recording commits in the local post-commit hook | Misses other machines; records shas that change on rebase or are never pushed. |
| An AI sweep that proposes cards for loose commits | The agent that did the work groups it better with `/show-it` at the moment it finishes. Kept as a later option. |
| Split out: turning chosen unplanned commits into a card | Makes a person sort commits after the fact, and turns done work into cards that carry plan machinery (state, owner, rank, reporter) they do not need. |
| A card for each piece of unplanned work, created automatically | Agents commit constantly (one LawGrader sprint: about 35 sessions, 194 commits), so this makes dozens of cards nobody chose, crowding the plan and the counts. A wrong grouping becomes a wrong card. Entries in one stack give each piece the same demo without any of that. |
| Counting added work or unplanned entries toward the planned total | It hides the scope change the review exists to show. |
| Points, sizes, goals, sprint numbers, a Close sprint button | Noise for a small team; tried and dropped in the first version. |

## 17. Lessons from the first version

- **L1. Scope every rule to a mode.** "A card looks the same everywhere" was right for Plan and wrong for Review. Write each rule with the mode it belongs to, and check a new rule against both modes before applying it to both.
- **L2. Busy is a failure, not a style.** The first version's inbox had seven filters, Review had four tabs on its left rail, and the overview had seven sections. The team said it was too busy to read. Every element in this version earns its place by answering the mode's one question.
- **L3. Always a way back.** In the first version, clicking into a card from the overview left no way back without a refresh. The breadcrumb, Esc, and URLs that the Back button understands are required, not polish.
- **L4. The commit is the evidence, not the session.** "Create a card when a session starts unplanned work" made every abandoned exploration a card. Waiting for the first commit keeps the plan clean, and the agent's own `/show-it` at the end of the work turns those commits into an entry with a demo, so nothing is lost.
- **L6. Done work does not need to be a card.** A card exists to be decided on. Work nobody chose and that is already finished needs a demo, not a row in the plan; one stack per developer gives it that.
- **L5. Show the release.** In agentic development, what shipped in which release is hard to reconstruct a week later. The Demo shows the release, links its notes and highlights the card's line, so the review and the release notes tell the same story.

## 17a. Notes from the first build (strategy.byu.edu, 2026-11-12)

- **Commit grammar.** The app's existing hook reads `(bug <id>)` in the subject, and a `Bug-Progress:` trailer turns subject references into mentions; the parser accepts that and the spec's `Bug-Progress: (bug <id>)` form. Pick one grammar per app and parse it in one function.
- **Diffs are stored with the commit.** A push webhook carries file lists but no diffs or line counts, so the webhook records the commit and the backfill (run by the ship step) fills in per-file diffs, trimmed, so the Demo needs no code-host token at read time.
- **A real 403.** A streamed page has already sent 200 by the time a layout refuses; the refusal belongs in middleware (or equivalent) for the page's own path, with the layout and every write checking again.
- **R26 with personal tokens.** A developer makes a token on the Sprint page (shown once, only its hash stored). The agent commands trade it at a server route for a one-hour sign-in as that developer, signed with the project's JWT secret, so every write runs under the developer's own row rules and no developer's machine needs the service key. Running the app itself locally still does, until there is a staging database.
- **R37 without a staging database.** Capture refuses any target that is not a local dev server; a local server still reads live data, so the demo bucket is private to developers and clips are filmed on pages whose visible rows are the developer's own work.

## 18. Open questions

| # | Question | Recommended default |
|---|---|---|
| Q1 | Which mode opens first? | Plan during the sprint; Review on the last day of a sprint and in the meeting. A team that meets weekly may prefer Review always. |
| Q2 | Agent sessions that commit under the lead's identity put all agent work in the lead's Unplanned work. Fix it? | Show it as it is at first. If the counts mislead, record the session's developer in a commit trailer and map by that before the author email. |
| Q3 | Should a reporter hear when their card is planned, or only when it ships? | Only when it ships (the feedback loop's rule), to avoid promising dates. |
| Q4 | Do non-developer admins see Sprint read-only? | No at first. Revisit if they keep asking what is coming. |
| Q5 | Does the app need a staging database before a second developer starts? | Yes if that developer will touch data pages; see [`STAGING-TWIN-SPEC.md`](./STAGING-TWIN-SPEC.md). |
| Q6 | Should the commit hook film the clip itself, instead of reminding the agent to run `/show-it`? | No: a good clip needs beats written by an agent that knows what changed, and filming takes 30 to 90 seconds. The hook takes screenshots (seconds, no judgment) and reminds; the skill films. Revisit if agents skip `/show-it`. |
| Q7 | One clip per card, or per commit? | Per card, made before the closing commit. Progress commits get screenshots only. A card reopened and closed again gets a second clip; Demo shows the newest. |
| Q8 | Narrated or captions only? | Captions always; a voice is optional per project (LawGrader voices its reels). Narration costs a voice API call and a check that the take matches the text. |
| Q9 | Who sees the release video? | Developers first, as LawGrader does for its super admins. Showing it to every user on the release-notes page is a separate decision per app. |
| Q10 | How does the hook find the card's page? | The card's `route` (from the report, or the Page field of a card added by hand). A card with no route gets no automatic screenshots. |
| Q11 | Does a card or entry that is built but not shipped show its clip in Review? | **Decided for the first build (2026-11-12): lenient.** The clip and screenshots show as soon as they exist, labelled "Not live yet: filmed on a local build", and Open it live stays disabled until a release carries the card. The strict alternative (status only until it ships) remains reasonable for a team that demos only shipped work. |
