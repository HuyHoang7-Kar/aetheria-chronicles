#!/usr/bin/env python3
"""
Process all 19 NPC & Cutscene 2D pixel-art sources (6 multi-character sheets + 13 singles -> 30 PNGs)
for Aetheria Chronicles.
- Matches source files by stem regardless of extension (.png / .jpg / .jpeg / .webp) or verified upload names
- Maps typo 'npc_nyx,npc_guara_tung,npc_acolyte_mac' col 1 strictly to 'npc_guard_tung.png'
- Edge-connected BFS white background removal (R,G,B >= 235) — NEVER global white delete
- Per-character verified enclosed cavity clearing (opens Seraphina halo hole, Nyx/Tung/Bach/Ba/Quan/May/Ti
  arm & weapon gaps, Pope crozier ring, Demon King blade/cape holes, Shade lantern ring, Borin/Cedric gaps
  while 100% preserving white robes, aprons, chef hats, kerchiefs, arm slings, smiles, fangs, socks & steam!)
- Splits multi-character sheets strictly by X-axis vertical whitespace projection (never splits floating steam/halos)
- Tight auto-crop (+2px padding) with exact aspect ratio preservation (optional NEAREST downscale <= 512px)
- Exports PNGs -> assets/npcs/<id>.png and metadata -> assets/npcs/npcs_sprites.json
"""
import argparse
import json
import os
from collections import deque
import numpy as np
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'npcs')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'assets_new', 'npcs'),
    os.path.join(REPO_ROOT, 'raw_assets', 'npcs'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]
IMAGE_EXTS = ('.png', '.jpg', '.jpeg', '.webp')

# Per-character heightScale & verified safe cavity-clearing rule + usage metadata
ITEM_META = {
    # --- 12 Existing Hub/Town NPCs ---
    'borin':             {'heightScale': 1.00, 'cavity': 'borin',       'usage': 'Map + Dialogue'},
    'carpenter':         {'heightScale': 1.00, 'cavity': 'carpenter',   'usage': 'Map + Dialogue'},
    'eldrin':            {'heightScale': 1.04, 'cavity': 'none',        'usage': 'Map + Dialogue'},
    'knight':            {'heightScale': 1.00, 'cavity': 'none',        'usage': 'Map + Dialogue'},
    'seraphina':         {'heightScale': 1.04, 'cavity': 'seraphina',   'usage': 'Map + Dialogue'},
    'shade':             {'heightScale': 1.00, 'cavity': 'shade',       'usage': 'Map + Dialogue'},
    'villager':          {'heightScale': 0.96, 'cavity': 'none',        'usage': 'Map'},
    'villager_baker':    {'heightScale': 0.96, 'cavity': 'none',        'usage': 'Map'},
    'villager_elder':    {'heightScale': 0.96, 'cavity': 'none',            'usage': 'Map'},
    'villager_flower':   {'heightScale': 0.95, 'cavity': 'villager_flower', 'usage': 'Map'},
    'villager_market':   {'heightScale': 0.96, 'cavity': 'none',            'usage': 'Map'},
    'villager_merchant': {'heightScale': 0.98, 'cavity': 'none',            'usage': 'Map'},
    # --- 12 Chapter 1 Story NPCs ---
    'npc_nyx':             {'heightScale': 1.00, 'cavity': 'all_40',          'usage': 'Map + Cutscene'},
    'npc_guard_tung':      {'heightScale': 1.06, 'cavity': 'all_40',          'usage': 'Map + Cutscene'},
    'npc_acolyte_mac':     {'heightScale': 0.98, 'cavity': 'none',            'usage': 'Map + Cutscene'},
    'npc_blacksmith_bach': {'heightScale': 1.04, 'cavity': 'all_30',          'usage': 'Map + Cutscene'},
    'npc_innkeeper_sau':   {'heightScale': 0.98, 'cavity': 'none',            'usage': 'Map + Cutscene'},
    'npc_baker_minh':      {'heightScale': 1.00, 'cavity': 'none',            'usage': 'Map + Cutscene'},
    'npc_grandma_lan':     {'heightScale': 0.94, 'cavity': 'none',            'usage': 'Map + Cutscene'},
    'npc_herb_girl_may':   {'heightScale': 0.82, 'cavity': 'herb_girl_may',   'usage': 'Map + Cutscene'},
    'npc_kid_ti':          {'heightScale': 0.78, 'cavity': 'kid_ti',          'usage': 'Map + Cutscene'},
    'npc_woodcutter_ba':   {'heightScale': 1.02, 'cavity': 'all_40',          'usage': 'Map + Cutscene'},
    'npc_refugee_hai':     {'heightScale': 0.98, 'cavity': 'none',            'usage': 'Map + Cutscene'},
    'npc_scout_quan':      {'heightScale': 1.00, 'cavity': 'scout_quan',      'usage': 'Map + Cutscene'},
    # --- 3 Church Leaders (Cutscene) ---
    'pope_valerius':       {'heightScale': 1.12, 'cavity': 'pope_valerius',   'usage': 'Cutscene'},
    'cardinal_malakor':    {'heightScale': 1.06, 'cavity': 'none',            'usage': 'Cutscene'},
    'archbishop_thaddeus': {'heightScale': 1.04, 'cavity': 'none',            'usage': 'Cutscene'},
    # --- Demon King & 2 Cutscene Props ---
    'demon_king':          {'heightScale': 1.32, 'cavity': 'all_25',          'usage': 'Cutscene'},
    'prop_secret_letter':  {'heightScale': 0.90, 'cavity': 'none',            'usage': 'Cutscene'},
    'prop_stone_stele':    {'heightScale': 1.00, 'cavity': 'none',            'usage': 'Cutscene'},
}

