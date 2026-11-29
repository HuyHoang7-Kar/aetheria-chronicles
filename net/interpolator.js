/* ============================================================================
   ENTITY INTERPOLATOR & CLIENT-SIDE PREDICTION RECONCILER (60 FPS SMOOTHNESS)
   ============================================================================ */
const NetInterpolator = (() => {
  const remotePlayers = new Map(); // peerId -> smoothed visual entity
  const remoteEnemies = new Map(); // enemyId -> smoothed visual entity
  const remoteSummons = new Map();
  let lastSnapshot = null;
  let snapSeq = 0;
  let lastReconciledSeq = -1;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /** Ingest latest Host snapshot packet ('N') */
  function applySnapshot(snap, localPeerId) {
    if (!snap || snap.t !== 'N') return;
    const mapChanged = lastSnapshot && lastSnapshot.m !== snap.m;
    lastSnapshot = snap;
    snapSeq++;
    if (mapChanged) {
      remoteEnemies.clear();
      remoteSummons.clear();
    }

    // 1. Update Remote Players targets
    const seenP = new Set();
    for (const rp of (snap.p || [])) {
      seenP.add(rp.id);
      let cur = remotePlayers.get(rp.id);
      if (!cur) {
        cur = {
          id: rp.id, name: rp.n, heroId: rp.h,
          x: rp.x, y: rp.y, tx: rp.x, ty: rp.y,
          facing: rp.f, aimAngle: rp.a / 100, moving: !!rp.mv,
          hp: rp.hp, maxHp: rp.mh, shield: rp.sh,
          downed: rp.dn > 0, downedTimer: rp.dn / 10, reviveProg: rp.rv / 100,
          swing: rp.sw / 10, weaponType: rp.wt, weaponRarity: rp.wr, weaponSprite: rp.ws,
          iFrame: rp.st ? 0.2 : 0
        };
        remotePlayers.set(rp.id, cur);
      } else {
        cur.name = rp.n; cur.heroId = rp.h;
        cur.tx = rp.x; cur.ty = rp.y;
        cur.facing = rp.f; cur.aimAngle = rp.a / 100; cur.moving = !!rp.mv;
        cur.hp = rp.hp; cur.maxHp = rp.mh; cur.shield = rp.sh;
        cur.downed = rp.dn > 0; cur.downedTimer = rp.dn / 10; cur.reviveProg = rp.rv / 100;
        cur.swing = rp.sw / 10; cur.weaponType = rp.wt; cur.weaponRarity = rp.wr; cur.weaponSprite = rp.ws;
        cur.iFrame = rp.st ? 0.2 : 0;
        if (mapChanged || Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 360) { cur.x = cur.tx; cur.y = cur.ty; }
      }
    }
    for (const id of remotePlayers.keys()) if (!seenP.has(id)) remotePlayers.delete(id);

    // 2. Update Remote Enemies targets (+ auto-pop juicy damage floats & sparks on HP drop!)
    const seenE = new Set();
    for (const re of (snap.e || [])) {
      seenE.add(re.id);
      let cur = remoteEnemies.get(re.id);
      if (!cur) {
        cur = {
          id: re.id, mType: re.mt, bossSprite: re.bs || null, name: re.nm || '',
          x: re.x, y: re.y, tx: re.x, ty: re.y, r: re.r,
          hp: re.hp, maxHp: re.mh, level: re.lv,
          isBoss: !!re.b, isElite: !!re.el, isCaravan: !!re.cv, facing: re.f || 1, phase: re.ph
        };
        if (typeof SyncProtocol !== 'undefined') SyncProtocol.unpackStatus(re.st, cur);
        remoteEnemies.set(re.id, cur);
      } else {
        const prevHp = cur.hp;
        cur.tx = re.x; cur.ty = re.y; cur.hp = re.hp; cur.maxHp = re.mh;
        cur.facing = re.f || cur.facing || 1;
        cur.isCaravan = !!re.cv;
        cur.phase = re.ph; cur.r = re.r;
        if (typeof SyncProtocol !== 'undefined') SyncProtocol.unpackStatus(re.st, cur);
        if (Math.hypot(cur.tx - cur.x, cur.ty - cur.y) > 300) { cur.x = cur.tx; cur.y = cur.ty; }
        // Client-side juicy damage feedback derived directly from authoritative HP delta!
        const dmgDelta = prevHp - re.hp;
        if (dmgDelta > 0 && typeof Pools !== 'undefined') {
          const isBig = dmgDelta >= Math.max(40, re.mh * 0.14);
          const lbl = typeof fmt === 'function' ? fmt(dmgDelta) : String(dmgDelta);
          Pools.spawnFloat(
            cur.x + (Math.random() - 0.5) * 20, cur.y - 26,
            lbl + (isBig ? '!' : ''),
            isBig ? '#fde047' : '#ffffff',
            isBig ? 18 : 14, 0.7, isBig
          );
          for (let k = 0; k < (isBig ? 4 : 2); k++) {
            const pa = Math.random() * 6.28, ps = 45 + Math.random() * 90;
            Pools.spawnParticle(cur.x, cur.y - 8, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.22, isBig ? '#fde047' : '#e2e8f0', 3.5);
          }
        }
      }
    }
    for (const id of remoteEnemies.keys()) if (!seenE.has(id)) remoteEnemies.delete(id);

    // 3. Update Remote Summons
    const seenS = new Set();
    for (const rs of (snap.sm || [])) {
      seenS.add(rs.id);
      let cur = remoteSummons.get(rs.id);
      if (!cur) {
        cur = { id: rs.id, isAlly: true, isTurret: !!rs.tu, mType: 'skeleton', x: rs.x, y: rs.y, tx: rs.x, ty: rs.y, aim: rs.a / 100, hp: rs.hp, maxHp: rs.mh, life: rs.l };
        remoteSummons.set(rs.id, cur);
      } else {
        cur.tx = rs.x; cur.ty = rs.y; cur.aim = rs.a / 100; cur.hp = rs.hp; cur.maxHp = rs.mh; cur.life = rs.l;
      }
    }
    for (const id of remoteSummons.keys()) if (!seenS.has(id)) remoteSummons.delete(id);
  }

  /** Step 60 FPS Lerp on all interpolated remote entities */
  function update(dt) {
    const factor = Math.min(1, dt * 16);
    for (const p of remotePlayers.values()) {
      p.x = lerp(p.x, p.tx, factor);
      p.y = lerp(p.y, p.ty, factor);
    }
    for (const e of remoteEnemies.values()) {
      e.x = lerp(e.x, e.tx, factor);
      e.y = lerp(e.y, e.ty, factor);
    }
    for (const s of remoteSummons.values()) {
      s.x = lerp(s.x, s.tx, factor);
      s.y = lerp(s.y, s.ty, factor);
    }
  }

  /** Client-Side Prediction Soft Reconciliation for local player (zero rubberbanding!) */
  function reconcileLocal(localPlayer, localPeerId, dt, currentMapId) {
    if (!lastSnapshot || !localPlayer) return;
    if (currentMapId !== undefined && lastSnapshot.m !== currentMapId) return;
    const auth = remotePlayers.get(localPeerId);
    if (!auth) return;

    // Only apply authoritative updates when a fresh Host snapshot arrived
    if (snapSeq === lastReconciledSeq) return;
    lastReconciledSeq = snapSeq;

    const prevHp = localPlayer.hp;
    localPlayer.hp = auth.hp;
    localPlayer.shield = auth.shield;
    localPlayer.downed = auth.downed;
    localPlayer.downedTimer = auth.downedTimer;
    localPlayer.reviveProg = auth.reviveProg;

    if (prevHp - auth.hp >= 2 && typeof Pools !== 'undefined') {
      localPlayer.hitFlash = 0.14;
      const lbl = typeof fmt === 'function' ? fmt(Math.round(prevHp - auth.hp)) : String(Math.round(prevHp - auth.hp));
      Pools.spawnFloat(localPlayer.x, localPlayer.y - 30, '-' + lbl, '#f87171', 15, 0.7, false);
    }

    // Smooth non-rubberbanding position reconciliation (only runs on fresh snapshots; snap only on portal/barrier)
    const err = Math.hypot(auth.tx - localPlayer.x, auth.ty - localPlayer.y);
    if (err > 320) {
      localPlayer.x = auth.tx;
      localPlayer.y = auth.ty;
    } else if (err > 18) {
      localPlayer.x = lerp(localPlayer.x, auth.tx, 0.15);
      localPlayer.y = lerp(localPlayer.y, auth.ty, 0.15);
    }
  }

  function clearMapEntities() {
    remoteEnemies.clear();
    remoteSummons.clear();
  }

  function reset() {
    remotePlayers.clear();
    remoteEnemies.clear();
    remoteSummons.clear();
    lastSnapshot = null;
    snapSeq = 0;
    lastReconciledSeq = -1;
  }

  return {
    applySnapshot,
    update,
    reconcileLocal,
    clearMapEntities,
    reset,
    getRemotePlayers: () => remotePlayers,
    getRemoteEnemies: () => remoteEnemies,
    getRemoteSummons: () => remoteSummons,
    getLastSnapshot: () => lastSnapshot
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetInterpolator;
}
