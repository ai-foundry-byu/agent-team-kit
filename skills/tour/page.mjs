// Builds the tour as one file to attach to an email: the video first, then a flat list. What is new, try it, see it.
//   node page.mjs tour.json                      the page
//   node page.mjs tour.json --pdf /path/to/app   the page and a PDF, using that project's Playwright
// {
//   "file": "choir-dues-tour", "title": "Tour what's new in Choir dues", "accent": "#1f4e79",
//   "line": "4 stops, about 5 minutes. Sign in with your usual account.",
//   "stops": [{ "new": "You can record checks yourself.", "do": "Record a check for Ina Cole", "url": "https://...",
//     "shots": [{ "file": "check.png", "alt": "What the picture shows" }] }],
//   "also": ["changes with nothing to do"]
// }
// new: one short sentence on what changed. do: one command, starting with a verb. Leave shots out if the screen looks the same.
// The first picture shows as a small one that opens in place. Its top left corner is what shows, so crop to the change.
// "video": { "file": "tour.mp4", "poster": "tour-poster.jpg" } opens the page, and "at": 12 on a stop jumps to that second. video.mjs
// makes all three. A video over 7 MB is too big to email: put it where the reader can open it and add "url" to it.
// "practice": true allows links to this computer and prints "Practice copy" at the top, for a rehearsal before the app is live.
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
  if (!d.practice && /\/\/(localhost|127\.)/.test(s.url)) fail(`This link only works on your computer: ${s.do}. To rehearse before the app is live, add "practice": true`)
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
const LIMIT = 7e6, v = d.video
let film = ''
if (v) {
  if (!v.poster) fail('video needs a poster picture')
  if (v.url && !/^https?:\/\//.test(v.url)) fail('video.url must be a full link')
  const size = v.file ? statSync(resolve(here, v.file)).size : Infinity
  const poster = picture({ file: v.poster, alt: `Video: ${d.title}` })
  if (size > LIMIT && !v.url) fail(`The video is ${(size / 1e6).toFixed(1)} MB, too big to email. Shorten it, or upload it and add video.url.`)
  film = size > LIMIT
    ? `<a class="film" href="${e(v.url)}" target="_blank" rel="noopener">${poster}<span>Watch the video</span></a>`
    : `<div class="film"><video controls playsinline preload="metadata" aria-label="${e(d.title)}" poster="${poster.match(/src="([^"]+)/)[1]}" src="data:video/mp4;base64,${readFileSync(resolve(here, v.file)).toString('base64')}"></video><div class="paper">${poster}${v.url ? `<a href="${e(v.url)}">Watch the video</a>` : '<span>The video is in the HTML file.</span>'}</div></div>`
}
const plays = film.includes('<video'), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
const watch = s => (plays && s.at != null ? `<button type="button" class="at" data-at="${+s.at}">Watch at ${clock(s.at)}</button>` : '')
const row = (s, i) => {
  const line = `<input type="checkbox" id="t${i}" aria-label="Done: ${e(s.do)}"><span class="new">${e(s.new)}${s.who ? ` <span class="who">${e(s.who)}</span>` : ''}${watch(s)}</span><span class="do"><a href="${e(s.url)}" target="_blank" rel="noopener">${e(s.do)}</a></span>`
  if (!s.shots?.length) return `<li><div class="row">${line}</div></li>`
  const [first, ...others] = s.shots.map(picture)
  return `<li><details><summary>${line}<span class="see">${first}</span></summary>${others.length ? `<div class="others">${others.join('')}</div>` : ''}</details></li>`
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
.head,summary,.row{display:grid;grid-template-columns:22px minmax(0,1fr) minmax(0,1fr) 168px;gap:8px 26px}
.head{margin-top:38px;padding-bottom:9px;color:#59626b;font-size:15px}.head :first-child{grid-column:2}
ol{list-style:none;margin:0 0 30px;padding:0;border-top:1px solid #d9dee2}li{border-bottom:1px solid #d9dee2}
summary,.row{padding:20px 0;align-items:start}summary{list-style:none;cursor:pointer}summary::-webkit-details-marker{display:none}
input{appearance:none;width:22px;height:22px;margin:2px 0 0;border:1.5px solid #8f99a2;border-radius:6px;cursor:pointer;display:grid;place-items:center}
input:hover{border-color:var(--a)}input:checked{background:var(--a);border-color:var(--a)}input:checked::after{content:"\\2713";color:#fff;font-size:14px;font-weight:700;line-height:1}
a{color:var(--a);font-weight:600;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}a:hover{text-decoration-thickness:2px}
.who{color:#59626b;white-space:nowrap}.who::before{content:"("}.who::after{content:")"}
input:checked~*{opacity:.5}details[open] input:checked~.see{opacity:1}
img{display:block;border:1px solid #cfd5da;border-radius:7px}
.see img{width:168px;height:105px;object-fit:cover;object-position:left top;cursor:zoom-in}summary:hover .see img{border-color:var(--a)}
details[open] .see{grid-column:2/-1;margin-top:10px}details[open] .see img,.others img{width:auto;height:auto;max-width:100%;max-height:560px;cursor:zoom-out}
.others{display:flex;flex-wrap:wrap;gap:16px;padding:0 0 22px 48px}
.film{display:block;margin:30px 0 0}.film video,.film img{display:block;width:100%;border:1px solid #cfd5da;border-radius:10px;background:#fff}a.film span{display:block;margin-top:10px}.paper{display:none}
.at{display:block;margin:6px 0 0;padding:3px 0;border:0;background:none;color:#59626b;font:inherit;font-size:15px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.at:hover{color:var(--a)}
.small{margin:0 0 8px;color:#3b444c;font-size:16px}:focus-visible{outline:3px solid color-mix(in srgb,var(--a) 45%,#fff);outline-offset:3px}
@media(max-width:640px){.head{display:none}ol{margin-top:28px}summary,.row{grid-template-columns:22px minmax(0,1fr);gap:6px 14px}.do,.see{grid-column:2}.see{margin-top:6px}details[open] .see{grid-column:1/-1}.others{padding-left:0}}
@page{size:letter;margin:.7in}
@media print{.film video,.at{display:none}.paper{display:block}.film img{width:3.2in}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{font-size:11.5pt}main{padding:0;max-width:none}h1{font-size:24pt}.head{margin-top:20px}ol{margin-bottom:20px}summary,.row{padding:12px 0}.head,summary,.row{grid-template-columns:22px minmax(0,1fr) minmax(0,1fr)}li{break-inside:avoid}details[open] .see img,.others img{max-height:2.7in}.head :last-child{display:none}.small{font-size:11pt}}
</style></head><body><main>
${d.practice ? '<p><b>Practice copy. Do not send. Its links work only on the computer that made it.</b></p>' : ''}<h1>${e(d.title)}</h1><p class="line">${e(d.line)}</p>${d.goal ? `<p class="goal"><b>Sprint goal:</b> ${e(d.goal)}</p>` : ''}
${film}
<div class="head"><span>What's new</span><span>Try it</span><span>See it</span></div>
<ol>${stops.map(row).join('\n')}</ol>
${small('Not finished:', d.missed)}${small('To decide:', d.decide)}${small('Also changed:', d.also)}
</main><script>{
const key = ${JSON.stringify(`tour ${d.title} ${stops.map(s => s.do).join('|')}`).replace(/</g, '\\u003c')}, ticks = [...document.querySelectorAll('input')]
try { const on = JSON.parse(localStorage.getItem(key)) ?? []; ticks.forEach((t, i) => { t.checked = !!on[i] }) } catch {}
for (const t of ticks) t.onchange = () => { try { localStorage.setItem(key, JSON.stringify(ticks.map(x => x.checked))) } catch {} }
const v = document.querySelector('video')
for (const b of document.querySelectorAll('.at')) b.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); v.currentTime = +b.dataset.at + .05; v.play().catch(() => {}); v.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }
addEventListener('beforeprint', () => { for (const x of document.querySelectorAll('details')) x.open = true })
}</script></body></html>
`
const name = d.file ?? 'tour', out = resolve(here, `${name}.html`)
writeFileSync(out, html)
console.log(`${out}\n${stops.length} stops, ${pictures} pictures, ${(html.length / 1e6).toFixed(1)} MB`)
if (stops.length > 8) console.log('More than 8 stops. Most readers will not finish; move some to "also".')
if (html.length > 12e6) console.log('Over 12 MB. Shorten the video, or crop the pictures and save them as JPEG, or some mail servers will refuse it.')

if (flag) {
  let folder = '.'; try { folder = JSON.parse(readFileSync(join(resolve(project), 'checks.json'), 'utf8')).folder || '.' } catch {}
  const needs = [project, join(project, folder)].map(p => createRequire(join(resolve(p), 'package.json')))
  let chromium
  for (const k of ['playwright', '@playwright/test', 'playwright-core']) for (const need of needs) { try { chromium ??= need(k).chromium } catch {} }
  if (!chromium) fail(`No PDF: Playwright is not installed in ${project}`)
  const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })), p = await b.newPage(), pdf = resolve(here, `${name}.pdf`)
  await p.goto(pathToFileURL(out).href)
  await p.evaluate(() => { for (const x of document.querySelectorAll('details')) x.open = true })
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true })
  await b.close()
  console.log(pdf)
}
