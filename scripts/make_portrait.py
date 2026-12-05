#!/usr/bin/env python3
"""
One-off: turn a headshot into the ASCII portrait shown on the hero card.

Writes data/portrait.txt (one line of characters per row). render-cards.mjs reads
that file every day, so you only re-run this when you change the photo:

    pip install pillow numpy
    python scripts/make_portrait.py [photo] [cols]

Tuning (env vars): CROP="l,t,r,b" fractions, TONE, EDGE, GAMMA, CONTRAST.
The defaults reproduce the committed data/portrait.txt from data/source-photo.jpg.

How it works: the plain grey studio background is removed by flood-filling from
the image border over low-saturation mid-grey pixels, then every remaining cell
is mapped to a character by darkness (dark ink on a light card).
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "data", "source-photo.jpg")
COLS = int(sys.argv[2]) if len(sys.argv) > 2 else 120
OUT = os.path.join(HERE, "..", "data", "portrait.txt")

CHAR_ASPECT = 1.875          # monospace cell is ~1.875x taller than wide
RAMP = " .'`^,:;-~=+*cvxzuno#%8&@$"[::-1]  # dense -> sparse, index by brightness
TONE = float(os.environ.get("TONE", 0.8))  # how much flat darkness shows
EDGE = float(os.environ.get("EDGE", 0.4))   # how much outline detail shows
GAMMA = float(os.environ.get("GAMMA", 1.8))  # >1 lightens mid-tones (skin)
CONTRAST = float(os.environ.get("CONTRAST", 1.2))


def background_mask(rgb):
    """True where a pixel is studio background reachable from the border."""
    hsv = np.asarray(Image.fromarray(rgb).convert("HSV")).astype(int)
    lum = rgb.mean(axis=2)
    greyish = (hsv[..., 1] < 40) & (lum > 85) & (lum < 215)
    h, w = greyish.shape
    seen = np.zeros_like(greyish)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if greyish[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if greyish[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and greyish[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    # soften the edge so hair does not get a hard cut-out outline
    m = Image.fromarray((seen * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))
    return np.asarray(m) > 127


def main():
    img = Image.open(SRC).convert("RGB")
    # CROP="left,top,right,bottom" as fractions of the photo, to frame head + shoulders
    l, t, r, b = (float(v) for v in os.environ.get("CROP", "0.1,0,0.9,0.8").split(","))
    img = img.crop((int(l * img.width), int(t * img.height), int(r * img.width), int(b * img.height)))
    rgb = np.asarray(img)
    bg = background_mask(rgb)

    # equalize using only the subject's pixels, so the face gets the full tonal range
    subject = Image.fromarray(((~bg) * 255).astype(np.uint8))
    grey = ImageOps.equalize(img.convert("L"), mask=subject)
    grey = Image.fromarray(np.clip((np.asarray(grey).astype(float) - 128) * CONTRAST + 128, 0, 255).astype(np.uint8))
    dark = 1.0 - np.asarray(grey).astype(float) / 255.0          # 0 paper .. 1 ink
    edges = np.asarray(grey.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(1))).astype(float) / 255.0
    edges = np.clip(edges * 3.0, 0, 1)
    # light tone fill plus strong edges: reads as line work, not a solid silhouette
    ink = np.clip(dark ** GAMMA * TONE + edges * EDGE, 0, 1)
    ink[bg] = 0

    rows = int(COLS * img.height / img.width / CHAR_ASPECT)
    small = Image.fromarray((255 - ink * 255).astype(np.uint8)).resize((COLS, rows), Image.LANCZOS)
    a = np.asarray(small).astype(float) / 255.0

    lines = []
    for r in range(rows):
        line = "".join(
            " " if v > 0.97 else RAMP[min(len(RAMP) - 1, int(v * len(RAMP)))]
            for v in a[r]
        )
        lines.append(line.rstrip())
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()

    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"wrote {OUT}: {len(lines)} rows x {COLS} cols")


if __name__ == "__main__":
    main()
