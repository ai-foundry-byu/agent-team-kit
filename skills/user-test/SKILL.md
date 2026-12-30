---
name: user-test
description: Send agents to use the app as specific people, each with a real job to finish, then confirm, fix and retest what they find. Learns who the app is for, proposes 3 to 5 personas for approval, gives each its own browser and its own copy of the data, and returns one ranked list. The first run in a project works out who its users are and saves that. Use when the user says "/user-test", "send out personas", "UAT", "test this as real users", "pretend you're a <user>", "have someone try to break it", "user acceptance test", or wants the app hardened before a demo or a release. For one critic judging one flow against the code, use ux-critique. For crashes and 404s, use the crawlers.
---

# user-test, agents that use the app as its users

A persona used to be a slide: a stock photo, a name, some facts and a goal. Here a persona is an agent
that opens the app, tries to get that person's job done, and reports where it got stuck. The description
still matters, because it decides what the agent notices. The difference is that the persona now does
something, and can do it again after every fix.

This is user testing done by agents. It is not QA, which checks the app against its spec, and it is not
user acceptance testing, which is the client's own people signing off. Run it before asking for that sign-off.

| | [`ux-critique`](../ux-critique/SKILL.md) | `user-test` |
|---|---|---|
| Who | One critic | Three to five different people |
| Reads the code first | Yes, to predict what should happen | No, so it knows only what the screen says |
| Asks | Does this flow match what it should do? | Can this person finish their job? |
| Best at | A close look at one flow | Finding what nobody on the team thought to try |

## What the user can type

The command alone is enough. Anything after it narrows the run; never require it.

| Typed | What to do |
|---|---|
| `/user-test` | Work out the users if this is the first run, then propose people for whatever changed most recently |
| `/user-test the new checkout` | Only the people who touch that part |
| `/user-test a nurse on her phone and a skeptical pharmacist` | Use those people. Suggest at most one more |
| `/user-test before Monday's demo` | The path the demo will follow, and what would embarrass the presenter |
| `/user-test again` | The same people as last time, to check the fixes, plus one new person |
| `/user-test who` | Steps 1 and 2 only: show or update the user types and send nobody |

## 1. Learn who uses this app

Look for `personas/USERS.md` in the project.

**If it is missing, this is the first run.** Work out the users before inventing any people:

1. **Understand the app.** Read the README, CLAUDE.md, any brief or call notes, and project memory. Then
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

- **A separate copy of the data for each persona.** Never production, and never the copy a client is
  using. See [`DISPOSABLE-ENVIRONMENT.md`](../../docs/DISPOSABLE-ENVIRONMENT.md).
- **A browser each can drive** across several commands, with screenshots it can look at. See
  [`DRIVING-THE-APP.md`](../../docs/DRIVING-THE-APP.md).
- **Outward actions off**: no real messages, payments or paid lookups.
- **Known gaps listed**, so nobody reports them.

Copy [`BRIEF.md`](./BRIEF.md) into a scratch folder and fill it in. Every persona reads this one file;
its own prompt is then only its card and its tasks.

Try the brief yourself first: open the app the way it says and take one screenshot. A broken driver wastes
every agent at once.

## 4. Send them

Launch them together as background agents that start fresh, not as forks: a fork has seen how the app was
built and is no longer a new user. Run three to five at a time. Each one runs a browser, so use fewer if
the computer is struggling.

They only test. They do not edit code, commit, deploy or start other agents.

## 5. Confirm before fixing

A persona's report is a lead, not a fact. It can misread a screenshot, or its own script can click the wrong thing.

1. Merge the reports and join duplicates. Two personas stuck in the same place is strong evidence.
2. Reproduce every serious one yourself. Drop what you cannot reproduce, and say so.
3. Rank: **stops the job or is unsafe**, then **wrong facts**, then **costs time**, then **polish**.
4. Show the user one list: what happened, to whom, and your proposed fix. Lead with whether each person
   finished their job.
5. Mark points that need a real expert (medical, legal, engineering, the client's own rules) as questions,
   not bugs.

Fix what is clearly broken. Ask before changing how the product is meant to work. If the project has the
[feedback loop](../../docs/FEEDBACK-LOOP-SPEC.md), file the findings there with `source: persona`.

## 6. Send them back

- Add a check for each serious bug, one that fails without the fix.
- Send **the same person** through the same job, to see that the fix works for them.
- Send **one new person** who has not seen it, to find what the fix broke.

Stop when everyone finishes their job and new reports hold only polish. Tell the user what was not tested.

## What it cannot tell you

These are not real users. An agent can show that a job cannot be finished, a number is wrong or a label
makes no sense. It cannot show that anyone wants the product, will pay for it, or will keep using it. It
is also more patient than people are, so something it calls "a little confusing" may lose a real person.
Use personas to clear out the obvious problems, so that time with real users goes to what only they can
tell you.

## Learn from each run

Before closing, add to `personas/USERS.md`: which people found something nobody else did, which found
nothing new, any user type the run showed was missing, and findings the user said were intended. The next
run starts from that.
