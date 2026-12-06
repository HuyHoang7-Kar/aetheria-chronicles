#!/usr/bin/env python3
"""
Process, clean, remove Gemini star watermark, split, and normalize the new 2D JRPG pixel-art
city building sprites for Aetheria Chronicles into assets/buildings/<id>.png and
assets/buildings/city_sprites.json.

Source set (5 uploaded sheets -> 9 distinct front-facing JRPG pixel-art structures):
  1. media_1796566424744_a4dc9a7a.png (1x1) -> cathedral_facade.png
  2. media_1796566424759_940a75da.jpg (1x1) -> city_fountain.png
  3. media_1796566424872_378a9673.jpg (1x1) -> oracle_statue.png
  4. media_1796566424764_4e66690a.jpg (1x2) -> borin_forge.png (left), tavern.png (right)
  5. media_1796566424741_ed87d3c3.jpg (2x2) ->
       (H0, C0) player_house.png     (2-story terracotta-red roof house)
       (H0, C1) townhouse_blue.png   (steep blue-slate roof hall with iron-strapped double doors)
       (H1, C0) eldrin_library.png   (wide golden-shingle twin-dormer hall)
       (H1, C1) furniture_stall.png  (emerald-green roof house with striped decor/flower stall)

Key guarantees:
  - Pure Pillow + bytearray (works seamlessly with or without NumPy).
  - Edge-connected BFS outer flood-fill (near-white R,G,B >= 235) — NEVER global white removal,
    protecting oracle marble pedestal, fountain water foam, cathedral marble walls & light plaster.
  - Careful targeted interior background cavity removal (e.g. gaps between angel halo/arms/wings,
    fountain angel wings/halo, forge weapon rack bars) while keeping all marble/foam/plaster solid.
  - Calibrated D4-symmetric inverse alpha-unblending removes the bottom-right 4-point Gemini star
    watermark on cathedral_facade, furniture_stall, city_fountain, and tavern.
  - 1px near-white halo de-fringe around outer contour.
  - Tight auto-crop (+2px padding) preserving exact natural aspectRatio (NEVER forced square).
  - Exports assets/buildings/city_sprites.json with width, height, aspectRatio, source.
"""
import argparse
import json
import os
from collections import deque
from PIL import Image, ImageDraw

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'buildings')
DEFAULT_UPLOAD_DIR = (
    '/home/phunghuyhoang_20233414/.gemini/antigravity/brain/'
    'd4e8feb8-0861-4ce8-a039-51e6916ef598/.user_uploaded'
)
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'city'),
    os.path.join(REPO_ROOT, 'assets_new', 'buildings'),
    os.path.join(REPO_ROOT, 'raw_assets', 'city'),
    DEFAULT_UPLOAD_DIR,
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

SOURCE_SPECS = {
    'cathedral': {
        'stems': ['cathedral_facade', 'cathedral', 'thanh_duong'],
        'upload_file': 'media_1796566424744_a4dc9a7a.png',
        'wm': (904, 904, 24),
    },
    'fountain': {
        'stems': ['city_fountain', 'fountain', 'dai_phun_nuoc'],
        'upload_file': 'media_1796566424759_940a75da.jpg',
        'wm': (904, 904, 24),
    },
    'oracle': {
        'stems': ['oracle_statue', 'oracle', 'tuong_oracle'],
        'upload_file': 'media_1796566424872_378a9673.jpg',
        'wm': None,  # star sits in pure white corner, removed automatically by outer BFS
    },
    'shops2': {
        'stems': ['shops2', 'forge_tavern', 'lo_ren_quan_tro'],
        'upload_file': 'media_1796566424764_4e66690a.jpg',
        'wm': (921, 662, 24),
    },
    'houses4': {
        'stems': ['houses4', 'houses', 'nha_dan'],
        'upload_file': 'media_1796566424741_ed87d3c3.jpg',
        'wm': (904, 904, 24),
    },
}

