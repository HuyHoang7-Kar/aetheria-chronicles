/* ============================================================================
   CO-OP NETWORK MANAGER v7.0 — 20Hz COMPACT SNAPSHOTS + RELIABLE INSTANT EVENTS
   - Hybrid Transport: Pure-JS MQTT 3.1.1 over WSS (EMQX/HiveMQ/Mosquitto) + <1ms BroadcastChannel
     + Multi-STUN ICE Config (Google STUN 0–4 & Cloudflare STUN) for optional PeerJS WebRTC
   - Strict CHANGE_MAP (mapId + seed) <-> MAP_READY handshake
   - 1.5s Heartbeat (Ping/Pong), 8s Stale Peer / Host Drop Protection
   - Real-time Bandwidth (bytes/sec), Ping (ms), FPS & Traffic Light Diagnostics
   - 100% Dormant in Solo Mode (0 network calls, 0 timers)
   ============================================================================ */
const NetMgr = (() => {
  // Multi-STUN configuration (Google STUN 0–4 + Cloudflare STUN) for PeerJS / WebRTC compatibility
  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];
  const PEERJS_CONFIG = { debug: 0, config: { iceServers: ICE_SERVERS } };

  const BROKERS = [
    { prefix: 'AETH-', name: 'EMQX WSS',      url: 'wss://broker.emqx.io:8084/mqtt' },
    { prefix: 'AET2-', name: 'HiveMQ WSS',    url: 'wss://broker.hivemq.com:8884/mqtt' },
    { prefix: 'AET3-', name: 'Mosquitto WSS', url: 'wss://test.mosquitto.org:8081' }
  ];
  const LOCAL_BC_NAME = 'aetheria_coop_local_v70';
  const SNAP_INTERVAL_MS = 50;   // Exact 20Hz State Snapshots
  const INPUT_INTERVAL_MS = 40;  // 25Hz Client Input (+ immediate flush on key change!)
  const HEARTBEAT_MS = 1500;     // 1.5s Heartbeat Ping/Pong
  const STALE_TIMEOUT_MS = 8000; // 8s Timeout Cleanup

  /* ==================== TINY PURE-JS MQTT 3.1.1 OVER WEBSOCKET ==================== */
  const _te = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const _td = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

  function strToUtf8(str) {
    if (_te) return _te.encode(str);
    const enc = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(enc.length);
    for (let i = 0; i < enc.length; i++) arr[i] = enc.charCodeAt(i);
    return arr;
  }

  function utf8ToStr(bytes) {
    if (_td) return _td.decode(bytes);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function encodeVarLen(len) {
    const out = [];
    do {
      let b = len % 128;
      len = Math.floor(len / 128);
      if (len > 0) b |= 128;
      out.push(b);
    } while (len > 0);
    return out;
  }

  function encodeMqttStr(str) {
    const b = strToUtf8(str);
    const out = new Uint8Array(2 + b.length);
    out[0] = (b.length >> 8) & 0xff;
    out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }

  function buildPacket(headerByte, bodyBytes) {
    const vl = encodeVarLen(bodyBytes.length);
    const pkt = new Uint8Array(1 + vl.length + bodyBytes.length);
    pkt[0] = headerByte;
    for (let i = 0; i < vl.length; i++) pkt[1 + i] = vl[i];
    pkt.set(bodyBytes, 1 + vl.length);
    return pkt;
  }

  function buildConnectPacket(clientId) {
    const cid = encodeMqttStr(clientId);
    const varHdr = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 0x3c]);
    const body = new Uint8Array(varHdr.length + cid.length);
    body.set(varHdr, 0);
    body.set(cid, varHdr.length);
    return buildPacket(0x10, body);
  }

  function buildSubscribePacket(packetId, topic) {
    const t = encodeMqttStr(topic);
    const body = new Uint8Array(2 + t.length + 1);
    body[0] = (packetId >> 8) & 0xff;
    body[1] = packetId & 0xff;
    body.set(t, 2);
    body[2 + t.length] = 0x00;
    return buildPacket(0x82, body);
  }

  function buildPublishPacket(topic, payloadStr) {
    const t = encodeMqttStr(topic);
    const p = strToUtf8(payloadStr);
    const body = new Uint8Array(t.length + p.length);
    body.set(t, 0);
    body.set(p, t.length);
    return buildPacket(0x30, body);
  }

  class MiniMqttClient {
    constructor(url, clientId) {
      this.url = url;
      this.clientId = clientId;
      this.ws = null;
      this.connected = false;
      this.closed = false;
      this.pktId = 1;
      this.rxBuf = new Uint8Array(0);
      this.keepAliveTimer = null;
      this.onMessage = null;
      this.onSuback = null;
      this.onClose = null;
    }

    connect(timeoutMs = 5500) {
      return new Promise((res, rej) => {
        if (typeof WebSocket === 'undefined') return rej(new Error('Trình duyệt không hỗ trợ WebSocket'));
        let settled = false;
        const done = (ok, val) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (ok) res(val);
          else { this.close(); rej(val); }
        };
        const timer = setTimeout(() => done(false, new Error('Quá giờ kết nối ' + this.url)), timeoutMs);

        try {
          this.ws = new WebSocket(this.url, ['mqtt']);
          this.ws.binaryType = 'arraybuffer';
        } catch (e) {
          return done(false, e);
        }

        this.ws.onopen = () => {
          try { this.ws.send(buildConnectPacket(this.clientId)); } catch (e) { done(false, e); }
        };

        this.ws.onmessage = ev => {
          const d = ev.data;
          let chunk = null;
          if (ArrayBuffer.isView(d)) chunk = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
          else if (d && typeof d.byteLength === 'number') chunk = new Uint8Array(d);
          if (!chunk || !chunk.length) return;

          const merged = new Uint8Array(this.rxBuf.length + chunk.length);
          merged.set(this.rxBuf, 0);
          merged.set(chunk, this.rxBuf.length);
          this.rxBuf = merged;

          while (this.rxBuf.length >= 2) {
            const type = this.rxBuf[0] >> 4;
            const flags = this.rxBuf[0] & 0x0f;
            let mult = 1, remLen = 0, idx = 1, completeLen = false;
            while (idx < this.rxBuf.length) {
              const b = this.rxBuf[idx++];
              remLen += (b & 0x7f) * mult;
              if ((b & 0x80) === 0) { completeLen = true; break; }
              mult *= 128;
              if (idx > 5) { this.rxBuf = new Uint8Array(0); return; }
            }
            if (!completeLen || this.rxBuf.length < idx + remLen) break;

            const payload = this.rxBuf.subarray(idx, idx + remLen);
            this.rxBuf = this.rxBuf.slice(idx + remLen);

            if (type === 2) { // CONNACK
              if (payload.length >= 2 && payload[1] === 0) {
                this.connected = true;
                this.keepAliveTimer = setInterval(() => {
                  if (this.connected && this.ws && this.ws.readyState === 1) {
                    try { this.ws.send(new Uint8Array([0xc0, 0x00])); } catch (e) {}
                  }
                }, 25000);
                done(true, true);
              } else {
                done(false, new Error('Broker từ chối kết nối (CONNACK ' + (payload[1] ?? '?') + ')'));
              }
            } else if (type === 3) { // PUBLISH
              if (payload.length >= 2) {
                const tLen = (payload[0] << 8) | payload[1];
                const qos = (flags >> 1) & 0x03;
                const pStart = 2 + tLen + (qos > 0 ? 2 : 0);
                if (pStart <= payload.length && this.onMessage) {
                  const topic = utf8ToStr(payload.subarray(2, 2 + tLen));
                  const text = utf8ToStr(payload.subarray(pStart));
                  this.onMessage(topic, text);
                }
              }
            } else if (type === 9) { // SUBACK
              if (this.onSuback) this.onSuback();
            }
          }
        };

        this.ws.onerror = () => done(false, new Error('Lỗi WebSocket tới ' + this.url));
        this.ws.onclose = () => {
          const wasConnected = this.connected;
          this.connected = false;
          if (this.keepAliveTimer) { clearInterval(this.keepAliveTimer); this.keepAliveTimer = null; }
          if (!settled) done(false, new Error('Mất kết nối tới ' + this.url));
          else if (wasConnected && !this.closed && this.onClose) this.onClose();
        };
      });
    }

    subscribe(topic) {
      if (!this.connected || !this.ws || this.ws.readyState !== 1) return;
      try { this.ws.send(buildSubscribePacket(this.pktId++, topic)); } catch (e) {}
    }

    publish(topic, obj) {
      if (!this.connected || !this.ws || this.ws.readyState !== 1) return 0;
      const str = typeof obj === 'string' ? obj : JSON.stringify(obj);
      const pkt = buildPublishPacket(topic, str);
      try { this.ws.send(pkt); } catch (e) { return 0; }
      return pkt.length;
    }

    close() {
      this.closed = true;
      this.connected = false;
      if (this.keepAliveTimer) { clearInterval(this.keepAliveTimer); this.keepAliveTimer = null; }
      if (this.ws) {
        try { if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xe0, 0x00])); } catch (e) {}
        try { this.ws.close(); } catch (e) {}
        this.ws = null;
      }
    }
  }

  /* ==================== NETWORK MANAGER STATE ==================== */
  let mqttClient = null;
  let localBC = null;
  let transportLabel = '';
  let brokerIdx = 0;

  let role = 'solo'; // 'solo' | 'host' | 'client'
  let roomCode = '';
  let localId = 'local';
  let localName = 'Đấu Sĩ';
  let started = false;
  let connecting = false;
  let statusMsg = '';
  let statusErr = false;
  let pingMs = 0;

  // Host state: peerId -> peer profile + input + mapReady + ping
  const peers = new Map();
  let snapSeqCounter = 0;
  let pendingHostMapId = -1;
  let vfxHitBudget = 0;
  let vfxBudgetResetAt = 0;

  // Client state
  let lobbyRoster = [];
  let lastHostSeen = 0;
  let clientJoined = false;
  let coopCountedThisSession = false;
  let awaitingMapReady = false;
  let lastInputSig = '';

  const remoteAvatars = new Map(); // peerId -> HTMLImageElement (1-time cached, never resent!)
  const chatBubbles = new Map();   // peerId -> { text, timer }
  let snapAccum = 0;
  let inputAccum = 0;
  let pingTimer = null;
  let bgHostTimer = null;
  let helloRetryTimer = null;
  let pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };

  // Real-time Bandwidth & FPS Diagnostics
  let txBytesWindow = 0;
  let rxBytesWindow = 0;
  let pktCountWindow = 0;
  let diagWindowStart = Date.now();
  let lastTxBytesPerSec = 0;
  let lastRxBytesPerSec = 0;
  let lastPktsPerSec = 0;
  let measuredFps = 60;
  let fpsFrames = 0;
  let fpsWindowStart = Date.now();

  function isCoop() { return role === 'host' || role === 'client'; }
  function isHost() { return role === 'host'; }
  function isClient() { return role === 'client'; }

  function recordTx(bytes) {
    txBytesWindow += bytes;
    pktCountWindow++;
    rollDiagWindow();
  }

  function recordRx(bytes) {
    rxBytesWindow += bytes;
    rollDiagWindow();
  }

  function rollDiagWindow() {
    const now = Date.now();
    const dt = now - diagWindowStart;
    if (dt >= 1000) {
      lastTxBytesPerSec = Math.round(txBytesWindow * 1000 / dt);
      lastRxBytesPerSec = Math.round(rxBytesWindow * 1000 / dt);
      lastPktsPerSec = Math.round(pktCountWindow * 1000 / dt);
      txBytesWindow = 0; rxBytesWindow = 0; pktCountWindow = 0;
      diagWindowStart = now;
    }
  }

  function recordFrameForFps() {
    fpsFrames++;
    const now = Date.now();
    const dt = now - fpsWindowStart;
    if (dt >= 500) {
      measuredFps = Math.min(360, Math.max(1, Math.round(fpsFrames * 1000 / dt)));
      fpsFrames = 0;
      fpsWindowStart = now;
    }
  }

  function genLocalId() {
    return 'p_' + Math.random().toString(36).slice(2, 8) + '_' + (Date.now() % 10000);
  }

  function roomTopics(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    return {
      c2h: `aetheria/v70/${clean}/c2h`,
      h2c: `aetheria/v70/${clean}/h2c`
    };
  }

  function detectBrokerIndex(code) {
    const up = String(code || '').toUpperCase();
    for (let i = 0; i < BROKERS.length; i++) {
      if (up.startsWith(BROKERS[i].prefix)) return i;
    }
    return 0;
  }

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

  function getLocalAvatarCompressed() {
    if (typeof SpriteMgr === 'undefined' || typeof Account === 'undefined') return null;
    const hId = Account.activeHeroId;
    if (!SpriteMgr.customFlags[hId]) return null;
    return SyncProtocol.compressAvatarTo128WebP(SpriteMgr.sprites[hId]);
  }

  function registerRemoteAvatar(peerId, dataUrl) {
    if (!dataUrl || typeof Image === 'undefined') return;
    if (remoteAvatars.has(peerId)) return; // Already cached!
    const img = new Image();
    img.onload = () => remoteAvatars.set(peerId, img);
    img.src = dataUrl;
  }

  function getMyProfile(includeAvatar = false) {
    if (typeof Account !== 'undefined' && Account.isHeroUnlocked && !Account.isHeroUnlocked(Account.activeHeroId)) {
      Account.activeHeroId = 'kael';
    }
    const hId = Account.activeHeroId || 'kael';
    const hd = Account.heroes[hId];
    const st = hd ? (hd.stats || Account.computeHeroStats(hId)) : {
      cp: 100, maxHp: 220, maxMp: 120, mpRegen: 6.8, atk: 24, def: 10,
      crit: 14, critDmg: 170, spd: 215, atkSpd: 1.6, cdr: 0, lifesteal: 0,
      ranged: false, range: 174, weaponShape: 'wide_arc', weaponType: 'greatsword', sets: {}
    };
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    const out = {
      peerId: localId,
      n: localName || getHeroDef(hId).name,
      h: hId,
      heroId: hId,
      lv: hd ? hd.level : 1,
      cp: st.cp || 100,
      hp: Math.round(st.maxHp || 220),
      maxHp: Math.round(st.maxHp || 220),
      maxMp: Math.round(st.maxMp || 120),
      mpRegen: st.mpRegen || 6.8,
      atk: Math.round(st.atk || 24),
      def: Math.round(st.def || 10),
      critRate: st.crit ?? 14,
      critDmg: st.critDmg ?? 170,
      spd: Math.round(st.spd || 215),
      moveSpd: Math.round(st.spd || 215),
      as: Math.round((st.atkSpd || 1.6) * 100),
      atkSpd: st.atkSpd || 1.6,
      skillDmg: st.skillDmg || 0,
      wepThemePoison: st.wepThemePoison || 0,
      rpId: (wep && wep.redPassive) ? wep.redPassive.id : '',
      rpPow: (wep && wep.redPassive) ? (wep.redPassive.power || 1.0) : 1.0,
      cdr: st.cdr || 0,
      lifesteal: st.lifesteal || 0,
      rg: st.ranged ? 1 : 0,
      rng: Math.round(st.range || 95),
      sh: st.weaponShape || 'arc',
      wt: st.weaponType || 'greatsword',
      weaponType: st.weaponType || 'greatsword',
      weaponId: wep ? wep.uid : '',
      wr: wep ? wep.rarity : 0,
      ws: wep ? (wep.customSprite || '') : '',
      wu: wep ? (wep.uniqueEffect || '') : '',
      wepRune: wep ? (wep.socketRune || '') : '',
      weaponArmorPenPct: st.weaponArmorPenPct || 0,
      sets: st.sets || {},
      artFlags: st.artFlags || {},
      skillLevels: hd && hd.skillLevels ? { ...hd.skillLevels } : { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
      skillBranches: hd && hd.skillBranches ? { ...hd.skillBranches } : { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null }
    };
    // Avatar ONLY sent once on join/explicit sync, NEVER in snapshots or frequent broadcasts!
    if (includeAvatar) {
      const av = getLocalAvatarCompressed();
      if (av) out.av = av;
    }
    return out;
  }

  function openLocalBC(handler) {
    if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      localBC = new BroadcastChannel(LOCAL_BC_NAME);
      localBC.onmessage = ev => {
        const d = ev.data;
        if (!d || d._rc !== roomCode || d._from === localId) return;
        try { recordRx(JSON.stringify(d).length); } catch (e) {}
        handler(d, 'local');
      };
    } catch (e) {
      localBC = null;
    }
  }

  /** Send packet from Host -> all Clients (or specific Client via _to) */
  function hostSend(pkt, toId = null) {
    const msg = toId
      ? { ...pkt, _dir: 'h2c', _from: localId, _to: toId, _rc: roomCode }
      : { ...pkt, _dir: 'h2c', _from: localId, _rc: roomCode };
    let serializedLen = 0;
    if (localBC) {
      try { localBC.postMessage(msg); serializedLen = JSON.stringify(msg).length; } catch (e) {}
    }
    if (mqttClient && mqttClient.connected) {
      const needWss = pkt.t !== 'N' || [...peers.values()].some(p => p.via !== 'local');
      if (needWss) {
        const sent = mqttClient.publish(roomTopics(roomCode).h2c, msg);
        if (sent > 0) serializedLen = sent;
      }
    }
    if (serializedLen > 0) recordTx(serializedLen);
  }

  /** Send packet from Client -> Host */
  function clientSend(pkt) {
    const msg = { ...pkt, _dir: 'c2h', _from: localId, _rc: roomCode };
    let serializedLen = 0;
    if (transportLabel === 'local') {
      if (localBC) { try { localBC.postMessage(msg); serializedLen = JSON.stringify(msg).length; } catch (e) {} }
      if (serializedLen > 0) recordTx(serializedLen);
      return;
    }
    if (mqttClient && mqttClient.connected) {
      serializedLen = mqttClient.publish(roomTopics(roomCode).c2h, msg);
    } else if (localBC) {
      try { localBC.postMessage(msg); serializedLen = JSON.stringify(msg).length; } catch (e) {}
    }
    if (serializedLen > 0) recordTx(serializedLen);
  }

  /* ==================== CREATE ROOM (HOST) ==================== */
  async function createRoom(playerName) {
    if (connecting) return;
    connecting = true;
    try {
      disconnect(true);
      if (typeof Account !== 'undefined' && Account.isHeroUnlocked && !Account.isHeroUnlocked(Account.activeHeroId)) {
        Account.activeHeroId = 'kael';
      }
      localId = genLocalId();
      localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
      const suffix = SyncProtocol.generateRoomCode().replace(/^AETH-/, '');

      let connectedBroker = null;
      for (let i = 0; i < BROKERS.length; i++) {
        const br = BROKERS[i];
        setStatus(`⏳ Đang tạo phòng qua ${br.name}...`, false);
        const cli = new MiniMqttClient(br.url, localId);
        try {
          await cli.connect(5000);
          mqttClient = cli;
          brokerIdx = i;
          connectedBroker = br;
          break;
        } catch (e) {
          cli.close();
        }
      }

      roomCode = (connectedBroker ? connectedBroker.prefix : 'AETH-') + suffix;
      role = 'host';
      const alreadyInGame = (typeof Game !== 'undefined') && Game.p && (
        Game.state === 'PLAYING' ||
        (Game.state === 'MODAL' && Game.prevStateBeforeModal === 'PLAYING')
      );
      started = !!alreadyInGame;
      pingMs = 0;
      snapSeqCounter = 0;
      transportLabel = connectedBroker ? connectedBroker.name : 'local';

      const topics = roomTopics(roomCode);
      if (mqttClient && mqttClient.connected) {
        mqttClient.onMessage = (topic, text) => {
          if (topic !== topics.c2h) return;
          recordRx(text.length);
          let msg = null;
          try { msg = JSON.parse(text); } catch (e) { return; }
          try {
            if (msg && msg._from && msg._from !== localId) onHostReceive(msg._from, msg, 'wss');
          } catch (e) {
            if (typeof console !== 'undefined') console.warn('[Co-op Host recv err]', e);
          }
        };
        mqttClient.onClose = () => {
          if (isHost()) setStatus('⚠️ Kết nối WSS tạm ngắt — Đang giữ kênh cục bộ...', true);
        };
        mqttClient.subscribe(topics.c2h);
      }

      openLocalBC((msg, via) => {
        try {
          if (msg && msg._dir === 'c2h' && msg._from) onHostReceive(msg._from, msg, via);
        } catch (e) {
          if (typeof console !== 'undefined') console.warn('[Co-op Host BC err]', e);
        }
      });

      const prof = getMyProfile(false);
      lobbyRoster = [{ id: localId, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, ping: 0 }];
      NetInterpolator.applyRosterNames(lobbyRoster);
      startPingLoop();
      connecting = false;

      const modeDesc = connectedBroker
        ? `🌐 Trực tuyến qua ${connectedBroker.name} + 2 Tab cục bộ <1ms`
        : '⚡ Chế độ Cục bộ (2 tab cùng trình duyệt)';
      setStatus(`✅ Đã tạo phòng ${roomCode}! (${modeDesc})`, !connectedBroker);
      UI.toast(`🌐 Đã tạo phòng ${roomCode}! Chép Link mời gửi cho bạn bè.`, 'text-emerald-300');
      if (UI.currentModal === 'coop') UI.renderCoopModal();
      return roomCode;
    } catch (err) {
      connecting = false;
      const msg = (err && err.message) || 'Không thể tạo phòng Co-op!';
      setStatus(`❌ ${msg}`, true);
      UI.toast(`❌ ${msg}`, 'text-rose-400');
      throw err;
    }
  }

  function applyPeerProfileFields(p, msg) {
    if (msg.n) p.name = msg.n;
    const hId = msg.heroId || msg.h;
    if (hId) p.heroId = hId;
    if (msg.lv) p.lv = msg.lv;
    if (msg.cp) p.cp = msg.cp;
    if (msg.maxHp || msg.hp) p.maxHp = msg.maxHp || msg.hp;
    if (msg.maxMp) p.maxMp = msg.maxMp;
    if (msg.mpRegen !== undefined) p.mpRegen = msg.mpRegen;
    if (msg.atk !== undefined) p.atk = msg.atk;
    if (msg.def !== undefined) p.def = msg.def;
    if (msg.critRate !== undefined) p.critRate = msg.critRate;
    if (msg.critDmg !== undefined) p.critDmg = msg.critDmg;
    if (msg.moveSpd || msg.spd) p.spd = msg.moveSpd || msg.spd;
    if (msg.atkSpd !== undefined) p.atkSpd = msg.atkSpd;
    else if (msg.as) p.atkSpd = msg.as / 100;
    if (msg.skillDmg !== undefined) p.skillDmg = msg.skillDmg;
    if (msg.wepThemePoison !== undefined) p.wepThemePoison = msg.wepThemePoison;
    if (msg.rpId !== undefined) p.rpId = msg.rpId;
    if (msg.rpPow !== undefined) p.rpPow = msg.rpPow;
    if (msg.cdr !== undefined) p.cdr = msg.cdr;
    if (msg.lifesteal !== undefined) p.lifesteal = msg.lifesteal;
    if (msg.rg !== undefined) p.ranged = !!msg.rg;
    if (msg.rng) p.range = msg.rng;
    if (msg.sh) p.weaponShape = msg.sh;
    if (msg.weaponType || msg.wt) p.weaponType = msg.weaponType || msg.wt;
    if (msg.weaponId !== undefined) p.weaponId = msg.weaponId;
    if (msg.wr !== undefined) p.weaponRarity = msg.wr;
    if (msg.weaponRarity !== undefined) p.weaponRarity = msg.weaponRarity;
    if (msg.ws !== undefined) p.weaponSprite = msg.ws;
    if (msg.weaponSprite !== undefined) p.weaponSprite = msg.weaponSprite;
    if (msg.wu !== undefined) p.weaponUnique = msg.wu;
    if (msg.weaponUnique !== undefined) p.weaponUnique = msg.weaponUnique;
    if (msg.wepRune !== undefined) p.wepRune = msg.wepRune;
    if (msg.weaponArmorPenPct !== undefined) p.weaponArmorPenPct = msg.weaponArmorPenPct;
    if (msg.sets) p.sets = msg.sets;
    if (msg.artFlags) p.artFlags = msg.artFlags;
    if (msg.skillLevels) {
      p.skillLevels = {
        BASIC: clamp(Math.floor(msg.skillLevels.BASIC || 0), 0, 5),
        Q: clamp(Math.floor(msg.skillLevels.Q || 1), 1, 20),
        E: clamp(Math.floor(msg.skillLevels.E || 1), 1, 20),
        R: clamp(Math.floor(msg.skillLevels.R || 1), 1, 20),
        DASH: clamp(Math.floor(msg.skillLevels.DASH || 0), 0, 3)
      };
    }
    if (msg.skillBranches) p.skillBranches = { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null, ...msg.skillBranches };
    if (msg.av) {
      p.avatarUrl = msg.av;
      registerRemoteAvatar(p.id, msg.av);
      // Forward custom avatar ONCE to all other peers (never in snapshots!)
      hostSend({ t: 'AV', id: p.id, av: msg.av });
    }
  }

  function onHostReceive(pid, msg, via) {
    if (!isHost() || !msg || typeof msg !== 'object') return;
    if (msg.t === 'BYE') { handleClientLeft(pid); return; }

    const curMapId = (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0;
    const curSeed = (typeof Game !== 'undefined' && Game.mapSeed) ? Game.mapSeed : 1;
    const curFloor = (typeof Game !== 'undefined' && Game.currentFloor) ? Game.currentFloor : 1;

    let p = peers.get(pid);
    if (!p) {
      if (msg.t !== 'H') return;
      if (peers.size >= SyncProtocol.MAX_PLAYERS - 1) {
        hostSend({ t: 'ERR', msg: 'Phòng đã đầy (tối đa 4 người)!' }, pid);
        return;
      }
      p = {
        id: pid, peerId: pid, name: msg.n || 'Đấu Sĩ', heroId: msg.h || 'kael', lv: msg.lv || 1, cp: msg.cp || 100,
        maxHp: msg.hp || 220, maxMp: msg.maxMp || 120, mpRegen: msg.mpRegen || 6.8,
        atk: msg.atk || 24, def: msg.def || 10, critRate: msg.critRate ?? 14, critDmg: msg.critDmg ?? 170,
        spd: msg.spd || 215, atkSpd: msg.as ? msg.as / 100 : 1.7, cdr: msg.cdr || 0, lifesteal: msg.lifesteal || 0,
        ranged: !!msg.rg, range: msg.rng || 95, weaponShape: msg.sh || 'arc',
        ready: false, avatarUrl: null, via: via || 'wss', lastSeen: Date.now(), ping: 0,
        mapReady: !started, mapWaitStart: Date.now(),
        weaponType: msg.wt || 'greatsword', weaponId: msg.weaponId || '', weaponRarity: msg.wr || 0,
        weaponSprite: msg.ws || '', weaponUnique: msg.wu || '',
        sets: msg.sets || {},
        artFlags: msg.artFlags || {},
        skillLevels: { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
        skillBranches: { BASIC: null, Q: null, E: null, R: null, DASH: null, Q2: null, E2: null, R2: null },
        input: { mx: 0, my: 0, a: 0, atk: false, atkHeld: false, q: false, e: false, r: false, d: false, f: false, cx: 0, cy: 0, hasPos: false }
      };
      applyPeerProfileFields(p, msg);
      peers.set(pid, p);
      UI.toast(`🎉 ${p.name} (${getHeroDef(p.heroId).name}) đã vào phòng!`, 'text-sky-300');
      hostSend({ t: 'W', rc: roomCode, st: started, m: curMapId, sd: curSeed, fl: curFloor }, pid);
      // Send Host & existing peers' 1-time cached avatars to new joiner
      const hostAv = getLocalAvatarCompressed();
      if (hostAv) hostSend({ t: 'AV', id: localId, av: hostAv }, pid);
      for (const other of peers.values()) {
        if (other.id !== pid && other.avatarUrl) hostSend({ t: 'AV', id: other.id, av: other.avatarUrl }, pid);
      }
      broadcastLobby();
      if (started && typeof Game !== 'undefined' && Game.p) {
        Game.spawnCoopClientHero(p);
        hostSend({ t: 'S', m: curMapId, sd: curSeed, fl: curFloor }, pid);
      }
      if (UI.currentModal === 'coop') UI.renderCoopModal();
      return;
    }

    p.lastSeen = Date.now();
    if (via === 'local') p.via = 'local';

    if (msg.t === 'H') {
      applyPeerProfileFields(p, msg);
      hostSend({ t: 'W', rc: roomCode, st: started, m: curMapId, sd: curSeed, fl: curFloor }, pid);
      broadcastLobby();
      if (started && typeof Game !== 'undefined' && Game.p) {
        if (!Game.coopPlayers.has(pid)) Game.spawnCoopClientHero(p);
        else if (Game.updateCoopClientHeroStats) Game.updateCoopClientHeroStats(p);
        hostSend({ t: 'S', m: curMapId, sd: curSeed, fl: curFloor }, pid);
      }
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'U') {
      applyPeerProfileFields(p, msg);
      if (typeof Game !== 'undefined' && Game.updateCoopClientHeroStats) Game.updateCoopClientHeroStats(p);
      broadcastLobby();
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'R') {
      p.ready = !!msg.r;
      applyPeerProfileFields(p, msg);
      broadcastLobby();
      if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'MRDY') {
      if (msg.m === curMapId || msg.m === pendingHostMapId) {
        p.mapReady = true;
        if (typeof Game !== 'undefined' && Game.getSerializableDungeonState) {
          const dState = Game.getSerializableDungeonState();
          if (dState) hostSend(SyncProtocol.encodeEvent('DUNGEON_STATE', dState), pid);
        }
        // Sync current Hub sub-zone (city / house / sanctuary) & Host house layout to newly ready Client!
        if (typeof Game !== 'undefined' && Game.currentMap && Game.currentMap.isHub && (Game.hubSubZone || 'city') !== 'city') {
          const hLayout = (Game.hubSubZone === 'house' && typeof HousingSys !== 'undefined')
            ? HousingSys.getSerializableHousing(Account.housing)
            : null;
          hostSend(SyncProtocol.encodeEvent('HUB_ZONE', { z: Game.hubSubZone, l: hLayout }), pid);
        }
      }
    } else if (msg.t === 'E') {
      const ev = msg.ev, d = msg.d || {};
      if (ev === 'SYNC_HERO_STATS') {
        applyPeerProfileFields(p, d);
        if (typeof Game !== 'undefined') {
          if (started && Game.p && !Game.coopPlayers.has(pid)) Game.spawnCoopClientHero(p);
          else if (Game.updateCoopClientHeroStats) Game.updateCoopClientHeroStats(p);
        }
        broadcastLobby();
        if (UI.currentModal === 'coop') UI.renderCoopModal();
      } else if (ev === 'CLIENT_ACTION') {
        if (typeof Game !== 'undefined' && Game.handleRemoteClientAction) {
          Game.handleRemoteClientAction(pid, d);
        }
      }
    } else if (msg.t === 'I') {
      const prev = p.input || {};
      const k = msg.k || 0;
      const sk = msg.sk || 0;
      const atkHeld = !!(msg.ah || (k & 1) || msg.atk || msg.atkHeld);
      p.input = {
        mx: ((msg.dx !== undefined ? msg.dx : msg.mx) || 0) / 100,
        my: ((msg.dy !== undefined ? msg.dy : msg.my) || 0) / 100,
        a: (msg.a || 0) / 100,
        atk: atkHeld,
        atkHeld,
        // OR-latch discrete triggers as backup while reliable CLIENT_ACTION handles instant execution
        d: !!(prev.d || (k & 2) || msg.d),
        q: !!(prev.q || (sk & 1) || msg.q),
        e: !!(prev.e || (sk & 2) || msg.e),
        r: !!(prev.r || (sk & 4) || msg.r),
        f: !!(sk & 8) || !!msg.f,
        cx: msg.cx || 0, cy: msg.cy || 0,
        hasPos: (msg.cx > 0 || msg.cy > 0)
      };
    } else if (msg.t === 'HP') {
      if (typeof Game !== 'undefined' && Game.coopPlayers) {
        const cp = Game.coopPlayers.get(pid);
        if (cp && !cp.downed) {
          cp.hp = msg.full ? cp.maxHp : Math.min(cp.maxHp, cp.hp + Math.max(0, msg.amt || 0));
        }
      }
    } else if (msg.t === 'MR') {
      const reqId = Number(msg.m || 0);
      const tMap = typeof getMapDef === 'function' ? getMapDef(reqId) : { name: 'Bản đồ ' + reqId };
      if (typeof Account !== 'undefined' && !Account.isMapUnlocked(reqId)) {
        const prev = typeof getMapDef === 'function' && reqId > 1 ? getMapDef(reqId - 1) : null;
        UI.toast(`🔒 ${p.name} đề xuất ${tMap.name} nhưng Chủ phòng chưa hạ ${prev ? prev.bossName : 'Boss trước'}!`, 'text-rose-400');
      } else {
        UI.toast(`🗺️ ${p.name} đề xuất chuyển sang ${tMap.name}! Chủ phòng bấm [M] để đưa cả đội đi.`, 'text-cyan-300');
      }
    } else if (msg.t === 'C') {
      showChatBubble(pid, msg.msg);
      hostSend(SyncProtocol.encodeEvent('CHAT', { id: pid, n: p.name, msg: msg.msg }));
    } else if (msg.t === 'P') {
      if (typeof msg.ping === 'number') p.ping = msg.ping;
      hostSend({ t: 'Q', ts: msg.ts, st: started, m: curMapId, sd: curSeed, fl: curFloor }, pid);
    }
  }

  function handleClientLeft(pid) {
    const p = peers.get(pid);
    if (!p) return;
    peers.delete(pid);
    remoteAvatars.delete(pid);
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.delete(pid);
    UI.toast(`👋 ${p.name} đã rời phòng (hoặc mất kết nối >8s)! Độ khó quái đã tự cân bằng lại.`, 'text-amber-300');
    broadcastLobby();
    if (UI.currentModal === 'coop') UI.renderCoopModal();
  }

  function broadcastLobby() {
    if (!isHost()) return;
    const prof = getMyProfile(false);
    // Lightweight roster (zero base64 avatars inside lobby broadcast!)
    lobbyRoster = [{ id: localId, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, ping: 0 }];
    for (const p of peers.values()) {
      lobbyRoster.push({ id: p.id, n: p.name, h: p.heroId, lv: p.lv, r: p.ready, host: false, ping: p.ping || 0 });
    }
    NetInterpolator.applyRosterNames(lobbyRoster);
    const curMapId = (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0;
    const curSeed = (typeof Game !== 'undefined' && Game.mapSeed) ? Game.mapSeed : 1;
    const curFloor = (typeof Game !== 'undefined' && Game.currentFloor) ? Game.currentFloor : 1;
    hostSend({ t: 'L', rc: roomCode, st: started, m: curMapId, sd: curSeed, fl: curFloor, p: lobbyRoster });
  }

  function closeCoopModalSafely() {
    if (typeof document !== 'undefined') {
      const bd = document.getElementById('modalBackdrop');
      if (bd) bd.classList.add('hidden');
    }
    if (typeof UI !== 'undefined' && UI.currentModal === 'coop') UI.currentModal = null;
  }

  function hostStartGame() {
    if (!isHost()) return;
    started = true;
    if (!coopCountedThisSession) {
      coopCountedThisSession = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
    }

    const wasPlaying = (typeof Game !== 'undefined') && (Game.state === 'PLAYING' || (Game.state === 'MODAL' && Game.prevStateBeforeModal === 'PLAYING'));
    closeCoopModalSafely();

    let targetMap = 0, targetSeed = 1, targetFloor = 1;
    if (typeof Game !== 'undefined') {
      if (!wasPlaying || !Game.p) {
        Account.currentMapId = Account.currentMapId || 0;
        Game.enterBattle(Account.activeHeroId, true);
      } else {
        Game.state = 'PLAYING';
      }
      targetMap = Game.currentMap ? Game.currentMap.id : 0;
      targetSeed = Game.mapSeed || 1;
      targetFloor = Game.currentFloor || 1;
      for (const p of peers.values()) {
        p.mapReady = false;
        p.mapWaitStart = Date.now();
        if (!Game.coopPlayers.has(p.id)) Game.spawnCoopClientHero(p);
        else if (Game.updateCoopClientHeroStats) Game.updateCoopClientHeroStats(p);
      }
      if (typeof UI !== 'undefined') UI.syncHeroHUD();
    }
    broadcastLobby();
    hostSend({ t: 'S', m: targetMap, sd: targetSeed, fl: targetFloor });
    UI.toast(`🚀 Đã bắt đầu trận đấu Co-op (${peers.size + 1}/4 người)! Mã phòng: ${roomCode}`, 'text-emerald-300');
  }

  function markHostStartedFromBattle() {
    if (!isHost()) return;
    const wasStarted = started;
    started = true;
    if (!coopCountedThisSession) {
      coopCountedThisSession = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
    }
    const targetMap = (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0;
    const targetSeed = (typeof Game !== 'undefined' && Game.mapSeed) ? Game.mapSeed : 1;
    const targetFloor = (typeof Game !== 'undefined' && Game.currentFloor) ? Game.currentFloor : 1;
    if (typeof Game !== 'undefined' && Game.p) {
      for (const p of peers.values()) {
        if (!Game.coopPlayers.has(p.id)) Game.spawnCoopClientHero(p);
      }
    }
    broadcastLobby();
    if (!wasStarted && peers.size > 0) {
      hostSend({ t: 'S', m: targetMap, sd: targetSeed, fl: targetFloor });
      UI.toast(`🚀 Đã tự động bắt đầu Co-op cùng ${peers.size} đồng đội trong phòng ${roomCode}!`, 'text-emerald-300');
    }
  }

  function enterClientBattle(mapId, mapSeed = 1, floorNum = 1) {
    if (!isClient()) return;
    const tgtMap = typeof mapId === 'number' ? mapId : 0;
    const tgtFloor = Math.max(1, Math.floor(Number(floorNum) || 1));
    started = true;
    awaitingMapReady = false;
    if (!coopCountedThisSession) {
      coopCountedThisSession = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
    }
    closeCoopModalSafely();
    if (typeof Game !== 'undefined') {
      if (!Game.p || Game.state === 'TITLE' || Game.state === 'SELECT' || Game.state === 'MODAL') {
        Account.currentMapId = tgtMap;
        Game.pendingMapSeed = mapSeed || 1;
        Game.pendingMapFloor = tgtFloor;
        Game.enterBattle(Account.activeHeroId, true);
      } else if (Game.currentMap && (Game.currentMap.id !== tgtMap || (Game.currentFloor || 1) !== tgtFloor) && !Game.transitioning) {
        Game.loadMapInstance(tgtMap, true, mapSeed || 1, tgtFloor);
      } else {
        Game.state = 'PLAYING';
      }
    }
    clientSend({ t: 'MRDY', _dir: 'c2h', m: tgtMap });
    syncMyProfile();
  }

  function reenterClientBattle() {
    if (!isClient()) return;
    if (started) {
      const snap = typeof NetInterpolator !== 'undefined' ? NetInterpolator.getLastSnapshot() : null;
      enterClientBattle(snap ? snap.m : (Account.currentMapId || 0), snap ? (snap.sd || 1) : 1, snap ? (snap.fl || 1) : 1);
    } else {
      clientSend({ t: 'H', _dir: 'c2h', ...getMyProfile(false) });
      UI.toast('⏳ Đang chờ Chủ phòng bấm [🚀 BẮT ĐẦU TRẬN ĐẤU]...', 'text-amber-300');
    }
  }

  function syncHeroStats(includeAvatar = false) {
    if (isClient()) {
      const prof = getMyProfile(includeAvatar);
      clientSend({ t: 'E', ev: 'SYNC_HERO_STATS', _dir: 'c2h', d: prof });
    } else if (isHost()) {
      if (includeAvatar) {
        const av = getLocalAvatarCompressed();
        if (av) hostSend({ t: 'AV', id: localId, av });
      }
      broadcastLobby();
    }
  }

  function syncMyProfile(includeAvatar = false) {
    if (isClient()) {
      const prof = getMyProfile(includeAvatar);
      clientSend({ t: 'U', _dir: 'c2h', ...prof });
      clientSend({ t: 'E', ev: 'SYNC_HERO_STATS', _dir: 'c2h', d: prof });
    } else if (isHost()) {
      if (includeAvatar) {
        const av = getLocalAvatarCompressed();
        if (av) hostSend({ t: 'AV', id: localId, av });
      }
      broadcastLobby();
    }
  }

  function sendClientAction(action) {
    if (!isClient() || !started || !action) return;
    if (typeof console !== 'undefined') console.log('[COOP-CLIENT] send action:', action.type);
    clientSend({
      t: 'E',
      ev: 'CLIENT_ACTION',
      _dir: 'c2h',
      d: { peerId: localId, ...action }
    });
  }

  function notifyClientHeal(hpAmt, full = false) {
    if (!isClient() || !started) return;
    clientSend({ t: 'HP', _dir: 'c2h', amt: Math.round(hpAmt || 0), full: full ? 1 : 0 });
  }

  function requestMapChange(mapId) {
    if (!isClient()) return;
    clientSend({ t: 'MR', _dir: 'c2h', m: mapId });
  }

  /* ==================== JOIN ROOM (CLIENT) ==================== */
  async function joinRoom(codeInput, playerName) {
    if (connecting) return;
    connecting = true;
    try {
      disconnect(true);
      if (typeof Account !== 'undefined' && Account.isHeroUnlocked && !Account.isHeroUnlocked(Account.activeHeroId)) {
        Account.activeHeroId = 'kael';
      }
      localId = genLocalId();
      localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;

      let parsedCode = String(codeInput || '').trim().toUpperCase().replace(/\s+/g, '');
      if (parsedCode.includes('ROOM=')) {
        const m = parsedCode.match(/ROOM=([A-Z0-9-]+)/);
        if (m && m[1]) parsedCode = m[1];
      }
      if (!parsedCode.includes('-') && parsedCode.length === 4) parsedCode = 'AETH-' + parsedCode;
      roomCode = parsedCode;
      brokerIdx = detectBrokerIndex(roomCode);
      const br = BROKERS[brokerIdx] || BROKERS[0];
      const topics = roomTopics(roomCode);

      setStatus(`1/3 ⏳ Đang tìm phòng ${roomCode}...`, false);

      return await new Promise(async (res, rej) => {
        let settled = false;
        const finishOk = (viaName) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          if (helloRetryTimer) { clearInterval(helloRetryTimer); helloRetryTimer = null; }
          connecting = false;
          clientJoined = true;
          role = 'client';
          transportLabel = viaName;
          lastHostSeen = Date.now();
          startPingLoop();
          setStatus(`3/3 ✅ Đã kết nối Host → Vào sảnh ${roomCode} (${viaName === 'local' ? 'Kênh cục bộ <1ms' : br.name})!`, false);
          UI.toast(`🌐 Đã vào sảnh Co-op ${roomCode}!`, 'text-emerald-300');
          if (UI.currentModal === 'coop') UI.renderCoopModal();
          res(roomCode);
        };
        const finishErr = (msg) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          if (helloRetryTimer) { clearInterval(helloRetryTimer); helloRetryTimer = null; }
          connecting = false;
          disconnect(true);
          setStatus(`❌ ${msg}`, true);
          UI.toast(`❌ ${msg}`, 'text-rose-400');
          rej(new Error(msg));
        };

        const timeout = setTimeout(() => {
          finishErr(`Không tìm thấy phòng ${parsedCode} sau 14s. Kiểm tra mã phòng & đảm bảo Chủ phòng đang mở game!`);
        }, 14000);

        let cliRef = null;
        openLocalBC((msg) => {
          if (!msg || msg._dir !== 'h2c') return;
          if (msg._to && msg._to !== localId) return;
          if (!settled && (msg.t === 'W' || msg.t === 'L' || msg.t === 'S' || msg.t === 'N')) {
            if (cliRef) { try { cliRef.close(); } catch (e) {} cliRef = null; }
            if (mqttClient) { try { mqttClient.close(); } catch (e) {} mqttClient = null; }
            finishOk('local');
          }
          if (transportLabel === 'local' || !settled) {
            try { onClientReceive(msg); } catch (e) { if (typeof console !== 'undefined') console.warn('[Co-op Client BC err]', e); }
          }
        });

        // 1-time avatar included in initial HELLO packet
        const helloPayload = { t: 'H', _dir: 'c2h', _from: localId, _rc: roomCode, ...getMyProfile(true) };
        if (localBC) { try { localBC.postMessage(helloPayload); } catch (e) {} }

        const cli = new MiniMqttClient(br.url, localId);
        cliRef = cli;
        let wssReady = false;

        const sendHello = () => {
          if (settled) return;
          if (localBC) { try { localBC.postMessage(helloPayload); } catch (e) {} }
          if (wssReady && mqttClient && mqttClient.connected) {
            mqttClient.publish(topics.c2h, helloPayload);
          }
        };

        try {
          await cli.connect(5500);
          if (settled) { cli.close(); return; }
          mqttClient = cli;
          wssReady = true;
          setStatus(`2/3 ⏳ Đã nối máy chủ ${br.name} — Đang kết nối Host ${roomCode}...`, false);
          mqttClient.onSuback = () => sendHello();
          mqttClient.onMessage = (topic, text) => {
            if (topic !== topics.h2c || transportLabel === 'local') return;
            recordRx(text.length);
            let msg = null;
            try { msg = JSON.parse(text); } catch (e) { return; }
            if (!msg || msg._from === localId) return;
            if (msg._to && msg._to !== localId) return;
            if (!settled && (msg.t === 'W' || msg.t === 'L' || msg.t === 'S' || msg.t === 'N')) {
              if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }
              finishOk(br.name);
            }
            try { onClientReceive(msg); } catch (e) { if (typeof console !== 'undefined') console.warn('[Co-op Client recv err]', e); }
          };
          mqttClient.onClose = () => {
            if (isClient() && transportLabel !== 'local') handleHostDisconnected();
          };
          mqttClient.subscribe(topics.h2c);
        } catch (e) {
          cli.close();
          if (settled) return;
          if (!localBC) {
            return finishErr(`Không thể kết nối máy chủ ${br.name}. Kiểm tra lại kết nối mạng Internet!`);
          }
        }

        sendHello();
        helloRetryTimer = setInterval(() => {
          if (settled) { clearInterval(helloRetryTimer); helloRetryTimer = null; return; }
          sendHello();
        }, 700);
      });
    } catch (err) {
      connecting = false;
      throw err;
    }
  }

  /* ==================== CLIENT PACKET & RELIABLE EVENT HANDLER ==================== */
  function handleReliableEvent(evName, d) {
    if (!evName || !d) return;
    if (evName === 'CHANGE_MAP') {
      awaitingMapReady = true;
      NetInterpolator.clearMapEntities();
      const mapId = d.m || 0;
      const seed = d.sd || 1;
      const floorNum = d.fl || 1;
      if (!started || (typeof Game !== 'undefined' && !Game.p)) {
        enterClientBattle(mapId, seed, floorNum);
      } else if (typeof Game !== 'undefined') {
        Game.teleportToMap(mapId, true, seed, floorNum);
      }
    } else if (evName === 'ENTER_DOMAIN') {
      awaitingMapReady = true;
      NetInterpolator.clearMapEntities();
      const domainId = d.dom || '';
      const seed = d.sd || 1;
      const portalPos = (d.px || d.py) ? { x: d.px, y: d.py } : null;
      if (typeof Game !== 'undefined' && Game.enterArtifactDomain) {
        Game.enterArtifactDomain(domainId, true, seed, portalPos);
      }
    } else if (evName === 'EXIT_DOMAIN') {
      awaitingMapReady = true;
      NetInterpolator.clearMapEntities();
      if (typeof Game !== 'undefined' && Game.exitDomainToMaze) {
        Game.exitDomainToMaze(true, (d.px || d.py) ? { x: d.px, y: d.py } : null, d.m, d.sd);
      }
    } else if (evName === 'DOMAIN_STATE') {
      if (typeof Game !== 'undefined' && Game.applyNetDomainState) {
        Game.applyNetDomainState(d);
      }
    } else if (evName === 'BOSS_SPAWN') {
      if (typeof SFX !== 'undefined') SFX.play('boss');
      if (typeof UI !== 'undefined') {
        const prefix = d.eb ? '⚡ BOSS SỰ KIỆN XUẤT HIỆN' : '☠️ BOSS XUẤT HIỆN';
        UI.toast(`${prefix}: ${d.nm || 'BOSS'} (Lv.${d.lv || 1})!`, 'text-rose-400');
      }
      if (d.eb && isFinite(d.x) && isFinite(d.y) && typeof Pools !== 'undefined' && Pools.spawnHitVfx) {
        const isMimic = d.bt === 'mimic' || d.bt === 'mimic_king';
        Pools.spawnHitVfx(isMimic ? 'fx_explosion_fire' : 'fx_explosion_void', d.x, d.y, 185, 0.36, {
          additive: !isMimic, scaleFrom: 0.55, scaleTo: 1.25, color: isMimic ? '#f97316' : '#f43f5e'
        });
      }
    } else if (evName === 'COMBAT_VFX') {
      if (typeof Game !== 'undefined' && Game.onNetCombatVfx) {
        Game.onNetCombatVfx(d);
      }
    } else if (evName === 'DMG_POPUP' || evName === 'VFX_HIT') {
      // Client locally spawns floating damage numbers & impact sparks from compact hit event!
      if (typeof Pools !== 'undefined') {
        const isOwn = d.oid && d.oid === localId;
        const lbl = (typeof fmt === 'function' ? fmt(d.dmg) : String(d.dmg)) + (d.cr ? '!' : '');
        const col = d.c || (d.cr ? '#fde047' : isOwn ? '#fef08a' : '#ffffff');
        Pools.spawnFloat(d.x, d.y - 26, lbl, col, d.cr ? 20 : (isOwn ? 16 : 13), 0.78, !!d.cr, { targetId: null, dmg: d.dmg || 0 });
        if (Pools.spawnHitVfx) {
          if (d.cr) {
            Pools.spawnHitVfx('fx_hit_crit', d.x, d.y - 10, 74, 0.20, { angle: Math.random() * 6.28, additive: true, scaleFrom: 0.6, scaleTo: 1.3, color: '#fde047' });
          } else {
            Pools.spawnHitVfx('fx_hit_slash', d.x + (Math.random() - 0.5) * 14, d.y - 8 + (Math.random() - 0.5) * 12, 48, 0.14, { angle: Math.random() * 6.28, additive: true, scaleFrom: 0.78, scaleTo: 1.15, color: col });
          }
        }
        const spCnt = d.cr ? 5 : 2;
        for (let k = 0; k < spCnt; k++) {
          const pa = Math.random() * 6.28, ps = 45 + Math.random() * 110;
          Pools.spawnParticle(d.x, d.y - 8, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.22, col, d.cr ? 4 : 3);
        }
      }
    } else if (evName === 'DUNGEON_STATE') {
      if (typeof Game !== 'undefined' && Game.applyNetDungeonState) {
        Game.applyNetDungeonState(d);
      }
    } else if (evName === 'HUB_ZONE') {
      if (typeof Game !== 'undefined' && Game.enterHubSubZone && Game.currentMap && Game.currentMap.isHub) {
        Game.enterHubSubZone(d.z || 'city', { fromNetSync: true, remoteHousing: d.l || null });
      }
    } else if (evName === 'HOUSE_LAYOUT') {
      if (typeof Game !== 'undefined' && typeof HousingSys !== 'undefined' && d.l) {
        Game.remoteHostHousing = HousingSys.normalizeHousing(d.l);
        if (typeof UI !== 'undefined' && UI.updateHousingHUD) UI.updateHousingHUD();
      }
    } else if (evName === 'BOSS_FORESHADOW') {
      if (typeof Game !== 'undefined' && Game.triggerBossForeshadowUI) {
        Game.triggerBossForeshadowUI(d.m, d.sc, d.q);
      }
    } else if (evName === 'BOSS_RITUAL') {
      if (typeof Game !== 'undefined' && Game.onNetBossRitual) {
        Game.onNetBossRitual(d);
      }
    } else if (evName === 'BOSS_DEFEATED') {
      if (typeof Account !== 'undefined' && Account.recordBossDefeat) {
        const res = Account.recordBossDefeat(d.m);
        if (typeof SFX !== 'undefined') SFX.play('lvl');
        if (typeof UI !== 'undefined' && res.nextMapId) {
          const nextMap = typeof getMapDef === 'function' ? getMapDef(res.nextMapId) : null;
          UI.toast(`🔓 XIỀNG XÍCH VỠ TAN! Đã mở khóa ${nextMap ? nextMap.chapter + ': ' + nextMap.name : 'Chương tiếp theo'} vào Save cá nhân!`, 'text-emerald-300');
        }
      }
      if (typeof Game !== 'undefined' && Game.dungeon && Game.dungeonState) {
        Game.dungeonState.bossRitualState = 'defeated';
        if (Game.dungeon.bossDoor) Game.dungeon.bossDoor.arenaLocked = false;
      }
    } else if (evName === 'STORY_SYNC') {
      if (typeof Account !== 'undefined' && typeof d.s === 'number' && Account.advanceCh1Step) {
        Account.advanceCh1Step(d.s);
      }
      if (d.sc && typeof Account !== 'undefined' && Account.hasSeenScene && !Account.hasSeenScene(d.sc)) {
        if (typeof UI !== 'undefined' && UI.openCutscene) {
          UI.openCutscene(d.sc, {
            title: d.t || 'Cốt Truyện Chương I',
            advanceToStep: (typeof d.s === 'number') ? d.s : undefined
          });
        }
      }
    } else if (evName === 'PLAYER_TELEPORT') {
      if (typeof Game !== 'undefined' && Game.p && (!d.m || (Game.currentMap && Game.currentMap.id === d.m))) {
        Game.p.x = d.x; Game.p.y = d.y;
        Game.camX = d.x; Game.camY = d.y;
        Game.p.iFrame = Math.max(Game.p.iFrame || 0, 1.5);
      }
    } else if (evName === 'SKILL_CAST') {
      // Legacy fallback if emitted
      if (d.id === localId) return;
      if (typeof Game !== 'undefined' && Game.p) {
        const col = (typeof getHeroDef === 'function' ? getHeroDef(d.h).accent : '#fbbf24');
        const r = d.k === 'R' ? 175 : d.k === 'E' ? 140 : 115;
        Game.slashArcs.push({ x: d.x, y: d.y, angle: (d.a || 0) / 100, r, span: 1.4, life: 0.25, maxLife: 0.25, color: col, full: d.k !== 'Q' });
        if (typeof Pools !== 'undefined') {
          for (let i = 0; i < 10; i++) {
            const pa = Math.random() * 6.28, ps = 65 + Math.random() * 140;
            Pools.spawnParticle(d.x, d.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.3, col, 4.5);
          }
        }
      }
    } else if (evName === 'VFX_AOE') {
      if (typeof Game !== 'undefined') {
        Game.slashArcs.push({ x: d.x, y: d.y, angle: 0, r: d.r || 120, life: 0.26, maxLife: 0.26, color: d.c || '#fbbf24', full: true });
        if (typeof Pools !== 'undefined') {
          if (Pools.spawnHitVfx) {
            const lc = String(d.c || '').toLowerCase();
            if (lc === '#c084fc' || lc === '#e879f9' || lc === '#a855f7' || lc === '#9333ea') {
              Pools.spawnHitVfx('fx_explosion_void', d.x, d.y, Math.max(110, (d.r || 120) * 1.7), 0.28, { angle: Math.random() * 6.28, additive: true, scaleFrom: 0.55, scaleTo: 1.2, color: d.c });
            } else if (lc === '#f97316' || lc === '#ea580c' || lc === '#ef4444' || lc === '#fb923c' || lc === '#f59e0b') {
              Pools.spawnHitVfx('fx_explosion_fire', d.x, d.y, Math.max(110, (d.r || 120) * 1.7), 0.28, { angle: Math.random() * 6.28, additive: false, scaleFrom: 0.55, scaleTo: 1.15, color: d.c });
            }
          }
          for (let i = 0; i < 12; i++) {
            const pa = Math.random() * 6.28, ps = 70 + Math.random() * (d.r || 120) * 1.6;
            Pools.spawnParticle(d.x, d.y, Math.cos(pa) * ps, Math.sin(pa) * ps, 0.32, d.c || '#fbbf24', 5);
          }
        }
      }
    } else if (evName === 'LOOT') {
      const hd = Account.heroes[Account.activeHeroId];
      Account.gold += d.g || 0;
      Account.essence += d.es || 0;
      if (typeof Game !== 'undefined' && Game.gainExp && Game.p && (d.exp || 0) > 0) Game.gainExp(hd, d.exp || 0);
      const dropCh = clamp(Math.floor(d.ch || 1), 1, 7);
      if (d.bossTier === 2 || d.bossTier === 3) {
        if (d.matId && Account.addMaterial) {
          Account.addMaterial(d.matId, 1);
          const mDef = getBossMaterialDef(d.matId);
          if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
            Pools.spawnFloat(Game.p.x, Game.p.y - 38, `+1 ${mDef ? mDef.name : d.matId}`, mDef ? mDef.color : '#fbbf24', d.bossTier === 3 ? 17 : 15, 1.15, d.bossTier === 3);
          }
          if (typeof UI !== 'undefined' && UI.toast && mDef) {
            UI.toast(`${mDef.icon} [Boss Cấp ${d.bossTier}] Nhận [${mDef.name}] vào Kho Nguyên Liệu!`, d.bossTier === 3 ? 'text-amber-300' : 'text-purple-300');
          }
          SFX.play('loot', d.bossTier === 3 ? 5 : 3);
        }
      } else if (d.bossTier === 1 && Account.bag.length < MAX_BAG_SIZE) {
        const prof = getBossForgeProfile(dropCh);
        const wType = d.wepType || prof.weaponPool[0];
        const it = LootSys.createWeapon({ weaponType: wType, rarity: 0, chapter: dropCh, customName: `${getWeaponMeta(wType).name} ${prof.themeName}` });
        Account.bag.push(it);
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 36, `+ ${it.name} (+0)`, RARITIES[0].color, 15, 1.0, false);
        }
        SFX.play('loot', 0);
      } else if (d.isTreasureChest && Account.bag.length < MAX_BAG_SIZE) {
        const qty = clamp(Math.floor(d.chestQty || 1), 1, 5);
        let bestRar = 0;
        let lastIt = null;
        for (let ci = 0; ci < qty && Account.bag.length < MAX_BAG_SIZE; ci++) {
          const it = (d.isMimicChest && LootSys.generateMimicChestItem)
            ? LootSys.generateMimicChestItem(dropCh, Account.activeHeroId)
            : LootSys.generateTreasureChestItem(dropCh, Account.activeHeroId);
          Account.bag.push(it);
          lastIt = it;
          if (it.rarity > bestRar) bestRar = it.rarity;
          if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
            Pools.spawnFloat(Game.p.x, Game.p.y - 36 - ci * 16, `+ ${it.name} (+0)`, RARITIES[it.rarity].color, 15, 1.0, it.rarity >= 4);
          }
        }
        if (lastIt) {
          SFX.play('loot', bestRar);
          if (typeof UI !== 'undefined' && UI.toast) {
            if (d.isMimicReal) {
              UI.toast(`✨ RƯƠNG THẬT 1%! Kho báu đã mở! Nhận ${qty} trang bị (+0)!`, 'text-amber-300');
            } else {
              UI.toast(qty > 1
                ? `🧰 Mở Rương Kho Báu nhận ${qty} trang bị (+0)!`
                : `🧰 Mở Rương Kho Báu nhận [${RARITIES[lastIt.rarity].name}] ${lastIt.name} (+0)!`, 'text-amber-300');
            }
          }
        }
      } else if (typeof d.mobWepRar === 'number' && Account.bag.length < MAX_BAG_SIZE) {
        const it = LootSys.createWeapon({
          weaponType: d.wepType || null,
          rarity: d.mobWepRar,
          chapter: dropCh,
          coreChapter: d.mobWepRar >= 5 ? dropCh : null
        });
        Account.bag.push(it);
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 36, `+ ${it.name} (+0)`, RARITIES[it.rarity].color, 15, 1.0, it.rarity >= 4);
        }
        SFX.play('loot', it.rarity);
      } else if (d.drop && Account.bag.length < MAX_BAG_SIZE) {
        const armorSlots = ['armor', 'helmet', 'boots', 'ring', 'amulet'];
        const it = LootSys.generate(d.lv || hd.level, armorSlots[randInt(0, armorSlots.length - 1)], d.isBoss ? 3 : 2, (Account.worldTier - 1) * 28 + 25, null, Account.activeHeroId, dropCh);
        Account.bag.push(it);
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 36, `+ ${it.name}`, RARITIES[it.rarity].color, 15, 1.0, false);
        }
        SFX.play('loot', it.rarity);
      }
      if (d.mbMatId && Account.addMaterial) {
        const qty = Math.max(1, Math.floor(d.mbMatQty || 1));
        Account.addMaterial(d.mbMatId, qty);
        const mbDef = (typeof getMiniBossMaterialDef === 'function') ? getMiniBossMaterialDef(d.mbMatId) : null;
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 42, `+${qty} ${mbDef ? mbDef.shortName : d.mbMatId}`, mbDef ? mbDef.color : '#e879f9', 15, 1.1, true);
        }
        if (typeof UI !== 'undefined' && UI.toast && mbDef) {
          UI.toast(`${mbDef.icon} Nhận ${qty}x [${mbDef.name}] vào Kho Nguyên Liệu!`, 'text-fuchsia-300');
        }
        SFX.play('loot', 3);
      }
      if (d.isCh2MiniBoss && typeof Account !== 'undefined' && Account.breakCh2Seal) {
        const sr = Account.breakCh2Seal(d.mType === 'swamp_hydra' ? 'hydra' : 'scorpion');
        if (sr.newlyUnlocked && typeof Game !== 'undefined') Game.ch2GuideTimer = 22;
        Account.save(false);
      }
      if (d.isCh3MiniBoss && typeof Account !== 'undefined' && Account.recordMiniBossDefeat) {
        Account.recordMiniBossDefeat(d.mType || 'bone_dragon');
      }
      if (d.alchMatId && Account.addMaterial) {
        Account.addMaterial(d.alchMatId, 1);
        const aDef = (typeof ALCHEMY_MATERIALS !== 'undefined') ? ALCHEMY_MATERIALS[d.alchMatId] : null;
        if (aDef && typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 28, `+1 ${aDef.icon} ${aDef.shortName}`, aDef.color, 13, 0.9, false);
        }
      }
      if (d.oasisQty > 0 && Account.addMaterial) {
        Account.addMaterial('oasis_elixir', d.oasisQty);
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 48, `+${d.oasisQty} 💧 Cam Lộ Ốc Đảo!`, '#2dd4bf', 16, 1.2, true);
        }
        if (typeof UI !== 'undefined' && UI.toast) {
          UI.toast(`💧 Nhận +${d.oasisQty} Bình Cam Lộ Ốc Đảo (Phím [6] giải Bão Cát)!`, 'text-cyan-300');
        }
      }
      if (d.runeId && Account.addRune) {
        Account.addRune(d.runeId, 1);
        Account.save(false);
        const rDef = (typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(d.runeId) : null;
        if (rDef) {
          if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
            Pools.spawnFloat(Game.p.x, Game.p.y - 60, `+1 ${rDef.icon} ${rDef.name}`, rDef.color, 18, 1.4, true);
          }
          if (typeof UI !== 'undefined' && UI.toast) {
            UI.toast(`💎 RƠI ẤN VŨ KHÍ! Nhận [${rDef.icon} ${rDef.name}] (Khảm tại Lò Rèn)!`, 'text-fuchsia-300');
          }
          SFX.play('lvl');
        }
      }
      if (d.specialId && Account.addMaterial) {
        Account.addMaterial(d.specialId, 1);
        const spDef = (typeof SPECIAL_ITEMS !== 'undefined') ? SPECIAL_ITEMS[d.specialId] : null;
        if (spDef) {
          if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
            Pools.spawnFloat(Game.p.x, Game.p.y - 56, `★ +1 ${spDef.name}!`, spDef.color, 18, 1.4, true);
          }
          if (typeof UI !== 'undefined' && UI.toast) {
            UI.toast(`🌟 VẬT PHẨM ĐẶC BIỆT! Nhận [${spDef.icon} ${spDef.name}] vào Kho Nguyên Liệu!`, spDef.id === 'boss_reset_token' ? 'text-rose-300' : 'text-amber-300');
          }
          SFX.play('lvl');
        }
      }
      if (d.fd && typeof FURNITURE_BY_ID !== 'undefined' && FURNITURE_BY_ID[d.fd] && Account.addFurniture) {
        const fDef = FURNITURE_BY_ID[d.fd];
        Account.addFurniture(d.fd, 1);
        if (typeof UI !== 'undefined' && UI.toast) {
          UI.toast(`🏡 Kỷ Vật Trang Trí Hiếm! Nhận [${fDef.icon} ${fDef.name}] vào Phòng Riêng!`, 'text-amber-300');
        }
      }
      Account.save(false);
    } else if (evName === 'TEAM_BUFF') {
      if (typeof Game !== 'undefined' && Game.p) {
        if (d.hp) Game.healActor(Game.p, d.hp);
        if (d.sh) Game.grantActorShield(Game.p, d.sh, typeof SHIELD_DURATION_SEC !== 'undefined' ? SHIELD_DURATION_SEC : 7.0);
        if (d.atkSpdDur) Game.p.buffs.bloodRush = Math.max(Game.p.buffs.bloodRush || 0, d.atkSpdDur);
        if (d.atkDur) Game.p.buffs.atk = Math.max(Game.p.buffs.atk || 0, d.atkDur);
        UI.toast(`✨ ${d.by} hỗ trợ hồi phục / tăng sức mạnh cho cả đội!`, 'text-sky-300');
      }
    } else if (evName === 'DOWNED') {
      UI.toast(`🩸 ${d.n} bị TRỌNG THƯƠNG! Lại gần giữ [F] để cứu (25s)!`, 'text-rose-400');
    } else if (evName === 'REVIVED') {
      SFX.play('lvl');
      UI.toast(`💚 ${d.by} đã hồi sinh ${d.n} (50% HP + 2s bất tử)!`, 'text-emerald-300');
    } else if (evName === 'CHAT') {
      showChatBubble(d.id, d.msg);
      UI.toast(`💬 ${d.n}: ${d.msg}`, 'text-amber-200');
    } else if (evName === 'SANDSTORM') {
      if (typeof Game !== 'undefined' && Game.p) {
        if ((d.clear || 0) === 1) {
          Game.p.sandstormBlind = 0;
          Game.p.sandstormBurn = 0;
        } else if ((Game.p.sandstormImmune || 0) <= 0) {
          Game.p.sandstormBlind = Math.max(Game.p.sandstormBlind || 0, d.bl || 28);
          Game.p.sandstormBurn = Math.max(Game.p.sandstormBurn || 0, d.br || 28);
          if (typeof UI !== 'undefined') UI.toast('🌪️ BÃO CÁT VĨNH HẰNG! Dùng Bình Cam Lộ Ốc Đảo [6] ngay để giải Mù & Đốt Máu!', 'text-amber-300');
        }
      }
    }
  }

  function onClientReceive(msg) {
    if (!msg || typeof msg !== 'object') return;
    lastHostSeen = Date.now();
    if (msg.t === 'ERR') {
      const m = msg.msg || 'Không thể vào phòng!';
      UI.toast(`❌ ${m}`, 'text-rose-400');
      disconnect(true);
      setStatus(`❌ ${m}`, true);
    } else if (msg.t === 'HBYE') {
      handleHostDisconnected();
    } else if (msg.t === 'AV') {
      if (msg.id && msg.av && msg.id !== localId) registerRemoteAvatar(msg.id, msg.av);
    } else if (msg.t === 'W') {
      roomCode = msg.rc || roomCode;
      if (msg.st) enterClientBattle(msg.m || 0, msg.sd || 1, msg.fl || 1);
      else if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'L') {
      roomCode = msg.rc || roomCode;
      lobbyRoster = msg.p || [];
      NetInterpolator.applyRosterNames(lobbyRoster);
      if (msg.st && (!started || (typeof Game !== 'undefined' && (Game.state === 'TITLE' || Game.state === 'SELECT')) || UI.currentModal === 'coop')) {
        enterClientBattle(msg.m || 0, msg.sd || 1, msg.fl || 1);
      } else if (UI.currentModal === 'coop') {
        UI.renderCoopModal();
      }
    } else if (msg.t === 'S') {
      enterClientBattle(msg.m || 0, msg.sd || 1, msg.fl || 1);
    } else if (msg.t === 'E') {
      handleReliableEvent(msg.ev, msg.d);
    } else if (msg.t === 'N') {
      if (awaitingMapReady) return;
      NetInterpolator.applySnapshot(msg, localId);
      if (typeof Game !== 'undefined') {
        if (!started || !Game.p || Game.state === 'TITLE' || Game.state === 'SELECT' || (Game.state === 'MODAL' && UI.currentModal === 'coop')) {
          enterClientBattle(msg.m || 0, msg.sd || 1, msg.fl || 1);
        } else if (Game.currentMap && (Game.currentMap.id !== msg.m || (Game.currentFloor || 1) !== (msg.fl || 1)) && !Game.transitioning) {
          Game.loadMapInstance(msg.m, true, msg.sd || 1, msg.fl || 1);
          clientSend({ t: 'MRDY', _dir: 'c2h', m: msg.m });
        }
      }
    } else if (msg.t === 'Q') {
      pingMs = Math.max(1, Date.now() - msg.ts);
      if (msg.st && !started) enterClientBattle(msg.m || 0, msg.sd || 1, msg.fl || 1);
    }
  }

  /** Safe Host Crash/Exit Handling: preserve 100% loot/gold/EXP and return safely to Solo Hub */
  function handleHostDisconnected() {
    if (!isClient()) return;
    Account.save(false);
    disconnect(true);
    UI.toast('⚠️ Chủ phòng đã thoát hoặc mất kết nối >8s! Đã lưu toàn bộ trang bị & EXP, đưa bạn về Thánh Địa Solo an toàn.', 'text-amber-300');
    if (typeof Game !== 'undefined' && Game.state === 'PLAYING') {
      Game.loadMapInstance(0, true);
    }
  }

  function clientSetReady(readyBool) {
    if (!isClient()) return;
    clientSend({ t: 'R', _dir: 'c2h', r: !!readyBool, ...getMyProfile(false) });
  }

  function queueClientAction(key) {
    if (!isClient()) return;
    pendingClientActions[key] = 1;
    inputAccum = INPUT_INTERVAL_MS; // Flush immediately on next tick!
  }

  function sendChat(msgText) {
    const clean = String(msgText || '').trim().slice(0, 64);
    if (!clean) return;
    showChatBubble(localId, clean);
    if (isHost()) {
      hostSend(SyncProtocol.encodeEvent('CHAT', { id: localId, n: localName, msg: clean }));
    } else if (isClient()) {
      clientSend({ t: 'C', _dir: 'c2h', msg: clean });
    }
  }

  function showChatBubble(peerId, text) {
    chatBubbles.set(peerId, { text, timer: 4.0 });
  }

  function notifyMapReady(mapId) {
    if (!isClient()) return;
    awaitingMapReady = false;
    clientSend({ t: 'MRDY', _dir: 'c2h', m: mapId });
  }

  /* ==================== RELIABLE INSTANT EVENT EMITTERS (HOST -> CLIENTS) ==================== */
  function emitChangeMap(mapId, seed = 1, floorNum = 1) {
    if (!isHost() || peers.size === 0) return;
    pendingHostMapId = mapId;
    const now = Date.now();
    for (const p of peers.values()) { p.mapReady = false; p.mapWaitStart = now; }
    hostSend(SyncProtocol.encodeEvent('CHANGE_MAP', { m: mapId, sd: seed, fl: Math.max(1, Math.floor(Number(floorNum) || 1)) }));
  }

  function emitEnterDomain(domainId, seed = 1, portalPos = null) {
    if (!isHost() || peers.size === 0) return;
    const now = Date.now();
    for (const p of peers.values()) { p.mapReady = false; p.mapWaitStart = now; }
    hostSend(SyncProtocol.encodeEvent('ENTER_DOMAIN', {
      dom: domainId,
      sd: seed,
      px: portalPos ? Math.round(portalPos.x) : 0,
      py: portalPos ? Math.round(portalPos.y) : 0
    }));
  }

  function emitExitDomain(mapId, seed, x, y) {
    if (!isHost() || peers.size === 0) return;
    const now = Date.now();
    for (const p of peers.values()) { p.mapReady = false; p.mapWaitStart = now; }
    hostSend(SyncProtocol.encodeEvent('EXIT_DOMAIN', {
      m: mapId || 1,
      sd: seed || 1,
      px: Math.round(x || 0),
      py: Math.round(y || 0)
    }));
  }

  function emitDomainState(dState) {
    if (!isHost() || peers.size === 0 || !dState) return;
    hostSend(SyncProtocol.encodeEvent('DOMAIN_STATE', dState));
  }

  function requestDomainChange(domainId) {
    if (!isClient()) return;
    const dom = (typeof getDomainDef === 'function') ? getDomainDef(domainId) : null;
    sendChat(`🌀 Xin vào Bí Cảnh ${dom ? dom.name : domainId}!`);
  }

  function emitBossSpawn(name, level, mapId, spawnX = null, spawnY = null, isEventBoss = false, mType = '') {
    if (!isHost() || peers.size === 0) return;
    const payload = { nm: name, lv: level, m: mapId };
    if (spawnX !== null && spawnY !== null && isFinite(spawnX) && isFinite(spawnY)) {
      payload.x = Math.round(spawnX);
      payload.y = Math.round(spawnY);
    }
    if (isEventBoss) payload.eb = 1;
    if (mType) payload.bt = mType;
    hostSend(SyncProtocol.encodeEvent('BOSS_SPAWN', payload));
  }

  function emitCombatVfx(actorId, action, slot, x, y, aim, weaponType, heroId, branch = null, lv = 0) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('COMBAT_VFX', {
      actorId, action, slot: slot || '',
      x: Math.round(x), y: Math.round(y),
      a: Math.round((aim || 0) * 100),
      weaponType: weaponType || '',
      heroId: heroId || 'kael',
      branch: branch || '',
      lv: lv || 0
    }));
  }

  function emitDmgPopup(x, y, dmg, isCrit, color, ownerId = '') {
    if (!isHost() || peers.size === 0) return;
    const now = Date.now();
    if (now - vfxBudgetResetAt >= 200) { vfxBudgetResetAt = now; vfxHitBudget = 0; }
    if (vfxHitBudget >= 14) return;
    vfxHitBudget++;
    hostSend(SyncProtocol.encodeEvent('DMG_POPUP', {
      x: Math.round(x), y: Math.round(y),
      dmg: Math.round(dmg), cr: isCrit ? 1 : 0,
      c: color || '#fff', oid: ownerId || ''
    }));
  }

  function emitDungeonState(dState) {
    if (!isHost() || peers.size === 0 || !dState) return;
    hostSend(SyncProtocol.encodeEvent('DUNGEON_STATE', dState));
  }

  function emitBossForeshadow(mapId, sealCount, quote) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('BOSS_FORESHADOW', { m: mapId, sc: sealCount, q: quote }));
  }

  function emitBossRitual(mapId, phase, bossName, tx = 0, ty = 0) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('BOSS_RITUAL', { m: mapId, ph: phase, nm: bossName || '', tx: Math.round(tx), ty: Math.round(ty) }));
  }

  function emitBossDefeated(mapId, bossName, nextMapId = null) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('BOSS_DEFEATED', { m: mapId, nm: bossName || '', nxt: nextMapId || 0 }));
  }

  function emitSandstormStatus(blindSec = 28, burnSec = 28, clear = false) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('SANDSTORM', clear ? { clear: 1 } : { bl: Math.round(blindSec), br: Math.round(burnSec) }));
  }

  function emitPlayerTeleport(peerId, mapId, x, y) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('PLAYER_TELEPORT', { m: mapId, x: Math.round(x), y: Math.round(y) }), peerId);
  }

  function emitSkillCast(peerId, heroId, key, x, y, aim) {
    emitCombatVfx(peerId, 'SKILL', key, x, y, aim, '', heroId);
  }

  function emitVfxHit(x, y, dmg, isCrit, color, ownerId = '') {
    emitDmgPopup(x, y, dmg, isCrit, color, ownerId);
  }

  function emitVfxAoe(x, y, r, color) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('VFX_AOE', { x: Math.round(x), y: Math.round(y), r: Math.round(r), c: color || '#fbbf24' }));
  }

  function emitPersonalLoot(enemy, exp, gold, ess, dropItem, furnDropId = null, extra = null) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('LOOT', {
      lv: enemy.level, isBoss: !!enemy.isBoss, isElite: !!enemy.isElite,
      exp, g: gold, es: ess, drop: !!dropItem,
      ...(furnDropId ? { fd: furnDropId } : {}),
      ...(extra || {})
    }));
  }

  function emitHubSubZone(subZone, housingLayout = null) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('HUB_ZONE', { z: subZone || 'city', l: housingLayout || null }));
  }

  function emitStorySync(sceneId, stepNum = null, title = '') {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('STORY_SYNC', {
      sc: sceneId || '',
      ...(typeof stepNum === 'number' ? { s: stepNum } : {}),
      t: title || ''
    }));
  }

  function emitHouseLayout(housingLayout) {
    if (!isHost() || peers.size === 0 || !housingLayout) return;
    hostSend(SyncProtocol.encodeEvent('HOUSE_LAYOUT', { l: housingLayout }));
  }

  function emitTeamBuff(hpAmt, shieldAmt, casterName, extra = null) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('TEAM_BUFF', {
      hp: Math.round(hpAmt || 0),
      sh: Math.round(shieldAmt || 0),
      by: casterName,
      ...(extra || {})
    }));
  }

  function emitDowned(peerId, name) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('DOWNED', { id: peerId, n: name }));
  }

  function emitRevived(peerId, name, byName) {
    if (!isHost() || peers.size === 0) return;
    hostSend(SyncProtocol.encodeEvent('REVIVED', { id: peerId, n: name, by: byName }));
  }

  // Legacy alias for callers
  function emitMapChange(mapId, seed = 1, floorNum = 1) { emitChangeMap(mapId, seed, floorNum); }

  /* ==================== 1.5s HEARTBEAT & 8s STALE CLEANUP + HOST BG TICKER ==================== */
  function startPingLoop() {
    if (pingTimer) clearInterval(pingTimer);
    if (bgHostTimer) { clearInterval(bgHostTimer); bgHostTimer = null; }

    pingTimer = setInterval(() => {
      const now = Date.now();
      if (isClient()) {
        clientSend({ t: 'P', _dir: 'c2h', ts: now, ping: pingMs });
        if (lastHostSeen > 0 && now - lastHostSeen > STALE_TIMEOUT_MS) {
          handleHostDisconnected();
        }
      } else if (isHost()) {
        for (const [pid, p] of peers.entries()) {
          if (now - (p.lastSeen || now) > STALE_TIMEOUT_MS) {
            handleClientLeft(pid);
          }
        }
      }
    }, HEARTBEAT_MS);

    if (isHost()) {
      bgHostTimer = setInterval(() => {
        if (!isHost() || !started || peers.size === 0) return;
        if (typeof document !== 'undefined' && document.hidden && typeof Game !== 'undefined' && Game.state === 'PLAYING' && Game.p) {
          try { Game.updateCombat(0.05); } catch (e) {}
        }
      }, SNAP_INTERVAL_MS);
    }
  }

  /** Called every frame by Game.updateCombat — NEVER runs in Solo mode! */
  function tick(dt, game) {
    if (!isCoop()) return;
    for (const [id, b] of chatBubbles.entries()) {
      b.timer -= dt;
      if (b.timer <= 0) chatBubbles.delete(id);
    }

    if (isHost() && started && peers.size > 0) {
      // Auto-unblock peers whose MAP_READY took > 2.5s so nobody ever deadlocks
      const now = Date.now();
      let anyReady = false;
      for (const p of peers.values()) {
        if (!p.mapReady && now - (p.mapWaitStart || 0) > 2500) p.mapReady = true;
        if (p.mapReady) anyReady = true;
      }
      if (!anyReady) return;

      snapAccum += dt * 1000;
      if (snapAccum >= SNAP_INTERVAL_MS) {
        snapAccum = 0;
        snapSeqCounter++;
        const playersList = game.collectHostPlayersForSnap();
        const snap = SyncProtocol.encodeSnapshot({
          seq: snapSeqCounter,
          mapId: game.currentMap.id,
          seed: game.mapSeed || 1,
          floor: game.currentFloor || 1,
          bossCooldown: game.getBossCooldownSec ? game.getBossCooldownSec(game.currentMap.id) : 0,
          miniBossCooldown: game.getMiniBossCooldownSec ? game.getMiniBossCooldownSec('goblin_warlord') : 0,
          hydraCooldown: game.getMiniBossCooldownSec ? game.getMiniBossCooldownSec('swamp_hydra') : 0,
          scorpionCooldown: game.getMiniBossCooldownSec ? game.getMiniBossCooldownSec('swamp_scorpion_boss') : 0,
          boneDragonCooldown: game.getMiniBossCooldownSec ? game.getMiniBossCooldownSec('bone_dragon') : 0,
          desertStalkerCooldown: game.getMiniBossCooldownSec ? game.getMiniBossCooldownSec('desert_stalker') : 0,
          stalkerDarknessActive: !!(game.isStalkerDarknessActive && game.isStalkerDarknessActive()),
          riftState: game.riftState,
          players: playersList,
          enemies: game.enemies,
          summons: game.summons,
          projs: game.projs,
          eProjs: game.eProjs,
          telegraphs: game.telegraphs,
          zones: game.zones,
          monolith: game.monolith,
          activeEvent: game.activeEvent,
          portalVote: game.portalVote
        });
        hostSend(snap);
      }
    } else if (isClient() && started) {
      NetInterpolator.update(dt);
      if (game.p) NetInterpolator.reconcileLocal(game.p, localId, dt, game.currentMap ? game.currentMap.id : 0);
      inputAccum += dt * 1000;

      let mx = Input.joyX, my = Input.joyY;
      if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
      if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
      if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
      if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
      const atkOn = !!(Input.atk || Input.keys['j'] || (game.autoAtk && game.hasClientAutoAtkTarget && game.hasClientAutoAtkTarget()));
      const fOn = !!(Input.keys['f'] || pendingClientActions.f);
      const hasAction = !!(pendingClientActions.q || pendingClientActions.e || pendingClientActions.r || pendingClientActions.d);
      const sig = `${Math.round(mx * 10)},${Math.round(my * 10)},${atkOn ? 1 : 0},${fOn ? 1 : 0}`;
      const changed = sig !== lastInputSig;

      if (inputAccum >= INPUT_INTERVAL_MS || hasAction || changed) {
        inputAccum = 0;
        lastInputSig = sig;
        const pkt = SyncProtocol.encodeInput({
          dx: mx, dy: my, aim: game.getAim(),
          atkHeld: atkOn, atk: atkOn, dash: pendingClientActions.d,
          q: pendingClientActions.q, e: pendingClientActions.e, r: pendingClientActions.r,
          f: fOn,
          cx: game.p ? game.p.x : 0, cy: game.p ? game.p.y : 0
        });
        pkt._dir = 'c2h';
        pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };
        clientSend(pkt);
      }
    }
  }

  function disconnect(silent = false) {
    if (isHost() && roomCode) { try { hostSend({ t: 'HBYE' }); } catch (e) {} }
    else if (isClient() && roomCode) { try { clientSend({ t: 'BYE', _dir: 'c2h' }); } catch (e) {} }

    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (bgHostTimer) { clearInterval(bgHostTimer); bgHostTimer = null; }
    if (helloRetryTimer) { clearInterval(helloRetryTimer); helloRetryTimer = null; }
    connecting = false;
    clientJoined = false;
    coopCountedThisSession = false;
    awaitingMapReady = false;
    lastInputSig = '';
    if (mqttClient) { try { mqttClient.close(); } catch (e) {} mqttClient = null; }
    if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }

    peers.clear();
    role = 'solo'; roomCode = ''; started = false; lobbyRoster = []; pingMs = 0;
    transportLabel = ''; lastHostSeen = 0;
    lastTxBytesPerSec = 0; lastRxBytesPerSec = 0; lastPktsPerSec = 0;
    txBytesWindow = 0; rxBytesWindow = 0; pktCountWindow = 0;
    remoteAvatars.clear(); chatBubbles.clear();
    NetInterpolator.reset();
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.clear();
    if (!silent) {
      setStatus('', false);
      if (typeof UI !== 'undefined') UI.toast('🔌 Đã rời phòng Co-op, trở về chế độ Chơi Đơn (Solo).', 'text-slate-300');
    }
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('beforeunload', () => {
      if (isCoop()) disconnect(true);
    });
  }

  function getInviteLink() {
    if (!roomCode || typeof window === 'undefined') return '';
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      return url.toString();
    } catch (e) { return roomCode; }
  }

  function getAutoJoinRoomFromURL() {
    if (typeof window === 'undefined') return null;
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('room');
    } catch (e) { return null; }
  }

  function getDiagnostics() {
    rollDiagWindow();
    const tier = isHost() ? 'green' : (pingMs < 60 ? 'green' : pingMs <= 150 ? 'yellow' : 'red');
    return {
      role,
      pingMs: isHost() ? 0 : pingMs,
      fps: measuredFps,
      txBps: lastTxBytesPerSec,
      rxBps: lastRxBytesPerSec,
      pktsPerSec: lastPktsPerSec,
      tier,
      transport: transportLabel
    };
  }

  return {
    ICE_SERVERS,
    PEERJS_CONFIG,
    HEARTBEAT_MS,
    STALE_TIMEOUT_MS,
    SNAP_INTERVAL_MS,
    isCoop, isHost, isClient,
    createRoom, joinRoom, hostStartGame, markHostStartedFromBattle,
    clientSetReady, reenterClientBattle, syncMyProfile, syncHeroStats, getMyProfile, applyPeerProfileFields, sendClientAction, notifyClientHeal, notifyMapReady, requestMapChange, requestDomainChange,
    disconnect, tick, recordFrameForFps, sendChat, showChatBubble, queueClientAction,
    emitChangeMap, emitMapChange, emitEnterDomain, emitExitDomain, emitDomainState, emitBossSpawn, emitSkillCast, emitCombatVfx, emitDmgPopup, emitVfxHit, emitVfxAoe,
    emitDungeonState, emitBossForeshadow, emitBossRitual, emitBossDefeated, emitSandstormStatus, emitPlayerTeleport,
    emitPersonalLoot, emitHubSubZone, emitStorySync, emitHouseLayout, emitTeamBuff, emitDowned, emitRevived,
    getInviteLink, getAutoJoinRoomFromURL, getDiagnostics,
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
    getTransport: () => transportLabel,
    isStarted: () => started,
    _mqtt: { buildConnectPacket, buildSubscribePacket, buildPublishPacket, MiniMqttClient }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetMgr;
}
