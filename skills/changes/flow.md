# Flow diff

What happens behind the screen today, next to after the change: a save, what goes where, a background job, a
permission, timing.

Two columns, **Today** and **After**. Each runs top to bottom through the same steps in the same order, joined by
arrows. One pair for each thing the change does differently.

- Name steps as a person would: "Teacher shares", "Library keeps", "Colleague gets". No table or function
  names.
- Draw Today by following the code, or by watching it run. Do not draw it from the request.
- Use an ordinary example with synthetic data where it makes the step concrete.
- Put the change's number on the same step in both columns.
- Draw it as a Mermaid diagram or two short numbered lists in the page. GitHub shows both. Make a separate page
  only when the diagram is too big to read there.

**Only a new box or a new column, and the steps stay the same?** Skip the drawing. Give the permission table if who can
do what changed, or one sentence.

Under it, three facts: who is affected, what does not change, and what must happen in order, such as a database
change before the release.

**A permission change** also gets this table, because it is the kind of mistake nobody sees on the screen:

| Kind of user | Could before | Can now |
|---|---|---|
