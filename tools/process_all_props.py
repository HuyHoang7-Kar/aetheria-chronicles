#!/usr/bin/env python3
"""
Split, clean, remove Gemini star watermarks, and normalize all 32 2D pixel-art environment/dungeon/hub
props for Aetheria Chronicles from 6 verified source sheets into assets/props/<id>.png and
assets/props/props_sprites.json.

Explicitly SKIPS old duplicate:
  nova_drone,mushroom,hydra_nest,goblin_war_drum,devil_shrine,cursed_monolith_2.jpg
  (media_1796568280655_29072440.jpg)

Verified 6 Source Sheets -> 32 Props:
  File A (1024x686, 5 props — Row 0: 3, Row 1: 2):
    R0: boss_ritual_ch7, cactus, campfire
    R1: coop_board, crystal
  File B (1024x764, 2x3 = 6 props — true pixelated goblin_war_drum):
    R0: nova_drone, mushroom, hydra_nest
    R1: goblin_war_drum, devil_shrine, cursed_monolith
  File C (1024x764, 2x3 = 6 props):
    R0: ancient_stele, arena_ice_crystal, arena_pillar
    R1: blood_altar, bone_dragon_nest, boss_ritual_ch1
  File D (1024x1024, 2x2 = 4 props):
    R0: boss_ritual_ch2, boss_ritual_ch3
    R1: boss_ritual_ch4, boss_ritual_ch5
  File E (1024x764, 2x3 = 6 props):
    R0: scorpion_nest, rock, quest_board
    R1: portal_open, portal_locked, pinetree
  File F (1024x764, 2x3 taking 5 props — skips Col 2 duplicate sea_brazier):
    R0: waypoint_hub, tree, treasure_chest
    R1: stalker_totem, sea_brazier

Key guarantees:
  - Pure Pillow + bytearray (works seamlessly with or without NumPy).
  - Row-first -> Column-second splitting via vertical projection valley (never drops floating sparks,
    flames, crystal shards, or detached goblin drum bones).
  - Separates File F Row 0 tree <-> treasure_chest cleanly at exact vertical valley (x ~ 2/3 width)
    and handles File E Row 0 slight overhangs without clipping a single pixel.
  - 2-layer smart RGBA transparency:
    1) Edge-connected BFS flood-fill (near-white R,G,B >= 235)
    2) Targeted enclosed cavity clearing ONLY for campfire inner stone ring & lower board legs
       (100% protecting pinetree snow, bones, quest/coop papers, bright crystal/portal cores).
  - Calibrated D4-symmetric inverse alpha-unblending removes bottom-right Gemini star watermarks
    on crystal, cursed_monolith (both stars), boss_ritual_ch1, and pinetree without punching holes.
  - Tight auto-crop (+2px padding) preserving exact natural aspectRatio, max_dim <= 256px (NEAREST).
  - Exports assets/props/props_sprites.json (width, height, aspectRatio, source, row, col).
"""
import argparse
import json
import os
from collections import deque
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'props')
DEFAULT_UPLOAD_DIR = (
    '/home/phunghuyhoang_20233414/.gemini/antigravity/brain/'
    'd4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded'
)
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'props'),
    os.path.join(REPO_ROOT, 'raw_assets', 'props'),
    DEFAULT_UPLOAD_DIR,
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')
MAX_OUTPUT_DIM = 256

SKIP_FILES_EXACT = {
    'nova_drone,mushroom,hydra_nest,goblin_war_drum,devil_shrine,cursed_monolith_2.jpg',
    'media_1796568280655_29072440.jpg',
}

