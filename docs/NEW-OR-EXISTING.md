# New app or existing app

Most of the kit applies to both. This page is the one place that says what changes. Other documents point
here instead of repeating it.

People often call these **greenfield** (nothing there yet) and **brownfield** (something is already there).

## Which one is this?

Ask three questions, in this order. The first "yes" decides it.

| Question | If yes | The main risk |
|---|---|---|
| **Do people use this app now, or does it hold real data?** | **Existing app, in use** | Breaking something somebody relies on |
| **Is there code you will keep building on?** | **Existing app, not in use yet** | Building a second version of what is there |
| **Do people do this job today with something else:** a product, a spreadsheet, paper? | **New app, replacing something** | Losing their records, or a step nobody mentioned |
| None of these | **New app** | Building something nobody needs |

Two things people miss:

- **A student team always starts with an existing app,** even when the mentor wrote the first line two days
  ago. They did not write it, so they have to learn it before changing it.
- **A project changes kind.** The day the first real person signs in, it is an existing app in use. Write the
  date in `HANDOFF.md`, and start following that column.

## What changes

| | New app | New app, replacing something | Existing app |
|---|---|---|---|
| **First thing to do** | `/learn-field` | `/learn-field`, and ride one case through the thing they use now | Run the app and use it, then `/learn-field` |
| **First thing to build** | One complete path, on synthetic data | The same, plus one real export from the old system, to learn its shape | Nothing. First a test for each main job people do today |
| **Data** | Synthetic from the start | Synthetic, shaped like the real export. Plan the move early | A synthetic copy of the same shape. Never build against the live data |
| **Look and code style** | You choose, once | You choose. Keep the client's words | Theirs. Match what is there, even if you would do it differently |
| **Standard features** | Built in from the start ([`FOUNDATION.md`](../initial-build/FOUNDATION.md)) | The same | Find which exist in some form. Add the missing ones one at a time |
| **How a change reaches people** | Straight to the live address while nobody depends on it | The same, until the first real user | Staging first for risky changes, and a [release flag](./RELEASE-FLAGS-SPEC.md) for new features |
| **Undoing a mistake** | Reset the synthetic data | Keep the old system running until the new one has been used for real | A tested backup, before the first database change |
| **Setting up the kit** | All of it on day one | All of it on day one | In layers (below) |
| **Speed** | A working path the same day | A working path the same day | Slower at first. The first day is for understanding |

## Existing app: the first day

Do these in order. Nothing in the app changes until step 5.

1. **Run it** on your own computer with synthetic data. If you cannot, that is the first job.
2. **Use it** as each kind of person who uses it. Write down what each came to do.
3. **Map it.** One page: the main folders, where data lives, what runs where, what it sends to other
   systems, and the files that change most often. Mark what you could not work out.
4. **Ask the people who know.** What breaks? What is everyone afraid to touch? What looks unused and is not?
5. **Protect what works.** Write one test for each main job people do today, against how the app behaves
   **now**, including behavior that looks wrong. Some of it is relied on.
6. **Check the way back.** Restore a backup somewhere safe, once. A backup nobody has restored is a guess.

**Do not rewrite it.** Code that looks wrong often handles a case you have not met yet. Improve the part you
are already changing, and leave the rest.

## Existing app: adding the kit in layers

Each layer is useful alone. Wait for one to settle before adding the next.

1. **Instructions and lessons.** An `AGENTS.md` describing the app as it is, and the lessons that fit. No effect on the code.
2. **Checks.** Start with the ones that pass today. A check that fails on day one teaches people to ignore
   checks. For file size and imports, record today's violations as allowed and stop new ones
   ([`HOOKS.md`](./HOOKS.md)).
3. **Hooks.** If the project already has git hooks or agent settings, merge by hand.
4. **Reviews and branch protection,** agreed with the people already working on it.
5. **The standard features,** one at a time.

## Existing app: adding each standard feature

In this order: easiest and most useful first.

| Feature | Before you build | What to watch for |
|---|---|---|
| [Feedback loop](./FEEDBACK-LOOP-SPEC.md) | Find how people report problems now | It adds and changes nothing else, so it is a good first one. Tell people the old way still works, or close it |
| [Release notes and version](./SIDEBAR-SPEC.md) | Find how versions are numbered now | Start from today. Do not write history nobody recorded |
| **Who changed what** ([`IMPERSONATION-SPEC.md`](./IMPERSONATION-SPEC.md), R35) | List every table that holds people's data | Records from before have no name on them. Say "before <date>" and never guess |
| [Sidebar](./SIDEBAR-SPEC.md) | Watch where people click today | Moving things costs people their habits. Do it once, behind a flag, with old links still working |
| [View as](./IMPERSONATION-SPEC.md) | Search for one that exists already | Homemade ones often record the admin's changes as the user's. Make it look-only first, then rebuild |
| [Release flags](./RELEASE-FLAGS-SPEC.md) | Find what is switched by hand today | Putting a flag on something already live takes it away from people |
| [Staging](./STAGING-TWIN-SPEC.md) | List everything the app sends to other systems | A copy that can still email real people is worse than none |
| [Demo mode](./DEMO-MODE-SPEC.md) | Check that every query is limited to one organization or owner | The hardest to add late. Any query that is not limited will leak between the demo and real data |

## New app: decide these early

These are cheap on the first day and expensive in the third month:

- Every record belongs to an **owner or organization**, and every query is limited by it.
- **Who made a change** is saved with the change.
- **Kinds of user** are written in one place, and the server checks them.
- Everything sent outside the app goes through **one place** that can be switched off.
- **Synthetic data** comes from a script anyone can run again.

Everything else can wait until the idea has been shown to work.
