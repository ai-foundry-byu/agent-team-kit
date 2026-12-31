#!/usr/bin/env python3
"""Follow a live meeting: the transcript from Yogurt or Wispr Flow + screen snapshots, tied together.

  call.py start NAME [--with "A,B"] [--every 10] [--display 1] [--no-snaps] [--room]
  call.py start NAME --solo  one person walking an app and talking (snapshots every 5 seconds)
  call.py follow [DIR]     print new lines within about 15 seconds (run under Monitor)
  call.py snap [DIR]       take one snapshot now and print its path
  call.py recent [MIN]     print the last MIN minutes (default 5)
  call.py status           is it recording, what arrived last, how late the words run
  call.py resume [DIR]     restart the recorder after a crash
  call.py stop [DIR]       end the call and write the final files
  call.py check            is this computer ready: Yogurt or Wispr Flow, and screen pictures

DIR defaults to the newest call. Everything stays in ~/calls on this computer.
Standard library only, on a Mac or Windows 10 or 11. On Windows it reads Yogurt, not Wispr Flow. The transcript files are only ever read.

Whichever app is recording is used. If both are, the one that is used is printed at the start.

Settings (environment variables, all optional):
  LISTEN_APP     "yogurt" or "wispr", to look at only that one
  LISTEN_ME      your first name, for your own lines (default: from your account on this computer)
  LISTEN_HOME    where calls are kept (default ~/calls)
  LISTEN_SOURCE  folder of recordings, for any other transcriber.
                 It needs <recording>/live.ndjson, one JSON object per line, appended live:
                 {"id": "7", "text": "Hello", "startEpochMs": 0, "endEpochMs": 0,
                  "speaker": {"source": "mic", "id": 1, "name": null}}
                 source "mic" is you; anything else is the other side. Other lines are skipped.
"""
import datetime as dt, html, json, os, re, signal, subprocess, sys, threading, time
import yogurt
WIN = sys.platform == "win32"
if WIN:
    import windows
    for out in (sys.stdout, sys.stderr): out.reconfigure(encoding="utf-8", errors="replace")


def slashes(p): return p.replace("\\", "/") if WIN else p  # one form that PowerShell, Git Bash and Python all take


HOME = slashes(os.path.expanduser(os.environ.get("LISTEN_HOME", "~/calls")))
APPS = {"Yogurt": yogurt.OUT, "Wispr Flow": os.path.expanduser("~/Library/Application Support/Wispr Flow/meetings")}
if WIN: del APPS["Wispr Flow"]  # where it keeps its files on Windows is not known
if os.environ.get("LISTEN_SOURCE"): APPS = {"Your transcriber": os.path.expanduser(os.environ["LISTEN_SOURCE"])}
elif os.environ.get("LISTEN_APP"):
    APPS = {k: v for k, v in APPS.items() if k.lower().startswith(os.environ["LISTEN_APP"].lower())}
    if not APPS: sys.exit('LISTEN_APP must be "yogurt" on Windows.' if WIN else 'LISTEN_APP must be "yogurt" or "wispr".')
MAX_HOURS = 4  # a forgotten recorder stops itself


def my_name():
    try:
        full = (windows.my_name() if WIN else subprocess.run(["id", "-F"], capture_output=True, text=True).stdout).split()
        return os.environ.get("LISTEN_ME") or (full[0] if full else "Me")
    except OSError: return os.environ.get("LISTEN_ME") or "Me"


ME = my_name()


def die(msg):
    print(msg, file=sys.stderr); sys.exit(1)


def patient(do):
    """On Windows a file cannot be replaced while someone reads it, or read while it is replaced. Both take an instant."""
    for _ in range(100 if WIN else 0):
        try: return do()
        except PermissionError: time.sleep(0.02)
    return do()


def read(path):
    def do():
        with open(path, encoding="utf-8") as f: return f.read()
    return patient(do)


