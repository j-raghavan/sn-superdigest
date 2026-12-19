#!/usr/bin/env python3
"""Draws the SuperDigest overview: a screenshot of the browse screen with every
control labelled by a hand-drawn arrow, in Virgil (Excalidraw's font) and the
same blue as the sn-canvas hints. Shown in the in-app tour (src/ui/HelpOverlay)
and saved for the docs.

Take the screenshot on the device with SuperDigest open on the All tab:

    adb exec-out screencap -p > shot.png
    python3 scripts/draw_overview.py shot.png [--debug]

--debug marks every arrow target, to check them against the screenshot.
Requires Pillow.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "scripts" / "fonts" / "Virgil-Regular.ttf"
OUT_APP = ROOT / "assets" / "help" / "overview-1.png"
OUT_DOCS = ROOT / "docs" / "images" / "overview.png"

# The screenshot these coordinates were measured against. Anything else is refused
# rather than silently mislabelled, since every arrow points at a fixed pixel.
SHOT = (1920, 2560)

SCALE = 0.60
MARGIN_LEFT = 440
MARGIN_RIGHT = 560
MARGIN_TOP = 250
MARGIN_BOTTOM = 70

INK = "#1971c2"
TITLE_INK = "#1e1e1e"
SUBTLE = "#868e96"
FRAME = "#adb5bd"
STROKE = 3


def place(x, y):
    """A point on the screenshot, in the finished image."""
    return (MARGIN_LEFT + x * SCALE, MARGIN_TOP + y * SCALE)


def curve(draw, start, end, bend):
    (x0, y0), (x2, y2) = start, end
    mx, my = (x0 + x2) / 2, (y0 + y2) / 2
    dx, dy = x2 - x0, y2 - y0
    cx, cy = mx - dy * bend, my + dx * bend
    points = [
        (
            (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2,
            (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y2,
        )
        for t in (i / 40 for i in range(41))
    ]
    draw.line(points, fill=INK, width=STROKE, joint="curve")
    return points[-2], points[-1]


def arrowhead(draw, before, tip, size=16):
    angle = math.atan2(tip[1] - before[1], tip[0] - before[0])
    for spread in (2.6, -2.6):
        draw.line(
            [tip, (tip[0] + size * math.cos(angle + spread), tip[1] + size * math.sin(angle + spread))],
            fill=INK,
            width=STROKE,
        )


def label(draw, font, text, at, target, align="left", bend=0.12, gap=16):
    """Writes [text] with its [align] edge at [at], and curves an arrow to [target]."""
    lines = text.split("\n")
    widths = [font.getbbox(line)[2] - font.getbbox(line)[0] for line in lines]
    line_h = max(font.getbbox(line)[3] - font.getbbox(line)[1] for line in lines) + 14
    x, y = at
    for i, line in enumerate(lines):
        draw.text((x if align == "left" else x - widths[i], y + i * line_h), line, font=font, fill=INK)
    left = x if align == "left" else x - max(widths)
    right = left + max(widths)
    mid_y = y + line_h * len(lines) / 2
    if target[1] > y + line_h * len(lines) + 40:
        start = ((left + right) / 2, y + line_h * len(lines) + 6)
    elif target[1] < y - 40:
        start = ((left + right) / 2, y - 6)
    else:
        start = (right + gap, mid_y) if target[0] > right else (left - gap, mid_y)
    arrowhead(draw, *curve(draw, start, target, bend))


# Where each control sits in the screenshot, measured once on the All tab.
HEADER_Y = 63
COUNTS_X = 1440
MORE_X = 1717
CLOSE_X = 1845
RAIL_X = 52
RAIL_ALL_Y = 336
RAIL_THEME_Y = 719
RAIL_MAP_Y = 2262
SEARCH = (1700, 244)
COLUMNS = (1612, 383)
CARD = (1430, 820)
SOURCE = (1150, 1224)
READMORE = (1786, 1224)

# A label in a margin, its text anchor, the control it points at, and how it is aligned.
LEFT_LABELS = [
    ("All your passages", (400, 410), place(RAIL_X, RAIL_ALL_Y), "right"),
    ("Themes: your passages\ngrouped. Rename, pin\nor merge a theme.", (400, 640), place(RAIL_X, RAIL_THEME_Y), "right"),
    ("Knowledge map:\ntree, graph, timeline", (400, 1560), place(RAIL_X, RAIL_MAP_Y), "right"),
]
TOP_LABELS = [
    ("How many passages\nand themes", (1150, 50), place(COUNTS_X, HEADER_Y), "left"),
    ("More: import, help,\nrediscover, flashcards,\nexport", (1490, 60), place(MORE_X, HEADER_Y), "left"),
    ("Close the plugin", (MARGIN_LEFT + int(SHOT[0] * SCALE) + MARGIN_RIGHT - 20, 170), place(CLOSE_X, HEADER_Y), "right"),
]
RIGHT_LABELS = [
    ("Search the text, your\nnotes and the sources", (1600, 300), SEARCH, "left"),
    ("One or two columns", (1600, 470), COLUMNS, "left"),
    ("Tap a card to read\nthe whole passage", (1600, 660), CARD, "left"),
    ("Open the passage", (1600, 980), READMORE, "left"),
    ("Where it came from", (1600, 1120), SOURCE, "left"),
]


def main(shot_path, debug=False):
    shot = Image.open(shot_path).convert("RGB")
    if shot.size != SHOT:
        raise SystemExit(f"expected a {SHOT[0]}x{SHOT[1]} screenshot, got {shot.size[0]}x{shot.size[1]}")

    scaled = shot.resize((int(shot.width * SCALE), int(shot.height * SCALE)), Image.LANCZOS)
    canvas = (MARGIN_LEFT + scaled.width + MARGIN_RIGHT, MARGIN_TOP + scaled.height + MARGIN_BOTTOM)
    image = Image.new("RGB", canvas, "white")
    draw = ImageDraw.Draw(image)
    image.paste(scaled, (MARGIN_LEFT, MARGIN_TOP))
    draw.rectangle(
        [MARGIN_LEFT, MARGIN_TOP, MARGIN_LEFT + scaled.width, MARGIN_TOP + scaled.height],
        outline=FRAME,
        width=2,
    )

    title_font = ImageFont.truetype(str(FONT), 52)
    subtitle_font = ImageFont.truetype(str(FONT), 28)
    font = ImageFont.truetype(str(FONT), 30)

    draw.text((60, 60), "SuperDigest: what each control does", font=title_font, fill=TITLE_INK)
    draw.text(
        (60, 140),
        "Find the threads between your Digest highlights, all on your device.",
        font=subtitle_font,
        fill=SUBTLE,
    )

    for text, at, target, align in LEFT_LABELS:
        label(draw, font, text, at, target, align=align, bend=0.10)
    for text, at, target, align in TOP_LABELS:
        label(draw, font, text, at, target, align=align, bend=0.08)
    for text, at, target, align in RIGHT_LABELS:
        label(draw, font, text, at, target, align=align, bend=-0.08)

    if debug:
        for _, _, target, _ in LEFT_LABELS + TOP_LABELS + RIGHT_LABELS:
            draw.ellipse([target[0] - 6, target[1] - 6, target[0] + 6, target[1] + 6], outline="red", width=3)

    OUT_APP.parent.mkdir(parents=True, exist_ok=True)
    OUT_DOCS.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT_APP)
    image.save(OUT_DOCS)
    print(f"wrote {OUT_APP} and {OUT_DOCS} ({image.width}x{image.height})")


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        raise SystemExit("usage: draw_overview.py shot.png [--debug]")
    main(args[0], debug="--debug" in sys.argv)
