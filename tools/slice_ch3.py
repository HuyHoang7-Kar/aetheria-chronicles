#!/usr/bin/env python3
"""
Process Chapter III (Sa Mac Pharaoh) image sources into 8 transparent PNG sprites:

  raw_assets/sand_sorcerer.(png|jpg)   -> assets/bosses/sand_sorcerer.png   (height 460px)
  raw_assets/desert_stalker.(png|jpg)  -> assets/bosses/desert_stalker.png  (height 360px)
  raw_assets/grid_ch3_assets.(jpg|png) -> 3 columns x 2 rows, EQUAL split, left->right / top->bottom:
      cell 1 -> assets/vfx/bosses/boss_proj_sand_spear.png (192px)
      cell 2 -> assets/props/bone_dragon_nest.png          (256px)
      cell 3 -> assets/vfx/bosses/boss_bone_spike.png      (160px)
      cell 4 -> assets/items/oasis_elixir.png              (128px)
      cell 5 -> assets/items/mirage_cloak_charm.png        (128px)
      cell 6 -> assets/props/stalker_totem.png             (220px)

Uses 4-edge exterior BFS flood-fill of near-white background (+ enclosed pure-white
pocket cleanup for the two big boss silhouettes) + 1px anti-halo edge feathering,
tight crop and LANCZOS resize. Requires: pip install pillow numpy
(tools/slice_ch3_win.ps1 is a dependency-free Windows equivalent.)
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "raw_assets"

BOSS_SPECS = [
    # (source stem, output, target height, clean enclosed white pockets)
    ("sand_sorcerer",  "assets/bosses/sand_sorcerer.png",  460, True),
    ("desert_stalker", "assets/bosses/desert_stalker.png", 360, True),
]

GRID_COLS, GRID_ROWS = 3, 2
GRID_SPECS = [
    ("assets/vfx/bosses/boss_proj_sand_spear.png", 192),
    ("assets/props/bone_dragon_nest.png",          256),
    ("assets/vfx/bosses/boss_bone_spike.png",      160),
    ("assets/items/oasis_elixir.png",              128),
    ("assets/items/mirage_cloak_charm.png",        128),
    ("assets/props/stalker_totem.png",             220),
]


def find_source(stem: str):
    for ext in (".png", ".jpg", ".jpeg"):
        p = RAW_DIR / f"{stem}{ext}"
        if p.exists():
            return p
    return None


def remove_white_bg(img: Image.Image, clean_pockets: bool = False) -> Image.Image:
    arr = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    is_outer = (r >= 240) & (g >= 240) & (b >= 240)
    cleared = np.zeros((h, w), dtype=bool)
    q = deque()

    def seed(y, x):
        if is_outer[y, x] and not cleared[y, x]:
            cleared[y, x] = True
            q.append((y, x))

    for x in range(w):
        seed(0, x)
        seed(h - 1, x)
    for y in range(h):
        seed(y, 0)
        seed(y, w - 1)

    while q:  # 4-neighbour BFS
        cy, cx = q.popleft()
        for ny, nx in ((cy, cx - 1), (cy, cx + 1), (cy - 1, cx), (cy + 1, cx)):
            if 0 <= ny < h and 0 <= nx < w and not cleared[ny, nx] and is_outer[ny, nx]:
                cleared[ny, nx] = True
                q.append((ny, nx))

    if clean_pockets:
        sat_all = (np.maximum(np.maximum(r, g), b).astype(np.int32)
                   - np.minimum(np.minimum(r, g), b).astype(np.int32))
        cleared |= (~cleared) & (r >= 248) & (g >= 248) & (b >= 248) & (sat_all <= 6)

    arr[cleared, 3] = 0
    arr[cleared, :3] = 0

    # 1px anti-halo feathering of near-white fringe touching the cleared area
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= cleared[:-1, :]
    adj[:-1, :] |= cleared[1:, :]
    adj[:, 1:] |= cleared[:, :-1]
    adj[:, :-1] |= cleared[:, 1:]
    luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
    sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
    halo = (~cleared) & adj & (luma > 208) & (sat < 30)
    hard = halo & (luma >= 234)
    arr[hard, 3] = 0
    soft = halo & (~hard)
    if np.any(soft):
        keep = np.clip((234.0 - luma[soft]) / 26.0, 0.15, 0.82)
        arr[soft, 3] = np.rint(arr[soft, 3].astype(np.float32) * keep).astype(np.uint8)

    return Image.fromarray(arr, mode="RGBA")


def crop_tight(rgba: Image.Image, pad: int = 2) -> Image.Image:
    arr = np.array(rgba)
    ys, xs = np.nonzero(arr[:, :, 3] >= 12)
    if len(xs) == 0:
        return rgba
    return rgba.crop((
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(rgba.width, int(xs.max()) + pad + 1),
        min(rgba.height, int(ys.max()) + pad + 1),
    ))


def resize_and_save(rgba: Image.Image, out_rel: str, target_h=None, max_dim=None):
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    if target_h:
        scale = target_h / max(1, rgba.height)
    else:
        scale = min(1.0, (max_dim or 128) / max(1, max(rgba.width, rgba.height)))
    ow = max(1, int(round(rgba.width * scale)))
    oh = max(1, int(round(rgba.height * scale)))
    out = rgba.resize((ow, oh), lanczos) if (ow, oh) != rgba.size else rgba
    out_path = REPO_ROOT / out_rel
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, format="PNG", optimize=True)
    return ow, oh, out_path.stat().st_size


def main() -> None:
    n = 0
    for stem, out_rel, target_h, clean_p in BOSS_SPECS:
        src = find_source(stem)
        if not src:
            print(f"  [skip] raw_assets/{stem}.(png|jpg) not found")
            continue
        rgba = crop_tight(remove_white_bg(Image.open(src).convert("RGB"), clean_pockets=clean_p))
        w, h, sz = resize_and_save(rgba, out_rel, target_h=target_h)
        n += 1
        print(f"  [{n:02d}/08] {out_rel:<46} {w:3d}x{h:<3d} {sz / 1024:6.1f} KB")

    grid_src = find_source("grid_ch3_assets")
    if grid_src:
        grid = Image.open(grid_src).convert("RGB")
        gw, gh = grid.size
        for idx, (out_rel, max_dim) in enumerate(GRID_SPECS):
            row, col = divmod(idx, GRID_COLS)
            box = (
                round(gw * col / GRID_COLS), round(gh * row / GRID_ROWS),
                round(gw * (col + 1) / GRID_COLS), round(gh * (row + 1) / GRID_ROWS),
            )
            rgba = crop_tight(remove_white_bg(grid.crop(box), clean_pockets=False))
            w, h, sz = resize_and_save(rgba, out_rel, max_dim=max_dim)
            n += 1
            print(f"  [{n:02d}/08] {out_rel:<46} {w:3d}x{h:<3d} {sz / 1024:6.1f} KB")
    else:
        print("  [skip] raw_assets/grid_ch3_assets.(jpg|png) not found")

    print(f"EXPORTED {n}/8 CH.III SPRITES.")


if __name__ == "__main__":
    main()
