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
  fps: 60, _fpsFrames: 0, _fpsWinStart: 0,

  // Host monotonic integer netId generator & deterministic terrain seed
  nextNetId: 1,
  mapSeed: 1,
  pendingMapSeed: null,
  titleMotes: [],

  // Procedural Dungeon Maze & Boss Ritual / Arena State (Chapters 1..6)
  dungeon: null,
  dungeonState: null,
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
  nearbyInteract: null,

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
    const until = (Account.bossRespawnAt && Account.bossRespawnAt[mapId]) || 0;
    return Math.max(0, (until - Date.now()) / 1000);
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

  renderTitleBackdrop(t) {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = window.innerWidth || 1280, h = window.innerHeight || 720;
    ctx.save();
    // Sanctuary courtyard tile background
    ctx.fillStyle = MapPatterns[0] || '#2c2342';
    ctx.fillRect(0, 0, w, h);

    // Subtle animated sanctuary courtyard centerpiece (Waystone + 3 Chibi heroes gently breathing)
    const cx = w * 0.5, cy = h * 0.56;
    drawWaystone(ctx, cx, cy - 35, t);
    const activeId = Account.activeHeroId || 'kael';
    const companions = ['lyra', 'vesper', 'sylvan'].filter(id => id !== activeId).slice(0, 2);
    const hd = Account.heroes[activeId];
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    drawHeroVisual(ctx, companions[0], { x: cx - 175, y: cy + 55, time: t + 0.7, moving: false, facing: 1, showWeapon: true, scale: 1.05 });
    drawHeroVisual(ctx, companions[1], { x: cx + 175, y: cy + 55, time: t + 1.4, moving: false, facing: -1, showWeapon: true, scale: 1.05 });
    drawHeroVisual(ctx, activeId, {
      x: cx, y: cy + 78, time: t, moving: true, facing: 1, showWeapon: true,
      weaponType: hd && hd.stats ? hd.stats.weaponType : getHeroDef(activeId).signatureWeapon,
      weaponRarity: wep ? wep.rarity : 1, weaponSprite: wep ? wep.customSprite : null, scale: 1.28
    });

    // Floating mystical light motes
    for (const mt of this.titleMotes) {
      mt.x += mt.vx * 0.016; mt.y += mt.vy * 0.016;
      if (mt.y < -15) { mt.y = h + 15; mt.x = rand(0, w); }
      if (mt.x < -15) mt.x = w + 15; if (mt.x > w + 15) mt.x = -15;
      ctx.globalAlpha = mt.a * (0.65 + Math.sin(t * 3 + mt.x * 0.02) * 0.35);
      ctx.fillStyle = mt.c;
      ctx.beginPath(); ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Soft dark vignette for crisp title & button contrast
    const vig = ctx.createRadialGradient(cx, h * 0.45, Math.min(w, h) * 0.14, cx, h * 0.5, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(14, 10, 28, 0.48)');
    vig.addColorStop(0.65, 'rgba(12, 8, 24, 0.78)');
    vig.addColorStop(1, 'rgba(7, 5, 16, 0.94)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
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
    window.addEventListener('resize', () => this.resize());
    this.bindInputs();
    this.bindDropZone();
    this.initTouchJoystick();

    Account.load();
    this.resize();
    if (typeof Pools !== 'undefined' && Pools.applyQuality && Account.getQualityCaps) {
      Pools.applyQuality(Account.getQualityCaps());
    }
    UI.renderTitleScreen();
    UI.renderCharSelect();
    await SpriteMgr.init();
    UI.renderTitleScreen();

    // Auto-detect ?room=AETH-XXXX Co-op invite link -> 1-click Quick-Join Popup!
    const urlRoom = NetMgr.getAutoJoinRoomFromURL();
    if (urlRoom) {
      setTimeout(() => UI.openInviteQuickJoin(urlRoom), 220);
    }

    this.lastTime = performance.now();
    this._fpsWinStart = this.lastTime;
    requestAnimationFrame(t => this.masterLoop(t));
  },

  resize() {
    if (!this.canvas || !this.ctx) return;
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : null;
    const maxDpr = caps ? caps.maxDpr : 1.5;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (this.ctx.setTransform) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  bindInputs() {
    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Enter' && e.target.id === 'chatInput') { e.preventDefault(); UI.submitChat(); }
        if (e.key === 'Escape' && e.target.id === 'chatInput') UI.toggleChatBar(false);
        return;
      }
      const k = e.key.toLowerCase();
      Input.keys[k] = true;
      if (k === 'escape') {
        const pw = document.getElementById('pingWheel');
        if (pw && !pw.classList.contains('hidden')) { pw.classList.add('hidden'); return; }
        if (this.state === 'DIALOGUE') UI.closeDialogue();
        else if (this.state === 'MODAL') UI.closeModal();
        else if (this.state === 'SELECT') this.returnToTitle();
        else if (this.state === 'PLAYING') UI.openPause();
        return;
      }
      if (this.state === 'DIALOGUE' && (k === ' ' || k === 'enter' || k === 'f')) {
        UI.skipTypewriter();
        return;
      }
      if (this.state !== 'PLAYING') return;
      if (k === 'enter') { e.preventDefault(); UI.toggleChatBar(); return; }
      if (k === 't') { e.preventDefault(); UI.togglePingWheel(); return; }
      if (k === 'f') { if (NetMgr.isClient()) NetMgr.queueClientAction('f'); this.triggerInteract(); }
      else if (k === 'j') {
        if (!e.repeat) this.onManualAttackPress();
      }
      else if (k === ' ' || k === 'shift') { e.preventDefault(); this.tryDash(); }
      else if (k === 'q') { this.castSkill('Q'); }
      else if (k === 'e') { this.castSkill('E'); }
      else if (k === 'r') { this.castSkill('R'); }
      else if (k === 'h') this.usePotion();
      else if (k === 'i' || k === 'b' || k === 'c') UI.openInventory(Account.activeHeroId);
      else if (k === 'k') UI.openSkillTreeModal(Account.activeHeroId);
      else if (k === 'v') UI.openBestiaryModal();
      else if (k === 'l') UI.openQuestModal();
      else if (k === 'm') UI.openMapModal();
    });
    window.addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0; });
    this.canvas.addEventListener('mousemove', e => { Input.mx = e.clientX; Input.my = e.clientY; });
    this.canvas.addEventListener('mousedown', e => {
      if (e.button === 0 && this.state === 'PLAYING') {
        Input.atk = true;
        this.onManualAttackPress();
      }
    });
    window.addEventListener('mouseup', () => { Input.atk = false; });
    this.mini.addEventListener('click', () => { if (this.state === 'PLAYING') UI.openMapModal(); });
  },

  onManualAttackPress() {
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
    const wrap = document.getElementById('touchJoystickWrap');
    const base = document.getElementById('touchJoystickBase');
    const knob = document.getElementById('touchJoystickKnob');
    if (!wrap || !base || !knob) return;

    if ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860) wrap.classList.remove('hidden');
    window.addEventListener('touchstart', () => wrap.classList.remove('hidden'), { once: true });

    let activeTouchId = null;
    const maxR = 36;
    const updateKnob = (cx0, cy0) => {
      const rect = base.getBoundingClientRect();
      let dx = cx0 - (rect.left + rect.width / 2), dy = cy0 - (rect.top + rect.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      Input.joyX = d > 6 ? dx / maxR : 0; Input.joyY = d > 6 ? dy / maxR : 0;
    };
    const resetKnob = () => { activeTouchId = null; knob.style.transform = 'translate(0px, 0px)'; Input.joyX = 0; Input.joyY = 0; };

    base.addEventListener('touchstart', e => {
      e.preventDefault();
      if (activeTouchId === null && e.changedTouches.length) {
        activeTouchId = e.changedTouches[0].identifier;
        updateKnob(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
    }, { passive: false });
    window.addEventListener('touchmove', e => {
      if (activeTouchId === null) return;
      for (const t of e.changedTouches) if (t.identifier === activeTouchId) { updateKnob(t.clientX, t.clientY); break; }
    }, { passive: true });
    window.addEventListener('touchend', e => {
      if (activeTouchId === null) return;
      for (const t of e.changedTouches) if (t.identifier === activeTouchId) { resetKnob(); break; }
    });
    window.addEventListener('touchcancel', resetKnob);
  },

  bindDropZone() {
    const dz = document.getElementById('spriteDropZone');
    const scr = document.getElementById('charSelectScreen');
    ['dragenter', 'dragover'].forEach(ev => scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drop-active'); }));
    ['dragleave', 'drop'].forEach(ev => scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drop-active'); }));
    scr.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) SpriteMgr.handleFiles(e.dataTransfer.files, null); });
  },

  /* ==================== INSTANCED 7-MAP SYSTEM & FADE TRANSITION ==================== */
  enterChapter(chapterId, fromHostSync = false, forcedSeed = null) {
    return this.teleportToMap(chapterId, fromHostSync, forcedSeed);
  },

  teleportToMap(mapId, fromHostSync = false, forcedSeed = null) {
    if (this.transitioning) return false;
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
    const nextSeed = forcedSeed || (((Date.now() & 0xfffff) ^ (id * 7919)) >>> 0) || 1;
    if (NetMgr.isHost()) {
      NetMgr.emitChangeMap(id, nextSeed);
      this.portalVote = null;
    }
    this.transitioning = true;
    SFX.play('portal');
    const fade = document.getElementById('mapFadeOverlay');
    fade.style.opacity = '1';
    setTimeout(() => {
      this.loadMapInstance(id, true, nextSeed);
      fade.style.opacity = '0';
      setTimeout(() => { this.transitioning = false; }, 400);
    }, 400);
    return true;
  },

  loadMapInstance(mapId, showBanner = true, forcedSeed = null) {
    const baseMap = getMapDef(mapId);
    this.mapSeed = forcedSeed || this.pendingMapSeed || (((Date.now() & 0xfffff) ^ (baseMap.id * 7919)) >>> 0) || 1;
    this.pendingMapSeed = null;
    const rng = this.seededRng(this.mapSeed);
    const sRand = (a, b) => a + rng() * (b - a);

    // Procedural Dungeon Maze for Chapters I..VI (keeps Hub=0 and Endless Rift=7 unchanged!)
    if (!baseMap.isHub && !baseMap.isRift && typeof DungeonGen !== 'undefined') {
      const dg = DungeonGen.generate(baseMap.id, this.mapSeed);
      this.dungeon = dg;
      this.dungeonState = {
        discoveredRooms: { [dg.entRoom.id]: true },
        brokenSeals: [false, false, false],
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
        iceCrystalsHp: dg.iceCrystals.map(c => c.maxHp)
      };
      this.currentMap = {
        ...baseMap,
        w: dg.w, h: dg.h, border: dg.border,
        spawn: dg.spawn,
        returnPortal: dg.returnPortal,
        bossPos: dg.bossPos,
        nextPortal: baseMap.nextPortal ? { ...baseMap.nextPortal, x: dg.nextPortalPos.x, y: dg.nextPortalPos.y } : null
      };
    } else {
      this.dungeon = null;
      this.dungeonState = null;
      this.currentMap = baseMap;
    }

    const m = this.currentMap;
    Account.currentMapId = m.id;
    SFX.setTrack(m.id);

    // Clear all previous map entities completely & recycle pooled bullets (zero memory leak across map changes!)
    for (let i = 0; i < this.projs.length; i++) Pools.freeProj(this.projs[i]);
    for (let i = 0; i < this.eProjs.length; i++) Pools.freeEProj(this.eProjs[i]);
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.loots = []; this.pickups = [];
    this.slashArcs = []; this.beams = [];
    this.mazeCheckpoint = null;
    this.bossForeshadow = null;
    this.bossCutscene = null;
    this.bossUlt = null;
    this.camZoom = 1.0;
    this.targetCamZoom = 1.0;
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
    this.activeBoss = null; this.activeEvent = null;
    this.monolith = null; this.devilShrine = null; this.rescueState = null;
    this.eventTimer = 28;

    // Endless Rift initialization (Map 7): Full-Clear All Monsters + Mandatory Surprise Event + Guardian!
    if (m.isRift && !NetMgr.isClient()) {
      const nextFloor = (this.riftState && this.riftState.advanceTo) ? this.riftState.advanceTo : Math.max(1, (Account.maxRiftFloor || 0) + 1);
      const coopScale = this.getCoopScaling();
      const totalMobs = Math.round((16 + Math.min(28, nextFloor * 3)) * coopScale.mobCountMult);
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
      if (m.isHub) cp.hp = cp.maxHp;
    }

    // Build Map-Specific Props & NPCs (deterministic seeded props + safe spawn check!)
    this.props = [];
    this.mapNpcs = [];
    if (m.isHub) {
      this.props.push({ x: 900, y: 1180, type: 'fountain' });
      this.mapNpcs.push(
        { ...NPCS.eldrin, x: NPCS.eldrin.x, y: NPCS.eldrin.y },
        { ...NPCS.borin, x: NPCS.borin.x, y: NPCS.borin.y },
        { ...NPCS.seraphina, x: NPCS.seraphina.x, y: NPCS.seraphina.y }
      );
      for (const [tx, ty] of [[320,380],[1480,380],[320,1420],[1480,1420]]) {
        this.props.push({ x: tx, y: ty, type: 'tree' });
      }
    } else if (this.dungeon) {
      const dg = this.dungeon;
      this.dungeonVerified = DungeonGen.verifyDungeonSpawns(dg, this.dungeonState);
      for (const rm of dg.rooms) {
        if (rm.type === 'boss' || rm.type === 'hazard') continue;
        for (let k = 0; k < 3; k++) {
          const px = rm.x + 65 + rng() * (rm.w - 130);
          const py = rm.y + 65 + rng() * (rm.h - 130);
          if (dist(px, py, rm.cx, rm.cy) < 120) continue;
          const sp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, px, py, 16, rm, { rng });
          const type = m.id === 1 ? (k % 2 === 0 ? 'tree' : 'rock')
            : m.id === 2 ? (k % 2 === 0 ? 'mushroom' : 'tree')
            : m.id === 3 ? (k % 2 === 0 ? 'cactus' : 'rock')
            : m.id === 5 ? (k % 2 === 0 ? 'pinetree' : 'rock')
            : m.id === 6 ? 'crystal' : 'rock';
          this.props.push({ x: sp.x, y: sp.y, type });
        }
      }
      this.monolith = { x: dg.monolithPos.x, y: dg.monolithPos.y, radius: 380, active: false, done: false, timer: 45, wave: 0, laserAngle: 0 };
      this.devilShrine = { x: dg.shrinePos.x, y: dg.shrinePos.y, used: false };
      if (dg.shadeRoomPos) {
        const shP = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, dg.shadeRoomPos.x, dg.shadeRoomPos.y, 18);
        this.mapNpcs.push({ ...NPCS.shade, x: shP.x, y: shP.y });
      }
      const kx = dg.knightPos.x, ky = dg.knightPos.y;
      const kRm = DungeonGen.findRoomAt(dg, kx, ky);
      this.rescueState = { x: kx, y: ky, rescued: false, talked: false, ambushIds: [] };
      this.mapNpcs.push({ ...NPCS.knight, x: kx, y: ky, isRescue: true });
      if (!NetMgr.isClient()) {
        const wtM = Math.pow(1.42, Account.worldTier - 1);
        for (let i = 0; i < 4; i++) {
          const a = (Math.PI * 2 / 4) * i;
          const lv = m.lvMin + (Account.worldTier - 1) * 14;
          const hp = Math.round((50 + lv * 18) * wtM);
          const netId = this.allocNetId();
          const mp = DungeonGen.findSafeSpawnPoint(dg, this.dungeonState, kx + Math.cos(a) * 84, ky + Math.sin(a) * 84, 16, kRm);
          this.rescueState.ambushIds.push(netId);
          this.enemies.push({
            id: netId, netId, mType: m.mobTypes[i % m.mobTypes.length], mapId: m.id,
            x: mp.x, y: mp.y, lastSafeX: mp.x, lastSafeY: mp.y, vx: 0, vy: 0, r: 16, level: lv,
            hp, maxHp: hp, atk: Math.round((8 + lv * 2.1) * wtM), def: Math.round(lv * 1.1),
            spd: 92, isElite: false, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
          });
        }
      }
      if (NetMgr.isHost() && NetMgr.emitDungeonState) {
        NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }
    } else {
      // Endless Rift (Map 7)
      for (let i = 0; i < 64; i++) {
        const px = sRand(m.border + 90, m.w - m.border - 90);
        const py = sRand(m.border + 90, m.h - m.border - 90);
        if (dist(px, py, m.spawn.x, m.spawn.y) < 320) continue;
        this.props.push({ x: px, y: py, type: 'crystal' });
      }
    }

    this.initWeatherParticles(m);
    if (showBanner) this.showChapterBanner(m);

    const btnHub = document.getElementById('btnReturnHub');
    if (btnHub) btnHub.classList.toggle('hidden', m.isHub);
    if (NetMgr.isClient() && NetMgr.notifyMapReady) NetMgr.notifyMapReady(m.id);
    if (typeof UI !== 'undefined' && UI.updateOnboardingGuide) UI.updateOnboardingGuide();
    Account.save(false);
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
      sand: '#fcd34d', embers: '#fb923c', snow: '#e0f2fe', void: '#c084fc'
    };
    const col = cols[m.weather] || '#fff';
    for (let i = 0; i < count; i++) {
      this.weatherPts.push({
        x: rand(0, w), y: rand(0, h),
        vx: m.weather === 'sand' ? -240 : m.weather === 'snow' ? -35 : m.weather === 'leaves' ? 35 : rand(-14, 14),
        vy: m.weather === 'embers' || m.weather === 'void' || m.weather === 'goldmotes' ? -rand(22, 55)
          : m.weather === 'spores' ? rand(-16, 16)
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
    } else {
      document.getElementById('chapterNum').textContent = m.chapter;
      document.getElementById('chapterName').textContent = m.name.toUpperCase();
      document.getElementById('chapterSub').textContent = m.isHub
        ? 'Khu Vực An Toàn • Gặp NPC Học Giả Eldrin, Thợ Rèn Borin & Nữ Tu Sĩ Seraphina'
        : `Cấp khuyến nghị ${m.lvMin}–${m.lvMax} • Boss: ${m.bossName}`;
    }
    el.classList.remove('hidden', 'chapter-banner-anim');
    void el.offsetWidth;
    el.classList.add('chapter-banner-anim');
    setTimeout(() => el.classList.add('hidden'), 2850);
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
      facing: 1, aimAngle: 0, moving: false,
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
        skelFrenzy: 0, bloodRush: 0, stealthCrit: 0, undying: 0, crystalArmor: 0, dragonForm: 0,
        sylvanSwift: 0, resonance: 0
      },
      ghosts: [],
      stats: hd.stats,
      weapon: hd.equip.weapon,
      skillLevels: hd.skillLevels || { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 },
      skillBranches: hd.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null }
    };

    const ts = document.getElementById('titleScreen');
    if (ts) ts.classList.add('hidden');
    document.getElementById('charSelectScreen').classList.add('hidden');
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('dialogueOverlay').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.remove('hidden');

    this.state = 'PLAYING';
    this.loadMapInstance(Account.currentMapId || 0, true);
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
    UI.renderCharSelect();
  },

  returnToSelect() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (this.p) this.syncBackToAccount();
    if (!NetMgr.isCoop()) {
      this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
      this.telegraphs = []; this.zones = []; this.beams = []; this.activeBoss = null;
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
    UI.renderCharSelect();
  },

  returnToTitle() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (this.p) this.syncBackToAccount();
    else Account.save(false);
    if (NetMgr.isCoop()) NetMgr.disconnect(true);
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.beams = []; this.slashArcs = [];
    this.loots = []; this.pickups = []; this.activeBoss = null; this.activeEvent = null;
    this.portalVote = null; this.transitioning = false;
    Pools.clear();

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

  respawnAtHub() {
    if (!this.p) return;
    const hd = Account.heroes[this.p.id];
    Account.computeHeroStats(this.p.id);
    this.p.hp = hd.stats.maxHp;
    this.p.mp = hd.stats.maxMp;
    this.p.shield = 0;
    this.p.combo = 0;
    this.p.downed = false;
    document.getElementById('deathOverlay').classList.add('hidden');
    this.state = 'PLAYING';
    this.loadMapInstance(0, true);
    UI.toast('🏛️ Nữ Tu Sĩ Seraphina đã hồi sinh đầy HP & Mana tại Thánh Địa!', 'text-pink-300');
  },

  respawnAtCampfire() {
    if (!this.p || !this.mazeCheckpoint) { this.respawnAtHub(); return; }
    const hd = Account.heroes[this.p.id];
    Account.computeHeroStats(this.p.id);
    const cfRm = this.dungeon ? DungeonGen.findRoomAt(this.dungeon, this.mazeCheckpoint.x, this.mazeCheckpoint.y) : null;
    const sp = this.dungeon
      ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, this.mazeCheckpoint.x, this.mazeCheckpoint.y, 18, cfRm)
      : { x: this.mazeCheckpoint.x, y: this.mazeCheckpoint.y };
    this.p.hp = hd.stats.maxHp;
    this.p.mp = hd.stats.maxMp;
    this.p.shield = Math.round(hd.stats.maxHp * 0.25);
    this.p.x = sp.x; this.p.y = sp.y;
    this.p.lastSafeX = sp.x; this.p.lastSafeY = sp.y;
    this.p.iFrame = 2.0;
    this.p.downed = false;
    document.getElementById('deathOverlay').classList.add('hidden');
    this.state = 'PLAYING';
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
    if (this.autoAim) {
      // Aim at nearest enemy OR Void Meteor Rift Crystal (supports both Host & Co-op Client!)
      let best = null, bd = 640;
      const enemyList = NetMgr.isClient()
        ? [...NetInterpolator.getRemoteEnemies().values()]
        : this.enemies;
      for (const e of enemyList) {
        if (e.hp <= 0) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      const cEv = NetMgr.isClient() && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
      const crystals = (cEv && cEv.k === 'meteor_storm')
        ? (cEv.cr || [])
        : (this.activeEvent && this.activeEvent.type === 'meteor_storm' ? (this.activeEvent.crystals || []) : []);
      for (const cr of crystals) {
        if (cr.hp <= 0) continue;
        const d = dist(p.x, p.y, cr.x, cr.y);
        if (d < bd) { bd = d; best = cr; }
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
    for (const e of NetInterpolator.getRemoteEnemies().values()) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) < maxD) return true;
    }
    return false;
  },

  tryDash() {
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
        Pools.spawnFloat(actor.x, actor.y - 44, '✨ PHẢN ĐÒN! (-2s CD)', '#fde047', 15, 0.85, true);
        if (NetMgr.isHost()) NetMgr.emitVfxAoe(actor.x, actor.y, 78, '#fde047');
        if (isLocal) SFX.play('crit');
      }
    }

    // DASH Branch B (Lv.2+): Elemental Trail zone left at dash start
    if (dashMod.elemTrail && !this.currentMap.isHub) {
      const elemCol = (typeof SkillTreeSys !== 'undefined' && SkillTreeSys.getHeroTree(actor.heroId || actor.id).color) || '#fb923c';
      this.zones.push({
        type: 'dash_trail', ownerId: actor.peerId || actor.id, ownerActor: actor,
        x: actor.x, y: actor.y, r: 66, life: 2.6, tick: 0, mult: 0.65, color: elemCol,
        status: dashMod.element === 'frost' ? 'freeze' : dashMod.element === 'poison' ? 'poison' : 'burn'
      });
    }
    return true;
  },

  usePotion() {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.potCd > 0 || Account.potions <= 0 || (p.hp >= st.maxHp && p.mp >= st.maxMp)) return;
    Account.potions--;
    p.potCd = 4.8;
    const healAmt = Math.round(st.maxHp * 0.48);
    this.healActor(p, healAmt);
    if (NetMgr.isClient()) NetMgr.notifyClientHeal(healAmt, false);
    const mpGain = Math.min(st.maxMp - p.mp, Math.round(st.maxMp * 0.45));
    if (mpGain > 0) {
      p.mp = Math.min(st.maxMp, p.mp + mpGain);
      Pools.spawnFloat(p.x, p.y - 52, `+${Math.round(mpGain)} MP`, '#38bdf8', 14, 0.78, false);
    }
    SFX.play('equip');
  },

  healPlayer(amt) {
    this.healActor(this.p, amt);
  },

  healActor(actor, amt) {
    if (!actor || amt <= 0) return;
    const st = this.getActorStats(actor);
    const heroId = actor.heroId || actor.id;
    const maxHp = st.maxHp || actor.maxHp || 200;
    const missing = Math.max(0, maxHp - actor.hp);
    const actualHeal = Math.min(missing, amt);
    actor.hp += actualHeal;
    if (heroId === 'vlad' && amt > missing) {
      const vladMod = this.getActorSkillMods(actor, 'BASIC');
      const capMult = vladMod.branch === 'A' ? 0.9 * vladMod.branchPower : 0.6;
      actor.shield = Math.min(maxHp * capMult, (actor.shield || 0) + (amt - missing) * 0.85);
    }
    if (actualHeal >= 4 && (actor === this.p || !NetMgr.isClient())) {
      Pools.spawnFloat(actor.x, actor.y - 36, `+${fmt(actualHeal)} HP`, '#4ade80', 15, 0.78, false);
    }
  },

  /* ==================== PROXIMITY INTERACTION ([F]) ==================== */
  detectInteractable() {
    const p = this.p, m = this.currentMap;
    this.nearbyInteract = null;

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

    // 2. Hub Waystone
    if (m.isHub && m.waystone && dist(p.x, p.y, m.waystone.x, m.waystone.y) <= 95) {
      this.nearbyInteract = { kind: 'waystone', label: 'Mở Bàn Đá Dịch Chuyển (7 Vùng Đất)' };
      return;
    }

    // 3. Portals
    if (m.returnPortal && dist(p.x, p.y, m.returnPortal.x, m.returnPortal.y) <= 82) {
      this.nearbyInteract = { kind: 'portal', target: 0, label: 'Quay về Thánh Địa Aetheria' };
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
      for (const ch of dg.chests) {
        if (!ds.openedChests[ch.id] && dist(p.x, p.y, ch.x, ch.y) <= 92) {
          this.nearbyInteract = { kind: 'maze_chest', chest: ch, label: '🎁 Mở Rương Kho Báu Sử Thi+' };
          return;
        }
      }
      if (ds.bossRitualState === 'idle' && dg.bossPos && dist(p.x, p.y, dg.bossPos.x, dg.bossPos.y) <= 115) {
        if (m.id === 5 && ds.iceCrystalsHp.some(hp => hp > 0)) {
          this.nearbyInteract = { kind: 'info', label: `❄️ Hãy đánh vỡ 3 Trụ Băng quanh phòng trước (${ds.iceCrystalsHp.filter(h => h <= 0).length}/3)!` };
        } else {
          this.nearbyInteract = { kind: 'boss_ritual', label: `☠️ Kích Hoạt Nghi Thức Triệu Hồi: ${m.bossName}!` };
        }
        return;
      }
    }

    // 4. Cursed Monolith (Event 2)
    if (this.monolith && !this.monolith.active && !this.monolith.done && dist(p.x, p.y, this.monolith.x, this.monolith.y) <= 92) {
      this.nearbyInteract = { kind: 'monolith', label: 'Kích hoạt Đấu Trường Phong Ấn (45s)' };
      return;
    }

    // 5. Devil's Bargain Shrine (Event 5)
    if (this.devilShrine && !this.devilShrine.used && dist(p.x, p.y, this.devilShrine.x, this.devilShrine.y) <= 92) {
      this.nearbyInteract = { kind: 'devil', label: 'Xem Giao Kèo Ác Quỷ (3 phút)' };
      return;
    }

    // 6. Caravan Giant Chest (Event 4)
    if (this.activeEvent && this.activeEvent.type === 'caravan' && this.activeEvent.chest && !this.activeEvent.chest.opened) {
      if (dist(p.x, p.y, this.activeEvent.chest.x, this.activeEvent.chest.y) <= 95) {
        this.nearbyInteract = { kind: 'caravan_chest', label: 'Mở Rương Khổng Lồ (50% Bẫy Mimic!)' };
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
      UI.openDialogue(it.npc.id);
    } else if (it.kind === 'waystone') {
      UI.openMapModal();
    } else if (it.kind === 'portal') {
      this.teleportToMap(it.target);
    } else if (['campfire', 'shortcut_lever', 'stele', 'maze_chest', 'boss_ritual'].includes(it.kind)) {
      if (NetMgr.isClient()) {
        NetMgr.sendClientAction({ type: 'INTERACT', kind: it.kind });
      } else {
        this.executeDungeonInteract(it.kind, it, this.p);
      }
    } else if (it.kind === 'monolith') {
      this.startMonolithEvent();
    } else if (it.kind === 'devil') {
      UI.openDevilPactModal();
    } else if (it.kind === 'caravan_chest') {
      this.openCaravanChest();
    } else if (it.kind === 'rift_next') {
      this.riftState.advanceTo = this.riftState.floor + 1;
      this.teleportToMap(7);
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
      weaponShape: actor.weaponShape || hDef.weaponShape || 'arc',
      weaponType: actor.weaponType || hDef.signatureWeapon,
      lifesteal: actor.lifesteal || 0,
      hasSignature: !!actor.hasSignature,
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

    const qiSpd = heroId === 'ryujin' ? (1 + (actor.qiStacks || 0) * 0.05) : 1;
    const bloodSpd = buffs.bloodRush > 0 ? 1.25 : 1;
    const dragonSpd = buffs.dragonForm > 0 ? 1.40 : 1;
    const sylvanSpd = buffs.sylvanSwift > 0 ? 1.50 : 1;
    const auraSpd = buffs.resonance > 0 ? 1.35 : 1;
    let basicSpd = 1.0;
    if (basicMod.branch === 'A' && (heroId === 'kael' || heroId === 'sylvan' || heroId === 'vance')) basicSpd += 0.18 * basicMod.branchPower;
    if (basicMod.branch === 'A' && heroId === 'ragnar' && actor.hp < (st.maxHp || actor.maxHp) * 0.6) basicSpd += 0.25 * basicMod.branchPower;

    const cdSec = 1 / Math.max(0.45, st.atkSpd * qiSpd * bloodSpd * dragonSpd * sylvanSpd * auraSpd * basicSpd);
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

    const actorId = this.getActorId(actor);
    const hasInferno = wep && wep.uniqueEffect === 'inferno_wave';
    const isSig = !!st.hasSignature;
    const rangeScale = basicMod.rangeMult || 1;
    const effRange = (st.range || 105) * rangeScale * (heroId === 'vlad' && basicMod.branch === 'B' ? 1.25 : 1) * (heroId === 'ryujin' && basicMod.branch === 'B' ? 1.22 : 1);
    const dmgScale = (basicMod.dmgMult || 1) * (heroId === 'ragnar' && basicMod.awakened && actor.hp < (st.maxHp || actor.maxHp) * 0.4 ? 1.35 : 1);

    // Check stealth/primed one-shot empowerments
    const isStealthCrit = buffs.stealthCrit > 0;
    if (isStealthCrit && !visualOnly) buffs.stealthCrit = 0;

    if (!visualOnly && NetMgr.isHost()) {
      NetMgr.emitCombatVfx(actorId, 'ATK', 'BASIC', actor.x, actor.y, aim, st.weaponType, heroId, basicMod.branch, basicMod.lv);
    }

    const pushProj = (opts) => {
      this.projs.push(Pools.allocProj({
        ownerId: actorId,
        ownerActor: actor,
        flatAtk: st.atk,
        visualOnly: !!visualOnly,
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
          this.hitEnemy(te, 1.8, 'stun', st.atk, false, 1.0, actor);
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
      if ((isSig || basicMod.awakened) && actor.atkCount % 3 === 0) {
        if (!visualOnly) actor.shield = Math.min(st.maxHp, (actor.shield || 0) + st.maxHp * 0.08);
        const cnt = basicMod.awakened ? 3 : 1;
        for (let i = 0; i < cnt; i++) {
          const wa = aim + (cnt === 3 ? (i - 1) * 0.26 : 0);
          pushProj({ x: actor.x + Math.cos(wa) * 22, y: actor.y + Math.sin(wa) * 22, vx: Math.cos(wa) * 630, vy: Math.sin(wa) * 630, r: 20, life: 0.54, mult: 1.45 * dmgScale, pierce: 99, color: '#60a5fa', vfx: 'holy_wave' });
        }
      }
    }
    if (heroId === 'ryujin') {
      if (isSig && actor.atkCount % 3 === 0 && !visualOnly) {
        this.aoe(actor.x, actor.y, 130, 1.35 * dmgScale, '#fb923c', 'burn', 0, false, st.atk, actor);
      }
      if (buffs.dragonForm > 0 || (basicMod.awakened && (actor.qiStacks || 0) >= 5)) {
        const waveMult = (buffs.dragonForm > 0 ? 1.35 : 0.75) * dmgScale;
        const critF = buffs.dragonForm > 0 && basicMod.awakened;
        pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 680, vy: Math.sin(aim) * 680, r: buffs.dragonForm > 0 ? 22 : 13, life: 0.48, mult: waveMult, pierce: 99, forceCrit: critF, color: '#fb923c', status: 'burn', vfx: 'dragon_wave' });
      }
    }
    if (heroId === 'nova' && isSig && actor.atkCount % 3 === 0 && !visualOnly) {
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
      pushProj({ x: actor.x + Math.cos(aim) * 20, y: actor.y + Math.sin(aim) * 20, vx: Math.cos(aim) * 650, vy: Math.sin(aim) * 650, r: 22, life: 0.55, mult: 1.45 * dmgScale, pierce: 99, color: '#f43f5e', status: 'bleed', drainHeal: true, vfx: 'wave' });
    }

    const baseStatus = hasInferno ? 'burn' : heroId === 'freya' ? 'slow' : heroId === 'morwen' ? 'poison'
      : ((heroId === 'vlad' && (isSig || basicMod.branch === 'B')) || (heroId === 'vesper' && basicMod.branch === 'B')) ? 'bleed'
      : (heroId === 'nova' && basicMod.branch === 'B') ? 'burn' : null;
    const shape = st.weaponShape || 'arc';
    const extraForceCrit = isStealthCrit;
    const extraCritMult = isStealthCrit ? 2.5 : 1.0;

    if (st.ranged) {
      if (actor === this.p) SFX.play('shoot');
      const vance4th = heroId === 'vance' && ((actor.atkCount % 4 === 0) || actor.primed4thShot);
      if (heroId === 'vance' && actor.primed4thShot && !visualOnly) actor.primed4thShot = false;

      if (shape === 'burst3') {
        const cnt = (heroId === 'sylvan' && basicMod.awakened && actor.atkCount % 3 === 0) ? 5 : 3;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.14;
          pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 7, life: effRange / 820, mult: 0.65 * dmgScale, explodeR: (heroId === 'nova' && basicMod.branch === 'B') ? 55 : 0, forceCrit: extraForceCrit, extraMult: extraCritMult, status: baseStatus, vfx: heroId === 'nova' ? 'bullet' : 'arrow' });
        }
        if (heroId === 'nova' && basicMod.awakened && actor.atkCount % 3 === 0) {
          const bx = actor.x + Math.cos(aim) * effRange, by = actor.y + Math.sin(aim) * effRange;
          this.beams.push({ x1: actor.x, y1: actor.y - 6, x2: bx, y2: by, life: 0.16, maxLife: 0.16, color: '#facc15', jagged: true });
          if (!visualOnly) this.hitLine(actor.x, actor.y, bx, by, 24, 1.35 * dmgScale, 'burn', actor);
        }
      } else if (shape === 'homing_pair') {
        const cnt = ((heroId === 'nyx' && isSig) ? 3 : 2) + ((heroId === 'nyx' && basicMod.branch === 'A') ? 1 : 0);
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.30;
          pushProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 9, life: 1.15,
            mult: 0.78 * dmgScale, homing: true, explodeR: (heroId === 'nyx' && basicMod.awakened && actor.atkCount % 3 === 0) ? 75 : 0,
            extraPen: (heroId === 'nyx' && basicMod.branch === 'B') ? 0.15 : 0,
            status: (heroId === 'nyx' && basicMod.branch === 'B') ? 'slow' : baseStatus, vfx: 'galaxy_orb'
          });
        }
      } else if (shape === 'beam') {
        const bx = actor.x + Math.cos(aim) * effRange, by = actor.y + Math.sin(aim) * effRange;
        this.beams.push({ x1: actor.x, y1: actor.y - 6, x2: bx, y2: by, life: 0.18, maxLife: 0.18, color: heroId === 'freya' ? '#38bdf8' : col, jagged: heroId === 'nova' });
        if (!visualOnly) {
          const freya4th = heroId === 'freya' && basicMod.awakened && actor.atkCount % 4 === 0;
          this.hitLine(actor.x, actor.y, bx, by, 26, ((heroId === 'freya' && isSig) ? 1.25 : 1.05) * dmgScale, freya4th ? 'freeze' : baseStatus, actor);
          if (heroId === 'freya' && basicMod.branch === 'A') this.aoe(bx, by, 72, 0.45 * dmgScale, '#7dd3fc', 'slow', 0, false, st.atk, actor);
        }
      } else if (shape === 'orb') {
        const spd = (heroId === 'lyra' && basicMod.branch === 'A') ? 760 : 600;
        let explodeR = (heroId === 'lyra' && isSig) ? 105 : 72;
        if (heroId === 'lyra' && basicMod.branch === 'B') explodeR = Math.round(explodeR * 1.35);
        pushProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * spd, vy: Math.sin(aim) * spd,
          r: 12, life: effRange / spd, mult: 1.08 * dmgScale, explodeR,
          homing: heroId === 'lyra' && basicMod.awakened,
          mpOnHit: (heroId === 'lyra' && basicMod.branch === 'B') ? 2 : 0,
          status: baseStatus, vfx: 'star_orb'
        });
        if (heroId === 'lyra' && basicMod.branch === 'A' && actor.atkCount % 2 === 0) {
          const a2 = aim + (Math.random() < 0.5 ? 0.18 : -0.18);
          pushProj({ x: actor.x, y: actor.y, vx: Math.cos(a2) * 740, vy: Math.sin(a2) * 740, r: 8, life: 0.65, mult: 0.62 * dmgScale, homing: true, explodeR: 48, color: '#e879f9', vfx: 'star_orb' });
        }
      } else if (shape === 'homing_skull') {
        pushProj({ x: actor.x, y: actor.y, vx: Math.cos(aim) * 520, vy: Math.sin(aim) * 520, r: 11, life: 1.3, mult: 1.1 * dmgScale, homing: true, color: '#84cc16', status: 'poison', explodeR: (heroId === 'morwen' && basicMod.branch === 'A') ? 68 : 0, vfx: 'skull' });
      } else if (shape === 'shuriken') {
        pushProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * 860, vy: Math.sin(aim) * 860, r: 9, life: effRange / 860,
          mult: 0.98 * dmgScale, pierce: 3, forceCrit: extraForceCrit, extraMult: extraCritMult, status: baseStatus, vfx: 'shuriken'
        });
      } else {
        const speed = (heroId === 'vance' && isSig) || (basicMod.branch === 'A' && heroId === 'sylvan') ? 980 : 800;
        const pierce = vance4th ? 99 : (((heroId === 'sylvan' && isSig) ? 2 : 1) + (heroId === 'sylvan' && basicMod.branch === 'B' ? 2 : 0));
        const fanCnt = (heroId === 'sylvan' && basicMod.awakened && actor.atkCount % 3 === 0) ? 3 : 1;
        for (let f = 0; f < fanCnt; f++) {
          const fa = aim + (fanCnt === 3 ? (f - 1) * 0.16 : 0);
          const vanceCritExtra = (vance4th && heroId === 'vance' && basicMod.branch === 'B') ? 1.45 : 1.0;
          pushProj({
            x: actor.x + Math.cos(fa) * 18, y: actor.y + Math.sin(fa) * 18,
            vx: Math.cos(fa) * speed, vy: Math.sin(fa) * speed,
            r: vance4th ? 13 : 8.5, life: effRange / speed,
            mult: (vance4th ? 1.38 : 1.02) * dmgScale, pierce,
            forceCrit: vance4th || extraForceCrit,
            extraMult: extraCritMult * vanceCritExtra,
            longRangeBonus: (heroId === 'sylvan' && isSig),
            explodeR: (vance4th && heroId === 'vance' && basicMod.awakened) ? 95 : ((heroId === 'nova' && basicMod.branch === 'B') ? 55 : 0),
            originX: actor.x, originY: actor.y,
            color: vance4th ? '#fde047' : col, status: (heroId === 'sylvan' && basicMod.branch === 'B') ? 'slow' : baseStatus,
            vfx: vance4th ? 'vance4th' : (heroId === 'vance' || heroId === 'nova') ? 'bullet' : 'arrow'
          });
        }
      }
      if (!visualOnly) {
        this.hitDungeonTargets(actor.x + Math.cos(aim) * 55, actor.y + Math.sin(aim) * 55, 48, st.atk, false, vance4th || isStealthCrit);
      }
      return true;
    }

    // Melee Attack Execution
    if (actor === this.p) SFX.play('swing');
    if (shape === 'thrust') {
      const tx = actor.x + Math.cos(aim) * effRange, ty = actor.y + Math.sin(aim) * effRange;
      this.beams.push({ x1: actor.x, y1: actor.y - 4, x2: tx, y2: ty, life: 0.14, maxLife: 0.14, color: col });
      if (!visualOnly) this.hitLine(actor.x, actor.y, tx, ty, 30, 1.15 * dmgScale, baseStatus, actor);
      return true;
    }
    if (shape === 'aura_pulse' || shape === 'slam') {
      const stEff = shape === 'slam' ? 'stun' : baseStatus;
      if (!visualOnly) {
        this.aoe(actor.x, actor.y, effRange * 0.78, (shape === 'slam' ? 1.25 : 1.02) * dmgScale, col, stEff, shape === 'slam' ? 50 : 0, false, st.atk, actor);
      } else {
        this.slashArcs.push({ x: actor.x, y: actor.y, angle: 0, r: effRange * 0.78, life: 0.24, maxLife: 0.24, color: col, full: true });
      }
      return true;
    }

    const arcSpan = shape === 'reap' ? 2.15 : shape === 'wide_arc' ? 1.55 : 1.18;
    const hitsCount = shape === 'double_arc' ? 2 : 1;
    this.slashArcs.push({ x: actor.x, y: actor.y, angle: aim, r: effRange, span: arcSpan, life: 0.16, maxLife: 0.16, color: hasInferno ? '#fb923c' : col, xSlash: heroId === 'vesper' || shape === 'double_arc' });
    if (visualOnly) return true;

    const knock = (shape === 'heavy_arc' || (heroId === 'ragnar' && isSig) || (heroId === 'ryujin' && basicMod.branch === 'B' && actor.atkCount % 3 === 0)) ? 75 : 0;
    const meleeStatus = (heroId === 'ryujin' && basicMod.branch === 'B' && actor.atkCount % 3 === 0) ? 'burn' : baseStatus;
    let didHit = false;

    const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
      ? SpatialGrid.query(actor.x, actor.y, effRange + 28, _gridBufProj)
      : this.enemies;
    for (let h = 0; h < hitsCount; h++) {
      const mult = (hitsCount === 2 ? 0.56 : 1.0) * dmgScale;
      for (let ei = 0; ei < cands.length; ei++) {
        const e = cands[ei];
        if (!e || e.hp <= 0) continue;
        if (dist(actor.x, actor.y, e.x, e.y) <= effRange + e.r) {
          const da = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - actor.y, e.x - actor.x) - aim), Math.cos(Math.atan2(e.y - actor.y, e.x - actor.x) - aim)));
          if (da < arcSpan) {
            didHit = true;
            if (heroId === 'kael' && basicMod.branch === 'B') {
              e.armorBreak = Math.max(e.armorBreak || 0, 3.5);
              actor.shield = Math.min(st.maxHp, (actor.shield || 0) + st.maxHp * 0.025);
            }
            if (heroId === 'morwen' && basicMod.branch === 'A') {
              e.poison = 4.5; e.poisonDmg = Math.max(8, Math.round(st.atk * 0.55));
            }
            this.hitEnemy(e, mult, meleeStatus, st.atk, extraForceCrit, extraCritMult, actor);
            if (knock > 0 && !e.isBoss && e.hp > 0) {
              const ka = Math.atan2(e.y - actor.y, e.x - actor.x);
              const moved = this.moveEntityInWorld ? this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * knock, e.y + Math.sin(ka) * knock, e.r) : { x: e.x + Math.cos(ka) * knock, y: e.y + Math.sin(ka) * knock };
              e.x = moved.x; e.y = moved.y;
              this.clampMobToOwnerRoom(e);
            }
            this.onMeleeHitPassives(actor, st, isSig, basicMod);
          }
        }
      }
      if (heroId === 'ragnar' && basicMod.branch === 'B' && actor.atkCount % 3 === 0) {
        this.aoe(actor.x + Math.cos(aim) * 55, actor.y + Math.sin(aim) * 55, 118, 1.35 * dmgScale, '#f97316', 'bleed', 45, false, st.atk, actor);
      }
      if (didHit && heroId === 'morwen' && basicMod.branch === 'A') {
        this.aoe(actor.x + Math.cos(aim) * 65, actor.y + Math.sin(aim) * 65, 95, 0.45 * dmgScale, '#84cc16', 'poison', 0, false, st.atk, actor);
      }
      this.hitDungeonTargets(actor.x + Math.cos(aim) * effRange * 0.5, actor.y + Math.sin(aim) * effRange * 0.5, effRange * 0.65, st.atk, false, shape === 'heavy_arc' || isStealthCrit);
    }
    return true;
  },

  onMeleeHitPassives(actor, st, isSig, basicMod = null) {
    const heroId = this.getActorHeroId(actor);
    if (heroId === 'kael') this.healActor(actor, st.maxHp * 0.014);
    if (heroId === 'vlad' && (isSig || (basicMod && basicMod.branch === 'A'))) {
      this.healActor(actor, st.maxHp * (basicMod && basicMod.branch === 'A' ? 0.032 : 0.025));
    }
    if (heroId === 'ryujin') {
      const add = (basicMod && basicMod.branch === 'A') ? 2 : 1;
      actor.qiStacks = Math.min(5, (actor.qiStacks || 0) + add);
      actor.qiTimer = (basicMod && basicMod.branch === 'A') ? 7.5 : 5.5;
    }
    if (heroId === 'morwen' && (isSig || (basicMod && basicMod.branch === 'B'))) {
      actor.buffs = actor.buffs || {};
      actor.buffs.skelFrenzy = 3.5;
      for (const sm of this.summons) if (!sm.isTurret) sm.frenzy = 3.5;
      if (basicMod && basicMod.awakened && Math.random() < 0.35) {
        for (const sm of this.summons) if (sm.isAlly && !sm.isTurret) sm.hp = Math.min(sm.maxHp, sm.hp + sm.maxHp * 0.08);
      }
    }
  },

  hitLine(x1, y1, x2, y2, width, mult, status, actor = this.p) {
    const st = this.getActorStats(actor);
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0)
      ? SpatialGrid.queryBox(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2), width, _gridBufAoe)
      : this.enemies;
    for (let i = 0; i < cands.length; i++) {
      const e = cands[i];
      if (!e || e.hp <= 0) continue;
      const t = clamp(((e.x - x1) * dx + (e.y - y1) * dy) / len2, 0, 1);
      const px = x1 + t * dx, py = y1 + t * dy;
      if (dist(px, py, e.x, e.y) <= width + e.r) this.hitEnemy(e, mult, status, st.atk, false, 1.0, actor);
    }
    this.hitDungeonTargets((x1 + x2) / 2, (y1 + y2) / 2, Math.max(width, Math.hypot(dx, dy) / 2), st.atk * mult, false, false);
  },

  hitDungeonTargets(x, y, r, atkVal, isSkillAoe = false, isHeavy = false) {
    if (this.activeEvent && this.activeEvent.type === 'meteor_storm' && this.activeEvent.crystals) {
      this.hitRiftCrystalsInRadius(x, y, r, 1, atkVal);
    }
    if (this.dungeon && this.dungeon.secretWalls) {
      for (const sw of this.dungeon.secretWalls) {
        if (sw.opened) continue;
        const cx = clamp(x, sw.x, sw.x + sw.w), cy = clamp(y, sw.y, sw.y + sw.h);
        if (dist(x, y, cx, cy) <= r + 14) {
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
      for (let i = 0; i < this.dungeon.iceCrystals.length; i++) {
        const ic = this.dungeon.iceCrystals[i];
        if (ic.hp > 0 && dist(x, y, ic.x, ic.y) <= r + 28) {
          ic.hp = Math.max(0, ic.hp - 1);
          if (this.dungeonState && this.dungeonState.iceCrystalsHp) this.dungeonState.iceCrystalsHp[i] = ic.hp;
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
  },

  hitRiftCrystalsInRadius(x, y, r, mult, flatAtk = null) {
    const ev = this.activeEvent;
    if (!ev || ev.type !== 'meteor_storm' || !ev.crystals) return;
    const atk = flatAtk ?? Account.heroes[this.p.id].stats.atk;
    for (const cr of ev.crystals) {
      if (cr.hp > 0 && dist(x, y, cr.x, cr.y) <= r + 24) {
        const dmg = Math.round(atk * mult);
        cr.hp -= dmg;
        Pools.spawnFloat(cr.x, cr.y - 36, '-' + fmt(dmg), '#e879f9', 15, 0.6, false);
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

    const freeRyujinE = heroId === 'ryujin' && k === 'E' && (actor.eReactivateTimer || 0) > 0;
    if (!freeRyujinE && actor.cd[k] > 0) return false;

    const mpCost = freeRyujinE ? 0 : ((def.skills[k] && def.skills[k].mp) ? def.skills[k].mp : 20);
    if (isLocal && (actor.mp || 0) < mpCost) {
      if ((actor.noMpCd || 0) <= 0) {
        actor.noMpCd = 0.7;
        SFX.play('blip');
        Pools.spawnFloat(actor.x, actor.y - 40, `💧 Thiếu Mana (${mpCost} MP)`, '#38bdf8', 14, 0.85, false);
        UI.toast(`💧 Không đủ Mana để dùng [${k}] ${def.skills[k].name} (Cần ${mpCost} MP)!`, 'text-sky-300');
      }
      return false;
    }

    actor.mp = Math.max(0, (actor.mp || st.maxMp || 120) - mpCost);
    let baseCd = def.skills[k].cd * (1 - (st.cdr || 0) / 100) * (mod.cdMult || 1.0);
    if (heroId === 'vlad' && k === 'E' && mod.branch === 'B') baseCd *= 0.65;
    if (freeRyujinE) {
      actor.eReactivateTimer = 0;
    } else {
      actor.cd[k] = baseCd;
      actor.skillCds[slotIdx] = baseCd;
    }

    const aim = forcedAim !== null ? forcedAim : (isLocal ? this.getAim() : (actor.aimAngle || 0));
    actor.aimAngle = aim;
    actor.facing = Math.cos(aim) >= 0 ? 1 : -1;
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
        if (heroId === 'vesper' || heroId === 'ryujin' || heroId === 'nyx') {
          if (Account.getQualityCaps().ghosts) Pools.spawnGhost(actor.ghosts, actor.x, actor.y, actor.facing, 0.25);
          this.moveActorClamped(actor, actor.x + Math.cos(aim) * (heroId === 'nyx' ? 240 : 205), actor.y + Math.sin(aim) * (heroId === 'nyx' ? 240 : 205));
          actor.iFrame = 0.6;
        } else if (heroId === 'sylvan' || heroId === 'vance') {
          const backDist = (heroId === 'sylvan' && mod.branch === 'B') ? 240 : 175;
          this.moveActorClamped(actor, actor.x - Math.cos(aim) * backDist, actor.y - Math.sin(aim) * backDist);
          actor.iFrame = 0.45;
        } else if (heroId === 'vlad') {
          buffs.mist = 1.4; actor.iFrame = 1.4; buffs.spd = 1.6;
        }
      } else if (k === 'R' && heroId === 'ragnar') {
        buffs.whirl = 2.4;
      }
      return true;
    }

    if (NetMgr.isHost()) {
      NetMgr.emitCombatVfx(actorId, 'SKILL', k, actor.x, actor.y, aim, st.weaponType, heroId, mod.branch, mod.lv);
    }

    const dmgScale = mod.dmgMult || 1.0;
    const rngScale = mod.rangeMult || 1.0;
    const bp = mod.branchPower || 1.0;
    const addProj = (opts) => this.projs.push(Pools.allocProj({ ownerId: actorId, ownerActor: actor, flatAtk: st.atk, pierce: 1, status: null, ...opts }));
    const addZone = (opts) => this.zones.push({ ownerId: actorId, ownerActor: actor, flatAtk: st.atk, ...opts });

    if (heroId === 'kael') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (cnt === 2 ? (i === 0 ? -0.18 : 0.18) : 0);
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 690, vy: Math.sin(a) * 690, r: mod.branch === 'B' ? 46 : 28 * rngScale, life: 0.65, mult: (mod.branch === 'B' ? 3.05 : 2.6) * dmgScale, pierce: 99, color: '#fbbf24', knockback: mod.branch === 'B' ? 90 : 0, armorBreak: mod.branch === 'B', explodeR: mod.awakened ? 95 : 0, vfx: 'holy_wave' });
        }
      } else if (k === 'E') {
        const shAmt = st.maxHp * 0.32 * dmgScale;
        actor.shield = Math.min(st.maxHp, (actor.shield || 0) + shAmt);
        buffs.holyShield = 5.0;
        actor.holyShieldExplode = mod.branch === 'A';
        actor.holyShieldAwakened = mod.awakened;
        this.healActor(actor, st.maxHp * 0.2);
        this.aoe(actor.x, actor.y, 175 * rngScale, 1.85 * dmgScale, '#60a5fa', 'stun', 120, true, st.atk, actor);
        if (NetMgr.isHost() || mod.branch === 'B') {
          const shareMult = mod.branch === 'B' ? 0.6 * bp : 0.25;
          const allyTargets = actor === this.p ? [...this.coopPlayers.values()] : [this.p, ...this.coopPlayers.values()].filter(x => x && x !== actor);
          for (const ally of allyTargets) {
            if (ally && !ally.downed && dist(actor.x, actor.y, ally.x, ally.y) < 380) {
              this.healActor(ally, (ally.maxHp || 200) * 0.2);
              ally.shield = Math.min(ally.maxHp || 200, (ally.shield || 0) + shAmt * shareMult);
            }
          }
          if (NetMgr.isHost()) NetMgr.emitTeamBuff(st.maxHp * 0.2, shAmt * shareMult, actor.name || 'Kael');
        }
      } else {
        if (mod.branch === 'A') {
          addZone({ type: 'meteor', isHolySword: true, x: tx, y: ty, r: 155 * rngScale, t: 0, delay: 0.32, mult: 2.8 * dmgScale * bp, color: '#fde047', status: 'stun', leaveBurn: true });
        } else if (mod.branch === 'B') {
          addZone({ type: 'holy_sanctuary', x: tx, y: ty, r: 190 * rngScale, life: 5.5, tick: 0, mult: 1.15 * dmgScale, color: '#60a5fa', healTeam: true });
        } else {
          for (let i = 0; i < 5; i++) addZone({ type: 'meteor', isHolySword: true, x: tx + rand(-115, 115), y: ty + rand(-115, 115), r: 88 * rngScale, t: 0, delay: 0.2 + i * 0.14, mult: 1.55 * dmgScale, color: '#fde047', status: 'stun' });
        }
        if (mod.awakened) addZone({ type: 'holy_smite', x: tx, y: ty, r: 210, life: 3.0, tick: 0, mult: 0.9 * dmgScale, color: '#fde047' });
      }
    } else if (heroId === 'vesper') {
      if (k === 'Q') {
        const half = mod.branch === 'A' ? 4 : 2;
        for (let i = -half; i <= half; i++) {
          const a = aim + i * (mod.branch === 'A' ? 0.12 : 0.15);
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 8, life: mod.branch === 'B' ? 0.95 : 0.55, mult: 1.65 * dmgScale, pierce: 5, boomerang: mod.branch === 'B', boomerangT: 0.36, bleedOnCrit: mod.awakened, color: '#22d3ee', vfx: 'shuriken' });
        }
      } else if (k === 'E') {
        this.aoe(actor.x, actor.y, 148 * rngScale, 2.2 * dmgScale, '#22d3ee', null, 0, true, st.atk, actor);
        this.moveActorClamped(actor, actor.x + Math.cos(aim) * 215, actor.y + Math.sin(aim) * 215);
        actor.iFrame = mod.awakened ? 1.2 : 1.0;
        buffs.crit = 4.0;
        if (mod.branch === 'A') buffs.stealthCrit = 5.0;
        if (mod.awakened) buffs.spd = 2.5;
        if (mod.branch === 'B') {
          for (let c = -1; c <= 1; c += 2) {
            this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isShadowClone: true, isTurret: true, x: actor.x + c * 42, y: actor.y, r: 15, hp: st.maxHp * 0.5, maxHp: st.maxHp * 0.5, atk: st.atk * 0.85 * bp, atkCd: 0.1, life: 5.0, aim });
          }
        }
      } else {
        this.aoe(actor.x, actor.y, 235 * rngScale, 5.5 * dmgScale, '#06b6d4', mod.branch === 'A' ? 'bleed' : null, 0, true, st.atk, actor);
        if (mod.branch === 'B') actor.iFrame = 1.6;
        if (mod.awakened) addZone({ type: 'meteor', x: actor.x, y: actor.y, r: 225, t: 0, delay: 0.55, mult: 3.1 * dmgScale, color: '#22d3ee', status: 'bleed' });
        for (let i = 0; i < 6; i++) this.slashArcs.push({ x: actor.x + rand(-40, 40), y: actor.y + rand(-40, 40), angle: rand(0, 6.28), r: 175 * rngScale, span: 1.2, life: 0.26, maxLife: 0.26, color: '#22d3ee', xSlash: true });
      }
    } else if (heroId === 'lyra') {
      const rs = 1.15 * rngScale;
      if (k === 'Q') {
        addProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * (mod.branch === 'B' ? 370 : 490), vy: Math.sin(aim) * (mod.branch === 'B' ? 370 : 490),
          r: mod.branch === 'B' ? 22 : 15, life: 1.35, mult: 2.85 * dmgScale * (mod.branch === 'B' ? 1.25 : 1), color: '#c084fc', homing: true,
          explodeR: (mod.branch === 'B' ? 245 : 135) * rs, status: mod.branch === 'B' ? 'stun' : (mod.awakened ? 'burn' : null),
          splitOnHit: mod.branch === 'A' ? 3 : 0, leaveBurn: mod.awakened, vfx: 'star_orb'
        });
      } else if (k === 'E') {
        addZone({ type: 'vortex', x: tx, y: ty, r: 175 * rs, life: 3.5 + (mod.branch === 'A' ? 1.5 : 0), tick: 0, mult: 0.68 * dmgScale, pullPower: mod.branch === 'A' ? 2.1 : 1.0, resonance: mod.branch === 'B', explodeOnEnd: mod.awakened, color: '#a855f7' });
      } else {
        if (mod.branch === 'A') {
          addZone({ type: 'meteor', x: tx, y: ty, r: 195 * rs, t: 0, delay: 0.35, mult: 4.5 * dmgScale * bp, color: '#f97316', status: 'stun', leaveBurn: mod.awakened });
        } else {
          const cnt = mod.branch === 'B' ? 12 : 5;
          for (let i = 0; i < cnt; i++) addZone({ type: 'meteor', x: tx + rand(-165, 165), y: ty + rand(-165, 165), r: (mod.branch === 'B' ? 88 : 108) * rs, t: 0, delay: 0.18 + i * 0.22, mult: (mod.branch === 'B' ? 1.2 : 1.85) * dmgScale, color: '#f97316', status: 'burn', leaveBurn: mod.awakened });
        }
      }
    } else if (heroId === 'sylvan') {
      if (k === 'Q') {
        const sp = mod.branch === 'A' ? 1320 : 1060;
        addProj({
          x: actor.x, y: actor.y, vx: Math.cos(aim) * sp, vy: Math.sin(aim) * sp, r: 14, life: 0.9,
          mult: 2.95 * dmgScale, pierce: 99, color: '#4ade80', originX: actor.x, originY: actor.y,
          longRangeBonus: mod.branch === 'B', chainWind: mod.branch === 'A' ? 3 : 0, armorPen: mod.awakened ? 1.0 : 0,
          status: mod.awakened ? 'stun' : null, vfx: 'arrow'
        });
      } else if (k === 'E') {
        this.aoe(actor.x, actor.y, 165 * rngScale, 2.25 * dmgScale, '#22c55e', 'stun', 0, true, st.atk, actor);
        if (mod.branch === 'A' || mod.awakened) addZone({ type: 'vortex', x: actor.x, y: actor.y, r: 145 * rngScale, life: 3.5, tick: 0, mult: 0.72 * dmgScale * bp, color: '#22c55e', status: 'poison' });
        if (mod.branch === 'B') buffs.sylvanSwift = 4.0;
        const backDist = mod.branch === 'B' ? 240 : 180;
        this.moveActorClamped(actor, actor.x - Math.cos(aim) * backDist, actor.y - Math.sin(aim) * backDist);
        actor.iFrame = 0.48;
      } else {
        addZone({ type: 'rain', x: tx, y: ty, r: 190 * rngScale, life: 3.2, tick: 0, mult: 0.75 * dmgScale, chase: mod.branch === 'A', fragile: mod.branch === 'B', awakened: mod.awakened, color: '#4ade80' });
      }
    } else if (heroId === 'morwen') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 5 : 3;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.28;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 480, vy: Math.sin(a) * 480, r: 11, life: 1.5, mult: 1.55 * dmgScale, homing: true, color: '#84cc16', status: 'poison', healOwnerAndSummons: mod.branch === 'B', poisonCloud: mod.awakened, vfx: 'skull' });
        }
      } else if (k === 'E') {
        const isGolem = mod.branch === 'B';
        const cap = mod.branch === 'A' ? 6 : 4;
        const cnt = isGolem ? 2 : (this.summons.filter(s => !s.isTurret).length < 3 ? 3 : 2);
        for (let i = 0; i < cnt; i++) {
          if (this.summons.length >= cap + 2) this.summons.shift();
          const a = (Math.PI * 2 / cnt) * i;
          this.summons.push({
            id: Math.random(), ownerId: actorId, ownerActor: actor,
            mType: isGolem ? 'golem' : (mod.branch === 'A' && i === 0 ? 'skeleton_archer' : 'skeleton'),
            isAlly: true, isBoneGolem: isGolem, isArcher: mod.branch === 'A' && i === 0,
            x: actor.x + Math.cos(a) * 58, y: actor.y + Math.sin(a) * 58,
            r: isGolem ? 24 : 15,
            hp: Math.round(st.maxHp * (isGolem ? 1.15 : 0.52) * bp), maxHp: Math.round(st.maxHp * (isGolem ? 1.15 : 0.52) * bp),
            atk: Math.round(st.atk * (isGolem ? 1.05 : 0.78) * dmgScale),
            spd: isGolem ? 185 : 235, atkCd: 0, life: 22, frenzy: mod.awakened ? 5.0 : 0, hitFlash: 0
          });
        }
        if (isLocal) UI.toast(isGolem ? '🦴 Đã triệu hồi 2 Golem Xương Cảm Tử!' : '🦴 Đã triệu hồi Đội Quân Xương đồng minh!', 'text-lime-300');
      } else {
        addZone({ type: 'deathfield', x: actor.x, y: actor.y, r: (mod.branch === 'A' ? 295 : 235) * rngScale, life: mod.branch === 'A' ? 7.0 : 4.5, tick: 0, mult: 0.78 * dmgScale, summonOnKill: mod.awakened, color: '#84cc16' });
        if (mod.branch === 'B') {
          for (const sm of this.summons) if (sm.isAlly && !sm.isTurret) { sm.giant = 6.0; sm.frenzy = 6.0; sm.atk = Math.round(sm.atk * 1.9); }
        }
      }
    } else if (heroId === 'ragnar') {
      if (k === 'Q') {
        const swings = mod.branch === 'A' ? 2 : 1;
        const rcR = 190 * rngScale;
        const cands = (typeof SpatialGrid !== 'undefined' && SpatialGrid._used.length > 0) ? SpatialGrid.query(actor.x, actor.y, rcR, _gridBufAoe) : this.enemies;
        for (let s = 0; s < swings; s++) {
          this.slashArcs.push({ x: actor.x, y: actor.y, angle: aim + (s * 0.45 - 0.22), r: rcR, span: 1.4, life: 0.22, maxLife: 0.22, color: '#f97316' });
          for (let ei = 0; ei < cands.length; ei++) {
            const e = cands[ei];
            if (e && e.hp > 0 && dist(actor.x, actor.y, e.x, e.y) <= rcR + e.r) this.hitEnemy(e, (swings === 2 ? 1.6 : 2.75) * dmgScale, 'bleed', st.atk, false, 1.0, actor);
          }
        }
        if (mod.branch === 'B' || mod.awakened) {
          addZone({ type: 'meteor', x: actor.x + Math.cos(aim) * 140, y: actor.y + Math.sin(aim) * 140, r: 135, t: 0, delay: 0.16, mult: 2.1 * dmgScale, color: '#ea580c', status: 'stun' });
        }
      } else if (k === 'E') {
        buffs.atk = 5.0; buffs.ls = 5.0;
        if (mod.branch === 'A') buffs.undying = 3.5;
        if (mod.branch === 'B') { buffs.tauntAura = 4.5; }
        this.aoe(actor.x, actor.y, 180 * rngScale, 1.85 * dmgScale, '#f97316', 'stun', 0, true, st.atk, actor);
        if (mod.awakened) for (const e of this.enemies) if (dist(actor.x, actor.y, e.x, e.y) <= 220) e.armorBreak = 5.0;
      } else {
        buffs.whirl = 2.6;
        actor.whirlBranch = mod.branch;
        actor.whirlAwakened = mod.awakened;
        actor.whirlOwner = actor;
      }
    } else if (heroId === 'freya') {
      if (k === 'Q') {
        const half = mod.branch === 'A' ? 2 : 1;
        for (let i = -half; i <= half; i++) {
          const a = aim + i * 0.14;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 820, vy: Math.sin(a) * 820, r: 12, life: 0.72, mult: 1.85 * dmgScale, pierce: mod.awakened ? 99 : 6, shatterOnFreeze: mod.branch === 'B', doubleChill: mod.awakened, color: '#38bdf8', status: 'slow', vfx: 'frost_lance' });
        }
      } else if (k === 'E') {
        actor.shield = Math.min(st.maxHp, (actor.shield || 0) + st.maxHp * 0.32 * dmgScale);
        if (mod.branch === 'B') buffs.crystalArmor = 5.0;
        this.aoe(actor.x, actor.y, 195 * rngScale, 2.1 * dmgScale, '#7dd3fc', 'freeze', 0, true, st.atk, actor);
        if (mod.branch === 'A') for (const e of this.enemies) if (dist(actor.x, actor.y, e.x, e.y) <= 210) e.freeze = Math.max(e.freeze || 0, 3.6);
        if (mod.awakened) addZone({ type: 'meteor', x: actor.x, y: actor.y, r: 195, t: 0, delay: 1.1, mult: 2.0 * dmgScale, color: '#bae6fd', status: 'freeze' });
      } else {
        const rr = (mod.branch === 'B' ? 310 : 215) * rngScale;
        addZone({ type: 'blizzard', x: tx, y: ty, r: rr, life: 4.2, tick: 0, mult: (mod.branch === 'A' ? 1.05 : 0.72) * dmgScale, slowProjs: mod.branch === 'B', explodeOnEnd: mod.awakened, color: '#38bdf8' });
      }
    } else if (heroId === 'nova') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 6 : 3;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.22;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 12, life: 1.35, mult: (mod.branch === 'A' ? 1.25 : 1.75) * dmgScale, homing: true, explodeR: (mod.awakened ? 155 : 105) * rngScale, armorBreak: mod.branch === 'B', color: '#facc15', status: mod.branch === 'B' ? 'stun' : 'burn', vfx: 'rocket' });
        }
      } else if (k === 'E') {
        if (mod.branch === 'B') {
          for (let d = 0; d < 2; d++) {
            this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isTurret: true, isDrone: true, orbitIdx: d, x: actor.x + (d ? 44 : -44), y: actor.y, r: 13, hp: Math.round(st.maxHp * 0.7), maxHp: Math.round(st.maxHp * 0.7), atk: Math.round(st.atk * 0.85 * dmgScale), atkCd: 0.1, life: 22, aim, overdrive: mod.awakened });
          }
          if (isLocal) UI.toast('🤖 Triển khai 2 Drone Hộ Vệ!', 'text-amber-300');
        } else {
          const cap = mod.branch === 'A' ? 4 : 3;
          const turrets = this.summons.filter(s => s.isTurret && !s.isDrone);
          if (turrets.length >= cap) { const oi = this.summons.indexOf(turrets[0]); if (oi >= 0) this.summons.splice(oi, 1); }
          this.summons.push({ id: Math.random(), ownerId: actorId, ownerActor: actor, isAlly: true, isTurret: true, x: actor.x + Math.cos(aim) * 58, y: actor.y + Math.sin(aim) * 58, r: 16, hp: Math.round(st.maxHp * 0.6), maxHp: Math.round(st.maxHp * 0.6), atk: Math.round(st.atk * 0.85 * dmgScale), atkCd: 0.1, life: 20, aim, electricLink: mod.branch === 'A', overdrive: mod.awakened });
          if (isLocal) UI.toast('🤖 Đã triển khai Tháp Pháo Laser tự động!', 'text-amber-300');
        }
      } else {
        addZone({ type: 'orbital', x: tx, y: ty, r: (mod.branch === 'B' ? 245 : 185) * rngScale, life: mod.branch === 'A' ? 3.2 : 2.6, tick: 0, mult: (mod.branch === 'B' ? 1.55 : 1.05) * dmgScale, chase: mod.branch === 'A', armorBreakZone: mod.branch === 'B', color: '#22d3ee' });
        if (mod.awakened) {
          addZone({ type: 'orbital', x: tx + 115, y: ty - 65, r: 120, life: 2.2, tick: 0, mult: 0.85 * dmgScale, color: '#facc15' });
          addZone({ type: 'orbital', x: tx - 115, y: ty + 65, r: 120, life: 2.2, tick: 0, mult: 0.85 * dmgScale, color: '#facc15' });
        }
      }
    } else if (heroId === 'vlad') {
      if (k === 'Q') {
        const cnt = mod.branch === 'A' ? 7 : 4;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.2;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 570, vy: Math.sin(a) * 570, r: 11, life: 1.25, mult: 1.65 * dmgScale, pierce: mod.awakened ? 4 : 2, color: '#f43f5e', homing: true, status: 'bleed', drainHeal: true, explodeR: mod.branch === 'B' ? 88 : 0, vfx: 'bat' });
        }
      } else if (k === 'E') {
        buffs.mist = 1.45; actor.iFrame = 1.5; buffs.spd = mod.branch === 'B' ? 2.6 : 1.6;
        if (mod.branch === 'A') actor.mistDamage = true;
        if (mod.awakened) addZone({ type: 'meteor', x: actor.x, y: actor.y, r: 155, t: 0, delay: 1.35, mult: 2.0 * dmgScale, color: '#f43f5e', status: 'bleed' });
      } else {
        this.aoe(actor.x, actor.y, 260 * rngScale, 5.6 * dmgScale, '#be123c', 'bleed', 0, true, st.atk, actor);
        this.healActor(actor, st.maxHp * 0.38 * (mod.branch === 'B' ? 1.5 : 1));
        if (mod.branch === 'A') addZone({ type: 'deathfield', x: actor.x, y: actor.y, r: 215, life: 4.0, tick: 0, mult: 0.85 * dmgScale, drainHeal: true, color: '#be123c' });
        if (mod.awakened) for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 / 6) * i;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 540, vy: Math.sin(a) * 540, r: 10, life: 1.3, mult: 1.25 * dmgScale, homing: true, color: '#fb7185', drainHeal: true, vfx: 'bat' });
        }
      }
    } else if (heroId === 'ryujin') {
      if (k === 'Q') {
        actor.qiStacks = Math.min(5, (actor.qiStacks || 0) + 1); actor.qiTimer = 6;
        const cnt = mod.branch === 'A' ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (cnt === 2 ? (i === 0 ? -0.14 : 0.14) : 0);
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, r: mod.branch === 'B' ? 42 : 30 * rngScale, life: 0.58, mult: 2.7 * dmgScale, pierce: 99, color: '#fb923c', status: 'burn', knockback: mod.branch === 'B' ? 85 : 0, explodeR: mod.awakened ? 110 : 0, vfx: 'dragon_wave' });
        }
      } else if (k === 'E') {
        actor.iFrame = 0.55;
        if (Account.getQualityCaps().ghosts) Pools.spawnGhost(actor.ghosts, actor.x, actor.y, actor.facing, 0.28);
        const sx = actor.x, sy = actor.y;
        this.moveActorClamped(actor, actor.x + Math.cos(aim) * 210, actor.y + Math.sin(aim) * 210);
        if (mod.awakened) addZone({ type: 'dash_trail', x: (sx + actor.x) / 2, y: (sy + actor.y) / 2, r: 85, life: 3.0, tick: 0, mult: 0.85 * dmgScale, color: '#fb923c', status: 'burn' });
        const hitBefore = this.enemies.some(e => dist(actor.x, actor.y, e.x, e.y) <= 175 + e.r);
        this.aoe(actor.x, actor.y, (mod.branch === 'B' ? 215 : 165) * rngScale, 2.5 * dmgScale, '#f97316', 'stun', 0, true, st.atk, actor);
        if (mod.branch === 'A' && hitBefore && !freeRyujinE) actor.eReactivateTimer = 2.0;
      } else {
        actor.qiStacks = 5; actor.qiTimer = 8;
        if (mod.branch === 'B') buffs.dragonForm = 8.0;
        const rings = mod.branch === 'A' ? 5 : 3;
        for (let i = 0; i < rings; i++) addZone({ type: 'meteor', x: actor.x, y: actor.y, r: (145 + i * 50) * rngScale, t: 0, delay: 0.08 + i * 0.2, mult: 2.05 * dmgScale, color: '#fb923c', status: 'burn' });
      }
    } else if (heroId === 'vance') {
      if (k === 'Q') {
        const bursts = mod.branch === 'A' ? 10 : 6;
        for (let i = 0; i < bursts; i++) {
          const a = aim + (i - (bursts - 1) / 2) * 0.095;
          addProj({ x: actor.x, y: actor.y, vx: Math.cos(a) * 940, vy: Math.sin(a) * 940, r: 7.5, life: 0.58, mult: 1.4 * dmgScale, pierce: mod.branch === 'B' ? 99 : 2, armorBreak: mod.branch === 'B', primeShotOnHit: mod.awakened, color: '#fbbf24', vfx: 'bullet' });
        }
      } else if (k === 'E') {
        const bx = actor.x, by = actor.y;
        this.moveActorClamped(actor, actor.x - Math.cos(aim) * 175, actor.y - Math.sin(aim) * 175);
        actor.iFrame = 0.5;
        if (mod.branch === 'B') actor.primed4thShot = true;
        const bombs = mod.branch === 'A' ? 4 : 2;
        for (let b = 0; b < bombs; b++) {
          addZone({ type: 'meteor', x: lerp(bx, actor.x, b / bombs) + rand(-30, 30), y: lerp(by, actor.y, b / bombs) + rand(-30, 30), r: 120 * rngScale, t: 0, delay: 0.34 + b * 0.14, mult: 1.65 * dmgScale, color: b % 2 === 0 ? '#f59e0b' : '#ef4444', status: (mod.awakened || b % 2 === 0) ? 'stun' : 'burn' });
        }
      } else {
        buffs.bulletTime = 2.4; buffs.bulletTick = 0;
        actor.bulletBranch = mod.branch; actor.bulletAwakened = mod.awakened; actor.bulletOwner = actor;
      }
    } else if (heroId === 'nyx') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.3;
          addProj({
            x: actor.x, y: actor.y, vx: Math.cos(a) * 550, vy: Math.sin(a) * 550, r: 12, life: 1.35,
            mult: 1.85 * dmgScale, pierce: 1, homing: true,
            orbitTime: mod.branch === 'A' ? 0.45 : 0, extraPen: mod.branch === 'B' ? 0.5 : 0, armorBreak: mod.branch === 'B',
            color: '#c084fc', vfx: 'void_crystal'
          });
        }
      } else if (k === 'E') {
        const ox = actor.x, oy = actor.y;
        this.aoe(actor.x, actor.y, 155 * rngScale, 2.5 * dmgScale, '#a855f7', null, 0, true, st.atk, actor);
        this.moveActorClamped(actor, actor.x + Math.cos(aim) * 240, actor.y + Math.sin(aim) * 240);
        actor.iFrame = 0.55;
        this.aoe(actor.x, actor.y, 155 * rngScale, 2.5 * dmgScale, '#e879f9', null, 0, true, st.atk, actor);
        if (mod.branch === 'A') {
          this.beams.push({ x1: ox, y1: oy - 6, x2: actor.x, y2: actor.y - 6, life: 0.25, maxLife: 0.25, color: '#e879f9', jagged: true });
          this.hitLine(ox, oy, actor.x, actor.y, 38, 2.4 * dmgScale, 'stun', actor);
        }
        if (mod.branch === 'B') addZone({ type: 'void_slow', x: actor.x, y: actor.y, r: 175 * rngScale, life: 4.0, tick: 0, mult: 0.45 * dmgScale, color: '#9333ea', status: 'slow' });
        if (mod.awakened) { actor.cd.Q *= 0.5; actor.skillCds[0] = actor.cd.Q; }
      } else {
        if (mod.branch === 'A') {
          const px = -Math.sin(aim) * 110, py = Math.cos(aim) * 110;
          addZone({ type: 'blackhole', x: tx + px, y: ty + py, r: 185 * rngScale, life: 3.2, tick: 0, mult: 0.48 * dmgScale, novaEnd: mod.branch === 'B', smite: mod.awakened, color: '#9333ea' });
          addZone({ type: 'blackhole', x: tx - px, y: ty - py, r: 185 * rngScale, life: 3.2, tick: 0, mult: 0.48 * dmgScale, novaEnd: mod.branch === 'B', smite: mod.awakened, color: '#c084fc' });
        } else {
          addZone({ type: 'blackhole', x: tx, y: ty, r: 220 * rngScale, life: 3.2, tick: 0, mult: 0.55 * dmgScale, novaEnd: mod.branch === 'B', smite: mod.awakened, color: '#9333ea' });
        }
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
    this.slashArcs.push({ x: fxX, y: fxY, angle: aim, r: castR, span: 1.4, life: 0.26, maxLife: 0.26, color: skCol, full: k !== 'Q', xSlash: isX });

    // Per-hero signature flourish particles & secondary beam/ring accents (Solo + Co-op synced)
    const pCount = k === 'R' ? 22 : 12;
    const altCol = heroId === 'kael' ? '#60a5fa' : heroId === 'vesper' ? '#22d3ee' : heroId === 'lyra' ? '#f97316'
      : heroId === 'sylvan' ? '#86efac' : heroId === 'morwen' ? '#bef264' : heroId === 'ragnar' ? '#ef4444'
      : heroId === 'freya' ? '#e0f2fe' : heroId === 'nova' ? '#22d3ee' : heroId === 'vlad' ? '#fb7185'
      : heroId === 'ryujin' ? '#fde047' : heroId === 'vance' ? '#fef08a' : '#e879f9';

    if (k === 'R' && (heroId === 'kael' || heroId === 'nova')) {
      this.beams.push({ x1: fxX, y1: fxY - 380, x2: fxX, y2: fxY, life: 0.3, maxLife: 0.3, color: skCol, jagged: heroId === 'nova' });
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
      if (dist(x, y, e.x, e.y) <= r + e.r) {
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

  hitEnemy(e, mult, status = null, flatAtk = null, forceCrit = false, extraMult = 1.0, actor = this.p, extraPen = 0) {
    if (!e || e.hp <= 0) return false;
    if (e.frostShield) {
      Pools.spawnFloat(e.x, e.y - 36, '❄️ Bất Tử (Phá Pha Lê!)', '#7dd3fc', 13, 0.65, false);
      return false;
    }
    const a = actor || this.p;
    const heroId = this.getActorHeroId(a);
    const st = this.getActorStats(a);
    const maxHp = st.maxHp || a.maxHp || 200;
    const buffs = a.buffs || {};

    const ragnarMissing = heroId === 'ragnar' ? clamp(1 - (a.hp || maxHp) / maxHp, 0, 1) : 0;
    const ryujinBoost = heroId === 'ryujin' ? ((a.qiStacks || 0) * 0.07) : 0;
    const feverBoost = (a.combo || 0) >= 25 ? 0.15 : 0;
    const freyaFrozenBonus = (heroId === 'freya' && e.freeze > 0) ? 1.35 : 1.0;
    const kaelAwakenedAtk = (heroId === 'kael' && (a.shield || 0) > 0 && this.getActorSkillMods(a, 'E').awakened) ? 1.25 : 1.0;

    let atk = (flatAtk ?? st.atk) * (1 + ragnarMissing * 0.6 + ryujinBoost + feverBoost) * (buffs.atk > 0 ? 1.35 : 1) * kaelAwakenedAtk;
    const critChance = (st.crit ?? st.critRate ?? 14) + (buffs.crit > 0 ? 45 : 0) + (heroId === 'vesper' && this.getActorSkillMods(a, 'BASIC').branch === 'A' ? 15 : 0);
    const isCrit = forceCrit || (Math.random() * 100 < critChance);
    let critMult = (st.critDmg || 170) / 100;
    if (heroId === 'freya' && (e.slow > 0 || e.freeze > 0) && this.getActorSkillMods(a, 'BASIC').branch === 'B') critMult += 0.25;

    let dmg = atk * mult * extraMult * freyaFrozenBonus * (e.fragileMult || 1.0) * rand(0.92, 1.08);
    if (isCrit) { dmg *= critMult; if (a === this.p) { this.hitstop = 0.022; this.shake = Math.max(this.shake, 3); } }

    if (st.sets && st.sets.holy6 && Math.random() < 0.2) e.armorBreak = 4.0;

    let defMult = 1.0 - (extraPen || 0);
    if (heroId === 'nyx') defMult -= 0.25;
    if (st.sets && st.sets.void4) defMult -= 0.20;
    if (e.armorBreak > 0) defMult -= 0.35;
    const effDef = Math.max(0, (e.def || 0) * Math.max(0.1, defMult));
    dmg = Math.max(1, Math.round(dmg * (100 / (100 + effDef))));

    e.hp -= dmg; e.hitFlash = 0.1;

    if (isCrit && heroId === 'vesper' && st.hasSignature) status = 'bleed';

    if (status === 'poison') { e.poison = 4.0; e.poisonDmg = Math.max(4, Math.round((flatAtk ?? st.atk) * 0.35)); }
    else if (status === 'bleed') { e.bleed = 4.0; e.bleedDmg = Math.max(5, Math.round((flatAtk ?? st.atk) * 0.42)); }
    else if (status === 'burn') { e.burn = 4.0; e.burnDmg = Math.max(6, Math.round((flatAtk ?? st.atk) * 0.46)); }
    else if (status === 'stun') { e.stun = Math.max(e.stun || 0, e.isBoss ? 0.7 : 1.8); }
    else if (status === 'freeze') { e.freeze = Math.max(e.freeze || 0, e.isBoss ? 1.1 : 2.4); }
    else if (status === 'slow') { e.slow = Math.max(e.slow || 0, 2.5); }

    a.combo = (a.combo || 0) + 1; a.comboTimer = 3.2;
    if (a === this.p && a.combo > Account.progress.maxCombo) { Account.progress.maxCombo = a.combo; Account.checkAchievements(); }

    if (a === this.p) SFX.play(isCrit ? 'crit' : 'hit');
    const floatCol = isCrit ? '#fde047' : (status === 'burn' ? '#fb923c' : status === 'freeze' ? '#7dd3fc' : '#ffffff');
    Pools.spawnFloat(e.x + rand(-12, 12), e.y - 26, fmt(dmg) + (isCrit ? '!' : ''), floatCol, isCrit ? 20 : 14, 0.76, isCrit);
    const ownerId = this.getActorId(a);
    if (NetMgr.isHost()) NetMgr.emitDmgPopup(e.x, e.y, dmg, isCrit, floatCol, ownerId);

    const pCol = isCrit ? '#fde047' : status === 'freeze' ? '#7dd3fc' : status === 'burn' ? '#fb923c' : '#e2e8f0';
    for (let k = 0; k < (isCrit ? 6 : 3); k++) {
      const pa = rand(0, 6.28), ps = rand(40, 140);
      Pools.spawnParticle(e.x, e.y - 8, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.25, pCol, isCrit ? 4.5 : 3);
    }

    const ragnarSigLs = (heroId === 'ragnar' && st.hasSignature) ? ragnarMissing * 15 : 0;
    const totalLs = (st.lifesteal || 0) + (buffs.ls > 0 ? 18 : 0) + ragnarMissing * 22 + ragnarSigLs;
    if (totalLs > 0) this.healActor(a, dmg * (totalLs / 100));

    if (e.hp <= 0) {
      if (heroId === 'vesper' && this.getActorSkillMods(a, 'E').branch === 'A') {
        a.cd.E = 0; if (a.skillCds) a.skillCds[1] = 0;
      }
      this.killEnemy(e, a);
    }
    return true;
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
        x: 1200, y: 1200, radius: 520, active: true, done: false,
        timer: 18, wave: 1, laserAngle: 0, isRiftSurprise: true
      };
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + 0.4;
        const hp = Math.round((80 + lv * 24) * wtM * coopScale.hpMult);
        this.enemies.push({
          id: Math.random(), mType: 'voidknight', mapId: 7, isRiftSurpriseMob: true,
          x: 1200 + Math.cos(a) * 280, y: 1200 + Math.sin(a) * 280, r: 21, level: lv,
          hp, maxHp: hp, atk: Math.round((12 + lv * 2.6) * wtM * coopScale.atkMult), def: Math.round(lv * 1.3),
          spd: 112, isElite: true, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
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
      const mHp = Math.round((650 + lv * 85) * wtM * coopScale.hpMult);
      this.enemies.push({
        id: Math.random(), name: 'Rương Ác Ma Hư Không', mType: 'mimic', bossSprite: 'mimic_king',
        mapId: 7, isRiftSurpriseMob: true,
        x: clamp(p.x + 220, m.border + 90, m.w - m.border - 90),
        y: clamp(p.y - 120, m.border + 90, m.h - m.border - 90),
        r: 30, level: lv + 2, hp: mHp, maxHp: mHp,
        atk: Math.round((15 + lv * 2.8) * wtM * coopScale.atkMult), def: Math.round(lv * 1.5),
        spd: 118, isElite: true, isBoss: false, atkCd: 1.6, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
      });
      rs.totalMobs++; rs.spawnedMobs++;
      for (let i = 0; i < 3; i++) {
        const gHp = Math.round((110 + lv * 26) * wtM * coopScale.hpMult);
        this.enemies.push({
          id: Math.random(), mType: 'goblin', isRiftSurpriseMob: true, mapId: 7,
          x: clamp(p.x + rand(-240, 240), m.border + 80, m.w - m.border - 80),
          y: clamp(p.y + rand(-240, 240), m.border + 80, m.h - m.border - 80),
          r: 19, level: lv, hp: gHp, maxHp: gHp,
          atk: Math.round((10 + lv * 2.1) * wtM), def: Math.round(lv * 1.1),
          spd: 132, isElite: true, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
        });
        rs.totalMobs++; rs.spawnedMobs++;
      }
      SFX.play('boss');
      UI.toast('⚡ SỰ KIỆN BẤT NGỜ: Phục Kích Vua Mimic & Đoàn Goblin Tinh Anh! Tiêu diệt sạch chúng!', 'text-amber-300');
    } else {
      // blood_frenzy
      this.activeEvent = {
        type: 'bloodmoon', isRiftSurprise: true,
        title: '🩸 SỰ KIỆN BẤT NGỜ: HUYẾT NGUYỆT CUỒNG SÁT',
        desc: 'Tầm nhìn bị phong ấn! Hạ gục 2 Huyết Lang Hộ Pháp để phá giải lời nguyền!',
        timer: 999, altar: null, gems: 0, bossSpawned: true
      };
      for (let i = 0; i < 2; i++) {
        const wHp = Math.round((480 + lv * 65) * wtM * coopScale.hpMult);
        const side = i === 0 ? -240 : 240;
        this.enemies.push({
          id: Math.random(), name: 'Huyết Lang Hộ Pháp', mType: 'bloodwolf', mapId: 7, isRiftSurpriseMob: true,
          x: clamp(p.x + side, m.border + 90, m.w - m.border - 90),
          y: clamp(p.y + rand(-140, 140), m.border + 90, m.h - m.border - 90),
          r: 28, level: lv + 2, hp: wHp, maxHp: wHp,
          atk: Math.round((16 + lv * 2.9) * wtM * coopScale.atkMult), def: Math.round(lv * 1.4),
          spd: 134, isElite: true, isBoss: false, atkCd: 1.5, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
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
    const gHp = Math.round((1800 + lv * 170) * wtM * coopScale.hpMult);
    const riftPool = [
      { mType: 'slime', bossSprite: 'slime_king' },
      { mType: 'treant', bossSprite: 'treant' },
      { mType: 'skeleton', bossSprite: 'bone_dragon' },
      { mType: 'magma', bossSprite: 'magma' },
      { mType: 'frostgolem', bossSprite: 'frost_dragon' },
      { mType: 'voidknight', bossSprite: 'void_lord' }
    ];
    const rf = riftPool[(fl - 1) % riftPool.length];
    const guard = {
      id: Math.random(), name: `Hộ Vệ Vết Nứt [Tầng ${fl}]`, mType: rf.mType,
      bossSprite: rf.bossSprite, mapId: 7, isRiftGuardian: true,
      x: 1200, y: 780, r: 52, level: lv, hp: gHp, maxHp: gHp,
      atk: Math.round((20 + lv * 3.2) * wtM * coopScale.atkMult), def: Math.round(lv * 1.9),
      spd: 102, isBoss: true, phase: 1, atkCd: 1.5, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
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
    if (!rs.guardianSpawned && rs.spawnedMobs >= rs.totalMobs && rs.surpriseTriggered && this.enemies.filter(e => !e.isBoss).length <= 4) {
      this.spawnRiftGuardian();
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
    if (kaHero === 'vesper') ka.buffs.spd = 2.0;
    if (kaSt.sets && kaSt.sets.blood6) {
      this.healActor(ka, (kaSt.maxHp || ka.maxHp || 200) * 0.12);
      ka.buffs.bloodRush = 4.0;
    }

    // Morwen R Awakening: killing enemy inside Deathfield spawns an extra Skeleton
    if (!e.isBoss && this.zones.some(z => z.type === 'deathfield' && z.summonOnKill && dist(e.x, e.y, z.x, z.y) <= z.r)) {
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

    // Dungeon Seal Pillar & Lockdown Room progression (Chapters I-VI)
    if (this.dungeon && this.dungeonState) {
      let stateDirty = false;
      if (this.dungeon.sealPillars) {
        for (const sp of this.dungeon.sealPillars) {
          if (!sp.broken && sp.mobIds && sp.mobIds.includes(e.id)) {
            sp.mobIds = sp.mobIds.filter(id => id !== e.id);
            if (sp.mobIds.length === 0) {
              sp.broken = true;
              this.dungeonState.brokenSeals[sp.index] = true;
              const brokenCount = this.dungeonState.brokenSeals.filter(Boolean).length;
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
      if (this.dungeonState.lockedRooms) {
        this.dungeonState.lockedRoomMobs = this.dungeonState.lockedRoomMobs || {};
        for (const [rmIdStr, isLocked] of Object.entries(this.dungeonState.lockedRooms)) {
          if (!isLocked) continue;
          const rmId = Number(rmIdStr);
          const prevIds = this.dungeonState.lockedRoomMobs[rmIdStr] || [];
          if (e.ownerRoomId === rmId || prevIds.includes(e.id)) {
            const aliveRoomMobs = this.enemies.filter(mMob => mMob.ownerRoomId === rmId && mMob.hp > 0);
            this.dungeonState.lockedRoomMobs[rmIdStr] = aliveRoomMobs.map(mMob => mMob.id);
            stateDirty = true;
            if (aliveRoomMobs.length === 0) {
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
                  this.dungeon.chests.push({ id: `lock_chest_${rmId}`, roomId: rmId, x: cPos.x, y: cPos.y, rarity: 3, opened: false });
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

    // Bestiary Kill Tracking
    const bKey = e.mType === 'treant' || e.mType === 'magma' || e.mType === 'frostgolem' ? 'golem' : e.mType;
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

    if (this.rescueState && !this.rescueState.rescued && this.rescueState.ambushIds.includes(e.id)) {
      this.rescueState.ambushIds = this.rescueState.ambushIds.filter(id => id !== e.id);
      if (this.rescueState.ambushIds.length === 0) {
        this.rescueState.rescued = true;
        SFX.play('lvl');
        UI.toast('🛡️ Đã giải cứu Kỵ Sĩ Lạc Lối! Lại gần nhấn [F] để nhận Chìa Khóa Vàng!', 'text-yellow-300');
      }
    }

    if (this.activeEvent && this.activeEvent.type === 'bloodmoon' && !this.activeEvent.bossSpawned) {
      const cnt = e.isElite ? 3 : 1;
      for (let g = 0; g < cnt; g++) this.pickups.push({ x: e.x + rand(-22, 22), y: e.y + rand(-22, 22), kind: 'bloodgem', life: 45 });
    }

    Account.gold += Math.round((14 + e.level * 3.5) * (e.isBoss ? 22 : e.isElite ? 4 : 1) * wtM * fortuneMult);
    Account.essence += Math.round((2 + e.level * 0.5) * (e.isBoss ? 18 : e.isElite ? 3 : 1) * wtM);
    if (Math.random() < (e.isBoss ? 1 : 0.08)) Account.potions = Math.min(20, Account.potions + 1);

    const expGain = Math.round((25 + e.level * 6.8) * (e.isBoss ? 18 : e.isElite ? 3.5 : 1) * wtM * fortuneMult);
    const goldGain = Math.round((14 + e.level * 3.5) * (e.isBoss ? 22 : e.isCaravan ? 10 : e.isElite ? 4 : 1) * wtM * fortuneMult);
    const essGain = Math.round((2 + e.level * 0.5) * (e.isBoss ? 18 : e.isCaravan ? 8 : e.isElite ? 3 : 1) * wtM);
    this.gainExp(hd, expGain);

    const coopScale = this.getCoopScaling();
    if (NetMgr.isHost()) {
      const clientGetsItem = e.isBoss ? true : (Math.random() < 0.0001);
      NetMgr.emitPersonalLoot(e, expGain, goldGain, essGain, clientGetsItem);
    }

    if (e.isBoss) {
      for (let i = 0; i < 3; i++) {
        const it = LootSys.generate(e.level, null, 3, (Account.worldTier - 1) * 28 + coopScale.mfBonus, null, p.id);
        this.safeLootDrop(e.x + rand(-34, 34), e.y + rand(-34, 34), it, 95);
        SFX.play('loot', it.rarity);
      }
    } else if (Math.random() < 0.0001) {
      const it = LootSys.generate(e.level + 2, null, 4, (Account.worldTier - 1) * 28 + coopScale.mfBonus + 80, null, p.id);
      this.safeLootDrop(e.x + rand(-20, 20), e.y + rand(-20, 20), it, 120);
      SFX.play('lvl');
      UI.toast(`🌟 KỲ TÍCH 0.01%! Quái thường vừa đánh rơi [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-amber-300');
    }

    if (e.isBoss) {
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;

      if (e.mType === 'bloodwolf') {
        UI.toast('🐺 Đã hạ gục Boss ẩn HUYẾT LANG MA VƯƠNG! Rơi đồ Thần Thoại!', 'text-rose-400');
        this.safeLootDrop(e.x, e.y, LootSys.generate(e.level + 5, null, 5, 100, null, p.id), 120);
        this.activeEvent = null;
        return;
      }
      if (e.mType === 'mimic') {
        UI.toast('🧰 Đã tiêu diệt VUA RƯƠNG QUÁI VẬT! Kho báu khổng lồ bùng nổ!', 'text-amber-300');
        Account.gold += 1800;
        for (let i = 0; i < 2; i++) this.safeLootDrop(e.x + rand(-35, 35), e.y + rand(-35, 35), LootSys.generate(e.level + 4, null, 4, 80, null, p.id), 120);
        this.activeEvent = null;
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
        this.dungeonState.bossRitualState = 'defeated';
        if (this.dungeon.bossDoor) this.dungeon.bossDoor.arenaLocked = false;
        this.bossUlt = null;
        this.targetCamZoom = 1.0;
        if (NetMgr.isHost() && this.getSerializableDungeonState) NetMgr.emitDungeonState(this.getSerializableDungeonState());
      }

      Account.bossRespawnAt = Account.bossRespawnAt || {};
      Account.bossRespawnAt[m.id] = Date.now() + BOSS_RESPAWN_MS;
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
      if (m.bossMat) {
        Account.bossMats[m.bossMat.id] = (Account.bossMats[m.bossMat.id] || 0) + 1;
        UI.toast(`🏆 Hạ ${e.name}! Nhận ${m.bossMat.icon} ${m.bossMat.name} • Cổng Chương tiếp theo đã mở!`, 'text-amber-300');
      }
      if (m.id === 4 && Math.random() < 0.65) {
        this.safeLootDrop(e.x, e.y, LootSys.createUnique('inferno_blade', e.level), 120);
        UI.toast('🔥 Ma Vương Dung Nham đánh rơi HỎA NGỤC ĐẠI KIẾM!', 'text-orange-400');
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
      } else if (m.id === 6 && Account.worldTier === Account.maxWorldTier && Account.maxWorldTier < 10) {
        Account.maxWorldTier++;
        UI.toast(`🌌 ĐÃ CHINH PHỤC VỰC HƯ KHÔNG! MỞ KHÓA WORLD TIER ${Account.maxWorldTier}!`, 'text-fuchsia-300');
      }
      if (NetMgr.isHost() && typeof NetMgr.emitBossDefeated === 'function') {
        NetMgr.emitBossDefeated(m.id, e.name, nextMapId);
      }
      Account.checkAchievements();
      Account.save(false);
    }
    if (m.isRift && this.riftState) this.checkRiftFloorClear();
    Account.checkAchievements();
  },

  gainExp(hd, amt) {
    hd.exp += amt;
    let leveled = false;
    while (hd.exp >= hd.expNext) {
      hd.exp -= hd.expNext;
      hd.level++;
      hd.expNext = Math.round(100 * Math.pow(1.16, hd.level - 1));
      hd.skillPoints = (hd.skillPoints || 0) + 1;
      leveled = true;
      Account.computeHeroStats(hd.id);
      if (this.p && this.p.id === hd.id) {
        this.p.maxHp = hd.stats.maxHp;
        this.p.hp = hd.stats.maxHp;
        this.p.maxMp = hd.stats.maxMp;
        this.p.mp = hd.stats.maxMp;
        this.p.stats = hd.stats;
      }
      SFX.play('lvl');
      Pools.spawnFloat(this.p.x, this.p.y - 42, `LÊN CẤP ${hd.level}! (+1 ✨)`, '#fde047', 22, 1.15, true);
    }
    if (leveled) {
      if (typeof NetMgr !== 'undefined' && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
      if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    }
  },

  hitPlayer(raw) {
    return this.damageActor(this.p, raw);
  },

  damageActor(actor, rawDmg, forceBypassIFrame = false) {
    if (!actor || actor.downed || this.currentMap.isHub || this.bossCutscene) return;
    if (!forceBypassIFrame && (actor.iFrame || 0) > 0) return;
    const isLocal = actor === this.p;
    const heroId = this.getActorHeroId(actor);
    const st = this.getActorStats(actor);
    const pactVuln = (isLocal && Account.devilPact && Account.devilPact.id === 'berserk_pact' && Account.devilPact.rem > 0) ? 1.4 : 1.0;

    // Ragnar E Branch B Taunt Aura reduces damage taken by nearby Co-op allies by 30%
    let tauntScale = 1.0;
    const checkRagnars = [this.p, ...this.coopPlayers.values()];
    for (const r of checkRagnars) {
      if (r && r !== actor && !r.downed && r.buffs && r.buffs.tauntAura > 0 && dist(r.x, r.y, actor.x, actor.y) < 340) {
        tauntScale = 0.7; break;
      }
    }

    let dmg = Math.max(1, Math.round(rawDmg * pactVuln * tauntScale * (100 / (100 + (st.def || 10) * 1.45)) * (heroId === 'kael' ? 0.88 : 1)));
    const prevShield = actor.shield || 0;
    if (actor.shield > 0) {
      const ab = Math.min(actor.shield, dmg);
      actor.shield -= ab;
      dmg -= ab;
      if (prevShield > 0 && actor.shield <= 0 && actor.holyShieldExplode) {
        actor.holyShieldExplode = false;
        this.aoe(actor.x, actor.y, 175, 2.2, '#60a5fa', 'stun', 80, true, st.atk, actor);
      }
    }
    if (actor.buffs && actor.buffs.crystalArmor > 0 && dmg > 0) {
      this.aoe(actor.x, actor.y, 120, 0.7, '#7dd3fc', 'freeze', 0, false, st.atk, actor);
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
        Pools.spawnFloat(actor.x, actor.y - 30, '-' + fmt(dmg), '#f87171', 16, 0.72, false);
      } else if (NetMgr.isHost()) {
        NetMgr.emitDmgPopup(actor.x, actor.y - 24, dmg, false, '#f87171', this.getActorId(actor));
      }
    }

    if (actor.hp <= 0) {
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
        this.state = 'DEAD';
        const cfBtn = document.getElementById('btnRespawnCampfire');
        if (cfBtn) cfBtn.classList.toggle('hidden', !this.mazeCheckpoint);
        document.getElementById('deathOverlay').classList.remove('hidden');
        Account.save(false);
      }
    }
  },

  /* ==================== CO-OP HOST-AUTHORITATIVE ENGINE HELPERS ==================== */
  getCoopScaling() {
    if (NetMgr.isClient()) {
      const rp = typeof NetInterpolator !== 'undefined' ? NetInterpolator.getRemotePlayers() : null;
      const alive = rp && rp.size > 0 ? [...rp.values()].filter(x => !x.downed).length : 1;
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
    const skillLevels = peerObj.skillLevels || { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 };
    const skillBranches = peerObj.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null };
    const dashMod = (typeof SkillTreeSys !== 'undefined') ? SkillTreeSys.getSkillMods(peerObj.heroId, skillLevels, skillBranches, 'DASH') : { maxCharges: 1 };
    const st = {
      atk, def: peerObj.def || hDef.base.def || 10, maxHp, maxMp, mpRegen: peerObj.mpRegen || 6.8,
      crit: peerObj.critRate ?? 14, critDmg: peerObj.critDmg ?? 170, atkSpd, cdr: peerObj.cdr || 0,
      spd, ranged: peerObj.ranged !== undefined ? !!peerObj.ranged : !!hDef.ranged,
      range: peerObj.range || hDef.range || 105, weaponShape: peerObj.weaponShape || hDef.weaponShape || 'arc',
      weaponType: peerObj.weaponType || hDef.signatureWeapon, lifesteal: peerObj.lifesteal || 0,
      hasSignature: !!peerObj.hasSignature, sets: peerObj.sets || {}
    };
    const spawnEnt = (this.dungeon && typeof DungeonGen !== 'undefined')
      ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, m.spawn.x + rand(-42, 42), m.spawn.y + rand(-42, 42), 18, this.dungeon.entRoom)
      : { x: m.spawn.x + rand(-48, 48), y: m.spawn.y + rand(-48, 48) };
    this.coopPlayers.set(peerObj.id, {
      id: peerObj.id, peerId: peerObj.id, name: peerObj.name, heroId: peerObj.heroId, isRemote: true,
      x: spawnEnt.x, y: spawnEnt.y, lastSafeX: spawnEnt.x, lastSafeY: spawnEnt.y, vx: 0, vy: 0, r: 18,
      facing: 1, aimAngle: 0, moving: false,
      hp: maxHp, maxHp, mp: maxMp, maxMp, shield: 0,
      atk, spd, atkSpd, ranged: st.ranged, range: st.range, weaponShape: st.weaponShape,
      stats: st,
      weapon: { id: peerObj.weaponId || '', type: st.weaponType, rarity: peerObj.weaponRarity || 1, customSprite: peerObj.weaponSprite || '' },
      atkCd: 0, attackCd: 0, comboStep: 0, atkCount: 0, combo: 0, comboTimer: 0, qiStacks: 0, qiTimer: 0,
      skillCds: [0, 0, 0], cd: { Q: 0, E: 0, R: 0 },
      dashCd: 0, dashT: 0, dashCharges: dashMod.maxCharges || 1, dashMaxCharges: dashMod.maxCharges || 1, dashChargeTimer: 0, dashTrailT: 0,
      swing: 0, swingTimer: 0, isAttacking: false, iFrame: 1.0, hitFlash: 0,
      eReactivateTimer: 0, primed4thShot: false,
      downed: false, downedTimer: 0, reviveProg: 0,
      weaponType: st.weaponType, weaponRarity: peerObj.weaponRarity || 1, weaponSprite: peerObj.weaponSprite || '',
      skillLevels, skillBranches,
      buffs: { atk: 0, crit: 0, ls: 0, spd: 0, whirl: 0, mist: 0, bulletTime: 0, bulletTick: 0, skelFrenzy: 0, bloodRush: 0, stealthCrit: 0, undying: 0, crystalArmor: 0, dragonForm: 0, sylvanSwift: 0, tauntAura: 0, holyShield: 0, resonance: 0 },
      ghosts: []
    });
  },

  updateCoopClientHeroStats(peerObj) {
    const cp = this.coopPlayers.get(peerObj.id);
    if (!cp) return;
    const hDef = getHeroDef(peerObj.heroId);
    const oldMax = cp.maxHp || 1;
    const newMax = Math.max(100, peerObj.maxHp || Math.round(hDef.base.hp + (peerObj.lv - 1) * 28 + (peerObj.cp || 200) * 0.15));
    const hpRatio = clamp(cp.hp / oldMax, 0, 1);
    cp.name = peerObj.name || cp.name;
    cp.heroId = peerObj.heroId || cp.heroId;
    cp.maxHp = newMax;
    cp.maxMp = peerObj.maxMp || cp.maxMp || 120;
    if (!cp.downed) cp.hp = Math.max(1, Math.round(newMax * hpRatio));
    cp.atk = Math.max(12, peerObj.atk || Math.round(hDef.base.atk + (peerObj.lv - 1) * 4.5 + (peerObj.cp || 200) * 0.04));
    cp.spd = Math.max(140, peerObj.moveSpd || peerObj.spd || (hDef.base.spd + 20));
    cp.atkSpd = Math.max(0.7, peerObj.atkSpd || cp.atkSpd || 1.7);
    cp.ranged = peerObj.ranged !== undefined ? !!peerObj.ranged : cp.ranged;
    cp.range = peerObj.range || cp.range || 105;
    cp.weaponShape = peerObj.weaponShape || cp.weaponShape || 'arc';
    cp.weaponType = peerObj.weaponType || hDef.signatureWeapon;
    cp.weaponRarity = peerObj.weaponRarity ?? cp.weaponRarity;
    cp.weaponSprite = peerObj.weaponSprite ?? cp.weaponSprite;
    if (peerObj.skillLevels) cp.skillLevels = { ...peerObj.skillLevels };
    if (peerObj.skillBranches) cp.skillBranches = { ...peerObj.skillBranches };
    const dashMod = (typeof SkillTreeSys !== 'undefined') ? SkillTreeSys.getSkillMods(cp.heroId, cp.skillLevels, cp.skillBranches, 'DASH') : { maxCharges: 1 };
    cp.dashMaxCharges = dashMod.maxCharges || 1;
    cp.dashCharges = Math.min(cp.dashMaxCharges, cp.dashCharges ?? cp.dashMaxCharges);
    cp.weapon = { id: peerObj.weaponId || (cp.weapon && cp.weapon.id) || '', type: cp.weaponType, rarity: cp.weaponRarity, customSprite: cp.weaponSprite };
    cp.stats = {
      atk: cp.atk, def: peerObj.def || (cp.stats && cp.stats.def) || 10,
      maxHp: newMax, maxMp: cp.maxMp, mpRegen: peerObj.mpRegen || 6.8,
      crit: peerObj.critRate ?? (cp.stats && cp.stats.crit) ?? 14,
      critDmg: peerObj.critDmg ?? (cp.stats && cp.stats.critDmg) ?? 170,
      atkSpd: cp.atkSpd, cdr: peerObj.cdr ?? (cp.stats && cp.stats.cdr) ?? 0,
      spd: cp.spd, ranged: cp.ranged, range: cp.range, weaponShape: cp.weaponShape, weaponType: cp.weaponType,
      lifesteal: peerObj.lifesteal ?? (cp.stats && cp.stats.lifesteal) ?? 0,
      hasSignature: peerObj.hasSignature !== undefined ? !!peerObj.hasSignature : !!(cp.stats && cp.stats.hasSignature),
      sets: peerObj.sets || (cp.stats && cp.stats.sets) || {}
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
    actor.iFrame = Math.max(0, (actor.iFrame || 0) - dt);
    actor.hitFlash = Math.max(0, (actor.hitFlash || 0) - dt);
    actor.noMpCd = Math.max(0, (actor.noMpCd || 0) - dt);
    actor.eReactivateTimer = Math.max(0, (actor.eReactivateTimer || 0) - dt);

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
      for (const bk of Object.keys(actor.buffs)) {
        if (bk === 'bulletTick') continue;
        if (actor.buffs[bk] > 0) actor.buffs[bk] = Math.max(0, actor.buffs[bk] - dt);
      }
      if (wasHoly && actor.buffs.holyShield <= 0 && actor.holyShieldExplode && (actor.shield || 0) > 0) {
        actor.holyShieldExplode = false;
        const st = this.getActorStats(actor);
        this.aoe(actor.x, actor.y, 175, 2.0, '#60a5fa', 'stun', 80, true, st.atk, actor);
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
    }
    if (data.type === 'INTERACT') {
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
        this.slashArcs.push({ x: d.x, y: d.y, angle: aim, r: 95, span: 1.18, life: 0.16, maxLife: 0.16, color: col });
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
      facing: this.p.facing, aimAngle: this.p.aimAngle, moving: this.p.moving,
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

      const mvSpd = cp.downed ? 75 : cp.spd * (cp.dashT > 0 ? 2.6 : 1) * (cp.buffs && cp.buffs.spd > 0 ? 1.4 : 1);
      if (inp.d) {
        if (!cp.downed) this.performDash(cp, inp.mx, inp.my, inp.a);
        inp.d = false;
      }
      cp.moving = (Math.abs(inp.mx || 0) > 0.05 || Math.abs(inp.my || 0) > 0.05);
      const prevCpX = cp.x, prevCpY = cp.y;

      if (inp.hasPos && inp.cx >= m.border && inp.cx <= m.w - m.border && inp.cy >= m.border && inp.cy <= m.h - m.border) {
        const dx = inp.cx - cp.x, dy = inp.cy - cp.y;
        const d = Math.hypot(dx, dy);
        const maxStep = Math.max(mvSpd * 3.8 * dt + 48, 160);
        if (d > 2) {
          if (Math.abs(dx) > 1.5) cp.facing = dx > 0 ? 1 : -1;
          if (d <= maxStep) { cp.x = inp.cx; cp.y = inp.cy; }
          else { cp.x += (dx / d) * maxStep; cp.y += (dy / d) * maxStep; }
          cp.moving = true;
        }
      } else if (cp.moving) {
        cp.x += (inp.mx || 0) * mvSpd * dt;
        cp.y += (inp.my || 0) * mvSpd * dt;
        if (Math.abs(inp.mx) > 0.05) cp.facing = inp.mx > 0 ? 1 : -1;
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

        if (!m.isHub) {
          for (const e of this.enemies) {
            if (cp.iFrame <= 0 && dist(e.x, e.y, cp.x, cp.y) < e.r + cp.r + 4) {
              this.damageCoopPlayer(cp, e.atk * dt * 1.9);
            }
          }
        }
      }
    }

    // 2. Downed Countdown (25s) & Revive Mechanics (Hold [F] within 90px for 2.5s!)
    const allHeroes = [
      { id: NetMgr.getLocalId(), ref: this.p, maxHp: hostSt.maxHp, holdingF: !!Input.keys['f'], name: NetMgr.getLocalName() },
      ...[...this.coopPlayers.values()].map(cp => ({
        id: cp.id, ref: cp, maxHp: cp.maxHp,
        holdingF: !!(NetMgr.getPeers().get(cp.id) && NetMgr.getPeers().get(cp.id).input && NetMgr.getPeers().get(cp.id).input.f),
        name: cp.name
      }))
    ];

    for (const h of allHeroes) {
      if (!h.ref.downed) continue;
      let beingRevived = false;
      for (const helper of allHeroes) {
        if (helper.id === h.id || helper.ref.downed) continue;
        if (helper.holdingF && dist(helper.ref.x, helper.ref.y, h.ref.x, h.ref.y) <= 90) {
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
    const aliveCount = allHeroes.filter(h => !h.ref.downed).length;
    if (aliveCount === 0 && allHeroes.length > 0 && !m.isHub) {
      if (this.mazeCheckpoint && this.dungeon) {
        UI.toast('🔥 Cả đội gục ngã! Hồi sinh tại Lửa Trại trong Mê Cung!', 'text-amber-300');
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
      UI.toast('💀 CẢ ĐỘI ĐÃ GỤC NGÃ! Đưa toàn bộ tổ đội trở về Thánh Địa...', 'text-rose-400');
      this.p.hp = hostSt.maxHp; this.p.downed = false;
      for (const cp of this.coopPlayers.values()) { cp.hp = cp.maxHp; cp.downed = false; }
      this.teleportToMap(0);
      return;
    }

    // 3. Synchronized Portal Ready Countdown (strict Boss-kill lock!)
    const bossClearedForPortal = m.isHub || !!(Account.defeatedBossMaps && Account.defeatedBossMaps[m.id]);
    if (m.nextPortal && bossClearedForPortal && Account.isMapUnlocked(m.nextPortal.targetMapId)) {
      const px = m.nextPortal.x, py = m.nextPortal.y;
      let atPortal = 0, aliveTotal = 0;
      for (const h of allHeroes) {
        if (h.ref.downed) continue;
        aliveTotal++;
        if (dist(h.ref.x, h.ref.y, px, py) <= 105) atPortal++;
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
    const ml = this.monolith; if (!ml || ml.active || ml.done) return;
    ml.active = true; ml.timer = 45; ml.wave = 0; ml.laserAngle = 0;
    SFX.play('boss');
    UI.toast('⛓️ ĐẤU TRƯỜNG PHONG ẤN KÍCH HOẠT! Sống sót 45s & né 2 tia Laser xoay!', 'text-purple-300');
    this.spawnMonolithWave();
  },

  spawnMonolithWave() {
    const ml = this.monolith, m = this.currentMap;
    ml.wave++;
    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const cnt = 4 + ml.wave * 2;
    for (let i = 0; i < cnt; i++) {
      const a = (Math.PI * 2 / cnt) * i;
      const rawX = ml.x + Math.cos(a) * 330, rawY = ml.y + Math.sin(a) * 330;
      const mPos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, rawX, rawY, 17, null, { clearance: 22 })
        : { x: rawX, y: rawY };
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 14;
      const hp = Math.round((46 + lv * 17) * wtM);
      this.enemies.push({
        id: Math.random(), mType: m.mobTypes[i % m.mobTypes.length], mapId: m.id,
        x: mPos.x, y: mPos.y, lastSafeX: mPos.x, lastSafeY: mPos.y, r: 17, level: lv,
        hp, maxHp: hp, atk: Math.round((9 + lv * 2.1) * wtM), def: Math.round(lv * 1.1),
        spd: 105, isElite: i === 0, isBoss: false, atkCd: 2.0, hitFlash: 0, stun: 0, freeze: 0, slow: 0
      });
    }
    UI.toast(`⛓️ Đấu Trường Phong Ấn — Đợt quái ${ml.wave}/3!`, 'text-fuchsia-300');
  },

  triggerRandomEvent() {
    if (this.currentMap.isHub || this.activeEvent || (this.monolith && this.monolith.active)) return;
    const m = this.currentMap, p = this.p;
    const pool = ['bloodmoon', 'meteor_storm', 'caravan'];
    const type = pool[randInt(0, pool.length - 1)];
    const safePt = (tx, ty, rad = 20) => (this.dungeon && typeof DungeonGen !== 'undefined')
      ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, tx, ty, rad, null, { clearance: 22 })
      : { x: tx, y: ty };

    if (type === 'bloodmoon') {
      const altarPos = safePt(clamp(p.x + rand(-240, 240), m.border + 220, m.w - m.border - 220), clamp(p.y + rand(-240, 240), m.border + 220, m.h - m.border - 220), 26);
      this.activeEvent = {
        type: 'bloodmoon', title: '🩸 HUYẾT NGUYỆT GIÁNG LÂM',
        desc: 'Tầm nhìn thu hẹp! Gom 20 Huyết Ngọc về Bàn Thờ Máu triệu hồi Huyết Lang Ma Vương!',
        timer: 65, altar: { x: altarPos.x, y: altarPos.y }, gems: 0, bossSpawned: false
      };
      SFX.play('curse');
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
      this.activeEvent = {
        type: 'meteor_storm', title: '☄️ MƯA THIÊN THẠCH HƯ KHÔNG',
        desc: 'Thiên thạch nổ gây ST lên CẢ QUÁI & NGƯỜI! Phá hủy 3 Tinh Thể Vết Nứt để kết thúc!',
        timer: 50, meteorCd: 0.8, crystals
      };
      SFX.play('boss');
    } else { // Treasure Caravan
      const exitPos = safePt(clamp(p.x + (p.x > m.w / 2 ? -950 : 950), m.border + 220, m.w - m.border - 220), clamp(p.y + rand(-300, 300), m.border + 220, m.h - m.border - 220), 28);
      const lv = Math.max(m.lvMin, Account.heroes[p.id].level);
      const wtM = Math.pow(1.4, Account.worldTier - 1);
      for (let i = 0; i < 3; i++) {
        const gPos = safePt(p.x + rand(-140, 140), p.y + rand(-140, 140), 17);
        const hp = Math.round((150 + lv * 34) * wtM);
        this.enemies.push({
          id: Math.random(), mType: 'goblin', isCaravan: true, mapId: m.id,
          x: gPos.x, y: gPos.y, lastSafeX: gPos.x, lastSafeY: gPos.y, r: 17, level: lv,
          hp, maxHp: hp, atk: 5, def: 8, spd: 138, isElite: false, isBoss: false,
          coinCd: 0.4, atkCd: 99, hitFlash: 0, stun: 0, freeze: 0, slow: 0
        });
      }
      this.activeEvent = {
        type: 'caravan', title: '💰 ĐOÀN QUÁI KHO BÁU & BẪY MIMIC',
        desc: 'Hạ 3 Goblin Kho Báu trước khi chúng chui vào Cổng Thoát! Rương Khổng Lồ sẽ hiện ở cuối đường!',
        timer: 42, exitPortal: { x: exitPos.x, y: exitPos.y }, chest: null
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
      UI.toast('✨ Đã đóng Vết Nứt Hư Không! Nhận +160 Tinh Chất & Trang bị Sử Thi+!', 'text-fuchsia-300');
    }
  },

  openCaravanChest() {
    const ev = this.activeEvent;
    if (!ev || ev.type !== 'caravan' || !ev.chest || ev.chest.opened) return;
    ev.chest.opened = true;
    const cx = ev.chest.x, cy = ev.chest.y;
    const lv = Math.max(this.currentMap.lvMin, Account.heroes[this.p.id].level);

    if (Math.random() < 0.5) {
      // 50% Jackpot Treasure!
      SFX.play('lvl');
      Account.gold += 1400;
      for (let i = 0; i < 3; i++) {
        this.safeLootDrop(cx + rand(-40, 40), cy + rand(-40, 40), LootSys.generate(lv + 3, null, 3, 90, null, this.p.id), 100);
      }
      UI.toast('👑 KHO BÁU THẬT! Nhận +1.400 Vàng & 3 trang bị Sử Thi → Huyền Thoại!', 'text-amber-300');
      this.activeEvent = null;
    } else {
      // 50% MIMIC KING TRAP!
      SFX.play('boss');
      const wtM = Math.pow(1.45, Account.worldTier - 1);
      const hp = Math.round((1300 + lv * 145) * wtM);
      const mPos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, cx, cy, 44, null, { clearance: 24 })
        : { x: cx, y: cy };
      const mimic = {
        id: Math.random(), name: 'Vua Rương Quái Vật (Mimic King)', mType: 'mimic', bossSprite: 'mimic_king', mapId: this.currentMap.id,
        x: mPos.x, y: mPos.y, lastSafeX: mPos.x, lastSafeY: mPos.y, r: 44, level: lv + 4, hp, maxHp: hp,
        atk: Math.round((20 + lv * 3.1) * wtM), def: Math.round(lv * 1.8),
        spd: 112, isBoss: true, phase: 1, atkCd: 1.5, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0
      };
      this.enemies.push(mimic); this.activeBoss = mimic;
      ev.desc = 'BẪY MIMIC! Tiêu diệt Vua Rương Quái Vật để đoạt kho báu tối thượng!';
      ev.timer = 60;
      UI.toast('🧰 CẨN THẬN! Rương Khổng Lồ biến hình thành VUA RƯƠNG QUÁI VẬT!', 'text-rose-400');
    }
  },

  getNearestTargetPlayer(x, y) {
    let best = this.p;
    let bestD = (this.p && !this.p.downed) ? dist(x, y, this.p.x, this.p.y) : 999999;
    if (NetMgr.isHost()) {
      for (const cp of this.coopPlayers.values()) {
        if (cp.downed) continue;
        const d = dist(x, y, cp.x, cp.y);
        if (d < bestD) { bestD = d; best = cp; }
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
    const count = sealPillar ? 6 : (waveNum === 2 ? 7 : 5);
    const ids = [];
    const isLockdown = !sealPillar && rm.type === 'lockdown';
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 / count) * i + rand(-0.25, 0.25);
      const maxRad = Math.max(40, Math.min(rm.w, rm.h) * 0.34);
      const rad = rand(Math.min(55, maxRad * 0.6), maxRad);
      const isElite = (i === 0 && (sealPillar || waveNum === 2));
      const rMob = isElite ? 22 : 16;
      const tx = rm.cx + Math.cos(a) * rad, ty = rm.cy + Math.sin(a) * rad;
      const pos = (this.dungeon && typeof DungeonGen !== 'undefined')
        ? DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, tx, ty, rMob, rm, { clearance: 26 })
        : this.moveEntityInWorld(rm.cx, rm.cy, tx, ty, rMob);
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 15 + (waveNum === 2 ? 2 : 0);
      const hp = Math.round((52 + lv * 18.5) * (isElite ? 3.2 : 1) * wtM * coopScale.hpMult);
      const mob = {
        id: Math.random(), mType: m.mobTypes[randInt(0, m.mobTypes.length - 1)], mapId: m.id,
        x: pos.x, y: pos.y, lastSafeX: pos.x, lastSafeY: pos.y, oobTime: 0,
        r: rMob, level: lv, hp, maxHp: hp,
        atk: Math.round((8.5 + lv * 2.1) * (isElite ? 1.5 : 1) * wtM * coopScale.atkMult),
        def: Math.round(lv * 1.15), spd: rand(88, 126), isElite, isBoss: false,
        roomGuard: true, ownerRoomId: isLockdown ? rm.id : undefined,
        atkCd: rand(1.1, 2.2), hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
      };
      this.enemies.push(mob);
      ids.push(mob.id);
    }
    return ids;
  },

  executeDungeonInteract(kind, payload = null, actor = this.p) {
    if (!this.dungeon || !this.dungeonState) return false;
    const dg = this.dungeon, ds = this.dungeonState, m = this.currentMap;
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
        a.shield = Math.max(a.shield || 0, Math.round((ast.maxHp || a.maxHp) * 0.25));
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
        const lv = Math.max(m.lvMin, Account.heroes[this.p.id].level);
        const rar = ch.rarity || 3;
        const it = LootSys.generate(lv, null, rar, 60 + Account.worldTier * 20, null, this.p.id);
        this.safeLootDrop(ch.x, ch.y + 16, it, 120);
        Account.gold += 350 + Account.worldTier * 150;
        SFX.play('loot', it.rarity);
        UI.toast(`🧰 Mở Rương Mê Cung nhận [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-amber-300');
        if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        return true;
      }
    }
    if (kind === 'boss_ritual') {
      const broken = (ds.brokenSeals || []).filter(Boolean).length;
      if (broken < 3) {
        UI.toast(`🔒 Còn ${3 - broken} Trụ Phong Ấn chưa phá!`, 'text-amber-300');
        return false;
      }
      if (m.id === 5 && ds.iceCrystalsHp && ds.iceCrystalsHp.some(hp => hp > 0)) {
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
    return false;
  },

  triggerBossForeshadow(mapId, sealCount) {
    const QUOTES = {
      1: ['Kẻ nào dám chạm vào xiềng xích của ta...', 'Mặt đất đang rung chuyển dưới gót sắt!', 'Chuẩn bị đón cơn thịnh nộ của Bạo Chúa Đất Đá!'],
      2: ['Những sợi bào tử đã đánh thức ta...', 'Đầm lầy sẽ nhấn chìm kẻ xâm phạm!', 'Lĩnh Chúa Nấm đang bò lên từ lòng đất!'],
      3: ['Cơn bão cát đang réo gọi tên ngươi...', 'Xương cốt của ngươi sẽ phơi dưới mặt trời!', 'Hoàng Đế Bọ Cạp đã mở mắt!'],
      4: ['Ngọn lửa ngục tù đang sôi sục...', 'Dung nham sẽ nuốt chửng cả linh hồn ngươi!', 'Ma Vương Dung Nham thức tỉnh!'],
      5: ['Hơi thở băng giá đang đóng băng thời gian...', 'Đỉnh tuyết không dung tha kẻ phàm trần!', 'Băng Vương Vĩnh Cửu đã nghe thấy bước chân ngươi!'],
      6: ['Thực tại đang rạn nứt từng mảnh...', 'Hư không nuốt chửng mọi ánh sáng!', 'Vua Hư Không đang bước qua cánh cổng cuối!']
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
      ab.innerHTML = `<div class="text-xs uppercase tracking-[0.25em] text-amber-300 font-extrabold">☠️ NGHI THỨC TRIỆU HỒI ☠️</div><div class="text-2xl sm:text-3xl font-black text-rose-300 drop-shadow mt-1">${m.bossName}</div>`;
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
        ab.innerHTML = `<div class="text-xs uppercase tracking-[0.25em] text-amber-300 font-extrabold">☠️ NGHI THỨC TRIỆU HỒI ☠️</div><div class="text-2xl sm:text-3xl font-black text-rose-300 drop-shadow mt-1">${d.nm}</div>`;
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
    if (dState.pc) {
      ds.pillarCracked = dState.pc.map(Boolean);
    }
    if (dState.ic && dState.ic.length > 0) {
      ds.iceCrystalsHp = [...dState.ic];
      if (dg.iceCrystals) dg.iceCrystals.forEach((c, i) => { if (dState.ic[i] !== undefined) c.hp = dState.ic[i]; });
    }
    ds.activeLockdownInfo = dState.lm || null;
  },

  updateDungeon(dt) {
    if (!this.dungeon || !this.dungeonState) return;
    const dg = this.dungeon, ds = this.dungeonState, p = this.p, m = this.currentMap;
    let stateDirty = false;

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
          const hp = Math.round((1850 + lv * 195) * wtM * coopScale.hpMult);
          const bPos = (typeof DungeonGen !== 'undefined')
            ? DungeonGen.findSafeSpawnPoint(dg, ds, dg.bossPos.x, dg.bossPos.y, 52, dg.bossRoom, { clearance: 28 })
            : { x: dg.bossPos.x, y: dg.bossPos.y };
          const boss = {
            id: Math.random(), name: m.bossName, mType: m.bossType, bossSprite: m.bossSprite || null, mapId: m.id,
            x: bPos.x, y: bPos.y, lastSafeX: bPos.x, lastSafeY: bPos.y, r: 52, level: lv, hp, maxHp: hp,
            atk: Math.round((22 + lv * 3.5) * wtM * coopScale.atkMult), def: Math.round(lv * 2),
            spd: 96, isBoss: true, phase: 1, atkCd: 1.5, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0,
            nextUltTimer: 16
          };
          this.enemies.push(boss); this.activeBoss = boss;
          SFX.play('boss');
          if (NetMgr.isHost()) {
            NetMgr.emitBossRitual(m.id, 'end', m.bossName, dg.bossPos.x, dg.bossPos.y);
            NetMgr.emitBossSpawn(boss.name, lv, m.id);
            NetMgr.emitDungeonState(this.getSerializableDungeonState());
          }
          UI.toast(`☠️ ${boss.name} (Lv.${lv}) ĐÃ THỨC TỈNH! Hãy tận dụng 4 Cột Đá để né Tuyệt Kỹ!`, 'text-rose-400');
        }
      }
      return;
    }

    const actors = [p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
    for (const a of actors) {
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
        for (const [rmIdStr, isLocked] of Object.entries(ds.lockedRooms || {})) {
          if (!isLocked) continue;
          const rmId = Number(rmIdStr);
          const rm = dg.rooms[rmId];
          const aliveRoomMobs = this.enemies.filter(mob => mob.ownerRoomId === rmId && mob.hp > 0);
          for (const mob of aliveRoomMobs) {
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
          ds.lockedRoomMobs[rmIdStr] = aliveRoomMobs.map(mob => mob.id);
          const waveDone = (ds.lockdownWave && ds.lockdownWave[rmId]) || 1;
          if (aliveRoomMobs.length === 0) {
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
            firstActiveLock = { id: rmId, w: waveDone, c: aliveRoomMobs.length };
          }
        }
        ds.activeLockdownInfo = firstActiveLock;
      }

      p.hazardSlow = false; p.onIce = false;
      if (dg.hazards) {
        for (const hz of dg.hazards) {
          if (hz.kind === 'bramble') {
            if (Math.abs(p.x - hz.x) < hz.w / 2 && Math.abs(p.y - hz.y) < hz.h / 2) p.hazardSlow = true;
          } else if (hz.kind === 'spikes') {
            hz.timer = (hz.timer + dt) % hz.period;
            hz.active = hz.timer < 0.7;
            if (hz.active && dist(p.x, p.y, hz.x, hz.y) < hz.r + p.r) this.hitPlayer(p.maxHp * 0.14 * dt * 2.5);
          } else if (hz.kind === 'mud') {
            if (dist(p.x, p.y, hz.x, hz.y) < hz.r) {
              p.hazardSlow = true;
              if (Math.random() < dt * 1.2) this.hitPlayer(p.maxHp * 0.04);
            }
          } else if (hz.kind === 'spore_bomb' && hz.cd <= 0) {
            if (!hz.armed && dist(p.x, p.y, hz.x, hz.y) < hz.r + 36) hz.armed = true;
            if (hz.armed) {
              hz.fuse -= dt;
              if (hz.fuse <= 0) {
                hz.armed = false; hz.fuse = 0.85; hz.cd = 4.2;
                this.slashArcs.push({ x: hz.x, y: hz.y, angle: 0, r: hz.r * 1.6, life: 0.28, maxLife: 0.28, color: '#84cc16', full: true });
                for (const a of actors) if (a && dist(a.x, a.y, hz.x, hz.y) <= hz.r * 1.6) this.damageActor(a, (a.maxHp || 200) * 0.15);
              }
            }
          } else if (hz.kind === 'spore_bomb' && hz.cd > 0) {
            hz.cd -= dt;
          } else if (hz.kind === 'sandwind') {
            hz.timer = (hz.timer + dt) % 4.5;
            if (hz.timer < 1.8 && DungeonGen.isPointInsideRect(p.x, p.y, hz)) {
              this.moveActorClamped(p, p.x + hz.dir * 88 * dt, p.y);
            }
          } else if (hz.kind === 'lava_pool') {
            const inPool = Math.abs(p.x - hz.x) < hz.w / 2 && Math.abs(p.y - hz.y) < hz.h / 2;
            const onBridge = hz.bridges && hz.bridges.some(br => p.x >= br.x && p.x <= br.x + br.w && p.y >= br.y && p.y <= br.y + br.h);
            if (inPool && !onBridge) this.hitPlayer(p.maxHp * 0.22 * dt * 2.5);
          } else if (hz.kind === 'ice_patch') {
            if (dist(p.x, p.y, hz.x, hz.y) < hz.r) p.onIce = true;
          } else if (hz.kind === 'void_crack') {
            hz.timer = (hz.timer + dt) % hz.period;
            if (hz.timer < dt * 1.5 && dist(p.x, p.y, hz.x, hz.y) < 380) {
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
    const boss = this.activeBoss;
    const warnEl = document.getElementById('bossArenaWarning');
    if (!boss || boss.hp <= 0 || !this.dungeon || !this.dungeonState) {
      this.bossUlt = null;
      if (warnEl) warnEl.classList.add('hidden');
      return;
    }
    const ds = this.dungeonState, dg = this.dungeon, m = this.currentMap;

    if (boss.phase >= 2) {
      if (m.id === 5 && !boss.p2CrystalsSpawned && dg.iceCrystals) {
        boss.p2CrystalsSpawned = true;
        boss.frostShield = true;
        dg.iceCrystals.forEach(c => { c.hp = c.maxHp = 3; });
        ds.iceCrystalsHp = dg.iceCrystals.map(() => 3);
        if (NetMgr.isHost()) NetMgr.emitDungeonState(this.getSerializableDungeonState());
        UI.toast('❄️ BĂNG VƯƠNG ĐÓNG BĂNG BẢO HỘ! Hãy đập vỡ 3 Pha Lê Băng xung quanh sân đấu!', 'text-cyan-300');
      }
      if (boss.phase === 3 && !boss.p3ArenaActive) {
        boss.p3ArenaActive = true;
        if (m.id === 4) {
          this.zones.push({ type: 'orbital', x: dg.bossRoom.cx, y: dg.bossRoom.cy, r: 165, life: 12, tick: 0, mult: 0, isHazard: true, color: '#f97316' });
          UI.toast('🌋 SÂN ĐẤU RỰC LỬA! Dung nham trào dâng quanh Điện Hỏa Vương!', 'text-orange-400');
        } else if (m.id === 6) {
          this.zones.push({ type: 'blackhole', x: dg.bossRoom.cx - 210, y: dg.bossRoom.cy, r: 170, life: 14, tick: 0, mult: 0, isHazard: true, color: '#a855f7' });
          this.zones.push({ type: 'blackhole', x: dg.bossRoom.cx + 210, y: dg.bossRoom.cy, r: 170, life: 14, tick: 0, mult: 0, isHazard: true, color: '#a855f7' });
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
        this.slashArcs.push({ x: boss.x, y: boss.y, angle: 0, r: 520, life: 0.35, maxLife: 0.35, color: '#ef4444', full: true });
        this.shake = Math.max(this.shake, 14);
        this.bossUlt = null;
        if (warnEl) warnEl.classList.add('hidden');
      }
    } else if (warnEl) {
      warnEl.classList.add('hidden');
    }
  },

  spawnLoop() {
    const m = this.currentMap, p = this.p;
    if (m.isHub) return;

    // Endless Rift Spawner (Map 7): Finite Floor Monster Army!
    if (m.isRift && this.riftState) {
      const rs = this.riftState;
      if (rs.nextPortalOpen || rs.spawnedMobs >= rs.totalMobs || this.enemies.length >= 16) return;
      const fl = rs.floor;
      const coopScale = this.getCoopScaling();
      const a = rand(0, Math.PI * 2), d = rand(340, 620);
      const ex = clamp(p.x + Math.cos(a) * d, m.border + 60, m.w - m.border - 60);
      const ey = clamp(p.y + Math.sin(a) * d, m.border + 60, m.h - m.border - 60);
      const wtM = Math.pow(1.22, fl) * Math.pow(1.35, Account.worldTier - 1);
      const lv = 14 + fl * 8;
      const isElite = Math.random() < 0.26;
      const hp = Math.round((56 + lv * 19) * (isElite ? 3.1 : 1) * wtM * coopScale.hpMult);
      this.enemies.push({
        id: Math.random(), mType: m.mobTypes[randInt(0, m.mobTypes.length - 1)], mapId: 7,
        x: ex, y: ey, r: isElite ? 22 : 16, level: lv, hp, maxHp: hp,
        atk: Math.round((9 + lv * 2.2) * (isElite ? 1.45 : 1) * wtM * coopScale.atkMult), def: Math.round(lv * 1.15),
        spd: rand(94, 130), isElite, isBoss: false, atkCd: rand(1.3, 2.2), hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
      });
      rs.spawnedMobs++;
      return;
    }

    const coopScale = this.getCoopScaling();
    // Chapter Bosses in Dungeon Mode are summoned cleanly via the Boss Altar Ritual [F]!
    if (!this.dungeon) {
      const bossCd = this.getBossCooldownSec(m.id);
      const nearArena = m.bossPos && (
        dist(p.x, p.y, m.bossPos.x, m.bossPos.y) < 480 ||
        (NetMgr.isHost() && [...this.coopPlayers.values()].some(cp => !cp.downed && dist(cp.x, cp.y, m.bossPos.x, m.bossPos.y) < 480))
      );
      if (!this.activeBoss && m.bossPos && bossCd <= 0 && (nearArena || this.bossReadyAutoSpawn[m.id])) {
        if (!this.enemies.find(e => e.isBoss && e.name === m.bossName)) {
          this.bossReadyAutoSpawn[m.id] = false;
          const wtM = Math.pow(1.48, Account.worldTier - 1), lv = m.lvMax + (Account.worldTier - 1) * 18;
          const hp = Math.round((1650 + lv * 185) * wtM * coopScale.hpMult);
          const boss = {
            id: Math.random(), name: m.bossName, mType: m.bossType, bossSprite: m.bossSprite || null, mapId: m.id,
            x: m.bossPos.x, y: m.bossPos.y, r: 52, level: lv, hp, maxHp: hp,
            atk: Math.round((22 + lv * 3.5) * wtM * coopScale.atkMult), def: Math.round(lv * 2),
            spd: 92, isBoss: true, phase: 1, atkCd: 1.6, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
          };
          this.enemies.push(boss); this.activeBoss = boss;
          SFX.play('boss');
          if (NetMgr.isHost()) NetMgr.emitBossSpawn(boss.name, lv, m.id);
        }
      }
    }

    const maxMobs = Math.round((this.dungeon ? 14 : 20) * coopScale.mobCountMult);
    if (this.enemies.length >= maxMobs) return;
    if (dist(p.x, p.y, m.spawn.x, m.spawn.y) < 280) return;

    const a = rand(0, Math.PI * 2), d = rand(380, 620);
    let ex = clamp(p.x + Math.cos(a) * d, m.border + 60, m.w - m.border - 60);
    let ey = clamp(p.y + Math.sin(a) * d, m.border + 60, m.h - m.border - 60);
    const isElite = Math.random() < 0.17;
    const mobR = isElite ? 22 : 16;
    if (this.dungeon && typeof DungeonGen !== 'undefined') {
      const rm = DungeonGen.findRoomAt(this.dungeon, ex, ey);
      if (!rm || rm.type === 'entrance' || rm.type === 'campfire' || rm.type === 'boss' || rm.secret) return;
      if (this.dungeonState && this.dungeonState.lockedRooms && this.dungeonState.lockedRooms[rm.id]) return;
      const safe = DungeonGen.findSafeSpawnPoint(this.dungeon, this.dungeonState, ex, ey, mobR, rm, { clearance: 26 });
      ex = safe.x; ey = safe.y;
      if (!DungeonGen.isPointWalkable(this.dungeon, this.dungeonState, ex, ey, mobR, 20, rm, true)) return;
    }
    if (dist(ex, ey, m.spawn.x, m.spawn.y) < 300) return;

    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 15;
    const isBM = this.activeEvent && this.activeEvent.type === 'bloodmoon';
    const hp = Math.round((48 + lv * 18) * (isElite ? 3.2 : 1) * (isBM ? 1.25 : 1) * wtM * coopScale.hpMult);
    this.enemies.push({
      id: Math.random(), mType: m.mobTypes[randInt(0, m.mobTypes.length - 1)], mapId: m.id,
      x: ex, y: ey, lastSafeX: ex, lastSafeY: ey, r: mobR, level: lv, hp, maxHp: hp,
      atk: Math.round((8 + lv * 2.1) * (isElite ? 1.5 : 1) * (isBM ? 1.25 : 1) * wtM * coopScale.atkMult),
      def: Math.round(lv * 1.1),
      spd: rand(86, 122) * (isBM ? 1.35 : 1), isElite, isBoss: false,
      atkCd: rand(1.4, 2.5), hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
    });
  },

  /* ==================== MASTER LOOP ==================== */
  masterLoop(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.time += rawDt;

    // Rolling FPS counter (+ Co-op diagnostics only when in Co-op!)
    this._fpsFrames++;
    if (now - this._fpsWinStart >= 500) {
      this.fps = Math.min(240, Math.max(1, Math.round(this._fpsFrames * 1000 / Math.max(1, now - this._fpsWinStart))));
      this._fpsFrames = 0;
      this._fpsWinStart = now;
    }
    if (NetMgr.isCoop()) NetMgr.recordFrameForFps();

    if (this.state === 'TITLE') {
      this.renderTitleBackdrop(this.time);
      if (UI.animateTitleCanvas) UI.animateTitleCanvas(this.time);
    } else if (this.state === 'SELECT') {
      this.renderTitleBackdrop(this.time);
      UI.animateSelectCanvases(this.time);
    } else if (this.state === 'MODAL' || this.state === 'DIALOGUE') {
      if (this.p && this.prevStateBeforeModal === 'PLAYING') this.renderWorld();
      else this.renderTitleBackdrop(this.time);
      UI.animateModalCanvases(this.time);
    } else if (this.state === 'PLAYING') {
      if (this.hitstop > 0) this.hitstop -= rawDt;
      else this.updateCombat(rawDt);
      this.renderWorld();
    } else if (this.state === 'DEAD') {
      this.renderWorld();
    }
    requestAnimationFrame(t => this.masterLoop(t));
  },

  updateCombat(dt) {
    const p = this.p, hd = Account.heroes[p.id], st = hd.stats, m = this.currentMap;
    this.saveTimer += dt;
    if (this.saveTimer >= 15) { this.saveTimer = 0; this.syncBackToAccount(); }
    this.camZoom = lerp(this.camZoom || 1, this.targetCamZoom || 1, Math.min(1, dt * 6));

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
      for (const wp of this.weatherPts) {
        wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
        if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
        if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
      }
      if (Account.blessing) {
        Account.blessing.rem -= dt;
        if (Account.blessing.rem <= 0) { Account.blessing = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }
      if (Account.devilPact) {
        Account.devilPact.rem -= dt;
        if (Account.devilPact.rem <= 0) { Account.devilPact = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }

      this.updateActorTimers(p, dt);
      p.mp = Math.min(st.maxMp, (p.mp || 0) + (m.isHub ? st.maxMp * 0.45 : st.mpRegen) * dt);
      this.updateDungeon(dt);

      if (!this.bossCutscene) {
        let mx = Input.joyX, my = Input.joyY;
        if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
        if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
        if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
        if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
        p.moving = (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
        if (p.moving) {
          const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
          if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
          const spd = p.downed ? 75 : st.spd * (p.dashT > 0 ? 3.0 : 1) * (p.buffs.spd > 0 ? 1.25 : 1) * (p.hazardSlow ? 0.65 : 1);
          if (p.dashT > 0 && !p.downed && Account.getQualityCaps().ghosts) Pools.spawnGhost(p.ghosts, p.x, p.y, p.facing, 0.22);
          this.moveActorClamped(p, p.x + mx * spd * dt, p.y + my * spd * dt);
          if (Math.random() < dt * 8) Pools.spawnParticle(p.x, p.y + 18, rand(-18, 18), rand(-10, 5), 0.22, '#e2e8f0', 3.2);
        }
        const wantAtk = Input.atk || Input.keys['j'] || (this.autoAtk && this.hasClientAutoAtkTarget());
        if (!p.downed && wantAtk && p.attackCd <= 0) {
          this.performAttack(p, this.getAim(), true);
        }
      }

      for (let i = this.projs.length - 1; i >= 0; i--) {
        const pr = this.projs[i];
        pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
        if (pr.life <= 0) { Pools.freeProj(pr); Pools.swapPop(this.projs, i); }
      }

      this.camX += (p.x - this.camX) * Math.min(1, dt * 10);
      this.camY += (p.y - this.camY) * Math.min(1, dt * 10);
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
      this.zones = [];
      this.shake = Math.max(0, this.shake - dt * 24);
      NetMgr.tick(dt, this);
      UI.updateHUD();
      return;
    }

    // Monitor Wall-Clock 3-Minute Boss Respawn Timers
    if (Account.bossRespawnAt) {
      for (const midStr of Object.keys(Account.bossRespawnAt)) {
        const mid = Number(midStr);
        const rem = this.getBossCooldownSec(mid);
        if (rem > 0) {
          this.bossWaitingRespawn[mid] = true;
        } else if (this.bossWaitingRespawn[mid]) {
          this.bossWaitingRespawn[mid] = false;
          delete Account.bossRespawnAt[mid];
          this.bossReadyAutoSpawn[mid] = true;
          if (m.id !== mid) UI.toast(`☠️ Boss Chương tại ${getMapDef(mid).name} đã hồi sinh sau 3 phút!`, 'text-amber-300');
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

    if (m.isHub && p.hp < st.maxHp) p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.35 * dt);

    if (st.sets && st.sets.holy4) {
      p.holyShieldCd = (p.holyShieldCd || 6) - dt;
      if (p.holyShieldCd <= 0) {
        p.holyShieldCd = 6.0;
        p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.15);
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
    for (const wp of this.weatherPts) {
      wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
      if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
      if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
    }

    this.updateActorTimers(p, dt);
    this.updateDungeon(dt);

    // Pause action smoothly during 1.85s Boss Awakening Cutscene!
    if (this.bossCutscene) {
      this.camX += ((this.dungeon && this.dungeon.bossPos ? this.dungeon.bossPos.x : p.x) - this.camX) * Math.min(1, dt * 8);
      this.camY += ((this.dungeon && this.dungeon.bossPos ? this.dungeon.bossPos.y : p.y) - this.camY) * Math.min(1, dt * 8);
      Pools.update(dt);
      this.shake = Math.max(0, this.shake - dt * 24);
      if (NetMgr.isCoop()) NetMgr.tick(dt, this);
      UI.updateHUD();
      return;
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
        if (dist(x1 + t * dx, y1 + t * dy, p.x, p.y) < 20) this.hitPlayer(st.maxHp * 0.35 * dt * 3);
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
          const aliveGobs = this.enemies.filter(e => e.isCaravan);
          if (aliveGobs.length === 0 && !ev.chest) {
            ev.chest = { x: ev.exitPortal.x, y: ev.exitPortal.y, opened: false };
            ev.desc = 'Rương Khổng Lồ đã xuất hiện tại Cổng Thoát! Lại gần bấm [F] để mở!';
            ev.timer = Math.max(ev.timer, 35);
            UI.toast('👑 Rương Khổng Lồ đã xuất hiện tại Cổng Thoát! (50% Kho báu / 50% Mimic)', 'text-amber-300');
          }
        }
        if (!ev.isRiftSurprise && ev.timer <= 0) this.activeEvent = null;
      } else if (!m.isRift && !(this.monolith && this.monolith.active)) {
        this.eventTimer -= dt;
        if (this.eventTimer <= 0) { this.eventTimer = 55; this.triggerRandomEvent(); }
      }
    }
    if (m.isRift && this.riftState) this.checkRiftFloorClear();

    // Active continuous buffs for ALL Host/Client actors (Ragnar Whirlwind, Vlad Mist, Vance BulletTime)
    const activeActors = [p, ...(NetMgr.isHost() ? [...this.coopPlayers.values()] : [])];
    for (const act of activeActors) {
      if (!act || act.downed || !act.buffs) continue;
      const ast = this.getActorStats(act);
      if (act.buffs.whirl > 0 && Math.floor(this.time * 12) !== Math.floor((this.time - dt) * 12)) {
        this.aoe(act.x, act.y, 155, 0.78, '#f97316', null, 0, true, ast.atk, act);
        if (act.whirlBranch === 'A') {
          for (const e of this.enemies) {
            const d = dist(act.x, act.y, e.x, e.y);
            if (!e.isBoss && d < 260 && d > 25) {
              const pa = Math.atan2(act.y - e.y, act.x - e.x);
              const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(pa) * 190 * dt, e.y + Math.sin(pa) * 190 * dt, e.r);
              e.x = moved.x; e.y = moved.y;
              this.clampMobToOwnerRoom(e);
            }
          }
        } else if (act.whirlBranch === 'B') {
          const axA = this.time * 6;
          this.projs.push(Pools.allocProj({ ownerId: this.getActorId(act), ownerActor: act, flatAtk: ast.atk, x: act.x, y: act.y, vx: Math.cos(axA) * 560, vy: Math.sin(axA) * 560, r: 12, life: 0.75, mult: 0.9, pierce: 2, color: '#fb923c', status: 'burn', vfx: 'shuriken' }));
        }
        if (act.whirlAwakened && act.buffs.whirl <= dt * 1.6) {
          this.aoe(act.x, act.y, 220, 2.5, '#ef4444', 'burn', 90, true, ast.atk, act);
        }
      }
      if (act.buffs.mist > 0 && Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) {
        for (const e of [...this.enemies]) if (dist(act.x, act.y, e.x, e.y) <= 98 + e.r) {
          this.hitEnemy(e, act.mistDamage ? 1.15 : 0.65, 'bleed', ast.atk, false, 1.0, act);
          this.healActor(act, (ast.maxHp || 200) * (act.mistDamage ? 0.065 : 0.04));
        }
      }
      if (act.buffs.bulletTime > 0) {
        act.buffs.bulletTick = (act.buffs.bulletTick || 0) - dt;
        if (act.buffs.bulletTick <= 0) {
          act.buffs.bulletTick = act.bulletAwakened ? 0.1 : 0.13;
          let aim = (act === p ? this.getAim() : act.aimAngle) + rand(-0.22, 0.22);
          if (act.bulletBranch === 'A' && this.enemies.length > 0) {
            const btgt = this.enemies.find(e => e.isBoss) || this.enemies[0];
            aim = Math.atan2(btgt.y - act.y, btgt.x - act.x);
          }
          if (act === p) SFX.play('shoot');
          this.projs.push(Pools.allocProj({
            ownerId: this.getActorId(act), ownerActor: act, flatAtk: ast.atk,
            x: act.x, y: act.y, vx: Math.cos(aim) * 920, vy: Math.sin(aim) * 920,
            r: 9, life: 1.05, mult: act.bulletAwakened ? 1.12 : 0.95, pierce: act.bulletAwakened ? 3 : 1,
            bounceLeft: act.bulletBranch === 'B' ? 2 : 0,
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
    p.moving = (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
    const prevPx = p.x, prevPy = p.y;
    const feverSpd = p.combo >= 25 ? 1.1 : 1;
    const spd = p.downed ? 75 : st.spd * feverSpd * (p.dashT > 0 ? 3.1 : 1) * (p.buffs.spd > 0 ? 1.28 : 1) * (p.hazardSlow ? 0.65 : 1);
    if (p.moving) {
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
      if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
      if (p.dashT > 0 && !p.downed && Account.getQualityCaps().ghosts) Pools.spawnGhost(p.ghosts, p.x, p.y, p.facing, 0.22);
      if (p.onIce) {
        p.iceVx = lerp(p.iceVx || 0, mx * spd * 1.15, Math.min(1, dt * 3.5));
        p.iceVy = lerp(p.iceVy || 0, my * spd * 1.15, Math.min(1, dt * 3.5));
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

    this.camX += (p.x - this.camX) * Math.min(1, dt * 10);
    this.camY += (p.y - this.camY) * Math.min(1, dt * 10);
    const zm = this.camZoom || 1;
    Input.wx = this.camX + (Input.mx - vw / 2) / zm;
    Input.wy = this.camY + (Input.my - vh / 2) / zm;

    this.detectInteractable();

    const hasTargetNearby = this.autoAtk && !m.isHub && !p.downed && this.enemies.some(e => dist(p.x, p.y, e.x, e.y) < Math.max(st.range + 70, 500));
    if (!p.downed && (Input.atk || Input.keys['j'] || hasTargetNearby) && p.attackCd <= 0) this.performAttack(p);

    // Allied Summons (Skeletons, Kamikaze Bone Golems, Shadow Clones, Nova Turrets & Drones)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const sm = this.summons[i];
      const owner = sm.ownerActor || p;
      sm.life -= dt; sm.atkCd = Math.max(0, sm.atkCd - dt);
      if (sm.frenzy > 0) sm.frenzy -= dt;
      if (sm.life <= 0 || sm.hp <= 0) {
        if (sm.isBoneGolem) {
          this.aoe(sm.x, sm.y, 130, 1.85, '#84cc16', 'poison', 50, true, sm.atk, owner);
          const sc = SpatialGrid.query(sm.x, sm.y, 135, _gridBufAoe);
          for (let ei = 0; ei < sc.length; ei++) if (dist(sm.x, sm.y, sc[ei].x, sc[ei].y) <= 135) sc[ei].armorBreak = 5.0;
        }
        Pools.swapPop(this.summons, i);
        continue;
      }
      if (sm.isDrone && owner) {
        const oa = this.time * 2.4 + (sm.orbitIdx || 0) * Math.PI;
        sm.x = owner.x + Math.cos(oa) * 52; sm.y = owner.y + Math.sin(oa) * 52;
      }
      let tgt = null, bd = sm.isTurret ? 460 : 540;
      const smCands = SpatialGrid.query(sm.x, sm.y, bd, _gridBufHom);
      for (let ei = 0; ei < smCands.length; ei++) {
        const e = smCands[ei];
        if (!e || e.hp <= 0) continue;
        const d = dist(sm.x, sm.y, e.x, e.y);
        if (d < bd) { bd = d; tgt = e; }
      }
      if (sm.isTurret) {
        if (tgt) {
          sm.aim = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (sm.atkCd <= 0) {
            sm.atkCd = sm.overdrive ? 0.28 : 0.52;
            if (sm.isShadowClone) {
              this.projs.push(Pools.allocProj({ ownerId: this.getActorId(owner), ownerActor: owner, flatAtk: sm.atk, x: sm.x, y: sm.y, vx: Math.cos(sm.aim) * 760, vy: Math.sin(sm.aim) * 760, r: 7.5, life: 0.65, mult: 1.0, pierce: 2, color: '#22d3ee', vfx: 'shuriken' }));
            } else {
              this.beams.push({ x1: sm.x, y1: sm.y - 10, x2: tgt.x, y2: tgt.y, life: 0.14, maxLife: 0.14, color: sm.isDrone ? '#facc15' : '#22d3ee', jagged: true });
              this.hitEnemy(tgt, 1.0, null, sm.atk, false, 1.0, owner, sm.isDrone ? 0.35 : 0);
            }
          }
        }
        if (sm.electricLink && !sm.isDrone) {
          for (const other of this.summons) {
            if (other !== sm && other.electricLink && other.id > sm.id && dist(sm.x, sm.y, other.x, other.y) < 320 && Math.floor(this.time * 5) !== Math.floor((this.time - dt) * 5)) {
              this.beams.push({ x1: sm.x, y1: sm.y - 8, x2: other.x, y2: other.y - 8, life: 0.2, maxLife: 0.2, color: '#38bdf8' });
              this.hitLine(sm.x, sm.y, other.x, other.y, 26, 0.75, 'stun', owner);
            }
          }
        }
      } else {
        const frenMult = sm.frenzy > 0 ? 1.6 : 1.0;
        const atkMult = (sm.frenzy > 0 ? 1.25 : 1.0) * (sm.giant > 0 ? 1.4 : 1.0);
        if (tgt) {
          const a = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (sm.isArcher && bd < 320) {
            if (sm.atkCd <= 0) {
              sm.atkCd = 0.9 / frenMult;
              this.projs.push(Pools.allocProj({ ownerId: this.getActorId(owner), ownerActor: owner, flatAtk: sm.atk, x: sm.x, y: sm.y, vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, r: 7, life: 0.65, mult: atkMult, pierce: 1, color: '#84cc16', status: 'poison', vfx: 'arrow' }));
            }
          } else if (bd > sm.r + tgt.r + 6) {
            const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * frenMult * dt, sm.y + Math.sin(a) * sm.spd * frenMult * dt, sm.r);
            sm.x = moved.x; sm.y = moved.y;
          } else if (sm.atkCd <= 0) {
            sm.atkCd = 0.85 / frenMult;
            this.hitEnemy(tgt, atkMult, 'poison', sm.atk, false, 1.0, owner);
            this.slashArcs.push({ x: sm.x, y: sm.y, angle: a, r: 42, span: 1.1, life: 0.14, maxLife: 0.14, color: sm.frenzy > 0 ? '#facc15' : '#84cc16' });
          }
        } else if (dist(sm.x, sm.y, owner.x, owner.y) > 95) {
          const a = Math.atan2(owner.y - sm.y, owner.x - sm.x);
          const moved = this.moveEntityInWorld(sm.x, sm.y, sm.x + Math.cos(a) * sm.spd * dt, sm.y + Math.sin(a) * sm.spd * dt, sm.r);
          sm.x = moved.x; sm.y = moved.y;
        }
      }
    }

    // Active Zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      const zOwner = z.ownerActor || p;
      const zSt = this.getActorStats(zOwner);
      if (z.type === 'meteor') {
        z.t += dt;
        if (z.t >= z.delay) {
          this.aoe(z.x, z.y, z.r, z.mult, z.color, z.status || 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
          this.shake = Math.max(this.shake, 7);
          Pools.swapPop(this.zones, i);
          if (z.leaveBurn) {
            this.zones.push({ ownerActor: zOwner, ownerId: z.ownerId, flatAtk: zSt.atk, type: 'dash_trail', x: z.x, y: z.y, r: z.r * 0.72, life: 2.6, tick: 0, mult: 0.55, color: z.color || '#fb923c', status: 'burn' });
          }
        }
      } else {
        z.life -= dt; z.tick -= dt;
        if (z.chase && this.enemies.length > 0) {
          const ct = this.enemies[0];
          const ca = Math.atan2(ct.y - z.y, ct.x - z.x);
          z.x += Math.cos(ca) * 145 * dt; z.y += Math.sin(ca) * 145 * dt;
        }
        if (z.type === 'vortex' || z.type === 'blackhole') {
          if (z.isHazard) {
            for (const ta of activeActors) {
              if (!ta || ta.downed) continue;
              const pd = dist(ta.x, ta.y, z.x, z.y);
              if (pd < z.r && pd > 16) {
                const pa = Math.atan2(z.y - ta.y, z.x - ta.x);
                this.moveActorClamped(ta, ta.x + Math.cos(pa) * 115 * dt, ta.y + Math.sin(pa) * 115 * dt);
              }
            }
          } else {
            const pull = (z.type === 'blackhole' ? 220 : 175) * (z.pullPower || 1);
            const zPullCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
            for (let ei = 0; ei < zPullCands.length; ei++) {
              const e = zPullCands[ei];
              if (!e || e.hp <= 0 || e.isBoss) continue;
              const d = dist(e.x, e.y, z.x, z.y);
              if (d < z.r && d > 12) {
                const a = Math.atan2(z.y - e.y, z.x - e.x);
                const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(a) * pull * dt, e.y + Math.sin(a) * pull * dt, e.r);
                e.x = moved.x; e.y = moved.y;
                this.clampMobToOwnerRoom(e);
              }
            }
          }
          if (z.resonance && zOwner && dist(zOwner.x, zOwner.y, z.x, z.y) <= z.r + 45) {
            zOwner.buffs = zOwner.buffs || {};
            zOwner.buffs.resonance = 0.25;
            zOwner.cd.Q = Math.max(0, (zOwner.cd.Q || 0) - dt * 0.4);
          }
        }
        if (z.slowProjs) {
          for (const ep of this.eProjs) {
            if (!ep._slowed && dist(ep.x, ep.y, z.x, z.y) <= z.r) { ep.vx *= 0.6; ep.vy *= 0.6; ep._slowed = true; }
          }
        }
        if (z.tick <= 0) {
          z.tick = z.type === 'orbital' ? 0.34 : 0.42;
          if (z.isHazard) {
            for (const ta of activeActors) if (ta && !ta.downed && dist(ta.x, ta.y, z.x, z.y) <= z.r) this.damageActor(ta, (ta.maxHp || 200) * 0.09);
          } else {
            const stType = z.status || (z.type === 'deathfield' ? 'poison' : z.type === 'blizzard' ? 'freeze' : z.type === 'orbital' ? 'burn' : null);
            const zHitCands = SpatialGrid.query(z.x, z.y, z.r, _gridBufProj);
            for (let ei = 0; ei < zHitCands.length; ei++) {
              const e = zHitCands[ei];
              if (!e || e.hp <= 0) continue;
              if (dist(e.x, e.y, z.x, z.y) <= z.r + e.r) {
                if (z.armorBreakZone) e.armorBreak = 3.5;
                if (z.fragile) { e.fragileMult = 1.25; e.slow = Math.max(e.slow || 0, 2.0); }
                this.hitEnemy(e, z.mult, stType, z.flatAtk ?? zSt.atk, false, 1.0, zOwner);
                if (z.type === 'deathfield' || z.drainHeal) this.healActor(zOwner, (zSt.maxHp || 200) * 0.015);
              }
            }
            if (z.healTeam) {
              for (const ally of activeActors) if (ally && !ally.downed && dist(ally.x, ally.y, z.x, z.y) <= z.r) {
                this.healActor(ally, (ally.maxHp || 200) * 0.045);
                ally.buffs = ally.buffs || {}; ally.buffs.resonance = 0.5;
              }
            }
            this.hitDungeonTargets(z.x, z.y, z.r, (z.flatAtk ?? zSt.atk) * z.mult, true, false);
          }
        }
        if (z.life <= 0) {
          if (!z.isHazard && (z.type === 'blackhole' || z.explodeOnEnd)) {
            const endMult = z.novaEnd ? 7.2 : 3.8;
            this.aoe(z.x, z.y, z.r * 1.15, endMult, z.color || '#e879f9', 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
            this.shake = Math.max(this.shake, 11);
          } else if (z.awakened && z.type === 'rain') {
            this.aoe(z.x, z.y, z.r, 2.2, '#4ade80', 'stun', 0, true, z.flatAtk ?? zSt.atk, zOwner);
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
          let best = null, bd = 460;
          const hCands = SpatialGrid.query(pr.x, pr.y, 460, _gridBufHom);
          for (let ei = 0; ei < hCands.length; ei++) {
            const e = hCands[ei];
            if (!e || e.hp <= 0 || pr.hits.has(e.id)) continue;
            const d = dist(pr.x, pr.y, e.x, e.y);
            if (d < bd) { bd = d; best = e; }
          }
          if (best) {
            const sp = Math.hypot(pr.vx, pr.vy) || 520, a = Math.atan2(best.y - pr.y, best.x - pr.x);
            pr.vx += (Math.cos(a) * sp - pr.vx) * 6.5 * dt; pr.vy += (Math.sin(a) * sp - pr.vy) * 6.5 * dt;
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
        if (!e || e.hp <= 0) continue;
        if (!pr.hits.has(e.id) && dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
          pr.hits.add(e.id);
          if (pr.armorBreak) e.armorBreak = 4.0;
          if (pr.doubleChill) e.freeze = Math.max(e.freeze || 0, 1.4);
          if (pr.explodeR) {
            this.aoe(pr.x, pr.y, pr.explodeR, pr.mult, pr.color, pr.status || null, pr.knockback || 0, true, pr.flatAtk ?? prSt.atk, prOwner);
          } else {
            const extraMult = (pr.longRangeBonus && pr.originX !== undefined && dist(pr.originX, pr.originY, e.x, e.y) > 220) ? 1.55 : 1.0;
            this.hitEnemy(e, pr.mult, pr.status || null, pr.flatAtk ?? prSt.atk, !!pr.forceCrit, (pr.extraMult || 1) * extraMult, prOwner, pr.extraPen || 0);
            if (pr.drainHeal) this.healActor(prOwner, (prSt.maxHp || 200) * 0.045);
            if (pr.mpOnHit && prOwner) prOwner.mp = Math.min(prSt.maxMp || 120, (prOwner.mp || 0) + pr.mpOnHit);
          }
          if (pr.shatterOnFreeze && e.freeze > 0) this.aoe(e.x, e.y, 125, pr.mult * 0.85, '#7dd3fc', 'slow', 0, true, pr.flatAtk ?? prSt.atk, prOwner);
          if (pr.splitOnHit) {
            for (let s = 0; s < pr.splitOnHit; s++) {
              const sa = (Math.PI * 2 / pr.splitOnHit) * s;
              const spPr = Pools.allocProj({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: pr.flatAtk, x: e.x, y: e.y, vx: Math.cos(sa) * 520, vy: Math.sin(sa) * 520, r: 8, life: 0.75, mult: 0.65, pierce: 1, homing: true, explodeR: 65, color: '#e879f9', vfx: 'star_orb' });
              spPr.hits.add(e.id);
              this.projs.push(spPr);
            }
          }
          if (pr.chainWind) {
            let chained = 0;
            const chCands = SpatialGrid.query(e.x, e.y, 260, _gridBufAoe);
            for (let ci = 0; ci < chCands.length && chained < pr.chainWind; ci++) {
              const ne = chCands[ci];
              if (ne && ne !== e && ne.hp > 0 && dist(e.x, e.y, ne.x, ne.y) < 260) {
                chained++; this.beams.push({ x1: e.x, y1: e.y, x2: ne.x, y2: ne.y, life: 0.16, maxLife: 0.16, color: '#4ade80' });
                this.hitEnemy(ne, pr.mult * 0.55, null, pr.flatAtk ?? prSt.atk, false, 1.0, prOwner);
              }
            }
          }
          if (pr.healOwnerAndSummons) {
            this.healActor(prOwner, (prSt.maxHp || 200) * 0.04);
            for (const sm of this.summons) if (sm.ownerActor === prOwner) sm.hp = Math.min(sm.maxHp, sm.hp + sm.maxHp * 0.1);
          }
          if (pr.poisonCloud) this.zones.push({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: prSt.atk, type: 'dash_trail', x: e.x, y: e.y, r: 80, life: 3.0, tick: 0, mult: 0.5, color: '#84cc16', status: 'poison' });
          if (pr.leaveBurn) this.zones.push({ ownerId: pr.ownerId, ownerActor: prOwner, flatAtk: prSt.atk, type: 'dash_trail', x: e.x, y: e.y, r: 85, life: 2.5, tick: 0, mult: 0.55, color: '#fb923c', status: 'burn' });
          if (pr.primeShotOnHit && prOwner) prOwner.atkCount = (prOwner.atkCount || 0) + 1;
          if (pr.knockback && !e.isBoss && e.hp > 0) {
            const ka = Math.atan2(pr.vy, pr.vx);
            const moved = this.moveEntityInWorld(e.x, e.y, e.x + Math.cos(ka) * pr.knockback, e.y + Math.sin(ka) * pr.knockback, e.r);
            e.x = moved.x; e.y = moved.y;
            this.clampMobToOwnerRoom(e);
          }
          if (--pr.pierce <= 0) { pr.life = 0; break; }
        }
      }
      if (pr.life > 0) this.hitDungeonTargets(pr.x, pr.y, pr.r + 8, (pr.flatAtk ?? prSt.atk) * pr.mult, false, !!pr.forceCrit);
    }

    // Enemy Projectiles & Telegraphs (blocked by Dungeon walls & Stone Pillars, pooled + swap-and-pop!)
    for (let i = this.eProjs.length - 1; i >= 0; i--) {
      const ep = this.eProjs[i]; ep.x += ep.vx * dt; ep.y += ep.vy * dt; ep.life -= dt;
      if (ep.life <= 0) { Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i); continue; }
      if (this.dungeon && typeof DungeonGen !== 'undefined') {
        const wHit = DungeonGen.checkProjectileCollision(this.dungeon, this.dungeonState, ep.x, ep.y, ep.r * 0.7);
        if (wHit) {
          for (let k = 0; k < 3; k++) Pools.spawnParticle(ep.x, ep.y, rand(-70, 70), rand(-70, 70), 0.18, ep.color || '#f43f5e', 3);
          Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i); continue;
        }
      }
      if (dist(ep.x, ep.y, p.x, p.y) < ep.r + p.r - 3) {
        this.hitPlayer(ep.dmg);
        Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i);
        continue;
      }
      if (NetMgr.isHost()) {
        for (const cp of this.coopPlayers.values()) {
          if (!cp.downed && dist(ep.x, ep.y, cp.x, cp.y) < ep.r + cp.r - 3) {
            this.damageCoopPlayer(cp, ep.dmg);
            Pools.freeEProj(ep); Pools.swapPop(this.eProjs, i);
            break;
          }
        }
      }
    }
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i]; tg.t += dt;
      if (tg.t >= tg.dur) {
        if (dist(p.x, p.y, tg.x, tg.y) < tg.r + p.r) this.hitPlayer(tg.dmg);
        if (NetMgr.isHost()) {
          for (const cp of this.coopPlayers.values()) {
            if (!cp.downed && dist(cp.x, cp.y, tg.x, tg.y) < tg.r + cp.r) this.damageCoopPlayer(cp, tg.dmg);
          }
        }
        if (tg.friendlyFire) {
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: 0, r: tg.r, life: 0.25, maxLife: 0.25, color: '#e879f9', full: true });
          this.shake = Math.max(this.shake, 5);
          const ffCands = SpatialGrid.query(tg.x, tg.y, tg.r, _gridBufAoe);
          for (let ei = 0; ei < ffCands.length; ei++) {
            const e = ffCands[ei];
            if (e && e.hp > 0 && dist(e.x, e.y, tg.x, tg.y) <= tg.r + e.r) {
              const mdmg = Math.round(e.isBoss ? e.maxHp * 0.08 : e.maxHp * 0.55);
              e.hp -= mdmg; e.hitFlash = 0.14;
              Pools.spawnFloat(e.x, e.y - 26, `☄️-${fmt(mdmg)}`, '#e879f9', 17, 0.8, true);
              if (e.hp <= 0) this.killEnemy(e);
            }
          }
        }
        Pools.swapPop(this.telegraphs, i);
      }
    }

    // Enemies AI with Dungeon Wall Sliding
    this.spawnLoop();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]; if (!e) continue;
      const tp = this.getNearestTargetPlayer(e.x, e.y);
      const d = dist(e.x, e.y, tp.x, tp.y);
      if (!m.isRift && !e.isBoss && !e.isCaravan && !e.roomGuard && !(this.rescueState && this.rescueState.ambushIds.includes(e.id)) && dist(e.x, e.y, p.x, p.y) > 1350) {
        Pools.swapPop(this.enemies, i);
        continue;
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt); e.slow = Math.max(0, (e.slow || 0) - dt);
      e.armorBreak = Math.max(0, (e.armorBreak || 0) - dt);

      if (e.poison > 0) { e.poison -= dt; e.hp -= (e.poisonDmg || 4) * dt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.bleed > 0)  { e.bleed -= dt;  e.hp -= (e.bleedDmg || 5) * dt;  if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.burn > 0)   { e.burn -= dt;   e.hp -= (e.burnDmg || 6) * dt;   if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.freeze > 0) { e.freeze -= dt; continue; }
      if (e.stun > 0)   { e.stun -= dt;   continue; }

      const slowMult = e.slow > 0 ? 0.55 : 1.0;
      if (e.isCaravan && this.activeEvent && this.activeEvent.exitPortal) {
        const ex = this.activeEvent.exitPortal.x, ey = this.activeEvent.exitPortal.y;
        const ga = Math.atan2(ey - e.y, ex - e.x);
        e.facing = Math.cos(ga) >= 0 ? 1 : -1;
        e.x += Math.cos(ga) * e.spd * slowMult * dt;
        e.y += Math.sin(ga) * e.spd * slowMult * dt;
        e.coinCd -= dt;
        if (e.coinCd <= 0) { e.coinCd = 0.45; this.pickups.push({ x: e.x, y: e.y, kind: 'gold', life: 25 }); }
        if (dist(e.x, e.y, ex, ey) < 42) {
          Pools.swapPop(this.enemies, i);
          UI.toast('💨 Một Goblin Kho Báu đã tẩu thoát qua Cổng Vàng!', 'text-amber-300');
          continue;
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
      if (d > e.r + tp.r + 4 && (!e.roomGuard || d < 720)) {
        // SpatialHashGrid O(N) soft push-apart prevents mob pile-ups without O(N^2) scans
        let pushX = 0, pushY = 0;
        if (!e.isBoss && typeof SpatialGrid !== 'undefined') {
          const nb = SpatialGrid.query(e.x, e.y, e.r * 2.2, _gridBufSep);
          const minSep = e.r * 1.75;
          for (let ni = 0; ni < nb.length; ni++) {
            const o = nb[ni];
            if (!o || o === e || o.isBoss) continue;
            const dx = e.x - o.x, dy = e.y - o.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.25 && d2 < minSep * minSep) {
              const sd = Math.sqrt(d2);
              const f = (minSep - sd) / minSep * 85;
              pushX += (dx / sd) * f;
              pushY += (dy / sd) * f;
            }
          }
        }
        const moved = this.moveEntityInWorld(e.x, e.y, e.x + (Math.cos(a) * e.spd * slowMult + pushX) * dt, e.y + (Math.sin(a) * e.spd * slowMult + pushY) * dt, e.r);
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
        if (e.isBoss && this.dungeon && this.dungeon.bossRoom) {
          const br = this.dungeon.bossRoom;
          e.x = clamp(e.x, br.x + e.r + 24, br.x + br.w - e.r - 24);
          e.y = clamp(e.y, br.y + e.r + 24, br.y + br.h - e.r - 24);
        }
      }
      e.vx = dt > 0.001 ? (e.x - prevEx) / dt : 0;
      e.vy = dt > 0.001 ? (e.y - prevEy) / dt : 0;
      if (tp === p && d < e.r + p.r + 4) this.hitPlayer(e.atk * dt * 2.2);

      e.atkCd -= dt * slowMult;
      if (e.atkCd <= 0 && d < 660) {
        if (e.isBoss) {
          const hpPct = e.hp / e.maxHp;
          const prevPhase = e.phase || 1;
          e.phase = hpPct < 0.25 ? 3 : hpPct < 0.55 ? 2 : 1;
          if (e.phase > prevPhase) {
            SFX.play('boss');
            this.shake = Math.max(this.shake, 10);
            UI.toast(`🔥 ${e.name} bước vào GIAI ĐOẠN ${e.phase}/3${e.phase === 3 ? ' (CUỒNG NỘ)!' : '!'}`, 'text-rose-400');
          }
          e.atkCd = e.phase === 3 ? 0.98 : e.phase === 2 ? 1.28 : 1.75;
          e.pat = (e.pat + 1) % (e.phase === 3 ? 4 : 3);
          if (e.pat === 0) {
            const cnt = e.phase === 3 ? 18 : e.phase === 2 ? 14 : 9;
            const bCol = (typeof BOSS_AURA_COLORS !== 'undefined' && BOSS_AURA_COLORS[e.bossSprite]) || (e.mType === 'frostgolem' ? '#38bdf8' : '#fb923c');
            for (let k = 0; k < cnt; k++) { const ba = (Math.PI * 2 / cnt) * k + this.time; this.eProjs.push(Pools.allocEProj(e.x, e.y, Math.cos(ba) * 240, Math.sin(ba) * 240, 8.5, 3, e.atk, bCol)); }
          } else if (e.pat === 1) {
            for (let k = 0; k < e.phase + 2; k++) this.telegraphs.push({ x: tp.x + rand(-120, 120), y: tp.y + rand(-120, 120), r: 74, t: 0, dur: 1.05, dmg: e.atk * 1.5 });
          } else if (e.pat === 3) {
            for (let k = 0; k < 6; k++) {
              const ra = (Math.PI * 2 / 6) * k + this.time;
              this.telegraphs.push({ x: e.x + Math.cos(ra) * 165, y: e.y + Math.sin(ra) * 165, r: 72, t: 0, dur: 1.1, dmg: e.atk * 1.65 });
            }
          } else {
            for (let k = -2; k <= 2; k++) this.eProjs.push(Pools.allocEProj(e.x, e.y, Math.cos(a + k * 0.18) * 315, Math.sin(a + k * 0.18) * 315, 8, 2.4, e.atk, '#f43f5e'));
          }
        } else if (e.isElite || e.mType === 'bat') {
          e.atkCd = 2.4;
          if (e.isElite) this.telegraphs.push({ x: tp.x, y: tp.y, r: 54, t: 0, dur: 1.0, dmg: e.atk * 1.4 });
          else this.eProjs.push(Pools.allocEProj(e.x, e.y, Math.cos(a) * 265, Math.sin(a) * 265, 6, 2.2, e.atk, '#c084fc'));
        }
      }
    }

    // Pickups (Blood Gems & Caravan Gold Coins)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i]; pk.life -= dt;
      if (pk.life <= 0) { Pools.swapPop(this.pickups, i); continue; }
      const pd = dist(p.x, p.y, pk.x, pk.y);
      if (pd < 150) { const pa = Math.atan2(p.y - pk.y, p.x - pk.x); pk.x += Math.cos(pa) * 340 * dt; pk.y += Math.sin(pa) * 340 * dt; }
      if (pd < 42) {
        if (pk.kind === 'gold') {
          Account.gold += 45;
          Pools.spawnFloat(p.x, p.y - 30, '+45🪙', '#fde047', 13, 0.6, false);
        } else if (pk.kind === 'bloodgem' && this.activeEvent && this.activeEvent.type === 'bloodmoon') {
          this.activeEvent.gems++;
          Pools.spawnFloat(p.x, p.y - 30, `🩸 ${this.activeEvent.gems}/20`, '#f43f5e', 14, 0.7, false);
          if (this.activeEvent.gems >= 20 && !this.activeEvent.bossSpawned) this.summonBloodwolfBoss();
        }
        SFX.play('equip');
        Pools.swapPop(this.pickups, i);
      }
    }

    // Loot Drops
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i]; l.life -= dt;
      if (l.life <= 0) { Pools.swapPop(this.loots, i); continue; }
      const ld = dist(p.x, p.y, l.x, l.y);
      if (ld < 145 && Account.bag.length < MAX_BAG_SIZE) { const la = Math.atan2(p.y - l.y, p.x - l.x); l.x += Math.cos(la) * 320 * dt; l.y += Math.sin(la) * 320 * dt; }
      if (ld < 48 && Account.bag.length < MAX_BAG_SIZE) {
        Account.bag.push(l.item);
        Pools.spawnFloat(p.x, p.y - 34, `+ ${l.item.name}`, RARITIES[l.item.rarity].color, 14, 0.95, false);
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

  summonBloodwolfBoss() {
    const ev = this.activeEvent, m = this.currentMap;
    ev.bossSpawned = true; ev.timer = 90;
    const lv = Math.max(m.lvMax, Account.heroes[this.p.id].level + 2);
    const wtM = Math.pow(1.48, Account.worldTier - 1);
    const hp = Math.round((1900 + lv * 180) * wtM);
    const wolf = {
      id: Math.random(), name: 'Huyết Lang Ma Vương', mType: 'bloodwolf', bossSprite: 'bloodwolf', mapId: m.id,
      x: ev.altar.x, y: ev.altar.y, r: 46, level: lv, hp, maxHp: hp,
      atk: Math.round((24 + lv * 3.5) * wtM), def: Math.round(lv * 1.9),
      spd: 124, isBoss: true, phase: 1, atkCd: 1.4, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0
    };
    this.enemies.push(wolf); this.activeBoss = wolf;
    SFX.play('boss');
    UI.toast('🐺 ĐỦ 20 HUYẾT NGỌC! BOSS ẨN HUYẾT LANG MA VƯƠNG ĐÃ GIÁNG LÂM!', 'text-rose-400');
  },

  /* ==================== RENDER WORLD ==================== */
  renderWorld() {
    const ctx = this.ctx, w = window.innerWidth, h = window.innerHeight, p = this.p, m = this.currentMap;
    if (!p) return;
    const caps = (typeof Account !== 'undefined' && Account.getQualityCaps) ? Account.getQualityCaps() : { shake: true, ghosts: true };
    const shakeAmt = (!caps.shake || (Account.settings && Account.settings.screenShake === false)) ? 0 : this.shake;
    const camX = this.camX - w / 2 + (Math.random() - 0.5) * shakeAmt;
    const camY = this.camY - h / 2 + (Math.random() - 0.5) * shakeAmt;
    const zm = this.camZoom || 1;
    const halfW = (w / 2) / zm + 120, halfH = (h / 2) / zm + 120;
    const viewRect = { left: this.camX - halfW, right: this.camX + halfW, top: this.camY - halfH, bottom: this.camY + halfH };
    const inView = (x, y, pad = 0) => x >= viewRect.left - pad && x <= viewRect.right + pad && y >= viewRect.top - pad && y <= viewRect.bottom + pad;

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zm, zm);
    ctx.translate(-w / 2 - camX, -h / 2 - camY);

    const usedChunks = (typeof MapChunkCache !== 'undefined') ? MapChunkCache.drawVisible(ctx, this, m, viewRect) : false;
    if (!usedChunks) {
      ctx.fillStyle = MapPatterns[m.id] || m.ground;
      ctx.fillRect(0, 0, m.w, m.h);
      drawMapBorders(ctx, m, this.time, viewRect);
    }

    if (this.dungeon) {
      if (typeof drawDungeonFloorObjects === 'function') drawDungeonFloorObjects(ctx, this, viewRect, this.time, usedChunks);
      else if (typeof drawDungeonWorld === 'function') drawDungeonWorld(ctx, this, this.time);
    }

    if (m.isHub && m.waystone && inView(m.waystone.x, m.waystone.y, 110)) drawWaystone(ctx, m.waystone.x, m.waystone.y, this.time);
    if (m.returnPortal && inView(m.returnPortal.x, m.returnPortal.y, 100)) drawPortal(ctx, m.returnPortal.x, m.returnPortal.y, '🏛️ Cổng Về Thánh Địa', true, '#38bdf8', this.time);
    if (m.nextPortal && inView(m.nextPortal.x, m.nextPortal.y, 100)) {
      const bossDead = m.isHub || !!(Account.defeatedBossMaps && Account.defeatedBossMaps[m.id]) || !!(this.dungeonState && this.dungeonState.bossRitualState === 'defeated');
      const unl = bossDead && Account.isMapUnlocked(m.nextPortal.targetMapId);
      const lockMsg = unl ? '' : `Hạ gục ${m.bossName} để mở khóa`;
      drawPortal(ctx, m.nextPortal.x, m.nextPortal.y, m.nextPortal.label, unl, '#fbbf24', this.time, lockMsg);
    }

    if (!m.isHub && !m.isRift && m.bossPos && !this.dungeon && inView(m.bossPos.x, m.bossPos.y, 260)) {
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

    drawSpecialEventObjects(ctx, this, this.time);

    const isCliRender = NetMgr.isClient();
    const zonesToDraw = isCliRender && NetInterpolator.getZonesView ? NetInterpolator.getZonesView() : this.zones;
    for (const z of zonesToDraw) if (inView(z.x, z.y, z.r || 120)) drawZoneVfx(ctx, z, this.time);

    const cEvView = isCliRender && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
    const cRiftView = isCliRender && NetInterpolator.getRiftView ? NetInterpolator.getRiftView() : null;
    const tgsToDraw = isCliRender ? NetInterpolator.getTelegraphsView() : this.telegraphs;
    for (const tg of tgsToDraw) if (inView(tg.x, tg.y, tg.r || 80)) drawTelegraphVfx(ctx, tg, this.time);

    if (cEvView) {
      if (cEvView.k === 'ml') {
        drawSpecialEventObjects(ctx, { monolith: { x: cEvView.x, y: cEvView.y, radius: 500, active: true, done: false, timer: cEvView.t, wave: cEvView.w, laserAngle: cEvView.la / 100 }, pickups: [] }, this.time);
      } else if (cEvView.k === 'bloodmoon') {
        drawSpecialEventObjects(ctx, { activeEvent: { type: 'bloodmoon', altar: { x: cEvView.ax, y: cEvView.ay }, gems: cEvView.g, bossSpawned: !!cEvView.bs }, pickups: [] }, this.time);
      } else if (cEvView.k === 'meteor_storm' && cEvView.cr) {
        drawSpecialEventObjects(ctx, { activeEvent: { type: 'meteor_storm', crystals: cEvView.cr.map(c => ({ x: c.x, y: c.y, hp: c.hp, maxHp: c.mh })) }, pickups: [] }, this.time);
      } else if (cEvView.k === 'caravan') {
        drawSpecialEventObjects(ctx, { activeEvent: { type: 'caravan', exitPortal: { x: cEvView.ex, y: cEvView.ey }, chest: cEvView.chest ? { x: cEvView.ex, y: cEvView.ey, opened: false } : null }, pickups: [] }, this.time);
      }
    }

    for (const l of this.loots) {
      if (!inView(l.x, l.y, 40)) continue;
      const col = RARITIES[l.item.rarity].color;
      if (l.item.rarity >= 2) {
        const bh = 70 + l.item.rarity * 13;
        const grd = ctx.createLinearGradient(l.x, l.y, l.x, l.y - bh);
        grd.addColorStop(0, col + 'dd'); grd.addColorStop(1, col + '00');
        ctx.fillStyle = grd; ctx.fillRect(l.x - 5, l.y - bh, 10, bh);
      }
      ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(l.x, l.y + Math.sin(this.time * 5) * 4, l.item.uniqueEffect ? 12 : 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    const hd = Account.heroes[p.id], wep = hd.equip.weapon;
    const renderList = [];
    const downedTeammates = [];
    const enemiesToDraw = isCliRender ? [...NetInterpolator.getRemoteEnemies().values()] : this.enemies;
    const summonsToDraw = isCliRender ? [...NetInterpolator.getRemoteSummons().values()] : this.summons;
    const remoteProjVals = isCliRender ? [...NetInterpolator.getRemoteProjs().values()] : null;
    const projsToDraw = isCliRender ? [...remoteProjVals.filter(pr => pr.ownerType === 0), ...this.projs] : this.projs;
    const eProjsToDraw = isCliRender ? remoteProjVals.filter(pr => pr.ownerType === 1) : this.eProjs;

    for (const pr of this.props) if (inView(pr.x, pr.y, 64)) renderList.push({ y: pr.y, fn: () => drawProp(ctx, pr, this.time) });
    for (const npc of this.mapNpcs) {
      if (!inView(npc.x, npc.y, 80)) continue;
      let marker = null;
      if (npc.id === 'eldrin') marker = Account.hasClaimableStory() ? '?' : (Account.getCurrentStoryQuest() ? '!' : null);
      else if (npc.id === 'knight') marker = (this.rescueState && this.rescueState.rescued && !this.rescueState.talked) ? '?' : '!';
      else if (npc.id === 'shade') marker = '!';
      const inRange = !!(this.nearbyInteract && this.nearbyInteract.kind === 'npc' && this.nearbyInteract.npc === npc);
      renderList.push({
        y: npc.y, fn: () => {
          drawNPCVisual(ctx, npc.id, npc.x, npc.y, this.time, 1, marker, inRange);
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          ctx.strokeText(npc.name, npc.x, npc.y + 36); ctx.fillStyle = inRange ? '#fef08a' : npc.color; ctx.fillText(npc.name, npc.x, npc.y + 36);
        }
      });
    }
    for (const sm of summonsToDraw) if (inView(sm.x, sm.y, 60)) renderList.push({ y: sm.y, fn: () => drawMonster(ctx, sm, this.time) });
    for (const e of enemiesToDraw) if (inView(e.x, e.y, e.isBoss ? 140 : 60)) renderList.push({ y: e.y, fn: () => drawMonster(ctx, e, this.time) });

    const teammates = NetMgr.isHost()
      ? [...this.coopPlayers.values()]
      : NetMgr.isClient()
        ? [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId())
        : [];
    for (const tm of teammates) {
      if (tm.downed) downedTeammates.push(tm);
      if (!inView(tm.x, tm.y, 80)) continue;
      const customAv = NetMgr.getRemoteAvatars().get(tm.id);
      const bubble = NetMgr.getChatBubbles().get(tm.id);
      renderList.push({
        y: tm.y, fn: () => {
          if (customAv && customAv.complete) {
            ctx.save(); ctx.translate(tm.x, tm.y); ctx.scale(tm.facing, 1);
            if (tm.downed) ctx.globalAlpha = 0.55;
            ctx.drawImage(customAv, -34, -48, 68, 68);
            ctx.restore();
          } else {
            drawHeroVisual(ctx, tm.heroId, {
              x: tm.x, y: tm.y, time: this.time, moving: tm.moving, facing: tm.facing,
              swingProgress: tm.swing > 0 ? 1 - tm.swing : 0,
              weaponType: tm.weaponType, weaponRarity: tm.weaponRarity, weaponSprite: tm.weaponSprite,
              iFrame: tm.downed ? 0.2 : tm.iFrame, showWeapon: !tm.downed
            });
          }
          drawCoopHeroOverlay(ctx, tm.x, tm.y, tm.name, tm.hp, tm.maxHp, tm.downed, tm.downedTimer, tm.reviveProg, bubble, this.time);
        }
      });
    }

    const myBubble = NetMgr.getChatBubbles().get(NetMgr.getLocalId());
    renderList.push({
      y: p.y, fn: () => {
        if (caps.ghosts) {
          for (const g of p.ghosts) {
            ctx.save(); ctx.globalAlpha = clamp(g.life * 2.1, 0, 0.45);
            drawHeroVisual(ctx, p.id, { x: g.x, y: g.y, time: this.time, moving: true, facing: g.facing, showWeapon: false });
            ctx.restore();
          }
        }
        drawHeroVisual(ctx, p.id, {
          x: p.x, y: p.y, time: this.time, moving: p.moving, facing: p.facing,
          swingProgress: p.swing > 0 ? 1 - p.swing : 0,
          weaponType: hd.stats.weaponType, weaponRarity: wep ? wep.rarity : 0,
          weaponSprite: wep ? wep.customSprite : null,
          iFrame: p.downed ? 0.2 : p.iFrame, hitFlash: p.hitFlash, showWeapon: !p.downed,
          fever: p.combo >= 25, mist: p.buffs.mist > 0
        });
        if (p.downed || myBubble) {
          drawCoopHeroOverlay(ctx, p.x, p.y, NetMgr.getLocalName() || getHeroDef(p.id).name, p.hp, hd.stats.maxHp, p.downed, p.downedTimer, p.reviveProg, myBubble, this.time);
        }
      }
    });
    if (this.dungeon && typeof collectDungeonRenderables === 'function') {
      collectDungeonRenderables(ctx, this, renderList, viewRect, this.time);
    }
    renderList.sort((a, b) => a.y - b.y);
    for (let ri = 0; ri < renderList.length; ri++) renderList[ri].fn();

    if (this.dungeon && typeof drawDungeonForeground === 'function') {
      drawDungeonForeground(ctx, this, this.time);
    }

    if (!m.isHub && m.bossPos && dist(p.x, p.y, m.bossPos.x, m.bossPos.y) > 260) {
      const ba = Math.atan2(m.bossPos.y - p.y, m.bossPos.x - p.x);
      ctx.save(); ctx.translate(p.x + Math.cos(ba) * 66, p.y + Math.sin(ba) * 66); ctx.rotate(ba);
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    for (const bm of this.beams) {
      if (inView(bm.x1, bm.y1, 20) || inView(bm.x2, bm.y2, 20)) drawBeamVfx(ctx, bm);
    }
    for (const sa of this.slashArcs) {
      if (inView(sa.x, sa.y, sa.r || 100)) drawSlashVfx(ctx, sa);
    }

    const riftOpen = (this.riftState && this.riftState.nextPortalOpen) || (cRiftView && cRiftView.nextPortalOpen);
    if (riftOpen && inView(1200, 1200, 100)) {
      const flNum = (this.riftState && this.riftState.floor) || (cRiftView ? cRiftView.floor : 1);
      drawPortal(ctx, 1200, 1200, `🌀 Sang Tầng ${flNum + 1} [F]`, true, '#38bdf8', this.time);
    }

    for (const pr of projsToDraw) if (inView(pr.x, pr.y, (pr.r || 12) + 20)) drawProjectileVfx(ctx, pr, this.time);
    for (const ep of eProjsToDraw) {
      if (!inView(ep.x, ep.y, (ep.r || 10) + 16)) continue;
      ctx.fillStyle = ep.color || ep.c || '#f43f5e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const pt of Pools.particles) {
      if (!inView(pt.x, pt.y, pt.size + 6)) continue;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1); ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
    for (const fl of Pools.floats) {
      if (!inView(fl.x, fl.y, 72)) continue;
      const ratio = clamp(fl.life / fl.maxLife, 0, 1);
      const popScale = fl.isCrit && ratio > 0.78 ? 1.28 : 1.0;
      ctx.globalAlpha = Math.min(1, fl.life * 2.0);
      ctx.font = `900 ${Math.round(fl.size * popScale)}px "Baloo 2", sans-serif`;
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeText(fl.text, fl.x, fl.y); ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (downedTeammates.length > 0) drawOffscreenDownedArrows(ctx, camX, camY, w, h, downedTeammates, this.time);
    if (this.dungeon && this.dungeonState && typeof drawOffscreenLockdownArrows === 'function') {
      const ds = this.dungeonState;
      const lockMobs = [];
      for (const [rmIdStr, isLocked] of Object.entries(ds.lockedRooms || {})) {
        if (!isLocked) continue;
        const rmId = Number(rmIdStr), rm = this.dungeon.rooms[rmId];
        if (isCliRender) {
          for (const em of enemiesToDraw) {
            if (rm && DungeonGen.isPointInsideRect(em.x, em.y, rm, 32)) lockMobs.push(em);
          }
        } else {
          for (const em of this.enemies) {
            if (em.ownerRoomId === rmId && em.hp > 0) lockMobs.push(em);
          }
        }
      }
      if (lockMobs.length > 0) drawOffscreenLockdownArrows(ctx, this.camX, this.camY, w, h, zm, lockMobs, this.time);
    }
    drawWeatherScreen(ctx, m, this.weatherPts, w, h);

    const isBloodMoonNow = (this.activeEvent && this.activeEvent.type === 'bloodmoon') || (cEvView && cEvView.k === 'bloodmoon');
    if (isBloodMoonNow) {
      const px = w / 2 + (p.x - this.camX) * zm, py = h / 2 + (p.y - this.camY) * zm;
      const fog = ctx.createRadialGradient(px, py, 165 * zm, px, py, 360 * zm);
      fog.addColorStop(0, 'rgba(127, 29, 29, 0.04)');
      fog.addColorStop(0.65, 'rgba(69, 10, 10, 0.65)');
      fog.addColorStop(1, 'rgba(18, 4, 12, 0.94)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, w, h);
    }

    // Throttle Minimap redraw to 10Hz (every 100ms) instead of 60Hz!
    if (this._minimapLastTime === undefined || this._minimapLastTime < 0 || this.time - this._minimapLastTime >= 0.1) {
      this._minimapLastTime = this.time;
      this.renderMinimap();
    }
  },

  renderMinimap() {
    const mc = this.mCtx, m = this.currentMap;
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
      const mList = NetMgr.isClient() ? [...NetInterpolator.getRemoteEnemies().values()] : this.enemies;
      for (const e of mList) {
        mc.fillStyle = e.isBoss ? '#ef4444' : '#fb7185';
        mc.fillRect(e.x * sx - 2, e.y * sy - 2, e.isBoss ? 5 : 3.5, e.isBoss ? 5 : 3.5);
      }
    }
    for (const npc of this.mapNpcs) { mc.fillStyle = npc.color; mc.fillRect(npc.x * sx - 2.5, npc.y * sy - 2.5, 5, 5); }
    if (NetMgr.isCoop()) {
      const mates = NetMgr.isHost()
        ? [...this.coopPlayers.values()]
        : [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId());
      for (const tm of mates) {
        mc.fillStyle = tm.downed ? '#f43f5e' : '#22d3ee';
        mc.beginPath(); mc.arc(tm.x * sx, tm.y * sy, 3.5, 0, Math.PI * 2); mc.fill();
      }
    }
    mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(this.p.x * sx, this.p.y * sy, 3.5, 0, Math.PI * 2); mc.fill();
  }
};
