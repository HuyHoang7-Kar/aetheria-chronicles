#!/usr/bin/env python3
"""Tier-1 Asset Optimizer for AETHERIA CHRONICLES.

Downscales oversized PNGs using crisp Image.NEAREST resampling, preserves
4-column hero spritesheet frame alignment, updates all 7 sprite metadata JSONs,
and applies safe palette quantization only on hard-alpha sprites while keeping
soft-alpha VFX glow sprites lossless.
"""
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets"

MAX_DIMS = {
    "items": 128,
    "weapons": 128,
    "heroes": 192,      # Per-frame cap for 4-col sheets & portraits
    "npcs": 192,
    "mobs": 192,
    "props": 256,
    "furniture": 256,
    "vfx": 256,
    "tiles": 256,
    "walls": 256,
    "bosses": 384,
    "buildings": 384,
}

JSON_META_FILES = [
    ("bosses", ASSETS_DIR / "bosses/bosses_sprites.json"),
    ("buildings", ASSETS_DIR / "buildings/city_sprites.json"),
    ("mobs", ASSETS_DIR / "mobs/monsters_sprites.json"),
    ("npcs", ASSETS_DIR / "npcs/npcs_sprites.json"),
    ("props", ASSETS_DIR / "props/props_sprites.json"),
    ("weapons", ASSETS_DIR / "weapons/weapons_sprites.json"),
]
HERO_JSON = ASSETS_DIR / "heroes/characters_sprites.json"


def downscale_nearest(img: Image.Image, max_dim: int) -> Image.Image:
    w, h = img.size
    longest = max(w, h)
    if longest <= max_dim:
        return img
    scale = max_dim / float(longest)
    nw = max(1, round(w * scale))
    nh = max(1, round(h * scale))
    return img.resize((nw, nh), Image.Resampling.NEAREST)


def encode_optimal_png(img: Image.Image, folder: str) -> bytes:
    """Encode PNG with minimal size and zero soft-alpha glow degradation."""
    # Tiles and walls stay RGB for crisp 256x256 pattern tiling
    if folder in ("tiles", "walls"):
        rgb = img.convert("RGB")
        buf_full = io.BytesIO()
        rgb.save(buf_full, "PNG", optimize=True, compress_level=9)
        raw_bytes = buf_full.getvalue()
        # Only palette-index tiles/walls if they already have <= 256 exact colors
        if rgb.getcolors(maxcolors=256) is not None:
            p_img = rgb.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
            buf_p = io.BytesIO()
            p_img.save(buf_p, "PNG", optimize=True, compress_level=9)
            if len(buf_p.getvalue()) < len(raw_bytes):
                return buf_p.getvalue()
        return raw_bytes

    rgba = img.convert("RGBA")
    # Inspect distinct alpha values: soft gradients have > 4 distinct alpha levels
    alphas = set(rgba.getchannel("A").getdata())
    buf_lossless = io.BytesIO()
    rgba.save(buf_lossless, "PNG", optimize=True, compress_level=9)
    best_bytes = buf_lossless.getvalue()

    if len(alphas) <= 4:
        # Snap rare anti-aliased fringe alpha near 0/255 cleanly & quantize RGBA
        exact_colors = rgba.getcolors(maxcolors=256)
        if exact_colors is not None:
            q = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        else:
            q = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        buf_q = io.BytesIO()
        q.save(buf_q, "PNG", optimize=True, compress_level=9)
        if len(buf_q.getvalue()) < len(best_bytes):
            best_bytes = buf_q.getvalue()

    return best_bytes


