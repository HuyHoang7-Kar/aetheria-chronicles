/* ============================================================================
   MAIN GAME ENGINE v7.0 — ANIMATED TITLE BACKDROP, INTEGER NET-IDS, SEEDED MAPS,
   STRICT HOST/CLIENT SEPARATION & 7 INSTANCED MAPS
   ============================================================================ */
const Game = {
  state: 'TITLE', // 'TITLE' | 'SELECT' | 'PLAYING' | 'MODAL' | 'DIALOGUE' | 'DEAD'
  prevStateBeforeModal: 'TITLE',
  canvas: null, ctx: null, mini: null, mCtx: null, port: null, pCtx: null,
  autoAim: true, autoAtk: false,
  lastTime: 0, time: 0, hitstop: 0, shake: 0, saveTimer: 0, eventTimer: 32,
  camX: 900, camY: 900, transitioning: false,
  fps: 60, _fpsFrames: 0, _fpsWinStart: 0,

  // Host monotonic integer netId generator & deterministic terrain seed
  nextNetId: 1,
  mapSeed: 1,
  pendingMapSeed: null,
  titleMotes: [],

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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      else if (k === ' ' || k === 'shift') { e.preventDefault(); this.tryDash(); }
      else if (k === 'q') { this.castSkill('Q'); }
      else if (k === 'e') { this.castSkill('E'); }
      else if (k === 'r') { this.castSkill('R'); }
      else if (k === 'h') this.usePotion();
      else if (k === 'i' || k === 'b' || k === 'c') UI.openInventory(Account.activeHeroId);
      else if (k === 'k') UI.openBestiaryModal();
      else if (k === 'l') UI.openQuestModal();
      else if (k === 'm') UI.openMapModal();
    });
    window.addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0; });
    this.canvas.addEventListener('mousemove', e => { Input.mx = e.clientX; Input.my = e.clientY; });
    this.canvas.addEventListener('mousedown', e => { if (e.button === 0 && this.state === 'PLAYING') Input.atk = true; });
    window.addEventListener('mouseup', () => { Input.atk = false; });
    this.mini.addEventListener('click', () => { if (this.state === 'PLAYING') UI.openMapModal(); });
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
  teleportToMap(mapId, fromHostSync = false, forcedSeed = null) {
    if (this.transitioning) return;
    if (!fromHostSync && !Account.isMapUnlocked(mapId)) {
      const mDef = getMapDef(mapId);
      const prev = getMapDef(mapId - 1);
      UI.toast(`🔒 Cần hạ ${prev.bossName} hoặc đạt Lv.${mDef.unlockLv} để mở ${mDef.name}!`, 'text-rose-400');
      return;
    }
    if (NetMgr.isClient() && !fromHostSync) {
      const mDef = getMapDef(mapId);
      NetMgr.requestMapChange(mapId);
      UI.toast(`🗺️ Đã gửi yêu cầu chuyển tới ${mDef.name} cho Chủ phòng! (Chủ phòng bấm [M] hoặc đi qua Cổng để đưa cả đội đi)`, 'text-sky-300');
      return;
    }
    const nextSeed = forcedSeed || (((Date.now() & 0xfffff) ^ (mapId * 7919)) >>> 0) || 1;
    if (NetMgr.isHost()) {
      NetMgr.emitChangeMap(mapId, nextSeed);
      this.portalVote = null;
    }
    this.transitioning = true;
    SFX.play('portal');
    const fade = document.getElementById('mapFadeOverlay');
    fade.style.opacity = '1';
    setTimeout(() => {
      this.loadMapInstance(mapId, true, nextSeed);
      fade.style.opacity = '0';
      setTimeout(() => { this.transitioning = false; }, 400);
    }, 400);
  },

  loadMapInstance(mapId, showBanner = true, forcedSeed = null) {
    const m = getMapDef(mapId);
    this.currentMap = m;
    this.mapSeed = forcedSeed || this.pendingMapSeed || (((Date.now() & 0xfffff) ^ (m.id * 7919)) >>> 0) || 1;
    this.pendingMapSeed = null;
    const rng = this.seededRng(this.mapSeed);
    const sRand = (a, b) => a + rng() * (b - a);
    Account.currentMapId = m.id;
    SFX.setTrack(m.id);

    // Clear all previous map entities completely (zero bleed-over!)
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.loots = []; this.pickups = [];
    this.slashArcs = []; this.beams = [];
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
      this.p.x = m.spawn.x;
      this.p.y = m.spawn.y;
      this.p.vx = 0; this.p.vy = 0;
      this.p.downed = false; this.p.downedTimer = 0; this.p.reviveProg = 0;
      this.camX = m.spawn.x;
      this.camY = m.spawn.y;
      this.p.iFrame = 1.0;
    }
    // Reposition all Host Co-op teammates to new map spawn too!
    for (const cp of this.coopPlayers.values()) {
      cp.x = m.spawn.x + rand(-48, 48);
      cp.y = m.spawn.y + rand(-48, 48);
      cp.vx = 0; cp.vy = 0;
      cp.downed = false; cp.downedTimer = 0; cp.reviveProg = 0;
      if (m.isHub) cp.hp = cp.maxHp;
    }

    // Build Map-Specific Props & NPCs (deterministic seeded props so Host & Clients match 100%!)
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
    } else {
      for (let i = 0; i < 64; i++) {
        const px = sRand(m.border + 90, m.w - m.border - 90);
        const py = sRand(m.border + 90, m.h - m.border - 90);
        if (dist(px, py, m.spawn.x, m.spawn.y) < 320) continue;
        if (m.bossPos && dist(px, py, m.bossPos.x, m.bossPos.y) < 340) continue;
        if (m.nextPortal && dist(px, py, m.nextPortal.x, m.nextPortal.y) < 220) continue;
        const type = m.id === 1 ? (i % 4 === 0 ? 'rock' : 'tree')
          : m.id === 2 ? (i % 2 === 0 ? 'mushroom' : 'tree')
          : m.id === 3 ? (i % 3 === 0 ? 'rock' : 'cactus')
          : m.id === 5 ? (i % 3 === 0 ? 'rock' : 'pinetree')
          : m.id === 6 ? 'crystal' : 'rock';
        this.props.push({ x: px, y: py, type });
      }

      if (!m.isRift) {
        this.monolith = { x: m.w * 0.44, y: m.h * 0.28, radius: 500, active: false, done: false, timer: 45, wave: 0, laserAngle: 0 };
        this.devilShrine = { x: m.w * 0.52, y: m.h * 0.74, used: false };
        if (rng() < 0.75) {
          this.mapNpcs.push({ ...NPCS.shade, x: sRand(900, 1800), y: sRand(m.border + 220, 720) });
        }
        const kx = sRand(1200, 2100), ky = sRand(m.h - 720, m.h - m.border - 220);
        this.rescueState = { x: kx, y: ky, rescued: false, talked: false, ambushIds: [] };
        this.mapNpcs.push({ ...NPCS.knight, x: kx, y: ky, isRescue: true });
        // Client NEVER spawns local enemies (100% Host-authoritative!)
        if (!NetMgr.isClient()) {
          const wtM = Math.pow(1.42, Account.worldTier - 1);
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI * 2 / 4) * i;
            const lv = m.lvMin + (Account.worldTier - 1) * 14;
            const hp = Math.round((50 + lv * 18) * wtM);
            const netId = this.allocNetId();
            this.rescueState.ambushIds.push(netId);
            this.enemies.push({
              id: netId, netId, mType: m.mobTypes[i % m.mobTypes.length], mapId: m.id,
              x: kx + Math.cos(a) * 82, y: ky + Math.sin(a) * 82, vx: 0, vy: 0, r: 16, level: lv,
              hp, maxHp: hp, atk: Math.round((8 + lv * 2.1) * wtM), def: Math.round(lv * 1.1),
              spd: 92, isElite: false, isBoss: false, atkCd: 1.8, hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
            });
          }
        }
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
    const w = window.innerWidth, h = window.innerHeight;
    const count = m.weather === 'snow' || m.weather === 'sand' ? 68 : 40;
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

    this.p = {
      id: heroId, x: 900, y: 1020, vx: 0, vy: 0, r: 18,
      facing: 1, aimAngle: 0, moving: false,
      hp: hd.hp, mp: Math.min(hd.stats.maxMp, hd.mp), shield: 0, downed: false, downedTimer: 0, reviveProg: 0,
      atkCd: 0, swing: 0, dashCd: 0, dashT: 0, potCd: 0, iFrame: 0, hitFlash: 0, noMpCd: 0,
      atkCount: 0, qiStacks: 0, qiTimer: 0,
      combo: 0, comboTimer: 0, holyShieldCd: 6,
      cd: { Q: 0, E: 0, R: 0 },
      buffs: { atk: 0, crit: 0, ls: 0, spd: 0, whirl: 0, mist: 0, bulletTime: 0, bulletTick: 0, skelFrenzy: 0, bloodRush: 0 },
      ghosts: []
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
    document.getElementById('deathOverlay').classList.add('hidden');
    this.state = 'PLAYING';
    this.loadMapInstance(0, true);
    UI.toast('🏛️ Nữ Tu Sĩ Seraphina đã hồi sinh đầy HP & Mana tại Thánh Địa!', 'text-pink-300');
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
    const p = this.p, st = Account.heroes[p.id].stats;
    if (Account.devilPact && Account.devilPact.id === 'no_dash_crit' && Account.devilPact.rem > 0) {
      UI.toast('⛓️ Khế Ước Bất Động đang khóa kỹ năng Lướt!', 'text-rose-400');
      return;
    }
    if (p.dashCd > 0) return;
    if (NetMgr.isClient()) NetMgr.queueClientAction('d');
    p.dashCd = 1.8 * (1 - st.cdr / 100);
    p.dashT = 0.19; p.iFrame = 0.36;
    SFX.play('dash');
  },

  usePotion() {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.potCd > 0 || Account.potions <= 0 || (p.hp >= st.maxHp && p.mp >= st.maxMp)) return;
    Account.potions--;
    p.potCd = 4.8;
    const healAmt = Math.round(st.maxHp * 0.48);
    this.healPlayer(healAmt);
    if (NetMgr.isClient()) NetMgr.notifyClientHeal(healAmt, false);
    const mpGain = Math.min(st.maxMp - p.mp, Math.round(st.maxMp * 0.45));
    if (mpGain > 0) {
      p.mp = Math.min(st.maxMp, p.mp + mpGain);
      Pools.spawnFloat(p.x, p.y - 52, `+${Math.round(mpGain)} MP`, '#38bdf8', 14, 0.78, false);
    }
    SFX.play('equip');
  },

  healPlayer(amt) {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (amt <= 0) return;
    const missing = Math.max(0, st.maxHp - p.hp);
    const actualHeal = Math.min(missing, amt);
    p.hp += actualHeal;
    if (p.id === 'vlad' && amt > missing) {
      p.shield = Math.min(st.maxHp * 0.6, p.shield + (amt - missing) * 0.85);
    }
    if (actualHeal >= 4) {
      Pools.spawnFloat(p.x, p.y - 36, `+${fmt(actualHeal)} HP`, '#4ade80', 15, 0.78, false);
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
      const unlocked = Account.isMapUnlocked(m.nextPortal.targetMapId);
      const tMap = getMapDef(m.nextPortal.targetMapId);
      this.nearbyInteract = {
        kind: 'portal', target: m.nextPortal.targetMapId, unlocked,
        label: unlocked ? `Bước qua ${m.nextPortal.label}` : `🔒 Khóa — Hạ ${m.bossName} hoặc đạt Lv.${tMap.unlockLv}`
      };
      return;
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
  attack() {
    const p = this.p, hd = Account.heroes[p.id], st = hd.stats;
    const wep = hd.equip.weapon;
    const col = wep ? RARITIES[wep.rarity].color : getHeroDef(p.id).accent;
    const qiSpd = p.id === 'ryujin' ? (1 + p.qiStacks * 0.05) : 1;
    const bloodSpd = p.buffs.bloodRush > 0 ? 1.25 : 1;

    p.atkCd = 1 / (st.atkSpd * qiSpd * bloodSpd);
    p.swing = 1.0;
    p.atkCount++;
    // Đánh thường hồi nhẹ +4 Mana trong giao tranh
    if (!this.currentMap.isHub) p.mp = Math.min(st.maxMp, (p.mp || 0) + 4);
    const aim = this.getAim();
    p.aimAngle = aim;
    p.facing = Math.cos(aim) >= 0 ? 1 : -1;

    // Storm 6-Piece Set Bonus: Every 4th attack fires Chain Lightning across up to 3 enemies!
    if (st.sets && st.sets.storm6 && p.atkCount % 4 === 0 && this.enemies.length > 0) {
      const targets = [...this.enemies].sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y)).slice(0, 3);
      let prevX = p.x, prevY = p.y;
      for (const te of targets) {
        if (dist(prevX, prevY, te.x, te.y) <= 460) {
          this.beams.push({ x1: prevX, y1: prevY - 8, x2: te.x, y2: te.y - 8, life: 0.22, maxLife: 0.22, color: '#38bdf8' });
          this.hitEnemy(te, 1.8, 'stun');
          prevX = te.x; prevY = te.y;
        }
      }
    }

    const hasInferno = wep && wep.uniqueEffect === 'inferno_wave';
    const isSig = st.hasSignature;

    // Inferno Runeblade Unique: Every 3rd hit fires Molten Wave!
    if (hasInferno && p.atkCount % 3 === 0) {
      SFX.play('skill');
      this.projs.push({
        x: p.x + Math.cos(aim) * 24, y: p.y + Math.sin(aim) * 24,
        vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640,
        r: 26, life: 0.65, mult: 2.0, pierce: 99, hits: new Set(), color: '#f97316', status: 'burn'
      });
    }

    // Kael Signature (Kiếm Đơn): 3rd hit fires Holy Wave + 8% Shield!
    if (p.id === 'kael' && isSig && p.atkCount % 3 === 0) {
      p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.08);
      this.projs.push({
        x: p.x + Math.cos(aim) * 22, y: p.y + Math.sin(aim) * 22,
        vx: Math.cos(aim) * 620, vy: Math.sin(aim) * 620,
        r: 20, life: 0.52, mult: 1.5, pierce: 99, hits: new Set(), color: '#60a5fa'
      });
    }
    // Ryujin Signature (Quyền Thủ): 3rd hit bursts Flame Nova!
    if (p.id === 'ryujin' && isSig && p.atkCount % 3 === 0) {
      this.aoe(p.x, p.y, 130, 1.35, '#fb923c', 'burn');
    }
    // Nova Signature (Súng Plasma): Every 3rd shot reduces E (Turret) cooldown by 1s!
    if (p.id === 'nova' && isSig && p.atkCount % 3 === 0) {
      p.cd.E = Math.max(0, p.cd.E - 1.0);
    }

    const baseStatus = hasInferno ? 'burn' : p.id === 'freya' ? 'slow' : p.id === 'morwen' ? 'poison' : (p.id === 'vlad' && isSig) ? 'bleed' : null;
    const shape = st.weaponShape || 'arc';

    if (st.ranged) {
      SFX.play('shoot');
      const vance4th = p.id === 'vance' && (p.atkCount % 4 === 0);
      if (shape === 'burst3') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.14;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*820, vy: Math.sin(a)*820, r: 7, life: st.range/820, mult: 0.65, pierce: 1, hits: new Set(), color: col, status: baseStatus });
        }
      } else if (shape === 'homing_pair') {
        const cnt = (p.id === 'nyx' && isSig) ? 3 : 2;
        for (let i = 0; i < cnt; i++) {
          const a = aim + (i - (cnt - 1) / 2) * 0.34;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*540, vy: Math.sin(a)*540, r: 9, life: 1.15, mult: 0.78, pierce: 1, homing: true, hits: new Set(), color: col, status: baseStatus });
        }
      } else if (shape === 'beam') {
        const bx = p.x + Math.cos(aim) * st.range, by = p.y + Math.sin(aim) * st.range;
        this.beams.push({ x1: p.x, y1: p.y - 6, x2: bx, y2: by, life: 0.18, maxLife: 0.18, color: p.id === 'freya' ? '#38bdf8' : col });
        this.hitLine(p.x, p.y, bx, by, 26, (p.id === 'freya' && isSig) ? 1.25 : 1.05, baseStatus);
      } else if (shape === 'orb') {
        const explodeR = (p.id === 'lyra' && isSig) ? 105 : 72;
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*600, vy: Math.sin(aim)*600, r: 12, life: st.range/600, mult: 1.08, pierce: 1, explodeR, hits: new Set(), color: col, status: baseStatus });
      } else if (shape === 'homing_skull') {
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*520, vy: Math.sin(aim)*520, r: 11, life: 1.3, mult: 1.1, pierce: 1, homing: true, hits: new Set(), color: '#84cc16', status: 'poison' });
      } else if (shape === 'shuriken') {
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*860, vy: Math.sin(aim)*860, r: 9, life: st.range/860, mult: 0.98, pierce: 3, hits: new Set(), color: col, status: baseStatus });
      } else { // arrow / pistol
        const speed = (p.id === 'vance' && isSig) ? 980 : 800;
        const pierce = vance4th ? 99 : ((p.id === 'sylvan' && isSig) ? 2 : 1);
        this.projs.push({
          x: p.x + Math.cos(aim)*18, y: p.y + Math.sin(aim)*18,
          vx: Math.cos(aim)*speed, vy: Math.sin(aim)*speed,
          r: vance4th ? 13 : 8.5, life: st.range/speed,
          mult: vance4th ? 1.38 : 1.02, pierce, forceCrit: vance4th,
          longRangeBonus: (p.id === 'sylvan' && isSig),
          originX: p.x, originY: p.y,
          hits: new Set(), color: vance4th ? '#fde047' : col, status: baseStatus
        });
      }
    } else {
      SFX.play('swing');
      if (shape === 'thrust') {
        const tx = p.x + Math.cos(aim) * st.range, ty = p.y + Math.sin(aim) * st.range;
        this.beams.push({ x1: p.x, y1: p.y - 4, x2: tx, y2: ty, life: 0.14, maxLife: 0.14, color: col });
        this.hitLine(p.x, p.y, tx, ty, 30, 1.15, baseStatus);
      } else if (shape === 'aura_pulse' || shape === 'slam') {
        const stEff = shape === 'slam' ? 'stun' : baseStatus;
        this.aoe(p.x, p.y, st.range * 0.78, shape === 'slam' ? 1.25 : 1.02, col, stEff, shape === 'slam' ? 50 : 0);
      } else {
        const arcSpan = shape === 'reap' ? 2.15 : shape === 'wide_arc' ? 1.55 : 1.18;
        const hitsCount = shape === 'double_arc' ? 2 : 1;
        this.slashArcs.push({ x: p.x, y: p.y, angle: aim, r: st.range, span: arcSpan, life: 0.16, maxLife: 0.16, color: hasInferno ? '#fb923c' : col });
        const knock = (shape === 'heavy_arc' || (p.id === 'ragnar' && isSig)) ? 75 : 0;

        for (let h = 0; h < hitsCount; h++) {
          const mult = hitsCount === 2 ? 0.56 : 1.0;
          for (const e of [...this.enemies]) {
            if (dist(p.x, p.y, e.x, e.y) <= st.range + e.r) {
              const da = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - p.y, e.x - p.x) - aim), Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - aim)));
              if (da < arcSpan) {
                this.hitEnemy(e, mult, baseStatus);
                if (knock > 0 && !e.isBoss) {
                  const ka = Math.atan2(e.y - p.y, e.x - p.x);
                  e.x += Math.cos(ka) * knock; e.y += Math.sin(ka) * knock;
                }
                this.onMeleeHitPassives(st, isSig);
              }
            }
          }
          this.hitRiftCrystalsInRadius(p.x + Math.cos(aim) * st.range * 0.5, p.y + Math.sin(aim) * st.range * 0.5, st.range * 0.65, mult);
        }
      }
    }
  },

  onMeleeHitPassives(st, isSig) {
    const p = this.p;
    if (p.id === 'kael') this.healPlayer(st.maxHp * 0.014);
    if (p.id === 'vlad' && isSig) this.healPlayer(st.maxHp * 0.025);
    if (p.id === 'ryujin') { p.qiStacks = Math.min(5, p.qiStacks + 1); p.qiTimer = 5.5; }
    // Morwen Signature (Lưỡi Hái): Hitting enemies sends Skeleton Minions into FRENZY!
    if (p.id === 'morwen' && isSig) {
      p.buffs.skelFrenzy = 3.5;
      for (const sm of this.summons) if (!sm.isTurret) sm.frenzy = 3.5;
    }
  },

  hitLine(x1, y1, x2, y2, width, mult, status) {
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy || 1;
    for (const e of [...this.enemies]) {
      const t = clamp(((e.x - x1) * dx + (e.y - y1) * dy) / len2, 0, 1);
      const px = x1 + t * dx, py = y1 + t * dy;
      if (dist(px, py, e.x, e.y) <= width + e.r) this.hitEnemy(e, mult, status);
    }
    this.hitRiftCrystalsInRadius((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(dx, dy) / 2, mult);
  },

  hitRiftCrystalsInRadius(x, y, r, mult) {
    const ev = this.activeEvent;
    if (!ev || ev.type !== 'meteor_storm' || !ev.crystals) return;
    const atk = Account.heroes[this.p.id].stats.atk;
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

  castSkill(k) {
    const p = this.p, def = getHeroDef(p.id), st = Account.heroes[p.id].stats;
    if (p.cd[k] > 0) return;
    const mpCost = (def.skills[k] && def.skills[k].mp) ? def.skills[k].mp : 20;
    if ((p.mp || 0) < mpCost) {
      if ((p.noMpCd || 0) <= 0) {
        p.noMpCd = 0.7;
        SFX.play('blip');
        Pools.spawnFloat(p.x, p.y - 40, `💧 Thiếu Mana (${mpCost} MP)`, '#38bdf8', 14, 0.85, false);
        UI.toast(`💧 Không đủ Mana để dùng [${k}] ${def.skills[k].name} (Cần ${mpCost} MP)!`, 'text-sky-300');
      }
      return;
    }
    p.mp = Math.max(0, p.mp - mpCost);
    p.cd[k] = def.skills[k].cd * (1 - st.cdr / 100);
    const aim = this.getAim();
    p.aimAngle = aim; p.facing = Math.cos(aim) >= 0 ? 1 : -1;
    SFX.play(p.id === 'freya' ? 'freeze' : (p.id === 'vance' && k === 'Q') ? 'shoot' : 'skill');
    this.shake = Math.max(this.shake, k === 'R' ? 7 : 3.5);

    // Co-op Client: queue authoritative skill execution on Host + trigger crisp local visual feedback ONLY
    // (never spawn orphaned Host-only zones/summons/projs that won't tick on Client!)
    if (NetMgr.isClient()) {
      NetMgr.queueClientAction(k.toLowerCase());
      const skCol = def.accent || '#fbbf24';
      const castR = k === 'R' ? 175 : k === 'E' ? 145 : 120;
      const fxX = k === 'E' ? p.x : p.x + Math.cos(aim) * (k === 'R' ? 110 : 75);
      const fxY = k === 'E' ? p.y : p.y + Math.sin(aim) * (k === 'R' ? 110 : 75);
      this.slashArcs.push({ x: fxX, y: fxY, angle: aim, r: castR, span: 1.4, life: 0.26, maxLife: 0.26, color: skCol, full: k !== 'Q' });
      for (let i = 0; i < (k === 'R' ? 18 : 10); i++) {
        const pa = rand(0, Math.PI * 2), ps = rand(70, castR * 1.9);
        Pools.spawnParticle(fxX, fxY, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.32, skCol, rand(3.5, 6.5));
      }
      // Client-side movement prediction for dash/blink E skills
      if (k === 'E') {
        if (p.id === 'vesper' || p.id === 'ryujin' || p.id === 'nyx') {
          p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.25 });
          this.moveHeroClamped(p.x + Math.cos(aim) * 200, p.y + Math.sin(aim) * 200);
          p.iFrame = 0.6;
        } else if (p.id === 'sylvan' || p.id === 'vance') {
          this.moveHeroClamped(p.x - Math.cos(aim) * 170, p.y - Math.sin(aim) * 170);
          p.iFrame = 0.45;
        } else if (p.id === 'vlad') {
          p.buffs.mist = 1.4; p.iFrame = 1.4; p.buffs.spd = 1.5;
        }
      } else if (k === 'R' && p.id === 'ragnar') {
        p.buffs.whirl = 2.4;
      }
      return;
    }
    if (NetMgr.isHost()) NetMgr.emitSkillCast(NetMgr.getLocalId(), p.id, k, p.x, p.y, aim);

    if (p.id === 'kael') {
      if (k === 'Q') this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*690, vy: Math.sin(aim)*690, r: 28, life: 0.62, mult: 2.6, pierce: 99, hits: new Set(), color: '#fbbf24' });
      else if (k === 'E') {
        p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.32);
        this.healPlayer(st.maxHp * 0.2);
        this.aoe(p.x, p.y, 175, 1.85, '#60a5fa', 'stun', 120);
        // Co-op Team Skill Synergy: Kael's Holy Shield heals & shields nearby teammates!
        if (NetMgr.isHost()) {
          for (const cp of this.coopPlayers.values()) {
            if (!cp.downed && dist(p.x, p.y, cp.x, cp.y) < 340) {
              cp.hp = Math.min(cp.maxHp, cp.hp + cp.maxHp * 0.2);
              cp.shield = Math.min(cp.maxHp, cp.shield + cp.maxHp * 0.25);
            }
          }
          NetMgr.emitTeamBuff(st.maxHp * 0.2, st.maxHp * 0.25, 'Kael');
        }
      }
      else { const tx = p.x + Math.cos(aim)*140, ty = p.y + Math.sin(aim)*140; for (let i = 0; i < 5; i++) this.zones.push({ type: 'meteor', x: tx + rand(-115,115), y: ty + rand(-115,115), r: 88, t: 0, delay: 0.2 + i*0.14, mult: 1.55, color: '#fde047', status: 'stun' }); }
    } else if (p.id === 'vesper') {
      if (k === 'Q') { for (let i = -2; i <= 2; i++) { const a = aim + i*0.15; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*820, vy: Math.sin(a)*820, r: 8, life: 0.55, mult: 1.65, pierce: 5, hits: new Set(), color: '#22d3ee' }); } }
      else if (k === 'E') { this.aoe(p.x, p.y, 148, 2.2, '#22d3ee'); this.moveHeroClamped(p.x + Math.cos(aim)*215, p.y + Math.sin(aim)*215); p.iFrame = 1.0; p.buffs.crit = 4.0; }
      else { this.aoe(p.x, p.y, 235, 5.5, '#06b6d4'); for (let i = 0; i < 6; i++) this.slashArcs.push({ x: p.x + rand(-40,40), y: p.y + rand(-40,40), angle: rand(0,6.28), r: 175, span: 1.2, life: 0.26, maxLife: 0.26, color: '#22d3ee' }); }
    } else if (p.id === 'lyra') {
      const rs = 1.15;
      if (k === 'Q') this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*490, vy: Math.sin(aim)*490, r: 15, life: 1.2, mult: 2.85, pierce: 1, hits: new Set(), color: '#c084fc', homing: true, explodeR: 135 * rs });
      else if (k === 'E') this.zones.push({ type: 'vortex', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 175 * rs, life: 3.5, tick: 0, mult: 0.68, color: '#a855f7' });
      else { const tx = p.x + Math.cos(aim)*160, ty = p.y + Math.sin(aim)*160; for (let i = 0; i < 5; i++) this.zones.push({ type: 'meteor', x: tx + rand(-130,130), y: ty + rand(-130,130), r: 108 * rs, t: 0, delay: 0.22 + i*0.16, mult: 1.85, color: '#f97316', status: 'burn' }); }
    } else if (p.id === 'sylvan') {
      if (k === 'Q') this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*1060, vy: Math.sin(aim)*1060, r: 14, life: 0.85, mult: 2.95, pierce: 99, hits: new Set(), color: '#4ade80' });
      else if (k === 'E') { this.aoe(p.x, p.y, 165, 2.25, '#22c55e', 'stun'); this.moveHeroClamped(p.x - Math.cos(aim)*180, p.y - Math.sin(aim)*180); p.iFrame = 0.45; }
      else this.zones.push({ type: 'rain', x: p.x + Math.cos(aim)*200, y: p.y + Math.sin(aim)*200, r: 190, life: 3.0, tick: 0, mult: 0.75, color: '#4ade80' });
    } else if (p.id === 'morwen') {
      if (k === 'Q') { for (let i = -1; i <= 1; i++) { const a = aim + i*0.35; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*470, vy: Math.sin(a)*470, r: 11, life: 1.5, mult: 1.55, pierce: 1, hits: new Set(), color: '#84cc16', homing: true, status: 'poison' }); } }
      else if (k === 'E') {
        const count = this.summons.filter(s => !s.isTurret).length < 3 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          if (this.summons.length >= 6) this.summons.shift();
          const a = (Math.PI * 2 / count) * i;
          this.summons.push({ id: Math.random(), mType: 'skeleton', isAlly: true, x: p.x + Math.cos(a)*55, y: p.y + Math.sin(a)*55, r: 15, hp: Math.round(st.maxHp*0.52), maxHp: Math.round(st.maxHp*0.52), atk: Math.round(st.atk*0.78), spd: 230, atkCd: 0, life: 20, frenzy: 0, hitFlash: 0 });
        }
        UI.toast('🦴 Đã triệu hồi Đội Quân Xương đồng minh!', 'text-lime-300');
      } else this.zones.push({ type: 'deathfield', x: p.x, y: p.y, r: 235, life: 4.5, tick: 0, mult: 0.78, color: '#84cc16' });
    } else if (p.id === 'ragnar') {
      if (k === 'Q') { this.slashArcs.push({ x: p.x, y: p.y, angle: aim, r: 190, span: 1.4, life: 0.22, maxLife: 0.22, color: '#f97316' }); for (const e of [...this.enemies]) if (dist(p.x, p.y, e.x, e.y) <= 190 + e.r) this.hitEnemy(e, 2.75, 'bleed'); }
      else if (k === 'E') { p.buffs.atk = 5.0; p.buffs.ls = 5.0; this.aoe(p.x, p.y, 180, 1.85, '#f97316', 'stun'); }
      else p.buffs.whirl = 2.6;
    } else if (p.id === 'freya') {
      if (k === 'Q') { for (let i = -1; i <= 1; i++) { const a = aim + i*0.16; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*820, vy: Math.sin(a)*820, r: 12, life: 0.68, mult: 1.85, pierce: 6, hits: new Set(), color: '#38bdf8', status: 'slow' }); } }
      else if (k === 'E') { p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.30); this.aoe(p.x, p.y, 195, 2.1, '#7dd3fc', 'freeze'); }
      else this.zones.push({ type: 'blizzard', x: p.x + Math.cos(aim)*170, y: p.y + Math.sin(aim)*170, r: 215, life: 4.0, tick: 0, mult: 0.72, color: '#38bdf8' });
    } else if (p.id === 'nova') {
      if (k === 'Q') { for (let i = -1; i <= 1; i++) { const a = aim + i*0.32; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*540, vy: Math.sin(a)*540, r: 12, life: 1.35, mult: 1.75, pierce: 1, hits: new Set(), color: '#facc15', homing: true, explodeR: 105, status: 'burn' }); } }
      else if (k === 'E') {
        const turrets = this.summons.filter(s => s.isTurret);
        if (turrets.length >= 3) { const oi = this.summons.indexOf(turrets[0]); if (oi >= 0) this.summons.splice(oi, 1); }
        this.summons.push({ id: Math.random(), isAlly: true, isTurret: true, x: p.x + Math.cos(aim)*58, y: p.y + Math.sin(aim)*58, r: 16, hp: Math.round(st.maxHp*0.6), maxHp: Math.round(st.maxHp*0.6), atk: Math.round(st.atk*0.85), atkCd: 0.1, life: 20, aim });
        UI.toast('🤖 Đã triển khai Tháp Pháo Laser tự động!', 'text-amber-300');
      } else this.zones.push({ type: 'orbital', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 185, life: 2.6, tick: 0, mult: 1.05, color: '#22d3ee' });
    } else if (p.id === 'vlad') {
      if (k === 'Q') { for (let i = 0; i < 4; i++) { const a = aim + (i - 1.5)*0.24; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*560, vy: Math.sin(a)*560, r: 11, life: 1.25, mult: 1.65, pierce: 2, hits: new Set(), color: '#f43f5e', homing: true, status: 'bleed', drainHeal: true }); } }
      else if (k === 'E') { p.buffs.mist = 1.4; p.iFrame = 1.45; p.buffs.spd = 1.6; }
      else { this.aoe(p.x, p.y, 260, 5.6, '#be123c', 'bleed'); this.healPlayer(st.maxHp * 0.38); }
    } else if (p.id === 'ryujin') {
      if (k === 'Q') { p.qiStacks = Math.min(5, p.qiStacks + 1); p.qiTimer = 6; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*720, vy: Math.sin(aim)*720, r: 30, life: 0.56, mult: 2.7, pierce: 99, hits: new Set(), color: '#fb923c', status: 'burn' }); }
      else if (k === 'E') { p.iFrame = 0.55; p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.28 }); this.moveHeroClamped(p.x + Math.cos(aim)*210, p.y + Math.sin(aim)*210); this.aoe(p.x, p.y, 165, 2.5, '#f97316', 'stun'); }
      else { p.qiStacks = 5; p.qiTimer = 8; for (let i = 0; i < 3; i++) this.zones.push({ type: 'meteor', x: p.x, y: p.y, r: 150 + i*55, t: 0, delay: 0.1 + i*0.22, mult: 2.1, color: '#fb923c', status: 'burn' }); }
    } else if (p.id === 'vance') {
      if (k === 'Q') { SFX.play('shoot'); for (let i = 0; i < 6; i++) { const a = aim + (i - 2.5)*0.11; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*920, vy: Math.sin(a)*920, r: 7.5, life: 0.58, mult: 1.4, pierce: 2, hits: new Set(), color: '#fbbf24' }); } }
      else if (k === 'E') { const bx = p.x, by = p.y; this.moveHeroClamped(p.x - Math.cos(aim)*175, p.y - Math.sin(aim)*175); p.iFrame = 0.5; this.zones.push({ type: 'meteor', x: bx + rand(-35,35), y: by + rand(-35,35), r: 120, t: 0, delay: 0.38, mult: 1.65, color: '#f59e0b', status: 'stun' }); this.zones.push({ type: 'meteor', x: bx + rand(-35,35), y: by + rand(-35,35), r: 120, t: 0, delay: 0.52, mult: 1.65, color: '#ef4444', status: 'burn' }); }
      else { p.buffs.bulletTime = 2.4; p.buffs.bulletTick = 0; }
    } else if (p.id === 'nyx') {
      if (k === 'Q') { for (let i = -1; i <= 1; i++) { const a = aim + i*0.3; this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*540, vy: Math.sin(a)*540, r: 12, life: 1.35, mult: 1.85, pierce: 1, hits: new Set(), color: '#c084fc', homing: true }); } }
      else if (k === 'E') { this.aoe(p.x, p.y, 155, 2.5, '#a855f7'); this.moveHeroClamped(p.x + Math.cos(aim)*240, p.y + Math.sin(aim)*240); p.iFrame = 0.55; this.aoe(p.x, p.y, 155, 2.5, '#e879f9'); }
      else this.zones.push({ type: 'blackhole', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 220, life: 3.2, tick: 0, mult: 0.55, color: '#9333ea' });
    }
  },

  moveHeroClamped(nx, ny) {
    const m = this.currentMap, pad = m.border + this.p.r;
    let x = clamp(nx, pad, m.w - pad), y = clamp(ny, pad, m.h - pad);
    // If Cursed Monolith arena is active, clamp player inside the 500px barrier!
    if (this.monolith && this.monolith.active) {
      const md = dist(x, y, this.monolith.x, this.monolith.y);
      if (md > this.monolith.radius - 18) {
        const a = Math.atan2(y - this.monolith.y, x - this.monolith.x);
        x = this.monolith.x + Math.cos(a) * (this.monolith.radius - 18);
        y = this.monolith.y + Math.sin(a) * (this.monolith.radius - 18);
      }
    }
    this.p.x = x; this.p.y = y;
  },

  aoe(x, y, r, mult, color, status = null, knockback = 0, isSkill = true, flatAtk = null) {
    this.slashArcs.push({ x, y, angle: 0, r, life: 0.28, maxLife: 0.28, color, full: true });
    if (NetMgr.isHost()) NetMgr.emitVfxAoe(x, y, r, color);
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(70, r * 2);
      Pools.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.36, color, rand(4, 7));
    }
    const st = Account.heroes[this.p.id].stats;
    const skillBonus = (!flatAtk && isSkill && st.sets && st.sets.void6) ? 1.45 : 1.0;
    for (const e of [...this.enemies]) {
      if (dist(x, y, e.x, e.y) <= r + e.r) {
        if (!flatAtk && isSkill && st.sets && st.sets.void6) e.armorBreak = 4.0;
        this.hitEnemy(e, mult * skillBonus, status, flatAtk);
        if (knockback > 0 && !e.isBoss) {
          const ka = Math.atan2(e.y - y, e.x - x);
          e.x += Math.cos(ka) * knockback; e.y += Math.sin(ka) * knockback;
        }
      }
    }
    this.hitRiftCrystalsInRadius(x, y, r, mult);
  },

  hitEnemy(e, mult, status = null, flatAtk = null, forceCrit = false, extraMult = 1.0) {
    if (!e || e.hp <= 0) return;
    const p = this.p, st = Account.heroes[p.id].stats;

    const ragnarMissing = p.id === 'ragnar' ? (1 - p.hp / st.maxHp) : 0;
    const ryujinBoost = p.id === 'ryujin' ? (p.qiStacks * 0.07) : 0;
    const feverBoost = p.combo >= 25 ? 0.15 : 0;
    const freyaFrozenBonus = (p.id === 'freya' && e.freeze > 0) ? 1.35 : 1.0;

    let atk = (flatAtk ?? st.atk) * (1 + ragnarMissing * 0.6 + ryujinBoost + feverBoost) * (p.buffs.atk > 0 ? 1.35 : 1);
    const critChance = st.crit + (p.buffs.crit > 0 ? 45 : 0);
    const isCrit = forceCrit || (Math.random() * 100 < critChance);
    let dmg = atk * mult * extraMult * freyaFrozenBonus * rand(0.92, 1.08);
    if (isCrit) { dmg *= (st.critDmg / 100); this.hitstop = 0.022; this.shake = Math.max(this.shake, 3); }

    // Set Holy (6) 20% Armor Break trigger
    if (st.sets && st.sets.holy6 && Math.random() < 0.2) e.armorBreak = 4.0;

    // Armor Penetration (Nyx Passive 25% + Void Set 4pc 20% + Armor Break 35%)
    let defMult = 1.0;
    if (p.id === 'nyx') defMult -= 0.25;
    if (st.sets && st.sets.void4) defMult -= 0.20;
    if (e.armorBreak > 0) defMult -= 0.35;
    const effDef = Math.max(0, e.def * Math.max(0.15, defMult));
    dmg = Math.max(1, Math.round(dmg * (100 / (100 + effDef))));

    e.hp -= dmg; e.hitFlash = 0.1;

    if (isCrit && p.id === 'vesper' && st.hasSignature) status = 'bleed';

    if (status === 'poison') { e.poison = 4.0; e.poisonDmg = Math.max(4, Math.round(st.atk * 0.35)); }
    else if (status === 'bleed') { e.bleed = 4.0; e.bleedDmg = Math.max(5, Math.round(st.atk * 0.42)); }
    else if (status === 'burn') { e.burn = 4.0; e.burnDmg = Math.max(6, Math.round(st.atk * 0.46)); }
    else if (status === 'stun') { e.stun = Math.max(e.stun || 0, e.isBoss ? 0.7 : 1.8); }
    else if (status === 'freeze') { e.freeze = Math.max(e.freeze || 0, e.isBoss ? 1.1 : 2.4); }
    else if (status === 'slow') { e.slow = Math.max(e.slow || 0, 2.5); }

    p.combo++; p.comboTimer = 3.2;
    if (p.combo > Account.progress.maxCombo) { Account.progress.maxCombo = p.combo; Account.checkAchievements(); }

    SFX.play(isCrit ? 'crit' : 'hit');
    const floatCol = isCrit ? '#fde047' : (status === 'burn' ? '#fb923c' : status === 'freeze' ? '#7dd3fc' : '#ffffff');
    Pools.spawnFloat(
      e.x + rand(-12, 12), e.y - 26,
      fmt(dmg) + (isCrit ? '!' : ''),
      floatCol,
      isCrit ? 20 : 14, 0.76, isCrit
    );
    if (NetMgr.isHost()) NetMgr.emitVfxHit(e.x, e.y, dmg, isCrit, floatCol);
    // Impact spark particles via Pool
    const pCol = isCrit ? '#fde047' : status === 'freeze' ? '#7dd3fc' : status === 'burn' ? '#fb923c' : '#e2e8f0';
    for (let k = 0; k < (isCrit ? 6 : 3); k++) {
      const pa = rand(0, 6.28), ps = rand(40, 140);
      Pools.spawnParticle(e.x, e.y - 8, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.25, pCol, isCrit ? 4.5 : 3);
    }

    const ragnarSigLs = (p.id === 'ragnar' && st.hasSignature) ? ragnarMissing * 15 : 0;
    const totalLs = st.lifesteal + (p.buffs.ls > 0 ? 18 : 0) + ragnarMissing * 22 + ragnarSigLs;
    if (totalLs > 0) this.healPlayer(dmg * (totalLs / 100));

    if (e.hp <= 0) this.killEnemy(e);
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

  killEnemy(e) {
    const idx = this.enemies.indexOf(e);
    if (idx < 0) return;
    this.enemies.splice(idx, 1);
    const p = this.p, hd = Account.heroes[p.id], m = this.currentMap;
    const wtM = 1 + (Account.worldTier - 1) * 0.42;
    const fortuneMult = (Account.blessing && Account.blessing.id === 'fortune' && Account.blessing.rem > 0) ? 1.5 : 1.0;

    Account.progress.kills++;
    if (p.id === 'vesper') p.buffs.spd = 2.0;
    // Set Blood (6) Bonus: On kill heal 12% HP + 25% AtkSpd!
    if (hd.stats.sets && hd.stats.sets.blood6) {
      this.healPlayer(hd.stats.maxHp * 0.12);
      p.buffs.bloodRush = 4.0;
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

    // Bestiary Kill Tracking + Permanent Bonus Unlock Notification!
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

    // Check Lost Knight Rescue Ambush!
    if (this.rescueState && !this.rescueState.rescued && this.rescueState.ambushIds.includes(e.id)) {
      this.rescueState.ambushIds = this.rescueState.ambushIds.filter(id => id !== e.id);
      if (this.rescueState.ambushIds.length === 0) {
        this.rescueState.rescued = true;
        SFX.play('lvl');
        UI.toast('🛡️ Đã giải cứu Kỵ Sĩ Lạc Lối! Lại gần nhấn [F] để nhận Chìa Khóa Vàng!', 'text-yellow-300');
      }
    }

    // Event 1 Blood Moon: Drop Blood Gems!
    if (this.activeEvent && this.activeEvent.type === 'bloodmoon' && !this.activeEvent.bossSpawned) {
      const cnt = e.isElite ? 3 : 1;
      for (let g = 0; g < cnt; g++) this.pickups.push({ x: e.x + rand(-22, 22), y: e.y + rand(-22, 22), kind: 'bloodgem', life: 45 });
    }

    Account.gold += Math.round((14 + e.level * 3.5) * (e.isBoss ? 22 : e.isElite ? 4 : 1) * wtM * fortuneMult);
    Account.essence += Math.round((2 + e.level * 0.5) * (e.isBoss ? 18 : e.isElite ? 3 : 1) * wtM);
    if (Math.random() < (e.isBoss ? 1 : 0.08)) Account.potions = Math.min(20, Account.potions + 1);

    this.gainExp(hd, Math.round((25 + e.level * 6.8) * (e.isBoss ? 18 : e.isElite ? 3.5 : 1) * wtM * fortuneMult));

    const coopScale = this.getCoopScaling();
    const expGain = Math.round((25 + e.level * 6.8) * (e.isBoss ? 18 : e.isElite ? 3.5 : 1) * wtM * fortuneMult);
    const goldGain = Math.round((14 + e.level * 3.5) * (e.isBoss ? 22 : e.isCaravan ? 10 : e.isElite ? 4 : 1) * wtM * fortuneMult);
    const essGain = Math.round((2 + e.level * 0.5) * (e.isBoss ? 18 : e.isCaravan ? 8 : e.isElite ? 3 : 1) * wtM);

    // Emit Personal Smart Loot to all Co-op Clients: Bosses 100%, Mobs ultra-rare 0.01% (0.0001)!
    if (NetMgr.isHost()) {
      const clientGetsItem = e.isBoss ? true : (Math.random() < 0.0001);
      NetMgr.emitPersonalLoot(e, expGain, goldGain, essGain, clientGetsItem);
    }

    // Boss-Focused Loot Economy: Bosses guaranteed 3 items; normal/elite mobs ultra-rare 0.01% miracle drop!
    if (e.isBoss) {
      for (let i = 0; i < 3; i++) {
        const it = LootSys.generate(e.level, null, 3, (Account.worldTier - 1) * 28 + coopScale.mfBonus, null, p.id);
        this.loots.push({ x: e.x + rand(-34, 34), y: e.y + rand(-34, 34), item: it, life: 95 });
        SFX.play('loot', it.rarity);
      }
    } else if (Math.random() < 0.0001) {
      const it = LootSys.generate(e.level + 2, null, 4, (Account.worldTier - 1) * 28 + coopScale.mfBonus + 80, null, p.id);
      this.loots.push({ x: e.x + rand(-20, 20), y: e.y + rand(-20, 20), item: it, life: 120 });
      SFX.play('lvl');
      UI.toast(`🌟 KỲ TÍCH 0.01%! Quái thường vừa đánh rơi [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-amber-300');
    }

    // Boss Defeated!
    if (e.isBoss) {
      if (this.activeBoss === e) this.activeBoss = null;
      Account.progress.bossKills++;

      if (e.mType === 'bloodwolf') {
        UI.toast('🐺 Đã hạ gục Boss ẩn HUYẾT LANG MA VƯƠNG! Rơi đồ Thần Thoại!', 'text-rose-400');
        const bonusIt = LootSys.generate(e.level + 5, null, 5, 100, null, p.id);
        this.loots.push({ x: e.x, y: e.y, item: bonusIt, life: 120 });
        this.activeEvent = null;
        return;
      }
      if (e.mType === 'mimic') {
        UI.toast('🧰 Đã tiêu diệt VUA RƯƠNG QUÁI VẬT! Kho báu khổng lồ bùng nổ!', 'text-amber-300');
        Account.gold += 1800;
        for (let i = 0; i < 2; i++) this.loots.push({ x: e.x + rand(-35, 35), y: e.y + rand(-35, 35), item: LootSys.generate(e.level + 4, null, 4, 80, null, p.id), life: 120 });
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

      // Chapter Boss Defeated -> Persist STRICT 3-Minute (180s) Wall-Clock Respawn Lock in Account!
      Account.bossRespawnAt = Account.bossRespawnAt || {};
      Account.bossRespawnAt[m.id] = Date.now() + BOSS_RESPAWN_MS;
      this.bossWaitingRespawn[m.id] = true;
      this.bossReadyAutoSpawn[m.id] = false;
      const wasFirst = !Account.defeatedBossMaps[m.id];
      Account.defeatedBossMaps[m.id] = true;
      if (m.bossMat) {
        Account.bossMats[m.bossMat.id] = (Account.bossMats[m.bossMat.id] || 0) + 1;
        UI.toast(`🏆 Hạ ${e.name}! Nhận ${m.bossMat.icon} ${m.bossMat.name} • Boss sẽ hồi sinh sau đúng 3 phút (03:00)!`, 'text-amber-300');
      }
      if (m.id === 4 && Math.random() < 0.65) {
        this.loots.push({ x: e.x, y: e.y, item: LootSys.createUnique('inferno_blade', e.level), life: 120 });
        UI.toast('🔥 Ma Vương Dung Nham đánh rơi HỎA NGỤC ĐẠI KIẾM!', 'text-orange-400');
      }
      if (m.nextPortal) {
        Account.unlockedMaps[m.nextPortal.targetMapId] = true;
        if (wasFirst) UI.toast(`🔓 Xiềng xích đã vỡ! Mở khóa ${m.nextPortal.label}!`, 'text-emerald-300');
      } else if (m.id === 6 && Account.worldTier === Account.maxWorldTier && Account.maxWorldTier < 10) {
        Account.maxWorldTier++;
        UI.toast(`🌌 ĐÃ CHINH PHỤC VỰC HƯ KHÔNG! MỞ KHÓA WORLD TIER ${Account.maxWorldTier}!`, 'text-fuchsia-300');
      }
      Account.checkAchievements();
      Account.save(false);
    }
    if (m.isRift && this.riftState) this.checkRiftFloorClear();
    Account.checkAchievements();
  },

  gainExp(hd, amt) {
    hd.exp += amt;
    while (hd.exp >= hd.expNext) {
      hd.exp -= hd.expNext;
      hd.level++;
      hd.expNext = Math.round(100 * Math.pow(1.16, hd.level - 1));
      hd.statPts += 4;
      Account.computeHeroStats(hd.id);
      this.p.hp = hd.stats.maxHp;
      this.p.mp = hd.stats.maxMp;
      SFX.play('lvl');
      Pools.spawnFloat(this.p.x, this.p.y - 42, `LÊN CẤP ${hd.level}!`, '#fde047', 22, 1.15, true);
    }
  },

  hitPlayer(raw) {
    if (this.currentMap.isHub) return;
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.iFrame > 0) return;
    const pactVuln = (Account.devilPact && Account.devilPact.id === 'berserk_pact' && Account.devilPact.rem > 0) ? 1.4 : 1.0;
    let dmg = Math.max(1, Math.round(raw * pactVuln * (100 / (100 + st.def * 1.45)) * (p.id === 'kael' ? 0.88 : 1)));
    if (p.shield > 0) { const ab = Math.min(p.shield, dmg); p.shield -= ab; dmg -= ab; }
    if (dmg > 0) {
      p.hp -= dmg; p.hitFlash = 0.14; this.shake = Math.max(this.shake, 6);
      Pools.spawnFloat(p.x, p.y - 30, '-' + fmt(dmg), '#f87171', 16, 0.72, false);
    }
    if (p.hp <= 0) {
      if (NetMgr.isCoop()) {
        // Co-op Downed State (25s countdown, crawl slowly, wait for teammate [F] revive!)
        p.hp = 0;
        if (!p.downed) {
          p.downed = true; p.downedTimer = 25; p.reviveProg = 0;
          UI.toast('🩸 Bạn bị TRỌNG THƯƠNG! Bò lại gần đồng đội để họ giữ [F] cứu (25s)!', 'text-rose-400');
          NetMgr.sendChat('🆘 Cứu tôi!');
        }
        return;
      }
      p.hp = 0; Input.keys = {}; Input.atk = false;
      this.state = 'DEAD';
      document.getElementById('deathOverlay').classList.remove('hidden');
      Account.save(false);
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
    const atk = Math.max(12, peerObj.atk || Math.round(hDef.base.atk + (peerObj.lv - 1) * 4.5 + (peerObj.cp || 200) * 0.04));
    const spd = Math.max(140, peerObj.spd || (hDef.base.spd + 20));
    this.coopPlayers.set(peerObj.id, {
      id: peerObj.id, name: peerObj.name, heroId: peerObj.heroId,
      x: m.spawn.x + rand(-48, 48), y: m.spawn.y + rand(-48, 48), r: 18,
      facing: 1, aimAngle: 0, moving: false,
      hp: maxHp, maxHp, shield: 0, atk, spd,
      atkSpd: Math.max(0.7, peerObj.atkSpd || 1.7),
      ranged: !!peerObj.ranged, range: peerObj.range || 105, weaponShape: peerObj.weaponShape || 'arc',
      atkCd: 0, swing: 0, dashCd: 0, iFrame: 1.0,
      downed: false, downedTimer: 0, reviveProg: 0,
      weaponType: peerObj.weaponType || hDef.signatureWeapon,
      weaponRarity: peerObj.weaponRarity || 1,
      weaponSprite: peerObj.weaponSprite || ''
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
    if (!cp.downed) cp.hp = Math.max(1, Math.round(newMax * hpRatio));
    cp.atk = Math.max(12, peerObj.atk || Math.round(hDef.base.atk + (peerObj.lv - 1) * 4.5 + (peerObj.cp || 200) * 0.04));
    cp.spd = Math.max(140, peerObj.spd || (hDef.base.spd + 20));
    cp.atkSpd = Math.max(0.7, peerObj.atkSpd || cp.atkSpd || 1.7);
    cp.ranged = !!peerObj.ranged;
    cp.range = peerObj.range || cp.range || 105;
    cp.weaponShape = peerObj.weaponShape || cp.weaponShape || 'arc';
    cp.weaponType = peerObj.weaponType || hDef.signatureWeapon;
    cp.weaponRarity = peerObj.weaponRarity ?? cp.weaponRarity;
    cp.weaponSprite = peerObj.weaponSprite ?? cp.weaponSprite;
  },

  damageCoopPlayer(cp, rawDmg) {
    if (!cp || cp.downed || cp.iFrame > 0 || this.currentMap.isHub) return;
    let dmg = Math.max(1, rawDmg);
    if (cp.shield > 0) { const ab = Math.min(cp.shield, dmg); cp.shield -= ab; dmg -= ab; }
    cp.hp -= dmg;
    if (cp.hp <= 0) {
      cp.hp = 0; cp.downed = true; cp.downedTimer = 25; cp.reviveProg = 0;
      UI.toast(`🩸 Đồng đội ${cp.name} bị TRỌNG THƯƠNG! Lại gần giữ [F] cứu (25s)!`, 'text-rose-400');
      if (NetMgr.isHost()) NetMgr.emitDowned(cp.id, cp.name);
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

    // 1. Update each remote Client hero based on received INPUT packets
    for (const [pid, cp] of this.coopPlayers.entries()) {
      const peerObj = NetMgr.getPeers().get(pid);
      if (!peerObj) { this.coopPlayers.delete(pid); continue; }
      const inp = peerObj.input || {};
      cp.atkCd = Math.max(0, cp.atkCd - dt);
      cp.swing = Math.max(0, cp.swing - dt * 5);
      cp.dashCd = Math.max(0, cp.dashCd - dt);
      cp.iFrame = Math.max(0, cp.iFrame - dt);

      if (m.isHub && cp.hp < cp.maxHp) cp.hp = Math.min(cp.maxHp, cp.hp + cp.maxHp * 0.35 * dt);

      const mvSpd = cp.downed ? 75 : cp.spd * (inp.d && cp.dashCd <= 0 ? 2.6 : 1);
      if (inp.d) {
        if (!cp.downed && cp.dashCd <= 0) { cp.dashCd = 1.6; cp.iFrame = 0.4; }
        inp.d = false;
      }
      cp.moving = (Math.abs(inp.mx || 0) > 0.05 || Math.abs(inp.my || 0) > 0.05);
      const prevCpX = cp.x, prevCpY = cp.y;

      // Smoothly track validated Client predicted coordinates (zero rubberbanding while enforcing map & Monolith walls!)
      if (inp.hasPos && inp.cx >= m.border && inp.cx <= m.w - m.border && inp.cy >= m.border && inp.cy <= m.h - m.border) {
        const dx = inp.cx - cp.x, dy = inp.cy - cp.y;
        const d = Math.hypot(dx, dy);
        const maxStep = Math.max(mvSpd * 3.8 * dt + 48, 160);
        if (d > 2) {
          if (Math.abs(dx) > 1.5) cp.facing = dx > 0 ? 1 : -1;
          if (d <= maxStep) {
            cp.x = inp.cx; cp.y = inp.cy;
          } else {
            cp.x += (dx / d) * maxStep;
            cp.y += (dy / d) * maxStep;
          }
          cp.moving = true;
        }
      } else if (cp.moving) {
        cp.x += (inp.mx || 0) * mvSpd * dt;
        cp.y += (inp.my || 0) * mvSpd * dt;
        if (Math.abs(inp.mx) > 0.05) cp.facing = inp.mx > 0 ? 1 : -1;
      }
      cp.x = clamp(cp.x, pad, m.w - pad);
      cp.y = clamp(cp.y, pad, m.h - pad);
      cp.vx = dt > 0.001 ? (cp.x - prevCpX) / dt : 0;
      cp.vy = dt > 0.001 ? (cp.y - prevCpY) / dt : 0;
      if (this.monolith && this.monolith.active) {
        const md = dist(cp.x, cp.y, this.monolith.x, this.monolith.y);
        if (md > this.monolith.radius - 18) {
          const ma = Math.atan2(cp.y - this.monolith.y, cp.x - this.monolith.x);
          cp.x = this.monolith.x + Math.cos(ma) * (this.monolith.radius - 18);
          cp.y = this.monolith.y + Math.sin(ma) * (this.monolith.radius - 18);
        }
      }
      cp.aimAngle = inp.a || 0;

      // Client attacks & skills using Client's REAL ATK & attack speed (No Friendly Fire!)
      if (!cp.downed && !m.isHub) {
        const hCol = getHeroDef(cp.heroId).accent;
        if (inp.atk && cp.atkCd <= 0) {
          cp.atkCd = 1 / Math.max(0.7, cp.atkSpd || 1.7);
          cp.swing = 1.0;
          const a = cp.aimAngle;
          if (Math.abs(Math.cos(a)) > 0.1) cp.facing = Math.cos(a) >= 0 ? 1 : -1;
          const projSpd = cp.ranged ? 820 : 620;
          const projLife = cp.ranged ? clamp((cp.range || 380) / projSpd, 0.35, 1.05) : clamp(((cp.range || 115) + 45) / projSpd, 0.16, 0.32);
          const projR = cp.ranged ? 10 : 20;
          this.projs.push({
            x: cp.x + Math.cos(a) * 18, y: cp.y + Math.sin(a) * 18,
            vx: Math.cos(a) * projSpd, vy: Math.sin(a) * projSpd,
            r: projR, life: projLife, mult: 1.05, pierce: cp.ranged ? 2 : 99,
            hits: new Set(), color: hCol, flatAtk: cp.atk,
            status: cp.heroId === 'freya' ? 'slow' : cp.heroId === 'morwen' ? 'poison' : cp.heroId === 'vlad' ? 'bleed' : null
          });
        }
        if (inp.q || inp.e || inp.r) {
          const a = cp.aimAngle;
          if (inp.q) {
            if (cp.ranged) {
              for (let k = -1; k <= 1; k++) {
                const pa = a + k * 0.16;
                this.projs.push({
                  x: cp.x + Math.cos(pa) * 16, y: cp.y + Math.sin(pa) * 16,
                  vx: Math.cos(pa) * 780, vy: Math.sin(pa) * 780,
                  r: 13, life: 0.75, mult: 1.9, pierce: 4, hits: new Set(),
                  color: hCol, flatAtk: cp.atk,
                  status: cp.heroId === 'freya' ? 'slow' : cp.heroId === 'morwen' ? 'poison' : null
                });
              }
            } else {
              this.aoe(cp.x + Math.cos(a) * 85, cp.y + Math.sin(a) * 85, 145, 2.35, hCol, cp.heroId === 'ragnar' ? 'bleed' : null, 60, true, cp.atk);
            }
          }
          if (inp.e) {
            const eStatus = cp.heroId === 'freya' ? 'freeze' : 'stun';
            this.aoe(cp.x + Math.cos(a) * 45, cp.y + Math.sin(a) * 45, 165, 2.0, hCol, eStatus, 80, true, cp.atk);
            if (cp.heroId === 'kael') {
              cp.hp = Math.min(cp.maxHp, cp.hp + cp.maxHp * 0.22);
              cp.shield = Math.min(cp.maxHp, cp.shield + cp.maxHp * 0.30);
              this.healPlayer(hostSt.maxHp * 0.18);
              this.p.shield = Math.min(hostSt.maxHp, this.p.shield + hostSt.maxHp * 0.22);
              NetMgr.emitTeamBuff(cp.maxHp * 0.18, cp.maxHp * 0.22, cp.name);
            } else if (cp.heroId === 'freya') {
              cp.shield = Math.min(cp.maxHp, cp.shield + cp.maxHp * 0.28);
            } else if (cp.heroId === 'vlad') {
              cp.iFrame = Math.max(cp.iFrame, 1.3);
            }
          }
          if (inp.r) {
            this.aoe(cp.x + Math.cos(a) * 110, cp.y + Math.sin(a) * 110, 210, 3.85, hCol, cp.heroId === 'freya' ? 'freeze' : 'burn', 90, true, cp.atk);
            if (cp.heroId === 'vlad') cp.hp = Math.min(cp.maxHp, cp.hp + cp.maxHp * 0.35);
          }
          NetMgr.emitSkillCast(cp.id, cp.heroId, inp.r ? 'R' : inp.e ? 'E' : 'Q', cp.x, cp.y, a);
          inp.q = inp.e = inp.r = false;
        }
        // Enemy contact damage to Client hero
        for (const e of this.enemies) {
          if (cp.iFrame <= 0 && dist(e.x, e.y, cp.x, cp.y) < e.r + cp.r + 4) {
            this.damageCoopPlayer(cp, e.atk * dt * 1.9);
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

    // Check Total Party Wipe (only when ALL members are downed or bled out!)
    const aliveCount = allHeroes.filter(h => !h.ref.downed).length;
    if (aliveCount === 0 && allHeroes.length > 0 && !m.isHub) {
      UI.toast('💀 CẢ ĐỘI ĐÃ GỤC NGÃ! Đưa toàn bộ tổ đội trở về Thánh Địa...', 'text-rose-400');
      this.p.hp = hostSt.maxHp; this.p.downed = false;
      for (const cp of this.coopPlayers.values()) { cp.hp = cp.maxHp; cp.downed = false; }
      this.teleportToMap(0);
      return;
    }

    // 3. Synchronized Portal Ready Countdown (5s or all alive players at portal!)
    if (m.nextPortal && Account.isMapUnlocked(m.nextPortal.targetMapId)) {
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
      const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 14;
      const hp = Math.round((46 + lv * 17) * wtM);
      this.enemies.push({
        id: Math.random(), mType: m.mobTypes[i % m.mobTypes.length], mapId: m.id,
        x: ml.x + Math.cos(a) * 330, y: ml.y + Math.sin(a) * 330, r: 17, level: lv,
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

    if (type === 'bloodmoon') {
      const altarX = clamp(p.x + rand(-240, 240), m.border + 220, m.w - m.border - 220);
      const altarY = clamp(p.y + rand(-240, 240), m.border + 220, m.h - m.border - 220);
      this.activeEvent = {
        type: 'bloodmoon', title: '🩸 HUYẾT NGUYỆT GIÁNG LÂM',
        desc: 'Tầm nhìn thu hẹp! Gom 20 Huyết Ngọc về Bàn Thờ Máu triệu hồi Huyết Lang Ma Vương!',
        timer: 65, altar: { x: altarX, y: altarY }, gems: 0, bossSpawned: false
      };
      SFX.play('curse');
    } else if (type === 'meteor_storm') {
      const crystals = [];
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i + rand(-0.3, 0.3);
        const cx = clamp(p.x + Math.cos(a) * 280, m.border + 120, m.w - m.border - 120);
        const cy = clamp(p.y + Math.sin(a) * 280, m.border + 120, m.h - m.border - 120);
        const maxHp = Math.round(280 + m.lvMin * 26);
        crystals.push({ x: cx, y: cy, hp: maxHp, maxHp });
      }
      this.activeEvent = {
        type: 'meteor_storm', title: '☄️ MƯA THIÊN THẠCH HƯ KHÔNG',
        desc: 'Thiên thạch nổ gây ST lên CẢ QUÁI & NGƯỜI! Phá hủy 3 Tinh Thể Vết Nứt để kết thúc!',
        timer: 50, meteorCd: 0.8, crystals
      };
      SFX.play('boss');
    } else { // Treasure Caravan
      const exitX = clamp(p.x + (p.x > m.w / 2 ? -950 : 950), m.border + 220, m.w - m.border - 220);
      const exitY = clamp(p.y + rand(-300, 300), m.border + 220, m.h - m.border - 220);
      const lv = Math.max(m.lvMin, Account.heroes[p.id].level);
      const wtM = Math.pow(1.4, Account.worldTier - 1);
      for (let i = 0; i < 3; i++) {
        const hp = Math.round((150 + lv * 34) * wtM);
        this.enemies.push({
          id: Math.random(), mType: 'goblin', isCaravan: true, mapId: m.id,
          x: p.x + rand(-140, 140), y: p.y + rand(-140, 140), r: 17, level: lv,
          hp, maxHp: hp, atk: 5, def: 8, spd: 138, isElite: false, isBoss: false,
          coinCd: 0.4, atkCd: 99, hitFlash: 0, stun: 0, freeze: 0, slow: 0
        });
      }
      this.activeEvent = {
        type: 'caravan', title: '💰 ĐOÀN QUÁI KHO BÁU & BẪY MIMIC',
        desc: 'Hạ 3 Goblin Kho Báu trước khi chúng chui vào Cổng Thoát! Rương Khổng Lồ sẽ hiện ở cuối đường!',
        timer: 42, exitPortal: { x: exitX, y: exitY }, chest: null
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
    this.loots.push({ x: this.p.x, y: this.p.y - 30, item: it, life: 90 });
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
        this.loots.push({ x: cx + rand(-40, 40), y: cy + rand(-40, 40), item: LootSys.generate(lv + 3, null, 3, 90, null, this.p.id), life: 100 });
      }
      UI.toast('👑 KHO BÁU THẬT! Nhận +1.400 Vàng & 3 trang bị Sử Thi → Huyền Thoại!', 'text-amber-300');
      this.activeEvent = null;
    } else {
      // 50% MIMIC KING TRAP!
      SFX.play('boss');
      const wtM = Math.pow(1.45, Account.worldTier - 1);
      const hp = Math.round((1300 + lv * 145) * wtM);
      const mimic = {
        id: Math.random(), name: 'Vua Rương Quái Vật (Mimic King)', mType: 'mimic', bossSprite: 'mimic_king', mapId: this.currentMap.id,
        x: cx, y: cy, r: 44, level: lv + 4, hp, maxHp: hp,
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
    // Chapter Boss Arena Check — Strictly enforces persisted 3-Minute (180s) Respawn Cooldown!
    const bossCd = this.getBossCooldownSec(m.id);
    const nearArena = m.bossPos && (
      dist(p.x, p.y, m.bossPos.x, m.bossPos.y) < 480 ||
      (NetMgr.isHost() && [...this.coopPlayers.values()].some(cp => !cp.downed && dist(cp.x, cp.y, m.bossPos.x, m.bossPos.y) < 480))
    );
    const shouldSpawnBoss = !this.activeBoss && m.bossPos && bossCd <= 0 && (nearArena || this.bossReadyAutoSpawn[m.id]);
    if (shouldSpawnBoss) {
      if (!this.enemies.find(e => e.isBoss && e.name === m.bossName)) {
        const wasTimerRespawn = !!this.bossReadyAutoSpawn[m.id];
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
        UI.toast(wasTimerRespawn
          ? `☠️ ĐÃ ĐỦ 3 PHÚT! BOSS CHƯƠNG ${boss.name} (Lv.${lv}) ĐÃ TÁI XUẤT TẠI SÀO HUYỆT!`
          : `☠️ BOSS CHƯƠNG XUẤT HIỆN: ${boss.name} (Lv.${lv})!`, 'text-rose-400');
      }
    }

    const maxMobs = Math.round(20 * coopScale.mobCountMult);
    if (this.enemies.length >= maxMobs) return;
    if (dist(p.x, p.y, m.spawn.x, m.spawn.y) < 280) return;

    const a = rand(0, Math.PI * 2), d = rand(430, 680);
    const ex = clamp(p.x + Math.cos(a)*d, m.border + 60, m.w - m.border - 60);
    const ey = clamp(p.y + Math.sin(a)*d, m.border + 60, m.h - m.border - 60);
    if (dist(ex, ey, m.spawn.x, m.spawn.y) < 300) return;

    const wtM = Math.pow(1.42, Account.worldTier - 1);
    const lv = randInt(m.lvMin, m.lvMax) + (Account.worldTier - 1) * 15;
    const isElite = Math.random() < 0.17;
    const isBM = this.activeEvent && this.activeEvent.type === 'bloodmoon';
    const hp = Math.round((48 + lv * 18) * (isElite ? 3.2 : 1) * (isBM ? 1.25 : 1) * wtM * coopScale.hpMult);
    this.enemies.push({
      id: Math.random(), mType: m.mobTypes[randInt(0, m.mobTypes.length - 1)], mapId: m.id,
      x: ex, y: ey, r: isElite ? 22 : 16, level: lv, hp, maxHp: hp,
      atk: Math.round((8 + lv * 2.1) * (isElite ? 1.5 : 1) * (isBM ? 1.25 : 1) * wtM * coopScale.atkMult),
      def: Math.round(lv * 1.1),
      spd: rand(86, 122) * (isBM ? 1.35 : 1), isElite, isBoss: false,
      atkCd: rand(1.4, 2.5), hitFlash: 0, stun: 0, freeze: 0, slow: 0, armorBreak: 0
    });
  },

  /* ==================== MASTER LOOP ==================== */
  masterLoop(now) {
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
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

    // CLIENT MODE: Client-Side Prediction (60 FPS instant response!) + Host Snapshot Interpolation!
    if (NetMgr.isClient()) {
      const vw = window.innerWidth, vh = window.innerHeight;
      for (const wp of this.weatherPts) {
        wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
        if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
        if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
      }
      // Update Blessing & Devil's Bargain timers on Client too
      if (Account.blessing) {
        Account.blessing.rem -= dt;
        if (Account.blessing.rem <= 0) { Account.blessing = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }
      if (Account.devilPact) {
        Account.devilPact.rem -= dt;
        if (Account.devilPact.rem <= 0) { Account.devilPact = null; Account.computeHeroStats(p.id); NetMgr.syncMyProfile(); }
      }
      let mx = Input.joyX, my = Input.joyY;
      if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
      if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
      if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
      if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
      p.moving = (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
      if (p.moving) {
        const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
        if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
        const spd = p.downed ? 75 : st.spd * (p.dashT > 0 ? 3.0 : 1) * (p.buffs.spd > 0 ? 1.25 : 1);
        if (p.dashT > 0 && !p.downed) p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22 });
        this.moveHeroClamped(p.x + mx * spd * dt, p.y + my * spd * dt);
        if (Math.random() < dt * 8) Pools.spawnParticle(p.x, p.y + 18, rand(-18, 18), rand(-10, 5), 0.22, '#e2e8f0', 3.2);
      }
      p.ghosts.forEach(g => g.life -= dt); p.ghosts = p.ghosts.filter(g => g.life > 0);
      p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
      p.potCd = Math.max(0, p.potCd - dt); p.iFrame = Math.max(0, p.iFrame - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      p.atkCd = Math.max(0, p.atkCd - dt); p.noMpCd = Math.max(0, (p.noMpCd || 0) - dt);
      p.swing = Math.max(0, p.swing - dt * 5);
      if (p.comboTimer > 0) { p.comboTimer -= dt; if (p.comboTimer <= 0) p.combo = 0; }
      for (const bk in p.buffs) p.buffs[bk] = Math.max(0, p.buffs[bk] - dt);
      p.mp = Math.min(st.maxMp, (p.mp || 0) + (m.isHub ? st.maxMp * 0.45 : st.mpRegen) * dt);

      const wantAtk = Input.atk || Input.keys['j'] || (this.autoAtk && this.hasClientAutoAtkTarget());
      if (!p.downed && !m.isHub && wantAtk && p.atkCd <= 0) {
        p.atkCd = 1 / Math.max(0.7, st.atkSpd || 1.7);
        p.swing = 1.0;
        p.mp = Math.min(st.maxMp, p.mp + 4);
        const aim = this.getAim();
        p.aimAngle = aim; p.facing = Math.cos(aim) >= 0 ? 1 : -1;
        const wep = hd.equip.weapon;
        const col = wep ? RARITIES[wep.rarity].color : getHeroDef(p.id).accent;
        SFX.play(st.ranged ? 'shoot' : 'swing');
        if (st.ranged) {
          for (let k = 0; k < 3; k++) {
            const pa = aim + rand(-0.28, 0.28), ps = rand(140, 260);
            Pools.spawnParticle(p.x + Math.cos(aim) * 18, p.y + Math.sin(aim) * 18, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.16, col, 3.5);
          }
        } else {
          this.slashArcs.push({ x: p.x, y: p.y, angle: aim, r: st.range || 105, span: 1.2, life: 0.16, maxLife: 0.16, color: col });
        }
      }
      for (const k of ['Q', 'E', 'R']) p.cd[k] = Math.max(0, p.cd[k] - dt);
      this.camX += (p.x - this.camX) * Math.min(1, dt * 10);
      this.camY += (p.y - this.camY) * Math.min(1, dt * 10);
      Input.wx = this.camX + (Input.mx - vw / 2);
      Input.wy = this.camY + (Input.my - vh / 2);
      this.detectInteractable();
      Pools.update(dt);
      this.slashArcs.forEach(sa => sa.life -= dt);
      this.slashArcs = this.slashArcs.filter(sa => sa.life > 0);
      this.beams.forEach(bm => bm.life -= dt);
      this.beams = this.beams.filter(bm => bm.life > 0);
      this.zones = [];
      this.shake = Math.max(0, this.shake - dt * 24);
      NetMgr.tick(dt, this);
      UI.updateHUD();
      return;
    }

    // Monitor Wall-Clock 3-Minute Boss Respawn Timers across all Campaign Maps!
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
          if (m.id !== mid) {
            UI.toast(`☠️ Boss Chương tại ${getMapDef(mid).name} đã hồi sinh sau 3 phút!`, 'text-amber-300');
          }
        }
      }
    }

    // Passive Mana Regeneration (faster in Sanctuary Hub)
    p.noMpCd = Math.max(0, (p.noMpCd || 0) - dt);
    if (!p.downed) {
      p.mp = Math.min(st.maxMp, (p.mp || 0) + (m.isHub ? st.maxMp * 0.45 : st.mpRegen) * dt);
    }

    // Update Seraphina Blessing & Devil's Bargain timers!
    if (Account.blessing) {
      Account.blessing.rem -= dt;
      if (Account.blessing.rem <= 0) { Account.blessing = null; Account.computeHeroStats(p.id); UI.toast('✨ Phước Lành Chuyến Đi đã hết hiệu lực.', 'text-slate-300'); }
    }
    if (Account.devilPact) {
      Account.devilPact.rem -= dt;
      if (Account.devilPact.rem <= 0) { Account.devilPact = null; Account.computeHeroStats(p.id); UI.toast('😈 Khế Ước Ác Quỷ đã kết thúc!', 'text-rose-300'); }
    }

    // Hub gentle full-healing
    if (m.isHub && p.hp < st.maxHp) p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.35 * dt);

    // Holy 4-Piece Set Bonus: Every 6s auto-generate 15% MaxHP Shield!
    if (st.sets && st.sets.holy4) {
      p.holyShieldCd = (p.holyShieldCd || 6) - dt;
      if (p.holyShieldCd <= 0) {
        p.holyShieldCd = 6.0;
        p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.15);
      }
    }

    // Endless Rift Timer Countdown
    if (m.isRift && this.riftState && !this.riftState.nextPortalOpen) {
      this.riftState.timer -= dt;
      if (this.riftState.timer <= 0) {
        UI.toast(`⌛ Hết giờ tại Vết Nứt Tầng ${this.riftState.floor}! Đưa về Thánh Địa!`, 'text-rose-400');
        this.teleportToMap(0);
        return;
      }
    }

    // Update Weather Particles
    const vw = window.innerWidth, vh = window.innerHeight;
    for (const wp of this.weatherPts) {
      wp.x += wp.vx * dt; wp.y += wp.vy * dt; wp.rot += dt * 1.5;
      if (wp.x < -20) wp.x = vw + 20; if (wp.x > vw + 20) wp.x = -20;
      if (wp.y < -20) wp.y = vh + 20; if (wp.y > vh + 20) wp.y = -20;
    }

    // Update Cursed Monolith (Event 2)
    if (this.monolith && this.monolith.active) {
      const ml = this.monolith;
      const prevT = ml.timer;
      ml.timer -= dt;
      ml.laserAngle += dt * 0.85;
      if (prevT > 30 && ml.timer <= 30) this.spawnMonolithWave();
      if (prevT > 15 && ml.timer <= 15) this.spawnMonolithWave();

      // Check 2 rotating laser collisions with player
      for (let i = 0; i < 2; i++) {
        const la = ml.laserAngle + i * Math.PI;
        const x1 = ml.x, y1 = ml.y - 20;
        const x2 = ml.x + Math.cos(la) * ml.radius, y2 = ml.y + Math.sin(la) * ml.radius;
        const dx = x2 - x1, dy = y2 - y1, len2 = dx*dx + dy*dy || 1;
        const t = clamp(((p.x - x1)*dx + (p.y - y1)*dy) / len2, 0, 1);
        if (dist(x1 + t*dx, y1 + t*dy, p.x, p.y) < 20) this.hitPlayer(st.maxHp * 0.35 * dt * 3);
      }

      if (ml.timer <= 0) {
        ml.active = false; ml.done = true;
        SFX.play('lvl');
        Account.essence += 140;
        const reward = LootSys.generate(Math.max(m.lvMin, hd.level), null, 3, 75, null, p.id);
        this.loots.push({ x: ml.x, y: ml.y + 50, item: reward, life: 120 });
        if (ml.isRiftSurprise && this.riftState) {
          this.riftState.surpriseCleared = true;
          UI.toast('✅ Đã sống sót qua Bẫy Phong Ấn Lazer! Nhận trang bị Sử Thi+ & +140 Tinh Chất!', 'text-emerald-300');
          this.checkRiftFloorClear();
        } else {
          UI.toast('⛓️ PHÁ VỠ PHONG ẤN! Nhận chắc chắn trang bị Sử Thi+ & +140 Tinh Chất!', 'text-purple-300');
        }
      }
    }

    // Update Active Random Events (Campaign Maps 1..6 + Rift Surprise Events)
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

    // Cooldowns & Buffs
    p.atkCd = Math.max(0, p.atkCd - dt); p.swing = Math.max(0, p.swing - dt * 5);
    p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
    p.potCd = Math.max(0, p.potCd - dt); p.iFrame = Math.max(0, p.iFrame - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.qiTimer > 0) { p.qiTimer -= dt; if (p.qiTimer <= 0) p.qiStacks = 0; }
    if (p.comboTimer > 0) { p.comboTimer -= dt; if (p.comboTimer <= 0) p.combo = 0; }
    for (const k of ['Q', 'E', 'R']) p.cd[k] = Math.max(0, p.cd[k] - dt);
    for (const bk in p.buffs) p.buffs[bk] = Math.max(0, p.buffs[bk] - dt);

    if (p.buffs.whirl > 0 && Math.floor(this.time * 12) !== Math.floor((this.time - dt) * 12)) this.aoe(p.x, p.y, 150, 0.74, '#f97316');
    if (p.buffs.mist > 0 && Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) {
      for (const e of [...this.enemies]) if (dist(p.x, p.y, e.x, e.y) <= 95 + e.r) { this.hitEnemy(e, 0.65, 'bleed'); this.healPlayer(st.maxHp * 0.04); }
    }
    if (p.buffs.bulletTime > 0) {
      p.buffs.bulletTick -= dt;
      if (p.buffs.bulletTick <= 0) {
        p.buffs.bulletTick = 0.13;
        const aim = this.getAim() + rand(-0.22, 0.22);
        SFX.play('shoot');
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*900, vy: Math.sin(aim)*900, r: 9, life: 1.0, mult: 0.95, pierce: 1, hits: new Set(), color: '#fbbf24', homing: true });
      }
    }

    // Movement clamped to Natural Map Borders (+ Cursed Monolith barrier)
    let mx = Input.joyX, my = Input.joyY;
    if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
    p.moving = (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
    const prevPx = p.x, prevPy = p.y;
    if (p.moving) {
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
      if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
      const feverSpd = p.combo >= 25 ? 1.1 : 1;
      const spd = p.downed ? 75 : st.spd * feverSpd * (p.dashT > 0 ? 3.1 : 1) * (p.buffs.spd > 0 ? 1.28 : 1);
      if (p.dashT > 0 && !p.downed) p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22 });
      this.moveHeroClamped(p.x + mx * spd * dt, p.y + my * spd * dt);
      if (Math.random() < dt * 9) Pools.spawnParticle(p.x, p.y + 18, rand(-20, 20), rand(-12, 6), 0.24, '#e2e8f0', 3.5);
    }
    p.vx = dt > 0.001 ? (p.x - prevPx) / dt : 0;
    p.vy = dt > 0.001 ? (p.y - prevPy) / dt : 0;
    p.ghosts.forEach(g => g.life -= dt); p.ghosts = p.ghosts.filter(g => g.life > 0);

    this.camX += (p.x - this.camX) * Math.min(1, dt * 10);
    this.camY += (p.y - this.camY) * Math.min(1, dt * 10);
    Input.wx = this.camX + (Input.mx - window.innerWidth / 2);
    Input.wy = this.camY + (Input.my - window.innerHeight / 2);

    this.detectInteractable();

    const hasTargetNearby = this.autoAtk && !m.isHub && !p.downed && this.enemies.some(e => dist(p.x, p.y, e.x, e.y) < Math.max(st.range + 70, 500));
    if (!p.downed && (Input.atk || Input.keys['j'] || hasTargetNearby) && p.atkCd <= 0) this.attack();

    // Allied Summons (Skeletons with Frenzy + Nova Turrets)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const sm = this.summons[i];
      sm.life -= dt; sm.atkCd = Math.max(0, sm.atkCd - dt);
      if (sm.frenzy > 0) sm.frenzy -= dt;
      if (sm.life <= 0 || sm.hp <= 0) { this.summons.splice(i, 1); continue; }
      let tgt = null, bd = sm.isTurret ? 440 : 520;
      for (const e of this.enemies) { const d = dist(sm.x, sm.y, e.x, e.y); if (d < bd) { bd = d; tgt = e; } }
      if (sm.isTurret) {
        if (tgt) {
          sm.aim = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (sm.atkCd <= 0) {
            sm.atkCd = 0.52;
            this.beams.push({ x1: sm.x, y1: sm.y - 10, x2: tgt.x, y2: tgt.y, life: 0.14, maxLife: 0.14, color: '#22d3ee' });
            this.hitEnemy(tgt, 1.0, null, sm.atk);
          }
        }
      } else {
        const frenMult = sm.frenzy > 0 ? 1.6 : 1.0;
        const atkMult = sm.frenzy > 0 ? 1.25 : 1.0;
        if (tgt) {
          const a = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (bd > sm.r + tgt.r + 6) { sm.x += Math.cos(a)*sm.spd*frenMult*dt; sm.y += Math.sin(a)*sm.spd*frenMult*dt; }
          else if (sm.atkCd <= 0) {
            sm.atkCd = 0.85 / frenMult;
            this.hitEnemy(tgt, atkMult, 'poison', sm.atk);
            this.slashArcs.push({ x: sm.x, y: sm.y, angle: a, r: 42, span: 1.1, life: 0.14, maxLife: 0.14, color: sm.frenzy > 0 ? '#facc15' : '#84cc16' });
          }
        } else if (dist(sm.x, sm.y, p.x, p.y) > 95) {
          const a = Math.atan2(p.y - sm.y, p.x - sm.x);
          sm.x += Math.cos(a)*sm.spd*dt; sm.y += Math.sin(a)*sm.spd*dt;
        }
      }
    }

    // Active Zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (z.type === 'meteor') {
        z.t += dt;
        if (z.t >= z.delay) { this.aoe(z.x, z.y, z.r, z.mult, z.color, z.status || 'stun'); this.shake = Math.max(this.shake, 7); this.zones.splice(i, 1); }
      } else {
        z.life -= dt; z.tick -= dt;
        if (z.type === 'vortex' || z.type === 'blackhole') {
          for (const e of this.enemies) {
            const d = dist(e.x, e.y, z.x, z.y);
            if (d < z.r && d > 12 && !e.isBoss) { const a = Math.atan2(z.y - e.y, z.x - e.x); e.x += Math.cos(a)*(z.type==='blackhole'?215:170)*dt; e.y += Math.sin(a)*(z.type==='blackhole'?215:170)*dt; }
          }
        }
        if (z.tick <= 0) {
          z.tick = z.type === 'orbital' ? 0.34 : 0.42;
          const stType = z.type === 'deathfield' ? 'poison' : z.type === 'blizzard' ? 'freeze' : z.type === 'orbital' ? 'burn' : null;
          for (const e of [...this.enemies]) if (dist(e.x, e.y, z.x, z.y) <= z.r + e.r) { this.hitEnemy(e, z.mult, stType); if (z.type === 'deathfield') this.healPlayer(st.maxHp * 0.015); }
          this.hitRiftCrystalsInRadius(z.x, z.y, z.r, z.mult);
        }
        if (z.life <= 0) {
          if (z.type === 'blackhole') { this.aoe(z.x, z.y, z.r * 1.15, 3.8, '#e879f9', 'stun'); this.shake = Math.max(this.shake, 11); }
          this.zones.splice(i, 1);
        }
      }
    }

    // Player Projectiles
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      if (pr.homing && this.enemies.length > 0) {
        let best = null, bd = 460;
        for (const e of this.enemies) if (!pr.hits.has(e.id)) { const d = dist(pr.x, pr.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          const sp = Math.hypot(pr.vx, pr.vy), a = Math.atan2(best.y - pr.y, best.x - pr.x);
          pr.vx += (Math.cos(a)*sp - pr.vx)*6.5*dt; pr.vy += (Math.sin(a)*sp - pr.vy)*6.5*dt;
        }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (pr.life <= 0) { this.projs.splice(i, 1); continue; }
      for (const e of [...this.enemies]) {
        if (!pr.hits.has(e.id) && dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
          pr.hits.add(e.id);
          if (pr.explodeR) this.aoe(pr.x, pr.y, pr.explodeR, pr.mult, pr.color, pr.status || null, 0, true, pr.flatAtk ?? null);
          else {
            const extraMult = (pr.longRangeBonus && dist(pr.originX, pr.originY, e.x, e.y) > 220) ? 1.28 : 1.0;
            this.hitEnemy(e, pr.mult, pr.status || null, pr.flatAtk ?? null, !!pr.forceCrit, extraMult);
            if (pr.drainHeal && !pr.flatAtk) this.healPlayer(st.maxHp * 0.045);
          }
          if (--pr.pierce <= 0) { pr.life = 0; break; }
        }
      }
      // Also allow projectiles to damage Void Meteor Storm Rift Crystals!
      if (pr.life > 0 && this.activeEvent && this.activeEvent.type === 'meteor_storm' && this.activeEvent.crystals) {
        for (const cr of this.activeEvent.crystals) {
          if (cr.hp > 0 && dist(pr.x, pr.y, cr.x, cr.y) < pr.r + 22) {
            this.hitRiftCrystalsInRadius(cr.x, cr.y, 26, pr.mult);
            if (--pr.pierce <= 0) { pr.life = 0; break; }
          }
        }
      }
    }

    // Enemy Projectiles & Telegraphs (including Void Meteor Friendly Fire + Co-op Clients!)
    for (let i = this.eProjs.length - 1; i >= 0; i--) {
      const ep = this.eProjs[i]; ep.x += ep.vx * dt; ep.y += ep.vy * dt; ep.life -= dt;
      if (ep.life <= 0) { this.eProjs.splice(i, 1); continue; }
      if (dist(ep.x, ep.y, p.x, p.y) < ep.r + p.r - 3) {
        this.hitPlayer(ep.dmg);
        this.eProjs.splice(i, 1);
        continue;
      }
      if (NetMgr.isHost()) {
        for (const cp of this.coopPlayers.values()) {
          if (!cp.downed && dist(ep.x, ep.y, cp.x, cp.y) < ep.r + cp.r - 3) {
            this.damageCoopPlayer(cp, ep.dmg);
            this.eProjs.splice(i, 1);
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
          // Void Meteor damages enemies massively too!
          this.slashArcs.push({ x: tg.x, y: tg.y, angle: 0, r: tg.r, life: 0.25, maxLife: 0.25, color: '#e879f9', full: true });
          this.shake = Math.max(this.shake, 5);
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, tg.x, tg.y) <= tg.r + e.r) {
              const mdmg = Math.round(e.isBoss ? e.maxHp * 0.08 : e.maxHp * 0.55);
              e.hp -= mdmg; e.hitFlash = 0.14;
              Pools.spawnFloat(e.x, e.y - 26, `☄️-${fmt(mdmg)}`, '#e879f9', 17, 0.8, true);
              if (e.hp <= 0) this.killEnemy(e);
            }
          }
        }
        this.telegraphs.splice(i, 1);
      }
    }

    // Enemies AI
    this.spawnLoop();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]; if (!e) continue;
      const tp = this.getNearestTargetPlayer(e.x, e.y);
      const d = dist(e.x, e.y, tp.x, tp.y);
      // Never distance-despawn inside Endless Rift (so 100% monster wipeout is fair & exact!)
      if (!m.isRift && !e.isBoss && !e.isCaravan && !(this.rescueState && this.rescueState.ambushIds.includes(e.id)) && dist(e.x, e.y, p.x, p.y) > 1350) {
        this.enemies.splice(i, 1);
        continue;
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt); e.slow = Math.max(0, (e.slow || 0) - dt);
      e.armorBreak = Math.max(0, (e.armorBreak || 0) - dt);

      if (e.poison > 0) { e.poison -= dt; e.hp -= (e.poisonDmg || 4)*dt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.bleed > 0)  { e.bleed -= dt;  e.hp -= (e.bleedDmg || 5)*dt;  if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.burn > 0)   { e.burn -= dt;   e.hp -= (e.burnDmg || 6)*dt;   if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.freeze > 0) { e.freeze -= dt; continue; }
      if (e.stun > 0)   { e.stun -= dt;   continue; }

      const slowMult = e.slow > 0 ? 0.55 : 1.0;
      if (e.isCaravan && this.activeEvent && this.activeEvent.exitPortal) {
        // Treasure Caravan Goblin sprints toward Exit Portal & drops Gold Coins!
        const ex = this.activeEvent.exitPortal.x, ey = this.activeEvent.exitPortal.y;
        const ga = Math.atan2(ey - e.y, ex - e.x);
        e.facing = Math.cos(ga) >= 0 ? 1 : -1;
        e.x += Math.cos(ga) * e.spd * slowMult * dt;
        e.y += Math.sin(ga) * e.spd * slowMult * dt;
        e.coinCd -= dt;
        if (e.coinCd <= 0) { e.coinCd = 0.45; this.pickups.push({ x: e.x, y: e.y, kind: 'gold', life: 25 }); }
        if (dist(e.x, e.y, ex, ey) < 42) {
          this.enemies.splice(i, 1);
          UI.toast('💨 Một Goblin Kho Báu đã tẩu thoát qua Cổng Vàng!', 'text-amber-300');
          continue;
        }
        continue;
      }

      const a = Math.atan2(tp.y - e.y, tp.x - e.x);
      if (Math.abs(tp.x - e.x) > 4) e.facing = tp.x >= e.x ? 1 : -1;
      const prevEx = e.x, prevEy = e.y;
      if (d > e.r + tp.r + 4) {
        e.x = clamp(e.x + Math.cos(a)*e.spd*slowMult*dt, m.border + e.r, m.w - m.border - e.r);
        e.y = clamp(e.y + Math.sin(a)*e.spd*slowMult*dt, m.border + e.r, m.h - m.border - e.r);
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
            for (let k = 0; k < cnt; k++) { const ba = (Math.PI*2/cnt)*k + this.time; this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(ba)*240, vy: Math.sin(ba)*240, r: 8.5, life: 3, dmg: e.atk, color: bCol }); }
          } else if (e.pat === 1) {
            for (let k = 0; k < e.phase + 2; k++) this.telegraphs.push({ x: p.x + rand(-120,120), y: p.y + rand(-120,120), r: 74, t: 0, dur: 1.05, dmg: e.atk * 1.5 });
          } else if (e.pat === 3) {
            // Phase 3 Enraged Ring Telegraph around Boss + Spiral!
            for (let k = 0; k < 6; k++) {
              const ra = (Math.PI * 2 / 6) * k + this.time;
              this.telegraphs.push({ x: e.x + Math.cos(ra) * 165, y: e.y + Math.sin(ra) * 165, r: 72, t: 0, dur: 1.1, dmg: e.atk * 1.65 });
            }
          } else {
            for (let k = -2; k <= 2; k++) this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(a + k*0.18)*315, vy: Math.sin(a + k*0.18)*315, r: 8, life: 2.4, dmg: e.atk, color: '#f43f5e' });
          }
        } else if (e.isElite || e.mType === 'bat') {
          e.atkCd = 2.4;
          if (e.isElite) this.telegraphs.push({ x: p.x, y: p.y, r: 54, t: 0, dur: 1.0, dmg: e.atk * 1.4 });
          else this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(a)*265, vy: Math.sin(a)*265, r: 6, life: 2.2, dmg: e.atk, color: '#c084fc' });
        }
      }
    }

    // Pickups (Blood Gems & Caravan Gold Coins)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i]; pk.life -= dt;
      if (pk.life <= 0) { this.pickups.splice(i, 1); continue; }
      const pd = dist(p.x, p.y, pk.x, pk.y);
      if (pd < 150) { const pa = Math.atan2(p.y - pk.y, p.x - pk.x); pk.x += Math.cos(pa)*340*dt; pk.y += Math.sin(pa)*340*dt; }
      if (pd < 42) {
        if (pk.kind === 'gold') {
          Account.gold += 45;
          Pools.spawnFloat(p.x, p.y - 30, '+45🪙', '#fde047', 13, 0.6, false);
        } else if (pk.kind === 'bloodgem' && this.activeEvent && this.activeEvent.type === 'bloodmoon') {
          this.activeEvent.gems++;
          Pools.spawnFloat(p.x, p.y - 30, `🩸 ${this.activeEvent.gems}/20`, '#f43f5e', 14, 0.7, false);
          if (this.activeEvent.gems >= 20 && !this.activeEvent.bossSpawned) {
            this.summonBloodwolfBoss();
          }
        }
        SFX.play('equip');
        this.pickups.splice(i, 1);
      }
    }

    // Loot Drops Magnet + Auto-Pickup
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i]; l.life -= dt;
      if (l.life <= 0) { this.loots.splice(i, 1); continue; }
      const ld = dist(p.x, p.y, l.x, l.y);
      if (ld < 145 && Account.bag.length < MAX_BAG_SIZE) { const la = Math.atan2(p.y - l.y, p.x - l.x); l.x += Math.cos(la)*320*dt; l.y += Math.sin(la)*320*dt; }
      if (ld < 48 && Account.bag.length < MAX_BAG_SIZE) {
        Account.bag.push(l.item);
        Pools.spawnFloat(p.x, p.y - 34, `+ ${l.item.name}`, RARITIES[l.item.rarity].color, 14, 0.95, false);
        this.loots.splice(i, 1);
      }
    }

    Pools.update(dt);
    this.slashArcs.forEach(sa => sa.life -= dt);
    this.slashArcs = this.slashArcs.filter(sa => sa.life > 0);
    this.beams.forEach(bm => bm.life -= dt);
    this.beams = this.beams.filter(bm => bm.life > 0);
    this.shake = Math.max(0, this.shake - dt * 24);

    if (NetMgr.isHost()) this.updateCoopHost(dt);
    // Strict Solo Purity: ZERO network calls execute when playing Solo!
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
    const shakeAmt = (Account.settings && Account.settings.screenShake === false) ? 0 : this.shake;
    const camX = this.camX - w / 2 + (Math.random() - 0.5) * shakeAmt;
    const camY = this.camY - h / 2 + (Math.random() - 0.5) * shakeAmt;

    ctx.save();
    ctx.translate(-camX, -camY);

    // Map Ground Tile Pattern
    ctx.fillStyle = MapPatterns[m.id] || m.ground;
    ctx.fillRect(0, 0, m.w, m.h);

    // Impassable Natural Borders
    drawMapBorders(ctx, m, this.time);

    // Hub Waystone + Sanctuary Safe Aura
    if (m.isHub && m.waystone) {
      drawWaystone(ctx, m.waystone.x, m.waystone.y, this.time);
    }

    // Portals (Return Portal & Chapter Next Portal with Lock Chains!)
    if (m.returnPortal) {
      drawPortal(ctx, m.returnPortal.x, m.returnPortal.y, '🏛️ Cổng Về Thánh Địa', true, '#38bdf8', this.time);
    }
    if (m.nextPortal) {
      const unl = Account.isMapUnlocked(m.nextPortal.targetMapId);
      const tMap = getMapDef(m.nextPortal.targetMapId);
      const lockMsg = unl ? '' : `Hạ ${m.bossName} hoặc đạt Lv.${tMap.unlockLv}`;
      drawPortal(ctx, m.nextPortal.x, m.nextPortal.y, m.nextPortal.label, unl, '#fbbf24', this.time, lockMsg);
    }

    // Boss Arena Marker on Combat Maps (with live persisted 3-Minute Respawn Countdown!)
    if (!m.isHub && !m.isRift && m.bossPos) {
      const snapBc = NetMgr.isClient() && NetInterpolator.getLastSnapshot() ? (NetInterpolator.getLastSnapshot().bc || 0) : 0;
      const bossCd = NetMgr.isClient() ? snapBc : Math.ceil(this.getBossCooldownSec(m.id));
      ctx.beginPath(); ctx.arc(m.bossPos.x, m.bossPos.y, 235, 0, Math.PI * 2);
      ctx.strokeStyle = bossCd > 0 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(239, 68, 68, 0.38)';
      ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = '800 13px Nunito'; ctx.textAlign = 'center'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
      const mm = String(Math.floor(bossCd / 60)).padStart(2, '0');
      const ss = String(bossCd % 60).padStart(2, '0');
      const arenaLbl = bossCd > 0
        ? `⏳ ${m.bossName} tái xuất sau: ${mm}:${ss}`
        : `☠️ Sào Huyệt ${m.bossName}`;
      ctx.strokeText(arenaLbl, m.bossPos.x, m.bossPos.y - 245);
      ctx.fillStyle = bossCd > 0 ? '#fde047' : '#fca5a5';
      ctx.fillText(arenaLbl, m.bossPos.x, m.bossPos.y - 245);
    }

    // Special Event World Objects
    drawSpecialEventObjects(ctx, this, this.time);

    // Active Ground Zones
    for (const z of this.zones) {
      ctx.save();
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fillStyle = z.color + '28'; ctx.fill(); ctx.strokeStyle = z.color; ctx.lineWidth = 3; ctx.stroke();
      if (z.type === 'meteor') { ctx.beginPath(); ctx.arc(z.x, z.y, z.r * clamp(z.t / z.delay, 0, 1), 0, Math.PI * 2); ctx.fillStyle = z.color + '55'; ctx.fill(); }
      else if (z.type === 'orbital') { ctx.fillStyle = 'rgba(34,211,238,0.35)'; ctx.fillRect(z.x - z.r * 0.35, z.y - 700, z.r * 0.7, 700); }
      else if (z.type === 'blackhole') { ctx.fillStyle = '#090514'; ctx.beginPath(); ctx.arc(z.x, z.y, 34 + Math.sin(this.time * 12) * 5, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }

    // Telegraphs (Host local OR Client replicated from Host compact snapshot!)
    const isCliRender = NetMgr.isClient();
    const cEvView = isCliRender && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
    const cRiftView = isCliRender && NetInterpolator.getRiftView ? NetInterpolator.getRiftView() : null;
    const tgsToDraw = isCliRender ? NetInterpolator.getTelegraphsView() : this.telegraphs;
    for (const tg of tgsToDraw) {
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = tg.friendlyFire ? 'rgba(232,121,249,0.22)' : 'rgba(239,68,68,0.18)'; ctx.fill();
      ctx.strokeStyle = tg.friendlyFire ? '#e879f9' : '#ef4444'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * (tg.t / tg.dur), 0, Math.PI * 2);
      ctx.fillStyle = tg.friendlyFire ? 'rgba(239,68,68,0.42)' : 'rgba(239,68,68,0.4)'; ctx.fill();
    }

    // Replicate Host active Special Event visuals for Client (Blood Altar / Monolith Lasers / Meteor Crystals)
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

    // Loot Drops
    for (const l of this.loots) {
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

    // Y-Sorted Render List (Props + NPCs + Summons + Enemies + Co-op Teammates + Local Hero)
    const hd = Account.heroes[p.id], wep = hd.equip.weapon;
    const renderList = [];
    const downedTeammates = [];
    const enemiesToDraw = isCliRender ? [...NetInterpolator.getRemoteEnemies().values()] : this.enemies;
    const summonsToDraw = isCliRender ? [...NetInterpolator.getRemoteSummons().values()] : this.summons;
    const remoteProjVals = isCliRender ? [...NetInterpolator.getRemoteProjs().values()] : null;
    const projsToDraw = isCliRender ? remoteProjVals.filter(pr => pr.ownerType === 0) : this.projs;
    const eProjsToDraw = isCliRender ? remoteProjVals.filter(pr => pr.ownerType === 1) : this.eProjs;

    for (const pr of this.props) if (dist(p.x, p.y, pr.x, pr.y) < 1050) renderList.push({ y: pr.y, fn: () => drawProp(ctx, pr, this.time) });
    for (const npc of this.mapNpcs) {
      let marker = null;
      if (npc.id === 'eldrin') marker = Account.hasClaimableStory() ? '?' : (Account.getCurrentStoryQuest() ? '!' : null);
      else if (npc.id === 'knight') marker = (this.rescueState && this.rescueState.rescued && !this.rescueState.talked) ? '?' : '!';
      else if (npc.id === 'shade') marker = '!';
      renderList.push({
        y: npc.y, fn: () => {
          drawNPCVisual(ctx, npc.id, npc.x, npc.y, this.time, 1, marker);
          ctx.textAlign = 'center'; ctx.font = '800 11px Nunito'; ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
          ctx.strokeText(npc.name, npc.x, npc.y + 36); ctx.fillStyle = npc.color; ctx.fillText(npc.name, npc.x, npc.y + 36);
        }
      });
    }
    for (const sm of summonsToDraw) renderList.push({ y: sm.y, fn: () => drawMonster(ctx, sm, this.time) });
    for (const e of enemiesToDraw) renderList.push({ y: e.y, fn: () => drawMonster(ctx, e, this.time) });

    // Co-op Teammates (Host renders coopPlayers; Client renders interpolated remotePlayers excluding self!)
    const teammates = NetMgr.isHost()
      ? [...this.coopPlayers.values()]
      : NetMgr.isClient()
        ? [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId())
        : [];
    for (const tm of teammates) {
      if (tm.downed) downedTeammates.push(tm);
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
        for (const g of p.ghosts) {
          ctx.save(); ctx.globalAlpha = g.life * 2.2;
          drawHeroVisual(ctx, p.id, { x: g.x, y: g.y, time: this.time, moving: true, facing: g.facing, showWeapon: false });
          ctx.restore();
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
    renderList.sort((a, b) => a.y - b.y);
    for (const r of renderList) r.fn();

    // Boss Compass Arrow on Combat Maps
    if (!m.isHub && m.bossPos && dist(p.x, p.y, m.bossPos.x, m.bossPos.y) > 260) {
      const ba = Math.atan2(m.bossPos.y - p.y, m.bossPos.x - p.x);
      ctx.save(); ctx.translate(p.x + Math.cos(ba) * 66, p.y + Math.sin(ba) * 66); ctx.rotate(ba);
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Beams & Slash Arcs
    for (const bm of this.beams) {
      ctx.save(); ctx.globalAlpha = bm.life / bm.maxLife;
      ctx.strokeStyle = bm.color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke(); ctx.restore();
    }
    for (const sa of this.slashArcs) {
      ctx.save(); ctx.globalAlpha = sa.life / sa.maxLife;
      ctx.strokeStyle = sa.color; ctx.lineWidth = sa.full ? 8 : 14;
      ctx.beginPath();
      const sp = sa.span || 1.15;
      if (sa.full) ctx.arc(sa.x, sa.y, sa.r, 0, Math.PI * 2);
      else ctx.arc(sa.x, sa.y, sa.r * 0.78, sa.angle - sp, sa.angle + sp);
      ctx.stroke(); ctx.restore();
    }

    // Endless Rift Next Floor Portal (Host & Co-op Client)
    const riftOpen = (this.riftState && this.riftState.nextPortalOpen) || (cRiftView && cRiftView.nextPortalOpen);
    if (riftOpen) {
      const flNum = (this.riftState && this.riftState.floor) || (cRiftView ? cRiftView.floor : 1);
      drawPortal(ctx, 1200, 1200, `🌀 Sang Tầng ${flNum + 1} [F]`, true, '#38bdf8', this.time);
    }

    // Projectiles, Pooled Particles & Bouncy Floating Numbers
    for (const pr of projsToDraw) { ctx.fillStyle = pr.color || pr.c || '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    for (const ep of eProjsToDraw) { ctx.fillStyle = ep.color || ep.c || '#f43f5e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    for (const pt of Pools.particles) { ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
    for (const fl of Pools.floats) {
      const ratio = clamp(fl.life / fl.maxLife, 0, 1);
      const popScale = fl.isCrit && ratio > 0.78 ? 1.28 : 1.0;
      ctx.globalAlpha = Math.min(1, fl.life * 2.0);
      ctx.font = `900 ${Math.round(fl.size * popScale)}px "Baloo 2", sans-serif`;
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeText(fl.text, fl.x, fl.y); ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Off-screen Rescue Arrows for Downed Co-op Teammates!
    if (downedTeammates.length > 0) {
      drawOffscreenDownedArrows(ctx, camX, camY, w, h, downedTeammates, this.time);
    }

    // Screen-Space Biome Weather & Lighting Tint
    drawWeatherScreen(ctx, m, this.weatherPts, w, h);

    // Event 1: Blood Moon Fog-of-War Crimson Darkness Circle (Host & Client!)
    const isBloodMoonNow = (this.activeEvent && this.activeEvent.type === 'bloodmoon')
      || (cEvView && cEvView.k === 'bloodmoon');
    if (isBloodMoonNow) {
      const px = p.x - camX, py = p.y - camY;
      const fog = ctx.createRadialGradient(px, py, 165, px, py, 360);
      fog.addColorStop(0, 'rgba(127, 29, 29, 0.04)');
      fog.addColorStop(0.65, 'rgba(69, 10, 10, 0.65)');
      fog.addColorStop(1, 'rgba(18, 4, 12, 0.94)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, w, h);
    }

    this.renderMinimap();
  },

  renderMinimap() {
    const mc = this.mCtx, m = this.currentMap;
    const sx = 144 / m.w, sy = 144 / m.h;
    mc.fillStyle = '#0d0a17'; mc.fillRect(0, 0, 144, 144);
    mc.fillStyle = m.ground; mc.fillRect(m.border * sx, m.border * sy, (m.w - m.border * 2) * sx, (m.h - m.border * 2) * sy);
    if (m.returnPortal) { mc.fillStyle = '#38bdf8'; mc.fillRect(m.returnPortal.x * sx - 3, m.returnPortal.y * sy - 3, 6, 6); }
    if (m.nextPortal) { mc.fillStyle = Account.isMapUnlocked(m.nextPortal.targetMapId) ? '#fbbf24' : '#ef4444'; mc.fillRect(m.nextPortal.x * sx - 3.5, m.nextPortal.y * sy - 3.5, 7, 7); }
    if (m.bossPos) { mc.fillStyle = '#ef4444'; mc.beginPath(); mc.arc(m.bossPos.x * sx, m.bossPos.y * sy, 4, 0, Math.PI * 2); mc.fill(); }
    if (this.monolith && !this.monolith.done) { mc.fillStyle = '#c084fc'; mc.fillRect(this.monolith.x * sx - 2.5, this.monolith.y * sy - 2.5, 5, 5); }
    if (this.devilShrine && !this.devilShrine.used) { mc.fillStyle = '#f43f5e'; mc.fillRect(this.devilShrine.x * sx - 2.5, this.devilShrine.y * sy - 2.5, 5, 5); }
    // On Endless Rift, show remaining monster dots on minimap so 100% wipeout is easy to track!
    if (m.isRift) {
      const mList = NetMgr.isClient() ? [...NetInterpolator.getRemoteEnemies().values()] : this.enemies;
      for (const e of mList) {
        mc.fillStyle = e.isBoss ? '#ef4444' : '#fb7185';
        mc.fillRect(e.x * sx - 2, e.y * sy - 2, e.isBoss ? 5 : 3.5, e.isBoss ? 5 : 3.5);
      }
    }
    for (const npc of this.mapNpcs) { mc.fillStyle = npc.color; mc.fillRect(npc.x * sx - 2.5, npc.y * sy - 2.5, 5, 5); }
    // Show Co-op teammates as bright cyan dots on minimap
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
