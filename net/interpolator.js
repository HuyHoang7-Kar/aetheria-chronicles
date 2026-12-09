/* ============================================================================
   ENTITY INTERPOLATOR & CLIENT-SIDE PREDICTION RECONCILER v7.0
   - Strict integer netId matching (immediately purges removed entities)
   - Exponential time-independent smoothing: alpha = 1 - Math.exp(-14 * dt)
   - Velocity-assisted smooth interpolation for teammates, mobs, Bosses & projectiles
   - 3-tier Client-Side Prediction reconciliation (<12px ignore, 12..180px lerp, >180px snap)
   ============================================================================ */
const NetInterpolator = (() => {
  const remotePlayers = new Map(); // peerId -> interpolated visual hero
  const remoteEnemies = new Map(); // netId  -> interpolated enemy/boss
  const remoteSummons = new Map(); // netId  -> interpolated summon/turret
  const remoteProjs = new Map();   // netId  -> interpolated projectile (player & enemy)
  const peerNames = new Map();     // peerId -> display name (synced via lobby, not 20Hz snapshot!)
  let lastSnapshot = null;
  let snapSeq = 0;
  let lastReconciledSeq = -1;
  let telegraphsCache = [];
  let zonesCache = [];

  function setPeerName(peerId, name) {
    if (peerId && name) peerNames.set(peerId, name);
  }

  function applyRosterNames(roster) {
    if (!Array.isArray(roster)) return;
    for (const r of roster) {
      if (r && r.id && r.n) peerNames.set(r.id, r.n);
    }
  }

  /** Ingest latest 20Hz Compact Array Snapshot ('N') */
  function applySnapshot(snap, localPeerId) {
    if (!snap || snap.t !== 'N') return;
    const mapChanged = lastSnapshot && lastSnapshot.m !== snap.m;
    lastSnapshot = snap;
    snapSeq++;
    if (mapChanged) {
      remoteEnemies.clear();
      remoteSummons.clear();
      remoteProjs.clear();
    }

    // 1. Players: [peerId, x, y, vx, vy, aimCenti, hp, maxHp, shield, stateFlags, heroIdx, weaponCode]
    const seenP = new Set();
    for (const row of (snap.p || [])) {
      if (!Array.isArray(row) || row.length < 12) continue;
      const id = row[0];
      const x = row[1], y = row[2], vx = row[3], vy = row[4];
      const aimAngle = row[5] / 100;
      const hp = row[6], maxHp = row[7], shield = row[8];
      const st = SyncProtocol.unpackPlayerStateFlags(row[9]);
      const heroId = SyncProtocol.idxToHeroId(row[10]);
      const wep = SyncProtocol.unpackWeaponCode(row[11]);
      const name = peerNames.get(id) || (typeof getHeroDef === 'function' ? getHeroDef(heroId).name : heroId);
      seenP.add(id);

      let cur = remotePlayers.get(id);
      if (!cur) {
        cur = {
          id, name, heroId,
          x, y, tx: x, ty: y, vx, vy,
          facing: st.facing, dir: st.dir || (st.facing < 0 ? 'left' : 'right'), aimAngle, moving: st.moving,
          hp, maxHp, shield,
          downed: st.downed, downedTimer: st.downedTimer, reviveProg: st.reviveProg,
          swing: st.swing, iFrame: st.iFrame,
          weaponType: wep.weaponType, weaponRarity: wep.weaponRarity, weaponSprite: wep.weaponSprite,
          extrapAge: 0
        };
        remotePlayers.set(id, cur);
      } else {
        cur.name = name; cur.heroId = heroId;
        cur.tx = x; cur.ty = y; cur.vx = vx; cur.vy = vy; cur.extrapAge = 0;
        cur.facing = st.facing; cur.dir = st.dir || cur.dir || (st.facing < 0 ? 'left' : 'right'); cur.aimAngle = aimAngle; cur.moving = st.moving;
        cur.hp = hp; cur.maxHp = maxHp; cur.shield = shield;
        cur.downed = st.downed; cur.downedTimer = st.downedTimer; cur.reviveProg = st.reviveProg;
        cur.swing = st.swing; cur.iFrame = st.iFrame;
        cur.weaponType = wep.weaponType; cur.weaponRarity = wep.weaponRarity; cur.weaponSprite = wep.weaponSprite;
        if (mapChanged || Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 320) { cur.x = cur.tx; cur.y = cur.ty; }
      }
    }
    for (const id of remotePlayers.keys()) if (!seenP.has(id)) remotePlayers.delete(id);

    // 2. Enemies/Bosses: [netId, typeIdx, x, y, vx, vy, hp, maxHp, phaseOrEliteFlag]
    const seenE = new Set();
    const mapDef = (typeof getMapDef === 'function') ? getMapDef(snap.m) : null;
    for (const row of (snap.e || [])) {
      if (!Array.isArray(row) || row.length < 9) continue;
      const netId = row[0];
      const mobMeta = SyncProtocol.typeIdxToMob(row[1]);
      const x = row[2], y = row[3], vx = row[4], vy = row[5];
      const hp = row[6], maxHp = row[7], flags = row[8];
      const isEventBoss = !!(row[9]) || mobMeta.bossSprite === 'mimic_king' || mobMeta.bossSprite === 'bloodwolf';
      seenE.add(netId);

      let cur = remoteEnemies.get(netId);
      if (!cur) {
        cur = {
          id: netId, netId,
          mType: mobMeta.mType, bossSprite: mobMeta.bossSprite || null,
          name: '', x, y, tx: x, ty: y, vx, vy, extrapAge: 0,
          r: 18, hp, maxHp, level: 1,
          isBoss: false, isEventBoss, isElite: false, isCaravan: false, facing: 1, phase: 1
        };
        SyncProtocol.unpackEnemyFlags(flags, cur);
        cur.isEventBoss = isEventBoss;
        cur.r = cur.isBoss ? 52 : cur.isElite ? 22 : 16;
        if (cur.isBoss) {
          cur.name = mobMeta.bossSprite === 'mimic_king' ? 'Vua Rương Quái Vật'
            : mobMeta.bossSprite === 'bloodwolf' ? 'Huyết Lang Ma Vương'
            : mobMeta.bossSprite === 'vampire_lord' ? 'Bá Tước Huyết Ảnh'
            : mobMeta.bossSprite === 'goblin_warlord' ? 'Thủ Lĩnh Goblin Bạo Chúa'
            : mobMeta.bossSprite === 'swamp_hydra' ? 'Mãng Xà 5 Đầu'
            : mobMeta.bossSprite === 'swamp_scorpion_boss' ? 'Bọ Cạp Chúa Đầm Lầy'
            : mobMeta.bossSprite === 'sand_sorcerer' ? 'Đại Pháp Sư Cát Hoàng Kim'
            : mobMeta.bossSprite === 'bone_dragon' ? 'Rồng Xương Sa Mạc'
            : mobMeta.bossSprite === 'desert_stalker' ? 'Bóng Ma Sát Thủ Sa Mạc'
            : (mapDef && mapDef.bossName) ? mapDef.bossName : 'BOSS';
        }
        cur.tetherPos = (cur._hasTether && typeof Game !== 'undefined' && Game.p) ? { x: Game.p.x, y: Game.p.y } : null;
        remoteEnemies.set(netId, cur);
      } else {
        cur.mType = mobMeta.mType;
        cur.bossSprite = mobMeta.bossSprite || null;
        cur.isEventBoss = isEventBoss;
        cur.tx = x; cur.ty = y; cur.vx = vx; cur.vy = vy; cur.extrapAge = 0;
        cur.hp = hp; cur.maxHp = maxHp;
        SyncProtocol.unpackEnemyFlags(flags, cur);
        cur.tetherPos = (cur._hasTether && typeof Game !== 'undefined' && Game.p) ? { x: Game.p.x, y: Game.p.y } : null;
        cur.r = cur.isBoss ? 52 : cur.isElite ? 22 : 16;
        if (Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 300) { cur.x = cur.tx; cur.y = cur.ty; }
      }
    }
    // Strictly purge any enemy whose netId is no longer in the latest snapshot!
    for (const id of remoteEnemies.keys()) if (!seenE.has(id)) remoteEnemies.delete(id);

    // 3. Projectiles: [netId, ownerType, x, y, vx, vy, styleIdx, vfxIdx?]
    const seenPr = new Set();
    for (const row of (snap.pr || [])) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const netId = row[0], ownerType = row[1];
      const x = row[2], y = row[3], vx = row[4], vy = row[5];
      const style = SyncProtocol.styleIdxToProj(row[6]);
      const vfxName = (row.length >= 8 && SyncProtocol.idxToProjVfx) ? SyncProtocol.idxToProjVfx(row[7]) : '';
      seenPr.add(netId);

      let cur = remoteProjs.get(netId);
      if (!cur) {
        cur = {
          netId, ownerType, x, y, tx: x, ty: y, vx, vy, r: style.r, color: style.c,
          vfx: ownerType === 0 ? (vfxName || null) : null,
          vfxKey: ownerType === 1 ? (vfxName || null) : null,
          extrapAge: 0
        };
        remoteProjs.set(netId, cur);
      } else {
        cur.tx = x; cur.ty = y; cur.vx = vx; cur.vy = vy; cur.extrapAge = 0;
        cur.r = style.r; cur.color = style.c; cur.ownerType = ownerType;
        if (vfxName) {
          if (ownerType === 0) cur.vfx = vfxName;
          else cur.vfxKey = vfxName;
        }
        if (Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 260) { cur.x = cur.tx; cur.y = cur.ty; }
      }
    }
    for (const id of remoteProjs.keys()) if (!seenPr.has(id)) remoteProjs.delete(id);

    // 4. Summons: [netId, kindCode, x, y, aimCenti, hp, maxHp, flags]
    const seenS = new Set();
    for (const row of (snap.sm || [])) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const netId = row[0];
      const kind = row[1] || 0;
      const flg = row[7] || 0;
      seenS.add(netId);
      let cur = remoteSummons.get(netId);
      const isTurret = kind === 1 || kind === 2;
      const isDrone = kind === 2;
      const isVesperClone = kind === 3;
      const isBoneGolem = kind === 4;
      const isArcher = kind === 5;
      const mType = isBoneGolem ? 'golem' : isArcher ? 'skeleton_archer' : 'skeleton';
      if (!cur) {
        cur = {
          id: netId, netId, isAlly: true, isTurret, isDrone, isVesperClone, isBoneGolem, isArcher,
          mType, x: row[2], y: row[3], tx: row[2], ty: row[3], aim: row[4] / 100, hp: row[5], maxHp: row[6],
          frenzy: (flg & 1) ? 1 : 0, empowered: (flg & 2) ? 1 : 0, overdrive: !!(flg & 4), hasNecroAura: !!(flg & 8),
          life: 10
        };
        remoteSummons.set(netId, cur);
      } else {
        cur.isTurret = isTurret; cur.isDrone = isDrone; cur.isVesperClone = isVesperClone;
        cur.isBoneGolem = isBoneGolem; cur.isArcher = isArcher; cur.mType = mType;
        cur.tx = row[2]; cur.ty = row[3]; cur.aim = row[4] / 100; cur.hp = row[5]; cur.maxHp = row[6];
        cur.frenzy = (flg & 1) ? 1 : 0; cur.empowered = (flg & 2) ? 1 : 0;
        cur.overdrive = !!(flg & 4); cur.hasNecroAura = !!(flg & 8);
      }
    }
    for (const id of remoteSummons.keys()) if (!seenS.has(id)) remoteSummons.delete(id);

    // 5. Telegraphs: [x, y, r, pct, flags, ...shapeParams]
    telegraphsCache = (snap.tg || []).map(row => {
      const flg = row[4] || 0;
      const shCode = (flg >> 4) & 3;
      const shape = shCode === 1 ? 'cone' : shCode === 2 ? 'line' : shCode === 3 ? 'bomb' : 'circle';
      return {
        x: row[0], y: row[1], r: row[2], t: row[3], dur: 100, shape,
        friendlyFire: !!(flg & 1), rootSand: !!(flg & 2), iceRing: !!(flg & 4), goldTint: !!(flg & 8), seismicWarn: !!(flg & 64),
        angle: (shCode === 1 || shCode === 2) ? ((row[5] || 0) / 100) : 0,
        arc: shCode === 1 ? ((row[6] || 227) / 100) : 0,
        len: shCode === 2 ? (row[6] || 420) : 0,
        width: shCode === 2 ? (row[7] || 64) : 0,
        fromX: shCode === 3 ? (row[5] ?? row[0]) : row[0],
        fromY: shCode === 3 ? (row[6] ?? row[1]) : row[1]
      };
    });

    // 6. Active Ground Zones & Beam/Lane VFX
    const ZONE_BY_CODE = [
      'field', 'blackhole', 'orbital', 'meteor',
      'flower_bind', 'blood_bats_domain', 'dragon_breath',
      'dragon_mother_lane', 'quake_wave', 'mega_laser',
      'blizzard', 'vortex', 'rain', 'deathfield',
      'holy_sanctuary', 'toxic_puddle', 'frost_field',
      'goblin_fire_patch', 'slime_puddle', 'slime_shockwave', 'slime_vortex',
      'acid_puddle', 'hydra_beam', 'treant_spore_mine',
      'quicksand_zone', 'sand_cyclone', 'bone_fire_trail',
      'corrosive_puddle', 'seismic_ring'
    ];
    zonesCache = (snap.zn || []).map(row => {
      const st = SyncProtocol.styleIdxToProj(row[3]);
      const type = ZONE_BY_CODE[row[4]] || 'field';
      const isAngled = type === 'dragon_breath' || type === 'dragon_mother_lane' || type === 'mega_laser' || type === 'hydra_beam';
      return {
        x: row[0], y: row[1], r: row[2], maxR: type === 'seismic_ring' ? 380 : (type === 'slime_shockwave' ? 280 : (type === 'treant_spore_mine' ? 1.8 : row[2])), expR: 105, color: st.c, type,
        t: isAngled ? (row[7] ?? 50) : (row[5] ?? 100),
        delay: 100, totalDur: 100, chargeDur: type === 'mega_laser' ? 20 : (type === 'hydra_beam' ? 33 : 41),
        angle: isAngled ? ((row[5] || 0) / 100) : 0,
        halfAngle: type === 'dragon_breath' ? ((row[6] || 57) / 100) : 0.57,
        len: (type === 'dragon_mother_lane' || type === 'mega_laser' || type === 'hydra_beam') ? (row[6] || (type === 'hydra_beam' ? 420 : 720)) : 0,
        w: (type === 'dragon_mother_lane' || type === 'mega_laser' || type === 'hydra_beam') ? (row[8] || (type === 'dragon_mother_lane' ? 220 : type === 'hydra_beam' ? 38 : 36)) : (row[6] || 0),
        life: isAngled ? 1 : ((row[5] ?? 100) / 100),
        maxLife: 1
      };
    });
  }

  /** Step 60 FPS Exponential Frame-Rate-Independent Interpolation: alpha = 1 - Math.exp(-14 * dt) */
  function update(dt) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const alpha = 1 - Math.exp(-14 * safeDt);
    const projAlpha = 1 - Math.exp(-20 * safeDt);

    for (const p of remotePlayers.values()) {
      if (p.extrapAge < 0.08) {
        p.tx += (p.vx || 0) * safeDt * 0.5;
        p.ty += (p.vy || 0) * safeDt * 0.5;
        p.extrapAge += safeDt;
      }
      p.x += (p.tx - p.x) * alpha;
      p.y += (p.ty - p.y) * alpha;
    }
    for (const e of remoteEnemies.values()) {
      if (e.extrapAge < 0.08) {
        e.tx += (e.vx || 0) * safeDt * 0.5;
        e.ty += (e.vy || 0) * safeDt * 0.5;
        e.extrapAge += safeDt;
      }
      e.x += (e.tx - e.x) * alpha;
      e.y += (e.ty - e.y) * alpha;
    }
    for (const pr of remoteProjs.values()) {
      if (pr.extrapAge < 0.12) {
        pr.tx += (pr.vx || 0) * safeDt;
        pr.ty += (pr.vy || 0) * safeDt;
        pr.extrapAge += safeDt;
      }
      pr.x += (pr.tx - pr.x) * projAlpha;
      pr.y += (pr.ty - pr.y) * projAlpha;
    }
    for (const s of remoteSummons.values()) {
      s.x += (s.tx - s.x) * alpha;
      s.y += (s.ty - s.y) * alpha;
    }
  }

  /**
   * 3-Tier Client-Side Prediction Reconciliation:
   *  - err < 12px       -> ignore (zero micro-jitter!)
   *  - 12px <= err <= 180px -> smooth lerp toward Host authoritative position
   *  - err > 180px      -> hard snap directly (teleport / map change / barrier)
   */
  function reconcileLocal(localPlayer, localPeerId, dt, currentMapId) {
    if (!lastSnapshot || !localPlayer) return;
    if (currentMapId !== undefined && lastSnapshot.m !== currentMapId) return;
    const auth = remotePlayers.get(localPeerId);
    if (!auth) return;

    // Sync authoritative combat health/downed state on every fresh snapshot
    if (snapSeq !== lastReconciledSeq) {
      lastReconciledSeq = snapSeq;
      const prevHp = localPlayer.hp;
      localPlayer.hp = auth.hp;
      if (auth.shield > (localPlayer.shield || 0) + 1) {
        localPlayer.shieldTimer = typeof SHIELD_DURATION_SEC !== 'undefined' ? SHIELD_DURATION_SEC : 7.0;
      } else if (auth.shield <= 0) {
        localPlayer.shieldTimer = 0;
      }
      localPlayer.shield = auth.shield;
      localPlayer.downed = auth.downed;
      localPlayer.downedTimer = auth.downedTimer;
      localPlayer.reviveProg = auth.reviveProg;

      if (prevHp - auth.hp >= 2 && typeof Pools !== 'undefined') {
        localPlayer.hitFlash = 0.14;
        const lbl = typeof fmt === 'function' ? fmt(Math.round(prevHp - auth.hp)) : String(Math.round(prevHp - auth.hp));
        Pools.spawnFloat(localPlayer.x, localPlayer.y - 30, '-' + lbl, '#f87171', 15, 0.7, false);
      }

      const err = Math.hypot(auth.tx - localPlayer.x, auth.ty - localPlayer.y);
      if (err > 180) {
        localPlayer.x = auth.tx;
        localPlayer.y = auth.ty;
      } else if (err >= 12) {
        // Runs once per 20Hz Host snapshot -> fixed pull factor so 60Hz/120Hz/144Hz reconcile identically
        const pull = 0.16;
        localPlayer.x += (auth.tx - localPlayer.x) * pull;
        localPlayer.y += (auth.ty - localPlayer.y) * pull;
      }
    }
  }

  function getEventView() {
    const ev = lastSnapshot && lastSnapshot.ev;
    if (!Array.isArray(ev) || !ev.length) return null;
    if (ev[0] === 'ml') return { k: 'ml', x: ev[1], y: ev[2], t: ev[3], w: ev[4], la: ev[5] };
    if (ev[0] === 'bm') return { k: 'bloodmoon', ax: ev[1], ay: ev[2], g: ev[3], bs: ev[4], t: ev[5] };
    if (ev[0] === 'ms') return { k: 'meteor_storm', t: ev[1], cr: (ev[2] || []).map(c => ({ x: c[0], y: c[1], hp: c[2], mh: c[3] })) };
    if (ev[0] === 'cv') return { k: 'caravan', t: ev[1], ex: ev[2], ey: ev[3], chest: !!ev[4] };
    return null;
  }

  function getPortalVoteView() {
    const pv = lastSnapshot && lastSnapshot.pv;
    if (!Array.isArray(pv) || pv.length < 4) return null;
    return { targetMapId: pv[0], count: pv[1], total: pv[2], countdown: pv[3] };
  }

  function getRiftView() {
    const rs = lastSnapshot && lastSnapshot.rs;
    if (!Array.isArray(rs) || rs.length < 6) return null;
    const flg = rs[3];
    return {
      floor: rs[0], remMobs: rs[1], totalMobs: rs[2],
      surpriseTriggered: !!(flg & 1),
      surpriseCleared: !!(flg & 2),
      guardianSpawned: !!(flg & 4),
      guardianKilled: !!(flg & 8),
      nextPortalOpen: !!(flg & 16),
      timer: rs[4],
      surpriseName: rs[5] || ''
    };
  }

  function clearMapEntities() {
    remoteEnemies.clear();
    remoteSummons.clear();
    remoteProjs.clear();
    telegraphsCache = [];
    zonesCache = [];
    lastSnapshot = null;
    lastReconciledSeq = -1;
  }

  function reset() {
    remotePlayers.clear();
    remoteEnemies.clear();
    remoteSummons.clear();
    remoteProjs.clear();
    peerNames.clear();
    telegraphsCache = [];
    zonesCache = [];
    lastSnapshot = null;
    snapSeq = 0;
    lastReconciledSeq = -1;
  }

  return {
    applySnapshot,
    applyRosterNames,
    setPeerName,
    update,
    reconcileLocal,
    clearMapEntities,
    reset,
    getRemotePlayers: () => remotePlayers,
    getRemoteEnemies: () => remoteEnemies,
    getRemoteSummons: () => remoteSummons,
    getRemoteProjs: () => remoteProjs,
    getTelegraphsView: () => telegraphsCache,
    getZonesView: () => zonesCache,
    getEventView,
    getPortalVoteView,
    getRiftView,
    getLastSnapshot: () => lastSnapshot
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetInterpolator;
}
