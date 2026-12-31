// Joins one short clip per stop into the video that opens the tour: a card with what is new, then the clip.
//   node video.mjs tour.json /path/to/app        uses that project's Playwright, and ffmpeg
// Each stop to show needs "clip": "check.webm", and may have "from" and "to" in seconds to cut the ends off.
// Writes <file>.mp4 and <file>-poster.jpg beside tour.json, and adds "video" and each stop's "at" to it.
// Already have a release video? Skip this: put "video": { "file": "v1.4.mp4", "poster": "v1.4.jpg" } in tour.json,
// and "at": 12 (seconds) on each stop it shows.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const [from, project] = process.argv.slice(2)
const fail = m => { console.error(m); process.exit(1) }
if (!from || !project) fail('node video.mjs tour.json /path/to/app')
const d = JSON.parse(readFileSync(from, 'utf8')), here = dirname(resolve(from)), name = d.file ?? 'tour'
const shown = (d.stops ?? []).filter(s => s.clip)
if (!shown.length) fail('No stop has a clip, so there is no video to make.')
for (const s of shown) if (!existsSync(resolve(here, s.clip))) fail(`This clip is not there: ${s.clip}`)
const run = (cmd, ...a) => { try { return execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) } catch (x) { fail(x.code === 'ENOENT' ? 'ffmpeg is missing. On a Mac: brew install ffmpeg. On Windows: winget install ffmpeg.' : `${cmd} failed:\n${String(x.stderr).slice(-600)}`) } }
const length = f => +run('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f)

let folder = '.'; try { folder = JSON.parse(readFileSync(join(resolve(project), 'checks.json'), 'utf8')).folder || '.' } catch {}
const needs = [project, join(project, folder)].map(p => createRequire(join(resolve(p), 'package.json')))
let chromium
for (const k of ['playwright', '@playwright/test', 'playwright-core']) for (const need of needs) { try { chromium ??= need(k).chromium } catch {} }
if (!chromium) fail(`Playwright is not installed in ${project}`)

const W = 1280, H = 800, CARD = 2.2, tmp = mkdtempSync(join(tmpdir(), 'tour-'))
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const accent = /^#[0-9a-f]{6}$/i.test(d.accent ?? '') ? d.accent : '#1f4e79'
const video = ['-an', '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p']
const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1`
try {
  const b = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })), p = await b.newPage({ viewport: { width: W, height: H } })
  const card = async (text, size, file) => {
    await p.setContent(`<body style="margin:0;height:100vh;box-sizing:border-box;padding:0 120px;display:grid;align-content:center;background:${accent};color:#fff;font:600 ${size}px/1.2 'Avenir Next','Segoe UI',system-ui,sans-serif;text-wrap:balance">${e(text)}</body>`)
    await p.screenshot({ path: file })
  }
  const parts = [], still = async (text, size, n) => {
    const png = join(tmp, `${n}.png`), mp4 = join(tmp, `${n}.mp4`)
    await card(text, size, png)
    run('ffmpeg', '-y', '-loop', '1', '-i', png, '-t', String(CARD), '-vf', fit, ...video, mp4)
    parts.push(mp4)
    return length(mp4)
  }
  let t = await still(d.title, 64, 'title')
  run('ffmpeg', '-y', '-i', join(tmp, 'title.png'), '-q:v', '3', join(here, `${name}-poster.jpg`))
  for (const [i, s] of shown.entries()) {
    s.at = Math.round(t * 10) / 10
    t += await still(s.new, 50, `card${i}`)
    const out = join(tmp, `clip${i}.mp4`)
    run('ffmpeg', '-y', ...(s.from ? ['-ss', String(s.from)] : []), ...(s.to ? ['-to', String(s.to)] : []), '-i', resolve(here, s.clip), '-vf', fit, ...video, out)
    parts.push(out)
    t += length(out)
  }
  await b.close()
  writeFileSync(join(tmp, 'list.txt'), parts.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'))
  run('ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', join(tmp, 'list.txt'), '-c', 'copy', '-movflags', '+faststart', join(here, `${name}.mp4`))
  d.video = { file: `${name}.mp4`, poster: `${name}-poster.jpg`, ...(d.video?.url ? { url: d.video.url } : {}) }
  writeFileSync(from, JSON.stringify(d, null, 2) + '\n')
  console.log(`${join(here, `${name}.mp4`)}\n${Math.round(t)} seconds, ${shown.length} of ${d.stops.length} stops`)
  if (t > 120) console.log('Over 2 minutes. Cut the clips with "from" and "to", or show fewer stops.')
} finally { rmSync(tmp, { recursive: true, force: true }) }
