# Data diff

Which records change, or which numbers move. Records in the live app are not in git: undoing the code does not
bring them back.

**Making this diff only reads.** Do not run the change to find out what it does. Count and select with the same
condition the change will use. Run it on a disposable copy if you need to see the result.

**Approval comes before the change runs,** from the owner, the mentor, or the teammate when the project's trust switch is on, on this diff. Merging the code is not that approval. Then
the change runs once, and you compare what happened with the numbers here.

1. **Which records,** in plain words, how they were found, and how many: "Orders from before June with no shop:
   214". Say how many there are in all, so a missing condition is obvious.
2. **Five to ten of them:** Today next to After, the same rows in the same order. Marks on the After side only.
   Shorten the ids, and write "Customer 1", not a name.
3. **When a number moves:** how many go up, down and stay the same, the middle value and the largest change, and a
   small chart if that shows it better.
4. **The odd ones:** empty values, duplicates, records somebody edited by hand.
5. **How to undo it.** Name the copy made first, and show that it can be put back. If it cannot be undone, say
   so in the first line.
6. **The exact command or file that will run.** Write it as a file, in `migrations/` or `data-changes/`, so it is
   reviewed like code. It should stop if the count is not the one approved.

If this is synthetic data only, say so and keep it to one line.