SHEET_SPECS = [
    {
        'key': 'FileA',
        'stems': ['Gemini_Generated_Image_8rxb8p8rxb8p8rxb'],
        'upload_file': 'media_1796568281136_5e1aebcd.png',
        'rows': [
            ['boss_ritual_ch7', 'cactus', 'campfire'],
            [None, 'coop_board', 'crystal'],  # Row 1 has 2 items sitting in Col 1 & Col 2
        ],
        'watermarks': [(980, 641, 24, 0.500)],
    },
    {
        'key': 'FileB',
        'stems': ['Gemini_Generated_Image_8rxb8p8rxb8p8rxb (1)'],
        'upload_file': 'media_1796568281133_a7c47347.jpg',
        'rows': [
            ['nova_drone', 'mushroom', 'hydra_nest'],
            ['goblin_war_drum', 'devil_shrine', 'cursed_monolith'],
        ],
        'watermarks': [(921, 662, 24, 0.315), (975, 715, 24, 0.500)],
    },
    {
        'key': 'FileC',
        'stems': ['Gemini_Generated_Image_fubuslfubuslfubu'],
        'upload_file': 'media_1796568281146_c93bbdb1.jpg',
        'rows': [
            ['ancient_stele', 'arena_ice_crystal', 'arena_pillar'],
            ['blood_altar', 'bone_dragon_nest', 'boss_ritual_ch1'],
        ],
        'watermarks': [(921, 662, 24, 0.320)],
    },
    {
        'key': 'FileD',
        'stems': ['Gemini_Generated_Image_fubuslfubuslfubu (1)'],
        'upload_file': 'media_1796568281160_3498790f.jpg',
        'rows': [
            ['boss_ritual_ch2', 'boss_ritual_ch3'],
            ['boss_ritual_ch4', 'boss_ritual_ch5'],
        ],
        'watermarks': [],  # star lies completely outside sprite in pure white corner
    },
    {
        'key': 'FileE',
        'stems': ['scorpion_nest,rock,quest_board,portal_open,portal_locked,pinetree'],
        'upload_file': 'media_1796568280661_151c90b7.jpg',
        'rows': [
            ['scorpion_nest', 'rock', 'quest_board'],
            ['portal_open', 'portal_locked', 'pinetree'],
        ],
        'watermarks': [(921, 662, 24, 0.315)],
    },
    {
        'key': 'FileF',
        'stems': ['waypoint_hub,tree,treasure_chest,stalker_totem,sea_brazier'],
        'upload_file': 'media_1796568280667_0a0d27bd.jpg',
        'rows': [
            ['waypoint_hub', 'tree', 'treasure_chest'],
            ['stalker_totem', 'sea_brazier', None],  # Skip Col 2 duplicate sea_brazier with watermark!
        ],
        'watermarks': [],  # Col 2 is discarded completely
    },
]