def load(d): return json.loads(read(f"{d}/call.json"))


def born(path):
    s = os.stat(path)
    return getattr(s, "st_birthtime", s.st_ctime)  # Python before 3.12 on Windows has it only as st_ctime


def write(path, text):
    tmp = f"{path}.{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f: f.write(text)
    patient(lambda: os.replace(tmp, path))


def save(d, c): write(f"{d}/call.json", json.dumps(c, indent=1))


def newest():
    ds = [f"{HOME}/{n}" for n in os.listdir(HOME)] if os.path.isdir(HOME) else []
    ds = [d for d in ds if os.path.exists(f"{d}/call.json")]
    return max(ds, key=lambda d: load(d)["started"]) if ds else die("No calls yet.")


def recordings(app, since, until):
    """One app's recordings touched during the call, oldest first. A restart makes a new one."""
    out, src = [], APPS.get(app, "")
    for n in (os.listdir(src) if os.path.isdir(src) else []):
        p = f"{src}/{n}/live.ndjson"
        if os.path.exists(p) and os.path.getmtime(p) >= since \
                and born(f"{src}/{n}") <= until:
            out.append(p)
    return sorted(out, key=lambda p: born(os.path.dirname(p)))


def rows(path):
    with open(path, encoding="utf-8") as f:
        for raw in f:
            try: yield json.loads(raw)
            except ValueError: pass  # half-written last line; the next read gets it


def number(x): return isinstance(x, (int, float)) and not isinstance(x, bool)


def readable(r):
    """Does this row have the words, an id, and a believable time in milliseconds?"""
    return isinstance(r, dict) and isinstance(r.get("text"), str) and r.get("id") is not None \
        and number(r.get("startEpochMs")) and 1.6e12 < r["startEpochMs"] < (time.time() + 86400) * 1000


def trouble(app, since):
    """One sentence if the app seems to be recording in a way this script cannot read, else None.
    Both apps update themselves, so their files can change without warning."""
    src, now = APPS[app], time.time()
    if app == "Yogurt": return None  # yogurt.py checks what Yogurt sends
    still = f"{app} is most likely still recording. Its own window will have the transcript."
    if not os.path.isdir(src):
        up = app == "Wispr Flow" and subprocess.run(["pgrep", "-x", app], capture_output=True).returncode == 0
        return f"{app} is open, but has no recordings in the usual folder. That is normal before its first meeting recording. If it is recording now, an update may have moved them." if up else None
    for n in os.listdir(src):
        d = f"{src}/{n}"
        if n.startswith(".") or not os.path.isdir(d): continue
        ages = [now - os.path.getmtime(f"{d}/{f}") for f in os.listdir(d) if os.path.exists(f"{d}/{f}")]
        if not ages or min(ages) > 60 or now - min(ages) < since: continue  # not being written to now
        if not os.path.exists(f"{d}/live.ndjson"):
            if now - born(d) > 90 and not os.path.exists(f"{d}/refined.ndjson"):
                return f"{app} has been recording for over a minute with no live transcript where it used to be. If people have been talking, an update may have moved it. {still}"
            continue
        said = [r for r in rows(f"{d}/live.ndjson") if not (isinstance(r, dict) and ("marker" in r or "meta" in r))][-5:]
        if len(said) >= 3 and not any(readable(r) for r in said):
            return f"{app} is writing its transcript in a form this script does not know, probably after an update. {still}"
        if app == "Wispr Flow" and len(said) >= 3 and not any(
                isinstance(r.get("speaker"), dict) and r["speaker"].get("source") in ("mic", "system") for r in said if readable(r)):
            return f"{app} no longer marks who is speaking the way it used to, so do not trust the names. The words are fine."
    return None


def who(c, s):
    n = s.get("id")
    if c.get("solo"): return ME if s.get("source") == "mic" else "Computer sound"
    if c["room"]: return s.get("name") or f"Room speaker {n}"
    if s.get("source") == "mic": return ME if n == 1 else f"{ME}'s mic, speaker {n}"
    return s.get("name") or (c["with"][0] if len(c["with"]) == 1 else f"Other speaker {n}")


