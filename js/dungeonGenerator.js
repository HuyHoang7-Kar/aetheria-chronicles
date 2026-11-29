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
    entrance:  { icon: '🏛️', label: 'Phòng Xuất Phát',     color: '#38bdf8' },
    seal:      { icon: '🔮', label: 'Phòng Phong Ấn',      color: '#facc15' },
    lockdown:  { icon: '⚔️', label: 'Phòng Phục Kích',     color: '#fb7185' },
    hazard:    { icon: '⚠️', label: 'Phòng Cạm Bẫy',       color: '#fb923c' },
    campfire:  { icon: '🔥', label: 'Phòng Lửa Trại',      color: '#4ade80' },
    secret:    { icon: '💎', label: 'Phòng Bí Mật',        color: '#e879f9' },
    vestibule: { icon: '🚪', label: 'Tiền Sảnh Điện Boss', color: '#f43f5e' },
    boss:      { icon: '☠️', label: 'Điện Boss Chương',    color: '#ef4444' },
    combat:    { icon: '💀', label: 'Hành Lang Quái Vật',  color: '#94a3b8' }
  };

  function mulberry32(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generate(mapId, seed) {
    const cleanSeed = ((seed >>> 0) ^ Math.imul(mapId, 2654435761)) >>> 0 || 1;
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

      // If either side is a Lockdown room, register entrance gate at that room's mouth!
      for (const lrm of [rmA, rmB]) {
        if (lrm.type !== 'lockdown') continue;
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
        const gObj = { roomId: lrm.id, x: gx, y: gy, w: gw, h: gh, axis: rect.axis };
        lockdownGates.push(gObj);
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

    // Greedy merge solid wall cells into larger AABB blocks for crisp rendering!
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

    // Build Biome Hazards inside Hazard Rooms
    const hazards = [];
    for (const rm of rooms) {
      if (rm.type !== 'hazard') continue;
      if (mapId === 1) {
        // Ch.I: Bramble slow patches + timed spike traps
        for (let i = 0; i < 3; i++) {
          hazards.push({
            kind: 'bramble', roomId: rm.id,
            x: rm.cx + rInt(-150, 150), y: rm.cy + rInt(-150, 150),
            r: 58, slow: 0.35
          });
        }
        for (let i = 0; i < 3; i++) {
          hazards.push({
            kind: 'spikes', roomId: rm.id,
            x: rm.cx + (i - 1) * 145, y: rm.cy + (i % 2 === 0 ? -70 : 70),
            r: 42, period: 3.2, phaseOffset: i * 0.9
          });
        }
      } else if (mapId === 2) {
        // Ch.II: Poison mud pools + exploding spore mushrooms
        for (let i = 0; i < 2; i++) {
          hazards.push({
            kind: 'mud', roomId: rm.id,
            x: rm.cx + (i === 0 ? -120 : 120), y: rm.cy + (i === 0 ? -70 : 70),
            r: 78, slow: 0.38
          });
        }
        for (let i = 0; i < 4; i++) {
          hazards.push({
            kind: 'spore_bomb', roomId: rm.id,
            x: rm.cx + rInt(-170, 170), y: rm.cy + rInt(-170, 170),
            r: 24, blastR: 92, armed: false, timer: 0, cooldown: 0
          });
        }
      } else if (mapId === 3) {
        // Ch.III: Periodic sandstorm wind gust pushing across room
        const angle = rng() * Math.PI * 2;
        hazards.push({
          kind: 'sandwind', roomId: rm.id,
          x: rm.x, y: rm.y, w: rm.w, h: rm.h,
          dx: Math.cos(angle), dy: Math.sin(angle),
          force: 135, period: 5.0
        });
      } else if (mapId === 4) {
        // Ch.IV: Lava pools bisecting room leaving 2 narrow stone bridges
        const bridgeH = 92;
        const poolW = Math.round(rm.w * 0.38);
        const px = rm.cx - Math.round(poolW / 2);
        hazards.push({
          kind: 'lava_pool', roomId: rm.id,
          x: px, y: rm.y + 18, w: poolW, h: rm.h - 36,
          bridges: [
            { x: px - 6, y: rm.y + Math.round(rm.h * 0.25) - bridgeH / 2, w: poolW + 12, h: bridgeH },
            { x: px - 6, y: rm.y + Math.round(rm.h * 0.75) - bridgeH / 2, w: poolW + 12, h: bridgeH }
          ]
        });
      } else if (mapId === 5) {
        // Ch.V: Slippery ice patches
        for (let i = 0; i < 2; i++) {
          hazards.push({
            kind: 'ice_patch', roomId: rm.id,
            x: rm.cx + (i === 0 ? -155 : 25), y: rm.cy - 140,
            w: 145, h: 280
          });
        }
      } else if (mapId === 6) {
        // Ch.VI: Periodic Void Rift tiles shooting energy bolts
        for (let i = 0; i < 3; i++) {
          hazards.push({
            kind: 'void_crack', roomId: rm.id,
            x: rm.cx + (i - 1) * 145, y: rm.cy + (i % 2 === 0 ? -85 : 85),
            r: 46, period: 3.4, phaseOffset: i * 1.1
          });
        }
      }
    }

    // Place Special Objects in Rooms
    const sealPillars = [];
    for (const rm of rooms) {
      if (rm.type === 'seal') {
        sealPillars.push({
          index: rm.sealIndex, roomId: rm.id,
          x: rm.cx, y: rm.cy, broken: false, spawned: false, mobIds: []
        });
      }
    }
    sealPillars.sort((a, b) => a.index - b.index);

    const campfireRoom = rooms.find(r => r.type === 'campfire') || entRoom;
    const campfire = { roomId: campfireRoom.id, x: campfireRoom.cx, y: campfireRoom.cy, lit: false };

    // Secret Room Treasures: First Secret Room gets Ancient Stele (+1 SP) + Epic Chest; second gets Shade / Chest
    const secretSteles = [];
    const chests = [];
    let shadeRoomPos = null;
    const secretRooms = rooms.filter(r => r.type === 'secret');
    secretRooms.forEach((srm, idx) => {
      if (idx === 0) {
        secretSteles.push({ id: `stele_${mapId}`, roomId: srm.id, x: srm.cx - 60, y: srm.cy, claimed: false });
        chests.push({ id: `chest_sec_${idx}`, roomId: srm.id, x: srm.cx + 70, y: srm.cy, rarity: 3, opened: false });
      } else {
        shadeRoomPos = { x: srm.cx - 60, y: srm.cy };
        chests.push({ id: `chest_sec_${idx}`, roomId: srm.id, x: srm.cx + 70, y: srm.cy, rarity: 4, opened: false });
      }
    });

    // Place 4 Symmetrical Stone Pillars in Boss Chamber + Ritual Object + Ice Shards (for Ch.V)
    const pOff = 210;
    const arenaPillars = [
      { id: 0, x: bossRoom.cx - pOff, y: bossRoom.cy - pOff, r: 34, intact: true },
      { id: 1, x: bossRoom.cx + pOff, y: bossRoom.cy - pOff, r: 34, intact: true },
      { id: 2, x: bossRoom.cx - pOff, y: bossRoom.cy + pOff, r: 34, intact: true },
      { id: 3, x: bossRoom.cx + pOff, y: bossRoom.cy + pOff, r: 34, intact: true }
    ];

    const iceCrystals = mapId === 5 ? [
      { id: 0, x: bossRoom.cx - 150, y: bossRoom.cy + 120, hp: 3, maxHp: 3 },
      { id: 1, x: bossRoom.cx + 150, y: bossRoom.cy + 120, hp: 3, maxHp: 3 },
      { id: 2, x: bossRoom.cx,       y: bossRoom.cy - 170, hp: 3, maxHp: 3 }
    ] : [];

    // Place Return Portal in Entrance & Next Chapter Portal safely inside Boss Chamber (back wall opposite door)
    const dirFromDoorX = Math.sign(bossRoom.cx - bossDoor.cx);
    const dirFromDoorY = Math.sign(bossRoom.cy - bossDoor.cy);
    const returnPortal = { x: entRoom.cx - 120, y: entRoom.cy };
    const spawn = { x: entRoom.cx + 40, y: entRoom.cy };
    const nextPortalPos = {
      x: Math.round(bossRoom.cx + dirFromDoorX * 300),
      y: Math.round(bossRoom.cy + dirFromDoorY * 300)
    };

    // Place Devil Shrine & Monolith & Lost Knight cleanly in Combat/Hazard rooms so they never sit inside walls!
    const combatRooms = rooms.filter(r => r.type === 'combat' || r.type === 'hazard');
    const monolithRoom = combatRooms[0] || vestRoom;
    const shrineRoom = combatRooms[1] || campfireRoom;
    const knightRoom = combatRooms[2] || sealPillars[0] || vestRoom;

    return {
      mapId,
      seed: cleanSeed,
      cellSize: CELL,
      gridN: GRID_N,
      w: WORLD_SIZE,
      h: WORLD_SIZE,
      border: BORDER,
      grid,
      wallBlocks,
      rooms,
      corridors,
      entRoom,
      vestRoom,
      bossRoom,
      spawn,
      returnPortal,
      nextPortalPos,
      bossPos: { x: bossRoom.cx, y: bossRoom.cy },
      sealPillars,
      secretWalls,
      lockdownGates,
      shortcutGate,
      shortcutLever,
      bossDoor,
      campfire,
      secretSteles,
      chests,
      hazards,
      arenaPillars,
      iceCrystals,
      shadeRoomPos,
      monolithPos: { x: monolithRoom.cx, y: monolithRoom.cy },
      shrinePos: { x: shrineRoom.cx, y: shrineRoom.cy },
      knightPos: { x: knightRoom.cx, y: knightRoom.cy }
    };
  }

  /** Fast check if world coordinate (x, y) is inside a solid static maze cell */
  function isSolidCell(dungeon, gx, gy) {
    if (gx < 0 || gy < 0 || gx >= dungeon.gridN || gy >= dungeon.gridN) return true;
    return dungeon.grid[gy * dungeon.gridN + gx] === TILE_WALL;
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
      const lockedByFight = state && state.bossRitualState === 'cutscene' || state && state.bossRitualState === 'active';
      if (lockedBySeals || lockedByFight) out.push(dungeon.bossDoor);
    }
    for (const sw of dungeon.secretWalls) {
      const isOpen = sw.opened || (state && state.openedSecretWalls && state.openedSecretWalls[sw.id]);
      if (!isOpen) out.push(sw);
    }
    if (state && state.lockedRooms) {
      for (const g of dungeon.lockdownGates) {
        if (state.lockedRooms[g.roomId]) out.push(g);
      }
    }
    return out;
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

    for (let pass = 0; pass < 2; pass++) {
      const minGX = Math.max(0, Math.floor((pos.x - r - 4) / cs));
      const maxGX = Math.min(dungeon.gridN - 1, Math.floor((pos.x + r + 4) / cs));
      const minGY = Math.max(0, Math.floor((pos.y - r - 4) / cs));
      const maxGY = Math.min(dungeon.gridN - 1, Math.floor((pos.y + r + 4) / cs));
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
      if (t <= 0.05 || t >= 0.98) continue; // Pillar must lie between Boss and Player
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
    mulberry32,
    generate,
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
