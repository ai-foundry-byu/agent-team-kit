#!/usr/bin/env node
/**
 * Keep proof of what was found, read, tested or decided, in receipts/.
 *
 *   node receipt.mjs <url> --for "what this supports"           a page: picture and text
 *   node receipt.mjs <video url> --at 0:45,2:10 --for "..."     pictures of those moments
 *   node receipt.mjs <video url> --overview --for "..."          24 moments in one picture, and the transcript if there is one
 *   node receipt.mjs --file demo.mp4 --at 0:45 --for "..."      the same from a video file you may download (needs ffmpeg)
 *   node receipt.mjs --file <path> --title "..." --for "..."    a copy of any file, of any type
 *   node receipt.mjs --file prices.csv --file get.py --how "python get.py, all 50 states" --for "..."
 *                                                               several files, or a folder, as one receipt
 *   node receipt.mjs https://example.gov/data.csv --for "..."   a data file or PDF at an address
 *   node receipt.mjs --note "what was said or decided" --for "..."
 *   node receipt.mjs --check                                    is everything still here, unchanged, and cited right?
 *   node receipt.mjs --index                                    rebuild receipts/index.html
 *   node receipt.mjs --page field/COMPETITORS.md                that document as one web page, pictures inside
 *
 * Also: --kind page, video, data, document, test, decision, conversation or any
 * other word, --how <how it was gathered>, --by <who>,
 * --url <where> with --file or --note, --replaces R4, --out <folder>.
 *
 * Each gets an id (R1, R2, ...). Cite it as [R1]. Nothing is ever edited or
 * removed: a correction is a new receipt that replaces an old one.
 *
 * It plays videos in a browser and takes pictures of the screen. It downloads
 * no video, signs in to nothing, and stops at a block instead of getting
 * around it. Pages and videos need Playwright, in the project or in
 * --playwright <folder>.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { buildIndex, buildPage } from "./pages.mjs";

const argv = process.argv.slice(2), opt = {}, rest = [], given = [];
for (let i = 0; i < argv.length; i++)
  if (argv[i] === "--file") given.push(argv[++i] ?? "");
  else if (argv[i].startsWith("--")) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  else rest.push(argv[i]);
const out = path.resolve(opt.out || "receipts");
const book = path.join(out, "receipts.jsonl");
fs.mkdirSync(out, { recursive: true });
const all = () => (fs.existsSync(book) ? fs.readFileSync(book, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const sha = (b) => createHash("sha256").update(b).digest("hex").slice(0, 16);

/** Claim the next number. Several agents save at once, so the claim is a folder only one can make. */
function claim() {
  for (let n = all().length + 1; ; n++)
    try {
      fs.mkdirSync(path.join(out, `.R${n}`));
      return `R${n}`;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
}
const secs = (t) => t.trim().split(":").reduce((a, b) => a * 60 + +b, 0);
const save = (r) => {
  fs.appendFileSync(book, JSON.stringify(r) + "\n");
  console.log(`${r.id}  ${r.status}  ${r.title || r.url}${r.files.length ? "\n    " + r.files.map((f) => f.name + (f.shape ? `  (${f.shape})` : "")).join("\n    ") : ""}${r.why ? "\n    " + r.why : ""}`);
};

const SKIP = new Set(["node_modules", "receipts", "docs", "dist", "build"]);
const docs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name.startsWith(".") || SKIP.has(e.name) ? [] : e.isDirectory() ? docs(path.join(d, e.name)) : e.name.endsWith(".md") ? [path.join(d, e.name)] : []));
const index = () => {
  const dir = path.dirname(out), cited = {};
  for (const f of docs(dir)) for (const [, id] of fs.readFileSync(f, "utf8").matchAll(/\[(R\d+)\]/g)) (cited[id] ||= new Set()).add(path.relative(dir, f));
  fs.writeFileSync(path.join(out, "index.html"), buildIndex(all(), cited, path.basename(dir)));
};
if (opt.index) { index(); console.log(path.join(out, "index.html")); process.exit(0); }
if (opt.page) {
  const f = path.resolve(opt.page), to = f.replace(/\.md$/, ".html");
  fs.writeFileSync(to, buildPage(fs.readFileSync(f, "utf8"), path.dirname(f), all()));
  index();
  console.log(to);
  process.exit(0);
}
if (opt.check) {
  const rs = all();
  let bad = 0;
  for (const r of rs)
    for (const f of r.files) {
      const p = path.join(out, f.name);
      if (!fs.existsSync(p)) bad++, console.log(`MISSING  ${r.id} ${f.name}`);
      else if (sha(fs.readFileSync(p)) !== f.sha) bad++, console.log(`CHANGED  ${r.id} ${f.name}`);
    }
  const by = new Map(rs.map((r) => [r.id, r])), dir = path.dirname(out);
  for (const f of docs(dir))
    for (const line of fs.readFileSync(f, "utf8").split("\n")) for (const [, id] of line.matchAll(/\[(R\d+)\]/g)) {
      // Saying that a page could not be read is honest, and may cite the attempt.
      const admits = /could ?n.t|could not|cannot|blocked|refused|not found|unread|not read|gave none|no pictures?/i.test(line);
      const name = path.relative(dir, f), r = by.get(id);
      if (!r) bad++, console.log(`NO RECEIPT  ${name} cites ${id}`);
      else if (["blocked", "not opened", "not found", "no pictures"].includes(r.status) && !admits) bad++, console.log(`NOT READ    ${name} cites ${id}, which could not be opened`);
      else if (rs.some((n) => n.replaces === id)) bad++, console.log(`REPLACED    ${name} cites ${id}, replaced by ${rs.find((n) => n.replaces === id).id}`);
    }
  console.log(`${rs.length} receipts, ${rs.filter((r) => /blocked|not opened|not found|no pictures/.test(r.status)).length} could not be read, ${bad} problems`);
  process.exit(bad ? 1 : 0);
}

