/* ============================================================================
   ITEM GENERATOR (STRICT 8 WEAPON TYPES), HARD SAVE WIPE & ACCOUNT STATE v3
   ============================================================================ */
const SAVE_SCHEMA_VERSION = 'v3_single_weapon_wipe';

const LootSys = {
  uid: 1,
  PREFIX: ['Thánh Quang', 'Bóng Đêm', 'Tinh Tú', 'Rừng Xanh', 'Tử Linh', 'Cuồng Nộ', 'Băng Giá', 'Hư Không', 'Long Tộc', 'Pharaoh'],

  /**
   * Smart Loot Generator (STRICT 8 WEAPON TYPES ONLY):
   * When dropping a weapon without forcedWeaponType, 65% rolls activeHero's exact weaponType,
   * 35% rolls from the other 7 valid weapon types to encourage trying all 12 heroes!
   */
  generate(level, forcedSlot = null, minRar = 0, mf = 0, forcedWeaponType = null, activeHeroId = null) {
    const devilMult = (Account.devilPact && Account.devilPact.id === 'glass_loot' && Account.devilPact.rem > 0) ? 3.0 : 1.0;
    const blessMf = (Account.blessing && Account.blessing.id === 'fortune' && Account.blessing.rem > 0) ? 35 : 0;
    const effMf = mf + blessMf;

    const roll = Math.random() * 100 - effMf * 0.08;
    const legThresh = 10 * devilMult;
    const mythThresh = 3.4 * Math.min(2.2, devilMult);
    const primThresh = 0.9 * Math.min(2.0, devilMult);

    let r = roll < primThresh ? 6 : roll < mythThresh ? 5 : roll < legThresh ? 4 : roll < 24 ? 3 : roll < 47 ? 2 : roll < 73 ? 1 : 0;
    r = Math.max(r, minRar);
    const rar = RARITIES[r];
    const slotObj = forcedSlot ? EQUIP_SLOTS.find(s => s.key === forcedSlot) : EQUIP_SLOTS[randInt(0, EQUIP_SLOTS.length - 1)];
    const slot = slotObj.key;
    const pre = this.PREFIX[randInt(0, this.PREFIX.length - 1)];

    let weaponType = null, subType = null, name = '', mainStat = {};
    if (slot === 'weapon') {
      let wt = null;
      if (forcedWeaponType) {
        wt = getWeaponMeta(forcedWeaponType);
      } else if (activeHeroId) {
        const hDef = getHeroDef(activeHeroId);
        if (Math.random() < 0.65) {
          wt = getWeaponMeta(hDef.weaponType);
        } else {
          const others = WEAPON_TYPES.filter(w => w.id !== hDef.weaponType);
          wt = others.length ? others[randInt(0, others.length - 1)] : WEAPON_TYPES[0];
        }
      } else {
        wt = WEAPON_TYPES[randInt(0, WEAPON_TYPES.length - 1)];
      }
      weaponType = wt.id;
      subType = wt.name;
      name = `${wt.name} ${pre}`;
      mainStat = { key: 'atk', label: 'Công (ATK)', val: Math.round((16 + level * 3.8) * rar.mult * wt.atkMult * rand(0.92, 1.1)), sfx: '' };
    } else if (slot === 'armor') {
      name = `Áo Giáp ${pre}`;
      mainStat = { key: 'hp', label: 'Máu (HP)', val: Math.round((68 + level * 15.5) * rar.mult * rand(0.92, 1.1)), sfx: '' };
    } else if (slot === 'helmet') {
      name = `Mũ Giáp ${pre}`;
      mainStat = { key: 'def', label: 'Thủ (DEF)', val: Math.round((6 + level * 1.45) * rar.mult * rand(0.92, 1.1)), sfx: '' };
    } else if (slot === 'boots') {
      name = `Chiến Hài ${pre}`;
      mainStat = { key: 'spd', label: 'Tốc Chạy', val: Math.round((10 + level * 0.45) * (0.85 + rar.mult * 0.22)), sfx: '' };
    } else if (slot === 'ring') {
      name = `Nhẫn ${pre}`;
      mainStat = { key: 'crit', label: 'Chí Mạng', val: Math.round((3 + rar.id * 2.1 + level * 0.08) * 10) / 10, sfx: '%' };
    } else {
      name = `Cổ Vật ${pre}`;
      mainStat = { key: 'critDmg', label: 'ST Chí Mạng', val: Math.round((14 + rar.id * 9 + level * 0.4)), sfx: '%' };
    }

    const pool = [...SUBSTAT_POOL].sort(() => Math.random() - 0.5);
    const substats = [];
    for (let i = 0; i < rar.subs; i++) {
      const a = pool[i % pool.length];
      const v = a.sfx === '%'
        ? Math.max(1, Math.round(rand(a.min, a.max) * (0.7 + rar.mult * 0.35) * 10) / 10)
        : Math.max(1, Math.round(rand(a.min, a.max) * rar.mult * 0.55 * (1 + level * 0.04)));
      substats.push({ key: a.key, label: a.label, val: v, sfx: a.sfx });
    }

    const sockets = r >= 5 ? 3 : r >= 4 ? 2 : r >= 2 ? 1 : 0;
    const setId = r >= 3 ? SET_IDS[randInt(0, SET_IDS.length - 1)] : null;

    return {
      uid: 'it_' + Date.now() + '_' + (this.uid++),
      slot, weaponType, subType, name, rarity: r, level, enhance: 0, locked: false, isDefault: false,
      setId, sockets, gems: [],
      mainStat, substats
    };
  },

  /** Create each hero's exact Uncommon Green (#4ade80) starter weapon — locked & unsellable */
  createDefaultWeapon(heroDef) {
    const h = (typeof heroDef === 'string') ? getHeroDef(heroDef) : heroDef;
    const wt = getWeaponMeta(h.weaponType);
    const rar = RARITIES[1]; // Uncommon Green (#4ade80)
    return {
      uid: `def_wep_${h.id}_${Date.now()}_${this.uid++}`,
      slot: 'weapon',
      weaponType: wt.id,
      subType: wt.name,
      name: h.defaultWeaponName || `${wt.name} Khởi Nguyên`,
      rarity: 1,
      level: 1,
      enhance: 0,
      locked: true,
      isDefault: true,
      setId: null,
      sockets: 0,
      gems: [],
      mainStat: {
        key: 'atk', label: 'Công (ATK)',
        val: Math.round((16 + 3.8) * rar.mult * wt.atkMult), sfx: ''
      },
      substats: [
        { key: 'crit', label: 'Chí Mạng', val: 2.5, sfx: '%' },
        { key: 'atkSpd', label: 'Tốc Đánh', val: 5, sfx: '%' }
      ]
    };
  },

  createUnique(uniqueId, level = 20) {
    const isPrimal = uniqueId === 'inferno_blade_primal';
    const r = isPrimal ? 6 : 5;
    const rar = RARITIES[r];
    return {
      uid: 'unq_' + Date.now() + '_' + (this.uid++),
      slot: 'weapon',
      weaponType: 'greatsword',
      subType: 'Đại Kiếm',
      customSprite: 'inferno_blade',
      uniqueEffect: 'inferno_wave',
      uniqueDesc: '🔥 Cổ Ngữ Hỏa Ngục: Đòn đánh luôn gây Thiêu Đốt và mỗi 3 đòn tung Sóng Lửa Dung Nham (200% ATK)!',
      name: isPrimal ? 'Hỏa Ngục Đại Kiếm [Nguyên Sơ]' : 'Hỏa Ngục Đại Kiếm',
      rarity: r,
      level: Math.max(15, level),
      enhance: isPrimal ? 5 : 2,
      locked: true,
      isDefault: false,
      setId: 'set_void',
      sockets: 3,
      gems: [],
      mainStat: {
        key: 'atk', label: 'Công (ATK)',
        val: Math.round((28 + level * 4.5) * rar.mult * 1.4), sfx: ''
      },
      substats: [
        { key: 'crit',      label: 'Chí Mạng',       val: isPrimal ? 16 : 12, sfx: '%' },
        { key: 'critDmg',   label: 'ST Chí Mạng',    val: isPrimal ? 68 : 48, sfx: '%' },
        { key: 'atkSpd',    label: 'Tốc Đánh',       val: isPrimal ? 22 : 16, sfx: '%' },
        { key: 'lifesteal', label: 'Hút Máu',        val: isPrimal ? 8  : 5.5, sfx: '%' },
        { key: 'hp',        label: 'Máu (HP)',       val: Math.round((160 + level * 18) * (isPrimal ? 1.4 : 1)), sfx: '' },
        { key: 'cdr',       label: 'Giảm Hồi Chiêu', val: isPrimal ? 14 : 10, sfx: '%' }
      ]
    };
  },

  effMain(item) {
    const mult = 1 + item.enhance * 0.14;
    return item.mainStat.sfx === '%'
      ? Math.round(item.mainStat.val * mult * 10) / 10
      : Math.round(item.mainStat.val * mult);
  },

  itemStatsMap(item) {
    const m = { hp: 0, atk: 0, def: 0, crit: 0, critDmg: 0, atkSpd: 0, spd: 0, lifesteal: 0, cdr: 0 };
    if (!item) return m;
    m[item.mainStat.key] = (m[item.mainStat.key] || 0) + this.effMain(item);
    for (const s of item.substats) m[s.key] = (m[s.key] || 0) + s.val;
    if (Array.isArray(item.gems)) {
      for (const gm of item.gems) {
        if (!gm) continue;
        const gd = getGemDef(gm.type);
        m[gd.statKey] = (m[gd.statKey] || 0) + getGemVal(gm);
      }
    }
    return m;
  },

  itemCP(item) {
    if (!item) return 0;
    const m = this.itemStatsMap(item);
    const uniqueBonus = item.uniqueEffect ? 600 : 0;
    return Math.round(m.atk * 5 + m.hp * 0.6 + m.def * 6 + m.crit * 14 + m.critDmg * 3 + m.atkSpd * 12 + m.spd * 2.5 + m.lifesteal * 18 + m.cdr * 10 + uniqueBonus);
  }
};

