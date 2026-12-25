#!/usr/bin/env python3

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
import time
import urllib.request
import wave
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ANIM = HERE / "anim"
WORK = HERE / "work"
CAP = WORK / "cap"
VS = WORK / "vs"
FRAMES = WORK / "frames"
WAV = WORK / "audio.wav"
OUT = ROOT / "assets" / "promo.mp4"

W, H, FPS, SR = 1280, 720, 30, 44100
DUR = 30.0
N_FRAMES = int(round(DUR * FPS))
PORT = 4183
SEED = 11

# Code typed in VS Code (scene 5)
CODE = '// The VS Code, why not?\nconst hi = (name) => `Hello, ${name}`;\nconsole.log(hi("SomeOS"));'
VS_START, VS_END = 15.8, 21.0
VS_T0, VS_CPS = 16.2, 0.036          # typing start time and spacing between characters


def run(cmd: list[str]) -> None:
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        sys.stderr.write(res.stderr[-2000:])
        raise RuntimeError(f"Command failed: {cmd[0]}")


# ---------- 1) Build & serve ----------
def build_and_serve() -> subprocess.Popen:
    if not (ROOT / "node_modules").exists():
        run(["npm", "install", "--no-audit", "--no-fund"])
    run(["npm", "run", "build"])
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1", "--directory", str(ROOT / "dist")],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    for _ in range(40):
        try:
            urllib.request.urlopen(f"http://127.0.0.1:{PORT}/", timeout=1)
            return server
        except Exception:
            time.sleep(0.25)
    server.kill()
    raise RuntimeError("Could not serve dist/")


# ---------- 2) Record real actions ----------
def center(box: dict) -> dict:
    return {"x": round(box["x"] + box["width"] / 2, 1), "y": round(box["y"] + box["height"] / 2, 1)}


def login_user(page) -> None:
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
    raise RuntimeError("Could not reach the desktop (user)")


