'use strict';

/**
 * MobileControls: Multi-touch ARPG controls (floating left joystick + ergonomic
 * right-thumb skill arc + smart auto-aim + manual drag-aim + orientation guard).
 */
const MobileControls = {
  JOY_MAX_R: 44,
  JOY_DEADZONE: 6,
  AIM_DRAG_THRESHOLD: 12,
  AIM_DRAG_MAX_R: 32,

  _inited: false,
  _touchSeen: false,
  _lastTouchActionMs: 0,
  portraitDismissed: false,
  minimapExpanded: false,

  // Active independent touch identifiers
  leftTouchId: null,
  joyOriginX: 0,
  joyOriginY: 0,

  atkTouchId: null,
  manualAimActive: false,
  manualAimAngle: 0,

  fTouchId: null,
  holdingInteract: false,

  _cache: {},

  init() {
    if (this._inited || typeof document === 'undefined') return;
    this._inited = true;

    const markTouch = () => {
      if (!this._touchSeen) {
        this._touchSeen = true;
        this.applyModeClass();
      }
    };
    window.addEventListener('touchstart', markTouch, { passive: true });
    window.addEventListener('resize', () => this.applyModeClass());
    window.addEventListener('orientationchange', () => {
      setTimeout(() => this.applyModeClass(), 80);
    });
    if (typeof window !== 'undefined' && window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.applyModeClass());
    }
    if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', () => setTimeout(() => this.applyModeClass(), 80));
    }
    window.addEventListener('blur', () => this.resetInputs());

    this._bindJoystickZone();
    this._bindCombatButtons();
    this.applyModeClass();
  },

  getControlMode() {
    const mode = (typeof Account !== 'undefined' && Account.settings && Account.settings.controlMode) || 'auto';
    return (mode === 'always' || mode === 'off' || mode === 'auto') ? mode : 'auto';
  },

  isTouchCapable() {
    if (this._touchSeen) return true;
    if (typeof window === 'undefined') return false;
    try {
      const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      const uaMobile = !!(typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
      return coarse || uaMobile;
    } catch (e) {
      return false;
    }
  },

  isActive() {
    const mode = this.getControlMode();
    if (mode === 'always') return true;
    if (mode === 'off') return false;
    return this.isTouchCapable();
  },

  isCompactScreen() {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 960 || window.innerHeight <= 540;
  },

  applyModeClass() {
    if (typeof document === 'undefined') return;
    const active = this.isActive();
    if (document.body) {
      document.body.classList.toggle('mobile-touch-active', active);
    }
    const layer = document.getElementById('mobileCombatLayer');
    if (layer) {
      const inPlay = (typeof Game !== 'undefined' && Game.state === 'PLAYING' && !Game.decorateMode);
      layer.classList.toggle('hidden', !(active && inPlay));
    }
    this.syncHudCornerLayout(active || this.isCompactScreen());
    this.syncJoystickIdleState();
    this.syncOrientationOverlay();
  },

  syncHudCornerLayout(useMobileCorners) {
    if (typeof document === 'undefined') return;
    const card = document.getElementById('hudMinimapCard');
    const mobMount = document.getElementById('hudMobileMinimapMount');
    const deskMount = document.getElementById('hudDesktopMinimapMount');
    if (!card || !mobMount || !deskMount) return;
    const target = useMobileCorners ? mobMount : deskMount;
    if (card.parentElement !== target) target.appendChild(card);
  },

  syncJoystickIdleState() {
    if (typeof document === 'undefined') return;
    const base = document.getElementById('mobileJoyBase');
    const knob = document.getElementById('mobileJoyKnob');
    if (!base) return;
    if (this.leftTouchId === null) {
      if (this.isActive() && typeof Game !== 'undefined' && Game.state === 'PLAYING' && !Game.decorateMode) {
        base.classList.remove('hidden');
        base.classList.add('is-idle');
        base.style.left = '';
        base.style.top = '';
        if (knob) knob.style.transform = 'translate3d(0px, 0px, 0)';
      } else {
        base.classList.add('hidden');
        base.classList.remove('is-idle');
      }
    }
  },

  isTrulyPortrait() {
    if (typeof window === 'undefined') return false;
    const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    return vh > vw;
  },

  clearRotateToasts() {
    if (typeof document === 'undefined') return;
    const box = document.getElementById('toastBox');
    if (!box || !box.children) return;
    for (const child of Array.from(box.children)) {
      if (child.textContent && child.textContent.includes('xoay ngang')) child.remove();
    }
  },

  syncOrientationOverlay() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const ov = document.getElementById('orientationOverlay');
    const isPortrait = this.isTrulyPortrait();
    if (!isPortrait) {
      if (ov) ov.classList.add('hidden');
      this.clearRotateToasts();
      return;
    }
    if (!ov) return;
    const shouldWarn = (this.isActive() || this.isTouchCapable())
      && this.getControlMode() !== 'off'
      && isPortrait
      && !this.portraitDismissed;
    ov.classList.toggle('hidden', !shouldWarn);
  },

  dismissPortraitWarn() {
    this.portraitDismissed = true;
    this.syncOrientationOverlay();
  },

  async requestLandscapeFullscreen() {
    try {
      const el = document.documentElement;
      if (el) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      }
      if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch (e) {
      // Orientation lock or fullscreen can fail silently on unsupported iOS browsers
    }
    setTimeout(() => {
      this.syncOrientationOverlay();
      if (typeof UI !== 'undefined' && UI.toast && this.isTrulyPortrait()) {
        UI.toast('📱 Hãy xoay ngang điện thoại để tối ưu góc nhìn!', 'text-amber-300');
      }
    }, 160);
  },

  async toggleFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        await this.requestLandscapeFullscreen();
      }
    } catch (e) {
      // Ignore browser permission refusal
    }
  },

  toggleMinimapExpand() {
    this.minimapExpanded = !this.minimapExpanded;
    const mini = document.getElementById('minimap');
    if (!mini) return;
    mini.classList.toggle('minimap-expanded', this.minimapExpanded);
    mini.classList.toggle('minimap-compact', !this.minimapExpanded);
  },

  resetInputs() {
    this.leftTouchId = null;
    this.atkTouchId = null;
    this.fTouchId = null;
    this.holdingInteract = false;
    this.manualAimActive = false;

    if (typeof Input !== 'undefined') {
      Input.joyX = 0;
      Input.joyY = 0;
      Input.atk = false;
      if (Input.keys && Input.keys['f']) Input.keys['f'] = false;
    }

    const base = document.getElementById('mobileJoyBase');
    const knob = document.getElementById('mobileJoyKnob');
    if (base) base.classList.add('hidden');
    if (knob) knob.style.transform = 'translate3d(0px, 0px, 0)';

    const atkBtn = document.getElementById('mBtnAtk');
    const aimDot = document.getElementById('mAtkAimDot');
    if (atkBtn) atkBtn.classList.remove('is-pressed');
    if (aimDot) {
      aimDot.classList.add('hidden');
      aimDot.style.transform = '';
    }
  },

  _findTouch(touchList, id) {
    if (!touchList || id === null) return null;
    for (let i = 0; i < touchList.length; i++) {
      if (touchList[i].identifier === id) return touchList[i];
    }
    return null;
  },

  _bindJoystickZone() {
    const zone = document.getElementById('mobileJoyZone');
    const base = document.getElementById('mobileJoyBase');
    const knob = document.getElementById('mobileJoyKnob');
    if (!zone || !base || !knob) return;

    const updateJoy = (cx, cy) => {
      let dx = cx - this.joyOriginX;
      let dy = cy - this.joyOriginY;
      const d = Math.hypot(dx, dy);
      if (d > this.JOY_MAX_R) {
        dx = (dx / d) * this.JOY_MAX_R;
        dy = (dy / d) * this.JOY_MAX_R;
      }
      knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      if (d > this.JOY_DEADZONE) {
        Input.joyX = dx / this.JOY_MAX_R;
        Input.joyY = dy / this.JOY_MAX_R;
      } else {
        Input.joyX = 0;
        Input.joyY = 0;
      }
    };

    const endJoy = () => {
      this.leftTouchId = null;
      this.syncJoystickIdleState();
      if (knob) knob.style.transform = 'translate3d(0px, 0px, 0)';
      Input.joyX = 0;
      Input.joyY = 0;
    };

    zone.addEventListener('touchstart', e => {
      if (!this.isActive() || (typeof Game !== 'undefined' && Game.state !== 'PLAYING')) return;
      e.preventDefault();
      if (this.leftTouchId !== null || !e.changedTouches.length) return;
      const t = e.changedTouches[0];
      this.leftTouchId = t.identifier;
      const vw = window.innerWidth || 800;
      const vh = window.innerHeight || 450;
      this.joyOriginX = Math.max(66, Math.min(vw * 0.45, t.clientX));
      this.joyOriginY = Math.max(100, Math.min(vh - 66, t.clientY));
      base.style.left = this.joyOriginX + 'px';
      base.style.top = this.joyOriginY + 'px';
      base.classList.remove('hidden', 'is-idle');
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    window.addEventListener('touchmove', e => {
      if (this.leftTouchId === null) return;
      const t = this._findTouch(e.changedTouches, this.leftTouchId) || this._findTouch(e.touches, this.leftTouchId);
      if (t) updateJoy(t.clientX, t.clientY);
    }, { passive: true });

    const onJoyRelease = e => {
      if (this.leftTouchId === null) return;
      if (this._findTouch(e.changedTouches, this.leftTouchId)) endJoy();
    };
    window.addEventListener('touchend', onJoyRelease, { passive: true });
    window.addEventListener('touchcancel', onJoyRelease, { passive: true });
  },

  _flashPress(el) {
    if (!el) return;
    el.classList.add('is-pressed');
    setTimeout(() => el.classList.remove('is-pressed'), 120);
  },

  _bindDiscreteBtn(elId, fn) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.addEventListener('touchstart', e => {
      e.preventDefault();
      e.stopPropagation();
      this._lastTouchActionMs = Date.now();
      this._flashPress(el);
      fn();
    }, { passive: false });
    el.addEventListener('click', e => {
      if (Date.now() - this._lastTouchActionMs < 450) return;
      this._flashPress(el);
      fn();
    });
  },

  _bindCombatButtons() {
    this._bindDiscreteBtn('mBtnQ', () => { if (typeof Game !== 'undefined') Game.castSkill('Q'); });
    this._bindDiscreteBtn('mBtnE', () => { if (typeof Game !== 'undefined') Game.castSkill('E'); });
    this._bindDiscreteBtn('mBtnR', () => { if (typeof Game !== 'undefined') Game.castSkill('R'); });
    this._bindDiscreteBtn('mBtnDash', () => { if (typeof Game !== 'undefined') Game.tryDash(); });
    this._bindDiscreteBtn('mBtnAutoAim', () => { if (typeof Game !== 'undefined' && Game.toggleAutoAim) Game.toggleAutoAim(); });
    this._bindDiscreteBtn('mBtnPot', () => { if (typeof Game !== 'undefined') Game.useAlchemyPotion('potion_hp'); });
    this._bindDiscreteBtn('mBtnOasis', () => { if (typeof Game !== 'undefined' && Game.useOasisElixir) Game.useOasisElixir(); });
    this._bindDiscreteBtn('mPotToggleBtn', () => {
      this._potShowAll = !this._potShowAll;
      this.syncHUD();
    });
    const potIds = ['potion_hp', 'potion_mp', 'potion_patk', 'potion_matk', 'potion_aspd'];
    for (let i = 0; i < potIds.length; i++) {
      const pid = potIds[i];
      this._bindDiscreteBtn(`mPotSlot_${i + 1}`, () => {
        if (typeof Game !== 'undefined' && Game.useAlchemyPotion) Game.useAlchemyPotion(pid);
      });
    }

    this._bindAttackButton();
    this._bindInteractButton();
  },

  _bindAttackButton() {
    const btn = document.getElementById('mBtnAtk');
    const aimDot = document.getElementById('mAtkAimDot');
    if (!btn) return;

    let originX = 0, originY = 0;

    const updateAimDrag = (cx, cy) => {
      let dx = cx - originX;
      let dy = cy - originY;
      const d = Math.hypot(dx, dy);
      if (d >= this.AIM_DRAG_THRESHOLD) {
        this.manualAimActive = true;
        this.manualAimAngle = Math.atan2(dy, dx);
        const cap = Math.min(d, this.AIM_DRAG_MAX_R);
        if (aimDot) {
          aimDot.classList.remove('hidden');
          aimDot.style.transform = `translate3d(${(Math.cos(this.manualAimAngle) * cap).toFixed(1)}px, ${(Math.sin(this.manualAimAngle) * cap).toFixed(1)}px, 0)`;
        }
      } else if (d < 8) {
        this.manualAimActive = false;
        if (aimDot) aimDot.classList.add('hidden');
      }
    };

    const endAtk = () => {
      this.atkTouchId = null;
      this.manualAimActive = false;
      Input.atk = false;
      btn.classList.remove('is-pressed');
      if (aimDot) {
        aimDot.classList.add('hidden');
        aimDot.style.transform = '';
      }
    };

    btn.addEventListener('touchstart', e => {
      e.preventDefault();
      e.stopPropagation();
      this._lastTouchActionMs = Date.now();
      if (!e.changedTouches.length) return;
      const t = e.changedTouches[0];
      if (this.atkTouchId === null) {
        this.atkTouchId = t.identifier;
        const rect = btn.getBoundingClientRect ? btn.getBoundingClientRect() : { left: t.clientX - 38, top: t.clientY - 38, width: 76, height: 76 };
        originX = rect.left + rect.width / 2;
        originY = rect.top + rect.height / 2;
        this.manualAimActive = false;
      }
      Input.atk = true;
      btn.classList.add('is-pressed');
      if (typeof Game !== 'undefined') Game.onManualAttackPress();
    }, { passive: false });

    window.addEventListener('touchmove', e => {
      if (this.atkTouchId === null) return;
      const t = this._findTouch(e.changedTouches, this.atkTouchId) || this._findTouch(e.touches, this.atkTouchId);
      if (t) updateAimDrag(t.clientX, t.clientY);
    }, { passive: true });

    const onAtkEnd = e => {
      if (this.atkTouchId === null) return;
      if (this._findTouch(e.changedTouches, this.atkTouchId)) endAtk();
    };
    window.addEventListener('touchend', onAtkEnd, { passive: true });
    window.addEventListener('touchcancel', onAtkEnd, { passive: true });

    // Mouse fallback for desktop preview with Control Mode = 'always'
    btn.addEventListener('mousedown', e => {
      if (Date.now() - this._lastTouchActionMs < 450) return;
      e.preventDefault();
      Input.atk = true;
      btn.classList.add('is-pressed');
      if (typeof Game !== 'undefined') Game.onManualAttackPress();
    });
    window.addEventListener('mouseup', () => {
      if (this.atkTouchId === null && Input.atk) {
        Input.atk = false;
        btn.classList.remove('is-pressed');
      }
    });
  },

  _bindInteractButton() {
    const btn = document.getElementById('mBtnInteract');
    if (!btn) return;

    const pressStart = () => {
      this.holdingInteract = true;
      if (typeof Input !== 'undefined' && Input.keys) Input.keys['f'] = true;
      btn.classList.add('is-pressed');
      const ctx = this.getContextInteract();
      if (ctx && ctx.kind !== 'revive' && typeof Game !== 'undefined') {
        if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient()) NetMgr.queueClientAction('f');
        Game.triggerInteract();
      }
    };

    const pressEnd = () => {
      this.fTouchId = null;
      this.holdingInteract = false;
      if (typeof Input !== 'undefined' && Input.keys) Input.keys['f'] = false;
      btn.classList.remove('is-pressed');
    };

    btn.addEventListener('touchstart', e => {
      e.preventDefault();
      e.stopPropagation();
      this._lastTouchActionMs = Date.now();
      if (this.fTouchId === null && e.changedTouches.length) {
        this.fTouchId = e.changedTouches[0].identifier;
      }
      pressStart();
    }, { passive: false });

    const onEnd = e => {
      if (this.fTouchId === null) return;
      if (this._findTouch(e.changedTouches, this.fTouchId)) pressEnd();
    };
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });

    btn.addEventListener('mousedown', e => {
      if (Date.now() - this._lastTouchActionMs < 450) return;
      e.preventDefault();
      pressStart();
    });
    window.addEventListener('mouseup', () => {
      if (this.fTouchId === null && this.holdingInteract) pressEnd();
    });
  },

  /**
   * Smart Auto-Aim for Mobile:
   * 1) Manual drag on Attack button overrides auto-aim cleanly.
   * 2) Prioritize Boss in range, else nearest living enemy or Rift Crystal.
   * 3) Fallback to movement vector direction or hero facing.
   */
  getSmartAim(p) {
    if (!p) return 0;
    if (this.manualAimActive) return this.manualAimAngle;

    const hd = (typeof Account !== 'undefined' && Account.heroes) ? Account.heroes[p.id] : null;
    const baseRange = (hd && hd.stats && hd.stats.range) ? hd.stats.range : 120;
    const searchRange = Math.max(baseRange + 260, 640);

    const enemyList = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined')
      ? [...NetInterpolator.getRemoteEnemies().values()]
      : ((typeof Game !== 'undefined' && Game.enemies) ? Game.enemies : []);

    let bestBoss = null, bestBossD = searchRange;
    let bestMob = null, bestMobD = searchRange;

    for (let i = 0; i < enemyList.length; i++) {
      const e = enemyList[i];
      if (!e || e.hp <= 0) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (e.isBoss) {
        if (d < bestBossD) { bestBossD = d; bestBoss = e; }
      } else if (d < bestMobD) {
        bestMobD = d; bestMob = e;
      }
    }

    const cEv = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient() && typeof NetInterpolator !== 'undefined' && NetInterpolator.getEventView)
      ? NetInterpolator.getEventView()
      : null;
    const crystals = (cEv && cEv.k === 'meteor_storm')
      ? (cEv.cr || [])
      : (typeof Game !== 'undefined' && Game.activeEvent && Game.activeEvent.type === 'meteor_storm' ? (Game.activeEvent.crystals || []) : []);
    for (let i = 0; i < crystals.length; i++) {
      const cr = crystals[i];
      if (!cr || cr.hp <= 0) continue;
      const d = Math.hypot(cr.x - p.x, cr.y - p.y);
      if (d < bestMobD) { bestMobD = d; bestMob = cr; }
    }

    const target = bestBoss || bestMob;
    if (target) return Math.atan2(target.y - p.y, target.x - p.x);

    let mx = (typeof Input !== 'undefined') ? (Input.joyX || 0) : 0;
    let my = (typeof Input !== 'undefined') ? (Input.joyY || 0) : 0;
    if (typeof Input !== 'undefined' && Input.keys) {
      if (Input.keys['w'] || Input.keys['arrowup']) my -= 1;
      if (Input.keys['s'] || Input.keys['arrowdown']) my += 1;
      if (Input.keys['a'] || Input.keys['arrowleft']) mx -= 1;
      if (Input.keys['d'] || Input.keys['arrowright']) mx += 1;
    }
    if (Math.hypot(mx, my) > 0.08) return Math.atan2(my, mx);
    if (p.dir === 'up') return -Math.PI / 2;
    if (p.dir === 'down') return Math.PI / 2;
    if (p.dir === 'left') return Math.PI;
    return (p.facing !== undefined && p.facing < 0) ? Math.PI : 0;
  },

  getContextInteract() {
    if (typeof Game === 'undefined' || Game.state !== 'PLAYING' || !Game.p) return null;
    const p = Game.p;

    // 1) Downed Co-op Teammate Revival Priority
    if (!p.downed) {
      const isCli = (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient());
      const mates = isCli
        ? (typeof NetInterpolator !== 'undefined' ? NetInterpolator.getRemotePlayers().values() : [])
        : (Game.coopPlayers ? Game.coopPlayers.values() : []);
      for (const tm of mates) {
        if (tm && tm.downed && Math.hypot(tm.x - p.x, tm.y - p.y) <= 95) {
          const prog = tm.reviveProg || 0;
          return {
            kind: 'revive',
            icon: '❤️',
            label: prog > 0 ? `Đang cứu ${Math.round(prog * 100)}%` : 'Giữ để cứu',
            reviveProg: prog,
            isRevive: true
          };
        }
      }
    }

    // 2) Standard Proximity Interactables
    const it = Game.nearbyInteract;
    if (!it) return null;
    const icons = {
      npc: '💬',
      hub_door: '🚪',
      quest_board: '📜',
      coop_board: '🌐',
      furniture_shop: '🛋️',
      oracle_statue: '✨',
      weapon_rack: '⚔️',
      campfire: '🔥',
      portal: '🚪',
      maze_domain_portal: '🌀',
      domain_exit_portal: '🚪',
      domain_reward_tree: '🌳',
      rift_next: '🌀',
      waystone: '🪨',
      shortcut_lever: '⚙️',
      stele: '🪨',
      maze_chest: '🎁',
      ch1_puzzle_chest: '🎁',
      caravan_chest: '🎁',
      boss_ritual: '☠️',
      goblin_war_drum: '🥁',
      hydra_nest: '🐍',
      scorpion_nest: '🦂',
      bone_dragon_nest: '🐉',
      use_boss_reset_token: '⏳',
      devil: '😈',
      info: 'ℹ️'
    };
    let label = it.label || 'Tương tác';
    if (it.kind === 'npc' && it.npc) label = `Nói chuyện (${it.npc.name})`;
    else if (it.kind === 'hub_door') label = it.label.replace(/^[^\s]+\s/, '');
    else if (it.kind === 'quest_board') label = 'Bảng Ủy Thác';
    else if (it.kind === 'coop_board') label = 'Tổ Đội Co-op';
    else if (it.kind === 'furniture_shop') label = 'Tiệm Nội Thất';
    else if (it.kind === 'oracle_statue') label = 'Đài Thần Khải';
    else if (it.kind === 'weapon_rack') label = 'Giá Vũ Khí';
    else if (it.kind === 'campfire') label = 'Lửa trại';
    else if (it.kind === 'goblin_war_drum') label = 'Đánh Trống Chiến';
    else if (it.kind === 'hydra_nest') label = 'Đánh Thức Mãng Xà';
    else if (it.kind === 'scorpion_nest') label = 'Khiêu Chiến Bọ Cạp';
    else if (it.kind === 'bone_dragon_nest') label = 'Đánh Thức Rồng Xương';
    else if (it.kind === 'use_boss_reset_token') label = 'Dùng Lệnh Bài Tái Chiến';
    else if (it.kind === 'portal') label = it.unlocked === false ? 'Cổng khóa' : 'Vào Cổng';
    else if (it.kind === 'maze_domain_portal') label = 'Vào Bí Cảnh';
    else if (it.kind === 'domain_exit_portal') label = 'Ra Cổng';
    else if (it.kind === 'domain_reward_tree') label = 'Nhận Thưởng';
    else if (it.kind === 'rift_next') label = `Vào Cổng T.${Game.riftState ? Game.riftState.floor + 1 : ''}`;
    else if (it.kind === 'waystone') label = 'Bàn Đá';
    else if (it.kind === 'boss_ritual') label = 'Triệu Hồi Boss';
    else if (it.kind === 'maze_chest' || it.kind === 'caravan_chest') label = 'Mở Rương';
    else if (it.kind === 'ch1_puzzle_chest') label = 'Mở Rương Cổ';
    else if (it.kind === 'stele') label = 'Bia Đá (+1 SP)';
    else if (it.kind === 'shortcut_lever') label = 'Kéo Cần Gạt';

    return {
      kind: it.kind,
      icon: icons[it.kind] || '✨',
      label,
      reviveProg: 0,
      isRevive: false
    };
  },

  _setTxt(id, val) {
    const s = String(val);
    if (this._cache['t:' + id] === s) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._cache['t:' + id] = s;
    el.textContent = s;
  },
  _setHidden(id, hide) {
    const b = !!hide;
    if (this._cache['h:' + id] === b) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._cache['h:' + id] = b;
    el.classList.toggle('hidden', b);
  },
  _setClass(id, cls) {
    if (this._cache['c:' + id] === cls) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._cache['c:' + id] = cls;
    el.className = cls;
  },
  _setStyle(id, prop, val) {
    const k = 's:' + prop + ':' + id;
    if (this._cache[k] === val) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._cache[k] = val;
    el.style[prop] = val;
  },
  _setClsToggle(id, cls, force) {
    const b = !!force;
    const k = 't:' + cls + ':' + id;
    if (this._cache[k] === b) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._cache[k] = b;
    el.classList.toggle(cls, b);
  },

  syncHUD(force = false) {
    if (typeof document === 'undefined' || typeof Game === 'undefined') return;
    const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const curInt = Game.nearbyInteract || null;
    if (!force && curInt === this._lastSyncInt && this._lastSyncMs && (nowMs - this._lastSyncMs) < 68) {
      return;
    }
    this._lastSyncMs = nowMs;
    this._lastSyncInt = curInt;
    const active = this.isActive();
    const inPlay = Game.state === 'PLAYING' && !!Game.p;
    this._setHidden('mobileCombatLayer', !(active && inPlay));
    if (!active) return;

    const isCoop = (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop());
    this._setHidden('mHudChatBtn', !isCoop);

    const p = Game.p;
    if (!p) return;
    const hd = (typeof Account !== 'undefined' && Account.heroes) ? Account.heroes[p.id] : null;
    if (!hd || !hd.stats) return;
    const sp = hd.skillPoints || 0;
    this._setHidden('mHudSkillDot', sp <= 0);
    this._setTxt('mHudSkillDot', sp > 9 ? '!' : String(sp));

    if (!active || !inPlay) return;

    const def = (typeof getHeroDef === 'function') ? getHeroDef(p.id) : null;
    const st = hd.stats;

    if (def && def.skills) {
      for (const k of ['Q', 'E', 'R']) {
        this._setTxt('mIc' + k, def.skills[k].icon);
        this._setTxt('mMp' + k, '💧' + (def.skills[k].mp || 20));
        const skMod = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels)
          ? SkillTreeSys.getSkillMods(p.id, hd.skillLevels, hd.skillBranches, k)
          : { cdMult: 1, branch: null };
        const mCd = Math.max(0.5, def.skills[k].cd * (1 - st.cdr / 100) * (skMod.cdMult || 1));
        const cdRem = (p.cd && p.cd[k]) || 0;
        const deg = Math.round(Math.max(0, Math.min(1, cdRem / mCd)) * 360);
        this._setHidden('mCd' + k, cdRem <= 0.01);
        this._setStyle('mCd' + k, '--cd-deg', deg + 'deg');
        this._setTxt('mTxt' + k, cdRem > 0.05 ? cdRem.toFixed(1) : '');
        const mpNeed = def.skills[k].mp || 20;
        this._setStyle('mBtn' + k, 'opacity', (p.mp || 0) < mpNeed ? '0.48' : '1');
        if (skMod.branch) {
          this._setHidden('mBr' + k, false);
          this._setTxt('mBr' + k, skMod.branch);
          this._setClass('mBr' + k, `branch-badge ${skMod.branch === 'A' ? 'branch-badge-a' : 'branch-badge-b'}`);
        } else {
          this._setHidden('mBr' + k, true);
        }
      }
    }

    const dashMod = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels)
      ? SkillTreeSys.getSkillMods(p.id, hd.skillLevels, hd.skillBranches, 'DASH')
      : { cdMult: 1, maxCharges: 1, branch: null };
    const dashMaxCd = Math.max(0.4, 1.8 * (1 - st.cdr / 100) * (dashMod.cdMult || 1));
    const dashLocked = typeof Account !== 'undefined' && Account.devilPact && Account.devilPact.id === 'no_dash_crit' && Account.devilPact.rem > 0;
    const dashRem = dashLocked ? dashMaxCd : (p.dashCd || 0);
    const dashDeg = Math.round(Math.max(0, Math.min(1, dashRem / dashMaxCd)) * 360);
    this._setHidden('mCdDash', dashRem <= 0.01);
    this._setStyle('mCdDash', '--cd-deg', dashDeg + 'deg');
    this._setTxt('mTxtDash', (!dashLocked && dashRem > 0.05) ? dashRem.toFixed(1) : (dashLocked ? '🔒' : ''));
    const maxCh = p.dashMaxCharges || dashMod.maxCharges || 1;
    if (maxCh > 1) {
      this._setHidden('mDashChargesBadge', false);
      this._setTxt('mDashChargesBadge', 'x' + (p.dashCharges ?? maxCh));
    } else {
      this._setHidden('mDashChargesBadge', true);
    }
    if (dashMod.branch) {
      this._setHidden('mBrDash', false);
      this._setTxt('mBrDash', dashMod.branch);
      this._setClass('mBrDash', `branch-badge ${dashMod.branch === 'A' ? 'branch-badge-a' : 'branch-badge-b'}`);
    } else {
      this._setHidden('mBrDash', true);
    }

    const pots = (typeof Account !== 'undefined' && Account.getPotionCount) ? Account.getPotionCount('potion_hp') : ((typeof Account !== 'undefined') ? (Account.potions || 0) : 0);
    this._setTxt('mPotCount', pots);
    this._setStyle('mBtnPot', 'opacity', pots <= 0 ? '0.42' : '1');
    const potDeg = Math.round(Math.max(0, Math.min(1, (p.potCd || 0) / 8)) * 360);
    this._setHidden('mCdPot', (p.potCd || 0) <= 0.01);
    this._setStyle('mCdPot', '--cd-deg', potDeg + 'deg');

    if (typeof ALCHEMY_POTION_LIST !== 'undefined' && typeof Account !== 'undefined' && Account.getPotionCount) {
      const pCds = p.potCds || {};
      for (let i = 0; i < ALCHEMY_POTION_LIST.length; i++) {
        const pd = ALCHEMY_POTION_LIST[i];
        const cnt = Account.getPotionCount(pd.id);
        const cdRem = pd.id === 'potion_hp' ? Math.max(p.potCd || 0, pCds[pd.id] || 0) : (pCds[pd.id] || 0);
        const pct = Math.max(0, Math.min(100, (cdRem / (pd.cd || 8)) * 100));
        this._setTxt(`mPotCnt_${i + 1}`, cnt);
        this._setStyle(`mPotSlot_${i + 1}`, 'opacity', cnt <= 0 ? '0.42' : '1');
        this._setStyle(`mCdPot_${i + 1}`, 'height', pct.toFixed(1) + '%');
      }
    }

    const oasisCnt = (typeof Account !== 'undefined' && Account.getMaterialCount) ? Account.getMaterialCount('oasis_elixir') : 0;
    const inSandstorm = ((p.sandstormBlind || 0) > 0 || (p.sandstormBurn || 0) > 0);
    this._setTxt('mOasisCnt', oasisCnt);
    this._setHidden('mOasisWarn', !(inSandstorm && oasisCnt <= 0));
    this._setStyle('mBtnOasis', 'opacity', (oasisCnt <= 0 && !inSandstorm) ? '0.45' : '1');
    this._setClsToggle('mBtnOasis', 'ring-2', inSandstorm);
    this._setClsToggle('mBtnOasis', 'ring-cyan-300', inSandstorm);
    const imm = p.sandstormImmune || 0;
    this._setHidden('mOasisImmune', imm <= 0);
    if (imm > 0) this._setTxt('mOasisImmune', Math.ceil(imm) + 's');

    // Auto-Aim mobile toggle state & Top-Right Hub/Co-op adaptive icon
    const aaOn = !!(typeof Game !== 'undefined' && Game.autoAim);
    this._setTxt('mAutoAimIc', aaOn ? '🎯' : '🖱️');
    this._setClass('mBtnAutoAim', `mobile-autoaim-btn pointer-events-auto ${aaOn ? 'is-on' : 'is-off'}`);
    const inHub = !!(typeof Game !== 'undefined' && Game.currentMap && Game.currentMap.isHub);
    this._setHidden('mHudHubBtn', inHub);
    this._setHidden('mHudCoopBtn', !inHub);

    // Compact potion visibility on narrow screens unless user expanded with Alchemy button
    const narrowMobile = (typeof window !== 'undefined' && window.innerWidth < 760);
    const hideExtras = narrowMobile && !this._potShowAll;
    this._setHidden('mPotSlot_3', hideExtras);
    this._setHidden('mPotSlot_4', hideExtras);
    this._setHidden('mPotSlot_5', hideExtras);
    this._setHidden('mBtnOasis', oasisCnt <= 0 && !inSandstorm && !(typeof Game !== 'undefined' && Game.currentMap && Game.currentMap.id === 3));

    const ctx = this.getContextInteract();
    if (ctx) {
      this._setHidden('mBtnInteract', false);
      this._setTxt('mInteractIcon', ctx.icon);
      this._setTxt('mInteractText', ctx.label);
      this._setClass('mBtnInteract', `mobile-interact-btn pointer-events-auto is-ready${ctx.isRevive ? ' is-revive' : ''}`);
      this._setStyle('mInteractProg', 'width', Math.round((ctx.reviveProg || 0) * 100) + '%');
    } else {
      this._setHidden('mBtnInteract', false);
      this._setTxt('mInteractIcon', 'F');
      this._setTxt('mInteractText', '');
      this._setClass('mBtnInteract', 'mobile-interact-btn pointer-events-auto is-idle');
      this._setStyle('mInteractProg', 'width', '0%');
    }
  }
};