def lines(c):
    """The call's lines, from one app only: the one found at the start, or else the first to hear something."""
    if c.get("app"): return app_lines(c, c["app"])
    return min((l for l in (app_lines(c, a) for a in APPS) if l), key=lambda l: l[0][0], default=[])


def app_lines(c, app):
    end, out = c.get("ended") or time.time() + 60, []
    for p in recordings(app, c["since"], end):
        for r in rows(p):
            if not readable(r) or not r["text"].strip(): continue
            t, e, s = r["startEpochMs"] / 1000, r.get("endEpochMs"), r.get("speaker")
            if c["since"] <= t <= end:
                out.append((t, r["id"], who(c, s if isinstance(s, dict) else {}), r["text"].strip(), e / 1000 if number(e) else t))
    return sorted(out, key=lambda l: l[0])


def snaps(d):
    fs = sorted(f for f in os.listdir(d) if re.fullmatch(r"\d{8}-\d{6}s?\.jpg", f))
    return [(dt.datetime.strptime(f[:15], "%Y%m%d-%H%M%S").timestamp(), f) for f in fs]


def clock(t): return dt.datetime.fromtimestamp(t).strftime("%I:%M:%S %p").lstrip("0")


def timeline(d, c):
    ls, ss = lines(c), snaps(d)
    day = dt.datetime.fromtimestamp(c["started"])
    title = f"{c['name']}, {day:%B} {day.day}, {day:%Y}"
    parts = [(None, None)] + ss
    md = [f"# {title}", "", "Rough live transcript. Each snapshot is followed by what was said until the next one.", ""]
    h = ["<!doctype html><meta charset=utf-8><title>", html.escape(title), "</title><style>body{font:16px/1.5 system-ui;margin:24px auto;max-width:1400px;padding:0 16px}section{display:grid;grid-template-columns:3fr 2fr;gap:20px;padding:16px 0;border-top:1px solid #ddd}img{width:100%}time{color:#666;font-size:14px}p{margin:4px 0}</style><h1>", html.escape(title), "</h1><p>Rough live transcript. Each snapshot sits beside what was said until the next one.</p>"]
    for i, (t, f) in enumerate(parts):
        end = parts[i + 1][0] if i + 1 < len(parts) else float("inf")
        said = [l for l in ls if (t or 0) <= l[0] < end]
        if not f and not said: continue
        md.append(f"## {clock(t)} | {d}/{f}" if f else "## Before the first snapshot")
        md += [f"- [{clock(a)}] {w}: {x}" for a, _, w, x, _ in said] + [""]
        pic = f'<a href="{f}"><img loading=lazy src="{f}" alt="Screen at {clock(t)}"></a><time>{clock(t)}</time>' if f else "Before the first snapshot"
        h.append(f"<section><div>{pic}</div><div>" + "".join(
            f"<p><time>{clock(a)}</time> <b>{html.escape(w)}:</b> {html.escape(x)}</p>" for a, _, w, x, _ in said) + "</div></section>")
    write(f"{d}/timeline.md", "\n".join(md)); write(f"{d}/timeline.html", "".join(h))
    return len(ls), len(ss)


def thumb(path):
    out = f"{path}.tiff"
    subprocess.run(["sips", "-s", "format", "tiff", "-z", "90", "160", path, "--out", out],
                   capture_output=True, timeout=20)
    try:
        with open(out, "rb") as f: return f.read()
    finally:
        if os.path.exists(out): os.remove(out)


def same(a, b):
    if not a or not b or len(a) != len(b): return False
    return sum(abs(x - y) > 16 for x, y in zip(a, b)) / len(a) < 0.004


