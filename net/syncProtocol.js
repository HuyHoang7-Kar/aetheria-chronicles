/* ============================================================================
   CO-OP SYNC PROTOCOL v7.0 — 20Hz COMPACT ARRAYS, INTEREST MANAGEMENT (1400px)
   & RELIABLE INSTANT EVENTS (ZERO NESTED OBJECT BLOAT)
   ============================================================================ */
const SyncProtocol = (() => {
  const MAX_PLAYERS = 4;
  const ROOM_PREFIX = 'AETH-';
  const SNAP_INTERVAL_MS = 50;      // Exact 20Hz (50ms) Host-Authoritative state snapshots
  const INTEREST_RADIUS = 1400;     // Only replicate mobs within 1400px of any party player (Bosses always included)

  const TACTICAL_PINGS = [
    { id: 'help',   icon: '🆘', text: 'Cứu tôi!' },
    { id: 'boss',   icon: '☠️', text: 'Tập trung Boss!' },
    { id: 'wait',   icon: '🎒', text: 'Chờ mặc đồ!' },
    { id: 'portal', icon: '🌀', text: 'Đi qua cổng!' }
  ];

  // Compact integer lookup tables (replaces repeated strings on the wire!)
  const HERO_IDS = [
    'kael', 'vesper', 'lyra', 'sylvan', 'morwen', 'ragnar',
    'freya', 'nova', 'vlad', 'ryujin', 'vance', 'nyx'
  ];

  const MOB_TYPES = [
    { mType: 'slime',           bossSprite: '' },             // 0
    { mType: 'goblin',          bossSprite: '' },             // 1
    { mType: 'skeleton',        bossSprite: '' },             // 2
    { mType: 'bat',             bossSprite: '' },             // 3
    { mType: 'golem',           bossSprite: '' },             // 4
    { mType: 'voidknight',      bossSprite: '' },             // 5
    { mType: 'treant',          bossSprite: 'treant' },       // 6
    { mType: 'magma',           bossSprite: 'magma' },        // 7
    { mType: 'frostgolem',      bossSprite: 'frost_dragon' }, // 8
    { mType: 'mimic',           bossSprite: 'mimic_king' },   // 9
    { mType: 'bloodwolf',       bossSprite: 'bloodwolf' },    // 10
    { mType: 'slime',           bossSprite: 'slime_king' },   // 11
    { mType: 'skeleton',        bossSprite: 'bone_dragon' },  // 12
    { mType: 'voidknight',      bossSprite: 'void_lord' },    // 13
    { mType: 'vampire_lord',    bossSprite: 'vampire_lord' }, // 14 (Ch.IV Boss)
    { mType: 'slime_grass',     bossSprite: '' },             // 15 (Ch.I)
    { mType: 'goblin_club',     bossSprite: '' },             // 16 (Ch.I)
    { mType: 'goblin_archer',   bossSprite: '' },             // 17 (Ch.I)
    { mType: 'slime_toxic',     bossSprite: '' },             // 18 (Ch.II)
    { mType: 'swamp_crab',      bossSprite: '' },             // 19 (Ch.II)
    { mType: 'lizardman',       bossSprite: '' },             // 20 (Ch.II)
    { mType: 'scorpion',        bossSprite: '' },             // 21 (Ch.III)
    { mType: 'desert_assassin', bossSprite: '' },             // 22 (Ch.III)
    { mType: 'desert_mage',     bossSprite: '' },             // 23 (Ch.III)
    { mType: 'scarab',          bossSprite: '' },             // 24 (Ch.III)
    { mType: 'fire_golem',      bossSprite: '' },             // 25 (Ch.V)
    { mType: 'fire_lizard',     bossSprite: '' },             // 26 (Ch.V)
    { mType: 'slime_fire',      bossSprite: '' },             // 27 (Ch.V)
    { mType: 'slime_ice',       bossSprite: '' },             // 28 (Ch.VI)
    { mType: 'ice_mage',        bossSprite: '' },             // 29 (Ch.VI)
    { mType: 'ice_golem',       bossSprite: '' },             // 30 (Ch.VI)
    { mType: 'ice_troll',       bossSprite: '' },             // 31 (Ch.VI)
    { mType: 'goblin_warlord',  bossSprite: 'goblin_warlord' }, // 32 (Ch.I Mini-Boss)
    { mType: 'swamp_hydra',     bossSprite: 'swamp_hydra' },    // 33 (Ch.II Mini-Boss 1)
    { mType: 'swamp_scorpion_boss', bossSprite: 'swamp_scorpion_boss' }, // 34 (Ch.II Mini-Boss 2)
    { mType: 'toxic_flower_turret', bossSprite: '' },         // 35 (Ch.II Treant Turret)
    { mType: 'sand_sorcerer',   bossSprite: 'sand_sorcerer' },// 36 (Ch.III Main Boss)
    { mType: 'desert_stalker',  bossSprite: 'desert_stalker' },// 37 (Ch.III Mini-Boss 2)
    { mType: 'bone_dragon',     bossSprite: 'bone_dragon' },   // 38 (Ch.III Mini-Boss 1)
    { mType: 'slime_matriarch', bossSprite: 'slime_matriarch' } // 39 (Ch.I Floor 2 Sub-Boss)
  ];

  const PROJ_STYLES = [
    { c: '#fbbf24', r: 10 }, // 0  gold medium (Kael / Vance)
    { c: '#22d3ee', r: 9  }, // 1  cyan fast (Vesper / Nova)
    { c: '#c084fc', r: 12 }, // 2  purple orb (Lyra / Nyx / Bat)
    { c: '#4ade80', r: 10 }, // 3  green arrow (Sylvan)
    { c: '#84cc16', r: 11 }, // 4  lime skull (Morwen)
    { c: '#f97316', r: 16 }, // 5  orange fire wave (Inferno / Ragnar / Magma)
    { c: '#38bdf8', r: 11 }, // 6  frost shard (Freya / Frost Dragon)
    { c: '#facc15', r: 10 }, // 7  yellow plasma (Nova)
    { c: '#f43f5e', r: 9  }, // 8  crimson blood / enemy bolt
    { c: '#fb923c', r: 14 }, // 9  flame wave (Ryujin / Boss)
    { c: '#60a5fa', r: 15 }, // 10 holy wave (Kael)
    { c: '#fde047', r: 12 }, // 11 crit gold bolt
    { c: '#e879f9', r: 11 }, // 12 void energy
    { c: '#ffffff', r: 9  }, // 13 neutral fallback
    { c: '#06b6d4', r: 10 }, // 14 aqua shadow
    { c: '#be123c', r: 12 }, // 15 dark crimson
    { c: '#a855f7', r: 12 }, // 16 violet arcane
    { c: '#9333ea', r: 13 }, // 17 deep void
    { c: '#f59e0b', r: 11 }, // 18 amber fire
    { c: '#ef4444', r: 11 }  // 19 red boss
  ];

  const PROJ_COLOR_INDEX = new Map(PROJ_STYLES.map((s, i) => [s.c.toLowerCase(), i]));

  const PROJ_VFX_KEYS = [
    '', 'holy_wave', 'dragon_wave', 'inferno_wave', 'shuriken', 'arrow',
    'frost_lance', 'bullet', 'vance4th', 'star_orb', 'skull', 'bat',
    'rocket', 'galaxy_orb', 'void_crystal', 'wave',
    'mob_goblin_arrow', 'mob_vampire_bolt', 'mob_fireball', 'mob_ice_shard',
    'boss_proj_slime', 'boss_proj_treant', 'boss_proj_bone',
    'boss_proj_vampire', 'boss_proj_magma', 'boss_proj_frost', 'boss_proj_void',
    'boss_proj_sand_spear', 'boss_bone_spike'
  ];
  const PROJ_VFX_INDEX = new Map(PROJ_VFX_KEYS.map((k, i) => [k, i]));

  function projVfxToIdx(key) {
    return key && PROJ_VFX_INDEX.has(key) ? PROJ_VFX_INDEX.get(key) : 0;
  }

  function idxToProjVfx(idx) {
    return PROJ_VFX_KEYS[idx] || '';
  }

  function heroIdToIdx(heroId) {
    const idx = HERO_IDS.indexOf(heroId);
    return idx >= 0 ? idx : 0;
  }

  function idxToHeroId(idx) {
    return HERO_IDS[idx] || 'kael';
  }

  function packWeaponCode(weaponType, weaponRarity, weaponSprite) {
    let subIdx = 0;
    if (typeof WEAPON_TYPES !== 'undefined' && weaponType) {
      const found = WEAPON_TYPES.findIndex(w => w.id === weaponType || w.name === weaponType);
      if (found >= 0) subIdx = found & 31;
    }
    const rar = (weaponRarity || 0) & 7;
    const isInferno = weaponSprite === 'inferno_blade' ? 1 : 0;
    return subIdx | (rar << 5) | (isInferno << 8);
  }

  function unpackWeaponCode(code) {
    const subIdx = code & 31;
    const weaponRarity = (code >> 5) & 7;
    const isInferno = (code >> 8) & 1;
    const weaponType = (typeof WEAPON_TYPES !== 'undefined' && WEAPON_TYPES[subIdx])
      ? WEAPON_TYPES[subIdx].id : 'greatsword';
    return { weaponType, weaponRarity, weaponSprite: isInferno ? 'inferno_blade' : '' };
  }

  function mobToTypeIdx(mType, bossSprite) {
    if (bossSprite) {
      const bi = MOB_TYPES.findIndex(m => m.bossSprite === bossSprite);
      if (bi >= 0) return bi;
    }
    const mi = MOB_TYPES.findIndex(m => m.mType === mType && !m.bossSprite);
    if (mi >= 0) return mi;
    const any = MOB_TYPES.findIndex(m => m.mType === mType);
    return any >= 0 ? any : 0;
  }

  function typeIdxToMob(idx) {
    return MOB_TYPES[idx] || MOB_TYPES[0];
  }

  function projToStyleIdx(color, r) {
    const key = String(color || '').toLowerCase();
    if (PROJ_COLOR_INDEX.has(key)) return PROJ_COLOR_INDEX.get(key);
    return r >= 15 ? 5 : 13;
  }

  function styleIdxToProj(idx) {
    return PROJ_STYLES[idx] || PROJ_STYLES[13];
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suf = '';
    for (let i = 0; i < 4; i++) suf += chars[Math.floor(Math.random() * chars.length)];
    return ROOM_PREFIX + suf;
  }

  function roomCodeToPeerId(code) {
    return 'aetheria-coop-' + String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  }

  /** Dynamic Co-op Scaling based on alive player count */
  function getScaling(aliveCount) {
    const extra = Math.max(0, (aliveCount || 1) - 1);
    return {
      hpMult: 1 + extra * 0.65,
      atkMult: 1 + extra * 0.15,
      mobCountMult: 1 + extra * 0.30,
      mfBonus: extra * 25
    };
  }

  /** Pack enemy status flags into 8-bit integer bitmask (including Root!) */
  function packStatus(e) {
    let st = 0;
    if (e.poison > 0) st |= 1;
    if (e.bleed > 0) st |= 2;
    if (e.burn > 0) st |= 4;
    if (e.freeze > 0) st |= 8;
    if (e.stun > 0) st |= 16;
    if (e.armorBreak > 0) st |= 32;
    if (e.hitFlash > 0) st |= 64;
    if (e.root > 0) st |= 128;
    return st;
  }

  function unpackStatus(st, target) {
    target.poison = (st & 1) ? 1 : 0;
    target.bleed = (st & 2) ? 1 : 0;
    target.burn = (st & 4) ? 1 : 0;
    target.freeze = (st & 8) ? 1 : 0;
    target.stun = (st & 16) ? 1 : 0;
    target.armorBreak = (st & 32) ? 1 : 0;
    target.hitFlash = (st & 64) ? 0.1 : 0;
    target.root = (st & 128) ? 1 : 0;
  }

  const DIR_TO_IDX = { down: 0, left: 1, right: 2, up: 3 };
  const IDX_TO_DIR = ['down', 'left', 'right', 'up'];

  function packPlayerStateFlags(p) {
    let f = 0;
    if (p.moving) f |= 1;
    if ((p.facing || 1) < 0) f |= 2;
    if (p.downed) f |= 4;
    if ((p.iFrame || 0) > 0) f |= 8;
    if ((p.swing || 0) > 0) f |= 16;
    const dn10 = p.downed ? Math.min(255, Math.max(0, Math.round((p.downedTimer || 0) * 10))) : 0;
    const rvPct = p.downed ? Math.min(100, Math.max(0, Math.round((p.reviveProg || 0) * 100))) : 0;
    const dirIdx = DIR_TO_IDX[p.dir] !== undefined ? DIR_TO_IDX[p.dir] : ((p.facing || 1) < 0 ? 1 : 2);
    return f | (dn10 << 5) | (rvPct << 13) | (dirIdx << 20);
  }

  function unpackPlayerStateFlags(f, out = {}) {
    out.moving = !!(f & 1);
    out.facing = (f & 2) ? -1 : 1;
    out.downed = !!(f & 4);
    out.iFrame = (f & 8) ? 0.1 : 0;
    out.swing = (f & 16) ? 1 : 0;
    out.downedTimer = ((f >>> 5) & 0xff) / 10;
    out.reviveProg = ((f >>> 13) & 0x7f) / 100;
    out.dir = IDX_TO_DIR[(f >>> 20) & 3] || (out.facing < 0 ? 'left' : 'right');
    return out;
  }

  function packEnemyFlags(e) {
    let f = 0;
    if (e.isBoss) f |= 1;
    if (e.isElite) f |= 2;
    if (e.isCaravan) f |= 4;
    if ((e.facing || 1) < 0) f |= 8;
    const phase = Math.min(3, Math.max(1, e.phase || 1)) & 3;
    const st = packStatus(e) & 255;
    const lv = Math.min(511, Math.max(1, Math.round(e.level || 1)));
    const shellBit = (e.shellTimer || 0) > 0 ? (1 << 23) : 0;
    const scarabBit = (e.mType === 'scarab' && (e.chargeTimer || 0) > 0) ? (1 << 24) : 0;
    const rushBit = (e.shieldRushing || e.dashTrailVfx) ? (1 << 25) : 0;
    const airBit = e.airborne ? (1 << 26) : 0;
    const crownBit = e.crownGlow ? (1 << 27) : 0;
    const burrowBit = e.burrowed ? (1 << 28) : 0;
    const coilBit = e.coiling ? (1 << 29) : 0;
    const tetherBit = e.tetherPos ? (1 << 30) : 0;
    return f | (phase << 4) | (st << 6) | (lv << 14) | shellBit | scarabBit | rushBit | airBit | crownBit | burrowBit | coilBit | tetherBit;
  }

  function unpackEnemyFlags(f, target) {
    target.isBoss = !!(f & 1);
    target.isElite = !!(f & 2);
    target.isCaravan = !!(f & 4);
    target.facing = (f & 8) ? -1 : 1;
    target.phase = ((f >> 4) & 3) || 1;
    unpackStatus((f >> 6) & 255, target);
    target.level = ((f >> 14) & 511) || 1;
    target.shellTimer = (f & (1 << 23)) ? 1 : 0;
    target.chargeTimer = (f & (1 << 24)) ? 0.5 : 0;
    target.shieldRushing = !!(f & (1 << 25));
    target.dashTrailVfx = target.shieldRushing;
    target.airborne = !!(f & (1 << 26));
    target.crownGlow = !!(f & (1 << 27));
    target.burrowed = !!(f & (1 << 28));
    target.coiling = !!(f & (1 << 29));
    target._hasTether = !!(f & (1 << 30));
  }

  /**
   * High-Frequency Compact Array State Snapshot (20Hz / 50ms)
   * - Players:     [peerId, x, y, vx, vy, aimAngleCenti, hp, maxHp, shield, stateFlags, heroIdx, weaponCode]
   * - Enemies:     [netId, typeIdx, x, y, vx, vy, hp, maxHp, phaseOrEliteFlag] (filtered by 1400px Interest Management)
   * - Projectiles: [netId, ownerType, x, y, vx, vy, styleIdx]
   * - Summons:     [netId, isTurret, x, y, aimCenti, hp, maxHp]
   * - Telegraphs:  [x, y, r, pct, friendlyFire]
   * Zero nested verbose objects, zero particles, zero damage floats, zero base64!
   */
  function encodeSnapshot(state) {
    const rawPlayers = state.players || [];
    const players = rawPlayers.map(p => [
      p.id,
      Math.round(p.x),
      Math.round(p.y),
      Math.round(p.vx || 0),
      Math.round(p.vy || 0),
      Math.round((p.aimAngle || 0) * 100),
      Math.round(p.hp),
      Math.round(p.maxHp),
      Math.round(p.shield || 0),
      packPlayerStateFlags(p),
      heroIdToIdx(p.heroId),
      packWeaponCode(p.weaponType, p.weaponRarity, p.weaponSprite)
    ]);

    // Interest Management: only replicate non-Boss enemies within 1400px of ANY party member!
    const interestR2 = INTEREST_RADIUS * INTEREST_RADIUS;
    const enemies = [];
    for (const e of (state.enemies || [])) {
      if (!e.isBoss && rawPlayers.length > 0) {
        let near = false;
        for (let i = 0; i < rawPlayers.length; i++) {
          const dx = e.x - rawPlayers[i].x, dy = e.y - rawPlayers[i].y;
          if (dx * dx + dy * dy <= interestR2) { near = true; break; }
        }
        if (!near) continue;
      }
      enemies.push([
        e.netId || Math.round(e.id),
        mobToTypeIdx(e.mType, e.bossSprite),
        Math.round(e.x),
        Math.round(e.y),
        Math.round(e.vx || 0),
        Math.round(e.vy || 0),
        Math.round(e.hp),
        Math.round(e.maxHp),
        packEnemyFlags(e),
        ...(e.isEventBoss ? [1] : [])
      ]);
    }

    // Unified Projectiles (ownerType: 0 = player/ally, 1 = enemy/boss), filtered by Interest Management
    const projs = [];
    const pushProj = (list, ownerType) => {
      for (let i = 0; i < list.length && projs.length < 80; i++) {
        const pr = list[i];
        if (rawPlayers.length > 0) {
          let near = false;
          for (let j = 0; j < rawPlayers.length; j++) {
            const dx = pr.x - rawPlayers[j].x, dy = pr.y - rawPlayers[j].y;
            if (dx * dx + dy * dy <= interestR2) { near = true; break; }
          }
          if (!near) continue;
        }
        projs.push([
          pr.netId || (i + 1 + ownerType * 1000),
          ownerType,
          Math.round(pr.x),
          Math.round(pr.y),
          Math.round(pr.vx || 0),
          Math.round(pr.vy || 0),
          projToStyleIdx(pr.color, pr.r),
          projVfxToIdx(ownerType === 1 ? pr.vfxKey : pr.vfx)
        ]);
      }
    };
    pushProj(state.projs || [], 0);
    pushProj(state.eProjs || [], 1);

    const ZONE_TYPE_CODES = {
      field: 0, blackhole: 1, orbital: 2, meteor: 3,
      flower_bind: 4, blood_bats_domain: 5, dragon_breath: 6,
      dragon_mother_lane: 7, quake_wave: 8, mega_laser: 9,
      blizzard: 10, vortex: 11, rain: 12, deathfield: 13,
      holy_sanctuary: 14, toxic_puddle: 15, frost_field: 16,
      goblin_fire_patch: 17, slime_puddle: 18, slime_shockwave: 19, slime_vortex: 20,
      acid_puddle: 21, hydra_beam: 22, treant_spore_mine: 23,
      quicksand_zone: 24, sand_cyclone: 25, bone_fire_trail: 26,
      corrosive_puddle: 27, seismic_ring: 28
    };

    const summons = (state.summons || []).map(s => {
      const kindCode = s.isVesperClone ? 3
        : s.isDrone ? 2
        : s.isTurret ? 1
        : s.isBoneGolem ? 4
        : s.isArcher ? 5 : 0;
      const flg = (s.frenzy > 0 ? 1 : 0) | (s.empowered > 0 ? 2 : 0) | (s.overdrive ? 4 : 0) | (s.hasNecroAura ? 8 : 0);
      return [
        s.netId || Math.round(s.id),
        kindCode,
        Math.round(s.x),
        Math.round(s.y),
        Math.round((s.aim || 0) * 100),
        Math.round(s.hp),
        Math.round(s.maxHp),
        flg
      ];
    });

    const telegraphs = (state.telegraphs || []).slice(0, 20).map(tg => {
      const shCode = tg.shape === 'cone' ? 1 : tg.shape === 'line' ? 2 : tg.shape === 'bomb' ? 3 : 0;
      const flags = (tg.friendlyFire ? 1 : 0) | (tg.rootSand ? 2 : 0) | (tg.iceRing ? 4 : 0) | (tg.goldTint ? 8 : 0) | (shCode << 4) | (tg.seismicWarn ? 64 : 0);
      const row = [
        Math.round(tg.x),
        Math.round(tg.y),
        Math.round(tg.r || 85),
        Math.round(Math.min(1, tg.t / (tg.dur || 1)) * 100),
        flags
      ];
      if (shCode === 1) row.push(Math.round((tg.angle || 0) * 100), Math.round((tg.arc || 2.27) * 100));
      else if (shCode === 2) row.push(Math.round((tg.angle || 0) * 100), Math.round(tg.len || 420), Math.round(tg.width || 64));
      else if (shCode === 3) row.push(Math.round(tg.fromX ?? tg.x), Math.round(tg.fromY ?? tg.y));
      return row;
    });

    const out = { t: 'N', sq: state.seq || 0, m: state.mapId, p: players };
    if (state.seed) out.sd = state.seed;
    if (state.floor && state.floor > 1) out.fl = state.floor;
    if (enemies.length) out.e = enemies;
    if (projs.length) out.pr = projs;
    if (summons.length) out.sm = summons;
    if (telegraphs.length) out.tg = telegraphs;

    if (Array.isArray(state.zones) && state.zones.length > 0) {
      out.zn = state.zones.slice(0, 18).map(z => {
        const tc = ZONE_TYPE_CODES[z.type] ?? 0;
        const p5 = z.type === 'meteor' || z.type === 'treant_spore_mine'
          ? Math.round(Math.min(1, (z.t || 0) / (z.delay || z.maxLife || 1)) * 100)
          : (z.type === 'dragon_breath' || z.type === 'dragon_mother_lane' || z.type === 'mega_laser' || z.type === 'hydra_beam')
            ? Math.round((z.angle || 0) * 100)
            : Math.round(Math.min(1, (z.life || 1) / (z.maxLife || z.life || 1)) * 100);
        const p6 = z.type === 'dragon_mother_lane' || z.type === 'mega_laser' || z.type === 'hydra_beam'
          ? Math.round(z.len || (z.type === 'hydra_beam' ? 420 : 720))
          : (z.type === 'dragon_breath' ? Math.round((z.halfAngle || 0.57) * 100) : Math.round(z.w || 0));
        const p7 = z.type === 'dragon_mother_lane' || z.type === 'mega_laser' || z.type === 'hydra_beam'
          ? Math.round(((z.t || 0) / (z.totalDur || z.chargeDur || 1)) * 100)
          : (z.w ? Math.round(z.w) : 0);
        const p8 = z.type === 'dragon_mother_lane' ? Math.round(z.w || 220) : (z.type === 'mega_laser' ? Math.round(z.w || 36) : (z.type === 'hydra_beam' ? Math.round(z.w || 38) : 0));
        return [
          Math.round(z.x),
          Math.round(z.y),
          Math.round(z.r || 120),
          projToStyleIdx(z.color, z.r),
          tc, p5, p6, p7, p8
        ];
      });
    }

    const bc = Math.ceil(state.bossCooldown || 0);
    if (bc > 0) out.bc = bc;
    const mbc = Math.ceil(state.miniBossCooldown || 0);
    if (mbc > 0) out.mbc = mbc;
    const hc = Math.ceil(state.hydraCooldown || 0);
    if (hc > 0) out.hc = hc;
    const sc = Math.ceil(state.scorpionCooldown || 0);
    if (sc > 0) out.sc = sc;
    const bdc = Math.ceil(state.boneDragonCooldown || 0);
    if (bdc > 0) out.bdc = bdc;
    const dsc = Math.ceil(state.desertStalkerCooldown || 0);
    if (dsc > 0) out.dsc = dsc;
    if (state.stalkerDarknessActive) out.sdk = 1;

    if (state.monolith && state.monolith.active) {
      out.ev = ['ml', Math.round(state.monolith.x), Math.round(state.monolith.y), Math.ceil(state.monolith.timer), state.monolith.wave, Math.round(state.monolith.laserAngle * 100)];
    } else if (state.activeEvent) {
      const a = state.activeEvent;
      if (a.type === 'bloodmoon') {
        out.ev = ['bm', a.altar ? Math.round(a.altar.x) : 0, a.altar ? Math.round(a.altar.y) : 0, a.gems || 0, a.bossSpawned ? 1 : 0, Math.ceil(a.timer)];
      } else if (a.type === 'meteor_storm' && a.crystals) {
        out.ev = ['ms', Math.ceil(a.timer), a.crystals.map(c => [Math.round(c.x), Math.round(c.y), Math.round(c.hp), Math.round(c.maxHp)])];
      } else if (a.type === 'caravan') {
        out.ev = ['cv', Math.ceil(a.timer), a.exitPortal ? Math.round(a.exitPortal.x) : 0, a.exitPortal ? Math.round(a.exitPortal.y) : 0, (a.chest && !a.chest.opened) ? 1 : 0];
      }
    }

    if (state.portalVote) {
      out.pv = [state.portalVote.targetMapId, state.portalVote.count, state.portalVote.total, Math.ceil(state.portalVote.countdown)];
    }

    if (state.riftState) {
      const r = state.riftState;
      const rem = (state.enemies || []).length + Math.max(0, (r.totalMobs || 0) - (r.spawnedMobs || 0));
      out.rs = [
        r.floor, rem, r.totalMobs || 0,
        (r.surpriseTriggered ? 1 : 0) | (r.surpriseCleared ? 2 : 0) | (r.guardianSpawned ? 4 : 0) | (r.guardianKilled ? 8 : 0) | (r.nextPortalOpen ? 16 : 0),
        Math.ceil(r.timer || 0),
        r.surpriseName || ''
      ];
    }

    return out;
  }

  /** Compact Client Input packet (25Hz or immediate on key change) */
  function encodeInput(inp) {
    // skill bitmask: 1=Q, 2=E, 4=R, 8=F
    let sk = 0;
    if (inp.q) sk |= 1;
    if (inp.e) sk |= 2;
    if (inp.r) sk |= 4;
    if (inp.f) sk |= 8;
    const atkHeld = !!(inp.atkHeld !== undefined ? inp.atkHeld : inp.atk);
    return {
      t: 'I',
      dx: Math.round((inp.dx ?? inp.mx ?? 0) * 100),
      dy: Math.round((inp.dy ?? inp.my ?? 0) * 100),
      a: Math.round((inp.aim ?? inp.a ?? 0) * 100),
      k: (atkHeld ? 1 : 0) | ((inp.dash || inp.d) ? 2 : 0),
      ah: atkHeld ? 1 : 0,
      sk,
      cx: Math.round(inp.cx || 0),
      cy: Math.round(inp.cy || 0)
    };
  }

  /** Reliable Instant Event envelope */
  function encodeEvent(evName, data) {
    return { t: 'E', ev: evName, d: data };
  }

  /** Compress a custom hero PNG image ONCE on join to <= 96x96 WebP @ 0.7 quality */
  function compressAvatarTo128WebP(img) {
    if (!img || typeof document === 'undefined' || !img.naturalWidth) return null;
    try {
      const c = document.createElement('canvas');
      c.width = 96; c.height = 96;
      const ctx = c.getContext('2d');
      const scale = Math.min(92 / img.naturalWidth, 92 / img.naturalHeight);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      ctx.clearRect(0, 0, 96, 96);
      ctx.drawImage(img, Math.round((96 - w) / 2), Math.round(96 - h - 2), w, h);
      const webp = c.toDataURL('image/webp', 0.7);
      return webp.length < 18000 ? webp : null;
    } catch (e) {
      return null;
    }
  }

  return {
    MAX_PLAYERS,
    SNAP_INTERVAL_MS,
    INTEREST_RADIUS,
    TACTICAL_PINGS,
    HERO_IDS,
    MOB_TYPES,
    PROJ_STYLES,
    heroIdToIdx,
    idxToHeroId,
    packWeaponCode,
    unpackWeaponCode,
    mobToTypeIdx,
    typeIdxToMob,
    projToStyleIdx,
    styleIdxToProj,
    projVfxToIdx,
    idxToProjVfx,
    generateRoomCode,
    roomCodeToPeerId,
    getScaling,
    packStatus,
    unpackStatus,
    packPlayerStateFlags,
    unpackPlayerStateFlags,
    packEnemyFlags,
    unpackEnemyFlags,
    encodeSnapshot,
    encodeInput,
    encodeEvent,
    compressAvatarTo128WebP
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SyncProtocol;
}
