#!/usr/bin/env python3
"""
Slice two borderless 3x3 furniture sprite sheets (`raw_assets/grid_furniture_2.jpg`
and `raw_assets/grid_furniture_3.jpg`, 8 items each, skipping empty cell 9)
into the final 16 transparent PNG sprites for Aetheria Chronicles using Pillow + NumPy.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent

# Modes:
#   "default"        -> 4-border BFS (R,G,B >= 240) + light edge feather
#   "protect_bright" -> 4-border BFS ONLY (strict R,G,B >= 246) preserving snow/ice/glass/bone
#   "enclosed_holes" -> 4-border BFS (>=240) + interior pure-white holes (>=246, chroma<=10)
#   "glow_mushroom"  -> 4-border BFS (>=238) + interior holes (>=245) + soft mint-halo alpha
BATCHES = [
    (
        REPO_ROOT / "raw_assets" / "grid_furniture_2.jpg",
        [
            ("assets/furniture/flower_pot.png",               128, "default"),
            ("assets/furniture/potted_tree.png",              128, "default"),
            ("assets/furniture/wall_painting.png",            256, "protect_bright"),
            ("assets/furniture/window_curtains.png",          256, "enclosed_holes"),
            ("assets/furniture/royal_carpet.png",             256, "default"),
            ("assets/furniture/drop_flower_swing.png",        256, "enclosed_holes"),
            ("assets/furniture/drop_slime_crown_cabinet.png", 256, "protect_bright"),
            ("assets/furniture/drop_glow_mushroom_lamp.png",  128, "glow_mushroom"),
        ],
    ),
    (
        REPO_ROOT / "raw_assets" / "grid_furniture_3.jpg",
        [
            ("assets/furniture/drop_ancient_bonsai.png",      256, "enclosed_holes"),
            ("assets/furniture/drop_pharaoh_cat.png",         128, "default"),
            ("assets/furniture/drop_bone_dragon_head.png",    256, "protect_bright"),
            ("assets/furniture/drop_vampire_chandelier.png",  256, "enclosed_holes"),
            ("assets/furniture/drop_mini_coffin.png",         256, "default"),
            ("assets/furniture/drop_mini_lava_hearth.png",    256, "default"),
            ("assets/furniture/drop_frost_crystal_statue.png",256, "protect_bright"),
            ("assets/furniture/drop_floating_galaxy_orb.png", 128, "enclosed_holes"),
        ],
    ),
]


def remove_bg(cell: Image.Image, mode: str):
    arr = np.array(cell.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    outer_th = 246 if mode == "protect_bright" else (238 if mode == "glow_mushroom" else 240)
    is_outer = (r >= outer_th) & (g >= outer_th) & (b >= outer_th)
    cleared = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_outer[0, x] and not cleared[0, x]:
            cleared[0, x] = True; q.append((0, x))
        if is_outer[h - 1, x] and not cleared[h - 1, x]:
            cleared[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_outer[y, 0] and not cleared[y, 0]:
            cleared[y, 0] = True; q.append((y, 0))
        if is_outer[y, w - 1] and not cleared[y, w - 1]:
            cleared[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cx > 0 and not cleared[cy, cx - 1] and is_outer[cy, cx - 1]:
            cleared[cy, cx - 1] = True; q.append((cy, cx - 1))
        if cx + 1 < w and not cleared[cy, cx + 1] and is_outer[cy, cx + 1]:
            cleared[cy, cx + 1] = True; q.append((cy, cx + 1))
        if cy > 0 and not cleared[cy - 1, cx] and is_outer[cy - 1, cx]:
            cleared[cy - 1, cx] = True; q.append((cy - 1, cx))
        if cy + 1 < h and not cleared[cy + 1, cx] and is_outer[cy + 1, cx]:
            cleared[cy + 1, cx] = True; q.append((cy + 1, cx))

    holes_cleared = 0
    if mode in ("enclosed_holes", "glow_mushroom"):
        hole_th = 245 if mode == "glow_mushroom" else 246
        hole_chroma = 14 if mode == "glow_mushroom" else 10
        mx = np.maximum(np.maximum(r, g), b)
        mn = np.minimum(np.minimum(r, g), b)
        is_hole_seed = (~cleared) & (r >= hole_th) & (g >= hole_th) & (b >= hole_th) & ((mx - mn) <= hole_chroma)
        seen = np.zeros((h, w), dtype=bool)
        ys, xs = np.nonzero(is_hole_seed)
        for sy, sx in zip(ys, xs):
            if seen[sy, sx] or cleared[sy, sx]:
                continue
            comp = []
            cq = deque([(sy, sx)])
            seen[sy, sx] = True
            while cq:
                cy, cx = cq.popleft()
                comp.append((cy, cx))
                for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                    if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and not cleared[ny, nx]:
                        nr, ng, nb = int(r[ny, nx]), int(g[ny, nx]), int(b[ny, nx])
                        if nr >= hole_th - 10 and ng >= hole_th - 10 and nb >= hole_th - 10 and (max(nr, ng, nb) - min(nr, ng, nb)) <= hole_chroma + 6:
                            seen[ny, nx] = True
                            cq.append((ny, nx))
            if len(comp) >= 8:
                holes_cleared += 1
                for cy, cx in comp:
                    cleared[cy, cx] = True

    arr[cleared, 3] = 0

    # Special soft mint-green outer halo blending for drop_glow_mushroom_lamp
    if mode == "glow_mushroom":
        # Expand softly outward from cleared white into pale chalky mint-green halo pixels (no dark ink touched!)
        halo_passes = 10
        for _ in range(halo_passes):
            adj = np.zeros((h, w), dtype=bool)
            adj[1:, :] |= cleared[:-1, :]
            adj[:-1, :] |= cleared[1:, :]
            adj[:, 1:] |= cleared[:, :-1]
            adj[:, :-1] |= cleared[:, 1:]
            luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
            sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
            # Pale whitish-green exterior glow has high luma (>200) and green >= red & blue
            is_pale_glow = (~cleared) & adj & (luma > 202) & (g >= r) & (g >= b) & (sat < 68)
            if not np.any(is_pale_glow):
                break
            # Fade very bright white-haze pixels completely transparent; turn mid pale-green into clean translucent mint
            very_bright = is_pale_glow & (luma >= 232)
            arr[very_bright, 3] = 0
            cleared[very_bright] = True
            mid_glow = is_pale_glow & (~very_bright)
            if np.any(mid_glow):
                alpha_scale = np.clip((236.0 - luma[mid_glow]) / 40.0, 0.0, 0.65)
                arr[mid_glow, 3] = (arr[mid_glow, 3].astype(np.float32) * alpha_scale).astype(np.uint8)
                cleared[mid_glow] = True  # allow next pass to step cleanly inward up to the dark outline

    # Standard anti-halo edge feathering
    passes = 1 if mode == "protect_bright" else 2
    for _ in range(passes):
        adj = np.zeros((h, w), dtype=bool)
        adj[1:, :] |= cleared[:-1, :]
        adj[:-1, :] |= cleared[1:, :]
        adj[:, 1:] |= cleared[:, :-1]
        adj[:, :-1] |= cleared[:, 1:]
        luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
        sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
        min_luma = 222 if mode == "protect_bright" else 195
        max_sat = 22 if mode == "protect_bright" else 36
        border_halo = (~cleared) & adj & (luma > min_luma) & (sat < max_sat)
        hard = border_halo & (luma > (240 if mode == "protect_bright" else 232))
        arr[hard, 3] = 0
        cleared[hard] = True
        soft = border_halo & (~hard)
        if np.any(soft):
            keep = np.clip((244.0 - luma[soft]) / 46.0, 0.0, 0.78)
            arr[soft, 3] = (arr[soft, 3].astype(np.float32) * keep).astype(np.uint8)

    return Image.fromarray(arr, mode="RGBA"), holes_cleared


def main():
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    total = 0
    for src_path, specs in BATCHES:
        if not src_path.exists():
            raise FileNotFoundError(f"Missing source grid: {src_path}")
        img = Image.open(src_path).convert("RGB")
        w, h = img.size
        cw, ch = w / 3.0, h / 3.0
        print(f"Loaded {src_path.name} ({w}x{h})")
        for idx, (out_rel, max_dim, mode) in enumerate(specs):
            row, col = divmod(idx, 3)
            x0, y0 = int(round(col * cw)), int(round(row * ch))
            x1, y1 = int(round((col + 1) * cw)), int(round((row + 1) * ch))
            cell = img.crop((x0, y0, x1, y1))
            rgba, holes = remove_bg(cell, mode)
            bbox = rgba.getbbox()
            if bbox:
                bx0 = max(0, bbox[0] - 2); by0 = max(0, bbox[1] - 2)
                bx1 = min(rgba.width, bbox[2] + 2); by1 = min(rgba.height, bbox[3] + 2)
                rgba = rgba.crop((bx0, by0, bx1, by1))
            scale = min(1.0, max_dim / max(rgba.width, rgba.height))
            out_w = max(1, int(round(rgba.width * scale)))
            out_h = max(1, int(round(rgba.height * scale)))
            resized = rgba.resize((out_w, out_h), lanczos)
            out_path = REPO_ROOT / out_rel
            out_path.parent.mkdir(parents=True, exist_ok=True)
            resized.save(out_path, format="PNG", optimize=True)
            total += 1
            print(f"  [{total}/16] {out_rel}: {out_w}x{out_h} (mode={mode}, holes={holes})")
    print("ALL 16 FURNITURE PNGS EXPORTED SUCCESSFULLY.")


if __name__ == "__main__":
    main()
