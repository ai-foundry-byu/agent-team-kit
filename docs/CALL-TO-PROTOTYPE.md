# From a first call to a live prototype

How one person directing agents can go from a client's first call to a working prototype in about a day. It
was written after three projects built this way, and it includes what went wrong on them.

**The idea.** You do not need to know the field when you start. You need questions that cover it, agents
that have really learned it, and enough understanding of your own to notice a bad answer. Agents do the
research and the building. You decide what matters, who it is for, what is good enough, and when to stop.

[`/initial-build`](../skills/initial-build/SKILL.md) runs this method, and adds the standard features (sign-in,
synthetic data, feedback, release notes, demo mode) at the right moments. This page assumes a new app. For an
app that already exists, start with [`NEW-OR-EXISTING.md`](./NEW-OR-EXISTING.md).

## Three ways of thinking

**First principles: what is really happening here?** Break the work into its basic parts and ask why each
one exists, until you reach a fact: a physical limit, a law, a payment, a human need.

**The ride: go through it yourself.** In *The Magic School Bus*, a class learns how something works by
going through it. Pick one real case and follow it from start to finish. Ride as the thing that moves, then
as each person it reaches, then as the data in the computer. Suppose the client is a bike shop. You are the
bicycle: wheeled in, tagged, written on a paper slip, hung on a hook, waiting four days for a part nobody
ordered. The hook and the four days are where the project is, and a list of features would never have shown
them.

**The map: what have we not looked at?** The ride goes deep on one path. The map checks for gaps. It borrows
the "collectively exhaustive" half of MECE; the areas overlap, and that is fine.

| Area | Question |
|---|---|
| **Work** | What happens, step by step, from start to finish? |
| **People** | Who does it, receives it, approves it, or is harmed if it fails? |
| **Money** | Who pays whom, when, and why? |
| **Rules** | What do laws, contracts and professional standards require? |
| **Information** | What records exist, and where do they come from? |
| **Alternatives** | What do people use today, and why isn't it enough? |
| **Failure** | What goes wrong, how often, and what does it cost? |

Then ask the question that keeps you from building all of it: **which one of these decides whether the
project works?**

## The eight steps

| Step | You | The agents | Move on when |
|---|---|---|---|
| **1. Learn the field** | Record the call. Ask the basic questions while it is happening | [`/listen`](../skills/listen/SKILL.md) during the call, then [`/learn-field`](../skills/learn-field/SKILL.md): the ride, the map, a deep dive on the products that already do this, and a check that the agents know it | You can tell the ride in your own words |
| **2. Choose what to prove** | Pick the one hard part | List every request, with where the client said it | You have a list and one risky part |
| **3. Build one complete path** | Name one user and what they need to finish | Build that path start to finish, on synthetic data, in the client's own words and look | You can click through it, the same day |
| **4. Go live** | Open it on your phone and react | Put it at a real address and release often | The client could open the link |
| **5. Test the hard part** | Judge whether it is good enough | Build a small real version of it. Label everything simulated | You know whether it works |
| **6. Add breadth** | Describe outcomes, and stop when the main requests are covered | Divide the work, one owner per folder. Keep a running list of requests | The client's main requests are covered |
| **7. Check it** | Decide the judgment calls | Link each request to the place it works, then [`/user-test`](../skills/user-test/SKILL.md) | The clear problems are fixed |
| **8. Learn it, then show it** | Stop adding. Click every path yourself for an hour | Write the demo script and the list of what is real and what is simulated | You can answer "is that real?" about any screen |

Use [`/mockup`](../skills/mockup/SKILL.md) between steps 2 and 3 when the layout itself is the question. For
step 6, see [`WORKTREE-MODE.md`](./WORKTREE-MODE.md).

## What to say

Name a person and an outcome. Let the agent propose the method, then react to what you see.

| Step | Example |
|---|---|
| 1 | "Take me through a repair as if I were the bicycle. Why does it wait there?" |
| 2 | "List everything they asked for, with the quote. Which one makes the rest pointless if it fails?" |
| 3 | "You are the mechanic on a Saturday morning. Build what you need to finish one repair." |
| 4 | "Put it online. I want to try it on my phone." |
| 5 | "The parts forecast is the hard part. Make it work on a year of synthetic orders and show me where it is wrong." |
| 6 | "Here are six more things. Divide them so nobody edits the same folder, and keep the list." |
| 7 | "Show me each thing they asked for and where it works. Then run `/user-test`." |
| 8 | "Write the ten-minute demo. Mark everything that is simulated." |

## What went wrong, and the step that prevents it

| What happened | Prevented by |
|---|---|
| Many features worked, and the one the client cared about most was simulated | Steps 2 and 5, before 6 |
| Features kept being added long after the client's main requests were covered | The "move on when" in step 6 |
| The builder presented an app they had not fully explored | Step 8 |
| Agents working at once chose the same names and stopped each other's servers | Ten minutes dividing the work before step 6 |
| More than a thousand automated checks passed, and agents playing real users still found a serious error | Step 7 |

## Before you start

- **Read the confidentiality terms.** They decide what may go to an AI tool, a web search or a shared repository.
- **Use synthetic data**, and say so on the screen.
- **Do not aim for a number of agents.** One of the three projects used nine and took one evening. Add agents
  when the work divides cleanly.
- **A prototype shows that something can be built.** Whether anyone wants it takes real users.

**When it goes to a team,** use [`/handoff`](../skills/handoff/SKILL.md).
