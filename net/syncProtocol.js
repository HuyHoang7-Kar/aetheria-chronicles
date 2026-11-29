/* ============================================================================
   CO-OP SYNC PROTOCOL — COMPACT WIRE FORMAT, DYNAMIC SCALING & AVATAR COMPRESSION
   ============================================================================ */
const SyncProtocol = (() => {
  const MAX_PLAYERS = 4;
  const ROOM_PREFIX = 'AETH-';
  const SNAP_INTERVAL_MS = 45; // ~22.2 Hz Host-Authoritative snapshots

  const TACTICAL_PINGS = [
    { id: 'help',   icon: '🆘', text: 'Cứu tôi!' },
    { id: 'boss',   icon: '☠️', text: 'Tập trung Boss!' },
    { id: 'wait',   icon: '🎒', text: 'Chờ mặc đồ!' },
    { id: 'portal', icon: '🌀', text: 'Đi qua cổng!' }
  ];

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

  /** Pack status flags into compact integer bitmask */
  function packStatus(e) {
    let st = 0;
    if (e.poison > 0) st |= 1;
    if (e.bleed > 0) st |= 2;
    if (e.burn > 0) st |= 4;
    if (e.freeze > 0) st |= 8;
    if (e.stun > 0) st |= 16;
    if (e.armorBreak > 0) st |= 32;
    if (e.hitFlash > 0) st |= 64;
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
  }

  /** Compress Host state snapshot with short keys & integer coordinates */
  function encodeSnapshot(state) {
    const players = (state.players || []).map(p => ({
      id: p.id,
      n: p.name,
      h: p.heroId,
      x: Math.round(p.x),
      y: Math.round(p.y),
      f: p.facing >= 0 ? 1 : -1,
      a: Math.round((p.aimAngle || 0) * 100),
      mv: p.moving ? 1 : 0,
      hp: Math.round(p.hp),
      mh: Math.round(p.maxHp),
      sh: Math.round(p.shield || 0),
      dn: p.downed ? Math.round((p.downedTimer || 0) * 10) : 0,
      rv: Math.round((p.reviveProg || 0) * 100),
      sw: p.swing > 0 ? Math.round(p.swing * 10) : 0,
      wt: p.weaponType || '',
      wr: p.weaponRarity || 0,
      ws: p.weaponSprite || '',
      st: p.iFrame > 0 ? 1 : 0
    }));

    const enemies = (state.enemies || []).map(e => ({
      id: e.netId || e.id,
      mt: e.mType,
      bs: e.bossSprite || '',
      nm: e.isBoss ? e.name : '',
      x: Math.round(e.x),
      y: Math.round(e.y),
      r: Math.round(e.r),
      hp: Math.round(e.hp),
      mh: Math.round(e.maxHp),
      lv: e.level || 1,
      b: e.isBoss ? 1 : 0,
      el: e.isElite ? 1 : 0,
      cv: e.isCaravan ? 1 : 0,
      f: e.facing === -1 ? -1 : 1,
      ph: e.phase || 1,
      st: packStatus(e)
    }));

    const summons = (state.summons || []).map(s => ({
      id: s.id,
      tu: s.isTurret ? 1 : 0,
      x: Math.round(s.x),
      y: Math.round(s.y),
      a: Math.round((s.aim || 0) * 100),
      hp: Math.round(s.hp),
      mh: Math.round(s.maxHp),
      l: Math.round(s.life || 10)
    }));

    const projs = (state.projs || []).slice(0, 60).map(pr => ({
      x: Math.round(pr.x), y: Math.round(pr.y), r: Math.round(pr.r), c: pr.color
    }));

    const eProjs = (state.eProjs || []).slice(0, 60).map(ep => ({
      x: Math.round(ep.x), y: Math.round(ep.y), r: Math.round(ep.r), c: ep.color
    }));

    const telegraphs = (state.telegraphs || []).slice(0, 20).map(tg => ({
      x: Math.round(tg.x), y: Math.round(tg.y), r: Math.round(tg.r),
      p: Math.round(Math.min(1, tg.t / (tg.dur || 1)) * 100), ff: tg.friendlyFire ? 1 : 0
    }));

    let ev = null;
    if (state.monolith && state.monolith.active) {
      ev = { k: 'ml', x: Math.round(state.monolith.x), y: Math.round(state.monolith.y), t: Math.ceil(state.monolith.timer), w: state.monolith.wave, la: Math.round(state.monolith.laserAngle * 100) };
    } else if (state.activeEvent) {
      const a = state.activeEvent;
      ev = {
        k: a.type, ti: a.title, ds: a.desc, t: Math.ceil(a.timer),
        g: a.gems || 0, bs: a.bossSpawned ? 1 : 0,
        ax: a.altar ? Math.round(a.altar.x) : 0, ay: a.altar ? Math.round(a.altar.y) : 0,
        cr: a.crystals ? a.crystals.map(c => ({ x: Math.round(c.x), y: Math.round(c.y), hp: Math.round(c.hp), mh: Math.round(c.maxHp) })) : null
      };
    }

    const pv = state.portalVote ? {
      tm: state.portalVote.targetMapId,
      c: state.portalVote.count,
      tot: state.portalVote.total,
      cd: Math.ceil(state.portalVote.countdown)
    } : null;

    const bc = Math.ceil(state.bossCooldown || 0);
    const rs = state.riftState ? {
      fl: state.riftState.floor,
      rem: (state.enemies || []).length + Math.max(0, (state.riftState.totalMobs || 0) - (state.riftState.spawnedMobs || 0)),
      tot: state.riftState.totalMobs || 0,
      sn: state.riftState.surpriseName || '',
      st: state.riftState.surpriseTriggered ? 1 : 0,
      sc: state.riftState.surpriseCleared ? 1 : 0,
      gs: state.riftState.guardianSpawned ? 1 : 0,
      gk: state.riftState.guardianKilled ? 1 : 0,
      op: state.riftState.nextPortalOpen ? 1 : 0,
      t: Math.ceil(state.riftState.timer || 0)
    } : null;

    return { t: 'N', ts: Date.now(), m: state.mapId, bc, rs, p: players, e: enemies, sm: summons, pr: projs, ep: eProjs, tg: telegraphs, ev, pv };
  }

  function encodeInput(inp) {
    return {
      t: 'I',
      mx: Math.round((inp.mx || 0) * 100),
      my: Math.round((inp.my || 0) * 100),
      a: Math.round((inp.a || 0) * 100),
      atk: inp.atk ? 1 : 0,
      q: inp.q ? 1 : 0,
      e: inp.e ? 1 : 0,
      r: inp.r ? 1 : 0,
      d: inp.d ? 1 : 0,
      f: inp.f ? 1 : 0,
      cx: Math.round(inp.cx || 0),
      cy: Math.round(inp.cy || 0)
    };
  }

  /** Compress a custom hero PNG image to lightweight 128x128 WebP DataURL for lobby sync */
  function compressAvatarTo128WebP(img) {
    if (!img || typeof document === 'undefined' || !img.naturalWidth) return null;
    try {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      const scale = Math.min(120 / img.naturalWidth, 120 / img.naturalHeight);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      ctx.clearRect(0, 0, 128, 128);
      ctx.drawImage(img, Math.round((128 - w) / 2), Math.round(128 - h - 2), w, h);
      const webp = c.toDataURL('image/webp', 0.72);
      return webp.length < 36000 ? webp : c.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  }

  return {
    MAX_PLAYERS,
    SNAP_INTERVAL_MS,
    TACTICAL_PINGS,
    generateRoomCode,
    roomCodeToPeerId,
    getScaling,
    packStatus,
    unpackStatus,
    encodeSnapshot,
    encodeInput,
    compressAvatarTo128WebP
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SyncProtocol;
}
