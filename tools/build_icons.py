"""Builds the home-screen icons and share card: a boombox with a pencil for a handle, on a legal pad.
Run: python -I C:/Users/0/dds/tools/build_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "img"
NAVY, RED, YELLOW, CREAM = "#1d2a5b", "#d2231f", "#f7dc6a", "#fff6cf"
INK = {"K": NAVY, "R": RED, "Y": YELLOW, "C": CREAM}

ART = """
..KKKKKKKKKKK.....
..KRRCYYYYYYCKK...
..KRRCYYYYYYCCCKK.
..KRRCYYYYYYCKK...
..KKKKKKKKKKK.....
...KK......KK.....
...KK......KK.....
.KKKKKKKKKKKKKKKK.
KRRRRRRRRRRRRRRRRK
KRRKKKRRRRRRKKKRRK
KRKKKKKRRRYKKKKKRK
KRKKCKKRRYYKKCKKRK
KRKKKKKRYYYKKKKKRK
KRRKKKRYYYYRKKKRRK
KRRRRRRRRRRRRRRRRK
.KKKKKKKKKKKKKKKK.
""".split()

FONT = {  # 5x7 capitals, only the letters the title needs
    "D": "####. #...# #...# #...# #...# #...# ####.",
    "O": ".###. #...# #...# #...# #...# #...# .###.",
    "Y": "#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..",
    "U": "#...# #...# #...# #...# #...# #...# .###.",
    "R": "####. #...# #...# ####. #.#.. #..#. #...#",
    "H": "#...# #...# #...# ##### #...# #...# #...#",
    "M": "#...# ##.## #.#.# #.#.# #...# #...# #...#",
    "E": "##### #.... #.... ####. #.... #.... #####",
    "W": "#...# #...# #...# #.#.# #.#.# ##.## #...#",
    "K": "#...# #..#. #.#.. ##... #.#.. #..#. #...#",
    "T": "##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..",
    "S": ".#### #.... #.... .###. ....# ....# ####.",
    "N": "#...# ##..# #.#.# #.#.# #..## #...# #...#",
    "G": ".###. #...# #.... #.### #...# #...# .###.",
    ":": "..... ..#.. ..#.. ..... ..#.. ..#.. .....",
}


def cells(d, rows, x, y, s, inks):
    for j, row in enumerate(rows):
        for i, c in enumerate(row):
            if c in inks:
                d.rectangle((x + i * s, y + j * s, x + i * s + s - 1, y + j * s + s - 1), fill=inks[c])


def pad(w, h, s, top, margin, every=4):
    """Legal pad: cream rules every `every` cells from `top`, red margin line at x=`margin`."""
    im = Image.new("RGB", (w, h), YELLOW)
    d = ImageDraw.Draw(im)
    for y in range(top % (every * s) - every * s, h, every * s):
        d.rectangle((0, y, w, y + s - 1), fill=CREAM)
    d.rectangle((margin, 0, margin + s - 1, h), fill=RED)
    return im, d


def icon(size, s):
    # s is a whole number of pixels per art cell, so every cell stays square and crisp.
    x, y = (size - 18 * s) // 2, (size - 16 * s) // 2
    im, d = pad(size, size, s, y - 2 * s, x - 2 * s)
    cells(d, ART, x, y, s, INK)
    im.save(OUT / f"icon-{size}.png", optimize=True)


def card():
    im, d = pad(1200, 630, 12, 129, 36, 10)  # one rule between each line of the title
    cells(d, ART, 84, 155, 20, INK)
    for n, (line, ink) in enumerate((("DO YOUR", NAVY), ("HOMEWORK:", RED), ("THE SONG", NAVY))):
        for i, ch in enumerate(line):
            if ch != " ":
                cells(d, FONT[ch].split(), 504 + i * 72, 153 + n * 120, 12, {"#": ink})
    im.save(OUT / "og.png", optimize=True)


icon(180, 8)   # iOS: art fills 80% of the tile
icon(192, 7)   # these two leave more room for Android's circle mask
icon(512, 18)
card()
