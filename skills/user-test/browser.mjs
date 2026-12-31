// A browser for each persona, kept open between commands. Uses the project's own Playwright.
//   node browser.mjs start run.json    run in the background; one server for all personas
//   node browser.mjs run.json <who> <<'JS'                   do something as that persona
//   await signIn(); return await shot('01-home')
//   JS
//   node browser.mjs run.json <who> step.js                  the same, from a file. Use this in PowerShell, which has no <<
//   node browser.mjs run.json stop
// Your code gets: p (the page), c (its browser context), shot(name) (saves a picture, returns its path),
// signIn(), base (the address). What you return is printed, with any browser errors or blocked requests.
//
// run.json: { "project": "/path/to/app", "base": "http://localhost:4417", "out": "/scratch/folder",
//   "port": 4490, "allow": ["https://test-project.example.co"],
//   "personas": { "june": { "device": "phone", "email": "june@example.test", "password": "synthetic-june-1" } } }
// device: phone, small-phone, laptop, or [width, height]. Passwords here are for synthetic accounts only.
// browser: "webkit" for the engine Safari uses (npx playwright install webkit). "show": true opens windows to watch.
// signInPath (default /login) can be set for everyone or for one persona.
import http from 'node:http'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const SIZES = { phone: [390, 844], 'small-phone': [375, 667], laptop: [1366, 768] }
const [a, b, file] = process.argv.slice(2), starting = a === 'start'
if (!a || !b) { console.error('See the comment at the top of browser.mjs.'); process.exit(1) }
const run = JSON.parse(readFileSync(resolve(starting ? b : a), 'utf8')), port = run.port ?? 4490

if (!starting) {
  let code = ''
  if (file) code = readFileSync(resolve(file), 'utf8')
  else if (b !== 'stop') for await (const x of process.stdin) code += x
  try {
    const r = await fetch(`http://127.0.0.1:${port}/${b}`, { method: 'POST', headers: { 'x-user-test': '1' }, body: code, signal: AbortSignal.timeout(90000) })
    console.log(await r.text())
    process.exit(r.ok ? 0 : 1)
  } catch (e) { console.error(`No answer from the browser server on port ${port}: ${e.message}`); process.exit(1) }
}

let folder = '.'; try { folder = JSON.parse(readFileSync(join(resolve(run.project), 'checks.json'), 'utf8')).folder || '.' } catch {}
const needs = [run.project, join(run.project, folder)].map(p => createRequire(join(resolve(p), 'package.json')))
let engines
for (const name of ['playwright', '@playwright/test', 'playwright-core']) for (const need of needs) { try { engines ??= need(name) } catch {} }
if (!engines) { console.error(`Playwright is not installed in ${run.project}. Run: npm i -D playwright && npx playwright install chromium`); process.exit(1) }
const home = new URL(run.base).origin, allowed = new Set([home, ...(run.allow ?? []).map(u => new URL(u).origin)])
const headless = !run.show, opened = new Map()
const engine = name => {
  if (!opened.has(name)) opened.set(name, name === 'webkit' ? engines.webkit.launch({ headless })
    : engines.chromium.launch({ headless }).catch(() => engines.chromium.launch({ headless, channel: 'chrome' })))
  return opened.get(name)
}
await engine('chromium')
const people = new Map(), Fn = Object.getPrototypeOf(async () => {}).constructor

async function person(who) {
  const card = run.personas[who], [width, height] = Array.isArray(card.device) ? card.device : SIZES[card.device ?? 'laptop'], touch = width < 600
  const out = join(resolve(run.out), who), log = []
  mkdirSync(out, { recursive: true })
  const c = await (await engine(card.browser ?? 'chromium')).newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, serviceWorkers: 'block' })
  c.setDefaultTimeout(8000)
  // Nothing is sent, and no page opens, outside the test copy. Reading fonts and pictures elsewhere is fine.
  await c.route('**/*', route => {
    const q = route.request(), o = new URL(q.url()).origin, opens = q.isNavigationRequest() && !q.frame().parentFrame()
    if (/^https?:/.test(o) && !allowed.has(o) && (opens || !['GET', 'HEAD', 'OPTIONS'].includes(q.method()))) { log.push(`BLOCKED ${q.method()} ${o}`); return route.abort(opens ? 'aborted' : 'failed') }
    return route.continue()
  })
  const p = await c.newPage()
  p.on('pageerror', e => log.push('PAGE ERROR ' + e.message))
  p.on('console', m => m.type() === 'error' && log.push('CONSOLE ' + m.text()))
  p.on('dialog', d => { log.push('DIALOG ' + d.message()); d.dismiss() })
  const shot = async name => { const f = join(out, `${name}.png`); await p.screenshot({ path: f }); return f }
  const signIn = async () => {
    const { email, password } = card
    if (!email || !password) throw new Error(`${who} has no test account in run.json`)
    const path = card.signInPath ?? run.signInPath ?? '/login'
    await p.goto(new URL(path, run.base).href)
    await p.locator('input[type=email], input[name=email], input[name=username]').first().fill(email)
    const box = p.locator('input[type=password]').first()
    await box.fill(password)
    // Pressing Enter does nothing on a form that has no submit button.
    await box.evaluate(e => { if (e.form) { const b = e.form.querySelector('button:not([type=button]):not([type=reset]), input[type=submit]'); if (b) b.click(); else e.form.requestSubmit(); return true } return false }) || await box.press('Enter')
    await box.waitFor({ state: 'detached' }).catch(() => { throw new Error('Still on the sign-in page. Take a picture and look.') })
    return `Signed in as ${who}, now at ${p.url()}`
  }
  return { p, c, shot, signIn, log }
}

http.createServer(async (req, res) => {
  const end = (code, text) => { res.statusCode = code; res.end(text) }
  // Web pages cannot send this header here, so only commands on this computer get in.
  if (req.method !== 'POST' || req.headers['x-user-test'] !== '1') return end(403, 'no')
  let code = ''
  for await (const x of req) code += x
  const who = req.url.slice(1)
  if (who === 'stop') { end(200, 'stopped'); for (const x of opened.values()) await x.then(y => y.close()).catch(() => {}); process.exit(0) }
  if (!Object.hasOwn(run.personas, who)) return end(404, `No persona named ${who}. Have: ${Object.keys(run.personas).join(', ')}`)
  let text, ok = true, me
  try {
    if (!people.has(who)) people.set(who, person(who))
    me = await people.get(who)
    const r = await new Fn('p', 'c', 'shot', 'signIn', 'base', code)(me.p, me.c, me.shot, me.signIn, run.base)
    text = typeof r === 'string' ? r : JSON.stringify(r, null, 1) ?? 'done'
  } catch (e) { ok = false; text = 'ERROR ' + String(e.message).slice(0, 900) }
  const log = me?.log.splice(0) ?? []
  end(ok ? 200 : 500, text + (log.length ? '\n' + log.join('\n') : ''))
}).listen(port, '127.0.0.1', () => console.log(`Ready on ${port} for ${Object.keys(run.personas).join(', ')} at ${home}`))
