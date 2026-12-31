---
name: user-test
description: Send agents to use the app as specific people, each with a real job to finish, then confirm what they find, fix the clear problems without asking, retest, and report. Learns who the app is for, proposes 3 to 5 personas for approval, gives each its own browser and its own copy of the data, and ends with a private report page: decisions for the user with screenshots, and what was fixed. The first run in a project works out who its users are and saves that. Use when the user says "/user-test", "send out personas", "UAT", "test this as real users", "pretend you're a <user>", "have someone try to break it", "user acceptance test", or wants the app hardened before a demo or a release. Can also send one critic to judge a single flow step by step ("walk me through X and critique it", "UX review", "does this flow make sense"). For crashes and 404s, use the crawlers.
---

# user-test, agents that use the app as its users

**Before this:** a version that runs. `initial-build` runs this near its end.
**After this:** `handoff` the first time. Later, `fix-bug` for what it finds.

A persona used to be a slide: a stock photo, a name, some facts and a goal. Here a persona is an agent
that opens the app, tries to get that person's job done, and reports where it got stuck. The description
still matters, because it decides what the agent notices. The difference is that the persona now does
something, and can do it again after every fix.

This is user testing done by agents. It is not QA, which checks the app against its spec, and it is not
user acceptance testing, which is the client's own people signing off. Run it before asking for that sign-off.

It can also send **one critic** for a close look at one flow. Everyone else judges the app knowing only what the
screen says. The critic reads the code first, so it also catches a step that does something other than what the
code or the screen promises.

## What the user can type

The command alone is enough. Anything after it narrows the run; never require it.

| Typed | What to do |
|---|---|
| `/user-test` | Work out the users if this is the first run, then propose people for whatever changed most recently |
| `/user-test the new checkout` | Only the people who touch that part |
| `/user-test a nurse on her phone and a skeptical pharmacist` | Use those people. Suggest at most one more |
| `/user-test critique the checkout` | One critic, step by step through that flow. No people to approve, so start at once |
| `/user-test before Monday's demo` | The path the demo will follow, and what would embarrass the presenter |
| `/user-test again` | The same people as last time, to check the fixes, plus one new person |
| `/user-test who` | Steps 1 and 2 only: show or update the user types and send nobody |

## 1. Learn who uses this app

Look for `personas/USERS.md` in the project.

**If it is missing, this is the first run.** Work out the users before inventing any people:

1. **Understand the app.** Read `field/FIELD.md` if there is one, the README, CLAUDE.md, any brief or call notes, and project memory. Then
   look at what the app itself says about its users: sign-in roles and permissions, menus per role, who
   gets each message, and which records belong to whom. Open it and look, if it runs.
2. **Say it back in three sentences**: what the app is for, who it serves, and what goes wrong for them
   if it fails.
3. **List the user types**, by the job they come to do, not by age or job title. For each: what they need
   to finish, how often, on what device, what a mistake costs them, and **where you learned it** (file,
   quote or screen). Mark anything you inferred as a guess.
4. **Look for who is missing.** Who receives what someone else sends? Who approves, pays, supports or
   inspects? Who never signs in but is affected? Who is only there on the first day, or when something
   goes wrong?
5. **Question your own list.** Which types would do the same things, and should be one? Which did you add
   only because apps usually have them? Which guess would change the test most if it is wrong?
6. **Show the user** the three sentences, the list, and at most three questions about the guesses that
   matter. Wait for the answer, then save it all to `personas/USERS.md` with the date.

**If it exists,** read it, then check what changed since its date (commits, new roles, new screens, new
notes). Propose changes to it only if something did. Do not redo the work.

## 2. Choose the people for this run

Decide what this run is for: a demo, a release, one new feature, or a first look. Choose the user types
it touches, and propose 3 to 5 people in a short table (who, user type, device, job, why this person).
Say which user types are left out this time. **Wait for the user's OK.** On a first run, ask this and the
questions above together, so there is one stop, not two.

Pick people who differ in what they know and what they fear. Two similar personas find the same things.
User types say who the app is for; these ways of using it are what make a test find something. Spread
them across the people you choose:

- **The daily user**, busy and interrupted, who wants the fewest steps.
- **The reluctant user**, new to it or uneasy with technology, who reads every word.
- **The person on the other side**, who receives what the first one sends: the customer, the approver, the driver.
- **The expert who checks facts**, who compares numbers, words and rules with a source and does the sums.
- **The one who tries to break it**: double taps, the Back button, two tabs, nonsense input, other people's records.

**The critic** is the exception to reading no code. Send one when the user asks for it, or beside the people when one flow
matters most. It needs no card. Its brief says: read the code behind each screen of this flow, and "Already intended"
in `personas/USERS.md`. Then at every step write what should happen, take one action, look, and compare. Report only a
real difference, or a next step a person would not find. Give the file where the fix probably belongs.