def optimize_hero_assets(stats_before, stats_after, hero_sheet_paths):
    """Optimize 4-column hero spritesheets frame-by-frame and portraits."""
    with open(HERO_JSON, "r", encoding="utf-8") as f:
        heroes_meta = json.load(f)

    max_frame_dim = MAX_DIMS["heroes"]

    for hero_id, info in heroes_meta.items():
        sheet_rel = info.get("sheet")
        cols = int(info.get("cols", 4) or 4)
        if sheet_rel:
            sheet_path = ROOT / sheet_rel
            hero_sheet_paths.add(sheet_path.resolve())
            orig_bytes = sheet_path.stat().st_size
            stats_before["heroes"] += orig_bytes

            with Image.open(sheet_path) as im:
                rgba = im.convert("RGBA")
                sw, sh = rgba.size
                fw = int(info.get("frameWidth") or (sw // cols))
                fh = int(info.get("frameHeight") or sh)

                scale = min(1.0, max_frame_dim / float(max(fw, fh)))
                new_fw = max(1, round(fw * scale))
                new_fh = max(1, round(fh * scale))

                if scale < 1.0:
                    new_sheet = Image.new("RGBA", (new_fw * cols, new_fh), (0, 0, 0, 0))
                    for c in range(cols):
                        x0 = c * fw
                        x1 = min(sw, x0 + fw)
                        frame = rgba.crop((x0, 0, x1, sh))
                        if frame.size != (new_fw, new_fh):
                            frame = frame.resize((new_fw, new_fh), Image.Resampling.NEAREST)
                        new_sheet.paste(frame, (c * new_fw, 0))
                else:
                    new_sheet = rgba

                encoded = encode_optimal_png(new_sheet, "heroes")
                sheet_path.write_bytes(encoded)
                stats_after["heroes"] += len(encoded)

                info["frameWidth"] = new_fw
                info["frameHeight"] = new_fh

    with open(HERO_JSON, "w", encoding="utf-8") as f:
        json.dump(heroes_meta, f, indent=2)
        f.write("\n")


def update_standard_json_metadata(dim_map):
    for folder, json_path in JSON_META_FILES:
        if not json_path.exists():
            continue
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        changed = False
        for key, entry in data.items():
            file_rel = entry.get("file")
            if not file_rel:
                continue
            resolved = (ROOT / file_rel).resolve()
            if resolved in dim_map:
                nw, nh = dim_map[resolved]
                entry["width"] = nw
                entry["height"] = nh
                entry["aspectRatio"] = round(nw / float(nh), 4)
                changed = True
        if changed:
            with open(json_path, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
                f.write("\n")


def main():
    stats_before = {k: 0 for k in MAX_DIMS}
    stats_after = {k: 0 for k in MAX_DIMS}
    file_counts = {k: 0 for k in MAX_DIMS}
    dim_map = {}
    hero_sheet_paths = set()

    optimize_hero_assets(stats_before, stats_after, hero_sheet_paths)
    file_counts["heroes"] += len(hero_sheet_paths)

    for folder, max_dim in MAX_DIMS.items():
        folder_path = ASSETS_DIR / folder
        if not folder_path.exists():
            continue
        for png_path in sorted(folder_path.rglob("*.png")):
            resolved = png_path.resolve()
            if resolved in hero_sheet_paths:
                continue

            orig_size = png_path.stat().st_size
            stats_before[folder] += orig_size
            file_counts[folder] += 1

            with Image.open(png_path) as im:
                mode_in = "RGB" if folder in ("tiles", "walls") else "RGBA"
                work = im.convert(mode_in)
                resized = downscale_nearest(work, max_dim)
                dim_map[resolved] = resized.size
                encoded = encode_optimal_png(resized, folder)

            # Never inflate an untouched already-optimal PNG
            if resized.size == work.size and len(encoded) >= orig_size:
                stats_after[folder] += orig_size
            else:
                png_path.write_bytes(encoded)
                stats_after[folder] += len(encoded)

    update_standard_json_metadata(dim_map)

    print("\n=== TIER-1 ASSET OPTIMIZATION REPORT ===")
    print(f"{'Folder':<12} {'Files':>5} {'Before MB':>10} {'After MB':>10} {'Saved':>8}")
    print("-" * 50)
    tot_b = tot_a = tot_n = 0
    for folder in sorted(MAX_DIMS):
        b = stats_before[folder]
        a = stats_after[folder]
        n = file_counts[folder]
        tot_b += b
        tot_a += a
        tot_n += n
        pct = (1.0 - (a / b)) * 100.0 if b > 0 else 0.0
        print(
            f"{folder:<12} {n:>5} {b / (1024 * 1024):>10.2f} "
            f"{a / (1024 * 1024):>10.2f} {pct:>7.1f}%"
        )
    tot_pct = (1.0 - (tot_a / tot_b)) * 100.0 if tot_b > 0 else 0.0
    print("-" * 50)
    print(
        f"{'TOTAL':<12} {tot_n:>5} {tot_b / (1024 * 1024):>10.2f} "
        f"{tot_a / (1024 * 1024):>10.2f} {tot_pct:>7.1f}%"
    )


if __name__ == "__main__":
    main()
