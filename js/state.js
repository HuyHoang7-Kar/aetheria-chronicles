/* ============================================================================
   ITEM GENERATOR (8 WEAPONS + 28 ARTIFACT SETS), RESIN, FODDER ENHANCE & SAVE v5
   ============================================================================ */
const SAVE_SCHEMA_VERSION = 'v5_artifact_domains_resin';

const LootSys = {
  uid: 1,
  PREFIX: ['Thánh Quang', 'Bóng Đêm', 'Tinh Tú', 'Rừng Xanh', 'Tử Linh', 'Cuồng Nộ', 'Băng Giá', 'Hư Không', 'Long Tộc', 'Pharaoh'],

  /** Roll normal mob weapon rarity strictly matching 90.05 / 6.8 / 2.5 / 0.4 / 0.2 / 0.05 = 100% (<=0.05% Mythic) */
  rollMobWeaponRarity() {
    return this._rollWeightedRarity(MOB_WEAPON_RARITY_WEIGHTS);
  },

  /** Roll weight table helper (expects percentages summing to 100, with hard mythic <= 1.0% ceiling guard) */
  _rollWeightedRarity(table, capMythic = MAX_MYTHIC_DROP_CHANCE) {
    const roll = Math.random() * 100;
    let acc = 0;
    const maxMythPct = Math.max(0, Math.min(100, (capMythic || 0.01) * 100));
    for (let i = 0; i < table.length; i++) {
      const ch = table[i].rarity >= 5 ? Math.min(table[i].chance, maxMythPct) : table[i].chance;
      acc += ch;
      if (roll < acc) return table[i].rarity;
    }
    return 0;
  },

  /** Roll Treasure Chest rarity strictly matching 38.9 / 30.0 / 20.0 / 10.0 / 1.0 / 0.1 = 100.0% */
  rollTreasureChestRarity() {
    return this._rollWeightedRarity(TREASURE_CHEST_RARITY_WEIGHTS, 0.001);
  },

  /** Roll Mimic Chest / Mimic King rarity strictly matching 10.0 / 20.0 / 36.0 / 25.0 / 8.0 / 1.0 = 100.0% */
  rollMimicChestRarity() {
    return this._rollWeightedRarity(MIMIC_CHEST_RARITY_WEIGHTS, 0.01);
  },

  /** Build a +0 Treasure / Mimic equipment or weapon item (Red weapon binds current Chapter Boss theme & Red Passive) */
  _buildChestRewardItem(chapter = 1, activeHeroId = null, forcedSlot = null, rarityId = 0) {
    const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
    const slot = forcedSlot
      ? (forcedSlot === 'weapon' ? 'weapon' : normalizeArtifactSlot(forcedSlot))
      : (Math.random() < 0.40 ? 'weapon' : ARTIFACT_SLOTS[randInt(0, ARTIFACT_SLOTS.length - 1)]);

    if (slot === 'weapon') {
      let wt = null;
      if (activeHeroId && typeof getHeroDef === 'function' && Math.random() < 0.65) {
        wt = getWeaponMeta(getHeroDef(activeHeroId).weaponType);
      } else {
        wt = WEAPON_TYPES[randInt(0, WEAPON_TYPES.length - 1)];
      }
      return this.createWeapon({
        weaponType: wt.id,
        rarity: rarityId,
        chapter: ch,
        coreChapter: rarityId >= 5 ? ch : null // Vũ Khí Đỏ tự gán Hệ Phẩm & Nội Tại Đỏ của Boss Chương hiện tại (+0)!
      });
    }

    return this.createArtifact({
      slot,
      rarity: rarityId,
      chapter: ch
    });
  },

  /** Generate Treasure Chest item (+0 always; 0.1% Red weapon auto-assigns current Chapter Boss theme & Red Passive) */
  generateTreasureChestItem(chapter = 1, activeHeroId = null, forcedSlot = null) {
    return this._buildChestRewardItem(chapter, activeHeroId, forcedSlot, this.rollTreasureChestRarity());
  },

  /** Generate Mimic Chest / Mimic King item (+0 always; 1.0% Mythic Red cap, 8% Legendary, 25% Epic, 36% Rare, 20% Uncommon, 10% Common) */
  generateMimicChestItem(chapter = 1, activeHeroId = null, forcedSlot = null) {
    return this._buildChestRewardItem(chapter, activeHeroId, forcedSlot, this.rollMimicChestRarity());
  },

  /** Roll Boss 3-Tier Drop (50% Tier 1 White +0 weapon from Boss pool | 40% Tier 2 Mat | 10% Tier 3 Mat) */
  rollBossDropTier(chapter = 1) {
    const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
    const prof = getBossForgeProfile(ch);
    const roll = Math.random() * 100;
    if (roll < BOSS_DROP_TIERS.tier1WeaponChance) {
      const poolChoice = prof.weaponPool[randInt(0, prof.weaponPool.length - 1)];
      const weapon = this.createWeapon({
        weaponType: poolChoice,
        rarity: 0,
        chapter: ch,
        customName: `${getWeaponMeta(poolChoice).name} ${prof.themeName}`
      });
      return { tier: 1, kind: 'weapon', chapter: ch, item: weapon };
    }
    if (roll < BOSS_DROP_TIERS.tier1WeaponChance + BOSS_DROP_TIERS.tier2MatChance) {
      const matId = getBossMaterialId(ch, 2);
      return { tier: 2, kind: 'material', chapter: ch, matId, matDef: getBossMaterialDef(matId) };
    }
    const matId = getBossMaterialId(ch, 3);
    return { tier: 3, kind: 'material', chapter: ch, matId, matDef: getBossMaterialDef(matId) };
  },

  /** Roll Borin Forge rarity strictly matching Tier 2 (70/29/1) or Tier 3 (80/19/1) */
  rollForgeRarity(tier = 2) {
    const mode = FORGE_MODES[tier === 3 ? 3 : 2];
    const roll = Math.random() * 100;
    let acc = 0;
    for (const rt of mode.rates) {
      acc += rt.chance;
      if (roll < acc) return rt.rarity;
    }
    return mode.rates[0].rarity;
  },

  /** Compute Layer-2 / Layer-3 Boss Theme stat bonus (scale: 1.0 Core, 1.25 Pure, 0.50 Hybrid Catalyst) */
  computeBossThemeBonus(chapter, rarityId, scale = 1.0) {
    const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
    const prof = getBossForgeProfile(ch);
    const rKey = getRarityKey(rarityId);
    const rMult = RARITY_STAT_MULT[rKey] || 1.0;
    const chMult = getChapterMult(ch);
    const t = prof.theme || {};
    const out = { chapter: ch, themeName: prof.themeName, scale, descParts: [] };

    if (t.hpLinePct) {
      out.hpLinePct = Math.round(t.hpLinePct * scale * 1000) / 1000;
      out.flatHp = Math.round((t.flatHpBase || 45) * rMult * chMult * scale);
      out.descParts.push(`+${Math.round(out.hpLinePct * 100)}% dòng HP & +${out.flatHp} HP nền`);
    }
    if (t.atkSpd) {
      out.atkSpd = Math.round(t.atkSpd * scale * 10) / 10;
      out.poisonHitPct = Math.round((t.poisonHitPct || 0.14) * scale * 100) / 100;
      out.descParts.push(`+${out.atkSpd}% Tốc đánh & độc nhẹ (${Math.round(out.poisonHitPct * 100)}% ATK)`);
    }
    if (t.crit) {
      out.crit = Math.round(t.crit * scale * 10) / 10;
      out.descParts.push(`+${out.crit}% Chí mạng`);
    }
    if (t.lifestealByRar) {
      const baseLs = t.lifestealByRar[rKey] ?? 3.0;
      out.lifesteal = Math.round(baseLs * scale * 10) / 10;
      out.descParts.push(`+${out.lifesteal}% Hút máu`);
    }
    if (t.atkPct) {
      out.atkPct = Math.round(t.atkPct * scale * 1000) / 1000;
      out.descParts.push(`+${Math.round(out.atkPct * 1000) / 10}% ATK nền`);
    }
    if (t.cdr) {
      out.cdr = Math.round(t.cdr * scale * 10) / 10;
      out.descParts.push(`+${out.cdr}% Giảm Hồi Chiêu`);
    }
    if (t.critDmg) {
      out.critDmg = Math.round(t.critDmg * scale * 10) / 10;
      out.descParts.push(`+${out.critDmg}% ST Chí mạng`);
    }
    out.summary = out.descParts.join(', ');
    return out;
  },

  /** Roll a single balanced weapon substat value for a given key, rarity & chapter */
  makeWeaponSubstat(key, rarityId, chapter = 1, hpLineBoostPct = 0) {
    const rKey = getRarityKey(rarityId);
    const rMult = RARITY_STAT_MULT[rKey] || 1.0;
    const chMult = getChapterMult(chapter);
    const def = SUBSTAT_POOL.find(s => s.key === key) || SUBSTAT_POOL[0];
    let val = 0;
    if (key === 'hp') {
      val = Math.round(rand(42, 68) * rMult * chMult * (1 + Math.max(0, hpLineBoostPct || 0)));
    } else if (key === 'atkSpd') {
      val = Math.round(rand(3.2, 5.4) * (0.72 + rMult * 0.34) * 10) / 10;
    } else if (key === 'skillDmg') {
      val = Math.round(rand(4.5, 7.5) * (0.72 + rMult * 0.36) * 10) / 10;
    } else if (key === 'cdr') {
      val = Math.round(rand(2.4, 4.2) * (0.72 + rMult * 0.30) * 10) / 10;
    } else if (key === 'crit') {
      val = Math.round(rand(2.0, 3.8) * (0.72 + rMult * 0.34) * 10) / 10;
    } else if (key === 'critDmg') {
      val = Math.round(rand(8.5, 14.5) * (0.72 + rMult * 0.42) * 10) / 10;
    } else {
      val = def.sfx === '%'
        ? Math.max(1, Math.round(rand(def.min, def.max) * (0.7 + rMult * 0.32) * 10) / 10)
        : Math.max(2, Math.round(rand(def.min, def.max) * rMult * 0.6 * chMult));
    }
    return { key: def.key, label: def.label, val, sfx: def.sfx, upgrades: 0 };
  },

  /** Strict weapon substat lines by rarity:
   *  Common(0): 0 sub (1 line: ATK)
   *  Uncommon(1): 1 role-appropriate sub (2 lines)
   *  Rare(2): + CDR (3 lines)
   *  Epic(3): + Crit OR CritDmg (4 lines)
   *  Legendary(4) & Mythic(5): + BOTH Crit AND CritDmg (5 lines; Mythic adds Red Passive!) */
  rollWeaponSubstats(weaponType, rarityId, chapter = 1, hpLineBoostPct = 0) {
    const r = getRarityId(rarityId);
    if (r <= 0) return [];
    const wt = getWeaponMeta(weaponType).id;
    let roleKey = 'atkSpd';
    if (wt === 'greatsword' || wt === 'axe' || wt === 'gloves') {
      roleKey = Math.random() < 0.5 ? 'hp' : 'atkSpd';
    } else if (wt === 'dagger' || wt === 'bow' || wt === 'gun') {
      roleKey = 'atkSpd';
    } else {
      // staff, book
      roleKey = Math.random() < 0.5 ? 'hp' : 'skillDmg';
    }

    const subs = [this.makeWeaponSubstat(roleKey, r, chapter, hpLineBoostPct)];
    if (r >= 2) subs.push(this.makeWeaponSubstat('cdr', r, chapter, hpLineBoostPct));
    if (r === 3) {
      subs.push(this.makeWeaponSubstat(Math.random() < 0.5 ? 'crit' : 'critDmg', r, chapter, hpLineBoostPct));
    } else if (r >= 4) {
      subs.push(this.makeWeaponSubstat('crit', r, chapter, hpLineBoostPct));
      subs.push(this.makeWeaponSubstat('critDmg', r, chapter, hpLineBoostPct));
    }
    return subs;
  },

  /** Calculate weapon ATK at any enhance level (+0..+20) using exact balanced WEAPON_BASE_ATK_CURVE */
  calcWeaponAtk(item, enhanceLvl = null) {
    const rKey = getRarityKey(item.rarity);
    const curve = WEAPON_BASE_ATK_CURVE[rKey] || WEAPON_BASE_ATK_CURVE.common;
    const enh = enhanceLvl !== null ? Math.max(0, Math.min(MAX_WEAPON_ENHANCE, enhanceLvl)) : Math.max(0, Math.min(MAX_WEAPON_ENHANCE, item.enhance || 0));
    const chMult = getChapterMult(item.chapter || item.coreChapter || 1);
    const wtId = getWeaponMeta(item.weaponType || item.subType).id;
    const wepBal = WEAPON_ATK_BALANCE[wtId] || 1.0;
    const atkPctBonus = (item.themeBonus && item.themeBonus.atkPct ? item.themeBonus.atkPct : 0)
      + (item.catalystBonus && item.catalystBonus.atkPct ? item.catalystBonus.atkPct : 0);
    return Math.round((curve.base + enh * curve.perLvl) * chMult * wepBal * (1 + atkPctBonus));
  },

  /** Unified Weapon Factory (ALWAYS starts at +0, supports mob drop, Boss Tier 1, and Borin 3-Layer Forge) */
  createWeapon(opts = {}) {
    const wt = opts.weaponType ? getWeaponMeta(opts.weaponType) : WEAPON_TYPES[randInt(0, WEAPON_TYPES.length - 1)];
    const r = getRarityId(opts.rarity ?? 0);
    const rKey = getRarityKey(r);
    const coreChapter = opts.coreChapter ? clamp(Math.floor(opts.coreChapter), 1, 7) : null;
    const catalystChapter = opts.catalystChapter ? clamp(Math.floor(opts.catalystChapter), 1, 7) : null;
    const chapter = clamp(Math.floor(opts.chapter || coreChapter || 1), 1, 7);
    const forgeMode = opts.forgeMode || null; // 'pure' | 'hybrid' | null

    // Layer 2 & Layer 3 Theme Bonuses
    let themeBonus = null;
    let catalystBonus = null;
    const effectiveCoreCh = coreChapter || (r >= 5 ? chapter : null);
    if (effectiveCoreCh) {
      const coreScale = forgeMode === 'pure' ? 1.25 : 1.0;
      themeBonus = this.computeBossThemeBonus(effectiveCoreCh, r, coreScale);
      if (forgeMode === 'hybrid' && catalystChapter && catalystChapter !== effectiveCoreCh) {
        catalystBonus = this.computeBossThemeBonus(catalystChapter, r, 0.50);
      }
    }

    const hpLineBoostPct = (themeBonus && themeBonus.hpLinePct ? themeBonus.hpLinePct : 0)
      + (catalystBonus && catalystBonus.hpLinePct ? catalystBonus.hpLinePct : 0);

    // Naming & Boss Signature Sprite selection
    let name = opts.customName || '';
    if (!name) {
      if (effectiveCoreCh && forgeMode === 'pure') {
        const cp = getBossForgeProfile(effectiveCoreCh);
        name = `${cp.themeName} ${wt.name} [Thuần Khiết]`;
      } else if (effectiveCoreCh && forgeMode === 'hybrid' && catalystChapter) {
        const cp = getBossForgeProfile(effectiveCoreCh);
        const catP = getBossForgeProfile(catalystChapter);
        name = `${cp.themeName} – ${catP.themeName} ${wt.name}`;
      } else if (effectiveCoreCh) {
        const cp = getBossForgeProfile(effectiveCoreCh);
        name = `${cp.themeName} ${wt.name}`;
      } else {
        const pre = this.PREFIX[randInt(0, this.PREFIX.length - 1)];
        name = `${wt.name} ${pre}`;
      }
    }

    let customSprite = opts.customSprite || null;
    if (!customSprite && effectiveCoreCh) {
      if (effectiveCoreCh === 5 && wt.id === 'greatsword') customSprite = 'inferno_blade';
      else if (effectiveCoreCh === 2 && wt.id === 'bow') customSprite = 'treant_longbow';
      else if (effectiveCoreCh === 4 && wt.id === 'dagger') customSprite = 'void_twin_daggers';
    }

    // Layer 4 Red Passive (always attached when r >= 5 Mythic Red!)
    let redPassive = null;
    let uniqueEffect = opts.uniqueEffect || null;
    let uniqueDesc = opts.uniqueDesc || null;
    if (r >= 5) {
      const rpCh = effectiveCoreCh || chapter;
      const rpDef = getBossForgeProfile(rpCh).redPassive;
      const rpPower = forgeMode === 'pure' ? 1.15 : 1.0;
      redPassive = {
        id: rpDef.id,
        chapter: rpCh,
        name: rpDef.name,
        icon: rpDef.icon,
        color: rpDef.color,
        desc: rpDef.desc,
        power: rpPower
      };
      if (!uniqueDesc) {
        uniqueDesc = `${rpDef.icon} Nội Tại Đỏ [${rpDef.name}${rpPower > 1 ? ' +15% Thuần Khiết' : ''}]: ${rpDef.desc}`;
      }
    }

    const substats = this.rollWeaponSubstats(wt.id, r, chapter, hpLineBoostPct);
    const sockets = r >= 5 ? 3 : r >= 4 ? 2 : r >= 2 ? 1 : 0;
    const setId = r >= 3 ? SET_IDS[randInt(0, SET_IDS.length - 1)] : null;

    const item = {
      uid: (opts.uidPrefix || 'wep_') + Date.now() + '_' + (this.uid++),
      slot: 'weapon',
      weaponType: wt.id,
      subType: wt.name,
      customSprite,
      name,
      rarity: r,
      rarityKey: rKey,
      chapter,
      coreChapter: effectiveCoreCh,
      catalystChapter: forgeMode === 'hybrid' ? catalystChapter : (forgeMode === 'pure' ? effectiveCoreCh : null),
      forgeMode,
      themeBonus,
      catalystBonus,
      redPassive,
      uniqueEffect,
      uniqueDesc,
      level: 0,
      enhance: 0,
      exp: 0,
      totalInvestedExp: 0,
      locked: !!opts.locked,
      isDefault: !!opts.isDefault,
      setId,
      sockets,
      gems: [],
      socketRune: opts.socketRune || null,
      mainStat: { key: 'atk', label: 'Công (ATK)', val: 20, sfx: '' },
      substats
    };
    item.mainStat.val = this.calcWeaponAtk(item, 0);
    return item;
  },

  /** Roll a Normal Monster Weapon Drop (always +0, random among 8 weapon types, 90.05/6.8/2.5/0.4/0.2/0.05%) */
  generateMobWeaponDrop(chapter = 1) {
    const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
    const r = this.rollMobWeaponRarity();
    const wt = WEAPON_TYPES[randInt(0, WEAPON_TYPES.length - 1)];
    return this.createWeapon({
      weaponType: wt.id,
      rarity: r,
      chapter: ch,
      coreChapter: r >= 5 ? ch : null // 0.05% Đỏ từ quái thường tự gán Hệ Phẩm & Nội Tại Đỏ của Boss Chương hiện tại!
    });
  },

  /** Borin 3-Layer Mixing Forge Preview (no mutations) */
  getForgePreview(tier = 2, coreChapter = 1, catalystChapter = 1) {
    const t = tier === 3 ? 3 : 2;
    const mode = FORGE_MODES[t];
    const cCh = clamp(Math.floor(Number(coreChapter) || 1), 1, 7);
    const kCh = clamp(Math.floor(Number(catalystChapter) || 1), 1, 7);
    const isPure = cCh === kCh;
    const coreProf = getBossForgeProfile(cCh);
    const catProf = getBossForgeProfile(kCh);
    const coreMatId = getBossMaterialId(cCh, t);
    const catMatId = getBossMaterialId(kCh, t);
    const goldCost = getForgeGoldCost(t, cCh);
    const sampleRar = t === 3 ? 3 : 2;
    const coreBonus = this.computeBossThemeBonus(cCh, sampleRar, isPure ? 1.25 : 1.0);
    const catBonus = isPure ? null : this.computeBossThemeBonus(kCh, sampleRar, 0.50);
    const coreHave = Account.getMaterialCount(coreMatId);
    const catHave = Account.getMaterialCount(catMatId);
    const canAffordMats = isPure
      ? (coreHave >= mode.totalNeed)
      : (coreHave >= mode.coreNeed && catHave >= mode.catalystNeed);
    const canForge = canAffordMats && Account.gold >= goldCost && Account.bag.length < MAX_BAG_SIZE;

    return {
      tier: t,
      mode,
      coreChapter: cCh,
      catalystChapter: kCh,
      isPure,
      forgeMode: isPure ? 'pure' : 'hybrid',
      coreProf,
      catProf,
      coreMatId,
      catMatId,
      coreMatDef: getBossMaterialDef(coreMatId),
      catMatDef: getBossMaterialDef(catMatId),
      coreHave,
      catHave,
      coreNeed: isPure ? mode.totalNeed : mode.coreNeed,
      catalystNeed: isPure ? 0 : mode.catalystNeed,
      goldCost,
      weaponPool: coreProf.weaponPool.map(w => getWeaponMeta(w)),
      coreBonus,
      catBonus,
      rates: mode.rates,
      redPassive: coreProf.redPassive,
      redPassivePureBoost: isPure ? '+15% hiệu lực Nội Tại Đỏ' : null,
      namePattern: isPure
        ? `${coreProf.themeName} [Vũ Khí] [Thuần Khiết]`
        : `${coreProf.themeName} – ${catProf.themeName} [Vũ Khí]`,
      canAffordMats,
      canForge
    };
  },

  /** Execute Borin 3-Layer Mixing Forge (deducts materials + Gold, spawns +0 weapon into Account.bag) */
  forgeBossWeapon(tier = 2, coreChapter = 1, catalystChapter = 1) {
    const prev = this.getForgePreview(tier, coreChapter, catalystChapter);
    if (Account.bag.length >= MAX_BAG_SIZE) return { ok: false, msg: `Túi đồ đã đầy (${MAX_BAG_SIZE}/${MAX_BAG_SIZE})!` };
    if (!prev.canAffordMats) return { ok: false, msg: 'Chưa đủ Vật Phẩm Boss để rèn!' };
    if (Account.gold < prev.goldCost) return { ok: false, msg: `Cần 🪙 ${fmt(prev.goldCost)} Vàng để rèn!` };

    if (prev.isPure) {
      Account.addMaterial(prev.coreMatId, -prev.mode.totalNeed);
    } else {
      Account.addMaterial(prev.coreMatId, -prev.mode.coreNeed);
      Account.addMaterial(prev.catMatId, -prev.mode.catalystNeed);
    }
    Account.gold -= prev.goldCost;

    const rolledRar = this.rollForgeRarity(prev.tier);
    const poolChoice = prev.coreProf.weaponPool[randInt(0, prev.coreProf.weaponPool.length - 1)];
    const item = this.createWeapon({
      weaponType: poolChoice,
      rarity: rolledRar,
      chapter: prev.coreChapter,
      coreChapter: prev.coreChapter,
      catalystChapter: prev.catalystChapter,
      forgeMode: prev.forgeMode
    });
    Account.bag.push(item);
    Account.save(false);
    return { ok: true, item, preview: prev };
  },

  /** Roll Artifact Domain rarity strictly matching 40 / 30 / 20 / 7 / 2 / 1 = 100% (hard <=1.0% Mythic cap) */
  rollArtifactRarity() {
    return this._rollWeightedRarity(ARTIFACT_RARITY_WEIGHTS, 0.01);
  },

  /** Calculate Artifact Main Stat (+0 -> +20, scales by RARITY_STAT_MULT * chapterMult * (1 + enh*0.11), +20 = 3.20x!) */
  calcArtifactMainStat(item, enhanceLvl = null) {
    if (!item) return 0;
    const slot = normalizeArtifactSlot(item.slot);
    const baseDef = ARTIFACT_MAIN_BASE[slot] || ARTIFACT_MAIN_BASE.armor;
    const rKey = getRarityKey(item.rarity);
    const rMult = RARITY_STAT_MULT[rKey] || 1.0;
    const chMult = getChapterMult(item.chapter || 1);
    const enh = enhanceLvl !== null
      ? clamp(Math.floor(enhanceLvl), 0, MAX_WEAPON_ENHANCE)
      : clamp(Math.floor(item.enhance || 0), 0, MAX_WEAPON_ENHANCE);
    const enhMult = 1 + enh * ARTIFACT_MAIN_ENHANCE_PER_LVL; // +0 = 1.00x, +20 = 3.20x
    const raw = baseDef.base * rMult * chMult * enhMult;
    return baseDef.sfx === '%' ? Math.round(raw * 10) / 10 : Math.round(raw);
  },

  /** Roll a single balanced Artifact substat scaled strictly by RARITY_SUB_MULT with anti-overflow cap */
  makeArtifactSubstat(key, rarityId) {
    const rKey = getRarityKey(rarityId);
    const subMult = RARITY_SUB_MULT[rKey] || 1.0;
    const def = ARTIFACT_SUB_TABLE.find(s => s.key === key) || ARTIFACT_SUB_TABLE[0];
    const raw = rand(def.min, def.max) * subMult;
    const val = Math.min(def.cap, def.sfx === '%' ? Math.round(raw * 10) / 10 : Math.max(1, Math.round(raw)));
    return { key: def.key, label: def.label, val, sfx: def.sfx, upgrades: 0 };
  },

  /** Roll initial Artifact substats by rarity (Trắng 1, Xanh lá 2, Xanh dương 3, Tím 3-4, Vàng/Đỏ 4) */
  rollArtifactSubstats(rarityId, excludeKey = null) {
    const rKey = getRarityKey(rarityId);
    const cfg = ARTIFACT_SUB_COUNTS[rKey] || ARTIFACT_SUB_COUNTS.common;
    const count = cfg.minInit === cfg.maxInit ? cfg.minInit : randInt(cfg.minInit, cfg.maxInit);
    const pool = ARTIFACT_SUB_TABLE.filter(s => s.key !== excludeKey).sort(() => Math.random() - 0.5);
    const out = [];
    for (let i = 0; i < Math.min(count, pool.length); i++) {
      out.push(this.makeArtifactSubstat(pool[i].key, rarityId));
    }
    return out;
  },

  /** Unified Artifact Factory (ALWAYS starts at +0, belongs to one of 28 ARTIFACT_SETS, 5 slots) */
  createArtifact(opts = {}) {
    const slot = normalizeArtifactSlot(opts.slot || ARTIFACT_SLOTS[randInt(0, ARTIFACT_SLOTS.length - 1)]);
    const validSlot = isArtifactSlot(slot) ? slot : 'armor';
    const r = getRarityId(opts.rarity ?? 0);
    const rKey = getRarityKey(r);
    let setDef = opts.setId ? getArtifactSetDef(opts.setId) : null;
    if (!setDef) {
      const chSets = opts.chapter
        ? ARTIFACT_SET_IDS.filter(id => ARTIFACT_SETS[id].chapter === clamp(Math.floor(opts.chapter), 1, 7))
        : ARTIFACT_SET_IDS;
      const pickPool = chSets.length ? chSets : ARTIFACT_SET_IDS;
      setDef = ARTIFACT_SETS[pickPool[randInt(0, pickPool.length - 1)]];
    }
    const chapter = clamp(Math.floor(opts.chapter || setDef.chapter || 1), 1, 7);
    const slotMeta = ARTIFACT_SLOT_META[validSlot] || ARTIFACT_SLOT_META.armor;
    const mainDef = ARTIFACT_MAIN_BASE[validSlot] || ARTIFACT_MAIN_BASE.armor;
    const name = opts.customName || `${slotMeta.piecePrefix} ${setDef.name}`;
    const substats = this.rollArtifactSubstats(r, mainDef.key);
    const sockets = r >= 5 ? 3 : r >= 4 ? 2 : r >= 2 ? 1 : 0;

    const item = {
      uid: (opts.uidPrefix || 'art_') + Date.now() + '_' + (this.uid++),
      slot: validSlot,
      isArtifact: true,
      weaponType: null,
      subType: slotMeta.label,
      name,
      rarity: r,
      rarityKey: rKey,
      chapter,
      level: 0,
      enhance: 0,
      exp: 0,
      totalInvestedExp: 0,
      locked: !!opts.locked,
      isDefault: false,
      setId: setDef.id,
      artifactSetId: setDef.id,
      sockets,
      gems: [],
      mainStat: { key: mainDef.key, label: mainDef.label, val: 0, sfx: mainDef.sfx },
      substats,
      lastMilestoneEvents: []
    };
    item.mainStat.val = this.calcArtifactMainStat(item, 0);
    return item;
  },

  /** Generate 2-3 (+0) Artifacts strictly belonging to the cleared Domain's Set using exact 40/30/20/7/2/1% rates */
  generateDomainRewards(domainId) {
    const dom = getDomainDef(domainId);
    const count = randInt(2, 3);
    const items = [];
    for (let i = 0; i < count; i++) {
      const slot = ARTIFACT_SLOTS[randInt(0, ARTIFACT_SLOTS.length - 1)];
      const rarity = this.rollArtifactRarity();
      items.push(this.createArtifact({
        setId: dom.setId,
        slot,
        rarity,
        chapter: dom.chapter
      }));
    }
    return { domain: dom, items };
  },

  /**
   * General Equipment Generator:
   * - Hard-capped Mythic chance strictly <= 1.0% (ignores MF, Devil Pact, Fortune, Co-op luck).
   * - Weapons delegate strictly to createWeapon (+0, balanced base ATK, exact rarity lines).
   * - Artifacts delegate strictly to createArtifact (+0, 28 Sets!).
   */
  generate(level, forcedSlot = null, minRar = 0, mf = 0, forcedWeaponType = null, activeHeroId = null, chapterOverride = null, forcedSetId = null) {
    const devilMult = (Account.devilPact && Account.devilPact.id === 'glass_loot' && Account.devilPact.rem > 0) ? 3.0 : 1.0;
    const blessMf = (Account.blessing && Account.blessing.id === 'fortune' && Account.blessing.rem > 0) ? 35 : 0;
    const effMf = mf + blessMf;

    const mythCeiling = typeof MAX_MYTHIC_DROP_CHANCE !== 'undefined' ? MAX_MYTHIC_DROP_CHANCE : 0.01;
    let r;
    if (Math.random() < mythCeiling) {
      r = 5;
    } else {
      const roll = Math.random() * 100 - effMf * 0.08;
      const legThresh = 10 * devilMult;
      r = roll < legThresh ? 4 : roll < 24 ? 3 : roll < 47 ? 2 : roll < 73 ? 1 : 0;
      const safeMin = Math.min(4, getRarityId(minRar));
      r = clamp(Math.max(r, safeMin), 0, 4);
    }
    const normSlot = forcedSlot ? normalizeArtifactSlot(forcedSlot) : null;
    const slotObj = normSlot ? EQUIP_SLOTS.find(s => s.key === normSlot) : EQUIP_SLOTS[randInt(0, EQUIP_SLOTS.length - 1)];
    const slot = slotObj ? slotObj.key : 'weapon';
    const ch = chapterOverride || clamp(Math.ceil((level || 1) / 25), 1, 7);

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
      return this.createWeapon({ weaponType: wt.id, rarity: r, chapter: ch, coreChapter: r >= 5 ? ch : null });
    }

    return this.createArtifact({
      slot,
      rarity: r,
      chapter: ch,
      setId: forcedSetId || null
    });
  },

  /** Create each hero's exact Uncommon Green (#4ade80) +0 starter weapon — locked & unsellable */
  createDefaultWeapon(heroDef) {
    const h = (typeof heroDef === 'string') ? getHeroDef(heroDef) : heroDef;
    const wt = getWeaponMeta(h.weaponType);
    return this.createWeapon({
      uidPrefix: `def_wep_${h.id}_`,
      weaponType: wt.id,
      rarity: 1,
      chapter: 1,
      customName: h.defaultWeaponName || `${wt.name} Khởi Nguyên`,
      locked: true,
      isDefault: true
    });
  },

  /** Story/Unique Red Mythic Weapon (ALWAYS starts at +0 with Ch.V Red Passive!) */
  createUnique(uniqueId, level = 20) {
    const ch = 5;
    return this.createWeapon({
      uidPrefix: 'unq_',
      weaponType: 'greatsword',
      rarity: 5,
      chapter: ch,
      coreChapter: ch,
      forgeMode: 'pure',
      customName: 'Hỏa Ngục Đại Kiếm [Thuần Khiết]',
      customSprite: 'inferno_blade',
      uniqueEffect: 'inferno_wave',
      locked: true
    });
  },

  /** Compute remaining EXP needed to reach +20 from item's current enhance & exp */
  getRemainingExpToMax(item) {
    if (!item || (item.enhance || 0) >= MAX_WEAPON_ENHANCE) return 0;
    const rem = totalExpForLevels(item.enhance || 0, MAX_WEAPON_ENHANCE, item.rarity) - Math.max(0, Math.floor(item.exp || 0));
    return Math.max(0, rem);
  },

  /** Check whether a bag weapon can legally be fed as fodder (NEVER equipped, locked, default, or target itself) */
  isValidWeaponFodder(fodder, targetUid, equippedUidsSet = null) {
    if (!fodder || fodder.slot !== 'weapon') return false;
    if (fodder.uid === targetUid) return false;
    if (fodder.locked || fodder.isDefault) return false;
    if (equippedUidsSet && equippedUidsSet.has(fodder.uid)) return false;
    return true;
  },

  /** Preview fodder enhancement outcome (no mutations) */
  previewWeaponFodderEnhance(targetItem, fodderUids = []) {
    if (!targetItem || targetItem.slot !== 'weapon') return null;
    const equippedSet = Account.getAllEquippedUids();
    const uidSet = new Set(fodderUids);
    const validFodders = Account.bag.filter(it => uidSet.has(it.uid) && this.isValidWeaponFodder(it, targetItem.uid, equippedSet));
    const rawExp = validFodders.reduce((s, f) => s + getFodderExp(f), 0);
    const maxRem = this.getRemainingExpToMax(targetItem);
    const expConsumed = Math.min(rawExp, maxRem);
    const goldCost = Math.round(expConsumed * 1.0);

    let simLvl = Math.max(0, Math.floor(targetItem.enhance || 0));
    let simExp = Math.max(0, Math.floor(targetItem.exp || 0)) + expConsumed;
    const milestonesHit = [];
    while (simLvl < MAX_WEAPON_ENHANCE) {
      const need = expNeeded(simLvl, targetItem.rarity);
      if (simExp >= need) {
        simExp -= need;
        simLvl++;
        if (WEAPON_ENHANCE_MILESTONES.includes(simLvl)) milestonesHit.push(simLvl);
      } else {
        break;
      }
    }
    if (simLvl >= MAX_WEAPON_ENHANCE) simExp = 0;

    return {
      validFodders,
      fodderCount: validFodders.length,
      rawExp,
      expConsumed,
      goldCost,
      fromLvl: Math.max(0, Math.floor(targetItem.enhance || 0)),
      toLvl: simLvl,
      newExp: simExp,
      nextNeed: simLvl < MAX_WEAPON_ENHANCE ? expNeeded(simLvl, targetItem.rarity) : 0,
      fromAtk: this.effMain(targetItem),
      toAtk: this.calcWeaponAtk(targetItem, simLvl),
      milestonesHit,
      canEnhance: validFodders.length > 0 && expConsumed > 0 && Account.gold >= goldCost && (targetItem.enhance || 0) < MAX_WEAPON_ENHANCE
    };
  },

  /** Boost 1 random existing substat when weapon reaches +4 / +8 / +12 / +16 / +20 */
  upgradeRandomSubstat(item) {
    if (!item || !Array.isArray(item.substats) || item.substats.length === 0) return null;
    const sub = item.substats[randInt(0, item.substats.length - 1)];
    const rMult = RARITY_STAT_MULT[getRarityKey(item.rarity)] || 1.0;
    const chMult = getChapterMult(item.chapter || 1);
    const hpBoost = (item.themeBonus && item.themeBonus.hpLinePct ? item.themeBonus.hpLinePct : 0)
      + (item.catalystBonus && item.catalystBonus.hpLinePct ? item.catalystBonus.hpLinePct : 0);
    let delta = 0;
    if (sub.key === 'hp') delta = Math.round(rand(22, 38) * rMult * chMult * (1 + hpBoost));
    else if (sub.key === 'atkSpd') delta = Math.round(rand(1.5, 2.8) * (0.75 + rMult * 0.25) * 10) / 10;
    else if (sub.key === 'skillDmg') delta = Math.round(rand(2.0, 3.6) * (0.75 + rMult * 0.28) * 10) / 10;
    else if (sub.key === 'cdr') delta = Math.round(rand(1.0, 2.0) * (0.75 + rMult * 0.22) * 10) / 10;
    else if (sub.key === 'crit') delta = Math.round(rand(1.1, 2.2) * (0.75 + rMult * 0.24) * 10) / 10;
    else if (sub.key === 'critDmg') delta = Math.round(rand(4.0, 7.5) * (0.75 + rMult * 0.30) * 10) / 10;
    else delta = sub.sfx === '%' ? Math.round(rand(1.0, 2.5) * 10) / 10 : Math.max(2, Math.round(rand(3, 7) * rMult));
    sub.val = sub.sfx === '%' ? Math.round((sub.val + delta) * 10) / 10 : Math.round(sub.val + delta);
    sub.upgrades = (sub.upgrades || 0) + 1;
    return { key: sub.key, label: sub.label, delta, sfx: sub.sfx, newVal: sub.val };
  },

  /** Execute Weapon Fodder Enhancement (+0 -> +20, 2x scaling per rarity, milestones at +4/+8/+12/+16/+20) */
  enhanceWeaponWithFodder(targetItem, fodderUids = []) {
    const prev = this.previewWeaponFodderEnhance(targetItem, fodderUids);
    if (!prev || prev.fodderCount === 0) return { ok: false, msg: 'Hãy chọn ít nhất 1 vũ khí phôi hợp lệ!' };
    if ((targetItem.enhance || 0) >= MAX_WEAPON_ENHANCE) return { ok: false, msg: 'Vũ khí đã đạt cấp tối đa (+20)!' };
    if (Account.gold < prev.goldCost) return { ok: false, msg: `Cần 🪙 ${fmt(prev.goldCost)} Vàng để cường hóa!` };

    const consumeSet = new Set(prev.validFodders.map(f => f.uid));
    Account.bag = Account.bag.filter(it => !consumeSet.has(it.uid));
    Account.gold -= prev.goldCost;

    targetItem.enhance = prev.toLvl;
    targetItem.level = prev.toLvl;
    targetItem.exp = prev.newExp;
    targetItem.totalInvestedExp = (targetItem.totalInvestedExp || 0) + prev.expConsumed;
    targetItem.mainStat.val = this.calcWeaponAtk(targetItem, 0);

    const milestoneUpgrades = [];
    for (const ms of prev.milestonesHit) {
      const up = this.upgradeRandomSubstat(targetItem);
      if (up) milestoneUpgrades.push({ milestone: ms, ...up });
    }

    Account.progress.enhances += Math.max(1, prev.toLvl - prev.fromLvl);
    Account.checkAchievements();
    Account.save(false);
    return {
      ok: true,
      fromLvl: prev.fromLvl,
      toLvl: prev.toLvl,
      expConsumed: prev.expConsumed,
      goldCost: prev.goldCost,
      fodderCount: prev.fodderCount,
      milestoneUpgrades
    };
  },

  /** Check whether a bag artifact (5 non-weapon slots) can legally be fed as fodder (NEVER equipped, locked, default, or target itself) */
  isValidArtifactFodder(fodder, targetUid, equippedUidsSet = null) {
    if (!fodder || !isArtifactSlot(fodder.slot)) return false;
    if (fodder.uid === targetUid) return false;
    if (fodder.locked || fodder.isDefault) return false;
    if (equippedUidsSet && equippedUidsSet.has(fodder.uid)) return false;
    return true;
  },

  /** Preview Artifact fodder enhancement (+0 -> +20) using shared 2x RARITY_COST_MULT & 80% refund */
  previewArtifactFodderEnhance(targetItem, fodderUids = []) {
    if (!targetItem || !isArtifactSlot(targetItem.slot)) return null;
    const equippedSet = Account.getAllEquippedUids();
    const uidSet = new Set(fodderUids);
    const validFodders = Account.bag.filter(it => uidSet.has(it.uid) && this.isValidArtifactFodder(it, targetItem.uid, equippedSet));
    const rawExp = validFodders.reduce((s, f) => s + getFodderExp(f), 0);
    const maxRem = this.getRemainingExpToMax(targetItem);
    const expConsumed = Math.min(rawExp, maxRem);
    const goldCost = Math.round(expConsumed * 1.0);

    let simLvl = Math.max(0, Math.floor(targetItem.enhance || 0));
    let simExp = Math.max(0, Math.floor(targetItem.exp || 0)) + expConsumed;
    const milestonesHit = [];
    while (simLvl < MAX_WEAPON_ENHANCE) {
      const need = expNeeded(simLvl, targetItem.rarity);
      if (simExp >= need) {
        simExp -= need;
        simLvl++;
        if (WEAPON_ENHANCE_MILESTONES.includes(simLvl)) milestonesHit.push(simLvl);
      } else {
        break;
      }
    }
    if (simLvl >= MAX_WEAPON_ENHANCE) simExp = 0;

    return {
      validFodders,
      fodderCount: validFodders.length,
      rawExp,
      expConsumed,
      goldCost,
      fromLvl: Math.max(0, Math.floor(targetItem.enhance || 0)),
      toLvl: simLvl,
      newExp: simExp,
      nextNeed: simLvl < MAX_WEAPON_ENHANCE ? expNeeded(simLvl, targetItem.rarity) : 0,
      fromMain: this.effMain(targetItem),
      toMain: this.calcArtifactMainStat(targetItem, simLvl),
      mainLabel: targetItem.mainStat ? targetItem.mainStat.label : '',
      mainSfx: targetItem.mainStat ? targetItem.mainStat.sfx : '',
      milestonesHit,
      canEnhance: validFodders.length > 0 && expConsumed > 0 && Account.gold >= goldCost && (targetItem.enhance || 0) < MAX_WEAPON_ENHANCE
    };
  },

  /** Milestone (+4/+8/+12/+16/+20) on Artifact: unlock new substat if below rarity maxLines, else boost 1 random substat (scaled by RARITY_SUB_MULT & capped) */
  applyArtifactMilestone(item, milestone) {
    if (!item) return null;
    if (!Array.isArray(item.substats)) item.substats = [];
    const rKey = getRarityKey(item.rarity);
    const cfg = ARTIFACT_SUB_COUNTS[rKey] || ARTIFACT_SUB_COUNTS.common;
    const maxLines = cfg.maxLines || 1;
    const subMult = RARITY_SUB_MULT[rKey] || 1.0;

    // 1. Unlock a new substat line if not yet at maxLines for this rarity
    if (item.substats.length < maxLines) {
      const usedKeys = new Set(item.substats.map(s => s.key));
      if (item.mainStat && item.mainStat.key) usedKeys.add(item.mainStat.key);
      const candidates = ARTIFACT_SUB_TABLE.filter(s => !usedKeys.has(s.key));
      if (candidates.length > 0) {
        const chosen = candidates[randInt(0, candidates.length - 1)];
        const newSub = this.makeArtifactSubstat(chosen.key, item.rarity);
        newSub.unlockedAt = milestone;
        newSub.justUpgraded = true;
        item.substats.push(newSub);
        return {
          milestone,
          action: 'unlock',
          key: newSub.key,
          label: newSub.label,
          delta: newSub.val,
          sfx: newSub.sfx,
          newVal: newSub.val
        };
      }
    }

    // 2. Otherwise boost 1 random existing substat (preferring uncapped lines)
    if (item.substats.length === 0) return null;
    const uncapped = item.substats.filter(s => {
      const def = ARTIFACT_SUB_TABLE.find(d => d.key === s.key);
      return !def || s.val < def.cap;
    });
    const pool = uncapped.length > 0 ? uncapped : item.substats;
    const sub = pool[randInt(0, pool.length - 1)];
    const def = ARTIFACT_SUB_TABLE.find(d => d.key === sub.key) || ARTIFACT_SUB_TABLE[0];
    const rawDelta = rand(def.min * 0.65, def.max * 0.85) * subMult;
    const prevVal = sub.val;
    const nextVal = Math.min(
      def.cap,
      sub.sfx === '%' ? Math.round((prevVal + rawDelta) * 10) / 10 : Math.round(prevVal + Math.max(1, rawDelta))
    );
    const actualDelta = sub.sfx === '%' ? Math.round((nextVal - prevVal) * 10) / 10 : Math.round(nextVal - prevVal);
    sub.val = nextVal;
    sub.upgrades = (sub.upgrades || 0) + 1;
    sub.justUpgraded = true;
    return {
      milestone,
      action: 'boost',
      key: sub.key,
      label: sub.label,
      delta: actualDelta,
      sfx: sub.sfx,
      newVal: sub.val
    };
  },

  /** Execute Artifact Fodder Enhancement (+0 -> +20, 2x cost scaling by rarity, +4/+8/+12/+16/+20 unlock/boost + UI highlight!) */
  enhanceArtifactWithFodder(targetItem, fodderUids = []) {
    const prev = this.previewArtifactFodderEnhance(targetItem, fodderUids);
    if (!prev || prev.fodderCount === 0) return { ok: false, msg: 'Hãy chọn ít nhất 1 Thánh Di Vật phôi hợp lệ!' };
    if ((targetItem.enhance || 0) >= MAX_WEAPON_ENHANCE) return { ok: false, msg: 'Thánh Di Vật đã đạt cấp tối đa (+20)!' };
    if (Account.gold < prev.goldCost) return { ok: false, msg: `Cần 🪙 ${fmt(prev.goldCost)} Vàng để nâng cấp!` };

    const consumeSet = new Set(prev.validFodders.map(f => f.uid));
    Account.bag = Account.bag.filter(it => !consumeSet.has(it.uid));
    Account.gold -= prev.goldCost;

    targetItem.enhance = prev.toLvl;
    targetItem.level = prev.toLvl;
    targetItem.exp = prev.newExp;
    targetItem.totalInvestedExp = (targetItem.totalInvestedExp || 0) + prev.expConsumed;
    targetItem.mainStat.val = this.calcArtifactMainStat(targetItem, 0);

    // Clear previous highlight flags, then mark newly jumped/unlocked substats at milestones!
    for (const s of (targetItem.substats || [])) s.justUpgraded = false;
    const milestoneUpgrades = [];
    for (const ms of prev.milestonesHit) {
      const up = this.applyArtifactMilestone(targetItem, ms);
      if (up) milestoneUpgrades.push(up);
    }
    targetItem.lastMilestoneEvents = milestoneUpgrades;

    Account.progress.enhances += Math.max(1, prev.toLvl - prev.fromLvl);
    Account.checkAchievements();
    Account.save(false);
    return {
      ok: true,
      fromLvl: prev.fromLvl,
      toLvl: prev.toLvl,
      expConsumed: prev.expConsumed,
      goldCost: prev.goldCost,
      fodderCount: prev.fodderCount,
      milestoneUpgrades
    };
  },

  effMain(item) {
    if (!item || !item.mainStat) return 0;
    if (item.slot === 'weapon') {
      return this.calcWeaponAtk(item);
    }
    if (isArtifactSlot(item.slot)) {
      return this.calcArtifactMainStat(item);
    }
    const mult = 1 + (item.enhance || 0) * 0.14;
    return item.mainStat.sfx === '%'
      ? Math.round(item.mainStat.val * mult * 10) / 10
      : Math.round(item.mainStat.val * mult);
  },

  itemStatsMap(item) {
    const m = { hp: 0, atk: 0, def: 0, crit: 0, critDmg: 0, atkSpd: 0, skillDmg: 0, spd: 0, lifesteal: 0, cdr: 0 };
    if (!item) return m;
    m[item.mainStat.key] = (m[item.mainStat.key] || 0) + this.effMain(item);
    for (const s of (item.substats || [])) m[s.key] = (m[s.key] || 0) + s.val;
    // Apply Layer 2 Core Theme & Layer 3 Catalyst Theme flat/percent stat bonuses
    for (const tb of [item.themeBonus, item.catalystBonus]) {
      if (!tb) continue;
      if (tb.flatHp) m.hp += tb.flatHp;
      if (tb.atkSpd) m.atkSpd = Math.round((m.atkSpd + tb.atkSpd) * 10) / 10;
      if (tb.crit) m.crit = Math.round((m.crit + tb.crit) * 10) / 10;
      if (tb.lifesteal) m.lifesteal = Math.round((m.lifesteal + tb.lifesteal) * 10) / 10;
      if (tb.cdr) m.cdr = Math.round((m.cdr + tb.cdr) * 10) / 10;
      if (tb.critDmg) m.critDmg = Math.round((m.critDmg + tb.critDmg) * 10) / 10;
    }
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
    const passiveBonus = (item.redPassive || item.uniqueEffect) ? 420 : 0;
    return Math.round(m.atk * 5 + m.hp * 0.6 + m.def * 6 + m.crit * 14 + m.critDmg * 3 + m.atkSpd * 12 + m.skillDmg * 10 + m.spd * 2.5 + m.lifesteal * 18 + m.cdr * 10 + passiveBonus);
  }
};

