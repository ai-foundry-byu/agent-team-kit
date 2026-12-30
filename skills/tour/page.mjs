// Builds the tour as one file to attach to an email: a flat list of things to do, each opening to its picture.
//   node page.mjs tour.json                      the page
//   node page.mjs tour.json --pdf /path/to/app   the page and a PDF, using that project's Playwright
// {
//   "file": "choir-dues-tour", "title": "Tour what's new in Choir dues", "accent": "#1f4e79",
//   "line": "4 stops, about 5 minutes. Sign in with your usual account.",
//   "stops": [{ "do": "Record a check for Ina Cole", "url": "https://...", "new": "You can do this yourself now.",
//     "shots": [{ "file": "check.png", "alt": "What the picture shows" }] }],
//   "also": ["changes with nothing to do"]
// }
// do: one command, starting with a verb. new: one short sentence on what changed. Leave shots out if the screen looks the same.
// For a sprint demo, also: "goal", "who" on each stop, "missed": [], "decide": [].
import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [from, flag, project] = process.argv.slice(2)
const fail = m => { console.error(m); process.exit(1) }
if (!from || (flag && (flag !== '--pdf' || !project))) fail('node page.mjs tour.json [--pdf /path/to/app]')
const d = JSON.parse(readFileSync(from, 'utf8')), here = dirname(resolve(from)), stops = d.stops ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
if (!d.title || !d.line) fail('tour.json needs "title" and "line"')
if (!stops.length) fail('A tour needs at least one stop')
const accent = d.accent ?? '#1f4e79'
if (!/^#[0-9a-f]{6}$/i.test(accent)) fail('accent must look like #1f4e79')
for (const s of stops) {
  if (typeof s.do !== 'string' || !s.do || !s.new) fail(`This stop needs do and new, one sentence each: ${s.do}`)
  if (s.do.length > 80 || s.new.length > 110) fail(`Too long. Keep do under 80 characters and new under 110: ${s.do}`)
  if (!/^https?:\/\//.test(s.url ?? '')) fail(`This stop needs a full link: ${s.do}`)
  if (/\/\/(localhost|127\.)/.test(s.url)) fail(`This link only works on your computer: ${s.do}`)
  for (const p of s.shots ?? []) if (!p.file || !p.alt) fail(`Each picture needs file and alt: ${s.do}`)
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
let pictures = 0
const picture = p => {
  const file = resolve(here, p.file), type = MIME[extname(file).toLowerCase()]
  if (!type) fail(`Use PNG, JPEG or WebP: ${p.file}`)
  statSync(file); pictures++
  return `<img src="data:${type};base64,${readFileSync(file).toString('base64')}" alt="${e(p.alt)}">`
}
const row = (s, i) => {
  const line = `<input type="checkbox" id="t${i}" aria-label="Done: ${e(s.do)}"><span class="n">${i + 1}</span><span class="say"><a href="${e(s.url)}" target="_blank" rel="noopener">${e(s.do)}</a><span class="new">${e(s.new)}${s.who ? ` <span class="who">${e(s.who)}</span>` : ''}</span></span>`
  return s.shots?.length ? `<li><details><summary>${line}<span class="see">Picture</span></summary><div class="shots">${s.shots.map(picture).join('')}</div></details></li>` : `<li><div class="row">${line}</div></li>`
}
const small = (title, a) => a?.length ? `<p class="small"><b>${title}</b> ${a.map(e).join(' ')}</p>` : ''

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.title)}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light;--a:${accent}}*{box-sizing:border-box;min-width:0}
body{margin:0;background:#fff;color:#15181c;font:17px/1.45 "Avenir Next","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
main{max-width:860px;margin:auto;padding:clamp(32px,7vw,80px) 24px 64px}
h1{font-size:clamp(30px,5vw,42px);line-height:1.1;font-weight:600;letter-spacing:-.02em;margin:0;text-wrap:balance}
.line{color:#59626b;margin:12px 0 0}.goal{margin:18px 0 0}
ol{list-style:none;margin:34px 0 30px;padding:0;border-top:1px solid #d9dee2}li{border-bottom:1px solid #d9dee2}
summary,.row{display:grid;grid-template-columns:22px 20px minmax(0,1fr) 76px;gap:14px;align-items:baseline;padding:17px 0}
summary{list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}summary:hover .see{color:var(--a)}
input{appearance:none;width:22px;height:22px;margin:0;border:1.5px solid #8f99a2;border-radius:6px;cursor:pointer;align-self:start;margin-top:3px;display:grid;place-items:center}
input:hover{border-color:var(--a)}input:checked{background:var(--a);border-color:var(--a)}input:checked::after{content:"\\2713";color:#fff;font-size:14px;font-weight:700;line-height:1}
.n{color:#59626b;font-variant-numeric:tabular-nums}
.say{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}
a{color:var(--a);font-weight:600;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}a:hover{text-decoration-thickness:2px}
.new{color:#3b444c}.who{color:#59626b;white-space:nowrap}.who::before{content:"("}.who::after{content:")"}
input:checked~.say{opacity:.5}
.see{text-align:right;color:#59626b;font-size:15px;white-space:nowrap}.see::after{content:"";display:inline-block;width:7px;height:7px;margin:0 3px 3px 9px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg)}details[open] .see::after{transform:rotate(-135deg);margin-bottom:-1px}
.shots{display:flex;flex-wrap:wrap;gap:16px;padding:4px 0 26px 70px}img{display:block;max-width:100%;max-height:520px;border:1px solid #d9dee2;border-radius:8px}
.small{margin:0 0 8px;color:#3b444c;font-size:16px}:focus-visible{outline:3px solid color-mix(in srgb,var(--a) 45%,#fff);outline-offset:3px}
@media(max-width:640px){.say{grid-template-columns:minmax(0,1fr);gap:3px}summary,.row{gap:10px}.shots{padding-left:0}}
@page{size:letter;margin:.7in}
@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{font-size:11.5pt}main{padding:0;max-width:none}h1{font-size:24pt}ol{margin:20px 0}summary,.row{padding:11px 0}.see{display:none}li{break-inside:avoid}.shots{padding:0 0 16px 70px}img{max-height:2.7in}.small{font-size:11pt}}
</style></head><body><main>
<h1>${e(d.title)}</h1><p class="line">${e(d.line)}</p>${d.goal ? `<p class="goal"><b>Sprint goal:</b> ${e(d.goal)}</p>` : ''}
<ol>${stops.map(row).join('\n')}</ol>
${small('Not finished:', d.missed)}${small('To decide:', d.decide)}${small('Also changed:', d.also)}
</main><script>{
const key = ${JSON.stringify(`tour ${d.title} ${stops.map(s => s.do).join('|')}`).replace(/</g, '\\u003c')}, ticks = [...document.querySelectorAll('input')]
try { const on = JSON.parse(localStorage.getItem(key)) ?? []; ticks.forEach((t, i) => { t.checked = !!on[i] }) } catch {}
for (const t of ticks) t.onchange = () => { try { localStorage.setItem(key, JSON.stringify(ticks.map(x => x.checked))) } catch {} }
addEventListener('beforeprint', () => { for (const x of document.querySelectorAll('details')) x.open = true })
}</script></body></html>
`
const name = d.file ?? 'tour', out = resolve(here, `${name}.html`)
writeFileSync(out, html)
console.log(`${out}\n${stops.length} stops, ${pictures} pictures, ${(html.length / 1e6).toFixed(1)} MB`)
if (stops.length > 8) console.log('More than 8 stops. Most readers will not finish; move some to "also".')
if (html.length > 10e6) console.log('Over 10 MB. Crop the pictures or save them as JPEG, or some mail servers will refuse it.')

if (flag) {
  const need = createRequire(join(resolve(project), 'package.json'))
  let chromium
  for (const k of ['playwright', '@playwright/test', 'playwright-core']) { try { chromium ??= need(k).chromium } catch {} }
  if (!chromium) fail(`No PDF: Playwright is not installed in ${project}`)
  const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })), p = await b.newPage(), pdf = resolve(here, `${name}.pdf`)
  await p.goto(pathToFileURL(out).href)
  await p.evaluate(() => { for (const x of document.querySelectorAll('details')) x.open = true })
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true })
  await b.close()
  console.log(pdf)
}
