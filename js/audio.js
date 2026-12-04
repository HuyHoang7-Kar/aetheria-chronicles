/* ============================================================================
   WEB AUDIO API SYNTHESIZED SFX + PER-MAP PROCEDURAL BGM ENGINE (7 BIOMES)
   ============================================================================ */
const SFX = {
  ctx: null,
  on: true,
  bgmOn: false,
  sfxVol: 1.0,
  bgmVol: 0.8,
  bgmTimer: null,
  bgmStep: 0,
  currentTrackId: 0,
  MIN_SFX_INTERVAL_MS: 55,
  MAX_CONCURRENT_SFX: 6,
  _lastPlayByType: Object.create(null),
  _activeVoices: [],
  _voiceFree: [],
  _voiceSeq: 0,
  _sfxBus: null,

  setSfxVol(v) {
    this.sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
    this.on = this.sfxVol > 0.01;
    if (this._sfxBus && this.ctx) {
      this._sfxBus.gain.setValueAtTime(this.sfxVol, this.ctx.currentTime);
    }
    const b = document.getElementById('btnSfx');
    if (b) b.textContent = this.on ? '🔊' : '🔇';
  },

  setBgmVol(v) {
    this.bgmVol = Math.max(0, Math.min(1, Number(v) || 0));
  },

  // Distinct musical scale, wave & tempo per Map (0=Hub, 1..7=Chapters, 8=Endless Rift)
  TRACKS: {
    0: { tempo: 460, wave: 'sine',     scale: [261.63, 329.63, 392.0, 523.25, 493.88, 392.0, 329.63, 293.66], bass: [130.81, 146.83, 164.81, 130.81] }, // Sanctuary Harp
    1: { tempo: 380, wave: 'triangle', scale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 440.0, 392.0],  bass: [146.83, 146.83, 196.0, 164.81] },  // Meadow Flute
    2: { tempo: 420, wave: 'sine',     scale: [246.94, 293.66, 311.13, 369.99, 392.0, 311.13, 293.66, 246.94],bass: [123.47, 116.54, 130.81, 123.47] }, // Mystic Swamp
    3: { tempo: 340, wave: 'triangle', scale: [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 369.99, 311.13], bass: [146.83, 155.56, 146.83, 130.81] }, // Desert Phrygian
    4: { tempo: 320, wave: 'triangle', scale: [246.94, 293.66, 329.63, 369.99, 440.0, 369.99, 311.13, 246.94], bass: [123.47, 146.83, 110.0, 123.47] }, // Vampire Island Gothic Sea
    5: { tempo: 270, wave: 'sawtooth', scale: [220.0, 233.08, 293.66, 329.63, 349.23, 293.66, 233.08, 220.0], bass: [110.0, 116.54, 98.0, 110.0] },      // Volcanic Drum
    6: { tempo: 410, wave: 'sine',     scale: [523.25, 587.33, 659.25, 783.99, 698.46, 587.33, 523.25, 493.88],bass: [174.61, 164.81, 146.83, 130.81] }, // Frost Chimes
    7: { tempo: 310, wave: 'sawtooth', scale: [196.0, 207.65, 246.94, 293.66, 311.13, 246.94, 207.65, 185.0], bass: [98.0, 92.5, 87.31, 98.0] },         // Void Abyss
    8: { tempo: 240, wave: 'triangle', scale: [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63],   bass: [110.0, 130.81, 146.83, 110.0] }      // Endless Rift Rush
  },

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx) {
      if (!this._sfxBus) {
        this._sfxBus = this.ctx.createGain();
        this._sfxBus.gain.setValueAtTime(this.sfxVol, this.ctx.currentTime);
        this._sfxBus.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    }
  },

  _pruneVoices(nowMs) {
    const arr = this._activeVoices;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (nowMs >= arr[i].endMs) {
        const removed = arr[i];
        const last = arr.pop();
        if (i < arr.length) arr[i] = last;
        if (this._voiceFree.length < 16) this._voiceFree.push(removed);
      }
    }
  },

  _releaseVoiceById(vid) {
    const arr = this._activeVoices;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].id === vid) {
        const removed = arr[i];
        const last = arr.pop();
        if (i < arr.length) arr[i] = last;
        if (this._voiceFree.length < 16) this._voiceFree.push(removed);
        return;
      }
    }
  },

  toggle() {
    this.on = !this.on;
    const b = document.getElementById('btnSfx');
    if (b) b.textContent = this.on ? '🔊' : '🔇';
  },

  setTrack(mapId) {
    this.currentTrackId = this.TRACKS[mapId] ? mapId : 0;
    if (this.bgmOn) this.startBgmLoop();
  },

  toggleBgm() {
    this.bgmOn = !this.bgmOn;
    const b = document.getElementById('btnBgm');
    if (b) {
      b.className = this.bgmOn
        ? 'rpg-btn px-2 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold'
        : 'rpg-btn px-2 py-1 rounded-xl bg-slate-700 text-slate-300 text-xs font-extrabold';
    }
    if (this.bgmOn) {
      this.init();
      this.startBgmLoop();
      if (typeof UI !== 'undefined') UI.toast('🎵 Đã bật nhạc nền riêng theo từng vùng đất!', 'text-amber-300');
    } else if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  },

  startBgmLoop() {
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    const tr = this.TRACKS[this.currentTrackId] || this.TRACKS[0];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.bgmOn || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const note = tr.scale[this.bgmStep % tr.scale.length];
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = tr.wave;
      o.frequency.setValueAtTime(note, t);
      const vol = (tr.wave === 'sawtooth' ? 0.014 : 0.024) * this.bgmVol;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (tr.tempo / 1000) * 0.95);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + (tr.tempo / 1000));

      if (this.bgmStep % 4 === 0) {
        const bo = this.ctx.createOscillator(), bg = this.ctx.createGain();
        bo.type = 'sine';
        bo.frequency.setValueAtTime(tr.bass[(this.bgmStep / 4) % tr.bass.length], t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(Math.max(0.0002, 0.03 * this.bgmVol), t + 0.08);
        bg.gain.exponentialRampToValueAtTime(0.0008, t + 1.0);
        bo.connect(bg); bg.connect(this.ctx.destination);
        bo.start(t); bo.stop(t + 1.05);
      }
      this.bgmStep++;
    }, tr.tempo);
  },

  SFX_DURATIONS_MS: {
    swing: 85, shoot: 75, freeze: 145, hit: 65, crit: 115,
    dash: 135, portal: 385, blip: 40, curse: 405, skill: 175,
    equip: 145, loot: 245, lvl: 485, boss: 455
  },

  play(type, p = 0) {
    if (!this.on || this.sfxVol <= 0.01) return false;
    const nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const lastMs = this._lastPlayByType[type];
    if (lastMs !== undefined && (nowMs - lastMs) < this.MIN_SFX_INTERVAL_MS) return false;
    this._pruneVoices(nowMs);
    if (this._activeVoices.length >= this.MAX_CONCURRENT_SFX) return false;

    this.init();
    if (!this.ctx) return false;

    this._lastPlayByType[type] = nowMs;
    const durMs = this.SFX_DURATIONS_MS[type] || 150;
    const vid = ++this._voiceSeq;
    const vEntry = this._voiceFree.pop() || {};
    vEntry.id = vid;
    vEntry.endMs = nowMs + durMs;
    this._activeVoices.push(vEntry);

    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g);
    g.connect(this._sfxBus || this.ctx.destination);
    o.onended = () => {
      try { o.disconnect(); g.disconnect(); } catch (e) {}
      this._releaseVoiceById(vid);
    };

    if (type === 'swing') {
      o.type = 'triangle'; o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.start(t); o.stop(t + 0.08);
    } else if (type === 'shoot') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(680, t); o.frequency.exponentialRampToValueAtTime(190, t + 0.07);
      g.gain.setValueAtTime(0.055, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.start(t); o.stop(t + 0.07);
    } else if (type === 'freeze') {
      o.type = 'sine'; o.frequency.setValueAtTime(1150, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.14);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.start(t); o.stop(t + 0.14);
    } else if (type === 'hit') {
      o.type = 'square'; o.frequency.setValueAtTime(175, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.06);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      o.start(t); o.stop(t + 0.06);
    } else if (type === 'crit') {
      o.type = 'sine'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(1280, t + 0.11);
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.start(t); o.stop(t + 0.11);
    } else if (type === 'dash') {
      o.type = 'sine'; o.frequency.setValueAtTime(380, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.13);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.start(t); o.stop(t + 0.13);
    } else if (type === 'portal') {
      o.type = 'sine'; o.frequency.setValueAtTime(280, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.35);
      g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      o.start(t); o.stop(t + 0.38);
    } else if (type === 'blip') {
      o.type = 'triangle'; o.frequency.setValueAtTime(520 + rand(-40, 40), t);
      g.gain.setValueAtTime(0.025, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      o.start(t); o.stop(t + 0.035);
    } else if (type === 'curse') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.38);
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.start(t); o.stop(t + 0.4);
    } else if (type === 'skill') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(580, t + 0.17);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      o.start(t); o.stop(t + 0.17);
    } else if (type === 'equip') {
      o.type = 'triangle'; o.frequency.setValueAtTime(420, t); o.frequency.setValueAtTime(640, t + 0.06);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.start(t); o.stop(t + 0.14);
    } else if (type === 'loot') {
      o.type = 'sine'; const b = 460 + p * 90;
      o.frequency.setValueAtTime(b, t); o.frequency.setValueAtTime(b * 1.25, t + 0.07);
      g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.start(t); o.stop(t + 0.24);
    } else if (type === 'lvl') {
      o.type = 'triangle';
      o.frequency.setValueAtTime(440, t); o.frequency.setValueAtTime(554, t + 0.09);
      o.frequency.setValueAtTime(659, t + 0.18); o.frequency.setValueAtTime(880, t + 0.27);
      g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      o.start(t); o.stop(t + 0.48);
    } else if (type === 'boss') {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.45);
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.start(t); o.stop(t + 0.45);
    } else {
      o.type = 'sine'; o.frequency.setValueAtTime(360, t);
      g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.start(t); o.stop(t + 0.08);
    }
    return true;
  }
};
