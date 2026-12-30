"""Rebuild the flock occlusion masks from the original WebP hero crops (Pillow)."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "public" / "img"

for variant, edge, waterfront in [
    ("1600", [(0.478,.636),(.490,.621),(.506,.597),(.54,.592),(.68,.603),(.83,.607),(1,.606)], .680),
    ("portrait", [(0.445,.642),(.465,.631),(.482,.624),(.5,.603),(.65,.606),(.82,.615),(1,.61)], .681),
]:
    source = Image.open(ROOT / f"header-{variant}.webp").convert("L")
    width, height = source.size
    luma = source.load()
    alpha = Image.new("L", source.size)
    pixels = alpha.load()
    for x in range(round(edge[0][0] * width), width):
        u = x / width
        limit = edge[-1][1]
        for (left, a), (right, b) in zip(edge, edge[1:]):
            if left <= u <= right:
                limit = a + (b - a) * (u - left) / (right - left)
                break
        for y in range(round(.505 * height), round(waterfront * height)):
            pixels[x, y] = 255 if y >= limit * height else round(255 * max(0, min(1, (105 - luma[x, y]) / 56)))
    # Keep just the horizontal strip that contains the shoreline. Its source
    # bounds are mirrored in flock.worker.ts so it aligns with object-cover.
    band = Image.new("RGBA", (width, round(waterfront * height) - round(.505 * height)))
    band.putalpha(alpha.crop((0, round(.505 * height), width, round(waterfront * height))))
    band.save(ROOT / f"canopy-{variant}.png", optimize=True)
