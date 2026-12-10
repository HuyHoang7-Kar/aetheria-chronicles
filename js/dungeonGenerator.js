/* ============================================================================
   PROCEDURAL DUNGEON MAZE GENERATOR (SEEDED MULBERRY32 — 100% CO-OP SYNCABLE)
   - Generates 12–16 interconnected rooms per Chapter (Map 1..6) from { mapId, seed }
   - Wide 160–200px corridors, merged Wall AABBs, 6 room types, Biome Hazards,
     Secret Cracked Walls (+1 SP Stele), Shortcut Gate, Campfire, 3 Seal Pillars,
     Boss Awakening Ritual & 4 Destructible Arena Stone Pillars.
   - Smooth Circle-vs-AABB sliding collision & Boss Pillar LoS shadow checks.
   ============================================================================ */
const DungeonGen = (() => {
  const CELL = 40;
  const GRID_N = 112; // 112 * 40 = 4480px world
  const WORLD_SIZE = CELL * GRID_N;
  const BORDER = 120; // 3 cells outer border

  // Grid cell types: 0 = solid wall, 1 = walkable floor
  const TILE_WALL = 0;
  const TILE_FLOOR = 1;

  const ROOM_TYPE_META = {
    entrance:      { icon: '🏛️', label: 'Phòng Xuất Phát',     color: '#38bdf8' },
    seal:          { icon: '🔮', label: 'Phòng Phong Ấn',      color: '#facc15' },
    lockdown:      { icon: '⚔️', label: 'Phòng Phục Kích',     color: '#fb7185' },
    hazard:        { icon: '⚠️', label: 'Phòng Cạm Bẫy',       color: '#fb923c' },
    campfire:      { icon: '🔥', label: 'Phòng Lửa Trại',      color: '#4ade80' },
    secret:        { icon: '💎', label: 'Phòng Bí Mật',        color: '#e879f9' },
    vestibule:     { icon: '🚪', label: 'Tiền Sảnh Điện Boss', color: '#f43f5e' },
    boss:          { icon: '☠️', label: 'Điện Boss Chương',    color: '#ef4444' },
    goblin_camp:   { icon: '💀', label: 'Doanh Trại Goblin',   color: '#fb923c' },
    puzzle_ch1:    { icon: '🧩', label: 'Đền Cổ Chiến Tranh', color: '#93c5fd' },
    hydra_den:     { icon: '🐍', label: 'Hang Mãng Xà',        color: '#a855f7' },
    scorpion_den:  { icon: '🦂', label: 'Hố Bọ Cạp Độc',      color: '#4ade80' },
    bone_graveyard:{ icon: '🐉', label: 'Nghĩa Địa Cổ Long',   color: '#eab308' },
    stalker_shrine:{ icon: '👁️', label: 'Cọc Báo Tử Sát Thủ',  color: '#f43f5e' },
    domain_alcove: { icon: '🌀', label: 'Hốc Thánh Địa',       color: '#38bdf8' },
    combat:        { icon: '⚔️', label: 'Hành Lang Quái Vật',  color: '#94a3b8' }
  };

  const DOMAIN_PORTAL_SAFE_RADIUS = 220;

  function isNearDomainPortal(portals, x, y, safeR = DOMAIN_PORTAL_SAFE_RADIUS) {
    if (!portals || portals.length === 0) return false;
    const r2 = safeR * safeR;
    for (let i = 0; i < portals.length; i++) {
      const dp = portals[i];
      if (!dp) continue;
      const dx = x - dp.x, dy = y - dp.y;
      if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  }

  function isRectNearDomainPortal(portals, rx, ry, rw, rh, safeR = DOMAIN_PORTAL_SAFE_RADIUS) {
    if (!portals || portals.length === 0) return false;
    const r2 = safeR * safeR;
    for (let i = 0; i < portals.length; i++) {
      const dp = portals[i];
      if (!dp) continue;
      const cx = Math.max(rx, Math.min(dp.x, rx + rw));
      const cy = Math.max(ry, Math.min(dp.y, ry + rh));
      const dx = dp.x - cx, dy = dp.y - cy;
      if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  }

  function mulberry32(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Build merged wallBlocks & 2.5D auto-tiling wallRows for any rectangular gridW x gridH */
  function buildGridWallGeometry(grid, gridW, gridH) {
    const wallBlocks = [];
    const visitedWall = new Uint8Array(gridW * gridH);
    const padX = Math.min(3, Math.floor(gridW / 6));
    const padY = Math.min(3, Math.floor(gridH / 6));
    for (let gy = padY; gy < gridH - padY; gy++) {
      for (let gx = padX; gx < gridW - padX; gx++) {
        const idx = gy * gridW + gx;
        if (grid[idx] !== TILE_WALL || visitedWall[idx]) continue;
        let w = 1;
        while (gx + w < gridW - padX && grid[gy * gridW + gx + w] === TILE_WALL && !visitedWall[gy * gridW + gx + w]) w++;
        let h = 1;
        outer: while (gy + h < gridH - padY) {
          for (let dx = 0; dx < w; dx++) {
            const cIdx = (gy + h) * gridW + (gx + dx);
            if (grid[cIdx] !== TILE_WALL || visitedWall[cIdx]) break outer;
          }
          h++;
        }
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) visitedWall[(gy + dy) * gridW + (gx + dx)] = 1;
        }
        wallBlocks.push({ x: gx * CELL, y: gy * CELL, w: w * CELL, h: h * CELL });
      }
    }

    const wallRows = [];
    for (let gy = 2; gy < gridH - 2; gy++) {
      const topRuns = [];
      const southFaces = [];
      const northEdges = [];
      const leftEdges = [];
      const rightEdges = [];

      let runStart = -1;
      let sfStart = -1;
      let neStart = -1;
      for (let gx = 2; gx <= gridW - 2; gx++) {
        const inBounds = gx < gridW - 2;
        const isW = inBounds && grid[gy * gridW + gx] === TILE_WALL;
        const nFloor = isW && gy > 0 && grid[(gy - 1) * gridW + gx] === TILE_FLOOR;
        const sFloor = isW && gy + 1 < gridH && grid[(gy + 1) * gridW + gx] === TILE_FLOOR;

        if (isW && runStart < 0) runStart = gx;
        else if (!isW && runStart >= 0) {
          topRuns.push({ x: runStart * CELL, y: gy * CELL, w: (gx - runStart) * CELL, h: CELL, gx: runStart, cells: gx - runStart });
          runStart = -1;
        }

        if (sFloor && sfStart < 0) sfStart = gx;
        else if (!sFloor && sfStart >= 0) {
          southFaces.push({ x: sfStart * CELL, y: gy * CELL, w: (gx - sfStart) * CELL, gx: sfStart, cells: gx - sfStart });
          sfStart = -1;
        }

        if (nFloor && neStart < 0) neStart = gx;
        else if (!nFloor && neStart >= 0) {
          northEdges.push({ x: neStart * CELL, y: gy * CELL, w: (gx - neStart) * CELL });
          neStart = -1;
        }

        if (isW) {
          if (gx > 0 && grid[gy * gridW + (gx - 1)] === TILE_FLOOR) leftEdges.push({ x: gx * CELL, y: gy * CELL, h: CELL });
          if (gx + 1 < gridW && grid[gy * gridW + (gx + 1)] === TILE_FLOOR) rightEdges.push({ x: (gx + 1) * CELL, y: gy * CELL, h: CELL });
        }
      }

      if (topRuns.length || southFaces.length || leftEdges.length || rightEdges.length) {
        wallRows.push({ gy, y: gy * CELL, baseY: (gy + 1) * CELL, topRuns, southFaces, northEdges, leftEdges, rightEdges });
      }
    }
    return { wallBlocks, wallRows };
  }

  /** Carve an organic elliptical clearing into a rectangular grid */
  function carveOrganicEllipse(grid, gridW, gridH, cxPx, cyPx, rxPx, ryPx, jitterSeed = 0) {
    const minGX = Math.max(4, Math.floor((cxPx - rxPx - CELL) / CELL));
    const maxGX = Math.min(gridW - 5, Math.ceil((cxPx + rxPx + CELL) / CELL));
    const minGY = Math.max(4, Math.floor((cyPx - ryPx - CELL) / CELL));
    const maxGY = Math.min(gridH - 5, Math.ceil((cyPx + ryPx + CELL) / CELL));
    for (let gy = minGY; gy <= maxGY; gy++) {
      const py = (gy + 0.5) * CELL;
      const dy = (py - cyPx) / ryPx;
      for (let gx = minGX; gx <= maxGX; gx++) {
        const px = (gx + 0.5) * CELL;
        const dx = (px - cxPx) / rxPx;
        const ang = Math.atan2(dy, dx);
        const wobble = jitterSeed ? (Math.sin(ang * 3 + jitterSeed) * 0.065 + Math.cos(ang * 5 - jitterSeed * 1.7) * 0.04) : 0;
        if (dx * dx + dy * dy <= (1 + wobble) * (1 + wobble)) {
          grid[gy * gridW + gx] = TILE_FLOOR;
        }
      }
    }
  }

  /** Carve a smooth thick polyline footpath into a rectangular grid */
  function carveOrganicPath(grid, gridW, gridH, points, halfRadiusPx) {
    const r2 = halfRadiusPx * halfRadiusPx;
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i], p2 = points[i + 1];
      const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const steps = Math.max(2, Math.ceil(segLen / 24));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = p1.x + (p2.x - p1.x) * t;
        const py = p1.y + (p2.y - p1.y) * t;
        const minGX = Math.max(4, Math.floor((px - halfRadiusPx) / CELL));
        const maxGX = Math.min(gridW - 5, Math.floor((px + halfRadiusPx) / CELL));
        const minGY = Math.max(4, Math.floor((py - halfRadiusPx) / CELL));
        const maxGY = Math.min(gridH - 5, Math.floor((py + halfRadiusPx) / CELL));
        for (let gy = minGY; gy <= maxGY; gy++) {
          const cy = (gy + 0.5) * CELL;
          for (let gx = minGX; gx <= maxGX; gx++) {
            const cx = (gx + 0.5) * CELL;
            if ((cx - px) * (cx - px) + (cy - py) * (cy - py) <= r2) {
              grid[gy * gridW + gx] = TILE_FLOOR;
            }
          }
        }
      }
    }
  }

  /** Carve a rectangular block of cells into a rectangular grid */
  function carveRectGrid(grid, gridW, gridH, gx0, gy0, gw, gh) {
    const x1 = Math.max(4, gx0), y1 = Math.max(4, gy0);
    const x2 = Math.min(gridW - 5, gx0 + gw - 1), y2 = Math.min(gridH - 5, gy0 + gh - 1);
    for (let gy = y1; gy <= y2; gy++) {
      for (let gx = x1; gx <= x2; gx++) grid[gy * gridW + gx] = TILE_FLOOR;
    }
  }

  /** Stamp a solid wall pillar block inside a rectangular grid (used for ruined stone columns) */
  function stampWallRectGrid(grid, gridW, gridH, gx0, gy0, gw, gh) {
    for (let gy = Math.max(2, gy0); gy < Math.min(gridH - 2, gy0 + gh); gy++) {
      for (let gx = Math.max(2, gx0); gx < Math.min(gridW - 2, gx0 + gw); gx++) {
        grid[gy * gridW + gx] = TILE_WALL;
      }
    }
  }

  /**
   * Build a strictly Orthogonal / Manhattan tile-grid path (horizontal X & vertical Y ONLY, crisp 90-degree L/Z turns!).
   * Width is in whole tiles (2 or 3 tiles = 80px or 120px) aligned cleanly to the 40x40 tile grid.
   */
  function makeOrthogonalPath(style, widthTiles, rawGridPts) {
    const wt = Math.max(2, Math.min(3, Math.round(widthTiles || 2)));
    const gridPoints = [];
    for (let i = 0; i < rawGridPts.length; i++) {
      const cur = { gx: Math.round(rawGridPts[i].gx), gy: Math.round(rawGridPts[i].gy) };
      if (gridPoints.length > 0) {
        const prev = gridPoints[gridPoints.length - 1];
        if (prev.gx === cur.gx && prev.gy === cur.gy) continue;
        // Guarantee strictly orthogonal segments (auto-insert 90-degree L-corner if ever diagonal)
        if (prev.gx !== cur.gx && prev.gy !== cur.gy) {
          gridPoints.push({ gx: cur.gx, gy: prev.gy });
        }
      }
      gridPoints.push(cur);
    }
    const halfOff = wt * CELL * 0.5;
    const points = gridPoints.map(pt => ({
      x: Math.round(pt.gx * CELL + halfOff),
      y: Math.round(pt.gy * CELL + halfOff)
    }));
    return { style, orthogonal: true, widthTiles: wt, width: wt * CELL, gridPoints, points };
  }

  /** Carve walkable floor under an orthogonal tile path plus clean 1-tile grass shoulder so path NEVER cuts into wall_ch1 */
  function carveOrthogonalTilePath(grid, gridW, gridH, pathSpec, shoulderTiles = 1) {
    if (!pathSpec || !pathSpec.gridPoints || pathSpec.gridPoints.length < 2) return;
    const wt = pathSpec.widthTiles || 2;
    const pad = Math.max(0, Math.round(shoulderTiles || 0));
    const pts = pathSpec.gridPoints;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const gx0 = Math.min(a.gx, b.gx) - pad;
      const gy0 = Math.min(a.gy, b.gy) - pad;
      const gx1 = Math.max(a.gx, b.gx) + wt - 1 + pad;
      const gy1 = Math.max(a.gy, b.gy) + wt - 1 + pad;
      carveRectGrid(grid, gridW, gridH, gx0, gy0, gx1 - gx0 + 1, gy1 - gy0 + 1);
    }
  }

  /* ==================== LAYER 1 & 3 HELPERS: GROUND DECALS, MINI-FOREST CLUSTERS & SWAMP TRAILS ==================== */
  function isFloorCellSafe(grid, gridW, gridH, px, py) {
    const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
    if (gx < 4 || gy < 4 || gx >= gridW - 4 || gy >= gridH - 4) return false;
    return grid[gy * gridW + gx] === TILE_FLOOR;
  }

  /** Place a cohesive Mini-Forest Cluster (2-4 Y-staggered trees + 1-2 rocks + root flower/grass decals) */
  function addMiniForestCluster(grid, gridW, gridH, propsOut, decalsOut, cx, cy, rng, treeKind = 'tree', isSwamp = false) {
    const offsets = [
      { kind: treeKind, dx: -36, dy: -22, sc: 0.94 + rng() * 0.16 },
      { kind: treeKind, dx: 26,  dy: -10, sc: 1.02 + rng() * 0.16 },
      { kind: isSwamp ? 'mushroom' : (rng() < 0.35 ? 'pinetree' : treeKind), dx: -8, dy: 20, sc: 0.88 + rng() * 0.15 },
      { kind: 'rock', dx: 46, dy: 24, sc: 0.82 + rng() * 0.22 },
      { kind: 'rock', dx: -48, dy: 14, sc: 0.72 + rng() * 0.18 }
    ];
    let placed = 0;
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      if (i === 4 && rng() < 0.45) continue; // 1-2 rocks naturally
      const px = Math.round(cx + o.dx), py = Math.round(cy + o.dy);
      if (!isFloorCellSafe(grid, gridW, gridH, px, py)) continue;
      propsOut.push({ kind: o.kind, x: px, y: py, scale: o.sc });
      placed++;
    }
    if (placed > 0 && decalsOut) {
      const rootKeys = isSwamp
        ? ['ch2_moss', 'ch2_reeds', 'ch2_mud', 'ch2_moss']
        : ['ch1_flower_w', 'ch1_flower_y', 'ch1_grass_clump', 'ch1_leaves'];
      for (let d = 0; d < 5; d++) {
        const ang = (Math.PI * 2 / 5) * d + rng() * 0.5;
        const rad = 28 + rng() * 44;
        const dx = Math.round(cx + Math.cos(ang) * rad);
        const dy = Math.round(cy + Math.sin(ang) * rad + 12);
        if (isFloorCellSafe(grid, gridW, gridH, dx, dy)) {
          decalsOut.push({ x: dx, y: dy, k: rootKeys[d % rootKeys.length], flip: rng() < 0.5 });
        }
      }
    }
  }

  /** Deterministically scatter pre-rendered ground micro-sprite decals across walkable tiles (created ONCE per map load!) */
  function buildGroundDecals(grid, gridW, gridH, biomeMode, cleanSeed, extraDecals = [], avoidPoints = []) {
    const rng = mulberry32((cleanSeed ^ 0x51a7b9d3) >>> 0);
    const out = Array.isArray(extraDecals) ? [...extraDecals] : [];
    const table = biomeMode === 'ch1_ruins'
      ? ['ch1_ruin_crack', 'ch1_ruin_rubble', 'ch1_moss_patch', 'ch1_pebbles', 'ch1_grass_tall', 'ch1_leaves', 'ch1_ruin_crack', 'ch1_moss_patch']
      : biomeMode === 'ch2_swamp'
        ? ['ch2_mud', 'ch2_puddle_a', 'ch2_puddle_b', 'ch2_reeds', 'ch2_moss', 'ch2_plank', 'ch2_mud', 'ch2_reeds', 'ch2_puddle_a', 'ch2_moss']
        : ['ch1_flower_w', 'ch1_flower_y', 'ch1_grass_tall', 'ch1_grass_clump', 'ch1_pebbles', 'ch1_dirt_worn', 'ch1_leaves', 'ch1_grass_clump'];
    const targetCount = biomeMode === 'ch1_arena' ? 165 : biomeMode === 'ch2_swamp' ? 580 : 310;
    const minStep = biomeMode === 'ch2_swamp' ? 2 : 2;
    let tries = 0;
    while (out.length < targetCount + (extraDecals ? extraDecals.length : 0) && tries < targetCount * 8) {
      tries++;
      const gx = 4 + Math.floor(rng() * (gridW - 8));
      const gy = 4 + Math.floor(rng() * (gridH - 8));
      if (grid[gy * gridW + gx] !== TILE_FLOOR) continue;
      // Keep 1-cell breathing margin from north/south walls so decals complement wall-base tufts cleanly
      if (grid[(gy - 1) * gridW + gx] !== TILE_FLOOR) continue;
      const px = Math.round(gx * CELL + 8 + rng() * (CELL - 16));
      const py = Math.round(gy * CELL + 8 + rng() * (CELL - 16));
      let blocked = false;
      for (let a = 0; a < avoidPoints.length; a++) {
        const av = avoidPoints[a];
        const dx = px - av.x, dy = py - av.y;
        const r = av.r || 64;
        if (dx * dx + dy * dy < r * r) { blocked = true; break; }
      }
      if (blocked) continue;
      const key = table[Math.floor(rng() * table.length)];
      out.push({ x: px, y: py, k: key, flip: rng() < 0.5 });
      // Occasionally spawn a cozy twin pair (e.g., flowers + grass or mud + reeds)
      if (minStep && rng() < 0.24) {
        const tx = px + Math.round((rng() - 0.5) * 34);
        const ty = py + Math.round((rng() - 0.5) * 28);
        if (isFloorCellSafe(grid, gridW, gridH, tx, ty)) {
          const twinKey = biomeMode === 'ch2_swamp'
            ? (key === 'ch2_mud' ? 'ch2_reeds' : 'ch2_moss')
            : biomeMode === 'ch1_ruins'
              ? 'ch1_pebbles'
              : (key === 'ch1_flower_w' || key === 'ch1_flower_y' ? 'ch1_grass_tall' : 'ch1_pebbles');
          out.push({ x: tx, y: ty, k: twinKey, flip: rng() < 0.5 });
        }
      }
    }
    return out;
  }

  /** Trace actual BFS room-to-room corridor waypoints for Chapter 2 Swamp connecting footpaths (NEVER crosses solid walls!) */
  function buildSwampRoomPaths(dg) {
    if (!dg || !dg.rooms || !dg.corridors || !dg.entRoom) return [];
    const roomById = new Map();
    for (const rm of dg.rooms) roomById.set(rm.id, rm);
    const adj = new Map();
    const edgeCor = new Map();
    const addEdge = (a, b, cor) => {
      if (a === undefined || b === undefined || a === b) return;
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b);
      adj.get(b).push(a);
      edgeCor.set(`${Math.min(a, b)}:${Math.max(a, b)}`, cor);
    };
    for (const cor of dg.corridors) {
      if (cor.kind === 'secret') continue;
      addEdge(cor.roomA, cor.roomB, cor);
    }

    const bfsTo = (targetId) => {
      if (targetId === undefined || targetId === null || !roomById.has(targetId)) return null;
      const startId = dg.entRoom.id;
      const q = [startId];
      const prev = new Map([[startId, -1]]);
      let head = 0;
      while (head < q.length) {
        const cur = q[head++];
        if (cur === targetId) break;
        for (const nxt of (adj.get(cur) || [])) {
          if (!prev.has(nxt)) { prev.set(nxt, cur); q.push(nxt); }
        }
      }
      if (!prev.has(targetId)) return null;
      const chain = [];
      let c = targetId;
      while (c !== -1) { chain.push(c); c = prev.get(c); }
      chain.reverse();
      return chain;
    };

    const targets = [];
    if (dg.bossRoom) targets.push({ id: dg.bossRoom.id, width: 102 });
    if (dg.hydraDen) targets.push({ id: dg.hydraDen.roomId, width: 92 });
    if (dg.scorpionDen) targets.push({ id: dg.scorpionDen.roomId, width: 92 });
    if (dg.campfire) targets.push({ id: dg.campfire.roomId, width: 88 });
    for (const sp of (dg.sealPillars || [])) targets.push({ id: sp.roomId, width: 88 });
    if (dg.knightPos) {
      const kRm = dg.rooms.find(r => dg.knightPos.x >= r.x && dg.knightPos.x <= r.x + r.w && dg.knightPos.y >= r.y && dg.knightPos.y <= r.y + r.h);
      if (kRm) targets.push({ id: kRm.id, width: 88 });
    }

    const seenEdges = new Set();
    const paths = [];
    for (const tgt of targets) {
      const chain = bfsTo(tgt.id);
      if (!chain || chain.length < 2) continue;
      for (let i = 0; i < chain.length - 1; i++) {
        const aId = chain[i], bId = chain[i + 1];
        const eKey = `${Math.min(aId, bId)}:${Math.max(aId, bId)}`;
        if (seenEdges.has(eKey)) continue;
        seenEdges.add(eKey);
        const ra = roomById.get(aId), rb = roomById.get(bId);
        const cor = edgeCor.get(eKey);
        if (!ra || !rb || !cor) continue;
        const ccx = Math.round(cor.x + cor.w * 0.5);
        const ccy = Math.round(cor.y + cor.h * 0.5);
        const pts = [{ x: ra.cx, y: ra.cy }];
        if (cor.axis === 'x') {
          pts.push({ x: Math.round(cor.x), y: ccy }, { x: Math.round(cor.x + cor.w), y: ccy });
        } else {
          pts.push({ x: ccx, y: Math.round(cor.y) }, { x: ccx, y: Math.round(cor.y + cor.h) });
        }
        pts.push({ x: rb.cx, y: rb.cy });
        paths.push({ style: 'swamp_trail', width: tgt.width, points: pts });
      }
    }
    if (dg.bossRoom && dg.nextPortalPos) {
      paths.push({
        style: 'swamp_trail',
        width: 92,
        points: [{ x: dg.bossRoom.cx, y: dg.bossRoom.cy }, { x: dg.nextPortalPos.x, y: dg.nextPortalPos.y }]
      });
    }
    return paths;
  }

  /* ==================== CHAPTER I — FLOOR 1/3: TRẠI RÀO GỖ NGOẠI Ô (OPEN_CLEARINGS) ==================== */
  function generateCh1Floor1_OpenClearings(cleanSeed) {
    const rng = mulberry32((cleanSeed ^ 0x11f1a3) >>> 0);
    const gridW = 76, gridH = 56;
    const worldW = gridW * CELL, worldH = gridH * CELL;
    const border = 120;
    const grid = new Uint8Array(gridW * gridH);
    grid.fill(TILE_WALL);

    // 4 wide organic meadow clearings + 1 central campfire crossroads
    const clearings = [
      { id: 0, key: 'f1_start', type: 'entrance', label: 'Bãi Tập Kết An Toàn', cx: 560, cy: 1120, rx: 330, ry: 310, seed: 1.2 },
      { id: 1, key: 'f1_camp_n', type: 'combat', label: 'Trại Rào Gỗ Bắc', cx: 1440, cy: 620, rx: 380, ry: 300, seed: 2.7 },
      { id: 2, key: 'f1_camp_s', type: 'combat', label: 'Trại Rào Gỗ Nam', cx: 1480, cy: 1620, rx: 380, ry: 300, seed: 4.1 },
      { id: 3, key: 'f1_cross', type: 'campfire', label: 'Ngã Ba Lửa Trại', cx: 1800, cy: 1120, rx: 220, ry: 210, seed: 5.4 },
      { id: 4, key: 'f1_warlord', type: 'boss', label: 'Bãi Trại Thủ Lĩnh', cx: 2460, cy: 1120, rx: 410, ry: 390, seed: 6.8 }
    ];
    for (const cl of clearings) {
      carveOrganicEllipse(grid, gridW, gridH, cl.cx, cl.cy, cl.rx, cl.ry, cl.seed);
    }

    // Strictly Orthogonal / Manhattan tile-aligned dirt paths (2-3 tiles wide, crisp 90° L/Z turns, ZERO diagonals!)
    const meadowPaths = [
      // 1. Main Horizontal Spine (3 tiles wide): Return Portal -> Spawn -> Crossroads Campfire -> Warlord Arena -> Floor 2 Portal
      makeOrthogonalPath('dirt', 3, [{ gx: 8, gy: 27 }, { gx: 67, gy: 27 }]),
      // 2. Short vertical spur to Bác Ba Tiều Phu NPC
      makeOrthogonalPath('dirt', 2, [{ gx: 14, gy: 27 }, { gx: 14, gy: 30 }]),
      // 3. West -> North Goblin Camp L-path (passes Thương Nhân Hải -> North War Drum)
      makeOrthogonalPath('dirt', 2, [{ gx: 22, gy: 27 }, { gx: 22, gy: 14 }, { gx: 36, gy: 14 }]),
      // 4. North Goblin Camp -> Campfire Crossroads L-path
      makeOrthogonalPath('dirt', 2, [{ gx: 36, gy: 14 }, { gx: 44, gy: 14 }, { gx: 44, gy: 27 }]),
      // 5. West -> South Goblin Camp L-path (straight into South War Drum)
      makeOrthogonalPath('dirt', 2, [{ gx: 22, gy: 28 }, { gx: 22, gy: 40 }, { gx: 37, gy: 40 }]),
      // 6. South Goblin Camp -> Campfire Crossroads L-path
      makeOrthogonalPath('dirt', 2, [{ gx: 37, gy: 40 }, { gx: 44, gy: 40 }, { gx: 44, gy: 28 }])
    ];
    for (const mp of meadowPaths) {
      carveOrthogonalTilePath(grid, gridW, gridH, mp, 1);
    }

    const { wallBlocks, wallRows } = buildGridWallGeometry(grid, gridW, gridH);

    const rooms = clearings.map(cl => ({
      id: cl.id,
      key: cl.key,
      c: cl.id, r: 0,
      type: cl.type,
      roomTag: cl.id === 4 ? 'SUBBOSS_F1' : (cl.id === 1 || cl.id === 2 ? 'WAR_DRUM_CAMP' : null),
      x: Math.round(cl.cx - cl.rx),
      y: Math.round(cl.cy - cl.ry),
      w: Math.round(cl.rx * 2),
      h: Math.round(cl.ry * 2),
      cx: cl.cx, cy: cl.cy,
      rx: cl.rx, ry: cl.ry,
      secret: false,
      discovered: cl.id === 0,
      meta: ROOM_TYPE_META[cl.type] || ROOM_TYPE_META.combat,
      sealIndex: -1,
      gates: []
    }));

    // 2 Safe Campfires (110px passive HP/MP regen)
    const campfires = [
      { id: 'cf_f1_0', x: 640, y: 990, r: 110, roomId: 0, used: false },
      { id: 'cf_f1_1', x: 1790, y: 1120, r: 110, roomId: 3, used: false }
    ];

    // 2 Destructible Goblin War Drums (buff Goblins +25% move/atk speed within 280px while intact!)
    const warDrums = [
      {
        id: 'drum_f1_north',
        x: 1470, y: 600, r: 28,
        hp: 320, maxHp: 320,
        buffR: 280,
        destroyed: false,
        roomId: 1,
        label: 'Trống Chiến Goblin (Bắc)'
      },
      {
        id: 'drum_f1_south',
        x: 1500, y: 1630, r: 28,
        hp: 320, maxHp: 320,
        buffR: 280,
        destroyed: false,
        roomId: 2,
        label: 'Trống Chiến Goblin (Nam)'
      }
    ];

    // Layer 3: Goblin Camp Set-Pieces (circular tamped-dirt pads + semicircular palisades + crates/barrels/stakes!)
    const campDirtPads = [
      { x: 1470, y: 610, rx: 185, ry: 145 },
      { x: 1500, y: 1625, rx: 185, ry: 145 },
      { x: 2460, y: 1120, rx: 210, ry: 175 }
    ];
    const woodenFences = [
      // North Goblin Camp semicircular rear palisade
      { x1: 1185, y1: 430, x2: 1385, y2: 380 },
      { x1: 1385, y1: 380, x2: 1565, y2: 385 },
      { x1: 1565, y1: 385, x2: 1745, y2: 455 },
      // South Goblin Camp semicircular rear palisade
      { x1: 1220, y1: 1810, x2: 1430, y2: 1855 },
      { x1: 1430, y1: 1855, x2: 1605, y2: 1845 },
      { x1: 1605, y1: 1845, x2: 1765, y2: 1780 },
      // Warlord Arena flanking wooden palisades
      { x1: 2180, y1: 830, x2: 2390, y2: 780 },
      { x1: 2180, y1: 1410, x2: 2390, y2: 1460 }
    ];

    // Layer 3: Cohesive Mini-Forest Clusters + Goblin Camp Crates/Barrels/Stakes (strictly off walkways & drums!)
    const floorProps = [];
    const extraDecals = [];
    const forestClustersF1 = [
      { x: 380,  y: 920 },
      { x: 430,  y: 1345 },
      { x: 1190, y: 500 },
      { x: 1700, y: 730 },
      { x: 1220, y: 1735 },
      { x: 1935, y: 1295 },
      { x: 2235, y: 890 },
      { x: 2255, y: 1375 }
    ];
    for (const fc of forestClustersF1) {
      addMiniForestCluster(grid, gridW, gridH, floorProps, extraDecals, fc.x, fc.y, rng, 'tree', false);
    }

    // Goblin Camp tactical storytelling props (crates, barrels, sharpened stakes framing each War Drum & palisade)
    const campProps = [
      // North Goblin Camp
      { kind: 'prop_crate',  x: 1360, y: 465, scale: 1.05 },
      { kind: 'prop_barrel', x: 1396, y: 472, scale: 1.0 },
      { kind: 'prop_stakes', x: 1590, y: 465, scale: 1.0 },
      { kind: 'prop_crate',  x: 1640, y: 545, scale: 0.95 },
      // South Goblin Camp
      { kind: 'prop_crate',  x: 1375, y: 1745, scale: 1.05 },
      { kind: 'prop_barrel', x: 1412, y: 1758, scale: 1.0 },
      { kind: 'prop_stakes', x: 1575, y: 1765, scale: 1.0 },
      { kind: 'prop_barrel', x: 1690, y: 1580, scale: 0.95 },
      // Warlord Clearing perimeter camp supplies
      { kind: 'prop_stakes', x: 2340, y: 830, scale: 1.05 },
      { kind: 'prop_crate',  x: 2635, y: 920, scale: 1.05 },
      { kind: 'prop_barrel', x: 2670, y: 935, scale: 1.0 },
      { kind: 'prop_stakes', x: 2350, y: 1410, scale: 1.05 },
      { kind: 'prop_crate',  x: 2645, y: 1320, scale: 1.0 }
    ];
    for (const cp of campProps) {
      if (isFloorCellSafe(grid, gridW, gridH, cp.x, cp.y)) {
        floorProps.push(cp);
        extraDecals.push({ x: cp.x + 12, y: cp.y + 12, k: 'ch1_dirt_worn', flip: false });
      }
    }

    const groundDecals = buildGroundDecals(grid, gridW, gridH, 'ch1_meadow', cleanSeed, extraDecals, [
      { x: 520, y: 1120, r: 70 }, { x: 360, y: 1120, r: 70 }, { x: 2730, y: 1120, r: 80 },
      { x: 1470, y: 600, r: 65 }, { x: 1500, y: 1630, r: 65 }
    ]);

    const chests = [
      { id: 'ch1_f1_chest_1', x: 1650, y: 1720, roomId: 2, opened: false, isSecret: false },
      { id: 'ch1_f1_chest_2', x: 2450, y: 840, roomId: 4, opened: false, isSecret: false }
    ];

    // Place Chapter I Artifact Domain Portals 1 & 2 cleanly on Floor 1 clearings (clear of trails & drums)
    const mazeDomainPortals = [];
    if (typeof getChapterDomains === 'function') {
      const ch1Doms = getChapterDomains(1);
      const f1Slots = [
        { dom: ch1Doms[0], x: 520, y: 900, roomId: 0 },
        { dom: ch1Doms[1], x: 1270, y: 1620, roomId: 2 }
      ];
      f1Slots.forEach((sl, idx) => {
        if (!sl.dom) return;
        mazeDomainPortals.push({
          index: idx,
          domainId: sl.dom.id,
          setId: sl.dom.setId,
          setName: sl.dom.setName,
          name: sl.dom.name,
          icon: sl.dom.icon,
          color: sl.dom.color,
          roomId: sl.roomId,
          roomTag: 'DOMAIN_PORTAL',
          isAlcove: false,
          x: sl.x,
          y: sl.y
        });
      });
    }

    const floorExitPortal = {
      x: 2730, y: 1120,
      targetFloor: 2,
      label: 'Cổng Tầng 2/3: Phế Tích Đội Tuần Tra',
      unlocked: false,
      locked: true
    };

    return {
      mapId: 1,
      floor: 1,
      totalFloors: 3,
      layout: 'OPEN_CLEARINGS',
      seed: cleanSeed,
      cellSize: CELL,
      gridN: Math.max(gridW, gridH),
      gridW, gridH,
      w: worldW, h: worldH,
      border,
      grid,
      wallBlocks,
      wallRows,
      rooms,
      corridors: [],
      meadowPaths,
      campDirtPads,
      groundDecals,
      woodenFences,
      floorProps,
      entRoom: rooms[0],
      vestRoom: rooms[3],
      bossRoom: rooms[4],
      spawn: { x: 520, y: 1120 },
      returnPortal: { x: 360, y: 1120 },
      bossPos: { x: 2460, y: 1120 },
      subBossSpawn: { x: 2460, y: 1110 },
      nextPortal: null,
      floorExitPortal,
      campfires,
      campfire: campfires[0],
      warDrums,
      patrolShards: [],
      sealPillars: [],
      secretWalls: [],
      lockdownGates: [],
      shortcutGate: null,
      shortcutLever: null,
      bossDoor: null,
      secretSteles: [],
      chests,
      hazards: [],
      arenaPillars: [],
      iceCrystals: [],
      goblinCamp: null,
      hydraDen: null,
      scorpionDen: null,
      boneGraveyard: null,
      stalkerTotem: null,
      ch1Puzzle: null,
      mazeDomainPortals,
      storyNpcSpawns: {
        npc_woodcutter_ba: { x: 580, y: 1230 },
        npc_refugee_hai: { x: 1270, y: 540 }
      }
    };
  }

  /* ==================== CHAPTER I — FLOOR 2/3: PHẾ TÍCH ĐỘI TUẦN TRA (RUINED_CHAMBERS) ==================== */
  function generateCh1Floor2_RuinedChambers(cleanSeed) {
    const rng = mulberry32((cleanSeed ^ 0x22f2b7) >>> 0);
    const gridW = 80, gridH = 64;
    const worldW = gridW * CELL, worldH = gridH * CELL;
    const border = 120;
    const grid = new Uint8Array(gridW * gridH);
    grid.fill(TILE_WALL);

    // 7 Ruined Stone Chambers (grid cell rectangles)
    const chamberDefs = [
      { id: 0, key: 'f2_start', type: 'entrance', label: 'Tiền Sảnh Đổ Nát', gx: 6, gy: 25, gw: 13, gh: 14 },
      { id: 1, key: 'f2_cross', type: 'hazard', label: 'Ngã Tư Phế Tích', gx: 25, gy: 25, gw: 13, gh: 14 },
      { id: 2, key: 'f2_nw', type: 'combat', label: 'Phế Tích Tây Bắc', gx: 16, gy: 7, gw: 15, gh: 12 },
      { id: 3, key: 'f2_ne', type: 'combat', label: 'Đền Đá Đông Bắc', gx: 41, gy: 7, gw: 15, gh: 12 },
      { id: 4, key: 'f2_south', type: 'combat', label: 'Hầm Tuần Tra Nam', gx: 26, gy: 45, gw: 18, gh: 12 },
      { id: 5, key: 'f2_vest', type: 'vestibule', label: 'Hành Lang Kết Giới', gx: 44, gy: 26, gw: 9, gh: 12 },
      { id: 6, key: 'f2_hall', type: 'boss', label: 'Đại Sảnh Phế Tích', gx: 57, gy: 21, gw: 17, gh: 22 }
    ];
    for (const ch of chamberDefs) {
      carveRectGrid(grid, gridW, gridH, ch.gx, ch.gy, ch.gw, ch.gh);
    }

    // Main ruined corridors (4 tiles = 160px wide) + narrow collapsed-wall shortcuts (3 tiles = 120px wide!)
    const corridorDefs = [
      // Main West -> Crossroads -> Vestibule -> Grand Hall
      { gx: 19, gy: 30, gw: 6, gh: 4, axis: 'x', kind: 'main' },
      { gx: 38, gy: 30, gw: 6, gh: 4, axis: 'x', kind: 'main' },
      { gx: 53, gy: 30, gw: 4, gh: 4, axis: 'x', kind: 'main' },
      // Crossroads -> NW Wing, NE Wing, South Wing
      { gx: 27, gy: 19, gw: 4, gh: 6, axis: 'y', kind: 'main' },
      { gx: 46, gy: 19, gw: 4, gh: 7, axis: 'y', kind: 'main' },
      { gx: 30, gy: 39, gw: 4, gh: 6, axis: 'y', kind: 'main' },
      // Collapsed-wall narrow ruined shortcuts (interwoven loops!)
      { gx: 11, gy: 12, gw: 3, gh: 13, axis: 'y', kind: 'breach' },  // Start North -> NW Wing breach
      { gx: 11, gy: 12, gw: 5, gh: 3, axis: 'x', kind: 'breach' },
      { gx: 31, gy: 11, gw: 10, gh: 4, axis: 'x', kind: 'breach' }, // NW Wing <-> NE Wing collapsed arch (4 tiles tall for clean 2-tile stone road!)
      { gx: 14, gy: 39, gw: 3, gh: 12, axis: 'y', kind: 'breach' }, // Start South -> South Wing breach
      { gx: 14, gy: 48, gw: 12, gh: 3, axis: 'x', kind: 'breach' },
      { gx: 44, gy: 38, gw: 3, gh: 11, axis: 'y', kind: 'breach' }  // South Wing -> Vestibule breach
    ];
    const corridors = [];
    for (const cd of corridorDefs) {
      carveRectGrid(grid, gridW, gridH, cd.gx, cd.gy, cd.gw, cd.gh);
      corridors.push({
        x: cd.gx * CELL, y: cd.gy * CELL, w: cd.gw * CELL, h: cd.gh * CELL,
        axis: cd.axis, kind: cd.kind
      });
    }

    // Crumbled ancient stone interior columns (2x2 tiles) inside Crossroads & Grand Hall (kept strictly off orthogonal stone roads!)
    stampWallRectGrid(grid, gridW, gridH, 26, 26, 2, 2);
    stampWallRectGrid(grid, gridW, gridH, 35, 35, 2, 2);
    stampWallRectGrid(grid, gridW, gridH, 60, 24, 2, 2);
    stampWallRectGrid(grid, gridW, gridH, 60, 38, 2, 2);
    stampWallRectGrid(grid, gridW, gridH, 69, 24, 2, 2);
    stampWallRectGrid(grid, gridW, gridH, 69, 38, 2, 2);

    const { wallBlocks, wallRows } = buildGridWallGeometry(grid, gridW, gridH);

    const rooms = chamberDefs.map(ch => ({
      id: ch.id,
      key: ch.key,
      c: ch.id, r: 0,
      type: ch.type,
      roomTag: ch.id === 6 ? 'SUBBOSS_F2' : (ch.id >= 2 && ch.id <= 4 ? 'PATROL_SHARD_WING' : null),
      x: ch.gx * CELL, y: ch.gy * CELL, w: ch.gw * CELL, h: ch.gh * CELL,
      cx: Math.round((ch.gx + ch.gw * 0.5) * CELL),
      cy: Math.round((ch.gy + ch.gh * 0.5) * CELL),
      secret: false,
      discovered: ch.id === 0,
      meta: ROOM_TYPE_META[ch.type] || ROOM_TYPE_META.combat,
      sealIndex: -1,
      gates: []
    }));

    // 1 Safe Campfire beside Kỵ Sĩ Lạc Lối in Entrance Chamber
    const campfires = [
      { id: 'cf_f2_0', x: 560, y: 1140, r: 110, roomId: 0, used: false }
    ];

    // 3 Patrol Seal Shards (Mảnh Ấn Tuần Tra) at the 3 ruined wings
    const patrolShards = [
      { id: 'shard_nw', index: 0, x: 940, y: 520, roomId: 2, label: 'Mảnh Ấn Tây Bắc', collected: false, guardianSpawned: false, eliteId: null },
      { id: 'shard_ne', index: 1, x: 1940, y: 520, roomId: 3, label: 'Mảnh Ấn Đông Bắc', collected: false, guardianSpawned: false, eliteId: null },
      { id: 'shard_s',  index: 2, x: 1400, y: 2040, roomId: 4, label: 'Mảnh Ấn Phương Nam', collected: false, guardianSpawned: false, eliteId: null }
    ];

    // Corrosive Slime Puddles at ruined intersections (-25% move speed, lightweight distSq check!)
    const hazards = [
      { kind: 'corrosive_slime', x: 1260, y: 1280, r: 74, slow: 0.25, roomId: 1 },
      { kind: 'corrosive_slime', x: 1080, y: 1400, r: 64, slow: 0.25, roomId: 1 },
      { kind: 'corrosive_slime', x: 1420, y: 1140, r: 64, slow: 0.25, roomId: 1 },
      { kind: 'corrosive_slime', x: 1140, y: 860,  r: 62, slow: 0.25, roomId: 2 },
      { kind: 'corrosive_slime', x: 1440, y: 490,  r: 64, slow: 0.25, roomId: 2 },
      { kind: 'corrosive_slime', x: 1900, y: 880,  r: 66, slow: 0.25, roomId: 3 },
      { kind: 'corrosive_slime', x: 1260, y: 1680, r: 66, slow: 0.25, roomId: 4 },
      { kind: 'corrosive_slime', x: 1940, y: 1280, r: 70, slow: 0.25, roomId: 5 },
      { kind: 'corrosive_slime', x: 2440, y: 1280, r: 68, slow: 0.25, roomId: 6 }
    ];

    // Layer 1: Strictly Orthogonal tile-aligned weathered stone paths (2 tiles wide, crisp 90° junctions, ZERO diagonals / ZERO wall overlap!)
    const meadowPaths = [
      // Main West -> East spine (Entrance + Knight -> Crossroads -> Vestibule -> Grand Hall -> Floor 3 Portal)
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 8, gy: 31 }, { gx: 71, gy: 31 }]),
      // Short vertical spur to Kỵ Sĩ Lạc Lối NPC
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 14, gy: 31 }, { gx: 14, gy: 34 }]),
      // Crossroads -> NW Wing Patrol Shard (L-turn 90°)
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 28, gy: 31 }, { gx: 28, gy: 12 }, { gx: 23, gy: 12 }]),
      // Vestibule -> NE Wing Patrol Shard (straight vertical)
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 47, gy: 31 }, { gx: 47, gy: 12 }]),
      // Crossroads -> South Vault Patrol Shard (L-turn 90°)
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 31, gy: 31 }, { gx: 31, gy: 50 }, { gx: 35, gy: 50 }]),
      // NW Wing <-> NE Wing upper stone bridge
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 23, gy: 12 }, { gx: 47, gy: 12 }])
    ];

    // Layer 3: Ruin Set-Piece Clusters (collapsed stone walls + scattered rubble + cracked pillars + accented chest corners!)
    const floorProps = [];
    const extraDecals = [];
    const ruinSetPieces = [
      // Entrance Hall ruins
      { kind: 'prop_ruin_wall', x: 340, y: 1090, scale: 1.05 },
      { kind: 'rock', x: 385, y: 1110, scale: 0.85 },
      { kind: 'tree', x: 690, y: 1470, scale: 0.96 },
      // Crossroads crumbled arches
      { kind: 'prop_ruin_wall', x: 1065, y: 1065, scale: 1.0 },
      { kind: 'rock', x: 1110, y: 1085, scale: 0.82 },
      { kind: 'prop_ruin_wall', x: 1455, y: 1485, scale: 1.0 },
      { kind: 'arena_pillar', x: 1455, y: 1080, scale: 0.9 },
      // NW Wing ruin corner & shard frame
      { kind: 'prop_ruin_wall', x: 700, y: 345, scale: 1.0 },
      { kind: 'arena_pillar', x: 1170, y: 345, scale: 0.88 },
      { kind: 'rock', x: 1165, y: 690, scale: 0.9 },
      // NE Wing accented Chest 1 corner (2140, 390) + crumbled wall
      { kind: 'prop_ruin_wall', x: 1715, y: 345, scale: 1.05 },
      { kind: 'arena_pillar', x: 2060, y: 345, scale: 0.9 },
      { kind: 'rock', x: 2180, y: 455, scale: 0.82 },
      { kind: 'tree', x: 2165, y: 685, scale: 0.95 },
      // South Vault accented Chest 2 corner (1660, 2140) + ruin pillars
      { kind: 'prop_ruin_wall', x: 1115, y: 2205, scale: 1.05 },
      { kind: 'arena_pillar', x: 1585, y: 2190, scale: 0.9 },
      { kind: 'rock', x: 1710, y: 2065, scale: 0.85 },
      { kind: 'tree', x: 1690, y: 1865, scale: 0.95 },
      // Grand Hall entrance pillars & accented Chest 3 corner (2620, 960)
      { kind: 'prop_ruin_wall', x: 2345, y: 925, scale: 1.1 },
      { kind: 'prop_ruin_wall', x: 2345, y: 1635, scale: 1.1 },
      { kind: 'arena_pillar', x: 2545, y: 925, scale: 0.95 },
      { kind: 'arena_pillar', x: 2695, y: 925, scale: 0.95 }
    ];
    for (const rp of ruinSetPieces) {
      if (isFloorCellSafe(grid, gridW, gridH, rp.x, rp.y)) {
        floorProps.push(rp);
        if (rp.kind === 'prop_ruin_wall' || rp.kind === 'arena_pillar') {
          extraDecals.push({ x: rp.x - 16, y: rp.y + 18, k: 'ch1_ruin_rubble', flip: false });
          extraDecals.push({ x: rp.x + 22, y: rp.y + 12, k: 'ch1_moss_patch', flip: true });
        }
      }
    }

    const chests = [
      { id: 'ch1_f2_chest_1', x: 2140, y: 390, roomId: 3, opened: false, isSecret: false },
      { id: 'ch1_f2_chest_2', x: 1660, y: 2140, roomId: 4, opened: false, isSecret: false },
      { id: 'ch1_f2_chest_3', x: 2620, y: 960, roomId: 6, opened: false, isSecret: false }
    ];
    for (const ch of chests) {
      extraDecals.push({ x: ch.x, y: ch.y + 6, k: 'ch1_ruin_crack', flip: false });
      extraDecals.push({ x: ch.x - 24, y: ch.y + 14, k: 'ch1_ruin_rubble', flip: true });
    }
    const groundDecals = buildGroundDecals(grid, gridW, gridH, 'ch1_ruins', cleanSeed, extraDecals, [
      { x: 460, y: 1280, r: 70 }, { x: 320, y: 1280, r: 70 }, { x: 2850, y: 1280, r: 80 }
    ]);

    // Place Chapter I Artifact Domain Portals 3 & 4 cleanly in Floor 2 Ruined Wings (clear of shards & hazards)
    const mazeDomainPortals = [];
    if (typeof getChapterDomains === 'function') {
      const ch1Doms = getChapterDomains(1);
      const f2Slots = [
        { dom: ch1Doms[2], x: 770, y: 420, roomId: 2 },
        { dom: ch1Doms[3], x: 1210, y: 2110, roomId: 4 }
      ];
      f2Slots.forEach((sl, idx) => {
        if (!sl.dom) return;
        mazeDomainPortals.push({
          index: idx + 2,
          domainId: sl.dom.id,
          setId: sl.dom.setId,
          setName: sl.dom.setName,
          name: sl.dom.name,
          icon: sl.dom.icon,
          color: sl.dom.color,
          roomId: sl.roomId,
          roomTag: 'DOMAIN_PORTAL',
          isAlcove: false,
          x: sl.x,
          y: sl.y
        });
      });
    }

    const floorExitPortal = {
      x: 2850, y: 1280,
      targetFloor: 3,
      label: 'Cổng Tầng 3/3: Thung Lũng Vương Miện',
      unlocked: false,
      locked: true
    };

    return {
      mapId: 1,
      floor: 2,
      totalFloors: 3,
      layout: 'RUINED_CHAMBERS',
      seed: cleanSeed,
      cellSize: CELL,
      gridN: Math.max(gridW, gridH),
      gridW, gridH,
      w: worldW, h: worldH,
      border,
      grid,
      wallBlocks,
      wallRows,
      rooms,
      corridors,
      meadowPaths,
      groundDecals,
      woodenFences: [],
      floorProps,
      entRoom: rooms[0],
      vestRoom: rooms[5],
      bossRoom: rooms[6],
      spawn: { x: 460, y: 1280 },
      returnPortal: { x: 320, y: 1280 },
      bossPos: { x: 2620, y: 1280 },
      subBossSpawn: { x: 2620, y: 1280 },
      nextPortal: null,
      floorExitPortal,
      campfires,
      campfire: campfires[0],
      warDrums: [],
      patrolShards,
      sealPillars: [],
      secretWalls: [],
      lockdownGates: [],
      shortcutGate: null,
      shortcutLever: null,
      bossDoor: null,
      secretSteles: [],
      chests,
      hazards,
      arenaPillars: [],
      iceCrystals: [],
      goblinCamp: null,
      hydraDen: null,
      scorpionDen: null,
      boneGraveyard: null,
      stalkerTotem: null,
      ch1Puzzle: null,
      mazeDomainPortals,
      storyNpcSpawns: {
        npc_lost_knight_ch1: { x: 600, y: 1380 }
      }
    };
  }

  /* ==================== CHAPTER I — FLOOR 3/3: THUNG LŨNG VƯƠNG MIỆN (BOSS_ARENA) ==================== */
  function generateCh1Floor3_BossArena(cleanSeed) {
    const rng = mulberry32((cleanSeed ^ 0x33f3c9) >>> 0);
    const gridW = 56, gridH = 52;
    const worldW = gridW * CELL, worldH = gridH * CELL;
    const border = 120;
    const grid = new Uint8Array(gridW * gridH);
    grid.fill(TILE_WALL);

    // 1. Wide cornerless Oval Meadow Boss Arena
    const arenaCx = 1120, arenaCy = 940, arenaRx = 720, arenaRy = 490;
    carveOrganicEllipse(grid, gridW, gridH, arenaCx, arenaCy, arenaRx, arenaRy, 0);

    // 2. Straight South Floral Promenade + South Entry Courtyard
    carveRectGrid(grid, gridW, gridH, 24, 33, 8, 12); // Straight 320px-wide promenade (x: 960..1280, y: 1320..1800)
    carveOrganicEllipse(grid, gridW, gridH, 1120, 1780, 290, 160, 0); // Entry courtyard

    // 3. Small North Victory Alcove for Chapter II Portal
    carveRectGrid(grid, gridW, gridH, 24, 6, 8, 8); // x: 960..1280, y: 240..560

    const { wallBlocks, wallRows } = buildGridWallGeometry(grid, gridW, gridH);

    const entRoom = {
      id: 0, key: 'f3_entry', c: 0, r: 1, type: 'entrance', roomTag: null,
      x: 840, y: 1620, w: 560, h: 320, cx: 1120, cy: 1780,
      secret: false, discovered: true, meta: ROOM_TYPE_META.entrance, sealIndex: -1, gates: []
    };
    const bossRoom = {
      id: 1, key: 'f3_arena', c: 0, r: 0, type: 'boss', roomTag: 'BOSS_ARENA',
      x: arenaCx - arenaRx, y: arenaCy - arenaRy, w: arenaRx * 2, h: arenaRy * 2,
      cx: arenaCx, cy: arenaCy, rx: arenaRx, ry: arenaRy,
      secret: false, discovered: true, meta: ROOM_TYPE_META.boss, sealIndex: -1, gates: []
    };
    const rooms = [entRoom, bossRoom];

    // Floral Meadow Promenade + Pixel Wildflowers along the straight South approach & oval border (tile-aligned!)
    const floralPath = {
      x: 1040, y: 1240, w: 160, h: 520,
      flowers: []
    };
    const flCols = ['#fde047', '#f472b6', '#ffffff', '#60a5fa', '#fb923c'];
    for (let fy = 1280; fy <= 1740; fy += 34) {
      floralPath.flowers.push({ x: 995 + ((fy * 13) % 24), y: fy, col: flCols[Math.floor(rng() * flCols.length)] });
      floralPath.flowers.push({ x: 1225 + ((fy * 17) % 24), y: fy + 10, col: flCols[Math.floor(rng() * flCols.length)] });
    }
    for (let k = 0; k < 28; k++) {
      const ang = (Math.PI * 2 / 28) * k;
      const fx = Math.round(arenaCx + Math.cos(ang) * (arenaRx - 75));
      const fy = Math.round(arenaCy + Math.sin(ang) * (arenaRy - 65));
      floralPath.flowers.push({ x: fx, y: fy, col: flCols[k % flCols.length] });
    }

    const campfires = [
      { id: 'cf_f3_0', x: 1270, y: 1790, r: 110, roomId: 0, used: false }
    ];

    const arenaPillars = [
      { id: 0, x: arenaCx - 300, y: arenaCy - 210, r: 34, intact: true },
      { id: 1, x: arenaCx + 300, y: arenaCy - 210, r: 34, intact: true },
      { id: 2, x: arenaCx - 300, y: arenaCy + 210, r: 34, intact: true },
      { id: 3, x: arenaCx + 300, y: arenaCy + 210, r: 34, intact: true }
    ];

    // Layer 3: Perimeter Mini-Forest Clusters framing the open Boss Valley (strictly outside central combat zone!)
    const floorProps = [];
    const extraDecals = [];
    const rimClustersF3 = [
      { x: 525,  y: 745 },
      { x: 1715, y: 745 },
      { x: 525,  y: 1135 },
      { x: 1715, y: 1135 }
    ];
    for (const rc of rimClustersF3) {
      addMiniForestCluster(grid, gridW, gridH, floorProps, extraDecals, rc.x, rc.y, rng, 'tree', false);
    }
    floorProps.push(
      { kind: 'rock', x: 890, y: 1695, scale: 0.92 },
      { kind: 'rock', x: 1350, y: 1695, scale: 0.92 }
    );
    const meadowPaths = [
      // Ceremonial orthogonal stone path continuing straight north from Crown Pedestal -> Ch.II Victory Portal
      makeOrthogonalPath('ruin_stone', 2, [{ gx: 27, gy: 18 }, { gx: 27, gy: 8 }])
    ];
    const groundDecals = buildGroundDecals(grid, gridW, gridH, 'ch1_arena', cleanSeed, extraDecals, [
      { x: arenaCx, y: arenaCy, r: 190 }, { x: 1120, y: 1770, r: 75 }, { x: 1120, y: 340, r: 75 }
    ]);

    return {
      mapId: 1,
      floor: 3,
      totalFloors: 3,
      layout: 'BOSS_ARENA',
      seed: cleanSeed,
      cellSize: CELL,
      gridN: Math.max(gridW, gridH),
      gridW, gridH,
      w: worldW, h: worldH,
      border,
      grid,
      wallBlocks,
      wallRows,
      rooms,
      corridors: [{ x: 960, y: 1320, w: 320, h: 480, axis: 'y', kind: 'main' }],
      meadowPaths,
      groundDecals,
      woodenFences: [],
      floralPath,
      floorProps,
      entRoom,
      vestRoom: entRoom,
      bossRoom,
      spawn: { x: 1120, y: 1770 },
      returnPortal: { x: 960, y: 1790 },
      bossPos: { x: arenaCx, y: arenaCy },
      nextPortal: { x: 1120, y: 340, targetMapId: 2, label: 'Cổng Chương II: Đầm Lầy Độc' },
      floorExitPortal: null,
      campfires,
      campfire: campfires[0],
      warDrums: [],
      patrolShards: [],
      sealPillars: [],
      secretWalls: [],
      lockdownGates: [],
      shortcutGate: null,
      shortcutLever: null,
      bossDoor: null,
      secretSteles: [],
      chests: [],
      hazards: [],
      arenaPillars,
      iceCrystals: [],
      goblinCamp: null,
      hydraDen: null,
      scorpionDen: null,
      boneGraveyard: null,
      stalkerTotem: null,
      ch1Puzzle: null,
      mazeDomainPortals: [],
      storyNpcSpawns: {}
    };
  }

  function generate(mapId, seed, floor = 1) {
    const cleanSeed = ((seed >>> 0) ^ Math.imul(mapId, 2654435761) ^ Math.imul(floor || 1, 1597334677)) >>> 0 || 1;
    // Chapter I Multi-Floor Engine (Floors 1/2/3 with distinct architectures)
    if (Number(mapId) === 1) {
      const f = Math.max(1, Math.min(3, Math.floor(Number(floor) || 1)));
      if (f === 1) return generateCh1Floor1_OpenClearings(cleanSeed);
      if (f === 2) return generateCh1Floor2_RuinedChambers(cleanSeed);
      return generateCh1Floor3_BossArena(cleanSeed);
    }
    const rng = mulberry32(cleanSeed);
    const rInt = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const shuffle = arr => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };

    // 4x4 macro grid (16 cells); each macro cell spans 26x26 tiles inside [3..107]
    const MACRO_STRIDE = 26;
    const MACRO_OFFSET = 4;
    const flipX = rng() < 0.5;
    const flipY = rng() < 0.5;
    const transpose = rng() < 0.5;

    const mapMacro = (c, r) => {
      let mc = flipX ? 3 - c : c;
      let mr = flipY ? 3 - r : r;
      if (transpose) [mc, mr] = [mr, mc];
      return { mc, mr };
    };

    // Canonical macro topology:
    // (0,1) = Entrance
    // (1,1) = Vestibule (connected to Entrance ONLY via 1-way Shortcut Gate!)
    // (2,1) = Boss Chamber (connected ONLY to Vestibule via 3-Seal Boss Door!)
    // Remaining 13 cells form main dungeon maze + 1-2 dead-end Secret Rooms!
    const allNodes = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        allNodes.push({ c, r, key: `${c},${r}` });
      }
    }
    const keyOf = (c, r) => `${c},${r}`;
    const bossKey = '2,1';
    const entKey = '0,1';
    const vestKey = '1,1';

    // Build randomized spanning tree on the 14 non-boss cells WITHOUT direct edge ent<->vest
    const treeEdges = []; // { a, b }
    const adj = new Map();
    for (const n of allNodes) adj.set(n.key, new Set());
    const visited = new Set([entKey, bossKey]);

    const getWalkNeighbors = (c, r) => {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const out = [];
      for (const [dc, dr] of dirs) {
        const nc = c + dc, nr = r + dr;
        if (nc < 0 || nc > 3 || nr < 0 || nr > 3) continue;
        const nk = keyOf(nc, nr);
        if (nk === bossKey) continue;
        // Keep (0,1)<->(1,1) strictly reserved for the 1-way Shortcut Gate!
        if ((keyOf(c, r) === entKey && nk === vestKey) || (keyOf(c, r) === vestKey && nk === entKey)) continue;
        out.push({ c: nc, r: nr, key: nk });
      }
      return shuffle(out);
    };

    // DFS from Entrance, keeping Vestibule toward deeper end of maze
    const stack = [{ c: 0, r: 1, key: entKey, depth: 0 }];
    const nodeDepth = new Map([[entKey, 0]]);
    const parentOf = new Map();

    while (stack.length > 0) {
      const cur = stack[stack.length - 1];
      let nbrs = getWalkNeighbors(cur.c, cur.r).filter(nb => !visited.has(nb.key));
      // Defer visiting Vestibule until we have explored enough rooms so Boss isn't next door at start
      if (nbrs.length > 1) {
        nbrs.sort((a, b) => (a.key === vestKey ? 1 : 0) - (b.key === vestKey ? 1 : 0));
      }
      if (nbrs.length === 0) {
        stack.pop();
        continue;
      }
      const nxt = nbrs[0];
      visited.add(nxt.key);
      nodeDepth.set(nxt.key, cur.depth + 1);
      parentOf.set(nxt.key, cur.key);
      treeEdges.push([cur.key, nxt.key]);
      adj.get(cur.key).add(nxt.key);
      adj.get(nxt.key).add(cur.key);
      stack.push({ ...nxt, depth: cur.depth + 1 });
    }

    // Decide 1 or 2 dead-end leaf nodes (excluding Entrance, Vestibule, and their parents) as Secret Rooms!
    const leafKeys = [];
    for (const [k, s] of adj.entries()) {
      if (k === entKey || k === vestKey || k === bossKey) continue;
      if (s.size === 1) leafKeys.push(k);
    }
    shuffle(leafKeys);
    // Keep 12–16 rooms total (we have 16 cells total; optionally drop 0–2 non-critical leaves if needed, or keep 14–16!)
    const secretCount = leafKeys.length >= 2 && rng() < 0.65 ? 2 : (leafKeys.length >= 1 ? 1 : 0);
    const secretKeys = new Set(leafKeys.slice(0, secretCount));

    // Optionally drop 0–2 extra non-secret leaves so total room count varies naturally between 13 and 16
    const droppedKeys = new Set();
    const extraLeaves = leafKeys.slice(secretCount);
    const dropTarget = rInt(0, Math.min(2, extraLeaves.length));
    for (let i = 0; i < dropTarget; i++) droppedKeys.add(extraLeaves[i]);

    // Add 1-2 loop corridors among normal non-secret/non-vestibule/non-boss rooms for maze variety
    const normalPairs = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const k1 = keyOf(c, r);
        if (k1 === bossKey || secretKeys.has(k1) || droppedKeys.has(k1)) continue;
        for (const [dc, dr] of [[1, 0], [0, 1]]) {
          const nc = c + dc, nr = r + dr;
          if (nc > 3 || nr > 3) continue;
          const k2 = keyOf(nc, nr);
          if (k2 === bossKey || secretKeys.has(k2) || droppedKeys.has(k2)) continue;
          if ((k1 === entKey && k2 === vestKey) || (k1 === vestKey && k2 === entKey)) continue;
          if (!adj.get(k1).has(k2)) normalPairs.push([k1, k2]);
        }
      }
    }
    shuffle(normalPairs);
    const loopEdges = normalPairs.slice(0, rInt(1, 2));
    for (const [k1, k2] of loopEdges) {
      adj.get(k1).add(k2);
      adj.get(k2).add(k1);
    }

    // Assign functional room types to remaining rooms
    const activeNormalKeys = allNodes
      .map(n => n.key)
      .filter(k => k !== entKey && k !== vestKey && k !== bossKey && !secretKeys.has(k) && !droppedKeys.has(k));

    // Sort by depth from Entrance for nice pacing
    activeNormalKeys.sort((a, b) => (nodeDepth.get(a) || 1) - (nodeDepth.get(b) || 1));

    const typeMap = new Map();
    typeMap.set(entKey, 'entrance');
    typeMap.set(vestKey, 'vestibule');
    typeMap.set(bossKey, 'boss');
    for (const sk of secretKeys) typeMap.set(sk, 'secret');

    // Place Campfire near midpoint of maze
    const midIdx = Math.floor(activeNormalKeys.length * 0.5);
    const campfireKey = activeNormalKeys.splice(midIdx, 1)[0];
    if (campfireKey) typeMap.set(campfireKey, 'campfire');

    // Pick 3 spread-out Seal Rooms
    const sealKeys = [];
    const remaining = shuffle([...activeNormalKeys]);
    for (let i = 0; i < 3 && remaining.length > 0; i++) {
      const k = remaining.shift();
      sealKeys.push(k);
      typeMap.set(k, 'seal');
    }

    // Chapter I (Thảo Nguyên Cổ Đại): Reserve 1 natural side-branch room as Doanh Trại Goblin (Mini-Boss)
    let goblinCampKey = null;
    let puzzleCh1Key = null;
    if (mapId === 1 && remaining.length > 0) {
      // Prefer a leaf/side-branch node (lowest neighbor degree) connected off the main path
      let bestIdx = 0;
      let bestDeg = 99;
      for (let i = 0; i < remaining.length; i++) {
        const deg = adj.get(remaining[i]) ? adj.get(remaining[i]).size : 2;
        if (deg < bestDeg) { bestDeg = deg; bestIdx = i; }
      }
      goblinCampKey = remaining.splice(bestIdx, 1)[0];
      if (goblinCampKey) typeMap.set(goblinCampKey, 'goblin_camp');
      // Reserve 1 more natural side-branch room for Puzzle 2 (3 Runic Pillars & Ancient Tablet)
      if (remaining.length > 0) {
        let bestPIdx = 0;
        let bestPDeg = 99;
        for (let i = 0; i < remaining.length; i++) {
          const deg = adj.get(remaining[i]) ? adj.get(remaining[i]).size : 2;
          if (deg < bestPDeg) { bestPDeg = deg; bestPIdx = i; }
        }
        puzzleCh1Key = remaining.splice(bestPIdx, 1)[0];
        if (puzzleCh1Key) typeMap.set(puzzleCh1Key, 'puzzle_ch1');
      }
    }

    // Chapter II (Đầm Lầy Độc): Reserve 2 symmetric West & East side branches (Hang Mãng Xà & Hố Bọ Cạp Độc)
    if (mapId === 2 && remaining.length >= 2) {
      const parseCR = (k) => { const p = k.split(','); return mapMacro(Number(p[0]), Number(p[1])); };
      // West Branch: smallest macro-X (mc), tiebreak lowest degree
      let westIdx = 0, bestWestScore = 999;
      for (let i = 0; i < remaining.length; i++) {
        const { mc } = parseCR(remaining[i]);
        const deg = adj.get(remaining[i]) ? adj.get(remaining[i]).size : 2;
        const score = mc * 10 + deg;
        if (score < bestWestScore) { bestWestScore = score; westIdx = i; }
      }
      const hydraKey = remaining.splice(westIdx, 1)[0];
      if (hydraKey) typeMap.set(hydraKey, 'hydra_den');

      // East Branch: largest macro-X (mc), tiebreak lowest degree
      let eastIdx = 0, bestEastScore = -999;
      for (let i = 0; i < remaining.length; i++) {
        const { mc } = parseCR(remaining[i]);
        const deg = adj.get(remaining[i]) ? adj.get(remaining[i]).size : 2;
        const score = mc * 10 - deg;
        if (score > bestEastScore) { bestEastScore = score; eastIdx = i; }
      }
      const scorpKey = remaining.splice(eastIdx, 1)[0];
      if (scorpKey) typeMap.set(scorpKey, 'scorpion_den');
    }

    // Chapter III (Sa Mạc Pharaoh): Chỉ giữ Nghĩa Địa Cổ Long (bone_graveyard); Sát Thủ Sa Mạc phục kích bất ngờ mọi nơi!
    if (mapId === 3 && remaining.length >= 1) {
      const parseCR = (k) => { const p = k.split(','); return mapMacro(Number(p[0]), Number(p[1])); };
      // Nghĩa Địa Cổ Long: prefer peripheral / lowest-degree branch
      let graveIdx = 0, bestGraveScore = 999;
      for (let i = 0; i < remaining.length; i++) {
        const { mc } = parseCR(remaining[i]);
        const deg = adj.get(remaining[i]) ? adj.get(remaining[i]).size : 2;
        const score = deg * 10 + mc;
        if (score < bestGraveScore) { bestGraveScore = score; graveIdx = i; }
      }
      const graveKey = remaining.splice(graveIdx, 1)[0];
      if (graveKey) typeMap.set(graveKey, 'bone_graveyard');
    }

    // Pick 1-2 Lockdown Rooms
    const lockdownCount = remaining.length >= 4 ? rInt(1, 2) : 1;
    const lockdownKeys = [];
    for (let i = 0; i < lockdownCount && remaining.length > 0; i++) {
      const k = remaining.shift();
      lockdownKeys.push(k);
      typeMap.set(k, 'lockdown');
    }

    // Pick 2-3 Biome Hazard Rooms
    const hazardCount = Math.min(remaining.length, rInt(2, 3));
    for (let i = 0; i < hazardCount && remaining.length > 0; i++) {
      const k = remaining.shift();
      typeMap.set(k, 'hazard');
    }

    // Remainder are combat rooms
    for (const k of remaining) typeMap.set(k, 'combat');

    // Carve grid!
    const grid = new Uint8Array(GRID_N * GRID_N); // 0 = wall
    const setFloor = (gx, gy) => {
      if (gx >= 3 && gx < GRID_N - 3 && gy >= 3 && gy < GRID_N - 3) {
        grid[gy * GRID_N + gx] = TILE_FLOOR;
      }
    };
    const carveRectCells = (gx, gy, gw, gh) => {
      for (let y = gy; y < gy + gh; y++) {
        for (let x = gx; x < gx + gw; x++) setFloor(x, y);
      }
    };

    const rooms = [];
    const roomByKey = new Map();
    let roomIdSeq = 0;

    for (const n of allNodes) {
      if (droppedKeys.has(n.key)) continue;
      const rType = typeMap.get(n.key) || 'combat';
      const { mc, mr } = mapMacro(n.c, n.r);
      const baseGX = MACRO_OFFSET + mc * MACRO_STRIDE;
      const baseGY = MACRO_OFFSET + mr * MACRO_STRIDE;

      let gw, gh, ox, oy;
      if (rType === 'boss') {
        gw = 22; gh = 22; // 880 x 880px
        ox = baseGX + 2; oy = baseGY + 2;
      } else if (rType === 'entrance' || rType === 'vestibule') {
        gw = 15; gh = 15; // 600 x 600px
        ox = baseGX + 5; oy = baseGY + 5;
      } else if (rType === 'goblin_camp' || rType === 'hydra_den' || rType === 'scorpion_den' || rType === 'bone_graveyard') {
        gw = 18; gh = 18; // 720 x 720px Mini-Boss Arena
        ox = baseGX + 4; oy = baseGY + 4;
      } else if (rType === 'puzzle_ch1') {
        gw = 16; gh = 16; // 640 x 640px Ch.I Runic Puzzle Chamber
        ox = baseGX + 5; oy = baseGY + 5;
      } else if (rType === 'secret') {
        gw = 12; gh = 12; // 480 x 480px
        ox = baseGX + 7; oy = baseGY + 7;
      } else {
        gw = rInt(14, 18); // 560..720px
        gh = rInt(14, 18);
        ox = baseGX + rInt(3, MACRO_STRIDE - gw - 3);
        oy = baseGY + rInt(3, MACRO_STRIDE - gh - 3);
      }

      carveRectCells(ox, oy, gw, gh);

      const x = ox * CELL, y = oy * CELL, w = gw * CELL, h = gh * CELL;
      const rm = {
        id: roomIdSeq++,
        key: n.key,
        c: n.c, r: n.r, mc, mr,
        type: rType,
        gx: ox, gy: oy, gw, gh,
        x, y, w, h,
        cx: Math.round(x + w / 2),
        cy: Math.round(y + h / 2),
        secret: rType === 'secret',
        discovered: rType === 'entrance',
        meta: ROOM_TYPE_META[rType] || ROOM_TYPE_META.combat,
        sealIndex: rType === 'seal' ? sealKeys.indexOf(n.key) : -1,
        gates: []
      };
      rooms.push(rm);
      roomByKey.set(n.key, rm);
    }

    const corridors = [];
    const secretWalls = [];
    const lockdownGates = []; // { roomId, x, y, w, h, dir }
    const campGates = [];     // Wooden palisade gates sealing Ch.I Goblin Camp during Mini-Boss fight
    const campCorridors = []; // Corridors leading into Ch.I Goblin Camp (for breadcrumb props)
    const hydraGates = [];    // Bramble venom gates sealing Ch.II Hang Mãng Xà during Hydra fight
    const hydraCorridors = [];
    const scorpionGates = []; // Bramble venom gates sealing Ch.II Hố Bọ Cạp during Scorpion fight
    const scorpionCorridors = [];
    const boneGraveGates = []; // Ancient sand-bone seals sealing Ch.III Nghĩa Địa Cổ Long during Bone Dragon fight
    const boneGraveCorridors = [];
    let shortcutGate = null;
    let shortcutLever = null;
    let bossDoor = null;

    // Carve wide 4-5 cell (160-200px) corridor between two rooms
    const connectRooms = (rmA, rmB, kind = 'normal') => {
      const cwCells = kind === 'secret' ? 4 : rInt(4, 5); // 160px or 200px!
      const halfC = Math.floor(cwCells / 2);

      // Horizontal or vertical in transformed macro coordinates
      const ax = Math.round(rmA.gx + rmA.gw / 2);
      const ay = Math.round(rmA.gy + rmA.gh / 2);
      const bx = Math.round(rmB.gx + rmB.gw / 2);
      const by = Math.round(rmB.gy + rmB.gh / 2);

      let rect = null;
      if (rmA.mr === rmB.mr) {
        // Horizontal neighbor
        const left = rmA.mc < rmB.mc ? rmA : rmB;
        const right = rmA.mc < rmB.mc ? rmB : rmA;
        const minY = Math.max(left.gy + 2, right.gy + 2);
        const maxY = Math.min(left.gy + left.gh - cwCells - 2, right.gy + right.gh - cwCells - 2);
        const cyCell = minY <= maxY ? Math.round((minY + maxY) / 2) : Math.max(4, Math.round((ay + by) / 2) - halfC);
        const sx = left.gx + left.gw;
        const ex = right.gx;
        carveRectCells(sx, cyCell, ex - sx, cwCells);
        rect = { x: sx * CELL, y: cyCell * CELL, w: (ex - sx) * CELL, h: cwCells * CELL, axis: 'x', leftId: left.id, rightId: right.id };
      } else {
        // Vertical neighbor
        const top = rmA.mr < rmB.mr ? rmA : rmB;
        const bot = rmA.mr < rmB.mr ? rmB : rmA;
        const minX = Math.max(top.gx + 2, bot.gx + 2);
        const maxX = Math.min(top.gx + top.gw - cwCells - 2, bot.gx + bot.gw - cwCells - 2);
        const cxCell = minX <= maxX ? Math.round((minX + maxX) / 2) : Math.max(4, Math.round((ax + bx) / 2) - halfC);
        const sy = top.gy + top.gh;
        const ey = bot.gy;
        carveRectCells(cxCell, sy, cwCells, ey - sy);
        rect = { x: cxCell * CELL, y: sy * CELL, w: cwCells * CELL, h: (ey - sy) * CELL, axis: 'y', topId: top.id, botId: bot.id };
      }

      rect.kind = kind;
      rect.roomA = rmA.id;
      rect.roomB = rmB.id;
      corridors.push(rect);

      // Place special doors/walls inside corridor!
      if (kind === 'secret') {
        const swId = 'sw_' + secretWalls.length;
        const secRoom = rmA.secret ? rmA : rmB;
        // Cracked wall sits in middle 80px of the corridor
        const wx = rect.axis === 'x' ? rect.x + rect.w * 0.5 - 40 : rect.x;
        const wy = rect.axis === 'y' ? rect.y + rect.h * 0.5 - 40 : rect.y;
        const ww = rect.axis === 'x' ? 80 : rect.w;
        const wh = rect.axis === 'y' ? 80 : rect.h;
        secretWalls.push({
          id: swId, roomId: secRoom.id,
          x: Math.round(wx), y: Math.round(wy), w: Math.round(ww), h: Math.round(wh),
          cx: Math.round(wx + ww / 2), cy: Math.round(wy + wh / 2),
          hp: 3, maxHp: 3, opened: false, axis: rect.axis
        });
      } else if (kind === 'shortcut') {
        const gx = rect.axis === 'x' ? rect.x + rect.w * 0.5 - 24 : rect.x;
        const gy = rect.axis === 'y' ? rect.y + rect.h * 0.5 - 24 : rect.y;
        const gw = rect.axis === 'x' ? 48 : rect.w;
        const gh = rect.axis === 'y' ? 48 : rect.h;
        shortcutGate = {
          x: Math.round(gx), y: Math.round(gy), w: Math.round(gw), h: Math.round(gh),
          cx: Math.round(gx + gw / 2), cy: Math.round(gy + gh / 2),
          axis: rect.axis, opened: false
        };
        // Lever sits on the Vestibule (rmB) side of the Shortcut Gate!
        const dirToVestX = Math.sign(rmB.cx - shortcutGate.cx);
        const dirToVestY = Math.sign(rmB.cy - shortcutGate.cy);
        shortcutLever = {
          x: Math.round(shortcutGate.cx + (rect.axis === 'x' ? dirToVestX * 85 : 0)),
          y: Math.round(shortcutGate.cy + (rect.axis === 'y' ? dirToVestY * 85 : 0)),
          pulled: false
        };
      } else if (kind === 'boss_door') {
        const bx0 = rect.axis === 'x' ? rect.x + rect.w * 0.5 - 28 : rect.x;
        const by0 = rect.axis === 'y' ? rect.y + rect.h * 0.5 - 28 : rect.y;
        const bw = rect.axis === 'x' ? 56 : rect.w;
        const bh = rect.axis === 'y' ? 56 : rect.h;
        bossDoor = {
          x: Math.round(bx0), y: Math.round(by0), w: Math.round(bw), h: Math.round(bh),
          cx: Math.round(bx0 + bw / 2), cy: Math.round(by0 + bh / 2),
          axis: rect.axis, unlocked: false, arenaLocked: false
        };
      }

      // If either side is a Lockdown room or Ch.I/II Mini-Boss Den, register entrance gate at that room's mouth!
      for (const lrm of [rmA, rmB]) {
        const isDen = lrm.type === 'goblin_camp' || lrm.type === 'hydra_den' || lrm.type === 'scorpion_den' || lrm.type === 'bone_graveyard';
        if (lrm.type !== 'lockdown' && !isDen) continue;
        const other = lrm === rmA ? rmB : rmA;
        let gx, gy, gw, gh;
        if (rect.axis === 'x') {
          gx = lrm.mc > other.mc ? lrm.x - 36 : lrm.x + lrm.w;
          gy = rect.y; gw = 36; gh = rect.h;
        } else {
          gx = rect.x;
          gy = lrm.mr > other.mr ? lrm.y - 36 : lrm.y + lrm.h;
          gw = rect.w; gh = 36;
        }
        const gObj = { roomId: lrm.id, x: gx, y: gy, w: gw, h: gh, axis: rect.axis, isGoblinPalisade: lrm.type === 'goblin_camp', isVenomBarrier: lrm.type === 'hydra_den' || lrm.type === 'scorpion_den', isSandBoneGate: lrm.type === 'bone_graveyard' };
        if (lrm.type === 'goblin_camp') {
          campGates.push(gObj);
          campCorridors.push({ rect, campRoom: lrm, fromRoom: other });
        } else if (lrm.type === 'hydra_den') {
          hydraGates.push(gObj);
          hydraCorridors.push({ rect, denRoom: lrm, fromRoom: other });
        } else if (lrm.type === 'scorpion_den') {
          scorpionGates.push(gObj);
          scorpionCorridors.push({ rect, denRoom: lrm, fromRoom: other });
        } else if (lrm.type === 'bone_graveyard') {
          boneGraveGates.push(gObj);
          boneGraveCorridors.push({ rect, denRoom: lrm, fromRoom: other });
        } else {
          lockdownGates.push(gObj);
        }
        lrm.gates.push(gObj);
      }
    };

    // Carve all normal + secret corridors
    const carvedEdges = new Set();
    for (const [k1, neighbors] of adj.entries()) {
      const rm1 = roomByKey.get(k1);
      if (!rm1) continue;
      for (const k2 of neighbors) {
        const rm2 = roomByKey.get(k2);
        if (!rm2) continue;
        const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
        if (carvedEdges.has(ek)) continue;
        carvedEdges.add(ek);
        const isSecret = rm1.secret || rm2.secret;
        connectRooms(rm1, rm2, isSecret ? 'secret' : 'normal');
      }
    }

    const entRoom = roomByKey.get(entKey);
    const vestRoom = roomByKey.get(vestKey);
    const bossRoom = roomByKey.get(bossKey);
    connectRooms(entRoom, vestRoom, 'shortcut');
    connectRooms(vestRoom, bossRoom, 'boss_door');

    // Compute Start -> Vestibule -> Boss shortest progression path on `adj` (main corridor axis)
    const mainPathKeys = new Set([entKey, vestKey, bossKey]);
    const bfsPrev = new Map([[entKey, null]]);
    const bfsQ = [entKey];
    let bfsHead = 0;
    while (bfsHead < bfsQ.length) {
      const curK = bfsQ[bfsHead++];
      if (curK === vestKey) break;
      const nbrs = adj.get(curK);
      if (!nbrs) continue;
      for (const nk of nbrs) {
        if (!bfsPrev.has(nk)) {
          bfsPrev.set(nk, curK);
          bfsQ.push(nk);
        }
      }
    }
    if (bfsPrev.has(vestKey)) {
      let traceK = vestKey;
      while (traceK) {
        mainPathKeys.add(traceK);
        traceK = bfsPrev.get(traceK) || null;
      }
    }

    // Hard-priority roomTag reservation: 1) START -> 2) BOSS_MAIN -> 3) MINIBOSS -> 4) EVENT
    for (const rm of rooms) {
      rm.roomTag = null;
      if (rm.type === 'entrance') rm.roomTag = 'START';
    }
    for (const rm of rooms) {
      if (!rm.roomTag && rm.type === 'boss') rm.roomTag = 'BOSS_MAIN';
    }
    for (const rm of rooms) {
      if (!rm.roomTag && (rm.type === 'goblin_camp' || rm.type === 'hydra_den' || rm.type === 'scorpion_den' || rm.type === 'bone_graveyard')) {
        rm.roomTag = 'MINIBOSS';
      }
    }
    for (const rm of rooms) {
      if (!rm.roomTag && (rm.type === 'lockdown' || rm.type === 'seal' || rm.type === 'secret' || rm.type === 'giant_chest' || rm.hasGiantChest)) {
        rm.roomTag = 'EVENT';
      }
    }
    // Reserve Cursed Monolith & Ch.I Runic Puzzle room as EVENT before allocating any DOMAIN_PORTAL
    const ch1PuzzleRoomPre = rooms.find(r => r.type === 'puzzle_ch1');
    if (ch1PuzzleRoomPre && !ch1PuzzleRoomPre.roomTag) {
      ch1PuzzleRoomPre.roomTag = 'EVENT';
      ch1PuzzleRoomPre.eventKind = 'puzzle_ch1';
    }
    const monolithRoom =
      rooms.find(r => !r.roomTag && (r.type === 'combat' || r.type === 'hazard') && !mainPathKeys.has(r.key)) ||
      rooms.find(r => !r.roomTag && (r.type === 'combat' || r.type === 'hazard')) ||
      rooms.find(r => !r.roomTag && r.type !== 'vestibule' && r.type !== 'campfire') ||
      vestRoom;
    if (monolithRoom && !monolithRoom.roomTag) {
      monolithRoom.roomTag = 'EVENT';
      monolithRoom.eventKind = 'cursed_monolith';
    }

    // 5) DOMAIN_PORTAL (4 Artifact Domain Portals across NW / NE / SW / SE) — carved BEFORE wallBlocks/wallRows!
    const earlyDomainPortals = [];
    if (mapId >= 1 && mapId <= 7 && typeof getChapterDomains === 'function') {
      const chDoms = getChapterDomains(mapId);
      const midXY = WORLD_SIZE * 0.5;
      const quadrants = [
        { name: 'NW', sx: -1, sy: -1 },
        { name: 'NE', sx:  1, sy: -1 },
        { name: 'SW', sx: -1, sy:  1 },
        { name: 'SE', sx:  1, sy:  1 }
      ];
      const reservedRooms = rooms.filter(r =>
        r.roomTag === 'START' || r.roomTag === 'BOSS_MAIN' || r.roomTag === 'MINIBOSS' || r.roomTag === 'EVENT'
      );
      const passesPortalDistanceRules = (px, py, roomObj, placedList) => {
        for (let i = 0; i < reservedRooms.length; i++) {
          const rr = reservedRooms[i];
          const dx = px - rr.cx, dy = py - rr.cy;
          if (dx * dx + dy * dy < 450 * 450) return false;
          if (roomObj && roomObj !== rr) {
            const rdx = roomObj.cx - rr.cx, rdy = roomObj.cy - rr.cy;
            if (rdx * rdx + rdy * rdy < 450 * 450) return false;
          }
        }
        for (let i = 0; i < placedList.length; i++) {
          const up = placedList[i];
          const dx = px - up.x, dy = py - up.y;
          if (dx * dx + dy * dy < 500 * 500) return false;
        }
        return true;
      };
      const isGridCircleClear = (px, py, rad = 24, clr = 16, rmBound = null) => {
        const minD = rad + clr;
        if (px < BORDER + minD || px > WORLD_SIZE - BORDER - minD || py < BORDER + minD || py > WORLD_SIZE - BORDER - minD) return false;
        if (rmBound && (px < rmBound.x + minD || px > rmBound.x + rmBound.w - minD || py < rmBound.y + minD || py > rmBound.y + rmBound.h - minD)) return false;
        const minGX = Math.max(0, Math.floor((px - minD) / CELL));
        const maxGX = Math.min(GRID_N - 1, Math.floor((px + minD) / CELL));
        const minGY = Math.max(0, Math.floor((py - minD) / CELL));
        const maxGY = Math.min(GRID_N - 1, Math.floor((py + minD) / CELL));
        const minD2 = minD * minD;
        for (let gy = minGY; gy <= maxGY; gy++) {
          for (let gx = minGX; gx <= maxGX; gx++) {
            if (grid[gy * GRID_N + gx] !== TILE_FLOOR) {
              const rx = gx * CELL, ry = gy * CELL;
              const cx = Math.max(rx, Math.min(px, rx + CELL));
              const cy = Math.max(ry, Math.min(py, ry + CELL));
              if ((px - cx) * (px - cx) + (py - cy) * (py - cy) < minD2) return false;
            }
          }
        }
        return true;
      };

      const canCarveAlcoveAndNeck = (agx, agy, gw, gh, ngx, ngy, nw, nh) => {
        if (agx < 4 || agy < 4 || agx + gw > GRID_N - 4 || agy + gh > GRID_N - 4) return false;
        if (ngx < 4 || ngy < 4 || ngx + nw > GRID_N - 4 || ngy + nh > GRID_N - 4) return false;
        for (let y = ngy; y < ngy + nh; y++) {
          for (let x = ngx; x < ngx + nw; x++) {
            if (grid[y * GRID_N + x] !== TILE_WALL) return false;
          }
        }
        for (let y = agy; y < agy + gh; y++) {
          for (let x = agx; x < agx + gw; x++) {
            if (grid[y * GRID_N + x] !== TILE_WALL) return false;
          }
        }
        // Check 1-cell solid wall collar around alcove (except where neck meets alcove!)
        for (let y = agy - 1; y <= agy + gh; y++) {
          for (let x = agx - 1; x <= agx + gw; x++) {
            if (x >= agx && x < agx + gw && y >= agy && y < agy + gh) continue;
            if (x >= ngx && x < ngx + nw && y >= ngy && y < ngy + nh) continue;
            const touchesNeck = (x >= ngx && x < ngx + nw && y >= ngy - 1 && y <= ngy + nh)
              || (y >= ngy && y < ngy + nh && x >= ngx - 1 && x <= ngx + nw);
            if (touchesNeck) continue;
            if (grid[y * GRID_N + x] !== TILE_WALL) return false;
          }
        }
        return true;
      };

      const tryCarveSanctuaryAlcove = (qi, q, requireStrictQuad) => {
        const GW = 6, GH = 6; // 240x240px floor housing crisp 220x220px Sanctuary Alcove!
        const candList = [];
        const testCand = (cor, agx, agy, ngx, ngy, nw, nh, neckAxis) => {
          if (!canCarveAlcoveAndNeck(agx, agy, GW, GH, ngx, ngy, nw, nh)) return;
          const acx = (agx + 3) * CELL;
          const acy = (agy + 3) * CELL;
          if (requireStrictQuad && (((acx < midXY) !== (q.sx < 0)) || ((acy < midXY) !== (q.sy < 0)))) return;
          if (!passesPortalDistanceRules(acx, acy, { cx: acx, cy: acy }, earlyDomainPortals)) return;
          const distQCenter = Math.hypot(acx - (midXY + q.sx * 950), acy - (midXY + q.sy * 950));
          candList.push({ cor, agx, agy, ngx, ngy, nw, nh, neckAxis, acx, acy, score: distQCenter });
        };

        for (let ci = 0; ci < corridors.length; ci++) {
          const cor = corridors[ci];
          if (cor.kind !== 'normal') continue;
          const cgx = Math.round(cor.x / CELL), cgy = Math.round(cor.y / CELL);
          const cgw = Math.round(cor.w / CELL), cgh = Math.round(cor.h / CELL);
          if (cor.axis === 'x' && cgw >= 4) {
            const nw = Math.min(3, cgw - 1);
            const midNgx = cgx + Math.floor((cgw - nw) / 2);
            const xStarts = [midNgx, Math.max(cgx + 1, midNgx - 1), Math.min(cgx + cgw - nw - 1, midNgx + 1)];
            for (const dirY of [q.sy, -q.sy]) {
              for (const nLen of [1, 2]) {
                for (const ngx of xStarts) {
                  const ngy = dirY < 0 ? cgy - nLen : cgy + cgh;
                  const agy = dirY < 0 ? ngy - GH : ngy + nLen;
                  const agx = ngx - Math.floor((GW - nw) / 2);
                  testCand(cor, agx, agy, ngx, ngy, nw, nLen, 'y');
                }
              }
            }
          } else if (cor.axis === 'y' && cgh >= 4) {
            const nh = Math.min(3, cgh - 1);
            const midNgy = cgy + Math.floor((cgh - nh) / 2);
            const yStarts = [midNgy, Math.max(cgy + 1, midNgy - 1), Math.min(cgy + cgh - nh - 1, midNgy + 1)];
            for (const dirX of [q.sx, -q.sx]) {
              for (const nLen of [1, 2]) {
                for (const ngy of yStarts) {
                  const ngx = dirX < 0 ? cgx - nLen : cgx + cgw;
                  const agx = dirX < 0 ? ngx - GW : ngx + nLen;
                  const agy = ngy - Math.floor((GH - nh) / 2);
                  testCand(cor, agx, agy, ngx, ngy, nLen, nh, 'x');
                }
              }
            }
          }
        }
        if (candList.length === 0) return null;
        candList.sort((a, b) => a.score - b.score);
        const pick = candList[0];
        carveRectCells(pick.ngx, pick.ngy, pick.nw, pick.nh);
        carveRectCells(pick.agx, pick.agy, GW, GH);
        const axPx = pick.agx * CELL + 10;
        const ayPx = pick.agy * CELL + 10;
        const alcoveRm = {
          id: roomIdSeq++,
          key: `alcove_${qi}`,
          c: -1, r: -1,
          mc: Math.floor((pick.acx / CELL - MACRO_OFFSET) / MACRO_STRIDE),
          mr: Math.floor((pick.acy / CELL - MACRO_OFFSET) / MACRO_STRIDE),
          type: 'domain_alcove',
          roomTag: 'DOMAIN_PORTAL',
          isAlcove: true,
          gx: pick.agx, gy: pick.agy, gw: GW, gh: GH,
          x: axPx, y: ayPx, w: 220, h: 220,
          cx: pick.acx, cy: pick.acy,
          secret: false,
          discovered: false,
          meta: ROOM_TYPE_META.domain_alcove,
          sealIndex: -1,
          gates: []
        };
        rooms.push(alcoveRm);
        corridors.push({
          x: pick.ngx * CELL,
          y: pick.ngy * CELL,
          w: pick.nw * CELL,
          h: pick.nh * CELL,
          axis: pick.neckAxis,
          kind: 'alcove',
          roomA: pick.cor.roomA,
          roomB: alcoveRm.id
        });
        return { rm: alcoveRm, pos: { x: alcoveRm.cx, y: alcoveRm.cy } };
      };

      for (let qi = 0; qi < chDoms.length && qi < 4; qi++) {
        const dom = chDoms[qi];
        const q = quadrants[qi];
        // Choose empty branch room in quadrant q (NEVER tagged, NEVER on Start->Boss path, >=450px & >=500px)
        const branchCands = rooms
          .filter(r =>
            !r.roomTag &&
            !r.secret &&
            !r.isAlcove &&
            r.type !== 'vestibule' &&
            r.type !== 'campfire' &&
            !mainPathKeys.has(r.key) &&
            ((r.cx < midXY) === (q.sx < 0)) &&
            ((r.cy < midXY) === (q.sy < 0))
          )
          .map(r => {
            const hazardPen = r.type === 'hazard' ? 2500 : 0;
            const dQ = Math.hypot(r.cx - (midXY + q.sx * 950), r.cy - (midXY + q.sy * 950));
            return { r, score: hazardPen + dQ };
          })
          .sort((a, b) => a.score - b.score);

        let chosenRm = null;
        let chosenPos = null;
        for (let ci = 0; ci < branchCands.length && !chosenPos; ci++) {
          const rm = branchCands[ci].r;
          const offsets = [
            [0, 0],
            [q.sx * 95, q.sy * 95],
            [-q.sx * 95, q.sy * 95],
            [q.sx * 95, -q.sy * 95]
          ];
          for (let oi = 0; oi < offsets.length; oi++) {
            const tx = rm.cx + offsets[oi][0];
            const ty = rm.cy + offsets[oi][1];
            if (isGridCircleClear(tx, ty, 24, 16, rm) && passesPortalDistanceRules(tx, ty, rm, earlyDomainPortals)) {
              chosenRm = rm;
              chosenPos = { x: Math.round(tx), y: Math.round(ty) };
              break;
            }
          }
        }

        // If no qualifying empty branch room in quadrant q -> carve 220x220px Sanctuary Alcove off a normal corridor!
        if (!chosenPos) {
          const carved = tryCarveSanctuaryAlcove(qi, q, true) || tryCarveSanctuaryAlcove(qi, q, false);
          if (carved) {
            chosenRm = carved.rm;
            chosenPos = carved.pos;
          }
        }

        if (chosenRm && chosenPos) {
          chosenRm.roomTag = 'DOMAIN_PORTAL';
          earlyDomainPortals.push({
            index: qi,
            domainId: dom.id,
            setId: dom.setId,
            setName: dom.setName,
            name: dom.name,
            icon: dom.icon,
            color: dom.color,
            roomId: chosenRm.id,
            roomTag: 'DOMAIN_PORTAL',
            isAlcove: !!chosenRm.isAlcove,
            x: chosenPos.x,
            y: chosenPos.y
          });
        }
      }
    }

    // Greedy merge solid wall cells into larger AABB blocks for collision & fast fallback rendering
    const wallBlocks = [];
    const visitedWall = new Uint8Array(GRID_N * GRID_N);
    for (let gy = 3; gy < GRID_N - 3; gy++) {
      for (let gx = 3; gx < GRID_N - 3; gx++) {
        const idx = gy * GRID_N + gx;
        if (grid[idx] !== TILE_WALL || visitedWall[idx]) continue;
        let w = 1;
        while (gx + w < GRID_N - 3 && grid[gy * GRID_N + gx + w] === TILE_WALL && !visitedWall[gy * GRID_N + gx + w]) w++;
        let h = 1;
        outer: while (gy + h < GRID_N - 3) {
          for (let dx = 0; dx < w; dx++) {
            const cIdx = (gy + h) * GRID_N + (gx + dx);
            if (grid[cIdx] !== TILE_WALL || visitedWall[cIdx]) break outer;
          }
          h++;
        }
        for (let dy = 0; dy < h; dy++) {
          for (let dx = 0; dx < w; dx++) visitedWall[(gy + dy) * GRID_N + (gx + dx)] = 1;
        }
        wallBlocks.push({ x: gx * CELL, y: gy * CELL, w: w * CELL, h: h * CELL });
      }
    }

    // Build per-row 2.5D Auto-Tiling strips (contiguous horizontal runs + south front faces + floor-edge outlines)
    const wallRows = [];
    for (let gy = 2; gy < GRID_N - 2; gy++) {
      const topRuns = [];
      const southFaces = [];
      const northEdges = [];
      const leftEdges = [];
      const rightEdges = [];

      let runStart = -1;
      let sfStart = -1;
      let neStart = -1;
      for (let gx = 2; gx <= GRID_N - 2; gx++) {
        const inBounds = gx < GRID_N - 2;
        const isW = inBounds && grid[gy * GRID_N + gx] === TILE_WALL;
        const nFloor = isW && gy > 0 && grid[(gy - 1) * GRID_N + gx] === TILE_FLOOR;
        const sFloor = isW && gy + 1 < GRID_N && grid[(gy + 1) * GRID_N + gx] === TILE_FLOOR;

        if (isW && runStart < 0) runStart = gx;
        else if (!isW && runStart >= 0) {
          topRuns.push({ x: runStart * CELL, y: gy * CELL, w: (gx - runStart) * CELL, h: CELL, gx: runStart, cells: gx - runStart });
          runStart = -1;
        }

        if (sFloor && sfStart < 0) sfStart = gx;
        else if (!sFloor && sfStart >= 0) {
          southFaces.push({ x: sfStart * CELL, y: gy * CELL, w: (gx - sfStart) * CELL, gx: sfStart, cells: gx - sfStart });
          sfStart = -1;
        }

        if (nFloor && neStart < 0) neStart = gx;
        else if (!nFloor && neStart >= 0) {
          northEdges.push({ x: neStart * CELL, y: gy * CELL, w: (gx - neStart) * CELL });
          neStart = -1;
        }

        if (isW) {
          if (gx > 0 && grid[gy * GRID_N + (gx - 1)] === TILE_FLOOR) leftEdges.push({ x: gx * CELL, y: gy * CELL, h: CELL });
          if (gx + 1 < GRID_N && grid[gy * GRID_N + (gx + 1)] === TILE_FLOOR) rightEdges.push({ x: (gx + 1) * CELL, y: gy * CELL, h: CELL });
        }
      }

      if (topRuns.length || southFaces.length || leftEdges.length || rightEdges.length) {
        wallRows.push({ gy, y: gy * CELL, baseY: (gy + 1) * CELL, topRuns, southFaces, northEdges, leftEdges, rightEdges });
      }
    }

    // Build Biome Hazards inside Hazard Rooms (7 Chapters: 1..7), enforcing 220px Safe Buffer around all 4 Domain Portals!
    const hazards = [];
    const safePushHazard = (hz) => {
      if (hz.w && hz.h) {
        if (isRectNearDomainPortal(earlyDomainPortals, hz.x, hz.y, hz.w, hz.h, DOMAIN_PORTAL_SAFE_RADIUS)) return;
      } else if (isNearDomainPortal(earlyDomainPortals, hz.x, hz.y, DOMAIN_PORTAL_SAFE_RADIUS + (hz.blastR || hz.r || 0))) {
        return;
      }
      hazards.push(hz);
    };
    for (const rm of rooms) {
      if (rm.type !== 'hazard' || rm.roomTag === 'DOMAIN_PORTAL') continue;
      if (mapId === 1) {
        // Ch.I Thảo Nguyên: Bramble slow patches + timed spike traps
        for (let i = 0; i < 3; i++) {
          const bx = rm.cx + rInt(-150, 150), by = rm.cy + rInt(-150, 150);
          safePushHazard({
            kind: 'bramble', roomId: rm.id,
            x: bx, y: by,
            w: 112, h: 112, r: 56, slow: 0.35
          });
        }
        for (let i = 0; i < 3; i++) {
          safePushHazard({
            kind: 'spikes', roomId: rm.id,
            x: rm.cx + (i - 1) * 145, y: rm.cy + (i % 2 === 0 ? -70 : 70),
            r: 42, period: 3.2, timer: i * 0.9, active: false
          });
        }
      } else if (mapId === 2) {
        // Ch.II Đầm Lầy Độc: Poison mud pools + exploding spore mushrooms
        for (let i = 0; i < 2; i++) {
          safePushHazard({
            kind: 'mud', roomId: rm.id,
            x: rm.cx + (i === 0 ? -120 : 120), y: rm.cy + (i === 0 ? -70 : 70),
            r: 78, slow: 0.38
          });
        }
        for (let i = 0; i < 4; i++) {
          safePushHazard({
            kind: 'spore_bomb', roomId: rm.id,
            x: rm.cx + rInt(-170, 170), y: rm.cy + rInt(-170, 170),
            r: 24, blastR: 92, armed: false, fuse: 0.85, cd: 0
          });
        }
      } else if (mapId === 3) {
        // Ch.III Sa Mạc Pharaoh: Periodic sandstorm wind gust pushing across room
        const dir = rng() < 0.5 ? 1 : -1;
        safePushHazard({
          kind: 'sandwind', roomId: rm.id,
          x: rm.x, y: rm.y, w: rm.w, h: rm.h,
          dx: dir, dy: 0, dir,
          force: 135, period: 4.5, timer: 0
        });
      } else if (mapId === 4) {
        // Ch.IV Đảo Ma Cà Rồng: Deep Sea-Tide Mist pools + periodic Cursed Blood-Sea Runes
        for (let i = 0; i < 2; i++) {
          safePushHazard({
            kind: 'sea_mist', roomId: rm.id,
            x: rm.cx + (i === 0 ? -125 : 125), y: rm.cy + (i === 0 ? -65 : 65),
            r: 76, slow: 0.32
          });
        }
        for (let i = 0; i < 3; i++) {
          safePushHazard({
            kind: 'blood_rune', roomId: rm.id,
            x: rm.cx + (i - 1) * 145, y: rm.cy + (i % 2 === 0 ? -80 : 80),
            r: 44, period: 3.3, timer: i * 1.05
          });
        }
      } else if (mapId === 5) {
        // Ch.V Vùng Núi Hỏa: Lava pools bisecting room leaving 2 narrow stone bridges
        const bridgeH = 92;
        const poolW = Math.round(rm.w * 0.38);
        const px = rm.cx - Math.round(poolW / 2);
        safePushHazard({
          kind: 'lava_pool', roomId: rm.id,
          x: px, y: rm.y + 18, w: poolW, h: rm.h - 36,
          bridges: [
            { x: px - 6, y: rm.y + Math.round(rm.h * 0.25) - bridgeH / 2, w: poolW + 12, h: bridgeH },
            { x: px - 6, y: rm.y + Math.round(rm.h * 0.75) - bridgeH / 2, w: poolW + 12, h: bridgeH }
          ]
        });
      } else if (mapId === 6) {
        // Ch.VI Đỉnh Tuyết Vĩnh Cửu: Slippery ice patches
        for (let i = 0; i < 2; i++) {
          safePushHazard({
            kind: 'ice_patch', roomId: rm.id,
            x: rm.cx + (i === 0 ? -155 : 25), y: rm.cy - 140,
            w: 145, h: 280, r: 95
          });
        }
      } else if (mapId === 7) {
        // Ch.VII Vực Thẳm Hư Không: Periodic Void Rift tiles shooting energy bursts
        for (let i = 0; i < 3; i++) {
          safePushHazard({
            kind: 'void_crack', roomId: rm.id,
            x: rm.cx + (i - 1) * 145, y: rm.cy + (i % 2 === 0 ? -85 : 85),
            r: 46, period: 3.4, timer: i * 1.1
          });
        }
      }
    }

    // Place Arena Stone Pillars first in Boss Chamber (symmetric corners well away from outer walls)
    const pOff = 205;
    const arenaPillars = [
      { id: 0, x: bossRoom.cx - pOff, y: bossRoom.cy - pOff, r: 34, intact: true },
      { id: 1, x: bossRoom.cx + pOff, y: bossRoom.cy - pOff, r: 34, intact: true },
      { id: 2, x: bossRoom.cx - pOff, y: bossRoom.cy + pOff, r: 34, intact: true },
      { id: 3, x: bossRoom.cx + pOff, y: bossRoom.cy + pOff, r: 34, intact: true }
    ];

    const dgBase = {
      mapId,
      floor: 1,
      totalFloors: 1,
      layout: 'STANDARD',
      seed: cleanSeed,
      cellSize: CELL,
      gridN: GRID_N,
      gridW: GRID_N,
      gridH: GRID_N,
      w: WORLD_SIZE,
      h: WORLD_SIZE,
      border: BORDER,
      grid,
      wallBlocks,
      wallRows,
      rooms,
      corridors,
      entRoom,
      vestRoom,
      bossRoom,
      sealPillars: [],
      secretWalls,
      lockdownGates,
      shortcutGate,
      shortcutLever: null,
      bossDoor,
      campfire: null,
      secretSteles: [],
      chests: [],
      hazards,
      arenaPillars,
      iceCrystals: [],
      goblinCamp: null,
      hydraDen: null,
      scorpionDen: null,
      boneGraveyard: null,
      stalkerTotem: null,
      ch1Puzzle: null,
      mazeDomainPortals: earlyDomainPortals,
      bossPos: { x: bossRoom.cx, y: bossRoom.cy }
    };

    const placedAvoid = [];
    const safePlace = (tx, ty, rad, rmObj, seedRng = rng) => {
      const res = findSafeSpawnPoint(dgBase, null, tx, ty, rad, rmObj || null, {
        clearance: 24,
        avoidPoints: placedAvoid,
        rng: seedRng
      });
      placedAvoid.push({ x: res.x, y: res.y, r: Math.max(24, rad + 12) });
      return res;
    };

    // Place Return Portal, Player Spawn & 3 Seal Pillars safely inside their rooms
    const retPos = safePlace(entRoom.cx - 120, entRoom.cy, 22, entRoom);
    const spawnPos = safePlace(entRoom.cx + 50, entRoom.cy, 20, entRoom);
    dgBase.returnPortal = retPos;
    dgBase.spawn = spawnPos;

    if (shortcutLever) {
      const lvPos = safePlace(shortcutLever.x, shortcutLever.y, 16, vestRoom);
      shortcutLever.x = lvPos.x; shortcutLever.y = lvPos.y;
      dgBase.shortcutLever = shortcutLever;
    }

    for (const rm of rooms) {
      if (rm.type === 'seal') {
        const pPos = safePlace(rm.cx, rm.cy, 22, rm);
        dgBase.sealPillars.push({
          index: rm.sealIndex, roomId: rm.id,
          x: pPos.x, y: pPos.y, broken: false, spawned: false, mobIds: []
        });
      }
    }
    dgBase.sealPillars.sort((a, b) => a.index - b.index);

    const campfireRoom = rooms.find(r => r.type === 'campfire') || entRoom;
    const cfPos = safePlace(campfireRoom.cx, campfireRoom.cy, 22, campfireRoom);
    dgBase.campfire = { roomId: campfireRoom.id, x: cfPos.x, y: cfPos.y, lit: false };

    let shadeRoomPos = null;
    const secretRooms = rooms.filter(r => r.type === 'secret');
    secretRooms.forEach((srm, idx) => {
      if (idx === 0) {
        const stPos = safePlace(srm.cx - 60, srm.cy, 22, srm);
        const chPos = safePlace(srm.cx + 70, srm.cy, 20, srm);
        dgBase.secretSteles.push({ id: `stele_${mapId}`, roomId: srm.id, x: stPos.x, y: stPos.y, claimed: false });
        dgBase.chests.push({ id: `chest_sec_${idx}`, roomId: srm.id, x: chPos.x, y: chPos.y, opened: false });
      } else {
        shadeRoomPos = safePlace(srm.cx - 60, srm.cy, 20, srm);
        const chPos = safePlace(srm.cx + 70, srm.cy, 20, srm);
        dgBase.chests.push({ id: `chest_sec_${idx}`, roomId: srm.id, x: chPos.x, y: chPos.y, opened: false });
      }
    });
    dgBase.shadeRoomPos = shadeRoomPos;

    if (mapId === 6) {
      const crystalTargets = [
        [bossRoom.cx - 150, bossRoom.cy + 120],
        [bossRoom.cx + 150, bossRoom.cy + 120],
        [bossRoom.cx, bossRoom.cy - 170]
      ];
      crystalTargets.forEach(([cx0, cy0], i) => {
        const cPos = safePlace(cx0, cy0, 22, bossRoom);
        dgBase.iceCrystals.push({ id: i, x: cPos.x, y: cPos.y, hp: 3, maxHp: 3 });
      });
    }

    // Build Ch.I Goblin Camp (Doanh Trại Goblin — War Drum, Commander Tent, Loot Pile, Breadcrumb Trail, Guards, Palisades)
    const campRoom = rooms.find(r => r.type === 'goblin_camp');
    if (mapId === 1 && campRoom) {
      const drumPos = safePlace(campRoom.cx, campRoom.cy + 12, 26, campRoom);
      const tentPos = { x: campRoom.cx, y: campRoom.y + 88 };
      const lootPilePos = { x: Math.min(campRoom.x + campRoom.w - 72, drumPos.x + 82), y: drumPos.y - 16 };
      const guardOffsets = [
        [-130, -55, 'goblin_club'],
        [130, -55, 'goblin_club'],
        [-125, 115, 'goblin_archer'],
        [125, 115, 'goblin_archer']
      ];
      const guardSpawns = guardOffsets.map(([ox0, oy0, mType]) => {
        const gp = safePlace(campRoom.cx + ox0, campRoom.cy + oy0, 18, campRoom);
        return { x: gp.x, y: gp.y, mType };
      });
      // Environmental breadcrumbs along entrance corridor(s) + camp perimeter: broken wooden crates & tattered red flag stakes
      const trailProps = [];
      for (const cc of campCorridors) {
        const rct = cc.rect;
        const steps = 3;
        for (let si = 0; si < steps; si++) {
          const frac = (si + 0.5) / steps;
          if (rct.axis === 'x') {
            const px = Math.round(rct.x + rct.w * frac);
            trailProps.push({ kind: si % 2 === 0 ? 'red_banner_stake' : 'broken_crate', x: px, y: rct.y + 22 });
            trailProps.push({ kind: si % 2 === 0 ? 'broken_crate' : 'red_banner_stake', x: px, y: rct.y + rct.h - 22 });
          } else {
            const py = Math.round(rct.y + rct.h * frac);
            trailProps.push({ kind: si % 2 === 0 ? 'red_banner_stake' : 'broken_crate', x: rct.x + 22, y: py });
            trailProps.push({ kind: si % 2 === 0 ? 'broken_crate' : 'red_banner_stake', x: rct.x + rct.w - 22, y: py });
          }
        }
        // Extra warning flag stake inside adjacent main room pointing toward Goblin Camp!
        const fr = cc.fromRoom;
        const dx = Math.sign(campRoom.cx - fr.cx);
        const dy = Math.sign(campRoom.cy - fr.cy);
        trailProps.push({
          kind: 'red_banner_stake',
          x: Math.round(fr.cx + dx * (fr.w * 0.36)),
          y: Math.round(fr.cy + dy * (fr.h * 0.36))
        });
        trailProps.push({
          kind: 'broken_crate',
          x: Math.round(fr.cx + dx * (fr.w * 0.30) + (dy !== 0 ? 34 : 0)),
          y: Math.round(fr.cy + dy * (fr.h * 0.30) + (dx !== 0 ? 34 : 0))
        });
      }
      // 4 camp corner banner stakes & crates
      trailProps.push(
        { kind: 'red_banner_stake', x: campRoom.x + 56, y: campRoom.y + 56 },
        { kind: 'red_banner_stake', x: campRoom.x + campRoom.w - 56, y: campRoom.y + 56 },
        { kind: 'broken_crate', x: campRoom.x + 62, y: campRoom.y + campRoom.h - 62 },
        { kind: 'broken_crate', x: campRoom.x + campRoom.w - 62, y: campRoom.y + campRoom.h - 62 }
      );
      dgBase.goblinCamp = {
        roomId: campRoom.id,
        room: { x: campRoom.x, y: campRoom.y, w: campRoom.w, h: campRoom.h, cx: campRoom.cx, cy: campRoom.cy },
        drumPos,
        tentPos,
        lootPilePos,
        guardSpawns,
        gates: campGates,
        trailProps
      };
    }

    // Build Ch.II Dual-Seal Mini-Boss Dens (Hang Mãng Xà West + Hố Bọ Cạp Độc East)
    const buildCh2Den = (denRoom, corList, gates, guardTypes, isHydra) => {
      if (!denRoom) return null;
      const nestPos = safePlace(denRoom.cx, denRoom.cy - 12, 28, denRoom);
      const guardOffsets = [
        [-135, -55, guardTypes[0]],
        [135, -55, guardTypes[1]],
        [-125, 118, guardTypes[2]],
        [125, 118, guardTypes[0]]
      ];
      const guardSpawns = guardOffsets.map(([ox0, oy0, mType]) => {
        const gp = safePlace(denRoom.cx + ox0, denRoom.cy + oy0, 18, denRoom);
        return { x: gp.x, y: gp.y, mType };
      });
      const trailProps = [];
      for (const cc of corList) {
        const rct = cc.rect;
        for (let si = 0; si < 3; si++) {
          const frac = (si + 0.5) / 3;
          if (rct.axis === 'x') {
            const px = Math.round(rct.x + rct.w * frac);
            trailProps.push({ kind: si % 2 === 0 ? 'mud_pool' : 'purple_vine', x: px, y: rct.y + 24 });
            trailProps.push({ kind: si % 2 === 0 ? 'purple_vine' : 'mud_pool', x: px, y: rct.y + rct.h - 24 });
          } else {
            const py = Math.round(rct.y + rct.h * frac);
            trailProps.push({ kind: si % 2 === 0 ? 'mud_pool' : 'purple_vine', x: rct.x + 24, y: py });
            trailProps.push({ kind: si % 2 === 0 ? 'purple_vine' : 'mud_pool', x: rct.x + rct.w - 24, y: py });
          }
        }
        const fr = cc.fromRoom;
        const dx = Math.sign(denRoom.cx - fr.cx), dy = Math.sign(denRoom.cy - fr.cy);
        trailProps.push({ kind: 'purple_vine', x: Math.round(fr.cx + dx * (fr.w * 0.36)), y: Math.round(fr.cy + dy * (fr.h * 0.36)) });
        trailProps.push({ kind: 'mud_pool', x: Math.round(fr.cx + dx * (fr.w * 0.28) + (dy !== 0 ? 36 : 0)), y: Math.round(fr.cy + dy * (fr.h * 0.28) + (dx !== 0 ? 36 : 0)) });
      }
      trailProps.push(
        { kind: 'purple_vine', x: denRoom.x + 56, y: denRoom.y + 56 },
        { kind: 'purple_vine', x: denRoom.x + denRoom.w - 56, y: denRoom.y + 56 },
        { kind: 'mud_pool', x: denRoom.x + 68, y: denRoom.y + denRoom.h - 68 },
        { kind: 'mud_pool', x: denRoom.x + denRoom.w - 68, y: denRoom.y + denRoom.h - 68 }
      );
      return {
        roomId: denRoom.id,
        room: { x: denRoom.x, y: denRoom.y, w: denRoom.w, h: denRoom.h, cx: denRoom.cx, cy: denRoom.cy },
        nestPos,
        spawnPos: { x: nestPos.x, y: nestPos.y - 34 },
        sealKey: isHydra ? 'hydra' : 'scorpion',
        guardSpawns,
        gates,
        trailProps
      };
    };
    if (mapId === 2) {
      dgBase.hydraDen = buildCh2Den(rooms.find(r => r.type === 'hydra_den'), hydraCorridors, hydraGates, ['slime_toxic', 'lizardman', 'swamp_crab'], true);
      dgBase.scorpionDen = buildCh2Den(rooms.find(r => r.type === 'scorpion_den'), scorpionCorridors, scorpionGates, ['swamp_crab', 'lizardman', 'slime_toxic'], false);
    }
    if (mapId === 3) {
      const graveRoom = rooms.find(r => r.type === 'bone_graveyard');
      if (graveRoom) {
        const nestPos = safePlace(graveRoom.cx, graveRoom.cy - 12, 28, graveRoom);
        dgBase.boneGraveyard = {
          roomId: graveRoom.id,
          room: { x: graveRoom.x, y: graveRoom.y, w: graveRoom.w, h: graveRoom.h, cx: graveRoom.cx, cy: graveRoom.cy },
          nestPos,
          spawnPos: { x: nestPos.x, y: nestPos.y - 36 },
          gates: boneGraveGates,
          corridors: boneGraveCorridors
        };
      }
    }

    const dirFromDoorX = Math.sign(bossRoom.cx - bossDoor.cx);
    const dirFromDoorY = Math.sign(bossRoom.cy - bossDoor.cy);
    dgBase.nextPortalPos = safePlace(
      Math.round(bossRoom.cx + dirFromDoorX * 290),
      Math.round(bossRoom.cy + dirFromDoorY * 290),
      26, bossRoom
    );

    // Use pre-reserved EVENT monolithRoom + non-DOMAIN_PORTAL rooms for Shrine & Knight Rescue
    const freeNonPortalRooms = rooms.filter(r => !r.roomTag && !r.isAlcove && (r.type === 'combat' || r.type === 'hazard'));
    const shrineRoom = freeNonPortalRooms[0] || campfireRoom;
    const knightRoom = freeNonPortalRooms[1] || freeNonPortalRooms[0] || rooms.find(r => r.type === 'seal') || vestRoom;

    dgBase.monolithPos = safePlace(monolithRoom.cx, monolithRoom.cy, 24, monolithRoom);
    dgBase.shrinePos = safePlace(shrineRoom.cx, shrineRoom.cy, 22, shrineRoom);
    dgBase.knightPos = safePlace(knightRoom.cx, knightRoom.cy, 22, knightRoom);
    const puzzleRoom = rooms.find(r => r.type === 'puzzle_ch1');
    if (mapId === 1 && puzzleRoom) {
      const tabletPos = safePlace(puzzleRoom.cx, puzzleRoom.cy + 145, 18, puzzleRoom);
      const chestPos = safePlace(puzzleRoom.cx, puzzleRoom.cy - 10, 22, puzzleRoom);
      const moonPos = safePlace(puzzleRoom.cx - 145, puzzleRoom.cy - 55, 22, puzzleRoom);
      const sunPos = safePlace(puzzleRoom.cx, puzzleRoom.cy - 155, 22, puzzleRoom);
      const eclipsePos = safePlace(puzzleRoom.cx + 145, puzzleRoom.cy - 55, 22, puzzleRoom);
      dgBase.ch1Puzzle = {
        roomId: puzzleRoom.id,
        room: { x: puzzleRoom.x, y: puzzleRoom.y, w: puzzleRoom.w, h: puzzleRoom.h, cx: puzzleRoom.cx, cy: puzzleRoom.cy },
        tabletPos,
        chestPos,
        pillars: [
          { id: 'moon', label: 'Trụ Mặt Trăng', symbol: '🌙', color: '#93c5fd', x: moonPos.x, y: moonPos.y },
          { id: 'sun', label: 'Trụ Mặt Trời', symbol: '☀️', color: '#fbbf24', x: sunPos.x, y: sunPos.y },
          { id: 'eclipse', label: 'Trụ Nhật Thực', symbol: '🌒', color: '#a855f7', x: eclipsePos.x, y: eclipsePos.y }
        ]
      };
    }
    if (mapId === 2) {
      // Chapter II (Đầm Lầy Độc): Ragged marsh trails + Swamp Grove Set-Piece Clusters + seeded swamp groundDecals!
      dgBase.meadowPaths = buildSwampRoomPaths(dgBase);
      const swProps = [];
      const swExtraDecals = [];
      for (const rm of rooms) {
        if (rm.type === 'boss' || rm.type === 'hazard' || rm.type === 'domain_alcove' || rm.roomTag === 'DOMAIN_PORTAL') continue;
        // Place 1-2 composed Swamp Grove Clusters in safe room corners away from corridors & Domain Portals
        const cornerOffs = [
          { x: rm.x + 115, y: rm.y + 115 },
          { x: rm.x + rm.w - 115, y: rm.y + rm.h - 115 },
          { x: rm.x + rm.w - 115, y: rm.y + 115 },
          { x: rm.x + 115, y: rm.y + rm.h - 115 }
        ];
        let clustersPlaced = 0;
        const maxClusters = (rm.type === 'hydra_den' || rm.type === 'scorpion_den') ? 2 : 1;
        for (let ci = 0; ci < cornerOffs.length && clustersPlaced < maxClusters; ci++) {
          const idx = (ci + rm.id) % cornerOffs.length;
          const pt = cornerOffs[idx];
          if (isNearDomainPortal(earlyDomainPortals, pt.x, pt.y, 170)) continue;
          if (Math.hypot(pt.x - rm.cx, pt.y - rm.cy) < 135) continue;
          if (!isFloorCellSafe(grid, GRID_N, GRID_N, pt.x, pt.y)) continue;
          addMiniForestCluster(grid, GRID_N, GRID_N, swProps, swExtraDecals, pt.x, pt.y, rng, 'tree', true);
          clustersPlaced++;
        }
      }
      // Accent Hydra & Scorpion Den perimeters with rotting planks & shallow puddles
      for (const den of [dgBase.hydraDen, dgBase.scorpionDen]) {
        if (!den || !den.nestPos) continue;
        swExtraDecals.push(
          { x: den.nestPos.x - 85, y: den.nestPos.y + 52, k: 'ch2_plank', flip: false },
          { x: den.nestPos.x + 85, y: den.nestPos.y + 52, k: 'ch2_puddle_a', flip: false },
          { x: den.nestPos.x - 95, y: den.nestPos.y - 45, k: 'ch2_reeds', flip: true }
        );
      }
      dgBase.floorProps = swProps;
      dgBase.groundDecals = buildGroundDecals(grid, GRID_N, GRID_N, 'ch2_swamp', cleanSeed, swExtraDecals, [
        { x: dgBase.spawn.x, y: dgBase.spawn.y, r: 75 },
        { x: dgBase.bossPos.x, y: dgBase.bossPos.y, r: 120 },
        ...earlyDomainPortals.map(dp => ({ x: dp.x, y: dp.y, r: 95 }))
      ]);
    }
    return dgBase;
  }

  /** Fast check if grid cell (gx, gy) is solid static maze wall (supports rectangular gridW x gridH) */
  function isSolidCell(dungeon, gx, gy) {
    const gw = dungeon.gridW || dungeon.gridN;
    const gh = dungeon.gridH || dungeon.gridN;
    if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return true;
    return dungeon.grid[gy * gw + gx] === TILE_WALL;
  }

  /** Push circle (x, y, r) out of an AABB (rx, ry, rw, rh) */
  function pushCircleAABB(pos, r, rx, ry, rw, rh) {
    const cx = Math.max(rx, Math.min(pos.x, rx + rw));
    const cy = Math.max(ry, Math.min(pos.y, ry + rh));
    const dx = pos.x - cx, dy = pos.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return false;
    if (d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = r - d;
      pos.x += (dx / d) * push;
      pos.y += (dy / d) * push;
    } else {
      const dl = pos.x - rx, dr = rx + rw - pos.x, dt = pos.y - ry, db = ry + rh - pos.y;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) pos.x = rx - r;
      else if (m === dr) pos.x = rx + rw + r;
      else if (m === dt) pos.y = ry - r;
      else pos.y = ry + rh + r;
    }
    return true;
  }

  /** Collect currently blocking dynamic AABB barriers (closed gates, unbroken secret walls, boss door) */
  function getDynamicBarriers(dungeon, state) {
    const out = [];
    if (!dungeon) return out;
    if (dungeon.shortcutGate && !(state && state.shortcutOpened)) out.push(dungeon.shortcutGate);
    if (dungeon.bossDoor) {
      const brokenCount = state && state.brokenSeals ? state.brokenSeals.filter(Boolean).length : 0;
      const lockedBySeals = brokenCount < 3;
      const lockedByFight = state && (state.bossRitualState === 'cutscene' || state.bossRitualState === 'active');
      if (lockedBySeals || lockedByFight) out.push(dungeon.bossDoor);
    }
    if (dungeon.secretWalls) {
      for (const sw of dungeon.secretWalls) {
        const isOpen = sw.opened || (state && state.openedSecretWalls && state.openedSecretWalls[sw.id]);
        if (!isOpen) out.push(sw);
      }
    }
    if (state && state.lockedRooms && dungeon.lockdownGates) {
      for (const g of dungeon.lockdownGates) {
        if (state.lockedRooms[g.roomId]) out.push(g);
      }
    }
    if (dungeon.goblinCamp && state && state.goblinCampState === 'active' && dungeon.goblinCamp.gates) {
      for (const g of dungeon.goblinCamp.gates) out.push(g);
    }
    if (dungeon.hydraDen && state && state.hydraDenState === 'active' && dungeon.hydraDen.gates) {
      for (const g of dungeon.hydraDen.gates) out.push(g);
    }
    if (dungeon.scorpionDen && state && state.scorpionDenState === 'active' && dungeon.scorpionDen.gates) {
      for (const g of dungeon.scorpionDen.gates) out.push(g);
    }
    if (dungeon.boneGraveyard && state && state.boneGraveyardState === 'active' && dungeon.boneGraveyard.gates) {
      for (const g of dungeon.boneGraveyard.gates) out.push(g);
    }
    return out;
  }

  /**
   * Checks whether (x, y) lies strictly inside walkable floor (rooms/corridors) with full clearance
   * (radius + clearance px from every static wall AABB, dynamic barrier, solid object & lava pools).
   */
  function isPointWalkable(dungeon, state, x, y, radius = 16, clearance = 24, roomRestriction = null, skipObjects = false) {
    if (!dungeon) return true;
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return false;
    const minDist = radius + clearance;
    const pad = dungeon.border + minDist;
    if (x < pad || x > dungeon.w - pad || y < pad || y > dungeon.h - pad) return false;

    if (roomRestriction) {
      const rm = roomRestriction;
      if (x < rm.x + minDist || x > rm.x + rm.w - minDist || y < rm.y + minDist || y > rm.y + rm.h - minDist) {
        return false;
      }
    }

    const cs = dungeon.cellSize;
    const centerGX = Math.floor(x / cs), centerGY = Math.floor(y / cs);
    if (isSolidCell(dungeon, centerGX, centerGY)) return false;

    const gw = dungeon.gridW || dungeon.gridN;
    const gh = dungeon.gridH || dungeon.gridN;
    const minGX = Math.max(0, Math.floor((x - minDist) / cs));
    const maxGX = Math.min(gw - 1, Math.floor((x + minDist) / cs));
    const minGY = Math.max(0, Math.floor((y - minDist) / cs));
    const maxGY = Math.min(gh - 1, Math.floor((y + minDist) / cs));
    const minDistSq = minDist * minDist;

    for (let gy = minGY; gy <= maxGY; gy++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        if (!isSolidCell(dungeon, gx, gy)) continue;
        const rx = gx * cs, ry = gy * cs;
        const cx = Math.max(rx, Math.min(x, rx + cs));
        const cy = Math.max(ry, Math.min(y, ry + cs));
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy < minDistSq) return false;
      }
    }

    for (const b of getDynamicBarriers(dungeon, state)) {
      const cx = Math.max(b.x, Math.min(x, b.x + b.w));
      const cy = Math.max(b.y, Math.min(y, b.y + b.h));
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < minDistSq) return false;
    }

    if (!skipObjects) {
      if (dungeon.arenaPillars) {
        const pState = state && state.arenaPillars ? state.arenaPillars : null;
        for (let i = 0; i < dungeon.arenaPillars.length; i++) {
          const pl = dungeon.arenaPillars[i];
          const intact = pState ? pState[i] !== false : pl.intact;
          if (intact && Math.hypot(x - pl.x, y - pl.y) < radius + pl.r + 12) return false;
        }
      }
      if (dungeon.iceCrystals) {
        for (let i = 0; i < dungeon.iceCrystals.length; i++) {
          const ic = dungeon.iceCrystals[i];
          const hp = state && state.iceCrystalsHp ? state.iceCrystalsHp[i] : ic.hp;
          if (hp > 0 && Math.hypot(x - ic.x, y - ic.y) < radius + 28) return false;
        }
      }
      if (dungeon.sealPillars) {
        for (const sp of dungeon.sealPillars) {
          if (Math.hypot(x - sp.x, y - sp.y) < radius + 24) return false;
        }
      }
      if (dungeon.campfire && Math.hypot(x - dungeon.campfire.x, y - dungeon.campfire.y) < radius + 22) return false;
      if (dungeon.secretSteles) {
        for (const stObj of dungeon.secretSteles) {
          if (Math.hypot(x - stObj.x, y - stObj.y) < radius + 24) return false;
        }
      }
      if (dungeon.chests) {
        for (const ch of dungeon.chests) {
          if (Math.hypot(x - ch.x, y - ch.y) < radius + 22) return false;
        }
      }
      if (dungeon.hazards) {
        for (const hz of dungeon.hazards) {
          if (hz.kind === 'lava_pool') {
            const inPool = x >= hz.x - radius && x <= hz.x + hz.w + radius && y >= hz.y - radius && y <= hz.y + hz.h + radius;
            const onBridge = hz.bridges && hz.bridges.some(br => x >= br.x && x <= br.x + br.w && y >= br.y && y <= br.y + br.h);
            if (inPool && !onBridge) return false;
          }
        }
      }
    }
    return true;
  }

  /** Fast check if runtime entity has been clipped inside a solid wall or active barrier */
  function isPointStuckInWall(dungeon, state, x, y, radius = 14) {
    if (!dungeon) return false;
    if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return true;
    const cs = dungeon.cellSize;
    if (isSolidCell(dungeon, Math.floor(x / cs), Math.floor(y / cs))) return true;
    const gw = dungeon.gridW || dungeon.gridN;
    const gh = dungeon.gridH || dungeon.gridN;
    const minGX = Math.max(0, Math.floor((x - radius) / cs));
    const maxGX = Math.min(gw - 1, Math.floor((x + radius) / cs));
    const minGY = Math.max(0, Math.floor((y - radius) / cs));
    const maxGY = Math.min(gh - 1, Math.floor((y + radius) / cs));
    const r2 = radius * radius;
    for (let gy = minGY; gy <= maxGY; gy++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        if (!isSolidCell(dungeon, gx, gy)) continue;
        const rx = gx * cs, ry = gy * cs;
        const cx = Math.max(rx, Math.min(x, rx + cs));
        const cy = Math.max(ry, Math.min(y, ry + cs));
        if ((x - cx) ** 2 + (y - cy) ** 2 < r2) return true;
      }
    }
    for (const b of getDynamicBarriers(dungeon, state)) {
      const cx = Math.max(b.x, Math.min(x, b.x + b.w));
      const cy = Math.max(b.y, Math.min(y, b.y + b.h));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r2) return true;
    }
    return false;
  }

  /**
   * Unified safe-spawn finder used for Players, Teammates, Mobs, Elites, Bosses,
   * Seal Pillars, Chests, NPCs, Shade, Traps, Drops, Campfire & Portals.
   * Never returns a coordinate overlapping walls or closer than (radius + 24px) where room permits.
   */
  function findSafeSpawnPoint(dungeon, targetX, targetY, radius = 16, roomRestriction = null, opts = null) {
    // Allow both signatures:
    // findSafeSpawnPoint(dungeon, targetX, targetY, radius, roomRestriction, opts)
    // AND legacy/internal findSafeSpawnPoint(dungeon, state, targetX, targetY, radius, roomRestriction, opts)
    let state = null;
    if (arguments.length >= 4 && (targetX === null || typeof targetX === 'object')) {
      // Called as (dungeon, state, targetX, targetY, ...)
      state = targetX;
      targetX = arguments[2];
      targetY = arguments[3];
      radius = arguments[4] !== undefined ? arguments[4] : 16;
      roomRestriction = arguments[5] !== undefined ? arguments[5] : null;
      opts = arguments[6] !== undefined ? arguments[6] : null;
    }
    const defX = (dungeon && dungeon.w) ? Math.round(dungeon.w / 2) : 2240;
    const defY = (dungeon && dungeon.h) ? Math.round(dungeon.h / 2) : 2240;
    if (typeof targetX !== 'number' || !isFinite(targetX)) targetX = defX;
    if (typeof targetY !== 'number' || !isFinite(targetY)) targetY = defY;
    if (!dungeon) return { x: targetX, y: targetY };

    const strictClr = (opts && opts.clearance !== undefined) ? opts.clearance : 24;
    const skipObjs = !!(opts && opts.skipObjects);
    const avoid = opts && Array.isArray(opts.avoidPoints) ? opts.avoidPoints : null;
    const rngFn = (opts && opts.rng) ? opts.rng : Math.random;

    const isAcceptable = (x, y, clr) => {
      if (!isPointWalkable(dungeon, state, x, y, radius, clr, roomRestriction, skipObjs)) return false;
      if (avoid) {
        for (const ap of avoid) {
          if (Math.hypot(x - ap.x, y - ap.y) < radius + (ap.r || 26)) return false;
        }
      }
      return true;
    };

    for (const clr of [strictClr, Math.min(strictClr, 14)]) {
      if (isAcceptable(targetX, targetY, clr)) return { x: Math.round(targetX), y: Math.round(targetY) };

      // 1. Expanding spiral around targetX, targetY
      for (let radStep = 32; radStep <= 320; radStep += 36) {
        for (let ai = 0; ai < 12; ai++) {
          const ang = (Math.PI * 2 / 12) * ai;
          const cx = targetX + Math.cos(ang) * radStep;
          const cy = targetY + Math.sin(ang) * radStep;
          if (isAcceptable(cx, cy, clr)) return { x: Math.round(cx), y: Math.round(cy) };
        }
      }

      // 2. Up to 30 random candidate probes inside roomRestriction (or nearest non-secret room)
      let probeRm = roomRestriction || findRoomAt(dungeon, targetX, targetY);
      if (!probeRm && dungeon.rooms && dungeon.rooms.length > 0) {
        let bestD = Infinity;
        for (const rm of dungeon.rooms) {
          if (rm.secret) continue;
          const d = Math.hypot(rm.cx - targetX, rm.cy - targetY);
          if (d < bestD) { bestD = d; probeRm = rm; }
        }
      }
      if (probeRm) {
        const margin = radius + clr + 6;
        const bw = Math.max(20, probeRm.w - margin * 2);
        const bh = Math.max(20, probeRm.h - margin * 2);
        for (let t = 0; t < 30; t++) {
          const rx = probeRm.x + margin + rngFn() * bw;
          const ry = probeRm.y + margin + rngFn() * bh;
          if (isAcceptable(rx, ry, clr)) return { x: Math.round(rx), y: Math.round(ry) };
        }
        // Fallback center of probeRm
        if (isPointWalkable(dungeon, state, probeRm.cx, probeRm.cy, radius, clr, roomRestriction, true)) {
          return { x: probeRm.cx, y: probeRm.cy };
        }
      }
    }

    // Ultimate fallback: nearest walkable room center resolved cleanly away from walls
    const fallbackRm = roomRestriction || (dungeon.rooms && dungeon.rooms.find(r => !r.secret)) || { cx: dungeon.w / 2, cy: dungeon.h / 2 };
    return resolveCircleCollision(dungeon, state, fallbackRm.cx, fallbackRm.cy, radius + 8);
  }

  /** Verification helper confirming 100% static spawns in dungeon clear isPointWalkable */
  function verifyDungeonSpawns(dungeon, state = null) {
    if (!dungeon) return { ok: true, failures: [] };
    const checks = [];
    const testPt = (label, pt, rad, rm = null, skipObjects = false) => {
      if (!pt) return;
      const ok = isPointWalkable(dungeon, state, pt.x, pt.y, rad, 24, rm, skipObjects);
      if (!ok) checks.push({ label, x: pt.x, y: pt.y, rm: rm ? rm.id : null });
    };
    testPt('spawn', dungeon.spawn, 18, dungeon.entRoom, true);
    testPt('returnPortal', dungeon.returnPortal, 20, dungeon.entRoom, true);
    testPt('bossPos', dungeon.bossPos, 24, dungeon.bossRoom, true);
    testPt('nextPortalPos', dungeon.nextPortalPos, 24, dungeon.bossRoom, true);
    testPt('campfire', dungeon.campfire, 20, null, true);
    testPt('shortcutLever', dungeon.shortcutLever, 14, dungeon.vestRoom, true);
    testPt('monolithPos', dungeon.monolithPos, 22, null, true);
    testPt('shrinePos', dungeon.shrinePos, 20, null, true);
    testPt('knightPos', dungeon.knightPos, 20, null, true);
    if (dungeon.shadeRoomPos) testPt('shadeRoomPos', dungeon.shadeRoomPos, 18, null, true);
    if (dungeon.ch1Puzzle) {
      const pRm = dungeon.rooms[dungeon.ch1Puzzle.roomId] || null;
      testPt('ch1Puzzle_tablet', dungeon.ch1Puzzle.tabletPos, 18, pRm, true);
      testPt('ch1Puzzle_chest', dungeon.ch1Puzzle.chestPos, 22, pRm, true);
      for (const pl of (dungeon.ch1Puzzle.pillars || [])) testPt(`ch1Puzzle_${pl.id}`, pl, 22, pRm, true);
    }
    for (const sp of (dungeon.sealPillars || [])) testPt(`seal_${sp.index}`, sp, 20, dungeon.rooms[sp.roomId], true);
    for (const st of (dungeon.secretSteles || [])) testPt(`stele_${st.id}`, st, 20, dungeon.rooms[st.roomId], true);
    for (const ch of (dungeon.chests || [])) testPt(`chest_${ch.id}`, ch, 18, dungeon.rooms[ch.roomId], true);
    for (const dp of (dungeon.mazeDomainPortals || [])) testPt(`domain_${dp.domainId}`, dp, 22, dungeon.rooms[dp.roomId], true);
    return { ok: checks.length === 0, failures: checks };
  }

  /**
   * Smooth Circle-vs-AABB sliding collision against maze walls, dynamic doors & arena pillars.
   * Performs two passes to resolve corners cleanly without sticking!
   */
  function resolveCircleCollision(dungeon, state, nx, ny, r, skipPillars = false) {
    if (!dungeon) return { x: nx, y: ny };
    const pos = { x: nx, y: ny };
    const cs = dungeon.cellSize;
    const barriers = getDynamicBarriers(dungeon, state);

    const gw = dungeon.gridW || dungeon.gridN;
    const gh = dungeon.gridH || dungeon.gridN;
    for (let pass = 0; pass < 2; pass++) {
      const minGX = Math.max(0, Math.floor((pos.x - r - 4) / cs));
      const maxGX = Math.min(gw - 1, Math.floor((pos.x + r + 4) / cs));
      const minGY = Math.max(0, Math.floor((pos.y - r - 4) / cs));
      const maxGY = Math.min(gh - 1, Math.floor((pos.y + r + 4) / cs));
      for (let gy = minGY; gy <= maxGY; gy++) {
        for (let gx = minGX; gx <= maxGX; gx++) {
          if (isSolidCell(dungeon, gx, gy)) {
            pushCircleAABB(pos, r, gx * cs, gy * cs, cs, cs);
          }
        }
      }
      for (const b of barriers) {
        pushCircleAABB(pos, r, b.x, b.y, b.w, b.h);
      }
      if (!skipPillars && dungeon.arenaPillars) {
        const pillarsState = state && state.arenaPillars ? state.arenaPillars : null;
        for (let i = 0; i < dungeon.arenaPillars.length; i++) {
          const pl = dungeon.arenaPillars[i];
          const intact = pillarsState ? pillarsState[i] !== false : pl.intact;
          if (!intact) continue;
          const dx = pos.x - pl.x, dy = pos.y - pl.y;
          const minD = r + pl.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD) {
            const d = Math.sqrt(d2) || 0.001;
            pos.x = pl.x + (dx / d) * minD;
            pos.y = pl.y + (dy / d) * minD;
          }
        }
      }
    }
    const pad = dungeon.border + r;
    pos.x = Math.max(pad, Math.min(dungeon.w - pad, pos.x));
    pos.y = Math.max(pad, Math.min(dungeon.h - pad, pos.y));
    return pos;
  }

  /** Sub-stepped move so fast dashes/blinks NEVER tunnel through maze walls! */
  function moveWithSliding(dungeon, state, curX, curY, targetX, targetY, r) {
    if (!dungeon) return { x: targetX, y: targetY };
    const dx = targetX - curX, dy = targetY - curY;
    const distTotal = Math.hypot(dx, dy);
    const stepMax = Math.max(10, r * 0.7);
    const steps = Math.max(1, Math.ceil(distTotal / stepMax));
    let x = curX, y = curY;
    for (let i = 1; i <= steps; i++) {
      const res = resolveCircleCollision(dungeon, state, x + dx / steps, y + dy / steps, r);
      x = res.x; y = res.y;
    }
    return { x, y };
  }

  /** Check if a projectile point hits a solid wall, closed door, or secret wall */
  function checkProjectileCollision(dungeon, state, x, y, r) {
    if (!dungeon) return null;
    const cs = dungeon.cellSize;
    const minGX = Math.floor((x - r) / cs), maxGX = Math.floor((x + r) / cs);
    const minGY = Math.floor((y - r) / cs), maxGY = Math.floor((y + r) / cs);
    for (let gy = minGY; gy <= maxGY; gy++) {
      for (let gx = minGX; gx <= maxGX; gx++) {
        if (isSolidCell(dungeon, gx, gy)) {
          const cx = Math.max(gx * cs, Math.min(x, (gx + 1) * cs));
          const cy = Math.max(gy * cs, Math.min(y, (gy + 1) * cs));
          if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return { kind: 'wall' };
        }
      }
    }
    for (const sw of dungeon.secretWalls) {
      const isOpen = sw.opened || (state && state.openedSecretWalls && state.openedSecretWalls[sw.id]);
      if (isOpen) continue;
      const cx = Math.max(sw.x, Math.min(x, sw.x + sw.w));
      const cy = Math.max(sw.y, Math.min(y, sw.y + sw.h));
      if ((x - cx) ** 2 + (y - cy) ** 2 < (r + 4) ** 2) return { kind: 'secret_wall', wall: sw };
    }
    for (const b of getDynamicBarriers(dungeon, state)) {
      if (b.roomId && b.id && String(b.id).startsWith('sw_')) continue;
      const cx = Math.max(b.x, Math.min(x, b.x + b.w));
      const cy = Math.max(b.y, Math.min(y, b.y + b.h));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return { kind: 'gate' };
    }
    if (dungeon.arenaPillars) {
      const pillarsState = state && state.arenaPillars ? state.arenaPillars : null;
      for (let i = 0; i < dungeon.arenaPillars.length; i++) {
        const pl = dungeon.arenaPillars[i];
        const intact = pillarsState ? pillarsState[i] !== false : pl.intact;
        if (intact && Math.hypot(x - pl.x, y - pl.y) < r + pl.r) return { kind: 'pillar', index: i };
      }
    }
    return null;
  }

  function findRoomAt(dungeon, x, y) {
    if (!dungeon) return null;
    for (const rm of dungeon.rooms) {
      if (x >= rm.x && x <= rm.x + rm.w && y >= rm.y && y <= rm.y + rm.h) return rm;
    }
    return null;
  }

  /** Line-of-sight shadow check: returns index of intact Boss Arena Pillar shielding (px,py) from Boss (bx,by), or -1 */
  function findShieldingPillar(dungeon, state, bx, by, px, py) {
    if (!dungeon || !dungeon.arenaPillars) return -1;
    const dx = px - bx, dy = py - by;
    const len2 = dx * dx + dy * dy;
    if (len2 < 100) return -1;
    const pillarsState = state && state.arenaPillars ? state.arenaPillars : null;
    for (let i = 0; i < dungeon.arenaPillars.length; i++) {
      const pl = dungeon.arenaPillars[i];
      const intact = pillarsState ? pillarsState[i] !== false : pl.intact;
      if (!intact) continue;
      const t = ((pl.x - bx) * dx + (pl.y - by) * dy) / len2;
      if (t <= 0.05 || t >= 0.98) continue;
      const projX = bx + t * dx, projY = by + t * dy;
      const perpDist = Math.hypot(pl.x - projX, pl.y - projY);
      if (perpDist <= pl.r + 16) return i;
    }
    return -1;
  }

  function isPointInsideRect(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  return {
    CELL,
    GRID_N,
    WORLD_SIZE,
    BORDER,
    TILE_WALL,
    TILE_FLOOR,
    ROOM_TYPE_META,
    DOMAIN_PORTAL_SAFE_RADIUS,
    isNearDomainPortal,
    isRectNearDomainPortal,
    mulberry32,
    generate,
    isSolidCell,
    isPointWalkable,
    isPointStuckInWall,
    findSafeSpawnPoint,
    verifyDungeonSpawns,
    resolveCircleCollision,
    moveWithSliding,
    checkProjectileCollision,
    findRoomAt,
    findShieldingPillar,
    isPointInsideRect,
    getDynamicBarriers
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = DungeonGen;
}
