"""Shrink the family photos to chunky thumbnails for the pixel stage.

  python tools/build_photos.py

Reads samples/private/*.jpg (never uploaded), writes img/photo1..5.png at 48x48 or smaller with no metadata.
The app dithers them down to four colours on top of this, so nobody is recognisable.
"""
import os, glob
from PIL import Image, ImageOps, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRIV = os.path.join(ROOT, "samples", "private")
# file prefix, crop centre (x, y as fractions), crop size (fraction of the short side), output pixels
PICKS = [("fa15d8c8", 0.50, 0.52, 0.95, 48),   # turtle on the dock
         ("c9b7d117", 0.50, 0.50, 1.00, 48),   # the big truck
         ("37ec2683", 0.50, 0.48, 1.00, 48),   # airport kiosk
         ("7d5d01dc", 0.42, 0.52, 1.00, 48),   # team with the trophy
         ("a0b00ddb", 0.50, 0.45, 1.00, 28)]   # selfie: faces fill the frame, so go extra coarse
for n, (prefix, cx, cy, frac, px) in enumerate(PICKS, 1):
    hits = glob.glob(os.path.join(PRIV, prefix + "*.jpg"))
    if not hits: print("missing", prefix); continue
    im = ImageOps.exif_transpose(Image.open(hits[0])).convert("RGB")
    side = int(min(im.size) * frac); x0 = int(im.width * cx - side / 2); y0 = int(im.height * cy - side / 2)
    x0 = max(0, min(im.width - side, x0)); y0 = max(0, min(im.height - side, y0))
    im = im.crop((x0, y0, x0 + side, y0 + side)).resize((px, px), Image.BOX)
    im = ImageEnhance.Contrast(ImageOps.autocontrast(im, cutoff=2)).enhance(1.25).quantize(16, dither=Image.Dither.NONE).convert("RGB")
    out = Image.new("RGB", im.size); out.putdata(list(im.getdata()))      # fresh image: no EXIF or other metadata carried over
    out.save(os.path.join(ROOT, "img", f"photo{n}.png"), optimize=True)
    print(f"photo{n}.png {px}x{px} from {prefix}")
