#!/usr/bin/env python3
"""
Slice a 3x3 floor/tile grid image (`raw_assets/grid_floors.jpg`) into 9 clean
256x256 seamless-ready PNG tiles for Aetheria Chronicles.
"""
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
SRC_PATH = REPO_ROOT / "raw_assets" / "grid_floors.jpg"
INSET_PX = 12
TARGET_SIZE = (256, 256)

OUTPUT_MAP = [
    "assets/tiles/tile_ch3_desert.png",
    "assets/tiles/tile_ch4_vampire.png",
    "assets/tiles/tile_ch5_volcano.png",
    "assets/tiles/tile_ch6_snow.png",
    "assets/tiles/tile_ch7_void.png",
    "assets/tiles/tile_ch8_rift.png",
    "assets/furniture/floor_wood.png",
    "assets/furniture/floor_marble.png",
    "assets/furniture/floor_carpet.png",
]


def find_grid_splits(img: Image.Image, axis: str, parts: int = 3):
    """Auto-detect thin white divider stripes near 1/3 and 2/3, fallback to equal split."""
    w, h = img.size
    px = img.load()
    length = w if axis == "x" else h
    other = h if axis == "x" else w

    # Compute fraction of near-white pixels along each line
    white_ratio = []
    step = max(1, other // 256)
    samples = range(0, other, step)
    n_samples = len(samples)
    for i in range(length):
        cnt = 0
        for j in samples:
            r, g, b = px[i, j] if axis == "x" else px[j, i]
            if r >= 240 and g >= 240 and b >= 240:
                cnt += 1
        white_ratio.append(cnt / n_samples)

    bounds = [0]
    for k in range(1, parts):
        approx = int(round(length * k / parts))
        search_lo = max(1, approx - max(24, length // 25))
        search_hi = min(length - 2, approx + max(24, length // 25))
        # Find contiguous white stripe (>85% white) closest to approx
        stripe = [i for i in range(search_lo, search_hi + 1) if white_ratio[i] >= 0.85]
        if stripe:
            bounds.append(int(round((stripe[0] + stripe[-1]) / 2)))
        else:
            bounds.append(approx)
    bounds.append(length)
    return [(bounds[i], bounds[i + 1]) for i in range(parts)]


def trim_pure_white_edges(cell: Image.Image, max_trim: int = 16) -> Image.Image:
    """Trim outermost rows/cols only if >=95% of pixels on that edge are pure white."""
    w, h = cell.size
    px = cell.load()
    left, top, right, bottom = 0, 0, w, h

    def row_is_white(y, x0, x1):
        tot = x1 - x0
        if tot <= 0:
            return False
        cnt = sum(1 for x in range(x0, x1) if px[x, y][0] >= 248 and px[x, y][1] >= 248 and px[x, y][2] >= 248)
        return (cnt / tot) >= 0.95

    def col_is_white(x, y0, y1):
        tot = y1 - y0
        if tot <= 0:
            return False
        cnt = sum(1 for y in range(y0, y1) if px[x, y][0] >= 248 and px[x, y][1] >= 248 and px[x, y][2] >= 248)
        return (cnt / tot) >= 0.95

    t = 0
    while t < max_trim and top < bottom - 32 and row_is_white(top, left, right):
        top += 1; t += 1
    t = 0
    while t < max_trim and bottom - 1 > top + 32 and row_is_white(bottom - 1, left, right):
        bottom -= 1; t += 1
    t = 0
    while t < max_trim and left < right - 32 and col_is_white(left, top, bottom):
        left += 1; t += 1
    t = 0
    while t < max_trim and right - 1 > left + 32 and col_is_white(right - 1, top, bottom):
        right -= 1; t += 1

    return cell.crop((left, top, right, bottom))


def remove_carpet_watermark(cell: Image.Image, patch_size: int = 70) -> Image.Image:
    """
    Copy a 70x70px patch from the matching top-right region of cell 9 (floor_carpet)
    and paste over the bottom-right watermark area.
    """
    cw, ch = cell.size
    px = cell.load()
    ps = min(patch_size, cw // 2, ch // 2)

    # Locate the small low-saturation pale watermark star in bottom-right quadrant
    wx_min, wy_min, wx_max, wy_max = cw, ch, -1, -1
    for y in range(int(ch * 0.55), ch):
        for x in range(int(cw * 0.55), cw):
            r, g, b = px[x, y]
            # Burgundy carpet & warm gold damask have strong red excess (r - b >= 28);
            # grey/white translucent watermark star has low (r - b) and high brightness.
            if g >= 85 and b >= 85 and (r - b) < 30:
                if x < wx_min: wx_min = x
                if y < wy_min: wy_min = y
                if x > wx_max: wx_max = x
                if y > wy_max: wy_max = y

    if wx_max >= wx_min and wy_max >= wy_min:
        wcx = (wx_min + wx_max) // 2
        wcy = (wy_min + wy_max) // 2
        dst_x = max(0, min(cw - ps, wcx - ps // 2))
        dst_y = max(0, min(ch - ps, wcy - ps // 2))
        # Find best matching symmetrical 70x70 patch in upper half (aligned near top-right)
        # using border-ring color error so floral damask lines up cleanly!
        best_err = float("inf")
        best_src = (cw - ps, 0)
        for sy in range(0, max(1, int(ch * 0.45) - ps + 1), 4):
            for sx in range(max(0, dst_x - 36), min(cw - ps, dst_x + 36) + 1, 4):
                err = 0
                # Sample perimeter ring (4px band) around 70x70 patch for seamless pattern alignment
                for k in range(0, ps, 6):
                    for ox, oy in ((k, 0), (k, ps - 1), (0, k), (ps - 1, k)):
                        r1, g1, b1 = px[sx + ox, sy + oy]
                        r2, g2, b2 = px[dst_x + ox, dst_y + oy]
                        err += abs(r1 - r2) + abs(g1 - g2) + abs(b1 - b2)
                if err < best_err:
                    best_err = err
                    best_src = (sx, sy)
        src_x, src_y = best_src
        print(f"  [Carpet Watermark] detected bbox=({wx_min},{wy_min})-({wx_max},{wy_max}), "
              f"patching {ps}x{ps} from ({src_x},{src_y}) -> ({dst_x},{dst_y})")
    else:
        src_x, src_y = cw - ps, 0
        dst_x, dst_y = cw - ps, ch - ps
        print(f"  [Carpet Watermark] fallback corner patch {ps}x{ps} from ({src_x},{src_y}) -> ({dst_x},{dst_y})")

    out = cell.copy()
    patch = cell.crop((src_x, src_y, src_x + ps, src_y + ps))
    out.paste(patch, (dst_x, dst_y))
    return out


def main():
    if not SRC_PATH.exists():
        raise FileNotFoundError(f"Missing source grid image: {SRC_PATH}")

    img = Image.open(SRC_PATH).convert("RGB")
    w, h = img.size
    print(f"Loaded {SRC_PATH} ({w}x{h})")

    x_ranges = find_grid_splits(img, "x", 3)
    y_ranges = find_grid_splits(img, "y", 3)
    print(f"Detected X cell bounds: {x_ranges}")
    print(f"Detected Y cell bounds: {y_ranges}")

    lanczos = getattr(Image, "Resampling", Image).LANCZOS
    idx = 0
    for row, (y0, y1) in enumerate(y_ranges):
        for col, (x0, x1) in enumerate(x_ranges):
            box = (x0 + INSET_PX, y0 + INSET_PX, x1 - INSET_PX, y1 - INSET_PX)
            cell = img.crop(box)
            cell = trim_pure_white_edges(cell)
            if idx == 8:
                cell = remove_carpet_watermark(cell, patch_size=70)
            resized = cell.resize(TARGET_SIZE, lanczos)
            out_rel = OUTPUT_MAP[idx]
            out_path = REPO_ROOT / out_rel
            out_path.parent.mkdir(parents=True, exist_ok=True)
            resized.save(out_path, format="PNG", optimize=True)
            print(f"  [{idx + 1}/9] {out_rel} <- crop={box} trimmed={cell.size} -> {resized.size}")
            idx += 1

    print("ALL 9 FLOOR/TILE PNGS SLICED SUCCESSFULLY.")


if __name__ == "__main__":
    main()