def shoot(d, c, last=None, tag=""):
    """One snapshot. Returns (path or None if the screen has not changed, its thumbnail)."""
    p = f"{d}/{dt.datetime.now():%Y%m%d-%H%M%S}{tag}.jpg"
    if WIN:
        new, small = windows.picture(p, c["display"], 2000, last, same)
        return p if new else None, small
    r = subprocess.run(["screencapture", "-x", "-D", str(c["display"]), "-t", "jpg", p],
                       capture_output=True, text=True, timeout=20)
    if not os.path.exists(p):
        raise RuntimeError(r.stderr.strip() or "screencapture made no file")
    small = thumb(p)
    if last is not None and same(last, small):
        os.remove(p); return None, last
    subprocess.run(["sips", "-Z", "2000", "-s", "formatOptions", "60", p], capture_output=True, timeout=20)
    return p, small


def alive(d):
    try:
        pid = int(read(f"{d}/recorder.pid"))
        if WIN:  # the recorder holds this lock until it ends, however it ends
            free = windows.hold(f"{d}/recorder.lock")
            return free.close() if free else pid
        cmd = subprocess.run(["ps", "-p", str(pid), "-o", "command="], capture_output=True, text=True).stdout
        return pid if "call.py" in cmd and d in cmd else None
    except (OSError, ValueError): return None


def record(d):
    lock = windows.hold(f"{d}/recorder.lock", wait=True) if WIN else True  # kept until this process ends
    if not lock: return
    write(f"{d}/recorder.pid", str(os.getpid()))
    last, built, stop = None, 0, time.time() + MAX_HOURS * 3600
    if "Yogurt" in APPS and load(d).get("app") in (None, "Yogurt"):  # ends with this process
        threading.Thread(target=yogurt.run, args=(lambda s: write(f"{d}/yogurt.txt", s),), daemon=True).start()
    while time.time() < stop:
        c, t = load(d), time.time()
        if c.get("ended"): return
        if c["snaps"]:
            try:
                _, last = shoot(d, c, last)
                if os.path.exists(f"{d}/snap-error.txt"): patient(lambda: os.remove(f"{d}/snap-error.txt"))
            except Exception as e: write(f"{d}/snap-error.txt", str(e))
        if t - built > 30:
            try: timeline(d, c)
            except Exception as e: print("timeline:", e, flush=True)
            built = t
        time.sleep(max(1, c["every"] - (time.time() - t)))
    c = load(d); c["ended"] = time.time(); save(d, c); timeline(d, c)


def spawn(d):
    if alive(d): return
    with open(f"{d}/recorder.log", "a") as log:
        (windows.start if WIN else subprocess.Popen)([sys.executable, os.path.abspath(__file__), "_record", d],
                         stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=not WIN)


