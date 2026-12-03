#!/usr/bin/env python3
"""
Slice 6 borderless 3x3 black-background VFX sprite sheets
(`raw_assets/grid_vfx_1.jpg` .. `raw_assets/grid_vfx_6.jpg`)
into 54 transparent PNG VFX sprites in `assets/vfx/` using Pillow + NumPy.

Steps:
1. Scrub low-saturation neutral-gray star watermark in bottom-right 150x150px
   of each source grid before slicing:
     (max(R,G,B) - min(R,G,B) <= 22) and (max(R,G,B) <= 175) -> (0, 0, 0)
2. Evenly slice 3x3 (cells 1..9, left->right, top->bottom) and remove black bg:
   - Mode A (`glow`): Luminance/MaxRGB-to-Alpha + gamma 0.85 + Unpremultiply
       alpha_lin = clamp((max(R,G,B) - 10) / 245.0, 0, 1)
       alpha     = alpha_lin ** 0.85
       RGB_out   = min(255, RGB / max(alpha, 0.08))
   - Mode B (`solid_bfs`): 4-edge BFS flood-fill (max(R,G,B) <= 24) preserving
     all enclosed dark interior cores (`zone_blackhole`, `boss_proj_void`, etc.),
     plus 2px exterior boundary soft-edge: alpha = min(255, max(R,G,B) * 3).
3. Rotate `fx_lightning_arc.png` clockwise 45 deg (`rotate(-45, expand=True)`)
   before tight `getbbox()` crop, then aspect-preserving LANCZOS resize to max_size.
4. Print a full 54/54 verification report with dimensions, sizes, and QA checks.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent

# Tuple format: (out_rel_path, mode, max_size, rotate_ccw_deg)
# Note: PIL.Image.rotate(-45, expand=True) rotates 45 degrees CLOCKWISE.
SHEETS = [
    (
        "raw_assets/grid_vfx_1.jpg",
        [
            ("assets/vfx/slashes/slash_holy.png",          "glow",      256, 0),
            ("assets/vfx/slashes/slash_shadow_x.png",      "glow",      256, 0),
            ("assets/vfx/slashes/slash_fire_axe.png",      "glow",      256, 0),
            ("assets/vfx/slashes/wave_holy.png",           "glow",      256, 0),
            ("assets/vfx/slashes/wave_dragon.png",         "glow",      256, 0),
            ("assets/vfx/projectiles/proj_shuriken.png",   "glow",      128, 0),
            ("assets/vfx/projectiles/proj_arrow.png",      "glow",      128, 0),
            ("assets/vfx/projectiles/proj_frost_lance.png","glow",      128, 0),
            ("assets/vfx/projectiles/proj_bullet_gold.png","glow",      128, 0),
        ],
    ),
    (
        "raw_assets/grid_vfx_2.jpg",
        [
            ("assets/vfx/projectiles/proj_star_orb.png",    "glow",      128, 0),
            ("assets/vfx/projectiles/proj_skull.png",       "solid_bfs", 128, 0),
            ("assets/vfx/projectiles/proj_bat.png",         "solid_bfs", 128, 0),
            ("assets/vfx/projectiles/proj_rocket.png",      "solid_bfs", 128, 0),
            ("assets/vfx/projectiles/proj_galaxy_orb.png",  "glow",      128, 0),
            ("assets/vfx/projectiles/proj_void_crystal.png","glow",      128, 0),
            ("assets/vfx/zones/zone_holy_sword.png",        "solid_bfs", 256, 0),
            ("assets/vfx/zones/zone_meteor.png",            "solid_bfs", 256, 0),
            ("assets/vfx/zones/zone_dragon_mother.png",     "glow",      512, 0),
        ],
    ),
    (
        "raw_assets/grid_vfx_3.jpg",
        [
            ("assets/vfx/zones/zone_vortex.png",         "glow",      256, 0),
            ("assets/vfx/zones/zone_blackhole.png",      "solid_bfs", 320, 0),
            ("assets/vfx/zones/zone_flower_bind.png",    "glow",      256, 0),
            ("assets/vfx/zones/zone_blizzard.png",       "glow",      320, 0),
            ("assets/vfx/zones/zone_blood_domain.png",   "glow",      320, 0),
            ("assets/vfx/zones/zone_quake_crack.png",    "solid_bfs", 320, 0),
            ("assets/vfx/zones/zone_holy_sanctuary.png", "glow",      320, 0),
            ("assets/vfx/zones/zone_dragon_breath.png",  "glow",      320, 0),
            ("assets/vfx/zones/beam_mega_laser.png",     "glow",      320, 0),
        ],
    ),
    (
        "raw_assets/grid_vfx_4.jpg",
        [
            ("assets/vfx/mobs/mob_goblin_arrow.png", "solid_bfs", 128, 0),
            ("assets/vfx/mobs/mob_toxic_puddle.png", "solid_bfs", 256, 0),
            ("assets/vfx/mobs/mob_crab_shell.png",   "glow",      192, 0),
            ("assets/vfx/mobs/mob_sand_vortex.png",  "solid_bfs", 256, 0),
            ("assets/vfx/mobs/mob_scarab_dash.png",  "glow",      192, 0),
            ("assets/vfx/mobs/mob_vampire_bolt.png", "glow",      128, 0),
            ("assets/vfx/mobs/mob_fireball.png",     "glow",      128, 0),
            ("assets/vfx/mobs/mob_ice_shard.png",    "solid_bfs", 128, 0),
            ("assets/vfx/mobs/mob_ice_ring.png",     "solid_bfs", 256, 0),
        ],
    ),
    (
        "raw_assets/grid_vfx_5.jpg",
        [
            ("assets/vfx/bosses/boss_proj_slime.png",     "glow",      160, 0),
            ("assets/vfx/bosses/boss_proj_treant.png",    "solid_bfs", 160, 0),
            ("assets/vfx/bosses/boss_proj_bone.png",      "solid_bfs", 160, 0),
            ("assets/vfx/bosses/boss_proj_vampire.png",   "glow",      192, 0),
            ("assets/vfx/bosses/boss_proj_magma.png",     "solid_bfs", 160, 0),
            ("assets/vfx/bosses/boss_proj_frost.png",     "glow",      160, 0),
            ("assets/vfx/bosses/boss_proj_void.png",      "solid_bfs", 160, 0),
            ("assets/vfx/bosses/boss_telegraph_ring.png", "glow",      320, 0),
            ("assets/vfx/bosses/boss_ult_shockwave.png",  "glow",      384, 0),
        ],
    ),
    (
        "raw_assets/grid_vfx_6.jpg",
        [
            ("assets/vfx/status/fx_hit_slash.png",      "glow",      128,   0),
            ("assets/vfx/status/fx_hit_crit.png",       "glow",      160,   0),
            ("assets/vfx/status/fx_explosion_fire.png", "solid_bfs", 256,   0),
            ("assets/vfx/status/fx_explosion_void.png", "glow",      256,   0),
            ("assets/vfx/status/fx_shield_holy.png",    "glow",      256,   0),
            ("assets/vfx/status/fx_shield_ragnar.png",  "glow",      256,   0),
            ("assets/vfx/status/fx_freeze_block.png",   "solid_bfs", 192,   0),
            ("assets/vfx/status/fx_root_vines.png",     "solid_bfs", 192,   0),
            ("assets/vfx/status/fx_lightning_arc.png",  "glow",      256, -45),
        ],
    ),
]


def scrub_watermark(arr: np.ndarray) -> int:
    """Zero neutral-gray watermark star pixels in bottom-right 150x150 region."""
    h, w, _ = arr.shape
    y0 = max(0, h - 150)
    x0 = max(0, w - 150)
    patch = arr[y0:h, x0:w]
    mx = patch.max(axis=2)
    mn = patch.min(axis=2)
    mask = ((mx - mn) <= 22) & (mx <= 175) & (mx > 0)
    count = int(mask.sum())
    patch[mask] = 0
    return count


def remove_bg_glow(cell_rgb: np.ndarray) -> Image.Image:
    """Mode A: MaxRGB-to-Alpha with gamma 0.85 + RGB unpremultiply."""
    rgb = cell_rgb.astype(np.float32)
    mx = rgb.max(axis=2)
    a_lin = np.clip((mx - 10.0) / 245.0, 0.0, 1.0)
    alpha = np.where(a_lin > 0.0, np.power(a_lin, 0.85), 0.0)
    denom = np.maximum(alpha, 0.08)[:, :, None]
    rgb_out = np.where(
        (alpha > 0.0)[:, :, None],
        np.clip(rgb / denom, 0.0, 255.0),
        0.0,
    )
    out = np.zeros((cell_rgb.shape[0], cell_rgb.shape[1], 4), dtype=np.uint8)
    out[:, :, :3] = np.rint(rgb_out).astype(np.uint8)
    out[:, :, 3] = np.rint(alpha * 255.0).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def remove_bg_solid_bfs(cell_rgb: np.ndarray) -> Image.Image:
    """
    Mode B: 4-edge exterior BFS flood-fill (max(R,G,B) <= 24) protecting interior
    dark cores, followed by a 2px soft-edge band: alpha = min(255, max(R,G,B) * 3).
    """
    h, w, _ = cell_rgb.shape
    mx = cell_rgb.max(axis=2).astype(np.int32)
    is_black = mx <= 24
    bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_black[0, x] and not bg[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_black[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_black[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_black[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cx > 0 and not bg[cy, cx - 1] and is_black[cy, cx - 1]:
            bg[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not bg[cy, cx + 1] and is_black[cy, cx + 1]:
            bg[cy, cx + 1] = True
            q.append((cy, cx + 1))
        if cy > 0 and not bg[cy - 1, cx] and is_black[cy - 1, cx]:
            bg[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not bg[cy + 1, cx] and is_black[cy + 1, cx]:
            bg[cy + 1, cx] = True
            q.append((cy + 1, cx))

    def dilate_4(mask: np.ndarray) -> np.ndarray:
        out = mask.copy()
        out[1:, :] |= mask[:-1, :]
        out[:-1, :] |= mask[1:, :]
        out[:, 1:] |= mask[:, :-1]
        out[:, :-1] |= mask[:, 1:]
        return out

    band1 = dilate_4(bg) & (~bg)
    band2 = dilate_4(bg | band1) & (~bg) & (~band1)
    soft_band = band1 | band2

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[:, :, :3] = cell_rgb
    out[:, :, 3] = 255
    out[bg] = 0
    out[soft_band, 3] = np.minimum(255, mx[soft_band] * 3).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def strip_disconnected_edge_bleed(
    rgba: Image.Image, alpha_th: int = 8, max_edge_depth: int = 4, min_gap: int = 6
) -> tuple[Image.Image, list[str]]:
    """
    Erase tiny (1..max_edge_depth px) neighbor-cell bleed slivers touching an edge
    when separated from the main sprite by >= min_gap completely empty rows/cols.
    """
    arr = np.array(rgba, copy=True)
    h, w, _ = arr.shape
    row_has = (arr[:, :, 3] >= alpha_th).any(axis=1)
    col_has = (arr[:, :, 3] >= alpha_th).any(axis=0)
    trimmed = []

    def find_bleed_depth(has_vec: np.ndarray) -> int:
        n = len(has_vec)
        if not has_vec[0]:
            return 0
        for d in range(1, min(max_edge_depth + 1, n - min_gap)):
            if not has_vec[d : d + min_gap].any():
                return d
        return 0

    d_top = find_bleed_depth(row_has)
    if d_top > 0:
        arr[:d_top, :, :] = 0
        trimmed.append(f"top={d_top}px")

    d_bot = find_bleed_depth(row_has[::-1])
    if d_bot > 0:
        arr[h - d_bot :, :, :] = 0
        trimmed.append(f"bot={d_bot}px")

    d_left = find_bleed_depth(col_has)
    if d_left > 0:
        arr[:, :d_left, :] = 0
        trimmed.append(f"left={d_left}px")

    d_right = find_bleed_depth(col_has[::-1])
    if d_right > 0:
        arr[:, w - d_right :, :] = 0
        trimmed.append(f"right={d_right}px")

    return Image.fromarray(arr, mode="RGBA"), trimmed


def tight_crop(rgba: Image.Image, alpha_threshold: int = 8, pad: int = 2) -> Image.Image:
    """Crop tightly around visible pixels (ignoring tiny JPEG noise specks)."""
    arr = np.array(rgba)
    mask = arr[:, :, 3] >= alpha_threshold
    if not np.any(mask):
        bbox = rgba.getbbox()
        return rgba.crop(bbox) if bbox else rgba
    ys, xs = np.nonzero(mask)
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(rgba.width, int(xs.max()) + 1 + pad)
    y1 = min(rgba.height, int(ys.max()) + 1 + pad)
    return rgba.crop((x0, y0, x1, y1))


def main() -> None:
    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    bicubic = getattr(Image, "Resampling", Image).BICUBIC
    total = 0
    errors = []

    for sheet_rel, specs in SHEETS:
        src_path = REPO_ROOT / sheet_rel
        if not src_path.exists():
            raise FileNotFoundError(f"Missing source grid: {src_path}")

        img = Image.open(src_path).convert("RGB")
        w, h = img.size
        sheet_arr = np.array(img, dtype=np.uint8)
        scrubbed = scrub_watermark(sheet_arr)
        print(f"Loaded {sheet_rel} ({w}x{h}) | watermark pixels scrubbed: {scrubbed}")

        cw, ch = w / 3.0, h / 3.0
        for idx, (out_rel, mode, max_dim, rotate_ccw) in enumerate(specs):
            row, col = divmod(idx, 3)
            x0, y0 = int(round(col * cw)), int(round(row * ch))
            x1, y1 = int(round((col + 1) * cw)), int(round((row + 1) * ch))
            cell_arr = sheet_arr[y0:y1, x0:x1]

            if mode == "glow":
                rgba = remove_bg_glow(cell_arr)
            elif mode == "solid_bfs":
                rgba = remove_bg_solid_bfs(cell_arr)
            else:
                raise ValueError(f"Unknown mode: {mode}")

            rgba, bleed_trimmed = strip_disconnected_edge_bleed(rgba)

            if rotate_ccw != 0:
                rgba = rgba.rotate(rotate_ccw, expand=True, resample=bicubic)

            rgba = tight_crop(rgba, alpha_threshold=8, pad=2)
            scale = min(1.0, max_dim / max(rgba.width, rgba.height))
            out_w = max(1, int(round(rgba.width * scale)))
            out_h = max(1, int(round(rgba.height * scale)))
            if out_w != rgba.width or out_h != rgba.height:
                rgba = rgba.resize((out_w, out_h), lanczos)

            out_path = REPO_ROOT / out_rel
            out_path.parent.mkdir(parents=True, exist_ok=True)
            rgba.save(out_path, format="PNG", optimize=True)

            fsize = out_path.stat().st_size
            out_arr = np.array(rgba)
            visible_pct = 100.0 * float((out_arr[:, :, 3] > 12).mean())
            if fsize == 0 or out_w < 8 or out_h < 8 or visible_pct < 1.0:
                errors.append(f"{out_rel}: invalid output ({out_w}x{out_h}, {fsize}B, vis={visible_pct:.1f}%)")

            extra = ""
            if out_rel.endswith("zone_blackhole.png") or out_rel.endswith("boss_proj_void.png"):
                cy, cx = out_h // 2, out_w // 2
                cr, cg, cb, ca = [int(v) for v in out_arr[cy, cx]]
                extra = f" | centerRGBA=({cr},{cg},{cb},{ca})"
                if ca < 240:
                    errors.append(f"{out_rel}: dark center pierced! alpha={ca}")
            if out_rel.endswith("fx_lightning_arc.png"):
                extra = f" | aspect={out_w / max(1, out_h):.2f}"
                if out_w <= out_h:
                    errors.append(f"{out_rel}: expected horizontal after -45 deg rotation ({out_w}x{out_h})")

            if bleed_trimmed:
                extra += f" | bleedTrim: {' '.join(bleed_trimmed)}"

            total += 1
            print(
                f"  [{total:02d}/54] {out_rel:<44} {out_w:3d}x{out_h:<3d} "
                f"{fsize / 1024:6.1f} KB  mode={mode:<9} vis={visible_pct:4.1f}%{extra}"
            )

    print(f"\nSUMMARY: {total}/54 VFX PNGs exported | errors={len(errors)}")
    if errors:
        for e in errors:
            print("  ERROR:", e)
        raise SystemExit(1)


if __name__ == "__main__":
    main()