/* ============================================================================
   GRAPHICS QUALITY PRESETS & ACCOUNT PERSISTENCE v5
   ============================================================================ */
const VFX_QUALITY_STORAGE_KEY = 'aetheria_vfx_quality';
const FPS_LIMIT_STORAGE_KEY = 'aetheria_fps_limit';
const AUTO_LOW_PERF_STORAGE_KEY = 'aetheria_auto_low_perf';

const GRAPHICS_PRESETS = {
  high:   { id: 'high',   label: 'Cao',  maxDpr: 1.75, maxParticles: 120, maxHitVfx: 12, maxFloats: 36, weatherScale: 1.0, ghosts: true,  secondaryGlow: true,  shake: true },
  medium: { id: 'medium', label: 'Vừa',  maxDpr: 1.35, maxParticles: 65,  maxHitVfx: 10, maxFloats: 24, weatherScale: 0.5, ghosts: true,  secondaryGlow: false, shake: true },
  low:    { id: 'low',    label: 'Thấp', maxDpr: 1.0,  maxParticles: 30,  maxHitVfx: 8,  maxFloats: 16, weatherScale: 0,   ghosts: false, secondaryGlow: false, shake: false }
};

function isMobileDevice() {
  if (typeof window === 'undefined') return false;
  try {
    return (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent))
      || window.innerWidth <= 900 || ('ontouchstart' in window && window.innerWidth <= 1180);
  } catch (e) { return false; }
}