def login_admin(page) -> None:
    for _ in range(40):
        if page.locator(".desk-icons").count():
            return
        if page.locator(".si-go").count():
            page.locator(".si-go").click()
        elif page.locator(".si-acct", has_text="Administrator").count():
            page.locator(".si-acct", has_text="Administrator").click()
        else:
            page.mouse.click(W // 2, H // 2)
        page.wait_for_timeout(400)
    raise RuntimeError("Could not reach the desktop (Administrator)")


def capture_app(base: str) -> dict:
    shutil.rmtree(CAP, ignore_errors=True)
    shutil.rmtree(VS, ignore_errors=True)
    CAP.mkdir(parents=True, exist_ok=True)
    VS.mkdir(parents=True, exist_ok=True)
    layout: dict = {}
    sysdir = re.compile(r"^System32$")
    someos = re.compile(r"^SomeOS$")

    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        viewport = {"width": W, "height": H}

        # User session: empty desktop -> This PC -> SomeOS -> System32 -> Delete
        ctx = browser.new_context(viewport=viewport)
        page = ctx.new_page()
        page.goto(base)
        login_user(page)
        page.wait_for_timeout(500)
        pc = page.locator(".d-icon", has_text="This PC")
        layout["desk_thispc"] = center(pc.bounding_box())
        page.screenshot(path=str(CAP / "s01_empty.png"))
        pc.dblclick()
        page.wait_for_timeout(700)
        page.screenshot(path=str(CAP / "s02_thispc.png"))
        item = page.locator(".ex-item", has=page.locator(".ex-name", has_text=someos))
        layout["pcSomeOS"] = center(item.bounding_box())
        item.dblclick()
        page.wait_for_timeout(700)
        page.screenshot(path=str(CAP / "s03_someos.png"))
        sys32 = page.locator(".ex-item", has=page.locator(".ex-name", has_text=sysdir))
        layout["someSys32"] = center(sys32.bounding_box())
        sys32.click()
        page.wait_for_timeout(400)
        page.screenshot(path=str(CAP / "s04_sys32.png"))
        page.keyboard.press("Delete")
        page.wait_for_timeout(700)
        page.screenshot(path=str(CAP / "s05_denied.png"))
        ctx.close()

        # Administrator session: delete System32 -> real BSOD
        ctx = browser.new_context(viewport=viewport)
        page = ctx.new_page()
        page.goto(base)
        login_admin(page)
        page.wait_for_timeout(500)
        page.locator(".d-icon", has_text="This PC").dblclick()
        page.wait_for_timeout(700)
        page.locator(".ex-item", has=page.locator(".ex-name", has_text=someos)).dblclick()
        page.wait_for_timeout(700)
        page.locator(".ex-item", has=page.locator(".ex-name", has_text=sysdir)).click()
        page.wait_for_timeout(300)
        page.keyboard.press("Delete")
        page.wait_for_selector(".bsod", timeout=8000)
        page.wait_for_timeout(2600)
        page.screenshot(path=str(CAP / "s06_bsod.png"))
        layout["bsodCode"] = page.locator(".bsod-kv dd").first.bounding_box()
        ctx.close()

        # User session: type code in VS Code, capture each frame
        ctx = browser.new_context(viewport=viewport)
        page = ctx.new_page()
        page.goto(base)
        login_user(page)
        page.wait_for_timeout(400)
        page.locator(".d-icon", has_text="VS Code").dblclick()
        page.wait_for_timeout(900)
        page.locator(".ce-tree-item", has_text=re.compile(r"ideas\.txt")).click()
        page.wait_for_timeout(500)
        ta = page.locator(".ce-text")
        layout["vsText"] = ta.bounding_box()
        ta.click()
        page.keyboard.press("Control+a")
        page.keyboard.press("Delete")
        page.wait_for_timeout(200)

        type_times = [round(VS_T0 + i * VS_CPS, 3) for i in range(len(CODE))]
        layout["typeTimes"] = type_times
        done = 0
        for k in range(int(round((VS_END - VS_START) * FPS))):
            tt = VS_START + k / FPS
            target = sum(1 for x in type_times if x <= tt + 1e-9)
            if target > done:
                page.keyboard.type(CODE[done:target])
                done = target
            page.screenshot(path=str(VS / f"vs_{k:04d}.png"))
        ctx.close()
        browser.close()

    (ANIM / "layout.js").write_text("window.LAYOUT = " + json.dumps(layout, indent=2) + ";\n", encoding="utf-8")
    return layout


# ---------- 3) Capture animation ----------
def capture_anim(base: str) -> dict:
    shutil.rmtree(FRAMES, ignore_errors=True)
    FRAMES.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox", "--allow-file-access-from-files"])
        page = browser.new_page(viewport={"width": W, "height": H})
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto((ANIM / "index.html").resolve().as_uri())
        page.wait_for_function("window.ready === true")
        page.wait_for_timeout(400)
        events = page.evaluate("() => events()")
        for f in range(N_FRAMES):
            t = f / FPS
            page.evaluate("t => setT(t)", t)
            page.screenshot(path=str(FRAMES / f"f{f:04d}.png"))
        browser.close()
    if errors:
        raise RuntimeError(f"JS error in animation: {errors[:3]}")
    return events


# ---------- 4) Audio ----------
def sweep(dur, f0, f1, amp, decay, noise, rng):
    n = int(dur * SR)
    t = np.arange(n) / SR
    freq = f0 + (f1 - f0) * (t / dur)
    s = np.sin(2 * np.pi * np.cumsum(freq) / SR)
    if noise:
        s = (1 - noise) * s + noise * rng.uniform(-1, 1, n)
    return amp * s * np.exp(-decay * t)


def chime():
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f in (1046.5, 1318.5, 1568.0, 2093.0):
        out += 0.16 * np.sin(2 * np.pi * f * t) * np.exp(-2.6 * t)
    return out


def music(duration: float) -> np.ndarray:
    """Simple lo-fi background music: pad chords + bass + hi-hat, 84 BPM, looping 4 chords."""
    beat = 60 / 84
    bar = 4 * beat
    chords = [
        [220.0, 261.63, 329.63, 392.0],   # Am7
        [174.61, 220.0, 261.63, 329.63],  # Fmaj7
        [130.81, 164.81, 196.0, 220.0],   # C6
        [196.0, 246.94, 293.66, 349.23],  # G
    ]
    n = int((duration + 1) * SR)
    out = np.zeros(n)
    rng = np.random.default_rng(SEED)
    for bi in range(int(duration / bar) + 2):
        start = bi * bar
        i0 = int(start * SR)
        if i0 >= n:
            break
        ln = min(int(bar * 0.98 * SR), n - i0)
        t = np.arange(ln) / SR
        env = np.minimum(1, t / 0.35) * np.exp(-0.6 * t / bar)
        ch = chords[bi % 4]
        for f in ch:
            pad = 0.035 * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t))
            out[i0:i0 + ln] += pad * env
        bass = 0.11 * np.sin(2 * np.pi * (ch[0] / 2) * t) * np.exp(-1.5 * t)
        out[i0:i0 + ln] += bass
        for h in range(8):  # hi-hat every half beat
            hi = i0 + int(h * beat / 2 * SR)
            if hi >= n:
                break
            hl = min(int(0.05 * SR), n - hi)
            out[hi:hi + hl] += 0.025 * rng.uniform(-1, 1, hl) * np.exp(-90 * np.arange(hl) / SR)
    fade = int(1.5 * SR)
    total = int(duration * SR)
    out = out[:total]
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def make_audio(events: dict) -> None:
    rng = np.random.default_rng(SEED)
    total = int((DUR + 1.0) * SR)
    buf = np.zeros(total)
    sfx = {
        "pop": sweep(0.16, 380, 950, 0.34, 14, 0.0, rng),
        "tick": sweep(0.018, 2600, 1800, 0.10, 160, 0.35, rng),
        "click": sweep(0.035, 1500, 900, 0.34, 120, 0.25, rng),
        "glitch": sweep(0.32, 900, 120, 0.30, 6, 0.55, rng),
        "chime": chime(),
    }

    def add(name: str, times: list[float], gain: float = 1.0) -> None:
        clip = sfx[name] * gain
        for t in times:
            i = int(t * SR)
            end = min(total, i + len(clip))
            buf[i:end] += clip[: end - i]

    add("pop", events["pops"])
    add("tick", events["ticks"])
    add("click", events["clicks"])
    add("glitch", events["glitch"])
    add("chime", events["chime"])

    bg = music(DUR)
    buf[: len(bg)] += bg * 0.55           # background music is quieter than SFX
    peak = np.max(np.abs(buf)) or 1.0
    mono = np.clip(buf / peak * 0.85, -1, 1)
    pcm = (np.stack([mono, mono], axis=1) * 32767).astype("<i2")
    with wave.open(str(WAV), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ---------- 5) Mux & verify ----------
