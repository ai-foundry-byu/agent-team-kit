---
name: receipts
description: Keep proof of what was researched, watched, tested and decided, in a permanent receipts/ folder at the top of the project, so anyone can check it later. Takes snapshots of public pages, reviews and demo videos, saves transcripts and files, numbers each one, and says which claims it supports. Use when the user says "/receipts", "save your receipts", "where did you get that", "prove it", "audit trail", "check the receipts", "screenshot that demo", or when another skill does research, a test or a decision worth checking later.
---

# receipts, show where it came from

**Before this:** research, a test or a decision that the project will rely on.
**After this:** carry on with what you were doing. `handoff` checks them all.

Every project has one folder, `receipts/`, at the top. When something is read, watched, tested or decided and
the project will rely on it, a receipt goes there. Months later, anyone can open it and check.

| Typed | What to do |
|---|---|
| `/receipts` | Rebuild `receipts/index.html`, open it, and say what is there and what is weak |
| `/receipts check` | Run the check, then test ten claims yourself (below) |
| `/receipts why <claim>` | Find what supports it and show it. If nothing does, say so |
| `/receipts <address>` | Save one, and say what it supports |

## What gets one

| Kind | Example |
|---|---|
| **page** | A help page, a price list, a law, a review page |
| **video** | A demo or training video: the moments that matter, and the transcript |
| **data** | A CSV, JSON, spreadsheet, database or map file, gathered or received, with the script or query that produced it |
| **document** | A form, a PDF, a slide deck, a price sheet someone sent |
| **conversation** | What the client said, with the date and where the full notes are |
| **test** | The output of a test the project relies on, such as how accurate a forecast was |
| **decision** | What was decided, by whom, why, and what else was considered |

**This list is only a start.** Any type of file can be a receipt, and `--kind` takes any word: audio, a drawing,
code, a chart, an email. Do not leave something out because it does not fit a row.

The question is whether someone would reasonably ask **"how do you know?"**

## Save one

`receipt.mjs`, beside this file, does the work. Run it from the project's top folder.

```
node receipt.mjs https://help.example.com/check-in --for "They record the hook number at check-in"
node receipt.mjs <video address> --overview --for "Their whole check-in flow"
node receipt.mjs <video address> --at 0:45,2:10 --for "The waiting-for-parts screen"
node receipt.mjs --file prices.pdf --url <where> --title "2027 price list" --for "What it costs"
node receipt.mjs https://example.gov/shops.csv --for "How many shops there are"
node receipt.mjs --file reviews.csv --file collect.py --how "collect.py, 214 reviews, Dec 30" --for "What people complain about"
node receipt.mjs --note "Start with check-in, not the forecast" --kind decision --by "the owner" --for "Order of work"
```

**Look at every picture you save.** The tool cannot tell a product from a page about something else, or an old
address somebody bought. If it is not what you wanted, do not cite it.

For a video, take the overview first. Look at the picture and the transcript, pick the moments that matter,
then take those with `--at`.

**Data needs three things** to be worth keeping: the raw file as it arrived, how it was gathered (`--how`, and the
script or query as a second `--file`), and what it leaves out. Save the raw data before cleaning it. Save the
cleaned version as its own receipt, saying which one it came from. A chart or a number in a document cites
the data, not only the page that described it. `--file` also takes a folder.

It gives each one a number. **Cite it wherever the claim is written,** like this: `Three of five charge per
user [R12]`. A claim with no receipt is marked **guess**.

## Getting what you need

Start with web search to find pages and videos. Then **pick the tool by the site**, and switch at the first
failure. Do not try the same tool twice on a site that refused it.

| What you need | Use first | If that fails |
|---|---|---|
| Company websites, help pages, price pages, data files, PDFs | `receipt.mjs`: the picture and the text in one step, and several can run at once | The user's Chrome |
| **Review sites** (G2, Capterra, Software Advice, GetApp, TrustRadius, Trustpilot) | **The user's Chrome.** They refuse automated visits | App stores, forums, the company's own case studies |
| **YouTube:** the transcript and the first minute | `receipt.mjs --overview` | The user's Chrome |
| **YouTube:** any later moment | **The user's Chrome.** The site stops sending video to `receipt.mjs` | The company's own copy of the video |
| Video on a company's own site | `receipt.mjs --overview`, then `--at` | The user's Chrome |
| A page that comes back empty, or is only a cookie notice | The user's Chrome | An archived copy |

**When neither works:** a download the owner offers (a brochure, a sample export, a video with a download button
or an open license, then `--file demo.mp4 --at 0:45`), a free trial or open demo (**ask the user first**), or the
user: "I could not read this page. Could you open it and paste what you see?"

**Using the user's Chrome.** Check at the start whether it is connected. If it is not, say so then, and say
what will be missing without it. Work in your own tab and close it when you are done. Read at the pace a person would, one page
at a time. If a site asks for a sign-in or to prove you are human (Capterra sometimes does), stop. Leave
the tab open and ask the user to do that step, or move on to another source. Do not accept
terms or create an account. For a page, take a picture and save the text you read to a file, then add both with
`--file`, `--file` and `--url`. The user's account must not show in the picture.
Only one agent uses Chrome at a time: helpers list the pages they need, and the main agent opens them.

**A video in the user's Chrome.** Open a new tab at the moment you want (`&t=330s`). Wait for the advertisement, or
press Skip when it appears. Pause. Take a picture of **the video only**, never the whole window: the rest shows the
user's account and what the site suggests to them. Look at it, then save it with
`--file <picture> --url <address with the time> --kind video`. Close the tab. The transcript usually works
without Chrome, so get that first and choose the moments from it.

If none works, the attempt is already saved as blocked or not found. You may cite it to say so. **A gap you admit is worth more than a guess.** A search
result's summary is not a page you read.

**It needs Playwright** for pages and videos: in the project, or in any folder named with
`--playwright <folder>`. If there is none, install it in a temporary folder, not in the app.

## What is fair

Public pages are there to be read, and studying them is normal. These are the limits:

- **Public is not the same as free to reuse.** Pictures and text still belong to whoever made them. Keep
  them for study. Do not put them in the app, on a website or in a sales deck without permission.
- **Do not download a video from a site that does not offer it,** such as YouTube, whose terms forbid it. Playing it and
  taking a few pictures gives what you need.
- **Do not get around a sign-in, a paywall, a "prove you are human" page or a block.** Do not pretend to be a
  customer.
- **Only what you need.** A few pages about a product, not a copy of the site. No collecting facts about
  private people. Leave a reviewer's name out of anything you write; the
  saved page keeps it as published.
- **A confidential client is never named** in a search.

## Where it lives

`receipts/` is saved in git with the project. That is what makes it permanent.

**Except** when the repository is public, or when a receipt holds something the client's terms keep private, or
real people's data, which data files often do. Then keep the folder in the project's private storage, list it in `.gitignore`, and write
in `README.md` where it is.

A file over 50 MB is noted with its fingerprint and not copied, because GitHub refuses very large files. Put it
somewhere permanent. The tool skips `.env` files and keys inside a folder; look for others yourself.

Never edit or delete one. If something changed or was wrong, save a new receipt with `--replaces R4`.

## Check them

```
node receipt.mjs --check
```

It finds files that are missing or changed, claims that cite a receipt that does not exist, and claims that
cite a page nobody could open. It cannot tell whether a receipt really says what the claim says. So **pick
the ten claims the project leans on most, open each receipt, and read it.** Report any that are weaker than
the sentence they support, and fix the sentence.

`receipts/index.html` lists them all, with pictures, a search box, and where each is cited.
