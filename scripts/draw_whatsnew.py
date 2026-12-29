#!/usr/bin/env python3
"""Draws the two custom-theme tour slides: "make your own themes" and "saved
searches". Same look as scripts/draw_tour.py (a zoom into one control with a short
title and a line on what to do), but each slide comes from its own screenshot, so
it shows the Themes index and a live search rather than the All tab.

Take the two screenshots on the device, then run this:

    # Themes index, with at least one custom theme and one saved search present
    adb exec-out screencap -p > themes.png
    # The All tab with a search typed in, so "Save this search as a theme" shows
    adb exec-out screencap -p > search.png
    python3 scripts/draw_whatsnew.py themes.png search.png

Writes assets/help/whatsnew-01.png and whatsnew-02.png. Requires Pillow. The crop
and highlight boxes are in screenshot pixels (1920x2560); the crops start right of
the tab rail so the slide is about the feature, not the rail.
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
FRAME = "#adb5bd"

# shot ("themes" or "search"), title, body, crop (l,t,r,b), highlight (l,t,r,b).
STEPS = [
    (
        "themes",
        "Make your own themes",
        "The themes SuperDigest finds are not the only ones. Tap New theme to make "
        "your own, then long-press any card to file it in. A passage can live in "
        "several themes at once.",
        (150, 270, 1870, 820),
        (238, 322, 520, 408),
    ),
    (
        "search",
        "Save a search as a theme",
        "Run a search, then Save this search as a theme. It stays live, pulling in "
        "new passages that match, and you can drop one or add it back later.",
        (150, 150, 1870, 470),
        (240, 300, 650, 362),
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


def draw_slide(shot, index, title, body, crop, highlight):
    image = Image.new("RGB", CANVAS, "white")
    draw = ImageDraw.Draw(image)
    title_font = ImageFont.truetype(str(FONT), 46)
    body_font = ImageFont.truetype(str(FONT), 30)

    # HelpOverlay renders the live "n / N" footer, so no counter is baked in here.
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
    scaled = region.resize(
        (round(region.width * scale), round(region.height * scale)), Image.LANCZOS
    )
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

    path = OUT / f"whatsnew-{index:02d}.png"
    image.save(path)
    return path


def main(themes_path, search_path):
    shots = {
        "themes": Image.open(themes_path).convert("RGB"),
        "search": Image.open(search_path).convert("RGB"),
    }
    for name, shot in shots.items():
        if shot.size != SHOT:
            raise SystemExit(
                f"expected a {SHOT[0]}x{SHOT[1]} {name} screenshot, got "
                f"{shot.size[0]}x{shot.size[1]}"
            )
    OUT.mkdir(parents=True, exist_ok=True)
    for i, (shot_name, title, body, crop, highlight) in enumerate(STEPS, start=1):
        path = draw_slide(shots[shot_name], i, title, body, crop, highlight)
        print(f"wrote {path}")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        raise SystemExit("usage: draw_whatsnew.py themes.png search.png")
    main(sys.argv[1], sys.argv[2])
