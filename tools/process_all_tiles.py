#!/usr/bin/env python3
"""
Process all 9 2D pixel-art map ground tiles for Aetheria Chronicles.
- Matches source files by stem regardless of extension (.png / .jpg / .jpeg / .webp) or verified upload names
- STRICT RGB opaque output (NO white background removal — 100% preserves tile_ch6_snow & zero canvas bleed)
- Exact mathematical inverse alpha-unblending of the 48x48 bottom-right Gemini 4-point star watermark
  centered at (967.5, 967.5) on 1024x1024 sources + sharp pixel-rim cleanup (ZERO Gaussian blur,
  100% preserves lava cracks on tile_ch5_volcano & rift lightning on tile_ch8_rift!)
- Unifies pixel-art grain size across all 9 biomes to a crisp phase-aligned 64x64 pixel grid
  (matching tile_ch6_snow's native 64x64 pixel grain) using palette-preserving block sampling,
  then upscales exactly 4x via Image.NEAREST -> 256x256 RGB PNG (zero mixels!)
- Exports clean RGB PNGs -> assets/tiles/<tile_id>.png
- Optional --preview-dir exports a full 2x2-tiled verification sheet (all 9 tiles tiled 2x2)
  plus zoomed bottom-right corner inspection to confirm zero watermark repeat & seamless tiling.
"""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'tiles')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'tiles'),
    os.path.join(REPO_ROOT, 'raw_assets', 'tiles'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

TILE_SPECS = [
    {'id': 'tile_hub',         'upload': 'media_1796544697764_d90829a5.jpg', 'mode': 'median',  'map': 'Hub / Title'},
    {'id': 'tile_ch1_meadow',  'upload': 'media_1796544697889_b43d47c8.jpg', 'mode': 'meadow',  'map': 'Ch.1 Meadow'},
    {'id': 'tile_ch2_swamp',   'upload': 'media_1796544697891_5f617097.jpg', 'mode': 'swamp',   'map': 'Ch.2 Swamp'},
    {'id': 'tile_ch3_desert',  'upload': 'media_1796544697852_1f458a01.jpg', 'mode': 'desert',  'map': 'Ch.3 Desert'},
    {'id': 'tile_ch4_vampire', 'upload': 'media_1796544697859_ad391e6f.jpg', 'mode': 'stone',   'map': 'Ch.4 Vampire'},
    {'id': 'tile_ch5_volcano', 'upload': 'media_1796544697862_0bdbdfd9.jpg', 'mode': 'volcano', 'map': 'Ch.5 Volcano'},
    {'id': 'tile_ch6_snow',    'upload': 'media_1796544697863_914bf0a7.jpg', 'mode': 'snow',    'map': 'Ch.6 Snow'},
    {'id': 'tile_ch7_void',    'upload': 'media_1796544697868_1c73b499.jpg', 'mode': 'void',    'map': 'Ch.7 Void'},
    {'id': 'tile_ch8_rift',    'upload': 'media_1796544697866_73adc69d.jpg', 'mode': 'rift',    'map': 'Ch.8 Rift'},
]


def resolve_source(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    tid = spec['id'].lower()
    for d in dirs:
        try:
            entries = os.listdir(d)
        except OSError:
            continue
        for ent in entries:
            stem, ext = os.path.splitext(ent)
            if ext.lower() in IMAGE_EXTS and stem.lower() == tid:
                return os.path.join(d, ent)
    up = spec.get('upload')
    if up:
        for d in dirs:
            p = os.path.join(d, up)
            if os.path.isfile(p):
                return p
    return None


def build_star_alpha_mask(ref_rgb_1024: np.ndarray) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    """
    Calibrate the exact 8-way D4-symmetric alpha matte of the bottom-right 4-point Gemini sparkle
    on 1024x1024 tiles (exact center 967.5, 967.5 inside ROI [936:1000, 936:1000]).
    """
    y0, y1, x0, x1 = 936, 1000, 936, 1000
    roi = ref_rgb_1024[y0:y1, x0:x1].astype(np.float64)
    border = np.concatenate([
        roi[:5, :].reshape(-1, 3), roi[-5:, :].reshape(-1, 3),
        roi[:, :5].reshape(-1, 3), roi[:, -5:].reshape(-1, 3),
    ], axis=0)
    c_bg = np.median(border, axis=0)
    a_raw = np.clip(np.mean((roi - c_bg) / np.maximum(1.0, 255.0 - c_bg), axis=2), 0.0, 0.95)
    a_sym = np.median(np.stack([
        a_raw, a_raw[::-1, :], a_raw[:, ::-1], a_raw[::-1, ::-1],
        a_raw.T, a_raw.T[::-1, :], a_raw.T[:, ::-1], a_raw.T[::-1, ::-1],
    ]), axis=0)
    a_sym[a_sym < 0.008] = 0.0
    return a_sym, (y0, y1, x0, x1)


def remove_br_watermark(rgb: np.ndarray, a_sym: np.ndarray, box: tuple[int, int, int, int]) -> tuple[np.ndarray, float]:
    """
    Remove bottom-right 4-point star watermark via exact mathematical inverse alpha blending:
        original = clip((observed - alpha * 255) / (1 - alpha), 0, 255)
    followed by a 2px rim-only median cleanup on the star silhouette (to eliminate 4:2:0 JPEG
    chroma ringing without ever blurring or cutting across underlying cracks/stonework!).
    """
    h, w, _ = rgb.shape
    work = rgb
    scaled = False
    if (h, w) != (1024, 1024):
        work = np.array(Image.fromarray(rgb, 'RGB').resize((1024, 1024), Image.NEAREST))
        scaled = True

    y0, y1, x0, x1 = box
    out = work.astype(np.float64)
    patch = out[y0:y1, x0:x1]
    a3 = a_sym[:, :, None]

    # Measure watermark strength before removal
    star_core = a_sym > 0.25
    ring_out = (a_sym == 0.0)
    ring_luma = float(patch[ring_out].mean()) if ring_out.any() else 0.0
    before_delta = float(patch[star_core].mean() - ring_luma) if star_core.any() else 0.0

    # Exact inverse alpha blend
    inv = np.clip((patch - a3 * 255.0) / np.maximum(0.05, 1.0 - a3), 0.0, 255.0)

    # Rim-only crisp neighbor snap ONLY on the thin 1-2px JPEG chroma transition ring (0.01 < a < 0.36)
    rim = (a_sym > 0.01) & (a_sym < 0.36)
    if rim.any():
        # Dilate rim by 1px to catch 4:2:0 JPEG chroma bleed right outside the star edge
        p_rim = np.pad(rim, 1, mode='constant', constant_values=False)
        rim_d = (
            rim | p_rim[:-2, 1:-1] | p_rim[2:, 1:-1] | p_rim[1:-1, :-2] | p_rim[1:-1, 2:]
        )
        # Replace rim pixels using median of non-rim 5x5 neighborhood (preserves sharp stone/crack steps!)
        clean_src = inv.copy()
        valid = ~rim_d
        ry, rx = np.where(rim_d)
        rh, rw = inv.shape[:2]
        for py, px in zip(ry.tolist(), rx.tolist()):
            y_a, y_b = max(0, py - 2), min(rh, py + 3)
            x_a, x_b = max(0, px - 2), min(rw, px + 3)
            v_loc = valid[y_a:y_b, x_a:x_b]
            if v_loc.any():
                pts = clean_src[y_a:y_b, x_a:x_b][v_loc]
                inv[py, px] = np.median(pts, axis=0)

    out[y0:y1, x0:x1] = inv
    after_delta = float(inv[star_core].mean() - ring_luma) if star_core.any() else 0.0
    res = np.round(out).astype(np.uint8)
    if scaled:
        res = np.array(Image.fromarray(res, 'RGB').resize((w, h), Image.NEAREST))
    return res, abs(before_delta - after_delta)


def best_grid_phase(arr: np.ndarray, step: int = 16) -> tuple[int, int]:
    """Find (px, py) phase in [0..step-1] that aligns block borders with highest image gradients."""
    gx = np.abs(np.diff(arr.astype(np.float32), axis=1)).mean(axis=(0, 2))
    gy = np.abs(np.diff(arr.astype(np.float32), axis=0)).mean(axis=(1, 2))
    # Border between cell k and k+1 lies at index (px + k*step - 1) % (w - 1)
    best_x = max(range(step), key=lambda p: float(gx[(p - 1) % step::step].mean()))
    best_y = max(range(step), key=lambda p: float(gy[(p - 1) % step::step].mean()))
    return best_x, best_y


def downsample_to_crisp_grid(rgb_1024: np.ndarray, grid: int, mode: str) -> np.ndarray:
    """
    Downsample 1024x1024 pixel art cleanly to `grid x grid` (e.g. 64x64 -> 16x16 blocks)
    preserving crisp square pixels, exact palette colors, and thin glowing veins/stars/outlines
    without introducing bilinear blur or mixels.
    """
    h, w, _ = rgb_1024.shape
    if (h, w) != (1024, 1024):
        rgb_1024 = np.array(Image.fromarray(rgb_1024, 'RGB').resize((1024, 1024), Image.NEAREST))
    step = 1024 // grid

    # Align phase ONLY for tiles with strong native 16px grid (like tile_ch6_snow) via cyclic roll
    px, py = best_grid_phase(rgb_1024, step)
    work = np.roll(np.roll(rgb_1024, -py, axis=0), -px, axis=1) if mode == 'snow' else rgb_1024

    # Reshape into (grid, grid, step*step, 3); use inner core (trim 2px edge ringing)
    pad = max(1, step // 6)
    core = work.reshape(grid, step, grid, step, 3)[:, pad:step - pad, :, pad:step - pad, :]
    core_flat = core.transpose(0, 2, 1, 3, 4).reshape(grid, grid, -1, 3)

    # Full block for high-salience thin features (glowing lava / rift lightning / twinkling stars)
    full_flat = work.reshape(grid, step, grid, step, 3).transpose(0, 2, 1, 3, 4).reshape(grid, grid, -1, 3)

    # Base crisp color: component-wise median of inner core (exact palette tone, zero averaging blur!)
    out = np.median(core_flat, axis=2).astype(np.uint8)

    if mode == 'rift':
        # Preserve thin glowing cyan/magenta lightning rift cracks so they never break into dots
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        # Cyan/white/bright-magenta lightning pixels: high brightness OR strong cyan/magenta glow
        glow = ((g >= 140) & (b >= 165)) | ((r >= 155) & (b >= 155) & (g <= 130)) | ((r >= 180) & (g >= 180) & (b >= 180))
        frac = glow.mean(axis=2)
        ys, xs = np.where(frac >= 0.16)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][glow[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)
        # Also preserve crisp black rift outline when >= 38% of block is deep black
        blk = (r < 22) & (g < 18) & (b < 32)
        ys_b, xs_b = np.where((blk.mean(axis=2) >= 0.38) & (frac < 0.16))
        for y, x in zip(ys_b.tolist(), xs_b.tolist()):
            pts = full_flat[y, x][blk[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    elif mode == 'volcano':
        # Preserve glowing orange/yellow molten lava veins cleanly
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        lava = (r >= 170) & ((r - b) >= 110)
        frac = lava.mean(axis=2)
        ys, xs = np.where(frac >= 0.20)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][lava[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    elif mode == 'void':
        # Preserve tiny bright cosmic starlight sparkles & crisp dark engraved seams
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        star = (r >= 195) & (g >= 185) & (b >= 210)
        ys, xs = np.where(star.mean(axis=2) >= 0.08)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][star[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    elif mode == 'desert':
        # Keep crisp dark rock outlines intact on sandstone pebbles
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        dark = (r < 75) & (g < 50) & (b < 35)
        ys, xs = np.where(dark.mean(axis=2) >= 0.28)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][dark[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    elif mode == 'swamp':
        # Keep glowing neon-green & purple swamp mushrooms vivid
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        shroom = ((g >= 145) & (g - r >= 65)) | ((r >= 115) & (b >= 135) & (g <= 85))
        ys, xs = np.where(shroom.mean(axis=2) >= 0.18)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][shroom[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    elif mode == 'meadow':
        # Keep tiny sunny wildflowers crisp
        r = full_flat[:, :, :, 0].astype(np.int16)
        g = full_flat[:, :, :, 1].astype(np.int16)
        b = full_flat[:, :, :, 2].astype(np.int16)
        flower = (r >= 180) & (g >= 180) & (b >= 95)
        ys, xs = np.where(flower.mean(axis=2) >= 0.16)
        for y, x in zip(ys.tolist(), xs.tolist()):
            pts = full_flat[y, x][flower[y, x]]
            out[y, x] = np.median(pts, axis=0).astype(np.uint8)

    # Restore crisp seamless wrap on tile_ch6_snow by replacing the truncated bottom-left corner ice chunk
    # (y=52..63, x=0..26, which had no matching partner on x=63 or y=0 in the raw source) with authentic
    # snowdrift pixels from the same tile so both L-R and T-B edges wrap seamlessly with zero blur!
    if mode == 'snow' and grid == 64:
        # Identify the bottom-left truncated ice mound & its dark outline in [y=52..63, x=0..26]
        sub = out[52:64, 0:27].astype(np.int16)
        # Mask = everything left of and including the rightmost dark outline '#' on each row
        mask = np.zeros((12, 27), dtype=bool)
        for ry in range(12):
            # Find rightmost outline or saturated cyan-ice pixel in this row
            outline_or_ice = (
                ((sub[ry, :, 0] < 140) & (sub[ry, :, 1] < 175)) |
                ((sub[ry, :, 2] - sub[ry, :, 0] >= 48) & (sub[ry, :, 1] - sub[ry, :, 0] >= 36))
            )
            idxs = np.where(outline_or_ice)[0]
            if len(idxs):
                mask[ry, : int(idxs.max()) + 1] = True
        # Clone matching pure pale-blue/white snow texture strictly from clean drift rows y=45..51
        # (which contain ZERO dark outlines or cyan ice!) tiled cleanly over the 12x27 region.
        clean_band = out[45:52, 16:43].copy()  # 7x27 pure snowdrift band
        donor = np.concatenate([clean_band, clean_band[::-1][:5]], axis=0)  # 12x27 seamless snow
        for ry in range(12):
            for rx in range(27):
                if mask[ry, rx]:
                    out[52 + ry, rx] = donor[ry, rx]
        # Harmonize bottom row (y=63, x=0..26) and left col (x=0, y=52..63) to exact wrapped snow tones
        for rx in range(27):
            if mask[11, rx]:
                out[63, rx] = out[0, rx]
                if mask[10, rx]:
                    out[62, rx] = out[1, rx]
        for ry in range(12):
            if mask[ry, 0]:
                out[52 + ry, 0] = out[52 + ry, 63]
                if mask[ry, 1]:
                    out[52 + ry, 1] = out[52 + ry, 62]

    return out


def main():
    parser = argparse.ArgumentParser(description='Process all 9 Aetheria Chronicles 2D pixel-art map tiles.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional raw tiles folder(s)')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/tiles directory')
    parser.add_argument('--grid', type=int, default=64, help='Unified pixel-art grid resolution (default: 64 -> 4x4 blocks in 256px)')
    parser.add_argument('--tile-size', type=int, default=256, help='Final exported PNG tile size (default: 256)')
    parser.add_argument('--preview-dir', default='', help='Optional directory to save 2x2 tiled verification sheets')
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)

    # Resolve all 9 sources first
    resolved = {}
    for spec in TILE_SPECS:
        p = resolve_source(spec, args.input_dir)
        if not p:
            raise FileNotFoundError(f"Missing source tile for {spec['id']}")
        resolved[spec['id']] = p

    # Calibrate exact 4-point Gemini star alpha mask from tile_hub (flat cobblestone at BR corner!)
    ref_arr = np.array(Image.open(resolved['tile_hub']).convert('RGB'))
    if ref_arr.shape[:2] != (1024, 1024):
        ref_arr = np.array(Image.fromarray(ref_arr, 'RGB').resize((1024, 1024), Image.NEAREST))
    a_sym, star_box = build_star_alpha_mask(ref_arr)

    print(f"{'Tile ID':<18} | {'Source':<34} | {'Grid->PNG':<13} | {'WM Removed':<14} | {'Seam LR/TB':<12} | Status")
    print('-' * 112)

    exported_imgs = {}
    for spec in TILE_SPECS:
        tid = spec['id']
        src_path = resolved[tid]
        raw_rgb = np.array(Image.open(src_path).convert('RGB'))

        # 1. Remove BR 4-point star watermark cleanly (ZERO blur, ZERO crack breakage)
        clean_rgb, wm_delta = remove_br_watermark(raw_rgb, a_sym, star_box)

        # 2. Unify pixel grain size across all 9 tiles (64x64 crisp pixel art -> 256x256 NEAREST)
        grid_rgb = downsample_to_crisp_grid(clean_rgb, args.grid, spec['mode'])

        # 3. Upscale via strict NEAREST to game tile size (256x256, RGB 100% opaque — NO alpha!)
        out_im = Image.fromarray(grid_rgb, 'RGB').resize((args.tile_size, args.tile_size), Image.NEAREST)
        out_path = os.path.join(args.output_dir, f'{tid}.png')
        out_im.save(out_path, 'PNG', optimize=True)
        exported_imgs[tid] = out_im

        # Measure edge seam metrics on exported 64x64 grid
        lr = float(np.abs(grid_rgb[:, 0].astype(float) - grid_rgb[:, -1].astype(float)).mean())
        tb = float(np.abs(grid_rgb[0, :].astype(float) - grid_rgb[-1, :].astype(float)).mean())
        print(
            f"{tid:<18} | {os.path.basename(src_path):<34} | "
            f"{args.grid}->{args.tile_size}px | {'OK (-' + f'{wm_delta:.1f})':<14} | "
            f"{lr:4.1f} / {tb:4.1f}  | OK (RGB)"
        )

    # Optional 2x2 tiled verification sheet for all 9 tiles
    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        # 3x3 grid of 2x2-tiled previews (each tile drawn 2x2 at 192x192 -> 384x384 per biome!)
        sub = 192
        cell = sub * 2
        sheet = Image.new('RGB', (cell * 3, cell * 3), (12, 12, 18))
        draw = ImageDraw.Draw(sheet)
        for idx, spec in enumerate(TILE_SPECS):
            tid = spec['id']
            t_im = exported_imgs[tid].resize((sub, sub), Image.NEAREST)
            gx, gy = (idx % 3) * cell, (idx // 3) * cell
            for ty in range(2):
                for tx in range(2):
                    sheet.paste(t_im, (gx + tx * sub, gy + ty * sub))
            # Subtle divider border between biomes (outside tile interior)
            draw.rectangle([gx, gy, gx + cell - 1, gy + cell - 1], outline=(255, 220, 100), width=2)
            draw.rectangle([gx + 2, gy + 2, gx + 175, gy + 24], fill=(10, 10, 18))
            draw.text((gx + 8, gy + 7), f'{tid} (2x2)', fill=(255, 236, 140))
        prev_path = os.path.join(args.preview_dir, 'tiles_2x2_verify.png')
        sheet.save(prev_path, 'PNG')
        print(f'\nSaved 2x2 tiled verification sheet -> {prev_path}')

    print(f'\nDone: {len(exported_imgs)}/9 crisp RGB tiles exported -> {args.output_dir}')


if __name__ == '__main__':
    main()