Write each one as a card. Save the cards beside `USERS.md` in the project's `personas/` folder so
the same people can come back next release.

    Name, age, role:     June, 71, treasurer of a small choir
    Device:              older small phone, larger text turned on
    Knows / doesn't:     knows her members; has never used a dues app
    Afraid of:           charging someone twice
    Came to do today:    find who has not paid, remind them, record one check
    Also try:            undo a payment entered by mistake; read a receipt aloud

"Came to do today" matters most. Give outcomes ("find who has not paid"), never clicks ("open the Members
tab"), because finding the way is part of the test. Include one thing going wrong: a mistake to undo, a
late arrival, a lost connection.

## 3. Prepare a safe place

**Choose from the project, then say what you chose.** Work these out yourself and put them in the same
message as the people, so the user can change any of them in a word. What the user types, or what
`personas/USERS.md` says from last time, beats the default.

| Choice | Default | Change it when |
|---|---|---|
| Where | The local app with a test database | Phones, speed or hosting matter: a preview or staging address. A demo with no real users: the live address, in its own copy of the data |
| Demo mode, if the app has one | Its data and cast, with a world for each persona | The first sign-up, or the empty first day, is the test |
| Accounts | New synthetic accounts, one or more per user type | A persona should arrive with no account and sign up |
| Data | A lot, and realistic: months of history, long names, empty and overdue cases | The empty first day is the test |
| Outside services and AI answers | Real ones, on test keys. A stand-in that always gives the same answer makes people report things that are not true | The cost or the wait is too high. Then list each stand-in as a known gap |
| Browser | Playwright, hidden, Chromium | iPhone users matter: `"browser": "webkit"`. The user wants to watch: `"show": true` |
| Screen | The device on each persona's card | |
| Sharing | A separate copy of the data for each | Two people working together is the test |

**The one rule with no override: never real users' data.** A persona can email someone, charge someone or
change shared records. A local app is often connected to the production database, so "it is on localhost"
proves nothing. Read which database the running app uses and confirm it is the test one. If you cannot
tell, stop and ask. If no test copy exists, offer to make one
([`DISPOSABLE-ENVIRONMENT.md`](../../docs/DISPOSABLE-ENVIRONMENT.md)).

**Create accounts and data freely.** In the test copy, do not ask first: make as many accounts and records
as the people need, through a seed script that is safe to run again. Simple passwords are fine
(`synthetic-june-1`), and they can appear in the brief, `run.json` and the conversation, because they open
nothing real. Two limits: addresses must not reach a person (`june@example.test`), and these accounts must
never exist in production. Real keys and real people's passwords are still secrets.

**Google sign-in, emailed links and two-factor codes stop an agent.** In the test copy only, turn on email
and password for the synthetic accounts, or have a script create the session. Test the real sign-in once,
separately, with the user.

**The browser.** [`browser.mjs`](./browser.mjs) gives each persona its own signed-out Playwright browser, all
at once. It signs in, reports page errors, and blocks opening pages or sending data outside the addresses
you allow. That guard covers the browser only: messages and charges sent by the app's server must be off
in the test copy. Usage and `run.json` are in the comment at the top of the file.

Playwright runs a real browser with real clicks, so layout, forms, errors and speed are what a person would
get. It does not show how scrolling and animation feel, or how a real iPhone handles its keyboard, camera
and notifications. Check those once on a real phone. Use Claude in Chrome only when the job needs the
user's own signed-in browser: its personas would share one session and could reach real accounts.

**List the known gaps**, so nobody reports them.

Copy [`BRIEF.md`](./BRIEF.md) into a scratch folder and fill it in. Every persona reads this one file;
its own prompt is then only its card and its tasks.

Try the brief yourself first: open the app the way it says and take one screenshot. A broken driver wastes
every agent at once.

## 4. Send them

Launch them together as background agents that start fresh, not as forks: a fork has seen how the app was
built and is no longer a new user. Run three to five at a time. Each one runs a browser, so use fewer if
the computer is struggling.

They only test. They do not edit code, commit, deploy or start other agents.

## 5. Confirm, then fix what is clear

After the user approves the people, do not stop again until the report is ready.

A persona's report is a lead, not a fact. It can misread a screenshot, or its own script can click the wrong
thing. Merge the reports, join duplicates, and reproduce each finding you plan to fix or ask about. Then
sort every one:

| | What belongs here | What to do |
|---|---|---|
| **Fix** | Wrong on any reading, with one sensible repair: an error, a dead button, lost work, a wrong sum, hidden or overlapping text, a typo, a broken link, a missing confirmation, a rule the app states but does not enforce | Fix it now, without asking |
| **Ask** | A reasonable owner might say no: a changed workflow, policy, price or permission; something removed; new scope; a matter of taste; client or expert facts (medical, legal, engineering); two good repairs | Leave it alone. Report it with a screenshot and your suggestion |
| **Drop** | You could not reproduce it, it is a known gap, or the user already said it is intended | List the ones you could not reproduce |

If you are unsure between Fix and Ask, it is Ask. A finding can be split: fix the crash, ask about the rule.

While fixing:

- Take a **before** picture first, and an **after** picture from the same screen.
- Start with what stops a job or is unsafe, then wrong facts, then lost time, then polish.
- Keep each fix small and commit it by itself, so any one can be undone. Commit only your own changes.
- Add a check for each serious bug, one that fails without the fix. Run the project's tests.
- Never push, deploy, change production data or run a production migration. Those stay the user's call,
  even when the fix is obvious.
- If a repair fails or grows large, undo it and report the problem as still broken.

If the project has the [feedback loop](../../docs/FEEDBACK-LOOP-SPEC.md), file the findings there with
`source: persona`.

**In a project that works by pull request,** make these fixes on a branch, and send them with `/open-pr` when the user has seen
the report. If a fix touches a table or a permission, use the [`database`](../database/SKILL.md) skill.

## 6. Send them back

- Send **the same person** through the same job, to see that the fix works for them.
- Send **one new person** who has not seen it, to find what the fixes broke.

Sort and fix what they find the same way. Stop when nothing clear is left to fix, or after two rounds;
report whatever remains.

## 7. Report

Always end with one report page, even when nothing was found. Write `findings.json` and its pictures in
`personas/reports/<date>/` inside the project, and build the page there with [`report.mjs`](./report.mjs)
(the format is in the comment at its top):

    node <path>/report.mjs personas/reports/<date>/findings.json personas/reports/<date>/report

Add `personas/reports` to `.gitignore`, and to the host's ignore file (`.vercelignore`) if there is one. Do not
build it in a scratch folder: the answers the user pastes back name each picture by its full path, and scratch
folders get cleared.

The page is **one flat table per tab**: To decide, Still broken, Fixed, Testers and Notes. A decision's row has
the suggestion, who it is for, its size and the two answer buttons, so most can be answered without opening
anything. Clicking a row opens a drawer with what happened, why it needs the user, a note box and the pictures.
Any number of drawers can be open. Each table has search, filters, sortable columns and a count.

Because the row is what gets read, write each `title` and `suggest` to make sense on its own, and put the main
point of `suggest` in its first ten words. Keep `summary` to two sentences, so the table starts near the top.
`size` is your estimate of the work: None, Small, Medium or Large. List fixes with the most important first.

Look at the page once. Then publish the folder as a **private Claude artifact**, `index.html` and its
pictures together, and give the user the link. If there is no artifact tool, or the project's
confidentiality rules do not allow it, open the local file instead and say why. Pictures must show
synthetic data only. Then put the artifact's address in `findings.json` as `link`, rebuild, and update the
artifact, so that pasted answers lead back to it.

**The buttons.** Every decision has **Approve** and **Decline**. When a decision is not something to build,
such as a question for the client, set its `yes` and `no` labels to say what happens ("Ask them", "Skip").
Keep them to two words. Write each `happened` and `suggest` so that it can be built from the pasted text
alone: name the screen, the people it affects and what should change.

**Copy all**, in the bar at the bottom, copies the answers as one message: approved items in full with the
user's notes and picture paths, declined items, notes that need an answer, and what was left unanswered.
Answers are saved in that browser as the user goes, by title, so keep the titles when you update the page.

In the chat, write a few lines: how many were fixed, the decisions by number with your suggestion for each,
that the fixes are committed but not pushed or deployed, and the link.

**When the answers come back**, pasted or by number:

1. Read the pictures for the approved items, then build them, one commit and one check each.
2. Leave declined items alone, and list them in `personas/USERS.md` as declined so the next run does not
   suggest them again.
3. Answer any note on an undecided item before building it.
4. Update the same page: built items move to Fixed with before and after pictures, and the rest stay.
   Do not push or deploy unless the user says so.

## What it cannot tell you

**It is a list to judge, not a pass or fail.** Two runs will not find exactly the same things.

These are not real users. An agent can show that a job cannot be finished, a number is wrong or a label
makes no sense. It cannot show that anyone wants the product, will pay for it, or will keep using it. It
is also more patient than people are, so something it calls "a little confusing" may lose a real person.
Use personas to clear out the obvious problems, so that time with real users goes to what only they can
tell you.

## Learn from each run

Before closing, add to `personas/USERS.md`: which people found something nobody else did, which found
nothing new, any user type the run showed was missing, and the choices that worked (where, accounts, seed command,
browser). The next run starts from that.

Keep one list there called **"Already intended"**: each finding the user said was meant to be that way, with **their reason**. The
reason is what lets a later run judge a new case. Every brief copies this list into "Already known". If the project has an older
`taste.md`, move its lines here.
