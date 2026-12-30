// Builds a tour email to paste into Outlook or Gmail: email.html beside tour.json, with the pictures inside it.
//   node email.mjs tour.json
// {
//   "to": "dana@example.test", "subject": "Three new things to try in Choir dues",
//   "greeting": "Hi Dana,", "intro": "One or two sentences: what shipped and why it matters to them.",
//   "minutes": 6, "signin": "Use your usual account.",
//   "stops": [{ "title": "Record a check", "url": "https://...", "link": "Open Payments",
//     "do": ["Choose Record a check", "Enter any amount and choose Save"], "expect": "What they will see.",
//     "note": "Anything simulated, or that sends or saves something real.",
//     "shots": [{ "file": "check.png", "alt": "What the picture shows", "width": 560 }] }],
//   "more": ["smaller things to look at"], "also": ["changes they will not see"], "ask": "The one question.",
//   "signoff": "Thanks,\nScott"
// }
// For a sprint review, also: "goal", "missed": [], "decide": [] (in place of ask), and on each stop
// "minutes", "who" and "ask".
// Leave shots out when the screen looks the same. width: about 560 for a laptop screen, 260 for a phone.
import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const from = process.argv[2]
if (!from) { console.error('node email.mjs tour.json'); process.exit(1) }
const d = JSON.parse(readFileSync(from, 'utf8')), here = dirname(resolve(from)), stops = d.stops ?? []
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const fail = m => { console.error(m); process.exit(1) }
for (const k of ['subject', 'greeting', 'intro', 'minutes']) if (!d[k]) fail(`tour.json needs "${k}"`)
if (!d.ask && !d.decide?.length) fail('tour.json needs "ask", or "decide" for a sprint review')
if (!stops.length) fail('A tour needs at least one stop')
for (const s of stops) {
  if (!s.title || !s.do?.length || !s.expect) fail(`This stop needs title, do and expect: ${s.title}`)
  if (!/^https?:\/\//.test(s.url ?? '')) fail(`This stop needs a full link: ${s.title}`)
  if (/\/\/(localhost|127\.)/.test(s.url)) fail(`This link only works on your computer: ${s.title}`)
  for (const p of s.shots ?? []) if (!p.file || !p.alt) fail(`Each picture needs file and alt: ${s.title}`)
}

// Styles are inline because email programs drop style sheets.
const font = 'font-family:Aptos,Calibri,Arial,sans-serif;font-size:11pt;line-height:1.4;color:#000'
const P = (html, more = '') => `<p style="${font};margin:0 0 12pt;${more}">${html}</p>`
const list = (tag, items) => `<${tag} style="${font};margin:0 0 8pt;padding-left:24pt">${items.map(x => `<li style="${font};margin:0 0 3pt">${e(x)}</li>`).join('')}</${tag}>`
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif' }
let bytes = 0, pictures = 0
const picture = p => {
  const file = resolve(here, p.file), type = MIME[extname(file).toLowerCase()]
  if (!type) fail(`Use PNG or JPEG for email: ${p.file}`)
  bytes += statSync(file).size; pictures++
  const width = p.width ?? 560
  return P(`<img src="data:${type};base64,${readFileSync(file).toString('base64')}" alt="${e(p.alt)}" width="${width}" style="width:${width}px;height:auto;border:1px solid #c8c8c8">`)
}
const heading = t => P(`<b>${e(t)}</b>`, 'margin-top:18pt;font-size:13pt')

const body = [
  P(e(d.greeting)),
  P(e(d.intro)),
  d.goal ? P(`<b>Sprint goal:</b> ${e(d.goal)}`) : '',
  P(`${stops.length === 1 ? 'There is one thing' : `There are ${stops.length} things`} to try, about ${e(d.minutes)} ${d.minutes === 1 ? 'minute' : 'minutes'} in all.${d.signin ? ' ' + e(d.signin) : ''}`),
  ...stops.flatMap((s, i) => [
    P(`&#9744;&nbsp; <b>${i + 1}. ${e(s.title)}</b>`, 'margin-top:18pt;margin-bottom:6pt;font-size:13pt'),
    P(`<a href="${e(s.url)}" style="color:#0563c1">${e(s.link ?? 'Open this screen')}</a>`, 'margin-bottom:6pt'),
    s.who || s.minutes ? P([s.who && `Built by ${e(s.who)}`, s.minutes && `${e(s.minutes)} min`].filter(Boolean).join(', '), 'margin-bottom:6pt') : '',
    list('ul', s.do),
    P(`<b>You will see:</b> ${e(s.expect)}`, 'margin-bottom:8pt'),
    s.note ? P(`<b>Note:</b> ${e(s.note)}`, 'margin-bottom:8pt') : '',
    s.ask ? P(`<b>To discuss:</b> ${e(s.ask)}`, 'margin-bottom:8pt') : '',
    ...(s.shots ?? []).map(picture),
  ]),
  d.more?.length ? heading('Smaller things') + list('ul', d.more) : '',
  d.also?.length ? heading('Also changed, nothing to try') + list('ul', d.also) : '',
  d.missed?.length ? heading('Planned, not finished') + list('ul', d.missed) : '',
  d.decide?.length ? heading('Decisions we need') + list('ol', d.decide) : heading('One question') + P(e(d.ask)),
  P('If something does not work, reply with its number.'),
  P(e(d.signoff ?? 'Thanks,').replace(/\n/g, '<br>')),
].join('\n')

const out = resolve(here, 'email.html')
writeFileSync(out, `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${e(d.subject)}</title><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#eceff1;font-family:Arial,sans-serif;color:#222">
<div style="max-width:720px;margin:0 auto;padding:24px 16px 60px">
<p style="margin:0 0 4px"><b>To:</b> ${e(d.to ?? '')}</p><p style="margin:0 0 14px"><b>Subject:</b> ${e(d.subject)}</p>
<p style="margin:0 0 14px"><button id="copy" style="font-size:16px;padding:10px 18px;cursor:pointer">Copy email</button> <span id="said" role="status"></span></p>
<div id="email" style="background:#fff;padding:28px">
${body}
</div></div>
<script>
document.getElementById('copy').onclick = () => {
  const s = getSelection(), r = document.createRange()
  r.selectNodeContents(document.getElementById('email')); s.removeAllRanges(); s.addRange(r)
  const ok = document.execCommand('copy'); if (ok) s.removeAllRanges()
  document.getElementById('said').textContent = ok ? 'Copied. Paste it into a new email and check that the pictures came with it.' : 'Selected. Press Command+C or Ctrl+C.'
}
</script></body></html>
`)
console.log(`${out}\n${stops.length} stops, ${pictures} pictures, ${(bytes / 1e6).toFixed(1)} MB`)
if (stops.length > 8) console.log('More than 8 stops. Most readers will not finish; move some to "more".')
if (bytes > 8e6) console.log('Over 8 MB of pictures. Crop them or save as JPEG, or some mail servers will refuse it.')
