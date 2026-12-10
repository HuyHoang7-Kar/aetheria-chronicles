/* ============================================================================
   OBJECT POOLING & SPATIAL HASH GRID ENGINE — ZERO-GC 60 FPS COMBAT
   Swap-and-pop pools for particles, projectiles, damage numbers & dash ghosts
   + 128x128 Spatial Hash Grid eliminating O(N^2) collision & push loops
   ============================================================================ */
const Pools = {
  particles: [],
  particleFree: [],
  floats: [],
  floatFree: [],
  hitVfxList: [],
  hitVfxFree: [],
  projFree: [],
  eProjFree: [],
  ghostFree: [],
  MAX_PARTICLES: 120,
  MAX_FLOATS: 36,
  MAX_HIT_VFX: 12,
  MAX_HIT_VFX_PER_FRAME: 2,
  MAX_PARTICLES_PER_FRAME: 12,
  FLOAT_MERGE_WINDOW: 0.22,
  _ptWriteIdx: 0,
  _flWriteIdx: 0,
  _hvWriteIdx: 0,
  _frameStamp: 0,
  _frameHitVfxCount: 0,
  _frameParticleCount: 0,
  _nowSec: 0,

  beginFrame() {
    this._frameStamp++;
    this._frameHitVfxCount = 0;
    this._frameParticleCount = 0;
    this._nowSec = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
  },

  applyQuality(caps, lowPerfThrottle = (typeof Game !== 'undefined' && !!Game.lowPerfThrottle)) {
    if (!caps) return;
    const baseParticles = caps.maxParticles ?? 120;
    this.MAX_PARTICLES = lowPerfThrottle ? Math.max(8, Math.round(baseParticles * 0.40)) : baseParticles;
    this.MAX_PARTICLES_PER_FRAME = lowPerfThrottle ? 5 : 12;
    this.MAX_HIT_VFX = Math.min(12, caps.maxHitVfx ?? 12);
    this.MAX_HIT_VFX_PER_FRAME = 2;
    this.MAX_FLOATS = caps.maxFloats ?? 36;
    while (this.particles.length > this.MAX_PARTICLES) {
      this.particleFree.push(this.particles.pop());
    }
    while (this.hitVfxList.length > this.MAX_HIT_VFX) {
      this.hitVfxFree.push(this.hitVfxList.pop());
    }
    while (this.floats.length > this.MAX_FLOATS) {
      this.floatFree.push(this.floats.pop());
    }
  },

  spawnParticle(x, y, vx, vy, life, color, size) {
    if (this.MAX_PARTICLES <= 0 || this._frameParticleCount >= this.MAX_PARTICLES_PER_FRAME) return null;
    this._frameParticleCount++;
    let p = null;
    if (this.particles.length >= this.MAX_PARTICLES) {
      this._ptWriteIdx = this._ptWriteIdx % this.particles.length;
      p = this.particles[this._ptWriteIdx++];
    } else {
      p = this.particleFree.pop() || {};
      this.particles.push(p);
    }
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life;
    p.color = color; p.size = size;
    return p;
  },

  spawnFloat(x, y, text, color, size, life, isCrit = false, mergeInfo = null) {
    if (this.MAX_FLOATS <= 0) return null;
    if (!isCrit && mergeInfo && mergeInfo.dmg > 0 && typeof Game !== 'undefined' && Game.lowPerfThrottle) return null;
    const now = this._nowSec || ((typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001);
    if (mergeInfo && mergeInfo.dmg > 0) {
      const tid = mergeInfo.targetId;
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const ef = this.floats[i];
        if (!ef || ef.dmgVal <= 0 || (now - ef.lastMergeAt) >= this.FLOAT_MERGE_WINDOW) continue;
        const matched = (tid !== undefined && tid !== null)
          ? (ef.targetId === tid)
          : (ef.targetId == null && Math.abs(ef.x - x) <= 38 && Math.abs(ef.y - y) <= 38);
        if (matched) {
          ef.dmgVal += mergeInfo.dmg;
          if (isCrit) {
            ef.isCrit = true;
            ef.color = '#fde047';
            if (size > ef.size) ef.size = size;
          }
          if (mergeInfo.prefix && !ef.prefix) ef.prefix = mergeInfo.prefix;
          const numStr = (typeof fmt === 'function') ? fmt(ef.dmgVal) : String(Math.floor(ef.dmgVal));
          ef.text = (ef.prefix || '') + numStr + (ef.isCrit ? '!' : '');
          ef.life = Math.max(ef.life, life * 0.88);
          ef.maxLife = Math.max(ef.maxLife, ef.life);
          ef.lastMergeAt = now;
          ef.x = x;
          ef.y = Math.min(ef.y, y);
          ef.vy = ef.isCrit ? -78 : -46;
          return ef;
        }
      }
    }
    let f = null;
    if (this.floats.length >= this.MAX_FLOATS) {
      if (!isCrit) {
        for (let i = 0; i < this.floats.length; i++) {
          const idx = (this._flWriteIdx + i) % this.floats.length;
          if (!this.floats[idx].isCrit) {
            f = this.floats[idx];
            this._flWriteIdx = (idx + 1) % this.floats.length;
            break;
          }
        }
      }
      if (!f) {
        this._flWriteIdx = this._flWriteIdx % this.floats.length;
        f = this.floats[this._flWriteIdx++];
      }
    } else {
      f = this.floatFree.pop() || {};
      this.floats.push(f);
    }
    f.x = x; f.y = y;
    f.vx = isCrit ? rand(-44, 44) : rand(-14, 14);
    f.vy = isCrit ? -92 : -52;
    f.gravity = isCrit ? 170 : 54;
    f.text = text; f.color = color;
    f.size = size; f.life = life; f.maxLife = life;
    f.isCrit = isCrit;
    f.targetId = (mergeInfo && mergeInfo.targetId !== undefined) ? mergeInfo.targetId : null;
    f.dmgVal = (mergeInfo && mergeInfo.dmg > 0) ? mergeInfo.dmg : 0;
    f.prefix = (mergeInfo && mergeInfo.prefix) ? mergeInfo.prefix : '';
    f.lastMergeAt = now;
    return f;
  },

  spawnHitVfx(key, x, y, size = 56, life = 0.16, opts = null) {
    if (!key || this.MAX_HIT_VFX <= 0) return null;
    const isCritVfx = key === 'fx_hit_crit';
    let v = null;
    if (this._frameHitVfxCount >= this.MAX_HIT_VFX_PER_FRAME) {
      if (!isCritVfx) return null;
      // Priority override: replace a non-crit HitVfx spawned in this same frame with fx_hit_crit
      for (let i = this.hitVfxList.length - 1; i >= 0; i--) {
        const cand = this.hitVfxList[i];
        if (cand && cand._frameStamp === this._frameStamp && cand.key !== 'fx_hit_crit') {
          v = cand;
          break;
        }
      }
      if (!v) return null;
    } else {
      this._frameHitVfxCount++;
      if (this.hitVfxList.length >= this.MAX_HIT_VFX) {
        this._hvWriteIdx = this._hvWriteIdx % this.hitVfxList.length;
        v = this.hitVfxList[this._hvWriteIdx++];
      } else {
        v = this.hitVfxFree.pop() || {};
        this.hitVfxList.push(v);
      }
    }
    v.key = key;
    v.x = x;
    v.y = y;
    v.size = size;
    v.life = life;
    v.maxLife = life;
    v.angle = opts && opts.angle !== undefined ? opts.angle : 0;
    v.additive = opts && opts.additive !== undefined ? !!opts.additive : true;
    v.scaleFrom = opts && opts.scaleFrom !== undefined ? opts.scaleFrom : 0.75;
    v.scaleTo = opts && opts.scaleTo !== undefined ? opts.scaleTo : 1.15;
    v.scaleY = opts && opts.scaleY !== undefined ? opts.scaleY : 1;
    v.color = (opts && opts.color) || '#fde047';
    v._frameStamp = this._frameStamp;
    return v;
  },

  allocProj(opts) {
    const pr = this.projFree.pop() || { hits: new Set() };
    pr._inFreePool = false;
    pr.hits.clear();
    pr.ownerId = opts.ownerId;
    pr.ownerActor = opts.ownerActor;
    pr.flatAtk = opts.flatAtk;
    pr.visualOnly = !!opts.visualOnly;
    pr.x = opts.x; pr.y = opts.y;
    pr.vx = opts.vx; pr.vy = opts.vy;
    pr.r = opts.r; pr.life = opts.life;
    pr.mult = opts.mult;
    pr._baseMult = opts.mult || 0;
    pr.pierce = opts.pierce ?? 1;
    pr.color = opts.color;
    pr.status = opts.status || null;
    pr.vfx = opts.vfx || null;
    pr.homing = !!opts.homing;
    pr.homingTarget = opts.homingTarget || null;
    pr.explodeR = opts.explodeR || 0;
    pr.knockback = opts.knockback || 0;
    pr.armorBreak = !!opts.armorBreak;
    pr.forceCrit = !!opts.forceCrit;
    pr.extraMult = opts.extraMult || 1;
    pr.extraPen = opts.extraPen || 0;
    pr.longRangeBonus = !!opts.longRangeBonus;
    pr.snipeRangeBonus = !!opts.snipeRangeBonus;
    pr.originX = opts.originX;
    pr.originY = opts.originY;
    pr.boomerang = !!opts.boomerang;
    pr.boomerangT = opts.boomerangT || 0;
    pr.returnMult = opts.returnMult || 1.0;
    pr._reversed = false;
    pr.sharedOutHits = opts.sharedOutHits || null;
    pr.sharedRetHits = opts.sharedRetHits || null;
    pr.multiHitDecay = opts.multiHitDecay || 1.0;
    pr.orbitTime = opts.orbitTime || 0;
    pr.bounceLeft = opts.bounceLeft || 0;
    pr.bleedOnCrit = !!opts.bleedOnCrit;
    pr.shatterOnFreeze = !!opts.shatterOnFreeze;
    pr.doubleChill = !!opts.doubleChill;
    pr.splitOnHit = opts.splitOnHit || 0;
    pr.splitMult = opts.splitMult || 0;
    pr.chilledBonusPct = opts.chilledBonusPct || 0;
    pr.streakHitMap = opts.streakHitMap || null;
    pr.streakStep = opts.streakStep || 0;
    pr.streakCap = opts.streakCap || 0;
    pr.voidRift = !!opts.voidRift;
    pr.voidRiftMult = opts.voidRiftMult || 0.75;
    pr.chainWind = opts.chainWind || 0;
    pr.healOwnerAndSummons = !!opts.healOwnerAndSummons;
    pr.poisonCloud = !!opts.poisonCloud;
    pr.leaveBurn = !!opts.leaveBurn;
    pr.drainHeal = !!opts.drainHeal;
    pr.drainHealPct = opts.drainHealPct || 0;
    pr.fromRedPassive = !!opts.fromRedPassive;
    pr.hitKind = opts.hitKind || null;
    pr.mpOnHit = opts.mpOnHit || 0;
    pr.primeShotOnHit = !!opts.primeShotOnHit;
    return pr;
  },

  freeProj(pr) {
    if (!pr || pr._inFreePool) return;
    pr._inFreePool = true;
    pr.ownerActor = null;
    pr.homingTarget = null;
    pr.sharedOutHits = null;
    pr.sharedRetHits = null;
    pr.snipeRangeBonus = false;
    pr.splitMult = 0;
    pr.returnMult = 1.0;
    pr.multiHitDecay = 1.0;
    pr._baseMult = 0;
    pr.chilledBonusPct = 0;
    pr.streakHitMap = null;
    pr.streakStep = 0;
    pr.streakCap = 0;
    pr.bounceLeft = 0;
    pr.voidRift = false;
    pr.voidRiftMult = 0;
    if (pr.hits) pr.hits.clear();
    if (this.projFree.length < 256) this.projFree.push(pr);
  },

  allocEProj(x, y, vx, vy, r, life, dmg, color, vfxKey = null, opts = null) {
    const ep = this.eProjFree.pop() || {};
    ep._inFreePool = false;
    ep.x = x; ep.y = y; ep.vx = vx; ep.vy = vy;
    ep.r = r; ep.life = life; ep.dmg = dmg; ep.color = color;
    ep.vfxKey = vfxKey || null;
    ep.netId = 0;
    ep._slowed = false;
    ep.vfxScale = (opts && opts.vfxScale) || 1.0;
    ep.splitDist = (opts && opts.splitDist) || 0;
    ep.startX = x;
    ep.startY = y;
    ep.additive = !!(opts && opts.additive);
    ep.armorPen = (opts && opts.armorPen) || 0;
    ep.poisonStacks = (opts && opts.poisonStacks) || 0;
    ep.poisonDur = (opts && opts.poisonDur) || 0;
    ep.poisonPct = (opts && opts.poisonPct) || 0;
    ep.spawnCorrosivePuddle = !!(opts && opts.spawnCorrosivePuddle);
    ep.puddleR = (opts && opts.puddleR) || 0;
    return ep;
  },

  freeEProj(ep) {
    if (!ep || ep._inFreePool) return;
    ep._inFreePool = true;
    ep.vfxKey = null;
    ep.spawnCorrosivePuddle = false;
    ep.puddleR = 0;
    ep.splitDist = 0;
    ep.vfxScale = 1.0;
    ep.additive = false;
    ep.armorPen = 0;
    ep.poisonStacks = 0;
    ep.poisonDur = 0;
    ep.poisonPct = 0;
    ep._seq = 0;
    if (this.eProjFree.length < 256) this.eProjFree.push(ep);
  },

  spawnGhost(ghosts, x, y, facing, life = 0.22, dir = null) {
    if (!ghosts) return;
    if (ghosts.length >= 12) {
      const oldest = ghosts.shift();
      this.ghostFree.push(oldest);
    }
    const g = this.ghostFree.pop() || {};
    g.x = x; g.y = y; g.facing = facing; g.dir = dir || (facing < 0 ? 'left' : 'right'); g.life = life;
    ghosts.push(g);
  },

  updateGhosts(ghosts, dt) {
    if (!ghosts) return;
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        const last = ghosts.pop();
        if (i < ghosts.length) ghosts[i] = last;
        if (this.ghostFree.length < 64) this.ghostFree.push(g);
      }
    }
  },

  swapPop(arr, i) {
    const last = arr.pop();
    if (i < arr.length) arr[i] = last;
  },

  update(dt) {
    const damp = Math.pow(0.06, dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= damp;
      p.vy *= damp;
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.pop();
        if (i < this.particles.length) this.particles[i] = last;
        if (this.particleFree.length < 320) this.particleFree.push(p);
      }
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += f.gravity * dt;
      f.life -= dt;
      if (f.life <= 0) {
        const last = this.floats.pop();
        if (i < this.floats.length) this.floats[i] = last;
        if (this.floatFree.length < 64) this.floatFree.push(f);
      }
    }
    for (let i = this.hitVfxList.length - 1; i >= 0; i--) {
      const v = this.hitVfxList[i];
      v.life -= dt;
      if (v.life <= 0) {
        const last = this.hitVfxList.pop();
        if (i < this.hitVfxList.length) this.hitVfxList[i] = last;
        if (this.hitVfxFree.length < 32) this.hitVfxFree.push(v);
      }
    }
  },

  clear() {
    while (this.particles.length) this.particleFree.push(this.particles.pop());
    while (this.floats.length) this.floatFree.push(this.floats.pop());
    while (this.hitVfxList.length) this.hitVfxFree.push(this.hitVfxList.pop());
    this._ptWriteIdx = 0;
    this._flWriteIdx = 0;
    this._hvWriteIdx = 0;
  }
};

