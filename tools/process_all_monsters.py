#!/usr/bin/env python3
"""
Split, clean, remove bottom-right Gemini star watermark, and normalize all 29 2D pixel-art
monster sprites for Aetheria Chronicles from 5 multi-monster sheets + 1 single sprite into
assets/mobs/<id>.png and assets/mobs/monsters_sprites.json.

Verified 29-monster mapping:
  quai_2 (2x3 = 6):
    Row 0: turret, toxic_flower_turret, swamp_crab
    Row 1: skeleton, skeleton_ally, lich  (NEW Ch.4 ranged mage!)
  quai_3 (2x3 = 6):
    Row 0: scorpion, scarab, lizardman
    Row 1: ice_troll, ice_mage, ice_golem
  quai_4 (2x3 = 6):
    Row 0: golem, goblin, goblin_club
    Row 1: goblin_caravan, goblin_archer, fire_lizard
  quai_5 (2x2 = 4):
    Row 0: fire_golem, desert_mage
    Row 1: desert_assassin, bat
  slime_pixel (2x3 = 6):
    Row 0: slime, slime_toxic, slime_ice
    Row 1: slime_grass, slime_fire, slime_blood
  voidknight (1x1 = 1):
    Row 0: voidknight

Key guarantees:
- Pure Pillow (runs seamlessly with or without NumPy).
- Removes the subtle bottom-right 4-point Gemini star watermark on 1024x764 sheets
  (lich, ice_golem, fire_lizard, bat) via calibrated D4-symmetric inverse alpha-unblending.
- 2-layer smart RGBA transparency:
  1) Edge-connected BFS outer flood-fill (R,G,B >= 235)
  2) Per-monster verified enclosed white cavity clearing (bow interior, cape holes, leg/arm/vine
     gaps) while 100% protecting skeleton bones, ice/snow trim, yeti fur, mummy wrappings,
     caravan goblin teeth, slime eyes & sparkles.
- Preserves floating bat magic aura wisps, fire slime embers, toxic bubbles, and caravan gold coins.
- Tight auto-crop (+2px padding) preserving natural aspect ratio (NEVER squashed to square!),
  max dimension <= 192px via Image.NEAREST.
- Exports assets/mobs/monsters_sprites.json with width, height, aspectRatio, defaultFacing.
"""
import argparse
import json
import os
from collections import deque
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'mobs')
DEFAULT_UPLOAD_DIR = (
    '/home/phunghuyhoang_20233414/.gemini/antigravity/brain/'
    'd4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded'
)
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'mobs'),
    os.path.join(REPO_ROOT, 'assets_new', 'monsters'),
    os.path.join(REPO_ROOT, 'raw_assets', 'mobs'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    DEFAULT_UPLOAD_DIR,
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')
MAX_OUTPUT_DIM = 192

SHEET_SPECS = [
    {
        'key': 'quai_2',
        'stems': ['quai_2'],
        'upload_file': 'media_1796561068068_10610d69.jpg',
        'rows': [
            ['turret', 'toxic_flower_turret', 'swamp_crab'],
            ['skeleton', 'skeleton_ally', 'lich'],
        ],
    },
    {
        'key': 'quai_3',
        'stems': ['quai_3'],
        'upload_file': 'media_1796561068089_41e6544a.jpg',
        'rows': [
            ['scorpion', 'scarab', 'lizardman'],
            ['ice_troll', 'ice_mage', 'ice_golem'],
        ],
    },
    {
        'key': 'quai_4',
        'stems': ['quai_4'],
        'upload_file': 'media_1796561068082_49d9059e.jpg',
        'rows': [
            ['golem', 'goblin', 'goblin_club'],
            ['goblin_caravan', 'goblin_archer', 'fire_lizard'],
        ],
    },
    {
        'key': 'quai_5',
        'stems': ['quai_5'],
        'upload_file': 'media_1796561068072_49a1f1b4.jpg',
        'rows': [
            ['fire_golem', 'desert_mage'],
            ['desert_assassin', 'bat'],
        ],
    },
    {
        'key': 'slime_pixel',
        'stems': ['slime_pixel'],
        'upload_file': 'media_1796561068059_a369d2bd.jpg',
        'rows': [
            ['slime', 'slime_toxic', 'slime_ice'],
            ['slime_grass', 'slime_fire', 'slime_blood'],
        ],
    },
    {
        'key': 'voidknight',
        'stems': ['voidknight'],
        'upload_file': 'media_1796561122027_d73ba17e.jpg',
        'rows': [
            ['voidknight'],
        ],
    },
]

# Verified native facing direction in source art ('left' or 'right')
DEFAULT_FACING = {
    'turret': 'right',
    'toxic_flower_turret': 'left',
    'swamp_crab': 'right',
    'skeleton': 'right',
    'skeleton_ally': 'right',
    'lich': 'right',
    'scorpion': 'right',
    'scarab': 'right',
    'lizardman': 'right',
    'ice_troll': 'right',
    'ice_mage': 'right',
    'ice_golem': 'right',
    'golem': 'right',
    'goblin': 'right',
    'goblin_club': 'right',
    'goblin_caravan': 'left',
    'goblin_archer': 'right',
    'fire_lizard': 'right',
    'fire_golem': 'right',
    'desert_mage': 'right',
    'desert_assassin': 'right',
    'bat': 'right',
    'slime': 'right',
    'slime_toxic': 'right',
    'slime_ice': 'right',
    'slime_grass': 'right',
    'slime_fire': 'right',
    'slime_blood': 'right',
    'voidknight': 'right',
}

# Verified Layer-2 enclosed white cavity rules (visually checked via diagnostic sheet).
# Any monster NOT listed here has cavity='none' (100% protects white eyes, teeth, fur, ice, bubbles).
CAVITY_RULES = {
    'toxic_flower_turret': {'min_area': 12,  'thr': 235},
    'swamp_crab':          {'min_area': 30,  'thr': 242},  # protects tiny cream eyes (<15px)
    'skeleton':            {'min_area': 30,  'thr': 238},  # bones are warm beige, pure white gaps >=248
    'skeleton_ally':       {'min_area': 25,  'thr': 238},
    'lich':                {'min_area': 25,  'thr': 238},
    'scorpion':            {'min_area': 20,  'thr': 238},
    'scarab':              {'min_area': 30,  'thr': 238},
    'lizardman':           {'min_area': 20,  'thr': 238},
    'ice_troll':           {'min_area': 45,  'thr': 245, 'min_y_ratio': 0.50},  # protects white fur & ice club
    'ice_mage':            {'min_area': 300, 'thr': 242},  # ONLY staff-robe gap (692px); protects snow trim!
    'ice_golem':           {'min_area': 300, 'thr': 242},  # ONLY left-arm gap (667px); protects ice shine!
    'golem':               {'min_area': 25,  'thr': 238},
    'goblin':              {'min_area': 40,  'thr': 238},
    'goblin_club':         {'min_area': 20,  'thr': 238},
    'goblin_archer':       {'min_area': 20,  'thr': 238},  # clears huge bowstring triangles cleanly
    'fire_golem':          {'min_area': 200, 'thr': 240},
    'desert_mage':         {'min_area': 20,  'thr': 238},  # clears gaps inside magic staff rings
    'bat':                 {'min_area': 20,  'thr': 238},  # clears gaps between wings & magic smoke wisps
    'voidknight':          {'min_area': 25,  'thr': 238},  # clears tattered cape holes & sword gap
}


def resolve_source_path(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    stems_low = [s.lower() for s in spec['stems']]
    for d in dirs:
        try:
            entries = sorted(os.listdir(d))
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


def calibrate_gemini_star_alpha(loaded: dict[str, Image.Image]):
    """
    Calibrate D4-symmetric alpha matte for the 4-point Gemini watermark centered at
    (cx=921, cy=662, R=24) on 1024x764 sheets using dark cloak pixels in quai_2 (Lich)
    and red-orange leg pixels in quai_4 (Fire Lizard).
    """
    cx, cy, R = 921, 662, 24
    sz = 2 * R + 1
    alpha = [[0.0] * sz for _ in range(sz)]

    im2 = loaded.get('quai_2')
    im4 = loaded.get('quai_4')
    px2 = im2.load() if (im2 and im2.size == (1024, 764)) else None
    px4 = im4.load() if (im4 and im4.size == (1024, 764)) else None

    if px2 or px4:
        for dy in range(R + 1):
            for dx in range(dy, R + 1):
                samples = []
                pts = {
                    (dx, dy), (-dx, dy), (dx, -dy), (-dx, -dy),
                    (dy, dx), (-dy, dx), (dy, -dx), (-dy, -dx),
                }
                for ox, oy in pts:
                    x, y = cx + ox, cy + oy
                    if px2:
                        r2, g2, b2 = px2[x, y]
                        # Lich dark purple-black robe has baseline ~(28, 22, 34)
                        if max(r2, g2, b2) < 165 and (max(r2, g2, b2) - min(r2, g2, b2)) < 28:
                            lum = (r2 + g2 + b2) / 3.0
                            samples.append(max(0.0, (lum - 28.0) / (255.0 - 28.0)))
                    if px4:
                        r4, g4, b4 = px4[x, y]
                        # Fire lizard red/brown body has low blue baseline ~10
                        if r4 > 140 and r4 > b4 + 70 and max(r4, g4, b4) < 245:
                            samples.append(max(0.0, (b4 - 10.0) / (255.0 - 10.0)))
                val = 0.0
                if samples:
                    samples.sort()
                    val = samples[len(samples) // 2]
                if val < 0.025:
                    val = 0.0
                val = min(0.42, val)
                for ox, oy in pts:
                    alpha[R + oy][R + ox] = val
    else:
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                d = (abs(dx) / (R * 0.96) + 1e-6) ** 0.56 + (abs(dy) / (R * 0.96) + 1e-6) ** 0.56
                v = max(0.0, min(0.38, (1.0 - d) * 0.95))
                alpha[R + dy][R + dx] = v if v >= 0.025 else 0.0

    return cx, cy, R, alpha


def remove_gemini_star_watermark(im: Image.Image, star_info) -> Image.Image:
    """Inverse alpha-unblending + subtle 1px rim stabilization on bottom-right Gemini star."""
    if im.size != (1024, 764):
        return im
    cx, cy, R, alpha = star_info
    out = im.copy()
    p = out.load()
    orig_p = im.load()

    for oy in range(-R, R + 1):
        for ox in range(-R, R + 1):
            a = alpha[R + oy][R + ox]
            if a <= 0.01:
                continue
            x, y = cx + ox, cy + oy
            r, g, b = orig_p[x, y]
            if min(r, g, b) >= 238:
                continue
            inv = 1.0 / (1.0 - a)
            p[x, y] = (
                max(0, min(255, int(round((r - a * 255.0) * inv)))),
                max(0, min(255, int(round((g - a * 255.0) * inv)))),
                max(0, min(255, int(round((b - a * 255.0) * inv)))),
            )

    snap = out.copy()
    sp = snap.load()
    for oy in range(-R + 1, R):
        for ox in range(-R + 1, R):
            a = alpha[R + oy][R + ox]
            if not (0.015 < a < 0.16):
                continue
            x, y = cx + ox, cy + oy
            r, g, b = sp[x, y]
            if min(r, g, b) >= 235:
                continue
            cands = []
            for ny in range(y - 2, y + 3):
                for nx in range(x - 2, x + 3):
                    ry, rx = ny - cy + R, nx - cx + R
                    if 0 <= ry < 2 * R + 1 and 0 <= rx < 2 * R + 1 and alpha[ry][rx] == 0.0:
                        nr, ng, nb = sp[nx, ny]
                        if min(nr, ng, nb) < 235:
                            dc = abs(nr - r) + abs(ng - g) + abs(nb - b)
                            if dc < 85:
                                cands.append((dc, (nr, ng, nb)))
            if cands:
                cands.sort(key=lambda t: t[0])
                cr, cg, cb = cands[0][1]
                p[x, y] = ((r + cr * 2) // 3, (g + cg * 2) // 3, (b + cb * 2) // 3)
    return out


def bfs_outer_white_mask(im: Image.Image, thr: int = 235) -> tuple[bytes, bytearray, int, int]:
    """Layer 1: edge-connected BFS flood-fill from all 4 outer borders for near-white pixels."""
    w, h = im.size
    px = im.tobytes()
    cand = bytearray(w * h)
    for i in range(w * h):
        p = i * 3
        if px[p] >= thr and px[p + 1] >= thr and px[p + 2] >= thr:
            cand[i] = 1
    bg = bytearray(w * h)
    q = deque()
    for x in range(w):
        if cand[x] and not bg[x]: bg[x] = 1; q.append(x)
        i2 = (h - 1) * w + x
        if cand[i2] and not bg[i2]: bg[i2] = 1; q.append(i2)
    for y in range(h):
        i1 = y * w
        if cand[i1] and not bg[i1]: bg[i1] = 1; q.append(i1)
        i2 = i1 + w - 1
        if cand[i2] and not bg[i2]: bg[i2] = 1; q.append(i2)
    while q:
        u = q.popleft()
        x = u % w; y = u // w
        if x > 0 and cand[u - 1] and not bg[u - 1]: bg[u - 1] = 1; q.append(u - 1)
        if x + 1 < w and cand[u + 1] and not bg[u + 1]: bg[u + 1] = 1; q.append(u + 1)
        if y > 0 and cand[u - w] and not bg[u - w]: bg[u - w] = 1; q.append(u - w)
        if y + 1 < h and cand[u + w] and not bg[u + w]: bg[u + w] = 1; q.append(u + w)
    return px, bg, w, h


def find_projection_spans(proj: list[int], expected: int) -> list[list[int]]:
    spans = []
    in_s = False; s = 0
    for i, v in enumerate(proj):
        if v > 0 and not in_s: in_s = True; s = i
        elif v == 0 and in_s: in_s = False; spans.append([s, i, sum(proj[s:i])])
    if in_s:
        spans.append([s, len(proj), sum(proj[s:])])
    while len(spans) > expected:
        best_i = min(range(len(spans) - 1), key=lambda i: spans[i + 1][0] - spans[i][1])
        spans[best_i][1] = spans[best_i + 1][1]
        spans[best_i][2] += spans[best_i + 1][2]
        spans.pop(best_i + 1)
    return spans


def extract_2d_components(bg: bytearray, w: int, h: int, x0=0, y0=0, x1=None, y1=None):
    if x1 is None: x1 = w
    if y1 is None: y1 = h
    rw, rh = x1 - x0, y1 - y0
    vis = bytearray(rw * rh)
    comps = []
    for ly in range(rh):
        gy = y0 + ly
        row_off = gy * w
        for lx in range(rw):
            li = ly * rw + lx
            if vis[li]:
                continue
            gx = x0 + lx
            if bg[row_off + gx]:
                continue
            vis[li] = 1
            q = deque([(lx, ly)])
            pts = []
            bx0 = bx1 = gx; by0 = by1 = gy
            sx = sy = 0
            while q:
                cx, cy = q.popleft()
                ggx, ggy = x0 + cx, y0 + cy
                pts.append((ggx, ggy))
                sx += ggx; sy += ggy
                if ggx < bx0: bx0 = ggx
                if ggx > bx1: bx1 = ggx
                if ggy < by0: by0 = ggy
                if ggy > by1: by1 = ggy
                if cx > 0:
                    ni = cy * rw + (cx - 1)
                    if not vis[ni] and not bg[ggy * w + (ggx - 1)]: vis[ni] = 1; q.append((cx - 1, cy))
                if cx + 1 < rw:
                    ni = cy * rw + (cx + 1)
                    if not vis[ni] and not bg[ggy * w + (ggx + 1)]: vis[ni] = 1; q.append((cx + 1, cy))
                if cy > 0:
                    ni = (cy - 1) * rw + cx
                    if not vis[ni] and not bg[(ggy - 1) * w + ggx]: vis[ni] = 1; q.append((cx, cy - 1))
                if cy + 1 < rh:
                    ni = (cy + 1) * rw + cx
                    if not vis[ni] and not bg[(ggy + 1) * w + ggx]: vis[ni] = 1; q.append((cx, cy + 1))
            n = len(pts)
            comps.append({'area': n, 'bbox': (bx0, by0, bx1, by1), 'cx': sx / n, 'cy': sy / n, 'pts': pts})
    comps.sort(key=lambda c: c['area'], reverse=True)
    return comps


def bbox_dist(b1, b2) -> float:
    dx = max(0, b1[0] - b2[2], b2[0] - b1[2])
    dy = max(0, b1[1] - b2[3], b2[1] - b1[3])
    return (dx * dx + dy * dy) ** 0.5


def build_rgba_from_points(px: bytes, w: int, pts: list[tuple[int, int]], pad: int = 2) -> Image.Image:
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)
    cw = (x1 - x0 + 1) + 2 * pad
    ch = (y1 - y0 + 1) + 2 * pad
    buf = bytearray(cw * ch * 4)
    for gx, gy in pts:
        src = (gy * w + gx) * 3
        dst = ((gy - y0 + pad) * cw + (gx - x0 + pad)) * 4
        buf[dst] = px[src]
        buf[dst + 1] = px[src + 1]
        buf[dst + 2] = px[src + 2]
        buf[dst + 3] = 255
    return Image.frombytes('RGBA', (cw, ch), bytes(buf))


def build_rgba_from_box(px: bytes, bg: bytearray, w: int, x0: int, y0: int, x1: int, y1: int, pad: int = 2) -> Image.Image:
    """Build tightly cropped RGBA from all foreground pixels in box [x0:x1, y0:y1] (keeps every floating wisp/ember!)."""
    pts = []
    for gy in range(y0, y1):
        off = gy * w
        for gx in range(x0, x1):
            if not bg[off + gx]:
                pts.append((gx, gy))
    return build_rgba_from_points(px, w, pts, pad=pad)


def split_sheet_monsters(spec: dict, im: Image.Image) -> list[tuple[str, int, int, Image.Image]]:
    """
    Split monster sheet using Y-axis -> X-axis projection, keeping ALL detached magic wisps,
    flames, bubbles, and coins intact, with exact verified seam handling for the 4 touching pairs.
    """
    px, bg, w, h = bfs_outer_white_mask(im, thr=235)
    key = spec['key']
    rows_spec = spec['rows']
    results = []

    if len(rows_spec) == 1 and len(rows_spec[0]) == 1:
        rgba = build_rgba_from_box(px, bg, w, 0, 0, w, h, pad=2)
        return [(rows_spec[0][0], 0, 0, rgba)]

    if key == 'quai_5':
        # Two cleanly separated columns (100px blank gap at x=481..581)!
        col_proj = [sum(1 for y in range(h) if not bg[y * w + x]) for x in range(w)]
        col_spans = find_projection_spans(col_proj, 2)
        assert len(col_spans) == 2, f"quai_5 expected 2 columns, got {len(col_spans)}"
        # Left column (fire_golem top, desert_assassin bottom): tiny 2px corner touch at y=395/396
        lx0, lx1, _ = col_spans[0]
        split_y = int(round(396 * h / 764.0))
        results.append((rows_spec[0][0], 0, 0, build_rgba_from_box(px, bg, w, lx0, 0, lx1, split_y, pad=2)))
        results.append((rows_spec[1][0], 1, 0, build_rgba_from_box(px, bg, w, lx0, split_y, lx1, h, pad=2)))
        # Right column (desert_mage top, bat bottom + 14 floating wisps): separate 2 main clusters & attach wisps to nearest!
        rx0, rx1, _ = col_spans[1]
        comps = [c for c in extract_2d_components(bg, w, h, rx0, 0, rx1, h) if c['area'] >= 5]
        mains = comps[:2]
        extras = comps[2:]
        for ex in extras:
            nearest = min(mains, key=lambda m: bbox_dist(ex['bbox'], m['bbox']))
            nearest['pts'].extend(ex['pts'])
        mains.sort(key=lambda m: m['cy'])
        results.append((rows_spec[0][1], 0, 1, build_rgba_from_points(px, w, mains[0]['pts'], pad=2)))
        results.append((rows_spec[1][1], 1, 1, build_rgba_from_points(px, w, mains[1]['pts'], pad=2)))
        results.sort(key=lambda t: (t[1], t[2]))
        return results

    # Standard Y-axis row separation first (quai_2, quai_3, quai_4, slime_pixel)
    row_proj = [sum(1 for x in range(w) if not bg[y * w + x]) for y in range(h)]
    row_spans = find_projection_spans(row_proj, len(rows_spec))
    assert len(row_spans) == len(rows_spec), f"{key}: expected {len(rows_spec)} rows, got {len(row_spans)}"

    for ri, (y0, y1, _) in enumerate(row_spans):
        row_ids = rows_spec[ri]
        expected_cols = len(row_ids)
        col_proj = [sum(1 for y in range(y0, y1) if not bg[y * w + x]) for x in range(w)]
        col_spans = find_projection_spans(col_proj, expected_cols)

        if len(col_spans) == expected_cols:
            # Clean vertical gaps (quai_2 R0/R1, slime_pixel R0/R1): keeps ALL flames/bubbles/particles!
            for ci, (x0, x1, _) in enumerate(col_spans):
                rgba = build_rgba_from_box(px, bg, w, x0, y0, x1, y1, pad=2)
                results.append((row_ids[ci], ri, ci, rgba))
        elif key == 'quai_3' and ri == 0:
            # Exact verified vertical seam cuts: scorpion (0..347), scarab (347..678), lizardman (678..w)
            sx1 = int(round(347 * w / 1024.0))
            sx2 = int(round(678 * w / 1024.0))
            for ci, (xa, xb) in enumerate([(0, sx1), (sx1, sx2), (sx2, w)]):
                results.append((row_ids[ci], ri, ci, build_rgba_from_box(px, bg, w, xa, y0, xb, y1, pad=2)))
        elif key == 'quai_4' and ri == 1:
            # goblin_caravan (left + 3 gold coins), goblin_archer (mid + arrow tip at y>=537), fire_lizard (right + flame tail tip at y<=534)
            bg_mod = bytearray(bg)
            cut_y = int(round(535 * h / 764.0))
            cx_a = int(round(680 * w / 1024.0))
            cx_b = int(round(692 * w / 1024.0))
            # Separate exact 2px touch between fire_lizard tail tip (above) and goblin_archer arrow tip (below)
            for bx in range(cx_a, cx_b):
                bg_mod[cut_y * w + bx] = 1
                bg_mod[(cut_y + 1) * w + bx] = 1
            comps = [c for c in extract_2d_components(bg_mod, w, h, 0, y0, w, y1) if c['area'] >= 6]
            mains = comps[:expected_cols]
            extras = comps[expected_cols:]
            for ex in extras:
                nearest = min(mains, key=lambda m: bbox_dist(ex['bbox'], m['bbox']))
                nearest['pts'].extend(ex['pts'])
            mains.sort(key=lambda m: m['cx'])
            for ci, m in enumerate(mains):
                results.append((row_ids[ci], ri, ci, build_rgba_from_points(px, w, m['pts'], pad=2)))
        else:
            # Disjoint 2D components with slight X-overlap (quai_3 R1 ice_troll/ice_mage/ice_golem, quai_4 R0 golem/goblin/goblin_club)
            comps = [c for c in extract_2d_components(bg, w, h, 0, y0, w, y1) if c['area'] >= 6]
            mains = comps[:expected_cols]
            extras = comps[expected_cols:]
            for ex in extras:
                nearest = min(mains, key=lambda m: bbox_dist(ex['bbox'], m['bbox']))
                nearest['pts'].extend(ex['pts'])
            mains.sort(key=lambda m: m['cx'])
            for ci, m in enumerate(mains):
                results.append((row_ids[ci], ri, ci, build_rgba_from_points(px, w, m['pts'], pad=2)))

    return results


def clear_enclosed_cavities(rgba: Image.Image, mob_id: str) -> tuple[Image.Image, int]:
    """Layer 2: clear ONLY verified enclosed background cavities per monster."""
    rule = CAVITY_RULES.get(mob_id)
    if not rule:
        return rgba, 0
    w, h = rgba.size
    buf = bytearray(rgba.tobytes())
    thr = rule.get('thr', 238)
    min_area = rule.get('min_area', 25)
    min_y_ratio = rule.get('min_y_ratio', 0.0)

    wh = bytearray(w * h)
    for i in range(w * h):
        p = i * 4
        if buf[p + 3] > 0 and buf[p] >= thr and buf[p + 1] >= thr and buf[p + 2] >= thr:
            wh[i] = 1

    vis = bytearray(w * h)
    cleared = 0
    for i in range(w * h):
        if not wh[i] or vis[i]:
            continue
        vis[i] = 1
        q = deque([i])
        comp = []
        y0 = h
        while q:
            u = q.popleft()
            comp.append(u)
            x = u % w; y = u // w
            if y < y0: y0 = y
            if x > 0 and wh[u - 1] and not vis[u - 1]: vis[u - 1] = 1; q.append(u - 1)
            if x + 1 < w and wh[u + 1] and not vis[u + 1]: vis[u + 1] = 1; q.append(u + 1)
            if y > 0 and wh[u - w] and not vis[u - w]: vis[u - w] = 1; q.append(u - w)
            if y + 1 < h and wh[u + w] and not vis[u + w]: vis[u + w] = 1; q.append(u + w)
        if len(comp) >= min_area and (y0 / max(1, h)) >= min_y_ratio:
            for u in comp:
                buf[u * 4 + 3] = 0
            cleared += 1

    return Image.frombytes('RGBA', (w, h), bytes(buf)), cleared


def defringe_exterior_1px(rgba: Image.Image) -> Image.Image:
    """Gently remove 1px pale near-white JPEG fringe outside dark sprite outlines."""
    w, h = rgba.size
    buf = bytearray(rgba.tobytes())
    to_clear = []
    for y in range(h):
        for x in range(w):
            p = (y * w + x) * 4
            if buf[p + 3] == 0:
                continue
            r, g, b = buf[p], buf[p + 1], buf[p + 2]
            sat = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) // 3
            if not (lum >= 205 and sat <= 24):
                continue
            touches_trans = False
            touches_dark = False
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w:
                    np_idx = (ny * w + nx) * 4
                    if buf[np_idx + 3] == 0:
                        touches_trans = True
                    else:
                        nlum = (buf[np_idx] + buf[np_idx + 1] + buf[np_idx + 2]) // 3
                        if nlum < 110:
                            touches_dark = True
                else:
                    touches_trans = True
            if touches_trans and (touches_dark or lum >= 232):
                to_clear.append(p)
    for p in to_clear:
        buf[p + 3] = 0

    # Clean only tiny 1-2px JPEG dust speckles (keeps all bat aura pixels & fire embers >= 3px!)
    vis = bytearray(w * h)
    for i in range(w * h):
        if buf[i * 4 + 3] == 0 or vis[i]:
            continue
        vis[i] = 1
        q = deque([i])
        comp = []
        while q:
            u = q.popleft()
            comp.append(u)
            x = u % w; y = u // w
            if x > 0 and buf[(u - 1) * 4 + 3] > 0 and not vis[u - 1]: vis[u - 1] = 1; q.append(u - 1)
            if x + 1 < w and buf[(u + 1) * 4 + 3] > 0 and not vis[u + 1]: vis[u + 1] = 1; q.append(u + 1)
            if y > 0 and buf[(u - w) * 4 + 3] > 0 and not vis[u - w]: vis[u - w] = 1; q.append(u - w)
            if y + 1 < h and buf[(u + w) * 4 + 3] > 0 and not vis[u + w]: vis[u + w] = 1; q.append(u + w)
        if len(comp) <= 2:
            for u in comp:
                buf[u * 4 + 3] = 0
    return Image.frombytes('RGBA', (w, h), bytes(buf))


def autocrop_preserve_aspect(rgba: Image.Image, max_dim: int = MAX_OUTPUT_DIM, pad: int = 2) -> Image.Image:
    """
    Tight auto-crop preserving exact natural aspect ratio (NO squashing to square!).
    Scales down to <= max_dim using Image.NEAREST, then adds uniform 2px transparent padding.
    """
    bbox = rgba.getbbox()
    if not bbox:
        return Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    inner_max = max_dim - 2 * pad
    if max(cw, ch) > inner_max:
        scale = inner_max / max(cw, ch)
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        cropped = cropped.resize((nw, nh), Image.NEAREST)
    nw, nh = cropped.size
    out = Image.new('RGBA', (nw + 2 * pad, nh + 2 * pad), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad), cropped)
    return out


def main():
    parser = argparse.ArgumentParser(description='Process all 29 pixel-art monsters into assets/mobs/')
    parser.add_argument('--src-dir', action='append', default=[], help='Extra source directory containing monster sheets')
    parser.add_argument('--out-dir', default=DEFAULT_OUTPUT_DIR, help='Output directory (default: assets/mobs)')
    parser.add_argument('--preview', default='', help='Optional contact sheet preview PNG path')
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)

    loaded = {}
    resolved = {}
    for spec in SHEET_SPECS:
        p = resolve_source_path(spec, args.src_dir)
        if not p:
            raise FileNotFoundError(f"Could not locate source image for {spec['key']}")
        resolved[spec['key']] = p
        loaded[spec['key']] = Image.open(p).convert('RGB')

    star_info = calibrate_gemini_star_alpha(loaded)

    metadata = {}
    seen = set()
    preview_tiles = []

    print(f"{'Mob ID':22s} | {'Source (H, C)':18s} | {'PNG Size':9s} | {'Aspect':6s} | {'Facing':6s} | Details")
    print('-' * 106)

    for spec in SHEET_SPECS:
        key = spec['key']
        cleaned = remove_gemini_star_watermark(loaded[key], star_info)
        items = split_sheet_monsters(spec, cleaned)

        for mob_id, ri, ci, raw_rgba in items:
            if mob_id in seen:
                raise RuntimeError(f"Duplicate monster ID: {mob_id}")
            seen.add(mob_id)

            rgba2, holes_clr = clear_enclosed_cavities(raw_rgba, mob_id)
            rgba3 = defringe_exterior_1px(rgba2)
            final_im = autocrop_preserve_aspect(rgba3, MAX_OUTPUT_DIM, pad=2)

            out_path = os.path.join(args.out_dir, f'{mob_id}.png')
            final_im.save(out_path, 'PNG', optimize=True)

            fw, fh = final_im.size
            aspect = round(fw / max(1, fh), 4)
            facing = DEFAULT_FACING.get(mob_id, 'right')
            metadata[mob_id] = {
                'file': f'assets/mobs/{mob_id}.png',
                'width': fw,
                'height': fh,
                'aspectRatio': aspect,
                'defaultFacing': facing,
                'source': key,
                'row': ri,
                'col': ci,
            }
            opaque = sum(1 for a in final_im.getchannel('A').tobytes() if a > 0)
            print(f"{mob_id:22s} | {key:11s} (H{ri},C{ci}) | {fw:3d}x{fh:<3d}   | {aspect:6.3f} | {facing:6s} | raw={raw_rgba.size[0]}x{raw_rgba.size[1]} holes={holes_clr} opq={opaque}")
            preview_tiles.append((mob_id, final_im, facing))

    if len(seen) != 29:
        raise RuntimeError(f"Expected 29 monsters, produced {len(seen)}")

    meta_path = os.path.join(args.out_dir, 'monsters_sprites.json')
    with open(meta_path, 'w', encoding='utf-8') as mf:
        json.dump(metadata, mf, indent=2, ensure_ascii=False)
    print(f"\nExported 29/29 monster PNGs + metadata -> {meta_path}")

    if args.preview:
        cols = 6
        rows_n = (len(preview_tiles) + cols - 1) // cols
        cell = 186
        sheet = Image.new('RGBA', (cols * cell, rows_n * cell), (22, 26, 40, 255))
        draw = ImageDraw.Draw(sheet)
        for idx, (mob_id, icon, facing) in enumerate(preview_tiles):
            r, c = divmod(idx, cols)
            ox, oy = c * cell, r * cell
            tx, ty = ox + 13, oy + 6
            for gy in range(0, 160, 16):
                for gx in range(0, 160, 16):
                    col_bg = (36, 42, 60, 255) if ((gx // 16 + gy // 16) % 2 == 0) else (28, 33, 48, 255)
                    draw.rectangle([tx + gx, ty + gy, tx + gx + 15, ty + gy + 15], fill=col_bg)
            thumb = icon.copy()
            thumb.thumbnail((156, 156), Image.NEAREST)
            sheet.paste(thumb, (tx + (160 - thumb.width) // 2, ty + 160 - thumb.height), thumb)
            arrow = '←' if facing == 'left' else '→'
            draw.text((ox + 6, oy + 168), f"{mob_id[:20]} {arrow}", fill=(250, 215, 95, 255))
        sheet.save(args.preview, 'PNG')
        print(f"Saved preview sheet -> {args.preview}")


if __name__ == '__main__':
    main()
