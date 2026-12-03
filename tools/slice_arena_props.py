#!/usr/bin/env python3
"""
Slice borderless 3x3 white-background arena props & Nova drone sheet
(`raw_assets/grid_arena_props.jpg`) into 10 transparent PNG sprites in `assets/props/`
using Pillow + NumPy.

Rules:
- Strictly 4-edge exterior BFS flood-fill ONLY (NEVER deletes interior white areas,
  preserving Void Rift core, Drone glowing eye, and Ice Crystal highlights).
- Default cells (1,3,4,5,7,8,9): exterior BFS threshold R,G,B >= 240 + light 1px feather.
- Cell 6 (boss_ritual_ch6.png & arena_ice_crystal.png): strict threshold R,G,B >= 248.
- Cell 2 (boss_ritual_ch2.png): exterior BFS >= 238 + gentle pale-mint glow alpha feather.
- Tight getbbox() crop + aspect-preserving LANCZOS resize to exact target max dimensions.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_PATH = REPO_ROOT / "raw_assets" / "grid_arena_props.jpg"

# Each cell index (0..8) maps to (mode, list of (out_rel_path, max_dim))
CELL_SPECS = [
    ("default",      [("assets/props/boss_ritual_ch1.png", 256)]),
    ("glow_swamp",   [("assets/props/boss_ritual_ch2.png", 256)]),
    ("default",      [("assets/props/boss_ritual_ch3.png", 256)]),
    ("default",      [("assets/props/boss_ritual_ch4.png", 256)]),
    ("default",      [("assets/props/boss_ritual_ch5.png", 256)]),
    ("strict_ice",   [("assets/props/boss_ritual_ch6.png", 256), ("assets/props/arena_ice_crystal.png", 192)]),
    ("default",      [("assets/props/boss_ritual_ch7.png", 256)]),
    ("default",      [("assets/props/arena_pillar.png",    256)]),
    ("default",      [("assets/props/nova_drone.png",      128)]),
]


def remove_white_bg_exterior(cell: Image.Image, mode: str) -> Image.Image:
    arr = np.array(cell.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    outer_th = 248 if mode == "strict_ice" else (238 if mode == "glow_swamp" else 240)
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

    arr[cleared, 3] = 0
    arr[cleared, :3] = 0

    # Cell 2 (boss_ritual_ch2): softly feather pale mint-green glow adjacent to cleared white bg
    if mode == "glow_swamp":
        for _ in range(10):
            adj = np.zeros((h, w), dtype=bool)
            adj[1:, :] |= cleared[:-1, :]
            adj[:-1, :] |= cleared[1:, :]
            adj[:, 1:] |= cleared[:, :-1]
            adj[:, :-1] |= cleared[:, 1:]
            luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
            sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
            pale_mint = (~cleared) & adj & (luma > 204) & (g >= r) & (g >= b) & (sat < 68)
            if not np.any(pale_mint):
                break
            very_pale = pale_mint & (luma >= 234)
            arr[very_pale, 3] = 0
            cleared[very_pale] = True
            mid_glow = pale_mint & (~very_pale)
            if np.any(mid_glow):
                keep = np.clip((238.0 - luma[mid_glow]) / 38.0, 0.0, 0.72)
                arr[mid_glow, 3] = np.rint(arr[mid_glow, 3].astype(np.float32) * keep).astype(np.uint8)
                cleared[mid_glow] = True

    # Light 1px anti-halo edge feathering on boundary pixels adjacent to exterior background
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= cleared[:-1, :]
    adj[:-1, :] |= cleared[1:, :]
    adj[:, 1:] |= cleared[:, :-1]
    adj[:, :-1] |= cleared[:, 1:]
    luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
    sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
    min_luma = 236 if mode == "strict_ice" else 208
    max_sat = 14 if mode == "strict_ice" else 30
    hard_luma = 246 if mode == "strict_ice" else 234
    halo = (~cleared) & adj & (luma > min_luma) & (sat < max_sat)
    hard = halo & (luma >= hard_luma)
    arr[hard, 3] = 0
    soft = halo & (~hard)
    if np.any(soft):
        denom = float(max(1, hard_luma - min_luma))
        keep = np.clip((hard_luma - luma[soft]) / denom, 0.15, 0.82)
        arr[soft, 3] = np.rint(arr[soft, 3].astype(np.float32) * keep).astype(np.uint8)

    return Image.fromarray(arr, mode="RGBA")


def main() -> None:
    if not SRC_PATH.exists():
        raise FileNotFoundError(f"Missing source grid: {SRC_PATH}")

    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    img = Image.open(SRC_PATH).convert("RGB")
    w, h = img.size
    cw, ch = w / 3.0, h / 3.0
    print(f"Loaded {SRC_PATH.name} ({w}x{h})")

    total = 0
    for idx, (mode, outputs) in enumerate(CELL_SPECS):
        row, col = divmod(idx, 3)
        x0, y0 = int(round(col * cw)), int(round(row * ch))
        x1, y1 = int(round((col + 1) * cw)), int(round((row + 1) * ch))
        cell = img.crop((x0, y0, x1, y1))
        rgba = remove_white_bg_exterior(cell, mode)

        # Tight crop around visible pixels (alpha >= 12) + 2px pad
        arr = np.array(rgba)
        ys, xs = np.nonzero(arr[:, :, 3] >= 12)
        if len(xs) > 0:
            bx0 = max(0, int(xs.min()) - 2)
            by0 = max(0, int(ys.min()) - 2)
            bx1 = min(rgba.width, int(xs.max()) + 3)
            by1 = min(rgba.height, int(ys.max()) + 3)
            rgba = rgba.crop((bx0, by0, bx1, by1))

        for out_rel, max_dim in outputs:
            scale = min(1.0, max_dim / max(rgba.width, rgba.height))
            out_w = max(1, int(round(rgba.width * scale)))
            out_h = max(1, int(round(rgba.height * scale)))
            resized = rgba.resize((out_w, out_h), lanczos) if (out_w != rgba.width or out_h != rgba.height) else rgba
            out_path = REPO_ROOT / out_rel
            out_path.parent.mkdir(parents=True, exist_ok=True)
            resized.save(out_path, format="PNG", optimize=True)
            fsize = out_path.stat().st_size
            total += 1
            print(f"  [{total:02d}/10] {out_rel:<38} {out_w:3d}x{out_h:<3d} {fsize / 1024:6.1f} KB  mode={mode}")

    print(f"EXPORTED {total}/10 ARENA PROP PNGS SUCCESSFULLY.")


if __name__ == "__main__":
    main()
