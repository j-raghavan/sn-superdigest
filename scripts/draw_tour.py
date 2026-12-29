#!/usr/bin/env python3
"""Draws the first-run tour: one image per step, each zoomed into one control of
the browse screen with a short title and a line on what it does and what to do
with it. HelpOverlay steps through these with next/prev (a carousel), so the app
is introduced a bit at a time rather than all at once.

Take the screenshot on the device with SuperDigest open on the All tab:

    adb exec-out screencap -p > shot.png
    python3 scripts/draw_tour.py shot.png

Writes assets/help/tour-01.png .. tour-08.png. Requires Pillow. The crop and
highlight boxes below are in screenshot pixels (1920x2560); adjust them if the
layout moves. The full annotated map (scripts/draw_overview.py) is the last
carousel slide, so this covers only the step-by-step zooms.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "scripts" / "fonts" / "Virgil-Regular.ttf"
OUT = ROOT / "assets" / "help"

SHOT = (1920, 2560)
CANVAS = (1500, 1150)
MARGIN = 60
INK = "#1971c2"
TITLE_INK = "#1e1e1e"
SUBTLE = "#868e96"
FRAME = "#adb5bd"

# title, body, crop (l,t,r,b), highlight (l,t,r,b) in screenshot pixels.
STEPS = [
    (
        "Welcome to SuperDigest",
        "Every passage you bracketed, wrote or typed in Digest, gathered here and "
        "connected. It all stays on your device.",
        (0, 0, 1920, 180),
        (24, 24, 430, 150),
    ),
    (
        "Everything is under More",
        "Import a backup, open this help, Rediscover old notes, make Flashcards, or "
        "export to Markdown, JSON or a research doc. Tap More to see them.",
        (1330, 0, 1920, 180),
        (1655, 28, 1782, 150),
    ),
    (
        "Close when you are done",
        "Close returns you to Digest. Your themes, links and notes are saved, so you "
        "pick up where you left off.",
        (1330, 0, 1920, 180),
        (1795, 28, 1905, 150),
    ),
    (
        "Your passages, by tab",
        "All shows everything. Each theme below groups passages about one idea: tap a "
        "theme to focus it, rename, pin or merge it, or make your own.",
        (0, 270, 450, 1680),
        (8, 300, 122, 780),
    ),
    (
        "The knowledge map",
        "Map opens a full-screen view of how your themes connect, as a tree, a graph "
        "or a timeline. Tap Map to explore it.",
        (0, 2040, 450, 2560),
        (8, 2180, 122, 2520),
    ),
    (
        "Search everything at once",
        "Search runs over the passage text, your notes and the sources together. Just "
        "type, and the list filters as you go.",
        (170, 150, 1880, 330),
        (210, 185, 1805, 300),
    ),
    (
        "One or two columns",
        "Switch between one and two columns to fit more passages on screen or read "
        "them larger. Tap to toggle.",
        (1240, 300, 1880, 450),
        (1300, 330, 1520, 435),
    ),
    (
        "Open a passage",
        "Tap any card to read the whole passage, file it into your own themes, and see "
        "where it came from, the document and page. Read more opens it too.",
        (300, 545, 1500, 815),
        (315, 556, 1045, 800),
    ),
]


def wrap(draw, text, font, width):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) <= width:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def clamp_box(box):
    left = max(0, min(box[0], SHOT[0]))
    top = max(0, min(box[1], SHOT[1]))
    right = max(left + 1, min(box[2], SHOT[0]))
    bottom = max(top + 1, min(box[3], SHOT[1]))
    return (left, top, right, bottom)


def draw_step(shot, index, total, title, body, crop, highlight):
    image = Image.new("RGB", CANVAS, "white")
    draw = ImageDraw.Draw(image)
    title_font = ImageFont.truetype(str(FONT), 46)
    body_font = ImageFont.truetype(str(FONT), 30)

    # No step counter is drawn here: HelpOverlay renders the live "n / N" footer,
    # which is the single source of truth for progress (it also counts the final
    # overview slide, so a baked-in count would disagree with it).
    draw.text((MARGIN, 44), title, font=title_font, fill=TITLE_INK)
    y = 120
    for line in wrap(draw, body, body_font, CANVAS[0] - 2 * MARGIN):
        draw.text((MARGIN, y), line, font=body_font, fill=INK)
        y += 44
    top = y + 28

    crop = clamp_box(crop)
    region = shot.crop(crop)
    avail_w = CANVAS[0] - 2 * MARGIN
    avail_h = CANVAS[1] - top - MARGIN
    scale = min(avail_w / region.width, avail_h / region.height)
    scaled = region.resize((round(region.width * scale), round(region.height * scale)), Image.LANCZOS)
    ox = (CANVAS[0] - scaled.width) // 2
    oy = top
    image.paste(scaled, (ox, oy))
    draw.rectangle([ox, oy, ox + scaled.width, oy + scaled.height], outline=FRAME, width=2)

    hx0 = ox + (highlight[0] - crop[0]) * scale
    hy0 = oy + (highlight[1] - crop[1]) * scale
    hx1 = ox + (highlight[2] - crop[0]) * scale
    hy1 = oy + (highlight[3] - crop[1]) * scale
    for width in (6, 4):
        draw.rounded_rectangle([hx0, hy0, hx1, hy1], radius=14, outline=INK, width=width)

    path = OUT / f"tour-{index:02d}.png"
    image.save(path)
    return path


def main(shot_path):
    shot = Image.open(shot_path).convert("RGB")
    if shot.size != SHOT:
        raise SystemExit(f"expected a {SHOT[0]}x{SHOT[1]} screenshot, got {shot.size[0]}x{shot.size[1]}")
    OUT.mkdir(parents=True, exist_ok=True)
    total = len(STEPS)
    for i, (title, body, crop, highlight) in enumerate(STEPS, start=1):
        path = draw_step(shot, i, total, title, body, crop, highlight)
        print(f"wrote {path}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("usage: draw_tour.py shot.png")
    main(sys.argv[1])
