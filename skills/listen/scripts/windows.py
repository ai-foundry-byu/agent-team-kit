"""What call.py needs from Windows 10 and 11: a picture of one display, a lock, and the user's name.
Only Python's own ctypes and libraries that come with Windows, so there is nothing to install and no window flashes up."""
import ctypes as C, msvcrt, os, subprocess
from ctypes import wintypes as W

user, gdi, plus = C.WinDLL("user32", use_last_error=True), C.WinDLL("gdi32", use_last_error=True), C.WinDLL("gdiplus")
P = C.c_void_p


class Guid(C.Structure): _fields_ = [("a", C.c_uint32), ("b", C.c_uint16), ("c", C.c_uint16), ("d", C.c_ubyte * 8)]
class Startup(C.Structure): _fields_ = [("version", C.c_uint32), ("debug", P), ("a", W.BOOL), ("b", W.BOOL)]
class Setting(C.Structure): _fields_ = [("guid", Guid), ("count", C.c_ulong), ("type", C.c_ulong), ("value", P)]
class Settings(C.Structure): _fields_ = [("count", C.c_uint), ("one", Setting)]
class Info(C.Structure): _fields_ = [("size", W.DWORD), ("screen", W.RECT), ("work", W.RECT), ("flags", W.DWORD)]
class Header(C.Structure):
    _fields_ = [("size", W.DWORD), ("w", W.LONG), ("h", W.LONG), ("planes", W.WORD), ("bits", W.WORD), ("rest", W.DWORD * 9)]


JPEG = Guid(0x557CF401, 0x1A04, 0x11D3, (C.c_ubyte * 8)(0x9A, 0x73, 0, 0, 0xF8, 0x1E, 0xF3, 0x2E))
QUALITY = Guid(0x1D5BE4B5, 0xFA4A, 0x452D, (C.c_ubyte * 8)(0x9C, 0xDD, 0x5D, 0xB3, 0x51, 0x05, 0xE7, 0xEB))
SEEN = C.WINFUNCTYPE(W.BOOL, P, P, C.POINTER(W.RECT), W.LPARAM)


def takes(f, gives, *args): f.restype, f.argtypes = gives, args


takes(user.SetThreadDpiAwarenessContext, P, P)
takes(user.EnumDisplayMonitors, W.BOOL, P, P, SEEN, W.LPARAM)
takes(user.GetMonitorInfoW, W.BOOL, P, C.POINTER(Info))
takes(user.GetDC, P, P); takes(user.ReleaseDC, C.c_int, P, P)
takes(gdi.CreateCompatibleDC, P, P); takes(gdi.CreateCompatibleBitmap, P, P, C.c_int, C.c_int)
takes(gdi.SelectObject, P, P, P); takes(gdi.DeleteObject, W.BOOL, P); takes(gdi.DeleteDC, W.BOOL, P)
takes(gdi.SetStretchBltMode, C.c_int, P, C.c_int); takes(gdi.SetBrushOrgEx, W.BOOL, P, C.c_int, C.c_int, P)
takes(gdi.StretchBlt, W.BOOL, P, *[C.c_int] * 4, P, *[C.c_int] * 4, W.DWORD)
takes(gdi.GetDIBits, C.c_int, P, P, W.UINT, W.UINT, P, C.POINTER(Header), W.UINT)
takes(plus.GdiplusStartup, C.c_int, C.POINTER(P), C.POINTER(Startup), P)
takes(plus.GdipCreateBitmapFromHBITMAP, C.c_int, P, P, C.POINTER(P))
takes(plus.GdipSaveImageToFile, C.c_int, P, C.c_wchar_p, C.POINTER(Guid), C.POINTER(Settings))
takes(plus.GdipDisposeImage, C.c_int, P)
plus.GdiplusStartup(C.byref(P()), C.byref(Startup(1)), None)


