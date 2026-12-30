// Turns findings.json into the report page: index.html with its pictures beside it.
//   node report.mjs findings.json out-folder
// {
//   "app": "Choir dues", "date": "December 29, 2026", "where": "Local app, test database",
//   "summary": "One or two sentences: can people do their jobs, and what is left.",
//   "project": "/full/path/to/the/repo", "link": "the artifact's address, once it has one",
//   "people":   [{ "who": "June, treasurer", "job": "Record a check", "before": "no", "after": "yes", "note": "" }],
//   "decide":   [{ "title": "", "for": "Treasurer, Members", "size": "Small", "who": "", "happened": "", "suggest": "",
//                  "why": "why this needs the owner", "shots": ["a.png"], "yes": "Approve", "no": "Decline" }],
//   "fixed":    [{ "title": "", "for": "Members", "rank": "High", "who": "", "happened": "", "change": "",
//                  "check": "how it was confirmed", "commit": "", "before": "a.png", "after": "b.png" }],
//   "unfixed":  [{ "title": "", "note": "clearly broken, but the fix failed or was too big" }],
//   "dropped":  ["reported by a persona, could not be reproduced"],
//   "good":     ["worked well"], "untested": ["not covered"]
// }
// "for" is who it affects, separated by commas. "size" is None, Small, Medium or Large. "rank" is High, Medium or Low.
// "before" and "after" are yes, partly, no, or none for a visit that did not happen. Picture paths are relative to
// findings.json. Empty lists are left out. "project", "link", "yes" and "no" are optional: set the last two when a
// decision is not something to build ("Ask them", "Skip").
//
// The page is one table per tab. A row opens a drawer with the details and pictures, and any number can be open.
// Each decision is answered in its row, with a note in its drawer. "Copy all" puts the answers on the clipboard as a
// message to Claude Code, with the full path of every picture, so build the page in the folder where it will stay.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const [from, to] = process.argv.slice(2)
if (!from || !to) { console.error('node report.mjs findings.json out-folder'); process.exit(1) }
const d = JSON.parse(readFileSync(from, 'utf8')), out = resolve(to), L = k => d[k] ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const need = (k, f, keys) => { for (const x of keys) if (!f[x]?.length) throw new Error(`Each "${k}" item needs "${x}": ${f.title ?? f.who}`) }
const oneOf = (f, x, list) => { if (!list.includes(f[x])) throw new Error(`"${x}" must be one of ${list.join(', ')}: ${f.title ?? f.who}`) }
const SIZE = ['None', 'Small', 'Medium', 'Large'], RANK = ['Low', 'Medium', 'High']
need('page', d, ['app', 'date', 'where', 'summary'])
for (const f of L('decide')) { need('decide', f, ['title', 'for', 'happened', 'suggest', 'why', 'shots']); oneOf(f, 'size', SIZE) }
for (const f of L('fixed')) { need('fixed', f, ['title', 'for', 'happened', 'change', 'check']); oneOf(f, 'rank', RANK) }
for (const p of L('people')) for (const k of ['before', 'after']) oneOf(p, k, ['yes', 'partly', 'no', 'none'])

mkdirSync(out, { recursive: true })
let n = 0
const copy = file => {
  const name = `shot-${++n}${extname(file)}`
  copyFileSync(resolve(dirname(from), file), resolve(out, name))
  return name
}
const pic = (name, label) => `<figure><button type="button" class="pic" aria-label="Enlarge: ${e(label)}"><img src="${name}" alt="${e(label)}" loading="lazy"></button><figcaption>${e(label)}</figcaption></figure>`
const row = (k, v) => v ? `<dt>${k}</dt><dd>${e(v)}</dd>` : ''
const list = k => `<ul>${L(k).map(x => `<li>${e(x)}</li>`).join('')}</ul>`
const chevron = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'

