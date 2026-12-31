# App logic diff

How the app works underneath, before next to after: a save, what goes where, a rule, a background job, a permission, timing.
A screen can be photographed. This has to be drawn, so it gets the widest choice of forms.

**What every one must do**

1. **Answer one question:** what does the app do differently now? Someone who does not read code gets it in about 10 seconds.
2. **Show Today and After in the same form,** so the difference is the only thing that moves.
3. **Be true.** Build it from the code, then run real cases through both versions and compare. A working model uses the app's own
   rule. No invented numbers.
4. **Use the simplest form that explains it.** Motion only when order or timing is the point. Controls only when trying values teaches
   something.
5. **Work as a still picture.** Save one of Today and one of After, for the record and for people who turn motion off.
6. **Name its parts,** so a reviewer can point at one.

**Any form is allowed:** a diagram, a network map, an animation, a slider to try, a small working model, a chart, or several together. Some that
have worked:

| The change is about | One way to show it |
|---|---|
| Stages something moves through | A map of the stages, with the new path marked |
| Where information goes | The parts, with the information moving between them |
| A rule or a calculation | Real cases run through the old rule and the new one, or a control to try your own |
| Who does what, in what order | Steps between people and systems |
| Timing, or two things at once | A short animation, or a timeline to drag |
| How parts depend on each other | A network map |

- Name things as a person would: "Teacher shares", "Library keeps". No table or function names.
- Take Today from the code, or by watching it run. Never from the request.
- Use an ordinary example with synthetic data, and put the change's number on the same part on both sides.

**Look at the finished result at laptop and phone width,** and fix what is unclear, before anyone else sees it.

**On a Reviews page** it is one HTML file with everything inside it. It cannot reach the network. To make a part clickable, it runs
`parent.postMessage({ type: "review-part", part: "<id from parts>" }, "*")`. **On GitHub,** put the stills or a Mermaid diagram in the page, and
link the HTML file if there is one.

**Only a new box or a new column, and the steps stay the same?** Skip the drawing and write one sentence.

Under it, three facts: who is affected, what does not change, and what must happen in order, such as a database
change before the release.

**A permission change** also gets this table, because it is the kind of mistake nobody sees on the screen:

| Kind of user | Could before | Can now |
|---|---|---|
