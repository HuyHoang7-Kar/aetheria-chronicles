#!/usr/bin/env python3
"""
Split, clean, remove bottom-right Gemini star watermark, and normalize all 23 2D pixel-art
item sprites for Aetheria Chronicles from 3 multi-item sheets into assets/items/<id>.png.

Source sheets & verified 23-item mapping (DO NOT rely blindly on comma-separated filenames
because File 1 repeats 'gem_ruby'):
  File 1 (2x4 = 8 items):
    Row 0: gem_topaz, gem_sapphire, gem_ruby, gem_emerald
    Row 1: gem_amethyst, boss_reset_token, boots, armor
  File 2 (4 + 3 = 7 items):
    Row 0: oasis_elixir, mirage_cloak_charm, miniboss_mat_2, miniboss_mat_1
    Row 1: hydra_venom_sac, helmet, goblin_greed_charm
  File 3 (2x4 = 8 items):
    Row 0: scorpion_carapace_charm, ring, relic, potion_patk
    Row 1: potion_mp, potion_matk, potion_hp, potion_aspd

Key guarantees:
- Pure Pillow (works with or without NumPy installed).
- Removes the subtle bottom-right 4-point Gemini star watermark on armor, goblin_greed_charm,
  and potion_aspd via D4-symmetric inverse alpha-unblending calibrated from the 3 sheets.
- 2-layer smart white background removal:
  1) Edge-connected BFS outer flood-fill (R,G,B >= 235)
  2) Per-item verified enclosed cavity clearing (ring hole, relic chain/sunburst gaps,
     boots inner leg gap, mirage_cloak_charm wind gaps, goblin_greed_charm inner gap),
     while 100% protecting glass specular highlights on all potions & shine on all gems/armor.
- Gentle 1px exterior white de-fringe against dark outlines + orphan speckle cleanup.
- Row (Y) -> Column (X) splitting with safe seam separation for boots/armor & 2D cluster
  grouping for File 2's interleaved helmet crest & horseshoe rubies (zero clipping!).
- Tight auto-crop + uniform 128x128 center-aligned square icon frames (Image.NEAREST,
  aspect-ratio preserved, uniform 4px margin).
"""
import argparse
import os
from collections import deque
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'items')
DEFAULT_UPLOAD_DIR = (
    '/home/phunghuyhoang_20233414/.gemini/antigravity/brain/'
    'd4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded'
)
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'items'),
    os.path.join(REPO_ROOT, 'raw_assets', 'items'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    DEFAULT_UPLOAD_DIR,
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

TARGET_SIZE = 128
INNER_MAX = 120  # 4px uniform margin on all 4 sides in 128x128 square frame

SHEET_SPECS = [
    {
        'key': 'file1',
        'label': 'File 1 (gem_topaz,...)',
        'prefixes': ['gem_topaz'],
        'upload_file': 'media_1796560822200_6d51aa97.jpg',
        'rows': [
            ['gem_topaz', 'gem_sapphire', 'gem_ruby', 'gem_emerald'],
            ['gem_amethyst', 'boss_reset_token', 'boots', 'armor'],
        ],
    },
    {
        'key': 'file2',
        'label': 'File 2 (oasis_elixir,...)',
        'prefixes': ['oasis_elixir'],
        'upload_file': 'media_1796560822208_2cdc8306.jpg',
        'rows': [
            ['oasis_elixir', 'mirage_cloak_charm', 'miniboss_mat_2', 'miniboss_mat_1'],
            ['hydra_venom_sac', 'helmet', 'goblin_greed_charm'],
        ],
    },
    {
        'key': 'file3',
        'label': 'File 3 (scorpion_carapace_charm,...)',
        'prefixes': ['scorpion_carapace_charm'],
        'upload_file': 'media_1796560822192_834bdf2e.jpg',
        'rows': [
            ['scorpion_carapace_charm', 'ring', 'relic', 'potion_patk'],
            ['potion_mp', 'potion_matk', 'potion_hp', 'potion_aspd'],
        ],
    },
]

# Per-item verified enclosed cavity clearing policy.
# 'none' guarantees 100% protection of specular glass/gem/metal white highlights.
CAVITY_RULES = {
    'ring':               {'mode': 'min_area', 'min_area': 500, 'thr': 235},
    'boots':              {'mode': 'min_area', 'min_area': 200, 'thr': 235},
    'relic':              {'mode': 'relic',    'min_area': 10,  'thr': 235},
    'mirage_cloak_charm': {'mode': 'min_area', 'min_area': 15,  'thr': 235},
    'goblin_greed_charm': {'mode': 'min_area', 'min_area': 20,  'thr': 235},
}


def resolve_source_path(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    prefixes = [p.lower() for p in spec['prefixes']]
    for d in dirs:
        try:
            entries = sorted(os.listdir(d))
        except OSError:
            continue
        for ent in entries:
            stem, ext = os.path.splitext(ent)
            if ext.lower() in IMAGE_EXTS:
                low = stem.lower()
                if any(low.startswith(pref) for pref in prefixes):
                    return os.path.join(d, ent)
    up = spec.get('upload_file')
    if up:
        for d in dirs:
            p = os.path.join(d, up)
            if os.path.isfile(p):
                return p
    return None


def calibrate_gemini_star_alpha(images_by_key: dict[str, Image.Image]):
    """
    Calibrate D4-symmetric alpha matte for the subtle 4-point Gemini star watermark
    located at (cx=921, cy=662) on 1024x764 sheets using clean orange (File 2 B-channel)
    and clean green (File 3 R-channel) regions.
    """
    cx, cy, R = 921, 662, 24
    sz = 2 * R + 1
    alpha = [[0.0] * sz for _ in range(sz)]

    im2 = images_by_key.get('file2')
    im3 = images_by_key.get('file3')
    px2 = im2.load() if (im2 and im2.size == (1024, 764)) else None
    px3 = im3.load() if (im3 and im3.size == (1024, 764)) else None

    if px2 or px3:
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
                        if r2 > 180 and g2 > 105:
                            samples.append(max(0.0, (b2 - 6.0) / 249.0))
                    if px3:
                        r3, g3, b3 = px3[x, y]
                        if g3 > 115 and r3 < 120 and b3 < 120:
                            samples.append(max(0.0, (r3 - 4.0) / 251.0))
                val = 0.0
                if samples:
                    samples.sort()
                    val = samples[len(samples) // 2]
                if val < 0.025:
                    val = 0.0
                val = min(0.45, val)
                for ox, oy in pts:
                    alpha[R + oy][R + ox] = val
    else:
        # Parametric fallback matching the Gemini 4-point star
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                d = (abs(dx) / (R * 0.96) + 1e-6) ** 0.56 + (abs(dy) / (R * 0.96) + 1e-6) ** 0.56
                v = max(0.0, min(0.38, (1.0 - d) * 0.95))
                alpha[R + dy][R + dx] = v if v >= 0.025 else 0.0

    return cx, cy, R, alpha


def remove_gemini_star_watermark(im: Image.Image, star_info) -> Image.Image:
    """Apply inverse alpha-unblending + crisp 1px rim stabilization over bottom-right star."""
    w, h = im.size
    if (w, h) != (1024, 764):
        return im
    cx, cy, R, alpha = star_info
    out = im.copy()
    p = out.load()
    orig_p = im.load()

    # Pass 1: exact inverse alpha-unblending on non-white foreground pixels
    for oy in range(-R, R + 1):
        for ox in range(-R, R + 1):
            a = alpha[R + oy][R + ox]
            if a <= 0.01:
                continue
            x, y = cx + ox, cy + oy
            r, g, b = orig_p[x, y]
            if min(r, g, b) >= 238:
                continue  # preserve pure white background outside sprite
            inv = 1.0 / (1.0 - a)
            nr = max(0, min(255, int(round((r - a * 255.0) * inv))))
            ng = max(0, min(255, int(round((g - a * 255.0) * inv))))
            nb = max(0, min(255, int(round((b - a * 255.0) * inv))))
            p[x, y] = (nr, ng, nb)

    # Pass 2: clean faint 1px transition rim at the outer star boundary without blurring blocks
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
            # Check if a clean neighbor outside rim (a == 0) has very close hue
            cands = []
            for ny in range(y - 2, y + 3):
                for nx in range(x - 2, x + 3):
                    ry, rx = ny - cy + R, nx - cx + R
                    if 0 <= ry < 2 * R + 1 and 0 <= rx < 2 * R + 1 and alpha[ry][rx] == 0.0:
                        nr, ng, nb = sp[nx, ny]
                        if min(nr, ng, nb) < 235:
                            dist_c = abs(nr - r) + abs(ng - g) + abs(nb - b)
                            if dist_c < 85:
                                cands.append((dist_c, (nr, ng, nb)))
            if cands:
                cands.sort(key=lambda t: t[0])
                # Blend subtly toward nearest clean neighbor to eliminate faint 1px rim trace
                cr, cg, cb = cands[0][1]
                p[x, y] = (
                    (r + cr * 2) // 3,
                    (g + cg * 2) // 3,
                    (b + cb * 2) // 3,
                )

    return out


def bfs_outer_white_mask(im: Image.Image, thr: int = 235) -> tuple[bytes, bytearray, int, int]:
    """Layer 1: edge-connected BFS flood-fill from all 4 borders for near-white pixels."""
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
        if cand[x] and not bg[x]:
            bg[x] = 1
            q.append(x)
        i2 = (h - 1) * w + x
        if cand[i2] and not bg[i2]:
            bg[i2] = 1
            q.append(i2)
    for y in range(h):
        i1 = y * w
        if cand[i1] and not bg[i1]:
            bg[i1] = 1
            q.append(i1)
        i2 = i1 + w - 1
        if cand[i2] and not bg[i2]:
            bg[i2] = 1
            q.append(i2)

    while q:
        u = q.popleft()
        x = u % w
        y = u // w
        if x > 0 and cand[u - 1] and not bg[u - 1]:
            bg[u - 1] = 1; q.append(u - 1)
        if x + 1 < w and cand[u + 1] and not bg[u + 1]:
            bg[u + 1] = 1; q.append(u + 1)
        if y > 0 and cand[u - w] and not bg[u - w]:
            bg[u - w] = 1; q.append(u - w)
        if y + 1 < h and cand[u + w] and not bg[u + w]:
            bg[u + w] = 1; q.append(u + w)

    return px, bg, w, h


def find_projection_spans(proj: list[int], expected: int) -> list[list[int]]:
    """Find contiguous foreground spans along an axis and merge smallest gaps to match expected."""
    spans = []
    in_s = False
    s = 0
    for i, v in enumerate(proj):
        if v > 0 and not in_s:
            in_s = True; s = i
        elif v == 0 and in_s:
            in_s = False; spans.append([s, i, sum(proj[s:i])])
    if in_s:
        spans.append([s, len(proj), sum(proj[s:])])

    while len(spans) > expected:
        best_i = min(range(len(spans) - 1), key=lambda i: spans[i + 1][0] - spans[i][1])
        spans[best_i][1] = spans[best_i + 1][1]
        spans[best_i][2] += spans[best_i + 1][2]
        spans.pop(best_i + 1)
    return spans


def extract_2d_components(bg: bytearray, w: int, h: int, x0=0, y0=0, x1=None, y1=None):
    """Extract 4-connected foreground components inside [x0:x1, y0:y1]."""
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
            bx0 = bx1 = gx
            by0 = by1 = gy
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
                    if not vis[ni] and not bg[ggy * w + (ggx - 1)]:
                        vis[ni] = 1; q.append((cx - 1, cy))
                if cx + 1 < rw:
                    ni = cy * rw + (cx + 1)
                    if not vis[ni] and not bg[ggy * w + (ggx + 1)]:
                        vis[ni] = 1; q.append((cx + 1, cy))
                if cy > 0:
                    ni = (cy - 1) * rw + cx
                    if not vis[ni] and not bg[(ggy - 1) * w + ggx]:
                        vis[ni] = 1; q.append((cx, cy - 1))
                if cy + 1 < rh:
                    ni = (cy + 1) * rw + cx
                    if not vis[ni] and not bg[(ggy + 1) * w + ggx]:
                        vis[ni] = 1; q.append((cx, cy + 1))
            n = len(pts)
            comps.append({
                'area': n,
                'bbox': (bx0, by0, bx1, by1),
                'cx': sx / n,
                'cy': sy / n,
                'pts': pts,
            })
    comps.sort(key=lambda c: c['area'], reverse=True)
    return comps


def bbox_dist(b1, b2) -> float:
    dx = max(0, b1[0] - b2[2], b2[0] - b1[2])
    dy = max(0, b1[1] - b2[3], b2[1] - b1[3])
    return (dx * dx + dy * dy) ** 0.5


def build_rgba_from_points(px: bytes, w: int, pts: list[tuple[int, int]], pad: int = 2) -> Image.Image:
    """Create a tightly cropped RGBA image containing ONLY the specified foreground points."""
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


def split_sheet_items(spec: dict, im: Image.Image) -> list[tuple[str, int, int, Image.Image]]:
    """
    Split sheet into items using Y-axis -> X-axis projection, with safe 2D cluster
    handling for File 1's thin boots-armor buckle touch and File 2's interleaved helmet crest.
    Returns list of (item_id, row_idx, col_idx, rgba_crop).
    """
    px, bg, w, h = bfs_outer_white_mask(im, thr=235)
    rows_spec = spec['rows']
    row_proj = [sum(1 for x in range(w) if not bg[y * w + x]) for y in range(h)]
    row_spans = find_projection_spans(row_proj, len(rows_spec))

    results = []

    if len(row_spans) == len(rows_spec):
        # Clean horizontal row separation (File 1 and File 3)
        for ri, (y0, y1, _) in enumerate(row_spans):
            row_ids = rows_spec[ri]
            expected_cols = len(row_ids)
            col_proj = [sum(1 for y in range(y0, y1) if not bg[y * w + x]) for x in range(w)]
            col_spans = find_projection_spans(col_proj, expected_cols)

            if len(col_spans) == expected_cols:
                for ci, (x0, x1, _) in enumerate(col_spans):
                    comps = extract_2d_components(bg, w, h, x0, y0, x1, y1)
                    pts = []
                    for c in comps:
                        if c['area'] >= 10:
                            pts.extend(c['pts'])
                    rgba = build_rgba_from_points(px, w, pts, pad=2)
                    results.append((row_ids[ci], ri, ci, rgba))
            else:
                # Handle touching items within a row (File 1 Row 1: boots right buckle touches armor left shoulder)
                bg_row = bytearray(bg)
                # Detect narrow vertical bridge between boots & armor (x in 72%..77% W, col foreground <= 24px)
                sx_a, sx_b = int(w * 0.72), int(w * 0.77)
                bridge_cols = [
                    x for x in range(sx_a, sx_b)
                    if 0 < sum(1 for y in range(y0, y1) if not bg_row[y * w + x]) <= 24
                ]
                for bx in bridge_cols:
                    for y in range(y0, y1):
                        bg_row[y * w + bx] = 1

                comps = [c for c in extract_2d_components(bg_row, w, h, 0, y0, w, y1) if c['area'] >= 10]
                if len(comps) < expected_cols:
                    raise RuntimeError(f"{spec['key']} row {ri}: expected {expected_cols} items, found {len(comps)}")
                mains = comps[:expected_cols]
                extras = comps[expected_cols:]
                for ex in extras:
                    nearest = min(mains, key=lambda m: bbox_dist(ex['bbox'], m['bbox']))
                    nearest['pts'].extend(ex['pts'])
                mains.sort(key=lambda m: m['cx'])
                for ci, m in enumerate(mains):
                    rgba = build_rgba_from_points(px, w, m['pts'], pad=2)
                    results.append((row_ids[ci], ri, ci, rgba))
    else:
        # Interleaved rows where bottom-row crest rises above top-row tips (File 2: 4 top + 3 bottom)
        total_expected = sum(len(r) for r in rows_spec)
        comps = [c for c in extract_2d_components(bg, w, h) if c['area'] >= 10]
        if len(comps) < total_expected:
            raise RuntimeError(f"{spec['key']}: expected {total_expected} items, found {len(comps)}")
        mains = comps[:total_expected]
        extras = comps[total_expected:]
        for ex in extras:
            nearest = min(mains, key=lambda m: bbox_dist(ex['bbox'], m['bbox']))
            nearest['pts'].extend(ex['pts'])

        # Group into top row and bottom row by vertical centroid, then sort each row left-to-right
        mains.sort(key=lambda m: m['cy'])
        cursor = 0
        for ri, row_ids in enumerate(rows_spec):
            row_group = mains[cursor:cursor + len(row_ids)]
            cursor += len(row_ids)
            row_group.sort(key=lambda m: m['cx'])
            for ci, m in enumerate(row_group):
                rgba = build_rgba_from_points(px, w, m['pts'], pad=2)
                results.append((row_ids[ci], ri, ci, rgba))

    return results


def clear_enclosed_cavities(rgba: Image.Image, item_id: str) -> tuple[Image.Image, int]:
    """
    Layer 2: Remove ONLY verified enclosed background cavities (ring hole, relic chain/sunburst gaps,
    boots inner gap, mirage wind gaps, horseshoe inner gap) while 100% protecting glass highlights
    on potions and bright facets on gems/armor.
    """
    rule = CAVITY_RULES.get(item_id)
    if not rule:
        return rgba, 0

    w, h = rgba.size
    buf = bytearray(rgba.tobytes())
    thr = rule.get('thr', 235)
    min_area = rule.get('min_area', 20)
    mode = rule.get('mode', 'min_area')

    # Identify opaque near-white pixels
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
        x0 = w; y0 = h; x1 = 0; y1 = 0
        while q:
            u = q.popleft()
            comp.append(u)
            x = u % w; y = u // w
            if x < x0: x0 = x
            if x > x1: x1 = x
            if y < y0: y0 = y
            if y > y1: y1 = y
            if x > 0 and wh[u - 1] and not vis[u - 1]: vis[u - 1] = 1; q.append(u - 1)
            if x + 1 < w and wh[u + 1] and not vis[u + 1]: vis[u + 1] = 1; q.append(u + 1)
            if y > 0 and wh[u - w] and not vis[u - w]: vis[u - w] = 1; q.append(u - w)
            if y + 1 < h and wh[u + w] and not vis[u + w]: vis[u + w] = 1; q.append(u + w)

        area = len(comp)
        ok = False
        if mode == 'min_area':
            ok = (area >= min_area)
        elif mode == 'relic':
            # Clear chain ring hole + outer sunburst gaps while staying outside central gem core
            cx_m = (x0 + x1) * 0.5 / w
            cy_m = (y0 + y1) * 0.5 / h
            in_gem_core = (0.39 <= cx_m <= 0.61) and (0.50 <= cy_m <= 0.78)
            ok = (area >= min_area) and not in_gem_core

        if ok:
            for u in comp:
                buf[u * 4 + 3] = 0
            cleared += 1

    return Image.frombytes('RGBA', (w, h), bytes(buf)), cleared


def defringe_exterior_1px(rgba: Image.Image) -> Image.Image:
    """
    Gently remove 1px near-white JPEG fringe pixels adhering to the outside of dark sprite
    outlines without eroding bright interior specular highlights or gold edges.
    """
    w, h = rgba.size
    buf = bytearray(rgba.tobytes())
    to_clear = []

    for y in range(h):
        for x in range(w):
            i = y * w + x
            p = i * 4
            if buf[p + 3] == 0:
                continue
            r, g, b = buf[p], buf[p + 1], buf[p + 2]
            sat = max(r, g, b) - min(r, g, b)
            lum = (r + g + b) // 3
            # Only consider desaturated pale/near-white fringe pixels
            if not (lum >= 200 and sat <= 28):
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
                        if nlum < 115:
                            touches_dark = True
                else:
                    touches_trans = True
            if touches_trans and (touches_dark or lum >= 228):
                to_clear.append(p)

    for p in to_clear:
        buf[p + 3] = 0

    # Also clean tiny 1-3px isolated speckles created by de-fringing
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
        if len(comp) <= 4:
            for u in comp:
                buf[u * 4 + 3] = 0

    return Image.frombytes('RGBA', (w, h), bytes(buf))


def normalize_square_icon(rgba: Image.Image, target_size: int = TARGET_SIZE, inner_max: int = INNER_MAX) -> Image.Image:
    """
    Tight auto-crop -> preserve aspect ratio -> scale with Image.NEAREST -> center in
    uniform target_size x target_size transparent square frame.
    """
    bbox = rgba.getbbox()
    if not bbox:
        return Image.new('RGBA', (target_size, target_size), (0, 0, 0, 0))
    cropped = rgba.crop(bbox)
    cw, ch = cropped.size
    scale = inner_max / max(cw, ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    canvas = Image.new('RGBA', (target_size, target_size), (0, 0, 0, 0))
    ox = (target_size - nw) // 2
    oy = (target_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def main():
    parser = argparse.ArgumentParser(description='Process all 23 pixel-art items into assets/items/*.png')
    parser.add_argument('--src-dir', action='append', default=[], help='Extra source directory containing the 3 item sheets')
    parser.add_argument('--out-dir', default=DEFAULT_OUTPUT_DIR, help='Output directory (default: assets/items)')
    parser.add_argument('--preview', default='', help='Optional path to write a 23-item contact sheet preview PNG')
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)

    # Resolve & load all 3 source sheets first so watermark calibration can use F2 + F3 together
    loaded = {}
    resolved_paths = {}
    for spec in SHEET_SPECS:
        p = resolve_source_path(spec, args.src_dir)
        if not p:
            raise FileNotFoundError(f"Could not locate source image for {spec['label']} (prefixes={spec['prefixes']})")
        resolved_paths[spec['key']] = p
        loaded[spec['key']] = Image.open(p).convert('RGB')

    star_info = calibrate_gemini_star_alpha(loaded)

    seen_ids = set()
    summary_rows = []
    preview_tiles = []

    for spec in SHEET_SPECS:
        key = spec['key']
        src_path = resolved_paths[key]
        cleaned_rgb = remove_gemini_star_watermark(loaded[key], star_info)
        items = split_sheet_items(spec, cleaned_rgb)

        for item_id, ri, ci, raw_rgba in items:
            if item_id in seen_ids:
                raise RuntimeError(f"Duplicate item ID detected: {item_id}")
            seen_ids.add(item_id)

            rgba2, holes_cleared = clear_enclosed_cavities(raw_rgba, item_id)
            rgba3 = defringe_exterior_1px(rgba2)
            final_icon = normalize_square_icon(rgba3, TARGET_SIZE, INNER_MAX)

            out_path = os.path.join(args.out_dir, f'{item_id}.png')
            final_icon.save(out_path, 'PNG', optimize=True)

            # Collect verification stats
            alpha_bytes = final_icon.getchannel('A').tobytes()
            opaque_cnt = sum(1 for a in alpha_bytes if a > 0)
            summary_rows.append((
                item_id,
                f"{spec['label']} (H{ri + 1}, C{ci + 1})",
                f"{final_icon.size[0]}x{final_icon.size[1]}",
                f"crop={raw_rgba.size[0]}x{raw_rgba.size[1]} holes_clr={holes_cleared} opaque={opaque_cnt}",
            ))
            preview_tiles.append((item_id, final_icon))

    if len(seen_ids) != 23:
        raise RuntimeError(f"Expected exactly 23 items, produced {len(seen_ids)}")

    print(f"Successfully exported {len(seen_ids)}/23 pixel-art items to {args.out_dir}:")
    print(f"{'Item ID':26s} | {'Source (Row, Col)':42s} | {'PNG Size':9s} | Details")
    print('-' * 120)
    for row in summary_rows:
        print(f"{row[0]:26s} | {row[1]:42s} | {row[2]:9s} | {row[3]}")

    if args.preview:
        cols = 6
        rows_n = (len(preview_tiles) + cols - 1) // cols
        cell = 152
        sheet = Image.new('RGBA', (cols * cell, rows_n * cell), (22, 26, 40, 255))
        draw = ImageDraw.Draw(sheet)
        for idx, (item_id, icon) in enumerate(preview_tiles):
            r, c = divmod(idx, cols)
            ox, oy = c * cell, r * cell
            # Subtle checkerboard inside each 128x128 preview tile to inspect transparency
            tx, ty = ox + 12, oy + 6
            for gy in range(0, 128, 16):
                for gx in range(0, 128, 16):
                    col_bg = (36, 42, 60, 255) if ((gx // 16 + gy // 16) % 2 == 0) else (28, 33, 48, 255)
                    draw.rectangle([tx + gx, ty + gy, tx + gx + 15, ty + gy + 15], fill=col_bg)
            sheet.paste(icon, (tx, ty), icon)
            draw.text((ox + 6, oy + 136), item_id[:22], fill=(250, 210, 90, 255))
        sheet.save(args.preview, 'PNG')
        print(f"Saved visual contact sheet to {args.preview}")


if __name__ == '__main__':
    main()
