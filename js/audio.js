/* ============================================================================
   WEB AUDIO API SYNTHESIZED SFX + AMBIENT FANTASY BGM ENGINE
   ============================================================================ */
const SFX = {
  ctx: null,
  on: true,
  bgmOn: false,
  bgmTimer: null,
  bgmStep: 0,

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  toggle() {
    this.on = !this.on;
    const b = document.getElementById('btnSfx');
    if (b) b.textContent = this.on ? '🔊' : '🔇';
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
      if (typeof UI !== 'undefined') UI.toast('🎵 Đã bật nhạc nền Fantasy!', 'text-amber-300');
    } else if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  },

  startBgmLoop() {
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    // Atmospheric D-minor fantasy pentatonic progression
    const scale = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 659.25, 523.25];
    const bass = [146.83, 146.83, 116.54, 130.81];
    this.bgmTimer = setInterval(() => {
      if (!this.bgmOn || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const note = scale[this.bgmStep % scale.length];
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(note, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + 0.44);

      if (this.bgmStep % 4 === 0) {
        const bo = this.ctx.createOscillator(), bg = this.ctx.createGain();
        bo.type = 'sine';
        bo.frequency.setValueAtTime(bass[(this.bgmStep / 4) % bass.length], t);
        bg.gain.setValueAtTime(0.0001, t);
        bg.gain.linearRampToValueAtTime(0.032, t + 0.08);
        bg.gain.exponentialRampToValueAtTime(0.0008, t + 1.1);
        bo.connect(bg); bg.connect(this.ctx.destination);
        bo.start(t); bo.stop(t + 1.15);
      }
      this.bgmStep++;
    }, 380);
  },

  play(type, p = 0) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.connect(g);
    g.connect(this.ctx.destination);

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
    }
  }
};
