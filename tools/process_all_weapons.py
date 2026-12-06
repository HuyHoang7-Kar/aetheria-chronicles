#!/usr/bin/env python3
"""
Split, clean, and normalize all 11 2D pixel-art weapon sprites for Aetheria Chronicles
from 8 single images + 1 multi-item 1x3 sheet ('staff,void_twin_daggers,revoler' -> revolver.png).

Key guarantees:
- Fixes filename typo: maps 3rd column of 'staff,void_twin_daggers,revoler' -> 'revolver.png'
- Splits 1x3 sheet strictly via X-axis foreground projection (vertical blank columns, NEVER width/3)
- Patches the bottom-right 4-point Gemini sparkle watermark on revolver's wooden grip/brass butt
  using NCC alignment + mathematical inverse alpha-unblending + crisp 1px rim neighbor restoration
  (NEVER punches a transparent hole through the wooden handle!)
- 2-layer safe white background removal (RGBA):
  1) Edge-connected BFS outer flood-fill (R,G,B >= 235)
  2) Per-weapon verified enclosed cavity clearing:
     - longbow & treant_longbow: clears both white triangles & leaf gaps (zero white on wooden limbs)
     - revolver: clears ONLY the trigger guard loop (min_x >= 52% W), 100% protecting the glowing cylinder!
     - staff: clears ONLY the 2 crescent horn gaps (area >= 60px), 100% protecting the orb shine dot!
     - battle_axe & gauntlets: clears ONLY strap/tassel gaps in verified grip coordinates
     - greatsword, grimoire, daggers, void_twin_daggers, inferno_blade: cavity='none' -> 100% protects
       white sword highlights, cream book pages, magma rune cores!
- Gentle 1px exterior de-fringe + orphan 1px speckle cleanup
- Tight auto-crop (+2px padding) preserving natural aspect ratio (<= 256px NEAREST)
- Exports PNGs -> assets/weapons/<id>.png and metadata -> assets/weapons/weapons_sprites.json
"""
import argparse
import json
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'weapons')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'weapons'),
    os.path.join(REPO_ROOT, 'raw_assets', 'weapons'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

STAR_REF_UPLOAD = os.path.join(
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
    'media_1796544697764_d90829a5.jpg',
)

# Per-weapon verified cavity mode, default orientation angle (deg CW from straight UP), and hand pivot (norm 0..1)
WEAPON_META = {
    'battle_axe':        {'cavity': 'battle_axe', 'defaultAngle': 0,  'pivotX': 0.50, 'pivotY': 0.80, 'dual': False, 'targetMax': 50},
    'daggers':           {'cavity': 'none',       'defaultAngle': 0,  'pivotX': 0.50, 'pivotY': 0.84, 'dual': True,  'targetMax': 38},
    'gauntlets':         {'cavity': 'gauntlets',  'defaultAngle': 0,  'pivotX': 0.50, 'pivotY': 0.58, 'dual': True,  'targetMax': 22},
    'greatsword':        {'cavity': 'none',       'defaultAngle': 0,  'pivotX': 0.50, 'pivotY': 0.84, 'dual': False, 'targetMax': 54},
    'grimoire':          {'cavity': 'none',       'defaultAngle': 0,  'pivotX': 0.48, 'pivotY': 0.58, 'dual': False, 'targetMax': 25},
    'inferno_blade':     {'cavity': 'none',       'defaultAngle': 45, 'pivotX': 0.214, 'pivotY': 0.784, 'dual': False, 'targetMax': 58},
    'longbow':           {'cavity': 'bow',        'defaultAngle': 0,  'pivotX': 0.50,  'pivotY': 0.52,  'dual': False, 'targetMax': 48},
    'treant_longbow':    {'cavity': 'treant_bow', 'defaultAngle': 0,  'pivotX': 0.50,  'pivotY': 0.52,  'dual': False, 'targetMax': 52},
    'staff':             {'cavity': 'staff',      'defaultAngle': 0,  'pivotX': 0.50,  'pivotY': 0.68,  'dual': False, 'targetMax': 56},
    'void_twin_daggers': {'cavity': 'none',       'defaultAngle': 0,  'pivotX': 0.50,  'pivotY': 0.82,  'dual': True,  'targetMax': 44},
    'revolver':          {'cavity': 'revolver',   'defaultAngle': 0,  'pivotX': 0.62,  'pivotY': 0.77,  'dual': False, 'targetMax': 42},
}

SOURCE_SPECS = [
    {'stems': ['battle_axe'],     'upload_file': 'media_1796546183211_0413426a.jpg', 'outputs': ['battle_axe']},
    {'stems': ['daggers'],        'upload_file': 'media_1796546183180_73a8ccb5.jpg', 'outputs': ['daggers']},
    {'stems': ['gauntlets'],      'upload_file': 'media_1796546183202_cc44a07f.jpg', 'outputs': ['gauntlets']},
    {'stems': ['greatsword'],     'upload_file': 'media_1796546183211_4b75e2f0.jpg', 'outputs': ['greatsword']},
    {'stems': ['grimoire'],       'upload_file': 'media_1796546183092_fb7097f3.jpg', 'outputs': ['grimoire']},
    {'stems': ['inferno_blade'],  'upload_file': 'media_1796546183260_dbe30394.jpg', 'outputs': ['inferno_blade']},
    {'stems': ['longbow'],        'upload_file': 'media_1796546183295_f3a9b1a9.jpg', 'outputs': ['longbow']},
    {'stems': ['treant_longbow'], 'upload_file': 'media_1796546183289_b2a8b8b6.jpg', 'outputs': ['treant_longbow']},
    {
        'stems': ['staff,void_twin_daggers,revoler', 'staff,void_twin_daggers,revolver'],
        'upload_file': 'media_1796546183131_a58c4551.jpg',
        'outputs': ['staff', 'void_twin_daggers', 'revolver'],
    },
]


def resolve_source_path(spec: dict, extra_dirs: list[str]) -> str | None:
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
    up = spec.get('upload_file')
    if up:
        for d in dirs:
            p = os.path.join(d, up)
            if os.path.isfile(p):
                return p
    return None


def build_star_template() -> np.ndarray:
    """Calibrate exact 48x48 D4-symmetric alpha matte for Gemini bottom-right 4-point star."""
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

    sz = 48
    yy, xx = np.mgrid[0:sz, 0:sz]
    dx = np.abs(xx - (sz - 1) * 0.5) / (sz * 0.48)
    dy = np.abs(yy - (sz - 1) * 0.5) / (sz * 0.48)
    dist = np.power(dx + 1e-6, 0.56) + np.power(dy + 1e-6, 0.56)
    return np.clip((1.0 - dist) * 1.4, 0.0, 0.50)


def patch_revolver_grip_watermark(rgb: np.ndarray, star_48: np.ndarray) -> tuple[np.ndarray, bool]:
    """
    Repair the bottom-right 4-point Gemini star watermark on revolver's brown wooden handle & brass butt
    without punching a hole through the grip and without blurring surrounding wood/brass grain.
    """
    h, w, _ = rgb.shape
    y_min = int(h * 0.82)
    x_min = max(0, w - 110)
    luma = rgb[y_min:, x_min:].mean(axis=2).astype(np.float64)

    best = None
    for sc in range(34, 46):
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
                    best = (ncc, x_min + x, y_min + y, sc, tmpl)

    if best is None or best[0] < 0.65:
        return rgb, False

    ncc, bx, by, sc, tmpl = best
    out = rgb.copy().astype(np.float64)
    patch = out[by:by + sc, bx:bx + sc]
    a = np.clip(tmpl * 1.04, 0.0, 0.88)
    a3 = a[:, :, None]
    inv = np.clip((patch - a3 * 255.0) / np.maximum(0.05, 1.0 - a3), 0.0, 255.0)

    # Restore crisp 1-2px transition rim where star matte faded across wood/brass edge
    rim = (a > 0.015) & (a < 0.38)
    if rim.any():
        p_rim = np.pad(rim, 1, mode='constant', constant_values=False)
        rim_d = rim | p_rim[:-2, 1:-1] | p_rim[2:, 1:-1] | p_rim[1:-1, :-2] | p_rim[1:-1, 2:]
        clean_src = inv.copy()
        valid = (~rim_d) & (inv.min(axis=2) < 235)
        ry, rx = np.where(rim_d)
        for py, px in zip(ry.tolist(), rx.tolist()):
            # Preserve white exterior outside grip completely!
            if patch[py, px].min() >= 235:
                inv[py, px] = patch[py, px]
                continue
            ya, yb = max(0, py - 2), min(sc, py + 3)
            xa, xb = max(0, px - 2), min(sc, px + 3)
            vloc = valid[ya:yb, xa:xb]
            if vloc.any():
                # Match nearest clean pixels on same material side (wood vs brass/dark outline)
                inv[py, px] = np.median(clean_src[ya:yb, xa:xb][vloc], axis=0)

    # Clean remaining neutral grey cast pixels deep inside wooden grip inside star core
    orig_sat = patch.max(axis=2) - patch.min(axis=2)
    inv_sat = inv.max(axis=2) - inv.min(axis=2)
    inv_luma = inv.mean(axis=2)
    # Neutral midtone artifact sitting inside foreground wood region
    is_left_wood = (a > 0.16) & (orig_sat < 26) & (inv_sat < 16) & (inv_luma > 55) & (inv_luma < 175)
    if is_left_wood.any():
        wy, wx = np.where(is_left_wood)
        for py, px in zip(wy.tolist(), wx.tolist()):
            # Look left/up slightly in local clean wood block
            xa, xb = max(0, px - 10), min(sc, px - 1)
            ya, yb = max(0, py - 4), min(sc, py + 5)
            cand = inv[ya:yb, xa:xb]
            if cand.size:
                warm = (cand[:, :, 0] > cand[:, :, 2] + 18) & (cand[:, :, 0] < 130)
                if warm.any():
                    inv[py, px] = np.median(cand[warm], axis=0)

    out[by:by + sc, bx:bx + sc] = inv
    return np.round(out).astype(np.uint8), True


def bfs_outer_white(rgba: np.ndarray) -> np.ndarray:
    """Edge-connected BFS flood-fill from all 4 outer borders (near-white R,G,B >= 235)."""
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3].astype(np.int16)
    alpha_in = rgba[:, :, 3]
    cand = (alpha_in < 20) | ((rgb[:, :, 0] >= 235) & (rgb[:, :, 1] >= 235) & (rgb[:, :, 2] >= 235))

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if cand[0, x] and not visited[0, x]:
            visited[0, x] = True; q.append((0, x))
        if cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True; q.append((y, 0))
        if cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = rgba.copy()
    out[visited, 3] = 0
    return out