def mux() -> None:
    run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-framerate", str(FPS), "-i", str(FRAMES / "f%04d.png"),
        "-i", str(WAV), "-map", "0:v", "-map", "1:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(FPS),
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-t", f"{DUR:.3f}", "-movflags", "+faststart", str(OUT),
    ])


def verify() -> None:
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries",
         "stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,sample_rate,channels:format=duration",
         "-of", "json", str(OUT)],
        capture_output=True, text=True, check=True,
    )
    info = json.loads(res.stdout)
    streams = {s["codec_type"]: s for s in info["streams"]}
    v, a = streams["video"], streams["audio"]
    dur = float(info["format"]["duration"])
    print(f"[verify] video: {v['codec_name']} {v['width']}x{v['height']} {v['pix_fmt']} {v['r_frame_rate']}")
    print(f"[verify] audio: {a['codec_name']} {a['channels']}ch {a['sample_rate']}Hz")
    print(f"[verify] duration: {dur:.2f}s  size: {OUT.stat().st_size / 1e6:.2f} MB")
    assert (v["width"], v["height"]) == (W, H), "wrong resolution"
    assert v["pix_fmt"] == "yuv420p", "sai pixel format"
    assert abs(dur - DUR) < 0.3, "wrong duration"


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    server = build_and_serve()
    try:
        base = f"http://127.0.0.1:{PORT}/"
        layout = capture_app(base)
        print(f"[ok] recorded real actions: {len(layout)} coordinate marks")
        events = capture_anim(base)
        print(f"[ok] captured {N_FRAMES} animation frames")
    finally:
        server.kill()
    make_audio(events)
    print("[ok] audio: SFX + music")
    mux()
    verify()
    print(f"[done] {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