function detectDefaultGraphicsQuality() {
  return isMobileDevice() ? 'medium' : 'high';
}

function loadSavedGraphicsQuality() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(VFX_QUALITY_STORAGE_KEY);
      if (saved && GRAPHICS_PRESETS[saved]) return saved;
    }
  } catch (e) {}
  return detectDefaultGraphicsQuality();
}

function loadSavedFpsLimit() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(FPS_LIMIT_STORAGE_KEY);
      if (saved === '60' || saved === 'auto') return saved;
    }
  } catch (e) {}
  return 'auto';
}

function loadSavedAutoLowPerf() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(AUTO_LOW_PERF_STORAGE_KEY);
      if (saved === '0' || saved === 'false') return false;
      if (saved === '1' || saved === 'true') return true;
    }
  } catch (e) {}
  return true;
}

function createEmptyMaterialsMap() {
  const out = {};
  if (typeof BOSS_CRAFT_MATERIALS !== 'undefined') {
    for (const k of Object.keys(BOSS_CRAFT_MATERIALS)) out[k] = 0;
  }
  if (typeof MINIBOSS_MATERIALS !== 'undefined') {
    for (const k of Object.keys(MINIBOSS_MATERIALS)) out[k] = 0;
  }
  if (typeof ALCHEMY_MATERIALS !== 'undefined') {
    for (const k of Object.keys(ALCHEMY_MATERIALS)) out[k] = 0;
  }
  if (typeof SPECIAL_ITEMS !== 'undefined') {
    for (const k of Object.keys(SPECIAL_ITEMS)) out[k] = 0;
  }
  return out;
}

