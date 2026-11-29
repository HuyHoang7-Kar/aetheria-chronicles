/* ============================================================================
   CO-OP NETWORK MANAGER v6.4 — ZERO-DEPENDENCY WSS MQTT RELAY + BROADCASTCHANNEL HYBRID
   - Replaces fragile WebRTC/PeerJS P2P (which fails behind Symmetric NAT / 4G / firewalls)
     with a rock-solid Pure-JS MQTT 3.1.1 over Secure WebSocket (WSS) client + instant
     same-browser BroadcastChannel bridge!
   - Multi-broker automatic failover:
       AETH-XXXX -> wss://broker.emqx.io:8084/mqtt
       AET2-XXXX -> wss://broker.hivemq.com:8884/mqtt
       AET3-XXXX -> wss://test.mosquitto.org:8081/mqtt
   - Zero backend, zero CDN download required, works on GitHub Pages HTTPS, 4G/Wi-Fi,
     strict NATs, 2 browser tabs (<1ms), and even local file://!
   ============================================================================ */
const NetMgr = (() => {
  const BROKERS = [
    { prefix: 'AETH-', name: 'EMQX WSS',      url: 'wss://broker.emqx.io:8084/mqtt' },
    { prefix: 'AET2-', name: 'HiveMQ WSS',    url: 'wss://broker.hivemq.com:8884/mqtt' },
    { prefix: 'AET3-', name: 'Mosquitto WSS', url: 'wss://test.mosquitto.org:8081' }
  ];
  const LOCAL_BC_NAME = 'aetheria_coop_local_v64';
  const SNAP_INTERVAL_MS = 60;  // ~16.6 Hz Host-Authoritative snapshots (smooth with 60 FPS Lerp)
  const INPUT_INTERVAL_MS = 50; // 20 Hz Client inputs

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
    // Protocol Name "MQTT", Level 4 (3.1.1), Flags 0x02 (CleanSession), KeepAlive 60s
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
    body[2 + t.length] = 0x00; // QoS 0
    return buildPacket(0x82, body);
  }

  function buildPublishPacket(topic, payloadStr) {
    const t = encodeMqttStr(topic);
    const p = strToUtf8(payloadStr);
    const body = new Uint8Array(t.length + p.length);
    body.set(t, 0);
    body.set(p, t.length);
    return buildPacket(0x30, body); // QoS 0
  }

  /** Lightweight MQTT-over-WSS client handling fragmentation, coalescing & keep-alive */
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
          try {
            this.ws.send(buildConnectPacket(this.clientId));
          } catch (e) {
            done(false, e);
          }
        };

        this.ws.onmessage = ev => {
          const d = ev.data;
          let chunk = null;
          if (ArrayBuffer.isView(d)) {
            chunk = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
          } else if (d && typeof d.byteLength === 'number') {
            chunk = new Uint8Array(d);
          }
          if (!chunk || !chunk.length) return;
          // Append to rxBuf
          const merged = new Uint8Array(this.rxBuf.length + chunk.length);
          merged.set(this.rxBuf, 0);
          merged.set(chunk, this.rxBuf.length);
          this.rxBuf = merged;

          // Parse all complete MQTT packets currently buffered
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
      if (!this.connected || !this.ws || this.ws.readyState !== 1) return;
      try { this.ws.send(buildPublishPacket(topic, typeof obj === 'string' ? obj : JSON.stringify(obj))); } catch (e) {}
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

  // Host state: peerId -> { id, name, heroId, lv, cp, ready, avatarUrl, input, lastSeen, via }
  const peers = new Map();
  // Client state
  let lobbyRoster = [];
  let lastHostSeen = 0;
  let clientJoined = false;
  let coopCountedThisSession = false;
  const remoteAvatars = new Map(); // peerId -> HTMLImageElement
  const chatBubbles = new Map();   // peerId -> { text, timer }
  let snapAccum = 0;
  let inputAccum = 0;
  let pingTimer = null;
  let bgHostTimer = null;
  let helloRetryTimer = null;
  let pendingClientActions = { q: 0, e: 0, r: 0, d: 0, f: 0 };

  function isCoop() { return role === 'host' || role === 'client'; }
  function isHost() { return role === 'host'; }
  function isClient() { return role === 'client'; }

  function genLocalId() {
    return 'p_' + Math.random().toString(36).slice(2, 8) + '_' + (Date.now() % 10000);
  }

  function roomTopics(code) {
    const clean = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    return {
      c2h: `aetheria/v64/${clean}/c2h`,
      h2c: `aetheria/v64/${clean}/h2c`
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
    const img = new Image();
    img.onload = () => remoteAvatars.set(peerId, img);
    img.src = dataUrl;
  }

  function getMyProfile() {
    const hId = Account.activeHeroId || 'kael';
    const hd = Account.heroes[hId];
    const st = hd ? (hd.stats || Account.computeHeroStats(hId)) : { cp: 100, maxHp: 220, atk: 24, spd: 215, atkSpd: 1.6, ranged: false, range: 95, weaponShape: 'arc', weaponType: 'Kiếm Đơn' };
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    return {
      n: localName || getHeroDef(hId).name,
      h: hId,
      lv: hd ? hd.level : 1,
      cp: st.cp || 100,
      hp: Math.round(st.maxHp || 220),
      atk: Math.round(st.atk || 24),
      spd: Math.round(st.spd || 215),
      as: Math.round((st.atkSpd || 1.6) * 100),
      rg: st.ranged ? 1 : 0,
      rng: Math.round(st.range || 95),
      sh: st.weaponShape || 'arc',
      wt: st.weaponType || 'Kiếm Đơn',
      wr: wep ? wep.rarity : 0,
      ws: wep ? (wep.customSprite || '') : '',
      av: getLocalAvatarCompressed()
    };
  }

  function openLocalBC(handler) {
    if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      localBC = new BroadcastChannel(LOCAL_BC_NAME);
      localBC.onmessage = ev => {
        const d = ev.data;
        if (!d || d._rc !== roomCode || d._from === localId) return;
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
    if (localBC) { try { localBC.postMessage(msg); } catch (e) {} }
    if (mqttClient && mqttClient.connected) {
      // Only send over WSS if at least 1 non-local peer exists, or for lobby/control packets
      const needWss = pkt.t !== 'N' || [...peers.values()].some(p => p.via !== 'local');
      if (needWss) mqttClient.publish(roomTopics(roomCode).h2c, msg);
    }
  }

  /** Send packet from Client -> Host */
  function clientSend(pkt) {
    const msg = { ...pkt, _dir: 'c2h', _from: localId, _rc: roomCode };
    if (transportLabel === 'local') {
      if (localBC) { try { localBC.postMessage(msg); } catch (e) {} }
      return;
    }
    if (mqttClient && mqttClient.connected) {
      mqttClient.publish(roomTopics(roomCode).c2h, msg);
    } else if (localBC) {
      try { localBC.postMessage(msg); } catch (e) {}
    }
  }

  /* ==================== CREATE ROOM (HOST) ==================== */
  async function createRoom(playerName) {
    if (connecting) return;
    connecting = true;
    try {
      disconnect(true);
      localId = genLocalId();
      localName = (playerName || '').trim() || getHeroDef(Account.activeHeroId).name;
      const suffix = SyncProtocol.generateRoomCode().replace(/^AETH-/, '');

      // Try public WSS MQTT brokers in order (EMQX -> HiveMQ -> Mosquitto)
      let connectedBroker = null;
      for (let i = 0; i < BROKERS.length; i++) {
        const br = BROKERS[i];
        setStatus(`⏳ Đang kết nối máy chủ Co-op (${br.name})...`, false);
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
      // If Host created the room while already in-game (e.g. inside Hub or a Combat Map),
      // auto-mark started = true so joining friends drop straight into battle alongside Host!
      const alreadyInGame = (typeof Game !== 'undefined') && Game.p && (
        Game.state === 'PLAYING' ||
        (Game.state === 'MODAL' && Game.prevStateBeforeModal === 'PLAYING')
      );
      started = !!alreadyInGame;
      pingMs = 0;
      transportLabel = connectedBroker ? connectedBroker.name : 'local';

      const topics = roomTopics(roomCode);
      if (mqttClient && mqttClient.connected) {
        mqttClient.onMessage = (topic, text) => {
          if (topic !== topics.c2h) return;
          let msg = null;
          try { msg = JSON.parse(text); } catch (e) { return; }
          try {
            if (msg && msg._from && msg._from !== localId) onHostReceive(msg._from, msg, 'wss');
          } catch (e) {
            if (typeof console !== 'undefined') console.warn('[Co-op Host recv err]', e);
          }
        };
        mqttClient.onClose = () => {
          if (isHost()) {
            setStatus('⚠️ Kết nối máy chủ WSS tạm ngắt — Đang giữ kênh cục bộ...', true);
          }
        };
        mqttClient.subscribe(topics.c2h);
      }

      // Always enable instant BroadcastChannel bridge alongside WSS (for 2-tab testing on 1 PC!)
      openLocalBC((msg, via) => {
        try {
          if (msg && msg._dir === 'c2h' && msg._from) onHostReceive(msg._from, msg, via);
        } catch (e) {
          if (typeof console !== 'undefined') console.warn('[Co-op Host BC err]', e);
        }
      });

      const prof = getMyProfile();
      lobbyRoster = [{ id: localId, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, av: prof.av }];
      startPingLoop();
      connecting = false;

      const modeDesc = connectedBroker
        ? `🌐 Trực tuyến qua ${connectedBroker.name} + Hỗ trợ 2 tab cùng máy`
        : '⚡ Chế độ Cục bộ (2 tab cùng trình duyệt — không kết nối được máy chủ WSS)';
      setStatus(`✅ Phòng ${roomCode} đã sẵn sàng! (${modeDesc})`, !connectedBroker);
      UI.toast(`🌐 Đã tạo phòng ${roomCode}! Chia sẻ mã hoặc Link mời bạn bè.`, 'text-emerald-300');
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
    if (msg.h) p.heroId = msg.h;
    if (msg.lv) p.lv = msg.lv;
    if (msg.cp) p.cp = msg.cp;
    if (msg.hp) p.maxHp = msg.hp;
    if (msg.atk) p.atk = msg.atk;
    if (msg.spd) p.spd = msg.spd;
    if (msg.as) p.atkSpd = msg.as / 100;
    if (msg.rg !== undefined) p.ranged = !!msg.rg;
    if (msg.rng) p.range = msg.rng;
    if (msg.sh) p.weaponShape = msg.sh;
    if (msg.wt) p.weaponType = msg.wt;
    if (msg.wr !== undefined) p.weaponRarity = msg.wr;
    if (msg.ws !== undefined) p.weaponSprite = msg.ws;
    if (msg.av) { p.avatarUrl = msg.av; registerRemoteAvatar(p.id, msg.av); }
  }

  function onHostReceive(pid, msg, via) {
    if (!isHost() || !msg || typeof msg !== 'object') return;
    if (msg.t === 'BYE') { handleClientLeft(pid); return; }

    const curMapId = (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0;
    let p = peers.get(pid);
    if (!p) {
      if (msg.t !== 'H') return;
      if (peers.size >= SyncProtocol.MAX_PLAYERS - 1) {
        hostSend({ t: 'ERR', msg: 'Phòng đã đầy (tối đa 4 người)!' }, pid);
        return;
      }
      p = {
        id: pid, name: msg.n || 'Đấu Sĩ', heroId: msg.h || 'kael', lv: msg.lv || 1, cp: msg.cp || 100,
        maxHp: msg.hp || 0, atk: msg.atk || 0, spd: msg.spd || 0, atkSpd: msg.as ? msg.as / 100 : 1.7,
        ranged: !!msg.rg, range: msg.rng || 95, weaponShape: msg.sh || 'arc',
        ready: false, avatarUrl: null, via: via || 'wss', lastSeen: Date.now(),
        weaponType: msg.wt || 'Kiếm Đơn', weaponRarity: msg.wr || 0, weaponSprite: msg.ws || '',
        input: { mx: 0, my: 0, a: 0, atk: false, q: false, e: false, r: false, d: false, f: false, cx: 0, cy: 0, hasPos: false }
      };
      applyPeerProfileFields(p, msg);
      peers.set(pid, p);
      UI.toast(`🎉 ${p.name} (${getHeroDef(p.heroId).name}) đã vào phòng!`, 'text-sky-300');
      hostSend({ t: 'W', rc: roomCode, st: started, m: curMapId }, pid);
      broadcastLobby();
      if (started && typeof Game !== 'undefined' && Game.p) {
        Game.spawnCoopClientHero(p);
        hostSend({ t: 'S', m: curMapId }, pid);
      }
      if (UI.currentModal === 'coop') UI.renderCoopModal();
      return;
    }

    p.lastSeen = Date.now();
    if (via === 'local') p.via = 'local'; // prefer zero-latency local channel if same browser!

    if (msg.t === 'H') {
      applyPeerProfileFields(p, msg);
      hostSend({ t: 'W', rc: roomCode, st: started, m: curMapId }, pid);
      broadcastLobby();
      if (started && typeof Game !== 'undefined' && Game.p) {
        if (!Game.coopPlayers.has(pid)) Game.spawnCoopClientHero(p);
        else Game.updateCoopClientHeroStats(p);
        hostSend({ t: 'S', m: curMapId }, pid);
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
    } else if (msg.t === 'I') {
      const prev = p.input || {};
      p.input = {
        mx: (msg.mx || 0) / 100, my: (msg.my || 0) / 100, a: (msg.a || 0) / 100,
        atk: !!msg.atk,
        // OR-latch discrete skill/dash triggers so a follow-up packet never drops them before Host ticks!
        q: !!(prev.q || msg.q),
        e: !!(prev.e || msg.e),
        r: !!(prev.r || msg.r),
        d: !!(prev.d || msg.d),
        f: !!msg.f,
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
      const tMap = typeof getMapDef === 'function' ? getMapDef(msg.m || 0) : { name: 'Bản đồ ' + (msg.m || 0) };
      UI.toast(`🗺️ ${p.name} đề xuất chuyển sang ${tMap.name}! Chủ phòng bấm [M] để đưa cả đội đi.`, 'text-cyan-300');
    } else if (msg.t === 'C') {
      showChatBubble(pid, msg.msg);
      hostSend({ t: 'C', id: pid, n: p.name, msg: msg.msg });
    } else if (msg.t === 'P') {
      hostSend({ t: 'Q', ts: msg.ts, st: started, m: curMapId }, pid);
    }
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

  function broadcastLobby() {
    if (!isHost()) return;
    const prof = getMyProfile();
    lobbyRoster = [{ id: localId, n: prof.n, h: prof.h, lv: prof.lv, r: true, host: true, av: prof.av }];
    for (const p of peers.values()) {
      lobbyRoster.push({ id: p.id, n: p.name, h: p.heroId, lv: p.lv, r: p.ready, host: false, av: p.avatarUrl });
    }
    hostSend({ t: 'L', rc: roomCode, st: started, m: (typeof Game !== 'undefined' && Game.currentMap) ? Game.currentMap.id : 0, p: lobbyRoster });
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
    if (!coopCountedThisSession) {
      coopCountedThisSession = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
    }

    const wasPlaying = (typeof Game !== 'undefined') && (Game.state === 'PLAYING' || (Game.state === 'MODAL' && Game.prevStateBeforeModal === 'PLAYING'));
    closeCoopModalSafely();

    let targetMap = 0;
    if (typeof Game !== 'undefined') {
      if (!wasPlaying || !Game.p) {
        Account.currentMapId = Account.currentMapId || 0;
        Game.enterBattle(Account.activeHeroId, true);
      } else {
        Game.state = 'PLAYING';
      }
      targetMap = Game.currentMap ? Game.currentMap.id : 0;
      for (const p of peers.values()) {
        if (!Game.coopPlayers.has(p.id)) Game.spawnCoopClientHero(p);
        else if (Game.updateCoopClientHeroStats) Game.updateCoopClientHeroStats(p);
      }
      if (typeof UI !== 'undefined') UI.syncHeroHUD();
    }
    broadcastLobby();
    hostSend({ t: 'S', m: targetMap });
    UI.toast(`⚔️ Đã bắt đầu phiên Co-op (${peers.size + 1}/4 người)! Mã phòng: ${roomCode}`, 'text-emerald-300');
  }

  /** Called automatically when Host enters battle directly (e.g. clicking 'VÀO THÁNH ĐỊA!') */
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
    if (typeof Game !== 'undefined' && Game.p) {
      for (const p of peers.values()) {
        if (!Game.coopPlayers.has(p.id)) Game.spawnCoopClientHero(p);
      }
    }
    broadcastLobby();
    if (!wasStarted && peers.size > 0) {
      hostSend({ t: 'S', m: targetMap });
      UI.toast(`⚔️ Đã tự động bắt đầu Co-op cùng ${peers.size} đồng đội trong phòng ${roomCode}!`, 'text-emerald-300');
    }
  }

  /** Idempotent Client entry into battle — triggered by W(st:true), L(st:true), S, M, or N */
  function enterClientBattle(mapId) {
    if (!isClient()) return;
    const tgtMap = typeof mapId === 'number' ? mapId : 0;
    started = true;
    if (!coopCountedThisSession) {
      coopCountedThisSession = true;
      Account.progress.coopGames = (Account.progress.coopGames || 0) + 1;
      Account.checkAchievements();
    }
    closeCoopModalSafely();
    if (typeof Game !== 'undefined') {
      if (!Game.p || Game.state === 'SELECT' || Game.state === 'MODAL') {
        Account.currentMapId = tgtMap;
        Game.enterBattle(Account.activeHeroId, true);
      } else if (Game.currentMap && Game.currentMap.id !== tgtMap && !Game.transitioning) {
        Game.loadMapInstance(tgtMap, true);
      } else {
        Game.state = 'PLAYING';
      }
    }
    syncMyProfile();
  }

  function reenterClientBattle() {
    if (!isClient()) return;
    if (started) {
      const snap = typeof NetInterpolator !== 'undefined' ? NetInterpolator.getLastSnapshot() : null;
      enterClientBattle(snap ? snap.m : (Account.currentMapId || 0));
    } else {
      clientSend({ t: 'H', _dir: 'c2h', ...getMyProfile() });
      UI.toast('⏳ Đang chờ Chủ phòng bấm [⚔️ BẮT ĐẦU PHIÊU LƯU CO-OP!]...', 'text-amber-300');
    }
  }

  function syncMyProfile() {
    if (isClient()) {
      clientSend({ t: 'U', _dir: 'c2h', ...getMyProfile() });
    } else if (isHost()) {
      broadcastLobby();
    }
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

      setStatus(`⏳ Đang tìm phòng ${roomCode} qua ${br.name}...`, false);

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
          setStatus(`✅ Đã vào phòng ${roomCode} (${viaName === 'local' ? 'Kênh cục bộ <1ms' : br.name})!`, false);
          UI.toast(`🌐 Đã kết nối vào phòng ${roomCode}!`, 'text-emerald-300');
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
          finishErr(`Không tìm thấy phòng ${parsedCode} sau 14s. Hãy kiểm tra đúng mã phòng và đảm bảo Chủ phòng vẫn đang mở game!`);
        }, 14000);

        // 1. Open instant BroadcastChannel (connects in <1ms if Host is in another tab on same browser!)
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

        // Immediately probe same-browser Host via BroadcastChannel first!
        const sendHelloLocal = () => {
          if (!localBC) return;
          try { localBC.postMessage({ t: 'H', _dir: 'c2h', _from: localId, _rc: roomCode, ...getMyProfile() }); } catch (e) {}
        };
        sendHelloLocal();

        // 2. Connect to matching WSS MQTT Broker for real online play across any device/Wi-Fi/4G!
        const cli = new MiniMqttClient(br.url, localId);
        cliRef = cli;
        let wssReady = false;

        const sendHello = () => {
          if (settled) return;
          const helloPkt = { t: 'H', _dir: 'c2h', _from: localId, _rc: roomCode, ...getMyProfile() };
          if (localBC) { try { localBC.postMessage(helloPkt); } catch (e) {} }
          if (wssReady && mqttClient && mqttClient.connected) {
            mqttClient.publish(topics.c2h, helloPkt);
          }
        };

        try {
          await cli.connect(5500);
          if (settled) {
            cli.close();
            return;
          }
          mqttClient = cli;
          wssReady = true;
          setStatus(`⏳ Đã nối máy chủ ${br.name} — Đang chờ Chủ phòng ${roomCode} phản hồi...`, false);
          mqttClient.onSuback = () => sendHello();
          mqttClient.onMessage = (topic, text) => {
            if (topic !== topics.h2c || transportLabel === 'local') return;
            let msg = null;
            try { msg = JSON.parse(text); } catch (e) { return; }
            if (!msg || msg._from === localId) return;
            if (msg._to && msg._to !== localId) return;
            if (!settled && (msg.t === 'W' || msg.t === 'L' || msg.t === 'S' || msg.t === 'N')) {
              if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }
              finishOk(br.name);
            }
            try {
              onClientReceive(msg);
            } catch (e) {
              if (typeof console !== 'undefined') console.warn('[Co-op Client recv err]', e);
            }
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

        // Send HELLO packet over WSS & retry every 700ms until Host replies!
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
    } else if (msg.t === 'W') {
      roomCode = msg.rc || roomCode;
      if (msg.st) enterClientBattle(msg.m || 0);
      else if (UI.currentModal === 'coop') UI.renderCoopModal();
    } else if (msg.t === 'L') {
      roomCode = msg.rc || roomCode;
      lobbyRoster = msg.p || [];
      for (const rp of lobbyRoster) if (rp.av && rp.id !== localId) registerRemoteAvatar(rp.id, rp.av);
      if (msg.st && (!started || (typeof Game !== 'undefined' && Game.state === 'SELECT') || UI.currentModal === 'coop')) {
        enterClientBattle(msg.m || 0);
      } else if (UI.currentModal === 'coop') {
        UI.renderCoopModal();
      }
    } else if (msg.t === 'S') {
      enterClientBattle(msg.m || 0);
    } else if (msg.t === 'M') {
      if (!started || (typeof Game !== 'undefined' && !Game.p)) {
        enterClientBattle(msg.m || 0);
      } else if (typeof Game !== 'undefined') {
        Game.teleportToMap(msg.m, true);
      }
    } else if (msg.t === 'N') {
      NetInterpolator.applySnapshot(msg, localId);
      if (typeof Game !== 'undefined') {
        if (!started || !Game.p || Game.state === 'SELECT' || (Game.state === 'MODAL' && UI.currentModal === 'coop')) {
          enterClientBattle(msg.m || 0);
        } else if (Game.currentMap && Game.currentMap.id !== msg.m && !Game.transitioning) {
          Game.loadMapInstance(msg.m, true);
        }
      }
    } else if (msg.t === 'O') {
      const hd = Account.heroes[Account.activeHeroId];
      Account.gold += msg.g || 0;
      Account.essence += msg.es || 0;
      if (typeof Game !== 'undefined' && Game.gainExp && Game.p) Game.gainExp(hd, msg.exp || 0);
      if (msg.drop && Account.bag.length < MAX_BAG_SIZE) {
        const it = LootSys.generate(msg.lv || hd.level, null, msg.isBoss ? 3 : 4, (Account.worldTier - 1) * 28 + 25, null, Account.activeHeroId);
        Account.bag.push(it);
        if (typeof Pools !== 'undefined' && typeof Game !== 'undefined' && Game.p) {
          Pools.spawnFloat(Game.p.x, Game.p.y - 36, `+ ${it.name}`, RARITIES[it.rarity].color, 15, 1.0, false);
        }
        SFX.play('loot', it.rarity);
      }
      Account.save(false);
    } else if (msg.t === 'B') {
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
      if (msg.st && !started) enterClientBattle(msg.m || 0);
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
    if (!isClient()) return;
    const prof = getMyProfile();
    clientSend({ t: 'R', _dir: 'c2h', r: !!readyBool, ...prof });
  }

  function queueClientAction(key) {
    if (!isClient()) return;
    pendingClientActions[key] = 1;
    // Flush skills/dash immediately on next frame instead of waiting up to 50ms!
    inputAccum = INPUT_INTERVAL_MS;
  }

  function sendChat(msgText) {
    const clean = String(msgText || '').trim().slice(0, 64);
    if (!clean) return;
    showChatBubble(localId, clean);
    if (isHost()) {
      hostSend({ t: 'C', id: localId, n: localName, msg: clean });
    } else if (isClient()) {
      clientSend({ t: 'C', _dir: 'c2h', msg: clean });
    }
  }

  function showChatBubble(peerId, text) {
    chatBubbles.set(peerId, { text, timer: 4.0 });
  }

  function emitPersonalLoot(enemy, exp, gold, ess, dropItem) {
    if (!isHost() || peers.size === 0) return;
    hostSend({
      t: 'O', lv: enemy.level, isBoss: !!enemy.isBoss, isElite: !!enemy.isElite,
      exp, g: gold, es: ess, drop: !!dropItem
    });
  }

  function emitTeamBuff(hpAmt, shieldAmt, casterName) {
    if (!isHost() || peers.size === 0) return;
    hostSend({ t: 'B', hp: Math.round(hpAmt || 0), sh: Math.round(shieldAmt || 0), by: casterName });
  }

  function emitMapChange(mapId) {
    if (!isHost() || peers.size === 0) return;
    hostSend({ t: 'M', m: mapId });
  }

  function startPingLoop() {
    if (pingTimer) clearInterval(pingTimer);
    if (bgHostTimer) { clearInterval(bgHostTimer); bgHostTimer = null; }

    pingTimer = setInterval(() => {
      const now = Date.now();
      if (isClient()) {
        clientSend({ t: 'P', _dir: 'c2h', ts: now });
        if (lastHostSeen > 0 && now - lastHostSeen > 25000) {
          handleHostDisconnected();
        }
      } else if (isHost()) {
        for (const [pid, p] of peers.entries()) {
          if (now - (p.lastSeen || now) > 25000) handleClientLeft(pid);
        }
      }
    }, 2000);

    // Host Background-Tab Keep-Alive:
    // When testing 2 tabs on 1 PC and switching focus to Tab 2 (Player 2), Chrome pauses
    // requestAnimationFrame in Tab 1 (Host). This lightweight 20Hz fallback keeps Host
    // authoritative combat + snapshots alive so Player 2 can play smoothly with ZERO freeze!
    if (isHost()) {
      bgHostTimer = setInterval(() => {
        if (!isHost() || !started || peers.size === 0) return;
        if (typeof document !== 'undefined' && document.hidden && typeof Game !== 'undefined' && Game.state === 'PLAYING' && Game.p) {
          try { Game.updateCombat(0.05); } catch (e) {}
        }
      }, 50);
    }
  }

  /** Called every frame by Game.updateCombat */
  function tick(dt, game) {
    for (const [id, b] of chatBubbles.entries()) {
      b.timer -= dt;
      if (b.timer <= 0) chatBubbles.delete(id);
    }

    if (isHost() && started && peers.size > 0) {
      snapAccum += dt * 1000;
      if (snapAccum >= SNAP_INTERVAL_MS) {
        snapAccum = 0;
        const playersList = game.collectHostPlayersForSnap();
        const snap = SyncProtocol.encodeSnapshot({
          mapId: game.currentMap.id,
          bossCooldown: game.getBossCooldownSec ? game.getBossCooldownSec(game.currentMap.id) : 0,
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
        hostSend(snap);
      }
    } else if (isClient() && started) {
      NetInterpolator.update(dt);
      if (game.p) NetInterpolator.reconcileLocal(game.p, localId, dt, game.currentMap ? game.currentMap.id : 0);
      inputAccum += dt * 1000;
      if (inputAccum >= INPUT_INTERVAL_MS) {
        inputAccum = 0;
        let mx = Input.joyX, my = Input.joyY;
        if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
        if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
        if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
        if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
        const pkt = SyncProtocol.encodeInput({
          mx, my, a: game.getAim(),
          atk: Input.atk || Input.keys['j'] || (game.autoAtk && game.hasClientAutoAtkTarget && game.hasClientAutoAtkTarget()),
          q: pendingClientActions.q, e: pendingClientActions.e, r: pendingClientActions.r,
          d: pendingClientActions.d, f: Input.keys['f'] || pendingClientActions.f,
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
    if (mqttClient) { try { mqttClient.close(); } catch (e) {} mqttClient = null; }
    if (localBC) { try { localBC.close(); } catch (e) {} localBC = null; }

    peers.clear();
    role = 'solo'; roomCode = ''; started = false; lobbyRoster = []; pingMs = 0;
    transportLabel = ''; lastHostSeen = 0;
    remoteAvatars.clear(); chatBubbles.clear();
    NetInterpolator.reset();
    if (typeof Game !== 'undefined' && Game.coopPlayers) Game.coopPlayers.clear();
    if (!silent) {
      setStatus('', false);
      if (typeof UI !== 'undefined') UI.toast('🔌 Đã thoát phòng Co-op, trở về chế độ Chơi Đơn (Solo).', 'text-slate-300');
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
    } catch (e) {
      return roomCode;
    }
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
    createRoom, joinRoom, hostStartGame, markHostStartedFromBattle,
    clientSetReady, reenterClientBattle, syncMyProfile, notifyClientHeal, requestMapChange,
    disconnect, tick, sendChat, showChatBubble, queueClientAction,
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
    getTransport: () => transportLabel,
    isStarted: () => started,
    // Expose low-level MQTT codecs for automated testing
    _mqtt: { buildConnectPacket, buildSubscribePacket, buildPublishPacket, MiniMqttClient }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetMgr;
}