def split_by_x_projection(rgba: np.ndarray, expected_count: int) -> list[np.ndarray]:
    """Split multi-weapon row strictly by empty vertical gap columns (NEVER rigid width/3)."""
    if expected_count <= 1:
        return [rgba]

    alpha = rgba[:, :, 3]
    col_sums = (alpha > 0).sum(axis=0)
    w = len(col_sums)
    spans = []
    in_span = False
    sx = 0
    for x in range(w):
        if col_sums[x] > 0 and not in_span:
            in_span = True; sx = x
        elif col_sums[x] == 0 and in_span:
            in_span = False; spans.append([sx, x, int(col_sums[sx:x].sum())])
    if in_span:
        spans.append([sx, w, int(col_sums[sx:w].sum())])

    while len(spans) > expected_count:
        idx = min(range(len(spans)), key=lambda i: spans[i][2])
        if idx == 0:
            spans[1][0] = spans[0][0]; spans[1][2] += spans[0][2]; spans.pop(0)
        elif idx == len(spans) - 1:
            spans[-2][1] = spans[-1][1]; spans[-2][2] += spans[-1][2]; spans.pop()
        else:
            gap_l = spans[idx][0] - spans[idx - 1][1]
            gap_r = spans[idx + 1][0] - spans[idx][1]
            if gap_l <= gap_r:
                spans[idx - 1][1] = spans[idx][1]; spans[idx - 1][2] += spans[idx][2]
            else:
                spans[idx + 1][0] = spans[idx][0]; spans[idx + 1][2] += spans[idx][2]
            spans.pop(idx)

    return [rgba[:, max(0, s[0] - 2):min(w, s[1] + 2), :].copy() for s in spans]


