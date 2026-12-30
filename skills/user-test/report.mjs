// Turns findings.json into the report page: index.html with its pictures beside it.
//   node report.mjs findings.json out-folder
// {
//   "app": "Choir dues", "date": "December 29, 2026", "where": "Local app, test database",
//   "summary": "One or two sentences: can people do their jobs, and what is left.",
//   "project": "/full/path/to/the/repo", "link": "the artifact's address, once it has one",
//   "people":   [{ "who": "June, treasurer", "job": "Record a check", "before": "no", "after": "yes", "note": "" }],
//   "decide":   [{ "title": "", "who": "", "happened": "", "suggest": "", "why": "why this needs the owner", "shots": ["a.png"],
//                  "yes": "Approve the build", "no": "Decline the feature" }],
//   "fixed":    [{ "title": "", "who": "", "happened": "", "change": "", "check": "how it was confirmed", "commit": "", "before": "a.png", "after": "b.png" }],
//   "unfixed":  [{ "title": "", "note": "clearly broken, but the fix failed or was too big" }],
//   "dropped":  ["reported by a persona, could not be reproduced"],
//   "good":     ["worked well"], "untested": ["not covered"]
// }
// before and after are yes, partly, no, or none for a visit that did not happen. Picture paths are relative to
// findings.json. Empty lists are left out. "project", "link", "yes" and "no" are optional: set the last two when a
// decision is not something to build ("Ask the client", "Skip it").
//
// Each decision has two buttons and a note. "Copy all" puts the answers on the clipboard as a message to Claude Code,
// with the full path of every picture, so build the page in the folder where it will stay.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const [from, to] = process.argv.slice(2)
if (!from || !to) { console.error('node report.mjs findings.json out-folder'); process.exit(1) }
const d = JSON.parse(readFileSync(from, 'utf8')), out = resolve(to), L = k => d[k] ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
for (const k of ['app', 'date', 'where', 'summary']) if (!d[k]) throw new Error(`findings.json needs "${k}"`)
for (const f of L('decide')) if (!f.title || !f.happened || !f.suggest || !f.why || !f.shots?.length) throw new Error(`Each "decide" item needs title, happened, suggest, why and a picture: ${f.title}`)
for (const f of L('fixed')) if (!f.title || !f.happened || !f.change || !f.check) throw new Error(`Each "fixed" item needs title, happened, change and check: ${f.title}`)
for (const p of L('people')) for (const k of ['before', 'after']) if (!['yes', 'partly', 'no', 'none'].includes(p[k])) throw new Error(`${p.who}: "${k}" must be yes, partly, no or none`)

mkdirSync(out, { recursive: true })
let n = 0
const copy = file => {
  const name = `shot-${++n}${extname(file)}`
  copyFileSync(resolve(dirname(from), file), resolve(out, name))
  return name
}
const pic = (file, label, name = file && copy(file)) => {
  if (!file) return ''
  return `<figure><a href="${name}"><img src="${name}" alt="${e(label)}" loading="lazy"></a><figcaption>${e(label)}</figcaption></figure>`
}
const row = (k, v) => v ? `<dt>${k}</dt><dd>${e(v)}</dd>` : ''
// Every section that has something in it also gets a line in the contents, with its items under it if they have names.
const toc = []
const part = (id, title, note, body, names = '') => {
  if (!body) return ''
  toc.push(`<li><a href="#${id}">${title}</a>${names}</li>`)
  return `<section id="${id}"><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}${body}</section>`
}
const links = (id, k) => L(k).map((f, i) => `<li><a href="#${id}-${i + 1}">${e(f.title)}</a>${k === 'decide' ? '<span></span>' : ''}</li>`).join('')
const list = k => L(k).length ? `<ul>${L(k).map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''
const count = (c, one, many) => `${c} ${c === 1 ? one : many}`

const items = [], decide = L('decide').map((f, i) => {
  const names = f.shots.map(copy)
  items.push({ n: i + 1, title: f.title, who: f.who, happened: f.happened, suggest: f.suggest, shots: names.map(s => resolve(out, s)) })
  return `<article id="decide-${i + 1}" data-q="${i}"><h3>${i + 1}. ${e(f.title)}</h3><dl>${row('Who', f.who)}${row('What happened', f.happened)}${row('Suggestion', f.suggest)}${row('Why it needs you', f.why)}</dl>