/* ============================================================================
   GRAPHICS QUALITY PRESETS & ACCOUNT PERSISTENCE v5
   ============================================================================ */
const GRAPHICS_PRESETS = {
  high:   { id: 'high',   label: 'Cao (PC)',             maxDpr: 1.5,  maxParticles: 280, maxFloats: 35, weatherScale: 1.0, ghosts: true,  secondaryGlow: true,  shake: true },
  medium: { id: 'medium', label: 'Trung Bình (Di động)', maxDpr: 1.25, maxParticles: 120, maxFloats: 35, weatherScale: 0.5, ghosts: true,  secondaryGlow: false, shake: true },
  low:    { id: 'low',    label: 'Thấp (Máy yếu)',       maxDpr: 1.0,  maxParticles: 50,  maxFloats: 35, weatherScale: 0,   ghosts: false, secondaryGlow: false, shake: false }
};

function detectDefaultGraphicsQuality() {
  if (typeof window === 'undefined') return 'high';
  try {
    const mobile = (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
      || window.innerWidth <= 900 || ('ontouchstart' in window && window.innerWidth <= 1180);
    return mobile ? 'medium' : 'high';
  } catch (e) { return 'high'; }
}

const Account = {
  KEY: 'aetheria_save_v3',
  schemaVersion: SAVE_SCHEMA_VERSION,
  activeHeroId: 'kael',
  currentMapId: 0,
  unlockedMaps: { 0: true, 1: true },
  defeatedBossMaps: {},
  defeatedBosses: [],
  maxUnlockedChapter: 1,
  bossRespawnAt: {}, // mapId -> Unix timestamp (ms) when Chapter Boss may respawn (3 minutes = 180s after death)
  gold: 900,
  essence: 180,
  potions: 6,
  goldenKeys: 0,
  worldTier: 1,
  maxWorldTier: 1,
  bag: [],
  heroes: {},
  bossMats: { mat_slime: 0, mat_treant: 0, mat_bone: 0, mat_vampire: 0, mat_magma: 0, mat_frost: 0, mat_void: 0 },
  bestiary: {},
  saveSchemaVersion: 10,
  storyClaimed: {},
  storyAccepted: { st_ch1: true },
  rescuedLore: {},
  blessing: null,  // { id, rem }
  devilPact: null, // { id, rem }
  gems: [],        // { uid, type, tier }
  maxRiftFloor: 0,
  achievements: {},
  steleClaimed: {}, // mapId -> true when Ancient Stele (+1 SP for all heroes) has been claimed in Secret Room
  housing: null,    // Player Room & Decoration layout (4 starter items + 28 catalog items)
  progress: { kills: 0, bossKills: 0, enhances: 0, maxCombo: 0, coopGames: 0 },
  hasExistingSave: false,
  onboardingDismissed: false,
  settings: { sfxVol: 1.0, bgmVol: 0.8, showFps: true, screenShake: true, quality: detectDefaultGraphicsQuality(), controlMode: 'auto' },

  getQualityCaps() {
    const q = (this.settings && GRAPHICS_PRESETS[this.settings.quality]) ? this.settings.quality : detectDefaultGraphicsQuality();
    return GRAPHICS_PRESETS[q] || GRAPHICS_PRESETS.high;
  },

  createHeroRecord(h) {
    const startWep = LootSys.createDefaultWeapon(h);
    const startArm = LootSys.generate(1, 'armor', 0, 0);
    startArm.name = `Giáp Tập Sự`;
    const steleBonus = Object.keys(this.steleClaimed || {}).length;
    return {
      id: h.id, level: 1, exp: 0, expNext: 100, statPts: 0,
      alloc: { str: 0, agi: 0, int: 0, vit: 0 },
      skillPoints: steleBonus,
      skillLevels: { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 },
      skillBranches: { BASIC: null, Q: null, E: null, R: null, DASH: null },
      hp: h.base.hp + 100,
      mp: h.roleKey === 'mage' ? 155 : h.roleKey === 'summoner' ? 140 : h.roleKey === 'fighter' ? 110 : 120,
      equip: { weapon: startWep, armor: startArm, helmet: null, boots: null, ring: null, amulet: null }
    };
  },

  createFresh() {
    this.schemaVersion = SAVE_SCHEMA_VERSION;
    this.activeHeroId = 'kael';
    this.currentMapId = 0;
    this.unlockedMaps = { 0: true, 1: true };
    this.defeatedBossMaps = {};
    this.defeatedBosses = [];
    this.maxUnlockedChapter = 1;
    this.bossRespawnAt = {};
    this.gold = 900;
    this.essence = 180;
    this.potions = 6;
    this.goldenKeys = 0;
    this.worldTier = 1;
    this.maxWorldTier = 1;
    this.bag = [];
    this.heroes = {};
    this.bossMats = { mat_slime: 0, mat_treant: 0, mat_bone: 0, mat_vampire: 0, mat_magma: 0, mat_frost: 0, mat_void: 0 };
    this.bestiary = {};
    for (const b of BESTIARY_DEFS) this.bestiary[b.id] = 0;
    this.saveSchemaVersion = 10;
    this.storyClaimed = {};
    this.storyAccepted = { st_ch1: true };
    this.rescuedLore = {};
    this.blessing = null;
    this.devilPact = null;
    this.onboardingDismissed = false;
    this.settings = { sfxVol: 1.0, bgmVol: 0.8, showFps: true, screenShake: true, quality: detectDefaultGraphicsQuality(), controlMode: 'auto' };
    this.gems = [
      { uid: 'g_init_1', type: 'ruby', tier: 1 },
      { uid: 'g_init_2', type: 'emerald', tier: 1 },
      { uid: 'g_init_3', type: 'topaz', tier: 1 }
    ];
    this.maxRiftFloor = 0;
    this.achievements = {};
    this.steleClaimed = {};
    this.housing = (typeof HousingSys !== 'undefined') ? HousingSys.createDefaultHousing() : null;
    this.progress = { kills: 0, bossKills: 0, enhances: 0, maxCombo: 0, coopGames: 0 };

    for (const h of HEROES) {
      this.heroes[h.id] = this.createHeroRecord(h);
      this.computeHeroStats(h.id);
      this.heroes[h.id].hp = this.heroes[h.id].stats.maxHp;
      this.heroes[h.id].mp = this.heroes[h.id].stats.maxMp;
    }

    // Starter Shared Bag using STRICTLY the 8 valid weapon types + armor/accessories
    this.bag.push(
      LootSys.generate(2, 'helmet', 2, 0),
      LootSys.generate(2, 'boots', 2, 0),
      LootSys.generate(2, 'ring', 2, 0),
      LootSys.generate(2, 'amulet', 2, 0),
      LootSys.generate(3, 'weapon', 2, 0, 'greatsword'),
      LootSys.generate(3, 'weapon', 2, 0, 'dagger'),
      LootSys.generate(3, 'weapon', 2, 0, 'staff'),
      LootSys.generate(3, 'weapon', 2, 0, 'bow'),
      LootSys.generate(3, 'weapon', 2, 0, 'book'),
      LootSys.generate(3, 'armor', 2, 0)
    );
  },

  syncChapterProgression() {
    const maxChCap = (typeof MAX_CHAPTER_ID !== 'undefined') ? MAX_CHAPTER_ID : 7;
    const riftId = (typeof RIFT_MAP_ID !== 'undefined') ? RIFT_MAP_ID : 8;
    this.defeatedBossMaps = this.defeatedBossMaps || {};
    const list = new Set(Array.isArray(this.defeatedBosses) ? this.defeatedBosses.map(Number).filter(n => n >= 1 && n <= maxChCap) : []);
    for (let id = 1; id <= maxChCap; id++) {
      if (this.defeatedBossMaps[id]) list.add(id);
    }
    this.defeatedBosses = [...list].sort((a, b) => a - b);
    for (const id of this.defeatedBosses) this.defeatedBossMaps[id] = true;

    this.unlockedMaps = { 0: true, 1: true, [riftId]: true };
    let maxCh = 1;
    for (let ch = 2; ch <= maxChCap; ch++) {
      if (this.defeatedBossMaps[ch - 1] || this.defeatedBossMaps[ch]) {
        this.unlockedMaps[ch] = true;
        maxCh = ch;
      } else {
        delete this.unlockedMaps[ch];
      }
    }
    this.maxUnlockedChapter = maxCh;
  },

  recordBossDefeat(mapId) {
    const maxChCap = (typeof MAX_CHAPTER_ID !== 'undefined') ? MAX_CHAPTER_ID : 7;
    const id = Number(mapId);
    if (!(id >= 1 && id <= maxChCap)) return { wasFirst: false, nextMapId: null };
    this.defeatedBossMaps = this.defeatedBossMaps || {};
    const wasFirst = !this.defeatedBossMaps[id];
    this.defeatedBossMaps[id] = true;
    this.syncChapterProgression();
    const nextMapId = id < maxChCap ? id + 1 : null;
    this.save(false);
    return { wasFirst, nextMapId };
  },

  isMapUnlocked(mapId) {
    const maxChCap = (typeof MAX_CHAPTER_ID !== 'undefined') ? MAX_CHAPTER_ID : 7;
    const riftId = (typeof RIFT_MAP_ID !== 'undefined') ? RIFT_MAP_ID : 8;
    const id = Number(mapId);
    if (id === 0 || id === 1 || id === riftId) return true;
    if (id >= 2 && id <= maxChCap) {
      return !!(this.defeatedBossMaps && (this.defeatedBossMaps[id - 1] || this.defeatedBossMaps[id]));
    }
    return false;
  },

  getBestiaryBonuses() {
    const b = { hp: 0, atk: 0, def: 0, crit: 0, critDmg: 0, spd: 0, lifesteal: 0 };
    for (const entry of BESTIARY_DEFS) {
      if ((this.bestiary[entry.id] || 0) >= entry.target) {
        b[entry.bonusKey] = (b[entry.bonusKey] || 0) + entry.bonusVal;
      }
    }
    return b;
  },

  getAchievementBonuses() {
    const b = { hp: 0, atk: 0, def: 0, crit: 0, critDmg: 0, spd: 0, lifesteal: 0 };
    for (const ach of ACHIEVEMENTS) {
      if (this.achievements[ach.id]) {
        b[ach.bonusKey] = (b[ach.bonusKey] || 0) + ach.bonusVal;
      }
    }
    return b;
  },

  checkAchievements() {
    let unlockedAny = false;
    for (const ach of ACHIEVEMENTS) {
      if (!this.achievements[ach.id] && ach.check(this)) {
        this.achievements[ach.id] = true;
        unlockedAny = true;
        if (typeof SFX !== 'undefined') SFX.play('lvl');
        if (typeof UI !== 'undefined' && UI.toast) {
          UI.toast(`🏆 Mở khóa Thành Tựu [${ach.name}]! ${ach.bonusLabel}`, 'text-amber-300');
        }
      }
    }
    if (unlockedAny && this.activeHeroId) this.computeHeroStats(this.activeHeroId);
  },

  getHeroSetCounts(heroId) {
    const counts = {};
    const hd = this.heroes[heroId];
    if (!hd) return counts;
    for (const sl of EQUIP_SLOTS) {
      const it = hd.equip[sl.key];
      if (it && it.setId) counts[it.setId] = (counts[it.setId] || 0) + 1;
    }
    return counts;
  },

  computeHeroStats(heroId) {
    const def = getHeroDef(heroId);
    const hd = this.heroes[heroId];
    if (!hd) return null;

    const best = this.getBestiaryBonuses();
    const ach = this.getAchievementBonuses();
    const setCounts = this.getHeroSetCounts(heroId);

    let hp = def.base.hp + (hd.level - 1) * 26 + best.hp + ach.hp;
    let atk = def.base.atk + (hd.level - 1) * 4.3 + best.atk + ach.atk;
    let defVal = def.base.def + (hd.level - 1) * 1.45 + best.def + ach.def;
    let crit = def.base.crit + (heroId === 'vesper' ? 10 : 0) + best.crit + ach.crit;
    let critDmg = def.base.critDmg + best.critDmg + ach.critDmg;
    let atkSpdPct = (heroId === 'sylvan' ? 12 : 0);
    let spd = def.base.spd + (heroId === 'sylvan' ? 22 : 0) + best.spd + ach.spd;
    let lifesteal = (heroId === 'vlad' ? 1.5 : 0) + best.lifesteal + ach.lifesteal;
    let cdr = (heroId === 'lyra' ? 10 : 0) + (heroId === 'nova' ? 15 : 0);

    // Skill Evolution Tree Passive Stat Bonuses (BASIC branch perks)
    if (typeof SkillTreeSys !== 'undefined' && hd.skillLevels) {
      const bm = SkillTreeSys.getSkillMods(heroId, hd.skillLevels, hd.skillBranches, 'BASIC');
      if (bm.branch === 'A') {
        if (heroId === 'kael' || heroId === 'sylvan' || heroId === 'vance') atkSpdPct += 18 * bm.branchPower;
        if (heroId === 'vesper') crit += 15 * bm.branchPower;
        if (heroId === 'ragnar') lifesteal += 8 * bm.branchPower;
        if (heroId === 'vlad') { lifesteal += 1.5 * bm.branchPower; atkSpdPct += 12 * bm.branchPower; }
      } else if (bm.branch === 'B') {
        if (heroId === 'vance') critDmg += 45 * bm.branchPower;
      }
    }

    let weaponMeta = getWeaponMeta(def.weaponType);

    for (const sl of EQUIP_SLOTS) {
      const it = hd.equip[sl.key];
      if (!it) continue;
      if (sl.key === 'weapon' && (it.weaponType || it.subType)) {
        weaponMeta = getWeaponMeta(it.weaponType || it.subType);
      }
      const m = LootSys.itemStatsMap(it);
      hp += m.hp; atk += m.atk; defVal += m.def;
      crit += m.crit; critDmg += m.critDmg;
      atkSpdPct += m.atkSpd; spd += m.spd;
      lifesteal += m.lifesteal; cdr += m.cdr;
    }

    // Set Bonuses (2 / 4 / 6 Pieces!)
    const sets = {
      holy2: (setCounts.set_holy || 0) >= 2, holy4: (setCounts.set_holy || 0) >= 4, holy6: (setCounts.set_holy || 0) >= 6,
      blood2: (setCounts.set_blood || 0) >= 2, blood4: (setCounts.set_blood || 0) >= 4, blood6: (setCounts.set_blood || 0) >= 6,
      storm2: (setCounts.set_storm || 0) >= 2, storm4: (setCounts.set_storm || 0) >= 4, storm6: (setCounts.set_storm || 0) >= 6,
      void2: (setCounts.set_void || 0) >= 2, void4: (setCounts.set_void || 0) >= 4, void6: (setCounts.set_void || 0) >= 6
    };
    if (sets.holy2) { hp *= 1.15; defVal *= 1.12; }
    if (sets.holy6) { atk *= 1.30; }
    if (sets.blood2) { crit += 10; lifesteal += 5; }
    if (sets.blood4) { critDmg += 45; }
    if (sets.storm2) { atkSpdPct += 18; spd += 28; }
    if (sets.storm4) { cdr += 18; }
    if (sets.void2) { atk *= 1.22; }

    // Innate Hero Weapon Mastery Bonuses (always active with each hero's weapon class!)
    if (heroId === 'vesper') atkSpdPct += 18;
    if (heroId === 'vance') critDmg += 20;

    // Seraphina 10-minute Blessing Bonuses
    if (this.blessing && this.blessing.rem > 0) {
      if (this.blessing.id === 'war') { atk *= 1.20; crit += 10; }
      else if (this.blessing.id === 'aegis') { hp *= 1.25; defVal *= 1.15; }
    }

    // Devil's Bargain 3-minute Pact Modifiers
    if (this.devilPact && this.devilPact.rem > 0) {
      if (this.devilPact.id === 'glass_loot') hp *= 0.5;
      else if (this.devilPact.id === 'no_dash_crit') critDmg += 150;
      else if (this.devilPact.id === 'berserk_pact') { atk *= 1.65; cdr += 25; }
    }

    const baseMp = def.roleKey === 'mage' ? 155 : def.roleKey === 'summoner' ? 140 : def.roleKey === 'fighter' ? 110 : 120;
    const baseMpRegen = def.roleKey === 'mage' ? 9.2 : def.roleKey === 'summoner' ? 7.8 : 6.8;
    const maxMp = Math.round(baseMp + (hd.level - 1) * 6 + (sets.void2 ? 30 : 0) + (sets.storm2 ? 20 : 0));
    const mpRegen = Math.round((baseMpRegen + (sets.storm4 ? 2.5 : 0)) * 10) / 10;

    const atkSpd = Math.round(def.base.atkSpd * weaponMeta.spd * (1 + atkSpdPct / 100) * 100) / 100;
    const stats = {
      maxHp: Math.max(50, Math.round(hp)),
      maxMp: Math.max(60, maxMp),
      mpRegen,
      atk: Math.round(atk),
      def: Math.round(defVal),
      crit: Math.min(100, Math.round(crit * 10) / 10),
      critDmg: Math.round(critDmg),
      atkSpd,
      spd: Math.min(560, Math.round(spd)),
      lifesteal: Math.min(65, Math.round(lifesteal * 10) / 10),
      cdr: Math.min(70, Math.round(cdr * 10) / 10),
      range: weaponMeta.range,
      ranged: weaponMeta.ranged,
      weaponType: weaponMeta.id,
      weaponName: weaponMeta.name,
      weaponShape: weaponMeta.shape,
      setCounts,
      sets
    };
    stats.cp = Math.round(stats.atk * 5 + stats.maxHp * 0.55 + stats.def * 6 + stats.crit * 14 + stats.critDmg * 2.5 + stats.atkSpd * 90 + stats.lifesteal * 18 + stats.cdr * 10);
    hd.stats = stats;
    if (hd.hp > stats.maxHp) hd.hp = stats.maxHp;
    if (typeof hd.mp !== 'number' || isNaN(hd.mp)) hd.mp = stats.maxMp;
    if (hd.mp > stats.maxMp) hd.mp = stats.maxMp;
    return stats;
  },

  /* ==================== MAIN STORY QUEST HELPERS ==================== */
  getCurrentStoryQuest() {
    return STORY_QUESTS.find(q => !this.storyClaimed[q.id]) || null;
  },

  isStoryQuestComplete(q) {
    if (!q) return false;
    return !!this.defeatedBossMaps[q.chapter];
  },

  hasClaimableStory() {
    const q = this.getCurrentStoryQuest();
    return q && this.isStoryQuestComplete(q);
  },

  claimStoryQuest(qid) {
    const q = STORY_QUESTS.find(x => x.id === qid);
    if (!q || this.storyClaimed[qid] || !this.isStoryQuestComplete(q)) return false;
    if ((q.rewardItem || q.rewardUnique || q.rewardWeapon) && this.bag.length >= MAX_BAG_SIZE) {
      UI.toast(`Túi đồ đã đầy (${MAX_BAG_SIZE}/${MAX_BAG_SIZE}), hãy dọn bớt trước khi nhận thưởng!`, 'text-rose-400');
      return false;
    }
    this.storyClaimed[qid] = true;
    const nextQ = STORY_QUESTS.find(x => x.chapter === q.chapter + 1);
    if (nextQ) this.storyAccepted[nextQ.id] = true;

    this.gold += q.rewardGold || 0;
    this.essence += q.rewardEss || 0;
    const hDef = getHeroDef(this.activeHeroId);
    const lv = this.heroes[this.activeHeroId] ? this.heroes[this.activeHeroId].level : 1;

    if (q.rewardUnique) {
      const it = LootSys.createUnique(q.rewardUnique, Math.max(lv, 20));
      this.bag.push(it);
      UI.toast(`🔥 Nhận Vũ Khí Thần Thoại: ${it.name}!`, 'text-orange-300');
    } else if (q.rewardWeapon) {
      const it = LootSys.generate(Math.max(lv, q.chapter * 12), 'weapon', q.rewardWeapon, 80, hDef.weaponType);
      this.bag.push(it);
      UI.toast(`⚔️ Nhận Vũ Khí thưởng: ${it.name}!`, 'text-amber-300');
    } else if (q.rewardItem) {
      const it = LootSys.generate(Math.max(lv, q.chapter * 12), q.rewardItem.slot, q.rewardItem.minRar, 60);
      this.bag.push(it);
      UI.toast(`🎁 Nhận thưởng cốt truyện: ${it.name}!`, 'text-emerald-300');
    }
    SFX.play('lvl');
    this.save(false);
    return true;
  },

  normalizeItem(it) {
    if (!it) return null;
    if (it.slot === 'weapon') {
      const wt = getWeaponMeta(it.weaponType || it.subType);
      it.weaponType = wt.id;
      it.subType = wt.name;
      if (it.isDefault) it.locked = true;
    }
    if (typeof it.sockets !== 'number') it.sockets = it.rarity >= 5 ? 3 : it.rarity >= 4 ? 2 : it.rarity >= 2 ? 1 : 0;
    if (!Array.isArray(it.gems)) it.gems = [];
    if (it.rarity >= 3 && !it.setId) it.setId = SET_IDS[it.uid.length % SET_IDS.length];
    return it;
  },

  /* ==================== SKILL EVOLUTION TREE HELPERS ==================== */
  upgradeHeroSkill(heroId, slot, chosenBranch = null) {
    const hd = this.heroes[heroId];
    if (!hd || typeof SkillTreeSys === 'undefined') return false;
    if (!SkillTreeSys.SLOTS.includes(slot) || (hd.skillPoints || 0) <= 0) return false;
    hd.skillLevels = hd.skillLevels || { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 };
    hd.skillBranches = hd.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null };

    const curLv = hd.skillLevels[slot] || 0;
    const maxLv = SkillTreeSys.getMaxLv(slot);
    if (curLv >= maxLv) return false;

    const nextLv = curLv + 1;
    const branchAt = SkillTreeSys.getBranchMilestone(slot);
    if (nextLv === branchAt) {
      if (chosenBranch !== 'A' && chosenBranch !== 'B') return false;
      hd.skillBranches[slot] = chosenBranch;
    }

    hd.skillLevels[slot] = nextLv;
    hd.skillPoints = Math.max(0, (hd.skillPoints || 0) - 1);
    this.computeHeroStats(heroId);
    this.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) {
      NetMgr.syncHeroStats();
    }
    return true;
  },

  respecHeroSkills(heroId) {
    const hd = this.heroes[heroId];
    if (!hd || typeof SkillTreeSys === 'undefined') return 0;
    const spent = SkillTreeSys.getSpentPoints(hd.skillLevels);
    hd.alloc = { str: 0, agi: 0, int: 0, vit: 0 };
    hd.statPts = 0;
    if (spent <= 0) return 0;
    hd.skillLevels = { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 };
    hd.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null };
    hd.skillPoints = (hd.skillPoints || 0) + spent;
    this.computeHeroStats(heroId);
    this.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) {
      NetMgr.syncHeroStats();
    }
    return spent;
  },

  grantSteleSkillPoint(mapId) {
    this.steleClaimed = this.steleClaimed || {};
    if (this.steleClaimed[mapId]) return false;
    this.steleClaimed[mapId] = true;
    for (const h of HEROES) {
      if (this.heroes[h.id]) {
        this.heroes[h.id].skillPoints = (this.heroes[h.id].skillPoints || 0) + 1;
      }
    }
    this.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) {
      NetMgr.syncHeroStats();
    }
    return true;
  },

  addFurniture(itemId, count = 1) {
    if (typeof HousingSys === 'undefined' || !FURNITURE_BY_ID[itemId]) return false;
    if (!this.housing) this.housing = HousingSys.createDefaultHousing();
    const def = FURNITURE_BY_ID[itemId];
    if (def.placement === 'floor_style') {
      this.housing.unlockedFloors = this.housing.unlockedFloors || { wood_warm: true };
      this.housing.unlockedFloors[def.floorKey] = true;
    } else {
      this.housing.owned = this.housing.owned || {};
      this.housing.owned[itemId] = (this.housing.owned[itemId] || 0) + Math.max(1, count);
    }
    this.save(false);
    return true;
  },

  buyFurniture(itemId) {
    if (typeof HousingSys === 'undefined' || !FURNITURE_BY_ID[itemId]) return { ok: false, msg: 'Vật phẩm không tồn tại!' };
    const def = FURNITURE_BY_ID[itemId];
    if (!def.shop || def.price <= 0) return { ok: false, msg: 'Món này không bán tại tiệm!' };
    if (!this.housing) this.housing = HousingSys.createDefaultHousing();
    if (def.placement === 'floor_style' && HousingSys.isFloorUnlocked(this.housing, def.floorKey)) {
      return { ok: false, msg: 'Bạn đã sở hữu kiểu sàn này rồi!' };
    }
    if (this.gold < def.price) return { ok: false, msg: `Cần 🪙 ${fmt(def.price)} Vàng!` };
    this.gold -= def.price;
    this.addFurniture(itemId, 1);
    return { ok: true, def };
  },

  /** One-time hard wipe of ALL legacy game keys from localStorage & sessionStorage */
  wipeLegacyStorage() {
    const matchRe = /aetheria|save|game|player|inventory|hero/i;
    const sweep = (storage) => {
      if (!storage) return;
      try {
        const toDel = [];
        for (let i = 0; i < storage.length; i++) {
          const k = storage.key(i);
          if (k && matchRe.test(k)) toDel.push(k);
        }
        for (const k of toDel) storage.removeItem(k);
      } catch (e) {}
    };
    if (typeof localStorage !== 'undefined') sweep(localStorage);
    if (typeof sessionStorage !== 'undefined') sweep(sessionStorage);
  },

  save(notify = false) {
    try {
      const payload = {
        schemaVersion: SAVE_SCHEMA_VERSION,
        saveSchemaVersion: 10,
        activeHeroId: this.activeHeroId,
        currentMapId: this.currentMapId,
        unlockedMaps: this.unlockedMaps,
        defeatedBossMaps: this.defeatedBossMaps,
        defeatedBosses: this.defeatedBosses,
        maxUnlockedChapter: this.maxUnlockedChapter,
        bossRespawnAt: this.bossRespawnAt,
        gold: this.gold, essence: this.essence, potions: this.potions, goldenKeys: this.goldenKeys,
        worldTier: this.worldTier, maxWorldTier: this.maxWorldTier,
        bag: this.bag, bossMats: this.bossMats, bestiary: this.bestiary,
        storyClaimed: this.storyClaimed, storyAccepted: this.storyAccepted,
        rescuedLore: this.rescuedLore, blessing: this.blessing, devilPact: this.devilPact,
        gems: this.gems, maxRiftFloor: this.maxRiftFloor, achievements: this.achievements,
        steleClaimed: this.steleClaimed,
        housing: this.housing,
        progress: this.progress,
        onboardingDismissed: !!this.onboardingDismissed,
        settings: this.settings,
        heroes: Object.fromEntries(HEROES.map(h => {
          const hd = this.heroes[h.id];
          return [h.id, {
            id: hd.id, level: hd.level, exp: hd.exp, expNext: hd.expNext,
            statPts: hd.statPts || 0, alloc: hd.alloc || { str: 0, agi: 0, int: 0, vit: 0 },
            skillPoints: hd.skillPoints || 0,
            skillLevels: hd.skillLevels || { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 },
            skillBranches: hd.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null },
            hp: hd.hp, mp: hd.mp, equip: hd.equip
          }];
        }))
      };
      if (typeof Security !== 'undefined') {
        Security.secureSave(this.KEY, payload);
      } else {
        localStorage.setItem(this.KEY, JSON.stringify(payload));
      }
      this.hasExistingSave = true;
      if (notify) UI.toast('💾 Đã lưu bảo mật toàn bộ 12 tướng, 7 Chương, Sổ Quái Vật & kho đồ!', 'text-emerald-300');
    } catch (e) {}
  },

  load() {
    try {
      let d = null;
      const hasNewKey = (typeof localStorage !== 'undefined') && !!localStorage.getItem(this.KEY);
      if (hasNewKey) {
        if (typeof Security !== 'undefined') {
          d = Security.secureLoad(this.KEY);
        } else {
          const raw = localStorage.getItem(this.KEY);
          if (raw) d = JSON.parse(raw);
        }
      }

      // STRICT HARD WIPE: if new key missing OR schemaVersion !== SAVE_SCHEMA_VERSION, wipe ALL old storage keys ONCE!
      if (!d || d.schemaVersion !== SAVE_SCHEMA_VERSION) {
        this.wipeLegacyStorage();
        this.createFresh();
        this.save(false); // Persist fresh v3_single_weapon_wipe immediately so subsequent F5 reloads keep new progress!
        this.hasExistingSave = false;
        return false;
      }

      this.createFresh();
      this.hasExistingSave = true;
      this.schemaVersion = SAVE_SCHEMA_VERSION;
      this.onboardingDismissed = !!d.onboardingDismissed;
      if (d.settings) {
        this.settings = { ...this.settings, ...d.settings };
        if (!GRAPHICS_PRESETS[this.settings.quality]) this.settings.quality = detectDefaultGraphicsQuality();
        if (!['auto', 'always', 'off'].includes(this.settings.controlMode)) this.settings.controlMode = 'auto';
        if (typeof Pools !== 'undefined' && Pools.applyQuality) Pools.applyQuality(this.getQualityCaps());
        if (typeof SFX !== 'undefined') {
          if (SFX.setSfxVol) SFX.setSfxVol(this.settings.sfxVol);
          if (SFX.setBgmVol) SFX.setBgmVol(this.settings.bgmVol);
        }
      }
      this.activeHeroId = d.activeHeroId && this.heroes[d.activeHeroId] ? d.activeHeroId : 'kael';
      const rawMapId = typeof d.currentMapId === 'number' ? d.currentMapId : 0;
      this.currentMapId = MAPS.some(mm => mm.id === rawMapId) ? rawMapId : 0;
      if (d.unlockedMaps) this.unlockedMaps = { 0: true, 1: true, ...d.unlockedMaps };
      if (d.defeatedBossMaps) this.defeatedBossMaps = { ...d.defeatedBossMaps };
      if (Array.isArray(d.defeatedBosses)) this.defeatedBosses = d.defeatedBosses.map(Number);
      this.syncChapterProgression();
      if (!this.isMapUnlocked(this.currentMapId)) this.currentMapId = 0;
      if (d.bossRespawnAt) this.bossRespawnAt = { ...d.bossRespawnAt };
      this.gold = d.gold ?? 900;
      this.essence = d.essence ?? 180;
      this.potions = d.potions ?? 6;
      this.goldenKeys = d.goldenKeys ?? 0;
      this.worldTier = d.worldTier ?? 1;
      this.maxWorldTier = d.maxWorldTier ?? 1;
      if (Array.isArray(d.bag)) this.bag = d.bag.map(it => this.normalizeItem(it)).filter(Boolean);
      if (d.bossMats) this.bossMats = { ...this.bossMats, ...d.bossMats };
      if (d.bestiary) this.bestiary = { ...this.bestiary, ...d.bestiary };
      if (d.storyClaimed) this.storyClaimed = { ...d.storyClaimed };
      if (d.storyAccepted) this.storyAccepted = { st_ch1: true, ...d.storyAccepted };
      if (d.rescuedLore) this.rescuedLore = { ...d.rescuedLore };
      if (d.blessing) this.blessing = d.blessing;
      if (d.devilPact) this.devilPact = d.devilPact;
      if (Array.isArray(d.gems)) this.gems = d.gems;
      if (typeof d.maxRiftFloor === 'number') this.maxRiftFloor = d.maxRiftFloor;
      if (d.achievements) this.achievements = { ...d.achievements };
      if (d.steleClaimed) this.steleClaimed = { ...d.steleClaimed };
      if (typeof HousingSys !== 'undefined') {
        this.housing = HousingSys.normalizeHousing(d.housing);
      }
      if (d.progress) this.progress = { ...this.progress, ...d.progress };
      this.saveSchemaVersion = 10;

      const steleBonus = Object.keys(this.steleClaimed || {}).length;
      if (d.heroes) {
        for (const h of HEROES) {
          if (d.heroes[h.id]) {
            const rawHero = d.heroes[h.id];
            const merged = { ...this.heroes[h.id], ...rawHero };
            merged.skillLevels = { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0, ...(rawHero.skillLevels || {}) };
            merged.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, ...(rawHero.skillBranches || {}) };
            merged.skillPoints = typeof rawHero.skillPoints === 'number'
              ? rawHero.skillPoints
              : Math.max(0, (merged.level || 1) - 1) + steleBonus;
            for (const sl of EQUIP_SLOTS) {
              if (merged.equip && merged.equip[sl.key]) {
                merged.equip[sl.key] = this.normalizeItem(merged.equip[sl.key]);
                // Enforce strict 1-weapon-per-hero on load: if incompatible, move to bag & equip locked default weapon
                if (sl.key === 'weapon' && !canHeroEquipWeapon(h, merged.equip.weapon)) {
                  if (this.bag.length < MAX_BAG_SIZE) this.bag.push(merged.equip.weapon);
                  merged.equip.weapon = LootSys.createDefaultWeapon(h);
                }
              }
            }
            if (!merged.equip || !merged.equip.weapon) {
              merged.equip = merged.equip || {};
              merged.equip.weapon = LootSys.createDefaultWeapon(h);
            }
            this.heroes[h.id] = merged;
          }
          this.computeHeroStats(h.id);
        }
      }
      return true;
    } catch (e) {
      this.wipeLegacyStorage();
      this.createFresh();
      this.save(false);
      this.hasExistingSave = false;
      return false;
    }
  }
};