def displays():
    """Every display in real pixels, the main one first, then left to right."""
    user.SetThreadDpiAwarenessContext(P(-4))  # real pixels, whatever each display's scaling is
    found = []
    def add(m, *_):
        i = Info(C.sizeof(Info)); user.GetMonitorInfoW(m, C.byref(i)); r = i.screen
        found.append((not i.flags & 1, r.left, r.top, r.right - r.left, r.bottom - r.top)); return True
    user.EnumDisplayMonitors(None, None, SEEN(add), 0)
    return [f[1:] for f in sorted(found)]


def picture(path, display, widest, last, same):
    """Save one display as a jpg, unless it looks the `same` as the `last` thumbnail. Returns (saved, thumbnail)."""
    ds = displays()
    if not 1 <= display <= len(ds): raise RuntimeError(f"There is no display {display}. This computer has {len(ds)}.")
    x, y, w, h = ds[display - 1]
    k = min(1, widest / max(w, h)); W2, H2 = round(w * k), round(h * k)
    screen, made = user.GetDC(None), []
    def draw(source, sx, sy, sw, sh, dw, dh):
        dc = gdi.CreateCompatibleDC(screen); bmp = gdi.CreateCompatibleBitmap(screen, dw, dh)
        made.append((dc, bmp, gdi.SelectObject(dc, bmp)))
        gdi.SetStretchBltMode(dc, 4); gdi.SetBrushOrgEx(dc, 0, 0, None)  # 4: average the pixels
        if not gdi.StretchBlt(dc, 0, 0, dw, dh, source, sx, sy, sw, sh, 0x00CC0020):
            raise RuntimeError("Windows would not give a picture of the screen. That is normal while it is locked.")
        return dc, bmp
    try:
        full, bmp = draw(screen, x, y, w, h, W2, H2)
        _, tiny = draw(full, 0, 0, W2, H2, 160, 90)
        for dc, _, old in made: gdi.SelectObject(dc, old)  # a picture still being drawn on cannot be read
        head, thumb = Header(40, 160, 90, 1, 24), C.create_string_buffer(160 * 90 * 3)
        gdi.GetDIBits(screen, tiny, 0, 90, thumb, C.byref(head), 0)
        if last is not None and same(last, thumb.raw): return False, last
        image, q = P(), C.c_ulong(60)
        bad = plus.GdipCreateBitmapFromHBITMAP(bmp, None, C.byref(image))
        if not bad:
            bad = plus.GdipSaveImageToFile(image, os.path.abspath(path), C.byref(JPEG), C.byref(Settings(1, Setting(QUALITY, 1, 4, C.cast(C.byref(q), P)))))
            plus.GdipDisposeImage(image)
        if bad: raise RuntimeError(f"Windows could not save the picture (GDI+ error {bad}).")
        return True, thumb.raw
    finally:
        for dc, bmp, old in made: gdi.SelectObject(dc, old); gdi.DeleteObject(bmp); gdi.DeleteDC(dc)
        user.ReleaseDC(None, screen)


def start(args, **more):
    """Start a process that outlives this one, with no window. Some terminals do not let it leave their group; then it stays."""
    how = subprocess.CREATE_NO_WINDOW | subprocess.CREATE_NEW_PROCESS_GROUP
    try: return subprocess.Popen(args, creationflags=how | subprocess.CREATE_BREAKAWAY_FROM_JOB, **more)
    except PermissionError: return subprocess.Popen(args, creationflags=how, **more)


def hold(path, wait=False):
    """Lock a file for as long as this process lives. None if another process has it, after 10 seconds if `wait`."""
    f = open(path, "a+b"); f.seek(0)
    try: msvcrt.locking(f.fileno(), msvcrt.LK_LOCK if wait else msvcrt.LK_NBLCK, 1); return f
    except OSError: f.close(); return None


def my_name():
    f = C.WinDLL("secur32").GetUserNameExW; f.restype = W.BOOLEAN
    b = C.create_unicode_buffer(256)
    return b.value if f(3, b, C.byref(W.ULONG(256))) else ""
