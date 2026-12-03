#!/usr/bin/env python3
"""
Process 3 raw sprite sources for Goblin Warlord, Slime King overhaul, and 5-Potion Alchemy:
  - raw_assets/goblin_warlord.png  -> assets/bosses/goblin_warlord.png (height 380px)
  - raw_assets/slime_king_new.png  -> assets/bosses/slime_king.png     (height 480px)
  - raw_assets/grid_alchemy_goblin.jpg (3x3 borderless white grid):
      1..5 -> assets/items/potion_{hp,mp,patk,matk,aspd}.png (max 128px)
      6    -> assets/props/goblin_war_drum.png               (max 256px)
      7..9 -> assets/items/{miniboss_mat_1,goblin_greed_charm,boss_reset_token}.png (max 128px)

Uses 4-edge exterior BFS flood-fill + light 1px anti-halo edge feathering
(plus pure-white neutral banner-tear cleanup on goblin_warlord only) and
tight crop + aspect-preserving LANCZOS resize.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "raw_assets"

GRID_SPECS = [
    ("potion",  "assets/items/potion_hp.png",          128),
    ("potion",  "assets/items/potion_mp.png",          128),
    ("potion",  "assets/items/potion_patk.png",        128),
    ("potion",  "assets/items/potion_matk.png",        128),
    ("potion",  "assets/items/potion_aspd.png",        128),
    ("default", "assets/props/goblin_war_drum.png",    256),
    ("default", "assets/items/miniboss_mat_1.png",     128),
    ("default", "assets/items/goblin_greed_charm.png", 128),
    ("default", "assets/items/boss_reset_token.png",   128),
]


def remove_white_bg(img: Image.Image, mode: str = "default") -> Image.Image:
    arr = np.array(img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    outer_th = 242 if mode == "potion" else 240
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

    # For Goblin Warlord only: clear pure neutral-white enclosed cutouts (banner tears & gap under pole)
    if mode == "warlord":
        sat_all = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
        pure_holes = (~cleared) & (r >= 248) & (g >= 248) & (b >= 248) & (sat_all <= 6)
        cleared |= pure_holes

    arr[cleared, 3] = 0
    arr[cleared, :3] = 0

    # Light 1px anti-halo edge feathering on pixels adjacent to exterior background
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= cleared[:-1, :]
    adj[:-1, :] |= cleared[1:, :]
    adj[:, 1:] |= cleared[:, :-1]
    adj[:, :-1] |= cleared[:, 1:]
    luma = (r.astype(np.int32) + g.astype(np.int32) + b.astype(np.int32)) // 3
    sat = np.maximum(np.maximum(r, g), b).astype(np.int32) - np.minimum(np.minimum(r, g), b).astype(np.int32)
    min_luma = 218 if mode == "potion" else 208
    hard_luma = 238 if mode == "potion" else 234
    max_sat = 24 if mode == "potion" else 30
    halo = (~cleared) & adj & (luma > min_luma) & (sat < max_sat)
    hard = halo & (luma >= hard_luma)
    arr[hard, 3] = 0
    soft = halo & (~hard)
    if np.any(soft):
        denom = float(max(1, hard_luma - min_luma))
        keep = np.clip((hard_luma - luma[soft]) / denom, 0.15, 0.82)
        arr[soft, 3] = np.rint(arr[soft, 3].astype(np.float32) * keep).astype(np.uint8)

    return Image.fromarray(arr, mode="RGBA")


def crop_tight(rgba: Image.Image, pad: int = 2) -> Image.Image:
    arr = np.array(rgba)
    ys, xs = np.nonzero(arr[:, :, 3] >= 12)
    if len(xs) == 0:
        return rgba
    bx0 = max(0, int(xs.min()) - pad)
    by0 = max(0, int(ys.min()) - pad)
    bx1 = min(rgba.width, int(xs.max()) + pad + 1)
    by1 = min(rgba.height, int(ys.max()) + pad + 1)
    return rgba.crop((bx0, by0, bx1, by1))


def resize_and_save(rgba: Image.Image, out_rel: str, target_h: int | None = None, max_dim: int | None = None) -> tuple[int, int, int]:
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    if target_h is not None:
        scale = target_h / max(1, rgba.height)
    else:
        scale = min(1.0, (max_dim or 128) / max(1, max(rgba.width, rgba.height)))
    out_w = max(1, int(round(rgba.width * scale)))
    out_h = max(1, int(round(rgba.height * scale)))
    resized = rgba.resize((out_w, out_h), lanczos) if (out_w != rgba.width or out_h != rgba.height) else rgba
    out_path = REPO_ROOT / out_rel
    out_path.parent.mkdir(parents=True, exist_ok=True)
    resized.save(out_path, format="PNG", optimize=True)
    return out_w, out_h, out_path.stat().st_size


def main() -> None:
    exported = 0
    wl_src = RAW_DIR / "goblin_warlord.png"
    if not wl_src.exists():
        wl_src = RAW_DIR / "goblin_warlord.jpg"
    if wl_src.exists():
        rgba = crop_tight(remove_white_bg(Image.open(wl_src).convert("RGB"), "warlord"))
        w, h, sz = resize_and_save(rgba, "assets/bosses/goblin_warlord.png", target_h=380)
        exported += 1
        print(f"  [{exported:02d}/11] assets/bosses/goblin_warlord.png   {w:3d}x{h:<3d} {sz/1024:6.1f} KB")

    sk_src = RAW_DIR / "slime_king_new.png"
    if not sk_src.exists():
        sk_src = RAW_DIR / "slime_king_new.jpg"
    if sk_src.exists():
        rgba = crop_tight(remove_white_bg(Image.open(sk_src).convert("RGB"), "default"))
        w, h, sz = resize_and_save(rgba, "assets/bosses/slime_king.png", target_h=480)
        exported += 1
        print(f"  [{exported:02d}/11] assets/bosses/slime_king.png       {w:3d}x{h:<3d} {sz/1024:6.1f} KB")

    grid_src = RAW_DIR / "grid_alchemy_goblin.jpg"
    if grid_src.exists():
        grid = Image.open(grid_src).convert("RGB")
        gw, gh = grid.size
        cw, ch = gw / 3.0, gh / 3.0
        for idx, (mode, out_rel, max_dim) in enumerate(GRID_SPECS):
            row, col = divmod(idx, 3)
            x0, y0 = int(round(col * cw)), int(round(row * ch))
            x1, y1 = int(round((col + 1) * cw)), int(round((row + 1) * ch))
            cell = grid.crop((x0, y0, x1, y1))
            rgba = crop_tight(remove_white_bg(cell, mode))
            w, h, sz = resize_and_save(rgba, out_rel, max_dim=max_dim)
            exported += 1
            print(f"  [{exported:02d}/11] {out_rel:<38} {w:3d}x{h:<3d} {sz/1024:6.1f} KB")

    print(f"EXPORTED {exported}/11 SPRITES SUCCESSFULLY.")


if __name__ == "__main__":
    main()
