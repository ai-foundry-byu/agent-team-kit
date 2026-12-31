---
name: learn-field
description: Learn an unfamiliar field from first principles before building in it. Rides one real case from start to finish (as the thing that moves, then as the people, then as the data), maps seven areas (work, people, money, rules, information, alternatives, failure), studies the products that already do this (demos, help pages, reviews, prices), tests whether the agents really know it, names the hardest part, and saves it all to field/FIELD.md for every later agent to read. Use at the start of a project or after a first client call, or when the user says "/learn-field", "teach me this industry", "learn the domain", "ride the process", "be a fly on the wall", "what are we missing about this field", or "do we know enough to build". For the screens of an app, use ride or mockup. For testing a built app, use user-test.
---

# learn-field, know the work before building for it

**Before this:** a first call, or nothing. `initial-build` runs this by itself.
**After this:** the rest of `initial-build`. On an app that is already running, `mockup` or `spec`.

The user does not have to know the whole field. They have to ask questions that cover it and notice a bad
answer. This skill does the research, checks it, and teaches the user the part they need. It produces one
file, `field/FIELD.md`, that every later agent reads before it builds.

## What the user can type

The command alone is enough.

| Typed | What to do |
|---|---|
| `/learn-field` | Work out the field from the project's files, then do all the steps |
| `/learn-field independent bike shops` | The same, for the field named |
| `/learn-field ride a repair from drop-off to pickup` | Step 2 for that case, then update the map |
| `/learn-field rules` | One area only, in more depth |
| `/learn-field competitors` | Step 4 only: the competitor deep dive, or an update of it |
| `/learn-field quick` | Everything except the deep dive. List the competitors and stop there |
| `/learn-field quiz me` | Ask the user five questions a practitioner could answer, one at a time, and explain what they miss |
| `/learn-field again` | Read what is new since the file's date and update what changed |

## 1. Start from what is already here

Read the call transcript, the brief, notes, client documents and any existing `field/FIELD.md`. Make the
map in step 3 with what they already answer. Mark each entry **known** (with its source), **guess** or
**blank**. Tell the user in a few lines which field this is, which case you will ride, and which areas are
thin. Then keep going; this is reading, so it needs no approval.

Follow the project's confidentiality rules. If the client is confidential, their name and facts stay out of
web searches: search for the field, never for them.

**If an app already exists,** the client's or yours, it is a source too. Use it as each kind of person before
you read its code. Its fields and exceptions are answers somebody already worked out: ask why each odd one is
there. Where the app and the client disagree about how the work goes, write down both, and ask.

## 2. Ride one case, start to finish

In *The Magic School Bus*, a class learns how something works by going through it. Do that here. Choose one
ordinary case and follow it from before it exists until nobody has to think about it again.

Ride it three times:

1. **As the thing that moves**: the order, the patient's request, the dollar, the bicycle.
2. **As each person** it reaches: what they see, know, decide and worry about.
3. **As the data**: where it is typed, copied, stored, changed and lost, down to the field on the screen.

At every stop, answer:

- Where am I, and who or what has me?
- What happens to me here, and why does it have to happen?
- What gets written down, and where?
- What am I waiting for, and how long?
- What could go wrong, and who would notice?

Ask "why" until the answer is a basic fact: a physical limit, a law, a payment, or something a person needs.
"It has always been done this way" is a finding, because that step might be removed.

Write each stop as one numbered line, in the present tense, with a source or a **guess** mark. **Never
invent a stop to make the story smooth.** A gap in the ride is a question for the client. Do not stop at
the edge of the software: most trouble is where one person or system hands off to another.

Then ride one hard case: wrong, late, urgent, cancelled or disputed.

## 3. Map the seven areas

The ride goes deep on one path. The map catches what that path never passed.

| Area | Question |
|---|---|
| **Work** | What happens, step by step, from start to finish? |
| **People** | Who does it, receives it, approves it, or is harmed if it fails? |
| **Money** | Who pays whom, when, and why? |
| **Rules** | What do laws, contracts and professional standards require? |
| **Information** | What records exist, and where do they come from? |
| **Alternatives** | What do people use today, and why isn't it enough? |
| **Failure** | What goes wrong, how often, and what does it cost? |

The areas overlap, and that is fine. The aim is no large gaps. Finish by asking what a person with twenty
years in this field would say is missing, and add an area if this field needs one.

**Use agents only for thin areas.** Do the reading yourself when one or two searches will do. Otherwise
send one agent per thin area, four at most without asking the user. Each gets the ride, its one question,
and these rules:

- Every claim has a source someone can open, saved with the [`receipts`](../receipts/SKILL.md) skill and cited
  by its number. Prefer the original: the statute, the form, the price list, a
  practitioner's own account.
- Rules carry their place and date. Laws differ by state and change.
- Separate fact, someone's opinion, and your own inference.
- Say what you could not find.
- Under 500 words, no introduction.

## 4. Study what already exists

**Do this every time,** unless the user typed `quick` or `field/COMPETITORS.md` is less than three months old. Follow
[`competitors.md`](./competitors.md): find 10 to 20 products, study five closely (use them, watch their demos,
read their help pages and at least 30 reviews), and compare. It produces `field/COMPETITORS.md`, a brief with
pictures of the real products, and the receipts behind it.

It can run while you do the check below. It takes longer than the rest of this skill, so give the user the
ride and the map first and bring this when it is done. **Nobody picks the first thing to build until it is
back**, because it may show that the thing already exists.

Put what it finds into the map: "Alternatives" gets the short version, and a field or step that every product
has and the ride does not is a gap in the ride.

## 5. Check that the agents really know it

A fluent answer can be wrong. Test it four ways:

1. **Open the sources** behind the claims the project depends on. Fix or remove what they do not support.
2. **Look for contradictions** between areas, and between the research and what the client said. The client
   is usually right about their own shop, and may be wrong about the law.
3. **Send the hard case** through the finished map. Where it gets stuck, something is missing.
4. **Test a fresh agent.** Write eight questions a new employee would have to answer in the first month,
   with the answers you expect. Give a new agent only `FIELD.md` and the questions. Every miss is a gap in
   the file, because this is what the building agents will read. Fix the file, then ask those again.

Law, medicine, money and safety need a real expert before anyone relies on them. List those as questions.

## 6. Name the hard part

A complete map tempts people to build all of it. Rank instead. Ask: **which one of these, if it does not
work, makes the rest pointless?** Name it, say why, and suggest the smallest real test of it. Then name what
can be simulated or left out for now.

## 7. Save it and teach it

Write `field/FIELD.md`, short enough to read in ten minutes, in this order: the hard part; the ride; the hard
case; the map; the words of the field, each in one plain line; open questions for the client; sources; the
date. Put long research in `field/notes/`, and the proof in
`receipts/`. If the repository is public or shared more widely than the
client allows, save it in the project's private folder instead.

Add one line to the project's CLAUDE.md: "Read `field/FIELD.md` before designing or building." Without it,
later agents will not know the file exists.

Then teach the user, in the chat, in this order:

1. The ride, in about ten short plain lines.
2. The five words they will hear most, explained.
3. The hard part, and why.
4. **Three to five questions to ask the client**, most important first.
5. What already exists: the closest product, what people hate about all of them, and whether this should be
   built at all.
6. What is still a guess.

Offer `/learn-field quiz me`. The user is ready to build when they can tell the ride back in their own words.

## What it cannot do

It learns what is written down. Much of any job is not: the shortcut, the person everyone calls, the step
people skip. Watching one real person do the work for an hour will teach what this cannot. Use the ride to
know what to look for when you get there.