# Max exported dimension per asset (preserves crisp pixel grid without oversized GPU textures)
MAX_DIMS = {
    'cathedral_facade': 512,
    'city_fountain':    384,
    'oracle_statue':    384,
    'borin_forge':      448,
    'tavern':           448,
    'player_house':     384,
    'townhouse_blue':   384,
    'eldrin_library':   416,
    'furniture_stall':  384,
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


def calibrate_gemini_star_alpha(fountain_im: Image.Image | None, cathedral_im: Image.Image | None):
    """
    Calibrate D4-symmetric alpha matte for the 4-point Gemini star watermark (R=24)
    from dark green bush pixels in fountain (904, 904) and dark outline pixels in cathedral (904, 904).
    """
    cx, cy, R = 904, 904, 24
    sz = 2 * R + 1
    alpha = [[0.0] * sz for _ in range(sz)]

    fpx = fountain_im.load() if (fountain_im and fountain_im.size == (1024, 1024)) else None
    cpx = cathedral_im.load() if (cathedral_im and cathedral_im.size == (1024, 1024)) else None

    if fpx or cpx:
        for dy in range(R + 1):
            for dx in range(dy, R + 1):
                samples = []
                pts = {
                    (dx, dy), (-dx, dy), (dx, -dy), (-dx, -dy),
                    (dy, dx), (-dy, dx), (dy, -dx), (-dy, -dx),
                }
                for ox, oy in pts:
                    x, y = cx + ox, cy + oy
                    if fpx:
                        r, g, b = fpx[x, y]
                        # Dark emerald bush baseline ~(16, 74, 41): R channel jumps sharply under white star
                        if g > r and g < 195 and r < 185 and b < 185 and (g - r) > 8:
                            samples.append(max(0.0, (r - 16.0) / (255.0 - 16.0)))
                    if cpx:
                        r, g, b = cpx[x, y]
                        # Solid black outline pixels (0,0,0) tinted gray by star
                        if max(r, g, b) < 130 and (max(r, g, b) - min(r, g, b)) <= 8:
                            lum = (r + g + b) / 3.0
                            samples.append(lum / 255.0)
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
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                d = (abs(dx) / (R * 0.96) + 1e-6) ** 0.56 + (abs(dy) / (R * 0.96) + 1e-6) ** 0.56
                if d < 1.0:
                    alpha[R + dy][R + dx] = min(0.42, (1.0 - d) * 0.44)
    return alpha


def remove_gemini_star(im_rgb: Image.Image, cx: int, cy: int, R: int, alpha_matte: list[list[float]]) -> Image.Image:
    out = im_rgb.copy()
    px = out.load()
    w, h = out.size
    for dy in range(-R, R + 1):
        y = cy + dy
        if not (0 <= y < h):
            continue
        row = alpha_matte[R + dy]
        for dx in range(-R, R + 1):
            a = row[R + dx]
            if a <= 0.0:
                continue
            x = cx + dx
            if not (0 <= x < w):
                continue
            r, g, b = px[x, y]
            if r >= 244 and g >= 244 and b >= 244:
                continue
            denom = 1.0 - a
            nr = int(round((r - 255.0 * a) / denom))
            ng = int(round((g - 255.0 * a) / denom))
            nb = int(round((b - 255.0 * a) / denom))
            px[x, y] = (
                0 if nr < 0 else 255 if nr > 255 else nr,
                0 if ng < 0 else 255 if ng > 255 else ng,
                0 if nb < 0 else 255 if nb > 255 else nb,
            )
    return out


def is_near_white(r: int, g: int, b: int, thr: int = 235, max_chroma: int = 22) -> bool:
    return r >= thr and g >= thr and b >= thr and (max(r, g, b) - min(r, g, b)) <= max_chroma


def edge_flood_bg_mask(im_rgb: Image.Image, thr: int = 235, max_chroma: int = 22) -> bytearray:
    """BFS flood-fill strictly from the 4 outer edges of the image."""
    w, h = im_rgb.size
    px = im_rgb.load()
    bg = bytearray(w * h)
    q = deque()

    def seed(x: int, y: int):
        idx = y * w + x
        if bg[idx]:
            return
        r, g, b = px[x, y]
        if is_near_white(r, g, b, thr, max_chroma):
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
        if cx > 0:
            nidx = cy * w + (cx - 1)
            if not bg[nidx] and is_near_white(*px[cx - 1, cy], thr, max_chroma):
                bg[nidx] = 1
                q.append((cx - 1, cy))
        if cx + 1 < w:
            nidx = cy * w + (cx + 1)
            if not bg[nidx] and is_near_white(*px[cx + 1, cy], thr, max_chroma):
                bg[nidx] = 1
                q.append((cx + 1, cy))
        if cy > 0:
            nidx = (cy - 1) * w + cx
            if not bg[nidx] and is_near_white(*px[cx, cy - 1], thr, max_chroma):
                bg[nidx] = 1
                q.append((cx, cy - 1))
        if cy + 1 < h:
            nidx = (cy + 1) * w + cx
            if not bg[nidx] and is_near_white(*px[cx, cy + 1], thr, max_chroma):
                bg[nidx] = 1
                q.append((cx, cy + 1))
    return bg


def clear_enclosed_cavities(
    im_rgb: Image.Image,
    bg: bytearray,
    *,
    thr: int = 236,
    max_chroma: int = 18,
    min_area: int = 16,
    max_y_ratio: float = 1.0,
    min_y_ratio: float = 0.0,
    require_dark_border_ratio: float = 0.25,
    include_rects: list[tuple[float, float, float, float]] | None = None,
    exclude_rects: list[tuple[float, float, float, float]] | None = None,
) -> int:
    """
    Safely clear enclosed pure-white background cavities (e.g. inside angel halo, between raised
    arms/ribbons, between forge weapon-rack bars & table legs) while 100% protecting marble
    pedestals, fountain water foam, and light plaster walls.
    """
    w, h = im_rgb.size
    px = im_rgb.load()
    vis = bytearray(w * h)
    cleared = 0
    y_min_px = int(h * min_y_ratio)
    y_max_px = int(h * max_y_ratio)

    for y in range(y_min_px, y_max_px):
        row_off = y * w
        for x in range(w):
            idx = row_off + x
            if bg[idx] or vis[idx]:
                continue
            r, g, b = px[x, y]
            if not is_near_white(r, g, b, thr, max_chroma):
                continue
            comp = [(x, y)]
            vis[idx] = 1
            q = deque([(x, y)])
            border_total = 0
            border_dark = 0
            minx = maxx = x
            miny = maxy = y
            while q:
                cx, cy = q.popleft()
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if not (0 <= nx < w and 0 <= ny < h):
                        continue
                    nidx = ny * w + nx
                    if bg[nidx] or vis[nidx]:
                        continue
                    nr, ng, nb = px[nx, ny]
                    if is_near_white(nr, ng, nb, thr, max_chroma):
                        vis[nidx] = 1
                        comp.append((nx, ny))
                        q.append((nx, ny))
                        if nx < minx: minx = nx
                        if nx > maxx: maxx = nx
                        if ny < miny: miny = ny
                        if ny > maxy: maxy = ny
                    else:
                        border_total += 1
                        if max(nr, ng, nb) < 175:
                            border_dark += 1

            if len(comp) < min_area:
                continue
            if miny < y_min_px or maxy > y_max_px:
                continue
            rcx = (minx + maxx) * 0.5 / w
            rcy = (miny + maxy) * 0.5 / h
            if include_rects:
                if not any(rx0 <= rcx <= rx1 and ry0 <= rcy <= ry1 for rx0, ry0, rx1, ry1 in include_rects):
                    continue
            if exclude_rects:
                if any(rx0 <= rcx <= rx1 and ry0 <= rcy <= ry1 for rx0, ry0, rx1, ry1 in exclude_rects):
                    continue
            dark_ratio = (border_dark / border_total) if border_total else 0.0
            if dark_ratio >= require_dark_border_ratio:
                for cx, cy in comp:
                    bg[cy * w + cx] = 1
                cleared += 1
    return cleared


def defringe_1px(im_rgb: Image.Image, bg: bytearray, thr: int = 212, max_chroma: int = 28) -> int:
    """Strip 1px light JPEG compression fringe bordering transparent background."""
    w, h = im_rgb.size
    px = im_rgb.load()
    to_clear = []
    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if bg[idx]:
                continue
            # Check if adjacent to background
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
                # Only clear if NOT surrounded mostly by light interior wall (i.e. has dark outline neighbor)
                has_dark = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and not bg[ny * w + nx]:
                        nr, ng, nb = px[nx, ny]
                        if max(nr, ng, nb) < 120:
                            has_dark = True
                            break
                if has_dark:
                    to_clear.append(idx)
    for idx in to_clear:
        bg[idx] = 1
    return len(to_clear)


def build_rgba_cropped(im_rgb: Image.Image, bg: bytearray, max_dim: int, pad: int = 2) -> Image.Image:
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
    # Resize preserving natural aspect ratio using NEAREST so pixel grid stays razor-sharp
    if max(cw, ch) > max_dim:
        scale = max_dim / max(cw, ch)
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
        cropped = cropped.resize((nw, nh), Image.NEAREST)
        cw, ch = cropped.size

    out = Image.new('RGBA', (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    out.paste(cropped, (pad, pad))
    return out


def split_shops2(im_rgb: Image.Image) -> tuple[Image.Image, Image.Image]:
    """
    Split shops2 (1024x764) cleanly into Left (borin_forge) and Right (tavern) using
    connected components after outer white BFS — preserves floating chimney smoke,
    anvil, weapon rack on the left and the protruding brown barrel on the right!
    """
    w, h = im_rgb.size
    bg = edge_flood_bg_mask(im_rgb, thr=235, max_chroma=22)
    vis = bytearray(w * h)
    left_mask = bytearray(w * h)
    right_mask = bytearray(w * h)

    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if bg[idx] or vis[idx]:
                continue
            comp = [(x, y)]
            vis[idx] = 1
            q = deque([(x, y)])
            sx_sum = x
            while q:
                cx, cy = q.popleft()
                for nx in (cx - 1, cx, cx + 1):
                    for ny in (cy - 1, cy, cy + 1):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not bg[nidx] and not vis[nidx]:
                                vis[nidx] = 1
                                comp.append((nx, ny))
                                q.append((nx, ny))
                                sx_sum += nx
            if len(comp) < 12:
                continue
            mean_x = sx_sum / len(comp)
            target = left_mask if mean_x < 508 else right_mask
            for cx, cy in comp:
                target[cy * w + cx] = 1

    def extract(mask: bytearray) -> Image.Image:
        out = Image.new('RGB', (w, h), (255, 255, 255))
        spx = im_rgb.load()
        dpx = out.load()
        minx, miny, maxx, maxy = w, h, -1, -1
        for y in range(h):
            row = y * w
            for x in range(w):
                if mask[row + x]:
                    dpx[x, y] = spx[x, y]
                    if x < minx: minx = x
                    if x > maxx: maxx = x
                    if y < miny: miny = y
                    if y > maxy: maxy = y
        x0 = max(0, minx - 4)
        y0 = max(0, miny - 4)
        x1 = min(w, maxx + 5)
        y1 = min(h, maxy + 5)
        return out.crop((x0, y0, x1, y1))

    return extract(left_mask), extract(right_mask)


def split_houses4(im_rgb: Image.Image) -> dict[str, Image.Image]:
    """Split 2x2 houses4 (1024x1024) along verified pure-white gutters (x=532, y=519)."""
    w, h = im_rgb.size
    mx, my = 532, 519
    return {
        'player_house':    im_rgb.crop((0, 0, mx, my)),
        'townhouse_blue':  im_rgb.crop((mx, 0, w, my)),
        'eldrin_library':  im_rgb.crop((0, my, mx, h)),
        'furniture_stall': im_rgb.crop((mx, my, w, h)),
    }


def process_one(
    asset_id: str,
    im_rgb: Image.Image,
    cavity_cfg: dict | None = None,
) -> tuple[Image.Image, dict]:
    bg = edge_flood_bg_mask(im_rgb, thr=235, max_chroma=22)
    cavities = 0
    if cavity_cfg:
        cavities = clear_enclosed_cavities(im_rgb, bg, **cavity_cfg)
    defringed = defringe_1px(im_rgb, bg, thr=212, max_chroma=28)
    out = build_rgba_cropped(im_rgb, bg, max_dim=MAX_DIMS[asset_id], pad=2)
    info = {
        'width': out.width,
        'height': out.height,
        'aspectRatio': round(out.width / max(1, out.height), 4),
        'cavitiesCleared': cavities,
        'defringedPx': defringed,
    }
    return out, info


def build_preview(results: dict[str, Image.Image], preview_path: str):
    keys = list(results.keys())
    cols = 3
    rows = (len(keys) + cols - 1) // cols
    cw, ch = 300, 320
    sheet = Image.new('RGB', (cols * cw, rows * ch), (42, 52, 46))
    dr = ImageDraw.Draw(sheet)
    for idx, k in enumerate(keys):
        im = results[k]
        r, c = divmod(idx, cols)
        ox, oy = c * cw, r * ch
        # Draw dark checkerboard behind sprite to reveal any white halos or punctured holes
        for by in range(28, ch - 8, 12):
            for bx in range(8, cw - 8, 12):
                col = (56, 66, 60) if (((bx // 12) + (by // 12)) % 2 == 0) else (72, 84, 76)
                dr.rectangle((ox + bx, oy + by, ox + min(cw - 8, bx + 11), oy + min(ch - 8, by + 11)), fill=col)
        disp = im.copy()
        disp.thumbnail((cw - 24, ch - 44), Image.NEAREST)
        px = ox + (cw - disp.width) // 2
        py = oy + 28 + (ch - 36 - disp.height) // 2
        sheet.paste(disp, (px, py), disp)
        dr.text((ox + 10, oy + 6), f'{k} ({im.width}x{im.height})', fill=(255, 255, 255))
    sheet.save(preview_path)


def main():
    ap = argparse.ArgumentParser(description='Process 2D JRPG pixel-art city building assets.')
    ap.add_argument('--src', action='append', default=[], help='Additional source folder(s)')
    ap.add_argument('--out', default=DEFAULT_OUTPUT_DIR, help='Output folder (default: assets/buildings)')
    ap.add_argument('--preview', default='', help='Optional contact sheet preview PNG path')
    args = ap.parse_args()

    os.makedirs(args.out, exist_ok=True)
    loaded = {}
    for key, spec in SOURCE_SPECS.items():
        path = resolve_source_path(spec, args.src)
        if not path:
            raise FileNotFoundError(f'Missing city source sheet for {key}')
        loaded[key] = Image.open(path).convert('RGB')
        print(f'Loaded {key:10s} <- {os.path.basename(path)} {loaded[key].size}')

    alpha_matte = calibrate_gemini_star_alpha(loaded.get('fountain'), loaded.get('cathedral'))

    cleaned = {}
    for key, spec in SOURCE_SPECS.items():
        im = loaded[key]
        if spec['wm']:
            cx, cy, R = spec['wm']
            im = remove_gemini_star(im, cx, cy, R, alpha_matte)
        cleaned[key] = im

    forge_im, tavern_im = split_shops2(cleaned['shops2'])
    houses = split_houses4(cleaned['houses4'])

    # Targeted cavity clearing ONLY where true background holes sit between dark outlines
    raw_items = [
        ('cathedral_facade', cleaned['cathedral'], 'cathedral', None),
        ('city_fountain', cleaned['fountain'], 'fountain', {
            # Clear sky gap inside the angel's golden halo ONLY; 100% protect water foam & white lilies!
            'thr': 234, 'max_chroma': 20, 'min_area': 20, 'max_y_ratio': 0.14,
            'require_dark_border_ratio': 0.25,
            'include_rects': [(0.42, 0.04, 0.58, 0.13)],
        }),
        ('oracle_statue', cleaned['oracle'], 'oracle', {
            # Clear sky gaps between raised arms/halo/sun orb and inside golden sash ribbons; 100% protect marble pedestal!
            'thr': 234, 'max_chroma': 20, 'min_area': 16, 'max_y_ratio': 0.60,
            'require_dark_border_ratio': 0.20,
            'include_rects': [
                (0.40, 0.16, 0.60, 0.29),  # raised arms / halo / sun orb cutouts
                (0.32, 0.50, 0.42, 0.59),  # left golden sash cutout
                (0.58, 0.50, 0.68, 0.59),  # right golden sash cutout
            ],
        }),
        ('borin_forge', forge_im, 'shops2_left', {
            # Clear background gaps between weapon-rack iron bars & under bottom-left workbench legs!
            'thr': 234, 'max_chroma': 20, 'min_area': 16, 'min_y_ratio': 0.82,
            'require_dark_border_ratio': 0.35,
            'include_rects': [
                (0.70, 0.84, 0.94, 0.98),  # weapon rack vertical bar gaps
                (0.12, 0.88, 0.32, 0.98),  # workbench under-table gaps
            ],
        }),
        ('tavern', tavern_im, 'shops2_right', None),
        ('player_house', houses['player_house'], 'houses4_r0c0', None),
        ('townhouse_blue', houses['townhouse_blue'], 'houses4_r0c1', None),
        ('eldrin_library', houses['eldrin_library'], 'houses4_r1c0', None),
        ('furniture_stall', houses['furniture_stall'], 'houses4_r1c1', None),
    ]

    meta_out = {}
    results = {}
    print('\nExported 9 pixel-art city structures:')
    for aid, im_rgb, src_tag, cav_cfg in raw_items:
        out_im, info = process_one(aid, im_rgb, cav_cfg)
        out_path = os.path.join(args.out, f'{aid}.png')
        out_im.save(out_path, optimize=True)
        results[aid] = out_im
        meta_out[aid] = {
            'file': f'assets/buildings/{aid}.png',
            'width': info['width'],
            'height': info['height'],
            'aspectRatio': info['aspectRatio'],
            'source': src_tag,
            'pixelArtReady': True,
        }
        print(
            f"  {aid:18s} {info['width']:3d}x{info['height']:<3d} "
            f"aspect={info['aspectRatio']:.4f} cavities={info['cavitiesCleared']} defringe={info['defringedPx']}"
        )

    # Also alias secondary building IDs to matching crisp front-facing pixel art so zero old isometric PNGs leak
    aliases = {
        'bakery':          'tavern',
        'guild_hall':      'townhouse_blue',
        'cottage':         'player_house',
        'manor_green':     'furniture_stall',
        'townhouse_stone': 'eldrin_library',
    }
    for alias_id, base_id in aliases.items():
        base_im = results[base_id]
        base_im.save(os.path.join(args.out, f'{alias_id}.png'), optimize=True)
        meta_out[alias_id] = {
            **meta_out[base_id],
            'file': f'assets/buildings/{alias_id}.png',
            'aliasOf': base_id,
        }

    json_path = os.path.join(args.out, 'city_sprites.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(meta_out, f, indent=2, ensure_ascii=False)
    print(f'\nWrote {json_path} ({len(meta_out)} entries: 9 core + {len(aliases)} front-facing pixel-art aliases)')

    if args.preview:
        build_preview(results, args.preview)
        print(f'Saved contact sheet preview -> {args.preview}')


if __name__ == '__main__':
    main()