def clear_weapon_cavities(rgba: np.ndarray, mode: str) -> tuple[np.ndarray, int]:
    """Clear ONLY verified enclosed white background cavities while 100% protecting blades, orbs, & pages."""
    if mode == 'none':
        return rgba, 0

    h, w, _ = rgba.shape
    out = rgba.copy()
    rgb = out[:, :, :3].astype(np.int16)
    fg = out[:, :, 3] > 0
    pure_white = fg & (rgb[:, :, 0] >= 245) & (rgb[:, :, 1] >= 245) & (rgb[:, :, 2] >= 245)

    vis = np.zeros((h, w), dtype=bool)
    cleared_mask = np.zeros((h, w), dtype=bool)
    cleared_cnt = 0

    ys, xs = np.where(pure_white)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if vis[sy, sx]:
            continue
        comp = []
        q = deque([(sy, sx)])
        vis[sy, sx] = True
        min_x = max_x = sx
        min_y = max_y = sy
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            if cx < min_x: min_x = cx
            if cx > max_x: max_x = cx
            if cy < min_y: min_y = cy
            if cy > max_y: max_y = cy
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not vis[ny, nx] and pure_white[ny, nx]:
                    vis[ny, nx] = True
                    q.append((ny, nx))

        area = len(comp)
        ok = False
        if mode == 'bow':
            # Both big triangles + upper leaf/limb gaps
            ok = (area >= 60)
        elif mode == 'treant_bow':
            # Both big triangles + vine/leaf gaps
            ok = (area >= 50)
        elif mode == 'revolver':
            # Open ONLY the trigger guard hole on right (min_x >= 52% W); 100% protect glowing energy cylinder!
            ok = (area >= 400 and min_x >= int(w * 0.52))
        elif mode == 'staff':
            # Open the 2 crescent horn gaps (~140px); 100% protect specular highlight inside crystal orb (21px)!
            ok = (area >= 60)
        elif mode == 'battle_axe':
            # Open ONLY dangling leather strap loops left of wooden handle
            ok = (area >= 45 and max_x <= int(w * 0.48) and min_y >= int(h * 0.48))
        elif mode == 'gauntlets':
            # Open ONLY dangling wrist-strap tassel gap on bottom-left
            ok = (area >= 80 and max_x <= int(w * 0.40) and min_y >= int(h * 0.65))

        if ok:
            for cy, cx in comp:
                out[cy, cx, 3] = 0
                cleared_mask[cy, cx] = True
            cleared_cnt += 1

    # Peel 1px JPEG compression fringe lining ONLY cleared cavities
    if cleared_cnt > 0:
        pad_c = np.pad(cleared_mask, 1, mode='constant', constant_values=False)
        touches = (
            pad_c[:-2, 1:-1] | pad_c[2:, 1:-1] | pad_c[1:-1, :-2] | pad_c[1:-1, 2:] |
            pad_c[:-2, :-2] | pad_c[:-2, 2:] | pad_c[2:, :-2] | pad_c[2:, 2:]
        )
        sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
        brt = np.mean(rgb, axis=2)
        out[(out[:, :, 3] > 0) & touches & (sat <= 30) & (brt >= 180), 3] = 0

    return out, cleared_cnt


