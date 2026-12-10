/* ============================================================================
   2D CARTOON RENDERER v5 — GPU-OPTIMIZED OFFSCREEN CHUNKS, GLOW CACHE & 60 FPS VFX
   ============================================================================ */

/* ==================== PLAYABLE HERO VISUAL SCALE CONFIG ==================== */
// Visual-only scale multiplier for playable heroes on the world map (collision hitbox p.r stays untouched!).
// Adjust this single constant (e.g. 1.35 - 1.50) to scale hero sprite, ground shadow, weapon & overhead UI together.
const PLAYER_VISUAL_SCALE = 1.4;
const NPC_VISUAL_SCALE = 1.4;
const MONSTER_VISUAL_SCALE = 1.4;
const HERO_BASE_HEIGHT = 74;
const HERO_FOOT_Y = 22;

function getPlayerVisualMetrics(visualScale = PLAYER_VISUAL_SCALE) {
  const vs = Math.max(0.5, visualScale || 1);
  const drawH = Math.round(HERO_BASE_HEIGHT * vs);
  const headTopY = HERO_FOOT_Y - drawH;
  const headLift = drawH - HERO_BASE_HEIGHT;
  return { scale: vs, drawH, footY: HERO_FOOT_Y, headTopY, headLift };
}

const MapPatterns = {};
let _mapPatternCtx = null;

function applyTilePattern(mapId, img) {
  if (!_mapPatternCtx || !img || !img.complete || !img.naturalWidth) return;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, 256, 256);
  MapPatterns[mapId] = _mapPatternCtx.createPattern(c, 'repeat');
  if (typeof MapChunkCache !== 'undefined') MapChunkCache.clear();
}

/* ==================== CAMERA FRUSTUM CULLING & ZERO-GC VIEW STATE ==================== */
const _camView = { left: 0, right: 0, top: 0, bottom: 0, sx: 1, sy: 1, tx: 0, ty: 0, dpr: 1, active: false };
const _paddedViewRect = { left: 0, right: 0, top: 0, bottom: 0 };

function updateCameraView(camCenterX, camCenterY, viewW, viewH, zoom, dpr, shakeX = 0, shakeY = 0) {
  const zm = zoom || 1;
  const invZm = 1 / zm;
  const halfW = (viewW * 0.5) * invZm;
  const halfH = (viewH * 0.5) * invZm;
  const cx = Math.round(camCenterX + shakeX);
  const cy = Math.round(camCenterY + shakeY);
  _camView.left = cx - halfW;
  _camView.right = cx + halfW;
  _camView.top = cy - halfH;
  _camView.bottom = cy + halfH;
  _camView.sx = dpr * zm;
  _camView.sy = dpr * zm;
  _camView.tx = Math.round(dpr * (viewW * 0.5 - cx * zm));
  _camView.ty = Math.round(dpr * (viewH * 0.5 - cy * zm));
  _camView.dpr = dpr;
  _camView.active = true;
  _paddedViewRect.left = _camView.left - 160;
  _paddedViewRect.right = _camView.right + 160;
  _paddedViewRect.top = _camView.top - 160;
  _paddedViewRect.bottom = _camView.bottom + 160;
  return _camView;
}

function isOnScreen(x, y, margin = 160) {
  return x >= _camView.left - margin && x <= _camView.right + margin &&
         y >= _camView.top - margin && y <= _camView.bottom + margin;
}

/* ==================== RADIAL GLOW & GRADIENT OFFSCREEN CACHES (ZERO shadowBlur) ==================== */
const GlowCache = {
  _map: new Map(),
  get(col) {
    let c = this._map.get(col);
    if (c || typeof document === 'undefined') return c;
    try {
      const sz = 96;
      c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(sz, sz)
        : Object.assign(document.createElement('canvas'), { width: sz, height: sz });
      const g = c.getContext('2d');
      if (!g) return null;
      const half = sz / 2;
      const grd = g.createRadialGradient(half, half, 2, half, half, half);
      grd.addColorStop(0, col);
      grd.addColorStop(0.35, col.length === 7 ? col + '88' : col);
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, sz, sz);
      this._map.set(col, c);
      return c;
    } catch (e) { return null; }
  }
};

const GradientSpriteCache = {
  _portalCores: new Map(),
  _lootBeams: new Map(),
  _dragonTrail: null,
  _titleVignette: null,
  _bloodMoonMask: null,

  _makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    return (typeof OffscreenCanvas !== 'undefined')
      ? new OffscreenCanvas(w, h)
      : Object.assign(document.createElement('canvas'), { width: w, height: h });
  },

  getPortalCore(unlocked, col) {
    const key = unlocked ? ('u_' + col) : 'locked';
    let c = this._portalCores.get(key);
    if (c) return c;
    try {
      c = this._makeCanvas(80, 80);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(40, 40, 4, 40, 40, 38);
      if (unlocked) {
        grd.addColorStop(0, '#ffffff'); grd.addColorStop(0.5, col); grd.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        grd.addColorStop(0, '#450a0a'); grd.addColorStop(0.6, '#991b1b'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      }
      g.fillStyle = grd;
      g.beginPath(); g.arc(40, 40, 36, 0, Math.PI * 2); g.fill();
      this._portalCores.set(key, c);
      return c;
    } catch (e) { return null; }
  },

  getLootBeam(col, strong = false) {
    const key = col + (strong ? '_s' : '_n');
    let c = this._lootBeams.get(key);
    if (c) return c;
    try {
      c = this._makeCanvas(16, 128);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 128, 0, 0);
      grd.addColorStop(0, col + (strong ? 'ff' : 'dd'));
      grd.addColorStop(1, col + '00');
      g.fillStyle = grd;
      g.fillRect(0, 0, 16, 128);
      this._lootBeams.set(key, c);
      return c;
    } catch (e) { return null; }
  },

  getDragonTrail() {
    if (this._dragonTrail) return this._dragonTrail;
    try {
      const c = this._makeCanvas(128, 16);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createLinearGradient(0, 0, 128, 0);
      grd.addColorStop(0, 'rgba(234, 88, 12, 0.05)');
      grd.addColorStop(0.55, 'rgba(249, 115, 22, 0.56)');
      grd.addColorStop(1, 'rgba(254, 240, 138, 0.88)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 16);
      this._dragonTrail = c;
      return c;
    } catch (e) { return null; }
  },

  getTitleVignette() {
    if (this._titleVignette) return this._titleVignette;
    try {
      const c = this._makeCanvas(256, 256);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 115, 32, 128, 128, 180);
      grd.addColorStop(0, 'rgba(14, 10, 28, 0.48)');
      grd.addColorStop(0.65, 'rgba(12, 8, 24, 0.78)');
      grd.addColorStop(1, 'rgba(7, 5, 16, 0.94)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      this._titleVignette = c;
      return c;
    } catch (e) { return null; }
  },

  getBloodMoonMask() {
    if (this._bloodMoonMask) return this._bloodMoonMask;
    try {
      const c = this._makeCanvas(256, 256);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 128, 58, 128, 128, 128);
      grd.addColorStop(0, 'rgba(127, 29, 29, 0.04)');
      grd.addColorStop(0.65, 'rgba(69, 10, 10, 0.65)');
      grd.addColorStop(1, 'rgba(18, 4, 12, 0.94)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      this._bloodMoonMask = c;
      return c;
    } catch (e) { return null; }
  },

  getSandstormBlindMask() {
    if (this._sandstormBlindMask) return this._sandstormBlindMask;
    try {
      const c = this._makeCanvas(256, 256);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 128, 52, 128, 128, 128);
      grd.addColorStop(0, 'rgba(217, 119, 6, 0.05)');
      grd.addColorStop(0.58, 'rgba(180, 83, 9, 0.62)');
      grd.addColorStop(1, 'rgba(120, 53, 15, 0.94)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      this._sandstormBlindMask = c;
      return c;
    } catch (e) { return null; }
  },

  getStalkerDarknessMask() {
    if (this._stalkerDarkMask) return this._stalkerDarkMask;
    try {
      const c = this._makeCanvas(256, 256);
      if (!c) return null;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(128, 128, 54, 128, 128, 128);
      grd.addColorStop(0, 'rgba(8, 5, 16, 0.0)');
      grd.addColorStop(0.58, 'rgba(8, 5, 16, 0.58)');
      grd.addColorStop(1, 'rgba(8, 5, 16, 0.94)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 256, 256);
      this._stalkerDarkMask = c;
      return c;
    } catch (e) { return null; }
  }
};

/* ==================== ZERO-GC ADDITIVE BATCH QUEUE (SINGLE 'lighter' PASS) ==================== */
const AdditiveBatch = {
  active: false,
  _items: [],
  _count: 0,

  begin() {
    this.active = true;
    this._count = 0;
  },

  _allocSlot() {
    if (this._count < this._items.length) return this._items[this._count++];
    const slot = { kind: 0, key: null, x: 0, y: 0, w: 0, h: 0, angle: 0, alpha: 1, scaleY: 1, color: null };
    this._items.push(slot);
    this._count++;
    return slot;
  },

  pushGlow(x, y, radius, color, alpha = 0.52, critical = false) {
    if (!color || radius <= 0 || this._count >= 160) return;
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : { secondaryGlow: true };
    const lowPerf = typeof Game !== 'undefined' && !!Game.lowPerfThrottle;
    if (!critical && (lowPerf || !caps.secondaryGlow)) return;
    if (_camView.active && !isOnScreen(x, y, Math.max(160, radius))) return;
    const s = this._allocSlot();
    s.kind = 0; s.x = x; s.y = y; s.w = radius; s.color = color;
    s.alpha = critical ? alpha : alpha * 0.85;
  },

  pushVfx(key, x, y, w, h, angle = 0, alpha = 1, scaleY = 1) {
    if (!key || alpha <= 0.004 || w <= 0 || h <= 0 || this._count >= 160) return false;
    if (typeof SpriteMgr === 'undefined' || !SpriteMgr.getVfx(key)) return false;
    if (_camView.active && !isOnScreen(x, y, Math.max(160, Math.max(w, h) * 0.6))) return true;
    const s = this._allocSlot();
    s.kind = 1; s.key = key; s.x = x; s.y = y; s.w = w; s.h = h;
    s.angle = angle; s.alpha = alpha; s.scaleY = scaleY;
    return true;
  },

  flush(ctx, cam) {
    let dirtyMat = false;
    for (let i = 0; i < this._count; i++) {
      const s = this._items[i];
      if (s.kind === 0) {
        const gc = GlowCache.get(s.color);
        if (!gc) continue;
        if (dirtyMat && cam) {
          ctx.setTransform(cam.sx, 0, 0, cam.sy, cam.tx, cam.ty);
          dirtyMat = false;
        }
        ctx.globalAlpha = s.alpha;
        const r = s.w;
        ctx.drawImage(gc, s.x - r, s.y - r, r * 2, r * 2);
      } else if (typeof SpriteMgr !== 'undefined') {
        SpriteMgr.drawVfxWorld(ctx, s.key, s.x, s.y, s.w, s.h, s.angle, s.alpha, s.scaleY, cam);
        if (s.angle || s.scaleY !== 1) dirtyMat = true;
      }
    }
    if (dirtyMat && cam) ctx.setTransform(cam.sx, 0, 0, cam.sy, cam.tx, cam.ty);
    this._count = 0;
  },

  end() {
    this.active = false;
    this._count = 0;
  }
};

function drawGlowSprite(ctx, x, y, radius, color, alpha = 0.52, critical = false) {
  if (!color || radius <= 0) return;
  const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : { secondaryGlow: true };
  const lowPerf = typeof Game !== 'undefined' && !!Game.lowPerfThrottle;
  if (!critical && (lowPerf || !caps.secondaryGlow)) return;
  const gc = GlowCache.get(color);
  if (!gc) return;
  const prevA = ctx.globalAlpha;
  // Inside Pass 1 ('source-over'), NEVER toggle globalCompositeOperation mid-loop!
  if (AdditiveBatch.active) {
    ctx.globalAlpha = prevA * (critical ? alpha * 0.85 : alpha * 0.68);
    ctx.drawImage(gc, x - radius, y - radius, radius * 2, radius * 2);
    ctx.globalAlpha = prevA;
    return;
  }
  const prevComp = ctx.globalCompositeOperation;
  const switchComp = prevComp !== 'lighter';
  if (switchComp) ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = prevA * (critical ? alpha : alpha * 0.85);
  ctx.drawImage(gc, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = prevA;
  if (switchComp) ctx.globalCompositeOperation = prevComp;
}

function getFastSprite(img) {
  return (img && img._scaled) ? img._scaled : img;
}

/* ==================== PRE-BAKED HIT-FLASH & FREEZE TINT CACHE (ZERO ctx.filter) ==================== */
const SpriteTintCache = {
  _map: new Map(),
  getMask(key, fastImg, tintCol, sx = null, sy = 0, sw = null, sh = null) {
    if (!fastImg || typeof document === 'undefined') return null;
    const isSub = (sx !== null && sw > 0 && sh > 0);
    const ck = isSub ? `${key}_${sx}_${sw}_${tintCol}` : `${key}_${tintCol}`;
    let c = this._map.get(ck);
    if (c) return c;
    try {
      const w = isSub ? sw : (fastImg.width || fastImg.naturalWidth || 64);
      const h = isSub ? sh : (fastImg.height || fastImg.naturalHeight || 64);
      c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(w, h)
        : Object.assign(document.createElement('canvas'), { width: w, height: h });
      const g = c.getContext('2d');
      if (!g) return null;
      g.imageSmoothingEnabled = false;
      if (isSub) g.drawImage(fastImg, sx, sy, sw, sh, 0, 0, w, h);
      else g.drawImage(fastImg, 0, 0, w, h);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = tintCol;
      g.fillRect(0, 0, w, h);
      if (this._map.size > 160) this._map.clear();
      this._map.set(ck, c);
      return c;
    } catch (e) { return null; }
  }
};

/* ==================== 512x512 OFFSCREEN STATIC MAP CHUNK & WALL ROW CACHE ==================== */
const MapChunkCache = {
  SIZE: 512,
  _chunks: new Map(),
  _keyPrefix: '',

  clear() {
    this._chunks.clear();
  },

  invalidateRect(x, y, w, h) {
    const s = this.SIZE;
    const cx0 = Math.floor((x - 24) / s), cx1 = Math.floor((x + w + 24) / s);
    const cy0 = Math.floor((y - 24) / s), cy1 = Math.floor((y + h + 32) / s);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        this._chunks.delete(`${this._keyPrefix}:${cx}:${cy}`);
      }
    }
  },

  drawVisible(ctx, game, m, viewRect) {
    if (typeof document === 'undefined') return false;
    const dg = game.dungeon;
    const prefix = `${m.id}:${dg ? (dg.floor || 1) : 0}:${dg ? dg.seed : 0}`;
    if (this._keyPrefix !== prefix) {
      this._chunks.clear();
      this._keyPrefix = prefix;
    }
    const s = this.SIZE;
    const cx0 = Math.max(-1, Math.floor(viewRect.left / s));
    const cx1 = Math.min(Math.ceil((m.w + 256) / s), Math.floor(viewRect.right / s));
    const cy0 = Math.max(-1, Math.floor(viewRect.top / s));
    const cy1 = Math.min(Math.ceil((m.h + 256) / s), Math.floor(viewRect.bottom / s));
    let drew = false;
    ctx.imageSmoothingEnabled = false;
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = `${prefix}:${cx}:${cy}`;
        let c = this._chunks.get(key);
        if (!c) {
          c = this._bakeChunk(game, m, cx, cy, s);
          if (c) this._chunks.set(key, c);
        }
        if (c) {
          ctx.drawImage(c, cx * s, cy * s, s, s);
          drew = true;
        }
      }
    }
    return drew;
  },

  _bakeChunk(game, m, cx, cy, s) {
    try {
      const c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(s, s)
        : Object.assign(document.createElement('canvas'), { width: s, height: s });
      const g = c.getContext('2d');
      if (!g) return null;
      const ox = cx * s, oy = cy * s;
      const chunkRect = { left: ox - 32, right: ox + s + 32, top: oy - 32, bottom: oy + s + 32 };
      g.save();
      g.imageSmoothingEnabled = false;
      g.translate(-ox, -oy);
      // 1. Ground Biome Pattern (crisp pixel art, zero shimmer)
      g.fillStyle = MapPatterns[m.id] || m.ground;
      g.fillRect(ox, oy, s, s);
      // 2. Natural Perimeter Borders intersecting this chunk
      drawMapBorders(g, m, 0, chunkRect);
      // 3. Static 2.5D Wall Shadows & Static Hazards
      if (game.dungeon && typeof drawDungeonStaticChunkLayer === 'function') {
        drawDungeonStaticChunkLayer(g, game, chunkRect);
      }
      g.restore();
      return c;
    } catch (e) { return null; }
  }
};

const WallRowCache = {
  STRIP_W: 1024, // Strictly <= 1024px per offscreen canvas (avoids GPU/CPU fallback!)
  _rows: new Map(),
  _prefix: '',
  clear() { this._rows.clear(); },
  drawRow(ctx, row, mapId, seed, time, wallTex, viewRect = null) {
    const keyPrefix = `${mapId}:${seed}`;
    if (this._prefix !== keyPrefix) {
      this._rows.clear();
      this._prefix = keyPrefix;
    }
    const rKey = `${row.gy}:${wallTex ? 1 : 0}`;
    let entry = this._rows.get(rKey);
    if (!entry && typeof document !== 'undefined') {
      try {
        let minX = Infinity, maxX = -Infinity;
        for (const tr of row.topRuns) {
          if (tr.x < minX) minX = tr.x;
          if (tr.x + tr.w > maxX) maxX = tr.x + tr.w;
        }
        for (const sf of row.southFaces) {
          if (sf.x < minX) minX = sf.x;
          if (sf.x + sf.w > maxX) maxX = sf.x + sf.w;
        }
        if (isFinite(minX) && maxX > minX) {
          const pad = 4;
          const xStart = Math.floor(minX - pad), y0 = Math.floor(row.y - 10);
          const xEnd = Math.ceil(maxX + pad);
          const ch = Math.ceil((row.baseY - row.y) + 26);
          const strips = [];
          for (let sx = xStart; sx < xEnd; sx += this.STRIP_W) {
            const sw = Math.min(this.STRIP_W, xEnd - sx);
            const canvas = (typeof OffscreenCanvas !== 'undefined')
              ? new OffscreenCanvas(sw, ch)
              : Object.assign(document.createElement('canvas'), { width: sw, height: ch });
            const g = canvas.getContext('2d');
            if (g) {
              g.imageSmoothingEnabled = false;
              g.translate(-sx, -y0);
              drawDungeonWallRow25D(g, row, mapId, 0, wallTex);
              strips.push({ canvas, x0: sx, y0, cw: sw, ch });
            }
          }
          if (strips.length > 0) {
            entry = { strips };
            this._rows.set(rKey, entry);
          }
        }
      } catch (e) { entry = null; }
    }
    if (entry && entry.strips) {
      ctx.imageSmoothingEnabled = false;
      for (let i = 0; i < entry.strips.length; i++) {
        const st = entry.strips[i];
        if (viewRect && (st.x0 + st.cw < viewRect.left || st.x0 > viewRect.right)) continue;
        ctx.drawImage(st.canvas, Math.round(st.x0), Math.round(st.y0), st.cw, st.ch);
      }
    } else {
      drawDungeonWallRow25D(ctx, row, mapId, time, wallTex);
    }
  }
};

/* ==================== PRE-BAKED MICRO-SPRITE ENVIRONMENT DETAIL ATLAS (16x16..48x48, ZERO BLUR/GRADIENT) ==================== */
const EnvDetailSprites = {
  _atlas: null,

  _make(w, h, paintFn) {
    try {
      const c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(w, h)
        : (typeof document !== 'undefined' && document.createElement)
          ? Object.assign(document.createElement('canvas'), { width: w, height: h })
          : null;
      if (!c) return null;
      const g = c.getContext('2d');
      if (!g) return null;
      g.imageSmoothingEnabled = false;
      paintFn(g, w, h);
      return c;
    } catch (e) { return null; }
  },

  _buildAll() {
    const A = {};
    const px = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

    // ---------- CHAPTER 1: MEADOW & RUINS MICRO-SPRITES (16x16..48x48, 2-3px pixel blocks) ----------
    // White meadow wildflowers (24x20)
    A.ch1_flower_w = this._make(24, 20, g => {
      px(g, '#1e5629', 2, 12, 8, 6); px(g, '#1e5629', 12, 10, 10, 8);
      px(g, '#2e7d32', 4, 10, 6, 6); px(g, '#2e7d32', 14, 8, 6, 8);
      px(g, '#4caf50', 6, 8, 4, 4); px(g, '#4caf50', 14, 10, 4, 4);
      // 3 crisp white pixel daisies + sunny yellow centers
      const pts = [[4, 6], [14, 4], [10, 12]];
      for (const [fx, fy] of pts) {
        px(g, '#ffffff', fx, fy + 2, 6, 2);
        px(g, '#ffffff', fx + 2, fy, 2, 6);
        px(g, '#facc15', fx + 2, fy + 2, 2, 2);
      }
    });
    // Yellow buttercup flower patch (24x20)
    A.ch1_flower_y = this._make(24, 20, g => {
      px(g, '#1b4d24', 2, 12, 10, 6); px(g, '#1b4d24', 12, 10, 10, 6);
      px(g, '#2f7d32', 4, 10, 8, 6); px(g, '#4caf50', 14, 8, 6, 6);
      const pts = [[4, 6], [14, 4], [11, 12]];
      for (const [fx, fy] of pts) {
        px(g, '#eab308', fx, fy + 2, 6, 2);
        px(g, '#fde047', fx + 2, fy, 2, 6);
        px(g, '#fef9c3', fx + 2, fy + 2, 2, 2);
      }
    });
    // Tall 3-blade meadow grass tuft (20x20)
    A.ch1_grass_tall = this._make(20, 20, g => {
      px(g, 'rgba(18,22,32,0.18)', 2, 16, 16, 4);
      px(g, '#1e5629', 4, 10, 3, 8); px(g, '#1e5629', 9, 6, 3, 12); px(g, '#1e5629', 14, 10, 3, 8);
      px(g, '#2e7d32', 2, 8, 3, 6); px(g, '#43a047', 9, 4, 3, 8); px(g, '#2e7d32', 15, 8, 3, 6);
      px(g, '#81c784', 9, 4, 3, 3); px(g, '#66bb6a', 3, 8, 2, 3);
    });
    // Lush meadow grass clump (28x20)
    A.ch1_grass_clump = this._make(28, 20, g => {
      px(g, 'rgba(18,22,32,0.16)', 3, 15, 22, 4);
      px(g, '#1e5629', 4, 11, 20, 6);
      px(g, '#2e7d32', 6, 7, 4, 9); px(g, '#2e7d32', 12, 5, 4, 11); px(g, '#2e7d32', 18, 8, 4, 8);
      px(g, '#66bb6a', 6, 6, 3, 4); px(g, '#81c784', 12, 4, 3, 4); px(g, '#66bb6a', 19, 7, 3, 4);
    });
    // Small flat pebble cluster (24x16)
    A.ch1_pebbles = this._make(24, 16, g => {
      px(g, '#334155', 2, 6, 10, 8); px(g, '#94a3b8', 4, 8, 6, 4); px(g, '#cbd5e1', 4, 8, 4, 2);
      px(g, '#334155', 14, 8, 8, 6); px(g, '#64748b', 16, 10, 4, 2);
      px(g, '#475569', 11, 3, 6, 5); px(g, '#94a3b8', 13, 4, 2, 2);
    });
    // Worn earth / dirt patch breaking grass tile repetition (36x24)
    A.ch1_dirt_worn = this._make(36, 24, g => {
      px(g, 'rgba(120, 88, 52, 0.42)', 6, 2, 24, 20);
      px(g, 'rgba(120, 88, 52, 0.42)', 2, 6, 32, 12);
      px(g, 'rgba(162, 124, 78, 0.46)', 8, 5, 20, 14);
      px(g, 'rgba(190, 152, 102, 0.44)', 12, 8, 12, 8);
      px(g, 'rgba(92, 66, 38, 0.48)', 10, 12, 4, 3);
      px(g, 'rgba(92, 66, 38, 0.48)', 22, 8, 3, 3);
    });
    // Fallen autumn/meadow leaves (24x20)
    A.ch1_leaves = this._make(24, 20, g => {
      px(g, '#b45309', 3, 5, 5, 3); px(g, '#f59e0b', 5, 4, 3, 2);
      px(g, '#65a30d', 14, 3, 5, 3); px(g, '#a3e635', 16, 3, 2, 2);
      px(g, '#d97706', 9, 13, 5, 3); px(g, '#fbbf24', 11, 12, 3, 2);
      px(g, '#84cc16', 18, 12, 4, 3);
    });
    // Wall-base grass blades hugging wall-floor seam (24x16)
    A.ch1_wall_grass = this._make(24, 16, g => {
      px(g, '#174520', 2, 8, 20, 6);
      px(g, '#2e7d32', 4, 4, 3, 10); px(g, '#2e7d32', 10, 2, 4, 12); px(g, '#2e7d32', 17, 5, 3, 9);
      px(g, '#66bb6a', 4, 4, 3, 3); px(g, '#81c784', 11, 2, 3, 4); px(g, '#66bb6a', 17, 5, 2, 3);
    });
    // Ruin cracked stone flagstone decal (36x28)
    A.ch1_ruin_crack = this._make(36, 28, g => {
      px(g, 'rgba(51, 65, 85, 0.55)', 4, 4, 28, 20);
      px(g, 'rgba(100, 116, 139, 0.52)', 6, 6, 12, 8);
      px(g, 'rgba(148, 163, 184, 0.45)', 20, 6, 10, 8);
      px(g, 'rgba(100, 116, 139, 0.50)', 8, 16, 16, 6);
      px(g, '#1e293b', 18, 6, 2, 14);
      px(g, '#1e293b', 6, 14, 22, 2);
      px(g, '#3f6212', 24, 16, 6, 4);
    });
    // Ruin scattered rubble & broken bricks (32x24)
    A.ch1_ruin_rubble = this._make(32, 24, g => {
      px(g, 'rgba(18,22,32,0.28)', 2, 14, 14, 6);
      px(g, '#1e293b', 3, 8, 12, 10); px(g, '#64748b', 5, 10, 8, 6); px(g, '#cbd5e1', 5, 10, 6, 2);
      px(g, '#1e293b', 18, 12, 10, 8); px(g, '#475569', 20, 14, 6, 4); px(g, '#94a3b8', 20, 14, 4, 2);
      px(g, '#334155', 14, 4, 8, 6); px(g, '#94a3b8', 16, 5, 4, 2);
      px(g, '#4d7c0f', 12, 16, 6, 4);
    });
    // Creeping stone/ruin moss patch (32x24)
    A.ch1_moss_patch = this._make(32, 24, g => {
      px(g, 'rgba(22, 101, 52, 0.58)', 6, 4, 20, 16);
      px(g, 'rgba(22, 101, 52, 0.58)', 2, 8, 28, 8);
      px(g, 'rgba(77, 124, 15, 0.72)', 8, 6, 16, 12);
      px(g, '#84cc16', 10, 8, 6, 4); px(g, '#65a30d', 18, 12, 5, 4);
    });

    // ---------- SET-PIECE PROPS (24x28..48x36) ----------
    // Goblin Camp Wooden Crate (28x30)
    A.prop_crate = this._make(28, 30, g => {
      px(g, 'rgba(14,12,24,0.34)', 2, 24, 24, 6);
      px(g, INK, 2, 2, 24, 24);
      px(g, '#92400e', 4, 4, 20, 20);
      px(g, '#b45309', 4, 4, 20, 6);
      px(g, '#78350f', 6, 10, 16, 12);
      // Cross planks + dark timber borders
      px(g, '#451a03', 4, 10, 20, 2);
      px(g, '#451a03', 4, 16, 20, 2);
      px(g, '#b45309', 8, 12, 12, 4);
      // Iron corner brackets
      px(g, '#475569', 4, 4, 4, 4); px(g, '#475569', 20, 4, 4, 4);
      px(g, '#475569', 4, 20, 4, 4); px(g, '#475569', 20, 20, 4, 4);
      px(g, '#cbd5e1', 5, 5, 2, 2); px(g, '#cbd5e1', 21, 5, 2, 2);
    });
    // Goblin Camp Banded Oak Barrel (24x28)
    A.prop_barrel = this._make(24, 28, g => {
      px(g, 'rgba(14,12,24,0.34)', 2, 22, 20, 6);
      px(g, INK, 4, 2, 16, 22);
      px(g, INK, 2, 6, 20, 14);
      px(g, '#92400e', 6, 4, 12, 18);
      px(g, '#78350f', 4, 8, 16, 10);
      px(g, '#b45309', 7, 4, 6, 5);
      // Iron hoops
      px(g, '#334155', 4, 8, 16, 3); px(g, '#94a3b8', 6, 8, 6, 2);
      px(g, '#334155', 4, 16, 16, 3); px(g, '#94a3b8', 6, 16, 6, 2);
    });
    // Goblin Camp Sharpened Stakes Cluster (36x28)
    A.prop_stakes = this._make(36, 28, g => {
      px(g, 'rgba(14,12,24,0.30)', 2, 22, 32, 6);
      const stakes = [[4, 6], [14, 2], [24, 7]];
      for (const [sx, sy] of stakes) {
        px(g, INK, sx, sy + 2, 8, 22 - sy);
        px(g, '#78350f', sx + 2, sy + 4, 4, 18 - sy);
        px(g, '#d97706', sx + 2, sy + 2, 4, 4);
        px(g, '#fde68a', sx + 3, sy, 2, 3);
      }
      px(g, '#451a03', 4, 16, 28, 4);
      px(g, '#92400e', 6, 17, 24, 2);
    });
    // Single Crisp Wooden Palisade Fence Post (16x36)
    A.fence_post = this._make(16, 36, g => {
      px(g, 'rgba(14,12,24,0.34)', 2, 30, 14, 5);
      px(g, '#2e1204', 2, 4, 12, 28);
      px(g, '#78350f', 4, 6, 8, 24);
      px(g, '#b45309', 4, 6, 4, 22);
      px(g, '#d97706', 5, 2, 6, 5);
      px(g, '#fde68a', 6, 2, 2, 3);
    });
    // Collapsed Ruin Stone Wall Segment (48x36)
    A.prop_ruin_wall = this._make(48, 36, g => {
      px(g, 'rgba(18,22,32,0.32)', 2, 28, 44, 8);
      px(g, INK, 4, 10, 40, 22);
      px(g, INK, 8, 4, 22, 10);
      px(g, '#475569', 6, 12, 36, 18);
      px(g, '#64748b', 10, 6, 18, 8);
      px(g, '#94a3b8', 10, 6, 16, 3);
      px(g, '#94a3b8', 28, 12, 14, 3);
      // Brick joints & cracks
      px(g, '#1e293b', 6, 20, 36, 2);
      px(g, '#1e293b', 18, 12, 2, 8); px(g, '#1e293b', 30, 20, 2, 10);
      // Moss clinging to ruined cap & base
      px(g, '#15803d', 8, 10, 10, 4); px(g, '#65a30d', 10, 10, 6, 2);
      px(g, '#15803d', 28, 26, 12, 4); px(g, '#84cc16', 30, 26, 6, 2);
    });

    // ---------- CHAPTER 2: SWAMP MICRO-SPRITES (16x16..48x48) ----------
    // Dark murky swamp mud patch (40x28)
    A.ch2_mud = this._make(40, 28, g => {
      px(g, 'rgba(24, 36, 28, 0.56)', 6, 3, 28, 22);
      px(g, 'rgba(24, 36, 28, 0.56)', 2, 8, 36, 12);
      px(g, 'rgba(42, 34, 26, 0.62)', 8, 6, 24, 16);
      px(g, 'rgba(66, 52, 36, 0.52)', 12, 10, 14, 8);
      px(g, 'rgba(20, 18, 16, 0.55)', 14, 14, 4, 3);
      px(g, 'rgba(20, 18, 16, 0.55)', 24, 10, 4, 3);
    });
    // Shallow shimmering bog puddle (36x24, 2 static variants)
    A.ch2_puddle_a = this._make(36, 24, g => {
      px(g, 'rgba(16, 48, 52, 0.62)', 6, 3, 24, 18);
      px(g, 'rgba(16, 48, 52, 0.62)', 2, 7, 32, 10);
      px(g, 'rgba(30, 96, 102, 0.65)', 8, 6, 20, 12);
      px(g, 'rgba(56, 189, 248, 0.42)', 10, 8, 10, 4);
      px(g, '#bae6fd', 12, 8, 4, 2);
      px(g, '#a3e635', 22, 14, 4, 2);
    });
    A.ch2_puddle_b = this._make(36, 24, g => {
      px(g, 'rgba(18, 46, 48, 0.60)', 5, 4, 26, 16);
      px(g, 'rgba(18, 46, 48, 0.60)', 2, 8, 32, 8);
      px(g, 'rgba(40, 108, 98, 0.62)', 8, 7, 20, 10);
      px(g, 'rgba(134, 239, 172, 0.42)', 14, 10, 10, 4);
      px(g, '#dcfce7', 16, 10, 4, 2);
    });
    // Swamp cattail reeds cluster (24x32)
    A.ch2_reeds = this._make(24, 32, g => {
      px(g, 'rgba(14,22,20,0.30)', 2, 26, 20, 5);
      px(g, '#14532d', 5, 10, 3, 18); px(g, '#166534', 11, 6, 3, 22); px(g, '#14532d', 17, 12, 3, 16);
      px(g, '#4d7c0f', 3, 14, 3, 10); px(g, '#65a30d', 14, 14, 3, 12);
      // Brown cattail heads
      px(g, '#451a03', 10, 4, 5, 8); px(g, '#78350f', 11, 5, 3, 6);
      px(g, '#451a03', 4, 9, 5, 6); px(g, '#78350f', 5, 10, 3, 4);
    });
    // Vibrant green swamp moss patch (32x22)
    A.ch2_moss = this._make(32, 22, g => {
      px(g, 'rgba(20, 83, 45, 0.62)', 4, 4, 24, 14);
      px(g, 'rgba(20, 83, 45, 0.62)', 2, 8, 28, 6);
      px(g, 'rgba(77, 124, 15, 0.72)', 6, 6, 20, 10);
      px(g, '#a3e635', 10, 8, 6, 4); px(g, '#bef264', 18, 10, 4, 3);
    });
    // Rotting wooden marsh plank board (40x20)
    A.ch2_plank = this._make(40, 20, g => {
      px(g, 'rgba(14,18,16,0.36)', 2, 14, 36, 5);
      px(g, '#1f1610', 2, 3, 36, 13);
      px(g, '#5c4028', 4, 5, 32, 9);
      px(g, '#785636', 4, 5, 28, 3);
      px(g, '#362315', 16, 5, 2, 9); px(g, '#362315', 28, 9, 6, 2);
      // Moss creeping over plank edge
      px(g, '#4d7c0f', 6, 10, 8, 4); px(g, '#84cc16', 8, 11, 4, 2);
      px(g, '#334155', 6, 7, 2, 2); px(g, '#334155', 32, 7, 2, 2);
    });
    // Swamp wall-base moss & root tuft (28x18)
    A.ch2_wall_moss = this._make(28, 18, g => {
      px(g, '#133822', 2, 8, 24, 8);
      px(g, '#365314', 4, 4, 6, 10); px(g, '#4d7c0f', 12, 2, 6, 12); px(g, '#365314', 20, 6, 4, 8);
      px(g, '#a3e635', 13, 3, 4, 3); px(g, '#84cc16', 5, 5, 3, 3);
    });

    // ---------- HUB CITY MICRO-SPRITES (16x16..48x48) ----------
    // Subtle tone-shifted paving tile (light & dark, 32x24)
    A.hub_tile_light = this._make(32, 24, g => {
      px(g, 'rgba(248, 244, 232, 0.34)', 2, 2, 28, 20);
      px(g, 'rgba(255, 255, 255, 0.28)', 4, 4, 24, 4);
      px(g, 'rgba(130, 118, 98, 0.26)', 2, 20, 28, 2);
    });
    A.hub_tile_dark = this._make(32, 24, g => {
      px(g, 'rgba(96, 86, 72, 0.26)', 2, 2, 28, 20);
      px(g, 'rgba(72, 64, 54, 0.28)', 2, 2, 28, 3);
      px(g, 'rgba(180, 168, 148, 0.22)', 4, 16, 22, 4);
    });
    A.hub_tile_moss = this._make(24, 20, g => {
      px(g, '#3f6212', 4, 10, 6, 4); px(g, '#65a30d', 6, 8, 4, 4);
      px(g, '#3f6212', 14, 12, 6, 4); px(g, '#84cc16', 15, 10, 3, 3);
    });
    // Stone-rimmed pixel flowerbed (44x28)
    A.hub_flowerbed = this._make(44, 28, g => {
      px(g, 'rgba(18,22,32,0.24)', 2, 22, 40, 6);
      px(g, INK, 2, 2, 40, 22);
      px(g, '#94a3b8', 4, 4, 36, 18);
      px(g, '#cbd5e1', 4, 4, 36, 4);
      px(g, '#523828', 8, 8, 28, 10);
      px(g, '#15803d', 10, 8, 24, 8);
      px(g, '#22c55e', 12, 7, 20, 6);
      const bCols = ['#f472b6', '#fde047', '#38bdf8', '#fb7185'];
      for (let i = 0; i < 4; i++) {
        px(g, bCols[i], 11 + i * 6, 7 + (i % 2) * 3, 4, 4);
        px(g, '#ffffff', 12 + i * 6, 8 + (i % 2) * 3, 2, 2);
      }
    });
    // Cozy Wooden Park Bench (44x26)
    A.hub_bench_wood = this._make(44, 26, g => {
      px(g, 'rgba(18,22,32,0.28)', 3, 20, 38, 6);
      // Wrought iron legs
      px(g, INK, 6, 14, 5, 10); px(g, INK, 33, 14, 5, 10);
      // Backrest & seat wooden planks
      px(g, INK, 2, 2, 40, 16);
      px(g, '#78350f', 4, 4, 36, 5); px(g, '#b45309', 4, 4, 36, 2);
      px(g, '#451a03', 4, 9, 36, 2);
      px(g, '#92400e', 4, 11, 36, 5); px(g, '#d97706', 4, 11, 36, 2);
      // Armrest iron caps
      px(g, '#334155', 3, 10, 4, 7); px(g, '#334155', 37, 10, 4, 7);
    });
    // Wall-base grass tuft for Hub City perimeter wall (24x16)
    A.hub_wall_tuft = this._make(24, 16, g => {
      px(g, '#2d5a27', 3, 8, 18, 6);
      px(g, '#4a853c', 5, 4, 3, 10); px(g, '#4a853c', 11, 3, 4, 11); px(g, '#4a853c', 17, 5, 3, 9);
      px(g, '#86efac', 11, 3, 3, 3);
    });

    this._atlas = A;
    return A;
  },

  get(key) {
    if (!this._atlas) this._buildAll();
    return this._atlas ? this._atlas[key] || null : null;
  }
};

/* ==================== LAYER 4: ULTRA-LIGHT AMBIENT MICRO-LIFE (STATIC 20-ITEM POOL, ZERO GC, VIEWPORT-LOCAL) ==================== */
const AmbientMicroLife = {
  POOL_SIZE: 20,
  _pool: null,
  _mode: '',
  _lastTime: -1,

  _ensurePool() {
    if (this._pool) return this._pool;
    const arr = new Array(this.POOL_SIZE);
    for (let i = 0; i < this.POOL_SIZE; i++) {
      arr[i] = { x: 0, y: 0, vx: 0, vy: 0, phase: i * 1.13, speed: 1, kind: 'pollen', col: '#fef08a', altCol: '#fde047', size: 2 };
    }
    this._pool = arr;
    return arr;
  },

  _configure(mode, viewRect) {
    const pool = this._ensurePool();
    this._mode = mode;
    const left = viewRect ? viewRect.left : 0;
    const top = viewRect ? viewRect.top : 0;
    const vw = viewRect ? Math.max(320, viewRect.right - viewRect.left) : 1280;
    const vh = viewRect ? Math.max(240, viewRect.bottom - viewRect.top) : 720;
    const bCols = ['#fef08a', '#e0f2fe', '#fbcfe8', '#fde68a'];
    for (let i = 0; i < this.POOL_SIZE; i++) {
      const p = pool[i];
      p.x = left + ((i * 197 + 53) % 1000) / 1000 * vw;
      p.y = top + ((i * 313 + 97) % 1000) / 1000 * vh;
      p.phase = i * 1.37;
      if (mode === 'swamp') {
        p.kind = 'firefly';
        p.vx = ((i % 2 === 0 ? 1 : -1) * (8 + (i % 5) * 3));
        p.vy = ((i % 3 === 0 ? -1 : 1) * (5 + (i % 4) * 2.5));
        p.speed = 1.8 + (i % 5) * 0.45;
        const isViolet = (i % 5 === 0 || i % 5 === 3);
        p.col = isViolet ? '#e9d5ff' : '#bef264';
        p.altCol = isViolet ? 'rgba(192, 132, 252, 0.34)' : 'rgba(134, 239, 172, 0.34)';
        p.size = 2;
      } else if (i < 4) {
        p.kind = 'butterfly';
        p.vx = (i % 2 === 0 ? 1 : -1) * (18 + i * 3);
        p.vy = (i % 2 === 0 ? -8 : 9);
        p.speed = 6.2 + i * 0.7;
        p.col = bCols[i % bCols.length];
        p.altCol = '#14101f';
        p.size = 3;
      } else {
        p.kind = 'pollen';
        p.vx = 10 + (i % 6) * 2.5;
        p.vy = -5 + (i % 5) * 2.2;
        p.speed = 1.3 + (i % 4) * 0.35;
        p.col = (i % 3 === 0) ? '#fef9c3' : '#fde047';
        p.altCol = '#fef08a';
        p.size = (i % 3 === 0) ? 3 : 2;
      }
    }
  },

  updateAndDraw(ctx, mapDef, hubSubZone, viewRect, time, lowPerfThrottle) {
    if (!mapDef || !viewRect || lowPerfThrottle) return;
    if (mapDef.isHub && hubSubZone && hubSubZone !== 'city') return;
    const mode = (mapDef.isHub || mapDef.id === 1) ? 'meadow' : (mapDef.id === 2 ? 'swamp' : '');
    if (!mode) return;

    let dt = (this._lastTime >= 0) ? (time - this._lastTime) : 0.016;
    if (dt < 0 || dt > 0.12) dt = 0.016;
    this._lastTime = time;

    if (this._mode !== mode || !this._pool) {
      this._configure(mode, viewRect);
    }
    const pool = this._pool;
    const left = viewRect.left + 16, right = viewRect.right - 16;
    const top = viewRect.top + 16, bottom = viewRect.bottom - 16;
    const vw = Math.max(120, right - left), vh = Math.max(120, bottom - top);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < this.POOL_SIZE; i++) {
      const p = pool[i];
      p.phase += dt * p.speed;
      if (p.kind === 'butterfly') {
        p.x += (p.vx + Math.cos(p.phase * 0.35) * 14) * dt;
        p.y += (p.vy + Math.sin(p.phase * 0.55) * 18) * dt;
      } else if (p.kind === 'firefly') {
        p.x += (p.vx + Math.sin(p.phase * 0.6) * 9) * dt;
        p.y += (p.vy + Math.cos(p.phase * 0.7) * 9) * dt;
      } else {
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(p.phase) * 7) * dt;
      }

      // Wrap strictly within active camera viewport (never spawns outside viewRect!)
      if (p.x < left) p.x += vw;
      else if (p.x > right) p.x -= vw;
      if (p.y < top) p.y += vh;
      else if (p.y > bottom) p.y -= vh;

      const rx = Math.round(p.x), ry = Math.round(p.y);
      if (p.kind === 'butterfly') {
        // Tiny crisp 3x3px pixel butterfly flapping wings
        const flap = Math.sin(p.phase * 2.4) > 0;
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = p.col;
        if (flap) {
          ctx.fillRect(rx - 2, ry - 1, 2, 2);
          ctx.fillRect(rx + 1, ry - 1, 2, 2);
        } else {
          ctx.fillRect(rx - 1, ry - 2, 3, 2);
        }
        ctx.fillStyle = p.altCol;
        ctx.fillRect(rx, ry - 1, 1, 3);
      } else if (p.kind === 'firefly') {
        // Softly pulsing swamp firefly (flat pixel halo + core, ZERO blur/gradient!)
        const pulse = 0.22 + 0.72 * Math.abs(Math.sin(p.phase));
        ctx.globalAlpha = pulse;
        ctx.fillStyle = p.altCol;
        ctx.fillRect(rx - 1, ry - 1, 4, 4);
        ctx.fillStyle = p.col;
        ctx.fillRect(rx, ry, 2, 2);
      } else {
        // Soft pale-yellow meadow/hub pollen mote
        ctx.globalAlpha = 0.42 + 0.38 * Math.abs(Math.sin(p.phase));
        ctx.fillStyle = p.col;
        ctx.fillRect(rx, ry, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
};

function buildMapPatterns(mainCtx) {
  _mapPatternCtx = mainCtx;
  MAPS.forEach(m => {
    const preTile = typeof SpriteMgr !== 'undefined' && SpriteMgr.tileSprites ? SpriteMgr.tileSprites[m.id] : null;
    if (preTile && preTile.complete && preTile.naturalWidth > 0) {
      applyTilePattern(m.id, preTile);
      return;
    }
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = m.ground;
    g.fillRect(0, 0, 256, 256);
    g.lineJoin = 'round';

    if (m.id === 0) {
      // Sanctuary Marble Courtyard Tiles (warm cream & dark slate bevels, subtle gold inlay)
      g.fillStyle = 'rgba(255,255,255,0.03)';
      g.fillRect(4, 4, 120, 120); g.fillRect(132, 132, 120, 120);
      g.fillStyle = 'rgba(12,8,24,0.14)';
      g.fillRect(132, 4, 120, 120); g.fillRect(4, 132, 120, 120);
      g.strokeStyle = 'rgba(251, 191, 36, 0.16)'; g.lineWidth = 2;
      g.strokeRect(4, 4, 120, 120); g.strokeRect(132, 4, 120, 120);
      g.strokeRect(4, 132, 120, 120); g.strokeRect(132, 132, 120, 120);
      g.strokeStyle = 'rgba(251, 191, 36, 0.08)';
      g.beginPath(); g.arc(128, 128, 34, 0, Math.PI * 2); g.stroke();
    } else {
      // Soft ambient soil/stone mottling (low contrast so characters & VFX pop)
      for (let i = 0; i < 18; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(10,6,20,0.09)';
        g.beginPath();
        g.ellipse((i * 73) % 256, (i * 139) % 256, 22 + (i % 16), 11 + (i % 8), (i % 5) * 0.4, 0, Math.PI * 2);
        g.fill();
      }
      g.lineWidth = 1.8;
      if (m.id === 1) {
        for (let i = 0; i < 14; i++) {
          const x = (i * 61 + 18) % 240, y = (i * 97 + 16) % 240;
          g.strokeStyle = 'rgba(34, 110, 52, 0.65)';
          g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y - 9); g.moveTo(x, y); g.lineTo(x + 4, y - 8); g.stroke();
          if (i % 4 === 0) { g.fillStyle = i % 8 === 0 ? '#fde04788' : '#f472b688'; g.beginPath(); g.arc(x + 6, y - 5, 2.8, 0, Math.PI * 2); g.fill(); }
        }
      } else if (m.id === 2) {
        for (let i = 0; i < 12; i++) {
          const px = (i * 67 + 14) % 240, py = (i * 89 + 18) % 240;
          g.fillStyle = i % 2 === 0 ? 'rgba(132, 204, 22, 0.2)' : 'rgba(192, 132, 252, 0.18)';
          g.beginPath(); g.arc(px, py, 6, 0, Math.PI * 2); g.fill();
        }
      } else if (m.id === 3) {
        // Ch.3 Sunset Desert: sandstone slab joins, wind ripples & sun/scarab glyphs
        g.strokeStyle = 'rgba(120, 62, 16, 0.24)'; g.lineWidth = 1.6;
        for (let y = 0; y < 256; y += 64) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
          const off = (y / 64) % 2 === 0 ? 0 : 64;
          for (let x = off; x < 256; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); }
        }
        g.strokeStyle = 'rgba(146, 84, 28, 0.26)';
        for (let i = 0; i < 9; i++) {
          const x = (i * 71 + 12) % 208, y = (i * 43 + 18) % 236;
          g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 6, x + 38, y); g.stroke();
        }
        g.strokeStyle = 'rgba(45, 212, 191, 0.14)';
        g.beginPath(); g.arc(192, 96, 12, 0, Math.PI * 2); g.stroke();
      } else if (m.id === 4) {
        // Ch.4 Vampire Island: weathered deep blue-slate gothic cobblestones with moonlit sea-moss joints
        g.fillStyle = '#1b2b44';
        g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(11, 37, 69, 0.72)'; g.lineWidth = 2.2;
        for (let y = 0; y < 256; y += 64) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
          const off = (y / 64) % 2 === 0 ? 16 : 80;
          for (let x = off; x < 256; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); }
        }
        for (let i = 0; i < 10; i++) {
          const sx = (i * 73 + 14) % 240, sy = (i * 97 + 18) % 240;
          g.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.11)' : 'rgba(15, 118, 110, 0.16)';
          g.beginPath(); g.ellipse(sx, sy, 18, 9, (i % 4) * 0.4, 0, Math.PI * 2); g.fill();
        }
      } else if (m.id === 5) {
        // Ch.5 Volcano Obsidian: dark basalt flagstones with subtle deep magma fissures
        g.strokeStyle = 'rgba(12, 8, 18, 0.45)'; g.lineWidth = 2;
        for (let y = 0; y < 256; y += 64) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
          for (let x = (y % 128 === 0 ? 32 : 96); x < 256; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); }
        }
        g.strokeStyle = 'rgba(249, 115, 22, 0.34)'; g.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const x = (i * 89 + 16) % 200, y = (i * 59 + 18) % 210;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y + 10); g.lineTo(x + 30, y + 3); g.stroke();
          g.fillStyle = 'rgba(251, 146, 60, 0.18)'; g.beginPath(); g.arc(x + 14, y + 10, 3, 0, Math.PI * 2); g.fill();
        }
      } else if (m.id === 6) {
        // Ch.6 Frost Peak: frosted ice-slate joints, snowdrifts & crystal star fractures
        g.strokeStyle = 'rgba(14, 116, 144, 0.22)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
        g.fillStyle = 'rgba(224, 242, 254, 0.08)';
        g.beginPath(); g.ellipse(72, 74, 38, 16, 0.2, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(186, 196, 44, 18, -0.15, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(186, 230, 253, 0.28)'; g.lineWidth = 1.6;
        for (let i = 0; i < 9; i++) {
          const x = (i * 83 + 22) % 228, y = (i * 57 + 20) % 228;
          g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
        }
      } else {
        // Ch.7 Void Abyss & Endless Rift: dark cosmic flagstones, subtle purple rune borders & star dust
        const isRift = m.isRift;
        g.strokeStyle = isRift ? 'rgba(56, 189, 248, 0.2)' : 'rgba(192, 132, 252, 0.16)';
        g.lineWidth = 1.8;
        g.strokeRect(4, 4, 120, 120); g.strokeRect(132, 4, 120, 120);
        g.strokeRect(4, 132, 120, 120); g.strokeRect(132, 132, 120, 120);
        for (let i = 0; i < 16; i++) {
          g.fillStyle = i % 3 === 0 ? (isRift ? 'rgba(56, 189, 248, 0.28)' : 'rgba(232, 121, 249, 0.28)') : 'rgba(255, 255, 255, 0.16)';
          g.beginPath(); g.arc((i * 53 + 19) % 248, (i * 83 + 11) % 248, i % 4 === 0 ? 2 : 1.2, 0, Math.PI * 2); g.fill();
        }
      }
    }
    MapPatterns[m.id] = mainCtx.createPattern(c, 'repeat');
  });
}

/* ==================== NATURAL IMPASSABLE MAP BORDERS ==================== */
function drawMapBorders(ctx, m, time, viewRect = null) {
  const b = m.border, W = m.w, H = m.h;
  const styles = {
    sanctuary: { fill: '#1a142d', edge: '#fbbf24', node: '#4c3f73' },
    cliff:     { fill: '#2a3b2e', edge: '#14101f', node: '#475569' },
    moss:      { fill: '#182c22', edge: '#65a30d', node: '#2e4d34' },
    canyon:    { fill: '#6e3f1c', edge: '#451a03', node: '#9a5b28' },
    ocean:     { fill: '#0b2545', edge: '#38bdf8', node: '#1e3a5f' },
    lava:      { fill: '#230b09', edge: '#f97316', node: '#dc2626' },
    ice:       { fill: '#163147', edge: '#bae6fd', node: '#38bdf8' },
    void:      { fill: '#0b0616', edge: '#c084fc', node: '#6b21a8' }
  };
  const st = styles[m.borderType] || styles.cliff;

  ctx.save();
  // Outer dark abyss / deep midnight ocean outside map bounds
  ctx.fillStyle = st.fill;
  ctx.fillRect(-600, -600, W + 1200, 600 + b);
  ctx.fillRect(-600, H - b, W + 1200, 600 + b);
  ctx.fillRect(-600, b, 600 + b, H - b * 2);
  ctx.fillRect(W - b, b, 600 + b, H - b * 2);

  // Ch.IV Vampire Island Deep Night Ocean bands & white wave crests
  if (m.borderType === 'ocean') {
    ctx.strokeStyle = '#134074'; ctx.lineWidth = 42;
    ctx.strokeRect(b - 36, b - 36, W - b * 2 + 72, H - b * 2 + 72);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)'; ctx.lineWidth = 3;
    ctx.setLineDash([28, 22]);
    ctx.strokeRect(b - 18, b - 18, W - b * 2 + 36, H - b * 2 + 36);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.strokeRect(b - 58, b - 58, W - b * 2 + 116, H - b * 2 + 116);
    ctx.setLineDash([]);
  }

  // Glowing / Solid Natural Rim Line (double concentric stroke replaces GPU shadowBlur)
  if (m.borderType === 'lava' || m.borderType === 'void' || m.borderType === 'ocean') {
    ctx.strokeStyle = st.edge; ctx.globalAlpha = 0.28; ctx.lineWidth = 14;
    ctx.strokeRect(b, b, W - b * 2, H - b * 2);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = st.edge;
  ctx.lineWidth = (m.borderType === 'lava' || m.borderType === 'void' || m.borderType === 'sanctuary' || m.borderType === 'ocean') ? 7 : 5;
  ctx.strokeRect(b, b, W - b * 2, H - b * 2);

  // Repeating natural wall boulders / pillars / ice spikes / lava vents / mossy sea-cliffs along inner perimeter (viewport-culled!)
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
  const step = 110;
  const drawWallNode = (wx, wy, seed) => {
    if (viewRect && (wx + 40 < viewRect.left || wx - 40 > viewRect.right || wy + 40 < viewRect.top || wy - 40 > viewRect.bottom)) return;
    ctx.fillStyle = st.node;
    if (m.borderType === 'sanctuary') {
      ctx.fillRect(wx - 18, wy - 24, 36, 40); ctx.strokeRect(wx - 18, wy - 24, 36, 40);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(wx - 22, wy - 28, 44, 7); ctx.strokeRect(wx - 22, wy - 28, 44, 7);
    } else if (m.borderType === 'ocean') {
      // Mossy coastal sea-cliff boulder + white foam splash arc
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath(); ctx.arc(wx, wy, 30 + (seed % 8), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0f766e';
      ctx.beginPath(); ctx.ellipse(wx - 4, wy - 10, 16, 8, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(wx, wy, 36, 0.3, 1.8); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    } else if (m.borderType === 'ice') {
      ctx.beginPath(); ctx.moveTo(wx - 24, wy + 18); ctx.lineTo(wx, wy - 34); ctx.lineTo(wx + 24, wy + 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (m.borderType === 'lava') {
      ctx.fillStyle = '#331515';
      ctx.beginPath(); ctx.arc(wx, wy, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(wx, wy, 12, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(wx, wy, 30 + (seed % 9), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  };
  for (let x = b; x <= W - b; x += step) {
    drawWallNode(x, b - 18, x);
    drawWallNode(x, H - b + 18, x + 7);
  }
  for (let y = b + step; y < H - b; y += step) {
    drawWallNode(b - 18, y, y);
    drawWallNode(W - b + 18, y, y + 13);
  }
  ctx.restore();
}

/* ==================== RUNE PORTALS (WITH LOCK CHAINS) & HUB WAYSTONE ==================== */
function drawPortal(ctx, x, y, label, unlocked, color, time, lockReason = '') {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const pKey = unlocked ? 'portal_open' : 'portal_locked';
  const pImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites ? SpriteMgr.propSprites[pKey] : null;

  if (pImg && pImg.complete && pImg.naturalWidth > 0) {
    const pulse = Math.round(Math.sin(time * 4) * 3);
    const ringCol = unlocked ? color : '#ef4444';
    const ringFill = unlocked ? (color + '33') : 'rgba(127, 29, 29, 0.36)';
    // Crisp pixel-art ground runic halo beneath portal archway (ZERO smooth ellipse/gradient!)
    if (typeof CityPixelKit !== 'undefined') {
      CityPixelKit.drawPixelRing(ctx, 0, 22, 60 + pulse, 21 + Math.round(pulse * 0.4), ringCol, ringFill, 3);
    } else {
      ctx.fillStyle = ringFill;
      ctx.fillRect(-54, 12, 108, 20);
    }

    const { w: targetW, h: targetH } = getPropDrawDims(pKey, pImg, 128);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getFastSprite(pImg), Math.round(-targetW / 2), Math.round(-targetH + 34), targetW, targetH);
    ctx.imageSmoothingEnabled = prevSmooth;

    // Crisp 4x4 rising pixel portal motes
    for (let i = 0; i < 4; i++) {
      const mp = (time * 1.4 + i * 0.25) % 1;
      const mx = Math.round(Math.sin(time * 3 + i * 1.8) * 36);
      const my = Math.round(12 - mp * 96);
      ctx.fillStyle = unlocked ? '#fef08a' : '#f87171';
      ctx.fillRect(mx, my, 4, 4);
    }

    ctx.textAlign = 'center';
    ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.strokeText(label, 0, Math.round(-targetH + 20));
    ctx.fillStyle = unlocked ? '#fef08a' : '#fca5a5';
    ctx.fillText(label, 0, Math.round(-targetH + 20));

    if (!unlocked && lockReason) {
      ctx.font = '700 11px Nunito';
      ctx.strokeText(lockReason, 0, 52);
      ctx.fillStyle = '#f87171';
      ctx.fillText(lockReason, 0, 52);
    }
    ctx.restore();
    return;
  }

  // Fallback procedural portal
  const pulse = Math.sin(time * 4) * 5;
  ctx.fillStyle = unlocked ? (color + '33') : 'rgba(127, 29, 29, 0.32)';
  ctx.beginPath(); ctx.arc(0, 0, 48 + pulse * 0.5, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = unlocked ? color : '#ef4444';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 8]);
  ctx.save(); ctx.rotate(time * (unlocked ? 1.4 : 0.25));
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
  ctx.restore(); ctx.setLineDash([]);

  const pCore = GradientSpriteCache.getPortalCore(unlocked, color);
  if (pCore) {
    ctx.drawImage(pCore, -40, -40, 80, 80);
  } else {
    ctx.fillStyle = unlocked ? color : '#991b1b';
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, Math.PI * 2); ctx.fill();
  }

  if (!unlocked) {
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-36, -36); ctx.lineTo(36, 36); ctx.moveTo(36, -36); ctx.lineTo(-36, 36); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(-14, -10, 28, 22, 5); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText('🔒', 0, 6);
  }

  ctx.textAlign = 'center';
  ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.strokeText(label, 0, -58);
  ctx.fillStyle = unlocked ? '#fef08a' : '#fca5a5';
  ctx.fillText(label, 0, -58);

  if (!unlocked && lockReason) {
    ctx.font = '700 11px Nunito';
    ctx.strokeText(lockReason, 0, 66);
    ctx.fillStyle = '#f87171';
    ctx.fillText(lockReason, 0, 66);
  }
  ctx.restore();
}

function drawWaystone(ctx, x, y, time) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const wImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites ? SpriteMgr.propSprites.waypoint_hub : null;
  if (wImg && wImg.complete && wImg.naturalWidth > 0) {
    const pulse = Math.round(Math.sin(time * 3.5) * 3);
    // Crisp stepped pixel-art ground runic halo (ZERO smooth ellipse/radial gradient!)
    if (typeof CityPixelKit !== 'undefined') {
      CityPixelKit.drawPixelRing(ctx, 0, 18, 72 + pulse, 27 + Math.round(pulse * 0.4), '#38bdf8', 'rgba(56, 189, 248, 0.20)', 3);
      CityPixelKit.drawPixelRing(ctx, 0, 18, 54, 21, '#bae6fd', null, 3);
    }

    const { w: targetW, h: targetH } = getPropDrawDims('waypoint_hub', wImg, 130);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(getFastSprite(wImg), Math.round(-targetW / 2), Math.round(-targetH + 46), targetW, targetH);
    ctx.imageSmoothingEnabled = prevSmooth;

    // Crisp 4x4 square pixel orbiting rune motes around crystal
    for (let i = 0; i < 4; i++) {
      const a = time * 1.8 + i * Math.PI * 0.5;
      const mx = Math.round(Math.cos(a) * 38);
      const my = Math.round(-38 + Math.sin(a) * 12 + Math.sin(time * 5 + i) * 3);
      ctx.fillStyle = i % 2 === 0 ? '#bae6fd' : '#38bdf8';
      ctx.fillRect(mx - 2, my - 2, 4, 4);
    }

    ctx.textAlign = 'center'; ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.strokeText('🌀 Bàn Đá Dịch Chuyển (7 Chương + Vô Tận)', 0, Math.round(-targetH + 34));
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('🌀 Bàn Đá Dịch Chuyển (7 Chương + Vô Tận)', 0, Math.round(-targetH + 34));
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();

  const floatY = Math.sin(time * 3) * 6;
  ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 14, 34, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  drawGlowSprite(ctx, 0, -18 + floatY, 38, '#38bdf8', 0.55);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.moveTo(0, -48 + floatY); ctx.lineTo(18, -12 + floatY); ctx.lineTo(0, 10 + floatY); ctx.lineTo(-18, -12 + floatY); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.textAlign = 'center'; ctx.font = '800 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.strokeText('🌀 Bàn Đá Dịch Chuyển (7 Chương + Vô Tận)', 0, -64);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('🌀 Bàn Đá Dịch Chuyển (7 Chương + Vô Tận)', 0, -64);
  ctx.restore();
}

/* ==================== 5 DISTINCT CARTOON NPCS (WORLD & PORTRAIT) ==================== */
function drawNPCVisual(ctx, npcId, x, y, time, scale = 1, marker = null, inRange = false, barkText = null) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  const aliasKey = (npcId === 'npc_lost_knight_ch1') ? 'knight' : npcId;
  const nImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.npcSprites ? (SpriteMgr.npcSprites[npcId] || SpriteMgr.npcSprites[aliasKey]) : null;
  if (nImg && nImg.complete && nImg.naturalWidth > 0) {
    const npcMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.npcMeta) ? (SpriteMgr.npcMeta[npcId] || SpriteMgr.npcMeta[aliasKey]) : null;

    // Portrait Mode (RPG Dialogue / Cutscene Canvas fallback): crisp full-frame contain, zero mitre/horn cropping!
    if (scale > 1.2) {
      const npcCol = (typeof NPCS !== 'undefined' && NPCS[npcId] && NPCS[npcId].color) || '#fbbf24';
      const npcGlow = GlowCache.get(npcCol);
      if (npcGlow) {
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.30;
        ctx.drawImage(npcGlow, -34, -44, 68, 68);
        ctx.globalAlpha = prevA;
      }
      const box = 56;
      const asp = (npcMeta && npcMeta.aspectRatio) || (nImg.naturalWidth / Math.max(1, nImg.naturalHeight));
      const dw = asp >= 1 ? box : Math.round(box * asp);
      const dh = asp >= 1 ? Math.round(box / asp) : box;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(nImg, Math.round(-dw / 2), Math.round(-dh / 2 - 12), dw, dh);
      ctx.restore();
      return;
    }

    const npcWorldScale = scale <= 1.2 ? NPC_VISUAL_SCALE : 1;
    const defaultKidH = (npcId === 'npc_herb_girl_may' || npcId === 'npc_kid_ti') ? 0.80 : 1.0;
    const heightScale = (npcMeta && npcMeta.heightScale) ? npcMeta.heightScale : defaultKidH;
    const aspect = (npcMeta && npcMeta.aspectRatio) || (nImg.naturalWidth / Math.max(1, nImg.naturalHeight));
    const targetH = Math.round(78 * heightScale * npcWorldScale);
    const targetW = Math.round(targetH * aspect);
    const bob = Math.round(Math.sin(time * 3 + x * 0.01) * 1.5);
    const npcDef = (typeof NPCS !== 'undefined' && NPCS[npcId]) ? NPCS[npcId] : null;
    const snDef = (!npcDef && typeof STORY_CH1 !== 'undefined' && STORY_CH1.getNpcDef) ? STORY_CH1.getNpcDef(npcId) : null;
    const npcCol = (npcDef && npcDef.color) || (snDef && snDef.palette && snDef.palette.accent) || '#fde047';

    // Crisp stepped pixel-art [F] proximity ring & ground shadow beneath NPC feet
    if (inRange) {
      const pulse = Math.round(Math.sin(time * 8) * 3);
      const ringR = Math.round(clamp(targetW * 0.54, 24, 48)) + pulse;
      if (typeof CityPixelKit !== 'undefined') {
        CityPixelKit.drawPixelRing(ctx, 0, 22, ringR, Math.round(ringR * 0.36), '#fde047', 'rgba(251, 191, 36, 0.24)', 3);
      } else {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.strokeRect(-ringR, 14, ringR * 2, 16);
      }
    }

    const shRx = Math.round(clamp(targetW * 0.36, 16, 40));
    const shRy = Math.round(clamp(shRx * 0.34, 6, 12));
    if (typeof CityPixelKit !== 'undefined') {
      CityPixelKit.drawPixelShadow(ctx, 0, 22, shRx, shRy, 0.42, 3);
    } else {
      ctx.fillStyle = 'rgba(20, 14, 32, 0.42)';
      ctx.fillRect(-shRx, 18, shRx * 2, shRy);
    }

    // Subtle pixel-art ambient accents for special Hub NPCs (Borin now stands in front of his pixel borin_forge.png!)
    if (npcId === 'seraphina' && typeof CityPixelKit !== 'undefined') {
      CityPixelKit.drawPixelRing(ctx, 0, 22, 27 + (Math.floor(time * 2) % 2) * 3, 9, '#f9a8d4', 'rgba(244, 114, 182, 0.16)', 3);
    } else if (npcId === 'shade') {
      const sp = Math.round(Math.sin(time * 5) * 3);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(18, -18 + sp, 6, 6);
      ctx.fillStyle = '#f5d0fe';
      ctx.fillRect(20, -16 + sp, 2, 2);
    }

    const dx = Math.round(-targetW / 2);
    const dy = Math.round(22 - targetH);
    ctx.save();
    ctx.translate(0, -bob);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(nImg, dx, dy, targetW, targetH);
    ctx.restore();

    const headTopY = 22 - targetH;
    if (marker && scale <= 1.05) {
      const my = Math.round(headTopY - 16 + Math.sin(time * 6) * 3);
      // Crisp pixel-art square-bevel quest marker badge (! / ?)
      ctx.fillStyle = '#2b1e2e';
      ctx.fillRect(-10, my - 13, 20, 26);
      ctx.fillRect(-13, my - 10, 26, 20);
      ctx.fillStyle = marker === '?' ? '#22c55e' : '#facc15';
      ctx.fillRect(-10, my - 10, 20, 20);
      ctx.fillStyle = marker === '?' ? '#86efac' : '#fef08a';
      ctx.fillRect(-10, my - 10, 20, 4);
      ctx.fillStyle = '#2b1e2e'; ctx.font = '900 16px "Baloo 2"'; ctx.textAlign = 'center';
      ctx.fillText(marker, 0, my + 6);
    }

    // Crisp offscreen-culled Ambient Speech Bubble positioned cleanly above head/marker
    if (barkText && scale <= 1.05) {
      ctx.font = '800 11px Nunito';
      const tw = Math.min(240, Math.max(76, ctx.measureText(barkText).width + 18));
      const by = Math.round(headTopY - (marker ? 50 : 30));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = npcCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(Math.round(-tw / 2), by, Math.round(tw), 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.fillText(barkText, 0, by + 15);
    }
    ctx.restore();
    return;
  }

  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  const npcFallbackScale = (scale <= 1.2 ? NPC_VISUAL_SCALE : 1) * ((npcId === 'npc_herb_girl_may' || npcId === 'npc_kid_ti') ? 0.80 : 1.0);
  if (npcFallbackScale !== 1) {
    ctx.translate(0, 22);
    ctx.scale(npcFallbackScale, npcFallbackScale);
    ctx.translate(0, -22);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(10,7,20,0.38)';
  ctx.beginPath(); ctx.ellipse(0, 22, 18, 6.5, 0, 0, Math.PI * 2); ctx.fill();

  const bob = Math.sin(time * 3 + x * 0.01) * 2;
  ctx.translate(0, -bob);

  if (npcId === 'eldrin') {
    // Blue scholar robe + white beard + floating book
    ctx.fillStyle = '#1d4ed8'; ctx.beginPath(); ctx.roundRect(-13, -4, 26, 25, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-3, -4, 6, 25);
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(-11, -11); ctx.quadraticCurveTo(0, 7, 11, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(0, -22, 14, Math.PI, 0); ctx.fill(); ctx.stroke();
    // Floating magic book
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(16, -18 + Math.sin(time * 5) * 4, 12, 14); ctx.strokeRect(16, -18 + Math.sin(time * 5) * 4, 12, 14);
  } else if (npcId === 'borin') {
    // Glowing forge furnace behind Borin in world
    if (scale === 1) {
      ctx.fillStyle = '#475569'; ctx.fillRect(24, -12, 26, 28); ctx.strokeRect(24, -12, 26, 28);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(37, 2, 9 + Math.sin(time * 10) * 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.roundRect(-15, -4, 30, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5cba7'; ctx.beginPath(); ctx.arc(0, -16, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.moveTo(-12, -12); ctx.quadraticCurveTo(0, 8, 12, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hammer
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(-24, -18, 12, 8); ctx.strokeRect(-24, -18, 12, 8);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-20, -10, 4, 18); ctx.strokeRect(-20, -10, 4, 18);
  } else if (npcId === 'seraphina') {
    // Luminous white & pink priestess + golden halo
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -34, 13, 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.fillStyle = '#fce7f3'; ctx.beginPath(); ctx.roundRect(-13, -4, 26, 25, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f472b6'; ctx.fillRect(-4, -4, 8, 24);
    ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -19, 13.5, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
  } else if (npcId === 'shade') {
    // Shrouded purple dark merchant + glowing lantern
    ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.roundRect(-14, -6, 28, 28, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.arc(0, -17, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#090514'; ctx.beginPath(); ctx.arc(0, -15, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(-4, -15, 2.5, 0, Math.PI * 2); ctx.arc(4, -15, 2.5, 0, Math.PI * 2); ctx.fill();
    drawGlowSprite(ctx, 19, -4, 18, '#c084fc', 0.65);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.arc(19, -4, 6, 0, Math.PI * 2); ctx.fill();
  } else if (npcId === 'carpenter') {
    // Master Carpenter Cedric: warm leather apron, ochre cap, wooden mallet & chisel
    ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.roundRect(-14, -4, 28, 25, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d97706'; ctx.fillRect(-9, 0, 18, 20); ctx.strokeRect(-9, 0, 18, 20);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-9, 5, 18, 4);
    ctx.fillStyle = '#fde2c4'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Friendly eyes & beard
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-4.5, -16, 2, 0, Math.PI * 2); ctx.arc(4.5, -16, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(0, -20, 13.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(-13, -23, 26, 4.5); ctx.strokeRect(-13, -23, 26, 4.5);
    // Wooden carpenter mallet in hand
    ctx.fillStyle = '#78350f'; ctx.fillRect(15, -10, 4, 20); ctx.strokeRect(15, -10, 4, 20);
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(11, -18, 13, 9, 2); ctx.fill(); ctx.stroke();
  } else if (typeof STORY_CH1 !== 'undefined' && STORY_CH1.getNpcDef && STORY_CH1.getNpcDef(npcId)) {
    // 12 Story & Villager NPCs (pure crisp 2D flat cartoon, zero shadowBlur)
    const sn = STORY_CH1.getNpcDef(npcId);
    const pal = sn.palette || {};
    if (inRange && scale <= 1.05) {
      const pulse = 1 + Math.sin(time * 8) * 0.07;
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.20)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 22, 30 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Torso & collar/trim
    ctx.fillStyle = pal.robe || '#334155';
    ctx.beginPath(); ctx.roundRect(-13, -4, 26, 24, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.trim || '#fbbf24';
    ctx.fillRect(-3.5, -3, 7, 22);
    // Head
    ctx.fillStyle = pal.skin || '#fde68a';
    ctx.beginPath(); ctx.arc(0, -16, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Expressive eyes
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-4.2, -16, 1.8, 0, Math.PI * 2); ctx.arc(4.2, -16, 1.8, 0, Math.PI * 2); ctx.fill();
    // Hair & Hat variant
    const hat = pal.hat || 'none';
    const hc = pal.hatColor || pal.hair || '#475569';
    if (hat === 'hood') {
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.arc(0, -19, 14, Math.PI * 0.85, Math.PI * 2.15); ctx.fill(); ctx.stroke();
    } else if (hat === 'straw') {
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.ellipse(0, -25, 19, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -27, 10, Math.PI, 0); ctx.fill(); ctx.stroke();
    } else if (hat === 'chef') {
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.roundRect(-10, -35, 20, 12, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-5, -35, 6, 0, Math.PI * 2); ctx.arc(5, -35, 6, 0, Math.PI * 2); ctx.fill();
    } else if (hat === 'helm') {
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.arc(0, -19, 13.5, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.trim || '#34d399';
      ctx.fillRect(-2, -33, 4, 7); ctx.strokeRect(-2, -33, 4, 7);
    } else if (hat === 'ribbon') {
      ctx.fillStyle = pal.hair || '#78350f';
      ctx.beginPath(); ctx.arc(0, -20, 13, Math.PI * 0.9, Math.PI * 2.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hc;
      ctx.beginPath(); ctx.arc(9, -27, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (hat === 'bandage') {
      ctx.fillStyle = hc;
      ctx.fillRect(-13, -25, 26, 7); ctx.strokeRect(-13, -25, 26, 7);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(4, -23, 4, 3);
    } else {
      ctx.fillStyle = pal.hair || '#334155';
      ctx.beginPath(); ctx.arc(0, -20, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.fill(); ctx.stroke();
      if (hat === 'bandana' || hat === 'cap' || hat === 'shawl') {
        ctx.fillStyle = hc;
        ctx.fillRect(-12, -25, 24, 5); ctx.strokeRect(-12, -25, 24, 5);
      }
    }
    // Signature handheld prop
    const prop = pal.prop || '';
    if (prop === 'void_orb') {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath(); ctx.arc(17, -14 + Math.sin(time * 5) * 3, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (prop === 'spear' || prop === 'cane') {
      ctx.fillStyle = prop === 'spear' ? '#94a3b8' : '#b45309';
      ctx.fillRect(15, -24, 3.5, 42); ctx.strokeRect(15, -24, 3.5, 42);
      if (prop === 'spear') {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(16.75, -34); ctx.lineTo(22, -22); ctx.lineTo(11.5, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (prop === 'hammer' || prop === 'chipped_axe') {
      ctx.fillStyle = '#78350f'; ctx.fillRect(14, -14, 3.5, 22); ctx.strokeRect(14, -14, 3.5, 22);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(10, -20, 11, 7); ctx.strokeRect(10, -20, 11, 7);
    } else if (prop === 'wood_sword') {
      ctx.fillStyle = '#b45309'; ctx.fillRect(14, -22, 4, 24); ctx.strokeRect(14, -22, 4, 24);
    } else if (prop === 'herbs' || prop === 'bread') {
      ctx.fillStyle = prop === 'herbs' ? '#4ade80' : '#facc15';
      ctx.beginPath(); ctx.arc(-15, 2, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (prop === 'lantern' || prop === 'mug') {
      ctx.fillStyle = prop === 'lantern' ? '#fde047' : '#d97706';
      ctx.beginPath(); ctx.roundRect(13, -6, 8, 10, 2); ctx.fill(); ctx.stroke();
    } else if (prop === 'scroll' || prop === 'satchel') {
      ctx.fillStyle = prop === 'scroll' ? '#fef3c7' : '#92400e';
      ctx.fillRect(-19, -4, 9, 12); ctx.strokeRect(-19, -4, 9, 12);
    }
  } else {
    // Lost Knight
    ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.roundRect(-12, -4, 24, 24, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#14101f'; ctx.fillRect(-7, -18, 14, 4);
  }

  // Quest / Action Marker (! yellow or ? green)
  if (marker && scale === 1) {
    const my = -48 + Math.sin(time * 6) * 4;
    ctx.fillStyle = marker === '?' ? '#22c55e' : '#facc15';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, my, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '900 16px "Baloo 2"'; ctx.textAlign = 'center';
    ctx.fillText(marker, 0, my + 6);
  }

  // Crisp offscreen-culled NPC Ambient Speech Bubble (zero shadowBlur!)
  if (barkText && scale <= 1.05) {
    const sn = (typeof STORY_CH1 !== 'undefined' && STORY_CH1.getNpcDef) ? STORY_CH1.getNpcDef(npcId) : null;
    const borderCol = (sn && sn.palette && sn.palette.accent) ? sn.palette.accent : '#fbbf24';
    ctx.font = '800 11px Nunito';
    const tw = Math.min(240, Math.max(76, ctx.measureText(barkText).width + 18));
    const by = marker ? -84 : -66;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, by, tw, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.fillText(barkText, 0, by + 15);
  }
  ctx.restore();
}

/* ==================== 19 WEAPON PROPS + 5 BOSS CRAFTS IN HAND ==================== */
function drawWeaponProp(ctx, type, rarityId, angle, customSprite = null, time = 0, weaponScale = 1) {
  const col = RARITIES[rarityId || 0].color;
  const wScale = Math.max(0.5, weaponScale || 1);
  ctx.save();
  ctx.rotate(angle);

  const wMap = typeof WEAPON_SPRITE_MAP !== 'undefined' ? WEAPON_SPRITE_MAP : {};
  const wKey = (customSprite && SpriteMgr.weaponSprites[customSprite]) ? customSprite : (wMap[type] && SpriteMgr.weaponSprites[wMap[type]] ? wMap[type] : null);
  if (wKey && SpriteMgr.weaponSprites[wKey]) {
    const img = SpriteMgr.weaponSprites[wKey];
    if (img.complete && img.naturalWidth > 0) {
      const wMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.weaponMeta) ? SpriteMgr.weaponMeta[wKey] : null;
      if (wKey === 'inferno_blade' || wKey === 'treant_longbow' || rarityId >= 3) {
        drawGlowSprite(ctx, 0, Math.round(-24 * wScale), Math.round(30 * wScale), wKey === 'inferno_blade' ? '#f97316' : wKey === 'treant_longbow' ? '#4ade80' : col, 0.42);
      }
      const defDeg = (wMeta && typeof wMeta.defaultAngle === 'number') ? wMeta.defaultAngle : (wKey === 'inferno_blade' ? 45 : 0);
      if (defDeg) ctx.rotate((-defDeg * Math.PI) / 180);

      const aspect = (wMeta && wMeta.aspectRatio) || (img.naturalWidth / Math.max(1, img.naturalHeight));
      const fallbackMax = wKey === 'grimoire' ? 34 : wKey === 'gauntlets' ? 34 : wKey === 'daggers' ? 40 : wKey === 'revolver' ? 42 : wKey === 'void_twin_daggers' ? 44 : wKey === 'longbow' ? 48 : wKey === 'treant_longbow' ? 52 : wKey === 'inferno_blade' ? 58 : 54;
      const targetMax = ((wMeta && wMeta.targetMax) ? wMeta.targetMax : fallbackMax) * wScale;
      const drawW = Math.max(8, Math.round(aspect >= 1 ? targetMax : targetMax * aspect));
      const drawH = Math.max(8, Math.round(aspect >= 1 ? targetMax / aspect : targetMax));
      const pivotX = (wMeta && typeof wMeta.pivotX === 'number') ? wMeta.pivotX : 0.5;
      const pivotY = (wMeta && typeof wMeta.pivotY === 'number')
        ? wMeta.pivotY
        : ((wKey === 'grimoire' || wKey === 'longbow' || wKey === 'treant_longbow' || wKey === 'gauntlets') ? 0.60 : 0.84);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(-pivotX * drawW), Math.round(-pivotY * drawH), drawW, drawH);
      ctx.restore();
      return;
    }
  }

  if (wScale !== 1) ctx.scale(wScale, wScale);
  if (rarityId >= 3) drawGlowSprite(ctx, 0, -24, 24, col, 0.36);
  const wk = customSprite || wMap[type] || 'greatsword';
  const cKey = `wep_${wk}_r${rarityId || 0}`;
  ArtCache.draw(ctx, cKey, 64, 84, 32, 68, g => {
    g.lineWidth = 2.3; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round';
    const bladeCol = rarityId >= 2 ? col : '#e2e8f0';

    if (wk === 'golden_ancient_sword' || wk === 'sword' || wk === 'greatsword' || wk === 'katana' || wk === 'daggers' || wk === 'void_twin_daggers') {
      const len = (wk === 'daggers' || wk === 'void_twin_daggers') ? 28 : wk === 'greatsword' ? 50 : wk === 'katana' ? 46 : 38;
      const bw = (wk === 'daggers' || wk === 'void_twin_daggers') ? 5.5 : wk === 'greatsword' ? 12 : wk === 'katana' ? 5.5 : 8;
      const fillC = wk === 'golden_ancient_sword' ? '#facc15' : wk === 'void_twin_daggers' ? '#c084fc' : bladeCol;
      g.fillStyle = '#78350f'; g.fillRect(-2.5, -5, 5, 10); g.strokeRect(-2.5, -5, 5, 10);
      g.fillStyle = wk === 'void_twin_daggers' ? '#a855f7' : '#fbbf24';
      g.beginPath(); g.roundRect(-8, -8, 16, 4, 2); g.fill(); g.stroke();
      g.fillStyle = fillC;
      g.beginPath();
      if (wk === 'katana') {
        g.moveTo(-2.5, -8); g.quadraticCurveTo(-5, -len * 0.6, -2, -len - 7); g.lineTo(2.5, -len); g.quadraticCurveTo(0, -len * 0.55, 2.5, -8);
      } else {
        g.moveTo(-bw / 2, -8); g.lineTo(-bw / 2, -len); g.lineTo(0, -len - 8); g.lineTo(bw / 2, -len); g.lineTo(bw / 2, -8);
      }
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.4; g.globalAlpha = 0.65;
      g.beginPath(); g.moveTo(-bw * 0.18, -11); g.lineTo(-bw * 0.12, -len - 2); g.stroke();
      g.globalAlpha = 1;
      if (wk === 'golden_ancient_sword' || wk === 'greatsword') {
        g.fillStyle = '#fef08a'; g.beginPath(); g.arc(0, -14, 2.6, 0, Math.PI * 2); g.fill();
      }
    } else if (wk === 'spear') {
      g.fillStyle = '#78350f'; g.fillRect(-2, -46, 4, 54); g.strokeRect(-2, -46, 4, 54);
      g.fillStyle = '#fbbf24'; g.fillRect(-4, -42, 8, 4); g.strokeRect(-4, -42, 8, 4);
      g.fillStyle = bladeCol;
      g.beginPath(); g.moveTo(0, -63); g.lineTo(7.5, -42); g.lineTo(0, -35); g.lineTo(-7.5, -42); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; g.globalAlpha = 0.55; g.beginPath(); g.moveTo(0, -61); g.lineTo(-3, -43); g.lineTo(0, -40); g.closePath(); g.fill();
    } else if (wk === 'shuriken') {
      g.fillStyle = bladeCol;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        g.lineTo(Math.cos(a) * 14, -18 + Math.sin(a) * 14);
        g.lineTo(Math.cos(a + 0.78) * 4.5, -18 + Math.sin(a + 0.78) * 4.5);
      }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(0, -18, 3, 0, Math.PI * 2); g.fill();
    } else if (wk === 'gauntlets') {
      g.fillStyle = rarityId >= 2 ? col : '#fb923c';
      g.beginPath(); g.roundRect(-9, -17, 18, 18, 6); g.fill(); g.stroke();
      g.fillStyle = '#fde047'; g.fillRect(-7, -14, 14, 4.5); g.strokeRect(-7, -14, 14, 4.5);
      g.fillStyle = '#ea580c'; g.fillRect(-7, -7, 14, 4);
    } else if (wk === 'revolver' || wk === 'plasma_gun') {
      const bodyCol = wk === 'plasma_gun' ? '#0284c7' : '#94a3b8';
      g.fillStyle = wk === 'plasma_gun' ? '#1e293b' : '#78350f';
      g.beginPath(); g.roundRect(-5, -9, 9, 13, 3); g.fill(); g.stroke();
      g.fillStyle = bodyCol;
      g.beginPath(); g.roundRect(-5, -23, 21, 10, 3); g.fill(); g.stroke();
      g.fillStyle = wk === 'plasma_gun' ? '#38bdf8' : '#e2e8f0';
      g.fillRect(0, -21, 13, 4);
      if (wk === 'plasma_gun') { g.fillStyle = '#fde047'; g.beginPath(); g.arc(15, -18, 3.2, 0, Math.PI * 2); g.fill(); }
    } else if (wk === 'battle_axe' || wk === 'warhammer') {
      g.fillStyle = '#78350f'; g.fillRect(-2.5, -38, 5, 46); g.strokeRect(-2.5, -38, 5, 46);
      g.fillStyle = bladeCol;
      if (wk === 'warhammer') {
        g.beginPath(); g.roundRect(-16, -44, 32, 18, 4); g.fill(); g.stroke();
        g.fillStyle = '#fde047'; g.fillRect(-13, -38, 26, 5);
      } else {
        g.beginPath();
        g.moveTo(-2, -34); g.quadraticCurveTo(-20, -40, -17, -18); g.quadraticCurveTo(-8, -22, -2, -20);
        g.moveTo(2, -34); g.quadraticCurveTo(20, -40, 17, -18); g.quadraticCurveTo(8, -22, 2, -20);
        g.fill(); g.stroke();
      }
    } else if (wk === 'longbow' || wk === 'treant_longbow' || wk === 'crossbow') {
      const woodCol = wk === 'treant_longbow' ? '#4ade80' : '#92400e';
      if (wk === 'crossbow') {
        g.fillStyle = '#78350f'; g.fillRect(-3, -24, 6, 30); g.strokeRect(-3, -24, 6, 30);
        g.strokeStyle = col; g.lineWidth = 4;
        g.beginPath(); g.arc(0, -16, 15, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      } else {
        g.strokeStyle = INK; g.lineWidth = 6.5; g.beginPath(); g.arc(0, -6, 18, -Math.PI * 0.65, Math.PI * 0.65); g.stroke();
        g.strokeStyle = woodCol; g.lineWidth = 3.8; g.beginPath(); g.arc(0, -6, 18, -Math.PI * 0.65, Math.PI * 0.65); g.stroke();
        g.strokeStyle = '#e2e8f0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8, -22); g.lineTo(-8, 10); g.stroke();
      }
      g.strokeStyle = col; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-8, -6); g.lineTo(18, -6); g.stroke();
      g.fillStyle = '#fde047'; g.beginPath(); g.moveTo(21, -6); g.lineTo(14, -10); g.lineTo(14, -2); g.closePath(); g.fill();
    } else if (wk === 'grimoire') {
      g.fillStyle = col; g.beginPath(); g.roundRect(-10, -24, 20, 24, 4); g.fill(); g.stroke();
      g.fillStyle = '#14101f'; g.globalAlpha = 0.25; g.fillRect(-9, -22, 5, 20); g.globalAlpha = 1;
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(2, -12, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (wk === 'orb' || wk === 'frostheart_orb' || wk === 'censer') {
      const oc = wk === 'frostheart_orb' ? '#38bdf8' : rarityId >= 1 ? col : '#38bdf8';
      if (wk === 'censer') { g.fillStyle = '#78350f'; g.fillRect(-2, -14, 4, 20); g.strokeRect(-2, -14, 4, 20); }
      g.fillStyle = oc; g.beginPath(); g.arc(0, -20, 10.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; g.globalAlpha = 0.72; g.beginPath(); g.arc(-3.5, -23.5, 3, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1; g.strokeStyle = '#fde047'; g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(0, -20, 14, 4.5, -0.45, 0, Math.PI * 2); g.stroke();
    } else if (wk === 'staff' || wk === 'bone_staff') {
      g.fillStyle = wk === 'bone_staff' ? '#e7e5e4' : '#78350f';
      g.fillRect(-2.5, -36, 5, 44); g.strokeRect(-2.5, -36, 5, 44);
      g.fillStyle = wk === 'bone_staff' ? '#4ade80' : rarityId >= 1 ? col : '#c084fc';
      g.beginPath(); g.moveTo(0, -52); g.lineTo(9, -40); g.lineTo(0, -29); g.lineTo(-9, -40); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#ffffff'; g.globalAlpha = 0.65; g.beginPath(); g.arc(-2, -42, 2.5, 0, Math.PI * 2); g.fill();
    } else { // scythe / pharaoh_scythe
      const sCol = wk === 'pharaoh_scythe' ? '#fbbf24' : rarityId >= 2 ? col : '#84cc16';
      g.fillStyle = '#334155'; g.fillRect(-2.5, -40, 5, 48); g.strokeRect(-2.5, -40, 5, 48);
      g.fillStyle = sCol;
      g.beginPath(); g.moveTo(0, -40); g.quadraticCurveTo(26, -40, 22, -14); g.quadraticCurveTo(11, -27, 0, -29); g.closePath();
      g.fill(); g.stroke();
      if (wk === 'pharaoh_scythe') {
        g.fillStyle = '#2dd4bf'; g.beginPath(); g.arc(3, -34, 3.2, 0, Math.PI * 2); g.fill();
      }
    }
  });

  if (rarityId >= 5 && time > 0) {
    const ox = Math.cos(time * 5) * 9, oy = -26 + Math.sin(time * 5) * 9;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(ox, oy, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const HERO_DIR_IDX = { down: 0, left: 1, right: 2, up: 3 };

function drawHeroVisual(ctx, heroId, opts) {
  const {
    x, y, time = 0, moving = false, facing = 1, dir = null,
    swingProgress = 0, weaponType = null, weaponRarity = 0, weaponSprite = null,
    scale = 1, visualScale = undefined, iFrame = 0, hitFlash = 0, showWeapon = true, fever = false, mist = false,
    ragnarShield = false, holyShield = false, bloodThirst = false, dragonSoul = false, necroEmpowered = false,
    rooted = false, slowed = false
  } = opts;
  const vs = Math.max(0.5, visualScale !== undefined ? visualScale : (opts.scale !== undefined ? 1 : PLAYER_VISUAL_SCALE));
  const hDef = getHeroDef(heroId);
  const resolvedDir = dir || ((facing < 0) ? 'left' : 'right');
  const dirIdx = HERO_DIR_IDX[resolvedDir] !== undefined ? HERO_DIR_IDX[resolvedDir] : 0;
  const isCustom = !!(typeof SpriteMgr !== 'undefined' && SpriteMgr.customFlags && SpriteMgr.customFlags[heroId]);
  const sheet = (!isCustom && typeof SpriteMgr !== 'undefined' && SpriteMgr.heroSheets) ? SpriteMgr.heroSheets[heroId] : null;
  const useSheet = !!(sheet && sheet.complete && sheet.naturalWidth > 0);
  const meta = (useSheet && typeof SpriteMgr !== 'undefined' && SpriteMgr.heroMeta) ? SpriteMgr.heroMeta[heroId] : null;
  const hasBakedShadow = !!(useSheet && meta && meta.hasBakedShadow);
  const customImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.sprites) ? SpriteMgr.sprites[heroId] : null;
  const useCustomImg = !useSheet && !!(customImg && customImg.complete && customImg.naturalWidth > 0);

  // Precompute bottom-center anchored dimensions so shadow, auras, weapon pivots & overlays stay perfectly synced
  let sheetFw = 0, sheetFh = 0, drawW = Math.round(36 * vs), drawH = Math.round(HERO_BASE_HEIGHT * vs);
  if (useSheet) {
    sheetFw = (meta && meta.frameWidth) || Math.floor(sheet.naturalWidth / 4);
    sheetFh = (meta && meta.frameHeight) || sheet.naturalHeight;
    drawH = Math.round(HERO_BASE_HEIGHT * vs);
    drawW = Math.max(12, Math.round(drawH * (sheetFw / Math.max(1, sheetFh))));
  } else if (useCustomImg) {
    drawH = Math.round(70 * vs);
    drawW = Math.max(12, Math.round(drawH * (customImg.naturalWidth / Math.max(1, customImg.naturalHeight))));
  }
  const footY = HERO_FOOT_Y;
  const bodyCenterY = Math.round(footY - drawH * 0.48);

  const bob = useSheet
    ? (moving ? Math.round(Math.abs(Math.sin(time * 12)) * Math.max(2, Math.round(2 * vs))) : 0)
    : (moving ? Math.abs(Math.sin(time * 13)) * 5 * vs : Math.sin(time * 3.4) * 1.8 * vs);
  const tilt = useSheet ? 0 : (moving ? Math.sin(time * 13) * 0.065 : 0);
  const breathe = useSheet ? 1 : (1 + Math.sin(time * 3.4) * 0.022);

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (scale !== 1) ctx.scale(scale, scale);

  if (fever) {
    ctx.save();
    ctx.translate(0, footY);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
    ctx.globalAlpha = 0.65 + Math.sin(time * 10) * 0.2;
    ctx.beginPath(); ctx.ellipse(0, 0, Math.round(32 * vs), Math.round(12 * vs), 0, 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.scale(1, 0.38); ctx.rotate(time * 2.8);
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 6]);
    const fevR = Math.round(38 * vs);
    ctx.beginPath(); ctx.arc(0, 0, fevR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5;
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(Math.cos(a) * fevR, Math.sin(a) * fevR, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }

  // Hero Active Skill Buff Ground Auras (Morwen E, Vlad E, Ryujin E, Ragnar E Shield!)
  if (necroEmpowered) {
    ctx.save(); ctx.translate(0, footY); ctx.scale(1, 0.38); ctx.rotate(time * 2.4);
    ctx.strokeStyle = '#bef264'; ctx.lineWidth = 3.2; ctx.setLineDash([9, 6]);
    ctx.beginPath(); ctx.arc(0, 0, Math.round(34 * vs), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, Math.round(24 * vs), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (bloodThirst) {
    drawGlowSprite(ctx, 0, bodyCenterY + Math.round(8 * vs), Math.round(34 * vs), '#f43f5e', 0.38);
    ctx.save(); ctx.translate(0, footY - 2); ctx.scale(1, 0.4); ctx.rotate(-time * 3.2);
    ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, Math.round(33 * vs), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  if (dragonSoul) {
    drawGlowSprite(ctx, 0, bodyCenterY, Math.round(42 * vs), '#fb923c', 0.48);
    ctx.save(); ctx.translate(0, footY); ctx.scale(1, 0.38); ctx.rotate(time * 3.6);
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3.5; ctx.setLineDash([12, 6]);
    ctx.beginPath(); ctx.arc(0, 0, Math.round(36 * vs), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  if (!hasBakedShadow) {
    const shRx = Math.round(Math.max(17 * vs, drawW * 0.46));
    const shRy = Math.round(Math.max(6, shRx * 0.34));
    ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
    ctx.beginPath(); ctx.ellipse(0, footY, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();
  }

  if (mist) {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.42)';
    ctx.beginPath(); ctx.arc(0, bodyCenterY, Math.round((28 + Math.sin(time * 18) * 4) * vs), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.52;
  } else if (iFrame > 0 && Math.floor(time * 28) % 2 === 0) {
    ctx.globalAlpha = 0.55;
  }

  const isDual = weaponType === 'dagger' || weaponType === 'Dao Găm' || weaponType === 'gloves' || weaponType === 'Găng Tay Đấm Bốc' || weaponSprite === 'void_twin_daggers' || weaponSprite === 'daggers' || weaponSprite === 'gauntlets';
  const isFirearm = weaponType === 'gun' || weaponType === 'Súng' || weaponSprite === 'revolver';
  const isBow = weaponType === 'bow' || weaponType === 'Cung' || weaponSprite === 'longbow' || weaponSprite === 'treant_longbow';
  const isBook = weaponType === 'book' || weaponType === 'Sách' || weaponSprite === 'grimoire';
  let sw;
  if (swingProgress > 0) {
    if (isFirearm) sw = Math.PI * 0.5 - Math.sin(swingProgress * Math.PI) * 0.34;
    else if (isBow) sw = Math.PI * 0.5 - Math.sin(swingProgress * Math.PI) * 0.24;
    else if (isBook) sw = 0.22 - Math.sin(swingProgress * Math.PI) * 0.36;
    else sw = -1.45 + swingProgress * 2.9;
  } else {
    sw = isFirearm ? (0.88 + Math.sin(time * 4) * 0.06) : (0.42 + Math.sin(time * 4) * 0.08);
  }

  const drawHeroOverlays = () => {
    if (ragnarShield) {
      const sp = 1 + Math.sin(time * 9) * 0.04;
      const shA = 0.78 + Math.sin(time * 10) * 0.14;
      const shSize = Math.round(92 * sp * vs);
      const drewRag = AdditiveBatch.active
        ? AdditiveBatch.pushVfx('fx_shield_ragnar', x, y + bodyCenterY * scale, shSize * scale, shSize * scale, time * 2.1, shA, 1)
        : (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
          SpriteMgr.drawVfx(ctx, 'fx_shield_ragnar', 0, bodyCenterY, shSize, shSize, time * 2.1, shA, true, 1));
      if (!drewRag) {
        ctx.save();
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, bodyCenterY, Math.round(34 * sp * vs), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.8; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(0, bodyCenterY, Math.round(38 * sp * vs), time * 2, time * 2 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }
    } else if (holyShield) {
      const sp = 1 + Math.sin(time * 6) * 0.035;
      const shA = 0.70 + Math.sin(time * 7.5) * 0.14;
      const shSize = Math.round(88 * sp * vs);
      const drewHoly = AdditiveBatch.active
        ? AdditiveBatch.pushVfx('fx_shield_holy', x, y + bodyCenterY * scale, shSize * scale, shSize * scale, time * 0.65, shA, 1)
        : (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
          SpriteMgr.drawVfx(ctx, 'fx_shield_holy', 0, bodyCenterY, shSize, shSize, time * 0.65, shA, true, 1));
      if (!drewHoly) {
        ctx.save();
        ctx.fillStyle = 'rgba(96, 165, 250, 0.15)';
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, bodyCenterY, Math.round(33 * sp * vs), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    if (rooted) {
      ctx.save(); ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, footY - 4, Math.round(22 * vs), Math.round(9 * vs), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, footY - 10, Math.round(18 * vs), Math.round(7 * vs), 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (slowed) {
      ctx.save(); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.ellipse(0, footY - 2, Math.round(24 * vs), Math.round(9 * vs), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
    }
  };

  if (useSheet) {
    const sx = dirIdx * sheetFw;
    const dw = drawW;
    const dh = drawH;
    const dx = Math.round(-dw / 2);
    const dy = Math.round(footY - dh);

    const drawWeaponsFor4Dir = () => {
      if (!showWeapon || !weaponType) return;
      const wFlip = resolvedDir === 'left' ? -1 : 1;
      const handX = Math.round(resolvedDir === 'left' ? -dw * 0.30 : (resolvedDir === 'up' ? dw * 0.28 : dw * 0.32));
      const handY = Math.round(footY - dh * (resolvedDir === 'up' ? 0.49 : 0.47));
      if (isDual) {
        const offHandX = Math.round(resolvedDir === 'left' ? dw * 0.26 : -dw * 0.28);
        const offHandY = Math.round(footY - dh * 0.45);
        ctx.save();
        ctx.translate(offHandX, offHandY);
        ctx.scale(-wFlip, 1);
        drawWeaponProp(ctx, weaponType, weaponRarity, sw * 0.85, weaponSprite, time, vs);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(handX, handY);
      ctx.scale(wFlip, 1);
      drawWeaponProp(ctx, weaponType, weaponRarity, sw, weaponSprite, time, vs);
      ctx.restore();
    };

    ctx.save();
    ctx.translate(0, -bob);
    ctx.imageSmoothingEnabled = false;
    if (resolvedDir === 'up') drawWeaponsFor4Dir();
    ctx.drawImage(sheet, sx, 0, sheetFw, sheetFh, dx, dy, dw, dh);
    if (hitFlash > 0) {
      const wMask = SpriteTintCache.getMask(`hero_${heroId}_d${dirIdx}`, sheet, '#ffffff', sx, 0, sheetFw, sheetFh);
      if (wMask) {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = 0.7;
        ctx.drawImage(wMask, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
    }
    if (resolvedDir !== 'up') drawWeaponsFor4Dir();
    ctx.restore();
    drawHeroOverlays();
    ctx.restore();
    return;
  }

  if (useCustomImg) {
    const targetH = drawH;
    const targetW = drawW;
    const drawX = Math.round(-targetW / 2);
    const drawY = Math.round(footY - targetH);
    const fastImg = getFastSprite(customImg);
    ctx.save();
    ctx.translate(0, Math.round(-bob));
    ctx.scale(facing, 1);
    ctx.rotate(tilt);
    ctx.scale(1 / breathe, breathe);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fastImg, drawX, drawY, targetW, targetH);
    if (hitFlash > 0) {
      const wMask = SpriteTintCache.getMask('hero_' + heroId, fastImg, '#ffffff');
      if (wMask) { ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.7; ctx.drawImage(wMask, drawX, drawY, targetW, targetH); ctx.globalAlpha = 1; }
    }

    if (showWeapon && weaponType) {
      const handY = Math.round(footY - targetH * 0.51);
      const offHandY = Math.round(footY - targetH * 0.48);
      if (isDual) {
        ctx.save();
        ctx.translate(Math.round(-targetW * 0.3), offHandY);
        ctx.scale(-1, 1);
        drawWeaponProp(ctx, weaponType, weaponRarity, sw * 0.85, weaponSprite, time, vs);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(Math.round(targetW * 0.34), handY);
      drawWeaponProp(ctx, weaponType, weaponRarity, sw, weaponSprite, time, vs);
      ctx.restore();
    }
    ctx.restore();
    drawHeroOverlays();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(0, Math.round(-bob));
  if (vs !== 1) { ctx.translate(0, footY); ctx.scale(vs, vs); ctx.translate(0, -footY); }
  ctx.fillStyle = hDef.accent; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -16, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-11, -4, 22, 18, 6); ctx.fill(); ctx.stroke();
  if (showWeapon && weaponType) {
    ctx.save();
    ctx.translate(facing * 16, -6);
    drawWeaponProp(ctx, weaponType, weaponRarity, sw, weaponSprite, time, 1);
    ctx.restore();
  }
  ctx.restore();
  drawHeroOverlays();
  ctx.restore();
}

function drawTurret(ctx, sm, time) {
  ctx.save(); ctx.translate(Math.round(sm.x), Math.round(sm.y));
  const aimA = sm.aim || 0;
  const ovCol = sm.overdrive ? '#facc15' : '#38bdf8';

  if (sm.isDrone) {
    // Floating tactical Nova Guard Drone (Branch B — nova_drone.png with horizontal target flip + smooth bob!)
    const bob = Math.round(Math.sin(time * 5 + (sm.id || 0) * 5) * 4);
    ctx.fillStyle = 'rgba(10,7,20,0.36)'; ctx.beginPath(); ctx.ellipse(0, 14, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.translate(0, -14 + bob);
    const dImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.nova_drone : null;
    if (dImg && dImg.complete && dImg.naturalWidth > 0) {
      if (sm.overdrive) drawGlowSprite(ctx, 0, 0, 32, '#facc15', 0.42);
      const { w: targetW, h: targetH } = getPropDrawDims('nova_drone', dImg, 52);
      ctx.save();
      ctx.scale(Math.cos(aimA) >= 0 ? 1 : -1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(getFastSprite(dImg), Math.round(-targetW * 0.5), Math.round(-targetH * 0.52), targetW, targetH);
      ctx.restore();
    } else {
      ctx.strokeStyle = ovCol; ctx.lineWidth = 2; ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.arc(0, 0, 20 + Math.sin(time * 10) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(-11, 2, 5, 0, Math.PI * 2); ctx.arc(11, 2, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.arc(Math.cos(aimA) * 5, Math.sin(aimA) * 3, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } else {
    const tImg = typeof SpriteMgr !== 'undefined' && SpriteMgr.mobSprites ? SpriteMgr.mobSprites.turret : null;
    const tScale = MONSTER_VISUAL_SCALE;
    ctx.fillStyle = 'rgba(10,7,20,0.44)'; ctx.beginPath(); ctx.ellipse(0, 16, Math.round(22 * tScale), Math.round(7.5 * tScale), 0, 0, Math.PI * 2); ctx.fill();
    // Base targeting tech ring
    ctx.save();
    ctx.translate(0, 14); ctx.scale(1, 0.36); ctx.rotate(time * 2.2);
    ctx.strokeStyle = ovCol; ctx.lineWidth = 2.6; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, Math.round(28 * tScale), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    let turretBarTopY = Math.round(sm.y - 42 * tScale);
    if (tImg && tImg.complete && tImg.naturalWidth > 0) {
      const tMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.mobMeta) ? SpriteMgr.mobMeta.turret : null;
      const aspect = (tMeta && tMeta.aspectRatio) || (tImg.naturalWidth / Math.max(1, tImg.naturalHeight));
      const targetH = Math.round(58 * tScale);
      const targetW = Math.round(targetH * aspect);
      turretBarTopY = Math.round(sm.y - targetH + 8);
      const defFace = (tMeta && tMeta.defaultFacing) || 'right';
      const wantDir = Math.cos(aimA) >= 0 ? 'right' : 'left';
      ctx.scale(wantDir !== defFace ? -1 : 1, 1);
      if (sm.overdrive) drawGlowSprite(ctx, 0, Math.round(-targetH * 0.25), Math.round(34 * tScale), '#facc15', 0.45);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(getFastSprite(tImg), Math.round(-targetW / 2), Math.round(-targetH + 18), targetW, targetH);
      ctx.restore();
    } else {
      ctx.translate(0, 16); ctx.scale(tScale, tScale); ctx.translate(0, -16);
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.roundRect(-14, -4, 28, 16, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const pulse = 4 + Math.sin(time * 12) * 1.2;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.arc(Math.cos(aimA) * 5, -10 + Math.sin(aimA) * 5, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const bw = Math.round(34 * tScale);
    ctx.fillStyle = INK; ctx.fillRect(Math.round(sm.x - bw / 2) - 1, turretBarTopY - 1, bw + 2, 6);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(Math.round(sm.x - bw / 2), turretBarTopY, Math.round(bw * clamp(sm.life / 20, 0, 1)), 4);
    return;
  }
  const bw = 34;
  ctx.fillStyle = INK; ctx.fillRect(sm.x - bw / 2 - 1, sm.y - 42, bw + 2, 6);
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(sm.x - bw / 2, sm.y - 41, bw * clamp(sm.life / 20, 0, 1), 4);
}

const BOSS_AURA_COLORS = {
  slime_king: '#facc15',
  goblin_warlord: '#fb923c',
  swamp_hydra: '#a3e635',
  swamp_scorpion_boss: '#a855f7',
  treant: '#4ade80',
  bone_dragon: '#eab308',
  sand_sorcerer: '#f59e0b',
  desert_stalker: '#f43f5e',
  vampire_lord: '#f43f5e',
  magma: '#fb923c',
  frost_dragon: '#38bdf8',
  void_lord: '#c084fc',
  bloodwolf: '#f43f5e',
  mimic_king: '#fbbf24'
};

/* ==================== OFFSCREEN-CACHED 2x CEL-SHADED VECTOR ENGINE ==================== */
const ArtCache = {
  _map: new Map(),
  get(key, w, h, drawFn) {
    let c = this._map.get(key);
    if (c) return c;
    if (typeof document === 'undefined') return null;
    try {
      const scale = 2;
      c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(w * scale, h * scale)
        : Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      drawFn(ctx, w, h);
      ctx.restore();
      this._map.set(key, c);
      return c;
    } catch (e) {
      return null;
    }
  },
  draw(ctx, key, w, h, ax, ay, drawFn) {
    const cached = this.get(key, w, h, (g) => {
      g.translate(ax, ay);
      drawFn(g, w, h);
    });
    if (cached) {
      ctx.drawImage(cached, -ax, -ay, w, h);
    } else {
      ctx.save();
      drawFn(ctx, w, h);
      ctx.restore();
    }
  }
};

function drawBossPhaseAura(ctx, e, bKey, time, drawW = 156, isFloating = false, floatBob = 0) {
  const baseCol = BOSS_AURA_COLORS[bKey] || '#fb923c';
  const ph = e.phase || 1;
  const shBaseRx = Math.round(clamp(drawW * 0.36, 44, 92));
  const shScale = isFloating ? clamp(1 - floatBob * 0.012, 0.80, 1.12) : 1;
  const shRx = Math.round(shBaseRx * shScale);
  const shRy = Math.round(clamp(shRx * 0.31, 13, 27));
  const ringRx = shBaseRx + 14;
  const ringRy = Math.round(ringRx * 0.32);
  ctx.save();
  // Ground shadow matched to Boss visual footprint (softly pulsing for floating bosses)
  ctx.fillStyle = isFloating ? 'rgba(10, 7, 20, 0.40)' : 'rgba(10, 7, 20, 0.54)';
  ctx.beginPath(); ctx.ellipse(0, 48, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();

  // Outer runic ring
  const ringCol = ph >= 3 ? '#ef4444' : ph === 2 ? '#fb923c' : baseCol;
  ctx.strokeStyle = ringCol;
  ctx.lineWidth = ph >= 3 ? 4.5 : ph === 2 ? 3.5 : 3;
  ctx.globalAlpha = 0.52 + Math.sin(time * (ph >= 3 ? 11 : 6)) * 0.22;
  ctx.beginPath(); ctx.ellipse(0, 48, ringRx, ringRy, 0, 0, Math.PI * 2); ctx.stroke();

  if (ph >= 2) {
    // Rotating arcane segments on Boss arena floor
    ctx.save();
    ctx.translate(0, 48);
    ctx.scale(1, 0.34);
    ctx.rotate(time * (ph >= 3 ? 2.4 : 1.25));
    ctx.strokeStyle = ph >= 3 ? '#f43f5e' : baseCol;
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(-time * 2.1);
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 14]);
    ctx.strokeStyle = ph >= 3 ? '#fde047' : '#f8fafc';
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Orbiting elemental embers/sparks rising around Boss body
    const orbCnt = ph >= 3 ? 8 : 5;
    for (let i = 0; i < orbCnt; i++) {
      const a = time * (ph >= 3 ? 3.2 : 1.9) + (Math.PI * 2 / orbCnt) * i;
      const ox = Math.cos(a) * 66;
      const oy = 30 + Math.sin(a) * 16 - ((time * 36 + i * 19) % 44);
      ctx.fillStyle = ph >= 3 ? (i % 2 === 0 ? '#ef4444' : '#fde047') : baseCol;
      ctx.globalAlpha = 0.78;
      ctx.beginPath(); ctx.arc(ox, oy, ph >= 3 ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (bKey === 'bloodwolf') {
    const wolfMiss = e.maxHp > 0 ? clamp(1 - e.hp / e.maxHp, 0, 1) : 0;
    const bwGlow = GlowCache.get('#ef4444');
    if (bwGlow) {
      ctx.globalAlpha = 0.28 + wolfMiss * 0.28;
      ctx.drawImage(bwGlow, -94, -110, 188, 188);
    }
    if (wolfMiss > 0.01) {
      const pulseSpeed = 7 + wolfMiss * 10;
      const pulse = 0.5 + 0.5 * Math.sin(time * pulseSpeed);
      const rad = 64 + wolfMiss * 24 + pulse * 6;
      ctx.save();
      ctx.translate(0, 48);
      ctx.scale(1, 0.34);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5 + wolfMiss * 3.5;
      ctx.globalAlpha = 0.55 + 0.40 * pulse;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(time * (2.2 + wolfMiss * 3.2));
      ctx.strokeStyle = wolfMiss >= 0.40 ? '#fca5a5' : '#f43f5e';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(0, 0, rad - 10, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }
  ctx.restore();
}

const MOB_SPRITE_HEIGHTS = {
  slime: 44,
  slime_grass: 48,
  goblin: 54,
  goblin_club: 54,
  goblin_archer: 56,
  goblin_caravan: 58,
  slime_toxic: 48,
  swamp_crab: 54,
  lizardman: 60,
  toxic_flower_turret: 72,
  scorpion: 52,
  desert_assassin: 56,
  desert_mage: 58,
  scarab: 50,
  bat: 54,
  lich: 62,
  slime_blood: 46,
  skeleton: 56,
  skeleton_ally: 54,
  fire_golem: 68,
  fire_lizard: 58,
  slime_fire: 48,
  slime_ice: 48,
  ice_mage: 58,
  ice_golem: 68,
  ice_troll: 72,
  golem: 64,
  voidknight: 62
};

function drawVesperShadowClone(ctx, sm, time) {
  const vs = PLAYER_VISUAL_SCALE;
  const footY = HERO_FOOT_Y;
  ctx.save();
  ctx.translate(Math.round(sm.x), Math.round(sm.y));
  const bob = Math.round(Math.abs(Math.sin(time * 12 + (sm.id || 0) * 8)) * 4.5);
  const facing = sm.facing || (Math.cos(sm.aim || 0) >= 0 ? 1 : -1);

  // Swirling shadow-cyan mist circle beneath clone feet
  ctx.save();
  ctx.translate(0, footY - 2); ctx.scale(1, 0.38); ctx.rotate(time * 3.4);
  ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.arc(0, 0, Math.round(26 * vs), 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, Math.round(18 * vs), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]); ctx.restore();

  const isVCustom = !!(typeof SpriteMgr !== 'undefined' && SpriteMgr.customFlags && SpriteMgr.customFlags.vesper);
  const vSheet = (!isVCustom && typeof SpriteMgr !== 'undefined' && SpriteMgr.heroSheets) ? SpriteMgr.heroSheets.vesper : null;
  const vImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.sprites) ? SpriteMgr.sprites.vesper : null;
  let headTopY = Math.round(footY - 72 * vs);
  if (vSheet && vSheet.complete && vSheet.naturalWidth > 0) {
    const meta = (SpriteMgr.heroMeta && SpriteMgr.heroMeta.vesper) || null;
    const fw = (meta && meta.frameWidth) || Math.floor(vSheet.naturalWidth / 4);
    const fh = (meta && meta.frameHeight) || vSheet.naturalHeight;
    const cloneDir = sm.dir || ((facing < 0) ? 'left' : 'right');
    const dIdx = HERO_DIR_IDX[cloneDir] !== undefined ? HERO_DIR_IDX[cloneDir] : 0;
    const sx = dIdx * fw;
    const targetH = Math.round(72 * vs);
    const dw = Math.round(targetH * (fw / fh));
    const dh = targetH;
    const dx = Math.round(-dw / 2);
    const dy = Math.round(footY - dh);
    headTopY = dy;
    const purpMask = SpriteTintCache.getMask('vesper_clone_p', vSheet, '#7e22ce', sx, 0, fw, fh);
    const cyanMask = SpriteTintCache.getMask('vesper_clone_c', vSheet, '#22d3ee', sx, 0, fw, fh);
    ctx.save();
    ctx.translate(0, -bob);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.72;
    if (purpMask) ctx.drawImage(purpMask, dx - 2, dy, dw, dh);
    ctx.globalAlpha = 0.42;
    ctx.drawImage(vSheet, sx, 0, fw, fh, dx, dy, dw, dh);
    if (cyanMask) {
      ctx.globalAlpha = 0.42 + Math.sin(time * 10) * 0.1;
      ctx.drawImage(cyanMask, dx + 2, dy, dw, dh);
    }
    ctx.restore();
  } else if (vImg && vImg.complete && vImg.naturalWidth > 0) {
    const fastV = getFastSprite(vImg);
    const targetH = Math.round(68 * vs);
    const targetW = Math.round(targetH * (vImg.naturalWidth / Math.max(1, vImg.naturalHeight)));
    const dx = Math.round(-targetW / 2);
    const dy = Math.round(footY - targetH);
    headTopY = dy;
    const purpMask = SpriteTintCache.getMask('vesper_clone_p', fastV, '#7e22ce');
    const cyanMask = SpriteTintCache.getMask('vesper_clone_c', fastV, '#22d3ee');
    ctx.save();
    ctx.translate(0, -bob);
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.72;
    if (purpMask) ctx.drawImage(purpMask, dx - 2, dy, targetW, targetH);
    ctx.globalAlpha = 0.42;
    ctx.drawImage(fastV, dx, dy, targetW, targetH);
    if (cyanMask) {
      ctx.globalAlpha = 0.42 + Math.sin(time * 10) * 0.1;
      ctx.drawImage(cyanMask, dx + 2, dy, targetW, targetH);
    }
    ctx.restore();
  } else {
    ctx.save(); ctx.translate(0, -bob);
    if (vs !== 1) { ctx.translate(0, footY); ctx.scale(vs, vs); ctx.translate(0, -footY); }
    ctx.scale(facing, 1); ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#581c87'; ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -16, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-10, -4, 20, 19, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22d3ee'; ctx.fillRect(2, -18, 5, 3);
    ctx.restore();
  }

  // Remaining lifetime bar positioned cleanly above clone head
  const bw = Math.round(32 * Math.max(1, vs * 0.85));
  const barY = headTopY - 10;
  ctx.fillStyle = INK; ctx.fillRect(Math.round(-bw / 2) - 1, barY, bw + 2, 5);
  ctx.fillStyle = '#22d3ee'; ctx.fillRect(Math.round(-bw / 2), barY + 1, Math.round(bw * clamp((sm.life || 0) / (sm.maxLife || 8), 0, 1)), 3);
  ctx.restore();
}

/* Dedicated 128x128 / 256x256 procedural chibi mob sprites now live in js/mobSprites.js (MobSpriteLib) */

function drawMonster(ctx, e, time) {
  if (e.isTurret) { drawTurret(ctx, e, time); return; }
  if (e.isVesperClone) { drawVesperShadowClone(ctx, e, time); return; }

  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));

  // Target aura ring under Lockdown / Seal mission mobs
  if (!e.isBoss && !e.isAlly && (e.ownerRoomId !== undefined && e.ownerRoomId !== null)) {
    const pulse = 1 + Math.sin(time * 9 + (e.id || 0)) * 0.08;
    ctx.save();
    ctx.strokeStyle = '#fb7185';
    ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 14, (e.r + 9) * pulse, (e.r + 9) * 0.42 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Morwen Empowered / Necro-Aura Skeleton Ground Ring
  if (e.isAlly && (e.empowered > 0 || e.hasNecroAura)) {
    ctx.save(); ctx.translate(0, 14); ctx.scale(1, 0.38); ctx.rotate(time * 3);
    ctx.strokeStyle = e.empowered > 0 ? '#fde047' : '#84cc16';
    ctx.lineWidth = e.empowered > 0 ? 3.2 : 2.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, (e.r || 16) + 9, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }

  // 1) Built-in Crisp Pixel-Art Boss PNGs (exact aspect ratio, smart defaultFacing flip, grounded/floating anchor)
  const bKey = e.isBoss ? (e.bossSprite || (e.mType === 'mimic' ? 'mimic_king' : e.mType)) : null;
  const bSprite = bKey && typeof SpriteMgr !== 'undefined'
    ? ((SpriteMgr.bossSprites && SpriteMgr.bossSprites[bKey]) || (SpriteMgr.ensureBossSprite ? SpriteMgr.ensureBossSprite(bKey) : null))
    : null;
  if (bSprite && bSprite.complete && bSprite.naturalWidth > 0) {
    const isSlimeKing = bKey === 'slime_king';
    const isWarlord = bKey === 'goblin_warlord';
    const isHydra = bKey === 'swamp_hydra';
    const isScorpion = bKey === 'swamp_scorpion_boss';
    const isTreant = bKey === 'treant';
    const isDesertStalker = bKey === 'desert_stalker';
    const bMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.bossMeta) ? SpriteMgr.bossMeta[bKey] : null;
    const BASE_BOSS_H = 152;
    const bossVisScale = 1 + (MONSTER_VISUAL_SCALE - 1) * 0.35;
    const scaleMult = ((bMeta && bMeta.scaleMultiplier) || (isSlimeKing ? 0.98 : isWarlord ? 1.00 : isHydra ? 1.15 : isScorpion ? 1.05 : isDesertStalker ? 0.94 : bKey === 'bone_dragon' ? 1.18 : bKey === 'mimic_king' ? 0.95 : 1.08)) * bossVisScale;
    const drawH = Math.round(BASE_BOSS_H * scaleMult);
    const aspect = (bMeta && bMeta.aspectRatio) || (bSprite.naturalWidth / bSprite.naturalHeight);
    const drawW = Math.round(drawH * aspect);
    const defaultFacing = (bMeta && bMeta.defaultFacing) || ((bKey === 'bone_dragon' || bKey === 'treant') ? 'left' : 'right');
    const isFloating = !!(bMeta ? bMeta.isFloating : (bKey === 'sand_sorcerer' || bKey === 'void_lord'));
    const desiredFacing = (e.facing || 1) >= 0 ? 'right' : 'left';
    const flipX = (desiredFacing === defaultFacing) ? 1 : -1;
    const groundY = 48;
    const centerY = -18;
    const drawX = Math.round(-drawW / 2);
    const drawY = isFloating ? Math.round(centerY - drawH / 2) : Math.round(groundY - drawH);

    // Snap world translation to integer pixel for crisp nearest-neighbor boss rendering
    ctx.translate(Math.round(e.x) - e.x, Math.round(e.y) - e.y);

    if (isDesertStalker && e.stealthed) {
      // Sát Thủ tàng hình 0.65s: chỉ lộ bóng mờ nhẹ
      ctx.save(); ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.ellipse(0, 12, 24, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    // Ch.II Scorpion Mini-Boss Burrow Ambush: underground bubbling mud mound & purple-brown seismic ripples!
    if (isScorpion && e.burrowed) {
      const pulse = 1 + Math.sin(time * 16) * 0.14;
      ctx.fillStyle = 'rgba(69, 39, 18, 0.78)';
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.ellipse(0, 10, 38 * pulse, 18 * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)'; ctx.lineWidth = 2.2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(0, 10, 52 + Math.sin(time * 12) * 8, 24 + Math.sin(time * 12) * 4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (let d = 0; d < 4; d++) {
        const da = time * 6 + d * 1.57;
        ctx.fillStyle = d % 2 === 0 ? '#78350f' : '#c084fc';
        ctx.beginPath(); ctx.arc(Math.cos(da) * 20, Math.sin(da) * 8 + 4, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.textAlign = 'center'; ctx.font = '900 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.strokeText('🕳️ ĐỘN THỔ', 0, -14); ctx.fillStyle = '#e879f9'; ctx.fillText('🕳️ ĐỘN THỔ', 0, -14);
      ctx.restore();
      return;
    }

    // Treant Drain Vine Tether (Phase 2+ glowing purple-green vine linking Treant to drained player)
    if (isTreant && e.tetherPos) {
      const txRel = e.tetherPos.x - e.x, tyRel = e.tetherPos.y - e.y;
      ctx.save();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 7.5; ctx.globalAlpha = 0.72;
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(txRel * 0.5, tyRel * 0.5 - 26 + Math.sin(time * 14) * 14, txRel, tyRel - 12); ctx.stroke();
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3.2; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(txRel * 0.5, tyRel * 0.5 - 26 + Math.sin(time * 14) * 14, txRel, tyRel - 12); ctx.stroke();
      const orbT = 1 - ((time * 2.2) % 1);
      const ox = lerp(0, txRel, orbT), oy = lerp(-44, tyRel - 12, orbT);
      ctx.fillStyle = '#bef264'; ctx.beginPath(); ctx.arc(ox, oy, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Slime King Airborne Tracking Slam: body leaps high out of frame, leaving dark oval tracking shadow on ground!
    if (isSlimeKing && e.airborne) {
      const shScale = clamp(1.15 - (e.airHeight || 0) / 520, 0.52, 1.15);
      ctx.fillStyle = 'rgba(10, 7, 20, 0.62)';
      ctx.beginPath(); ctx.ellipse(0, 14, 54 * shScale, 20 * shScale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.ellipse(0, 14, 62 * shScale, 24 * shScale, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // Draw faint high-altitude silhouette when near launch/landing
      if ((e.airHeight || 0) < 210) {
        ctx.save();
        ctx.globalAlpha = clamp(1 - (e.airHeight || 0) / 210, 0.15, 0.85);
        ctx.translate(0, -Math.round(e.airHeight || 0));
        ctx.scale(flipX * (e.squashX || 0.78), e.squashY || 1.32);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bSprite, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // Goblin Warlord Shield Rush Afterimage Ghosts
    if (isWarlord && e.chargeGhosts && e.chargeGhosts.length > 0) {
      for (const gh of e.chargeGhosts) {
        const ga = clamp((gh.life || 0) / 0.24, 0, 1) * 0.42;
        const ghDesired = (gh.facing || 1) >= 0 ? 'right' : 'left';
        const ghFlip = (ghDesired === defaultFacing) ? 1 : -1;
        ctx.save();
        ctx.translate(Math.round(gh.x - e.x), Math.round(gh.y - e.y));
        ctx.globalAlpha = ga;
        ctx.scale(ghFlip, 1);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(bSprite, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
    }

    const floatBob = isFloating ? (e.freeze > 0 ? 0 : Math.round(Math.sin(time * 3.2 + (e.id || 0) * 7) * 7)) : 0;
    const hop = isFloating
      ? 0
      : ((e.freeze > 0 ? 0 : Math.round(Math.abs(Math.sin(time * (isSlimeKing ? 4.2 : 4.5) + (e.id || 0) * 10)) * (isSlimeKing ? 5 : 4))) + Math.round(e.airHeight || 0));
    const offsetY = isFloating ? floatBob : -hop;
    const bossTopY = drawY + offsetY;
    const sqX = isSlimeKing ? (e.squashX || 1) : 1;
    const sqY = isSlimeKing ? (e.squashY || 1) : 1;
    drawBossPhaseAura(ctx, e, bKey, time, drawW, isFloating, floatBob);

    ctx.save();
    ctx.translate(0, offsetY);
    ctx.scale(flipX * sqX, sqY);
    if (e.phase >= 2) {
      drawGlowSprite(ctx, 0, drawY + Math.round(drawH * 0.5), Math.round(drawH * 0.58), e.phase >= 3 ? '#ef4444' : (BOSS_AURA_COLORS[bKey] || '#fb923c'), e.phase >= 3 ? 0.52 : 0.36, true);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bSprite, drawX, drawY, drawW, drawH);
    if (e.hitFlash > 0 || e.freeze > 0) {
      const bMask = SpriteTintCache.getMask('boss_' + bKey, bSprite, e.hitFlash > 0 ? '#ffffff' : '#38bdf8');
      if (bMask) {
        ctx.globalAlpha = e.hitFlash > 0 ? 0.72 : 0.42;
        ctx.drawImage(bMask, drawX, drawY, drawW, drawH);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // Goblin Warlord Double Shield Rush & Scorpion Boss Dash additive front trail VFX (`mob_scarab_dash`)
    if ((isWarlord && e.shieldRushing || isScorpion && e.dashTrailVfx) && typeof SpriteMgr !== 'undefined') {
      const ra = e.rushAngle !== undefined ? e.rushAngle : ((e.facing || 1) >= 0 ? 0 : Math.PI);
      if (AdditiveBatch.active) {
        AdditiveBatch.pushVfx('mob_scarab_dash', e.x + Math.cos(ra) * 34, e.y + Math.sin(ra) * 26 - 10, 148, 124, ra, 0.92, 1);
      } else if (SpriteMgr.drawVfx) {
        SpriteMgr.drawVfx(ctx, 'mob_scarab_dash', Math.cos(ra) * 34, Math.sin(ra) * 26 - 10, 148, 124, ra, 0.92, true, 1);
      }
    }

    // Swamp Hydra Coil Healing bright green regeneration aura + interrupt hint!
    if (isHydra && e.coiling) {
      const cPulse = 1 + Math.sin(time * 14) * 0.1;
      drawGlowSprite(ctx, 0, drawY + Math.round(drawH * 0.5), 86 * cPulse, '#4ade80', 0.62, true);
      ctx.save(); ctx.translate(0, 14); ctx.scale(1, 0.38); ctx.rotate(time * 4.5);
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 4; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 74 * cPulse, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.strokeText('⚕️ ĐANG HỒI MÁU — ĐÁNH ĐỂ NGẮT!', 0, bossTopY - 10);
      ctx.fillStyle = '#4ade80'; ctx.fillText('⚕️ ĐANG HỒI MÁU — ĐÁNH ĐỂ NGẮT!', 0, bossTopY - 10);
    }

    // Slime King Golden Vortex Crown Flash sparkles!
    if (isSlimeKing && e.crownGlow) {
      const cy = bossTopY + Math.round(drawH * 0.14);
      const fl = 0.6 + Math.sin(time * 24) * 0.4;
      drawGlowSprite(ctx, -6 * flipX, cy, 54 * fl, '#fef08a', 0.72, true);
      ctx.save(); ctx.translate(-6 * flipX, cy); ctx.rotate(time * 4);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-18 * fl, 0); ctx.lineTo(18 * fl, 0); ctx.moveTo(0, -18 * fl); ctx.lineTo(0, 18 * fl); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    drawStatusOverlays(ctx, e, time, 2.6, bossTopY);
    return;
  }

  // 1B) Sub-Boss Fallback Renderer (when dedicated assets/bosses/<spriteId>.png is not yet added):
  // Uses scaled 1.48x elite mob sprite + flat pixel ground aura + tiny pixel crown (ZERO shadowBlur!)
  if (e.isBoss && e.fallbackMobSprite && typeof SpriteMgr !== 'undefined' && SpriteMgr.mobSprites) {
    const fbSprite = SpriteMgr.mobSprites[e.fallbackMobSprite];
    if (fbSprite && fbSprite.complete && fbSprite.naturalWidth > 0) {
      const fbScale = (e.fallbackScale || 1.48) * MONSTER_VISUAL_SCALE;
      const mMeta = SpriteMgr.mobMeta ? SpriteMgr.mobMeta[e.fallbackMobSprite] : null;
      const aspect = (mMeta && mMeta.aspectRatio) || (fbSprite.naturalWidth / Math.max(1, fbSprite.naturalHeight));
      const baseH = MOB_SPRITE_HEIGHTS[e.fallbackMobSprite] || 56;
      const drawH = Math.round(baseH * fbScale);
      const drawW = Math.max(24, Math.round(drawH * aspect));
      const defaultFacing = (mMeta && mMeta.defaultFacing) || 'right';
      const wantDir = (e.facing || 1) >= 0 ? 'right' : 'left';
      const flipX = wantDir !== defaultFacing ? -1 : 1;
      const footY = 24;
      const hop = e.freeze > 0 ? 0 : Math.round(Math.abs(Math.sin(time * 6.5 + (e.id || 0))) * 5 + (e.airHeight || 0));
      const auraCol = e.subBossAuraColor || '#c084fc';
      const auraFill = e.subBossAuraFill || 'rgba(147, 51, 234, 0.24)';

      // Flat pixel oval ground shadow + stepped pixel aura ring (zero gradient, zero blur)
      ctx.fillStyle = 'rgba(10, 7, 20, 0.48)';
      ctx.fillRect(Math.round(-drawW * 0.36), footY - 4, Math.round(drawW * 0.72), 10);
      const pulse = Math.round(Math.sin(time * 5) * 3);
      const rx = Math.round(drawW * 0.44) + pulse;
      const ry = Math.round(rx * 0.34);
      ctx.fillStyle = auraFill;
      ctx.fillRect(-rx, footY - ry, rx * 2, ry * 2);
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 3;
      ctx.strokeRect(-rx, footY - ry, rx * 2, ry * 2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-rx + 4, footY - ry + 3, rx * 2 - 8, ry * 2 - 6);

      const drawX = Math.round(-drawW * 0.5);
      const drawY = Math.round(footY - drawH);
      const topY = drawY - hop;
      ctx.save();
      ctx.translate(0, -hop);
      ctx.scale(flipX, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(getFastSprite(fbSprite), drawX, drawY, drawW, drawH);
      if (e.hitFlash > 0 || e.freeze > 0) {
        const fbMask = SpriteTintCache.getMask('mob_' + e.fallbackMobSprite, getFastSprite(fbSprite), e.hitFlash > 0 ? '#ffffff' : '#38bdf8');
        if (fbMask) {
          ctx.globalAlpha = e.hitFlash > 0 ? 0.72 : 0.42;
          ctx.drawImage(fbMask, drawX, drawY, drawW, drawH);
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();

      // Crisp tiny pixel crown above Sub-Boss head (flat rects only!)
      const crY = topY - 14;
      ctx.fillStyle = INK;
      ctx.fillRect(-13, crY + 2, 26, 12);
      ctx.fillRect(-13, crY - 2, 6, 5);
      ctx.fillRect(-3, crY - 5, 6, 8);
      ctx.fillRect(7, crY - 2, 6, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-11, crY + 4, 22, 8);
      ctx.fillRect(-11, crY, 4, 5);
      ctx.fillRect(-2, crY - 3, 4, 8);
      ctx.fillRect(7, crY, 4, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-2, crY + 6, 4, 4);

      ctx.restore();
      drawStatusOverlays(ctx, e, time, 2.0, topY - 12);
      return;
    }
  }

  // 2) Built-in Crisp Pixel-Art Mob / Summon PNGs (bottom-center anchored, exact aspectRatio + defaultFacing!)
  const mobKey = !e.isBoss
    ? (e.isCaravan ? 'goblin_caravan' : (e.isAlly && (e.mType === 'skeleton' || e.mType === 'skeleton_archer')) ? 'skeleton_ally' : e.mType)
    : null;
  const mSprite = mobKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.mobSprites ? SpriteMgr.mobSprites[mobKey] : null;
  if (mSprite && mSprite.complete && mSprite.naturalWidth > 0) {
    const baseS = e.isElite ? 1.38 : e.giant > 0 ? 1.45 : 1.0;
    const giantMobMult = (mobKey === 'golem' || mobKey === 'fire_golem' || mobKey === 'ice_golem' || mobKey === 'ice_troll' || e.isMiniBoss) ? 1.15 : 1.0;
    const visS = baseS * MONSTER_VISUAL_SCALE * giantMobMult;
    const s = baseS;
    const mMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.mobMeta) ? SpriteMgr.mobMeta[mobKey] : null;
    const aspect = (mMeta && mMeta.aspectRatio) || (mSprite.naturalWidth / Math.max(1, mSprite.naturalHeight));
    const targetH = Math.round((MOB_SPRITE_HEIGHTS[mobKey] || 54) * visS);
    const targetW = Math.max(12, Math.round(targetH * aspect));
    const isBat = mobKey === 'bat';
    const isSlime = mobKey === 'slime' || mobKey.startsWith('slime_');
    const hop = e.freeze > 0 ? 0 : isBat
      ? Math.round(6 + Math.sin(time * 9 + e.id * 10) * 5)
      : Math.round(Math.abs(Math.sin(time * 8 + e.id * 10)) * 4.5);
    const sqX = isSlime && e.freeze <= 0 ? 1 + Math.sin(time * 8 + e.id * 10) * 0.08 : 1;
    const tilt = (!isSlime && !isBat && e.freeze <= 0) ? Math.sin(time * 11 + e.id * 10) * 0.05 : 0;
    const defaultFacing = (mMeta && mMeta.defaultFacing)
      ? mMeta.defaultFacing
      : ((mobKey === 'goblin_caravan' || mobKey === 'toxic_flower_turret') ? 'left' : 'right');
    const wantDir = (e.facing || 1) >= 0 ? 'right' : 'left';
    const flipX = wantDir !== defaultFacing ? -1 : 1;
    const footY = Math.round(16 * baseS);

    // Soft elliptical ground shadow anchored at bottom-center feet (widened to match drawW; hitbox untouched!)
    const shRx = Math.round(Math.max(16 * baseS, targetW * 0.36));
    const shRy = Math.round(clamp(shRx * 0.34, 6, 14));
    ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
    ctx.beginPath(); ctx.ellipse(0, footY, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();

    if (e.mapId === 7 && !e.isBoss && !e.isAlly) {
      // Ch.VII Vực Hư Không: Purple Void-Infused Aura on Voidknight / Skeleton / Golem!
      drawGlowSprite(ctx, 0, Math.round(footY - targetH * 0.48), 28 * visS, '#a855f7', 0.42);
      ctx.save(); ctx.translate(0, footY); ctx.scale(1, 0.36); ctx.rotate(-time * 2.4);
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.6 * baseS; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, Math.round(Math.max(21 * baseS, shRx * 1.05)), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }

    // War Drum Buff (+25% move/atk speed from intact goblin_war_drum): simple flat red pixel ring under feet!
    if (e.drumBuffed) {
      const drR = Math.round(Math.max(19 * baseS, shRx * 1.04));
      const drY = Math.round(drR * 0.36);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(-drR, footY - drY, drR * 2, drY * 2);
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-drR + 3, footY - drY + 2, drR * 2 - 6, drY * 2 - 4);
    }

    if (e.isElite || e.isCaravan || e.frenzy > 0 || e.empowered > 0) {
      const auraCol = e.isCaravan ? '#facc15' : e.empowered > 0 ? '#fde047' : e.frenzy > 0 ? '#a3e635' : '#f59e0b';
      const auraR = Math.round(Math.max(23 * baseS, shRx * 1.12));
      ctx.save();
      ctx.translate(0, footY);
      ctx.scale(1, 0.36);
      ctx.rotate(time * (e.isElite ? 2.6 : 1.8));
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 3.2 * baseS;
      ctx.setLineDash([14, 9]);
      ctx.globalAlpha = 0.72 + Math.sin(time * 7) * 0.2;
      ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      if (e.isElite) {
        for (let k = 0; k < 3; k++) {
          const oa = time * 4.2 + (Math.PI * 2 / 3) * k;
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(Math.cos(oa) * (auraR + 2), Math.sin(oa) * (auraR + 2), 3.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    const fastM = getFastSprite(mSprite);
    const drawX = Math.round(-targetW * 0.5);
    const drawY = Math.round(footY - targetH);
    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale(flipX * sqX, 1 / sqX);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fastM, drawX, drawY, targetW, targetH);
    if (e.empowered > 0 && e.isAlly) {
      // Glowing golden-lime eyes on empowered Morwen Skeletons!
      ctx.fillStyle = '#bef264';
      const eyeY = Math.round(drawY + targetH * 0.42);
      ctx.beginPath(); ctx.arc(Math.round(-4 * visS), eyeY, 2.6 * baseS, 0, Math.PI * 2); ctx.arc(Math.round(4 * visS), eyeY, 2.6 * baseS, 0, Math.PI * 2); ctx.fill();
    }
    if (e.hitFlash > 0 || e.freeze > 0) {
      const mMask = SpriteTintCache.getMask('mob_' + mobKey, fastM, e.hitFlash > 0 ? '#ffffff' : '#38bdf8');
      if (mMask) {
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = e.hitFlash > 0 ? 0.7 : 0.42;
        ctx.drawImage(mMask, drawX, drawY, targetW, targetH);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    ctx.restore();

    const mobRelTopY = Math.round(footY - targetH);
    const mobTopY = Math.round(e.y + mobRelTopY);
    const showHp = (e.hp < e.maxHp || e.isAlly || e.isCaravan || mobKey === 'toxic_flower_turret');
    drawStatusOverlays(ctx, e, time, Math.min(2.2, visS), mobRelTopY - (showHp ? 12 : 4));
    if (showHp) {
      const bw = Math.round(Math.max(40 * baseS, Math.min(68 * visS * 0.78, targetW * 0.74)));
      const bx = Math.round(e.x - bw * 0.5);
      const by = mobTopY - 12;
      ctx.fillStyle = INK; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = e.isAlly ? '#4ade80' : e.isCaravan ? '#facc15' : '#ef4444';
      ctx.fillRect(bx, by, Math.round(bw * clamp(e.hp / e.maxHp, 0, 1)), 5);
    }
    return;
  }

  // 3) Offscreen-Cached 2x Cel-Shaded Chibi 2D Sprites (all 17 new Chapter Monsters + Vampire Lord Boss!)
  const baseS = e.isBoss ? 2.6 * (1 + (MONSTER_VISUAL_SCALE - 1) * 0.35) : (e.isElite ? 1.38 : e.giant > 0 ? 1.45 : 1.0);
  const s = e.isBoss ? baseS : baseS * MONSTER_VISUAL_SCALE;
  if (e.isBoss) drawBossPhaseAura(ctx, e, bKey || e.mType, time);
  if (!e.isBoss) {
    ctx.translate(0, 15);
    ctx.scale(s, s);
    ctx.translate(0, -15);
  } else {
    ctx.scale(s, s);
  }
  ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  if (!e.isBoss) {
    ctx.fillStyle = 'rgba(10, 7, 20, 0.36)'; ctx.beginPath(); ctx.ellipse(0, 15, 15, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (e.isElite) {
      ctx.save(); ctx.translate(0, 15); ctx.scale(1, 0.36); ctx.rotate(time * 2.6);
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.6; ctx.setLineDash([10, 7]);
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
  } else if (e.phase >= 2) {
    drawGlowSprite(ctx, 0, -10, 32, e.phase >= 3 ? '#ef4444' : '#f43f5e', 0.45, true);
  }

  const hop = e.freeze > 0 ? 0 : Math.abs(Math.sin(time * 7 + (e.id || 0) * 10)) * 4.5;
  const flash = e.hitFlash > 0;
  ctx.translate(0, -hop);

  if (typeof MobSpriteLib !== 'undefined' && MobSpriteLib.has(e.mType)) {
    if (e.mType.startsWith('slime_') && e.freeze <= 0) {
      const sq = 1 + Math.sin(time * 7 + (e.id || 0) * 10) * 0.09;
      ctx.scale(sq, 1 / sq);
    }
    MobSpriteLib.draw(ctx, e, time);
  } else if (e.mType === 'mimic') {
    ctx.fillStyle = flash ? '#fff' : '#b45309';
    ctx.beginPath(); ctx.roundRect(-18, -14, 36, 26, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-18, -3, 36, 6); ctx.strokeRect(-18, -3, 36, 6);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-14, -8, 28, 10);
    ctx.fillStyle = '#fff';
    for (let t = -12; t <= 10; t += 6) {
      ctx.beginPath(); ctx.moveTo(t, -8); ctx.lineTo(t + 3, -1); ctx.lineTo(t + 6, -8); ctx.fill();
    }
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-6, -11, 2.8, 0, Math.PI * 2); ctx.arc(6, -11, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'bloodwolf') {
    ctx.fillStyle = flash ? '#fff' : '#450a0a';
    ctx.beginPath(); ctx.roundRect(-16, -8, 32, 22, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-16, -24); ctx.lineTo(-4, -14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(16, -24); ctx.lineTo(4, -14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(-4.5, -11, 2.8, 0, Math.PI * 2); ctx.arc(4.5, -11, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'frostgolem') {
    ctx.fillStyle = flash ? '#fff' : '#0284c7';
    ctx.beginPath(); ctx.roundRect(-16, -16, 32, 28, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-24, -28); ctx.lineTo(-6, -18); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(24, -28); ctx.lineTo(6, -18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0f2fe'; ctx.fillRect(-8, -10, 5, 4); ctx.fillRect(3, -10, 5, 4);
  } else if (e.mType === 'slime') {
    const sq = e.freeze > 0 ? 1 : 1 + Math.sin(time * 7 + e.id * 10) * 0.1;
    ctx.scale(sq, 1 / sq);
    ctx.fillStyle = flash ? '#fff' : (e.isBoss ? '#facc15' : '#4ade80');
    ctx.beginPath(); ctx.moveTo(-15, 12); ctx.quadraticCurveTo(-16, -14, 0, -14); ctx.quadraticCurveTo(16, -14, 15, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(-6, -6, 4, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-5, 0, 2.4, 0, Math.PI * 2); ctx.arc(5, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    if (e.isBoss) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(-9, -13); ctx.lineTo(-10, -24); ctx.lineTo(-4, -18); ctx.lineTo(0, -26); ctx.lineTo(4, -18); ctx.lineTo(10, -24); ctx.lineTo(9, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (e.mType === 'goblin') {
    ctx.fillStyle = flash ? '#fff' : (e.isCaravan ? '#facc15' : '#65a30d');
    ctx.beginPath(); ctx.roundRect(-9, -2, 18, 15, 5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-22, -15); ctx.lineTo(-10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -10); ctx.lineTo(22, -15); ctx.lineTo(10, -4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -10, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isCaravan ? INK : '#facc15'; ctx.beginPath(); ctx.arc(-4, -10, 2.5, 0, Math.PI * 2); ctx.arc(4, -10, 2.5, 0, Math.PI * 2); ctx.fill();
    if (e.isCaravan) {
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-11, 2, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#78350f'; ctx.fillRect(10, -18, 6, 20); ctx.strokeRect(10, -18, 6, 20);
    }
  } else if (e.mType === 'skeleton' || e.mType === 'skeleton_archer') {
    ctx.fillStyle = flash ? '#fff' : '#e2e8f0';
    ctx.beginPath(); ctx.roundRect(-8, -2, 16, 14, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -12, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.isAlly ? (e.empowered > 0 ? '#fde047' : e.frenzy > 0 ? '#facc15' : '#4ade80') : '#ef4444';
    ctx.beginPath(); ctx.arc(-4, -12, 2.6, 0, Math.PI * 2); ctx.arc(4, -12, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.isAlly ? '#84cc16' : '#94a3b8'; ctx.fillRect(10, -22, 4, 22); ctx.strokeRect(10, -22, 4, 22);
  } else if (e.mType === 'bat') {
    const flap = e.freeze > 0 ? 0 : Math.sin(time * 16 + e.id * 10) * 10;
    ctx.fillStyle = flash ? '#fff' : '#7e22ce';
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-24, -14 + flap); ctx.lineTo(-16, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(24, -14 + flap); ctx.lineTo(16, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, -5, 2.5, 0, Math.PI * 2); ctx.arc(4, -5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.mType === 'golem') {
    ctx.fillStyle = flash ? '#fff' : '#64748b';
    ctx.beginPath(); ctx.roundRect(-15, -16, 30, 28, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-7, -10, 5, 4); ctx.fillRect(2, -10, 5, 4); ctx.fillRect(-3, -2, 6, 8);
  } else {
    ctx.fillStyle = flash ? '#fff' : '#312e81';
    ctx.beginPath(); ctx.roundRect(-11, -6, 22, 20, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.fillRect(-6, -15, 4, 3); ctx.fillRect(2, -15, 4, 3);
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(-16, -30); ctx.lineTo(-4, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -20); ctx.lineTo(16, -30); ctx.lineTo(4, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  const fallbackRelTop = !e.isBoss ? Math.round(15 - 39 * s) : null;
  drawStatusOverlays(ctx, e, time, s, fallbackRelTop !== null ? fallbackRelTop - 10 : null);

  if (!e.isBoss && (e.hp < e.maxHp || e.isAlly)) {
    const bw = Math.round(36 * s);
    const barY = Math.round(e.y + 15 - 42 * s);
    ctx.fillStyle = INK; ctx.fillRect(Math.round(e.x - bw / 2) - 1, barY - 1, bw + 2, 7);
    ctx.fillStyle = e.isAlly ? '#4ade80' : '#ef4444';
    ctx.fillRect(Math.round(e.x - bw / 2), barY, Math.round(bw * clamp(e.hp / e.maxHp, 0, 1)), 5);
  }
}

function drawStatusOverlays(ctx, e, time, s, customTopY = null) {
  // Swamp Crab Co Mai defensive shell guard (shellTimer > 0)
  if ((e.shellTimer || 0) > 0) {
    const sp = 1 + Math.sin(time * 10) * 0.05;
    const drewCrab = AdditiveBatch.active
      ? AdditiveBatch.pushVfx('mob_crab_shell', e.x, e.y - 6 * s, 84 * s * sp, 84 * s * sp, time * 1.4, 0.88, 1)
      : (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
        SpriteMgr.drawVfx(ctx, 'mob_crab_shell', e.x, e.y - 6 * s, 84 * s * sp, 84 * s * sp, time * 1.4, 0.88, true, 1));
    if (!drewCrab) {
      ctx.save();
      ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 3.2;
      ctx.fillStyle = 'rgba(45, 212, 191, 0.18)';
      ctx.beginPath(); ctx.arc(e.x, e.y - 4 * s, 26 * s * sp, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  // Scarab active cannonball roll charge (mob_scarab_dash wrapped ahead along velocity direction)
  if (e.mType === 'scarab' && (e.chargeTimer || 0) > 0) {
    const scAng = Math.atan2(e.chargeVy || e.vy || 0, e.chargeVx || e.vx || e.facing || 1);
    const dx = Math.cos(scAng) * 18 * s, dy = Math.sin(scAng) * 14 * s;
    const drewSc = AdditiveBatch.active
      ? AdditiveBatch.pushVfx('mob_scarab_dash', e.x + dx, e.y - 6 * s + dy, 96 * s, 74 * s, scAng, 0.92, 1)
      : (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
        SpriteMgr.drawVfx(ctx, 'mob_scarab_dash', e.x + dx, e.y - 6 * s + dy, 96 * s, 74 * s, scAng, 0.92, true, 1));
    if (!drewSc) {
      ctx.save(); ctx.translate(e.x + dx, e.y - 4 * s + dy); ctx.rotate(scAng);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 24 * s, -1.1, 1.1); ctx.stroke();
      ctx.restore();
    }
  }
  // Goblin Archer visible red aim sightline (0.4s warning before arrow fires!)
  if (e.aimTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y - 6);
    ctx.lineTo(e.x + Math.cos(e.aimAngle || 0) * 320, e.y - 6 + Math.sin(e.aimAngle || 0) * 320);
    ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }
  // Sylvan E Root: curling vibrant green vines & blooming flowers wrapped around mob feet!
  if (e.root > 0 || e.rootedTimer > 0) {
    const drewRoot = typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
      SpriteMgr.drawVfx(ctx, 'fx_root_vines', e.x, e.y + 10 * s, 56 * s, 56 * s, 0, 0.96, false, 0.65);
    if (!drewRoot) {
      ctx.save();
      ctx.translate(e.x, e.y + 12 * s);
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 4.5 * Math.min(1.5, s);
      ctx.beginPath(); ctx.ellipse(0, 0, 19 * s, 7.5 * s, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.5 * Math.min(1.5, s);
      ctx.beginPath(); ctx.ellipse(0, -5 * s, 16 * s, 6 * s, 0.18, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -10 * s, 13 * s, 5 * s, -0.18, 0, Math.PI * 2); ctx.stroke();
      const buds = [[-14, -4, '#f472b6'], [13, -7, '#fde047'], [0, 3, '#fb7185']];
      for (const [bx, by, bc] of buds) {
        ctx.fillStyle = bc; ctx.beginPath(); ctx.arc(bx * s, by * s, 3.2 * Math.min(1.4, s), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  } else if (e.heavySlow > 0) {
    ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 14 * s, 21 * s, 8 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  }
  if (e.freeze > 0) {
    const drewFrz = typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
      SpriteMgr.drawVfx(ctx, 'fx_freeze_block', e.x, e.y - 6 * s, 52 * s, 52 * s, 0, 0.88, false, 1);
    if (!drewFrz) {
      ctx.save(); ctx.fillStyle = 'rgba(56, 189, 248, 0.36)'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(e.x - 19 * s, e.y - 22 * s, 38 * s, 38 * s, 8); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  if (e.stun > 0) {
    const stunY = customTopY !== null ? (e.y + customTopY - 8) : (e.y - 28 * s);
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = time * 6 + i * 2.1;
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * 16 * s, stunY + Math.sin(a) * 5, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (e.burn > 0 || e.poison > 0 || e.bleed > 0 || e.armorBreak > 0 || e.root > 0) {
    let tags = '';
    if (e.root > 0) tags += '🌿';
    if (e.armorBreak > 0) tags += '🛡️💥';
    if (e.burn > 0) tags += '🔥';
    if (e.poison > 0) tags += '☠️';
    if (e.bleed > 0) tags += '🩸';
    const tagY = customTopY !== null ? (e.y + customTopY - 18) : (e.y - 34 * s);
    ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(tags, e.x, tagY);
  }
}

function drawProp(ctx, pr, time) {
  ctx.save(); ctx.translate(Math.round(pr.x), Math.round(pr.y));
  ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(10,7,20,0.34)';
  ctx.beginPath(); ctx.ellipse(0, 6, pr.type === 'fountain' ? 40 : 24, pr.type === 'fountain' ? 14 : 9, 0, 0, Math.PI * 2); ctx.fill();

  if (pr.type === 'fountain') {
    ArtCache.draw(ctx, 'prop_fountain_base', 96, 68, 48, 48, g => {
      g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
      g.fillStyle = '#64748b'; g.beginPath(); g.ellipse(0, 4, 40, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#cbd5e1'; g.beginPath(); g.ellipse(0, 0, 38, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#0284c7'; g.beginPath(); g.ellipse(0, 1, 30, 10, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#38bdf8'; g.beginPath(); g.ellipse(0, 0, 24, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#94a3b8'; g.beginPath(); g.roundRect(-7, -22, 14, 22, 4); g.fill(); g.stroke();
      g.fillStyle = '#e2e8f0'; g.beginPath(); g.ellipse(0, -22, 14, 6, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    });
    const splash = Math.sin(time * 7) * 3;
    ctx.fillStyle = '#bae6fd'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -28 + splash, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(224,242,254,0.85)';
    ctx.beginPath(); ctx.arc(-10, -18 - splash * 0.6, 3, 0, Math.PI * 2); ctx.arc(11, -17 + splash * 0.5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (pr.type === 'tree') {
    ctx.save();
    ctx.rotate(Math.sin(time * 1.6 + pr.x * 0.01) * 0.022);
    const drew = drawPropSpriteIfReady(ctx, 'tree', 94, 18);
    ctx.restore();
    if (!drew) {
      ArtCache.draw(ctx, 'prop_tree_chibi', 72, 84, 36, 72, g => {
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
        g.fillStyle = '#78350f'; g.beginPath(); g.roundRect(-8, -24, 16, 30, 4); g.fill(); g.stroke();
        g.fillStyle = '#92400e'; g.fillRect(-5, -22, 5, 24);
        g.fillStyle = '#15803d'; g.beginPath(); g.arc(0, -34, 26, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#22c55e'; g.beginPath(); g.arc(-3, -38, 20, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4ade80'; g.beginPath(); g.arc(-8, -44, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fde047'; g.beginPath(); g.arc(10, -32, 3, 0, Math.PI * 2); g.arc(-12, -26, 2.5, 0, Math.PI * 2); g.fill();
      });
    }
  } else if (pr.type === 'pinetree') {
    if (!drawPropSpriteIfReady(ctx, 'pinetree', 94, 16)) {
      ArtCache.draw(ctx, 'prop_pinetree_chibi', 64, 80, 32, 68, g => {
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
        g.fillStyle = '#78350f'; g.beginPath(); g.roundRect(-6, -15, 12, 21, 3); g.fill(); g.stroke();
        g.fillStyle = '#0f766e';
        g.beginPath(); g.moveTo(0, -40); g.lineTo(22, -10); g.lineTo(-22, -10); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#14b8a6';
        g.beginPath(); g.moveTo(0, -56); g.lineTo(17, -26); g.lineTo(-17, -26); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#e0f2fe';
        g.beginPath(); g.moveTo(0, -58); g.lineTo(10, -40); g.lineTo(0, -44); g.lineTo(-9, -40); g.closePath(); g.fill(); g.stroke();
      });
    }
  } else if (pr.type === 'mushroom') {
    if (!drawPropSpriteIfReady(ctx, 'mushroom', 68, 16, '#86efac')) {
      ArtCache.draw(ctx, 'prop_mushroom_chibi', 58, 60, 29, 48, g => {
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
        g.fillStyle = '#fef3c7'; g.beginPath(); g.roundRect(-7, -18, 14, 24, 5); g.fill(); g.stroke();
        g.fillStyle = '#e5d4a6'; g.fillRect(1, -16, 4, 20);
        g.fillStyle = '#7e22ce'; g.beginPath(); g.arc(0, -16, 22, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#a855f7'; g.beginPath(); g.ellipse(-3, -24, 16, 9, -0.1, Math.PI, 0); g.fill();
        g.fillStyle = '#fde047'; g.strokeStyle = INK; g.lineWidth = 1.6;
        g.beginPath(); g.arc(-8, -25, 3.6, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(7, -22, 4, 0, Math.PI * 2); g.fill(); g.stroke();
      });
    }
  } else if (pr.type === 'cactus') {
    if (!drawPropSpriteIfReady(ctx, 'cactus', 72, 16)) {
      ArtCache.draw(ctx, 'prop_cactus_chibi', 56, 56, 28, 46, g => {
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
        g.fillStyle = '#15803d'; g.beginPath(); g.roundRect(-21, -26, 13, 8, 4); g.fill(); g.stroke();
        g.beginPath(); g.roundRect(8, -30, 13, 8, 4); g.fill(); g.stroke();
        g.fillStyle = '#16a34a'; g.beginPath(); g.roundRect(-8, -38, 16, 44, 8); g.fill(); g.stroke();
        g.fillStyle = '#4ade80'; g.beginPath(); g.roundRect(-5, -34, 5, 34, 3); g.fill();
        g.fillStyle = '#f43f5e'; g.beginPath(); g.arc(0, -39, 4, 0, Math.PI * 2); g.fill(); g.stroke();
      });
    }
  } else if (pr.type === 'sea_brazier') {
    const pulse = 1 + Math.sin(time * 9 + pr.x) * 0.03;
    ctx.save();
    ctx.scale(1, pulse);
    const drewBrazier = drawPropSpriteIfReady(ctx, 'sea_brazier', 82, 16, '#38bdf8');
    ctx.restore();
    if (!drewBrazier) {
      ArtCache.draw(ctx, 'prop_sea_brazier_base', 48, 56, 24, 44, g => {
        g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
        g.fillStyle = '#1e293b'; g.beginPath(); g.roundRect(-12, -2, 24, 10, 3); g.fill(); g.stroke();
        g.fillStyle = '#334155'; g.fillRect(-5, -24, 10, 22); g.strokeRect(-5, -24, 10, 22);
        g.fillStyle = '#0f172a'; g.beginPath(); g.moveTo(-16, -24); g.lineTo(16, -24); g.lineTo(11, -14); g.lineTo(-11, -14); g.closePath(); g.fill(); g.stroke();
      });
      const fl = Math.sin(time * 13 + pr.x) * 3;
      drawGlowSprite(ctx, 0, -32, 30, '#38bdf8', 0.42);
      ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -24); ctx.quadraticCurveTo(-6, -42, 0, -46 + fl); ctx.quadraticCurveTo(7, -40, 10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(-5, -25); ctx.quadraticCurveTo(0, -39 + fl * 0.6, 5, -25); ctx.closePath(); ctx.fill();
    }
  } else if (pr.type === 'crystal') {
    if (!drawPropSpriteIfReady(ctx, 'crystal', 70, 16, '#c084fc')) {
      ArtCache.draw(ctx, 'prop_crystal_chibi', 44, 54, 22, 44, g => {
        g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
        g.fillStyle = '#9333ea';
        g.beginPath(); g.moveTo(0, -38); g.lineTo(14, -10); g.lineTo(8, 7); g.lineTo(-9, 7); g.lineTo(-15, -14); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#d8b4fe';
        g.beginPath(); g.moveTo(0, -38); g.lineTo(-4, -12); g.lineTo(-9, 6); g.lineTo(-15, -14); g.closePath(); g.fill();
        g.fillStyle = '#f5d0fe'; g.beginPath(); g.moveTo(0, -36); g.lineTo(3, -18); g.lineTo(-3, -16); g.closePath(); g.fill();
      });
    }
  } else if (pr.type === 'prop_herb_basket') {
    // Giỏ Dược Thảo của Ông Năm
    if (pr.inRange) {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 5, 26, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.arc(-6, -12, 7, 0, Math.PI * 2); ctx.arc(5, -13, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.roundRect(-14, -10, 28, 16, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-5, -14, 10, 7); ctx.strokeRect(-5, -14, 10, 7);
    if (!pr.found) {
      const fy = -28 + Math.sin(time * 5) * 3;
      ctx.fillStyle = '#4ade80'; ctx.font = '900 13px Nunito'; ctx.textAlign = 'center';
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeText('🔍', 0, fy); ctx.fillText('🔍', 0, fy);
    }
  } else if (pr.type === 'prop_broken_cart') {
    // Xe Ngựa Vỡ Huy Hiệu Giáo Hội
    if (pr.inRange) {
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 6, 34, 12, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#78350f';
    ctx.save(); ctx.rotate(-0.14);
    ctx.beginPath(); ctx.roundRect(-24, -22, 44, 22, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(-2, -11, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#451a03'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-14, 2, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-14, 2, 11, 0, Math.PI * 2); ctx.stroke();
    if (!pr.found) {
      ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
      ctx.beginPath(); ctx.arc(10, -24 - (Math.sin(time * 4) + 1) * 4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.font = '900 13px Nunito'; ctx.textAlign = 'center';
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeText('🔍', 0, -34); ctx.fillStyle = '#c084fc'; ctx.fillText('🔍', 0, -34);
    }
  } else if (pr.type === 'prop_red_seal_clue') {
    // Mảnh Dấu Sáp Đỏ Vỡ
    if (pr.inRange) {
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 5, 22, 9, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.moveTo(-13, -6); ctx.lineTo(12, -10); ctx.lineTo(14, 4); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#be123c';
    ctx.beginPath(); ctx.arc(1, -2, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!pr.found) {
      const fy = -22 + Math.sin(time * 5.5) * 3;
      ctx.font = '900 13px Nunito'; ctx.textAlign = 'center';
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeText('🔍', 0, fy); ctx.fillStyle = '#fb7185'; ctx.fillText('🔍', 0, fy);
    }
  } else if (pr.type === 'prop_ancient_tablet') {
    if (pr.inRange) {
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 8, 26, 11, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-16, 10); ctx.lineTo(-14, -22); ctx.quadraticCurveTo(0, -30, 14, -22); ctx.lineTo(16, 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-11, -18, 22, 22);
    ctx.font = '900 10px Nunito'; ctx.textAlign = 'center';
    ctx.fillStyle = '#93c5fd'; ctx.fillText('🌙 ☀️ 🌒', 0, -4);
    if (!pr.found) {
      const fy = -34 + Math.sin(time * 5) * 3;
      ctx.font = '900 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.strokeText('🪨', 0, fy); ctx.fillStyle = '#93c5fd'; ctx.fillText('🪨', 0, fy);
    }
  } else if (pr.type === 'stalker_totem') {
    drawPropSpriteIfReady(ctx, 'stalker_totem', 86, 18, '#f43f5e');
  } else {
    if (!drawPropSpriteIfReady(ctx, 'rock', 56, 16)) {
      ArtCache.draw(ctx, 'prop_rock_chibi', 56, 38, 28, 28, g => {
        g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
        g.fillStyle = '#475569';
        g.beginPath(); g.moveTo(-22, 6); g.lineTo(-15, -14); g.lineTo(4, -19); g.lineTo(22, -6); g.lineTo(19, 6); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#94a3b8';
        g.beginPath(); g.moveTo(-14, -13); g.lineTo(4, -18); g.lineTo(14, -7); g.lineTo(-4, -3); g.closePath(); g.fill();
      });
    }
  }
  ctx.restore();
}

/* ==================== SPECIAL EVENT OBJECTS & AMBIENT WEATHER ==================== */
function getPropDrawDims(propKey, img, targetH) {
  const h = Math.max(1, Math.round(targetH));
  const meta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propMeta) ? SpriteMgr.propMeta[propKey] : null;
  const natW = img.naturalWidth || img.width || h;
  const natH = Math.max(1, img.naturalHeight || img.height || 1);
  const aspect = (meta && meta.aspectRatio) ? meta.aspectRatio : (natW / natH);
  return { w: Math.max(1, Math.round(h * aspect)), h };
}

function drawPropSpriteIfReady(ctx, propKey, targetH, anchorOffsetY = 24, glowCol = null) {
  const img = typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites ? SpriteMgr.propSprites[propKey] : null;
  if (!img || !img.complete || !img.naturalWidth) return false;
  const { w, h } = getPropDrawDims(propKey, img, targetH);
  const offY = Math.round(anchorOffsetY);
  if (glowCol) drawGlowSprite(ctx, 0, Math.round(-h * 0.45 + offY), h * 0.46, glowCol, 0.38);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(getFastSprite(img), Math.round(-w * 0.5), Math.round(-h + offY), w, h);
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

function drawSpecialEventFloor(ctx, game, time) {
  const cull = _camView.active;
  if (game.monolith && (!cull || isOnScreen(game.monolith.x, game.monolith.y, game.monolith.active ? (game.monolith.radius || 500) + 80 : 180))) {
    const ml = game.monolith;
    const mx = Math.round(ml.x), my = Math.round(ml.y);
    if (!ml.active && !ml.done) {
      ctx.save();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.34)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.ellipse(mx, my + 10, 145, 96, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (ml.active) {
      ctx.save();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(mx, my, ml.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(147, 51, 234, 0.08)'; ctx.fill();
      ctx.restore();
    }
  }

  const ev = game.activeEvent;
  if (ev && ev.type === 'bloodmoon' && ev.altar && (!cull || isOnScreen(ev.altar.x, ev.altar.y, 160))) {
    ctx.save();
    ctx.fillStyle = 'rgba(225, 29, 72, 0.25)';
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(Math.round(ev.altar.x), Math.round(ev.altar.y), 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // World Pickups (Blood Gems & Caravan Gold Coins — frustum culled, crisp pixel art!)
  if (game.pickups && game.pickups.length > 0) {
    const rubySpr = (typeof SpriteMgr !== 'undefined' && SpriteMgr.itemSprites) ? SpriteMgr.itemSprites.gem_ruby : null;
    const prevSmoothPk = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    for (let i = 0; i < game.pickups.length; i++) {
      const pk = game.pickups[i];
      if (cull && !isOnScreen(pk.x, pk.y, 160)) continue;
      const px = Math.round(pk.x), py = Math.round(pk.y + Math.sin(time * 6 + pk.x) * 3);
      if (pk.kind === 'bloodgem') {
        if (rubySpr && rubySpr.complete && rubySpr.naturalWidth > 0) {
          ctx.drawImage(rubySpr, px - 11, py - 11, 22, 22);
        } else {
          ctx.fillStyle = '#e11d48';
          ctx.beginPath(); ctx.moveTo(px, py - 9); ctx.lineTo(px + 7, py - 1); ctx.lineTo(px, py + 9); ctx.lineTo(px - 7, py - 1); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.arc(px - 2, py - 3, 2, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = '#eab308';
        ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.fillRect(px - 1.5, py - 3.5, 3, 7);
      }
    }
    ctx.imageSmoothingEnabled = prevSmoothPk;
  }
}

function collectSpecialEventRenderables(ctx, game, renderList, time) {
  const cull = _camView.active;
  // 1. Cursed Monolith (always placed on combat maps as an interactive trigger, or active arena!)
  if (game.monolith && (!cull || isOnScreen(game.monolith.x, game.monolith.y, game.monolith.active ? (game.monolith.radius || 500) + 80 : 160))) {
    const ml = game.monolith;
    renderList.push({
      y: ml.y + 14,
      fn: () => {
        ctx.save(); ctx.translate(Math.round(ml.x), Math.round(ml.y));
        ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
        ctx.beginPath(); ctx.ellipse(0, 12, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
        if (!drawPropSpriteIfReady(ctx, 'cursed_monolith', 94, 24, ml.active ? '#f43f5e' : '#c084fc')) {
          ArtCache.draw(ctx, `prop_monolith_${ml.active ? 'act' : ml.done ? 'done' : 'idle'}`, 56, 86, 28, 66, g => {
            g.strokeStyle = INK; g.lineWidth = 2.6;
            g.fillStyle = ml.active ? '#581c87' : (ml.done ? '#475569' : '#312e81');
            g.beginPath(); g.moveTo(-20, 14); g.lineTo(-13, -44); g.lineTo(0, -58); g.lineTo(13, -44); g.lineTo(20, 14); g.closePath(); g.fill(); g.stroke();
            g.fillStyle = ml.active ? '#9333ea' : (ml.done ? '#64748b' : '#4f46e5');
            g.beginPath(); g.moveTo(-12, 12); g.lineTo(-8, -42); g.lineTo(0, -54); g.lineTo(-1, 12); g.closePath(); g.fill();
          });
        }
        const coreR = (ml.active ? 8 : 5.5) + Math.sin(time * 6) * 2;
        ctx.fillStyle = ml.active ? '#fb7185' : (ml.done ? '#94a3b8' : '#e879f9');
        ctx.beginPath(); ctx.arc(0, -22, coreR, 0, Math.PI * 2); ctx.fill();
        ctx.textAlign = 'center'; ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        const lbl = ml.active ? `⛓️ Đấu Trường (${Math.ceil(ml.timer)}s)` : (ml.done ? '✓ Cột Đá Đã Phá' : '⛓️ Cột Đá Cổ');
        ctx.strokeText(lbl, 0, -76); ctx.fillStyle = '#e9d5ff'; ctx.fillText(lbl, 0, -76);
        if (ml.active) {
          for (let i = 0; i < 2; i++) {
            const la = ml.laserAngle + i * Math.PI;
            ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 10; ctx.globalAlpha = 0.45;
            ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(Math.cos(la) * ml.radius, Math.sin(la) * ml.radius); ctx.stroke();
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.globalAlpha = 0.95;
            ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(Math.cos(la) * ml.radius, Math.sin(la) * ml.radius); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
    });
  }

  // 2. Devil's Bargain Shrine
  if (game.devilShrine && (!cull || isOnScreen(game.devilShrine.x, game.devilShrine.y, 160))) {
    const ds = game.devilShrine;
    renderList.push({
      y: ds.y + 14,
      fn: () => {
        ctx.save(); ctx.translate(Math.round(ds.x), Math.round(ds.y));
        ctx.fillStyle = 'rgba(185, 28, 28, 0.22)'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
        if (!drawPropSpriteIfReady(ctx, 'devil_shrine', 90, 24, ds.used ? '#64748b' : '#ef4444')) {
          ctx.fillStyle = '#1c1917'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.roundRect(-20, -26, 40, 38, 6); ctx.fill(); ctx.stroke();
          ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😈', 0, -2);
        }
        ctx.textAlign = 'center'; ctx.font = '800 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        const t = ds.used ? '😈 Đã Ký Khế Ước' : '😈 Đền Giao Kèo Ác Quỷ [F]';
        ctx.strokeText(t, 0, -70); ctx.fillStyle = '#fca5a5'; ctx.fillText(t, 0, -70);
        ctx.restore();
      }
    });
  }

  // 3. Active Blood Moon Altar
  const ev = game.activeEvent;
  if (ev && ev.type === 'bloodmoon' && ev.altar && (!cull || isOnScreen(ev.altar.x, ev.altar.y, 160))) {
    renderList.push({
      y: ev.altar.y + 14,
      fn: () => {
        ctx.save(); ctx.translate(Math.round(ev.altar.x), Math.round(ev.altar.y));
        if (!drawPropSpriteIfReady(ctx, 'blood_altar', 86, 22, '#f43f5e')) {
          ctx.fillStyle = '#4c0519'; ctx.strokeStyle = INK;
          ctx.beginPath(); ctx.roundRect(-22, -16, 44, 28, 6); ctx.fill(); ctx.stroke();
        }
        ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        const txt = '🐺 HUYẾT LANG MA VƯƠNG GIÁNG LÂM!';
        ctx.strokeText(txt, 0, -68); ctx.fillStyle = '#fda4af'; ctx.fillText(txt, 0, -68);
        ctx.restore();
      }
    });
  }

  // 4. Void Meteor Storm Rift Crystals (Destructible!)
  if (ev && ev.type === 'meteor_storm' && ev.crystals) {
    for (const cr of ev.crystals) {
      if (cr.hp <= 0 || (cull && !isOnScreen(cr.x, cr.y, 160))) continue;
      renderList.push({
        y: cr.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(cr.x), Math.round(cr.y));
          ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
          ctx.beginPath(); ctx.ellipse(0, 14, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
          if (!drawPropSpriteIfReady(ctx, 'void_crystal', 78, 22, '#e879f9')) {
            ArtCache.draw(ctx, 'prop_void_crystal_cluster', 64, 72, 32, 54, g => {
              g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
              g.fillStyle = '#7e22ce';
              g.beginPath(); g.moveTo(-14, -22); g.lineTo(-4, -2); g.lineTo(-10, 12); g.lineTo(-22, 6); g.closePath(); g.fill(); g.stroke();
              g.beginPath(); g.moveTo(15, -20); g.lineTo(22, 4); g.lineTo(10, 12); g.lineTo(4, -2); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#a855f7';
              g.beginPath(); g.moveTo(0, -44); g.lineTo(15, -10); g.lineTo(9, 15); g.lineTo(-9, 15); g.lineTo(-15, -10); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#f0abfc';
              g.beginPath(); g.moveTo(0, -44); g.lineTo(-3, -8); g.lineTo(-9, 12); g.lineTo(-14, -10); g.closePath(); g.fill();
              g.fillStyle = '#fdf4ff'; g.beginPath(); g.arc(-2, -20, 4, 0, Math.PI * 2); g.fill();
            });
          }
          ctx.fillStyle = INK; ctx.fillRect(-26, -56, 52, 7);
          ctx.fillStyle = '#e879f9'; ctx.fillRect(-25, -55, 50 * clamp(cr.hp / cr.maxHp, 0, 1), 5);
          ctx.restore();
        }
      });
    }
  }

  // 5. Treasure Caravan Exit Portal & Giant Chest
  if (ev && ev.type === 'caravan') {
    if (ev.exitPortal && (!cull || isOnScreen(ev.exitPortal.x, ev.exitPortal.y, 160))) {
      renderList.push({
        y: ev.exitPortal.y + 16,
        fn: () => drawPortal(ctx, ev.exitPortal.x, ev.exitPortal.y, '🚪 Cổng Thoát Goblin', true, '#facc15', time)
      });
    }
    if (ev.chest && !ev.chest.opened && (!cull || isOnScreen(ev.chest.x, ev.chest.y, 160))) {
      renderList.push({
        y: ev.chest.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(ev.chest.x), Math.round(ev.chest.y));
          ctx.fillStyle = 'rgba(10, 7, 20, 0.45)';
          ctx.beginPath(); ctx.ellipse(0, 15, 32, 10, 0, 0, Math.PI * 2); ctx.fill();
          if (!drawPropSpriteIfReady(ctx, 'giant_chest', 76, 22, '#fbbf24')) {
            ArtCache.draw(ctx, 'prop_giant_chest', 76, 62, 38, 44, g => {
              g.strokeStyle = INK; g.lineWidth = 2.8; g.lineJoin = 'round';
              g.fillStyle = '#92400e'; g.beginPath(); g.roundRect(-26, -6, 52, 24, 5); g.fill(); g.stroke();
              g.fillStyle = '#d97706'; g.beginPath(); g.roundRect(-28, -26, 56, 22, 8); g.fill(); g.stroke();
              g.fillStyle = '#fbbf24'; g.beginPath(); g.roundRect(-24, -23, 48, 9, 4); g.fill();
              g.fillStyle = '#fde047';
              g.fillRect(-19, -26, 8, 44); g.strokeRect(-19, -26, 8, 44);
              g.fillRect(11, -26, 8, 44); g.strokeRect(11, -26, 8, 44);
              g.fillStyle = '#facc15'; g.beginPath(); g.roundRect(-7, -10, 14, 15, 3); g.fill(); g.stroke();
              g.fillStyle = '#ef4444'; g.beginPath(); g.arc(0, -3, 3.5, 0, Math.PI * 2); g.fill();
            });
          }
          ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
          ctx.strokeText('👑 Rương Khổng Lồ [F] (99% Bẫy Mimic!)', 0, -40);
          ctx.fillStyle = '#fef08a'; ctx.fillText('👑 Rương Khổng Lồ [F] (99% Bẫy Mimic!)', 0, -40);
          ctx.restore();
        }
      });
    }
  }
}

function drawSpecialEventObjects(ctx, game, time) {
  drawSpecialEventFloor(ctx, game, time);
  const rl = [];
  collectSpecialEventRenderables(ctx, game, rl, time);
  rl.sort((a, b) => a.y - b.y);
  for (let i = 0; i < rl.length; i++) rl[i].fn();
}

function drawWeatherScreen(ctx, mapDef, particles, w, h) {
  const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : null;
  if ((caps && caps.weatherScale <= 0) || (typeof Game !== 'undefined' && Game.lowPerfThrottle)) return;
  // Subtle biome color tint
  if (mapDef.tint) {
    ctx.fillStyle = mapDef.tint;
    ctx.fillRect(0, 0, w, h);
  }
  if (!particles || particles.length === 0) return;
  const limit = caps && caps.weatherScale < 1 ? Math.ceil(particles.length * caps.weatherScale) : particles.length;
  const dpr = _camView.dpr || 1;
  // Ambient biome particles in screen-space (zero save/restore per particle!)
  if (mapDef.weather === 'leaves') {
    for (let i = 0; i < limit; i++) {
      const pt = particles[i];
      const cos = Math.cos(pt.rot), sin = Math.sin(pt.rot);
      ctx.setTransform(dpr * cos, dpr * sin, -dpr * sin, dpr * cos, dpr * pt.x, dpr * pt.y);
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  } else if (mapDef.weather === 'sand') {
    for (let i = 0; i < limit; i++) {
      const pt = particles[i];
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size * 3.5, 1.8);
    }
  } else {
    for (let i = 0; i < limit; i++) {
      const pt = particles[i];
      ctx.globalAlpha = pt.alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* ==================== CO-OP TEAMMATE, DOWNED/REVIVE RING, CHAT BUBBLE & ARROWS ==================== */
function drawCoopHeroOverlay(ctx, x, y, name, hp, maxHp, downed, downedTimer, reviveProg, chatBubble, time, visualScale = PLAYER_VISUAL_SCALE) {
  const { scale: vs, drawH, footY, headTopY } = getPlayerVisualMetrics(visualScale);
  const ringCenterY = Math.round(footY - drawH * 0.36);
  const ringScale = Math.max(1, vs * 0.9);
  const hpBarY = headTopY - 12;
  const nameY = hpBarY - 6;
  const downedLblY = headTopY - 10;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  // Downed 25s bleedout circle & 2.5s Revive progress ring
  if (downed) {
    const rBleed = Math.round(32 * ringScale);
    const rRevive = Math.round(40 * ringScale);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, ringCenterY, rBleed, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, ringCenterY, rBleed, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(downedTimer / 25, 0, 1)); ctx.stroke();

    if (reviveProg > 0) {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, ringCenterY, rRevive, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(reviveProg, 0, 1)); ctx.stroke();
    }

    ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    const lbl = reviveProg > 0 ? `💚 Đang cứu ${Math.round(reviveProg * 100)}%` : `🩸 Trọng thương (${Math.ceil(downedTimer)}s) [Giữ F]`;
    ctx.strokeText(lbl, 0, downedLblY); ctx.fillStyle = reviveProg > 0 ? '#86efac' : '#fda4af'; ctx.fillText(lbl, 0, downedLblY);
  } else {
    // Teammate nameplate & HP bar pushed cleanly above scaled hero head
    const bw = Math.round(44 * Math.max(1, vs * 0.85));
    const bx = Math.round(-bw / 2);
    ctx.fillStyle = INK; ctx.fillRect(bx - 1, hpBarY - 1, bw + 2, 7);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(bx, hpBarY, Math.round(bw * clamp(hp / (maxHp || 1), 0, 1)), 5);
    ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.strokeText(name, 0, nameY); ctx.fillStyle = '#bae6fd'; ctx.fillText(name, 0, nameY);
  }

  // 4-second Floating Chat / Tactical Ping Speech Bubble positioned cleanly above nameplate/head
  if (chatBubble && chatBubble.timer > 0) {
    const txt = chatBubble.text;
    ctx.font = '800 12px Nunito';
    const tw = Math.min(200, ctx.measureText(txt).width + 20);
    const by = downed ? (downedLblY - 36) : (nameY - 34);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(Math.round(-tw / 2), by, Math.round(tw), 24, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center';
    ctx.fillText(txt, 0, by + 16);
  }
  ctx.restore();
}

function drawOffscreenDownedArrows(ctx, camX, camY, w, h, downedList, time) {
  for (const d of downedList) {
    const sx = d.x - camX, sy = d.y - camY;
    if (sx > 30 && sx < w - 30 && sy > 30 && sy < h - 30) continue;
    const a = Math.atan2(sy - h / 2, sx - w / 2);
    const ax = clamp(w / 2 + Math.cos(a) * (w / 2 - 42), 36, w - 36);
    const ay = clamp(h / 2 + Math.sin(a) * (h / 2 - 42), 36, h - 36);
    ctx.save();
    ctx.translate(ax, ay);
    const pulse = 1 + Math.sin(time * 10) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.rotate(a);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.rotate(-a);
    ctx.font = '900 11px Nunito'; ctx.textAlign = 'center'; ctx.fillStyle = '#fecaca';
    ctx.fillText(`🩸 ${d.name} (${Math.ceil(d.downedTimer)}s)`, 0, 22);
    ctx.restore();
  }
}

/* ==================== 2.5D TOP-DOWN 3/4 PROCEDURAL DUNGEON MAZE & ARENA ==================== */
const DUNGEON_BIOME_PALETTES = {
  1: { top: '#273822', topBevel: '#3c5733', face: '#5b6659', faceDark: '#3d473d', brick: '#444e44', crack: '#bef264', trim: '#facc15', vine: '#22c55e', rune: '#fde047' },
  2: { top: '#182420', topBevel: '#293e35', face: '#394148', faceDark: '#232830', brick: '#262b33', crack: '#86efac', trim: '#a855f7', glowA: '#84cc16', glowB: '#c084fc', rune: '#4ade80' },
  3: { top: '#704218', topBevel: '#9e6228', face: '#c2833a', faceDark: '#87511a', brick: '#965c1f', crack: '#fed7aa', trim: '#fbbf24', rune: '#f59e0b' },
  4: { top: '#0b2545', topBevel: '#134074', face: '#243b55', faceDark: '#16263b', brick: '#1b2e44', crack: '#38bdf8', trim: '#64748b', sea: '#1d4ed8', foam: '#bae6fd', moss: '#0f766e', rune: '#38bdf8' },
  5: { top: '#171112', topBevel: '#312022', face: '#2b2427', faceDark: '#1b1618', brick: '#1b1618', crack: '#f97316', magma: '#fb923c', lava: '#ef4444', rune: '#ef4444' },
  6: { top: '#dbeafe', topBevel: '#ffffff', face: '#2d6a94', faceDark: '#1b496e', brick: '#1b496e', snow: '#f0f9ff', iceHi: '#bae6fd', crack: '#e0f2fe', rune: '#38bdf8' },
  7: { top: '#140b24', topBevel: '#2a164a', face: '#22143d', faceDark: '#140a26', brick: '#160b29', crack: '#e879f9', neon: '#c084fc', star: '#fef08a', rune: '#c084fc' }
};

const _wallPatternCache = {};
function invalidateWallCache(mapId) {
  if (mapId !== undefined) delete _wallPatternCache[mapId];
  else for (const k of Object.keys(_wallPatternCache)) delete _wallPatternCache[k];
  if (typeof WallRowCache !== 'undefined' && WallRowCache.clear) WallRowCache.clear();
  if (typeof MapChunkCache !== 'undefined' && MapChunkCache.clear) MapChunkCache.clear();
}

const WALL_SPLIT_RATIOS = {
  1: 20 / 64,
  2: 22 / 64,
  3: 20 / 64,
  4: 23 / 64,
  5: 21 / 64,
  6: 19 / 64,
  7: 22 / 64
};

function getOptionalWallPattern(ctx, mapId) {
  if (_wallPatternCache[mapId] === false) return null;
  if (_wallPatternCache[mapId]) return _wallPatternCache[mapId];
  const img = (typeof SpriteMgr !== 'undefined' && SpriteMgr.wallSprites) ? SpriteMgr.wallSprites[mapId] : null;
  if (!img || !img.complete || !img.naturalWidth) return null;
  try {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const ratio = WALL_SPLIT_RATIOS[mapId] || 0.33;
    const splitY = Math.round(ih * ratio); // Crisp Top Cap (roof) vs Vertical Brick Front Face!
    const topC = document.createElement('canvas');
    topC.width = 128; topC.height = 40;
    const tg = topC.getContext('2d');
    tg.imageSmoothingEnabled = false;
    tg.drawImage(img, 0, 0, iw, splitY, 0, 0, 128, 40);
    const topPat = ctx.createPattern(topC, 'repeat');

    const faceC = document.createElement('canvas');
    faceC.width = 80; faceC.height = 32;
    const fg = faceC.getContext('2d');
    fg.imageSmoothingEnabled = false;
    fg.drawImage(img, 0, splitY, iw, ih - splitY, 0, 0, 80, 32);

    if (topPat) {
      const pack = { topPat, faceImg: faceC };
      _wallPatternCache[mapId] = pack;
      return pack;
    }
  } catch (e) { _wallPatternCache[mapId] = false; }
  return null;
}

/* ==================== PRE-BAKED FLAT PIXEL CORROSIVE SLIME PUDDLE (ZERO BLUR / ZERO GRADIENT) ==================== */
const CorrosivePuddleCache = {
  _img: null,
  get() {
    if (this._img) return this._img;
    try {
      const sz = 128;
      const c = (typeof document !== 'undefined' && document.createElement)
        ? Object.assign(document.createElement('canvas'), { width: sz, height: sz })
        : null;
      if (!c) return null;
      const g = c.getContext('2d');
      if (!g) return null;
      g.imageSmoothingEnabled = false;
      const step = 4;
      const cx = sz * 0.5, cy = sz * 0.5;
      for (let py = 8; py < sz - 8; py += step) {
        const dy = (py + 2 - cy) / 48;
        for (let px = 8; px < sz - 8; px += step) {
          const dx = (px + 2 - cx) / 56;
          const ang = Math.atan2(dy, dx);
          const edge = 0.88 + Math.sin(ang * 3 + 0.7) * 0.10 + Math.cos(ang * 5 - 1.1) * 0.06;
          const d = Math.hypot(dx, dy);
          if (d <= edge) {
            if (d > edge - 0.13) g.fillStyle = '#4c1d95';
            else if (d > edge - 0.34) g.fillStyle = 'rgba(126, 34, 206, 0.82)';
            else g.fillStyle = 'rgba(168, 85, 247, 0.86)';
            g.fillRect(px, py, step, step);
          }
        }
      }
      g.fillStyle = '#d8b4fe';
      g.fillRect(40, 44, 8, 4); g.fillRect(44, 40, 4, 8);
      g.fillRect(76, 56, 8, 4); g.fillRect(56, 72, 12, 4);
      g.fillStyle = '#f3e8ff';
      g.fillRect(44, 44, 4, 4); g.fillRect(80, 56, 4, 4); g.fillRect(60, 72, 4, 4);
      this._img = c;
      return c;
    } catch (e) { return null; }
  }
};

/**
 * Render an organic ragged-edge pixel footpath (2-3 tiles wide, stepped 4px pixel edges, zero straight ruler lines!).
 * Styles: 'dirt' (Ch.1 Meadow), 'ruin_stone' (Ch.1 F2 Ruins), 'swamp_trail' (Ch.2 Swamp + rotting planks), 'hub_cobble' (Hub side paths)
 */
function drawRaggedPixelPath(ctx, mp, chunkRect, passMode = 'all') {
  if (!mp || !mp.points || mp.points.length < 2) return;
  const style = mp.style || 'dirt';
  const baseW = mp.width || 104;
  const halfW = Math.round(baseW * 0.5);
  const pad = halfW + 28;

  // Quick bounding-box chunk cull for entire path
  if (chunkRect) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < mp.points.length; i++) {
      const pt = mp.points[i];
      if (pt.x < minX) minX = pt.x; if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y; if (pt.y > maxY) maxY = pt.y;
    }
    if (maxX + pad < chunkRect.left || minX - pad > chunkRect.right || maxY + pad < chunkRect.top || minY - pad > chunkRect.bottom) return;
  }

  const pal = style === 'ruin_stone'
    ? { edge: '#334155', mid: '#64748b', hi: '#94a3b8', accent: '#475569', moss: '#4d7c0f' }
    : style === 'swamp_trail'
      ? { edge: '#1c2b22', mid: '#3a4231', hi: '#555d45', accent: '#273124', moss: '#4d7c0f' }
      : style === 'hub_cobble'
        ? { edge: '#6e6253', mid: '#b5a790', hi: '#d6cab4', accent: '#8e806d', moss: '#65a30d' }
        : { edge: '#8b6f47', mid: '#c9ae7a', hi: '#dfc99b', accent: '#a88c5c', moss: '#4d7c0f' };

  const P = 4;
  const hash2 = (x, y) => (((Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) >>> 0) % 997);

  // Sample points along polyline every 14px with subtle stepped-pixel organic meander (never ruler-straight!)
  const samples = [];
  for (let i = 0; i < mp.points.length - 1; i++) {
    const a = mp.points[i], b = mp.points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(segLen / 14));
    const nx = segLen > 1 ? -(b.y - a.y) / segLen : 0;
    const ny = segLen > 1 ? (b.x - a.x) / segLen : 0;
    for (let s = 0; s <= steps; s++) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const bx = a.x + (b.x - a.x) * t;
      const by = a.y + (b.y - a.y) * t;
      // Fade meander to 0 at endpoints so connected path junctions align seamlessly
      const endFade = Math.sin(t * Math.PI);
      const wave = Math.sin((bx + by) * 0.018) * 10 * endFade;
      const sx = Math.round((bx + nx * wave) / P) * P;
      const sy = Math.round((by + ny * wave) / P) * P;
      if (chunkRect && (sx + pad < chunkRect.left || sx - pad > chunkRect.right || sy + pad < chunkRect.top || sy - pad > chunkRect.bottom)) continue;
      samples.push({ x: sx, y: sy, h: hash2(sx, sy), ang: Math.atan2(b.y - a.y, b.x - a.x) });
    }
  }
  if (samples.length === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Pass 1: Ragged dark outer earth/curb edge (stepped pixel rectangles with deterministic edge jitter)
  if (passMode === 'all' || passMode === 'edge') {
    ctx.fillStyle = pal.edge;
    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const jx = ((sp.h % 5) - 2) * P;
      const jy = (((sp.h >> 3) % 5) - 2) * P;
      const rw = halfW + 8 + ((sp.h % 3) * P);
      const rh = halfW + 6 + (((sp.h >> 2) % 3) * P);
      ctx.fillRect(sp.x - rw + jx, sp.y - rh + jy + P, rw * 2, rh * 2 - P * 2);
      ctx.fillRect(sp.x - rw + jx + P, sp.y - rh + jy, rw * 2 - P * 2, rh * 2);
    }
  }
  if (passMode === 'edge') { ctx.restore(); return; }

  // Pass 2: Main packed dirt / weathered cobble body
  ctx.fillStyle = pal.mid;
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    const jx = ((sp.h % 3) - 1) * P;
    const jy = (((sp.h >> 4) % 3) - 1) * P;
    const rw = halfW - 2 + ((sp.h % 2) * P);
    const rh = halfW - 4 + (((sp.h >> 2) % 2) * P);
    ctx.fillRect(sp.x - rw + jx, sp.y - rh + jy + P, rw * 2, rh * 2 - P * 2);
    ctx.fillRect(sp.x - rw + jx + P, sp.y - rh + jy, rw * 2 - P * 2, rh * 2);
  }

  // Pass 3: Worn lighter center track
  ctx.fillStyle = pal.hi;
  const inR = Math.max(12, Math.round(halfW * 0.52));
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    const jx = ((sp.h % 3) - 1) * P;
    const jy = (((sp.h >> 5) % 3) - 1) * P;
    ctx.fillRect(sp.x - inR + jx, sp.y - inR + jy + P, inR * 2, inR * 2 - P * 2);
  }

  // Pass 4: Crisp pixel path texture (stepping stones, cracked slabs, or rotting swamp planks!)
  const plankImg = style === 'swamp_trail' ? EnvDetailSprites.get('ch2_plank') : null;
  for (let i = 0; i < samples.length; i += 4) {
    const sp = samples[i];
    const ox = ((sp.h % 7) - 3) * P;
    const oy = (((sp.h >> 3) % 7) - 3) * P;
    if (style === 'ruin_stone' || style === 'hub_cobble') {
      // Cracked pixel flagstone slabs
      ctx.fillStyle = pal.edge;
      ctx.fillRect(sp.x + ox - 12, sp.y + oy - 8, 24, 16);
      ctx.fillStyle = pal.hi;
      ctx.fillRect(sp.x + ox - 10, sp.y + oy - 6, 20, 12);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(sp.x + ox - 10, sp.y + oy + 2, 20, 4);
      if (sp.h % 3 === 0) {
        ctx.fillStyle = pal.moss;
        ctx.fillRect(sp.x + ox + 6, sp.y + oy + 2, 6, 4);
      }
    } else if (style === 'swamp_trail') {
      if (plankImg && sp.h % 2 === 0) {
        ctx.drawImage(plankImg, Math.round(sp.x + ox - 20), Math.round(sp.y + oy - 10));
      } else {
        ctx.fillStyle = pal.accent;
        ctx.fillRect(sp.x + ox - 8, sp.y + oy - 4, 14, 8);
        ctx.fillStyle = pal.moss;
        ctx.fillRect(sp.x - ox - 4, sp.y - oy, 8, 4);
      }
    } else {
      // Meadow dirt trail pebbles & ruts
      ctx.fillStyle = pal.accent;
      ctx.fillRect(sp.x + ox - 8, sp.y + oy - 4, 12, 8);
      ctx.fillRect(sp.x - ox + 6, sp.y + oy + 4, 8, 4);
      if (sp.h % 4 === 0) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(sp.x + ox + 10, sp.y - oy, 6, 4);
      }
    }
  }
  ctx.restore();
}

/**
 * Render strictly Orthogonal / Manhattan tile-aligned paths (horizontal X & vertical Y ONLY, crisp 90-degree L/Z turns!).
 * Uses a cached dungeon tile mask so intersections & 90° corners merge with zero internal border seams and NEVER cut walls!
 * Baked ONCE into 512x512 offscreen chunks (zero per-frame overhead, zero shadowBlur/gradients).
 */
function drawOrthogonalTilePaths(ctx, orthoPaths, chunkRect, dg) {
  if (!orthoPaths || !orthoPaths.length || !dg || !dg.grid) return;
  const CELL = dg.cellSize || 40;
  const gw = dg.gridW || dg.gridN || 64;
  const gh = dg.gridH || dg.gridN || 64;

  // Build tile mask ONCE per dungeon (1 = dirt, 2 = ruin_stone)
  if (!dg._orthoPathMask) {
    const mask = new Uint8Array(gw * gh);
    const markCell = (gx, gy, code) => {
      if (gx < 1 || gy < 1 || gx >= gw - 1 || gy >= gh - 1) return;
      if (dg.grid[gy * gw + gx] !== 1) return; // Strictly walkable floor only — NEVER overwrite wall_ch1!
      if (mask[gy * gw + gx] === 0 || code === 2) mask[gy * gw + gx] = code;
    };
    for (let pi = 0; pi < orthoPaths.length; pi++) {
      const mp = orthoPaths[pi];
      if (!mp || !mp.gridPoints || mp.gridPoints.length < 2) continue;
      const code = mp.style === 'ruin_stone' ? 2 : 1;
      const wt = Math.max(2, Math.min(3, mp.widthTiles || 2));
      const pts = mp.gridPoints;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const x0 = Math.min(a.gx, b.gx), x1 = Math.max(a.gx, b.gx) + wt - 1;
        const y0 = Math.min(a.gy, b.gy), y1 = Math.max(a.gy, b.gy) + wt - 1;
        for (let gy = y0; gy <= y1; gy++) {
          for (let gx = x0; gx <= x1; gx++) markCell(gx, gy, code);
        }
      }
      // Crisp 1-tile inner-elbow fillet at 90-degree bends (strictly on open walkable floor, never protruding past outer straight rim!)
      for (let i = 1; i < pts.length - 1; i++) {
        const pPrev = pts[i - 1], pCur = pts[i], pNext = pts[i + 1];
        const dx1 = Math.sign(pPrev.gx - pCur.gx), dy1 = Math.sign(pPrev.gy - pCur.gy);
        const dx2 = Math.sign(pNext.gx - pCur.gx), dy2 = Math.sign(pNext.gy - pCur.gy);
        const isTurn = (dx1 === 0) !== (dx2 === 0);
        if (!isTurn) continue;
        // Pick the single inner elbow tile between the two arms (e.g. West+South -> SW inner tile)
        const dirX = dx1 !== 0 ? dx1 : dx2;
        const dirY = dy1 !== 0 ? dy1 : dy2;
        const fx = dirX < 0 ? (pCur.gx - 1) : (pCur.gx + wt);
        const fy = dirY < 0 ? (pCur.gy - 1) : (pCur.gy + wt);
        if (fx >= 2 && fy >= 2 && fx < gw - 2 && fy < gh - 2 &&
            dg.grid[fy * gw + fx] === 1 &&
            dg.grid[(fy - 1) * gw + fx] === 1 && dg.grid[(fy + 1) * gw + fx] === 1 &&
            dg.grid[fy * gw + (fx - 1)] === 1 && dg.grid[fy * gw + (fx + 1)] === 1) {
          markCell(fx, fy, code);
        }
      }
    }
    dg._orthoPathMask = mask;
  }

  const mask = dg._orthoPathMask;
  const gxMin = chunkRect ? Math.max(0, Math.floor(chunkRect.left / CELL) - 1) : 0;
  const gxMax = chunkRect ? Math.min(gw - 1, Math.ceil(chunkRect.right / CELL) + 1) : gw - 1;
  const gyMin = chunkRect ? Math.max(0, Math.floor(chunkRect.top / CELL) - 1) : 0;
  const gyMax = chunkRect ? Math.min(gh - 1, Math.ceil(chunkRect.bottom / CELL) + 1) : gh - 1;

  const isRoad = (gx, gy) => (gx >= 0 && gy >= 0 && gx < gw && gy < gh) ? (mask[gy * gw + gx] !== 0) : false;
  const hashCell = (gx, gy) => (((Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0) % 997);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let gy = gyMin; gy <= gyMax; gy++) {
    for (let gx = gxMin; gx <= gxMax; gx++) {
      const code = mask[gy * gw + gx];
      if (!code) continue;

      const x = gx * CELL;
      const y = gy * CELL;
      const hasN = isRoad(gx, gy - 1);
      const hasS = isRoad(gx, gy + 1);
      const hasW = isRoad(gx - 1, gy);
      const hasE = isRoad(gx + 1, gy);
      const h = hashCell(gx, gy);

      const isStone = code === 2;
      const pal = isStone
        ? { edge: '#334155', mid: '#64748b', hi: '#94a3b8', accent: '#475569', moss: '#4d7c0f' }
        : { edge: '#8b6f47', mid: '#c9ae7a', hi: '#dfc99b', accent: '#a88c5c', moss: '#4d7c0f' };

      // 1. Tile-aligned packed dirt / flagstone base fill
      ctx.fillStyle = pal.mid;
      ctx.fillRect(x, y, CELL, CELL);

      // 2. Subtle lighter worn inner strip (only on interior / away from exposed outer curbs)
      const inL = hasW ? 0 : 8;
      const inR = hasE ? 0 : 8;
      const inT = hasN ? 0 : 8;
      const inB = hasS ? 0 : 8;
      ctx.fillStyle = pal.hi;
      if (CELL - inL - inR > 4 && CELL - inT - inB > 4) {
        ctx.fillRect(x + inL, y + inT, CELL - inL - inR, CELL - inT - inB);
      }

      // 3. Crisp 4px straight outer curb border ONLY on exposed road-to-grass edges (zero seams at intersections!)
      ctx.fillStyle = pal.edge;
      if (!hasN) ctx.fillRect(x, y, CELL, 4);
      if (!hasS) ctx.fillRect(x, y + CELL - 4, CELL, 4);
      if (!hasW) ctx.fillRect(x, y, 4, CELL);
      if (!hasE) ctx.fillRect(x + CELL - 4, y, 4, CELL);
      // Clean 4px outer corner step on 90-degree outer vertices + inner 4px corner dot for concave turns
      if (!hasN && !hasW) ctx.fillRect(x + 4, y + 4, 4, 4);
      if (!hasN && !hasE) ctx.fillRect(x + CELL - 8, y + 4, 4, 4);
      if (!hasS && !hasW) ctx.fillRect(x + 4, y + CELL - 8, 4, 4);
      if (!hasS && !hasE) ctx.fillRect(x + CELL - 8, y + CELL - 8, 4, 4);
      if (hasN && hasW && !isRoad(gx - 1, gy - 1)) ctx.fillRect(x, y, 4, 4);
      if (hasN && hasE && !isRoad(gx + 1, gy - 1)) ctx.fillRect(x + CELL - 4, y, 4, 4);
      if (hasS && hasW && !isRoad(gx - 1, gy + 1)) ctx.fillRect(x, y + CELL - 4, 4, 4);
      if (hasS && hasE && !isRoad(gx + 1, gy + 1)) ctx.fillRect(x + CELL - 4, y + CELL - 4, 4, 4);

      // 4. Crisp tile-aligned internal road texture (flagstone bricks for Ruins, subtle ruts/pebbles for Meadow)
      if (isStone) {
        // Neat alternating pixel flagstone joint lines inside the 40x40 tile
        ctx.fillStyle = pal.accent;
        ctx.fillRect(x + 4, y + 18, CELL - 8, 2);
        const midX = (gy % 2 === 0) ? x + 20 : x + 12;
        ctx.fillRect(midX, y + 4, 2, 14);
        ctx.fillRect(x + CELL - (midX - x), y + 20, 2, 16);
        if (h % 5 === 0) {
          ctx.fillStyle = pal.edge;
          ctx.fillRect(x + 8 + (h % 3) * 6, y + 8 + ((h >> 2) % 3) * 6, 8, 6);
          ctx.fillStyle = pal.hi;
          ctx.fillRect(x + 10 + (h % 3) * 6, y + 10 + ((h >> 2) % 3) * 6, 4, 2);
        }
        if (h % 7 === 0 && (!hasN || !hasS || !hasW || !hasE)) {
          ctx.fillStyle = pal.moss;
          ctx.fillRect(x + (hasW ? 12 : 4), y + (hasN ? 12 : 4), 6, 4);
        }
      } else {
        // Meadow tamped-dirt texture: subtle horizontal/vertical wheel tracks & occasional flat pebbles
        if (h % 3 === 0) {
          ctx.fillStyle = pal.accent;
          ctx.fillRect(x + 8 + (h % 4) * 4, y + 10 + ((h >> 3) % 4) * 4, 8, 4);
        }
        if (h % 5 === 1) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x + 10 + (h % 5) * 4, y + 8 + ((h >> 2) % 5) * 4, 4, 4);
        }
      }

      // 5. Light edge accents: tiny pixel pebbles / grass tufts tucked neatly along straight exposed edges!
      if (!hasN && (h % 4 === 0)) {
        ctx.fillStyle = isStone ? '#94a3b8' : '#3d7a36';
        ctx.fillRect(x + 8 + (h % 5) * 4, y - 3, 4, 4);
        ctx.fillStyle = isStone ? '#64748b' : '#65a30d';
        ctx.fillRect(x + 10 + (h % 5) * 4, y - 5, 4, 3);
      }
      if (!hasS && (h % 4 === 1)) {
        ctx.fillStyle = isStone ? '#94a3b8' : '#3d7a36';
        ctx.fillRect(x + 6 + (h % 6) * 4, y + CELL - 1, 4, 4);
        ctx.fillStyle = isStone ? '#64748b' : '#65a30d';
        ctx.fillRect(x + 10 + (h % 6) * 4, y + CELL + 1, 4, 3);
      }
      if (!hasW && (h % 5 === 2)) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x - 3, y + 10 + (h % 4) * 5, 4, 4);
      }
      if (!hasE && (h % 5 === 3)) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(x + CELL - 1, y + 8 + (h % 4) * 5, 4, 4);
      }
    }
  }
  ctx.restore();
}

/** Render a circular stepped-pixel tamped-dirt clearing pad for Goblin Camps (baked in 512px chunk!) */
function drawCampDirtPad(ctx, padObj, chunkRect) {
  if (!padObj) return;
  const cx = Math.round(padObj.x), cy = Math.round(padObj.y);
  const rx = Math.round(padObj.rx || 170), ry = Math.round(padObj.ry || 140);
  if (chunkRect && (cx + rx + 24 < chunkRect.left || cx - rx - 24 > chunkRect.right || cy + ry + 24 < chunkRect.top || cy - ry - 24 > chunkRect.bottom)) return;
  const P = 8;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (let dy = -ry; dy <= ry; dy += P) {
    const ny = dy / ry;
    const span = Math.sqrt(Math.max(0, 1 - ny * ny));
    const jitter = Math.sin((dy + cx) * 0.09) * 10;
    const hw = Math.round((rx * span + jitter) / P) * P;
    if (hw < P) continue;
    // Outer earth rim
    ctx.fillStyle = '#8b6f47';
    ctx.fillRect(cx - hw - P, cy + dy, (hw + P) * 2, P);
    // Main tamped camp dirt
    ctx.fillStyle = '#bfa06c';
    ctx.fillRect(cx - hw, cy + dy, hw * 2, P);
    // Lighter trampled core
    if (Math.abs(ny) < 0.72) {
      const iw = Math.round(hw * 0.68 / P) * P;
      ctx.fillStyle = '#d4bc89';
      ctx.fillRect(cx - iw, cy + dy, iw * 2, P);
    }
  }
  ctx.restore();
}

/** Draw static 2.5D Wall Drop Shadows, Ragged Footpaths, Ground Decals & Static Hazards into 512x512 Offscreen Map Chunks */
function drawDungeonStaticChunkLayer(ctx, game, chunkRect) {
  const dg = game.dungeon;
  if (!dg) return;

  // 0A. Footpaths: Orthogonal tile-aligned roads (Ch.1) + organic ragged trails (Ch.2 Swamp)
  if (dg.meadowPaths && dg.meadowPaths.length > 0) {
    const orthoList = [];
    const raggedList = [];
    for (let i = 0; i < dg.meadowPaths.length; i++) {
      const mp = dg.meadowPaths[i];
      if (mp && mp.orthogonal) orthoList.push(mp);
      else if (mp) raggedList.push(mp);
    }
    if (orthoList.length > 0) {
      drawOrthogonalTilePaths(ctx, orthoList, chunkRect, dg);
    }
    if (raggedList.length > 0) {
      for (let i = 0; i < raggedList.length; i++) drawRaggedPixelPath(ctx, raggedList[i], chunkRect, 'edge');
      for (let i = 0; i < raggedList.length; i++) drawRaggedPixelPath(ctx, raggedList[i], chunkRect, 'body');
    }
  }

  // 0A-2. Circular Tamped-Dirt Pads for Goblin Camp Set-Pieces (Ch.1 F1)
  if (dg.campDirtPads && dg.campDirtPads.length > 0) {
    for (let i = 0; i < dg.campDirtPads.length; i++) {
      drawCampDirtPad(ctx, dg.campDirtPads[i], chunkRect);
    }
  }

  // 0B. Chapter I Floor 3 Ragged Stone Meadow Promenade + Pre-Baked Pixel Wildflowers
  if (dg.floralPath) {
    const fp = dg.floralPath;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (!chunkRect || !(fp.x + fp.w + 24 < chunkRect.left || fp.x - 24 > chunkRect.right || fp.y + fp.h + 24 < chunkRect.top || fp.y - 24 > chunkRect.bottom)) {
      // Ragged stepped outer earth edge + central weathered stone slabs
      for (let sy = fp.y; sy < fp.y + fp.h; sy += 12) {
        const jL = (((sy * 13) % 3) - 1) * 4;
        const jR = (((sy * 17) % 3) - 1) * 4;
        ctx.fillStyle = '#8b6f47';
        ctx.fillRect(fp.x - 12 + jL, sy, fp.w + 24 - jL + jR, 12);
        ctx.fillStyle = '#cbb381';
        ctx.fillRect(fp.x - 4 + jL, sy, fp.w + 8 - jL + jR, 12);
        ctx.fillStyle = '#dfd0a8';
        ctx.fillRect(fp.x + 12, sy, fp.w - 24, 12);
      }
      for (let sy = fp.y + 18; sy < fp.y + fp.h - 14; sy += 42) {
        const off = ((sy / 42) % 2 === 0) ? 4 : -4;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(fp.x + 22 + off, sy, fp.w - 44, 22);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(fp.x + 26 + off, sy + 2, fp.w - 52, 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(fp.x + 28 + off, sy + 4, fp.w - 56, 6);
      }
    }
    if (fp.flowers && fp.flowers.length) {
      const flW = EnvDetailSprites.get('ch1_flower_w');
      const flY = EnvDetailSprites.get('ch1_flower_y');
      for (let i = 0; i < fp.flowers.length; i++) {
        const fl = fp.flowers[i];
        if (chunkRect && (fl.x + 20 < chunkRect.left || fl.x - 20 > chunkRect.right || fl.y + 20 < chunkRect.top || fl.y - 20 > chunkRect.bottom)) continue;
        const spr = (i % 2 === 0) ? flY : flW;
        if (spr) {
          ctx.drawImage(spr, Math.round(fl.x - spr.width * 0.5), Math.round(fl.y - spr.height * 0.5));
        } else {
          ctx.fillStyle = '#15803d'; ctx.fillRect(fl.x - 2, fl.y + 2, 4, 6);
          ctx.fillStyle = fl.col || '#fde047'; ctx.fillRect(fl.x - 4, fl.y - 2, 8, 4); ctx.fillRect(fl.x - 2, fl.y - 4, 4, 8);
        }
      }
    }
    ctx.restore();
  }

  // 0C. Seeded Pre-Rendered Ground Decals Breaking Tile Repetition (Ch.1, Ch.2 — strictly chunk-culled!)
  if (dg.groundDecals && dg.groundDecals.length > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < dg.groundDecals.length; i++) {
      const dc = dg.groundDecals[i];
      if (chunkRect && (dc.x + 28 < chunkRect.left || dc.x - 28 > chunkRect.right || dc.y + 28 < chunkRect.top || dc.y - 28 > chunkRect.bottom)) continue;
      const spr = EnvDetailSprites.get(dc.k);
      if (!spr) continue;
      const dx = Math.round(dc.x - spr.width * 0.5);
      const dy = Math.round(dc.y - spr.height * 0.5);
      if (dc.flip) {
        ctx.save();
        ctx.translate(Math.round(dc.x), dy);
        ctx.scale(-1, 1);
        ctx.drawImage(spr, Math.round(-spr.width * 0.5), 0);
        ctx.restore();
      } else {
        ctx.drawImage(spr, dx, dy);
      }
    }
    ctx.restore();
  }

  // 0. Ch.IV Gothic Vampire Castle Boss Arena Floor (grey-blue gothic stone tiles + royal crimson carpet!)
  if (dg.mapId === 4 && dg.bossRoom) {
    const br = dg.bossRoom;
    const overlap = !chunkRect || !(br.x + br.w < chunkRect.left || br.x > chunkRect.right || br.y + br.h < chunkRect.top || br.y > chunkRect.bottom);
    if (overlap) {
      ctx.save();
      ctx.fillStyle = '#243042';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      // Gothic grey-blue checkerboard flagstones
      const ts = 64;
      for (let ty = br.y; ty < br.y + br.h; ty += ts) {
        for (let tx = br.x; tx < br.x + br.w; tx += ts) {
          const even = (((tx - br.x) / ts) + ((ty - br.y) / ts)) % 2 === 0;
          ctx.fillStyle = even ? '#2b3a4f' : '#1e293b';
          ctx.fillRect(tx, ty, Math.min(ts, br.x + br.w - tx), Math.min(ts, br.y + br.h - ty));
        }
      }
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.strokeRect(br.x + 2, br.y + 2, br.w - 4, br.h - 4);
      // Royal Crimson Gothic Carpet down center leading to Quan Tài Cổ
      const cw = 136;
      const cx0 = br.cx - cw / 2;
      const cy0 = br.y + 42, ch = br.h - 84;
      ctx.fillStyle = '#7f1d1d'; ctx.fillRect(cx0, cy0, cw, ch);
      ctx.fillStyle = '#991b1b'; ctx.fillRect(cx0 + 12, cy0 + 8, cw - 24, ch - 16);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.strokeRect(cx0 + 6, cy0 + 4, cw - 12, ch - 8);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.5; ctx.setLineDash([10, 8]);
      ctx.strokeRect(cx0 + 14, cy0 + 12, cw - 28, ch - 24);
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // 1. Layer 2: Wall Base Depth — crisp flat 8px drop shadow hugging wall-to-floor south contacts (ZERO shadowBlur!)
  if (dg.wallRows) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const row of dg.wallRows) {
      if (chunkRect && (row.baseY + 20 < chunkRect.top || row.y > chunkRect.bottom)) continue;
      for (const sf of row.southFaces) {
        if (chunkRect && (sf.x + sf.w < chunkRect.left || sf.x > chunkRect.right)) continue;
        // Flat 8px grounding shadow strip rgba(18, 22, 32, 0.22) + subtle 2px seam crease
        ctx.fillStyle = 'rgba(18, 22, 32, 0.22)';
        ctx.fillRect(sf.x, row.baseY, sf.w, 8);
        ctx.fillStyle = 'rgba(18, 22, 32, 0.16)';
        ctx.fillRect(sf.x, row.baseY, sf.w, 2);
      }
      ctx.fillStyle = 'rgba(18, 22, 32, 0.22)';
      for (const re of row.rightEdges) {
        if (chunkRect && (re.x + 10 < chunkRect.left || re.x > chunkRect.right)) continue;
        ctx.fillRect(re.x, re.y + 4, 6, re.h);
      }
    }
    ctx.restore();
  }

  // 2. Static Biome Hazards (bramble, mud, sea_mist, lava_pool + bridges, ice_patch, void_crack)
  if (dg.hazards) {
    for (const hz of dg.hazards) {
      const hr = hz.r || Math.max(hz.w || 40, hz.h || 40);
      const hx0 = hz.w ? (hz.kind === 'bramble' ? hz.x - hz.w / 2 : hz.x) : hz.x - hr;
      const hy0 = hz.h ? (hz.kind === 'bramble' ? hz.y - hz.h / 2 : hz.y) : hz.y - hr;
      if (chunkRect && (hx0 + (hz.w || hr * 2) < chunkRect.left || hx0 > chunkRect.right || hy0 + (hz.h || hr * 2) < chunkRect.top || hy0 > chunkRect.bottom)) continue;
      if (hz.kind === 'bramble') {
        ctx.save(); ctx.fillStyle = 'rgba(22, 101, 52, 0.55)'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(hz.x - hz.w / 2, hz.y - hz.h / 2, hz.w, hz.h, 14); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (hz.kind === 'mud') {
        ctx.save(); ctx.fillStyle = 'rgba(74, 4, 78, 0.42)'; ctx.strokeStyle = '#701a75'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (hz.kind === 'sea_mist') {
        ctx.save(); ctx.fillStyle = 'rgba(14, 165, 233, 0.24)'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r * 0.62, 0.3, 2.5); ctx.stroke();
        ctx.restore();
      } else if (hz.kind === 'lava_pool') {
        ctx.save();
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 16); ctx.fill(); ctx.stroke();
        if (hz.bridges) {
          for (const br of hz.bridges) {
            ctx.fillStyle = '#57534e'; ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 3;
            ctx.fillRect(br.x, br.y, br.w, br.h); ctx.strokeRect(br.x, br.y, br.w, br.h);
          }
        }
        ctx.restore();
      } else if (hz.kind === 'ice_patch') {
        ctx.save(); ctx.fillStyle = 'rgba(186, 230, 253, 0.42)'; ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2;
        if (hz.w) { ctx.fillRect(hz.x, hz.y, hz.w, hz.h); ctx.strokeRect(hz.x, hz.y, hz.w, hz.h); }
        else { ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r || 65, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.restore();
      } else if (hz.kind === 'corrosive_slime') {
        const pImg = CorrosivePuddleCache.get();
        const r = hz.r || 66;
        if (pImg) {
          const prevSm = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(pImg, Math.round(hz.x - r), Math.round(hz.y - r * 0.85), Math.round(r * 2), Math.round(r * 1.7));
          ctx.imageSmoothingEnabled = prevSm;
        } else {
          ctx.save(); ctx.fillStyle = 'rgba(126, 34, 206, 0.72)'; ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 3;
          ctx.fillRect(Math.round(hz.x - r * 0.8), Math.round(hz.y - r * 0.6), Math.round(r * 1.6), Math.round(r * 1.2));
          ctx.strokeRect(Math.round(hz.x - r * 0.8), Math.round(hz.y - r * 0.6), Math.round(r * 1.6), Math.round(r * 1.2));
          ctx.restore();
        }
      } else if (hz.kind === 'void_crack') {
        ctx.save(); ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.fillStyle = 'rgba(88, 28, 135, 0.5)';
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
  }
}

/** Draw Ground Shadows + Biome Hazards + Floor Markings (skips static baked layers when chunked!) */
function drawDungeonFloorObjects(ctx, game, viewRect, time, skipStatic = false) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;
  const pal = DUNGEON_BIOME_PALETTES[dg.mapId] || DUNGEON_BIOME_PALETTES[1];

  if (!skipStatic) {
    drawDungeonStaticChunkLayer(ctx, game, viewRect);
  }

  // Ch.II Swamp Shallow Puddle subtle 2px pixel shimmer (strictly viewport-culled, zero blur/gradient!)
  if (dg.mapId === 2 && dg.groundDecals && dg.groundDecals.length > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const tick = Math.floor(time * 2.4);
    for (let i = 0; i < dg.groundDecals.length; i++) {
      const dc = dg.groundDecals[i];
      if (dc.k !== 'ch2_puddle_a' && dc.k !== 'ch2_puddle_b') continue;
      if (viewRect && (dc.x + 24 < viewRect.left || dc.x - 24 > viewRect.right || dc.y + 18 < viewRect.top || dc.y - 18 > viewRect.bottom)) continue;
      const phase = (tick + i) % 4;
      if (phase === 0 || phase === 2) {
        ctx.fillStyle = phase === 0 ? '#e0f2fe' : '#bef264';
        ctx.fillRect(Math.round(dc.x - 6 + phase * 4), Math.round(dc.y - 2 + (i % 2) * 3), 4, 2);
      }
    }
    ctx.restore();
  }

  // Ch.IV Đảo Ma Cà Rồng: Animated Moving White Ocean Waves surrounding island & outer ocean voids!
  if (dg.mapId === 4 && game.currentMap) {
    const m = game.currentMap;
    const b = m.border || 155;
    const left = viewRect ? viewRect.left - 80 : 0;
    const right = viewRect ? viewRect.right + 80 : m.w;
    const top = viewRect ? viewRect.top - 80 : 0;
    const bottom = viewRect ? viewRect.bottom + 80 : m.h;
    ctx.save();
    ctx.lineCap = 'round';
    // Gently drifting white-cyan ocean wave crests around the entire island shoreline
    const waveDrift = Math.sin(time * 1.8) * 16;
    const stepW = 140;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
    ctx.lineWidth = 2.6;
    const drawWaveArc = (wx, wy, phase) => {
      if (wx + 50 < left || wx - 50 > right || wy + 30 < top || wy - 30 > bottom) return;
      const dx = Math.sin(time * 2.1 + phase) * 10;
      const dy = Math.cos(time * 1.5 + phase) * 4;
      ctx.beginPath();
      ctx.moveTo(wx - 28 + dx, wy + dy);
      ctx.quadraticCurveTo(wx - 10 + dx, wy - 7 + dy, wx + dx, wy + dy);
      ctx.quadraticCurveTo(wx + 12 + dx, wy + 7 + dy, wx + 28 + dx, wy + dy);
      ctx.stroke();
    };
    for (let wx = 40; wx < m.w; wx += stepW) {
      drawWaveArc(wx + waveDrift, b - 42, wx * 0.02);
      drawWaveArc(wx - waveDrift, b - 88, wx * 0.03 + 1.5);
      drawWaveArc(wx + waveDrift, m.h - b + 42, wx * 0.02 + 2.2);
      drawWaveArc(wx - waveDrift, m.h - b + 88, wx * 0.03 + 3.1);
    }
    for (let wy = b; wy < m.h - b; wy += stepW) {
      drawWaveArc(b - 52, wy + waveDrift * 0.6, wy * 0.02);
      drawWaveArc(m.w - b + 52, wy - waveDrift * 0.6, wy * 0.02 + 1.8);
    }
    // Animated wave ripples across exterior ocean voids (solid wall cells outside dungeon rooms!)
    if (dg.wallRows) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 2;
      for (const row of dg.wallRows) {
        if (row.y + 40 < top || row.y > bottom) continue;
        if (row.gy % 3 !== 0) continue;
        for (const tr of row.topRuns) {
          if (tr.x + tr.w < left || tr.x > right) continue;
          for (let rx = tr.x + 24; rx < tr.x + tr.w - 24; rx += 160) {
            const sx = rx + Math.sin(time * 1.9 + row.gy * 0.7 + rx * 0.01) * 9;
            ctx.beginPath();
            ctx.moveTo(sx - 18, row.y + 14);
            ctx.quadraticCurveTo(sx, row.y + 8, sx + 18, row.y + 14);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  // Dynamic Biome Hazards (animated spikes, spore bombs & Ch.IV pulsing blood_runes!)
  if (dg.hazards) {
    for (const hz of dg.hazards) {
      if (hz.kind !== 'spikes' && hz.kind !== 'spore_bomb' && hz.kind !== 'blood_rune') continue;
      if (viewRect && (hz.x + 65 < viewRect.left || hz.x - 65 > viewRect.right || hz.y + 65 < viewRect.top || hz.y - 65 > viewRect.bottom)) continue;
      if (hz.kind === 'spikes') {
        ctx.save();
        ctx.fillStyle = hz.active ? 'rgba(239, 68, 68, 0.5)' : 'rgba(100, 116, 139, 0.35)';
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill();
        if (hz.active) {
          ctx.fillStyle = '#e2e8f0';
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI * 2 / 6) * i;
            ctx.beginPath(); ctx.moveTo(hz.x + Math.cos(a) * 18, hz.y + Math.sin(a) * 18); ctx.lineTo(hz.x + Math.cos(a) * 8 - 5, hz.y + Math.sin(a) * 8); ctx.lineTo(hz.x + Math.cos(a) * 8 + 5, hz.y + Math.sin(a) * 8); ctx.closePath(); ctx.fill();
          }
        }
        ctx.restore();
      } else if (hz.kind === 'blood_rune') {
        ctx.save();
        ctx.fillStyle = hz.active ? 'rgba(225, 29, 72, 0.52)' : 'rgba(136, 19, 55, 0.24)';
        ctx.strokeStyle = hz.active ? '#fb7185' : '#be123c'; ctx.lineWidth = hz.active ? 3.2 : 2;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = hz.active ? '#ffe4e6' : '#f43f5e'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y - hz.r * 0.65); ctx.lineTo(hz.x + hz.r * 0.55, hz.y + hz.r * 0.45);
        ctx.lineTo(hz.x - hz.r * 0.55, hz.y + hz.r * 0.45); ctx.closePath(); ctx.stroke();
        ctx.restore();
      } else {
        ctx.save(); ctx.fillStyle = hz.armed ? '#facc15' : '#84cc16'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.armed ? 16 + Math.sin(time * 24) * 3 : 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
  }

  // 3. Boss Chamber ritual ring & floor boundary markers
  if (dg.bossPos && ds.bossRitualState === 'idle') {
    const bp = dg.bossPos, rm = dg.bossRoom;
    ctx.save();
    ctx.strokeStyle = dg.mapId === 4 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(244, 63, 94, 0.5)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(bp.x, bp.y, 72, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    if (rm) {
      ctx.strokeStyle = dg.mapId === 4 ? 'rgba(244, 63, 94, 0.28)' : 'rgba(239, 68, 68, 0.22)'; ctx.lineWidth = 2;
      ctx.strokeRect(rm.x + 12, rm.y + 12, rm.w - 24, rm.h - 24);
    }
    ctx.restore();
  }
  if (game.bossCutscene && dg.bossPos) {
    const prog = clamp(game.bossCutscene.t / game.bossCutscene.dur, 0, 1);
    const bp = dg.bossPos;
    ctx.save(); ctx.translate(bp.x, bp.y);
    ctx.strokeStyle = dg.mapId === 4 ? '#f43f5e' : pal.rune; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 30 + prog * 185, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = (dg.mapId === 4 ? '#be123c' : pal.rune) + '44';
    ctx.beginPath(); ctx.arc(0, 0, 26 + Math.sin(prog * 18) * 10, 0, Math.PI * 2); ctx.fill();
    // Ch.IV Quan Tài Cổ bursting open into swirling crimson bats!
    if (dg.mapId === 4) {
      for (let b = 0; b < 12; b++) {
        const ba = prog * 5.2 + (Math.PI * 2 / 12) * b;
        const br2 = 16 + prog * 170;
        const bx = Math.cos(ba) * br2, by = Math.sin(ba) * br2 - prog * 45;
        ctx.fillStyle = b % 2 === 0 ? '#f43f5e' : '#18181b';
        ctx.beginPath(); ctx.moveTo(bx - 9, by - 4); ctx.lineTo(bx, by + 3); ctx.lineTo(bx + 9, by - 4); ctx.lineTo(bx, by - 1); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

/**
 * Render one 2.5D horizontal wall row (Soul Knight / Enter the Gungeon 3/4 style):
 * - Top Cap with biome texture & crisp #14101f 2.5px outlines strictly on floor-facing sides
 * - 34px Front Vertical Face on southEdges where floor meets the wall below
 */
function drawDungeonWallRow25D(ctx, row, mapId, time, wallTex) {
  const pal = DUNGEON_BIOME_PALETTES[mapId] || DUNGEON_BIOME_PALETTES[1];
  const FACE_H = 34;
  const CELL_W = 40;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Draw Top Cap spans for this row
  for (const tr of row.topRuns) {
    const topX = Math.round(tr.x);
    const topY = Math.round(row.y - 6);
    const topW = Math.round(tr.w);
    const capH = 46;
    ctx.fillStyle = pal.top;
    ctx.fillRect(topX, topY, topW, capH);

    // Crisp 2D Pixel-Art PNG texture on Top Cap (zero alpha tinting so snow roof stays vivid!)
    if (wallTex) {
      ctx.save();
      ctx.globalAlpha = wallTex.topPat ? 1.0 : 0.28;
      ctx.fillStyle = wallTex.topPat || wallTex;
      ctx.fillRect(topX, topY, topW, capH);
      ctx.restore();
    } else {
      // Crisp top stone/terrain/ocean grain per 40px tile
      ctx.fillStyle = pal.topBevel;
      for (let gx = tr.gx; gx < tr.gx + tr.cells; gx++) {
        const tx = gx * CELL_W;
        if (mapId === 4) {
          // Ch.IV Deep Night Ocean Water exterior with pale white-blue wave crests!
          if ((gx + row.gy) % 2 === 0) {
            ctx.fillStyle = '#134074';
            ctx.fillRect(tx, topY + 2, CELL_W, 18);
          }
          if ((gx * 5 + row.gy * 11) % 3 === 0) {
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(tx + 5, topY + 18); ctx.quadraticCurveTo(tx + 20, topY + 12, tx + 35, topY + 18); ctx.stroke();
          }
          ctx.fillStyle = pal.topBevel;
        } else {
          if ((gx + row.gy) % 3 === 0) ctx.fillRect(tx + 4, topY + 6, 18, 6);
          if (mapId === 6) {
            // Thick snow blanket patches on top cap (Ch.VI Frost Peak)
            ctx.fillStyle = pal.snow;
            ctx.fillRect(tx + 1, topY + 1, CELL_W - 2, 12);
            ctx.fillStyle = pal.topBevel;
          } else if (mapId === 7 && (gx * 7 + row.gy * 13) % 5 === 0) {
            ctx.fillStyle = pal.star;
            ctx.fillRect(tx + 14, topY + 14, 3, 3);
            ctx.fillStyle = pal.topBevel;
          }
        }
      }
    }
  }

  // 2. Draw South-Facing 34px Vertical Wall Faces (ONLY where row below is walkable floor!)
  for (const sf of row.southFaces) {
    const sfX = Math.round(sf.x);
    const sfW = Math.round(sf.w);
    const fy = Math.round(row.baseY - FACE_H);
    // Crisp roof lip rim separating top cap from vertical front face
    ctx.fillStyle = pal.topBevel;
    ctx.fillRect(sfX, fy - 3, sfW, 3);
    ctx.fillStyle = INK;
    ctx.fillRect(sfX, fy, sfW, 2.5);

    // Front Face Body (crisp horizontally tiled 2.5D pixel-art brick face when PNG loaded!)
    if (wallTex && wallTex.faceImg) {
      const fImg = wallTex.faceImg, fw = fImg.width || 80;
      ctx.save();
      ctx.beginPath();
      ctx.rect(sfX, fy + 2, sfW, FACE_H - 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      const startX = Math.floor(sfX / fw) * fw;
      for (let dx = startX; dx < sfX + sfW; dx += fw) {
        ctx.drawImage(fImg, Math.round(dx), fy + 2, fw, FACE_H - 2);
      }
      ctx.restore();
    } else {
      ctx.fillStyle = wallTex || pal.face;
      ctx.fillRect(sfX, fy + 2, sfW, FACE_H - 2);
    }

    // Procedural Biome 3/4 Architecture Detailing only when PNG texture is not yet loaded
    if (!(wallTex && wallTex.faceImg)) for (let gx = sf.gx; gx < sf.gx + sf.cells; gx++) {
      const tx = gx * CELL_W;
      const hash = (gx * 73 + row.gy * 137) >>> 0;

      // Brick course mortar lines (when not covered cleanly by full PNG or as crisp ink accents)
      if (!wallTex) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, fy + 16); ctx.lineTo(tx + CELL_W, fy + 16);
        const shiftX = (row.gy % 2 === 0 ? 12 : 26);
        ctx.moveTo(tx + shiftX, fy + 2); ctx.lineTo(tx + shiftX, fy + 16);
        ctx.moveTo(tx + ((shiftX + 20) % CELL_W), fy + 16); ctx.lineTo(tx + ((shiftX + 20) % CELL_W), row.baseY);
        ctx.stroke();

        // Shade alternate brick face
        if (hash % 3 === 0) {
          ctx.fillStyle = pal.brick;
          ctx.fillRect(tx + 3, fy + 18, 16, 12);
        }
      }

      if (mapId === 1) {
        // Ch.1: Emerald vines draping down face + wildflowers
        if (hash % 2 === 0) {
          ctx.fillStyle = pal.vine;
          ctx.beginPath();
          ctx.arc(tx + 10, fy + 5, 5, 0, Math.PI * 2);
          ctx.arc(tx + 18, fy + 8, 6, 0, Math.PI * 2);
          ctx.arc(tx + 14, fy + 16, 4.5, 0, Math.PI * 2);
          ctx.fill();
          if (hash % 4 === 0) {
            ctx.fillStyle = hash % 8 === 0 ? '#fde047' : '#f472b6';
            ctx.beginPath(); ctx.arc(tx + 16, fy + 9, 2.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (mapId === 2) {
        // Ch.2: Twisted dark tree roots + glowing neon green & purple mushrooms
        ctx.strokeStyle = '#18141c'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tx + 6, fy + 2); ctx.quadraticCurveTo(tx + 18, fy + 16, tx + 10, row.baseY);
        ctx.stroke();
        if (hash % 3 !== 0) {
          const mCol = hash % 2 === 0 ? pal.glowA : pal.glowB;
          const mx = tx + 24, my = fy + 21;
          ctx.fillStyle = '#d6d3d1'; ctx.fillRect(mx - 1.5, my, 3, 6);
          ctx.fillStyle = mCol;
          ctx.beginPath(); ctx.arc(mx, my, 5.5, Math.PI, 0); ctx.fill();
        }
      } else if (mapId === 3) {
        // Ch.3: Egyptian sandstone hieroglyphs + tarnished gold trim
        ctx.fillStyle = pal.trim;
        ctx.fillRect(tx + 2, fy + 3, CELL_W - 4, 3);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.4;
        if (hash % 2 === 0) {
          ctx.strokeRect(tx + 14, fy + 10, 10, 12);
          ctx.beginPath(); ctx.moveTo(tx + 19, fy + 10); ctx.lineTo(tx + 19, fy + 26); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(tx + 20, fy + 18, 5, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (mapId === 4) {
        // Ch.IV Vampire Island: Gothic mossy sea-cliff walls with pointed arch reliefs & foam lip
        ctx.fillStyle = '#0f766e';
        if (hash % 2 === 0) {
          ctx.beginPath(); ctx.arc(tx + 10, fy + 6, 5, 0, Math.PI * 2); ctx.arc(tx + 18, fy + 8, 4.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#38bdf8'; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(tx + 11, row.baseY - 4); ctx.lineTo(tx + 11, fy + 16); ctx.quadraticCurveTo(tx + 20, fy + 7, tx + 29, fy + 16); ctx.lineTo(tx + 29, row.baseY - 4); ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (mapId === 5) {
        // Ch.V Volcano: Glowing fiery orange-red magma cracks in black basalt
        const pulse = 0.65 + Math.sin(time * 4 + gx) * 0.3;
        ctx.strokeStyle = pal.magma; ctx.globalAlpha = pulse; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tx + 6, fy + 4); ctx.lineTo(tx + 18, fy + 15); ctx.lineTo(tx + 12, row.baseY - 2);
        if (hash % 2 === 0) { ctx.moveTo(tx + 18, fy + 15); ctx.lineTo(tx + 32, fy + 22); }
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (mapId === 6) {
        // Ch.VI Frost Peak: Faceted icy blue crystal slabs + white snow lip + hanging icicles
        ctx.fillStyle = pal.iceHi;
        ctx.beginPath();
        ctx.moveTo(tx + 4, fy + 2); ctx.lineTo(tx + 14, fy + 2); ctx.lineTo(tx + 9, fy + 14); ctx.closePath();
        ctx.moveTo(tx + 24, fy + 2); ctx.lineTo(tx + 34, fy + 2); ctx.lineTo(tx + 29, fy + 17); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = pal.snow;
        ctx.fillRect(tx, fy - 4, CELL_W, 7);
      } else if (mapId === 7) {
        // Ch.VII Void Abyss: Fractured void stone + pulsing neon violet arcane runes
        const glow = 0.6 + Math.sin(time * 3.5 + gx * 0.9) * 0.35;
        ctx.strokeStyle = pal.neon; ctx.globalAlpha = glow; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx + 20, fy + 8); ctx.lineTo(tx + 29, fy + 17); ctx.lineTo(tx + 20, fy + 26); ctx.lineTo(tx + 11, fy + 17); ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Thick 2.5px Ink Outline at base floor boundary
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sf.x, row.baseY); ctx.lineTo(sf.x + sf.w, row.baseY);
    ctx.stroke();

    // Layer 2: Wall-Base Grass / Swamp Moss Micro-Sprites overlapping the wall-to-floor seam!
    if (mapId === 1 || mapId === 2) {
      const seamKey = mapId === 2 ? 'ch2_wall_moss' : 'ch1_wall_grass';
      const seamSpr = EnvDetailSprites.get(seamKey);
      const altSpr = mapId === 1 ? EnvDetailSprites.get('ch1_moss_patch') : EnvDetailSprites.get('ch2_moss');
      if (seamSpr) {
        for (let gx = sf.gx; gx < sf.gx + sf.cells; gx++) {
          const h = ((gx * 73 + row.gy * 137) >>> 0);
          if (h % 3 === 0) {
            const sx = gx * CELL_W + ((h % 13) + 2);
            const sy = row.baseY - seamSpr.height + 5;
            ctx.drawImage(seamSpr, Math.round(sx), Math.round(sy));
          } else if (altSpr && h % 7 === 1) {
            const sx = gx * CELL_W + 4;
            const sy = row.baseY - 8;
            ctx.drawImage(altSpr, Math.round(sx), Math.round(sy), 22, 14);
          }
        }
      }
    }
  }

  // 3. Exposed North / Left / Right Floor-Contact 2.5px Ink Borders
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const ne of row.northEdges) {
    ctx.moveTo(ne.x, row.y - 6); ctx.lineTo(ne.x + ne.w, row.y - 6);
  }
  for (const le of row.leftEdges) {
    ctx.moveTo(le.x, le.y - 6); ctx.lineTo(le.x, le.y + le.h);
  }
  for (const re of row.rightEdges) {
    ctx.moveTo(re.x, re.y - 6); ctx.lineTo(re.x, re.y + re.h);
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Push all viewport-visible 2.5D Dungeon Wall Rows & Interactive Architecture Objects
 * into the Y-sorted renderList so Hero/Mobs/Pillars/Walls depth-sort realistically!
 */
function collectDungeonRenderables(ctx, game, renderList, viewRect, time) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;
  const pal = DUNGEON_BIOME_PALETTES[dg.mapId] || DUNGEON_BIOME_PALETTES[1];
  const wallTex = getOptionalWallPattern(ctx, dg.mapId);

  // 1. 2.5D Wall Rows (offscreen row-cached + viewport-culled for 60 FPS on 4480x4480 maps)
  if (dg.wallRows) {
    for (const row of dg.wallRows) {
      if (viewRect && (row.baseY + 20 < viewRect.top || row.y - 16 > viewRect.bottom)) continue;
      renderList.push({
        y: row.baseY - 1,
        fn: () => WallRowCache.drawRow(ctx, row, dg.mapId, dg.seed || 0, time, wallTex, viewRect)
      });
    }
  } else if (dg.wallBlocks) {
    for (const wb of dg.wallBlocks) {
      if (viewRect && (wb.x + wb.w < viewRect.left || wb.x > viewRect.right || wb.y + wb.h < viewRect.top || wb.y > viewRect.bottom)) continue;
      renderList.push({
        y: wb.y + wb.h,
        fn: () => {
          ctx.fillStyle = pal.face; ctx.fillRect(wb.x, wb.y, wb.w, wb.h);
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(wb.x, wb.y, wb.w, wb.h);
        }
      });
    }
  }

  // 2. Cracked Secret Walls (viewport-culled, styled to match 2.5D wall with fracture glow)
  if (dg.secretWalls) {
    for (const sw of dg.secretWalls) {
      if (sw.opened) continue;
      if (viewRect && (sw.x + sw.w < viewRect.left || sw.x > viewRect.right || sw.y + sw.h < viewRect.top || sw.y > viewRect.bottom)) continue;
      renderList.push({
        y: sw.y + sw.h,
        fn: () => {
          ctx.save();
          ctx.fillStyle = pal.top; ctx.fillRect(sw.x, sw.y, sw.w, sw.h);
          const fh = Math.min(34, sw.h);
          ctx.fillStyle = pal.face; ctx.fillRect(sw.x, sw.y + sw.h - fh, sw.w, fh);
          ctx.fillStyle = pal.faceDark; ctx.fillRect(sw.x, sw.y + sw.h - 10, sw.w, 10);
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(sw.x, sw.y, sw.w, sw.h);
          const dmgStage = Math.max(1, 4 - Math.ceil(sw.hp || 3));
          ctx.strokeStyle = pal.crack; ctx.globalAlpha = 0.6 + Math.sin(time * 4.5) * 0.25; ctx.lineWidth = 2.6 + dmgStage * 0.5;
          ctx.beginPath();
          ctx.moveTo(sw.cx - 16, sw.cy - 14); ctx.lineTo(sw.cx - 2, sw.cy); ctx.lineTo(sw.cx + 14, sw.cy - 9);
          ctx.moveTo(sw.cx - 2, sw.cy); ctx.lineTo(sw.cx + 7, sw.cy + 15);
          if (dmgStage >= 2) { ctx.moveTo(sw.cx - 12, sw.cy + 12); ctx.lineTo(sw.cx - 2, sw.cy); }
          ctx.stroke();
          ctx.restore();
        }
      });
    }
  }

  // 3. Lockdown Rune Barriers (chained iron pillars + pulsing runic energy bars)
  if (dg.lockdownGates) {
    for (const g of dg.lockdownGates) {
      if (!ds.lockedRooms[g.roomId]) continue;
      if (viewRect && (g.x + g.w < viewRect.left || g.x > viewRect.right || g.y + g.h < viewRect.top || g.y > viewRect.bottom)) continue;
      renderList.push({
        y: g.y + g.h,
        fn: () => {
          ctx.save();
          const pulse = 0.35 + Math.sin(time * 7) * 0.14;
          ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`; ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 3;
          ctx.fillRect(g.x, g.y, g.w, g.h); ctx.strokeRect(g.x, g.y, g.w, g.h);
          // Energy chain strands across barrier
          ctx.strokeStyle = '#ffe4e6'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
          ctx.beginPath();
          if (g.w >= g.h) { ctx.moveTo(g.x, g.y + g.h * 0.5); ctx.lineTo(g.x + g.w, g.y + g.h * 0.5); }
          else { ctx.moveTo(g.x + g.w * 0.5, g.y); ctx.lineTo(g.x + g.w * 0.5, g.y + g.h); }
          ctx.stroke(); ctx.setLineDash([]);
          ctx.restore();
        }
      });
    }
  }

  // 4. Shortcut Gate & Lever
  if (dg.shortcutGate && !dg.shortcutGate.opened) {
    const sg = dg.shortcutGate;
    renderList.push({
      y: sg.y + sg.h,
      fn: () => {
        ctx.save();
        ctx.fillStyle = '#1e293b'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.fillRect(sg.x, sg.y, sg.w, sg.h); ctx.strokeRect(sg.x, sg.y, sg.w, sg.h);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
        const bars = sg.w >= sg.h ? Math.max(3, Math.floor(sg.w / 18)) : Math.max(3, Math.floor(sg.h / 18));
        ctx.beginPath();
        for (let b = 1; b < bars; b++) {
          if (sg.w >= sg.h) { const bx = sg.x + (sg.w / bars) * b; ctx.moveTo(bx, sg.y + 3); ctx.lineTo(bx, sg.y + sg.h - 3); }
          else { const by = sg.y + (sg.h / bars) * b; ctx.moveTo(sg.x + 3, by); ctx.lineTo(sg.x + sg.w - 3, by); }
        }
        ctx.stroke();
        ctx.restore();
      }
    });
  }
  if (dg.shortcutLever) {
    const lv = dg.shortcutLever;
    renderList.push({
      y: lv.y + 8,
      fn: () => {
        ctx.save(); ctx.translate(lv.x, lv.y);
        ctx.fillStyle = '#475569'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.roundRect(-16, -6, 32, 14, 4); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(lv.pulled ? 12 : -12, -26); ctx.stroke();
        ctx.strokeStyle = lv.pulled ? '#4ade80' : '#fbbf24'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(lv.pulled ? 12 : -12, -26); ctx.stroke();
        ctx.fillStyle = lv.pulled ? '#22c55e' : '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(lv.pulled ? 12 : -12, -26, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    });
  }

  // 5. 3-Chain Boss Door
  if (dg.bossDoor) {
    const bd = dg.bossDoor;
    const locked = !bd.unlocked || bd.arenaLocked;
    if (locked) {
      renderList.push({
        y: bd.y + bd.h,
        fn: () => {
          ctx.save();
          ctx.fillStyle = bd.arenaLocked ? 'rgba(185, 28, 28, 0.56)' : 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          ctx.fillRect(bd.x, bd.y, bd.w, bd.h); ctx.strokeRect(bd.x, bd.y, bd.w, bd.h);
          ctx.strokeStyle = bd.arenaLocked ? '#f87171' : '#fbbf24'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bd.x + 4, bd.y + 4, Math.max(4, bd.w - 8), Math.max(4, bd.h - 8));
          // 3 Seal Medallions across Boss Door
          const seals = ds.brokenSeals || [false, false, false];
          for (let s = 0; s < 3; s++) {
            const mx = bd.cx + (s - 1) * 20, my = bd.cy + 4;
            ctx.fillStyle = seals[s] ? '#334155' : '#f59e0b';
            ctx.strokeStyle = INK; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          const brokenCount = seals.filter(Boolean).length;
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          const bTxt = bd.arenaLocked ? '⚔️ Đang Chiến Boss!' : `🔒 Cổng Boss (${brokenCount}/3)`;
          ctx.strokeText(bTxt, bd.cx, bd.cy - 12); ctx.fillStyle = '#fef08a'; ctx.fillText(bTxt, bd.cx, bd.cy - 12);
          ctx.restore();
        }
      });
    }
  }

  // 6. Seal Pillars (2x Cel-Shaded Obelisk + directional energy tether toward Boss Door!)
  if (dg.sealPillars) {
    const doorPos = dg.bossDoor ? { x: dg.bossDoor.cx, y: dg.bossDoor.cy } : dg.bossPos;
    for (const sp of dg.sealPillars) {
      if (viewRect && (sp.x + 80 < viewRect.left || sp.x - 80 > viewRect.right || sp.y + 80 < viewRect.top || sp.y - 80 > viewRect.bottom)) continue;
      renderList.push({
        y: sp.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(sp.x, sp.y);
          ctx.fillStyle = 'rgba(10,7,20,0.38)';
          ctx.beginPath(); ctx.ellipse(0, 14, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
          ArtCache.draw(ctx, `seal_pillar_${sp.broken ? 'brk' : dg.mapId}`, 54, 72, 27, 54, g => {
            g.strokeStyle = INK; g.lineWidth = 2.8; g.lineJoin = 'round';
            g.fillStyle = sp.broken ? '#334155' : '#3b0764';
            g.beginPath(); g.roundRect(-19, -36, 38, 50, 8); g.fill(); g.stroke();
            g.fillStyle = sp.broken ? '#475569' : '#6b21a8';
            g.beginPath(); g.roundRect(-14, -32, 16, 42, 4); g.fill();
            g.fillStyle = sp.broken ? '#64748b' : '#c084fc';
            g.beginPath(); g.ellipse(0, -35, 19, 7, 0, 0, Math.PI * 2); g.fill(); g.stroke();
          });
          if (!sp.broken && doorPos) {
            const ang = Math.atan2(doorPos.y - sp.y, doorPos.x - sp.x);
            const gx = Math.cos(ang), gy = Math.sin(ang);
            ctx.lineWidth = 3.5; ctx.setLineDash([6, 6]);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.58)';
            ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(gx * 42, -16 + gy * 42); ctx.stroke();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.24)';
            ctx.beginPath(); ctx.moveTo(gx * 42, -16 + gy * 42); ctx.lineTo(gx * 76, -16 + gy * 76); ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.fillStyle = sp.broken ? '#475569' : '#fde047'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, -16 + Math.sin(time * 4) * 3, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
          const sLbl = sp.broken ? '✓ Phong Ấn Đã Vỡ' : `🔮 Phong Ấn ${sp.index + 1}/3`;
          ctx.strokeText(sLbl, 0, 32); ctx.fillStyle = sp.broken ? '#94a3b8' : '#fef08a'; ctx.fillText(sLbl, 0, 32);
          ctx.restore();
        }
      });
    }
  }

  // 7. Campfire Checkpoints (supports multi-campfire floors like Ch.I F1 + single campfire Ch.2..7)
  const campfireList = (dg.campfires && dg.campfires.length > 0) ? dg.campfires : (dg.campfire ? [dg.campfire] : []);
  for (let cfi = 0; cfi < campfireList.length; cfi++) {
    const cf = campfireList[cfi];
    if (!cf) continue;
    if (viewRect && (cf.x + 130 < viewRect.left || cf.x - 130 > viewRect.right || cf.y + 130 < viewRect.top || cf.y - 130 > viewRect.bottom)) continue;
    const isPassiveHealCf = !!(dg.campfires && dg.campfires.length > 0);
    renderList.push({
      y: cf.y + 8,
      fn: () => {
        ctx.save(); ctx.translate(Math.round(cf.x), Math.round(cf.y));
        if (cf.lit || isPassiveHealCf) {
          const auraR = cf.r || 110;
          ctx.fillStyle = 'rgba(251, 146, 60, 0.14)'; ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.fill();
          if (isPassiveHealCf) {
            ctx.strokeStyle = 'rgba(253, 186, 116, 0.48)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.arc(0, 0, auraR, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          }
        }
        const cfImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.campfire : null;
        if (cfImg && cfImg.complete && cfImg.naturalWidth > 0) {
          ctx.save();
          if (cf.lit || isPassiveHealCf) {
            for (let s = 0; s < 2; s++) {
              const p = (time * 0.9 + s * 0.5) % 1;
              ctx.fillStyle = `rgba(203, 213, 225, ${(1 - p) * 0.35})`;
              ctx.beginPath(); ctx.arc(Math.sin(time * 3 + s) * 4, -28 - p * 28, 4 + p * 6, 0, Math.PI * 2); ctx.fill();
            }
            const pulse = 1 + Math.sin(time * 12) * 0.035;
            ctx.scale(1, pulse);
            drawPropSpriteIfReady(ctx, 'campfire', 66, 20, '#fb923c');
          } else {
            ctx.globalAlpha = 0.72;
            ctx.scale(0.88, 0.85);
            drawPropSpriteIfReady(ctx, 'campfire', 66, 20);
          }
          ctx.restore();
        } else {
          ArtCache.draw(ctx, 'dungeon_campfire_base', 52, 42, 26, 26, g => {
            g.strokeStyle = INK; g.lineWidth = 2.2; g.lineJoin = 'round';
            g.fillStyle = '#78350f';
            g.save(); g.rotate(0.45); g.beginPath(); g.roundRect(-14, -4, 28, 8, 3); g.fill(); g.stroke(); g.restore();
            g.save(); g.rotate(-0.45); g.beginPath(); g.roundRect(-14, -4, 28, 8, 3); g.fill(); g.stroke(); g.restore();
            g.fillStyle = '#57534e';
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI * 2 / 6) * k;
              g.beginPath(); g.arc(Math.cos(a) * 15, Math.sin(a) * 9 + 4, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
            }
          });
          if (cf.lit || isPassiveHealCf) {
            const fl = Math.sin(time * 14) * 3;
            ctx.fillStyle = '#ea580c'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-8, -18, 0, -24 + fl); ctx.quadraticCurveTo(9, -17, 11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.moveTo(-6, 1); ctx.quadraticCurveTo(0, -16 + fl * 0.7, 6, 1); ctx.closePath(); ctx.fill();
          }
        }
        ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
        const cTxt = isPassiveHealCf ? '🔥 Lửa Trại Hồi Sức' : (cf.lit ? '🔥 Lửa Trại (Điểm Lưu)' : '🔥 Lửa Trại [F]');
        ctx.strokeText(cTxt, 0, 28); ctx.fillStyle = (cf.lit || isPassiveHealCf) ? '#fde047' : '#fed7aa'; ctx.fillText(cTxt, 0, 28);
        ctx.restore();
      }
    });
  }

  // 7B. Multi-Floor Wooden Palisade Fences (Ch.I F1 rough pixel wood fences using pre-baked fence_post micro-sprite!)
  if (dg.woodenFences && dg.woodenFences.length > 0) {
    const postSpr = EnvDetailSprites.get('fence_post');
    for (const wf of dg.woodenFences) {
      const midX = (wf.x1 + wf.x2) * 0.5, midY = (wf.y1 + wf.y2) * 0.5;
      if (viewRect && (Math.max(wf.x1, wf.x2) + 40 < viewRect.left || Math.min(wf.x1, wf.x2) - 40 > viewRect.right || Math.max(wf.y1, wf.y2) + 40 < viewRect.top || Math.min(wf.y1, wf.y2) - 40 > viewRect.bottom)) continue;
      renderList.push({
        y: midY + 4,
        fn: () => {
          const dx = wf.x2 - wf.x1, dy = wf.y2 - wf.y1;
          const dist = Math.hypot(dx, dy);
          const posts = Math.max(3, Math.floor(dist / 22));
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          // Crossbar rails
          ctx.strokeStyle = '#2e1204'; ctx.lineWidth = 9;
          ctx.beginPath(); ctx.moveTo(wf.x1, wf.y1 - 14); ctx.lineTo(wf.x2, wf.y2 - 14); ctx.stroke();
          ctx.strokeStyle = '#92400e'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(wf.x1, wf.y1 - 14); ctx.lineTo(wf.x2, wf.y2 - 14); ctx.stroke();
          // Pointed pixel wooden stakes
          for (let i = 0; i <= posts; i++) {
            const t = i / posts;
            const px = Math.round(wf.x1 + dx * t), py = Math.round(wf.y1 + dy * t);
            if (postSpr) {
              ctx.drawImage(postSpr, px - 8, py - 32);
            } else {
              ctx.fillStyle = 'rgba(10,7,20,0.34)'; ctx.fillRect(px - 6, py - 1, 14, 5);
              ctx.fillStyle = '#451a03'; ctx.fillRect(px - 6, py - 30, 12, 32);
              ctx.fillStyle = (i % 2 === 0) ? '#92400e' : '#78350f'; ctx.fillRect(px - 4, py - 28, 8, 28);
              ctx.fillStyle = '#b45309'; ctx.fillRect(px - 3, py - 32, 6, 6);
            }
          }
          ctx.restore();
        }
      });
    }
  }

  // 7C. Set-Piece Cluster Props (Mini-Forest trees/rocks, Goblin Camp crates/barrels/stakes, Ruin walls/pillars, Swamp mushrooms)
  if (dg.floorProps && dg.floorProps.length > 0) {
    for (const fp of dg.floorProps) {
      if (viewRect && (fp.x + 96 < viewRect.left || fp.x - 96 > viewRect.right || fp.y + 96 < viewRect.top || fp.y - 96 > viewRect.bottom)) continue;
      renderList.push({
        y: fp.y + 12,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(fp.x), Math.round(fp.y));
          ctx.imageSmoothingEnabled = false;
          const micro = (fp.kind === 'prop_crate' || fp.kind === 'prop_barrel' || fp.kind === 'prop_stakes' || fp.kind === 'prop_ruin_wall')
            ? EnvDetailSprites.get(fp.kind)
            : null;
          if (micro) {
            const sc = fp.scale || 1;
            const dw = Math.round(micro.width * sc), dh = Math.round(micro.height * sc);
            ctx.drawImage(micro, Math.round(-dw * 0.5), Math.round(14 - dh), dw, dh);
            ctx.restore();
            return;
          }
          const baseSz = (fp.kind === 'tree' || fp.kind === 'pinetree') ? 94
            : fp.kind === 'arena_pillar' ? 84
            : fp.kind === 'mushroom' ? 58
            : 52;
          const sz = Math.round(baseSz * (fp.scale || 1));
          ctx.fillStyle = 'rgba(18,22,32,0.28)'; ctx.fillRect(Math.round(-sz * 0.28), 6, Math.round(sz * 0.56), 10);
          if (!drawPropSpriteIfReady(ctx, fp.kind, sz, 18)) {
            ctx.fillStyle = (fp.kind === 'tree' || fp.kind === 'pinetree') ? '#166534' : fp.kind === 'mushroom' ? '#7c3aed' : '#64748b';
            ctx.fillRect(-16, -28, 32, 34);
          }
          ctx.restore();
        }
      });
    }
  }

  // 7D. Destructible Goblin War Drums (Ch.I F1: buff Goblins +25% within 280px while intact!)
  if (dg.warDrums && dg.warDrums.length > 0) {
    for (const wd of dg.warDrums) {
      if (viewRect && (wd.x + 300 < viewRect.left || wd.x - 300 > viewRect.right || wd.y + 300 < viewRect.top || wd.y - 300 > viewRect.bottom)) continue;
      renderList.push({
        y: wd.y + 12,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(wd.x), Math.round(wd.y));
          if (!wd.destroyed) {
            // Flat pixel red buff aura boundary (280px)
            const bR = wd.buffR || 280;
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.36)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([12, 10]);
            ctx.beginPath(); ctx.arc(0, 0, bR, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            // Drum sprite + pulsing beat scale
            const beat = 1 + Math.abs(Math.sin(time * 5.2)) * 0.05;
            ctx.fillStyle = 'rgba(10,7,20,0.42)'; ctx.fillRect(-26, 8, 52, 10);
            ctx.save();
            ctx.scale(beat, 2 - beat);
            if (!drawPropSpriteIfReady(ctx, 'goblin_war_drum', 78, 20, '#ef4444')) {
              ctx.fillStyle = '#991b1b'; ctx.fillRect(-20, -24, 40, 32);
              ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(-20, -24, 40, 32);
            }
            ctx.restore();
            // Compact pixel HP bar above intact war drum
            const bw = 54, bh = 7, bx = -27, by = -68;
            const pct = clamp((wd.hp || 0) / Math.max(1, wd.maxHp || 320), 0, 1);
            ctx.fillStyle = INK; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = '#3f1d2e'; ctx.fillRect(bx, by, bw, bh);
            ctx.fillStyle = '#ef4444'; ctx.fillRect(bx, by, Math.round(bw * pct), bh);
            ctx.textAlign = 'center'; ctx.font = '900 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
            ctx.strokeText('🥁 Đập Vỡ Trống!', 0, by - 6);
            ctx.fillStyle = '#fca5a5'; ctx.fillText('🥁 Đập Vỡ Trống!', 0, by - 6);
          } else {
            // Shattered wooden debris
            ctx.fillStyle = '#451a03'; ctx.fillRect(-22, 2, 16, 7); ctx.fillRect(4, -2, 18, 7);
            ctx.fillStyle = '#92400e'; ctx.fillRect(-10, 6, 18, 5);
            ctx.textAlign = 'center'; ctx.font = '800 10px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
            ctx.strokeText('✓ Trống Đã Vỡ', 0, 22); ctx.fillStyle = '#94a3b8'; ctx.fillText('✓ Trống Đã Vỡ', 0, 22);
          }
          ctx.restore();
        }
      });
    }
  }

  // 7E. Patrol Seal Shards (Ch.I F2: 3 Mảnh Ấn Tuần Tra in 3 ruined wings!)
  if (dg.patrolShards && dg.patrolShards.length > 0) {
    for (const sh of dg.patrolShards) {
      if (viewRect && (sh.x + 80 < viewRect.left || sh.x - 80 > viewRect.right || sh.y + 80 < viewRect.top || sh.y - 80 > viewRect.bottom)) continue;
      renderList.push({
        y: sh.y + 12,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(sh.x), Math.round(sh.y));
          ctx.fillStyle = 'rgba(10,7,20,0.4)'; ctx.fillRect(-20, 8, 40, 8);
          // Flat pixel stone pedestal
          ctx.fillStyle = INK; ctx.fillRect(-18, -8, 36, 20);
          ctx.fillStyle = '#475569'; ctx.fillRect(-16, -6, 32, 16);
          ctx.fillStyle = '#64748b'; ctx.fillRect(-14, -4, 28, 6);
          if (!sh.collected) {
            const bob = Math.round(Math.sin(time * 4.5 + sh.index) * 4);
            // Hovering pixel Patrol Seal Crest (golden-cyan)
            ctx.fillStyle = INK; ctx.fillRect(-10, -34 + bob, 20, 22);
            ctx.fillStyle = '#38bdf8'; ctx.fillRect(-8, -32 + bob, 16, 18);
            ctx.fillStyle = '#fde047'; ctx.fillRect(-4, -28 + bob, 8, 10);
            ctx.fillStyle = '#ffffff'; ctx.fillRect(-2, -26 + bob, 4, 4);
            ctx.textAlign = 'center'; ctx.font = '900 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
            const shLbl = `🛡️ ${sh.label} [F]`;
            ctx.strokeText(shLbl, 0, -42 + bob); ctx.fillStyle = '#7dd3fc'; ctx.fillText(shLbl, 0, -42 + bob);
          } else {
            ctx.textAlign = 'center'; ctx.font = '800 10px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
            ctx.strokeText('✓ Đã Thu Hồi Ấn', 0, 24); ctx.fillStyle = '#86efac'; ctx.fillText('✓ Đã Thu Hồi Ấn', 0, 24);
          }
          ctx.restore();
        }
      });
    }
  }

  // 7F. Multi-Floor Exit Portal (portal_locked.png -> portal_open.png once Floor Boss defeated!)
  if (dg.floorExitPortal) {
    const fep = dg.floorExitPortal;
    const isPortalOpen = !!((fep.unlocked && fep.locked !== true) || (ds && (ds.bossDefeated || ds.floorExitUnlocked)));
    if (!viewRect || !(fep.x + 140 < viewRect.left || fep.x - 140 > viewRect.right || fep.y + 140 < viewRect.top || fep.y - 140 > viewRect.bottom)) {
      const lockMsg = isPortalOpen ? '' : (dg.floor === 1 ? 'Hạ Thủ Lĩnh Chiến Trống để mở!' : 'Hạ Mẫu Thể Slime Tím để mở!');
      renderList.push({
        y: fep.y + 16,
        fn: () => drawPortal(ctx, fep.x, fep.y, isPortalOpen ? `🌀 ${fep.label} [F]` : `🔒 ${fep.label}`, isPortalOpen, '#38bdf8', time, lockMsg)
      });
    }
  }

  // 8. Secret Ancient Steles & Chests
  if (dg.secretSteles) {
    for (const stObj of dg.secretSteles) {
      if (viewRect && (stObj.x + 60 < viewRect.left || stObj.x - 60 > viewRect.right || stObj.y + 60 < viewRect.top || stObj.y - 60 > viewRect.bottom)) continue;
      renderList.push({
        y: stObj.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(stObj.x), Math.round(stObj.y));
          ctx.fillStyle = 'rgba(10,7,20,0.36)'; ctx.beginPath(); ctx.ellipse(0, 14, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
          const stImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.ancient_stele : null;
          if (stImg && stImg.complete && stImg.naturalWidth > 0) {
            ctx.save();
            if (stObj.claimed) {
              ctx.globalAlpha = 0.56;
              drawPropSpriteIfReady(ctx, 'ancient_stele', 82, 20);
            } else {
              drawPropSpriteIfReady(ctx, 'ancient_stele', 84, 20, '#fde047');
            }
            ctx.restore();
          } else {
            ArtCache.draw(ctx, `dungeon_stele_${stObj.claimed ? 'cld' : 'new'}`, 52, 70, 26, 52, g => {
              g.strokeStyle = INK; g.lineWidth = 2.8;
              g.fillStyle = stObj.claimed ? '#334155' : '#1e1b4b';
              g.beginPath(); g.moveTo(-19, 14); g.lineTo(-16, -34); g.lineTo(0, -44); g.lineTo(16, -34); g.lineTo(19, 14); g.closePath(); g.fill(); g.stroke();
              g.strokeStyle = stObj.claimed ? '#64748b' : '#fde047'; g.lineWidth = 2.2;
              g.beginPath(); g.arc(0, -16, 7, 0, Math.PI * 2); g.stroke();
              g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 4); g.stroke();
            });
          }
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          const sTxt = stObj.claimed ? '🪨 Bia Đá (Đã Nhận)' : '✨ Bia Cổ (+1 SP) [F]';
          ctx.strokeText(sTxt, 0, 34); ctx.fillStyle = stObj.claimed ? '#94a3b8' : '#fde047'; ctx.fillText(sTxt, 0, 34);
          ctx.restore();
        }
      });
    }
  }
  if (dg.chests) {
    for (const ch of dg.chests) {
      if (viewRect && (ch.x + 50 < viewRect.left || ch.x - 50 > viewRect.right || ch.y + 50 < viewRect.top || ch.y - 50 > viewRect.bottom)) continue;
      renderList.push({
        y: ch.y + 10,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(ch.x), Math.round(ch.y));
          ctx.fillStyle = 'rgba(10,7,20,0.32)'; ctx.beginPath(); ctx.ellipse(0, 11, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
          const chImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.treasure_chest : null;
          if (chImg && chImg.complete && chImg.naturalWidth > 0) {
            ctx.save();
            if (ch.opened) {
              ctx.globalAlpha = 0.45;
              ctx.scale(0.95, 0.9);
              drawPropSpriteIfReady(ctx, 'treasure_chest', 48, 16);
            } else {
              drawPropSpriteIfReady(ctx, 'treasure_chest', 50, 16, '#fde047');
            }
            ctx.restore();
          } else {
            ArtCache.draw(ctx, `dungeon_chest_${ch.opened ? 'open' : 'shut'}`, 44, 38, 22, 24, g => {
              g.strokeStyle = INK; g.lineWidth = 2.5; g.lineJoin = 'round';
              g.fillStyle = ch.opened ? '#475569' : '#b45309';
              g.beginPath(); g.roundRect(-17, -10, 34, 22, 5); g.fill(); g.stroke();
              if (!ch.opened) {
                g.fillStyle = '#f59e0b'; g.beginPath(); g.roundRect(-17, -14, 34, 11, 4); g.fill(); g.stroke();
                g.fillStyle = '#fef08a'; g.fillRect(-4, -8, 8, 9); g.strokeRect(-4, -8, 8, 9);
              } else {
                g.fillStyle = '#0f172a'; g.fillRect(-13, -8, 26, 10);
              }
            });
          }
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
          if (!ch.opened) { ctx.strokeText('🧰 Rương [F]', 0, 26); ctx.fillStyle = '#fde047'; ctx.fillText('🧰 Rương [F]', 0, 26); }
          ctx.restore();
        }
      });
    }
  }

  // 9. 7 Chapter-Unique Boss Ritual Altars (boss_ritual_ch1..7 PNGs, bottom-center anchored + respawn dimming!)
  const snapBcAlt = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
    ? (NetInterpolator.getLastSnapshot().bc || 0) : 0;
  const altarBossCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
    ? snapBcAlt : (game && game.getBossCooldownSec ? Math.ceil(game.getBossCooldownSec(dg.mapId)) : 0);
  const isSubFloorWithoutMainAltar = (dg.totalFloors > 1 && dg.floor < dg.totalFloors);
  if (dg.bossPos && !isSubFloorWithoutMainAltar && (ds.bossRitualState === 'idle' || (ds.bossRitualState === 'defeated' && altarBossCd > 0))) {
    const bp = dg.bossPos;
    const isRespawning = altarBossCd > 0;
    const chIdx = clamp(Math.floor(dg.mapId || 1), 1, 7);
    const altarKey = `boss_ritual_ch${chIdx}`;
    const ch2Seals = (ds.ch2Seals) || (typeof Account !== 'undefined' ? {
      h: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.hydra),
      s: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.scorpion),
      u: Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : false
    } : { h: true, s: true, u: true });
    const isCh2Locked = chIdx === 2 && !isRespawning && !ch2Seals.u;
    renderList.push({
      y: bp.y + 14,
      fn: () => {
        ctx.save(); ctx.translate(Math.round(bp.x), Math.round(bp.y));
        const bob = Math.sin(time * 3.5) * 4;
        ctx.fillStyle = 'rgba(10,7,20,0.45)'; ctx.beginPath(); ctx.ellipse(0, 18, 38, 13, 0, 0, Math.PI * 2); ctx.fill();
        const aImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites[altarKey] : null;
        if (aImg && aImg.complete && aImg.naturalWidth > 0) {
          ctx.save();
          if (isRespawning || isCh2Locked) ctx.globalAlpha = isRespawning ? 0.55 : 0.78;
          const { w: targetW, h: targetH } = getPropDrawDims(altarKey, aImg, chIdx === 7 ? 104 : chIdx === 2 ? 98 : 94);
          if (!isRespawning && !isCh2Locked) {
            drawGlowSprite(ctx, 0, Math.round(-targetH * 0.34), targetH * 0.55, chIdx === 4 ? '#f43f5e' : pal.rune, 0.30);
          }
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(getFastSprite(aImg), Math.round(-targetW * 0.5), Math.round(-targetH + 22), targetW, targetH);
          ctx.restore();
        } else {
          ctx.save();
          if (isRespawning) ctx.globalAlpha = 0.55;
          ArtCache.draw(ctx, altarKey, 86, 86, 43, 60, g => {
            g.strokeStyle = INK; g.lineWidth = 2.8; g.lineJoin = 'round';
            g.fillStyle = pal.face; g.beginPath(); g.roundRect(-28, -2, 56, 20, 6); g.fill(); g.stroke();
            g.fillStyle = pal.topBevel; g.beginPath(); g.ellipse(0, -2, 28, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
            if (dg.mapId === 1) {
              g.fillStyle = '#f59e0b';
              g.beginPath(); g.moveTo(-16, -6); g.lineTo(-20, -28); g.lineTo(-8, -18); g.lineTo(0, -34); g.lineTo(8, -18); g.lineTo(20, -28); g.lineTo(16, -6); g.closePath();
              g.fill(); g.stroke();
              g.fillStyle = '#fde047'; g.fillRect(-14, -12, 28, 5);
              g.fillStyle = '#ef4444'; g.beginPath(); g.arc(0, -18, 4.5, 0, Math.PI * 2); g.fill(); g.stroke();
            } else if (dg.mapId === 2) {
              g.fillStyle = '#cbd5e1'; g.beginPath(); g.roundRect(-4, -44, 8, 40, 2); g.fill(); g.stroke();
              g.fillStyle = '#facc15'; g.fillRect(-12, -32, 24, 5); g.strokeRect(-12, -32, 24, 5);
              g.fillStyle = '#365314';
              g.beginPath(); g.moveTo(-20, 6); g.quadraticCurveTo(-12, -18, 8, -14); g.quadraticCurveTo(22, -6, 18, 8); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#a3e635'; g.beginPath(); g.arc(-10, -10, 4, 0, Math.PI * 2); g.arc(10, -6, 3.5, 0, Math.PI * 2); g.fill();
            } else if (dg.mapId === 3) {
              g.fillStyle = '#d97706'; g.beginPath(); g.moveTo(-18, 8); g.lineTo(-14, -34); g.lineTo(0, -44); g.lineTo(14, -34); g.lineTo(18, 8); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#fde047'; g.fillRect(-10, -24, 20, 5); g.fillRect(-10, -12, 20, 5);
              g.fillStyle = '#2dd4bf'; g.beginPath(); g.arc(0, -32, 5, 0, Math.PI * 2); g.fill(); g.stroke();
            } else if (dg.mapId === 4) {
              g.fillStyle = '#450a0a';
              g.beginPath(); g.moveTo(-14, 12); g.lineTo(-20, -18); g.lineTo(-10, -40); g.lineTo(10, -40); g.lineTo(20, -18); g.lineTo(14, 12); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#7f1d1d';
              g.beginPath(); g.moveTo(-10, 8); g.lineTo(-15, -18); g.lineTo(-7, -34); g.lineTo(7, -34); g.lineTo(15, -18); g.lineTo(10, 8); g.closePath(); g.fill();
              g.strokeStyle = '#cbd5e1'; g.lineWidth = 2.4;
              g.beginPath(); g.moveTo(0, -28); g.lineTo(0, 2); g.moveTo(-8, -18); g.lineTo(8, -18); g.stroke();
              g.fillStyle = '#f43f5e'; g.beginPath(); g.arc(0, -18, 4.2, 0, Math.PI * 2); g.fill();
            } else if (dg.mapId === 5) {
              g.fillStyle = '#ea580c'; g.beginPath(); g.ellipse(0, -2, 22, 8, 0, 0, Math.PI * 2); g.fill();
              g.fillStyle = '#1c1917'; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-5, -36); g.lineTo(0, -48); g.lineTo(5, -36); g.lineTo(6, 0); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#f97316'; g.fillRect(-1.5, -40, 3, 36);
              g.fillStyle = '#9a3412'; g.fillRect(-14, -26, 28, 6); g.strokeRect(-14, -26, 28, 6);
            } else if (dg.mapId === 6) {
              g.fillStyle = '#38bdf8';
              g.beginPath(); g.moveTo(0, -50); g.lineTo(18, -16); g.lineTo(12, 6); g.lineTo(-12, 6); g.lineTo(-18, -16); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#e0f2fe';
              g.beginPath(); g.moveTo(0, -50); g.lineTo(-5, -12); g.lineTo(-12, 4); g.lineTo(-17, -16); g.closePath(); g.fill();
            } else {
              g.fillStyle = '#1e1b4b';
              g.beginPath(); g.moveTo(0, -46); g.lineTo(16, -14); g.lineTo(0, 4); g.lineTo(-16, -14); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#e879f9'; g.beginPath(); g.arc(0, -20, 7, 0, Math.PI * 2); g.fill();
            }
          });
          ctx.restore();
        }
        // Ch.II Dual-Seal Glowing Venom Root Vines wrapping Treant Altar until Hydra & Scorpion Bosses are defeated!
        if (isCh2Locked) {
          ctx.save();
          if (!ch2Seals.h) {
            ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 4.6;
            ctx.beginPath(); ctx.moveTo(-42, 12); ctx.bezierCurveTo(-18, -28, 22, -4, 38, -56); ctx.stroke();
            ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(-42, 12); ctx.bezierCurveTo(-18, -28, 22, -4, 38, -56); ctx.stroke();
          }
          if (!ch2Seals.s) {
            ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 4.6;
            ctx.beginPath(); ctx.moveTo(42, 12); ctx.bezierCurveTo(16, -30, -22, -6, -38, -54); ctx.stroke();
            ctx.strokeStyle = '#bef264'; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(42, 12); ctx.bezierCurveTo(16, -30, -22, -6, -38, -54); ctx.stroke();
          }
          ctx.restore();
        }
        if (!isRespawning && !isCh2Locked) {
          ctx.save(); ctx.translate(0, -24 + bob);
          ctx.strokeStyle = chIdx === 4 ? '#f43f5e' : pal.rune; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.72;
          ctx.beginPath(); ctx.arc(0, 0, 28 + Math.sin(time * 4) * 3, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        ctx.textAlign = 'center'; ctx.font = '900 13px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        if (isRespawning) {
          const mm = String(Math.floor(altarBossCd / 60)).padStart(2, '0');
          const ss = String(altarBossCd % 60).padStart(2, '0');
          const cdLbl = `⏳ Hồi sinh: ${mm}:${ss}`;
          ctx.strokeText(cdLbl, 0, 44); ctx.fillStyle = '#fde047'; ctx.fillText(cdLbl, 0, 44);
          const tokCnt = (typeof Account !== 'undefined' && Account.getMaterialCount) ? Account.getMaterialCount('boss_reset_token') : 0;
          if (tokCnt > 0) {
            ctx.font = '800 11px Nunito'; ctx.lineWidth = 3.2;
            const tLbl = `[T] Dùng Lệnh Bài Tái Chiến (Có x${tokCnt})`;
            ctx.strokeText(tLbl, 0, 60); ctx.fillStyle = '#fda4af'; ctx.fillText(tLbl, 0, 60);
          }
        } else if (isCh2Locked) {
          const cnt = (ch2Seals.h ? 1 : 0) + (ch2Seals.s ? 1 : 0);
          const lLbl = `🔒 Phong Ấn Song Độc (${cnt}/2): Hạ Mãng Xà & Bọ Cạp Chúa!`;
          ctx.strokeText(lLbl, 0, 44); ctx.fillStyle = '#86efac'; ctx.fillText(lLbl, 0, 44);
        } else {
          const ritualLabel = chIdx === 1 ? '👑 Vương Miện Vua Slime [F]'
            : chIdx === 2 ? '🌳 Gốc Cây Cổ Kiếm [F]'
            : chIdx === 3 ? '🏺 Bàn Thờ Pharaoh [F]'
            : chIdx === 4 ? '⚰️ Quan Tài Cổ [F]'
            : chIdx === 5 ? '🔥 Đỉnh Kiếm Dung Nham [F]'
            : chIdx === 6 ? '❄️ Khối Băng Cổ [F]' : '🕳️ Vết Rách Hư Không [F]';
          ctx.strokeText(ritualLabel, 0, 44); ctx.fillStyle = '#fecaca'; ctx.fillText(ritualLabel, 0, 44);
        }
        ctx.restore();
      }
    });
  }

  // 10. Boss Arena Stone Pillars (arena_pillar.png: Intact -> Cracked tilt+cracks+smoke -> Ruined 35% base+rubble!) & Ch.VI Ice Crystals
  if (dg.arenaPillars) {
    const pImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.arena_pillar : null;
    const hasPillarImg = !!(pImg && pImg.complete && pImg.naturalWidth > 0);
    for (let i = 0; i < dg.arenaPillars.length; i++) {
      const pl = dg.arenaPillars[i];
      if (viewRect && (pl.x + 60 < viewRect.left || pl.x - 60 > viewRect.right || pl.y + 60 < viewRect.top || pl.y - 60 > viewRect.bottom)) continue;
      const intact = ds.arenaPillars ? ds.arenaPillars[i] : pl.intact;
      const cracked = !!(intact && ds.pillarCracked && ds.pillarCracked[i]);
      const pState = !intact ? 'ruined' : cracked ? 'cracked' : 'intact';
      renderList.push({
        y: pl.y + (intact ? 16 : -999),
        fn: () => {
          ctx.save(); ctx.translate(Math.round(pl.x), Math.round(pl.y));
          if (hasPillarImg) {
            const fastP = getFastSprite(pImg);
            const natW = fastP.width || pImg.naturalWidth;
            const natH = fastP.height || pImg.naturalHeight;
            const { w: targetW, h: targetH } = getPropDrawDims('arena_pillar', pImg, Math.max(92, (pl.r || 26) * 3.6));
            const prevSmooth = ctx.imageSmoothingEnabled;
            if (pState === 'ruined') {
              // Sập: draw only bottom 35% pedestal base + scattered broken stone rubble
              ctx.fillStyle = 'rgba(10,7,20,0.32)'; ctx.beginPath(); ctx.ellipse(0, 10, pl.r + 10, 12, 0, 0, Math.PI * 2); ctx.fill();
              const srcY = Math.floor(natH * 0.65);
              const srcH = Math.max(1, natH - srcY);
              const baseH = Math.max(1, Math.round(targetH * 0.35));
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(fastP, 0, srcY, natW, srcH, Math.round(-targetW * 0.5), Math.round(-baseH + 18), targetW, baseH);
              ctx.imageSmoothingEnabled = prevSmooth;
              const rubble = [[-22, 8, 7.5], [20, 5, 6.5], [-10, 15, 5.5], [14, 14, 6]];
              ctx.strokeStyle = INK; ctx.lineWidth = 2;
              for (const [rx, ry, rr] of rubble) {
                ctx.fillStyle = pal.faceDark; ctx.beginPath(); ctx.arc(rx, ry, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = pal.topBevel; ctx.beginPath(); ctx.arc(rx - 1.5, ry - 1.5, rr * 0.5, 0, Math.PI * 2); ctx.fill();
              }
            } else {
              ctx.fillStyle = 'rgba(10,7,20,0.40)'; ctx.beginPath(); ctx.ellipse(0, 18, pl.r + 9, 12, 0, 0, Math.PI * 2); ctx.fill();
              ctx.save();
              if (pState === 'cracked') ctx.rotate(i % 2 === 0 ? 0.055 : -0.055);
              ctx.imageSmoothingEnabled = false;
              ctx.drawImage(fastP, Math.round(-targetW * 0.5), Math.round(-targetH + 22), targetW, targetH);
              ctx.imageSmoothingEnabled = prevSmooth;
              if (pState === 'cracked') {
                ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.6;
                ctx.beginPath();
                ctx.moveTo(-targetW * 0.32, -targetH * 0.54); ctx.lineTo(-2, -targetH * 0.38); ctx.lineTo(targetW * 0.30, -targetH * 0.46);
                ctx.moveTo(-2, -targetH * 0.38); ctx.lineTo(6, -targetH * 0.14);
                ctx.moveTo(-targetW * 0.24, -targetH * 0.24); ctx.lineTo(-5, -targetH * 0.32);
                ctx.stroke();
                ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
                ctx.beginPath();
                ctx.moveTo(-targetW * 0.31, -targetH * 0.53); ctx.lineTo(-1, -targetH * 0.37); ctx.lineTo(targetW * 0.31, -targetH * 0.45);
                ctx.moveTo(-1, -targetH * 0.37); ctx.lineTo(7, -targetH * 0.13);
                ctx.stroke();
              }
              ctx.restore();
            }
          } else {
            ArtCache.draw(ctx, `arena_pillar_m${dg.mapId}_${pState}_r${pl.r}`, 88, 92, 44, 62, g => {
              g.strokeStyle = INK; g.lineWidth = 2.8; g.lineJoin = 'round';
              if (pState === 'ruined') {
                g.fillStyle = 'rgba(10,7,20,0.28)'; g.beginPath(); g.ellipse(0, 4, pl.r + 8, 12, 0, 0, Math.PI * 2); g.fill();
                const chunks = [[-14, 2, 11], [10, -2, 9], [-2, 6, 8], [16, 6, 6]];
                for (const [cx, cy, cr] of chunks) {
                  g.fillStyle = pal.faceDark; g.beginPath(); g.arc(cx, cy, cr, 0, Math.PI * 2); g.fill(); g.stroke();
                  g.fillStyle = pal.topBevel; g.beginPath(); g.arc(cx - 2, cy - 2, cr * 0.55, 0, Math.PI * 2); g.fill();
                }
              } else {
                g.fillStyle = 'rgba(10,7,20,0.36)'; g.beginPath(); g.ellipse(0, 18, pl.r + 8, 12, 0, 0, Math.PI * 2); g.fill();
                g.fillStyle = pal.face; g.beginPath(); g.roundRect(-pl.r, -34, pl.r * 2, 52, 12); g.fill(); g.stroke();
                g.fillStyle = pal.faceDark; g.fillRect(0, -28, pl.r - 3, 44);
                g.fillStyle = pal.topBevel; g.beginPath(); g.ellipse(0, -30, pl.r, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
                g.strokeStyle = pal.rune; g.lineWidth = 2.2;
                g.beginPath(); g.arc(0, -6, 6, 0, Math.PI * 2); g.stroke();
                if (pState === 'cracked') {
                  g.strokeStyle = '#fb923c'; g.lineWidth = 3;
                  g.beginPath(); g.moveTo(-pl.r + 5, -24); g.lineTo(-2, -10); g.lineTo(pl.r - 4, -18);
                  g.moveTo(-2, -10); g.lineTo(6, 12); g.stroke();
                  g.strokeStyle = INK; g.lineWidth = 2;
                  g.beginPath(); g.moveTo(-pl.r + 6, -23); g.lineTo(-1, -9); g.lineTo(pl.r - 3, -17);
                  g.moveTo(-1, -9); g.lineTo(7, 13); g.stroke();
                }
              }
            });
          }
          if (intact && dg.mapId === 4) {
            // Gothic Blue-Flame Torch crowning each of the 4 Vampire Castle Pillars!
            const capY = hasPillarImg ? -Math.max(92, (pl.r || 26) * 3.6) + 28 : -32;
            const fl = Math.sin(time * 14 + i * 2.1) * 3;
            drawGlowSprite(ctx, 0, capY - 12, 34, '#38bdf8', 0.45);
            ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-10, capY); ctx.quadraticCurveTo(-7, capY - 18, 0, capY - 24 + fl);
            ctx.quadraticCurveTo(8, capY - 17, 10, capY); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath(); ctx.moveTo(-4.5, capY - 1); ctx.quadraticCurveTo(0, capY - 16 + fl * 0.6, 4.5, capY - 1); ctx.closePath(); ctx.fill();
          }
          if (cracked) {
            for (let sm = 0; sm < 3; sm++) {
              const p = (time * 1.15 + sm * 0.34 + i * 0.25) % 1;
              ctx.fillStyle = `rgba(148, 163, 184, ${(1 - p) * 0.45})`;
              ctx.beginPath(); ctx.arc(Math.sin(time * 4 + sm * 1.9) * 8, -46 - p * 30, 4 + p * 6.5, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        }
      });
    }
  }
  if (dg.iceCrystals && dg.iceCrystals.length > 0) {
    const icImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.arena_ice_crystal : null;
    const hasIcImg = !!(icImg && icImg.complete && icImg.naturalWidth > 0);
    for (let i = 0; i < dg.iceCrystals.length; i++) {
      const ic = dg.iceCrystals[i];
      const hp = ds.iceCrystalsHp ? ds.iceCrystalsHp[i] : ic.hp;
      const maxHp = ic.maxHp || 3;
      if (hp <= 0) continue;
      if (viewRect && (ic.x + 60 < viewRect.left || ic.x - 60 > viewRect.right || ic.y + 60 < viewRect.top || ic.y - 60 > viewRect.bottom)) continue;
      renderList.push({
        y: ic.y + 12,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(ic.x), Math.round(ic.y));
          const bob = Math.round(Math.sin(time * 3.8 + i * 2.1) * 3.5);
          ctx.fillStyle = 'rgba(10,7,20,0.36)'; ctx.beginPath(); ctx.ellipse(0, 18, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
          let barY = -40;
          if (hasIcImg) {
            const { w: targetW, h: targetH } = getPropDrawDims('arena_ice_crystal', icImg, 74);
            drawGlowSprite(ctx, 0, Math.round(-targetH * 0.3 + bob), 44, '#38bdf8', 0.32);
            const prevSmooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(getFastSprite(icImg), Math.round(-targetW * 0.5), Math.round(-targetH + 22 + bob), targetW, targetH);
            ctx.imageSmoothingEnabled = prevSmooth;
            barY = -targetH + 10 + bob;
          } else {
            ctx.save(); ctx.translate(0, bob);
            ArtCache.draw(ctx, 'arena_ice_crystal', 44, 58, 22, 34, g => {
              g.strokeStyle = INK; g.lineWidth = 2.6; g.lineJoin = 'round';
              g.fillStyle = '#0284c7';
              g.beginPath(); g.moveTo(0, -30); g.lineTo(18, -2); g.lineTo(0, 22); g.lineTo(-18, -2); g.closePath(); g.fill(); g.stroke();
              g.fillStyle = '#7dd3fc';
              g.beginPath(); g.moveTo(0, -30); g.lineTo(-3, -2); g.lineTo(0, 20); g.lineTo(-17, -2); g.closePath(); g.fill();
              g.fillStyle = '#e0f2fe'; g.beginPath(); g.arc(-4, -10, 3.5, 0, Math.PI * 2); g.fill();
            });
            ctx.restore();
            barY = -42 + bob;
          }
          const bw = 42;
          ctx.fillStyle = INK; ctx.fillRect(-bw * 0.5 - 1, barY - 1, bw + 2, 7);
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(-bw * 0.5, barY, bw * clamp(hp / maxHp, 0, 1), 5);
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
          const icLbl = `❄️ Pha Lê (${hp}/${maxHp})`;
          ctx.strokeText(icLbl, 0, 38); ctx.fillStyle = '#e0f2fe'; ctx.fillText(icLbl, 0, 38);
          ctx.restore();
        }
      });
    }
  }

  // 11. Ch.I Goblin Camp (Doanh Trại Goblin: Breadcrumb Trail, Commander Tent, Loot Pile, Palisade Gates & Interactive War Drum)
  if (dg.goblinCamp) {
    const gc = dg.goblinCamp;
    const snapMbc = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? (NetInterpolator.getLastSnapshot().mbc || 0) : 0;
    const mbCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? snapMbc : (game && game.getMiniBossCooldownSec ? Math.ceil(game.getMiniBossCooldownSec('goblin_warlord')) : 0);

    // 11a. Environmental Breadcrumbs (Broken Crates & Tattered Red Flag Stakes)
    if (gc.trailProps) {
      for (const tp of gc.trailProps) {
        if (viewRect && (tp.x + 56 < viewRect.left || tp.x - 56 > viewRect.right || tp.y + 56 < viewRect.top || tp.y - 56 > viewRect.bottom)) continue;
        renderList.push({
          y: tp.y + 8,
          fn: () => {
            ctx.save(); ctx.translate(tp.x, tp.y);
            ctx.fillStyle = 'rgba(10,7,20,0.34)'; ctx.beginPath(); ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
            if (tp.kind === 'red_banner_stake') {
              // Sharpened wooden stake + tattered red Goblin flag swaying slightly
              const sway = Math.sin(time * 4.2 + tp.x * 0.05) * 3.5;
              ctx.fillStyle = '#78350f';
              ctx.beginPath(); ctx.moveTo(-4, 12); ctx.lineTo(-3, -34); ctx.lineTo(0, -42); ctx.lineTo(3, -34); ctx.lineTo(4, 12); ctx.closePath();
              ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#b91c1c';
              ctx.beginPath();
              ctx.moveTo(2, -32); ctx.lineTo(24 + sway, -27); ctx.lineTo(18 + sway * 0.7, -20);
              ctx.lineTo(23 + sway, -13); ctx.lineTo(13 + sway * 0.4, -15); ctx.lineTo(2, -10);
              ctx.closePath(); ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(10 + sway * 0.3, -21, 2.5, 0, Math.PI * 2); ctx.fill();
            } else {
              // Smashed wooden supply crate with splinters
              ctx.fillStyle = '#92400e'; ctx.beginPath(); ctx.roundRect(-14, -8, 26, 18, 3); ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#b45309'; ctx.fillRect(-11, -5, 20, 5);
              ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
              ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(4, 9); ctx.moveTo(12, -8); ctx.lineTo(-5, 9); ctx.stroke();
              ctx.fillStyle = '#78350f';
              ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(22, 10); ctx.lineTo(18, 14); ctx.lineTo(7, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    }

    // 11b. Goblin Commander Tent (north edge — Warlord leaps out from here!)
    if (gc.tentPos) {
      const tx = gc.tentPos.x, ty = gc.tentPos.y;
      if (!viewRect || !(tx + 120 < viewRect.left || tx - 120 > viewRect.right || ty + 110 < viewRect.top || ty - 110 > viewRect.bottom)) {
        renderList.push({
          y: ty + 18,
          fn: () => {
            ctx.save(); ctx.translate(tx, ty);
            ctx.fillStyle = 'rgba(10,7,20,0.42)'; ctx.beginPath(); ctx.ellipse(0, 20, 68, 20, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.lineJoin = 'round';
            // Tent body (crimson patched hide)
            ctx.fillStyle = '#7f1d1d';
            ctx.beginPath(); ctx.moveTo(-64, 18); ctx.lineTo(-42, -34); ctx.lineTo(0, -54); ctx.lineTo(42, -34); ctx.lineTo(64, 18); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#991b1b';
            ctx.beginPath(); ctx.moveTo(-42, -34); ctx.lineTo(0, -54); ctx.lineTo(42, -34); ctx.lineTo(22, 16); ctx.lineTo(-22, 16); ctx.closePath();
            ctx.fill(); ctx.stroke();
            // Dark entrance arch
            ctx.fillStyle = '#140f1e';
            ctx.beginPath(); ctx.moveTo(-18, 18); ctx.lineTo(-10, -14); ctx.lineTo(0, -22); ctx.lineTo(10, -14); ctx.lineTo(18, 18); ctx.closePath();
            ctx.fill(); ctx.stroke();
            // Crossed bone spikes & orange skull crest on top
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.moveTo(-16, -64); ctx.lineTo(16, -42); ctx.moveTo(16, -64); ctx.lineTo(-16, -42); ctx.stroke();
            ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(0, -54, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
        });
      }
    }

    // 11c. Pile of Looted Chests beside War Drum
    if (gc.lootPilePos) {
      const lx = gc.lootPilePos.x, ly = gc.lootPilePos.y;
      if (!viewRect || !(lx + 70 < viewRect.left || lx - 70 > viewRect.right || ly + 70 < viewRect.top || ly - 70 > viewRect.bottom)) {
        renderList.push({
          y: ly + 12,
          fn: () => {
            ctx.save(); ctx.translate(lx, ly);
            ctx.fillStyle = 'rgba(10,7,20,0.36)'; ctx.beginPath(); ctx.ellipse(0, 14, 34, 11, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
            // Bottom crate & golden chest
            ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(-26, -4, 30, 20, 4); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(-4, -10, 32, 24, 5); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#facc15'; ctx.fillRect(-4, -2, 32, 4); ctx.strokeRect(-4, -2, 32, 4);
            ctx.fillStyle = '#fde047';
            for (const [cx, cy] of [[-18, 14], [-8, 16], [6, 16], [22, 13], [14, -12], [2, -13]]) {
              ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    }

    // 11d. Wooden Palisade Arena Gates (locked while fighting Goblin Warlord!)
    if (ds.goblinCampState === 'active' && gc.gates) {
      for (const g of gc.gates) {
        if (viewRect && (g.x + g.w + 40 < viewRect.left || g.x - 40 > viewRect.right || g.y + g.h + 40 < viewRect.top || g.y - 40 > viewRect.bottom)) continue;
        renderList.push({
          y: g.y + g.h,
          fn: () => {
            ctx.save();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
            const horizontal = g.w >= g.h;
            const count = Math.max(4, Math.floor((horizontal ? g.w : g.h) / 22));
            for (let si = 0; si < count; si++) {
              const frac = (si + 0.5) / count;
              const sx0 = horizontal ? g.x + g.w * frac : g.x + g.w * 0.5;
              const sy0 = horizontal ? g.y + g.h * 0.5 : g.y + g.h * frac;
              ctx.fillStyle = si % 2 === 0 ? '#78350f' : '#92400e';
              ctx.beginPath();
              ctx.moveTo(sx0 - 8, sy0 + 14); ctx.lineTo(sx0 - 7, sy0 - 24); ctx.lineTo(sx0, sy0 - 34);
              ctx.lineTo(sx0 + 7, sy0 - 24); ctx.lineTo(sx0 + 8, sy0 + 14); ctx.closePath();
              ctx.fill(); ctx.stroke();
            }
            // Horizontal rope/wood crossbar
            ctx.fillStyle = '#b45309';
            if (horizontal) { ctx.fillRect(g.x + 2, g.y + g.h * 0.5 - 10, g.w - 4, 8); ctx.strokeRect(g.x + 2, g.y + g.h * 0.5 - 10, g.w - 4, 8); }
            else { ctx.fillRect(g.x + g.w * 0.5 - 5, g.y + 2, 10, g.h - 4); ctx.strokeRect(g.x + g.w * 0.5 - 5, g.y + 2, 10, g.h - 4); }
            ctx.restore();
          }
        });
      }
    }

    // 11e. Interactive Goblin War Drum (`goblin_war_drum.png` + fallback + 10-min respawn countdown!)
    if (gc.drumPos && ds.goblinCampState !== 'active') {
      const dp = gc.drumPos;
      const isCooling = mbCd > 0;
      const aliveGuards = (game && game.getGoblinCampAliveGuards) ? game.getGoblinCampAliveGuards() : 0;
      const dImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.goblin_war_drum : null;
      renderList.push({
        y: dp.y + 14,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(dp.x), Math.round(dp.y));
          ctx.fillStyle = 'rgba(10,7,20,0.42)'; ctx.beginPath(); ctx.ellipse(0, 18, 36, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save();
          if (isCooling) ctx.globalAlpha = 0.52;
          if (!isCooling && aliveGuards === 0) {
            drawGlowSprite(ctx, 0, -14, 52, '#fb923c', 0.34);
          }
          if (dImg && dImg.complete && dImg.naturalWidth > 0) {
            const { w: targetW, h: targetH } = getPropDrawDims('goblin_war_drum', dImg, 82);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(getFastSprite(dImg), Math.round(-targetW * 0.5), Math.round(-targetH + 22), targetW, targetH);
          } else {
            ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
            ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(-24, -18, 48, 34, 8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(0, -18, 24, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#b91c1c'; ctx.beginPath(); ctx.arc(0, -18, 6, 0, Math.PI * 2); ctx.fill();
          }
          if (isCooling) {
            // Broken/cracked drumhead lines while cooling down
            ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(2, -12); ctx.lineTo(15, -20); ctx.moveTo(2, -12); ctx.lineTo(-4, 2); ctx.stroke();
          }
          ctx.restore();
          if (!isCooling && aliveGuards === 0) {
            ctx.save(); ctx.translate(0, -20 + Math.sin(time * 4) * 3);
            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.4; ctx.globalAlpha = 0.72;
            ctx.beginPath(); ctx.arc(0, 0, 32 + Math.sin(time * 5) * 3, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
          if (isCooling) {
            const mm = String(Math.floor(mbCd / 60)).padStart(2, '0');
            const ss = String(mbCd % 60).padStart(2, '0');
            const cdLbl = `⏳ Hồi sinh: ${mm}:${ss}`;
            ctx.strokeText(cdLbl, 0, 40); ctx.fillStyle = '#fde047'; ctx.fillText(cdLbl, 0, 40);
            const tokCnt = (typeof Account !== 'undefined' && Account.getMaterialCount) ? Account.getMaterialCount('boss_reset_token') : 0;
            if (tokCnt > 0) {
              ctx.font = '800 11px Nunito'; ctx.lineWidth = 3.2;
              const tLbl = `[T] Dùng Lệnh Bài Tái Chiến (Có x${tokCnt})`;
              ctx.strokeText(tLbl, 0, 56); ctx.fillStyle = '#fda4af'; ctx.fillText(tLbl, 0, 56);
            }
          } else if (aliveGuards > 0) {
            const gLbl = `🥁 Trống Chiến (Còn ${aliveGuards} lính gác)`;
            ctx.strokeText(gLbl, 0, 40); ctx.fillStyle = '#fed7aa'; ctx.fillText(gLbl, 0, 40);
          } else {
            const rLbl = '🥁 Trống Chiến Goblin [F] / Đánh Trống!';
            ctx.strokeText(rLbl, 0, 40); ctx.fillStyle = '#fdba74'; ctx.fillText(rLbl, 0, 40);
          }
          ctx.restore();
        }
      });
    }
  }

  // 11b. Ch.I Forest Runic Puzzle Room (PUZZLE_CH1 — 3 Runic Pillars + Rương Cổ Vật Chiến Tranh)
  if (dg.ch1Puzzle && ds.ch1Puzzle) {
    const puz = dg.ch1Puzzle, pzSt = ds.ch1Puzzle;
    const pRm = puz.room;
    if (!viewRect || !(pRm.x + pRm.w + 40 < viewRect.left || pRm.x - 40 > viewRect.right || pRm.y + pRm.h + 40 < viewRect.top || pRm.y - 40 > viewRect.bottom)) {
      const chPos = puz.chestPos;
      const prog = Array.isArray(pzSt.progress) ? pzSt.progress : [];
      const flashFail = pzSt.flashFailT > 0;
      renderList.push({
        y: (pRm.y || 0) + 12,
        fn: () => {
          ctx.save();
          if (chPos) {
            ctx.lineWidth = pzSt.solved ? 3 : 2;
            for (const pl of (puz.pillars || [])) {
              const lit = pzSt.solved || prog.includes(pl.id);
              ctx.strokeStyle = flashFail ? 'rgba(244, 63, 94, 0.55)' : (lit ? pl.color : 'rgba(148, 163, 184, 0.25)');
              ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(chPos.x, chPos.y); ctx.stroke();
            }
          }
          ctx.restore();
        }
      });

      for (const pl of (puz.pillars || [])) {
        if (viewRect && (pl.x + 80 < viewRect.left || pl.x - 80 > viewRect.right || pl.y + 90 < viewRect.top || pl.y - 90 > viewRect.bottom)) continue;
        const lit = pzSt.solved || prog.includes(pl.id);
        renderList.push({
          y: pl.y,
          fn: () => {
            ctx.save(); ctx.translate(pl.x, pl.y);
            const glowCol = lit ? pl.color : (flashFail ? '#f43f5e' : null);
            if (glowCol && typeof GlowCache !== 'undefined') {
              const gImg = GlowCache.get(glowCol);
              if (gImg) {
                const prevA = ctx.globalAlpha;
                ctx.globalAlpha = prevA * (lit ? (0.34 + Math.sin(time * 5) * 0.08) : 0.42);
                ctx.drawImage(gImg, -58, -58, 116, 116);
                ctx.globalAlpha = prevA;
              }
            }

            ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, 12, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
            ctx.fillStyle = lit ? '#334155' : (flashFail ? '#4c1d24' : '#1e293b');
            ctx.beginPath(); ctx.roundRect(-16, -44, 32, 54, 6); ctx.fill(); ctx.stroke();
            ctx.fillStyle = lit ? pl.color : '#475569';
            ctx.beginPath(); ctx.roundRect(-19, -50, 38, 12, 5); ctx.fill(); ctx.stroke();

            ctx.font = '900 18px Nunito'; ctx.textAlign = 'center';
            ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
            const sy = -24 + (lit ? Math.sin(time * 4.5) * 2.5 : 0);
            ctx.strokeText(pl.symbol, 0, sy); ctx.fillStyle = lit ? '#ffffff' : pl.color; ctx.fillText(pl.symbol, 0, sy);

            ctx.font = '800 11px Nunito'; ctx.lineWidth = 3;
            const lbl = lit ? `✓ ${pl.label}` : pl.label;
            ctx.strokeText(lbl, 0, 28); ctx.fillStyle = lit ? pl.color : '#cbd5e1'; ctx.fillText(lbl, 0, 28);
            ctx.restore();
          }
        });
      }

      if (chPos && (!viewRect || !(chPos.x + 80 < viewRect.left || chPos.x - 80 > viewRect.right || chPos.y + 80 < viewRect.top || chPos.y - 80 > viewRect.bottom))) {
        renderList.push({
          y: chPos.y,
          fn: () => {
            ctx.save(); ctx.translate(chPos.x, chPos.y);
            if (pzSt.solved && !pzSt.chestOpened && typeof GlowCache !== 'undefined') {
              const gImg = GlowCache.get('#fbbf24');
              if (gImg) {
                const prevA = ctx.globalAlpha;
                ctx.globalAlpha = prevA * (0.38 + Math.sin(time * 5) * 0.08);
                ctx.drawImage(gImg, -64, -64, 128, 128);
                ctx.globalAlpha = prevA;
              }
            }
            ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); ctx.ellipse(0, 14, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
            ctx.fillStyle = pzSt.chestOpened ? '#475569' : (pzSt.solved ? '#b45309' : '#312e81');
            ctx.beginPath(); ctx.roundRect(-22, -16, 44, 28, 6); ctx.fill(); ctx.stroke();
            ctx.fillStyle = pzSt.chestOpened ? '#64748b' : (pzSt.solved ? '#fbbf24' : '#6366f1');
            ctx.beginPath(); ctx.roundRect(-24, pzSt.chestOpened ? -26 : -22, 48, 11, 5); ctx.fill(); ctx.stroke();

            ctx.font = '900 11.5px Nunito'; ctx.textAlign = 'center';
            ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
            const cLbl = pzSt.chestOpened
              ? '✓ Rương Cổ Đã Mở'
              : (pzSt.solved ? '🎁 [F] Rương Cổ Vật Chiến Tranh!' : `🔒 Rương Cổ Vật (${prog.length}/3 Trụ)`);
            ctx.strokeText(cLbl, 0, -34);
            ctx.fillStyle = pzSt.chestOpened ? '#94a3b8' : (pzSt.solved ? '#fde047' : '#c4b5fd');
            ctx.fillText(cLbl, 0, -34);
            ctx.restore();
          }
        });
      }
    }
  }

  // 12. Ch.II Song Độc Phong Ấn Side Branches (Hang Mãng Xà Tây & Hố Bọ Cạp Độc Đông)
  const ch2Dens = [
    { den: dg.hydraDen, stateKey: 'hydraDenState', bossKey: 'swamp_hydra', spriteKey: 'hydra_nest', kind: 'hydra', snapField: 'hc', accent: '#a3e635', title: '🐍 Miếu Độc Xà [F / Đánh]', cdTitle: 'Mãng Xà 5 Đầu', h: 92 },
    { den: dg.scorpionDen, stateKey: 'scorpionDenState', bossKey: 'swamp_scorpion_boss', spriteKey: 'scorpion_nest', kind: 'scorpion', snapField: 'sc', accent: '#c084fc', title: '🦂 Hố Bọ Cạp Độc [F / Đánh]', cdTitle: 'Bọ Cạp Chúa', h: 74 }
  ];
  for (const cfg of ch2Dens) {
    const den = cfg.den;
    if (!den) continue;
    const snap = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? NetInterpolator.getLastSnapshot() : null;
    const denCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? ((snap && snap[cfg.snapField]) || 0)
      : (game && game.getMiniBossCooldownSec ? Math.ceil(game.getMiniBossCooldownSec(cfg.bossKey)) : 0);

    // 12a. Swamp Trail Breadcrumbs (bubbling mud pools & purple vines)
    if (den.trailProps) {
      for (const tp of den.trailProps) {
        if (viewRect && (tp.x + 56 < viewRect.left || tp.x - 56 > viewRect.right || tp.y + 56 < viewRect.top || tp.y - 56 > viewRect.bottom)) continue;
        renderList.push({
          y: tp.y + 4,
          fn: () => {
            ctx.save(); ctx.translate(tp.x, tp.y);
            if (tp.kind === 'mud_pool') {
              ctx.fillStyle = 'rgba(74, 222, 128, 0.24)'; ctx.strokeStyle = '#65a30d'; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.ellipse(0, 0, 24, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
              const br = 3 + Math.sin(time * 5 + tp.x) * 2;
              ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.arc(-6, -2, br, 0, Math.PI * 2); ctx.fill();
            } else {
              ctx.strokeStyle = '#9333ea'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(-18, 6); ctx.quadraticCurveTo(-4, -14, 16, 4); ctx.moveTo(-10, -8); ctx.lineTo(12, 10); ctx.stroke();
              ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          }
        });
      }
    }

    // 12b. Locked Venom Root Barriers across doorway when Mini-Boss battle active
    if (ds[cfg.stateKey] === 'active' && den.gates) {
      for (const g of den.gates) {
        const horiz = g.w >= g.h;
        renderList.push({
          y: g.y + g.h * 0.5,
          fn: () => {
            ctx.save();
            ctx.fillStyle = 'rgba(88, 28, 135, 0.35)';
            ctx.fillRect(g.x, g.y, g.w, g.h);
            ctx.strokeStyle = cfg.accent; ctx.lineWidth = 3.6;
            const steps = Math.max(3, Math.floor((horiz ? g.w : g.h) / 28));
            for (let si = 0; si < steps; si++) {
              const t = si / Math.max(1, steps - 1);
              const px = horiz ? (g.x + 12 + t * (g.w - 24)) : (g.x + g.w * 0.5);
              const py = horiz ? (g.y + g.h * 0.5) : (g.y + 12 + t * (g.h - 24));
              ctx.beginPath(); ctx.moveTo(px - 10, py + 12); ctx.lineTo(px, py - 18); ctx.lineTo(px + 10, py + 12); ctx.closePath();
              ctx.fillStyle = '#4c1d95'; ctx.fill(); ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    }

    // 12c. Interactive Nest / Shrine Prop (`hydra_nest.png` & `scorpion_nest.png`)
    if (den.nestPos && ds[cfg.stateKey] !== 'active') {
      const np = den.nestPos;
      const isCooling = denCd > 0;
      const aliveGuards = (game && game.getCh2DenAliveGuards) ? game.getCh2DenAliveGuards(cfg.kind) : 0;
      const nImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites[cfg.spriteKey] : null;
      renderList.push({
        y: np.y + 16,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(np.x), Math.round(np.y));
          ctx.fillStyle = 'rgba(10,7,20,0.46)'; ctx.beginPath(); ctx.ellipse(0, 18, 42, 14, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save();
          if (isCooling) ctx.globalAlpha = 0.52;
          if (!isCooling && aliveGuards === 0) drawGlowSprite(ctx, 0, -18, 56, cfg.accent, 0.36);
          if (nImg && nImg.complete && nImg.naturalWidth > 0) {
            const { w: targetW, h: targetH } = getPropDrawDims(cfg.spriteKey, nImg, cfg.h);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(getFastSprite(nImg), Math.round(-targetW * 0.5), Math.round(-targetH + 22), targetW, targetH);
          } else {
            ctx.fillStyle = cfg.kind === 'hydra' ? '#166534' : '#581c87';
            ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.ellipse(0, 0, 28, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
          if (isCooling) {
            const mm = String(Math.floor(denCd / 60)).padStart(2, '0');
            const ss = String(denCd % 60).padStart(2, '0');
            const cdLbl = `⏳ ${cfg.cdTitle}: ${mm}:${ss}`;
            ctx.strokeText(cdLbl, 0, 42); ctx.fillStyle = '#fde047'; ctx.fillText(cdLbl, 0, 42);
            const tokCnt = (typeof Account !== 'undefined' && Account.getMaterialCount) ? Account.getMaterialCount('boss_reset_token') : 0;
            if (tokCnt > 0) {
              ctx.font = '800 11px Nunito'; ctx.lineWidth = 3.2;
              const tLbl = `[T] Dùng Lệnh Bài Tái Chiến (Có x${tokCnt})`;
              ctx.strokeText(tLbl, 0, 58); ctx.fillStyle = '#fda4af'; ctx.fillText(tLbl, 0, 58);
            }
          } else if (aliveGuards > 0) {
            const gLbl = `⚠️ Còn ${aliveGuards} quái canh giữ`;
            ctx.strokeText(gLbl, 0, 42); ctx.fillStyle = '#fed7aa'; ctx.fillText(gLbl, 0, 42);
          } else {
            ctx.strokeText(cfg.title, 0, 42); ctx.fillStyle = cfg.accent; ctx.fillText(cfg.title, 0, 42);
          }
          ctx.restore();
        }
      });
    }
  }

  // 12d. Ch.III Nghĩa Địa Cổ Long (`bone_dragon_nest`) & Cọc Báo Tử Sát Thủ (`stalker_totem`)
  if (dg.boneGraveyard) {
    const bg = dg.boneGraveyard;
    const snap = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? NetInterpolator.getLastSnapshot() : null;
    const bdCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? ((snap && snap.bdc) || 0)
      : (game && game.getMiniBossCooldownSec ? Math.ceil(game.getMiniBossCooldownSec('bone_dragon')) : 0);
    if (ds.boneGraveyardState === 'active' && bg.gates) {
      for (const g of bg.gates) {
        const horiz = g.w >= g.h;
        renderList.push({
          y: g.y + g.h * 0.5,
          fn: () => {
            ctx.save();
            ctx.fillStyle = 'rgba(217, 119, 6, 0.34)';
            ctx.fillRect(g.x, g.y, g.w, g.h);
            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.4;
            const steps = Math.max(3, Math.floor((horiz ? g.w : g.h) / 28));
            for (let si = 0; si < steps; si++) {
              const t = si / Math.max(1, steps - 1);
              const px = horiz ? (g.x + 12 + t * (g.w - 24)) : (g.x + g.w * 0.5);
              const py = horiz ? (g.y + g.h * 0.5) : (g.y + 12 + t * (g.h - 24));
              ctx.beginPath(); ctx.moveTo(px - 9, py + 12); ctx.lineTo(px, py - 18); ctx.lineTo(px + 9, py + 12); ctx.closePath();
              ctx.fillStyle = '#fef3c7'; ctx.fill(); ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    }
    if (bg.nestPos && ds.boneGraveyardState !== 'active') {
      const np = bg.nestPos;
      const isCooling = bdCd > 0;
      const nImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.bone_dragon_nest : null;
      renderList.push({
        y: np.y + 16,
        fn: () => {
          ctx.save(); ctx.translate(Math.round(np.x), Math.round(np.y));
          ctx.fillStyle = 'rgba(10,7,20,0.46)'; ctx.beginPath(); ctx.ellipse(0, 18, 46, 15, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save();
          if (isCooling) ctx.globalAlpha = 0.52;
          if (!isCooling) drawGlowSprite(ctx, 0, -16, 60, '#2dd4bf', 0.34);
          if (nImg && nImg.complete && nImg.naturalWidth > 0) {
            const { w: targetW, h: targetH } = getPropDrawDims('bone_dragon_nest', nImg, 92);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(getFastSprite(nImg), Math.round(-targetW * 0.5), Math.round(-targetH + 22), targetW, targetH);
          } else {
            ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.ellipse(0, -4, 34, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#2dd4bf'; ctx.beginPath(); ctx.arc(-10, -8, 5, 0, Math.PI * 2); ctx.arc(10, -8, 5, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
          ctx.textAlign = 'center'; ctx.font = '900 12px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
          if (isCooling) {
            const mm = String(Math.floor(bdCd / 60)).padStart(2, '0'), ss = String(bdCd % 60).padStart(2, '0');
            const cdLbl = `⏳ Rồng Xương Sa Mạc: ${mm}:${ss}`;
            ctx.strokeText(cdLbl, 0, 42); ctx.fillStyle = '#fde047'; ctx.fillText(cdLbl, 0, 42);
            const tokCnt = (typeof Account !== 'undefined' && Account.getMaterialCount) ? Account.getMaterialCount('boss_reset_token') : 0;
            if (tokCnt > 0) {
              ctx.font = '800 11px Nunito'; ctx.lineWidth = 3.2;
              const tLbl = `[T] Dùng Lệnh Bài Tái Chiến (Có x${tokCnt})`;
              ctx.strokeText(tLbl, 0, 58); ctx.fillStyle = '#fda4af'; ctx.fillText(tLbl, 0, 58);
            }
          } else {
            const rLbl = '🐉 Hài Cốt Cổ Long [F / Đánh] — Gọi Rồng Xương!';
            ctx.strokeText(rLbl, 0, 42); ctx.fillStyle = '#fde047'; ctx.fillText(rLbl, 0, 42);
          }
          ctx.restore();
        }
      });
    }
  }

  // 13. 4 Artifact Domain Portals embedded directly inside this Chapter Maze (60 FPS, ZERO shadowBlur!)
  if (dg.mazeDomainPortals && dg.mazeDomainPortals.length > 0) {
    const hubImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.waypoint_hub : null;
    for (let dpi = 0; dpi < dg.mazeDomainPortals.length; dpi++) {
      const dp = dg.mazeDomainPortals[dpi];
      if (!dp) continue;
      if (viewRect && (dp.x + 150 < viewRect.left || dp.x - 150 > viewRect.right || dp.y + 150 < viewRect.top || dp.y - 150 > viewRect.bottom)) continue;
      const isNear = game && game.nearbyInteract && game.nearbyInteract.kind === 'maze_domain_portal' && game.nearbyInteract.portal && game.nearbyInteract.portal.domainId === dp.domainId;
      const col = dp.color || '#38bdf8';
      renderList.push({
        y: dp.y + 14,
        fn: () => {
          ctx.save();
          ctx.translate(Math.round(dp.x), Math.round(dp.y));
          // Subtle 220px Sanctuary Safe-Zone floor boundary when player approaches portal
          if (game && game.p && distSq(game.p.x, game.p.y, dp.x, dp.y) < 340 * 340) {
            ctx.save();
            ctx.strokeStyle = col;
            ctx.globalAlpha = 0.14;
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 10]);
            ctx.beginPath();
            ctx.arc(0, 0, 220, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
          // Rotating dashed magic circle under the portal (scaleY = 0.72, ZERO shadowBlur)
          ctx.save();
          ctx.scale(1, 0.72);
          if (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx) {
            SpriteMgr.drawVfx(ctx, 'zone_vortex', 0, 0, 120, 120, time * 1.1, 0.38, false);
          }
          ctx.rotate(time * 0.9);
          ctx.strokeStyle = col;
          ctx.lineWidth = isNear ? 3.0 : 2.2;
          ctx.globalAlpha = isNear ? 0.95 : 0.72;
          ctx.setLineDash([10, 7]);
          ctx.beginPath();
          ctx.arc(0, 0, 44, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // Ground shadow + Waypoint/Portal sprite
          ctx.fillStyle = 'rgba(10, 7, 20, 0.45)';
          ctx.beginPath(); ctx.ellipse(0, 14, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
          if (hubImg && hubImg.complete && hubImg.naturalWidth > 0) {
            const { w: targetW, h: targetH } = getPropDrawDims('waypoint_hub', hubImg, 82);
            drawGlowSprite(ctx, 0, -24, 52, col, isNear ? 0.42 : 0.25);
            const prevSmooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(getFastSprite(hubImg), Math.round(-targetW * 0.5), Math.round(-targetH + 18), targetW, targetH);
            ctx.imageSmoothingEnabled = prevSmooth;
          } else if (typeof drawPortal === 'function') {
            drawPortal(ctx, 0, 0, '', true, col, time);
          }

          // Clean label above portal
          ctx.textAlign = 'center';
          ctx.font = '900 12px Nunito';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          const lbl = isNear ? `🌀 ${dp.setName} [F: Vào Bí Cảnh]` : `🌀 Bí Cảnh: ${dp.setName}`;
          ctx.strokeText(lbl, 0, -76);
          ctx.fillStyle = isNear ? '#fde047' : '#e0f2fe';
          ctx.fillText(lbl, 0, -76);
          ctx.restore();
        }
      });
    }
  }
}

/** Standalone helper preserved for compatibility / non-sorted quick draws */
function drawDungeonWorld(ctx, game, time) {
  drawDungeonFloorObjects(ctx, game, null, time);
  const rl = [];
  collectDungeonRenderables(ctx, game, rl, null, time);
  rl.sort((a, b) => a.y - b.y);
  for (const r of rl) r.fn();
}

function drawDungeonForeground(ctx, game, time) {
  const dg = game.dungeon, ds = game.dungeonState;
  if (!dg || !ds) return;

  if (game.bossUlt) {
    const bu = game.bossUlt;
    const prog = clamp(bu.t / bu.chargeDur, 0, 1);
    ctx.save();
    const drewUltRing = AdditiveBatch.active
      ? AdditiveBatch.pushVfx('boss_telegraph_ring', bu.bx, bu.by, 1200, 1200, time * (1.8 + prog * 4.5), 0.72 + prog * 0.25, 0.72)
      : (typeof SpriteMgr !== 'undefined' && SpriteMgr.drawVfx &&
        SpriteMgr.drawVfx(ctx, 'boss_telegraph_ring', bu.bx, bu.by, 1200, 1200, time * (1.8 + prog * 4.5), 0.72 + prog * 0.25, true, 0.72));
    if (drewUltRing) {
      ctx.beginPath(); ctx.ellipse(bu.bx, bu.by, 560 * prog, 560 * prog * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)'; ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)'; ctx.lineWidth = 5;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
      ctx.beginPath(); ctx.arc(bu.bx, bu.by, 560, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(bu.bx, bu.by, 560 * prog, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)'; ctx.fill();
    }

    if (dg.arenaPillars) {
      for (let i = 0; i < dg.arenaPillars.length; i++) {
        if (ds.arenaPillars && !ds.arenaPillars[i]) continue;
        const pl = dg.arenaPillars[i];
        const a = Math.atan2(pl.y - bu.by, pl.x - bu.bx);
        const span = 0.28;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y);
        ctx.arc(pl.x, pl.y, 175, a - span, a + span);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
}

/** Small red screen-edge arrows pointing directly to remaining offscreen Lockdown / Seal enemies */
function drawOffscreenLockdownArrows(ctx, camXCenter, camYCenter, w, h, zm, mobList, time) {
  if (!mobList || mobList.length === 0) return;
  for (const m of mobList) {
    const sx = w / 2 + (m.x - camXCenter) * zm;
    const sy = h / 2 + (m.y - camYCenter) * zm;
    if (sx > 28 && sx < w - 28 && sy > 28 && sy < h - 28) continue;
    const a = Math.atan2(sy - h / 2, sx - w / 2);
    const ax = clamp(w / 2 + Math.cos(a) * (w / 2 - 34), 28, w - 28);
    const ay = clamp(h / 2 + Math.sin(a) * (h / 2 - 34), 28, h - 28);
    ctx.save();
    ctx.translate(ax, ay);
    const pulse = 1 + Math.sin(time * 12) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.rotate(a);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -7); ctx.lineTo(-4, 0); ctx.lineTo(-7, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

function drawDungeonMinimap(mc, game) {
  const dg = game.dungeon, ds = game.dungeonState, m = game.currentMap;
  if (!dg || !ds) return;
  const sx = 144 / m.w, sy = 144 / m.h;
  mc.fillStyle = '#07050f'; mc.fillRect(0, 0, 144, 144);

  if (dg.corridors) {
    for (const cor of dg.corridors) {
      const hasEndpoints = (cor.roomA !== undefined || cor.roomB !== undefined);
      const aDisc = ds.discoveredRooms[cor.roomA], bDisc = ds.discoveredRooms[cor.roomB];
      if (hasEndpoints && !aDisc && !bDisc) continue;
      if (cor.kind === 'secret') {
        const sw = dg.secretWalls && dg.secretWalls.find(w => w.roomId === cor.roomA || w.roomId === cor.roomB);
        if (sw && !sw.opened && !(ds.openedSecretWalls && ds.openedSecretWalls[sw.id])) continue;
      }
      mc.fillStyle = cor.kind === 'breach' ? '#475569' : '#334155';
      mc.fillRect(cor.x * sx, cor.y * sy, Math.max(2, cor.w * sx), Math.max(2, cor.h * sy));
    }
  }

  for (const rm of dg.rooms) {
    const disc = !!ds.discoveredRooms[rm.id];
    if (rm.secret && !disc) continue;
    mc.fillStyle = disc ? (m.ground || '#1e293b') : '#141122';
    mc.strokeStyle = disc ? '#64748b' : '#1e1b2e';
    mc.lineWidth = 1;
    mc.fillRect(rm.x * sx, rm.y * sy, Math.max(3, rm.w * sx), Math.max(3, rm.h * sy));
    if (disc) {
      mc.strokeRect(rm.x * sx, rm.y * sy, Math.max(3, rm.w * sx), Math.max(3, rm.h * sy));
      const meta = (typeof DungeonGen !== 'undefined' && DungeonGen.ROOM_TYPE_META[rm.type]) || null;
      if (meta && meta.icon) {
        mc.font = '9px sans-serif'; mc.textAlign = 'center'; mc.fillStyle = meta.color || '#fff';
        mc.fillText(meta.icon, rm.cx * sx, rm.cy * sy + 3);
      }
    }
  }

  if (dg.sealPillars) {
    for (const sp of dg.sealPillars) {
      if (!sp.broken && ds.discoveredRooms[sp.roomId]) {
        mc.fillStyle = '#fbbf24'; mc.beginPath(); mc.arc(sp.x * sx, sp.y * sy, 3.2, 0, Math.PI * 2); mc.fill();
      }
    }
  }
  if (dg.meadowPaths && dg.meadowPaths.length > 0) {
    mc.save();
    mc.strokeStyle = '#a3895e';
    mc.lineWidth = 4;
    mc.lineCap = 'round';
    for (const mp of dg.meadowPaths) {
      if (!mp.points || mp.points.length < 2) continue;
      mc.beginPath();
      mc.moveTo(mp.points[0].x * sx, mp.points[0].y * sy);
      for (let i = 1; i < mp.points.length; i++) mc.lineTo(mp.points[i].x * sx, mp.points[i].y * sy);
      mc.stroke();
    }
    mc.restore();
  }
  if (dg.campfires && dg.campfires.length > 0) {
    mc.fillStyle = '#fb923c';
    for (const cf of dg.campfires) mc.fillRect(cf.x * sx - 2, cf.y * sy - 2, 4, 4);
  } else if (dg.campfire) {
    mc.fillStyle = dg.campfire.lit ? '#f97316' : '#fdba74';
    mc.fillRect(dg.campfire.x * sx - 2, dg.campfire.y * sy - 2, 4, 4);
  }
  if (dg.warDrums && dg.warDrums.length > 0) {
    for (const wd of dg.warDrums) {
      if (wd.destroyed) continue;
      mc.fillStyle = '#ef4444';
      mc.fillRect(wd.x * sx - 3, wd.y * sy - 3, 6, 6);
    }
  }
  if (dg.patrolShards && dg.patrolShards.length > 0) {
    for (const sh of dg.patrolShards) {
      if (sh.collected) continue;
      mc.fillStyle = '#38bdf8';
      mc.fillRect(sh.x * sx - 3, sh.y * sy - 3, 6, 6);
    }
  }
  if (dg.floorExitPortal) {
    const fep = dg.floorExitPortal;
    mc.fillStyle = fep.unlocked ? '#38bdf8' : '#ef4444';
    mc.fillRect(fep.x * sx - 4, fep.y * sy - 4, 8, 8);
  }
  if (dg.ch1Puzzle && dg.ch1Puzzle.chestPos && ds.ch1Puzzle && !ds.ch1Puzzle.chestOpened && ds.discoveredRooms[dg.ch1Puzzle.roomId]) {
    const px = dg.ch1Puzzle.chestPos.x * sx, py = dg.ch1Puzzle.chestPos.y * sy;
    mc.fillStyle = ds.ch1Puzzle.solved ? '#fbbf24' : '#93c5fd';
    mc.beginPath(); mc.arc(px, py, 3.8, 0, Math.PI * 2); mc.fill();
  }
  // Ch.I Mini-Boss Goblin Camp Orange Skull Icon (+ countdown if cooling down)
  if (dg.goblinCamp && dg.goblinCamp.drumPos) {
    const gx = dg.goblinCamp.drumPos.x * sx, gy = dg.goblinCamp.drumPos.y * sy;
    const snapMbc = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? (NetInterpolator.getLastSnapshot().mbc || 0) : 0;
    const mbCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? snapMbc : (game && game.getMiniBossCooldownSec ? Math.ceil(game.getMiniBossCooldownSec('goblin_warlord')) : 0);
    mc.fillStyle = mbCd > 0 ? 'rgba(251, 146, 60, 0.55)' : '#f97316';
    mc.beginPath(); mc.arc(gx, gy, 5.2, 0, Math.PI * 2); mc.fill();
    mc.strokeStyle = '#14101f'; mc.lineWidth = 1.2; mc.stroke();
    mc.font = 'bold 8px sans-serif'; mc.textAlign = 'center'; mc.fillStyle = '#fff7ed';
    mc.fillText('💀', gx, gy + 3);
    if (mbCd > 0) {
      const mm = String(Math.floor(mbCd / 60)).padStart(2, '0'), ss = String(mbCd % 60).padStart(2, '0');
      mc.font = 'bold 7.5px monospace'; mc.fillStyle = '#fdba74';
      mc.fillText(`${mm}:${ss}`, gx, gy + 12);
    }
  }
  // Ch.II Song Độc Phong Ấn Mini-Boss Orange Skull Icons + Countdown + Unlock Guide Line
  const ch2Mbs = [
    { den: dg.hydraDen, key: 'swamp_hydra', snap: 'hc', posField: 'nestPos' },
    { den: dg.scorpionDen, key: 'swamp_scorpion_boss', snap: 'sc', posField: 'nestPos' },
    { den: dg.boneGraveyard, key: 'bone_dragon', snap: 'bdc', posField: 'nestPos' }
  ];
  for (const cm of ch2Mbs) {
    const pos = cm.den && cm.den[cm.posField];
    if (!pos) continue;
    const gx = pos.x * sx, gy = pos.y * sy;
    const snapV = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? (NetInterpolator.getLastSnapshot()[cm.snap] || 0) : 0;
    const dCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? snapV : (game && game.getMiniBossCooldownSec ? Math.ceil(game.getMiniBossCooldownSec(cm.key)) : 0);
    mc.fillStyle = dCd > 0 ? 'rgba(251, 146, 60, 0.52)' : '#f97316';
    mc.beginPath(); mc.arc(gx, gy, 5.2, 0, Math.PI * 2); mc.fill();
    mc.strokeStyle = '#14101f'; mc.lineWidth = 1.2; mc.stroke();
    mc.font = 'bold 8px sans-serif'; mc.textAlign = 'center'; mc.fillStyle = '#fff7ed';
    mc.fillText('💀', gx, gy + 3);
    if (dCd > 0) {
      const mm = String(Math.floor(dCd / 60)).padStart(2, '0'), ss = String(dCd % 60).padStart(2, '0');
      mc.font = 'bold 7.5px monospace'; mc.fillStyle = '#fdba74';
      mc.fillText(`${mm}:${ss}`, gx, gy + 12);
    }
  }
  if (dg.mapId === 2 && dg.bossPos && game && game.ch2GuideTimer > 0 && game.p) {
    mc.save();
    mc.strokeStyle = '#4ade80'; mc.lineWidth = 2; mc.setLineDash([4, 3]);
    mc.beginPath(); mc.moveTo(game.p.x * sx, game.p.y * sy); mc.lineTo(dg.bossPos.x * sx, dg.bossPos.y * sy); mc.stroke();
    mc.restore();
  }
  // 4 Artifact Domain Portals on Minimap (Sky-Blue Diamond #38bdf8 — distinct from Orange/Red Skulls!)
  if (dg.mazeDomainPortals) {
    for (let i = 0; i < dg.mazeDomainPortals.length; i++) {
      const dp = dg.mazeDomainPortals[i];
      if (!dp) continue;
      const dx = dp.x * sx, dy = dp.y * sy;
      mc.save();
      mc.translate(dx, dy);
      mc.fillStyle = '#38bdf8';
      mc.strokeStyle = '#14101f';
      mc.lineWidth = 1.3;
      mc.beginPath();
      mc.moveTo(0, -5.2);
      mc.lineTo(5.2, 0);
      mc.lineTo(0, 5.2);
      mc.lineTo(-5.2, 0);
      mc.closePath();
      mc.fill();
      mc.stroke();
      mc.fillStyle = '#e0f2fe';
      mc.beginPath();
      mc.arc(0, 0, 1.6, 0, Math.PI * 2);
      mc.fill();
      mc.restore();
    }
  }
  const isSubFloorMap = (dg.totalFloors > 1 && dg.floor < dg.totalFloors);
  if (dg.bossPos && !isSubFloorMap) {
    const bx = dg.bossPos.x * sx, by = dg.bossPos.y * sy;
    const snapBc = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot())
      ? (NetInterpolator.getLastSnapshot().bc || 0) : 0;
    const bCd = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient())
      ? snapBc : (game && game.getBossCooldownSec ? Math.ceil(game.getBossCooldownSec(dg.mapId)) : 0);
    mc.fillStyle = bCd > 0 ? 'rgba(239, 68, 68, 0.55)' : '#ef4444';
    mc.beginPath(); mc.arc(bx, by, 4.2, 0, Math.PI * 2); mc.fill();
    if (bCd > 0) {
      const mm = String(Math.floor(bCd / 60)).padStart(2, '0'), ss = String(bCd % 60).padStart(2, '0');
      mc.font = 'bold 7.5px monospace'; mc.textAlign = 'center'; mc.fillStyle = '#fde047';
      mc.fillText(`${mm}:${ss}`, bx, by + 11);
    }
  } else if (isSubFloorMap && dg.subBossSpawn && ds && !ds.floorSubBossDefeated) {
    const sbx = dg.subBossSpawn.x * sx, sby = dg.subBossSpawn.y * sy;
    mc.fillStyle = dg.floor === 1 ? '#f97316' : '#c084fc';
    mc.beginPath(); mc.arc(sbx, sby, 4.6, 0, Math.PI * 2); mc.fill();
    mc.strokeStyle = '#14101f'; mc.lineWidth = 1.2; mc.stroke();
    mc.font = 'bold 8px sans-serif'; mc.textAlign = 'center'; mc.fillStyle = '#fff7ed';
    mc.fillText('💀', sbx, sby + 3);
  }
  // Live Boss & Event Boss Red Dot(s) tracking actual world coordinates (Solo, Host & Co-op Client)
  const bossIter = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined')
    ? NetInterpolator.getRemoteEnemies().values()
    : ((game && game.enemies) ? game.enemies : []);
  for (const be of bossIter) {
    if (!be || !be.isBoss || be.hp <= 0) continue;
    const ex = be.x * sx, ey = be.y * sy;
    mc.fillStyle = '#ef4444';
    mc.beginPath(); mc.arc(ex, ey, 4.6, 0, Math.PI * 2); mc.fill();
    mc.strokeStyle = '#fecaca';
    mc.lineWidth = 1.2;
    mc.stroke();
  }

  if (NetMgr.isCoop()) {
    const mates = NetMgr.isHost()
      ? [...game.coopPlayers.values()]
      : [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId());
    for (const tm of mates) {
      mc.fillStyle = tm.downed ? '#f43f5e' : '#22d3ee';
      mc.beginPath(); mc.arc(tm.x * sx, tm.y * sy, 3, 0, Math.PI * 2); mc.fill();
    }
  }
  if (typeof drawMinimapStoryDot === 'function') drawMinimapStoryDot(mc, game, sx, sy);
  mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(game.p.x * sx, game.p.y * sy, 3.5, 0, Math.PI * 2); mc.fill();

  // Ch.III Desert Stalker Ambush: che kín Minimap (phủ màn cát tối + ? đỏ "MẤT TÍN HIỆU")
  if (game && game.isStalkerDarknessActive && game.isStalkerDarknessActive()) {
    mc.fillStyle = 'rgba(18, 12, 8, 0.96)';
    mc.fillRect(0, 0, 144, 144);
    mc.strokeStyle = '#ef4444'; mc.lineWidth = 2;
    mc.strokeRect(2, 2, 140, 140);
    mc.textAlign = 'center';
    mc.font = '900 34px Nunito';
    mc.fillStyle = '#ef4444';
    mc.fillText('?', 72, 74);
    mc.font = '900 10px Nunito';
    mc.fillStyle = '#fca5a5';
    mc.fillText('MẤT TÍN HIỆU', 72, 98);
  }
}

/* ==================== ULTRA-LIGHT PIXEL STORY WAYFINDING (24x24 CACHED, ZERO shadowBlur) ==================== */
const WayfindingArrowCache = {
  _orbit: null,
  _down: null,

  _make24() {
    if (typeof document === 'undefined') return null;
    return (typeof OffscreenCanvas !== 'undefined')
      ? new OffscreenCanvas(24, 24)
      : Object.assign(document.createElement('canvas'), { width: 24, height: 24 });
  },

  /** 24x24 crisp pixel-art bright yellow arrow pointing +X with dark outline (baked once) */
  getOrbitArrow() {
    if (this._orbit) return this._orbit;
    const c = this._make24();
    if (!c) return null;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    // Stepped pixel silhouette pointing right (2px pixel blocks inside 24x24)
    g.fillStyle = '#14101f';
    g.fillRect(2, 8, 10, 8);
    g.fillRect(10, 4, 4, 16);
    g.fillRect(14, 6, 4, 12);
    g.fillRect(18, 8, 4, 8);
    g.fillRect(20, 10, 2, 4);
    // Main bright yellow fill
    g.fillStyle = '#fde047';
    g.fillRect(4, 10, 8, 4);
    g.fillRect(12, 6, 2, 12);
    g.fillRect(14, 8, 4, 8);
    g.fillRect(18, 10, 2, 4);
    // Crisp top highlight & amber lower bevel
    g.fillStyle = '#fef9c3';
    g.fillRect(4, 10, 8, 2);
    g.fillRect(12, 6, 2, 4);
    g.fillRect(14, 8, 2, 2);
    g.fillStyle = '#f59e0b';
    g.fillRect(12, 14, 2, 4);
    g.fillRect(14, 14, 2, 2);
    this._orbit = c;
    return c;
  },

  /** 24x24 crisp pixel-art downward arrow pointing +Y above nearby story target (baked once) */
  getDownArrow() {
    if (this._down) return this._down;
    const c = this._make24();
    if (!c) return null;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#14101f';
    g.fillRect(8, 2, 8, 10);
    g.fillRect(4, 10, 16, 4);
    g.fillRect(6, 14, 12, 4);
    g.fillRect(8, 18, 8, 4);
    g.fillRect(10, 20, 4, 2);
    g.fillStyle = '#fde047';
    g.fillRect(10, 4, 4, 8);
    g.fillRect(6, 12, 12, 2);
    g.fillRect(8, 14, 8, 4);
    g.fillRect(10, 18, 4, 2);
    g.fillStyle = '#fef9c3';
    g.fillRect(10, 4, 2, 8);
    g.fillRect(6, 12, 4, 2);
    g.fillStyle = '#f59e0b';
    g.fillRect(14, 12, 4, 2);
    g.fillRect(12, 16, 4, 2);
    this._down = c;
    return c;
  }
};

function drawStoryWayfinding(ctx, game, time) {
  if (!game || !game.p || typeof getActiveStoryTarget !== 'function') return null;
  const target = getActiveStoryTarget(game);
  if (!target || !isFinite(target.x) || !isFinite(target.y)) return null;
  const p = game.p;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dSq = dx * dx + dy * dy;
  const CLOSE_DIST = 110;

  if (dSq > CLOSE_DIST * CLOSE_DIST) {
    // Crisp bright yellow pixel arrow orbiting player feet at radius 52px pointing straight to target
    const ang = Math.atan2(dy, dx);
    const orbitR = 52;
    const ax = Math.round(p.x + Math.cos(ang) * orbitR);
    const ay = Math.round(p.y + 14 + Math.sin(ang) * orbitR);
    const spr = WayfindingArrowCache.getOrbitArrow();
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.imageSmoothingEnabled = false;
    if (spr) {
      ctx.drawImage(spr, -12, -12, 24, 24);
    } else {
      ctx.fillStyle = '#14101f'; ctx.fillRect(-9, -6, 18, 12);
      ctx.fillStyle = '#fde047'; ctx.fillRect(-7, -4, 14, 8);
    }
    ctx.restore();
  } else {
    // Player is within 110px: hide foot arrow & gently bob downward pixel arrow above target head
    const bob = Math.round(Math.sin(time * 6.5) * 4);
    const overhead = target.type === 'npc' ? 116
      : (target.type === 'combat' ? 108 : (target.type === 'portal' || target.type === 'waystone' ? 84 : 74));
    const tx = Math.round(target.x);
    const ty = Math.round(target.y - overhead + bob);
    const spr = WayfindingArrowCache.getDownArrow();
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.80 + Math.sin(time * 7.5) * 0.20;
    if (spr) {
      ctx.drawImage(spr, tx - 12, ty - 12, 24, 24);
    } else {
      ctx.fillStyle = '#14101f'; ctx.fillRect(tx - 6, ty - 9, 12, 18);
      ctx.fillStyle = '#fde047'; ctx.fillRect(tx - 4, ty - 7, 8, 14);
    }
    ctx.restore();
  }
  return target;
}

function drawMinimapStoryDot(mc, game, sx, sy) {
  if (!mc || !game || typeof getActiveStoryTarget !== 'function') return;
  const target = getActiveStoryTarget(game);
  if (!target || !isFinite(target.x) || !isFinite(target.y)) return;
  const tx = Math.round(target.x * sx);
  const ty = Math.round(target.y * sy);
  const pulse = 0.5 + 0.5 * Math.sin((game.time || 0) * 6.5);
  // Subtle pulsing outer ring + bright yellow pixel core (ZERO shadowBlur)
  mc.strokeStyle = '#fde047';
  mc.lineWidth = 1.4;
  mc.globalAlpha = 0.45 + pulse * 0.50;
  mc.beginPath();
  mc.arc(tx, ty, 4.0 + pulse * 2.4, 0, Math.PI * 2);
  mc.stroke();
  mc.globalAlpha = 1;
  mc.fillStyle = '#14101f';
  mc.fillRect(tx - 3, ty - 3, 6, 6);
  mc.fillStyle = '#fde047';
  mc.fillRect(tx - 2, ty - 2, 4, 4);
}

/* ==================== 60 FPS COMBAT VFX & SKILL RENDERERS (54 CUSTOM SPRITES, ZERO shadowBlur) ==================== */
const GROUND_ZONE_VFX_MAP = {
  vortex:            { key: 'zone_vortex',         additive: true,  spin: -3.2, alpha: 0.92 },
  void_slow:         { key: 'zone_vortex',         additive: true,  spin: -2.4, alpha: 0.88 },
  blackhole:         { key: 'zone_blackhole',      additive: false, spin:  2.4, alpha: 0.98 },
  flower_bind:       { key: 'zone_flower_bind',    additive: true,  spin:  0.55, alpha: 0.92 },
  blizzard:          { key: 'zone_blizzard',       additive: true,  spin:  2.6, alpha: 0.92 },
  blood_bats_domain: { key: 'zone_blood_domain',   additive: true,  spin: -0.75, alpha: 0.92 },
  holy_sanctuary:    { key: 'zone_holy_sanctuary', additive: true,  spin:  0.65, alpha: 0.92 },
  holy_smite:        { key: 'zone_holy_sanctuary', additive: true,  spin:  1.1, alpha: 0.90 },
  toxic_puddle:      { key: 'mob_toxic_puddle',    additive: false, spin:  0.15, alpha: 0.92 },
  acid_puddle:       { key: 'mob_toxic_puddle',    additive: false, spin:  0.18, alpha: 0.94 },
  frost_field:       { key: 'mob_ice_ring',        additive: false, spin:  0.55, alpha: 0.90 },
  quicksand_zone:    { key: 'mob_sand_vortex',     additive: false, spin:  2.4,  alpha: 0.92 },
  sand_cyclone:      { key: 'mob_sand_vortex',     additive: true,  spin:  4.2,  alpha: 0.95 },
  bone_fire_trail:   { key: 'zone_blood_domain',   additive: true,  spin:  0.9,  alpha: 0.85 }
};

function isZoneOnScreen(z) {
  if (!_camView.active) return true;
  if (z.type === 'mega_laser' || z.type === 'hydra_beam' || z.type === 'dragon_mother_lane') {
    const len = z.len || 420;
    const ang = z.angle || 0;
    const mx = z.x + Math.cos(ang) * (len * 0.5);
    const my = z.y + Math.sin(ang) * (len * 0.5);
    return isOnScreen(mx, my, Math.max(160, len * 0.55 + (z.w || 60)));
  }
  return isOnScreen(z.x, z.y, Math.max(160, (z.r || 100) + 40));
}

function isZonePurelyAdditive(z) {
  const hasSprite = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.getVfx === 'function';
  if (z.type === 'slime_shockwave' || z.type === 'slime_vortex') return true;
  if (z.type === 'dragon_breath') return !!(hasSprite && SpriteMgr.getVfx('zone_dragon_breath'));
  if (z.type === 'mega_laser') {
    const ch = z.chargeDur || 0.35;
    return (z.t || 0) >= ch && !!(hasSprite && SpriteMgr.getVfx('beam_mega_laser'));
  }
  const gzSpec = GROUND_ZONE_VFX_MAP[z.type];
  if (gzSpec && gzSpec.additive && hasSprite && SpriteMgr.getVfx(gzSpec.key)) return true;
  return false;
}

function drawZoneVfx(ctx, z, time) {
  const col = z.color || '#a855f7';
  const r = z.r || 100;
  const hasVfx = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfx === 'function';
  ctx.save();
  ctx.translate(z.x, z.y);

  // Angled directional zones (Nova Mega Laser, Ryujin Flame Cone, Ryujin Smolder Dragon Lane) draw custom geometry without circular base!
  if (z.type === 'goblin_fire_patch') {
    const fade = clamp((z.life || 0.5) / 0.65, 0.15, 1);
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(28, 12, 8, 0.52)';
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    drawGlowSprite(ctx, 0, 0, r * 0.92, '#f97316', 0.38 * fade, true);
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.4; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.94, r * 0.68, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // Smoldering fire embers
    for (let k = 0; k < 7; k++) {
      const a = k * 0.95 + time * 1.4;
      const d = r * (0.25 + (k % 3) * 0.22);
      const lift = ((time * 2.4 + k * 0.41) % 1) * 18;
      ctx.fillStyle = k % 2 === 0 ? '#fde047' : '#f97316';
      ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.68 - lift, 3.2 - lift * 0.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return;
  }
  if (z.type === 'hydra_beam' || z.type === 'bone_breath_beam') {
    const ch = z.chargeDur || 0.55;
    const len = z.len || 420;
    const bw = z.w || 38;
    const isBoneB = z.type === 'bone_breath_beam';
    ctx.rotate(z.angle || 0);
    if ((z.t || 0) < ch) {
      const p = clamp((z.t || 0) / ch, 0, 1);
      ctx.strokeStyle = isBoneB ? 'rgba(45, 212, 191, 0.85)' : 'rgba(163, 230, 53, 0.82)'; ctx.lineWidth = 3.2; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.setLineDash([]);
      drawGlowSprite(ctx, 0, 0, 26 + p * 22, isBoneB ? '#06b6d4' : '#a855f7', 0.58);
      ctx.fillStyle = isBoneB ? '#2dd4bf' : '#a3e635'; ctx.strokeStyle = isBoneB ? '#0891b2' : '#a855f7'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 8 + p * 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const pulse = 1 + Math.sin(time * 32) * 0.12;
      const hw = bw * 0.5 * pulse;
      ctx.fillStyle = isBoneB ? 'rgba(6, 182, 212, 0.36)' : 'rgba(168, 85, 247, 0.36)';
      ctx.beginPath(); ctx.roundRect(-8, -hw * 1.45, len + 16, hw * 2.9, hw); ctx.fill();
      ctx.fillStyle = isBoneB ? 'rgba(45, 212, 191, 0.80)' : 'rgba(74, 222, 128, 0.78)';
      ctx.beginPath(); ctx.roundRect(-4, -hw * 0.85, len + 8, hw * 1.7, hw * 0.5); ctx.fill();
      ctx.fillStyle = isBoneB ? '#ccfbf1' : '#ecfccb';
      ctx.beginPath(); ctx.roundRect(0, -hw * 0.36, len, hw * 0.72, hw * 0.3); ctx.fill();
      drawGlowSprite(ctx, 0, 0, hw * 1.9, isBoneB ? '#2dd4bf' : '#a3e635', 0.62, true);
    }
    ctx.restore();
    return;
  }
  if (z.type === 'treant_spore_mine') {
    const prog = clamp((z.t || 0) / (z.maxLife || 1.8), 0, 1);
    const bob = Math.sin(time * 9 + z.x) * 3.5;
    const expR = z.expR || 105;
    ctx.strokeStyle = `rgba(163, 230, 53, ${(0.25 + prog * 0.45).toFixed(2)})`;
    ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(0, 0, 75, 75 * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(132, 204, 22, ${(0.12 + prog * 0.25).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, expR * prog, expR * prog * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    drawGlowSprite(ctx, 0, -10 + bob, 32, prog > 0.75 ? '#ef4444' : '#a3e635', 0.52, true);
    ctx.fillStyle = prog > 0.75 ? '#f43f5e' : '#84cc16'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -10 + bob, 14 + prog * 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-4, -14 + bob, 3.5, 0, Math.PI * 2); ctx.arc(5, -8 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  if (z.type === 'corrosive_puddle') {
    // Slime Matriarch 4s purple corrosive puddle (pre-baked flat pixel sprite, ZERO blur/gradient!)
    const fade = clamp((z.life || 0.6) / 0.75, 0.2, 1);
    const pImg = CorrosivePuddleCache.get();
    ctx.globalAlpha = fade;
    if (pImg) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pImg, Math.round(-r), Math.round(-r * 0.82), Math.round(r * 2), Math.round(r * 1.64));
    } else {
      ctx.fillStyle = 'rgba(126, 34, 206, 0.72)';
      ctx.strokeStyle = '#4c1d95'; ctx.lineWidth = 3;
      ctx.fillRect(Math.round(-r * 0.8), Math.round(-r * 0.6), Math.round(r * 1.6), Math.round(r * 1.2));
      ctx.strokeRect(Math.round(-r * 0.8), Math.round(-r * 0.6), Math.round(r * 1.6), Math.round(r * 1.2));
    }
    ctx.restore();
    return;
  }
  if (z.type === 'seismic_ring') {
    // Vua Slime Giậm Địa Chấn expanding flat pixel shockwave ring (zero blur, dash-dodgeable!)
    const fade = clamp(1 - (r / Math.max(1, z.maxR || 360)) * 0.65, 0.28, 1);
    ctx.globalAlpha = fade;
    ctx.strokeStyle = INK; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.96, r * 0.69, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }
  if (z.type === 'slime_puddle') {
    // Vũng Nhớt Hoàng Kim (R=115px, 6s, 40% slow) — glossy golden-amber jelly pool with rising bubbles!
    const fade = clamp((z.life || 0.6) / 0.85, 0.15, 1);
    ctx.globalAlpha = fade;
    ctx.fillStyle = 'rgba(217, 119, 6, 0.52)';
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.beginPath(); ctx.ellipse(-r * 0.16, -r * 0.10, r * 0.66, r * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    // Smooth bubbling golden jelly bubbles
    for (let b = 0; b < 6; b++) {
      const prog = (time * 1.35 + b * 0.37) % 1;
      const ba = b * 1.15 + 0.4;
      const bd = r * (0.24 + (b % 3) * 0.22);
      const bx = Math.cos(ba) * bd, by = Math.sin(ba) * bd * 0.68;
      const br = 3 + Math.sin(prog * Math.PI) * 5.5;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (z.type === 'slime_shockwave') {
    const fade = clamp(1 - (r / Math.max(1, z.maxR || 280)) * 0.65, 0.22, 1);
    if (hasVfx && SpriteMgr.drawVfx(ctx, 'boss_ult_shockwave', 0, 0, r * 2.18, r * 2.18, time * 2.5, 0.88 * fade, true, 0.72)) {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4; ctx.globalAlpha = 0.85 * fade;
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 8 * fade; ctx.globalAlpha = 0.88 * fade;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.96, r * 0.69, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    return;
  }
  if (z.type === 'slime_vortex') {
    const fade = clamp((z.life || 0.4) / 0.35, 0.2, 1);
    ctx.globalAlpha = 0.88 * fade;
    ctx.save(); ctx.scale(1, 0.72);
    // Counter-rotating golden swirl rings pulling inward
    for (let ring = 0; ring < 3; ring++) {
      const rr = r * (0.38 + ring * 0.28);
      ctx.save(); ctx.rotate((ring % 2 === 0 ? -1 : 1) * time * (3.2 + ring * 0.9));
      ctx.strokeStyle = ring === 0 ? '#fef08a' : ring === 1 ? '#facc15' : '#f59e0b';
      ctx.lineWidth = 3.2 - ring * 0.5;
      ctx.setLineDash([28, 22]);
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    // 8 inward-pulling golden energy arcs
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)'; ctx.lineWidth = 2.4;
    for (let s = 0; s < 8; s++) {
      const phase = (time * 1.9 + s * 0.125) % 1;
      const distOut = r * (1 - phase * 0.78);
      const sa = s * (Math.PI / 4) - time * 2.6 + phase * 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * distOut, Math.sin(sa) * distOut);
      ctx.lineTo(Math.cos(sa + 0.18) * (distOut - 28), Math.sin(sa + 0.18) * (distOut - 28));
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    return;
  }
  if (z.type === 'mega_laser') {
    const ch = z.chargeDur || 0.35;
    const len = z.len || 900;
    const bw = z.w || 42;
    ctx.rotate(z.angle || 0);
    if ((z.t || 0) < ch) {
      const p = clamp((z.t || 0) / ch, 0, 1);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.setLineDash([]);
      drawGlowSprite(ctx, 0, 0, 26 + p * 22, '#22d3ee', 0.55);
      ctx.fillStyle = '#22d3ee'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 8 + p * 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      const pulse = 1 + Math.sin(time * 36) * 0.12;
      const drewLaser = hasVfx && SpriteMgr.drawVfx(ctx, 'beam_mega_laser', len * 0.5, 0, len + 20, bw * 2.55 * pulse, 0, 0.96, true, 1);
      if (drewLaser) {
        drawGlowSprite(ctx, 0, 0, bw * 1.15 * pulse, '#22d3ee', 0.65);
      } else {
        const hw = bw * 0.5 * pulse;
        ctx.fillStyle = 'rgba(6, 182, 212, 0.34)';
        ctx.beginPath(); ctx.roundRect(-8, -hw * 1.45, len + 16, hw * 2.9, hw); ctx.fill();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.beginPath(); ctx.roundRect(-4, -hw * 0.9, len + 8, hw * 1.8, hw * 0.6); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.roundRect(0, -hw * 0.4, len, hw * 0.8, hw * 0.3); ctx.fill();
        ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5;
        for (let k = 0; k < 5; k++) {
          const bx = ((time * 680 + k * (len / 5)) % len);
          ctx.beginPath(); ctx.ellipse(bx, 0, 8, hw * 1.15, 0, 0, Math.PI * 2); ctx.stroke();
        }
        drawGlowSprite(ctx, 0, 0, hw * 1.8, '#22d3ee', 0.65);
      }
    }
    ctx.restore();
    return;
  }

  if (z.type === 'dragon_breath') {
    const ha = z.halfAngle || 0.57;
    const isBlue = col === '#38bdf8';
    ctx.rotate(z.angle || 0);
    const fl = 1 + Math.sin(time * 26) * 0.08;
    const coneH = Math.max(96, r * Math.sin(ha) * 2.25);
    const drewBreath = hasVfx && SpriteMgr.drawVfx(ctx, 'zone_dragon_breath', r * 0.52, 0, r * 1.14 * fl, coneH * fl, 0, 0.95, true, 1);
    if (!drewBreath) {
      ctx.fillStyle = isBlue ? 'rgba(56, 189, 248, 0.34)' : 'rgba(234, 88, 12, 0.38)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -ha, ha); ctx.closePath(); ctx.fill();
      ctx.fillStyle = isBlue ? 'rgba(186, 230, 253, 0.45)' : 'rgba(251, 146, 60, 0.52)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.78, -ha * 0.82, ha * 0.82); ctx.closePath(); ctx.fill();
      ctx.fillStyle = isBlue ? '#e0f2fe' : '#fde047';
      for (let f = 0; f < 5; f++) {
        const fa = lerp(-ha * 0.75, ha * 0.75, f / 4) + Math.sin(time * 24 + f * 2) * 0.06;
        const flen = r * (0.52 + ((Math.sin(time * 28 + f * 3.1) + 1) * 0.22));
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(Math.cos(fa) * flen, Math.sin(fa) * flen); ctx.lineTo(Math.cos(fa + 0.14) * flen * 0.55, Math.sin(fa + 0.14) * flen * 0.55); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = isBlue ? '#7dd3fc' : '#f97316'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -ha, ha); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (z.type === 'dragon_mother_lane') {
    const ch = z.chargeDur || 0.45;
    const tot = z.totalDur || 1.10;
    const len = z.len || 900;
    const w = z.w || 220;
    const hw = w * 0.5;
    const coreW = w * 0.24;
    ctx.rotate(z.angle || 0);

    // 1. Lane Telegraph Runway + Sweetspot Center Corridor
    ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
    ctx.fillRect(0, -hw, len, w);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.20)';
    ctx.fillRect(0, -coreW, len, coreW * 2);
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 3.5;
    ctx.strokeRect(0, -hw, len, w);
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4; ctx.setLineDash([16, 10]);
    ctx.strokeRect(0, -coreW, len, coreW * 2);
    ctx.setLineDash([]);

    if ((z.t || 0) < ch) {
      const p = clamp((z.t || 0) / ch, 0, 1);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.globalAlpha = 0.55 + p * 0.4;
      for (let c = 0; c < 5; c++) {
        const cx = ((time * 420 + c * 180) % (len - 60)) + 30;
        ctx.beginPath(); ctx.moveTo(cx - 24, -44); ctx.lineTo(cx + 16, 0); ctx.lineTo(cx - 24, 44); ctx.stroke();
      }
    } else {
      // 2. Giant Fire Dragon Mother Sweeping + Raging Sea of Fire (cached offscreen trail gradient!)
      const prog = clamp(((z.t || 0) - ch) / Math.max(0.1, tot - ch), 0, 1);
      const headX = prog * len;
      const trailImg = GradientSpriteCache.getDragonTrail();
      const tailStart = Math.max(0, headX - 380);
      if (trailImg) {
        if (tailStart > 0) {
          ctx.fillStyle = 'rgba(234, 88, 12, 0.05)';
          ctx.fillRect(0, -hw * 0.94, tailStart, w * 0.94);
        }
        ctx.drawImage(trailImg, tailStart, -hw * 0.94, Math.max(1, headX - tailStart), w * 0.94);
      } else {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.52)';
        ctx.fillRect(0, -hw * 0.94, headX, w * 0.94);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.fillRect(Math.max(0, headX - 240), -coreW * 0.72, Math.min(headX, 240), coreW * 1.44);

      const wingSc = 1 + Math.sin(time * 18) * 0.06;
      const ang = z.angle || 0;
      const dWx = z.x + Math.cos(ang) * (headX - 36);
      const dWy = z.y + Math.sin(ang) * (headX - 36);
      const drewDragon = AdditiveBatch.active
        ? AdditiveBatch.pushVfx('zone_dragon_mother', dWx, dWy, w * 1.72 * wingSc, w * 1.32 * wingSc, ang, 0.98, 1)
        : (hasVfx && SpriteMgr.drawVfx(ctx, 'zone_dragon_mother', headX - 36, 0, w * 1.72 * wingSc, w * 1.32 * wingSc, 0, 0.98, true, 1));
      if (!drewDragon) {
        ctx.save(); ctx.translate(headX, 0);
        const wing = Math.sin(time * 18) * 14;
        drawGlowSprite(ctx, 0, 0, hw * 1.15, '#fb923c', 0.65);
        ctx.fillStyle = '#7c2d12'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(64, 0); ctx.lineTo(28, -22); ctx.lineTo(8, -26);
        ctx.lineTo(-22, -hw * 0.92 + wing); ctx.lineTo(-76, -hw * 0.62 + wing * 0.6); ctx.lineTo(-36, -18);
        ctx.lineTo(-115, -14); ctx.lineTo(-148, 0); ctx.lineTo(-115, 14);
        ctx.lineTo(-36, 18); ctx.lineTo(-76, hw * 0.62 - wing * 0.6); ctx.lineTo(-22, hw * 0.92 - wing);
        ctx.lineTo(8, 26); ctx.lineTo(28, 22); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.moveTo(54, 0); ctx.lineTo(-95, -6); ctx.lineTo(-125, 0); ctx.lineTo(-95, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(38, -8, 4.5, 0, Math.PI * 2); ctx.arc(38, 8, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
    return;
  }

  if (z.type === 'quake_wave') {
    const p = clamp((z.t || 0) / Math.max(0.1, (z.delay || 0) + 0.35), 0, 1);
    const curR = z.detonated ? r : r * (0.28 + p * 0.72);
    const qAlpha = z.detonated ? clamp((z.life || 0.2) * 2.4, 0.18, 0.95) : 0.45;
    const drewQuake = hasVfx && SpriteMgr.drawVfx(ctx, 'zone_quake_crack', 0, 0, curR * 2.25, curR * 2.25, (z.waveIdx || 0) * 0.65, qAlpha, false, 0.72);
    if (!drewQuake) {
      ctx.strokeStyle = '#ea580c'; ctx.lineWidth = z.detonated ? 7 : 3;
      ctx.globalAlpha = qAlpha;
      ctx.beginPath(); ctx.arc(0, 0, curR, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.2;
      for (let c = 0; c < 8; c++) {
        const ca = (Math.PI * 2 / 8) * c + (z.waveIdx || 0) * 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * curR * 0.35, Math.sin(ca) * curR * 0.35);
        ctx.lineTo(Math.cos(ca + 0.08) * curR * 0.68, Math.sin(ca + 0.08) * curR * 0.68);
        ctx.lineTo(Math.cos(ca - 0.04) * curR * 0.96, Math.sin(ca - 0.04) * curR * 0.96);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // Ground 2.5D Top-Down Perspective Magic Circles & Hazard Fields (scaleY = 0.72)
  const gzSpec = GROUND_ZONE_VFX_MAP[z.type];
  if (gzSpec && hasVfx) {
    const fade = (z.life !== undefined && z.life < 0.3) ? clamp(z.life / 0.3, 0, 1) : 1;
    const d = r * 2.24;
    const drewGround = SpriteMgr.drawVfx(ctx, gzSpec.key, 0, 0, d, d, time * gzSpec.spin, gzSpec.alpha * fade, gzSpec.additive, 0.72);
    if (drewGround) {
      ctx.restore();
      return;
    }
  }

  // Sky-fall Meteors & Kael Holy Sword (custom target ring + descending sprite)
  if (z.type === 'meteor') {
    const prog = clamp((z.t || 0) / (z.delay || 1), 0, 1);
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = col + '20'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, r * prog, r * prog * 0.72, 0, 0, Math.PI * 2);
    ctx.fillStyle = col + '44'; ctx.fill();
    const fallY = -280 * (1 - prog);
    const fallX = (1 - prog) * 45;
    if (z.isHolySword || z.color === '#fde047') {
      const swW = Math.max(82, r * 1.05);
      const swH = swW * (256 / 165);
      const drewSw = hasVfx && SpriteMgr.drawVfx(ctx, 'zone_holy_sword', 0, fallY - swH * 0.25, swW, swH, 0, 0.98, false, 1);
      if (!drewSw) {
        ctx.save(); ctx.translate(0, fallY);
        ctx.fillStyle = '#fef08a'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-11, -78); ctx.lineTo(11, -78); ctx.lineTo(9, 10); ctx.lineTo(0, 32); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(-24, -84, 48, 8); ctx.strokeRect(-24, -84, 48, 8);
        ctx.restore();
      }
    } else {
      const mDim = Math.max(92, r * 1.28);
      const drewMet = hasVfx && SpriteMgr.drawVfx(ctx, 'zone_meteor', fallX, fallY, mDim, mDim, 0, 0.98, false, 1);
      if (!drewMet) {
        ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.moveTo(fallX + 26, fallY - 56); ctx.lineTo(fallX, fallY); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(fallX, fallY, Math.max(12, r * 0.2), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(fallX - 3, fallY - 3, Math.max(5, r * 0.08), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  // Ground field base for remaining circular zones / unloaded sprite fallbacks
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = col + '26'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.stroke();

  if (z.type === 'flower_bind') {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.rotate(time * 0.55);
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 3.5; ctx.setLineDash([14, 8]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const flowerCols = ['#f472b6', '#fde047', '#fb7185', '#c084fc', '#f472b6', '#fef08a', '#38bdf8'];
    for (let f = 0; f < 7; f++) {
      const fa = (Math.PI * 2 / 7) * f;
      const fr = f === 0 ? 0 : r * (f % 2 === 0 ? 0.66 : 0.42);
      const fx = Math.cos(fa) * fr, fy = Math.sin(fa) * fr;
      ctx.fillStyle = flowerCols[f];
      for (let pt = 0; pt < 5; pt++) {
        const pa = (Math.PI * 2 / 5) * pt + time * 0.8;
        ctx.beginPath(); ctx.arc(fx + Math.cos(pa) * 7, fy + Math.sin(pa) * 7, 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fde047'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  } else if (z.type === 'blood_bats_domain') {
    ctx.fillStyle = 'rgba(136, 19, 55, 0.28)';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.rotate(-time * 1.2);
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.6; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else if (z.type === 'toxic_puddle') {
    ctx.fillStyle = 'rgba(132, 204, 22, 0.34)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2); ctx.fill();
  } else if (z.type === 'frost_field') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  } else if (z.type === 'orbital') {
    ctx.save(); ctx.rotate(time * 2.4);
    ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    const bw = r * (0.42 + Math.sin(time * 24) * 0.06);
    ctx.fillStyle = z.color === '#f97316' ? 'rgba(249,115,22,0.34)' : 'rgba(34,211,238,0.34)';
    ctx.fillRect(-bw, -720, bw * 2, 720);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillRect(-bw * 0.35, -720, bw * 0.7, 720);
  } else if (z.type === 'blackhole') {
    ctx.save(); ctx.rotate(time * 3.8);
    for (let arm = 0; arm < 3; arm++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.strokeStyle = arm % 2 === 0 ? '#e879f9' : '#a855f7';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(r * 0.22, 0, r * 0.56, 0.2, Math.PI * 1.15); ctx.stroke();
    }
    ctx.restore();
    const coreR = 32 + Math.sin(time * 12) * 5;
    ctx.fillStyle = '#090514'; ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, coreR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (z.type === 'blizzard') {
    ctx.save(); ctx.rotate(time * 1.4);
    ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke();
    }
    ctx.restore();
  } else if (z.type === 'deathfield' || z.type === 'holy_sanctuary' || z.type === 'holy_smite') {
    ctx.save(); ctx.rotate(time * 1.8);
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5;
      ctx.fillStyle = z.type === 'deathfield' ? '#bef264' : '#fef08a';
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 5.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (z.type === 'vortex' || z.type === 'void_slow') {
    ctx.save(); ctx.rotate(-time * 3.5);
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    for (let s = 0; s < 2; s++) {
      ctx.rotate(Math.PI);
      ctx.beginPath(); ctx.arc(r * 0.18, 0, r * 0.5, 0, Math.PI * 1.35); ctx.stroke();
    }
    ctx.restore();
  } else if (z.type === 'rain') {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const seed = (time * 4.5 + i * 0.37) % 1;
      const ax = Math.cos(i * 2.1) * r * 0.65;
      const ay = Math.sin(i * 2.1) * r * 0.45;
      const dropY = -120 * (1 - seed);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(ax, ay + dropY - 20); ctx.lineTo(ax, ay + dropY); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTelegraphVfx(ctx, tg, time) {
  const prog = clamp((tg.t || 0) / (tg.dur || 1), 0, 1);
  const hasVfx = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfx === 'function';

  // 1) Cone Warning (Goblin Warlord 130° Mace Slam, Hydra 110°, Scorpion 120°, Treant 200°)
  if (tg.shape === 'cone') {
    const ang = tg.angle || 0;
    const halfArc = (tg.arc || 2.27) * 0.5;
    const r = tg.r || 165;
    const isVenom = tg.vfxOnHit === 'scorpion_pincer' || (tg.poisonStacks > 0 && (tg.arc || 0) < 2.2);
    const isTreantCone = tg.vfxOnHit === 'treant_sweep';
    const baseFill = isTreantCone ? 'rgba(34, 197, 94, 0.22)' : isVenom ? 'rgba(168, 85, 247, 0.22)' : 'rgba(239, 68, 68, 0.22)';
    const edgeSt = isTreantCone ? '#22c55e' : isVenom ? '#a855f7' : '#ef4444';
    const progFill = isTreantCone ? 'rgba(74, 222, 128, 0.44)' : isVenom ? 'rgba(192, 132, 252, 0.44)' : 'rgba(248, 113, 113, 0.44)';
    ctx.save(); ctx.translate(tg.x, tg.y);
    ctx.fillStyle = baseFill;
    ctx.strokeStyle = edgeSt; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, ang - halfArc, ang + halfArc); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Expanding inner fill showing exact impact timing
    ctx.fillStyle = progFill;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * prog, ang - halfArc, ang + halfArc); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, r - 4, ang - halfArc, ang + halfArc); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // 2) Flashing Straight Charge / Tail-Whip Lane (Goblin Warlord Rush & Scorpion Tail Whip)
  if (tg.shape === 'line') {
    const ang = tg.angle || 0;
    const len = tg.len || 420;
    const w = tg.width || 64;
    const isGold = !!tg.goldTint;
    const isTail = tg.vfxOnHit === 'scorpion_tail' || (!isGold && len <= 260);
    const flash = 0.65 + Math.sin(time * 32) * 0.35;
    ctx.save(); ctx.translate(tg.x, tg.y); ctx.rotate(ang);
    ctx.fillStyle = isGold ? `rgba(245, 158, 11, ${(0.28 * flash).toFixed(2)})` : isTail ? `rgba(168, 85, 247, ${(0.24 * flash).toFixed(2)})` : `rgba(239, 68, 68, ${(0.20 * flash).toFixed(2)})`;
    ctx.strokeStyle = isGold ? '#fbbf24' : isTail ? '#c084fc' : '#ef4444'; ctx.lineWidth = isGold ? 2.4 : 2.8;
    ctx.fillRect(0, -w * 0.5, len, w);
    ctx.strokeRect(0, -w * 0.5, len, w);
    ctx.fillStyle = isGold ? 'rgba(253, 224, 71, 0.52)' : isTail ? 'rgba(192, 132, 252, 0.42)' : 'rgba(251, 146, 60, 0.36)';
    ctx.fillRect(0, -w * 0.5, len * prog, w);
    if (isGold) {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
    }
    ctx.strokeStyle = isGold ? '#fef08a' : isTail ? '#a3e635' : '#fef08a'; ctx.lineWidth = 2.6;
    const shift = (time * 240) % 52;
    for (let cx = shift; cx < len - 16; cx += 52) {
      ctx.beginPath(); ctx.moveTo(cx - 10, -w * 0.28); ctx.lineTo(cx + 8, 0); ctx.lineTo(cx - 10, w * 0.28); ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 3) Parabolic Golden Bomb (Goblin Warlord Golden Bomb Barrage: shrinking boss_telegraph_ring + flying bomb + sparks)
  if (tg.shape === 'bomb') {
    const r = tg.r || 85;
    const shrinkR = r * (1.15 - prog * 0.35);
    if (AdditiveBatch.active) {
      AdditiveBatch.pushVfx('boss_telegraph_ring', tg.x, tg.y, shrinkR * 2.15, shrinkR * 2.15, time * 5.2, 0.72 + prog * 0.25, 0.72);
    } else if (hasVfx) {
      SpriteMgr.drawVfx(ctx, 'boss_telegraph_ring', tg.x, tg.y, shrinkR * 2.15, shrinkR * 2.15, time * 5.2, 0.72 + prog * 0.25, true, 0.72);
    }
    ctx.save(); ctx.translate(tg.x, tg.y);
    ctx.fillStyle = `rgba(249, 115, 22, ${(0.18 + prog * 0.28).toFixed(2)})`;
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * prog, r * prog * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Parabolic spinning golden bomb mid-flight!
    const fx = tg.fromX ?? tg.x, fy = tg.fromY ?? (tg.y - 120);
    const bx = fx + (tg.x - fx) * prog;
    const by = fy + (tg.y - fy) * prog - Math.sin(prog * Math.PI) * 115;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(time * 14);
    ctx.fillStyle = '#ca8a04'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-3, -3, 3.5, 0, Math.PI * 2); ctx.fill();
    // Fuse & sparkling flame tip
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(6, -18, 12, -16); ctx.stroke();
    ctx.fillStyle = Math.floor(time * 24) % 2 === 0 ? '#fde047' : '#ef4444';
    ctx.beginPath(); ctx.arc(12, -16, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }

  if (tg.seismicWarn) {
    // Flat crisp pixel warning ring for Vua Slime Giậm Địa Chấn (0.8s warn before shockwave, zero blur!)
    const r = tg.r || 120;
    ctx.save(); ctx.translate(Math.round(tg.x), Math.round(tg.y));
    ctx.fillStyle = `rgba(245, 158, 11, ${(0.14 + prog * 0.22).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.ellipse(0, 0, r * prog, r * prog * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  const fillProg = tg.goldTint ? 'rgba(250, 204, 21, 0.36)' : tg.rootSand ? 'rgba(250,204,21,0.34)' : tg.iceRing ? 'rgba(125,211,252,0.34)' : tg.friendlyFire ? 'rgba(232,121,249,0.34)' : 'rgba(239,68,68,0.30)';
  if (hasVfx) {
    const tKey = tg.rootSand ? 'mob_sand_vortex' : tg.iceRing ? 'mob_ice_ring' : 'boss_telegraph_ring';
    const tAdd = !(tg.rootSand || tg.iceRing);
    const tSpin = tg.rootSand ? time * 5.2 : tg.iceRing ? time * 2.2 : time * (2.2 + prog * 4.8);
    const tDim = tg.r * (tAdd ? 2.34 : 2.24);
    const drewTg = (tAdd && AdditiveBatch.active)
      ? AdditiveBatch.pushVfx(tKey, tg.x, tg.y, tDim, tDim, tSpin, 0.72 + prog * 0.26, 0.72)
      : SpriteMgr.drawVfx(ctx, tKey, tg.x, tg.y, tDim, tDim, tSpin, 0.72 + prog * 0.26, tAdd, 0.72);
    if (drewTg) {
      ctx.fillStyle = fillProg;
      ctx.beginPath(); ctx.ellipse(tg.x, tg.y, tg.r * prog, tg.r * prog * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      if (tg.goldTint) {
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(tg.x, tg.y, tg.r, tg.r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
      }
      return;
    }
  }
  const edgeCol = tg.rootSand ? '#eab308' : tg.iceRing ? '#38bdf8' : tg.friendlyFire ? '#e879f9' : '#ef4444';
  const fillBg = tg.rootSand ? 'rgba(234,179,8,0.22)' : tg.iceRing ? 'rgba(56,189,248,0.22)' : tg.friendlyFire ? 'rgba(232,121,249,0.2)' : 'rgba(239,68,68,0.16)';
  ctx.save(); ctx.translate(tg.x, tg.y);
  ctx.fillStyle = fillBg;
  ctx.beginPath(); ctx.arc(0, 0, tg.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.save(); ctx.rotate(time * (tg.rootSand ? 4.8 : 2.6));
  ctx.strokeStyle = tg.rootSand ? '#fef08a' : tg.iceRing ? '#e0f2fe' : '#fecaca';
  ctx.lineWidth = 1.8; ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.arc(0, 0, Math.max(8, tg.r - 6), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (tg.rootSand) {
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4;
    for (let s = 0; s < 3; s++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath(); ctx.arc(tg.r * 0.2, 0, tg.r * 0.45, 0, Math.PI * 1.1); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = fillProg;
  ctx.beginPath(); ctx.arc(0, 0, tg.r * prog, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBeamVfx(ctx, bm) {
  const alpha = clamp((bm.life || 0.1) / (bm.maxLife || 0.2), 0, 1);
  const dx = bm.x2 - bm.x1, dy = bm.y2 - bm.y1;
  const len = Math.hypot(dx, dy);
  if (len > 4 && typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfx === 'function') {
    const ang = Math.atan2(dy, dx);
    const mx = (bm.x1 + bm.x2) * 0.5, my = (bm.y1 + bm.y2) * 0.5;
    if (bm.jagged) {
      const flipY = ((Math.floor(Date.now() / 45) + ((bm.x1 | 0) & 7)) % 2 === 0) ? 1 : -1;
      const lh = clamp(len * 0.26, 36, 78);
      if (SpriteMgr.drawVfx(ctx, 'fx_lightning_arc', mx, my, Math.max(28, len), lh, ang, alpha, true, flipY)) return;
    } else {
      const bh = clamp(42 * (0.65 + alpha * 0.45), 24, 58);
      if (SpriteMgr.drawVfx(ctx, 'beam_mega_laser', mx, my, Math.max(28, len), bh, ang, alpha, true, 1)) return;
    }
  }
  const col = bm.color || '#38bdf8';
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = col; ctx.lineWidth = 10 * alpha + 2;
  ctx.beginPath();
  if (bm.jagged) {
    const segs = 5;
    ctx.moveTo(bm.x1, bm.y1);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const j = (i % 2 === 0 ? 1 : -1) * 11 * alpha;
      ctx.lineTo(lerp(bm.x1, bm.x2, f) + j, lerp(bm.y1, bm.y2, f) - j * 0.6);
    }
    ctx.lineTo(bm.x2, bm.y2);
  } else {
    ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2);
  }
  ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, 4 * alpha);
  ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
  ctx.restore();
}

function drawSlashVfx(ctx, sa) {
  const alpha = clamp((sa.life || 0.1) / (sa.maxLife || 0.2), 0, 1);
  const t = 1 - alpha;
  const hasVfx = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfx === 'function';

  // Full-arena Boss Ult Shockwave detonation!
  if (sa.vfxKey === 'boss_ult_shockwave' && hasVfx) {
    const curR = sa.r * (0.22 + t * 0.96);
    const dim = curR * 2.15;
    if (SpriteMgr.drawVfx(ctx, 'boss_ult_shockwave', sa.x, sa.y, dim, dim, t * 0.5, alpha, true, 0.72)) return;
  }

  // Directional Melee Slash Sprites (Kael Holy, Vesper Shadow-X, Ragnar/Ryujin Fire Axe)
  if (!sa.full && hasVfx) {
    const sKey = sa.vfxKey || (sa.xSlash ? 'slash_shadow_x'
      : (sa.color === '#f97316' || sa.color === '#fb923c' || sa.color === '#ea580c') ? 'slash_fire_axe'
      : 'slash_holy');
    const sc = 0.74 + t * 0.46;
    const dim = (sa.r || 100) * 1.82 * sc;
    const ox = sa.x + Math.cos(sa.angle || 0) * (sa.r || 100) * 0.26;
    const oy = sa.y + Math.sin(sa.angle || 0) * (sa.r || 100) * 0.26;
    if (SpriteMgr.drawVfx(ctx, sKey, ox, oy, dim, dim, sa.angle || 0, alpha, true, 1)) return;
  }

  const col = sa.color || '#fde047';
  const sp = sa.span || 1.15;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  if (sa.full) {
    const r = sa.r * (1.06 - alpha * 0.14);
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(sa.x, sa.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(sa.x, sa.y, r * 0.92, 0, Math.PI * 2); ctx.stroke();
  } else {
    const r = sa.r * 0.78;
    ctx.strokeStyle = col; ctx.lineWidth = 15 * alpha + 3;
    ctx.beginPath(); ctx.arc(sa.x, sa.y, r, sa.angle - sp, sa.angle + sp); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * alpha + 1;
    ctx.beginPath(); ctx.arc(sa.x, sa.y, r + 3, sa.angle - sp * 0.85, sa.angle + sp * 0.85); ctx.stroke();
    if (sa.xSlash) {
      ctx.strokeStyle = col; ctx.lineWidth = 8 * alpha + 2;
      ctx.beginPath(); ctx.arc(sa.x, sa.y, r * 0.92, sa.angle - sp * 0.7, sa.angle + sp * 0.7); ctx.stroke();
    }
  }
  ctx.restore();
}

const HERO_PROJ_VFX_MAP = {
  holy_wave:    { key: 'wave_holy',        additive: true,  scale: 4.4, spin: 0 },
  dragon_wave:  { key: 'wave_dragon',      additive: true,  scale: 4.5, spin: 0 },
  inferno_wave: { key: 'wave_dragon',      additive: true,  scale: 4.8, spin: 0 },
  wave:         { key: 'wave_dragon',      additive: true,  scale: 4.4, spin: 0 },
  shuriken:     { key: 'proj_shuriken',    additive: true,  scale: 4.6, spin: 18 },
  arrow:        { key: 'proj_arrow',       additive: true,  scale: 4.8, spin: 0 },
  frost_lance:  { key: 'proj_frost_lance', additive: true,  scale: 5.2, spin: 0 },
  bullet:       { key: 'proj_bullet_gold', additive: true,  scale: 4.8, spin: 0 },
  vance4th:     { key: 'proj_bullet_gold', additive: true,  scale: 4.8 * 1.45, spin: 0, boosted: true },
  star_orb:     { key: 'proj_star_orb',    additive: true,  scale: 4.4, spin: 0 },
  skull:        { key: 'proj_skull',       additive: false, scale: 4.4, spin: 0 },
  bat:          { key: 'proj_bat',         additive: false, scale: 4.6, spin: 0 },
  rocket:       { key: 'proj_rocket',      additive: false, scale: 4.8, spin: 0 },
  galaxy_orb:   { key: 'proj_galaxy_orb',  additive: true,  scale: 4.6, spin: 5.5 },
  void_crystal: { key: 'proj_void_crystal',additive: true,  scale: 4.6, spin: 0 }
};

function drawProjectileVfx(ctx, pr, time) {
  const col = pr.color || pr.c || '#fff';
  const r = pr.r || 8;
  const vfx = pr.vfx || (r >= 18 ? 'wave' : null);
  const ang = (pr.vx || pr.vy) ? Math.atan2(pr.vy, pr.vx) : (time * 4);

  const spec = vfx ? HERO_PROJ_VFX_MAP[vfx] : null;
  if (spec && typeof SpriteMgr !== 'undefined' && SpriteMgr.getVfx) {
    const img = SpriteMgr.getVfx(spec.key);
    if (img) {
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const maxDim = Math.max(26, r * spec.scale);
      const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
      const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
      const drawAng = spec.spin ? (time * spec.spin) : ang;
      SpriteMgr.drawVfx(ctx, spec.key, pr.x, pr.y, drawW, drawH, drawAng, 1, spec.additive, 1);
      if (spec.boosted) {
        // Vance 4th Shot blazing golden double-glow pass (ZERO shadowBlur!)
        SpriteMgr.drawVfx(ctx, spec.key, pr.x, pr.y, drawW * 1.18, drawH * 1.24, drawAng, 0.55, true, 1);
      }
      return;
    }
  }

  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round';

  if (vfx === 'shuriken') {
    ctx.rotate(time * 22);
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      ctx.lineTo(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5));
      ctx.lineTo(Math.cos(a + 0.78) * (r * 0.45), Math.sin(a + 0.78) * (r * 0.45));
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (vfx === 'arrow' || vfx === 'frost_lance') {
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r + 8, 0); ctx.lineTo(-r * 0.3, -r * 0.65); ctx.lineTo(-r - 7, 0); ctx.lineTo(-r * 0.3, r * 0.65);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(r + 5, 0); ctx.lineTo(-r * 0.3, -2); ctx.lineTo(-r * 0.3, 2); ctx.closePath(); ctx.fill();
  } else if (vfx === 'bullet' || vfx === 'vance4th') {
    ctx.rotate(ang);
    const len = vfx === 'vance4th' ? r * 2.3 : r * 1.6;
    ctx.fillStyle = vfx === 'vance4th' ? '#fef08a' : col;
    ctx.beginPath(); ctx.roundRect(-len, -r * 0.55, len * 2, r * 1.1, r * 0.5); ctx.fill(); ctx.stroke();
    if (vfx === 'vance4th') { ctx.fillStyle = '#f97316'; ctx.fillRect(-len - 8, -2, 10, 4); }
  } else if (vfx === 'wave' || vfx === 'inferno_wave' || vfx === 'dragon_wave' || vfx === 'holy_wave') {
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, -1.25, 1.25);
    ctx.quadraticCurveTo(r * 0.25, 0, Math.cos(-1.25) * r * 1.12, Math.sin(-1.25) * r * 1.12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.85, -0.9, 0.9); ctx.stroke();
  } else if (vfx === 'bat') {
    ctx.rotate(ang);
    const flap = Math.sin(time * 28) * 5;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.quadraticCurveTo(-2, -r - flap, -r, -4); ctx.lineTo(-4, 0);
    ctx.lineTo(-r, 4); ctx.quadraticCurveTo(-2, r + flap, 6, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (vfx === 'skull') {
    ctx.fillStyle = '#d9f99d';
    ctx.beginPath(); ctx.arc(0, -1, r * 0.95, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(-r * 0.32, -2, 2.2, 0, Math.PI * 2); ctx.arc(r * 0.32, -2, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (vfx === 'void_crystal') {
    ctx.rotate(time * 10);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(0, -r - 3); ctx.lineTo(r * 0.78, 0); ctx.lineTo(0, r + 3); ctx.lineTo(-r * 0.78, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fdf4ff'; ctx.beginPath(); ctx.arc(-2, -2, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (vfx === 'rocket') {
    ctx.rotate(ang);
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-r, -r * 0.55, r * 2.1, r * 1.1, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(r * 0.8, 0, r * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-r - 4, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.28, Math.max(2, r * 0.32), 0, Math.PI * 2); ctx.fill();
    if (vfx === 'star_orb' || vfx === 'galaxy_orb') {
      ctx.globalAlpha = 0.9;
      const sx = Math.cos(time * 12) * (r + 4), sy = Math.sin(time * 12) * (r + 4);
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

const ENEMY_PROJ_VFX_META = {
  mob_goblin_arrow:  { additive: false, scale: 5.8 },
  mob_vampire_bolt:  { additive: true,  scale: 4.8 },
  mob_fireball:      { additive: true,  scale: 4.8 },
  mob_ice_shard:     { additive: false, scale: 5.4 },
  boss_proj_slime:   { additive: true,  scale: 4.8 },
  boss_proj_treant:  { additive: false, scale: 4.8 },
  boss_proj_bone:    { additive: false, scale: 4.8 },
  boss_proj_vampire: { additive: true,  scale: 5.0 },
  boss_proj_magma:   { additive: false, scale: 4.8 },
  boss_proj_frost:      { additive: true,  scale: 4.8 },
  boss_proj_void:       { additive: false, scale: 5.0 },
  boss_proj_sand_spear: { additive: false, scale: 6.4 },
  boss_bone_spike:      { additive: false, scale: 5.0 }
};

function inferEnemyProjVfxKey(ep) {
  if (ep.vfxKey) return ep.vfxKey;
  const lc = String(ep.color || ep.c || '').toLowerCase();
  const r = ep.r || 8;
  if (lc === '#fbbf24') return 'mob_goblin_arrow';
  if (lc === '#f59e0b' || lc === '#d97706') return 'boss_proj_sand_spear';
  if (lc === '#f97316') return 'mob_fireball';
  if (lc === '#38bdf8') return r >= 8 ? 'boss_proj_frost' : 'mob_ice_shard';
  if (lc === '#facc15') return 'boss_proj_slime';
  if (lc === '#4ade80') return 'boss_proj_treant';
  if (lc === '#eab308') return 'boss_proj_bone';
  if (lc === '#fb923c') return 'boss_proj_magma';
  if (lc === '#c084fc') return 'boss_proj_void';
  if (lc === '#be123c' || (lc === '#f43f5e' && r >= 8)) return 'boss_proj_vampire';
  if (lc === '#f43f5e') return 'mob_vampire_bolt';
  return 'boss_proj_magma';
}

function drawEnemyProjectileVfx(ctx, ep, time) {
  const key = inferEnemyProjVfxKey(ep);
  const meta = ENEMY_PROJ_VFX_META[key] || { additive: false, scale: 4.8 };
  const img = (typeof SpriteMgr !== 'undefined' && SpriteMgr.getVfx) ? SpriteMgr.getVfx(key) : null;
  if (img) {
    const r = ep.r || 8;
    const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const multSc = ep.vfxScale || 1.0;
    const maxDim = Math.max(20, r * meta.scale * multSc);
    const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
    const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
    const ang = (ep.vx || ep.vy) ? Math.atan2(ep.vy, ep.vx) : (time * 4);
    const isAdd = ep.additive !== undefined ? (ep.additive || meta.additive) : meta.additive;
    SpriteMgr.drawVfx(ctx, key, ep.x, ep.y, drawW, drawH, ang, 1, isAdd, 1);
    return;
  }
  ctx.fillStyle = ep.color || ep.c || '#f43f5e';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r || 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
}

function drawHitVfxList(ctx, list, viewRect = null) {
  if (!list || list.length === 0) return;
  const hasVfx = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfx === 'function';
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (!v || v.life <= 0) continue;
    const pad = Math.max(160, (v.size || 64) * 1.4);
    if (_camView.active ? !isOnScreen(v.x, v.y, pad) : (viewRect && (v.x < viewRect.left - pad || v.x > viewRect.right + pad || v.y < viewRect.top - pad || v.y > viewRect.bottom + pad))) {
      continue;
    }
    const t = 1 - clamp(v.life / Math.max(0.01, v.maxLife || 0.16), 0, 1);
    const sc = lerp(v.scaleFrom ?? 0.75, v.scaleTo ?? 1.15, t);
    const alpha = clamp(1 - t * t, 0, 1);
    const dim = (v.size || 56) * sc;
    const drew = hasVfx && SpriteMgr.drawVfx(ctx, v.key, v.x, v.y, dim, dim, v.angle || 0, alpha, !!v.additive, v.scaleY || 1);
    if (!drew) {
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = v.color || '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(v.x, v.y, dim * 0.35, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/* ==================== 2-PASS BATCHED RENDER PIPELINE (PASS 1 'source-over' -> PASS 2 'lighter') ==================== */

/** PASS 1A ('source-over'): Opaque / solid ground zones & telegraphs before Y-sorted entities */
function drawOpaquePreEntitiesPass(ctx, zones, telegraphs, time) {
  if (zones && zones.length > 0) {
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (!z || !isZoneOnScreen(z)) continue;
      if (isZonePurelyAdditive(z)) continue;
      drawZoneVfx(ctx, z, time);
    }
  }
  if (telegraphs && telegraphs.length > 0) {
    for (let i = 0; i < telegraphs.length; i++) {
      const tg = telegraphs[i];
      if (!tg) continue;
      const margin = tg.shape === 'line' ? Math.max(160, (tg.len || 420) + 40) : Math.max(160, (tg.r || 80) + 40);
      if (!isOnScreen(tg.x, tg.y, margin)) continue;
      drawTelegraphVfx(ctx, tg, time);
    }
  }
}

/** PASS 1B ('source-over'): Non-additive projectiles, enemy projectiles & solid hitVfx after entities (zero save/restore!) */
function drawOpaquePostEntitiesPass(ctx, projs, eProjs, hitVfxList, time, cam) {
  const hasSprite = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfxWorld === 'function';
  let matDirty = false;
  const resetCam = () => {
    if (matDirty && cam) {
      ctx.setTransform(cam.sx, 0, 0, cam.sy, cam.tx, cam.ty);
      matDirty = false;
    }
  };

  if (projs && projs.length > 0) {
    for (let i = 0; i < projs.length; i++) {
      const pr = projs[i];
      if (!pr || !isOnScreen(pr.x, pr.y, Math.max(160, (pr.r || 12) + 28))) continue;
      const r = pr.r || 8;
      const vfx = pr.vfx || (r >= 18 ? 'wave' : null);
      const spec = vfx ? HERO_PROJ_VFX_MAP[vfx] : null;
      const img = (spec && hasSprite) ? SpriteMgr.getVfx(spec.key) : null;
      if (img) {
        if (spec.additive) continue; // Deferred to Pass 2 ('lighter')!
        const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const maxDim = Math.max(26, r * spec.scale);
        const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
        const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
        const ang = spec.spin ? (time * spec.spin) : ((pr.vx || pr.vy) ? Math.atan2(pr.vy, pr.vx) : (time * 4));
        SpriteMgr.drawVfxWorld(ctx, spec.key, pr.x, pr.y, drawW, drawH, ang, 1, 1, cam);
        matDirty = true;
      } else {
        resetCam();
        ctx.globalAlpha = 1;
        drawProjectileVfx(ctx, pr, time);
      }
    }
  }

  if (eProjs && eProjs.length > 0) {
    for (let i = 0; i < eProjs.length; i++) {
      const ep = eProjs[i];
      if (!ep || !isOnScreen(ep.x, ep.y, Math.max(160, (ep.r || 10) + 28))) continue;
      const key = inferEnemyProjVfxKey(ep);
      const meta = ENEMY_PROJ_VFX_META[key] || { additive: false, scale: 4.8 };
      const img = hasSprite ? SpriteMgr.getVfx(key) : null;
      if (img) {
        const isAdd = ep.additive !== undefined ? (ep.additive || meta.additive) : meta.additive;
        if (isAdd) continue; // Deferred to Pass 2 ('lighter')!
        const r = ep.r || 8;
        const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const maxDim = Math.max(20, r * meta.scale * (ep.vfxScale || 1.0));
        const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
        const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
        const ang = (ep.vx || ep.vy) ? Math.atan2(ep.vy, ep.vx) : (time * 4);
        SpriteMgr.drawVfxWorld(ctx, key, ep.x, ep.y, drawW, drawH, ang, 1, 1, cam);
        matDirty = true;
      } else {
        resetCam();
        ctx.globalAlpha = 1;
        ctx.fillStyle = ep.color || ep.c || '#f43f5e';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r || 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }

  if (hitVfxList && hitVfxList.length > 0) {
    for (let i = 0; i < hitVfxList.length; i++) {
      const v = hitVfxList[i];
      if (!v || v.life <= 0 || v.additive) continue;
      const pad = Math.max(160, (v.size || 64) * 1.4);
      if (!isOnScreen(v.x, v.y, pad)) continue;
      const t = 1 - clamp(v.life / Math.max(0.01, v.maxLife || 0.16), 0, 1);
      const sc = lerp(v.scaleFrom ?? 0.75, v.scaleTo ?? 1.15, t);
      const alpha = clamp(1 - t * t, 0, 1);
      const dim = (v.size || 56) * sc;
      if (hasSprite && SpriteMgr.drawVfxWorld(ctx, v.key, v.x, v.y, dim, dim, v.angle || 0, alpha, v.scaleY || 1, cam)) {
        matDirty = true;
      } else {
        resetCam();
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = v.color || '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(v.x, v.y, dim * 0.35, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  resetCam();
  ctx.globalAlpha = 1;
}

/**
 * PASS 2 ('lighter'): Single batched additive composite pass for ALL glowing VFX:
 * additive magic zones, queued shields/auras/telegraph rings, beams/lightning,
 * melee slash arcs, additive hero/enemy projectiles, and additive hitVfxList.
 * Toggles ctx.globalCompositeOperation EXACTLY ONCE ('lighter' -> 'source-over')!
 */
function drawAdditiveBatchPass(ctx, zones, beams, slashArcs, projs, eProjs, hitVfxList, time, cam) {
  const hasSprite = typeof SpriteMgr !== 'undefined' && typeof SpriteMgr.drawVfxWorld === 'function';
  ctx.globalCompositeOperation = 'lighter';
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.beginWorldPass) SpriteMgr.beginWorldPass(cam, 'lighter');

  let matDirty = false;
  const resetCam = () => {
    if (matDirty && cam) {
      ctx.setTransform(cam.sx, 0, 0, cam.sy, cam.tx, cam.ty);
      matDirty = false;
    }
  };

  // 1. Additive magic circles, shockwaves, beams & dragon breath zones
  if (zones && zones.length > 0) {
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      if (!z || !isZoneOnScreen(z) || !isZonePurelyAdditive(z)) continue;
      const r = z.r || 100;
      if (z.type === 'slime_shockwave') {
        const fade = clamp(1 - (r / Math.max(1, z.maxR || 280)) * 0.65, 0.22, 1);
        if (hasSprite && SpriteMgr.drawVfxWorld(ctx, 'boss_ult_shockwave', z.x, z.y, r * 2.18, r * 2.18, time * 2.5, 0.88 * fade, 0.72, cam)) {
          matDirty = true;
          resetCam();
          ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4; ctx.globalAlpha = 0.85 * fade;
          ctx.beginPath(); ctx.ellipse(z.x, z.y, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
        } else {
          resetCam();
          ctx.strokeStyle = '#facc15'; ctx.lineWidth = 8 * fade; ctx.globalAlpha = 0.88 * fade;
          ctx.beginPath(); ctx.ellipse(z.x, z.y, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(z.x, z.y, r * 0.96, r * 0.69, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (z.type === 'slime_vortex') {
        resetCam();
        drawZoneVfx(ctx, z, time);
      } else if (z.type === 'mega_laser') {
        const len = z.len || 900, bw = z.w || 42, ang = z.angle || 0;
        const pulse = 1 + Math.sin(time * 36) * 0.12;
        const mx = z.x + Math.cos(ang) * (len * 0.5), my = z.y + Math.sin(ang) * (len * 0.5);
        SpriteMgr.drawVfxWorld(ctx, 'beam_mega_laser', mx, my, len + 20, bw * 2.55 * pulse, ang, 0.96, 1, cam);
        matDirty = true;
        const gc = GlowCache.get('#22d3ee');
        if (gc) {
          resetCam();
          const gr = bw * 1.15 * pulse;
          ctx.globalAlpha = 0.65;
          ctx.drawImage(gc, z.x - gr, z.y - gr, gr * 2, gr * 2);
        }
      } else if (z.type === 'dragon_breath') {
        const ha = z.halfAngle || 0.57, ang = z.angle || 0;
        const fl = 1 + Math.sin(time * 26) * 0.08;
        const coneH = Math.max(96, r * Math.sin(ha) * 2.25);
        const mx = z.x + Math.cos(ang) * (r * 0.52), my = z.y + Math.sin(ang) * (r * 0.52);
        SpriteMgr.drawVfxWorld(ctx, 'zone_dragon_breath', mx, my, r * 1.14 * fl, coneH * fl, ang, 0.95, 1, cam);
        matDirty = true;
      } else {
        const gzSpec = GROUND_ZONE_VFX_MAP[z.type];
        if (gzSpec) {
          const fade = (z.life !== undefined && z.life < 0.3) ? clamp(z.life / 0.3, 0, 1) : 1;
          const d = r * 2.24;
          SpriteMgr.drawVfxWorld(ctx, gzSpec.key, z.x, z.y, d, d, time * gzSpec.spin, gzSpec.alpha * fade, 0.72, cam);
          matDirty = true;
        }
      }
    }
  }

  // 2. Queued additive shields, boss dash trails, telegraph rings & glows from Pass 1
  if (AdditiveBatch._count > 0) {
    resetCam();
    AdditiveBatch.flush(ctx, cam);
    matDirty = false;
  }

  // 3. Lightning arcs & laser beams
  if (beams && beams.length > 0) {
    const flipTick = Math.floor(time * 22);
    for (let i = 0; i < beams.length; i++) {
      const bm = beams[i];
      if (!bm) continue;
      if (!isOnScreen(bm.x1, bm.y1, 160) && !isOnScreen(bm.x2, bm.y2, 160)) continue;
      const alpha = clamp((bm.life || 0.1) / (bm.maxLife || 0.2), 0, 1);
      const dx = bm.x2 - bm.x1, dy = bm.y2 - bm.y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq > 16 && hasSprite) {
        const len = Math.sqrt(lenSq);
        const ang = Math.atan2(dy, dx);
        const mx = (bm.x1 + bm.x2) * 0.5, my = (bm.y1 + bm.y2) * 0.5;
        if (bm.jagged) {
          const flipY = ((flipTick + ((bm.x1 | 0) & 7)) & 1) === 0 ? 1 : -1;
          const lh = clamp(len * 0.26, 36, 78);
          if (SpriteMgr.drawVfxWorld(ctx, 'fx_lightning_arc', mx, my, Math.max(28, len), lh, ang, alpha, flipY, cam)) {
            matDirty = true;
            continue;
          }
        } else {
          const bh = clamp(42 * (0.65 + alpha * 0.45), 24, 58);
          if (SpriteMgr.drawVfxWorld(ctx, 'beam_mega_laser', mx, my, Math.max(28, len), bh, ang, alpha, 1, cam)) {
            matDirty = true;
            continue;
          }
        }
      }
      resetCam();
      drawBeamVfx(ctx, bm);
    }
  }

  // 4. Melee slash arcs & shockwave rings
  if (slashArcs && slashArcs.length > 0) {
    for (let i = 0; i < slashArcs.length; i++) {
      const sa = slashArcs[i];
      if (!sa || !isOnScreen(sa.x, sa.y, Math.max(160, (sa.r || 100) + 40))) continue;
      const alpha = clamp((sa.life || 0.1) / (sa.maxLife || 0.2), 0, 1);
      const t = 1 - alpha;
      if (sa.vfxKey === 'boss_ult_shockwave' && hasSprite) {
        const dim = sa.r * (0.22 + t * 0.96) * 2.15;
        if (SpriteMgr.drawVfxWorld(ctx, 'boss_ult_shockwave', sa.x, sa.y, dim, dim, t * 0.5, alpha, 0.72, cam)) {
          matDirty = true;
          continue;
        }
      }
      if (!sa.full && hasSprite) {
        const sKey = sa.vfxKey || (sa.xSlash ? 'slash_shadow_x'
          : (sa.color === '#f97316' || sa.color === '#fb923c' || sa.color === '#ea580c') ? 'slash_fire_axe'
          : 'slash_holy');
        const sc = 0.74 + t * 0.46;
        const sr = sa.r || 100;
        const dim = sr * 1.82 * sc;
        const ang = sa.angle || 0;
        const ox = sa.x + Math.cos(ang) * sr * 0.26;
        const oy = sa.y + Math.sin(ang) * sr * 0.26;
        if (SpriteMgr.drawVfxWorld(ctx, sKey, ox, oy, dim, dim, ang, alpha, 1, cam)) {
          matDirty = true;
          continue;
        }
      }
      resetCam();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      const col = sa.color || '#fde047';
      if (sa.full) {
        const rr = sa.r * (1.06 - alpha * 0.14);
        ctx.strokeStyle = col; ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(sa.x, sa.y, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(sa.x, sa.y, rr * 0.92, 0, Math.PI * 2); ctx.stroke();
      } else {
        const sp = sa.span || 1.15;
        const rr = sa.r * 0.78;
        ctx.strokeStyle = col; ctx.lineWidth = 15 * alpha + 3;
        ctx.beginPath(); ctx.arc(sa.x, sa.y, rr, sa.angle - sp, sa.angle + sp); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * alpha + 1;
        ctx.beginPath(); ctx.arc(sa.x, sa.y, rr + 3, sa.angle - sp * 0.85, sa.angle + sp * 0.85); ctx.stroke();
        if (sa.xSlash) {
          ctx.strokeStyle = col; ctx.lineWidth = 8 * alpha + 2;
          ctx.beginPath(); ctx.arc(sa.x, sa.y, rr * 0.92, sa.angle - sp * 0.7, sa.angle + sp * 0.7); ctx.stroke();
        }
      }
    }
  }

  // 5. Additive glowing player projectiles
  if (projs && projs.length > 0 && hasSprite) {
    for (let i = 0; i < projs.length; i++) {
      const pr = projs[i];
      if (!pr || !isOnScreen(pr.x, pr.y, Math.max(160, (pr.r || 12) + 28))) continue;
      const r = pr.r || 8;
      const vfx = pr.vfx || (r >= 18 ? 'wave' : null);
      const spec = vfx ? HERO_PROJ_VFX_MAP[vfx] : null;
      if (!spec || !spec.additive) continue;
      const img = SpriteMgr.getVfx(spec.key);
      if (!img) continue;
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const maxDim = Math.max(26, r * spec.scale);
      const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
      const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
      const drawAng = spec.spin ? (time * spec.spin) : ((pr.vx || pr.vy) ? Math.atan2(pr.vy, pr.vx) : (time * 4));
      SpriteMgr.drawVfxWorld(ctx, spec.key, pr.x, pr.y, drawW, drawH, drawAng, 1, 1, cam);
      if (spec.boosted) {
        SpriteMgr.drawVfxWorld(ctx, spec.key, pr.x, pr.y, drawW * 1.18, drawH * 1.24, drawAng, 0.55, 1, cam);
      }
      matDirty = true;
    }
  }

  // 6. Additive glowing enemy projectiles
  if (eProjs && eProjs.length > 0 && hasSprite) {
    for (let i = 0; i < eProjs.length; i++) {
      const ep = eProjs[i];
      if (!ep || !isOnScreen(ep.x, ep.y, Math.max(160, (ep.r || 10) + 28))) continue;
      const key = inferEnemyProjVfxKey(ep);
      const meta = ENEMY_PROJ_VFX_META[key] || { additive: false, scale: 4.8 };
      const isAdd = ep.additive !== undefined ? (ep.additive || meta.additive) : meta.additive;
      if (!isAdd) continue;
      const img = SpriteMgr.getVfx(key);
      if (!img) continue;
      const r = ep.r || 8;
      const natRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
      const maxDim = Math.max(20, r * meta.scale * (ep.vfxScale || 1.0));
      const drawW = natRatio >= 1 ? maxDim : maxDim * natRatio;
      const drawH = natRatio >= 1 ? maxDim / natRatio : maxDim;
      const ang = (ep.vx || ep.vy) ? Math.atan2(ep.vy, ep.vx) : (time * 4);
      SpriteMgr.drawVfxWorld(ctx, key, ep.x, ep.y, drawW, drawH, ang, 1, 1, cam);
      matDirty = true;
    }
  }

  // 7. Additive Hit VFX impacts (fx_hit_crit, fx_hit_slash, fx_explosion_void, boss_ult_shockwave)
  if (hitVfxList && hitVfxList.length > 0) {
    for (let i = 0; i < hitVfxList.length; i++) {
      const v = hitVfxList[i];
      if (!v || v.life <= 0 || !v.additive) continue;
      const pad = Math.max(160, (v.size || 64) * 1.4);
      if (!isOnScreen(v.x, v.y, pad)) continue;
      const t = 1 - clamp(v.life / Math.max(0.01, v.maxLife || 0.16), 0, 1);
      const sc = lerp(v.scaleFrom ?? 0.75, v.scaleTo ?? 1.15, t);
      const alpha = clamp(1 - t * t, 0, 1);
      const dim = (v.size || 56) * sc;
      if (hasSprite && SpriteMgr.drawVfxWorld(ctx, v.key, v.x, v.y, dim, dim, v.angle || 0, alpha, v.scaleY || 1, cam)) {
        matDirty = true;
      } else {
        resetCam();
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = v.color || '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(v.x, v.y, dim * 0.35, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.endWorldPass) SpriteMgr.endWorldPass(ctx);
  else resetCam();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const _floatNormBuf = [];
const _floatCritBuf = [];
const FLOAT_FONT_NORMAL = '900 14px "Baloo 2", sans-serif';
const FLOAT_FONT_CRIT = '900 20px "Baloo 2", sans-serif';

/** Batched Damage-Float Renderer: sets ctx.font at most TWICE/frame (normal + crit), zero strokeText on Low/Medium! */
function drawFloatingDamageNumbers(ctx, floats, caps = null, lowPerfThrottle = false) {
  if (!floats || floats.length === 0) return;
  _floatNormBuf.length = 0;
  _floatCritBuf.length = 0;
  for (let i = 0; i < floats.length; i++) {
    const fl = floats[i];
    if (!fl || fl.life <= 0) continue;
    if (lowPerfThrottle && !fl.isCrit) continue;
    if (!isOnScreen(fl.x, fl.y, 160)) continue;
    if (fl.isCrit) _floatCritBuf.push(fl);
    else _floatNormBuf.push(fl);
  }
  if (_floatNormBuf.length === 0 && _floatCritBuf.length === 0) return;

  const qId = caps ? caps.id : 'high';
  const useStroke = !lowPerfThrottle && qId === 'high';
  const useShadow1px = !useStroke && (qId === 'medium' && !lowPerfThrottle);
  ctx.textAlign = 'center';
  if (useStroke) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
  }

  if (_floatNormBuf.length > 0) {
    ctx.font = FLOAT_FONT_NORMAL;
    for (let i = 0; i < _floatNormBuf.length; i++) {
      const fl = _floatNormBuf[i];
      ctx.globalAlpha = fl.life >= 0.5 ? 1 : (fl.life > 0 ? fl.life * 2.0 : 0);
      if (useStroke) ctx.strokeText(fl.text, fl.x, fl.y);
      else if (useShadow1px) { ctx.fillStyle = INK; ctx.fillText(fl.text, fl.x + 1, fl.y + 1); }
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
  }

  if (_floatCritBuf.length > 0) {
    ctx.font = FLOAT_FONT_CRIT;
    for (let i = 0; i < _floatCritBuf.length; i++) {
      const fl = _floatCritBuf[i];
      ctx.globalAlpha = fl.life >= 0.5 ? 1 : (fl.life > 0 ? fl.life * 2.0 : 0);
      if (useStroke) ctx.strokeText(fl.text, fl.x, fl.y);
      else if (useShadow1px || qId === 'low' || lowPerfThrottle) { ctx.fillStyle = INK; ctx.fillText(fl.text, fl.x + 1, fl.y + 1); }
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
  }
  ctx.globalAlpha = 1;
}
