#!/usr/bin/env python3
"""
Process all 14 Boss & Mini-Boss 2D pixel-art sprites for Aetheria Chronicles.
- Layer 1: Edge-connected BFS background removal (near-white R,G,B >= 235)
- Layer 2: Safe enclosed pure-white cavity removal (R,G,B >= 245) configured per Boss
  to open wing tears, cape holes, coil/limb gaps while protecting white teeth, eyes,
  specular slime highlights, pale skin/cravat, and galaxy stars.
- Gentle 1px exterior & cavity anti-alias de-fringe + safe detached BR watermark removal
- Tight bounding-box auto-crop (+2px padding) with exact aspect ratio preservation
  (optional --max-dim using Image.NEAREST; default keeps native pixel grid intact)
- Exports:
    assets/bosses/<boss_id>.png
    assets/bosses/bosses_sprites.json
"""
import argparse
import json
import os
from collections import deque
import numpy as np
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_OUTPUT_DIR = os.path.join(REPO_ROOT, 'assets', 'bosses')
DEFAULT_SOURCE_DIRS = [
    os.path.join(REPO_ROOT, 'raw_assets', 'bosses'),
    os.path.join(REPO_ROOT, 'raw_assets'),
    r'C:\Users\PC\.gemini\antigravity\brain\d623d415-31d8-4919-bfd3-269c239af4a8\.user_uploaded',
]