const url = rest[0] || opt.url || "";
if (!(url || given.length || opt.note) || !opt.for) { console.error('Usage: receipt.mjs <url> --for "what this supports" [--at 0:45,2:10]'); process.exit(1); }
const DATA = /\.(csv|tsv|jsonl?|ndjson|geojson|parquet|xlsx?|sqlite|db|sql|xml|ya?ml)$/i;
const NEVER = /^(\.env(\..*)?|\.git|node_modules|\.DS_Store|.*\.(pem|key))$/;
const gather = (f, base) => NEVER.test(path.basename(f)) ? [] : fs.statSync(f).isDirectory() ? fs.readdirSync(f).flatMap((n) => gather(path.join(f, n), base)) : [{ from: f, name: path.relative(base, f).split(path.sep).join("--") }];
for (const f of given) if (!fs.existsSync(f)) { console.error(`${f || "--file"} is not there`); process.exit(1); }
const files = given.flatMap((f) => gather(path.resolve(f), path.dirname(path.resolve(f))));
if (given.length && !files.length) { console.error("Nothing there that can be saved"); process.exit(1); }
opt.file = files.length === 1 ? files[0].from : "";
/** Rows and columns, so a reader knows what a data file is without opening it. */
function shape(name, buf) {
  if (buf.length > 5e7) return "";
  const t = /\.(csv|tsv|jsonl?|ndjson|geojson)$/i.test(name) ? buf.toString("utf8").replace(/^\uFEFF/, "") : "";
  try {
    if (/\.(jsonl|ndjson)$/i.test(name)) { const l = t.split("\n").filter((x) => x.trim()); return `${l.length} rows: ${Object.keys(JSON.parse(l[0])).slice(0, 12).join(", ")}`; }
    if (/json$/i.test(name) && t) {
      const j = JSON.parse(t), a = Array.isArray(j) ? j : Object.values(j).find((v) => Array.isArray(v) && typeof v[0] === "object");
      return a ? `${a.length} rows: ${Object.keys(a[0]?.properties || a[0] || {}).slice(0, 12).join(", ")}` : `fields: ${Object.keys(j).slice(0, 12).join(", ")}`;
    }
    if (t) {
      // Count records, not lines: a quoted cell can hold a line break.
      let rows = 0, q = false, any = false, first = "";
      for (const c of t) { if (c === '"') q = !q; if (c === "\n" && !q) { if (any) rows++; any = false; } else if (c.trim()) any = true; if (!rows) first += c; }
      if (any) rows++;
      const cols = first.trim().split(/\t/.test(first) && !/,/.test(first) ? "\t" : /,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.trim().replace(/^"|"$/g, ""));
      return `${Math.max(0, rows - 1)} rows: ${cols.slice(0, 12).join(", ")}${cols.length > 12 ? `, and ${cols.length - 12} more` : ""}`;
    }
  } catch { return "could not be read as data: check the file"; }
  return "";
}
const r = { id: claim(), date: new Date().toISOString(), kind: opt.kind || (opt.at || opt.overview ? "video" : files.some((f) => DATA.test(f.name)) ? "data" : files.length ? "document" : opt.note ? "decision" : "page"), url, title: "", supports: opt.for, by: opt.by || "", status: "opened", files: [], ...(opt.how ? { how: opt.how } : {}), ...(opt.replaces ? { replaces: opt.replaces } : {}) };
const keep = (name, data) => { fs.writeFileSync(path.join(out, name), data); const s = shape(name, Buffer.from(data)); r.files.push({ name, sha: sha(data), ...(s ? { shape: s } : {}) }); };
const BIG = 5e7; // GitHub warns above this, and refuses at twice it
if (files.length || opt.note) {
  if (opt.file && /\.(mp4|mov|webm|m4v)$/i.test(opt.file)) {
    // Pictures and a fingerprint, not the video: it is large, and it is theirs.
    r.why = `From ${path.basename(opt.file)}, fingerprint ${sha(fs.readFileSync(opt.file))}. The video itself is not kept here.`;
    for (const t of String(opt.at || "0:05").split(",")) {
      const tmp = path.join(out, `.${r.id}.jpg`);
      try {
        execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(secs(t)), "-i", opt.file, "-frames:v", "1", "-q:v", "3", tmp]);
        keep(`${r.id}-${t.trim().replaceAll(":", "m")}s.jpg`, fs.readFileSync(tmp));
        fs.rmSync(tmp);
      } catch (e) { r.why += ` No picture at ${t}${e.code === "ENOENT" ? ": ffmpeg is not installed" : ""}.`; }
    }
  } else for (const f of files) {
    if (fs.statSync(f.from).size <= BIG) keep(`${r.id}-${f.name}`, fs.readFileSync(f.from));
    else r.why = [r.why, `${f.name} is over 50 MB, so it was not copied. It is at ${f.from}, fingerprint ${sha(fs.readFileSync(f.from))}. Move it somewhere permanent.`].filter(Boolean).join(" ");
  }
  save({ ...r, title: opt.title || opt.note || given.map((f) => path.basename(f)).join(", "), status: opt.status || "saved" });
  process.exit(0);
}
// A file at an address, such as a CSV or a PDF: save the file itself.
const head = await fetch(url, { signal: AbortSignal.timeout(15000) }).catch(() => null);
const type = head?.headers.get("content-type") || "";
if (head?.ok && !/html/i.test(type) && !opt.at && !opt.overview) {
  const buf = Buffer.from(await head.arrayBuffer());
  let name = decodeURIComponent(new URL(head.url).pathname.split("/").pop() || "file").replace(/[^\w.-]+/g, "-");
  if (!path.extname(name)) name += { json: ".json", csv: ".csv", pdf: ".pdf", xml: ".xml", plain: ".txt" }[/json|csv|pdf|xml|plain/.exec(type)?.[0]] || ".bin";
  if (!opt.kind) r.kind = DATA.test(name) ? "data" : "document";
  if (buf.length <= BIG) keep(`${r.id}-${name}`, buf);
  else (r.status = "too large"), (r.why = `${Math.round(buf.length / 1e6)} MB, so not kept here. Save it somewhere permanent and note where.`);
  save({ ...r, title: opt.title || name });
  process.exit(0);
}
head?.body?.cancel().catch(() => {});
let pw, inside;
try { inside = JSON.parse(fs.readFileSync("checks.json", "utf8")).folder; } catch {}
for (const base of [opt.playwright, process.cwd(), inside, import.meta.dirname].filter(Boolean))
  for (const n of ["playwright", "@playwright/test", "playwright-core"]) try { pw ??= createRequire(path.join(path.resolve(base), "x.js"))(n); } catch {}