// One table. cols: [heading, class, filter label or '']. rows: { id, cells: [[html, value to sort and filter by]], more }.
function table(id, noun, cols, rows) {
  const opts = i => [...new Set(rows.flatMap(r => String(r.cells[i][1]).split(', ')))]
  const filters = cols.map((c, i) => c[2] ? `<select data-col="${i}" aria-label="${c[2]}"><option value="">${c[2]}</option>${(c[3] ?? opts(i).sort()).map(o => `<option>${e(o)}</option>`).join('')}</select>` : '').join('')
  return `<div class="tools"><input type="search" placeholder="Search" aria-label="Search ${noun}">${filters}<button type="button" class="all">Open all</button><span class="count" role="status" data-noun="${noun}"></span></div>
<table><thead><tr>${cols.map(c => `<th class="${c[1]}"><button type="button">${c[0]}</button></th>`).join('')}</tr></thead>
${rows.map(r => `<tbody id="${id}-${r.id}"${r.q === undefined ? '' : ` data-q="${r.q}"`}><tr class="row">${r.cells.map(([html, v], i) => `<td class="${cols[i][1]}" data-s="${e(v)}" data-l="${cols[i][0]}">${cols[i][1] === 'title' ? `<button type="button" class="open" aria-expanded="false" aria-controls="${id}-${r.id}-more">${chevron}<span>${html}</span></button>` : html}</td>`).join('')}</tr>
<tr class="more" id="${id}-${r.id}-more" hidden><td colspan="${cols.length}"><div class="drawer">${r.more}</div></td></tr></tbody>`).join('\n')}</table><p class="none-left" hidden>Nothing matches.</p>`
}

const items = [], decide = L('decide').map((f, i) => {
  const names = f.shots.map(copy)
  items.push({ n: i + 1, title: f.title, for: f.for, who: f.who, happened: f.happened, suggest: f.suggest, shots: names.map(s => resolve(out, s)) })
  const b = (v, label) => `<button type="button" data-v="${v}" aria-pressed="false" aria-label="${e(label)}: ${e(f.title)}">${e(label)}</button>`
  return {
    id: i + 1, q: i,
    cells: [[i + 1, i + 1], [e(f.title), f.title], [e(f.suggest), f.suggest], [e(f.for), f.for], [f.size, f.size], [`<div class="act">${b('yes', f.yes || 'Approve')}${b('no', f.no || 'Decline')}</div>`, 'Not answered']],
    more: `<div><dl>${row('Found by', f.who)}${row('What happened', f.happened)}${row('Why it needs you', f.why)}</dl><textarea rows="2" placeholder="Note" aria-label="Note on ${e(f.title)}"></textarea></div><div class="shots">${names.map((s, j) => pic(s, names.length > 1 ? `Picture ${j + 1}` : 'What they saw')).join('')}</div>`,
  }
})
const fixed = L('fixed').map((f, i) => ({
  id: i + 1,
  cells: [[i + 1, i + 1], [e(f.title), f.title], [e(f.change), f.change], [e(f.for), f.for], [f.rank, f.rank]],
  more: `<dl>${row('Found by', f.who)}${row('What happened', f.happened)}${row('Confirmed by', f.check)}${row('Commit', f.commit)}</dl><div class="shots">${f.before ? pic(copy(f.before), 'Before') : ''}${f.after ? pic(copy(f.after), 'After') : ''}</div>`,
}))
const answer = v => `<b class="${v}">${{ yes: 'Yes', partly: 'Partly', no: 'No', none: 'No visit' }[v]}</b>`
const people = L('people').map(p => `<tr><td data-l="Person">${e(p.who)}</td><td data-l="Job">${e(p.job)}</td><td data-l="Finished before">${answer(p.before)}</td><td data-l="Finished after">${answer(p.after)}</td><td data-l="Note">${e(p.note)}</td></tr>`).join('')