<div class="act"><button type="button" data-v="yes" aria-pressed="false">${e(f.yes || 'Approve the build')}</button><button type="button" data-v="no" aria-pressed="false">${e(f.no || 'Decline the feature')}</button><textarea rows="1" placeholder="Note" aria-label="Note on ${e(f.title)}"></textarea></div>
<div class="shots">${f.shots.map((s, j) => pic(s, f.shots.length > 1 ? `Picture ${j + 1}` : 'What they saw', names[j])).join('')}</div></article>`
}).join('')
const fixed = L('fixed').map((f, i) => `<article id="fixed-${i + 1}"><h3>${e(f.title)}</h3><dl>${row('Who', f.who)}${row('What happened', f.happened)}${row('What changed', f.change)}${row('Confirmed by', f.check)}${row('Commit', f.commit)}</dl><div class="shots">${pic(f.before, 'Before')}${pic(f.after, 'After')}</div></article>`).join('')
const unfixed = L('unfixed').map(f => `<li><b>${e(f.title)}.</b> ${e(f.note)}</li>`).join('')
const people = L('people').map(p => `<tr><td><b>${e(p.who)}</b><br>${e(p.job)}${p.note ? `<br><small>${e(p.note)}</small>` : ''}</td>${[p.before, p.after].map(v => `<td class="${v}">${v === 'none' ? 'no visit' : v}</td>`).join('')}</tr>`).join('')

const sections = [
  `<div class="ask">${part('decide', 'For you to decide', 'Nothing here has been changed. Approve or decline each one, then press Copy all at the bottom and paste it into Claude Code.', decide, `<ol>${links('decide', 'decide')}</ol>`)}</div>`,
  part('broken', 'Still broken', '', unfixed && `<ul>${unfixed}</ul>`),
  part('fixed', 'Fixed', 'Clear problems, fixed and checked again.', fixed, `<details><summary>Show all ${L('fixed').length}</summary><ul>${links('fixed', 'fixed')}</ul></details>`),
  part('people', 'Did each person finish their job?', '', people && `<table><thead><tr><th>Person and job</th><th>Before</th><th>After</th></tr></thead><tbody>${people}</tbody></table>`),
  part('good', 'Worked well', '', list('good')),
  part('not-reproduced', 'Reported, but could not be reproduced', '', list('dropped')),
  part('untested', 'Not tested', '', list('untested')),
].join('\n')

writeFileSync(resolve(out, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.app)} user test</title>
<meta name="claude:search" content="User test report. Opens with a clickable contents list. Lists decisions for the owner with screenshots, each with buttons to approve or decline and a note, and a button that copies all the answers to paste into a coding agent. Then what was fixed with before and after pictures, whether each test person finished their job, and what was not tested.">
<meta name="viewport" content="width=device-width">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#14171a);--ink:light-dark(#15181b,#eceff1);--soft:light-dark(#565f66,#a9b2b8);--line:light-dark(#d9dee1,#343b40);--ask:light-dark(#fff3d6,#3a2e10);--yes:light-dark(#17663a,#7fd6a2);--no:light-dark(#a8201a,#ff9d95);--mid:light-dark(#805300,#f0c46a);--focus:light-dark(#1b5fc1,#8ab8ff)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:960px;margin:auto;padding:32px 20px 72px}
h1{font-size:clamp(30px,5vw,42px);line-height:1.1;margin:0 0 8px}h2{font-size:25px;line-height:1.2;margin:48px 0 6px}h3{font-size:18px;line-height:1.3;margin:0 0 10px}
p,li{max-width:70ch}p{margin:0 0 12px}.meta,small,figcaption,dt{color:var(--soft)}
.total{font-size:20px;font-weight:600;margin-top:18px}
article{border:1px solid var(--line);border-radius:10px;padding:18px;margin:14px 0}.ask article{background:var(--ask)}
dl{display:grid;grid-template-columns:140px minmax(0,1fr);gap:6px 14px;margin:0}dd{margin:0}
.shots{display:flex;flex-wrap:wrap;gap:14px;margin-top:14px}.shots:empty{display:none}figure{margin:0;flex:0 1 auto;max-width:100%}
img{display:block;max-width:100%;max-height:460px;border:1px solid var(--line);border-radius:6px}figcaption{font-size:14px;margin-top:4px}
table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:10px 10px 10px 0;border-bottom:1px solid var(--line)}
.yes{color:var(--yes)}.no{color:var(--no)}.partly{color:var(--mid)}.none{color:var(--soft)}td[class]{font-weight:600}td[class],th+th{white-space:nowrap;overflow-wrap:normal}
button,textarea{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--soft);border-radius:8px;min-height:44px;padding:9px 16px}button{font-weight:600;cursor:pointer}button:hover{border-color:var(--ink)}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.act{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}.act textarea{flex:1 1 220px;resize:vertical;field-sizing:content;max-height:200px}
[data-v=yes][aria-pressed=true]{background:var(--yes);border-color:var(--yes);color:var(--bg)}[data-v=no][aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.ask article.done{background:var(--bg)}
nav h2{margin-top:32px}nav ul,nav ol{margin:0;padding:0;list-style:none}nav>ul>li{padding:10px 0;border-top:1px solid var(--line);max-width:none}nav>ul>li>a{font-weight:600}
nav ol,nav details ul{columns:2 340px;column-gap:32px;margin-top:4px}nav ol{padding-left:24px;list-style:decimal}nav li li{break-inside:avoid;padding:3px 0}
nav span{margin-left:8px;font-weight:600;white-space:nowrap}summary{cursor:pointer;color:var(--soft);padding:4px 0}
a{color:var(--focus);text-underline-offset:3px;text-decoration-thickness:1px}section,article,nav{scroll-margin-top:16px}
.bar{position:sticky;bottom:0;background:var(--bg);border-top:1px solid var(--line)}.bar>div{max-width:960px;margin:auto;padding:12px 20px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between}
.bar #n{flex:1}.bar a{padding:10px 0}.bar button{background:var(--ink);border-color:var(--ink);color:var(--bg);min-width:104px}.bar button:disabled{opacity:.45;cursor:default}
#text{display:block;width:100%;height:220px;font-size:14px}#text[hidden]{display:none}
@media(max-width:560px){dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:8px}}
</style></head><body><main>
<h1>${e(d.app)} user test</h1><p class="meta">${e(d.date)}. ${e(d.where.replace(/\.$/, ''))}.</p><p>${e(d.summary)}</p>
<p class="total">${count(L('decide').length, 'thing', 'things')} for you to decide. ${count(L('fixed').length, 'problem', 'problems')} fixed.${unfixed ? ` ${L('unfixed').length} still broken.` : ''}</p>
<nav id="contents" aria-label="Contents"><h2>Contents</h2><ul>${toc.join('')}</ul></nav>
${sections}
</main>
<footer class="bar"><div><a href="#contents">Contents</a>${items.length ? '<span id="n" role="status"></span><button type="button" id="copy">Copy all</button><textarea id="text" readonly hidden aria-label="Your answers"></textarea>' : ''}</div></footer>${items.length ? `
<script>
{
const D = ${JSON.stringify({ app: d.app, date: d.date, project: d.project, link: d.link, items }).replace(/</g, '\\u003c')}
const $ = s => document.querySelector(s), KEY = 'user-test ' + D.app + ' ' + D.date
// Answers are kept by title, so they are still there after a reload or a new version of the page.
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
const cards = [...document.querySelectorAll('[data-q]')], of = c => S[D.items[c.dataset.q].title] ??= {}
const note = q => (S[q.title]?.note || '').trim(), is = v => D.items.filter(q => (S[q.title]?.v || '') === v)

function message() {
  const yes = is('yes'), no = is('no'), open = is(''), asked = open.filter(note), left = open.filter(q => !note(q))
  const line = q => q.n + '. ' + q.title, mine = q => note(q) ? '\\n   My note: ' + note(q).replace(/\\n/g, '\\n   ') : ''
  const full = q => line(q) + (q.who ? '\\n   Who: ' + q.who : '') + '\\n   What happened: ' + q.happened + '\\n   Your suggestion: ' + q.suggest + mine(q) + '\\n   Pictures: ' + q.shots.join(', ')
  const part = (head, list, f) => list.length ? head + '\\n\\n' + list.map(f).join('\\n\\n') : ''
  return [
    'My answers to the ' + D.app + ' user test of ' + D.date + '.' + (D.project ? '\\nProject: ' + D.project : '') + (D.link ? '\\nReport: ' + D.link : ''),
    yes.length ? 'Go ahead with the approved ones now, following your suggestion and my notes. Look at the pictures first. Commit each one by itself, add a check for it, and do not push or deploy until I say so.' : '',
    part('APPROVED (' + yes.length + ')', yes, full),
    part('DECLINED (' + no.length + '). Do not build these, and record them as declined so they are not suggested again.', no, q => line(q) + mine(q)),
    part('NOT DECIDED, WITH A NOTE (' + asked.length + '). Answer me before building these.', asked, full),
    part('NOT ANSWERED (' + left.length + '). Leave these alone.', left, line),
  ].filter(Boolean).join('\\n\\n') + '\\n'
}
function draw() {
  for (const c of cards) { const v = of(c).v; c.classList.toggle('done', !!v); for (const b of c.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', b.dataset.v === v) }
  document.querySelectorAll('nav ol span').forEach((s, i) => { const v = S[D.items[i].title]?.v; s.className = v || ''; s.textContent = v === 'yes' ? 'Approved' : v === 'no' ? 'Declined' : '' })
  const y = is('yes').length, n = is('no').length, left = D.items.length - y - n
  $('#n').textContent = y + n ? [y && y + ' approved', n && n + ' declined', left && left + ' left'].filter(Boolean).join(', ') : D.items.length + ' to answer'
  $('#copy').disabled = !(y + n || D.items.some(note)); $('#copy').textContent = 'Copy all'; $('#text').hidden = true
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch {} draw() }
for (const c of cards) {
  const t = c.querySelector('textarea'); t.value = of(c).note || ''
  t.addEventListener('input', () => { of(c).note = t.value; save() })
  for (const b of c.querySelectorAll('[data-v]')) b.addEventListener('click', () => { const s = of(c); s.v = s.v === b.dataset.v ? '' : b.dataset.v; save() })
}
$('#copy').addEventListener('click', async () => {
  const text = message()
  try { await navigator.clipboard.writeText(text); $('#copy').textContent = 'Copied'; $('#n').textContent = 'Now paste it into Claude Code.' }
  catch { const t = $('#text'); t.hidden = false; t.value = text; t.focus(); t.select(); $('#n').textContent = 'The browser blocked copying. Copy this text yourself.' }
})
draw()
}
</script>` : ''}</body></html>
`)
console.log(`${resolve(out, 'index.html')}\n${n} pictures, ${L('decide').length} to decide, ${L('fixed').length} fixed`)