def follow(d, gather=12):
    """Check every 2 seconds; print unseen lines once the first has waited `gather` seconds. The seen list is on disk, so a re-run continues."""
    p, warned, arrived, down, told = f"{d}/seen.json", 0, {}, False, "Following"
    looked, wrong = 0, None
    seen = set(json.load(open(p))) if os.path.exists(p) else set()
    quiet = time.time()
    while True:
        c = load(d)
        new, now = [l for l in lines(c) if l[1] not in seen], time.time()
        for l in new:
            if l[1] not in arrived:
                arrived[l[1]] = now
                if now - quiet > 5 or len(arrived) > len(new):  # skip the backlog on joining
                    with open(f"{d}/lag.txt", "a") as f: f.write(f"{now - l[4]:.0f}\n")
        if new and (now - min(arrived[l[1]] for l in new) >= gather or c.get("ended") or not seen):
            ss = snaps(d)
            if ss and not c.get("solo"): print(f"[screen {clock(ss[-1][0])}] {d}/{ss[-1][1]}")
            prev, shown = None, 0
            for t, i, w, x, e in new:
                if c.get("solo"):  # the picture that was up when the line began, and any taken during it
                    for s in [s for s in ss if s[0] <= t][-1:] + [s for s in ss if t < s[0] <= e]:
                        if s[0] > shown: print(f"[screen {clock(s[0])}] {d}/{s[1]}"); shown, prev = s[0], None
                print(f"{clock(t)} {w}: {x}" if w != prev else f"  {x}"); prev = w; seen.add(i)
            write(p, json.dumps(sorted(seen))); quiet, warned = time.time(), 0
        elif not new and not warned and time.time() - quiet > 240 and not c.get("ended"):
            print("NOTE: no new words for 4 minutes. Either the call is over or the recording stopped."); warned = 1
        was, down = down, not c.get("ended") and time.time() - c["started"] > 10 and not alive(d)
        if down and not was:
            print("NOTE: the recorder is not running. Run: call.py resume")
        if time.time() - looked > 20 and not c.get("ended"):
            looked = time.time()
            for t in {trouble(a, c["since"]) for a in ([c["app"]] if c.get("app") in APPS else APPS)} - {None}:
                if t != wrong: print("NOTE:", t); wrong = t
        if os.path.exists(f"{d}/yogurt.txt") and (c.get("app") == "Yogurt" or not seen):
            s = read(f"{d}/yogurt.txt")
            if s != told and s != "Following": print("NOTE from Yogurt:", s)
            told = s
        if os.path.exists(f"{d}/snap-error.txt") and not c.get("told"):
            print("NOTE: snapshots are failing:", read(f"{d}/snap-error.txt")); c["told"] = True; save(d, c)
        sys.stdout.flush()
        if c.get("ended"): print("Call ended."); return
        time.sleep(2)


def start(a):
    c = {"name": "Call", "with": [], "every": 10, "display": 1, "snaps": True, "room": False, "solo": False}
    words = []
    if "--solo" in a: a.remove("--solo"); c.update(solo=True, every=5, name="Walk")
    while a:
        x = a.pop(0)
        if x == "--with": c["with"] = [n.strip() for n in a.pop(0).split(",") if n.strip()]
        elif x in ("--every", "--display"): c[x[2:]] = int(a.pop(0))
        elif x == "--no-snaps": c["snaps"] = False
        elif x == "--room": c["room"] = True
        elif x.startswith("--"): die(f"Unknown option {x}")
        else: words.append(x)
    if words: c["name"] = " ".join(words)
    c["started"] = c["since"] = time.time()
    on, note = yogurt.once() if "Yogurt" in APPS else (False, "")
    for app in ["Yogurt"] * on + [a for a in APPS if a != "Yogurt"]:
        live = recordings(app, time.time() - 300, time.time())
        if live or app == "Yogurt": c["app"] = app; break
    else: live = []
    if live:  # joined late: take the recording in progress from its beginning
        first = next((r["startEpochMs"] for r in rows(live[-1]) if readable(r)), None)
        if first: c["since"] = first / 1000
    slug = re.sub(r"[^a-z0-9]+", "-", c["name"].lower()).strip("-") or "call"
    os.makedirs(HOME, mode=0o700, exist_ok=True)
    d = f"{HOME}/{dt.datetime.now():%Y-%m-%d-%H%M}-{slug}"
    os.makedirs(d, mode=0o700); save(d, c); spawn(d)
    print(d)
    if c.get("app"): print(f"{c['app']}: recording, {len(lines(c))} lines so far.")
    else: print(f"NOT recording yet. Start a meeting recording in {' or '.join(APPS)}; it is picked up by itself.")
    for t in filter(None, (trouble(a, 0) for a in ([c["app"]] if c.get("app") else APPS))): print("NOTE:", t)
    if c.get("app") != "Wispr Flow" and note not in ("", "Following", "Yogurt is not open."): print("Yogurt says:", note)