if (!pw) { save({ ...r, status: "not opened", why: "Playwright is not installed here. Run: npm i -D playwright && npx playwright install chromium" }); process.exit(1); }

// Never hang: finish with whatever there is after 100 seconds, or when stopped.
const STOPPED = "The site stops sending video to an automated visit, often after the first minute. For later moments, use the user's own Chrome.";
const started = Date.now(), LIMIT = 100000;
const late = () => Date.now() - started > LIMIT;
let ended = false;
const finish = (why) => {
  if (ended) return;
  ended = true;
  const pics = r.files.some((f) => f.name.endsWith(".jpg"));
  save({ ...r, status: pics ? "partly opened" : r.files.length && r.kind !== "video" ? "partly opened" : r.kind === "video" ? "no pictures" : "not opened", why });
  process.exit(pics ? 0 : 1);
};
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => finish("Stopped before it finished."));
setTimeout(() => finish("Took longer than two minutes."), LIMIT + 20000).unref();
const browser = await pw.chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(2500);
  r.title = (await page.title()).trim();
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true))).catch(() => {});
  const text = (await page.evaluate(() => document.body?.innerText || "")).trim();
  const wall = /verify (that )?you('| a)re (a )?human|access (is )?(temporarily )?(denied|restricted)|just a moment|enable javascript and cookies|unusual traffic|are you a robot|confirm you.re not a bot/i;
  if (res && [404, 410].includes(res.status())) {
    r.status = "not found";
    r.why = "There is no page at this address. Look for the right one.";
  } else if ((res && res.status() >= 400) || (text.length < 1500 && wall.test(text + r.title))) {
    r.status = "blocked";
    r.why = `The site answered ${res?.status()}. Try the user's own browser, or another source. Do not cite what it might have said.`;
  } else {
    keep(`${r.id}.txt`, `${r.title}\n${url}\nRead ${r.date}\n\n${text}`);
    if (!opt.at && !opt.overview) {
      // The whole page, up to about seven screens of it. Scroll first, so pictures load.
      const tall = Math.min(6000, await page.evaluate(() => document.documentElement.scrollHeight));
      for (let y = 0; y < tall; y += 800) await page.evaluate((y) => scrollTo(0, y), y), await page.waitForTimeout(120);
      await page.evaluate(() => scrollTo(0, 0));
      keep(`${r.id}.jpg`, await page.screenshot({ type: "jpeg", quality: 75, fullPage: true, clip: { x: 0, y: 0, width: 1366, height: Math.max(860, tall) } }));
    }
    else {
      const video = page.locator("video").first();
      await video.waitFor({ state: "attached", timeout: 15000 });
      // An advertisement plays in the same player. Wait for it, as a viewer would, and use Skip when offered.
      const ad = page.locator(".ad-showing");
      for (let i = 0; i < 45 && (await ad.count()); i++) {
        await page.locator(".ytp-skip-ad-button, .ytp-ad-skip-button-modern").first().click({ timeout: 300 }).catch(() => {});
        await page.waitForTimeout(1000);
      }
      const go = (s) => video.evaluate(async (v, s) => {
        const wait = async (ok) => { for (let i = 0; i < 20 && !ok(); i++) await new Promise((r) => setTimeout(r, 250)); };
        v.muted = true;
        v.play().catch(() => {}); // not awaited: it never answers when the site stops sending
        await wait(() => v.duration > 0);
        if (!(v.duration > 0)) return "the video did not load";
        if (s > v.duration) return `the video is only ${Math.round(v.duration)} seconds long`;
        v.currentTime = s;
        await wait(() => !v.seeking && v.readyState >= 2 && Math.abs(v.currentTime - s) < 6);
        v.pause();
        return v.readyState < 2 || Math.abs(v.currentTime - s) > 6 ? "not reached" : "";
      }, s);
      const pic = async (q) => {
        const only = await page.addStyleTag({ content: "*{visibility:hidden!important}video{visibility:visible!important}" }).catch(() => null);
        const b = await video.screenshot({ type: "jpeg", quality: q, timeout: 8000 });
        await only?.evaluate((e) => e.remove()).catch(() => {});
        return b;
      };
      if (opt.overview) {
        // The transcript, the way a viewer opens it.
        await page.locator("#expand, tp-yt-paper-button#expand").first().click({ timeout: 3000 }).catch(() => {});
        await page.getByRole("button", { name: /show transcript/i }).first().click({ timeout: 4000 }).catch(() => {});
        const seg = page.locator("ytd-transcript-segment-renderer, transcript-segment-view-model");
        await seg.first().waitFor({ timeout: 8000 }).catch(() => {});
        const said = await seg.allInnerTexts();
        if (said.length) keep(`${r.id}-transcript.txt`, `${r.title}\n${url}\n\n` + said.map((x) => x.replace(/\s*\n\s*/g, "  ")).join("\n"));
        else r.why = [r.why, "No transcript was shown."].filter(Boolean).join(" ");
        const bad = await go(0), len = bad ? 0 : await video.evaluate((v) => v.duration);
        const shots = [];
        for (let i = 0, missed = 0; len && i < 24 && missed < 3 && !late(); i++) {
          const s = Math.floor(((i + 0.5) * len) / 24);
          if (await go(s)) missed++;
          else missed = 0, await page.waitForTimeout(250), shots.push([`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`, (await pic(60)).toString("base64")]);
        }
        if (shots.length) {
          const sheet = await browser.newPage({ viewport: { width: 1600, height: 900 } });
          await sheet.setContent(`<body style="margin:0;padding:12px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;font:600 20px system-ui">${shots.map(([t, b]) => `<div>${t}<img style="width:100%;height:215px;object-fit:contain;background:#111" src="data:image/jpeg;base64,${b}"></div>`).join("")}`);
          keep(`${r.id}-overview.jpg`, await sheet.screenshot({ type: "jpeg", quality: 80, fullPage: true }));
          await sheet.close();
        if (shots.length < 24) r.why = [r.why, `Only ${shots.length} of 24 moments could be shown. ${STOPPED}`].filter(Boolean).join(" ");
        } else (r.status = "no pictures"), (r.why = [r.why, bad || STOPPED].filter(Boolean).join(" "));
      }
      for (const t of opt.at ? String(opt.at).split(",") : []) {
        const got = await go(secs(t));
        if (got) { r.why = [r.why, `${t}: ${got}.${got === "not reached" ? " " + STOPPED : ""}`].filter(Boolean).join(" "); if (!r.files.some((f) => f.name.endsWith(".jpg"))) r.status = "no pictures"; continue; }
        r.status = "opened";
        await page.waitForTimeout(400);
        keep(`${r.id}-${t.trim().replaceAll(":", "m")}s.jpg`, await pic(85));
      }
    }
  }
} catch (e) {
  if (ended) process.exit();
  r.status = r.files.some((f) => f.name.endsWith(".jpg")) || (r.files.length && r.kind !== "video") ? "partly opened" : r.kind === "video" ? "no pictures" : "not opened";
  r.why = e.message.split("\n")[0];
} finally {
  await browser.close().catch(() => {});
}
if (!ended) (ended = true), save(r);
