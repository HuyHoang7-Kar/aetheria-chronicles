/* ============================================================================
   PEERJS CO-OP NETWORK MANAGER (2–4 PLAYERS, HOST-AUTHORITATIVE, ZERO BACKEND)
   - Lazy-loads PeerJS only when entering Co-op (Solo remains 100% offline!).
   - Uses public Google STUN servers for WebRTC NAT traversal.
   - Handles Lobby, Custom 128x128 WebP Avatar sync, 22Hz Snapshots, 2s Ping,
     Personal Smart Loot, Chat/Quick Pings, Portal Ready Vote & Safe Disconnects.
   ============================================================================ */
const NetMgr = (() => {
  const PEERJS_CDNS = [
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
  ];
  const ICE_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:openrelay.metered.ca:80' },
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      },
      {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ]
  };

  let peer = null;
  let role = 'solo'; // 'solo' | 'host' | 'client'
  let roomCode = '';
  let localId = 'local';
  let localName = 'Đấu Sĩ';
  let started = false;
  let connecting = false;
  let statusMsg = '';
  let statusErr = false;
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
  let helloRetryTimer = null;
  let pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };

  function isCoop() { return role === 'host' || role === 'client'; }
  function isHost() { return role === 'host'; }
  function isClient() { return role === 'client'; }

  function setStatus(msg, isError = false) {
    statusMsg = msg || '';
    statusErr = !!isError;
    if (typeof document !== 'undefined') {
      const el = document.getElementById('coopStatusBanner');
      if (el) {
        el.textContent = statusMsg;
        el.className = statusMsg
          ? `p-2.5 rounded-xl border text-xs font-extrabold ${statusErr ? 'bg-rose-950/90 border-rose-500 text-rose-200' : 'bg-cyan-950/80 border-cyan-400 text-cyan-200'}`
          : 'hidden';
      }
    }
  }

  function loadScriptWithTimeout(url, timeoutMs = 6500) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        s.remove();
        rej(new Error('Timeout: ' + url));
      }, timeoutMs);
      s.src = url;
      s.async = true;
      s.onload = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        res();
      };
      s.onerror = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        s.remove();
        rej(new Error('Failed: ' + url));
      };
      document.head.appendChild(s);
    });
  }

  /** Lazy-load PeerJS library with multi-CDN fallback */
  async function ensurePeerJS() {
    if (typeof window !== 'undefined' && typeof window.Peer === 'function') return;
    if (typeof document === 'undefined') throw new Error('No DOM');
    setStatus('⏳ Đang tải mô-đun mạng PeerJS WebRTC...', false);
    for (const url of PEERJS_CDNS) {
      try {
        await loadScriptWithTimeout(url, 6500);
        if (typeof window.Peer === 'function') return;
      } catch (e) {}
    }
    throw new Error('Không thể tải thư viện PeerJS! Hãy kiểm tra kết nối Internet (Co-op cần mở qua mạng/GitHub Pages).');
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
    if (connecting) return;
    connecting = true;
    try {
      await ensurePeerJS();
      disconnect(true);
      localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
      roomCode = SyncProtocol.generateRoomCode();
      const peerId = SyncProtocol.roomCodeToPeerId(roomCode);
      setStatus(`⏳ Đang đăng ký phòng ${roomCode} lên máy chủ tín hiệu...`, false);

      return await new Promise((res, rej) => {
        let settled = false;
        const timeout = setTimeout(() => {
          if (settled) return;
          settled = true;
          connecting = false;
          disconnect(true);
          const msg = 'Quá thời gian kết nối máy chủ tín hiệu (12s)! Hãy thử bấm Tạo Phòng lại.';
          setStatus(`❌ ${msg}`, true);
          UI.toast(`⚠️ ${msg}`, 'text-rose-400');
          rej(new Error(msg));
        }, 12000);

        peer = new window.Peer(peerId, { config: ICE_CONFIG, debug: 0 });
        peer.on('open', id => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          connecting = false;
          role = 'host';
          localId = id;
          started = false;
          pingMs = 0;
          const prof = getMyProfile();
          lobbyRoster = [{ id, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, av: prof.av }];
          startPingLoop();
          setStatus(`✅ Phòng ${roomCode} đã sẵn sàng! Gửi mã hoặc Link mời bạn bè, hoặc bấm Bắt Đầu ngay.`, false);
          UI.toast(`🌐 Đã tạo phòng ${roomCode}! Chia sẻ mã hoặc Link mời bạn bè.`, 'text-emerald-300');
          if (UI.currentModal === 'coop') UI.renderCoopModal();
          res(roomCode);
        });
        peer.on('connection', conn => handleIncomingClient(conn));
        peer.on('error', err => {
          clearTimeout(timeout);
          connecting = false;
          const reason = err && err.type === 'unavailable-id'
            ? 'Mã phòng trùng ngẫu nhiên, hãy bấm Tạo Phòng lại!'
            : (err.type || err.message || 'Không xác định');
          setStatus(`❌ Lỗi mạng Co-op: ${reason}`, true);
          UI.toast(`⚠️ Lỗi mạng Co-op: ${reason}`, 'text-rose-400');
          if (!settled) { settled = true; rej(err); }
        });
      });
    } catch (err) {
      connecting = false;
      setStatus(`❌ ${err.message || 'Không thể khởi tạo Co-op'}`, true);
      UI.toast(`❌ ${err.message || 'Không thể khởi tạo Co-op'}`, 'text-rose-400');
      throw err;
    }
  }

  function handleIncomingClient(conn) {
    if (peers.size >= SyncProtocol.MAX_PLAYERS - 1) {
      const rejectFull = () => {
        try { conn.send({ t: 'ERR', msg: 'Phòng đã đầy (tối đa 4 người)!' }); } catch (e) {}
        setTimeout(() => { try { conn.close(); } catch (e) {} }, 200);
      };
      if (conn.open) rejectFull();
      else conn.on('open', rejectFull);
      return;
    }

    // Register immediately BEFORE data/open events to prevent PeerJS race condition dropping HELLO packet!
    peers.set(conn.peer, {
      conn, id: conn.peer, name: 'Đấu Sĩ', heroId: 'kael', lv: 1, cp: 100,
      ready: false, avatarUrl: null, welcomed: false,
      input: { mx: 0, my: 0, a: 0, atk: 0, q: 0, e: 0, r: 0, d: 0, f: 0 },
      entity: null
    });

    const sendWelcome = () => {
      const p = peers.get(conn.peer);
      if (!p || p.welcomed) return;
      p.welcomed = true;
      try { conn.send({ t: 'W', rc: roomCode }); } catch (e) {}
      broadcastLobby();
    };

    conn.on('data', msg => onHostReceive(conn.peer, msg));
    conn.on('open', sendWelcome);
    if (conn.open) sendWelcome();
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

  function closeCoopModalSafely() {
    if (typeof document !== 'undefined') {
      const bd = document.getElementById('modalBackdrop');
      if (bd) bd.classList.add('hidden');
    }
    if (typeof UI !== 'undefined' && UI.currentModal === 'coop') {
      UI.currentModal = null;
    }
  }

  function hostStartGame() {
    if (!isHost()) return;
    started = true;
    Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
    Account.checkAchievements();

    // IMPORTANT: Close modal BEFORE entering battle so UI.closeModal() never resets Game.state back to 'SELECT'!
    const wasPlaying = (typeof Game !== 'undefined') && (Game.state === 'PLAYING' || (Game.state === 'MODAL' && Game.prevStateBeforeModal === 'PLAYING'));
    closeCoopModalSafely();

    let targetMap = 0;
    if (typeof Game !== 'undefined') {
      if (!wasPlaying || !Game.p) {
        Account.currentMapId = Account.currentMapId || 0;
        Game.enterBattle(Account.activeHeroId);
      } else {
        Game.state = 'PLAYING';
      }
      targetMap = Game.currentMap ? Game.currentMap.id : 0;
      Game.coopPlayers.clear();
      for (const p of peers.values()) Game.spawnCoopClientHero(p);
      if (typeof UI !== 'undefined') UI.syncHeroHUD();
    }
    broadcastLobby();
    broadcast({ t: 'S', m: targetMap });
    UI.toast(`⚔️ Đã bắt đầu phiên Co-op (${peers.size + 1}/4 người)! Bạn bè vẫn có thể dùng mã ${roomCode} để vào tiếp!`, 'text-emerald-300');
  }

  /* ==================== JOIN ROOM (CLIENT) ==================== */
  async function joinRoom(codeInput, playerName) {
    if (connecting) return;
    connecting = true;
    try {
      await ensurePeerJS();
      disconnect(true);
      localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
      roomCode = String(codeInput || '').trim().toUpperCase().replace(/\s+/g, '');
      // Support pasting full invite URL or raw 4-char / AETH-XXXX code!
      if (roomCode.includes('ROOM=')) {
        const m = roomCode.match(/ROOM=([A-Z0-9-]+)/);
        if (m && m[1]) roomCode = m[1];
      }
      if (!roomCode.startsWith('AETH-') && roomCode.length === 4) roomCode = 'AETH-' + roomCode;
      const targetPeerId = SyncProtocol.roomCodeToPeerId(roomCode);
      setStatus(`⏳ Đang kết nối tới phòng ${roomCode}...`, false);

      return await new Promise((res, rej) => {
        let settled = false;
        const timeout = setTimeout(() => {
          if (settled) return;
          settled = true;
          connecting = false;
          disconnect(true);
          const msg = `Không tìm thấy phòng ${roomCode} hoặc mạng bị tường lửa chặn (quá 12s). Hãy kiểm tra lại mã phòng với Chủ phòng!`;
          setStatus(`❌ ${msg}`, true);
          UI.toast(`❌ Không kết nối được phòng ${roomCode}!`, 'text-rose-400');
          rej(new Error(msg));
        }, 12000);

        peer = new window.Peer(undefined, { config: ICE_CONFIG, debug: 0 });
        peer.on('open', myId => {
          localId = myId;
          const conn = peer.connect(targetPeerId, { reliable: true, serialization: 'json' });
          hostConn = conn;

          const onConnected = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            connecting = false;
            role = 'client';
            started = false;
            const prof = getMyProfile();
            try { conn.send({ t: 'H', ...prof }); } catch (e) {}
            // 2-way handshake retry until Host sends Lobby ('L') or Start ('S')
            if (helloRetryTimer) clearInterval(helloRetryTimer);
            helloRetryTimer = setInterval(() => {
              if (!isClient() || !hostConn || !hostConn.open || lobbyRoster.length > 0 || started) {
                clearInterval(helloRetryTimer);
                helloRetryTimer = null;
                return;
              }
              try { hostConn.send({ t: 'H', ...getMyProfile() }); } catch (e) {}
            }, 1200);
            startPingLoop();
            setStatus(`✅ Đã kết nối vào phòng ${roomCode}! Chờ Chủ phòng bắt đầu...`, false);
            UI.toast(`🌐 Đã kết nối vào phòng ${roomCode}!`, 'text-emerald-300');
            if (UI.currentModal === 'coop') UI.renderCoopModal();
            res(roomCode);
          };

          conn.on('open', onConnected);
          if (conn.open) onConnected();
          conn.on('data', msg => onClientReceive(msg));
          conn.on('close', () => handleHostDisconnected());
          conn.on('error', () => handleHostDisconnected());
        });
        peer.on('error', err => {
          clearTimeout(timeout);
          connecting = false;
          const reason = err && err.type === 'peer-unavailable'
            ? `Phòng ${roomCode} không tồn tại hoặc Chủ phòng đã đóng phòng!`
            : (err.type || err.message || 'Lỗi kết nối');
          setStatus(`❌ ${reason}`, true);
          UI.toast(`❌ ${reason}`, 'text-rose-400');
          disconnect(true);
          setStatus(`❌ ${reason}`, true);
          if (!settled) { settled = true; rej(err); }
        });
      });
    } catch (err) {
      connecting = false;
      setStatus(`❌ ${err.message || 'Không thể vào phòng'}`, true);
      throw err;
    }
  }

  function onClientReceive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'ERR') {
      UI.toast(`❌ ${msg.msg}`, 'text-rose-400');
      disconnect(true);
      setStatus(`❌ ${msg.msg}`, true);
    } else if (msg.t === 'W') {
      if (hostConn && hostConn.open && lobbyRoster.length === 0) {
        try { hostConn.send({ t: 'H', ...getMyProfile() }); } catch (e) {}
      }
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
      // Close modal BEFORE enterBattle so Game.state stays 'PLAYING'!
      closeCoopModalSafely();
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
          bossCooldown: game.mapBossCooldowns ? (game.mapBossCooldowns[game.currentMap.id] || 0) : 0,
          riftState: game.riftState,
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
    if (helloRetryTimer) { clearInterval(helloRetryTimer); helloRetryTimer = null; }
    connecting = false;
    for (const p of peers.values()) try { p.conn.close(); } catch (e) {}
    peers.clear();
    if (hostConn) { try { hostConn.close(); } catch (e) {} hostConn = null; }
    if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
    role = 'solo'; roomCode = ''; started = false; lobbyRoster = []; pingMs = 0;
    remoteAvatars.clear(); chatBubbles.clear();
    NetInterpolator.reset();
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.clear();
    if (!silent) {
      setStatus('', false);
      if (typeof UI !== 'undefined') UI.toast('🔌 Đã thoát phòng Co-op, trở về chế độ Chơi Đơn (Solo).', 'text-slate-300');
    }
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
    getStatus: () => ({ msg: statusMsg, err: statusErr }),
    isStarted: () => started
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetMgr;
}