def stop(d):
    c = load(d)
    if not c.get("ended"): c["ended"] = time.time(); save(d, c)
    pid = alive(d)
    if pid:
        try: os.kill(pid, signal.SIGTERM)
        except OSError: pass  # it ended by itself
    n, s = timeline(d, c)
    print(f"{n} lines, {s} snapshots\n{d}/timeline.html")
    if c.get("app") == "Yogurt": return
    for p in recordings("Wispr Flow", c["since"], c["ended"]):
        r = p.replace("live.ndjson", "refined.ndjson")
        print("Wispr's cleaned-up transcript:", r if os.path.exists(r) else f"not ready yet ({r})")


def check():
    ok = WIN or sys.platform == "darwin"
    print("Windows: yes" if WIN else "macOS: yes" if ok else "macOS: NO. This script needs a Mac or Windows")
    if not ok: sys.exit(1)
    print("Your lines will be labelled:", ME)
    if "Yogurt" in APPS: print("Yogurt:", yogurt.once()[1].replace("Following", "recording now, and readable"))
    ready = False
    for app in APPS:
        found = recordings(app, 0, time.time())
        good = any(readable(r) for r in rows(found[-1])) if found else False  # the newest, since an update may have changed it
        ready = ready or good
        print(f"{app} transcripts:", "readable" if good else "the newest one is empty, or in a form this script does not know" if found else "none yet")
        t = trouble(app, 0)
        if t: print("  ", t)
    if not ready: ok = False; print("One app is enough. Start a short test recording, say a sentence, then check again while it records.")
    os.makedirs(HOME, mode=0o700, exist_ok=True)
    try:
        p, _ = shoot(HOME, {"display": 1}, tag="s")
        if WIN: print("Picture taken:", p, f"\n  Open it: it should show your main display, 1 of {len(windows.displays())}, and not be black. Then delete it.")
        else: print("Picture taken:", p, "\n  Open it. If it shows only the wallpaper, allow Screen Recording for your terminal app"
              "\n  in System Settings > Privacy & Security, restart the terminal, and delete the picture.")
    except Exception as e: ok = False; print("Picture: FAILED:", e)
    sys.exit(0 if ok else 1)


def main(a):
    cmd = a.pop(0) if a else "status"
    if cmd == "start": return start(a)
    if cmd == "_record": return record(a[0])
    if cmd == "check": return check()
    if cmd == "recent":
        c = load(newest()); cut = time.time() - 60 * float(a[0] if a else 5)
        for t, _, w, x, _ in lines(c):
            if t >= cut: print(f"{clock(t)} {w}: {x}")
        return
    d = slashes(os.path.abspath(os.path.expanduser(a[0]))) if a else newest()
    if cmd == "follow": return follow(d)
    if cmd == "stop": return stop(d)
    if cmd == "snap": return print(shoot(d, load(d), tag="s")[0])
    if cmd == "resume":
        c = load(d); c.pop("ended", None); c.pop("told", None); save(d, c); spawn(d); return print(d)
    if cmd == "status":
        c = load(d); ls = lines(c)
        print(d); print("recorder:", "running" if alive(d) else "stopped", "| lines:", len(ls), "| snapshots:", len(snaps(d)))
        print("from:", c.get("app") or "whichever app hears something first")
        for t in filter(None, (trouble(a, c["since"]) for a in ([c["app"]] if c.get("app") in APPS else APPS))): print("NOTE:", t)
        if os.path.exists(f"{d}/yogurt.txt") and c.get("app") != "Wispr Flow": print("Yogurt says:", read(f"{d}/yogurt.txt"))
        print("last heard:", clock(ls[-1][0]) if ls else "nothing yet")
        if os.path.exists(f"{d}/lag.txt"):
            v = sorted(int(x) for x in open(f"{d}/lag.txt").read().split())
            print(f"Delay after a line is spoken: usually {v[len(v) // 2]}s, worst {v[-1]}s ({len(v)} lines)")
        return
    die(__doc__)


if __name__ == "__main__": main(sys.argv[1:])