# 6 Multi-character sheets (left -> right) + 13 Single images
SOURCE_SPECS = [
    # --- 6 Multi-character sheets ---
    {
        'stems': ['npc_nyx,npc_guara_tung,npc_acolyte_mac', 'npc_nyx,npc_guard_tung,npc_acolyte_mac'],
        'upload_file': 'media_1796542181322_d66fb8f5.jpg',
        'outputs': ['npc_nyx', 'npc_guard_tung', 'npc_acolyte_mac'],
    },
    {
        'stems': ['npc_blacksmith_bach,npc_innkeeper_sau,npc_baker_minh'],
        'upload_file': 'media_1796542181247_46017e1f.jpg',
        'outputs': ['npc_blacksmith_bach', 'npc_innkeeper_sau', 'npc_baker_minh'],
    },
    {
        'stems': ['npc_grandma_lan,npc_herb_girl_may,npc_kid_ti'],
        'upload_file': 'media_1796542181287_e8e5eda9.jpg',
        'outputs': ['npc_grandma_lan', 'npc_herb_girl_may', 'npc_kid_ti'],
    },
    {
        'stems': ['npc_woodcutter_ba,npc_refugee_hai,npc_scout_quan'],
        'upload_file': 'media_1796542181328_52f8062c.jpg',
        'outputs': ['npc_woodcutter_ba', 'npc_refugee_hai', 'npc_scout_quan'],
    },
    {
        'stems': ['Ducgiaohoang,HongYMalakor,DaiGiamMucThaddeus'],
        'upload_file': 'media_1796542181221_60987a05.jpg',
        'outputs': ['pope_valerius', 'cardinal_malakor', 'archbishop_thaddeus'],
    },
    {
        'stems': ['MatThu_BiaDa'],
        'upload_file': 'media_1796542181261_42452df9.jpg',
        'outputs': ['prop_secret_letter', 'prop_stone_stele'],
    },
    # --- 13 Single images ---
    {'stems': ['borin'],             'upload_file': 'media_1796542181209_e4435258.jpg', 'outputs': ['borin']},
    {'stems': ['carpenter'],         'upload_file': 'media_1796542181207_14388457.jpg', 'outputs': ['carpenter']},
    {'stems': ['eldrin'],            'upload_file': 'media_1796542181130_2ab527ab.jpg', 'outputs': ['eldrin']},
    {'stems': ['knight'],            'upload_file': 'media_1796542181262_d35f080f.jpg', 'outputs': ['knight']},
    {'stems': ['seraphina'],         'upload_file': 'media_1796542181203_826ebf95.jpg', 'outputs': ['seraphina']},
    {'stems': ['shade'],             'upload_file': 'media_1796542181199_0c3ab7cc.jpg', 'outputs': ['shade']},
    {'stems': ['villager'],          'upload_file': 'media_1796542181352_464a5356.jpg', 'outputs': ['villager']},
    {'stems': ['villager_baker'],    'upload_file': 'media_1796542181373_81352b0c.jpg', 'outputs': ['villager_baker']},
    {'stems': ['villager_elder'],    'upload_file': 'media_1796543538718_06c08ffb.jpg', 'outputs': ['villager_elder']},
    {'stems': ['villager_flower'],   'upload_file': 'media_1796543538698_758f9d1c.jpg', 'outputs': ['villager_flower']},
    {'stems': ['villager_market'],   'upload_file': 'media_1796543538685_df4284ae.jpg', 'outputs': ['villager_market']},
    {'stems': ['villager_merchant'], 'upload_file': 'media_1796543538712_d92ada46.jpg', 'outputs': ['villager_merchant']},
    {'stems': ['MaVuong', 'demon_king'], 'upload_file': 'media_1796542181110_ccad4eee.jpg', 'outputs': ['demon_king']},
]


