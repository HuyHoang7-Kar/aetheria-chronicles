#!/usr/bin/env python3
"""
Split, clean, and normalize all 7 2D pixel-art 2.5D dungeon walls for Aetheria Chronicles
from the 2 composite sheets:
  1) wall_ch3,wall_ch2,wall_ch1 (1 row x 3 cols): Ch.3 Desert | Ch.2 Swamp | Ch.1 Meadow
  2) wall_ch7,wall_ch6,wall_ch5,wall_ch4 (2 rows x 2 cols): Ch.7 Void | Ch.6 Snow | Ch.5 Volcano | Ch.4 Vampire

Key guarantees:
- Strict RGB opaque PNG output (NO alpha / NO white removal -> preserves white snow roof of wall_ch6!)
- Automatic divider & outer-border trimming (strips 1-4px white/black grid lines cleanly so
  horizontally tiled walls never show vertical divider seams)
- Multi-scale Normalized Cross-Correlation (NCC) detection + mathematical inverse alpha-unblending
  of the Gemini 4-point star watermark on wall_ch4 & wall_ch1 (ZERO Gaussian blur; preserves
  underlying brick mortar joints & hanging green moss!)
- Unifies pixel grain size across all 7 walls to crisp 64x64 block-sampled pixel art
  upscaled 4x via Image.NEAREST -> 256x256 RGB PNG (matching 9 ground tiles!)
- Optional --preview-dir exports 1x3 horizontal seamless tiling test strips for all 7 walls.
"""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'walls')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'walls'),
    os.path.join(REPO_ROOT, 'raw_assets', 'walls'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

SHEET_SPECS = [
    {
        'stems': ['wall_ch3,wall_ch2,wall_ch1', 'wall_ch3_wall_ch2_wall_ch1'],
        'upload': 'media_1796545981026_f1b1588e.jpg',
        'layout': '1x3',
        'outputs': ['wall_ch3', 'wall_ch2', 'wall_ch1'],
    },
    {
        'stems': ['wall_ch7,wall_ch6,wall_ch5,wall_ch4', 'wall_ch7_wall_ch6_wall_ch5_wall_ch4'],
        'upload': 'media_1796545981027_01285b9b.jpg',
        'layout': '2x2',
        'outputs': ['wall_ch7', 'wall_ch6', 'wall_ch5', 'wall_ch4'],
    },
]

# Calibrated 48x48 bottom-right Gemini sparkle matte source (or analytic D4-symmetric fallback)
STAR_REF_UPLOAD = os.path.join(
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
    'media_1796544697764_d90829a5.jpg',
)


def resolve_sheet(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    stems_low = [s.lower() for s in spec['stems']]
    for d in dirs:
        try:
            entries = os.listdir(d)
        except OSError:
            continue
        for ent in entries:
            stem, ext = os.path.splitext(ent)
            if ext.lower() in IMAGE_EXTS and stem.lower() in stems_low:
                return os.path.join(d, ent)
    up = spec.get('upload')
    if up:
        for d in dirs:
            p = os.path.join(d, up)
            if os.path.isfile(p):
                return p
    return None


def build_star_template() -> np.ndarray:
    """Return 48x48 D4-symmetric alpha matte for the 4-point Gemini sparkle watermark."""
    if os.path.isfile(STAR_REF_UPLOAD):
        hub = np.array(Image.open(STAR_REF_UPLOAD).convert('RGB'), dtype=np.float64)
        roi = hub[936:1000, 936:1000]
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
        a_sym[a_sym < 0.01] = 0.0
        sy, sx = np.where(a_sym > 0.02)
        return a_sym[sy.min():sy.max() + 1, sx.min():sx.max() + 1]

    # Analytic 4-point concave asteroid fallback (48x48) if reference tile absent
    sz = 48
    yy, xx = np.mgrid[0:sz, 0:sz]
    dx = np.abs(xx - (sz - 1) * 0.5) / (sz * 0.48)
    dy = np.abs(yy - (sz - 1) * 0.5) / (sz * 0.48)
    dist = np.power(dx + 1e-6, 0.56) + np.power(dy + 1e-6, 0.56)
    a = np.clip((1.0 - dist) * 1.4, 0.0, 0.50)
    return a


def split_and_trim_sheet(rgb: np.ndarray, layout: str) -> list[tuple[np.ndarray, str]]:
    """
    Split 1x3 or 2x2 sheet and automatically strip outer white/black framing
    as well as inter-panel white/dark divider lines (1-8px).
    """
    h, w, _ = rgb.shape
    luma = rgb.mean(axis=2)

    if layout == '2x2':
        # Find dark/white horizontal & vertical divider bands near middle (42%..58%)
        r_mid = luma[int(h * 0.44):int(h * 0.56), :].mean(axis=1)
        c_mid = luma[:, int(w * 0.44):int(w * 0.56)].mean(axis=0)
        ry0 = int(h * 0.44) + int(np.argmin(r_mid))
        cx0 = int(w * 0.44) + int(np.argmin(c_mid))

        def expand_div_band(profile, idx, base_off):
            # Walk outward across near-black (<22) or near-white (>220) divider pixels + 1px AA margin
            v0, v1 = idx, idx
            mid_v = profile[idx]
            is_dark = mid_v < 45
            while v0 > 0 and ((profile[v0 - 1] < 24) if is_dark else (profile[v0 - 1] > 210)):
                v0 -= 1
            while v1 < len(profile) - 1 and ((profile[v1 + 1] < 24) if is_dark else (profile[v1 + 1] > 210)):
                v1 += 1
            return base_off + max(0, v0 - 1), base_off + min(len(profile), v1 + 2)

        y_a, y_b = expand_div_band(r_mid, int(np.argmin(r_mid)), int(h * 0.44))
        x_a, x_b = expand_div_band(c_mid, int(np.argmin(c_mid)), int(w * 0.44))

        raw_cells = [
            (rgb[0:y_a, 0:x_a], 'row 0, col 0 (Top-Left)'),
            (rgb[0:y_a, x_b:w], 'row 0, col 1 (Top-Right)'),
            (rgb[y_b:h, 0:x_a], 'row 1, col 0 (Bottom-Left)'),
            (rgb[y_b:h, x_b:w], 'row 1, col 1 (Bottom-Right)'),
        ]
        # Trim outer 1px edge if bright/black margin exists
        cleaned = []
        for cell, pos_desc in raw_cells:
            cleaned.append((trim_outer_margin(cell), pos_desc))
        return cleaned

    elif layout == '1x3':
        # Strip outer top/bottom bright/cropped border bars first
        row_m = luma.mean(axis=1)
        top_y = 0
        # Walk past any cropped white/mixed header bar within first 18px
        bright_rows = [y for y in range(min(20, h)) if row_m[y] > 205]
        if bright_rows:
            top_y = max(bright_rows) + 2
        bot_y = h
        while bot_y > top_y + 32 and row_m[bot_y - 1] > 165:
            bot_y -= 1
        strip = rgb[top_y:bot_y, :, :]

        # Find the 2 bright vertical white divider bars (~w/3 and ~2w/3)
        sm = strip.mean(axis=(0, 2))
        x_left = 0
        while x_left < 16 and sm[x_left] > 180:
            x_left += 1
        if x_left > 0:
            x_left += 1
        x_right = w
        while x_right > w - 16 and sm[x_right - 1] > 180:
            x_right -= 1

        c1_search0, c1_search1 = int(w * 0.25), int(w * 0.42)
        c2_search0, c2_search1 = int(w * 0.58), int(w * 0.75)

        def find_white_bar(s0, s1):
            sub = sm[s0:s1]
            pk = s0 + int(np.argmax(sub))
            a, b = pk, pk
            while a > s0 and sm[a - 1] > 170:
                a -= 1
            while b < s1 - 1 and sm[b + 1] > 170:
                b += 1
            return max(s0, a - 1), min(s1, b + 2)

        d1_a, d1_b = find_white_bar(c1_search0, c1_search1)
        d2_a, d2_b = find_white_bar(c2_search0, c2_search1)

        raw_cols = [
            (strip[:, x_left:d1_a], 'col 0 (Left)'),
            (strip[:, d1_b:d2_a], 'col 1 (Center)'),
            (strip[:, d2_b:x_right], 'col 2 (Right)'),
        ]
        return [(trim_outer_margin(c), desc) for c, desc in raw_cols]

    raise ValueError(f'Unsupported layout: {layout}')


def trim_outer_margin(cell: np.ndarray) -> np.ndarray:
    """Trim pure-white (>235) outer 1-3px edge bleed while preserving wall_ch6 snow sky interior."""
    h, w, _ = cell.shape
    rm = cell.mean(axis=(1, 2))
    cm = cell.mean(axis=(0, 2))
    y0, y1, x0, x1 = 0, h, 0, w
    # Trim pure-black framing lines (< 8) if strictly border artifact
    while y0 < 4 and rm[y0] < 8:
        y0 += 1
    while y1 > h - 4 and rm[y1 - 1] < 8:
        y1 -= 1
    while x0 < 4 and cm[x0] < 8:
        x0 += 1
    while x1 > w - 4 and cm[x1 - 1] < 8:
        x1 -= 1
    # Trim pure-white edge lines (> 248 and near-zero variance across line)
    while y0 < 4 and cell[y0].mean() > 246 and cell[y0].std() < 6:
        y0 += 1
    while y1 > h - 4 and cell[y1 - 1].mean() > 246 and cell[y1 - 1].std() < 6:
        y1 -= 1
    while x0 < 4 and cell[:, x0].mean() > 246 and cell[:, x0].std() < 6:
        x0 += 1
    while x1 > w - 4 and cell[:, x1 - 1].mean() > 246 and cell[:, x1 - 1].std() < 6:
        x1 -= 1
    return cell[y0:y1, x0:x1].copy()


def remove_wall_watermark(
    rgb: np.ndarray,
    star_48: np.ndarray,
    wall_id: str,
) -> tuple[np.ndarray, bool]:
    """
    Detect & remove bottom-right 4-point Gemini star watermark via NCC + inverse alpha unblend.
    Strictly preserves underlying mortar lines & green moss without blurring.
    """
    # Known watermark walls: wall_ch4 (ncc~0.91), wall_ch1 (ncc~0.72); also auto-scan with strict NCC >= 0.70
    h, w = rgb.shape[:2]
    scales = [46, 48, 50] if min(h, w) >= 400 else list(range(25, 34))
    y_min = int(h * 0.65)
    x_min = int(w * 0.62)
    luma = rgb[y_min:, x_min:].mean(axis=2).astype(np.float64)

    best = None
    for sc in scales:
        tmpl = np.array(
            Image.fromarray((star_48 * 255.0).astype(np.uint8)).resize((sc, sc), Image.BILINEAR),
            dtype=np.float64,
        ) / 255.0
        t0 = tmpl - tmpl.mean()
        t_norm = float(np.sqrt((t0 * t0).sum())) + 1e-9
        th, tw = tmpl.shape
        lh, lw = luma.shape
        if lh < th or lw < tw:
            continue
        for y in range(0, lh - th + 1):
            for x in range(0, lw - tw + 1):
                patch = luma[y:y + th, x:x + tw]
                p0 = patch - patch.mean()
                ncc = float((p0 * t0).sum() / (np.sqrt((p0 * p0).sum()) * t_norm + 1e-9))
                if best is None or ncc > best[0]:
                    best = (ncc, x_min + x, y_min + y, sc, tmpl, patch)

    if best is None or best[0] < 0.70:
        return rgb, False

    ncc, bx, by, sc, tmpl, patch_luma = best
    # Compute robust gain from bright flat brick pixels under the star core (avoids mortar bias!)
    out_ring = tmpl < 0.05
    bg_high = float(np.percentile(patch_luma[out_ring], 68)) if out_ring.any() else float(np.median(patch_luma))
    core = tmpl > 0.28
    ratios = (patch_luma[core] - bg_high) / np.maximum(1.0, (255.0 - bg_high) * tmpl[core])
    gain = float(np.clip(np.median(ratios), 0.35, 0.58 if wall_id == 'wall_ch1' else 0.72))

    out = rgb.astype(np.float64)
    a = np.clip(tmpl * gain, 0.0, 0.85)
    patch_rgb = out[by:by + sc, bx:bx + sc]
    a3 = a[:, :, None]
    inv = np.clip((patch_rgb - a3 * 255.0) / np.maximum(0.05, 1.0 - a3), 0.0, 255.0)

    # Guard against over-darkening mossy/stone interior pixels on coarse 1x3 sources
    if wall_id == 'wall_ch1':
        floor_min = np.percentile(out[by:by + sc, bx:bx + sc][out_ring], 28, axis=0) * 0.85
        # Only raise non-mortar, non-shadow center pixels that dipped unnaturally dark
        dark_dip = (tmpl > 0.20) & (patch_luma[:, :, None].repeat(3, axis=2) > 95)[:, :, 0]
        for ch_i in range(3):
            chan = inv[:, :, ch_i]
            fix_m = dark_dip & (chan < floor_min[ch_i] * 0.72)
            chan[fix_m] = np.clip(floor_min[ch_i], 45.0, 110.0)

    # Crisp 1px rim neighbor median along star edge
    rim = (a > 0.01) & (a < gain * 0.28)
    if rim.any():
        p_rim = np.pad(rim, 1, mode='constant', constant_values=False)
        rim_d = rim | p_rim[:-2, 1:-1] | p_rim[2:, 1:-1] | p_rim[1:-1, :-2] | p_rim[1:-1, 2:]
        clean_src = inv.copy()
        valid = ~rim_d
        ry, rx = np.where(rim_d)
        for py, px in zip(ry.tolist(), rx.tolist()):
            ya, yb = max(0, py - 2), min(sc, py + 3)
            xa, xb = max(0, px - 2), min(sc, px + 3)
            vloc = valid[ya:yb, xa:xb]
            if vloc.any():
                inv[py, px] = np.median(clean_src[ya:yb, xa:xb][vloc], axis=0)

    out[by:by + sc, bx:bx + sc] = inv
    return np.round(out).astype(np.uint8), True


def resample_wall_crisp_grid(rgb: np.ndarray, grid: int, wall_id: str) -> np.ndarray:
    """
    Downsample cropped wall cleanly to `grid x grid` (default 64x64) matching the pixel grain
    of the 9 ground tiles, preserving crisp brick mortar, glowing runes, and lava cracks.
    """
    h, w, _ = rgb.shape
    out = np.zeros((grid, grid, 3), dtype=np.uint8)
    for gy in range(grid):
        y0 = int(np.floor(gy * h / grid))
        y1 = max(y0 + 1, int(np.ceil((gy + 1) * h / grid)))
        cy0, cy1 = (y0 + 1, y1 - 1) if (y1 - y0) >= 4 else (y0, y1)
        for gx in range(grid):
            x0 = int(np.floor(gx * w / grid))
            x1 = max(x0 + 1, int(np.ceil((gx + 1) * w / grid)))
            cx0, cx1 = (x0 + 1, x1 - 1) if (x1 - x0) >= 4 else (x0, x1)
            blk = rgb[y0:y1, x0:x1].reshape(-1, 3)
            core = rgb[cy0:cy1, cx0:cx1].reshape(-1, 3)
            px = np.median(core, axis=0).astype(np.uint8)

            if wall_id == 'wall_ch7':
                r = blk[:, 0].astype(np.int16)
                g = blk[:, 1].astype(np.int16)
                b = blk[:, 2].astype(np.int16)
                glow = (r >= 115) & (b >= 145) & ((b - g) >= 50)
                if glow.mean() >= 0.24:
                    px = np.median(blk[glow], axis=0).astype(np.uint8)
            elif wall_id == 'wall_ch5':
                r = blk[:, 0].astype(np.int16)
                b = blk[:, 2].astype(np.int16)
                lava = (r >= 165) & ((r - b) >= 100)
                if lava.mean() >= 0.20:
                    px = np.median(blk[lava], axis=0).astype(np.uint8)

            out[gy, gx] = px
    return out


def main():
    parser = argparse.ArgumentParser(description='Split & process all 7 Aetheria Chronicles 2.5D wall pixel sprites.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional raw walls folder(s)')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/walls directory')
    parser.add_argument('--grid', type=int, default=64, help='Unified pixel-art grid resolution (default: 64)')
    parser.add_argument('--wall-size', type=int, default=256, help='Exported PNG size (default: 256 -> exact 4x NEAREST)')
    parser.add_argument('--preview-dir', default='', help='Optional directory to save 1x3 seamless wall verification sheet')
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)
    star_48 = build_star_template()

    print(f"{'Wall File':<15} | {'Source Sheet & Cell':<48} | {'PNG (WxH)':<11} | {'WM Clean':<8} | {'LR Seam':<7} | Status")
    print('-' * 116)

    exported = {}
    for spec in SHEET_SPECS:
        src_path = resolve_sheet(spec, args.input_dir)
        if not src_path:
            raise FileNotFoundError(f"Missing wall sheet: {spec['stems'][0]}")
        sheet_rgb = np.array(Image.open(src_path).convert('RGB'))
        cells = split_and_trim_sheet(sheet_rgb, spec['layout'])

        for wid, (cell_rgb, pos_desc) in zip(spec['outputs'], cells):
            clean_rgb, wm_removed = remove_wall_watermark(cell_rgb, star_48, wid)
            grid_rgb = resample_wall_crisp_grid(clean_rgb, args.grid, wid)
            out_im = Image.fromarray(grid_rgb, 'RGB').resize((args.wall_size, args.wall_size), Image.NEAREST)
            out_path = os.path.join(args.output_dir, f'{wid}.png')
            out_im.save(out_path, 'PNG', optimize=True)
            exported[wid] = out_im

            lr = float(np.abs(grid_rgb[:, 0].astype(float) - grid_rgb[:, -1].astype(float)).mean())
            src_label = f"{os.path.basename(src_path)[:22]}.. {pos_desc}"
            wm_str = 'Cleared' if wm_removed else 'None'
            print(f"{wid + '.png':<15} | {src_label:<48} | {args.wall_size}x{args.wall_size:<6} | {wm_str:<8} | {lr:5.1f}   | OK (RGB)")

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        tw = 192
        th = 192
        prev = Image.new('RGB', (tw * 3, th * 7), (14, 14, 20))
        draw = ImageDraw.Draw(prev)
        for idx, ch in enumerate(range(1, 8)):
            wid = f'wall_ch{ch}'
            im = exported[wid].resize((tw, th), Image.NEAREST)
            y0 = idx * th
            for k in range(3):
                prev.paste(im, (k * tw, y0))
            draw.line([(0, y0), (tw * 3 - 1, y0)], fill=(255, 220, 100), width=1)
            draw.rectangle([2, y0 + 2, 140, y0 + 22], fill=(10, 10, 18))
            draw.text((6, y0 + 6), f'{wid} (1x3)', fill=(255, 236, 130))
        prev_path = os.path.join(args.preview_dir, 'walls_1x3_verify.png')
        prev.save(prev_path, 'PNG')
        print(f'\nSaved 1x3 horizontal seamless preview -> {prev_path}')

    print(f'\nDone: {len(exported)}/7 crisp RGB walls exported -> {args.output_dir}')


if __name__ == '__main__':
    main()
