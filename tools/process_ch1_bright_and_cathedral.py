#!/usr/bin/env python3
"""Process bright Ch.1 meadow tile & wall textures + tight-crop cathedral base.

Uses pure Pillow + Image.NEAREST to keep crisp pixel-art edges and exact repeat seams.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
UPLOADS = Path(
    "/home/phunghuyhoang_20233414/.gemini/antigravity/brain/"
    "d4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded"
)

TILE_SRC = UPLOADS / "media_1796608230157_696f6aa1.jpg"
WALL_SRC = UPLOADS / "media_1796608230171_5f813e57.jpg"
TILE_OUT = ROOT / "assets/tiles/tile_ch1_meadow.png"
WALL_OUT = ROOT / "assets/walls/wall_ch1.png"
CATHEDRAL_PATH = ROOT / "assets/buildings/cathedral_facade.png"
CITY_JSON = ROOT / "assets/buildings/city_sprites.json"
VERIFY_OUT = Path("/tmp/ch1_and_cathedral_verify.png")


def wrap_seam_metrics(img: Image.Image):
    """Return average L1 RGB wrap seam across left-right and top-bottom borders."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    lr = sum(
        abs(px[0, y][c] - px[w - 1, y][c]) for y in range(h) for c in range(3)
    ) / (h * 3)
    tb = sum(
        abs(px[x, 0][c] - px[x, h - 1][c]) for x in range(w) for c in range(3)
    ) / (w * 3)
    return round(lr, 2), round(tb, 2)


def process_ch1_tile():
    src = Image.open(TILE_SRC).convert("RGB")
    # Also clean bottom-right watermark on full source for verification comparison
    full_clean = src.copy()
    patch = full_clean.crop((936 - 256, 936, 1002 - 256, 1002))
    full_clean.paste(patch, (936, 936))

    # 512x512 top-left 2x2 period crop gives ideal wildflower pixel scale & low seam
    crop_tile = src.crop((0, 0, 512, 512)).resize((256, 256), Image.Resampling.NEAREST)
    crop_tile.save(TILE_OUT, "PNG", optimize=True)
    lr, tb = wrap_seam_metrics(crop_tile)
    print(f"[tile_ch1_meadow] saved {TILE_OUT} size={crop_tile.size} wrap_seam LR={lr} TB={tb}")
    return crop_tile


def process_ch1_wall():
    src = Image.open(WALL_SRC).convert("RGB")
    # Horizontal brick repeat period is 512px -> clone-patch star at [935:1001, 935:1001] from x-512
    patch = src.crop((935 - 512, 935, 1001 - 512, 1001))
    src.paste(patch, (935, 935))
    wall_256 = src.resize((256, 256), Image.Resampling.NEAREST)
    wall_256.save(WALL_OUT, "PNG", optimize=True)
    lr, tb = wrap_seam_metrics(wall_256)
    print(f"[wall_ch1] saved {WALL_OUT} size={wall_256.size} wrap_seam LR={lr} TB={tb}")
    return wall_256


def crop_cathedral_tight():
    img = Image.open(CATHEDRAL_PATH).convert("RGBA")
    w, h = img.size
    alpha = img.getchannel("A")
    # Clean ultra-faint near-zero alpha dust while keeping real pixels
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a <= 8:
                px[x, y] = (0, 0, 0, 0)
    bbox = img.getchannel("A").getbbox()
    if not bbox:
        raise RuntimeError("cathedral_facade.png has empty alpha bbox")
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    cropped.save(CATHEDRAL_PATH, "PNG", optimize=True)

    with open(CITY_JSON, "r", encoding="utf-8") as f:
        meta = json.load(f)
    if "cathedral_facade" in meta:
        meta["cathedral_facade"]["width"] = cw
        meta["cathedral_facade"]["height"] = ch
        meta["cathedral_facade"]["aspectRatio"] = round(cw / ch, 4)
        with open(CITY_JSON, "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)
            f.write("\n")
    print(f"[cathedral_facade] {w}x{h} -> bbox={bbox} -> cropped={cw}x{ch}")
    return cropped


def render_verification_sheet(tile_img, wall_img, cath_img):
    sheet = Image.new("RGBA", (1100, 620), (34, 42, 48, 255))
    draw = ImageDraw.Draw(sheet)

    # 2x2 tiled meadow (512x512 scaled down to 360x360 crisp NEAREST preview)
    meadow_2x2 = Image.new("RGB", (512, 512))
    for gy in (0, 256):
        for gx in (0, 256):
            meadow_2x2.paste(tile_img, (gx, gy))
    sheet.paste(meadow_2x2.resize((360, 360), Image.Resampling.NEAREST), (20, 40))
    draw.text((20, 18), "tile_ch1_meadow 2x2 seam check", fill=(255, 255, 255, 255))

    # 3x1 tiled wall with split line at 79/256 (~30.86%)
    wall_3x = Image.new("RGB", (768, 256))
    for idx in range(3):
        wall_3x.paste(wall_img, (idx * 256, 0))
    wall_prev = wall_3x.resize((540, 180), Image.Resampling.NEAREST)
    sheet.paste(wall_prev, (20, 420))
    split_y = 420 + round(180 * (79 / 256))
    draw.line([(20, split_y), (560, split_y)], fill=(255, 80, 80, 255), width=2)
    draw.text((20, 402), "wall_ch1 3x horizontal + coping split line (79/256)", fill=(255, 255, 255, 255))

    # Cathedral cropped base anchored onto simulated courtyard stone ground
    courtyard_y = 580
    draw.rectangle([(600, courtyard_y - 120), (1080, courtyard_y + 30)], fill=(195, 198, 206, 255))
    cw, ch = cath_img.size
    cath_x = 600 + (480 - cw) // 2
    cath_y = courtyard_y - ch
    sheet.alpha_composite(cath_img, (cath_x, cath_y))
    draw.line([(600, courtyard_y), (1080, courtyard_y)], fill=(80, 220, 120, 255), width=1)
    draw.text((600, 18), f"cathedral_facade cropped {cw}x{ch} flush on baseY", fill=(255, 255, 255, 255))

    sheet.save(VERIFY_OUT, "PNG")
    print(f"[verify] saved {VERIFY_OUT}")


if __name__ == "__main__":
    t = process_ch1_tile()
    w = process_ch1_wall()
    c = crop_cathedral_tight()
    render_verification_sheet(t, w, c)
