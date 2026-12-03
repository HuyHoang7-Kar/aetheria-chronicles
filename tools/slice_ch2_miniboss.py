#!/usr/bin/env python3
"""
Process 3 Ch.II Mini-Boss & Venom Dual-Seal image sources into 8 transparent PNG sprites:
  - raw_assets/swamp_hydra.png         -> assets/bosses/swamp_hydra.png         (height 380px)
  - raw_assets/swamp_scorpion_boss.png -> assets/bosses/swamp_scorpion_boss.png (height 380px)
  - raw_assets/grid_ch2_miniboss.jpg (first 6 cells: 3 cols x 2 rows or rows 1-2 of 3x3):
      1 -> assets/props/hydra_nest.png              (max 256px)
      2 -> assets/props/scorpion_nest.png           (max 256px)
      3 -> assets/mobs/toxic_flower_turret.png      (max 192px)
      4 -> assets/items/miniboss_mat_2.png          (max 128px)
      5 -> assets/items/hydra_venom_sac.png         (max 128px)
      6 -> assets/items/scorpion_carapace_charm.png (max 128px)

Uses 4-edge exterior BFS flood-fill (plus enclosed pure-white pocket cleanup for
multi-neck/claw silhouettes) + 1px anti-halo edge feathering + LANCZOS resize.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "raw_assets"

GRID_SPECS = [
    ("assets/props/hydra_nest.png",              256),
    ("assets/props/scorpion_nest.png",           256),
    ("assets/mobs/toxic_flower_turret.png",      192),
    ("assets/items/miniboss_mat_2.png",          128),
    ("assets/items/hydra_venom_sac.png",         128),
    ("assets/items/scorpion_carapace_charm.png", 128),
]


def find_white_gutters(arr_rgb: np.ndarray, axis: int, count: int) -> list[int]:
    """Find split coordinates along white gutters dividing `count` cells."""
    h, w, _ = arr_rgb.shape
    length = h if axis == 0 else w
    is_white = np.all(arr_rgb >= 236, axis=2)
    empty_line = np.all(is_white, axis=1 if axis == 0 else 0)
    cuts = [0]
    for i in range(1, count):
        target = int(round(length * i / count))
        win = max(12, length // (count * 3))
        lo = max(1, target - win)
        hi = min(length - 1, target + win)
        candidates = np.nonzero(empty_line[lo:hi])[0]
        if len(candidates) > 0:
            best = int(lo + candidates[len(candidates) // 2])
            cuts.append(best)
        else:
            cuts.append(target)
    cuts.append(length)
    return cuts


def remove_white_bg(img: Image.Image, clean_pockets: bool = False) -> Image.Image:
    arr = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    is_outer = (r >= 240) & (g >= 240) & (b >= 240)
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

    if clean_pockets:
        sat_all = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
        cleared |= (~cleared) & (r >= 248) & (g >= 248) & (b >= 248) & (sat_all <= 6)

    arr[cleared, 3] = 0
    arr[cleared, :3] = 0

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


def resize_and_save(rgba: Image.Image, out_rel: str, target_h: int | None = None, max_dim: int | None = None) -> tuple[int, int, int]:
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    scale = (target_h / max(1, rgba.height)) if target_h else min(1.0, (max_dim or 128) / max(1, max(rgba.width, rgba.height)))
    ow = max(1, int(round(rgba.width * scale)))
    oh = max(1, int(round(rgba.height * scale)))
    resized = rgba.resize((ow, oh), lanczos) if (ow != rgba.width or oh != rgba.height) else rgba
    out_path = REPO_ROOT / out_rel
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resized.save(out_path, format="PNG", optimize=True)
    return ow, oh, out_path.stat().st_size


def main() -> None:
    n = 0
    for src_name, out_rel, clean_p in [
        ("swamp_hydra",         "assets/bosses/swamp_hydra.png",         True),
        ("swamp_scorpion_boss", "assets/bosses/swamp_scorpion_boss.png", True),
    ]:
        p = RAW_DIR / f"{src_name}.png"
        if not p.exists():
            p = RAW_DIR / f"{src_name}.jpg"
        if p.exists():
            rgba = crop_tight(remove_white_bg(Image.open(p).convert("RGB"), clean_pockets=clean_p))
            w, h, sz = resize_and_save(rgba, out_rel, target_h=380)
            n += 1
            print(f"  [{n:02d}/08] {out_rel:<40} {w:3d}x{h:<3d} {sz/1024:6.1f} KB")

    grid_p = RAW_DIR / "grid_ch2_miniboss.jpg"
    if grid_p.exists():
        grid = Image.open(grid_p).convert("RGB")
        arr_rgb = np.array(grid)
        gw, gh = grid.size
        n_rows = 2 if gh < gw * 0.8 else 3
        col_cuts = find_white_gutters(arr_rgb, axis=1, count=3)
        row_cuts = find_white_gutters(arr_rgb, axis=0, count=n_rows)
        for idx, (out_rel, max_dim) in enumerate(GRID_SPECS):
            r, c = divmod(idx, 3)
            if r >= n_rows:
                continue
            cell = grid.crop((col_cuts[c], row_cuts[r], col_cuts[c + 1], row_cuts[r + 1]))
            rgba = crop_tight(remove_white_bg(cell, clean_pockets=False))
            w, h, sz = resize_and_save(rgba, out_rel, max_dim=max_dim)
            n += 1
            print(f"  [{n:02d}/08] {out_rel:<40} {w:3d}x{h:<3d} {sz/1024:6.1f} KB")

    print(f"EXPORTED {n}/8 CH.II SPRITES SUCCESSFULLY.")


if __name__ == "__main__":
    main()
