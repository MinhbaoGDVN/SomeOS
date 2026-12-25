# make_video

Builds the promo video `assets/promo.mp4` (1280x720, 30fps, H.264 yuv420p, AAC stereo, about 30 seconds).

```bash
pip install playwright numpy && python -m playwright install chromium
python tools/make_video/make_motion.py
```

Components:

- `anim/index.html`: motion graphics controlled by `setT(t)`, using real images from `assets/` (banner, desktop, someweb, bsod), typed chat bubbles, pointer, ripple, glitch and the GitHub star.
- `make_motion.py`: records real app interactions with Playwright, captures 900 animation frames, synthesizes SFX and background music with numpy, and muxes everything with FFmpeg.
- `make_promo.py`: the earlier version that records the built web app directly (kept for reference).