def defringe_and_clean(rgba: np.ndarray, strip_br_star: bool = True) -> np.ndarray:
    """Gentle 1px exterior semi-white halo removal + orphan 1px fleck cleanup."""
    h, w, _ = rgba.shape
    out = rgba.copy()
    rgb = out[:, :, :3].astype(np.int16)

    if strip_br_star:
        fg = out[:, :, 3] > 0
        br_x0 = max(0, w - 64)
        br_y0 = max(0, h - 64)
        checked = np.zeros((h, w), dtype=bool)
        for sy in range(br_y0, h):
            for sx in range(br_x0, w):
                if not fg[sy, sx] or checked[sy, sx]:
                    continue
                comp = []
                q = deque([(sy, sx)])
                checked[sy, sx] = True
                min_x = sx; min_y = sy
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    if cx < min_x: min_x = cx
                    if cy < min_y: min_y = cy
                    if len(comp) > 650:
                        break
                    for ny in range(max(0, cy - 1), min(h, cy + 2)):
                        for nx in range(max(0, cx - 1), min(w, cx + 2)):
                            if fg[ny, nx] and not checked[ny, nx]:
                                checked[ny, nx] = True
                                q.append((ny, nx))
                if len(comp) <= 550 and min_x >= w - 64 and min_y >= h - 64:
                    vals = np.array([rgb[cy, cx] for cy, cx in comp])
                    if float(np.mean(vals.max(axis=1) - vals.min(axis=1))) <= 24.0 and float(np.mean(vals)) >= 140.0:
                        for cy, cx in comp:
                            out[cy, cx, 3] = 0

    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    has_bg_nbr = (
        (~pad_fg[:-2, 1:-1]) | (~pad_fg[2:, 1:-1]) |
        (~pad_fg[1:-1, :-2]) | (~pad_fg[1:-1, 2:])
    )
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    brt = np.mean(rgb, axis=2)
    out[fg & has_bg_nbr & (sat <= 24) & (brt >= 170), 3] = 0

    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    nbr = (
        pad_fg[:-2, :-2].astype(np.int16) + pad_fg[:-2, 1:-1] + pad_fg[:-2, 2:] +
        pad_fg[1:-1, :-2] + pad_fg[1:-1, 2:] +
        pad_fg[2:, :-2] + pad_fg[2:, 1:-1] + pad_fg[2:, 2:]
    )
    out[fg & (nbr == 0), 3] = 0
    return out