def resolve_source_path(spec: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    # 1) Match by stem (case-insensitive, any supported image extension) in user-provided dirs first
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
    # 2) Fallback to exact uploaded attachment filename
    up = spec.get('upload_file')
    if up:
        for d in dirs:
            p = os.path.join(d, up)
            if os.path.isfile(p):
                return p
    return None


def bfs_outer_white(rgba: np.ndarray) -> np.ndarray:
    """Edge-connected BFS from all 4 borders with near-white threshold (R, G, B >= 235)."""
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
    """
    Split a multi-character sheet strictly using X-axis foreground projection (vertical whitespace gaps).
    Preserves vertically detached details (like rising steam above a cup or floating halos) inside their column.
    """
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

    # Merge tiny detached horizontal wisps into nearest neighbor span if more than expected_count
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

    # Fallback valley split if two figures touched slightly
    while len(spans) < expected_count:
        wi = max(range(len(spans)), key=lambda i: spans[i][1] - spans[i][0])
        s0, s1, _ = spans[wi]
        lo = s0 + int((s1 - s0) * 0.30)
        hi = s0 + int((s1 - s0) * 0.70)
        cut = lo + int(np.argmin(col_sums[lo:hi]))
        spans[wi:wi + 1] = [[s0, cut, int(col_sums[s0:cut].sum())], [cut, s1, int(col_sums[cut:s1].sum())]]

    return [rgba[:, s[0]:s[1], :].copy() for s in spans]


def clear_safe_cavities(rgba: np.ndarray, cavity_mode: str) -> tuple[np.ndarray, int]:
    """
    Clear ONLY verified enclosed white background cavities (arm/weapon/halo/cape loops)
    without punching holes in white robes, aprons, chef hats, kerchiefs, slings, smiles, or socks.
    """
    if cavity_mode == 'none':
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
        mid_x = 0.5 * (min_x + max_x)
        mid_y = 0.5 * (min_y + max_y)
        ok = False
        if cavity_mode == 'all_25':
            ok = (area >= 25)
        elif cavity_mode == 'all_30':
            ok = (area >= 30)
        elif cavity_mode == 'all_40':
            ok = (area >= 40)
        elif cavity_mode == 'seraphina':
            # Open ONLY the floating golden halo interior hole (top y <= 95); protect all white priestess robes!
            ok = (area >= 500 and max_y <= 105)
        elif cavity_mode == 'shade':
            # Open shoulder scroll gap, lantern handle ring & cloak slit; protect toothy grin (x=380..450, y=350..390)
            in_grin = (380 <= mid_x <= 450 and 350 <= mid_y <= 390)
            ok = (area >= 40 and not in_grin)
        elif cavity_mode == 'borin':
            # Open left-side hammer head/handle gaps (x <= 320); protect toothy grin & eyes
            ok = (area >= 40 and max_x <= 320)
        elif cavity_mode == 'carpenter':
            # Open lower right-arm underarm gap (y >= 500); protect Cedric's happy smile
            ok = (area >= 200 and min_y >= 500)
        elif cavity_mode == 'pope_valerius':
            # Open ONLY the sunburst crozier ring windows (right side x >= 260, top y <= 140)
            ok = (area >= 30 and min_x >= 260 and max_y <= 145)
        elif cavity_mode == 'herb_girl_may':
            # Open between-legs gap & pigtail gaps (>= 120px); protect white socks (53px) & collar (80px)
            ok = (area >= 120)
        elif cavity_mode == 'kid_ti':
            # Open right underarm gap (y >= 340); protect big happy white smile
            ok = (area >= 50 and min_y >= 340)
        elif cavity_mode == 'scout_quan':
            # Open ONLY the crossbow bowstring loop on right (x >= 180); protect entire white arm sling!
            ok = (area >= 200 and min_x >= 180)
        elif cavity_mode == 'villager_flower':
            # Open ONLY the 4 trapped background gaps (left braid/neck, left braid/sleeve,
            # chin/right braid, basket handle top); protect BOTH white apron bibs (area > 6000)!
            ok = (80 <= area <= 3500 and max_y <= 525)

        if ok:
            for cy, cx in comp:
                out[cy, cx, 3] = 0
                cleared_mask[cy, cx] = True
            cleared_cnt += 1

    # Peel 1px near-white JPEG compression fringe lining ONLY cleared cavities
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

    # 1px gentle exterior de-fringe: only bright neutral semi-white touching alpha==0
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    has_bg_nbr = (
        (~pad_fg[:-2, 1:-1]) | (~pad_fg[2:, 1:-1]) |
        (~pad_fg[1:-1, :-2]) | (~pad_fg[1:-1, 2:])
    )
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    brt = np.mean(rgb, axis=2)
    out[fg & has_bg_nbr & (sat <= 24) & (brt >= 190), 3] = 0

    # Remove 1px isolated noise flecks (keeps >= 2px steam/spark pixels intact!)
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    nbr = (
        pad_fg[:-2, :-2].astype(np.int16) + pad_fg[:-2, 1:-1] + pad_fg[:-2, 2:] +
        pad_fg[1:-1, :-2] + pad_fg[1:-1, 2:] +
        pad_fg[2:, :-2] + pad_fg[2:, 1:-1] + pad_fg[2:, 2:]
    )
    out[fg & (nbr == 0), 3] = 0
    return out


def auto_crop_pad(rgba: np.ndarray, pad: int = 2, max_dim: int = 512) -> Image.Image:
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
    parser = argparse.ArgumentParser(description='Process all Aetheria Chronicles NPC & Cutscene pixel-art assets.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional raw NPC folder(s)')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/npcs directory')
    parser.add_argument('--max-dim', type=int, default=512, help='Optional max dimension with NEAREST (0 = native)')
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)
    meta_path = os.path.join(args.output_dir, 'npcs_sprites.json')
    metadata = {}
    if os.path.isfile(meta_path):
        try:
            with open(meta_path, 'r', encoding='utf-8') as f:
                metadata = json.load(f)
        except Exception:
            metadata = {}

    print(f'{"ID":<22} | {"Source":<36} | {"PNG (WxH)":<10} | {"Scale":<5} | {"Usage":<15} | Status')
    print('-' * 116)

    processed_cnt = 0
    pending_cnt = 0

    for spec in SOURCE_SPECS:
        src_path = resolve_source_path(spec, args.input_dir)
        outs = spec['outputs']
        if not src_path:
            for out_id in outs:
                imeta = ITEM_META[out_id]
                existing_path = os.path.join(args.output_dir, f'{out_id}.png')
                status = 'PENDING (keep fallback PNG)' if os.path.isfile(existing_path) else 'PENDING (missing)'
                if os.path.isfile(existing_path) and out_id not in metadata:
                    with Image.open(existing_path) as ex_im:
                        ew, eh = ex_im.size
                    metadata[out_id] = {
                        'file': f'assets/npcs/{out_id}.png',
                        'width': int(ew),
                        'height': int(eh),
                        'aspectRatio': round(ew / float(eh), 4),
                        'heightScale': float(imeta['heightScale']),
                        'pixelArtReady': False,
                    }
                print(f"{out_id:<22} | {'<chua bo sung>':<36} | {'-':<10} | {imeta['heightScale']:<5.2f} | {imeta['usage']:<15} | {status}")
                pending_cnt += 1
            continue

        raw_arr = np.array(Image.open(src_path).convert('RGBA'))
        outer_clean = bfs_outer_white(raw_arr)
        slices = split_by_x_projection(outer_clean, len(outs))

        for out_id, sl in zip(outs, slices):
            imeta = ITEM_META[out_id]
            sl_clean, cavs = clear_safe_cavities(sl, imeta['cavity'])
            sl_clean = defringe_and_clean(sl_clean, strip_br_star=(len(outs) == 1))
            out_img = auto_crop_pad(sl_clean, pad=2, max_dim=args.max_dim)
            out_path = os.path.join(args.output_dir, f'{out_id}.png')
            out_img.save(out_path, 'PNG', optimize=True)

            metadata[out_id] = {
                'file': f'assets/npcs/{out_id}.png',
                'width': int(out_img.width),
                'height': int(out_img.height),
                'aspectRatio': round(out_img.width / float(out_img.height), 4),
                'heightScale': float(imeta['heightScale']),
                'pixelArtReady': True,
            }
            dim_str = f'{out_img.width}x{out_img.height}'
            print(f"{out_id:<22} | {os.path.basename(src_path):<36} | {dim_str:<10} | {imeta['heightScale']:<5.2f} | {imeta['usage']:<15} | OK (cav={cavs})")
            processed_cnt += 1

    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)
    print(f'\nDone: {processed_cnt} processed pixel PNGs, {pending_cnt} pending (fallback preserved) -> {meta_path}')


if __name__ == '__main__':
    main()
