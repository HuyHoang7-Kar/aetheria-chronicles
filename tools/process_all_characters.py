#!/usr/bin/env python3
"""
Process all 12 playable character 4-direction 2D pixel-art sheets for Aetheria Chronicles.
- Edge-connected BFS background removal (adaptive to white/off-white & neutral gray backdrops)
- Automatic removal of detached bottom-right Gemini star watermarks & 1px exterior fringe de-fringing
- Safe 4-pose segmentation using horizontal whitespace gaps + vertical projection valleys
- Canonical normalization to [down, left, right, up] (cols 0..3) with bottom-center alignment
- Exports:
    assets/heroes/<char_id>_sheet.png   (4 * frame_w x frame_h RGBA sprite sheet)
    assets/heroes/<char_id>.png         (tightly cropped front-facing pose)
    assets/heroes/characters_sprites.json
"""
import argparse
import json
import os
from collections import deque
import numpy as np
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'heroes')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'raw_assets', 'characters'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]

# Verified visual order [col0, col1, col2, col3] and baked ground shadow flags for all 12 heroes
CHAR_CONFIG = {
    'freya': {
        'source_file': 'media_1796539550573_8f90bb9c.jpg',
        'alt_names': ['freya.png', 'freya.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'kael': {
        'source_file': 'media_1796539551024_843d05d9.jpg',
        'alt_names': ['kael.png', 'kael.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'lyra': {
        'source_file': 'media_1796539551100_26570d21.jpg',
        'alt_names': ['lyra.png', 'lyra.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'nova': {
        'source_file': 'media_1796539551101_510776e5.jpg',
        'alt_names': ['nova.png', 'nova.jpg'],
        'input_order': ['left', 'right', 'up', 'down'],
        'has_baked_shadow': True,
    },
    'ryujin': {
        'source_file': 'media_1796539551099_74a1d297.jpg',
        'alt_names': ['ryujin.png', 'ryujin.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'vlad': {
        'source_file': 'media_1796539551237_b321bd8e.jpg',
        'alt_names': ['vlad.png', 'vlad.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'morwen': {
        'source_file': 'media_1796539551242_64d5d941.jpg',
        'alt_names': ['morwen.png', 'morwen.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'ragnar': {
        'source_file': 'media_1796539551133_e405329d.jpg',
        'alt_names': ['ragnar.png', 'ragnar.jpg'],
        'input_order': ['down', 'left', 'right', 'up'],
        'has_baked_shadow': True,
    },
    'nyx': {
        'source_file': 'media_1796539551245_83201264.jpg',
        'alt_names': ['nyx.png', 'nyx.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'vance': {
        'source_file': 'media_1796539551411_afd1b7f0.jpg',
        'alt_names': ['vance.png', 'vance.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'sylvan': {
        'source_file': 'media_1796539551416_7e6e05f5.jpg',
        'alt_names': ['sylvan.png', 'sylvan.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
    'vesper': {
        'source_file': 'media_1796539551441_3682b4ea.jpg',
        'alt_names': ['vesper.png', 'vesper.jpg'],
        'input_order': ['down', 'right', 'left', 'up'],
        'has_baked_shadow': False,
    },
}

CANONICAL_ORDER = ['down', 'left', 'right', 'up']


def resolve_source_path(char_id: str, cfg: dict, extra_dirs: list[str]) -> str | None:
    candidates = [cfg['source_file']] + cfg.get('alt_names', [])
    for d in extra_dirs + DEFAULT_SOURCE_DIRS:
        if not d or not os.path.isdir(d):
            continue
        for fname in candidates:
            p = os.path.join(d, fname)
            if os.path.isfile(p):
                return p
    return None


def bfs_remove_background(rgba: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Edge-connected BFS background remover starting from the 4 outer borders.
    Supports both white/off-white backgrounds (R,G,B >= 235) and neutral gray studio
    backgrounds (e.g. Vlad/Morwen/Nyx) while keeping interior bright/white pixels intact.
    Returns (cleaned_rgba, sampled_bg_rgb).
    """
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3].astype(np.int16)
    alpha_in = rgba[:, :, 3]

    border_pixels = np.concatenate([
        rgb[0:4, :, :].reshape(-1, 3),
        rgb[h - 4:h, :, :].reshape(-1, 3),
        rgb[:, 0:4, :].reshape(-1, 3),
        rgb[:, w - 4:w, :].reshape(-1, 3),
    ], axis=0)
    bg = np.median(border_pixels, axis=0)

    dist_bg = np.max(np.abs(rgb - bg), axis=2)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    near_white_bg = bool(np.min(bg) >= 225)
    near_white_px = (rgb[:, :, 0] >= 235) & (rgb[:, :, 1] >= 235) & (rgb[:, :, 2] >= 235)

    if near_white_bg:
        bg_cand = (alpha_in < 20) | near_white_px | ((dist_bg <= 28) & (sat <= 26))
    else:
        bg_cand = (alpha_in < 20) | ((dist_bg <= 25) & (sat <= 24))

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if bg_cand[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = rgba.copy()
    out[visited, 3] = 0
    return out, bg


def remove_corner_watermark_and_defringe(rgba: np.ndarray, bg: np.ndarray) -> np.ndarray:
    """
    1. Remove detached corner watermark component(s) in the bottom-right region (Gemini star).
    2. Apply a gentle 1px exterior edge de-fringe to peel off bright JPEG halo pixels adjacent
       to transparent background without biting into dark ink outlines or internal whites.
    """
    h, w, _ = rgba.shape
    out = rgba.copy()
    fg = out[:, :, 3] > 0

    # 1) Connected components on the bottom-right corner strip (expanded slightly for full cluster check)
    # Use global connected components only where pixels exist near bottom-right corner (fast scan).
    br_x0 = max(0, w - 76)
    br_y0 = max(0, h - 76)
    checked = np.zeros((h, w), dtype=bool)
    for sy in range(br_y0, h):
        for sx in range(br_x0, w):
            if not fg[sy, sx] or checked[sy, sx]:
                continue
            comp = []
            q = deque([(sy, sx)])
            checked[sy, sx] = True
            min_x = max_x = sx
            min_y = max_y = sy
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                if cy < min_y: min_y = cy
                if cy > max_y: max_y = cy
                if len(comp) > 1200:
                    # Definitely attached to main character body
                    break
                for ny in range(max(0, cy - 1), min(h, cy + 2)):
                    for nx in range(max(0, cx - 1), min(w, cx + 2)):
                        if fg[ny, nx] and not checked[ny, nx]:
                            checked[ny, nx] = True
                            q.append((ny, nx))
            # Detached small star in the bottom-right corner
            if len(comp) <= 750 and min_x >= w - 76 and min_y >= h - 76:
                for cy, cx in comp:
                    out[cy, cx, 3] = 0

    # 2) Subtle 1px de-fringe: only target exterior pixels touching alpha==0 whose color is close to bg
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    has_bg_nbr = (
        (~pad_fg[:-2, 1:-1]) | (~pad_fg[2:, 1:-1]) |
        (~pad_fg[1:-1, :-2]) | (~pad_fg[1:-1, 2:]) |
        (~pad_fg[:-2, :-2]) | (~pad_fg[:-2, 2:]) |
        (~pad_fg[2:, :-2]) | (~pad_fg[2:, 2:])
    )
    rgb = out[:, :, :3].astype(np.int16)
    dist_bg = np.max(np.abs(rgb - bg), axis=2)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    bright = np.mean(rgb, axis=2)
    # Must be bright/neutral halo (NEVER dark ink outlines whose brightness < 120)
    fringe_mask = fg & has_bg_nbr & (dist_bg <= 48) & (sat <= 32) & (bright >= 145)
    out[fringe_mask, 3] = 0

    # Also drop tiny 1-2px isolated noise flecks floating in space (keeps >= 8px sparkles/flames)
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    fg_nbr_cnt = (
        pad_fg[:-2, :-2].astype(np.int16) + pad_fg[:-2, 1:-1] + pad_fg[:-2, 2:] +
        pad_fg[1:-1, :-2] + pad_fg[1:-1, 2:] +
        pad_fg[2:, :-2] + pad_fg[2:, 1:-1] + pad_fg[2:, 2:]
    )
    out[fg & (fg_nbr_cnt == 0), 3] = 0
    return out


def find_four_pose_ranges(alpha: np.ndarray) -> list[tuple[int, int]]:
    """
    Split the cleaned sheet horizontally into exactly 4 pose ranges (x0, x1_exclusive).
    First splits by 0-density whitespace gaps; if fewer than 4 segments exist (two poses touching),
    recursively splits the widest segment at its minimum vertical projection valley near midpoint.
    If more than 4 exist (e.g. a detached wisp/sparkle), merges the smallest/closest extra span.
    """
    h, w = alpha.shape
    col_sums = (alpha > 0).sum(axis=0)

    spans = []
    in_span = False
    start_x = 0
    for x in range(w):
        if col_sums[x] > 0 and not in_span:
            in_span = True
            start_x = x
        elif col_sums[x] == 0 and in_span:
            in_span = False
            spans.append([start_x, x, int(col_sums[start_x:x].sum())])
    if in_span:
        spans.append([start_x, w, int(col_sums[start_x:w].sum())])

    # Merge tiny edge spans (< 15% of average character span pixel mass) into their nearest larger neighbor
    while len(spans) > 4:
        # Pick smallest-mass span and merge with closer neighbor
        idx = min(range(len(spans)), key=lambda i: spans[i][2])
        if idx == 0:
            spans[1][0] = spans[0][0]
            spans[1][2] += spans[0][2]
            spans.pop(0)
        elif idx == len(spans) - 1:
            spans[-2][1] = spans[-1][1]
            spans[-2][2] += spans[-1][2]
            spans.pop()
        else:
            gap_l = spans[idx][0] - spans[idx - 1][1]
            gap_r = spans[idx + 1][0] - spans[idx][1]
            if gap_l <= gap_r:
                spans[idx - 1][1] = spans[idx][1]
                spans[idx - 1][2] += spans[idx][2]
            else:
                spans[idx + 1][0] = spans[idx][0]
                spans[idx + 1][2] += spans[idx][2]
            spans.pop(idx)

    # Split widest segment at vertical projection minimum valley until we have 4 spans
    while len(spans) < 4:
        widest_idx = max(range(len(spans)), key=lambda i: spans[i][1] - spans[i][0])
        sx, ex, _ = spans[widest_idx]
        seg_w = ex - sx
        lo = sx + int(seg_w * 0.30)
        hi = sx + int(seg_w * 0.70)
        sub = col_sums[lo:hi]
        split_x = lo + int(np.argmin(sub))
        left_mass = int(col_sums[sx:split_x].sum())
        right_mass = int(col_sums[split_x:ex].sum())
        spans[widest_idx:widest_idx + 1] = [
            [sx, split_x, left_mass],
            [split_x, ex, right_mass],
        ]

    return [(s[0], s[1]) for s in spans]


def clear_enclosed_bg_pockets(char_id: str, rgba: np.ndarray, bg: np.ndarray) -> np.ndarray:
    """
    Remove specific enclosed background pockets (underarms, between-legs above baked shadows,
    hat curls/coat tails) without touching legitimate white armor, sleeves, wraps, masks, or tights.
    """
    allowed = {'vlad', 'nova', 'ragnar', 'vance', 'vesper', 'nyx', 'lyra'}
    if char_id not in allowed:
        return rgba

    h, w, _ = rgba.shape
    out = rgba.copy()
    rgb = out[:, :, :3].astype(np.int16)
    fg = out[:, :, 3] > 0
    dist_bg = np.max(np.abs(rgb - bg), axis=2)
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)

    if char_id == 'vlad':
        cand = fg & (dist_bg <= 12) & (sat <= 12)
    elif char_id in ('nova', 'ragnar'):
        cand = fg & (dist_bg <= 8) & (sat <= 10)
    elif char_id == 'lyra':
        b_minus_r = rgb[:, :, 2] - rgb[:, :, 0]
        cand = fg & (dist_bg <= 8) & (b_minus_r >= -1)
    else:  # vance, vesper, nyx
        cand = fg & (dist_bg <= 10) & (sat <= 12)

    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(cand)
    cleared_count = 0
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        q = deque([(sy, sx)])
        visited[sy, sx] = True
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
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

        area = len(comp)
        mid_y = 0.5 * (min_y + max_y)
        should_clear = False
        if char_id == 'vlad':
            should_clear = (195 <= min_y and max_y <= 345 and area >= 250)
        elif char_id == 'nova':
            should_clear = (min_y >= 340 and area >= 900)
        elif char_id == 'ragnar':
            should_clear = (min_y >= 385 and area >= 900) or (max_y <= 335 and area >= 200)
        elif char_id == 'lyra':
            should_clear = (area >= 100) and (max_y <= 250 or min_y >= 445)
        elif char_id == 'nyx':
            should_clear = (min_y >= 170 and area >= 90)
        elif char_id == 'vance':
            should_clear = (190 <= min_y and max_y <= 460 and area >= 120)
        elif char_id == 'vesper':
            should_clear = (min_y >= 190 and area >= 150)

        if should_clear:
            for cy, cx in comp:
                out[cy, cx, 3] = 0
            cleared_count += 1

    return out


def strip_seam_specks(pose_arr: np.ndarray, strip_left: bool, strip_right: bool) -> np.ndarray:
    """
    When adjacent poses touch slightly at a valley cut (e.g. Ryujin's tail tip at Col 2/3 seam),
    strip tiny disconnected specks (<= 60px) touching the internal cut boundary without affecting
    intentional detached wisps/sparks away from the seam.
    """
    if not strip_left and not strip_right:
        return pose_arr
    h, w, _ = pose_arr.shape
    out = pose_arr.copy()
    fg = out[:, :, 3] > 0
    vis = np.zeros((h, w), dtype=bool)
    for sy in range(h):
        for sx in range(w):
            if not fg[sy, sx] or vis[sy, sx]:
                continue
            comp = []
            q = deque([(sy, sx)])
            vis[sy, sx] = True
            min_x = max_x = sx
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                for ny in range(max(0, cy - 1), min(h, cy + 2)):
                    for nx in range(max(0, cx - 1), min(w, cx + 2)):
                        if fg[ny, nx] and not vis[ny, nx]:
                            vis[ny, nx] = True
                            q.append((ny, nx))
            if len(comp) <= 60:
                if (strip_left and min_x <= 2) or (strip_right and max_x >= w - 3):
                    for cy, cx in comp:
                        out[cy, cx, 3] = 0
    return out


def repair_col3_corner_watermark(pose_arr: np.ndarray, col3_x0: int, sheet_w: int, char_id: str = '') -> np.ndarray:
    """
    Clean any attached/semi-transparent Gemini star watermark stamped over Col 3's bottom-right area
    (boots/cloak hem) by finding the exact sub-pixel vertical symmetry axis from the clean upper band
    and restoring/clearing only pixels raised in luminance relative to their mirror counterpart.
    """
    h, w3, _ = pose_arr.shape
    out = pose_arr.copy()

    # Nova's Col 3 is front-facing ('down') with an asymmetric stance at boot tips; only strip the
    # small bright neutral Gemini star overlay on the right ankle edge instead of mirror-copying her boot.
    if char_id == 'nova':
        for y in range(485, min(h, 542)):
            for lx in range(w3):
                gx = col3_x0 + lx
                if 954 <= gx <= 976 and out[y, lx, 3] > 0:
                    rgb = out[y, lx, :3].astype(np.int16)
                    sat = int(rgb.max() - rgb.min())
                    brt = float(rgb.mean())
                    if sat <= 24 and brt >= 145:
                        out[y, lx, 3] = 0
        return out

    y0 = max(0, h - 135)
    y1 = max(y0 + 10, h - 68)
    a_band = (pose_arr[y0:y1, :, 3] > 0)
    r_band = pose_arr[y0:y1, :, :3].astype(np.int16)

    best_score = 10**18
    best_sum2x = w3
    for s2x in range(max(40, w3 - 36), min(2 * w3 - 40, w3 + 36) + 1):
        l_lo = max(0, s2x - w3 + 1)
        l_hi = min(w3, s2x + 1)
        if l_hi - l_lo < 40:
            continue
        left_a = a_band[:, l_lo:l_hi]
        right_a = a_band[:, s2x - l_hi + 1:s2x - l_lo + 1][:, ::-1]
        a_diff = int(np.abs(left_a.astype(np.int16) - right_a.astype(np.int16)).sum())
        left_r = r_band[:, l_lo:l_hi]
        right_r = r_band[:, s2x - l_hi + 1:s2x - l_lo + 1][:, ::-1]
        r_diff = int(np.abs(left_r - right_r).sum())
        score = a_diff * 500 + r_diff
        if score < best_score:
            best_score = score
            best_sum2x = s2x

    cutoff_gx = sheet_w - 102
    y_start = max(0, h - 98)
    min_diff = 8.0 if char_id == 'freya' else 14.0
    ma0_brt = 92 if char_id == 'kael' else 112

    for y in range(y_start, h):
        for lx in range(w3):
            if col3_x0 + lx < cutoff_gx or out[y, lx, 3] == 0:
                continue
            mx = best_sum2x - lx
            if not (0 <= mx < w3):
                continue
            rgb = out[y, lx, :3].astype(np.int16)
            sat = int(rgb.max() - rgb.min())
            brt = float(rgb.mean())
            ma = int(out[y, mx, 3])
            if ma == 0:
                if sat <= 34 and brt >= ma0_brt:
                    out[y, lx, 3] = 0
            else:
                mrgb = out[y, mx, :3].astype(np.int16)
                msat = int(mrgb.max() - mrgb.min())
                mbrt = float(mrgb.mean())
                if (brt - mbrt >= min_diff) and (sat <= max(36, msat + 6)):
                    out[y, lx] = out[y, mx]
    return out


def tight_crop_rgba(pose_arr: np.ndarray) -> Image.Image:
    ys, xs = np.where(pose_arr[:, :, 3] > 0)
    if len(xs) == 0:
        return Image.fromarray(pose_arr, 'RGBA')
    return Image.fromarray(pose_arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 'RGBA')


def process_character(char_id: str, cfg: dict, extra_dirs: list[str], out_dir: str) -> dict:
    src_path = resolve_source_path(char_id, cfg, extra_dirs)
    if not src_path:
        raise FileNotFoundError(f'Missing source image for {char_id}: expected {cfg["source_file"]}')

    raw_img = Image.open(src_path).convert('RGBA')
    raw_arr = np.array(raw_img)

    cleaned_arr, bg_rgb = bfs_remove_background(raw_arr)
    cleaned_arr = remove_corner_watermark_and_defringe(cleaned_arr, bg_rgb)
    cleaned_arr = clear_enclosed_bg_pockets(char_id, cleaned_arr, bg_rgb)

    ranges = find_four_pose_ranges(cleaned_arr[:, :, 3])
    if len(ranges) != 4:
        raise RuntimeError(f'{char_id}: expected 4 pose cuts, got {ranges}')

    sheet_h, sheet_w, _ = cleaned_arr.shape
    raw_poses = {}
    for col_idx, (x0, x1) in enumerate(ranges):
        direction = cfg['input_order'][col_idx]
        pose_slice = cleaned_arr[:, x0:x1, :].copy()
        touch_left = (col_idx > 0 and ranges[col_idx - 1][1] == x0)
        touch_right = (col_idx < 3 and ranges[col_idx + 1][0] == x1)
        pose_slice = strip_seam_specks(pose_slice, touch_left, touch_right)
        if col_idx == 3 and char_id in ('freya', 'kael', 'nova', 'vlad', 'morwen', 'ragnar', 'vance', 'sylvan'):
            pose_slice = repair_col3_corner_watermark(pose_slice, x0, sheet_w, char_id)
        raw_poses[direction] = tight_crop_rgba(pose_slice)

    canonical_poses = [raw_poses[d] for d in CANONICAL_ORDER]
    frame_w = max(p.width for p in canonical_poses) + 4
    frame_h = max(p.height for p in canonical_poses) + 4

    sheet = Image.new('RGBA', (frame_w * 4, frame_h), (0, 0, 0, 0))
    for i, pose in enumerate(canonical_poses):
        dx = i * frame_w + (frame_w - pose.width) // 2
        dy = frame_h - 2 - pose.height  # Exact bottom-center alignment (2px margin)
        sheet.paste(pose, (dx, dy), pose)

    os.makedirs(out_dir, exist_ok=True)
    sheet_name = f'{char_id}_sheet.png'
    portrait_name = f'{char_id}.png'
    sheet_path = os.path.join(out_dir, sheet_name)
    portrait_path = os.path.join(out_dir, portrait_name)

    sheet.save(sheet_path, 'PNG', optimize=True)

    front = canonical_poses[0]
    portrait = Image.new('RGBA', (front.width + 4, front.height + 4), (0, 0, 0, 0))
    portrait.paste(front, (2, 2), front)
    portrait.save(portrait_path, 'PNG', optimize=True)

    return {
        'id': char_id,
        'sourceFile': os.path.basename(src_path),
        'inputOrder': cfg['input_order'],
        'bgSampledRgb': [int(v) for v in bg_rgb],
        'cutRanges': ranges,
        'sheet': f'assets/heroes/{sheet_name}',
        'portrait': f'assets/heroes/{portrait_name}',
        'frameWidth': int(frame_w),
        'frameHeight': int(frame_h),
        'sheetWidth': int(sheet.width),
        'sheetHeight': int(sheet.height),
        'cols': 4,
        'directions': CANONICAL_ORDER,
        'hasBakedShadow': bool(cfg['has_baked_shadow']),
    }


def main():
    parser = argparse.ArgumentParser(description='Process all 12 Aetheria Chronicles hero 4-direction sheets.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional folder(s) containing raw hero images')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/heroes directory')
    args = parser.parse_args()

    metadata = {}
    print(f'{"ID":<8} | {"Source":<33} | {"Input Order":<26} | {"Frame (WxH)":<11} | {"Shadow":<6} | Cut Ranges')
    print('-' * 124)
    for char_id, cfg in CHAR_CONFIG.items():
        info = process_character(char_id, cfg, args.input_dir, args.output_dir)
        metadata[char_id] = {
            'sheet': info['sheet'],
            'portrait': info['portrait'],
            'frameWidth': info['frameWidth'],
            'frameHeight': info['frameHeight'],
            'cols': info['cols'],
            'directions': info['directions'],
            'hasBakedShadow': info['hasBakedShadow'],
        }
        order_str = ','.join(info['inputOrder'])
        dim_str = f"{info['frameWidth']}x{info['frameHeight']}"
        print(f"{char_id:<8} | {info['sourceFile']:<33} | [{order_str}]".ljust(73) +
              f" | {dim_str:<11} | {str(info['hasBakedShadow']):<6} | {info['cutRanges']}")

    meta_path = os.path.join(args.output_dir, 'characters_sprites.json')
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)
    print(f'\nSaved {len(metadata)} hero sheets + portraits + metadata -> {meta_path}')


if __name__ == '__main__':
    main()
