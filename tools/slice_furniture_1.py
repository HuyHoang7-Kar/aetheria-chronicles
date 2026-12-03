#!/usr/bin/env python3
"""
Slice 3x3 furniture sprite sheet (`raw_assets/grid_furniture_1.jpg`) into 9 clean
transparent PNG sprites using Pillow + NumPy.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_PATH = REPO_ROOT / "raw_assets" / "grid_furniture_1.jpg"
INSET_PX = 8

# (output_rel_path, max_dim, clear_enclosed_white)
SPECS = [
    ("assets/furniture/bed_adventurer.png",    256, False),
    ("assets/furniture/table_candle.png",      256, False),
    ("assets/furniture/rug_red.png",           256, False),
    ("assets/furniture/weapon_rack.png",       256, True),
    ("assets/furniture/bookshelf.png",         256, False),
    ("assets/furniture/tea_table.png",         256, False),
    ("assets/furniture/velvet_chair.png",      128, True),
    ("assets/furniture/warm_fireplace.png",    256, False),
    ("assets/furniture/golden_chandelier.png", 256, True),
]


def remove_white_bg(cell: Image.Image, clear_enclosed: bool = False):
    arr = np.array(cell.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # 1. Outer BFS Flood-Fill from all 4 borders (R>=240, G>=240, B>=240)
    is_outer_white = (r >= 240) & (g >= 240) & (b >= 240)
    cleared = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_outer_white[0, x] and not cleared[0, x]:
            cleared[0, x] = True; q.append((0, x))
        if is_outer_white[h - 1, x] and not cleared[h - 1, x]:
            cleared[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_outer_white[y, 0] and not cleared[y, 0]:
            cleared[y, 0] = True; q.append((y, 0))
        if is_outer_white[y, w - 1] and not cleared[y, w - 1]:
            cleared[y, w - 1] = True; q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cx > 0 and not cleared[cy, cx - 1] and is_outer_white[cy, cx - 1]:
            cleared[cy, cx - 1] = True; q.append((cy, cx - 1))
        if cx + 1 < w and not cleared[cy, cx + 1] and is_outer_white[cy, cx + 1]:
            cleared[cy, cx + 1] = True; q.append((cy, cx + 1))
        if cy > 0 and not cleared[cy - 1, cx] and is_outer_white[cy - 1, cx]:
            cleared[cy - 1, cx] = True; q.append((cy - 1, cx))
        if cy + 1 < h and not cleared[cy + 1, cx] and is_outer_white[cy + 1, cx]:
            cleared[cy + 1, cx] = True; q.append((cy + 1, cx))

    # 2. Enclosed pure-white clearing (R>=245, G>=245, B>=245, neutral chroma <= 10)
    #    Keeps warm cream candles intact while clearing interior frame/spoke holes!
    holes_cleared = 0
    if clear_enclosed:
        mx = np.maximum(np.maximum(r, g), b)
        mn = np.minimum(np.minimum(r, g), b)
        is_pure_white = (~cleared) & (r >= 245) & (g >= 245) & (b >= 245) & ((mx - mn) <= 10)
        seen = np.zeros((h, w), dtype=bool)
        ys, xs = np.nonzero(is_pure_white)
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
                        # Grow slightly into near-white anti-alias rim inside hole
                        nr, ng, nb = int(r[ny, nx]), int(g[ny, nx]), int(b[ny, nx])
                        if nr >= 235 and ng >= 235 and nb >= 235 and (max(nr, ng, nb) - min(nr, ng, nb)) <= 16:
                            seen[ny, nx] = True
                            cq.append((ny, nx))
            if len(comp) >= 10:
                holes_cleared += 1
                for cy, cx in comp:
                    cleared[cy, cx] = True

    arr[cleared, 3] = 0

    # 3. Light 2-pass anti-halo edge feathering along alpha boundary
    for _ in range(2):
        adj = np.zeros((h, w), dtype=bool)
        adj[1:, :] |= cleared[:-1, :]
        adj[:-1, :] |= cleared[1:, :]
        adj[:, 1:] |= cleared[:, :-1]
        adj[:, :-1] |= cleared[:, 1:]
        luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
        sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
        border_halo = (~cleared) & adj & (luma > 195) & (sat < 36)
        hard = border_halo & (luma > 232)
        arr[hard, 3] = 0
        cleared[hard] = True
        soft = border_halo & (~hard)
        if np.any(soft):
            keep = np.clip((238.0 - luma[soft]) / 46.0, 0.0, 0.78)
            arr[soft, 3] = (arr[soft, 3].astype(np.float32) * keep).astype(np.uint8)

    return Image.fromarray(arr, mode="RGBA"), holes_cleared


def main():
    if not SRC_PATH.exists():
        raise FileNotFoundError(f"Missing source grid: {SRC_PATH}")

    img = Image.open(SRC_PATH).convert("RGB")
    w, h = img.size
    cw, ch = w / 3.0, h / 3.0
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    print(f"Loaded {SRC_PATH} ({w}x{h})")

    for idx, (out_rel, max_dim, clear_enc) in enumerate(SPECS):
        row, col = divmod(idx, 3)
        x0 = int(round(col * cw)) + INSET_PX
        y0 = int(round(row * ch)) + INSET_PX
        x1 = int(round((col + 1) * cw)) - INSET_PX
        y1 = int(round((row + 1) * ch)) - INSET_PX
        cell = img.crop((x0, y0, x1, y1))
        rgba, holes = remove_white_bg(cell, clear_enclosed=clear_enc)

        # Tight getbbox() crop with 2px safe pad so dark ink outlines never clip
        bbox = rgba.getbbox()
        if bbox:
            bx0 = max(0, bbox[0] - 2)
            by0 = max(0, bbox[1] - 2)
            bx1 = min(rgba.width, bbox[2] + 2)
            by1 = min(rgba.height, bbox[3] + 2)
            rgba = rgba.crop((bx0, by0, bx1, by1))

        scale = min(1.0, max_dim / max(rgba.width, rgba.height))
        out_w = max(1, int(round(rgba.width * scale)))
        out_h = max(1, int(round(rgba.height * scale)))
        resized = rgba.resize((out_w, out_h), lanczos)

        out_path = REPO_ROOT / out_rel
        out_path.parent.mkdir(parents=True, exist_ok=True)
        resized.save(out_path, format="PNG", optimize=True)
        print(f"  [{idx + 1}/9] {out_rel}: {out_w}x{out_h} (holes_cleared={holes})")

    print("ALL 9 FURNITURE PNGS EXPORTED SUCCESSFULLY.")


if __name__ == "__main__":
    main()
