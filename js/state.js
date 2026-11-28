/* ============================================================================
   ITEM GENERATOR, MYTHIC UNIQUES, COMBAT POWER & 12-HERO ACCOUNT STATE
   ============================================================================ */
const LootSys = {
  uid: 1,
  PREFIX: ['Thánh Quang', 'Bóng Đêm', 'Tinh Tú', 'Rừng Xanh', 'Tử Linh', 'Cuồng Nộ', 'Băng Giá', 'Hư Không', 'Long Tộc', 'Cơ Khí'],

  generate(level, forcedSlot = null, minRar = 0, mf = 0, forcedWeaponType = null) {
    const roll = Math.random() * 100 - mf * 0.08;
    let r = roll < 0.9 ? 6 : roll < 3.4 ? 5 : roll < 10 ? 4 : roll < 23 ? 3 : roll < 46 ? 2 : roll < 73 ? 1 : 0;
    r = Math.max(r, minRar);
    const rar = RARITIES[r];
    const slotObj = forcedSlot ? EQUIP_SLOTS.find(s => s.key === forcedSlot) : EQUIP_SLOTS[randInt(0, EQUIP_SLOTS.length - 1)];
    const slot = slotObj.key;
    const pre = this.PREFIX[randInt(0, this.PREFIX.length - 1)];

    let subType = null, name = '', mainStat = {};
    if (slot === 'weapon') {
      const wt = forcedWeaponType
        ? (WEAPON_SUBTYPES.find(w => w.name === forcedWeaponType) || WEAPON_SUBTYPES[0])
        : WEAPON_SUBTYPES[randInt(0, WEAPON_SUBTYPES.length - 1)];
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

    return {
      uid: 'it_' + Date.now() + '_' + (this.uid++),
      slot, subType, name, rarity: r, level, enhance: 0, locked: false,
      mainStat, substats
    };
  },

  /** Signature Mythic / Primal Unique Weapon using custom inferno_blade.png! */
  createUnique(uniqueId, level = 15) {
    const isPrimal = uniqueId === 'inferno_blade_primal';
    const r = isPrimal ? 6 : 5;
    const rar = RARITIES[r];
    return {
      uid: 'unq_' + Date.now() + '_' + (this.uid++),
      slot: 'weapon',
      subType: 'Đại Kiếm',
      customSprite: 'inferno_blade',
      uniqueEffect: 'inferno_wave',
      uniqueDesc: '🔥 Cổ Ngữ Hỏa Ngục: Đòn đánh luôn gây Thiêu Đốt và mỗi 3 đòn tung Sóng Lửa Dung Nham (200% ATK)!',
      name: isPrimal ? 'Hỏa Ngục Đại Kiếm [Nguyên Sơ]' : 'Hỏa Ngục Đại Kiếm',
      rarity: r,
      level: Math.max(10, level),
      enhance: isPrimal ? 5 : 2,
      locked: true,
      mainStat: {
        key: 'atk', label: 'Công (ATK)',
        val: Math.round((28 + level * 4.5) * rar.mult * 1.4), sfx: ''
      },
      substats: [
        { key: 'crit',      label: 'Chí Mạng',    val: isPrimal ? 16 : 12, sfx: '%' },
        { key: 'critDmg',   label: 'ST Chí Mạng', val: isPrimal ? 68 : 48, sfx: '%' },
        { key: 'atkSpd',    label: 'Tốc Đánh',    val: isPrimal ? 22 : 16, sfx: '%' },
        { key: 'lifesteal', label: 'Hút Máu',     val: isPrimal ? 8  : 5.5, sfx: '%' },
        { key: 'hp',        label: 'Máu (HP)',    val: Math.round((160 + level * 18) * (isPrimal ? 1.4 : 1)), sfx: '' },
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
   ACCOUNT PERSISTENCE (12 HEROES + 60-SLOT SHARED BAG + QUESTS + STATS)
   ============================================================================ */
const Account = {
  KEY: 'aetheria_chronicles_v4_save',
  LEGACY_KEY: 'aetheria_chronicles_v3_save',
  activeHeroId: 'kael',
  gold: 800,
  essence: 160,
  potions: 6,
  worldTier: 1,
  maxWorldTier: 1,
  bag: [],
  heroes: {},
  progress: { kills: 0, bossKills: 0, treantKills: 0, magmaKills: 0, enhances: 0, maxCombo: 0 },
  claimedQuests: {},

  createHeroRecord(h) {
    const startWep = LootSys.generate(1, 'weapon', 1, 0, h.weaponPref);
    startWep.name = `${h.weaponPref} Khởi Nguyên`;
    const startArm = LootSys.generate(1, 'armor', 0, 0);
    startArm.name = `Giáp Tập Sự`;
    return {
      id: h.id, level: 1, exp: 0, expNext: 100, statPts: 3,
      alloc: { str: 0, agi: 0, int: 0, vit: 0 },
      hp: h.base.hp + 100,
      x: 4500, y: 4500,
      equip: { weapon: startWep, armor: startArm, helmet: null, boots: null, ring: null, amulet: null }
    };
  },

  createFresh() {
    this.activeHeroId = 'kael';
    this.gold = 800;
    this.essence = 160;
    this.potions = 6;
    this.worldTier = 1;
    this.maxWorldTier = 1;
    this.bag = [];
    this.heroes = {};
    this.progress = { kills: 0, bossKills: 0, treantKills: 0, magmaKills: 0, enhances: 0, maxCombo: 0 };
    this.claimedQuests = {};

    for (const h of HEROES) {
      this.heroes[h.id] = this.createHeroRecord(h);
      this.computeHeroStats(h.id);
      this.heroes[h.id].hp = this.heroes[h.id].stats.maxHp;
    }

    // Starter Shared Bag items across all weapon classes & slots
    this.bag.push(
      LootSys.generate(2, 'helmet', 2, 0),
      LootSys.generate(2, 'boots', 2, 0),
      LootSys.generate(2, 'ring', 3, 0),
      LootSys.generate(2, 'amulet', 3, 0),
      LootSys.generate(3, 'weapon', 3, 0, 'Kiếm'),
      LootSys.generate(3, 'weapon', 4, 0, 'Trượng'),
      LootSys.generate(3, 'weapon', 3, 0, 'Súng Lục'),
      LootSys.generate(3, 'weapon', 3, 0, 'Súng Plasma'),
      LootSys.generate(3, 'weapon', 3, 0, 'Quyền Thủ'),
      LootSys.generate(3, 'armor', 3, 0)
    );
  },

  computeHeroStats(heroId) {
    const def = getHeroDef(heroId);
    const hd = this.heroes[heroId];
    if (!hd) return null;

    let hp = def.base.hp + (hd.level - 1) * 26 + hd.alloc.vit * 32;
    let atk = def.base.atk + (hd.level - 1) * 4.3 + hd.alloc.str * 4.6 + hd.alloc.int * 3.6;
    let defVal = def.base.def + (hd.level - 1) * 1.45 + hd.alloc.vit * 1.6;
    let crit = def.base.crit + hd.alloc.agi * 0.65 + (heroId === 'vesper' ? 10 : 0);
    let critDmg = def.base.critDmg + hd.alloc.str * 1.5;
    let atkSpdPct = hd.alloc.agi * 1.4 + (heroId === 'sylvan' ? 12 : 0);
    let spd = def.base.spd + hd.alloc.agi * 1.3 + (heroId === 'sylvan' ? 22 : 0);
    let lifesteal = heroId === 'vlad' ? 12 : 0;
    let cdr = hd.alloc.int * 0.9 + (heroId === 'lyra' ? 10 : 0) + (heroId === 'nova' ? 15 : 0);

    let weaponMeta = WEAPON_SUBTYPES.find(w => w.name === def.weaponPref) || WEAPON_SUBTYPES[0];
    for (const sl of EQUIP_SLOTS) {
      const it = hd.equip[sl.key];
      if (!it) continue;
      if (sl.key === 'weapon' && it.subType) {
        weaponMeta = WEAPON_SUBTYPES.find(w => w.name === it.subType) || weaponMeta;
      }
      const m = LootSys.itemStatsMap(it);
      hp += m.hp; atk += m.atk; defVal += m.def;
      crit += m.crit; critDmg += m.critDmg;
      atkSpdPct += m.atkSpd; spd += m.spd;
      lifesteal += m.lifesteal; cdr += m.cdr;
    }

    const atkSpd = Math.round(def.base.atkSpd * weaponMeta.spd * (1 + atkSpdPct / 100) * 100) / 100;
    const stats = {
      maxHp: Math.round(hp),
      atk: Math.round(atk),
      def: Math.round(defVal),
      crit: Math.min(100, Math.round(crit * 10) / 10),
      critDmg: Math.round(critDmg),
      atkSpd,
      spd: Math.min(520, Math.round(spd)),
      lifesteal: Math.min(55, Math.round(lifesteal * 10) / 10),
      cdr: Math.min(62, Math.round(cdr * 10) / 10),
      range: weaponMeta.range,
      ranged: weaponMeta.ranged,
      weaponType: weaponMeta.name
    };
    stats.cp = Math.round(stats.atk * 5 + stats.maxHp * 0.55 + stats.def * 6 + stats.crit * 14 + stats.critDmg * 2.5 + stats.atkSpd * 90 + stats.lifesteal * 18 + stats.cdr * 10);
    hd.stats = stats;
    if (hd.hp > stats.maxHp) hd.hp = stats.maxHp;
    return stats;
  },

  hasClaimableQuest() {
    return QUEST_DEFS.some(q => !this.claimedQuests[q.id] && (this.progress[q.statKey] || 0) >= q.target);
  },

  getNextActiveQuest() {
    return QUEST_DEFS.find(q => !this.claimedQuests[q.id]) || null;
  },

  claimQuest(qid) {
    const q = QUEST_DEFS.find(x => x.id === qid);
    if (!q || this.claimedQuests[qid]) return false;
    if ((this.progress[q.statKey] || 0) < q.target) return false;
    if ((q.rewardItem || q.rewardUnique) && this.bag.length >= 60) {
      UI.toast('Túi đồ đã đầy (60/60), hãy dọn bớt trước khi nhận thưởng!', 'text-rose-400');
      return false;
    }
    this.claimedQuests[qid] = true;
    this.gold += q.rewardGold || 0;
    this.essence += q.rewardEss || 0;

    const lv = this.heroes[this.activeHeroId] ? this.heroes[this.activeHeroId].level : 1;
    if (q.rewardUnique) {
      const it = LootSys.createUnique(q.rewardUnique, Math.max(lv, 15));
      this.bag.push(it);
      UI.toast(`🔥 Nhận Vũ Khí Thần Thoại: ${it.name}!`, 'text-amber-300');
    } else if (q.rewardItem) {
      const it = LootSys.generate(Math.max(lv, 5), q.rewardItem.slot, q.rewardItem.minRar, 40);
      this.bag.push(it);
      UI.toast(`🎁 Nhận thưởng nhiệm vụ: ${it.name}!`, 'text-emerald-300');
    }
    SFX.play('lvl');
    this.save(false);
    return true;
  },

  save(notify = false) {
    try {
      const payload = {
        activeHeroId: this.activeHeroId,
        gold: this.gold, essence: this.essence, potions: this.potions,
        worldTier: this.worldTier, maxWorldTier: this.maxWorldTier,
        bag: this.bag,
        progress: this.progress,
        claimedQuests: this.claimedQuests,
        heroes: Object.fromEntries(HEROES.map(h => {
          const hd = this.heroes[h.id];
          return [h.id, {
            id: hd.id, level: hd.level, exp: hd.exp, expNext: hd.expNext,
            statPts: hd.statPts, alloc: hd.alloc, hp: hd.hp, x: hd.x, y: hd.y, equip: hd.equip
          }];
        }))
      };
      localStorage.setItem(this.KEY, JSON.stringify(payload));
      if (notify) UI.toast('💾 Đã lưu toàn bộ 12 tướng, nhiệm vụ & kho đồ!', 'text-emerald-300');
    } catch (e) {}
  },

  load() {
    try {
      const raw = localStorage.getItem(this.KEY) || localStorage.getItem(this.LEGACY_KEY);
      if (!raw) { this.createFresh(); return false; }
      const d = JSON.parse(raw);
      this.createFresh();
      this.activeHeroId = d.activeHeroId && this.heroes[d.activeHeroId] ? d.activeHeroId : 'kael';
      this.gold = d.gold ?? 800;
      this.essence = d.essence ?? 160;
      this.potions = d.potions ?? 6;
      this.worldTier = d.worldTier ?? 1;
      this.maxWorldTier = d.maxWorldTier ?? 1;
      if (Array.isArray(d.bag)) this.bag = d.bag;
      if (d.progress) this.progress = { ...this.progress, ...d.progress };
      if (d.claimedQuests) this.claimedQuests = { ...d.claimedQuests };
      if (d.heroes) {
        for (const h of HEROES) {
          if (d.heroes[h.id]) {
            this.heroes[h.id] = { ...this.heroes[h.id], ...d.heroes[h.id] };
          }
          this.computeHeroStats(h.id);
        }
      }
      return true;
    } catch (e) {
      this.createFresh();
      return false;
    }
  }
};
