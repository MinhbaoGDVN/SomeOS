#!/usr/bin/env python3

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = Path(__file__).resolve().parent / "work"
ASSETS = ROOT / "assets"
OUT = ASSETS / "promo.mp4"

W, H, FPS = 1280, 720, 30
PORT = 4183
URL = f"http://127.0.0.1:{PORT}/"

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# Duration of each scene (seconds). Total = 35s.
HOOK, SEG, CTA = 4.0, 8.0, 7.0
BG = "0b1020"
ACCENT = "ff922b"

# Text overlay: (text, start, end, size, y expression, color, faint background)
OVERLAYS = [
    ("SomeOS - A Lightweight OS Simulator", 0, HOOK, 38, "h-120", "white", True),
    ("Desktop Shell + Virtual File System (ACL)", HOOK, HOOK + SEG, 38, "h-120", "white", True),
    ("Built-in SomeWeb Browser", HOOK + SEG, HOOK + 2 * SEG, 38, "h-120", "white", True),
    # BSOD: place text at the top edge so it does not cover the \"Restart\" button at the bottom.
    ("Real BSOD & 10s Recovery System", HOOK + 2 * SEG, HOOK + 3 * SEG, 30, "14", "white", True),
    ("SomeOS", HOOK + 3 * SEG, HOOK + 3 * SEG + CTA, 96, "h/2-150", "white", False),
    ("Standalone .NET 8 WebView2 .exe", HOOK + 3 * SEG, HOOK + 3 * SEG + CTA, 38, "h/2-10", "white", False),
    ("github.com/MinhbaoGDVN/SomeOS", HOOK + 3 * SEG, HOOK + 3 * SEG + CTA, 38, "h/2+60", f"#{ACCENT}", False),
]


def run(cmd: list[str]) -> None:
    """Runs the command and prints full errors on failure."""
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        sys.stderr.write(res.stderr[-2000:])
        raise RuntimeError(f"Command failed: {' '.join(cmd[:3])} ...")


# ---------- 1) Check tools ----------
def check_tools() -> None:
    if not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg not found on PATH.")
    try:
        import playwright  # noqa: F401
    except ImportError:
        raise SystemExit("Playwright missing (pip install playwright && python -m playwright install chromium).")
    for f in (FONT_BOLD, FONT_REG):
        if not Path(f).exists():
            raise SystemExit(f"Missing font: {f}")
    print("[ok] ffmpeg + playwright + font")


# ---------- 2) Build & serve dist ----------
def build_and_serve() -> subprocess.Popen:
    if not (ROOT / "node_modules").exists():
        run(["npm", "install", "--no-audit", "--no-fund"])
    run(["npm", "run", "build"])
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1", "--directory", str(ROOT / "dist")],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(40):
        try:
            urllib.request.urlopen(URL, timeout=1)
            return server
        except Exception:
            time.sleep(0.25)
    server.kill()
    raise RuntimeError("Could not serve dist/")


# ---------- 3) Record the screen ----------
def login(page) -> None:
    """Skip Boot -> Lock -> sign in as user (1234) to reach the Desktop."""
    for _ in range(40):
        if page.locator(".desk-icons").count():
            return
        if page.locator("input[type=password]").count():
            page.locator("input[type=password]").fill("1234")
            page.keyboard.press("Enter")
        elif page.get_by_role("button", name="Player (user)").count():
            page.get_by_role("button", name="Player (user)").click()
        else:
            page.mouse.click(W // 2, H // 2)
        page.wait_for_timeout(400)
    raise RuntimeError("Could not reach the desktop")


def record() -> tuple[Path, dict]:
    from playwright.sync_api import sync_playwright

    vdir = WORK / "rec"
    shutil.rmtree(vdir, ignore_errors=True)
    marks: dict[str, float] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        ctx = browser.new_context(
            viewport={"width": W, "height": H},
            record_video_dir=str(vdir),
            record_video_size={"width": W, "height": H},
        )
        page = ctx.new_page()
        t0 = time.monotonic()

        def mark(name: str) -> None:
            marks[name] = round(time.monotonic() - t0, 3)

        # Hook: Boot -> Lock (opening of the video)
        page.goto(URL)
        mark("start")
        page.wait_for_timeout(int(HOOK * 1000) + 300)

        # Scene 1: Desktop + File Explorer
        login(page)
        page.wait_for_timeout(700)
        mark("desk")
        page.locator(".d-icon", has_text="Documents").dblclick()
        page.wait_for_timeout(int((SEG - 0.4) * 1000))

        # Scene 2: SomeWeb
        mark("web")
        page.locator(".d-icon", has_text="SomeWeb").dblclick()
        page.wait_for_timeout(int((SEG - 0.4) * 1000))

        # Scene 3: BSOD from an uncaught JS error (through SystemErrorBoundary, no Enter key)
        mark("bsod")
        page.evaluate(
            """() => window.dispatchEvent(new ErrorEvent('error', {
                message: 'Uncaught TypeError',
                error: new TypeError('Cannot read properties of undefined (reading "content")') }))"""
        )
        page.wait_for_selector(".bsod", timeout=5000)
        page.wait_for_timeout(int((SEG - 0.5) * 1000))
        mark("end")

        video = page.video
        ctx.close()
        browser.close()
        src = Path(video.path())
    (WORK / "marks.json").write_text(json.dumps(marks, indent=2), encoding="utf-8")
    return src, marks


# ---------- 4) Cut and normalize each scene ----------
NORMALIZE = (
    f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
    f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=0x{BG},"
    f"fps={FPS},setsar=1,format=yuv420p"
)
ENC = ["-c:v", "libx264", "-preset", "medium", "-crf", "18", "-an", "-movflags", "+faststart"]


def cut(src: Path, start: float, dur: float, name: str, fade: bool = True) -> Path:
    out = WORK / f"{name}.mp4"
    vf = NORMALIZE
    if fade:
        vf += f",fade=t=in:st=0:d=0.4,fade=t=out:st={dur - 0.4:.2f}:d=0.4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{start:.3f}", "-i", str(src),
         "-t", f"{dur:.3f}", "-vf", vf, *ENC, str(out)])
    return out