# Verified visual inspection configuration for all 14 Bosses
BOSS_CONFIG = {
    'slime_king': {
        'source_file': 'media_1796539652944_10c11736.jpg',
        'alt_names': ['slime_king.png', 'slime_king.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 0.98,
        'cavity_mode': 'none',  # Protect all pure-white jelly specular highlights & brows
    },
    'goblin_warlord': {
        'source_file': 'media_1796539652859_cbd5a004.jpg',
        'alt_names': ['goblin_warlord.png', 'goblin_warlord.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.00,
        'cavity_mode': 'goblin_warlord',  # Banner holes & left-arm gaps (x<=520), protect tusks
    },
    'swamp_hydra': {
        'source_file': 'media_1796539652946_ba383e52.jpg',
        'alt_names': ['swamp_hydra.png', 'swamp_hydra.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.15,
        'cavity_mode': 'swamp_hydra',  # Coiled body gap + air behind venom drips; fangs are ivory (<245)
    },
    'swamp_scorpion_boss': {
        'source_file': 'media_1796539652859_7dce7745.jpg',
        'alt_names': ['swamp_scorpion_boss.png', 'swamp_scorpion_boss.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.05,
        'cavity_mode': 'swamp_scorpion',  # Leg/claw gaps (y>=320), protect purple venom bulb shine
    },
    'treant': {
        'source_file': 'media_1796539652941_d78f229b.jpg',
        'alt_names': ['treant.png', 'treant.jpg'],
        'default_facing': 'left',
        'is_floating': False,
        'scale_multiplier': 1.16,
        'cavity_mode': 'all_15',  # Branch/vine/root gaps (zero white body parts)
    },
    'bone_dragon': {
        'source_file': 'media_1796539652901_f30f0ddc.jpg',
        'alt_names': ['bone_dragon.png', 'bone_dragon.jpg'],
        'default_facing': 'left',
        'is_floating': False,
        'scale_multiplier': 1.18,
        'cavity_mode': 'all_15',  # Wing tears, ribs, legs, tail gaps (zero pure-white bones)
    },
    'desert_stalker': {
        'source_file': 'media_1796539652847_1782fc27.jpg',
        'alt_names': ['desert_stalker.png', 'desert_stalker.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 0.94,
        'cavity_mode': 'all_25',  # Tattered cape holes & arm/dagger loops (zero white body parts)
    },
    'sand_sorcerer': {
        'source_file': 'media_1796539652930_603a9f50.jpg',
        'alt_names': ['sand_sorcerer.png', 'sand_sorcerer.jpg'],
        'default_facing': 'right',
        'is_floating': True,
        'scale_multiplier': 1.04,
        'cavity_mode': 'all_25',  # Swirling sand ring gaps + tattered cape holes (zero white body parts)
    },
    'vampire_lord': {
        'source_file': 'media_1796539653041_a0938868.jpg',
        'alt_names': ['vampire_lord.png', 'vampire_lord.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 0.94,
        'cavity_mode': 'vampire_lord',  # Cape-cane cavity (>=200px), protect pale skin & cravat
    },
    'magma': {
        'source_file': 'media_1796539652929_4a78841e.jpg',
        'alt_names': ['magma.png', 'magma.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.16,
        'cavity_mode': 'all_25',  # Underarm & finger gaps (zero white body parts)
    },
    'frost_dragon': {
        'source_file': 'media_1796539652931_6aae1b89.jpg',
        'alt_names': ['frost_dragon.png', 'frost_dragon.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.18,
        'cavity_mode': 'frost_dragon',  # Limb/tail/horn gaps with dark border; protect white eyes & cyan core
    },
    'void_lord': {
        'source_file': 'media_1796539652747_85f463c7.jpg',
        'alt_names': ['void_lord.png', 'void_lord.jpg'],
        'default_facing': 'right',
        'is_floating': True,
        'scale_multiplier': 1.12,
        'cavity_mode': 'void_lord',  # Large tentacle/halo loops (>=120px), protect wrist/belly stars
    },
    'bloodwolf': {
        'source_file': 'media_1796539652848_3bdc2833.jpg',
        'alt_names': ['bloodwolf.png', 'bloodwolf.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 1.06,
        'cavity_mode': 'bloodwolf',  # Underarm & hanging chain gaps (y>=440), protect fangs/eyes
    },
    'mimic_king': {
        'source_file': 'media_1796539652922_58d9b1a5.jpg',
        'alt_names': ['mimic_king.png', 'mimic_king.jpg'],
        'default_facing': 'right',
        'is_floating': False,
        'scale_multiplier': 0.95,
        'cavity_mode': 'none',  # Protect all sharp white teeth
    },
}


def resolve_source_path(boss_id: str, cfg: dict, extra_dirs: list[str]) -> str | None:
    dirs = [d for d in (extra_dirs + DEFAULT_SOURCE_DIRS) if d and os.path.isdir(d)]
    # Always prioritize the exact verified source_file across all directories before alt_names
    for fname in [cfg['source_file']] + cfg.get('alt_names', []):
        for d in dirs:
            p = os.path.join(d, fname)
            if os.path.isfile(p):
                return p
    return None


def layer1_bfs_outer_white(rgba: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """
    Layer 1: Flood-fill (BFS) starting from all 4 image borders using near-white threshold
    (R, G, B >= 235) or pre-existing alpha < 20.
    Returns (rgba_with_outer_removed, outer_bg_mask).
    """
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3].astype(np.int16)
    alpha_in = rgba[:, :, 3]
    bg_cand = (alpha_in < 20) | ((rgb[:, :, 0] >= 235) & (rgb[:, :, 1] >= 235) & (rgb[:, :, 2] >= 235))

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
    return out, visited


def layer2_enclosed_white_cavities(rgba: np.ndarray, cavity_mode: str) -> tuple[np.ndarray, int]:
    """
    Layer 2: Identify interior pure-white (R, G, B >= 245) connected components remaining
    after outer BFS, and clear ONLY genuine enclosed background cavities per verified boss rules.
    Also peels any immediate 1px near-white (>= 225, sat <= 28) JPEG halo lining cleared cavities.
    """
    if cavity_mode == 'none':
        return rgba, 0

    h, w, _ = rgba.shape
    out = rgba.copy()
    rgb = out[:, :, :3].astype(np.int16)
    fg = out[:, :, 3] > 0
    pure_white = fg & (rgb[:, :, 0] >= 245) & (rgb[:, :, 1] >= 245) & (rgb[:, :, 2] >= 245)

    visited = np.zeros((h, w), dtype=bool)
    cleared_mask = np.zeros((h, w), dtype=bool)
    cleared_regions = 0

    ys, xs = np.where(pure_white)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        nbr_rgbs = []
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
                if 0 <= ny < h and 0 <= nx < w:
                    if not visited[ny, nx] and pure_white[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
                    elif not pure_white[ny, nx] and fg[ny, nx]:
                        nbr_rgbs.append(rgb[ny, nx])

        area = len(comp)
        mid_x = 0.5 * (min_x + max_x)
        mid_y = 0.5 * (min_y + max_y)
        mean_nbr_brt = float(np.mean(nbr_rgbs)) if nbr_rgbs else 0.0

        should_clear = False
        if cavity_mode == 'all_15':
            should_clear = (area >= 15)
        elif cavity_mode == 'all_25':
            should_clear = (area >= 25)
        elif cavity_mode == 'goblin_warlord':
            # Holes in red war banner + under left arm; tusks sit at x >= 590
            should_clear = (area >= 25 and max_x <= 520)
        elif cavity_mode == 'swamp_hydra':
            # Lower-left coil cavity + air pockets behind green acid drips
            should_clear = (area >= 35)
        elif cavity_mode == 'swamp_scorpion':
            # Gaps between legs/claws/carapace (y >= 320); venom sac gloss is y < 270
            should_clear = (area >= 25 and min_y >= 320)
        elif cavity_mode == 'vampire_lord':
            # Enclosed gap between cape & cane (>= 200px); protects pale face & white cravat
            should_clear = (area >= 200)
        elif cavity_mode == 'frost_dragon':
            # Protect glowing white eyes (x=620..765, y=350..405) & bright cyan crystal cores (mean_nbr_brt >= 195)
            in_eyes = (620 <= mid_x <= 765 and 350 <= mid_y <= 405)
            should_clear = (area >= 40) and (not in_eyes) and (mean_nbr_brt < 195.0)
        elif cavity_mode == 'void_lord':
            # Large tentacle/halo loops (>= 120px); protects tiny white galaxy stars on wrists & belly
            in_belly = (495 <= mid_x <= 680 and 430 <= mid_y <= 620)
            should_clear = (area >= 120) and (not in_belly)
        elif cavity_mode == 'bloodwolf':
            # Underarm loop & hanging chain loops (y >= 440); protects fangs & eyes above
            should_clear = (area >= 40 and min_y >= 440)

        if should_clear:
            for cy, cx in comp:
                out[cy, cx, 3] = 0
                cleared_mask[cy, cx] = True
            cleared_regions += 1

    # Also expand 1px into near-white JPEG compression fringe lining ONLY cleared cavities
    if cleared_regions > 0:
        pad_c = np.pad(cleared_mask, 1, mode='constant', constant_values=False)
        touches_cleared = (
            pad_c[:-2, 1:-1] | pad_c[2:, 1:-1] | pad_c[1:-1, :-2] | pad_c[1:-1, 2:] |
            pad_c[:-2, :-2] | pad_c[:-2, 2:] | pad_c[2:, :-2] | pad_c[2:, 2:]
        )
        sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
        brt = np.mean(rgb, axis=2)
        cavity_halo = (out[:, :, 3] > 0) & touches_cleared & (sat <= 32) & (brt >= 175)
        out[cavity_halo, 3] = 0

    return out, cleared_regions


def remove_corner_watermark_and_defringe(rgba: np.ndarray) -> np.ndarray:
    """
    1. Safely remove any detached small neutral-bright watermark star in the bottom-right corner
       without touching real limbs/weapons/claws.
    2. Gently de-fringe 1px bright semi-white JPEG halo pixels adjacent to alpha==0
       without biting into dark ink outlines or saturated glows.
    """
    h, w, _ = rgba.shape
    out = rgba.copy()
    fg = out[:, :, 3] > 0

    # 1) Detached bottom-right watermark star check
    br_x0 = max(0, w - 76)
    br_y0 = max(0, h - 76)
    checked = np.zeros((h, w), dtype=bool)
    rgb = out[:, :, :3].astype(np.int16)
    for sy in range(br_y0, h):
        for sx in range(br_x0, w):
            if not fg[sy, sx] or checked[sy, sx]:
                continue
            comp = []
            q = deque([(sy, sx)])
            checked[sy, sx] = True
            min_x = sx
            min_y = sy
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                if cx < min_x: min_x = cx
                if cy < min_y: min_y = cy
                if len(comp) > 700:
                    break
                for ny in range(max(0, cy - 1), min(h, cy + 2)):
                    for nx in range(max(0, cx - 1), min(w, cx + 2)):
                        if fg[ny, nx] and not checked[ny, nx]:
                            checked[ny, nx] = True
                            q.append((ny, nx))
            if len(comp) <= 600 and min_x >= w - 76 and min_y >= h - 76:
                vals = np.array([rgb[cy, cx] for cy, cx in comp])
                mean_sat = float(np.mean(vals.max(axis=1) - vals.min(axis=1)))
                mean_brt = float(np.mean(vals))
                if mean_sat <= 24.0 and mean_brt >= 135.0:
                    for cy, cx in comp:
                        out[cy, cx, 3] = 0

    # 2) Subtle 1px exterior halo de-fringe (bright neutral semi-white touching transparent background)
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    has_bg_nbr = (
        (~pad_fg[:-2, 1:-1]) | (~pad_fg[2:, 1:-1]) |
        (~pad_fg[1:-1, :-2]) | (~pad_fg[1:-1, 2:])
    )
    sat = np.max(rgb, axis=2) - np.min(rgb, axis=2)
    brt = np.mean(rgb, axis=2)
    fringe = fg & has_bg_nbr & (sat <= 26) & (brt >= 185)
    out[fringe, 3] = 0

    # Drop 1px isolated orphan JPEG flecks (0 foreground 8-neighbors)
    fg = out[:, :, 3] > 0
    pad_fg = np.pad(fg, 1, mode='constant', constant_values=False)
    nbr_cnt = (
        pad_fg[:-2, :-2].astype(np.int16) + pad_fg[:-2, 1:-1] + pad_fg[:-2, 2:] +
        pad_fg[1:-1, :-2] + pad_fg[1:-1, 2:] +
        pad_fg[2:, :-2] + pad_fg[2:, 1:-1] + pad_fg[2:, 2:]
    )
    out[fg & (nbr_cnt == 0), 3] = 0
    return out


def auto_crop_with_padding(rgba: np.ndarray, pad: int = 2, max_dim: int = 0) -> Image.Image:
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


def process_boss(boss_id: str, cfg: dict, extra_dirs: list[str], out_dir: str, max_dim: int) -> dict:
    src_path = resolve_source_path(boss_id, cfg, extra_dirs)
    if not src_path:
        raise FileNotFoundError(f'Missing source image for {boss_id}: expected {cfg["source_file"]}')

    raw_img = Image.open(src_path).convert('RGBA')
    raw_arr = np.array(raw_img)

    cleaned, _ = layer1_bfs_outer_white(raw_arr)
    cleaned, cleared_cavities = layer2_enclosed_white_cavities(cleaned, cfg['cavity_mode'])
    cleaned = remove_corner_watermark_and_defringe(cleaned)

    out_img = auto_crop_with_padding(cleaned, pad=2, max_dim=max_dim)
    os.makedirs(out_dir, exist_ok=True)
    out_name = f'{boss_id}.png'
    out_path = os.path.join(out_dir, out_name)
    out_img.save(out_path, 'PNG', optimize=True)

    return {
        'id': boss_id,
        'sourceFile': os.path.basename(src_path),
        'file': f'assets/bosses/{out_name}',
        'width': int(out_img.width),
        'height': int(out_img.height),
        'aspectRatio': round(out_img.width / float(out_img.height), 4),
        'defaultFacing': cfg['default_facing'],
        'isFloating': bool(cfg['is_floating']),
        'scaleMultiplier': float(cfg['scale_multiplier']),
        'clearedCavities': int(cleared_cavities),
    }


def main():
    parser = argparse.ArgumentParser(description='Process all 14 Aetheria Chronicles Boss sprites.')
    parser.add_argument('--input-dir', '-i', action='append', default=[], help='Additional raw boss folder(s)')
    parser.add_argument('--output-dir', '-o', default=DEFAULT_OUTPUT_DIR, help='Output assets/bosses directory')
    parser.add_argument('--max-dim', type=int, default=512, help='Optional max dimension using Image.NEAREST (0 = keep native cropped size)')
    args = parser.parse_args()

    metadata = {}
    print(f'{"Boss ID":<20} | {"Source":<33} | {"PNG (WxH)":<11} | {"Ratio":<6} | {"Facing":<6} | {"Float":<5} | {"Scale":<5} | Cavities')
    print('-' * 116)
    for boss_id, cfg in BOSS_CONFIG.items():
        info = process_boss(boss_id, cfg, args.input_dir, args.output_dir, args.max_dim)
        metadata[boss_id] = {
            'file': info['file'],
            'width': info['width'],
            'height': info['height'],
            'aspectRatio': info['aspectRatio'],
            'defaultFacing': info['defaultFacing'],
            'isFloating': info['isFloating'],
            'scaleMultiplier': info['scaleMultiplier'],
        }
        dim_str = f"{info['width']}x{info['height']}"
        print(f"{boss_id:<20} | {info['sourceFile']:<33} | {dim_str:<11} | {info['aspectRatio']:<6.4f} | "
              f"{info['defaultFacing']:<6} | {str(info['isFloating']):<5} | {info['scaleMultiplier']:<5.2f} | {info['clearedCavities']}")

    meta_path = os.path.join(args.output_dir, 'bosses_sprites.json')
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)
    print(f'\nSaved {len(metadata)} boss PNGs + metadata -> {meta_path}')


if __name__ == '__main__':
    main()