const notes = [['Worked well', 'good'], ['Reported, but could not be reproduced', 'dropped'], ['Not tested', 'untested']].filter(x => L(x[1]).length)
const tabs = [
  ['decide', 'To decide', decide.length, () => table('decide', 'decisions', [['No.', 'num'], ['Decision', 'title'], ['Suggestion', 'text'], ['For', 'for', 'For anyone'], ['Size', 'size', 'Any size', SIZE], ['Your answer', 'answer', 'Any answer', ['Not answered', 'Approved', 'Declined']]], decide)],
  ['broken', 'Still broken', L('unfixed').length, () => `<ul>${L('unfixed').map(f => `<li><b>${e(f.title)}.</b> ${e(f.note)}</li>`).join('')}</ul>`],
  ['fixed', 'Fixed', fixed.length, () => table('fixed', 'fixes', [['No.', 'num'], ['Problem', 'title'], ['What changed', 'text'], ['For', 'for', 'For anyone'], ['Importance', 'size', 'Any importance', [...RANK].reverse()]], fixed)],
  ['people', 'Testers', L('people').length, () => `<table class="plain"><thead><tr><th>Person</th><th>Job</th><th>Finished before</th><th>Finished after</th><th>Note</th></tr></thead><tbody>${people}</tbody></table>`],
  ['notes', 'Notes', notes.reduce((c, x) => c + L(x[1]).length, 0), () => notes.map(([t, k]) => `<h2>${t}</h2>${list(k)}`).join('')],
].filter(t => t[2])

