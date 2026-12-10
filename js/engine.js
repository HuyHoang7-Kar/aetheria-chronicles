/* ============================================================================
   MAIN GAME ENGINE v7.0 — ANIMATED TITLE BACKDROP, INTEGER NET-IDS, SEEDED MAPS,
   STRICT HOST/CLIENT SEPARATION & 7 INSTANCED MAPS
   ============================================================================ */
const _gridBufProj = [];
const _gridBufAoe = [];
const _gridBufHom = [];
const _gridBufSep = [];

const Game = {
  state: 'TITLE', // 'TITLE' | 'SELECT' | 'PLAYING' | 'MODAL' | 'DIALOGUE' | 'DEAD'
  prevStateBeforeModal: 'TITLE',
  canvas: null, ctx: null, mini: null, mCtx: null, port: null, pCtx: null,
  autoAim: true, autoAtk: false,
  lastTime: 0, time: 0, hitstop: 0, shake: 0, saveTimer: 0, eventTimer: 32,
  camX: 900, camY: 900, camZoom: 1.0, targetCamZoom: 1.0, transitioning: false,
  dpr: 1, fps: 60, _fpsFrames: 0, _fpsWinStart: 0, _fpsCapLastMs: 0,
  _rafId: null, _loopRunning: false, _boundMasterLoop: null, _deadFrameRendered: false,
  _managedTimeouts: new Set(), _bannerTimeoutId: null,
  _resizeBound: false, _inputsBound: false, _dropZoneBound: false,
  lowPerfThrottle: false, _autoPerfFrames: 0, _autoPerfWinStart: 0, _lowFpsStreakSec: 0, _highFpsStreakSec: 0, perfFps1s: 60,
  _frameTick: 0, _eProjSeq: 0, MAX_EPROJS: 80, _projSeq: 0, MAX_PROJS: 65, _zoneSeq: 0, MAX_ZONES: 18,
  _activeActors: [], _coopHeroList: [], _renderList: [],
  _drawEnemies: [], _drawSummons: [], _drawProjs: [], _drawEProjs: [],
  _drawTeammates: [], _downedTeammates: [], _lockMobs: [],
  isAutoWalking: false, autoWalkPath: [], _autoWalkIdx: 0, _autoWalkTarget: null,
  _autoWalkStuckT: 0, _autoWalkCheckX: 0, _autoWalkCheckY: 0, _autoWalkRetries: 0,
  _cityWalkGrid: null, _pfBuf: null, _storyTargetBuf: { x: 0, y: 0, label: '', entity: null, type: '', npcId: null, interactR: 84 },

  getActiveActors(out) {
    const arr = out || this._activeActors;
    arr.length = 0;
    if (this.p) arr.push(this.p);
    if (NetMgr.isHost()) {
      for (const cp of this.coopPlayers.values()) arr.push(cp);
    }
    return arr;
  },

  /** Compute overhead floating-text Y above a playable hero synced with PLAYER_VISUAL_SCALE */
  playerFloatY(actor, baseOffset = 42) {
    const lift = (typeof getPlayerVisualMetrics === 'function') ? getPlayerVisualMetrics().headLift : 0;
    return Math.round((actor ? actor.y : 0) - baseOffset - lift);
  },

  countAliveMobsByType(mType) {
    let cnt = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      if (en && en.mType === mType && en.hp > 0) cnt++;
    }
    return cnt;
  },

  /** Hard-cap enemy projectiles at MAX_EPROJS (80): evict oldest far bullet from player first */
  addEProj(ep) {
    if (!ep) return;
    ep._seq = ++this._eProjSeq;
    const cap = this.MAX_EPROJS || 80;
    if (this.eProjs.length >= cap) {
      const p = this.p;
      const px = p ? p.x : 0, py = p ? p.y : 0;
      const FAR_SQ = 420 * 420;
      let farOldIdx = -1, farOldSeq = Infinity;
      let fallbackIdx = 0, fallbackScore = -Infinity;
      for (let i = 0; i < this.eProjs.length; i++) {
        const cur = this.eProjs[i];
        const dx = cur.x - px, dy = cur.y - py;
        const d2 = dx * dx + dy * dy;
        const seq = cur._seq || 0;
        if (d2 > FAR_SQ && seq < farOldSeq) {
          farOldSeq = seq;
          farOldIdx = i;
        }
        const score = d2 + (this._eProjSeq - seq) * 2000;
        if (score > fallbackScore) {
          fallbackScore = score;
          fallbackIdx = i;
        }
      }
      const evictIdx = farOldIdx !== -1 ? farOldIdx : fallbackIdx;
      Pools.freeEProj(this.eProjs[evictIdx]);
      Pools.swapPop(this.eProjs, evictIdx);
    }
    this.eProjs.push(ep);
  },

  /** Toggle auto low-performance throttle mode & rescale Pool limits cleanly */
  setLowPerfThrottle(active) {
    const next = !!active;
    if (this.lowPerfThrottle === next) return;
    this.lowPerfThrottle = next;
    if (typeof Pools !== 'undefined' && Pools.applyQuality && typeof Account !== 'undefined' && Account.getQualityCaps) {
      Pools.applyQuality(Account.getQualityCaps(), next);
    }
    if (typeof UI !== 'undefined' && UI.updateNetDiagBadge) UI.updateNetDiagBadge();
  },

  /**
   * Auto-FPS Scaler (1.0s rolling window):
   * - FPS < 38 continuous >= 2.0s while PLAYING -> enable lowPerfThrottle
   * - FPS > 52 continuous >= 4.0s -> restore normal quality
   */
  updateAutoPerfScaler(now, isSampleFrame = true) {
    const enabled = (typeof Account !== 'undefined' && Account.isAutoLowPerfEnabled)
      ? Account.isAutoLowPerfEnabled()
      : true;
    if (!enabled || this.state !== 'PLAYING') {
      this._autoPerfFrames = 0;
      this._autoPerfWinStart = now;
      this._lowFpsStreakSec = 0;
      this._highFpsStreakSec = 0;
      if (!enabled && this.lowPerfThrottle) this.setLowPerfThrottle(false);
      return;
    }
    if (!this._autoPerfWinStart) {
      this._autoPerfWinStart = now;
      this._autoPerfFrames = 0;
    }
    if (isSampleFrame) this._autoPerfFrames++;
    const winMs = now - this._autoPerfWinStart;
    if (winMs < 1000) return;
    if (winMs > 2500) {
      // Ignore background-tab pause spikes so switching tabs doesn't trigger throttle
      this._autoPerfFrames = 0;
      this._autoPerfWinStart = now;
      return;
    }
    const winSec = winMs / 1000;
    const avgFps = (this._autoPerfFrames * 1000) / Math.max(1, winMs);
    this.perfFps1s = Math.min(360, Math.max(1, Math.round(avgFps)));
    this._autoPerfFrames = 0;
    this._autoPerfWinStart = now;

    if (!this.lowPerfThrottle) {
      if (avgFps < 38) {
        this._lowFpsStreakSec += winSec;
        if (this._lowFpsStreakSec >= 2.0) {
          this._lowFpsStreakSec = 0;
          this._highFpsStreakSec = 0;
          this.setLowPerfThrottle(true);
        }
      } else {
        this._lowFpsStreakSec = 0;
      }
    } else {
      if (avgFps > 52) {
        this._highFpsStreakSec += winSec;
        if (this._highFpsStreakSec >= 4.0) {
          this._highFpsStreakSec = 0;
          this._lowFpsStreakSec = 0;
          this.setLowPerfThrottle(false);
        }
      } else {
        this._highFpsStreakSec = 0;
      }
    }
  },

  isInDomainPortalSafeZone(x, y, safeR = 220) {
    const dg = this.dungeon;
    if (!dg || !dg.mazeDomainPortals || dg.mazeDomainPortals.length === 0) return false;
    if (typeof DungeonGen !== 'undefined' && DungeonGen.isNearDomainPortal) {
      return DungeonGen.isNearDomainPortal(dg.mazeDomainPortals, x, y, safeR);
    }
    const r2 = safeR * safeR;
    for (let i = 0; i < dg.mazeDomainPortals.length; i++) {
      const dp = dg.mazeDomainPortals[i];
      if (!dp) continue;
      const dx = x - dp.x, dy = y - dp.y;
      if (dx * dx + dy * dy < r2) return true;
    }
    return false;
  },

  /** Find a walkable point guaranteed outside the 220px Domain Portal buffer (returns null if none in room) */
  findSafePosOutsidePortalBuffer(rawX, rawY, rad = 17, rm = null, safeR = 220) {
    const dg = this.dungeon;
    if (!this.isInDomainPortalSafeZone(rawX, rawY, safeR)) return { x: rawX, y: rawY };
    const portals = dg && dg.mazeDomainPortals ? dg.mazeDomainPortals : [];
    for (let pi = 0; pi < portals.length; pi++) {
      const dp = portals[pi];
      if (!dp) continue;
      const dx = rawX - dp.x, dy = rawY - dp.y;
      if (dx * dx + dy * dy >= safeR * safeR) continue;
      const baseA = (dx * dx + dy * dy > 4) ? Math.atan2(dy, dx) : 0;
      for (let ai = 0; ai < 8; ai++) {
        const ang = baseA + (Math.PI * 2 / 8) * ai;
        const pushD = safeR + rad + 18;
        const cx = dp.x + Math.cos(ang) * pushD;
        const cy = dp.y + Math.sin(ang) * pushD;
        if (typeof DungeonGen !== 'undefined') {
          const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, cx, cy, rad, rm, { clearance: 20 });
          if (DungeonGen.isPointWalkable(dg, this.dungeonState, sp.x, sp.y, rad, 14, rm, true) &&
              !this.isInDomainPortalSafeZone(sp.x, sp.y, safeR)) {
            return sp;
          }
        } else if (!this.isInDomainPortalSafeZone(cx, cy, safeR)) {
          return { x: cx, y: cy };
        }
      }
    }
    return null;
  },

  /** Hard-cap player/summon projectiles at MAX_PROJS (65): evict oldest secondary bullet first */
  addProj(pr) {
    if (!pr) return null;
    pr._seq = ++this._projSeq;
    const cap = this.MAX_PROJS || 65;
    if (this.projs.length >= cap) {
      let secIdx = -1, secSeq = Infinity;
      let oldIdx = 0, oldSeq = Infinity;
      for (let i = 0; i < this.projs.length; i++) {
        const cur = this.projs[i];
        const seq = cur._seq || 0;
        if (seq < oldSeq) { oldSeq = seq; oldIdx = i; }
        const isSecondary = (cur.hitKind === 'basic' || !!cur.fromRedPassive || !!cur.visualOnly || !cur.hitKind);
        if (isSecondary && seq < secSeq) { secSeq = seq; secIdx = i; }
      }
      const evictIdx = secIdx !== -1 ? secIdx : oldIdx;
      const evicted = this.projs[evictIdx];
      Pools.freeProj(evicted);
      Pools.swapPop(this.projs, evictIdx);
    }
    this.projs.push(pr);
    return pr;
  },

  /** Hard-cap AoE zones at MAX_ZONES (18): evict oldest minor trail/puddle zone first */
  addZone(z) {
    if (!z) return null;
    z._seq = ++this._zoneSeq;
    const cap = this.MAX_ZONES || 18;
    if (this.zones.length >= cap) {
      let minorIdx = -1, minorSeq = Infinity;
      let nonCritIdx = -1, nonCritSeq = Infinity;
      let oldIdx = 0, oldSeq = Infinity;
      for (let i = 0; i < this.zones.length; i++) {
        const cur = this.zones[i];
        const seq = cur._seq || 0;
        if (seq < oldSeq) { oldSeq = seq; oldIdx = i; }
        const isMinor = (cur.type === 'dash_trail' || cur.type === 'acid_puddle' || cur.type === 'corrosive_puddle' || cur.type === 'toxic_puddle' || cur.type === 'goblin_fire_patch' || cur.type === 'slime_puddle');
        if (isMinor && seq < minorSeq) { minorSeq = seq; minorIdx = i; }
        const isCritical = (cur.type === 'mega_laser' || cur.type === 'dragon_mother_lane' || cur.type === 'hydra_beam');
        if (!isCritical && seq < nonCritSeq) { nonCritSeq = seq; nonCritIdx = i; }
      }
      const evictIdx = minorIdx !== -1 ? minorIdx : (nonCritIdx !== -1 ? nonCritIdx : oldIdx);
      Pools.swapPop(this.zones, evictIdx);
    }
    this.zones.push(z);
    return z;
  },

  // Host monotonic integer netId generator & deterministic terrain seed
  nextNetId: 1,
  mapSeed: 1,
  pendingMapSeed: null,
  titleMotes: [],

  // Procedural Dungeon Maze & Multi-Floor Chapter State (Chapters 1..7)
  dungeon: null,
  dungeonState: null,
  currentFloor: 1,
  mazeCheckpoint: null,
  bossForeshadow: null,
  bossCutscene: null,
  bossUlt: null,

  p: null,
  currentMap: MAPS[0],
  enemies: [], summons: [], projs: [], eProjs: [], telegraphs: [],
  zones: [], loots: [], pickups: [], props: [],
  slashArcs: [], beams: [], weatherPts: [],
  mapNpcs: [], monolith: null, devilShrine: null, rescueState: null, riftState: null,
  activeEvent: null, activeBoss: null,
  BOSS_RESPAWN_SEC: 180,  // Boss spawns / respawns every 3 minutes (180s)
  bossWaitingRespawn: {}, // mapId -> true while waiting for 3-minute timer to finish
  bossReadyAutoSpawn: {}, // mapId -> true when 3-minute timer just completed
  mapElapsed: 0,
  _stalkerCheckAcc: 0,
  _stalkerPendingAmbush: null,
  stalkerDarknessActive: false,
  nearbyInteract: null,

  // Aetheria City, Sanctuary & Player Housing state
  hubSubZone: 'city', // 'city' | 'house' | 'sanctuary'
  remoteHostHousing: null,
  decorateMode: false,
  decorateTab: 'furniture',
  decorateTool: { mode: 'select', itemId: null, selectedUid: null, rot: 0, hoverGx: -1, hoverGy: -1 },
  villagers: [],

  allocNetId() {
    return this.nextNetId++;
  },

  seededRng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  ensureEntityNetIds() {
    for (const e of this.enemies) if (!e.netId) e.netId = this.allocNetId();
    for (const s of this.summons) if (!s.netId) s.netId = this.allocNetId();
    for (const pr of this.projs) if (!pr.netId) pr.netId = this.allocNetId();
    for (const ep of this.eProjs) if (!ep.netId) ep.netId = this.allocNetId();
    for (const l of this.loots) if (!l.netId) l.netId = this.allocNetId();
  },

  getBossCooldownSec(mapId) {
    if (typeof Account !== 'undefined' && Account.getBossRespawnRemainingSec) {
      return Account.getBossRespawnRemainingSec(typeof getBossRespawnKey === 'function' ? getBossRespawnKey(mapId) : `boss_ch${mapId}`);
    }
    const until = (Account.bossRespawnAt && Account.bossRespawnAt[mapId]) || 0;
    return Math.max(0, (until - Date.now()) / 1000);
  },

  getMiniBossCooldownSec(miniBossId = 'goblin_warlord') {
    let rem = (typeof Account !== 'undefined' && Account.getBossRespawnRemainingSec)
      ? Account.getBossRespawnRemainingSec(miniBossId)
      : 0;
    if (miniBossId === 'desert_stalker' && typeof Account !== 'undefined' && Account.lastStalkerAmbushAt > 0) {
      const ambushRem = Math.max(0, (Account.lastStalkerAmbushAt + MINIBOSS_RESPAWN_MS - Date.now()) / 1000);
      if (ambushRem > rem) rem = ambushRem;
    }
    return rem;
  },

  /** Predictive lead-aim helper so Boss & Mini-Boss skills intercept moving targets cleanly */
  leadPos(target, t) {
    if (!target) return { x: 0, y: 0 };
    const vx = Number.isFinite(target.vx) ? target.vx : 0;
    const vy = Number.isFinite(target.vy) ? target.vy : 0;
    return { x: target.x + vx * t * 0.65, y: target.y + vy * t * 0.65 };
  },
  coopPlayers: new Map(), // Host authoritative remote client hero entities
  portalVote: null,       // { targetMapId, count, total, countdown }

  initTitleMotes() {
    this.titleMotes = [];
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    for (let i = 0; i < 42; i++) {
      this.titleMotes.push({
        x: rand(0, w), y: rand(0, h),
        vx: rand(-14, 14), vy: -rand(16, 44),
        r: rand(2, 4.5), a: rand(0.25, 0.78),
        c: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#c084fc' : '#38bdf8'
      });
    }
  },

  renderTitleBackdrop(t, dt = 0.016) {
    const ctx = this.ctx;
    if (!ctx) return;
    const stepDt = Math.min(0.05, Math.max(0, dt || 0));
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    ctx.save();
    // Sanctuary courtyard pixel-art tile background (crisp nearest-neighbor)
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = MapPatterns[0] || '#2c2342';
    ctx.fillRect(0, 0, w, h);

    // Subtle animated sanctuary courtyard centerpiece (Waystone + 3 Chibi heroes gently breathing)
    const cx = w * 0.5, cy = h * 0.56;
    drawWaystone(ctx, cx, cy - 35, t);
    const activeId = Account.activeHeroId || 'kael';
    const companions = ['lyra', 'vesper', 'sylvan'].filter(id => id !== activeId).slice(0, 2);
    const hd = Account.heroes[activeId];
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    drawHeroVisual(ctx, companions[0], { x: cx - 175, y: cy + 55, time: t + 0.7, moving: false, facing: 1, dir: 'right', showWeapon: true, scale: 1.05 });
    drawHeroVisual(ctx, companions[1], { x: cx + 175, y: cy + 55, time: t + 1.4, moving: false, facing: -1, dir: 'left', showWeapon: true, scale: 1.05 });
    drawHeroVisual(ctx, activeId, {
      x: cx, y: cy + 78, time: t, moving: true, facing: 1, dir: 'down', showWeapon: true,
      weaponType: hd && hd.stats ? hd.stats.weaponType : getHeroDef(activeId).weaponType,
      weaponRarity: wep ? wep.rarity : 1, weaponSprite: wep ? wep.customSprite : null, scale: 1.28
    });

    // Floating mystical light motes (dt-scaled for 60Hz / 120Hz / 144Hz+ parity)
    for (const mt of this.titleMotes) {
      mt.x += mt.vx * stepDt; mt.y += mt.vy * stepDt;
      if (mt.y < -15) { mt.y = h + 15; mt.x = rand(0, w); }
      if (mt.x < -15) mt.x = w + 15; if (mt.x > w + 15) mt.x = -15;
      ctx.globalAlpha = mt.a * (0.65 + Math.sin(t * 3 + mt.x * 0.02) * 0.35);
      ctx.fillStyle = mt.c;
      ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Soft dark vignette for crisp title & button contrast (cached offscreen canvas!)
    const vig = (typeof GradientSpriteCache !== 'undefined') ? GradientSpriteCache.getTitleVignette() : null;
    if (vig) {
      ctx.drawImage(vig, 0, 0, w, h);
    } else {
      ctx.fillStyle = 'rgba(10, 7, 22, 0.72)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  },

  resolveDirFromVec(dx, dy, prevDir = 'down') {
    if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prevDir || 'down';
    if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  },

  async init() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.mini = document.getElementById('minimap');
    this.mCtx = this.mini.getContext('2d');
    this.port = document.getElementById('hudPortrait');
    this.pCtx = this.port.getContext('2d');

    this.resize();
    buildMapPatterns(this.ctx);
    this.initTitleMotes();
    if (!this._resizeBound) {
      this._resizeBound = true;
      window.addEventListener('resize', () => this.resize());
    }
    this.bindInputs();
    this.bindDropZone();

    Account.load();
    if (typeof MobileControls !== 'undefined') MobileControls.init();
    this.resize();
    if (typeof Pools !== 'undefined' && Pools.applyQuality && Account.getQualityCaps) {
      Pools.applyQuality(Account.getQualityCaps(), !!this.lowPerfThrottle);
    }
    UI.renderTitleScreen();
    UI.renderCharSelect();
    await SpriteMgr.init();
    UI.renderTitleScreen();

    // Auto-detect ?room=AETH-XXXX Co-op invite link -> 1-click Quick-Join Popup!
    const urlRoom = NetMgr.getAutoJoinRoomFromURL();
    if (urlRoom) {
      this._scheduleTimeout(() => UI.openInviteQuickJoin(urlRoom), 220);
    }

    this.lastTime = performance.now();
    this._fpsWinStart = this.lastTime;
    this._autoPerfWinStart = this.lastTime;
    this._fpsCapLastMs = this.lastTime;
    this.startGameLoop();
  },

  /** Strict singleton requestAnimationFrame launcher — guarantees ONLY ONE masterLoop ever runs! */
  startGameLoop() {
    if (this._loopRunning) return;
    if (this._rafId != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (!this._boundMasterLoop) {
      this._boundMasterLoop = (t) => this.masterLoop(t);
    }
    this._loopRunning = true;
    this._rafId = requestAnimationFrame(this._boundMasterLoop);
  },

  scheduleNextFrame() {
    if (this._rafId != null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
    }
    if (!this._boundMasterLoop) {
      this._boundMasterLoop = (t) => this.masterLoop(t);
    }
    this._loopRunning = true;
    this._rafId = requestAnimationFrame(this._boundMasterLoop);
  },

  _scheduleTimeout(fn, delayMs) {
    const id = setTimeout(() => {
      this._managedTimeouts.delete(id);
      fn();
    }, delayMs);
    this._managedTimeouts.add(id);
    return id;
  },

  _clearManagedTimers() {
    if (this._managedTimeouts && this._managedTimeouts.size > 0) {
      for (const id of this._managedTimeouts) clearTimeout(id);
      this._managedTimeouts.clear();
    }
    if (this._bannerTimeoutId != null) {
      clearTimeout(this._bannerTimeoutId);
      this._bannerTimeoutId = null;
    }
    if (typeof UI !== 'undefined') {
      if (UI.typeTimer) { clearInterval(UI.typeTimer); UI.typeTimer = null; }
      if (UI.activeCutscene && UI.activeCutscene.timer) {
        clearInterval(UI.activeCutscene.timer);
        UI.activeCutscene.timer = null;
      }
    }
  },

  _resetActorCombatStatuses(actor) {
    if (!actor) return;
    actor.vx = 0; actor.vy = 0;
    actor.downed = false; actor.downedTimer = 0; actor.reviveProg = 0;
    actor.rooted = 0; actor.slowed = 0; actor.stunned = 0;
    actor.poisoned = 0; actor.poisonStacks = 0; actor.poisonDps = 0; actor.poisonTick = 0;
    actor.fireSlow = 0; actor.slimeSlow = 0;
    actor.acidSlow = 0; actor.acidSlowAmt = 0;
    actor.corrosiveSlow = 0; actor.corrosiveSlowZoneT = 0;
    actor.boneFireSlow = 0;
    actor.playerBleed = 0; actor.playerBleedDmg = 0; actor.playerArmorBreak = 0;
    actor.sandstormBlind = 0; actor.sandstormBurn = 0; actor.sandstormImmune = 0;
    actor.quicksandSlow = 0; actor.quicksandAccum = 0;
    actor.hazardSlow = false; actor.onIce = false;
    actor.hitFlash = 0; actor.swing = 0; actor.swingTimer = 0; actor.isAttacking = false;
    actor.dashT = 0;
    if (Array.isArray(actor.ghosts)) actor.ghosts.length = 0;
  },

  /**
   * Centralized Map & Boss State Cleanup — MUST be called on every respawn / map transition!
   * Clears all pending timers, empties every temporary entity array in-place, hides Boss HUD,
   * resets player debuffs, and clears dungeon chunk caches while PRESERVING Hub City caches!
   */
  cleanupCurrentMap(opts = {}) {
    this._clearManagedTimers();
    if (this.isAutoWalking && this.cancelAutoWalk) this.cancelAutoWalk();
    if (Array.isArray(this.autoWalkPath)) this.autoWalkPath.length = 0;
    this.isAutoWalking = false;

    // Recycle projectiles safely (Pools.free* guards against double-free!)
    if (Array.isArray(this.projs)) {
      for (let i = 0; i < this.projs.length; i++) Pools.freeProj(this.projs[i]);
      this.projs.length = 0;
    } else {
      this.projs = [];
    }
    if (Array.isArray(this.eProjs)) {
      for (let i = 0; i < this.eProjs.length; i++) Pools.freeEProj(this.eProjs[i]);
      this.eProjs.length = 0;
    } else {
      this.eProjs = [];
    }

    // Empty all transient entity/VFX arrays in-place (zero retained references from boss fight!)
    const clearArr = (k) => { if (Array.isArray(this[k])) this[k].length = 0; else this[k] = []; };
    clearArr('enemies');
    clearArr('summons');
    clearArr('telegraphs');
    clearArr('zones');
    clearArr('slashArcs');
    clearArr('beams');
    clearArr('loots');
    clearArr('pickups');
    clearArr('props');
    clearArr('mapNpcs');
    clearArr('villagers');
    clearArr('roomPacks');

    if (typeof Pools !== 'undefined' && Pools.clear) Pools.clear();
    if (typeof SpatialGrid !== 'undefined' && SpatialGrid.rebuild) SpatialGrid.rebuild(null);

    // Clear all Boss / Event / Camera FX state
    this.activeBoss = null;
    this.activeEvent = null;
    this.bossForeshadow = null;
    this.bossCutscene = null;
    this.bossUlt = null;
    this.monolith = null;
    this.devilShrine = null;
    this.rescueState = null;
    this.stalkerDarknessActive = false;
    this._stalkerPendingAmbush = null;
    this._stalkerCheckAcc = 0;
    this.nearbyInteract = null;
    this.portalVote = null;
    this.hitstop = 0;
    this.shake = 0;
    this._packCheckT = 0;
    this._riftSpawnCd = 0;
    this._deadFrameRendered = false;
    if (!opts.keepTransitionFlag) this.transitioning = false;
    if (!opts.keepCheckpoint) this.mazeCheckpoint = null;

    // Reset Auto-FPS throttle streaks cleanly so Hub City always runs at full native FPS!
    this._lowFpsStreakSec = 0;
    this._highFpsStreakSec = 0;
    if (this.lowPerfThrottle) this.setLowPerfThrottle(false);

    // Clear dungeon-only offscreen caches (KEEP CityHousingRenderer Hub City caches intact for instant reuse!)
    if (typeof MapChunkCache !== 'undefined' && MapChunkCache.clear) MapChunkCache.clear();
    if (typeof WallRowCache !== 'undefined' && WallRowCache.clear) WallRowCache.clear();
    if (NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.clearMapEntities) {
      NetInterpolator.clearMapEntities();
    }

    // Hide all Boss / Lockdown / Banner DOM elements cleanly
    if (typeof document !== 'undefined' && document.getElementById) {
      const hideIds = ['hudBoss', 'bossArenaWarning', 'bossThreatBanner', 'bossAwakenBanner', 'hudLockdownBanner', 'hudBossRespawn'];
      for (let i = 0; i < hideIds.length; i++) {
        const el = document.getElementById(hideIds[i]);
        if (el) el.classList.add('hidden');
      }
      const fade = document.getElementById('mapFadeOverlay');
      if (fade && !opts.keepTransitionFlag) fade.style.opacity = '0';
    }
    this.setLetterbox(false);
    if (typeof UI !== 'undefined' && UI.resetHudCache) UI.resetHudCache();

    // Reset player & teammate debuffs/hit-flash
    if (opts.resetPlayers !== false) {
      this._resetActorCombatStatuses(this.p);
      if (this.coopPlayers && this.coopPlayers.size > 0) {
        for (const cp of this.coopPlayers.values()) this._resetActorCombatStatuses(cp);
      }
    }
  },

  resize() {
    if (!this.canvas || !this.ctx) return;
    const isMobile = (typeof isMobileDevice === 'function')
      ? isMobileDevice()
      : ((typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) || window.innerWidth <= 900);
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : null;
    const defaultCap = isMobile ? 1.35 : 1.75;
    const maxDpr = caps ? caps.maxDpr : defaultCap;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (this.ctx.setTransform) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  bindInputs() {
    if (this._inputsBound) return;
    this._inputsBound = true;
    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Enter' && e.target.id === 'chatInput') { e.preventDefault(); UI.submitChat(); }
        if (e.key === 'Escape' && e.target.id === 'chatInput') UI.toggleChatBar(false);
        return;
      }
      const k = e.key.toLowerCase();
      Input.keys[k] = true;
      if (this.isAutoWalking && (k === 'w' || k === 'a' || k === 's' || k === 'd' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ' || k === 'shift' || k === 'j' || k === 'q' || k === 'e' || k === 'r')) {
        this.cancelAutoWalk();
      }
      if (k === 'escape') {
        const pw = document.getElementById('pingWheel');
        if (pw && !pw.classList.contains('hidden')) { pw.classList.add('hidden'); return; }
        if (this.state === 'DIALOGUE') UI.closeDialogue();
        else if (this.state === 'MODAL') UI.closeModal();
        else if (this.state === 'SELECT') this.returnToTitle();
        else if (this.state === 'PLAYING' && this.decorateMode && typeof UI !== 'undefined' && UI.toggleDecorateMode) UI.toggleDecorateMode(false);
        else if (this.state === 'PLAYING') UI.openPause();
        return;
      }
      if (this.state === 'DIALOGUE' && (k === ' ' || k === 'enter' || k === 'f')) {
        if (typeof UI !== 'undefined' && UI.activeCutscene) UI.advanceCutscene();
        else UI.skipTypewriter();
        return;
      }
      if (this.state !== 'PLAYING') return;
      if (k === 'enter') { e.preventDefault(); UI.toggleChatBar(); return; }
      if (k === 't') {
        e.preventDefault();
        const resetKey = this.getNearbyResettableBossKey ? this.getNearbyResettableBossKey() : null;
        if (resetKey && Account.getMaterialCount && Account.getMaterialCount('boss_reset_token') > 0) {
          this.tryUseBossResetToken(resetKey);
        } else {
          UI.togglePingWheel();
        }
        return;
      }
      if (k === 'f') { if (NetMgr.isClient()) NetMgr.queueClientAction('f'); this.triggerInteract(); }
      else if (k === 'j') {
        if (!e.repeat) this.onManualAttackPress();
      }
      else if (k === ' ' || k === 'shift') { e.preventDefault(); this.tryDash(); }
      else if (k === 'q') { this.castSkill('Q'); }
      else if (k === 'e') { this.castSkill('E'); }
      else if (k === 'r') { this.castSkill('R'); }
      else if (k === 'h') this.useAlchemyPotion('potion_hp');
      else if (k === '1') this.useAlchemyPotion('potion_hp');
      else if (k === '2') this.useAlchemyPotion('potion_mp');
      else if (k === '3') this.useAlchemyPotion('potion_patk');
      else if (k === '4') this.useAlchemyPotion('potion_matk');
      else if (k === '5') this.useAlchemyPotion('potion_aspd');
      else if (k === '6') this.useOasisElixir();
      else if (k === 'i' || k === 'b' || k === 'c') UI.openInventory(Account.activeHeroId);
      else if (k === 'k') UI.openSkillTreeModal(Account.activeHeroId);
      else if (k === 'v') UI.openBestiaryModal();
      else if (k === 'l') UI.openQuestModal();
      else if (k === 'm') UI.openMapModal();
    });
    window.addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0; });
    this.canvas.addEventListener('mousemove', e => {
      Input.mx = e.clientX; Input.my = e.clientY;
      if (this.decorateMode && this.currentMap && this.currentMap.isHub && this.hubSubZone === 'house') {
        this.updateDecorateHoverFromScreen(e.clientX, e.clientY);
      }
    });
    this.canvas.addEventListener('mousedown', e => {
      if (this.state !== 'PLAYING') return;
      if (this.decorateMode && this.currentMap && this.currentMap.isHub && this.hubSubZone === 'house') {
        if (e.button === 0) {
          this.handleHouseDecoratePointer(e.clientX, e.clientY);
        } else if (e.button === 2) {
          if (this.decorateTool.mode === 'place') this.decorateTool.rot = (this.decorateTool.rot + 1) & 3;
          else if (this.decorateTool.selectedUid && typeof UI !== 'undefined' && UI.rotateSelectedFurniture) UI.rotateSelectedFurniture();
        }
        return;
      }
      if (e.button === 0) {
        Input.atk = true;
        this.onManualAttackPress();
      }
    });
    this.canvas.addEventListener('contextmenu', e => {
      if (this.decorateMode && this.hubSubZone === 'house') e.preventDefault();
    });
    this.canvas.addEventListener('touchstart', e => {
      if (this.state === 'PLAYING' && this.decorateMode && this.currentMap && this.currentMap.isHub && this.hubSubZone === 'house') {
        const t0 = e.changedTouches && e.changedTouches[0];
        if (t0) {
          e.preventDefault();
          this.handleHouseDecoratePointer(t0.clientX, t0.clientY);
        }
      }
    }, { passive: false });
    window.addEventListener('mouseup', () => { Input.atk = false; });
    this.mini.addEventListener('click', () => {
      if (this.state !== 'PLAYING') return;
      if (typeof MobileControls !== 'undefined' && (MobileControls.isActive() || MobileControls.isCompactScreen())) {
        MobileControls.toggleMinimapExpand();
      } else {
        UI.openMapModal();
      }
    });
  },

  onManualAttackPress() {
    if (this.isAutoWalking) this.cancelAutoWalk();
    if (this.state !== 'PLAYING' || !this.p || this.p.downed) return;
    if (this.bossCutscene) return;
    const aim = this.getAim();
    if (NetMgr.isClient()) {
      NetMgr.sendClientAction({ type: 'ATK', aim });
      if (this.p.attackCd <= 0) this.performAttack(this.p, aim, true);
    } else if (this.p.attackCd <= 0) {
      this.performAttack(this.p, aim, false);
    }
  },

  initTouchJoystick() {
    if (typeof MobileControls !== 'undefined') MobileControls.init();
  },

  bindDropZone() {
    if (this._dropZoneBound) return;
    const dz = document.getElementById('spriteDropZone');
    const scr = document.getElementById('charSelectScreen');
    if (!dz || !scr) return;
    this._dropZoneBound = true;
    ['dragenter', 'dragover'].forEach(ev => scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drop-active'); }));
    ['dragleave', 'drop'].forEach(ev => scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drop-active'); }));
    scr.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) SpriteMgr.handleFiles(e.dataTransfer.files, null); });
  },

  /* ==================== INSTANCED 7-MAP & MULTI-FLOOR CHAPTER SYSTEM ==================== */
  enterChapter(chapterId, fromHostSync = false, forcedSeed = null, targetFloor = 1) {
    return this.teleportToMap(chapterId, fromHostSync, forcedSeed, targetFloor);
  },

  advanceChapterFloor(nextFloor) {
    if (!this.currentMap || this.currentMap.isHub || this.currentMap.isRift) return false;
    const maxFloors = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(this.currentMap.id) : 1;
    const f = clamp(Math.floor(Number(nextFloor) || 1), 1, maxFloors);
    return this.teleportToMap(this.currentMap.id, false, null, f);
  },

  teleportToMap(mapId, fromHostSync = false, forcedSeed = null, targetFloor = 1) {
    if (this.transitioning) return false;
    if (this.isAutoWalking) this.cancelAutoWalk();
    const id = Number(mapId);
    if (!fromHostSync && !Account.isMapUnlocked(id)) {
      const mDef = getMapDef(id);
      const prev = id > 1 ? getMapDef(id - 1) : null;
      UI.toast(`🔒 Hạ gục ${prev ? prev.bossName : 'Boss trước'} để mở khóa ${mDef ? mDef.name : 'Chương này'}!`, 'text-rose-400');
      return false;
    }
    if (NetMgr.isClient() && !fromHostSync) {
      const mDef = getMapDef(id);
      NetMgr.requestMapChange(id);
      UI.toast(`🗺️ Đã gửi yêu cầu chuyển tới ${mDef.name} cho Chủ phòng! (Chủ phòng bấm [M] hoặc đi qua Cổng để đưa cả đội đi)`, 'text-sky-300');
      return false;
    }
    const maxFl = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(id) : 1;
    const resolvedFloor = clamp(Math.floor(Number(targetFloor) || 1), 1, maxFl);
    const nextSeed = forcedSeed || (((Date.now() & 0xfffff) ^ (id * 7919) ^ (resolvedFloor * 131)) >>> 0) || 1;
    if (NetMgr.isHost()) {
      NetMgr.emitChangeMap(id, nextSeed, resolvedFloor);
      this.portalVote = null;
    }
    this.suspendedMazeState = null;
    this.transitioning = true;
    SFX.play('portal');
    const fade = document.getElementById('mapFadeOverlay');
    if (fade) fade.style.opacity = '1';
    this._scheduleTimeout(() => {
      this.loadMapInstance(id, true, nextSeed, resolvedFloor, { keepTransitionFlag: true });
      if (fade) fade.style.opacity = '0';
      this._scheduleTimeout(() => { this.transitioning = false; }, 400);
    }, 400);
    return true;
  },

  loadMapInstance(mapId, showBanner = true, forcedSeed = null, targetFloor = 1, loadOpts = {}) {
    this.cleanupCurrentMap({ keepTransitionFlag: !!loadOpts.keepTransitionFlag, resetPlayers: true });
    const baseMap = getMapDef(mapId);
    const maxFl = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(baseMap.id) : 1;
    const resolvedFloor = (!baseMap.isHub && !baseMap.isRift) ? clamp(Math.floor(Number(targetFloor) || 1), 1, maxFl) : 1;
    this.currentFloor = resolvedFloor;
    this.mapSeed = forcedSeed || this.pendingMapSeed || (((Date.now() & 0xfffff) ^ (baseMap.id * 7919) ^ (resolvedFloor * 131)) >>> 0) || 1;
    this.pendingMapSeed = null;
    const rng = this.seededRng(this.mapSeed);
    const sRand = (a, b) => a + rng() * (b - a);

    // Procedural Dungeon Maze / Multi-Floor Chapter Engine for Chapters I..VII (keeps Hub=0 and Endless Rift=8 unchanged!)
    if (!baseMap.isHub && !baseMap.isRift && typeof DungeonGen !== 'undefined') {
      const dg = DungeonGen.generate(baseMap.id, this.mapSeed, resolvedFloor);
      this.dungeon = dg;
      const isFinalMultiFloor = (dg.totalFloors > 1 && dg.floor >= dg.totalFloors);
      this.dungeonState = {
        floor: dg.floor || 1,
        totalFloors: dg.totalFloors || 1,
        layout: dg.layout || 'STANDARD',
        bossSpawned: false,
        bossDefeated: false,
        floorCleared: false,
        floorSubBossSpawned: false,
        floorSubBossDefeated: false,
        floorExitUnlocked: false,
        floorPortalGrace: 0.65,
        drumsDestroyed: 0,
        drumsTotal: (dg.warDrums && dg.warDrums.length) || 0,
        shardsCollected: 0,
        shardsTotal: (dg.patrolShards && dg.patrolShards.length) || 0,
        discoveredRooms: { [dg.entRoom.id]: true },
        brokenSeals: isFinalMultiFloor ? [true, true, true] : [false, false, false],
        openedSecretWalls: {},
        lockedRooms: {},
        lockedRoomMobs: {},
        lockdownWave: {},
        clearedLockdowns: {},
        shortcutOpened: false,
        bossRitualState: 'idle',
        arenaPillars: [true, true, true, true],
        pillarCracked: [false, false, false, false],
        campfireLit: false,
        claimedSteles: {},
        openedChests: {},
        iceCrystalsHp: dg.iceCrystals.map(c => c.maxHp),
        goblinCampState: 'idle',
        goblinCampGuardsSpawned: false,
        goblinCampGuardIds: [],
        hydraDenState: 'idle',
        hydraGuardsSpawned: false,
        scorpionDenState: 'idle',
        scorpionGuardsSpawned: false,
        boneGraveyardState: 'idle',
        stalkerState: 'idle',
        ch1Puzzle: dg.ch1Puzzle ? {
          solved: !!(Account.isForestRunesSolved && Account.isForestRunesSolved()),
          chestOpened: !!(Account.isForestRunesSolved && Account.isForestRunesSolved()),
          progress: (Account.isForestRunesSolved && Account.isForestRunesSolved()) ? ['moon', 'sun', 'eclipse'] : [],
          fails: (Account.storyProgress && Account.storyProgress.puzzles && Account.storyProgress.puzzles.forestRunesFails) || 0,
          flashFailT: 0,
          pillarCd: { moon: 0, sun: 0, eclipse: 0 }
        } : null,
        ch2Seals: {
          h: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.hydra),
          s: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.scorpion),
          u: Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : false
        }
      };
      this.ch2GuideTimer = 0;
      this.currentMap = {
        ...baseMap,
        floor: dg.floor || 1,
        totalFloors: dg.totalFloors || 1,
        layout: dg.layout || 'STANDARD',
        w: dg.w, h: dg.h, border: dg.border,
        spawn: dg.spawn,
        returnPortal: dg.returnPortal,
        bossPos: dg.bossPos,
        groundDecals: dg.groundDecals || [],
        nextPortal: dg.nextPortal
          ? { ...dg.nextPortal }
          : (baseMap.nextPortal && dg.nextPortalPos ? { ...baseMap.nextPortal, x: dg.nextPortalPos.x, y: dg.nextPortalPos.y } : null)
      };
    } else {
      this.dungeon = null;
      this.dungeonState = null;
      this.currentMap = baseMap.isHub
        ? { ...baseMap, groundDecals: (typeof CITY_LAYOUT !== 'undefined' && CITY_LAYOUT.groundDecals) ? CITY_LAYOUT.groundDecals : [] }
        : baseMap;
    }

    const m = this.currentMap;
    Account.currentMapId = m.id;
    SFX.setTrack(m.id);

    // State & transient arrays already cleaned by cleanupCurrentMap() at top of loadMapInstance!
    const initZoom = m.isHub ? this.getDesiredHubZoom('city') : 1.0;
    this.camZoom = initZoom;
    this.targetCamZoom = initZoom;
    this._minimapLastTime = -1;
    this.eventTimer = 28;
    this.mapElapsed = 0;

    // Endless Rift initialization (Map 7): Full-Clear All Monsters + Mandatory Surprise Event + Guardian!
    if (m.isRift && !NetMgr.isClient()) {
      const nextFloor = (this.riftState && this.riftState.advanceTo) ? this.riftState.advanceTo : Math.max(1, (Account.maxRiftFloor || 0) + 1);
      const coopScale = this.getCoopScaling();
      const totalMobs = Math.round((28 + Math.min(48, nextFloor * 5)) * coopScale.mobCountMult);
      const surprisePool = ['laser_monolith', 'void_crystals', 'mimic_ambush', 'blood_frenzy'];
      const surpriseKind = surprisePool[(nextFloor - 1 + randInt(0, 3)) % surprisePool.length];
      const surpriseLabels = {
        laser_monolith: '⛓️ Bẫy Phong Ấn Lazer (18s)',
        void_crystals: '☄️ Bão 3 Tinh Thể Hư Không',
        mimic_ambush: '🧰 Phục Kích Vua Mimic & Đoàn Goblin',
        blood_frenzy: '🩸 Lời Nguyền Huyết Nguyệt Song Lang'
      };
      this.riftState = {
        floor: nextFloor,
        totalMobs,
        spawnedMobs: 0,
        killedMobs: 0,
        timer: 180,
        surpriseKind,
        surpriseName: surpriseLabels[surpriseKind],
        surpriseTriggered: false,
        surpriseCleared: false,
        guardianSpawned: false,
        guardianKilled: false,
        nextPortalOpen: false,
        advanceTo: null
      };
    } else {
      this.riftState = null;
    }
    this.domainState = null;

    if (this.p) {
      const pPos = this.dungeon
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, m.spawn.x, m.spawn.y, this.p.r || 18, this.dungeon.entRoom)
        : { x: m.spawn.x, y: m.spawn.y };
      this.p.x = pPos.x;
      this.p.y = pPos.y;
      this.p.lastSafeX = pPos.x;
      this.p.lastSafeY = pPos.y;
      this.p.vx = 0; this.p.vy = 0;
      this.p.downed = false; this.p.downedTimer = 0; this.p.reviveProg = 0;
      this.p.artReviveUsed = false;
      this.p.artAutoShieldCd = 0;
      this.p.artRegenTimer = 0;
      this.p.sandstormBlind = 0; this.p.sandstormBurn = 0; this.p.sandstormImmune = 0;
      this.p.quicksandSlow = 0; this.p.quicksandAccum = 0;
      this.p.corrosiveSlow = 0; this.p.corrosiveSlowZoneT = 0;
      this.p.boneFireSlow = 0; this.p.playerBleed = 0; this.p.playerArmorBreak = 0;
      const pStInit = this.getActorStats(this.p);
      if (!m.isHub && pStInit && pStInit.artFlags && pStInit.artFlags.startShieldPct > 0) {
        this.grantActorShield(this.p, pStInit.maxHp * (pStInit.artFlags.startShieldPct / 100));
      }
      this.camX = pPos.x;
      this.camY = pPos.y;
      this.p.iFrame = 1.0;
    }
    // Reposition all Host Co-op teammates to safe walkable coordinates
    for (const cp of this.coopPlayers.values()) {
      const sPos = this.dungeon
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, m.spawn.x + rand(-40, 40), m.spawn.y + rand(-40, 40), 18, this.dungeon.entRoom)
        : { x: m.spawn.x + rand(-48, 48), y: m.spawn.y + rand(-48, 48) };
      cp.x = sPos.x; cp.y = sPos.y;
      cp.lastSafeX = sPos.x; cp.lastSafeY = sPos.y;
      cp.vx = 0; cp.vy = 0;
      cp.downed = false; cp.downedTimer = 0; cp.reviveProg = 0;
      cp.artReviveUsed = false;
      cp.artAutoShieldCd = 0;
      cp.artRegenTimer = 0;
      cp.sandstormBlind = 0; cp.sandstormBurn = 0; cp.sandstormImmune = 0;
      cp.quicksandSlow = 0; cp.quicksandAccum = 0;
      cp.corrosiveSlow = 0; cp.corrosiveSlowZoneT = 0;
      cp.boneFireSlow = 0; cp.playerBleed = 0; cp.playerArmorBreak = 0;
      if (m.isHub) cp.hp = cp.maxHp;
      else if (cp.stats && cp.stats.artFlags && cp.stats.artFlags.startShieldPct > 0) {
        this.grantActorShield(cp, (cp.maxHp || 200) * (cp.stats.artFlags.startShieldPct / 100));
      }
    }

    // Build Map-Specific Props & NPCs (deterministic seeded props + safe spawn check!)
    this.props = [];
    this.mapNpcs = [];
    this.decorateMode = false;
    this.hubSubZone = 'city';
    if (m.isHub) {
      this.mapNpcs.push(
        { ...NPCS.eldrin, x: NPCS.eldrin.x, y: NPCS.eldrin.y },
        { ...NPCS.borin, x: NPCS.borin.x, y: NPCS.borin.y },
        { ...NPCS.seraphina, x: NPCS.seraphina.x, y: NPCS.seraphina.y },
        { ...NPCS.carpenter, x: NPCS.carpenter.x, y: NPCS.carpenter.y }
      );
      this.syncStoryEntitiesForMap();
      this.initCityVillagers();
      if (NetMgr.isHost() && NetMgr.emitHubSubZone) {
        NetMgr.emitHubSubZone('city', null);
      }
    } else if (this.dungeon) {
      const dg = this.dungeon;
      this.dungeonVerified = DungeonGen.verifyDungeonSpawns(dg, this.dungeonState);
      if (!(dg.totalFloors > 1) && !(dg.floorProps && dg.floorProps.length > 0)) {
        for (const rm of dg.rooms) {
          if (rm.type === 'boss' || rm.type === 'hazard' || rm.type === 'goblin_camp' || rm.type === 'hydra_den' || rm.type === 'scorpion_den' || rm.type === 'domain_alcove' || rm.roomTag === 'DOMAIN_PORTAL') continue;
          for (let k = 0; k < 3; k++) {
            const px = rm.x + 65 + rng() * (rm.w - 130);
            const py = rm.y + 65 + rng() * (rm.h - 130);
            if (dist(px, py, rm.cx, rm.cy) < 120 || this.isInDomainPortalSafeZone(px, py, 140)) continue;
            const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, px, py, 16, rm, { rng });
            const type = m.id === 1 ? (k % 2 === 0 ? 'tree' : 'rock')
              : m.id === 2 ? (k % 2 === 0 ? 'mushroom' : 'tree')
              : m.id === 3 ? (k % 2 === 0 ? 'cactus' : 'rock')
              : m.id === 4 ? (k % 2 === 0 ? 'sea_brazier' : 'rock')
              : m.id === 6 ? (k % 2 === 0 ? 'pinetree' : 'rock')
              : m.id === 7 ? 'crystal' : 'rock';
            this.props.push({ x: sp.x, y: sp.y, type });
          }
        }
      }
      if (m.id === 1 && !m.isDomain) this.syncStoryEntitiesForMap();
      if (dg.monolithPos) {
        this.monolith = { x: dg.monolithPos.x, y: dg.monolithPos.y, radius: 380, triggered: false, active: false, done: false, timer: 45, wave: 0, laserAngle: 0 };
      }
      if (dg.shrinePos) {
        this.devilShrine = { x: dg.shrinePos.x, y: dg.shrinePos.y, used: false };
      }
      if (dg.shadeRoomPos) {
        const shP = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, dg.shadeRoomPos.x, dg.shadeRoomPos.y, 18);
        this.mapNpcs.push({ ...NPCS.shade, x: shP.x, y: shP.y });
      }
      let kRm = null;
      if (dg.knightPos) {
        const kx = dg.knightPos.x, ky = dg.knightPos.y;
        kRm = DungeonGen.findRoomAt(dg, kx, ky);
        this.rescueState = { x: kx, y: ky, rescued: false, talked: false, ambushIds: [] };
        this.mapNpcs.push({ ...NPCS.knight, x: kx, y: ky, isRescue: true });
        if (!NetMgr.isClient()) {
          const rescueSquad = this.buildSquadComposition(m.id, 8, { forceElite: Math.random() < SQUAD_ELITE_CHANCE });
          for (let i = 0; i < rescueSquad.length; i++) {
            const sq = rescueSquad[i];
            const a = (Math.PI * 2 / rescueSquad.length) * i;
            const lv = m.lvMin + (Account.worldTier - 1) * 14;
            const distR = sq.role === 'back' ? 112 : 76;
            const mp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, kx + Math.cos(a) * distR, ky + Math.sin(a) * distR, 18, kRm);
            const safeMp = this.findSafePosOutsidePortalBuffer(mp.x, mp.y, 18, kRm, 220);
            if (!safeMp) continue;
            const ambMob = this.createMonster(sq.mType, lv, safeMp.x, safeMp.y, { mapId: m.id, isElite: sq.isElite, squadRole: sq.role });
            this.rescueState.ambushIds.push(ambMob.id);
            this.enemies.push(ambMob);
          }
        }
      }
      if (!NetMgr.isClient()) {
        if (dg.totalFloors > 1) {
          this.populateMultiFloorChapterEntities(dg, rng);
        } else {
          this.initRoomPacks(rng, kRm ? kRm.id : -1);
        }
      }
      if (NetMgr.isHost() && NetMgr.emitDungeonState) {
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
    } else {
      // Endless Rift (Map 8) or non-dungeon open map fallback
      for (let i = 0; i < 64; i++) {
        const px = sRand(m.border + 90, m.w - m.border - 90);
        const py = sRand(m.border + 90, m.h - m.border - 90);
        if (dist(px, py, m.spawn.x, m.spawn.y) < 320) continue;
        this.props.push({ x: px, y: py, type: 'crystal' });
      }
      if (!m.isRift && !NetMgr.isClient()) {
        this.initRoomPacks(rng, -1);
      }
    }

    this.initWeatherParticles(m);
    if (showBanner) this.showChapterBanner(m);

    const btnHub = document.getElementById('btnReturnHub');
    if (btnHub) btnHub.classList.toggle('hidden', m.isHub);
    if (NetMgr.isClient() && NetMgr.notifyMapReady) NetMgr.notifyMapReady(m.id);
    if (typeof UI !== 'undefined' && UI.updateOnboardingGuide) UI.updateOnboardingGuide();
    if (typeof UI !== 'undefined' && UI.updateHousingHUD) UI.updateHousingHUD();
    Account.save(false);
  },

  /* ==================== MULTI-FLOOR CHAPTER ENTITY POPULATOR (CH.I FLOORS 1/2/3) ==================== */
  populateMultiFloorChapterEntities(dg, rng) {
    if (!dg || dg.mapId !== 1) return;
    const m = this.currentMap;
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const coopScale = this.getCoopScaling();

    if (dg.floor === 1) {
      // Floor 1/3: Trại Rào Gỗ Ngoại Ô — Goblin guard squads around both War Drums + meadow Slimes
      const lv = Math.max(m.lvMin + 1, 4 + (Account.worldTier - 1) * 14);
      const drumOffsets = [[-95, -50], [95, -50], [-85, 65], [85, 65]];
      for (const wd of (dg.warDrums || [])) {
        const rm = dg.rooms && dg.rooms[wd.roomId];
        for (let gi = 0; gi < drumOffsets.length; gi++) {
          const mType = gi < 2 ? 'goblin_club' : 'goblin_archer';
          const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, wd.x + drumOffsets[gi][0], wd.y + drumOffsets[gi][1], 18, rm, { clearance: 18 });
          const mob = this.createMonster(mType, lv, sp.x, sp.y, {
            mapId: 1, ownerRoomId: wd.roomId, roomGuard: true, wtM, coopScale
          });
          mob.drumCampId = wd.id;
          this.enemies.push(mob);
        }
      }
      // Small roaming slime packs along trails (well clear of Clearing 0 safe zone)
      const meadowSpawns = [
        { x: 1080, y: 760, rmId: 1, mType: 'slime_grass' },
        { x: 1120, y: 1470, rmId: 2, mType: 'slime_grass' },
        { x: 2220, y: 1020, rmId: 4, mType: 'goblin_club' },
        { x: 2260, y: 1240, rmId: 4, mType: 'goblin_archer' }
      ];
      for (const ms of meadowSpawns) {
        const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, ms.x, ms.y, 18, null, { clearance: 18 });
        this.enemies.push(this.createMonster(ms.mType, lv, sp.x, sp.y, {
          mapId: 1, ownerRoomId: ms.rmId, roomGuard: true, wtM, coopScale
        }));
      }
      UI.toast('🌿 Tầng 1/3: Gặp Bác Ba Tiều Phu & phá 2 Trống Chiến Goblin của quân Ma Vương!', 'text-emerald-300');
    } else if (dg.floor === 2) {
      // Floor 2/3: Phế Tích Đội Tuần Tra — 3 Patrol Shard Elite packs + Crossroads corrupted slimes
      const lv = Math.max(m.lvMin + 5, 10 + (Account.worldTier - 1) * 15);
      // Crossroads patrol
      const crossSpawns = [
        { x: 1180, y: 1200, mType: 'slime_toxic' },
        { x: 1340, y: 1360, mType: 'slime_toxic' },
        { x: 1360, y: 1200, mType: 'goblin_archer' }
      ];
      for (const cs of crossSpawns) {
        const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, cs.x, cs.y, 18, dg.rooms[1], { clearance: 18 });
        this.enemies.push(this.createMonster(cs.mType, lv, sp.x, sp.y, { mapId: 1, ownerRoomId: 1, roomGuard: true, wtM, coopScale }));
      }
      // 3 Ruined Wings guarding the 3 Mảnh Ấn Tuần Tra
      for (const sh of (dg.patrolShards || [])) {
        const rm = dg.rooms && dg.rooms[sh.roomId];
        const elitePos = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, sh.x + 65, sh.y, 20, rm, { clearance: 18 });
        const eliteMob = this.createMonster('slime_toxic', lv + 1, elitePos.x, elitePos.y, {
          mapId: 1, ownerRoomId: sh.roomId, roomGuard: true, isElite: true, wtM, coopScale
        });
        eliteMob.patrolShardId = sh.id;
        sh.eliteId = eliteMob.id;
        sh.guardianSpawned = true;
        this.enemies.push(eliteMob);

        const gOffsets = [[-75, -45], [-75, 55]];
        for (let gi = 0; gi < gOffsets.length; gi++) {
          const gPos = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, sh.x + gOffsets[gi][0], sh.y + gOffsets[gi][1], 18, rm, { clearance: 18 });
          this.enemies.push(this.createMonster(gi === 0 ? 'slime_toxic' : 'goblin_archer', lv, gPos.x, gPos.y, {
            mapId: 1, ownerRoomId: sh.roomId, roomGuard: true, wtM, coopScale
          }));
        }
      }
      UI.toast('🏚️ Tầng 2/3: Gặp Kỵ Sĩ Lạc Lối & thu hồi 3 Mảnh Ấn Tuần Tra (cẩn thận vũng nhớt tím)!', 'text-purple-300');
    } else if (dg.floor === 3) {
      UI.toast('👑 Tầng 3/3: Thung Lũng Vương Miện — Tiến lên Bệ Vương Miện bấm [F] quyết chiến Vua Slime!', 'text-amber-300');
    }
  },

  /** Single source of truth for current floor config (maps[id].floors[floor-1]) */
  getCurrentFloorConfig() {
    const m = this.currentMap;
    if (!m || m.isHub || m.isRift || m.isDomain) return null;
    const fl = (this.dungeon && this.dungeon.floor) || this.currentFloor || 1;
    return (typeof getChapterFloorDef === 'function') ? getChapterFloorDef(m.id, fl) : null;
  },

  /** Single source of truth: returns true ONLY for the active Floor Boss (NEVER summoned minions/splits!) */
  isEntityCurrentFloorBoss(e) {
    if (!e || !e.isBoss || e.isEventBoss || e.isRiftGuardian || e.mType === 'mimic' || e.mType === 'bloodwolf') return false;
    const dg = this.dungeon, m = this.currentMap;
    if (!m || m.isHub || m.isRift || m.isDomain) return false;
    const curCh = m.id;
    const curFl = (dg && dg.floor) || this.currentFloor || 1;
    if (e.isFloorBoss === true) {
      if (e.bossChapter != null && e.bossChapter !== curCh) return false;
      if (e.bossFloor != null && e.bossFloor !== curFl) return false;
      return true;
    }
    const fCfg = this.getCurrentFloorConfig();
    const expectedBossId = fCfg && (fCfg.bossId || fCfg.subBossId);
    if (expectedBossId && e.bossId && e.bossId === expectedBossId) return true;
    return false;
  },

  /** Unlock current floor's exit portal immediately when Floor Boss dies (also invoked by failsafe!) */
  unlockFloorAfterBossDefeat(defeatedBoss = null) {
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    if (!dg || !ds || !m) return false;
    const portalAlreadyOpen = dg.floorExitPortal ? (!!dg.floorExitPortal.unlocked && dg.floorExitPortal.locked !== true) : true;
    if (ds.bossDefeated && portalAlreadyOpen) return false;

    ds.bossDefeated = true;
    ds.floorCleared = true;
    if (defeatedBoss && this.activeBoss === defeatedBoss) this.activeBoss = null;
    else if (!defeatedBoss && this.activeBoss && (this.activeBoss.hp <= 0 || this.isEntityCurrentFloorBoss(this.activeBoss))) this.activeBoss = null;

    if (dg.floorExitPortal) {
      ds.floorSubBossDefeated = true;
      ds.floorExitUnlocked = true;
      dg.floorExitPortal.unlocked = true;
      dg.floorExitPortal.locked = false;
      const nextFl = dg.floorExitPortal.targetFloor || ((dg.floor || 1) + 1);
      if (Account.unlockChapterFloor) Account.unlockChapterFloor(dg.mapId || m.id || 1, nextFl);
      const px = dg.floorExitPortal.x, py = dg.floorExitPortal.y;
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 / 18) * i;
        Pools.spawnParticle(px, py, Math.cos(ang) * rand(70, 180), Math.sin(ang) * rand(70, 180), 0.65, '#38bdf8', 4.5);
      }
      this.slashArcs.push({ x: px, y: py, angle: 0, r: 120, life: 0.4, maxLife: 0.4, color: '#38bdf8', full: true });
      SFX.play('lvl');
      if (!defeatedBoss) {
        UI.toast(`🔓 Boss tầng ${dg.floor} đã bị hạ — ${dg.floorExitPortal.label} đã mở khóa!`, 'text-emerald-300');
      }
      if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
    } else if (!dg.floorExitPortal) {
      // Final Floor (e.g., Chapter I Floor 3 Slime King or single-floor Chapter Boss): mark boss ritual & next chapter unlock!
      ds.bossRitualState = 'defeated';
      if (dg.bossDoor) dg.bossDoor.arenaLocked = false;
      if (typeof Account.recordBossDefeat === 'function') Account.recordBossDefeat(m.id);
      else {
        Account.defeatedBossMaps[m.id] = true;
        if (m.nextPortal && m.nextPortal.targetMapId) Account.unlockedMaps[m.nextPortal.targetMapId] = true;
      }
      if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
    }
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    return true;
  },

  spawnCh1Floor1Warlord() {
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    if (!dg || !ds || ds.floorSubBossSpawned || ds.bossSpawned) return null;
    ds.floorSubBossSpawned = true;
    ds.bossSpawned = true;
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const coopScale = this.getCoopScaling();
    const lv = Math.max(m.lvMin + 5, 10 + (Account.worldTier - 1) * 16);
    const hp = Math.round((1350 + lv * 145) * wtM * coopScale.hpMult);
    const atk = Math.round((20 + lv * 3.0) * wtM * coopScale.atkMult);
    const sp = dg.subBossSpawn || { x: 2460, y: 1110 };
    const boss = this.spawnBoss({
      bossId: 'boss_ch1_f1_goblin_warlord',
      name: 'Thủ Lĩnh Chiến Trống',
      mType: 'goblin_warlord',
      bossSprite: 'goblin_warlord',
      fallbackMobSprite: 'goblin_club',
      fallbackScale: 1.48,
      subBossAuraColor: '#fb923c',
      subBossAuraFill: 'rgba(234, 88, 12, 0.24)',
      mapId: 1,
      spawnX: sp.x,
      spawnY: sp.y,
      room: dg.bossRoom,
      clearance: 24,
      isMiniBoss: true,
      isFloorBoss: true,
      isFloorSubBoss: true,
      bossChapter: 1,
      bossFloor: 1,
      floorNum: 1,
      isEventBoss: false,
      ownerRoomId: dg.bossRoom ? dg.bossRoom.id : 4,
      r: 42,
      level: lv,
      hp,
      atk,
      def: Math.round(lv * 1.6),
      spd: 112,
      drumSummonCd: 3.5
    });
    SFX.play('boss');
    this.shake = Math.max(this.shake, 7);
    Pools.spawnFloat(boss.x, boss.y - 62, '🥁 THỦ LĨNH CHIẾN TRỐNG XUẤT TRẬN!', '#fb923c', 18, 1.4, true);
    UI.toast('🔥 Cả 2 Trống Chiến đã vỡ! Boss Tầng 1 [Thủ Lĩnh Chiến Trống] xuất hiện ở Bãi Trại phía Đông!', 'text-orange-300');
    return boss;
  },

  spawnCh1Floor2SlimeMatriarch() {
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    if (!dg || !ds || ds.floorSubBossSpawned || ds.bossSpawned) return null;
    ds.floorSubBossSpawned = true;
    ds.bossSpawned = true;
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const coopScale = this.getCoopScaling();
    const lv = Math.max(m.lvMin + 9, 14 + (Account.worldTier - 1) * 16);
    const hp = Math.round((1650 + lv * 165) * wtM * coopScale.hpMult);
    const atk = Math.round((22 + lv * 3.2) * wtM * coopScale.atkMult);
    const sp = dg.subBossSpawn || { x: 2620, y: 1280 };
    const boss = this.spawnBoss({
      bossId: 'boss_ch1_f2_slime_matriarch',
      name: 'Mẫu Thể Slime Tím',
      mType: 'slime_matriarch',
      bossSprite: 'slime_matriarch',
      fallbackMobSprite: 'slime_toxic',
      fallbackScale: 1.48,
      subBossAuraColor: '#c084fc',
      subBossAuraFill: 'rgba(147, 51, 234, 0.26)',
      mapId: 1,
      spawnX: sp.x,
      spawnY: sp.y,
      room: dg.bossRoom,
      clearance: 24,
      isMiniBoss: true,
      isFloorBoss: true,
      isFloorSubBoss: true,
      bossChapter: 1,
      bossFloor: 2,
      floorNum: 2,
      isEventBoss: false,
      ownerRoomId: dg.bossRoom ? dg.bossRoom.id : 6,
      r: 44,
      level: lv,
      hp,
      atk,
      def: Math.round(lv * 1.7),
      spd: 98,
      splitTriggered: false
    });
    SFX.play('boss');
    this.shake = Math.max(this.shake, 7);
    Pools.spawnFloat(boss.x, boss.y - 64, '🟣 MẪU THỂ SLIME TÍM THỨC TỈNH!', '#c084fc', 18, 1.4, true);
    UI.toast('🟣 Đủ 3/3 Mảnh Ấn Tuần Tra! Kết giới vỡ — Boss Tầng 2 [Mẫu Thể Slime Tím] xuất hiện tại Đại Sảnh!', 'text-purple-300');
    return boss;
  },

  collectPatrolShard(shard) {
    const dg = this.dungeon, ds = this.dungeonState;
    if (!dg || !ds || !shard || shard.collected) return false;
    shard.collected = true;
    ds.shardsCollected = (dg.patrolShards || []).filter(s => s.collected).length;
    SFX.play('lvl');
    Pools.spawnFloat(shard.x, shard.y - 36, `🛡️ +1 Mảnh Ấn Tuần Tra (${ds.shardsCollected}/${ds.shardsTotal})!`, '#7dd3fc', 16, 1.25, true);
    if (ds.shardsCollected >= ds.shardsTotal) {
      this.spawnCh1Floor2SlimeMatriarch();
    } else {
      UI.toast(`🛡️ Đã thu hồi ${shard.label} (${ds.shardsCollected}/${ds.shardsTotal})!`, 'text-sky-300');
    }
    return true;
  },

  /* ==================== ARTIFACT DOMAINS (28 PLAYABLE ARENAS — 4 PORTALS PER CHAPTER MAZE) ==================== */
  freezeMazeState(portalPos = null) {
    if (!this.dungeon || !this.currentMap || this.currentMap.isDomain) return;
    const pPos = portalPos || (this.p ? { x: this.p.x, y: this.p.y } : { x: this.currentMap.spawn.x, y: this.currentMap.spawn.y });
    this.suspendedMazeState = {
      mapId: this.currentMap.id,
      mapSeed: this.mapSeed,
      currentMap: this.currentMap,
      dungeon: this.dungeon,
      dungeonState: this.dungeonState,
      portalPos: { x: pPos.x, y: pPos.y },
      enemies: this.enemies ? [...this.enemies] : [],
      props: this.props ? [...this.props] : [],
      mapNpcs: this.mapNpcs ? [...this.mapNpcs] : [],
      loots: this.loots ? [...this.loots] : [],
      pickups: this.pickups ? [...this.pickups] : [],
      roomPacks: this.roomPacks ? [...this.roomPacks] : [],
      activeBoss: this.activeBoss,
      activeEvent: this.activeEvent,
      monolith: this.monolith,
      devilShrine: this.devilShrine,
      rescueState: this.rescueState,
      mazeCheckpoint: this.mazeCheckpoint,
      ch2GuideTimer: this.ch2GuideTimer || 0,
      eventTimer: this.eventTimer || 28,
      mapElapsed: this.mapElapsed || 0
    };
  },

  clearDomainTransientEntities() {
    for (let i = 0; i < (this.projs ? this.projs.length : 0); i++) Pools.freeProj(this.projs[i]);
    for (let i = 0; i < (this.eProjs ? this.eProjs.length : 0); i++) Pools.freeEProj(this.eProjs[i]);
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.loots = []; this.pickups = [];
    this.slashArcs = []; this.beams = [];
    this.activeBoss = null; this.activeEvent = null;
    this.bossForeshadow = null; this.bossCutscene = null; this.bossUlt = null;
    if (typeof Pools !== 'undefined') Pools.clear();
  },

  computeSafeMazeExitPos(portalPos) {
    const dg = this.dungeon, ds = this.dungeonState;
    const px = portalPos ? portalPos.x : (this.currentMap.spawn ? this.currentMap.spawn.x : 500);
    const py = portalPos ? portalPos.y : (this.currentMap.spawn ? this.currentMap.spawn.y : 500);
    if (!dg || typeof DungeonGen === 'undefined') return { x: px, y: py + 75 };
    const rm = DungeonGen.findRoomAt(dg, px, py);
    let dx = (rm ? rm.cx : dg.w * 0.5) - px;
    let dy = (rm ? rm.cy : dg.h * 0.5) - py;
    const len = Math.hypot(dx, dy);
    if (len < 6) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
    const tx = px + dx * 75;
    const ty = py + dy * 75;
    return DungeonGen.findSafeSpawnPoint(dg, ds, tx, ty, 18, rm, { clearance: 20 });
  },

  enterArtifactDomain(domainId, fromHostSync = false, forcedSeed = null, portalPos = null) {
    if (this.transitioning && !fromHostSync) return false;
    const dom = getDomainDef(domainId);
    if (!dom) return false;
    if (!fromHostSync && !Account.isMapUnlocked(dom.chapter)) {
      const prev = dom.chapter > 1 ? getMapDef(dom.chapter - 1) : null;
      UI.toast(`🔒 Hạ gục ${prev ? prev.bossName : 'Boss Chương trước'} để mở khóa Bí Cảnh Chương ${dom.chapter}!`, 'text-rose-400');
      return false;
    }
    if (NetMgr.isClient() && !fromHostSync) {
      if (NetMgr.requestDomainChange) NetMgr.requestDomainChange(dom.id);
      UI.toast(`🌀 Đã gửi yêu cầu vào Bí Cảnh [${dom.name}] cho Chủ phòng!`, 'text-purple-300');
      return false;
    }
    const nextSeed = forcedSeed || (((Date.now() & 0xfffff) ^ (dom.chapter * 1337 + dom.index * 97)) >>> 0) || 1;
    const resolvedPortalPos = portalPos || (this.suspendedMazeState && this.suspendedMazeState.portalPos) || (this.p ? { x: this.p.x, y: this.p.y } : null);
    if (NetMgr.isHost() && NetMgr.emitEnterDomain) {
      NetMgr.emitEnterDomain(dom.id, nextSeed, resolvedPortalPos);
      this.portalVote = null;
    }
    this.transitioning = true;
    SFX.play('portal');
    const fade = document.getElementById('mapFadeOverlay');
    if (fade) fade.style.opacity = '1';
    this._scheduleTimeout(() => {
      if (this.dungeon && this.currentMap && !this.currentMap.isDomain) {
        this.freezeMazeState(resolvedPortalPos);
      }
      this.loadDomainInstance(dom.id, nextSeed, { keepTransitionFlag: true });
      if (fade) fade.style.opacity = '0';
      this._scheduleTimeout(() => { this.transitioning = false; }, 350);
    }, 350);
    return true;
  },

  exitDomainToMaze(fromHostSync = false, forcedExitPos = null, fallbackMapId = null, fallbackSeed = null) {
    if (this.transitioning && !fromHostSync) return false;
    if (NetMgr.isClient() && !fromHostSync) {
      UI.toast('🌐 Chỉ Chủ phòng mới có thể đưa cả đội bước ra Cổng về Mê Cung!', 'text-cyan-300');
      return false;
    }
    const sms = this.suspendedMazeState;
    if (!sms) {
      if (fallbackMapId && fallbackMapId > 0) {
        this.teleportToMap(fallbackMapId, true, fallbackSeed || 1);
      } else {
        this.teleportToMap(0, fromHostSync);
      }
      return true;
    }

    const doRestore = () => {
      if (this.isAutoWalking) this.cancelAutoWalk();
      this.clearDomainTransientEntities();
      this.domainState = null;
      this.mapSeed = sms.mapSeed;
      this.currentMap = sms.currentMap;
      this.dungeon = sms.dungeon;
      this.dungeonState = sms.dungeonState;
      this.currentFloor = (sms.dungeon && sms.dungeon.floor) || 1;
      this.enemies = sms.enemies || [];
      this.props = sms.props || [];
      this.mapNpcs = sms.mapNpcs || [];
      this.loots = sms.loots || [];
      this.pickups = sms.pickups || [];
      this.roomPacks = sms.roomPacks || [];
      this.activeBoss = sms.activeBoss || null;
      this.activeEvent = sms.activeEvent || null;
      this.monolith = sms.monolith || null;
      this.devilShrine = sms.devilShrine || null;
      this.rescueState = sms.rescueState || null;
      this.mazeCheckpoint = sms.mazeCheckpoint || null;
      this.ch2GuideTimer = sms.ch2GuideTimer || 0;
      this.eventTimer = sms.eventTimer || 28;
      this.mapElapsed = sms.mapElapsed || 0;
      this._stalkerCheckAcc = 0;
      this._stalkerPendingAmbush = null;
      this.stalkerDarknessActive = !!(sms.dungeonState && sms.dungeonState.stalkerState === 'active' && this.enemies.some(e => e && e.mType === 'desert_stalker' && e.hp > 0));
      this.riftState = null;
      this.suspendedMazeState = null;
      this._domainExitGrace = 1.25;

      const exitPos = forcedExitPos || this.computeSafeMazeExitPos(sms.portalPos);
      const rm = (this.dungeon && typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(this.dungeon, exitPos.x, exitPos.y) : null;
      if (this.p) {
        this.p.x = exitPos.x; this.p.y = exitPos.y;
        this.p.lastSafeX = exitPos.x; this.p.lastSafeY = exitPos.y;
        this.p.vx = 0; this.p.vy = 0;
        this.p.downed = false; this.p.downedTimer = 0; this.p.reviveProg = 0;
        this.p.iFrame = 1.2;
        this.camX = exitPos.x; this.camY = exitPos.y;
      }
      for (const cp of this.coopPlayers.values()) {
        const cPos = (this.dungeon && typeof DungeonGen !== 'undefined')
          ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, exitPos.x + rand(-28, 28), exitPos.y + rand(-28, 28), 18, rm, { clearance: 18 })
          : { x: exitPos.x + rand(-28, 28), y: exitPos.y + rand(-28, 28) };
        cp.x = cPos.x; cp.y = cPos.y;
        cp.lastSafeX = cPos.x; cp.lastSafeY = cPos.y;
        cp.vx = 0; cp.vy = 0;
        cp.downed = false; cp.downedTimer = 0; cp.reviveProg = 0;
        cp.iFrame = 1.2;
      }

      if (typeof MapChunkCache !== 'undefined') MapChunkCache.clear();
      if (typeof WallRowCache !== 'undefined') WallRowCache.clear();
      if (typeof SpatialGrid !== 'undefined') SpatialGrid.rebuild(this.enemies);
      if (typeof UI !== 'undefined' && UI.resetHudCache) UI.resetHudCache();
      if (typeof UI !== 'undefined' && UI.updateDomainActionBar) UI.updateDomainActionBar();
      this.camZoom = 1.0; this.targetCamZoom = 1.0;
      this._minimapLastTime = -1;
      this.setLetterbox(false);
      SFX.setTrack(this.currentMap.id);
      this.initWeatherParticles(this.currentMap);
      if (NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.clearMapEntities) {
        NetInterpolator.clearMapEntities();
      }
      if (NetMgr.isHost() && NetMgr.emitDungeonState && this.getSerializableDungeonState) {
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
      if (NetMgr.isClient() && NetMgr.notifyMapReady) NetMgr.notifyMapReady(this.currentMap.id);
      if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
      UI.toast(`🚪 Đã quay lại ${this.currentMap.name} (nguyên vẹn tiến độ Mê Cung)!`, 'text-sky-300');
      return exitPos;
    };

    const precomputedExit = forcedExitPos || (() => {
      const prevD = this.dungeon, prevDs = this.dungeonState, prevM = this.currentMap;
      this.dungeon = sms.dungeon; this.dungeonState = sms.dungeonState; this.currentMap = sms.currentMap;
      const pos = this.computeSafeMazeExitPos(sms.portalPos);
      this.dungeon = prevD; this.dungeonState = prevDs; this.currentMap = prevM;
      return pos;
    })();

    if (NetMgr.isHost() && NetMgr.emitExitDomain) {
      NetMgr.emitExitDomain(sms.mapId, sms.mapSeed, precomputedExit.x, precomputedExit.y);
    }

    this.transitioning = true;
    SFX.play('portal');
    const fade = document.getElementById('mapFadeOverlay');
    if (fade) fade.style.opacity = '1';
    this._scheduleTimeout(() => {
      doRestore();
      if (fade) fade.style.opacity = '0';
      this._scheduleTimeout(() => { this.transitioning = false; }, 350);
    }, 350);
    return true;
  },

  loadDomainInstance(domainId, forcedSeed = null, loadOpts = {}) {
    this.cleanupCurrentMap({ keepTransitionFlag: !!loadOpts.keepTransitionFlag, keepCheckpoint: true, resetPlayers: true });
    const dom = getDomainDef(domainId);
    const baseMap = getMapDef(dom.chapter);
    this.mapSeed = forcedSeed || (((Date.now() & 0xfffff) ^ (dom.chapter * 7919)) >>> 0) || 1;
    this.dungeon = null;
    this.dungeonState = null;
    this.riftState = null;
    this.currentMap = {
      ...baseMap,
      id: baseMap.id,
      isHub: false,
      isRift: false,
      isDomain: true,
      domainId: dom.id,
      chapter: `🌀 Bí Cảnh Ch.${dom.chapter}`,
      name: dom.name,
      sub: `Bộ Thánh Di Vật: ${dom.setName} • Tốn ${DOMAIN_RESIN_COST} Nhựa nhận 2–3 món (+0)`,
      w: 1800, h: 1800, border: 130,
      spawn: { x: 900, y: 1440 },
      returnPortal: { x: 900, y: 1580 },
      bossPos: null,
      nextPortal: null
    };

    const m = this.currentMap;
    SFX.setTrack(m.id);

    for (let i = 0; i < this.projs.length; i++) Pools.freeProj(this.projs[i]);
    for (let i = 0; i < this.eProjs.length; i++) Pools.freeEProj(this.eProjs[i]);
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.loots = []; this.pickups = [];
    this.slashArcs = []; this.beams = [];
    this.props = []; this.mapNpcs = [];
    this.activeBoss = null; this.activeEvent = null;
    this.monolith = null; this.devilShrine = null; this.rescueState = null;
    this._stalkerPendingAmbush = null;
    this.stalkerDarknessActive = false;
    this.roomPacks = [];
    this.bossForeshadow = null; this.bossCutscene = null; this.bossUlt = null;
    this.camZoom = 1.0; this.targetCamZoom = 1.0;
    this._minimapLastTime = -1;
    if (typeof MapChunkCache !== 'undefined') MapChunkCache.clear();
    if (typeof WallRowCache !== 'undefined') WallRowCache.clear();
    if (typeof SpatialGrid !== 'undefined') SpatialGrid.rebuild(null);
    if (typeof UI !== 'undefined' && UI.resetHudCache) UI.resetHudCache();
    this.setLetterbox(false);
    if (NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.clearMapEntities) {
      NetInterpolator.clearMapEntities();
    }
    Pools.clear();

    this.domainState = {
      domainId: dom.id,
      setId: dom.setId,
      setName: dom.setName,
      name: dom.name,
      chapter: dom.chapter,
      icon: dom.icon,
      color: dom.color,
      wave: 0,
      maxWaves: dom.waves || 3,
      nextWaveTimer: 0,
      cleared: false,
      rewardTree: null,
      claimed: false
    };

    // Decorative arcane pillars around the Domain Arena perimeter
    const arenaCenter = { x: 900, y: 860 };
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 / 8) * i;
      this.props.push({
        x: Math.round(arenaCenter.x + Math.cos(a) * 580),
        y: Math.round(arenaCenter.y + Math.sin(a) * 540),
        type: dom.chapter === 1 ? 'tree' : dom.chapter === 2 ? 'mushroom' : dom.chapter === 3 ? 'pillar' : dom.chapter === 5 ? 'lava_rock' : 'crystal'
      });
    }

    if (this.p) {
      this.p.x = m.spawn.x; this.p.y = m.spawn.y;
      this.p.lastSafeX = m.spawn.x; this.p.lastSafeY = m.spawn.y;
      this.p.vx = 0; this.p.vy = 0;
      this.p.downed = false; this.p.downedTimer = 0; this.p.reviveProg = 0;
      this.p.artReviveUsed = false;
      this.p.artAutoShieldCd = 0;
      this.p.artRegenTimer = 0;
      this.p.sandstormBlind = 0; this.p.sandstormBurn = 0; this.p.sandstormImmune = 0;
      this.p.quicksandSlow = 0; this.p.quicksandAccum = 0;
      this.p.corrosiveSlow = 0; this.p.corrosiveSlowZoneT = 0;
      this.p.boneFireSlow = 0; this.p.playerBleed = 0; this.p.playerArmorBreak = 0;
      this.p.iFrame = 1.2;
      const pSt = this.getActorStats(this.p);
      if (pSt && pSt.artFlags && pSt.artFlags.startShieldPct > 0) {
        this.grantActorShield(this.p, pSt.maxHp * (pSt.artFlags.startShieldPct / 100));
      }
      this.camX = m.spawn.x; this.camY = m.spawn.y;
    }
    for (const cp of this.coopPlayers.values()) {
      cp.x = m.spawn.x + rand(-48, 48); cp.y = m.spawn.y + rand(-36, 36);
      cp.lastSafeX = cp.x; cp.lastSafeY = cp.y;
      cp.vx = 0; cp.vy = 0;
      cp.downed = false; cp.downedTimer = 0; cp.reviveProg = 0;
      cp.artReviveUsed = false;
      cp.artAutoShieldCd = 0;
      cp.artRegenTimer = 0;
      cp.sandstormBlind = 0; cp.sandstormBurn = 0; cp.sandstormImmune = 0;
      cp.quicksandSlow = 0; cp.quicksandAccum = 0;
      cp.corrosiveSlow = 0; cp.corrosiveSlowZoneT = 0;
      cp.boneFireSlow = 0; cp.playerBleed = 0; cp.playerArmorBreak = 0;
      if (cp.stats && cp.stats.artFlags && cp.stats.artFlags.startShieldPct > 0) {
        this.grantActorShield(cp, (cp.maxHp || 200) * (cp.stats.artFlags.startShieldPct / 100));
      }
    }

    this.initWeatherParticles(m);
    this.showChapterBanner(m);
    const btnHub = document.getElementById('btnReturnHub');
    if (btnHub) btnHub.classList.remove('hidden');
    if (NetMgr.isClient() && NetMgr.notifyMapReady) NetMgr.notifyMapReady(m.id);
    if (typeof UI !== 'undefined' && UI.updateHousingHUD) UI.updateHousingHUD();

    if (!NetMgr.isClient()) {
      this.spawnDomainWave(1);
    }
    if (Account.resin < DOMAIN_RESIN_COST) {
      UI.toast(`⚠️ Đang có ${Account.resin}/${RESIN_MAX} Nhựa (< ${DOMAIN_RESIN_COST}) — bạn vẫn có thể đánh thử, cần đủ ${DOMAIN_RESIN_COST} Nhựa để mở Rương Thưởng!`, 'text-amber-300');
    }
  },

  spawnDomainWave(waveNum) {
    const ds = this.domainState;
    if (!ds || NetMgr.isClient()) return;
    ds.wave = waveNum;
    ds.nextWaveTimer = 0;
    const baseMap = getMapDef(ds.chapter);
    const mobTypes = (baseMap && baseMap.mobTypes && baseMap.mobTypes.length) ? baseMap.mobTypes : ['slime_grass'];
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const lvBase = Math.max(baseMap.lvMin || 1, Math.round(((baseMap.lvMin || 1) + (baseMap.lvMax || 10)) / 2)) + (Account.worldTier - 1) * 14;
    const cx = 900, cy = 860;

    if (waveNum < ds.maxWaves) {
      // Mỗi đợt Bí Cảnh tăng gấp đôi: 8–12 quái chất lượng cao phối hợp Tổ Đội (cận chiến + đánh xa/phép)
      const isCoopParty = !!(NetMgr.isHost() && this.coopPlayers && this.coopPlayers.size > 0);
      const count = waveNum === 1 ? (isCoopParty ? 10 : 8) : (isCoopParty ? 12 : 10);
      const squad = this.buildSquadComposition(ds.chapter, count, {
        forceElite: waveNum >= 2 ? true : (Math.random() < SQUAD_ELITE_CHANCE)
      });
      for (let i = 0; i < squad.length; i++) {
        const sq = squad[i];
        const a = (Math.PI * 2 / squad.length) * i + rand(-0.18, 0.18);
        const rad = sq.role === 'back' ? rand(235, 325) : rand(120, 205);
        const ex = clamp(cx + Math.cos(a) * rad, 200, 1600);
        const ey = clamp(cy + Math.sin(a) * rad, 200, 1320);
        this.enemies.push(this.createMonster(sq.mType, lvBase + (waveNum - 1) * 2, ex, ey, {
          mapId: ds.chapter, isElite: sq.isElite, squadRole: sq.role, wtM, coopScale
        }));
        this.slashArcs.push({ x: ex, y: ey, angle: 0, r: 42, life: 0.28, maxLife: 0.28, color: ds.color || '#c084fc', full: true });
      }
      UI.toast(`⚔️ Đợt ${waveNum}/${ds.maxWaves} — ${ds.name}: Quét sạch tổ đội ${count} quái tinh nhuệ!`, 'text-purple-200');
    } else {
      // Đợt cuối Bí Cảnh: 1 Thủ Lĩnh Tinh Anh siêu mạnh + 6 cận vệ phối hợp vai trò
      const roles = this.getChapterSquadRoles(ds.chapter);
      const leaderType = (roles.front && roles.front.length) ? roles.front[0] : mobTypes[0];
      const leader = this.createMonster(leaderType, lvBase + 5, cx, cy, { mapId: ds.chapter, isElite: true, squadRole: 'front', wtM, coopScale });
      leader.name = `👑 Thủ Lĩnh ${leader.name}`;
      leader.maxHp = Math.round(leader.maxHp * 3.2);
      leader.hp = leader.maxHp;
      leader.atk = Math.round(leader.atk * 1.35);
      leader.r = Math.max(leader.r || 20, 34);
      leader.isDomainBoss = true;
      leader.isElite = true;
      this.enemies.push(leader);
      this.slashArcs.push({ x: cx, y: cy, angle: 0, r: 95, life: 0.35, maxLife: 0.35, color: '#fbbf24', full: true });

      const guardCnt = 6;
      const guardSquad = this.buildSquadComposition(ds.chapter, guardCnt, { forceElite: false });
      for (let i = 0; i < guardSquad.length; i++) {
        const sq = guardSquad[i];
        const a = (Math.PI * 2 / guardCnt) * i - Math.PI / 2;
        const radX = sq.role === 'back' ? 265 : 175;
        const radY = sq.role === 'back' ? 225 : 155;
        const ex = clamp(cx + Math.cos(a) * radX, 200, 1600);
        const ey = clamp(cy + Math.sin(a) * radY, 200, 1320);
        this.enemies.push(this.createMonster(sq.mType, lvBase + 3, ex, ey, {
          mapId: ds.chapter, isElite: false, squadRole: sq.role, wtM, coopScale
        }));
      }
      SFX.play('boss');
      UI.toast(`👑 Đợt cuối (${waveNum}/${ds.maxWaves}): ${leader.name} & ${guardCnt} cận vệ xuất trận!`, 'text-amber-300');
    }

    if (NetMgr.isHost() && NetMgr.emitDomainState) {
      NetMgr.emitDomainState({
        domainId: ds.domainId,
        wave: ds.wave,
        maxWaves: ds.maxWaves,
        cleared: ds.cleared,
        rewardTree: ds.rewardTree
      });
    }
  },

  checkDomainWaveProgress() {
    const ds = this.domainState;
    if (!ds || ds.cleared || NetMgr.isClient()) return;
    if (this.enemies.length > 0) return;
    if (ds.wave < ds.maxWaves) {
      ds.nextWaveTimer = 1.1;
      UI.toast(`✨ Đã dọn sạch Đợt ${ds.wave}/${ds.maxWaves}! Đợt tiếp theo sắp xuất hiện...`, 'text-emerald-300');
    } else {
      ds.cleared = true;
      ds.rewardTree = { x: 900, y: 860 };
      Account.progress.domainClears = (Account.progress.domainClears || 0) + 1;
      SFX.play('lvl');
      this.slashArcs.push({ x: 900, y: 860, angle: 0, r: 150, life: 0.55, maxLife: 0.55, color: '#fbbf24', full: true });
      UI.toast(`🌳 ĐÃ DỌN SẠCH BÍ CẢNH! Lại gần Cây Cổ Thụ Thưởng ở trung tâm & bấm [F] (20 Nhựa) để nhận 2–3 Thánh Di Vật [${ds.setName}]!`, 'text-amber-300');
      if (NetMgr.isHost() && NetMgr.emitDomainState) {
        NetMgr.emitDomainState({
          domainId: ds.domainId,
          wave: ds.wave,
          maxWaves: ds.maxWaves,
          cleared: true,
          rewardTree: ds.rewardTree
        });
      }
      Account.save(false);
    }
  },

  applyNetDomainState(d) {
    if (!d || !this.domainState) return;
    this.domainState.wave = d.wave || this.domainState.wave;
    this.domainState.maxWaves = d.maxWaves || this.domainState.maxWaves;
    if (d.cleared && !this.domainState.cleared) {
      this.domainState.cleared = true;
      this.domainState.rewardTree = d.rewardTree || { x: 900, y: 860 };
      SFX.play('lvl');
      UI.toast(`🌳 ĐÃ DỌN SẠCH BÍ CẢNH! Lại gần Cây Cổ Thụ Thưởng & bấm [F] (20 Nhựa) để nhận Thánh Di Vật cá nhân!`, 'text-amber-300');
    }
  },

  claimDomainReward() {
    const ds = this.domainState;
    if (!ds || !ds.cleared) return { ok: false, msg: 'Hãy dọn sạch tất cả đợt quái trước!' };
    if (ds.claimed) return { ok: false, msg: 'Bạn đã nhận thưởng lượt Bí Cảnh này rồi — bấm Đánh Lại để tiếp tục!' };
    if (Account.bag.length > MAX_BAG_SIZE - 3) {
      return { ok: false, msg: `Túi đồ cần trống ít nhất 3 ô (${Account.bag.length}/${MAX_BAG_SIZE})!` };
    }
    const spent = Account.spendResin(DOMAIN_RESIN_COST);
    if (!spent.ok) return { ok: false, needResin: true, msg: spent.msg };

    const res = LootSys.generateDomainRewards(ds.domainId);
    for (const it of res.items) Account.bag.push(it);
    ds.claimed = true;
    ds.lastDrops = res.items;
    Account.save(false);
    SFX.play('lvl');
    return { ok: true, domain: res.domain, items: res.items, resinLeft: Account.resin };
  },

  grantActorShield(actor, rawShield, duration = (typeof SHIELD_DURATION_SEC !== 'undefined' ? SHIELD_DURATION_SEC : 5.0), opts = null) {
    if (!actor || rawShield <= 0) return 0;
    const st = this.getActorStats(actor);
    const maxHp = st.maxHp || actor.maxHp || 200;
    const powPct = (opts && opts.skipPowerBonus) ? 0 : ((st && st.artFlags && st.artFlags.shieldPowerPct) ? st.artFlags.shieldPowerPct : 0);
    const gain = rawShield * (1 + powPct / 100);
    // Trần Giáp Ảo tối đa 45% Max HP (60% nếu có Set Thánh Di Vật +Shield Power)
    const capMult = (opts && opts.capMult) ? opts.capMult : (powPct > 0 ? 0.60 : 0.45);
    const prev = actor.shield || 0;
    actor.shield = Math.min(maxHp * capMult, prev + gain);
    const dur = Math.max(0.5, Number(duration) || (typeof SHIELD_DURATION_SEC !== 'undefined' ? SHIELD_DURATION_SEC : 5.0));
    actor.shieldTimer = dur;
    actor.shieldMaxDur = dur;
    return Math.max(0, actor.shield - prev);
  },

  /* ==================== AETHERIA CITY SUB-ZONES, VILLAGERS & HOUSING ==================== */
  getActiveHousingData() {
    if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && this.remoteHostHousing) {
      return this.remoteHostHousing;
    }
    if (!Account.housing && typeof HousingSys !== 'undefined') {
      Account.housing = HousingSys.createDefaultHousing();
    }
    return Account.housing;
  },

  initCityVillagers() {
    this.villagers = [];
    if (typeof CITY_LAYOUT === 'undefined' || !Array.isArray(CITY_LAYOUT.villagerSpecs)) return;
    CITY_LAYOUT.villagerSpecs.forEach((sp, idx) => {
      const start = sp.path[0] || { x: 1300, y: 1200 };
      this.villagers.push({
        ...sp,
        x: start.x, y: start.y,
        wpIdx: 1 % sp.path.length,
        facing: 1,
        moving: true,
        phase: idx * 1.15,
        bubble: '',
        bubbleTimer: 0,
        nextBubbleCd: 2.5 + idx * 2.1
      });
    });
  },

  updateCityVillagers(dt) {
    if (!this.villagers || this.villagers.length === 0) return;
    for (const v of this.villagers) {
      const tgt = v.path[v.wpIdx];
      if (tgt) {
        const dx = tgt.x - v.x, dy = tgt.y - v.y;
        const d = Math.hypot(dx, dy);
        if (d < 8) {
          v.wpIdx = (v.wpIdx + 1) % v.path.length;
        } else {
          const step = Math.min(d, (v.speed || 46) * dt);
          v.x += (dx / d) * step;
          v.y += (dy / d) * step;
          if (Math.abs(dx) > 1.5) v.facing = dx > 0 ? 1 : -1;
          v.moving = true;
        }
      }
      if (v.bubbleTimer > 0) {
        v.bubbleTimer -= dt;
        if (v.bubbleTimer <= 0) v.bubble = '';
      } else {
        v.nextBubbleCd -= dt;
        if (v.nextBubbleCd <= 0 && Array.isArray(v.lines) && v.lines.length) {
          v.bubble = v.lines[Math.floor(Math.random() * v.lines.length)];
          v.bubbleTimer = 4.2;
          v.nextBubbleCd = 9 + Math.random() * 9;
        }
      }
    }
  },

  syncStoryNpcVisibility() {
    if (!this.mapNpcs || typeof STORY_CH1 === 'undefined') return;
    const step = (Account.getCh1Step) ? Account.getCh1Step() : 0;
    this.mapNpcs = this.mapNpcs.filter(n => !(n.hideAfterStep && step >= n.hideAfterStep));
  },

  syncStoryEntitiesForMap() {
    if (typeof STORY_CH1 === 'undefined' || !this.currentMap) return;
    const m = this.currentMap;
    const step = (Account.getCh1Step) ? Account.getCh1Step() : 0;

    if (m.isHub && (this.hubSubZone || 'city') === 'city') {
      const townNpcs = STORY_CH1.getNpcsByZone('town');
      townNpcs.forEach((sn, idx) => {
        if (sn.hideAfterStep && step >= sn.hideAfterStep) return;
        if (this.mapNpcs.some(e => e.id === sn.id)) return;
        const ax = (sn.anchor && typeof sn.anchor.x === 'number') ? sn.anchor.x : (m.spawn.x + (idx - 4) * 90);
        const ay = (sn.anchor && typeof sn.anchor.y === 'number') ? sn.anchor.y : (m.spawn.y + 120);
        this.mapNpcs.push({
          id: sn.id,
          name: sn.name,
          title: sn.title,
          color: (sn.palette && sn.palette.accent) || '#fde047',
          x: ax,
          y: ay,
          zone: sn.zone,
          roleType: sn.roleType,
          hideAfterStep: sn.hideAfterStep || null,
          isStoryNpc: true,
          bubble: '',
          bubbleTimer: 0,
          nextBubbleCd: 1.5 + idx * 1.1
        });
      });
      return;
    }

    if (!m.isHub && m.id === 1 && !m.isDomain && !m.isRift && this.dungeon) {
      const dg = this.dungeon, ds = this.dungeonState;
      // Multi-Floor Chapter I places dedicated Story NPCs per floor (F1: Bác Ba & Thương Nhân Hải; F2: Kỵ Sĩ Lạc Lối; F3: clean Boss Arena)
      if (dg.storyNpcSpawns) {
        const entries = Object.entries(dg.storyNpcSpawns);
        entries.forEach(([npcId, pt], idx) => {
          const sn = STORY_CH1.getNpcDef(npcId);
          if (!sn || !pt || this.mapNpcs.some(e => e.id === sn.id)) return;
          const pos = (typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(dg, ds, pt.x, pt.y, 20, null, { clearance: 18 })
            : { x: pt.x, y: pt.y };
          this.mapNpcs.push({
            id: sn.id,
            name: sn.name,
            title: sn.title,
            color: (sn.palette && sn.palette.accent) || '#fde047',
            x: pos.x,
            y: pos.y,
            zone: sn.zone,
            roleType: sn.roleType,
            isStoryNpc: true,
            bubble: '',
            bubbleTimer: 0,
            nextBubbleCd: 1.8 + idx * 1.4
          });
        });
        return;
      }
      const safeRooms = (dg.rooms || []).filter(r =>
        r && r.id !== (dg.entRoom && dg.entRoom.id) &&
        r.type !== 'boss' && r.type !== 'goblin_camp' && r.type !== 'puzzle_ch1' && r.type !== 'hazard'
      );
      const entRm = dg.entRoom || safeRooms[0];
      const branchRm1 = safeRooms[0] || entRm;
      const branchRm2 = safeRooms[1] || branchRm1;
      const midRm = safeRooms[2] || branchRm2;
      const campApproachRm = (dg.goblinCamp && dg.goblinCamp.drumPos)
        ? (DungeonGen.findRoomAt(dg, dg.goblinCamp.drumPos.x - 190, dg.goblinCamp.drumPos.y) || dg.goblinCamp.room || midRm)
        : midRm;

      const forestSpecs = [
        { id: 'npc_woodcutter_ba', rm: entRm, ox: 120, oy: -75 },
        { id: 'npc_refugee_hai',   rm: branchRm1, ox: -80, oy: 65 },
        { id: 'npc_scout_quan',    rm: branchRm2, ox: 85, oy: 65 }
      ];
      forestSpecs.forEach((spSpec, idx) => {
        const sn = STORY_CH1.getNpcDef(spSpec.id);
        if (!sn || this.mapNpcs.some(e => e.id === sn.id)) return;
        const tx = (spSpec.rm ? spSpec.rm.cx : m.spawn.x) + spSpec.ox;
        const ty = (spSpec.rm ? spSpec.rm.cy : m.spawn.y) + spSpec.oy;
        const pos = (typeof DungeonGen !== 'undefined')
          ? DungeonGen.findSafeSpawnPoint(dg, ds, tx, ty, 22, spSpec.rm, { clearance: 22 })
          : { x: tx, y: ty };
        this.mapNpcs.push({
          id: sn.id,
          name: sn.name,
          title: sn.title,
          color: (sn.palette && sn.palette.accent) || '#fde047',
          x: pos.x,
          y: pos.y,
          zone: sn.zone,
          roleType: sn.roleType,
          isStoryNpc: true,
          bubble: '',
          bubbleTimer: 0,
          nextBubbleCd: 2.0 + idx * 1.4
        });
      });

      const propPlacements = [
        { id: 'prop_broken_cart',    rm: branchRm1, ox: 85, oy: -60 },
        { id: 'prop_herb_basket',    rm: branchRm2, ox: -85, oy: -65 },
        { id: 'prop_red_seal_clue',  rm: campApproachRm, ox: -105, oy: 75 }
      ];
      if (dg.ch1Puzzle && dg.ch1Puzzle.tabletPos) {
        propPlacements.push({
          id: 'prop_ancient_tablet',
          absPos: dg.ch1Puzzle.tabletPos
        });
      }
      for (const pp of propPlacements) {
        const lp = STORY_CH1.getLorePropDef(pp.id);
        if (!lp || this.props.some(pr => pr.propId === lp.id)) continue;
        let pos;
        if (pp.absPos) {
          pos = { x: pp.absPos.x, y: pp.absPos.y };
        } else {
          const tx = (pp.rm ? pp.rm.cx : m.spawn.x) + pp.ox;
          const ty = (pp.rm ? pp.rm.cy : m.spawn.y) + pp.oy;
          pos = (typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(dg, ds, tx, ty, 20, pp.rm, { clearance: 20 })
            : { x: tx, y: ty };
        }
        this.props.push({
          x: pos.x,
          y: pos.y,
          type: lp.id,
          propId: lp.id,
          name: lp.name,
          isLoreProp: true
        });
      }
    }
  },

  updateStoryNpcBarks(dt) {
    if (!this.mapNpcs || !this.p || typeof STORY_CH1 === 'undefined') return;
    const postBoss = (Account.getCh1Step && Account.getCh1Step() >= 5) || !!(Account.defeatedBossMaps && Account.defeatedBossMaps[1]);
    const px = this.p.x, py = this.p.y;
    for (let i = 0; i < this.mapNpcs.length; i++) {
      const npc = this.mapNpcs[i];
      if (!npc || !npc.isStoryNpc) continue;
      if (npc.bubbleTimer > 0) {
        npc.bubbleTimer -= dt;
        if (npc.bubbleTimer <= 0) npc.bubble = '';
      } else {
        const dSq = distSq(px, py, npc.x, npc.y);
        if (dSq > 950 * 950) continue;
        npc.nextBubbleCd = (npc.nextBubbleCd || 0) - dt * (dSq < 250 * 250 ? 2.2 : 1.0);
        if (npc.nextBubbleCd <= 0) {
          npc.bubble = STORY_CH1.getAmbientBark(npc.id, postBoss);
          npc.bubbleTimer = 4.0;
          npc.nextBubbleCd = 7.5 + Math.random() * 6.5;
        }
      }
    }
  },

  interactLoreProp(pr) {
    if (!pr || typeof STORY_CH1 === 'undefined') return false;
    const lp = STORY_CH1.getLorePropDef(pr.propId || pr.type);
    if (!lp) return false;
    Account.markLorePropFound(lp.id);
    const isNewClue = (lp.grantsClue && Account.grantClue) ? Account.grantClue(lp.grantsClue) : false;
    if (typeof SFX !== 'undefined') SFX.play('lvl');
    if (typeof UI !== 'undefined' && UI.openCutscene) {
      UI.openCutscene(lp.inspectScene, {
        title: `Điều Tra Manh Mối • ${lp.name}`,
        sceneId: `clue_${lp.id}`,
        onComplete: () => {
          const foundCnt = Object.keys((Account.storyProgress && Account.storyProgress.foundProps) || {}).length;
          UI.toast(`🔍 Đã ghi nhận manh mối [${lp.icon} ${lp.name}] (${foundCnt}/4)!`, 'text-sky-300');
          if (isNewClue && STORY_CH1.getClueDef) {
            const clDef = STORY_CH1.getClueDef(lp.grantsClue);
            if (clDef) UI.toast(`📜 Mở khóa Bằng Chứng: ${clDef.icon} ${clDef.title}!`, 'text-amber-300');
          }
        }
      });
    }
    return true;
  },

  getDesiredHubZoom(zoneOverride = null) {
    const zone = zoneOverride || this.hubSubZone || 'city';
    if (zone !== 'city') return 1.0;
    if (typeof window === 'undefined') return 0.90;
    const isLandscape = window.innerWidth > window.innerHeight;
    const isCompact = (typeof MobileControls !== 'undefined' && MobileControls.isCompactScreen && MobileControls.isCompactScreen())
      || window.innerWidth <= 960 || window.innerHeight <= 540;
    return (isLandscape && isCompact) ? 0.82 : 0.90;
  },

  enterHubSubZone(targetZone, opts = {}) {
    if (!this.currentMap || !this.currentMap.isHub) return false;
    const valid = ['city', 'house', 'sanctuary'];
    const nextZone = valid.includes(targetZone) ? targetZone : 'city';
    const prevZone = this.hubSubZone || 'city';
    if (this.transitioning && !opts.fromNetSync) return false;

    const applyZoneSwap = () => {
      if (this.isAutoWalking) this.cancelAutoWalk();
      this.hubSubZone = nextZone;
      if (nextZone !== 'house') {
        this.decorateMode = false;
        this.decorateTool = { mode: 'select', itemId: null, selectedUid: null, rot: 0, hoverGx: -1, hoverGy: -1 };
      }
      if (opts.remoteHousing) {
        this.remoteHostHousing = HousingSys.normalizeHousing(opts.remoteHousing);
      } else if (nextZone === 'city') {
        this.remoteHostHousing = null;
      }

      // Safe spawn point ALWAYS >= 48px clear of doors & walls!
      let sp = CITY_LAYOUT.spawn;
      if (nextZone === 'house') sp = HOUSE_LAYOUT.spawn;
      else if (nextZone === 'sanctuary') sp = SANCTUARY_LAYOUT.spawn;
      else if (prevZone === 'house') sp = CITY_LAYOUT.doors[0].exitSpawn;
      else if (prevZone === 'sanctuary') sp = CITY_LAYOUT.doors[1].exitSpawn;

      if (this.p) {
        this.p.x = sp.x; this.p.y = sp.y;
        this.p.vx = 0; this.p.vy = 0;
        this.camX = sp.x; this.camY = sp.y;
      }
      for (const cp of this.coopPlayers.values()) {
        cp.x = sp.x + rand(-26, 26);
        cp.y = sp.y + rand(-18, 18);
        cp.vx = 0; cp.vy = 0;
      }

      if (nextZone === 'city') {
        this.mapNpcs = [
          { ...NPCS.eldrin, x: NPCS.eldrin.x, y: NPCS.eldrin.y },
          { ...NPCS.borin, x: NPCS.borin.x, y: NPCS.borin.y },
          { ...NPCS.seraphina, x: NPCS.seraphina.x, y: NPCS.seraphina.y },
          { ...NPCS.carpenter, x: NPCS.carpenter.x, y: NPCS.carpenter.y }
        ];
        this.syncStoryEntitiesForMap();
        if (!this.villagers || this.villagers.length === 0) this.initCityVillagers();
      } else {
        this.mapNpcs = [];
      }

      this._minimapLastTime = -1;
      const desiredZoom = this.getDesiredHubZoom(nextZone);
      this.targetCamZoom = desiredZoom;
      this.camZoom = desiredZoom;
      if (typeof UI !== 'undefined') {
        if (UI.updateHousingHUD) UI.updateHousingHUD();
        if (UI.updateHUD) UI.updateHUD();
      }
      if (!opts.fromNetSync && typeof NetMgr !== 'undefined' && NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHubSubZone) {
        const layoutPayload = nextZone === 'house' ? HousingSys.getSerializableHousing(Account.housing) : null;
        NetMgr.emitHubSubZone(nextZone, layoutPayload);
      }
    };

    // Instant swap for headless tests / non-DOM environments; smooth 0.25s fade in browser!
    const fade = (typeof document !== 'undefined') ? document.getElementById('mapFadeOverlay') : null;
    if (!fade || opts.instant) {
      applyZoneSwap();
      return true;
    }

    this.transitioning = true;
    SFX.play('portal');
    fade.style.transition = 'opacity 125ms ease';
    fade.style.opacity = '1';
    this._scheduleTimeout(() => {
      applyZoneSwap();
      fade.style.opacity = '0';
      this._scheduleTimeout(() => {
        this.transitioning = false;
        fade.style.transition = '';
      }, 125);
    }, 125);
    return true;
  },

  updateDecorateHoverFromScreen(clientX, clientY) {
    if (!this.canvas || typeof HousingSys === 'undefined') return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const zm = this.camZoom || 1;
    const wx = this.camX + (clientX - vw / 2) / zm;
    const wy = this.camY + (clientY - vh / 2) / zm;
    const g = HousingSys.worldToGrid(wx, wy);
    this.decorateTool.hoverGx = g.gx;
    this.decorateTool.hoverGy = g.gy;
  },

  handleHouseDecoratePointer(clientX, clientY) {
    if (!this.decorateMode || this.hubSubZone !== 'house' || typeof HousingSys === 'undefined') return;
    if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient()) return;
    this.updateDecorateHoverFromScreen(clientX, clientY);
    const gx = this.decorateTool.hoverGx, gy = this.decorateTool.hoverGy;
    if (!Account.housing) Account.housing = HousingSys.createDefaultHousing();
    const housing = Account.housing;
    const tool = this.decorateTool;

    if (tool.mode === 'place' && tool.itemId) {
      const def = FURNITURE_BY_ID[tool.itemId];
      const placed = HousingSys.placeItem(housing, tool.itemId, gx, gy, tool.rot || 0);
      if (placed) {
        SFX.play('equip');
        Account.save(false);
        if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
          NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(housing));
        }
        if (HousingSys.getAvailableCount(housing, tool.itemId) <= 0) {
          tool.mode = 'select';
          tool.itemId = null;
          tool.selectedUid = placed.uid;
        }
        if (typeof UI !== 'undefined') {
          if (UI.renderDecorateDrawer) UI.renderDecorateDrawer();
          if (UI.updateHousingHUD) UI.updateHousingHUD();
        }
      } else {
        UI.toast(def && def.placement === 'wall'
          ? '⚠️ Món treo tường cần đặt vào dải tường phía trên (tránh ô cửa sổ)!'
          : '⚠️ Vị trí này đã có đồ hoặc chặn lối cửa ra vào!', 'text-rose-300');
      }
      return;
    }

    if (tool.mode === 'move' && tool.selectedUid) {
      const ok = HousingSys.moveItem(housing, tool.selectedUid, gx, gy);
      if (ok) {
        SFX.play('equip');
        tool.mode = 'select';
        Account.save(false);
        if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
          NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(housing));
        }
        if (typeof UI !== 'undefined') {
          if (UI.renderDecorateDrawer) UI.renderDecorateDrawer();
          if (UI.updateHousingHUD) UI.updateHousingHUD();
        }
      } else {
        UI.toast('⚠️ Không thể di chuyển vật phẩm vào ô này!', 'text-rose-300');
      }
      return;
    }

    // Select placed furniture on grid tap/click
    const hit = HousingSys.findPlacedAtGrid(housing, gx, gy);
    tool.selectedUid = hit ? hit.uid : null;
    if (hit) SFX.play('blip');
    if (typeof UI !== 'undefined' && UI.renderDecorateDrawer) UI.renderDecorateDrawer();
  },

  initWeatherParticles(m) {
    this.weatherPts = [];
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : { weatherScale: 1 };
    if (!caps || caps.weatherScale <= 0) return;
    const w = window.innerWidth, h = window.innerHeight;
    const baseCount = m.weather === 'snow' || m.weather === 'sand' ? 68 : 40;
    const count = Math.round(baseCount * caps.weatherScale);
    const cols = {
      goldmotes: '#fde047', leaves: '#86efac', spores: '#a3e635',
      sand: '#fcd34d', seamist: '#7dd3fc', embers: '#fb923c', snow: '#e0f2fe', void: '#c084fc'
    };
    const col = cols[m.weather] || '#fff';
    for (let i = 0; i < count; i++) {
      this.weatherPts.push({
        x: rand(0, w), y: rand(0, h),
        vx: m.weather === 'sand' ? -240 : m.weather === 'seamist' ? 42 : m.weather === 'snow' ? -35 : m.weather === 'leaves' ? 35 : rand(-14, 14),
        vy: m.weather === 'embers' || m.weather === 'void' || m.weather === 'goldmotes' ? -rand(22, 55)
          : m.weather === 'spores' || m.weather === 'seamist' ? rand(-14, 14)
          : m.weather === 'snow' ? rand(55, 110) : rand(24, 52),
        size: rand(2.2, 5), alpha: rand(0.25, 0.72), rot: rand(0, 6.28), color: col
      });
    }
  },

  showChapterBanner(m) {
    const el = document.getElementById('chapterBanner');
    if (!el) return;
    if (m.isRift && this.riftState) {
      document.getElementById('chapterNum').textContent = `HẦM NGỤC VÔ TẬN — TẦNG ${this.riftState.floor}`;
      document.getElementById('chapterName').textContent = 'VẾT NỨT VÔ CỰC';
      document.getElementById('chapterSub').textContent = `Điều kiện qua tầng: Diệt sạch 100% quái + Vượt Sự Kiện Bất Ngờ + Hạ Hộ Vệ Tầng!`;
    } else if (this.dungeon && this.dungeon.totalFloors > 1 && typeof getChapterFloorDef === 'function') {
      const fDef = getChapterFloorDef(m.id, this.dungeon.floor);
      document.getElementById('chapterNum').textContent = `${m.chapter} • TẦNG ${this.dungeon.floor}/${this.dungeon.totalFloors}`;
      document.getElementById('chapterName').textContent = (fDef ? fDef.name : m.name).toUpperCase();
      document.getElementById('chapterSub').textContent = (fDef && fDef.lore)
        ? fDef.lore
        : `Cấp khuyến nghị ${m.lvMin}–${m.lvMax} • Boss: ${m.bossName}`;
    } else {
      document.getElementById('chapterNum').textContent = m.chapter;
      document.getElementById('chapterName').textContent = m.name.toUpperCase();
      document.getElementById('chapterSub').textContent = m.isHub
        ? 'Khu An Toàn (+25% Tốc Chạy) • Quảng Trường • Phố Đông (Borin, Eldrin, Nội Thất) • Phòng Riêng • Đại Thánh Đường'
        : `Cấp khuyến nghị ${m.lvMin}–${m.lvMax} • Boss: ${m.bossName}`;
    }
    el.classList.remove('hidden', 'chapter-banner-anim');
    void el.offsetWidth;
    el.classList.add('chapter-banner-anim');
    if (this._bannerTimeoutId != null) clearTimeout(this._bannerTimeoutId);
    this._bannerTimeoutId = setTimeout(() => {
      this._bannerTimeoutId = null;
      el.classList.add('hidden');
    }, 2850);
  },

  syncBackToAccount() {
    if (!this.p) return;
    const hd = Account.heroes[this.p.id];
    if (!hd) return;
    hd.hp = Math.max(1, Math.round(this.p.hp));
    hd.mp = Math.max(0, Math.round(this.p.mp || 0));
    Account.save(false);
  },

  enterBattle(heroId, fromNetSync = false) {
    if (typeof Account !== 'undefined' && Account.isHeroUnlocked && !Account.isHeroUnlocked(heroId)) {
      if (fromNetSync) {
        heroId = 'kael';
        Account.activeHeroId = 'kael';
      } else {
        if (!Account.isHeroUnlocked(Account.activeHeroId)) Account.activeHeroId = 'kael';
        const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(heroId) : 'Hoàn thành cốt truyện để mở khóa';
        if (typeof UI !== 'undefined' && UI.toast) UI.toast(`🔒 ${getHeroDef(heroId).name} chưa mở khóa: ${reason}`, 'text-amber-300');
        return false;
      }
    }
    // If Client is still waiting in Co-op Lobby before Host started, keep them cleanly in Lobby instead of an empty Solo hub!
    if (NetMgr.isClient() && !NetMgr.isStarted() && !fromNetSync) {
      Account.activeHeroId = heroId;
      NetMgr.syncMyProfile();
      UI.openCoopModal();
      NetMgr.reenterClientBattle();
      return;
    }
    SFX.init();
    if (this.p && this.p.id !== heroId) this.syncBackToAccount();
    Account.activeHeroId = heroId;
    const hd = Account.heroes[heroId];
    Account.computeHeroStats(heroId);
    if (hd.hp <= 0) hd.hp = hd.stats.maxHp;
    if (typeof hd.mp !== 'number' || isNaN(hd.mp)) hd.mp = hd.stats.maxMp;

    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;

    const dashMod = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels)
      ? SkillTreeSys.getSkillMods(heroId, hd.skillLevels, hd.skillBranches, 'DASH')
      : { maxCharges: 1 };

    this.p = {
      id: heroId,
      peerId: (typeof NetMgr !== 'undefined' && NetMgr.getLocalId) ? NetMgr.getLocalId() : 'local',
      heroId,
      name: (typeof NetMgr !== 'undefined' && NetMgr.getLocalName) ? NetMgr.getLocalName() : getHeroDef(heroId).name,
      isRemote: false,
      x: 900, y: 1020, vx: 0, vy: 0, r: 18,
      facing: 1, dir: 'down', aimAngle: 0, moving: false,
      hp: hd.hp, maxHp: hd.stats.maxHp, mp: Math.min(hd.stats.maxMp, hd.mp), maxMp: hd.stats.maxMp, shield: 0,
      downed: false, downedTimer: 0, reviveProg: 0,
      atkCd: 0, attackCd: 0, swing: 0, swingTimer: 0, isAttacking: false,
      dashCd: 0, dashT: 0, dashCharges: dashMod.maxCharges || 1, dashMaxCharges: dashMod.maxCharges || 1, dashChargeTimer: 0, dashTrailT: 0,
      potCd: 0, iFrame: 0, hitFlash: 0, noMpCd: 0,
      atkCount: 0, comboStep: 0, combo: 0, comboTimer: 0, qiStacks: 0, qiTimer: 0, holyShieldCd: 6,
      eReactivateTimer: 0, primed4thShot: false,
      cd: { Q: 0, E: 0, R: 0 },
      skillCds: [0, 0, 0],
      buffs: {
        atk: 0, crit: 0, ls: 0, spd: 0, whirl: 0, mist: 0, bulletTime: 0, bulletTick: 0,
        skelFrenzy: 0, bloodRush: 0, stealthCrit: 0, vesperEResetWin: 0, undying: 0, crystalArmor: 0, dragonForm: 0,
        sylvanSwift: 0, resonance: 0,
        necroEmpowered: 0, necroDR: 0, necroPulseTick: 0, necroDmgBonus: 0.35, necroSpdBonus: 0.25, necroSplash: false, necroAwakened: false,
        ragnarShield: 0, ragnarReflect: false, ragnarAwakened: false,
        bloodThirst: 0, bloodThirstLs: 0, bloodThirstSpdBonus: 0.20, bloodThirstHaste: 0, bloodThirstAwakened: false,
        dragonSoul: 0, dragonSoulMult: 1.20, dragonSoulHaste: 0, dragonSoulAwakened: false,
        sylvanFieldSpd: 0
      },
      rooted: 0, slowed: 0, stunned: 0, poisoned: 0,
      ghosts: [],
      stats: hd.stats,
      weapon: hd.equip.weapon,
      skillLevels: hd.skillLevels || { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
      skillBranches: hd.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null }
    };

    const ts = document.getElementById('titleScreen');
    if (ts) ts.classList.add('hidden');
    document.getElementById('charSelectScreen').classList.add('hidden');
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('dialogueOverlay').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.remove('hidden');

    this.state = 'PLAYING';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    const initFloor = this.pendingMapFloor || 1;
    this.pendingMapFloor = null;
    this.loadMapInstance(Account.currentMapId || 0, true, null, initFloor);
    UI.syncHeroHUD();

    // Auto-start Co-op if Host enters battle directly via 'VÀO THÁNH ĐỊA!', or sync switched hero for Client!
    if (NetMgr.isHost() && !fromNetSync) {
      NetMgr.markHostStartedFromBattle();
    } else if (NetMgr.isClient() && NetMgr.isStarted()) {
      NetMgr.syncMyProfile();
    }
  },

  openHeroSelect() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (this.p && this.state === 'PLAYING') this.syncBackToAccount();
    const ts = document.getElementById('titleScreen');
    if (ts) ts.classList.add('hidden');
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('dialogueOverlay').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.add('hidden');
    document.getElementById('charSelectScreen').classList.remove('hidden');
    UI.currentModal = null;
    this.state = 'SELECT';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    UI.renderCharSelect();
  },

  returnToSelect() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (this.p) this.syncBackToAccount();
    if (!NetMgr.isCoop()) {
      this.cleanupCurrentMap({ resetPlayers: false });
    }
    const ts = document.getElementById('titleScreen');
    if (ts) ts.classList.add('hidden');
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('dialogueOverlay').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.add('hidden');
    document.getElementById('charSelectScreen').classList.remove('hidden');
    UI.currentModal = null;
    this.state = 'SELECT';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    UI.renderCharSelect();
  },

  returnToTitle() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    if (this.p) this.syncBackToAccount();
    else Account.save(false);
    if (NetMgr.isCoop()) NetMgr.disconnect(true);
    this.cleanupCurrentMap({ resetPlayers: true });
    this.suspendedMazeState = null;

    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('dialogueOverlay').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.add('hidden');
    document.getElementById('charSelectScreen').classList.add('hidden');
    const ts = document.getElementById('titleScreen');
    if (ts) ts.classList.remove('hidden');
    UI.currentModal = null;
    this.state = 'TITLE';
    UI.renderTitleScreen();
  },

  continueSavedGame() {
    if (!Account.hasExistingSave) {
      this.startNewGameNow();
      return;
    }
    this.enterBattle(Account.activeHeroId || 'kael');
  },

  confirmNewGame() {
    if (Account.hasExistingSave && typeof UI !== 'undefined' && UI.openNewGameConfirmModal) {
      UI.openNewGameConfirmModal();
      return;
    }
    this.startNewGameNow();
  },

  startNewGameNow() {
    if (typeof UI !== 'undefined' && UI.closeModal) {
      const mb = document.getElementById('modalBackdrop');
      if (mb) mb.classList.add('hidden');
      UI.currentModal = null;
    }
    if (Account.startNewGameSave) Account.startNewGameSave();
    this.p = null;
    this.suspendedMazeState = null;
    this.mazeCheckpoint = null;
    this.mapNpcs = [];
    this.enemies = [];
    this.props = [];
    this.activeBoss = null;
    this.enterBattle('kael');
    Account.hasExistingSave = true;
    Account.save(false);
    if (typeof UI !== 'undefined' && UI.toast) {
      UI.toast('✨ Đã khởi tạo hành trình mới từ Chương I (Bước 1/7)!', 'text-sky-300');
    }
  },

  /** Reset Boss / Mini-Boss & unlock Boss Door when Solo dies or Co-op wipes (no locked-out boss room!) */
  resetActiveBossEncounterOnWipe() {
    const m = this.currentMap, dg = this.dungeon, ds = this.dungeonState;
    if (!m || !dg || !ds || NetMgr.isClient()) return;
    let dirty = false;
    const bossWasActive = (ds.bossRitualState === 'active' || ds.bossRitualState === 'cutscene');

    if (bossWasActive) {
      ds.bossRitualState = 'idle';
      if (dg.bossDoor) dg.bossDoor.arenaLocked = false;
      this.bossCutscene = null;
      this.bossUlt = null;
      this.setLetterbox(false);
      this.targetCamZoom = 1.0;
      const ab = document.getElementById('bossAwakenBanner');
      if (ab) ab.classList.add('hidden');
      if (m.id === 6 && dg.iceCrystals) {
        for (let i = 0; i < dg.iceCrystals.length; i++) dg.iceCrystals[i].hp = dg.iceCrystals[i].maxHp;
        ds.iceCrystalsHp = dg.iceCrystals.map(c => c.maxHp);
      }
      if (dg.arenaPillars) {
        for (let i = 0; i < dg.arenaPillars.length; i++) dg.arenaPillars[i].intact = true;
        ds.arenaPillars = [true, true, true, true];
        ds.pillarCracked = [false, false, false, false];
      }
      dirty = true;
    }

    if (this.enemies && this.enemies.length > 0) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e) continue;
        const isChapterBossEnt = !!(e.isBoss && !e.isMiniBoss && !e.isEventBoss && !e.isRiftGuardian && e.mType !== 'mimic' && e.mType !== 'bloodwolf');
        const isFloorBossEnt = !!(e.isFloorBoss || e.isFloorSubBoss);
        const isInsideActiveBossRoom = !!(bossWasActive && dg.bossRoom && typeof DungeonGen !== 'undefined' && DungeonGen.isPointInsideRect(e.x, e.y, dg.bossRoom, 16));
        const isMiniBossActive = !!(
          (e.mType === 'goblin_warlord' && ds.goblinCampState === 'active') ||
          (e.mType === 'swamp_hydra' && ds.hydraDenState === 'active') ||
          (e.mType === 'swamp_scorpion_boss' && ds.scorpionDenState === 'active') ||
          (e.mType === 'bone_dragon' && ds.boneGraveyardState === 'active') ||
          (e.mType === 'desert_stalker' && ds.stalkerState === 'active') ||
          (e.roomGuard && ((ds.goblinCampState === 'active' && dg.goblinCamp && e.ownerRoomId === dg.goblinCamp.roomId) ||
            (ds.hydraDenState === 'active' && dg.hydraDen && e.ownerRoomId === dg.hydraDen.roomId) ||
            (ds.scorpionDenState === 'active' && dg.scorpionDen && e.ownerRoomId === dg.scorpionDen.roomId)))
        );
        if (isChapterBossEnt || isFloorBossEnt || isInsideActiveBossRoom || isMiniBossActive) {
          if (this.activeBoss === e) this.activeBoss = null;
          Pools.swapPop(this.enemies, i);
          dirty = true;
        }
      }
    }
    if (this.activeBoss && (!this.enemies || !this.enemies.includes(this.activeBoss) || this.activeBoss.hp <= 0)) {
      this.activeBoss = null;
    }
    if (ds.bossSpawned && !ds.bossDefeated) {
      ds.bossSpawned = false;
      ds.floorSubBossSpawned = false;
      dirty = true;
    }
    if (typeof document !== 'undefined' && document.getElementById) {
      const hideIds = ['hudBoss', 'bossArenaWarning', 'bossThreatBanner', 'bossAwakenBanner'];
      for (let i = 0; i < hideIds.length; i++) {
        const el = document.getElementById(hideIds[i]);
        if (el) el.classList.add('hidden');
      }
    }

    if (ds.goblinCampState === 'active') { ds.goblinCampState = 'idle'; dirty = true; }
    if (ds.hydraDenState === 'active') { ds.hydraDenState = 'idle'; dirty = true; }
    if (ds.scorpionDenState === 'active') { ds.scorpionDenState = 'idle'; dirty = true; }
    if (ds.boneGraveyardState === 'active') { ds.boneGraveyardState = 'idle'; dirty = true; }
    if (ds.stalkerState === 'active' || ds.stalkerState === 'ambush') {
      ds.stalkerState = 'idle';
      this.stalkerDarknessActive = false;
      this._stalkerPendingAmbush = null;
      dirty = true;
    }

    if (this.eProjs && this.eProjs.length > 0) {
      for (let i = this.eProjs.length - 1; i >= 0; i--) Pools.freeEProj(this.eProjs[i]);
      this.eProjs.length = 0;
    }
    if (this.telegraphs && this.telegraphs.length > 0) this.telegraphs.length = 0;
    if (this.zones && this.zones.length > 0) {
      for (let i = this.zones.length - 1; i >= 0; i--) {
        if (this.zones[i] && this.zones[i].isHazard) Pools.swapPop(this.zones, i);
      }
    }

    if (dirty && NetMgr.isHost() && this.getSerializableDungeonState) {
      NetMgr.emitDungeonState(this.getSerializableDungeonState());
    }
  },

  respawnAtHub() {
    if (!this.p) return;
    this.resetActiveBossEncounterOnWipe();
    this.cleanupCurrentMap({ resetPlayers: true });
    const hd = Account.heroes[this.p.id];
    Account.computeHeroStats(this.p.id);
    this.p.hp = hd.stats.maxHp;
    this.p.mp = hd.stats.maxMp;
    this.p.shield = 0;
    this.p.shieldTimer = 0;
    this.p.combo = 0;
    this.p.downed = false;
    this.suspendedMazeState = null;
    const dOv = document.getElementById('deathOverlay');
    if (dOv) dOv.classList.add('hidden');
    this.state = 'PLAYING';
    this._deadFrameRendered = false;
    this.loadMapInstance(0, true);
    this.startGameLoop();
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    UI.toast('🏛️ Nữ Tu Sĩ Seraphina đã hồi sinh đầy HP & Mana tại Thánh Địa!', 'text-pink-300');
  },

  respawnAtCampfire() {
    if (!this.p) { this.respawnAtHub(); return; }
    this.resetActiveBossEncounterOnWipe();
    this._resetActorCombatStatuses(this.p);
    if (this.currentMap && this.currentMap.isDomain && this.suspendedMazeState) {
      const hd = Account.heroes[this.p.id];
      Account.computeHeroStats(this.p.id);
      this.p.hp = hd.stats.maxHp;
      this.p.mp = hd.stats.maxMp;
      this.p.shield = 0;
      this.p.shieldTimer = 0;
      this.p.combo = 0;
      this.p.downed = false;
      const dOv = document.getElementById('deathOverlay');
      if (dOv) dOv.classList.add('hidden');
      this.state = 'PLAYING';
      this._deadFrameRendered = false;
      this.exitDomainToMaze();
      return;
    }
    if (!this.mazeCheckpoint) { this.respawnAtHub(); return; }
    const hd = Account.heroes[this.p.id];
    Account.computeHeroStats(this.p.id);
    const cfRm = this.dungeon ? DungeonGen.findRoomAt(this.dungeon, this.mazeCheckpoint.x, this.mazeCheckpoint.y) : null;
    const sp = this.dungeon
      ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, this.mazeCheckpoint.x, this.mazeCheckpoint.y, 18, cfRm)
      : { x: this.mazeCheckpoint.x, y: this.mazeCheckpoint.y };
    this.p.hp = hd.stats.maxHp;
    this.p.mp = hd.stats.maxMp;
    this.p.shield = 0;
    this.grantActorShield(this.p, Math.round(hd.stats.maxHp * 0.25), SHIELD_DURATION_SEC, { skipPowerBonus: true });
    this.p.x = sp.x; this.p.y = sp.y;
    this.p.lastSafeX = sp.x; this.p.lastSafeY = sp.y;
    this.p.iFrame = 2.0;
    this.p.downed = false;
    this.hitstop = 0;
    this.shake = 0;
    const dOv = document.getElementById('deathOverlay');
    if (dOv) dOv.classList.add('hidden');
    this.state = 'PLAYING';
    this._deadFrameRendered = false;
    this.startGameLoop();
    SFX.play('lvl');
    UI.toast('🔥 Đã hồi sinh tại Lửa Trại trong mê cung!', 'text-emerald-300');
  },

  toggleAutoAim() {
    this.autoAim = !this.autoAim;
    const b = document.getElementById('btnAutoAim');
    b.innerHTML = this.autoAim ? 'AUTO<br>AIM: BẬT' : 'AUTO<br>AIM: TẮT';
    b.className = this.autoAim
      ? 'rpg-btn px-2 py-1.5 rounded-xl bg-emerald-500 text-slate-950 text-[10px] font-extrabold leading-tight'
      : 'rpg-btn px-2 py-1.5 rounded-xl bg-slate-700 text-slate-200 text-[10px] font-extrabold leading-tight';
  },

  toggleAutoAtk() {
    this.autoAtk = !this.autoAtk;
    const b = document.getElementById('btnAutoAtk');
    b.innerHTML = this.autoAtk ? 'TỰ ĐÁNH<br>BẬT' : 'TỰ ĐÁNH<br>TẮT';
    b.className = this.autoAtk
      ? 'rpg-btn px-2 py-1.5 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-extrabold leading-tight'
      : 'rpg-btn px-2 py-1.5 rounded-xl bg-slate-700 text-slate-200 text-[10px] font-extrabold leading-tight';
  },

  getAim() {
    const p = this.p;
    if (!p) return 0;
    if (typeof MobileControls !== 'undefined' && MobileControls.isActive()) {
      return MobileControls.getSmartAim(p);
    }
    if (this.autoAim) {
      // Aim at nearest enemy OR Void Meteor Rift Crystal (squared distance, zero array spread!)
      let best = null, bdSq = 640 * 640;
      const enemyIter = NetMgr.isClient()
        ? NetInterpolator.getRemoteEnemies().values()
        : this.enemies;
      for (const e of enemyIter) {
        if (!e || e.hp <= 0) continue;
        const d2 = distSq(p.x, p.y, e.x, e.y);
        if (d2 < bdSq) { bdSq = d2; best = e; }
      }
      const cEv = NetMgr.isClient() && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
      const crystals = (cEv && cEv.k === 'meteor_storm')
        ? (cEv.cr || [])
        : (this.activeEvent && this.activeEvent.type === 'meteor_storm' ? (this.activeEvent.crystals || []) : []);
      for (let i = 0; i < crystals.length; i++) {
        const cr = crystals[i];
        if (!cr || cr.hp <= 0) continue;
        const d2 = distSq(p.x, p.y, cr.x, cr.y);
        if (d2 < bdSq) { bdSq = d2; best = cr; }
      }
      if (best) return Math.atan2(best.y - p.y, best.x - p.x);
    }
    return Math.atan2(Input.wy - p.y, Input.wx - p.x);
  },

  hasClientAutoAtkTarget() {
    const p = this.p, m = this.currentMap;
    if (!p || !m || m.isHub || p.downed) return false;
    const st = Account.heroes[p.id].stats;
    const maxD = Math.max((st.range || 100) + 90, 520);
    const maxDSq = maxD * maxD;
    for (const e of NetInterpolator.getRemoteEnemies().values()) {
      if (e.hp > 0 && distSq(p.x, p.y, e.x, e.y) < maxDSq) return true;
    }
    return false;
  },

  tryDash() {
    if (this.isAutoWalking) this.cancelAutoWalk();
    if (!this.p || this.p.downed || this.bossCutscene) return;
    let dx = Input.joyX, dy = Input.joyY;
    if (Input.keys['w'] || Input.keys['arrowup']) dy -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) dy += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) dx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) dx += 1;
    this.performDash(this.p, dx, dy, this.getAim());
  },

  performDash(actor, dx = null, dy = null, forcedAim = null) {
    if (!actor || actor.downed) return false;
    const isLocal = actor === this.p;
    if (isLocal && Account.devilPact && Account.devilPact.id === 'no_dash_crit' && Account.devilPact.rem > 0) {
      UI.toast('⛓️ Khế Ước Bất Động đang khóa kỹ năng Lướt!', 'text-rose-400');
      return false;
    }
    const st = this.getActorStats(actor);
    const dashMod = this.getActorSkillMods(actor, 'DASH');
    const maxCharges = dashMod.maxCharges || 1;
    actor.dashMaxCharges = maxCharges;
    if (typeof actor.dashCharges !== 'number') actor.dashCharges = maxCharges;

    if (actor.dashCharges <= 0 && actor.dashCd > 0) return false;
    if (actor.dashT > 0.05) return false;

    const baseCd = 1.8 * (1 - (st.cdr || 0) / 100) * (dashMod.cdMult || 1.0);
    if (maxCharges > 1) {
      actor.dashCharges = Math.max(0, actor.dashCharges - 1);
      if (actor.dashChargeTimer <= 0) actor.dashChargeTimer = baseCd;
      actor.dashCd = actor.dashCharges <= 0 ? actor.dashChargeTimer : 0.14;
    } else {
      actor.dashCharges = 0;
      actor.dashCd = baseCd;
    }
    actor.dashT = 0.19;
    actor.iFrame = 0.36;
    actor.dashTrailT = 0;

    if (dx === null || dy === null || (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05)) {
      const aim = forcedAim !== null ? forcedAim : (actor.aimAngle || 0);
      dx = Math.cos(aim); dy = Math.sin(aim);
    }

    if (isLocal && NetMgr.isClient()) {
      NetMgr.sendClientAction({ type: 'DASH', dx, dy, aim: forcedAim !== null ? forcedAim : this.getAim() });
      SFX.play('dash');
      return true;
    }

    if (isLocal) SFX.play('dash');
    if (NetMgr.isHost()) {
      NetMgr.emitCombatVfx(actor.peerId || actor.id, 'DASH', 'DASH', actor.x, actor.y, actor.aimAngle || 0, st.weaponType, actor.heroId || actor.id, dashMod.branch, dashMod.lv);
    }

    // DASH Branch A (Lv.2+): Perfect Counter Dodge when dashing near enemy bullets/telegraphs -> refund 2.0s Q/E/R CD!
    if (dashMod.perfectDodge && !this.currentMap.isHub) {
      let nearDanger = false;
      for (const ep of this.eProjs) {
        if (dist(actor.x, actor.y, ep.x, ep.y) <= 105) { nearDanger = true; break; }
      }
      if (!nearDanger) {
        for (const tg of this.telegraphs) {
          if (dist(actor.x, actor.y, tg.x, tg.y) <= tg.r + 34) { nearDanger = true; break; }
        }
      }
      if (nearDanger) {
        actor.cd.Q = Math.max(0, actor.cd.Q - 2.0);
        actor.cd.E = Math.max(0, actor.cd.E - 2.0);
        actor.cd.R = Math.max(0, actor.cd.R - 2.0);
        actor.skillCds = [actor.cd.Q, actor.cd.E, actor.cd.R];
        actor.iFrame = Math.max(actor.iFrame, 0.75);
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 78, life: 0.25, maxLife: 0.25, color: '#fde047', full: true });
        Pools.spawnFloat(actor.x, this.playerFloatY(actor, 44), '✨ PHẢN ĐÒN! (-2s CD)', '#fde047', 15, 0.85, true);
        if (NetMgr.isHost()) NetMgr.emitVfxAoe(actor.x, actor.y, 78, '#fde047');
        if (isLocal) SFX.play('crit');
      }
    }

    // DASH Branch B (Lv.2+): Elemental Trail zone left at dash start
    if (dashMod.elemTrail && !this.currentMap.isHub) {
      const elemCol = (typeof SkillTreeSys !== 'undefined' && SkillTreeSys.getHeroTree(actor.heroId || actor.id).color) || '#fb923c';
      this.addZone({
        type: 'dash_trail', ownerId: actor.peerId || actor.id, ownerActor: actor,
        x: actor.x, y: actor.y, r: 66, life: 2.6, tick: 0, mult: 0.65, color: elemCol,
        status: dashMod.element === 'frost' ? 'slow' : dashMod.element === 'poison' ? 'poison' : 'burn'
      });
    }
    return true;
  },

  usePotion() {
    return this.useAlchemyPotion('potion_hp');
  },

  useAlchemyPotion(potId = 'potion_hp') {
    const p = this.p;
    if (!p || p.downed) return false;
    const def = (typeof ALCHEMY_POTIONS !== 'undefined') ? ALCHEMY_POTIONS[potId] : null;
    if (!def) return false;
    const hd = Account.heroes[p.id];
    if (!hd || !hd.stats) return false;
    const st = hd.stats;
    if (!p.potCds) p.potCds = { potion_hp: 0, potion_mp: 0, potion_patk: 0, potion_matk: 0, potion_aspd: 0 };
    if ((p.potCds[potId] || 0) > 0) return false;
    if (Account.getPotionCount(potId) <= 0) {
      if (this.time - (this._lastEmptyPotToast || 0) > 1.2) {
        this._lastEmptyPotToast = this.time;
        UI.toast(`🧪 Hết ${def.name}! Hãy chế thêm tại Bàn Luyện Kim (Eldrin) hoặc Tab Dược Phẩm!`, 'text-amber-300');
      }
      return false;
    }

    if (def.kind === 'instant_hp') {
      if (p.hp >= st.maxHp - 1) return false;
      Account.addPotion(potId, -1);
      p.potCds[potId] = def.cd || 8;
      p.potCd = p.potCds[potId];
      const healAmt = Math.round(st.maxHp * (def.healPct || 0.45));
      this.healActor(p, healAmt, { isDirectSkillHeal: true });
      if (NetMgr.isClient()) NetMgr.notifyClientHeal(healAmt, false);
      SFX.play('equip');
      Account.save(false);
      return true;
    }

    if (def.kind === 'instant_mp') {
      if ((p.mp || 0) >= st.maxMp - 1) return false;
      Account.addPotion(potId, -1);
      p.potCds[potId] = def.cd || 8;
      const mpGain = Math.min(st.maxMp - (p.mp || 0), Math.round(st.maxMp * (def.mpPct || 0.55)));
      p.mp = Math.min(st.maxMp, (p.mp || 0) + mpGain);
      Pools.spawnFloat(p.x, this.playerFloatY(p, 46), `+${Math.round(mpGain)} MP`, '#38bdf8', 15, 0.85, false);
      SFX.play('equip');
      Account.save(false);
      return true;
    }

    if (def.kind === 'buff' && def.buffKey) {
      Account.addPotion(potId, -1);
      p.potCds[potId] = def.cd || 1.0;
      if (!Account.alchemyBuffs) Account.alchemyBuffs = createEmptyAlchemyBuffs();
      Account.alchemyBuffs[def.buffKey] = def.durSec || 180;
      Account.computeHeroStats(p.id);
      if (NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncMyProfile) NetMgr.syncMyProfile();
      Pools.spawnFloat(p.x, this.playerFloatY(p, 48), `${def.icon} ${def.effectShort}`, def.color, 15, 1.05, true);
      SFX.play('lvl');
      Account.save(false);
      return true;
    }
    return false;
  },

  useOasisElixir() {
    const p = this.p;
    if (!p || p.downed) return false;
    const def = (typeof SPECIAL_ITEMS !== 'undefined' && SPECIAL_ITEMS.oasis_elixir)
      ? SPECIAL_ITEMS.oasis_elixir
      : { name: 'Bình Cam Lộ Ốc Đảo', healPct: 0.55, immuneSec: 6.0, cd: 1.0 };
    if ((Account.getMaterialCount ? Account.getMaterialCount('oasis_elixir') : 0) <= 0) {
      if ((this.time - (this._lastEmptyOasisToast || -10)) > 2.2) {
        this._lastEmptyOasisToast = this.time;
        UI.toast('💧 Hết Bình Cam Lộ Ốc Đảo! Hãy săn Rồng Xương Sa Mạc hoặc Sát Thủ Báo Tử tại Chương III!', 'text-amber-300');
      }
      return false;
    }
    p.potCds = p.potCds || {};
    if ((p.potCds.oasis_elixir || 0) > 0) return false;
    const st = Account.heroes[p.id] ? Account.heroes[p.id].stats : this.getActorStats(p);
    const inSandstorm = (p.sandstormBlind || 0) > 0 || (p.sandstormBurn || 0) > 0;
    if (!inSandstorm && p.hp >= st.maxHp - 1 && (p.sandstormImmune || 0) > 1.0) return false;

    Account.addMaterial('oasis_elixir', -1);
    p.potCds.oasis_elixir = def.cd || 1.0;
    p.sandstormBlind = 0;
    p.sandstormBurn = 0;
    p.sandstormImmune = def.immuneSec || 6.0;
    const healAmt = Math.round(st.maxHp * (def.healPct || 0.55));
    this.healActor(p, healAmt, { isDirectSkillHeal: true });
    Pools.spawnFloat(p.x, this.playerFloatY(p, 54), '💧 CAM LỘ ỐC ĐẢO! GIẢI BÃO CÁT!', '#2dd4bf', 16, 1.15, true);
    SFX.play('lvl');
    if (NetMgr.isClient()) {
      NetMgr.sendClientAction({ type: 'INTERACT', kind: 'use_oasis_elixir', healAmt });
    }
    Account.save(false);
    return true;
  },

  getNearbyResettableBossKey() {
    if (!this.p || !this.dungeon || !this.dungeonState) return null;
    const dg = this.dungeon, p = this.p, m = this.currentMap;
    const snap = NetMgr.isClient() && NetInterpolator.getLastSnapshot ? NetInterpolator.getLastSnapshot() : null;
    if (dg.goblinCamp && dg.goblinCamp.drumPos && dist(p.x, p.y, dg.goblinCamp.drumPos.x, dg.goblinCamp.drumPos.y) <= 135) {
      const mbCd = NetMgr.isClient() ? ((snap && snap.mbc) || 0) : this.getMiniBossCooldownSec('goblin_warlord');
      if (mbCd > 0) return 'goblin_warlord';
    }
    if (dg.hydraDen && dg.hydraDen.nestPos && dist(p.x, p.y, dg.hydraDen.nestPos.x, dg.hydraDen.nestPos.y) <= 135) {
      const hCd = NetMgr.isClient() ? ((snap && snap.hc) || 0) : this.getMiniBossCooldownSec('swamp_hydra');
      if (hCd > 0) return 'swamp_hydra';
    }
    if (dg.scorpionDen && dg.scorpionDen.nestPos && dist(p.x, p.y, dg.scorpionDen.nestPos.x, dg.scorpionDen.nestPos.y) <= 135) {
      const sCd = NetMgr.isClient() ? ((snap && snap.sc) || 0) : this.getMiniBossCooldownSec('swamp_scorpion_boss');
      if (sCd > 0) return 'swamp_scorpion_boss';
    }
    if (dg.boneGraveyard && dg.boneGraveyard.nestPos && dist(p.x, p.y, dg.boneGraveyard.nestPos.x, dg.boneGraveyard.nestPos.y) <= 135) {
      const bdCd = NetMgr.isClient() ? ((snap && snap.bdc) || 0) : this.getMiniBossCooldownSec('bone_dragon');
      if (bdCd > 0) return 'bone_dragon';
    }
    if (dg.bossPos && dist(p.x, p.y, dg.bossPos.x, dg.bossPos.y) <= 145) {
      const bCd = NetMgr.isClient() ? ((snap && snap.bc) || 0) : this.getBossCooldownSec(m.id);
      if (bCd > 0) return getBossRespawnKey(m.id);
    }
    return null;
  },

  tryUseBossResetToken(targetKey = null) {
    const key = targetKey || this.getNearbyResettableBossKey();
    if (!key) {
      UI.toast('⏳ Hãy đứng gần Bàn Thờ Boss, Trống Chiến hoặc Miếu/Hang Mini-Boss đang đếm ngược để dùng Lệnh Bài!', 'text-amber-300');
      return false;
    }
    if (Account.getMaterialCount('boss_reset_token') <= 0) {
      UI.toast('⏳ Bạn chưa có Lệnh Bài Tái Chiến (rơi 4% từ Mini-Boss)!', 'text-rose-300');
      return false;
    }
    Account.addMaterial('boss_reset_token', -1);
    if (NetMgr.isClient()) {
      NetMgr.sendClientAction({ type: 'INTERACT', kind: 'use_boss_reset_token', bossKey: key });
      SFX.play('lvl');
      Account.save(false);
      return true;
    }
    return this.executeDungeonInteract('use_boss_reset_token', { bossKey: key }, this.p);
  },

  getGoblinCampAliveGuards() {
    if (!this.dungeon || !this.dungeon.goblinCamp) return 0;
    if (NetMgr.isClient()) {
      const rm = this.dungeon.goblinCamp.room;
      let cnt = 0;
      for (const re of NetInterpolator.getRemoteEnemies().values()) {
        if (re.hp > 0 && !re.isBoss && DungeonGen.isPointInsideRect(re.x, re.y, rm)) cnt++;
      }
      return cnt;
    }
    let cnt = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e && e.isGoblinCampGuard && e.hp > 0) cnt++;
    }
    return cnt;
  },

  getCh2DenAliveGuards(kind) {
    if (!this.dungeon) return 0;
    const den = kind === 'hydra' ? this.dungeon.hydraDen : this.dungeon.scorpionDen;
    if (!den) return 0;
    if (NetMgr.isClient()) {
      const rm = den.room;
      let cnt = 0;
      for (const re of NetInterpolator.getRemoteEnemies().values()) {
        if (re.hp > 0 && !re.isBoss && DungeonGen.isPointInsideRect(re.x, re.y, rm)) cnt++;
      }
      return cnt;
    }
    const flag = kind === 'hydra' ? 'isHydraDenGuard' : 'isScorpionDenGuard';
    let cnt = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e && e[flag] && e.hp > 0) cnt++;
    }
    return cnt;
  },

  healPlayer(amt, opts = null) {
    return this.healActor(this.p, amt, opts);
  },

  /**
   * Apply Crowd Control with nerfed durations & 5.0s Boss CC Immunity:
   * - stun:   normal 0.85s | Boss 0.30s
   * - freeze: normal 1.10s | Boss 0.40s
   * - root:   normal 1.40s | Boss heavySlow 1.40s (-35% speed)
   */
  getEnemyEffAtk(e) {
    if (!e) return 0;
    let atk = (e.atk || 0) * ((e.voidWeak || 0) > 0 ? 0.80 : 1.0);
    if (e.mType === 'bloodwolf' && e.maxHp > 0) {
      const missingHpPct = Math.max(0, Math.min(1, 1 - e.hp / e.maxHp));
      atk *= (1 + missingHpPct * 0.85);
    }
    return atk;
  },

  applyEnemyCC(e, status, customDur = null, opts = null) {
    if (!e || e.hp <= 0 || !status) return false;
    const ignoreImmunity = !!(opts && opts.ignoreImmunity);
    if (status === 'stun' || status === 'freeze') {
      if (e.isBoss) {
        if (!ignoreImmunity && (e.ccImmuneTimer || 0) > 0) {
          if ((e._ccImmuneFloatCd || 0) <= 0) {
            e._ccImmuneFloatCd = 0.65;
            Pools.spawnFloat(e.x, e.y - 44, '🛡️ Miễn Khống Chế', '#cbd5e1', 13, 0.72, false);
          }
          return false;
        }
        const bossCap = (opts && opts.capOverride) ? Math.min(0.50, opts.capOverride) : (status === 'stun' ? 0.30 : 0.40);
        const dur = customDur !== null ? Math.min(bossCap, customDur) : bossCap;
        if (status === 'stun') e.stun = Math.max(e.stun || 0, dur);
        else e.freeze = Math.max(e.freeze || 0, dur);
        e.ccImmuneTimer = 5.0;
        return true;
      }
      const normDefault = (opts && opts.capOverride) ? Math.min(1.50, opts.capOverride) : (status === 'stun' ? 0.85 : 1.10);
      const dur = customDur !== null ? Math.min(normDefault, customDur) : normDefault;
      if (status === 'stun') e.stun = Math.max(e.stun || 0, dur);
      else e.freeze = Math.max(e.freeze || 0, dur);
      return true;
    }
    if (status === 'root') {
      const dur = customDur !== null ? Math.min(1.40, customDur) : 1.40;
      if (e.isBoss) {
        e.heavySlow = Math.max(e.heavySlow || 0, dur);
      } else {
        e.root = Math.max(e.root || 0, dur);
        e.rootedTimer = Math.max(e.rootedTimer || 0, dur);
      }
      return true;
    }
    if (status === 'slow') {
      const dur = customDur !== null ? customDur : 2.5;
      e.slow = Math.max(e.slow || 0, dur);
      return true;
    }
    return false;
  },

  healActor(actor, amt, opts = null) {
    if (!actor || amt <= 0) return 0;
    const st = this.getActorStats(actor);
    const maxHp = st.maxHp || actor.maxHp || 200;
    const healBonus = (st && st.artFlags && st.artFlags.healBonusPct) ? (1 + st.artFlags.healBonusPct / 100) : 1.0;
    let allowedHeal = amt * healBonus;
    // Giới hạn tổng hồi máu từ hút máu/nội tại <= 8% Max HP / giây (bỏ qua nếu là Bình Máu hoặc chiêu hồi máu trực tiếp)
    if (!(opts && opts.isDirectSkillHeal)) {
      const nowSec = this.time || 0;
      if (actor._lsWinStart === undefined || (nowSec - actor._lsWinStart) >= 1.0) {
        actor._lsWinStart = nowSec;
        actor._lsHealedInWin = 0;
      }
      const capPerSec = maxHp * 0.08;
      const remCap = Math.max(0, capPerSec - (actor._lsHealedInWin || 0));
      allowedHeal = Math.min(allowedHeal, remCap);
    }
    if (allowedHeal <= 0.001) return 0;
    const missing = Math.max(0, maxHp - actor.hp);
    const actualHeal = Math.min(missing, allowedHeal);
    actor.hp += actualHeal;
    if (!(opts && opts.isDirectSkillHeal)) {
      actor._lsHealedInWin = (actor._lsHealedInWin || 0) + actualHeal;
    }
    // Note: Vlad overheal-to-Blood-Shield has been completely removed per design! Healing caps strictly at maxHp.
    if (actualHeal >= 4 && (actor === this.p || !NetMgr.isClient())) {
      Pools.spawnFloat(actor.x, this.playerFloatY(actor, 36), `+${fmt(actualHeal)} HP`, '#4ade80', 15, 0.78, false);
    }
    return actualHeal;
  },

  /* ==================== STORY TARGET RESOLVER & ZERO-LAG A* CLICK-TO-AUTO-WALK ==================== */
  getActiveStoryTarget(outBuf = null) {
    const m = this.currentMap, p = this.p;
    if (!m || !p || typeof Account === 'undefined') return null;
    const out = outBuf || this._storyTargetBuf;
    const zone = m.isHub ? (this.hubSubZone || 'city') : null;
    const ch1Step = (typeof Account.getCh1Step === 'function') ? Account.getCh1Step() : 7;
    const hasCh1 = (typeof STORY_CH1 !== 'undefined') && ch1Step < 7;
    const sq = (typeof Account.getCurrentStoryQuest === 'function') ? Account.getCurrentStoryQuest() : null;
    const sqDone = !!(sq && Account.isStoryQuestComplete && Account.isStoryQuestComplete(sq));
    const earlyLore = hasCh1 || !sq || sq.chapter < 7;

    const setT = (x, y, label, entity, type, npcId = null, interactR = 84) => {
      if (!isFinite(x) || !isFinite(y)) return null;
      let cleanLbl = String(label || 'Mục Tiêu Cốt Truyện');
      if (earlyLore) cleanLbl = cleanLbl.replace(/hư không/gi, 'Ma Vương');
      out.x = x; out.y = y; out.label = cleanLbl;
      out.entity = entity || null; out.type = type || 'point';
      out.npcId = npcId; out.interactR = interactR;
      return out;
    };

    const findNpc = (id) => {
      if (!this.mapNpcs) return null;
      for (let i = 0; i < this.mapNpcs.length; i++) {
        if (this.mapNpcs[i] && this.mapNpcs[i].id === id) return this.mapNpcs[i];
      }
      return null;
    };

    const hubExit = () => {
      if (!m.isHub) return null;
      if (zone === 'house' && typeof HOUSE_LAYOUT !== 'undefined' && HOUSE_LAYOUT.exitDoor) {
        const ex = HOUSE_LAYOUT.exitDoor;
        return setT(ex.x, ex.y, 'Ra Khỏi Phòng Riêng', ex, 'door', null, 72);
      }
      if (zone === 'sanctuary' && typeof SANCTUARY_LAYOUT !== 'undefined' && SANCTUARY_LAYOUT.exitDoor) {
        const ex = SANCTUARY_LAYOUT.exitDoor;
        return setT(ex.x, ex.y, 'Ra Quảng Trường Thành Phố', ex, 'door', null, 82);
      }
      return null;
    };

    const portalToHub = () => {
      if (m.isDomain && m.returnPortal) {
        return setT(m.returnPortal.x, m.returnPortal.y, 'Bước Ra Cổng (Về Mê Cung)', m.returnPortal, 'portal', null, 76);
      }
      if (m.returnPortal) {
        return setT(m.returnPortal.x, m.returnPortal.y, 'Cổng Về Thành Phố Aetheria', m.returnPortal, 'portal', null, 76);
      }
      return null;
    };

    const portalToChapter = (targetCh, customLbl = '') => {
      if (m.isHub) {
        const ex = hubExit();
        if (ex) return ex;
        if (targetCh === 1 && m.nextPortal) {
          return setT(m.nextPortal.x, m.nextPortal.y, customLbl || 'Cổng Nam → Rừng Biên Giới Ch.I', m.nextPortal, 'portal', null, 80);
        }
        if (m.waystone) {
          return setT(m.waystone.x, m.waystone.y, customLbl || `Bàn Đá Dịch Chuyển → Chương ${targetCh}`, m.waystone, 'waystone', null, 86);
        }
        if (m.nextPortal) {
          return setT(m.nextPortal.x, m.nextPortal.y, customLbl || m.nextPortal.label, m.nextPortal, 'portal', null, 80);
        }
        return null;
      }
      if (m.isDomain && m.returnPortal) {
        return setT(m.returnPortal.x, m.returnPortal.y, 'Bước Ra Cổng (Về Mê Cung)', m.returnPortal, 'portal', null, 76);
      }
      const bossDead = !!(Account.defeatedBossMaps && Account.defeatedBossMaps[m.id]) || !!(this.dungeonState && this.dungeonState.bossRitualState === 'defeated');
      if (m.nextPortal && m.nextPortal.targetMapId === targetCh && bossDead && Account.isMapUnlocked(targetCh)) {
        return setT(m.nextPortal.x, m.nextPortal.y, customLbl || m.nextPortal.label, m.nextPortal, 'portal', null, 80);
      }
      return portalToHub();
    };

    const findNearestUnbrokenSeal = () => {
      const dg = this.dungeon, ds = this.dungeonState;
      if (!dg || !dg.sealPillars || !dg.sealPillars.length) return null;
      let best = null, bestD2 = Infinity;
      for (let i = 0; i < dg.sealPillars.length; i++) {
        const sp = dg.sealPillars[i];
        if (!sp || sp.broken || (ds && ds.brokenSeals && ds.brokenSeals[sp.index])) continue;
        const d2 = distSq(p.x, p.y, sp.x, sp.y);
        if (d2 < bestD2) { bestD2 = d2; best = sp; }
      }
      return best;
    };

    const findLiveEnemy = (pred) => {
      const iter = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined')
        ? NetInterpolator.getRemoteEnemies().values()
        : (this.enemies || []);
      for (const en of iter) {
        if (en && en.hp > 0 && pred(en)) return en;
      }
      return null;
    };

    // 1) Multi-Floor Chapter I Active Floor Wayfinding (F1 / F2 / F3 — synced with Floor Boss state!)
    if (m.id === 1 && !m.isDomain && this.dungeon && this.dungeon.totalFloors > 1) {
      const dg = this.dungeon, ds = this.dungeonState || {};
      const talkedMap = (Account.storyProgress && Account.storyProgress.talkedNpcs) || {};
      const fepOpen = !!(dg.floorExitPortal && ((dg.floorExitPortal.unlocked && dg.floorExitPortal.locked !== true) || ds.bossDefeated || ds.floorExitUnlocked));
      if (dg.floor === 1) {
        if (fepOpen) {
          return setT(dg.floorExitPortal.x, dg.floorExitPortal.y, dg.floorExitPortal.label, dg.floorExitPortal, 'portal', null, 80);
        }
        const wl = findLiveEnemy(e => this.isEntityCurrentFloorBoss(e) || e.bossId === 'boss_ch1_f1_goblin_warlord' || e.mType === 'goblin_warlord');
        if (wl) return setT(wl.x, wl.y, 'Hạ Thủ Lĩnh Chiến Trống', wl, 'combat', null, 128);
        const ba = findNpc('npc_woodcutter_ba');
        if (ba && !talkedMap.npc_woodcutter_ba && !(Account.hasSeenScene && Account.hasSeenScene('ch1_forest_gate'))) {
          return setT(ba.x, ba.y, `Gặp ${ba.name}`, ba, 'npc', ba.id, 84);
        }
        // Nearest intact Goblin War Drum
        if (dg.warDrums && dg.warDrums.length > 0) {
          let bestDrum = null, bestD2 = Infinity;
          for (const wd of dg.warDrums) {
            if (!wd || wd.destroyed) continue;
            const d2 = distSq(p.x, p.y, wd.x, wd.y);
            if (d2 < bestD2) { bestD2 = d2; bestDrum = wd; }
          }
          if (bestDrum) {
            const rem = dg.warDrums.filter(d => !d.destroyed).length;
            return setT(bestDrum.x, bestDrum.y, `Phá ${bestDrum.label} (còn ${rem})`, bestDrum, 'combat', null, 94);
          }
        }
        if (dg.bossPos) return setT(dg.bossPos.x, dg.bossPos.y, 'Tiến vào Trận Địa Thủ Lĩnh Chiến Trống', dg.bossPos, 'point', null, 110);
      } else if (dg.floor === 2) {
        if (fepOpen) {
          return setT(dg.floorExitPortal.x, dg.floorExitPortal.y, dg.floorExitPortal.label, dg.floorExitPortal, 'portal', null, 80);
        }
        const sm = findLiveEnemy(e => this.isEntityCurrentFloorBoss(e) || e.bossId === 'boss_ch1_f2_slime_matriarch' || e.mType === 'slime_matriarch');
        if (sm) return setT(sm.x, sm.y, 'Hạ Mẫu Thể Slime Tím', sm, 'combat', null, 128);
        const kn = findNpc('npc_lost_knight_ch1');
        if (kn && !talkedMap.npc_lost_knight_ch1) {
          return setT(kn.x, kn.y, `Gặp ${kn.name}`, kn, 'npc', kn.id, 84);
        }
        if (dg.patrolShards && dg.patrolShards.length > 0) {
          let bestSh = null, bestD2 = Infinity;
          for (const sh of dg.patrolShards) {
            if (!sh || sh.collected) continue;
            const d2 = distSq(p.x, p.y, sh.x, sh.y);
            if (d2 < bestD2) { bestD2 = d2; bestSh = sh; }
          }
          if (bestSh) {
            const got = dg.patrolShards.filter(s => s.collected).length;
            return setT(bestSh.x, bestSh.y, `Thu hồi ${bestSh.label} (${got}/${dg.patrolShards.length})`, bestSh, 'object', null, 84);
          }
        }
        if (dg.bossPos) return setT(dg.bossPos.x, dg.bossPos.y, 'Tiến vào Phòng Mẫu Thể Slime Tím', dg.bossPos, 'point', null, 110);
      } else if (dg.floor >= 3) {
        const sk = findLiveEnemy(e => this.isEntityCurrentFloorBoss(e) || (e.isBoss && (e.bossSprite === 'slime_king' || e.mType === 'slime')));
        if (sk) return setT(sk.x, sk.y, 'Hạ Vua Slime Hoàng Kim', sk, 'combat', null, 138);
        if (!ds.bossDefeated && ds.bossRitualState !== 'defeated' && (!hasCh1 || ch1Step < 6) && dg.bossPos) {
          return setT(dg.bossPos.x, dg.bossPos.y, 'Bệ Vương Miện Cổ — Triệu Hồi Vua Slime', dg.bossPos, 'ritual', null, 102);
        }
        if (ds.bossDefeated && m.returnPortal) {
          return portalToHub();
        }
        if (ch1Step >= 6 && hasCh1) {
          return portalToHub();
        }
        return portalToHub();
      }
    }

    // 1B) Detailed Chapter I Narrative Steps (Step 0..6, focused on Ma Vương & minions)
    if (hasCh1) {
      if (ch1Step === 0) {
        if (!m.isHub) return portalToHub();
        const ex = hubExit(); if (ex) return ex;
        const npc = findNpc('npc_nyx') || findNpc('eldrin');
        if (npc) return setT(npc.x, npc.y, `Gặp ${npc.name} tại Quảng Trường`, npc, 'npc', npc.id, 84);
        return setT(2800, 1200, 'Đến Quảng Trường gặp Nyx', null, 'point', null, 84);
      }
      if (ch1Step === 1) {
        if (!m.isHub) return portalToHub();
        const ex = hubExit(); if (ex) return ex;
        const npc = findNpc('npc_blacksmith_bach') || findNpc('borin');
        if (npc) return setT(npc.x, npc.y, `Gặp ${npc.name} tại Lò Rèn`, npc, 'npc', npc.id, 84);
        return setT(1750, 1960, 'Đến Lò Rèn Lão Bách', null, 'point', null, 84);
      }
      if (ch1Step === 2) {
        if (m.id !== 1 || m.isDomain) return portalToChapter(1, 'Cổng Nam → Rừng Biên Giới Ch.I');
        const npc = findNpc('npc_woodcutter_ba');
        if (npc) return setT(npc.x, npc.y, `Gặp ${npc.name}`, npc, 'npc', npc.id, 84);
        if (this.dungeon && this.dungeon.entRoom) return setT(this.dungeon.entRoom.cx, this.dungeon.entRoom.cy, 'Gặp Bác Ba Tiều Phu', null, 'point', null, 84);
      }
      if (ch1Step === 3) {
        if (m.id !== 1 || m.isDomain) return portalToChapter(1, 'Cổng Nam → Rừng Biên Giới Ch.I');
        const npc = findNpc('npc_refugee_hai');
        if (npc) return setT(npc.x, npc.y, `Giải cứu ${npc.name}`, npc, 'npc', npc.id, 84);
      }
      if (ch1Step === 4) {
        if (m.id !== 1 || m.isDomain) return portalToChapter(1, 'Cổng Nam → Doanh Trại Goblin Ch.I');
        const bossGob = findLiveEnemy(e => e.mType === 'goblin_warlord' || e.bossSprite === 'goblin_warlord');
        if (bossGob) return setT(bossGob.x, bossGob.y, 'Hạ Thủ Lĩnh Goblin', bossGob, 'combat', null, 128);
        if (this.dungeon && this.dungeon.goblinCamp && this.dungeon.goblinCamp.drumPos) {
          const dp = this.dungeon.goblinCamp.drumPos;
          return setT(dp.x, dp.y, 'Đột kích Doanh Trại Goblin', this.dungeon.goblinCamp, 'object', null, 98);
        }
      }
      if (ch1Step === 5) {
        if (m.id !== 1 || m.isDomain) return portalToChapter(1, 'Cổng Nam → Đánh Bại Vua Slime');
        const seal = findNearestUnbrokenSeal();
        if (seal) return setT(seal.x, seal.y, 'Phá Trụ Phong Ấn Mở Bàn Thờ Rừng', seal, 'seal', null, 88);
        const bossLive = findLiveEnemy(e => e.isBoss);
        if (bossLive) return setT(bossLive.x, bossLive.y, 'Đánh bại Vua Slime Hoàng Kim', bossLive, 'combat', null, 138);
        const bp = (this.dungeon && this.dungeon.bossPos) || m.bossPos;
        if (bp) return setT(bp.x, bp.y, 'Bàn Thờ Rừng — Triệu Hồi Vua Slime', bp, 'ritual', null, 102);
      }
      if (ch1Step === 6) {
        if (!m.isHub) return portalToHub();
        const ex = hubExit(); if (ex) return ex;
        const ch1Sq = (Account.storyProgress && Account.storyProgress.sideQuests) || {};
        if (!ch1Sq.tungBountyClaimed) {
          const tung = findNpc('npc_guard_tung');
          if (tung) return setT(tung.x, tung.y, `Báo cáo ${tung.name}`, tung, 'npc', tung.id, 84);
        }
        if (!ch1Sq.mayBasketReturned) {
          const may = findNpc('npc_herb_girl_may');
          if (may) return setT(may.x, may.y, `Trao tin bình an cho ${may.name}`, may, 'npc', may.id, 84);
        }
        const eldrin = findNpc('eldrin');
        if (eldrin) return setT(eldrin.x, eldrin.y, 'Báo cáo Học Giả Eldrin', eldrin, 'npc', eldrin.id, 84);
      }
    }

    // 2) Main 7-Chapter Story Quests (Eldrin)
    if (sq) {
      if (sqDone) {
        if (!m.isHub) return portalToHub();
        const ex = hubExit(); if (ex) return ex;
        const eldrin = findNpc('eldrin');
        if (eldrin) return setT(eldrin.x, eldrin.y, 'Gặp Học Giả Eldrin nhận thưởng', eldrin, 'npc', eldrin.id, 84);
        return null;
      }
      const targetCh = sq.chapter || 1;
      if (m.id !== targetCh || m.isDomain || m.isRift) {
        return portalToChapter(targetCh, targetCh === 1 ? 'Cổng Nam → Thảo Nguyên Ch.I' : `Bàn Đá Dịch Chuyển → Chương ${targetCh}`);
      }
      const dg = this.dungeon, ds = this.dungeonState;
      // Ch.II prerequisite Mini-Boss seals (Hydra & Scorpion)
      if (targetCh === 2 && dg && Account.isCh2TreantUnlocked && !Account.isCh2TreantUnlocked()) {
        const hDone = !!(Account.ch2SealsBroken && Account.ch2SealsBroken.hydra);
        const sDone = !!(Account.ch2SealsBroken && Account.ch2SealsBroken.scorpion);
        if (!hDone && dg.hydraDen && dg.hydraDen.nestPos) {
          return setT(dg.hydraDen.nestPos.x, dg.hydraDen.nestPos.y, 'Hạ Mãng Xà 5 Đầu (Phá Phong Ấn 1/2)', dg.hydraDen, 'object', null, 100);
        }
        if (!sDone && dg.scorpionDen && dg.scorpionDen.nestPos) {
          return setT(dg.scorpionDen.nestPos.x, dg.scorpionDen.nestPos.y, 'Hạ Bọ Cạp Chúa (Phá Phong Ấn 2/2)', dg.scorpionDen, 'object', null, 100);
        }
      }
      const seal = findNearestUnbrokenSeal();
      if (seal) return setT(seal.x, seal.y, 'Phá Trụ Phong Ấn Mở Điện Boss', seal, 'seal', null, 88);
      const bossLive = findLiveEnemy(e => e.isBoss);
      if (bossLive) return setT(bossLive.x, bossLive.y, `Đánh bại ${m.bossName || 'Boss Chương'}`, bossLive, 'combat', null, 138);
      const bp = (dg && dg.bossPos) || m.bossPos;
      if (bp) return setT(bp.x, bp.y, `Bệ Nghi Thức ${m.bossName || 'Boss'}`, bp, 'ritual', null, 102);
    }
    return null;
  },

  _ensurePfBuf(size) {
    if (this._pfBuf && this._pfBuf.size >= size) return this._pfBuf;
    const cap = Math.max(size, 16384);
    this._pfBuf = {
      size: cap,
      stamp: 1,
      gScore: new Int32Array(cap),
      parent: new Int32Array(cap),
      seenStamp: new Int32Array(cap),
      closedStamp: new Int32Array(cap),
      heapIdx: new Int32Array(cap),
      heapF: new Int32Array(cap),
      grid: new Uint8Array(cap)
    };
    return this._pfBuf;
  },

  _getCityWalkGrid() {
    if (this._cityWalkGrid) return this._cityWalkGrid;
    if (typeof CITY_LAYOUT === 'undefined' || typeof getHubSubZoneColliders !== 'function') return null;
    const cs = 40;
    const cols = Math.ceil(CITY_LAYOUT.w / cs);
    const rows = Math.ceil(CITY_LAYOUT.h / cs);
    const grid = new Uint8Array(cols * rows);
    const hc = getHubSubZoneColliders('city');
    const bnd = hc.bounds, rects = hc.rects || [];
    const pad = 22; // player radius 18 + 4px safety margin
    for (let gy = 0; gy < rows; gy++) {
      const cy = gy * cs + cs * 0.5;
      if (cy < bnd.minY + pad || cy > bnd.maxY - pad) continue;
      for (let gx = 0; gx < cols; gx++) {
        const cx = gx * cs + cs * 0.5;
        if (cx < bnd.minX + pad || cx > bnd.maxX - pad) continue;
        let blocked = false;
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          if (cx >= r.x - pad && cx <= r.x + r.w + pad && cy >= r.y - pad && cy <= r.y + r.h + pad) {
            blocked = true;
            break;
          }
        }
        if (!blocked) grid[gy * cols + gx] = 1;
      }
    }
    // Mark wall-adjacent cells as 2 (walkable with mild soft cost so hero prefers road centers)
    for (let gy = 1; gy < rows - 1; gy++) {
      for (let gx = 1; gx < cols - 1; gx++) {
        const idx = gy * cols + gx;
        if (grid[idx] !== 1) continue;
        if (grid[idx - 1] === 0 || grid[idx + 1] === 0 || grid[idx - cols] === 0 || grid[idx + cols] === 0) {
          grid[idx] = 2;
        }
      }
    }
    this._cityWalkGrid = { grid, cols, rows, cs };
    return this._cityWalkGrid;
  },

  _buildCurrentWalkGrid() {
    const m = this.currentMap;
    if (!m) return null;
    if (m.isHub) {
      const zone = this.hubSubZone || 'city';
      if (zone === 'city') return this._getCityWalkGrid();
      if (typeof getHubSubZoneColliders !== 'function') return null;
      const hc = getHubSubZoneColliders(zone);
      const cs = 40;
      const w = (zone === 'house' && typeof HOUSE_LAYOUT !== 'undefined') ? HOUSE_LAYOUT.w : ((typeof SANCTUARY_LAYOUT !== 'undefined') ? SANCTUARY_LAYOUT.w : 1280);
      const h = (zone === 'house' && typeof HOUSE_LAYOUT !== 'undefined') ? HOUSE_LAYOUT.h : ((typeof SANCTUARY_LAYOUT !== 'undefined') ? SANCTUARY_LAYOUT.h : 960);
      const cols = Math.ceil(w / cs), rows = Math.ceil(h / cs);
      const buf = this._ensurePfBuf(cols * rows);
      const grid = buf.grid;
      const bnd = hc.bounds, rects = hc.rects || [], pad = 20;
      for (let gy = 0; gy < rows; gy++) {
        const cy = gy * cs + cs * 0.5;
        for (let gx = 0; gx < cols; gx++) {
          const cx = gx * cs + cs * 0.5;
          let ok = cx >= bnd.minX + pad && cx <= bnd.maxX - pad && cy >= bnd.minY + pad && cy <= bnd.maxY - pad;
          if (ok) {
            for (let i = 0; i < rects.length; i++) {
              const r = rects[i];
              if (cx >= r.x - pad && cx <= r.x + r.w + pad && cy >= r.y - pad && cy <= r.y + r.h + pad) { ok = false; break; }
            }
          }
          grid[gy * cols + gx] = ok ? 1 : 0;
        }
      }
      return { grid, cols, rows, cs };
    }
    if (this.dungeon && this.dungeon.grid) {
      const dg = this.dungeon, ds = this.dungeonState;
      const cols = dg.gridW || dg.gridN, rows = dg.gridH || dg.gridN, cs = dg.cellSize || 40;
      const total = cols * rows;
      const buf = this._ensurePfBuf(total);
      const grid = buf.grid;
      const src = dg.grid;
      for (let i = 0; i < total; i++) grid[i] = src[i] !== 0 ? 1 : 0;

      // Block active closed barriers (locked doors / lockdown gates / unopened shortcut / secret walls)
      const blockRect = (b) => {
        if (!b) return;
        const pad = 14;
        const x0 = Math.max(0, Math.floor((b.x - pad) / cs));
        const x1 = Math.min(cols - 1, Math.floor((b.x + b.w + pad) / cs));
        const y0 = Math.max(0, Math.floor((b.y - pad) / cs));
        const y1 = Math.min(rows - 1, Math.floor((b.y + b.h + pad) / cs));
        for (let gy = y0; gy <= y1; gy++) {
          for (let gx = x0; gx <= x1; gx++) grid[gy * cols + gx] = 0;
        }
      };
      if (dg.bossDoor) {
        const brokenCount = ds && ds.brokenSeals ? ds.brokenSeals.filter(Boolean).length : 0;
        const lockedBySeals = brokenCount < 3;
        const lockedByFight = ds && (ds.bossRitualState === 'cutscene' || ds.bossRitualState === 'active');
        if (lockedBySeals || lockedByFight) blockRect(dg.bossDoor);
      }
      if (dg.shortcutGate && ds && !ds.shortcutOpened) blockRect(dg.shortcutGate);
      if (dg.secretWalls) {
        for (const sw of dg.secretWalls) {
          if (!sw.opened && !(ds && ds.openedSecretWalls && ds.openedSecretWalls[sw.id])) blockRect(sw);
        }
      }
      if (dg.lockdownGates && ds && ds.lockedRooms) {
        for (const g of dg.lockdownGates) if (ds.lockedRooms[g.roomId]) blockRect(g);
      }
      if (dg.goblinCamp && ds && ds.goblinCampState === 'active' && dg.goblinCamp.gates) {
        for (const g of dg.goblinCamp.gates) blockRect(g);
      }
      if (dg.hydraDen && ds && ds.hydraDenState === 'active' && dg.hydraDen.gates) {
        for (const g of dg.hydraDen.gates) blockRect(g);
      }
      if (dg.scorpionDen && ds && ds.scorpionDenState === 'active' && dg.scorpionDen.gates) {
        for (const g of dg.scorpionDen.gates) blockRect(g);
      }
      if (dg.boneGraveyard && ds && ds.boneGraveyardState === 'active' && dg.boneGraveyard.gates) {
        for (const g of dg.boneGraveyard.gates) blockRect(g);
      }
      // Mark wall-hugging cells with mild soft cost (2) to keep hero centered in corridors
      for (let gy = 1; gy < rows - 1; gy++) {
        for (let gx = 1; gx < cols - 1; gx++) {
          const idx = gy * cols + gx;
          if (grid[idx] !== 1) continue;
          if (grid[idx - 1] === 0 || grid[idx + 1] === 0 || grid[idx - cols] === 0 || grid[idx + cols] === 0) {
            grid[idx] = 2;
          }
        }
      }
      return { grid, cols, rows, cs };
    }
    return null;
  },

  _hasGridLineOfSight(grid, cols, rows, cs, x0, y0, x1, y1, allowEdge = false) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 16) return true;
    const steps = Math.ceil(len / 18);
    const minVal = allowEdge ? 1 : 1;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x0 + dx * t, sy = y0 + dy * t;
      const gx = Math.floor(sx / cs), gy = Math.floor(sy / cs);
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return false;
      const v = grid[gy * cols + gx];
      if (v === 0) return false;
      if (!allowEdge && v !== 1) return false;
    }
    return true;
  },

  /** Bounded Zero-GC Grid A* + String-Pulling — called ONLY ONCE on click (or rare stuck retry) */
  computeAutoWalkPath(startX, startY, goalX, goalY) {
    const wg = this._buildCurrentWalkGrid();
    if (!wg) return [{ x: goalX, y: goalY }];
    const { grid, cols, rows, cs } = wg;
    const total = cols * rows;
    const clampG = (v, max) => (v < 0 ? 0 : v >= max ? max - 1 : v);

    // Direct clear straight line shortcut (O(dist/18), instant!)
    if (this._hasGridLineOfSight(grid, cols, rows, cs, startX, startY, goalX, goalY, false)) {
      return [{ x: goalX, y: goalY }];
    }

    const snapWalkable = (gx, gy) => {
      gx = clampG(gx, cols); gy = clampG(gy, rows);
      if (grid[gy * cols + gx] > 0) return gy * cols + gx;
      for (let rad = 1; rad <= 5; rad++) {
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (Math.abs(dx) !== rad && Math.abs(dy) !== rad) continue;
            const nx = gx + dx, ny = gy + dy;
            if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && grid[ny * cols + nx] > 0) {
              return ny * cols + nx;
            }
          }
        }
      }
      return -1;
    };

    const startIdx = snapWalkable(Math.floor(startX / cs), Math.floor(startY / cs));
    const goalIdx = snapWalkable(Math.floor(goalX / cs), Math.floor(goalY / cs));
    if (startIdx < 0 || goalIdx < 0) return [{ x: goalX, y: goalY }];
    if (startIdx === goalIdx) return [{ x: goalX, y: goalY }];

    const goalXCell = goalIdx % cols, goalYCell = Math.floor(goalIdx / cols);
    const buf = this._ensurePfBuf(total);
    let stamp = ++buf.stamp;
    if (stamp > 1000000000) {
      buf.seenStamp.fill(0);
      buf.closedStamp.fill(0);
      stamp = buf.stamp = 1;
    }
    const { gScore, parent, seenStamp, closedStamp, heapIdx, heapF } = buf;

    const octile = (cx, cy) => {
      const dx = Math.abs(cx - goalXCell), dy = Math.abs(cy - goalYCell);
      return (dx > dy ? (14 * dy + 10 * (dx - dy)) : (14 * dx + 10 * (dy - dx)));
    };

    let heapLen = 0;
    const heapPush = (node, f) => {
      let i = heapLen++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= f) break;
        heapIdx[i] = heapIdx[p];
        heapF[i] = heapF[p];
        i = p;
      }
      heapIdx[i] = node;
      heapF[i] = f;
    };
    const heapPop = () => {
      const top = heapIdx[0];
      heapLen--;
      if (heapLen > 0) {
        const lastN = heapIdx[heapLen], lastF = heapF[heapLen];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1;
          if (l >= heapLen) break;
          const r = l + 1;
          const best = (r < heapLen && heapF[r] < heapF[l]) ? r : l;
          if (heapF[best] >= lastF) break;
          heapIdx[i] = heapIdx[best];
          heapF[i] = heapF[best];
          i = best;
        }
        heapIdx[i] = lastN;
        heapF[i] = lastF;
      }
      return top;
    };

    seenStamp[startIdx] = stamp;
    gScore[startIdx] = 0;
    parent[startIdx] = -1;
    const startH = octile(startIdx % cols, Math.floor(startIdx / cols));
    heapPush(startIdx, startH);

    const DIRS_X = [1, -1, 0, 0, 1, -1, 1, -1];
    const DIRS_Y = [0, 0, 1, -1, 1, 1, -1, -1];
    const DIRS_C = [10, 10, 10, 10, 14, 14, 14, 14];
    const MAX_EXPAND = 3600;
    let expanded = 0;
    let bestNode = startIdx, bestH = startH;
    let found = false;

    while (heapLen > 0 && expanded < MAX_EXPAND) {
      const cur = heapPop();
      if (closedStamp[cur] === stamp) continue;
      closedStamp[cur] = stamp;
      if (cur === goalIdx) { found = true; bestNode = cur; break; }
      expanded++;

      const cx = cur % cols, cy = Math.floor(cur / cols);
      const curH = octile(cx, cy);
      if (curH < bestH) { bestH = curH; bestNode = cur; }
      const curG = gScore[cur];

      for (let d = 0; d < 8; d++) {
        const dx = DIRS_X[d], dy = DIRS_Y[d];
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const nIdx = ny * cols + nx;
        const cellVal = grid[nIdx];
        if (cellVal === 0 || closedStamp[nIdx] === stamp) continue;
        // Strict corner-cutting prevention on diagonals
        if (d >= 4 && (grid[cy * cols + nx] === 0 || grid[ny * cols + cx] === 0)) continue;
        const ng = curG + DIRS_C[d] + (cellVal === 2 ? 4 : 0);
        if (seenStamp[nIdx] !== stamp || ng < gScore[nIdx]) {
          seenStamp[nIdx] = stamp;
          gScore[nIdx] = ng;
          parent[nIdx] = cur;
          heapPush(nIdx, ng + octile(nx, ny));
        }
      }
    }

    // Reconstruct raw grid path
    const raw = [];
    let trace = found ? goalIdx : bestNode;
    let guard = 0;
    while (trace >= 0 && trace !== startIdx && guard++ < 1200) {
      raw.push({ x: (trace % cols) * cs + cs * 0.5, y: Math.floor(trace / cols) * cs + cs * 0.5 });
      trace = parent[trace];
    }
    raw.reverse();
    if (found) raw.push({ x: goalX, y: goalY });
    if (raw.length <= 1) return raw.length ? raw : [{ x: goalX, y: goalY }];

    // Smooth string-pulling to remove grid zigzags while maintaining full wall clearance
    const smooth = [];
    let anchorX = startX, anchorY = startY;
    let idx = 0;
    while (idx < raw.length) {
      let far = idx;
      const limit = Math.min(raw.length - 1, idx + 28);
      for (let j = limit; j > idx; j--) {
        if (this._hasGridLineOfSight(grid, cols, rows, cs, anchorX, anchorY, raw[j].x, raw[j].y, false)) {
          far = j;
          break;
        }
      }
      const pt = raw[far];
      smooth.push(pt);
      anchorX = pt.x; anchorY = pt.y;
      idx = far + 1;
    }
    return smooth;
  },

  toggleAutoWalkToStory(ev = null) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (this.state !== 'PLAYING' || !this.p || this.p.downed || this.bossCutscene) return false;
    if (this.isAutoWalking) {
      this.cancelAutoWalk(false);
      return false;
    }
    return this.startAutoWalkToStory();
  },

  startAutoWalkToStory() {
    if (this.state !== 'PLAYING' || !this.p || this.p.downed || this.bossCutscene) return false;
    const t = this.getActiveStoryTarget({ x: 0, y: 0, label: '', entity: null, type: '', npcId: null, interactR: 84 });
    if (!t) {
      if (typeof UI !== 'undefined' && UI.toast) UI.toast('📜 Hiện không có mục tiêu cốt truyện cần dẫn đường.', 'text-slate-300');
      return false;
    }
    const stopR = Math.max(48, (t.interactR || 84) - 14);
    if (dist(this.p.x, this.p.y, t.x, t.y) <= stopR) {
      this.cancelAutoWalk(true);
      this.detectInteractable();
      if (t.type === 'npc' && this.nearbyInteract && this.nearbyInteract.kind === 'npc' && (!t.npcId || this.nearbyInteract.npc.id === t.npcId)) {
        this.triggerInteract();
      } else if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast(`📍 Bạn đã ở ngay cạnh mục tiêu: ${t.label} — Bấm [F]!`, 'text-amber-300');
      }
      return false;
    }
    this.autoWalkPath = this.computeAutoWalkPath(this.p.x, this.p.y, t.x, t.y);
    this._autoWalkIdx = 0;
    this._autoWalkTarget = t;
    this._autoWalkStuckT = 0;
    this._autoWalkCheckX = this.p.x;
    this._autoWalkCheckY = this.p.y;
    this._autoWalkRetries = 0;
    this.isAutoWalking = this.autoWalkPath.length > 0;
    if (typeof UI !== 'undefined' && UI.syncAutoWalkHUD) UI.syncAutoWalkHUD();
    return this.isAutoWalking;
  },

  cancelAutoWalk(arrived = false) {
    if (!this.isAutoWalking && this.autoWalkPath.length === 0) return;
    this.isAutoWalking = false;
    this.autoWalkPath.length = 0;
    this._autoWalkIdx = 0;
    this._autoWalkTarget = null;
    this._autoWalkStuckT = 0;
    this._autoWalkRetries = 0;
    if (typeof UI !== 'undefined' && UI.syncAutoWalkHUD) UI.syncAutoWalkHUD();
  },

  stepAutoWalk(dt) {
    if (!this.isAutoWalking || !this.p || this.p.downed || this.state !== 'PLAYING' || this.bossCutscene || this.transitioning) {
      this.cancelAutoWalk();
      return null;
    }
    const p = this.p;
    const t = this._autoWalkTarget;
    if (!t) { this.cancelAutoWalk(); return null; }

    // Track moving live combat entity gently without spamming A*
    if (t.entity && typeof t.entity.x === 'number' && typeof t.entity.y === 'number') {
      if (t.type === 'combat' && t.entity.hp <= 0) {
        this.cancelAutoWalk();
        return null;
      }
      t.x = t.entity.x;
      t.y = t.entity.y;
    }

    const stopR = Math.max(48, (t.interactR || 84) - 14);
    const dToGoal = dist(p.x, p.y, t.x, t.y);
    if (dToGoal <= stopR) {
      const targetType = t.type;
      const targetNpcId = t.npcId;
      this.cancelAutoWalk(true);
      this.detectInteractable();
      if (targetType === 'npc' && this.nearbyInteract && this.nearbyInteract.kind === 'npc' && (!targetNpcId || this.nearbyInteract.npc.id === targetNpcId)) {
        this.triggerInteract();
      }
      return null;
    }

    // Advance reached waypoints
    while (this._autoWalkIdx < this.autoWalkPath.length) {
      const wp = this.autoWalkPath[this._autoWalkIdx];
      if (dist(p.x, p.y, wp.x, wp.y) <= 22) {
        this._autoWalkIdx++;
      } else {
        break;
      }
    }
    const wp = (this._autoWalkIdx < this.autoWalkPath.length) ? this.autoWalkPath[this._autoWalkIdx] : t;

    // Stuck check every 0.6s (only recompute A* if actually stuck; capped at 2 retries)
    if (!((p.rooted || 0) > 0 || (p.stunned || 0) > 0)) {
      this._autoWalkStuckT += dt;
      if (this._autoWalkStuckT >= 0.6) {
        const moved = dist(p.x, p.y, this._autoWalkCheckX, this._autoWalkCheckY);
        this._autoWalkCheckX = p.x;
        this._autoWalkCheckY = p.y;
        this._autoWalkStuckT = 0;
        if (moved < 8) {
          this._autoWalkRetries++;
          if (this._autoWalkRetries <= 2) {
            this.autoWalkPath = this.computeAutoWalkPath(p.x, p.y, t.x, t.y);
            this._autoWalkIdx = 0;
          } else {
            this.cancelAutoWalk();
            return null;
          }
        } else {
          this._autoWalkRetries = 0;
        }
      }
    }

    const dx = wp.x - p.x, dy = wp.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return null;
    return { mx: dx / d, my: dy / d };
  },

  /* ==================== PROXIMITY INTERACTION ([F]) ==================== */
  detectInteractable() {
    const p = this.p, m = this.currentMap;
    this.nearbyInteract = null;

    // 0. Hub Sub-Zone Interactables (City Doors/Boards/Shop, Sanctuary Exit/Statue, House Weapon Rack/Exit)
    if (m.isHub && typeof CITY_LAYOUT !== 'undefined') {
      const zone = this.hubSubZone || 'city';
      if (zone === 'house') {
        const housing = this.getActiveHousingData();
        if (housing && Array.isArray(housing.placed)) {
          for (const pl of housing.placed) {
            const def = FURNITURE_BY_ID[pl.itemId];
            if (!def || !def.isWeaponRack) continue;
            const cPos = HousingSys.placedCenterWorld(pl);
            if (dist(p.x, p.y, cPos.x, cPos.y) <= 88) {
              const mw = pl.mountedWeapon;
              this.nearbyInteract = {
                kind: 'weapon_rack', rackUid: pl.uid, mountedWeapon: mw,
                label: mw ? `⚔️ Giá Vũ Khí (${mw.name}) — Đổi / Gỡ` : '⚔️ Giá Treo Vũ Khí — Chọn Vũ Khí Trưng Bày'
              };
              return;
            }
          }
        }
        const ex = HOUSE_LAYOUT.exitDoor;
        if (dist(p.x, p.y, ex.x, ex.y) <= ex.r) {
          this.nearbyInteract = { kind: 'hub_door', doorId: 'house_exit', targetZone: 'city', label: ex.label };
          return;
        }
        return;
      }
      if (zone === 'sanctuary') {
        const ex = SANCTUARY_LAYOUT.exitDoor;
        if (dist(p.x, p.y, ex.x, ex.y) <= ex.r) {
          this.nearbyInteract = { kind: 'hub_door', doorId: 'sanctuary_exit', targetZone: 'city', label: ex.label };
          return;
        }
        const stObj = SANCTUARY_LAYOUT.oracleStatue;
        if (dist(p.x, p.y, stObj.x, stObj.y) <= stObj.r) {
          this.nearbyInteract = { kind: 'oracle_statue', label: stObj.label };
          return;
        }
        return;
      }
    }

    // 1. Check NPCs within 95px
    for (const npc of this.mapNpcs) {
      if (dist(p.x, p.y, npc.x, npc.y) <= 95) {
        if (npc.isRescue && this.rescueState && !this.rescueState.rescued) {
          this.nearbyInteract = { kind: 'info', label: '⚔️ Hạ quái xung quanh để cứu Kỵ Sĩ Lạc Lối!' };
        } else {
          this.nearbyInteract = { kind: 'npc', npc, label: `Nói chuyện với ${npc.name}` };
        }
        return;
      }
    }

    // 1a. Check Chương I Investigation Lore Props within 88px
    if (this.props && this.props.length > 0) {
      for (const pr of this.props) {
        if (!pr || !pr.isLoreProp) continue;
        if (dist(p.x, p.y, pr.x, pr.y) <= 88) {
          const found = !!(Account.storyProgress && Account.storyProgress.foundProps && Account.storyProgress.foundProps[pr.propId]);
          this.nearbyInteract = { kind: 'lore_prop', prop: pr, label: `${found ? '🔍 Xem lại' : '🔍 Điều tra'}: ${pr.name}` };
          return;
        }
      }
    }

    // 1b. Aetheria City Doors & Stations (House Door, Sanctuary Gate, Quest Board, Co-op Board, Furniture Shop)
    if (m.isHub && (this.hubSubZone || 'city') === 'city' && typeof CITY_LAYOUT !== 'undefined') {
      for (const dr of CITY_LAYOUT.doors) {
        if (dist(p.x, p.y, dr.x, dr.y) <= dr.r) {
          this.nearbyInteract = { kind: 'hub_door', doorId: dr.id, targetZone: dr.targetZone, label: dr.label };
          return;
        }
      }
      for (const stn of CITY_LAYOUT.stations) {
        if (dist(p.x, p.y, stn.x, stn.y) <= stn.r) {
          this.nearbyInteract = { kind: stn.kind, label: stn.label };
          return;
        }
      }
    }

    // 2. Hub Waystone
    if (m.isHub && (this.hubSubZone || 'city') === 'city' && m.waystone && dist(p.x, p.y, m.waystone.x, m.waystone.y) <= 95) {
      this.nearbyInteract = { kind: 'waystone', label: 'Mở Bàn Đá Dịch Chuyển (7 Chương + Vô Tận)' };
      return;
    }

    // 2b. Artifact Domain Reward Tree (Cây Cổ Thụ / Rương Thưởng 20 Nhựa)
    if (m.isDomain && this.domainState && this.domainState.cleared && this.domainState.rewardTree) {
      const rt = this.domainState.rewardTree;
      if (dist(p.x, p.y, rt.x, rt.y) <= 105) {
        const lbl = this.domainState.claimed
          ? `🌳 Đã nhận thưởng — Bấm [F] để Đánh Lại / Về Mê Cung`
          : `🌳 Mở Cây Cổ Thụ Thưởng (${DOMAIN_RESIN_COST} Nhựa — 2~3 Thánh Di Vật ${this.domainState.setName})`;
        this.nearbyInteract = { kind: 'domain_reward_tree', label: lbl };
        return;
      }
    }

    // 2c. 4 Artifact Domain Portals inside Chapter Maze (dist < 95px)
    if (this.dungeon && this.dungeon.mazeDomainPortals && !m.isDomain && (this._domainExitGrace || 0) <= 0) {
      for (let i = 0; i < this.dungeon.mazeDomainPortals.length; i++) {
        const dp = this.dungeon.mazeDomainPortals[i];
        if (dp && dist(p.x, p.y, dp.x, dp.y) <= 95) {
          this.nearbyInteract = { kind: 'maze_domain_portal', portal: dp, label: `🌀 Vào Bí Cảnh: ${dp.setName}` };
          return;
        }
      }
    }

    // 3. Portals
    if (m.returnPortal && dist(p.x, p.y, m.returnPortal.x, m.returnPortal.y) <= 82) {
      if (m.isDomain) {
        this.nearbyInteract = { kind: 'domain_exit_portal', label: '🚪 Bước Ra Cổng (Về Mê Cung)' };
      } else {
        this.nearbyInteract = { kind: 'portal', target: 0, label: 'Quay về Thánh Địa Aetheria' };
      }
      return;
    }
    if (m.nextPortal && dist(p.x, p.y, m.nextPortal.x, m.nextPortal.y) <= 85) {
      const bossNotDefeatedYet = !m.isHub && m.nextPortal && !Account.defeatedBossMaps[m.id] && !(this.dungeonState && this.dungeonState.bossRitualState === 'defeated');
      const unlocked = !bossNotDefeatedYet && Account.isMapUnlocked(m.nextPortal.targetMapId);
      const tMap = getMapDef(m.nextPortal.targetMapId);
      const prevBossName = m.bossName || (tMap && tMap.id > 1 ? getMapDef(tMap.id - 1).bossName : 'Boss');
      this.nearbyInteract = {
        kind: 'portal', target: m.nextPortal.targetMapId, unlocked,
        label: unlocked ? `Bước qua ${m.nextPortal.label}` : `🔒 Khóa — Hạ gục ${prevBossName} để mở khóa`
      };
      return;
    }

    // 3b. Dungeon Maze Objects (Campfire, Shortcut Lever, Secret Stele, Chests, Boss Ritual)
    if (this.dungeon && this.dungeonState) {
      const dg = this.dungeon, ds = this.dungeonState;
      if (dg.campfire && dist(p.x, p.y, dg.campfire.x, dg.campfire.y) <= 92) {
        this.nearbyInteract = { kind: 'campfire', label: ds.campfireLit ? '🔥 Nghỉ Ngơi Lửa Trại (Hồi Đầy Đội)' : '🔥 Thắp Lửa Trại (Hồi Đầy Đội & Lưu Điểm Hồi Sinh)' };
        return;
      }
      if (dg.shortcutLever && !ds.shortcutOpened && dist(p.x, p.y, dg.shortcutLever.x, dg.shortcutLever.y) <= 90) {
        this.nearbyInteract = { kind: 'shortcut_lever', label: '⚙️ Kéo Cần Gạt Mở Đường Tắt Về Cửa Mê Cung' };
        return;
      }
      for (const stObj of dg.secretSteles) {
        if (!ds.claimedSteles[stObj.id] && dist(p.x, p.y, stObj.x, stObj.y) <= 92) {
          this.nearbyInteract = { kind: 'stele', stele: stObj, label: '🪨 Kích Hoạt Bia Đá Cổ (+1 Điểm Kỹ Năng Toàn Tài Khoản!)' };
          return;
        }
      }
      // Multi-Floor Patrol Shards (Ch.I F2) & Floor Exit Portal (Ch.I F1/F2)
      if (dg.patrolShards && dg.patrolShards.length > 0) {
        for (const sh of dg.patrolShards) {
          if (!sh.collected && dist(p.x, p.y, sh.x, sh.y) <= 92) {
            this.nearbyInteract = { kind: 'patrol_shard', shard: sh, label: `🛡️ Thu Hồi ${sh.label} [F]` };
            return;
          }
        }
      }
      if (dg.floorExitPortal && dist(p.x, p.y, dg.floorExitPortal.x, dg.floorExitPortal.y) <= 98) {
        const fep = dg.floorExitPortal;
        const isPortalOpen = !!((fep.unlocked && fep.locked !== true) || ds.bossDefeated || ds.floorExitUnlocked);
        if (isPortalOpen) {
          this.nearbyInteract = { kind: 'floor_exit_portal', targetFloor: fep.targetFloor, label: `🌀 ${fep.label} [F]` };
        } else {
          const lockTxt = dg.floor === 1
            ? '🔒 Phá 2 Trống Chiến & hạ Thủ Lĩnh Chiến Trống để mở Cổng Tầng 2!'
            : '🔒 Gom 3 Mảnh Ấn & hạ Mẫu Thể Slime Tím để mở Cổng Tầng 3!';
          this.nearbyInteract = { kind: 'info', label: lockTxt };
        }
        return;
      }
      for (const ch of dg.chests) {
        if (!ds.openedChests[ch.id] && dist(p.x, p.y, ch.x, ch.y) <= 92) {
          this.nearbyInteract = { kind: 'maze_chest', chest: ch, label: '🎁 Mở Rương Kho Báu' };
          return;
        }
      }
      if (dg.ch1Puzzle && dg.ch1Puzzle.chestPos && ds.ch1Puzzle && dist(p.x, p.y, dg.ch1Puzzle.chestPos.x, dg.ch1Puzzle.chestPos.y) <= 98) {
        if (ds.ch1Puzzle.solved && !ds.ch1Puzzle.chestOpened) {
          this.nearbyInteract = { kind: 'ch1_puzzle_chest', label: '🎁 Mở Rương Cổ Vật Chiến Tranh [F]' };
          return;
        } else if (!ds.ch1Puzzle.solved) {
          this.nearbyInteract = { kind: 'info', label: `🔒 Rương Cổ Vật Chiến Tranh (${(ds.ch1Puzzle.progress || []).length}/3 Trụ) — Đọc Bia Đá & đánh thường đúng thứ tự!` };
          return;
        }
      }
      if (dg.goblinCamp && dg.goblinCamp.drumPos && ds.goblinCampState !== 'active' && dist(p.x, p.y, dg.goblinCamp.drumPos.x, dg.goblinCamp.drumPos.y) <= 112) {
        const mbCd = NetMgr.isClient()
          ? ((NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot() && NetInterpolator.getLastSnapshot().mbc) || 0)
          : Math.ceil(this.getMiniBossCooldownSec('goblin_warlord'));
        const aliveG = this.getGoblinCampAliveGuards();
        const hasTok = Account.getMaterialCount('boss_reset_token') > 0;
        if (mbCd > 0) {
          const mm = String(Math.floor(mbCd / 60)).padStart(2, '0'), ss = String(mbCd % 60).padStart(2, '0');
          if (hasTok) {
            this.nearbyInteract = { kind: 'use_boss_reset_token', bossKey: 'goblin_warlord', label: `⏳ Trống Chiến (${mm}:${ss}) — [F / T] Dùng Lệnh Bài Tái Chiến!` };
          } else {
            this.nearbyInteract = { kind: 'info', label: `⏳ Thủ Lĩnh Goblin hồi sinh sau ${mm}:${ss} (10 phút)` };
          }
        } else if (aliveG > 0) {
          this.nearbyInteract = { kind: 'info', label: `⚠️ Dọn sạch ${aliveG} lính gác Goblin trước khi đánh Trống Chiến!` };
        } else {
          this.nearbyInteract = { kind: 'goblin_war_drum', label: '🥁 Đánh Trống Chiến Goblin — Khiêu Chiến Thủ Lĩnh Bạo Chúa!' };
        }
        return;
      }
      if (dg.hydraDen && dg.hydraDen.nestPos && ds.hydraDenState !== 'active' && dist(p.x, p.y, dg.hydraDen.nestPos.x, dg.hydraDen.nestPos.y) <= 114) {
        const hCd = NetMgr.isClient()
          ? ((NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot() && NetInterpolator.getLastSnapshot().hc) || 0)
          : Math.ceil(this.getMiniBossCooldownSec('swamp_hydra'));
        const aliveH = this.getCh2DenAliveGuards('hydra');
        const hasTok = Account.getMaterialCount('boss_reset_token') > 0;
        if (hCd > 0) {
          const mm = String(Math.floor(hCd / 60)).padStart(2, '0'), ss = String(hCd % 60).padStart(2, '0');
          if (hasTok) {
            this.nearbyInteract = { kind: 'use_boss_reset_token', bossKey: 'swamp_hydra', label: `⏳ Miếu Độc Xà (${mm}:${ss}) — [F / T] Dùng Lệnh Bài Tái Chiến!` };
          } else {
            this.nearbyInteract = { kind: 'info', label: `⏳ Mãng Xà 5 Đầu hồi sinh sau ${mm}:${ss} (10 phút)` };
          }
        } else if (aliveH > 0) {
          this.nearbyInteract = { kind: 'info', label: `⚠️ Dọn sạch ${aliveH} quái canh giữ Hang Mãng Xà trước!` };
        } else {
          this.nearbyInteract = { kind: 'hydra_nest', label: '🐍 Đánh Thức Mãng Xà 5 Đầu tại Miếu Độc Xà [F / Đánh Miếu]' };
        }
        return;
      }
      if (dg.scorpionDen && dg.scorpionDen.nestPos && ds.scorpionDenState !== 'active' && dist(p.x, p.y, dg.scorpionDen.nestPos.x, dg.scorpionDen.nestPos.y) <= 114) {
        const sCd = NetMgr.isClient()
          ? ((NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot() && NetInterpolator.getLastSnapshot().sc) || 0)
          : Math.ceil(this.getMiniBossCooldownSec('swamp_scorpion_boss'));
        const aliveS = this.getCh2DenAliveGuards('scorpion');
        const hasTok = Account.getMaterialCount('boss_reset_token') > 0;
        if (sCd > 0) {
          const mm = String(Math.floor(sCd / 60)).padStart(2, '0'), ss = String(sCd % 60).padStart(2, '0');
          if (hasTok) {
            this.nearbyInteract = { kind: 'use_boss_reset_token', bossKey: 'swamp_scorpion_boss', label: `⏳ Hố Bọ Cạp Độc (${mm}:${ss}) — [F / T] Dùng Lệnh Bài Tái Chiến!` };
          } else {
            this.nearbyInteract = { kind: 'info', label: `⏳ Bọ Cạp Chúa Đầm Lầy hồi sinh sau ${mm}:${ss} (10 phút)` };
          }
        } else if (aliveS > 0) {
          this.nearbyInteract = { kind: 'info', label: `⚠️ Dọn sạch ${aliveS} quái canh giữ Hố Bọ Cạp Độc trước!` };
        } else {
          this.nearbyInteract = { kind: 'scorpion_nest', label: '🦂 Khiêu Chiến Bọ Cạp Chúa Đầm Lầy [F / Đánh Hang]' };
        }
        return;
      }
      if (dg.boneGraveyard && dg.boneGraveyard.nestPos && ds.boneGraveyardState !== 'active' && dist(p.x, p.y, dg.boneGraveyard.nestPos.x, dg.boneGraveyard.nestPos.y) <= 114) {
        const bdCd = NetMgr.isClient()
          ? ((NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot() && NetInterpolator.getLastSnapshot().bdc) || 0)
          : Math.ceil(this.getMiniBossCooldownSec('bone_dragon'));
        const hasTok = Account.getMaterialCount('boss_reset_token') > 0;
        if (bdCd > 0) {
          const mm = String(Math.floor(bdCd / 60)).padStart(2, '0'), ss = String(bdCd % 60).padStart(2, '0');
          if (hasTok) {
            this.nearbyInteract = { kind: 'use_boss_reset_token', bossKey: 'bone_dragon', label: `⏳ Nghĩa Địa Rồng Xương (${mm}:${ss}) — [F / T] Dùng Lệnh Bài Tái Chiến!` };
          } else {
            this.nearbyInteract = { kind: 'info', label: `⏳ Rồng Xương Sa Mạc hồi sinh sau ${mm}:${ss} (10 phút)` };
          }
        } else {
          this.nearbyInteract = { kind: 'bone_dragon_nest', label: '🐉 Đánh Thức Rồng Xương Sa Mạc [F / Đánh Xương]' };
        }
        return;
      }
      const isSubFloorWithoutMainAltar = (dg.totalFloors > 1 && dg.floor < dg.totalFloors);
      if (dg.bossPos && !isSubFloorWithoutMainAltar && (ds.bossRitualState === 'idle' || ds.bossRitualState === 'defeated') && dist(p.x, p.y, dg.bossPos.x, dg.bossPos.y) <= 118) {
        const bCd = NetMgr.isClient()
          ? ((NetInterpolator.getLastSnapshot && NetInterpolator.getLastSnapshot() && NetInterpolator.getLastSnapshot().bc) || 0)
          : Math.ceil(this.getBossCooldownSec(m.id));
        if (bCd > 0) {
          const mm = String(Math.floor(bCd / 60)).padStart(2, '0'), ss = String(bCd % 60).padStart(2, '0');
          if (Account.getMaterialCount('boss_reset_token') > 0) {
            this.nearbyInteract = { kind: 'use_boss_reset_token', bossKey: getBossRespawnKey(m.id), label: `⏳ ${m.bossName} (${mm}:${ss}) — [F / T] Dùng Lệnh Bài Tái Chiến!` };
          } else {
            this.nearbyInteract = { kind: 'info', label: `⏳ ${m.bossName} đang hồi sinh (${mm}:${ss} / 20 phút)` };
          }
          return;
        }
        if (ds.bossRitualState === 'idle') {
          const ch2Unlocked = NetMgr.isClient() && ds.ch2Seals ? !!ds.ch2Seals.u : (Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : true);
          const ch2Count = NetMgr.isClient() && ds.ch2Seals ? ((ds.ch2Seals.h ? 1 : 0) + (ds.ch2Seals.s ? 1 : 0)) : (Account.getCh2SealCount ? Account.getCh2SealCount() : 0);
          if (m.id === 2 && !ch2Unlocked) {
            this.nearbyInteract = { kind: 'info', label: `🔒 Phải đánh bại Mãng Xà 5 Đầu và Bọ Cạp Chúa Đầm Lầy (${ch2Count}/2) để phá phong ấn Cổ Thụ!` };
          } else if (m.id === 6 && ds.iceCrystalsHp.some(hp => hp > 0)) {
            let brokenIce = 0;
            for (let ic = 0; ic < ds.iceCrystalsHp.length; ic++) if (ds.iceCrystalsHp[ic] <= 0) brokenIce++;
            this.nearbyInteract = { kind: 'info', label: `❄️ Hãy đánh vỡ 3 Trụ Băng quanh phòng trước (${brokenIce}/3)!` };
          } else {
            this.nearbyInteract = { kind: 'boss_ritual', label: `☠️ Kích Hoạt Nghi Thức Triệu Hồi: ${m.bossName}!` };
          }
          return;
        }
      }
    }

    // 5. Devil's Bargain Shrine (Event 5)
    if (this.devilShrine && !this.devilShrine.used && dist(p.x, p.y, this.devilShrine.x, this.devilShrine.y) <= 92) {
      this.nearbyInteract = { kind: 'devil', label: 'Xem Giao Kèo Ác Quỷ (3 phút)' };
      return;
    }

    // 6. Caravan Giant Chest (Event 4)
    if (this.activeEvent && this.activeEvent.type === 'caravan' && this.activeEvent.chest && !this.activeEvent.chest.opened) {
      if (dist(p.x, p.y, this.activeEvent.chest.x, this.activeEvent.chest.y) <= 95) {
        this.nearbyInteract = { kind: 'caravan_chest', label: 'Mở Rương Khổng Lồ (99% Bẫy Mimic!)' };
        return;
      }
    }

    // 7. Endless Rift Next Floor Portal
    const cRift = NetMgr.isClient() && NetInterpolator.getRiftView ? NetInterpolator.getRiftView() : null;
    if (NetMgr.isClient() && cRift && cRift.nextPortalOpen && dist(p.x, p.y, 1200, 1200) <= 95) {
      this.nearbyInteract = { kind: 'info', label: `🌀 Chờ Chủ phòng bước vào Cổng lên Tầng ${cRift.floor + 1}!` };
      return;
    }
    if (this.riftState && this.riftState.nextPortalOpen && dist(p.x, p.y, 1200, 1200) <= 95) {
      this.nearbyInteract = { kind: 'rift_next', label: `Bước vào Tầng ${this.riftState.floor + 1} (Vết Nứt Vô Cực)` };
      return;
    }
  },

  triggerInteract() {
    if (!this.nearbyInteract) return;
    const it = this.nearbyInteract;
    if (it.kind === 'npc') {
      if (it.npc && it.npc.isStoryNpc && UI.interactStoryNpc) {
        UI.interactStoryNpc(it.npc.id);
      } else {
        UI.openDialogue(it.npc.id);
      }
    } else if (it.kind === 'lore_prop') {
      this.interactLoreProp(it.prop);
    } else if (it.kind === 'hub_door') {
      if (NetMgr.isClient()) {
        NetMgr.sendClientAction({ type: 'INTERACT', kind: 'hub_door', targetZone: it.targetZone });
      } else {
        this.enterHubSubZone(it.targetZone);
      }
    } else if (it.kind === 'quest_board') {
      UI.openQuestModal();
    } else if (it.kind === 'coop_board') {
      UI.openCoopModal();
    } else if (it.kind === 'maze_domain_portal') {
      UI.openDomainConfirmModal(it.portal);
    } else if (it.kind === 'domain_exit_portal') {
      UI.exitDomainToMazeBtn();
    } else if (it.kind === 'domain_reward_tree') {
      UI.openDomainRewardModal();
    } else if (it.kind === 'furniture_shop') {
      UI.openFurnitureShopModal();
    } else if (it.kind === 'oracle_statue') {
      UI.toast('✨ Ánh sáng ấm áp từ Đài Thần Khải lan tỏa khắp Thánh Địa. Bục Cao phía Bắc vẫn lặng yên chờ đợi...', 'text-amber-200');
    } else if (it.kind === 'weapon_rack') {
      if (NetMgr.isClient()) {
        const mw = it.mountedWeapon;
        UI.toast(mw ? `⚔️ Vũ khí trưng bày của Chủ phòng: ${mw.name}${mw.enhance > 0 ? ' +' + mw.enhance : ''}` : '⚔️ Giá Vũ Khí của Chủ phòng hiện đang trống.', 'text-sky-300');
      } else {
        UI.openWeaponRackModal(it.rackUid);
      }
    } else if (it.kind === 'waystone') {
      UI.openMapModal();
    } else if (it.kind === 'portal') {
      this.teleportToMap(it.target);
    } else if (it.kind === 'floor_exit_portal') {
      this.advanceChapterFloor(it.targetFloor);
    } else if (it.kind === 'patrol_shard') {
      if (NetMgr.isClient()) {
        NetMgr.sendClientAction({ type: 'INTERACT', kind: 'patrol_shard', shardId: it.shard && it.shard.id });
      } else {
        this.collectPatrolShard(it.shard);
      }
    } else if (['campfire', 'shortcut_lever', 'stele', 'maze_chest', 'ch1_puzzle_chest', 'boss_ritual', 'goblin_war_drum', 'hydra_nest', 'scorpion_nest', 'bone_dragon_nest'].includes(it.kind)) {
      if (NetMgr.isClient()) {
        NetMgr.sendClientAction({ type: 'INTERACT', kind: it.kind });
      } else {
        this.executeDungeonInteract(it.kind, it, this.p);
      }
    } else if (it.kind === 'use_boss_reset_token') {
      this.tryUseBossResetToken(it.bossKey);
    } else if (it.kind === 'devil') {
      UI.openDevilPactModal();
    } else if (it.kind === 'caravan_chest') {
      if (NetMgr.isClient()) {
        NetMgr.sendClientAction({ type: 'INTERACT', kind: 'caravan_chest' });
      } else {
        this.openCaravanChest();
      }
    } else if (it.kind === 'rift_next') {
      this.riftState.advanceTo = this.riftState.floor + 1;
      this.teleportToMap(RIFT_MAP_ID);
    } else if (it.kind === 'info') {
      UI.toast(it.label, 'text-amber-300');
    }
  },

  /* ==================== 19 WEAPON SHAPES + SIGNATURE PERKS ATTACK ==================== */
  getActorId(actor) {
    if (!actor) return 'local';
    return actor.peerId || (actor === this.p && typeof NetMgr !== 'undefined' && NetMgr.getLocalId ? NetMgr.getLocalId() : null) || actor.id || 'local';
  },

  getActorHeroId(actor) {
    return (actor && (actor.heroId || actor.id)) || Account.activeHeroId || 'kael';
  },

  getActorWeapon(actor) {
    if (!actor || actor === this.p) {
      const hid = (this.p && this.p.id) || Account.activeHeroId || 'kael';
      return (Account.heroes[hid] && Account.heroes[hid].equip && Account.heroes[hid].equip.weapon) || null;
    }
    return actor.weapon || { rarity: actor.weaponRarity || 0, type: actor.weaponType, uniqueEffect: actor.weaponUnique || null, customSprite: actor.weaponSprite || '' };
  },

  getActorStats(actor) {
    if (!actor || actor === this.p) {
      const hid = (this.p && this.p.id) || Account.activeHeroId || 'kael';
      return Account.heroes[hid].stats;
    }
    if (actor.stats && actor.stats.atk) return actor.stats;
    const hDef = getHeroDef(actor.heroId || actor.id);
    const atkSpd = Math.max(0.65, actor.atkSpd || hDef.base.atkSpd || 1.7);
    const spd = Math.max(120, actor.spd || actor.moveSpd || hDef.base.spd || 215);
    return {
      atk: actor.atk || hDef.base.atk,
      def: actor.def || hDef.base.def || 10,
      maxHp: actor.maxHp || hDef.base.hp,
      maxMp: actor.maxMp || 120,
      mpRegen: actor.mpRegen || 6.8,
      crit: actor.critRate ?? actor.crit ?? 14,
      critDmg: actor.critDmg ?? 170,
      atkSpd,
      cdr: actor.cdr || 0,
      spd,
      ranged: actor.ranged !== undefined ? !!actor.ranged : !!hDef.ranged,
      range: actor.range || hDef.range || 105,
      weaponShape: actor.weaponShape || hDef.weaponShape || 'wide_arc',
      weaponType: actor.weaponType || hDef.weaponType,
      lifesteal: actor.lifesteal || 0,
      sets: actor.sets || {}
    };
  },

  getActorSkillMods(actor, slot) {
    const hid = this.getActorHeroId(actor);
    const src = (!actor || actor === this.p) ? Account.heroes[hid] : actor;
    if (typeof SkillTreeSys !== 'undefined' && src && src.skillLevels) {
      return SkillTreeSys.getSkillMods(hid, src.skillLevels, src.skillBranches, slot);
    }
    return { lv: 0, branch: null, dmgMult: 1, cdMult: 1, rangeMult: 1, branchPower: 1, awakened: false, maxCharges: 1, perfectDodge: false, elemTrail: false };
  },

  attack() {
    return this.performAttack(this.p, null, NetMgr.isClient());
  },

  performAttack(actor, forcedAim = null, visualOnly = false) {
    if (!actor || actor.downed) return false;
    const heroId = this.getActorHeroId(actor);
    const st = this.getActorStats(actor);
    const wep = this.getActorWeapon(actor);
    const basicMod = this.getActorSkillMods(actor, 'BASIC');
    const col = wep ? RARITIES[wep.rarity || 0].color : getHeroDef(heroId).accent;
    const buffs = actor.buffs || (actor.buffs = {});

    const qiSpd = heroId === 'ryujin' ? (1 + (actor.qiStacks || 0) * 0.03) : 1;
    const bloodSpd = buffs.bloodRush > 0 ? 1.25 : 1;
    const dragonSpd = (buffs.dragonForm > 0 ? 1.40 : 1) * (buffs.dragonSoulHaste > 0 ? 1.25 : 1);
    const sylvanSpd = buffs.sylvanSwift > 0 ? 1.50 : 1;
    const necroSpd = buffs.necroEmpowered > 0 ? (1 + (buffs.necroSpdBonus || 0.25)) : 1;
    const vladSpd = buffs.bloodThirstHaste > 0 ? 1.25 : 1;
    const auraSpd = buffs.resonance > 0 ? 1.35 : 1;
    let basicSpd = 1.0;
    if (basicMod.branch === 'A' && (heroId === 'kael' || heroId === 'sylvan' || heroId === 'vance')) basicSpd += 0.18 * basicMod.branchPower;
    if (basicMod.branch === 'A' && heroId === 'vlad') basicSpd += 0.12 * basicMod.branchPower;
    if (basicMod.branch === 'A' && heroId === 'ragnar' && actor.hp < (st.maxHp || actor.maxHp) * 0.6) basicSpd += 0.25 * basicMod.branchPower;

    const cdSec = 1 / Math.max(0.45, st.atkSpd * qiSpd * bloodSpd * dragonSpd * sylvanSpd * necroSpd * vladSpd * auraSpd * basicSpd);
    actor.atkCd = cdSec;
    actor.attackCd = cdSec;
    actor.swing = 1.0;
    actor.swingTimer = Math.min(0.26, cdSec * 0.65);
    actor.isAttacking = true;
    actor.atkCount = (actor.atkCount || 0) + 1;
    actor.comboStep = actor.atkCount % 3;

    if (!this.currentMap.isHub && !visualOnly) {
      actor.mp = Math.min(st.maxMp || 120, (actor.mp || 0) + 4);
    }

    const aim = forcedAim !== null ? forcedAim : (actor === this.p ? this.getAim() : (actor.aimAngle || 0));
    actor.aimAngle = aim;
    actor.facing = Math.cos(aim) >= 0 ? 1 : -1;
    if (!actor.moving) actor.dir = this.resolveDirFromVec(Math.cos(aim), Math.sin(aim), actor.dir);

    const actorId = this.getActorId(actor);
    const hasInferno = wep && wep.uniqueEffect === 'inferno_wave';
    const rangeScale = basicMod.rangeMult || 1;
    const effRange = (st.range || 105) * rangeScale * (heroId === 'vlad' && basicMod.branch === 'B' ? 1.25 : 1) * (heroId === 'ryujin' && basicMod.branch === 'B' ? 1.22 : 1);
    const dmgScale = (basicMod.dmgMult || 1) * (heroId === 'ragnar' && basicMod.awakened && actor.hp < (st.maxHp || actor.maxHp) * 0.4 ? 1.22 : 1);

    // Check stealth/primed one-shot empowerments
    const isStealthCrit = buffs.stealthCrit > 0;
    if (isStealthCrit && !visualOnly) buffs.stealthCrit = 0;

    if (!visualOnly && NetMgr.isHost()) {
      NetMgr.emitCombatVfx(actorId, 'ATK', 'BASIC', actor.x, actor.y, aim, st.weaponType, heroId, basicMod.branch, basicMod.lv);
    }

    actor._activeHitKind = 'basic';
    const pushProj = (opts) => {
      this.addProj(Pools.allocProj({
        ownerId: actorId,
        ownerActor: actor,
        flatAtk: st.atk,
        visualOnly: !!visualOnly,
        hitKind: 'basic',
        pierce: 1,
        color: col,
        status: null,
        ...opts
      }));
    };

    // Storm 6-Piece Set Bonus: Every 4th attack fires Chain Lightning
    if (!visualOnly && st.sets && st.sets.storm6 && actor.atkCount % 4 === 0 && this.enemies.length > 0) {
      const targets = [...this.enemies].sort((a, b) => dist(actor.x, actor.y, a.x, a.y) - dist(actor.x, actor.y, b.x, b.y)).slice(0, 3);
      let prevX = actor.x, prevY = actor.y;
      for (const te of targets) {
        if (dist(prevX, prevY, te.x, te.y) <= 460) {
          this.beams.push({ x1: prevX, y1: prevY - 8, x2: te.x, y2: te.y - 8, life: 0.22, maxLife: 0.22, color: '#38bdf8', jagged: true });
          this.hitEnemy(te, 1.8, null, st.atk, false, 1.0, actor);
          prevX = te.x; prevY = te.y;
        }
      }
    }

    // Nova BASIC Branch A: reduce Q & E CD on every shot
    if (!visualOnly && heroId === 'nova' && basicMod.branch === 'A') {
      const dec = 0.25 * basicMod.branchPower;
      actor.cd.Q = Math.max(0, (actor.cd.Q || 0) - dec);
      actor.cd.E = Math.max(0, (actor.cd.E || 0) - dec);
      actor.skillCds = [actor.cd.Q, actor.cd.E, actor.cd.R || 0];
    }

    // Inferno Runeblade / Ryujin Dragon Form / Kael / Vlad / Sylvan / Nyx / Vesper BASIC extra waves
    if (hasInferno && actor.atkCount % 3 === 0) {
      if (actor === this.p) SFX.play('skill');
      pushProj({ x: actor.x + Math.cos(aim) * 24, y: actor.y + Math.sin(aim) * 24, vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640, r: 26, life: 0.65, mult: 2.0 * dmgScale, pierce: 99, color: '#f97316', status: 'burn', vfx: 'inferno_wave' });
    }
    if (heroId === 'kael') {
      if (basicMod.branch === 'A' && actor.atkCount % 2 === 0) {
        pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640, r: 16, life: 0.36, mult: 0.72 * dmgScale * basicMod.branchPower, pierce: 6, color: '#93c5fd', vfx: 'holy_wave' });
      }
      if (actor.atkCount % 3 === 0) {
        if (!visualOnly) this.grantActorShield(actor, st.maxHp * 0.05, SHIELD_DURATION_SEC);
        const cnt = basicMod.awakened ? 3 : 1;
        for (let i = 0; i < cnt; i++) {
          const wa = aim + (cnt === 3 ? (i - 1) * 0.26 : 0);
          pushProj({ x: actor.x + Math.cos(wa) * 22, y: actor.y + Math.sin(wa) * 22, vx: Math.cos(wa) * 630, vy: Math.sin(wa) * 630, r: 20, life: 0.54, mult: 1.10 * dmgScale, pierce: 99, color: '#60a5fa', vfx: 'holy_wave' });
        }
      }
    }
    if (heroId === 'ryujin') {
      if (actor.atkCount % 3 === 0 && !visualOnly) {
        this.aoe(actor.x, actor.y, 130, 0.95 * dmgScale, '#fb923c', 'burn', 0, false, st.atk, actor);
      }
      // Ryujin E (Long Hồn Bộc Phát): every basic attack adds crackling flame sparks!
      if (buffs.dragonSoul > 0 && !visualOnly) {
        const sparkX = actor.x + Math.cos(aim) * 62, sparkY = actor.y + Math.sin(aim) * 62;
        for (let k = 0; k < 5; k++) {
          const sa = aim + rand(-0.65, 0.65), ss = rand(90, 210);
          Pools.spawnParticle(sparkX, sparkY, Math.cos(sa) * ss, Math.sin(sa) * ss, 0.28, k % 2 === 0 ? '#fb923c' : '#fde047', rand(3.5, 5.5));
        }
        pushProj({ x: actor.x + Math.cos(aim) * 18, y: actor.y + Math.sin(aim) * 18, vx: Math.cos(aim) * 680, vy: Math.sin(aim) * 680, r: 11, life: 0.32, mult: 0.25 * dmgScale, pierce: 3, color: '#fb923c', status: 'burn', vfx: 'dragon_wave' });
        if (buffs.dragonSoulHaste > 0 && actor.atkCount % 2 === 0) {
          pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 720, vy: Math.sin(aim) * 720, r: 22, life: 0.48, mult: 1.15 * dmgScale, pierce: 99, color: '#f97316', status: 'burn', vfx: 'dragon_wave' });
        }
      }
      if (buffs.dragonForm > 0 || (basicMod.awakened && (actor.qiStacks || 0) >= 5)) {
        const waveMult = (buffs.dragonForm > 0 ? 1.35 : 0.75) * dmgScale;
        const critF = buffs.dragonForm > 0 && basicMod.awakened;
        pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 680, vy: Math.sin(aim) * 680, r: buffs.dragonForm > 0 ? 22 : 13, life: 0.48, mult: waveMult, pierce: 99, forceCrit: critF, color: '#fb923c', status: 'burn', vfx: 'dragon_wave' });
      }
    }
    if (heroId === 'vesper' && !visualOnly) {
      // Vesper R (Phân Thân Bóng Đêm): every active shadow clone mirrors Vesper's attack/shuriken for 45% DMG (can Crit)!
      for (const sm of this.summons) {
        if (!sm.isVesperClone || sm.hp <= 0 || sm.ownerId !== actorId) continue;
        sm.mirrorCount = (sm.mirrorCount || 0) + 1;
        let cAim = aim;
        let nearE = null, nearD = 260;
        const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(sm.x, sm.y, 260, _gridBufHom) : this.enemies;
        for (let ei = 0; ei < cands.length; ei++) {
          const ce = cands[ei];
          if (!ce || ce.hp <= 0) continue;
          const cd = dist(sm.x, sm.y, ce.x, ce.y);
          if (cd < nearD) { nearD = cd; nearE = ce; }
        }
        if (nearE) cAim = Math.atan2(nearE.y - sm.y, nearE.x - sm.x);
        sm.aim = cAim;
        const cloneMult = 0.30 * (sm.dmgScale || 1.0);
        if (st.ranged) {
          pushProj({ x: sm.x, y: sm.y, vx: Math.cos(cAim) * 840, vy: Math.sin(cAim) * 840, r: 8, life: 0.55, mult: cloneMult, pierce: 2, color: '#22d3ee', status: basicMod.branch === 'B' ? 'bleed' : null, vfx: 'shuriken' });
        } else {
          this.slashArcs.push({ x: sm.x, y: sm.y, angle: cAim, r: 96, span: 1.25, life: 0.16, maxLife: 0.16, color: '#a855f7', xSlash: true });
          for (let ei = 0; ei < cands.length; ei++) {
            const ce = cands[ei];
            if (ce && ce.hp > 0 && dist(sm.x, sm.y, ce.x, ce.y) <= 102 + ce.r) {
              this.hitEnemy(ce, cloneMult, basicMod.branch === 'B' ? 'bleed' : null, st.atk, false, 1.0, actor);
            }
          }
        }
        if (sm.awakened && sm.mirrorCount % 3 === 0) {
          this.aoe(sm.x, sm.y, 98, 0.75 * (sm.dmgScale || 1), '#22d3ee', 'bleed', 0, true, st.atk, actor);
        }
      }
    }
    if (heroId === 'nova' && actor.atkCount % 3 === 0 && !visualOnly) {
      actor.cd.E = Math.max(0, (actor.cd.E || 0) - 1.0);
      actor.skillCds = [actor.cd.Q || 0, actor.cd.E, actor.cd.R || 0];
    }
    if (heroId === 'vesper' && basicMod.awakened && actor.atkCount % 3 === 0) {
      for (let i = -1; i <= 1; i += 2) {
        const a = aim + i * 0.22;
        pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 800, vy: Math.sin(a) * 800, r: 8, life: 0.5, mult: 0.85 * dmgScale, pierce: 2, color: '#06b6d4', status: 'bleed', vfx: 'shuriken' });
      }
    }
    if (heroId === 'vlad' && basicMod.awakened && actor.atkCount % 3 === 0) {
      pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 650, vy: Math.sin(aim) * 650, r: 22, life: 0.55, mult: 1.45 * dmgScale, pierce: 99, color: '#f43f5e', status: 'bleed', vfx: 'wave' });
    }

    const baseStatus = hasInferno ? 'burn' : heroId === 'freya' ? 'slow' : heroId === 'morwen' ? 'poison'
      : (heroId === 'vlad' || (heroId === 'vesper' && basicMod.branch === 'B')) ? 'bleed'
      : (heroId === 'nova' && basicMod.branch === 'B') ? 'burn' : null;
    const shape = st.weaponShape || 'wide_arc';
    const extraForceCrit = isStealthCrit;
    const extraCritMult = isStealthCrit ? 1.45 : 1.0;

    if (st.ranged) {
      if (actor === this.p) SFX.play('shoot');
      const vance4th = heroId === 'vance' && ((actor.atkCount % 4 === 0) || actor.primed4thShot);
      if (heroId === 'vance' && actor.primed4thShot && !visualOnly) actor.primed4thShot = false;

      if (shape === 'homing_pair') {
        // Sách (Book): Morwen homing poison skulls, Vlad crimson blood bolts, Nyx 3 galaxy orbs!
        if (heroId === 'morwen') {
          const isLv5Burst = basicMod.awakened && actor.atkCount % 3 === 0;
          const cnt = isLv5Burst ? 3 : 2;
          const novaExplodeR = Math.max(basicMod.branch === 'A' ? 68 : 0, isLv5Burst ? 65 : 0);
          for (let i = 0; i < cnt; i++) {
            const a = aim + (cnt === 3 ? (i - 1) * 0.22 : (i === 0 ? -0.18 : 0.18));
            pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 530, vy: Math.sin(a) * 530, r: 10.5, life: 1.25, mult: 0.52 * dmgScale, homing: true, color: '#84cc16', status: 'poison', explodeR: novaExplodeR, vfx: 'skull' });
          }
          if (!visualOnly) {
            actor.buffs = actor.buffs || {};
            actor.buffs.skelFrenzy = 3.5;
            for (const sm of this.summons) if (sm.isAlly && !sm.isTurret && !sm.isVesperClone && sm.ownerId === actorId) sm.frenzy = 3.5;
          }
        } else if (heroId === 'vlad') {
          for (let i = 0; i < 2; i++) {
            const a = aim + (i === 0 ? -0.16 : 0.16);
            pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 610, vy: Math.sin(a) * 610, r: 9.5, life: 1.15, mult: 0.56 * dmgScale, homing: true, color: '#f43f5e', status: 'bleed', vfx: 'bat' });
          }
          if (!visualOnly && buffs.bloodThirst > 0 && buffs.bloodThirstAwakened) {
            actor.cd.Q = Math.max(0, (actor.cd.Q || 0) - 0.4);
            if (actor.skillCds) actor.skillCds[0] = actor.cd.Q;
          }
        } else {
          const cnt = 3 + ((heroId === 'nyx' && basicMod.branch === 'A') ? 1 : 0);
          const orbMult = heroId === 'nyx' ? (basicMod.branch === 'A' ? 0.36 : 0.42) : 0.76;
          for (let i = 0; i < cnt; i++) {
            const a = aim + (i - (cnt - 1) / 2) * 0.28;
            pushProj({
              x: actor.x, y: actor.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 9, life: 1.15,
              mult: orbMult * dmgScale, homing: true, explodeR: (heroId === 'nyx' && basicMod.awakened && actor.atkCount % 3 === 0) ? 75 : 0,
              extraPen: (heroId === 'nyx' && basicMod.branch === 'B') ? 0.10 : 0,
              status: (heroId === 'nyx' && basicMod.branch === 'B') ? 'slow' : baseStatus, vfx: 'galaxy_orb'
            });
          }
        }
      } else if (shape === 'orb' && heroId === 'freya') {
        // Trượng (Staff) for Freya: Piercing Frost Prism Beam + instant Slow (0 Freeze!)
        const bx = actor.x + Math.cos(aim) * effRange, by = actor.y + Math.sin(aim) * effRange;
        this.beams.push({ x1: actor.x, y1: actor.y - 6, x2: bx, y2: by, life: 0.18, maxLife: 0.18, color: '#38bdf8', jagged: false });
        if (!visualOnly) {
          this.hitLine(actor.x, actor.y, bx, by, 26, 1.0 * dmgScale, 'slow', actor);
          if (basicMod.branch === 'A') this.aoe(bx, by, 72, 0.45 * dmgScale, '#7dd3fc', 'slow', 0, false, st.atk, actor);
          if (basicMod.awakened && actor.atkCount % 4 === 0) {
            // Freya BASIC Thức Tỉnh (Lv.5): Đòn thứ 4 nổ sương băng 75px gây thêm 45% ATK và làm mới Làm Chậm (0 Đóng Băng!)
            this.aoe(bx, by, 75, 0.45, '#7dd3fc', 'slow', 0, false, st.atk, actor);
          }
        }
      } else if (shape === 'orb') {
        // Trượng (Staff) for Lyra: Explosive Elemental Star Orb!
        const spd = (heroId === 'lyra' && basicMod.branch === 'A') ? 760 : 600;
        let explodeR = 90;
        if (heroId === 'lyra' && basicMod.branch === 'B') explodeR = Math.round(explodeR * 1.35);
        pushProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * spd, vy: Math.sin(aim) * spd,
          r: 12, life: effRange / spd, mult: 0.95 * dmgScale, explodeR,
          homing: heroId === 'lyra' && basicMod.awakened,
          mpOnHit: (heroId === 'lyra' && basicMod.branch === 'B') ? 2 : 0,
          status: baseStatus, vfx: 'star_orb'
        });
        if (heroId === 'lyra' && basicMod.branch === 'A' && actor.atkCount % 2 === 0) {
          const a2 = aim + (Math.random() < 0.5 ? 0.18 : -0.18);
          pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a2) * 740, vy: Math.sin(a2) * 740, r: 8, life: 0.65, mult: 0.62 * dmgScale, homing: true, explodeR: 48, color: '#e879f9', vfx: 'star_orb' });
        }
      } else {
        // Cung (Bow: Sylvan) & Súng (Gun: Nova, Vance)
        const speed = (heroId === 'vance' || (basicMod.branch === 'A' && heroId === 'sylvan')) ? 980 : 820;
        const pierce = vance4th ? 99 : ((heroId === 'sylvan' ? 2 : 1) + (heroId === 'sylvan' && basicMod.branch === 'B' ? 2 : 0));
        const fanCnt = (heroId === 'sylvan' && basicMod.awakened && actor.atkCount % 3 === 0) ? 3 : 1;
        for (let f = 0; f < fanCnt; f++) {
          const fa = aim + (fanCnt === 3 ? (f - 1) * 0.16 : 0);
          const vanceCritExtra = (vance4th && heroId === 'vance' && basicMod.branch === 'B') ? 1.20 : 1.0;
          const baseBowGun = heroId === 'sylvan' ? 0.95 : 1.02;
          pushProj({
            x: actor.x + Math.cos(fa) * 18, y: actor.y + Math.sin(fa) * 18,
            vx: Math.cos(fa) * speed, vy: Math.sin(fa) * speed,
            r: vance4th ? 13 : 8.5, life: effRange / speed,
            mult: (vance4th ? 1.25 : baseBowGun) * dmgScale, pierce,
            forceCrit: vance4th || extraForceCrit,
            extraMult: extraCritMult * vanceCritExtra,
            longRangeBonus: heroId === 'sylvan',
            explodeR: (vance4th && heroId === 'vance' && basicMod.awakened) ? 95 : ((heroId === 'nova' && basicMod.branch === 'B') ? 55 : 0),
            originX: actor.x, originY: actor.y,
            color: vance4th ? '#fde047' : col, status: (heroId === 'sylvan' && basicMod.branch === 'B') ? 'slow' : baseStatus,
            vfx: vance4th ? 'vance4th' : (shape === 'bullet' || heroId === 'vance' || heroId === 'nova') ? 'bullet' : 'arrow'
          });
        }
        if (heroId === 'nova' && basicMod.awakened && actor.atkCount % 3 === 0) {
          const bx = actor.x + Math.cos(aim) * effRange, by = actor.y + Math.sin(aim) * effRange;
          this.beams.push({ x1: actor.x, y1: actor.y - 6, x2: bx, y2: by, life: 0.16, maxLife: 0.16, color: '#facc15', jagged: true });
          if (!visualOnly) this.hitLine(actor.x, actor.y, bx, by, 24, 1.35 * dmgScale, 'burn', actor);
        }
      }
      if (!visualOnly) {
        this.hitDungeonTargets(actor.x + Math.cos(aim) * 55, actor.y + Math.sin(aim) * 55, 48, st.atk, false, vance4th || isStealthCrit);
      }
      return true;
    }

    // Melee Attack Execution (Đại Kiếm, Dao Găm, Rìu, Găng Tay Đấm Bốc)
    if (actor === this.p) SFX.play('swing');
    const arcSpan = shape === 'wide_arc' ? 1.55 : shape === 'heavy_arc' ? 1.35 : 1.18;
    const hitsCount = shape === 'double_arc' ? 2 : 1;
    const slashVfxKey = (heroId === 'vesper' || shape === 'double_arc') ? 'slash_shadow_x'
      : (shape === 'heavy_arc' || heroId === 'ragnar' || heroId === 'ryujin' || hasInferno) ? 'slash_fire_axe'
      : 'slash_holy';
    this.slashArcs.push({ x: actor.x, y: actor.y, angle: aim, r: effRange, span: arcSpan, life: 0.18, maxLife: 0.18, color: hasInferno ? '#fb923c' : col, xSlash: heroId === 'vesper' || shape === 'double_arc', vfxKey: slashVfxKey });
    if (visualOnly) return true;

    const knock = (shape === 'heavy_arc' || heroId === 'ragnar' || (heroId === 'ryujin' && basicMod.branch === 'B' && actor.atkCount % 3 === 0)) ? 75 : 0;
    const meleeStatus = (heroId === 'ryujin' && basicMod.branch === 'B' && actor.atkCount % 3 === 0) ? 'burn' : baseStatus;
    let didHit = false;

    const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
      ? SpatialGrid.query(actor.x, actor.y, effRange + 28, _gridBufProj)
      : this.enemies;
    for (let h = 0; h < hitsCount; h++) {
      const twoHitBase = (heroId === 'vesper' || heroId === 'ryujin') ? 0.48 : 0.56;
      const mult = (hitsCount === 2 ? twoHitBase : 1.0) * dmgScale;
      for (let ei = 0; ei < cands.length; ei++) {
        const e = cands[ei];
        if (!e || e.hp <= 0) continue;
        const reach = effRange + e.r;
        if (distSq(actor.x, actor.y, e.x, e.y) <= reach * reach) {
          const da = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - actor.y, e.x - actor.x) - aim), Math.cos(Math.atan2(e.y - actor.y, e.x - actor.x) - aim)));
          if (da < arcSpan) {
            didHit = true;
            if (heroId === 'kael' && basicMod.branch === 'B') {
              e.armorBreak = Math.max(e.armorBreak || 0, 3.5);
              this.grantActorShield(actor, st.maxHp * 0.025, SHIELD_DURATION_SEC);
            }
            this.hitEnemy(e, mult, meleeStatus, st.atk, extraForceCrit, extraCritMult, actor);
            if (knock > 0 && !e.isBoss && e.hp > 0) {
              const ka = Math.atan2(e.y - actor.y, e.x - actor.x);
              const moved = this.moveEntityInWorld ? this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * knock, e.y + Math.sin(ka) * knock, e.r) : { x: e.x + Math.cos(ka) * knock, y: e.y + Math.sin(ka) * knock };
              e.x = moved.x; e.y = moved.y;
              this.clampMobToOwnerRoom(e);
            }
            this.onMeleeHitPassives(actor, st, basicMod);
          }
        }
      }
      if (heroId === 'ragnar' && basicMod.branch === 'B' && actor.atkCount % 3 === 0) {
        this.aoe(actor.x + Math.cos(aim) * 55, actor.y + Math.sin(aim) * 55, 118, 1.05 * dmgScale, '#f97316', 'bleed', 45, false, st.atk, actor);
      }
      this.hitDungeonTargets(actor.x + Math.cos(aim) * effRange * 0.5, actor.y + Math.sin(aim) * effRange * 0.5, effRange * 0.65, st.atk, false, shape === 'heavy_arc' || isStealthCrit);
    }
    actor._activeHitKind = null;
    return true;
  },

  onMeleeHitPassives(actor, st, basicMod = null) {
    const heroId = this.getActorHeroId(actor);
    if (heroId === 'kael') {
      const nowT = this.time || 0;
      if (actor._kaelPassiveHealAt === undefined || nowT < actor._kaelPassiveHealAt || (nowT - actor._kaelPassiveHealAt) >= 0.5) {
        actor._kaelPassiveHealAt = nowT;
        this.healActor(actor, st.maxHp * 0.005);
      }
    }
    if (heroId === 'ryujin') {
      const add = (basicMod && basicMod.branch === 'A') ? 2 : 1;
      actor.qiStacks = Math.min(5, (actor.qiStacks || 0) + add);
      actor.qiTimer = (basicMod && basicMod.branch === 'A') ? 7.5 : 5.5;
    }
  },

  hitLine(x1, y1, x2, y2, width, mult, status, actor = this.p, opts = null) {
    const st = this.getActorStats(actor);
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
      ? SpatialGrid.queryBox(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2), width, _gridBufAoe)
      : this.enemies;
    let tickHitSet = null;
    if (opts && opts.sharedTickHits && opts.tickSeq !== undefined) {
      tickHitSet = opts.sharedTickHits.get(opts.tickSeq);
      if (!tickHitSet) {
        tickHitSet = new Set();
        opts.sharedTickHits.set(opts.tickSeq, tickHitSet);
      }
      if (opts.tickSeq > 2) opts.sharedTickHits.delete(opts.tickSeq - 2);
    }
    for (let i = 0; i < cands.length; i++) {
      const e = cands[i];
      if (!e || e.hp <= 0) continue;
      const t = clamp(((e.x - x1) * dx + (e.y - y1) * dy) / len2, 0, 1);
      const px = x1 + t * dx, py = y1 + t * dy;
      const hr = width + e.r;
      if (distSq(px, py, e.x, e.y) <= hr * hr) {
        let hitScale = 1.0;
        if (tickHitSet) {
          if (tickHitSet.has(e.id)) hitScale = opts.overlapDecay ?? 0.45;
          tickHitSet.add(e.id);
        }
        this.hitEnemy(e, mult * hitScale, status, st.atk, false, 1.0, actor);
      }
    }
    this.hitDungeonTargets((x1 + x2) / 2, (y1 + y2) / 2, Math.max(width, Math.sqrt(len2) * 0.5), st.atk * mult, false, false);
  },

  hitDungeonTargets(x, y, r, atkVal, isSkillAoe = false, isHeavy = false) {
    if (this.activeEvent && this.activeEvent.type === 'meteor_storm' && this.activeEvent.crystals) {
      this.hitRiftCrystalsInRadius(x, y, r, 1, atkVal);
    }
    if (this.dungeon && this.dungeon.secretWalls) {
      const swR = r + 14, swRSq = swR * swR;
      for (const sw of this.dungeon.secretWalls) {
        if (sw.opened) continue;
        const cx = clamp(x, sw.x, sw.x + sw.w), cy = clamp(y, sw.y, sw.y + sw.h);
        if (distSq(x, y, cx, cy) <= swRSq) {
          sw.hp = Math.max(0, sw.hp - (isSkillAoe ? 3 : isHeavy ? 1.5 : 1));
          for (let k = 0; k < 5; k++) Pools.spawnParticle(sw.cx + rand(-18, 18), sw.cy + rand(-18, 18), rand(-90, 90), rand(-90, 90), 0.35, '#a8a29e', 4.5);
          if (sw.hp <= 0) {
            sw.opened = true;
            if (typeof MapChunkCache !== 'undefined') MapChunkCache.invalidateRect(sw.x, sw.y, sw.w, sw.h);
            if (this.dungeonState) {
              this.dungeonState.openedSecretWalls[sw.id] = true;
              if (sw.roomId >= 0) this.dungeonState.discoveredRooms[sw.roomId] = true;
            }
            for (let k = 0; k < 16; k++) {
              const ang = rand(0, Math.PI * 2), spd = rand(80, 240);
              Pools.spawnParticle(sw.cx + rand(-22, 22), sw.cy + rand(-22, 22), Math.cos(ang) * spd, Math.sin(ang) * spd, rand(0.35, 0.7), k % 3 === 0 ? '#fde047' : '#94a3b8', rand(4, 8));
            }
            this.slashArcs.push({ x: sw.cx, y: sw.cy, angle: 0, r: 68, life: 0.25, maxLife: 0.25, color: '#cbd5e1', full: true });
            const rm = this.dungeon.rooms && this.dungeon.rooms[sw.roomId];
            if (rm) rm.discovered = true;
            SFX.play('lvl');
            this.shake = Math.max(this.shake, 5);
            UI.toast('🗝️ BỨC TƯỜNG BÍ MẬT VỠ TAN! Đã mở Phòng Ẩn!', 'text-amber-300');
            if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
          } else {
            Pools.spawnFloat(sw.cx, sw.cy - 20, `🪨 Nứt (${Math.ceil(sw.hp)}/3)`, '#cbd5e1', 13, 0.65, false);
          }
        }
      }
    }
    if (this.dungeon && this.dungeon.iceCrystals && this.dungeon.iceCrystals.length > 0 && !NetMgr.isClient()) {
      const icR = r + 28, icRSq = icR * icR;
      for (let i = 0; i < this.dungeon.iceCrystals.length; i++) {
        const ic = this.dungeon.iceCrystals[i];
        if (ic.hp > 0 && distSq(x, y, ic.x, ic.y) <= icRSq) {
          ic.hp = Math.max(0, ic.hp - 1);
          if (this.dungeonState && this.dungeonState.iceCrystalsHp) this.dungeonState.iceCrystalsHp[i] = ic.hp;
          const shCnt = ic.hp <= 0 ? 18 : 6;
          for (let pk = 0; pk < shCnt; pk++) {
            const pa = (Math.PI * 2 / shCnt) * pk + rand(-0.25, 0.25);
            const ps = ic.hp <= 0 ? rand(95, 235) : rand(55, 130);
            Pools.spawnParticle(ic.x + rand(-12, 12), ic.y - 16 + rand(-14, 14), Math.cos(pa) * ps, Math.sin(pa) * ps - 24, ic.hp <= 0 ? rand(0.38, 0.65) : 0.30, pk % 3 === 0 ? '#e0f2fe' : pk % 3 === 1 ? '#7dd3fc' : '#38bdf8', ic.hp <= 0 ? rand(4, 7.5) : rand(3, 5));
          }
          Pools.spawnFloat(ic.x, ic.y - 28, ic.hp <= 0 ? '❄️ VỠ PHA LÊ!' : `❄️ (${ic.hp}/${ic.maxHp})`, '#7dd3fc', 14, 0.7, true);
          SFX.play(ic.hp <= 0 ? 'lvl' : 'freeze');
          if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
          if (this.dungeon.iceCrystals.every(c => c.hp <= 0)) {
            if (this.activeBoss && this.activeBoss.frostShield) {
              this.activeBoss.frostShield = false;
              this.activeBoss.stun = Math.max(this.activeBoss.stun || 0, 2.2);
              UI.toast('💥 TOÀN BỘ PHA LÊ BĂNG ĐÃ VỠ! Boss lộ điểm yếu!', 'text-cyan-300');
            } else {
              UI.toast('❄️ 3 TRỤ BĂNG ĐÃ TAN VỠ! Hãy tiến tới Khối Băng Cổ bấm [F] triệu hồi Băng Vương!', 'text-cyan-300');
            }
          }
        }
      }
    }
    // Ch.I Floor 1 Destructible Goblin War Drums (HP bar, breaks to remove +25% Goblin buff & spawn Warlord!)
    if (this.dungeon && this.dungeon.warDrums && this.dungeon.warDrums.length > 0 && !NetMgr.isClient()) {
      const dg = this.dungeon, ds = this.dungeonState;
      const nowT = this.time || 0;
      for (const wd of dg.warDrums) {
        if (wd.destroyed) continue;
        const dr = r + (wd.r || 28) + 12;
        if (distSq(x, y, wd.x, wd.y) <= dr * dr) {
          if (wd._lastHitT !== undefined && nowT >= wd._lastHitT && (nowT - wd._lastHitT) < 0.08) continue;
          wd._lastHitT = nowT;
          const dmg = Math.max(22, Math.round((atkVal || 35) * (isSkillAoe ? 1.2 : isHeavy ? 1.4 : 1.0)));
          wd.hp = Math.max(0, (wd.hp || 0) - dmg);
          Pools.spawnFloat(wd.x, wd.y - 44, `-${fmt(dmg)}`, '#fb923c', 15, 0.72, true);
          for (let pk = 0; pk < 5; pk++) {
            Pools.spawnParticle(wd.x + rand(-14, 14), wd.y - 10, rand(-90, 90), rand(-110, -20), 0.32, pk % 2 === 0 ? '#92400e' : '#ef4444', 3.6);
          }
          SFX.play('hit');
          if (wd.hp <= 0) {
            wd.destroyed = true;
            if (ds) ds.drumsDestroyed = dg.warDrums.filter(d => d.destroyed).length;
            // Immediately remove War Drum buff from all Goblins around this drum!
            const bR2 = (wd.buffR || 280) * (wd.buffR || 280);
            for (let ei = 0; ei < this.enemies.length; ei++) {
              const en = this.enemies[ei];
              if (en && en.drumBuffed && distSq(en.x, en.y, wd.x, wd.y) <= bR2) en.drumBuffed = false;
            }
            this.slashArcs.push({ x: wd.x, y: wd.y, angle: 0, r: 86, life: 0.26, maxLife: 0.26, color: '#ef4444', full: true });
            this.shake = Math.max(this.shake, 6);
            SFX.play('lvl');
            Pools.spawnFloat(wd.x, wd.y - 54, `💥 VỠ TRỐNG CHIẾN! (${ds ? ds.drumsDestroyed : 1}/${ds ? ds.drumsTotal : 2})`, '#fde047', 17, 1.2, true);
            if (ds && ds.drumsDestroyed >= ds.drumsTotal && !ds.floorSubBossSpawned) {
              this.spawnCh1Floor1Warlord();
            } else {
              UI.toast('🥁 Đã đập vỡ Trống Chiến Goblin! Buff +25% tốc độ của lũ Goblin quanh trại đã biến mất!', 'text-amber-300');
            }
          }
        }
      }
    }
    // Striking Ch.I Goblin War Drum or Ch.II Hydra/Scorpion Nests directly with attacks also summons Mini-Boss!
    if (this.dungeon && this.dungeonState && !NetMgr.isClient()) {
      const ds = this.dungeonState, dg = this.dungeon;
      if (dg.goblinCamp && dg.goblinCamp.drumPos && ds.goblinCampState !== 'active') {
        const dp = dg.goblinCamp.drumPos, dr = r + 36;
        if (distSq(x, y, dp.x, dp.y) <= dr * dr && this.getMiniBossCooldownSec('goblin_warlord') <= 0 && this.getGoblinCampAliveGuards() <= 0) {
          this.startGoblinWarlordEncounter();
        }
      }
      if (dg.hydraDen && dg.hydraDen.nestPos && ds.hydraDenState !== 'active') {
        const np = dg.hydraDen.nestPos, nr = r + 38;
        if (distSq(x, y, np.x, np.y) <= nr * nr && this.getMiniBossCooldownSec('swamp_hydra') <= 0 && this.getCh2DenAliveGuards('hydra') <= 0) {
          this.startCh2MiniBossEncounter('hydra');
        }
      }
      if (dg.scorpionDen && dg.scorpionDen.nestPos && ds.scorpionDenState !== 'active') {
        const sp = dg.scorpionDen.nestPos, sr = r + 38;
        if (distSq(x, y, sp.x, sp.y) <= sr * sr && this.getMiniBossCooldownSec('swamp_scorpion_boss') <= 0 && this.getCh2DenAliveGuards('scorpion') <= 0) {
          this.startCh2MiniBossEncounter('scorpion');
        }
      }
      if (dg.boneGraveyard && dg.boneGraveyard.nestPos && ds.boneGraveyardState !== 'active') {
        const bp = dg.boneGraveyard.nestPos, br = r + 40;
        if (distSq(x, y, bp.x, bp.y) <= br * br && this.getMiniBossCooldownSec('bone_dragon') <= 0) {
          this.startBoneDragonEncounter();
        }
      }
      if (!isSkillAoe && dg.ch1Puzzle && ds.ch1Puzzle && !ds.ch1Puzzle.solved && Array.isArray(dg.ch1Puzzle.pillars)) {
        const pcd = ds.ch1Puzzle.pillarCd || (ds.ch1Puzzle.pillarCd = { moon: 0, sun: 0, eclipse: 0 });
        for (const pl of dg.ch1Puzzle.pillars) {
          if ((pcd[pl.id] || 0) > 0) continue;
          const prR = r + 32;
          if (distSq(x, y, pl.x, pl.y) <= prR * prR) {
            pcd[pl.id] = 0.42;
            this.hitCh1RunePillar(pl.id);
            break;
          }
        }
      }
    }
  },

  hitCh1RunePillar(pillarId) {
    if (!this.dungeon || !this.dungeon.ch1Puzzle || !this.dungeonState || !this.dungeonState.ch1Puzzle) return false;
    const dg = this.dungeon, ds = this.dungeonState, pz = ds.ch1Puzzle, m = this.currentMap;
    if (pz.solved) return false;
    const pzCfg = (typeof STORY_CH1 !== 'undefined' && STORY_CH1.puzzles && STORY_CH1.puzzles.forestRunes) || {};
    const order = pzCfg.correctOrder || ['moon', 'sun', 'eclipse'];
    const plObj = (dg.ch1Puzzle.pillars || []).find(pl => pl.id === pillarId);
    if (!plObj) return false;

    if (!Array.isArray(pz.progress)) pz.progress = [];
    if (pz.progress.includes(pillarId)) {
      Pools.spawnFloat(plObj.x, plObj.y - 42, `${plObj.symbol} Đã sáng (${pz.progress.length}/3)`, plObj.color, 13, 0.7, false);
      return true;
    }

    const expected = order[pz.progress.length];
    if (pillarId === expected) {
      pz.progress.push(pillarId);
      SFX.play('lvl');
      for (let k = 0; k < 14; k++) {
        const a = (Math.PI * 2 / 14) * k;
        Pools.spawnParticle(plObj.x, plObj.y - 14, Math.cos(a) * rand(65, 165), Math.sin(a) * rand(65, 165), 0.48, plObj.color, rand(3.5, 6.5));
      }
      Pools.spawnFloat(plObj.x, plObj.y - 46, `✓ ${plObj.symbol} (${pz.progress.length}/3)`, plObj.color, 16, 1.0, true);
      if (pz.progress.length >= order.length) {
        pz.solved = true;
        if (Account.solveForestRunes) Account.solveForestRunes();
        const cp = dg.ch1Puzzle.chestPos || { x: plObj.x, y: plObj.y };
        this.slashArcs.push({ x: cp.x, y: cp.y, angle: 0, r: 95, life: 0.35, maxLife: 0.35, color: '#fde047', full: true });
        Pools.spawnFloat(cp.x, cp.y - 42, '🔓 MỞ KHÓA RƯƠNG CỔ!', '#fde047', 18, 1.4, true);
        UI.toast('🔓 ĐÚNG THỨ TỰ CỔ NGỮ! Rương Cổ Vật Chiến Tranh ở giữa đền đã mở khóa!', 'text-amber-300');
      }
      if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      return true;
    }

    // Wrong pillar order: reset lights & spawn 3 ambush monsters!
    pz.progress = [];
    pz.flashFailT = 0.75;
    pz.fails = (pz.fails || 0) + 1;
    if (Account.recordForestRuneFail) Account.recordForestRuneFail();
    SFX.play('curse');
    this.shake = Math.max(this.shake, 7);
    Pools.spawnFloat(plObj.x, plObj.y - 46, '❌ SAI THỨ TỰ!', '#fb7185', 17, 1.1, true);
    for (let k = 0; k < 14; k++) {
      const a = (Math.PI * 2 / 14) * k;
      Pools.spawnParticle(plObj.x, plObj.y - 12, Math.cos(a) * rand(80, 190), Math.sin(a) * rand(80, 190), 0.45, '#f43f5e', rand(4, 7));
    }

    const ambushCfg = pzCfg.wrongAmbush || { spawnCount: 3, mobTypes: ['slime', 'goblin'], hintAfterFails: 2 };
    const spawnCnt = ambushCfg.spawnCount || 3;
    const pRm = dg.ch1Puzzle.room;
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const coopScale = this.getCoopScaling();
    const lv = Math.max(m.lvMin + 2, Math.round((m.lvMin + m.lvMax) * 0.5) + (Account.worldTier - 1) * 15);
    for (let si = 0; si < spawnCnt; si++) {
      const rawT = (ambushCfg.mobTypes || ['slime', 'goblin'])[si % (ambushCfg.mobTypes || ['slime', 'goblin']).length];
      const realMType = rawT === 'slime' ? 'slime_grass' : (rawT === 'goblin' ? (si % 2 === 0 ? 'goblin_club' : 'goblin_archer') : rawT);
      const ang = (Math.PI * 2 / spawnCnt) * si + 0.35;
      const tx = pRm.cx + Math.cos(ang) * 125;
      const ty = pRm.cy + Math.sin(ang) * 125;
      const spPos = DungeonGen.findSafeSpawnPoint(dg, ds, tx, ty, 18, pRm, { clearance: 22 });
      const mob = this.createMonster(realMType, lv, spPos.x, spPos.y, {
        mapId: m.id, ownerRoomId: dg.ch1Puzzle.roomId, roomGuard: true, wtM, coopScale
      });
      this.enemies.push(mob);
      Pools.spawnParticle(spPos.x, spPos.y, 0, -30, 0.35, '#a855f7', 6);
    }

    UI.toast('❌ Sai thứ tự Cổ Ngữ! Toàn bộ trụ đã tắt và 3 quái vật phục kích xuất hiện!', 'text-rose-300');
    if (pz.fails >= (ambushCfg.hintAfterFails || 2) && ambushCfg.lyraHint) {
      UI.toast(`💙 ${ambushCfg.lyraHint}`, 'text-sky-300');
    }
    if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
    return false;
  },

  hitRiftCrystalsInRadius(x, y, r, mult, flatAtk = null) {
    const ev = this.activeEvent;
    if (!ev || ev.type !== 'meteor_storm' || !ev.crystals) return;
    const atk = flatAtk ?? Account.heroes[this.p.id].stats.atk;
    const crR = r + 24, crRSq = crR * crR;
    for (let i = 0; i < ev.crystals.length; i++) {
      const cr = ev.crystals[i];
      if (cr.hp > 0 && distSq(x, y, cr.x, cr.y) <= crRSq) {
        const dmg = Math.round(atk * mult);
        cr.hp -= dmg;
        Pools.spawnFloat(cr.x, cr.y - 36, '-' + fmt(dmg), '#e879f9', 15, 0.6, false, { targetId: 'cr_' + i, dmg, prefix: '-' });
        if (cr.hp <= 0) {
          SFX.play('lvl');
          UI.toast('💎 Đã phá hủy 1 Tinh Thể Vết Nứt!', 'text-fuchsia-300');
          if (ev.crystals.every(c => c.hp <= 0)) {
            this.finishMeteorStorm();
          }
        }
      }
    }
  },

  castSkill(k, actor = this.p, forcedAim = null, targetX = null, targetY = null) {
    if (actor === this.p && this.isAutoWalking) this.cancelAutoWalk();
    if (!actor || actor.downed) return false;
    const heroId = this.getActorHeroId(actor);
    const def = getHeroDef(heroId);
    const st = this.getActorStats(actor);
    const mod = this.getActorSkillMods(actor, k);
    const isLocal = actor === this.p;
    const actorId = this.getActorId(actor);
    const slotIdx = k === 'Q' ? 0 : k === 'E' ? 1 : 2;
    const buffs = actor.buffs || (actor.buffs = {});
    actor.cd = actor.cd || { Q: 0, E: 0, R: 0 };
    actor.skillCds = actor.skillCds || [actor.cd.Q || 0, actor.cd.E || 0, actor.cd.R || 0];

    if (actor.cd[k] > 0) return false;

    // Nova R (Cộng Hưởng Pháo Laser): MUST check for >= 1 active Turret/Drone BEFORE consuming CD or Mana!
    if (heroId === 'nova' && k === 'R') {
      let myTurrets = [];
      if (isLocal && NetMgr.isClient()) {
        const rs = (typeof NetInterpolator !== 'undefined' && NetInterpolator.getRemoteSummons)
          ? [...NetInterpolator.getRemoteSummons().values()]
          : [];
        myTurrets = rs.filter(s => s.isTurret && !s.isVesperClone && s.hp > 0);
      } else {
        myTurrets = this.summons.filter(s => s.isAlly && s.isTurret && !s.isShadowClone && !s.isVesperClone && s.ownerId === actorId && s.hp > 0);
      }
      if (myTurrets.length === 0 && !mod.awakened) {
        if (isLocal && (actor.noMpCd || 0) <= 0) {
          actor.noMpCd = 0.7;
          SFX.play('blip');
          Pools.spawnFloat(actor.x, this.playerFloatY(actor, 42), '⚠️ Hãy đặt Tháp Pháo [E] trước!', '#fbbf24', 14, 0.95, false);
          UI.toast('⚠️ Hãy đặt Tháp Pháo [E] trước!', 'text-amber-300');
        }
        return false;
      }
    }

    const afCast = st.artFlags || {};
    const rawMpCost = (def.skills[k] && def.skills[k].mp) ? def.skills[k].mp : 20;
    const mpCost = Math.max(1, Math.round(rawMpCost * (1 - (afCast.mpCostReducePct || 0) / 100)));
    if (isLocal && (actor.mp || 0) < mpCost) {
      if ((actor.noMpCd || 0) <= 0) {
        actor.noMpCd = 0.7;
        SFX.play('blip');
        Pools.spawnFloat(actor.x, this.playerFloatY(actor, 40), `💧 Thiếu Mana (${mpCost} MP)`, '#38bdf8', 14, 0.85, false);
        UI.toast(`💧 Không đủ Mana để dùng [${k}] ${def.skills[k].name} (Cần ${mpCost} MP)!`, 'text-sky-300');
      }
      return false;
    }

    actor.mp = Math.max(0, (actor.mp || st.maxMp || 120) - mpCost);
    const baseCd = def.skills[k].cd * (1 - (st.cdr || 0) / 100) * (mod.cdMult || 1.0);
    actor.cd[k] = baseCd;
    actor.skillCds[slotIdx] = baseCd;

    const aim = forcedAim !== null ? forcedAim : (isLocal ? this.getAim() : (actor.aimAngle || 0));
    actor.aimAngle = aim;
    actor.facing = Math.cos(aim) >= 0 ? 1 : -1;
    if (!actor.moving) actor.dir = this.resolveDirFromVec(Math.cos(aim), Math.sin(aim), actor.dir);
    const tx = (targetX !== null && targetX !== undefined) ? targetX : (actor.x + Math.cos(aim) * 165);
    const ty = (targetY !== null && targetY !== undefined) ? targetY : (actor.y + Math.sin(aim) * 165);

    if (isLocal) {
      SFX.play(heroId === 'freya' ? 'freeze' : (heroId === 'vance' && k === 'Q') ? 'shoot' : 'skill');
      this.shake = Math.max(this.shake, k === 'R' ? 7 : 3.5);
    }

    // Co-op Client: send reliable CLIENT_ACTION immediately + local visual prediction ONLY
    if (isLocal && NetMgr.isClient()) {
      NetMgr.sendClientAction({ type: 'SKILL', slot: slotIdx, key: k, aim, targetX: Math.round(tx), targetY: Math.round(ty) });
      this.playSkillVisual(actor, k, aim, tx, ty, mod);
      if (k === 'E') {
        if (heroId === 'vesper' || heroId === 'nyx') {
          if (Account.getQualityCaps().ghosts) Pools.spawnGhost(actor.ghosts, actor.x, actor.y, actor.facing, 0.25, actor.dir);
          this.moveActorClamped(actor, actor.x + Math.cos(aim) * (heroId === 'nyx' ? 240 : 205), actor.y + Math.sin(aim) * (heroId === 'nyx' ? 240 : 205));
          actor.iFrame = 0.6;
        } else if (heroId === 'vance') {
          this.moveActorClamped(actor, actor.x - Math.cos(aim) * 175, actor.y - Math.sin(aim) * 175);
          actor.iFrame = 0.45;
        } else if (heroId === 'morwen') {
          buffs.necroEmpowered = 7.0;
        } else if (heroId === 'ragnar') {
          buffs.ragnarShield = SHIELD_DURATION_SEC;
        } else if (heroId === 'vlad') {
          buffs.bloodThirst = mod.branch === 'B' ? 8.0 : 6.0;
          buffs.bloodThirstSpdBonus = mod.branch === 'A' ? 0.35 : 0.20;
          buffs.bloodThirstHaste = mod.branch === 'A' ? 6.0 : 0;
        } else if (heroId === 'ryujin') {
          buffs.dragonSoul = 7.0;
          buffs.dragonSoulHaste = mod.branch === 'B' ? 7.0 : 0;
        }
      }
      return true;
    }

    if (NetMgr.isHost()) {
      NetMgr.emitCombatVfx(actorId, 'SKILL', k, actor.x, actor.y, aim, st.weaponType, heroId, mod.branch, mod.lv);
    }

    const ultBoost = (k === 'R' && afCast.ultDmgPct) ? (1 + afCast.ultDmgPct / 100) : 1.0;
    const dmgScale = (mod.dmgMult || 1.0) * (1 + (st.skillDmg || 0) / 100) * ultBoost;
    const rngScale = (mod.rangeMult || 1.0) * (1 + (afCast.skillRadiusPct || 0) / 100);
    const bp = mod.branchPower || 1.0;
    const prevSummonLenCast = this.summons.length;
    actor._activeHitKind = k;
    const addProj = (opts) => this.addProj(Pools.allocProj({ ownerId: actorId, ownerActor: actor, flatAtk: st.atk, pierce: 1, status: null, hitKind: k, ...opts }));
    const addZone = (opts) => this.addZone({ ownerId: actorId, ownerActor: actor, flatAtk: st.atk, hitKind: k, ...opts });

    if (heroId === 'kael') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (cnt === 2 ? (i === 0 ? -0.18 : 0.18) : 0);
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 690, vy: Math.sin(a) * 690, r: mod.branch === 'B' ? 46 : 28 * rngScale, life: 0.65, mult: (mod.branch === 'B' ? 2.25 : 1.85) * dmgScale, pierce: 99, color: '#fbbf24', knockback: mod.branch === 'B' ? 90 : 0, armorBreak: mod.branch === 'B', explodeR: mod.awakened ? 95 : 0, vfx: 'holy_wave' });
        }
      } else if (k === 'E') {
        const shAmt = st.maxHp * 0.20;
        this.grantActorShield(actor, shAmt, SHIELD_DURATION_SEC);
        buffs.holyShield = SHIELD_DURATION_SEC;
        actor.holyShieldExplode = mod.branch === 'A';
        actor.holyShieldAwakened = mod.awakened;
        this.healActor(actor, st.maxHp * 0.12, { isDirectSkillHeal: true });
        this.aoe(actor.x, actor.y, 175 * rngScale, 1.25 * dmgScale, '#60a5fa', 'stun', 120, true, st.atk, actor);
        if (NetMgr.isHost() || mod.branch === 'B') {
          const shareMult = mod.branch === 'B' ? 0.6 * bp : 0.25;
          const allyTargets = actor === this.p ? [...this.coopPlayers.values()] : [this.p, ...this.coopPlayers.values()].filter(x => x && x !== actor);
          for (const ally of allyTargets) {
            if (ally && !ally.downed && dist(actor.x, actor.y, ally.x, ally.y) < 380) {
              this.healActor(ally, (ally.maxHp || 200) * 0.12, { isDirectSkillHeal: true });
              this.grantActorShield(ally, shAmt * shareMult, SHIELD_DURATION_SEC);
            }
          }
          if (NetMgr.isHost()) NetMgr.emitTeamBuff(st.maxHp * 0.12, shAmt * shareMult, actor.name || 'Kael');
        }
      } else {
        if (mod.branch === 'A') {
          addZone({ type: 'meteor', isHolySword: true, x: tx, y: ty, r: 155 * rngScale, t: 0, delay: 0.32, mult: 3.8 * dmgScale * bp, color: '#fde047', status: 'stun', leaveBurn: true });
        } else if (mod.branch === 'B') {
          addZone({ type: 'holy_sanctuary', x: tx, y: ty, r: 190 * rngScale, life: 5.5, maxLife: 5.5, tick: 0, mult: 0.55 * dmgScale, color: '#60a5fa', healTeam: true, healPct: 0.02 });
        } else {
          for (let i = 0; i < 5; i++) addZone({ type: 'meteor', isHolySword: true, x: tx + rand(-115, 115), y: ty + rand(-115, 115), r: 88 * rngScale, t: 0, delay: 0.2 + i * 0.14, mult: 0.95 * dmgScale, color: '#fde047', status: 'stun' });
        }
        if (mod.awakened) addZone({ type: 'holy_smite', x: tx, y: ty, r: 210, life: 3.0, maxLife: 3.0, tick: 0, mult: 0.9 * dmgScale, color: '#fde047' });
      }
    } else if (heroId === 'vesper') {
      if (k === 'Q') {
        const half = mod.branch === 'A' ? 3 : 2;
        const stepA = mod.branch === 'A' ? 0.14 : 0.15;
        const qMult = (mod.branch === 'A' ? 0.62 : 0.72) * dmgScale;
        const qOutHits = new Map();
        const qRetHits = mod.branch === 'B' ? new Map() : null;
        for (let i = -half; i <= half; i++) {
          const a = aim + i * stepA;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 8,
            life: mod.branch === 'B' ? 0.95 : 0.55, mult: qMult, pierce: 5,
            boomerang: mod.branch === 'B', boomerangT: 0.36, returnMult: mod.branch === 'B' ? 0.65 : 1.0,
            sharedOutHits: qOutHits, sharedRetHits: qRetHits, multiHitDecay: 0.55,
            bleedOnCrit: mod.awakened, color: '#22d3ee', vfx: 'shuriken'
          });
        }
      } else if (k === 'E') {
        this.aoe(actor.x, actor.y, 148 * rngScale, 1.45 * dmgScale, '#22d3ee', null, 0, true, st.atk, actor);
        this.moveActorClamped(actor, actor.x + Math.cos(aim) * 215, actor.y + Math.sin(aim) * 215);
        actor.iFrame = mod.awakened ? 1.2 : 1.0;
        buffs.crit = 4.0;
        if (mod.branch === 'A') { buffs.stealthCrit = 5.0; buffs.vesperEResetWin = 3.0; }
        if (mod.awakened) buffs.spd = 2.5;
        if (mod.branch === 'B') {
          for (let c = -1; c <= 1; c += 2) {
            this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isShadowClone: true, isTurret: true, x: actor.x + c * 42, y: actor.y, r: 15, hp: st.maxHp * 0.5, maxHp: st.maxHp * 0.5, atk: st.atk * 0.85 * bp, atkCd: 0.1, life: 5.0, aim });
          }
        }
      } else {
        // VESPER R REDESIGN: Phân Thân Bóng Đêm (2 shadow clones, 8s; Branch A: 3 clones +3s; Branch B: Bleed shadow explosion on expiry/death!)
        const cloneCount = mod.branch === 'A' ? 3 : 2;
        const cloneDur = mod.branch === 'A' ? 11.0 : 8.0;
        // Replace previous R shadow clones of this actor cleanly
        for (let si = this.summons.length - 1; si >= 0; si--) {
          if (this.summons[si].isVesperClone && this.summons[si].ownerId === actorId) {
            Pools.swapPop(this.summons, si);
          }
        }
        const cloneScale = dmgScale * (mod.awakened ? 1.2 : 1.0);
        for (let i = 0; i < cloneCount; i++) {
          const ca = aim + ((i - (cloneCount - 1) / 2) * 1.15) + 0.35;
          const rawX = actor.x + Math.cos(ca) * 58, rawY = actor.y + Math.sin(ca) * 58;
          const cPos = (this.dungeon && typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 16, null, { clearance: 16, skipObjects: true })
            : { x: rawX, y: rawY };
          this.summons.push({
            id: Math.random(), ownerId: actorId, ownerActor: actor,
            isAlly: true, isVesperClone: true, mType: 'vesper_clone',
            x: cPos.x, y: cPos.y, r: 16,
            hp: Math.round(st.maxHp * 0.62 * bp), maxHp: Math.round(st.maxHp * 0.62 * bp),
            atk: Math.round(st.atk * 0.32 * cloneScale),
            dmgScale: cloneScale,
            spd: 278, atkCd: 0.2, life: cloneDur, maxLife: cloneDur,
            aim, facing: actor.facing, dir: actor.dir || 'down',
            explodeBleed: mod.branch === 'B',
            awakened: mod.awakened,
            mirrorCount: 0, hitFlash: 0
          });
          for (let k2 = 0; k2 < 8; k2++) {
            const pa = (Math.PI * 2 / 8) * k2;
            Pools.spawnParticle(cPos.x, cPos.y, Math.cos(pa) * rand(60, 140), Math.sin(pa) * rand(60, 140), 0.35, k2 % 2 === 0 ? '#a855f7' : '#22d3ee', rand(3.5, 6));
          }
        }
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 110, life: 0.26, maxLife: 0.26, color: '#a855f7', full: true });
        if (isLocal) UI.toast(`👥 Triệu hồi ${cloneCount} Phân Thân Bóng Đêm (${cloneDur}s)!`, 'text-cyan-300');
      }
    } else if (heroId === 'lyra') {
      const rs = 1.15 * rngScale;
      if (k === 'Q') {
        addProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * (mod.branch === 'B' ? 370 : 490), vy: Math.sin(aim) * (mod.branch === 'B' ? 370 : 490),
          r: mod.branch === 'B' ? 22 : 15, life: 1.35, mult: (mod.branch === 'B' ? 2.45 : 1.95) * dmgScale, color: '#c084fc', homing: true,
          explodeR: (mod.branch === 'B' ? 245 : 135) * rs, status: mod.branch === 'B' ? 'stun' : (mod.awakened ? 'burn' : null),
          splitOnHit: mod.branch === 'A' ? 3 : 0, splitMult: mod.branch === 'A' ? 0.50 * dmgScale : 0, leaveBurn: mod.awakened, vfx: 'star_orb'
        });
      } else if (k === 'E') {
        const dur = 3.5 + (mod.branch === 'A' ? 1.5 : 0);
        addZone({ type: 'vortex', x: tx, y: ty, r: 175 * rs, life: dur, maxLife: dur, tick: 0, mult: 0.36 * dmgScale, pullPower: mod.branch === 'A' ? 2.1 : 1.0, resonance: mod.branch === 'B', explodeOnEnd: mod.awakened, endMult: 2.0, color: '#a855f7' });
      } else {
        if (mod.branch === 'A') {
          addZone({ type: 'meteor', x: tx, y: ty, r: 195 * rs, t: 0, delay: 0.35, mult: 4.6 * dmgScale * bp, color: '#f97316', status: 'stun', leaveBurn: mod.awakened });
        } else {
          const cnt = mod.branch === 'B' ? 9 : 5;
          for (let i = 0; i < cnt; i++) addZone({ type: 'meteor', x: tx + rand(-165, 165), y: ty + rand(-165, 165), r: (mod.branch === 'B' ? 88 : 108) * rs, t: 0, delay: 0.18 + i * 0.22, mult: (mod.branch === 'B' ? 0.62 : 0.95) * dmgScale, color: '#f97316', status: 'burn', leaveBurn: mod.awakened });
        }
      }
    } else if (heroId === 'sylvan') {
      if (k === 'Q') {
        const sp = mod.branch === 'A' ? 1320 : 1060;
        addProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp, r: 14, life: 0.9,
          mult: 2.15 * dmgScale, pierce: 99, color: '#4ade80', originX: actor.x, originY: actor.y,
          longRangeBonus: true, snipeRangeBonus: mod.branch === 'B', chainWind: mod.branch === 'A' ? 3 : 0, armorPen: mod.awakened ? 1.0 : 0,
          status: mod.awakened ? 'stun' : null, vfx: 'arrow'
        });
      } else if (k === 'E') {
        // SYLVAN E: Hoa Cỏ Trói Buộc — Blooming flowers & vines, r=150px (3s), Roots 1.4s (Boss 35% slow)!
        const castDist = Math.min(420, dist(actor.x, actor.y, tx, ty));
        const fx = actor.x + Math.cos(aim) * Math.max(85, castDist);
        const fy = actor.y + Math.sin(aim) * Math.max(85, castDist);
        const fRad = Math.round(150 * rngScale * (mod.branch === 'B' ? 1.4 : 1.0));
        const fZone = {
          type: 'flower_bind', x: fx, y: fy, r: fRad,
          life: 3.0, maxLife: 3.0, tick: 0.45,
          mult: (mod.branch === 'A' ? 0.38 : 0.28) * dmgScale * bp,
          rootDur: 1.40,
          poisonDot: mod.branch === 'A',
          speedAura: mod.branch === 'B',
          awakened: mod.awakened,
          rootedIds: new Set(),
          color: '#4ade80'
        };
        addZone(fZone);
        // Immediate bloom impact + Root all mobs inside!
        const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(fx, fy, fRad, _gridBufAoe) : this.enemies;
        for (let ei = 0; ei < cands.length; ei++) {
          const e = cands[ei];
          if (!e || e.hp <= 0) continue;
          if (dist(fx, fy, e.x, e.y) <= fRad + e.r) {
            fZone.rootedIds.add(e.id);
            this.applyEnemyCC(e, 'root', 1.40);
            this.hitEnemy(e, 0.75 * dmgScale, mod.branch === 'A' ? 'poison' : null, st.atk, false, 1.0, actor);
          }
        }
        this.slashArcs.push({ x: fx, y: fy, angle: 0, r: fRad, life: 0.32, maxLife: 0.32, color: '#4ade80', full: true });
        for (let p2 = 0; p2 < 18; p2++) {
          const pa = rand(0, Math.PI * 2), pr2 = rand(12, fRad * 0.9);
          const petalCols = ['#f472b6', '#fde047', '#4ade80', '#fb7185', '#c084fc'];
          Pools.spawnParticle(fx + Math.cos(pa) * pr2, fy + Math.sin(pa) * pr2, rand(-35, 35), rand(-55, -15), 0.7, petalCols[p2 % petalCols.length], rand(3.5, 6));
        }
      } else {
        addZone({ type: 'rain', x: tx, y: ty, r: 190 * rngScale, life: 3.2, maxLife: 3.2, tick: 0, mult: 0.52 * dmgScale, chase: mod.branch === 'A', fragile: mod.branch === 'B', awakened: mod.awakened, color: '#4ade80' });
      }
    } else if (heroId === 'morwen') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 5 : 3;
        const qMult = (mod.branch === 'A' ? 0.65 : 0.85) * dmgScale;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.28;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 11, life: 1.5, mult: qMult, homing: true, color: '#84cc16', status: 'poison', healOwnerAndSummons: mod.branch === 'B', poisonCloud: mod.awakened, vfx: 'skull' });
        }
      } else if (k === 'E') {
        // MORWEN E: Huyết Ấn Tử Linh — Heal 12% (16% Br.A) Max HP + +22% (+32% Br.B) DMG & +25% (+40% Br.B) ASPD (7s) for Morwen & ALL Skeletons!
        const healPct = (mod.branch === 'A' ? 0.16 : 0.12) * bp;
        const dmgBonus = (mod.branch === 'B' ? 0.32 : 0.22) * bp;
        const spdBonus = (mod.branch === 'B' ? 0.40 : 0.25) * bp;
        this.healActor(actor, st.maxHp * healPct, { isDirectSkillHeal: true });
        buffs.necroEmpowered = 7.0;
        buffs.necroDmgBonus = dmgBonus;
        buffs.necroSpdBonus = spdBonus;
        buffs.necroDR = mod.branch === 'A' ? 7.0 : 0;
        buffs.necroSplash = mod.branch === 'B';
        buffs.necroAwakened = mod.awakened;
        buffs.necroPulseTick = 1.5;

        let empCount = 0;
        for (const sm of this.summons) {
          if (sm.isAlly && !sm.isTurret && !sm.isVesperClone && sm.ownerId === actorId && sm.hp > 0) {
            sm.hp = Math.min(sm.maxHp, sm.hp + Math.round(sm.maxHp * healPct));
            sm.empowered = 7.0;
            sm.empDmg = 1 + dmgBonus;
            sm.empSpd = 1 + spdBonus;
            sm.necroDR = mod.branch === 'A' ? 7.0 : 0;
            sm.splashPoison = mod.branch === 'B';
            sm.necroAwakened = mod.awakened;
            empCount++;
            Pools.spawnFloat(sm.x, sm.y - 26, `+${Math.round(sm.maxHp * healPct)}💚`, '#86efac', 13, 0.7, false);
          }
        }
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 220, life: 0.32, maxLife: 0.32, color: '#bef264', full: true });
        for (let k2 = 0; k2 < 16; k2++) {
          const pa = (Math.PI * 2 / 16) * k2;
          Pools.spawnParticle(actor.x, actor.y, Math.cos(pa) * rand(80, 210), Math.sin(pa) * rand(80, 210), 0.45, k2 % 2 === 0 ? '#84cc16' : '#fde047', rand(4, 6.5));
        }
        if (isLocal) UI.toast(`💚 Huyết Ấn Tử Linh! Hồi ${Math.round(healPct * 100)}% HP & cường hóa${empCount > 0 ? ` ${empCount} Đệ Xương` : ''} (+${Math.round(dmgBonus * 100)}% ST, 7s)!`, 'text-lime-300');
      } else {
        // MORWEN R REDESIGN (swapped from E & upgraded to Ultimate!): Triệu Hồi Đội Quân Xương (4 strong Skeleton Warriors w/ Necro Aura!)
        const isGolem = mod.branch === 'B';
        const cap = mod.branch === 'A' ? 5 : (isGolem ? 2 : 4);
        const cnt = isGolem ? 2 : (mod.branch === 'A' ? 5 : 4);
        const awakenBoost = mod.awakened ? 1.25 : 1.0;
        // Trim excess skeletons belonging to this actor
        const mySkels = this.summons.filter(s => s.isAlly && !s.isTurret && !s.isVesperClone && s.ownerId === actorId);
        while (mySkels.length + cnt > cap && mySkels.length > 0) {
          const old = mySkels.shift();
          const oi = this.summons.indexOf(old);
          if (oi >= 0) Pools.swapPop(this.summons, oi);
        }
        for (let i = 0; i < cnt; i++) {
          const a = (Math.PI * 2 / cnt) * i;
          const rawX = actor.x + Math.cos(a) * 66, rawY = actor.y + Math.sin(a) * 66;
          const sPos = (this.dungeon && typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, isGolem ? 24 : 16, null, { clearance: 18, skipObjects: true })
            : { x: rawX, y: rawY };
          const isArcher = mod.branch === 'A' && i >= cnt - 2;
          const smHp = Math.round(st.maxHp * (isGolem ? 1.45 : 0.72) * bp * awakenBoost);
          const smObj = {
            id: Math.random(), ownerId: actorId, ownerActor: actor,
            mType: isGolem ? 'golem' : (isArcher ? 'skeleton_archer' : 'skeleton'),
            isAlly: true, isBoneGolem: isGolem, isArcher, hasNecroAura: true,
            x: sPos.x, y: sPos.y, r: isGolem ? 24 : 16,
            hp: smHp, maxHp: smHp,
            atk: Math.round(st.atk * (isGolem ? 0.88 : 0.62) * dmgScale * awakenBoost),
            spd: isGolem ? 192 : 248, atkCd: 0, life: 20, maxLife: 20,
            frenzy: mod.awakened ? 6.0 : 0,
            empowered: buffs.necroEmpowered > 0 ? buffs.necroEmpowered : 0,
            empDmg: buffs.necroEmpowered > 0 ? (1 + (buffs.necroDmgBonus || 0.22)) : 1,
            empSpd: buffs.necroEmpowered > 0 ? (1 + (buffs.necroSpdBonus || 0.25)) : 1,
            necroDR: buffs.necroDR || 0,
            splashPoison: !!(buffs.necroEmpowered > 0 && buffs.necroSplash),
            necroAwakened: !!(buffs.necroEmpowered > 0 && buffs.necroAwakened),
            hitFlash: 0
          };
          this.summons.push(smObj);
        }
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 165, life: 0.32, maxLife: 0.32, color: '#84cc16', full: true });
        if (isLocal) UI.toast(isGolem ? '🦴 TỐI THƯỢNG: Triệu hồi 2 Cự Nhân Xương Cảm Tử!' : `💀 TỐI THƯỢNG: Triệu hồi ${cnt} Chiến Binh Xương Tử Linh!`, 'text-lime-300');
      }
    } else if (heroId === 'ragnar') {
      if (k === 'Q') {
        const swings = mod.branch === 'A' ? 2 : 1;
        const rcR = 190 * rngScale;
        const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(actor.x, actor.y, rcR, _gridBufAoe) : this.enemies;
        for (let s = 0; s < swings; s++) {
          this.slashArcs.push({ x: actor.x, y: actor.y, angle: aim + (s * 0.45 - 0.22), r: rcR, span: 1.4, life: 0.22, maxLife: 0.22, color: '#f97316', vfxKey: 'slash_fire_axe' });
          for (let ei = 0; ei < cands.length; ei++) {
            const e = cands[ei];
            if (e && e.hp > 0 && dist(actor.x, actor.y, e.x, e.y) <= rcR + e.r) this.hitEnemy(e, (swings === 2 ? 1.15 : 1.95) * dmgScale, 'bleed', st.atk, false, 1.0, actor);
          }
        }
        if (mod.branch === 'B' || mod.awakened) {
          addZone({ type: 'meteor', x: actor.x + Math.cos(aim) * 140, y: actor.y + Math.sin(aim) * 140, r: 135, t: 0, delay: 0.16, mult: 1.35 * dmgScale, color: '#ea580c', status: 'stun' });
        }
      } else if (k === 'E') {
        // RAGNAR E: Chiến Hống Tạo Giáp — 22% Max HP Shield (30% Br.A) for 5s + Reflect (Br.B) + Shield-break Stun (Lv.5)!
        const shieldPct = (mod.branch === 'A' ? 0.30 : 0.22) * bp;
        const shAmt = Math.round(st.maxHp * shieldPct);
        const actualSh = Math.round(this.grantActorShield(actor, shAmt, SHIELD_DURATION_SEC)) || shAmt;
        buffs.ragnarShield = SHIELD_DURATION_SEC;
        buffs.ragnarReflect = mod.branch === 'B';
        buffs.ragnarAwakened = mod.awakened;
        if (mod.branch === 'B') buffs.tauntAura = SHIELD_DURATION_SEC;
        if (mod.branch === 'A') { actor.rooted = 0; actor.slowed = 0; actor.hazardSlow = false; }
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 165 * rngScale, life: 0.3, maxLife: 0.3, color: '#f97316', full: true });
        for (let k2 = 0; k2 < 16; k2++) {
          const pa = (Math.PI * 2 / 16) * k2;
          Pools.spawnParticle(actor.x, actor.y, Math.cos(pa) * rand(80, 190), Math.sin(pa) * rand(80, 190), 0.38, k2 % 2 === 0 ? '#f97316' : '#ef4444', rand(4, 6.5));
        }
        if (isLocal) {
          Pools.spawnFloat(actor.x, this.playerFloatY(actor, 42), `🛡️ +${fmt(actualSh)} GIÁP!`, '#fb923c', 17, 0.9, true);
          UI.toast(`🛡️ Chiến Hống Tạo Giáp! Nhận ${fmt(actualSh)} Giáp Ảo (${Math.round(shieldPct * 100)}% HP, ${SHIELD_DURATION_SEC}s)!`, 'text-orange-300');
        }
      } else {
        // RAGNAR R REDESIGN: Rung Chấn Địa Ngục — 3 expanding quake waves (4 w/ Br.A), low DMG (~0.55x ATK) traded for massive Knockback + 1.2s Stun + 50% Slow!
        const radMult = (mod.branch === 'A' ? 1.28 : 1.0) * rngScale;
        const waves = mod.branch === 'A' ? [260, 300, 340, 380] : [260, 300, 340];
        for (let wi = 0; wi < waves.length; wi++) {
          addZone({
            type: 'quake_wave',
            x: actor.x, y: actor.y,
            r: Math.round(waves[wi] * radMult),
            t: 0, delay: wi * 0.32,
            life: wi * 0.32 + 0.38, maxLife: wi * 0.32 + 0.38,
            detonated: false,
            waveIdx: wi,
            mult: (mod.branch === 'A' ? 0.80 : 0.85) * dmgScale,
            knockback: 115,
            armorBreakWave: mod.branch === 'B',
            fragileWave: mod.branch === 'B',
            leaveLavaCracks: mod.awakened,
            color: '#ea580c'
          });
        }
        if (isLocal) { this.shake = Math.max(this.shake, 11); }
      }
    } else if (heroId === 'freya') {
      if (k === 'Q') {
        const half = mod.branch === 'A' ? 2 : 1;
        const qMult = (mod.branch === 'A' ? 0.68 : 0.85) * dmgScale;
        const qOutHits = new Map();
        for (let i = -half; i <= half; i++) {
          const a = aim + i * 0.14;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 12, life: 0.72,
            mult: qMult, pierce: mod.awakened ? 99 : 6,
            sharedOutHits: qOutHits, multiHitDecay: 0.55,
            shatterOnFreeze: mod.branch === 'B',
            chilledBonusPct: mod.awakened ? 0.20 : 0,
            color: '#38bdf8', status: 'slow', vfx: 'frost_lance'
          });
        }
      } else if (k === 'E') {
        const shAmt = st.maxHp * 0.22;
        this.grantActorShield(actor, shAmt, SHIELD_DURATION_SEC);
        if (mod.branch === 'B') {
          buffs.crystalArmor = 5.0;
          const allyTargets = actor === this.p ? [...this.coopPlayers.values()] : [this.p, ...this.coopPlayers.values()].filter(x => x && x !== actor);
          for (const ally of allyTargets) {
            if (ally && !ally.downed && dist(actor.x, actor.y, ally.x, ally.y) < 380) {
              this.grantActorShield(ally, shAmt * 0.5, SHIELD_DURATION_SEC);
            }
          }
          if (NetMgr.isHost()) NetMgr.emitTeamBuff(0, shAmt * 0.5, actor.name || 'Freya');
        }
        this.aoe(actor.x, actor.y, 195 * rngScale, 1.4 * dmgScale, '#7dd3fc', null, 0, true, st.atk, actor);
        const fRad = (mod.branch === 'A' ? 210 : 195) * rngScale;
        const fCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(actor.x, actor.y, fRad, _gridBufAoe) : this.enemies;
        for (let ei = 0; ei < fCands.length; ei++) {
          const e = fCands[ei];
          if (!e || e.hp <= 0 || dist(actor.x, actor.y, e.x, e.y) > fRad + e.r) continue;
          if (mod.branch === 'A') {
            this.applyEnemyCC(e, 'freeze', e.isBoss ? 0.50 : 1.50, { capOverride: e.isBoss ? 0.50 : 1.50 });
          } else {
            this.applyEnemyCC(e, 'freeze');
          }
        }
        if (mod.awakened) addZone({ type: 'meteor', x: actor.x, y: actor.y, r: 195, t: 0, delay: 1.1, mult: 1.4 * dmgScale, color: '#bae6fd', status: 'freeze' });
      } else {
        const rr = (mod.branch === 'B' ? 310 : 215) * rngScale;
        addZone({ type: 'blizzard', x: tx, y: ty, r: rr, life: 4.2, maxLife: 4.2, tick: 0, tickInterval: 0.55, mult: (mod.branch === 'A' ? 0.62 : 0.48) * dmgScale, slowProjs: mod.branch === 'B', explodeOnEnd: mod.awakened, endMult: 1.9, color: '#38bdf8' });
      }
    } else if (heroId === 'nova') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 5 : 3;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.22;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 12, life: 1.35, mult: (mod.branch === 'A' ? 0.70 : 0.95) * dmgScale, homing: true, explodeR: (mod.awakened ? 155 : 105) * rngScale, armorBreak: mod.branch === 'B', color: '#facc15', status: mod.branch === 'B' ? 'stun' : 'burn', vfx: 'rocket' });
        }
      } else if (k === 'E') {
        if (mod.branch === 'B') {
          for (let d = 0; d < 2; d++) {
            this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isTurret: true, isDrone: true, orbitIdx: d, x: actor.x + (d ? 44 : -44), y: actor.y, r: 13, hp: Math.round(st.maxHp * 0.7), maxHp: Math.round(st.maxHp * 0.7), atk: Math.round(st.atk * 0.55 * dmgScale), atkCd: 0.1, life: 22, aim, overdrive: mod.awakened });
          }
          if (isLocal) UI.toast('🤖 Triển khai 2 Drone Hộ Vệ!', 'text-amber-300');
        } else {
          const cap = mod.branch === 'A' ? 3 : 2;
          const turrets = this.summons.filter(s => s.isTurret && !s.isDrone && !s.isShadowClone && s.ownerId === actorId);
          if (turrets.length >= cap) { const oi = this.summons.indexOf(turrets[0]); if (oi >= 0) Pools.swapPop(this.summons, oi); }
          const rawX = actor.x + Math.cos(aim) * 58, rawY = actor.y + Math.sin(aim) * 58;
          const tPos = (this.dungeon && typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 16, null, { clearance: 16, skipObjects: true })
            : { x: rawX, y: rawY };
          this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isTurret: true, x: tPos.x, y: tPos.y, r: 16, hp: Math.round(st.maxHp * 0.6), maxHp: Math.round(st.maxHp * 0.6), atk: Math.round(st.atk * 0.55 * dmgScale), atkCd: 0.1, linkCd: 0, life: 20, aim, electricLink: mod.branch === 'A', overdrive: mod.awakened });
          if (isLocal) UI.toast('🤖 Đã triển khai Tháp Pháo Laser tự động!', 'text-amber-300');
        }
      } else {
        // NOVA R: Cộng Hưởng Pháo Laser — 7 ticks (0.20s interval), 36%/44% ATK × dmgScale × bp, multi-beam overlap = 45%!
        let myTurrets = this.summons.filter(s => s.isAlly && s.isTurret && !s.isShadowClone && !s.isVesperClone && s.ownerId === actorId && s.hp > 0);
        if (myTurrets.length === 0 && mod.awakened) {
          const rawX = actor.x + Math.cos(aim) * 62, rawY = actor.y + Math.sin(aim) * 62;
          const hPos = (this.dungeon && typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 16, null, { clearance: 16, skipObjects: true })
            : { x: rawX, y: rawY };
          const holo = {
            id: Math.random(), ownerId: actorId, ownerActor: actor,
            isAlly: true, isTurret: true, isHolo: true,
            x: hPos.x, y: hPos.y, r: 16,
            hp: Math.round(st.maxHp * 0.6), maxHp: Math.round(st.maxHp * 0.6),
            atk: Math.round(st.atk * 0.55 * dmgScale), atkCd: 0.2, linkCd: 0, life: 6.5, aim, overdrive: true
          };
          this.summons.push(holo);
          myTurrets = [holo];
        }
        const convX = actor.x + Math.cos(aim) * 560, convY = actor.y + Math.sin(aim) * 560;
        const beamW = mod.branch === 'A' ? 63 : 42;
        const beamLen = Math.round(900 * rngScale);
        const beamMult = (mod.awakened ? 0.44 : 0.36) * dmgScale * bp;
        const sharedTickHits = new Map();
        for (const sm of myTurrets) {
          if (mod.branch === 'B') sm.life = sm.isDrone ? 22 : 20;
          const tAim = Math.atan2(convY - sm.y, convX - sm.x);
          sm.aim = tAim;
          addZone({
            type: 'mega_laser',
            x: sm.x, y: sm.y, r: beamLen,
            turretRef: sm,
            angle: tAim,
            len: beamLen,
            w: beamW,
            t: 0, chargeDur: 0.35, totalDur: 1.75, life: 1.75, maxLife: 1.75,
            tick: 0, tickInterval: 0.20, tickSeq: 0, ticksLeft: 7,
            sharedTickHits, overlapDecay: 0.45,
            mult: beamMult,
            leaveElectricBurn: mod.branch === 'A',
            autoTrack: mod.branch === 'B',
            color: '#22d3ee'
          });
        }
        if (isLocal) UI.toast(`⚡ CỘNG HƯỞNG ${myTurrets.length} THÁP PHÁO — MEGA LASER KHAI HỎA!`, 'text-cyan-300');
      }
    } else if (heroId === 'vlad') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 6 : 4;
        const qMult = (mod.branch === 'A' ? 0.62 : 0.75) * dmgScale;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.2;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 570, vy: Math.sin(a) * 570, r: 11, life: 1.25,
            mult: qMult, pierce: mod.awakened ? 4 : 2, color: '#f43f5e', homing: true,
            status: 'bleed', drainHealPct: 0.008, explodeR: mod.branch === 'B' ? 88 : 0,
            markFragile: mod.branch === 'B', vfx: 'bat'
          });
        }
      } else if (k === 'E') {
        // VLAD E: Khát Máu Quý Tộc — +4.0%..6.0% Lifesteal (+2.0% Br.B) & +20% Move Speed (6s/8s)!
        const lsBonus = (4.0 + Math.min(2.0, Math.floor((mod.lv || 1) / 5) * 0.5)) + (mod.branch === 'B' ? 2.0 : 0);
        const dur = mod.branch === 'B' ? 8.0 : 6.0;
        buffs.bloodThirst = dur;
        buffs.bloodThirstLs = lsBonus;
        buffs.bloodThirstSpdBonus = mod.branch === 'A' ? 0.35 : 0.20;
        buffs.bloodThirstHaste = mod.branch === 'A' ? dur : 0;
        buffs.bloodThirstAwakened = mod.awakened;
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 96, life: 0.28, maxLife: 0.28, color: '#f43f5e', full: true });
        for (let k2 = 0; k2 < 16; k2++) {
          const pa = rand(0, Math.PI * 2);
          Pools.spawnParticle(actor.x + Math.cos(pa) * 26, actor.y + Math.sin(pa) * 26, Math.cos(pa) * 65, rand(-70, -20), 0.55, k2 % 2 === 0 ? '#be123c' : '#fb7185', rand(3.5, 6));
        }
        if (isLocal) {
          Pools.spawnFloat(actor.x, this.playerFloatY(actor, 42), `🩸 +${lsBonus.toFixed(1)}% HÚT MÁU!`, '#fb7185', 16, 0.9, true);
          UI.toast(`🩸 Khát Máu Quý Tộc! +${lsBonus.toFixed(1)}% Hút Máu & +${Math.round(buffs.bloodThirstSpdBonus * 100)}% Tốc Chạy (${dur}s)!`, 'text-rose-300');
        }
      } else {
        // VLAD R: Huyết Vực Triệu Dơi — 10x46% (Br.A 13x42%, Br.B 12x42%), heals 0.8% DMG dealt!
        const castDist = Math.min(180, dist(actor.x, actor.y, tx, ty));
        const bx = castDist > 35 ? (actor.x + Math.cos(aim) * castDist) : actor.x;
        const by = castDist > 35 ? (actor.y + Math.sin(aim) * castDist) : actor.y;
        const bRad = Math.round(240 * rngScale * (mod.branch === 'B' ? 1.25 : 1.0));
        const bDur = mod.branch === 'B' ? 6.0 : 4.5;
        addZone({
          type: 'blood_bats_domain',
          x: bx, y: by, r: bRad,
          life: bDur, maxLife: bDur,
          tick: 0,
          tickInterval: mod.branch === 'A' ? 0.35 : (mod.branch === 'B' ? 0.51 : 0.46),
          mult: (mod.branch === 'A' || mod.branch === 'B' ? 0.42 : 0.46) * dmgScale * bp,
          healDmgPct: 0.008,
          armorBreakDomain: mod.branch === 'A',
          slowDomain: mod.branch === 'B',
          awakened: mod.awakened,
          color: '#be123c'
        });
        this.slashArcs.push({ x: bx, y: by, angle: 0, r: bRad, life: 0.34, maxLife: 0.34, color: '#f43f5e', full: true });
      }
    } else if (heroId === 'ryujin') {
      if (k === 'Q') {
        // RYUJIN Q: Hỏa Long Tức — 5 ticks in 0.8s: 5x48% ATK (240%), Br.B 5x60% ATK, Lv.20 end blast 125%!
        actor.qiStacks = Math.min(5, (actor.qiStacks || 0) + 1);
        actor.qiTimer = 6;
        addZone({
          type: 'dragon_breath',
          x: actor.x, y: actor.y,
          r: Math.round((mod.branch === 'A' ? 300 : 230) * rngScale),
          angle: aim,
          halfAngle: mod.branch === 'A' ? 0.83 : 0.57,
          life: 0.80, maxLife: 0.80,
          tick: 0,
          mult: (mod.branch === 'B' ? 0.60 : 0.48) * dmgScale * bp,
          armorBreakCone: mod.branch === 'B',
          tipExplode: mod.awakened,
          tipMult: 1.25,
          color: mod.branch === 'B' ? '#38bdf8' : '#fb923c'
        });
      } else if (k === 'E') {
        // RYUJIN E: Long Hồn Bộc Phát — +20% ATK (+30% Br.A) + 25% fiery sparks!
        buffs.dragonSoul = 7.0;
        buffs.dragonSoulMult = mod.branch === 'A' ? 1.30 : 1.20;
        buffs.dragonSoulHaste = mod.branch === 'B' ? 7.0 : 0;
        buffs.dragonSoulAwakened = mod.awakened;
        if (mod.branch === 'A') {
          actor.qiStacks = Math.min(5, (actor.qiStacks || 0) + 2);
          actor.qiTimer = 7.5;
        }
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 120, life: 0.28, maxLife: 0.28, color: '#fb923c', full: true });
        for (let k2 = 0; k2 < 18; k2++) {
          const pa = (Math.PI * 2 / 18) * k2;
          Pools.spawnParticle(actor.x, actor.y, Math.cos(pa) * rand(80, 195), Math.sin(pa) * rand(80, 195), 0.42, k2 % 2 === 0 ? '#fb923c' : '#fde047', rand(4, 6.5));
        }
        if (isLocal) {
          Pools.spawnFloat(actor.x, this.playerFloatY(actor, 42), `🐉 +${Math.round((buffs.dragonSoulMult - 1) * 100)}% SÁT THƯƠNG!`, '#fb923c', 17, 0.9, true);
          UI.toast(`🐉 Long Hồn Bộc Phát! +${Math.round((buffs.dragonSoulMult - 1) * 100)}% Sát Thương trực tiếp & tia lửa đòn đánh (7s)!`, 'text-orange-300');
        }
      } else {
        // RYUJIN R: Long Mẫu Giáng Thế — 270% ATK (sweet 1.35x / 1.50x Br.B), heals 14% / 20% Max HP!
        if (mod.awakened) { actor.qiStacks = 5; actor.qiTimer = 8; }
        const laneW = mod.branch === 'A' ? 300 : 220;
        const laneLen = 900;
        const sx = actor.x - Math.cos(aim) * 220;
        const sy = actor.y - Math.sin(aim) * 220;
        addZone({
          type: 'dragon_mother_lane',
          x: sx, y: sy, r: 460,
          angle: aim, len: laneLen, w: laneW,
          t: 0, chargeDur: 0.45, totalDur: 1.10, life: 1.10, maxLife: 1.10,
          mult: 2.70 * dmgScale,
          sweetBonus: mod.branch === 'B' ? 1.50 : 1.35,
          healPct: mod.branch === 'B' ? 0.20 : 0.14,
          healAllies: mod.branch === 'B',
          leaveFireSea: mod.branch === 'A',
          awakened: mod.awakened,
          hitIds: new Set(),
          healedActorIds: new Set(),
          color: '#f97316'
        });
        if (isLocal) {
          SFX.play('boss');
          UI.toast('🔥 LONG MẪU GIÁNG THẾ! Đại Hỏa Long quét ngang chiến trường!', 'text-amber-300');
        }
      }
    } else if (heroId === 'vance') {
      if (k === 'Q') {
        const bursts = mod.branch === 'A' ? 7 : 5;
        const qMult = (mod.branch === 'A' ? 0.65 : 0.75) * dmgScale;
        const qOutHits = new Map();
        for (let i = 0; i < bursts; i++) {
          const a = aim + (i - (bursts - 1) / 2) * 0.095;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 940, vy: Math.sin(a) * 940, r: 7.5, life: 0.58,
            mult: qMult, pierce: mod.branch === 'B' ? 99 : 2,
            sharedOutHits: qOutHits, multiHitDecay: 0.50,
            armorBreak: mod.branch === 'B', primeShotOnHit: mod.awakened, color: '#fbbf24', vfx: 'bullet'
          });
        }
      } else if (k === 'E') {
        const bx = actor.x, by = actor.y;
        this.moveActorClamped(actor, actor.x - Math.cos(aim) * 175, actor.y - Math.sin(aim) * 175);
        actor.iFrame = 0.5;
        if (mod.branch === 'B') actor.primed4thShot = true;
        const bombs = mod.branch === 'A' ? 3 : 2;
        const bMult = (mod.branch === 'A' ? 0.95 : 1.10) * dmgScale;
        for (let b = 0; b < bombs; b++) {
          addZone({ type: 'meteor', x: lerp(bx, actor.x, b / bombs) + rand(-30, 30), y: lerp(by, actor.y, b / bombs) + rand(-30, 30), r: 120 * rngScale, t: 0, delay: 0.34 + b * 0.14, mult: bMult, color: b % 2 === 0 ? '#f59e0b' : '#ef4444', status: (mod.awakened || b % 2 === 0) ? 'stun' : 'burn' });
        }
      } else {
        buffs.bulletTime = 2.2; buffs.bulletTick = 0;
        actor.bulletBranch = mod.branch; actor.bulletAwakened = mod.awakened; actor.bulletOwner = actor;
        actor.bulletShotsLeft = mod.awakened ? 12 : 10;
        actor.bulletDmgScale = dmgScale;
        actor.bulletStreakMap = mod.branch === 'A' ? new Map() : null;
      }
    } else if (heroId === 'nyx') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.3;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 550, vy: Math.sin(a) * 550, r: 12, life: 1.35,
            mult: 0.95 * dmgScale, pierce: 1, homing: true,
            orbitTime: mod.branch === 'A' ? 0.45 : 0, extraPen: mod.branch === 'B' ? 0.25 : 0, armorBreak: mod.branch === 'B',
            voidRift: mod.awakened, voidRiftMult: 0.75,
            color: '#c084fc', vfx: 'void_crystal'
          });
        }
      } else if (k === 'E') {
        const ox = actor.x, oy = actor.y;
        this.aoe(actor.x, actor.y, 155 * rngScale, 1.35 * dmgScale, '#a855f7', null, 0, true, st.atk, actor);
        Pools.spawnHitVfx('fx_explosion_void', ox, oy, 155 * rngScale * 1.7, 0.28, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: '#a855f7' });
        this.moveActorClamped(actor, actor.x + Math.cos(aim) * 240, actor.y + Math.sin(aim) * 240);
        actor.iFrame = 0.55;
        this.aoe(actor.x, actor.y, 155 * rngScale, 1.35 * dmgScale, '#e879f9', null, 0, true, st.atk, actor);
        Pools.spawnHitVfx('fx_explosion_void', actor.x, actor.y, 155 * rngScale * 1.7, 0.28, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: '#e879f9' });
        if (mod.branch === 'A') {
          this.beams.push({ x1: ox, y1: oy - 6, x2: actor.x, y2: actor.y - 6, life: 0.25, maxLife: 0.25, color: '#e879f9', jagged: true });
          this.hitLine(ox, oy, actor.x, actor.y, 38, 1.40 * dmgScale, 'stun', actor);
        }
        if (mod.branch === 'B') addZone({ type: 'void_slow', x: actor.x, y: actor.y, r: 175 * rngScale, life: 4.0, maxLife: 4.0, tick: 0, mult: 0.45 * dmgScale, color: '#9333ea', status: 'slow' });
        if (mod.awakened) { actor.cd.Q *= 0.5; actor.skillCds[0] = actor.cd.Q; }
      } else {
        const bhEnd = (mod.branch === 'A' ? 1.5 : (mod.branch === 'B' ? 3.4 : 2.2)) * dmgScale;
        if (mod.branch === 'A') {
          const px = -Math.sin(aim) * 110, py = Math.cos(aim) * 110;
          addZone({ type: 'blackhole', x: tx + px, y: ty + py, r: 185 * rngScale, life: 3.2, maxLife: 3.2, tick: 0, tickInterval: 0.54, mult: 0.26 * dmgScale, endMult: bhEnd, smite: mod.awakened, color: '#9333ea' });
          addZone({ type: 'blackhole', x: tx - px, y: ty - py, r: 185 * rngScale, life: 3.2, maxLife: 3.2, tick: 0, tickInterval: 0.54, mult: 0.26 * dmgScale, endMult: bhEnd, smite: mod.awakened, color: '#c084fc' });
        } else {
          addZone({ type: 'blackhole', x: tx, y: ty, r: 220 * rngScale, life: 3.2, maxLife: 3.2, tick: 0, tickInterval: 0.54, mult: 0.35 * dmgScale, endMult: bhEnd, novaEnd: mod.branch === 'B', smite: mod.awakened, color: '#9333ea' });
        }
      }
    }
    actor._activeHitKind = null;
    // (Shield Power +30% & 7s expiration timer are now unified inside grantActorShield!)
    // Ch.II #3 Linh Hồn Triệu Hồi (2pc/4pc): scale newly spawned Summons/Turrets/Clones HP, DMG & Duration!
    if (this.summons.length > prevSummonLenCast && (afCast.summonHpPct > 0 || afCast.summonDmgPct > 0 || afCast.summonDurBonus > 0)) {
      const hpM = 1 + (afCast.summonHpPct || 0) / 100;
      const dmgM = 1 + (afCast.summonDmgPct || 0) / 100;
      const durB = afCast.summonDurBonus || 0;
      for (let si = prevSummonLenCast; si < this.summons.length; si++) {
        const sm = this.summons[si];
        if (!sm || sm._artScaled) continue;
        sm._artScaled = true;
        if (sm.maxHp) { sm.maxHp = Math.round(sm.maxHp * hpM); sm.hp = sm.maxHp; }
        if (sm.atk) sm.atk = Math.round(sm.atk * dmgM);
        sm.dmgScale = (sm.dmgScale || 1) * dmgM;
        if (sm.life) sm.life += durB;
      }
    }
    return true;
  },

  playSkillVisual(actor, k, aim, tx, ty, mod = null) {
    const heroId = this.getActorHeroId(actor);
    const def = getHeroDef(heroId);
    const skCol = def.accent || '#fbbf24';
    const castR = (k === 'R' ? 175 : k === 'E' ? 145 : 120) * (mod ? mod.rangeMult || 1 : 1);
    const fxX = k === 'E' ? actor.x : tx || (actor.x + Math.cos(aim) * (k === 'R' ? 110 : 75));
    const fxY = k === 'E' ? actor.y : ty || (actor.y + Math.sin(aim) * (k === 'R' ? 110 : 75));
    const isX = heroId === 'vesper' && k !== 'E';
    const svKey = isX ? 'slash_shadow_x' : (heroId === 'ragnar' || heroId === 'ryujin') ? 'slash_fire_axe' : 'slash_holy';
    this.slashArcs.push({ x: fxX, y: fxY, angle: aim, r: castR, span: 1.4, life: 0.26, maxLife: 0.26, color: skCol, full: k !== 'Q', xSlash: isX, vfxKey: k === 'Q' ? svKey : null });

    // Per-hero signature flourish particles & secondary beam/ring accents (Solo + Co-op synced)
    const pCount = k === 'R' ? 22 : 12;
    const altCol = heroId === 'kael' ? '#60a5fa' : heroId === 'vesper' ? '#22d3ee' : heroId === 'lyra' ? '#f97316'
      : heroId === 'sylvan' ? '#86efac' : heroId === 'morwen' ? '#bef264' : heroId === 'ragnar' ? '#ef4444'
      : heroId === 'freya' ? '#e0f2fe' : heroId === 'nova' ? '#22d3ee' : heroId === 'vlad' ? '#fb7185'
      : heroId === 'ryujin' ? '#fde047' : heroId === 'vance' ? '#fef08a' : '#e879f9';

    if (k === 'R' && heroId === 'kael') {
      this.beams.push({ x1: fxX, y1: fxY - 380, x2: fxX, y2: fxY, life: 0.3, maxLife: 0.3, color: skCol, jagged: false });
    }
    if (heroId === 'ragnar' || heroId === 'vlad' || heroId === 'ryujin') {
      this.slashArcs.push({ x: fxX, y: fxY, angle: aim, r: castR * 0.65, life: 0.24, maxLife: 0.24, color: altCol, full: true });
    }
    for (let i = 0; i < pCount; i++) {
      const pa = (Math.PI * 2 / pCount) * i + rand(-0.2, 0.2), ps = rand(75, castR * 2.0);
      Pools.spawnParticle(fxX, fxY, Math.cos(pa) * ps, Math.sin(pa) * ps, k === 'R' ? 0.42 : 0.32, i % 2 === 0 ? skCol : altCol, rand(3.5, 6.8));
    }
  },

  moveHeroClamped(nx, ny) {
    return this.moveActorClamped(this.p, nx, ny);
  },

  moveActorClamped(actor, nx, ny) {
    if (!actor) return;
    const m = this.currentMap, r = actor.r || 18, pad = m.border + r;
    if (m && m.isHub && typeof resolveCircleAABB === 'function' && typeof getHubSubZoneColliders === 'function') {
      const hc = getHubSubZoneColliders(this.hubSubZone || 'city');
      const res = resolveCircleAABB(nx, ny, r, hc.rects, hc.bounds);
      actor.x = res.x; actor.y = res.y;
      actor.lastSafeX = res.x; actor.lastSafeY = res.y;
      return;
    }
    const checkR = Math.max(10, r - 3);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      if (isFinite(actor.x) && isFinite(actor.y) && !DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, actor.x, actor.y, checkR)) {
        actor.lastSafeX = actor.x;
        actor.lastSafeY = actor.y;
      }
    }
    let x = clamp(isFinite(nx) ? nx : (actor.lastSafeX || actor.x || m.spawn.x), pad, m.w - pad);
    let y = clamp(isFinite(ny) ? ny : (actor.lastSafeY || actor.y || m.spawn.y), pad, m.h - pad);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      const res = DungeonGen.resolveCircleCollision(this.dungeon, this.dungeonState, x, y, r);
      x = res.x; y = res.y;
      if (DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, x, y, checkR)) {
        if (isFinite(actor.lastSafeX) && isFinite(actor.lastSafeY) && !DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, actor.lastSafeX, actor.lastSafeY, checkR)) {
          x = actor.lastSafeX; y = actor.lastSafeY;
        } else {
          const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, x, y, r, null, { clearance: 20, skipObjects: true });
          x = safe.x; y = safe.y;
        }
      }
      if (!DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, x, y, checkR)) {
        actor.lastSafeX = x; actor.lastSafeY = y;
      }
    }
    if (this.monolith && this.monolith.active) {
      const md = dist(x, y, this.monolith.x, this.monolith.y);
      if (md > this.monolith.radius - 18) {
        const a = Math.atan2(y - this.monolith.y, x - this.monolith.x);
        x = this.monolith.x + Math.cos(a) * (this.monolith.radius - 18);
        y = this.monolith.y + Math.sin(a) * (this.monolith.radius - 18);
      }
    }
    actor.x = x; actor.y = y;
  },

  clampMobToOwnerRoom(e) {
    if (!e || e.ownerRoomId === undefined || e.ownerRoomId === null || !this.dungeon || !this.dungeon.rooms) return;
    const rm = this.dungeon.rooms[e.ownerRoomId];
    if (!rm) return;
    const pad = Math.max(24, (e.r || 16) + 12);
    const minX = rm.x + pad, maxX = rm.x + rm.w - pad;
    const minY = rm.y + pad, maxY = rm.y + rm.h - pad;
    if (minX <= maxX) e.x = clamp(isFinite(e.x) ? e.x : rm.cx, minX, maxX);
    else e.x = rm.cx;
    if (minY <= maxY) e.y = clamp(isFinite(e.y) ? e.y : rm.cy, minY, maxY);
    else e.y = rm.cy;
    if (typeof DungeonGen !== 'undefined') {
      const res = DungeonGen.resolveCircleCollision(this.dungeon, this.dungeonState, e.x, e.y, e.r || 16);
      e.x = minX <= maxX ? clamp(res.x, minX, maxX) : rm.cx;
      e.y = minY <= maxY ? clamp(res.y, minY, maxY) : rm.cy;
      if (DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, e.x, e.y, Math.max(10, (e.r || 16) - 3))) {
        const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rm.cx, rm.cy, e.r || 16, rm, { clearance: 20, skipObjects: true });
        e.x = safe.x; e.y = safe.y;
      }
      e.lastSafeX = e.x;
      e.lastSafeY = e.y;
    }
  },

  safeLootDrop(x, y, item, life = 95, radius = 12) {
    if (!item || !this.currentMap) return null;
    const m = this.currentMap, pad = (m.border || 55) + radius + 4;
    let sx = clamp(isFinite(x) ? x : m.spawn.x, pad, m.w - pad);
    let sy = clamp(isFinite(y) ? y : m.spawn.y, pad, m.h - pad);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, sx, sy, radius, null, { clearance: 18, skipObjects: true });
      sx = clamp(safe.x, pad, m.w - pad);
      sy = clamp(safe.y, pad, m.h - pad);
    }
    const drop = { x: sx, y: sy, item, life };
    this.loots.push(drop);
    return drop;
  },

  safeMaterialDrop(x, y, matId, life = 120, radius = 14) {
    const matDef = typeof getAnyMaterialDef === 'function'
      ? getAnyMaterialDef(matId)
      : (typeof getBossMaterialDef === 'function' ? getBossMaterialDef(matId) : null);
    if (!matDef || !this.currentMap) return null;
    const m = this.currentMap, pad = (m.border || 55) + radius + 4;
    let sx = clamp(isFinite(x) ? x : m.spawn.x, pad, m.w - pad);
    let sy = clamp(isFinite(y) ? y : m.spawn.y, pad, m.h - pad);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, sx, sy, radius, null, { clearance: 18, skipObjects: true });
      sx = clamp(safe.x, pad, m.w - pad);
      sy = clamp(safe.y, pad, m.h - pad);
    }
    const drop = { x: sx, y: sy, kind: 'material', matId, matDef, isMiniBossMat: !!(typeof MINIBOSS_MATERIALS !== 'undefined' && MINIBOSS_MATERIALS[matId]), life };
    this.loots.push(drop);
    return drop;
  },

  safeRuneDrop(x, y, runeId, life = 150, radius = 15) {
    const runeDef = typeof getWeaponRuneDef === 'function' ? getWeaponRuneDef(runeId) : null;
    if (!runeDef || !this.currentMap) return null;
    const m = this.currentMap, pad = (m.border || 55) + radius + 4;
    let sx = clamp(isFinite(x) ? x : m.spawn.x, pad, m.w - pad);
    let sy = clamp(isFinite(y) ? y : m.spawn.y, pad, m.h - pad);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, sx, sy, radius, null, { clearance: 18, skipObjects: true });
      sx = clamp(safe.x, pad, m.w - pad);
      sy = clamp(safe.y, pad, m.h - pad);
    }
    const drop = { x: sx, y: sy, kind: 'rune', runeId, runeDef, life };
    this.loots.push(drop);
    return drop;
  },

  /** Standard reusable hook for Mini-Boss encounters to drop Tier 1..5 Breakthrough Materials at (x, y) */
  dropMiniBossMaterial(tier, x, y, life = 120) {
    const t = clamp(Math.floor(Number(tier) || 1), 1, 5);
    const matId = (typeof getMiniBossMaterialId === 'function') ? getMiniBossMaterialId(t) : `miniboss_mat_${t}`;
    const matDef = (typeof getMiniBossMaterialDef === 'function') ? getMiniBossMaterialDef(matId) : null;
    const drop = this.safeMaterialDrop(x, y, matId, life, 15);
    if (drop) {
      SFX.play('loot', Math.min(5, t + 1));
      if (matDef && typeof UI !== 'undefined' && UI.toast) {
        UI.toast(`${matDef.icon} Rơi nguyên liệu đột phá kỹ năng: [${matDef.name}]!`, 'text-fuchsia-300');
      }
    }
    return drop;
  },

  getBossProjVfxKey(e) {
    const bk = (e && (e.bossSprite || e.mType)) || '';
    if (bk === 'slime_king' || bk === 'mimic_king' || bk === 'slime' || bk === 'mimic') return 'boss_proj_slime';
    if (bk === 'treant') return 'boss_proj_treant';
    if (bk === 'bone_dragon' || bk === 'skeleton') return 'boss_proj_bone';
    if (bk === 'vampire_lord' || bk === 'bloodwolf') return 'boss_proj_vampire';
    if (bk === 'magma') return 'boss_proj_magma';
    if (bk === 'frost_dragon' || bk === 'frostgolem') return 'boss_proj_frost';
    if (bk === 'void_lord' || bk === 'voidknight') return 'boss_proj_void';
    if (bk === 'sand_sorcerer') return 'boss_proj_sand_spear';
    return 'boss_proj_magma';
  },

  aoe(x, y, r, mult, color, status = null, knockback = 0, isSkill = true, flatAtk = null, actor = this.p) {
    this.slashArcs.push({ x, y, angle: 0, r, life: 0.28, maxLife: 0.28, color, full: true });
    if (NetMgr.isHost()) NetMgr.emitVfxAoe(x, y, r, color);
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(70, r * 2);
      Pools.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.36, color, rand(4, 7));
    }
    const st = this.getActorStats(actor);
    const skillBonus = (!flatAtk && isSkill && st.sets && st.sets.void6) ? 1.45 : 1.0;
    const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
      ? SpatialGrid.query(x, y, r, _gridBufAoe)
      : this.enemies;
    for (let i = 0; i < cands.length; i++) {
      const e = cands[i];
      if (!e || e.hp <= 0) continue;
      const rr = r + e.r;
      if (distSq(x, y, e.x, e.y) <= rr * rr) {
        if (isSkill && st.sets && st.sets.void6) e.armorBreak = 4.0;
        this.hitEnemy(e, mult * skillBonus, status, flatAtk, false, 1.0, actor);
        if (knockback > 0 && !e.isBoss && e.hp > 0) {
          const ka = Math.atan2(e.y - y, e.x - x);
          const moved = this.moveEntityInWorld ? this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * knockback, e.y + Math.sin(ka) * knockback, e.r) : { x: e.x + Math.cos(ka) * knockback, y: e.y + Math.sin(ka) * knockback };
          e.x = moved.x; e.y = moved.y;
          this.clampMobToOwnerRoom(e);
        }
      }
    }
    this.hitDungeonTargets(x, y, r, (flatAtk ?? st.atk) * mult, isSkill, false);
  },

  hitEnemy(e, mult, status = null, flatAtk = null, forceCrit = false, extraMult = 1.0, actor = this.p, extraPen = 0, fromRedPassive = false) {
    if (!e || e.hp <= 0) return 0;
    if (e.airborne) {
      if (Math.random() < 0.35) Pools.spawnFloat(e.x, e.y - 42, '⬆️ TRÊN KHÔNG!', '#fde047', 12, 0.45, false);
      return 0;
    }
    if (e.frostShield) {
      Pools.spawnFloat(e.x, e.y - 36, '❄️ Bất Tử (Phá Pha Lê!)', '#7dd3fc', 13, 0.65, false);
      return 0;
    }
    if (e.burrowed) {
      if (Math.random() < 0.35) Pools.spawnFloat(e.x, e.y - 34, '🕳️ ĐANG ĐỘN THỔ!', '#c084fc', 12, 0.45, false);
      return 0;
    }
    const a = actor || this.p;
    const heroId = this.getActorHeroId(a);
    const st = this.getActorStats(a);
    const af = st.artFlags || {};
    const hitKind = a._activeHitKind || null;
    const isBasicHit = hitKind === 'basic';
    const isSkillHit = hitKind === 'Q' || hitKind === 'E' || hitKind === 'R';
    const wep = this.getActorWeapon(a);
    const rp = (wep && wep.redPassive) || st.redPassive || null;
    const rPwr = rp ? (rp.power || 1.0) : 1.0;
    const maxHp = st.maxHp || a.maxHp || 200;
    const hpRatio = clamp((a.hp ?? maxHp) / maxHp, 0, 1);
    const buffs = a.buffs || {};

    const ragnarMissing = heroId === 'ragnar' ? clamp(1 - hpRatio, 0, 1) : 0;
    const artBerserkMissing = af.lowHpBerserk ? clamp(1 - hpRatio, 0, 1) : 0; // Ch.VI #4 Cuồng Nộ Bắc Địa
    const ryujinBoost = heroId === 'ryujin' ? ((a.qiStacks || 0) * 0.05) : 0;
    const feverBoost = (a.combo || 0) >= 25 ? 0.15 : 0;
    const freyaFrozenBonus = (heroId === 'freya' && e.freeze > 0) ? 1.20 : 1.0;
    const kaelAwakenedAtk = (heroId === 'kael' && (a.shield || 0) > 0 && this.getActorSkillMods(a, 'E').awakened) ? 1.25 : 1.0;
    const artShieldedAtk = (af.shieldedAtkPct > 0 && (a.shield || 0) > 0) ? (1 + af.shieldedAtkPct / 100) : 1.0; // Ch.III #4 Bọ Hung Hoàng Kim
    const necroBoost = buffs.necroEmpowered > 0 ? (1 + (buffs.necroDmgBonus || 0.22)) : 1.0;
    const dragonSoulBoost = buffs.dragonSoul > 0 ? (buffs.dragonSoulMult || 1.20) : 1.0;

    let atk = (flatAtk ?? st.atk) * (1 + ragnarMissing * 0.35 + artBerserkMissing * 0.50 + ryujinBoost + feverBoost) * (buffs.atk > 0 ? 1.35 : 1) * kaelAwakenedAtk * artShieldedAtk * necroBoost * dragonSoulBoost;

    // 28 Artifact Set conditional Crit & DMG bonuses
    const isEnemyCC = (e.slow > 0 || e.freeze > 0 || e.stun > 0 || e.root > 0 || e.heavySlow > 0 || e.frostRedSlow > 0);
    const isEnemyChilled = (e.slow > 0 || e.freeze > 0 || e.frostRedSlow > 0 || e.heavySlow > 0);
    const critChance = (st.crit ?? st.critRate ?? 14)
      + (buffs.crit > 0 ? 25 : 0)
      + (heroId === 'vesper' && this.getActorSkillMods(a, 'BASIC').branch === 'A' ? 15 : 0)
      + (af.frostCritBonus > 0 && isEnemyChilled ? af.frostCritBonus : 0); // Ch.VI #1 Băng Tâm Tuyệt Đối
    const isCrit = forceCrit || (Math.random() * 100 < critChance);
    let critMult = (st.critDmg || 170) / 100;
    if (heroId === 'freya' && (e.slow > 0 || e.freeze > 0) && this.getActorSkillMods(a, 'BASIC').branch === 'B') critMult += 0.25;

    let artDmgMult = 1.0;
    if (af.allDmgPct > 0) artDmgMult *= (1 + af.allDmgPct / 100);                                // Ch.VII #1 Chúa Tể Hư Không
    if (isBasicHit && af.basicDmgPct > 0) artDmgMult *= (1 + af.basicDmgPct / 100);              // Ch.I #1 Kỵ Sĩ Thảo Nguyên
    if (!e.isBoss && af.normalMobDmgPct > 0) artDmgMult *= (1 + af.normalMobDmgPct / 100);       // Ch.I #4 Thợ Săn Tân Binh
    if (isEnemyCC && af.ccBonusDmgPct > 0) artDmgMult *= (1 + af.ccBonusDmgPct / 100);           // Ch.II #4 Dây Leo Trói Buộc
    if (hpRatio >= 0.80 && af.highHpDmgPct > 0) artDmgMult *= (1 + af.highHpDmgPct / 100);       // Ch.IV #1 Huyết Tộc Bất Diệt
    if (e.bleed > 0 && af.bleedBonusDmgPct > 0) artDmgMult *= (1 + af.bleedBonusDmgPct / 100);   // Ch.IV #2 Dơi Đêm Huyết Ảnh
    if (e.burn > 0 && af.burnBonusDmgPct > 0) artDmgMult *= (1 + af.burnBonusDmgPct / 100);      // Ch.V #1 Hỏa Thần Phẫn Nộ

    // 5-Potion Alchemy Damage Multipliers: Thuốc Cuồng Chiến (+20% Công VL) & Thuốc Ma Lực (+20% Công Phép / Q-E-R)
    const isMagicWep = st.weaponType === 'staff' || st.weaponType === 'book';
    let potionDmgMult = 1.0;
    if (isSkillHit) {
      potionDmgMult = st.potionMatkMult || 1.0;
    } else if (isBasicHit || !isMagicWep) {
      potionDmgMult = st.potionPatkMult || 1.0;
      if (isMagicWep && (st.potionMatkMult || 1.0) > potionDmgMult) potionDmgMult = st.potionMatkMult;
    } else {
      potionDmgMult = st.potionMatkMult || 1.0;
    }

    let dmg = atk * mult * extraMult * artDmgMult * potionDmgMult * freyaFrozenBonus * (e.fragileMult || 1.0) * rand(0.92, 1.08);
    if (isCrit) { dmg *= critMult; if (a === this.p) { this.hitstop = 0.022; this.shake = Math.max(this.shake, 3); } }

    if (st.sets && st.sets.holy6 && Math.random() < 0.2) e.armorBreak = 4.0;

    let defMult = 1.0 - (extraPen || 0) - ((af.armorPenPct || 0) / 100) - ((st.weaponArmorPenPct || 0) / 100); // Ch.III #2 Bóng Ma Cát Bụi, Ch.VII #1 Chúa Tể Hư Không & Ấn Vũ Khí
    if (heroId === 'nyx') defMult -= 0.15;
    if (st.sets && st.sets.void4) defMult -= 0.20;
    if (e.armorBreak > 0) defMult -= 0.35;
    if ((e.sandCurse || 0) > 0) defMult -= (e.sandCursePen || 0.20); // Ch.III Red Passive: Lời Nguyền Cát Bụi (-20% Giáp)
    if (rp && rp.id === 'vet_cat_hu_khong') defMult -= 0.25 * rPwr;  // Ch.VII Red Passive: Vết Cắt Hư Không (Xuyên 25% Giáp)
    const effDef = Math.max(0, (e.def || 0) * Math.max(0.1, defMult));
    const shellScale = (e.shellTimer || 0) > 0 ? 0.50 : 1.0; // Swamp Crab shell guard (-50% DMG for 2s)
    dmg = Math.max(1, Math.round(dmg * (100 / (100 + effDef)) * shellScale));

    e.hp -= dmg; e.hitFlash = 0.1; e.noHitTimer = 0;
    if (e.hyState && e.hyState.kind === 'coil_heal') {
      e.hyState.dmgTaken = (e.hyState.dmgTaken || 0) + dmg;
    }

    if (isCrit && heroId === 'vesper') status = 'bleed';
    if (!status && heroId === 'vlad' && buffs.bloodThirst > 0 && buffs.bloodThirstAwakened) status = 'bleed';

    const poisonAmp = 1 + (af.poisonDmgPct || 0) / 100; // Ch.II #1 Nọc Độc Cổ Thụ (2pc: +35% ST Độc)
    if (status === 'poison') { e.poison = Math.max(e.poison || 0, 4.0); e.poisonDmg = Math.max(e.poisonDmg || 0, Math.max(4, Math.round((flatAtk ?? st.atk) * 0.35 * poisonAmp))); }
    else if (status === 'bleed') { e.bleed = Math.max(e.bleed || 0, 4.0); e.bleedDmg = Math.max(e.bleedDmg || 0, Math.max(5, Math.round((flatAtk ?? st.atk) * 0.42))); }
    else if (status === 'burn') { e.burn = Math.max(e.burn || 0, 4.0); e.burnDmg = Math.max(e.burnDmg || 0, Math.max(6, Math.round((flatAtk ?? st.atk) * 0.46))); }
    else if (status === 'stun' || status === 'freeze' || status === 'slow' || status === 'root') {
      this.applyEnemyCC(e, status);
    }

    // Artifact Set On-Hit Status & Proc Triggers (4-piece effects!)
    if (!fromRedPassive && e.hp > 0) {
      if (af.poisonSpread) {
        // Ch.II #1 Nọc Độc Cổ Thụ (4pc): hits inflict Poison (30% ATK/3s)
        e.poison = Math.max(e.poison || 0, 3.0);
        e.poisonDmg = Math.max(e.poisonDmg || 0, Math.max(4, Math.round((flatAtk ?? st.atk) * 0.30 * poisonAmp)));
      }
      if (af.bleedOnCrit && isCrit) {
        // Ch.IV #2 Dơi Đêm Huyết Ảnh (4pc): Crit inflicts Bleed (45% ATK/3s)
        e.bleed = Math.max(e.bleed || 0, 3.0);
        e.bleedDmg = Math.max(e.bleedDmg || 0, Math.max(5, Math.round((flatAtk ?? st.atk) * 0.45)));
      }
      if (af.skillBurn && isSkillHit) {
        // Ch.V #1 Hỏa Thần Phẫn Nộ (4pc): Skills inflict Burn (55% ATK/3s)
        e.burn = Math.max(e.burn || 0, 3.0);
        e.burnDmg = Math.max(e.burnDmg || 0, Math.max(6, Math.round((flatAtk ?? st.atk) * 0.55)));
      }
      if (af.hitSlow) {
        // Ch.VI #1 Băng Tâm Tuyệt Đối (4pc): hits Slow enemies 2s
        e.slow = Math.max(e.slow || 0, 2.0);
      }
      if (af.voidCritExplode && isCrit && (a.artVoidCritCd || 0) <= 0) {
        // Ch.VII #2 Kẻ Hủy Diệt Tinh Vân (4pc): Crit triggers 140px Void Explosion (115% ATK AoE, 1.8s CD)
        a.artVoidCritCd = 1.8;
        const vR = 140;
        this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: vR, life: 0.28, maxLife: 0.28, color: '#c084fc', full: true });
        Pools.spawnHitVfx('fx_explosion_void', e.x, e.y, vR * 1.75, 0.28, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: '#c084fc' });
        if (NetMgr.isHost()) NetMgr.emitVfxAoe(e.x, e.y, vR, '#c084fc');
        Pools.spawnFloat(e.x, e.y - 44, '💥 NỔ HƯ KHÔNG!', '#e879f9', 15, 0.85, true);
        const vCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(e.x, e.y, vR + 24, _gridBufAoe) : this.enemies;
        for (let vi = 0; vi < vCands.length; vi++) {
          const ne = vCands[vi];
          if (!ne || ne.hp <= 0) continue;
          const vr = vR + ne.r;
          if (distSq(e.x, e.y, ne.x, ne.y) <= vr * vr) {
            this.hitEnemy(ne, 1.15, null, flatAtk ?? st.atk, false, 1.0, a, 0, true);
          }
        }
      }
    }

    // Layer-2 Ch.II (Độc Dược) Theme: light poison damage on every hit!
    if (!fromRedPassive && (st.wepThemePoison || 0) > 0 && e.hp > 0) {
      e.poison = Math.max(e.poison || 0, 2.5);
      e.poisonDmg = Math.max(e.poisonDmg || 0, Math.max(3, Math.round((flatAtk ?? st.atk) * st.wepThemePoison * poisonAmp)));
    }
    // Buff Bùa Túi Nọc Mãng Xà (15p): đòn đánh tự tẩm Độc Mãng Xà!
    if (!fromRedPassive && st.hasHydraVenom && e.hp > 0) {
      e.poison = Math.max(e.poison || 0, 3.6);
      e.poisonDmg = Math.max(e.poisonDmg || 0, Math.max(5, Math.round((flatAtk ?? st.atk) * 0.38 * poisonAmp)));
    }
    // Ấn Nguyên Tố Vũ Khí (Khảm tại Lò Rèn — KHÔNG gây Choáng/Đóng Băng ở đánh thường)
    const socketRuneDef = (!fromRedPassive && st.socketRune && e.hp > 0 && typeof getWeaponRuneDef === 'function')
      ? getWeaponRuneDef(st.socketRune) : null;
    if (socketRuneDef) {
      if (socketRuneDef.bleedChance && isBasicHit && Math.random() < socketRuneDef.bleedChance) {
        e.bleed = Math.max(e.bleed || 0, 4.0);
        e.bleedDmg = Math.max(e.bleedDmg || 0, Math.max(5, Math.round((flatAtk ?? st.atk) * 0.42)));
      }
      if (socketRuneDef.poisonOnHit) {
        e.poison = Math.max(e.poison || 0, 4.0);
        e.poisonDmg = Math.max(e.poisonDmg || 0, Math.max(4, Math.round((flatAtk ?? st.atk) * 0.35 * poisonAmp)));
      }
      if (socketRuneDef.slowChance && Math.random() < socketRuneDef.slowChance) {
        e.runeSlow = Math.max(e.runeSlow || 0, socketRuneDef.slowDur || 2.0);
      }
    }

    // ==================== 7 BOSS RED WEAPON PASSIVES (ACTIVE IN SOLO & CO-OP HOST) ====================
    if (!fromRedPassive && rp) {
      const ownerIdRp = this.getActorId(a);
      if (rp.id === 'hoang_kim_chan') {
        // Ch.I: Hoàng Kim Chấn — 22% nổ sóng vàng choáng 0.6s + ST theo HP tối đa (8% MaxHP * rPwr)
        if ((a.redGoldCd || 0) <= 0 && Math.random() < 0.22) {
          a.redGoldCd = 2.5;
          const waveR = 135;
          const waveDmg = Math.max(8, Math.round(maxHp * 0.08 * rPwr));
          this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: waveR, life: 0.28, maxLife: 0.28, color: '#facc15', full: true });
          if (NetMgr.isHost()) NetMgr.emitVfxAoe(e.x, e.y, waveR, '#facc15');
          Pools.spawnFloat(e.x, e.y - 42, '💛 HOÀNG KIM CHẤN!', '#facc15', 15, 0.85, true);
          const gCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(e.x, e.y, waveR + 24, _gridBufAoe) : this.enemies;
          for (let gi = 0; gi < gCands.length; gi++) {
            const ne = gCands[gi];
            if (!ne || ne.hp <= 0) continue;
            const wr = waveR + ne.r;
            if (distSq(e.x, e.y, ne.x, ne.y) > wr * wr) continue;
            ne.hp -= waveDmg;
            ne.hitFlash = 0.1;
            this.applyEnemyCC(ne, 'stun', (ne.isBoss ? 0.30 : 0.6) * rPwr);
            Pools.spawnFloat(ne.x, ne.y - 26, `💛${fmt(waveDmg)}`, '#fde047', 14, 0.72, false, { targetId: ne.id, dmg: waveDmg, prefix: '💛' });
            if (ne !== e && ne.hp <= 0) this.killEnemy(ne, a);
          }
        }
      } else if (rp.id === 'doc_to_rung_doc') {
        // Ch.II: Độc Tố Rừng Độc — Trúng Độc 4s, cộng dồn tối đa 5 tầng!
        e.redPoisonStacks = Math.min(5, (e.redPoisonStacks || 0) + 1);
        e.poison = 4.0;
        const stackDps = Math.max(5, Math.round((flatAtk ?? st.atk) * 0.18 * rPwr * e.redPoisonStacks));
        e.poisonDmg = Math.max(e.poisonDmg || 0, stackDps);
        for (let pk = 0; pk < 3; pk++) Pools.spawnParticle(e.x + rand(-10, 10), e.y - 8, rand(-40, 40), rand(-50, -10), 0.35, '#84cc16', 3.5);
        if (e.redPoisonStacks >= 5 && (e.redPoisonFloatCd || 0) <= 0) {
          e.redPoisonFloatCd = 1.6;
          Pools.spawnFloat(e.x, e.y - 40, '☠️ ĐỘC x5!', '#bef264', 14, 0.75, true);
        }
      } else if (rp.id === 'loi_nguyen_cat_bui') {
        // Ch.III: Lời Nguyền Cát Bụi — Giảm 20% Giáp trong 4s + 20% tỷ lệ Trói Chân Cát 0.8s!
        e.sandCurse = 4.0;
        e.sandCursePen = 0.20 * rPwr;
        if ((a.redSandCd || 0) <= 0 && Math.random() < 0.20) {
          a.redSandCd = 3.0;
          this.applyEnemyCC(e, 'root', 0.8 * rPwr);
          this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 58, life: 0.24, maxLife: 0.24, color: '#eab308', full: true });
          Pools.spawnFloat(e.x, e.y - 40, '🏜️ TRÓI CÁT!', '#fde047', 14, 0.75, true);
        }
      } else if (rp.id === 'huyet_anh_trao') {
        // Ch.IV: Huyết Ảnh Trảo — Gây Xuất Huyết + gọi Dơi Huyết tấn công mỗi 4s!
        e.bleed = Math.max(e.bleed || 0, 4.0);
        e.bleedDmg = Math.max(e.bleedDmg || 0, Math.max(5, Math.round((flatAtk ?? st.atk) * 0.42 * rPwr)));
        if ((a.redBatCd || 0) <= 0) {
          a.redBatCd = 4.0;
          const ba = Math.atan2(e.y - a.y, e.x - a.x);
          this.addProj(Pools.allocProj({
            ownerId: ownerIdRp, ownerActor: a, flatAtk: flatAtk ?? st.atk,
            x: a.x, y: a.y, vx: Math.cos(ba) * 560, vy: Math.sin(ba) * 560,
            r: 12, life: 1.35, mult: 1.45 * rPwr, pierce: 1, homing: true,
            color: '#f43f5e', status: 'bleed', drainHealPct: 0.025, vfx: 'bat', fromRedPassive: true
          }));
          Pools.spawnFloat(a.x, a.y - 42, '🦇 HUYẾT ẢNH TRẢO!', '#fb7185', 14, 0.75, true);
        }
      } else if (rp.id === 'bung_no_nham_thach') {
        // Ch.V: Bùng Nổ Nham Thạch — Đòn chí mạng gây nổ lửa AOE nhỏ + Thiêu Đốt!
        if (isCrit && (a.redLavaCd || 0) <= 0) {
          a.redLavaCd = 0.6;
          const lR = 108;
          this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: lR, life: 0.25, maxLife: 0.25, color: '#f97316', full: true });
          Pools.spawnHitVfx('fx_explosion_fire', e.x, e.y, lR * 1.7, 0.28, { angle: rand(0, 6.28), additive: false, scaleFrom: 0.55, scaleTo: 1.15, color: '#f97316' });
          if (NetMgr.isHost()) NetMgr.emitVfxAoe(e.x, e.y, lR, '#f97316');
          for (let lk = 0; lk < 8; lk++) {
            const la = (Math.PI * 2 / 8) * lk;
            Pools.spawnParticle(e.x, e.y, Math.cos(la) * rand(80, 175), Math.sin(la) * rand(80, 175), 0.34, lk % 2 === 0 ? '#f97316' : '#fde047', rand(3.5, 6));
          }
          const lCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(e.x, e.y, lR + 24, _gridBufAoe) : this.enemies;
          for (let li = 0; li < lCands.length; li++) {
            const ne = lCands[li];
            if (!ne || ne.hp <= 0) continue;
            const lr = lR + ne.r;
            if (distSq(e.x, e.y, ne.x, ne.y) <= lr * lr) {
              this.hitEnemy(ne, 0.75 * rPwr, 'burn', flatAtk ?? st.atk, false, 1.0, a, 0, true);
            }
          }
        }
      } else if (rp.id === 'suong_gia_vinh_cuu') {
        // Ch.VI: Sương Giá Vĩnh Cửu — Làm chậm địch 35% trong 3s; đủ 5 đòn gây Đóng Băng 1s!
        e.frostRedSlow = 3.0;
        e.frostRedHits = (e.frostRedHits || 0) + 1;
        if (e.frostRedHits >= 5) {
          e.frostRedHits = 0;
          if (this.applyEnemyCC(e, 'freeze', (e.isBoss ? 0.40 : 1.0) * rPwr)) {
            this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 68, life: 0.26, maxLife: 0.26, color: '#38bdf8', full: true });
            Pools.spawnFloat(e.x, e.y - 42, '❄️ SƯƠNG GIÁ ĐÓNG BĂNG!', '#7dd3fc', 14, 0.85, true);
          }
        }
      } else if (rp.id === 'vet_cat_hu_khong') {
        // Ch.VII: Vết Cắt Hư Không — (Xuyên 25% Giáp ở trên) + ST chuẩn sau mỗi đòn thứ 4!
        a.voidCutHits = (a.voidCutHits || 0) + 1;
        if (a.voidCutHits % 4 === 0 && e.hp > 0) {
          const trueDmg = Math.max(5, Math.round((flatAtk ?? st.atk) * 1.10 * rPwr));
          e.hp -= trueDmg;
          this.slashArcs.push({ x: e.x, y: e.y, angle: rand(0, Math.PI), r: 74, span: 1.2, life: 0.22, maxLife: 0.22, color: '#c084fc', xSlash: true });
          Pools.spawnFloat(e.x, e.y - 44, `🌌 +${fmt(trueDmg)} CHUẨN!`, '#e879f9', 16, 0.9, true);
        }
      }
    }

    // Ryujin E Lv.5 Awakening: hitting burning enemy while Dragon Soul active heals 0.8% HP (0.8s CD) & reduces Q CD by 0.3s
    if (heroId === 'ryujin' && buffs.dragonSoul > 0 && buffs.dragonSoulAwakened && e.burn > 0 && (a.ryujinEAwakeCd || 0) <= 0) {
      a.ryujinEAwakeCd = 0.8;
      this.healActor(a, maxHp * 0.008);
      if (a.cd) { a.cd.Q = Math.max(0, (a.cd.Q || 0) - 0.3); if (a.skillCds) a.skillCds[0] = a.cd.Q; }
    }

    a.combo = (a.combo || 0) + 1; a.comboTimer = 3.2;
    if (a === this.p && a.combo > Account.progress.maxCombo) { Account.progress.maxCombo = a.combo; Account.checkAchievements(); }

    if (a === this.p) SFX.play(isCrit ? 'crit' : 'hit');
    const floatCol = shellScale < 1 ? '#94a3b8' : isCrit ? '#fde047' : (status === 'burn' ? '#fb923c' : status === 'freeze' ? '#7dd3fc' : '#ffffff');
    const floatPrefix = shellScale < 1 ? '🛡️' : '';
    Pools.spawnFloat(e.x + rand(-12, 12), e.y - 26, floatPrefix + fmt(dmg) + (isCrit ? '!' : ''), floatCol, isCrit ? 20 : 14, 0.76, isCrit, { targetId: e.id, dmg, prefix: floatPrefix });
    const ownerId = this.getActorId(a);
    if (NetMgr.isHost()) NetMgr.emitDmgPopup(e.x, e.y, dmg, isCrit, floatCol, ownerId);

    const pCol = isCrit ? '#fde047' : status === 'freeze' ? '#7dd3fc' : status === 'burn' ? '#fb923c' : '#e2e8f0';
    if (isCrit) {
      Pools.spawnHitVfx('fx_hit_crit', e.x, e.y - 10, Math.max(66, (e.r || 18) * 3.1), 0.20, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.6, scaleTo: 1.3, color: '#fde047' });
    } else {
      Pools.spawnHitVfx('fx_hit_slash', e.x + rand(-8, 8), e.y - 8 + rand(-6, 6), Math.max(46, (e.r || 18) * 2.4), 0.14, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.78, scaleTo: 1.14, color: pCol });
    }
    for (let k = 0; k < (isCrit ? 6 : 3); k++) {
      const pa = rand(0, 6.28), ps = rand(40, 140);
      Pools.spawnParticle(e.x, e.y - 8, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.25, pCol, isCrit ? 4.5 : 3);
    }

    const ragnarInnateLs = (heroId === 'ragnar') ? ragnarMissing * 8 : 0;
    const vladEBoostLs = (buffs.bloodThirst > 0) ? (buffs.bloodThirstLs || 4) : 0;
    const artBerserkLs = artBerserkMissing * 16; // Ch.VI #4 Cuồng Nộ Bắc Địa (4pc: up to +16% Lifesteal at low HP)
    const totalLs = Math.min(20, (st.lifesteal || 0) + (buffs.ls > 0 ? 18 : 0) + vladEBoostLs + ragnarInnateLs + artBerserkLs);
    if (totalLs > 0) this.healActor(a, dmg * (totalLs / 100));

    if (e.hp <= 0) {
      this.killEnemy(e, a);
    }
    return dmg;
  },

  triggerRiftSurpriseEvent() {
    const rs = this.riftState, m = this.currentMap, p = this.p;
    if (!rs || rs.surpriseTriggered || !m.isRift) return;
    rs.surpriseTriggered = true;
    const fl = rs.floor;
    const lv = 15 + fl * 8;
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.22, fl) * Math.pow(1.35, Account.worldTier - 1);

    if (rs.surpriseKind === 'laser_monolith') {
      this.monolith = {
        x: 1200, y: 1200, radius: 520, triggered: true, active: true, done: false,
        timer: 18, wave: 1, laserAngle: 0, isRiftSurprise: true
      };
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + 0.4;
        const hp = Math.round((80 + lv * 24) * wtM * coopScale.hpMult);
        this.enemies.push({
          id: Math.random(), mType: 'voidknight', mapId: RIFT_MAP_ID, isRiftSurpriseMob: true,
          x: 1200 + Math.cos(a) * 280, y: 1200 + Math.sin(a) * 280, r: 21, level: lv,
          hp, maxHp: hp, atk: Math.round((12 + lv * 2.6) * wtM * coopScale.atkMult), def: Math.round(lv * 1.3),
          spd: 112, isElite: true, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
        });
        rs.totalMobs++; rs.spawnedMobs++;
      }
      SFX.play('boss');
      UI.toast(`⚡ SỰ KIỆN BẤT NGỜ: ${rs.surpriseName}! Sống sót né 2 tia Lazer 18s & diệt 4 Hộ Vệ!`, 'text-fuchsia-300');
    } else if (rs.surpriseKind === 'void_crystals') {
      const crystals = [];
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i + 0.3;
        const cx = clamp(1200 + Math.cos(a) * 390, m.border + 120, m.w - m.border - 120);
        const cy = clamp(1200 + Math.sin(a) * 390, m.border + 120, m.h - m.border - 120);
        const maxHp = Math.round((320 + lv * 28) * coopScale.hpMult);
        crystals.push({ x: cx, y: cy, hp: maxHp, maxHp });
      }
      this.activeEvent = {
        type: 'meteor_storm', isRiftSurprise: true,
        title: '☄️ SỰ KIỆN BẤT NGỜ: BÃO TINH THỂ HƯ KHÔNG',
        desc: 'Phá hủy cả 3 Tinh Thể Vết Nứt giữa mưa thiên thạch để mở khóa tầng!',
        timer: 999, meteorCd: 0.9, crystals
      };
      SFX.play('boss');
      UI.toast('⚡ SỰ KIỆN BẤT NGỜ: Phá hủy toàn bộ 3 Tinh Thể Vết Nứt để dừng Mưa Thiên Thạch!', 'text-fuchsia-300');
    } else if (rs.surpriseKind === 'mimic_ambush') {
      const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
      const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
      const mHp = Math.round((650 + lv * 85) * wtM * coopScale.hpMult * mbHpMult);
      this.enemies.push({
        id: Math.random(), name: 'Rương Ác Ma Hư Không', mType: 'mimic', bossSprite: 'mimic_king',
        mapId: RIFT_MAP_ID, isRiftSurpriseMob: true,
        x: clamp(p.x + 220, m.border + 90, m.w - m.border - 90),
        y: clamp(p.y - 120, m.border + 90, m.h - m.border - 90),
        r: 30, level: lv + 2, hp: mHp, maxHp: mHp,
        atk: Math.round((15 + lv * 2.8) * wtM * coopScale.atkMult * mbAtkMult), def: Math.round(lv * 1.5),
        spd: 118, isElite: true, isBoss: false, atkCd: 1.6, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
      });
      rs.totalMobs++; rs.spawnedMobs++;
      for (let i = 0; i < 6; i++) {
        const gHp = Math.round((110 + lv * 26) * wtM * coopScale.hpMult);
        this.enemies.push({
          id: Math.random(), mType: 'goblin_club', isRiftSurpriseMob: true, mapId: RIFT_MAP_ID,
          x: clamp(p.x + rand(-260, 260), m.border + 80, m.w - m.border - 80),
          y: clamp(p.y + rand(-260, 260), m.border + 80, m.h - m.border - 80),
          r: 19, level: lv, hp: gHp, maxHp: gHp,
          atk: Math.round((10 + lv * 2.1) * wtM), def: Math.round(lv * 1.1),
          spd: 132, isElite: true, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
        });
        rs.totalMobs++; rs.spawnedMobs++;
      }
      SFX.play('boss');
      UI.toast('⚡ SỰ KIỆN BẤT NGỜ: Phục Kích Vua Mimic & Đoàn Goblin Tinh Anh! Tiêu diệt sạch chúng!', 'text-amber-300');
    } else {
      // blood_frenzy
      const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
      const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
      this.activeEvent = {
        type: 'bloodmoon', isRiftSurprise: true,
        title: '🩸 SỰ KIỆN BẤT NGỜ: HUYẾT NGUYỆT CUỒNG SÁT',
        desc: 'Tầm nhìn bị phong ấn! Hạ gục 2 Huyết Lang Hộ Pháp để phá giải lời nguyền!',
        timer: 999, altar: null, gems: 0, bossSpawned: true
      };
      for (let i = 0; i < 2; i++) {
        const wHp = Math.round((480 + lv * 65) * wtM * coopScale.hpMult * mbHpMult);
        const side = i === 0 ? -240 : 240;
        this.enemies.push({
          id: Math.random(), name: 'Huyết Lang Hộ Pháp', mType: 'bloodwolf', mapId: RIFT_MAP_ID, isRiftSurpriseMob: true,
          x: clamp(p.x + side, m.border + 90, m.w - m.border - 90),
          y: clamp(p.y + rand(-140, 140), m.border + 90, m.h - m.border - 90),
          r: 28, level: lv + 2, hp: wHp, maxHp: wHp,
          atk: Math.round((16 + lv * 2.9) * wtM * coopScale.atkMult * mbAtkMult), def: Math.round(lv * 1.4),
          spd: 134, isElite: true, isBoss: false, atkCd: 1.5, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
        });
        rs.totalMobs++; rs.spawnedMobs++;
      }
      SFX.play('curse');
      UI.toast('⚡ SỰ KIỆN BẤT NGỜ: Huyết Nguyệt bao trùm! Hạ gục Song Lang Hộ Pháp!', 'text-rose-400');
    }
  },

  spawnRiftGuardian() {
    const rs = this.riftState;
    if (!rs || rs.guardianSpawned || !this.currentMap.isRift) return;
    rs.guardianSpawned = true;
    const fl = rs.floor;
    const lv = 18 + fl * 9;
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.22, fl) * Math.pow(1.35, Account.worldTier - 1);
    const bossHpMult = typeof BOSS_QUALITY_HP_MULT !== 'undefined' ? BOSS_QUALITY_HP_MULT : 2.15;
    const bossAtkMult = typeof BOSS_QUALITY_ATK_MULT !== 'undefined' ? BOSS_QUALITY_ATK_MULT : 1.45;
    const gHp = Math.round((1800 + lv * 170) * wtM * coopScale.hpMult * bossHpMult);
    const riftPool = [
      { mType: 'slime', bossSprite: 'slime_king' },
      { mType: 'treant', bossSprite: 'treant' },
      { mType: 'skeleton', bossSprite: 'bone_dragon' },
      { mType: 'vampire_lord', bossSprite: 'vampire_lord' },
      { mType: 'magma', bossSprite: 'magma' },
      { mType: 'frostgolem', bossSprite: 'frost_dragon' },
      { mType: 'voidknight', bossSprite: 'void_lord' }
    ];
    const rf = riftPool[(fl - 1) % riftPool.length];
    const guard = {
      id: Math.random(), name: `Hộ Vệ Vết Nứt [Tầng ${fl}]`, mType: rf.mType,
      bossSprite: rf.bossSprite, mapId: RIFT_MAP_ID, isRiftGuardian: true,
      x: 1200, y: 780, r: 52, level: lv, hp: gHp, maxHp: gHp,
      atk: Math.round((20 + lv * 3.2) * wtM * coopScale.atkMult * bossAtkMult), def: Math.round(lv * 1.9),
      spd: 102, isBoss: true, phase: 1, atkCd: 1.5, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
    };
    this.enemies.push(guard); this.activeBoss = guard;
    SFX.play('boss');
    UI.toast(`🌀 HỘ VỆ VẾT NỨT TẦNG ${fl} ĐÃ XUẤT HIỆN!`, 'text-sky-300');
  },

  checkRiftFloorClear() {
    const rs = this.riftState;
    if (!rs || rs.nextPortalOpen || !this.currentMap.isRift) return;

    if (!rs.surpriseTriggered && rs.spawnedMobs >= rs.totalMobs) {
      this.triggerRiftSurpriseEvent();
    }
    if (!rs.guardianSpawned && rs.spawnedMobs >= rs.totalMobs && rs.surpriseTriggered) {
      let nonBossCnt = 0;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        if (this.enemies[i] && !this.enemies[i].isBoss) nonBossCnt++;
      }
      if (nonBossCnt <= 4) this.spawnRiftGuardian();
    }
    if (rs.surpriseTriggered && !rs.surpriseCleared && (rs.surpriseKind === 'mimic_ambush' || rs.surpriseKind === 'blood_frenzy')) {
      if (!this.enemies.some(e => e.isRiftSurpriseMob)) {
        rs.surpriseCleared = true;
        if (this.activeEvent && this.activeEvent.isRiftSurprise) this.activeEvent = null;
        SFX.play('lvl');
        UI.toast(`✅ Đã vượt qua Sự Kiện Bất Ngờ: ${rs.surpriseName}!`, 'text-emerald-300');
      }
    }

    // Strict progression rule: 100% floor monsters spawned & wiped out + Surprise Event overcome + Floor Guardian defeated!
    if (rs.spawnedMobs >= rs.totalMobs && rs.surpriseCleared && rs.guardianKilled && this.enemies.length === 0) {
      rs.nextPortalOpen = true;
      const fl = rs.floor;
      if (fl > (Account.maxRiftFloor || 0)) Account.maxRiftFloor = fl;
      Account.essence += 120 + fl * 40;
      const p = this.p;
      if (p) {
        this.loots.push({ x: p.x, y: p.y - 24, item: LootSys.generate(18 + fl * 9, null, 4, 110 + fl * 15, null, p.id), life: 120 });
      }
      SFX.play('lvl');
      UI.toast(`🌀 QUÉT SẠCH 100% QUÁI & VƯỢT SỰ KIỆN TẦNG ${fl}! Cổng sang Tầng ${fl + 1} đã mở tại trung tâm!`, 'text-sky-300');
      Account.checkAchievements();
      Account.save(false);
    }
  },

  killEnemy(e, killerActor = this.p) {
    const idx = this.enemies.indexOf(e);
    if (idx < 0) return;
    Pools.swapPop(this.enemies, idx);
    const p = this.p, ka = killerActor || p, hd = Account.heroes[p.id], m = this.currentMap;
    const kaHero = this.getActorHeroId(ka), kaSt = this.getActorStats(ka);
    const wtM = 1 + (Account.worldTier - 1) * 0.42;
    const fortuneMult = (Account.blessing && Account.blessing.id === 'fortune' && Account.blessing.rem > 0) ? 1.5 : 1.0;

    Account.progress.kills++;
    ka.buffs = ka.buffs || {};
    if (kaHero === 'vesper') {
      ka.buffs.spd = 2.0;
      if (ka.buffs.vesperEResetWin > 0 && this.getActorSkillMods(ka, 'E').branch === 'A') {
        ka.cd = ka.cd || {};
        ka.cd.E = 0;
        if (ka.skillCds) ka.skillCds[1] = 0;
        ka.buffs.vesperEResetWin = 0;
      }
    }
    if (kaSt.sets && kaSt.sets.blood6) {
      this.healActor(ka, (kaSt.maxHp || ka.maxHp || 200) * 0.12);
      ka.buffs.bloodRush = 4.0;
    }

    // Morwen R Awakening: killing enemy inside Deathfield spawns an extra Skeleton
    if (!e.isBoss) {
      let inDeathfield = false;
      for (let zi = this.zones.length - 1; zi >= 0; zi--) {
        const z = this.zones[zi];
        if (z && z.type === 'deathfield' && z.summonOnKill && distSq(e.x, e.y, z.x, z.y) <= z.r * z.r) {
          inDeathfield = true; break;
        }
      }
      if (inDeathfield) {
      const mSt = this.getActorStats(ka);
      const sPos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, e.x, e.y, 15, null, { clearance: 16, skipObjects: true })
        : { x: e.x, y: e.y };
      this.summons.push({
        id: Math.random(), ownerId: this.getActorId(ka), ownerActor: ka, mType: 'skeleton', isAlly: true,
        x: sPos.x, y: sPos.y, r: 15, hp: Math.round(mSt.maxHp * 0.5), maxHp: Math.round(mSt.maxHp * 0.5),
        atk: Math.round(mSt.atk * 0.78), spd: 235, atkCd: 0, life: 16, frenzy: 3, hitFlash: 0
      });
      }
    }

    // Room Pack Respawn tracking (zero-GC; starts 8s respawn timer when squad is cleared!)
    if (e.packId && this.roomPacks) {
      for (let pi = 0; pi < this.roomPacks.length; pi++) {
        const pk = this.roomPacks[pi];
        if (pk.id === e.packId) {
          const pmIdx = pk.mobIds.indexOf(e.id);
          if (pmIdx !== -1) Pools.swapPop(pk.mobIds, pmIdx);
          if (pk.mobIds.length === 0 && pk.state === 'active') {
            pk.state = 'cleared';
            pk.clearedAt = this.time;
            pk.remainingCount = 0;
          }
          break;
        }
      }
    }

    // Dungeon Seal Pillar & Lockdown Room progression (Chapters I-VI)
    if (this.dungeon && this.dungeonState) {
      let stateDirty = false;
      if (this.dungeon.sealPillars) {
        for (const sp of this.dungeon.sealPillars) {
          if (!sp.broken && sp.mobIds) {
            const mIdx = sp.mobIds.indexOf(e.id);
            if (mIdx !== -1) {
            Pools.swapPop(sp.mobIds, mIdx);
            if (sp.mobIds.length === 0) {
              sp.broken = true;
              this.dungeonState.brokenSeals[sp.index] = true;
              let brokenCount = 0;
              for (let bi = 0; bi < this.dungeonState.brokenSeals.length; bi++) if (this.dungeonState.brokenSeals[bi]) brokenCount++;
              stateDirty = true;
              SFX.play('lvl');
              this.triggerBossForeshadow(m.id, brokenCount);
              for (let k = 0; k < 16; k++) {
                const ang = rand(0, Math.PI * 2), spd = rand(70, 210);
                Pools.spawnParticle(sp.x, sp.y - 12, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(0.4, 0.75), k % 2 === 0 ? '#fde047' : '#c084fc', rand(4, 7.5));
              }
              this.slashArcs.push({ x: sp.x, y: sp.y, angle: 0, r: 72, life: 0.3, maxLife: 0.3, color: '#fbbf24', full: true });
              const doorPos = this.dungeon.bossDoor ? { x: this.dungeon.bossDoor.cx, y: this.dungeon.bossDoor.cy } : this.dungeon.bossPos;
              if (doorPos) this.beams.push({ x1: sp.x, y1: sp.y, x2: doorPos.x, y2: doorPos.y, life: 0.9, maxLife: 0.9, color: '#fbbf24' });
              if (brokenCount >= 3 && this.dungeon.bossDoor) {
                this.dungeon.bossDoor.unlocked = true;
                UI.toast('🔓 ĐÃ PHÁ ĐỦ 3/3 TRỤ PHONG ẤN! Xích Điện Boss đã vỡ tan!', 'text-amber-300');
              }
            }
            }
          }
        }
      }
      if (this.dungeonState.lockedRooms) {
        this.dungeonState.lockedRoomMobs = this.dungeonState.lockedRoomMobs || {};
        for (const rmIdStr in this.dungeonState.lockedRooms) {
          if (!this.dungeonState.lockedRooms[rmIdStr]) continue;
          const rmId = Number(rmIdStr);
          const prevIds = this.dungeonState.lockedRoomMobs[rmIdStr] || [];
          if (e.ownerRoomId === rmId || prevIds.includes(e.id)) {
            const aliveIds = [];
            for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
              const mMob = this.enemies[ei];
              if (mMob && mMob.ownerRoomId === rmId && mMob.hp > 0) aliveIds.push(mMob.id);
            }
            this.dungeonState.lockedRoomMobs[rmIdStr] = aliveIds;
            stateDirty = true;
            if (aliveIds.length === 0) {
              const waveDone = (this.dungeonState.lockdownWave && this.dungeonState.lockdownWave[rmId]) || 1;
              const rm = this.dungeon.rooms[rmId];
              if (waveDone === 1 && rm && this.spawnDungeonRoomWave) {
                this.dungeonState.lockdownWave[rmId] = 2;
                this.dungeonState.lockedRoomMobs[rmIdStr] = this.spawnDungeonRoomWave(rm, 2);
                UI.toast('⚔️ ĐỢT PHỤC KÍCH THỨ 2! Hạ hết để phá phong ấn cửa!', 'text-orange-300');
              } else {
                this.dungeonState.lockedRooms[rmId] = false;
                this.dungeonState.clearedLockdowns[rmId] = true;
                delete this.dungeonState.lockedRoomMobs[rmIdStr];
                SFX.play('lvl');
                if (this.dungeon.lockdownGates) {
                  for (const g of this.dungeon.lockdownGates) {
                    if (g.roomId !== rmId) continue;
                    const gx = g.x + g.w / 2, gy = g.y + g.h / 2;
                    for (let k = 0; k < 10; k++) Pools.spawnParticle(gx + rand(-g.w * 0.4, g.w * 0.4), gy + rand(-g.h * 0.4, g.h * 0.4), rand(-120, 120), rand(-120, 120), 0.55, k % 2 === 0 ? '#fb7185' : '#fde047', rand(3.5, 6.5));
                  }
                }
                if (rm && this.dungeon.chests) {
                  const cPos = typeof DungeonGen !== 'undefined'
                    ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rm.cx, rm.cy, 22, rm, { clearance: 26 })
                    : { x: rm.cx, y: rm.cy };
                  this.dungeon.chests.push({ id: `lock_chest_${rmId}`, roomId: rmId, x: cPos.x, y: cPos.y, opened: false });
                }
                UI.toast('🏆 Vượt qua Phòng Phục Kích! Cửa đã mở & Rương Kho Báu xuất hiện!', 'text-emerald-300');
              }
            }
          }
        }
      }
      if (stateDirty && NetMgr.isHost() && this.getSerializableDungeonState) {
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
    }

    // Endless Rift Floor Progress: Trigger Surprise Event at 35%, Guardian at 75%!
    if (m.isRift && this.riftState && !e.isBoss) {
      const rs = this.riftState;
      rs.killedMobs++;
      if (!rs.surpriseTriggered && rs.killedMobs >= Math.ceil(rs.totalMobs * 0.35)) {
        this.triggerRiftSurpriseEvent();
      }
      if (!rs.guardianSpawned && rs.killedMobs >= Math.ceil(rs.totalMobs * 0.72)) {
        this.spawnRiftGuardian();
      }
    }

    // Gem Drop Chance (Bosses 100%, Elites 15%)
    if ((e.isBoss || (e.isElite && Math.random() < 0.15)) && Account.gems.length < MAX_GEM_BAG) {
      const gt = GEM_TYPES[randInt(0, GEM_TYPES.length - 1)];
      const tier = e.isBoss ? (e.level >= 90 ? 3 : e.level >= 35 ? 2 : 1) : 1;
      Account.gems.push({ uid: 'gem_' + Date.now() + '_' + randInt(1, 9999), type: gt.id, tier });
      Pools.spawnFloat(e.x, e.y - 44, `+${gt.icon} ${gt.name} Lv.${tier}`, '#38bdf8', 14, 1.0, false);
    }

    // Special monster on-death effects: Slime Độc (toxic puddle 2.5s) & Slime Hỏa (fire spark burst!)
    if (e.mType === 'slime_toxic') {
      this.addZone({
        type: 'toxic_puddle', isHazard: true, x: e.x, y: e.y, r: 72,
        life: 2.5, maxLife: 2.5, tick: 0.25, dmg: Math.max(8, Math.round((e.atk || 14) * 0.55)), color: '#84cc16'
      });
    } else if (e.mType === 'slime_fire') {
      this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 84, life: 0.26, maxLife: 0.26, color: '#f97316', full: true });
      Pools.spawnHitVfx('fx_explosion_fire', e.x, e.y, 168, 0.28, { angle: rand(0, 6.28), additive: false, scaleFrom: 0.55, scaleTo: 1.18, color: '#f97316' });
      for (let k2 = 0; k2 < 10; k2++) {
        const pa = (Math.PI * 2 / 10) * k2;
        Pools.spawnParticle(e.x, e.y, Math.cos(pa) * rand(90, 180), Math.sin(pa) * rand(90, 180), 0.36, k2 % 2 === 0 ? '#f97316' : '#fde047', rand(3.5, 6));
      }
      const victims = this.getActiveActors();
      for (let vi = 0; vi < victims.length; vi++) {
        const v = victims[vi];
        if (!v || v.downed) continue;
        const vr = 84 + (v.r || 18);
        if (distSq(e.x, e.y, v.x, v.y) <= vr * vr) {
          this.damageActor(v, Math.max(10, Math.round((e.atk || 18) * 1.05)));
        }
      }
    }

    // Bestiary Kill Tracking (all 24 entries including 17 new chapter monsters & Vampire Lord!)
    let bKey = e.mType;
    if (!(bKey in Account.bestiary)) {
      if (bKey === 'slime') bKey = 'slime_grass';
      else if (bKey === 'goblin') bKey = 'goblin_club';
      else if (bKey === 'treant' || bKey === 'magma' || bKey === 'frostgolem') bKey = 'golem';
    }
    if (bKey in Account.bestiary) {
      const prev = Account.bestiary[bKey] || 0;
      Account.bestiary[bKey] = prev + 1;
      const bDef = BESTIARY_DEFS.find(x => x.id === bKey);
      if (bDef && prev < bDef.target && Account.bestiary[bKey] >= bDef.target) {
        Account.computeHeroStats(p.id);
        SFX.play('lvl');
        UI.toast(`📖 Sổ Quái Vật [${bDef.name}] hoàn thành! Mở khóa: ${bDef.bonusLabel}`, 'text-emerald-300');
      }
    }

    if (this.rescueState && !this.rescueState.rescued && this.rescueState.ambushIds) {
      const rIdx = this.rescueState.ambushIds.indexOf(e.id);
      if (rIdx !== -1) {
        Pools.swapPop(this.rescueState.ambushIds, rIdx);
        if (this.rescueState.ambushIds.length === 0) {
          this.rescueState.rescued = true;
          SFX.play('lvl');
          UI.toast('🛡️ Đã giải cứu Kỵ Sĩ Lạc Lối! Lại gần nhấn [F] để nhận Chìa Khóa Vàng!', 'text-yellow-300');
        }
      }
    }

    const greedGoldMult = (typeof Account !== 'undefined' && Account.getGreedGoldMult) ? Account.getGreedGoldMult() : 1.0;
    const greedDropMult = (typeof Account !== 'undefined' && Account.getGreedDropMult) ? Account.getGreedDropMult() : 1.0;
    const expGain = Math.round((25 + e.level * 6.8) * (e.isBoss ? (e.isMiniBoss ? 11 : 18) : e.isElite ? 3.5 : 1) * wtM * fortuneMult);
    const goldGain = Math.max(1, Math.round((14 + e.level * 3.5) * (e.isBoss ? (e.isMiniBoss ? 14 : 22) : e.isCaravan ? 10 : e.isElite ? 4 : 1) * wtM * fortuneMult * GOLD_DROP_MULT * greedGoldMult));
    const essGain = Math.round((2 + e.level * 0.5) * (e.isBoss ? (e.isMiniBoss ? 10 : 18) : e.isCaravan ? 8 : e.isElite ? 3 : 1) * wtM);
    Account.gold += goldGain;
    Account.essence += essGain;
    if (Math.random() < (e.isBoss ? 1 : 0.08)) Account.addPotion('potion_hp', 1, 99);
    this.gainExp(hd, expGain);

    const dropCh = m.isRift ? (((this.riftState ? this.riftState.floor : 1) - 1) % 7) + 1 : clamp(m.id || 1, 1, 7);
    const isMiniBoss = !!(e.isMiniBoss || e.isFloorSubBoss || e.mType === 'goblin_warlord' || e.mType === 'slime_matriarch' || e.mType === 'swamp_hydra' || e.mType === 'swamp_scorpion_boss' || e.mType === 'bone_dragon' || e.mType === 'desert_stalker');
    const isChapterBoss = !!(e.isBoss && !isMiniBoss && !e.isEventBoss && !e.isRiftGuardian && e.mType !== 'bloodwolf' && e.mType !== 'mimic' && !m.isRift);

    // Ch.I Floor 2: Defeating a Ruined Wing Elite guardian immediately collects its Patrol Seal Shard!
    if (e.patrolShardId && this.dungeon && this.dungeon.patrolShards) {
      const sh = this.dungeon.patrolShards.find(s => s && s.id === e.patrolShardId && !s.collected);
      if (sh) this.collectPatrolShard(sh);
    }
    const coopScale = this.getCoopScaling();
    // Bonus Rare Furniture Drop (11 Chapter 1..7 items — NEVER replaces combat equipment drops!)
    let furnDropItem = null;
    if (!m.isHub && m.id >= 1 && m.id <= MAX_CHAPTER_ID && typeof HousingSys !== 'undefined') {
      const chapDrops = FURNITURE_CATALOG.filter(f => f.dropMapId === m.id);
      const hasAnyChapDrop = Account.housing && Account.housing.owned && chapDrops.some(f => (Account.housing.owned[f.id] || 0) > 0);
      const dropChance = isChapterBoss ? (hasAnyChapDrop ? 0.45 : 1.0) : (isMiniBoss ? 0.20 : e.isElite ? 0.08 : 0);
      if (dropChance > 0 && Math.random() < dropChance) {
        furnDropItem = HousingSys.getBossDropForMap(m.id);
        if (furnDropItem) {
          Account.addFurniture(furnDropItem.id, 1);
          SFX.play('lvl');
          UI.toast(`🏡 Kỷ Vật Trang Trí Hiếm! Nhận [${furnDropItem.icon} ${furnDropItem.name}] vào Phòng Riêng!`, 'text-amber-300');
        }
      }
    }

    // Normal Mobs: 25%–32% Alchemy Material Drop (auto-added directly to Materials tab!)
    if (!e.isBoss && !m.isHub && typeof rollAlchemyMaterialForMob === 'function') {
      const alchMatId = rollAlchemyMaterialForMob(e.mType, dropCh, !!e.isElite, greedDropMult);
      if (alchMatId) {
        Account.addMaterial(alchMatId, 1);
        const aDef = ALCHEMY_MATERIALS[alchMatId];
        if (aDef) Pools.spawnFloat(e.x, e.y - 26, `+1 ${aDef.icon} ${aDef.shortName}`, aDef.color, 13, 0.9, false);
      }
    }

    // Host-Authoritative Co-op Personal Loot Broadcast (same 10% mob weapon drop, 25–32% alchemy mats, Mini-Boss & 3-tier Boss roll!)
    if (NetMgr.isHost()) {
      let coopExtra = { ch: dropCh, mType: e.mType || '' };
      if (isMiniBoss && e.mType === 'goblin_warlord') {
        coopExtra.isGoblinWarlord = true;
        coopExtra.mbMatId = 'miniboss_mat_1';
        coopExtra.mbMatQty = randInt(1, 2);
        if (Math.random() < 0.06 * greedDropMult) coopExtra.specialId = 'goblin_greed_charm';
        else if (Math.random() < 0.04 * greedDropMult) coopExtra.specialId = 'boss_reset_token';
        if (Math.random() < 0.35) coopExtra.runeId = 'rune_goblin_fury';
        if (Math.random() < 0.30 * greedDropMult) {
          const gw = LootSys.createWeapon({ rarity: Math.random() < 0.35 ? 2 : 1, chapter: 1 });
          coopExtra.mobWepRar = gw.rarity;
          coopExtra.wepType = gw.weaponType;
        }
      } else if (isMiniBoss && (e.mType === 'swamp_hydra' || e.mType === 'swamp_scorpion_boss')) {
        coopExtra.isCh2MiniBoss = true;
        coopExtra.mbMatId = 'miniboss_mat_2';
        coopExtra.mbMatQty = randInt(1, 2);
        if (Math.random() < 0.05 * greedDropMult) {
          coopExtra.specialId = e.mType === 'swamp_hydra' ? 'hydra_venom_sac' : 'scorpion_carapace_charm';
        } else if (Math.random() < 0.04 * greedDropMult) {
          coopExtra.specialId = 'boss_reset_token';
        }
        if (Math.random() < 0.35) coopExtra.runeId = 'rune_swamp_venom';
        if (Math.random() < 0.30 * greedDropMult) {
          const cw = LootSys.createWeapon({ rarity: Math.random() < 0.35 ? 2 : 1, chapter: 2 });
          coopExtra.mobWepRar = cw.rarity;
          coopExtra.wepType = cw.weaponType;
        }
      } else if (isMiniBoss && e.mType === 'bone_dragon') {
        coopExtra.isCh3MiniBoss = true;
        coopExtra.mbMatId = 'miniboss_mat_2';
        coopExtra.mbMatQty = randInt(1, 2);
        coopExtra.oasisQty = randInt(1, 2);
        if (Math.random() < 0.04 * greedDropMult) coopExtra.specialId = 'boss_reset_token';
        if (Math.random() < 0.35) coopExtra.runeId = 'rune_desert_pierce';
        if (Math.random() < 0.30 * greedDropMult) {
          const bw = LootSys.createWeapon({ rarity: Math.random() < 0.35 ? 3 : 2, chapter: 3 });
          coopExtra.mobWepRar = bw.rarity;
          coopExtra.wepType = bw.weaponType;
        }
      } else if (isMiniBoss && e.mType === 'desert_stalker') {
        coopExtra.isCh3MiniBoss = true;
        coopExtra.mbMatId = 'miniboss_mat_2';
        coopExtra.mbMatQty = randInt(1, 2);
        if (Math.random() < 0.04 * greedDropMult) coopExtra.specialId = 'boss_reset_token';
        if (Math.random() < 0.35) coopExtra.runeId = 'rune_desert_pierce';
        if (Math.random() < 0.30 * greedDropMult) {
          const sw = LootSys.createWeapon({ rarity: Math.random() < 0.35 ? 3 : 2, chapter: 3 });
          coopExtra.mobWepRar = sw.rarity;
          coopExtra.wepType = sw.weaponType;
        }
      } else if (isChapterBoss) {
        const clientBossRoll = LootSys.rollBossDropTier(dropCh);
        coopExtra.bossTier = clientBossRoll.tier;
        if (clientBossRoll.kind === 'material') coopExtra.matId = clientBossRoll.matId;
        else if (clientBossRoll.item) coopExtra.wepType = clientBossRoll.item.weaponType;
      } else if (e.mType === 'mimic') {
        coopExtra.isTreasureChest = true;
        coopExtra.isMimicChest = true;
        coopExtra.chestQty = 2;
      } else if (!e.isBoss && Math.random() < Math.min(0.35, MOB_WEAPON_DROP_CHANCE * greedDropMult)) {
        const clientMobWep = LootSys.generateMobWeaponDrop(dropCh);
        coopExtra.mobWepRar = clientMobWep.rarity;
        coopExtra.wepType = clientMobWep.weaponType;
      }
      if (!e.isBoss && !m.isHub && typeof rollAlchemyMaterialForMob === 'function') {
        const cAlch = rollAlchemyMaterialForMob(e.mType, dropCh, !!e.isElite, greedDropMult);
        if (cAlch) coopExtra.alchMatId = cAlch;
      }
      // Quái Tinh Anh rơi 15% Hạch Tinh Mini-Boss đồng bộ cho đồng đội Co-op
      if (e.isElite && !e.isBoss && !m.isHub && typeof getMiniBossTierForChapter === 'function' && Math.random() < 0.15 * greedDropMult) {
        coopExtra.mbMatId = getMiniBossMaterialId(getMiniBossTierForChapter(dropCh));
      }
      NetMgr.emitPersonalLoot(e, expGain, goldGain, essGain, e.isBoss && !isChapterBoss && !isMiniBoss && !e.isEventBoss && e.mType !== 'mimic', furnDropItem ? furnDropItem.id : null, coopExtra);
    }

    // Quái Tinh Anh (Elite Mob) rơi 15% Hạch Tinh Mini-Boss tương ứng Chương
    if (e.isElite && !e.isBoss && !m.isHub && typeof getMiniBossTierForChapter === 'function') {
      if (Math.random() < 0.15 * greedDropMult) {
        const mbTier = getMiniBossTierForChapter(dropCh);
        this.dropMiniBossMaterial(mbTier, e.x + rand(-20, 20), e.y + rand(-20, 20));
      }
    }

    // 28 Artifact Sets On-Kill Triggers (Ch.II #1 Nọc Độc Cổ Thụ 4pc & Ch.V #2 Lõi Dung Nham 4pc!)
    const kaActor = killerActor || p;
    const kaStKill = this.getActorStats(kaActor);
    const kaAf = (kaStKill && kaStKill.artFlags) ? kaStKill.artFlags : {};
    if (kaAf.poisonSpread && (e.poison || 0) > 0) {
      const spR = 170;
      const pAmp = 1 + (kaAf.poisonDmgPct || 0) / 100;
      const pDps = Math.max(4, Math.round((kaStKill.atk || 25) * 0.30 * pAmp));
      this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: spR, life: 0.28, maxLife: 0.28, color: '#84cc16', full: true });
      const spCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(e.x, e.y, spR + 24, _gridBufAoe) : this.enemies;
      for (let si = 0; si < spCands.length; si++) {
        const ne = spCands[si];
        if (ne && ne !== e && ne.hp > 0 && dist(e.x, e.y, ne.x, ne.y) <= spR + ne.r) {
          ne.poison = Math.max(ne.poison || 0, 3.5);
          ne.poisonDmg = Math.max(ne.poisonDmg || 0, pDps);
        }
      }
      Pools.spawnFloat(e.x, e.y - 34, '☠️ LAN ĐỘC!', '#bef264', 14, 0.78, true);
    }
    if (kaAf.lavaKillExplode && !e._lavaExploded) {
      e._lavaExploded = true;
      const lR = 150;
      this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: lR, life: 0.30, maxLife: 0.30, color: '#f97316', full: true });
      if (NetMgr.isHost()) NetMgr.emitVfxAoe(e.x, e.y, lR, '#f97316');
      Pools.spawnFloat(e.x, e.y - 38, '🌋 NỔ DUNG NHAM!', '#fb923c', 15, 0.85, true);
      const lCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(e.x, e.y, lR + 24, _gridBufAoe) : this.enemies;
      for (let li = 0; li < lCands.length; li++) {
        const ne = lCands[li];
        if (ne && ne !== e && ne.hp > 0 && dist(e.x, e.y, ne.x, ne.y) <= lR + ne.r) {
          this.hitEnemy(ne, 1.35, 'burn', kaStKill.atk, false, 1.0, kaActor, 0, true);
        }
      }
    }

    // Artifact Domain Wave Progression
    if (m.isDomain && this.domainState) {
      this.checkDomainWaveProgress();
    }

    if (isMiniBoss && e.mType === 'goblin_warlord') {
      // CUSTOM LOOT TABLE: Thủ Lĩnh Goblin Bạo Chúa
      // 1) 100% rơi 1–2x miniboss_mat_1 (Huy Hiệu Chiến Tướng Goblin)
      const emblemQty = randInt(1, 2);
      for (let q = 0; q < emblemQty; q++) {
        this.safeMaterialDrop(e.x + rand(-28, 28), e.y + rand(-24, 24), 'miniboss_mat_1', 150, 15);
      }
      SFX.play('loot', 4);
      UI.toast(`🛡️ Hạ Thủ Lĩnh Goblin Bạo Chúa! Rơi ${emblemQty}x [Huy Hiệu Chiến Tướng Goblin]!`, 'text-emerald-300');
      // 2) 6% Bùa Tham Lam Goblin (Gold Light Beam + Gold Float)
      if (Math.random() < 0.06 * greedDropMult) {
        this.safeMaterialDrop(e.x - 24, e.y - 12, 'goblin_greed_charm', 180, 16);
        SFX.play('lvl');
        Pools.spawnFloat(e.x, e.y - 54, '🪙 RƠI BÙA THAM LAM GOBLIN!', '#facc15', 19, 1.6, true);
        UI.toast('🌟 CỰC HIẾM (6%)! Thủ Lĩnh Goblin rơi [🪙 Bùa Tham Lam Goblin] (+40% Vàng & +25% Rơi Đồ 15p)!', 'text-amber-300');
      }
      // 3) 4% Lệnh Bài Tái Chiến (Red Light Beam + Red Float)
      if (Math.random() < 0.04 * greedDropMult) {
        this.safeMaterialDrop(e.x + 24, e.y - 12, 'boss_reset_token', 180, 16);
        SFX.play('lvl');
        Pools.spawnFloat(e.x, e.y - 74, '⏳ RƠI LỆNH BÀI TÁI CHIẾN!', '#f43f5e', 19, 1.6, true);
        UI.toast('🔥 SIÊU HIẾM (4%)! Thủ Lĩnh Goblin rơi [⏳ Lệnh Bài Tái Chiến] (Xóa CD Boss ngay)!', 'text-rose-300');
      }
      // 4) 30% extra Uncommon (1) / Rare (2) +0 Weapon (0% Mythic)
      if (Math.random() < 0.30 * greedDropMult) {
        const wRar = Math.random() < 0.35 ? 2 : 1;
        const wItem = LootSys.createWeapon({ rarity: wRar, chapter: 1 });
        this.safeLootDrop(e.x + rand(-24, 24), e.y + 18, wItem, 130);
        SFX.play('loot', wRar);
      }
      // 5) 35% rơi Ấn Cuồng Bạo Goblin
      if (Math.random() < 0.35) {
        const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef('rune_goblin_fury') : null;
        this.safeRuneDrop(e.x + rand(-22, 22), e.y - 18, 'rune_goblin_fury', 160, 15);
        SFX.play('lvl');
        if (rDef) {
          Pools.spawnFloat(e.x, e.y - 86, `${rDef.icon} RƠI ${rDef.name.toUpperCase()}!`, rDef.color, 18, 1.5, true);
          UI.toast(`💎 RƠI ẤN VŨ KHÍ (35%)! [${rDef.icon} ${rDef.name}] (Khảm tại Lò Rèn)!`, 'text-orange-300');
        }
      }
      // Unlock Goblin Camp Palisades (or Multi-Floor F1 Exit Portal to Floor 2!)
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;
      if ((this.isEntityCurrentFloorBoss(e) || e.isFloorSubBoss) && this.dungeon && this.dungeonState) {
        this.unlockFloorAfterBossDefeat(e);
        Account.gold += 450;
        Account.addPotion('potion_hp', 2, 99);
        UI.toast('🎉 Giải cứu thành công! +450🪙 +2 Bình Máu — Cổng sang Tầng 2/3: Phế Tích Đội Tuần Tra đã mở!', 'text-emerald-300');
      } else {
        if (this.dungeon && this.dungeonState) {
          this.dungeonState.goblinCampState = 'defeated';
          if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        }
        Account.setBossRespawn('goblin_warlord', MINIBOSS_RESPAWN_MS);
        this.bossWaitingRespawn.goblin_warlord = true;
        UI.toast('🥁 Hàng cọc gỗ Doanh Trại đã mở! Thủ Lĩnh Goblin sẽ hồi sinh sau 10 phút.', 'text-orange-300');
      }
      if (typeof STORY_CH1 !== 'undefined' && Account.advanceCh1Step) {
        Account.advanceCh1Step(5);
        if (!Account.hasSeenScene('ch1_goblin_clear') && UI.openCutscene) {
          UI.openCutscene('ch1_goblin_clear', {
            title: 'Hồi IV • Mật Thư Dấu Sáp Đỏ & Bí Mật Ma Thạch',
            advanceToStep: 5,
            onComplete: () => UI.toast('📜 Bước qua Cổng Tầng 2/3 tiếp tục truy kích quân đoàn Ma Vương!', 'text-amber-300')
          });
        }
        if (NetMgr.isHost() && NetMgr.emitStorySync) {
          NetMgr.emitStorySync('ch1_goblin_clear', 5, 'Hồi IV • Mật Thư Dấu Sáp Đỏ & Bí Mật Ma Thạch');
        }
      }
      return;
    } else if (isMiniBoss && e.mType === 'slime_matriarch') {
      // Floor 2/3 Sub-Boss: Mẫu Thể Slime Tím (Corrosive Slime Matriarch)
      const matQty = randInt(1, 2);
      for (let q = 0; q < matQty; q++) {
        this.safeMaterialDrop(e.x + rand(-26, 26), e.y + rand(-22, 22), 'miniboss_mat_1', 150, 15);
      }
      const wItem = LootSys.createWeapon({ rarity: Math.random() < 0.45 ? 2 : 1, chapter: 1 });
      this.safeLootDrop(e.x + rand(-20, 20), e.y + 18, wItem, 130);
      Account.gold += 550;
      Account.progress.bossKills++;
      if (this.activeBoss === e) this.activeBoss = null;
      if (this.dungeon && this.dungeonState) {
        this.unlockFloorAfterBossDefeat(e);
      }
      UI.toast('🎉 Hạ Mẫu Thể Slime Tím! +550🪙 — Cổng sang Tầng 3/3: Thung Lũng Vương Miện đã mở!', 'text-purple-300');
      return;
    } else if (isMiniBoss && (e.mType === 'swamp_hydra' || e.mType === 'swamp_scorpion_boss')) {
      const isHydra = e.mType === 'swamp_hydra';
      const coreQty = randInt(1, 2);
      for (let q = 0; q < coreQty; q++) {
        this.safeMaterialDrop(e.x + rand(-28, 28), e.y + rand(-24, 24), 'miniboss_mat_2', 150, 15);
      }
      SFX.play('loot', 4);
      UI.toast(`${isHydra ? '🐍 Hạ Mãng Xà 5 Đầu!' : '🦂 Hạ Bọ Cạp Chúa Đầm Lầy!'} Rơi ${coreQty}x [Hạch Tinh Song Độc]!`, 'text-emerald-300');
      if (Math.random() < 0.05 * greedDropMult) {
        const spId = isHydra ? 'hydra_venom_sac' : 'scorpion_carapace_charm';
        const spDef = SPECIAL_ITEMS[spId];
        this.safeMaterialDrop(e.x - 24, e.y - 12, spId, 180, 16);
        SFX.play('lvl');
        Pools.spawnFloat(e.x, e.y - 54, `${spDef.icon} RƠI ${spDef.name.toUpperCase()}!`, spDef.color, 19, 1.6, true);
        UI.toast(`🌟 CỰC HIẾM (5%)! Nhận [${spDef.icon} ${spDef.name}] (Hiệu lực 15p)!`, 'text-lime-300');
      }
      if (Math.random() < 0.04 * greedDropMult) {
        this.safeMaterialDrop(e.x + 24, e.y - 12, 'boss_reset_token', 180, 16);
        SFX.play('lvl');
        Pools.spawnFloat(e.x, e.y - 74, '⏳ RƠI LỆNH BÀI TÁI CHIẾN!', '#f43f5e', 19, 1.6, true);
        UI.toast('🔥 SIÊU HIẾM (4%)! Rơi [⏳ Lệnh Bài Tái Chiến] (Xóa CD Boss ngay)!', 'text-rose-300');
      }
      if (Math.random() < 0.30 * greedDropMult) {
        const wRar = Math.random() < 0.35 ? 2 : 1;
        const wItem = LootSys.createWeapon({ rarity: wRar, chapter: 2 });
        this.safeLootDrop(e.x + rand(-24, 24), e.y + 18, wItem, 130);
        SFX.play('loot', wRar);
      }
      if (Math.random() < 0.35) {
        const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef('rune_swamp_venom') : null;
        this.safeRuneDrop(e.x + rand(-22, 22), e.y - 18, 'rune_swamp_venom', 160, 15);
        SFX.play('lvl');
        if (rDef) {
          Pools.spawnFloat(e.x, e.y - 86, `${rDef.icon} RƠI ${rDef.name.toUpperCase()}!`, rDef.color, 18, 1.5, true);
          UI.toast(`💎 RƠI ẤN VŨ KHÍ (35%)! [${rDef.icon} ${rDef.name}] (Khảm tại Lò Rèn)!`, 'text-lime-300');
        }
      }
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;
      const bossKey = isHydra ? 'swamp_hydra' : 'swamp_scorpion_boss';
      Account.setBossRespawn(bossKey, MINIBOSS_RESPAWN_MS);
      this.bossWaitingRespawn[bossKey] = true;
      if (this.dungeon && this.dungeonState) {
        if (isHydra) this.dungeonState.hydraDenState = 'defeated';
        else this.dungeonState.scorpionDenState = 'defeated';
      }
      if (Account.breakCh2Seal) {
        const sealRes = Account.breakCh2Seal(isHydra ? 'hydra' : 'scorpion');
        if (this.dungeonState) {
          this.dungeonState.ch2Seals = {
            h: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.hydra),
            s: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.scorpion),
            u: Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : false
          };
        }
        // Root-snap green-purple celebration shockwave!
        this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 195, life: 0.42, maxLife: 0.42, color: isHydra ? '#a855f7' : '#22c55e', full: true });
        Pools.spawnHitVfx('boss_ult_shockwave', e.x, e.y, 260, 0.38, { additive: true, scaleFrom: 0.35, scaleTo: 1.3, color: '#4ade80' });
        for (let pk = 0; pk < 14; pk++) {
          const pa = (Math.PI * 2 / 14) * pk;
          Pools.spawnParticle(e.x, e.y, Math.cos(pa) * rand(110, 230), Math.sin(pa) * rand(110, 230), 0.55, pk % 2 === 0 ? '#a855f7' : '#4ade80', 4.5);
        }
        if (sealRes.newlyUnlocked) {
          this.ch2GuideTimer = 22;
          SFX.play('lvl');
          this.shake = Math.max(this.shake, 11);
          UI.toast('🌳 SONG ĐỘC PHONG ẤN ĐÃ VỠ! Cổ Thụ Ma Thần đã xuất hiện tại Bàn Thờ Chính!', 'text-emerald-300');
        } else if (sealRes.brokenNow) {
          UI.toast(`⚡ ${sealRes.count}/2 Phong ấn Cổ Thụ đã bị phá vỡ!`, 'text-lime-300');
        } else {
          UI.toast(`${isHydra ? '🐍 Mãng Xà 5 Đầu' : '🦂 Bọ Cạp Chúa'} sẽ hồi sinh sau 10 phút.`, 'text-emerald-300');
        }
      }
      if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      Account.save(false);
      return;
    } else if (isMiniBoss && e.mType === 'bone_dragon') {
      const matQty = randInt(1, 2);
      const oasisQty = randInt(1, 2);
      for (let q = 0; q < matQty; q++) {
        this.safeMaterialDrop(e.x + rand(-28, 28), e.y + rand(-24, 24), 'miniboss_mat_2', 150, 15);
      }
      for (let q = 0; q < oasisQty; q++) {
        this.safeMaterialDrop(e.x + rand(-26, 26), e.y + rand(-18, 24), 'oasis_elixir', 150, 15);
      }
      const boneGold = Math.round((650 + Account.worldTier * 220) * GOLD_DROP_MULT);
      Account.gold += boneGold;
      SFX.play('loot', 4);
      Pools.spawnFloat(e.x, e.y - 46, `+${oasisQty}💧 Cam Lộ +${matQty}💎 +${fmt(boneGold)}🪙`, '#2dd4bf', 16, 1.35, true);
      UI.toast(`🐉 Hạ Rồng Xương Sa Mạc! Rơi ${oasisQty}x [Cam Lộ Ốc Đảo], ${matQty}x [Hạch Tinh Song Độc] & +${fmt(boneGold)}🪙!`, 'text-cyan-300');
      if (Math.random() < 0.04 * greedDropMult) {
        this.safeMaterialDrop(e.x + 24, e.y - 12, 'boss_reset_token', 180, 16);
        SFX.play('lvl');
        Pools.spawnFloat(e.x, e.y - 72, '⏳ RƠI LỆNH BÀI TÁI CHIẾN!', '#f43f5e', 19, 1.6, true);
        UI.toast('🔥 SIÊU HIẾM (4%)! Rơi [⏳ Lệnh Bài Tái Chiến] (Xóa CD Boss ngay)!', 'text-rose-300');
      }
      if (Math.random() < 0.30 * greedDropMult) {
        const wRar = Math.random() < 0.35 ? 3 : 2;
        const wItem = LootSys.createWeapon({ rarity: wRar, chapter: 3 });
        this.safeLootDrop(e.x + rand(-24, 24), e.y + 18, wItem, 130);
        SFX.play('loot', wRar);
      }
      if (Math.random() < 0.35) {
        const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef('rune_desert_pierce') : null;
        this.safeRuneDrop(e.x + rand(-22, 22), e.y - 18, 'rune_desert_pierce', 160, 15);
        SFX.play('lvl');
        if (rDef) {
          Pools.spawnFloat(e.x, e.y - 86, `${rDef.icon} RƠI ${rDef.name.toUpperCase()}!`, rDef.color, 18, 1.5, true);
          UI.toast(`💎 RƠI ẤN VŨ KHÍ (35%)! [${rDef.icon} ${rDef.name}] (Khảm tại Lò Rèn)!`, 'text-amber-300');
        }
      }
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;
      if (Account.recordMiniBossDefeat) Account.recordMiniBossDefeat('bone_dragon');
      Account.setBossRespawn('bone_dragon', MINIBOSS_RESPAWN_MS);
      this.bossWaitingRespawn.bone_dragon = true;
      if (this.dungeon && this.dungeonState) {
        this.dungeonState.boneGraveyardState = 'defeated';
        if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
      UI.toast('🐉 Rồng Xương Sa Mạc sẽ hồi sinh tại Nghĩa Địa Xương sau 10 phút.', 'text-amber-300');
      Account.save(false);
      return;
    } else if (isMiniBoss && e.mType === 'desert_stalker') {
      const matQty = randInt(1, 2);
      for (let q = 0; q < matQty; q++) {
        this.safeMaterialDrop(e.x + rand(-26, 26), e.y + rand(-22, 22), 'miniboss_mat_2', 150, 15);
      }
      if (Math.random() < 0.30 * greedDropMult) {
        const wRar = Math.random() < 0.35 ? 3 : 2;
        const wItem = LootSys.createWeapon({ rarity: wRar, chapter: 3 });
        this.safeLootDrop(e.x + rand(-24, 24), e.y + 18, wItem, 130);
        SFX.play('loot', wRar);
      }
      if (Math.random() < 0.35) {
        const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef('rune_desert_pierce') : null;
        this.safeRuneDrop(e.x + rand(-22, 22), e.y - 18, 'rune_desert_pierce', 160, 15);
        SFX.play('lvl');
        if (rDef) {
          Pools.spawnFloat(e.x, e.y - 86, `${rDef.icon} RƠI ${rDef.name.toUpperCase()}!`, rDef.color, 18, 1.5, true);
          UI.toast(`💎 RƠI ẤN VŨ KHÍ (35%)! [${rDef.icon} ${rDef.name}] (Khảm tại Lò Rèn)!`, 'text-amber-300');
        }
      }
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;
      if (Account.recordMiniBossDefeat) Account.recordMiniBossDefeat('desert_stalker');
      Account.lastStalkerAmbushAt = Date.now();
      Account.setBossRespawn('desert_stalker', MINIBOSS_RESPAWN_MS);
      this.bossWaitingRespawn.desert_stalker = true;
      this.stalkerDarknessActive = false;
      this._stalkerPendingAmbush = null;
      if (this.dungeon && this.dungeonState) {
        this.dungeonState.stalkerState = 'defeated';
        if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
      UI.toast('👁️ Hạ Bóng Ma Sát Thủ Sa Mạc! Màn đêm tan biến — phục kích mới sẵn sàng sau 10 phút.', 'text-rose-300');
      Account.save(false);
      return;
    } else if (isChapterBoss) {
      // STRICT 3-TIER CHAPTER BOSS DROP (50% Tier 1 White +0 Boss Pool Weapon | 40% Tier 2 Boss Mat | 10% Tier 3 Boss Mat)
      const bossDrop = LootSys.rollBossDropTier(dropCh);
      if (bossDrop.kind === 'weapon' && bossDrop.item) {
        this.safeLootDrop(e.x + rand(-24, 24), e.y + rand(-24, 24), bossDrop.item, 120);
        SFX.play('loot', bossDrop.item.rarity);
        UI.toast(`⚔️ [Boss Cấp 1 — 50%] Hạ ${e.name}! Rơi Vũ Khí Trắng (+0): ${bossDrop.item.name}!`, 'text-slate-200');
      } else if (bossDrop.kind === 'material' && bossDrop.matId) {
        this.safeMaterialDrop(e.x + rand(-18, 18), e.y + rand(-18, 18), bossDrop.matId, 120);
        SFX.play('loot', bossDrop.tier === 3 ? 5 : 3);
        const mDef = bossDrop.matDef;
        UI.toast(`${mDef ? mDef.icon : '💎'} [Boss Cấp ${bossDrop.tier} — ${bossDrop.tier === 3 ? '10%' : '40%'}] Hạ ${e.name}! Rơi [${mDef ? mDef.name : bossDrop.matId}]!`, bossDrop.tier === 3 ? 'text-amber-300' : 'text-purple-300');
      }
    } else if (e.isBoss && !e.isEventBoss && e.mType !== 'mimic' && e.mType !== 'bloodwolf') {
      // Non-chapter bosses (Rift Guardian / Event Bosses): drop weapons / Boss Materials (not widespread Artifacts!)
      const bossDrop = LootSys.rollBossDropTier(dropCh);
      if (bossDrop.kind === 'weapon' && bossDrop.item) {
        this.safeLootDrop(e.x + rand(-24, 24), e.y + rand(-24, 24), bossDrop.item, 95);
        SFX.play('loot', bossDrop.item.rarity);
      } else if (bossDrop.kind === 'material' && bossDrop.matId) {
        this.safeMaterialDrop(e.x + rand(-20, 20), e.y + rand(-20, 20), bossDrop.matId, 95);
        SFX.play('loot', 4);
      }
    } else if (!m.isDomain && Math.random() < Math.min(0.35, MOB_WEAPON_DROP_CHANCE * greedDropMult)) {
      // STRICT NORMAL MOB WEAPON DROP (outside Artifact Domains): 10% chance, always +0, 90.05 / 6.8 / 2.5 / 0.4 / 0.2 / 0.05%
      const wep = LootSys.generateMobWeaponDrop(dropCh);
      this.safeLootDrop(e.x + rand(-20, 20), e.y + rand(-20, 20), wep, 110);
      if (wep.rarity >= 3) SFX.play('loot', wep.rarity);
      if (wep.rarity >= 5) {
        SFX.play('lvl');
        UI.toast(`🌟 KỲ TÍCH 0.05%! Quái thường vừa đánh rơi Vũ Khí ĐỎ [${wep.name}] (+0)!`, 'text-rose-300');
      } else if (wep.rarity >= 4) {
        UI.toast(`✨ HIẾM 0.2%! Quái thường rơi Vũ Khí VÀNG [${wep.name}] (+0)!`, 'text-amber-300');
      }
    }

    if (e.isBoss) {
      if (this.activeBoss === e) {
        this.activeBoss = this.enemies.find(rem => rem && rem !== e && rem.isBoss && rem.hp > 0) || null;
      }
      Account.progress.bossKills++;

      if (e.mType === 'bloodwolf') {
        Account.condensedResin = (Account.condensedResin || 0) + 1;
        const wolfRedCap = (typeof MAX_MYTHIC_DROP_CHANCE !== 'undefined') ? MAX_MYTHIC_DROP_CHANCE : 0.01;
        const wolfRar = Math.random() < wolfRedCap ? 5 : (Math.random() < 0.25 ? 4 : 3);
        const wolfWep = LootSys.createWeapon({ rarity: wolfRar, chapter: dropCh, coreChapter: wolfRar >= 5 ? dropCh : null });
        this.safeLootDrop(e.x, e.y, wolfWep, 120);
        if (wolfRar >= 5) {
          SFX.play('lvl');
          UI.toast(`🐺 🌟 KỲ TÍCH 1%! HUYẾT LANG MA VƯƠNG rơi Vũ Khí ĐỎ [${wolfWep.name}] (+0) & +1 🌙 Nhựa Cô Đặc!`, 'text-rose-400');
        } else {
          UI.toast(`🐺 Hạ gục HUYẾT LANG MA VƯƠNG! Nhận +1 🌙 Nhựa Cô Đặc (+40) & [${RARITIES[wolfRar].shortName}] ${wolfWep.name}!`, wolfRar >= 4 ? 'text-amber-300' : 'text-purple-300');
        }
        this.activeEvent = null;
        return;
      }
      if (e.mType === 'mimic') {
        const mimicGold = Math.round(1800 * GOLD_DROP_MULT);
        Account.gold += mimicGold;
        Account.condensedResin = (Account.condensedResin || 0) + 1;
        UI.toast(`🧰 Đã tiêu diệt VUA RƯƠNG QUÁI VẬT! Nhận +${fmt(mimicGold)} Vàng & +1 🌙 Nhựa Cô Đặc!`, 'text-amber-300');
        let gotMythic = false;
        for (let mi = 0; mi < 2; mi++) {
          const mDrop = LootSys.generateMimicChestItem ? LootSys.generateMimicChestItem(dropCh, this.p.id) : LootSys.generateMobWeaponDrop(dropCh);
          this.safeLootDrop(e.x + rand(-28, 28), e.y + rand(-28, 28), mDrop, 120);
          if (mDrop.rarity >= 5) {
            gotMythic = true;
            UI.toast(`🌟 KỲ TÍCH 1% MIMIC! Rơi ĐỒ ĐỎ [${mDrop.name}] (+0)!`, 'text-rose-300');
          }
        }
        if (gotMythic) SFX.play('lvl');
        this.activeEvent = null;
        return;
      }
      if (e.isEventBoss) {
        if (this.activeEvent && (!e.eventType || this.activeEvent.type === e.eventType)) this.activeEvent = null;
        return;
      }
      if (e.isRiftGuardian && this.riftState) {
        this.riftState.guardianKilled = true;
        this.checkRiftFloorClear();
        if (!this.riftState.nextPortalOpen) {
          const remMobs = this.enemies.length + Math.max(0, this.riftState.totalMobs - this.riftState.spawnedMobs);
          UI.toast(`☠️ Đã hạ Hộ Vệ Tầng! Hãy quét sạch ${remMobs} quái còn lại${!this.riftState.surpriseCleared ? ' & hoàn tất Sự Kiện Bất Ngờ' : ''} để mở Cổng!`, 'text-amber-300');
        }
        return;
      }

      if (this.dungeon && this.dungeonState) {
        this.dungeonState.bossDefeated = true;
        this.dungeonState.floorCleared = true;
        this.dungeonState.bossRitualState = 'defeated';
        if (this.dungeon.bossDoor) this.dungeon.bossDoor.arenaLocked = false;
        this.bossUlt = null;
        this.targetCamZoom = 1.0;
        if (e.mType === 'sand_sorcerer') {
          const allAct = this.getActiveActors();
          for (let ai = 0; ai < allAct.length; ai++) {
            const act = allAct[ai];
            if (!act) continue;
            act.sandstormBlind = 0;
            act.sandstormBurn = 0;
          }
          if (NetMgr.isHost() && NetMgr.emitSandstormStatus) NetMgr.emitSandstormStatus(0, 0, true);
        }
        if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }

      Account.setBossRespawn(getBossRespawnKey(m.id), BOSS_RESPAWN_MS);
      this.bossWaitingRespawn[getBossRespawnKey(m.id)] = true;
      this.bossWaitingRespawn[m.id] = true;
      this.bossReadyAutoSpawn[m.id] = false;
      const wasFirst = !Account.defeatedBossMaps[m.id];
      const nextMapId = m.nextPortal ? m.nextPortal.targetMapId : null;
      if (typeof Account.recordBossDefeat === 'function') {
        Account.recordBossDefeat(m.id);
      } else {
        Account.defeatedBossMaps[m.id] = true;
        if (nextMapId) Account.unlockedMaps[nextMapId] = true;
      }
      if (m.nextPortal) {
        if (wasFirst) UI.toast(`🔓 Xiềng xích đã vỡ! Mở khóa ${m.nextPortal.label}!`, 'text-emerald-300');
        const np = (this.dungeon && this.dungeon.nextPortalPos) ? this.dungeon.nextPortalPos : m.nextPortal;
        if (np) {
          for (let i = 0; i < 24; i++) {
            const ang = (Math.PI * 2 / 24) * i;
            Pools.spawnParticle(np.x, np.y, Math.cos(ang) * rand(90, 220), Math.sin(ang) * rand(90, 220), 0.75, '#34d399', 5);
          }
          this.slashArcs.push({ x: np.x, y: np.y, angle: 0, r: 140, life: 0.45, maxLife: 0.45, color: '#34d399', full: true });
        }
      } else if (m.id === MAX_CHAPTER_ID && Account.worldTier === Account.maxWorldTier && Account.maxWorldTier < 10) {
        Account.maxWorldTier++;
        UI.toast(`🌌 ĐÃ CHINH PHỤC VỰC HƯ KHÔNG! MỞ KHÓA WORLD TIER ${Account.maxWorldTier}!`, 'text-fuchsia-300');
      }
      if (NetMgr.isHost() && typeof NetMgr.emitBossDefeated === 'function') {
        NetMgr.emitBossDefeated(m.id, e.name, nextMapId);
      }
      if (m.id === 1 && typeof STORY_CH1 !== 'undefined' && Account.advanceCh1Step) {
        Account.advanceCh1Step(6);
        if (!Account.hasSeenScene('ch1_slime_clear') && UI.openCutscene) {
          UI.openCutscene('ch1_slime_clear', {
            title: 'Hồi V • Hạt Nhân Đêm Đen & Mầm Tội Lỗi',
            advanceToStep: 6,
            onComplete: () => {
              if (Game.syncStoryNpcVisibility) Game.syncStoryNpcVisibility();
              UI.toast('📜 Quay về Thành Phố Aetheria báo cáo Đội Trưởng Tùng & Bé Mây!', 'text-amber-300');
            }
          });
        }
        if (NetMgr.isHost() && NetMgr.emitStorySync) {
          NetMgr.emitStorySync('ch1_slime_clear', 6, 'Hồi V • Hạt Nhân Đêm Đen & Mầm Tội Lỗi');
        }
      }
      Account.checkAchievements();
      Account.save(false);
    }
    if (m.isRift && this.riftState) this.checkRiftFloorClear();
    Account.checkAchievements();
  },

  gainExp(hd, amt) {
    hd.exp += amt;
    hd.expNext = (typeof getHeroExpNext === 'function')
      ? getHeroExpNext(hd.level)
      : Math.round(200 * Math.pow(1.16, Math.max(0, (hd.level || 1) - 1)));
    let leveled = false;
    while (hd.exp >= hd.expNext) {
      hd.exp -= hd.expNext;
      hd.level++;
      hd.expNext = (typeof getHeroExpNext === 'function')
        ? getHeroExpNext(hd.level)
        : Math.round(200 * Math.pow(1.16, Math.max(0, hd.level - 1)));
      const spGain = (hd.level % 5 === 0) ? 2 : 1;
      hd.skillPoints = (hd.skillPoints || 0) + spGain;
      leveled = true;
      Account.computeHeroStats(hd.id);
      if (this.p && this.p.id === hd.id) {
        this.p.maxHp = hd.stats.maxHp;
        this.p.hp = Math.min(this.p.hp, hd.stats.maxHp);
        this.p.maxMp = hd.stats.maxMp;
        this.p.mp = Math.min(this.p.mp || 0, hd.stats.maxMp);
        this.p.stats = hd.stats;
        this.slashArcs.push({ x: this.p.x, y: this.p.y, angle: 0, r: 96, life: 0.42, maxLife: 0.42, color: '#fde047', full: true });
      }
      SFX.play('lvl');
      if (this.p) {
        Pools.spawnFloat(this.p.x, this.playerFloatY(this.p, 42), `LÊN CẤP ${hd.level}! (+${spGain} ✨)`, '#fde047', 22, 1.15, true);
      }
    }
    if (leveled) {
      if (typeof NetMgr !== 'undefined' && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
      if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    }
  },

  hitPlayer(raw) {
    return this.damageActor(this.p, raw);
  },

  /** Stackable player poison helper (max 5 stacks); Hydra Venom Charm grants 50% env/venom poison resistance! */
  applyPlayerPoison(actor, stacks = 1, dur = 4.0, basePct = 0.020) {
    if (!actor || actor.downed) return;
    const st = this.getActorStats(actor);
    const hasHydraRes = !!(st && st.hasHydraVenom);
    const addStacks = Math.max(1, Math.round(stacks));
    actor.poisonStacks = Math.min(5, (actor.poisonStacks || 0) + addStacks);
    const resDur = dur * (hasHydraRes ? 0.65 : 1.0);
    actor.poisoned = Math.max(actor.poisoned || 0, resDur);
    actor.poisonPct = Math.max(actor.poisonPct || 0.016, basePct);
    if (actor === this.p && Math.random() < 0.45) {
      Pools.spawnFloat(actor.x, this.playerFloatY(actor, 38), `☠️ ĐỘC x${actor.poisonStacks}/5${hasHydraRes ? ' (-50%)' : ''}`, '#a3e635', 13, 0.72, false);
    }
  },

  applyPlayerBleed(actor, dur = 4.0, dmgPerSec = 18) {
    if (!actor || actor.downed || NetMgr.isClient()) return;
    actor.playerBleed = Math.max(actor.playerBleed || 0, dur);
    actor.playerBleedDmg = Math.max(actor.playerBleedDmg || 0, Math.max(6, Math.round(dmgPerSec)));
    if (actor === this.p) {
      Pools.spawnFloat(actor.x, this.playerFloatY(actor, 40), `🩸 XUẤT HUYẾT (${dur.toFixed(1)}s)!`, '#f43f5e', 14, 0.85, true);
    }
  },

  damageActor(actor, rawDmg, forceBypassIFrame = false, armorPen = 0, opts = null) {
    if (!actor || actor.downed || this.currentMap.isHub || this.bossCutscene) return;
    if (!forceBypassIFrame && (actor.iFrame || 0) > 0) return;
    const isTrueDmg = !!(opts && opts.trueDmg);
    const isLocal = actor === this.p;
    const heroId = this.getActorHeroId(actor);
    const st = this.getActorStats(actor);
    const af = st.artFlags || {};
    const pactVuln = (isLocal && Account.devilPact && Account.devilPact.id === 'berserk_pact' && Account.devilPact.rem > 0) ? 1.4 : 1.0;

    // Ch.III #2 Bóng Ma Cát Bụi (4pc): +18% Evade Chance + Áo Choàng Ảo Ảnh (+15% Né)
    const evadeTotal = (af.evadePct || 0) + (st.evasionPct || 0);
    if (!forceBypassIFrame && !isTrueDmg && evadeTotal > 0 && Math.random() * 100 < evadeTotal) {
      if (isLocal || !NetMgr.isClient()) {
        Pools.spawnFloat(actor.x, this.playerFloatY(actor, 34), '💨 NÉ TRÁNH!', '#fde047', 15, 0.78, true);
      }
      return;
    }

    // Ragnar E Branch B Taunt Aura reduces damage taken by nearby Co-op allies by 20%
    let tauntScale = 1.0;
    const TAUNT_SQ = 340 * 340;
    if (this.p && this.p !== actor && !this.p.downed && this.p.buffs && this.p.buffs.tauntAura > 0 && distSq(this.p.x, this.p.y, actor.x, actor.y) < TAUNT_SQ) {
      tauntScale = 0.80;
    } else if (this.coopPlayers.size > 0) {
      for (const r of this.coopPlayers.values()) {
        if (r && r !== actor && !r.downed && r.buffs && r.buffs.tauntAura > 0 && distSq(r.x, r.y, actor.x, actor.y) < TAUNT_SQ) {
          tauntScale = 0.80; break;
        }
      }
    }
    const necroDrScale = (actor.buffs && actor.buffs.necroDR > 0) ? 0.75 : 1.0;
    // Ch.II #2 Giáp Mai Đầm Lầy (4pc: -16%) & Ch.VI #2 Giáp Băng Vĩnh Cửu (2pc: -12%)
    const artDrScale = af.dmgReductionPct > 0 ? Math.max(0.4, 1 - af.dmgReductionPct / 100) : 1.0;

    let dmg = 0;
    let preShieldDmg = 0;
    if (isTrueDmg) {
      dmg = Math.max(1, Math.round(rawDmg));
    } else {
      const armMult = (actor.playerArmorBreak || 0) > 0 ? 0.65 : 1.0;
      const effArmor = (st.def || 10) * 1.45 * armMult * Math.max(0, 1 - Math.max(0, armorPen || 0));
      dmg = Math.max(1, Math.round(rawDmg * pactVuln * tauntScale * necroDrScale * artDrScale * (100 / (100 + effArmor)) * (heroId === 'kael' ? 0.88 : 1)));
      preShieldDmg = dmg;
      const prevShield = actor.shield || 0;
      if (actor.shield > 0) {
        const ab = Math.min(actor.shield, dmg);
        actor.shield -= ab;
        if (actor.shield <= 0) { actor.shield = 0; actor.shieldTimer = 0; }
        dmg -= ab;
        // Ragnar E Branch B Shield Reflect (115% ATK fire-blood shockwave + Bleed)
        if (actor.buffs && actor.buffs.ragnarShield > 0 && actor.buffs.ragnarReflect && (actor.reflectCd || 0) <= 0) {
          actor.reflectCd = 0.65;
          this.aoe(actor.x, actor.y, 165, 1.15, '#f97316', 'bleed', 45, true, st.atk, actor);
        }
        if (prevShield > 0 && actor.shield <= 0 && actor.holyShieldExplode) {
          actor.holyShieldExplode = false;
          this.aoe(actor.x, actor.y, 175, 2.2, '#60a5fa', 'stun', 80, true, st.atk, actor);
        }
        if (prevShield > 0 && actor.shield <= 0 && actor.buffs && actor.buffs.ragnarAwakened) {
          actor.buffs.ragnarAwakened = false;
          this.aoe(actor.x, actor.y, 190, 1.2, '#fb923c', 'stun', 85, true, st.atk, actor);
        }
      }
      if (actor.buffs && actor.buffs.crystalArmor > 0 && dmg > 0) {
        this.aoe(actor.x, actor.y, 120, 0.7, '#7dd3fc', 'freeze', 0, false, st.atk, actor);
      }
    }
    // Bùa Giáp Xác Bọ Cạp (15p): Phản Độc mạnh vào kẻ tấn công xung quanh khi trúng đòn!
    if (st.hasScorpionCarapace && preShieldDmg > 0 && (actor.scorpReflectCd || 0) <= 0 && !NetMgr.isClient()) {
      actor.scorpReflectCd = 0.65;
      const scRefDmg = Math.max(6, Math.round((st.def || 12) * 0.85 + preShieldDmg * 0.25));
      const scCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(actor.x, actor.y, 195, _gridBufAoe) : this.enemies;
      let scHit = false;
      for (let si = 0; si < scCands.length; si++) {
        const ne = scCands[si];
        if (!ne || ne.hp <= 0) continue;
        const sr = 185 + ne.r;
        if (distSq(actor.x, actor.y, ne.x, ne.y) > sr * sr) continue;
        ne.hp -= scRefDmg;
        ne.hitFlash = 0.10;
        ne.poison = Math.max(ne.poison || 0, 4.0);
        ne.poisonDmg = Math.max(ne.poisonDmg || 0, Math.max(6, Math.round((st.atk || 25) * 0.42)));
        Pools.spawnFloat(ne.x, ne.y - 26, `🦂${fmt(scRefDmg)}`, '#c084fc', 14, 0.75, false, { targetId: ne.id, dmg: scRefDmg, prefix: '🦂' });
        scHit = true;
        if (ne.hp <= 0) this.killEnemy(ne, actor);
      }
      if (scHit) this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 105, life: 0.22, maxLife: 0.22, color: '#a855f7', full: true });
    }

    // Ch.V #3 Chiến Giáp Hắc Diện (4pc): Reflect 35% taken damage + 65% DEF as true damage back to nearby attackers!
    if (af.reflectDmgPct > 0 && preShieldDmg > 0 && (actor.artReflectCd || 0) <= 0 && !NetMgr.isClient()) {
      actor.artReflectCd = 0.35;
      const refDmg = Math.max(4, Math.round(preShieldDmg * (af.reflectDmgPct / 100) + (st.def || 10) * 0.65));
      const rCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(actor.x, actor.y, 185, _gridBufAoe) : this.enemies;
      let hitAnyRef = false;
      for (let ri = 0; ri < rCands.length; ri++) {
        const ne = rCands[ri];
        if (!ne || ne.hp <= 0) continue;
        const rr = 175 + ne.r;
        if (distSq(actor.x, actor.y, ne.x, ne.y) > rr * rr) continue;
        ne.hp -= refDmg;
        ne.hitFlash = 0.1;
        Pools.spawnFloat(ne.x, ne.y - 24, `🪨${fmt(refDmg)}`, '#f87171', 14, 0.7, false, { targetId: ne.id, dmg: refDmg, prefix: '🪨' });
        hitAnyRef = true;
        if (ne.hp <= 0) this.killEnemy(ne, actor);
      }
      if (hitAnyRef) this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 95, life: 0.22, maxLife: 0.22, color: '#dc2626', full: true });
    }

    if (dmg > 0) {
      if (actor.buffs && actor.buffs.undying > 0) {
        actor.hp = Math.max(1, actor.hp - dmg);
      } else {
        actor.hp -= dmg;
      }
      actor.hitFlash = 0.14;
      if (isLocal) {
        this.shake = Math.max(this.shake, 6);
        Pools.spawnFloat(actor.x, this.playerFloatY(actor, 30), '-' + fmt(dmg), '#f87171', 16, 0.72, false, { targetId: 'p_' + this.getActorId(actor), dmg, prefix: '-' });
      } else if (NetMgr.isHost()) {
        NetMgr.emitDmgPopup(actor.x, actor.y - 24, dmg, false, '#f87171', this.getActorId(actor));
      }
    }

    if (actor.hp <= 0) {
      // Ch.VII #4 Bất Hoại Vô Cực (4pc): Revive ONCE per match on lethal blow (65% Max HP + 2.5s invuln + knockback!)
      if (af.reviveOnce && !actor.artReviveUsed) {
        actor.artReviveUsed = true;
        const maxHpRev = st.maxHp || actor.maxHp || 200;
        actor.hp = Math.max(1, Math.round(maxHpRev * 0.65));
        actor.iFrame = Math.max(actor.iFrame || 0, 2.5);
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: 210, life: 0.45, maxLife: 0.45, color: '#d946ef', full: true });
        if (NetMgr.isHost()) NetMgr.emitVfxAoe(actor.x, actor.y, 210, '#d946ef');
        Pools.spawnFloat(actor.x, this.playerFloatY(actor, 44), '👑 BẤT HOẠI HỒI SINH!', '#f0abfc', 18, 1.3, true);
        if (isLocal) {
          SFX.play('lvl');
          UI.toast('👑 BẤT HOẠI VÔ CỰC kích hoạt! Hồi sinh 65% HP & bất tử 2.5s!', 'text-fuchsia-300');
        }
        if (!NetMgr.isClient()) {
          const REV_KB_SQ = 220 * 220;
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const ne = this.enemies[ei];
            if (!ne || ne.hp <= 0 || ne.isBoss) continue;
            if (distSq(actor.x, actor.y, ne.x, ne.y) < REV_KB_SQ) {
              const ka = Math.atan2(ne.y - actor.y, ne.x - actor.x);
              const moved = this.moveEntityInWorld ? this.moveEntityInWorld(ne.x, ne.y, ne.x + Math.cos(ka) * 140, ne.y + Math.sin(ka) * 140, ne.r) : { x: ne.x + Math.cos(ka) * 140, y: ne.y + Math.sin(ka) * 140 };
              ne.x = moved.x; ne.y = moved.y;
            }
          }
        }
        return;
      }
      if (NetMgr.isCoop()) {
        actor.hp = 0;
        if (!actor.downed) {
          actor.downed = true; actor.downedTimer = 25; actor.reviveProg = 0;
          if (isLocal) {
            UI.toast('🩸 Bạn bị TRỌNG THƯƠNG! Bò lại gần đồng đội để họ giữ [F] cứu (25s)!', 'text-rose-400');
            NetMgr.sendChat('🆘 Cứu tôi!');
          } else {
            UI.toast(`🩸 Đồng đội ${actor.name} bị TRỌNG THƯƠNG! Lại gần giữ [F] cứu (25s)!`, 'text-rose-400');
            if (NetMgr.isHost()) NetMgr.emitDowned(actor.id, actor.name);
          }
        }
        return;
      }
      if (isLocal) {
        actor.hp = 0; Input.keys = {}; Input.atk = false;
        this.resetActiveBossEncounterOnWipe();
        this.state = 'DEAD';
        this._deadFrameRendered = false;
        const cfBtn = document.getElementById('btnRespawnCampfire');
        if (cfBtn) {
          const canDomainGate = !!(this.currentMap && this.currentMap.isDomain && this.suspendedMazeState);
          cfBtn.classList.toggle('hidden', !this.mazeCheckpoint && !canDomainGate);
          if (canDomainGate) cfBtn.textContent = '🚪 Hồi Sinh Trước Cổng Mê Cung';
          else if (this.mazeCheckpoint) cfBtn.textContent = '🔥 Hồi Sinh Tại Lửa Trại Mê Cung';
        }
        document.getElementById('deathOverlay').classList.remove('hidden');
        Account.save(false);
      }
    }
  },

  /* ==================== CO-OP HOST-AUTHORITATIVE ENGINE HELPERS ==================== */
  getCoopScaling() {
    if (NetMgr.isClient()) {
      const rp = typeof NetInterpolator !== 'undefined' ? NetInterpolator.getRemotePlayers() : null;
      let alive = 0;
      if (rp && rp.size > 0) {
        for (const x of rp.values()) if (!x.downed) alive++;
      } else {
        alive = 1;
      }
      return SyncProtocol.getScaling(Math.max(1, alive));
    }
    if (!NetMgr.isHost()) return SyncProtocol.getScaling(1);
    let alive = (this.p && !this.p.downed) ? 1 : 0;
    for (const cp of this.coopPlayers.values()) if (!cp.downed) alive++;
    return SyncProtocol.getScaling(Math.max(1, alive));
  },

  spawnCoopClientHero(peerObj) {
    const m = this.currentMap;
    const hDef = getHeroDef(peerObj.heroId);
    const maxHp = Math.max(100, peerObj.maxHp || Math.round(hDef.base.hp + (peerObj.lv - 1) * 28 + (peerObj.cp || 200) * 0.15));
    const maxMp = peerObj.maxMp || hDef.base.mp || 120;
    const atk = Math.max(12, peerObj.atk || Math.round(hDef.base.atk + (peerObj.lv - 1) * 4.5 + (peerObj.cp || 200) * 0.04));
    const spd = Math.max(140, peerObj.moveSpd || peerObj.spd || (hDef.base.spd + 20));
    const atkSpd = Math.max(0.7, peerObj.atkSpd || hDef.base.atkSpd || 1.7);
    const skillLevels = { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0, ...(peerObj.skillLevels || {}) };
    const skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null, ...(peerObj.skillBranches || {}) };
    const dashMod = (typeof SkillTreeSys !== 'undefined') ? SkillTreeSys.getSkillMods(peerObj.heroId, skillLevels, skillBranches, 'DASH') : { maxCharges: 1 };
    const rpObj = peerObj.rpId && RED_WEAPON_PASSIVES[peerObj.rpId]
      ? { ...RED_WEAPON_PASSIVES[peerObj.rpId], power: peerObj.rpPow || 1.0 }
      : null;
    const peerRune = peerObj.wepRune || '';
    const peerRuneDef = (peerRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(peerRune) : null;
    const peerRunePen = peerObj.weaponArmorPenPct ?? (peerRuneDef && peerRuneDef.armorPenPct ? peerRuneDef.armorPenPct : 0);
    const st = {
      atk, def: peerObj.def || hDef.base.def || 10, maxHp, maxMp, mpRegen: peerObj.mpRegen || 6.8,
      crit: peerObj.critRate ?? 14, critDmg: peerObj.critDmg ?? 170, atkSpd, skillDmg: peerObj.skillDmg || 0,
      wepThemePoison: peerObj.wepThemePoison || 0, redPassive: rpObj, socketRune: peerRune || null, weaponArmorPenPct: peerRunePen, cdr: peerObj.cdr || 0,
      spd, ranged: peerObj.ranged !== undefined ? !!peerObj.ranged : !!hDef.ranged,
      range: peerObj.range || hDef.range || 105, weaponShape: peerObj.weaponShape || hDef.weaponShape || 'arc',
      weaponType: peerObj.weaponType || hDef.weaponType, lifesteal: peerObj.lifesteal || 0,
      sets: peerObj.sets || {}
    };
    const spawnEnt = (this.dungeon && typeof DungeonGen !== 'undefined')
      ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, m.spawn.x + rand(-42, 42), m.spawn.y + rand(-42, 42), 18, this.dungeon.entRoom)
      : { x: m.spawn.x + rand(-48, 48), y: m.spawn.y + rand(-48, 48) };
    this.coopPlayers.set(peerObj.id, {
      id: peerObj.id, peerId: peerObj.id, name: peerObj.name, heroId: peerObj.heroId, isRemote: true,
      x: spawnEnt.x, y: spawnEnt.y, lastSafeX: spawnEnt.x, lastSafeY: spawnEnt.y, vx: 0, vy: 0, r: 18,
      facing: 1, dir: 'down', aimAngle: 0, moving: false,
      hp: maxHp, maxHp, mp: maxMp, maxMp, shield: 0,
      atk, spd, atkSpd, ranged: st.ranged, range: st.range, weaponShape: st.weaponShape,
      stats: st,
      weapon: { id: peerObj.weaponId || '', type: st.weaponType, rarity: peerObj.weaponRarity || 1, customSprite: peerObj.weaponSprite || '', uniqueEffect: peerObj.wu || null, redPassive: rpObj, socketRune: peerRune || null },
      atkCd: 0, attackCd: 0, comboStep: 0, atkCount: 0, combo: 0, comboTimer: 0, qiStacks: 0, qiTimer: 0,
      skillCds: [0, 0, 0], cd: { Q: 0, E: 0, R: 0 },
      dashCd: 0, dashT: 0, dashCharges: dashMod.maxCharges || 1, dashMaxCharges: dashMod.maxCharges || 1, dashChargeTimer: 0, dashTrailT: 0,
      swing: 0, swingTimer: 0, isAttacking: false, iFrame: 1.0, hitFlash: 0,
      eReactivateTimer: 0, primed4thShot: false,
      downed: false, downedTimer: 0, reviveProg: 0,
      weaponType: st.weaponType, weaponRarity: peerObj.weaponRarity || 1, weaponSprite: peerObj.weaponSprite || '',
      skillLevels, skillBranches,
      buffs: {
        atk: 0, crit: 0, ls: 0, spd: 0, whirl: 0, mist: 0, bulletTime: 0, bulletTick: 0,
        skelFrenzy: 0, bloodRush: 0, stealthCrit: 0, vesperEResetWin: 0, undying: 0, crystalArmor: 0, dragonForm: 0,
        sylvanSwift: 0, tauntAura: 0, holyShield: 0, resonance: 0,
        necroEmpowered: 0, necroDR: 0, necroPulseTick: 0, necroDmgBonus: 0.35, necroSpdBonus: 0.25, necroSplash: false, necroAwakened: false,
        ragnarShield: 0, ragnarReflect: false, ragnarAwakened: false,
        bloodThirst: 0, bloodThirstLs: 0, bloodThirstSpdBonus: 0.20, bloodThirstHaste: 0, bloodThirstAwakened: false,
        dragonSoul: 0, dragonSoulMult: 1.20, dragonSoulHaste: 0, dragonSoulAwakened: false,
        sylvanFieldSpd: 0
      },
      rooted: 0, slowed: 0, stunned: 0, poisoned: 0,
      ghosts: []
    });
  },

  updateCoopClientHeroStats(peerObj) {
    const cp = this.coopPlayers.get(peerObj.id);
    if (!cp) return;
    const hDef = getHeroDef(peerObj.heroId);
    const newMax = Math.max(100, peerObj.maxHp || Math.round(hDef.base.hp + (peerObj.lv - 1) * 28 + (peerObj.cp || 200) * 0.15));
    cp.name = peerObj.name || cp.name;
    cp.heroId = peerObj.heroId || cp.heroId;
    cp.maxHp = newMax;
    cp.maxMp = peerObj.maxMp || cp.maxMp || 120;
    // Giữ nguyên HP/MP hiện tại khi đồng đội lên cấp hoặc đổi chỉ số (chỉ chặn trần nếu vượt max mới)
    if (!cp.downed) cp.hp = Math.min(newMax, Math.max(1, cp.hp));
    cp.mp = Math.min(cp.maxMp, cp.mp || 0);
    cp.atk = Math.max(12, peerObj.atk || Math.round(hDef.base.atk + (peerObj.lv - 1) * 4.5 + (peerObj.cp || 200) * 0.04));
    cp.spd = Math.max(140, peerObj.moveSpd || peerObj.spd || (hDef.base.spd + 20));
    cp.atkSpd = Math.max(0.7, peerObj.atkSpd || cp.atkSpd || 1.7);
    cp.ranged = peerObj.ranged !== undefined ? !!peerObj.ranged : cp.ranged;
    cp.range = peerObj.range || cp.range || 105;
    cp.weaponShape = peerObj.weaponShape || cp.weaponShape || 'arc';
    cp.weaponType = peerObj.weaponType || hDef.weaponType;
    cp.weaponRarity = peerObj.weaponRarity ?? cp.weaponRarity;
    cp.weaponSprite = peerObj.weaponSprite ?? cp.weaponSprite;
    if (peerObj.skillLevels) cp.skillLevels = { ...peerObj.skillLevels };
    if (peerObj.skillBranches) cp.skillBranches = { ...peerObj.skillBranches };
    const dashMod = (typeof SkillTreeSys !== 'undefined') ? SkillTreeSys.getSkillMods(cp.heroId, cp.skillLevels, cp.skillBranches, 'DASH') : { maxCharges: 1 };
    cp.dashMaxCharges = dashMod.maxCharges || 1;
    cp.dashCharges = Math.min(cp.dashMaxCharges, cp.dashCharges ?? cp.dashMaxCharges);
    const rpObj = peerObj.rpId && RED_WEAPON_PASSIVES[peerObj.rpId]
      ? { ...RED_WEAPON_PASSIVES[peerObj.rpId], power: peerObj.rpPow || 1.0 }
      : null;
    const peerRune = peerObj.wepRune ?? (cp.stats && cp.stats.socketRune) ?? '';
    const peerRuneDef = (peerRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(peerRune) : null;
    const peerRunePen = peerObj.weaponArmorPenPct ?? (peerRuneDef && peerRuneDef.armorPenPct ? peerRuneDef.armorPenPct : ((cp.stats && cp.stats.weaponArmorPenPct) || 0));
    cp.weapon = { id: peerObj.weaponId || (cp.weapon && cp.weapon.id) || '', type: cp.weaponType, rarity: cp.weaponRarity, customSprite: cp.weaponSprite, uniqueEffect: peerObj.wu || null, redPassive: rpObj, socketRune: peerRune || null };
    cp.stats = {
      atk: cp.atk, def: peerObj.def || (cp.stats && cp.stats.def) || 10,
      maxHp: newMax, maxMp: cp.maxMp, mpRegen: peerObj.mpRegen || 6.8,
      crit: peerObj.critRate ?? (cp.stats && cp.stats.crit) ?? 14,
      critDmg: peerObj.critDmg ?? (cp.stats && cp.stats.critDmg) ?? 170,
      atkSpd: cp.atkSpd, skillDmg: peerObj.skillDmg ?? (cp.stats && cp.stats.skillDmg) ?? 0,
      wepThemePoison: peerObj.wepThemePoison ?? 0, redPassive: rpObj, socketRune: peerRune || null, weaponArmorPenPct: peerRunePen,
      cdr: peerObj.cdr ?? (cp.stats && cp.stats.cdr) ?? 0,
      spd: cp.spd, ranged: cp.ranged, range: cp.range, weaponShape: cp.weaponShape, weaponType: cp.weaponType,
      lifesteal: peerObj.lifesteal ?? (cp.stats && cp.stats.lifesteal) ?? 0,
      sets: peerObj.sets || (cp.stats && cp.stats.sets) || {},
      artFlags: peerObj.artFlags || (cp.stats && cp.stats.artFlags) || {}
    };
  },

  damageCoopPlayer(cp, rawDmg) {
    return this.damageActor(cp, rawDmg);
  },

  updateActorTimers(actor, dt) {
    if (!actor) return;
    actor.atkCd = Math.max(0, (actor.atkCd || 0) - dt);
    actor.attackCd = Math.max(0, (actor.attackCd || 0) - dt);
    actor.swing = Math.max(0, (actor.swing || 0) - dt * 5);
    actor.swingTimer = Math.max(0, (actor.swingTimer || 0) - dt);
    actor.isAttacking = actor.swingTimer > 0;
    actor.dashCd = Math.max(0, (actor.dashCd || 0) - dt);
    actor.dashT = Math.max(0, (actor.dashT || 0) - dt);
    actor.potCd = Math.max(0, (actor.potCd || 0) - dt);
    if (actor.potCds) {
      for (const pk of Object.keys(actor.potCds)) {
        actor.potCds[pk] = Math.max(0, (actor.potCds[pk] || 0) - dt);
      }
      actor.potCd = actor.potCds.potion_hp || 0;
    }
    actor.iFrame = Math.max(0, (actor.iFrame || 0) - dt);
    actor.hitFlash = Math.max(0, (actor.hitFlash || 0) - dt);
    actor.noMpCd = Math.max(0, (actor.noMpCd || 0) - dt);
    actor.eReactivateTimer = Math.max(0, (actor.eReactivateTimer || 0) - dt);
    actor.reflectCd = Math.max(0, (actor.reflectCd || 0) - dt);
    actor.scorpReflectCd = Math.max(0, (actor.scorpReflectCd || 0) - dt);
    actor.artReflectCd = Math.max(0, (actor.artReflectCd || 0) - dt);
    actor.artVoidCritCd = Math.max(0, (actor.artVoidCritCd || 0) - dt);
    actor.redGoldCd = Math.max(0, (actor.redGoldCd || 0) - dt);
    actor.redSandCd = Math.max(0, (actor.redSandCd || 0) - dt);
    actor.redBatCd = Math.max(0, (actor.redBatCd || 0) - dt);
    actor.redLavaCd = Math.max(0, (actor.redLavaCd || 0) - dt);
    actor.ryujinEAwakeCd = Math.max(0, (actor.ryujinEAwakeCd || 0) - dt);
    actor.rooted = Math.max(0, (actor.rooted || 0) - dt);
    actor.slowed = Math.max(0, (actor.slowed || 0) - dt);
    actor.fireSlow = Math.max(0, (actor.fireSlow || 0) - dt);
    actor.slimeSlow = Math.max(0, (actor.slimeSlow || 0) - dt);
    actor.corrosiveSlowZoneT = Math.max(0, (actor.corrosiveSlowZoneT || 0) - dt);
    actor.quicksandSlow = Math.max(0, (actor.quicksandSlow || 0) - dt);
    actor.boneFireSlow = Math.max(0, (actor.boneFireSlow || 0) - dt);
    actor.playerArmorBreak = Math.max(0, (actor.playerArmorBreak || 0) - dt);
    if ((actor.playerBleed || 0) > 0) {
      actor.playerBleed = Math.max(0, actor.playerBleed - dt);
      actor._bleedTick = (actor._bleedTick || 0) - dt;
      if (actor._bleedTick <= 0 && !NetMgr.isClient()) {
        actor._bleedTick = 0.50;
        const bDmg = Math.max(3, Math.round((actor.playerBleedDmg || 16) * 0.50));
        this.damageActor(actor, bDmg, true);
      }
      if (actor.playerBleed <= 0) actor.playerBleedDmg = 0;
    } else {
      actor._bleedTick = 0;
    }
    if (actor.quicksandSlow <= 0 && (actor.quicksandAccum || 0) > 0) {
      actor.quicksandAccum = Math.max(0, actor.quicksandAccum - dt * 0.8);
    }
    actor.acidSlow = Math.max(0, (actor.acidSlow || 0) - dt);
    if (actor.acidSlow <= 0) actor.acidSlowAmt = 0;
    actor.stunned = Math.max(0, (actor.stunned || 0) - dt);
    actor.sandstormImmune = Math.max(0, (actor.sandstormImmune || 0) - dt);
    if ((actor.sandstormImmune || 0) > 0) {
      actor.sandstormBlind = 0;
      actor.sandstormBurn = 0;
    } else {
      actor.sandstormBlind = Math.max(0, (actor.sandstormBlind || 0) - dt);
      actor.sandstormBurn = Math.max(0, (actor.sandstormBurn || 0) - dt);
    }
    if ((actor.sandstormBlind || 0) > 0 || (actor.sandstormBurn || 0) > 0) {
      const mNow = this.currentMap, dgNow = this.dungeon, dsNow = this.dungeonState;
      const inSandBossRoom = !!(mNow && mNow.id === 3 && dgNow && dgNow.bossRoom && typeof DungeonGen !== 'undefined' && DungeonGen.isPointInsideRect(actor.x, actor.y, dgNow.bossRoom));
      const sorcererAlive = NetMgr.isClient()
        ? !(dsNow && dsNow.bossRitualState === 'defeated')
        : !!(this.enemies && this.enemies.some(en => en && en.hp > 0 && en.mType === 'sand_sorcerer'));
      if (actor.downed || !inSandBossRoom || !sorcererAlive) {
        actor.sandstormBlind = 0;
        actor.sandstormBurn = 0;
      } else if ((actor.sandstormBurn || 0) > 0 && !NetMgr.isClient()) {
        actor._sandstormBurnTick = (actor._sandstormBurnTick || 0) - dt;
        if (actor._sandstormBurnTick <= 0) {
          actor._sandstormBurnTick = 0.50;
          const stS = this.getActorStats(actor);
          const burnDmg = Math.max(2, Math.round(((stS && stS.maxHp) || actor.maxHp || 200) * 0.0225));
          this.damageActor(actor, burnDmg, true, 1, { trueDmg: true });
        }
      }
    } else {
      actor._sandstormBurnTick = 0;
    }

    // Unified 5-second Shield Expiration Timer (mọi loại Giáp Ảo / Khiên tự biến mất sau 5 giây)
    if ((actor.shield || 0) > 0) {
      if (!(actor.shieldTimer > 0)) actor.shieldTimer = typeof SHIELD_DURATION_SEC !== 'undefined' ? SHIELD_DURATION_SEC : 5.0;
      actor.shieldTimer = Math.max(0, actor.shieldTimer - dt);
      if (actor.shieldTimer <= 0) {
        if (actor.holyShieldExplode && !NetMgr.isClient()) {
          actor.holyShieldExplode = false;
          const stSh = this.getActorStats(actor);
          this.aoe(actor.x, actor.y, 175, 2.0, '#60a5fa', 'stun', 80, true, stSh.atk, actor);
        }
        if (actor.buffs && actor.buffs.ragnarAwakened && !NetMgr.isClient()) {
          actor.buffs.ragnarAwakened = false;
          const stSh = this.getActorStats(actor);
          this.aoe(actor.x, actor.y, 190, 1.2, '#fb923c', 'stun', 85, true, stSh.atk, actor);
        }
        actor.shield = 0;
        actor.shieldTimer = 0;
      }
    } else {
      actor.shieldTimer = 0;
    }

    // 28 Artifact Sets Periodic Timers (Ch.I #3 HP Regen every 3s & Ch.VI #2 Ice Shield every 12s!)
    if (!actor.downed && this.currentMap && !this.currentMap.isHub && !NetMgr.isClient()) {
      const stArt = this.getActorStats(actor);
      const afT = (stArt && stArt.artFlags) ? stArt.artFlags : {};
      const maxHpT = stArt.maxHp || actor.maxHp || 200;
      if (afT.hpRegenPct3s > 0 && actor.hp < maxHpT) {
        actor.artRegenTimer = (actor.artRegenTimer || 0) + dt;
        if (actor.artRegenTimer >= 3.0) {
          actor.artRegenTimer -= 3.0;
          this.healActor(actor, maxHpT * (afT.hpRegenPct3s / 100));
        }
      }
      if (afT.autoShield12sPct > 0) {
        actor.artAutoShieldCd = (actor.artAutoShieldCd || 0) - dt;
        if (actor.artAutoShieldCd <= 0) {
          actor.artAutoShieldCd = 12.0;
          const shGain = this.grantActorShield(actor, maxHpT * (afT.autoShield12sPct / 100));
          if (shGain > 0 && actor === this.p) {
            Pools.spawnFloat(actor.x, this.playerFloatY(actor, 42), `🧊 +${fmt(shGain)} GIÁP BĂNG`, '#38bdf8', 14, 0.85, false);
          }
        }
      }
    }
    if ((actor.poisoned || 0) > 0) {
      actor.poisoned = Math.max(0, actor.poisoned - dt);
      actor._poisonTick = (actor._poisonTick || 0) - dt;
      if (actor._poisonTick <= 0 && !NetMgr.isClient()) {
        actor._poisonTick = 0.68;
        const stP = this.getActorStats(actor);
        const stacks = Math.max(1, Math.min(5, actor.poisonStacks || 1));
        const basePct = actor.poisonPct || 0.022;
        const resScale = (stP && stP.hasHydraVenom) ? 0.50 : 1.0;
        const pDmg = Math.max(3, Math.round((stP.maxHp || actor.maxHp || 200) * basePct * stacks * resScale));
        this.damageActor(actor, pDmg, true);
      }
      if (actor.poisoned <= 0) { actor.poisonStacks = 0; actor.poisonPct = 0; }
    }

    const maxCharges = actor.dashMaxCharges || 1;
    if ((actor.dashCharges ?? 1) < maxCharges) {
      if (actor.dashChargeTimer > 0) {
        actor.dashChargeTimer = Math.max(0, actor.dashChargeTimer - dt);
        if (actor.dashChargeTimer <= 0) {
          actor.dashCharges++;
          if (actor.dashCharges < maxCharges) {
            const st = this.getActorStats(actor);
            const dashMod = this.getActorSkillMods(actor, 'DASH');
            actor.dashChargeTimer = 1.8 * (1 - (st.cdr || 0) / 100) * (dashMod.cdMult || 1.0);
          }
        }
      } else if (actor.dashCd <= 0) {
        actor.dashCharges = maxCharges;
      }
    } else if (actor.dashCd <= 0) {
      actor.dashCharges = maxCharges;
    }

    if (actor.cd) {
      actor.cd.Q = Math.max(0, (actor.cd.Q || 0) - dt);
      actor.cd.E = Math.max(0, (actor.cd.E || 0) - dt);
      actor.cd.R = Math.max(0, (actor.cd.R || 0) - dt);
      actor.skillCds = [actor.cd.Q, actor.cd.E, actor.cd.R];
    }
    if (actor.comboTimer > 0) { actor.comboTimer -= dt; if (actor.comboTimer <= 0) actor.combo = 0; }
    if (actor.qiTimer > 0) { actor.qiTimer -= dt; if (actor.qiTimer <= 0) actor.qiStacks = 0; }

    if (actor.buffs) {
      const wasHoly = (actor.buffs.holyShield || 0) > 0;
      const wasRagnarSh = (actor.buffs.ragnarShield || 0) > 0;
      const skipKeys = {
        bulletTick: 1, necroPulseTick: 1, necroDmgBonus: 1, necroSpdBonus: 1,
        necroSplash: 1, necroAwakened: 1, ragnarReflect: 1, ragnarAwakened: 1,
        bloodThirstLs: 1, bloodThirstSpdBonus: 1, bloodThirstAwakened: 1,
        dragonSoulMult: 1, dragonSoulAwakened: 1
      };
      for (const bk of Object.keys(actor.buffs)) {
        if (skipKeys[bk]) continue;
        if (typeof actor.buffs[bk] === 'number' && actor.buffs[bk] > 0) {
          actor.buffs[bk] = Math.max(0, actor.buffs[bk] - dt);
        }
      }
      if (wasHoly && actor.buffs.holyShield <= 0 && actor.holyShieldExplode && (actor.shield || 0) > 0) {
        actor.holyShieldExplode = false;
        const st = this.getActorStats(actor);
        this.aoe(actor.x, actor.y, 175, 2.0, '#60a5fa', 'stun', 80, true, st.atk, actor);
      }
      if (wasRagnarSh && actor.buffs.ragnarShield <= 0) {
        const hadShield = (actor.shield || 0) > 0;
        if (hadShield && actor.buffs.ragnarAwakened && !NetMgr.isClient()) {
          const st = this.getActorStats(actor);
          this.aoe(actor.x, actor.y, 190, 1.2, '#fb923c', 'stun', 85, true, st.atk, actor);
        }
        actor.buffs.ragnarReflect = false;
        actor.buffs.ragnarAwakened = false;
        if (this.getActorHeroId(actor) === 'ragnar') { actor.shield = 0; actor.shieldTimer = 0; }
      }
      // Morwen E Lv.5 Awakening: emit toxic necro pulse every 1.5s around Morwen & each active Skeleton
      if (actor.buffs.necroEmpowered > 0 && actor.buffs.necroAwakened && !NetMgr.isClient()) {
        actor.buffs.necroPulseTick = (actor.buffs.necroPulseTick || 1.5) - dt;
        if (actor.buffs.necroPulseTick <= 0) {
          actor.buffs.necroPulseTick = 1.5;
          const st = this.getActorStats(actor);
          const aid = this.getActorId(actor);
          this.aoe(actor.x, actor.y, 115, 0.72, '#84cc16', 'poison', 0, true, st.atk, actor);
          for (const sm of this.summons) {
            if (sm.isAlly && !sm.isTurret && !sm.isVesperClone && sm.ownerId === aid && sm.hp > 0) {
              this.aoe(sm.x, sm.y, 92, 0.62, '#bef264', 'poison', 0, true, sm.atk || st.atk, actor);
            }
          }
        }
      }
    }
    if (actor.ghosts) Pools.updateGhosts(actor.ghosts, dt);
  },

  handleRemoteClientAction(peerId, data) {
    if (!NetMgr.isHost() || !data) return;
    let cp = this.coopPlayers.get(peerId);
    if (!cp) {
      const peerObj = NetMgr.getPeers().get(peerId);
      if (peerObj) { this.spawnCoopClientHero(peerObj); cp = this.coopPlayers.get(peerId); }
    }
    if (!cp) return;
    console.log('[COOP-HOST] exec action from:', peerId, data.type, 'cd:', cp.attackCd);
    if (data.aim !== undefined && data.aim !== null && !isNaN(data.aim)) {
      cp.aimAngle = data.aim;
      cp.facing = Math.cos(data.aim) >= 0 ? 1 : -1;
      if (!cp.moving) cp.dir = this.resolveDirFromVec(Math.cos(data.aim), Math.sin(data.aim), cp.dir);
    }
    if (data.type === 'INTERACT') {
      if (data.kind === 'hub_door' && this.currentMap && this.currentMap.isHub && data.targetZone) {
        this.enterHubSubZone(data.targetZone);
        return;
      }
      if (data.kind === 'caravan_chest') {
        this.openCaravanChest();
        return;
      }
      if (this.executeDungeonInteract) this.executeDungeonInteract(data.kind || '', data, cp);
      return;
    }
    if (cp.downed || this.bossCutscene) return;
    if (data.type === 'ATK') {
      if (cp.attackCd <= 0) this.performAttack(cp, cp.aimAngle, false);
    } else if (data.type === 'SKILL') {
      const k = data.key || (data.slot === 0 ? 'Q' : data.slot === 1 ? 'E' : 'R');
      this.castSkill(k, cp, cp.aimAngle, data.targetX, data.targetY);
    } else if (data.type === 'DASH') {
      this.performDash(cp, data.dx, data.dy, cp.aimAngle);
    }
  },

  onNetCombatVfx(d) {
    if (!d) return;
    const localId = NetMgr.getLocalId();
    const isSelf = d.actorId === localId;
    const aim = (d.a || 0) / 100;
    const rpMap = typeof NetInterpolator !== 'undefined' ? NetInterpolator.getRemotePlayers() : null;
    const rp = rpMap ? rpMap.get(d.actorId) : null;
    const targetActor = isSelf ? this.p : rp;
    if (targetActor) {
      targetActor.aimAngle = aim;
      targetActor.facing = Math.cos(aim) >= 0 ? 1 : -1;
      if (!targetActor.moving) targetActor.dir = this.resolveDirFromVec(Math.cos(aim), Math.sin(aim), targetActor.dir);
      if (d.action === 'ATK') {
        targetActor.swing = 1.0;
        targetActor.swingTimer = 0.22;
      }
    }
    if (d.action === 'ATK') {
      // If self already started swing animation from manual click, skip duplicate VFX; otherwise render teammate/auto-held swing!
      if (isSelf && this.p && this.p.swing > 0.45) return;
      if (targetActor) {
        this.performAttack(targetActor, aim, true);
      } else {
        const col = getHeroDef(d.heroId || 'kael').accent;
        const nKey = d.heroId === 'vesper' ? 'slash_shadow_x' : (d.heroId === 'ragnar' || d.heroId === 'ryujin') ? 'slash_fire_axe' : 'slash_holy';
        this.slashArcs.push({ x: d.x, y: d.y, angle: aim, r: 95, span: 1.18, life: 0.16, maxLife: 0.16, color: col, vfxKey: nKey });
      }
    } else if (d.action === 'SKILL') {
      if (isSelf) return; // Client already predicted own skill VFX on keypress
      const k = d.slot || 'Q';
      SFX.play(d.heroId === 'freya' ? 'freeze' : (d.heroId === 'vance' && k === 'Q') ? 'shoot' : 'skill');
      this.playSkillVisual(targetActor || { id: d.heroId || 'kael', x: d.x, y: d.y }, k, aim);
    } else if (d.action === 'DASH') {
      if (isSelf) return;
      SFX.play('dash');
      for (let i = 0; i < 6; i++) Pools.spawnParticle(d.x, d.y, rand(-80, 80), rand(-80, 80), 0.25, '#e2e8f0', 4);
    }
  },

  collectHostPlayersForSnap() {
    this.ensureEntityNetIds();
    const hd = Account.heroes[this.p.id], wep = hd.equip.weapon;
    const list = [{
      id: NetMgr.getLocalId(), name: NetMgr.getLocalName() || getHeroDef(this.p.id).name, heroId: this.p.id,
      x: this.p.x, y: this.p.y, vx: this.p.vx || 0, vy: this.p.vy || 0,
      facing: this.p.facing, dir: this.p.dir || 'down', aimAngle: this.p.aimAngle, moving: this.p.moving,
      hp: this.p.hp, maxHp: hd.stats.maxHp, shield: this.p.shield,
      downed: this.p.downed, downedTimer: this.p.downedTimer, reviveProg: this.p.reviveProg,
      swing: this.p.swing, weaponType: hd.stats.weaponType, weaponRarity: wep ? wep.rarity : 0,
      weaponSprite: wep ? wep.customSprite : '', iFrame: this.p.iFrame
    }];
    for (const cp of this.coopPlayers.values()) list.push(cp);
    return list;
  },

  updateCoopHost(dt) {
    if (!NetMgr.isHost()) return;
    const m = this.currentMap, pad = m.border + 18;
    const hostSt = Account.heroes[this.p.id].stats;

    for (const [pid, cp] of this.coopPlayers.entries()) {
      const peerObj = NetMgr.getPeers().get(pid);
      if (!peerObj) { this.coopPlayers.delete(pid); continue; }
      const inp = peerObj.input || {};
      this.updateActorTimers(cp, dt);

      // Regenerate mana on Host for remote player
      const cpSt = this.getActorStats(cp);
      cp.mp = Math.min(cpSt.maxMp || 120, (cp.mp || 0) + (cpSt.mpRegen || 6.8) * dt);

      if (m.isHub && cp.hp < cp.maxHp) cp.hp = Math.min(cp.maxHp, cp.hp + cp.maxHp * 0.35 * dt);

      const cpCanMove = !((cp.rooted || 0) > 0 || (cp.stunned || 0) > 0);
      const cpSpdBuff = (cp.buffs && cp.buffs.spd > 0 ? 1.4 : 1)
        * (cp.buffs && cp.buffs.bloodThirst > 0 ? (1 + (cp.buffs.bloodThirstSpdBonus || 0.2)) : 1)
        * (cp.buffs && cp.buffs.dragonSoulHaste > 0 ? 1.2 : 1)
        * (cp.buffs && cp.buffs.sylvanFieldSpd > 0 ? 1.35 : 1)
        * ((cp.slowed || 0) > 0 ? 0.58 : 1)
        * ((cp.fireSlow || 0) > 0 ? 0.75 : 1)
        * ((cp.boneFireSlow || 0) > 0 ? 0.70 : 1)
        * ((cp.slimeSlow || 0) > 0 ? 0.60 : 1)
        * (((cp.corrosiveSlow || 0) > 0 || (cp.corrosiveSlowZoneT || 0) > 0) ? (1 - Math.max(cp.corrosiveSlow || 0, 0.25)) : 1)
        * ((cp.quicksandSlow || 0) > 0 ? 0.55 : 1);
      const mvSpd = !cpCanMove ? 0 : (cp.downed ? 75 : cp.spd * (m.isHub ? 1.25 : 1) * (cp.dashT > 0 ? 2.6 : 1) * cpSpdBuff);
      if (inp.d) {
        if (!cp.downed && cpCanMove) this.performDash(cp, inp.mx, inp.my, inp.a);
        inp.d = false;
      }
      cp.moving = cpCanMove && (Math.abs(inp.mx || 0) > 0.05 || Math.abs(inp.my || 0) > 0.05);
      const prevCpX = cp.x, prevCpY = cp.y;
      const hb = (m.isHub && typeof getHubSubZoneColliders === 'function')
        ? getHubSubZoneColliders(this.hubSubZone || 'city').bounds
        : { minX: m.border, maxX: m.w - m.border, minY: m.border, maxY: m.h - m.border };

      if (cpCanMove && inp.hasPos && inp.cx >= hb.minX && inp.cx <= hb.maxX && inp.cy >= hb.minY && inp.cy <= hb.maxY) {
        const dx = inp.cx - cp.x, dy = inp.cy - cp.y;
        const d = Math.hypot(dx, dy);
        const maxStep = Math.max(mvSpd * 3.8 * dt + 48, 160);
        if (d > 2) {
          if (Math.abs(dx) > 1.5) cp.facing = dx > 0 ? 1 : -1;
          cp.dir = this.resolveDirFromVec(dx, dy, cp.dir);
          if (d <= maxStep) { cp.x = inp.cx; cp.y = inp.cy; }
          else { cp.x += (dx / d) * maxStep; cp.y += (dy / d) * maxStep; }
          cp.moving = true;
        }
      } else if (cp.moving) {
        cp.x += (inp.mx || 0) * mvSpd * dt;
        cp.y += (inp.my || 0) * mvSpd * dt;
        if (Math.abs(inp.mx) > 0.05) cp.facing = inp.mx > 0 ? 1 : -1;
        cp.dir = this.resolveDirFromVec(inp.mx || 0, inp.my || 0, cp.dir);
      }
      this.moveActorClamped(cp, cp.x, cp.y);
      cp.vx = dt > 0.001 ? (cp.x - prevCpX) / dt : 0;
      cp.vy = dt > 0.001 ? (cp.y - prevCpY) / dt : 0;
      if (inp.a !== undefined && !isNaN(inp.a)) cp.aimAngle = inp.a;

      if (!cp.downed && !this.bossCutscene) {
        // Continuous hold-attack or tap attack using unified actor performAttack!
        if ((inp.atkHeld || inp.atk) && cp.attackCd <= 0) {
          this.performAttack(cp, cp.aimAngle, false);
        }
        if (inp.q) { this.castSkill('Q', cp, cp.aimAngle); inp.q = false; }
        if (inp.e) { this.castSkill('E', cp, cp.aimAngle); inp.e = false; }
        if (inp.r) { this.castSkill('R', cp, cp.aimAngle); inp.r = false; }

        if (!m.isHub && cp.iFrame <= 0) {
          const cpCands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
            ? SpatialGrid.query(cp.x, cp.y, (cp.r || 18) + 64, _gridBufSep)
            : this.enemies;
          for (let ei = 0; ei < cpCands.length; ei++) {
            const e = cpCands[ei];
            if (!e || e.hp <= 0) continue;
            const cr = e.r + cp.r + 4;
            if (distSq(e.x, e.y, cp.x, cp.y) < cr * cr) {
              this.damageCoopPlayer(cp, this.getEnemyEffAtk(e) * dt * 1.9);
            }
          }
        }
      }
    }

    // 2. Downed Countdown (25s) & Revive Mechanics (Hold [F] within 90px for 2.5s!)
    const allHeroes = this._coopHeroList;
    allHeroes.length = 0;
    allHeroes.push({ id: NetMgr.getLocalId(), ref: this.p, maxHp: hostSt.maxHp, holdingF: !!Input.keys['f'], name: NetMgr.getLocalName() });
    const peersMap = NetMgr.getPeers();
    for (const cp of this.coopPlayers.values()) {
      const po = peersMap.get(cp.id);
      allHeroes.push({ id: cp.id, ref: cp, maxHp: cp.maxHp, holdingF: !!(po && po.input && po.input.f), name: cp.name });
    }

    const REVIVE_SQ = 90 * 90;
    for (let hi = 0; hi < allHeroes.length; hi++) {
      const h = allHeroes[hi];
      if (!h.ref.downed) continue;
      let beingRevived = false;
      for (let hj = 0; hj < allHeroes.length; hj++) {
        const helper = allHeroes[hj];
        if (helper.id === h.id || helper.ref.downed) continue;
        if (helper.holdingF && distSq(helper.ref.x, helper.ref.y, h.ref.x, h.ref.y) <= REVIVE_SQ) {
          beingRevived = true;
          h.ref.reviveProg = (h.ref.reviveProg || 0) + dt / 2.5;
          if (h.ref.reviveProg >= 1) {
            h.ref.downed = false; h.ref.downedTimer = 0; h.ref.reviveProg = 0;
            h.ref.hp = Math.round(h.maxHp * 0.5);
            h.ref.iFrame = 2.0;
            SFX.play('lvl');
            UI.toast(`💚 ${helper.name} đã hồi sinh ${h.name} (50% HP + 2s bất tử)!`, 'text-emerald-300');
            if (NetMgr.isHost()) NetMgr.emitRevived(h.id, h.name, helper.name);
          }
        }
      }
      if (!beingRevived) {
        h.ref.reviveProg = Math.max(0, (h.ref.reviveProg || 0) - dt * 0.5);
        h.ref.downedTimer -= dt;
      }
    }

    // Check Total Party Wipe
    let aliveCount = 0;
    for (let hi = 0; hi < allHeroes.length; hi++) if (!allHeroes[hi].ref.downed) aliveCount++;
    if (aliveCount === 0 && allHeroes.length > 0 && !m.isHub) {
      if (this.mazeCheckpoint && this.dungeon) {
        this.resetActiveBossEncounterOnWipe();
        UI.toast('🔥 Cả đội gục ngã! Hồi sinh tại Lửa Trại (Boss đã đặt lại)!', 'text-amber-300');
        const cf = this.mazeCheckpoint;
        const cfRm = (typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(this.dungeon, cf.x, cf.y) : null;
        const pCf = (typeof DungeonGen !== 'undefined')
          ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, cf.x, cf.y, 18, cfRm)
          : { x: cf.x, y: cf.y };
        this.p.hp = hostSt.maxHp; this.p.downed = false; this.p.x = pCf.x; this.p.y = pCf.y; this.p.lastSafeX = pCf.x; this.p.lastSafeY = pCf.y;
        for (const cp of this.coopPlayers.values()) {
          const cpCf = (typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, cf.x + rand(-40, 40), cf.y + rand(-40, 40), 18, cfRm)
            : { x: cf.x + rand(-40, 40), y: cf.y + rand(-40, 40) };
          cp.hp = cp.maxHp; cp.downed = false; cp.x = cpCf.x; cp.y = cpCf.y; cp.lastSafeX = cpCf.x; cp.lastSafeY = cpCf.y;
          NetMgr.emitPlayerTeleport(cp.id, m.id, cp.x, cp.y);
        }
        return;
      }
      if (this.currentMap && this.currentMap.isDomain && this.suspendedMazeState) {
        UI.toast('💀 Cả đội gục ngã trong Bí Cảnh! Đưa toàn đội về trước Cổng Mê Cung...', 'text-rose-400');
        this.p.hp = hostSt.maxHp; this.p.downed = false;
        for (const cp of this.coopPlayers.values()) { cp.hp = cp.maxHp; cp.downed = false; }
        this.exitDomainToMaze();
        return;
      }
      UI.toast('💀 CẢ ĐỘI ĐÃ GỤC NGÃ! Đưa toàn bộ tổ đội trở về Thánh Địa...', 'text-rose-400');
      this.p.hp = hostSt.maxHp; this.p.downed = false;
      for (const cp of this.coopPlayers.values()) { cp.hp = cp.maxHp; cp.downed = false; }
      this.teleportToMap(0);
      return;
    }

    // 3. Synchronized Portal Ready Countdown (strict Boss-kill lock!)
    const bossClearedForPortal = m.isHub || !!(Account.defeatedBossMaps && Account.defeatedBossMaps[m.id]);
    if (m.nextPortal && bossClearedForPortal && Account.isMapUnlocked(m.nextPortal.targetMapId)) {
      const px = m.nextPortal.x, py = m.nextPortal.y, PORTAL_SQ = 105 * 105;
      let atPortal = 0, aliveTotal = 0;
      for (let hi = 0; hi < allHeroes.length; hi++) {
        const h = allHeroes[hi];
        if (h.ref.downed) continue;
        aliveTotal++;
        if (distSq(h.ref.x, h.ref.y, px, py) <= PORTAL_SQ) atPortal++;
      }
      if (atPortal > 0) {
        if (!this.portalVote) this.portalVote = { targetMapId: m.nextPortal.targetMapId, count: atPortal, total: aliveTotal, countdown: 5.0 };
        this.portalVote.count = atPortal; this.portalVote.total = aliveTotal;
        this.portalVote.countdown -= dt * (atPortal >= aliveTotal ? 4.0 : 1.0);
        if (this.portalVote.countdown <= 0) {
          const tgt = this.portalVote.targetMapId;
          this.portalVote = null;
          this.teleportToMap(tgt);
        }
      } else {
        this.portalVote = null;
      }
    } else {
      this.portalVote = null;
    }
  },

  /* ==================== 5 SPECIAL EVENTS LOGIC ==================== */
  startMonolithEvent() {
    const ml = this.monolith;
    if (!ml || ml.triggered || ml.active || ml.done) return;
    ml.triggered = true; ml.active = true; ml.timer = 45; ml.wave = 0; ml.laserAngle = 0;
    SFX.play('boss');
    this.shake = Math.max(this.shake, 7);
    this.slashArcs.push({ x: ml.x, y: ml.y, angle: 0, r: 165, life: 0.36, maxLife: 0.36, color: '#c084fc', full: true });
    Pools.spawnHitVfx('fx_explosion_void', ml.x, ml.y, 190, 0.34, { additive: true, scaleFrom: 0.45, scaleTo: 1.35, color: '#c084fc' });
    for (let k = 0; k < 14; k++) {
      const ang = (Math.PI * 2 / 14) * k;
      const spd = rand(110, 230);
      Pools.spawnParticle(ml.x, ml.y - 16, Math.cos(ang) * spd, Math.sin(ang) * spd, rand(0.38, 0.68), k % 2 === 0 ? '#e879f9' : '#fb7185', rand(4.5, 8));
    }
    Pools.spawnFloat(ml.x, ml.y - 68, '⚡ CỘT ĐÁ CỔ KÍCH HOẠT!', '#e879f9', 18, 1.35, true);
    UI.toast('⛓️ CỘT ĐÁ CỔ TỰ ĐỘNG KÍCH HOẠT! Sống sót 45s & né 2 tia Laser xoay!', 'text-purple-300');
    this.spawnMonolithWave();
  },

  getActiveMobCap() {
    const coopCnt = (NetMgr.isHost() && this.coopPlayers) ? (1 + this.coopPlayers.size) : 1;
    return coopCnt >= 2 ? ACTIVE_MOB_CAP_COOP : ACTIVE_MOB_CAP_SOLO;
  },

  countActiveRegularMobs() {
    let cnt = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e && !e.isBoss && e.hp > 0) cnt++;
    }
    return cnt;
  },

  getChapterSquadRoles(mapId) {
    const chKey = clamp(Math.floor(Number(mapId) || 1), 1, 8);
    if (typeof CHAPTER_SQUAD_ROLES !== 'undefined' && CHAPTER_SQUAD_ROLES[chKey]) {
      return CHAPTER_SQUAD_ROLES[chKey];
    }
    const mDef = typeof getMapDef === 'function' ? getMapDef(chKey) : null;
    const pool = (mDef && mDef.mobTypes && mDef.mobTypes.length) ? mDef.mobTypes : ['slime_grass'];
    return { front: pool, back: pool };
  },

  /** Build a tactical 6–10 mob squad: frontline melee/tank + backline ranged/mage/assassin + ~24% chance of 1 Elite leader */
  buildSquadComposition(mapId, count = 8, opts = {}) {
    const roles = this.getChapterSquadRoles(mapId);
    const frontPool = roles.front && roles.front.length ? roles.front : ['slime_grass'];
    const backPool = roles.back && roles.back.length ? roles.back : frontPool;
    const n = Math.max(1, Math.floor(count || 4));
    let frontCnt = 1;
    if (n === 1) frontCnt = 1;
    else if (n === 2) frontCnt = 1;
    else if (n === 3) frontCnt = Math.random() < 0.55 ? 2 : 1; // 2 front + 1 back OR 1 front + 2 back
    else if (n === 4) frontCnt = 2;                           // 2 front + 2 back
    else if (n === 5) frontCnt = 3;                           // 1 leader + 2 front + 2 back
    else frontCnt = Math.ceil(n / 2);
    const backCnt = Math.max(0, n - frontCnt);

    const hasElite = opts.forceElite !== undefined
      ? !!opts.forceElite
      : (Math.random() < (typeof SQUAD_ELITE_CHANCE !== 'undefined' ? SQUAD_ELITE_CHANCE : 0.24));
    const squad = [];
    for (let i = 0; i < frontCnt; i++) {
      squad.push({
        mType: frontPool[randInt(0, frontPool.length - 1)],
        role: 'front',
        isElite: hasElite && i === 0
      });
    }
    for (let i = 0; i < backCnt; i++) {
      squad.push({
        mType: backPool[randInt(0, backPool.length - 1)],
        role: 'back',
        isElite: false
      });
    }
    return squad;
  },

  /** Register fixed Room Pack guard points for the current map (NO endless behind-player trickle!) */
  initRoomPacks(rng, skipRoomId = -1) {
    this.roomPacks = [];
    const m = this.currentMap;
    if (!m || m.isHub || m.isRift || m.isDomain) return;
    const rFn = typeof rng === 'function' ? rng : Math.random;
    const minSz = typeof ROOM_PACK_MIN_SIZE !== 'undefined' ? ROOM_PACK_MIN_SIZE : 6;
    const maxSz = typeof ROOM_PACK_MAX_SIZE !== 'undefined' ? ROOM_PACK_MAX_SIZE : 10;

    if (this.dungeon && this.dungeon.rooms) {
      const dg = this.dungeon;
      for (let i = 0; i < dg.rooms.length; i++) {
        const rm = dg.rooms[i];
        if (!rm || rm.secret || rm.id === skipRoomId) continue;
        // Cấm sinh tổ đội quái trong phòng DOMAIN_PORTAL, Hốc Thánh Địa, phòng sự kiện hoặc < 220px quanh cổng
        if (rm.type === 'domain_alcove' || rm.roomTag === 'DOMAIN_PORTAL' || rm.roomTag === 'EVENT' ||
            rm.roomTag === 'START' || rm.roomTag === 'BOSS_MAIN' || rm.roomTag === 'MINIBOSS') continue;
        if (rm.type !== 'combat' && rm.type !== 'hazard' && rm.type !== 'vestibule') continue;
        if (this.isInDomainPortalSafeZone(rm.cx, rm.cy, 220)) continue;
        const packSize = minSz + Math.floor(rFn() * (maxSz - minSz + 1));
        this.roomPacks.push({
          id: `pack_${rm.id}`,
          roomId: rm.id,
          x: rm.cx,
          y: rm.cy,
          packSize,
          remainingCount: packSize,
          initialCount: packSize,
          state: 'ready',
          wasRespawned: false,
          clearedAt: -9999,
          mobIds: []
        });
      }
    } else {
      // Open non-dungeon fallback: 6 fixed guard anchor clusters spread across the map
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i + 0.35;
        const rad = Math.min(m.w, m.h) * 0.32;
        const px = clamp(m.w * 0.5 + Math.cos(a) * rad, m.border + 220, m.w - m.border - 220);
        const py = clamp(m.h * 0.5 + Math.sin(a) * rad, m.border + 220, m.h - m.border - 220);
        if (m.spawn && distSq(px, py, m.spawn.x, m.spawn.y) < 550 * 550) continue;
        if (m.bossPos && distSq(px, py, m.bossPos.x, m.bossPos.y) < 420 * 420) continue;
        const packSize = minSz + Math.floor(rFn() * (maxSz - minSz + 1));
        this.roomPacks.push({
          id: `pack_open_${i}`,
          roomId: -1,
          x: px,
          y: py,
          packSize,
          remainingCount: packSize,
          initialCount: packSize,
          state: 'ready',
          wasRespawned: false,
          clearedAt: -9999,
          mobIds: []
        });
      }
    }

    // Populate nearest packs right away so rooms ahead have squads waiting (strictly respecting activeCap 28/36!)
    if (m.spawn) {
      this.roomPacks.sort((a, b) => distSq(a.x, a.y, m.spawn.x, m.spawn.y) - distSq(b.x, b.y, m.spawn.x, m.spawn.y));
    }
    const activeCap = this.getActiveMobCap();
    let activeReg = this.countActiveRegularMobs();
    for (let i = 0; i < this.roomPacks.length; i++) {
      const pk = this.roomPacks[i];
      const headroom = activeCap - activeReg;
      if (headroom < minSz) break;
      const spawned = this.spawnSquadAtPack(pk, Math.min(pk.packSize, headroom));
      activeReg += spawned;
    }
  },

  spawnSquadAtPack(pack, countOverride = null) {
    const m = this.currentMap;
    if (!pack || !m) return 0;
    const dg = this.dungeon;
    const rm = (dg && dg.rooms && pack.roomId >= 0) ? dg.rooms[pack.roomId] : null;
    const activeCap = this.getActiveMobCap();
    const activeReg = this.countActiveRegularMobs();
    const headroom = activeCap - activeReg;
    const defaultSz = typeof ROOM_PACK_MIN_SIZE !== 'undefined' ? ROOM_PACK_MIN_SIZE : 6;
    const count = Math.min(headroom, Math.max(1, countOverride || pack.remainingCount || pack.packSize || defaultSz));
    if (count <= 0) return 0;

    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const isBM = this.activeEvent && this.activeEvent.type === 'bloodmoon';
    const squad = this.buildSquadComposition(m.id, count);
    const actors = this.getActiveActors();
    pack.mobIds.length = 0;

    const maxRoomR = rm ? Math.max(60, Math.min(rm.w, rm.h) * 0.38) : 185;
    for (let i = 0; i < squad.length; i++) {
      const sq = squad[i];
      const profR = (typeof MOB_PROFILES !== 'undefined' && MOB_PROFILES[sq.mType]) ? MOB_PROFILES[sq.mType].r : 16;
      const mobR = Math.round(profR * (sq.isElite ? 1.28 : 1.0));
      const a = (Math.PI * 2 / squad.length) * i + rand(-0.22, 0.22);
      const rad = sq.role === 'back'
        ? rand(Math.min(maxRoomR * 0.75, 130), maxRoomR)
        : rand(42, Math.min(maxRoomR * 0.62, 102));
      let ex = clamp(pack.x + Math.cos(a) * rad, m.border + 60, m.w - m.border - 60);
      let ey = clamp(pack.y + Math.sin(a) * rad, m.border + 60, m.h - m.border - 60);
      // Giữ khoảng cách an toàn >=145px với mọi người chơi khi hồi sinh để không đè lên nhân vật
      if (actors && actors.length) {
        for (let ai = 0; ai < actors.length; ai++) {
          const act = actors[ai];
          if (!act || act.downed) continue;
          const dxA = ex - act.x, dyA = ey - act.y;
          const dSqA = dxA * dxA + dyA * dyA;
          if (dSqA < 145 * 145) {
            const pushAng = dSqA > 4 ? Math.atan2(dyA, dxA) : (a + Math.PI);
            const pushR = Math.min(168, Math.max(118, maxRoomR));
            ex = clamp(act.x + Math.cos(pushAng) * pushR, m.border + 60, m.w - m.border - 60);
            ey = clamp(act.y + Math.sin(pushAng) * pushR, m.border + 60, m.h - m.border - 60);
            if (rm) {
              ex = clamp(ex, rm.x + mobR + 28, rm.x + rm.w - mobR - 28);
              ey = clamp(ey, rm.y + mobR + 28, rm.y + rm.h - mobR - 28);
            }
          }
        }
      }
      if (dg && typeof DungeonGen !== 'undefined') {
        const safe = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, ex, ey, mobR, rm, { clearance: 24 });
        ex = safe.x; ey = safe.y;
        if (!DungeonGen.isPointWalkable(dg, this.dungeonState, ex, ey, mobR, 16, rm, true)) continue;
        const bufPos = this.findSafePosOutsidePortalBuffer(ex, ey, mobR, rm, 220);
        if (!bufPos) continue;
        ex = bufPos.x; ey = bufPos.y;
      } else if (this.isInDomainPortalSafeZone(ex, ey, 220)) {
        continue;
      }
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 15;
      const mob = this.createMonster(sq.mType, lv, ex, ey, {
        mapId: m.id, isElite: sq.isElite, wtM, coopScale, r: mobR,
        roomGuard: true, ownerRoomId: rm ? rm.id : undefined,
        packId: pack.id, squadRole: sq.role,
        hpBoost: isBM ? 1.25 : 1, atkBoost: isBM ? 1.25 : 1, spdBoost: isBM ? 1.35 : 1
      });
      this.enemies.push(mob);
      pack.mobIds.push(mob.id);
      if (pack.wasRespawned) {
        this.slashArcs.push({ x: ex, y: ey, angle: 0, r: 34, life: 0.25, maxLife: 0.25, color: '#a855f7', full: true });
      }
    }

    if (pack.mobIds.length > 0) {
      pack.state = 'active';
      pack.initialCount = pack.mobIds.length;
      pack.remainingCount = pack.mobIds.length;
    }
    return pack.mobIds.length;
  },

  /** Room Pack Respawn tick: enforces hard 28/36 cap + fast 8s cleared-pack respawn */
  updateRoomPacks() {
    if (!this.roomPacks || this.roomPacks.length === 0) return;
    const actors = this.getActiveActors();
    if (!actors || actors.length === 0) return;

    const activeCap = this.getActiveMobCap();
    let activeReg = this.countActiveRegularMobs();
    const respawnDistSq = ROOM_PACK_RESPAWN_DIST * ROOM_PACK_RESPAWN_DIST;
    const hibDistSq = 1380 * 1380;
    const readyMaxDistSq = 1180 * 1180;
    const initialMinDistSq = 180 * 180;

    // 1) Reconcile active packs & hibernate untouched far-behind packs to keep active cap free for rooms near players
    for (let pi = 0; pi < this.roomPacks.length; pi++) {
      const pk = this.roomPacks[pi];
      if (pk.state !== 'active') continue;

      let minActorSq = 1e12;
      for (let ai = 0; ai < actors.length; ai++) {
        const a = actors[ai];
        if (!a || a.downed) continue;
        const d2 = distSq(a.x, a.y, pk.x, pk.y);
        if (d2 < minActorSq) minActorSq = d2;
      }

      // Prune any dead/missing IDs from pack.mobIds
      for (let mi = pk.mobIds.length - 1; mi >= 0; mi--) {
        const mid = pk.mobIds[mi];
        let foundAlive = false;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const en = this.enemies[ei];
          if (en && en.id === mid && en.hp > 0) { foundAlive = true; break; }
        }
        if (!foundAlive) Pools.swapPop(pk.mobIds, mi);
      }

      if (pk.mobIds.length === 0) {
        pk.state = 'cleared';
        pk.clearedAt = this.time;
        pk.remainingCount = 0;
        continue;
      }

      // Hibernate pack if all players are > 1380px away so nearby rooms can respawn promptly within the 28/36 cap
      if (minActorSq > hibDistSq) {
        let canHib = true;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const en = this.enemies[ei];
          if (!en || en.packId !== pk.id) continue;
          for (let ai = 0; ai < actors.length; ai++) {
            const a = actors[ai];
            if (a && !a.downed && distSq(a.x, a.y, en.x, en.y) <= 1220 * 1220) { canHib = false; break; }
          }
          if (!canHib) break;
        }
        if (canHib) {
          pk.remainingCount = pk.mobIds.length;
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            if (this.enemies[ei] && this.enemies[ei].packId === pk.id) {
              Pools.swapPop(this.enemies, ei);
              activeReg = Math.max(0, activeReg - 1);
            }
          }
          pk.mobIds.length = 0;
          pk.state = 'ready';
        }
      }
    }

    // 2) Cleared packs: transition to 'ready' after >= 8s (ROOM_PACK_RESPAWN_SEC)
    for (let pi = 0; pi < this.roomPacks.length; pi++) {
      const pk = this.roomPacks[pi];
      if (pk.state !== 'cleared') continue;
      if ((this.time - pk.clearedAt) < ROOM_PACK_RESPAWN_SEC) continue;
      if (respawnDistSq > 0) {
        let allFarEnough = true;
        for (let ai = 0; ai < actors.length; ai++) {
          const a = actors[ai];
          if (!a || a.downed) continue;
          if (distSq(a.x, a.y, pk.x, pk.y) < respawnDistSq) { allFarEnough = false; break; }
        }
        if (!allFarEnough) continue;
      }
      const newSize = randInt(ROOM_PACK_MIN_SIZE, ROOM_PACK_MAX_SIZE);
      pk.packSize = newSize;
      pk.remainingCount = newSize;
      pk.wasRespawned = true;
      pk.state = 'ready';
    }

    // 3) Populate closest ready packs first (prioritizes rooms near players; individual mobs stay >=145px from player)
    const minPackSz = typeof ROOM_PACK_MIN_SIZE !== 'undefined' ? ROOM_PACK_MIN_SIZE : 6;
    const maxPackSz = typeof ROOM_PACK_MAX_SIZE !== 'undefined' ? ROOM_PACK_MAX_SIZE : 10;
    for (let attempt = 0; attempt < 6; attempt++) {
      const headroom = activeCap - activeReg;
      if (headroom <= 0) break;
      let bestPk = null;
      let bestDistSq = readyMaxDistSq + 1;
      for (let pi = 0; pi < this.roomPacks.length; pi++) {
        const pk = this.roomPacks[pi];
        if (pk.state !== 'ready') continue;
        const rawWant = clamp(pk.remainingCount || pk.packSize || minPackSz, 1, maxPackSz);
        if (headroom < Math.min(rawWant, minPackSz)) continue;

        let minActorSq = 1e12;
        for (let ai = 0; ai < actors.length; ai++) {
          const a = actors[ai];
          if (!a || a.downed) continue;
          const d2 = distSq(a.x, a.y, pk.x, pk.y);
          if (d2 < minActorSq) minActorSq = d2;
        }

        const minReqSq = pk.wasRespawned ? respawnDistSq : initialMinDistSq;
        if (minActorSq < minReqSq || minActorSq > readyMaxDistSq) continue;
        if (minActorSq < bestDistSq) {
          bestDistSq = minActorSq;
          bestPk = pk;
        }
      }
      if (!bestPk) break;
      const wantCnt = Math.min(headroom, clamp(bestPk.remainingCount || bestPk.packSize || minPackSz, 1, maxPackSz));
      const spawned = this.spawnSquadAtPack(bestPk, wantCnt);
      if (spawned <= 0) break;
      activeReg += spawned;
    }
  },

  createMonster(mType, lv, x, y, opts = {}) {
    const prof = (typeof MOB_PROFILES !== 'undefined' && MOB_PROFILES[mType]) ? MOB_PROFILES[mType] : { hpMult: 1, atkMult: 1, defMult: 1, spd: 105, r: 16, ai: 'melee_rush' };
    const isElite = !!opts.isElite;
    const wtM = opts.wtM || Math.pow(1.42, Account.worldTier - 1);
    const coopScale = opts.coopScale || this.getCoopScaling();
    const hpBoost = opts.hpBoost || 1.0;
    const atkBoost = opts.atkBoost || 1.0;
    const spdBoost = opts.spdBoost || 1.0;
    // Chất lượng quái mới: Quái thường HP ×2.0 / ATK ×1.25; Quái Tinh Anh HP ×2.4 / ATK ×1.35 (KHÔNG đổi Boss/Mini-Boss!)
    const qualHpMult = isElite
      ? (typeof ELITE_QUALITY_HP_MULT !== 'undefined' ? ELITE_QUALITY_HP_MULT : 2.4)
      : (typeof MOB_QUALITY_HP_MULT !== 'undefined' ? MOB_QUALITY_HP_MULT : 2.0);
    const qualAtkMult = isElite
      ? (typeof ELITE_QUALITY_ATK_MULT !== 'undefined' ? ELITE_QUALITY_ATK_MULT : 1.35)
      : (typeof MOB_QUALITY_ATK_MULT !== 'undefined' ? MOB_QUALITY_ATK_MULT : 1.25);
    const baseHp = (50 + lv * 18.2) * (prof.hpMult || 1) * (isElite ? 3.2 : 1) * qualHpMult * hpBoost * wtM * coopScale.hpMult;
    const hp = Math.max(20, Math.round(baseHp));
    const baseAtk = (8.4 + lv * 2.1) * (prof.atkMult || 1) * (isElite ? 1.48 : 1) * qualAtkMult * atkBoost * wtM * coopScale.atkMult;
    const baseDef = Math.round(lv * 1.15 * (prof.defMult || 1) * (isElite ? 1.25 : 1));
    const r = opts.r || Math.round((prof.r || 16) * (isElite ? 1.28 : 1.0));
    const spd = Math.round((prof.spd || 105) * rand(0.94, 1.06) * spdBoost);
    return {
      id: Math.random(),
      mType,
      ai: prof.ai || 'melee_rush',
      mapId: opts.mapId ?? (this.currentMap ? this.currentMap.id : 1),
      x, y, lastSafeX: x, lastSafeY: y, oobTime: 0,
      r, level: lv, hp, maxHp: hp,
      atk: Math.max(4, Math.round(baseAtk)),
      def: baseDef, spd,
      isElite, isBoss: false, isFloorBoss: false, isFloorSubBoss: false,
      roomGuard: !!opts.roomGuard,
      ownerRoomId: opts.ownerRoomId,
      packId: opts.packId || null,
      squadRole: opts.squadRole || null,
      atkCd: rand(1.1, 2.2),
      specCd: rand(2.2, 4.2),
      aimTimer: 0, aimAngle: 0,
      lungeWindup: 0, lungeAim: 0,
      strafeDir: Math.random() < 0.5 ? 1 : -1,
      strafeTimer: rand(1.2, 2.6),
      shellTimer: 0,
      chargeTimer: 0, chargeVx: 0, chargeVy: 0,
      noHitTimer: 0,
      hitFlash: 0, stun: 0, freeze: 0, slow: 0, heavySlow: 0, root: 0, armorBreak: 0
    };
  },

  resolveEventSpawnPoint(tx, ty, rad = 24, maxSearchR = 60, restrictRm = null) {
    const m = this.currentMap;
    const pad = ((m && m.border) || 60) + rad + 4;
    let cx = m ? clamp(isFinite(tx) ? tx : m.spawn.x, pad, m.w - pad) : tx;
    let cy = m ? clamp(isFinite(ty) ? ty : m.spawn.y, pad, m.h - pad) : ty;
    if (restrictRm) {
      cx = clamp(cx, restrictRm.x + rad + 12, restrictRm.x + restrictRm.w - rad - 12);
      cy = clamp(cy, restrictRm.y + rad + 12, restrictRm.y + restrictRm.h - rad - 12);
    }
    if (!this.dungeon || typeof DungeonGen === 'undefined') return { x: Math.round(cx), y: Math.round(cy) };
    const dg = this.dungeon, ds = this.dungeonState;
    const checkR = Math.max(10, rad - 4);
    const fitsBound = (x, y) => !restrictRm || (x >= restrictRm.x + rad + 8 && x <= restrictRm.x + restrictRm.w - rad - 8 && y >= restrictRm.y + rad + 8 && y <= restrictRm.y + restrictRm.h - rad - 8);
    if (!DungeonGen.isPointStuckInWall(dg, ds, cx, cy, checkR) && fitsBound(cx, cy)) {
      return { x: Math.round(cx), y: Math.round(cy) };
    }
    const maxR2 = maxSearchR * maxSearchR;
    const pushed = DungeonGen.resolveCircleCollision(dg, ds, cx, cy, rad, true);
    if (!DungeonGen.isPointStuckInWall(dg, ds, pushed.x, pushed.y, checkR) && fitsBound(pushed.x, pushed.y) && distSq(cx, cy, pushed.x, pushed.y) <= maxR2) {
      return { x: Math.round(pushed.x), y: Math.round(pushed.y) };
    }
    for (let ring = 12; ring <= maxSearchR; ring += 12) {
      let best = null, bestD2 = 1e12;
      for (let ai = 0; ai < 16; ai++) {
        const ang = (Math.PI * 2 / 16) * ai;
        const px = cx + Math.cos(ang) * ring;
        const py = cy + Math.sin(ang) * ring;
        if (m && (px < pad || px > m.w - pad || py < pad || py > m.h - pad)) continue;
        if (!fitsBound(px, py)) continue;
        if (!DungeonGen.isPointStuckInWall(dg, ds, px, py, checkR)) {
          const d2 = distSq(cx, cy, px, py);
          if (d2 < bestD2) { bestD2 = d2; best = { x: Math.round(px), y: Math.round(py) }; }
        }
      }
      if (best) return best;
    }
    const soft = DungeonGen.resolveCircleCollision(dg, ds, cx, cy, Math.min(rad, 24), true);
    return { x: Math.round(soft.x), y: Math.round(soft.y) };
  },

  findEventFloorPointNearPlayer(minDist = 190, maxDist = 240, rad = 40, preferAng = null) {
    const m = this.currentMap, p = this.p;
    if (!m || !p) return { x: 1000, y: 1000 };
    const dg = this.dungeon, ds = this.dungeonState;
    const pRm = (dg && typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(dg, p.x, p.y) : null;
    const pad = (m.border || 60) + rad + 6;
    const avoidBossRoom = !!(dg && dg.bossRoom && (!pRm || pRm.id !== dg.bossRoom.id));
    const midDist = Math.round((minDist + maxDist) * 0.5);
    const radii = [midDist, minDist + 10, maxDist - 10, minDist, maxDist];
    const angles = [];
    if (preferAng !== null && isFinite(preferAng)) {
      const offsets = [0, 0.32, -0.32, 0.65, -0.65, 1.0, -1.0, 1.4, -1.4, 1.85, -1.85, 2.35, -2.35, Math.PI];
      for (const off of offsets) angles.push(preferAng + off);
    } else {
      const baseAng = rand(0, Math.PI * 2);
      for (let ai = 0; ai < 24; ai++) angles.push(baseAng + (Math.PI * 2 / 24) * ai);
    }

    const testCandidate = (cx, cy, rCheck, clr, roomLock) => {
      if (cx < pad || cx > m.w - pad || cy < pad || cy > m.h - pad) return false;
      if (dg && typeof DungeonGen !== 'undefined') {
        if (avoidBossRoom && DungeonGen.isPointInsideRect(cx, cy, dg.bossRoom, 24)) return false;
        return DungeonGen.isPointWalkable(dg, ds, cx, cy, rCheck, clr, roomLock, true);
      }
      return true;
    };

    const passes = [
      { lock: pRm, clr: 12 },
      { lock: null, clr: 8 },
      { lock: null, clr: 4 }
    ];
    for (const pass of passes) {
      for (const rRing of radii) {
        for (const ang of angles) {
          const cx = p.x + Math.cos(ang) * rRing;
          const cy = p.y + Math.sin(ang) * rRing;
          if (testCandidate(cx, cy, pass.clr >= 10 ? rad : Math.max(22, rad - 10), pass.clr, pass.lock)) {
            return { x: Math.round(cx), y: Math.round(cy) };
          }
        }
      }
    }
    if (pRm && (!avoidBossRoom || pRm.id !== dg.bossRoom.id)) {
      return this.resolveEventSpawnPoint(pRm.cx, pRm.cy, rad, 60, pRm);
    }
    const fbAng = angles[0] || 0;
    return this.resolveEventSpawnPoint(clamp(p.x + Math.cos(fbAng) * midDist, pad, m.w - pad), clamp(p.y + Math.sin(fbAng) * midDist, pad, m.h - pad), rad, 60);
  },

  spawnBoss(cfg = {}) {
    const m = this.currentMap;
    if (!m) return null;
    const isEventBoss = !!cfg.isEventBoss;
    const mType = cfg.mType || (isEventBoss ? 'mimic' : m.bossType);
    const bossSprite = cfg.bossSprite !== undefined
      ? cfg.bossSprite
      : (mType === 'mimic' ? 'mimic_king' : mType === 'bloodwolf' ? 'bloodwolf' : (m.bossSprite || null));
    const name = cfg.name || (mType === 'mimic' ? 'Vua Rương Quái Vật (Mimic King)' : mType === 'bloodwolf' ? 'Huyết Lang Ma Vương' : (m.bossName || 'BOSS'));
    const rBoss = cfg.r || (mType === 'mimic' ? 44 : mType === 'bloodwolf' ? 46 : 52);
    const heroLv = (this.p && Account.heroes[this.p.id]) ? Account.heroes[this.p.id].level : (m.lvMax || 10);
    const lv = cfg.level ?? (mType === 'mimic'
      ? Math.max(m.lvMin || 1, heroLv) + 4
      : mType === 'bloodwolf'
        ? Math.max(m.lvMax || 10, heroLv + 2)
        : ((m.lvMax || 10) + ((Account.worldTier || 1) - 1) * 18));

    let bx, by;
    if (isEventBoss) {
      // TUYỆT ĐỐI KHÔNG ghi đè tọa độ về tâm phòng Boss chính (bossRoom)!
      const rawX = isFinite(cfg.spawnX) ? cfg.spawnX : (this.p ? this.p.x : m.spawn.x);
      const rawY = isFinite(cfg.spawnY) ? cfg.spawnY : (this.p ? this.p.y : m.spawn.y);
      const safePt = this.resolveEventSpawnPoint(rawX, rawY, rBoss, 60, cfg.room || null);
      bx = safePt.x;
      by = safePt.y;
    } else if (isFinite(cfg.spawnX) && isFinite(cfg.spawnY)) {
      const safePt = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, cfg.spawnX, cfg.spawnY, rBoss, cfg.room || null, { clearance: cfg.clearance ?? 24 })
        : { x: cfg.spawnX, y: cfg.spawnY };
      bx = safePt.x;
      by = safePt.y;
    } else {
      const dg = this.dungeon, ds = this.dungeonState;
      const defPos = (dg && dg.bossPos) ? dg.bossPos : (m.bossPos || m.spawn);
      const safePt = (dg && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(dg, ds, defPos.x, defPos.y, rBoss, dg.bossRoom, { clearance: 28 })
        : { x: defPos.x, y: defPos.y };
      bx = safePt.x;
      by = safePt.y;
    }

    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.48, (Account.worldTier || 1) - 1);
    const bossHpMult = typeof BOSS_QUALITY_HP_MULT !== 'undefined' ? BOSS_QUALITY_HP_MULT : 2.15;
    const bossAtkMult = typeof BOSS_QUALITY_ATK_MULT !== 'undefined' ? BOSS_QUALITY_ATK_MULT : 1.45;
    const hp = cfg.hp ?? Math.round((mType === 'bloodwolf' ? (1900 + lv * 180) : mType === 'mimic' ? (1300 + lv * 145) : (1850 + lv * 195)) * wtM * (isEventBoss ? 1 : coopScale.hpMult) * bossHpMult);
    const atk = cfg.atk ?? Math.round((mType === 'bloodwolf' ? (24 + lv * 3.5) : mType === 'mimic' ? (20 + lv * 3.1) : (22 + lv * 3.5)) * wtM * (isEventBoss ? 1 : coopScale.atkMult) * bossAtkMult);
    const curFl = (this.dungeon && this.dungeon.floor) || this.currentFloor || 1;
    const isFloorBoss = !!cfg.isFloorBoss;
    const boss = {
      id: Math.random(),
      netId: this.allocNetId(),
      bossId: cfg.bossId || null,
      name,
      mType,
      bossSprite,
      fallbackMobSprite: cfg.fallbackMobSprite || null,
      fallbackScale: cfg.fallbackScale || null,
      subBossAuraColor: cfg.subBossAuraColor || null,
      subBossAuraFill: cfg.subBossAuraFill || null,
      mapId: cfg.mapId ?? m.id,
      ownerRoomId: cfg.ownerRoomId ?? null,
      x: bx, y: by,
      lastSafeX: bx, lastSafeY: by,
      r: rBoss,
      level: lv,
      hp, maxHp: hp,
      atk,
      def: cfg.def ?? Math.round(lv * 2.0),
      spd: cfg.spd ?? (mType === 'bloodwolf' ? 124 : mType === 'mimic' ? 112 : 96),
      isBoss: true,
      isFloorBoss,
      isFloorSubBoss: !!cfg.isFloorSubBoss,
      bossChapter: cfg.bossChapter ?? (isFloorBoss ? (cfg.mapId ?? m.id) : null),
      bossFloor: cfg.bossFloor ?? cfg.floorNum ?? (isFloorBoss ? curFl : null),
      floorNum: cfg.floorNum ?? cfg.bossFloor ?? (isFloorBoss ? curFl : null),
      isEventBoss,
      isMiniBoss: !!cfg.isMiniBoss,
      miniBossKey: cfg.miniBossKey || null,
      isRiftGuardian: !!cfg.isRiftGuardian,
      eventType: cfg.eventType || null,
      phase: 1,
      atkCd: cfg.atkCd ?? 1.5,
      pat: 0,
      hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0
    };
    if (cfg.drumSummonCd !== undefined) boss.drumSummonCd = cfg.drumSummonCd;
    if (cfg.splitTriggered !== undefined) boss.splitTriggered = !!cfg.splitTriggered;
    if (!isEventBoss && cfg.nextUltTimer !== undefined) boss.nextUltTimer = cfg.nextUltTimer;
    if (isFloorBoss && this.dungeonState) {
      this.dungeonState.bossSpawned = true;
      if (boss.isFloorSubBoss) this.dungeonState.floorSubBossSpawned = true;
    }

    this.enemies.push(boss);
    this.activeBoss = boss;
    SFX.play('boss');
    if (NetMgr.isHost()) {
      NetMgr.emitBossSpawn(boss.name, lv, m.id, boss.x, boss.y, isEventBoss, boss.mType);
    }
    return boss;
  },

  spawnMonolithWave() {
    const ml = this.monolith, m = this.currentMap;
    ml.wave++;
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const activeCap = this.getActiveMobCap();
    const activeReg = this.countActiveRegularMobs();
    const desiredCnt = ml.wave === 1 ? 8 : 10;
    const cnt = Math.min(desiredCnt, Math.max(6, activeCap - activeReg));
    const mlRm = (this.dungeon && typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(this.dungeon, ml.x, ml.y) : null;
    const maxSafeR = mlRm ? Math.max(70, Math.min(mlRm.w, mlRm.h) * 0.36) : 340;
    const squad = this.buildSquadComposition(m.id, cnt, { forceElite: ml.wave >= 2 ? true : (Math.random() < SQUAD_ELITE_CHANCE) });
    for (let i = 0; i < squad.length; i++) {
      const sq = squad[i];
      const a = (Math.PI * 2 / squad.length) * i;
      const distR = mlRm
        ? (sq.role === 'back' ? Math.min(250, maxSafeR) : Math.min(180, maxSafeR * 0.72))
        : (sq.role === 'back' ? 340 : 285);
      const rawX = ml.x + Math.cos(a) * distR, rawY = ml.y + Math.sin(a) * distR;
      const mPos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? (mlRm
            ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 17, mlRm, { clearance: 20 })
            : this.resolveEventSpawnPoint(rawX, rawY, 17, 60))
        : { x: rawX, y: rawY };
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 14;
      const mob = this.createMonster(sq.mType, lv, mPos.x, mPos.y, { mapId: m.id, isElite: sq.isElite, squadRole: sq.role, wtM });
      mob.isEventMob = true;
      this.enemies.push(mob);
    }
    UI.toast(`⛓️ Đấu Trường Phong Ấn — Đợt quái ${ml.wave}/3!`, 'text-fuchsia-300');
  },

  triggerRandomEvent(forcedType = null) {
    if (this.currentMap.isHub || this.currentMap.isDomain || this.activeEvent || (this.monolith && this.monolith.active)) return;
    const m = this.currentMap, p = this.p;
    const pRm = (this.dungeon && typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(this.dungeon, p.x, p.y) : null;
    const pool = ['bloodmoon', 'meteor_storm', 'caravan'];
    const type = (forcedType && pool.includes(forcedType)) ? forcedType : pool[randInt(0, pool.length - 1)];
    const safePt = (tx, ty, rad = 20, rmLock = null) => {
      if (this.dungeon && typeof DungeonGen !== 'undefined') {
        const sp = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, tx, ty, rad, rmLock, { clearance: 22 });
        const outBuf = this.findSafePosOutsidePortalBuffer(sp.x, sp.y, rad, rmLock, 220);
        return outBuf || sp;
      }
      return { x: tx, y: ty };
    };

    if (type === 'bloodmoon') {
      const spot = this.findEventFloorPointNearPlayer(190, 240, 46);
      this.activeEvent = {
        type: 'bloodmoon', title: '🩸 HUYẾT NGUYỆT GIÁNG LÂM',
        desc: 'Huyết Lang Vương đã giáng lâm ngay lập tức! Máu càng thấp càng cuồng nộ!',
        timer: 90, x: spot.x, y: spot.y, altar: null, gems: 0, bossSpawned: true
      };
      SFX.play('curse');
      this.summonBloodwolfBoss({ immediate: true, aroundPlayer: true, spawnPos: spot });
      UI.toast('🩸 HUYẾT NGUYỆT GIÁNG LÂM! HUYẾT LANG MA VƯƠNG ĐÃ XUẤT HIỆN NGAY LẬP TỨC!', 'text-rose-400');
    } else if (type === 'meteor_storm') {
      const crystals = [];
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i + rand(-0.3, 0.3);
        const rawX = clamp(p.x + Math.cos(a) * 280, m.border + 120, m.w - m.border - 120);
        const rawY = clamp(p.y + Math.sin(a) * 280, m.border + 120, m.h - m.border - 120);
        const cPos = safePt(rawX, rawY, 24);
        const maxHp = Math.round(280 + m.lvMin * 26);
        crystals.push({ x: cPos.x, y: cPos.y, hp: maxHp, maxHp });
      }
      const isEarlyCh = (m.id || 1) <= 3;
      this.activeEvent = {
        type: 'meteor_storm',
        title: isEarlyCh ? '☄️ MƯA THIÊN THẠCH QUỶ LỰC' : '☄️ MƯA THIÊN THẠCH HƯ KHÔNG',
        desc: isEarlyCh
          ? 'Thiên thạch nổ gây ST lên CẢ QUÁI & NGƯỜI! Phá hủy 3 Tinh Thể Ma Thạch để kết thúc!'
          : 'Thiên thạch nổ gây ST lên CẢ QUÁI & NGƯỜI! Phá hủy 3 Tinh Thể Vết Nứt để kết thúc!',
        timer: 50, meteorCd: 0.8, crystals
      };
      SFX.play('boss');
    } else { // Treasure Caravan
      let exitPos = null;
      if (this.dungeon && this.dungeon.rooms && this.dungeon.rooms.length > 0) {
        const validExitRooms = this.dungeon.rooms.filter(rm =>
          rm && !rm.secret && !rm.isAlcove &&
          rm.type !== 'boss' && rm.type !== 'goblin_camp' && rm.type !== 'hydra_den' && rm.type !== 'scorpion_den' &&
          rm.roomTag !== 'BOSS_MAIN' && rm.roomTag !== 'MINIBOSS' && rm.roomTag !== 'DOMAIN_PORTAL' &&
          distSq(p.x, p.y, rm.cx, rm.cy) >= 420 * 420 &&
          !this.isInDomainPortalSafeZone(rm.cx, rm.cy, 220)
        );
        if (validExitRooms.length > 0) {
          validExitRooms.sort((a, b) => Math.abs(dist(p.x, p.y, a.cx, a.cy) - 850) - Math.abs(dist(p.x, p.y, b.cx, b.cy) - 850));
          const targetRm = validExitRooms[0];
          exitPos = safePt(targetRm.cx, targetRm.cy, 28, targetRm);
        }
      }
      if (!exitPos) {
        exitPos = safePt(clamp(p.x + (p.x > m.w / 2 ? -950 : 950), m.border + 220, m.w - m.border - 220), clamp(p.y + rand(-300, 300), m.border + 220, m.h - m.border - 220), 28);
      }
      const lv = Math.max(m.lvMin, Account.heroes[p.id].level);
      const wtM = Math.pow(1.4, Account.worldTier - 1);
      const mobRmLock = (pRm && !pRm.secret && pRm.type !== 'boss') ? pRm : null;
      for (let i = 0; i < 3; i++) {
        const gPos = mobRmLock
          ? this.resolveEventSpawnPoint(p.x + rand(-110, 110), p.y + rand(-110, 110), 17, 60, mobRmLock)
          : safePt(p.x + rand(-140, 140), p.y + rand(-140, 140), 17);
        const hp = Math.round((150 + lv * 34) * wtM);
        this.enemies.push({
          id: Math.random(), mType: 'goblin', isCaravan: true, isEventMob: true, mapId: m.id,
          x: gPos.x, y: gPos.y, lastSafeX: gPos.x, lastSafeY: gPos.y, r: 17, level: lv,
          hp, maxHp: hp, atk: 5, def: 8, spd: 138, isElite: false, isBoss: false,
          coinCd: 0.4, atkCd: 99, hitFlash: 0, stun: 0, freeze: 0, slow: 0
        });
      }
      this.activeEvent = {
        type: 'caravan', title: '💰 ĐOÀN QUÁI KHO BÁU & BẪY MIMIC',
        desc: 'Hạ 3 Goblin Kho Báu trước khi chúng chui vào Cổng Thoát! Rương Khổng Lồ sẽ hiện ở cuối đường!',
        timer: 42, x: p.x, y: p.y, exitPortal: { x: exitPos.x, y: exitPos.y }, chest: null
      };
      SFX.play('loot', 4);
    }
    UI.toast(`${this.activeEvent.title} — ${this.activeEvent.desc}`, 'text-fuchsia-300');
  },

  finishMeteorStorm() {
    if (!this.activeEvent || this.activeEvent.type !== 'meteor_storm') return;
    const wasRiftSurprise = !!this.activeEvent.isRiftSurprise;
    Account.essence += 160;
    const it = LootSys.generate(Math.max(this.currentMap.lvMin, Account.heroes[this.p.id].level), null, 3, 60, null, this.p.id);
    this.safeLootDrop(this.p.x, this.p.y - 30, it, 90);
    this.activeEvent = null;
    if (wasRiftSurprise && this.riftState) {
      this.riftState.surpriseCleared = true;
      SFX.play('lvl');
      UI.toast('✅ Đã phá hủy cả 3 Tinh Thể & vượt qua Sự Kiện Bất Ngờ!', 'text-emerald-300');
      this.checkRiftFloorClear();
    } else {
      const earlyMsg = (this.currentMap && this.currentMap.id <= 3)
        ? '✨ Đã phá vỡ Kết Giới Ma Thạch! Nhận +160 Tinh Chất & Trang bị Sử Thi+!'
        : '✨ Đã đóng Vết Nứt Hư Không! Nhận +160 Tinh Chất & Trang bị Sử Thi+!';
      UI.toast(earlyMsg, 'text-fuchsia-300');
    }
  },

  openCaravanChest() {
    const ev = this.activeEvent;
    if (!ev || ev.type !== 'caravan' || !ev.chest || ev.chest.opened) return;
    ev.chest.opened = true;
    const cx = ev.chest.x, cy = ev.chest.y;
    const lv = Math.max(this.currentMap.lvMin, Account.heroes[this.p.id].level);

    const realChance = typeof MIMIC_CHEST_REAL_CHANCE !== 'undefined' ? MIMIC_CHEST_REAL_CHANCE : 0.01;
    if (Math.random() < realChance) {
      // 1.0% Rương Kho Báu Đặc Biệt — bảng drop 2 / 8 / 25 / 35 / 20 / 10% (+0)!
      SFX.play('lvl');
      const jackGold = Math.round(1400 * GOLD_DROP_MULT);
      Account.gold += jackGold;
      const dropCh = clamp(Math.floor(this.currentMap.isRift ? (((this.riftState ? this.riftState.floor : 1) - 1) % 7) + 1 : (this.currentMap.id || 1)), 1, 7);
      for (let i = 0; i < 3; i++) {
        const it = LootSys.generateMimicChestItem ? LootSys.generateMimicChestItem(dropCh, this.p.id) : LootSys.generateTreasureChestItem(dropCh, this.p.id);
        this.safeLootDrop(cx + rand(-40, 40), cy + rand(-40, 40), it, 100);
      }
      if (NetMgr.isHost()) {
        NetMgr.emitPersonalLoot(
          { x: cx, y: cy, level: lv, isBoss: false },
          0, jackGold, 0, false, null, { ch: dropCh, isTreasureChest: true, isMimicChest: true, isMimicReal: true, chestQty: 3 }
        );
      }
      Pools.spawnFloat(cx, cy - 42, '✨ RƯƠNG THẬT 1%!', '#fde047', 18, 1.4, true);
      UI.toast('✨ RƯƠNG THẬT 1%! Kho báu đã mở!', 'text-amber-300');
      this.activeEvent = null;
    } else {
      // 99.0% Bẫy Boss Rương Giả (Mimic King) — spawn ngay tại chính xác (chest.x, chest.y)!
      const mimic = this.spawnBoss({
        name: 'Vua Rương Quái Vật (Mimic King)',
        mType: 'mimic',
        bossSprite: 'mimic_king',
        spawnX: cx,
        spawnY: cy,
        isEventBoss: true,
        eventType: 'caravan',
        r: 44,
        level: lv + 4,
        spd: 112
      });
      if (mimic) {
        Pools.spawnHitVfx('fx_explosion_fire', mimic.x, mimic.y, 190, 0.36, { additive: false, scaleFrom: 0.55, scaleTo: 1.25, color: '#f97316' });
        this.slashArcs.push({ x: mimic.x, y: mimic.y, angle: 0, r: 120, life: 0.30, maxLife: 0.30, color: '#f97316', full: true });
        for (let k = 0; k < 14; k++) {
          const pa = (Math.PI * 2 / 14) * k;
          Pools.spawnParticle(mimic.x, mimic.y, Math.cos(pa) * rand(90, 210), Math.sin(pa) * rand(90, 210), 0.42, k % 2 === 0 ? '#f97316' : '#fde047', rand(4, 7));
        }
        if (NetMgr.isHost()) NetMgr.emitVfxAoe(mimic.x, mimic.y, 125, '#f97316');
        // Đẩy nhẹ người chơi lùi 65px để không bị kẹt chồng hitbox ngay frame đầu
        const actors = this.getActiveActors();
        for (let ai = 0; ai < actors.length; ai++) {
          const act = actors[ai];
          if (!act || act.downed) continue;
          const dxA = act.x - mimic.x, dyA = act.y - mimic.y;
          const dA = Math.hypot(dxA, dyA);
          if (dA < 135) {
            const ang = dA > 1 ? Math.atan2(dyA, dxA) : (Math.PI * 0.5 + ai * 0.8);
            const pushDist = dA < (mimic.r + (act.r || 18) + 8 - 65) ? (mimic.r + (act.r || 18) + 8 - dA) : 65;
            this.moveActorClamped(act, act.x + Math.cos(ang) * pushDist, act.y + Math.sin(ang) * pushDist);
            if (act === this.p) act.iFrame = Math.max(act.iFrame || 0, 0.4);
            if (NetMgr.isHost() && act !== this.p && act.id) {
              NetMgr.emitPlayerTeleport(act.id, this.currentMap.id, act.x, act.y);
            }
          }
        }
      }
      ev.desc = 'BẪY MIMIC 99%! Tiêu diệt Vua Rương Quái Vật để đoạt kho báu!';
      ev.timer = 60;
      UI.toast('🧰 CẨN THẬN! Rương Khổng Lồ (99%) biến hình thành VUA RƯƠNG QUÁI VẬT!', 'text-rose-400');
    }
  },

  getNearestTargetPlayer(x, y) {
    let best = this.p;
    let bestDSq = (this.p && !this.p.downed) ? distSq(x, y, this.p.x, this.p.y) : 1e12;
    if (NetMgr.isHost()) {
      for (const cp of this.coopPlayers.values()) {
        if (cp.downed) continue;
        const d2 = distSq(x, y, cp.x, cp.y);
        if (d2 < bestDSq) { bestDSq = d2; best = cp; }
      }
    }
    return best || this.p;
  },

  moveEntityInWorld(curX, curY, targetX, targetY, r = 16) {
    const m = this.currentMap, pad = m.border + r;
    const tx = clamp(targetX, pad, m.w - pad), ty = clamp(targetY, pad, m.h - pad);
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      return DungeonGen.moveWithSliding(this.dungeon, this.dungeonState, curX, curY, tx, ty, r);
    }
    return { x: tx, y: ty };
  },

  spawnDungeonRoomWave(rm, waveNum = 1, sealPillar = null) {
    if (!rm || !this.currentMap) return [];
    const m = this.currentMap;
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    // Tăng gấp đôi mỗi đợt phòng Phong Ấn / Phục Kích lên 8–10 quái phối hợp Tổ Đội
    const count = sealPillar ? 10 : (waveNum === 2 ? 10 : 8);
    const squad = this.buildSquadComposition(m.id, count, {
      forceElite: (sealPillar || waveNum === 2) ? true : (Math.random() < SQUAD_ELITE_CHANCE)
    });
    const ids = [];
    const isLockdown = !sealPillar && rm.type === 'lockdown';
    for (let i = 0; i < squad.length; i++) {
      const sq = squad[i];
      const a = (Math.PI * 2 / squad.length) * i + rand(-0.22, 0.22);
      const maxRad = Math.max(48, Math.min(rm.w, rm.h) * 0.34);
      const rad = sq.role === 'back'
        ? rand(Math.min(maxRad * 0.72, 110), maxRad)
        : rand(Math.min(50, maxRad * 0.45), Math.min(maxRad * 0.62, 95));
      const profR = (typeof MOB_PROFILES !== 'undefined' && MOB_PROFILES[sq.mType]) ? MOB_PROFILES[sq.mType].r : 16;
      const rMob = Math.round(profR * (sq.isElite ? 1.28 : 1.0));
      const tx = rm.cx + Math.cos(a) * rad, ty = rm.cy + Math.sin(a) * rad;
      const pos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, tx, ty, rMob, rm, { clearance: 26 })
        : this.moveEntityInWorld(rm.cx, rm.cy, tx, ty, rMob);
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 15 + (waveNum === 2 ? 2 : 0);
      const mob = this.createMonster(sq.mType, lv, pos.x, pos.y, {
        mapId: m.id, isElite: sq.isElite, squadRole: sq.role, wtM, coopScale, r: rMob,
        roomGuard: true, ownerRoomId: isLockdown ? rm.id : undefined
      });
      this.enemies.push(mob);
      ids.push(mob.id);
    }
    return ids;
  },

  executeDungeonInteract(kind, payload = null, actor = this.p) {
    if (!this.dungeon || !this.dungeonState) return false;
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    if (kind === 'patrol_shard' && dg.patrolShards && dg.patrolShards.length > 0) {
      const shId = payload && payload.shardId;
      const sh = shId
        ? dg.patrolShards.find(s => s && s.id === shId && !s.collected)
        : dg.patrolShards.find(s => s && !s.collected && actor && dist(actor.x, actor.y, s.x, s.y) <= 130);
      if (sh) return this.collectPatrolShard(sh);
      return false;
    }
    if (kind === 'campfire' && dg.campfire) {
      dg.campfire.lit = true;
      ds.campfireLit = true;
      this.mazeCheckpoint = { x: dg.campfire.x, y: dg.campfire.y };
      const allActors = [this.p, ...this.coopPlayers.values()];
      for (const a of allActors) {
        if (!a) continue;
        const ast = this.getActorStats(a);
        a.hp = ast.maxHp || a.maxHp;
        a.mp = ast.maxMp || a.maxMp || 120;
        this.grantActorShield(a, Math.round((ast.maxHp || a.maxHp) * 0.25), SHIELD_DURATION_SEC, { skipPowerBonus: true });
      }
      SFX.play('lvl');
      if (NetMgr.isHost()) {
        NetMgr.emitTeamBuff(99999, 250, '🔥 Lửa Trại');
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
      UI.toast('🔥 Đã thắp Lửa Trại! Hồi đầy HP/MP toàn đội & lưu Điểm Hồi Sinh Mê Cung!', 'text-amber-300');
      return true;
    }
    if (kind === 'shortcut_lever' && dg.shortcutLever) {
      dg.shortcutLever.pulled = true;
      ds.shortcutOpened = true;
      if (dg.shortcutGate) dg.shortcutGate.opened = true;
      SFX.play('lvl');
      if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      UI.toast('⛓️ Cần gạt kích hoạt! Cổng Đường Tắt nối với Phòng Xuất Phát đã mở!', 'text-sky-300');
      return true;
    }
    if (kind === 'stele' && dg.secretSteles && dg.secretSteles[0]) {
      const stObj = dg.secretSteles[0];
      ds.claimedSteles = ds.claimedSteles || {};
      if (!ds.claimedSteles[stObj.id] && !stObj.claimed) {
        stObj.claimed = true;
        ds.claimedSteles[stObj.id] = true;
        Account.grantSteleSkillPoint(m.id);
        SFX.play('lvl');
        Pools.spawnFloat(stObj.x, stObj.y - 40, '+1 ✨ ĐIỂM KỸ NĂNG!', '#fde047', 20, 1.3, true);
        if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        return true;
      }
    }
    if (kind === 'maze_chest' && dg.chests) {
      const ch = dg.chests.find(c => !c.opened && dist((actor || this.p).x, (actor || this.p).y, c.x, c.y) < 130);
      if (ch) {
        ch.opened = true;
        ds.openedChests[ch.id] = true;
        const dropCh = clamp(Math.floor(m.id || 1), 1, 7);
        const it = LootSys.generateTreasureChestItem(dropCh, this.p.id);
        this.safeLootDrop(ch.x, ch.y + 16, it, 120);
        const chestGold = Math.round((350 + Account.worldTier * 150) * GOLD_DROP_MULT);
        Account.gold += chestGold;
        SFX.play('loot', it.rarity);
        UI.toast(`🧰 Mở Rương Kho Báu nhận +${fmt(chestGold)}🪙 & [${RARITIES[it.rarity].name}] ${it.name} (+0)!`, 'text-amber-300');
        if (NetMgr.isHost()) {
          NetMgr.emitDungeonState(this.getSerializableDungeonState());
          NetMgr.emitPersonalLoot(
            { x: ch.x, y: ch.y, level: Math.max(m.lvMin || 1, Account.heroes[this.p.id].level), isBoss: false },
            0, chestGold, 0, false, null, { ch: dropCh, isTreasureChest: true, chestQty: 1 }
          );
        }
        return true;
      }
    }
    if (kind === 'boss_ritual') {
      const broken = (ds.brokenSeals || []).filter(Boolean).length;
      if (broken < 3) {
        UI.toast(`🔒 Còn ${3 - broken} Trụ Phong Ấn chưa phá!`, 'text-amber-300');
        return false;
      }
      if (m.id === 2 && !(Account.isCh2TreantUnlocked && Account.isCh2TreantUnlocked())) {
        const ch2Cnt = Account.getCh2SealCount ? Account.getCh2SealCount() : 0;
        UI.toast(`🔒 Phải đánh bại Mãng Xà 5 Đầu và Bọ Cạp Chúa Đầm Lầy (${ch2Cnt}/2) để phá phong ấn Cổ Thụ!`, 'text-emerald-300');
        return false;
      }
      if (m.id === 6 && ds.iceCrystalsHp && ds.iceCrystalsHp.some(hp => hp > 0)) {
        UI.toast('❄️ Hãy đánh vỡ 3 Pha Lê Băng quanh phòng trước!', 'text-cyan-300');
        return false;
      }
      if (this.getBossCooldownSec(m.id) > 0) {
        UI.toast(`⏳ ${m.bossName} đang tái tạo (${Math.ceil(this.getBossCooldownSec(m.id))}s)!`, 'text-amber-300');
        return false;
      }
      if (ds.bossRitualState === 'idle') {
        this.startBossRitual();
        return true;
      }
    }
    if (kind === 'goblin_war_drum' && dg.goblinCamp) {
      if (ds.goblinCampState === 'active') return false;
      const mbCd = Math.ceil(this.getMiniBossCooldownSec('goblin_warlord'));
      if (mbCd > 0) {
        UI.toast(`⏳ Thủ Lĩnh Goblin Bạo Chúa đang hồi sinh (${mbCd}s)!`, 'text-amber-300');
        return false;
      }
      const aliveG = this.getGoblinCampAliveGuards();
      if (aliveG > 0) {
        UI.toast(`⚠️ Hãy hạ sạch ${aliveG} lính gác Goblin trước khi đánh Trống Chiến!`, 'text-amber-300');
        return false;
      }
      this.startGoblinWarlordEncounter();
      return true;
    }
    if (kind === 'hydra_nest' && dg.hydraDen) {
      if (ds.hydraDenState === 'active') return false;
      const hCd = Math.ceil(this.getMiniBossCooldownSec('swamp_hydra'));
      if (hCd > 0) {
        UI.toast(`⏳ Mãng Xà 5 Đầu đang hồi sinh (${hCd}s)!`, 'text-lime-300');
        return false;
      }
      const aliveH = this.getCh2DenAliveGuards('hydra');
      if (aliveH > 0) {
        UI.toast(`⚠️ Hãy dọn sạch ${aliveH} quái canh Hang Mãng Xà trước!`, 'text-amber-300');
        return false;
      }
      this.startCh2MiniBossEncounter('hydra');
      return true;
    }
    if (kind === 'scorpion_nest' && dg.scorpionDen) {
      if (ds.scorpionDenState === 'active') return false;
      const sCd = Math.ceil(this.getMiniBossCooldownSec('swamp_scorpion_boss'));
      if (sCd > 0) {
        UI.toast(`⏳ Bọ Cạp Chúa Đầm Lầy đang hồi sinh (${sCd}s)!`, 'text-purple-300');
        return false;
      }
      const aliveS = this.getCh2DenAliveGuards('scorpion');
      if (aliveS > 0) {
        UI.toast(`⚠️ Hãy dọn sạch ${aliveS} quái canh Hố Bọ Cạp Độc trước!`, 'text-amber-300');
        return false;
      }
      this.startCh2MiniBossEncounter('scorpion');
      return true;
    }
    if (kind === 'use_oasis_elixir' && actor) {
      const def = (typeof SPECIAL_ITEMS !== 'undefined' && SPECIAL_ITEMS.oasis_elixir)
        ? SPECIAL_ITEMS.oasis_elixir
        : { healPct: 0.55, immuneSec: 6.0 };
      const stA = this.getActorStats(actor);
      actor.sandstormBlind = 0;
      actor.sandstormBurn = 0;
      actor.sandstormImmune = def.immuneSec || 6.0;
      const hAmt = Math.round(((stA && stA.maxHp) || actor.maxHp || 200) * (def.healPct || 0.55));
      this.healActor(actor, hAmt, { isDirectSkillHeal: true });
      Pools.spawnFloat(actor.x, this.playerFloatY(actor, 52), '💧 CAM LỘ ỐC ĐẢO!', '#2dd4bf', 15, 1.0, true);
      return true;
    }
    if (kind === 'bone_dragon_nest' && dg.boneGraveyard) {
      if (ds.boneGraveyardState === 'active') return false;
      const bdCd = Math.ceil(this.getMiniBossCooldownSec('bone_dragon'));
      if (bdCd > 0) {
        UI.toast(`⏳ Rồng Xương Sa Mạc đang hồi sinh (${bdCd}s)!`, 'text-amber-300');
        return false;
      }
      this.startBoneDragonEncounter();
      return true;
    }
    if (kind === 'use_boss_reset_token') {
      const bk = (payload && payload.bossKey) || this.getNearbyResettableBossKey();
      if (!bk) return false;
      Account.clearBossRespawn(bk);
      if (bk === 'goblin_warlord') {
        this.bossWaitingRespawn.goblin_warlord = false;
        if (ds.goblinCampState === 'defeated') ds.goblinCampState = 'idle';
        UI.toast('⏳ Đã dùng Lệnh Bài Tái Chiến! Trống Chiến Goblin đã hồi phục — có thể tái chiến ngay!', 'text-rose-300');
      } else if (bk === 'swamp_hydra') {
        this.bossWaitingRespawn.swamp_hydra = false;
        if (ds.hydraDenState === 'defeated') ds.hydraDenState = 'idle';
        UI.toast('⏳ Đã dùng Lệnh Bài Tái Chiến! Mãng Xà 5 Đầu đã sẵn sàng tái chiến tại Miếu Độc Xà!', 'text-lime-300');
      } else if (bk === 'swamp_scorpion_boss') {
        this.bossWaitingRespawn.swamp_scorpion_boss = false;
        if (ds.scorpionDenState === 'defeated') ds.scorpionDenState = 'idle';
        UI.toast('⏳ Đã dùng Lệnh Bài Tái Chiến! Bọ Cạp Chúa Đầm Lầy đã sẵn sàng tái chiến ngay!', 'text-purple-300');
      } else if (bk === 'bone_dragon') {
        this.bossWaitingRespawn.bone_dragon = false;
        if (ds.boneGraveyardState === 'defeated') ds.boneGraveyardState = 'idle';
        UI.toast('⏳ Đã dùng Lệnh Bài Tái Chiến! Rồng Xương Sa Mạc đã sẵn sàng tái chiến tại Nghĩa Địa Xương!', 'text-amber-300');
      } else if (bk === 'desert_stalker') {
        this.bossWaitingRespawn.desert_stalker = false;
        if (ds.stalkerState === 'defeated') ds.stalkerState = 'idle';
        UI.toast('⏳ Đã dùng Lệnh Bài Tái Chiến! Sát Thủ Sa Mạc sẵn sàng phục kích trở lại!', 'text-rose-300');
      } else {
        const chM = String(bk).match(/^boss_ch(\d+)$/);
        const mid = chM ? Number(chM[1]) : m.id;
        this.bossWaitingRespawn[bk] = false;
        this.bossWaitingRespawn[mid] = false;
        if (m.id === mid && ds.bossRitualState === 'defeated') ds.bossRitualState = 'idle';
        UI.toast(`⏳ Đã dùng Lệnh Bài Tái Chiến! ${getMapDef(mid).bossName} đã sẵn sàng khiêu chiến lại ngay!`, 'text-rose-300');
      }
      SFX.play('lvl');
      if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      return true;
    }
    if (kind === 'ch1_puzzle_chest' && dg.ch1Puzzle && ds.ch1Puzzle) {
      if (!ds.ch1Puzzle.solved) {
        UI.toast('🔒 Rương Cổ Vật bị phong ấn! Hãy đọc Bia Đá và đánh thường 3 Trụ Cổ đúng thứ tự!', 'text-amber-300');
        return false;
      }
      if (ds.ch1Puzzle.chestOpened) return false;
      ds.ch1Puzzle.chestOpened = true;
      if (Account.solveForestRunes) Account.solveForestRunes();
      const chPos = dg.ch1Puzzle.chestPos || { x: this.p.x, y: this.p.y };
      const rewardCfg = (typeof STORY_CH1 !== 'undefined' && STORY_CH1.puzzles && STORY_CH1.puzzles.forestRunes && STORY_CH1.puzzles.forestRunes.reward) || { gold: 200 };
      const goldAmt = rewardCfg.gold || 200;
      Account.gold += goldAmt;
      if (Account.addPotion) Account.addPotion('potion_hp', 2, 99);
      const it = LootSys.generateTreasureChestItem(1, this.p.id);
      if (it) this.safeLootDrop(chPos.x, chPos.y + 18, it, 120);
      SFX.play('loot', it ? it.rarity : 4);
      Pools.spawnFloat(chPos.x, chPos.y - 34, `+${goldAmt}🪙  +2🧪`, '#fde047', 16, 1.3, true);
      const itemLabel = it ? `[${RARITIES[it.rarity].name}] ${it.name}` : 'Trang bị Cổ Vật';
      UI.toast(`🏆 Mở Rương Cổ Vật Chiến Tranh: +${goldAmt}🪙, +2x Bình Máu & ${itemLabel}!`, 'text-amber-300');
      if (NetMgr.isHost()) {
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
        NetMgr.emitPersonalLoot(
          { x: chPos.x, y: chPos.y, level: Math.max(1, Account.heroes[this.p.id].level), isBoss: false },
          0, goldAmt, 0, false, null, { ch: 1, isTreasureChest: true, chestQty: 1 }
        );
      }
      if (typeof STORY_CH1 !== 'undefined' && STORY_CH1.puzzles && STORY_CH1.puzzles.forestRunes && !Account.hasSeenScene('ch1_puzzle_chest_lore') && typeof UI !== 'undefined' && UI.openCutscene) {
        const fr = STORY_CH1.puzzles.forestRunes;
        const loreLines = [
          { speaker: fr.successLoreTitle || 'Sử Ký Chiến Tranh Cổ', title: 'Cổ Vật Chiến Tranh', side: 'center', color: '#fde047', text: fr.successLore },
          { speaker: 'Lyra', title: 'Pháp Sư Thời Không', side: 'right', color: '#60a5fa', text: String(fr.lyraReaction || '').replace(/^Lyra:\s*"?|"$/g, '') }
        ];
        UI.openCutscene(loreLines, { title: fr.successLoreTitle || 'Sử Ký Chiến Tranh Cổ', sceneId: 'ch1_puzzle_chest_lore' });
      }
      Account.save(false);
      return true;
    }
    return false;
  },

  startGoblinWarlordEncounter() {
    if (!this.dungeon || !this.dungeon.goblinCamp || !this.dungeonState) return false;
    const dg = this.dungeon, ds = this.dungeonState, gc = dg.goblinCamp, m = this.currentMap;
    if (ds.goblinCampState === 'active') return false;
    ds.goblinCampState = 'active';

    // Pull any party players hovering in camp doorway safely inside the palisade arena
    const actors = [this.p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
    const rm = gc.room;
    for (const a of actors) {
      if (!a || a.downed) continue;
      const near = a.x >= rm.x - 50 && a.x <= rm.x + rm.w + 50 && a.y >= rm.y - 50 && a.y <= rm.y + rm.h + 50;
      const inside = a.x >= rm.x + 56 && a.x <= rm.x + rm.w - 56 && a.y >= rm.y + 56 && a.y <= rm.y + rm.h - 56;
      if (near && !inside) {
        const safeA = DungeonGen.findSafeSpawnPoint(dg, ds, gc.drumPos.x, gc.drumPos.y + 95, a.r || 18, rm);
        a.x = safeA.x; a.y = safeA.y; a.lastSafeX = safeA.x; a.lastSafeY = safeA.y;
        if (a !== this.p && NetMgr.isHost()) NetMgr.emitPlayerTeleport(a.id, m.id, a.x, a.y);
      }
    }

    // Resonant war drum beat VFX + shockwave
    SFX.play('boss');
    this.shake = Math.max(this.shake, 10);
    this.slashArcs.push({ x: gc.drumPos.x, y: gc.drumPos.y, angle: 0, r: 165, life: 0.36, maxLife: 0.36, color: '#fb923c', full: true });
    Pools.spawnHitVfx('boss_ult_shockwave', gc.drumPos.x, gc.drumPos.y, 240, 0.36, { additive: true, scaleFrom: 0.35, scaleTo: 1.25, color: '#fb923c' });

    // Spawn Thủ Lĩnh Goblin Bạo Chúa leaping from Commander Tent + 4 Goblin Cận Vệ!
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const lv = Math.max(12, Math.round(m.lvMax * 0.85) + (Account.worldTier - 1) * 18);
    const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
    const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
    const hp = Math.round((1350 + lv * 145) * wtM * coopScale.hpMult * mbHpMult);
    const atk = Math.round((20 + lv * 3.0) * wtM * coopScale.atkMult * mbAtkMult);
    const landX = gc.drumPos.x, landY = gc.drumPos.y - 42;
    const warlord = {
      id: Math.random(),
      netId: this.allocNetId(),
      name: 'Thủ Lĩnh Goblin Bạo Chúa',
      mType: 'goblin_warlord',
      bossSprite: 'goblin_warlord',
      mapId: m.id,
      ownerRoomId: gc.roomId,
      x: gc.tentPos.x, y: gc.tentPos.y,
      r: 44, level: lv, hp, maxHp: hp, atk, def: Math.round(lv * 1.8),
      spd: 122, isBoss: true, isMiniBoss: true, phase: 1,
      atkCd: 1.1, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0,
      facing: 1, chargeGhosts: [],
      // Dramatic leap from Commander Tent into arena!
      wlState: {
        kind: 'intro_leap',
        t: 0, dur: 0.55,
        sx: gc.tentPos.x, sy: gc.tentPos.y,
        tx: landX, ty: landY
      }
    };
    this.enemies.push(warlord);
    this.activeBoss = warlord;

    // 4 Goblin Cận Vệ leaping beside him (gấp đôi từ 2)
    const guardOffsets = [[-96, 30], [96, 30], [-124, -26], [124, -26]];
    for (let gi = 0; gi < guardOffsets.length; gi++) {
      const gx = clamp(landX + guardOffsets[gi][0], rm.x + 56, rm.x + rm.w - 56);
      const gy = clamp(landY + guardOffsets[gi][1], rm.y + 56, rm.y + rm.h - 56);
      const guard = this.createMonster('goblin_club', Math.max(1, lv - 2), gx, gy, {
        mapId: m.id, ownerRoomId: gc.roomId, roomGuard: true, wtM, coopScale
      });
      this.enemies.push(guard);
    }

    UI.toast('🥁 TIẾNG TRỐNG CHIẾN VANG LÊN! Rào cọc gỗ đã khóa — THỦ LĨNH GOBLIN BẠO CHÚA xuất trận!', 'text-orange-300');
    if (NetMgr.isHost()) {
      NetMgr.emitBossSpawn(warlord.name, lv, m.id);
      NetMgr.emitDungeonState(this.getSerializableDungeonState());
    }
    if (m.id === 1 && typeof STORY_CH1 !== 'undefined' && !Account.hasSeenScene('ch1_goblin_intro') && UI.openCutscene) {
      Account.advanceCh1Step(4);
      UI.openCutscene('ch1_goblin_intro', {
        title: 'Hồi IV • Trận Chiến Doanh Trại Goblin',
        advanceToStep: 4
      });
      if (NetMgr.isHost() && NetMgr.emitStorySync) {
        NetMgr.emitStorySync('ch1_goblin_intro', 4, 'Hồi IV • Trận Chiến Doanh Trại Goblin');
      }
    }
    return true;
  },

  startCh2MiniBossEncounter(which) {
    if (!this.dungeon || !this.dungeonState) return false;
    const isHydra = which === 'hydra';
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    const den = isHydra ? dg.hydraDen : dg.scorpionDen;
    if (!den) return false;
    if ((isHydra ? ds.hydraDenState : ds.scorpionDenState) === 'active') return false;
    if (isHydra) ds.hydraDenState = 'active';
    else ds.scorpionDenState = 'active';

    const rm = den.room;
    const actors = [this.p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
    for (const a of actors) {
      if (!a || a.downed) continue;
      const near = a.x >= rm.x - 50 && a.x <= rm.x + rm.w + 50 && a.y >= rm.y - 50 && a.y <= rm.y + rm.h + 50;
      const inside = a.x >= rm.x + 56 && a.x <= rm.x + rm.w - 56 && a.y >= rm.y + 56 && a.y <= rm.y + rm.h - 56;
      if (near && !inside) {
        const safeA = DungeonGen.findSafeSpawnPoint(dg, ds, den.nestPos.x, den.nestPos.y + 92, a.r || 18, rm);
        a.x = safeA.x; a.y = safeA.y; a.lastSafeX = safeA.x; a.lastSafeY = safeA.y;
        if (a !== this.p && NetMgr.isHost()) NetMgr.emitPlayerTeleport(a.id, m.id, a.x, a.y);
      }
    }

    SFX.play('boss');
    this.shake = Math.max(this.shake, 10);
    const burstCol = isHydra ? '#a855f7' : '#22c55e';
    this.slashArcs.push({ x: den.nestPos.x, y: den.nestPos.y, angle: 0, r: 175, life: 0.36, maxLife: 0.36, color: burstCol, full: true });
    Pools.spawnHitVfx('boss_ult_shockwave', den.nestPos.x, den.nestPos.y, 240, 0.36, { additive: true, scaleFrom: 0.35, scaleTo: 1.25, color: burstCol });

    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const lv = Math.max(24, Math.round(m.lvMax * 0.92) + (Account.worldTier - 1) * 18);
    const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
    const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
    const hp = Math.round((isHydra ? (1680 + lv * 175) : (1540 + lv * 162)) * wtM * coopScale.hpMult * mbHpMult);
    const atk = Math.round((isHydra ? (22 + lv * 3.3) : (23 + lv * 3.4)) * wtM * coopScale.atkMult * mbAtkMult);
    const sp = DungeonGen.findSafeSpawnPoint(dg, ds, den.spawnPos.x, den.spawnPos.y, 46, rm, { clearance: 24 });

    const boss = {
      id: Math.random(),
      netId: this.allocNetId(),
      name: isHydra ? 'Mãng Xà 5 Đầu' : 'Bọ Cạp Chúa Đầm Lầy',
      mType: isHydra ? 'swamp_hydra' : 'swamp_scorpion_boss',
      bossSprite: isHydra ? 'swamp_hydra' : 'swamp_scorpion_boss',
      mapId: m.id,
      ownerRoomId: den.roomId,
      x: sp.x, y: sp.y, lastSafeX: sp.x, lastSafeY: sp.y,
      r: isHydra ? 46 : 44, level: lv, hp, maxHp: hp, atk,
      def: Math.round(lv * (isHydra ? 2.0 : 2.2)),
      spd: isHydra ? 92 : 140,
      isBoss: true, isMiniBoss: true,
      miniBossKey: isHydra ? 'swamp_hydra' : 'swamp_scorpion_boss',
      phase: 1, atkCd: isHydra ? 1.0 : 0.9, pat: 0,
      hitFlash: 0, stun: 0, freeze: 0, slow: 0, root: 0, heavySlow: 0, armorBreak: 0,
      facing: 1, burrowed: false, coiling: false, dashTrailVfx: false,
      hyState: null, scState: null
    };
    this.enemies.push(boss);
    this.activeBoss = boss;
    UI.toast(
      isHydra
        ? '🐍 MIẾU ĐỘC XÀ RUNG CHUYỂN! MÃNG XÀ 5 ĐẦU trồi lên từ đầm lầy độc!'
        : '🦂 MẶT ĐẤT NỨT TOÁC! BỌ CẠP CHÚA ĐẦM LẦY lao ra săn mồi!',
      isHydra ? 'text-lime-300' : 'text-purple-300'
    );
    if (NetMgr.isHost()) {
      NetMgr.emitBossSpawn(boss.name, lv, m.id);
      NetMgr.emitDungeonState(this.getSerializableDungeonState());
    }
    return true;
  },

  startBoneDragonEncounter() {
    if (!this.dungeon || !this.dungeon.boneGraveyard || !this.dungeonState) return false;
    const dg = this.dungeon, ds = this.dungeonState, bg = dg.boneGraveyard, m = this.currentMap;
    if (ds.boneGraveyardState === 'active') return false;
    ds.boneGraveyardState = 'active';
    const rm = bg.room;
    const actors = [this.p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
    for (const a of actors) {
      if (!a || a.downed) continue;
      const near = a.x >= rm.x - 50 && a.x <= rm.x + rm.w + 50 && a.y >= rm.y - 50 && a.y <= rm.y + rm.h + 50;
      const inside = a.x >= rm.x + 56 && a.x <= rm.x + rm.w - 56 && a.y >= rm.y + 56 && a.y <= rm.y + rm.h - 56;
      if (near && !inside) {
        const safeA = DungeonGen.findSafeSpawnPoint(dg, ds, bg.nestPos.x, bg.nestPos.y + 92, a.r || 18, rm);
        a.x = safeA.x; a.y = safeA.y; a.lastSafeX = safeA.x; a.lastSafeY = safeA.y;
        if (a !== this.p && NetMgr.isHost()) NetMgr.emitPlayerTeleport(a.id, m.id, a.x, a.y);
      }
    }
    SFX.play('boss');
    this.shake = Math.max(this.shake, 10);
    this.slashArcs.push({ x: bg.nestPos.x, y: bg.nestPos.y, angle: 0, r: 175, life: 0.36, maxLife: 0.36, color: '#22d3ee', full: true });
    Pools.spawnHitVfx('boss_ult_shockwave', bg.nestPos.x, bg.nestPos.y, 240, 0.36, { additive: true, scaleFrom: 0.35, scaleTo: 1.25, color: '#22d3ee' });
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const lv = Math.max(36, Math.round(m.lvMax * 0.92) + (Account.worldTier - 1) * 18);
    const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
    const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
    const hp = Math.round((1920 + lv * 188) * wtM * coopScale.hpMult * mbHpMult);
    const atk = Math.round((25 + lv * 3.5) * wtM * coopScale.atkMult * mbAtkMult);
    const sp = DungeonGen.findSafeSpawnPoint(dg, ds, bg.spawnPos.x, bg.spawnPos.y, 48, rm, { clearance: 24 });
    const boss = this.spawnBoss({
      name: 'Rồng Xương Sa Mạc',
      mType: 'bone_dragon',
      bossSprite: 'bone_dragon',
      mapId: m.id,
      spawnX: sp.x,
      spawnY: sp.y,
      room: rm,
      clearance: 24,
      isEventBoss: false,
      isMiniBoss: true,
      miniBossKey: 'bone_dragon',
      ownerRoomId: bg.roomId,
      r: 48,
      level: lv,
      hp,
      atk,
      def: Math.round(lv * 2.2),
      spd: 108
    });
    if (boss) {
      boss.isMiniBoss = true;
      boss.miniBossKey = 'bone_dragon';
      boss.ownerRoomId = bg.roomId;
      UI.toast('🐉 HÀM RỒNG RUNG CHUYỂN! RỒNG XƯƠNG SA MẠC vươn mình khỏi đống xương cổ!', 'text-cyan-300');
      if (NetMgr.isHost()) {
        NetMgr.emitBossSpawn(boss.name, lv, m.id);
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
    }
    return true;
  },

  getStalkerAmbushChance(elapsed = this.mapElapsed) {
    const extraTicks = elapsed > 20 ? Math.floor((elapsed - 20) / 2.0) : 0;
    return Math.min(0.25, 0.04 + extraTicks * 0.02);
  },

  canTriggerStalkerAmbush(now = Date.now()) {
    const m = this.currentMap, ds = this.dungeonState;
    if (!m || m.id !== 3 || m.isHub || m.isDomain || m.isRift || NetMgr.isClient()) return false;
    if ((this.mapElapsed || 0) < 12) return false;
    if (this.bossCutscene || (ds && ds.bossRitualState === 'active')) return false;
    if (this.enemies && this.enemies.some(e => e && e.hp > 0 && (e.mType === 'sand_sorcerer' || e.mType === 'desert_stalker'))) return false;
    if (this._stalkerPendingAmbush || this.stalkerDarknessActive || (ds && (ds.stalkerState === 'active' || ds.stalkerState === 'ambush'))) return false;
    if ((now - ((typeof Account !== 'undefined' && Account.lastStalkerAmbushAt) || 0)) < 600000) return false;
    if (this.getMiniBossCooldownSec('desert_stalker') > 0) return false;
    return true;
  },

  triggerDesertStalkerAmbush(now = Date.now()) {
    if (typeof Account !== 'undefined') {
      Account.lastStalkerAmbushAt = now;
      Account.setBossRespawn('desert_stalker', MINIBOSS_RESPAWN_MS);
      this.bossWaitingRespawn.desert_stalker = true;
      Account.save(false);
    }
    if (this.dungeonState) this.dungeonState.stalkerState = 'ambush';
    this.stalkerDarknessActive = true;
    this._stalkerPendingAmbush = { timer: 1.2 };
    SFX.play('curse');
    this.shake = Math.max(this.shake, 7);
    if (this.p) Pools.spawnFloat(this.p.x, this.playerFloatY(this.p, 68), '⚠️ MÀN ĐÊM ẬP ĐẾN!', '#ef4444', 19, 1.4, true);
    UI.toast('⚠️ MÀN ĐÊM ẬP ĐẾN... SÁT THỦ SA MẠC ĐANG Ở NGAY ĐÂY!', 'text-rose-400');
    if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
    return true;
  },

  updateDesertStalkerAmbushScheduler(dt, now = Date.now()) {
    if (this._stalkerPendingAmbush) {
      this._stalkerPendingAmbush.timer -= dt;
      if (this._stalkerPendingAmbush.timer <= 0) {
        this._stalkerPendingAmbush = null;
        this.startDesertStalkerEncounter(false);
      }
      return;
    }
    const hasAliveStalker = !!(this.enemies && this.enemies.some(e => e && e.mType === 'desert_stalker' && e.hp > 0));
    if (this.stalkerDarknessActive && !hasAliveStalker && (!this.dungeonState || this.dungeonState.stalkerState !== 'ambush')) {
      this.stalkerDarknessActive = false;
      if (this.dungeonState && this.dungeonState.stalkerState === 'active') this.dungeonState.stalkerState = 'idle';
    }
    if (!this.canTriggerStalkerAmbush(now)) {
      this._stalkerCheckAcc = 0;
      return;
    }
    this._stalkerCheckAcc = (this._stalkerCheckAcc || 0) + dt;
    while (this._stalkerCheckAcc >= 2.0) {
      this._stalkerCheckAcc -= 2.0;
      if (Math.random() < this.getStalkerAmbushChance(this.mapElapsed)) {
        this.triggerDesertStalkerAmbush(now);
        break;
      }
    }
  },

  startDesertStalkerEncounter() {
    if (!this.currentMap || !this.dungeonState) return false;
    const ds = this.dungeonState, m = this.currentMap;
    if (ds.stalkerState === 'active' && this.enemies && this.enemies.some(e => e && e.mType === 'desert_stalker' && e.hp > 0)) return false;
    ds.stalkerState = 'active';
    this.stalkerDarknessActive = true;
    this._stalkerPendingAmbush = null;
    if (typeof Account !== 'undefined' && !(Account.lastStalkerAmbushAt > 0 && (Date.now() - Account.lastStalkerAmbushAt) < 600000)) {
      Account.lastStalkerAmbushAt = Date.now();
      Account.setBossRespawn('desert_stalker', MINIBOSS_RESPAWN_MS);
      this.bossWaitingRespawn.desert_stalker = true;
      Account.save(false);
    }
    const targetP = this.p || (this.getActiveActors && this.getActiveActors()[0]);
    const hasVel = targetP && (((targetP.vx || 0) * (targetP.vx || 0) + (targetP.vy || 0) * (targetP.vy || 0)) > 100);
    const backAng = hasVel
      ? Math.atan2(-targetP.vy, -targetP.vx)
      : (targetP && (targetP.facing || 1) >= 0 ? Math.PI : 0);
    const spawnAnchor = targetP ? this.findEventFloorPointNearPlayer(200, 260, 42, backAng) : m.spawn;
    SFX.play('boss');
    this.shake = Math.max(this.shake, 9);
    this.slashArcs.push({ x: spawnAnchor.x, y: spawnAnchor.y, angle: 0, r: 165, life: 0.34, maxLife: 0.34, color: '#f43f5e', full: true });
    Pools.spawnHitVfx('fx_explosion_void', spawnAnchor.x, spawnAnchor.y, 175, 0.32, { additive: true, scaleFrom: 0.5, scaleTo: 1.3, color: '#f43f5e' });
    const coopScale = this.getCoopScaling();
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const lv = Math.max(36, Math.round(m.lvMax * 0.92) + (Account.worldTier - 1) * 18);
    const mbHpMult = typeof MINIBOSS_QUALITY_HP_MULT !== 'undefined' ? MINIBOSS_QUALITY_HP_MULT : 1.85;
    const mbAtkMult = typeof MINIBOSS_QUALITY_ATK_MULT !== 'undefined' ? MINIBOSS_QUALITY_ATK_MULT : 1.35;
    const hp = Math.round((1760 + lv * 175) * wtM * coopScale.hpMult * mbHpMult);
    const atk = Math.round((26 + lv * 3.6) * wtM * coopScale.atkMult * mbAtkMult);
    const boss = this.spawnBoss({
      name: 'Sát Thủ Báo Tử Sa Mạc',
      mType: 'desert_stalker',
      bossSprite: 'desert_stalker',
      mapId: m.id,
      spawnX: spawnAnchor.x,
      spawnY: spawnAnchor.y,
      clearance: 24,
      isEventBoss: true,
      isMiniBoss: true,
      miniBossKey: 'desert_stalker',
      r: 42,
      level: lv,
      hp,
      atk,
      def: Math.round(lv * 1.9),
      spd: 148
    });
    if (boss) {
      boss.isMiniBoss = true;
      boss.miniBossKey = 'desert_stalker';
      UI.toast('👁️ BÓNG TỐI ẬP XUỐNG! SÁT THỦ SA MẠC ĐÃ TẬP KÍCH TỪ PHÍA SAU!', 'text-rose-300');
      if (NetMgr.isHost()) {
        NetMgr.emitBossSpawn(boss.name, lv, m.id, boss.x, boss.y, true, boss.mType);
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
    }
    return true;
  },

  isStalkerDarknessActive() {
    if (NetMgr.isClient()) {
      const snap = NetInterpolator && NetInterpolator.getLastSnapshot ? NetInterpolator.getLastSnapshot() : null;
      return !!(snap && snap.sdk);
    }
    if (this.stalkerDarknessActive || this._stalkerPendingAmbush) return true;
    const ds = this.dungeonState;
    if (ds && ds.stalkerState === 'ambush') return true;
    return !!(ds && ds.stalkerState === 'active' && this.enemies && this.enemies.some(e => e && e.mType === 'desert_stalker' && e.hp > 0));
  },

  triggerBossForeshadow(mapId, sealCount) {
    const QUOTES = {
      1: ['Kẻ nào dám chạm vào xiềng xích của ta...', 'Mặt đất đang rung chuyển dưới gót sắt!', 'Vua Slime Hoàng Kim đang hợp nhất toàn bộ thảo nguyên!'],
      2: ['Những sợi bào tử đã đánh thức ta...', 'Đầm lầy độc sẽ nhấn chìm kẻ xâm phạm!', 'Cổ Thụ Ma Thần đang vươn rễ từ lòng đất!'],
      3: ['Cơn bão cát đang réo gọi tên ngươi...', 'Xương cốt của ngươi sẽ phơi dưới mặt trời!', 'Rồng Xương Sa Mạc đã mở mắt!'],
      4: ['Tiếng sóng đêm báo hiệu khách không mời...', 'Đàn dơi huyết tộc đang vây kín tòa lâu đài!', 'Quan Tài Cổ đang bật nắp — Bá Tước Huyết Ảnh thức tỉnh!'],
      5: ['Ngọn lửa ngục tù đang sôi sục...', 'Dung nham sẽ nuốt chửng cả linh hồn ngươi!', 'Ma Vương Dung Nham thức tỉnh từ Lò Rèn Cổ!'],
      6: ['Hơi thở băng giá đang đóng băng thời gian...', 'Đỉnh tuyết không dung tha kẻ phàm trần!', 'Băng Long Hoàng Đế đã nghe thấy bước chân ngươi!'],
      7: ['Thực tại đang rạn nứt từng mảnh...', 'Hư không nuốt chửng mọi ánh sáng!', 'Chúa Tể Hư Không đang bước qua cánh cổng cuối!']
    };
    const arr = QUOTES[mapId] || QUOTES[1];
    const quote = arr[Math.min(2, Math.max(0, sealCount - 1))];
    this.shake = Math.max(this.shake, 11);
    SFX.play('boss');
    this.triggerBossForeshadowUI(mapId, sealCount, quote);
    if (NetMgr.isHost()) NetMgr.emitBossForeshadow(mapId, sealCount, quote);
  },

  triggerBossForeshadowUI(mapId, sealCount, quote) {
    const m = getMapDef(mapId);
    this.bossForeshadow = { mapId, sealCount, quote, timer: 3.8, bossName: m.bossName };
    const el = document.getElementById('bossThreatBanner');
    if (el) {
      el.innerHTML = `<div class="text-[11px] uppercase tracking-widest text-amber-300 font-extrabold">⚡ PHONG ẤN ĐÃ PHÁ: ${sealCount}/3 — ${m.bossName}</div><div class="text-sm font-black text-rose-200 mt-0.5">"${quote}"</div>`;
      el.classList.remove('hidden');
    }
  },

  setLetterbox(on) {
    const top = document.getElementById('letterboxTop');
    const bot = document.getElementById('letterboxBottom');
    if (top) top.style.transform = on ? 'translateY(0)' : 'translateY(-100%)';
    if (bot) bot.style.transform = on ? 'translateY(0)' : 'translateY(100%)';
  },

  startBossRitual() {
    if (!this.dungeon || !this.dungeonState) return;
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
    const bRm = dg.bossRoom;
    ds.bossRitualState = 'cutscene';
    if (dg.bossDoor) dg.bossDoor.arenaLocked = true;

    const entryX = bRm.cx - 120, entryY = bRm.cy + Math.min(180, bRm.h * 0.25);
    if (!DungeonGen.isPointInsideRect(this.p.x, this.p.y, bRm) || dist(this.p.x, this.p.y, dg.bossPos.x, dg.bossPos.y) < 120) {
      this.p.x = entryX; this.p.y = entryY;
    }
    if (NetMgr.isHost()) {
      for (const [pid, cp] of this.coopPlayers.entries()) {
        if (!DungeonGen.isPointInsideRect(cp.x, cp.y, bRm)) {
          cp.x = entryX + rand(-36, 36); cp.y = entryY + rand(-24, 24);
          NetMgr.emitPlayerTeleport(pid, m.id, cp.x, cp.y);
        }
      }
      NetMgr.emitBossRitual(m.id, 'start', m.bossName, entryX, entryY);
      NetMgr.emitDungeonState(this.getSerializableDungeonState());
    }

    this.bossCutscene = { mapId: m.id, t: 0, dur: 1.85, bossName: m.bossName, isClientMirror: false };
    this.targetCamZoom = 0.85;
    this.setLetterbox(true);
    this.shake = Math.max(this.shake, 9);
    SFX.play('boss');
    const ab = document.getElementById('bossAwakenBanner');
    if (ab) {
      const bImgHtml = (m.bossSprite && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('bosses', m.bossSprite))
        ? `<img src="assets/bosses/${m.bossSprite}.png?v=2" alt="${m.bossName}" class="w-16 h-16 object-contain mx-auto mb-1 pixel-art boss-pixel-art">`
        : '';
      ab.innerHTML = `${bImgHtml}<div class="text-xs uppercase tracking-[0.25em] text-amber-300 font-extrabold">☠️ NGHI THỨC TRIỆU HỒI ☠️</div><div class="text-2xl sm:text-3xl font-black text-rose-300 drop-shadow mt-1">${m.bossName}</div>`;
      ab.classList.remove('hidden');
    }
  },

  onNetBossRitual(d) {
    if (!d) return;
    if (d.ph === 'start') {
      if (this.dungeon && this.dungeon.bossRoom && !DungeonGen.isPointInsideRect(this.p.x, this.p.y, this.dungeon.bossRoom)) {
        this.p.x = d.tx; this.p.y = d.ty;
      }
      this.bossCutscene = { mapId: d.m, t: 0, dur: 1.85, bossName: d.nm, isClientMirror: true };
      this.targetCamZoom = 0.85;
      this.setLetterbox(true);
      SFX.play('boss');
      const ab = document.getElementById('bossAwakenBanner');
      if (ab) {
        const rm = (typeof MAPS !== 'undefined' && MAPS[d.m]) ? MAPS[d.m] : null;
        const bImgHtml = (rm && rm.bossSprite && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('bosses', rm.bossSprite))
          ? `<img src="assets/bosses/${rm.bossSprite}.png?v=2" alt="${d.nm}" class="w-16 h-16 object-contain mx-auto mb-1 pixel-art boss-pixel-art">`
          : '';
        ab.innerHTML = `${bImgHtml}<div class="text-xs uppercase tracking-[0.25em] text-amber-300 font-extrabold">☠️ NGHI THỨC TRIỆU HỒI ☠️</div><div class="text-2xl sm:text-3xl font-black text-rose-300 drop-shadow mt-1">${d.nm}</div>`;
        ab.classList.remove('hidden');
      }
    } else if (d.ph === 'end') {
      this.bossCutscene = null;
      this.targetCamZoom = 0.88;
      this.setLetterbox(false);
      const ab = document.getElementById('bossAwakenBanner');
      if (ab) ab.classList.add('hidden');
    }
  },

  getSerializableDungeonState() {
    if (!this.dungeonState) return null;
    const ds = this.dungeonState;
    const lockedIds = Object.keys(ds.lockedRooms || {}).filter(k => ds.lockedRooms[k]).map(Number);
    let lm = null;
    if (lockedIds.length > 0) {
      const rmId = lockedIds[0];
      const wave = (ds.lockdownWave && ds.lockdownWave[rmId]) || 1;
      const aliveCnt = this.enemies ? this.enemies.filter(mob => mob.ownerRoomId === rmId && mob.hp > 0).length : 0;
      lm = { id: rmId, w: wave, c: aliveCnt };
    }
    return {
      sc: (ds.brokenSeals || [false, false, false]).map(b => b ? 1 : 0),
      lk: lockedIds,
      cl: Object.keys(ds.clearedLockdowns || {}).filter(k => ds.clearedLockdowns[k]).map(Number),
      sw: Object.keys(ds.openedSecretWalls || {}).filter(k => ds.openedSecretWalls[k]),
      sh: ds.shortcutOpened ? 1 : 0,
      cf: ds.campfireLit ? 1 : 0,
      dr: Object.keys(ds.discoveredRooms || {}).filter(k => ds.discoveredRooms[k]).map(Number),
      br: ds.bossRitualState || 'idle',
      cs: Object.keys(ds.claimedSteles || {}).filter(k => ds.claimedSteles[k]),
      ch: Object.keys(ds.openedChests || {}).filter(k => ds.openedChests[k]),
      ap: (ds.arenaPillars || [true, true, true, true]).map(b => b ? 1 : 0),
      pc: (ds.pillarCracked || [false, false, false, false]).map(b => b ? 1 : 0),
      ic: ds.iceCrystalsHp || [],
      gc: ds.goblinCampState || 'idle',
      hd: ds.hydraDenState || 'idle',
      sd: ds.scorpionDenState || 'idle',
      bd: ds.boneGraveyardState || 'idle',
      st: ds.stalkerState || 'idle',
      pz: ds.ch1Puzzle ? {
        sv: ds.ch1Puzzle.solved ? 1 : 0,
        co: ds.ch1Puzzle.chestOpened ? 1 : 0,
        pr: ds.ch1Puzzle.progress || [],
        fl: ds.ch1Puzzle.fails || 0,
        ff: ds.ch1Puzzle.flashFailT > 0 ? 1 : 0
      } : null,
      ch2: {
        h: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.hydra),
        s: !!(Account.ch2SealsBroken && Account.ch2SealsBroken.scorpion),
        u: Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : false
      },
      dp: (this.dungeon && this.dungeon.mazeDomainPortals)
        ? this.dungeon.mazeDomainPortals.map(p => ({ id: p.domainId, x: Math.round(p.x), y: Math.round(p.y), r: p.roomId }))
        : null,
      mf: (this.dungeon && this.dungeon.totalFloors > 1) ? {
        fl: ds.floor || 1,
        fc: ds.floorCleared ? 1 : 0,
        bs: ds.bossSpawned ? 1 : 0,
        bd: ds.bossDefeated ? 1 : 0,
        fss: ds.floorSubBossSpawned ? 1 : 0,
        fsd: ds.floorSubBossDefeated ? 1 : 0,
        fe: ds.floorExitUnlocked ? 1 : 0,
        wd: (this.dungeon.warDrums || []).map(d => [Math.max(0, Math.round(d.hp || 0)), d.destroyed ? 1 : 0]),
        ps: (this.dungeon.patrolShards || []).map(s => s.collected ? 1 : 0)
      } : null,
      lm
    };
  },

  applyNetDungeonState(dState) {
    if (!dState || !this.dungeonState || !this.dungeon) return;
    const ds = this.dungeonState, dg = this.dungeon, m = this.currentMap;
    if (dState.sc) {
      ds.brokenSeals = dState.sc.map(Boolean);
      if (dg.sealPillars) dg.sealPillars.forEach((sp, i) => { sp.broken = !!ds.brokenSeals[i]; });
      if (dg.bossDoor) dg.bossDoor.unlocked = ds.brokenSeals.filter(Boolean).length >= 3;
    }
    if (dState.lk) { ds.lockedRooms = {}; dState.lk.forEach(id => { ds.lockedRooms[id] = true; }); }
    if (dState.cl) { ds.clearedLockdowns = {}; dState.cl.forEach(id => { ds.clearedLockdowns[id] = true; }); }
    if (dState.sw) {
      ds.openedSecretWalls = {};
      dState.sw.forEach(id => { ds.openedSecretWalls[id] = true; });
      if (dg.secretWalls) dg.secretWalls.forEach(sw => { sw.opened = !!ds.openedSecretWalls[sw.id]; });
    }
    ds.shortcutOpened = !!dState.sh;
    if (dg.shortcutGate) dg.shortcutGate.opened = ds.shortcutOpened;
    if (dg.shortcutLever) dg.shortcutLever.pulled = ds.shortcutOpened;
    ds.campfireLit = !!dState.cf;
    if (dg.campfire) {
      dg.campfire.lit = ds.campfireLit;
      if (ds.campfireLit) this.mazeCheckpoint = { x: dg.campfire.x, y: dg.campfire.y };
    }
    if (dState.dr) {
      dState.dr.forEach(id => {
        ds.discoveredRooms[id] = true;
        if (dg.rooms[id]) dg.rooms[id].discovered = true;
      });
    }
    if (dState.br) {
      ds.bossRitualState = dState.br;
      if (dg.bossDoor) dg.bossDoor.arenaLocked = (dState.br === 'cutscene' || dState.br === 'active');
    }
    if (dState.cs && dState.cs.length > 0) {
      ds.claimedSteles = ds.claimedSteles || {};
      dState.cs.forEach(id => { ds.claimedSteles[id] = true; });
      if (dg.secretSteles) dg.secretSteles.forEach(s => { s.claimed = !!ds.claimedSteles[s.id]; });
      if (!Account.steleClaimed[m.id]) Account.grantSteleSkillPoint(m.id);
    }
    if (dState.ch) {
      ds.openedChests = {};
      dState.ch.forEach(id => { ds.openedChests[id] = true; });
      if (dg.chests) dg.chests.forEach(c => { c.opened = !!ds.openedChests[c.id]; });
    }
    if (dState.ap) {
      ds.arenaPillars = dState.ap.map(Boolean);
      if (dg.arenaPillars) dg.arenaPillars.forEach((pObj, i) => { pObj.intact = !!ds.arenaPillars[i]; });
    }
    if (dState.gc) ds.goblinCampState = dState.gc;
    if (dState.hd) ds.hydraDenState = dState.hd;
    if (dState.sd) ds.scorpionDenState = dState.sd;
    if (dState.bd) ds.boneGraveyardState = dState.bd;
    if (dState.pz && ds.ch1Puzzle) {
      const prevFails = ds.ch1Puzzle.fails || 0;
      ds.ch1Puzzle.solved = !!dState.pz.sv;
      ds.ch1Puzzle.chestOpened = !!dState.pz.co;
      ds.ch1Puzzle.progress = Array.isArray(dState.pz.pr) ? [...dState.pz.pr] : [];
      ds.ch1Puzzle.fails = dState.pz.fl || 0;
      if (dState.pz.ff && ds.ch1Puzzle.fails > prevFails) ds.ch1Puzzle.flashFailT = 0.7;
      if (ds.ch1Puzzle.solved && Account.solveForestRunes) Account.solveForestRunes();
    }
    if (dState.st) {
      const prevSt = ds.stalkerState;
      ds.stalkerState = dState.st;
      this.stalkerDarknessActive = (dState.st === 'ambush' || dState.st === 'active');
      if (prevSt !== 'ambush' && dState.st === 'ambush') {
        SFX.play('curse');
        UI.toast('⚠️ MÀN ĐÊM ẬP ĐẾN... SÁT THỦ SA MẠC ĐANG Ở NGAY ĐÂY!', 'text-rose-400');
      }
    }
    if (dState.ch2) ds.ch2Seals = dState.ch2;
    if (dState.pc) {
      ds.pillarCracked = dState.pc.map(Boolean);
    }
    if (dState.ic && dState.ic.length > 0) {
      ds.iceCrystalsHp = [...dState.ic];
      if (dg.iceCrystals) dg.iceCrystals.forEach((c, i) => { if (dState.ic[i] !== undefined) c.hp = dState.ic[i]; });
    }
    if (Array.isArray(dState.dp) && dState.dp.length > 0) {
      dg.mazeDomainPortals = dState.dp.map((item, idx) => {
        const dom = typeof getDomainDef === 'function' ? getDomainDef(item.id) : null;
        return {
          index: idx,
          domainId: item.id,
          setId: dom ? dom.setId : item.id,
          setName: dom ? dom.setName : item.id,
          name: dom ? dom.name : item.id,
          icon: dom ? dom.icon : '🌀',
          color: dom ? dom.color : '#38bdf8',
          roomId: item.r ?? 0,
          roomTag: 'DOMAIN_PORTAL',
          isAlcove: !!(dg.rooms[item.r] && dg.rooms[item.r].isAlcove),
          x: item.x,
          y: item.y
        };
      });
    }
    if (dState.mf) {
      const mf = dState.mf;
      ds.floorCleared = !!mf.fc;
      ds.bossSpawned = !!(mf.bs || mf.fss);
      ds.bossDefeated = !!(mf.bd || mf.fsd);
      ds.floorSubBossSpawned = !!mf.fss;
      ds.floorSubBossDefeated = !!mf.fsd;
      ds.floorExitUnlocked = !!(mf.fe || ds.bossDefeated);
      if (dg.floorExitPortal) {
        dg.floorExitPortal.unlocked = !!ds.floorExitUnlocked;
        dg.floorExitPortal.locked = !ds.floorExitUnlocked;
      }
      if (Array.isArray(mf.wd) && dg.warDrums) {
        let broken = 0;
        dg.warDrums.forEach((wd, i) => {
          if (mf.wd[i]) {
            wd.hp = mf.wd[i][0];
            wd.destroyed = !!mf.wd[i][1];
          }
          if (wd.destroyed) broken++;
        });
        ds.drumsDestroyed = broken;
      }
      if (Array.isArray(mf.ps) && dg.patrolShards) {
        let got = 0;
        dg.patrolShards.forEach((sh, i) => {
          if (mf.ps[i] !== undefined) sh.collected = !!mf.ps[i];
          if (sh.collected) got++;
        });
        ds.shardsCollected = got;
      }
      if (mf.fe && Account.unlockChapterFloor && dg.floorExitPortal && dg.floorExitPortal.targetFloor) {
        Account.unlockChapterFloor(dg.mapId || 1, dg.floorExitPortal.targetFloor);
      }
    }
    ds.activeLockdownInfo = dState.lm || null;
  },

  updateDungeon(dt) {
    if (!this.dungeon || !this.dungeonState) return;
    const dg = this.dungeon, ds = this.dungeonState, p = this.p, m = this.currentMap;
    let stateDirty = false;
    if (this.ch2GuideTimer > 0) this.ch2GuideTimer = Math.max(0, this.ch2GuideTimer - dt);
    if (ds.ch1Puzzle) {
      if (ds.ch1Puzzle.flashFailT > 0) ds.ch1Puzzle.flashFailT = Math.max(0, ds.ch1Puzzle.flashFailT - dt);
      if (ds.ch1Puzzle.pillarCd) {
        for (const k in ds.ch1Puzzle.pillarCd) {
          if (ds.ch1Puzzle.pillarCd[k] > 0) ds.ch1Puzzle.pillarCd[k] = Math.max(0, ds.ch1Puzzle.pillarCd[k] - dt);
        }
      }
    }

    if (this.bossCutscene) {
      this.bossCutscene.t += dt;
      if (this.bossCutscene.t >= this.bossCutscene.dur) {
        const wasClient = this.bossCutscene.isClientMirror;
        this.bossCutscene = null;
        this.setLetterbox(false);
        const ab = document.getElementById('bossAwakenBanner');
        if (ab) ab.classList.add('hidden');
        this.targetCamZoom = 0.88;
        if (!wasClient) {
          ds.bossRitualState = 'active';
          const coopScale = this.getCoopScaling();
          const wtM = Math.pow(1.48, Account.worldTier - 1), lv = m.lvMax + (Account.worldTier - 1) * 18;
          const isTreantGatekeeper = m.id === 2;
          const bossHpMult = typeof BOSS_QUALITY_HP_MULT !== 'undefined' ? BOSS_QUALITY_HP_MULT : 2.15;
          const bossAtkMult = typeof BOSS_QUALITY_ATK_MULT !== 'undefined' ? BOSS_QUALITY_ATK_MULT : 1.45;
          const hp = Math.round((1850 + lv * 195) * wtM * coopScale.hpMult * (isTreantGatekeeper ? 1.38 : 1.0) * bossHpMult);
          const fCfg = this.getCurrentFloorConfig();
          const curFl = (dg && dg.floor) || this.currentFloor || 1;
          const floorBossId = (fCfg && (fCfg.bossId || fCfg.subBossId)) || `boss_ch${m.id}_f${curFl}`;
          const boss = this.spawnBoss({
            bossId: floorBossId,
            name: m.bossName,
            mType: m.bossType,
            bossSprite: m.bossSprite || null,
            mapId: m.id,
            spawnX: dg.bossPos.x,
            spawnY: dg.bossPos.y,
            room: dg.bossRoom,
            clearance: 28,
            isFloorBoss: true,
            bossChapter: m.id,
            bossFloor: curFl,
            floorNum: curFl,
            isEventBoss: false,
            r: 52,
            level: lv,
            hp,
            atk: Math.round((22 + lv * 3.5) * wtM * coopScale.atkMult * (isTreantGatekeeper ? 1.22 : 1.0) * bossAtkMult),
            def: Math.round(lv * (isTreantGatekeeper ? 2.4 : 2.0)),
            spd: isTreantGatekeeper ? 108 : 96,
            nextUltTimer: 16
          });
          if (NetMgr.isHost()) {
            NetMgr.emitBossRitual(m.id, 'end', m.bossName, dg.bossPos.x, dg.bossPos.y);
            NetMgr.emitDungeonState(this.getSerializableDungeonState());
          }
          UI.toast(`☠️ ${boss.name} (Lv.${lv}) ĐÃ THỨC TỈNH! Hãy tận dụng 4 Cột Đá để né Tuyệt Kỹ!`, 'text-rose-400');
          if (m.id === 1 && typeof STORY_CH1 !== 'undefined' && !Account.hasSeenScene('ch1_slime_intro') && UI.openCutscene) {
            Account.advanceCh1Step(5);
            UI.openCutscene('ch1_slime_intro', {
              title: 'Hồi V • Bàn Thờ Rừng & Vua Slime',
              advanceToStep: 5
            });
            if (NetMgr.isHost() && NetMgr.emitStorySync) {
              NetMgr.emitStorySync('ch1_slime_intro', 5, 'Hồi V • Bàn Thờ Rừng & Vua Slime');
            }
          }
        }
      }
      return;
    }

    const actors = this.getActiveActors();
    for (let ai = 0; ai < actors.length; ai++) {
      const a = actors[ai];
      if (!a) continue;
      if (typeof DungeonGen !== 'undefined' && DungeonGen.isPointStuckInWall(dg, ds, a.x, a.y, Math.max(10, (a.r || 18) - 4))) {
        this.moveActorClamped(a, a.x, a.y);
      }
      const rm = DungeonGen.findRoomAt(dg, a.x, a.y);
      if (rm && (!rm.secret || ds.openedSecretWalls[`sec_${rm.id}`]) && !ds.discoveredRooms[rm.id]) {
        ds.discoveredRooms[rm.id] = true;
        rm.discovered = true;
        stateDirty = true;
      }
    }

    const inBossRoom = dg.bossRoom && DungeonGen.isPointInsideRect(p.x, p.y, dg.bossRoom);
    this.targetCamZoom = inBossRoom ? 0.88 : 1.0;

    if (!NetMgr.isClient()) {
      if (dg.sealPillars) {
        for (const sp of dg.sealPillars) {
          if (sp.spawned || sp.broken) continue;
          const rm = dg.rooms[sp.roomId];
          if (rm && actors.some(a => a && DungeonGen.isPointInsideRect(a.x, a.y, rm))) {
            sp.spawned = true;
            sp.mobIds = this.spawnDungeonRoomWave(rm, 1, sp);
            UI.toast(`🔮 Chạm Trán Hộ Vệ Phong Ấn ${sp.index + 1}/3! Tiêu diệt toàn bộ để phá trụ!`, 'text-amber-300');
          }
        }
      }

      // Ch.I Goblin Camp: Spawn 4 Goblin Guards (2 Club + 2 Archer) naturally when player enters/approaches camp!
      if (dg.goblinCamp && !ds.goblinCampGuardsSpawned && ds.goblinCampState !== 'active') {
        const gc = dg.goblinCamp;
        const nearCamp = actors.some(a => a && !a.downed && distSq(a.x, a.y, gc.drumPos.x, gc.drumPos.y) <= 460 * 460);
        if (nearCamp) {
          ds.goblinCampGuardsSpawned = true;
          const wtM = Math.pow(1.48, Account.worldTier - 1);
          const coopScale = this.getCoopScaling();
          const lv = Math.max(m.lvMin + 3, Math.round((m.lvMin + m.lvMax) * 0.5) + (Account.worldTier - 1) * 18);
          for (const gs of (gc.guardSpawns || [])) {
            const mob = this.createMonster(gs.mType, lv, gs.x, gs.y, {
              mapId: m.id, ownerRoomId: gc.roomId, roomGuard: true, wtM, coopScale
            });
            mob.isGoblinCampGuard = true;
            this.enemies.push(mob);
          }
          UI.toast('🚩 Đã phát hiện DOANH TRẠI GOBLIN! Dọn sạch lính gác rồi đánh Trống Chiến [F] để khiêu chiến Thủ Lĩnh!', 'text-orange-300');
          stateDirty = true;
        }
      }

      // Ch.II Nhánh Tây — Hang Mãng Xà & Nhánh Đông — Hố Bọ Cạp Độc: Spawn 4 guards naturally on approach!
      if (dg.hydraDen && !ds.hydraGuardsSpawned && ds.hydraDenState !== 'active') {
        const hd = dg.hydraDen;
        if (actors.some(a => a && !a.downed && distSq(a.x, a.y, hd.nestPos.x, hd.nestPos.y) <= 480 * 480)) {
          ds.hydraGuardsSpawned = true;
          const wtM = Math.pow(1.48, Account.worldTier - 1);
          const coopScale = this.getCoopScaling();
          const lv = Math.max(m.lvMin + 3, Math.round((m.lvMin + m.lvMax) * 0.55) + (Account.worldTier - 1) * 18);
          for (const gs of (hd.guardSpawns || [])) {
            const mob = this.createMonster(gs.mType, lv, gs.x, gs.y, {
              mapId: m.id, ownerRoomId: hd.roomId, roomGuard: true, wtM, coopScale
            });
            mob.isHydraDenGuard = true;
            this.enemies.push(mob);
          }
          UI.toast('🐍 Đã bước vào HANG MÃNG XÀ! Dọn quái canh gác rồi đánh thức Mãng Xà 5 Đầu!', 'text-lime-300');
          stateDirty = true;
        }
      }
      if (dg.scorpionDen && !ds.scorpionGuardsSpawned && ds.scorpionDenState !== 'active') {
        const sd = dg.scorpionDen;
        if (actors.some(a => a && !a.downed && distSq(a.x, a.y, sd.nestPos.x, sd.nestPos.y) <= 480 * 480)) {
          ds.scorpionGuardsSpawned = true;
          const wtM = Math.pow(1.48, Account.worldTier - 1);
          const coopScale = this.getCoopScaling();
          const lv = Math.max(m.lvMin + 3, Math.round((m.lvMin + m.lvMax) * 0.55) + (Account.worldTier - 1) * 18);
          for (const gs of (sd.guardSpawns || [])) {
            const mob = this.createMonster(gs.mType, lv, gs.x, gs.y, {
              mapId: m.id, ownerRoomId: sd.roomId, roomGuard: true, wtM, coopScale
            });
            mob.isScorpionDenGuard = true;
            this.enemies.push(mob);
          }
          UI.toast('🦂 Đã bước vào HỐ BỌ CẠP ĐỘC! Dọn quái canh gác rồi khiêu chiến Bọ Cạp Chúa Đầm Lầy!', 'text-purple-300');
          stateDirty = true;
        }
      }

      for (const rm of dg.rooms) {
        if (rm.type !== 'lockdown' || ds.lockedRooms[rm.id] || ds.clearedLockdowns[rm.id]) continue;
        // Require deep entry (>= 70px away from all 4 doorway perimeters) before locking gates!
        const deepTriggered = actors.some(a => a && !a.downed &&
          a.x >= rm.x + 70 && a.x <= rm.x + rm.w - 70 &&
          a.y >= rm.y + 70 && a.y <= rm.y + rm.h - 70);
        if (deepTriggered) {
          // Pull Co-op teammates hovering at doorway threshold safely inside before locking!
          for (const a of actors) {
            if (!a || a.downed) continue;
            const nearDoorway = a.x >= rm.x - 45 && a.x <= rm.x + rm.w + 45 && a.y >= rm.y - 45 && a.y <= rm.y + rm.h + 45;
            const deepInside = a.x >= rm.x + 56 && a.x <= rm.x + rm.w - 56 && a.y >= rm.y + 56 && a.y <= rm.y + rm.h - 56;
            if (nearDoorway && !deepInside) {
              const pullPos = (typeof DungeonGen !== 'undefined')
                ? DungeonGen.findSafeSpawnPoint(dg, ds, rm.cx + rand(-36, 36), rm.cy + rand(-36, 36), a.r || 18, rm)
                : { x: rm.cx, y: rm.cy };
              a.x = pullPos.x; a.y = pullPos.y; a.lastSafeX = pullPos.x; a.lastSafeY = pullPos.y;
              if (a !== p && NetMgr.isHost()) NetMgr.emitPlayerTeleport(a.id, m.id, a.x, a.y);
            }
          }
          ds.lockedRooms[rm.id] = true;
          if (this.isAutoWalking) this.cancelAutoWalk();
          ds.lockdownWave = ds.lockdownWave || {};
          ds.lockedRoomMobs = ds.lockedRoomMobs || {};
          ds.lockdownWave[rm.id] = 1;
          ds.lockedRoomMobs[rm.id] = this.spawnDungeonRoomWave(rm, 1, null);
          ds.activeLockdownInfo = { id: rm.id, w: 1, c: ds.lockedRoomMobs[rm.id].length };
          stateDirty = true;
          SFX.play('boss');
          UI.toast('🚨 BẪY PHỤC KÍCH KÍCH HOẠT! Cửa cổ ngữ đã đóng, hạ 2 đợt quái để thoát!', 'text-rose-400');
        }
      }

      // Anti-Softlock Failsafe (runs every 0.5s on active locked rooms)
      this._lockdownFailsafeT = (this._lockdownFailsafeT || 0) + dt;
      if (this._lockdownFailsafeT >= 0.5) {
        this._lockdownFailsafeT = 0;
        let firstActiveLock = null;
        for (const rmIdStr in ds.lockedRooms) {
          if (!ds.lockedRooms[rmIdStr]) continue;
          const rmId = Number(rmIdStr);
          const rm = dg.rooms[rmId];
          const aliveIds = [];
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const mob = this.enemies[ei];
            if (!mob || mob.ownerRoomId !== rmId || mob.hp <= 0) continue;
            aliveIds.push(mob.id);
            const invalidPos = !isFinite(mob.x) || !isFinite(mob.y);
            const stuckOrOut = !invalidPos && typeof DungeonGen !== 'undefined' && (
              DungeonGen.isPointStuckInWall(dg, ds, mob.x, mob.y, Math.max(10, (mob.r || 16) - 3)) ||
              (rm && !DungeonGen.isPointInsideRect(mob.x, mob.y, rm, -18))
            );
            if (invalidPos || stuckOrOut) {
              mob.oobTime = (mob.oobTime || 0) + 0.5;
              if (invalidPos || mob.oobTime >= 1.5) {
                const safeM = (rm && typeof DungeonGen !== 'undefined')
                  ? DungeonGen.findSafeSpawnPoint(dg, ds, rm.cx, rm.cy, mob.r || 16, rm, { clearance: 22 })
                  : { x: rm ? rm.cx : mob.x, y: rm ? rm.cy : mob.y };
                mob.x = safeM.x; mob.y = safeM.y; mob.lastSafeX = safeM.x; mob.lastSafeY = safeM.y; mob.oobTime = 0;
              }
            } else {
              mob.oobTime = 0;
            }
          }
          ds.lockedRoomMobs = ds.lockedRoomMobs || {};
          ds.lockedRoomMobs[rmIdStr] = aliveIds;
          const waveDone = (ds.lockdownWave && ds.lockdownWave[rmId]) || 1;
          if (aliveIds.length === 0) {
            if (waveDone === 1 && rm && this.spawnDungeonRoomWave) {
              ds.lockdownWave[rmId] = 2;
              ds.lockedRoomMobs[rmIdStr] = this.spawnDungeonRoomWave(rm, 2);
              firstActiveLock = { id: rmId, w: 2, c: ds.lockedRoomMobs[rmIdStr].length };
              stateDirty = true;
              UI.toast('⚔️ ĐỢT PHỤC KÍCH THỨ 2! Hạ hết để phá phong ấn cửa!', 'text-orange-300');
            } else {
              ds.lockedRooms[rmId] = false;
              ds.clearedLockdowns[rmId] = true;
              delete ds.lockedRoomMobs[rmIdStr];
              stateDirty = true;
              SFX.play('lvl');
              if (dg.lockdownGates) {
                for (const g of dg.lockdownGates) {
                  if (g.roomId !== rmId) continue;
                  const gx = g.x + g.w / 2, gy = g.y + g.h / 2;
                  for (let k = 0; k < 10; k++) Pools.spawnParticle(gx + rand(-g.w * 0.4, g.w * 0.4), gy + rand(-g.h * 0.4, g.h * 0.4), rand(-120, 120), rand(-120, 120), 0.55, k % 2 === 0 ? '#fb7185' : '#fde047', rand(3.5, 6.5));
                }
              }
              if (rm && dg.chests) {
                const cPos = (typeof DungeonGen !== 'undefined')
                  ? DungeonGen.findSafeSpawnPoint(dg, ds, rm.cx, rm.cy, 22, rm, { clearance: 26 })
                  : { x: rm.cx, y: rm.cy };
                dg.chests.push({ id: `lock_chest_${rmId}`, roomId: rmId, x: cPos.x, y: cPos.y, rarity: 3, opened: false });
              }
              UI.toast('🔓 Đã dọn sạch phòng phục kích! Cửa mở!', 'text-emerald-300');
            }
          } else if (!firstActiveLock) {
            firstActiveLock = { id: rmId, w: waveDone, c: aliveIds.length };
          }
        }
        ds.activeLockdownInfo = firstActiveLock;
      }

      p.hazardSlow = false; p.onIce = false;
      for (let ai = 0; ai < actors.length; ai++) {
        if (actors[ai]) actors[ai].corrosiveSlow = 0;
      }

      // Multi-Floor Environmental Mechanics (all lightweight dx*dx + dy*dy <= r*r checks, ZERO blur/particle spam!)
      if (dg.campfires && dg.campfires.length > 0) {
        for (let ci = 0; ci < dg.campfires.length; ci++) {
          const cf = dg.campfires[ci];
          const cfR2 = (cf.r || 110) * (cf.r || 110);
          for (let ai = 0; ai < actors.length; ai++) {
            const act = actors[ai];
            if (!act || act.downed) continue;
            if (distSq(act.x, act.y, cf.x, cf.y) <= cfR2) {
              const stA = this.getActorStats(act);
              const maxH = (stA && stA.maxHp) || act.maxHp || 200;
              const maxM = (stA && stA.maxMp) || act.maxMp || 120;
              const needH = act.hp < maxH, needM = (act.mp || 0) < maxM;
              if (needH) act.hp = Math.min(maxH, act.hp + maxH * 0.08 * dt);
              if (needM) act.mp = Math.min(maxM, (act.mp || 0) + maxM * 0.12 * dt);
              if (act === p && (needH || needM)) {
                act._cfHealFloatCd = (act._cfHealFloatCd || 0) - dt;
                if (act._cfHealFloatCd <= 0) {
                  act._cfHealFloatCd = 1.25;
                  Pools.spawnFloat(act.x, this.playerFloatY(act, 42), '🔥 +HP/MP', '#86efac', 12, 0.7, false);
                }
              }
            }
          }
        }
      }
      if (dg.warDrums && dg.warDrums.length > 0) {
        for (let ei = 0; ei < this.enemies.length; ei++) {
          const en = this.enemies[ei];
          if (en && !en.isBoss) en.drumBuffed = false;
        }
        for (let di = 0; di < dg.warDrums.length; di++) {
          const wd = dg.warDrums[di];
          if (!wd || wd.destroyed) continue;
          const bR2 = (wd.buffR || 280) * (wd.buffR || 280);
          for (let ei = 0; ei < this.enemies.length; ei++) {
            const en = this.enemies[ei];
            if (!en || en.hp <= 0 || en.isBoss) continue;
            if (en.mType === 'goblin_club' || en.mType === 'goblin_archer' || en.mType === 'goblin') {
              if (distSq(en.x, en.y, wd.x, wd.y) <= bR2) en.drumBuffed = true;
            }
          }
        }
      }
      // Floor Boss Failsafe: nếu Boss tầng đã spawn mà không còn thực thể isFloorBoss nào đang sống (vd chết vì DOT/skill đặc biệt bị lọt onDeath) -> tự mở cổng ngay!
      if ((ds.bossSpawned || ds.floorSubBossSpawned) && !ds.bossDefeated && !this.bossCutscene) {
        let floorBossAlive = false;
        for (let ei = 0; ei < this.enemies.length; ei++) {
          const en = this.enemies[ei];
          if (en && en.hp > 0 && this.isEntityCurrentFloorBoss(en)) {
            floorBossAlive = true;
            break;
          }
        }
        if (!floorBossAlive) {
          this.unlockFloorAfterBossDefeat(null);
        }
      }
      if (ds.bossDefeated && dg.floorExitPortal && (!dg.floorExitPortal.unlocked || dg.floorExitPortal.locked === true)) {
        dg.floorExitPortal.unlocked = true;
        dg.floorExitPortal.locked = false;
        ds.floorExitUnlocked = true;
      }

      if (ds.floorPortalGrace > 0) ds.floorPortalGrace = Math.max(0, ds.floorPortalGrace - dt);
      const fepOpen = !!(dg.floorExitPortal && ((dg.floorExitPortal.unlocked && dg.floorExitPortal.locked !== true) || ds.bossDefeated || ds.floorExitUnlocked));
      if (fepOpen && (ds.floorPortalGrace || 0) <= 0 && !this.transitioning) {
        if (distSq(p.x, p.y, dg.floorExitPortal.x, dg.floorExitPortal.y) <= 44 * 44) {
          this.advanceChapterFloor(dg.floorExitPortal.targetFloor);
          return;
        }
      }

      if (dg.hazards) {
        for (let hi = 0; hi < dg.hazards.length; hi++) {
          const hz = dg.hazards[hi];
          if (hz.kind === 'corrosive_slime') {
            const cr = hz.r || 66, cr2 = cr * cr;
            for (let ai = 0; ai < actors.length; ai++) {
              const act = actors[ai];
              if (act && !act.downed && distSq(act.x, act.y, hz.x, hz.y) <= cr2) {
                act.corrosiveSlow = Math.max(act.corrosiveSlow || 0, hz.slow || 0.25);
              }
            }
          } else if (hz.kind === 'bramble') {
            if (Math.abs(p.x - hz.x) < hz.w / 2 && Math.abs(p.y - hz.y) < hz.h / 2) p.hazardSlow = true;
          } else if (hz.kind === 'spikes') {
            hz.timer = (hz.timer + dt) % hz.period;
            hz.active = hz.timer < 0.7;
            const sr = hz.r + p.r;
            if (hz.active && distSq(p.x, p.y, hz.x, hz.y) < sr * sr) this.hitPlayer(p.maxHp * 0.14 * dt * 2.5);
          } else if (hz.kind === 'mud') {
            if (distSq(p.x, p.y, hz.x, hz.y) < hz.r * hz.r) {
              p.hazardSlow = true;
              if (Math.random() < dt * 1.2) this.hitPlayer(p.maxHp * 0.04);
            }
          } else if (hz.kind === 'spore_bomb' && hz.cd <= 0) {
            const ar = hz.r + 36;
            if (!hz.armed && distSq(p.x, p.y, hz.x, hz.y) < ar * ar) hz.armed = true;
            if (hz.armed) {
              hz.fuse -= dt;
              if (hz.fuse <= 0) {
                hz.armed = false; hz.fuse = 0.85; hz.cd = 4.2;
                const br = hz.r * 1.6, brSq = br * br;
                this.slashArcs.push({ x: hz.x, y: hz.y, angle: 0, r: br, life: 0.28, maxLife: 0.28, color: '#84cc16', full: true });
                for (let ai = 0; ai < actors.length; ai++) {
                  const a = actors[ai];
                  if (a && distSq(a.x, a.y, hz.x, hz.y) <= brSq) this.damageActor(a, (a.maxHp || 200) * 0.15);
                }
              }
            }
          } else if (hz.kind === 'spore_bomb' && hz.cd > 0) {
            hz.cd -= dt;
          } else if (hz.kind === 'sandwind') {
            hz.timer = (hz.timer + dt) % (hz.period || 4.5);
            if (hz.timer < 1.8 && DungeonGen.isPointInsideRect(p.x, p.y, hz)) {
              this.moveActorClamped(p, p.x + (hz.dir || hz.dx || 1) * 88 * dt, p.y);
            }
          } else if (hz.kind === 'sea_mist') {
            if (distSq(p.x, p.y, hz.x, hz.y) < hz.r * hz.r) p.hazardSlow = true;
          } else if (hz.kind === 'blood_rune') {
            hz.timer = (hz.timer + dt) % (hz.period || 3.3);
            hz.active = hz.timer < 0.72;
            const br = hz.r + p.r;
            if (hz.active && distSq(p.x, p.y, hz.x, hz.y) < br * br) this.hitPlayer(p.maxHp * 0.16 * dt * 2.4);
          } else if (hz.kind === 'lava_pool') {
            const inPool = p.x >= hz.x && p.x <= hz.x + hz.w && p.y >= hz.y && p.y <= hz.y + hz.h;
            const onBridge = hz.bridges && hz.bridges.some(br => p.x >= br.x && p.x <= br.x + br.w && p.y >= br.y && p.y <= br.y + br.h);
            if (inPool && !onBridge) this.hitPlayer(p.maxHp * 0.22 * dt * 2.5);
          } else if (hz.kind === 'ice_patch') {
            const ir = hz.r || 95;
            const onPatch = (hz.w && hz.h)
              ? (p.x >= hz.x && p.x <= hz.x + hz.w && p.y >= hz.y && p.y <= hz.y + hz.h)
              : (distSq(p.x, p.y, hz.x, hz.y) < ir * ir);
            if (onPatch) p.onIce = true;
          } else if (hz.kind === 'void_crack') {
            hz.timer = (hz.timer + dt) % (hz.period || 3.4);
            if (hz.timer < dt * 1.5 && distSq(p.x, p.y, hz.x, hz.y) < 380 * 380) {
              this.telegraphs.push({ x: hz.x, y: hz.y, r: hz.r + 36, t: 0, dur: 1.0, dmg: Math.round(p.maxHp * 0.16) });
            }
          }
        }
      }

      if (stateDirty && NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      this.updateBossArena(dt);
    }
  },

  updateBossArena(dt) {
    const boss = (this.activeBoss && !this.activeBoss.isEventBoss && this.activeBoss.mType !== 'mimic' && this.activeBoss.mType !== 'bloodwolf')
      ? this.activeBoss
      : (this.enemies ? this.enemies.find(e => e && e.isBoss && e.hp > 0 && !e.isMiniBoss && !e.isEventBoss && e.mType !== 'mimic' && e.mType !== 'bloodwolf') : null);
    const warnEl = document.getElementById('bossArenaWarning');
    // Tắt Tuyệt Kỹ bossUlt (4 Cột Đá), khiên pha lê & vùng đấu trường đối với Boss sự kiện (isEventBoss)!
    if (!boss || boss.hp <= 0 || boss.isEventBoss || boss.mType === 'mimic' || boss.mType === 'bloodwolf' || !this.dungeon || !this.dungeonState) {
      this.bossUlt = null;
      if (warnEl) warnEl.classList.add('hidden');
      return;
    }
    const ds = this.dungeonState, dg = this.dungeon, m = this.currentMap;

    if (boss.phase >= 2 && !boss.isMiniBoss) {
      if (m.id === 6 && !boss.p2CrystalsSpawned && dg.iceCrystals) {
        boss.p2CrystalsSpawned = true;
        boss.frostShield = true;
        dg.iceCrystals.forEach(c => { c.hp = c.maxHp = 3; });
        ds.iceCrystalsHp = dg.iceCrystals.map(() => 3);
        if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        UI.toast('❄️ BĂNG LONG ĐÓNG BĂNG BẢO HỘ! Hãy đập vỡ 3 Pha Lê Băng xung quanh sân đấu!', 'text-cyan-300');
      }
      if (boss.phase === 3 && !boss.p3ArenaActive) {
        boss.p3ArenaActive = true;
        if (m.id === 4) {
          this.addZone({ type: 'blood_bats_domain', x: dg.bossRoom.cx, y: dg.bossRoom.cy, r: 195, life: 12, maxLife: 12, tick: 0, mult: 0, isHazard: true, color: '#be123c' });
          UI.toast('🦇 BÁ TƯỚC PHÓNG THÍCH BÃO DƠI HUYẾT ẢNH QUANH LÂU ĐÀI!', 'text-rose-400');
        } else if (m.id === 5) {
          this.addZone({ type: 'orbital', x: dg.bossRoom.cx, y: dg.bossRoom.cy, r: 165, life: 12, maxLife: 12, tick: 0, mult: 0, isHazard: true, color: '#f97316' });
          UI.toast('🌋 SÂN ĐẤU RỰC LỬA! Dung nham trào dâng quanh Điện Hỏa Vương!', 'text-orange-400');
        } else if (m.id === 7) {
          this.addZone({ type: 'blackhole', x: dg.bossRoom.cx - 210, y: dg.bossRoom.cy, r: 170, life: 14, maxLife: 14, tick: 0, mult: 0, isHazard: true, color: '#a855f7' });
          this.addZone({ type: 'blackhole', x: dg.bossRoom.cx + 210, y: dg.bossRoom.cy, r: 170, life: 14, maxLife: 14, tick: 0, mult: 0, isHazard: true, color: '#a855f7' });
          UI.toast('🕳️ SONG HỐ ĐEN HƯ KHÔNG XUẤT HIỆN!', 'text-fuchsia-400');
        }
      }

      if (!this.bossUlt) {
        boss.nextUltTimer = (boss.nextUltTimer ?? 14) - dt;
        const intactPillars = (ds.arenaPillars || []).some(Boolean);
        if (boss.nextUltTimer <= 0 && intactPillars) {
          boss.nextUltTimer = 17;
          this.bossUlt = { bx: boss.x, by: boss.y, t: 0, chargeDur: 2.5, bossName: boss.name };
          SFX.play('boss');
          UI.toast(`⚠️ ${boss.name} đang tụ Tuyệt Kỹ Tối Thượng — HÃY NẤP SAU CỘT ĐÁ (2.5s)!`, 'text-rose-400');
        }
      }
    }

    if (this.bossUlt) {
      this.bossUlt.t += dt;
      this.bossUlt.bx = boss.x; this.bossUlt.by = boss.y;
      const rem = Math.max(0, this.bossUlt.chargeDur - this.bossUlt.t);
      if (warnEl) {
        warnEl.textContent = `⚠️ NẤP SAU CỘT ĐÁ! (${rem.toFixed(1)}s)`;
        warnEl.classList.remove('hidden');
      }
      if (this.bossUlt.t >= this.bossUlt.chargeDur) {
        const hitPillars = new Set();
        const targets = [this.p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
        for (const tActor of targets) {
          if (!tActor || tActor.downed) continue;
          if (!DungeonGen.isPointInsideRect(tActor.x, tActor.y, dg.bossRoom)) continue;
          const shieldIdx = DungeonGen.findShieldingPillar(dg, ds, boss.x, boss.y, tActor.x, tActor.y);
          if (shieldIdx >= 0) {
            hitPillars.add(shieldIdx);
            Pools.spawnFloat(tActor.x, tActor.y - 42, '🛡️ CỘT ĐÁ ĐỠ ĐÒN!', '#38bdf8', 18, 1.0, true);
          } else {
            this.damageActor(tActor, (tActor.maxHp || 200) * 0.48, true);
            if (this.state !== 'PLAYING') return;
          }
        }
        if (hitPillars.size > 0) {
          ds.pillarCracked = ds.pillarCracked || [false, false, false, false];
          for (const pi of hitPillars) {
            const pObj = dg.arenaPillars && dg.arenaPillars[pi];
            if (!ds.pillarCracked[pi]) {
              ds.pillarCracked[pi] = true;
              if (pObj) {
                for (let k = 0; k < 14; k++) Pools.spawnParticle(pObj.x + rand(-18, 18), pObj.y + rand(-18, 18), rand(-150, 150), rand(-160, 120), 0.55, k % 3 === 0 ? '#fb923c' : '#94a3b8', rand(4, 7.5));
                this.slashArcs.push({ x: pObj.x, y: pObj.y, angle: 0, r: 78, life: 0.25, maxLife: 0.25, color: '#fb923c', full: true });
                Pools.spawnFloat(pObj.x, pObj.y - 36, '🪨 CỘT ĐÁ BỊ NỨT!', '#fb923c', 15, 0.9, true);
              }
            } else {
              ds.arenaPillars[pi] = false;
              if (pObj) {
                pObj.intact = false;
                for (let k = 0; k < 18; k++) Pools.spawnParticle(pObj.x + rand(-22, 22), pObj.y + rand(-22, 22), rand(-200, 200), rand(-200, 150), 0.65, '#64748b', rand(5, 9));
                this.slashArcs.push({ x: pObj.x, y: pObj.y, angle: 0, r: 96, life: 0.3, maxLife: 0.3, color: '#94a3b8', full: true });
                Pools.spawnFloat(pObj.x, pObj.y - 36, '💥 CỘT ĐÁ ĐÃ SẬP!', '#cbd5e1', 15, 0.9, true);
              }
            }
          }
          if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        }
        this.slashArcs.push({ x: boss.x, y: boss.y, angle: 0, r: 560, life: 0.48, maxLife: 0.48, color: '#ef4444', full: true, vfxKey: 'boss_ult_shockwave' });
        this.shake = Math.max(this.shake, 14);
        this.bossUlt = null;
        if (warnEl) warnEl.classList.add('hidden');
      }
    } else if (warnEl) {
      warnEl.classList.add('hidden');
    }
  },

  spawnLoop(dt = 0.016) {
    const m = this.currentMap, p = this.p;
    if (m.isHub || m.isDomain) return;

    // Endless Rift Spawner (Map 8): Squad-based finite army respecting strict 28 (Solo) / 36 (Co-op) active mob cap!
    if (m.isRift && this.riftState) {
      const rs = this.riftState;
      this._riftSpawnCd = Math.max(0, (this._riftSpawnCd || 0) - dt);
      const activeCap = this.getActiveMobCap();
      const activeReg = this.countActiveRegularMobs();
      if (rs.nextPortalOpen || rs.spawnedMobs >= rs.totalMobs || activeReg >= activeCap || this._riftSpawnCd > 0) return;
      const fl = rs.floor;
      const coopScale = this.getCoopScaling();
      const remToSpawn = rs.totalMobs - rs.spawnedMobs;
      const sqSize = Math.min(randInt(ROOM_PACK_MIN_SIZE, ROOM_PACK_MAX_SIZE), remToSpawn, activeCap - activeReg);
      if (sqSize <= 0) return;
      const baseA = rand(0, Math.PI * 2), baseD = rand(460, 680);
      const cx = clamp(p.x + Math.cos(baseA) * baseD, m.border + 120, m.w - m.border - 120);
      const cy = clamp(p.y + Math.sin(baseA) * baseD, m.border + 120, m.h - m.border - 120);
      const wtM = Math.pow(1.22, fl) * Math.pow(1.35, Account.worldTier - 1);
      const lv = 14 + fl * 8;
      const squad = this.buildSquadComposition(RIFT_MAP_ID, sqSize);
      for (let i = 0; i < squad.length; i++) {
        const sq = squad[i];
        const oa = (Math.PI * 2 / squad.length) * i + rand(-0.2, 0.2);
        const orad = sq.role === 'back' ? rand(85, 130) : rand(28, 68);
        const ex = clamp(cx + Math.cos(oa) * orad, m.border + 60, m.w - m.border - 60);
        const ey = clamp(cy + Math.sin(oa) * orad, m.border + 60, m.h - m.border - 60);
        this.enemies.push(this.createMonster(sq.mType, lv, ex, ey, {
          mapId: RIFT_MAP_ID, isElite: sq.isElite, squadRole: sq.role, wtM, coopScale
        }));
        rs.spawnedMobs++;
      }
      this._riftSpawnCd = 1.25;
      return;
    }

    const coopScale = this.getCoopScaling();
    // Chapter Bosses in Dungeon Mode are summoned cleanly via the Boss Altar Ritual [F]!
    if (!this.dungeon) {
      const bossCd = this.getBossCooldownSec(m.id);
      let nearArena = false;
      if (m.bossPos) {
        const ARENA_SQ = 480 * 480;
        if (distSq(p.x, p.y, m.bossPos.x, m.bossPos.y) < ARENA_SQ) nearArena = true;
        else if (NetMgr.isHost()) {
          for (const cp of this.coopPlayers.values()) {
            if (!cp.downed && distSq(cp.x, cp.y, m.bossPos.x, m.bossPos.y) < ARENA_SQ) { nearArena = true; break; }
          }
        }
      }
      if (!this.activeBoss && m.bossPos && bossCd <= 0 && (nearArena || this.bossReadyAutoSpawn[m.id])) {
        if (!this.enemies.find(e => e.isBoss && e.name === m.bossName)) {
          this.bossReadyAutoSpawn[m.id] = false;
          const wtM = Math.pow(1.48, Account.worldTier - 1), lv = m.lvMax + (Account.worldTier - 1) * 18;
          const bossHpMult = typeof BOSS_QUALITY_HP_MULT !== 'undefined' ? BOSS_QUALITY_HP_MULT : 2.15;
          const bossAtkMult = typeof BOSS_QUALITY_ATK_MULT !== 'undefined' ? BOSS_QUALITY_ATK_MULT : 1.45;
          const hp = Math.round((1650 + lv * 185) * wtM * coopScale.hpMult * bossHpMult);
          const fCfg = this.getCurrentFloorConfig();
          this.spawnBoss({
            bossId: (fCfg && (fCfg.bossId || fCfg.subBossId)) || `boss_ch${m.id}_f1`,
            name: m.bossName,
            mType: m.bossType,
            bossSprite: m.bossSprite || null,
            mapId: m.id,
            spawnX: m.bossPos.x,
            spawnY: m.bossPos.y,
            isFloorBoss: true,
            bossChapter: m.id,
            bossFloor: 1,
            floorNum: 1,
            isEventBoss: false,
            r: 52,
            level: lv,
            hp,
            atk: Math.round((22 + lv * 3.5) * wtM * coopScale.atkMult * bossAtkMult),
            def: Math.round(lv * 2),
            spd: 92,
            atkCd: 1.6
          });
        }
      }
    }

    // Room Pack Respawn nhanh (8 giây + mỗi cụm 6–10 quái + trần 28/36)
    this._packCheckT = (this._packCheckT || 0) + dt;
    if (this._packCheckT >= 0.35) {
      this._packCheckT = 0;
      this.updateRoomPacks();
    }
  },

  /* ==================== MASTER LOOP ==================== */
  masterLoop(now) {
    this._rafId = null;
    if (!this.lastTime) {
      this.lastTime = now;
      this._fpsCapLastMs = now;
      this._fpsWinStart = now;
    }

    // Native refresh-rate unlocked by default ('auto' = 60/120/144Hz+); optional '60' battery-saver cap
    const fpsLimit = (typeof Account !== 'undefined' && Account.getFpsLimit) ? Account.getFpsLimit() : 'auto';
    if (fpsLimit === '60') {
      const targetMs = 1000 / 60;
      const elapsedCap = now - (this._fpsCapLastMs || 0);
      if (elapsedCap < targetMs - 1.2) {
        this.scheduleNextFrame();
        return;
      }
      this._fpsCapLastMs = elapsedCap > targetMs * 4 ? now : (now - (elapsedCap % targetMs));
    } else {
      this._fpsCapLastMs = now;
    }

    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    const dt = Math.min(rawDt, 0.05);
    this.lastTime = now;
    this.time += dt;
    if (typeof Pools !== 'undefined' && Pools.beginFrame) Pools.beginFrame();

    // Rolling FPS counter (+ Auto-FPS Scaler + Co-op diagnostics only when in Co-op!)
    this._fpsFrames++;
    if (now - this._fpsWinStart >= 500) {
      this.fps = Math.min(360, Math.max(1, Math.round(this._fpsFrames * 1000 / Math.max(1, now - this._fpsWinStart))));
      this._fpsFrames = 0;
      this._fpsWinStart = now;
    }
    this.updateAutoPerfScaler(now, true);
    if (NetMgr.isCoop()) NetMgr.recordFrameForFps();

    if (this.state === 'TITLE') {
      this.renderTitleBackdrop(this.time, dt);
      if (UI.animateTitleCanvas) UI.animateTitleCanvas(this.time);
    } else if (this.state === 'SELECT') {
      this.renderTitleBackdrop(this.time, dt);
      UI.animateSelectCanvases(this.time);
    } else if (this.state === 'MODAL' || this.state === 'DIALOGUE') {
      if (this.p && this.prevStateBeforeModal === 'PLAYING') this.renderWorld();
      else this.renderTitleBackdrop(this.time, dt);
      UI.animateModalCanvases(this.time);
    } else if (this.state === 'PLAYING') {
      if (this.hitstop > 0) this.hitstop = Math.max(0, this.hitstop - dt);
      else this.updateCombat(dt);
      this.renderWorld();
    } else if (this.state === 'DEAD') {
      if (!this._deadFrameRendered) {
        this._deadFrameRendered = true;
        this.renderWorld();
      }
    }
    this.scheduleNextFrame();
  },

  updateCombat(dt) {
    this._frameTick = (this._frameTick || 0) + 1;
    if (this._domainExitGrace > 0) this._domainExitGrace = Math.max(0, this._domainExitGrace - dt);
    const p = this.p, hd = Account.heroes[p.id], st = hd.stats, m = this.currentMap;
    this.saveTimer += dt;
    if (this.saveTimer >= 15) { this.saveTimer = 0; this.syncBackToAccount(); }
    if (m && m.isHub) this.targetCamZoom = this.getDesiredHubZoom();
    this.camZoom = lerp(this.camZoom || 1, this.targetCamZoom || 1, 1 - Math.exp(-6 * dt));

    if (this.bossForeshadow) {
      this.bossForeshadow.timer -= dt;
      if (this.bossForeshadow.timer <= 0) {
        this.bossForeshadow = null;
        const btb = document.getElementById('bossThreatBanner');
        if (btb) btb.classList.add('hidden');
      }
    }

    // CLIENT MODE: Client-Side Prediction (60 FPS instant response!) + Host Snapshot Interpolation!
    if (NetMgr.isClient()) {
      const vw = window.innerWidth, vh = window.innerHeight;
      if (!this.lowPerfThrottle) {
        for (const wp of this.weatherPts) {
          wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
          if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
          if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
        }
      }
      if (Account.blessing) {
        Account.blessing.rem -= dt;
        if (Account.blessing.rem <= 0) { Account.blessing = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }
      if (Account.devilPact) {
        Account.devilPact.rem -= dt;
        if (Account.devilPact.rem <= 0) { Account.devilPact = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }
      this.tickAlchemyBuffs(dt, true);

      this.updateActorTimers(p, dt);
      p.mp = Math.min(st.maxMp, (p.mp || 0) + (m.isHub ? st.maxMp * 0.45 : st.mpRegen) * dt);
      this.updateDungeon(dt);

      if (!this.bossCutscene) {
        let mx = Input.joyX, my = Input.joyY;
        if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
        if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
        if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
        if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
        const manualMove = Math.abs(mx) > 0.05 || Math.abs(my) > 0.05 || Input.atk || Input.keys['j'];
        if (manualMove && this.isAutoWalking) this.cancelAutoWalk();
        else if (!manualMove && this.isAutoWalking) {
          const aw = this.stepAutoWalk(dt);
          if (aw) { mx = aw.mx; my = aw.my; }
        }
        p.moving = !((p.rooted || 0) > 0 || (p.stunned || 0) > 0) && (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
        if (p.moving) {
          const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
          if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
          p.dir = this.resolveDirFromVec(mx, my, p.dir);
          const bSpd = (p.buffs.spd > 0 ? 1.25 : 1)
            * (p.buffs.bloodThirst > 0 ? (1 + (p.buffs.bloodThirstSpdBonus || 0.2)) : 1)
            * (p.buffs.dragonSoulHaste > 0 ? 1.2 : 1)
            * (p.buffs.sylvanFieldSpd > 0 ? 1.35 : 1)
            * ((p.slowed || 0) > 0 ? 0.58 : 1)
            * ((p.fireSlow || 0) > 0 ? 0.75 : 1)
            * ((p.boneFireSlow || 0) > 0 ? 0.70 : 1)
            * ((p.slimeSlow || 0) > 0 ? 0.60 : 1)
            * (((p.corrosiveSlow || 0) > 0 || (p.corrosiveSlowZoneT || 0) > 0) ? (1 - Math.max(p.corrosiveSlow || 0, 0.25)) : 1)
            * ((p.quicksandSlow || 0) > 0 ? 0.55 : 1);
          const spd = p.downed ? 75 : st.spd * (m.isHub ? 1.25 : 1) * (p.dashT > 0 ? 3.0 : 1) * bSpd * (p.hazardSlow ? 0.65 : 1);
          if (p.dashT > 0 && !p.downed && Account.getQualityCaps().ghosts) {
            p._ghostCd = (p._ghostCd || 0) - dt;
            if (p._ghostCd <= 0) {
              p._ghostCd = 0.028;
              Pools.spawnGhost(p.ghosts, p.x, p.y, p.facing, 0.22, p.dir);
            }
          } else {
            p._ghostCd = 0;
          }
          this.moveActorClamped(p, p.x + mx * spd * dt, p.y + my * spd * dt);
          if (Math.random() < dt * 8) Pools.spawnParticle(p.x, p.y + 18, rand(-18, 18), rand(-10, 5), 0.22, '#e2e8f0', 3.2);
        }
        if (m.isHub && (this.hubSubZone || 'city') === 'city') this.updateCityVillagers(dt);
        this.updateStoryNpcBarks(dt);
        const wantAtk = !this.decorateMode && (Input.atk || Input.keys['j'] || (this.autoAtk && this.hasClientAutoAtkTarget()));
        if (!p.downed && wantAtk && p.attackCd <= 0) {
          this.performAttack(p, this.getAim(), true);
        }
      }

      for (let i = this.projs.length - 1; i >= 0; i--) {
        const pr = this.projs[i];
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
        if (pr.life <= 0) { Pools.freeProj(pr); Pools.swapPop(this.projs, i); }
      }

      const camClientAlpha = 1 - Math.exp(-10 * dt);
      this.camX += (p.x - this.camX) * camClientAlpha;
      this.camY += (p.y - this.camY) * camClientAlpha;
      const zm = this.camZoom || 1;
      Input.wx = this.camX + (Input.mx - vw / 2) / zm;
      Input.wy = this.camY + (Input.my - vh / 2) / zm;
      this.detectInteractable();
      Pools.update(dt);
      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life -= dt;
        if (this.slashArcs[i].life <= 0) Pools.swapPop(this.slashArcs, i);
      }
      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) Pools.swapPop(this.beams, i);
      }
      this.zones.length = 0;
      this.shake = Math.max(0, this.shake - dt * 24);
      this._resinTickAcc = (this._resinTickAcc || 0) + dt;
      if (this._resinTickAcc >= 1.0) { this._resinTickAcc = 0; Account.syncResin(Date.now()); }
      NetMgr.tick(dt, this);
      UI.updateHUD();
      return;
    }

    // Live 1-second Real-Time Resin Synchronization (160/160 cap, 6 min per +1)
    this._resinTickAcc = (this._resinTickAcc || 0) + dt;
    if (this._resinTickAcc >= 1.0) {
      this._resinTickAcc = 0;
      Account.syncResin(Date.now());
    }

    // Artifact Domain Wave Progression Countdown
    if (m.isDomain && this.domainState && !this.domainState.cleared && this.domainState.nextWaveTimer > 0) {
      this.domainState.nextWaveTimer -= dt;
      if (this.domainState.nextWaveTimer <= 0) {
        this.spawnDomainWave(this.domainState.wave + 1);
      }
    }

    // Monitor Wall-Clock Real-Time Respawn Timers: Chapter Bosses (20m) & Mini-Bosses (10m)
    if (Account.bossRespawns) {
      for (const bKey in Account.bossRespawns) {
        const rem = Account.getBossRespawnRemainingSec(bKey);
        if (rem > 0) {
          this.bossWaitingRespawn[bKey] = true;
        } else {
          const wasWaiting = !!this.bossWaitingRespawn[bKey];
          this.bossWaitingRespawn[bKey] = false;
          Account.clearBossRespawn(bKey);
          if (wasWaiting) {
            if (bKey === 'goblin_warlord') {
              if (this.dungeon && this.dungeonState && this.dungeonState.goblinCampState === 'defeated') {
                this.dungeonState.goblinCampState = 'idle';
                if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
              }
              UI.toast('🥁 Thủ Lĩnh Goblin Bạo Chúa tại Chương I đã hồi sinh! Có thể đánh Trống Chiến lại!', 'text-orange-300');
            } else if (bKey === 'swamp_hydra') {
              if (this.dungeon && this.dungeonState && this.dungeonState.hydraDenState === 'defeated') {
                this.dungeonState.hydraDenState = 'idle';
                if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
              }
              UI.toast('🐍 Mãng Xà 5 Đầu tại Chương II đã hồi sinh! Có thể tái chiến tại Hang Mãng Xà!', 'text-lime-300');
            } else if (bKey === 'swamp_scorpion_boss') {
              if (this.dungeon && this.dungeonState && this.dungeonState.scorpionDenState === 'defeated') {
                this.dungeonState.scorpionDenState = 'idle';
                if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
              }
              UI.toast('🦂 Bọ Cạp Chúa Đầm Lầy tại Chương II đã hồi sinh! Có thể tái chiến tại Hố Bọ Cạp Độc!', 'text-purple-300');
            } else if (bKey === 'bone_dragon') {
              if (this.dungeon && this.dungeonState && this.dungeonState.boneGraveyardState === 'defeated') {
                this.dungeonState.boneGraveyardState = 'idle';
                if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
              }
              UI.toast('🐉 Rồng Xương Sa Mạc tại Chương III đã hồi sinh! Có thể tái chiến tại Nghĩa Địa Rồng Xương!', 'text-cyan-300');
            } else if (bKey === 'desert_stalker') {
              if (this.dungeon && this.dungeonState && this.dungeonState.stalkerState === 'defeated') {
                this.dungeonState.stalkerState = 'idle';
                if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
              }
              UI.toast('👁️ Bóng Ma Sát Thủ Sa Mạc đã sẵn sàng phục kích trở lại!', 'text-rose-300');
            } else {
              const chM = bKey.match(/^boss_ch(\d+)$/);
              if (chM) {
                const mid = Number(chM[1]);
                this.bossWaitingRespawn[mid] = false;
                this.bossReadyAutoSpawn[mid] = true;
                if (m.id === mid && this.dungeon && this.dungeonState && this.dungeonState.bossRitualState === 'defeated') {
                  this.dungeonState.bossRitualState = 'idle';
                  if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
                  UI.toast(`☠️ ${getMapDef(mid).bossName} đã tái xuất! Bấm [F] tại Bàn Thờ để khiêu chiến lại!`, 'text-amber-300');
                } else {
                  UI.toast(`☠️ Boss Chương tại ${getMapDef(mid).name} đã hồi sinh sau 20 phút!`, 'text-amber-300');
                }
              }
            }
          }
        }
      }
    }

    if (!p.downed) p.mp = Math.min(st.maxMp, (p.mp || 0) + (m.isHub ? st.maxMp * 0.45 : st.mpRegen) * dt);

    if (Account.blessing) {
      Account.blessing.rem -= dt;
      if (Account.blessing.rem <= 0) { Account.blessing = null; Account.computeHeroStats(p.id); UI.toast('✨ Phước Lành Chuyến Đi đã hết hiệu lực.', 'text-slate-300'); }
    }
    if (Account.devilPact) {
      Account.devilPact.rem -= dt;
      if (Account.devilPact.rem <= 0) { Account.devilPact = null; Account.computeHeroStats(p.id); UI.toast('😈 Khế Ước Ác Quỷ đã kết thúc!', 'text-rose-300'); }
    }
    this.tickAlchemyBuffs(dt, false);

    if (m.isHub && p.hp < st.maxHp) p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.35 * dt);

    if (st.sets && st.sets.holy4) {
      p.holyShieldCd = (p.holyShieldCd || 6) - dt;
      if (p.holyShieldCd <= 0) {
        p.holyShieldCd = 6.0;
        this.grantActorShield(p, st.maxHp * 0.15, SHIELD_DURATION_SEC);
      }
    }

    if (m.isRift && this.riftState && !this.riftState.nextPortalOpen) {
      this.riftState.timer -= dt;
      if (this.riftState.timer <= 0) {
        UI.toast(`⌛ Hết giờ tại Vết Nứt Tầng ${this.riftState.floor}! Đưa về Thánh Địa!`, 'text-rose-400');
        this.teleportToMap(0);
        return;
      }
    }

    const vw = window.innerWidth, vh = window.innerHeight;
    if (!this.lowPerfThrottle) {
      for (const wp of this.weatherPts) {
        wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
        if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
        if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
      }
    }

    this.updateActorTimers(p, dt);
    this.updateDungeon(dt);
    if (this.state !== 'PLAYING') return;

    // Pause action smoothly during 1.85s Boss Awakening Cutscene!
    if (this.bossCutscene) {
      const camBossAlpha = 1 - Math.exp(-8 * dt);
      this.camX += ((this.dungeon && this.dungeon.bossPos ? this.dungeon.bossPos.x : p.x) - this.camX) * camBossAlpha;
      this.camY += ((this.dungeon && this.dungeon.bossPos ? this.dungeon.bossPos.y : p.y) - this.camY) * camBossAlpha;
      Pools.update(dt);
      this.shake = Math.max(0, this.shake - dt * 24);
      if (NetMgr.isCoop()) NetMgr.tick(dt, this);
      UI.updateHUD();
      return;
    }

    if (!m.isHub) this.mapElapsed = (this.mapElapsed || 0) + dt;

    // Cột Đá Cổ: tự động kích hoạt ngay trên khung hình đầu tiên khi bất kỳ người chơi nào bước vào vùng kích hoạt R=145px
    if (this.monolith && !this.monolith.triggered && !this.monolith.active && !this.monolith.done && !NetMgr.isClient()) {
      const ml = this.monolith;
      const trigSq = 145 * 145;
      const actors = this.getActiveActors();
      for (let ai = 0; ai < actors.length; ai++) {
        const act = actors[ai];
        if (act && !act.downed && distSq(act.x, act.y, ml.x, ml.y) <= trigSq) {
          this.startMonolithEvent();
          break;
        }
      }
    }

    if (!NetMgr.isClient()) {
      this.updateDesertStalkerAmbushScheduler(dt);
    }

    if (this.monolith && this.monolith.active) {
      const ml = this.monolith;
      const prevT = ml.timer;
      ml.timer -= dt;
      ml.laserAngle += dt * 0.85;
      if (prevT > 30 && ml.timer <= 30) this.spawnMonolithWave();
      if (prevT > 15 && ml.timer <= 15) this.spawnMonolithWave();
      for (let i = 0; i < 2; i++) {
        const la = ml.laserAngle + i * Math.PI;
        const x1 = ml.x, y1 = ml.y - 20;
        const x2 = ml.x + Math.cos(la) * ml.radius, y2 = ml.y + Math.sin(la) * ml.radius;
        const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
        const t = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / len2, 0, 1);
        if (distSq(x1 + t * dx, y1 + t * dy, p.x, p.y) < 400) this.hitPlayer(st.maxHp * 0.35 * dt * 3);
      }
      if (ml.timer <= 0) {
        ml.active = false; ml.done = true;
        SFX.play('lvl');
        Account.essence += 140;
        const reward = LootSys.generate(Math.max(m.lvMin, hd.level), null, 3, 75, null, p.id);
        this.safeLootDrop(ml.x, ml.y + 50, reward, 120);
        if (ml.isRiftSurprise && this.riftState) {
          this.riftState.surpriseCleared = true;
          UI.toast('✅ Đã sống sót qua Bẫy Phong Ấn Lazer! Nhận trang bị Sử Thi+ & +140 Tinh Chất!', 'text-emerald-300');
          this.checkRiftFloorClear();
        } else {
          UI.toast('⛓️ PHÁ VỠ PHONG ẤN! Nhận chắc chắn trang bị Sử Thi+ & +140 Tinh Chất!', 'text-purple-300');
        }
      }
    }

    if (!m.isHub) {
      if (this.activeEvent) {
        const ev = this.activeEvent;
        if (!ev.isRiftSurprise) ev.timer -= dt;
        if (ev.type === 'meteor_storm') {
          ev.meteorCd -= dt;
          if (ev.meteorCd <= 0) {
            ev.meteorCd = 1.05;
            const tx = clamp(p.x + rand(-340, 340), m.border + 80, m.w - m.border - 80);
            const ty = clamp(p.y + rand(-340, 340), m.border + 80, m.h - m.border - 80);
            this.telegraphs.push({ x: tx, y: ty, r: 85, t: 0, dur: 1.5, dmg: Math.round(st.maxHp * 0.24), friendlyFire: true });
          }
        } else if (ev.type === 'caravan') {
          let hasCaravan = false;
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            if (this.enemies[ei] && this.enemies[ei].isCaravan) { hasCaravan = true; break; }
          }
          if (!hasCaravan && !ev.chest) {
            ev.chest = { x: ev.exitPortal.x, y: ev.exitPortal.y, opened: false };
            ev.desc = 'Rương Khổng Lồ đã xuất hiện tại Cổng Thoát! Lại gần bấm [F] để mở!';
            ev.timer = Math.max(ev.timer, 35);
            UI.toast('👑 Rương Khổng Lồ đã xuất hiện tại Cổng Thoát! (99% Mimic / 1% Rương Thật)', 'text-amber-300');
          }
        }
        if (!ev.isRiftSurprise && ev.timer <= 0) this.activeEvent = null;
      } else if (!m.isRift && !(this.monolith && this.monolith.active)) {
        this.eventTimer -= dt;
        if (this.eventTimer <= 0) { this.eventTimer = 55; this.triggerRandomEvent(); }
      }
    }
    if (m.isRift && this.riftState) this.checkRiftFloorClear();

    // Active continuous buffs & Red Weapon Passive cooldowns for ALL Host/Client actors
    const activeActors = this.getActiveActors();
    for (let ai = 0; ai < activeActors.length; ai++) {
      const act = activeActors[ai];
      if (!act || act.downed) continue;
      if (act.redGoldCd > 0) act.redGoldCd = Math.max(0, act.redGoldCd - dt);
      if (act.redSandCd > 0) act.redSandCd = Math.max(0, act.redSandCd - dt);
      if (act.redBatCd > 0) act.redBatCd = Math.max(0, act.redBatCd - dt);
      if (act.redLavaCd > 0) act.redLavaCd = Math.max(0, act.redLavaCd - dt);
      if (!act.buffs) continue;
      const ast = this.getActorStats(act);
      if (act.buffs.whirl > 0 && Math.floor(this.time * 12) !== Math.floor((this.time - dt) * 12)) {
        this.aoe(act.x, act.y, 155, 0.78, '#f97316', null, 0, true, ast.atk, act);
        if (act.whirlBranch === 'A') {
          const PULL_MAX_SQ = 260 * 260, PULL_MIN_SQ = 25 * 25;
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (!e || e.isBoss || e.hp <= 0) continue;
            const pdx = act.x - e.x, pdy = act.y - e.y;
            const d2 = pdx * pdx + pdy * pdy;
            if (d2 < PULL_MAX_SQ && d2 > PULL_MIN_SQ) {
              const inv = (190 * dt) / Math.sqrt(d2);
              const moved = this.moveEntityInWorld(e.x, e.y, e.x + pdx * inv, e.y + pdy * inv, e.r);
              e.x = moved.x; e.y = moved.y;
              this.clampMobToOwnerRoom(e);
            }
          }
        } else if (act.whirlBranch === 'B') {
          const axA = this.time * 6;
          this.addProj(Pools.allocProj({ ownerId: this.getActorId(act), ownerActor: act, flatAtk: ast.atk, x: act.x, y: act.y, vx: Math.cos(axA) * 560, vy: Math.sin(axA) * 560, r: 12, life: 0.75, mult: 0.9, pierce: 2, color: '#fb923c', status: 'burn', vfx: 'shuriken' }));
        }
        if (act.whirlAwakened && act.buffs.whirl <= dt * 1.6) {
          this.aoe(act.x, act.y, 220, 2.5, '#ef4444', 'burn', 90, true, ast.atk, act);
        }
      }
      if (act.buffs.mist > 0 && Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) {
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (!e || e.hp <= 0) continue;
          const mr = 98 + e.r;
          if (distSq(act.x, act.y, e.x, e.y) <= mr * mr) {
            this.hitEnemy(e, act.mistDamage ? 1.15 : 0.65, 'bleed', ast.atk, false, 1.0, act);
            this.healActor(act, (ast.maxHp || 200) * (act.mistDamage ? 0.065 : 0.04));
          }
        }
      }
      if (act.buffs.bulletTime > 0) {
        act.buffs.bulletTick = (act.buffs.bulletTick || 0) - dt;
        if (act.buffs.bulletTick <= 0 && (act.bulletShotsLeft === undefined || act.bulletShotsLeft > 0)) {
          act.buffs.bulletTick += (act.bulletAwakened ? 0.18 : 0.22);
          if (act.bulletShotsLeft !== undefined) act.bulletShotsLeft--;
          let aim = (act === p ? this.getAim() : act.aimAngle) + rand(-0.22, 0.22);
          let lockedEnemy = null;
          if (act.bulletBranch === 'A' && this.enemies.length > 0) {
            let bestBoss = null, bestBossD2 = Infinity, bestMob = null, bestMobD2 = Infinity;
            for (let ei = 0; ei < this.enemies.length; ei++) {
              const ce = this.enemies[ei];
              if (!ce || ce.hp <= 0) continue;
              const cd2 = distSq(act.x, act.y, ce.x, ce.y);
              if (ce.isBoss && cd2 < bestBossD2) { bestBossD2 = cd2; bestBoss = ce; }
              else if (cd2 < bestMobD2) { bestMobD2 = cd2; bestMob = ce; }
            }
            lockedEnemy = bestBoss || bestMob;
            if (lockedEnemy) aim = Math.atan2(lockedEnemy.y - act.y, lockedEnemy.x - act.x);
          }
          if (act === p) SFX.play('shoot');
          this.addProj(Pools.allocProj({
            ownerId: this.getActorId(act), ownerActor: act, flatAtk: ast.atk,
            x: act.x, y: act.y, vx: Math.cos(aim) * 920, vy: Math.sin(aim) * 920,
            r: 9, life: 1.05,
            mult: (act.bulletAwakened ? 0.48 : 0.42) * (act.bulletDmgScale || 1.0),
            pierce: act.bulletAwakened ? 2 : 1,
            bounceLeft: act.bulletBranch === 'B' ? 2 : 0,
            streakHitMap: act.bulletBranch === 'A' ? act.bulletStreakMap : null,
            streakStep: act.bulletBranch === 'A' ? 0.06 : 0,
            streakCap: act.bulletBranch === 'A' ? 0.48 : 0,
            homingTarget: act.bulletBranch === 'A' ? lockedEnemy : null,
            color: act.bulletAwakened ? '#fde047' : '#fbbf24', homing: true,
            vfx: act.bulletAwakened ? 'vance4th' : 'bullet'
          }));
        }
      }
    }

    // Rebuild 128x128 Spatial Hash Grid once per frame BEFORE attacks/summons/projectiles/separation!
    if (typeof SpatialGrid !== 'undefined') SpatialGrid.rebuild(this.enemies);

    // Player Movement with Ice Friction + Dungeon Wall Sliding Collision
    let mx = Input.joyX, my = Input.joyY;
    if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
    const manualMove = Math.abs(mx) > 0.05 || Math.abs(my) > 0.05 || Input.atk || Input.keys['j'];
    if (manualMove && this.isAutoWalking) this.cancelAutoWalk();
    else if (!manualMove && this.isAutoWalking) {
      const aw = this.stepAutoWalk(dt);
      if (aw) { mx = aw.mx; my = aw.my; }
    }
    p.moving = !((p.rooted || 0) > 0 || (p.stunned || 0) > 0) && (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
    const prevPx = p.x, prevPy = p.y;
    const feverSpd = p.combo >= 25 ? 1.1 : 1;
    const extraSpd = (p.buffs.spd > 0 ? 1.28 : 1)
      * (p.buffs.bloodThirst > 0 ? (1 + (p.buffs.bloodThirstSpdBonus || 0.2)) : 1)
      * (p.buffs.dragonSoulHaste > 0 ? 1.2 : 1)
      * (p.buffs.sylvanFieldSpd > 0 ? 1.35 : 1)
      * ((p.slowed || 0) > 0 ? 0.58 : 1)
      * ((p.fireSlow || 0) > 0 ? 0.75 : 1)
      * ((p.boneFireSlow || 0) > 0 ? 0.70 : 1)
      * ((p.slimeSlow || 0) > 0 ? 0.60 : 1)
      * (((p.corrosiveSlow || 0) > 0 || (p.corrosiveSlowZoneT || 0) > 0) ? (1 - Math.max(p.corrosiveSlow || 0, 0.25)) : 1)
      * ((p.quicksandSlow || 0) > 0 ? 0.55 : 1)
      * ((p.acidSlow || 0) > 0 ? Math.max(0.45, 1 - (p.acidSlowAmt || 0.30)) : 1);
    const spd = p.downed ? 75 : st.spd * (m.isHub ? 1.25 : 1) * feverSpd * (p.dashT > 0 ? 3.1 : 1) * extraSpd * (p.hazardSlow ? 0.65 : 1);
    if (p.moving) {
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
      if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
      p.dir = this.resolveDirFromVec(mx, my, p.dir);
      if (p.dashT > 0 && !p.downed && Account.getQualityCaps().ghosts) {
        p._ghostCd = (p._ghostCd || 0) - dt;
        if (p._ghostCd <= 0) {
          p._ghostCd = 0.028;
          Pools.spawnGhost(p.ghosts, p.x, p.y, p.facing, 0.22, p.dir);
        }
      } else {
        p._ghostCd = 0;
      }
      if (p.onIce) {
        const iceAlpha = 1 - Math.exp(-3.5 * dt);
        p.iceVx = lerp(p.iceVx || 0, mx * spd * 1.15, iceAlpha);
        p.iceVy = lerp(p.iceVy || 0, my * spd * 1.15, iceAlpha);
      } else {
        p.iceVx = mx * spd; p.iceVy = my * spd;
      }
      this.moveActorClamped(p, p.x + p.iceVx * dt, p.y + p.iceVy * dt);
      if (Math.random() < dt * 9) Pools.spawnParticle(p.x, p.y + 18, rand(-20, 20), rand(-12, 6), 0.24, '#e2e8f0', 3.5);
    } else if (p.onIce && (Math.abs(p.iceVx || 0) > 10 || Math.abs(p.iceVy || 0) > 10)) {
      p.iceVx *= Math.pow(0.25, dt); p.iceVy *= Math.pow(0.25, dt);
      this.moveActorClamped(p, p.x + p.iceVx * dt, p.y + p.iceVy * dt);
    }
    p.vx = dt > 0.001 ? (p.x - prevPx) / dt : 0;
    p.vy = dt > 0.001 ? (p.y - prevPy) / dt : 0;

    const camTargetX = (m.isHub && this.hubSubZone === 'house' && this.decorateMode && typeof HOUSE_LAYOUT !== 'undefined') ? HOUSE_LAYOUT.w / 2 : p.x;
    const camTargetY = (m.isHub && this.hubSubZone === 'house' && this.decorateMode && typeof HOUSE_LAYOUT !== 'undefined') ? HOUSE_LAYOUT.h / 2 + 50 : p.y;
    const camAlpha = 1 - Math.exp(-10 * dt);
    this.camX += (camTargetX - this.camX) * camAlpha;
    this.camY += (camTargetY - this.camY) * camAlpha;
    const zm = this.camZoom || 1;
    Input.wx = this.camX + (Input.mx - vw / 2) / zm;
    Input.wy = this.camY + (Input.my - vh / 2) / zm;

    if (m.isHub && (this.hubSubZone || 'city') === 'city') this.updateCityVillagers(dt);
    this.updateStoryNpcBarks(dt);
    this.detectInteractable();

    let hasTargetNearby = false;
    if (this.autoAtk && !m.isHub && !p.downed) {
      const autoR = Math.max(st.range + 70, 500), autoRSq = autoR * autoR;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const en = this.enemies[ei];
        if (en && distSq(p.x, p.y, en.x, en.y) < autoRSq) { hasTargetNearby = true; break; }
      }
    }
    if (!p.downed && !this.decorateMode && (Input.atk || Input.keys['j'] || hasTargetNearby) && p.attackCd <= 0) this.performAttack(p);

    // Allied Summons (Skeletons, Kamikaze Bone Golems, Vesper Shadow Clones, Nova Turrets & Drones)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const sm = this.summons[i];
      const owner = sm.ownerActor || p;
      sm.life -= dt; sm.atkCd = Math.max(0, sm.atkCd - dt);
      if (sm.frenzy > 0) sm.frenzy = Math.max(0, sm.frenzy - dt);
      if (sm.empowered > 0) sm.empowered = Math.max(0, sm.empowered - dt);
      if (sm.necroDR > 0) sm.necroDR = Math.max(0, sm.necroDR - dt);
      if (sm.hitFlash > 0) sm.hitFlash = Math.max(0, sm.hitFlash - dt);

      // Enemies in contact can damage melee summons (Vesper Shadow Clones & Morwen Skeletons)
      if (!sm.isTurret && sm.hp > 0 && typeof SpatialGrid !== 'undefined') {
        const hitNear = SpatialGrid.query(sm.x, sm.y, (sm.r || 16) + 24, _gridBufSep);
        const dr = sm.necroDR > 0 ? 0.75 : 1.0;
        const smBaseR = (sm.r || 16) + 3;
        for (let ei = 0; ei < hitNear.length; ei++) {
          const ce = hitNear[ei];
          if (!ce || ce.hp <= 0) continue;
          const cr = smBaseR + ce.r;
          if (distSq(sm.x, sm.y, ce.x, ce.y) < cr * cr) {
            sm.hp -= (this.getEnemyEffAtk(ce) || 10) * dt * 0.9 * dr;
            sm.hitFlash = 0.08;
          }
        }
      }

      if (sm.life <= 0 || sm.hp <= 0) {
        if (sm.isBoneGolem) {
          this.aoe(sm.x, sm.y, 145, 2.0, '#84cc16', 'poison', 55, true, sm.atk, owner);
          const sc = SpatialGrid.query(sm.x, sm.y, 150, _gridBufAoe);
          const BG_SQ = 150 * 150;
          for (let ei = 0; ei < sc.length; ei++) if (distSq(sm.x, sm.y, sc[ei].x, sc[ei].y) <= BG_SQ) sc[ei].armorBreak = 5.5;
        } else if (sm.isVesperClone && sm.explodeBleed) {
          const oSt = this.getActorStats(owner);
          this.aoe(sm.x, sm.y, 148, 1.35 * (sm.dmgScale || 1), '#a855f7', 'bleed', 45, true, oSt.atk, owner);
          for (let k2 = 0; k2 < 12; k2++) {
            const pa = (Math.PI * 2 / 12) * k2;
            Pools.spawnParticle(sm.x, sm.y, Math.cos(pa) * rand(80, 190), Math.sin(pa) * rand(80, 190), 0.36, k2 % 2 === 0 ? '#a855f7' : '#22d3ee', rand(3.5, 6));
          }
        }
        Pools.swapPop(this.summons, i);
        continue;
      }
      if (sm.isDrone && owner) {
        const oa = this.time * 2.4 + (sm.orbitIdx || 0) * Math.PI;
        sm.x = owner.x + Math.cos(oa) * 52; sm.y = owner.y + Math.sin(oa) * 52;
      }
      const searchR = sm.isTurret ? 460 : 540;
      let tgt = null, bdSq = searchR * searchR;
      const smCands = SpatialGrid.query(sm.x, sm.y, searchR, _gridBufHom);
      for (let ei = 0; ei < smCands.length; ei++) {
        const e = smCands[ei];
        if (!e || e.hp <= 0) continue;
        const d2 = distSq(sm.x, sm.y, e.x, e.y);
        if (d2 < bdSq) { bdSq = d2; tgt = e; }
      }
      if (sm.isTurret) {
        if (tgt) {
          sm.aim = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (sm.atkCd <= 0) {
            sm.atkCd = sm.overdrive ? 0.45 : 0.65;
            if (sm.isShadowClone) {
              this.addProj(Pools.allocProj({ ownerId: this.getActorId(owner), ownerActor: owner, flatAtk: sm.atk, x: sm.x, y: sm.y, vx: Math.cos(sm.aim) * 760, vy: Math.sin(sm.aim) * 760, r: 7.5, life: 0.65, mult: 1.0, pierce: 2, color: '#22d3ee', vfx: 'shuriken' }));
            } else {
              this.beams.push({ x1: sm.x, y1: sm.y - 10, x2: tgt.x, y2: tgt.y, life: 0.14, maxLife: 0.14, color: sm.isDrone ? '#facc15' : '#22d3ee', jagged: true });
              this.hitEnemy(tgt, 1.0, null, sm.atk, false, 1.0, owner, sm.isDrone ? 0.35 : 0);
            }
          }
        }
        if (sm.electricLink && !sm.isDrone) {
          sm.linkCd = Math.max(0, (sm.linkCd || 0) - dt);
          if (sm.linkCd <= 0) {
            sm.linkCd = 0.45;
            const LINK_SQ = 320 * 320;
            for (let oi = 0; oi < this.summons.length; oi++) {
              const other = this.summons[oi];
              if (other !== sm && other.electricLink && other.id > sm.id && distSq(sm.x, sm.y, other.x, other.y) < LINK_SQ) {
                this.beams.push({ x1: sm.x, y1: sm.y - 8, x2: other.x, y2: other.y - 8, life: 0.2, maxLife: 0.2, color: '#38bdf8', jagged: true });
                this.hitLine(sm.x, sm.y, other.x, other.y, 26, 0.45, 'slow', owner);
              }
            }
          }
        }
      } else if (sm.isVesperClone) {
        // Vesper R Shadow Clone: autonomously chases nearby enemies & slashes (45% Vesper DMG, can Crit!)
        if (tgt) {
          const a = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          sm.aim = a; sm.facing = Math.cos(a) >= 0 ? 1 : -1;
          sm.dir = this.resolveDirFromVec(Math.cos(a), Math.sin(a), sm.dir);
          const stopR = sm.r + tgt.r + 10;
          if (bdSq > stopR * stopR) {
            const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * dt, sm.y + Math.sin(a) * sm.spd * dt, sm.r);
            sm.x = moved.x; sm.y = moved.y;
          } else if (sm.atkCd <= 0) {
            sm.atkCd = 0.72;
            const oSt = this.getActorStats(owner);
            this.hitEnemy(tgt, 0.32 * (sm.dmgScale || 1), null, oSt.atk, false, 1.0, owner);
            this.slashArcs.push({ x: sm.x, y: sm.y, angle: a, r: 54, span: 1.2, life: 0.14, maxLife: 0.14, color: '#a855f7', xSlash: true });
          }
        } else if (distSq(sm.x, sm.y, owner.x, owner.y) > 85 * 85) {
          const a = Math.atan2(owner.y - sm.y, owner.x - sm.x);
          sm.aim = a; sm.facing = Math.cos(a) >= 0 ? 1 : -1;
          sm.dir = this.resolveDirFromVec(Math.cos(a), Math.sin(a), sm.dir);
          const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * dt, sm.y + Math.sin(a) * sm.spd * dt, sm.r);
          sm.x = moved.x; sm.y = moved.y;
        }
      } else {
        const empSpd = sm.empowered > 0 ? (sm.empSpd || 1.25) : 1.0;
        const empDmg = sm.empowered > 0 ? (sm.empDmg || 1.35) : 1.0;
        const frenMult = (sm.frenzy > 0 ? 1.55 : 1.0) * empSpd;
        const atkMult = (sm.frenzy > 0 ? 1.25 : 1.0) * (sm.giant > 0 ? 1.4 : 1.0) * empDmg;
        if (tgt) {
          const a = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          sm.aim = a; sm.facing = Math.cos(a) >= 0 ? 1 : -1;
          const stopR = sm.r + tgt.r + 6;
          if (sm.isArcher && bdSq < 320 * 320) {
            if (sm.atkCd <= 0) {
              sm.atkCd = 0.9 / frenMult;
              this.addProj(Pools.allocProj({ ownerId: this.getActorId(owner), ownerActor: owner, flatAtk: sm.atk, x: sm.x, y: sm.y, vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, r: 7, life: 0.65, mult: atkMult, pierce: 1, explodeR: (sm.empowered > 0 && sm.splashPoison) ? 72 : 0, color: '#84cc16', status: 'poison', vfx: 'arrow' }));
            }
          } else if (bdSq > stopR * stopR) {
            const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * Math.min(1.5, frenMult) * dt, sm.y + Math.sin(a) * sm.spd * Math.min(1.5, frenMult) * dt, sm.r);
            sm.x = moved.x; sm.y = moved.y;
          } else if (sm.atkCd <= 0) {
            sm.atkCd = 0.85 / frenMult;
            this.hitEnemy(tgt, atkMult, 'poison', sm.atk, false, 1.0, owner);
            if (sm.empowered > 0 && sm.splashPoison) {
              this.aoe(tgt.x, tgt.y, 78, atkMult * 0.52, '#bef264', 'poison', 0, true, sm.atk, owner);
            }
            this.slashArcs.push({ x: sm.x, y: sm.y, angle: a, r: 44, span: 1.1, life: 0.14, maxLife: 0.14, color: sm.empowered > 0 ? '#fde047' : sm.frenzy > 0 ? '#facc15' : '#84cc16' });
          }
        } else if (distSq(sm.x, sm.y, owner.x, owner.y) > 95 * 95) {
          const a = Math.atan2(owner.y - sm.y, owner.x - sm.x);
          sm.facing = Math.cos(a) >= 0 ? 1 : -1;
          const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * dt, sm.y + Math.sin(a) * sm.spd * dt, sm.r);
          sm.x = moved.x; sm.y = moved.y;
        }
      }
    }

    // Active Zones (including all 7 redesigned Hero Zones + Monster Ground Hazards)
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      const zOwner = z.ownerActor || p;
      const zSt = this.getActorStats(zOwner);

      if (z.type === 'meteor') {
        z.t += dt;
        if (z.t >= z.delay) {
          this.aoe(z.x, z.y, z.r, z.mult, z.color, z.status || 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
          if (!z.isHolySword && z.color !== '#fde047' && z.color !== '#bae6fd') {
            Pools.spawnHitVfx('fx_explosion_fire', z.x, z.y, Math.max(120, z.r * 1.9), 0.28, { angle: rand(0, 6.28), additive: false, scaleFrom: 0.55, scaleTo: 1.15, color: z.color || '#f97316' });
          }
          this.shake = Math.max(this.shake, 7);
          Pools.swapPop(this.zones, i);
          if (z.leaveBurn) {
            this.addZone({ ownerActor: zOwner, ownerId: z.ownerId, flatAtk: zSt.atk, type: 'dash_trail', x: z.x, y: z.y, r: z.r * 0.72, life: 2.6, maxLife: 2.6, tick: 0, mult: 0.55, color: z.color || '#fb923c', status: 'burn' });
          }
        }
        continue;
      }

      if (z.type === 'quake_wave') {
        // Ragnar R: Rung Chấn Địa Ngục — Expanding seismic rings with low DMG + massive Knockback, 1.2s Stun & 50% Slow!
        z.t += dt; z.life -= dt;
        if (!z.detonated && z.t >= (z.delay || 0)) {
          z.detonated = true;
          this.slashArcs.push({ x: z.x, y: z.y, angle: 0, r: z.r, life: 0.32, maxLife: 0.32, color: '#f97316', full: true });
          if (NetMgr.isHost()) NetMgr.emitVfxAoe(z.x, z.y, z.r, '#f97316');
          this.shake = Math.max(this.shake, 9 + (z.waveIdx || 0) * 1.5);
          for (let k2 = 0; k2 < 14; k2++) {
            const pa = (Math.PI * 2 / 14) * k2;
            Pools.spawnParticle(z.x + Math.cos(pa) * z.r * 0.6, z.y + Math.sin(pa) * z.r * 0.6, Math.cos(pa) * rand(90, 180), Math.sin(pa) * rand(90, 180), 0.38, k2 % 2 === 0 ? '#ea580c' : '#a16207', rand(4, 7));
          }
          const qCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufAoe);
          for (let ei = 0; ei < qCands.length; ei++) {
            const e = qCands[ei];
            if (!e || e.hp <= 0) continue;
            const qr = z.r + e.r;
            if (distSq(z.x, z.y, e.x, e.y) <= qr * qr) {
              this.hitEnemy(e, z.mult || 0.85, null, z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
              if (e.hp > 0) {
                this.applyEnemyCC(e, 'stun', e.isBoss ? 0.30 : 0.85);
                this.applyEnemyCC(e, 'root', 1.40);
                if (z.armorBreakWave) e.armorBreak = Math.max(e.armorBreak || 0, 5.0);
                if (z.fragileWave) e.fragileMult = Math.max(e.fragileMult || 1.0, 1.20);
                if (!e.isBoss && z.knockback) {
                  const ka = Math.atan2(e.y - z.y, e.x - z.x);
                  const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * z.knockback, e.y + Math.sin(ka) * z.knockback, e.r);
                  e.x = moved.x; e.y = moved.y;
                  this.clampMobToOwnerRoom(e);
                }
              }
            }
          }
          if (z.leaveLavaCracks && (z.waveIdx || 0) === 2) {
            for (let fi = 0; fi < 3; fi++) {
              const fa = (Math.PI * 2 / 3) * fi + 0.4;
              this.addZone({ ownerActor: zOwner, ownerId: z.ownerId, flatAtk: zSt.atk, type: 'dash_trail', x: z.x + Math.cos(fa) * 145, y: z.y + Math.sin(fa) * 145, r: 95, life: 4.0, maxLife: 4.0, tick: 0, mult: 0.45, color: '#ea580c', status: 'burn' });
            }
          }
        }
        if (z.life <= 0) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'mega_laser') {
        // Nova R: Cộng Hưởng Pháo Laser — 0.35s charge then 1.4s piercing Mega Laser from each active turret!
        if (z.turretRef && z.turretRef.hp > 0) { z.x = z.turretRef.x; z.y = z.turretRef.y; }
        z.t += dt; z.life -= dt; z.tick -= dt;
        const firing = z.t >= (z.chargeDur || 0.35);
        if (firing && z.autoTrack && this.enemies.length > 0) {
          const maxLen = z.len || 900;
          let bestE = null, bestDSq = maxLen * maxLen;
          const tCands = SpatialGrid.query(z.x, z.y, maxLen, _gridBufHom);
          for (let ei = 0; ei < tCands.length; ei++) {
            const ce = tCands[ei];
            if (!ce || ce.hp <= 0) continue;
            const d2 = distSq(z.x, z.y, ce.x, ce.y);
            if (d2 < bestDSq) { bestDSq = d2; bestE = ce; }
          }
          if (bestE) {
            const wantA = Math.atan2(bestE.y - z.y, bestE.x - z.x);
            const diff = Math.atan2(Math.sin(wantA - z.angle), Math.cos(wantA - z.angle));
            z.angle += clamp(diff, -2.2 * dt, 2.2 * dt);
            if (z.turretRef) z.turretRef.aim = z.angle;
          }
        }
        if (!firing) z.tick = 0;
        if (firing && z.tick <= 0 && (z.ticksLeft === undefined || z.ticksLeft > 0)) {
          const mIv = z.tickInterval || 0.20;
          z.tick += mIv;
          if (z.ticksLeft !== undefined) z.ticksLeft--;
          z.tickSeq = (z.tickSeq || 0) + 1;
          const x2 = z.x + Math.cos(z.angle) * (z.len || 900);
          const y2 = z.y + Math.sin(z.angle) * (z.len || 900);
          this.hitLine(z.x, z.y, x2, y2, Math.round((z.w || 42) * 0.68), z.mult || 0.36, 'burn', zOwner, {
            sharedTickHits: z.sharedTickHits, tickSeq: z.tickSeq, overlapDecay: z.overlapDecay ?? 0.45
          });
          if (zOwner === this.p) this.shake = Math.max(this.shake, 2.2);
        }
        if (z.life <= 0) {
          if (z.leaveElectricBurn) {
            for (const frac of [0.35, 0.72]) {
              this.addZone({
                ownerActor: zOwner, ownerId: z.ownerId, flatAtk: zSt.atk, type: 'dash_trail',
                x: z.x + Math.cos(z.angle) * (z.len || 900) * frac,
                y: z.y + Math.sin(z.angle) * (z.len || 900) * frac,
                r: 86, life: 3.0, maxLife: 3.0, tick: 0, mult: 0.52, color: '#22d3ee', status: 'burn'
              });
            }
          }
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'dragon_breath') {
        // Ryujin Q: Hỏa Long Tức — 0.8s flame breath cone attached to Ryujin!
        if (zOwner && !zOwner.downed) {
          z.x = zOwner.x; z.y = zOwner.y;
          const aimDiff = Math.atan2(Math.sin((zOwner.aimAngle || 0) - z.angle), Math.cos((zOwner.aimAngle || 0) - z.angle));
          z.angle += clamp(aimDiff, -4.5 * dt, 4.5 * dt);
        }
        z.life -= dt; z.tick -= dt;
        if (z.tick <= 0) {
          z.tick += 0.17;
          const cands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
          for (let ei = 0; ei < cands.length; ei++) {
            const e = cands[ei];
            if (!e || e.hp <= 0) continue;
            const dr = z.r + e.r;
            if (distSq(z.x, z.y, e.x, e.y) <= dr * dr) {
              const ea = Math.atan2(e.y - z.y, e.x - z.x);
              const da = Math.abs(Math.atan2(Math.sin(ea - z.angle), Math.cos(ea - z.angle)));
              if (da <= (z.halfAngle || 0.57) + 0.12) {
                if (z.armorBreakCone) e.armorBreak = Math.max(e.armorBreak || 0, 3.5);
                this.hitEnemy(e, z.mult || 0.72, 'burn', z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
              }
            }
          }
          this.hitDungeonTargets(z.x + Math.cos(z.angle) * z.r * 0.55, z.y + Math.sin(z.angle) * z.r * 0.55, z.r * 0.5, (z.flatAtk ?? zSt.atk) * (z.mult || 0.72), true, false);
        }
        if (z.life <= 0) {
          if (z.tipExplode) {
            const txp = z.x + Math.cos(z.angle) * z.r * 0.72, typ = z.y + Math.sin(z.angle) * z.r * 0.72;
            this.aoe(txp, typ, 128, z.tipMult || 1.25, '#fb923c', 'burn', 65, true, z.flatAtk ?? zSt.atk, zOwner);
            Pools.spawnHitVfx('fx_explosion_fire', txp, typ, 220, 0.28, { angle: rand(0, 6.28), additive: false, scaleFrom: 0.55, scaleTo: 1.15, color: '#fb923c' });
          }
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'dragon_mother_lane') {
        // Ryujin R (Smolder R): Long Mẫu Giáng Thế — 0.45s telegraph -> 0.65s sweeping 220x900px Fire Dragon lane!
        z.t += dt; z.life -= dt;
        const ch = z.chargeDur || 0.45;
        const tot = z.totalDur || 1.10;
        if (z.t >= ch) {
          const prog = clamp((z.t - ch) / Math.max(0.1, tot - ch), 0, 1);
          const cosA = Math.cos(z.angle), sinA = Math.sin(z.angle);
          const sweepDist = prog * (z.len || 900);
          const halfW = (z.w || 220) * 0.5;
          const coreW = (z.w || 220) * 0.24;

          if (zOwner === this.p) this.shake = Math.max(this.shake, 5.5);

          // Sweeping dragon hits every enemy once along the 900px lane (sweetspot center deals +40%/+65% DMG & 45% slow!)
          for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
            const e = this.enemies[ei];
            if (!e || e.hp <= 0 || z.hitIds.has(e.id)) continue;
            const rx = e.x - z.x, ry = e.y - z.y;
            const proj = rx * cosA + ry * sinA;
            const perp = -rx * sinA + ry * cosA;
            if (proj >= -30 && proj <= sweepDist + 30 && Math.abs(perp) <= halfW + e.r) {
              z.hitIds.add(e.id);
              const isCore = Math.abs(perp) <= coreW + e.r * 0.35;
              const hitMult = (z.mult || 2.70) * (isCore ? (z.sweetBonus || 1.35) : 1.0);
              this.hitEnemy(e, hitMult, 'burn', z.flatAtk ?? zSt.atk, isCore, 1.0, zOwner);
              if (e.hp > 0 && isCore) {
                e.heavySlow = Math.max(e.heavySlow || 0, 1.40);
                if (z.awakened) this.applyEnemyCC(e, 'stun', e.isBoss ? 0.30 : 0.85);
              }
            }
          }

          // When Dragon Mother sweeps over Ryujin (and Co-op allies if Br.B), heal 25% (38% Br.B) Max HP!
          const healCandidates = z.healAllies ? activeActors : [zOwner];
          for (const ha of healCandidates) {
            if (!ha || ha.downed) continue;
            const hid = this.getActorId(ha);
            if (z.healedActorIds.has(hid)) continue;
            const rx = ha.x - z.x, ry = ha.y - z.y;
            const proj = rx * cosA + ry * sinA;
            const perp = -rx * sinA + ry * cosA;
            if (proj >= -24 && proj <= sweepDist + 24 && Math.abs(perp) <= halfW + 20) {
              z.healedActorIds.add(hid);
              const hSt = this.getActorStats(ha);
              const pct = ha === zOwner ? (z.healPct || 0.14) : 0.20;
              const amt = Math.round((hSt.maxHp || ha.maxHp || 200) * pct);
              this.healActor(ha, amt, { isDirectSkillHeal: true });
              Pools.spawnFloat(ha.x, ha.y - 44, `🐉 +${fmt(amt)} HP!`, '#4ade80', 18, 1.0, true);
            }
          }
        }
        if (z.life <= 0) {
          if (z.leaveFireSea) {
            for (const frac of [0.25, 0.55, 0.82]) {
              this.addZone({
                ownerActor: zOwner, ownerId: z.ownerId, flatAtk: zSt.atk, type: 'dash_trail',
                x: z.x + Math.cos(z.angle) * (z.len || 900) * frac,
                y: z.y + Math.sin(z.angle) * (z.len || 900) * frac,
                r: 115, life: 3.5, maxLife: 3.5, tick: 0, mult: 0.65, color: '#f97316', status: 'burn'
              });
            }
          }
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'flower_bind') {
        // Sylvan E: Hoa Cỏ Trói Buộc — Roots mobs entering meadow (2.2s, Boss 55% slow), Br.A poison DoT, Br.B Sylvan speed aura!
        z.life -= dt; z.tick -= dt;
        const fCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
        for (let ei = 0; ei < fCands.length; ei++) {
          const e = fCands[ei];
          if (!e || e.hp <= 0) continue;
          const fr = z.r + e.r;
          if (distSq(e.x, e.y, z.x, z.y) <= fr * fr) {
            if (z.rootedIds && !z.rootedIds.has(e.id)) {
              z.rootedIds.add(e.id);
              this.applyEnemyCC(e, 'root', z.rootDur || 1.40);
            }
          }
        }
        const spAuraR = z.r + 80;
        if (z.speedAura && zOwner && distSq(zOwner.x, zOwner.y, z.x, z.y) <= spAuraR * spAuraR) {
          zOwner.buffs = zOwner.buffs || {};
          zOwner.buffs.sylvanFieldSpd = 0.4;
        }
        if (z.tick <= 0) {
          z.tick = 0.5;
          if (z.poisonDot) {
            for (let ei = 0; ei < fCands.length; ei++) {
              const e = fCands[ei];
              if (!e || e.hp <= 0) continue;
              const fr = z.r + e.r;
              if (distSq(e.x, e.y, z.x, z.y) <= fr * fr) {
                this.hitEnemy(e, z.mult || 0.6, 'poison', z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
              }
            }
          }
        }
        if (z.life <= 0) {
          if (z.awakened) {
            for (let ei = 0; ei < fCands.length; ei++) {
              const e = fCands[ei];
              if (!e || e.hp <= 0) continue;
              const fr = z.r + e.r;
              if (distSq(e.x, e.y, z.x, z.y) <= fr * fr) {
                this.applyEnemyCC(e, 'root', 1.0);
              }
            }
            this.aoe(z.x, z.y, z.r, 1.6, '#4ade80', z.poisonDot ? 'poison' : null, 0, true, z.flatAtk ?? zSt.atk, zOwner);
          }
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'blood_bats_domain') {
        // Vlad R: Huyết Vực Triệu Dơi (player) OR Ch.IV Vampire Lord P3 bat storm (isHazard)!
        z.life -= dt; z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = z.tickInterval || 0.38;
          if (z.isHazard) {
            const zrSq = z.r * z.r;
            for (let ai = 0; ai < activeActors.length; ai++) {
              const ta = activeActors[ai];
              if (ta && !ta.downed && distSq(ta.x, ta.y, z.x, z.y) <= zrSq) {
                this.damageActor(ta, (ta.maxHp || 200) * 0.085);
                if (this.state !== 'PLAYING') return;
              }
            }
          } else {
            let totalDmg = 0;
            const bCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
            for (let ei = 0; ei < bCands.length; ei++) {
              const e = bCands[ei];
              if (!e || e.hp <= 0) continue;
              const br = z.r + e.r;
              if (distSq(e.x, e.y, z.x, z.y) <= br * br) {
                if (z.armorBreakDomain) e.armorBreak = Math.max(e.armorBreak || 0, 4.0);
                if (z.slowDomain) e.slow = Math.max(e.slow || 0, 2.0);
                const dealt = this.hitEnemy(e, z.mult || 0.85, 'bleed', z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
                if (dealt > 0) totalDmg += dealt;
              }
            }
            // Heal Vlad for exact 0.8% of total damage dealt (capped strictly at maxHp, ZERO Blood Shield!)
            if (totalDmg > 0) this.healActor(zOwner, totalDmg * (z.healDmgPct || 0.008));
            this.hitDungeonTargets(z.x, z.y, z.r, (z.flatAtk ?? zSt.atk) * (z.mult || 0.46), true, false);
          }
        }
        if (z.life <= 0) {
          if (!z.isHazard && z.awakened) {
            for (let bi = 0; bi < 6; bi++) {
              const ba = (Math.PI * 2 / 6) * bi;
              this.addProj(Pools.allocProj({
                ownerId: z.ownerId, ownerActor: zOwner, flatAtk: z.flatAtk ?? zSt.atk,
                x: z.x, y: z.y, vx: Math.cos(ba) * 560, vy: Math.sin(ba) * 560,
                r: 10, life: 1.3, mult: 0.85, pierce: 2, homing: true,
                color: '#fb7185', status: 'bleed', drainHealPct: 0.008, vfx: 'bat'
              }));
            }
          }
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'quicksand_zone') {
        z.life -= dt;
        const pullR = z.r || 135;
        for (let ai = 0; ai < activeActors.length; ai++) {
          const ta = activeActors[ai];
          if (!ta || ta.downed) continue;
          const hr = pullR + (ta.r || 18);
          const pdx = z.x - ta.x, pdy = z.y - ta.y;
          const d2 = pdx * pdx + pdy * pdy;
          if (d2 <= hr * hr) {
            ta.quicksandSlow = Math.max(ta.quicksandSlow || 0, 0.25);
            if (d2 > 24 * 24) {
              const inv = (95 * dt) / Math.sqrt(d2);
              this.moveActorClamped(ta, ta.x + pdx * inv, ta.y + pdy * inv);
            }
            ta.quicksandAccum = (ta.quicksandAccum || 0) + dt;
            if (ta.quicksandAccum > 0.55) {
              ta.quicksandAccum = 0;
              ta.rooted = Math.max(ta.rooted || 0, 1.6);
              if (ta === p || NetMgr.isHost()) {
                Pools.spawnFloat(ta.x, ta.y - 44, '🏜️ LÚN CÁT! TRÓI CHÂN 1.6s!', '#f59e0b', 16, 1.0, true);
              }
              SFX.play('skill');
            }
          }
        }
        if (Math.random() < dt * 16) {
          const qa = rand(0, Math.PI * 2), qr = rand(24, pullR * 0.88);
          Pools.spawnParticle(z.x + Math.cos(qa) * qr, z.y + Math.sin(qa) * qr * 0.72, -Math.cos(qa) * 65, -Math.sin(qa) * 45, 0.35, '#d97706', 3.4);
        }
        if (z.life <= 0) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'sand_cyclone') {
        z.life -= dt; z.tick = (z.tick || 0) - dt;
        let bestT = null, bestD2 = 900 * 900;
        for (let ai = 0; ai < activeActors.length; ai++) {
          const ta = activeActors[ai];
          if (!ta || ta.downed) continue;
          const cd2 = distSq(z.x, z.y, ta.x, ta.y);
          if (cd2 < bestD2) { bestD2 = cd2; bestT = ta; }
        }
        if (bestT && bestD2 > 18 * 18) {
          const cInv = ((z.chaseSpd || 125) * dt) / Math.sqrt(bestD2);
          z.x += (bestT.x - z.x) * cInv;
          z.y += (bestT.y - z.y) * cInv;
          if (z.roomClamp || (this.dungeon && this.dungeon.bossRoom)) {
            const br = z.roomClamp || this.dungeon.bossRoom;
            z.x = clamp(z.x, br.x + 70, br.x + br.w - 70);
            z.y = clamp(z.y, br.y + 70, br.y + br.h - 70);
          }
        }
        const cycR = z.r || 78;
        for (let ai = 0; ai < activeActors.length; ai++) {
          const ta = activeActors[ai];
          if (!ta || ta.downed) continue;
          const pdx = z.x - ta.x, pdy = z.y - ta.y;
          const d2 = pdx * pdx + pdy * pdy;
          const pullMax = cycR + 36;
          if (d2 < pullMax * pullMax && d2 > 22 * 22) {
            const inv = (72 * dt) / Math.sqrt(d2);
            this.moveActorClamped(ta, ta.x + pdx * inv, ta.y + pdy * inv);
          }
        }
        if (z.tick <= 0) {
          z.tick = 0.42;
          for (let ai = 0; ai < activeActors.length; ai++) {
            const ta = activeActors[ai];
            if (!ta || ta.downed) continue;
            const hr = cycR + (ta.r || 18);
            if (distSq(ta.x, ta.y, z.x, z.y) <= hr * hr) {
              ta.slowed = Math.max(ta.slowed || 0, 0.75);
              this.damageActor(ta, z.dmg || 26);
              if (this.state !== 'PLAYING') return;
            }
          }
        }
        if (Math.random() < dt * 20) {
          const sa = rand(0, Math.PI * 2), sr = rand(18, cycR * 0.9);
          Pools.spawnParticle(z.x + Math.cos(sa) * sr, z.y + Math.sin(sa) * sr * 0.75, -Math.sin(sa) * 140, Math.cos(sa) * 105 - 35, 0.30, '#fbbf24', 3.6);
        }
        if (z.life <= 0) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'toxic_puddle' || z.type === 'acid_puddle' || z.type === 'corrosive_puddle' || z.type === 'frost_field' || z.type === 'goblin_fire_patch' || z.type === 'slime_puddle' || z.type === 'bone_fire_trail') {
        z.life -= dt; z.tick -= dt;
        // Continuous slow while standing inside puddles (Corrosive Slime Puddle: exact -25%!)
        if (z.type === 'goblin_fire_patch' || z.type === 'slime_puddle' || z.type === 'acid_puddle' || z.type === 'corrosive_puddle' || z.type === 'bone_fire_trail') {
          for (let ai = 0; ai < activeActors.length; ai++) {
            const ta = activeActors[ai];
            if (!ta || ta.downed) continue;
            const hr = z.r + (ta.r || 18);
            if (distSq(ta.x, ta.y, z.x, z.y) <= hr * hr) {
              if (z.type === 'goblin_fire_patch') ta.fireSlow = Math.max(ta.fireSlow || 0, 0.35);
              else if (z.type === 'bone_fire_trail') ta.boneFireSlow = Math.max(ta.boneFireSlow || 0, 0.35);
              else if (z.type === 'slime_puddle') ta.slimeSlow = Math.max(ta.slimeSlow || 0, 0.45);
              else if (z.type === 'corrosive_puddle') ta.corrosiveSlowZoneT = Math.max(ta.corrosiveSlowZoneT || 0, 0.30);
              else {
                ta.acidSlow = Math.max(ta.acidSlow || 0, 0.35);
                ta.acidSlowAmt = Math.max(ta.acidSlowAmt || 0, z.slowPct || 0.30);
              }
            }
          }
        }
        if (z.tick <= 0) {
          z.tick = z.type === 'slime_puddle' ? 0.50 : 0.45;
          for (let ai = 0; ai < activeActors.length; ai++) {
            const ta = activeActors[ai];
            if (!ta || ta.downed) continue;
            const hr = z.r + (ta.r || 18);
            if (distSq(ta.x, ta.y, z.x, z.y) <= hr * hr) {
              if (z.type === 'frost_field') {
                ta.slowed = Math.max(ta.slowed || 0, 1.0);
                this.damageActor(ta, z.dmg || Math.round((ta.maxHp || 200) * 0.05));
              } else if (z.type === 'toxic_puddle' || z.type === 'acid_puddle') {
                const stT = this.getActorStats(ta);
                const envMult = (stT && stT.hasHydraVenom) ? 0.50 : 1.0;
                this.applyPlayerPoison(ta, 1, 2.5, 0.018);
                this.damageActor(ta, Math.max(2, Math.round((z.dmg || Math.round((ta.maxHp || 200) * 0.045)) * envMult)));
              } else {
                this.damageActor(ta, z.dmg || Math.round((ta.maxHp || 200) * 0.05));
              }
              if (this.state !== 'PLAYING') return;
            }
          }
        }
        if (z.life <= 0) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'hydra_beam' || z.type === 'bone_breath_beam') {
        z.t = (z.t || 0) + dt; z.life -= dt; z.tick = (z.tick || 0) - dt;
        if (z.anchorBoss && z.anchorBoss.hp > 0) { z.x = z.anchorBoss.x; z.y = z.anchorBoss.y; }
        const ch = z.chargeDur || 0.55;
        const tot = z.totalDur || 1.65;
        const isBoneBreath = z.type === 'bone_breath_beam';
        if (z.t >= ch) {
          const spProg = clamp((z.t - ch) / Math.max(0.1, tot - ch), 0, 1);
          z.angle = (z.sweepStart ?? z.angle) + ((z.sweepEnd ?? z.angle) - (z.sweepStart ?? z.angle)) * spProg;
          const cosA = Math.cos(z.angle), sinA = Math.sin(z.angle);
          const len = z.len || 420, halfW = (z.w || 38) * 0.58;
          // Drop 3 trail pools evenly along the sweeping breath arc!
          z.puddlesDropped = z.puddlesDropped || 0;
          const pThresh = [0.28, 0.62, 0.92];
          while (z.puddlesDropped < 3 && spProg >= pThresh[z.puddlesDropped]) {
            z.puddlesDropped++;
            const pdDist = isBoneBreath ? (150 + z.puddlesDropped * 55) : (175 + z.puddlesDropped * 52);
            this.addZone(isBoneBreath ? {
              type: 'bone_fire_trail', isHazard: true,
              x: z.x + cosA * pdDist, y: z.y + sinA * pdDist,
              r: 72, life: 4.8, maxLife: 4.8, tick: 0.25, slowPct: 0.30,
              dmg: Math.max(7, Math.round((z.dmg || 28) * 0.42)), color: '#2dd4bf'
            } : {
              type: 'acid_puddle', isHazard: true,
              x: z.x + cosA * pdDist, y: z.y + sinA * pdDist,
              r: 75, life: 4.5, maxLife: 4.5, tick: 0.25, slowPct: 0.30,
              dmg: Math.max(6, Math.round((z.dmg || 26) * 0.55)), color: '#22c55e'
            });
          }
          if (z.tick <= 0) {
            z.tick = 0.22;
            for (const ta of activeActors) {
              if (!ta || ta.downed) continue;
              const rx = ta.x - z.x, ry = ta.y - z.y;
              const proj = rx * cosA + ry * sinA;
              const perp = -rx * sinA + ry * cosA;
              if (proj >= -10 && proj <= len + 18 && Math.abs(perp) <= halfW + (ta.r || 18) * 0.6) {
                this.damageActor(ta, z.dmg || 26);
                if (this.state !== 'PLAYING') return;
                if (isBoneBreath) ta.boneFireSlow = Math.max(ta.boneFireSlow || 0, 0.65);
                else this.applyPlayerPoison(ta, 1, 3.6, 0.020);
              }
            }
          }
          if (Math.random() < dt * 20) {
            const pd = rand(60, len);
            Pools.spawnParticle(z.x + cosA * pd, z.y + sinA * pd, rand(-50, 50), rand(-50, 50), 0.24, isBoneBreath ? (Math.random() < 0.5 ? '#2dd4bf' : '#67e8f9') : (Math.random() < 0.5 ? '#a3e635' : '#a855f7'), 3.6);
          }
        }
        if (z.life <= 0 || (z.anchorBoss && z.anchorBoss.hp <= 0)) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'treant_spore_mine') {
        z.t = (z.t || 0) + dt; z.life -= dt;
        const armed = z.t >= 0.25;
        let triggered = false;
        if (armed) {
          for (let ai = 0; ai < activeActors.length; ai++) {
            const ta = activeActors[ai];
            if (ta && !ta.downed && distSq(ta.x, ta.y, z.x, z.y) <= 75 * 75) { triggered = true; break; }
          }
        }
        if (triggered || z.life <= 0) {
          const expR = z.expR || 105;
          this.slashArcs.push({ x: z.x, y: z.y, angle: 0, r: expR, life: 0.30, maxLife: 0.30, color: '#a3e635', full: true });
          Pools.spawnHitVfx('fx_hit_crit', z.x, z.y, expR * 1.9, 0.28, { additive: true, scaleFrom: 0.45, scaleTo: 1.2, color: '#4ade80' });
          for (let pk = 0; pk < 10; pk++) {
            const pa = (Math.PI * 2 / 10) * pk, ps = rand(70, 175);
            Pools.spawnParticle(z.x, z.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.36, pk % 2 === 0 ? '#a3e635' : '#a855f7', 4.2);
          }
          SFX.play('skill');
          for (let ai = 0; ai < activeActors.length; ai++) {
            const ta = activeActors[ai];
            if (!ta || ta.downed) continue;
            const hr = expR + (ta.r || 18);
            if (distSq(ta.x, ta.y, z.x, z.y) <= hr * hr) {
              this.damageActor(ta, z.dmg || 32);
              if (this.state !== 'PLAYING') return;
              this.applyPlayerPoison(ta, 1, 3.8, 0.022);
            }
          }
          this.addZone({
            type: 'acid_puddle', isHazard: true,
            x: z.x, y: z.y, r: expR, life: 5.0, maxLife: 5.0, tick: 0.25, slowPct: 0.35,
            dmg: Math.max(6, Math.round((z.dmg || 32) * 0.28)), color: '#4ade80'
          });
          Pools.swapPop(this.zones, i);
        }
        continue;
      }

      if (z.type === 'slime_shockwave' || z.type === 'seismic_ring') {
        // Slime King expanding golden shockwave ring (40 -> 280px at 460px/s, pure squared ring band!)
        z.r = (z.r || 40) + (z.expandSpd || 460) * dt;
        z.life -= dt;
        if (!z.hitIds) z.hitIds = new Set();
        const bandW = 24;
        for (let ai = 0; ai < activeActors.length; ai++) {
          const ta = activeActors[ai];
          if (!ta || ta.downed) continue;
          const aid = this.getActorId(ta);
          if (z.hitIds.has(aid)) continue;
          const bw = bandW + (ta.r || 18) * 0.55;
          const minR = Math.max(0, z.r - bw), maxR = z.r + bw;
          const d2 = distSq(ta.x, ta.y, z.x, z.y);
          if (d2 >= minR * minR && d2 <= maxR * maxR) {
            if ((ta.iFrame || 0) <= 0 && (ta.dashT || 0) <= 0) {
              z.hitIds.add(aid);
              this.damageActor(ta, z.dmg || 45);
              if (this.state !== 'PLAYING') return;
            }
          }
        }
        if (z.r >= (z.maxR || 280) || z.life <= 0) Pools.swapPop(this.zones, i);
        continue;
      }

      if (z.type === 'slime_vortex') {
        // Slime King Golden Vortex: gently pulls players within R=380px toward Boss for 1.6s!
        z.life -= dt;
        if (z.anchorBoss && z.anchorBoss.hp > 0) { z.x = z.anchorBoss.x; z.y = z.anchorBoss.y; }
        const zrSq = z.r * z.r, MIN_PULL_SQ = 38 * 38;
        for (let ai = 0; ai < activeActors.length; ai++) {
          const ta = activeActors[ai];
          if (!ta || ta.downed) continue;
          const pdx = z.x - ta.x, pdy = z.y - ta.y;
          const d2 = pdx * pdx + pdy * pdy;
          if (d2 < zrSq && d2 > MIN_PULL_SQ) {
            const pullSpd = (ta.slimeSlow > 0 ? 158 : 130);
            const inv = (pullSpd * dt) / Math.sqrt(d2);
            this.moveActorClamped(ta, ta.x + pdx * inv, ta.y + pdy * inv);
          }
        }
        if (Math.random() < dt * 26) {
          const sa = rand(0, Math.PI * 2), sr = rand(65, z.r * 0.92);
          Pools.spawnParticle(z.x + Math.cos(sa) * sr, z.y + Math.sin(sa) * sr * 0.72, -Math.cos(sa) * 140, -Math.sin(sa) * 105, 0.34, '#fde047', 3.6);
        }
        if (z.life <= 0 || (z.anchorBoss && z.anchorBoss.hp <= 0)) Pools.swapPop(this.zones, i);
        continue;
      }

      {
        z.life -= dt; z.tick -= dt;
        if (z.chase && this.enemies.length > 0) {
          const ct = this.enemies[0];
          const ca = Math.atan2(ct.y - z.y, ct.x - z.x);
          z.x += Math.cos(ca) * 145 * dt; z.y += Math.sin(ca) * 145 * dt;
        }
        if (z.type === 'vortex' || z.type === 'blackhole') {
          const zrSq = z.r * z.r;
          if (z.isHazard) {
            for (let ai = 0; ai < activeActors.length; ai++) {
              const ta = activeActors[ai];
              if (!ta || ta.downed) continue;
              const pdx = z.x - ta.x, pdy = z.y - ta.y;
              const d2 = pdx * pdx + pdy * pdy;
              if (d2 < zrSq && d2 > 256) {
                const inv = (115 * dt) / Math.sqrt(d2);
                this.moveActorClamped(ta, ta.x + pdx * inv, ta.y + pdy * inv);
              }
            }
          } else {
            const pull = (z.type === 'blackhole' ? 220 : 175) * (z.pullPower || 1);
            const zPullCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
            for (let ei = 0; ei < zPullCands.length; ei++) {
              const e = zPullCands[ei];
              if (!e || e.hp <= 0 || e.isBoss) continue;
              const pdx = z.x - e.x, pdy = z.y - e.y;
              const d2 = pdx * pdx + pdy * pdy;
              if (d2 < zrSq && d2 > 144) {
                const inv = (pull * dt) / Math.sqrt(d2);
                const moved = this.moveEntityInWorld(e.x, e.y, e.x + pdx * inv, e.y + pdy * inv, e.r);
                e.x = moved.x; e.y = moved.y;
                this.clampMobToOwnerRoom(e);
              }
            }
          }
          const resR = z.r + 45;
          if (z.resonance && zOwner && distSq(zOwner.x, zOwner.y, z.x, z.y) <= resR * resR) {
            zOwner.buffs = zOwner.buffs || {};
            zOwner.buffs.resonance = 0.25;
            zOwner.cd.Q = Math.max(0, (zOwner.cd.Q || 0) - dt * 0.4);
          }
        }
        if (z.slowProjs) {
          const zrSq = z.r * z.r;
          for (let epi = this.eProjs.length - 1; epi >= 0; epi--) {
            const ep = this.eProjs[epi];
            if (!ep._slowed && distSq(ep.x, ep.y, z.x, z.y) <= zrSq) { ep.vx *= 0.6; ep.vy *= 0.6; ep._slowed = true; }
          }
        }
        if (z.type === 'void_slow' && !z.isHazard) {
          const vsCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
          for (let ei = 0; ei < vsCands.length; ei++) {
            const ve = vsCands[ei];
            if (!ve || ve.hp <= 0) continue;
            const vhr = z.r + ve.r;
            if (distSq(ve.x, ve.y, z.x, z.y) <= vhr * vhr) {
              ve.voidWeak = Math.max(ve.voidWeak || 0, 1.5);
              ve.slow = Math.max(ve.slow || 0, 0.8);
            }
          }
        }
        if (z.tick <= 0) {
          const zIv = z.tickInterval || (z.type === 'orbital' ? 0.34 : 0.42);
          z.tick = z.tickInterval ? (z.tick + zIv) : zIv;
          const zrSq = z.r * z.r;
          if (z.isHazard) {
            for (let ai = 0; ai < activeActors.length; ai++) {
              const ta = activeActors[ai];
              if (ta && !ta.downed && distSq(ta.x, ta.y, z.x, z.y) <= zrSq) {
                this.damageActor(ta, (ta.maxHp || 200) * 0.09);
                if (this.state !== 'PLAYING') return;
              }
            }
          } else {
            const stType = z.status || (z.type === 'deathfield' ? 'poison' : z.type === 'blizzard' ? 'freeze' : z.type === 'orbital' ? 'burn' : null);
            const zHitCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
            for (let ei = 0; ei < zHitCands.length; ei++) {
              const e = zHitCands[ei];
              if (!e || e.hp <= 0) continue;
              const hr = z.r + e.r;
              if (distSq(e.x, e.y, z.x, z.y) <= hr * hr) {
                if (z.armorBreakZone) e.armorBreak = 3.5;
                if (z.type === 'void_slow') e.voidWeak = Math.max(e.voidWeak || 0, 1.5);
                if (z.fragile) { e.fragileMult = 1.25; e.slow = Math.max(e.slow || 0, 2.0); }
                const prevZKind = zOwner._activeHitKind;
                if (z.hitKind) zOwner._activeHitKind = z.hitKind;
                this.hitEnemy(e, z.mult, stType, z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
                zOwner._activeHitKind = prevZKind;
                if (z.type === 'deathfield' || z.drainHeal) this.healActor(zOwner, (zSt.maxHp || 200) * 0.015);
              }
            }
            if (z.healTeam) {
              for (let ai = 0; ai < activeActors.length; ai++) {
                const ally = activeActors[ai];
                if (ally && !ally.downed && distSq(ally.x, ally.y, z.x, z.y) <= zrSq) {
                  this.healActor(ally, (ally.maxHp || 200) * (z.healPct || 0.02), { isDirectSkillHeal: true });
                  ally.buffs = ally.buffs || {}; ally.buffs.resonance = 0.5;
                }
              }
            }
            this.hitDungeonTargets(z.x, z.y, z.r, (z.flatAtk ?? zSt.atk) * z.mult, true, false);
          }
        }
        if (z.life <= 0) {
          if (!z.isHazard && (z.type === 'blackhole' || z.explodeOnEnd)) {
            const endMult = z.endMult !== undefined ? z.endMult : (z.novaEnd ? 3.4 : 2.2);
            this.aoe(z.x, z.y, z.r * 1.15, endMult, z.color || '#e879f9', 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
            Pools.spawnHitVfx('fx_explosion_void', z.x, z.y, Math.max(150, z.r * 2.1), 0.30, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.25, color: z.color || '#e879f9' });
            if (z.smite) {
              // Nyx R Lv.20: collapse releases extra 110% ATK void smite lightning!
              this.beams.push({ x1: z.x, y1: z.y - 220, x2: z.x, y2: z.y, life: 0.28, maxLife: 0.28, color: '#f0abfc', jagged: true });
              const smCands = SpatialGrid.query(z.x, z.y, z.r * 1.15, _gridBufAoe);
              let smHits = 0;
              for (let si = 0; si < smCands.length; si++) {
                const se = smCands[si];
                if (!se || se.hp <= 0) continue;
                const sr = z.r * 1.15 + se.r;
                if (distSq(se.x, se.y, z.x, z.y) <= sr * sr) {
                  smHits++;
                  this.beams.push({ x1: z.x, y1: z.y - 120, x2: se.x, y2: se.y, life: 0.24, maxLife: 0.24, color: '#e879f9', jagged: true });
                  this.hitEnemy(se, 1.10, null, z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
                }
              }
              if (smHits === 0) {
                this.slashArcs.push({ x: z.x, y: z.y, angle: 0, r: z.r * 0.75, life: 0.22, maxLife: 0.22, color: '#f0abfc', full: true });
              }
            }
            this.shake = Math.max(this.shake, 11);
          } else if (z.awakened && z.type === 'rain') {
            this.aoe(z.x, z.y, z.r, 1.5, '#4ade80', 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
          }
          Pools.swapPop(this.zones, i);
        }
      }
    }

    // Player & Remote Ally Projectiles (SpatialHashGrid O(1) collision + Pooled bullets!)
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      const prOwner = pr.ownerActor || p;
      const prSt = this.getActorStats(prOwner);
      if (pr.orbitTime > 0) {
        pr.orbitTime -= dt;
        const oa = (this.time * 7 + i);
        pr.x = prOwner.x + Math.cos(oa) * 64; pr.y = prOwner.y + Math.sin(oa) * 64;
      } else {
        if (pr.boomerang) {
          pr.boomerangT -= dt;
          if (pr.boomerangT <= 0 && !pr._reversed) {
            pr._reversed = true; pr.vx = -pr.vx; pr.vy = -pr.vy; pr.hits.clear();
          }
        }
        if (pr.homing && this.enemies.length > 0) {
          let best = (pr.homingTarget && pr.homingTarget.hp > 0 && !pr.hits.has(pr.homingTarget.id)) ? pr.homingTarget : null;
          if (!best) {
            let bdSq = 460 * 460;
            const hCands = SpatialGrid.query(pr.x, pr.y, 460, _gridBufHom);
            for (let ei = 0; ei < hCands.length; ei++) {
              const e = hCands[ei];
              if (!e || e.hp <= 0 || pr.hits.has(e.id)) continue;
              const d2 = distSq(pr.x, pr.y, e.x, e.y);
              if (d2 < bdSq) { bdSq = d2; best = e; }
            }
          }
          if (best) {
            const sp = Math.sqrt(pr.vx * pr.vx + pr.vy * pr.vy) || 520, a = Math.atan2(best.y - pr.y, best.x - pr.x);
            const hAlpha = 1 - Math.exp(-6.5 * dt);
            pr.vx += (Math.cos(a) * sp - pr.vx) * hAlpha; pr.vy += (Math.sin(a) * sp - pr.vy) * hAlpha;
          }
        }
        pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      }
      pr.life -= dt;
      if (pr.life <= 0) { Pools.freeProj(pr); Pools.swapPop(this.projs, i); continue; }

      if (this.dungeon && typeof DungeonGen !== 'undefined') {
        const hitWall = DungeonGen.checkProjectileCollision(this.dungeon, this.dungeonState, pr.x, pr.y, pr.r * 0.65);
        if (hitWall) {
          if (hitWall.kind === 'secret_wall') this.hitDungeonTargets(pr.x, pr.y, pr.r + 18, pr.flatAtk ?? prSt.atk, false, !!pr.forceCrit);
          for (let k = 0; k < 4; k++) Pools.spawnParticle(pr.x, pr.y, rand(-90, 90), rand(-90, 90), 0.2, pr.color || '#fff', 3);
          Pools.freeProj(pr); Pools.swapPop(this.projs, i); continue;
        }
      }

      const pCands = SpatialGrid.query(pr.x, pr.y, pr.r + 28, _gridBufProj);
      for (let ei = 0; ei < pCands.length; ei++) {
        const e = pCands[ei];
        if (!e || e.hp <= 0 || pr.hits.has(e.id)) continue;
        const hr = pr.r + e.r;
        if (distSq(pr.x, pr.y, e.x, e.y) < hr * hr) {
          pr.hits.add(e.id);
          if (pr.armorBreak) e.armorBreak = 4.0;
          if (pr.markFragile) e.fragileMult = Math.max(e.fragileMult || 1.0, 1.20);
          if (pr.doubleChill) this.applyEnemyCC(e, 'freeze', e.isBoss ? 0.40 : 1.10);
          if (pr.explodeR) {
            const prevPKind = prOwner._activeHitKind;
            if (pr.hitKind) prOwner._activeHitKind = pr.hitKind;
            this.aoe(pr.x, pr.y, pr.explodeR, pr.mult, pr.color, pr.status || null, pr.knockback || 0, pr.hitKind !== 'basic', pr.flatAtk ?? prSt.atk, prOwner);
            if (pr.vfx === 'star_orb' || pr.vfx === 'galaxy_orb' || pr.vfx === 'void_crystal') {
              Pools.spawnHitVfx('fx_explosion_void', pr.x, pr.y, Math.max(100, pr.explodeR * 1.75), 0.28, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: pr.color || '#c084fc' });
            } else if (pr.vfx === 'skull') {
              this.slashArcs.push({ x: pr.x, y: pr.y, angle: 0, r: pr.explodeR, life: 0.22, maxLife: 0.22, color: '#84cc16', full: true });
              for (let pk2 = 0; pk2 < 8; pk2++) {
                const pa = (Math.PI * 2 / 8) * pk2;
                Pools.spawnParticle(pr.x, pr.y, Math.cos(pa) * rand(55, 130), Math.sin(pa) * rand(55, 130), 0.30, '#84cc16', 4);
              }
            } else if (pr.vfx === 'rocket' || pr.vfx === 'bullet' || pr.vfx === 'vance4th' || pr.vfx === 'inferno_wave' || pr.vfx === 'dragon_wave' || pr.status === 'burn') {
              Pools.spawnHitVfx('fx_explosion_fire', pr.x, pr.y, Math.max(96, pr.explodeR * 1.65), 0.28, { angle: rand(0, 6.28), additive: false, scaleFrom: 0.55, scaleTo: 1.15, color: pr.color || '#f97316' });
            }
            prOwner._activeHitKind = prevPKind;
          } else {
            let extraMult = 1.0;
            if (pr.originX !== undefined) {
              const dSqOrigin = distSq(pr.originX, pr.originY, e.x, e.y);
              if (pr.snipeRangeBonus) {
                if (dSqOrigin > 220 * 220) {
                  extraMult = 1.25 + clamp((Math.sqrt(dSqOrigin) - 220) / 330, 0, 1) * 0.30;
                }
              } else if (pr.longRangeBonus && dSqOrigin > 220 * 220) {
                extraMult = 1.25;
              }
            }
            if (pr.chilledBonusPct > 0 && (e.slow > 0 || e.freeze > 0 || e.heavySlow > 0 || e.frostRedSlow > 0)) {
              extraMult *= (1 + pr.chilledBonusPct);
            }
            if (pr.streakHitMap) {
              const prevStk = pr.streakHitMap.get(e.id) || 0;
              extraMult *= (1 + Math.min(pr.streakCap || 0.48, prevStk * (pr.streakStep || 0.06)));
              pr.streakHitMap.set(e.id, prevStk + 1);
            }
            const mhMap = pr._reversed ? pr.sharedRetHits : pr.sharedOutHits;
            let multiHitScale = 1.0;
            if (mhMap) {
              const prevCnt = mhMap.get(e.id) || 0;
              if (prevCnt >= 1) multiHitScale = pr.multiHitDecay || 0.55;
              mhMap.set(e.id, prevCnt + 1);
            }
            const retScale = (pr._reversed && pr.returnMult) ? pr.returnMult : 1.0;
            const prevPKind = prOwner._activeHitKind;
            if (pr.hitKind) prOwner._activeHitKind = pr.hitKind;
            const dealt = this.hitEnemy(e, pr.mult * multiHitScale * retScale, pr.status || null, pr.flatAtk ?? prSt.atk, !!pr.forceCrit, (pr.extraMult || 1) * extraMult, prOwner, pr.extraPen || 0, !!pr.fromRedPassive);
            prOwner._activeHitKind = prevPKind;
            if (pr.drainHealPct && dealt > 0) this.healActor(prOwner, dealt * pr.drainHealPct);
            else if (pr.drainHeal) this.healActor(prOwner, (prSt.maxHp || 200) * 0.02);
            if (pr.mpOnHit && prOwner) prOwner.mp = Math.min(prSt.maxMp || 120, (prOwner.mp || 0) + pr.mpOnHit);
          }
          if (pr.voidRift) {
            const ra = Math.atan2(pr.vy, pr.vx) + Math.PI * 0.5;
            const rx1 = e.x - Math.cos(ra) * 62, ry1 = e.y - Math.sin(ra) * 62;
            const rx2 = e.x + Math.cos(ra) * 62, ry2 = e.y + Math.sin(ra) * 62;
            this.beams.push({ x1: rx1, y1: ry1, x2: rx2, y2: ry2, life: 0.24, maxLife: 0.24, color: '#e879f9', jagged: true });
            this.slashArcs.push({ x: e.x, y: e.y, angle: ra, r: 64, span: 1.15, life: 0.20, maxLife: 0.20, color: '#e879f9', xSlash: true });
            this.hitLine(rx1, ry1, rx2, ry2, 26, pr.voidRiftMult || 0.75, null, prOwner);
          }
          if (pr.shatterOnFreeze && e.freeze > 0) this.aoe(e.x, e.y, 125, pr.mult * 0.85, '#7dd3fc', 'slow', 0, true, pr.flatAtk ?? prSt.atk, prOwner);
          if (pr.splitOnHit) {
            for (let s = 0; s < pr.splitOnHit; s++) {
              const sa = (Math.PI * 2 / pr.splitOnHit) * s;
              const spPr = Pools.allocProj({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: pr.flatAtk, hitKind: pr.hitKind, x: e.x, y: e.y, vx: Math.cos(sa) * 520, vy: Math.sin(sa) * 520, r: 8, life: 0.75, mult: pr.splitMult || 0.65, pierce: 1, homing: true, explodeR: 65, color: '#e879f9', vfx: 'star_orb' });
              spPr.hits.add(e.id);
              this.addProj(spPr);
            }
          }
          if (pr.chainWind) {
            let chained = 0;
            const chCands = SpatialGrid.query(e.x, e.y, 260, _gridBufAoe);
            const CHAIN_SQ = 260 * 260;
            for (let ci = 0; ci < chCands.length && chained < pr.chainWind; ci++) {
              const ne = chCands[ci];
              if (ne && ne !== e && ne.hp > 0 && distSq(e.x, e.y, ne.x, ne.y) < CHAIN_SQ) {
                chained++; this.beams.push({ x1: e.x, y1: e.y, x2: ne.x, y2: ne.y, life: 0.16, maxLife: 0.16, color: '#4ade80', jagged: true });
                this.hitEnemy(ne, pr.mult * 0.40, null, pr.flatAtk ?? prSt.atk, false, 1.0, prOwner);
              }
            }
          }
          if (pr.healOwnerAndSummons) {
            this.healActor(prOwner, (prSt.maxHp || 200) * 0.015);
            for (const sm of this.summons) if (sm.ownerActor === prOwner) sm.hp = Math.min(sm.maxHp, sm.hp + sm.maxHp * 0.04);
          }
          if (pr.poisonCloud) this.addZone({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: prSt.atk, type: 'dash_trail', x: e.x, y: e.y, r: 80, life: 3.0, tick: 0, mult: 0.5, color: '#84cc16', status: 'poison' });
          if (pr.leaveBurn) this.addZone({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: prSt.atk, type: 'dash_trail', x: e.x, y: e.y, r: 85, life: 2.5, tick: 0, mult: 0.55, color: '#fb923c', status: 'burn' });
          if (pr.primeShotOnHit && prOwner) prOwner.atkCount = (prOwner.atkCount || 0) + 1;
          if (pr.knockback && !e.isBoss && e.hp > 0) {
            const ka = Math.atan2(pr.vy, pr.vx);
            const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * pr.knockback, e.y + Math.sin(ka) * pr.knockback, e.r);
            e.x = moved.x; e.y = moved.y;
            this.clampMobToOwnerRoom(e);
          }
          if (pr.bounceLeft > 0) {
            let bestBounce = null, bdSqB = 280 * 280;
            const bCands = SpatialGrid.query(e.x, e.y, 280, _gridBufHom);
            for (let bi = 0; bi < bCands.length; bi++) {
              const be = bCands[bi];
              if (!be || be === e || be.hp <= 0 || pr.hits.has(be.id)) continue;
              const b2 = distSq(e.x, e.y, be.x, be.y);
              if (b2 < bdSqB) { bdSqB = b2; bestBounce = be; }
            }
            if (bestBounce) {
              pr.bounceLeft--;
              const bSpd = Math.hypot(pr.vx, pr.vy) || 920;
              const ba = Math.atan2(bestBounce.y - e.y, bestBounce.x - e.x);
              pr.x = e.x; pr.y = e.y;
              pr.vx = Math.cos(ba) * bSpd; pr.vy = Math.sin(ba) * bSpd;
              pr.mult = (pr._baseMult || pr.mult) * 0.60;
              pr.pierce = Math.max(1, pr.pierce);
              pr.life = Math.max(pr.life, 0.45);
              break;
            }
          }
          if (--pr.pierce <= 0) { pr.life = 0; break; }
        }
      }
      if (pr.life > 0) this.hitDungeonTargets(pr.x, pr.y, pr.r + 8, (pr.flatAtk ?? prSt.atk) * pr.mult, false, !!pr.forceCrit);
    }

    // Enemy Projectiles & Telegraphs (blocked by Dungeon walls & Stone Pillars, capped at 80, pooled + swap-and-pop!)
    for (let i = this.eProjs.length - 1; i >= 0; i--) {
      const ep = this.eProjs[i];
      if (!ep) { Pools.swapPop(this.eProjs, i); continue; }
      ep.x += ep.vx * dt; ep.y += ep.vy * dt; ep.life -= dt;
      if (ep.splitDist > 0 && distSq(ep.x, ep.y, ep.startX || ep.x, ep.startY || ep.y) >= ep.splitDist * ep.splitDist) {
        this.splitSlimeOrb(ep);
        Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i); continue;
      }
      const spawnMatriarchPuddle = (proj) => {
        if (!proj || !proj.spawnCorrosivePuddle) return;
        this.addZone({
          type: 'corrosive_puddle', isHazard: true,
          x: proj.x, y: proj.y, r: proj.puddleR || 64, life: 4.0, maxLife: 4.0,
          tick: 0.55, slowPct: 0.25, dmg: Math.max(4, Math.round((proj.dmg || 20) * 0.22)), color: '#a855f7'
        });
      };
      if (ep.life <= 0) { spawnMatriarchPuddle(ep); Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i); continue; }
      if (this.dungeon && typeof DungeonGen !== 'undefined') {
        const wHit = DungeonGen.checkProjectileCollision(this.dungeon, this.dungeonState, ep.x, ep.y, ep.r * 0.7);
        if (wHit) {
          if (ep.splitDist > 0) this.splitSlimeOrb(ep);
          else if (ep.spawnCorrosivePuddle) spawnMatriarchPuddle(ep);
          else for (let k = 0; k < 3; k++) Pools.spawnParticle(ep.x, ep.y, rand(-70, 70), rand(-70, 70), 0.18, ep.color || '#f43f5e', 3);
          Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i); continue;
        }
      }
      const pHitR = ep.r + p.r - 3;
      if (pHitR > 0 && distSq(ep.x, ep.y, p.x, p.y) < pHitR * pHitR) {
        this.damageActor(p, ep.dmg, false, ep.armorPen || 0);
        if (this.state !== 'PLAYING') return;
        if (ep.poisonStacks > 0) this.applyPlayerPoison(p, ep.poisonStacks, ep.poisonDur || 4.0, ep.poisonPct || 0.02);
        spawnMatriarchPuddle(ep);
        Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i);
        continue;
      }
      if (NetMgr.isHost()) {
        for (const cp of this.coopPlayers.values()) {
          if (cp.downed) continue;
          const cpHitR = ep.r + cp.r - 3;
          if (cpHitR > 0 && distSq(ep.x, ep.y, cp.x, cp.y) < cpHitR * cpHitR) {
            this.damageActor(cp, ep.dmg, false, ep.armorPen || 0);
            if (this.state !== 'PLAYING') return;
            if (ep.poisonStacks > 0) this.applyPlayerPoison(cp, ep.poisonStacks, ep.poisonDur || 4.0, ep.poisonPct || 0.02);
            Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i);
            break;
          }
        }
      }
    }
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      if (!tg) { Pools.swapPop(this.telegraphs, i); continue; }
      tg.t += dt;
      if (tg.t >= tg.dur) {
        if (tg.visualOnly) {
          if (typeof tg.onComplete === 'function') tg.onComplete();
          Pools.swapPop(this.telegraphs, i);
          continue;
        }
        const applyTgHit = (act) => {
          this.damageActor(act, tg.dmg, false, tg.armorPen || 0);
          if (tg.rootSand) {
            act.rooted = Math.max(act.rooted || 0, 1.3);
            if (act === p) Pools.spawnFloat(act.x, act.y - 44, '🏜️ BỊ TRÓI CÁT (1.3s)!', '#fde047', 15, 0.9, true);
          }
          if (tg.rootDur > 0) {
            act.rooted = Math.max(act.rooted || 0, tg.rootDur);
            if (act === p) Pools.spawnFloat(act.x, act.y - 44, `🌿 TRÓI RỄ (${tg.rootDur.toFixed(1)}s)!`, '#4ade80', 15, 0.95, true);
          }
          if (tg.poisonStacks > 0) {
            this.applyPlayerPoison(act, tg.poisonStacks, 4.2, tg.poisonPct || 0.022);
          }
          if (tg.armorBreakDur > 0) {
            act.playerArmorBreak = Math.max(act.playerArmorBreak || 0, tg.armorBreakDur);
            if (act === p) Pools.spawnFloat(act.x, act.y - 54, `💔 VỠ GIÁP (${tg.armorBreakDur.toFixed(0)}s)!`, '#fb923c', 14, 0.9, true);
          }
          if (tg.bleedDur > 0) {
            this.applyPlayerBleed(act, tg.bleedDur, tg.bleedDps || 18);
          }
          if (tg.iceRing) {
            act.slowed = Math.max(act.slowed || 0, 2.2);
            if (act === p) Pools.spawnFloat(act.x, act.y - 44, '❄️ ĐÓNG BĂNG CHẬM!', '#7dd3fc', 14, 0.8, false);
          }
          if (tg.microStun || tg.stunDur) {
            const sd = tg.stunDur || 0.7;
            act.stunned = Math.max(act.stunned || 0, sd);
            if (act === p) Pools.spawnFloat(act.x, act.y - 44, `💫 CHOÁNG (${sd.toFixed(1)}s)!`, '#facc15', 14, 0.75, true);
          }
          if (tg.pullToward) {
            const pa = Math.atan2(tg.pullToward.y - act.y, tg.pullToward.x - act.x);
            this.moveActorClamped(act, act.x + Math.cos(pa) * 52, act.y + Math.sin(pa) * 52);
          }
          if (tg.knockbackFrom) {
            const ka = Math.atan2(act.y - tg.knockbackFrom.y, act.x - tg.knockbackFrom.x);
            this.moveActorClamped(act, act.x + Math.cos(ka) * (tg.knockbackDist || 95), act.y + Math.sin(ka) * (tg.knockbackDist || 95));
          }
        };
        const hitTestTg = (act) => {
          if (tg.shape === 'cone') {
            const cr = tg.r + (act.r || 18);
            if (distSq(act.x, act.y, tg.x, tg.y) > cr * cr) return false;
            const ang = Math.atan2(act.y - tg.y, act.x - tg.x);
            let diff = ang - (tg.angle || 0);
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            return Math.abs(diff) <= (tg.arc || 2.27) * 0.52;
          }
          if (tg.shape === 'line') {
            const cosA = Math.cos(tg.angle || 0), sinA = Math.sin(tg.angle || 0);
            const rx = act.x - tg.x, ry = act.y - tg.y;
            const proj = rx * cosA + ry * sinA;
            const perp = -rx * sinA + ry * cosA;
            return proj >= -16 && proj <= (tg.len || 240) + 12 && Math.abs(perp) <= (tg.width || 64) * 0.5 + (act.r || 18) * 0.65;
          }
          const cr = tg.r + (act.r || 18);
          return distSq(act.x, act.y, tg.x, tg.y) < cr * cr;
        };
        if (hitTestTg(p)) {
          applyTgHit(p);
          if (this.state !== 'PLAYING') return;
        }
        if (NetMgr.isHost()) {
          for (const cp of this.coopPlayers.values()) {
            if (!cp.downed && hitTestTg(cp)) {
              applyTgHit(cp);
              if (this.state !== 'PLAYING') return;
            }
          }
        }
        // Custom Boss / Mini-Boss Impact VFX & Post-Effects
        if (tg.vfxOnHit === 'warlord_mace') {
          const hitX = tg.x + Math.cos(tg.angle || 0) * (tg.r * 0.62);
          const hitY = tg.y + Math.sin(tg.angle || 0) * (tg.r * 0.62);
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: tg.angle || 0, r: tg.r, span: tg.arc || 2.27, life: 0.28, maxLife: 0.28, color: '#f97316', vfxKey: 'slash_fire_axe' });
          Pools.spawnHitVfx('zone_quake_crack', hitX, hitY, 170, 0.42, { additive: false, scaleFrom: 0.7, scaleTo: 1.08, scaleY: 0.72, color: '#fb923c' });
          Pools.spawnHitVfx('fx_hit_slash', hitX, hitY, 130, 0.24, { angle: tg.angle || 0, additive: true, scaleFrom: 0.7, scaleTo: 1.25, color: '#fde047' });
          this.shake = Math.max(this.shake, 7);
          SFX.play('boss');
        } else if (tg.shape === 'bomb' || tg.spawnFirePatch) {
          Pools.spawnHitVfx('fx_explosion_fire', tg.x, tg.y, Math.max(125, tg.r * 1.95), 0.34, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.5, scaleTo: 1.22, color: '#f97316' });
          this.shake = Math.max(this.shake, 4.5);
          SFX.play('skill');
          for (let pk = 0; pk < 10; pk++) {
            const pa = rand(0, Math.PI * 2), ps = rand(55, 165);
            Pools.spawnParticle(tg.x, tg.y, Math.cos(pa) * ps, Math.sin(pa) * ps, rand(0.28, 0.55), pk % 2 === 0 ? '#fde047' : '#f97316', rand(3, 5.5));
          }
          this.addZone({
            type: 'goblin_fire_patch', isHazard: true,
            x: tg.x, y: tg.y, r: tg.r || 85, life: 3.0, maxLife: 3.0, tick: 0.35,
            dmg: Math.max(6, Math.round((tg.dmg || 30) * 0.22)), color: '#f97316'
          });
        } else if (tg.vfxOnHit === 'slime_crown_burst') {
          Pools.spawnHitVfx('boss_ult_shockwave', tg.x, tg.y, tg.r * 2.15, 0.36, { additive: true, scaleFrom: 0.35, scaleTo: 1.2, color: '#facc15' });
          this.shake = Math.max(this.shake, 9);
          SFX.play('boss');
          for (let pk = 0; pk < 16; pk++) {
            const pa = (Math.PI * 2 / 16) * pk + rand(-0.15, 0.15), ps = rand(110, 260);
            Pools.spawnParticle(tg.x, tg.y - 12, Math.cos(pa) * ps, Math.sin(pa) * ps, rand(0.35, 0.65), pk % 2 === 0 ? '#fde047' : '#f59e0b', rand(4.5, 8));
          }
        } else if (tg.vfxOnHit === 'scorpion_pincer') {
          const hitX = tg.x + Math.cos(tg.angle || 0) * (tg.r * 0.58);
          const hitY = tg.y + Math.sin(tg.angle || 0) * (tg.r * 0.58);
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: tg.angle || 0, r: tg.r, span: tg.arc || 2.09, life: 0.24, maxLife: 0.24, color: '#a855f7', vfxKey: 'slash_shadow_x' });
          Pools.spawnHitVfx('slash_shadow_x', hitX, hitY, 150, 0.26, { angle: tg.angle || 0, additive: true, scaleFrom: 0.65, scaleTo: 1.2, color: '#c084fc' });
          Pools.spawnHitVfx('fx_hit_slash', hitX, hitY, 120, 0.22, { angle: tg.angle || 0, additive: true, scaleFrom: 0.7, scaleTo: 1.2, color: '#a3e635' });
          SFX.play('slash');
        } else if (tg.vfxOnHit === 'scorpion_tail') {
          const cosA = Math.cos(tg.angle || 0), sinA = Math.sin(tg.angle || 0);
          const midX = tg.x + cosA * ((tg.len || 240) * 0.52), midY = tg.y + sinA * ((tg.len || 240) * 0.52);
          Pools.spawnHitVfx('slash_shadow_x', midX, midY, 170, 0.28, { angle: tg.angle || 0, additive: true, scaleFrom: 0.6, scaleTo: 1.25, color: '#c084fc' });
          for (let pk = 0; pk < 10; pk++) {
            const distP = rand(25, tg.len || 240);
            Pools.spawnParticle(tg.x + cosA * distP, tg.y + sinA * distP, rand(-50, 50), rand(-50, 50), 0.42, pk % 2 === 0 ? '#a855f7' : '#a3e635', 4.5);
          }
          this.shake = Math.max(this.shake, 7);
          SFX.play('boss');
        } else if (tg.vfxOnHit === 'scorpion_erupt') {
          Pools.spawnHitVfx('zone_quake_crack', tg.x, tg.y, 195, 0.45, { additive: false, scaleFrom: 0.7, scaleTo: 1.15, scaleY: 0.72, color: '#a855f7' });
          Pools.spawnHitVfx('boss_ult_shockwave', tg.x, tg.y, 210, 0.32, { additive: true, scaleFrom: 0.35, scaleTo: 1.2, color: '#c084fc' });
          for (let k = 0; k < 8; k++) {
            const na = (Math.PI * 2 / 8) * k;
            this.addEProj(Pools.allocEProj(tg.x, tg.y, Math.cos(na) * 380, Math.sin(na) * 380, 8, 2.2, Math.max(8, Math.round((tg.dmg || 30) * 0.75)), '#a855f7', 'boss_proj_treant', { poisonStacks: 1 }));
          }
          this.shake = Math.max(this.shake, 9);
          SFX.play('boss');
        } else if (tg.vfxOnHit === 'treant_root') {
          Pools.spawnHitVfx('fx_root_vines', tg.x, tg.y, 130, 0.45, { additive: false, scaleFrom: 0.7, scaleTo: 1.1, color: '#22c55e' });
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: 0, r: tg.r || 68, life: 0.25, maxLife: 0.25, color: '#4ade80', full: true });
          SFX.play('skill');
        } else if (tg.vfxOnHit === 'treant_sweep') {
          const hitX = tg.x + Math.cos(tg.angle || 0) * ((tg.r || 220) * 0.56);
          const hitY = tg.y + Math.sin(tg.angle || 0) * ((tg.r || 220) * 0.56);
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: tg.angle || 0, r: tg.r || 220, span: tg.arc || 3.49, life: 0.32, maxLife: 0.32, color: '#4ade80', vfxKey: 'slash_wind_arrow' });
          Pools.spawnHitVfx('fx_hit_slash', hitX, hitY, 165, 0.26, { angle: tg.angle || 0, additive: true, scaleFrom: 0.75, scaleTo: 1.3, color: '#4ade80' });
          this.shake = Math.max(this.shake, 9);
          SFX.play('boss');
        } else if (tg.vfxOnHit === 'sand_eruption') {
          Pools.spawnHitVfx('zone_quake_crack', tg.x, tg.y, Math.max(150, tg.r * 1.9), 0.42, { additive: false, scaleFrom: 0.65, scaleTo: 1.15, scaleY: 0.72, color: '#f59e0b' });
          Pools.spawnHitVfx('fx_explosion_fire', tg.x, tg.y, Math.max(135, tg.r * 1.85), 0.32, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.5, scaleTo: 1.2, color: '#fbbf24' });
          for (let pk = 0; pk < 10; pk++) {
            const pa = (Math.PI * 2 / 10) * pk, ps = rand(80, 195);
            Pools.spawnParticle(tg.x, tg.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.36, pk % 2 === 0 ? '#fde047' : '#d97706', 4.4);
          }
          this.shake = Math.max(this.shake, 6);
          SFX.play('skill');
        } else if (tg.vfxOnHit === 'bone_spike') {
          Pools.spawnHitVfx('zone_quake_crack', tg.x, tg.y, Math.max(145, tg.r * 1.9), 0.42, { additive: false, scaleFrom: 0.65, scaleTo: 1.12, scaleY: 0.72, color: '#2dd4bf' });
          Pools.spawnHitVfx('boss_bone_spike', tg.x, tg.y - 16, 130, 0.52, { additive: false, scaleFrom: 0.72, scaleTo: 1.05, color: '#2dd4bf' });
          for (let pk = 0; pk < 8; pk++) {
            const pa = (Math.PI * 2 / 8) * pk, ps = rand(70, 175);
            Pools.spawnParticle(tg.x, tg.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.36, pk % 2 === 0 ? '#2dd4bf' : '#fde68a', 4.2);
          }
          this.shake = Math.max(this.shake, 5);
          SFX.play('skill');
        }
        if (tg.spawnAcidPuddle) {
          this.addZone({
            type: 'acid_puddle', isHazard: true,
            x: tg.x, y: tg.y, r: tg.puddleR || 75, life: tg.puddleLife || 4.5, maxLife: tg.puddleLife || 4.5,
            tick: 0.25, slowPct: tg.puddleSlow || 0.30,
            dmg: Math.max(5, Math.round((tg.dmg || 25) * 0.24)), color: '#22c55e'
          });
        }
        if (tg.friendlyFire) {
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: 0, r: tg.r, life: 0.25, maxLife: 0.25, color: '#e879f9', full: true });
          Pools.spawnHitVfx('fx_explosion_void', tg.x, tg.y, Math.max(110, tg.r * 1.9), 0.28, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: '#e879f9' });
          this.shake = Math.max(this.shake, 5);
          const ffCands = SpatialGrid.query(tg.x, tg.y, tg.r, _gridBufAoe);
          for (let ei = 0; ei < ffCands.length; ei++) {
            const e = ffCands[ei];
            if (!e || e.hp <= 0) continue;
            const fr = tg.r + e.r;
            if (distSq(e.x, e.y, tg.x, tg.y) <= fr * fr) {
              const mdmg = Math.round(e.isBoss ? e.maxHp * 0.08 : e.maxHp * 0.55);
              e.hp -= mdmg; e.hitFlash = 0.14;
              Pools.spawnFloat(e.x, e.y - 26, `☄️-${fmt(mdmg)}`, '#e879f9', 17, 0.8, true, { targetId: e.id, dmg: mdmg, prefix: '☄️-' });
              if (e.hp <= 0) this.killEnemy(e);
            }
          }
        }
        Pools.swapPop(this.telegraphs, i);
      }
    }

    // Enemies AI with Dungeon Wall Sliding, distSq hot loops & Offscreen Sleep (>1150px)
    this.spawnLoop(dt);
    const DESPAWN_SQ = 1350 * 1350;
    const SLEEP_DIST_SQ = 1150 * 1150;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]; if (!e) continue;
      const tp = this.getNearestTargetPlayer(e.x, e.y);
      const d2 = distSq(e.x, e.y, tp.x, tp.y);
      const despawnRefSq = NetMgr.isHost() ? d2 : distSq(e.x, e.y, p.x, p.y);
      if (!m.isRift && !e.isBoss && !e.isCaravan && !e.roomGuard && !(this.rescueState && this.rescueState.ambushIds.includes(e.id)) && despawnRefSq > DESPAWN_SQ) {
        Pools.swapPop(this.enemies, i);
        continue;
      }

      // Offscreen Sleep: non-Boss mobs > 1150px from nearest living player skip separation & run light AI every 0.25s (dt-based for 60/120/144Hz+ parity)
      if (!e.isBoss && d2 > SLEEP_DIST_SQ) {
        if (!e._sleeping) {
          e._sleeping = true;
          e._sleepDt = ((e.netId || i) & 15) * (0.25 / 16);
        }
        e._sleepDt = (e._sleepDt || 0) + dt;
        if (e._sleepDt < 0.25) {
          e.vx = 0; e.vy = 0;
          continue;
        }
        const effDt = Math.min(0.25, e._sleepDt);
        e._sleepDt = 0;
        e.hitFlash = Math.max(0, e.hitFlash - effDt);
        e.slow = Math.max(0, (e.slow || 0) - effDt);
        e.heavySlow = Math.max(0, (e.heavySlow || 0) - effDt);
        e.root = Math.max(0, (e.root || 0) - effDt);
        e.rootedTimer = Math.max(0, (e.rootedTimer || 0) - effDt);
        e.ccImmuneTimer = Math.max(0, (e.ccImmuneTimer || 0) - effDt);
        e._ccImmuneFloatCd = Math.max(0, (e._ccImmuneFloatCd || 0) - effDt);
        e.armorBreak = Math.max(0, (e.armorBreak || 0) - effDt);
        e.sandCurse = Math.max(0, (e.sandCurse || 0) - effDt);
        e.frostRedSlow = Math.max(0, (e.frostRedSlow || 0) - effDt);
        e.voidWeak = Math.max(0, (e.voidWeak || 0) - effDt);
        e.shellTimer = Math.max(0, (e.shellTimer || 0) - effDt);
        e.specCd = Math.max(0, (e.specCd || 0) - effDt);
        e.atkCd = Math.max(0, (e.atkCd || 0) - effDt);
        e.noHitTimer = (e.noHitTimer || 0) + effDt;
        if (e.poison > 0) {
          e.poison -= effDt; e.hp -= (e.poisonDmg || 4) * effDt;
          if (e.poison <= 0) { e.redPoisonStacks = 0; e.poisonDmg = 0; }
          if (e.hp <= 0) { this.killEnemy(e); continue; }
        }
        if (e.bleed > 0) { e.bleed -= effDt; e.hp -= (e.bleedDmg || 5) * effDt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
        if (e.burn > 0) { e.burn -= effDt; e.hp -= (e.burnDmg || 6) * effDt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
        if (e.freeze > 0) { e.freeze -= effDt; continue; }
        if (e.stun > 0) { e.stun -= effDt; continue; }
        if (e.isCaravan && this.activeEvent && this.activeEvent.exitPortal && !(e.root > 0)) {
          const ex = this.activeEvent.exitPortal.x, ey = this.activeEvent.exitPortal.y;
          const ga = Math.atan2(ey - e.y, ex - e.x);
          e.x += Math.cos(ga) * e.spd * effDt; e.y += Math.sin(ga) * e.spd * effDt;
          if (distSq(e.x, e.y, ex, ey) < 42 * 42) {
            Pools.swapPop(this.enemies, i);
            UI.toast('💨 Một Goblin Kho Báu đã tẩu thoát qua Cổng Vàng!', 'text-amber-300');
          }
        } else if (!e.roomGuard && !(e.root > 0) && e.mType !== 'toxic_flower_turret') {
          const invD = 1 / Math.sqrt(d2);
          const step = e.spd * 0.7 * effDt;
          const moved = this.moveEntityInWorld(e.x, e.y, e.x + (tp.x - e.x) * invD * step, e.y + (tp.y - e.y) * invD * step, e.r);
          e.x = moved.x; e.y = moved.y;
          this.clampMobToOwnerRoom(e);
        }
        e.vx = 0; e.vy = 0;
        continue;
      }
      e._sleeping = false;
      e._sleepDt = 0;

      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.slow = Math.max(0, (e.slow || 0) - dt);
      e.runeSlow = Math.max(0, (e.runeSlow || 0) - dt);
      e.heavySlow = Math.max(0, (e.heavySlow || 0) - dt);
      e.root = Math.max(0, (e.root || 0) - dt);
      e.rootedTimer = Math.max(0, (e.rootedTimer || 0) - dt);
      e.ccImmuneTimer = Math.max(0, (e.ccImmuneTimer || 0) - dt);
      e._ccImmuneFloatCd = Math.max(0, (e._ccImmuneFloatCd || 0) - dt);
      if (e.root > e.rootedTimer) e.rootedTimer = e.root;
      else if (e.rootedTimer > e.root) e.root = e.rootedTimer;
      e.armorBreak = Math.max(0, (e.armorBreak || 0) - dt);
      e.sandCurse = Math.max(0, (e.sandCurse || 0) - dt);
      e.frostRedSlow = Math.max(0, (e.frostRedSlow || 0) - dt);
      e.voidWeak = Math.max(0, (e.voidWeak || 0) - dt);
      e.redPoisonFloatCd = Math.max(0, (e.redPoisonFloatCd || 0) - dt);
      e.shellTimer = Math.max(0, (e.shellTimer || 0) - dt);
      e.specCd = Math.max(0, (e.specCd || 0) - dt);
      e.noHitTimer = (e.noHitTimer || 0) + dt;

      if (e.poison > 0) {
        e.poison -= dt; e.hp -= (e.poisonDmg || 4) * dt;
        if (e.poison <= 0) { e.redPoisonStacks = 0; e.poisonDmg = 0; }
        if (e.hp <= 0) { this.killEnemy(e); continue; }
      }
      if (e.bleed > 0)  { e.bleed -= dt;  e.hp -= (e.bleedDmg || 5) * dt;  if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.burn > 0)   { e.burn -= dt;   e.hp -= (e.burnDmg || 6) * dt;   if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.freeze > 0) { e.freeze -= dt; continue; }
      if (e.stun > 0)   { e.stun -= dt;   continue; }

      // Troll Băng self-regen when unhit for >= 4.0s (4% Max HP/s)
      if (e.mType === 'ice_troll' && e.noHitTimer >= 4.0 && e.hp < e.maxHp) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.04 * dt);
        if (Math.random() < dt * 2.5) Pools.spawnParticle(e.x + rand(-14, 14), e.y - 12, 0, -30, 0.45, '#4ade80', 3.5);
      }

      const slowMult = (e.heavySlow > 0 ? (e.isBoss ? 0.65 : 0.55) : (e.slow > 0 ? 0.65 : 1.0)) * (e.runeSlow > 0 ? 0.80 : 1.0) * (e.frostRedSlow > 0 ? 0.65 : 1.0) * (e.shellTimer > 0 ? 0.35 : 1.0);
      const isRooted = e.root > 0;
      const wolfMissingHp = (e.mType === 'bloodwolf' && e.maxHp > 0) ? Math.max(0, Math.min(1, 1 - e.hp / e.maxHp)) : 0;
      const wolfSpdMult = wolfMissingHp > 0 ? (1 + wolfMissingHp * 0.45) : 1.0;
      if (e.mType === 'bloodwolf' && e.maxHp > 0) {
        const wPct = e.hp / e.maxHp;
        if (wPct < 0.60 && !e._wolfRage60) {
          e._wolfRage60 = true;
          SFX.play('boss');
          Pools.spawnFloat(e.x, e.y - 66, '🩸 HUYẾT LANG CUỒNG NỘ!', '#f43f5e', 18, 1.35, true);
          UI.toast('🩸 HUYẾT LANG CUỒNG NỘ (<60% HP): Tăng tốc chạy, tốc đánh & sát thương!', 'text-rose-400');
        }
        if (wPct < 0.30 && !e._wolfRage30) {
          e._wolfRage30 = true;
          SFX.play('boss');
          Pools.spawnFloat(e.x, e.y - 68, '🩸 HUYẾT LANG CUỒNG NỘ TỘT ĐỘ!', '#ef4444', 20, 1.5, true);
          UI.toast('🩸 HUYẾT LANG CUỒNG NỘ (<30% HP): Điên cuồng khát máu!', 'text-rose-500');
        }
      }

      if (e.isCaravan && this.activeEvent && this.activeEvent.exitPortal) {
        if (!isRooted) {
          const ex = this.activeEvent.exitPortal.x, ey = this.activeEvent.exitPortal.y;
          const ga = Math.atan2(ey - e.y, ex - e.x);
          e.facing = Math.cos(ga) >= 0 ? 1 : -1;
          e.x += Math.cos(ga) * e.spd * slowMult * dt;
          e.y += Math.sin(ga) * e.spd * slowMult * dt;
          e.coinCd -= dt;
          if (e.coinCd <= 0) { e.coinCd = 0.45; this.pickups.push({ x: e.x, y: e.y, kind: 'gold', life: 25 }); }
          if (distSq(e.x, e.y, ex, ey) < 42 * 42) {
            Pools.swapPop(this.enemies, i);
            UI.toast('💨 Một Goblin Kho Báu đã tẩu thoát qua Cổng Vàng!', 'text-amber-300');
            continue;
          }
        }
        continue;
      }

      const a = Math.atan2(tp.y - e.y, tp.x - e.x);
      if (Math.abs(tp.x - e.x) > 4) e.facing = tp.x >= e.x ? 1 : -1;
      const prevEx = e.x, prevEy = e.y;
      if (this.dungeon && typeof DungeonGen !== 'undefined' && isFinite(e.x) && isFinite(e.y)) {
        if (!DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, e.x, e.y, Math.max(10, e.r - 3))) {
          e.lastSafeX = e.x; e.lastSafeY = e.y;
        }
      }

      // Goblin Archer 0.50s visible red aim telegraph -> fires fast arrow (lead-aimed when Warlord guard!)
      if ((e.aimTimer || 0) > 0) {
        e.aimTimer -= dt;
        const aimTgt = e.leadAim ? this.leadPos(tp, 0.30) : tp;
        e.aimAngle = Math.atan2(aimTgt.y - e.y, aimTgt.x - e.x);
        if (e.aimTimer <= 0) {
          this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(e.aimAngle) * 420, Math.sin(e.aimAngle) * 420, 6.5, 1.8, this.getEnemyEffAtk(e) * 1.15, '#fbbf24', 'mob_goblin_arrow'));
          e.atkCd = 2.0;
        }
      }

      // Skirmisher / Assassin / Voidknight 0.46s lunge telegraph -> fast readable dash!
      if ((e.lungeWindup || 0) > 0) {
        e.lungeWindup -= dt;
        if (e.lungeWindup <= 0 && !isRooted) {
          const la = e.lungeAim !== undefined ? e.lungeAim : a;
          const lSpd = e.mType === 'desert_assassin' ? 430 : 355;
          e.chargeTimer = 0.28;
          e.chargeVx = Math.cos(la) * lSpd;
          e.chargeVy = Math.sin(la) * lSpd;
          this.slashArcs.push({ x: e.x, y: e.y, angle: la, r: 44, span: 1.0, life: 0.20, maxLife: 0.20, color: '#f43f5e' });
        }
      }

      // Scarab 0.55s wind-up telegraph -> high-speed straight cannonball charge!
      if ((e.scarabWindup || 0) > 0) {
        e.scarabWindup -= dt;
        e.scarabAim = a;
        if (e.scarabWindup <= 0 && !isRooted) {
          const sa = e.scarabAim !== undefined ? e.scarabAim : a;
          e.chargeTimer = 0.56;
          e.chargeVx = Math.cos(sa) * 440;
          e.chargeVy = Math.sin(sa) * 440;
          this.slashArcs.push({ x: e.x, y: e.y, angle: sa, r: 46, span: 1.0, life: 0.22, maxLife: 0.22, color: '#fbbf24' });
        }
      }

      // Active charge/lunge motion + Custom Mini-Boss & Chapter Boss AIs
      let didMoveCustom = false;
      if (e.mType === 'goblin_warlord') {
        didMoveCustom = this.updateGoblinWarlordAI(e, tp, dt, m);
      } else if (e.mType === 'slime_matriarch') {
        didMoveCustom = this.updateSlimeMatriarchAI(e, tp, dt, m);
      } else if (e.isBoss && e.bossSprite === 'slime_king') {
        didMoveCustom = this.updateSlimeKingAI(e, tp, dt, m);
      } else if (e.mType === 'swamp_hydra') {
        didMoveCustom = this.updateHydraAI(e, tp, dt, m);
      } else if (e.mType === 'swamp_scorpion_boss') {
        didMoveCustom = this.updateScorpionBossAI(e, tp, dt, m);
      } else if (e.isBoss && e.mType === 'treant') {
        didMoveCustom = this.updateTreantAI(e, tp, dt, m);
      } else if (e.isBoss && e.mType === 'sand_sorcerer') {
        didMoveCustom = this.updateSandSorcererAI(e, tp, dt, m);
      } else if (e.mType === 'bone_dragon') {
        didMoveCustom = this.updateBoneDragonAI(e, tp, dt, m);
      } else if (e.mType === 'toxic_flower_turret') {
        e.aimAngle = a;
        didMoveCustom = true;
      }
      if (!didMoveCustom && (e.chargeTimer || 0) > 0 && !isRooted) {
        e.chargeTimer -= dt;
        const moved = this.moveEntityInWorld(e.x, e.y, e.x + (e.chargeVx || 0) * dt, e.y + (e.chargeVy || 0) * dt, e.r);
        e.x = moved.x; e.y = moved.y;
        this.clampMobToOwnerRoom(e);
        if (e.mType === 'vampire_lord' && Math.random() < dt * 16) {
          const ba = Math.atan2(-(e.chargeVy || 0), -(e.chargeVx || 1)) + rand(-0.6, 0.6);
          this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(ba) * 230, Math.sin(ba) * 230, 7.5, 1.8, this.getEnemyEffAtk(e) * 0.9, '#f43f5e', 'boss_proj_vampire'));
        }
        didMoveCustom = true;
      }

      // Ranged kiting archetypes actively hold mid-range 240–340px + anti-stacking separationRadius!
      const prof = (typeof MOB_PROFILES !== 'undefined' && MOB_PROFILES[e.mType]) ? MOB_PROFILES[e.mType] : null;
      const isRangedMob = !e.isBoss && prof && prof.rangeMin && prof.rangeMax;
      const meleeStopR = e.r + tp.r + 4;
      const meleeStopSq = meleeStopR * meleeStopR;

      if (!didMoveCustom && !isRooted && (e.aimTimer || 0) <= 0 && (e.lungeWindup || 0) <= 0 && (e.scarabWindup || 0) <= 0 && (!e.roomGuard || d2 < 720 * 720)) {
        let moveDir = 0;
        let strafeAmt = 0;
        if (isRangedMob) {
          const rMin = prof.rangeMin; // 240–250px
          const rMax = prof.rangeMax; // 330–340px
          if (d2 > rMax * rMax) {
            moveDir = 1;
          } else if (d2 < rMin * rMin) {
            moveDir = -0.82;
          } else {
            // Giữ cự ly trung bình 240–340px và lách ngang nhẹ để không dồn vào 1 điểm với cận chiến
            e.strafeTimer = (e.strafeTimer || 0) - dt;
            if (e.strafeTimer <= 0) {
              e.strafeDir = -(e.strafeDir || 1);
              e.strafeTimer = rand(1.4, 2.8);
            }
            strafeAmt = (e.strafeDir || 1) * 0.42;
          }
        } else if (d2 > meleeStopSq) {
          moveDir = 1;
        }

        // Chống xếp chồng: luôn chạy separationRadius mở rộng kể cả khi đã đứng tầm đánh
        let pushX = 0, pushY = 0;
        if (!e.isBoss && typeof SpatialGrid !== 'undefined') {
          const separationRadius = e.r * 2.35;
          const nb = SpatialGrid.query(e.x, e.y, separationRadius + 24, _gridBufSep);
          for (let ni = 0; ni < nb.length; ni++) {
            const o = nb[ni];
            if (!o || o === e || o.isBoss) continue;
            const dx = e.x - o.x, dy = e.y - o.y;
            const sepD2 = dx * dx + dy * dy;
            const minSep = Math.max(separationRadius, (e.r + o.r) * 1.28);
            const minSepSq = minSep * minSep;
            if (sepD2 > 0.25 && sepD2 < minSepSq) {
              const sd = Math.sqrt(sepD2);
              const f = ((minSep - sd) / minSep) * 125;
              pushX += (dx / sd) * f;
              pushY += (dy / sd) * f;
            }
          }
        }

        if (moveDir !== 0 || strafeAmt !== 0 || pushX !== 0 || pushY !== 0) {
          const cosA = Math.cos(a), sinA = Math.sin(a);
          const drumSpdMult = e.drumBuffed ? 1.25 : 1.0;
          const baseSpd = e.spd * slowMult * wolfSpdMult * drumSpdMult;
          const vx = cosA * baseSpd * moveDir - sinA * baseSpd * strafeAmt + pushX;
          const vy = sinA * baseSpd * moveDir + cosA * baseSpd * strafeAmt + pushY;
          const moved = this.moveEntityInWorld(e.x, e.y, e.x + vx * dt, e.y + vy * dt, e.r);
          e.x = moved.x; e.y = moved.y;
          this.clampMobToOwnerRoom(e);
          if (this.dungeon && typeof DungeonGen !== 'undefined' && DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, e.x, e.y, Math.max(10, e.r - 3))) {
            if (isFinite(e.lastSafeX) && isFinite(e.lastSafeY) && !DungeonGen.isPointStuckInWall(this.dungeon, this.dungeonState, e.lastSafeX, e.lastSafeY, Math.max(10, e.r - 3))) {
              e.x = e.lastSafeX; e.y = e.lastSafeY;
            } else {
              const escRm = (e.ownerRoomId !== undefined && this.dungeon.rooms) ? this.dungeon.rooms[e.ownerRoomId] : null;
              const esc = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, e.x, e.y, e.r, escRm, { clearance: 20 });
              e.x = esc.x; e.y = esc.y; e.lastSafeX = esc.x; e.lastSafeY = esc.y;
            }
          }
        }
      }
      if (e.isBoss && this.dungeon && !e.isEventBoss && e.mType !== 'mimic' && e.mType !== 'bloodwolf') {
        const clampRm = (e.mType === 'goblin_warlord' && this.dungeon.goblinCamp)
          ? this.dungeon.goblinCamp.room
          : (e.mType === 'swamp_hydra' && this.dungeon.hydraDen)
            ? this.dungeon.hydraDen.room
            : (e.mType === 'swamp_scorpion_boss' && this.dungeon.scorpionDen)
              ? this.dungeon.scorpionDen.room
              : (e.mType === 'bone_dragon' && this.dungeon.boneGraveyard)
                ? this.dungeon.boneGraveyard.room
                : (e.mType === 'desert_stalker')
                  ? ((e.ownerRoomId !== undefined && this.dungeon.rooms) ? this.dungeon.rooms[e.ownerRoomId] : null)
                  : this.dungeon.bossRoom;
        if (clampRm) {
          e.x = clamp(e.x, clampRm.x + e.r + 24, clampRm.x + clampRm.w - e.r - 24);
          e.y = clamp(e.y, clampRm.y + e.r + 24, clampRm.y + clampRm.h - e.r - 24);
        }
      }
      e.vx = dt > 0.001 ? (e.x - prevEx) / dt : 0;
      e.vy = dt > 0.001 ? (e.y - prevEy) / dt : 0;

      // Contact damage + on-hit monster effects (skip while Slime King airborne or Scorpion burrowed!)
      const eAtk = this.getEnemyEffAtk(e);
      if (tp === p && !e.airborne && !e.burrowed && d2 < meleeStopSq) {
        this.hitPlayer(eAtk * dt * 2.2);
        if (this.state !== 'PLAYING') return;
        if (e.mType === 'scorpion') this.applyPlayerPoison(p, 1, 3.0, 0.018);
        else if (e.mType === 'slime_ice') p.slowed = Math.max(p.slowed || 0, 1.8);
      }

      // Custom 3-skill & 4-skill Boss/Mini-Boss AI state machines!
      if (e.mType === 'goblin_warlord' || e.mType === 'slime_matriarch' || e.mType === 'swamp_hydra' || e.mType === 'swamp_scorpion_boss' || e.mType === 'bone_dragon' || (e.isBoss && (e.bossSprite === 'slime_king' || e.mType === 'treant' || e.mType === 'sand_sorcerer'))) continue;

      const drumAtkMult = e.drumBuffed ? 1.25 : 1.0;
      e.atkCd -= dt * slowMult * drumAtkMult;
      if (e.atkCd <= 0 && d2 < 660 * 660) {
        if (e.isBoss) {
          const hpPct = e.hp / e.maxHp;
          const prevPhase = e.phase || 1;
          e.phase = hpPct < 0.25 ? 3 : hpPct < 0.55 ? 2 : 1;
          if (e.phase > prevPhase) {
            SFX.play('boss');
            this.shake = Math.max(this.shake, 10);
            UI.toast(`🔥 ${e.name} bước vào GIAI ĐOẠN ${e.phase}/3${e.phase === 3 ? ' (CUỒNG NỘ)!' : '!'}`, 'text-rose-400');
          }
          if (e.mType === 'vampire_lord') {
            // CH.IV VAMPIRE LORD BOSS — 3 Custom Phases: Bat-Swarm Dash, Crimson Slash Rings, Bat Rain!
            e.atkCd = e.phase === 3 ? 1.05 : e.phase === 2 ? 1.35 : 1.75;
            e.pat = (e.pat + 1) % (e.phase === 3 ? 4 : 3);
            if (e.pat === 0) {
              // Bat-Swarm Dash toward target!
              e.chargeTimer = 0.48;
              const dSpd = e.phase === 3 ? 480 : 390;
              e.chargeVx = Math.cos(a) * dSpd; e.chargeVy = Math.sin(a) * dSpd;
              this.slashArcs.push({ x: e.x, y: e.y, angle: a, r: 95, life: 0.26, maxLife: 0.26, color: '#be123c', full: true });
            } else if (e.pat === 1) {
              // Crimson Slash Rings!
              const cnt = e.phase === 3 ? 18 : e.phase === 2 ? 14 : 10;
              for (let k = 0; k < cnt; k++) {
                const ba = (Math.PI * 2 / cnt) * k + this.time;
                this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(ba) * 265, Math.sin(ba) * 265, 9, 2.8, eAtk * 1.05, '#f43f5e', 'boss_proj_vampire'));
              }
              this.telegraphs.push({ x: e.x, y: e.y, r: 125, t: 0, dur: 0.8, dmg: eAtk * 1.45 });
            } else if (e.pat === 2) {
              // Bat Rain Telegraphs!
              for (let k = 0; k < e.phase + 3; k++) {
                this.telegraphs.push({ x: tp.x + rand(-145, 145), y: tp.y + rand(-145, 145), r: 72, t: 0, dur: 0.95, dmg: eAtk * 1.5 });
              }
            } else {
              // Phase 3: Summon 2 Vampire Bats (cap 6) + spiral crimson burst
              const aliveBats = this.countAliveMobsByType('bat');
              if (aliveBats < 5) {
                for (let bi = 0; bi < 2; bi++) {
                  const ba = bi * Math.PI + this.time;
                  this.enemies.push(this.createMonster('bat', Math.max(1, e.level - 4), e.x + Math.cos(ba) * 95, e.y + Math.sin(ba) * 95, { mapId: m.id }));
                }
              }
              for (let k = -3; k <= 3; k++) {
                this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(a + k * 0.16) * 330, Math.sin(a + k * 0.16) * 330, 8.5, 2.4, eAtk, '#be123c', 'boss_proj_vampire'));
              }
            }
          } else {
            e.atkCd = e.mType === 'bloodwolf'
              ? Math.max(0.45, 1.45 * (1 - wolfMissingHp * 0.40))
              : (e.phase === 3 ? 0.98 : e.phase === 2 ? 1.28 : 1.75);
            e.pat = (e.pat + 1) % (e.phase === 3 ? 4 : 3);
            const bossProjKey = this.getBossProjVfxKey(e);
            if (e.pat === 0) {
              const cnt = e.phase === 3 ? 18 : e.phase === 2 ? 14 : 9;
              const bCol = (typeof BOSS_AURA_COLORS !== 'undefined' && BOSS_AURA_COLORS[e.bossSprite]) || (e.mType === 'frostgolem' ? '#38bdf8' : '#fb923c');
              for (let k = 0; k < cnt; k++) { const ba = (Math.PI * 2 / cnt) * k + this.time; this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(ba) * 240, Math.sin(ba) * 240, 8.5, 3, eAtk, bCol, bossProjKey)); }
            } else if (e.pat === 1) {
              for (let k = 0; k < e.phase + 2; k++) this.telegraphs.push({ x: tp.x + rand(-120, 120), y: tp.y + rand(-120, 120), r: 74, t: 0, dur: 1.05, dmg: eAtk * 1.5 });
            } else if (e.pat === 3) {
              for (let k = 0; k < 6; k++) {
                const ra = (Math.PI * 2 / 6) * k + this.time;
                this.telegraphs.push({ x: e.x + Math.cos(ra) * 165, y: e.y + Math.sin(ra) * 165, r: 72, t: 0, dur: 1.1, dmg: eAtk * 1.65 });
              }
            } else {
              for (let k = -2; k <= 2; k++) this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(a + k * 0.18) * 315, Math.sin(a + k * 0.18) * 315, 8, 2.4, eAtk, '#f43f5e', bossProjKey));
            }
          }
        } else if (e.mType === 'goblin_archer' && d2 <= 420 * 420 && (e.aimTimer || 0) <= 0) {
          e.aimTimer = 0.50; e.aimAngle = a; e.atkCd = 2.4;
        } else if (e.mType === 'swamp_crab' && e.specCd <= 0 && d2 < 260 * 260) {
          e.shellTimer = 2.0; e.specCd = 6.0; e.atkCd = 1.6;
          Pools.spawnFloat(e.x, e.y - 26, '🛡️ CO MAI (-50% DMG)!', '#94a3b8', 12, 0.7, false);
        } else if ((e.mType === 'lizardman' || e.mType === 'desert_assassin' || e.mType === 'voidknight') && !isRooted && e.specCd <= 0 && (e.lungeWindup || 0) <= 0 && d2 > 95 * 95 && d2 < 290 * 290) {
          e.lungeWindup = 0.46; e.lungeAim = a;
          e.specCd = e.mType === 'desert_assassin' ? 3.4 : 4.2; e.atkCd = 1.6;
          this.slashArcs.push({ x: e.x, y: e.y, angle: a, r: 38, span: 1.1, life: 0.46, maxLife: 0.46, color: '#fb7185' });
        } else if (e.mType === 'desert_mage' && d2 <= 440 * 440) {
          e.atkCd = 3.2;
          this.telegraphs.push({ x: tp.x, y: tp.y, r: 62, t: 0, dur: 0.68, dmg: eAtk * 1.15, rootSand: true });
        } else if (e.mType === 'scarab' && !isRooted && e.specCd <= 0 && (e.scarabWindup || 0) <= 0 && d2 < 360 * 360) {
          e.scarabWindup = 0.55; e.scarabAim = a;
          e.specCd = 4.6; e.atkCd = 1.9;
          Pools.spawnFloat(e.x, e.y - 26, '🪲 LẤY ĐÀ HÚC!', '#facc15', 12, 0.55, false);
        } else if (e.mType === 'bat' && d2 <= 380 * 380) {
          e.atkCd = 2.2;
          this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(a) * 290, Math.sin(a) * 290, 6.5, 2.2, eAtk, '#f43f5e', 'mob_vampire_bolt'));
        } else if (e.mType === 'lich' && d2 <= 440 * 440) {
          e.atkCd = 2.6;
          e._lichAlt = !e._lichAlt;
          if (e._lichAlt) {
            // Chùm 2 cầu ma thuật tím hắc ám từ trượng Lich
            for (const off of [-0.14, 0.14]) {
              this.addEProj(Pools.allocEProj(e.x, e.y - 8, Math.cos(a + off) * 305, Math.sin(a + off) * 305, 7.5, 2.3, eAtk * 0.95, '#a855f7', 'proj_skull'));
            }
          } else {
            // Ấn chú hắc ám nổ dưới chân mục tiêu
            this.telegraphs.push({ x: tp.x, y: tp.y, r: 66, t: 0, dur: 0.72, dmg: eAtk * 1.25 });
            this.addEProj(Pools.allocEProj(e.x, e.y - 8, Math.cos(a) * 320, Math.sin(a) * 320, 8, 2.1, eAtk * 0.85, '#c084fc', 'proj_galaxy_orb'));
          }
        } else if (e.mType === 'fire_golem' && e.specCd <= 0 && d2 < 165 * 165) {
          e.specCd = 4.2; e.atkCd = 1.8;
          this.telegraphs.push({ x: e.x, y: e.y, r: 105, t: 0, dur: 0.68, dmg: eAtk * 1.45 });
        } else if (e.mType === 'fire_lizard' && d2 <= 390 * 390) {
          e.atkCd = 2.2;
          this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(a) * 340, Math.sin(a) * 340, 8, 2.0, eAtk * 1.1, '#f97316', 'mob_fireball'));
        } else if (e.mType === 'ice_mage' && d2 <= 430 * 430) {
          e.atkCd = 2.7;
          e._iceAlt = !e._iceAlt;
          if (e._iceAlt) {
            for (let k = -1; k <= 1; k++) {
              this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(a + k * 0.2) * 305, Math.sin(a + k * 0.2) * 305, 7, 2.0, eAtk * 0.9, '#38bdf8', 'mob_ice_shard'));
            }
          } else {
            this.addZone({ type: 'frost_field', isHazard: true, x: tp.x, y: tp.y, r: 95, life: 3.5, maxLife: 3.5, tick: 0.3, dmg: Math.round(eAtk * 0.5), color: '#38bdf8' });
          }
        } else if (e.mType === 'ice_golem' && e.specCd <= 0 && d2 < 165 * 165) {
          e.specCd = 4.4; e.atkCd = 1.9;
          this.telegraphs.push({ x: e.x, y: e.y, r: 112, t: 0, dur: 0.70, dmg: eAtk * 1.45, iceRing: true });
        } else if (e.mType === 'ice_troll' && e.specCd <= 0 && d2 < 145 * 145) {
          e.specCd = 3.8; e.atkCd = 1.8;
          this.telegraphs.push({ x: tp.x, y: tp.y, r: 80, t: 0, dur: 0.65, dmg: eAtk * 1.45, microStun: true });
        } else if (e.mType === 'toxic_flower_turret' && d2 <= 680 * 680) {
          e.atkCd = 2.4;
          const aimF = this.leadPos(tp, 0.35);
          const fa = Math.atan2(aimF.y - e.y, aimF.x - e.x);
          e.facing = Math.cos(fa) >= 0 ? 1 : -1;
          this.addEProj(Pools.allocEProj(e.x, e.y - 16, Math.cos(fa) * 320, Math.sin(fa) * 320, 8.5, 2.5, eAtk * 1.15, '#a855f7', 'boss_proj_treant', { poisonStacks: 1 }));
        } else if (e.isElite) {
          e.atkCd = 2.5;
          this.telegraphs.push({ x: tp.x, y: tp.y, r: 54, t: 0, dur: 0.68, dmg: eAtk * 1.4 });
        }
      }
    }

    // Pickups (Blood Gems & Caravan Gold Coins — squared distance check!)
    const PK_MAG_SQ = 150 * 150, PK_GET_SQ = 42 * 42;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i]; pk.life -= dt;
      if (pk.life <= 0) { Pools.swapPop(this.pickups, i); continue; }
      const pdx = p.x - pk.x, pdy = p.y - pk.y;
      const pd2 = pdx * pdx + pdy * pdy;
      if (pd2 < PK_MAG_SQ && pd2 > 1) {
        const inv = (340 * dt) / Math.sqrt(pd2);
        pk.x += pdx * inv; pk.y += pdy * inv;
      }
      if (pd2 < PK_GET_SQ) {
        if (pk.kind === 'gold') {
          const coinGold = Math.max(1, Math.round(45 * GOLD_DROP_MULT));
          Account.gold += coinGold;
          Pools.spawnFloat(p.x, this.playerFloatY(p, 30), `+${coinGold}🪙`, '#fde047', 13, 0.6, false);
        } else if (pk.kind === 'bloodgem' && this.activeEvent && this.activeEvent.type === 'bloodmoon') {
          this.activeEvent.gems++;
          Pools.spawnFloat(p.x, this.playerFloatY(p, 30), `🩸 ${this.activeEvent.gems}/20`, '#f43f5e', 14, 0.7, false);
          if (this.activeEvent.gems >= 20 && !this.activeEvent.bossSpawned) this.summonBloodwolfBoss();
        }
        SFX.play('equip');
        Pools.swapPop(this.pickups, i);
      }
    }

    // Loot Drops (Equipment + Named Boss Materials — squared distance check!)
    const MAT_MAG_SQ = 165 * 165, ITEM_MAG_SQ = 145 * 145, LOOT_GET_SQ = 48 * 48;
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i]; l.life -= dt;
      if (l.life <= 0) { Pools.swapPop(this.loots, i); continue; }
      const ldx = p.x - l.x, ldy = p.y - l.y;
      const ld2 = ldx * ldx + ldy * ldy;
      if (l.kind === 'rune' && l.runeId) {
        if (ld2 < MAT_MAG_SQ && ld2 > 1) {
          const inv = (360 * dt) / Math.sqrt(ld2);
          l.x += ldx * inv; l.y += ldy * inv;
        }
        if (ld2 < LOOT_GET_SQ) {
          const rDef = l.runeDef || (typeof getWeaponRuneDef === 'function' ? getWeaponRuneDef(l.runeId) : null);
          if (Account.addRune) Account.addRune(l.runeId, 1);
          Account.save(false);
          SFX.play('lvl');
          Pools.spawnFloat(p.x, this.playerFloatY(p, 42), `+1 ${rDef ? rDef.icon : '💎'} ${rDef ? rDef.name : l.runeId}`, rDef ? rDef.color : '#fb923c', 17, 1.25, true);
          Pools.swapPop(this.loots, i);
        }
        continue;
      }
      if (l.kind === 'material' && l.matId) {
        if (ld2 < MAT_MAG_SQ && ld2 > 1) {
          const inv = (350 * dt) / Math.sqrt(ld2);
          l.x += ldx * inv; l.y += ldy * inv;
        }
        if (ld2 < LOOT_GET_SQ) {
          const mDef = l.matDef || (typeof getAnyMaterialDef === 'function' ? getAnyMaterialDef(l.matId) : getBossMaterialDef(l.matId));
          Account.addMaterial(l.matId, 1);
          Account.save(false);
          SFX.play('loot', mDef && (mDef.tier >= 3) ? 5 : 3);
          Pools.spawnFloat(p.x, this.playerFloatY(p, 38), `+1 ${mDef ? mDef.name : l.matId}`, mDef ? mDef.color : '#fbbf24', mDef && mDef.tier >= 3 ? 17 : 15, 1.15, !!(mDef && mDef.tier >= 3));
          if (typeof UI !== 'undefined' && UI.toast && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', l.matId)) {
            UI.toast(`Nhặt được: +1 ${mDef ? mDef.name : l.matId}`, 'text-amber-300', getAlchemyVisualHTML(l.matId, 22));
          }
          Pools.swapPop(this.loots, i);
        }
        continue;
      }
      if (ld2 < ITEM_MAG_SQ && ld2 > 1 && Account.bag.length < MAX_BAG_SIZE) {
        const inv = (320 * dt) / Math.sqrt(ld2);
        l.x += ldx * inv; l.y += ldy * inv;
      }
      if (ld2 < LOOT_GET_SQ && Account.bag.length < MAX_BAG_SIZE) {
        Account.bag.push(l.item);
        const rarCol = RARITIES[l.item.rarity].color;
        Pools.spawnFloat(p.x, this.playerFloatY(p, 34), `+ ${l.item.name}`, rarCol, 14, 0.95, false);
        if (l.item.rarity >= 3 && typeof UI !== 'undefined' && UI.toast && typeof getSlotVisualHTML === 'function') {
          UI.toast(`Nhặt được [${RARITIES[l.item.rarity].name}] ${l.item.name}!`, 'text-amber-300', getSlotVisualHTML(l.item, rarCol, 20));
        }
        Pools.swapPop(this.loots, i);
      }
    }

    Pools.update(dt);
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) Pools.swapPop(this.slashArcs, i);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) Pools.swapPop(this.beams, i);
    }
    this.shake = Math.max(0, this.shake - dt * 24);

    if (NetMgr.isHost()) this.updateCoopHost(dt);
    if (NetMgr.isCoop()) NetMgr.tick(dt, this);
    UI.updateHUD();
  },

  summonBloodwolfBoss(opts = {}) {
    const ev = this.activeEvent, m = this.currentMap;
    if (!m) return null;
    if (ev) { ev.bossSpawned = true; ev.timer = 90; }
    const lv = Math.max(m.lvMax, (this.p && Account.heroes[this.p.id] ? Account.heroes[this.p.id].level : m.lvMax) + 2);
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const bossHpMult = typeof BOSS_QUALITY_HP_MULT !== 'undefined' ? BOSS_QUALITY_HP_MULT : 2.15;
    const bossAtkMult = typeof BOSS_QUALITY_ATK_MULT !== 'undefined' ? BOSS_QUALITY_ATK_MULT : 1.45;
    const hp = Math.round((1900 + lv * 180) * wtM * bossHpMult);
    const atk = Math.round((24 + lv * 3.5) * wtM * bossAtkMult);

    const spot = (opts.spawnPos && isFinite(opts.spawnPos.x) && isFinite(opts.spawnPos.y))
      ? opts.spawnPos
      : this.findEventFloorPointNearPlayer(190, 240, 46);
    const wolf = this.spawnBoss({
      name: 'Huyết Lang Ma Vương',
      mType: 'bloodwolf',
      bossSprite: 'bloodwolf',
      spawnX: spot.x,
      spawnY: spot.y,
      isEventBoss: true,
      eventType: 'bloodmoon',
      r: 46,
      level: lv,
      hp,
      atk,
      def: Math.round(lv * 1.9),
      spd: 124,
      atkCd: 1.45
    });
    if (wolf) {
      SFX.play('curse');
      this.shake = Math.max(this.shake, 9);
      this.slashArcs.push({ x: wolf.x, y: wolf.y, angle: 0, r: 125, life: 0.36, maxLife: 0.36, color: '#ef4444', full: true });
      Pools.spawnHitVfx('fx_explosion_void', wolf.x, wolf.y, 180, 0.34, { additive: true, scaleFrom: 0.55, scaleTo: 1.3, color: '#ef4444' });
      Pools.spawnFloat(wolf.x, wolf.y - 68, '🐺 HUYẾT LANG GIÁNG LÂM!', '#f43f5e', 18, 1.3, true);
    }
    return wolf;
  },

  /* ==================== RENDER WORLD (FRUSTUM CULLING + 2-PASS ADDITIVE BATCHING) ==================== */
  renderWorld() {
    const ctx = this.ctx, w = window.innerWidth, h = window.innerHeight, p = this.p, m = this.currentMap;
    if (!p) return;
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : { shake: true, ghosts: true, weatherScale: 1 };
    const shakeAmt = (!caps.shake || (Account.settings && Account.settings.screenShake === false)) ? 0 : this.shake;
    const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shakeY = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
    const camX = this.camX - w / 2 + shakeX;
    const camY = this.camY - h / 2 + shakeY;
    const zm = this.camZoom || 1;
    const dpr = this.dpr || 1;
    const cam = updateCameraView(this.camX, this.camY, w, h, zm, dpr, shakeX, shakeY);
    const viewRect = _paddedViewRect;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f0c1a';
    ctx.fillRect(0, 0, w, h);

    // Apply World Camera Transform directly (no nested translate/scale/translate stack!)
    ctx.setTransform(cam.sx, 0, 0, cam.sy, cam.tx, cam.ty);

    // ==================== PASS 1 ('source-over'): SOLID WORLD, ENTITIES, OPAQUE VFX ====================
    ctx.globalCompositeOperation = 'source-over';
    AdditiveBatch.begin();
    if (typeof SpriteMgr !== 'undefined' && SpriteMgr.beginWorldPass) SpriteMgr.beginWorldPass(cam, 'source-over');

    if (m.isHub && typeof CityHousingRenderer !== 'undefined') {
      CityHousingRenderer.drawFloor(ctx, this, viewRect, this.time);
    } else {
      ctx.imageSmoothingEnabled = false;
      const usedChunks = (typeof MapChunkCache !== 'undefined') ? MapChunkCache.drawVisible(ctx, this, m, viewRect) : false;
      if (!usedChunks) {
        ctx.fillStyle = MapPatterns[m.id] || m.ground;
        ctx.fillRect(0, 0, Math.round(m.w), Math.round(m.h));
        drawMapBorders(ctx, m, this.time, viewRect);
      }

      if (this.dungeon) {
        if (typeof drawDungeonFloorObjects === 'function') drawDungeonFloorObjects(ctx, this, viewRect, this.time, usedChunks);
        else if (typeof drawDungeonWorld === 'function') drawDungeonWorld(ctx, this, this.time);
      }
    }

    const hubInCity = !m.isHub || (this.hubSubZone || 'city') === 'city';
    if (!m.isHub && !m.isRift && m.bossPos && !this.dungeon && isOnScreen(m.bossPos.x, m.bossPos.y, 280)) {
      const snapBc = NetMgr.isClient() && NetInterpolator.getLastSnapshot() ? (NetInterpolator.getLastSnapshot().bc || 0) : 0;
      const bossCd = NetMgr.isClient() ? snapBc : Math.ceil(this.getBossCooldownSec(m.id));
      ctx.beginPath(); ctx.arc(m.bossPos.x, m.bossPos.y, 235, 0, Math.PI * 2);
      ctx.strokeStyle = bossCd > 0 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(239, 68, 68, 0.38)';
      ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      const mm = String(Math.floor(bossCd / 60)).padStart(2, '0'), ss = String(bossCd % 60).padStart(2, '0');
      const arenaLbl = bossCd > 0 ? `⏳ ${m.bossName} tái xuất sau: ${mm}:${ss}` : `☠️ Sào Huyệt ${m.bossName}`;
      ctx.strokeText(arenaLbl, m.bossPos.x, m.bossPos.y - 245);
      ctx.fillStyle = bossCd > 0 ? '#fde047' : '#fca5a5';
      ctx.fillText(arenaLbl, m.bossPos.x, m.bossPos.y - 245);
    }

    if (typeof drawSpecialEventFloor === 'function') drawSpecialEventFloor(ctx, this, this.time);

    const isCliRender = NetMgr.isClient();
    const zonesToDraw = isCliRender && NetInterpolator.getZonesView ? NetInterpolator.getZonesView() : this.zones;
    const cEvView = isCliRender && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
    const cRiftView = isCliRender && NetInterpolator.getRiftView ? NetInterpolator.getRiftView() : null;
    const tgsToDraw = isCliRender ? NetInterpolator.getTelegraphsView() : this.telegraphs;

    // Pass 1A: Opaque ground zones (blackhole, toxic/acid puddles, frost_field, quake_wave, meteor) & telegraphs
    drawOpaquePreEntitiesPass(ctx, zonesToDraw, tgsToDraw, this.time);

    let cEvGameObj = null;
    if (cEvView) {
      if (cEvView.k === 'ml') {
        cEvGameObj = { monolith: { x: cEvView.x, y: cEvView.y, radius: 500, active: true, done: false, timer: cEvView.t, wave: cEvView.w, laserAngle: cEvView.la / 100 }, pickups: [] };
      } else if (cEvView.k === 'bloodmoon') {
        cEvGameObj = { activeEvent: { type: 'bloodmoon', altar: (cEvView.ax || cEvView.ay) ? { x: cEvView.ax, y: cEvView.ay } : null, gems: cEvView.g, bossSpawned: !!cEvView.bs }, pickups: [] };
      } else if (cEvView.k === 'meteor_storm' && cEvView.cr) {
        const crList = [];
        for (let ci = 0; ci < cEvView.cr.length; ci++) {
          const c = cEvView.cr[ci];
          crList.push({ x: c.x, y: c.y, hp: c.hp, maxHp: c.mh });
        }
        cEvGameObj = { activeEvent: { type: 'meteor_storm', crystals: crList }, pickups: [] };
      } else if (cEvView.k === 'caravan') {
        cEvGameObj = { activeEvent: { type: 'caravan', exitPortal: { x: cEvView.ex, y: cEvView.ey }, chest: cEvView.chest ? { x: cEvView.ex, y: cEvView.ey, opened: false } : null }, pickups: [] };
      }
      if (cEvGameObj && typeof drawSpecialEventFloor === 'function') {
        drawSpecialEventFloor(ctx, cEvGameObj, this.time);
      }
    }

    // Loot Drops (frustum culled at 160px + crisp nearest-neighbor pixel-art item icons!)
    const prevLootSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const bob5 = Math.sin(this.time * 5) * 4;
    for (let li = 0; li < this.loots.length; li++) {
      const l = this.loots[li];
      if (!isOnScreen(l.x, l.y, 160)) continue;
      if (l.kind === 'rune' && l.runeId) {
        const rDef = l.runeDef || (typeof getWeaponRuneDef === 'function' ? getWeaponRuneDef(l.runeId) : null);
        const col = rDef ? rDef.color : '#fb923c';
        const beamC = GradientSpriteCache.getLootBeam(col, true);
        if (beamC) ctx.drawImage(beamC, Math.round(l.x - 9), Math.round(l.y - 135), 18, 135);
        const bobY = Math.round(l.y + Math.sin(this.time * 5.8 + l.x) * 4.5);
        const lx = Math.round(l.x);
        ctx.fillStyle = '#0f172a'; ctx.strokeStyle = col; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(lx, bobY - 16); ctx.lineTo(lx + 15, bobY);
        ctx.lineTo(lx, bobY + 16); ctx.lineTo(lx - 15, bobY);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '900 15px Nunito';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rDef ? rDef.icon : '💎', lx, bobY + 1);
        ctx.textBaseline = 'alphabetic';
        ctx.font = '900 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        const lbl = `✦ ${rDef ? rDef.name : l.runeId}`;
        ctx.strokeText(lbl, lx, bobY - 23);
        ctx.fillStyle = col; ctx.fillText(lbl, lx, bobY - 23);
        continue;
      }
      if (l.kind === 'material' && l.matId) {
        const mDef = l.matDef || (typeof getAnyMaterialDef === 'function' ? getAnyMaterialDef(l.matId) : getBossMaterialDef(l.matId));
        const isMbMat = !!(l.isMiniBossMat || (typeof MINIBOSS_MATERIALS !== 'undefined' && MINIBOSS_MATERIALS[l.matId]));
        const isSpec = !!(typeof SPECIAL_ITEMS !== 'undefined' && SPECIAL_ITEMS[l.matId]);
        const col = mDef ? mDef.color : '#fbbf24';
        const bh = isSpec ? 155 : (mDef && mDef.tier >= 3 ? 115 : 85);
        const bw = isSpec ? 18 : 12;
        const beamC = GradientSpriteCache.getLootBeam(col, true);
        if (beamC) ctx.drawImage(beamC, Math.round(l.x - bw * 0.5), Math.round(l.y - bh), bw, bh);
        const lx = Math.round(l.x);
        const bobY = Math.round(l.y + Math.sin(this.time * 5.5 + l.x) * 4);
        const mSpr = (typeof SpriteMgr !== 'undefined' && SpriteMgr.itemSprites) ? SpriteMgr.itemSprites[l.matId] : null;
        if (mSpr && mSpr.complete && mSpr.naturalWidth > 0) {
          const sz = isSpec ? 34 : 30;
          ctx.drawImage(mSpr, Math.round(lx - sz * 0.5), Math.round(bobY - sz * 0.5), sz, sz);
        } else if (isMbMat && typeof drawMiniBossMaterialIconOnCtx === 'function') {
          ctx.save(); ctx.translate(lx - 16, bobY - 16);
          drawMiniBossMaterialIconOnCtx(ctx, l.matId, 32);
          ctx.restore();
        } else if (typeof drawBossMaterialIconOnCtx === 'function') {
          ctx.save(); ctx.translate(lx - 16, bobY - 16);
          drawBossMaterialIconOnCtx(ctx, l.matId, 32);
          ctx.restore();
        } else {
          ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(lx, bobY, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        if (isSpec && mDef) {
          ctx.textAlign = 'center'; ctx.font = '900 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          ctx.strokeText(`★ ${mDef.name}`, lx, bobY - 24);
          ctx.fillStyle = col; ctx.fillText(`★ ${mDef.name}`, lx, bobY - 24);
        }
        continue;
      }
      const col = RARITIES[l.item.rarity].color;
      const lx = Math.round(l.x);
      const ly = Math.round(l.y + bob5);
      if (l.item.rarity >= 2) {
        const bh = 70 + l.item.rarity * 13;
        const beamC = GradientSpriteCache.getLootBeam(col, false);
        if (beamC) ctx.drawImage(beamC, lx - 5, Math.round(l.y - bh), 10, bh);
      }
      let eqSpr = null;
      if (typeof SpriteMgr !== 'undefined') {
        if (l.item.slot === 'weapon') {
          const wk = l.item.customSprite || (typeof WEAPON_SPRITE_MAP !== 'undefined' && (WEAPON_SPRITE_MAP[l.item.weaponType] || WEAPON_SPRITE_MAP[l.item.subType]));
          if (wk && SpriteMgr.weaponSprites) eqSpr = SpriteMgr.weaponSprites[wk] || null;
        } else if (SpriteMgr.itemSprites) {
          const ik = l.item.slot === 'amulet' ? 'relic' : l.item.slot;
          eqSpr = SpriteMgr.itemSprites[ik] || null;
        }
      }
      if (eqSpr && eqSpr.complete && eqSpr.naturalWidth > 0) {
        const sz = (l.item.redPassive || l.item.uniqueEffect) ? 32 : 28;
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(lx, ly + 2, sz * 0.44, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        const aspect = eqSpr.naturalWidth / Math.max(1, eqSpr.naturalHeight);
        const dw = aspect >= 1 ? sz : Math.max(12, Math.round(sz * aspect));
        const dh = aspect >= 1 ? Math.max(12, Math.round(sz / aspect)) : sz;
        ctx.drawImage(eqSpr, Math.round(lx - dw * 0.5), Math.round(ly - dh * 0.5), dw, dh);
      } else {
        ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(lx, ly, (l.item.redPassive || l.item.uniqueEffect) ? 12 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    ctx.imageSmoothingEnabled = prevLootSmooth;

    const hd = Account.heroes[p.id], wep = hd.equip.weapon;
    const renderList = this._renderList;
    renderList.length = 0;
    const downedTeammates = this._downedTeammates;
    downedTeammates.length = 0;

    let enemiesToDraw = this.enemies;
    let summonsToDraw = this.summons;
    let projsToDraw = this.projs;
    let eProjsToDraw = this.eProjs;
    if (isCliRender) {
      enemiesToDraw = this._drawEnemies; enemiesToDraw.length = 0;
      for (const re of NetInterpolator.getRemoteEnemies().values()) enemiesToDraw.push(re);
      summonsToDraw = this._drawSummons; summonsToDraw.length = 0;
      for (const rs of NetInterpolator.getRemoteSummons().values()) summonsToDraw.push(rs);
      projsToDraw = this._drawProjs; projsToDraw.length = 0;
      eProjsToDraw = this._drawEProjs; eProjsToDraw.length = 0;
      for (const rp of NetInterpolator.getRemoteProjs().values()) {
        if (rp.ownerType === 0) projsToDraw.push(rp);
        else if (rp.ownerType === 1) eProjsToDraw.push(rp);
      }
      for (let pi = 0; pi < this.projs.length; pi++) projsToDraw.push(this.projs[pi]);
    }

    for (let pi = 0; pi < this.props.length; pi++) {
      const pr = this.props[pi];
      if (!isOnScreen(pr.x, pr.y, 160)) continue;
      if (pr.isLoreProp) {
        pr.inRange = !!(this.nearbyInteract && this.nearbyInteract.kind === 'lore_prop' && this.nearbyInteract.prop === pr);
        pr.found = !!(Account.storyProgress && Account.storyProgress.foundProps && Account.storyProgress.foundProps[pr.propId]);
      }
      renderList.push({ y: pr.y, fn: () => drawProp(ctx, pr, this.time) });
    }
    const ch1StepRender = (Account.getCh1Step) ? Account.getCh1Step() : 0;
    const ch1SqRender = (Account.storyProgress && Account.storyProgress.sideQuests) || {};
    const ch1FoundRender = (Account.storyProgress && Account.storyProgress.foundProps) || {};
    const ch1CluesRender = (Account.storyProgress && Account.storyProgress.clues) || {};
    const ch1PzRender = (Account.storyProgress && Account.storyProgress.puzzles) || {};
    const ch1ClueCntRender = Object.keys(ch1CluesRender).filter(k => ch1CluesRender[k]).length;
    for (let ni = 0; ni < this.mapNpcs.length; ni++) {
      const npc = this.mapNpcs[ni];
      if (!isOnScreen(npc.x, npc.y, 160)) continue;
      let marker = null;
      if (npc.id === 'eldrin') marker = Account.hasClaimableStory() ? '?' : (Account.getCurrentStoryQuest() ? '!' : null);
      else if (npc.id === 'knight') marker = (this.rescueState && this.rescueState.rescued && !this.rescueState.talked) ? '?' : '!';
      else if (npc.id === 'shade') marker = '!';
      else if (npc.isStoryNpc) {
        if (npc.id === 'npc_nyx' && ch1StepRender === 0) marker = '!';
        else if (npc.id === 'npc_blacksmith_bach' && (ch1StepRender === 1 || !ch1CluesRender.clue_red_mud_boots)) marker = '!';
        else if (npc.id === 'npc_innkeeper_sau' && !ch1CluesRender.clue_midnight_cart) marker = '!';
        else if (npc.id === 'npc_woodcutter_ba' && ch1StepRender <= 2) marker = '!';
        else if (npc.id === 'npc_refugee_hai' && (ch1StepRender <= 3 || !ch1CluesRender.clue_east_manifest)) marker = '!';
        else if (npc.id === 'npc_lost_knight_ch1' && !(Account.storyProgress && Account.storyProgress.talkedNpcs && Account.storyProgress.talkedNpcs.npc_lost_knight_ch1)) marker = '!';
        else if (npc.id === 'npc_acolyte_mac' && ch1ClueCntRender >= 2 && !ch1PzRender.townInterrogationSolved) marker = '?';
        else if (npc.id === 'npc_guard_tung' && ch1StepRender >= 6 && !ch1SqRender.tungBountyClaimed) marker = '?';
        else if (npc.id === 'npc_herb_girl_may' && (ch1StepRender >= 6 || ch1FoundRender.prop_herb_basket) && !ch1SqRender.mayBasketReturned) marker = '?';
        else if (npc.id === 'npc_baker_minh' && !ch1SqRender.bakerGiftClaimed) marker = '!';
      }
      const inRange = !!(this.nearbyInteract && this.nearbyInteract.kind === 'npc' && this.nearbyInteract.npc === npc);
      const barkTxt = (npc.isStoryNpc && npc.bubbleTimer > 0 && npc.bubble) ? npc.bubble : null;
      renderList.push({
        y: npc.y, fn: () => {
          drawNPCVisual(ctx, npc.id, npc.x, npc.y, this.time, 1, marker, inRange, barkTxt);
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          ctx.strokeText(npc.name, npc.x, npc.y + 40); ctx.fillStyle = inRange ? '#fef08a' : npc.color; ctx.fillText(npc.name, npc.x, npc.y + 40);
        }
      });
    }
    for (let si = 0; si < summonsToDraw.length; si++) {
      const sm = summonsToDraw[si];
      if (isOnScreen(sm.x, sm.y, 160)) renderList.push({ y: sm.y, fn: () => drawMonster(ctx, sm, this.time) });
    }
    for (let ei = 0; ei < enemiesToDraw.length; ei++) {
      const e = enemiesToDraw[ei];
      if (isOnScreen(e.x, e.y, e.isBoss ? 220 : 160)) renderList.push({ y: e.y, fn: () => drawMonster(ctx, e, this.time) });
    }

    const teammates = this._drawTeammates;
    teammates.length = 0;
    if (NetMgr.isHost()) {
      for (const cp of this.coopPlayers.values()) teammates.push(cp);
    } else if (isCliRender) {
      const localId = NetMgr.getLocalId();
      for (const rp of NetInterpolator.getRemotePlayers().values()) {
        if (rp.id !== localId) teammates.push(rp);
      }
    }
    const remoteAvatars = NetMgr.getRemoteAvatars();
    const chatBubbles = NetMgr.getChatBubbles();
    for (let ti = 0; ti < teammates.length; ti++) {
      const tm = teammates[ti];
      if (tm.downed) downedTeammates.push(tm);
      if (!isOnScreen(tm.x, tm.y, 160)) continue;
      const customAv = remoteAvatars.get(tm.id);
      const bubble = chatBubbles.get(tm.id);
      renderList.push({
        y: tm.y, fn: () => {
          const pVisScale = (typeof PLAYER_VISUAL_SCALE !== 'undefined') ? PLAYER_VISUAL_SCALE : 1;
          if (customAv && customAv.complete) {
            const footY = (typeof HERO_FOOT_Y !== 'undefined') ? HERO_FOOT_Y : 22;
            const avH = Math.round(68 * pVisScale);
            const avAsp = (customAv.naturalWidth || 68) / Math.max(1, customAv.naturalHeight || 68);
            const avW = Math.max(12, Math.round(avH * avAsp));
            const shRx = Math.round(Math.max(17 * pVisScale, avW * 0.44));
            const shRy = Math.round(Math.max(6, shRx * 0.34));
            ctx.save(); ctx.translate(Math.round(tm.x), Math.round(tm.y));
            ctx.fillStyle = 'rgba(10, 7, 20, 0.42)';
            ctx.beginPath(); ctx.ellipse(0, footY, shRx, shRy, 0, 0, Math.PI * 2); ctx.fill();
            ctx.scale(tm.facing, 1);
            if (tm.downed) ctx.globalAlpha = 0.55;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(customAv, Math.round(-avW / 2), Math.round(footY - avH), avW, avH);
            ctx.restore();
          } else {
            drawHeroVisual(ctx, tm.heroId, {
              x: tm.x, y: tm.y, time: this.time, moving: tm.moving, facing: tm.facing, dir: tm.dir,
              visualScale: pVisScale,
              swingProgress: tm.swing > 0 ? 1 - tm.swing : 0,
              weaponType: tm.weaponType, weaponRarity: tm.weaponRarity, weaponSprite: tm.weaponSprite,
              iFrame: tm.downed ? 0.2 : tm.iFrame, showWeapon: !tm.downed,
              ragnarShield: (tm.shield || 0) > 0 && tm.heroId === 'ragnar',
              holyShield: (tm.shield || 0) > 0 && tm.heroId !== 'ragnar'
            });
          }
          drawCoopHeroOverlay(ctx, tm.x, tm.y, tm.name, tm.hp, tm.maxHp, tm.downed, tm.downedTimer, tm.reviveProg, bubble, this.time, pVisScale);
        }
      });
    }

    const myBubble = chatBubbles.get(NetMgr.getLocalId());
    renderList.push({
      y: p.y, fn: () => {
        const pVisScale = (typeof PLAYER_VISUAL_SCALE !== 'undefined') ? PLAYER_VISUAL_SCALE : 1;
        if (caps.ghosts && p.ghosts.length > 0) {
          for (let gi = 0; gi < p.ghosts.length; gi++) {
            const g = p.ghosts[gi];
            ctx.save(); ctx.globalAlpha = clamp(g.life * 2.1, 0, 0.45);
            drawHeroVisual(ctx, p.id, { x: g.x, y: g.y, time: this.time, moving: true, facing: g.facing, dir: g.dir, visualScale: pVisScale, showWeapon: false });
            ctx.restore();
          }
        }
        drawHeroVisual(ctx, p.id, {
          x: p.x, y: p.y, time: this.time, moving: p.moving, facing: p.facing, dir: p.dir,
          visualScale: pVisScale,
          swingProgress: p.swing > 0 ? 1 - p.swing : 0,
          weaponType: hd.stats.weaponType, weaponRarity: wep ? wep.rarity : 0,
          weaponSprite: wep ? wep.customSprite : null,
          iFrame: p.downed ? 0.2 : p.iFrame, hitFlash: p.hitFlash, showWeapon: !p.downed,
          fever: p.combo >= 25, mist: p.buffs.mist > 0,
          ragnarShield: p.buffs.ragnarShield > 0 && p.shield > 0,
          holyShield: (p.shield || 0) > 0 && !(p.buffs.ragnarShield > 0),
          bloodThirst: p.buffs.bloodThirst > 0,
          dragonSoul: p.buffs.dragonSoul > 0,
          necroEmpowered: p.buffs.necroEmpowered > 0,
          rooted: (p.rooted || 0) > 0,
          slowed: (p.slowed || 0) > 0
        });
        if (p.downed || myBubble) {
          drawCoopHeroOverlay(ctx, p.x, p.y, NetMgr.getLocalName() || getHeroDef(p.id).name, p.hp, hd.stats.maxHp, p.downed, p.downedTimer, p.reviveProg, myBubble, this.time, pVisScale);
        }
      }
    });
    if (m.isHub && hubInCity && m.waystone && isOnScreen(m.waystone.x, m.waystone.y, 160)) {
      renderList.push({ y: m.waystone.y + 18, fn: () => drawWaystone(ctx, m.waystone.x, m.waystone.y, this.time) });
    }
    if (m.returnPortal && isOnScreen(m.returnPortal.x, m.returnPortal.y, 160)) {
      const rpLabel = m.isDomain ? '🚪 Bước Ra Cổng (Về Mê Cung) [F]' : '🏛️ Cổng Về Thành Phố';
      renderList.push({ y: m.returnPortal.y + 12, fn: () => drawPortal(ctx, m.returnPortal.x, m.returnPortal.y, rpLabel, true, '#38bdf8', this.time) });
    }
    if (m.nextPortal && hubInCity && isOnScreen(m.nextPortal.x, m.nextPortal.y, 160)) {
      const bossDead = m.isHub || !!(Account.defeatedBossMaps && Account.defeatedBossMaps[m.id]) || !!(this.dungeonState && this.dungeonState.bossRitualState === 'defeated');
      const unl = bossDead && Account.isMapUnlocked(m.nextPortal.targetMapId);
      const lockMsg = unl ? '' : `Hạ gục ${m.bossName} để mở khóa`;
      renderList.push({ y: m.nextPortal.y + 12, fn: () => drawPortal(ctx, m.nextPortal.x, m.nextPortal.y, m.nextPortal.label, unl, '#fbbf24', this.time, lockMsg) });
    }
    const riftOpen = (this.riftState && this.riftState.nextPortalOpen) || (cRiftView && cRiftView.nextPortalOpen);
    if (riftOpen && isOnScreen(1200, 1200, 160)) {
      const flNum = (this.riftState && this.riftState.floor) || (cRiftView ? cRiftView.floor : 1);
      renderList.push({ y: 1200 + 12, fn: () => drawPortal(ctx, 1200, 1200, `🌀 Sang Tầng ${flNum + 1} [F]`, true, '#38bdf8', this.time) });
    }
    if (typeof collectSpecialEventRenderables === 'function') {
      collectSpecialEventRenderables(ctx, this, renderList, this.time);
      if (cEvGameObj) collectSpecialEventRenderables(ctx, cEvGameObj, renderList, this.time);
    }

    if (m.isHub && typeof CityHousingRenderer !== 'undefined') {
      CityHousingRenderer.collectRenderables(ctx, this, renderList, viewRect, this.time);
    }
    if (this.dungeon && typeof collectDungeonRenderables === 'function') {
      collectDungeonRenderables(ctx, this, renderList, viewRect, this.time);
    }
    renderList.sort((a, b) => a.y - b.y);
    for (let ri = 0; ri < renderList.length; ri++) renderList[ri].fn();

    if (m.isHub && typeof CityHousingRenderer !== 'undefined') {
      CityHousingRenderer.drawOverlay(ctx, this, viewRect, this.time);
    }
    if (this.dungeon && typeof drawDungeonForeground === 'function') {
      drawDungeonForeground(ctx, this, this.time);
    }

    const activeStoryTgt = (typeof drawStoryWayfinding === 'function') ? drawStoryWayfinding(ctx, this, this.time) : null;

    if (!m.isHub && m.bossPos && !(activeStoryTgt && (activeStoryTgt.type === 'ritual' || activeStoryTgt.type === 'combat')) && distSq(p.x, p.y, m.bossPos.x, m.bossPos.y) > 260 * 260) {
      const ba = Math.atan2(m.bossPos.y - p.y, m.bossPos.x - p.x);
      if (m.id === 2 && this.ch2GuideTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]);
        ctx.globalAlpha = 0.72 + Math.sin(this.time * 8) * 0.22;
        ctx.beginPath(); ctx.moveTo(p.x + Math.cos(ba) * 44, p.y + Math.sin(ba) * 44);
        ctx.lineTo(p.x + Math.cos(ba) * 260, p.y + Math.sin(ba) * 260); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.save(); ctx.translate(p.x + Math.cos(ba) * 66, p.y + Math.sin(ba) * 66); ctx.rotate(ba);
      ctx.fillStyle = (m.id === 2 && this.ch2GuideTimer > 0) ? '#4ade80' : '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Artifact Domain Reward Ancient Tree / Chest (20 Resin) — ZERO shadowBlur!
    if (m.isDomain && this.domainState && this.domainState.cleared && this.domainState.rewardTree) {
      const rt = this.domainState.rewardTree;
      if (isOnScreen(rt.x, rt.y, 160)) {
        const pulse = 0.88 + Math.sin(this.time * 4.2) * 0.12;
        const domCol = this.domainState.color || '#c084fc';
        ctx.save();
        ctx.translate(rt.x, rt.y);
        // Glowing ground arcane pedestal (layered solid rings, zero shadowBlur)
        ctx.fillStyle = domCol + '28';
        ctx.beginPath(); ctx.ellipse(0, 14, 72 * pulse, 34 * pulse, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 14, 54, 24, 0, 0, Math.PI * 2); ctx.stroke();
        // Ancient Crystal Tree Trunk
        ctx.fillStyle = '#4c1d95'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-18, 18); ctx.quadraticCurveTo(-12, -16, -24, -46);
        ctx.lineTo(24, -46); ctx.quadraticCurveTo(12, -16, 18, 18);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Canopy Crystals
        const crowns = [[-26, -54, 24], [26, -54, 24], [0, -72, 30]];
        for (const [cx, cy, cr] of crowns) {
          ctx.fillStyle = this.domainState.claimed ? '#64748b' : domCol;
          ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(cx - 5, cy - 6, cr * 0.28, 0, Math.PI * 2); ctx.fill();
        }
        // Floating Golden Relic Core
        const bob = Math.sin(this.time * 4) * 5;
        ctx.fillStyle = this.domainState.claimed ? '#94a3b8' : '#facc15';
        ctx.beginPath(); ctx.moveTo(0, -34 + bob); ctx.lineTo(13, -18 + bob); ctx.lineTo(0, -2 + bob); ctx.lineTo(-13, -18 + bob); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Crisp Label
        ctx.font = '900 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
        const tLbl = this.domainState.claimed
          ? '🌳 Đã Nhận Thưởng [F: Đánh Lại]'
          : `🌳 Cây Cổ Thụ Thưởng (${DOMAIN_RESIN_COST} Nhựa) [F]`;
        ctx.strokeText(tLbl, 0, -110);
        ctx.fillStyle = this.domainState.claimed ? '#cbd5e1' : '#fde047';
        ctx.fillText(tLbl, 0, -110);
        ctx.restore();
      }
    }

    // Pass 1B ('source-over'): Non-additive projectiles, enemy projectiles & solid hitVfx (zero save/restore!)
    drawOpaquePostEntitiesPass(ctx, projsToDraw, eProjsToDraw, Pools.hitVfxList, this.time, cam);

    // ==================== PASS 2 ('lighter'): SINGLE BATCHED ADDITIVE VFX PASS ====================
    drawAdditiveBatchPass(ctx, zonesToDraw, this.beams, this.slashArcs, projsToDraw, eProjsToDraw, Pools.hitVfxList, this.time, cam);
    AdditiveBatch.end();

    // Layer 4: Ultra-light Viewport-Local Ambient Micro-Life (max 20 static recycled objects, zero GC/blur!)
    if (typeof AmbientMicroLife !== 'undefined') {
      AmbientMicroLife.updateAndDraw(ctx, m, this.hubSubZone || 'city', viewRect, this.time, !!this.lowPerfThrottle);
    }

    // Particles (frustum culled at 160px, zero save/restore, skips redundant fillStyle sets!)
    let lastPtCol = null;
    for (let i = 0; i < Pools.particles.length; i++) {
      const pt = Pools.particles[i];
      if (!isOnScreen(pt.x, pt.y, 160)) continue;
      const a = pt.life / pt.maxLife;
      ctx.globalAlpha = a < 0 ? 0 : a > 1 ? 1 : a;
      if (pt.color !== lastPtCol) { ctx.fillStyle = pt.color; lastPtCol = pt.color; }
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }

    // Floating Damage Numbers (batched: max 2 ctx.font sets/frame, zero strokeText on Low/Medium or lowPerfThrottle)
    if (Pools.floats.length > 0 && typeof drawFloatingDamageNumbers === 'function') {
      drawFloatingDamageNumbers(ctx, Pools.floats, caps, !!this.lowPerfThrottle);
    }
    ctx.globalAlpha = 1;

    // Restore screen-space DPR transform
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    _camView.active = false;

    if (downedTeammates.length > 0) drawOffscreenDownedArrows(ctx, camX, camY, w, h, downedTeammates, this.time);
    if (this.dungeon && this.dungeonState && typeof drawOffscreenLockdownArrows === 'function') {
      const ds = this.dungeonState;
      const lockMobs = this._lockMobs;
      lockMobs.length = 0;
      for (const rmIdStr in ds.lockedRooms) {
        if (!ds.lockedRooms[rmIdStr]) continue;
        const rmId = Number(rmIdStr), rm = this.dungeon.rooms[rmId];
        if (isCliRender) {
          for (let ei = 0; ei < enemiesToDraw.length; ei++) {
            const em = enemiesToDraw[ei];
            if (rm && DungeonGen.isPointInsideRect(em.x, em.y, rm, 32)) lockMobs.push(em);
          }
        } else {
          for (let ei = 0; ei < this.enemies.length; ei++) {
            const em = this.enemies[ei];
            if (em.ownerRoomId === rmId && em.hp > 0) lockMobs.push(em);
          }
        }
      }
      if (lockMobs.length > 0) drawOffscreenLockdownArrows(ctx, this.camX, this.camY, w, h, zm, lockMobs, this.time);
    }
    if (!(m.isHub && this.hubSubZone === 'house') && !this.lowPerfThrottle && (!caps || caps.weatherScale > 0)) {
      drawWeatherScreen(ctx, m, this.weatherPts, w, h);
    }

    const isBloodMoonNow = (this.activeEvent && this.activeEvent.type === 'bloodmoon') || (cEvView && cEvView.k === 'bloodmoon');
    const isSandstormBlind = (p.sandstormBlind || 0) > 0 && (p.sandstormImmune || 0) <= 0;
    const isStalkerDark = !!(this.isStalkerDarknessActive && this.isStalkerDarknessActive());
    if (isBloodMoonNow || isSandstormBlind || isStalkerDark) {
      const px = w / 2 + (p.x - this.camX) * zm, py = h / 2 + (p.y - this.camY) * zm;
      if (isBloodMoonNow) this.drawScreenVisionMask(ctx, w, h, px, py, 360 * zm, GradientSpriteCache.getBloodMoonMask(), 'rgba(18, 4, 12, 0.94)');
      if (isSandstormBlind) this.drawScreenVisionMask(ctx, w, h, px, py, 250 * zm, GradientSpriteCache.getSandstormBlindMask(), 'rgba(26, 17, 6, 0.93)');
      if (isStalkerDark) this.drawScreenVisionMask(ctx, w, h, px, py, 235 * zm, GradientSpriteCache.getStalkerDarknessMask(), 'rgba(8, 5, 16, 0.94)');
    }

    // Throttle Minimap redraw to 10Hz (every 100ms) instead of 60Hz!
    if (this._minimapLastTime === undefined || this._minimapLastTime < 0 || this.time - this._minimapLastTime >= 0.1) {
      this._minimapLastTime = this.time;
      this.renderMinimap();
    }
  },

  drawScreenVisionMask(ctx, w, h, px, py, rad, maskCanvas, outerFill) {
    if (!maskCanvas) return;
    const x0 = px - rad, y0 = py - rad, x1 = px + rad, y1 = py + rad;
    ctx.fillStyle = outerFill;
    if (y0 > 0) ctx.fillRect(0, 0, w, y0);
    if (y1 < h) ctx.fillRect(0, y1, w, h - y1);
    const midY = Math.max(0, y0), midH = Math.max(0, Math.min(h, y1) - midY);
    if (x0 > 0 && midH > 0) ctx.fillRect(0, midY, x0, midH);
    if (x1 < w && midH > 0) ctx.fillRect(x1, midY, w - x1, midH);
    ctx.drawImage(maskCanvas, x0, y0, rad * 2, rad * 2);
  },

  renderMinimap() {
    const mc = this.mCtx, m = this.currentMap;
    if (m && m.isHub && typeof CityHousingRenderer !== 'undefined') {
      CityHousingRenderer.drawHubMinimap(mc, this);
      return;
    }
    if (this.dungeon && typeof drawDungeonMinimap === 'function') {
      drawDungeonMinimap(mc, this);
      return;
    }
    const sx = 144 / m.w, sy = 144 / m.h;
    mc.fillStyle = '#0d0a17'; mc.fillRect(0, 0, 144, 144);
    mc.fillStyle = m.ground; mc.fillRect(m.border * sx, m.border * sy, (m.w - m.border * 2) * sx, (m.h - m.border * 2) * sy);
    if (m.returnPortal) { mc.fillStyle = '#38bdf8'; mc.fillRect(m.returnPortal.x * sx - 3, m.returnPortal.y * sy - 3, 6, 6); }
    if (m.nextPortal) { mc.fillStyle = Account.isMapUnlocked(m.nextPortal.targetMapId) ? '#fbbf24' : '#ef4444'; mc.fillRect(m.nextPortal.x * sx - 3.5, m.nextPortal.y * sy - 3.5, 7, 7); }
    if (m.bossPos) { mc.fillStyle = '#ef4444'; mc.beginPath(); mc.arc(m.bossPos.x * sx, m.bossPos.y * sy, 4, 0, Math.PI * 2); mc.fill(); }
    if (this.monolith && !this.monolith.done) { mc.fillStyle = '#c084fc'; mc.fillRect(this.monolith.x * sx - 2.5, this.monolith.y * sy - 2.5, 5, 5); }
    if (this.devilShrine && !this.devilShrine.used) { mc.fillStyle = '#f43f5e'; mc.fillRect(this.devilShrine.x * sx - 2.5, this.devilShrine.y * sy - 2.5, 5, 5); }
    if (m.isRift) {
      const mIter = NetMgr.isClient() ? NetInterpolator.getRemoteEnemies().values() : this.enemies;
      for (const e of mIter) {
        mc.fillStyle = e.isBoss ? '#ef4444' : '#fb7185';
        mc.fillRect(e.x * sx - 2, e.y * sy - 2, e.isBoss ? 5 : 3.5, e.isBoss ? 5 : 3.5);
      }
    } else {
      const mIter = NetMgr.isClient() ? NetInterpolator.getRemoteEnemies().values() : this.enemies;
      for (const e of mIter) {
        if (!e || !e.isBoss || e.hp <= 0) continue;
        mc.fillStyle = '#ef4444';
        mc.beginPath(); mc.arc(e.x * sx, e.y * sy, 4.5, 0, Math.PI * 2); mc.fill();
        mc.strokeStyle = '#fecaca'; mc.lineWidth = 1.2; mc.stroke();
      }
    }
    for (const npc of this.mapNpcs) { mc.fillStyle = npc.color; mc.fillRect(npc.x * sx - 2.5, npc.y * sy - 2.5, 5, 5); }
    if (NetMgr.isCoop()) {
      const localId = NetMgr.getLocalId();
      const matesIter = NetMgr.isHost() ? this.coopPlayers.values() : NetInterpolator.getRemotePlayers().values();
      for (const tm of matesIter) {
        if (!NetMgr.isHost() && tm.id === localId) continue;
        mc.fillStyle = tm.downed ? '#f43f5e' : '#22d3ee';
        mc.beginPath(); mc.arc(tm.x * sx, tm.y * sy, 3.5, 0, Math.PI * 2); mc.fill();
      }
    }
    if (typeof drawMinimapStoryDot === 'function') drawMinimapStoryDot(mc, this, sx, sy);
    mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(this.p.x * sx, this.p.y * sy, 3.5, 0, Math.PI * 2); mc.fill();
  },

  /* ==================== 5-POTION ALCHEMY BUFF TICKER ==================== */
  tickAlchemyBuffs(dt, isClient = false) {
    if (!Account.alchemyBuffs) return;
    const ab = Account.alchemyBuffs;
    let statDirty = false;
    const labels = {
      patk: '⚔️ Thuốc Cuồng Chiến (+20% Công VL)',
      matk: '🔮 Thuốc Thức Tỉnh Ma Lực (+20% ST Kỹ Năng)',
      aspd: '⚡ Thuốc Thần Tốc (+20% Tốc Đánh)',
      greed: '🪙 Bùa Tham Lam Goblin (+40% Vàng & +25% Rơi Đồ)',
      hydraVenom: '🐍 Túi Nọc Mãng Xà (+Độc Đòn Đánh & -50% ST Độc Môi Trường)',
      scorpionCarapace: '🛡️ Giáp Xác Bọ Cạp (+25% Thủ & Phản Độc)',
      mirageCloak: '🌀 Áo Choàng Ảo Ảnh (+20% Tốc chạy & +15% Né)'
    };
    for (const k of ['patk', 'matk', 'aspd', 'greed', 'hydraVenom', 'scorpionCarapace', 'mirageCloak']) {
      if ((ab[k] || 0) > 0) {
        ab[k] -= dt;
        if (ab[k] <= 0) {
          ab[k] = 0;
          if (k !== 'greed' && k !== 'hydraVenom') statDirty = true;
          if (typeof UI !== 'undefined' && UI.toast) UI.toast(`${labels[k]} đã hết hiệu lực.`, 'text-slate-300');
        }
      }
    }
    if (statDirty && this.p) {
      Account.computeHeroStats(this.p.id);
      if (isClient && NetMgr.syncMyProfile) NetMgr.syncMyProfile();
    }
  },

  /* ==================== SLIME KING SPLITTING ORB HELPER ==================== */
  splitSlimeOrb(ep) {
    if (!ep) return;
    Pools.spawnHitVfx('fx_hit_crit', ep.x, ep.y, 68, 0.20, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.45, scaleTo: 0.65, color: '#fde047' });
    // Exact 45° / 135° / 225° / 315° diagonal split droplets (speed=300, vfxScale=0.6)
    const diagAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (let di = 0; di < diagAngles.length; di++) {
      const da = diagAngles[di];
      this.addEProj(Pools.allocEProj(
        ep.x, ep.y, Math.cos(da) * 300, Math.sin(da) * 300,
        8, 1.85, Math.max(6, Math.round((ep.dmg || 24) * 0.72)), '#facc15', 'boss_proj_slime',
        { vfxScale: 0.6, additive: true }
      ));
    }
  },

  /* ==================== CH.I MINI-BOSS: THỦ LĨNH GOBLIN BẠO CHÚA (3-SKILL ACTIVE AI) ==================== */
  updateGoblinWarlordAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const enraged = hpPct < 0.60;
    const prevPhase = e.phase || 1;
    e.phase = enraged ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 9);
      Pools.spawnFloat(e.x, e.y - 54, '🔥 BẠO CHÚA CUỒNG NỘ!', '#fb923c', 18, 1.1, true);
      UI.toast('🔥 Thủ Lĩnh Goblin Bạo Chúa nổi điên (<60% HP): Húc Khiên Kép 180° & 7 Bom Vàng!', 'text-orange-300');
    }

    if (e.chargeGhosts && e.chargeGhosts.length > 0) Pools.updateGhosts(e.chargeGhosts, dt);
    e.shieldRushing = false;
    const activeActors = this.getActiveActors();
    const campRm = (this.dungeon && this.dungeon.goblinCamp) ? this.dungeon.goblinCamp.room : null;
    const restCd = enraged ? 1.0 : 1.4;

    if (e.wlState) {
      const st = e.wlState;
      st.t += dt;

      // Dramatic Intro Leap from Commander Tent
      if (st.kind === 'intro_leap') {
        const u = clamp(st.t / st.dur, 0, 1);
        e.x = st.sx + (st.tx - st.sx) * u;
        e.y = st.sy + (st.ty - st.sy) * u;
        e.airHeight = Math.sin(u * Math.PI) * 95;
        if (u >= 1) {
          e.airHeight = 0;
          Pools.spawnHitVfx('zone_quake_crack', e.x, e.y, 165, 0.42, { additive: false, scaleFrom: 0.65, scaleTo: 1.08, scaleY: 0.72, color: '#fb923c' });
          this.shake = Math.max(this.shake, 7);
          e.wlState = null;
          e.atkCd = 0.75;
        }
        return true;
      }

      // SKILL 1 — Liên Hoàn Bổ Chùy & Xoáy Đá (2-Beat Dash Force)
      if (st.kind === 'slam_spin') {
        if (st.stage === 0) {
          // Beat 1: Quick half-step forward + wait 0.42s cone smash
          if (st.t <= 0.14) {
            const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(st.angle) * 380 * dt, e.y + Math.sin(st.angle) * 380 * dt, e.r);
            e.x = moved.x; e.y = moved.y;
          }
          const wd = st.windupDur || 0.42;
          if (st.t >= wd) {
            if (st.fanOnly) {
              e.wlState = null;
              e.atkCd = restCd;
              return true;
            }
            st.stage = 1;
            st.t = 0;
          }
        } else if (st.stage === 1) {
          // Beat 2 (after 0.25s): Immediate 360° Spin (R=185px) + Knockback + 6 Stone Shards (speed=360)!
          if (st.t >= 0.25) {
            const spinR = 185;
            this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: spinR, life: 0.30, maxLife: 0.30, color: '#fb923c', full: true, vfxKey: 'slash_fire_axe' });
            Pools.spawnHitVfx('zone_quake_crack', e.x, e.y, 210, 0.45, { additive: false, scaleFrom: 0.72, scaleTo: 1.12, scaleY: 0.72, color: '#fb923c' });
            Pools.spawnHitVfx('fx_hit_slash', e.x, e.y, 150, 0.24, { angle: rand(0, 6.28), additive: true, scaleFrom: 0.7, scaleTo: 1.25, color: '#fde047' });
            this.shake = Math.max(this.shake, 7.5);
            SFX.play('boss');
            for (let ai = 0; ai < activeActors.length; ai++) {
              const act = activeActors[ai];
              if (!act || act.downed) continue;
              const sr = spinR + (act.r || 18);
              if (distSq(act.x, act.y, e.x, e.y) <= sr * sr) {
                this.damageActor(act, this.getEnemyEffAtk(e) * 1.35);
                const ka = Math.atan2(act.y - e.y, act.x - e.x);
                this.moveActorClamped(act, act.x + Math.cos(ka) * 95, act.y + Math.sin(ka) * 95);
              }
            }
            for (let k = 0; k < 6; k++) {
              const sa = (Math.PI * 2 / 6) * k + st.angle;
              this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(sa) * 360, Math.sin(sa) * 360, 9.5, 1.9, this.getEnemyEffAtk(e) * 0.95, '#d6d3d1', 'boss_proj_bone'));
            }
            e.wlState = null;
            e.atkCd = restCd;
          }
        }
        return true;
      }

      // SKILL 2 — Húc Khiên Đột Kích Kép (Double Shield Rush, speed=780, 420px lane + 180° 2nd rush <60% HP!)
      if (st.kind === 'shield_rush') {
        if (st.stage === 'windup') {
          if (st.t >= st.windupDur) {
            st.stage = 'dash';
            st.t = 0;
            st.traveled = 0;
            st.hitIds = new Set();
            SFX.play('skill');
          }
          return true;
        }
        if (st.stage === 'dash') {
          e.shieldRushing = true;
          e.rushAngle = st.angle;
          const step = 780 * dt;
          const prevX = e.x, prevY = e.y;
          const nx = e.x + Math.cos(st.angle) * step;
          const ny = e.y + Math.sin(st.angle) * step;
          const moved = this.moveEntityInWorld(e.x, e.y, nx, ny, e.r);
          e.x = moved.x; e.y = moved.y;
          if (campRm) {
            e.x = clamp(e.x, campRm.x + e.r + 24, campRm.x + campRm.w - e.r - 24);
            e.y = clamp(e.y, campRm.y + e.r + 24, campRm.y + campRm.h - e.r - 24);
          }
          const actualStep = dist(prevX, prevY, e.x, e.y);
          st.traveled += actualStep;
          if (!e.chargeGhosts) e.chargeGhosts = [];
          if (Math.random() < dt * 28) Pools.spawnGhost(e.chargeGhosts, prevX, prevY, e.facing, 0.24);

          let hitTarget = false;
          for (let ai = 0; ai < activeActors.length; ai++) {
            const act = activeActors[ai];
            if (!act || act.downed) continue;
            const aid = this.getActorId(act);
            if (st.hitIds.has(aid)) continue;
            const hr = e.r + (act.r || 18) + 12;
            if (distSq(act.x, act.y, e.x, e.y) <= hr * hr) {
              st.hitIds.add(aid);
              hitTarget = true;
              this.damageActor(act, this.getEnemyEffAtk(e) * 1.65);
              act.stunned = Math.max(act.stunned || 0, 0.8);
              const ka = st.angle;
              this.moveActorClamped(act, act.x + Math.cos(ka) * 115, act.y + Math.sin(ka) * 115);
              if (act === this.p) Pools.spawnFloat(act.x, act.y - 46, '💫 HÚC KHIÊN! CHOÁNG 0.8s!', '#fb923c', 15, 0.9, true);
              Pools.spawnHitVfx('fx_hit_crit', act.x, act.y, 128, 0.24, { angle: st.angle, additive: true, scaleFrom: 0.6, scaleTo: 1.25, color: '#fde047' });
              this.shake = Math.max(this.shake, 8);
              SFX.play('boss');
            }
          }
          const wallHit = actualStep < step * 0.42;
          if (wallHit) {
            Pools.spawnHitVfx('fx_hit_crit', e.x + Math.cos(st.angle) * e.r, e.y + Math.sin(st.angle) * e.r, 115, 0.24, { additive: true, scaleFrom: 0.6, scaleTo: 1.2, color: '#fb923c' });
            this.shake = Math.max(this.shake, 6);
          }
          if (st.traveled >= (st.maxDist || 420) || wallHit || hitTarget || st.t >= 0.65) {
            if (st.rushNum === 1 && enraged) {
              // <60% HP: Screeching brake 0.28s -> 180° reversal -> lock player -> Rush 2!
              st.stage = 'brake';
              st.t = 0;
              Pools.spawnFloat(e.x, e.y - 48, '⚡ PHANH GẤP — HÚC KÉP!', '#fde047', 14, 0.6, true);
              for (let k = 0; k < 6; k++) Pools.spawnParticle(e.x, e.y + 18, rand(-90, 90), rand(-50, 30), 0.25, '#e2e8f0', 4);
            } else {
              e.wlState = null;
              e.atkCd = restCd;
            }
          }
          return true;
        }
        if (st.stage === 'brake') {
          if (st.t >= 0.28) {
            const lead2 = this.leadPos(tp, 0.25);
            const ang2 = Math.atan2(lead2.y - e.y, lead2.x - e.x);
            e.facing = Math.cos(ang2) >= 0 ? 1 : -1;
            st.rushNum = 2;
            st.angle = ang2;
            st.stage = 'windup';
            st.windupDur = 0.26;
            st.t = 0;
            this.telegraphs.push({ shape: 'line', visualOnly: true, x: e.x, y: e.y, angle: ang2, len: 420, width: 64, r: 420, t: 0, dur: 0.26, dmg: 0 });
          }
          return true;
        }
      }

      // SKILL 3 — Pháo Kích Bom Vàng Vây Góc (5 Bombs / 7 Bombs <60% HP + 2 Archers <55% HP)
      if (st.kind === 'gold_bombs') {
        if (st.t >= 0.32 && !st.fired) {
          st.fired = true;
          const total = enraged ? 7 : 5;
          const leadSteps = [0.35, 0.55, 0.72];
          const runAng = ((tp.vx || 0) * (tp.vx || 0) + (tp.vy || 0) * (tp.vy || 0)) > 625 ? Math.atan2(tp.vy, tp.vx) : Math.atan2(tp.y - e.y, tp.x - e.x);
          const clampCamp = (bx, by) => campRm
            ? { x: clamp(bx, campRm.x + 64, campRm.x + campRm.w - 64), y: clamp(by, campRm.y + 64, campRm.y + campRm.h - 64) }
            : { x: bx, y: by };
          // 3 bombs straight onto player lead trajectory
          for (let bi = 0; bi < 3; bi++) {
            const lp = this.leadPos(tp, leadSteps[bi]);
            const pt = clampCamp(lp.x + rand(-24, 24), lp.y + rand(-24, 24));
            this.telegraphs.push({
              shape: 'bomb', fromX: e.x, fromY: e.y - 26, x: pt.x, y: pt.y,
              r: 85, t: 0, dur: 0.55 + bi * 0.08, dmg: this.getEnemyEffAtk(e) * 1.35, spawnFirePatch: true
            });
          }
          // Remaining 2 (or 4) bombs spread in retreat-blocking arc around/behind player!
          const remBombs = total - 3;
          const backAng = runAng + Math.PI;
          for (let ri = 0; ri < remBombs; ri++) {
            const spread = remBombs === 1 ? 0 : ((ri / (remBombs - 1)) - 0.5) * 2.1;
            const ba = backAng + spread;
            const pt = clampCamp(tp.x + Math.cos(ba) * 145, tp.y + Math.sin(ba) * 145);
            this.telegraphs.push({
              shape: 'bomb', fromX: e.x, fromY: e.y - 26, x: pt.x, y: pt.y,
              r: 85, t: 0, dur: 0.60 + ri * 0.07, dmg: this.getEnemyEffAtk(e) * 1.35, spawnFirePatch: true
            });
          }
          SFX.play('skill');
          // <55% HP: summon 2 Goblin Archers firing lead-predicted arrows (cap 3 alive)
          if (hpPct < 0.55) {
            const aliveArchers = this.countAliveMobsByType('goblin_archer');
            if (aliveArchers < 3) {
              const wtM = Math.pow(1.48, Account.worldTier - 1);
              const coopScale = this.getCoopScaling();
              for (let ai = 0; ai < 2; ai++) {
                const ang = (ai === 0 ? -0.9 : 0.9) + Math.atan2(tp.y - e.y, tp.x - e.x);
                const sp = clampCamp(e.x + Math.cos(ang) * 135, e.y + Math.sin(ang) * 135);
                const arch = this.createMonster('goblin_archer', Math.max(1, e.level - 2), sp.x, sp.y, {
                  mapId: m.id, ownerRoomId: e.ownerRoomId, roomGuard: true, wtM, coopScale
                });
                arch.leadAim = true;
                this.enemies.push(arch);
              }
              Pools.spawnFloat(e.x, e.y - 52, '🏹 TRIỆU HỒI GOBLIN CUNG!', '#fbbf24', 14, 0.9, true);
            }
          }
        }
        if (st.t >= 0.58) {
          e.wlState = null;
          e.atkCd = restCd;
        }
        return true;
      }
    }

    // Idle / chase between skills
    e.atkCd -= dt;
    // Floor 1 Sub-Boss (Thủ Lĩnh Chiến Trống): (1) Drum Summon 2 Goblins (12s CD), (2) 0.7s red fan axe cleave, (3) Short ram!
    if (e.isFloorSubBoss || e.bossId === 'boss_ch1_f1_goblin_warlord') {
      e.drumSummonCd = Math.max(0, (e.drumSummonCd ?? 3.5) - dt);
      if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 760 * 760) {
        if (e.drumSummonCd <= 0 && this.countAliveMobsByType('goblin_club') + this.countAliveMobsByType('goblin_archer') < 4) {
          e.drumSummonCd = 12.0;
          const wtM = Math.pow(1.48, Account.worldTier - 1);
          const coopScale = this.getCoopScaling();
          const baseAng = Math.atan2(tp.y - e.y, tp.x - e.x);
          const types = ['goblin_club', 'goblin_archer'];
          for (let si = 0; si < 2; si++) {
            const sa = baseAng + (si === 0 ? -0.95 : 0.95);
            const rawX = e.x + Math.cos(sa) * 115, rawY = e.y + Math.sin(sa) * 115;
            const sp = (this.dungeon && typeof DungeonGen !== 'undefined')
              ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 18, this.dungeon.bossRoom, { clearance: 18 })
              : { x: rawX, y: rawY };
            this.enemies.push(this.createMonster(types[si], Math.max(1, e.level - 2), sp.x, sp.y, {
              mapId: m.id, ownerRoomId: e.ownerRoomId, roomGuard: true, wtM, coopScale
            }));
          }
          SFX.play('boss');
          Pools.spawnFloat(e.x, e.y - 54, '🥁 GÕ TRỐNG TRIỆU HỒI 2 GOBLIN!', '#fbbf24', 15, 0.95, true);
          e.atkCd = 1.25;
          return true;
        }
        const f1Idx = (e.pat || 0) % 2;
        e.pat = (e.pat || 0) + 1;
        if (f1Idx === 0) {
          // Skill 2: Chém rìu hình quạt phía trước (vùng báo đỏ pixel 0.7s trước khi chém!)
          const lp = this.leadPos(tp, 0.25);
          const ang = Math.atan2(lp.y - e.y, lp.x - e.x);
          e.facing = Math.cos(ang) >= 0 ? 1 : -1;
          e.wlState = { kind: 'slam_spin', stage: 0, t: 0, angle: ang, fanOnly: true, windupDur: 0.70 };
          this.telegraphs.push({
            shape: 'cone', x: e.x + Math.cos(ang) * 20, y: e.y + Math.sin(ang) * 20,
            angle: ang, arc: (120 * Math.PI) / 180, r: 175, t: 0, dur: 0.70,
            dmg: this.getEnemyEffAtk(e) * 1.50, stunDur: 0.5, vfxOnHit: 'warlord_mace'
          });
          Pools.spawnFloat(e.x, e.y - 52, '🪓 CHÉM RÌU HÌNH QUẠT!', '#ef4444', 14, 0.8, true);
        } else {
          // Skill 3: Lao húc ngắn (250px)
          const lp = this.leadPos(tp, 0.22);
          const ang = Math.atan2(lp.y - e.y, lp.x - e.x);
          e.facing = Math.cos(ang) >= 0 ? 1 : -1;
          e.wlState = { kind: 'shield_rush', stage: 'windup', windupDur: 0.42, rushNum: 2, maxDist: 250, t: 0, angle: ang, traveled: 0 };
          this.telegraphs.push({
            shape: 'line', visualOnly: true, x: e.x, y: e.y, angle: ang, len: 250, width: 58, r: 250, t: 0, dur: 0.42, dmg: 0
          });
          Pools.spawnFloat(e.x, e.y - 52, '🐂 LAO HÚC NGẮN!', '#f87171', 14, 0.8, true);
        }
        return true;
      }
      return false;
    }
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 740 * 740) {
      const skillIdx = (e.pat || 0) % 3;
      e.pat = (e.pat || 0) + 1;
      if (skillIdx === 0) {
        // Skill 1: Liên Hoàn Bổ Chùy & Xoáy Đá
        const lp = this.leadPos(tp, 0.35);
        const ang = Math.atan2(lp.y - e.y, lp.x - e.x);
        e.facing = Math.cos(ang) >= 0 ? 1 : -1;
        e.wlState = { kind: 'slam_spin', stage: 0, t: 0, angle: ang };
        this.telegraphs.push({
          shape: 'cone', x: e.x + Math.cos(ang) * 28, y: e.y + Math.sin(ang) * 28,
          angle: ang, arc: (130 * Math.PI) / 180, r: 165, t: 0, dur: 0.42,
          dmg: this.getEnemyEffAtk(e) * 1.45, stunDur: 0.6, vfxOnHit: 'warlord_mace'
        });
        Pools.spawnFloat(e.x, e.y - 48, '🪓 BỔ CHÙY & XOÁY ĐÁ!', '#fb923c', 14, 0.75, true);
      } else if (skillIdx === 1) {
        // Skill 2: Húc Khiên Đột Kích Kép
        const lp = this.leadPos(tp, 0.30);
        const ang = Math.atan2(lp.y - e.y, lp.x - e.x);
        e.facing = Math.cos(ang) >= 0 ? 1 : -1;
        e.wlState = { kind: 'shield_rush', stage: 'windup', windupDur: 0.45, rushNum: 1, t: 0, angle: ang, traveled: 0 };
        this.telegraphs.push({
          shape: 'line', visualOnly: true, x: e.x, y: e.y, angle: ang, len: 420, width: 64, r: 420, t: 0, dur: 0.45, dmg: 0
        });
        Pools.spawnFloat(e.x, e.y - 48, enraged ? '🛡️ HÚC KHIÊN KÉP!' : '🛡️ HÚC KHIÊN ĐỘT KÍCH!', '#f87171', 14, 0.8, true);
      } else {
        // Skill 3: Pháo Kích Bom Vàng Vây Góc
        e.wlState = { kind: 'gold_bombs', t: 0, fired: false };
        Pools.spawnFloat(e.x, e.y - 48, '💣 PHÁO KÍCH BOM VÀNG!', '#facc15', 14, 0.8, true);
      }
      return true;
    }
    return false;
  },

  /* ==================== CH.I FLOOR 2 SUB-BOSS: MẪU THỂ SLIME TÍM (slime_matriarch) ==================== */
  updateSlimeMatriarchAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const activeActors = this.getActiveActors();
    const hallRm = (this.dungeon && this.dungeon.bossRoom) ? this.dungeon.bossRoom : null;

    // Skill 3: Below 50% HP -> split into 2 medium purple slimes once to assist!
    if (hpPct < 0.50 && !e.splitTriggered) {
      e.splitTriggered = true;
      const wtM = Math.pow(1.48, Account.worldTier - 1);
      const coopScale = this.getCoopScaling();
      for (let si = 0; si < 2; si++) {
        const ang = si * Math.PI + 0.4;
        const rx = e.x + Math.cos(ang) * 95, ry = e.y + Math.sin(ang) * 95;
        const sp = (this.dungeon && typeof DungeonGen !== 'undefined')
          ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rx, ry, 18, hallRm, { clearance: 18 })
          : { x: rx, y: ry };
        this.enemies.push(this.createMonster('slime_toxic', Math.max(1, e.level - 1), sp.x, sp.y, {
          mapId: m.id, ownerRoomId: e.ownerRoomId, roomGuard: true, wtM, coopScale
        }));
      }
      SFX.play('boss');
      this.shake = Math.max(this.shake, 6);
      Pools.spawnFloat(e.x, e.y - 58, '🟣 PHÂN TÁCH 2 SLIME TÍM!', '#c084fc', 16, 1.25, true);
      UI.toast('🟣 Mẫu Thể Slime Tím (<50% HP) tách thêm 2 Slime tím hỗ trợ!', 'text-purple-300');
    }

    e.airHeight = e.airHeight ?? 0;
    if (e.smState) {
      const st = e.smState;
      st.t += dt;

      // Skill 1: Phun 3 tia dịch axit để lại vũng nhớt ăn mòn 4s (-25% tốc chạy)
      if (st.kind === 'acid_spit') {
        if (st.t >= 0.30 && !st.fired) {
          st.fired = true;
          const baseA = Math.atan2(tp.y - e.y, tp.x - e.x);
          const spreads = [-0.32, 0, 0.32];
          for (let k = 0; k < spreads.length; k++) {
            const ang = baseA + spreads[k];
            this.addEProj(Pools.allocEProj(
              e.x, e.y - 8, Math.cos(ang) * 320, Math.sin(ang) * 320,
              11, 1.05, this.getEnemyEffAtk(e) * 1.05, '#a855f7', 'boss_proj_slime',
              { spawnCorrosivePuddle: true, puddleR: 64, poisonStacks: 1 }
            ));
          }
          SFX.play('skill');
        }
        if (st.t >= 0.55) {
          e.smState = null;
          e.atkCd = 1.65;
        }
        return true;
      }

      // Skill 2: Nhảy đè tạo vòng sát thương tại điểm rơi + vũng nhớt 4s
      if (st.kind === 'leap_crush') {
        if (st.stage === 'leap') {
          const u = clamp(st.t / 0.55, 0, 1);
          e.x = st.sx + (st.tx - st.sx) * u;
          e.y = st.sy + (st.ty - st.sy) * u;
          e.airHeight = Math.sin(u * Math.PI) * 145;
          if (u >= 1) {
            e.airHeight = 0;
            this.shake = Math.max(this.shake, 7);
            SFX.play('boss');
            const slamR = 135;
            for (let ai = 0; ai < activeActors.length; ai++) {
              const act = activeActors[ai];
              if (!act || act.downed) continue;
              const hr = slamR + (act.r || 18);
              if (distSq(act.x, act.y, e.x, e.y) <= hr * hr) {
                this.damageActor(act, this.getEnemyEffAtk(e) * 1.45);
                act.corrosiveSlowZoneT = Math.max(act.corrosiveSlowZoneT || 0, 1.5);
              }
            }
            this.addZone({
              type: 'corrosive_puddle', isHazard: true,
              x: e.x, y: e.y, r: 88, life: 4.0, maxLife: 4.0,
              tick: 0.5, slowPct: 0.25, dmg: Math.max(5, Math.round(this.getEnemyEffAtk(e) * 0.22)), color: '#a855f7'
            });
            for (let pk = 0; pk < 10; pk++) {
              const pa = (Math.PI * 2 / 10) * pk, ps = rand(70, 170);
              Pools.spawnParticle(e.x, e.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.36, pk % 2 === 0 ? '#c084fc' : '#7e22ce', 4.5);
            }
            e.smState = null;
            e.atkCd = 1.8;
          }
          return true;
        }
      }
    }

    e.airHeight = 0;
    e.atkCd -= dt;
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 760 * 760) {
      const idx = (e.pat || 0) % 2;
      e.pat = (e.pat || 0) + 1;
      if (idx === 0) {
        e.smState = { kind: 'acid_spit', t: 0, fired: false };
        Pools.spawnFloat(e.x, e.y - 54, '🟣 PHUN 3 TIA DỊCH AXIT!', '#c084fc', 14, 0.85, true);
      } else {
        const tx = hallRm ? clamp(tp.x, hallRm.x + 70, hallRm.x + hallRm.w - 70) : tp.x;
        const ty = hallRm ? clamp(tp.y, hallRm.y + 70, hallRm.y + hallRm.h - 70) : tp.y;
        e.smState = { kind: 'leap_crush', stage: 'leap', t: 0, sx: e.x, sy: e.y, tx, ty };
        this.telegraphs.push({
          shape: 'circle', visualOnly: true, friendlyFire: false,
          x: tx, y: ty, r: 135, t: 0, dur: 0.55, dmg: 0
        });
        Pools.spawnFloat(e.x, e.y - 54, '🟣 NHẢY ĐÈ ĂN MÒN!', '#e879f9', 14, 0.85, true);
      }
      return true;
    }
    return false;
  },

  /* ==================== CH.I BOSS OVERHAUL: VUA SLIME HOÀNG KIM (4 SKILLS: 3 ORIGINAL + GIẬM ĐỊA CHẤN) ==================== */
  updateSlimeKingAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const prevPhase = e.phase || 1;
    e.phase = hpPct < 0.25 ? 3 : hpPct < 0.55 ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 10);
      UI.toast(`🔥 ${e.name} bước vào GIAI ĐOẠN ${e.phase}/3${e.phase === 3 ? ' (CUỒNG NỘ)!' : '!'}`, 'text-amber-300');
    }

    // Smooth return of elastic squash & stretch toward 1.0 when idle
    e.squashX = e.squashX ?? 1;
    e.squashY = e.squashY ?? 1;
    e.airHeight = e.airHeight ?? 0;
    e.airborne = false;
    e.crownGlow = false;

    const activeActors = this.getActiveActors();
    const bossRm = (!e.isEventBoss && this.dungeon && this.dungeon.bossRoom) ? this.dungeon.bossRoom : null;
    const isP2 = e.phase >= 2;
    const restCd = e.phase === 3 ? 1.05 : e.phase === 2 ? 1.25 : 1.55;

    if (e.skState) {
      const st = e.skState;
      st.t += dt;

      // SKILL 1 — Liên Hoàn Nhảy Ép Hoàng Kim (Compress 0.45s -> Airborne Track 0.42s -> Slam R=145 + Shockwave R=280 + Slime Puddle R=115/6s!)
      if (st.kind === 'jump_slam') {
        if (st.stage === 'compress') {
          const u = clamp(st.t / 0.45, 0, 1);
          e.squashX = 1 + 0.35 * u; // 1.0 -> 1.35
          e.squashY = 1 - 0.35 * u; // 1.0 -> 0.65
          e.airHeight = 0;
          if (st.t >= 0.45) {
            st.stage = 'air';
            st.t = 0;
            st.sx = e.x; st.sy = e.y;
            st.tx = tp.x; st.ty = tp.y;
            st.locked = false;
            SFX.play('skill');
          }
          return true;
        }
        if (st.stage === 'air') {
          e.airborne = true; // Invulnerable while airborne (0.42s), shadow tracks player closely!
          const u = clamp(st.t / 0.42, 0, 1);
          if (u < 0.72) {
            const lp = this.leadPos(tp, 0.25);
            let tx = lp.x, ty = lp.y;
            if (bossRm) {
              tx = clamp(tx, bossRm.x + e.r + 36, bossRm.x + bossRm.w - e.r - 36);
              ty = clamp(ty, bossRm.y + e.r + 36, bossRm.y + bossRm.h - e.r - 36);
            }
            st.tx = tx; st.ty = ty;
            // Ground tracking shadow smoothly chases target
            e.x += (st.tx - e.x) * Math.min(1, dt * 8.5);
            e.y += (st.ty - e.y) * Math.min(1, dt * 8.5);
          } else if (!st.locked) {
            st.locked = true;
            this.telegraphs.push({
              shape: 'circle', visualOnly: true, goldTint: true,
              x: e.x, y: e.y, r: 145, t: 0, dur: 0.42 * 0.28 + 0.04, dmg: 0
            });
          }
          e.airHeight = Math.sin(u * Math.PI) * 260;
          e.squashX = 0.78;
          e.squashY = 1.32;
          if (st.t >= 0.42) {
            // SLAM IMPACT!
            e.airborne = false;
            e.airHeight = 0;
            e.squashX = 1.42;
            e.squashY = 0.62;
            this.shake = Math.max(this.shake, 9);
            SFX.play('boss');
            for (let ai = 0; ai < activeActors.length; ai++) {
              const act = activeActors[ai];
              if (!act || act.downed) continue;
              const sr = 145 + (act.r || 18);
              if (distSq(act.x, act.y, e.x, e.y) <= sr * sr) {
                this.damageActor(act, this.getEnemyEffAtk(e) * 1.55);
              }
            }
            // Expanding Golden Shockwave Ring (40 -> 280px at 460px/s)
            this.addZone({
              type: 'slime_shockwave', isHazard: true,
              x: e.x, y: e.y, r: 40, maxR: 280, expandSpd: 460,
              life: 0.62, maxLife: 0.62, dmg: this.getEnemyEffAtk(e) * 1.15, color: '#facc15', hitIds: new Set()
            });
            // Golden Slime Puddle (R=115px, 6.0s, 40% slow + DoT every 0.5s)
            this.addZone({
              type: 'slime_puddle', isHazard: true,
              x: e.x, y: e.y, r: 115, life: 6.0, maxLife: 6.0, tick: 0.50,
              dmg: Math.max(6, Math.round(this.getEnemyEffAtk(e) * 0.28)), color: '#f59e0b'
            });
            for (let pk = 0; pk < 14; pk++) {
              const pa = rand(0, Math.PI * 2), ps = rand(80, 210);
              Pools.spawnParticle(e.x, e.y, Math.cos(pa) * ps, Math.sin(pa) * ps - 20, rand(0.3, 0.55), pk % 2 === 0 ? '#fde047' : '#f59e0b', rand(4, 7.5));
            }
            st.jumpsLeft--;
            if (st.jumpsLeft > 0) {
              st.stage = 'compress';
              st.t = 0;
            } else {
              e.skState = null;
              e.atkCd = restCd;
            }
          }
          return true;
        }
      }

      // SKILL 2 — Cầu Thạch Tách Giọt (Puff up -> 5/7 large orbs @ 340 speed, split after 260px into 4 diagonal droplets!)
      if (st.kind === 'split_barrage') {
        const u = clamp(st.t / 0.38, 0, 1);
        e.squashX = 1 + 0.25 * Math.sin(u * Math.PI);
        e.squashY = 1 + 0.22 * Math.sin(u * Math.PI);
        if (st.t >= 0.32 && !st.fired) {
          st.fired = true;
          const cnt = isP2 ? 7 : 5;
          const lp = this.leadPos(tp, 0.35);
          const baseAng = Math.atan2(lp.y - e.y, lp.x - e.x);
          const fanStep = isP2 ? 0.24 : 0.28;
          const half = (cnt - 1) * 0.5;
          for (let k = 0; k < cnt; k++) {
            const ang = baseAng + (k - half) * fanStep;
            this.addEProj(Pools.allocEProj(
              e.x, e.y - 12, Math.cos(ang) * 340, Math.sin(ang) * 340,
              15, 2.4, this.getEnemyEffAtk(e) * 1.15, '#facc15', 'boss_proj_slime',
              { vfxScale: 1.3, splitDist: 260, additive: false }
            ));
          }
          SFX.play('skill');
        }
        if (st.t >= 0.52) {
          e.squashX = 1; e.squashY = 1;
          e.skState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 4 — Giậm Địa Chấn (0.8s warning -> expanding flat pixel seismic shockwave encouraging Space Dash!)
      if (st.kind === 'seismic_stomp') {
        const u = clamp(st.t / 0.80, 0, 1);
        e.squashX = 1 + 0.32 * u;
        e.squashY = 1 - 0.28 * u;
        if (st.t >= 0.80) {
          e.squashX = 1.44; e.squashY = 0.60;
          this.shake = Math.max(this.shake, 10);
          SFX.play('boss');
          this.addZone({
            type: 'seismic_ring', isHazard: true,
            x: e.x, y: e.y, r: 46, maxR: 380, expandSpd: 390,
            life: 0.92, maxLife: 0.92, dmg: this.getEnemyEffAtk(e) * 1.35, color: '#f59e0b', hitIds: new Set()
          });
          for (let pk = 0; pk < 12; pk++) {
            const pa = (Math.PI * 2 / 12) * pk, ps = rand(100, 210);
            Pools.spawnParticle(e.x, e.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.38, pk % 2 === 0 ? '#fde047' : '#f59e0b', 5);
          }
          e.skState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 3 — Vương Miện Hút Lốc & Xoáy Đạn Hoàng Kim (1.6s pull R=380 + 2 counter-rotating spirals + Crown Burst R=200 + 2 Grass Slimes P2)
      if (st.kind === 'golden_vortex') {
        e.crownGlow = true;
        e.squashX = 1 + Math.sin(st.t * 16) * 0.08;
        e.squashY = 1 - Math.sin(st.t * 16) * 0.08;
        // Fire 2 counter-rotating spiral streams (14 in P1, 18 in P2/P3) across 1.5s
        const totalPairs = isP2 ? 9 : 7; // 9*2=18 or 7*2=14 bullets
        const interval = 1.45 / totalPairs;
        while (st.firedPairs < totalPairs && st.t >= st.firedPairs * interval + 0.06) {
          const idx = st.firedPairs++;
          const aCW = st.baseAng + idx * 0.58;
          const aCCW = st.baseAng + Math.PI - idx * 0.58;
          this.addEProj(Pools.allocEProj(e.x, e.y - 10, Math.cos(aCW) * 350, Math.sin(aCW) * 350, 9.5, 2.4, this.getEnemyEffAtk(e) * 0.95, '#fde047', 'boss_proj_slime', { vfxScale: 0.9, additive: true }));
          this.addEProj(Pools.allocEProj(e.x, e.y - 10, Math.cos(aCCW) * 350, Math.sin(aCCW) * 350, 9.5, 2.4, this.getEnemyEffAtk(e) * 0.95, '#f59e0b', 'boss_proj_slime', { vfxScale: 0.9, additive: true }));
        }
        // Final 0.45s warning ring before Crown Burst (R=200px, Stun 0.8s)
        if (!st.burstTelegraphed && st.t >= 1.15) {
          st.burstTelegraphed = true;
          this.telegraphs.push({
            shape: 'circle', goldTint: true,
            x: e.x, y: e.y, r: 200, t: 0, dur: 0.45,
            dmg: this.getEnemyEffAtk(e) * 1.65, stunDur: 0.8, vfxOnHit: 'slime_crown_burst'
          });
        }
        if (st.t >= 1.62) {
          // Phase 2+: Summon 2 Grass Slimes (cap 4 alive)
          if (isP2) {
            const aliveSlimes = this.countAliveMobsByType('slime_grass');
            if (aliveSlimes < 4) {
              const wtM = Math.pow(1.48, Account.worldTier - 1);
              const coopScale = this.getCoopScaling();
              for (let si = 0; si < 2; si++) {
                const sa = si * Math.PI + this.time;
                const sx = bossRm ? clamp(e.x + Math.cos(sa) * 115, bossRm.x + 56, bossRm.x + bossRm.w - 56) : e.x + Math.cos(sa) * 115;
                const sy = bossRm ? clamp(e.y + Math.sin(sa) * 115, bossRm.y + 56, bossRm.y + bossRm.h - 56) : e.y + Math.sin(sa) * 115;
                this.enemies.push(this.createMonster('slime_grass', Math.max(1, e.level - 3), sx, sy, { mapId: m.id, wtM, coopScale }));
              }
            }
          }
          e.squashX = 1; e.squashY = 1; e.crownGlow = false;
          e.skState = null;
          e.atkCd = restCd;
        }
        return true;
      }
    }

    // Idle squash recovery
    e.squashX += (1 - e.squashX) * Math.min(1, dt * 8);
    e.squashY += (1 - e.squashY) * Math.min(1, dt * 8);
    e.airHeight = 0;

    // Wait if Phase 2+ Pillar Ult is currently charging
    if (this.bossUlt) return true;

    e.atkCd -= dt;
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 780 * 780) {
      const skillIdx = (e.pat || 0) % 4;
      e.pat = (e.pat || 0) + 1;
      if (skillIdx === 0) {
        // Skill 1: Liên Hoàn Nhảy Ép Hoàng Kim (1 jump in P1, 2–3 chained jumps in P2+)
        const jumps = isP2 ? (e.phase >= 3 ? 3 : randInt(2, 3)) : 1;
        e.skState = { kind: 'jump_slam', stage: 'compress', t: 0, jumpsLeft: jumps };
        Pools.spawnFloat(e.x, e.y - 54, jumps > 1 ? `👑 NHẢY ÉP LIÊN HOÀN x${jumps}!` : '👑 NHẢY ÉP HOÀNG KIM!', '#fde047', 15, 0.85, true);
      } else if (skillIdx === 1) {
        // Skill 2: Cầu Thạch Tách Giọt
        e.skState = { kind: 'split_barrage', t: 0, fired: false };
        Pools.spawnFloat(e.x, e.y - 54, '🟡 CẦU THẠCH TÁCH GIỌT!', '#facc15', 15, 0.8, true);
      } else if (skillIdx === 2) {
        // Skill 3: Vương Miện Hút Lốc & Xoáy Đạn Hoàng Kim
        e.skState = { kind: 'golden_vortex', t: 0, firedPairs: 0, burstTelegraphed: false, baseAng: Math.atan2(tp.y - e.y, tp.x - e.x) };
        this.addZone({
          type: 'slime_vortex', isHazard: true, anchorBoss: e,
          x: e.x, y: e.y, r: 380, life: 1.6, maxLife: 1.6, color: '#facc15'
        });
        Pools.spawnFloat(e.x, e.y - 54, '🌀 VƯƠNG MIỆN HÚT LỐC!', '#fbbf24', 15, 0.9, true);
        SFX.play('boss');
      } else {
        // Skill 4: Giậm Địa Chấn (0.8s warning ring -> expanding pixel shockwave — Lướt [Space] né!)
        e.skState = { kind: 'seismic_stomp', t: 0 };
        this.telegraphs.push({
          shape: 'circle', visualOnly: true, seismicWarn: true,
          x: e.x, y: e.y, r: 145, t: 0, dur: 0.80, dmg: 0
        });
        Pools.spawnFloat(e.x, e.y - 56, '💥 GIẬM ĐỊA CHẤN — LƯỚT [SPACE] NÉ!', '#f59e0b', 15, 0.9, true);
        SFX.play('skill');
      }
      return true;
    }
    return false;
  },

  /* ==================== CH.II MINI-BOSS 1: MÃNG XÀ 5 ĐẦU (swamp_hydra) ==================== */
  updateHydraAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const enraged = hpPct < 0.55;
    const prevPhase = e.phase || 1;
    e.phase = enraged ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 9);
      Pools.spawnFloat(e.x, e.y - 56, '🐍 NGŨ XÀ PHẪN NỘ!', '#a3e635', 18, 1.1, true);
      UI.toast('🐍 Mãng Xà 5 Đầu nổi giận (<55% HP): Tốc độ chiêu nhanh & Cuộn Thân Hồi Phục!', 'text-lime-300');
    }
    const restCd = enraged ? 0.95 : 1.30;
    const denRm = (this.dungeon && this.dungeon.hydraDen) ? this.dungeon.hydraDen.room : null;
    const clampDen = (bx, by) => denRm
      ? { x: clamp(bx, denRm.x + 64, denRm.x + denRm.w - 64), y: clamp(by, denRm.y + 64, denRm.y + denRm.h - 64) }
      : { x: bx, y: by };

    if (e.hyState) {
      const st = e.hyState;
      st.t += dt;

      // SKILL 1 — Ngũ Đầu Phun Nọc (0.42s cone 110° -> 2 waves of 5 staggered orbs, stacks Poison up to 5)
      if (st.kind === 'five_head_spit') {
        const halfArc = (110 * Math.PI / 180) * 0.5;
        if (!st.wave1 && st.t >= 0.42) {
          st.wave1 = true;
          for (let k = 0; k < 5; k++) {
            const ang = st.angle - halfArc + (halfArc * 2) * (k / 4);
            this.addEProj(Pools.allocEProj(e.x, e.y - 16, Math.cos(ang) * 360, Math.sin(ang) * 360, 10, 2.2, this.getEnemyEffAtk(e) * 0.92, '#84cc16', 'boss_proj_treant', { poisonStacks: 1 }));
          }
          SFX.play('shoot');
        }
        if (!st.wave2 && st.t >= 0.74) {
          st.wave2 = true;
          const step = (halfArc * 2) / 4;
          const halfStep = step * 0.5;
          const shiftDir = ((e.pat || 0) % 2 === 0) ? 1 : -1;
          for (let k = 0; k < 5; k++) {
            const ang = st.angle - halfArc + step * k + halfStep * shiftDir;
            this.addEProj(Pools.allocEProj(e.x, e.y - 16, Math.cos(ang) * 360, Math.sin(ang) * 360, 10, 2.2, this.getEnemyEffAtk(e) * 0.92, '#a855f7', 'boss_proj_treant', { poisonStacks: 1 }));
          }
          SFX.play('shoot');
        }
        if (st.t >= 0.96) {
          e.hyState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 2 — Xà Vương Quét Độc Beam (0.55s charge -> 1.1s 75° sweep + 3 Acid Puddles R=75px)
      if (st.kind === 'venom_beam') {
        if (st.t >= 1.68) {
          e.hyState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 3 — Cuộn Thân Hồi Phục & Bắn Đạn Độc Khắc Đầu (1.5s coil; interrupt with ~8% MaxHP or heal 6% HP + 6 puddles)
      if (st.kind === 'coil_heal') {
        e.coiling = true;
        // Rain 6 telegraphed acid spatters onto leadPos while coiled
        const ringTimes = [0.12, 0.36, 0.60, 0.84, 1.08, 1.32];
        while (st.ringsFired < 6 && st.t >= ringTimes[st.ringsFired]) {
          st.ringsFired++;
          const lp = this.leadPos(tp, 0.32);
          const pt = clampDen(lp.x + rand(-55, 55), lp.y + rand(-55, 55));
          this.telegraphs.push({
            shape: 'circle', x: pt.x, y: pt.y, r: 72, t: 0, dur: 0.55,
            dmg: this.getEnemyEffAtk(e) * 1.15, poisonStacks: 1, spawnAcidPuddle: true, puddleR: 75, puddleLife: 4.5, puddleSlow: 0.30
          });
        }
        // Check 8% MaxHP interrupt threshold!
        if ((st.dmgTaken || 0) >= st.interruptNeed) {
          e.coiling = false;
          e.stun = Math.max(e.stun || 0, 1.2);
          e.hyState = null;
          e.atkCd = restCd * 1.1;
          this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 120, life: 0.3, maxLife: 0.3, color: '#fde047', full: true });
          Pools.spawnFloat(e.x, e.y - 58, '💥 NGẮT CHIÊU HỒI MÁU!', '#fde047', 17, 1.1, true);
          UI.toast('⚡ Đã gây đủ sát thương ngắt chiêu Cuộn Thân Hồi Phục của Mãng Xà!', 'text-amber-300');
          SFX.play('lvl');
          return true;
        }
        if (st.t >= 1.50) {
          e.coiling = false;
          const healAmt = Math.round(e.maxHp * 0.06);
          e.hp = Math.min(e.maxHp, e.hp + healAmt);
          Pools.spawnFloat(e.x, e.y - 56, `🐍 +${fmt(healAmt)} HP (HỒI PHỤC)!`, '#4ade80', 17, 1.1, true);
          SFX.play('skill');
          e.hyState = null;
          e.atkCd = restCd;
        }
        return true;
      }
    }

    e.coiling = false;
    e.atkCd -= dt;
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 760 * 760) {
      const mod = enraged ? 3 : 2;
      const skillIdx = (e.pat || 0) % mod;
      e.pat = (e.pat || 0) + 1;
      const lp = this.leadPos(tp, 0.32);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.facing = Math.cos(aimA) >= 0 ? 1 : -1;

      if (skillIdx === 0) {
        const arcRad = 110 * Math.PI / 180;
        e.hyState = { kind: 'five_head_spit', t: 0, angle: aimA, wave1: false, wave2: false };
        this.telegraphs.push({ shape: 'cone', visualOnly: true, x: e.x, y: e.y, angle: aimA, arc: arcRad, r: 360, t: 0, dur: 0.42, dmg: 0 });
        Pools.spawnFloat(e.x, e.y - 54, '🐍 NGŨ ĐẦU PHUN NỌC!', '#a3e635', 15, 0.85, true);
      } else if (skillIdx === 1) {
        const sweepRad = 75 * Math.PI / 180;
        const crossMove = Math.cos(aimA) * (tp.vy || 0) - Math.sin(aimA) * (tp.vx || 0);
        const dirSign = Math.abs(crossMove) > 8 ? (crossMove >= 0 ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1);
        const startA = aimA - sweepRad * 0.5 * dirSign;
        const endA = aimA + sweepRad * 0.5 * dirSign;
        e.hyState = { kind: 'venom_beam', t: 0 };
        this.addZone({
          type: 'hydra_beam', isHazard: true, anchorBoss: e,
          x: e.x, y: e.y, angle: startA, sweepStart: startA, sweepEnd: endA,
          len: 420, w: 38, r: 420, chargeDur: 0.55, totalDur: 1.65,
          t: 0, life: 1.65, maxLife: 1.65, tick: 0.1,
          dmg: Math.round(this.getEnemyEffAtk(e) * 0.72), color: '#22c55e'
        });
        Pools.spawnFloat(e.x, e.y - 54, '☢️ XÀ VƯƠNG QUÉT ĐỘC!', '#a855f7', 15, 0.9, true);
        SFX.play('boss');
      } else {
        e.coiling = true;
        e.hyState = { kind: 'coil_heal', stage: 'coiling', t: 0, dmgTaken: 0, interruptNeed: Math.max(100, Math.round(e.maxHp * 0.08)), ringsFired: 0 };
        Pools.spawnFloat(e.x, e.y - 54, '🐍 CUỘN THÂN HỒI MÁU (ĐÁNH ĐỂ NGẮT)!', '#4ade80', 15, 1.0, true);
      }
      return true;
    }
    return false;
  },

  /* ==================== CH.II MINI-BOSS 2: BỌ CẠP CHÚA ĐẦM LẦY (swamp_scorpion_boss) ==================== */
  updateScorpionBossAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const enraged = hpPct < 0.55;
    const prevPhase = e.phase || 1;
    e.phase = enraged ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 9);
      Pools.spawnFloat(e.x, e.y - 56, '🦂 BỌ CẠP CHÚA CUỒNG NỘ!', '#c084fc', 18, 1.1, true);
      UI.toast('🦂 Bọ Cạp Chúa Đầm Lầy cuồng nộ (<55% HP): Mưa Kim Độc Liên Hoàn & Lướt Đâm!', 'text-purple-300');
    }
    const restCd = enraged ? 0.85 : 1.20;
    const denRm = (this.dungeon && this.dungeon.scorpionDen) ? this.dungeon.scorpionDen.room : null;
    const clampDen = (bx, by) => denRm
      ? { x: clamp(bx, denRm.x + 60, denRm.x + denRm.w - 60), y: clamp(by, denRm.y + 60, denRm.y + denRm.h - 60) }
      : { x: bx, y: by };

    if (e.scState) {
      const st = e.scState;
      st.t += dt;

      // SKILL 1 — Song Kìm Kẹp Đứt (0.38s lunge + 120° R=145 pull) -> 0.25s later Quất Đuôi Tẩm Độc (240x64px, 30% armorPen)
      if (st.kind === 'pincer_tail') {
        if (st.stage === 'pincer') {
          if (st.t <= 0.22) {
            const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(st.angle) * 260 * dt, e.y + Math.sin(st.angle) * 260 * dt, e.r);
            e.x = moved.x; e.y = moved.y;
          }
          if (st.t >= 0.40) {
            st.stage = 'tail_wait';
            st.t = 0;
            const lp2 = this.leadPos(tp, 0.22);
            const tAng = Math.atan2(lp2.y - e.y, lp2.x - e.x);
            st.tailAngle = tAng;
            e.facing = Math.cos(tAng) >= 0 ? 1 : -1;
            this.telegraphs.push({
              shape: 'line', x: e.x, y: e.y, angle: tAng, len: 240, width: 64, r: 240,
              t: 0, dur: 0.25, dmg: this.getEnemyEffAtk(e) * 1.48, armorPen: 0.30, poisonStacks: 2, poisonPct: 0.025,
              vfxOnHit: 'scorpion_tail'
            });
          }
          return true;
        }
        if (st.stage === 'tail_wait' && st.t >= 0.32) {
          e.scState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 2 — Độn Thổ Đánh Úp (1.1s invulnerable burrow chase -> 0.38s ring R=135 -> erupt Stun 0.8s + 8 needles)
      if (st.kind === 'burrow_ambush') {
        if (st.stage === 'burrow') {
          e.burrowed = true;
          const lp = this.leadPos(tp, 0.20);
          const ba = Math.atan2(lp.y - e.y, lp.x - e.x);
          e.facing = Math.cos(ba) >= 0 ? 1 : -1;
          if (distSq(e.x, e.y, lp.x, lp.y) > 24 * 24) {
            const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ba) * 390 * dt, e.y + Math.sin(ba) * 390 * dt, e.r);
            e.x = moved.x; e.y = moved.y;
          }
          if (Math.random() < dt * 24) {
            Pools.spawnParticle(e.x + rand(-18, 18), e.y + rand(-8, 12), rand(-45, 45), rand(-60, -10), 0.35, Math.random() < 0.5 ? '#78350f' : '#a855f7', 5);
          }
          if (st.t >= 1.10) {
            st.stage = 'surface_warn';
            st.t = 0;
            this.telegraphs.push({
              shape: 'circle', x: e.x, y: e.y, r: 135, t: 0, dur: 0.38,
              dmg: this.getEnemyEffAtk(e) * 1.52, stunDur: 0.8, poisonStacks: 1, knockbackFrom: e, knockbackDist: 85,
              vfxOnHit: 'scorpion_erupt'
            });
            Pools.spawnFloat(e.x, e.y - 46, '🌋 TRỒI LÊN ĐÁNH ÚP!', '#e879f9', 15, 0.75, true);
          }
          return true;
        }
        if (st.stage === 'surface_warn' && st.t >= 0.42) {
          e.burrowed = false;
          e.scState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 3 — Mưa Kim Độc Liên Hoàn & Lướt Đâm (0.45s windup -> 3 bursts x3 speed=540 needles -> 360px dash w/ 3 poison pools)
      if (st.kind === 'needle_dash') {
        if (st.stage === 'windup') {
          if (st.t >= 0.45) {
            st.stage = 'bursts';
            st.t = 0;
            st.burstsFired = 0;
          }
          return true;
        }
        if (st.stage === 'bursts') {
          while (st.burstsFired < 3 && st.t >= st.burstsFired * 0.18) {
            st.burstsFired++;
            const lp = this.leadPos(tp, 0.24);
            const ba = Math.atan2(lp.y - e.y, lp.x - e.x);
            e.facing = Math.cos(ba) >= 0 ? 1 : -1;
            for (let k = -1; k <= 1; k++) {
              const na = ba + k * 0.14;
              this.addEProj(Pools.allocEProj(e.x, e.y - 10, Math.cos(na) * 540, Math.sin(na) * 540, 8, 1.8, this.getEnemyEffAtk(e) * 0.85, '#c084fc', 'boss_proj_treant', { poisonStacks: 1 }));
            }
            SFX.play('shoot');
          }
          if (st.t >= 0.52) {
            st.stage = 'dash';
            st.t = 0;
            st.traveled = 0;
            st.poolsDropped = 0;
            st.hitActors = new Set();
            const lp = this.leadPos(tp, 0.20);
            st.dashAng = Math.atan2(lp.y - e.y, lp.x - e.x);
            e.facing = Math.cos(st.dashAng) >= 0 ? 1 : -1;
            e.dashTrailVfx = true;
            e.rushAngle = st.dashAng;
            Pools.spawnFloat(e.x, e.y - 50, '⚡ LƯỚT ĐÂM TẨM ĐỘC!', '#c084fc', 15, 0.8, true);
          }
          return true;
        }
        if (st.stage === 'dash') {
          const step = 720 * dt;
          const ox = e.x, oy = e.y;
          const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(st.dashAng) * step, e.y + Math.sin(st.dashAng) * step, e.r);
          const actual = dist(ox, oy, moved.x, moved.y);
          e.x = moved.x; e.y = moved.y;
          st.traveled += step;
          // Drop 3 acid poison pools along the 360px dash
          while (st.poolsDropped < 3 && st.traveled >= (st.poolsDropped + 1) * 110) {
            st.poolsDropped++;
            const pt = clampDen(e.x, e.y);
            this.addZone({
              type: 'acid_puddle', isHazard: true,
              x: pt.x, y: pt.y, r: 75, life: 4.5, maxLife: 4.5, tick: 0.25, slowPct: 0.30,
              dmg: Math.max(6, Math.round(this.getEnemyEffAtk(e) * 0.35)), color: '#a855f7'
            });
          }
          const actors = this.getActiveActors();
          for (let ai = 0; ai < actors.length; ai++) {
            const act = actors[ai];
            if (!act || act.downed) continue;
            const aid = this.getActorId(act);
            const hr = e.r + (act.r || 18) + 18;
            if (!st.hitActors.has(aid) && distSq(act.x, act.y, e.x, e.y) <= hr * hr) {
              st.hitActors.add(aid);
              this.damageActor(act, this.getEnemyEffAtk(e) * 1.40, false, 0.20);
              this.applyPlayerPoison(act, 2, 4.0, 0.022);
            }
          }
          if (st.traveled >= 360 || actual < step * 0.4 || st.t >= 0.60) {
            e.dashTrailVfx = false;
            e.scState = null;
            e.atkCd = restCd;
          }
          return true;
        }
      }
    }

    e.burrowed = false;
    e.dashTrailVfx = false;
    e.atkCd -= dt;
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 760 * 760) {
      const mod = enraged ? 3 : 2;
      const skillIdx = (e.pat || 0) % mod;
      e.pat = (e.pat || 0) + 1;
      const lp = this.leadPos(tp, 0.30);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.facing = Math.cos(aimA) >= 0 ? 1 : -1;

      if (skillIdx === 0) {
        const arcRad = 120 * Math.PI / 180;
        e.scState = { kind: 'pincer_tail', stage: 'pincer', t: 0, angle: aimA };
        this.telegraphs.push({
          shape: 'cone', x: e.x, y: e.y, angle: aimA, arc: arcRad, r: 145, t: 0, dur: 0.38,
          dmg: this.getEnemyEffAtk(e) * 1.25, pullToward: e, poisonStacks: 1, vfxOnHit: 'scorpion_pincer'
        });
        Pools.spawnFloat(e.x, e.y - 54, '✂️ SONG KÌM & QUẤT ĐUÔI!', '#a855f7', 15, 0.85, true);
      } else if (skillIdx === 1) {
        e.burrowed = true;
        e.scState = { kind: 'burrow_ambush', stage: 'burrow', t: 0 };
        Pools.spawnFloat(e.x, e.y - 54, '🕳️ ĐỘN THỔ ĐÁNH ÚP!', '#c084fc', 15, 0.9, true);
      } else {
        e.scState = { kind: 'needle_dash', stage: 'windup', t: 0 };
        Pools.spawnFloat(e.x, e.y - 54, '☄️ MƯA KIM ĐỘC LIÊN HOÀN!', '#e879f9', 15, 0.85, true);
      }
      return true;
    }
    return false;
  },

  /* ==================== CH.II MAIN BOSS OVERHAUL: CỔ THỤ MA THẦN (treant — 4 Exclusive Skills) ==================== */
  updateTreantAI(e, tp, dt, m) {
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const prevPhase = e.phase || 1;
    e.phase = hpPct < 0.25 ? 3 : hpPct < 0.55 ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 10);
      UI.toast(`🔥 ${e.name} bước vào GIAI ĐOẠN ${e.phase}/3${e.phase === 3 ? ' (CUỒNG NỘ)!' : '!'}`, 'text-emerald-300');
    }
    const isP2 = e.phase >= 2;
    const bossRm = (!e.isEventBoss && this.dungeon && this.dungeon.bossRoom) ? this.dungeon.bossRoom : null;
    const clampBoss = (bx, by) => bossRm
      ? { x: clamp(bx, bossRm.x + 68, bossRm.x + bossRm.w - 68), y: clamp(by, bossRm.y + 68, bossRm.y + bossRm.h - 68) }
      : { x: bx, y: by };

    // Active Drain Vine Tether check (can persist while moving/following up to 2.2s until snapped at >360px!)
    if (e.treantTether) {
      const tr = e.treantTether;
      const tgt = tr.target;
      tr.t += dt;
      tr.tick -= dt;
      const td2 = tgt ? distSq(e.x, e.y, tgt.x, tgt.y) : 1e12;
      if (!tgt || tgt.downed || tr.t >= tr.dur || td2 > 360 * 360 || ((tgt.dashT || 0) > 0.08 && td2 > 260 * 260)) {
        const snapped = tgt && (td2 > 360 * 360 || (tgt.dashT || 0) > 0.08);
        if (snapped) {
          Pools.spawnFloat(tgt.x, tgt.y - 44, '💥 ĐỨT DÂY RỄ HÚT MÁU!', '#fde047', 16, 0.9, true);
          SFX.play('slash');
        }
        e.treantTether = null;
        e.tetherPos = null;
      } else {
        e.tetherPos = { x: tgt.x, y: tgt.y };
        if (tr.tick <= 0 && tr.ticksLeft > 0) {
          tr.tick = 0.40;
          tr.ticksLeft--;
          this.damageActor(tgt, Math.max(8, Math.round(this.getEnemyEffAtk(e) * 0.45)), true);
          this.applyPlayerPoison(tgt, 1, 3.0, 0.016);
          const healAmt = Math.round(e.maxHp * 0.01);
          e.hp = Math.min(e.maxHp, e.hp + healAmt);
          Pools.spawnFloat(e.x, e.y - 52, `+${fmt(healAmt)}`, '#4ade80', 13, 0.6, false);
        }
      }
    } else {
      e.tetherPos = null;
    }

    if (e.trState) {
      const st = e.trState;
      st.t += dt;

      // SKILL 1 — Rễ Gai Truy Kích 3 Nhịp (3 waves x 3 root clusters along leadPos, R=68px, Root 1.2s)
      if (st.kind === 'root_waves') {
        while (st.wavesFired < 3 && st.t >= st.wavesFired * 0.42) {
          st.wavesFired++;
          const lp = this.leadPos(tp, 0.35);
          const ba = Math.atan2(lp.y - tp.y, lp.x - tp.x);
          for (let ci = 0; ci < 3; ci++) {
            const pt = clampBoss(lp.x + (ci - 1) * 58 + rand(-24, 24), lp.y + (ci === 1 ? -46 : 42) + rand(-20, 20));
            this.telegraphs.push({
              shape: 'circle', x: pt.x, y: pt.y, r: 68, t: 0, dur: 0.45,
              dmg: this.getEnemyEffAtk(e) * 1.28, rootDur: 1.2, poisonStacks: 1, vfxOnHit: 'treant_root'
            });
          }
          SFX.play('skill');
        }
        if (st.t >= 1.32) {
          e.trState = null;
          e.atkCd = isP2 ? 1.15 : 1.50;
        }
        return true;
      }

      // SKILL 2 — Mưa Bào Tử & Bom Nấm Độc (6 mines / 8 P2 biased near pillars + 12 / 18 spiraling boss_proj_treant)
      if (st.kind === 'spore_rain') {
        if (!st.fired && st.t >= 0.32) {
          st.fired = true;
          const mineCnt = isP2 ? 8 : 6;
          const pillars = (this.dungeon && this.dungeon.arenaPillars) || [];
          for (let mi = 0; mi < mineCnt; mi++) {
            let pt;
            if (pillars.length > 0 && mi < 4) {
              const pl = pillars[mi % pillars.length];
              pt = clampBoss(pl.x + rand(-85, 85), pl.y + rand(-85, 85));
            } else {
              pt = clampBoss(tp.x + rand(-240, 240), tp.y + rand(-220, 220));
            }
            this.addZone({
              type: 'treant_spore_mine', isHazard: true,
              x: pt.x, y: pt.y, r: 58, expR: 105,
              t: 0, life: 1.8, maxLife: 1.8,
              dmg: this.getEnemyEffAtk(e) * 1.35, color: '#a3e635'
            });
          }
          const orbCnt = isP2 ? 18 : 12;
          for (let oi = 0; oi < orbCnt; oi++) {
            const oa = (Math.PI * 2 / orbCnt) * oi + this.time;
            this.addEProj(Pools.allocEProj(e.x, e.y, Math.cos(oa) * 340, Math.sin(oa) * 340, 9.5, 2.5, this.getEnemyEffAtk(e) * 0.95, '#4ade80', 'boss_proj_treant', { poisonStacks: 1 }));
          }
          SFX.play('boss');
        }
        if (st.t >= 0.72) {
          e.trState = null;
          e.atkCd = isP2 ? 1.15 : 1.50;
        }
        return true;
      }

      // SKILL 3 — Quét Cành Lớn 200° & Dây Hút Máu (0.48s warn -> 200° R=220px knockback; P2: attach 2.2s Drain Vine Tether!)
      if (st.kind === 'branch_sweep') {
        if (!st.swept && st.t >= 0.50) {
          st.swept = true;
          if (isP2 && !e.treantTether && distSq(e.x, e.y, tp.x, tp.y) <= 340 * 340) {
            e.treantTether = { target: tp, t: 0, dur: 2.2, tick: 0.40, ticksLeft: 5 };
            e.tetherPos = { x: tp.x, y: tp.y };
            Pools.spawnFloat(tp.x, tp.y - 46, '🌿 DÂY HÚT MÁU (LƯỚT ĐỂ ĐỨT)!', '#a855f7', 15, 1.0, true);
          }
        }
        if (st.t >= 0.72) {
          e.trState = null;
          e.atkCd = isP2 ? 1.15 : 1.50;
        }
        return true;
      }
    }

    if (this.bossUlt) return true;

    e.atkCd -= dt;
    if (e.atkCd <= 0 && distSq(e.x, e.y, tp.x, tp.y) < 780 * 780) {
      const canSummon = hpPct < 0.50;
      const aliveTurrets = this.countAliveMobsByType('toxic_flower_turret');
      if (canSummon && aliveTurrets === 0 && (e.turretSummonCd || 0) <= 0) {
        e.turretSummonCd = 14.0;
        e.atkCd = 1.25;
        const wtM = Math.pow(1.48, Account.worldTier - 1);
        const coopScale = this.getCoopScaling();
        const cx = bossRm ? bossRm.cx : e.x, cy = bossRm ? bossRm.cy : e.y;
        const offsets = [[-230, -40], [230, 40]];
        for (const [ox, oy] of offsets) {
          const pt = clampBoss(cx + ox, cy + oy);
          this.enemies.push(this.createMonster('toxic_flower_turret', e.level, pt.x, pt.y, { mapId: m.id, ownerRoomId: bossRm ? bossRm.id : undefined, wtM, coopScale }));
        }
        for (let si = 0; si < 2; si++) {
          const pt = clampBoss(e.x + (si === 0 ? -95 : 95), e.y + 85);
          this.enemies.push(this.createMonster('slime_toxic', Math.max(1, e.level - 3), pt.x, pt.y, { mapId: m.id, wtM, coopScale }));
        }
        Pools.spawnFloat(e.x, e.y - 58, '🌺 TRIỆU HỒI Ụ HOA ĐỘC!', '#e879f9', 17, 1.1, true);
        UI.toast('🌺 Cổ Thụ Ma Thần mọc lên 2 Ụ Hoa Độc ở hai đầu phòng — Hãy phá hủy chúng trước!', 'text-fuchsia-300');
        SFX.play('boss');
        return true;
      }
      e.turretSummonCd = Math.max(0, (e.turretSummonCd || 0) - 1.5);

      const skillIdx = (e.pat || 0) % 3;
      e.pat = (e.pat || 0) + 1;
      const lp = this.leadPos(tp, 0.30);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.facing = Math.cos(aimA) >= 0 ? 1 : -1;

      if (skillIdx === 0) {
        e.trState = { kind: 'root_waves', t: 0, wavesFired: 0 };
        Pools.spawnFloat(e.x, e.y - 56, '🌿 RỄ GAI TRUY KÍCH!', '#4ade80', 16, 0.9, true);
      } else if (skillIdx === 1) {
        e.trState = { kind: 'spore_rain', t: 0, fired: false };
        Pools.spawnFloat(e.x, e.y - 56, '🍄 MƯA BÀO TỬ & BOM NẤM ĐỘC!', '#a3e635', 16, 0.95, true);
      } else {
        const sweepRad = 200 * Math.PI / 180;
        e.trState = { kind: 'branch_sweep', t: 0, swept: false };
        this.telegraphs.push({
          shape: 'cone', x: e.x, y: e.y, angle: aimA, arc: sweepRad, r: 220, t: 0, dur: 0.48,
          dmg: this.getEnemyEffAtk(e) * 1.45, knockbackFrom: e, knockbackDist: 105, poisonStacks: 1, vfxOnHit: 'treant_sweep'
        });
        Pools.spawnFloat(e.x, e.y - 56, '🪵 QUÉT CÀNH ĐẠI THỤ 200°!', '#22c55e', 16, 0.9, true);
      }
      return true;
    }
    return false;
  },

  /** Ch.III Final Boss AI — Đại Pháp Sư Cát Hoàng Kim (3 Skills + Eternal Sandstorm at 70%/35% HP) */
  updateSandSorcererAI(e, tp, dt, m) {
    if (!tp || (e.stun || 0) > 0 || (e.freeze || 0) > 0) return false;
    const isRooted = (e.root || 0) > 0;
    const slowMult = (e.heavySlow > 0 ? 0.65 : e.frostRedSlow > 0 ? 0.72 : e.slow > 0 ? 0.62 : 1) * (e.runeSlow > 0 ? 0.80 : 1.0);
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const prevPhase = e.phase || 1;
    const isP2 = hpPct <= 0.55;
    e.phase = isP2 ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 10);
      Pools.spawnFloat(e.x, e.y - 62, '🏜️ PHA 2: SA MẠC THỊNH NỘ!', '#f59e0b', 18, 1.2, true);
      UI.toast('🔥 ĐẠI PHÁP SƯ CÁT HOÀNG KIM bước vào PHA 2! Lốc Cát & Mưa Giáo Cát tăng tốc — Tận dụng 4 Cột Đá!', 'text-amber-300');
    }

    const dg = this.dungeon;
    const bossRm = (dg && dg.bossRoom) ? dg.bossRoom : null;
    const clampBoss = (bx, by) => bossRm
      ? { x: clamp(bx, bossRm.x + 68, bossRm.x + bossRm.w - 68), y: clamp(by, bossRm.y + 68, bossRm.y + bossRm.h - 68) }
      : { x: clamp(bx, m.border + 68, m.w - m.border - 68), y: clamp(by, m.border + 68, m.h - m.border - 68) };

    const triggerEternalSandstorm = (label) => {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 11);
      this.slashArcs.push({ x: e.x, y: e.y, angle: 0, r: 245, life: 0.45, maxLife: 0.45, color: '#f59e0b', full: true });
      Pools.spawnHitVfx('boss_ult_shockwave', e.x, e.y, 280, 0.42, { additive: true, scaleFrom: 0.35, scaleTo: 1.35, color: '#f59e0b' });
      for (let k = 0; k < 20; k++) {
        const pa = (Math.PI * 2 / 20) * k, ps = rand(140, 290);
        Pools.spawnParticle(e.x, e.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.55, k % 2 === 0 ? '#fde047' : '#d97706', 4.8);
      }
      const actors = this.getActiveActors();
      for (let ai = 0; ai < actors.length; ai++) {
        const act = actors[ai];
        if (!act || act.downed) continue;
        if (bossRm && typeof DungeonGen !== 'undefined' && !DungeonGen.isPointInsideRect(act.x, act.y, bossRm)) continue;
        if ((act.sandstormImmune || 0) <= 0) {
          act.sandstormBlind = 28.0;
          act.sandstormBurn = 28.0;
          Pools.spawnFloat(act.x, act.y - 46, '🌪️ BÃO CÁT VĨNH HẰNG!', '#f59e0b', 17, 1.15, true);
        } else {
          Pools.spawnFloat(act.x, act.y - 46, '💧 CAM LỘ KHÁNG BÃO CÁT!', '#2dd4bf', 15, 0.9, true);
        }
      }
      UI.toast(`🌪️ ${label}: ĐẠI PHÁP SƯ PHÓNG THÍCH BÃO CÁT VĨNH HẰNG (28s)! Mù tầm nhìn & Đốt 4.5% HP/giây — Dùng Bình Cam Lộ [6]!`, 'text-amber-300');
      if (NetMgr.isHost() && NetMgr.emitSandstormStatus) NetMgr.emitSandstormStatus(28, 28, false);
    };

    if (hpPct <= 0.70 && !e._sandstorm70) {
      e._sandstorm70 = true;
      triggerEternalSandstorm('BÃO CÁT ĐỢT 1');
    }
    if (hpPct <= 0.35 && !e._sandstorm35) {
      e._sandstorm35 = true;
      triggerEternalSandstorm('BÃO CÁT TỐI THƯỢNG');
    }

    const restCd = isP2 ? 1.00 : 1.40;
    e._rootSnipeCd = Math.max(0, (e._rootSnipeCd || 0) - dt);

    const findRootedTarget = () => {
      const actors = this.getActiveActors();
      for (let ai = 0; ai < actors.length; ai++) {
        const a = actors[ai];
        if (!a || a.downed || (a.rooted || 0) <= 0) continue;
        if (bossRm && typeof DungeonGen !== 'undefined' && !DungeonGen.isPointInsideRect(a.x, a.y, bossRm)) continue;
        return a;
      }
      return null;
    };

    const startSandSpearSnipe = (targetActor) => {
      const tgt = targetActor || tp;
      const lp = this.leadPos(tgt, 0.24);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.facing = Math.cos(aimA) >= 0 ? 1 : -1;
      const aimTg = {
        shape: 'line', visualOnly: true, goldTint: true,
        x: e.x, y: e.y - 12, angle: aimA, len: 820, width: 22, t: 0, dur: 0.48
      };
      this.telegraphs.push(aimTg);
      e.ssState = {
        kind: 'sand_spears', target: tgt, aimA, t: 0,
        firedCount: 0, shotsTotal: isP2 ? 3 : 1, aimTg
      };
      Pools.spawnFloat(e.x, e.y - 58, '🔱 PHI GIÁO CÁT!', '#f59e0b', 16, 0.9, true);
    };

    if (e.ssState) {
      const st = e.ssState;
      st.t += dt;
      // SKILL 1 — Phi Giáo Cát: gồng 0.48s tia ngắm vàng -> 1 giáo (P2: 3 giáo cách 0.26s), speed=960, 2.4x ATK, xuyên 35% Giáp
      if (st.kind === 'sand_spears') {
        const tgt = (st.target && !st.target.downed) ? st.target : tp;
        if (st.t < 0.36 && st.firedCount === 0) {
          const lp = this.leadPos(tgt, 0.20);
          st.aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
          e.facing = Math.cos(st.aimA) >= 0 ? 1 : -1;
          if (st.aimTg) { st.aimTg.x = e.x; st.aimTg.y = e.y - 12; st.aimTg.angle = st.aimA; }
        }
        while (st.firedCount < st.shotsTotal && st.t >= 0.48 + st.firedCount * 0.26) {
          if (st.firedCount > 0) {
            const lpN = this.leadPos(tgt, 0.20);
            st.aimA = Math.atan2(lpN.y - e.y, lpN.x - e.x);
            e.facing = Math.cos(st.aimA) >= 0 ? 1 : -1;
          }
          st.firedCount++;
          const sa = st.aimA;
          this.addEProj(Pools.allocEProj(
            e.x + Math.cos(sa) * 20, e.y - 12 + Math.sin(sa) * 20,
            Math.cos(sa) * 960, Math.sin(sa) * 960,
            12, 1.8, this.getEnemyEffAtk(e) * 2.4, '#f59e0b', 'boss_proj_sand_spear',
            { armorPen: 0.35 }
          ));
          for (let k = 0; k < 5; k++) {
            const pa = sa + rand(-0.4, 0.4);
            Pools.spawnParticle(e.x, e.y - 12, Math.cos(pa) * rand(120, 260), Math.sin(pa) * rand(120, 260), 0.24, '#fde047', 4);
          }
          SFX.play('shoot');
        }
        const totalDur = 0.48 + (st.shotsTotal - 1) * 0.26 + 0.16;
        if (st.t >= totalDur) {
          e.ssState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 2 — Cát Lún: 2–3 vùng (R=135, 5.5s), hút 95px/s, chậm -45%, tích >0.55s trói root 1.6s
      if (st.kind === 'quicksand_cast') {
        if (!st.cast && st.t >= 0.32) {
          st.cast = true;
          const lp = this.leadPos(tp, 0.34);
          const cnt = isP2 ? 3 : 2;
          const qPts = [clampBoss(lp.x, lp.y)];
          if (cnt >= 2) qPts.push(clampBoss(tp.x + rand(-210, 210), tp.y + rand(-180, 180)));
          if (cnt >= 3) qPts.push(clampBoss(e.x + rand(-240, 240), e.y + rand(-190, 190)));
          for (const qp of qPts) {
            this.addZone({
              type: 'quicksand_zone', isHazard: true,
              x: qp.x, y: qp.y, r: 135, life: 5.5, maxLife: 5.5, tick: 0.4, color: '#d97706'
            });
          }
          SFX.play('skill');
        }
        if (st.t >= 0.72) {
          e.ssState = null;
          e.atkCd = restCd;
        }
        return true;
      }
    }

    if (this.bossUlt) return true;

    const d2 = distSq(e.x, e.y, tp.x, tp.y);
    // Ưu tiên bắn ngay Phi Giáo Cát nếu phát hiện người chơi đang bị trói bởi Cát Lún!
    const rootedTarget = findRootedTarget();
    if (rootedTarget && e._rootSnipeCd <= 0 && d2 < 860 * 860) {
      e._rootSnipeCd = 3.2;
      startSandSpearSnipe(rootedTarget);
      return true;
    }

    e.atkCd -= dt * slowMult;
    if (e.atkCd <= 0 && d2 < 820 * 820) {
      if (rootedTarget) {
        e._rootSnipeCd = 3.2;
        startSandSpearSnipe(rootedTarget);
        return true;
      }
      const useQuicksand = ((e.pat || 0) % 2) === 1;
      e.pat = (e.pat || 0) + 1;
      if (useQuicksand) {
        const aimA = Math.atan2(tp.y - e.y, tp.x - e.x);
        e.facing = Math.cos(aimA) >= 0 ? 1 : -1;
        e.ssState = { kind: 'quicksand_cast', t: 0, cast: false };
        Pools.spawnFloat(e.x, e.y - 58, '🏜️ CÁT LÚN HOÀNG KIM!', '#d97706', 16, 0.95, true);
      } else {
        startSandSpearSnipe(tp);
      }
      return true;
    }

    // Pháp Sư giữ cự ly trung bình 170–360px nhẹ nhàng giữa các chiêu
    if (!isRooted) {
      const a = Math.atan2(tp.y - e.y, tp.x - e.x);
      e.facing = Math.cos(a) >= 0 ? 1 : -1;
      let mvDir = 0;
      if (d2 < 170 * 170) mvDir = -0.85;
      else if (d2 > 380 * 380) mvDir = 0.90;
      if (mvDir !== 0) {
        const bSpd = e.spd * slowMult;
        const nxt = clampBoss(e.x + Math.cos(a) * bSpd * mvDir * dt, e.y + Math.sin(a) * bSpd * mvDir * dt);
        const moved = this.moveEntityInWorld(e.x, e.y, nxt.x, nxt.y, e.r);
        e.x = moved.x; e.y = moved.y;
      }
    }
    return true;
  },

  /** Ch.III Mini-Boss 1 AI — Rồng Xương Sa Mạc (3 Chiêu: Hơi Thở Ma Trơi 70°, Mưa Cọc Xương, Lốc Cát + Xoắn Ốc <55% HP) */
  updateBoneDragonAI(e, tp, dt, m) {
    if (!tp || (e.stun || 0) > 0 || (e.freeze || 0) > 0) return false;
    const isRooted = (e.root || 0) > 0;
    const slowMult = (e.heavySlow > 0 ? 0.65 : e.frostRedSlow > 0 ? 0.72 : e.slow > 0 ? 0.62 : 1) * (e.runeSlow > 0 ? 0.80 : 1.0);
    const hpPct = e.hp / Math.max(1, e.maxHp);
    const prevPhase = e.phase || 1;
    const isP2 = hpPct < 0.55;
    e.phase = isP2 ? 2 : 1;
    if (e.phase > prevPhase) {
      SFX.play('boss');
      this.shake = Math.max(this.shake, 9);
      Pools.spawnFloat(e.x, e.y - 58, '🐉 CỔ LONG CUỒNG NỘ (<55% HP)!', '#2dd4bf', 18, 1.15, true);
      UI.toast('🔥 RỒNG XƯƠNG SA MẠC nổi giận (<55% HP): Lốc Cát & Mưa Xương Xoắn Ốc!', 'text-cyan-300');
    }

    const denRm = (this.dungeon && this.dungeon.boneGraveyard) ? this.dungeon.boneGraveyard.room : null;
    const clampDen = (bx, by) => denRm
      ? { x: clamp(bx, denRm.x + 68, denRm.x + denRm.w - 68), y: clamp(by, denRm.y + 68, denRm.y + denRm.h - 68) }
      : { x: clamp(bx, m.border + 68, m.w - m.border - 68), y: clamp(by, m.border + 68, m.h - m.border - 68) };
    const restCd = isP2 ? 0.95 : 1.25;
    const eAtk = this.getEnemyEffAtk(e);

    if (e.bdState) {
      const st = e.bdState;
      st.t += dt;

      // SKILL 1 — Hơi Thở Ma Trơi quét 70° dài 380px + 3 vệt lửa bone_fire_trail chậm -30%
      if (st.kind === 'spectral_breath') {
        if (st.t >= 1.32) {
          e.bdState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 2 — Mưa Cọc Xương boss_bone_spike (2 đợt x 4 cọc đón đầu leadPos, Xuất Huyết + Vỡ Giáp 4s)
      if (st.kind === 'bone_spike_rain') {
        const waveTimes = [0.06, 0.58];
        while (st.waves < 2 && st.t >= waveTimes[st.waves]) {
          st.waves++;
          const lp = this.leadPos(tp, 0.36);
          const baseA = Math.atan2(lp.y - tp.y, lp.x - tp.x) || st.aimA;
          const offsets = [
            [0, 0],
            [Math.cos(baseA + 1.2) * 85, Math.sin(baseA + 1.2) * 85],
            [Math.cos(baseA - 1.2) * 85, Math.sin(baseA - 1.2) * 85],
            [Math.cos(baseA) * 120, Math.sin(baseA) * 120]
          ];
          for (const [ox, oy] of offsets) {
            const pt = clampDen(lp.x + ox, lp.y + oy);
            this.telegraphs.push({
              x: pt.x, y: pt.y, r: 72, t: 0, dur: 0.65,
              dmg: eAtk * 1.15, vfxOnHit: 'bone_spike',
              bleedDur: 4.0, bleedDps: Math.max(8, Math.round(eAtk * 0.28)), armorBreakDur: 4.0
            });
          }
          SFX.play('skill');
        }
        if (st.t >= 1.05) {
          e.bdState = null;
          e.atkCd = restCd;
        }
        return true;
      }

      // SKILL 3 (<55% HP) — 2 Lốc Cát (mob_sand_vortex) + 12 boss_proj_bone xoắn ốc
      if (st.kind === 'sand_bone_maelstrom') {
        if (!st.cyclonesSpawned && st.t >= 0.16) {
          st.cyclonesSpawned = true;
          for (let ci = 0; ci < 2; ci++) {
            const ca = st.aimA + (ci === 0 ? -0.9 : 0.9);
            const cpPos = clampDen(e.x + Math.cos(ca) * 135, e.y + Math.sin(ca) * 135);
            this.addZone({
              type: 'sand_cyclone', isHazard: true, roomClamp: denRm,
              x: cpPos.x, y: cpPos.y, r: 78, life: 4.6, maxLife: 4.6, tick: 0.25,
              chaseSpd: 122, dmg: eAtk * 0.62, color: '#f59e0b'
            });
          }
          SFX.play('boss');
        }
        while (st.spiralSteps < 6 && st.t >= 0.12 + st.spiralSteps * 0.10) {
          const baseA = st.aimA + st.spiralSteps * (Math.PI / 6);
          st.spiralSteps++;
          for (let arm = 0; arm < 2; arm++) {
            const sa = baseA + arm * Math.PI;
            this.addEProj(Pools.allocEProj(
              e.x, e.y - 12, Math.cos(sa) * 340, Math.sin(sa) * 340,
              9.5, 2.5, eAtk * 0.95, '#eab308', 'boss_proj_bone'
            ));
          }
          SFX.play('shoot');
        }
        if (st.t >= 0.85) {
          e.bdState = null;
          e.atkCd = restCd;
        }
        return true;
      }
    }

    const d2 = distSq(e.x, e.y, tp.x, tp.y);
    e.atkCd -= dt * slowMult;
    if (e.atkCd <= 0 && d2 < 780 * 780) {
      const lp = this.leadPos(tp, 0.28);
      const aimA = Math.atan2(lp.y - e.y, lp.x - e.x);
      e.facing = Math.cos(aimA) >= 0 ? 1 : -1;

      let skillKind;
      if (isP2 && !e._p2MaelstromIntro) {
        e._p2MaelstromIntro = true;
        skillKind = 'sand_bone_maelstrom';
      } else {
        const mod = isP2 ? 3 : 2;
        const idx = (e.pat || 0) % mod;
        e.pat = (e.pat || 0) + 1;
        skillKind = idx === 0 ? 'spectral_breath' : idx === 1 ? 'bone_spike_rain' : 'sand_bone_maelstrom';
      }

      if (skillKind === 'spectral_breath') {
        const sweepRad = (70 * Math.PI) / 180;
        const sweepDir = ((e.pat || 0) % 2 === 0) ? 1 : -1;
        this.addZone({
          type: 'bone_breath_beam', isHazard: true, anchorBoss: e,
          x: e.x, y: e.y, angle: aimA - sweepDir * sweepRad * 0.5,
          sweepStart: aimA - sweepDir * sweepRad * 0.5, sweepEnd: aimA + sweepDir * sweepRad * 0.5,
          len: 380, w: 44, chargeDur: 0.45, totalDur: 1.30, life: 1.32, tick: 0.15,
          dmg: eAtk * 0.72, color: '#2dd4bf'
        });
        e.bdState = { kind: 'spectral_breath', t: 0 };
        Pools.spawnFloat(e.x, e.y - 58, '🔥 HƠI THỞ MA TRƠI 70°!', '#2dd4bf', 16, 0.95, true);
      } else if (skillKind === 'bone_spike_rain') {
        e.bdState = { kind: 'bone_spike_rain', t: 0, waves: 0, aimA };
        Pools.spawnFloat(e.x, e.y - 58, '🦴 MƯA CỌC XƯƠNG ĐÓN ĐẦU!', '#fde68a', 16, 0.95, true);
      } else {
        e.bdState = { kind: 'sand_bone_maelstrom', t: 0, cyclonesSpawned: false, spiralSteps: 0, aimA };
        Pools.spawnFloat(e.x, e.y - 58, '🌪️ LỐC CÁT & XƯƠNG XOẮN ỐC!', '#f59e0b', 16, 0.95, true);
      }
      return true;
    }

    if (!isRooted && d2 > (e.r + tp.r + 32) * (e.r + tp.r + 32)) {
      const a = Math.atan2(tp.y - e.y, tp.x - e.x);
      e.facing = Math.cos(a) >= 0 ? 1 : -1;
      const mvSpd = e.spd * slowMult;
      const nxt = clampDen(e.x + Math.cos(a) * mvSpd * dt, e.y + Math.sin(a) * mvSpd * dt);
      const moved = this.moveEntityInWorld(e.x, e.y, nxt.x, nxt.y, e.r);
      e.x = moved.x; e.y = moved.y;
    }
    return true;
  }
};

/** Global reusable helper exported cleanly for upcoming Mini-Boss encounters */
function dropMiniBossMaterial(tier, x, y, life = 120) {
  return Game.dropMiniBossMaterial(tier, x, y, life);
}

/** Global Story Objective Target Resolver (reuses internal buffer when outBuf omitted) */
function getActiveStoryTarget(game = Game, outBuf = null) {
  return (game && game.getActiveStoryTarget) ? game.getActiveStoryTarget(outBuf) : null;
}
