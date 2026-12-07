/* ============================================================================
   SPRITE MANAGER — UNIVERSAL ASSET LOADER + CUSTOM SKIN UPLOADER
   Loads built-in Heroes, Bosses, Mobs, NPCs, Map Props, Weapons, Gems & Ground Tiles
   with zero-404 manifest guarding and automatic procedural Canvas fallback!
   ============================================================================ */
const SpriteMgr = {
  DB_NAME: 'AetheriaSpritesDB_v4',
  STORE: 'sprites',
  db: null,
  sprites: {},       // heroId -> HTMLImageElement
  heroSheets: {},    // heroId -> 4-dir sprite sheet HTMLImageElement (cols: down, left, right, up)
  heroMeta: {},      // heroId -> metadata from assets/heroes/characters_sprites.json
  customFlags: {},   // heroId -> true if user uploaded custom skin
  bossSprites: {},   // bossKey -> HTMLImageElement (native crisp pixel art)
  bossMeta: {},      // bossKey -> metadata from assets/bosses/bosses_sprites.json
  mobSprites: {},    // mobKey -> HTMLImageElement (native crisp pixel art)
  mobMeta: {},       // mobKey -> metadata from assets/mobs/monsters_sprites.json
  npcSprites: {},    // npcId -> HTMLImageElement (native crisp pixel art)
  npcMeta: {},       // npcId -> metadata from assets/npcs/npcs_sprites.json
  propSprites: {},   // propKey -> HTMLImageElement (native crisp pixel art)
  propMeta: {},      // propKey -> metadata from assets/props/props_sprites.json
  weaponSprites: {}, // weaponKey -> HTMLImageElement (native crisp pixel art)
  weaponMeta: {},    // weaponKey -> metadata from assets/weapons/weapons_sprites.json
  itemSprites: {},   // itemKey -> HTMLImageElement (native crisp pixel art)
  tileSprites: {},   // mapId -> HTMLImageElement
  wallSprites: {},   // mapId (1..7) -> HTMLImageElement from assets/walls/wall_chX.png
  buildingSprites: {}, // buildingKey -> HTMLImageElement (native crisp pixel art from assets/buildings/<key>.png)
  cityMeta: {},      // buildingKey -> metadata from assets/buildings/city_sprites.json
  furnitureSprites: {}, // furnitureKey -> HTMLImageElement from assets/furniture/<key>.png
  vfxSprites: {},    // vfxKey (54 combat VFX PNGs) -> HTMLImageElement from assets/vfx/<subGroup>/<key>.png
  targetHeroId: null,
  _cam: null,
  _batchComp: null,

  beginWorldPass(cam, comp) {
    this._cam = cam || null;
    this._batchComp = comp || null;
  },

  endWorldPass(ctx) {
    if (ctx && this._cam) {
      ctx.setTransform(this._cam.sx, 0, 0, this._cam.sy, this._cam.tx, this._cam.ty);
    }
    this._cam = null;
    this._batchComp = null;
  },

  // Only list PNG files present in assets/ to prevent 404 console spam on static hosting.
  // Adding any future PNG to assets/ and listing its key here enables it automatically!
  ASSET_MANIFEST: {
    bosses:  ['slime_king', 'goblin_warlord', 'swamp_hydra', 'swamp_scorpion_boss', 'sand_sorcerer', 'desert_stalker', 'treant', 'bone_dragon', 'vampire_lord', 'magma', 'frost_dragon', 'void_lord', 'bloodwolf', 'mimic_king'],
    mobs:    [
      'slime', 'goblin', 'goblin_caravan', 'bat', 'skeleton', 'skeleton_ally', 'golem', 'voidknight', 'turret',
      'slime_grass', 'goblin_club', 'goblin_archer',
      'slime_toxic', 'swamp_crab', 'lizardman', 'toxic_flower_turret',
      'scorpion', 'desert_assassin', 'desert_mage', 'scarab',
      'lich', 'slime_blood',
      'fire_golem', 'fire_lizard', 'slime_fire',
      'slime_ice', 'ice_mage', 'ice_golem', 'ice_troll'
    ],
    npcs:    [
      'borin', 'carpenter', 'eldrin', 'knight', 'seraphina', 'shade',
      'villager', 'villager_baker', 'villager_elder', 'villager_flower', 'villager_market', 'villager_merchant',
      'npc_nyx', 'npc_guard_tung', 'npc_acolyte_mac', 'npc_blacksmith_bach', 'npc_innkeeper_sau', 'npc_baker_minh',
      'npc_grandma_lan', 'npc_herb_girl_may', 'npc_kid_ti', 'npc_woodcutter_ba', 'npc_refugee_hai', 'npc_scout_quan',
      'pope_valerius', 'cardinal_malakor', 'archbishop_thaddeus', 'demon_king', 'prop_secret_letter', 'prop_stone_stele'
    ],
    props:   [
      'waypoint_hub', 'portal_locked', 'portal_open', 'cursed_monolith', 'blood_altar', 'devil_shrine',
      'quest_board', 'coop_board', 'tree', 'pinetree', 'mushroom', 'cactus', 'sea_brazier',
      'crystal', 'rock', 'treasure_chest', 'campfire', 'ancient_stele',
      'boss_ritual_ch1', 'boss_ritual_ch2', 'boss_ritual_ch3', 'boss_ritual_ch4',
      'boss_ritual_ch5', 'boss_ritual_ch6', 'boss_ritual_ch7',
      'arena_ice_crystal', 'arena_pillar', 'nova_drone', 'goblin_war_drum', 'hydra_nest', 'scorpion_nest',
      'bone_dragon_nest', 'stalker_totem'
    ],
    weapons: ['inferno_blade', 'greatsword', 'daggers', 'staff', 'longbow', 'grimoire', 'battle_axe', 'revolver', 'gauntlets', 'treant_longbow', 'void_twin_daggers'],
    items:   [
      'gem_ruby', 'gem_emerald', 'gem_sapphire', 'gem_topaz', 'gem_amethyst', 'armor', 'helmet', 'boots', 'ring', 'relic',
      'potion_hp', 'potion_mp', 'potion_patk', 'potion_matk', 'potion_aspd',
      'miniboss_mat_1', 'miniboss_mat_2', 'goblin_greed_charm', 'boss_reset_token',
      'hydra_venom_sac', 'scorpion_carapace_charm', 'oasis_elixir', 'mirage_cloak_charm'
    ],
    buildings: [
      'cathedral_facade', 'eldrin_library', 'borin_forge', 'furniture_stall',
      'player_house', 'cottage', 'city_fountain', 'oracle_statue',
      'guild_hall', 'tavern', 'bakery', 'townhouse_blue', 'townhouse_stone', 'manor_green', 'watchtower'
    ],
    furniture: [
      'floor_wood', 'floor_marble', 'floor_carpet',
      'bed_adventurer', 'table_candle', 'rug_red', 'weapon_rack',
      'bookshelf', 'tea_table', 'velvet_chair', 'warm_fireplace', 'golden_chandelier',
      'flower_pot', 'potted_tree', 'wall_painting', 'window_curtains', 'royal_carpet',
      'drop_flower_swing', 'drop_slime_crown_cabinet', 'drop_glow_mushroom_lamp',
      'drop_ancient_bonsai', 'drop_pharaoh_cat', 'drop_bone_dragon_head',
      'drop_vampire_chandelier', 'drop_mini_coffin', 'drop_mini_lava_hearth',
      'drop_frost_crystal_statue', 'drop_floating_galaxy_orb'
    ],
    tiles:   {
      0: 'assets/tiles/tile_hub.png',
      1: 'assets/tiles/tile_ch1_meadow.png',
      2: 'assets/tiles/tile_ch2_swamp.png',
      3: 'assets/tiles/tile_ch3_desert.png',
      4: 'assets/tiles/tile_ch4_vampire.png',
      5: 'assets/tiles/tile_ch5_volcano.png',
      6: 'assets/tiles/tile_ch6_snow.png',
      7: 'assets/tiles/tile_ch7_void.png',
      8: 'assets/tiles/tile_ch8_rift.png'
    },
    walls:   {
      1: 'assets/walls/wall_ch1.png',
      2: 'assets/walls/wall_ch2.png',
      3: 'assets/walls/wall_ch3.png',
      4: 'assets/walls/wall_ch4.png',
      5: 'assets/walls/wall_ch5.png',
      6: 'assets/walls/wall_ch6.png',
      7: 'assets/walls/wall_ch7.png'
    },
    vfx_slashes: [
      'slash_holy', 'slash_shadow_x', 'slash_fire_axe', 'wave_holy', 'wave_dragon'
    ],
    vfx_projectiles: [
      'proj_shuriken', 'proj_arrow', 'proj_frost_lance', 'proj_bullet_gold',
      'proj_star_orb', 'proj_skull', 'proj_bat', 'proj_rocket', 'proj_galaxy_orb', 'proj_void_crystal'
    ],
    vfx_zones: [
      'zone_holy_sword', 'zone_meteor', 'zone_dragon_mother', 'zone_vortex',
      'zone_blackhole', 'zone_flower_bind', 'zone_blizzard', 'zone_blood_domain',
      'zone_quake_crack', 'zone_holy_sanctuary', 'zone_dragon_breath', 'beam_mega_laser'
    ],
    vfx_mobs: [
      'mob_goblin_arrow', 'mob_toxic_puddle', 'mob_crab_shell', 'mob_sand_vortex',
      'mob_scarab_dash', 'mob_vampire_bolt', 'mob_fireball', 'mob_ice_shard', 'mob_ice_ring'
    ],
    vfx_bosses: [
      'boss_proj_slime', 'boss_proj_treant', 'boss_proj_bone', 'boss_proj_vampire',
      'boss_proj_magma', 'boss_proj_frost', 'boss_proj_void', 'boss_telegraph_ring', 'boss_ult_shockwave',
      'boss_proj_sand_spear', 'boss_bone_spike'
    ],
    vfx_status: [
      'fx_hit_slash', 'fx_hit_crit', 'fx_explosion_fire', 'fx_explosion_void',
      'fx_shield_holy', 'fx_shield_ragnar', 'fx_freeze_block', 'fx_root_vines', 'fx_lightning_arc'
    ]
  },

  hasAsset(category, key) {
    if (!key || !this.ASSET_MANIFEST[category]) return false;
    const entry = this.ASSET_MANIFEST[category];
    return Array.isArray(entry) ? entry.includes(key) : Boolean(entry[key]);
  },

  async init(onProgress = null) {
    this._inFlight = this._inFlight || {};
    this._chapterReady = this._chapterReady || {};
    this._lazyQueue = [];
    this._lazyScheduled = false;

    const reportProg = (done, total) => {
      if (typeof onProgress === 'function') {
        try { onProgress(done, total); } catch (e) {}
      }
    };

    // Prioritize 4-dir hero metadata + boss/NPC/weapon/mob/building/prop JSON metadata FIRST
    try {
      const [hResp, bResp, nResp, wResp, mResp, cResp, pResp] = await Promise.all([
        fetch('assets/heroes/characters_sprites.json?v=3'),
        fetch('assets/bosses/bosses_sprites.json?v=3'),
        fetch('assets/npcs/npcs_sprites.json?v=4'),
        fetch('assets/weapons/weapons_sprites.json?v=3'),
        fetch('assets/mobs/monsters_sprites.json?v=3'),
        fetch('assets/buildings/city_sprites.json?v=3'),
        fetch('assets/props/props_sprites.json?v=3')
      ]);
      if (hResp && hResp.ok) { const meta = await hResp.json(); if (meta && typeof meta === 'object') this.heroMeta = meta; }
      if (bResp && bResp.ok) { const bMeta = await bResp.json(); if (bMeta && typeof bMeta === 'object') this.bossMeta = bMeta; }
      if (nResp && nResp.ok) { const nMeta = await nResp.json(); if (nMeta && typeof nMeta === 'object') this.npcMeta = nMeta; }
      if (wResp && wResp.ok) { const wMeta = await wResp.json(); if (wMeta && typeof wMeta === 'object') this.weaponMeta = wMeta; }
      if (mResp && mResp.ok) { const mMeta = await mResp.json(); if (mMeta && typeof mMeta === 'object') this.mobMeta = mMeta; }
      if (cResp && cResp.ok) { const cMeta = await cResp.json(); if (cMeta && typeof cMeta === 'object') this.cityMeta = cMeta; }
      if (pResp && pResp.ok) { const pMeta = await pResp.json(); if (pMeta && typeof pMeta === 'object') this.propMeta = pMeta; }
    } catch (e) { /* offline / fallback cleanly */ }

    try {
      this.db = await new Promise((res, rej) => {
        const req = indexedDB.open(this.DB_NAME, 1);
        req.onupgradeneeded = e => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(this.STORE)) db.createObjectStore(this.STORE);
        };
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
    } catch (e) {
      this.db = null;
    }

    this._villagerAliasMap = {
      villager_flower: 'villager_2',
      villager_baker: 'villager_3',
      villager_merchant: 'villager_4',
      villager_elder: 'villager_5',
      villager_market: 'villager_6'
    };

    const activeHeroId = (typeof Account !== 'undefined' && Account.activeHeroId) ? Account.activeHeroId : 'kael';

    // 1) Critical Boot Tasks: ALL 12 Hero portraits & 4-dir sheets + ALL 56 Skill/Boss/Mob VFX + Hub + Ch.1 + weapons/items
    const bootTasks = [];
    if (typeof HEROES !== 'undefined' && Array.isArray(HEROES)) {
      HEROES.forEach(h => {
        bootTasks.push(async () => {
          await this.loadHeroSheet(h.id);
          const savedDataUrl = await this.getDB(h.id);
          if (savedDataUrl) {
            this.customFlags[h.id] = true;
            await this.loadIntoMap(h.id, savedDataUrl, false);
          } else {
            await this.loadIntoMap(h.id, h.asset, false, true);
          }
        });
      });
    }

    const coreNpcs = new Set([
      'borin', 'carpenter', 'eldrin', 'knight', 'seraphina', 'shade',
      'villager', 'villager_baker', 'villager_elder', 'villager_flower', 'villager_market', 'villager_merchant',
      'npc_nyx', 'npc_guard_tung', 'npc_acolyte_mac', 'npc_blacksmith_bach', 'npc_innkeeper_sau', 'npc_baker_minh',
      'npc_grandma_lan', 'npc_herb_girl_may', 'npc_kid_ti', 'npc_woodcutter_ba', 'npc_refugee_hai'
    ]);
    const coreProps = new Set([
      'waypoint_hub', 'portal_locked', 'portal_open', 'quest_board', 'coop_board',
      'tree', 'treasure_chest', 'campfire', 'ancient_stele', 'boss_ritual_ch1', 'goblin_war_drum', 'rock'
    ]);

    const addTask = fn => bootTasks.push(fn);
    addTask(() => this._loadTile(0));
    addTask(() => this._loadTile(1));
    addTask(() => this._loadWall(1));
    (this.ASSET_MANIFEST.buildings || []).forEach(k => addTask(() => this._loadBuilding(k)));
    (this.ASSET_MANIFEST.weapons || []).forEach(k => addTask(() => this._loadWeapon(k)));
    (this.ASSET_MANIFEST.items || []).forEach(k => addTask(() => this._loadItem(k)));
    this._collectChapterLoaders(1).forEach(fn => addTask(fn));
    const resumeMap = (typeof Account !== 'undefined' && Number(Account.lastMapId) > 1) ? Number(Account.lastMapId) : 0;
    if (resumeMap) this._collectChapterLoaders(resumeMap).forEach(fn => addTask(fn));
    coreNpcs.forEach(k => addTask(() => this._loadNpc(k)));
    coreProps.forEach(k => addTask(() => this._loadProp(k)));
    // Guarantee ALL 56 combat & skill VFX PNGs are decoded & GPU-cached at load (ZERO missing skill VFX!)
    [
      ['vfx_slashes', 'slashes'],
      ['vfx_projectiles', 'projectiles'],
      ['vfx_zones', 'zones'],
      ['vfx_mobs', 'mobs'],
      ['vfx_bosses', 'bosses'],
      ['vfx_status', 'status']
    ].forEach(([group, folder]) => {
      (this.ASSET_MANIFEST[group] || []).forEach(k => addTask(() => this._loadVfx(folder, k)));
    });

    let done = 0;
    const total = Math.max(1, bootTasks.length);
    reportProg(0, total);
    await Promise.all(bootTasks.map(fn => Promise.resolve(fn()).finally(() => {
      done++;
      reportProg(done, total);
    })));
    this._chapterReady[1] = Promise.resolve();
    if (typeof UI !== 'undefined' && UI.renderCharSelect) UI.renderCharSelect();

    // 2) Enqueue remaining Ch.2..8 maps, props/npcs & furniture in idle frames (on-demand ensured on map switch)
    for (let ch = 2; ch <= 8; ch++) {
      this._collectChapterLoaders(ch).forEach(fn => this._lazyQueue.push(fn));
    }
    this.ASSET_MANIFEST.npcs.forEach(k => { if (!coreNpcs.has(k)) this._lazyQueue.push(() => this._loadNpc(k)); });
    this.ASSET_MANIFEST.props.forEach(k => { if (!coreProps.has(k)) this._lazyQueue.push(() => this._loadProp(k)); });
    (this.ASSET_MANIFEST.furniture || []).forEach(k => this._lazyQueue.push(() => this._loadFurniture(k)));
    this._scheduleLazyDrain();
  },

  _collectChapterLoaders(mapId) {
    const id = Number(mapId);
    const fns = [];
    if (this.ASSET_MANIFEST.tiles[id]) fns.push(() => this._loadTile(id));
    if (id >= 1 && id <= 7) fns.push(() => this._loadWall(id));
    const chapMap = {
      1: {
        bosses: ['slime_king', 'goblin_warlord'],
        mobs: ['slime', 'slime_grass', 'goblin', 'goblin_club', 'goblin_archer', 'goblin_caravan', 'bat'],
        props: ['boss_ritual_ch1', 'goblin_war_drum', 'tree', 'rock', 'treasure_chest'],
        npcs: ['npc_woodcutter_ba', 'npc_refugee_hai', 'knight', 'npc_scout_quan'],
        vfx: [['bosses', 'boss_proj_slime'], ['bosses', 'boss_telegraph_ring'], ['mobs', 'mob_goblin_arrow']]
      },
      2: {
        bosses: ['treant', 'swamp_hydra', 'swamp_scorpion_boss'],
        mobs: ['slime_toxic', 'swamp_crab', 'lizardman', 'toxic_flower_turret'],
        props: ['boss_ritual_ch2', 'hydra_nest', 'scorpion_nest', 'mushroom'],
        npcs: ['knight'],
        vfx: [['bosses', 'boss_proj_treant'], ['mobs', 'mob_toxic_puddle'], ['mobs', 'mob_crab_shell']]
      },
      3: {
        bosses: ['sand_sorcerer', 'bone_dragon', 'desert_stalker'],
        mobs: ['scorpion', 'desert_assassin', 'desert_mage', 'scarab', 'skeleton'],
        props: ['boss_ritual_ch3', 'bone_dragon_nest', 'stalker_totem', 'cactus'],
        npcs: ['knight'],
        vfx: [['bosses', 'boss_proj_sand_spear'], ['bosses', 'boss_proj_bone'], ['bosses', 'boss_bone_spike'], ['mobs', 'mob_sand_vortex'], ['mobs', 'mob_scarab_dash']]
      },
      4: {
        bosses: ['vampire_lord'],
        mobs: ['lich', 'slime_blood', 'bat'],
        props: ['boss_ritual_ch4', 'blood_altar', 'sea_brazier'],
        npcs: ['knight'],
        vfx: [['bosses', 'boss_proj_vampire'], ['mobs', 'mob_vampire_bolt'], ['zones', 'zone_blood_domain']]
      },
      5: {
        bosses: ['magma'],
        mobs: ['fire_golem', 'fire_lizard', 'slime_fire'],
        props: ['boss_ritual_ch5', 'devil_shrine', 'campfire'],
        npcs: ['knight'],
        vfx: [['bosses', 'boss_proj_magma'], ['mobs', 'mob_fireball']]
      },
      6: {
        bosses: ['frost_dragon'],
        mobs: ['slime_ice', 'ice_mage', 'ice_golem', 'ice_troll'],
        props: ['boss_ritual_ch6', 'arena_ice_crystal', 'pinetree'],
        npcs: ['knight'],
        vfx: [['bosses', 'boss_proj_frost'], ['mobs', 'mob_ice_shard'], ['mobs', 'mob_ice_ring']]
      },
      7: {
        bosses: ['void_lord', 'bloodwolf', 'mimic_king'],
        mobs: ['voidknight', 'skeleton', 'skeleton_ally', 'golem', 'turret'],
        props: ['boss_ritual_ch7', 'cursed_monolith', 'crystal', 'arena_pillar', 'nova_drone'],
        npcs: ['knight', 'demon_king'],
        vfx: [['bosses', 'boss_proj_void'], ['zones', 'zone_blackhole']]
      },
      8: {
        bosses: ['bloodwolf', 'mimic_king'],
        mobs: ['voidknight', 'skeleton', 'golem', 'turret'],
        props: ['cursed_monolith', 'arena_pillar', 'treasure_chest'],
        npcs: [],
        vfx: [['bosses', 'boss_proj_void'], ['bosses', 'boss_telegraph_ring']]
      }
    };
    const cfg = chapMap[id];
    if (!cfg) return fns;
    (cfg.bosses || []).forEach(k => fns.push(() => this._loadBoss(k)));
    (cfg.mobs || []).forEach(k => fns.push(() => this._loadMob(k)));
    (cfg.props || []).forEach(k => fns.push(() => this._loadProp(k)));
    (cfg.npcs || []).forEach(k => fns.push(() => this._loadNpc(k)));
    (cfg.vfx || []).forEach(([folder, k]) => { if (!this.vfxSprites[k]) fns.push(() => this._loadVfx(folder, k)); });
    return fns;
  },

  async ensureChapterAssets(mapId) {
    const id = Number(mapId);
    if (!Number.isFinite(id) || id <= 0) return;
    if (!this._chapterReady) this._chapterReady = {};
    if (this._chapterReady[id]) return this._chapterReady[id];
    const loaders = this._collectChapterLoaders(id);
    this._chapterReady[id] = Promise.all(loaders.map(fn => Promise.resolve(fn())));
    return this._chapterReady[id];
  },

  async ensureHeroSheet(heroId) {
    if (!heroId || (this.heroSheets && this.heroSheets[heroId])) return;
    await this.loadHeroSheet(heroId);
  },

  _scheduleLazyDrain() {
    if (this._lazyScheduled || !this._lazyQueue || this._lazyQueue.length === 0) return;
    this._lazyScheduled = true;
    const drain = () => {
      this._lazyScheduled = false;
      const batch = this._lazyQueue.splice(0, 6);
      if (!batch.length) return;
      Promise.all(batch.map(fn => Promise.resolve(fn()))).finally(() => {
        if (this._lazyQueue.length > 0) this._scheduleLazyDrain();
      });
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => drain(), { timeout: 300 });
    } else {
      setTimeout(drain, 60);
    }
  },

  _loadBoss(k) {
    if (this.bossSprites[k]) return Promise.resolve();
    const bMeta = this.bossMeta && this.bossMeta[k];
    const url = (bMeta && bMeta.file) ? `${bMeta.file}?v=5` : `assets/bosses/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => { this.bossSprites[k] = img; }, { maxDim: 288, pixelated: true });
  },

  _loadMob(k) {
    if (this.mobSprites[k]) return Promise.resolve();
    const mMeta = this.mobMeta && this.mobMeta[k];
    const url = (mMeta && mMeta.file) ? `${mMeta.file}?v=5` : `assets/mobs/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => { this.mobSprites[k] = img; }, { maxDim: 144, pixelated: true });
  },

  _loadNpc(k) {
    if (this.npcSprites[k]) return Promise.resolve();
    const nMeta = this.npcMeta && this.npcMeta[k];
    const url = (nMeta && nMeta.file) ? `${nMeta.file}?v=5` : `assets/npcs/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => {
      this.npcSprites[k] = img;
      const aliasMap = this._villagerAliasMap || {};
      if (aliasMap[k]) {
        if (!this.npcSprites[aliasMap[k]]) this.npcSprites[aliasMap[k]] = img;
        if (this.npcMeta && this.npcMeta[k] && !this.npcMeta[aliasMap[k]]) {
          this.npcMeta[aliasMap[k]] = this.npcMeta[k];
        }
      }
    }, { maxDim: 144, pixelated: true });
  },

  _loadProp(k) {
    if (this.propSprites[k]) return Promise.resolve();
    const pMeta = this.propMeta && this.propMeta[k];
    const url = (pMeta && pMeta.file) ? `${pMeta.file}?v=5` : `assets/props/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => { this.propSprites[k] = img; }, { maxDim: 160, pixelated: true });
  },

  _loadWeapon(k) {
    if (this.weaponSprites[k]) return Promise.resolve();
    const wMeta = this.weaponMeta && this.weaponMeta[k];
    const url = (wMeta && wMeta.file) ? `${wMeta.file}?v=5` : `assets/weapons/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => { this.weaponSprites[k] = img; }, { maxDim: 96, pixelated: true });
  },

  _loadItem(k) {
    if (this.itemSprites[k]) return Promise.resolve();
    return this.preloadImageAsync(`assets/items/${k}.png?v=5`, img => { this.itemSprites[k] = img; }, { maxDim: 64, pixelated: true });
  },

  _loadBuilding(k) {
    if (this.buildingSprites[k]) return Promise.resolve();
    const cMeta = this.cityMeta && this.cityMeta[k];
    const url = (cMeta && cMeta.file) ? `${cMeta.file}?v=5` : `assets/buildings/${k}.png?v=5`;
    return this.preloadImageAsync(url, img => { this.buildingSprites[k] = img; }, { maxDim: 300, pixelated: true });
  },

  _loadFurniture(k) {
    if (this.furnitureSprites[k]) return Promise.resolve();
    return this.preloadImageAsync(`assets/furniture/${k}.png?v=5`, img => {
      this.furnitureSprites[k] = img;
      if (k.startsWith('floor_') && typeof CityHousingRenderer !== 'undefined' && CityHousingRenderer.invalidateHouseCache) {
        CityHousingRenderer.invalidateHouseCache();
      }
    }, { maxDim: 160, pixelated: true });
  },

  _loadTile(mapId) {
    if (this.tileSprites[mapId]) return Promise.resolve();
    const src = this.ASSET_MANIFEST.tiles[mapId];
    if (!src) return Promise.resolve();
    const tileUrl = src.includes('?') ? src : `${src}?v=5`;
    return this.preloadImageAsync(tileUrl, img => {
      this.tileSprites[mapId] = img;
      if (typeof applyTilePattern === 'function') applyTilePattern(mapId, img);
    }, { pixelated: true });
  },

  _loadWall(ch) {
    if (this.wallSprites[ch]) return Promise.resolve();
    const src = (this.ASSET_MANIFEST.walls && this.ASSET_MANIFEST.walls[ch]) || `assets/walls/wall_ch${ch}.png`;
    const wallUrl = src.includes('?') ? src : `${src}?v=5`;
    return this.preloadImageAsync(wallUrl, img => {
      this.wallSprites[ch] = img;
      if (typeof invalidateWallCache === 'function') invalidateWallCache(ch);
    }, { pixelated: true });
  },

  _loadVfx(folder, k) {
    if (this.vfxSprites[k]) return Promise.resolve();
    // Use v=6 to bust cache cleanly & keep full-resolution soft-alpha glow sprites pre-baked as GPU ImageBitmap!
    return this.preloadImageAsync(`assets/vfx/${folder}/${k}.png?v=6`, img => {
      this.vfxSprites[k] = img;
    }, { pixelated: false });
  },

  async prebakeBitmap(img, maxDim = 0, pixelated = true) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    if (typeof createImageBitmap !== 'function') return null;
    try {
      const nw = img.naturalWidth, nh = img.naturalHeight;
      let bmp = null;
      if (maxDim > 0 && Math.max(nw, nh) > maxDim && typeof document !== 'undefined') {
        const ratio = maxDim / Math.max(nw, nh);
        const sw = Math.max(1, Math.round(nw * ratio));
        const sh = Math.max(1, Math.round(nh * ratio));
        const c = (typeof OffscreenCanvas !== 'undefined')
          ? new OffscreenCanvas(sw, sh)
          : Object.assign(document.createElement('canvas'), { width: sw, height: sh });
        const g = c.getContext('2d');
        if (g) {
          g.imageSmoothingEnabled = !pixelated;
          if (!pixelated) g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, sw, sh);
          bmp = await createImageBitmap(c);
        }
      }
      if (!bmp) bmp = await createImageBitmap(img);
      if (bmp) {
        img._bitmap = bmp;
        img._scaled = bmp;
      }
      return bmp;
    } catch (e) { return null; }
  },

  prescaleImage(img, maxDim) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (Math.max(nw, nh) <= maxDim || typeof document === 'undefined') return null;
    try {
      const ratio = maxDim / Math.max(nw, nh);
      const sw = Math.max(1, Math.round(nw * ratio));
      const sh = Math.max(1, Math.round(nh * ratio));
      const c = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(sw, sh)
        : Object.assign(document.createElement('canvas'), { width: sw, height: sh });
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, sw, sh);
      return c;
    } catch (e) { return null; }
  },

  preloadImageAsync(src, onOk, bitmapOpts = null) {
    this._inFlight = this._inFlight || {};
    if (this._inFlight[src]) return this._inFlight[src];
    const p = new Promise(resolve => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        if (ok && typeof onOk === 'function') onOk(img);
        resolve(ok ? img : null);
      };
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode().catch(() => {});
          if (bitmapOpts !== false) {
            const maxDim = (bitmapOpts && bitmapOpts.maxDim) ? bitmapOpts.maxDim : 0;
            const pixelated = (bitmapOpts && bitmapOpts.pixelated !== undefined) ? bitmapOpts.pixelated : true;
            await this.prebakeBitmap(img, maxDim, pixelated);
          }
        } catch (e) {}
        done(true);
      };
      img.onerror = () => done(false);
      img.src = src;
    });
    this._inFlight[src] = p;
    return p;
  },

  preloadImage(src, onOk) {
    return this.preloadImageAsync(src, onOk);
  },

  /** Return loaded VFX HTMLImageElement if ready, else null (enables safe Canvas fallback). */
  getVfx(key) {
    if (!key) return null;
    const img = this.vfxSprites[key];
    return (img && img.complete && img.naturalWidth > 0) ? img : null;
  },

  /**
   * Zero-save/restore world-space VFX draw using direct ctx.setTransform matrix math.
   * Caller manages globalCompositeOperation (batched in Pass 1 'source-over' or Pass 2 'lighter').
   */
  drawVfxWorld(ctx, key, wx, wy, w, h, angle = 0, alpha = 1, scaleY = 1, cam = null) {
    const img = this.getVfx(key);
    if (!img) return false;
    if (alpha <= 0.004 || w <= 0 || h <= 0) return true;
    const drawSrc = img._bitmap || img._scaled || img;
    const c = cam || this._cam;
    const aClamped = alpha >= 1 ? 1 : alpha;
    if (c) {
      const sx = c.sx, sy = c.sy;
      if (!angle && scaleY === 1) {
        ctx.setTransform(sx, 0, 0, sy, c.tx, c.ty);
        ctx.globalAlpha = aClamped;
        ctx.drawImage(drawSrc, wx - w * 0.5, wy - h * 0.5, w, h);
      } else {
        const cos = angle ? Math.cos(angle) : 1;
        const sin = angle ? Math.sin(angle) : 0;
        const e = sx * wx + c.tx;
        const f = sy * wy + c.ty;
        if (scaleY < 0) {
          ctx.setTransform(sx * cos, sy * sin, -sx * sin * scaleY, sy * cos * scaleY, e, f);
        } else {
          ctx.setTransform(sx * cos, sy * scaleY * sin, -sx * sin, sy * scaleY * cos, e, f);
        }
        ctx.globalAlpha = aClamped;
        ctx.drawImage(drawSrc, -w * 0.5, -h * 0.5, w, h);
      }
      return true;
    }
    if (!angle && scaleY === 1) {
      const prevA = ctx.globalAlpha;
      ctx.globalAlpha = prevA * aClamped;
      ctx.drawImage(drawSrc, wx - w * 0.5, wy - h * 0.5, w, h);
      ctx.globalAlpha = prevA;
      return true;
    }
    ctx.save();
    ctx.translate(wx, wy);
    if (scaleY > 0 && scaleY !== 1) ctx.scale(1, scaleY);
    if (angle) ctx.rotate(angle);
    if (scaleY < 0) ctx.scale(1, scaleY);
    ctx.globalAlpha *= aClamped;
    ctx.drawImage(drawSrc, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();
    return true;
  },

  /**
   * High-performance 60 FPS Combat VFX renderer (ZERO shadowBlur, minimal save/restore!).
   * Respects active batched pass (_batchComp) so composite mode never toggles mid-loop.
   */
  drawVfx(ctx, key, x, y, w, h, angle = 0, alpha = 1, additive = false, scaleY = 1) {
    const img = this.getVfx(key);
    if (!img) return false;
    if (alpha <= 0.004 || w <= 0 || h <= 0) return true;
    const drawSrc = img._bitmap || img._scaled || img;
    const aClamped = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
    const prevAlpha = ctx.globalAlpha;
    const needCompSwitch = !this._batchComp && additive && ctx.globalCompositeOperation !== 'lighter';
    const prevComp = needCompSwitch ? ctx.globalCompositeOperation : null;
    if (needCompSwitch) ctx.globalCompositeOperation = 'lighter';
    if (!angle && scaleY === 1) {
      ctx.globalAlpha = prevAlpha * aClamped;
      ctx.drawImage(drawSrc, x - w * 0.5, y - h * 0.5, w, h);
      ctx.globalAlpha = prevAlpha;
    } else {
      ctx.save();
      ctx.translate(x, y);
      if (scaleY > 0 && scaleY !== 1) ctx.scale(1, scaleY);
      if (angle) ctx.rotate(angle);
      if (scaleY < 0) ctx.scale(1, scaleY);
      ctx.globalAlpha = prevAlpha * aClamped;
      ctx.drawImage(drawSrc, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
    if (needCompSwitch) ctx.globalCompositeOperation = prevComp;
    return true;
  },

  getDB(key) {
    if (!this.db) return Promise.resolve(null);
    return new Promise(res => {
      try {
        const tx = this.db.transaction(this.STORE, 'readonly');
        const req = tx.objectStore(this.STORE).get(key);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },

  setDB(key, val) {
    if (!this.db) return Promise.resolve();
    return new Promise(res => {
      try {
        const tx = this.db.transaction(this.STORE, 'readwrite');
        tx.objectStore(this.STORE).put(val, key);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      } catch (e) { res(); }
    });
  },

  clearDB(key) {
    if (!this.db) return Promise.resolve();
    return new Promise(res => {
      try {
        const tx = this.db.transaction(this.STORE, 'readwrite');
        if (key) tx.objectStore(this.STORE).delete(key);
        else tx.objectStore(this.STORE).clear();
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      } catch (e) { res(); }
    });
  },

  loadHeroSheet(heroId) {
    return new Promise(res => {
      const meta = this.heroMeta && this.heroMeta[heroId];
      const sheetUrl = (meta && meta.sheet) ? meta.sheet : `assets/heroes/${heroId}_sheet.png`;
      const img = new Image();
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode().catch(() => {});
          await this.prebakeBitmap(img, 0, true);
        } catch (e) {}
        this.heroSheets[heroId] = img;
        res(true);
      };
      img.onerror = () => {
        this.heroSheets[heroId] = null;
        res(false);
      };
      img.src = sheetUrl + '?v=5';
    });
  },

  loadIntoMap(heroId, src, saveToDB = true, isPixelArt = false) {
    return new Promise(res => {
      const img = new Image();
      img.onload = async () => {
        try {
          if (typeof img.decode === 'function') await img.decode().catch(() => {});
          await this.prebakeBitmap(img, isPixelArt ? 0 : 144, isPixelArt);
        } catch (e) {}
        this.sprites[heroId] = img;
        if (saveToDB) {
          this.customFlags[heroId] = true;
          await this.setDB(heroId, src);
        }
        UI.refreshSpriteBadges();
        res(true);
      };
      img.onerror = () => res(false);
      img.src = src;
    });
  },

  /**
   * Edge-Connected BFS Flood-Fill White Background Remover + Soft Feather + Tight Trim
   * Used when players upload their own custom character skins.
   */
  removeWhiteBgBFS(img) {
    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const visited = new Uint8Array(w * h);
    const cleared = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0, tail = 0;

    const isOuterWhite = idx => {
      const p = idx * 4;
      const a = d[p + 3];
      if (a < 20) return true;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      return r > 226 && g > 226 && b > 226 && (Math.max(r, g, b) - Math.min(r, g, b)) < 32;
    };

    const pushIf = (x, y) => {
      const idx = y * w + x;
      if (!visited[idx] && isOuterWhite(idx)) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) { pushIf(x, 0); pushIf(x, h - 1); }
    for (let y = 0; y < h; y++) { pushIf(0, y); pushIf(w - 1, y); }

    while (head < tail) {
      const idx = queue[head++];
      cleared[idx] = 1;
      d[idx * 4 + 3] = 0;
      const x = idx % w, y = (idx - x) / w;
      if (x > 0) pushIf(x - 1, y);
      if (x < w - 1) pushIf(x + 1, y);
      if (y > 0) pushIf(x, y - 1);
      if (y < h - 1) pushIf(x, y + 1);
    }

    // Soft feather on immediate edge pixels
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (cleared[idx]) continue;
        if (cleared[idx - 1] || cleared[idx + 1] || cleared[idx - w] || cleared[idx + w]) {
          const p = idx * 4;
          const r = d[p], g = d[p + 1], b = d[p + 2];
          const luma = (r + g + b) / 3;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (luma > 200 && sat < 40) {
            d[p + 3] = Math.round(d[p + 3] * clamp((242 - luma) / 45, 0, 0.72));
          }
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);

    let minX = w, minY = h, maxX = 0, maxY = 0, found = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 20) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          found = true;
        }
      }
    }
    if (!found) return c.toDataURL('image/png');

    const pad = 4;
    const bw = maxX - minX + 1, bh = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = bw + pad * 2;
    out.height = bh + pad * 2;
    out.getContext('2d').drawImage(c, minX, minY, bw, bh, pad, pad, bw, bh);
    return out.toDataURL('image/png');
  },

  openSinglePicker(heroId) {
    this.targetHeroId = heroId;
    document.getElementById('singleSpriteInput').click();
  },

  handleSingleInput(files) {
    if (files && files.length > 0 && this.targetHeroId) {
      this.handleFiles([files[0]], this.targetHeroId);
    }
  },

  matchHeroFromFilename(filename) {
    const low = filename.toLowerCase();
    for (const h of HEROES) {
      if (h.matchKeywords.some(kw => low.includes(kw))) return h.id;
    }
    return Account.activeHeroId || HEROES[0].id;
  },

  async handleFiles(fileList, forcedHeroId = null) {
    const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    let count = 0;
    for (const file of files) {
      const heroId = forcedHeroId || this.matchHeroFromFilename(file.name);
      const url = URL.createObjectURL(file);
      await new Promise(res => {
        const img = new Image();
        img.onload = async () => {
          const cleaned = this.removeWhiteBgBFS(img);
          URL.revokeObjectURL(url);
          await this.loadIntoMap(heroId, cleaned, true);
          count++;
          res();
        };
        img.onerror = () => { URL.revokeObjectURL(url); res(); };
        img.src = url;
      });
    }
    SFX.play('loot', 4);
    UI.toast(`✨ Đã nạp & tách nền thành công ${count} skin tùy chỉnh!`, 'text-cyan-300');
    UI.renderCharSelect();
    if (Game.state === 'MODAL' && UI.currentModal === 'inv') UI.renderInventoryModal();
  },

  async resetAll() {
    this.customFlags = {};
    await this.clearDB(null);
    await Promise.all(HEROES.map(async h => {
      await this.loadHeroSheet(h.id);
      await this.loadIntoMap(h.id, h.asset, false, true);
    }));
    UI.toast('🔄 Đã khôi phục toàn bộ bộ ảnh gốc của 12 tướng.', 'text-amber-300');
    UI.renderCharSelect();
  }
};