def auto_crop_pad(rgba: np.ndarray, pad: int = 2, max_dim: int = 256) -> Image.Image:
    ys, xs = np.where(rgba[:, :, 3] > 0)
    if len(xs) == 0:
        return Image.fromarray(rgba, 'RGBA')
    crop = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    ch, cw, _ = crop.shape
    canvas = Image.new('RGBA', (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    canvas.paste(Image.fromarray(crop, 'RGBA'), (pad, pad))
    if max_dim > 0 and max(canvas.width, canvas.height) > max_dim:
        ratio = max_dim / float(max(canvas.width, canvas.height))
        nw = max(1, int(round(canvas.width * ratio)))
        nh = max(1, int(round(canvas.height * ratio)))
        canvas = canvas.resize((nw, nh), Image.NEAREST)
    return canvas


def main():
    parser = argparse.ArgumentParser(description='Process all 11 Aetheria Chronicles pixel-art weapons.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional raw weapons folder(s)')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/weapons directory')
    parser.add_argument('--max-dim', type=int, default=256, help='Max dimension with NEAREST (default: 256)')
    parser.add_argument('--preview-dir', default='', help='Optional directory to save dark checkerboard alpha verification sheet')
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)
    star_48 = build_star_template()
    metadata = {}
    exported_imgs = {}

    print(f"{'Weapon ID':<19} | {'Source File':<36} | {'PNG (WxH)':<10} | {'Aspect':<6} | {'Angle':<5} | Status")
    print('-' * 108)

    for spec in SOURCE_SPECS:
        src_path = resolve_source_path(spec, args.input_dir)
        if not src_path:
            raise FileNotFoundError(f"Missing weapon source: {spec['stems'][0]}")
        raw_rgb = np.array(Image.open(src_path).convert('RGB'))

        # Patch revolver grip watermark on 1x3 sheet BEFORE outer BFS so grip edge stays 100% solid brown/brass!
        wm_patched = False
        if 'revolver' in spec['outputs']:
            raw_rgb, wm_patched = patch_revolver_grip_watermark(raw_rgb, star_48)

        raw_rgba = np.dstack([raw_rgb, np.full(raw_rgb.shape[:2], 255, dtype=np.uint8)])
        outer_clean = bfs_outer_white(raw_rgba)
        slices = split_by_x_projection(outer_clean, len(spec['outputs']))

        for wid, sl in zip(spec['outputs'], slices):
            wm = WEAPON_META[wid]
            sl_clean, cavs = clear_weapon_cavities(sl, wm['cavity'])
            sl_clean = defringe_and_clean(sl_clean, strip_br_star=(len(spec['outputs']) == 1))
            out_img = auto_crop_pad(sl_clean, pad=2, max_dim=args.max_dim)
            out_path = os.path.join(args.output_dir, f'{wid}.png')
            out_img.save(out_path, 'PNG', optimize=True)
            exported_imgs[wid] = out_img

            asp = round(out_img.width / float(out_img.height), 4)
            metadata[wid] = {
                'file': f'assets/weapons/{wid}.png',
                'width': int(out_img.width),
                'height': int(out_img.height),
                'aspectRatio': asp,
                'defaultAngle': int(wm['defaultAngle']),
                'pivotX': float(wm['pivotX']),
                'pivotY': float(wm['pivotY']),
                'dual': bool(wm['dual']),
                'targetMax': int(wm['targetMax']),
            }
            extra = f"wm=repaired, cav={cavs}" if (wid == 'revolver' and wm_patched) else f"cav={cavs}"
            print(
                f"{wid:<19} | {os.path.basename(src_path):<36} | {f'{out_img.width}x{out_img.height}':<10} | "
                f"{asp:<6.2f} | {str(wm['defaultAngle']) + '°':<5} | OK ({extra})"
            )

    meta_path = os.path.join(args.output_dir, 'weapons_sprites.json')
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)

    if args.preview_dir:
        os.makedirs(args.preview_dir, exist_ok=True)
        # 4x3 dark checkerboard alpha inspection grid for all 11 weapons
        tw, th = 220, 240
        cols, rows = 4, 3
        sheet = Image.new('RGBA', (tw * cols, th * rows), (24, 26, 36, 255))
        draw = ImageDraw.Draw(sheet)
        for y in range(0, th * rows, 16):
            for x in range(0, tw * cols, 16):
                c = (28, 32, 44, 255) if ((x // 16 + y // 16) % 2 == 0) else (44, 50, 66, 255)
                draw.rectangle([x, y, x + 15, y + 15], fill=c)

        order = [
            'greatsword', 'inferno_blade', 'daggers', 'void_twin_daggers',
            'battle_axe', 'gauntlets', 'staff', 'grimoire',
            'longbow', 'treant_longbow', 'revolver',
        ]
        for idx, wid in enumerate(order):
            gx, gy = (idx % cols) * tw, (idx // cols) * th
            im = exported_imgs[wid]
            sc = min((tw - 24) / im.width, (th - 46) / im.height)
            nw, nh = max(1, int(round(im.width * sc))), max(1, int(round(im.height * sc)))
            rs = im.resize((nw, nh), Image.NEAREST)
            sheet.alpha_composite(rs, (gx + (tw - nw) // 2, gy + 30 + (th - 36 - nh) // 2))
            draw.rectangle([gx, gy, gx + tw - 1, gy + 24], fill=(12, 14, 22, 235))
            draw.text((gx + 8, gy + 6), f"{wid} ({im.width}x{im.height})", fill=(250, 230, 140, 255))
            draw.rectangle([gx, gy, gx + tw - 1, gy + th - 1], outline=(80, 90, 115, 255), width=1)

        prev_path = os.path.join(args.preview_dir, 'weapons11_alpha_check.png')
        sheet.save(prev_path)
        print(f'\nSaved dark checkerboard verification -> {prev_path}')

    print(f'\nDone: {len(exported_imgs)}/11 weapons exported + metadata -> {meta_path}')


if __name__ == '__main__':
    main()