writeFileSync(resolve(out, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.app)} user test</title>
<meta name="claude:search" content="User test report. A table of decisions for the owner, each with buttons to approve or decline and a drawer with details, screenshots and a note, and a button that copies all the answers to paste into a coding agent. Other tabs list what was fixed with before and after pictures, whether each test person finished their job, and what was not tested.">
<meta name="viewport" content="width=device-width">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#14171a);--ink:light-dark(#15181b,#eceff1);--soft:light-dark(#565f66,#a9b2b8);--line:light-dark(#d9dee1,#343b40);--open:light-dark(#f3f6f7,#1d2226);--yes:light-dark(#17663a,#7fd6a2);--no:light-dark(#a8201a,#ff9d95);--mid:light-dark(#805300,#f0c46a);--focus:light-dark(#1b5fc1,#8ab8ff)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,sans-serif;min-height:100vh;display:flex;flex-direction:column}
main{width:100%;max-width:1240px;margin:0 auto;padding:28px 20px 48px;flex:1}
h1{font-size:clamp(28px,4vw,38px);line-height:1.1;margin:0 0 6px}h2{font-size:20px;line-height:1.25;margin:28px 0 6px}
p,li{max-width:80ch}p{margin:0 0 10px}.meta,figcaption,dt,.count{color:var(--soft)}
button,textarea,input,select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--soft);border-radius:8px;min-height:44px;padding:8px 14px}
button{font-weight:600;cursor:pointer}button:hover{border-color:var(--ink)}:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
[role=tablist]{display:flex;flex-wrap:wrap;gap:4px 20px;border-bottom:1px solid var(--line);margin:22px 0 16px}
[role=tab]{border:0;border-radius:0;background:none;padding:8px 0;color:var(--soft)}[role=tab][aria-selected=true]{color:var(--ink);box-shadow:0 2px 0 var(--ink)}[role=tab] small{font-size:14px;font-weight:400;margin-left:5px}
.tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px}.tools input{flex:0 1 260px}.count{margin-left:auto}
table{width:100%;border-collapse:collapse;table-layout:fixed}th{position:sticky;top:0;z-index:2;background:var(--bg);text-align:left;box-shadow:0 1px 0 var(--ink);padding:0}
th button{border:0;background:none;padding:8px 10px;width:100%;text-align:left;font-size:14px;color:var(--soft)}th[aria-sort] button{color:var(--ink)}th[aria-sort=ascending] button::after{content:" \\2191"}th[aria-sort=descending] button::after{content:" \\2193"}
td{vertical-align:top;padding:12px 10px;overflow-wrap:break-word}tbody{border-bottom:1px solid var(--line)}
.num{width:58px}td.num{color:var(--soft)}.title{width:26%}.for{width:13%}.size{width:108px}.answer{width:204px}.text{color:var(--soft)}
tbody{scroll-margin-top:42px}.row{cursor:pointer}.row:hover,.opened{background:var(--open)}
.row .text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;padding-block:0;margin-block:12px;border:0}.opened .row .text{-webkit-line-clamp:none}
.open{border:0;background:none;min-height:0;padding:0;display:flex;gap:8px;text-align:left}.open svg{flex:none;margin-top:4px;transition:transform .12s}.open[aria-expanded=true] svg{transform:rotate(90deg)}
.noted .open span::after{content:"Note added";display:block;font-size:14px;font-weight:400;color:var(--soft)}
.act{display:flex;gap:8px}.act button{padding:6px 12px;min-height:40px}
[data-v=yes][aria-pressed=true]{background:var(--yes);border-color:var(--yes);color:var(--bg)}[data-v=no][aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.more>td{padding:4px 10px 22px}.drawer{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:18px 32px;padding-left:48px}
dl{margin:0}dt{font-size:14px}dd{margin:0 0 12px}.drawer textarea{width:100%;resize:vertical;field-sizing:content;max-height:240px}
.shots{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}figure{margin:0;max-width:100%}figcaption{font-size:14px;margin-top:4px}
.pic{padding:0;border:1px solid var(--line);border-radius:6px;overflow:hidden;cursor:zoom-in;display:block;max-width:100%}.pic img{display:block;max-width:100%;max-height:400px}
dialog{padding:0;border:0;border-radius:8px;background:none;max-width:96vw;max-height:96vh}dialog::backdrop{background:rgb(0 0 0/.75)}dialog img{display:block;max-width:96vw;max-height:94vh;cursor:zoom-out}
.plain{table-layout:auto}.plain th{padding:8px 10px;font-size:14px;color:var(--soft)}.plain tbody tr+tr{border-top:1px solid var(--line)}.yes{color:var(--yes)}.no{color:var(--no)}.partly{color:var(--mid)}.none{color:var(--soft)}
.bar{position:sticky;bottom:0;z-index:3;background:var(--bg);border-top:1px solid var(--line)}.bar>div{max-width:1240px;margin:auto;padding:12px 20px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}.bar #n{flex:1}
#copy{background:var(--ink);border-color:var(--ink);color:var(--bg);min-width:104px}#copy:disabled{opacity:.45;cursor:default}#text{width:100%;height:220px;font-size:14px}
@media(max-width:820px){
table,tbody,.more,.more>td{display:block}thead{display:none}.row,.plain tr{display:flex;flex-wrap:wrap;gap:4px 16px;padding:14px 0}.row td,.plain td{padding:0;width:auto}.row .num{display:none}.row .title,.row .text,.row .answer,.plain td{flex:1 0 100%}.row .text{margin:0}.row .answer{margin-top:8px}
.row .for::before,.row .size::before,.plain td:nth-child(3)::before,.plain td:nth-child(4)::before{content:attr(data-l) ": ";color:var(--soft)}.plain td:first-child{font-weight:600}.act button{flex:1;min-height:44px}
.row:hover,.opened,.opened .row{background:none}.more>td{padding:0 0 18px}.drawer{grid-template-columns:minmax(0,1fr);padding:0}.tools input{flex:1 1 100%}.tools select{flex:1 1 130px}}
@media(prefers-reduced-motion:reduce){.open svg{transition:none}}
</style></head><body><main>
<h1>${e(d.app)} user test</h1><p class="meta">${e(d.date)}. ${e(d.where.replace(/\.$/, ''))}.</p><p>${e(d.summary)}</p>
<div role="tablist" aria-label="Report">${tabs.map(([id, name, c], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="${id}" aria-selected="${!i}">${name}<small>${c}</small></button>`).join('')}</div>
${tabs.map(([id, , , body], i) => `<section role="tabpanel" id="${id}" aria-labelledby="tab-${id}"${i ? ' hidden' : ''}>${body()}</section>`).join('\n')}
</main>${items.length ? `
<footer class="bar"><div><span id="n" role="status"></span><button type="button" id="copy">Copy all</button><textarea id="text" readonly hidden aria-label="Your answers"></textarea></div></footer>` : ''}
<dialog aria-label="Picture"><img alt=""></dialog>
<script>
{
const D = ${JSON.stringify({ app: d.app, date: d.date, project: d.project, link: d.link, items }).replace(/</g, '\\u003c')}
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]

// Tabs, and links such as #fixed or #decide-3
const show = id => $$('[role=tab]').forEach(t => { const on = t.id === 'tab-' + id; t.setAttribute('aria-selected', on); $('#' + t.getAttribute('aria-controls')).hidden = !on })
const go = () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)), tab = el && el.closest('[role=tabpanel]'); if (!tab) return; show(tab.id); if (el !== tab && el.tBodies === undefined) { open(el, true); el.scrollIntoView() } }
$$('[role=tab]').forEach((t, i, all) => {
  t.addEventListener('click', () => { show(t.id.slice(4)); history.replaceState(null, '', '#' + t.id.slice(4)) })
  t.addEventListener('keydown', ev => { const to = all[i + (ev.key === 'ArrowRight') - (ev.key === 'ArrowLeft')]; if (to && to !== t) { to.focus(); to.click() } })
})

// Rows: open, search, filter and sort. Any number of drawers can be open.
const isOpen = b => !$('.more', b).hidden
function open(b, on) { $('.more', b).hidden = !on; b.classList.toggle('opened', on); $('.open', b).setAttribute('aria-expanded', on) }
$$('[role=tabpanel]').filter(p => $('.tools', p)).forEach(p => {
  const t = $('table', p), all = () => $$('tbody', t), find = $('input', p), count = $('.count', p), every = $('.all', p), picks = $$('select', p)
  const ORDER = ['None', 'Low', 'Small', 'Medium', 'High', 'Large'], val = (b, i) => { const v = b.rows[0].cells[i].dataset.s, k = ORDER.indexOf(v); return k < 0 ? (v !== '' && !isNaN(v) ? +v : v.toLowerCase()) : k }
  p.refresh = () => {
    const q = find.value.trim().toLowerCase(), rows = all()
    for (const b of rows) b.hidden = !!(q && !(b.textContent + ' ' + ($('textarea', b)?.value ?? '')).toLowerCase().includes(q)) || picks.some(s => s.value && !b.rows[0].cells[s.dataset.col].dataset.s.split(', ').includes(s.value))
    const seen = rows.filter(b => !b.hidden)
    count.textContent = seen.length === rows.length ? rows.length + ' ' + count.dataset.noun : seen.length + ' of ' + rows.length + ' ' + count.dataset.noun
    $('.none-left', p).hidden = !!seen.length; every.disabled = !seen.length; every.textContent = seen.length && seen.every(isOpen) ? 'Close all' : 'Open all'
  }
  find.addEventListener('input', p.refresh); picks.forEach(s => s.addEventListener('change', p.refresh))
  every.addEventListener('click', () => { const on = every.textContent === 'Open all'; all().forEach(b => b.hidden || open(b, on)); p.refresh() })
  $$('th', t).forEach((th, i, ths) => th.firstChild.addEventListener('click', () => {
    const up = th.getAttribute('aria-sort') !== 'ascending', s = up ? 1 : -1; ths.forEach(x => x.removeAttribute('aria-sort')); th.setAttribute('aria-sort', up ? 'ascending' : 'descending')
    t.append(...all().sort((a, b) => { const x = val(a, i), y = val(b, i); return s * (x < y ? -1 : x > y ? 1 : 0) || val(a, 0) - val(b, 0) }))
  }))
  t.addEventListener('click', ev => {
    const r = ev.target.closest('.row'), c = ev.target.closest('button'); if (!r || (c && !c.classList.contains('open')) || String(getSelection())) return
    open(r.parentElement, !isOpen(r.parentElement)); p.refresh()
  })
  p.refresh()
})
const big = $('dialog'); $$('.pic').forEach(b => b.addEventListener('click', () => { const i = $('img', b); $('img', big).src = i.src; $('img', big).alt = i.alt; big.showModal() })); big.addEventListener('click', () => big.close())
${items.length ? `
// Answers are kept by title, so they are still there after a reload or a new version of the page.
const KEY = 'user-test ' + D.app + ' ' + D.date
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {} } catch {}
const rows = $$('[data-q]'), of = b => S[D.items[b.dataset.q].title] ??= {}
const note = q => (S[q.title]?.note || '').trim(), is = v => D.items.filter(q => (S[q.title]?.v || '') === v)
function message() {
  const yes = is('yes'), no = is('no'), left = is(''), asked = left.filter(note), rest = left.filter(q => !note(q))
  const line = q => q.n + '. ' + q.title, mine = q => note(q) ? '\\n   My note: ' + note(q).replace(/\\n/g, '\\n   ') : ''
  const full = q => line(q) + '\\n   For: ' + q.for + (q.who ? '\\n   Found by: ' + q.who : '') + '\\n   What happened: ' + q.happened + '\\n   Your suggestion: ' + q.suggest + mine(q) + '\\n   Pictures: ' + q.shots.join(', ')
  const part = (head, list, f) => list.length ? head + '\\n\\n' + list.map(f).join('\\n\\n') : ''
  return [
    'My answers to the ' + D.app + ' user test of ' + D.date + '.' + (D.project ? '\\nProject: ' + D.project : '') + (D.link ? '\\nReport: ' + D.link : ''),
    yes.length ? 'Go ahead with the approved ones now, following your suggestion and my notes. Look at the pictures first. Commit each one by itself, add a check for it, and do not push or deploy until I say so.' : '',
    part('APPROVED (' + yes.length + ')', yes, full),
    part('DECLINED (' + no.length + '). Do not build these, and record them as declined so they are not suggested again.', no, q => line(q) + mine(q)),
    part('NOT DECIDED, WITH A NOTE (' + asked.length + '). Answer me before building these.', asked, full),
    part('NOT ANSWERED (' + rest.length + '). Leave these alone.', rest, line),
  ].filter(Boolean).join('\\n\\n') + '\\n'
}
function draw() {
  for (const b of rows) {
    const v = of(b).v; $$('[data-v]', b).forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v))
    $('.answer', b).dataset.s = v === 'yes' ? 'Approved' : v === 'no' ? 'Declined' : 'Not answered'; b.classList.toggle('noted', !!(of(b).note || '').trim())
  }
  const y = is('yes').length, n = is('no').length, left = D.items.length - y - n
  $('#n').textContent = y + n ? [y && y + ' approved', n && n + ' declined', left && left + ' left'].filter(Boolean).join(', ') : D.items.length + ' to answer'
  $('#copy').disabled = !(y + n || D.items.some(note)); $('#copy').textContent = 'Copy all'; $('#text').hidden = true
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch {} draw() }
for (const b of rows) {
  const t = $('textarea', b); t.value = of(b).note || ''
  t.addEventListener('input', () => { of(b).note = t.value; save() })
  $$('[data-v]', b).forEach(x => x.addEventListener('click', () => { const s = of(b); s.v = s.v === x.dataset.v ? '' : x.dataset.v; save() }))
}
$('#copy').addEventListener('click', async () => {
  const text = message()
  try { await navigator.clipboard.writeText(text); $('#copy').textContent = 'Copied'; $('#n').textContent = 'Now paste it into Claude Code.' }
  catch { const t = $('#text'); t.hidden = false; t.value = text; t.focus(); t.select(); $('#n').textContent = 'The browser blocked copying. Copy this text yourself.' }
})
draw()` : ''}
addEventListener('hashchange', go); go()
}
</script></body></html>
`)
console.log(`${resolve(out, 'index.html')}\n${n} pictures, ${L('decide').length} to decide, ${L('fixed').length} fixed`)