/* ==================== SPATIAL HASH GRID (128x128px O(1) BUCKETS) ==================== */
const SpatialGrid = {
  CELL: 128,
  STRIDE: 4096,
  _cells: new Map(),
  _used: [],
  _pool: [],
  _queryBuf: [],
  _seenStamp: 1,

  rebuild(entities) {
    for (let i = 0; i < this._used.length; i++) {
      const arr = this._used[i];
      arr.length = 0;
      if (this._pool.length < 512) this._pool.push(arr);
    }
    this._used.length = 0;
    this._cells.clear();
    if (!entities || entities.length === 0) return;

    const inv = 1 / this.CELL;
    const stride = this.STRIDE;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (!e || e.hp <= 0) continue;
      const cx = (e.x * inv) | 0;
      const cy = (e.y * inv) | 0;
      const key = cx + cy * stride;
      let bucket = this._cells.get(key);
      if (!bucket) {
        bucket = this._pool.pop() || [];
        this._cells.set(key, bucket);
        this._used.push(bucket);
      }
      bucket.push(e);
    }
  },

  query(x, y, r, outArr) {
    const out = outArr || this._queryBuf;
    out.length = 0;
    const inv = 1 / this.CELL;
    const stride = this.STRIDE;
    const pad = r + 32;
    const minX = ((x - pad) * inv) | 0;
    const maxX = ((x + pad) * inv) | 0;
    const minY = ((y - pad) * inv) | 0;
    const maxY = ((y + pad) * inv) | 0;
    for (let cy = minY; cy <= maxY; cy++) {
      const rowOff = cy * stride;
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this._cells.get(cx + rowOff);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) out.push(bucket[k]);
      }
    }
    return out;
  },

  queryBox(minPx, minPy, maxPx, maxPy, pad, outArr) {
    const out = outArr || this._queryBuf;
    out.length = 0;
    const inv = 1 / this.CELL;
    const stride = this.STRIDE;
    const p = pad + 32;
    const minX = ((minPx - p) * inv) | 0;
    const maxX = ((maxPx + p) * inv) | 0;
    const minY = ((minPy - p) * inv) | 0;
    const maxY = ((maxPy + p) * inv) | 0;
    for (let cy = minY; cy <= maxY; cy++) {
      const rowOff = cy * stride;
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this._cells.get(cx + rowOff);
        if (!bucket) continue;
        for (let k = 0; k < bucket.length; k++) out.push(bucket[k]);
      }
    }
    return out;
  }
};
