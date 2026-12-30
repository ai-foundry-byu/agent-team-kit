---
name: personas
description: Send agents to use the app as specific people, each with a real job to finish, then confirm, fix and retest what they find. Proposes 3 to 5 personas for approval, gives each its own browser and its own copy of the data, and returns one ranked list. Use when the user says "/personas", "send out personas", "test this as real users", "pretend you're a <user>", "have someone try to break it", "user acceptance test", or wants the app hardened before a demo or a release. For one critic judging one flow against the code, use ux-critique. For crashes and 404s, use the crawlers.
---

# personas, users that use the app

A persona used to be a slide: a stock photo, a name, some facts and a goal. Here a persona is an agent
that opens the app, tries to get that person's job done, and reports where it got stuck. The description
still matters, because it decides what the agent notices. The difference is that the persona now does
something, and can do it again after every fix.

| | [`ux-critique`](../ux-critique/SKILL.md) | `personas` |
|---|---|---|
| Who | One critic | Three to five different people |
| Reads the code first | Yes, to predict what should happen | No, so it knows only what the screen says |
| Asks | Does this flow match what it should do? | Can this person finish their job? |
| Best at | A close look at one flow | Finding what nobody on the team thought to try |

## 1. Choose the people

Read the brief, the call notes and the app's roles. Propose 3 to 5 people in a short table (who, device,
job, why this person), and **wait for the user's OK**. The user usually knows someone you missed.

Pick people who differ in what they know and what they fear. Two similar personas find the same things.
Cover these before adding a second of any kind:

- **The daily user**, busy and interrupted, who wants the fewest steps.
- **The reluctant user**, new to it or uneasy with technology, who reads every word.
- **The person on the other side**, who receives what the first one sends: the customer, the approver, the driver.
- **The expert who checks facts**, who compares numbers, words and rules with a source and does the sums.
- **The one who tries to break it**: double taps, the Back button, two tabs, nonsense input, other people's records.

Write each one as a card. Save the cards in the project's `personas/` folder so the same people can come
back next release.

    Name, age, role:     June, 71, treasurer of a small choir
    Device:              older small phone, larger text turned on
    Knows / doesn't:     knows her members; has never used a dues app
    Afraid of:           charging someone twice
    Came to do today:    find who has not paid, remind them, record one check
    Also try:            undo a payment entered by mistake; read a receipt aloud

"Came to do today" matters most. Give outcomes ("find who has not paid"), never clicks ("open the Members
tab"), because finding the way is part of the test. Include one thing going wrong: a mistake to undo, a
late arrival, a lost connection.

## 2. Prepare a safe place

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

## 3. Send them

Launch them together as background agents that start fresh, not as forks: a fork has seen how the app was
built and is no longer a new user. Run three to five at a time. Each one runs a browser, so use fewer if
the computer is struggling.

They only test. They do not edit code, commit, deploy or start other agents.

## 4. Confirm before fixing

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

## 5. Send them back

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
