"""Checks icons/icons.txt and icons/map.json, then writes icons/atlas.json (loaded by js/stage.js with ?skin=icons)
and icons/contact.png (every icon, large and named, for a human to review).
Run: .venv/Scripts/python.exe tools/build_iconset.py"""
import json
import re
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ICONS, N, ART = ROOT / "icons", 16, 14
DAD = {"K": (29, 42, 91), "R": (210, 35, 31), "Y": (247, 196, 72), "C": (255, 246, 207)}  # same inks as RAMP in stage.js
TRAP = {"K": (10, 18, 15), "R": (43, 82, 68), "Y": (240, 180, 41), "C": (241, 239, 226)}
errors = []


def outlined(name, rows):
    """Centre the drawing on the bottom of a 16x16 cell and ink every clear pixel that touches a coloured one."""
    w = max(map(len, rows))
    if w > ART or len(rows) > ART or set("".join(rows)) - set(".KRYC") or len(set(map(len, rows))) > 1:
        errors.append(f"icon {name}: needs equal rows, at most {ART}x{ART}, using only . K R Y C")
        return "." * N * N
    x0, y0 = (N - w) // 2, N - 1 - len(rows)
    g = [["."] * N for _ in range(N)]
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            g[y0 + y][x0 + x] = c
    near = lambda x, y: any(0 <= x + i < N and 0 <= y + j < N and g[y + j][x + i] in "RYC" for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    return "".join("K" if g[y][x] == "." and near(x, y) else g[y][x] for y in range(N) for x in range(N))


def read_icons():
    found, name = {}, None
    for line in (ICONS / "icons.txt").read_text(encoding="utf8").splitlines():
        if line.startswith("== "):
            name = line[3:].strip()
            if name in found:
                errors.append(f"icon {name}: drawn twice")
            found[name] = []
        elif line.strip() and not line.startswith("#"):
            found[name].append(line.strip())
    return {k: outlined(k, v) for k, v in found.items()}


def plain(word):  # same rule as plain() in stage.js
    return re.sub(r"[^a-z0-9]", "", word.lower())


def check_icon(where, cue, icons, used):
    for need in [cue["icon"]] + ([f'mod-{cue["mod"]}'] if "mod" in cue else []):
        if need not in icons:
            errors.append(f"map {where}: no icon called {need}")
    used[cue["icon"], cue.get("mod")] = 1


def check_map(lines, icons, files, used):
    for i in range(1, 25):
        if f"r{i}" not in lines:
            errors.append(f"map: r{i} has no icons")
    for id, cues in lines.items():
        said = [w[0] for w in files.get(id, {}).get("words") or []]
        text, words = " ".join(said), [plain(w) for w in said]
        if not words:
            errors.append(f"map {id}: no word list in the manifest")
        if not 1 <= len(cues) <= 3:
            errors.append(f"map {id}: {len(cues)} cues, wants 1 to 3")
        for c in cues:
            if "on" in c:
                word, _, nth = c["on"].partition("#")
                hits = words.count(plain(word))
                if hits < int(nth or 1) or (hits > 1 and not nth):
                    errors.append(f'map {id}: "{c["on"]}" is in "{text}" {hits} times')
            elif "at" not in c:
                errors.append(f"map {id}: a cue needs `on` or `at`")
            check_icon(id, c, icons, used)


def check_rest(rest, icons, files, used):
    """clips are cues at fixed 16ths; rail, pads and tracks name one icon each; moods is a list, calm to eruption."""
    for id, cues in rest["clips"].items():
        if id not in files:
            errors.append(f"clips: {id} is not in the manifest")
        if not 1 <= len(cues) <= 3 or any(not isinstance(c.get("at"), (int, float)) or c["at"] < 0 for c in cues):
            errors.append(f"clips {id}: wants 1 to 3 cues, each with an `at` of 0 or more")
        for c in cues:
            check_icon(f"clips {id}", c, icons, used)
    for part in ("rail", "pads", "tracks"):
        for id, name in rest[part].items():
            if part != "rail" and id not in files and id != "fx_airhorn":  # the air horn is synthesised in the browser
                errors.append(f"{part}: {id} is not in the manifest")
            check_icon(f"{part} {id}", {"icon": name}, icons, used)
    if len(rest["moods"]) != 5:
        errors.append("moods: wants 5 icons")
    for name in rest["moods"]:
        check_icon("moods", {"icon": name}, icons, used)


def paint(im, cells, x, y, s, inks):
    d = ImageDraw.Draw(im)
    for i, c in enumerate(cells):
        if c in inks:
            X, Y = x + i % N * s, y + i // N * s
            d.rectangle((X, Y, X + s - 1, Y + s - 1), fill=inks[c])


def contact(icons):
    cols, w, h = 8, 160, 168
    im = Image.new("RGB", (cols * w, -(-len(icons) // cols) * h), (120, 126, 150))
    d, font = ImageDraw.Draw(im), ImageFont.load_default(14)
    for n, (name, cells) in enumerate(icons.items()):
        x, y = n % cols * w, n // cols * h
        paint(im, cells, x + 6, y + 8, 7, DAD)
        d.rectangle((x + 122, y + 84, x + 155, y + 119), fill=(43, 82, 68))
        paint(im, cells, x + 123, y + 86, 2, TRAP)  # small, in the trap inks
        d.text((x + 8, y + 130), name, fill="white", font=font)
    im.save(ICONS / "contact.png", optimize=True)


icons = read_icons()
cue_map = json.loads((ICONS / "map.json").read_text(encoding="utf8"))
lines, rest = cue_map["lines"], {k: cue_map[k] for k in ("clips", "rail", "pads", "tracks", "moods")}
files = json.loads((ROOT / "audio/manifest.json").read_text(encoding="utf8"))["files"]
used = {}
check_map(lines, icons, files, used)
check_rest(rest, icons, files, used)
if errors:
    sys.exit("\n".join(errors))
for name, mod in list(used):  # overlays are baked in, so the page only ever copies one cell
    if mod:
        for f in ("", "/2"):
            if name + f in icons:
                icons[f"{name}+{mod}{f}"] = "".join(b if b != "." else a for a, b in zip(icons[name + f], icons[f"mod-{mod}"]))
contact(icons)
spare = [n for n in icons if not re.search(r"[+/]|^mod-", n) and n not in {u[0] for u in used}]
out = {"lines": lines, "icons": {k: v for k, v in icons.items() if not k.startswith("mod-")}, **rest}
(ICONS / "atlas.json").write_text(json.dumps(out, separators=(",", ":")), encoding="utf8")
drawn = [n for n in icons if not re.search(r"[+/]|^mod-", n)]
print(f"{len(drawn)} icons, {len(lines)} lines, atlas {(ICONS / 'atlas.json').stat().st_size // 1024} KB", f"unused: {spare}" if spare else "")