def from_recording(src: Path, marks: dict) -> list[Path]:
    return [
        cut(src, 0.0, HOOK, "s0_hook", fade=False),
        cut(src, marks["desk"], SEG, "s1_desktop"),
        cut(src, marks["web"], SEG, "s2_someweb"),
        cut(src, marks["bsod"], SEG, "s3_bsod"),
    ]


# ---------- Fallback: real images + slow zoom ----------
def ken_burns(img: Path, dur: float, name: str) -> Path:
    out = WORK / f"{name}.mp4"
    frames = int(dur * FPS)
    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
        f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=0x{BG},"
        f"zoompan=z='min(zoom+0.0006,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS},"
        f"format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st={dur - 0.4:.2f}:d=0.4"
    )
    run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", str(img), "-t", f"{dur:.3f}",
         "-vf", vf, *ENC, str(out)])
    return out


def from_images() -> list[Path]:
    print("[fallback] using real images in assets/ with slow zoom")
    return [
        ken_burns(ASSETS / "banner.png", HOOK, "s0_hook"),
        ken_burns(ASSETS / "desktop.png", SEG, "s1_desktop"),
        ken_burns(ASSETS / "someweb.png", SEG, "s2_someweb"),
        ken_burns(ASSETS / "bsod.png", SEG, "s3_bsod"),
    ]


def cta_clip() -> Path:
    out = WORK / "s4_cta.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi",
         "-i", f"color=c=0x{BG}:s={W}x{H}:d={CTA}:r={FPS}",
         "-vf", "format=yuv420p,fade=t=in:st=0:d=0.5,fade=t=out:st=6.5:d=0.5",
         *ENC, str(out)])
    return out


# ---------- 5) Compose and add text ----------
def esc(path: str) -> str:
    return path.replace("\\", "/").replace(":", "\\:")


def overlay_filters() -> str:
    parts = []
    for i, (text, a, b, size, y, color, box) in enumerate(OVERLAYS):
        tf = WORK / f"text_{i}.txt"
        tf.write_text(text, encoding="utf-8")
        opts = [
            f"fontfile={esc(FONT_BOLD if size >= 60 or i == 0 else FONT_REG)}",
            f"textfile={esc(str(tf))}",
            f"fontsize={size}",
            f"fontcolor={color}",
            "x=(w-text_w)/2",
            f"y={y}",
            f"enable='between(t,{a},{b})'",
        ]
        if box:
            opts += ["box=1", "boxcolor=black@0.45", "boxborderw=18"]
        parts.append("drawtext=" + ":".join(opts))
    return ",".join(parts)


def assemble(clips: list[Path]) -> None:
    listing = WORK / "clips.txt"
    listing.write_text("".join(f"file '{c.resolve().as_posix()}'\n" for c in clips), encoding="utf-8")
    base = WORK / "base.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(base)])
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(base), "-vf", overlay_filters(),
         *ENC, "-r", str(FPS), str(OUT)])


def probe_duration(path: Path) -> float:
    res = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True)
    return float(res.stdout.strip())


def main() -> None:
    check_tools()
    WORK.mkdir(parents=True, exist_ok=True)
    server = build_and_serve()
    try:
        try:
            src, marks = record()
            print(f"[ok] recorded: {src.name}, marks: {marks}")
            clips = from_recording(src, marks)
        except Exception as exc:  # recording failed -> fallback
            print(f"[warn] recording failed: {exc}")
            clips = from_images()
        clips.append(cta_clip())
        assemble(clips)
    finally:
        server.kill()

    dur = probe_duration(OUT)
    print(f"[done] {OUT.relative_to(ROOT)}  {dur:.2f}s  {OUT.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