def resolve_source_path(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    stems_low = [s.lower() for s in spec['stems']]
    for d in dirs:
        try:
            entries = sorted(os.listdir(d))
        except OSError:
            continue
        for ent in entries:
            if ent.lower() in SKIP_FILES_EXACT:
                continue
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


def calibrate_gemini_star_mask(loaded: dict[str, Image.Image]) -> list[list[float]]:
    """
    Calibrate D4-symmetric normalized shape mask M[dy][dx] in [0.0, 1.0] for the 4-point Gemini star
    (R=24) using dark navy stone in FileB (both 0.315 inner and 0.500 outer stars) and dark pine foliage
    in FileE (0.315 inner star).
    """
    R = 24
    sz = 2 * R + 1
    mask = [[0.0] * sz for _ in range(sz)]

    im_b = loaded.get('FileB')
    im_e = loaded.get('FileE')
    px_b = im_b.load() if (im_b and im_b.size == (1024, 764)) else None
    px_e = im_e.load() if (im_e and im_e.size == (1024, 764)) else None

    if px_b or px_e:
        for dy in range(R + 1):
            for dx in range(dy, R + 1):
                samples = []
                pts = {
                    (dx, dy), (-dx, dy), (dx, -dy), (-dx, -dy),
                    (dy, dx), (-dy, dx), (dy, -dx), (-dy, -dx),
                }
                for ox, oy in pts:
                    if px_b:
                        r, g, b = px_b[921 + ox, 662 + oy]
                        if r < 150 and g < 150 and b < 185 and (b - r) >= 8 and abs(r - g) <= 8:
                            samples.append(max(0.0, min(1.0, ((r - 22.0) / 233.0) / 0.315)))
                        r2, g2, b2 = px_b[975 + ox, 715 + oy]
                        if r2 < 185 and g2 < 185 and b2 < 205 and (b2 - r2) >= 6 and abs(r2 - g2) <= 8:
                            samples.append(max(0.0, min(1.0, ((r2 - 24.0) / 231.0) / 0.500)))
                    if px_e:
                        r, g, b = px_e[921 + ox, 662 + oy]
                        if g > r + 20 and r < 140 and g < 165 and b < 170:
                            samples.append(max(0.0, min(1.0, ((r - 13.0) / 242.0) / 0.315)))
                val = 0.0
                if samples:
                    samples.sort()
                    val = samples[len(samples) // 2]
                if val < 0.04:
                    val = 0.0
                elif val > 0.94:
                    val = 1.0
                for ox, oy in pts:
                    mask[R + oy][R + ox] = val
    else:
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                d = (abs(dx) / (R * 0.96) + 1e-6) ** 0.56 + (abs(dy) / (R * 0.96) + 1e-6) ** 0.56
                if d < 1.0:
                    mask[R + dy][R + dx] = 1.0
    return mask


def remove_gemini_star(
    im_rgb: Image.Image,
    cx: int,
    cy: int,
    R: int,
    star_mask: list[list[float]],
    peak_alpha: float,
    clear_bg_tail: bool = False,
) -> Image.Image:
    """
    Inverse alpha-unblend a 4-point white Gemini watermark using calibrated shape mask * peak_alpha,
    then snap the 1px anti-aliased silhouette seam onto surrounding clean pixel-art block colors.
    """
    out = im_rgb.copy()
    px = out.load()
    w, h = out.size

    # Pass 1: exact inverse alpha-unblend
    seam_pts = []
    for dy in range(-R, R + 1):
        y = cy + dy
        if not (0 <= y < h):
            continue
        row = star_mask[R + dy]
        for dx in range(-R, R + 1):
            m = row[R + dx]
            if m <= 0.0:
                continue
            x = cx + dx
            if not (0 <= x < w):
                continue
            r, g, b = px[x, y]
            if r >= 246 and g >= 246 and b >= 246:
                continue
            if clear_bg_tail and r >= 185 and g >= 185 and b >= 185 and (max(r, g, b) - min(r, g, b)) <= 16:
                px[x, y] = (255, 255, 255)
                continue
            a = m * peak_alpha
            denom = 1.0 - a
            nr = int(round((r - 255.0 * a) / denom))
            ng = int(round((g - 255.0 * a) / denom))
            nb = int(round((b - 255.0 * a) / denom))
            px[x, y] = (
                0 if nr < 0 else 255 if nr > 255 else nr,
                0 if ng < 0 else 255 if ng > 255 else ng,
                0 if nb < 0 else 255 if nb > 255 else nb,
            )

    # Identify exact 1px contour band around the star edge (including 1px outside/inside transition for JPEG ringing)
    sz = 2 * R + 1
    in_seam = [[False] * sz for _ in range(sz)]
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            m = star_mask[R + dy][R + dx]
            if 0.0 < m < 1.0:
                in_seam[R + dy][R + dx] = True
            else:
                # Check if adjacent to a mask transition (m==0 next to m>0 or m==1 next to m<1)
                for oy, ox in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = R + dy + oy, R + dx + ox
                    if 0 <= ny < sz and 0 <= nx < sz:
                        nm = star_mask[ny][nx]
                        if (m == 0.0 and nm > 0.05) or (m == 1.0 and nm < 0.95):
                            in_seam[R + dy][R + dx] = True
                            break

    # Pass 2: snap 1px contour seam pixels to nearest clean (non-seam) neighbor color in 5x5 window
    orig_px = out.copy().load()
    for dy in range(-R, R + 1):
        y = cy + dy
        if not (0 <= y < h):
            continue
        for dx in range(-R, R + 1):
            if not in_seam[R + dy][R + dx]:
                continue
            x = cx + dx
            if not (0 <= x < w):
                continue
            cur = orig_px[x, y]
            if cur[0] >= 246 and cur[1] >= 246 and cur[2] >= 246:
                continue
            cands = []
            for oy in range(-2, 3):
                ny = y + oy
                my = R + dy + oy
                if not (0 <= ny < h):
                    continue
                for ox in range(-2, 3):
                    nx = x + ox
                    mx = R + dx + ox
                    if not (0 <= nx < w):
                        continue
                    if 0 <= my < sz and 0 <= mx < sz and in_seam[my][mx]:
                        continue
                    c = orig_px[nx, ny]
                    # Avoid pulling white background into dark outline
                    if c[0] >= 244 and c[1] >= 244 and c[2] >= 244:
                        continue
                    cands.append(c)
            if cands:
                # Pick candidate color with closest Euclidean distance to unblended cur (preserves sharp pixel-art block edges!)
                best = min(
                    cands,
                    key=lambda c: (c[0] - cur[0]) ** 2 + (c[1] - cur[1]) ** 2 + (c[2] - cur[2]) ** 2,
                )
                px[x, y] = best
    return out


def is_near_white(r: int, g: int, b: int, thr: int = 235, max_chroma: int = 22) -> bool:
    return r >= thr and g >= thr and b >= thr and (max(r, g, b) - min(r, g, b)) <= max_chroma


def edge_flood_bg_mask(im_rgb: Image.Image, thr: int = 235, max_chroma: int = 22) -> bytearray:
    w, h = im_rgb.size
    px = im_rgb.load()
    bg = bytearray(w * h)
    q = deque()

    def seed(x: int, y: int):
        idx = y * w + x
        if bg[idx]:
            return
        if is_near_white(*px[x, y], thr, max_chroma):
            bg[idx] = 1
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not bg[nidx] and is_near_white(*px[nx, ny], thr, max_chroma):
                    bg[nidx] = 1
                    q.append((nx, ny))
    return bg


def clear_enclosed_cavities(
    im_rgb: Image.Image,
    bg: bytearray,
    *,
    thr: int = 234,
    max_chroma: int = 22,
    min_area: int = 12,
    min_y_ratio: float = 0.0,
    max_y_ratio: float = 1.0,
    include_rects: list[tuple[float, float, float, float]] | None = None,
) -> int:
    """Clear verified enclosed pure-white background cavities inside specific prop regions only."""
    w, h = im_rgb.size
    px = im_rgb.load()
    vis = bytearray(w * h)
    cleared = 0
    y0 = int(h * min_y_ratio)
    y1 = int(h * max_y_ratio)

    for y in range(y0, y1):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if bg[idx] or vis[idx]:
                continue
            if not is_near_white(*px[x, y], thr, max_chroma):
                continue
            comp = [(x, y)]
            vis[idx] = 1
            q = deque([(x, y)])
            minx = maxx = x
            miny = maxy = y
            while q:
                cx, cy = q.popleft()
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not bg[nidx] and not vis[nidx] and is_near_white(*px[nx, ny], thr, max_chroma):
                            vis[nidx] = 1
                            comp.append((nx, ny))
                            q.append((nx, ny))
                            if nx < minx: minx = nx
                            if nx > maxx: maxx = nx
                            if ny < miny: miny = ny
                            if ny > maxy: maxy = ny
            if len(comp) < min_area:
                continue
            rcx = (minx + maxx) * 0.5 / w
            rcy = (miny + maxy) * 0.5 / h
            if include_rects:
                if not any(rx0 <= rcx <= rx1 and ry0 <= rcy <= ry1 for rx0, ry0, rx1, ry1 in include_rects):
                    continue
            for cx, cy in comp:
                bg[cy * w + cx] = 1
            cleared += 1
    return cleared


def defringe_1px(im_rgb: Image.Image, bg: bytearray, thr: int = 212, max_chroma: int = 28) -> int:
    """Strip 1px semi-white JPEG halo pixels strictly bordering transparent background & dark outlines."""
    w, h = im_rgb.size
    px = im_rgb.load()
    to_clear = []
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if bg[idx]:
                continue
            adj_bg = (
                (x > 0 and bg[idx - 1])
                or (x + 1 < w and bg[idx + 1])
                or (y > 0 and bg[idx - w])
                or (y + 1 < h and bg[idx + w])
            )
            if not adj_bg:
                continue
            r, g, b = px[x, y]
            if r >= thr and g >= thr and b >= thr and (max(r, g, b) - min(r, g, b)) <= max_chroma:
                has_dark = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not bg[ny * w + nx]:
                        if max(px[nx, ny]) < 125:
                            has_dark = True
                            break
                if has_dark:
                    to_clear.append(idx)
    for idx in to_clear:
        bg[idx] = 1
    return len(to_clear)


def find_row_split(im_rgb: Image.Image) -> int:
    w, h = im_rgb.size
    px = im_rgb.load()
    lo, hi = int(h * 0.38), int(h * 0.62)
    best_y, best_cnt = h // 2, w + 1
    for y in range(lo, hi):
        cnt = sum(1 for x in range(w) if min(px[x, y]) < 235)
        if cnt < best_cnt:
            best_cnt = cnt
            best_y = y
    return best_y


def find_col_splits(row_im: Image.Image, ncols: int) -> list[int]:
    """Find minimum vertical-projection valley X cut(s) between columns."""
    w, h = row_im.size
    px = row_im.load()
    splits = []
    for k in range(1, ncols):
        center = int(w * k / ncols)
        lo = max(1, center - int(w * 0.08))
        hi = min(w - 1, center + int(w * 0.08))
        # Find minimum non-white pixel density; tie-break by closest to middle of zero-valley
        counts = [(x, sum(1 for y in range(h) if min(px[x, y]) < 235)) for x in range(lo, hi)]
        min_c = min(c for _, c in counts)
        best_xs = [x for x, c in counts if c == min_c]
        splits.append(best_xs[len(best_xs) // 2])
    return splits


def split_row_into_cells(sheet_key: str, row_idx: int, row_im: Image.Image, col_ids: list[str | None]) -> list[tuple[int, str, Image.Image]]:
    """
    Split a horizontal row strip cleanly into cells along vertical projection valleys.
    Includes exact Y-aware seam handling for FileE Row 0 slight diagonal overhang so zero pixels clip!
    """
    w, h = row_im.size
    ncols = len(col_ids)

    # Special Y-aware clean split for FileE Row 0 (scorpion_nest root tip at y~250, quest_board roof eave at y~85)
    if sheet_key == 'FileE' and row_idx == 0:
        px = row_im.load()
        out_cells = []
        for ci, pid in enumerate(col_ids):
            if not pid:
                continue
            cell = Image.new('RGB', (w, h), (255, 255, 255))
            dpx = cell.load()
            minx, maxx = w, 0
            for y in range(h):
                s1 = 363 if y <= 253 else 362
                s2 = 694 if y < 150 else 697
                x0 = 0 if ci == 0 else (s1 if ci == 1 else s2)
                x1 = s1 if ci == 0 else (s2 if ci == 1 else w)
                for x in range(x0, x1):
                    c = px[x, y]
                    if min(c) < 252:
                        dpx[x, y] = c
                        if x < minx: minx = x
                        if x > maxx: maxx = x
            x0c = max(0, minx - 4)
            x1c = min(w, maxx + 5)
            out_cells.append((ci, pid, cell.crop((x0c, 0, x1c, h))))
        return out_cells

    splits = find_col_splits(row_im, ncols)
    bounds = [0] + splits + [w]
    out_cells = []
    for ci, pid in enumerate(col_ids):
        if not pid:
            continue
        x0, x1 = bounds[ci], bounds[ci + 1]
        # Pad 4px white margin on left/right so edge BFS enters cleanly around cut boundary (e.g. FileF tree/chest)
        sub = row_im.crop((x0, 0, x1, h))
        padded = Image.new('RGB', (sub.width + 8, sub.height + 8), (255, 255, 255))
        padded.paste(sub, (4, 4))
        out_cells.append((ci, pid, padded))
    return out_cells


# Targeted cavity clearing configs ONLY where background leaks inside enclosed dark outlines
PROP_CAVITY_CFGS = {
    'campfire': {
        # Clear pure-white ground gap inside the outer stone ring around the burning logs
        'thr': 234, 'max_chroma': 20, 'min_area': 16, 'min_y_ratio': 0.38, 'max_y_ratio': 0.90,
        'include_rects': [(0.12, 0.42, 0.88, 0.88)],
    },
    'coop_board': {
        # Clear background gap under bottom wooden legs ONLY (100% protect white paper notes above y=0.78!)
        'thr': 234, 'max_chroma': 20, 'min_area': 16, 'min_y_ratio': 0.78, 'max_y_ratio': 1.0,
    },
    'quest_board': {
        # Clear pure-white open slit under roof eave AND background gap under bottom wooden legs
        # (100% protect warm cream/yellow paper notes between y=0.36..0.75!)
        'thr': 240, 'max_chroma': 14, 'min_area': 16, 'min_y_ratio': 0.16, 'max_y_ratio': 1.0,
        'include_rects': [(0.12, 0.18, 0.88, 0.34), (0.0, 0.76, 1.0, 1.0)],
    },
    'goblin_war_drum': {
        # Clear tiny white gap between crossed detached bones & drum pegs (protect solid white bone shafts!)
        'thr': 242, 'max_chroma': 12, 'min_area': 12, 'min_y_ratio': 0.72, 'max_y_ratio': 0.96,
        'include_rects': [(0.55, 0.74, 0.78, 0.88)],
    },
    'hydra_nest': {
        # Clear white gap between upper stone rim and snake coil on the left
        'thr': 234, 'max_chroma': 20, 'min_area': 10, 'min_y_ratio': 0.20, 'max_y_ratio': 0.52,
        'include_rects': [(0.05, 0.20, 0.48, 0.52)],
    },
    'blood_altar': {
        # Clear enclosed white gap behind left wolf jaw/neck (area ~31) while keeping smaller wolf fangs
        'thr': 234, 'max_chroma': 20, 'min_area': 25, 'min_y_ratio': 0.34, 'max_y_ratio': 0.58,
        'include_rects': [(0.05, 0.34, 0.30, 0.58)],
    },
    'boss_ritual_ch2': {
        # Clear pure-white ground pockets trapped between twisted glowing roots (green magic has high chroma)
        'thr': 234, 'max_chroma': 20, 'min_area': 6, 'min_y_ratio': 0.62, 'max_y_ratio': 0.96,
    },
    'tree': {
        # Clear enclosed white gaps between branches and lower roots (foliage/bark has high chroma)
        'thr': 234, 'max_chroma': 20, 'min_area': 6, 'min_y_ratio': 0.45, 'max_y_ratio': 0.98,
    },
    'stalker_totem': {
        # Clear white hole trapped inside the tattered red left cloak wing
        'thr': 234, 'max_chroma': 20, 'min_area': 8, 'min_y_ratio': 0.52, 'max_y_ratio': 0.82,
        'include_rects': [(0.05, 0.52, 0.45, 0.82)],
    },
}


def build_rgba_cropped(im_rgb: Image.Image, bg: bytearray, max_dim: int = MAX_OUTPUT_DIM, pad: int = 2) -> Image.Image:
    w, h = im_rgb.size
    px = im_rgb.load()
    rgba = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    opx = rgba.load()
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        row = y * w
        for x in range(w):
            if not bg[row + x]:
                r, g, b = px[x, y]
                opx[x, y] = (r, g, b, 255)
                if x < minx: minx = x
                if x > maxx: maxx = x
                if y < miny: miny = y
                if y > maxy: maxy = y
    if maxx < minx:
        raise RuntimeError('Empty foreground after background removal!')

    cropped = rgba.crop((minx, miny, maxx + 1, maxy + 1))
    cw, ch = cropped.size
    if max(cw, ch) > max_dim:
        scale = max_dim / max(cw, ch)
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        cropped = cropped.resize((nw, nh), Image.NEAREST)
        cw, ch = cropped.size

    out = Image.new('RGBA', (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad))
    return out


def build_preview(results: dict[str, Image.Image], preview_path: str):
    keys = list(results.keys())
    cols = 8
    rows = (len(keys) + cols - 1) // cols
    cw, ch = 170, 190
    sheet = Image.new('RGB', (cols * cw, rows * ch), (34, 42, 38))
    dr = ImageDraw.Draw(sheet)
    for idx, k in enumerate(keys):
        im = results[k]
        r, c = divmod(idx, cols)
        ox, oy = c * cw, r * ch
        for by in range(24, ch - 6, 10):
            for bx in range(6, cw - 6, 10):
                col = (48, 56, 52) if (((bx // 10) + (by // 10)) % 2 == 0) else (62, 72, 66)
                dr.rectangle((ox + bx, oy + by, ox + min(cw - 6, bx + 9), oy + min(ch - 6, by + 9)), fill=col)
        disp = im.copy()
        disp.thumbnail((cw - 16, ch - 34), Image.NEAREST)
        px = ox + (cw - disp.width) // 2
        py = oy + 24 + (ch - 30 - disp.height) // 2
        sheet.paste(disp, (px, py), disp)
        dr.text((ox + 6, oy + 4), k[:18], fill=(255, 255, 255))
    sheet.save(preview_path)


def main():
    ap = argparse.ArgumentParser(description='Process all 32 2D pixel-art props into assets/props/*.png + props_sprites.json.')
    ap.add_argument('--src', action='append', default=[], help='Additional source folder(s)')
    ap.add_argument('--out', default=DEFAULT_OUTPUT_DIR, help='Output directory (default: assets/props)')
    ap.add_argument('--preview', default='', help='Optional 32-prop contact sheet PNG path')
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    loaded = {}
    for spec in SHEET_SPECS:
        path = resolve_source_path(spec, args.src)
        if not path:
            raise FileNotFoundError(f"Missing source sheet for {spec['key']} ({spec['stems']})")
        loaded[spec['key']] = Image.open(path).convert('RGB')
        print(f"Loaded {spec['key']:6s} <- {os.path.basename(path)} {loaded[spec['key']].size}")

    star_mask = calibrate_gemini_star_mask(loaded)

    meta_out = {}
    results = {}
    print('\nExported 32 pixel-art props:')
    for spec in SHEET_SPECS:
        key = spec['key']
        im = loaded[key]
        for (cx, cy, R, peak) in spec['watermarks']:
            im = remove_gemini_star(im, cx, cy, R, star_mask, peak, clear_bg_tail=(key == 'FileA'))
        row_split = find_row_split(im)
        row_slices = [im.crop((0, 0, im.width, row_split)), im.crop((0, row_split, im.width, im.height))]

        for r_idx, col_ids in enumerate(spec['rows']):
            cells = split_row_into_cells(key, r_idx, row_slices[r_idx], col_ids)
            for c_idx, pid, cell_rgb in cells:
                bg = edge_flood_bg_mask(cell_rgb, thr=235, max_chroma=22)
                cav_cleared = 0
                if pid in PROP_CAVITY_CFGS:
                    cav_cleared = clear_enclosed_cavities(cell_rgb, bg, **PROP_CAVITY_CFGS[pid])
                defringed = defringe_1px(cell_rgb, bg, thr=212, max_chroma=28)
                out_im = build_rgba_cropped(cell_rgb, bg, max_dim=MAX_OUTPUT_DIM, pad=2)
                out_path = os.path.join(args.out, f'{pid}.png')
                out_im.save(out_path, optimize=True)
                results[pid] = out_im
                asp = round(out_im.width / max(1, out_im.height), 4)
                meta_out[pid] = {
                    'file': f'assets/props/{pid}.png',
                    'width': out_im.width,
                    'height': out_im.height,
                    'aspectRatio': asp,
                    'source': key,
                    'row': r_idx,
                    'col': c_idx,
                    'pixelArtReady': True,
                }
                print(
                    f"  {pid:20s} {key} (H{r_idx},C{c_idx}) -> {out_im.width:3d}x{out_im.height:<3d} "
                    f"aspect={asp:.4f} cav={cav_cleared} defringe={defringed}"
                )

    assert len(results) == 32, f'Expected 32 processed props, got {len(results)}'

    # Include any pre-existing manifest prop not in the 32-prop batch (e.g. boss_ritual_ch6.png) so JSON is 100% complete
    for fn in sorted(os.listdir(args.out)):
        if fn.endswith('.png'):
            pid = fn[:-4]
            if pid not in meta_out:
                with Image.open(os.path.join(args.out, fn)) as ex_im:
                    meta_out[pid] = {
                        'file': f'assets/props/{fn}',
                        'width': ex_im.width,
                        'height': ex_im.height,
                        'aspectRatio': round(ex_im.width / max(1, ex_im.height), 4),
                        'source': 'existing',
                        'pixelArtReady': True,
                    }

    json_path = os.path.join(args.out, 'props_sprites.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(meta_out, f, indent=2, ensure_ascii=False)
    print(f'\nWrote {json_path} ({len(meta_out)} total entries: 32 newly processed + {len(meta_out) - 32} existing)')

    if args.preview:
        build_preview(results, args.preview)
        print(f'Saved 32-prop preview -> {args.preview}')


if __name__ == '__main__':
    main()
