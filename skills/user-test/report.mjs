// Turns findings.json into the report page: index.html with its pictures beside it.
//   node report.mjs findings.json out-folder
// {
//   "app": "Choir dues", "date": "December 29, 2026", "where": "Local app, test database",
//   "summary": "One or two sentences: can people do their jobs, and what is left.",
//   "people":   [{ "who": "June, treasurer", "job": "Record a check", "before": "no", "after": "yes", "note": "" }],
//   "decide":   [{ "title": "", "who": "", "happened": "", "suggest": "", "why": "why this needs the owner", "shots": ["a.png"] }],
//   "fixed":    [{ "title": "", "who": "", "happened": "", "change": "", "check": "how it was confirmed", "commit": "", "before": "a.png", "after": "b.png" }],
//   "unfixed":  [{ "title": "", "note": "clearly broken, but the fix failed or was too big" }],
//   "dropped":  ["reported by a persona, could not be reproduced"],
//   "good":     ["worked well"], "untested": ["not covered"]
// }
// before and after are yes, partly or no. Picture paths are relative to findings.json. Empty lists are left out.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const [from, to] = process.argv.slice(2)
if (!from || !to) { console.error('node report.mjs findings.json out-folder'); process.exit(1) }
const d = JSON.parse(readFileSync(from, 'utf8')), out = resolve(to), L = k => d[k] ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
for (const k of ['app', 'date', 'where', 'summary']) if (!d[k]) throw new Error(`findings.json needs "${k}"`)
for (const f of L('decide')) if (!f.title || !f.happened || !f.suggest || !f.why || !f.shots?.length) throw new Error(`Each "decide" item needs title, happened, suggest, why and a picture: ${f.title}`)
for (const f of L('fixed')) if (!f.title || !f.happened || !f.change || !f.check) throw new Error(`Each "fixed" item needs title, happened, change and check: ${f.title}`)
for (const p of L('people')) for (const k of ['before', 'after']) if (!['yes', 'partly', 'no'].includes(p[k])) throw new Error(`${p.who}: "${k}" must be yes, partly or no`)

mkdirSync(out, { recursive: true })
let n = 0
const pic = (file, label) => {
  if (!file) return ''
  const name = `shot-${++n}${extname(file)}`
  copyFileSync(resolve(dirname(from), file), resolve(out, name))
  return `<figure><a href="${name}"><img src="${name}" alt="${e(label)}" loading="lazy"></a><figcaption>${e(label)}</figcaption></figure>`
}
const row = (k, v) => v ? `<dt>${k}</dt><dd>${e(v)}</dd>` : ''
const part = (title, note, body) => body ? `<section><h2>${title}</h2>${note ? `<p>${note}</p>` : ''}${body}</section>` : ''
const list = k => L(k).length ? `<ul>${L(k).map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''
const count = (c, one, many) => `${c} ${c === 1 ? one : many}`

const decide = L('decide').map((f, i) => `<article><h3>${i + 1}. ${e(f.title)}</h3><dl>${row('Who', f.who)}${row('What happened', f.happened)}${row('Suggestion', f.suggest)}${row('Why it needs you', f.why)}</dl><div class="shots">${f.shots.map((s, j) => pic(s, f.shots.length > 1 ? `Picture ${j + 1}` : 'What they saw')).join('')}</div></article>`).join('')
const fixed = L('fixed').map(f => `<article><h3>${e(f.title)}</h3><dl>${row('Who', f.who)}${row('What happened', f.happened)}${row('What changed', f.change)}${row('Confirmed by', f.check)}${row('Commit', f.commit)}</dl><div class="shots">${pic(f.before, 'Before')}${pic(f.after, 'After')}</div></article>`).join('')
const unfixed = L('unfixed').map(f => `<li><b>${e(f.title)}.</b> ${e(f.note)}</li>`).join('')
const people = L('people').map(p => `<tr><td><b>${e(p.who)}</b><br>${e(p.job)}${p.note ? `<br><small>${e(p.note)}</small>` : ''}</td><td class="${p.before}">${p.before}</td><td class="${p.after}">${p.after}</td></tr>`).join('')

writeFileSync(resolve(out, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.app)} user test</title>
<meta name="claude:search" content="User test report. Lists decisions for the owner with screenshots, then what was fixed with before and after pictures, whether each test person finished their job, and what was not tested.">
<meta name="viewport" content="width=device-width">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#14171a);--ink:light-dark(#15181b,#eceff1);--soft:light-dark(#565f66,#a9b2b8);--line:light-dark(#d9dee1,#343b40);--ask:light-dark(#fff3d6,#3a2e10);--yes:light-dark(#17663a,#7fd6a2);--no:light-dark(#a8201a,#ff9d95);--mid:light-dark(#805300,#f0c46a)}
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
.yes{color:var(--yes)}.no{color:var(--no)}.partly{color:var(--mid)}td[class]{font-weight:600}
@media(max-width:560px){dl{grid-template-columns:1fr;gap:0}dd{margin-bottom:8px}}
</style></head><body><main>
<h1>${e(d.app)} user test</h1><p class="meta">${e(d.date)}. ${e(d.where)}.</p><p>${e(d.summary)}</p>
<p class="total">${count(L('decide').length, 'thing', 'things')} for you to decide. ${count(L('fixed').length, 'problem', 'problems')} fixed.${unfixed ? ` ${L('unfixed').length} still broken.` : ''}</p>
<div class="ask">${part('For you to decide', 'Nothing here has been changed. Answer by number, such as &ldquo;do 1 and 3, skip 2&rdquo;.', decide)}</div>
${part('Still broken', '', unfixed && `<ul>${unfixed}</ul>`)}
${part('Fixed', 'Clear problems, each reproduced, fixed and checked again.', fixed)}
${part('Did each person finish their job?', '', people && `<table><thead><tr><th>Person and job</th><th>Before</th><th>After</th></tr></thead><tbody>${people}</tbody></table>`)}
${part('Worked well', '', list('good'))}
${part('Reported, but could not be reproduced', '', list('dropped'))}
${part('Not tested', '', list('untested'))}
</main></body></html>
`)
console.log(`${resolve(out, 'index.html')}\n${n} pictures, ${L('decide').length} to decide, ${L('fixed').length} fixed`)
