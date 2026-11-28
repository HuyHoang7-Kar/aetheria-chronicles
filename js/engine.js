/* ============================================================================
   MAIN GAME ENGINE — 12 HERO KITS, BOSS AI, TURRETS, COMBO FEVER & TOUCH JOYSTICK
   ============================================================================ */
const Game = {
  state: 'SELECT', // 'SELECT' | 'PLAYING' | 'MODAL' | 'DEAD'
  prevStateBeforeModal: 'SELECT',
  canvas: null, ctx: null, mini: null, mCtx: null, port: null, pCtx: null,
  autoAim: true, autoAtk: false,
  lastTime: 0, time: 0, hitstop: 0, shake: 0, saveTimer: 0, eventTimer: 38,
  camX: 4500, camY: 4500,

  p: null,
  enemies: [], summons: [], projs: [], eProjs: [], telegraphs: [],
  zones: [], loots: [], particles: [], floats: [], props: [], slashArcs: [], beams: [],
  shrineCds: {}, activeEvent: null, activeBoss: null,

  async init() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.mini = document.getElementById('minimap');
    this.mCtx = this.mini.getContext('2d');
    this.port = document.getElementById('hudPortrait');
    this.pCtx = this.port.getContext('2d');

    this.resize();
    buildBiomePatterns(this.ctx);
    window.addEventListener('resize', () => this.resize());
    this.bindInputs();
    this.bindDropZone();
    this.initTouchJoystick();

    Account.load();
    this.generateProps();
    UI.renderCharSelect();
    await SpriteMgr.init();

    this.lastTime = performance.now();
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
      const k = e.key.toLowerCase();
      Input.keys[k] = true;
      if (k === 'escape') {
        if (this.state === 'MODAL') UI.closeModal();
        else if (this.state === 'PLAYING') UI.openPause();
        return;
      }
      if (this.state !== 'PLAYING') return;
      if (k === ' ' || k === 'shift') { e.preventDefault(); this.tryDash(); }
      else if (k === 'q') this.castSkill('Q');
      else if (k === 'e') this.castSkill('E');
      else if (k === 'r') this.castSkill('R');
      else if (k === 'h') this.usePotion();
      else if (k === 'i' || k === 'b' || k === 'c') UI.openInventory(Account.activeHeroId);
      else if (k === 'p') UI.openShopModal();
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

    const showIfTouch = () => {
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860) {
        wrap.classList.remove('hidden');
      }
    };
    showIfTouch();
    window.addEventListener('touchstart', () => wrap.classList.remove('hidden'), { once: true });

    let activeTouchId = null;
    const maxR = 36;
    const updateKnob = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx, dy = clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      Input.joyX = d > 6 ? dx / maxR : 0;
      Input.joyY = d > 6 ? dy / maxR : 0;
    };
    const resetKnob = () => {
      activeTouchId = null;
      knob.style.transform = 'translate(0px, 0px)';
      Input.joyX = 0; Input.joyY = 0;
    };

    base.addEventListener('touchstart', e => {
      e.preventDefault();
      if (activeTouchId === null && e.changedTouches.length) {
        activeTouchId = e.changedTouches[0].identifier;
        updateKnob(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
    }, { passive: false });
    window.addEventListener('touchmove', e => {
      if (activeTouchId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier === activeTouchId) { updateKnob(t.clientX, t.clientY); break; }
      }
    }, { passive: true });
    window.addEventListener('touchend', e => {
      if (activeTouchId === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier === activeTouchId) { resetKnob(); break; }
      }
    });
    window.addEventListener('touchcancel', resetKnob);
  },

  bindDropZone() {
    const dz = document.getElementById('spriteDropZone');
    const scr = document.getElementById('charSelectScreen');
    ['dragenter', 'dragover'].forEach(ev => {
      scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('drop-active'); });
    });
    ['dragleave', 'drop'].forEach(ev => {
      scr.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('drop-active'); });
    });
    scr.addEventListener('drop', e => {
      if (e.dataTransfer && e.dataTransfer.files.length) SpriteMgr.handleFiles(e.dataTransfer.files, null);
    });
  },

  generateProps() {
    this.props = [];
    for (const b of BIOMES) {
      this.props.push({ x: b.wp.x, y: b.wp.y - 46, type: 'campfire' });
    }
    for (let i = 0; i < 270; i++) {
      const px = rand(250, WORLD_SIZE - 250), py = rand(250, WORLD_SIZE - 250);
      if (BIOMES.some(b => dist(px, py, b.wp.x, b.wp.y) < 300 || dist(px, py, b.bossPos.x, b.bossPos.y) < 280)) continue;
      const b = getBiomeAt(px, py);
      const type = b.id === 0 ? (i % 4 === 0 ? 'rock' : 'tree')
        : b.id === 1 ? (i % 2 === 0 ? 'tree' : 'mushroom')
        : b.id === 2 ? (i % 3 === 0 ? 'rock' : 'cactus')
        : b.id === 5 ? 'crystal' : 'rock';
      this.props.push({ x: px, y: py, type });
    }
  },

  syncBackToAccount() {
    if (!this.p) return;
    const hd = Account.heroes[this.p.id];
    if (!hd) return;
    hd.hp = Math.max(1, Math.round(this.p.hp));
    hd.x = this.p.x;
    hd.y = this.p.y;
    Account.save(false);
  },

  enterBattle(heroId) {
    SFX.init();
    if (this.p && this.p.id !== heroId) this.syncBackToAccount();
    Account.activeHeroId = heroId;
    const hd = Account.heroes[heroId];
    Account.computeHeroStats(heroId);
    if (hd.hp <= 0) hd.hp = hd.stats.maxHp;

    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.slashArcs = []; this.particles = []; this.beams = [];
    this.activeBoss = null;

    this.p = {
      id: heroId, x: hd.x || 4500, y: hd.y || 4500, r: 18,
      facing: 1, aimAngle: 0, moving: false,
      hp: hd.hp, shield: 0,
      atkCd: 0, swing: 0, dashCd: 0, dashT: 0, potCd: 0, iFrame: 0, hitFlash: 0,
      atkCount: 0, qiStacks: 0, qiTimer: 0,
      combo: 0, comboTimer: 0,
      cd: { Q: 0, E: 0, R: 0 },
      buffs: { atk: 0, crit: 0, ls: 0, spd: 0, whirl: 0, mist: 0, bulletTime: 0, bulletTick: 0, shrineAtk: 0, shrineSpd: 0 },
      ghosts: []
    };
    this.camX = this.p.x;
    this.camY = this.p.y;

    document.getElementById('charSelectScreen').classList.add('hidden');
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.remove('hidden');

    this.state = 'PLAYING';
    UI.syncHeroHUD();
    Account.save(false);
  },

  returnToSelect() {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (this.p) this.syncBackToAccount();
    this.enemies = []; this.summons = []; this.projs = []; this.eProjs = [];
    this.telegraphs = []; this.zones = []; this.beams = []; this.activeBoss = null;

    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('deathOverlay').classList.add('hidden');
    document.getElementById('combatHUD').classList.add('hidden');
    document.getElementById('charSelectScreen').classList.remove('hidden');

    this.state = 'SELECT';
    UI.renderCharSelect();
  },

  respawnAtCamp() {
    if (!this.p) return;
    const hd = Account.heroes[this.p.id];
    Account.computeHeroStats(this.p.id);
    this.p.hp = hd.stats.maxHp;
    this.p.shield = 0;
    this.p.x = 4500; this.p.y = 4500;
    this.camX = 4500; this.camY = 4500;
    this.p.iFrame = 1.6;
    this.p.combo = 0;
    this.enemies = []; this.eProjs = []; this.telegraphs = []; this.activeBoss = null;
    document.getElementById('deathOverlay').classList.add('hidden');
    this.state = 'PLAYING';
    UI.toast('🔥 Đã hồi sinh tại Lửa Trại Bình Minh!', 'text-amber-300');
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
    if (this.autoAim && this.enemies.length > 0) {
      let best = null, bd = 620;
      for (const e of this.enemies) {
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) return Math.atan2(best.y - p.y, best.x - p.x);
    }
    return Math.atan2(Input.wy - p.y, Input.wx - p.x);
  },

  tryDash() {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.dashCd > 0) return;
    p.dashCd = 1.8 * (1 - st.cdr / 100);
    p.dashT = 0.19; p.iFrame = 0.36;
    SFX.play('dash');
  },

  usePotion() {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.potCd > 0 || Account.potions <= 0 || p.hp >= st.maxHp) return;
    Account.potions--;
    p.potCd = 4.8;
    const heal = Math.round(st.maxHp * 0.48);
    this.healPlayer(heal);
    SFX.play('equip');
  },

  healPlayer(amt) {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (amt <= 0) return;
    const missing = Math.max(0, st.maxHp - p.hp);
    const actualHeal = Math.min(missing, amt);
    p.hp += actualHeal;
    // Vlad Passive: Excess healing converts into Blood Shield!
    if (p.id === 'vlad' && amt > missing) {
      p.shield = Math.min(st.maxHp * 0.6, p.shield + (amt - missing) * 0.85);
    }
    if (actualHeal >= 4) {
      this.floats.push({ x: p.x, y: p.y - 36, text: `+${fmt(actualHeal)} HP`, color: '#4ade80', size: 15, life: 0.78 });
    }
  },

  attack() {
    const p = this.p, hd = Account.heroes[p.id], st = hd.stats;
    const wep = hd.equip.weapon;
    const col = wep ? RARITIES[wep.rarity].color : getHeroDef(p.id).accent;
    const qiSpd = p.id === 'ryujin' ? (1 + p.qiStacks * 0.05) : 1;

    p.atkCd = 1 / (st.atkSpd * qiSpd * (p.buffs.shrineSpd > 0 ? 1.25 : 1));
    p.swing = 1.0;
    p.atkCount++;
    const aim = this.getAim();
    p.aimAngle = aim;
    p.facing = Math.cos(aim) >= 0 ? 1 : -1;

    // Inferno Runeblade Unique Passive: Every 3rd attack fires a piercing Molten Fire Wave!
    const hasInferno = wep && wep.uniqueEffect === 'inferno_wave';
    if (hasInferno && p.atkCount % 3 === 0) {
      SFX.play('skill');
      this.projs.push({
        x: p.x + Math.cos(aim) * 24, y: p.y + Math.sin(aim) * 24,
        vx: Math.cos(aim) * 640, vy: Math.sin(aim) * 640,
        r: 26, life: 0.65, mult: 2.0, pierce: 99, hits: new Set(),
        color: '#f97316', status: 'burn'
      });
    }

    if (st.ranged) {
      SFX.play('shoot');
      const vance4th = p.id === 'vance' && (p.atkCount % 4 === 0);
      const status = hasInferno ? 'burn' : p.id === 'freya' ? 'slow' : p.id === 'morwen' ? 'poison' : null;
      this.projs.push({
        x: p.x + Math.cos(aim) * 20, y: p.y + Math.sin(aim) * 20,
        vx: Math.cos(aim) * (vance4th ? 960 : 780), vy: Math.sin(aim) * (vance4th ? 960 : 780),
        r: vance4th ? 13 : 9, life: st.range / 760,
        mult: vance4th ? 1.35 : 1.0,
        pierce: vance4th ? 99 : (p.id === 'sylvan' ? 2 : 1),
        forceCrit: vance4th,
        hits: new Set(), color: vance4th ? '#fde047' : col, status
      });
    } else {
      SFX.play('swing');
      this.slashArcs.push({ x: p.x, y: p.y, angle: aim, r: st.range, life: 0.16, maxLife: 0.16, color: hasInferno ? '#fb923c' : col });
      const status = hasInferno ? 'burn' : p.id === 'morwen' ? 'poison' : p.id === 'freya' ? 'slow' : null;
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= st.range + e.r) {
          const da = Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - p.y, e.x - p.x) - aim), Math.cos(Math.atan2(e.y - p.y, e.x - p.x) - aim)));
          if (da < 1.2) {
            this.hitEnemy(e, 1.0, status);
            if (p.id === 'kael') this.healPlayer(st.maxHp * 0.015);
            if (p.id === 'ryujin') { p.qiStacks = Math.min(5, p.qiStacks + 1); p.qiTimer = 5.5; }
          }
        }
      }
    }
  },

  castSkill(k) {
    const p = this.p, def = getHeroDef(p.id), st = Account.heroes[p.id].stats;
    if (p.cd[k] > 0) return;
    p.cd[k] = def.skills[k].cd * (1 - st.cdr / 100);
    const aim = this.getAim();
    p.aimAngle = aim; p.facing = Math.cos(aim) >= 0 ? 1 : -1;
    SFX.play(p.id === 'freya' ? 'freeze' : 'skill');
    this.shake = Math.max(this.shake, k === 'R' ? 9 : 4);

    if (p.id === 'kael') {
      if (k === 'Q') {
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*690, vy: Math.sin(aim)*690, r: 28, life: 0.62, mult: 2.6, pierce: 99, hits: new Set(), color: '#fbbf24' });
      } else if (k === 'E') {
        p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.32);
        this.healPlayer(st.maxHp * 0.2);
        this.aoe(p.x, p.y, 175, 1.85, '#60a5fa', 'stun', 120);
      } else {
        const tx = p.x + Math.cos(aim) * 140, ty = p.y + Math.sin(aim) * 140;
        for (let i = 0; i < 5; i++) this.zones.push({ type: 'meteor', x: tx + rand(-115, 115), y: ty + rand(-115, 115), r: 88, t: 0, delay: 0.2 + i * 0.14, mult: 1.55, color: '#fde047', status: 'stun' });
      }
    } else if (p.id === 'vesper') {
      if (k === 'Q') {
        for (let i = -2; i <= 2; i++) {
          const a = aim + i * 0.15;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*820, vy: Math.sin(a)*820, r: 8, life: 0.55, mult: 1.65, pierce: 5, hits: new Set(), color: '#22d3ee' });
        }
      } else if (k === 'E') {
        this.aoe(p.x, p.y, 148, 2.2, '#22d3ee');
        p.x = clamp(p.x + Math.cos(aim) * 215, 100, WORLD_SIZE - 100);
        p.y = clamp(p.y + Math.sin(aim) * 215, 100, WORLD_SIZE - 100);
        p.iFrame = 1.0; p.buffs.crit = 4.0;
      } else {
        this.aoe(p.x, p.y, 235, 5.5, '#06b6d4');
        for (let i = 0; i < 6; i++) this.slashArcs.push({ x: p.x + rand(-40, 40), y: p.y + rand(-40, 40), angle: rand(0, 6.28), r: 175, life: 0.26, maxLife: 0.26, color: '#22d3ee' });
      }
    } else if (p.id === 'lyra') {
      const rs = 1.15;
      if (k === 'Q') {
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*490, vy: Math.sin(aim)*490, r: 15, life: 1.2, mult: 2.85, pierce: 1, hits: new Set(), color: '#c084fc', homing: true, explodeR: 135 * rs });
      } else if (k === 'E') {
        this.zones.push({ type: 'vortex', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 175 * rs, life: 3.5, tick: 0, mult: 0.68, color: '#a855f7' });
      } else {
        const tx = p.x + Math.cos(aim) * 160, ty = p.y + Math.sin(aim) * 160;
        for (let i = 0; i < 5; i++) this.zones.push({ type: 'meteor', x: tx + rand(-130, 130), y: ty + rand(-130, 130), r: 108 * rs, t: 0, delay: 0.22 + i * 0.16, mult: 1.85, color: '#f97316', status: 'burn' });
      }
    } else if (p.id === 'sylvan') {
      if (k === 'Q') {
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*1060, vy: Math.sin(aim)*1060, r: 14, life: 0.85, mult: 2.95, pierce: 99, hits: new Set(), color: '#4ade80' });
      } else if (k === 'E') {
        this.aoe(p.x, p.y, 165, 2.25, '#22c55e', 'stun');
        p.x = clamp(p.x - Math.cos(aim) * 180, 100, WORLD_SIZE - 100);
        p.y = clamp(p.y - Math.sin(aim) * 180, 100, WORLD_SIZE - 100);
        p.iFrame = 0.45;
      } else {
        this.zones.push({ type: 'rain', x: p.x + Math.cos(aim)*200, y: p.y + Math.sin(aim)*200, r: 190, life: 3.0, tick: 0, mult: 0.75, color: '#4ade80' });
      }
    } else if (p.id === 'morwen') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.35;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*470, vy: Math.sin(a)*470, r: 11, life: 1.5, mult: 1.55, pierce: 1, hits: new Set(), color: '#84cc16', homing: true, status: 'poison' });
        }
      } else if (k === 'E') {
        const count = this.summons.filter(s => !s.isTurret).length < 3 ? 3 : 2;
        for (let i = 0; i < count; i++) {
          if (this.summons.length >= 6) this.summons.shift();
          const a = (Math.PI * 2 / count) * i;
          this.summons.push({
            id: Math.random(), mType: 'skeleton', isAlly: true,
            x: p.x + Math.cos(a) * 55, y: p.y + Math.sin(a) * 55, r: 15,
            hp: Math.round(st.maxHp * 0.52), maxHp: Math.round(st.maxHp * 0.52),
            atk: Math.round(st.atk * 0.78), spd: 230, atkCd: 0, life: 20, hitFlash: 0
          });
        }
        UI.toast('🦴 Đã triệu hồi Đội Quân Xương đồng minh!', 'text-lime-300');
      } else {
        this.zones.push({ type: 'deathfield', x: p.x, y: p.y, r: 235, life: 4.5, tick: 0, mult: 0.78, color: '#84cc16' });
      }
    } else if (p.id === 'ragnar') {
      if (k === 'Q') {
        this.slashArcs.push({ x: p.x, y: p.y, angle: aim, r: 190, life: 0.22, maxLife: 0.22, color: '#f97316' });
        for (const e of [...this.enemies]) if (dist(p.x, p.y, e.x, e.y) <= 190 + e.r) this.hitEnemy(e, 2.75, 'bleed');
      } else if (k === 'E') {
        p.buffs.atk = 5.0; p.buffs.ls = 5.0;
        this.aoe(p.x, p.y, 180, 1.85, '#f97316', 'stun');
      } else {
        p.buffs.whirl = 2.6;
      }
    }
    /* ==================== 6 NEW HERO SKILL KITS ==================== */
    else if (p.id === 'freya') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.16;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*820, vy: Math.sin(a)*820, r: 12, life: 0.68, mult: 1.85, pierce: 6, hits: new Set(), color: '#38bdf8', status: 'slow' });
        }
      } else if (k === 'E') {
        p.shield = Math.min(st.maxHp, p.shield + st.maxHp * 0.30);
        this.aoe(p.x, p.y, 195, 2.1, '#7dd3fc', 'freeze');
      } else {
        this.zones.push({ type: 'blizzard', x: p.x + Math.cos(aim)*170, y: p.y + Math.sin(aim)*170, r: 215, life: 4.0, tick: 0, mult: 0.72, color: '#38bdf8' });
      }
    } else if (p.id === 'nova') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.32;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*540, vy: Math.sin(a)*540, r: 12, life: 1.35, mult: 1.75, pierce: 1, hits: new Set(), color: '#facc15', homing: true, explodeR: 105, status: 'burn' });
        }
      } else if (k === 'E') {
        const turrets = this.summons.filter(s => s.isTurret);
        if (turrets.length >= 3) {
          const oldIdx = this.summons.indexOf(turrets[0]);
          if (oldIdx >= 0) this.summons.splice(oldIdx, 1);
        }
        this.summons.push({
          id: Math.random(), isAlly: true, isTurret: true,
          x: p.x + Math.cos(aim) * 58, y: p.y + Math.sin(aim) * 58, r: 16,
          hp: Math.round(st.maxHp * 0.6), maxHp: Math.round(st.maxHp * 0.6),
          atk: Math.round(st.atk * 0.85), atkCd: 0.1, life: 20, aim: aim
        });
        UI.toast('🤖 Đã triển khai Tháp Pháo Laser tự động!', 'text-amber-300');
      } else {
        this.zones.push({ type: 'orbital', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 185, life: 2.6, tick: 0, mult: 1.05, color: '#22d3ee' });
      }
    } else if (p.id === 'vlad') {
      if (k === 'Q') {
        for (let i = 0; i < 4; i++) {
          const a = aim + (i - 1.5) * 0.24;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*560, vy: Math.sin(a)*560, r: 11, life: 1.25, mult: 1.65, pierce: 2, hits: new Set(), color: '#f43f5e', homing: true, status: 'bleed', drainHeal: true });
        }
      } else if (k === 'E') {
        p.buffs.mist = 1.4; p.iFrame = 1.45; p.buffs.spd = 1.6;
      } else {
        this.aoe(p.x, p.y, 260, 5.6, '#be123c', 'bleed');
        this.healPlayer(st.maxHp * 0.38);
      }
    } else if (p.id === 'ryujin') {
      if (k === 'Q') {
        p.qiStacks = Math.min(5, p.qiStacks + 1); p.qiTimer = 6;
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*720, vy: Math.sin(aim)*720, r: 30, life: 0.56, mult: 2.7, pierce: 99, hits: new Set(), color: '#fb923c', status: 'burn' });
      } else if (k === 'E') {
        p.iFrame = 0.55;
        const nx = clamp(p.x + Math.cos(aim) * 210, 100, WORLD_SIZE - 100);
        const ny = clamp(p.y + Math.sin(aim) * 210, 100, WORLD_SIZE - 100);
        p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.28 });
        p.x = nx; p.y = ny;
        this.aoe(p.x, p.y, 165, 2.5, '#f97316', 'stun');
      } else {
        p.qiStacks = 5; p.qiTimer = 8;
        for (let i = 0; i < 3; i++) {
          this.zones.push({ type: 'meteor', x: p.x, y: p.y, r: 150 + i * 55, t: 0, delay: 0.1 + i * 0.22, mult: 2.1, color: '#fb923c', status: 'burn' });
        }
      }
    } else if (p.id === 'vance') {
      if (k === 'Q') {
        SFX.play('shoot');
        for (let i = 0; i < 6; i++) {
          const a = aim + (i - 2.5) * 0.11;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*920, vy: Math.sin(a)*920, r: 7.5, life: 0.58, mult: 1.4, pierce: 2, hits: new Set(), color: '#fbbf24' });
        }
      } else if (k === 'E') {
        const bx = p.x, by = p.y;
        p.x = clamp(p.x - Math.cos(aim) * 175, 100, WORLD_SIZE - 100);
        p.y = clamp(p.y - Math.sin(aim) * 175, 100, WORLD_SIZE - 100);
        p.iFrame = 0.5;
        this.zones.push({ type: 'meteor', x: bx + rand(-35, 35), y: by + rand(-35, 35), r: 120, t: 0, delay: 0.38, mult: 1.65, color: '#f59e0b', status: 'stun' });
        this.zones.push({ type: 'meteor', x: bx + rand(-35, 35), y: by + rand(-35, 35), r: 120, t: 0, delay: 0.52, mult: 1.65, color: '#ef4444', status: 'burn' });
      } else {
        p.buffs.bulletTime = 2.4; p.buffs.bulletTick = 0;
      }
    } else if (p.id === 'nyx') {
      if (k === 'Q') {
        for (let i = -1; i <= 1; i++) {
          const a = aim + i * 0.3;
          this.projs.push({ x: p.x, y: p.y, vx: Math.cos(a)*540, vy: Math.sin(a)*540, r: 12, life: 1.35, mult: 1.85, pierce: 1, hits: new Set(), color: '#c084fc', homing: true });
        }
      } else if (k === 'E') {
        this.aoe(p.x, p.y, 155, 2.5, '#a855f7');
        p.x = clamp(p.x + Math.cos(aim) * 240, 100, WORLD_SIZE - 100);
        p.y = clamp(p.y + Math.sin(aim) * 240, 100, WORLD_SIZE - 100);
        p.iFrame = 0.55;
        this.aoe(p.x, p.y, 155, 2.5, '#e879f9');
      } else {
        this.zones.push({ type: 'blackhole', x: p.x + Math.cos(aim)*180, y: p.y + Math.sin(aim)*180, r: 220, life: 3.2, tick: 0, mult: 0.55, color: '#9333ea' });
      }
    }
  },

  aoe(x, y, r, mult, color, status = null, knockback = 0) {
    this.slashArcs.push({ x, y, angle: 0, r, life: 0.28, maxLife: 0.28, color, full: true });
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(70, r * 2);
      this.particles.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, life: 0.36, maxLife: 0.36, color, size: rand(4, 7) });
    }
    for (const e of [...this.enemies]) {
      if (dist(x, y, e.x, e.y) <= r + e.r) {
        this.hitEnemy(e, mult, status);
        if (knockback > 0 && !e.isBoss) {
          const ka = Math.atan2(e.y - y, e.x - x);
          e.x += Math.cos(ka) * knockback; e.y += Math.sin(ka) * knockback;
        }
      }
    }
  },

  hitEnemy(e, mult, status = null, flatAtk = null, forceCrit = false) {
    if (!e || e.hp <= 0) return;
    const p = this.p, st = Account.heroes[p.id].stats;

    // Hero passives & Fever combo boost
    const ragnarMissing = p.id === 'ragnar' ? (1 - p.hp / st.maxHp) : 0;
    const ryujinBoost = p.id === 'ryujin' ? (p.qiStacks * 0.07) : 0;
    const feverBoost = p.combo >= 25 ? 0.15 : 0;
    const freyaFrozenBonus = (p.id === 'freya' && e.freeze > 0) ? 1.35 : 1.0;

    let atk = (flatAtk ?? st.atk)
      * (1 + ragnarMissing * 0.6 + ryujinBoost + feverBoost)
      * (p.buffs.atk > 0 ? 1.35 : 1)
      * (p.buffs.shrineAtk > 0 ? 1.3 : 1);

    const critChance = st.crit + (p.buffs.crit > 0 ? 45 : 0);
    const isCrit = forceCrit || (Math.random() * 100 < critChance);
    let dmg = atk * mult * freyaFrozenBonus * rand(0.92, 1.08);
    if (isCrit) { dmg *= (st.critDmg / 100); this.hitstop = 0.018; }

    // Nyx Passive: 25% Armor Penetration
    const effDef = p.id === 'nyx' ? e.def * 0.75 : e.def;
    dmg = Math.max(1, Math.round(dmg * (100 / (100 + effDef))));

    e.hp -= dmg; e.hitFlash = 0.1;

    // Status Effects
    if (status === 'poison') { e.poison = 4.0; e.poisonDmg = Math.max(4, Math.round(st.atk * 0.35)); }
    else if (status === 'bleed') { e.bleed = 4.0; e.bleedDmg = Math.max(5, Math.round(st.atk * 0.42)); }
    else if (status === 'burn') { e.burn = 4.0; e.burnDmg = Math.max(6, Math.round(st.atk * 0.46)); }
    else if (status === 'stun') { e.stun = Math.max(e.stun || 0, e.isBoss ? 0.7 : 1.8); }
    else if (status === 'freeze') { e.freeze = Math.max(e.freeze || 0, e.isBoss ? 1.1 : 2.4); }
    else if (status === 'slow') { e.slow = Math.max(e.slow || 0, 2.5); }

    // Combo Counter + Quest tracker
    p.combo++;
    p.comboTimer = 3.2;
    if (p.combo > Account.progress.maxCombo) Account.progress.maxCombo = p.combo;

    SFX.play(isCrit ? 'crit' : 'hit');
    this.floats.push({
      x: e.x + rand(-12, 12), y: e.y - 26,
      text: fmt(dmg) + (isCrit ? '!' : ''),
      color: isCrit ? '#fde047' : (status === 'burn' ? '#fb923c' : status === 'freeze' ? '#7dd3fc' : '#ffffff'),
      size: isCrit ? 19 : 14, life: 0.72
    });

    const totalLs = st.lifesteal + (p.buffs.ls > 0 ? 18 : 0) + ragnarMissing * 22;
    if (totalLs > 0) this.healPlayer(dmg * (totalLs / 100));

    if (e.hp <= 0) this.killEnemy(e);
  },

  killEnemy(e) {
    const idx = this.enemies.indexOf(e);
    if (idx < 0) return;
    this.enemies.splice(idx, 1);
    const p = this.p, hd = Account.heroes[p.id];
    const wtM = 1 + (Account.worldTier - 1) * 0.42;

    Account.progress.kills++;
    if (p.id === 'vesper') p.buffs.spd = 2.0;

    Account.gold += Math.round((13 + e.level * 3.4) * (e.isBoss ? 20 : e.isElite ? 4 : 1) * wtM);
    Account.essence += Math.round((2 + e.level * 0.48) * (e.isBoss ? 18 : e.isElite ? 3 : 1) * wtM);
    if (Math.random() < (e.isBoss ? 1 : 0.08)) Account.potions = Math.min(20, Account.potions + 1);

    this.gainExp(hd, Math.round((24 + e.level * 6.8) * (e.isBoss ? 18 : e.isElite ? 3.5 : 1) * wtM));

    const evBoost = (this.activeEvent && this.activeEvent.type === 'bloodmoon') ? 2.5 : 1;
    const drops = e.isBoss ? 3 : e.isGoblin ? 4 : 1;
    for (let i = 0; i < drops; i++) {
      if (Math.random() < (e.isBoss ? 1 : e.isElite ? 0.72 : e.isGoblin ? 1 : 0.24) * evBoost) {
        const it = LootSys.generate(e.level, null, e.isBoss ? 3 : e.isElite ? 1 : 0, (Account.worldTier - 1) * 28);
        this.loots.push({ x: e.x + rand(-30, 30), y: e.y + rand(-30, 30), item: it, life: 75 });
        SFX.play('loot', it.rarity);
      }
    }

    if (e.isBoss) {
      this.activeBoss = null;
      Account.progress.bossKills++;
      if (e.biomeId === 1) Account.progress.treantKills++;
      if (e.biomeId === 4) {
        Account.progress.magmaKills++;
        // Signature Boss Drop: Hỏa Ngục Đại Kiếm!
        if (Math.random() < 0.65) {
          const blade = LootSys.createUnique('inferno_blade', e.level);
          this.loots.push({ x: e.x, y: e.y, item: blade, life: 120 });
          UI.toast('🔥 Ma Vương Dung Nham đánh rơi HỎA NGỤC ĐẠI KIẾM!', 'text-orange-400');
        }
      }
      UI.toast(`🏆 Đã tiêu diệt BOSS ${e.name}!`, 'text-amber-300');
      if (e.biomeId === 5 && Account.worldTier === Account.maxWorldTier && Account.maxWorldTier < 10) {
        Account.maxWorldTier++;
        UI.toast(`🌌 MỞ KHÓA CẤP THẾ GIỚI ${Account.maxWorldTier}!`, 'text-fuchsia-300');
      }
    }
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
      SFX.play('lvl');
      this.floats.push({ x: this.p.x, y: this.p.y - 42, text: `LÊN CẤP ${hd.level}!`, color: '#fde047', size: 22, life: 1.15 });
    }
  },

  hitPlayer(raw) {
    const p = this.p, st = Account.heroes[p.id].stats;
    if (p.iFrame > 0 || BIOMES.some(b => dist(p.x, p.y, b.wp.x, b.wp.y) < 260)) return;
    let dmg = Math.max(1, Math.round(raw * (100 / (100 + st.def * 1.45)) * (p.id === 'kael' ? 0.88 : 1)));
    if (p.shield > 0) { const ab = Math.min(p.shield, dmg); p.shield -= ab; dmg -= ab; }
    if (dmg > 0) {
      p.hp -= dmg; p.hitFlash = 0.14; this.shake = Math.max(this.shake, 6);
      this.floats.push({ x: p.x, y: p.y - 30, text: '-' + fmt(dmg), color: '#f87171', size: 16, life: 0.72 });
    }
    if (p.hp <= 0) {
      p.hp = 0;
      Input.keys = {}; Input.atk = false;
      this.state = 'DEAD';
      document.getElementById('deathOverlay').classList.remove('hidden');
      Account.save(false);
    }
  },

  spawnLoop() {
    const p = this.p, b = getBiomeAt(p.x, p.y);
    if (BIOMES.some(bm => dist(p.x, p.y, bm.wp.x, bm.wp.y) < 310)) return;

    if (!this.activeBoss && dist(p.x, p.y, b.bossPos.x, b.bossPos.y) < 520) {
      if (!this.enemies.find(e => e.isBoss && e.biomeId === b.id)) {
        const wtM = Math.pow(1.48, Account.worldTier - 1), lv = b.lvMax + (Account.worldTier - 1) * 18;
        const hp = Math.round((1650 + lv * 185) * wtM);
        const boss = {
          id: Math.random(), name: b.bossName, mType: b.bossType, bossSprite: b.bossSprite || null, biomeId: b.id,
          x: b.bossPos.x, y: b.bossPos.y, r: 52, level: lv, hp, maxHp: hp,
          atk: Math.round((22 + lv * 3.5) * wtM), def: Math.round(lv * 2),
          spd: 92, isBoss: true, phase: 1, atkCd: 1.6, pat: 0, hitFlash: 0, stun: 0, freeze: 0, slow: 0
        };
        this.enemies.push(boss); this.activeBoss = boss;
        SFX.play('boss');
        UI.toast(`☠️ BOSS XUẤT HIỆN: ${boss.name} (Lv.${lv})!`, 'text-rose-400');
      }
    }

    if (this.enemies.length >= 22) return;
    const a = rand(0, Math.PI * 2), d = rand(450, 740);
    const ex = clamp(p.x + Math.cos(a)*d, 150, WORLD_SIZE - 150), ey = clamp(p.y + Math.sin(a)*d, 150, WORLD_SIZE - 150);
    if (BIOMES.some(bm => dist(ex, ey, bm.wp.x, bm.wp.y) < 340)) return;
    const eb = getBiomeAt(ex, ey), wtM = Math.pow(1.42, Account.worldTier - 1);
    const lv = randInt(eb.lvMin, eb.lvMax) + (Account.worldTier - 1) * 15;
    const isElite = Math.random() < (this.activeEvent && this.activeEvent.type === 'rift' ? 0.45 : 0.16);
    const hp = Math.round((48 + lv * 18) * (isElite ? 3.3 : 1) * wtM);
    this.enemies.push({
      id: Math.random(), mType: eb.mobTypes[randInt(0, eb.mobTypes.length - 1)],
      biomeId: eb.id, x: ex, y: ey, r: isElite ? 22 : 16, level: lv, hp, maxHp: hp,
      atk: Math.round((8 + lv * 2.1) * (isElite ? 1.5 : 1) * wtM), def: Math.round(lv * 1.1),
      spd: rand(86, 122), isElite, isBoss: false, atkCd: rand(1.4, 2.5), hitFlash: 0, stun: 0, freeze: 0, slow: 0
    });
  },

  triggerEvent() {
    const p = this.p, types = ['bloodmoon', 'goblin', 'rift'];
    const type = types[randInt(0, 2)];
    if (type === 'bloodmoon') {
      this.activeEvent = { type, title: '🩸 HUYẾT NGUYỆT TRỖI DẬY', desc: 'Tỉ lệ rơi trang bị hiếm x2.5!', timer: 32 };
    } else if (type === 'goblin') {
      const gx = clamp(p.x + rand(-280, 280), 200, WORLD_SIZE - 200), gy = clamp(p.y + rand(-280, 280), 200, WORLD_SIZE - 200);
      const lv = Account.heroes[p.id].level;
      this.enemies.push({ id: Math.random(), mType: 'voidknight', isGoblin: true, biomeId: 0, x: gx, y: gy, r: 17, level: lv, hp: 180 + lv * 45, maxHp: 180 + lv * 45, atk: 5, def: 5, spd: 200, atkCd: 99, hitFlash: 0, stun: 0, freeze: 0, slow: 0 });
      this.activeEvent = { type, title: '💰 YÊU TINH KHO BÁU', desc: 'Bắt Yêu Tinh Vàng để nhận ngay 4 trang bị!', timer: 26 };
    } else {
      this.activeEvent = { type, title: '🌀 CỔNG HƯ KHÔNG', desc: 'Quái tinh anh xuất hiện dày đặc!', timer: 30 };
    }
    UI.toast(`${this.activeEvent.title} — ${this.activeEvent.desc}`, 'text-fuchsia-300');
  },

  masterLoop(now) {
    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.time += rawDt;

    if (this.state === 'SELECT') {
      UI.animateSelectCanvases(this.time);
    } else if (this.state === 'MODAL') {
      if (this.p && this.prevStateBeforeModal === 'PLAYING') this.renderWorld();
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
    const p = this.p, hd = Account.heroes[p.id], st = hd.stats;
    this.saveTimer += dt;
    if (this.saveTimer >= 15) { this.saveTimer = 0; this.syncBackToAccount(); }

    if (this.activeEvent) { this.activeEvent.timer -= dt; if (this.activeEvent.timer <= 0) this.activeEvent = null; }
    else { this.eventTimer -= dt; if (this.eventTimer <= 0) { this.eventTimer = 65; this.triggerEvent(); } }

    p.atkCd = Math.max(0, p.atkCd - dt); p.swing = Math.max(0, p.swing - dt * 5);
    p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
    p.potCd = Math.max(0, p.potCd - dt); p.iFrame = Math.max(0, p.iFrame - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.qiTimer > 0) { p.qiTimer -= dt; if (p.qiTimer <= 0) p.qiStacks = 0; }
    if (p.comboTimer > 0) { p.comboTimer -= dt; if (p.comboTimer <= 0) p.combo = 0; }
    for (const k of ['Q', 'E', 'R']) p.cd[k] = Math.max(0, p.cd[k] - dt);
    for (const bk in p.buffs) p.buffs[bk] = Math.max(0, p.buffs[bk] - dt);

    // Ragnar Whirlwind tick
    if (p.buffs.whirl > 0 && Math.floor(this.time * 12) !== Math.floor((this.time - dt) * 12)) {
      this.aoe(p.x, p.y, 150, 0.74, '#f97316');
    }
    // Vlad Crimson Mist drain tick
    if (p.buffs.mist > 0 && Math.floor(this.time * 8) !== Math.floor((this.time - dt) * 8)) {
      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 95 + e.r) {
          this.hitEnemy(e, 0.65, 'bleed');
          this.healPlayer(st.maxHp * 0.04);
        }
      }
    }
    // Vance Bullet-Time R barrage
    if (p.buffs.bulletTime > 0) {
      p.buffs.bulletTick -= dt;
      if (p.buffs.bulletTick <= 0) {
        p.buffs.bulletTick = 0.13;
        const aim = this.getAim() + rand(-0.22, 0.22);
        SFX.play('shoot');
        this.projs.push({ x: p.x, y: p.y, vx: Math.cos(aim)*900, vy: Math.sin(aim)*900, r: 9, life: 1.0, mult: 0.95, pierce: 1, hits: new Set(), color: '#fbbf24', homing: true });
      }
    }

    // Camp Healing & Shrine Buffs
    for (const b of BIOMES) {
      if (dist(p.x, p.y, b.wp.x, b.wp.y) < 260 && p.hp < st.maxHp) {
        p.hp = Math.min(st.maxHp, p.hp + st.maxHp * 0.3 * dt);
      }
      this.shrineCds[b.id] = Math.max(0, (this.shrineCds[b.id] || 0) - dt);
      if (this.shrineCds[b.id] <= 0 && dist(p.x, p.y, b.shrine.x, b.shrine.y) < 42) {
        this.shrineCds[b.id] = 45;
        p.buffs.shrineAtk = 30; p.buffs.shrineSpd = 30;
        SFX.play('lvl');
        UI.toast('⛩️ Đền Thờ Ban Phước: +30% ATK & +25% Tốc Đánh (30s)!', 'text-amber-300');
      }
    }

    // Movement (Keyboard + Virtual Touch Joystick!)
    let mx = Input.joyX, my = Input.joyY;
    if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
    if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
    if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
    if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
    p.moving = (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05);
    if (p.moving) {
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
      if (Math.abs(mx) > 0.05) p.facing = mx > 0 ? 1 : -1;
      const feverSpd = p.combo >= 25 ? 1.1 : 1;
      const spd = st.spd * feverSpd * (p.dashT > 0 ? 3.1 : 1) * (p.buffs.spd > 0 ? 1.28 : 1);
      if (p.dashT > 0) p.ghosts.push({ x: p.x, y: p.y, facing: p.facing, life: 0.22 });
      p.x = clamp(p.x + mx * spd * dt, 90, WORLD_SIZE - 90);
      p.y = clamp(p.y + my * spd * dt, 90, WORLD_SIZE - 90);
      if (Math.random() < dt * 9) this.particles.push({ x: p.x, y: p.y + 18, vx: rand(-20, 20), vy: rand(-12, 6), life: 0.24, maxLife: 0.24, color: '#e2e8f0', size: 3.5 });
    }
    p.ghosts.forEach(g => g.life -= dt); p.ghosts = p.ghosts.filter(g => g.life > 0);

    // Smooth camera lerp
    this.camX += (p.x - this.camX) * Math.min(1, dt * 10);
    this.camY += (p.y - this.camY) * Math.min(1, dt * 10);
    Input.wx = this.camX + (Input.mx - window.innerWidth / 2);
    Input.wy = this.camY + (Input.my - window.innerHeight / 2);

    const hasTargetNearby = this.autoAtk && this.enemies.some(e => dist(p.x, p.y, e.x, e.y) < Math.max(st.range + 70, 500));
    if ((Input.atk || Input.keys['j'] || hasTargetNearby) && p.atkCd <= 0) this.attack();

    // Allied Summons (Morwen's Skeletons + Nova's Laser Auto-Turrets!)
    for (let i = this.summons.length - 1; i >= 0; i--) {
      const sm = this.summons[i];
      sm.life -= dt; sm.atkCd = Math.max(0, sm.atkCd - dt);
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
        if (tgt) {
          const a = Math.atan2(tgt.y - sm.y, tgt.x - sm.x);
          if (bd > sm.r + tgt.r + 6) { sm.x += Math.cos(a) * sm.spd * dt; sm.y += Math.sin(a) * sm.spd * dt; }
          else if (sm.atkCd <= 0) {
            sm.atkCd = 0.85;
            this.hitEnemy(tgt, 1.0, 'poison', sm.atk);
            this.slashArcs.push({ x: sm.x, y: sm.y, angle: a, r: 42, life: 0.14, maxLife: 0.14, color: '#84cc16' });
          }
        } else if (dist(sm.x, sm.y, p.x, p.y) > 95) {
          const a = Math.atan2(p.y - sm.y, p.x - sm.x);
          sm.x += Math.cos(a) * sm.spd * dt; sm.y += Math.sin(a) * sm.spd * dt;
        }
      }
    }

    // Active Ground Zones
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (z.type === 'meteor') {
        z.t += dt;
        if (z.t >= z.delay) {
          this.aoe(z.x, z.y, z.r, z.mult, z.color, z.status || 'stun');
          this.shake = Math.max(this.shake, 7);
          this.zones.splice(i, 1);
        }
      } else {
        z.life -= dt; z.tick -= dt;
        if (z.type === 'vortex' || z.type === 'blackhole') {
          for (const e of this.enemies) {
            const d = dist(e.x, e.y, z.x, z.y);
            if (d < z.r && d > 12 && !e.isBoss) {
              const a = Math.atan2(z.y - e.y, z.x - e.x);
              const pull = z.type === 'blackhole' ? 215 : 170;
              e.x += Math.cos(a) * pull * dt; e.y += Math.sin(a) * pull * dt;
            }
          }
        }
        if (z.tick <= 0) {
          z.tick = z.type === 'orbital' ? 0.34 : 0.42;
          const stType = z.type === 'deathfield' ? 'poison' : z.type === 'blizzard' ? 'freeze' : z.type === 'orbital' ? 'burn' : null;
          for (const e of [...this.enemies]) {
            if (dist(e.x, e.y, z.x, z.y) <= z.r + e.r) {
              this.hitEnemy(e, z.mult, stType);
              if (z.type === 'deathfield') this.healPlayer(st.maxHp * 0.015);
            }
          }
        }
        if (z.life <= 0) {
          if (z.type === 'blackhole') {
            this.aoe(z.x, z.y, z.r * 1.15, 3.8, '#e879f9', 'stun');
            this.shake = Math.max(this.shake, 11);
          }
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
          const sp = Math.hypot(pr.vx, pr.vy);
          const a = Math.atan2(best.y - pr.y, best.x - pr.x);
          pr.vx += (Math.cos(a) * sp - pr.vx) * 6.5 * dt;
          pr.vy += (Math.sin(a) * sp - pr.vy) * 6.5 * dt;
        }
      }
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      if (pr.life <= 0) { this.projs.splice(i, 1); continue; }
      for (const e of [...this.enemies]) {
        if (!pr.hits.has(e.id) && dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
          pr.hits.add(e.id);
          if (pr.explodeR) this.aoe(pr.x, pr.y, pr.explodeR, pr.mult, pr.color, pr.status || null);
          else {
            this.hitEnemy(e, pr.mult, pr.status || null, null, !!pr.forceCrit);
            if (pr.drainHeal) this.healPlayer(st.maxHp * 0.045);
          }
          if (--pr.pierce <= 0) { pr.life = 0; break; }
        }
      }
    }

    // Enemy Projectiles & Telegraphs
    for (let i = this.eProjs.length - 1; i >= 0; i--) {
      const ep = this.eProjs[i]; ep.x += ep.vx * dt; ep.y += ep.vy * dt; ep.life -= dt;
      if (ep.life <= 0) { this.eProjs.splice(i, 1); continue; }
      if (dist(ep.x, ep.y, p.x, p.y) < ep.r + p.r - 3) { this.hitPlayer(ep.dmg); this.eProjs.splice(i, 1); }
    }
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i]; tg.t += dt;
      if (tg.t >= tg.dur) {
        if (dist(p.x, p.y, tg.x, tg.y) < tg.r + p.r) this.hitPlayer(tg.dmg);
        this.telegraphs.splice(i, 1);
      }
    }

    // Enemies AI + Status Effects
    this.spawnLoop();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (!e.isBoss && d > 1350) { this.enemies.splice(i, 1); continue; }
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.slow = Math.max(0, (e.slow || 0) - dt);

      if (e.poison > 0) { e.poison -= dt; e.hp -= (e.poisonDmg || 4) * dt; if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.bleed > 0)  { e.bleed -= dt;  e.hp -= (e.bleedDmg || 5) * dt;  if (e.hp <= 0) { this.killEnemy(e); continue; } }
      if (e.burn > 0)   { e.burn -= dt;   e.hp -= (e.burnDmg || 6) * dt;   if (e.hp <= 0) { this.killEnemy(e); continue; } }

      if (e.freeze > 0) { e.freeze -= dt; continue; }
      if (e.stun > 0)   { e.stun -= dt;   continue; }

      const slowMult = e.slow > 0 ? 0.55 : 1.0;
      const a = Math.atan2(p.y - e.y, p.x - e.x);
      if (e.isGoblin) {
        e.x = clamp(e.x - Math.cos(a)*e.spd*slowMult*dt, 100, WORLD_SIZE - 100);
        e.y = clamp(e.y - Math.sin(a)*e.spd*slowMult*dt, 100, WORLD_SIZE - 100);
      } else if (d > e.r + p.r + 4) {
        e.x += Math.cos(a)*e.spd*slowMult*dt;
        e.y += Math.sin(a)*e.spd*slowMult*dt;
      }
      if (d < e.r + p.r + 4 && !e.isGoblin) this.hitPlayer(e.atk * dt * 2.2);

      e.atkCd -= dt * slowMult;
      if (e.atkCd <= 0 && d < 660) {
        if (e.isBoss) {
          e.phase = e.hp / e.maxHp < 0.5 ? 2 : 1;
          e.atkCd = e.phase === 2 ? 1.25 : 1.75;
          e.pat = (e.pat + 1) % 3;
          if (e.pat === 0) {
            const cnt = e.phase === 2 ? 14 : 9;
            const bCol = e.bossSprite === 'treant' ? '#4ade80' : '#fb923c';
            for (let k = 0; k < cnt; k++) {
              const ba = (Math.PI * 2 / cnt) * k + this.time;
              this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(ba)*235, vy: Math.sin(ba)*235, r: 8.5, life: 3, dmg: e.atk, color: bCol });
            }
          } else if (e.pat === 1) {
            for (let k = 0; k < e.phase + 2; k++) {
              this.telegraphs.push({ x: p.x + rand(-110, 110), y: p.y + rand(-110, 110), r: 72, t: 0, dur: 1.0, dmg: e.atk * 1.5 });
            }
          } else {
            for (let k = -2; k <= 2; k++) {
              this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(a + k*0.18)*310, vy: Math.sin(a + k*0.18)*310, r: 8, life: 2.4, dmg: e.atk, color: '#f43f5e' });
            }
          }
        } else if (e.isElite || e.mType === 'bat') {
          e.atkCd = 2.4;
          if (e.isElite) this.telegraphs.push({ x: p.x, y: p.y, r: 54, t: 0, dur: 1.0, dmg: e.atk * 1.4 });
          else this.eProjs.push({ x: e.x, y: e.y, vx: Math.cos(a)*265, vy: Math.sin(a)*265, r: 6, life: 2.2, dmg: e.atk, color: '#c084fc' });
        }
      }
    }

    // Loot Magnet + Auto-Pickup
    for (let i = this.loots.length - 1; i >= 0; i--) {
      const l = this.loots[i]; l.life -= dt;
      if (l.life <= 0) { this.loots.splice(i, 1); continue; }
      const ld = dist(p.x, p.y, l.x, l.y);
      if (ld < 145 && Account.bag.length < 60) {
        const la = Math.atan2(p.y - l.y, p.x - l.x);
        l.x += Math.cos(la) * 320 * dt;
        l.y += Math.sin(la) * 320 * dt;
      }
      if (ld < 48 && Account.bag.length < 60) {
        Account.bag.push(l.item);
        this.floats.push({ x: p.x, y: p.y - 34, text: `+ ${l.item.name}`, color: RARITIES[l.item.rarity].color, size: 14, life: 0.95 });
        this.loots.splice(i, 1);
      }
    }

    this.particles.forEach(pt => { pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.life -= dt; });
    this.particles = this.particles.filter(pt => pt.life > 0);
    this.floats.forEach(fl => { fl.y -= 42*dt; fl.life -= dt; });
    this.floats = this.floats.filter(fl => fl.life > 0);
    this.slashArcs.forEach(sa => sa.life -= dt);
    this.slashArcs = this.slashArcs.filter(sa => sa.life > 0);
    this.beams.forEach(bm => bm.life -= dt);
    this.beams = this.beams.filter(bm => bm.life > 0);
    this.shake = Math.max(0, this.shake - dt * 24);

    UI.updateHUD();
  },

  renderWorld() {
    const ctx = this.ctx, w = window.innerWidth, h = window.innerHeight, p = this.p;
    if (!p) return;
    const biome = getBiomeAt(p.x, p.y);
    const camX = this.camX - w / 2 + (Math.random() - 0.5) * this.shake;
    const camY = this.camY - h / 2 + (Math.random() - 0.5) * this.shake;

    ctx.save();
    ctx.translate(-camX, -camY);

    ctx.fillStyle = BiomePatterns[biome.id] || biome.ground;
    ctx.fillRect(camX - 50, camY - 50, w + 100, h + 100);

    // Waypoint Safe Zones, Boss Arenas & Shrines
    for (const b of BIOMES) {
      if (dist(p.x, p.y, b.wp.x, b.wp.y) < 1050) {
        ctx.beginPath(); ctx.arc(b.wp.x, b.wp.y, 260, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.08)'; ctx.fill();
        ctx.strokeStyle = '#fde04788'; ctx.lineWidth = 2.5; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#38bdf844'; ctx.beginPath(); ctx.arc(b.wp.x, b.wp.y, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Nunito'; ctx.textAlign = 'center';
        ctx.fillText(`🌀 Trại ${b.name}`, b.wp.x, b.wp.y - 32);
      }
      if (dist(p.x, p.y, b.bossPos.x, b.bossPos.y) < 950) {
        ctx.beginPath(); ctx.arc(b.bossPos.x, b.bossPos.y, 230, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 12px Nunito'; ctx.textAlign = 'center';
        ctx.fillText(`☠️ Sào Huyệt ${b.bossName}`, b.bossPos.x, b.bossPos.y - 238);
      }
      if (dist(p.x, p.y, b.shrine.x, b.shrine.y) < 900) {
        const ready = (this.shrineCds[b.id] || 0) <= 0;
        ctx.fillStyle = ready ? 'rgba(251,191,36,0.28)' : 'rgba(100,116,139,0.2)';
        ctx.beginPath(); ctx.arc(b.shrine.x, b.shrine.y, 26, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = ready ? '#fbbf24' : '#64748b'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Nunito'; ctx.textAlign = 'center';
        ctx.fillText(ready ? '⛩️ Đền Phước Lành' : `⛩️ ${Math.ceil(this.shrineCds[b.id])}s`, b.shrine.x, b.shrine.y - 30);
      }
    }

    // Active Ground Zones
    for (const z of this.zones) {
      ctx.save();
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fillStyle = z.color + '28'; ctx.fill();
      ctx.strokeStyle = z.color; ctx.lineWidth = 3; ctx.stroke();
      if (z.type === 'meteor') {
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r * clamp(z.t / z.delay, 0, 1), 0, Math.PI * 2);
        ctx.fillStyle = z.color + '55'; ctx.fill();
      } else if (z.type === 'orbital') {
        ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
        ctx.fillRect(z.x - z.r * 0.35, z.y - 700, z.r * 0.7, 700);
      } else if (z.type === 'blackhole') {
        ctx.fillStyle = '#090514';
        ctx.beginPath(); ctx.arc(z.x, z.y, 34 + Math.sin(this.time * 12) * 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Enemy Telegraphs
    for (const tg of this.telegraphs) {
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239,68,68,0.18)'; ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * (tg.t / tg.dur), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239,68,68,0.42)'; ctx.fill();
    }

    // Loot Drops with Rarity Beams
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

    // Y-Sorted Entities
    const hd = Account.heroes[p.id];
    const wep = hd.equip.weapon;
    const renderList = [];
    for (const pr of this.props) if (dist(p.x, p.y, pr.x, pr.y) < 920) renderList.push({ y: pr.y, fn: () => drawProp(ctx, pr, this.time) });
    for (const sm of this.summons) renderList.push({ y: sm.y, fn: () => drawMonster(ctx, sm, this.time) });
    for (const e of this.enemies) renderList.push({ y: e.y, fn: () => drawMonster(ctx, e, this.time) });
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
          iFrame: p.iFrame, hitFlash: p.hitFlash, showWeapon: true,
          fever: p.combo >= 25, mist: p.buffs.mist > 0
        });
      }
    });
    renderList.sort((a, b) => a.y - b.y);
    for (const r of renderList) r.fn();

    // Boss Compass Arrow around Player
    const bossDist = dist(p.x, p.y, biome.bossPos.x, biome.bossPos.y);
    if (bossDist > 260 && bossDist < 1850) {
      const ba = Math.atan2(biome.bossPos.y - p.y, biome.bossPos.x - p.x);
      ctx.save();
      ctx.translate(p.x + Math.cos(ba) * 66, p.y + Math.sin(ba) * 66);
      ctx.rotate(ba);
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Laser Beams (Nova Turrets)
    for (const bm of this.beams) {
      ctx.save();
      ctx.globalAlpha = bm.life / bm.maxLife;
      ctx.strokeStyle = bm.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.restore();
    }

    // Slash Arcs
    for (const sa of this.slashArcs) {
      ctx.save(); ctx.globalAlpha = sa.life / sa.maxLife;
      ctx.strokeStyle = sa.color; ctx.lineWidth = sa.full ? 8 : 14;
      ctx.beginPath();
      if (sa.full) ctx.arc(sa.x, sa.y, sa.r, 0, Math.PI * 2);
      else ctx.arc(sa.x, sa.y, sa.r * 0.78, sa.angle - 1.15, sa.angle + 1.15);
      ctx.stroke(); ctx.restore();
    }

    // Projectiles
    for (const pr of this.projs) {
      ctx.fillStyle = pr.color; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    for (const ep of this.eProjs) {
      ctx.fillStyle = ep.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Particles & Floating Numbers
    for (const pt of this.particles) {
      ctx.globalAlpha = pt.life / pt.maxLife; ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.textAlign = 'center';
    for (const fl of this.floats) {
      ctx.globalAlpha = Math.min(1, fl.life * 1.8);
      ctx.font = `900 ${fl.size}px "Baloo 2", sans-serif`;
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (this.activeEvent && this.activeEvent.type === 'bloodmoon') {
      ctx.fillStyle = 'rgba(159, 18, 57, 0.14)'; ctx.fillRect(0, 0, w, h);
    }
    this.renderMinimap();
  },

  renderMinimap() {
    const mc = this.mCtx, s = 144 / WORLD_SIZE;
    mc.fillStyle = '#100d1b'; mc.fillRect(0, 0, 144, 144);
    for (const b of BIOMES) {
      mc.fillStyle = b.ground; mc.beginPath(); mc.arc(b.wp.x * s, b.wp.y * s, 21, 0, Math.PI * 2); mc.fill();
      mc.fillStyle = '#ef4444'; mc.fillRect(b.bossPos.x * s - 2.5, b.bossPos.y * s - 2.5, 5, 5);
      mc.fillStyle = '#38bdf8'; mc.fillRect(b.wp.x * s - 2, b.wp.y * s - 2, 4, 4);
    }
    mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(this.p.x * s, this.p.y * s, 3.5, 0, Math.PI * 2); mc.fill();
  }
};
