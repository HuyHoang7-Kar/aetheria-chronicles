#!/usr/bin/env python3
"""Process Chapter 2 Swamp tile & wall textures with crisp Image.NEAREST and clone-patch."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
UPLOADS = Path(
    "/home/phunghuyhoang_20233414/.gemini/antigravity/brain/"
    "d4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded"
)

TILE_SRC = UPLOADS / "media_1796608518816_02a5c181.jpg"
WALL_SRC = UPLOADS / "media_1796608518842_df05500f.jpg"
TILE_OUT = ROOT / "assets/tiles/tile_ch2_swamp.png"
WALL_OUT = ROOT / "assets/walls/wall_ch2.png"
VERIFY_OUT = Path("/tmp/ch2_verify.png")


def wrap_seam(img: Image.Image):
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    lr = sum(abs(px[0, y][c] - px[w - 1, y][c]) for y in range(h) for c in range(3)) / (h * 3)
    tb = sum(abs(px[x, 0][c] - px[x, h - 1][c]) for x in range(w) for c in range(3)) / (w * 3)
    return round(lr, 2), round(tb, 2)


def find_best_star_patch(src: Image.Image, box=(928, 928, 1012, 1012)):
    """Find best x/y shift in upper/left periodic regions matching the frame around the star."""
    x0, y0, x1, y1 = box
    px = src.load()
    # Ring pixels outside the star (top + left border strip of the box)
    ring_pts = []
    for x in range(x0 - 16, x1, 4):
        for y in range(y0 - 16, y0, 4):
            ring_pts.append((x, y))
    for x in range(x0 - 16, x0, 4):
        for y in range(y0, y1, 4):
            ring_pts.append((x, y))

    best_err = 1e18
    best_off = (0, 0)
    # Candidate shifts: periodic multiples (or every 4px horizontally/vertically where non-overlapping)
    candidates = []
    for sx in (-512, -256, 0):
        for sy in (-512, -256, 0):
            if sx == 0 and sy == 0:
                continue
            candidates.append((sx, sy))
    # Scan tight horizontal same-row shift (step 4px) so mortar lines & brick hue match cleanly
    for sx in range(-768, -76, 4):
        candidates.append((sx, 0))
    for sy in (-512, -256):
        candidates.append((0, sy))

    W, H = src.size
    for sx, sy in candidates:
        err = 0
        cnt = 0
        ok = True
        for rx, ry in ring_pts:
            tx, ty = rx + sx, ry + sy
            if tx < 0 or ty < 0 or tx >= W or ty >= H:
                ok = False
                break
            a, b = px[rx, ry], px[tx, ty]
            err += abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])
            cnt += 3
        if ok and cnt > 0:
            avg = err / cnt
            if avg < best_err:
                best_err = avg
                best_off = (sx, sy)
    return best_off, round(best_err, 2)


def process_ch2():
    tile_src = Image.open(TILE_SRC).convert("RGB")
    # 512x512 top-left 1-period crop matches wall_ch2 mushroom scale & tile_ch1_meadow texel density
    tile_512 = tile_src.crop((0, 0, 512, 512)).resize((256, 256), Image.Resampling.NEAREST)
    print("[tile_ch2] 512->256 wrap_seam:", wrap_seam(tile_512))

    # Wall: find tightest same-brick-row clone-patch for star at [938:1006, 938:1006]
    wall_src = Image.open(WALL_SRC).convert("RGB")
    bx0, by0, bx1, by1 = 938, 938, 1006, 1006
    w_off, w_err = find_best_star_patch(wall_src, (bx0, by0, bx1, by1))
    print(f"[wall_ch2] best clone offset={w_off} ring_err={w_err}")
    wall_clean = wall_src.copy()
    patch_w = wall_clean.crop((bx0 + w_off[0], by0 + w_off[1], bx1 + w_off[0], by1 + w_off[1]))
    wall_clean.paste(patch_w, (bx0, by0))
    wall_256 = wall_clean.resize((256, 256), Image.Resampling.NEAREST)
    print("[wall_ch2] wrap_seam:", wrap_seam(wall_256))

    tile_512.save(TILE_OUT, "PNG", optimize=True)
    wall_256.save(WALL_OUT, "PNG", optimize=True)

    # Render verification sheet
    ch1_tile = Image.open(ROOT / "assets/tiles/tile_ch1_meadow.png").convert("RGB")

    sheet = Image.new("RGB", (1160, 740), (24, 30, 34))
    draw = ImageDraw.Draw(sheet)

    c2x2 = Image.new("RGB", (512, 512))
    for gy in (0, 256):
        for gx in (0, 256):
            c2x2.paste(tile_512, (gx, gy))
    sheet.paste(c2x2.resize((360, 360), Image.Resampling.NEAREST), (20, 40))
    draw.text((20, 18), "tile_ch2 FINAL (512->256, texel-matched) 2x2", fill=(255, 255, 255))

    r2x2 = Image.new("RGB", (512, 512))
    for gy in (0, 256):
        for gx in (0, 256):
            r2x2.paste(ch1_tile, (gx, gy))
    sheet.paste(r2x2.resize((360, 360), Image.Resampling.NEAREST), (400, 40))
    draw.text((400, 18), "Ch.1 Meadow Reference 2x2", fill=(200, 255, 200))

    # Bottom-left: wall_ch2 3x1 + split line at 79/256
    w3x = Image.new("RGB", (768, 256))
    for i in range(3):
        w3x.paste(wall_256, (i * 256, 0))
    w_prev = w3x.resize((540, 180), Image.Resampling.NEAREST)
    sheet.paste(w_prev, (20, 440))
    split_y = 440 + round(180 * (79 / 256))
    draw.line([(20, split_y), (560, split_y)], fill=(255, 90, 90), width=2)
    draw.text((20, 418), "wall_ch2 3x horizontal + coping split line (79/256)", fill=(255, 255, 255))

    # Bottom-right: zoom of patched bottom-right star area on wall_ch2
    patch_zoom_w = wall_clean.crop((840, 840, 1024, 1024)).resize((220, 220), Image.Resampling.NEAREST)
    sheet.paste(patch_zoom_w, (620, 440))
    draw.text((620, 418), f"Patched star zone: wall_ch2 offset={w_off} err={w_err}", fill=(255, 255, 255))

    sheet.save(VERIFY_OUT, "PNG")
    print(f"[verify] saved {VERIFY_OUT}")


if __name__ == "__main__":
    process_ch2()
