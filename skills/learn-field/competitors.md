# The competitor deep dive

Part of [`learn-field`](./SKILL.md), step 4. Other teams have spent years learning this field, and their
products show what they learned. The aim is to start from there: what every product has, what people love,
what they complain about, and what nobody does well.

It produces one brief, `field/COMPETITORS.md`, with real pictures of the products in it, and a receipt for every
page, review and video behind it. Save those with the [`receipts`](../receipts/SKILL.md) skill, which also has
the list of tools to try and the limits on what is fair.

## 1. Find them all, then choose

List 10 to 20, from five kinds. Most lists stop at the first.

| Kind | Where to look |
|---|---|
| **Made for this field** | Review sites (G2, Capterra, Software Advice, app stores), "best software for ..." lists, trade magazines, trade show exhibitors |
| **General tools bent to fit** | What people in this field say they use, in forums and job ads |
| **Paper, spreadsheets, a person** | The call, the ride, templates people share. Often the real competitor |
| **New ones, and ones built on AI** | Launch sites, funding news, the last twelve months |
| **What the client uses or named** | The call. Always study these |

One line each: who it is for, price, size, and still active or not. **Open each one's help pages for a few minutes
before choosing:** the best match often shows only there. Then choose **five to study closely**: the
client's own, the leader, the best loved, the newest serious one, and the one most like what you plan. Tell
the user which five and why, and keep going.

**Allow about an hour in all,** and ten to fifteen minutes for each product. Tell the user when you start, and
bring what you have when time runs out, with what is missing.

## 2. Look at each product, not only its website

One agent per product, five at most. For each, use as many of these as exist, and write down which you used:

1. **Use it,** when there is an open demo or a free trial that needs no sales call. Do the ordinary case from the
   ride, then the hard case. Ask the user before creating an account or giving any details. Never pretend to
   be a customer, and never sign up for the client.
2. **Watch it.** Search for "<product> demo", "tutorial", "walkthrough" and "training", and check the company's
   own channel. Find at least two real ones that show the product working. Take the overview of each, read the
   transcript, then take a picture of every main screen: at least five per product. Training videos show more
   than marketing ones.
3. **Read its help pages and release notes.** The best source, and the most often skipped. Help pages show
   every field, setting and exception. Release notes show what customers kept asking for.
4. **Read reviews,** aiming for 30 from two or more places. The large review sites refuse automated visits, so go
   straight to the user's own Chrome for them. Always say how many were read, and never imply more. Read the two and three star ones
   first: those people wanted it to work. Note the reviewer's job and the date. Old complaints may be fixed.
5. **Read what people say elsewhere:** forums, Reddit, trade groups, and why they left.
6. **Prices,** with the date, and what costs extra.

**If a site refuses to load,** as review sites often do, work down the tools list in the `receipts` skill. If
none works, say "could not read G2". **Never fill the gap from memory.**

For each product, write one page:

- What it is, who it is for, and price, with a receipt number on each claim.
- **The ordinary case in this product,** screen by screen, with the pictures in place:
  `![Their check-in screen](../receipts/R12-0m45s.jpg)`.
- What it does very well.
- What people complain about, in their words, with how many said it and links.
- What it assumes about how the work is done.
- What you could not see.

## 3. Compare

**The features table.** Features down the side, in the field's words, and products across. Each cell is **yes**,
**partly**, **no** or **could not tell**, with a source. A feature missing from the website is "could not tell"
until the help pages say so.

Sort the rows into four groups:

| Group | How to tell | What to do |
|---|---|---|
| **Expected** | Nearly all have it | Needed eventually. People will ask on the first day |
| **Loved** | Reviews bring it up unasked | Learn how it works before designing yours |
| **Hated** | The same complaint across products | The best place to be better |
| **Missing** | The ride needs it and nobody has it | Either the opening, or a sign that it was tried and failed. Find out which |

## 4. Say what it means

Finish with one page at the top of the file:

1. **Should this be built at all?** If a product already does the job at a fair price, say so first and
   plainly. The client may be better off buying it.
2. **Why people will switch,** or why they will not. Moving records, training and contracts all count.
3. **Up to five things to learn from,** each with its picture and the reason it works.
4. **Up to five things to do better,** each with the complaints behind it.
5. **What to leave out of the first version,** even though everyone has it.
6. **Questions for the client:** what they have tried, what they paid, and why they stopped.

Then check it: run `receipt.mjs --check`, and open the receipts behind the points above yourself. Fix or remove
what they do not support.

Last, run `receipt.mjs --page field/COMPETITORS.md`. It makes one web page with the pictures inside. Open it, look
at it, and give the user the link.

## Rules

- **Learn from products. Do not copy them.** No copying their text, pictures, icons, code or exact screens
  into the app. Their pictures stay in `receipts/`, for study.
- **A confidential client stays confidential.** Search for the field, never for them, and do not contact a
  competitor.
- **Do not pad.** Three points with evidence beat five without. One person's complaint is "one person".
- **Everything has a date,** taken from the page itself. Search summaries often get dates wrong. Products change. `/learn-field competitors` updates it.