function createDefaultPotionBag() {
  return { potion_hp: 6, potion_mp: 3, potion_patk: 1, potion_matk: 1, potion_aspd: 1 };
}

function createEmptyAlchemyBuffs() {
  return { patk: 0, matk: 0, aspd: 0, greed: 0, hydraVenom: 0, scorpionCarapace: 0, mirageCloak: 0 };
}

function createEmptyRunesMap() {
  const out = {};
  if (typeof WEAPON_RUNES !== 'undefined') {
    for (const k of Object.keys(WEAPON_RUNES)) out[k] = 0;
  }
  return out;
}

function createDefaultStoryProgress() {
  return {
    ch1Step: 0, // 0 -> 7 (7 là hoàn tất Chương I)
    seenScenes: {},
    clues: {}, // clue_midnight_cart, clue_red_mud_boots, clue_east_manifest
    foundProps: {},
    talkedNpcs: {},
    sideQuests: {
      bakerGiftClaimed: false,
      mayBasketReturned: false,
      tungBountyClaimed: false
    },
    puzzles: {
      townInterrogationSolved: false,
      forestRunesSolved: false,
      forestRunesFails: 0
    }
  };
}

const Account = {
  KEY: 'aetheria_save_v3',
  schemaVersion: SAVE_SCHEMA_VERSION,
  activeHeroId: 'kael',
  unlockedHeroes: [...DEFAULT_UNLOCKED_HEROES],
  storyProgress: createDefaultStoryProgress(),
  currentMapId: 0,
  unlockedMaps: { 0: true, 1: true },
  chapterMaxFloor: { 1: 1 },
  defeatedBossMaps: {},
  defeatedBosses: [],
  defeatedMiniBosses: {},
  maxUnlockedChapter: 1,
  bossRespawnAt: {}, // legacy mapId -> Unix ms mirror
  bossRespawns: {},  // { [bossKey]: respawnTimestampMs } (20p Boss Map / 10p Mini-Boss)
  lastStalkerAmbushAt: 0, // Unix ms khi Sát Thủ Sa Mạc bắt đầu phục kích (cứng 10 phút cooldown)
  ch2SealsBroken: { hydra: false, scorpion: false }, // Song Độc Phong Ấn Ch.II
  ch2TreantUnlocked: false,                           // Mở khóa vĩnh viễn Bàn Thờ Cổ Thụ sau lần đầu phá đủ 2/2 ấn
  gold: 900,
  essence: 180,
  potions: 6,
  potionBag: createDefaultPotionBag(),
  alchemyBuffs: createEmptyAlchemyBuffs(),
  goldenKeys: 0,
  resin: RESIN_MAX,                 // 160 / 160 Nhựa Nguyên Chất
  lastResinUpdate: Date.now(),      // Mốc thời gian hồi Nhựa thực tế (6 phút / +1 Nhựa)
  condensedResin: 2,                // Nhựa Cô Đặc (+40 Nhựa/viên)
  lastDailyResinDay: '',            // Ngày gần nhất đã nhận thưởng Nhựa Cô Đặc hàng ngày
  worldTier: 1,
  maxWorldTier: 1,
  bag: [],
  inventory: { materials: createEmptyMaterialsMap(), runes: createEmptyRunesMap() },
  heroes: {},
  bossMats: { mat_slime: 0, mat_treant: 0, mat_bone: 0, mat_vampire: 0, mat_magma: 0, mat_frost: 0, mat_void: 0 },
  bestiary: {},
  saveSchemaVersion: 12,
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
  progress: { kills: 0, bossKills: 0, enhances: 0, maxCombo: 0, coopGames: 0, domainClears: 0 },
  hasExistingSave: false,
  onboardingDismissed: false,
  settings: { sfxVol: 1.0, bgmVol: 0.8, showFps: true, screenShake: true, quality: loadSavedGraphicsQuality(), fpsLimit: loadSavedFpsLimit(), autoLowPerf: loadSavedAutoLowPerf(), controlMode: 'auto' },

  /* ==================== REAL-TIME OFFLINE RESIN REGENERATION (160 MAX, 6 MIN / +1) ==================== */
  syncResin(now = Date.now()) {
    const ts = Number.isFinite(now) ? now : Date.now();
    if (typeof this.resin !== 'number' || isNaN(this.resin)) this.resin = RESIN_MAX;
    if (typeof this.lastResinUpdate !== 'number' || isNaN(this.lastResinUpdate) || this.lastResinUpdate > ts) {
      this.lastResinUpdate = ts;
    }
    let gained = 0;
    if (this.resin >= RESIN_MAX) {
      this.lastResinUpdate = ts;
    } else {
      const elapsed = Math.max(0, ts - this.lastResinUpdate);
      const ticks = Math.floor(elapsed / RESIN_REGEN_MS);
      if (ticks > 0) {
        const before = this.resin;
        this.resin = Math.min(RESIN_MAX, this.resin + ticks);
        gained = this.resin - before;
        if (this.resin >= RESIN_MAX) {
          this.lastResinUpdate = ts;
        } else {
          this.lastResinUpdate += ticks * RESIN_REGEN_MS;
        }
        if (gained > 0 && this.hasExistingSave) this.save(false);
      }
    }
    return { gained, resin: this.resin, remSec: this.getResinRegenRemainingSec(ts) };
  },

  getResinRegenRemainingSec(now = Date.now()) {
    if ((this.resin || 0) >= RESIN_MAX) return 0;
    const ts = Number.isFinite(now) ? now : Date.now();
    const base = (typeof this.lastResinUpdate === 'number' && this.lastResinUpdate <= ts) ? this.lastResinUpdate : ts;
    const remMs = RESIN_REGEN_MS - ((ts - base) % RESIN_REGEN_MS);
    return Math.max(1, Math.ceil(remMs / 1000));
  },

  formatResinCountdown(now = Date.now()) {
    const sec = this.getResinRegenRemainingSec(now);
    if (sec <= 0) return 'Đầy';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },

  spendResin(cost = DOMAIN_RESIN_COST, now = Date.now()) {
    const ts = Number.isFinite(now) ? now : Date.now();
    this.syncResin(ts);
    const need = Math.max(0, Math.floor(cost || 0));
    if (this.resin < need) {
      return { ok: false, msg: `Thiếu Nhựa! Cần 🌙 ${need} Nhựa (Hiện có ${this.resin}/${RESIN_MAX}).` };
    }
    const wasAtOrAboveCap = this.resin >= RESIN_MAX;
    this.resin -= need;
    if (wasAtOrAboveCap && this.resin < RESIN_MAX) {
      this.lastResinUpdate = ts;
    }
    this.save(false);
    return { ok: true, resin: this.resin };
  },

  useCondensedResin(now = Date.now()) {
    const ts = Number.isFinite(now) ? now : Date.now();
    this.syncResin(ts);
    if ((this.condensedResin || 0) <= 0) {
      return { ok: false, msg: 'Bạn chưa có Nhựa Cô Đặc! Nhận từ Thưởng Ngày hoặc Nhiệm Vụ Chính Tuyến.' };
    }
    if (this.resin >= RESIN_MAX * 2) {
      return { ok: false, msg: `Nhựa hiện đã vượt ngưỡng dự trữ tối đa (${this.resin}/${RESIN_MAX})!` };
    }
    this.condensedResin = Math.max(0, Math.floor(this.condensedResin) - 1);
    this.resin += CONDENSED_RESIN_GAIN;
    if (this.resin >= RESIN_MAX) this.lastResinUpdate = ts;
    this.save(false);
    return { ok: true, resin: this.resin, condensedResin: this.condensedResin, gained: CONDENSED_RESIN_GAIN };
  },

  getLocalDayKey(now = Date.now()) {
    const d = new Date(Number.isFinite(now) ? now : Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  canClaimDailyResin(now = Date.now()) {
    return this.lastDailyResinDay !== this.getLocalDayKey(now);
  },

  claimDailyResin(now = Date.now()) {
    const dayKey = this.getLocalDayKey(now);
    if (this.lastDailyResinDay === dayKey) {
      return { ok: false, msg: 'Hôm nay bạn đã nhận Thưởng Nhựa Cô Đặc rồi!' };
    }
    this.lastDailyResinDay = dayKey;
    this.condensedResin = Math.max(0, Math.floor(this.condensedResin || 0)) + 1;
    this.save(false);
    return { ok: true, condensedResin: this.condensedResin };
  },

  getMaterialCount(matId) {
    if (!this.inventory || !this.inventory.materials) return 0;
    return Math.max(0, Math.floor(this.inventory.materials[matId] || 0));
  },

  addMaterial(matId, delta = 1) {
    const valid = matId && (
      (typeof BOSS_CRAFT_MATERIALS !== 'undefined' && BOSS_CRAFT_MATERIALS[matId]) ||
      (typeof MINIBOSS_MATERIALS !== 'undefined' && MINIBOSS_MATERIALS[matId]) ||
      (typeof ALCHEMY_MATERIALS !== 'undefined' && ALCHEMY_MATERIALS[matId]) ||
      (typeof SPECIAL_ITEMS !== 'undefined' && SPECIAL_ITEMS[matId])
    );
    if (!valid) return 0;
    if (!this.inventory) this.inventory = { materials: createEmptyMaterialsMap() };
    if (!this.inventory.materials) this.inventory.materials = createEmptyMaterialsMap();
    const next = Math.max(0, Math.floor((this.inventory.materials[matId] || 0) + delta));
    this.inventory.materials[matId] = next;
    return next;
  },

  /* ==================== WEAPON RUNE INFUSION STORAGE & INFUSER ==================== */
  getRuneCount(runeId) {
    if (!this.inventory || !this.inventory.runes) return 0;
    return Math.max(0, Math.floor(this.inventory.runes[runeId] || 0));
  },

  addRune(runeId, delta = 1) {
    if (!runeId || typeof WEAPON_RUNES === 'undefined' || !WEAPON_RUNES[runeId]) return 0;
    if (!this.inventory) this.inventory = { materials: createEmptyMaterialsMap(), runes: createEmptyRunesMap() };
    if (!this.inventory.runes) this.inventory.runes = createEmptyRunesMap();
    const next = Math.max(0, Math.floor((this.inventory.runes[runeId] || 0) + delta));
    this.inventory.runes[runeId] = next;
    return next;
  },

  infuseWeaponRune(item, runeId) {
    if (!item || item.slot !== 'weapon') return { ok: false, msg: 'Chỉ có thể khảm Ấn lên Vũ Khí!' };
    const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(runeId) : null;
    if (!rDef) return { ok: false, msg: 'Ấn Nguyên Tố không tồn tại!' };
    if (item.socketRune === runeId) return { ok: false, msg: `Vũ khí này đang mang [${rDef.name}] rồi!` };
    if (this.getRuneCount(runeId) <= 0) return { ok: false, msg: `Bạn chưa có ${rDef.name}!` };
    const goldCost = rDef.infuseGoldCost || 200;
    if ((this.gold || 0) < goldCost) return { ok: false, msg: `Cần 🪙 ${fmt(goldCost)} Vàng để khảm Ấn!` };

    this.addRune(runeId, -1);
    this.gold -= goldCost;
    const prevRune = item.socketRune || null;
    item.socketRune = runeId;

    for (const h of HEROES) {
      const hd = this.heroes[h.id];
      if (hd && hd.equip && hd.equip.weapon && hd.equip.weapon.uid === item.uid) {
        this.computeHeroStats(h.id);
      }
    }
    this.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.isStarted && NetMgr.isStarted() && NetMgr.syncMyProfile) {
      NetMgr.syncMyProfile();
    }
    return { ok: true, item, runeDef: rDef, replaced: !!prevRune, goldCost };
  },

  /* ==================== REAL-TIME BOSS (20m) & MINI-BOSS (10m) RESPAWN TIMERS ==================== */
  normalizeBossKey(keyOrMapId) {
    if (typeof keyOrMapId === 'number' || /^\d+$/.test(String(keyOrMapId))) {
      return `boss_ch${Math.floor(Number(keyOrMapId) || 1)}`;
    }
    return String(keyOrMapId || 'boss_ch1');
  },

  setBossRespawn(keyOrMapId, durationMs = BOSS_RESPAWN_MS) {
    const k = this.normalizeBossKey(keyOrMapId);
    const ts = Date.now() + Math.max(0, Number(durationMs) || 0);
    if (!this.bossRespawns) this.bossRespawns = {};
    this.bossRespawns[k] = ts;
    const chM = k.match(/^boss_ch(\d+)$/);
    if (chM) {
      if (!this.bossRespawnAt) this.bossRespawnAt = {};
      this.bossRespawnAt[Number(chM[1])] = ts;
    }
    this.save(false);
    return ts;
  },

  getBossRespawnRemainingSec(keyOrMapId, now = Date.now()) {
    const k = this.normalizeBossKey(keyOrMapId);
    let until = (this.bossRespawns && this.bossRespawns[k]) || 0;
    const chM = k.match(/^boss_ch(\d+)$/);
    if (!until && chM && this.bossRespawnAt) {
      until = this.bossRespawnAt[Number(chM[1])] || 0;
    }
    return Math.max(0, (until - now) / 1000);
  },

  clearBossRespawn(keyOrMapId) {
    const k = this.normalizeBossKey(keyOrMapId);
    if (this.bossRespawns) delete this.bossRespawns[k];
    if (k === 'desert_stalker') this.lastStalkerAmbushAt = 0;
    const chM = k.match(/^boss_ch(\d+)$/);
    if (chM && this.bossRespawnAt) delete this.bossRespawnAt[Number(chM[1])];
    this.save(false);
  },

  /* ==================== 5-POTION ALCHEMY BAG, CRAFTING & BUFF HELPERS ==================== */
  getPotionCount(potId) {
    if (!this.potionBag) this.potionBag = createDefaultPotionBag();
    if (potId === 'potion_hp') {
      const val = Math.max(0, Math.floor(this.potionBag.potion_hp ?? this.potions ?? 0));
      this.potions = val;
      return val;
    }
    return Math.max(0, Math.floor(this.potionBag[potId] || 0));
  },

  addPotion(potId, delta = 1, cap = 99) {
    if (typeof ALCHEMY_POTIONS === 'undefined' || !ALCHEMY_POTIONS[potId]) return 0;
    if (!this.potionBag) this.potionBag = createDefaultPotionBag();
    const cur = this.getPotionCount(potId);
    const next = clamp(Math.floor(cur + delta), 0, cap);
    this.potionBag[potId] = next;
    if (potId === 'potion_hp') this.potions = next;
    return next;
  },

  canCraftAlchemyPotion(potId, qty = 1) {
    const def = typeof ALCHEMY_POTIONS !== 'undefined' ? ALCHEMY_POTIONS[potId] : null;
    if (!def) return { ok: false, reason: 'Công thức không tồn tại' };
    const n = Math.max(1, Math.floor(qty || 1));
    const needGold = def.goldCost * n;
    if ((this.gold || 0) < needGold) return { ok: false, reason: `Thiếu Vàng (cần ${needGold}🪙)` };
    for (const ing of def.recipe) {
      const have = this.getMaterialCount(ing.id);
      if (have < ing.count * n) {
        const mDef = ALCHEMY_MATERIALS[ing.id];
        return { ok: false, reason: `Thiếu ${mDef ? mDef.name : ing.id} (${have}/${ing.count * n})` };
      }
    }
    if (this.getPotionCount(potId) + n > 99) return { ok: false, reason: 'Túi bình thuốc đã đầy (tối đa 99)' };
    return { ok: true, goldCost: needGold };
  },

  craftAlchemyPotion(potId, qty = 1) {
    const chk = this.canCraftAlchemyPotion(potId, qty);
    if (!chk.ok) return chk;
    const def = ALCHEMY_POTIONS[potId];
    const n = Math.max(1, Math.floor(qty || 1));
    this.gold -= def.goldCost * n;
    for (const ing of def.recipe) this.addMaterial(ing.id, -(ing.count * n));
    const count = this.addPotion(potId, n, 99);
    this.save(false);
    return { ok: true, potId, qty: n, count, def };
  },

  useGoblinGreedCharm() {
    return this.useSpecialCharm('goblin_greed_charm');
  },

  useSpecialCharm(itemId) {
    const def = (typeof SPECIAL_ITEMS !== 'undefined') ? SPECIAL_ITEMS[itemId] : null;
    if (!def) return { ok: false, reason: 'Vật phẩm không tồn tại!' };
    if (this.getMaterialCount(itemId) <= 0) {
      return { ok: false, reason: `Bạn chưa có ${def.name}!` };
    }
    this.addMaterial(itemId, -1);
    if (!this.alchemyBuffs) this.alchemyBuffs = createEmptyAlchemyBuffs();
    const dur = def.durSec || 900;
    if (itemId === 'goblin_greed_charm') this.alchemyBuffs.greed = dur;
    else if (itemId === 'hydra_venom_sac') this.alchemyBuffs.hydraVenom = dur;
    else if (itemId === 'mirage_cloak_charm') {
      this.alchemyBuffs.mirageCloak = dur;
      if (this.activeHeroId) this.computeHeroStats(this.activeHeroId);
    }
    else if (itemId === 'scorpion_carapace_charm') {
      this.alchemyBuffs.scorpionCarapace = dur;
      if (this.activeHeroId) this.computeHeroStats(this.activeHeroId);
    }
    this.save(false);
    return { ok: true, durSec: dur, itemId, def };
  },

  /* ==================== CH.II DUAL-SEAL PROGRESSION (SONG ĐỘC PHONG ẤN) ==================== */
  getCh2SealCount() {
    const s = this.ch2SealsBroken || {};
    return (s.hydra ? 1 : 0) + (s.scorpion ? 1 : 0);
  },

  isCh2TreantUnlocked() {
    if (this.ch2TreantUnlocked) return true;
    const s = this.ch2SealsBroken || {};
    if (s.hydra && s.scorpion) return true;
    if (this.defeatedBossMaps && this.defeatedBossMaps[2]) return true;
    return false;
  },

  breakCh2Seal(sealKey) {
    if (sealKey !== 'hydra' && sealKey !== 'scorpion') return { brokenNow: false, count: this.getCh2SealCount(), newlyUnlocked: false };
    if (!this.ch2SealsBroken) this.ch2SealsBroken = { hydra: false, scorpion: false };
    const wasUnlocked = this.isCh2TreantUnlocked();
    const prevVal = !!this.ch2SealsBroken[sealKey];
    this.ch2SealsBroken[sealKey] = true;
    const count = this.getCh2SealCount();
    const nowUnlocked = !!(this.ch2SealsBroken.hydra && this.ch2SealsBroken.scorpion);
    if (nowUnlocked) this.ch2TreantUnlocked = true;
    this.save(false);
    return {
      brokenNow: !prevVal,
      count,
      newlyUnlocked: !wasUnlocked && nowUnlocked
    };
  },

  getGreedGoldMult() {
    return (this.alchemyBuffs && this.alchemyBuffs.greed > 0) ? 1.40 : 1.0;
  },

  getGreedDropMult() {
    return (this.alchemyBuffs && this.alchemyBuffs.greed > 0) ? 1.25 : 1.0;
  },

  getAllEquippedUids() {
    const s = new Set();
    for (const h of HEROES) {
      const hd = this.heroes[h.id];
      if (!hd || !hd.equip) continue;
      for (const sl of EQUIP_SLOTS) {
        const it = hd.equip[sl.key];
        if (it && it.uid) s.add(it.uid);
      }
    }
    return s;
  },

  getQualityCaps() {
    const q = (this.settings && GRAPHICS_PRESETS[this.settings.quality]) ? this.settings.quality : loadSavedGraphicsQuality();
    return GRAPHICS_PRESETS[q] || GRAPHICS_PRESETS.high;
  },

  getFpsLimit() {
    const v = (this.settings && (this.settings.fpsLimit === '60' || this.settings.fpsLimit === 'auto'))
      ? this.settings.fpsLimit
      : loadSavedFpsLimit();
    return v;
  },

  isAutoLowPerfEnabled() {
    if (this.settings && typeof this.settings.autoLowPerf === 'boolean') return this.settings.autoLowPerf;
    return loadSavedAutoLowPerf();
  },

  createHeroRecord(h) {
    const startWep = LootSys.createDefaultWeapon(h);
    const startArm = LootSys.createArtifact({ slot: 'armor', rarity: 0, chapter: 1, setId: 'art_ch1_1', customName: 'Giáp Kỵ Sĩ Thảo Nguyên' });
    const steleBonus = Object.keys(this.steleClaimed || {}).length;
    return {
      id: h.id, level: 1, exp: 0, expNext: (typeof getHeroExpNext === 'function' ? getHeroExpNext(1) : 200), statPts: 0,
      alloc: { str: 0, agi: 0, int: 0, vit: 0 },
      skillPoints: steleBonus,
      skillLevels: { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
      skillBranches: { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null },
      hp: h.base.hp + 100,
      mp: h.roleKey === 'mage' ? 155 : h.roleKey === 'summoner' ? 140 : h.roleKey === 'fighter' ? 110 : 120,
      equip: { weapon: startWep, armor: startArm, helmet: null, boots: null, ring: null, amulet: null }
    };
  },

  createFresh() {
    this.schemaVersion = SAVE_SCHEMA_VERSION;
    this.activeHeroId = 'kael';
    this.unlockedHeroes = [...DEFAULT_UNLOCKED_HEROES];
    this.currentMapId = 0;
    this.unlockedMaps = { 0: true, 1: true };
    this.chapterMaxFloor = { 1: 1 };
    this.defeatedBossMaps = {};
    this.defeatedBosses = [];
    this.defeatedMiniBosses = {};
    this.maxUnlockedChapter = 1;
    this.bossRespawnAt = {};
    this.bossRespawns = {};
    this.lastStalkerAmbushAt = 0;
    this.ch2SealsBroken = { hydra: false, scorpion: false };
    this.ch2TreantUnlocked = false;
    this.gold = 900;
    this.essence = 180;
    this.potions = 6;
    this.potionBag = createDefaultPotionBag();
    this.alchemyBuffs = createEmptyAlchemyBuffs();
    this.goldenKeys = 0;
    this.resin = RESIN_MAX;
    this.lastResinUpdate = Date.now();
    this.condensedResin = 2;
    this.lastDailyResinDay = '';
    this.worldTier = 1;
    this.maxWorldTier = 1;
    this.bag = [];
    this.inventory = { materials: createEmptyMaterialsMap(), runes: createEmptyRunesMap() };
    this.heroes = {};
    this.bossMats = { mat_slime: 0, mat_treant: 0, mat_bone: 0, mat_vampire: 0, mat_magma: 0, mat_frost: 0, mat_void: 0 };
    this.bestiary = {};
    for (const b of BESTIARY_DEFS) this.bestiary[b.id] = 0;
    this.saveSchemaVersion = 12;
    this.storyClaimed = {};
    this.storyAccepted = { st_ch1: true };
    this.storyProgress = createDefaultStoryProgress();
    this.rescuedLore = {};
    this.blessing = null;
    this.devilPact = null;
    this.onboardingDismissed = false;
    this.settings = { sfxVol: 1.0, bgmVol: 0.8, showFps: true, screenShake: true, quality: loadSavedGraphicsQuality(), fpsLimit: loadSavedFpsLimit(), autoLowPerf: loadSavedAutoLowPerf(), controlMode: 'auto' };
    this.gems = [
      { uid: 'g_init_1', type: 'ruby', tier: 1 },
      { uid: 'g_init_2', type: 'emerald', tier: 1 },
      { uid: 'g_init_3', type: 'topaz', tier: 1 }
    ];
    this.maxRiftFloor = 0;
    this.achievements = {};
    this.steleClaimed = {};
    this.housing = (typeof HousingSys !== 'undefined') ? HousingSys.createDefaultHousing() : null;
    this.progress = { kills: 0, bossKills: 0, enhances: 0, maxCombo: 0, coopGames: 0, domainClears: 0 };

    for (const h of HEROES) {
      this.heroes[h.id] = this.createHeroRecord(h);
      this.computeHeroStats(h.id);
      this.heroes[h.id].hp = this.heroes[h.id].stats.maxHp;
      this.heroes[h.id].mp = this.heroes[h.id].stats.maxMp;
    }

    // Starter Shared Bag: +0 Ch.I Artifacts + +0 weapons across valid weapon types
    this.bag.push(
      LootSys.createArtifact({ slot: 'helmet', rarity: 1, chapter: 1, setId: 'art_ch1_1' }),
      LootSys.createArtifact({ slot: 'boots',  rarity: 1, chapter: 1, setId: 'art_ch1_2' }),
      LootSys.createArtifact({ slot: 'ring',   rarity: 1, chapter: 1, setId: 'art_ch1_4' }),
      LootSys.createArtifact({ slot: 'amulet', rarity: 1, chapter: 1, setId: 'art_ch1_3' }),
      LootSys.createArtifact({ slot: 'armor',  rarity: 0, chapter: 1, setId: 'art_ch1_3' }),
      LootSys.createWeapon({ weaponType: 'greatsword', rarity: 0, chapter: 1 }),
      LootSys.createWeapon({ weaponType: 'dagger',     rarity: 0, chapter: 1 }),
      LootSys.createWeapon({ weaponType: 'staff',      rarity: 0, chapter: 1 }),
      LootSys.createWeapon({ weaponType: 'bow',        rarity: 0, chapter: 1 }),
      LootSys.createWeapon({ weaponType: 'book',       rarity: 0, chapter: 1 })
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
    this.chapterMaxFloor = this.chapterMaxFloor || { 1: 1 };
    for (let ch = 1; ch <= maxChCap; ch++) {
      const flCount = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(ch) : 1;
      if (flCount > 1) {
        const curMax = Math.max(1, Math.min(flCount, Math.floor(Number(this.chapterMaxFloor[ch]) || 1)));
        // Existing saves that already defeated this Chapter's Boss can jump straight to any floor!
        this.chapterMaxFloor[ch] = this.defeatedBossMaps[ch] ? flCount : curMax;
      }
    }
  },

  getChapterMaxFloor(mapId) {
    const id = Number(mapId);
    const flCount = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(id) : 1;
    if (flCount <= 1) return 1;
    if (this.defeatedBossMaps && this.defeatedBossMaps[id]) return flCount;
    const saved = this.chapterMaxFloor ? Math.floor(Number(this.chapterMaxFloor[id]) || 1) : 1;
    return clamp(saved, 1, flCount);
  },

  unlockChapterFloor(mapId, floorNum) {
    const id = Number(mapId);
    const flCount = (typeof getChapterFloorCount === 'function') ? getChapterFloorCount(id) : 1;
    if (flCount <= 1) return 1;
    this.chapterMaxFloor = this.chapterMaxFloor || {};
    const target = clamp(Math.floor(Number(floorNum) || 1), 1, flCount);
    const prev = Math.max(1, Math.floor(Number(this.chapterMaxFloor[id]) || 1));
    if (target > prev) {
      this.chapterMaxFloor[id] = target;
      this.save(false);
    }
    return this.chapterMaxFloor[id];
  },

  recordBossDefeat(mapId) {
    const maxChCap = (typeof MAX_CHAPTER_ID !== 'undefined') ? MAX_CHAPTER_ID : 7;
    const id = Number(mapId);
    if (!(id >= 1 && id <= maxChCap)) return { wasFirst: false, nextMapId: null };
    this.defeatedBossMaps = this.defeatedBossMaps || {};
    const wasFirst = !this.defeatedBossMaps[id];
    this.defeatedBossMaps[id] = true;
    this.syncChapterProgression();
    this.checkChapterBossHeroUnlocks(id, false);
    const nextMapId = id < maxChCap ? id + 1 : null;
    this.save(false);
    return { wasFirst, nextMapId };
  },

  normalizeUnlockedHeroes(rawList) {
    const validIds = new Set(HEROES.map(h => h.id));
    const starters = (typeof DEFAULT_UNLOCKED_HEROES !== 'undefined') ? DEFAULT_UNLOCKED_HEROES : ['kael', 'lyra'];
    const out = [];
    const seen = new Set();
    for (const id of starters) {
      if (validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    if (Array.isArray(rawList)) {
      for (const id of rawList) {
        if (validIds.has(id) && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
    return out;
  },

  isHeroUnlocked(heroId) {
    if (!heroId) return false;
    const rule = (typeof getHeroUnlockRule === 'function') ? getHeroUnlockRule(heroId) : null;
    if (rule && rule.starter) return true;
    if (!Array.isArray(this.unlockedHeroes)) this.unlockedHeroes = this.normalizeUnlockedHeroes([]);
    return this.unlockedHeroes.includes(heroId);
  },

  getHeroUnlockReason(heroId) {
    const rule = (typeof getHeroUnlockRule === 'function') ? getHeroUnlockRule(heroId) : null;
    return rule ? rule.reason : 'Hoàn thành cốt truyện tương ứng';
  },

  unlockHeroByStory(heroId, reasonText = '') {
    const hDef = HEROES.find(h => h.id === heroId);
    if (!hDef) return { ok: false };
    this.unlockedHeroes = this.normalizeUnlockedHeroes(this.unlockedHeroes);
    const ruleReason = reasonText || this.getHeroUnlockReason(heroId);
    if (this.unlockedHeroes.includes(heroId)) {
      return { ok: true, alreadyUnlocked: true, heroId, heroDef: hDef, reason: ruleReason };
    }
    this.unlockedHeroes.push(heroId);
    this.save(false);
    if (typeof SFX !== 'undefined' && SFX.play) SFX.play('lvl');
    if (typeof UI !== 'undefined') {
      if (UI.showHeroUnlockBanner) UI.showHeroUnlockBanner(hDef, ruleReason);
      else if (UI.toast) UI.toast(`🎉 CHIÊU MỘ THÀNH CÔNG: ${hDef.name} đã gia nhập đội hình!`, 'text-amber-300');
      if (typeof Game !== 'undefined') {
        if (Game.state === 'SELECT' && UI.renderCharSelect) UI.renderCharSelect();
        else if (Game.state === 'TITLE' && UI.renderTitleScreen) UI.renderTitleScreen();
      }
    }
    return { ok: true, newlyUnlocked: true, heroId, heroDef: hDef, reason: ruleReason };
  },

  checkChapterBossHeroUnlocks(chapterId, silent = false) {
    const ch = Math.floor(Number(chapterId) || 0);
    if (ch < 1 || typeof HERO_UNLOCK_RULES === 'undefined') return [];
    const unlockedNow = [];
    for (const rule of Object.values(HERO_UNLOCK_RULES)) {
      if (rule && rule.kind === 'chapter_boss' && rule.chapter === ch) {
        if (silent) {
          this.unlockedHeroes = this.normalizeUnlockedHeroes([...(this.unlockedHeroes || []), rule.heroId]);
        } else {
          const res = this.unlockHeroByStory(rule.heroId, rule.reason);
          if (res.newlyUnlocked) unlockedNow.push(rule.heroId);
        }
      }
    }
    return unlockedNow;
  },

  recordMiniBossDefeat(mType) {
    if (!mType) return;
    this.defeatedMiniBosses = this.defeatedMiniBosses || {};
    this.defeatedMiniBosses[mType] = true;
    if (mType === 'bone_dragon' || mType === 'desert_stalker') {
      this.unlockHeroByStory('vesper', this.getHeroUnlockReason('vesper'));
    }
    this.save(false);
  },

  syncHeroUnlocksFromProgress(silent = true) {
    this.unlockedHeroes = this.normalizeUnlockedHeroes(this.unlockedHeroes);
    const grants = new Set();
    const isChCleared = (ch) => !!(
      (this.defeatedBossMaps && this.defeatedBossMaps[ch]) ||
      (this.storyClaimed && this.storyClaimed[`st_ch${ch}`]) ||
      (ch < 7 && this.isMapUnlocked && this.isMapUnlocked(ch + 1))
    );
    for (let ch = 2; ch <= 7; ch++) {
      if (isChCleared(ch)) {
        for (const rule of Object.values(HERO_UNLOCK_RULES || {})) {
          if (rule && rule.kind === 'chapter_boss' && rule.chapter === ch) grants.add(rule.heroId);
        }
      }
    }
    const ch3MbCleared = !!(
      (this.defeatedMiniBosses && (this.defeatedMiniBosses.bone_dragon || this.defeatedMiniBosses.desert_stalker)) ||
      (this.bestiary && ((this.bestiary.bone_dragon || 0) > 0 || (this.bestiary.desert_stalker || 0) > 0)) ||
      (this.bossRespawns && ((this.bossRespawns.bone_dragon || 0) > 0 || (this.bossRespawns.desert_stalker || 0) > 0))
    );
    if (ch3MbCleared) grants.add('vesper');

    for (const hid of grants) {
      if (silent) {
        if (!this.unlockedHeroes.includes(hid)) this.unlockedHeroes.push(hid);
      } else {
        this.unlockHeroByStory(hid);
      }
    }
    if (!this.isHeroUnlocked(this.activeHeroId)) {
      this.activeHeroId = 'kael';
    }
  },

  normalizeStoryProgress(raw) {
    const def = createDefaultStoryProgress();
    if (!raw || typeof raw !== 'object') return def;
    let step = clamp(Math.floor(Number(raw.ch1Step) || 0), 0, 7);
    if (raw.seenScenes && typeof raw.seenScenes === 'object') def.seenScenes = { ...raw.seenScenes };
    if (raw.clues && typeof raw.clues === 'object') def.clues = { ...raw.clues };
    if (raw.talkedNpcs && typeof raw.talkedNpcs === 'object') def.talkedNpcs = { ...raw.talkedNpcs };
    if (raw.foundProps && typeof raw.foundProps === 'object') def.foundProps = { ...raw.foundProps };
    if (raw.sideQuests && typeof raw.sideQuests === 'object') {
      def.sideQuests.bakerGiftClaimed = !!raw.sideQuests.bakerGiftClaimed;
      def.sideQuests.mayBasketReturned = !!raw.sideQuests.mayBasketReturned;
      def.sideQuests.tungBountyClaimed = !!raw.sideQuests.tungBountyClaimed;
    }
    if (raw.puzzles && typeof raw.puzzles === 'object') {
      def.puzzles.townInterrogationSolved = !!raw.puzzles.townInterrogationSolved;
      def.puzzles.forestRunesSolved = !!raw.puzzles.forestRunesSolved;
      def.puzzles.forestRunesFails = Math.max(0, Math.floor(Number(raw.puzzles.forestRunesFails) || 0));
    } else if (step === 6 && def.seenScenes.ch1_epilogue_town) {
      // Auto-migrate legacy 6-step Ch.I completion -> 7-step completion
      step = 7;
    }
    def.ch1Step = step;
    return def;
  },

  getCh1Step() {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    return clamp(Math.floor(Number(this.storyProgress.ch1Step) || 0), 0, 7);
  },

  hasSeenScene(sceneId) {
    return !!(this.storyProgress && this.storyProgress.seenScenes && this.storyProgress.seenScenes[sceneId]);
  },

  markSceneSeen(sceneId) {
    if (!sceneId) return;
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    this.storyProgress.seenScenes[sceneId] = true;
    this.save(false);
  },

  advanceCh1Step(nextStep) {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    const target = clamp(Math.floor(Number(nextStep) || 0), 0, 7);
    if (target <= this.storyProgress.ch1Step) return false;
    this.storyProgress.ch1Step = target;
    this.save(false);
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    return true;
  },

  grantClue(clueId) {
    if (!clueId) return false;
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    if (!this.storyProgress.clues) this.storyProgress.clues = {};
    const wasNew = !this.storyProgress.clues[clueId];
    this.storyProgress.clues[clueId] = true;
    if (wasNew) {
      this.save(false);
      if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    }
    return wasNew;
  },

  hasClue(clueId) {
    return !!(this.storyProgress && this.storyProgress.clues && this.storyProgress.clues[clueId]);
  },

  getClueCount() {
    if (!this.storyProgress || !this.storyProgress.clues) return 0;
    const keys = ['clue_midnight_cart', 'clue_red_mud_boots', 'clue_east_manifest'];
    let c = 0;
    for (let i = 0; i < keys.length; i++) if (this.storyProgress.clues[keys[i]]) c++;
    return c;
  },

  isTownInterrogationSolved() {
    return !!(this.storyProgress && this.storyProgress.puzzles && this.storyProgress.puzzles.townInterrogationSolved);
  },

  solveTownInterrogation() {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    if (!this.storyProgress.puzzles) this.storyProgress.puzzles = { townInterrogationSolved: false, forestRunesSolved: false, forestRunesFails: 0 };
    if (this.storyProgress.puzzles.townInterrogationSolved) return false;
    this.storyProgress.puzzles.townInterrogationSolved = true;
    this.save(false);
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    return true;
  },

  isForestRunesSolved() {
    return !!(this.storyProgress && this.storyProgress.puzzles && this.storyProgress.puzzles.forestRunesSolved);
  },

  recordForestRuneFail() {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    if (!this.storyProgress.puzzles) this.storyProgress.puzzles = { townInterrogationSolved: false, forestRunesSolved: false, forestRunesFails: 0 };
    this.storyProgress.puzzles.forestRunesFails = (this.storyProgress.puzzles.forestRunesFails || 0) + 1;
    this.save(false);
    return this.storyProgress.puzzles.forestRunesFails;
  },

  solveForestRunes() {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    if (!this.storyProgress.puzzles) this.storyProgress.puzzles = { townInterrogationSolved: false, forestRunesSolved: false, forestRunesFails: 0 };
    if (this.storyProgress.puzzles.forestRunesSolved) return false;
    this.storyProgress.puzzles.forestRunesSolved = true;
    this.save(false);
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    return true;
  },

  markNpcTalked(npcId) {
    if (!npcId) return;
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    this.storyProgress.talkedNpcs[npcId] = true;
    this.save(false);
  },

  markLorePropFound(propId) {
    if (!propId) return;
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    const wasNew = !this.storyProgress.foundProps[propId];
    this.storyProgress.foundProps[propId] = true;
    this.save(false);
    if (typeof UI !== 'undefined' && UI.updateHUD) UI.updateHUD();
    return wasNew;
  },

  syncStoryProgressFromLegacy() {
    if (!this.storyProgress) this.storyProgress = createDefaultStoryProgress();
    const ch1Cleared = !!(
      (this.defeatedBossMaps && this.defeatedBossMaps[1]) ||
      (this.storyClaimed && this.storyClaimed.st_ch1) ||
      this.isMapUnlocked(2)
    );
    if (ch1Cleared) {
      const target = (this.storyClaimed && this.storyClaimed.st_ch1) ? 7 : 6;
      if (this.storyProgress.ch1Step < target) this.storyProgress.ch1Step = target;
      const doneScenes = ['ch1_intro_square', 'ch1_forge_socket', 'ch1_forest_gate', 'ch1_refugee_and_pillar', 'ch1_goblin_intro', 'ch1_goblin_clear', 'ch1_slime_intro', 'ch1_slime_clear'];
      if (target >= 7) doneScenes.push('ch1_epilogue_town');
      for (const sid of doneScenes) this.storyProgress.seenScenes[sid] = true;
    }
  },

  startNewGameSave() {
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem(this.KEY); } catch (e) {}
    this.createFresh();
    this.hasExistingSave = false;
    this.save(false);
    return true;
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

  /** Count equipped pieces across the 5 Artifact slots (armor, helmet, boots, ring, amulet/relic) for the 28 ARTIFACT_SETS */
  getHeroArtifactSetCounts(heroId) {
    const counts = {};
    const hd = this.heroes[heroId];
    if (!hd || !hd.equip) return counts;
    for (const slKey of ARTIFACT_SLOTS) {
      const it = hd.equip[slKey];
      const sid = it && (it.artifactSetId || it.setId);
      if (sid && ARTIFACT_SETS[sid]) {
        counts[sid] = (counts[sid] || 0) + 1;
      }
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
    const artifactSetCounts = this.getHeroArtifactSetCounts(heroId);

    let hp = def.base.hp + (hd.level - 1) * 26 + best.hp + ach.hp;
    let atk = def.base.atk + (hd.level - 1) * 4.3 + best.atk + ach.atk;
    let defVal = def.base.def + (hd.level - 1) * 1.45 + best.def + ach.def;
    let crit = def.base.crit + (heroId === 'vesper' ? 6 : 0) + best.crit + ach.crit;
    let critDmg = def.base.critDmg + best.critDmg + ach.critDmg;
    let atkSpdPct = (heroId === 'sylvan' ? 12 : 0);
    let skillDmgPct = 0;
    let spd = def.base.spd + (heroId === 'sylvan' ? 22 : 0) + best.spd + ach.spd;
    let lifesteal = (heroId === 'vlad' ? 1.0 : 0) + best.lifesteal + ach.lifesteal;
    let cdr = (heroId === 'lyra' ? 10 : 0) + (heroId === 'nova' ? 15 : 0);

    // Skill Evolution Tree Passive Stat Bonuses (BASIC branch perks)
    if (typeof SkillTreeSys !== 'undefined' && hd.skillLevels) {
      const bm = SkillTreeSys.getSkillMods(heroId, hd.skillLevels, hd.skillBranches, 'BASIC');
      if (bm.branch === 'A') {
        if (heroId === 'kael' || heroId === 'sylvan' || heroId === 'vance') atkSpdPct += 18 * bm.branchPower;
        if (heroId === 'vesper') crit += 15 * bm.branchPower;
        if (heroId === 'ragnar') lifesteal += (bm.branchPower >= 1.2 ? 4 : 3);
        if (heroId === 'vlad') { lifesteal += 1.0 * bm.branchPower; atkSpdPct += 12 * bm.branchPower; }
      } else if (bm.branch === 'B') {
        if (heroId === 'vance') critDmg += 45 * bm.branchPower;
      }
    }

    let weaponMeta = getWeaponMeta(def.weaponType);
    let wepThemePoison = 0;
    let redPassive = null;
    let socketRune = null;
    let weaponArmorPenPct = 0;

    for (const sl of EQUIP_SLOTS) {
      const it = hd.equip[sl.key];
      if (!it) continue;
      if (sl.key === 'weapon') {
        if (it.weaponType || it.subType) weaponMeta = getWeaponMeta(it.weaponType || it.subType);
        if (it.themeBonus && it.themeBonus.poisonHitPct) wepThemePoison += it.themeBonus.poisonHitPct;
        if (it.catalystBonus && it.catalystBonus.poisonHitPct) wepThemePoison += it.catalystBonus.poisonHitPct;
        if (it.redPassive) redPassive = it.redPassive;
        if (it.socketRune && typeof getWeaponRuneDef === 'function') {
          const rDef = getWeaponRuneDef(it.socketRune);
          if (rDef) {
            socketRune = it.socketRune;
            if (rDef.atkSpdBonus) atkSpdPct += rDef.atkSpdBonus;
            if (rDef.armorPenPct) weaponArmorPenPct += rDef.armorPenPct;
          }
        }
      }
      const m = LootSys.itemStatsMap(it);
      hp += m.hp; atk += m.atk; defVal += m.def;
      crit += m.crit; critDmg += m.critDmg;
      atkSpdPct += m.atkSpd; skillDmgPct += (m.skillDmg || 0);
      spd += m.spd;
      lifesteal += m.lifesteal; cdr += m.cdr;
    }

    // Legacy Equipment Set Bonuses (2 / 4 / 6 Pieces)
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

    // ==================== 28 ARTIFACT SET BONUSES (2-PIECE & 4-PIECE ACTIVATION!) ====================
    const artFlags = {
      basicDmgPct: 0,
      healBonusPct: 0,
      hpRegenPct3s: 0,
      normalMobDmgPct: 0,
      poisonDmgPct: 0,
      poisonSpread: false,
      dmgReductionPct: 0,
      summonHpPct: 0,
      summonDmgPct: 0,
      summonDurBonus: 0,
      ccBonusDmgPct: 0,
      armorPenPct: 0,
      evadePct: 0,
      shieldPowerPct: 0,
      shieldedAtkPct: 0,
      startShieldPct: 0,
      highHpDmgPct: 0,
      bleedOnCrit: false,
      bleedBonusDmgPct: 0,
      hpToAtkPct: 0,
      skillBurn: false,
      burnBonusDmgPct: 0,
      lavaKillExplode: false,
      reflectDmgPct: 0,
      ultDmgPct: 0,
      frostCritBonus: 0,
      hitSlow: false,
      autoShield12sPct: 0,
      mpCostReducePct: 0,
      lowHpBerserk: false,
      allDmgPct: 0,
      voidCritExplode: false,
      skillRadiusPct: 0,
      reviveOnce: false
    };
    let artHpPct = 0, artAtkPct = 0, artDefPct = 0, artSpdPct = 0, artMpRegenPct = 0, artFlatMp = 0;
    const applyArtEffect = (eff) => {
      if (!eff) return;
      if (eff.atkPct) artAtkPct += eff.atkPct;
      if (eff.hpPct) artHpPct += eff.hpPct;
      if (eff.defPct) artDefPct += eff.defPct;
      if (eff.spdPct) artSpdPct += eff.spdPct;
      if (eff.spd) spd += eff.spd;
      if (eff.atkSpd) atkSpdPct += eff.atkSpd;
      if (eff.crit) crit += eff.crit;
      if (eff.critDmg) critDmg += eff.critDmg;
      if (eff.cdr) cdr += eff.cdr;
      if (eff.skillDmg) skillDmgPct += eff.skillDmg;
      if (eff.lifesteal) lifesteal += eff.lifesteal;
      if (eff.mpRegenPct) artMpRegenPct += eff.mpRegenPct;
      if (eff.flatMp) artFlatMp += eff.flatMp;
      // Combat flags
      if (eff.basicDmgPct) artFlags.basicDmgPct += eff.basicDmgPct;
      if (eff.healBonusPct) artFlags.healBonusPct += eff.healBonusPct;
      if (eff.hpRegenPct3s) artFlags.hpRegenPct3s += eff.hpRegenPct3s;
      if (eff.normalMobDmgPct) artFlags.normalMobDmgPct += eff.normalMobDmgPct;
      if (eff.poisonDmgPct) artFlags.poisonDmgPct += eff.poisonDmgPct;
      if (eff.poisonSpread) artFlags.poisonSpread = true;
      if (eff.dmgReductionPct) artFlags.dmgReductionPct += eff.dmgReductionPct;
      if (eff.summonHpPct) artFlags.summonHpPct += eff.summonHpPct;
      if (eff.summonDmgPct) artFlags.summonDmgPct += eff.summonDmgPct;
      if (eff.summonDurBonus) artFlags.summonDurBonus += eff.summonDurBonus;
      if (eff.ccBonusDmgPct) artFlags.ccBonusDmgPct += eff.ccBonusDmgPct;
      if (eff.armorPenPct) artFlags.armorPenPct += eff.armorPenPct;
      if (eff.evadePct) artFlags.evadePct += eff.evadePct;
      if (eff.shieldPowerPct) artFlags.shieldPowerPct += eff.shieldPowerPct;
      if (eff.shieldedAtkPct) artFlags.shieldedAtkPct += eff.shieldedAtkPct;
      if (eff.startShieldPct) artFlags.startShieldPct += eff.startShieldPct;
      if (eff.highHpDmgPct) artFlags.highHpDmgPct += eff.highHpDmgPct;
      if (eff.bleedOnCrit) artFlags.bleedOnCrit = true;
      if (eff.bleedBonusDmgPct) artFlags.bleedBonusDmgPct += eff.bleedBonusDmgPct;
      if (eff.hpToAtkPct) artFlags.hpToAtkPct += eff.hpToAtkPct;
      if (eff.skillBurn) artFlags.skillBurn = true;
      if (eff.burnBonusDmgPct) artFlags.burnBonusDmgPct += eff.burnBonusDmgPct;
      if (eff.lavaKillExplode) artFlags.lavaKillExplode = true;
      if (eff.reflectDmgPct) artFlags.reflectDmgPct += eff.reflectDmgPct;
      if (eff.ultDmgPct) artFlags.ultDmgPct += eff.ultDmgPct;
      if (eff.frostCritBonus) artFlags.frostCritBonus += eff.frostCritBonus;
      if (eff.hitSlow) artFlags.hitSlow = true;
      if (eff.autoShield12sPct) artFlags.autoShield12sPct += eff.autoShield12sPct;
      if (eff.mpCostReducePct) artFlags.mpCostReducePct += eff.mpCostReducePct;
      if (eff.lowHpBerserk) artFlags.lowHpBerserk = true;
      if (eff.allDmgPct) artFlags.allDmgPct += eff.allDmgPct;
      if (eff.voidCritExplode) artFlags.voidCritExplode = true;
      if (eff.skillRadiusPct) artFlags.skillRadiusPct += eff.skillRadiusPct;
      if (eff.reviveOnce) artFlags.reviveOnce = true;
    };

    const activeArtifactSets = [];
    for (const [sid, cnt] of Object.entries(artifactSetCounts)) {
      const sd = ARTIFACT_SETS[sid];
      if (!sd) continue;
      const active2 = cnt >= 2;
      const active4 = cnt >= 4;
      if (active2) applyArtEffect(sd.e2);
      if (active4) applyArtEffect(sd.e4);
      activeArtifactSets.push({
        setId: sid,
        chapter: sd.chapter,
        name: sd.name,
        icon: sd.icon,
        color: sd.color,
        count: cnt,
        active2,
        active4,
        b2: sd.b2,
        b4: sd.b4
      });
    }
    activeArtifactSets.sort((a, b) => (b.count - a.count) || (b.chapter - a.chapter));

    if (artHpPct > 0) hp *= (1 + artHpPct);
    if (artDefPct > 0) defVal *= (1 + artDefPct);
    if (artSpdPct > 0) spd *= (1 + artSpdPct);
    if (artAtkPct > 0) atk *= (1 + artAtkPct);
    if (artFlags.hpToAtkPct > 0) atk += Math.round(hp * artFlags.hpToAtkPct);
    artFlags.dmgReductionPct = Math.min(60, artFlags.dmgReductionPct);
    artFlags.evadePct = Math.min(50, artFlags.evadePct);
    artFlags.armorPenPct = Math.min(75, artFlags.armorPenPct);

    // Innate Hero Weapon Mastery Bonuses (always active with each hero's weapon class!)
    if (heroId === 'vesper') atkSpdPct += 10;
    if (heroId === 'vance') critDmg += 12;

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

    // 5-Potion Alchemy Buff Modifiers (stackable simultaneously: P-ATK / M-ATK / ASPD +20% for 180s + Scorpion Carapace +25% DEF)
    const ab = this.alchemyBuffs || createEmptyAlchemyBuffs();
    const potionPatkMult = ab.patk > 0 ? 1.20 : 1.0;
    const potionMatkMult = ab.matk > 0 ? 1.20 : 1.0;
    const potionAspdMult = ab.aspd > 0 ? 1.20 : 1.0;
    if (ab.aspd > 0) atkSpdPct += 20;
    if (ab.scorpionCarapace > 0) defVal *= 1.25;
    const hasMirageCloak = ab.mirageCloak > 0; // Áo Choàng Ảo Ảnh: +20% Tốc chạy & +15% Né
    const hasHydraVenom = ab.hydraVenom > 0;
    const hasScorpionCarapace = ab.scorpionCarapace > 0;

    const baseMp = def.roleKey === 'mage' ? 155 : def.roleKey === 'summoner' ? 140 : def.roleKey === 'fighter' ? 110 : 120;
    const baseMpRegen = def.roleKey === 'mage' ? 9.2 : def.roleKey === 'summoner' ? 7.8 : 6.8;
    const maxMp = Math.round(baseMp + (hd.level - 1) * 6 + (sets.void2 ? 30 : 0) + (sets.storm2 ? 20 : 0) + artFlatMp);
    const mpRegen = Math.round((baseMpRegen + (sets.storm4 ? 2.5 : 0)) * (1 + artMpRegenPct) * 10) / 10;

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
      skillDmg: Math.round(skillDmgPct * 10) / 10,
      potionPatkMult,
      potionMatkMult,
      potionAspdMult,
      hasHydraVenom,
      hasScorpionCarapace,
      hasMirageCloak,
      evasionPct: hasMirageCloak ? 15 : 0,
      wepThemePoison: Math.round(wepThemePoison * 100) / 100,
      socketRune,
      weaponArmorPenPct,
      redPassive,
      spd: Math.min(560, Math.round(spd * (hasMirageCloak ? 1.20 : 1))),
      lifesteal: Math.min(20, Math.round(lifesteal * 10) / 10),
      cdr: Math.min(70, Math.round(cdr * 10) / 10),
      range: weaponMeta.range,
      ranged: weaponMeta.ranged,
      weaponType: weaponMeta.id,
      weaponName: weaponMeta.name,
      weaponShape: weaponMeta.shape,
      setCounts,
      sets,
      artifactSetCounts,
      activeArtifactSets,
      artFlags
    };
    const artSetCp = activeArtifactSets.reduce((s, a) => s + (a.active2 ? 120 : 0) + (a.active4 ? 280 : 0), 0);
    stats.cp = Math.round(stats.atk * 5 + stats.maxHp * 0.55 + stats.def * 6 + stats.crit * 14 + stats.critDmg * 2.5 + stats.atkSpd * 90 + stats.skillDmg * 10 + stats.lifesteal * 18 + stats.cdr * 10 + artSetCp);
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
    if (q.chapter >= 2 && this.checkChapterBossHeroUnlocks) {
      this.checkChapterBossHeroUnlocks(q.chapter, false);
    }

    this.gold += q.rewardGold || 0;
    this.essence += q.rewardEss || 0;
    if (q.rewardCondensedResin) {
      this.condensedResin = Math.max(0, Math.floor(this.condensedResin || 0)) + q.rewardCondensedResin;
    }
    const hDef = getHeroDef(this.activeHeroId);
    const lv = this.heroes[this.activeHeroId] ? this.heroes[this.activeHeroId].level : 1;

    if (q.rewardUnique) {
      const it = LootSys.createUnique(q.rewardUnique, Math.max(lv, 20));
      this.bag.push(it);
      UI.toast(`🔥 Nhận Vũ Khí Đỏ: ${it.name}${q.rewardCondensedResin ? ` + 🌙${q.rewardCondensedResin} Nhựa Cô Đặc` : ''}!`, 'text-orange-300');
    } else if (q.rewardWeapon) {
      const it = q.rewardWeapon >= 5
        ? LootSys.createWeapon({ weaponType: hDef.weaponType, rarity: 5, chapter: q.chapter, coreChapter: q.chapter, locked: true })
        : LootSys.generate(Math.max(lv, q.chapter * 12), 'weapon', q.rewardWeapon, 80, hDef.weaponType, this.activeHeroId, q.chapter);
      this.bag.push(it);
      UI.toast(`⚔️ Nhận Vũ Khí thưởng: ${it.name}${q.rewardCondensedResin ? ` + 🌙${q.rewardCondensedResin} Nhựa Cô Đặc` : ''}!`, 'text-amber-300');
    } else if (q.rewardItem) {
      const it = LootSys.createArtifact({
        slot: q.rewardItem.slot,
        rarity: q.rewardItem.minRar,
        chapter: q.chapter,
        setId: q.rewardItem.setId || null
      });
      this.bag.push(it);
      UI.toast(`🎁 Nhận Thánh Di Vật cốt truyện: ${it.name}${q.rewardCondensedResin ? ` + 🌙${q.rewardCondensedResin} Nhựa Cô Đặc` : ''}!`, 'text-emerald-300');
    }
    SFX.play('lvl');
    this.save(false);
    return true;
  },

  normalizeItem(it, migrateWeaponReset = false, migrateArtifactReset = false) {
    if (!it) return null;
    if (it.slot === 'relic') it.slot = 'amulet';
    if (it.slot === 'weapon') {
      const wt = getWeaponMeta(it.weaponType || it.subType);
      it.weaponType = wt.id;
      it.subType = wt.name;
      it.rarity = clamp(getRarityId(it.rarity), 0, 5);
      it.rarityKey = getRarityKey(it.rarity);
      it.chapter = clamp(Math.floor(it.chapter || it.coreChapter || 1), 1, 7);
      if (migrateWeaponReset || typeof it.exp !== 'number') {
        it.enhance = 0;
        it.level = 0;
        it.exp = 0;
        it.totalInvestedExp = 0;
        const hpBoost = (it.themeBonus && it.themeBonus.hpLinePct ? it.themeBonus.hpLinePct : 0)
          + (it.catalystBonus && it.catalystBonus.hpLinePct ? it.catalystBonus.hpLinePct : 0);
        it.substats = LootSys.rollWeaponSubstats(wt.id, it.rarity, it.chapter, hpBoost);
      } else {
        it.enhance = clamp(Math.floor(it.enhance || 0), 0, MAX_WEAPON_ENHANCE);
        it.level = it.enhance;
        it.exp = Math.max(0, Math.floor(it.exp || 0));
        it.totalInvestedExp = Math.max(0, Math.floor(it.totalInvestedExp || 0));
      }
      if (it.rarity >= 5 && !it.redPassive) {
        const rpCh = it.coreChapter || it.chapter || 1;
        const rpDef = getBossForgeProfile(rpCh).redPassive;
        const rpPow = it.forgeMode === 'pure' ? 1.15 : 1.0;
        it.redPassive = { id: rpDef.id, chapter: rpCh, name: rpDef.name, icon: rpDef.icon, color: rpDef.color, desc: rpDef.desc, power: rpPow };
        it.uniqueDesc = `${rpDef.icon} Nội Tại Đỏ [${rpDef.name}${rpPow > 1 ? ' +15% Thuần Khiết' : ''}]: ${rpDef.desc}`;
      }
      it.mainStat = { key: 'atk', label: 'Công (ATK)', val: LootSys.calcWeaponAtk(it, 0), sfx: '' };
      it.socketRune = (typeof it.socketRune === 'string' && typeof WEAPON_RUNES !== 'undefined' && WEAPON_RUNES[it.socketRune]) ? it.socketRune : null;
      if (it.isDefault) it.locked = true;
    } else if (isArtifactSlot(it.slot)) {
      it.slot = normalizeArtifactSlot(it.slot);
      it.isArtifact = true;
      it.rarity = clamp(getRarityId(it.rarity), 0, 5);
      it.rarityKey = getRarityKey(it.rarity);
      let setId = it.artifactSetId || (ARTIFACT_SETS[it.setId] ? it.setId : null);
      if (!setId) {
        const ch = clamp(Math.floor(it.chapter || Math.ceil((it.level || 1) / 25) || 1), 1, 7);
        const chPool = ARTIFACT_SET_IDS.filter(id => ARTIFACT_SETS[id].chapter === ch);
        const hash = (it.uid || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
        setId = (chPool.length ? chPool : ARTIFACT_SET_IDS)[hash % (chPool.length || ARTIFACT_SET_IDS.length)];
      }
      const sd = ARTIFACT_SETS[setId] || ARTIFACT_SETS.art_ch1_1;
      it.setId = sd.id;
      it.artifactSetId = sd.id;
      it.chapter = clamp(Math.floor(it.chapter || sd.chapter || 1), 1, 7);
      const slotMeta = ARTIFACT_SLOT_META[it.slot] || ARTIFACT_SLOT_META.armor;
      const mainDef = ARTIFACT_MAIN_BASE[it.slot] || ARTIFACT_MAIN_BASE.armor;
      it.subType = slotMeta.label;
      if (migrateArtifactReset || typeof it.exp !== 'number') {
        it.enhance = 0;
        it.level = 0;
        it.exp = 0;
        it.totalInvestedExp = 0;
        it.substats = LootSys.rollArtifactSubstats(it.rarity, mainDef.key);
        if (!it.name || it.name.includes('Tập Sự')) it.name = `${slotMeta.piecePrefix} ${sd.name}`;
      } else {
        it.enhance = clamp(Math.floor(it.enhance || 0), 0, MAX_WEAPON_ENHANCE);
        it.level = it.enhance;
        it.exp = Math.max(0, Math.floor(it.exp || 0));
        it.totalInvestedExp = Math.max(0, Math.floor(it.totalInvestedExp || 0));
        if (!Array.isArray(it.substats) || it.substats.length === 0) {
          it.substats = LootSys.rollArtifactSubstats(it.rarity, mainDef.key);
        }
      }
      it.mainStat = { key: mainDef.key, label: mainDef.label, val: LootSys.calcArtifactMainStat(it, 0), sfx: mainDef.sfx };
      if (!Array.isArray(it.lastMilestoneEvents)) it.lastMilestoneEvents = [];
    }
    if (typeof it.sockets !== 'number') it.sockets = it.rarity >= 5 ? 3 : it.rarity >= 4 ? 2 : it.rarity >= 2 ? 1 : 0;
    if (!Array.isArray(it.gems)) it.gems = [];
    if (it.slot === 'weapon' && it.rarity >= 3 && !it.setId) it.setId = SET_IDS[(it.uid || '').length % SET_IDS.length];
    return it;
  },

  /* ==================== SKILL EVOLUTION TREE HELPERS (20 LEVELS + GOLD + SP + 5 MINI-BOSS BREAKTHROUGHS) ==================== */
  checkSkillUpgradeRequirements(heroId, slot) {
    const hd = this.heroes[heroId];
    if (!hd || typeof SkillTreeSys === 'undefined' || !SkillTreeSys.SLOTS.includes(slot)) {
      return { ok: false, isMax: true, missingReasons: ['Kỹ năng không hợp lệ'] };
    }
    const minLv = SkillTreeSys.getMinLv(slot);
    const curLv = (hd.skillLevels && typeof hd.skillLevels[slot] === 'number')
      ? Math.max(minLv, hd.skillLevels[slot])
      : minLv;
    const cost = SkillTreeSys.getUpgradeCost(slot, curLv);
    if (cost.isMax) {
      return { ok: false, ...cost, spHave: hd.skillPoints || 0, goldHave: this.gold || 0, matHave: 0, matNeed: 0, hasSp: true, hasGold: true, hasMat: true, missingReasons: ['Đã đạt cấp tối đa'] };
    }

    const spHave = Math.max(0, Math.floor(hd.skillPoints || 0));
    const goldHave = Math.max(0, Math.floor(this.gold || 0));
    const hasSp = spHave >= cost.spCost;
    const hasGold = goldHave >= cost.goldCost;

    let matHave = 0, matNeed = 0, hasMat = true;
    if (cost.breakthrough) {
      matNeed = cost.breakthrough.count;
      matHave = this.getMaterialCount(cost.breakthrough.matId);
      hasMat = matHave >= matNeed;
    }

    const missingReasons = [];
    if (!hasSp) missingReasons.push(`Thiếu ${cost.spCost - spHave} Điểm Tiềm Năng (cần ${cost.spCost} SP)`);
    if (!hasGold) missingReasons.push(`Thiếu 🪙 ${fmt(cost.goldCost - goldHave)} Vàng (cần ${fmt(cost.goldCost)})`);
    if (!hasMat && cost.breakthrough) {
      const mName = cost.breakthrough.matDef ? cost.breakthrough.matDef.name : cost.breakthrough.matId;
      missingReasons.push(`Thiếu ${matNeed - matHave}x ${mName} (có ${matHave}/${matNeed})`);
    }

    return {
      ok: hasSp && hasGold && hasMat,
      ...cost,
      spHave,
      goldHave,
      matHave,
      matNeed,
      hasSp,
      hasGold,
      hasMat,
      missingReasons
    };
  },

  upgradeHeroSkill(heroId, slot, chosenBranch = null) {
    const hd = this.heroes[heroId];
    if (!hd || typeof SkillTreeSys === 'undefined') return false;
    if (!SkillTreeSys.SLOTS.includes(slot)) return false;
    hd.skillLevels = { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0, ...(hd.skillLevels || {}) };
    hd.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null, ...(hd.skillBranches || {}) };

    // Enforce ALL requirements: Potential Points (1/2/3 SP) + Progressive Gold + 5 Mini-Boss Breakthrough Milestones (5/10/13/15/19)
    const req = this.checkSkillUpgradeRequirements(heroId, slot);
    if (!req.ok) {
      this.lastSkillUpgradeError = req.missingReasons.join(' • ');
      return false;
    }

    // Branch 1 mandatory choice at Lv.5 (for Q/E/R; Lv.3 BASIC; Lv.2 DASH)
    if (req.needsBranch1) {
      if (chosenBranch !== 'A' && chosenBranch !== 'B') return false;
      hd.skillBranches[slot] = chosenBranch;
    }
    // Branch 2 mandatory choice at Lv.13 (for Q/E/R)
    if (req.needsBranch2) {
      if (chosenBranch !== 'A' && chosenBranch !== 'B') return false;
      hd.skillBranches[slot + '2'] = chosenBranch;
    }

    // Deduct SP + Gold + Mini-Boss Breakthrough Material (if on milestone 5 / 10 / 13 / 15 / 19)
    hd.skillPoints = Math.max(0, (hd.skillPoints || 0) - req.spCost);
    if (req.goldCost > 0) this.gold = Math.max(0, this.gold - req.goldCost);
    if (req.breakthrough) {
      this.addMaterial(req.breakthrough.matId, -req.breakthrough.count);
    }

    hd.skillLevels[slot] = req.nextLv;
    this.lastSkillUpgradeError = '';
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
    hd.skillLevels = { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 };
    hd.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null };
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
        saveSchemaVersion: 12,
        activeHeroId: this.activeHeroId,
        unlockedHeroes: this.normalizeUnlockedHeroes(this.unlockedHeroes),
        currentMapId: this.currentMapId,
        unlockedMaps: this.unlockedMaps,
        chapterMaxFloor: this.chapterMaxFloor || { 1: 1 },
        defeatedBossMaps: this.defeatedBossMaps,
        defeatedBosses: this.defeatedBosses,
        defeatedMiniBosses: this.defeatedMiniBosses || {},
        maxUnlockedChapter: this.maxUnlockedChapter,
        bossRespawnAt: this.bossRespawnAt,
        bossRespawns: this.bossRespawns || {},
        lastStalkerAmbushAt: this.lastStalkerAmbushAt || 0,
        ch2SealsBroken: this.ch2SealsBroken || { hydra: false, scorpion: false },
        ch2TreantUnlocked: !!this.ch2TreantUnlocked,
        gold: this.gold, essence: this.essence, potions: this.getPotionCount('potion_hp'),
        potionBag: this.potionBag || createDefaultPotionBag(),
        alchemyBuffs: this.alchemyBuffs || createEmptyAlchemyBuffs(),
        goldenKeys: this.goldenKeys,
        resin: this.resin, lastResinUpdate: this.lastResinUpdate,
        condensedResin: this.condensedResin, lastDailyResinDay: this.lastDailyResinDay,
        worldTier: this.worldTier, maxWorldTier: this.maxWorldTier,
        bag: this.bag,
        inventory: this.inventory || { materials: createEmptyMaterialsMap(), runes: createEmptyRunesMap() },
        bossMats: this.bossMats, bestiary: this.bestiary,
        storyClaimed: this.storyClaimed, storyAccepted: this.storyAccepted,
        storyProgress: this.normalizeStoryProgress(this.storyProgress),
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
            skillLevels: hd.skillLevels || { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
            skillBranches: hd.skillBranches || { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null },
            hp: hd.hp, mp: hd.mp, equip: hd.equip
          }];
        }))
      };
      if (typeof Security !== 'undefined') {
        Security.secureSave(this.KEY, payload);
      } else {
        localStorage.setItem(this.KEY, JSON.stringify(payload));
      }
      if (this.settings && GRAPHICS_PRESETS[this.settings.quality]) {
        localStorage.setItem(VFX_QUALITY_STORAGE_KEY, this.settings.quality);
      }
      if (this.settings && (this.settings.fpsLimit === '60' || this.settings.fpsLimit === 'auto')) {
        localStorage.setItem(FPS_LIMIT_STORAGE_KEY, this.settings.fpsLimit);
      }
      if (this.settings) {
        localStorage.setItem(AUTO_LOW_PERF_STORAGE_KEY, this.settings.autoLowPerf !== false ? '1' : '0');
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

      const isMigratingFromV3 = !!(d && d.schemaVersion === 'v3_single_weapon_wipe');
      const isMigratingFromV4 = !!(d && d.schemaVersion === 'v4_weapon_forge_overhaul');
      if (!d || (d.schemaVersion !== SAVE_SCHEMA_VERSION && !isMigratingFromV3 && !isMigratingFromV4)) {
        this.wipeLegacyStorage();
        this.createFresh();
        this.save(false);
        this.hasExistingSave = false;
        return false;
      }

      this.createFresh();
      this.hasExistingSave = true;
      this.schemaVersion = SAVE_SCHEMA_VERSION;
      this.onboardingDismissed = !!d.onboardingDismissed;
      if (d.settings) {
        this.settings = { ...this.settings, ...d.settings };
        const storedQ = (typeof localStorage !== 'undefined') ? localStorage.getItem(VFX_QUALITY_STORAGE_KEY) : null;
        if (storedQ && GRAPHICS_PRESETS[storedQ]) this.settings.quality = storedQ;
        else if (!GRAPHICS_PRESETS[this.settings.quality]) this.settings.quality = detectDefaultGraphicsQuality();
        const storedFps = (typeof localStorage !== 'undefined') ? localStorage.getItem(FPS_LIMIT_STORAGE_KEY) : null;
        if (storedFps === '60' || storedFps === 'auto') this.settings.fpsLimit = storedFps;
        else if (this.settings.fpsLimit !== '60' && this.settings.fpsLimit !== 'auto') this.settings.fpsLimit = 'auto';
        const storedAutoLp = (typeof localStorage !== 'undefined') ? localStorage.getItem(AUTO_LOW_PERF_STORAGE_KEY) : null;
        if (storedAutoLp === '0' || storedAutoLp === 'false') this.settings.autoLowPerf = false;
        else if (storedAutoLp === '1' || storedAutoLp === 'true') this.settings.autoLowPerf = true;
        else if (typeof this.settings.autoLowPerf !== 'boolean') this.settings.autoLowPerf = true;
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
      if (d.chapterMaxFloor && typeof d.chapterMaxFloor === 'object') {
        this.chapterMaxFloor = { 1: 1, ...d.chapterMaxFloor };
      }
      if (d.defeatedBossMaps) this.defeatedBossMaps = { ...d.defeatedBossMaps };
      if (Array.isArray(d.defeatedBosses)) this.defeatedBosses = d.defeatedBosses.map(Number);
      this.syncChapterProgression();
      if (!this.isMapUnlocked(this.currentMapId)) this.currentMapId = 0;
      if (d.bossRespawnAt) this.bossRespawnAt = { ...d.bossRespawnAt };
      this.bossRespawns = {};
    this.lastStalkerAmbushAt = 0;
      if (d.bossRespawns && typeof d.bossRespawns === 'object') {
        for (const [bk, ts] of Object.entries(d.bossRespawns)) {
          if (typeof ts === 'number' && ts > 0) this.bossRespawns[bk] = ts;
        }
      }
      // Mirror legacy bossRespawnAt[1..7] into bossRespawns['boss_ch1..7']
      if (d.bossRespawnAt && typeof d.bossRespawnAt === 'object') {
        for (const [midStr, ts] of Object.entries(d.bossRespawnAt)) {
          const bk = this.normalizeBossKey(Number(midStr));
          if (typeof ts === 'number' && ts > (this.bossRespawns[bk] || 0)) this.bossRespawns[bk] = ts;
        }
      }
      this.lastStalkerAmbushAt = (typeof d.lastStalkerAmbushAt === 'number' && isFinite(d.lastStalkerAmbushAt) && d.lastStalkerAmbushAt > 0)
        ? d.lastStalkerAmbushAt : 0;
      const stalkerUntil = this.lastStalkerAmbushAt > 0 ? this.lastStalkerAmbushAt + MINIBOSS_RESPAWN_MS : 0;
      if (stalkerUntil > (this.bossRespawns.desert_stalker || 0)) {
        this.bossRespawns.desert_stalker = stalkerUntil;
      } else if ((this.bossRespawns.desert_stalker || 0) > Date.now() && !this.lastStalkerAmbushAt) {
        this.lastStalkerAmbushAt = this.bossRespawns.desert_stalker - MINIBOSS_RESPAWN_MS;
      }
      this.ch2SealsBroken = {
        hydra: !!(d.ch2SealsBroken && d.ch2SealsBroken.hydra),
        scorpion: !!(d.ch2SealsBroken && d.ch2SealsBroken.scorpion)
      };
      this.ch2TreantUnlocked = !!(d.ch2TreantUnlocked || (this.ch2SealsBroken.hydra && this.ch2SealsBroken.scorpion) || (this.defeatedBossMaps && this.defeatedBossMaps[2]));
      if (this.ch2TreantUnlocked) {
        this.ch2SealsBroken.hydra = true;
        this.ch2SealsBroken.scorpion = true;
      }
      this.gold = d.gold ?? 900;
      this.essence = d.essence ?? 180;
      this.potions = d.potions ?? 6;
      this.potionBag = createDefaultPotionBag();
      if (d.potionBag && typeof d.potionBag === 'object') {
        for (const k of Object.keys(this.potionBag)) {
          if (typeof d.potionBag[k] === 'number' && !isNaN(d.potionBag[k])) {
            this.potionBag[k] = clamp(Math.floor(d.potionBag[k]), 0, 99);
          }
        }
      } else {
        this.potionBag.potion_hp = clamp(Math.floor(this.potions || 6), 0, 99);
      }
      this.potions = this.potionBag.potion_hp;
      this.alchemyBuffs = createEmptyAlchemyBuffs();
      if (d.alchemyBuffs && typeof d.alchemyBuffs === 'object') {
        for (const k of Object.keys(this.alchemyBuffs)) {
          if (typeof d.alchemyBuffs[k] === 'number' && !isNaN(d.alchemyBuffs[k])) {
            this.alchemyBuffs[k] = Math.max(0, d.alchemyBuffs[k]);
          }
        }
      }
      this.goldenKeys = d.goldenKeys ?? 0;
      this.resin = typeof d.resin === 'number' && !isNaN(d.resin) ? Math.max(0, Math.floor(d.resin)) : RESIN_MAX;
      this.lastResinUpdate = typeof d.lastResinUpdate === 'number' && !isNaN(d.lastResinUpdate) ? d.lastResinUpdate : Date.now();
      this.condensedResin = typeof d.condensedResin === 'number' && !isNaN(d.condensedResin) ? Math.max(0, Math.floor(d.condensedResin)) : 2;
      this.lastDailyResinDay = typeof d.lastDailyResinDay === 'string' ? d.lastDailyResinDay : '';
      this.worldTier = d.worldTier ?? 1;
      this.maxWorldTier = d.maxWorldTier ?? 1;
      const resetArts = isMigratingFromV3 || isMigratingFromV4;
      if (Array.isArray(d.bag)) this.bag = d.bag.map(it => this.normalizeItem(it, isMigratingFromV3, resetArts)).filter(Boolean);
      this.inventory = { materials: createEmptyMaterialsMap(), runes: createEmptyRunesMap() };
      if (d.inventory && d.inventory.materials) {
        for (const k of Object.keys(BOSS_CRAFT_MATERIALS)) {
          this.inventory.materials[k] = Math.max(0, Math.floor(d.inventory.materials[k] || 0));
        }
        if (typeof MINIBOSS_MATERIALS !== 'undefined') {
          for (const k of Object.keys(MINIBOSS_MATERIALS)) {
            this.inventory.materials[k] = Math.max(0, Math.floor(d.inventory.materials[k] || 0));
          }
        }
        if (typeof ALCHEMY_MATERIALS !== 'undefined') {
          for (const k of Object.keys(ALCHEMY_MATERIALS)) {
            this.inventory.materials[k] = Math.max(0, Math.floor(d.inventory.materials[k] || 0));
          }
        }
        if (typeof SPECIAL_ITEMS !== 'undefined') {
          for (const k of Object.keys(SPECIAL_ITEMS)) {
            this.inventory.materials[k] = Math.max(0, Math.floor(d.inventory.materials[k] || 0));
          }
        }
      }
      if (d.inventory && d.inventory.runes && typeof WEAPON_RUNES !== 'undefined') {
        for (const k of Object.keys(WEAPON_RUNES)) {
          this.inventory.runes[k] = Math.max(0, Math.floor(d.inventory.runes[k] || 0));
        }
      }
      if (d.bossMats) {
        this.bossMats = { ...this.bossMats, ...d.bossMats };
        // Safe migration from v3 legacy bossMats into v4 Tier 2 Boss Craft Materials
        if (isMigratingFromV3) {
          const legacyMap = {
            mat_slime: 'boss_mat_t2_ch1', mat_treant: 'boss_mat_t2_ch2', mat_bone: 'boss_mat_t2_ch3',
            mat_vampire: 'boss_mat_t2_ch4', mat_magma: 'boss_mat_t2_ch5', mat_frost: 'boss_mat_t2_ch6', mat_void: 'boss_mat_t2_ch7'
          };
          for (const [oldK, newK] of Object.entries(legacyMap)) {
            const cnt = Math.max(0, Math.floor(d.bossMats[oldK] || 0));
            if (cnt > 0) this.inventory.materials[newK] = (this.inventory.materials[newK] || 0) + cnt;
          }
        }
      }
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
      this.saveSchemaVersion = 12;

      const steleBonus = Object.keys(this.steleClaimed || {}).length;
      if (d.heroes) {
        for (const h of HEROES) {
          if (d.heroes[h.id]) {
            const rawHero = d.heroes[h.id];
            const merged = { ...this.heroes[h.id], ...rawHero };
            merged.level = Math.max(1, Math.floor(merged.level || 1));
            merged.exp = Math.max(0, Math.floor(merged.exp || 0));
            merged.expNext = (typeof getHeroExpNext === 'function')
              ? getHeroExpNext(merged.level)
              : Math.round(200 * Math.pow(1.16, Math.max(0, merged.level - 1)));
            const rawSl = rawHero.skillLevels || {};
            merged.skillLevels = {
              BASIC: clamp(Math.floor(rawSl.BASIC || 0), 0, 5),
              Q: clamp(Math.floor(rawSl.Q || 1), 1, 20),
              E: clamp(Math.floor(rawSl.E || 1), 1, 20),
              R: clamp(Math.floor(rawSl.R || 1), 1, 20),
              DASH: clamp(Math.floor(rawSl.DASH || 0), 0, 3)
            };
            merged.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null, ...(rawHero.skillBranches || {}) };
            merged.skillPoints = typeof rawHero.skillPoints === 'number'
              ? rawHero.skillPoints
              : Math.max(0, (merged.level || 1) - 1) + steleBonus;
            for (const sl of EQUIP_SLOTS) {
              if (merged.equip && merged.equip[sl.key]) {
                merged.equip[sl.key] = this.normalizeItem(merged.equip[sl.key], isMigratingFromV3, resetArts);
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
      // Sync hero progression unlocks & safe activeHeroId fallback (also handles old saves without unlockedHeroes)
      this.defeatedMiniBosses = (d.defeatedMiniBosses && typeof d.defeatedMiniBosses === 'object') ? { ...d.defeatedMiniBosses } : {};
      this.unlockedHeroes = Array.isArray(d.unlockedHeroes)
        ? this.normalizeUnlockedHeroes(d.unlockedHeroes)
        : [...DEFAULT_UNLOCKED_HEROES];
      this.syncHeroUnlocksFromProgress(true);
      if (!this.isHeroUnlocked(this.activeHeroId)) this.activeHeroId = 'kael';

      // Restore or safely migrate Chapter 1 storyProgress for legacy saves
      if (d.storyProgress && typeof d.storyProgress === 'object') {
        this.storyProgress = this.normalizeStoryProgress(d.storyProgress);
      } else {
        this.storyProgress = createDefaultStoryProgress();
      }
      this.syncStoryProgressFromLegacy();

      // Sync offline real-time Resin regeneration immediately on load!
      this.syncResin(Date.now());
      if (isMigratingFromV3 || isMigratingFromV4) this.save(false);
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

function unlockHeroByStory(heroId, reasonText = '') {
  return (typeof Account !== 'undefined' && Account.unlockHeroByStory)
    ? Account.unlockHeroByStory(heroId, reasonText)
    : { ok: false };
}
