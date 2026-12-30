// Builds the tour as one file to attach to an email: <name>.html beside tour.json, with the pictures inside it.
//   node page.mjs tour.json                      the page
//   node page.mjs tour.json --pdf /path/to/app   the page and a PDF, using that project's Playwright
// {
//   "file": "choir-dues-tour", "app": "Choir dues", "title": "Three new things to try", "accent": "#1f4e79",
//   "intro": "One or two sentences: what shipped and why it matters to them.",
//   "date": "December 29, 2026", "from": "Scott", "minutes": 6, "signin": "Use your usual account.",
//   "stops": [{ "title": "Record a check", "url": "https://...", "link": "Open Payments", "minutes": 3,
//     "do": ["Choose Record a check", "Enter any amount and choose Save"], "expect": "What they will see.",
//     "note": "Anything simulated, or that sends or saves something real.",
//     "shots": [{ "file": "check.png", "alt": "What the picture shows", "label": "Before" }] }],
//   "more": ["smaller things to look at"], "also": ["changes they will not see"], "ask": "The one question."
// }
// For a sprint demo, also: "goal", "missed": [], "decide": [] (in place of ask), and on each stop "who" and "ask".
// accent is the app's own main color, dark enough for white text. Leave shots out when the screen looks the same.
import { createRequire } from 'node:module'
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [from, flag, project] = process.argv.slice(2)
const fail = m => { console.error(m); process.exit(1) }
if (!from || (flag && (flag !== '--pdf' || !project))) fail('node page.mjs tour.json [--pdf /path/to/app]')
const d = JSON.parse(readFileSync(from, 'utf8')), here = dirname(resolve(from)), stops = d.stops ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

for (const k of ['app', 'title', 'intro', 'date', 'from', 'minutes']) if (!d[k]) fail(`tour.json needs "${k}"`)
if (!d.ask && !d.decide?.length) fail('tour.json needs "ask", or "decide" for a sprint demo')
if (!stops.length) fail('A tour needs at least one stop')
const accent = d.accent ?? '#1f4e79'
if (!/^#[0-9a-f]{6}$/i.test(accent)) fail('accent must look like #1f4e79')
const light = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
if (1.05 / (0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2] + 0.05) < 4.5) fail(`White text is hard to read on ${accent}. Use a darker shade.`)
for (const s of stops) {
  if (!s.title || !Array.isArray(s.do) || !s.do.length || !s.expect) fail(`This stop needs title, do (a list) and expect: ${s.title}`)
  if (!/^https?:\/\//.test(s.url ?? '')) fail(`This stop needs a full link: ${s.title}`)
  if (/\/\/(localhost|127\.)/.test(s.url)) fail(`This link only works on your computer: ${s.title}`)
  for (const p of s.shots ?? []) if (!p.file || !p.alt) fail(`Each picture needs file and alt: ${s.title}`)
}

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }
let bytes = 0, pictures = 0
const picture = p => {
  const file = resolve(here, p.file), type = MIME[extname(file).toLowerCase()]
  if (!type) fail(`Use PNG, JPEG or WebP: ${p.file}`)
  bytes += statSync(file).size; pictures++
  return `<figure>${p.label ? `<figcaption>${e(p.label)}</figcaption>` : ''}<img src="data:${type};base64,${readFileSync(file).toString('base64')}" alt="${e(p.alt)}"></figure>`
}
const items = a => a.map(x => `<li>${e(x)}</li>`).join('')
const block = (title, a) => a?.length ? `<section><h2>${title}</h2><ul>${items(a)}</ul></section>` : ''
const asks = d.decide?.length ? d.decide : [d.ask]
const notes = [...stops.map((s, i) => `${i + 1}. ${s.title}`), ...asks]
const min = n => `${e(n)} min`

