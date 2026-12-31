#!/usr/bin/env python3
"""Copy the live transcript out of Yogurt (free, github.com/FrigadeHQ/yogurt) into the file call.py reads.

call.py runs this by itself while a call is followed. By hand, to see what it sees:

  yogurt.py          copy until Control-C
  yogurt.py check    can it reach Yogurt, and may it read?

In Yogurt, first turn on Settings > Permissions & connections > AI apps > Let AI apps read your meetings.
It only reads, and writes to ~/calls/yogurt on this computer.
YOGURT_MCP is the path of Yogurt's helper, if it is not in the usual place.
"""
import datetime as dt, json, os, queue, subprocess, sys, threading, time

OUT = os.path.join(os.path.expanduser(os.environ.get("LISTEN_HOME", "~/calls")), "yogurt")
HELPERS = [os.environ.get("YOGURT_MCP", ""),
           "/Applications/Yogurt.app/Contents/Resources/bin/yogurt-mcp",
           os.path.expanduser("~/.config/Yogurt/bin/yogurt-mcp")]
WIN = sys.platform == "win32"
QUIET = {"creationflags": subprocess.CREATE_NO_WINDOW} if WIN else {}

CHANGED = ("Yogurt answered in a form this script does not know, probably after an update, so its words cannot be read live. "
           "It is most likely still recording.")
GONE = "Yogurt closed the connection." + " Quit Yogurt from its icon near the clock, and open it again." * (sys.platform == "win32")
LATE = "Yogurt is recording but not transcribing live, so the words come after the call."


def is_open():
    """Is the app running? Checked first, so nothing here ever starts it."""
    if os.environ.get("YOGURT_MCP"): return True
    if WIN:
        return b"Yogurt.exe" in subprocess.run(["tasklist", "/FI", "IMAGENAME eq Yogurt.exe"], capture_output=True, **QUIET).stdout
    return subprocess.run(["pgrep", "-x", "Yogurt"], capture_output=True).returncode == 0


def helpers():
    """Where the helper may be. On Windows the person can choose the folder, and Yogurt writes down where its program is."""
    if not WIN: return HELPERS
    apps = [os.path.expandvars(r"%LOCALAPPDATA%\Programs\Yogurt")]
    try:
        with open(os.path.expandvars(r"%APPDATA%\Yogurt\mcp-launch"), encoding="utf-8") as f: apps.insert(0, os.path.dirname(f.read().strip()))
    except (OSError, ValueError): pass
    return HELPERS[:1] + [os.path.join(a, r"resources\bin\yogurt-mcp.exe") for a in apps]


