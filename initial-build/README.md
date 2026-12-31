# Initial build pack

For the person who builds the first version of an app, usually in a day or two, before a team takes it on.
It is the first of two packs. The second, [`student-build/`](../student-build/README.md), is what the team
receives. They meet at the handoff: **what this one produces is what the other one starts from.**

```
/initial-build                                                         /handoff            /onboard      /open-pr
learn the field  >  one path, live, the hard part, the rest  >         fill the gaps  >    learn it  >   build on it
----------------------------- the builder ----------------------------------- | ------------ the team ------------
```

## What it adds

[`CALL-TO-PROTOTYPE.md`](../docs/CALL-TO-PROTOTYPE.md) is the method: eight steps from a first call to a
working prototype. It is about the client's idea. This pack makes sure the **standard features** get built
too: sign-in and roles, synthetic data, release notes, the feedback loop, demo mode, and the rest.

| File | What it does |
|---|---|
| [`/initial-build`](../skills/initial-build/SKILL.md) | Runs the method, and brings in each standard feature when it is cheapest to build |
| [`FOUNDATION.md`](./FOUNDATION.md) | Copied into the project. Each feature is done, not yet, or not needed, with the reason |
| `check.mjs` | Reads that page: what is due next, and what is still unanswered |
| [`/handoff`](../skills/handoff/SKILL.md) | Fills the gaps, puts in the student pack, and tests it as a newcomer would |

## Why in this order

Building every standard feature first would spend the first day on parts that look the same in every app,
before anyone knows whether this one is worth having. Building them last means changing every table and
screen. So:

1. **With the first path:** what touches every record. Owners, roles, who changed what, synthetic data.
2. **Once it is live:** what captures reactions. The feedback loop.
3. **After the hard part works:** what makes it easy to show and support. Demo mode, View as, tours.
4. **Before real people use it:** what protects them. Staging, backups, flags.

**You can skip any of them. You cannot skip one by accident.**

## New or existing

It works for both, with a different first day. In an existing app, the first pass through `FOUNDATION.md` is
an inspection: what is already there, in some form? See [`NEW-OR-EXISTING.md`](../docs/NEW-OR-EXISTING.md).