const stop = (s, i) => `<article id="stop-${i + 1}">
<header><input type="checkbox" id="t${i}" class="tick"><label for="t${i}"><span class="n">${i + 1}</span><h2>${e(s.title)}</h2></label>
<p class="by">${[s.who && e(s.who), s.minutes && min(s.minutes)].filter(Boolean).join(', ')}</p></header>
<div class="body${s.shots?.length ? '' : ' plain'}"><div class="text">
<a class="open" href="${e(s.url)}" target="_blank" rel="noopener">${e(s.link ?? 'Open this screen')}</a>
<ol>${items(s.do)}</ol>
<h3>You will see</h3><p>${e(s.expect)}</p>
${s.note ? `<p class="note">${e(s.note)}</p>` : ''}
<label class="say" for="a${i}">${e(s.ask ?? 'Notes')}</label><textarea id="a${i}" rows="2"></textarea>
</div>${s.shots?.length ? `<div class="shots">${s.shots.map(picture).join('')}</div>` : ''}</div>
</article>`

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.app)}: ${e(d.title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light;--a:${accent};--ink:#16191d;--soft:#5a636c;--line:#dfe3e7;--wash:color-mix(in srgb,var(--a) 7%,#fff)}
*{box-sizing:border-box;min-width:0}html{scroll-behavior:smooth}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.55 "Avenir Next","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;overflow-wrap:break-word}
h1,h2,h3,p,ol,ul,figure{margin:0}a{color:var(--a)}:focus-visible{outline:3px solid color-mix(in srgb,var(--a) 45%,#fff);outline-offset:3px}
.in{max-width:1240px;margin:auto;padding-inline:clamp(20px,4vw,48px)}
.top{background:var(--a);color:#fff;padding-block:clamp(36px,6vw,72px)}
.top h1{font-size:clamp(34px,5vw,54px);line-height:1.06;font-weight:600;letter-spacing:-.02em;max-width:18ch;text-wrap:balance}
.top p{font-size:19px;line-height:1.5;max-width:62ch;margin-top:18px}.top .app{margin:0 0 14px;font-size:16px;font-weight:600}
.top .meta{font-size:16px;margin-top:22px;max-width:none}
.main{display:grid;grid-template-columns:250px minmax(0,1fr);gap:clamp(32px,5vw,72px);padding-block:44px 72px}
nav{position:sticky;top:32px;align-self:start}nav ol{list-style:none;padding:0}
nav li a{display:grid;grid-template-columns:26px 1fr auto;gap:10px;padding:11px 0;border-bottom:1px solid var(--line);text-decoration:none;color:var(--ink);line-height:1.35}
nav li a:hover{color:var(--a)}nav small{color:var(--soft);font-size:14px;white-space:nowrap}
nav b{width:22px;height:22px;border:1.5px solid #aab2ba;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:600;color:var(--soft)}
nav .done b{background:var(--a);border-color:var(--a);color:#fff;font-size:0}nav .done b::after{content:"\\2713";font-size:13px}nav .done a{color:var(--soft)}
#count{font-weight:600;margin-bottom:8px}
.goal{background:var(--wash);border-radius:12px;padding:20px 24px;margin-bottom:36px;font-size:18px}.goal b{display:block;font-size:15px;color:var(--a)}
article{padding-bottom:44px;margin-bottom:36px;border-bottom:1px solid var(--line);scroll-margin-top:24px}
article header{display:grid;grid-template-columns:28px 1fr auto;gap:14px;align-items:center}
.tick{appearance:none;width:28px;height:28px;margin:0;border:2px solid #98a2ab;border-radius:7px;cursor:pointer;display:grid;place-items:center;background:#fff}
.tick:hover{border-color:var(--a)}.tick:checked{background:var(--a);border-color:var(--a)}.tick:checked::after{content:"\\2713";color:#fff;font-size:18px;font-weight:700}
header label{display:flex;gap:10px;align-items:baseline;cursor:pointer}h2{font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-.01em;text-wrap:balance}.n{font-size:26px;font-weight:600;color:var(--a)}
.by{color:var(--soft);font-size:15px;white-space:nowrap}
.body{display:grid;grid-template-columns:minmax(230px,5fr) minmax(0,9fr);gap:32px;margin-top:24px;align-items:start}.body.plain{grid-template-columns:minmax(0,620px)}
article:has(.tick:checked){padding-bottom:18px;margin-bottom:18px}article:has(.tick:checked) .body{display:none}article:has(.tick:checked) h2{color:var(--soft);font-size:19px}article:has(.tick:checked) .n{font-size:19px}
.open{display:inline-block;background:var(--a);color:#fff;text-decoration:none;font-weight:600;padding:11px 20px;border-radius:8px}.open:hover{filter:brightness(1.15)}
.text ol{padding-left:22px;margin:20px 0}.text li{margin-bottom:8px;padding-left:4px}.text li::marker{color:var(--a);font-weight:600}
h3{font-size:16px;font-weight:600}.note{margin-top:16px;background:#fff6dc;border-radius:8px;padding:10px 14px;font-size:15px}
.say{display:block;font-weight:600;margin-top:22px;line-height:1.4}
textarea{width:100%;margin-top:8px;padding:10px 12px;font:inherit;border:1px solid #b9c1c8;border-radius:8px;resize:vertical;background:#fff;color:inherit}
.shots{display:flex;flex-wrap:wrap;gap:18px}.shots figure{flex:0 1 auto;max-width:100%}
img{display:block;max-width:100%;max-height:540px;border-radius:10px;border:1px solid var(--line);box-shadow:0 10px 30px rgb(20 30 40/.12);cursor:zoom-in}figcaption{font-weight:600;font-size:15px;margin-bottom:8px}
.rest{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:32px;margin-bottom:44px}.rest:empty{display:none}.rest h2{font-size:19px;margin-bottom:8px}.rest ul{padding-left:20px}.rest li{margin-bottom:6px}
.last{background:var(--wash);border-radius:14px;padding:clamp(22px,3vw,36px)}.last>h2{margin-bottom:4px}
button{font:inherit;font-weight:600;background:var(--a);color:#fff;border:0;border-radius:8px;padding:12px 22px;margin-top:22px;cursor:pointer}#said{margin-left:12px}
dialog{border:0;padding:0;background:none;max-width:96vw;max-height:96vh}dialog::backdrop{background:rgb(10 14 18/.82)}dialog img{max-width:96vw;max-height:96vh;cursor:zoom-out}
html:not(.js) :is(textarea,.say.free,button,#count){display:none}
@media(max-width:900px){.main{grid-template-columns:minmax(0,1fr)}nav{position:static}.body{grid-template-columns:minmax(0,1fr)}}
@media(max-width:520px){article header{grid-template-columns:28px 1fr}.by{grid-column:2}h2,.n{font-size:22px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@page{size:letter;margin:.55in}
@media print{*{print-color-adjust:exact;-webkit-print-color-adjust:exact}body{font-size:11.5pt}.in{padding-inline:0}.top{padding:26px 28px;border-radius:12px}.top h1{font-size:30pt}.top p{font-size:13pt;margin-top:10px}.main{display:block;padding-block:22px 0}
nav,textarea,button,#said,.say.free{display:none!important}article{break-inside:avoid;padding-bottom:22px;margin-bottom:22px}article .body,article:has(.tick:checked) .body{display:grid;grid-template-columns:5fr 8fr;gap:22px;margin-top:14px}.body.plain{grid-template-columns:1fr!important}
h2,.n{font-size:17pt}img{max-height:4.6in;box-shadow:none}.open{padding:7px 14px}.text ol{margin:12px 0}.last,.goal,.rest section{break-inside:avoid}}
</style><script>document.documentElement.classList.add('js')</script></head><body>
<div class="top"><div class="in"><p class="app">${e(d.app)}</p><h1>${e(d.title)}</h1><p>${e(d.intro)}</p>
<p class="meta">${stops.length} ${stops.length === 1 ? 'step' : 'steps'}, about ${e(d.minutes)} minutes. ${d.signin ? e(d.signin) + ' ' : ''}From ${e(d.from)}, ${e(d.date)}.</p></div></div>
<div class="in main"><nav aria-label="Steps"><p id="count" role="status"></p><ol>${stops.map((s, i) => `<li><a href="#stop-${i + 1}"><b>${i + 1}</b><span>${e(s.title)}</span><small>${s.minutes ? min(s.minutes) : ''}</small></a></li>`).join('')}</ol></nav>
<main>${d.goal ? `<p class="goal"><b>Sprint goal</b>${e(d.goal)}</p>` : ''}
${stops.map(stop).join('\n').replace(/<label class="say" for="(a\d+)">Notes</g, '<label class="say free" for="$1">Notes<')}
<div class="rest">${block('Smaller things to notice', d.more)}${block('Also changed, nothing to try', d.also)}${block('Planned, not finished', d.missed)}</div>
<div class="last"><h2>${d.decide?.length ? 'Decisions we need' : 'One question for you'}</h2>
${asks.map((q, i) => `<label class="say" for="q${i}">${asks.length > 1 ? `${i + 1}. ` : ''}${e(q)}</label><textarea id="q${i}" rows="2"></textarea>`).join('')}
<button id="copy">Copy my notes</button><span id="said" role="status"></span></div>
</main></div><dialog id="big" aria-label="Larger picture"></dialog>
<script>{
const $ = s => [...document.querySelectorAll(s)], names = ${JSON.stringify(notes).replace(/</g, '\\u003c')}
const key = ${JSON.stringify(`tour ${d.app} ${d.date} ${d.title}`).replace(/</g, '\\u003c')}, ticks = $('.tick'), boxes = $('textarea'), said = document.getElementById('said')
let kept = {}; try { kept = JSON.parse(localStorage.getItem(key)) ?? {} } catch {}
for (const x of ticks) x.checked = !!kept[x.id]
for (const x of boxes) x.value = kept[x.id] ?? ''
const show = () => {
  ticks.forEach((x, i) => $('nav li')[i].classList.toggle('done', x.checked))
  const n = ticks.filter(x => x.checked).length
  document.getElementById('count').textContent = n === ticks.length ? 'All done. Thank you.' : n + ' of ' + ticks.length + ' done'
}
const keep = () => { try { localStorage.setItem(key, JSON.stringify(Object.fromEntries([...ticks.map(x => [x.id, x.checked]), ...boxes.map(x => [x.id, x.value])]))) } catch {} }
for (const x of ticks) x.onchange = () => { show(); keep() }
for (const x of boxes) x.oninput = keep
$('nav a').forEach((a, i) => a.addEventListener('click', () => { if (ticks[i].checked) { ticks[i].checked = false; show(); keep() } }))
show()
document.getElementById('copy').onclick = () => {
  const text = names.map((n, i) => { const v = boxes[i].value.trim(), t = ticks[i]; return v || t ? n + (t ? (t.checked ? ' (done)' : ' (not done)') : '') + (v ? '\\n   ' + v : '') : '' }).filter(Boolean).join('\\n')
  const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select()
  const ok = document.execCommand('copy'); t.remove()
  said.textContent = ok ? 'Copied. Paste it into your reply.' : 'Could not copy. Select your notes by hand.'
}
const big = document.getElementById('big')
for (const x of $('.shots img')) x.onclick = () => { big.replaceChildren(x.cloneNode()); big.showModal() }
big.onclick = () => big.close()
}</script></body></html>
`
const name = d.file ?? 'tour', out = resolve(here, `${name}.html`)
writeFileSync(out, html)
console.log(`${out}\n${stops.length} stops, ${pictures} pictures, ${(html.length / 1e6).toFixed(1)} MB`)
if (stops.length > 8) console.log('More than 8 stops. Most readers will not finish; move some to "more".')
if (html.length > 10e6) console.log('Over 10 MB. Crop the pictures or save them as JPEG, or some mail servers will refuse it.')

if (flag) {
  const need = createRequire(join(resolve(project), 'package.json'))
  let chromium
  for (const k of ['playwright', '@playwright/test', 'playwright-core']) { try { chromium ??= need(k).chromium } catch {} }
  if (!chromium) fail(`No PDF: Playwright is not installed in ${project}`)
  const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })), p = await b.newPage(), pdf = resolve(here, `${name}.pdf`)
  await p.goto(pathToFileURL(out).href)
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true })
  await b.close()
  console.log(pdf)
}