class Yogurt:
    """One conversation with Yogurt's helper: a line of JSON out, a line of JSON back."""
    def __init__(self):
        helper = next((h for h in helpers() if h and os.path.exists(h)), None)
        if not helper: raise RuntimeError("Yogurt is open, but its helper (yogurt-mcp) is not where it used to be, probably after an update. Set YOGURT_MCP to its path.")
        cmd = [sys.executable, helper] if helper.endswith(".py") else [helper]
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                  text=True, encoding="utf-8", bufsize=1, **QUIET,
                                  env={**os.environ, "YOGURT_MCP_NO_LAUNCH": "1"} if WIN else None)  # never opens a closed Yogurt
        self.n, self.q = 0, queue.Queue()
        threading.Thread(target=self._read, daemon=True).start()
        self.ask("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                "clientInfo": {"name": "listen", "version": "1"}})
        self.send({"jsonrpc": "2.0", "method": "notifications/initialized"})

    def _read(self):
        for line in self.p.stdout: self.q.put(line)
        self.q.put(None)

    def send(self, m):
        try: self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush()
        except OSError: raise RuntimeError(GONE)

    def ask(self, method, params):
        self.n += 1
        self.send({"jsonrpc": "2.0", "id": self.n, "method": method, "params": params})
        until = time.time() + 20
        while True:
            try: line = self.q.get(timeout=max(0.1, until - time.time()))
            except queue.Empty: raise RuntimeError("Yogurt did not answer. Is it open?")
            if line is None: raise RuntimeError(GONE)
            try: m = json.loads(line)
            except ValueError: continue
            if m.get("id") != self.n: continue
            if "error" in m: raise RuntimeError(m["error"].get("message", "Yogurt returned an error."))
            return m["result"]

    def live(self):
        """The recording in progress as a dict, or Yogurt's own sentence saying why there is none."""
        r = self.ask("tools/call", {"name": "live_transcript", "arguments": {}})
        text = "".join(c.get("text", "") for c in r.get("content", []))
        try: got = json.loads(text)
        except ValueError: return text
        if not isinstance(got, dict): return text
        fits = isinstance(got.get("start"), str) and got.get("meeting_id") and isinstance(got.get("lines"), list) \
            and isinstance(got.get("transcribing_live"), bool) and all(
                isinstance(x, dict) and isinstance(x.get("is_me"), bool) and isinstance(x.get("text"), str) and "speaker" in x
                and all(isinstance(x.get(k), (int, float)) for k in ("start_ms", "end_ms")) for x in got["lines"])
        if not fits: raise RuntimeError(CHANGED)
        return got

    def close(self):
        try: self.p.kill()
        except OSError: pass


def save(m, seen):
    """Append the lines not written yet. Asks for all of them every time: a slow line from one side can
    arrive after a later line from the other."""
    start = dt.datetime.fromisoformat(m["start"].replace("Z", "+00:00")).timestamp() * 1000
    folder = os.path.join(OUT, str(m["meeting_id"]))
    path = os.path.join(folder, "live.ndjson")
    if path not in seen:
        os.makedirs(folder, mode=0o700, exist_ok=True)
        seen[path] = set()
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f: seen[path] = {json.loads(x)["id"] for x in f if x.endswith("}\n")}
    new = []
    for x in m["lines"]:
        i = f"{m['meeting_id']}-{'me' if x['is_me'] else 'them'}-{x['start_ms']}"
        if i in seen[path] or not x["text"].strip(): continue
        name = None if x["speaker"] in ("Me", "You", "Them", "", None) else x["speaker"]
        new.append({"id": i, "text": x["text"].strip(), "startEpochMs": round(start + x["start_ms"]),
                    "endEpochMs": round(start + x["end_ms"]),
                    "speaker": {"source": "mic", "id": 1, "name": None} if x["is_me"] else {"source": "system", "id": 2, "name": name}})
        seen[path].add(i)
    with open(path, "a", encoding="utf-8") as f:
        for r in new: f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return len(new)


def once():
    """Copy what there is now. Returns (is it recording, one sentence for the user)."""
    if not is_open(): return False, "Yogurt is not open."
    y = None
    try:
        y = Yogurt(); m = y.live()
        if isinstance(m, str): return False, m
        if not m["transcribing_live"]: return True, LATE
        save(m, {}); return True, "Following"
    except RuntimeError as e: return False, str(e)
    except Exception as e: return False, f"{CHANGED} ({type(e).__name__}: {e})"
    finally:
        if y: y.close()


def run(tell):
    """Copy until stopped. tell(sentence) is called each time the situation changes."""
    seen, said, y = {}, "", None
    def say(s):
        nonlocal said
        if s != said: tell(s); said = s
    while True:
        try:
            if not y and not is_open(): say("Yogurt is not open."); time.sleep(5); continue
            y = y or Yogurt()
            m = y.live()
            if isinstance(m, str): say(m)
            elif not m["transcribing_live"]: say(LATE)
            else: save(m, seen); say("Following")
        except Exception as e:  # never end silently: whatever went wrong, say it and try again
            say(str(e) if isinstance(e, RuntimeError) else f"{CHANGED} ({type(e).__name__}: {e})")
            if y: y.close(); y = None
            time.sleep(5)
        time.sleep(1.5)


def main(a):
    if WIN: sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if a[:1] == ["check"]: return print(once()[1])
    run(lambda s: print(f"{dt.datetime.now():%H:%M:%S} {s}", flush=True))


if __name__ == "__main__":
    try: main(sys.argv[1:])
    except KeyboardInterrupt: pass
    except RuntimeError as e: print(e, file=sys.stderr); sys.exit(1)
