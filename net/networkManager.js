/* ============================================================================
   PEERJS CO-OP NETWORK MANAGER (2–4 PLAYERS, HOST-AUTHORITATIVE, ZERO BACKEND)
   - Lazy-loads PeerJS only when entering Co-op (Solo remains 100% offline!).
   - Uses public Google STUN servers for WebRTC NAT traversal.
   - Handles Lobby, Custom 128x128 WebP Avatar sync, 22Hz Snapshots, 2s Ping,
     Personal Smart Loot, Chat/Quick Pings, Portal Ready Vote & Safe Disconnects.
   ============================================================================ */
const NetMgr = (() => {
  const PEERJS_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' }
    ]
  };

  let peer = null;
  let role = 'solo'; // 'solo' | 'host' | 'client'
  let roomCode = '';
  let localId = 'local';
  let localName = 'Đấu Sĩ';
  let started = false;
  let pingMs = 0;

  // Host state: peerId -> { conn, id, name, heroId, lv, cp, ready, avatarImg, avatarUrl, input, entity }
  const peers = new Map();
  // Client state: connection to Host + synced roster list
  let hostConn = null;
  let lobbyRoster = [];
  const remoteAvatars = new Map(); // peerId -> HTMLImageElement
  const chatBubbles = new Map();   // peerId -> { text, timer }
  let snapAccum = 0;
  let inputAccum = 0;
  let pingTimer = null;
  let pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };

  function isCoop() { return role === 'host' || role === 'client'; }
  function isHost() { return role === 'host'; }
  function isClient() { return role === 'client'; }

  /** Lazy-load PeerJS library from CDN only when user chooses Co-op */
  function ensurePeerJS() {
    if (typeof window !== 'undefined' && typeof window.Peer === 'function') return Promise.resolve();
    return new Promise((res, rej) => {
      if (typeof document === 'undefined') return rej(new Error('No DOM'));
      const existing = document.getElementById('peerjs-cdn-script');
      if (existing) { existing.addEventListener('load', res); existing.addEventListener('error', rej); return; }
      const s = document.createElement('script');
      s.id = 'peerjs-cdn-script';
      s.src = PEERJS_CDN;
      s.onload = () => res();
      s.onerror = () => rej(new Error('Không thể tải thư viện PeerJS từ mạng!'));
      document.head.appendChild(s);
    });
  }

  function getLocalAvatarCompressed() {
    if (typeof SpriteMgr === 'undefined' || typeof Account === 'undefined') return null;
    const hId = Account.activeHeroId;
    if (!SpriteMgr.customFlags[hId]) return null; // Built-in heroes already exist on all peers!
    return SyncProtocol.compressAvatarTo128WebP(SpriteMgr.sprites[hId]);
  }

  function registerRemoteAvatar(peerId, dataUrl) {
    if (!dataUrl || typeof Image === 'undefined') return;
    const img = new Image();
    img.onload = () => remoteAvatars.set(peerId, img);
    img.src = dataUrl;
  }

  function getMyProfile() {
    const hId = Account.activeHeroId || 'kael';
    const hd = Account.heroes[hId];
    const st = hd ? (hd.stats || Account.computeHeroStats(hId)) : { cp: 100, weaponType: 'Kiếm Đơn' };
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    return {
      n: localName || getHeroDef(hId).name,
      h: hId,
      lv: hd ? hd.level : 1,
      cp: st.cp || 100,
      wt: st.weaponType || 'Kiếm Đơn',
      wr: wep ? wep.rarity : 0,
      ws: wep ? (wep.customSprite || '') : '',
      av: getLocalAvatarCompressed()
    };
  }

  /* ==================== CREATE ROOM (HOST) ==================== */
  async function createRoom(playerName) {
    await ensurePeerJS();
    disconnect(true);
    localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
    roomCode = SyncProtocol.generateRoomCode();
    const peerId = SyncProtocol.roomCodeToPeerId(roomCode);

    return new Promise((res, rej) => {
      peer = new window.Peer(peerId, { config: ICE_CONFIG, debug: 0 });
      peer.on('open', id => {
        role = 'host';
        localId = id;
        started = false;
        pingMs = 0;
        const prof = getMyProfile();
        lobbyRoster = [{ id, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, av: prof.av }];
        startPingLoop();
        UI.toast(`🌐 Đã tạo phòng ${roomCode}! Chia sẻ mã hoặc Link mời bạn bè.`, 'text-emerald-300');
        if (UI.currentModal === 'coop') UI.renderCoopModal();
        res(roomCode);
      });
      peer.on('connection', conn => handleIncomingClient(conn));
      peer.on('error', err => {
        UI.toast(`⚠️ Lỗi mạng Co-op: ${err.type || err.message}`, 'text-rose-400');
        rej(err);
      });
    });
  }

  function handleIncomingClient(conn) {
    conn.on('open', () => {
      if (peers.size >= SyncProtocol.MAX_PLAYERS - 1) {
        conn.send({ t: 'ERR', msg: 'Phòng đã đầy (tối đa 4 người)!' });
        setTimeout(() => conn.close(), 200);
        return;
      }
      peers.set(conn.peer, {
        conn, id: conn.peer, name: 'Đấu Sĩ', heroId: 'kael', lv: 1, cp: 100,
        ready: false, avatarUrl: null,
        input: { mx: 0, my: 0, a: 0, atk: 0, q: 0, e: 0, r: 0, d: 0, f: 0 },
        entity: null
      });
    });
    conn.on('data', msg => onHostReceive(conn.peer, msg));
    conn.on('close', () => handleClientLeft(conn.peer));
    conn.on('error', () => handleClientLeft(conn.peer));
  }

  function handleClientLeft(pid) {
    const p = peers.get(pid);
    if (!p) return;
    peers.delete(pid);
    remoteAvatars.delete(pid);
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.delete(pid);
    UI.toast(`👋 ${p.name} đã rời phòng! Độ khó quái đã tự cân bằng lại.`, 'text-amber-300');
    broadcastLobby();
    if (UI.currentModal === 'coop') UI.renderCoopModal();
  }

  function onHostReceive(pid, msg) {
    if (!msg || typeof msg !== 'object') return;
    const p = peers.get(pid);
    if (!p) return;

    if (msg.t === 'H') { // HELLO
      p.name = msg.n || 'Đấu Sĩ';
      p.heroId = msg.h || 'kael';
      p.lv = msg.lv || 1;
      p.cp = msg.cp || 100;
      p.weaponType = msg.wt || 'Kiếm Đơn';
      p.weaponRarity = msg.wr || 0;
      p.weaponSprite = msg.ws || '';
      p.avatarUrl = msg.av || null;
      if (p.avatarUrl) registerRemoteAvatar(pid, p.avatarUrl);
      UI.toast(`🎉 ${p.name} (${getHeroDef(p.heroId).name}) đã vào phòng!`, 'text-sky-300');
      if (started && typeof Game !== 'undefined') {
        Game.spawnCoopClientHero(p);
        p.conn.send({ t: 'S', m: Game.currentMap.id });
      }
      broadcastLobby();
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'R') { // READY / HERO CHANGE
      p.ready = !!msg.r;
      if (msg.h) p.heroId = msg.h;
      if (msg.lv) p.lv = msg.lv;
      if (msg.av) { p.avatarUrl = msg.av; registerRemoteAvatar(pid, msg.av); }
      broadcastLobby();
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'I') { // CLIENT INPUT
      p.input = {
        mx: (msg.mx || 0) / 100, my: (msg.my || 0) / 100, a: (msg.a || 0) / 100,
        atk: !!msg.atk, q: !!msg.q, e: !!msg.e, r: !!msg.r, d: !!msg.d, f: !!msg.f,
        cx: msg.cx || 0, cy: msg.cy || 0
      };
    } else if (msg.t === 'C') { // CHAT / QUICK PING
      showChatBubble(pid, msg.msg);
      broadcast({ t: 'C', id: pid, n: p.name, msg: msg.msg });
    } else if (msg.t === 'P') { // PING
      p.conn.send({ t: 'Q', ts: msg.ts });
    }
  }

  function broadcast(pkt) {
    for (const p of peers.values()) {
      try { if (p.conn && p.conn.open) p.conn.send(pkt); } catch (e) {}
    }
  }

  function broadcastLobby() {
    if (!isHost()) return;
    const prof = getMyProfile();
    lobbyRoster = [{ id: localId, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, av: prof.av }];
    for (const p of peers.values()) {
      lobbyRoster.push({ id: p.id, n: p.name, h: p.heroId, lv: p.lv, r: p.ready, host: false, av: p.avatarUrl });
    }
    broadcast({ t: 'L', rc: roomCode, st: started, m: (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0, p: lobbyRoster });
  }

  function hostStartGame() {
    if (!isHost()) return;
    started = true;
    Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
    Account.checkAchievements();
    const targetMap = (typeof Game !== 'undefined' && Game.state === 'PLAYING') ? Game.currentMap.id : 0;
    if (typeof Game !== 'undefined') {
      if (Game.state !== 'PLAYING') Game.enterBattle(Account.activeHeroId);
      Game.coopPlayers.clear();
      for (const p of peers.values()) Game.spawnCoopClientHero(p);
    }
    broadcastLobby();
    broadcast({ t: 'S', m: targetMap });
    if (UI.currentModal === 'coop') UI.closeModal();
  }

  /* ==================== JOIN ROOM (CLIENT) ==================== */
  async function joinRoom(codeInput, playerName) {
    await ensurePeerJS();
    disconnect(true);
    localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
    roomCode = String(codeInput || '').trim().toUpperCase();
    if (!roomCode.startsWith('AETH-') && roomCode.length === 4) roomCode = 'AETH-' + roomCode;
    const targetPeerId = SyncProtocol.roomCodeToPeerId(roomCode);

    return new Promise((res, rej) => {
      peer = new window.Peer(undefined, { config: ICE_CONFIG, debug: 0 });
      peer.on('open', myId => {
        localId = myId;
        const conn = peer.connect(targetPeerId, { reliable: true });
        hostConn = conn;
        conn.on('open', () => {
          role = 'client';
          started = false;
          const prof = getMyProfile();
          conn.send({ t: 'H', ...prof });
          startPingLoop();
          UI.toast(`🌐 Đã kết nối vào phòng ${roomCode}!`, 'text-emerald-300');
          if (UI.currentModal === 'coop') UI.renderCoopModal();
          res(roomCode);
        });
        conn.on('data', msg => onClientReceive(msg));
        conn.on('close', () => handleHostDisconnected());
        conn.on('error', () => handleHostDisconnected());
      });
      peer.on('error', err => {
        UI.toast(`❌ Không thể vào phòng ${roomCode}: ${err.type || err.message}`, 'text-rose-400');
        rej(err);
      });
    });
  }

  function onClientReceive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ERR') {
      UI.toast(`❌ ${msg.msg}`, 'text-rose-400');
      disconnect(true);
    } else if (msg.t === 'L') {
      roomCode = msg.rc || roomCode;
      lobbyRoster = msg.p || [];
      for (const rp of lobbyRoster) if (rp.av && rp.id !== localId) registerRemoteAvatar(rp.id, rp.av);
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'S') {
      started = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
      Account.currentMapId = msg.m || 0;
      if (UI.currentModal === 'coop') UI.closeModal();
      if (typeof Game !== 'undefined') Game.enterBattle(Account.activeHeroId);
    } else if (msg.t === 'M') {
      if (typeof Game !== 'undefined') Game.teleportToMap(msg.m, true);
    } else if (msg.t === 'N') {
      NetInterpolator.applySnapshot(msg, localId);
      if (typeof Game !== 'undefined' && Game.state === 'PLAYING') {
        if (Game.currentMap && Game.currentMap.id !== msg.m && !Game.transitioning) {
          Game.loadMapInstance(msg.m, true);
        }
      }
    } else if (msg.t === 'O') {
      // Personal Smart Loot! Generated locally for this Client's own hero class & saved to own Account!
      const hd = Account.heroes[Account.activeHeroId];
      Account.gold += msg.g || 0;
      Account.essence += msg.es || 0;
      if (typeof Game !== 'undefined' && Game.gainExp) Game.gainExp(hd, msg.exp || 0);
      if (msg.drop && Account.bag.length < 60) {
        const it = LootSys.generate(msg.lv || hd.level, null, msg.isBoss ? 3 : msg.isElite ? 1 : 0, (Account.worldTier - 1) * 28 + 25, null, Account.activeHeroId);
        Account.bag.push(it);
        if (typeof Pools !== 'undefined') Pools.spawnFloat(Game.p ? Game.p.x : 0, (Game.p ? Game.p.y : 0) - 36, `+ ${it.name}`, RARITIES[it.rarity].color, 15, 1.0, false);
        SFX.play('loot', it.rarity);
      }
      Account.save(false);
    } else if (msg.t === 'B') {
      // Team Heal / Shield Synergy!
      if (typeof Game !== 'undefined' && Game.p) {
        if (msg.hp) Game.healPlayer(msg.hp);
        if (msg.sh) Game.p.shield = Math.min(Account.heroes[Game.p.id].stats.maxHp, Game.p.shield + msg.sh);
        UI.toast(`✨ ${msg.by} hỗ trợ hồi phục / tạo khiên cho cả đội!`, 'text-sky-300');
      }
    } else if (msg.t === 'C') {
      showChatBubble(msg.id, msg.msg);
      UI.toast(`💬 ${msg.n}: ${msg.msg}`, 'text-amber-200');
    } else if (msg.t === 'Q') {
      pingMs = Math.max(1, Date.now() - msg.ts);
    }
  }

  /** Safe Host Crash/Exit Handling: preserve 100% loot/gold/EXP and return safely to Solo Hub */
  function handleHostDisconnected() {
    if (!isClient()) return;
    Account.save(false);
    disconnect(true);
    UI.toast('⚠️ Chủ phòng đã thoát! Đã tự động lưu toàn bộ đồ vừa nhặt & đưa bạn về Thánh Địa Solo an toàn.', 'text-amber-300');
    if (typeof Game !== 'undefined' && Game.state === 'PLAYING') {
      Game.loadMapInstance(0, true);
    }
  }

  function clientSetReady(readyBool) {
    if (!isClient() || !hostConn || !hostConn.open) return;
    const prof = getMyProfile();
    hostConn.send({ t: 'R', r: !!readyBool, h: prof.h, lv: prof.lv, av: prof.av });
  }

  function queueClientAction(key) {
    if (isClient()) pendingClientActions[key] = 1;
  }

  function sendChat(msgText) {
    const clean = String(msgText || '').trim().slice(0, 64);
    if (!clean) return;
    showChatBubble(localId, clean);
    if (isHost()) {
      broadcast({ t: 'C', id: localId, n: localName, msg: clean });
    } else if (isClient() && hostConn && hostConn.open) {
      hostConn.send({ t: 'C', msg: clean });
    }
  }

  function showChatBubble(peerId, text) {
    chatBubbles.set(peerId, { text, timer: 4.0 });
  }

  function emitPersonalLoot(enemy, exp, gold, ess, dropItem) {
    if (!isHost()) return;
    broadcast({
      t: 'O', lv: enemy.level, isBoss: !!enemy.isBoss, isElite: !!enemy.isElite,
      exp, g: gold, es: ess, drop: !!dropItem
    });
  }

  function emitTeamBuff(hpAmt, shieldAmt, casterName) {
    if (!isHost()) return;
    broadcast({ t: 'B', hp: Math.round(hpAmt || 0), sh: Math.round(shieldAmt || 0), by: casterName });
  }

  function emitMapChange(mapId) {
    if (!isHost()) return;
    broadcast({ t: 'M', m: mapId });
  }

  function startPingLoop() {
    if (pingTimer) clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (isClient() && hostConn && hostConn.open) {
        hostConn.send({ t: 'P', ts: Date.now() });
      }
    }, 2000);
  }

  /** Called every frame by Game.updateCombat */
  function tick(dt, game) {
    for (const [id, b] of chatBubbles.entries()) {
      b.timer -= dt;
      if (b.timer <= 0) chatBubbles.delete(id);
    }

    if (isHost() && started) {
      snapAccum += dt * 1000;
      if (snapAccum >= SyncProtocol.SNAP_INTERVAL_MS) {
        snapAccum = 0;
        const playersList = game.collectHostPlayersForSnap();
        const snap = SyncProtocol.encodeSnapshot({
          mapId: game.currentMap.id,
          players: playersList,
          enemies: game.enemies,
          summons: game.summons,
          projs: game.projs,
          eProjs: game.eProjs,
          telegraphs: game.telegraphs,
          monolith: game.monolith,
          activeEvent: game.activeEvent,
          portalVote: game.portalVote
        });
        broadcast(snap);
      }
    } else if (isClient() && started && hostConn && hostConn.open) {
      NetInterpolator.update(dt);
      if (game.p) NetInterpolator.reconcileLocal(game.p, localId, dt);
      inputAccum += dt * 1000;
      if (inputAccum >= 40) {
        inputAccum = 0;
        let mx = Input.joyX, my = Input.joyY;
        if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
        if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
        if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
        if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
        const pkt = SyncProtocol.encodeInput({
          mx, my, a: game.getAim(),
          atk: Input.atk || Input.keys['j'] || game.autoAtk,
          q: pendingClientActions.q, e: pendingClientActions.e, r: pendingClientActions.r,
          d: pendingClientActions.d, f: Input.keys['f'] || pendingClientActions.f,
          cx: game.p ? game.p.x : 0, cy: game.p ? game.p.y : 0
        });
        pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };
        hostConn.send(pkt);
      }
    }
  }

  function disconnect(silent = false) {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    for (const p of peers.values()) try { p.conn.close(); } catch (e) {}
    peers.clear();
    if (hostConn) { try { hostConn.close(); } catch (e) {} hostConn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    role = 'solo'; roomCode = ''; started = false; lobbyRoster = []; pingMs = 0;
    remoteAvatars.clear(); chatBubbles.clear();
    NetInterpolator.reset();
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.clear();
    if (!silent && typeof UI !== 'undefined') UI.toast('🔌 Đã thoát phòng Co-op, trở về chế độ Chơi Đơn (Solo).', 'text-slate-300');
  }

  function getInviteLink() {
    if (!roomCode || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  }

  function getAutoJoinRoomFromURL() {
    if (typeof window === 'undefined') return null;
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('room');
    } catch (e) { return null; }
  }

  return {
    isCoop, isHost, isClient,
    createRoom, joinRoom, hostStartGame, clientSetReady, disconnect,
    tick, sendChat, showChatBubble, queueClientAction,
    emitPersonalLoot, emitTeamBuff, emitMapChange,
    getInviteLink, getAutoJoinRoomFromURL,
    getRole: () => role,
    getRoomCode: () => roomCode,
    getLocalId: () => localId,
    getLocalName: () => localName,
    getPing: () => pingMs,
    getPeers: () => peers,
    getLobbyRoster: () => lobbyRoster,
    getRemoteAvatars: () => remoteAvatars,
    getChatBubbles: () => chatBubbles,
    isStarted: () => started
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetMgr;
}
