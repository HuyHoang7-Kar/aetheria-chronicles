/* ============================================================================
   UI CONTROLLER v5 — RPG TYPEWRITER DIALOGUE, 5 NPCS, BESTIARY, SMART INVENTORY,
   7-MAP WAYSTONE ATLAS, BORIN FORGE, SERAPHINA SANCTUARY & DEVIL'S BARGAIN
   ============================================================================ */
const UI = {
  currentModal: null,
  roleFilter: 'all',
  selectRightTab: 'skills', // 'skills' | 'equip'
  lobbyHeroPickerOpen: false,
  inviteRoomCode: '',
  invHeroId: 'kael',
  invFilter: 'all',
  invBagTab: 'equip', // 'equip' | 'materials'
  invSort: 'cp',
  selectedItemRef: null,
  selectedFodderUids: [],
  forgeTab: 'forge',  // 'forge' | 'rune'
  forgeTier: 2,       // 2 | 3
  forgeCoreCh: 1,     // 1..7
  forgeCatCh: 1,      // 1..7
  runeTargetUid: null,
  lastForgedItem: null,
  typeTimer: null,
  typeFullText: '',
  activeDialogueNpcId: null,
  activeCutscene: null,

  toast(msg, col = 'text-amber-300', iconHtml = '') {
    const el = document.createElement('div');
    el.className = `toast-item rpg-panel px-4 py-2 text-xs md:text-sm font-extrabold inline-flex items-center gap-2 ${col}`;
    if (iconHtml) {
      const ic = document.createElement('span');
      ic.className = 'inline-flex items-center justify-center shrink-0';
      ic.innerHTML = iconHtml;
      el.appendChild(ic);
    }
    const tx = document.createElement('span');
    tx.textContent = msg;
    el.appendChild(tx);
    const box = document.getElementById('toastBox');
    if (box) {
      box.appendChild(el);
      setTimeout(() => el.remove(), 3600);
    }
  },

  showHeroUnlockBanner(hDef, reasonText = '') {
    if (!hDef) return;
    const box = document.getElementById('heroUnlockBannerBox') || document.getElementById('toastBox');
    if (!box) {
      this.toast(`🎉 CHIÊU MỘ THÀNH CÔNG: ${hDef.name} đã gia nhập đội hình!`, 'text-amber-300');
      return;
    }
    const card = document.createElement('div');
    card.className = 'rpg-panel w-full px-4 py-3 border-2 border-amber-400 bg-gradient-to-r from-indigo-950/95 via-amber-950/90 to-slate-950/95 text-center shadow-lg pointer-events-none transition';
    card.innerHTML = `
      <div class="text-[10px] font-black tracking-widest uppercase text-amber-300">🌟 CHIÊU MỘ ANH HÙNG MỚI • KHÔNG KHÓA TRẬN</div>
      <div class="font-cartoon text-base sm:text-lg font-extrabold text-white mt-0.5">
        🎉 CHIÊU MỘ THÀNH CÔNG: <span style="color:${hDef.accent || '#fde047'}">${hDef.name}</span> đã gia nhập đội hình!
      </div>
      <div class="text-[11px] font-bold text-slate-200 mt-0.5">
        ${hDef.title} (${getWeaponTypeName(hDef.weaponType)})${reasonText ? ` • <span class="text-emerald-300">${reasonText}</span>` : ''}
      </div>`;
    box.appendChild(card);
    setTimeout(() => card.remove(), 4800);
  },

  previewLockedHeroHint(heroId) {
    const h = getHeroDef(heroId);
    const reason = (Account.getHeroUnlockReason) ? Account.getHeroUnlockReason(heroId) : 'Hoàn thành cốt truyện tương ứng';
    const bar = document.getElementById('heroUnlockHintBar');
    if (bar) {
      bar.classList.remove('hidden');
      bar.textContent = `🔒 ${h.name} (${h.title}): ${reason}`;
    }
  },

  renderCompactHeroPickerHTML(clickHandlerName) {
    return HEROES.map(h => {
      const sel = h.id === Account.activeHeroId;
      const hd = Account.heroes[h.id];
      const unlocked = !Account.isHeroUnlocked || Account.isHeroUnlocked(h.id);
      const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(h.id) : '';
      return `
        <button onclick="UI.${clickHandlerName}('${h.id}')"
                title="${unlocked ? h.title : `🔒 ${reason}`}"
                class="rpg-btn p-2 rounded-xl text-left relative ${!unlocked ? 'bg-slate-950/90 text-slate-400 opacity-55 border border-slate-700' : (sel ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-200')}">
          <div class="flex items-center justify-between gap-1">
            <span class="font-extrabold text-xs truncate">${h.name}</span>
            ${!unlocked ? `<span class="text-[9px] font-black text-amber-300 shrink-0">🔒</span>` : ''}
          </div>
          <div class="text-[9px] font-bold opacity-85 truncate">${unlocked ? `Lv.${hd.level} • ${getWeaponTypeName(h.weaponType)}` : `🔒 ${reason}`}</div>
        </button>`;
    }).join('');
  },

  refreshSpriteBadges() {
    if (Game.state === 'TITLE') this.renderTitleScreen();
    if (Game.state === 'SELECT') this.renderCharSelect();
    if (Game.state === 'PLAYING') this.syncHeroHUD();
  },

  /* ==================== TITLE SCREEN / MAIN MENU (v7.0) ==================== */
  renderTitleScreen() {
    if (Account.isHeroUnlocked && !Account.isHeroUnlocked(Account.activeHeroId)) {
      Account.activeHeroId = 'kael';
    }
    const h = getHeroDef(Account.activeHeroId);
    const hd = Account.heroes[h.id];
    const st = hd ? (hd.stats || Account.computeHeroStats(h.id)) : h.base;
    const wep = hd && hd.equip ? hd.equip.weapon : null;

    const lvEl = document.getElementById('titleHeroLv');
    if (lvEl) lvEl.textContent = `Lv.${hd ? hd.level : 1}`;
    const nmEl = document.getElementById('titleHeroName');
    if (nmEl) nmEl.textContent = h.name;
    const rlEl = document.getElementById('titleHeroRole');
    if (rlEl) { rlEl.textContent = h.title; rlEl.style.color = h.accent; }
    const wpEl = document.getElementById('titleHeroWep');
    if (wpEl) wpEl.textContent = wep ? `⚔️ ${wep.name}${wep.enhance > 0 ? ' +' + wep.enhance : ''}` : `⚔️ ${getWeaponTypeName(h.weaponType)}`;
    const mtEl = document.getElementById('titleHeroMeta');
    if (mtEl) mtEl.textContent = `⚔️ Lực chiến: ${fmt(st.cp || 0)} • 🪙 ${fmt(Account.gold)}`;

    const btnCont = document.getElementById('btnContinueGame');
    const contSub = document.getElementById('titleContinueSub');
    const progChapter = Object.keys(Account.unlockedMaps || {}).map(Number).filter(id => id >= 1 && id <= MAX_CHAPTER_ID).reduce((a, b) => Math.max(a, b), 1);
    const m = getMapDef(Account.currentMapId || 0);
    const ch1Step = Account.getCh1Step ? Account.getCh1Step() : 0;
    const stepTag = ch1Step < 7 ? `Ch.I (${ch1Step + 1}/7)` : (m.isHub ? `Chương ${progChapter}` : m.chapter);
    if (btnCont) {
      btnCont.disabled = !Account.hasExistingSave;
      btnCont.classList.toggle('opacity-55', !Account.hasExistingSave);
      btnCont.classList.toggle('cursor-not-allowed', !Account.hasExistingSave);
    }
    if (contSub) {
      if (Account.hasExistingSave) {
        contSub.textContent = `${h.name} Lv.${hd ? hd.level : 1} • ${stepTag}`;
      } else {
        contSub.textContent = 'Chưa có file lưu — nhấn Chơi Mới';
      }
    }
    this.animateTitleCanvas(Game.time || 0);
  },

  openNewGameConfirmModal() {
    this.openModalShell('new_game', '✨ BẮT ĐẦU HÀNH TRÌNH MỚI?', 'max-w-md');
    document.getElementById('modalBody').innerHTML = `
      <div class="space-y-3 text-center">
        <div class="text-4xl">🌟</div>
        <p class="text-sm font-extrabold text-amber-200">
          Khởi tạo lại từ <b>Chương I (Bước 1/7)</b> tại Thành Phố Aetheria với Kael Lv.1?
        </p>
        <p class="text-xs text-slate-300">
          Lưu ý: Thao tác này sẽ ghi đè dữ liệu Save hiện tại trên trình duyệt để bạn bắt đầu lại từ đầu.
        </p>
        <div class="grid grid-cols-2 gap-2.5 pt-2">
          <button onclick="UI.closeModal()" class="rpg-btn py-2.5 rounded-xl bg-slate-700 text-slate-200 font-extrabold text-sm">
            ✖ Hủy Bỏ
          </button>
          <button onclick="Game.startNewGameNow()" class="rpg-btn py-2.5 rounded-xl bg-gradient-to-b from-sky-300 to-blue-600 text-slate-950 font-cartoon font-extrabold text-sm">
            ✨ XÁC NHẬN CHƠI MỚI
          </button>
        </div>
      </div>
    `;
  },

  animateTitleCanvas(t) {
    const cv = document.getElementById('titleHeroCanvas');
    if (!cv) return;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);
    const hId = Account.activeHeroId || 'kael';
    const hd = Account.heroes[hId];
    const wep = hd && hd.equip ? hd.equip.weapon : null;
    drawHeroVisual(c, hId, {
      x: cv.width / 2, y: cv.height * 0.72, time: t, moving: true, facing: 1, dir: 'down', showWeapon: true,
      weaponType: hd && hd.stats ? hd.stats.weaponType : getHeroDef(hId).weaponType,
      weaponRarity: wep ? wep.rarity : 1, weaponSprite: wep ? wep.customSprite : null, scale: 1.25
    });
  },

  /* ==================== 1-CLICK ?room=XXXX INVITE QUICK-JOIN POPUP ==================== */
  openInviteQuickJoin(roomCode) {
    this.inviteRoomCode = String(roomCode || '').trim().toUpperCase();
    this.coopPrefill = this.inviteRoomCode;
    this.openModalShell('invite', `🌐 LỜI MỜI VÀO PHÒNG CO-OP: ${this.inviteRoomCode}`, 'max-w-2xl');
    this.renderInviteQuickJoin();
  },

  renderInviteQuickJoin() {
    const hDef = getHeroDef(Account.activeHeroId);
    const body = document.getElementById('modalBody');
    if (!body) return;
    body.innerHTML = `
      <div class="space-y-3.5 text-xs">
        <div class="rpg-card p-3.5 bg-cyan-950/50 border-cyan-400/70 text-center">
          <div class="text-cyan-200 font-bold">Bạn được mời tham gia phòng Co-op</div>
          <div class="font-cartoon text-3xl font-extrabold text-amber-300 tracking-widest mt-0.5">${this.inviteRoomCode}</div>
          <div class="text-[11px] text-slate-300 mt-1">Chọn nhanh nhân vật yêu thích rồi bấm nút bên dưới để vào phòng ngay!</div>
        </div>

        <div class="rpg-card p-3">
          <label class="font-extrabold text-amber-300 block mb-1">Tên hiển thị của bạn</label>
          <input id="inviteNameInput" type="text" maxlength="16" value="${NetMgr.getLocalName() !== 'Đấu Sĩ' ? NetMgr.getLocalName() : hDef.name}"
                 class="w-full bg-slate-950 border-2 border-[#372d52] rounded-xl px-3 py-2 text-sm text-white font-bold">
        </div>

        <div class="rpg-card p-3">
          <div class="font-extrabold text-amber-300 mb-2">🧙 Chọn nhanh tướng ra trận (${hDef.name} — Lv.${Account.heroes[hDef.id].level})</div>
          <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            ${this.renderCompactHeroPickerHTML('inviteQuickPickHero')}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2">
          <button onclick="UI.closeModal()" class="rpg-btn px-4 py-2.5 rounded-xl bg-slate-700 text-slate-200 font-extrabold">Để Sau</button>
          <button onclick="UI.inviteQuickJoinNow()" class="rpg-btn px-6 py-2.5 rounded-xl bg-gradient-to-b from-emerald-400 to-cyan-500 text-slate-950 font-cartoon font-extrabold text-lg">
            ⚡ VÀO PHÒNG NGAY
          </button>
        </div>
      </div>`;
  },

  inviteQuickPickHero(heroId) {
    if (Account.isHeroUnlocked && !Account.isHeroUnlocked(heroId)) {
      const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(heroId) : 'Hoàn thành cốt truyện';
      this.toast(`🔒 ${getHeroDef(heroId).name} chưa mở khóa: ${reason}`, 'text-amber-300');
      return false;
    }
    Account.activeHeroId = heroId;
    SFX.play('equip');
    this.renderTitleScreen();
    this.renderInviteQuickJoin();
    return true;
  },

  async inviteQuickJoinNow() {
    const nm = document.getElementById('inviteNameInput') ? document.getElementById('inviteNameInput').value : '';
    const code = this.inviteRoomCode;
    this.openCoopModal(code);
    try { await NetMgr.joinRoom(code, nm); } catch (e) {}
  },

  setRoleFilter(roleKey) {
    this.roleFilter = roleKey;
    SFX.play('equip');
    this.renderCharSelect();
  },

  setSelectRightTab(tab) {
    this.selectRightTab = tab;
    SFX.play('equip');
    this.renderCharSelect();
  },

  /* ==================== 3-COLUMN CHARACTER SELECT & EQUIPMENT (12 HEROES) ==================== */
  renderCharSelect() {
    const filterBox = document.getElementById('roleFilterBtns');
    if (filterBox) {
      filterBox.innerHTML = ROLE_GROUPS.map(g => `
        <button onclick="UI.setRoleFilter('${g.key}')"
                class="rpg-btn px-2 py-1 rounded-xl text-[11px] font-extrabold ${this.roleFilter === g.key ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/90 text-slate-200'}">
          ${g.icon} ${g.label}
        </button>`).join('');
    }

    const selGold = document.getElementById('selGold');
    if (selGold) {
      selGold.textContent = fmt(Account.gold);
      document.getElementById('selEss').textContent = fmt(Account.essence);
      document.getElementById('selKeys').textContent = Account.goldenKeys;
      document.getElementById('selBag').textContent = `${Account.bag.length}/${MAX_BAG_SIZE}`;
      document.getElementById('selWT').textContent = Account.worldTier;
      const qDot = document.getElementById('selQuestDot');
      if (qDot) qDot.classList.toggle('hidden', !Account.hasClaimableStory());
      const curHd = Account.heroes[Account.activeHeroId];
      const hasSp = !!(curHd && (curHd.skillPoints || 0) > 0);
      const spDot = document.getElementById('selSkillDot');
      if (spDot) spDot.classList.toggle('hidden', !hasSp);
      const spFooterDot = document.getElementById('selFooterSkillDot');
      if (spFooterDot) {
        spFooterDot.classList.toggle('hidden', !hasSp);
        if (hasSp) spFooterDot.textContent = curHd.skillPoints;
      }
    }

    const roleMeta = Object.fromEntries(ROLE_GROUPS.map(g => [g.key, g]));
    if (Account.isHeroUnlocked && !Account.isHeroUnlocked(Account.activeHeroId)) {
      Account.activeHeroId = 'kael';
    }
    const grid = document.getElementById('heroGrid');
    if (!grid) return;
    const filtered = HEROES.filter(h => this.roleFilter === 'all' || h.roleKey === this.roleFilter);

    grid.innerHTML = filtered.map(h => {
      const hd = Account.heroes[h.id];
      const unlocked = !Account.isHeroUnlocked || Account.isHeroUnlocked(h.id);
      const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(h.id) : '';
      const isSel = unlocked && Account.activeHeroId === h.id;
      const isCustom = !!SpriteMgr.customFlags[h.id];
      const rm = roleMeta[h.roleKey] || { icon: '⚔️', label: 'Tướng' };

      return `
        <div onclick="UI.selectHero('${h.id}')"
             onmouseenter="${!unlocked ? `UI.previewLockedHeroHint('${h.id}')` : ''}"
             title="${unlocked ? h.title : `🔒 Mở khóa sau khi: ${reason}`}"
             class="rpg-card p-2 cursor-pointer flex items-center gap-2 transition relative ${!unlocked ? 'opacity-55 grayscale-[60%] bg-slate-950/90 border-slate-700 hover:opacity-75' : (isSel ? 'ring-3 ring-amber-400 border-amber-400 bg-indigo-950/95' : 'hover:bg-slate-800/85')}">
          <div class="relative shrink-0">
            <canvas id="selPrev_${h.id}" width="58" height="62" class="rounded-xl bg-slate-950/90 border-2 border-[#372d52]"></canvas>
            ${!unlocked ? `<div class="absolute inset-0 rounded-xl bg-slate-950/65 flex items-center justify-center text-lg">🔒</div>` : ''}
            ${isCustom ? `<span class="absolute bottom-0.5 left-0.5 px-1 rounded text-[7px] font-black bg-cyan-400 text-slate-950">PNG</span>` : ''}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-cartoon font-extrabold text-sm ${unlocked ? 'text-amber-300' : 'text-slate-300'} leading-tight truncate">${h.name}</span>
              <span class="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-900 border ${unlocked ? 'border-amber-400/40 text-amber-200' : 'border-slate-600 text-slate-300'} font-extrabold shrink-0">${unlocked ? `Lv.${hd ? hd.level : 1}` : '🔒 Khóa'}</span>
            </div>
            <div class="text-[10px] font-bold text-slate-300 truncate mt-0.5">${rm.icon} ${rm.label}</div>
            <div class="text-[9px] font-extrabold truncate" style="color:${unlocked ? h.accent : '#fbbf24'}">${unlocked ? h.title : `🔒 ${reason}`}</div>
          </div>
        </div>
      `;
    }).join('');

    // Center Column: Hero Stage + 4 Visual Stat Bars (Damage / Defense / Speed / Range)
    const h = getHeroDef(Account.activeHeroId);
    const hd = Account.heroes[h.id];
    const st = hd ? (hd.stats || Account.computeHeroStats(h.id)) : h.base;
    const rm = roleMeta[h.roleKey] || { icon: '⚔️', label: 'Cận chiến' };

    const sRole = document.getElementById('stageRoleBadge');
    if (sRole) sRole.textContent = `${rm.icon} ${rm.label}`;
    const sLv = document.getElementById('stageLvBadge');
    if (sLv) sLv.textContent = `Lv.${hd ? hd.level : 1} • ⚔️ ${fmt(st.cp || 0)}`;
    const sName = document.getElementById('stageHeroName');
    if (sName) sName.textContent = h.name;
    const sTitle = document.getElementById('stageHeroTitle');
    if (sTitle) { sTitle.textContent = h.title; sTitle.style.color = h.accent; }
    const sWep = document.getElementById('stageWeaponType');
    if (sWep) sWep.textContent = `⚔️ Vũ khí sử dụng: ${getWeaponTypeName(h.weaponType)}`;

    const barsEl = document.getElementById('stageStatBars');
    if (barsEl) {
      const dmgPct = clamp(Math.round(((h.base.atk * h.base.atkSpd) / 52) * 100), 25, 100);
      const defPct = clamp(Math.round(((h.base.hp + h.base.def * 12) / 360) * 100), 22, 100);
      const spdPct = clamp(Math.round(((h.base.spd - 170) / 80) * 100), 24, 100);
      const rngPct = clamp(Math.round(((st.range || 100) / 480) * 100), 20, 100);
      const statRows = [
        { lbl: '⚔️ Sát Thương', pct: dmgPct, val: fmt(st.atk), col: 'from-amber-400 to-rose-500' },
        { lbl: '🛡️ Chống Chịu', pct: defPct, val: `${fmt(st.maxHp)} HP`, col: 'from-emerald-400 to-teal-500' },
        { lbl: '💨 Tốc Độ',     pct: spdPct, val: `${st.spd}`, col: 'from-sky-400 to-cyan-300' },
        { lbl: '🎯 Tầm Đánh',   pct: rngPct, val: st.ranged ? 'Đánh xa' : 'Cận chiến', col: 'from-purple-400 to-fuchsia-400' }
      ];
      barsEl.innerHTML = statRows.map(r => `
        <div>
          <div class="flex items-center justify-between font-extrabold mb-0.5">
            <span class="text-slate-200">${r.lbl}</span>
            <span class="text-amber-200">${r.val}</span>
          </div>
          <div class="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div class="h-full bg-gradient-to-r ${r.col}" style="width:${r.pct}%"></div>
          </div>
        </div>`).join('');
    }

    // Right Column Tabs: Bộ 4 Kỹ Năng (Nội tại, Q, E, R) OR Trang Bị Đang Mặc (6 Ô)
    const tSk = document.getElementById('selTabSkills');
    const tEq = document.getElementById('selTabEquip');
    if (tSk && tEq) {
      tSk.className = `rpg-btn py-1.5 rounded-xl text-xs font-extrabold ${this.selectRightTab === 'skills' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`;
      tEq.className = `rpg-btn py-1.5 rounded-xl text-xs font-extrabold ${this.selectRightTab === 'equip' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`;
    }

    const detailBar = document.getElementById('heroDetailBar');
    if (detailBar) {
      if (this.selectRightTab === 'skills') {
        detailBar.innerHTML = `
          <div class="bg-slate-950/90 p-2.5 rounded-xl border border-amber-400/50 text-xs">
            <div class="font-extrabold text-amber-300">✨ Nội Tại: ${h.name}</div>
            <div class="text-slate-200 mt-0.5 leading-snug">${h.passive}</div>
          </div>
          <div class="bg-slate-950/90 p-2 rounded-xl border border-cyan-400/40 text-[11px] font-extrabold text-cyan-300">
            ⚔️ Vũ khí sử dụng: ${getWeaponTypeName(h.weaponType)} (${getWeaponMeta(h.weaponType).desc})
          </div>
          ${['Q', 'E', 'R'].map(k => {
            const sk = h.skills[k];
            const kCol = k === 'Q' ? 'text-amber-300 border-amber-500/40' : k === 'E' ? 'text-emerald-300 border-emerald-500/40' : 'text-rose-300 border-rose-500/40';
            return `
              <div class="bg-slate-950/90 p-2.5 rounded-xl border ${kCol} text-xs">
                <div class="flex items-center justify-between gap-1 font-extrabold">
                  <span><span class="keycap mr-1">${k}</span> ${sk.icon} ${sk.name}</span>
                  <span class="text-[10px] text-sky-300 shrink-0">💧${sk.mp} MP • ⏱️${sk.cd}s</span>
                </div>
                <div class="text-[11px] text-slate-300 mt-1 leading-snug">${sk.desc}</div>
              </div>`;
          }).join('')}`;
      } else {
        detailBar.innerHTML = `
          <div class="grid grid-cols-2 gap-2 text-xs">
            ${EQUIP_SLOTS.map(sl => {
              const it = hd && hd.equip ? hd.equip[sl.key] : null;
              if (!it) {
                return `<div onclick="UI.openInventory('${h.id}')" class="bg-slate-950/70 border-2 border-dashed border-slate-700 rounded-xl p-2 flex flex-col items-center justify-center min-h-[78px] text-slate-500 cursor-pointer hover:border-amber-400">
                  ${getSlotVisualHTML(sl.key, '#475569', 24)}<span class="text-[10px] font-bold mt-1">${sl.label} (Trống)</span></div>`;
              }
              const rn = (it.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(it.socketRune) : null;
              return `
                <div onclick="UI.openInventory('${h.id}')" class="bg-slate-950/90 border-2 rar-${it.rarity} rounded-xl p-2 flex flex-col items-center justify-between min-h-[78px] cursor-pointer hover:brightness-110">
                  <div class="w-full flex items-center justify-between text-[9px] font-black">
                    <span class="text-slate-400">${sl.label}</span>
                    <span class="text-amber-300">${it.enhance > 0 ? '+' + it.enhance : ''}</span>
                  </div>
                  ${getSlotVisualHTML(it, RARITIES[it.rarity].color, 26)}
                  <div class="text-[10px] font-extrabold truncate w-full text-center">${it.name}</div>
                  ${rn ? `<div class="text-[8.5px] font-black truncate w-full text-center" style="color:${rn.color}">[${rn.icon} Khảm: ${rn.shortName}]</div>` : ''}
                </div>`;
            }).join('')}
          </div>
          <button onclick="UI.openInventory('${h.id}')" class="rpg-btn w-full py-2 rounded-xl bg-purple-600 text-white text-xs font-extrabold mt-2">
            🎒 Quản Lý, Cường Hóa &amp; Khảm Ngọc Trong Kho Đồ
          </button>`;
      }
    }
    const enterBtn = document.getElementById('btnSelectEnterGame');
    if (enterBtn) enterBtn.textContent = `⚔️ CHỌN ${h.name.toUpperCase()} & VÀO GAME`;
  },

  selectHero(heroId) {
    if (Account.isHeroUnlocked && !Account.isHeroUnlocked(heroId)) {
      const h = getHeroDef(heroId);
      const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(heroId) : 'Hoàn thành cốt truyện';
      this.previewLockedHeroHint(heroId);
      this.toast(`🔒 ${h.name} chưa mở khóa — ${reason}`, 'text-amber-300');
      return false;
    }
    const bar = document.getElementById('heroUnlockHintBar');
    if (bar) bar.classList.add('hidden');
    Account.activeHeroId = heroId;
    SFX.play('equip');
    this.renderCharSelect();
    this.renderTitleScreen();
    return true;
  },

  animateSelectCanvases(t) {
    HEROES.forEach((h, i) => {
      const cv = document.getElementById('selPrev_' + h.id);
      if (!cv) return;
      const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
      const isSel = Account.activeHeroId === h.id, hd = Account.heroes[h.id], wep = hd && hd.equip.weapon;
      drawHeroVisual(c, h.id, { x: cv.width / 2, y: cv.height * 0.72, time: t + i * 0.65, moving: isSel, facing: 1, dir: 'down', showWeapon: false, weaponType: wep ? (wep.weaponType || wep.subType) : h.weaponType, weaponRarity: wep ? wep.rarity : 1, scale: 0.78 });
    });
    const stCv = document.getElementById('selStageCanvas');
    if (stCv) {
      const c = stCv.getContext('2d'); c.clearRect(0, 0, stCv.width, stCv.height);
      const hId = Account.activeHeroId || 'kael', hd = Account.heroes[hId], wep = hd && hd.equip ? hd.equip.weapon : null;
      drawHeroVisual(c, hId, {
        x: stCv.width / 2, y: stCv.height * 0.72, time: t, moving: true, facing: 1, dir: 'down', showWeapon: true,
        weaponType: hd && hd.stats ? hd.stats.weaponType : getHeroDef(hId).weaponType,
        weaponRarity: wep ? wep.rarity : 1, weaponSprite: wep ? wep.customSprite : null, scale: 1.62
      });
    }
  },

  animateModalCanvases(t) {
    if (this.activeDialogueNpcId && Game.state === 'DIALOGUE') {
      const dpImg = document.getElementById('dlgPortraitImg');
      const dp = document.getElementById('dlgPortrait');
      if (dp && (!dpImg || dpImg.classList.contains('hidden'))) {
        const c = dp.getContext('2d'); c.clearRect(0, 0, dp.width, dp.height);
        drawNPCVisual(c, this.activeDialogueNpcId, dp.width / 2, dp.height * 0.68, t, 1.45, null);
      }
    }
    if (this.currentModal === 'coop') {
      const roster = NetMgr.getLobbyRoster();
      roster.forEach((rp, idx) => {
        const lc = document.getElementById('coopSlotCv_' + idx);
        if (!lc) return;
        const c = lc.getContext('2d'); c.clearRect(0, 0, lc.width, lc.height);
        drawHeroVisual(c, rp.h || 'kael', { x: lc.width / 2, y: lc.height * 0.74, time: t + idx * 0.5, moving: !!rp.r, facing: 1, dir: 'down', showWeapon: false, scale: 0.74 });
      });
    }
    if (this.currentModal !== 'inv') return;
    const pd = document.getElementById('invPaperdoll');
    if (pd) {
      const c = pd.getContext('2d'); c.clearRect(0, 0, pd.width, pd.height);
      const hd = Account.heroes[this.invHeroId], wep = hd.equip.weapon;
      drawHeroVisual(c, this.invHeroId, { x: pd.width / 2, y: pd.height * 0.72, time: t, moving: true, facing: 1, dir: 'down', showWeapon: true, weaponType: hd.stats.weaponType, weaponRarity: wep ? wep.rarity : 0, weaponSprite: wep ? wep.customSprite : null, scale: 1.38 });
    }
    HEROES.forEach(h => {
      const mc = document.getElementById('invMini_' + h.id);
      if (!mc) return;
      const c = mc.getContext('2d'); c.clearRect(0, 0, mc.width, mc.height);
      drawHeroVisual(c, h.id, { x: mc.width / 2, y: mc.height * 0.72, time: 0, moving: false, facing: 1, dir: 'down', showWeapon: false, scale: 0.48 });
    });
  },

  syncHeroHUD() {
    if (!Game.p) return;
    const def = getHeroDef(Game.p.id);
    document.getElementById('hudName').textContent = def.name;
    document.getElementById('icQ').textContent = def.skills.Q.icon;
    document.getElementById('icE').textContent = def.skills.E.icon;
    document.getElementById('icR').textContent = def.skills.R.icon;
    const mpQ = document.getElementById('mpQ'), mpE = document.getElementById('mpE'), mpR = document.getElementById('mpR');
    if (mpQ) mpQ.textContent = '💧' + (def.skills.Q.mp || 20);
    if (mpE) mpE.textContent = '💧' + (def.skills.E.mp || 32);
    if (mpR) mpR.textContent = '💧' + (def.skills.R.mp || 55);
    const c = Game.pCtx; c.clearRect(0, 0, 58, 58);
    drawHeroVisual(c, Game.p.id, { x: 29, y: 42, time: 0, moving: false, facing: 1, dir: 'down', showWeapon: false, scale: 0.75 });
    this.updateHUD();
    if (typeof MobileControls !== 'undefined') MobileControls.syncHUD();
  },

  _domCache: {},
  resetHudCache() { this._domCache = {}; },
  _setText(id, val) {
    const s = String(val);
    if (this._domCache['t:' + id] === s) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['t:' + id] = s;
    el.textContent = s;
  },
  _setHtml(id, val) {
    if (this._domCache['h:' + id] === val) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['h:' + id] = val;
    el.innerHTML = val;
  },
  _setWidth(id, val) {
    if (this._domCache['w:' + id] === val) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['w:' + id] = val;
    el.style.width = val;
  },
  _setHeight(id, val) {
    if (this._domCache['ht:' + id] === val) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['ht:' + id] = val;
    el.style.height = val;
  },
  _setStyle(id, prop, val) {
    const k = 's:' + prop + ':' + id;
    if (this._domCache[k] === val) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache[k] = val;
    el.style[prop] = val;
  },
  _setClass(id, clsName) {
    if (this._domCache['c:' + id] === clsName) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['c:' + id] = clsName;
    el.className = clsName;
  },
  _setHidden(id, hide) {
    const b = !!hide;
    if (this._domCache['hd:' + id] === b) return;
    const el = document.getElementById(id);
    if (!el) return;
    this._domCache['hd:' + id] = b;
    el.classList.toggle('hidden', b);
  },

  syncAutoWalkHUD() {
    const active = !!(typeof Game !== 'undefined' && Game.isAutoWalking);
    const label = active ? '🧭 ■ Đang tự đi... (Nhấn để dừng)' : '🧭 ▶ Nhấn để dẫn đường';
    this._setText('hudQuestAutoLabel', label);
    this._setClass(
      'hudQuestAutoLabel',
      active
        ? 'mt-1 text-[10px] font-extrabold text-emerald-300 leading-tight truncate'
        : 'mt-1 text-[10px] font-extrabold text-amber-300 leading-tight truncate'
    );
    if (this._domCache['aw:active'] !== active) {
      this._domCache['aw:active'] = active;
      const card = document.getElementById('hudQuestMini');
      if (card) card.classList.toggle('autowalk-active', active);
    }
  },

  updateHUD() {
    const p = Game.p; if (!p) return;
    const def = getHeroDef(p.id), hd = Account.heroes[p.id], st = hd.stats, m = Game.currentMap;
    this._setWidth('hudHpBar', clamp(p.hp / st.maxHp * 100, 0, 100).toFixed(1) + '%');
    this._setWidth('hudShieldBar', clamp(p.shield / st.maxHp * 100, 0, 100).toFixed(1) + '%');
    this._setText('hudHpText', `${fmt(p.hp)} / ${fmt(st.maxHp)}`);
    const curMp = Math.max(0, Math.round(p.mp || 0)), maxMp = st.maxMp || 100;
    this._setWidth('hudMpBar', clamp(curMp / maxMp * 100, 0, 100).toFixed(1) + '%');
    this._setText('hudMpText', `${curMp} / ${maxMp} MP`);
    this._setWidth('hudExpBar', clamp(hd.exp / hd.expNext * 100, 0, 100).toFixed(1) + '%');
    this._setText('hudLvBadge', `Lv.${hd.level}`);
    this._setText('hudCP', `⚔️${fmt(st.cp)}`);
    this._setText('hudWT', `WT ${Account.worldTier}`);
    this._setText('hudGold', fmt(Account.gold));
    this._setText('hudResin', `${Account.resin}/${RESIN_MAX}`);
    this._setText('hudResinTimer', Account.resin < RESIN_MAX ? `(Hồi +1 sau ${Account.formatResinCountdown()})` : '');
    this._setText('hudEss', fmt(Account.essence));
    this._setText('hudKeys', Account.goldenKeys);
    const hpPotCnt = Account.getPotionCount ? Account.getPotionCount('potion_hp') : Account.potions;
    this._setText('hudPot', hpPotCnt);
    // 5-Slot Quick Potion Bar (PC keys 1–5)
    if (typeof ALCHEMY_POTION_LIST !== 'undefined') {
      const abHud = Account.alchemyBuffs || {};
      const pCds = p.potCds || {};
      for (let i = 0; i < ALCHEMY_POTION_LIST.length; i++) {
        const pd = ALCHEMY_POTION_LIST[i];
        const cnt = Account.getPotionCount ? Account.getPotionCount(pd.id) : 0;
        const cdRem = pd.id === 'potion_hp' ? Math.max(p.potCd || 0, pCds[pd.id] || 0) : (pCds[pd.id] || 0);
        const maxCd = pd.cd || 8;
        this._setText(`hudPotCnt_${i + 1}`, cnt);
        this._setHeight(`cdPot_${i + 1}`, clamp((cdRem / maxCd) * 100, 0, 100).toFixed(1) + '%');
        this._setStyle(`btnPot_${i + 1}`, 'opacity', cnt <= 0 ? '0.45' : '1');
        const activeRem = pd.buffKey ? (abHud[pd.buffKey] || 0) : 0;
        const badgeEl = document.getElementById(`hudPotBuff_${i + 1}`);
        if (badgeEl) {
          if (activeRem > 0) {
            badgeEl.textContent = activeRem >= 60 ? `${Math.ceil(activeRem / 60)}p` : `${Math.ceil(activeRem)}s`;
            badgeEl.classList.remove('hidden');
          } else {
            badgeEl.classList.add('hidden');
          }
        }
      }
    }
    // Slot 6: Bình Cam Lộ Ốc Đảo (Giải Mù & Đốt Bão Cát Ch.III)
    const oasisCnt = (Account.getMaterialCount ? Account.getMaterialCount('oasis_elixir') : 0);
    const inSandstorm = ((p.sandstormBlind || 0) > 0 || (p.sandstormBurn || 0) > 0);
    const oasisBtn = document.getElementById('btnPot_6');
    this._setText('hudPotCnt_6', oasisCnt);
    this._setHidden('hudOasisWarn', !(inSandstorm && oasisCnt <= 0));
    if (oasisBtn) {
      oasisBtn.style.opacity = (oasisCnt <= 0 && !inSandstorm) ? '0.50' : '1';
      oasisBtn.classList.toggle('animate-pulse', inSandstorm);
      oasisBtn.classList.toggle('ring-2', inSandstorm);
      oasisBtn.classList.toggle('ring-amber-300', inSandstorm);
    }
    const oasisBadge = document.getElementById('hudPotBuff_6');
    if (oasisBadge) {
      const imm = p.sandstormImmune || 0;
      if (imm > 0) {
        oasisBadge.textContent = `${Math.ceil(imm)}s`;
        oasisBadge.classList.remove('hidden');
      } else {
        oasisBadge.classList.add('hidden');
      }
    }
    const curSp = hd.skillPoints || 0;
    this._setText('hudPtsDot', `+${curSp} SP!`);
    this._setHidden('hudPtsDot', curSp <= 0);
    this._setText('hudSkillDot', curSp > 9 ? '!' : String(curSp));
    this._setHidden('hudSkillDot', curSp <= 0);
    this._setText('hudCoords', `${Math.round(p.x / 4) * 4}, ${Math.round(p.y / 4) * 4}`);

    const isMobHud = typeof document !== 'undefined' && document.body && document.body.classList.contains('mobile-hud');
    const flTotal = (!m.isHub && !m.isRift && !m.isDomain && typeof getChapterFloorCount === 'function') ? getChapterFloorCount(m.id) : 1;
    const curFloor = (Game.dungeon && Game.dungeon.floor) || Game.currentFloor || 1;
    const flDef = (flTotal > 1 && typeof getChapterFloorDef === 'function') ? getChapterFloorDef(m.id, curFloor) : null;
    let biomeTxt = isMobHud
      ? (flDef ? `${m.icon} ${flDef.mobileBanner || `${m.chapter} (${curFloor}/${flTotal}): ${flDef.shortName}`}` : `${m.icon} ${m.name}`)
      : (flDef ? `${m.icon} ${flDef.bannerTitle || `${m.chapter} • Tầng ${curFloor}/${flTotal}: ${flDef.name}`} (Lv ${m.lvMin}–${m.lvMax})` : `${m.icon} ${m.chapter}: ${m.name} (Lv ${m.lvMin}–${m.lvMax})`);
    if (m.isHub) {
      const hz = Game.hubSubZone || 'city';
      if (hz === 'sanctuary') biomeTxt = isMobHud ? '🏛️ Thánh Địa Aetheria' : '🏛️ Thánh Địa Aetheria (Nội Điện)';
      else if (hz === 'house') biomeTxt = isMobHud ? '🏠 Phòng Riêng' : (NetMgr.isClient() ? '🏠 Phòng Riêng (Nhà Chủ Phòng)' : '🏠 Phòng Riêng Của Bạn');
      else biomeTxt = isMobHud ? '🏙️ Thành Phố Aetheria' : '🏙️ Thành Phố Aetheria (An Toàn • +25% Tốc Chạy)';
    }
    this._setText('hudBiome', biomeTxt);

    if (m.isDomain && Game.domainState) {
      const ds = Game.domainState;
      const aliveCnt = NetMgr.isClient()
        ? (typeof NetInterpolator !== 'undefined' ? NetInterpolator.getRemoteEnemies().size : 0)
        : Game.enemies.length;
      const domMsg = ds.cleared
        ? (ds.claimed ? '✅ Đã nhận thưởng • Bấm [F] tại Cây Cổ Thụ để Đánh Lại!' : `🌳 ĐÃ DỌN SẠCH! Lại gần Cây Cổ Thụ & bấm [F] (${DOMAIN_RESIN_COST} Nhựa)`)
        : `⚔️ Đợt ${ds.wave}/${ds.maxWaves} • Quái còn: ${aliveCnt}`;
      this._setHtml('hudDungeonTracker', `<span class="text-purple-300 font-black">${ds.icon} Bộ ${ds.setName}</span><span>•</span><span class="${ds.cleared ? 'text-amber-300' : 'text-cyan-200'}">${domMsg}</span>`);
      this._setHidden('hudDungeonTracker', false);
    } else if (Game.dungeon && Game.dungeonState && !m.isHub && !m.isRift) {
      const dg = Game.dungeon;
      const ds = Game.dungeonState;
      if ((dg.totalFloors || 1) > 1) {
        const fNum = dg.floor || 1;
        const fTot = dg.totalFloors || 3;
        if (dg.layout === 'OPEN_CLEARINGS' || fNum === 1) {
          const dTot = (dg.warDrums && dg.warDrums.length) || ds.drumsTotal || 2;
          const dDone = dg.warDrums ? dg.warDrums.filter(w => w.destroyed).length : (ds.drumsDestroyed || 0);
          const bossPart = ds.floorSubBossDefeated
            ? '<span class="text-emerald-300 font-black">✅ Đã hạ Thủ Lĩnh</span>'
            : ds.floorSubBossSpawned
              ? '<span class="text-rose-300 font-black">⚔️ Thủ Lĩnh Chiến Trống!</span>'
              : '<span class="text-slate-300">🔒 Phá Trống gọi Boss</span>';
          const portalPart = ds.floorExitUnlocked
            ? '<span class="text-sky-300 font-black">🌀 Cổng Tầng 2 Đã Mở!</span>'
            : '<span class="text-slate-400">🔒 Cổng Tầng 2</span>';
          this._setHtml('hudDungeonTracker', `<span class="text-amber-300 font-black">🗺️ Tầng ${fNum}/${fTot}</span><span>•</span><span class="${dDone >= dTot ? 'text-emerald-300 font-black' : 'text-orange-300'}">🥁 Trống Chiến: ${dDone}/${dTot}</span><span>•</span>${bossPart}<span>•</span>${portalPart}`);
        } else if (dg.layout === 'RUINED_CHAMBERS' || fNum === 2) {
          const sTot = (dg.patrolShards && dg.patrolShards.length) || ds.shardsTotal || 3;
          const sDone = dg.patrolShards ? dg.patrolShards.filter(s => s.collected).length : (ds.shardsCollected || 0);
          const bossPart = ds.floorSubBossDefeated
            ? '<span class="text-emerald-300 font-black">✅ Đã hạ Mẫu Thể</span>'
            : ds.floorSubBossSpawned
              ? '<span class="text-purple-300 font-black">⚔️ Mẫu Thể Slime Tím!</span>'
              : '<span class="text-slate-300">🔒 Gom Ấn gọi Boss</span>';
          const portalPart = ds.floorExitUnlocked
            ? '<span class="text-sky-300 font-black">🌀 Cổng Tầng 3 Đã Mở!</span>'
            : '<span class="text-slate-400">🔒 Cổng Tầng 3</span>';
          this._setHtml('hudDungeonTracker', `<span class="text-purple-300 font-black">🗺️ Tầng ${fNum}/${fTot}</span><span>•</span><span class="${sDone >= sTot ? 'text-emerald-300 font-black' : 'text-sky-300'}">🛡️ Mảnh Ấn: ${sDone}/${sTot}</span><span>•</span>${bossPart}<span>•</span>${portalPart}`);
        } else {
          const bossMsg = ds.bossRitualState === 'defeated'
            ? '<span class="text-emerald-300 font-black">🏆 Đã Hạ Vua Slime!</span>'
            : ds.bossRitualState === 'active'
              ? '<span class="text-rose-300 font-black">⚔️ Đang Chiến Vua Slime Hoàng Kim!</span>'
              : '<span class="text-amber-300 font-black">👑 Chạm Bệ Vương Miện [F] Khiêu Chiến!</span>';
          const tailMsg = ds.bossRitualState === 'defeated'
            ? '<span class="text-sky-300 font-black">🌀 Cổng Chương II Đã Mở!</span>'
            : '<span class="text-orange-200">🔥 Lửa Trại Hồi Sức Phía Nam</span>';
          this._setHtml('hudDungeonTracker', `<span class="text-amber-300 font-black">🗺️ Tầng ${fNum}/${fTot}: Thung Lũng Vương Miện</span><span>•</span>${bossMsg}<span>•</span>${tailMsg}`);
        }
        this._setHidden('hudDungeonTracker', false);
      } else {
        const seals = ds.brokenSeals ? ds.brokenSeals.filter(Boolean).length : 0;
        const doorMsg = ds.bossRitualState === 'defeated' ? '🏆 Boss Đã Hạ' : ds.bossRitualState === 'active' ? '⚔️ Đang Chiến Boss' : seals >= 3 ? '🗝️ Cửa Boss Đã Mở!' : '🔒 Cửa Boss Khóa';
        const cfMsg = ds.campfireLit ? '🔥 Lửa Trại: Đã Lưu' : '🔥 Lửa Trại: Chưa thắp';
        let ch2Str = '';
        if (m.id === 2) {
          const ch2Cnt = NetMgr.isClient() && ds.ch2Seals
            ? ((ds.ch2Seals.h ? 1 : 0) + (ds.ch2Seals.s ? 1 : 0))
            : (Account.getCh2SealCount ? Account.getCh2SealCount() : 0);
          const ch2Unl = NetMgr.isClient() && ds.ch2Seals ? !!ds.ch2Seals.u : (Account.isCh2TreantUnlocked ? Account.isCh2TreantUnlocked() : false);
          ch2Str = `<span>•</span><span class="${ch2Unl ? 'text-lime-300 font-black' : 'text-purple-300 font-extrabold'}">🌿 Phong Ấn Cổ Thụ: ${ch2Cnt}/2</span>`;
        }
        this._setHtml('hudDungeonTracker', `<span class="${seals >= 3 ? 'text-emerald-300' : 'text-amber-300'}">🔮 Phong Ấn: ${seals}/3</span>${ch2Str}<span>•</span><span>${doorMsg}</span><span>•</span><span>${cfMsg}</span>`);
        this._setHidden('hudDungeonTracker', false);
      }
    } else {
      this._setHidden('hudDungeonTracker', true);
    }
    this.updateDomainActionBar();

    let shownLd = false;
    if (Game.dungeon && Game.dungeonState && Game.state === 'PLAYING') {
      const ds = Game.dungeonState;
      const curRm = (typeof DungeonGen !== 'undefined') ? DungeonGen.findRoomAt(Game.dungeon, p.x, p.y) : null;
      const activeRmId = (curRm && ds.lockedRooms[curRm.id]) ? curRm.id : (ds.activeLockdownInfo ? ds.activeLockdownInfo.id : null);
      if (activeRmId !== null && ds.lockedRooms[activeRmId]) {
        const wave = (ds.lockdownWave && ds.lockdownWave[activeRmId]) || (ds.activeLockdownInfo ? ds.activeLockdownInfo.w : 1) || 1;
        let aliveCnt = 0;
        if (NetMgr.isClient()) {
          if (ds.activeLockdownInfo) {
            aliveCnt = ds.activeLockdownInfo.c;
          } else {
            const rm = Game.dungeon.rooms[activeRmId];
            if (rm) {
              for (const re of NetInterpolator.getRemoteEnemies().values()) {
                if (DungeonGen.isPointInsideRect(re.x, re.y, rm)) aliveCnt++;
              }
            }
          }
        } else {
          for (let ei = Game.enemies.length - 1; ei >= 0; ei--) {
            const en = Game.enemies[ei];
            if (en && en.ownerRoomId === activeRmId && en.hp > 0) aliveCnt++;
          }
        }
        this._setText('hudLockdownBanner', `⚔️ PHÒNG PHỤC KÍCH — Đợt ${wave}/2 • Còn lại: ${aliveCnt} quái`);
        this._setHidden('hudLockdownBanner', false);
        shownLd = true;
      }
    }
    if (!shownLd) this._setHidden('hudLockdownBanner', true);

    const setBranchBadge = (elId, br) => {
      if (!br) { this._setHidden(elId, true); return; }
      this._setHidden(elId, false);
      this._setText(elId, br);
      this._setClass(elId, `branch-badge ${br === 'A' ? 'branch-badge-a' : 'branch-badge-b'}`);
    };

    const dashMod = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels)
      ? SkillTreeSys.getSkillMods(p.id, hd.skillLevels, hd.skillBranches, 'DASH')
      : { cdMult: 1, maxCharges: 1, branch: null };
    const dashMaxCd = Math.max(0.4, 1.8 * (1 - st.cdr / 100) * (dashMod.cdMult || 1));
    const dashLocked = Account.devilPact && Account.devilPact.id === 'no_dash_crit' && Account.devilPact.rem > 0;
    this._setHeight('cdDash', dashLocked ? '100%' : clamp((p.dashCd || 0) / dashMaxCd * 100, 0, 100).toFixed(1) + '%');
    const maxCh = p.dashMaxCharges || dashMod.maxCharges || 1;
    if (maxCh > 1) {
      this._setText('dashChargesBadge', `x${p.dashCharges ?? maxCh}`);
      this._setHidden('dashChargesBadge', false);
    } else {
      this._setHidden('dashChargesBadge', true);
    }
    setBranchBadge('brDASH', dashMod.branch);

    this._setHeight('cdPot', clamp((p.potCd || 0) / 8 * 100, 0, 100).toFixed(1) + '%');
    for (const k of ['Q', 'E', 'R']) {
      const skMod = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels)
        ? SkillTreeSys.getSkillMods(p.id, hd.skillLevels, hd.skillBranches, k)
        : { cdMult: 1, branch: null };
      const mCd = Math.max(0.5, def.skills[k].cd * (1 - st.cdr / 100) * (skMod.cdMult || 1));
      const mpNeed = def.skills[k].mp || 20;
      this._setHeight('cd' + k, clamp(p.cd[k] / mCd * 100, 0, 100).toFixed(1) + '%');
      this._setText('txt' + k, p.cd[k] > 0 ? p.cd[k].toFixed(1) : '');
      this._setStyle('btnSkill' + k, 'opacity', (p.mp || 0) < mpNeed ? '0.52' : '1');
      setBranchBadge('br' + k, skMod.branch);
    }

    // Floating [F] Interact Prompt
    if (Game.nearbyInteract && Game.state === 'PLAYING') {
      this._setHidden('interactPrompt', false);
      this._setText('interactText', Game.nearbyInteract.label);
    } else {
      this._setHidden('interactPrompt', true);
    }

    // Combo Badge
    if (p.combo >= 3) {
      this._setHidden('hudCombo', false);
      this._setText('hudComboNum', p.combo);
      this._setText('hudComboLabel', p.combo >= 25 ? '🔥 FEVER (+15% ATK)!' : 'LIÊN KÍCH!');
    } else {
      this._setHidden('hudCombo', true);
    }

    // Story Quest Mini-Tracker (ưu tiên hiển thị tiến độ Chương I Step 0..6 trước khi sang Ch.II..VII)
    const ch1Step = (Account.getCh1Step) ? Account.getCh1Step() : 7;
    const hasCh1Hud = typeof STORY_CH1 !== 'undefined' && ch1Step < 7 && (m.isHub || m.id === 1);
    const sq = Account.getCurrentStoryQuest();
    const ch1Sq = (Account.storyProgress && Account.storyProgress.sideQuests) || {};
    this._setHidden('hudQuestDot', !Account.hasClaimableStory() && !(ch1Step === 6 && (!ch1Sq.tungBountyClaimed || !ch1Sq.mayBasketReturned) && m.isHub));
    if (hasCh1Hud) {
      const stDef = STORY_CH1.getStepDef(ch1Step);
      const clueCnt = Account.getClueCount ? Account.getClueCount() : 0;
      const pz = (Account.storyProgress && Account.storyProgress.puzzles) || {};
      const pzCnt = (pz.townInterrogationSolved ? 1 : 0) + (pz.forestRunesSolved ? 1 : 0);
      this._setHidden('hudQuestMini', false);
      this._setText('hudQuestTitle', stDef.title);
      this._setText('hudQuestProg', `🔍${clueCnt}/3 • 🧩${pzCnt}/2`);
      this._setText('hudQuestDesc', stDef.hint);
      this.syncAutoWalkHUD();
    } else if (sq) {
      this._setHidden('hudQuestMini', false);
      const done = Account.isStoryQuestComplete(sq);
      this._setText('hudQuestTitle', `📜 ${sq.title}`);
      this._setText('hudQuestProg', done ? '✓ Gặp Eldrin!' : `Ch.${sq.chapter}`);
      this._setText('hudQuestDesc', done ? 'Quay về Thánh Địa gặp Học Giả Eldrin nhận thưởng!' : sq.desc);
      this.syncAutoWalkHUD();
    } else {
      this._setHidden('hudQuestMini', true);
    }

    // Active Buffs, Seraphina Blessings & Devil Pacts Strip (Desktop: full pill • Mobile: 18x18 icon + compact timer)
    const buffs = [];
    const pushBuff = (icHtml, fullTxt, shortSec = '') => {
      buffs.push(
        `<span class="hud-buff-chip">` +
        `<span class="hud-buff-ic">${icHtml}</span>` +
        `<span class="hud-buff-txt">${fullTxt}</span>` +
        (shortSec ? `<span class="hud-buff-sec">${shortSec}</span>` : '') +
        `</span>`
      );
    };
    const fmtShortSec = sec => {
      const s = Math.max(0, Math.ceil(sec));
      return s >= 60 ? `${Math.ceil(s / 60)}p` : `${s}s`;
    };
    if (Account.blessing && Account.blessing.rem > 0) {
      const bl = BLESSINGS.find(b => b.id === Account.blessing.id);
      if (bl) pushBuff(bl.icon, `${bl.name} (${Math.ceil(Account.blessing.rem / 60)}p)`, fmtShortSec(Account.blessing.rem));
    }
    if (Account.devilPact && Account.devilPact.rem > 0) {
      const dp = DEVIL_PACTS.find(d => d.id === Account.devilPact.id);
      if (dp) pushBuff('😈', `${dp.name} (${Math.ceil(Account.devilPact.rem)}s)`, fmtShortSec(Account.devilPact.rem));
    }
    const cSnap = NetMgr.isClient() ? NetInterpolator.getLastSnapshot() : null;
    const bossCd = !m.isHub && !m.isRift
      ? (NetMgr.isClient() ? (cSnap && cSnap.bc ? cSnap.bc : 0) : Math.ceil(Game.getBossCooldownSec(m.id)))
      : 0;
    if (bossCd > 0) {
      const mm = String(Math.floor(bossCd / 60)).padStart(2, '0');
      const ss = String(bossCd % 60).padStart(2, '0');
      pushBuff('⏳', `Boss hồi sinh: ${mm}:${ss}`, fmtShortSec(bossCd));
      this._setHidden('hudBossRespawn', false);
      this._setText('hudBossRespawnText', `⏳ ${m.bossName} đang hồi sinh — Còn ${mm}:${ss} (Chu kỳ 20 phút/lần)`);
    } else {
      this._setHidden('hudBossRespawn', true);
    }
    const mbCd = (m.id === 1 && !m.isDomain)
      ? (NetMgr.isClient() ? (cSnap && cSnap.mbc ? cSnap.mbc : 0) : (Game.getMiniBossCooldownSec ? Math.ceil(Game.getMiniBossCooldownSec('goblin_warlord')) : 0))
      : 0;
    if (mbCd > 0) {
      const mm = String(Math.floor(mbCd / 60)).padStart(2, '0');
      const ss = String(mbCd % 60).padStart(2, '0');
      pushBuff('🥁', `Goblin Warlord: ${mm}:${ss}`, fmtShortSec(mbCd));
    }
    if (m.id === 2 && !m.isDomain) {
      const hyCd = NetMgr.isClient() ? (cSnap && cSnap.hc ? cSnap.hc : 0) : (Game.getMiniBossCooldownSec ? Math.ceil(Game.getMiniBossCooldownSec('swamp_hydra')) : 0);
      const scCd = NetMgr.isClient() ? (cSnap && cSnap.sc ? cSnap.sc : 0) : (Game.getMiniBossCooldownSec ? Math.ceil(Game.getMiniBossCooldownSec('swamp_scorpion_boss')) : 0);
      if (hyCd > 0) pushBuff('🐍', `Mãng Xà: ${String(Math.floor(hyCd / 60)).padStart(2, '0')}:${String(hyCd % 60).padStart(2, '0')}`, fmtShortSec(hyCd));
      if (scCd > 0) pushBuff('🦂', `Bọ Cạp: ${String(Math.floor(scCd / 60)).padStart(2, '0')}:${String(scCd % 60).padStart(2, '0')}`, fmtShortSec(scCd));
    }
    if (Account.alchemyBuffs) {
      const fmtDur = sec => {
        const s = Math.ceil(sec);
        return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
      };
      const mkBuff = (itemId, fallbackIc, txt, secVal) => {
        const ic = (typeof getAlchemyVisualHTML === 'function' && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', itemId))
          ? getAlchemyVisualHTML(itemId, 16)
          : fallbackIc;
        pushBuff(ic, txt, fmtShortSec(secVal));
      };
      if (Account.alchemyBuffs.patk > 0) mkBuff('potion_patk', '⚔️', `+20% Công VL (${fmtDur(Account.alchemyBuffs.patk)})`, Account.alchemyBuffs.patk);
      if (Account.alchemyBuffs.matk > 0) mkBuff('potion_matk', '🔮', `+20% ST Kỹ Năng (${fmtDur(Account.alchemyBuffs.matk)})`, Account.alchemyBuffs.matk);
      if (Account.alchemyBuffs.aspd > 0) mkBuff('potion_aspd', '⚡', `+20% Tốc Đánh (${fmtDur(Account.alchemyBuffs.aspd)})`, Account.alchemyBuffs.aspd);
      if (Account.alchemyBuffs.greed > 0) mkBuff('goblin_greed_charm', '🪙', `Tham Lam +40%🪙/+25%Rơi (${fmtDur(Account.alchemyBuffs.greed)})`, Account.alchemyBuffs.greed);
      if (Account.alchemyBuffs.hydraVenom > 0) mkBuff('hydra_venom_sac', '🐍', `Túi Nọc Mãng Xà (${fmtDur(Account.alchemyBuffs.hydraVenom)})`, Account.alchemyBuffs.hydraVenom);
      if (Account.alchemyBuffs.scorpionCarapace > 0) mkBuff('scorpion_carapace_charm', '🛡️', `Giáp Bọ Cạp +25% Thủ (${fmtDur(Account.alchemyBuffs.scorpionCarapace)})`, Account.alchemyBuffs.scorpionCarapace);
      if (Account.alchemyBuffs.mirageCloak > 0) mkBuff('mirage_cloak_charm', '🌀', `Áo Ảo Ảnh +20% TChạy/+15% Né (${fmtDur(Account.alchemyBuffs.mirageCloak)})`, Account.alchemyBuffs.mirageCloak);
    }
    if ((p.sandstormBlind || 0) > 0 || (p.sandstormBurn || 0) > 0) {
      const rem = Math.max(p.sandstormBlind || 0, p.sandstormBurn || 0);
      pushBuff('🌪️', `Bão Cát Mù/Đốt (${Math.ceil(rem)}s) — Dùng [6] Cam Lộ!`, fmtShortSec(rem));
    }
    if ((p.sandstormImmune || 0) > 0) {
      const oIc = (typeof getAlchemyVisualHTML === 'function' && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', 'oasis_elixir'))
        ? getAlchemyVisualHTML('oasis_elixir', 16)
        : '💧';
      pushBuff(oIc, `Miễn Bão Cát (${Math.ceil(p.sandstormImmune)}s)`, fmtShortSec(p.sandstormImmune));
    }
    if (m.id === 3) {
      const bdCd = NetMgr.isClient() ? (cSnap && cSnap.bdc ? cSnap.bdc : 0) : (Game.getMiniBossCooldownSec ? Math.ceil(Game.getMiniBossCooldownSec('bone_dragon')) : 0);
      const dsCd = NetMgr.isClient() ? (cSnap && cSnap.dsc ? cSnap.dsc : 0) : (Game.getMiniBossCooldownSec ? Math.ceil(Game.getMiniBossCooldownSec('desert_stalker')) : 0);
      if (bdCd > 0) pushBuff('🐉', `Rồng Xương: ${String(Math.floor(bdCd / 60)).padStart(2, '0')}:${String(bdCd % 60).padStart(2, '0')}`, fmtShortSec(bdCd));
      if (dsCd > 0) pushBuff('👁️', `Sát Thủ: ${String(Math.floor(dsCd / 60)).padStart(2, '0')}:${String(dsCd % 60).padStart(2, '0')}`, fmtShortSec(dsCd));
    }
    if (p.combo >= 25) pushBuff('🔥', 'FEVER', '25x');
    if (p.id === 'ryujin' && p.qiStacks > 0) pushBuff('🐉', `Long Khí x${p.qiStacks}`, `x${p.qiStacks}`);
    if (p.buffs.skelFrenzy > 0) pushBuff('🦴', 'Đệ Xương Cuồng Nộ!', fmtShortSec(p.buffs.skelFrenzy));
    if (p.buffs.necroEmpowered > 0) pushBuff('💚', `Huyết Ấn Tử Linh (${Math.ceil(p.buffs.necroEmpowered)}s)`, fmtShortSec(p.buffs.necroEmpowered));
    if (p.buffs.ragnarShield > 0 && p.shield > 0) pushBuff('🛡️', `Giáp Chiến Hống (${Math.ceil(p.shieldTimer || p.buffs.ragnarShield)}s)`, fmtShortSec(p.shieldTimer || p.buffs.ragnarShield));
    else if ((p.shield || 0) > 0) pushBuff('🛡️', `Giáp Ảo (${Math.ceil(p.shieldTimer || 0)}s)`, fmtShortSec(p.shieldTimer || 0));
    if (p.buffs.bloodThirst > 0) pushBuff('🩸', `Khát Máu +${(p.buffs.bloodThirstLs || 8).toFixed(1)}% HM (${Math.ceil(p.buffs.bloodThirst)}s)`, fmtShortSec(p.buffs.bloodThirst));
    if (p.buffs.dragonSoul > 0) pushBuff('🔥', `Long Hồn +${Math.round(((p.buffs.dragonSoulMult || 1.35) - 1) * 100)}% ST (${Math.ceil(p.buffs.dragonSoul)}s)`, fmtShortSec(p.buffs.dragonSoul));
    if (p.buffs.sylvanFieldSpd > 0) pushBuff('🌸', 'Rừng Rậm (+35% TChạy)', fmtShortSec(p.buffs.sylvanFieldSpd));
    if ((p.rooted || 0) > 0) pushBuff('🌿', `Trói Chân (${p.rooted.toFixed(1)}s)`, `${p.rooted.toFixed(0)}s`);
    if ((p.slowed || 0) > 0) pushBuff('❄️', `Chậm (${p.slowed.toFixed(1)}s)`, `${p.slowed.toFixed(0)}s`);
    if ((p.fireSlow || 0) > 0) pushBuff('🔥', 'Đất Cháy -25% TChạy', '');
    if ((p.slimeSlow || 0) > 0) pushBuff('🟡', 'Nhớt Hoàng Kim -40% TChạy', '');
    if ((p.corrosiveSlow || 0) > 0 || (p.corrosiveSlowZoneT || 0) > 0) pushBuff('🟣', 'Nhớt Tím Ăn Mòn -25% TChạy', '');
    if ((p.acidSlow || 0) > 0) pushBuff('🧪', `Bùn Độc -${Math.round((p.acidSlowAmt || 0.30) * 100)}% TChạy`, '');
    if ((p.poisoned || 0) > 0) pushBuff('☠️', `Trúng Độc x${p.poisonStacks || 1}/5 (${p.poisoned.toFixed(1)}s)`, `x${p.poisonStacks || 1}`);
    this._setHtml('hudBuffs', buffs.join(''));

    // Event Banner (Portal Ready Vote / Endless Rift Full-Clear + Surprise / Monolith / Random Event)
    const pVote = NetMgr.isClient() ? (NetInterpolator.getPortalVoteView ? NetInterpolator.getPortalVoteView() : null) : Game.portalVote;
    const riftView = m.isRift ? (NetMgr.isClient() ? (NetInterpolator.getRiftView ? NetInterpolator.getRiftView() : null) : Game.riftState ? {
      floor: Game.riftState.floor,
      remMobs: Game.enemies.length + Math.max(0, Game.riftState.totalMobs - Game.riftState.spawnedMobs),
      totalMobs: Game.riftState.totalMobs + (Game.riftState.guardianSpawned ? 1 : 0),
      surpriseName: Game.riftState.surpriseName,
      surpriseTriggered: Game.riftState.surpriseTriggered,
      surpriseCleared: Game.riftState.surpriseCleared,
      guardianSpawned: Game.riftState.guardianSpawned,
      guardianKilled: Game.riftState.guardianKilled,
      nextPortalOpen: Game.riftState.nextPortalOpen,
      timer: Game.riftState.timer
    } : null) : null;

    const cEvView = NetMgr.isClient() && NetInterpolator.getEventView ? NetInterpolator.getEventView() : null;
    if (pVote) {
      const tm = getMapDef(pVote.targetMapId);
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', `🌀 ĐỘI ĐANG VÀO CỔNG: ${tm.name}`);
      this._setText('hudEventDesc', `${pVote.count}/${pVote.total} người tại cổng — Cả đội sẽ tự chuyển map đồng thời!`);
      this._setText('hudEventTimer', Math.ceil(pVote.countdown) + 's');
    } else if (m.isRift && riftView) {
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', `🌀 HẦM VÔ TẬN — TẦNG ${riftView.floor} (Kỷ lục: Tầng ${Account.maxRiftFloor || 0})`);
      const evTag = riftView.surpriseCleared
        ? '✓ Sự kiện: Xong'
        : riftView.surpriseTriggered
          ? `⚡ Đang diễn ra: ${riftView.surpriseName}`
          : '⏳ Sự kiện bất ngờ: Chờ kích hoạt';
      const bossTag = riftView.guardianKilled ? '✓ Hộ Vệ: Đã hạ' : riftView.guardianSpawned ? '☠️ Hộ Vệ: Đang chiến đấu' : '☠️ Hộ Vệ: Chờ';
      this._setText('hudEventDesc', riftView.nextPortalOpen
        ? `✅ ĐÃ QUÉT SẠCH QUÁI & VƯỢT SỰ KIỆN! Vào Cổng trung tâm [F] lên Tầng ${riftView.floor + 1}!`
        : `⚔️ Quái còn: ${riftView.remMobs} (Cần diệt hết) • ${evTag} • ${bossTag}`);
      this._setText('hudEventTimer', riftView.nextPortalOpen ? '✓' : Math.ceil(riftView.timer) + 's');
    } else if (Game.monolith && Game.monolith.active) {
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', `⛓️ ĐẤU TRƯỜNG PHONG ẤN (Đợt ${Game.monolith.wave}/3)`);
      this._setText('hudEventDesc', 'Sống sót trong vòng năng lượng & né 2 tia Laser xoay tròn!');
      this._setText('hudEventTimer', Math.ceil(Game.monolith.timer) + 's');
    } else if (cEvView && cEvView.k === 'ml') {
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', `⛓️ ĐẤU TRƯỜNG PHONG ẤN (Đợt ${cEvView.w}/3)`);
      this._setText('hudEventDesc', 'Sống sót trong vòng năng lượng & né 2 tia Laser xoay tròn!');
      this._setText('hudEventTimer', Math.ceil(cEvView.t) + 's');
    } else if (cEvView && cEvView.k === 'bloodmoon') {
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', '🩸 HUYẾT NGUYỆT GIÁNG LÂM');
      this._setText('hudEventDesc', 'Huyết Lang Vương đang săn mồi! Máu càng thấp càng cuồng nộ!');
      this._setText('hudEventTimer', Math.ceil(cEvView.t) + 's');
    } else if (Game.activeEvent) {
      this._setHidden('hudEvent', false);
      this._setText('hudEventTitle', Game.activeEvent.title);
      const extra = Game.activeEvent.type === 'meteor_storm' ? ` [Tinh Thể còn: ${Game.activeEvent.crystals.filter(c => c.hp > 0).length}/3]` : '';
      this._setText('hudEventDesc', Game.activeEvent.desc + extra);
      this._setText('hudEventTimer', Math.ceil(Game.activeEvent.timer) + 's');
    } else {
      this._setHidden('hudEvent', true);
    }

    // Boss HP Bar (Host & Co-op Client — includes Event Bosses!)
    const bossEntity = NetMgr.isClient()
      ? ([...NetInterpolator.getRemoteEnemies().values()].find(e => e.isBoss && e.hp > 0 && (e.isEventBoss || e.mType === 'mimic' || e.mType === 'bloodwolf'))
        || [...NetInterpolator.getRemoteEnemies().values()].find(e => e.isBoss && e.hp > 0))
      : ((Game.activeBoss && Game.activeBoss.hp > 0)
        ? Game.activeBoss
        : (Game.enemies ? Game.enemies.find(e => e && e.isBoss && e.hp > 0) : null));
    if (bossEntity) {
      this._setHidden('hudBoss', false);
      const bKey = bossEntity.bossSprite || (bossEntity.mType === 'mimic' ? 'mimic_king' : bossEntity.mType);
      const bIcon = document.getElementById('hudBossIcon');
      if (bIcon) {
        if (bKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('bosses', bKey)) {
          const wantSrc = `assets/bosses/${bKey}.png?v=2`;
          if (this._domCache['bIconSrc'] !== wantSrc) {
            this._domCache['bIconSrc'] = wantSrc;
            bIcon.src = wantSrc;
          }
          bIcon.classList.remove('hidden');
        } else {
          bIcon.classList.add('hidden');
        }
      }
      this._setText('hudBossName', `☠️ ${bossEntity.name || m.bossName} (Lv.${bossEntity.level || 1})`);
      let phaseText = `Giai đoạn ${bossEntity.phase || 1}/3${bossEntity.phase === 3 ? ' 🔥 CUỒNG NỘ' : ''}`;
      if (bossEntity.mType === 'bloodwolf') {
        const wolfMiss = bossEntity.maxHp > 0 ? clamp(1 - bossEntity.hp / bossEntity.maxHp, 0, 1) : 0;
        const wolfPct = Math.round(wolfMiss * 85);
        phaseText = `Giai đoạn ${bossEntity.phase || 1}/3 · 🩸 Cuồng Nộ +${wolfPct}%`;
      }
      this._setText('hudBossPhase', phaseText);
      this._setWidth('hudBossBar', clamp(bossEntity.hp / (bossEntity.maxHp || 1) * 100, 0, 100).toFixed(1) + '%');
      this._setText('hudBossHp', `${fmt(bossEntity.hp)} / ${fmt(bossEntity.maxHp)}`);
    } else {
      this._setHidden('hudBoss', true);
    }

    this.updatePartyHUD();
    this.updateNetDiagBadge();
    this.updateOnboardingGuide();
    if (typeof MobileControls !== 'undefined') MobileControls.syncHUD();
  },

  /* ==================== NETWORK DIAGNOSTICS, FPS & ENTITY COUNTER BADGE ==================== */
  updateNetDiagBadge() {
    const showFps = !Account.settings || Account.settings.showFps !== false;
    if (!NetMgr.isCoop() && !showFps) {
      this._setHidden('netDiagBadge', true);
      return;
    }
    this._setHidden('netDiagBadge', false);
    const caps = (typeof Account.getQualityCaps === 'function') ? Account.getQualityCaps() : { id: 'high' };
    const mobCnt = NetMgr.isClient() ? NetInterpolator.getRemoteEnemies().size : Game.enemies.length;
    const projCnt = (NetMgr.isClient() ? NetInterpolator.getRemoteProjs().size : Game.projs.length + Game.eProjs.length);
    const partCnt = Pools.particles.length;
    const qShort = (caps.id === 'low' ? 'T' : caps.id === 'medium' ? 'TB' : 'C') + (Game.lowPerfThrottle ? '⚡' : '');

    const isMobHud = typeof document !== 'undefined' && document.body && document.body.classList.contains('mobile-hud');
    if (NetMgr.isCoop()) {
      const diag = NetMgr.getDiagnostics();
      const dotCls = diag.tier === 'green' ? 'bg-emerald-400' : diag.tier === 'yellow' ? 'bg-amber-400' : 'bg-rose-500 animate-pulse';
      const txtCol = diag.tier === 'green' ? 'text-emerald-300' : diag.tier === 'yellow' ? 'text-amber-300' : 'text-rose-300';
      this._setClass('netDiagDot', `w-2.5 h-2.5 rounded-full inline-block ${dotCls}`);
      const kbps = ((diag.txBps + diag.rxBps) / 1024).toFixed(1);
      const pingPart = NetMgr.isHost() ? 'HOST' : `${diag.pingMs}ms`;
      this._setClass('netDiagText', txtCol);
      this._setText('netDiagText', isMobHud
        ? (showFps ? `${pingPart} • ${Game.fps} FPS` : pingPart)
        : (showFps
          ? `${pingPart} • ${Game.fps} FPS • ${kbps} KB/s • Q:${mobCnt} Đ:${projCnt} H:${partCnt} [${qShort}]`
          : `${pingPart} • ${kbps} KB/s`));
    } else {
      this._setClass('netDiagDot', `w-2.5 h-2.5 rounded-full inline-block ${Game.fps >= 50 ? 'bg-emerald-400' : Game.fps >= 30 ? 'bg-amber-400' : 'bg-rose-500'}`);
      this._setClass('netDiagText', 'text-slate-200');
      this._setText('netDiagText', isMobHud ? `${Game.fps} FPS` : `${Game.fps} FPS • Q:${mobCnt} Đ:${projCnt} H:${partCnt} [${qShort}]`);
    }
  },

  /* ==================== FIRST-TIME SANCTUARY 3-STEP ONBOARDING GUIDE ==================== */
  updateOnboardingGuide() {
    const clearedCh1 = !!(Account.defeatedBossMaps && Account.defeatedBossMaps[1]) || !!(Account.unlockedMaps && Account.unlockedMaps[2]);
    const shouldShow = Game.state === 'PLAYING' && Game.currentMap && Game.currentMap.isHub && !Account.onboardingDismissed && !clearedCh1;
    this._setHidden('onboardingGuide', !shouldShow);
  },

  dismissOnboarding() {
    Account.onboardingDismissed = true;
    Account.save(false);
    this.updateOnboardingGuide();
    this.toast('✓ Đã ẩn hướng dẫn tân thủ. Có thể xem lại bất cứ lúc nào tại ESC → Hướng Dẫn!', 'text-slate-300');
  },

  /* ==================== CO-OP PARTY HUD, QUICK CHAT, PING WHEEL & LOBBY MODAL ==================== */
  updatePartyHUD() {
    if (!NetMgr.isCoop()) { this._setHidden('partyHUD', true); return; }
    this._setHidden('partyHUD', false);

    const mates = NetMgr.isHost()
      ? [...Game.coopPlayers.values()]
      : [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId());
    const ping = NetMgr.isHost() ? 'HOST' : `${NetMgr.getPing()} ms`;
    const scale = Game.getCoopScaling();

    const html = `
      <div class="rpg-card px-2.5 py-1.5 border-cyan-400/60 text-[10px]">
        <div class="flex items-center justify-between font-extrabold text-cyan-300 mb-1">
          <span>🌐 Phòng ${NetMgr.getRoomCode()} (${mates.length + 1}/4)</span>
          <span class="px-1.5 py-0.2 rounded bg-slate-900 text-emerald-300">📶 ${ping}</span>
        </div>
        ${mates.length === 0
          ? `<div class="text-slate-400">Đang chờ đồng đội... (Enter: Chat • T: Ping nhanh)</div>`
          : mates.map(tm => `
            <div class="flex items-center justify-between gap-2 py-0.5 border-t border-slate-800">
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between">
                  <span class="font-extrabold text-slate-100 truncate">${tm.name} <span class="text-amber-300">(${getHeroDef(tm.heroId).name})</span></span>
                  <span class="${tm.downed ? 'text-rose-400 animate-pulse font-black' : 'text-emerald-300 font-bold'}">${tm.downed ? `🩸 ${Math.ceil(tm.downedTimer)}s` : '⚔️'}</span>
                </div>
                <div class="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden mt-0.5">
                  <div class="h-full ${tm.downed ? 'bg-rose-500' : 'bg-sky-400'}" style="width:${clamp((tm.hp / (tm.maxHp || 1)) * 100, 0, 100).toFixed(1)}%"></div>
                </div>
              </div>
            </div>`).join('')}
        ${mates.length > 0 ? `<div class="text-[9px] text-amber-200 mt-1 opacity-85">⚖️ Co-op Scaling: Quái HP x${scale.hpMult.toFixed(2)} • May Mắn +${scale.mfBonus}%</div>` : ''}
      </div>`;
    this._setHtml('partyHUD', html);
  },

  toggleChatBar(forceState = null) {
    const bar = document.getElementById('chatBar'), inp = document.getElementById('chatInput');
    if (!bar || !inp) return;
    const shouldShow = forceState !== null ? forceState : bar.classList.contains('hidden');
    bar.classList.toggle('hidden', !shouldShow);
    if (shouldShow) { inp.value = ''; setTimeout(() => inp.focus(), 20); }
    else inp.blur();
  },

  submitChat() {
    const inp = document.getElementById('chatInput');
    if (!inp) return;
    if (inp.value.trim()) NetMgr.sendChat(inp.value.trim());
    this.toggleChatBar(false);
  },

  togglePingWheel() {
    const pw = document.getElementById('pingWheel');
    if (pw) pw.classList.toggle('hidden');
  },

  sendQuickPing(text) {
    NetMgr.sendChat(text);
    const pw = document.getElementById('pingWheel');
    if (pw) pw.classList.add('hidden');
  },

  openCoopModal(prefillCode = '') {
    this.coopPrefill = prefillCode || this.coopPrefill || '';
    this.lobbyHeroPickerOpen = false;
    this.openModalShell('coop', '🌐 SẢNH CHỜ CO-OP ONLINE (2–4 NGƯỜI — 20Hz KHÔNG GIẬT LAG)', 'max-w-3xl');
    this.renderCoopModal();
  },

  toggleLobbyHeroPicker() {
    this.lobbyHeroPickerOpen = !this.lobbyHeroPickerOpen;
    SFX.play('equip');
    this.renderCoopModal();
  },

  lobbyPickHero(heroId) {
    if (Account.isHeroUnlocked && !Account.isHeroUnlocked(heroId)) {
      const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(heroId) : 'Hoàn thành cốt truyện';
      this.toast(`🔒 ${getHeroDef(heroId).name} chưa mở khóa: ${reason}`, 'text-amber-300');
      return false;
    }
    Account.activeHeroId = heroId;
    Account.computeHeroStats(heroId);
    this.lobbyHeroPickerOpen = false;
    SFX.play('equip');
    if (NetMgr.isCoop()) NetMgr.syncMyProfile(true);
    this.renderTitleScreen();
    this.renderCoopModal();
    this.toast(`🧙 Đã đổi sang tướng ${getHeroDef(heroId).name} ngay trong sảnh!`, 'text-amber-300');
    return true;
  },

  renderCoopModal() {
    const role = NetMgr.getRole();
    const roster = NetMgr.getLobbyRoster();
    const code = NetMgr.getRoomCode();
    const hDef = getHeroDef(Account.activeHeroId);
    const body = document.getElementById('modalBody');

    const stInfo = NetMgr.getStatus ? NetMgr.getStatus() : { msg: '', err: false };
    const stBanner = `<div id="coopStatusBanner" class="${stInfo.msg ? `p-2.5 rounded-xl border text-xs font-extrabold ${stInfo.err ? 'bg-rose-950/90 border-rose-500 text-rose-200' : 'bg-cyan-950/80 border-cyan-400 text-cyan-200'}` : 'hidden'}">${stInfo.msg || ''}</div>`;

    if (role === 'solo') {
      body.innerHTML = `
        <div class="space-y-4 text-xs">
          ${stBanner}
          <div class="rpg-card p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div class="flex-1 w-full">
              <label class="font-extrabold text-amber-300 block mb-1">Tên hiển thị của bạn (Tướng hiện tại: ${hDef.name} Lv.${Account.heroes[hDef.id].level})</label>
              <input id="coopNameInput" type="text" maxlength="16" value="${NetMgr.getLocalName() !== 'Đấu Sĩ' ? NetMgr.getLocalName() : hDef.name}"
                     class="w-full bg-slate-950 border-2 border-[#372d52] rounded-xl px-3 py-2 text-sm text-white font-bold">
            </div>
            <button onclick="UI.toggleLobbyHeroPicker()" class="rpg-btn px-3.5 py-2.5 rounded-xl bg-purple-600 text-white font-extrabold shrink-0 sm:mt-4">
              🔄 Đổi Tướng
            </button>
          </div>

          ${this.lobbyHeroPickerOpen ? `
            <div class="rpg-card p-3 border-purple-400/70">
              <div class="font-extrabold text-purple-300 mb-2">Chọn tướng trước khi vào phòng:</div>
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                ${this.renderCompactHeroPickerHTML('lobbyPickHero')}
              </div>
            </div>` : ''}

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <!-- Mode Card 1: Create Room (Host) -->
            <div class="rpg-card p-4 flex flex-col justify-between gap-3.5 border-emerald-400/70 bg-gradient-to-b from-emerald-950/40 to-slate-950/90">
              <div>
                <div class="text-2xl mb-1">🏠</div>
                <div class="font-cartoon text-xl font-extrabold text-emerald-300">Tạo Phòng Mới (Làm Chủ Phòng)</div>
                <p class="text-slate-300 mt-1.5 leading-relaxed">Bấm 1 nút để tạo mã phòng 6 ký tự (<code>AETH-XXXX</code>) và nhận <b>Link mời trực tiếp</b> gửi cho tối đa 3 người bạn cùng săn Boss!</p>
              </div>
              <button onclick="UI.coopCreate()" class="rpg-btn py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-teal-500 text-slate-950 font-cartoon font-extrabold text-lg">
                🚀 Tạo Phòng Ngay
              </button>
            </div>

            <!-- Mode Card 2: Join Friend's Room (Client) -->
            <div class="rpg-card p-4 flex flex-col justify-between gap-3 border-sky-400/70 bg-gradient-to-b from-sky-950/40 to-slate-950/90">
              <div>
                <div class="text-2xl mb-1">🔗</div>
                <div class="font-cartoon text-xl font-extrabold text-sky-300">Vào Phòng Bạn Bè</div>
                <p class="text-slate-300 mt-1">Nhập mã phòng 6 ký tự (hoặc 4 ký tự cuối / dán Link mời):</p>
                <input id="coopCodeInput" type="text" maxlength="120" value="${this.coopPrefill || ''}" placeholder="VD: AETH-7K9P"
                       class="w-full mt-2 bg-slate-950 border-2 border-sky-400/70 rounded-xl px-3 py-2.5 text-base text-amber-300 font-black tracking-wider uppercase text-center">
              </div>
              <button onclick="UI.coopJoin()" class="rpg-btn py-3 rounded-xl bg-gradient-to-b from-sky-400 to-blue-600 text-slate-950 font-cartoon font-extrabold text-lg">
                ⚡ Kết Nối
              </button>
            </div>
          </div>
          <div class="text-[11px] text-slate-400 text-center">
            💡 <b>Mẹo test nhanh 1 máy:</b> Mở 2 tab, Tab 1 tạo phòng → Tab 2 nhập mã (kết nối cục bộ tức thì &lt;1ms!). Chơi online xuyên 4G/Wi-Fi qua WSS 20Hz.
          </div>
        </div>`;
    } else {
      const invite = NetMgr.getInviteLink();
      const myPing = NetMgr.isHost() ? 0 : NetMgr.getPing();
      // Build 4 explicit member slots (Slot 1–4)
      const slots = [0, 1, 2, 3].map(idx => roster[idx] || null);
      body.innerHTML = `
        <div class="space-y-3 text-xs">
          ${stBanner}
          <!-- Big Room Code + 1-Click Invite Link -->
          <div class="rpg-card p-3.5 border-amber-400/80 flex flex-col sm:flex-row items-center justify-between gap-3 bg-indigo-950/65">
            <div>
              <div class="text-slate-300 font-bold">MÃ PHÒNG CO-OP (${role === 'host' ? '👑 BẠN LÀ CHỦ PHÒNG' : '✅ ĐÃ VÀO SẢNH'})</div>
              <div class="font-cartoon text-3xl md:text-4xl font-extrabold text-amber-300 tracking-widest">${code}</div>
            </div>
            <div class="flex flex-wrap justify-center gap-2">
              <button onclick="UI.copyInviteLink()" class="rpg-btn px-4 py-2.5 rounded-xl bg-gradient-to-b from-cyan-300 to-sky-500 text-slate-950 font-extrabold">📋 Sao chép Link mời</button>
              <button onclick="UI.copyRoomCode()" class="rpg-btn px-3 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold">📋 Chép Mã</button>
              <button onclick="UI.toggleLobbyHeroPicker()" class="rpg-btn px-3 py-2.5 rounded-xl bg-purple-600 text-white font-extrabold">🔄 Đổi Tướng</button>
              <button onclick="NetMgr.disconnect(); UI.renderCoopModal();" class="rpg-btn px-3 py-2.5 rounded-xl bg-rose-600 text-white font-extrabold">🔌 Rời</button>
            </div>
          </div>

          <!-- Inline In-Lobby Hero Switcher (No Disconnect!) -->
          ${this.lobbyHeroPickerOpen ? `
            <div class="rpg-card p-3 border-purple-400/80 bg-slate-950/90">
              <div class="flex items-center justify-between mb-2">
                <span class="font-extrabold text-purple-300">🧙 Đổi tướng ngay trong Sảnh Chờ (không thoát phòng):</span>
                <button onclick="UI.toggleLobbyHeroPicker()" class="text-[11px] font-bold text-slate-400 hover:text-white">Đóng ✕</button>
              </div>
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                ${this.renderCompactHeroPickerHTML('lobbyPickHero')}
              </div>
            </div>` : ''}

          <!-- 4 Explicit Member Slots (Slot 1–4) -->
          <div class="rpg-card p-3">
            <div class="font-cartoon text-base font-extrabold text-sky-300 mb-2">👥 Đội Hình Sảnh Chờ (${roster.length}/4 Thành Viên)</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              ${slots.map((p, idx) => {
                if (!p) {
                  return `
                    <div class="bg-slate-950/55 p-2.5 rounded-xl border-2 border-dashed border-slate-700/80 flex items-center gap-3 min-h-[68px] text-slate-500">
                      <div class="w-12 h-12 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-center text-lg font-black">+</div>
                      <div>
                        <div class="font-extrabold text-slate-400">Ô thành viên #${idx + 1} (Trống)</div>
                        <div class="text-[10px]">Gửi Link mời để bạn bè tham gia!</div>
                      </div>
                    </div>`;
                }
                const hdDef = getHeroDef(p.h);
                const slotPing = p.host ? 'HOST' : `${(p.id === NetMgr.getLocalId() ? myPing : (p.ping || 0))}ms`;
                const pingCol = p.host ? 'text-emerald-300' : (p.ping > 150 ? 'text-rose-400' : p.ping >= 60 ? 'text-amber-300' : 'text-emerald-300');
                return `
                  <div class="bg-slate-950/90 p-2 rounded-xl border-2 ${p.r || p.host ? 'border-emerald-400/80' : 'border-slate-700'} flex items-center justify-between gap-2.5">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <canvas id="coopSlotCv_${idx}" width="48" height="52" class="rounded-xl bg-slate-900 border border-[#372d52] shrink-0"></canvas>
                      <div class="min-w-0">
                        <div class="font-extrabold text-amber-300 truncate">${p.host ? '👑 ' : ''}${p.n}</div>
                        <div class="text-[11px] font-bold text-slate-200 truncate">${hdDef.name} — Lv.${p.lv}</div>
                        <div class="text-[10px] font-extrabold ${pingCol}">📶 ${slotPing}</div>
                      </div>
                    </div>
                    <span class="px-2 py-1 rounded-lg text-[10px] font-black shrink-0 ${p.host ? 'bg-amber-400 text-slate-950' : p.r ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'}">
                      ${p.host ? 'CHỦ PHÒNG' : p.r ? 'SẴN SÀNG ✓' : 'ĐANG CHỌN'}
                    </span>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <!-- Launch / Ready Footer -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div class="text-[11px] font-bold ${role === 'host' || NetMgr.isStarted() ? 'text-emerald-300' : 'text-amber-200'}">
              ${role === 'host'
                ? (NetMgr.isStarted() ? '✅ Trận đấu đang diễn ra — Bạn bè vào mã sẽ vào thẳng trận cùng bạn!' : '💡 Đợi đủ đội rồi bấm nút lớn bên phải để kéo cả đội vào Thánh Địa!')
                : (NetMgr.isStarted() ? '✅ Chủ phòng đã vào trận — Bấm nút bên phải để tham chiến ngay!' : '⏳ Đã vào sảnh! Bạn có thể đổi tướng, bấm Sẵn Sàng và chờ Chủ phòng bắt đầu.')}
            </div>
            ${role === 'host'
              ? `<button onclick="NetMgr.hostStartGame()" class="rpg-btn px-6 py-3 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-cartoon font-extrabold text-lg">${NetMgr.isStarted() ? '▶ TIẾP TỤC TRẬN ĐẤU' : '🚀 BẮT ĐẦU TRẬN ĐẤU'}</button>`
              : (NetMgr.isStarted()
                ? `<button onclick="NetMgr.reenterClientBattle()" class="rpg-btn px-6 py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-teal-500 text-slate-950 font-cartoon font-extrabold text-lg">⚔️ VÀO TRẬN NGAY!</button>`
                : `<button onclick="UI.coopToggleReady()" class="rpg-btn px-5 py-2.5 rounded-xl ${this._coopReady ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950'} font-cartoon font-extrabold text-base">${this._coopReady ? '✓ Đã Sẵn Sàng (Chờ Host)' : '✅ Sẵn Sàng Chiến Đấu!'}</button>`)}
          </div>
          <div class="text-[10px] text-slate-400 break-all">🔗 Link mời: ${invite}</div>
        </div>`;
      this.animateModalCanvases(Game.time || 0);
    }
  },

  async coopCreate() {
    const nm = document.getElementById('coopNameInput') ? document.getElementById('coopNameInput').value : '';
    this.toast('⏳ Đang tạo phòng Co-op 20Hz...', 'text-cyan-300');
    try { await NetMgr.createRoom(nm); } catch (e) {}
  },

  copyRoomCode() {
    const code = NetMgr.getRoomCode();
    if (!code) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => this.toast(`📋 Đã sao chép mã phòng ${code}!`, 'text-amber-300')).catch(() => {});
    } else {
      this.toast('Mã phòng: ' + code, 'text-amber-300');
    }
  },

  async coopJoin() {
    const nm = document.getElementById('coopNameInput') ? document.getElementById('coopNameInput').value : '';
    const code = document.getElementById('coopCodeInput') ? document.getElementById('coopCodeInput').value : '';
    if (!code.trim()) return this.toast('Hãy nhập mã phòng AETH-XXXX!', 'text-rose-400');
    this.toast(`⏳ Đang tìm phòng ${code.toUpperCase()}...`, 'text-cyan-300');
    try { await NetMgr.joinRoom(code, nm); } catch (e) {}
  },

  coopToggleReady() {
    this._coopReady = !this._coopReady;
    NetMgr.clientSetReady(this._coopReady);
    this.toast(this._coopReady ? '✅ Đã báo Sẵn Sàng!' : '⏳ Đã hủy trạng thái Sẵn Sàng.', 'text-emerald-300');
    if (this.currentModal === 'coop') this.renderCoopModal();
  },

  copyInviteLink() {
    const link = NetMgr.getInviteLink();
    if (!link) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => this.toast('📋 Đã chép link, gửi cho bạn bè mở là vào ngay!', 'text-cyan-300')).catch(() => {});
    } else {
      this.toast('Đã chép link, gửi cho bạn bè mở là vào ngay! ' + link, 'text-cyan-300');
    }
  },

  /* ==================== RPG BOTTOM DIALOGUE WITH TYPEWRITER EFFECT ==================== */
  setDialoguePortrait(npcId, altName = '') {
    const dp = document.getElementById('dlgPortrait');
    const dpImg = document.getElementById('dlgPortraitImg');
    const spriteKey = (npcId === 'npc_lost_knight_ch1') ? 'knight' : npcId;
    if (dpImg && spriteKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('npcs', spriteKey)) {
      dpImg.src = `assets/npcs/${spriteKey}.png?v=3`;
      dpImg.alt = altName || npcId;
      dpImg.classList.remove('hidden');
      if (dp) dp.classList.add('hidden');
    } else {
      if (dpImg) dpImg.classList.add('hidden');
      if (dp) dp.classList.remove('hidden');
    }
  },

  openDialogue(npcId) {
    const npc = NPCS[npcId];
    if (!npc) return;
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (Game.state !== 'DIALOGUE' && Game.state !== 'MODAL') Game.prevStateBeforeModal = Game.state;
    Game.state = 'DIALOGUE';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    this.activeDialogueNpcId = npcId;
    this.setDialoguePortrait(npcId, npc.name);

    document.getElementById('dlgName').textContent = npc.name;
    document.getElementById('dlgRole').textContent = npc.role;
    document.getElementById('dialogueOverlay').classList.remove('hidden');

    let text = npc.greeting;
    const actions = [];

    if (npcId === 'eldrin') {
      const sq = Account.getCurrentStoryQuest();
      if (sq && Account.isStoryQuestComplete(sq)) {
        text = `Xuất sắc! Ngươi đã hoàn thành "${sq.title}"! Đây là phần thưởng xứng đáng từ kho cổ vật của Thánh Địa.`;
        actions.push({ label: `🎁 Trả Nhiệm Vụ (${sq.title})`, cls: 'bg-amber-400 text-slate-950', fn: () => { Account.claimStoryQuest(sq.id); UI.openDialogue('eldrin'); } });
      } else if (sq) {
        text = sq.eldrinIntro;
        actions.push({ label: `📜 Xem Chuỗi Cốt Truyện (Ch.${sq.chapter}/6)`, cls: 'bg-sky-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openQuestModal(); } });
      }
      actions.push({ label: '⚗️ Bàn Luyện Kim (Chế 5 Bình Thuốc)', cls: 'bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openAlchemyModal(); } });
      actions.push({ label: '📖 Mở Sổ Tay Quái Vật (Bestiary)', cls: 'bg-emerald-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openBestiaryModal(); } });
      actions.push({ label: '💬 Hỏi về cuộc chiến chống Ma Vương', cls: 'bg-indigo-600 text-white', fn: () => UI.startTypewriter('Hàng trăm năm trước, các anh hùng tiền bối từng cùng nhau đánh bại Ma Vương đời đầu và mang lại bình yên cho bảy vùng đất Aetheria. Nay Quỷ Lực của Ma Vương lại trỗi dậy, chỉ khi hợp sức đánh bại tay sai của hắn ở từng vùng đất và phá vỡ phong ấn Cổng Cổ Ngữ, ánh sáng mới trở về!') });
    } else if (npcId === 'borin') {
      actions.push({ label: '🔥 Mở Lò Rèn, Phối Trộn & Khảm Ấn', cls: 'bg-orange-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openForgeModal('forge'); } });
      actions.push({ label: '💎 Khảm Ấn Nguyên Tố Vũ Khí', cls: 'bg-amber-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openForgeModal('rune'); } });
      actions.push({ label: '🎒 Mở Kho Đồ (Cường Hóa / Tẩy Dòng)', cls: 'bg-purple-500 text-white', fn: () => { UI.closeDialogue(); UI.openInventory(Account.activeHeroId); } });
      actions.push({ label: '💬 Hỏi về Vũ Khí Theo Tướng', cls: 'bg-slate-700 text-slate-100', fn: () => UI.startTypewriter('Mỗi anh hùng chỉ tinh thông duy nhất 1 loại vũ khí cố định trong 8 dòng: Đại Kiếm, Dao Găm, Trượng, Cung, Sách, Rìu, Súng và Găng Tay Đấm Bốc. Toàn bộ hiệu ứng đánh thường độc quyền của tướng đều được mở sẵn tự nhiên!') });
    } else if (npcId === 'seraphina') {
      if (Game.p) {
        const st = Account.heroes[Game.p.id].stats;
        Game.p.hp = st.maxHp;
        Game.p.mp = st.maxMp;
        if (NetMgr.isClient()) NetMgr.notifyClientHeal(0, true);
        SFX.play('lvl');
      }
      text = 'Ta đã hồi đầy 100% Máu & Mana cho ngươi miễn phí! Hãy chọn Phước Lành Chuyến Đi (10 phút) hoặc Tẩy Điểm Tiềm Năng bên dưới.';
      actions.push({ label: '✨ Chọn Phước Lành (10 Phút) & Tẩy Điểm', cls: 'bg-pink-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openSeraphinaModal(); } });
      actions.push({ label: '💬 Hỏi về Thánh Địa', cls: 'bg-slate-700 text-slate-100', fn: () => UI.startTypewriter('Thánh Địa Aetheria được bao bọc bởi kết giới Ánh Sáng nên quái vật không thể xâm nhập. Hãy luôn ghé Bàn Đá Dịch Chuyển ở trung tâm để bay tới bất kỳ chương nào ngươi đã mở khóa!') });
    } else if (npcId === 'carpenter') {
      actions.push({ label: '🛋️ Mở Tiệm Nội Thất (Mua Bằng Vàng)', cls: 'bg-amber-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openFurnitureShopModal(); } });
      actions.push({ label: '💬 Hỏi về Độ Ấm Cúng & Giá Vũ Khí', cls: 'bg-slate-700 text-slate-100', fn: () => UI.startTypewriter('Mỗi món đồ khác loại bạn đặt trong Phòng Riêng ở Khu Tây sẽ tăng Điểm Ấm Cúng và danh hiệu ngôi nhà! Đừng quên tương tác [F] vào Giá Treo Vũ Khí để trưng bày vũ khí xịn nhất từ Kho Đồ, và săn Boss 7 Chương để sưu tập 11 Kỷ Vật Trang Trí hiếm!') });
    } else if (npcId === 'shade') {
      actions.push({ label: '🕶️ Mở Chợ Đen Bóng Đêm', cls: 'bg-purple-500 text-white', fn: () => { UI.closeDialogue(); UI.openShadeModal(); } });
      actions.push({ label: '💬 Hỏi về vùng đất này', cls: 'bg-slate-700 text-slate-100', fn: () => UI.startTypewriter(Game.currentMap.lore) });
    } else if (npcId === 'knight') {
      const m = Game.currentMap;
      if (Game.rescueState && !Game.rescueState.talked) {
        Game.rescueState.talked = true;
        Account.goldenKeys++;
        Account.rescuedLore[m.id] = m.rescueLore;
        Account.save(false);
        SFX.play('lvl');
        text = `Cảm ơn ân nhân! Hãy nhận lấy 🗝️ 1 Chìa Khóa Rương Vàng! Bí mật ta nghe được ở ${m.name}: "${m.rescueLore}"`;
        actions.push({ label: '🗝️ Mở Rương Vàng Ngay (Dùng 1 Chìa)', cls: 'bg-amber-400 text-slate-950', fn: () => { UI.useGoldenKey(); UI.closeDialogue(); } });
      } else {
        text = `Lời khuyên của ta tại ${m.name}: "${m.rescueLore}"`;
        if (Account.goldenKeys > 0) actions.push({ label: `🗝️ Dùng Chìa Khóa Rương Vàng (Có ${Account.goldenKeys})`, cls: 'bg-amber-400 text-slate-950', fn: () => { UI.useGoldenKey(); UI.closeDialogue(); } });
      }
    }

    actions.push({ label: '🚪 Rời đi', cls: 'bg-slate-700 text-slate-200', fn: () => UI.closeDialogue() });

    const actBox = document.getElementById('dlgActions');
    actBox.innerHTML = '';
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = `rpg-btn px-3.5 py-2 rounded-xl text-xs font-extrabold ${a.cls}`;
      b.textContent = a.label;
      b.onclick = a.fn;
      actBox.appendChild(b);
    });
    this.startTypewriter(text);
  },

  startTypewriter(fullText) {
    if (this.typeTimer) clearInterval(this.typeTimer);
    this.typeFullText = fullText;
    const box = document.getElementById('dlgText');
    box.textContent = '';
    let idx = 0;
    this.typeTimer = setInterval(() => {
      idx += 2;
      box.textContent = fullText.slice(0, idx);
      if (idx % 6 === 0) SFX.play('blip');
      if (idx >= fullText.length) {
        clearInterval(this.typeTimer);
        this.typeTimer = null;
      }
    }, 18);
  },

  skipTypewriter() {
    if (this.typeTimer) {
      clearInterval(this.typeTimer);
      this.typeTimer = null;
      document.getElementById('dlgText').textContent = this.typeFullText;
    }
  },

  closeDialogue() {
    if (this.typeTimer) { clearInterval(this.typeTimer); this.typeTimer = null; }
    const ov = document.getElementById('dialogueOverlay');
    if (ov) ov.classList.add('hidden');
    this.activeDialogueNpcId = null;
    if (this.activeCutscene) {
      this.finishCutscene();
      return;
    }
    if (Game.state === 'DIALOGUE') Game.state = 'PLAYING';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
  },

  /* ==================== CHAPTER 1 STORY CUTSCENE & 12 STORY NPCS ==================== */
  interactStoryNpc(npcId) {
    if (typeof STORY_CH1 === 'undefined') return;
    const npc = STORY_CH1.getNpcDef(npcId);
    if (!npc) return;
    Account.markNpcTalked(npcId);
    const step = Account.getCh1Step ? Account.getCh1Step() : 0;
    const sq = (Account.storyProgress && Account.storyProgress.sideQuests) || {};

    if (npcId === 'npc_nyx' && step === 0 && !Account.hasSeenScene('ch1_intro_square')) {
      this.openCutscene('ch1_intro_square', {
        title: 'Hồi I • Quảng Trường Phán Quyết',
        advanceToStep: 1,
        onComplete: () => {
          UI.toast('📜 Mục tiêu mới: Ghé Lò Rèn Lão Bách nhận Ổ Khảm Thánh Ấn!', 'text-amber-300');
          if (typeof Game !== 'undefined' && Game.syncStoryNpcVisibility) Game.syncStoryNpcVisibility();
        }
      });
      return;
    }
    if (npcId === 'npc_blacksmith_bach' && step <= 1 && !Account.hasSeenScene('ch1_forge_socket')) {
      this.openCutscene('ch1_forge_socket', {
        title: 'Hồi II • Lò Rèn Lão Bách & Ổ Khảm Thánh Ấn',
        advanceToStep: 2,
        onComplete: () => {
          if (Account.grantClue && Account.grantClue('clue_red_mud_boots')) {
            UI.toast('🔍 Manh mối (2/3): Đôi ủng dính đất sét đỏ Rừng Đông của Tu Sĩ Mạc!', 'text-sky-300');
          }
          UI.toast('📜 Mục tiêu mới: Ra Rừng Biên Giới Ch.I gặp Bác Ba Tiều Phu!', 'text-amber-300');
        }
      });
      return;
    }
    if (npcId === 'npc_blacksmith_bach' && step >= 2 && Account.grantClue && !Account.hasClue('clue_red_mud_boots')) {
      Account.grantClue('clue_red_mud_boots');
      this.toast('🔍 Thu thập Manh Mối: Đôi ủng Tu Sĩ Mạc dính đất sét đỏ Rừng Đông!', 'text-sky-300');
    }
    if (npcId === 'npc_innkeeper_sau' && Account.grantClue && Account.grantClue('clue_midnight_cart')) {
      this.toast('🔍 Thu thập Manh Mối: Lời khai xe ngựa lúc nửa đêm giờ Tý của Bà Sáu!', 'text-sky-300');
    }
    if (npcId === 'npc_woodcutter_ba' && step <= 2 && !Account.hasSeenScene('ch1_forest_gate')) {
      this.openCutscene('ch1_forest_gate', {
        title: 'Hồi III • Cổng Rừng Biên Giới',
        advanceToStep: 3,
        onComplete: () => UI.toast('📜 Mục tiêu mới: Cứu Thương Nhân Hải trong Rừng Biên Giới!', 'text-amber-300')
      });
      return;
    }
    if (npcId === 'npc_refugee_hai') {
      if (Account.grantClue && Account.grantClue('clue_east_manifest')) {
        this.toast('🔍 Thu thập Manh Mối: Tờ vận đơn Dấu Sáp Đỏ "Cổng Đông — 00:30"!', 'text-sky-300');
      }
      if (step <= 3 && !Account.hasSeenScene('ch1_refugee_and_pillar')) {
        this.openCutscene('ch1_refugee_and_pillar', {
          title: 'Hồi IV • Cứu Thương Nhân Hải',
          advanceToStep: 4,
          onComplete: () => UI.toast('📜 Mục tiêu mới: Đột kích Doanh Trại Goblin & hạ Thủ Lĩnh Goblin!', 'text-orange-300')
        });
        return;
      }
    }
    if (npcId === 'npc_baker_minh' && !sq.bakerGiftClaimed) {
      Account.storyProgress.sideQuests.bakerGiftClaimed = true;
      Account.addPotion('potion_hp', 1, 99);
      Account.save(false);
      SFX.play('lvl');
      this.toast('🥖 Bác Minh tặng miễn phí +1 Bánh Mì Nóng (1x Bình Máu)!', 'text-amber-300');
      this.openStoryNpcDialogue(npcId, 0);
      return;
    }
    if (npcId === 'npc_herb_girl_may' && (step >= 6 || (Account.storyProgress && Account.storyProgress.foundProps && Account.storyProgress.foundProps.prop_herb_basket)) && !sq.mayBasketReturned) {
      Account.storyProgress.sideQuests.mayBasketReturned = true;
      Account.addPotion('potion_hp', 2, 99);
      Account.gold += 150;
      Account.save(false);
      SFX.play('lvl');
      this.toast('🧺 Đã trao tin Giỏ Thuốc Ông Năm cho Bé Mây! Nhận +2 Bình Máu & +150🪙!', 'text-pink-300');
      if (step >= 6 && sq.tungBountyClaimed && !Account.hasSeenScene('ch1_epilogue_town')) {
        this.openCutscene('ch1_epilogue_town', {
          title: 'Hồi Kết Chương I • Ánh Sáng Đẩy Lùi Ma Vương',
          advanceToStep: 7,
          onComplete: () => UI.toast('🎉 Hoàn thành Chương I! Tiến xuống Đầm Lầy Độc (Chương II)!', 'text-emerald-300')
        });
        return;
      }
      if (step >= 6 && !sq.tungBountyClaimed) {
        this.toast('🛡️ Hãy gặp Đội Trưởng Tùng gần Cổng Nam để nhận thưởng & kết thúc Chương I!', 'text-amber-200');
      }
      this.openStoryNpcDialogue(npcId, 0);
      return;
    }
    if (npcId === 'npc_guard_tung' && step >= 6 && !sq.tungBountyClaimed) {
      Account.storyProgress.sideQuests.tungBountyClaimed = true;
      Account.gold += 350;
      Account.addPotion('potion_hp', 2, 99);
      Account.addPotion('potion_mp', 1, 99);
      Account.save(false);
      SFX.play('lvl');
      this.toast('🛡️ Phần thưởng Đội Trưởng Tùng: +350🪙, +2 Bình Máu & +1 Bình Mana!', 'text-emerald-300');
      if (sq.mayBasketReturned && !Account.hasSeenScene('ch1_epilogue_town')) {
        this.openCutscene('ch1_epilogue_town', {
          title: 'Hồi Kết Chương I • Ánh Sáng Đẩy Lùi Ma Vương',
          advanceToStep: 7,
          onComplete: () => UI.toast('🎉 Đã mở khóa hành trình Chương II — Đầm Lầy Độc!', 'text-emerald-300')
        });
      } else if (!sq.mayBasketReturned) {
        this.toast('🧺 Đừng quên báo tin bình an của Ông Năm cho Bé Mây để hoàn tất Chương I!', 'text-pink-200');
        this.openStoryNpcDialogue(npcId, 0);
      } else {
        Account.advanceCh1Step(7);
        this.openStoryNpcDialogue(npcId, 0);
      }
      return;
    }

    this.openStoryNpcDialogue(npcId, 0);
  },

  openStoryNpcDialogue(npcId, lineIdx = 0) {
    if (typeof STORY_CH1 === 'undefined') return;
    const npc = STORY_CH1.getNpcDef(npcId);
    if (!npc) return;
    const step = Account.getCh1Step ? Account.getCh1Step() : 0;
    let lines = STORY_CH1.getNpcDialogue(npcId, step);
    if (npcId === 'npc_acolyte_mac' && Account.isTownInterrogationSolved && Account.isTownInterrogationSolved()) {
      lines = [{ speaker: npc.name, title: npc.title, role: npc.title, color: (npc.palette && npc.palette.accent) || '#ef4444', text: npc.dialogues.post }];
    } else if (npcId === 'npc_lost_knight_ch1' && npc.dialogues) {
      const dsF2 = Game && Game.dungeonState;
      const txt = (dsF2 && dsF2.floorSubBossDefeated)
        ? npc.dialogues.post
        : (dsF2 && (dsF2.shardsCollected || 0) > 0)
          ? npc.dialogues.mid
          : npc.dialogues.early;
      lines = [{ speaker: npc.name, title: npc.title, role: npc.title, color: (npc.palette && npc.palette.accent) || '#fde047', text: txt }];
    }
    const cur = lines[Math.min(lineIdx, Math.max(0, lines.length - 1))] || {
      speaker: npc.name,
      title: npc.title,
      role: npc.title,
      text: STORY_CH1.getAmbientBark(npcId, step >= 6, 0) || '...'
    };

    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (Game.state !== 'DIALOGUE' && Game.state !== 'MODAL') Game.prevStateBeforeModal = Game.state;
    Game.state = 'DIALOGUE';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    this.activeDialogueNpcId = npcId;
    this.setDialoguePortrait(npcId, cur.speaker || npc.name);

    document.getElementById('dlgName').textContent = cur.speaker || npc.name;
    document.getElementById('dlgRole').textContent = cur.title || cur.role || npc.title;
    document.getElementById('dialogueOverlay').classList.remove('hidden');

    const actions = [];
    if (lineIdx + 1 < lines.length) {
      actions.push({ label: `💬 Đọc tiếp (${lineIdx + 2}/${lines.length})`, cls: 'bg-amber-400 text-slate-950', fn: () => UI.openStoryNpcDialogue(npcId, lineIdx + 1) });
    }
    if (npcId === 'npc_acolyte_mac' && STORY_CH1.puzzles && STORY_CH1.puzzles.townInterrogation) {
      const puz = STORY_CH1.puzzles.townInterrogation;
      const clueCnt = Account.getClueCount ? Account.getClueCount() : 0;
      if (Account.isTownInterrogationSolved && Account.isTownInterrogationSolved()) {
        actions.push({ label: '✓ Đã vạch mặt Tu Sĩ Mạc (Giải Đố 1)', cls: 'bg-emerald-800 text-emerald-200', fn: () => {} });
      } else if (clueCnt >= (puz.minCluesRequired || 2)) {
        actions.push({
          label: puz.triggerLabel || '🔍 Đối chất về chuyến xe Ma Thạch',
          cls: 'bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950',
          fn: () => { UI.closeDialogue(); UI.openTownInterrogationModal(0); }
        });
      } else {
        actions.push({
          label: `🔒 Cần >=2/3 Manh Mối để đối chất (Hiện có ${clueCnt}/3)`,
          cls: 'bg-slate-800 text-amber-200',
          fn: () => UI.startTypewriter(`Hiện mới có ${clueCnt}/3 manh mối! Hãy hỏi Bà Sáu, Lão Bách và Thương Nhân Hải (hoặc kiểm tra Xe Ngựa Vỡ) để đủ 2 manh mối đối chất Tu Sĩ Mạc.`)
        });
      }
    }
    if (npcId === 'npc_blacksmith_bach') {
      actions.push({ label: '💎 Mở Lò Rèn Khảm Ấn', cls: 'bg-orange-400 text-slate-950', fn: () => { UI.closeDialogue(); UI.openForgeModal('rune'); } });
    }
    if (npcId === 'npc_nyx' && Account.hasSeenScene('ch1_intro_square')) {
      actions.push({ label: '📖 Xem Lại Quảng Trường Phán Quyết', cls: 'bg-purple-600 text-white', fn: () => { UI.closeDialogue(); UI.openCutscene('ch1_intro_square', { title: 'Hồi I • Quảng Trường Phán Quyết' }); } });
    }
    if (npcId === 'npc_guard_tung' && Account.hasSeenScene('ch1_epilogue_town')) {
      actions.push({ label: '📖 Xem Lại Hồi Kết Chương I', cls: 'bg-emerald-600 text-white', fn: () => { UI.closeDialogue(); UI.openCutscene('ch1_epilogue_town', { title: 'Hồi Kết Chương I' }); } });
    }
    actions.push({ label: '🚪 Rời đi', cls: 'bg-slate-700 text-slate-200', fn: () => UI.closeDialogue() });

    const actBox = document.getElementById('dlgActions');
    actBox.innerHTML = '';
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = `rpg-btn px-3.5 py-2 rounded-xl text-xs font-extrabold ${a.cls}`;
      b.textContent = a.label;
      b.onclick = a.fn;
      actBox.appendChild(b);
    });
    this.startTypewriter(cur.text || '');
  },

  openTownInterrogationModal(qIdx = 0, wrongReplyMsg = '') {
    if (typeof STORY_CH1 === 'undefined' || !STORY_CH1.puzzles || !STORY_CH1.puzzles.townInterrogation) return;
    const puz = STORY_CH1.puzzles.townInterrogation;
    const q = puz.questions[qIdx];
    this.openModalShell('puzzle_ch1_mac', `🔍 ĐỐI CHẤT TU SĨ MẠC (${Math.min(qIdx + 1, puz.questions.length)}/${puz.questions.length})`, 'max-w-2xl');
    const body = document.getElementById('modalBody');
    if (!q) {
      const sr = puz.successResult;
      body.innerHTML = `
        <div class="space-y-3 text-xs">
          <div class="p-3.5 rounded-xl bg-emerald-950/75 border-2 border-emerald-400">
            <div class="font-cartoon text-base font-extrabold text-emerald-300 mb-1">🎯 VẠCH TRẦN THÀNH CÔNG!</div>
            <p class="text-slate-100 font-bold mb-2">Tu Sĩ Mạc hoảng loạn đánh rơi <b>${sr.itemDropped}</b>!</p>
            <div class="p-2.5 rounded-lg bg-slate-950/85 border border-rose-400/60 text-amber-200 italic mb-2">"${sr.noteText}"</div>
            <p class="text-sky-300 font-extrabold">💙 ${sr.lyraReaction}</p>
          </div>
          <div class="p-3 rounded-xl bg-amber-950/50 border border-amber-400/70 text-amber-200 font-extrabold">
            🎁 Phần thưởng nhận được: ${puz.reward.desc}
          </div>
          <button onclick="UI.closeModal()" class="rpg-btn w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 font-cartoon font-extrabold text-sm">
            ✓ Hoàn Tất &amp; Tiếp Tục
          </button>
        </div>
      `;
      return;
    }

    const clueChips = (puz.requiredClueIds || []).map(cid => {
      const cl = STORY_CH1.getClueDef ? STORY_CH1.getClueDef(cid) : (STORY_CH1.clues && STORY_CH1.clues[cid]);
      const known = Account.hasClue && Account.hasClue(cid);
      if (!cl || !known) return '';
      return `<div class="p-2 rounded-lg bg-sky-950/70 border border-sky-400/50 text-[11px] text-sky-100"><b class="text-amber-300">${cl.icon} ${cl.title}</b> (${cl.sourceName}): ${cl.summary}</div>`;
    }).join('');

    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="p-3 rounded-xl bg-slate-900/90 border-2 border-rose-500/60">
          <div class="text-[11px] font-black text-rose-300 mb-1">Tu Sĩ Mạc (Phái Kim Quyền 70%) chống chế:</div>
          <div class="text-sm font-extrabold text-slate-100 italic">"${q.macClaim}"</div>
        </div>
        ${clueChips ? `<div class="space-y-1.5"><div class="text-[11px] font-extrabold text-sky-300">🔎 Manh mối bạn đang nắm giữ:</div>${clueChips}</div>` : ''}
        ${wrongReplyMsg ? `<div class="p-2.5 rounded-xl bg-rose-950/85 border border-rose-400 text-rose-200 font-extrabold">${wrongReplyMsg}</div>` : ''}
        <div class="space-y-2 pt-1">
          <div class="text-[11px] font-extrabold text-amber-300">Chọn lập luận phản bác (${qIdx + 1}/${puz.questions.length}):</div>
          ${q.options.map((opt, idx) => `
            <button onclick="UI.answerTownInterrogation(${qIdx}, ${idx})"
                    class="rpg-btn w-full text-left p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs">
              <span class="font-black text-amber-300 mr-1.5">${opt.key}.</span> ${opt.text}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  },

  answerTownInterrogation(qIdx, optIdx) {
    if (typeof STORY_CH1 === 'undefined' || !STORY_CH1.puzzles || !STORY_CH1.puzzles.townInterrogation) return;
    const puz = STORY_CH1.puzzles.townInterrogation;
    const q = puz.questions[qIdx];
    if (!q) return;
    const opt = q.options[optIdx];
    if (!opt) return;
    if (optIdx === q.correctIndex) {
      SFX.play('lvl');
      if (qIdx + 1 < puz.questions.length) {
        this.toast('🎯 Phản bác chính xác! Tiếp tục chất vấn!', 'text-emerald-300');
        this.openTownInterrogationModal(qIdx + 1, '');
      } else {
        const wasNew = Account.solveTownInterrogation ? Account.solveTownInterrogation() : true;
        if (wasNew) {
          Account.gold += (puz.reward.gold || 250);
          Account.addPotion('potion_hp', 2, 99);
          Account.addPotion('potion_mp', 1, 99);
          Account.save(false);
        }
        this.toast('⚖️ Vạch mặt Tu Sĩ Mạc thành công! Nhận +250🪙, +2 Bình Máu, +1 Bình Mana!', 'text-amber-300');
        this.openTownInterrogationModal(puz.questions.length, '');
      }
    } else {
      SFX.play('hit');
      this.openTownInterrogationModal(qIdx, opt.wrongReply || 'Lyra: "Lập luận chưa thuyết phục, thử chứng cứ khác xem!"');
    }
  },

  openCutscene(sceneIdOrLines, opts = {}) {
    if (typeof STORY_CH1 === 'undefined') return false;
    const isId = typeof sceneIdOrLines === 'string';
    if (this.activeCutscene && isId && this.activeCutscene.sceneId === sceneIdOrLines) return false;
    const lines = isId ? STORY_CH1.getScene(sceneIdOrLines) : sceneIdOrLines;
    if (!Array.isArray(lines) || lines.length === 0) return false;

    const dlgOv = document.getElementById('dialogueOverlay');
    if (dlgOv) dlgOv.classList.add('hidden');
    if (this.typeTimer) { clearInterval(this.typeTimer); this.typeTimer = null; }
    if (this.activeCutscene && this.activeCutscene.timer) {
      clearInterval(this.activeCutscene.timer);
    }

    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (Game.state !== 'DIALOGUE' && Game.state !== 'MODAL') Game.prevStateBeforeModal = Game.state;
    Game.state = 'DIALOGUE';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }

    this.activeCutscene = {
      sceneId: isId ? sceneIdOrLines : (opts.sceneId || null),
      lines,
      idx: 0,
      opts: opts || {},
      timer: null,
      fullText: ''
    };
    const badge = document.getElementById('storySceneBadge');
    if (badge) badge.textContent = opts.title ? `📖 ${opts.title}` : '📖 CỐT TRUYỆN CHƯƠNG I';
    const ov = document.getElementById('storyCutsceneOverlay');
    if (ov) ov.classList.remove('hidden');
    this.renderCutsceneLine();
    return true;
  },

  resolveCutscenePortraitSrc(speakerName, lineText = '') {
    const sp = String(speakerName || '').toLowerCase();
    const tx = String(lineText || '').toLowerCase();
    const hasNpc = id => (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('npcs', id));

    // 1) Church Leaders, Demon King, Bosses & Cutscene Props (pixel art PNGs)
    if ((sp.includes('giáo hoàng') || sp.includes('valerius')) && hasNpc('pope_valerius')) return 'assets/npcs/pope_valerius.png?v=2';
    if ((sp.includes('hồng y') || sp.includes('malakor')) && hasNpc('cardinal_malakor')) return 'assets/npcs/cardinal_malakor.png?v=2';
    if ((sp.includes('giám mục') || sp.includes('thaddeus')) && hasNpc('archbishop_thaddeus')) return 'assets/npcs/archbishop_thaddeus.png?v=2';
    if ((sp.includes('ma vương') || sp.includes('quỷ vương')) && hasNpc('demon_king')) return 'assets/npcs/demon_king.png?v=2';
    if (sp.includes('bia đá') && hasNpc('prop_stone_stele')) return 'assets/npcs/prop_stone_stele.png?v=2';
    if ((sp.includes('mật thư') || sp.includes('sáp đỏ') || sp.includes('mẩu giấy') || sp.includes('lá thư') || sp.includes('cuộn giấy')) && hasNpc('prop_secret_letter')) {
      return 'assets/npcs/prop_secret_letter.png?v=2';
    }
    if ((sp.includes('thủ lĩnh goblin') || sp.includes('goblin bạo chúa')) && typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('bosses', 'goblin_warlord')) {
      return 'assets/bosses/goblin_warlord.png?v=2';
    }

    // 2) All 12 Chapter I Story NPCs (checked before generic HEROES so Ch.I NPC Nyx uses npc_nyx.png!)
    if (typeof STORY_CH1 !== 'undefined' && STORY_CH1.npcs) {
      const matched = STORY_CH1.npcs.find(n => {
        const nl = n.name.toLowerCase();
        return sp.includes(nl) || sp.includes(n.id) || (sp.length >= 4 && nl.includes(sp));
      });
      if (matched && hasNpc(matched.id)) return `assets/npcs/${matched.id}.png?v=2`;
    }

    // 3) Existing Hub NPCs if speaking in cutscenes
    if (typeof NPCS !== 'undefined') {
      for (const [nid, nd] of Object.entries(NPCS)) {
        if ((sp.includes(nid) || (nd.name && sp.includes(nd.name.toLowerCase()))) && hasNpc(nid)) {
          return `assets/npcs/${nid}.png?v=2`;
        }
      }
    }

    // 4) Narrator lines referencing stele / letter / demon king -> crisp pixel art prop/emblem
    if (sp.includes('dẫn chuyện') || sp === '') {
      if (tx.includes('bia đá') && hasNpc('prop_stone_stele')) return 'assets/npcs/prop_stone_stele.png?v=2';
      if ((tx.includes('mật thư') || tx.includes('sáp đỏ')) && hasNpc('prop_secret_letter')) return 'assets/npcs/prop_secret_letter.png?v=2';
      if (hasNpc('prop_secret_letter')) return 'assets/npcs/prop_secret_letter.png?v=2';
    }
    return null;
  },

  drawCutscenePortrait(speakerName, lineText = '') {
    const cv = document.getElementById('storyPortraitCanvas');
    const imgEl = document.getElementById('storyPortraitImg');
    const sp = String(speakerName || '').toLowerCase();
    const t = (typeof Game !== 'undefined' && Game.time) ? Game.time : 0;

    // Prefer crisp pixel-art <img> (object-contain, zero head/mitre/horn clipping!) for NPCs, Leaders, Demon King & Props
    const imgSrc = this.resolveCutscenePortraitSrc(speakerName, lineText);
    if (imgSrc && imgEl) {
      imgEl.src = imgSrc;
      imgEl.alt = speakerName || '';
      imgEl.classList.remove('hidden');
      if (cv) cv.classList.add('hidden');
      return;
    }

    if (imgEl) imgEl.classList.add('hidden');
    if (!cv) return;
    cv.classList.remove('hidden');
    const c = cv.getContext('2d');
    c.clearRect(0, 0, cv.width, cv.height);

    // Playable Heroes (4-dir pixel art rendered cleanly via drawHeroVisual dir: 'down')
    if (typeof HEROES !== 'undefined' && typeof drawHeroVisual === 'function') {
      const matchedHero = HEROES.find(h => sp.includes(h.id) || sp.includes(h.name.toLowerCase()));
      if (matchedHero) {
        drawHeroVisual(c, matchedHero.id, { x: cv.width / 2, y: cv.height * 0.72, time: t, moving: false, facing: 1, dir: 'down', showWeapon: false, scale: 1.25 });
        return;
      }
    }
    if (typeof STORY_CH1 !== 'undefined' && typeof drawNPCVisual === 'function') {
      const matched = STORY_CH1.npcs.find(n => sp.includes(n.name.toLowerCase()) || sp.includes(n.id));
      if (matched) {
        drawNPCVisual(c, matched.id, cv.width / 2, cv.height * 0.70, t, 1.55, null, false);
        return;
      }
    }
    // Ultimate fallback crest if sprite asset is unavailable
    c.save();
    c.fillStyle = sp.includes('quỷ vương') || sp.includes('ma vương') ? '#3b0764' : sp.includes('sáp đỏ') ? '#4c0519' : '#451a03';
    c.fillRect(0, 0, cv.width, cv.height);
    c.font = '900 36px Nunito'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = sp.includes('quỷ vương') || sp.includes('ma vương') ? '#e879f9' : sp.includes('sáp đỏ') ? '#fb7185' : '#fde68a';
    c.fillText(sp.includes('quỷ vương') || sp.includes('ma vương') ? '👁️' : sp.includes('sáp đỏ') ? '📜' : '📝', cv.width / 2, cv.height / 2);
    c.restore();
  },

  renderCutsceneLine() {
    const cs = this.activeCutscene;
    if (!cs) return;
    const line = cs.lines[cs.idx];
    if (!line) return this.finishCutscene();
    const nm = document.getElementById('storySpeakerName');
    const rl = document.getElementById('storySpeakerRole');
    const pg = document.getElementById('storyPageBadge');
    const nxt = document.getElementById('btnStoryNext');
    if (nm) { nm.textContent = line.speaker || 'Kể chuyện'; nm.style.color = line.color || '#fde047'; }
    if (rl) rl.textContent = line.title || line.role || '';
    if (pg) pg.textContent = `${cs.idx + 1}/${cs.lines.length}`;
    if (nxt) nxt.textContent = cs.idx >= cs.lines.length - 1 ? '✓ Hoàn Tất' : 'Tiếp Tục ▶';
    this.drawCutscenePortrait(line.speaker, line.text || '');
    this.startCutsceneTypewriter(line.text || '');
  },

  startCutsceneTypewriter(fullText) {
    const cs = this.activeCutscene;
    if (!cs) return;
    if (cs.timer) { clearInterval(cs.timer); cs.timer = null; }
    cs.fullText = String(fullText || '');
    const box = document.getElementById('storyDialogueText');
    if (!box) return;
    box.textContent = '';
    let i = 0;
    cs.timer = setInterval(() => {
      if (!this.activeCutscene) { clearInterval(cs.timer); return; }
      i += 3;
      box.textContent = cs.fullText.slice(0, i);
      if (i % 9 === 0 && typeof SFX !== 'undefined') SFX.play('blip');
      if (i >= cs.fullText.length) {
        clearInterval(cs.timer);
        cs.timer = null;
      }
    }, 16);
  },

  skipCutsceneTypewriter() {
    const cs = this.activeCutscene;
    if (!cs || !cs.timer) return false;
    clearInterval(cs.timer);
    cs.timer = null;
    const box = document.getElementById('storyDialogueText');
    if (box) box.textContent = cs.fullText;
    return true;
  },

  advanceCutscene() {
    const cs = this.activeCutscene;
    if (!cs) return;
    if (this.skipCutsceneTypewriter()) return;
    cs.idx++;
    if (cs.idx >= cs.lines.length) {
      this.finishCutscene();
    } else {
      this.renderCutsceneLine();
    }
  },

  finishCutscene() {
    const cs = this.activeCutscene;
    if (!cs) return;
    if (cs.timer) { clearInterval(cs.timer); cs.timer = null; }
    const ov = document.getElementById('storyCutsceneOverlay');
    if (ov) ov.classList.add('hidden');
    this.activeCutscene = null;

    if (Game.state === 'DIALOGUE') Game.state = 'PLAYING';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }

    if (cs.sceneId && Account.markSceneSeen) Account.markSceneSeen(cs.sceneId);
    if (typeof cs.opts.advanceToStep === 'number' && Account.advanceCh1Step) {
      Account.advanceCh1Step(cs.opts.advanceToStep);
    }
    if (typeof cs.opts.onComplete === 'function') {
      try { cs.opts.onComplete(); } catch (e) {}
    }
    this.updateHUD();
  },

  useGoldenKey() {
    if (Account.goldenKeys <= 0) return this.toast('Bạn chưa có Chìa Khóa Rương Vàng!', 'text-rose-400');
    if (Account.bag.length >= MAX_BAG_SIZE) return this.toast(`Túi đồ đã đầy (${MAX_BAG_SIZE}/${MAX_BAG_SIZE})!`, 'text-rose-400');
    Account.goldenKeys--;
    const keyGold = Math.round(850 * GOLD_DROP_MULT);
    Account.gold += keyGold;
    const dropCh = clamp(Math.floor((Game.currentMap && Game.currentMap.id && !Game.currentMap.isHub && !Game.currentMap.isRift) ? Game.currentMap.id : 1), 1, 7);
    const it = LootSys.generateTreasureChestItem(dropCh, Account.activeHeroId);
    Account.bag.push(it);
    SFX.play('lvl');
    Account.save(false);
    this.toast(`🗝️ Mở Rương Vàng: +${fmt(keyGold)} Vàng & [${RARITIES[it.rarity].name}] ${it.name} (+0)!`, 'text-amber-300');
  },

  /* ==================== MODAL SHELL ==================== */
  openModalShell(type, title, maxW = 'max-w-6xl') {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (Game.state !== 'MODAL') Game.prevStateBeforeModal = (Game.state === 'DIALOGUE' ? 'PLAYING' : Game.state);
    Game.state = 'MODAL';
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    this.currentModal = type;
    document.getElementById('modalTitle').textContent = title;
    const cont = document.getElementById('modalContainer');
    cont.className = `rpg-panel w-full ${maxW} max-h-[94vh] flex flex-col overflow-hidden`;
    document.getElementById('modalBackdrop').classList.remove('hidden');
  },

  closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
    this.currentModal = null;
    Game.state = Game.prevStateBeforeModal || 'TITLE';
    if (Game.state === 'TITLE') this.renderTitleScreen();
    else if (Game.state === 'SELECT') this.renderCharSelect();
    if (Game.state === 'PLAYING' && Game.p) {
      Account.computeHeroStats(Game.p.id);
      this.syncHeroHUD();
      if (NetMgr.isCoop() && NetMgr.isStarted()) NetMgr.syncMyProfile();
    }
    if (typeof MobileControls !== 'undefined') { MobileControls.resetInputs(); MobileControls.applyModeClass(); }
    Account.save(false);
  },

  /* ==================== SMART INVENTORY (WEAPON CLASS RESTRICTIONS + SIGNATURE) ==================== */
  openInventory(heroId = Account.activeHeroId) {
    this.invHeroId = heroId || Account.activeHeroId;
    this.selectedItemRef = null;
    this.openModalShell('inv', `🎒 KHO ĐỒ MỞ RỘNG (${MAX_BAG_SIZE} Ô) & TRANG BỊ 12 TƯỚNG`, 'max-w-7xl');
    this.renderInventoryModal();
  },

  getSelectedItemObj() {
    if (!this.selectedItemRef) return null;
    if (this.selectedItemRef.source === 'bag') return Account.bag.find(i => i.uid === this.selectedItemRef.uid) || null;
    const hd = Account.heroes[this.invHeroId];
    const eq = hd.equip[this.selectedItemRef.slot];
    return (eq && eq.uid === this.selectedItemRef.uid) ? eq : null;
  },

  renderInventoryModal() {
    Account.syncResin(Date.now());
    const hd = Account.heroes[this.invHeroId], hDef = getHeroDef(this.invHeroId), st = Account.computeHeroStats(this.invHeroId);
    document.getElementById('modalTitle').textContent = `🎒 KHO ĐỒ & TRANG BỊ — 🪙 ${fmt(Account.gold)} | 🌙 ${Account.resin}/${RESIN_MAX} | ✨ ${fmt(Account.essence)} | 🗝️ ${Account.goldenKeys}`;

    let bagItems = Account.bag.filter(it => this.invFilter === 'all' || it.slot === this.invFilter);
    bagItems.sort((a, b) => this.invSort === 'cp' ? LootSys.itemCP(b) - LootSys.itemCP(a) : (b.rarity - a.rarity) || (LootSys.itemCP(b) - LootSys.itemCP(a)));
    const selItem = this.getSelectedItemObj();

    document.getElementById('modalBody').innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#372d52]">
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
          ${HEROES.map(h => {
            const d = Account.heroes[h.id], active = h.id === this.invHeroId;
            const unlocked = !Account.isHeroUnlocked || Account.isHeroUnlocked(h.id);
            return `
              <button onclick="UI.switchInvHero('${h.id}')"
                      title="${unlocked ? h.title : `🔒 ${Account.getHeroUnlockReason ? Account.getHeroUnlockReason(h.id) : 'Chưa mở khóa'}`}"
                      class="rpg-btn px-2 py-1 rounded-xl flex items-center gap-1.5 shrink-0 ${active ? 'bg-amber-400 text-slate-950' : (unlocked ? 'bg-slate-800 text-slate-200' : 'bg-slate-900/90 text-slate-400 opacity-65')}">
                <canvas id="invMini_${h.id}" width="26" height="28" class="rounded bg-slate-950/70 shrink-0"></canvas>
                <div class="text-left leading-tight">
                  <div class="text-[11px] font-extrabold">${unlocked ? '' : '🔒 '}${h.name}</div>
                  <div class="text-[9px] font-bold opacity-80">${unlocked ? `Lv.${d.level}` : 'Khóa'}</div>
                </div>
              </button>`;
          }).join('')}
        </div>
        ${(() => {
          const invUnlocked = !Account.isHeroUnlocked || Account.isHeroUnlocked(this.invHeroId);
          if (!invUnlocked) {
            const reason = Account.getHeroUnlockReason ? Account.getHeroUnlockReason(this.invHeroId) : '';
            return `<span title="🔒 ${reason}" class="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-600 text-amber-300 text-xs font-extrabold shrink-0">🔒 Chưa Mở Khóa (${reason})</span>`;
          }
          if (this.invHeroId !== Account.activeHeroId || Game.prevStateBeforeModal === 'SELECT') {
            return `<button onclick="Game.enterBattle('${this.invHeroId}')" class="rpg-btn px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-cartoon font-extrabold text-sm shrink-0">
              ⚔️ Dùng ${hDef.name} Ra Trận!
            </button>`;
          }
          return '';
        })()}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-5 flex flex-col gap-3">
          <div class="rpg-card p-3">
            <div class="flex items-center gap-3">
              <canvas id="invPaperdoll" width="110" height="122" class="rounded-xl bg-slate-950/90 border-2 border-[#372d52] shrink-0"></canvas>
              <div class="flex-1 min-w-0">
                <div class="font-cartoon text-xl font-extrabold text-amber-300 leading-tight">${hDef.name}</div>
                <div class="text-xs font-extrabold" style="color:${hDef.accent}">${hDef.title}</div>
                <div class="text-[11px] text-cyan-300 font-extrabold mt-0.5">⚔️ Vũ khí sử dụng: ${getWeaponTypeName(hDef.weaponType)}</div>
                <div class="text-xs font-extrabold text-amber-200 mt-1">⚔️ Lực Chiến: <span class="text-amber-400">${fmt(st.cp)}</span> • Lv.${hd.level}</div>
                <div class="flex gap-1.5 mt-2">
                  <button onclick="UI.autoEquipBest()" class="rpg-btn flex-1 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-extrabold">⚡ Tự Mặc Hợp Hệ</button>
                  <button onclick="UI.unequipAll()" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-extrabold">🔓 Tháo Hết</button>
                </div>
              </div>
            </div>

            <div class="grid grid-cols-3 gap-2 mt-3">
              ${EQUIP_SLOTS.map(sl => {
                const it = hd.equip[sl.key];
                const isSel = selItem && this.selectedItemRef.source === 'equip' && this.selectedItemRef.slot === sl.key;
                if (!it) {
                  return `<div class="bg-slate-950/75 border-2 border-dashed border-slate-700 rounded-xl p-2 flex flex-col items-center justify-center min-h-[76px] text-slate-500">
                    ${getSlotVisualHTML(sl.key, '#475569', 24)}<span class="text-[10px] font-bold mt-0.5">${sl.label}</span><span class="text-[9px]">(Trống)</span></div>`;
                }
                const itRune = (it.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(it.socketRune) : null;
                return `
                  <div onclick="UI.selectItem('equip','${it.uid}','${sl.key}')"
                       class="inv-slot-tile bg-slate-950/90 border-2 rar-${it.rarity} rounded-xl p-1.5 cursor-pointer flex flex-col items-center justify-between min-h-[76px] transition ${isSel ? 'ring-2 ring-white scale-[1.02]' : 'hover:brightness-110'}">
                    <div class="w-full flex items-center justify-between text-[9px] font-black">
                      <span class="${it.isDefault ? 'text-emerald-300' : 'text-slate-400'}">${it.isDefault ? '🔒MĐ' : sl.label}</span>
                      <span class="text-amber-300">${it.enhance > 0 ? '+' + it.enhance : ''}</span>
                    </div>
                    ${getSlotVisualHTML(it, RARITIES[it.rarity].color, 26)}
                    <div class="text-[10px] font-extrabold truncate w-full text-center">${it.name}</div>
                    ${itRune ? `<div class="text-[8.5px] font-black truncate w-full text-center" style="color:${itRune.color}">[${itRune.icon} Khảm: ${itRune.shortName}]</div>` : ''}
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="rpg-card p-3">
            <div class="flex items-center justify-between mb-2">
              <span class="font-cartoon text-sm font-extrabold text-amber-300">📊 CHỈ SỐ THỰC TẾ</span>
              <span class="text-xs font-extrabold ${(hd.skillPoints || 0) > 0 ? 'text-amber-300 animate-pulse' : 'text-slate-400'}">✨ Điểm Kỹ Năng (SP): ${hd.skillPoints || 0}</span>
            </div>
            <div class="grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] bg-slate-950/75 p-2 rounded-xl border border-slate-800">
              <span>❤️ HP: <b class="text-rose-400">${fmt(st.maxHp)}</b></span>
              <span>💧 MP: <b class="text-sky-400">${fmt(st.maxMp)}</b> <span class="text-[9px] text-cyan-300">(+${st.mpRegen}/s)</span></span>
              <span>⚔️ Công: <b class="text-amber-300">${fmt(st.atk)}</b></span>
              <span>🛡️ Thủ: <b class="text-sky-300">${fmt(st.def)}</b></span>
              <span>⚡ TĐánh: <b class="text-emerald-300">${st.atkSpd}/s</b></span>
              <span>💥 CMạng: <b class="text-yellow-300">${st.crit}%</b></span>
              <span>💢 STCM: <b class="text-orange-300">${st.critDmg}%</b></span>
              <span>👟 TChạy: <b class="text-cyan-300">${st.spd}</b></span>
              <span>🩸 HMáu: <b class="text-red-400">${st.lifesteal}%</b></span>
              <span>⏳ GHChiêu: <b class="text-purple-300">${st.cdr}%</b></span>
              ${(st.skillDmg || 0) > 0 ? `<span>✨ STKỹ: <b class="text-fuchsia-300">+${st.skillDmg}%</b></span>` : ''}
            </div>
            <div class="mt-2 bg-slate-950/75 p-2 rounded-xl border border-amber-400/35 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]">
              <div class="flex flex-wrap items-center gap-1.5 font-extrabold">
                ${(['Q', 'E', 'R', 'BASIC', 'DASH']).map(sl => {
                  const isAct = typeof SkillTreeSys !== 'undefined' && SkillTreeSys.isActiveSkillSlot(sl);
                  const lv = (hd.skillLevels && typeof hd.skillLevels[sl] === 'number') ? hd.skillLevels[sl] : (isAct ? 1 : 0);
                  const br = hd.skillBranches && hd.skillBranches[sl];
                  const br2 = hd.skillBranches && hd.skillBranches[sl + '2'];
                  return `<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700">${sl === 'BASIC' ? '⚔️' : sl === 'DASH' ? '💨' : sl}: <b class="text-amber-300">${lv}${isAct ? '/20' : ''}</b>${br ? `<b class="${br === 'A' ? 'text-sky-300' : 'text-orange-400'}">·${br}</b>` : ''}${br2 ? `<b class="text-fuchsia-300">·${br2}</b>` : ''}</span>`;
                }).join('')}
              </div>
              <button onclick="UI.openSkillTreeModal('${hd.id}')" class="rpg-btn px-3 py-1.5 min-h-[38px] rounded-lg bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-black shrink-0">
                ✨ Cây Kỹ Năng <span class="kbd-hint">[K]</span>
              </button>
            </div>

            <!-- Active Artifact Sets (28 Sets, 2-Piece & 4-Piece Activation!) -->
            <div class="mt-2 pt-2 border-t border-slate-800 text-[10px] space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-purple-300">🌀 BỘ THÁNH DI VẬT ĐANG KÍCH HOẠT (2 / 4 MÓN)</span>
                <span class="text-[9px] text-sky-300 font-bold">Tìm Cổng Bí Cảnh trong Mê Cung Ch.I–VII</span>
              </div>
              ${(!st.activeArtifactSets || st.activeArtifactSets.length === 0)
                ? `<div class="text-slate-400">Chưa mặc Thánh Di Vật thuộc Bộ. Hãy bước vào <b>4 Cổng Bí Cảnh</b> nằm ngay trong Mê Cung từng Chương để farm 28 Bộ!</div>`
                : st.activeArtifactSets.map(as => {
                    const badgeTxt = as.active4 ? `✓ (4/4) ${as.name}` : as.active2 ? `✓ (2/4) ${as.name}` : `○ (${as.count}/4) ${as.name}`;
                    const bdrCls = as.active4 ? 'border-amber-400/75 bg-amber-950/25' : as.active2 ? 'border-emerald-500/60 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/80';
                    return `<div class="p-1.5 rounded-lg border ${bdrCls}">
                      <div class="font-extrabold flex items-center justify-between gap-1" style="color:${as.color}">
                        <span>${as.icon} ${badgeTxt}</span>
                        <span class="text-[9px] text-slate-400">Ch.${as.chapter}</span>
                      </div>
                      <div class="${as.active2 ? 'text-emerald-300 font-bold' : 'text-slate-500'}">${as.active2 ? '✓' : '○'} (2/4) ${as.b2}</div>
                      <div class="${as.active4 ? 'text-amber-300 font-bold' : 'text-slate-500'}">${as.active4 ? '✓' : '○'} (4/4) ${as.b4}</div>
                    </div>`;
                  }).join('')}
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 flex flex-col gap-3">
          <div class="rpg-card p-3 flex flex-col">
            ${(() => {
              const totalBossMats = BOSS_CRAFT_MATERIAL_LIST.reduce((s, m) => s + Account.getMaterialCount(m.id), 0);
              const totalMiniBossMats = (typeof MINIBOSS_MATERIAL_LIST !== 'undefined')
                ? MINIBOSS_MATERIAL_LIST.reduce((s, m) => s + Account.getMaterialCount(m.id), 0)
                : 0;
              const totalAlchMats = (typeof ALCHEMY_MATERIAL_LIST !== 'undefined')
                ? ALCHEMY_MATERIAL_LIST.reduce((s, m) => s + Account.getMaterialCount(m.id), 0)
                : 0;
              const totalSpecItems = (typeof SPECIAL_ITEM_LIST !== 'undefined')
                ? SPECIAL_ITEM_LIST.reduce((s, m) => s + Account.getMaterialCount(m.id), 0)
                : 0;
              const totalAllMats = totalBossMats + totalMiniBossMats + totalAlchMats + totalSpecItems;
              const totalPotions = (typeof ALCHEMY_POTION_LIST !== 'undefined')
                ? ALCHEMY_POTION_LIST.reduce((s, p) => s + Account.getPotionCount(p.id), 0)
                : (Account.potions || 0);
              return `
                <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <button onclick="UI.setInvBagTab('equip')" class="rpg-btn px-3 py-1.5 rounded-xl text-xs font-extrabold ${this.invBagTab === 'equip' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}">
                      ⚔️ Trang Bị (${Account.bag.length}/${MAX_BAG_SIZE})
                    </button>
                    <button onclick="UI.setInvBagTab('materials')" class="rpg-btn px-3 py-1.5 rounded-xl text-xs font-extrabold ${this.invBagTab === 'materials' ? 'bg-purple-400 text-slate-950' : 'bg-slate-800 text-purple-200'}">
                      🧪 Nguyên Liệu (${totalAllMats})
                    </button>
                    <button onclick="UI.setInvBagTab('alchemy')" class="rpg-btn px-3 py-1.5 rounded-xl text-xs font-extrabold ${this.invBagTab === 'alchemy' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-emerald-200'}">
                      ⚗️ Dược Phẩm (${totalPotions})
                    </button>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    ${Account.goldenKeys > 0 ? `<button onclick="UI.useGoldenKey(); UI.renderInventoryModal();" class="rpg-btn px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold">🗝️ Mở Rương Vàng (${Account.goldenKeys})</button>` : ''}
                    ${this.invBagTab === 'equip' ? `
                      <button onclick="UI.setInvSort('${this.invSort === 'cp' ? 'rar' : 'cp'}')" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-700 text-slate-100 text-[11px] font-extrabold">🔃 Xếp: ${this.invSort === 'cp' ? 'Lực Chiến' : 'Độ Hiếm'}</button>
                      <button onclick="UI.salvageBulk(2)" class="rpg-btn px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold">♻️ Phân Giải (≤ Lam)</button>
                    ` : `
                      <button onclick="UI.openSkillTreeModal('${this.invHeroId}')" class="rpg-btn px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950 text-[11px] font-extrabold">✨ Cây Kỹ Năng</button>
                      <button onclick="UI.openForgeModal()" class="rpg-btn px-2.5 py-1 rounded-lg bg-gradient-to-r from-orange-400 to-amber-500 text-slate-950 text-[11px] font-extrabold">🔥 Lò Rèn Borin</button>
                    `}
                  </div>
                </div>`;
            })()}

            ${this.invBagTab === 'alchemy' ? `
              <div class="touch-scroll max-h-[430px] overflow-y-auto pr-1 space-y-2">
                ${this.renderAlchemyTableHTML('inv')}
              </div>
            ` : this.invBagTab === 'materials' ? `
              <div class="touch-scroll max-h-[430px] overflow-y-auto pr-1 space-y-2">
                <!-- Special Mini-Boss Charms & Consumables -->
                ${typeof SPECIAL_ITEM_LIST !== 'undefined' ? `
                  <div class="bg-slate-950/90 border border-amber-400/65 rounded-xl p-2">
                    <div class="flex items-center justify-between gap-2 mb-1.5">
                      <span class="font-cartoon text-xs font-extrabold text-amber-300">🌟 VẬT PHẨM ĐẶC BIỆT MINI-BOSS</span>
                      <span class="text-[10px] font-bold text-amber-200/80">Chương I – III</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      ${SPECIAL_ITEM_LIST.map(sp => {
                        const cnt = Account.getMaterialCount(sp.id);
                        const canActivate = sp.id !== 'boss_reset_token' && cnt > 0;
                        const isOasis = sp.id === 'oasis_elixir';
                        return `
                          <div class="flex items-start gap-2 p-2 rounded-lg border ${sp.id === 'boss_reset_token' ? 'border-rose-500/50 bg-rose-950/25' : isOasis ? 'border-cyan-400/60 bg-cyan-950/30' : 'border-amber-400/50 bg-amber-950/25'} ${cnt === 0 ? 'opacity-70' : ''}">
                            <div class="p-1 rounded-lg bg-slate-950 border border-slate-700 shrink-0">${getAlchemyVisualHTML(sp.id, 38)}</div>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1">
                                <span class="text-[11px] font-extrabold truncate" style="color:${sp.color}">${sp.name}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${cnt > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">x${cnt}</span>
                              </div>
                              <p class="text-[9.5px] text-slate-300 mt-0.5 leading-snug">${sp.desc}</p>
                              ${canActivate ? (isOasis
                                ? `<button onclick="Game.useOasisElixir();UI.renderInventoryModal()" class="rpg-btn mt-1.5 px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 text-[10px] font-black">💧 Dùng Ngay (+55% HP &amp; Giải Bão Cát)</button>`
                                : `<button onclick="UI.useSpecialCharmBtn('${sp.id}', 'inv')" class="rpg-btn mt-1.5 px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black">${sp.icon} Kích Hoạt Buff 15 Phút</button>`
                              ) : ''}
                            </div>
                          </div>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}

                <!-- Weapon Runes (35% Drop from Mini-Boss Ch.I-III) -->
                ${typeof WEAPON_RUNE_LIST !== 'undefined' ? `
                  <div class="bg-slate-950/90 border border-orange-400/65 rounded-xl p-2">
                    <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span class="font-cartoon text-xs font-extrabold text-orange-300">💎 ẤN NGUYÊN TỐ VŨ KHÍ (RƠI 35% TỪ MINI-BOSS)</span>
                      <button onclick="UI.openForgeModal('rune')" class="rpg-btn px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black">🔨 Khảm Tại Lò Rèn</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      ${WEAPON_RUNE_LIST.map(rn => {
                        const cnt = Account.getRuneCount ? Account.getRuneCount(rn.id) : 0;
                        return `
                          <div class="flex items-start gap-2 p-2 rounded-lg border border-slate-700 bg-slate-900/85 ${cnt === 0 ? 'opacity-75' : ''}">
                            ${getWeaponRuneVisualHTML(rn.id, 36)}
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1">
                                <span class="text-[11px] font-extrabold truncate" style="color:${rn.color}">${rn.name}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${cnt > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">x${cnt}</span>
                              </div>
                              <p class="text-[9.5px] text-slate-200 mt-0.5 leading-snug">${rn.desc}</p>
                              <p class="text-[9px] text-slate-400 mt-0.5">${rn.source}</p>
                            </div>
                          </div>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}

                <!-- 5 Alchemy Mob Materials (25–32% Drop from Normal Mobs) -->
                ${typeof ALCHEMY_MATERIAL_LIST !== 'undefined' ? `
                  <div class="bg-slate-950/90 border border-emerald-500/50 rounded-xl p-2">
                    <div class="flex items-center justify-between gap-2 mb-1.5">
                      <span class="font-cartoon text-xs font-extrabold text-emerald-300">🌿 NGUYÊN LIỆU LUYỆN KIM (5 LOẠI — RƠI TỪ QUÁI THƯỜNG)</span>
                      <button onclick="UI.setInvBagTab('alchemy')" class="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-[10px] font-extrabold text-emerald-200 hover:brightness-110">⚗️ Chế Thuốc</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      ${ALCHEMY_MATERIAL_LIST.map(am => {
                        const cnt = Account.getMaterialCount(am.id);
                        return `
                          <div class="flex items-start gap-2 p-1.5 rounded-lg border border-emerald-500/30 bg-emerald-950/20 ${cnt === 0 ? 'opacity-70' : ''}">
                            <div class="shrink-0">${getAlchemyVisualHTML(am.id, 34)}</div>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1">
                                <span class="text-[11px] font-extrabold truncate" style="color:${am.color}">${am.name}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${cnt > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">x${cnt}</span>
                              </div>
                              <p class="text-[9.5px] text-slate-300 mt-0.5 leading-snug">${am.source}</p>
                            </div>
                          </div>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}

                <!-- 5-Tier Mini-Boss Breakthrough Materials (Lv.5 / 10 / 13 / 15 / 19) -->
                ${typeof MINIBOSS_MATERIAL_LIST !== 'undefined' ? `
                  <div class="bg-slate-950/90 border border-fuchsia-500/50 rounded-xl p-2">
                    <div class="flex items-center justify-between gap-2 mb-1.5">
                      <span class="font-cartoon text-xs font-extrabold text-fuchsia-300">💀 HẠCH TINH MINI-BOSS (ĐỘT PHÁ KỸ NĂNG LV.5 / 10 / 13 / 15 / 19)</span>
                      <span class="text-[10px] font-bold text-slate-400">5 Bậc Đột Phá</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      ${MINIBOSS_MATERIAL_LIST.map(mb => {
                        const cnt = Account.getMaterialCount(mb.id);
                        return `
                          <div class="flex items-start gap-2 p-2 rounded-lg border border-fuchsia-500/35 bg-fuchsia-950/20 ${cnt === 0 ? 'opacity-70' : ''}">
                            <div class="p-1 rounded-lg bg-slate-950 border border-slate-700 shrink-0">${getMiniBossMaterialVisualHTML(mb.id, 36)}</div>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1">
                                <span class="text-[11px] font-extrabold truncate" style="color:${mb.color}">${mb.name}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${cnt > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">x${cnt}</span>
                              </div>
                              <div class="flex flex-wrap items-center gap-1 mt-0.5">
                                <span class="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-700 text-white">Mốc Lv.${mb.milestoneLv} (cần ${mb.reqCount}x)</span>
                              </div>
                              <p class="text-[9.5px] text-slate-300 mt-0.5 leading-snug">${mb.source}</p>
                            </div>
                          </div>`;
                      }).join('')}
                    </div>
                  </div>
                ` : ''}

                ${[1, 2, 3, 4, 5, 6, 7].map(ch => {
                  const prof = getBossForgeProfile(ch);
                  const m2 = getBossMaterialDef(getBossMaterialId(ch, 2));
                  const m3 = getBossMaterialDef(getBossMaterialId(ch, 3));
                  const c2 = Account.getMaterialCount(m2.id);
                  const c3 = Account.getMaterialCount(m3.id);
                  return `
                    <div class="bg-slate-950/85 border border-slate-700/80 rounded-xl p-2">
                      <div class="flex items-center justify-between gap-2 mb-1.5">
                        <span class="font-cartoon text-xs font-extrabold" style="color:${prof.color}">Ch.${ch} • ${prof.bossName} <span class="text-slate-400 font-sans">(${prof.themeName})</span></span>
                        <div class="flex gap-1">
                          <button onclick="UI.openForgeForChapter(2, ${ch})" class="px-2 py-0.5 rounded bg-sky-900/90 border border-sky-500/60 text-[10px] font-extrabold text-sky-200 hover:brightness-110">🔥 Rèn C2</button>
                          <button onclick="UI.openForgeForChapter(3, ${ch})" class="px-2 py-0.5 rounded bg-amber-900/90 border border-amber-500/60 text-[10px] font-extrabold text-amber-200 hover:brightness-110">👑 Rèn C3</button>
                        </div>
                      </div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        ${[
                          { def: m2, cnt: c2, badge: 'Cấp 2 (40%)', cls: 'border-sky-500/50 bg-sky-950/25', bCls: 'bg-sky-600 text-white' },
                          { def: m3, cnt: c3, badge: 'Cấp 3 (10%)', cls: 'border-amber-500/60 bg-amber-950/25', bCls: 'bg-amber-500 text-slate-950' }
                        ].map(x => `
                          <div class="flex items-start gap-2 p-2 rounded-lg border ${x.cls} ${x.cnt === 0 ? 'opacity-65' : ''}">
                            <div class="p-1 rounded-lg bg-slate-950 border border-slate-700 shrink-0">${getBossMaterialVisualHTML(x.def.id, 38)}</div>
                            <div class="min-w-0 flex-1">
                              <div class="flex items-center justify-between gap-1">
                                <span class="text-xs font-extrabold truncate" style="color:${x.def.color}">${x.def.name}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${x.cnt > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">x${x.cnt}</span>
                              </div>
                              <div class="flex items-center gap-1 mt-0.5">
                                <span class="px-1.5 py-0.2 rounded text-[9px] font-black ${x.bCls}">${x.badge}</span>
                              </div>
                              <p class="text-[10px] text-slate-300 mt-1 leading-snug">${x.def.desc}</p>
                            </div>
                          </div>
                        `).join('')}
                      </div>
                    </div>`;
                }).join('')}
              </div>
            ` : `
              <div class="flex flex-wrap gap-1 mb-2">
                ${[{ key: 'all', label: 'Tất cả' }, ...EQUIP_SLOTS].map(f => `
                  <button onclick="UI.setInvFilter('${f.key}')"
                          class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${this.invFilter === f.key ? 'bg-amber-400 text-slate-950 border-[#14101f]' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">
                    ${f.icon || ''} ${f.label}
                  </button>`).join('')}
              </div>

              <div class="inv-bag-grid touch-scroll grid grid-cols-4 sm:grid-cols-5 xl:grid-cols-6 gap-2 max-h-[300px] overflow-y-auto pr-1">
                ${bagItems.length === 0
                  ? `<div class="col-span-full text-center py-8 text-xs text-slate-400">Không có trang bị nào trong mục này.</div>`
                  : bagItems.map(it => {
                    const isSel = selItem && this.selectedItemRef.source === 'bag' && this.selectedItemRef.uid === it.uid;
                    const compat = canHeroEquipWeapon(hDef, it);
                    const better = compat && LootSys.itemCP(it) > LootSys.itemCP(hd.equip[it.slot]);
                    const heroWepLabel = getWeaponTypeName(hDef.weaponType);
                    const tagLeft = it.isDefault || it.locked ? '🔒' : ('Ch.' + (it.chapter || 1));
                    const bagRune = (it.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(it.socketRune) : null;
                    return `
                      <div onclick="UI.selectItem('bag','${it.uid}','${it.slot}')"
                           ondblclick="UI.quickEquipFromBag('${it.uid}')"
                           title="${!compat ? `🔒 ${hDef.name} chỉ dùng được ${heroWepLabel}!` : 'Nhấp đúp để trang bị nhanh'}"
                           class="inv-slot-tile bg-slate-950/90 border-2 rar-${it.rarity} rounded-xl p-1.5 cursor-pointer flex flex-col items-center justify-between min-h-[84px] relative transition ${isSel ? 'ring-2 ring-white scale-[1.03]' : 'hover:brightness-110'} ${!compat ? 'opacity-45 grayscale-[35%]' : ''}">
                        <div class="w-full flex items-center justify-between text-[9px] font-black">
                          <span>${tagLeft}</span>
                          <span class="${better ? 'text-emerald-400' : 'text-amber-300'}">${better ? '▲' : ''}+${it.enhance || 0}</span>
                        </div>
                        ${getSlotVisualHTML(it, RARITIES[it.rarity].color, 26)}
                        <div class="text-[10px] font-extrabold truncate w-full text-center">${it.name}</div>
                        ${bagRune ? `<div class="text-[8.5px] font-black truncate w-full text-center" style="color:${bagRune.color}">[${bagRune.icon} ${bagRune.shortName}]</div>` : ''}
                        ${!compat ? `<div class="text-[8px] font-black text-rose-400 truncate w-full text-center">🔒 Chỉ ${heroWepLabel}</div>` : ''}
                      </div>`;
                  }).join('')}
              </div>
            `}
          </div>

          <div id="invInspectorCard" class="rpg-card p-3 flex-1">${this.renderInspectorHTML(selItem, hd)}</div>
        </div>
      </div>
    `;
    if (typeof hydrateBossMaterialCanvases === 'function') {
      hydrateBossMaterialCanvases(document.getElementById('modalBody'));
    }
  },

  renderWeaponFodderPanel(item) {
    if (!item || item.slot !== 'weapon') return '';
    const rKey = getRarityKey(item.rarity);
    const costMult = RARITY_COST_MULT[rKey] || 1;
    const curLvl = Math.max(0, Math.floor(item.enhance || 0));
    const curExp = Math.max(0, Math.floor(item.exp || 0));
    const needNow = curLvl < MAX_WEAPON_ENHANCE ? expNeeded(curLvl, item.rarity) : 0;
    const pctNow = needNow > 0 ? clamp(Math.round((curExp / needNow) * 100), 0, 100) : 100;
    const equippedSet = Account.getAllEquippedUids();
    const eligibleFodders = Account.bag
      .filter(f => LootSys.isValidWeaponFodder(f, item.uid, equippedSet))
      .sort((a, b) => (a.rarity - b.rarity) || ((a.enhance || 0) - (b.enhance || 0)));

    // Keep only still-valid fodder selections
    const validUidSet = new Set(eligibleFodders.map(f => f.uid));
    this.selectedFodderUids = (this.selectedFodderUids || []).filter(uid => validUidSet.has(uid));
    const selSet = new Set(this.selectedFodderUids);
    const prev = LootSys.previewWeaponFodderEnhance(item, this.selectedFodderUids);
    const nextMs = WEAPON_ENHANCE_MILESTONES.find(m => m > curLvl) || null;

    if (curLvl >= MAX_WEAPON_ENHANCE) {
      return `
        <div class="mt-2.5 p-2.5 rounded-xl bg-amber-950/50 border border-amber-400/70 text-xs text-amber-200 font-extrabold text-center">
          👑 Vũ khí đã đạt cấp Cường Hóa TỐI ĐA (+20/${MAX_WEAPON_ENHANCE}) • Hệ số hiếm x${costMult}!
        </div>`;
    }

    return `
      <div class="mt-2.5 p-2.5 rounded-xl bg-slate-950/90 border border-amber-500/45 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
          <span class="font-cartoon text-sm font-extrabold text-amber-300">🔨 CƯỜNG HÓA VŨ KHÍ BẰNG PHÔI (+${curLvl} → +${MAX_WEAPON_ENHANCE})</span>
          <span class="text-[10px] font-black px-2 py-0.5 rounded bg-slate-800 text-amber-200 border border-amber-500/40">
            Hệ số bậc hiếm: x${costMult} • Tổng 0→20: ${fmt(totalExpForLevels(0, 20, item.rarity))} EXP
          </span>
        </div>

        <div class="flex items-center justify-between text-[11px] font-bold text-slate-300 mb-1">
          <span>EXP cấp +${curLvl}→+${curLvl + 1}: <b class="text-cyan-300">${fmt(curExp)} / ${fmt(needNow)}</b></span>
          <span>${nextMs ? `✨ Mốc cường hóa dòng phụ kế: <b class="text-emerald-300">+${nextMs}</b>` : ''}</span>
        </div>
        <div class="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700 mb-2">
          <div class="h-full bg-gradient-to-r from-amber-400 to-orange-500" style="width:${pctNow}%"></div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 mb-2">
          <button onclick="UI.quickSelectWeaponFodder(0)" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-200 text-slate-950 text-[11px] font-extrabold">⚡ Chọn nhanh Trắng</button>
          <button onclick="UI.quickSelectWeaponFodder(1)" class="rpg-btn px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-[11px] font-extrabold">⚡ Chọn nhanh Trắng + Xanh lá</button>
          ${this.selectedFodderUids.length > 0 ? `<button onclick="UI.clearWeaponFodder()" class="rpg-btn px-2 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-extrabold">✕ Bỏ chọn (${this.selectedFodderUids.length})</button>` : ''}
          <span class="text-[10px] text-slate-400 ml-auto">🔒 Khóa cứng: Không ăn đồ đang mặc, đã khóa &amp; mặc định</span>
        </div>

        <div class="touch-scroll grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-[126px] overflow-y-auto pr-1 mb-2">
          ${eligibleFodders.length === 0
            ? `<div class="col-span-full text-center py-3 text-[11px] text-slate-400">Chưa có vũ khí phôi rảnh trong túi (đánh quái 10% hoặc hạ Boss Cấp 1 để kiếm phôi).</div>`
            : eligibleFodders.map(f => {
              const picked = selSet.has(f.uid);
              const fExp = getFodderExp(f);
              const fRar = RARITIES[f.rarity];
              return `
                <button onclick="UI.toggleWeaponFodder('${f.uid}')"
                        class="text-left p-1.5 rounded-lg border-2 rar-${f.rarity} bg-slate-900/95 transition ${picked ? 'ring-2 ring-amber-300 bg-amber-950/45 scale-[1.02]' : 'opacity-80 hover:opacity-100'}">
                  <div class="flex items-center justify-between text-[9px] font-black">
                    <span style="color:${fRar.color}">${fRar.shortName}</span>
                    <span class="text-cyan-300">+${fmt(fExp)}</span>
                  </div>
                  <div class="text-[10px] font-extrabold truncate text-slate-100">${f.name}</div>
                  <div class="text-[9px] text-amber-300 font-bold">+${f.enhance || 0}${picked ? ' ✓' : ''}</div>
                </button>`;
            }).join('')}
        </div>

        ${prev && prev.fodderCount > 0 ? `
          <div class="p-2 rounded-lg bg-slate-900/95 border border-amber-400/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div class="space-y-0.5">
              <div>Đã chọn <b class="text-amber-300">${prev.fodderCount} phôi</b> (+<b class="text-cyan-300">${fmt(prev.expConsumed)} EXP</b>) → <b class="text-emerald-300">+${prev.fromLvl} ➔ +${prev.toLvl}</b></div>
              <div>⚔️ ATK: <b class="text-slate-200">${prev.fromAtk}</b> ➔ <b class="text-amber-300">${prev.toAtk}</b> ${prev.milestonesHit.length > 0 ? `• <b class="text-emerald-300">★ Tăng dòng phụ mốc +${prev.milestonesHit.join(', +')}!</b>` : ''}</div>
            </div>
            <button onclick="UI.confirmWeaponFodderEnhance()" ${!prev.canEnhance ? 'disabled' : ''}
                    class="rpg-btn px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-black ${!prev.canEnhance ? 'opacity-50 cursor-not-allowed' : ''}">
              🔨 Cường Hóa • 🪙 ${fmt(prev.goldCost)}
            </button>
          </div>
        ` : `<div class="text-[11px] text-slate-400">Chọn phôi ở trên (1 EXP = 1 Vàng; phôi đã nâng cấp hoàn trả 80% EXP đã đầu tư).</div>`}
      </div>`;
  },

  renderArtifactFodderPanel(item) {
    if (!item || !isArtifactSlot(item.slot)) return '';
    const rKey = getRarityKey(item.rarity);
    const costMult = RARITY_COST_MULT[rKey] || 1;
    const subMult = RARITY_SUB_MULT[rKey] || 1.0;
    const curLvl = Math.max(0, Math.floor(item.enhance || 0));
    const curExp = Math.max(0, Math.floor(item.exp || 0));
    const needNow = curLvl < MAX_WEAPON_ENHANCE ? expNeeded(curLvl, item.rarity) : 0;
    const pctNow = needNow > 0 ? clamp(Math.round((curExp / needNow) * 100), 0, 100) : 100;
    const equippedSet = Account.getAllEquippedUids();
    const eligibleFodders = Account.bag
      .filter(f => LootSys.isValidArtifactFodder(f, item.uid, equippedSet))
      .sort((a, b) => (a.rarity - b.rarity) || ((a.enhance || 0) - (b.enhance || 0)));

    const validUidSet = new Set(eligibleFodders.map(f => f.uid));
    this.selectedFodderUids = (this.selectedFodderUids || []).filter(uid => validUidSet.has(uid));
    const selSet = new Set(this.selectedFodderUids);
    const prev = LootSys.previewArtifactFodderEnhance(item, this.selectedFodderUids);
    const nextMs = WEAPON_ENHANCE_MILESTONES.find(m => m > curLvl) || null;
    const maxSubLines = (ARTIFACT_SUB_COUNTS[rKey] || ARTIFACT_SUB_COUNTS.common).maxLines;

    if (curLvl >= MAX_WEAPON_ENHANCE) {
      return `
        <div class="mt-2.5 p-2.5 rounded-xl bg-purple-950/50 border border-purple-400/70 text-xs text-purple-200 font-extrabold text-center">
          👑 Thánh Di Vật đã đạt cấp Nâng Cấp TỐI ĐA (+20/${MAX_WEAPON_ENHANCE}) • Hệ số hiếm x${costMult} • Dòng phụ x${subMult.toFixed(2)}!
        </div>`;
    }

    return `
      <div class="mt-2.5 p-2.5 rounded-xl bg-slate-950/90 border border-purple-500/50 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
          <span class="font-cartoon text-sm font-extrabold text-purple-300">🔮 NÂNG CẤP THÁNH DI VẬT BẰNG PHÔI (+${curLvl} → +${MAX_WEAPON_ENHANCE})</span>
          <span class="text-[10px] font-black px-2 py-0.5 rounded bg-slate-800 text-purple-200 border border-purple-500/40">
            Hệ số chi phí: x${costMult} • Tổng 0→20: ${fmt(totalExpForLevels(0, 20, item.rarity))} EXP
          </span>
        </div>

        <div class="flex flex-wrap items-center justify-between text-[11px] font-bold text-slate-300 mb-1 gap-1">
          <span>EXP cấp +${curLvl}→+${curLvl + 1}: <b class="text-cyan-300">${fmt(curExp)} / ${fmt(needNow)}</b></span>
          <span>${nextMs ? `✨ Mốc nhảy/mở dòng phụ kế: <b class="text-emerald-300">+${nextMs}</b> (${(item.substats || []).length}/${maxSubLines} dòng)` : ''}</span>
        </div>
        <div class="w-full h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700 mb-2">
          <div class="h-full bg-gradient-to-r from-purple-400 to-fuchsia-500" style="width:${pctNow}%"></div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 mb-2">
          <button onclick="UI.quickSelectArtifactFodder(0)" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-200 text-slate-950 text-[11px] font-extrabold">⚡ Chọn nhanh Trắng</button>
          <button onclick="UI.quickSelectArtifactFodder(1)" class="rpg-btn px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-[11px] font-extrabold">⚡ Chọn nhanh Trắng + Xanh lá</button>
          ${this.selectedFodderUids.length > 0 ? `<button onclick="UI.clearArtifactFodder()" class="rpg-btn px-2 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-extrabold">✕ Bỏ chọn (${this.selectedFodderUids.length})</button>` : ''}
          <span class="text-[10px] text-slate-400 ml-auto">🔒 Khóa cứng: Không ăn Thánh Di Vật đang mặc hoặc đã khóa</span>
        </div>

        <div class="touch-scroll grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-[126px] overflow-y-auto pr-1 mb-2">
          ${eligibleFodders.length === 0
            ? `<div class="col-span-full text-center py-3 text-[11px] text-slate-400">Chưa có Thánh Di Vật phôi rảnh trong túi (vào <b>Bí Cảnh Thánh Di Vật</b> để farm phôi!).</div>`
            : eligibleFodders.map(f => {
              const picked = selSet.has(f.uid);
              const fExp = getFodderExp(f);
              const fRar = RARITIES[f.rarity];
              const slMeta = ARTIFACT_SLOT_META[normalizeArtifactSlot(f.slot)] || ARTIFACT_SLOT_META.armor;
              return `
                <button onclick="UI.toggleArtifactFodder('${f.uid}')"
                        class="text-left p-1.5 rounded-lg border-2 rar-${f.rarity} bg-slate-900/95 transition ${picked ? 'ring-2 ring-purple-300 bg-purple-950/45 scale-[1.02]' : 'opacity-80 hover:opacity-100'}">
                  <div class="flex items-center justify-between text-[9px] font-black">
                    <span style="color:${fRar.color}">${slMeta.icon} ${fRar.shortName}</span>
                    <span class="text-cyan-300">+${fmt(fExp)}</span>
                  </div>
                  <div class="text-[10px] font-extrabold truncate text-slate-100">${f.name}</div>
                  <div class="text-[9px] text-amber-300 font-bold">+${f.enhance || 0}${picked ? ' ✓' : ''}</div>
                </button>`;
            }).join('')}
        </div>

        ${prev && prev.fodderCount > 0 ? `
          <div class="p-2 rounded-lg bg-slate-900/95 border border-purple-400/60 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div class="space-y-0.5">
              <div>Đã chọn <b class="text-purple-300">${prev.fodderCount} phôi</b> (+<b class="text-cyan-300">${fmt(prev.expConsumed)} EXP</b>) → <b class="text-emerald-300">+${prev.fromLvl} ➔ +${prev.toLvl}</b></div>
              <div>★ ${prev.mainLabel}: <b class="text-slate-200">+${prev.fromMain}${prev.mainSfx}</b> ➔ <b class="text-amber-300">+${prev.toMain}${prev.mainSfx}</b> ${prev.milestonesHit.length > 0 ? `• <b class="text-emerald-300">★ Nhảy/Mở dòng phụ mốc +${prev.milestonesHit.join(', +')}!</b>` : ''}</div>
            </div>
            <button onclick="UI.confirmArtifactFodderEnhance()" ${!prev.canEnhance ? 'disabled' : ''}
                    class="rpg-btn px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-500 text-slate-950 text-xs font-black ${!prev.canEnhance ? 'opacity-50 cursor-not-allowed' : ''}">
              🔮 Nâng Cấp • 🪙 ${fmt(prev.goldCost)}
            </button>
          </div>
        ` : `<div class="text-[11px] text-slate-400">Chọn Thánh Di Vật dư ở trên (1 EXP = 1 Vàng; phôi đã nâng cấp hoàn trả 80% EXP đã đầu tư).</div>`}
      </div>`;
  },

  renderInspectorHTML(item, hd) {
    if (!item) {
      return `<div class="h-full flex flex-col items-center justify-center py-6 text-slate-400 text-xs text-center">
        <div class="text-2xl mb-1">🔍</div>Bấm vào bất kỳ trang bị nào để xem lối đánh vũ khí, so sánh chỉ số, cường hóa phôi (+0→+20) hoặc khảm ngọc!</div>`;
    }
    const rar = RARITIES[item.rarity], hDef = getHeroDef(hd.id);
    const isBag = this.selectedItemRef.source === 'bag';
    const isWep = item.slot === 'weapon';
    const compat = canHeroEquipWeapon(hDef, item);
    const heroWepLabel = getWeaponTypeName(hDef.weaponType);
    const wepMeta = isWep && (item.weaponType || item.subType) ? getWeaponMeta(item.weaponType || item.subType) : null;
    const cp = LootSys.itemCP(item), cpDiff = cp - LootSys.itemCP(hd.equip[item.slot]);
    const enhGold = (item.enhance + 1) * 180, enhEss = (item.enhance + 1) * 15;

    let compHTML = '';
    if (isBag && compat) {
      const mNew = LootSys.itemStatsMap(item), mCur = LootSys.itemStatsMap(hd.equip[item.slot]);
      const diffs = [];
      for (const [k, lbl, sfx = ''] of [['atk','Công'],['hp','Máu'],['def','Thủ'],['crit','CM','%'],['critDmg','STCM','%'],['atkSpd','TĐánh','%'],['skillDmg','STKỹ','%'],['spd','TChạy'],['lifesteal','HMáu','%'],['cdr','GHC','%']]) {
        const d = Math.round((mNew[k] - mCur[k]) * 10) / 10;
        if (d !== 0) diffs.push(`<span class="${d > 0 ? 'text-emerald-400' : 'text-rose-400'} font-extrabold">${d > 0 ? '▲ +' : '▼ '}${d}${sfx} ${lbl}</span>`);
      }
      compHTML = `<div class="mt-2 p-2 rounded-lg bg-slate-950/85 border border-slate-800 text-[11px]">
        <div class="text-slate-400 font-bold mb-0.5">So với đồ đang mặc: <b class="${cpDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${cpDiff >= 0 ? '▲ +' : '▼ '}${cpDiff} LC</b></div>
        <div class="flex flex-wrap gap-x-3">${diffs.length ? diffs.join('') : '<span class="text-slate-500">Tương đương</span>'}</div></div>`;
    }

    const totalLines = 1 + (item.substats ? item.substats.length : 0);
    return `
      <div class="flex flex-col sm:flex-row gap-3 justify-between">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <div class="p-1.5 rounded-xl bg-slate-950 border-2 rar-${item.rarity}">${getSlotVisualHTML(item, rar.color, 32)}</div>
            <div class="min-w-0">
              <div class="font-cartoon text-lg font-extrabold leading-tight" style="color:${rar.color}">
                ${item.name} +${item.enhance || 0} ${item.locked ? '🔒' : ''}
              </div>
              <div class="text-[11px] font-bold text-slate-300">
                ${rar.name} • ${EQUIP_SLOTS.find(s => s.key === item.slot).label}${item.subType ? ' (' + item.subType + ')' : ''} • Ch.${item.chapter || 1} (x${getChapterMult(item.chapter || 1)}) • ${totalLines} dòng • <b class="text-amber-300">⚔️ ${cp} LC</b>
              </div>
            </div>
          </div>

          ${wepMeta ? `<div class="mt-1.5 text-[11px] font-bold text-cyan-300">🎯 Loại: <b>${wepMeta.name}</b> • ${wepMeta.desc} (Tầm ${wepMeta.range}px • Tốc x${wepMeta.spd})</div>` : ''}
          ${!compat ? `<div class="mt-1.5 px-2.5 py-1 rounded-lg bg-rose-950/90 border border-rose-500 text-xs font-extrabold text-rose-300">🔒 ${hDef.name} chỉ dùng được ${heroWepLabel}! (Hợp với: ${getCompatibleHeroesLabel(item.weaponType || item.subType)})</div>` : ''}
          ${item.isDefault ? `<div class="mt-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/85 border border-emerald-400/70 text-[11px] font-extrabold text-emerald-300">🔒 Vũ khí mặc định của tướng — khóa cố định, không thể làm phôi, bán hay phân giải.</div>` : ''}

          ${item.themeBonus ? `
            <div class="mt-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-950/80 border border-indigo-400/60 text-[11px] font-extrabold text-indigo-200">
              ✦ Hệ Phẩm Lõi [${item.themeBonus.themeName}${item.forgeMode === 'pure' ? ' • Thuần Khiết +25%' : ''}]: <span class="text-amber-300">${item.themeBonus.summary}</span>
            </div>` : ''}
          ${item.catalystBonus ? `
            <div class="mt-1 px-2.5 py-1.5 rounded-lg bg-fuchsia-950/75 border border-fuchsia-400/60 text-[11px] font-extrabold text-fuchsia-200">
              🌀 Xúc Tác Hỗn Nguyên [${item.catalystBonus.themeName} 50%]: <span class="text-cyan-300">${item.catalystBonus.summary}</span>
            </div>` : ''}
          ${item.redPassive ? `
            <div class="mt-1.5 p-2 rounded-lg bg-rose-950/85 border border-rose-500/80 text-xs font-extrabold text-rose-200">
              ${item.redPassive.icon} Nội Tại Đỏ [${item.redPassive.name}${item.redPassive.power > 1 ? ' • +15% Thuần Khiết' : ''}]: <span class="text-amber-200 font-bold">${item.redPassive.desc}</span>
            </div>` : (item.uniqueDesc ? `<div class="mt-1.5 p-2 rounded-lg bg-orange-950/75 border border-orange-500/60 text-xs font-extrabold text-orange-300">${item.uniqueDesc}</div>` : '')}
          ${(() => {
            if (!isWep || !item.socketRune || typeof getWeaponRuneDef !== 'function') return '';
            const rDef = getWeaponRuneDef(item.socketRune);
            if (!rDef) return '';
            return `<div class="mt-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950/90 border-2 text-xs font-extrabold" style="border-color:${rDef.color};color:${rDef.color}">
              [${rDef.icon} Khảm: ${rDef.name}] <span class="text-slate-200 font-bold">— ${rDef.desc}</span>
            </div>`;
          })()}

          <div class="mt-2 text-sm font-extrabold text-amber-300">★ ${item.mainStat.label}: +${LootSys.effMain(item)}${item.mainStat.sfx}</div>
          <div class="mt-1 grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-slate-200">
            ${(item.substats || []).length === 0
              ? `<div class="col-span-2 text-slate-400 italic text-[11px]">(Vũ khí Trắng chỉ có 1 dòng ATK cơ bản)</div>`
              : item.substats.map(s => {
                  const ev = Array.isArray(item.lastMilestoneEvents) ? item.lastMilestoneEvents.find(e => e.key === s.key) : null;
                  const hi = !!(s.justUpgraded || ev);
                  const badge = ev
                    ? (ev.action === 'unlock' ? `<span class="ml-1 px-1 rounded bg-emerald-400 text-slate-950 font-black text-[9px]">★ MỚI +${ev.milestone}!</span>` : `<span class="ml-1 px-1 rounded bg-amber-300 text-slate-950 font-black text-[9px]">★ +${ev.delta}${ev.sfx} (+${ev.milestone})</span>`)
                    : (s.upgrades > 0 ? `<span class="text-emerald-400 font-black text-[10px]">(▲×${s.upgrades})</span>` : '');
                  return `<div class="${hi ? 'px-1.5 py-0.5 rounded-lg bg-emerald-950/85 border border-emerald-400 text-emerald-200 font-extrabold shadow-sm' : ''}">• +${s.val}${s.sfx} ${s.label} ${badge}</div>`;
                }).join('')}
          </div>
          ${(() => {
            const artSet = !isWep ? getArtifactSetDef(item.artifactSetId || item.setId) : null;
            if (artSet) {
              const cnt = (hd.stats && hd.stats.artifactSetCounts && hd.stats.artifactSetCounts[artSet.id]) || 0;
              return `<div class="mt-2 p-2 rounded-lg bg-slate-950/85 border border-purple-500/45 text-[11px]">
                <div class="font-extrabold" style="color:${artSet.color}">${artSet.icon} Bộ ${artSet.name} (Ch.${artSet.chapter} • Đang mặc: ${cnt}/4)</div>
                <div class="${cnt >= 2 ? 'text-emerald-300 font-bold' : 'text-slate-400'}">${cnt >= 2 ? '✓' : '○'} (2 món): ${artSet.b2}</div>
                <div class="${cnt >= 4 ? 'text-amber-300 font-bold' : 'text-slate-400'}">${cnt >= 4 ? '✓' : '○'} (4 món): ${artSet.b4}</div>
              </div>`;
            }
            if (item.setId && ITEM_SETS[item.setId]) {
              return `<div class="mt-1.5 text-[11px] font-extrabold" style="color:${ITEM_SETS[item.setId].color}">✦ Thuộc ${ITEM_SETS[item.setId].name} (Mốc 2/4/6 món)</div>`;
            }
            return '';
          })()}
          ${(item.sockets || 0) > 0 ? `
            <div class="mt-2 p-2 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px]">
              <div class="font-extrabold text-sky-300 mb-1">💎 Lỗ Khảm Ngọc (${(item.gems || []).length}/${item.sockets}) — Túi Ngọc: ${Account.gems.length} viên</div>
              <div class="flex flex-wrap gap-1.5 items-center">
                ${Array.from({ length: item.sockets }, (_, si) => {
                  const gm = (item.gems || [])[si];
                  if (gm) {
                    const gd = getGemDef(gm.type);
                    return `<button onclick="UI.unsocketGem(${si})" class="rpg-btn px-2.5 py-1.5 min-h-[36px] rounded-lg bg-indigo-900 text-white text-[11px] font-extrabold inline-flex items-center gap-1">
                      ${getGemVisualHTML(gm.type, 15)} ${gd.name} Lv.${gm.tier} (+${getGemVal(gm)}${gd.sfx}) • Tháo ✕
                    </button>`;
                  }
                  return `<span class="px-2 py-1 rounded-lg border border-dashed border-slate-600 text-slate-400 text-[10px]">○ Lỗ Trống</span>`;
                }).join('')}
              </div>
              ${(item.gems || []).length < item.sockets && Account.gems.length > 0 ? `
                <div class="flex flex-wrap gap-1.5 mt-1.5">
                  ${Account.gems.slice(0, 6).map(g => {
                    const gd = getGemDef(g.type);
                    return `<button onclick="UI.socketGem('${g.uid}')" class="rpg-btn px-2.5 py-1.5 min-h-[36px] rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold inline-flex items-center gap-1">+ Khảm ${getGemVisualHTML(g.type, 14)}Lv.${g.tier}</button>`;
                  }).join('')}
                </div>` : ''}
            </div>` : ''}
          ${compHTML}
        </div>

        <div class="flex sm:flex-col flex-wrap gap-2 sm:w-44 shrink-0 justify-end">
          ${isBag
            ? `<button onclick="UI.equipSelected()" ${!compat ? 'disabled' : ''} class="rpg-btn py-2.5 px-3.5 min-h-[44px] rounded-xl ${compat ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-rose-300 opacity-65 cursor-not-allowed'} text-xs font-extrabold">
                ${compat ? `⚔️ Mặc Cho ${hDef.name}` : `🔒 Chỉ dùng ${heroWepLabel}`}
              </button>`
            : `<button onclick="UI.unequipSelected()" class="rpg-btn py-2.5 px-3.5 min-h-[44px] rounded-xl bg-slate-600 text-white text-xs font-extrabold">📤 Tháo Về Túi</button>`
          }
          ${isWep ? `<button onclick="UI.openRuneInfuseFor('${item.uid}')" class="rpg-btn py-2 px-3.5 min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-[11px] font-black">${item.socketRune ? '💎 Đổi / Khảm Ấn' : '💎 Khảm Ấn'}</button>` : ''}
          <button onclick="UI.rerollSelected()" ${(isWep && item.rarity <= 0) ? 'disabled' : ''} class="rpg-btn py-2 px-3.5 min-h-[44px] rounded-xl bg-cyan-400 text-slate-950 text-[11px] font-extrabold ${(isWep && item.rarity <= 0) ? 'opacity-45 cursor-not-allowed' : ''}">🎲 Tẩy Dòng (✨35)</button>
          <div class="flex gap-1.5 flex-1 sm:flex-initial">
            <button onclick="UI.toggleLockSelected()" ${item.isDefault ? 'disabled' : ''} class="rpg-btn flex-1 py-2 px-2.5 min-h-[42px] rounded-xl bg-slate-700 text-slate-100 text-[11px] font-extrabold ${item.isDefault ? 'opacity-60 cursor-not-allowed' : ''}">${item.isDefault ? '🔒 Mặc định' : item.locked ? '🔓 Mở' : '🔒 Khóa'}</button>
            ${isBag ? `<button onclick="UI.salvageSelected()" ${(item.locked || item.isDefault) ? 'disabled' : ''} class="rpg-btn flex-1 py-2 px-2.5 min-h-[42px] rounded-xl bg-rose-600 text-white text-[11px] font-extrabold ${(item.locked || item.isDefault) ? 'opacity-45 cursor-not-allowed' : ''}">♻️ +${rar.salvage}✨</button>` : ''}
          </div>
        </div>
      </div>
      ${isWep ? this.renderWeaponFodderPanel(item) : this.renderArtifactFodderPanel(item)}`;
  },

  switchInvHero(id) { this.invHeroId = id; this.selectedItemRef = null; this.selectedFodderUids = []; SFX.play('equip'); this.renderInventoryModal(); },
  setInvBagTab(tab) { this.invBagTab = (tab === 'materials' || tab === 'alchemy') ? tab : 'equip'; this.renderInventoryModal(); },

  /* ==================== 5-POTION ALCHEMY TABLE (ELDRIN LIBRARY + INVENTORY TAB) ==================== */
  renderAlchemyTableHTML(source = 'modal') {
    const matsStrip = (typeof ALCHEMY_MATERIAL_LIST !== 'undefined') ? ALCHEMY_MATERIAL_LIST.map(am => {
      const cnt = Account.getMaterialCount(am.id);
      return `<div class="px-2 py-1 rounded-lg bg-slate-950/90 border border-slate-700 flex items-center gap-1.5 text-[11px] font-extrabold">
        <span>${am.icon}</span><span class="truncate" style="color:${am.color}">${am.shortName}</span><span class="text-white">x${cnt}</span>
      </div>`;
    }).join('') : '';

    const cards = (typeof ALCHEMY_POTION_LIST !== 'undefined') ? ALCHEMY_POTION_LIST.map(pd => {
      const have = Account.getPotionCount(pd.id);
      const chk1 = Account.canCraftAlchemyPotion(pd.id, 1);
      const chk5 = Account.canCraftAlchemyPotion(pd.id, 5);
      const buffRem = pd.buffKey && Account.alchemyBuffs ? (Account.alchemyBuffs[pd.buffKey] || 0) : 0;
      const recipeHtml = pd.recipe.map(ing => {
        const md = ALCHEMY_MATERIALS[ing.id];
        const cur = Account.getMaterialCount(ing.id);
        const ok = cur >= ing.count;
        return `<span class="px-1.5 py-0.5 rounded bg-slate-950 border ${ok ? 'border-emerald-500/60 text-emerald-300' : 'border-rose-500/60 text-rose-300'} text-[10px] font-extrabold">
          ${md ? md.icon : '🧪'} ${md ? md.name : ing.id} (${cur}/${ing.count})
        </span>`;
      }).join('');
      return `
        <div class="rpg-card p-2.5 border-slate-700/90 bg-slate-950/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div class="flex items-start gap-2.5 min-w-0 flex-1">
            <div class="relative p-1.5 rounded-xl bg-slate-900 border-2 border-slate-700 shrink-0">
              ${getAlchemyVisualHTML(pd.id, 44)}
              <span class="absolute -top-1.5 -left-1.5 px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 text-[9px] font-black border border-[#14101f]">Phím ${pd.slotKey}</span>
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-cartoon text-sm font-extrabold" style="color:${pd.color}">${pd.name}</span>
                <span class="px-1.5 py-0.2 rounded text-[10px] font-black ${have > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">Đang có: x${have}</span>
                ${buffRem > 0 ? `<span class="px-1.5 py-0.2 rounded text-[10px] font-black bg-amber-400/20 border border-amber-400 text-amber-200">✓ Đang kích hoạt (${Math.ceil(buffRem)}s)</span>` : ''}
              </div>
              <p class="text-[11px] text-slate-200 mt-0.5 leading-snug">${pd.desc}</p>
              <div class="flex flex-wrap items-center gap-1 mt-1.5">
                ${recipeHtml}
                <span class="px-1.5 py-0.5 rounded bg-slate-950 border ${Account.gold >= pd.goldCost ? 'border-amber-400/60 text-amber-300' : 'border-rose-500/60 text-rose-300'} text-[10px] font-extrabold">🪙 ${pd.goldCost} Vàng</span>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap sm:flex-col gap-1.5 shrink-0 w-full sm:w-auto">
            <div class="flex gap-1.5">
              <button onclick="UI.craftAlchemyBtn('${pd.id}', 1, '${source}')" ${!chk1.ok ? 'disabled' : ''} class="rpg-btn flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-[11px] font-black ${chk1.ok ? 'bg-gradient-to-b from-emerald-400 to-teal-500 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                ⚗️ Chế x1
              </button>
              <button onclick="UI.craftAlchemyBtn('${pd.id}', 5, '${source}')" ${!chk5.ok ? 'disabled' : ''} class="rpg-btn px-2.5 py-1.5 rounded-lg text-[11px] font-black ${chk5.ok ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
                x5
              </button>
            </div>
            <button onclick="UI.useAlchemyFromModal('${pd.id}', '${source}')" ${have <= 0 ? 'disabled' : ''} class="rpg-btn px-3 py-1 rounded-lg text-[10px] font-extrabold ${have > 0 ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
              🧪 Uống Ngay
            </button>
          </div>
        </div>`;
    }).join('') : '';

    const greedCnt = Account.getMaterialCount('goblin_greed_charm');
    const tokCnt = Account.getMaterialCount('boss_reset_token');
    return `
      <div class="rpg-card p-2.5 border-emerald-400/50 bg-emerald-950/20 space-y-2">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="font-cartoon text-sm font-extrabold text-emerald-300">⚗️ BÀN LUYỆN KIM — 5 BÌNH THUỐC CHIẾN ĐẤU</span>
          <span class="text-[11px] font-extrabold text-amber-300">🪙 ${fmt(Account.gold)} Vàng • Phím nhanh: [1]–[5]</span>
        </div>
        <div class="flex flex-wrap gap-1.5">${matsStrip}</div>
        <div class="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-300">
          <span>💡 Kích hoạt song song được cả 3 bình Buff (+20% Công VL / +20% ST Kỹ Năng / +20% Tốc Đánh trong 180s).</span>
          ${greedCnt > 0 ? `<button onclick="UI.useGreedCharmBtn('${source}')" class="rpg-btn px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black">🪙 Dùng Bùa Tham Lam (x${greedCnt})</button>` : ''}
          ${tokCnt > 0 ? `<span class="px-2 py-0.5 rounded-lg bg-rose-950 border border-rose-500/60 text-rose-200 font-extrabold">⏳ Lệnh Bài Tái Chiến: x${tokCnt} (Dùng [T] cạnh Bàn Thờ / Trống)</span>` : ''}
        </div>
      </div>
      <div class="space-y-2">${cards}</div>`;
  },

  openAlchemyModal() {
    this.openModalShell('alchemy', `⚗️ BÀN LUYỆN KIM THƯ VIỆN ELDRIN — 🪙 ${fmt(Account.gold)} Vàng`, 'max-w-5xl');
    document.getElementById('modalBody').innerHTML = this.renderAlchemyTableHTML('modal');
  },

  craftAlchemyBtn(potId, qty = 1, source = 'modal') {
    const res = Account.craftAlchemyPotion(potId, qty);
    if (!res.ok) {
      this.toast(`❌ ${res.reason}`, 'text-rose-400');
      return;
    }
    SFX.play('lvl');
    this.toast(`⚗️ Chế thành công ${res.qty}x [${res.def.name}] (Đang có: x${res.count})!`, 'text-emerald-300');
    if (source === 'inv') this.renderInventoryModal();
    else this.openAlchemyModal();
  },

  useAlchemyFromModal(potId, source = 'modal') {
    if (typeof Game !== 'undefined' && Game.useAlchemyPotion) {
      const ok = Game.useAlchemyPotion(potId);
      if (ok) {
        if (source === 'inv') this.renderInventoryModal();
        else this.openAlchemyModal();
      }
    }
  },

  useGreedCharmBtn(source = 'modal') {
    return this.useSpecialCharmBtn('goblin_greed_charm', source);
  },

  useSpecialCharmBtn(itemId, source = 'modal') {
    const res = Account.useSpecialCharm ? Account.useSpecialCharm(itemId) : Account.useGoblinGreedCharm();
    if (!res.ok) return this.toast(`❌ ${res.reason}`, 'text-rose-400');
    SFX.play('lvl');
    const msg = itemId === 'hydra_venom_sac'
      ? '🐍 ĐÃ KÍCH HOẠT TÚI NỌC MÃNG XÀ (15 PHÚT): Đòn đánh tẩm độc + 50% Kháng Độc Môi Trường!'
      : itemId === 'scorpion_carapace_charm'
        ? '🛡️ ĐÃ KÍCH HOẠT GIÁP XÁC BỌ CẠP (15 PHÚT): +25% Giáp & Phản Độc khi trúng đòn!'
        : itemId === 'mirage_cloak_charm'
          ? '🌀 ĐÃ KÍCH HOẠT ÁO CHOÀNG ẢO ẢNH (15 PHÚT): +20% Tốc chạy & +15% Tỷ lệ Né đòn!'
          : '🪙 ĐÃ KÍCH HOẠT BÙA THAM LAM GOBLIN (15 PHÚT): +40% Vàng & +25% Tỷ lệ rơi vũ khí/nguyên liệu!';
    this.toast(msg, 'text-amber-300');
    if (NetMgr && NetMgr.isClient && NetMgr.isClient() && NetMgr.syncMyProfile) NetMgr.syncMyProfile();
    if (source === 'inv') this.renderInventoryModal();
    else this.openAlchemyModal();
  },
  setInvFilter(f) { this.invFilter = f; this.renderInventoryModal(); },
  setInvSort(s) { this.invSort = s; this.renderInventoryModal(); },
  selectItem(source, uid, slot) {
    this.selectedItemRef = { source, uid, slot };
    this.selectedFodderUids = [];
    this.renderInventoryModal();
    if (typeof MobileControls !== 'undefined' && MobileControls.isCompactScreen()) {
      const card = document.getElementById('invInspectorCard');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  },

  toggleWeaponFodder(uid) {
    this.selectedFodderUids = this.selectedFodderUids || [];
    const idx = this.selectedFodderUids.indexOf(uid);
    if (idx >= 0) this.selectedFodderUids.splice(idx, 1);
    else this.selectedFodderUids.push(uid);
    this.renderInventoryModal();
  },

  clearWeaponFodder() {
    this.selectedFodderUids = [];
    this.renderInventoryModal();
  },

  quickSelectWeaponFodder(maxRarity = 0) {
    const target = this.getSelectedItemObj();
    if (!target || target.slot !== 'weapon') return;
    if ((target.enhance || 0) >= MAX_WEAPON_ENHANCE) return this.toast('Vũ khí đã đạt cấp tối đa (+20)!', 'text-amber-300');
    const equippedSet = Account.getAllEquippedUids();
    const candidates = Account.bag
      .filter(f => LootSys.isValidWeaponFodder(f, target.uid, equippedSet) && f.rarity <= maxRarity)
      .sort((a, b) => (a.rarity - b.rarity) || ((a.enhance || 0) - (b.enhance || 0)));
    const maxRem = LootSys.getRemainingExpToMax(target);
    const chosen = [];
    let accExp = 0;
    for (const c of candidates) {
      if (accExp >= maxRem) break;
      chosen.push(c.uid);
      accExp += getFodderExp(c);
    }
    this.selectedFodderUids = chosen;
    if (chosen.length === 0) {
      this.toast(maxRarity === 0 ? 'Không có vũ khí Trắng chưa khóa nào để làm phôi!' : 'Không có vũ khí Trắng/Xanh lá chưa khóa nào để làm phôi!', 'text-slate-300');
    }
    this.renderInventoryModal();
  },

  confirmWeaponFodderEnhance() {
    const target = this.getSelectedItemObj();
    if (!target || target.slot !== 'weapon') return;
    const res = LootSys.enhanceWeaponWithFodder(target, this.selectedFodderUids || []);
    if (!res.ok) return this.toast(res.msg || 'Không thể cường hóa!', 'text-rose-400');
    this.selectedFodderUids = [];
    Account.computeHeroStats(this.invHeroId);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
    SFX.play('lvl');
    const msTxt = res.milestoneUpgrades.length > 0
      ? ' • ★ Mốc tăng: ' + res.milestoneUpgrades.map(u => `+${u.milestone} (${u.label} +${u.delta}${u.sfx})`).join(', ')
      : '';
    this.toast(`🔨 Cường hóa ${target.name}: +${res.fromLvl} → +${res.toLvl} (-${res.fodderCount} phôi, -🪙${fmt(res.goldCost)})${msTxt}`, 'text-amber-300');
    this.renderInventoryModal();
  },

  toggleArtifactFodder(uid) {
    this.selectedFodderUids = this.selectedFodderUids || [];
    const idx = this.selectedFodderUids.indexOf(uid);
    if (idx >= 0) this.selectedFodderUids.splice(idx, 1);
    else this.selectedFodderUids.push(uid);
    this.renderInventoryModal();
  },

  clearArtifactFodder() {
    this.selectedFodderUids = [];
    this.renderInventoryModal();
  },

  quickSelectArtifactFodder(maxRarity = 0) {
    const target = this.getSelectedItemObj();
    if (!target || !isArtifactSlot(target.slot)) return;
    if ((target.enhance || 0) >= MAX_WEAPON_ENHANCE) return this.toast('Thánh Di Vật đã đạt cấp tối đa (+20)!', 'text-purple-300');
    const equippedSet = Account.getAllEquippedUids();
    const candidates = Account.bag
      .filter(f => LootSys.isValidArtifactFodder(f, target.uid, equippedSet) && f.rarity <= maxRarity)
      .sort((a, b) => (a.rarity - b.rarity) || ((a.enhance || 0) - (b.enhance || 0)));
    const maxRem = LootSys.getRemainingExpToMax(target);
    const chosen = [];
    let accExp = 0;
    for (const c of candidates) {
      if (accExp >= maxRem) break;
      chosen.push(c.uid);
      accExp += getFodderExp(c);
    }
    this.selectedFodderUids = chosen;
    if (chosen.length === 0) {
      this.toast(maxRarity === 0 ? 'Không có Thánh Di Vật Trắng chưa khóa nào để làm phôi!' : 'Không có Thánh Di Vật Trắng/Xanh lá chưa khóa nào để làm phôi!', 'text-slate-300');
    }
    this.renderInventoryModal();
  },

  confirmArtifactFodderEnhance() {
    const target = this.getSelectedItemObj();
    if (!target || !isArtifactSlot(target.slot)) return;
    const res = LootSys.enhanceArtifactWithFodder(target, this.selectedFodderUids || []);
    if (!res.ok) return this.toast(res.msg || 'Không thể nâng cấp Thánh Di Vật!', 'text-rose-400');
    this.selectedFodderUids = [];
    Account.computeHeroStats(this.invHeroId);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
    SFX.play('lvl');
    const msTxt = res.milestoneUpgrades.length > 0
      ? ' • ★ Mốc: ' + res.milestoneUpgrades.map(u => `+${u.milestone} (${u.action === 'unlock' ? 'Mở mới ' : ''}${u.label} +${u.delta}${u.sfx})`).join(', ')
      : '';
    this.toast(`🔮 Nâng cấp ${target.name}: +${res.fromLvl} → +${res.toLvl} (-${res.fodderCount} phôi, -🪙${fmt(res.goldCost)})${msTxt}`, 'text-purple-300');
    this.renderInventoryModal();
  },

  allocStat(k) {
    const hd = Account.heroes[this.invHeroId]; if (hd.statPts <= 0) return;
    hd.statPts--; hd.alloc[k]++; Account.computeHeroStats(this.invHeroId);
    SFX.play('equip'); this.renderInventoryModal();
  },

  quickEquipFromBag(uid) {
    const it = Account.bag.find(x => x.uid === uid);
    if (!it) return;
    this.selectedItemRef = { source: 'bag', uid: it.uid, slot: it.slot };
    this.equipSelected();
  },

  equipSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    const hDef = getHeroDef(this.invHeroId);
    if (!canHeroEquipWeapon(hDef, it)) {
      SFX.play('blip');
      return this.toast(`🔒 ${hDef.name} chỉ dùng được ${getWeaponTypeName(hDef.weaponType)}!`, 'text-rose-400');
    }
    const hd = Account.heroes[this.invHeroId];
    const idx = Account.bag.findIndex(x => x.uid === it.uid); if (idx < 0) return;
    const old = hd.equip[it.slot]; Account.bag.splice(idx, 1); hd.equip[it.slot] = it;
    if (old) Account.bag.push(old);
    this.selectedItemRef = { source: 'equip', uid: it.uid, slot: it.slot };
    Account.computeHeroStats(this.invHeroId); Account.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
    SFX.play('equip'); this.renderInventoryModal();
  },

  unequipSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (Account.bag.length >= MAX_BAG_SIZE) return this.toast(`Túi đồ đã đầy (${MAX_BAG_SIZE}/${MAX_BAG_SIZE})!`, 'text-rose-400');
    const hd = Account.heroes[this.invHeroId]; hd.equip[it.slot] = null; Account.bag.push(it);
    this.selectedItemRef = { source: 'bag', uid: it.uid, slot: it.slot };
    Account.computeHeroStats(this.invHeroId); Account.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
    SFX.play('equip'); this.renderInventoryModal();
  },

  autoEquipBest() {
    const hd = Account.heroes[this.invHeroId];
    const hDef = getHeroDef(this.invHeroId);
    let changed = 0;
    for (const sl of EQUIP_SLOTS) {
      let bestIdx = -1, bestCp = LootSys.itemCP(hd.equip[sl.key]);
      Account.bag.forEach((it, i) => {
        if (it.slot === sl.key && canHeroEquipWeapon(hDef, it) && LootSys.itemCP(it) > bestCp) { bestCp = LootSys.itemCP(it); bestIdx = i; }
      });
      if (bestIdx >= 0) {
        const chosen = Account.bag.splice(bestIdx, 1)[0];
        if (hd.equip[sl.key]) Account.bag.push(hd.equip[sl.key]);
        hd.equip[sl.key] = chosen; changed++;
      }
    }
    Account.computeHeroStats(this.invHeroId); Account.save(false);
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop() && NetMgr.syncHeroStats) NetMgr.syncHeroStats();
    SFX.play('lvl');
    this.toast(changed ? `⚡ Đã mặc ${changed} món hợp hệ mạnh nhất cho ${hDef.name}!` : 'Đang mặc trang bị hợp hệ mạnh nhất rồi!', 'text-emerald-300');
    this.selectedItemRef = null; this.renderInventoryModal();
  },

  unequipAll() {
    const hd = Account.heroes[this.invHeroId]; let count = 0;
    for (const sl of EQUIP_SLOTS) if (hd.equip[sl.key] && Account.bag.length < MAX_BAG_SIZE) { Account.bag.push(hd.equip[sl.key]); hd.equip[sl.key] = null; count++; }
    Account.computeHeroStats(this.invHeroId); this.selectedItemRef = null;
    if (count) SFX.play('equip'); this.renderInventoryModal();
  },

  enhanceSelected() {
    const it = this.getSelectedItemObj(); if (!it || it.enhance >= 20) return;
    if (it.slot === 'weapon') return this.toast('⚔️ Vũ khí phải cường hóa bằng Phôi Vũ Khí + Vàng ở khung bên dưới!', 'text-amber-300');
    return this.toast('🔮 Thánh Di Vật phải nâng cấp bằng Phôi Thánh Di Vật + Vàng ở khung bên dưới!', 'text-purple-300');
  },

  rerollSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (it.slot === 'weapon' && it.rarity <= 0) return this.toast('Vũ khí Trắng chỉ có 1 dòng ATK cơ bản, không có dòng phụ để tẩy!', 'text-slate-300');
    if (Account.essence < 35) return this.toast('Cần 35 Tinh Chất để tẩy dòng!', 'text-rose-400');
    Account.essence -= 35;
    if (it.slot === 'weapon') {
      const hpBoost = (it.themeBonus && it.themeBonus.hpLinePct ? it.themeBonus.hpLinePct : 0)
        + (it.catalystBonus && it.catalystBonus.hpLinePct ? it.catalystBonus.hpLinePct : 0);
      it.substats = LootSys.rollWeaponSubstats(it.weaponType || it.subType, it.rarity, it.chapter || 1, hpBoost);
      const msCount = WEAPON_ENHANCE_MILESTONES.filter(m => (it.enhance || 0) >= m).length;
      for (let i = 0; i < msCount; i++) LootSys.upgradeRandomSubstat(it);
    } else {
      it.substats = LootSys.rollArtifactSubstats(it.rarity, it.mainStat ? it.mainStat.key : null);
      it.lastMilestoneEvents = [];
      for (const m of WEAPON_ENHANCE_MILESTONES) {
        if ((it.enhance || 0) >= m) {
          const ev = LootSys.applyArtifactMilestone(it, m);
          if (ev) it.lastMilestoneEvents.push(ev);
        }
      }
    }
    Account.computeHeroStats(this.invHeroId); Account.save(false); SFX.play('skill'); this.renderInventoryModal();
  },

  toggleLockSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (it.isDefault) {
      it.locked = true;
      return this.toast('🔒 Vũ khí mặc định luôn được khóa cố định, không thể bán hay phân giải!', 'text-amber-300');
    }
    it.locked = !it.locked;
    this.renderInventoryModal();
  },

  socketGem(gemUid) {
    const it = this.getSelectedItemObj(); if (!it) return;
    it.gems = it.gems || [];
    if (it.gems.length >= (it.sockets || 0)) return this.toast('Đã kín tất cả lỗ khảm ngọc!', 'text-rose-400');
    const gi = Account.gems.findIndex(g => g.uid === gemUid); if (gi < 0) return;
    const gm = Account.gems.splice(gi, 1)[0];
    it.gems.push(gm);
    Account.computeHeroStats(this.invHeroId);
    SFX.play('lvl');
    this.toast(`💎 Đã khảm ${getGemDef(gm.type).name} Lv.${gm.tier} vào ${it.name}!`, 'text-sky-300');
    this.renderInventoryModal();
  },

  unsocketGem(slotIdx) {
    const it = this.getSelectedItemObj(); if (!it || !it.gems || !it.gems[slotIdx]) return;
    const gm = it.gems.splice(slotIdx, 1)[0];
    Account.gems.push(gm);
    Account.computeHeroStats(this.invHeroId);
    SFX.play('equip');
    this.renderInventoryModal();
  },

  openAchievementsModal() {
    this.openModalShell('ach', '🏆 THÀNH TỰU HÀNH TRÌNH (THƯỞNG CHỈ SỐ VĨNH VIỄN)', 'max-w-4xl');
    Account.checkAchievements();
    const b = Account.getAchievementBonuses();
    document.getElementById('modalBody').innerHTML = `
      <div class="rpg-card p-3 mb-3 text-xs flex flex-wrap justify-between gap-2 bg-amber-950/40 border-amber-400/50">
        <span class="font-extrabold text-amber-300">🏅 Tổng thưởng Thành Tựu cho cả 12 Tướng:</span>
        <span class="font-extrabold text-emerald-300">+${b.atk} ATK • +${b.hp} HP • +${b.def} DEF • +${b.crit}% CM • +${b.critDmg}% STCM • +${b.spd} TChạy • +${b.lifesteal}% HMáu</span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${ACHIEVEMENTS.map(a => {
          const ok = !!Account.achievements[a.id];
          return `<div class="rpg-card p-3 flex items-center justify-between gap-3 ${ok ? 'border-amber-400 bg-amber-950/25' : 'opacity-70'}">
            <div>
              <div class="font-cartoon text-base font-extrabold ${ok ? 'text-amber-300' : 'text-slate-300'}">${a.icon} ${a.name}</div>
              <div class="text-slate-300">${a.desc}</div>
              <div class="font-extrabold text-emerald-300 mt-1">✨ ${a.bonusLabel}</div>
            </div>
            <span class="px-2.5 py-1 rounded-lg font-extrabold shrink-0 ${ok ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">${ok ? '✓ Đạt' : 'Chưa'}</span>
          </div>`;
        }).join('')}
      </div>`;
  },

  salvageSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (it.isDefault || it.locked) return this.toast('🔒 Món đồ đã khóa hoặc là vũ khí mặc định — không thể bán/phân giải!', 'text-rose-400');
    const idx = Account.bag.findIndex(x => x.uid === it.uid); if (idx < 0) return;
    Account.bag.splice(idx, 1); const gain = RARITIES[it.rarity].salvage; Account.essence += gain;
    this.selectedItemRef = null; SFX.play('equip'); this.toast(`♻️ Nhận +${gain} Tinh Chất!`, 'text-cyan-300'); this.renderInventoryModal();
  },

  salvageBulk(maxRar) {
    let gain = 0, cnt = 0;
    Account.bag = Account.bag.filter(it => { if (!it.locked && !it.isDefault && it.rarity <= maxRar) { gain += RARITIES[it.rarity].salvage; cnt++; return false; } return true; });
    if (cnt > 0) { Account.essence += gain; this.selectedItemRef = null; SFX.play('loot', 2); this.toast(`♻️ Phân giải ${cnt} món nhận +${gain} Tinh Chất!`, 'text-cyan-300'); this.renderInventoryModal(); }
    else this.toast('Không có món đồ chưa khóa ≤ Tinh Anh nào.', 'text-slate-300');
  },

  /* ==================== BESTIARY MODAL (ELDRIN) ==================== */
  openBestiaryModal() {
    const doneCnt = BESTIARY_DEFS.filter(entry => (Account.bestiary[entry.id] || 0) >= entry.target).length;
    this.openModalShell('bestiary', `📖 SỔ TAY QUÁI VẬT (${doneCnt}/${BESTIARY_DEFS.length} — THƯỞNG CHỈ SỐ VĨNH VIỄN)`, 'max-w-5xl');
    const b = Account.getBestiaryBonuses();
    document.getElementById('modalBody').innerHTML = `
      <div class="rpg-card p-3 mb-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-indigo-950/70">
        <span class="font-extrabold text-amber-300">✨ Tổng chỉ số vĩnh viễn đã cộng cho TẤT CẢ 12 Tướng:</span>
        <div class="flex flex-wrap gap-3 font-extrabold text-emerald-300">
          <span>+${b.atk} ATK</span><span>+${b.hp} HP</span><span>+${b.def} DEF</span>
          <span>+${b.crit}% CM</span><span>+${b.critDmg}% STCM</span><span>+${b.spd} TChạy</span><span>+${b.lifesteal}% HMáu</span>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        ${BESTIARY_DEFS.map(entry => {
          const kills = Account.bestiary[entry.id] || 0;
          const done = kills >= entry.target;
          const pct = Math.min(100, Math.round((kills / entry.target) * 100));
          const chBadge = entry.chapter
            ? `<span class="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-[10px] font-black text-sky-300">${entry.chapter}</span>`
            : '';
          const bestImg = SpriteMgr.hasAsset('mobs', entry.id)
            ? `<img src="assets/mobs/${entry.id}.png?v=2" alt="${entry.name}" class="w-10 h-10 object-contain rounded-lg bg-slate-900/90 p-0.5 border border-slate-700 shrink-0 pixel-art mob-pixel-art">`
            : SpriteMgr.hasAsset('bosses', entry.id === 'mimic' ? 'mimic_king' : entry.id)
              ? `<img src="assets/bosses/${entry.id === 'mimic' ? 'mimic_king' : entry.id}.png?v=2" alt="${entry.name}" class="w-9 h-9 object-contain rounded-lg bg-slate-900/90 p-0.5 border border-slate-700 shrink-0 pixel-art boss-pixel-art">`
              : (typeof MobSpriteLib !== 'undefined' && MobSpriteLib.has(entry.id))
                ? `<canvas width="44" height="44" data-mob-preview="${entry.id}" class="w-9 h-9 rounded-lg bg-slate-900/90 p-0.5 border border-slate-700 shrink-0"></canvas>`
                : `<span class="w-9 h-9 rounded-lg bg-slate-900/90 border border-slate-700 flex items-center justify-center text-xl shrink-0">${entry.icon}</span>`;
          return `
            <div class="rpg-card p-3 ${done ? 'border-emerald-400 bg-emerald-950/30' : ''}">
              <div class="flex items-center justify-between gap-2">
                <span class="font-cartoon text-base font-extrabold text-amber-300 flex items-center gap-2">${bestImg} <span>${entry.name}</span> ${chBadge}</span>
                <span class="font-extrabold shrink-0 ${done ? 'text-emerald-400' : 'text-sky-300'}">${done ? '✓ HOÀN THÀNH' : `${kills} / ${entry.target}`}</span>
              </div>
              <p class="text-slate-300 mt-1">${entry.bio}</p>
              <div class="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-700 mt-2">
                <div class="h-full ${done ? 'bg-emerald-400' : 'bg-amber-400'}" style="width:${pct}%"></div>
              </div>
              <div class="mt-1.5 font-extrabold ${done ? 'text-emerald-300' : 'text-amber-200'}">🏅 Thưởng vĩnh viễn: ${entry.bonusLabel}</div>
            </div>`;
        }).join('')}
      </div>`;
    if (typeof MobSpriteLib !== 'undefined') {
      document.querySelectorAll('#modalBody canvas[data-mob-preview]').forEach(cv => {
        const spr = MobSpriteLib.renderMobSprite(cv.getAttribute('data-mob-preview'));
        if (spr) {
          const g = cv.getContext('2d');
          if (g) { g.clearRect(0, 0, cv.width, cv.height); g.drawImage(spr, 0, 0, cv.width, cv.height); }
        }
      });
    }
  },

  /* ==================== BORIN'S 3-LAYER MIXING FORGE (CORE + CATALYST) ==================== */
  openForgeForChapter(tier = 2, chapter = 1) {
    this.forgeTier = tier === 3 ? 3 : 2;
    this.forgeCoreCh = clamp(Math.floor(chapter || 1), 1, 7);
    this.forgeCatCh = this.forgeCoreCh;
    this.openForgeModal();
  },

  setForgeTab(tab) {
    this.forgeTab = (tab === 'rune') ? 'rune' : 'forge';
    this.openForgeModal();
  },

  selectRuneTarget(uid) {
    this.runeTargetUid = uid;
    this.forgeTab = 'rune';
    this.openForgeModal('rune');
  },

  openRuneInfuseFor(uid) {
    this.runeTargetUid = uid || null;
    this.openForgeModal('rune');
  },

  getAllPlayerWeapons() {
    const out = [];
    const seen = new Set();
    const activeId = Account.activeHeroId;
    const order = [activeId, ...HEROES.map(h => h.id).filter(id => id !== activeId)];
    for (const hid of order) {
      const hd = Account.heroes && Account.heroes[hid];
      const w = hd && hd.equip && hd.equip.weapon;
      if (w && !seen.has(w.uid)) {
        seen.add(w.uid);
        out.push({ item: w, source: 'equip', heroId: hid, label: `Đang mặc (${getHeroDef(hid).name})` });
      }
    }
    for (const it of (Account.bag || [])) {
      if (it && it.slot === 'weapon' && !seen.has(it.uid)) {
        seen.add(it.uid);
        out.push({ item: it, source: 'bag', heroId: null, label: 'Trong Túi' });
      }
    }
    return out;
  },

  renderWeaponRuneInfusionHTML() {
    const weapons = this.getAllPlayerWeapons();
    if (!weapons.length) {
      return `<div class="rpg-card p-6 text-center text-slate-300 font-bold">Chưa có Vũ Khí nào để khảm Ấn!</div>`;
    }
    let selEntry = weapons.find(e => e.item.uid === this.runeTargetUid) || weapons[0];
    this.runeTargetUid = selEntry.item.uid;
    const selItem = selEntry.item;
    const selRar = RARITIES[selItem.rarity] || RARITIES[0];
    const selRune = (selItem.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(selItem.socketRune) : null;
    const runes = typeof WEAPON_RUNE_LIST !== 'undefined' ? WEAPON_RUNE_LIST : [];

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
        <div class="lg:col-span-5 rpg-card p-3 border-amber-400/50">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="font-cartoon text-sm font-extrabold text-amber-300">1️⃣ CHỌN VŨ KHÍ CẦN KHẢM (${weapons.length})</div>
            <span class="text-[10px] text-slate-400 font-bold">Đang mặc &amp; Túi</span>
          </div>
          <div class="touch-scroll max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
            ${weapons.map(entry => {
              const w = entry.item;
              const wr = RARITIES[w.rarity] || RARITIES[0];
              const isActive = w.uid === selItem.uid;
              const rn = (w.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(w.socketRune) : null;
              return `
                <button onclick="UI.selectRuneTarget('${w.uid}')"
                        class="w-full min-h-[54px] p-2 rounded-xl border-2 text-left flex items-center gap-2 transition ${isActive ? 'bg-amber-950/55 border-amber-400 ring-2 ring-amber-300' : 'bg-slate-950/85 border-slate-700 hover:border-slate-500'}">
                  <div class="p-1 rounded-lg bg-slate-900 border rar-${w.rarity} shrink-0">${getSlotVisualHTML(w, wr.color, 26)}</div>
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-extrabold truncate" style="color:${wr.color}">${w.name} ${w.enhance > 0 ? '+' + w.enhance : ''}</span>
                      <span class="text-[9.5px] font-black text-slate-400 shrink-0">${entry.label}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                      <span class="text-amber-300 font-bold">ATK +${LootSys.effMain(w)}</span>
                      ${rn ? `<span class="px-1.5 py-0.2 rounded font-black" style="color:${rn.color};background:rgba(15,23,42,0.9);border:1px solid ${rn.color}">[${rn.icon} Khảm: ${rn.shortName}]</span>`
                           : `<span class="text-slate-500">Chưa khảm Ấn</span>`}
                    </div>
                  </div>
                </button>`;
            }).join('')}
          </div>
        </div>

        <div class="lg:col-span-7 flex flex-col gap-3">
          <div class="rpg-card p-3 border-2 rar-${selItem.rarity} bg-slate-950/90">
            <div class="flex items-center gap-3">
              <div class="p-2 rounded-xl bg-slate-900 border-2 rar-${selItem.rarity} shrink-0">${getSlotVisualHTML(selItem, selRar.color, 38)}</div>
              <div class="min-w-0 flex-1">
                <div class="font-cartoon text-base font-extrabold truncate" style="color:${selRar.color}">${selItem.name} ${selItem.enhance > 0 ? '+' + selItem.enhance : ''}</div>
                <div class="text-[11px] text-slate-300 font-bold">${selRar.name} • ${selEntry.label} • ATK +${LootSys.effMain(selItem)}</div>
                ${selRune
                  ? `<div class="mt-1 inline-block px-2 py-0.5 rounded-lg bg-slate-900 border text-[11px] font-black" style="border-color:${selRune.color};color:${selRune.color}">[${selRune.icon} Khảm: ${selRune.name}] — ${selRune.desc}</div>`
                  : `<div class="mt-1 text-[11px] text-slate-400 font-bold">Chưa có Ấn Nguyên Tố (Chọn Ấn bên dưới để khảm • Cho phép khảm đè Ấn cũ)</div>`}
              </div>
            </div>
          </div>

          <div class="rpg-card p-3 border-orange-400/55">
            <div class="flex items-center justify-between gap-2 mb-2">
              <div class="font-cartoon text-sm font-extrabold text-orange-300">2️⃣ CHỌN ẤN NGUYÊN TỐ ĐỂ KHẢM</div>
              <span class="text-[10px] font-bold text-slate-300">🪙 Hiện có: <b class="text-amber-300">${fmt(Account.gold)}</b></span>
            </div>
            <div class="space-y-2">
              ${runes.map(rn => {
                const count = Account.getRuneCount ? Account.getRuneCount(rn.id) : 0;
                const cost = rn.infuseGoldCost || 200;
                const sameRune = selItem.socketRune === rn.id;
                const enoughGold = (Account.gold || 0) >= cost;
                const canInfuse = !sameRune && count > 0 && enoughGold;
                const btnLabel = sameRune
                  ? '✓ Đang Khảm Ấn Này'
                  : count <= 0
                    ? 'Thiếu Ấn (Săn Mini-Boss)'
                    : !enoughGold
                      ? `Thiếu Vàng (🪙 ${fmt(cost)})`
                      : (selItem.socketRune ? `🔄 Khảm Đè • 🪙 ${fmt(cost)}` : `💎 Khảm Ngay • 🪙 ${fmt(cost)}`);
                return `
                  <div class="p-2.5 rounded-xl border-2 bg-slate-950/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5" style="border-color:${sameRune ? rn.color : '#334155'}">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                      ${getWeaponRuneVisualHTML(rn.id, 40)}
                      <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="font-cartoon text-sm font-extrabold" style="color:${rn.color}">${rn.name}</span>
                          <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${count > 0 ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-rose-300'}">Trong kho: x${count}</span>
                        </div>
                        <div class="text-[11px] font-bold text-slate-100 mt-0.5">${rn.desc}</div>
                        <div class="text-[9.5px] text-slate-400 mt-0.5">${rn.source}</div>
                      </div>
                    </div>
                    <button onclick="UI.executeInfuseRune('${rn.id}')" ${!canInfuse ? 'disabled' : ''}
                            class="rpg-btn px-3.5 py-2.5 min-h-[44px] rounded-xl text-[11px] font-black shrink-0 ${canInfuse ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950' : 'bg-slate-800 text-slate-400 opacity-60 cursor-not-allowed'}">
                      ${btnLabel}
                    </button>
                  </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>`;
  },

  executeInfuseRune(runeId) {
    const weapons = this.getAllPlayerWeapons();
    const targetEntry = weapons.find(e => e.item.uid === this.runeTargetUid) || weapons[0];
    if (!targetEntry) return this.toast('Không tìm thấy Vũ Khí để khảm!', 'text-rose-400');
    const res = Account.infuseWeaponRune(targetEntry.item, runeId);
    if (!res.ok) return this.toast(res.msg || 'Không thể khảm Ấn!', 'text-rose-400');
    SFX.play('lvl');
    this.toast(`${res.runeDef.icon} ${res.replaced ? 'Đã khảm đè' : 'Đã khảm'} [${res.runeDef.name}] lên ${res.item.name}!`, 'text-amber-300');
    this.openForgeModal('rune');
  },

  setForgeTier(tier) {
    this.forgeTier = tier === 3 ? 3 : 2;
    this.openForgeModal('forge');
  },

  setForgeCore(ch) {
    this.forgeCoreCh = clamp(Math.floor(ch || 1), 1, 7);
    this.openForgeModal('forge');
  },

  setForgeCatalyst(ch) {
    this.forgeCatCh = clamp(Math.floor(ch || 1), 1, 7);
    this.openForgeModal('forge');
  },

  inspectLastForged() {
    if (!this.lastForgedItem) return this.openInventory(Account.activeHeroId);
    const uid = this.lastForgedItem.uid;
    const inBag = Account.bag.find(it => it.uid === uid);
    this.invBagTab = 'equip';
    this.invFilter = 'weapon';
    this.openInventory(Account.activeHeroId);
    if (inBag) {
      this.selectedItemRef = { source: 'bag', uid: inBag.uid, slot: 'weapon' };
      this.renderInventoryModal();
    }
  },

  openForgeModal(forceTab) {
    if (forceTab === 'forge' || forceTab === 'rune') this.forgeTab = forceTab;
    const totalRunes = (typeof WEAPON_RUNE_LIST !== 'undefined' && Account.getRuneCount)
      ? WEAPON_RUNE_LIST.reduce((s, r) => s + Account.getRuneCount(r.id), 0) : 0;
    const tabBarHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-700/80">
        <div class="flex flex-wrap gap-2">
          <button onclick="UI.setForgeTab('forge')" class="rpg-btn px-4 py-2 min-h-[42px] rounded-xl text-xs font-black ${this.forgeTab !== 'rune' ? 'bg-gradient-to-r from-orange-400 to-amber-400 text-slate-950 ring-2 ring-white' : 'bg-slate-800 text-slate-200'}">
            🔥 Rèn Phối Trộn (3 Tầng)
          </button>
          <button onclick="UI.setForgeTab('rune')" class="rpg-btn px-4 py-2 min-h-[42px] rounded-xl text-xs font-black ${this.forgeTab === 'rune' ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 ring-2 ring-white' : 'bg-slate-800 text-amber-200'}">
            💎 Khảm Ấn Nguyên Tố ${totalRunes > 0 ? `<span class="ml-1 px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[10px]">${totalRunes}</span>` : ''}
          </button>
        </div>
        <button onclick="UI.invBagTab='equip'; UI.invFilter='weapon'; UI.openInventory(Account.activeHeroId)" class="rpg-btn px-3 py-1.5 min-h-[40px] rounded-xl bg-purple-600 text-white text-xs font-extrabold">
          🔨 Cường Hóa Phôi / Kho Đồ
        </button>
      </div>`;

    if (this.forgeTab === 'rune') {
      this.openModalShell('forge', `💎 LÒ RÈN BORIN — KHẢM ẤN NGUYÊN TỐ VŨ KHÍ | 🪙 ${fmt(Account.gold)}`, 'max-w-6xl');
      document.getElementById('modalBody').innerHTML = tabBarHTML + this.renderWeaponRuneInfusionHTML();
      return;
    }

    this.openModalShell('forge', `🔥 LÒ RÈN BORIN — PHỐI TRỘN 3 TẦNG | 🪙 ${fmt(Account.gold)}`, 'max-w-6xl');
    const prev = LootSys.getForgePreview(this.forgeTier, this.forgeCoreCh, this.forgeCatCh);
    const t = prev.tier;
    const lastIt = this.lastForgedItem;
    const lastRar = lastIt ? RARITIES[lastIt.rarity] : null;
    const lastRune = (lastIt && lastIt.socketRune && typeof getWeaponRuneDef === 'function') ? getWeaponRuneDef(lastIt.socketRune) : null;

    document.getElementById('modalBody').innerHTML = `
      ${tabBarHTML}
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div class="flex flex-wrap gap-2">
          <button onclick="UI.setForgeTier(2)" class="rpg-btn px-4 py-2 rounded-xl text-xs font-black ${t === 2 ? 'bg-gradient-to-r from-sky-400 to-blue-500 text-slate-950 ring-2 ring-white' : 'bg-slate-800 text-sky-200'}">
            🔥 Rèn Cấp 2 (2 Lõi + 1 Xúc Tác • 70% Lam / 29% Tím / 1% Vàng)
          </button>
          <button onclick="UI.setForgeTier(3)" class="rpg-btn px-4 py-2 rounded-xl text-xs font-black ${t === 3 ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 ring-2 ring-white' : 'bg-slate-800 text-amber-200'}">
            👑 Rèn Cấp 3 (3 Lõi + 1 Xúc Tác • 80% Tím / 19% Vàng / 1% Đỏ)
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
        <!-- LEFT: CORE SLOT + CATALYST SLOT SELECTORS -->
        <div class="lg:col-span-7 flex flex-col gap-3">
          <!-- KHE LÕI CHÍNH -->
          <div class="rpg-card p-3 border-amber-400/60">
            <div class="flex items-center justify-between gap-2 mb-2">
              <div class="font-cartoon text-sm font-extrabold text-amber-300">
                1️⃣ KHE LÕI CHÍNH (${prev.mode.coreNeed} Mảnh Cấp ${t} cùng 1 Boss)
              </div>
              <span class="text-[10px] text-slate-300 font-bold">Quyết định Rổ 3 Vũ Khí, Hệ Phẩm Gốc &amp; Nội Tại Đỏ</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              ${[1, 2, 3, 4, 5, 6, 7].map(ch => {
                const prof = getBossForgeProfile(ch);
                const mId = getBossMaterialId(ch, t);
                const mDef = getBossMaterialDef(mId);
                const have = Account.getMaterialCount(mId);
                const active = prev.coreChapter === ch;
                const need = (ch === prev.catalystChapter) ? prev.mode.totalNeed : prev.mode.coreNeed;
                const enough = have >= need;
                return `
                  <button onclick="UI.setForgeCore(${ch})"
                          class="p-2 rounded-xl border-2 text-left transition flex flex-col gap-1 ${active ? 'bg-amber-950/60 border-amber-400 ring-2 ring-amber-300' : 'bg-slate-950/85 border-slate-700 hover:border-slate-500'}">
                    <div class="flex items-center justify-between gap-1">
                      ${getBossMaterialVisualHTML(mId, 30)}
                      <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${enough ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-rose-300'}">${have}/${need}</span>
                    </div>
                    <div class="text-[11px] font-extrabold leading-tight truncate" style="color:${prof.color}">Ch.${ch} • ${prof.themeName}</div>
                    <div class="text-[9px] text-slate-300 truncate">${mDef.name}</div>
                  </button>`;
              }).join('')}
            </div>
          </div>

          <!-- KHE XÚC TÁC -->
          <div class="rpg-card p-3 border-fuchsia-400/60">
            <div class="flex items-center justify-between gap-2 mb-2">
              <div class="font-cartoon text-sm font-extrabold text-fuchsia-300">
                2️⃣ KHE XÚC TÁC (1 Mảnh Cấp ${t} của BẤT KỲ Boss nào)
              </div>
              <span class="text-[10px] text-slate-300 font-bold">Cùng Boss = Thuần Khiết (+25%) • Khác Boss = Hỗn Nguyên (+50% hệ phụ)</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              ${[1, 2, 3, 4, 5, 6, 7].map(ch => {
                const prof = getBossForgeProfile(ch);
                const mId = getBossMaterialId(ch, t);
                const mDef = getBossMaterialDef(mId);
                const have = Account.getMaterialCount(mId);
                const active = prev.catalystChapter === ch;
                const isSame = ch === prev.coreChapter;
                const enough = isSame ? (have >= prev.mode.totalNeed) : (have >= 1);
                return `
                  <button onclick="UI.setForgeCatalyst(${ch})"
                          class="p-2 rounded-xl border-2 text-left transition flex flex-col gap-1 ${active ? 'bg-fuchsia-950/60 border-fuchsia-400 ring-2 ring-fuchsia-300' : 'bg-slate-950/85 border-slate-700 hover:border-slate-500'}">
                    <div class="flex items-center justify-between gap-1">
                      ${getBossMaterialVisualHTML(mId, 30)}
                      <span class="px-1.5 py-0.5 rounded text-[9px] font-black ${isSame ? 'bg-amber-400 text-slate-950' : 'bg-indigo-600 text-white'}">${isSame ? '✨ Thuần' : '🌀 Hỗn'}</span>
                    </div>
                    <div class="text-[11px] font-extrabold leading-tight truncate" style="color:${prof.color}">Ch.${ch} • ${prof.themeName}</div>
                    <div class="flex items-center justify-between text-[9px]">
                      <span class="text-slate-300 truncate">${mDef.name}</span>
                      <b class="${enough ? 'text-emerald-400' : 'text-rose-400'}">x${have}</b>
                    </div>
                  </button>`;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- RIGHT: LIVE 3-LAYER RECIPE PREVIEW + FORGE ACTION -->
        <div class="lg:col-span-5 flex flex-col gap-3">
          <div class="rpg-card p-3.5 border-2 ${prev.isPure ? 'border-amber-400 bg-amber-950/20' : 'border-fuchsia-400 bg-fuchsia-950/20'} flex flex-col gap-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="font-cartoon text-base font-extrabold text-amber-300">🔮 XEM TRƯỚC CÔNG THỨC RÈN (+0)</div>
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black ${prev.isPure ? 'bg-amber-400 text-slate-950' : 'bg-fuchsia-500 text-white'}">
                ${prev.isPure ? '✨ THUẦN KHIẾT (+25%)' : '🌀 HỖN NGUYÊN (2 HỆ)'}
              </span>
            </div>

            <div class="p-2 rounded-lg bg-slate-950/90 border border-slate-700 text-center">
              <div class="text-[10px] text-slate-400 font-bold">Tên vũ khí sinh ra</div>
              <div class="font-cartoon text-sm font-extrabold text-white">${prev.namePattern} <span class="text-amber-300">+0</span></div>
            </div>

            <!-- (a) Rổ 3 Vũ Khí có thể ra -->
            <div class="p-2 rounded-lg bg-slate-950/85 border border-slate-800">
              <div class="text-[11px] font-extrabold text-cyan-300 mb-1.5">🎯 Tầng 1 — Rổ 3 Vũ Khí (${prev.coreProf.bossName}):</div>
              <div class="grid grid-cols-3 gap-1.5">
                ${prev.weaponPool.map(w => `
                  <div class="p-1.5 rounded-lg bg-slate-900 border border-slate-700 flex flex-col items-center text-center">
                    ${getSlotVisualHTML({ slot: 'weapon', weaponType: w.id, subType: w.name }, prev.coreProf.color, 26)}
                    <div class="text-[10px] font-extrabold text-slate-100 mt-0.5">${w.name}</div>
                    <div class="text-[8px] text-slate-400 truncate w-full">${getCompatibleHeroesLabel(w.id)}</div>
                  </div>`).join('')}
              </div>
            </div>

            <!-- (b) Trạng thái Thuần Khiết vs Hỗn Nguyên + Thiên Hướng -->
            <div class="p-2 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1">
              <div class="text-[11px] font-extrabold text-amber-300">✦ Tầng 2 &amp; 3 — Hệ Phẩm &amp; Hiệu Ứng Ghép (Mọi độ hiếm):</div>
              <div class="text-[11px] text-indigo-200 font-bold">
                • Lõi Chính [<b style="color:${prev.coreProf.color}">${prev.coreProf.themeName}</b>${prev.isPure ? ' • Khuếch đại +25%' : ''}]: <b class="text-amber-300">${prev.coreBonus.summary}</b>
              </div>
              ${prev.isPure ? `
                <div class="text-[11px] text-emerald-300 font-bold">• ✨ Nhãn <b>[Thuần Khiết]</b>: Khuếch đại +25% Thiên Hướng Gốc &amp; +15% hiệu lực Nội Tại Đỏ!</div>
              ` : `
                <div class="text-[11px] text-fuchsia-200 font-bold">
                  • Xúc Tác [<b style="color:${prev.catProf.color}">${prev.catProf.themeName}</b> • 50%]: <b class="text-cyan-300">${prev.catBonus.summary}</b>
                </div>
              `}
            </div>

            <!-- (c) Tỷ lệ độ hiếm chính xác -->
            <div class="p-2 rounded-lg bg-slate-950/85 border border-slate-800">
              <div class="text-[11px] font-extrabold text-slate-200 mb-1">🎲 Tỷ Lệ Độ Hiếm (${prev.mode.label} — Luôn ở +0):</div>
              <div class="flex flex-wrap gap-1.5">
                ${prev.rates.map(rt => `
                  <span class="px-2 py-0.5 rounded-lg border rar-${rt.rarity} bg-slate-900 font-extrabold text-[11px]" style="color:${RARITIES[rt.rarity].color}">
                    ${rt.label}: ${rt.chance}%
                  </span>`).join('')}
              </div>
            </div>

            <!-- (d) Nội Tại Đỏ nếu trúng 1% -->
            <div class="p-2 rounded-lg ${t === 3 ? 'bg-rose-950/70 border-rose-500/75' : 'bg-slate-950/60 border-slate-700 opacity-70'} border">
              <div class="text-[11px] font-extrabold text-rose-300">
                ${prev.redPassive.icon} Nội Tại Đỏ ${t === 3 ? '(Nếu trúng 1% Đỏ)' : '(Chỉ mở ở Rèn Cấp 3 — 1% Đỏ)'}: <span class="text-amber-300">${prev.redPassive.name}</span> ${t === 3 && prev.isPure ? '<span class="text-emerald-300">[+15% Thuần Khiết]</span>' : ''}
              </div>
              <div class="text-[10px] text-slate-200 mt-0.5">${prev.redPassive.desc}</div>
            </div>

            <!-- Cost & Action Button -->
            <div class="p-2 rounded-lg bg-slate-950/90 border border-amber-500/40 text-[11px] space-y-1">
              <div class="font-extrabold text-amber-200">📦 Nguyên liệu tiêu hao:</div>
              ${prev.isPure ? `
                <div class="flex items-center justify-between">
                  <span class="flex items-center gap-1.5">${getBossMaterialVisualHTML(prev.coreMatId, 20)} <b>${prev.coreMatDef.name}</b></span>
                  <span class="font-black ${prev.coreHave >= prev.coreNeed ? 'text-emerald-400' : 'text-rose-400'}">${prev.coreHave} / ${prev.coreNeed}</span>
                </div>
              ` : `
                <div class="flex items-center justify-between">
                  <span class="flex items-center gap-1.5">${getBossMaterialVisualHTML(prev.coreMatId, 20)} <b>${prev.coreMatDef.name}</b> (Lõi)</span>
                  <span class="font-black ${prev.coreHave >= prev.coreNeed ? 'text-emerald-400' : 'text-rose-400'}">${prev.coreHave} / ${prev.coreNeed}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="flex items-center gap-1.5">${getBossMaterialVisualHTML(prev.catMatId, 20)} <b>${prev.catMatDef.name}</b> (Xúc Tác)</span>
                  <span class="font-black ${prev.catHave >= prev.catalystNeed ? 'text-emerald-400' : 'text-rose-400'}">${prev.catHave} / ${prev.catalystNeed}</span>
                </div>
              `}
              <div class="flex items-center justify-between pt-1 border-t border-slate-800">
                <span>🪙 Chi phí Vàng rèn:</span>
                <span class="font-black ${Account.gold >= prev.goldCost ? 'text-amber-300' : 'text-rose-400'}">${fmt(Account.gold)} / ${fmt(prev.goldCost)}</span>
              </div>
            </div>

            <button onclick="UI.executeBorinForge()" ${!prev.canForge ? 'disabled' : ''}
                    class="rpg-btn py-2.5 rounded-xl bg-gradient-to-r from-orange-400 via-amber-400 to-yellow-400 text-slate-950 font-cartoon text-base font-black ${!prev.canForge ? 'opacity-45 cursor-not-allowed' : ''}">
              🔥 RÈN VŨ KHÍ (+0) • 🪙 ${fmt(prev.goldCost)}
            </button>
          </div>

          ${lastIt ? `
            <div class="rpg-card p-3 border-2 rar-${lastIt.rarity} bg-slate-950/90">
              <div class="flex items-center justify-between gap-2 mb-1.5">
                <span class="text-[11px] font-black text-emerald-300">✨ VỪA RÈN THÀNH CÔNG!</span>
                <button onclick="UI.inspectLastForged()" class="rpg-btn px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black">🎒 Xem / Mặc Ngay</button>
              </div>
              <div class="flex items-center gap-2.5">
                <div class="p-1.5 rounded-xl bg-slate-900 border-2 rar-${lastIt.rarity}">${getSlotVisualHTML(lastIt, lastRar.color, 34)}</div>
                <div class="min-w-0 flex-1">
                  <div class="font-cartoon text-sm font-extrabold truncate" style="color:${lastRar.color}">${lastIt.name} +0</div>
                  <div class="text-[10px] text-slate-300 font-bold">${lastRar.name} • ATK +${LootSys.effMain(lastIt)} • Ch.${lastIt.chapter}</div>
                  ${lastIt.redPassive ? `<div class="text-[10px] text-rose-300 font-extrabold mt-0.5">${lastIt.redPassive.icon} ${lastIt.redPassive.name}!</div>` : ''}
                  ${lastRune ? `<div class="text-[10px] font-extrabold mt-0.5" style="color:${lastRune.color}">[${lastRune.icon} Khảm: ${lastRune.name}]</div>` : ''}
                </div>
              </div>
            </div>` : ''}
        </div>
      </div>`;
    if (typeof hydrateBossMaterialCanvases === 'function') {
      hydrateBossMaterialCanvases(document.getElementById('modalBody'));
    }
  },

  executeBorinForge() {
    const res = LootSys.forgeBossWeapon(this.forgeTier, this.forgeCoreCh, this.forgeCatCh);
    if (!res.ok) return this.toast(res.msg || 'Không thể rèn vũ khí!', 'text-rose-400');
    this.lastForgedItem = res.item;
    SFX.play('loot', res.item.rarity);
    if (res.item.rarity >= 5) {
      SFX.play('lvl');
      this.toast(`🌟 ĐẠI KỲ TÍCH 1% ĐỎ! Borin đã rèn ra [${res.item.name}] (+0) với Nội Tại Đỏ [${res.item.redPassive.name}]!`, 'text-rose-300');
    } else {
      this.toast(`🔥 Borin đã rèn thành công: [${RARITIES[res.item.rarity].shortName}] ${res.item.name} (+0)!`, 'text-amber-300');
    }
    this.openForgeModal();
  },

  /* ==================== SERAPHINA SANCTUARY (3 BLESSINGS + SKILL TREE RESPEC) ==================== */
  openSeraphinaModal() {
    this.openModalShell('seraphina', '✨ PHƯỚC LÀNH NỮ TU SĨ SERAPHINA (10 PHÚT) & TẨY CÂY KỸ NĂNG', 'max-w-4xl');
    const hd = Account.heroes[Account.activeHeroId];
    const spent = (typeof SkillTreeSys !== 'undefined' && hd.skillLevels) ? SkillTreeSys.getSpentPoints(hd.skillLevels) : 0;
    document.getElementById('modalBody').innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs mb-4">
        ${BLESSINGS.map(bl => {
          const active = Account.blessing && Account.blessing.id === bl.id && Account.blessing.rem > 0;
          return `
            <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 ${active ? 'border-pink-400 bg-pink-950/35' : ''}">
              <div>
                <div class="text-3xl mb-1">${bl.icon}</div>
                <div class="font-cartoon text-lg font-extrabold text-amber-300">${bl.name}</div>
                <p class="text-slate-200 mt-1">${bl.desc}</p>
              </div>
              <button onclick="UI.pickBlessing('${bl.id}')" class="rpg-btn py-2 rounded-xl ${active ? 'bg-emerald-500 text-slate-950' : 'bg-pink-400 text-slate-950'} font-extrabold">
                ${active ? '✓ Đang Kích Hoạt (Làm Mới 10p)' : '✨ Nhận Phước Lành (Miễn Phí)'}
              </button>
            </div>`;
        }).join('')}
      </div>
      <div class="rpg-card p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div>
          <div class="font-cartoon text-lg font-extrabold text-sky-300">🔄 Tẩy Cây Tiến Hóa Kỹ Năng (${getHeroDef(hd.id).name})</div>
          <p class="text-slate-300">Hoàn trả toàn bộ <b>${spent} Điểm Kỹ Năng (SP)</b> &amp; reset nhánh A/B để thử hướng tiến hóa khác.</p>
        </div>
        <button onclick="UI.respecHeroStats()" ${spent <= 0 ? 'disabled' : ''} class="rpg-btn px-4 py-2 rounded-xl bg-sky-400 text-slate-950 font-extrabold shrink-0">
          🔄 Tẩy Kỹ Năng (Miễn Phí)
        </button>
      </div>`;
  },

  pickBlessing(bid) {
    const bl = BLESSINGS.find(b => b.id === bid); if (!bl) return;
    Account.blessing = { id: bl.id, rem: bl.dur };
    Account.computeHeroStats(Account.activeHeroId);
    if (Game.p) {
      Game.p.hp = Account.heroes[Game.p.id].stats.maxHp;
      Game.p.mp = Account.heroes[Game.p.id].stats.maxMp;
      if (NetMgr.isClient()) { NetMgr.notifyClientHeal(0, true); NetMgr.syncMyProfile(); }
    }
    SFX.play('lvl'); Account.save(false);
    this.toast(`✨ Đã nhận ${bl.name} trong 10 phút!`, 'text-pink-300');
    this.openSeraphinaModal();
  },

  respecHeroStats() {
    const hd = Account.heroes[Account.activeHeroId];
    const refunded = Account.respecHeroSkills ? Account.respecHeroSkills(hd.id) : 0;
    if (refunded <= 0) return;
    if (Game.p && Game.p.id === hd.id) {
      Game.p.skillLevels = { ...hd.skillLevels };
      Game.p.skillBranches = { ...hd.skillBranches };
      Game.p.dashMaxCharges = 1;
      Game.p.dashCharges = 1;
    }
    SFX.play('lvl');
    this.toast(`🔄 Đã hoàn trả ${refunded} Điểm Kỹ Năng (SP) cho ${getHeroDef(hd.id).name}!`, 'text-sky-300');
    this.openSeraphinaModal();
  },

  /* ==================== SHADE'S BLACK MARKET (RANDOM MAP NPC) ==================== */
  openShadeModal() {
    this.openModalShell('shade', `🕶️ CHỢ ĐEN THƯƠNG NHÂN SHADE — 🪙${fmt(Account.gold)} | ✨${fmt(Account.essence)}`, 'max-w-4xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-purple-400/70">
          <div><div class="text-2xl">🎁</div><div class="font-cartoon text-lg font-extrabold text-purple-300">Rương Bí Ẩn Chợ Đen</div><p class="text-slate-300">Mở trang bị/vũ khí (+0) theo tỷ lệ Rương chuẩn (Trắng → Đỏ 0.1%, 65% đúng hệ vũ khí tướng)!</p></div>
          <button onclick="UI.buyShade('epic')" class="rpg-btn py-2 rounded-xl bg-purple-500 text-white font-extrabold">Mua — 🪙 850 Vàng</button>
        </div>
        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-amber-400/80">
          <div><div class="mb-1 flex items-center gap-1.5">${getSlotVisualHTML('amulet', '#fbbf24', 32)}${getSlotVisualHTML('ring', '#38bdf8', 28)}</div><div class="font-cartoon text-lg font-extrabold text-amber-300">Cổ Vật Bóng Đêm (Huyền Thoại+)</div><p class="text-slate-300">Đảm bảo nhận 1 Cổ Vật hoặc Nhẫn phẩm chất Huyền Thoại → Nguyên Sơ!</p></div>
          <button onclick="UI.buyShade('relic')" class="rpg-btn py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold">Mua — ✨ 180 Tinh Chất</button>
        </div>
        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-cyan-400/70">
          <div><div class="mb-1">${getGemVisualHTML('sapphire', 34)}</div><div class="font-cartoon text-lg font-extrabold text-cyan-300">Đá Cường Hóa (+120 Tinh Chất)</div><p class="text-slate-300">Đổi Vàng dư thừa lấy Tinh Chất cường hóa trang bị.</p></div>
          <button onclick="UI.buyShade('ess')" class="rpg-btn py-2 rounded-xl bg-cyan-400 text-slate-950 font-extrabold">Mua — 🪙 1.100 Vàng</button>
        </div>
        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-rose-400/70">
          <div><div class="mb-1">${getAlchemyVisualHTML('potion_hp', 36)}</div><div class="font-cartoon text-lg font-extrabold text-rose-300">Túi Bình Máu Khẩn Cấp (x4)</div><p class="text-slate-300">Bổ sung nhanh Bình Hồi Máu giữa bản đồ chiến đấu (Hiện có: ${Account.getPotionCount('potion_hp')}/99).</p></div>
          <button onclick="UI.buyShade('pot')" class="rpg-btn py-2 rounded-xl bg-rose-500 text-white font-extrabold">Mua — 🪙 280 Vàng</button>
        </div>
      </div>`;
  },

  buyShade(kind) {
    const lv = Math.max(Game.currentMap.lvMin || 3, Account.heroes[Account.activeHeroId].level);
    if (kind === 'epic') {
      if (Account.bag.length >= MAX_BAG_SIZE) return this.toast('Túi đồ đầy!', 'text-rose-400');
      if (Account.gold < 850) return this.toast('Cần 850 Vàng!', 'text-rose-400');
      Account.gold -= 850;
      const dropCh = clamp(Math.floor((Game.currentMap && Game.currentMap.id && !Game.currentMap.isHub && !Game.currentMap.isRift) ? Game.currentMap.id : 1), 1, 7);
      const it = LootSys.generateTreasureChestItem(dropCh, Account.activeHeroId);
      Account.bag.push(it); SFX.play('loot', it.rarity);
      this.toast(`Nhận được: [${RARITIES[it.rarity].name}] ${it.name} (+0)!`, 'text-purple-300', getSlotVisualHTML(it, RARITIES[it.rarity].color, 22));
    } else if (kind === 'relic') {
      if (Account.bag.length >= MAX_BAG_SIZE) return this.toast('Túi đồ đầy!', 'text-rose-400');
      if (Account.essence < 180) return this.toast('Cần 180 Tinh Chất!', 'text-rose-400');
      Account.essence -= 180;
      const it = LootSys.generate(lv, Math.random() < 0.5 ? 'amulet' : 'ring', 4, 120);
      Account.bag.push(it); SFX.play('loot', it.rarity);
      this.toast(`Nhận Cổ Vật: [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-amber-300', getSlotVisualHTML(it, RARITIES[it.rarity].color, 22));
    } else if (kind === 'ess') {
      if (Account.gold < 1100) return this.toast('Cần 1.100 Vàng!', 'text-rose-400');
      Account.gold -= 1100; Account.essence += 120; SFX.play('equip');
      this.toast('Đã mua +120 Tinh Chất!', 'text-cyan-300', getGemVisualHTML('sapphire', 22));
    } else if (kind === 'pot') {
      if (Account.gold < 280) return this.toast('Cần 280 Vàng!', 'text-rose-400');
      Account.gold -= 280; Account.addPotion('potion_hp', 4, 99); SFX.play('equip');
      this.toast('Đã mua +4 Bình Hồi Máu!', 'text-emerald-300', getAlchemyVisualHTML('potion_hp', 22));
    }
    Account.save(false); this.openShadeModal();
  },

  /* ==================== DEVIL'S BARGAIN SHRINE MODAL (EVENT 5) ==================== */
  openDevilPactModal() {
    this.openModalShell('devil', '😈 ĐỀN GIAO KÈO ÁC QUỶ — ĐÁNH ĐỔI LỜI NGUYỀN (3 PHÚT)', 'max-w-4xl');
    document.getElementById('modalBody').innerHTML = `
      <p class="text-xs text-rose-200 font-bold mb-3">Chọn 1 trong 3 Khế Ước Hắc Ám dưới đây để nhận sức mạnh cực đại trong <b>3 phút (180 giây)</b>, hoặc bỏ qua nếu không dám đánh cược!</p>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        ${DEVIL_PACTS.map(dp => `
          <div class="rpg-card p-3.5 border-rose-600/80 bg-gradient-to-b from-rose-950/75 to-slate-950 flex flex-col justify-between gap-3">
            <div>
              <div class="text-3xl mb-1">${dp.icon}</div>
              <div class="font-cartoon text-lg font-extrabold text-rose-300">${dp.name}</div>
              <div class="mt-2 p-2 rounded-lg bg-red-950/90 border border-red-700 text-rose-300 font-extrabold">☠️ Lời nguyền: ${dp.curse}</div>
              <div class="mt-1.5 p-2 rounded-lg bg-amber-950/80 border border-amber-500 text-amber-300 font-extrabold">✨ Phần thưởng: ${dp.reward}</div>
            </div>
            <button onclick="UI.acceptDevilPact('${dp.id}')" class="rpg-btn py-2 rounded-xl bg-gradient-to-r from-rose-600 to-red-700 text-white font-extrabold">
              🩸 Ký Khế Ước (3 Phút)
            </button>
          </div>`).join('')}
      </div>`;
  },

  acceptDevilPact(pid) {
    const dp = DEVIL_PACTS.find(x => x.id === pid); if (!dp) return;
    Account.devilPact = { id: dp.id, rem: dp.dur };
    if (Game.devilShrine) Game.devilShrine.used = true;
    Account.computeHeroStats(Account.activeHeroId);
    if (Game.p && Game.p.hp > Account.heroes[Game.p.id].stats.maxHp) Game.p.hp = Account.heroes[Game.p.id].stats.maxHp;
    SFX.play('curse');
    this.closeModal();
    this.toast(`😈 ĐÃ KÝ ${dp.name.toUpperCase()}! ${dp.reward}`, 'text-rose-400');
  },

  /* ==================== STORY QUESTS, DAILY RESIN & RESCUED LORE MODAL ==================== */
  openQuestModal() {
    Account.syncResin(Date.now());
    this.openModalShell('quest', '📜 CỐT TRUYỆN 7 CHƯƠNG, THƯỞNG NHỰA NGÀY & MẢNH KÝ ỨC', 'max-w-4xl');
    const lores = Object.entries(Account.rescuedLore);
    const canDaily = Account.canClaimDailyResin();
    document.getElementById('modalBody').innerHTML = `
      <div class="rpg-card p-3 mb-3 border-sky-400/60 bg-sky-950/35 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <div class="font-cartoon text-base font-extrabold text-sky-300">🌙 Thưởng Nhựa Cô Đặc Hàng Ngày & Kho Nhựa</div>
          <div class="text-slate-300">Nhựa hiện có: <b class="text-sky-200">${Account.resin}/${RESIN_MAX}</b> ${Account.resin < RESIN_MAX ? `(⏳ Hồi +1 sau ${Account.formatResinCountdown()})` : '(✅ Đầy)'} • Nhựa Cô Đặc: <b class="text-amber-300">x${Account.condensedResin || 0}</b> (+40 Nhựa/viên)</div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button onclick="UI.claimDailyResinBtn('quest')" ${!canDaily ? 'disabled' : ''} class="rpg-btn px-3 py-1.5 rounded-xl font-extrabold ${canDaily ? 'bg-gradient-to-b from-sky-300 to-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400 cursor-not-allowed'}">
            ${canDaily ? '🎁 Nhận +1 Nhựa Cô Đặc (Ngày)' : '✓ Đã nhận hôm nay'}
          </button>
          ${(Account.condensedResin || 0) > 0 ? `<button onclick="UI.useCondensedResinBtn('quest')" class="rpg-btn px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-extrabold">🧪 Dùng +40 Nhựa</button>` : ''}
        </div>
      </div>
      <div class="space-y-2.5 text-xs mb-4">
        ${(() => {
          if (typeof STORY_CH1 === 'undefined' || !Account.getCh1Step) return '';
          const step = Account.getCh1Step();
          const stDef = STORY_CH1.getStepDef(step);
          const found = (Account.storyProgress && Account.storyProgress.foundProps) || {};
          const clueCnt = Account.getClueCount ? Account.getClueCount() : 0;
          const pz = (Account.storyProgress && Account.storyProgress.puzzles) || {};
          const pzCnt = (pz.townInterrogationSolved ? 1 : 0) + (pz.forestRunesSolved ? 1 : 0);
          return `
            <div class="rpg-card p-3 border-amber-400/75 bg-amber-950/25">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span class="font-cartoon text-sm font-extrabold text-amber-300">📖 ${STORY_CH1.chapterTitle || 'CHƯƠNG I: NGỌN ĐUỐC SẤM TRUYỀN'}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${step >= 7 ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'}">
                  ${step >= 7 ? '✓ Hoàn tất Ch.I' : `Bước ${step + 1}/7`}
                </span>
              </div>
              <div class="font-extrabold text-slate-100">${stDef.title}</div>
              <div class="text-[11px] text-slate-300 mt-0.5">${stDef.hint}</div>
              <div class="flex flex-wrap gap-2 mt-1.5 text-[10px] font-extrabold text-sky-200">
                <span>🔍 Manh mối: ${clueCnt}/3</span>
                <span>🧩 Giải đố: ${pzCnt}/2</span>
              </div>
              <div class="flex flex-wrap gap-1.5 mt-2">
                ${STORY_CH1.loreProps.map(lp => `
                  <span class="px-2 py-0.5 rounded-lg border text-[10px] font-extrabold ${found[lp.id] ? 'bg-emerald-950/80 border-emerald-400 text-emerald-200' : 'bg-slate-950/80 border-slate-700 text-slate-400'}">
                    ${found[lp.id] ? '✓' : '○'} ${lp.icon} ${lp.name}
                  </span>`).join('')}
              </div>
            </div>`;
        })()}
        ${STORY_QUESTS.map(q => {
          const done = Account.isStoryQuestComplete(q), claimed = !!Account.storyClaimed[q.id];
          return `
            <div class="rpg-card p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${claimed ? 'opacity-60' : done ? 'border-amber-400' : ''}">
              <div class="flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-cartoon text-base font-extrabold ${claimed ? 'text-slate-400 line-through' : 'text-amber-300'}">${q.title}</span>
                  <span class="font-extrabold ${done ? 'text-emerald-400' : 'text-sky-300'}">${claimed ? '✓ Hoàn thành' : done ? '★ Đã Hạ Boss!' : 'Chưa hạ Boss'}</span>
                </div>
                <p class="text-slate-300 mt-0.5">${q.desc}</p>
                <div class="text-[11px] font-extrabold text-amber-200 mt-1">🎁 Phần thưởng: ${q.rewardText}</div>
              </div>
              <button onclick="UI.claimStoryBtn('${q.id}')" ${!done || claimed ? 'disabled' : ''}
                      class="rpg-btn px-4 py-2 rounded-xl shrink-0 font-extrabold ${claimed ? 'bg-slate-700 text-slate-400' : done ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">
                ${claimed ? '✓ Đã Nhận' : done ? '🎁 Nhận Thưởng' : 'Đang Làm'}
              </button>
            </div>`;
        }).join('')}
      </div>
      ${lores.length ? `
        <div class="rpg-card p-3 text-xs">
          <div class="font-cartoon text-base font-extrabold text-yellow-300 mb-1.5">🗝️ Mảnh Cốt Truyện Ẩn (Từ Kỵ Sĩ Lạc Lối)</div>
          <div class="space-y-1.5 text-slate-200">${lores.map(([mid, txt]) => `<div><b class="text-amber-300">${getMapDef(Number(mid)).name}:</b> "${txt}"</div>`).join('')}</div>
        </div>` : ''}`;
  },

  claimStoryBtn(qid) { if (Account.claimStoryQuest(qid)) this.openQuestModal(); },

  /* ==================== 9-MAP WAYSTONE ATLAS (4 DOMAIN PORTALS INSIDE EACH CHAPTER MAZE) ==================== */
  openMapModal() {
    Account.syncResin(Date.now());
    this.openModalShell('map', '🗺️ BÀN ĐÁ DỊCH CHUYỂN — 7 CHƯƠNG, VÔ TẬN & WORLD TIER', 'max-w-6xl');
    const coopClientBanner = NetMgr.isClient()
      ? `<div class="rpg-card p-2.5 mb-3 bg-cyan-950/60 border-cyan-400/70 text-xs font-extrabold text-cyan-200">🌐 Bạn đang ở chế độ Co-op (Thành viên) — Chủ phòng điều khiển dịch chuyển cả đội. Khi dọn xong Bí Cảnh trong Mê Cung, mỗi người tự mở Rương 20 Nhựa cá nhân!</div>`
      : '';
    const resinBar = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#372d52]">
        <div class="text-xs font-extrabold text-purple-200">
          🌀 <b>28 Bí Cảnh Thánh Di Vật</b> đã đặt trực tiếp thành <b>4 Cổng Bí Cảnh</b> bên trong Mê Cung từng Chương (I–VII)
        </div>
        <div class="flex items-center gap-2 text-xs font-extrabold">
          <span class="px-2.5 py-1 rounded-lg bg-slate-950 border border-sky-500/50 text-sky-300">
            🌙 Nhựa: <b class="text-white">${Account.resin}/${RESIN_MAX}</b>
            <span class="text-[10px] text-cyan-300 ml-1">${Account.resin < RESIN_MAX ? `(Hồi +1 sau ${Account.formatResinCountdown()})` : '(Đầy)'}</span>
          </span>
        </div>
      </div>`;

    document.getElementById('modalBody').innerHTML = `
      ${coopClientBanner}
      ${resinBar}
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-8 rpg-card p-3 space-y-2 text-xs">
          <h3 class="font-cartoon text-lg text-sky-300 font-extrabold">1 Thánh Địa An Toàn + 7 Chương Chiến Đấu + Hầm Ngục Vô Tận</h3>
          ${MAPS.map(m => {
            const unl = Account.isMapUnlocked(m.id);
            const cur = Game.currentMap && !Game.currentMap.isDomain && Game.currentMap.id === m.id;
            const prev = m.id > 1 ? getMapDef(m.id - 1) : null;
            const bCd = (!m.isHub && !m.isRift && typeof Game.getBossCooldownSec === 'function') ? Math.ceil(Game.getBossCooldownSec(m.id)) : 0;
            const bCdStr = bCd > 0 ? ` • ⏳ Boss ${String(Math.floor(bCd / 60)).padStart(2, '0')}:${String(bCd % 60).padStart(2, '0')}` : '';
            const mbCd = (m.id === 1 && typeof Game.getMiniBossCooldownSec === 'function') ? Math.ceil(Game.getMiniBossCooldownSec('goblin_warlord')) : 0;
            const hyCd = (m.id === 2 && typeof Game.getMiniBossCooldownSec === 'function') ? Math.ceil(Game.getMiniBossCooldownSec('swamp_hydra')) : 0;
            const scCd = (m.id === 2 && typeof Game.getMiniBossCooldownSec === 'function') ? Math.ceil(Game.getMiniBossCooldownSec('swamp_scorpion_boss')) : 0;
            const fmtT = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
            const mbStr = m.id === 1
              ? ' • 🗺️ 3 Tầng: Thủ Lĩnh Chiến Trống • Mẫu Thể Slime Tím • Vua Slime'
              : m.id === 2
                ? ` • 🐍 ${hyCd > 0 ? fmtT(hyCd) : 'Sẵn sàng'} / 🦂 ${scCd > 0 ? fmtT(scCd) : 'Sẵn sàng'}`
                : '';
            const chDoms = (!m.isHub && !m.isRift && typeof getChapterDomains === 'function') ? getChapterDomains(m.id) : [];
            const domHint = chDoms.length
              ? `<div class="text-[10px] text-sky-300/90 mt-0.5 truncate">🌀 4 Bộ Thánh Di Vật trong Mê Cung: ${chDoms.map(d => `${d.icon} ${d.setName}`).join(' • ')}</div>`
              : '';
            const chFloors = (!m.isHub && !m.isRift && typeof getChapterFloors === 'function' && getChapterFloorCount(m.id) > 1) ? getChapterFloors(m.id) : [];
            const maxUnlFloor = (Account.getChapterMaxFloor ? Account.getChapterMaxFloor(m.id) : 1);
            const curFlActive = cur ? (Game.currentFloor || 1) : 0;
            const floorPickerHtml = (chFloors.length > 1 && unl)
              ? `<div class="flex flex-wrap items-center gap-1.5 mt-1.5 pt-1.5 border-t border-slate-800/80">
                  <span class="text-[10px] font-extrabold text-amber-300/90">Chọn Tầng:</span>
                  ${chFloors.map(f => {
                    const flUnl = f.floor <= maxUnlFloor;
                    const isHere = curFlActive === f.floor;
                    return `<button onclick="UI.waystoneGo(${m.id}, ${f.floor})" ${(!flUnl && !NetMgr.isClient()) ? 'disabled' : ''}
                      class="rpg-btn px-2 py-0.5 rounded-md text-[10px] font-extrabold ${isHere ? 'bg-amber-400 text-slate-950' : flUnl ? 'bg-slate-800 hover:bg-sky-500 hover:text-slate-950 text-sky-200 border border-sky-500/40' : 'bg-slate-900 text-slate-500 cursor-not-allowed border border-slate-800'}">
                      ${flUnl ? '' : '🔒 '}Tầng ${f.floor}: ${f.shortName}${isHere ? ' ✓' : ''}
                    </button>`;
                  }).join('')}
                </div>`
              : '';
            return `
              <div class="p-2.5 rounded-xl border ${cur ? 'border-amber-400 bg-slate-950/90' : !unl ? 'border-slate-900 bg-slate-950/45 opacity-55 grayscale-[40%]' : 'border-slate-800 bg-slate-950/85'}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="relative shrink-0">
                      ${m.bossSprite && SpriteMgr.hasAsset('bosses', m.bossSprite) ? `<img src="assets/bosses/${m.bossSprite}.png?v=2" class="w-11 h-11 object-contain rounded-lg bg-slate-900 p-0.5 pixel-art boss-pixel-art">` : `<div class="w-11 h-11 rounded-lg bg-slate-900 flex items-center justify-center text-xl">${m.icon}</div>`}
                      ${!unl ? `<span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-rose-950 border border-rose-500 flex items-center justify-center text-[11px]">🔒</span>` : ''}
                    </div>
                    <div class="min-w-0">
                      <div class="font-extrabold truncate" style="color:${unl ? m.accent : '#94a3b8'}">
                        ${!unl ? '🔒 ' : ''}${m.chapter} — ${m.name} ${cur ? (chFloors.length > 1 ? `(TẦNG ${curFlActive}/${chFloors.length})` : '(ĐANG Ở ĐÂY)') : ''}
                      </div>
                      <div class="text-[11px] text-slate-400 truncate">
                        ${m.isHub ? 'An toàn • 4 NPC, Bàn Luyện Kim & Bàn Đá Dịch Chuyển' : m.isRift ? `Diệt sạch 100% quái + Vượt Sự Kiện Bất Ngờ + Hạ Hộ Vệ • Kỷ lục: Tầng ${Account.maxRiftFloor || 0}` : `Lv ${m.lvMin}–${m.lvMax} • Boss (20p/lần): ${m.bossName} ${Account.defeatedBossMaps[m.id] ? '✓' : ''}${bCdStr}${mbStr}`}
                      </div>
                      ${domHint}
                      ${!unl && prev ? `<div class="text-[10px] text-rose-400 font-extrabold">🔒 Hạ gục ${prev.bossName} để mở khóa</div>` : ''}
                    </div>
                  </div>
                  <button onclick="UI.waystoneGo(${m.id}, 1)" ${(!unl && !NetMgr.isClient()) ? 'disabled' : ''} class="rpg-btn px-3 py-1.5 rounded-lg ${!unl ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : cur ? 'bg-amber-400 text-slate-950' : 'bg-sky-500 text-slate-950'} font-extrabold shrink-0">
                    ${unl ? (chFloors.length > 1 ? '🌀 Vào Tầng 1' : '🌀 Dịch Chuyển') : NetMgr.isClient() ? '🔒 Đề Xuất' : '🔒 Khóa'}
                  </button>
                </div>
                ${floorPickerHtml}
              </div>`;
          }).join('')}
        </div>

        <div class="lg:col-span-4 rpg-card p-3">
          <h3 class="font-cartoon text-lg text-purple-300 font-extrabold mb-1">World Tier (1–10)</h3>
          <p class="text-xs text-slate-300 mb-3">Hạ gục <b>Chúa Tể Hư Không (Chương VII)</b> để mở Cấp Thế Giới tiếp theo.</p>
          <div class="grid grid-cols-2 gap-2 text-xs">
            ${Array.from({ length: 10 }, (_, i) => i + 1).map(w => `
              <button onclick="UI.setWT(${w})" ${w > Account.maxWorldTier ? 'disabled' : ''}
                      class="rpg-btn py-2 rounded-xl font-extrabold ${w === Account.worldTier ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}">
                WT ${w} ${w > Account.maxWorldTier ? '🔒' : w === Account.worldTier ? '✓' : ''}
              </button>`).join('')}
          </div>
        </div>
      </div>`;
  },

  openDomainConfirmModal(portal) {
    if (!portal) return;
    Account.syncResin(Date.now());
    const dom = getDomainDef(portal.domainId);
    if (!dom) return;
    const hasEnoughResin = Account.resin >= DOMAIN_RESIN_COST;
    const isClient = typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient();
    const px = Math.round(portal.x || 0), py = Math.round(portal.y || 0);
    this.openModalShell('domain_confirm', `🌀 CỔNG BÍ CẢNH — ${dom.name.toUpperCase()}`, 'max-w-xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="rpg-card p-3.5 border-2 border-purple-500/60 bg-slate-950/90 space-y-2">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="font-cartoon text-lg font-extrabold" style="color:${dom.color}">${dom.icon} ${dom.name}</div>
              <div class="text-xs font-extrabold text-amber-200 mt-0.5">
                Bộ Thánh Di Vật: <span style="color:${dom.color}">${dom.setName}</span> (Chương ${dom.chapter})
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-slate-900 border border-sky-500/50 text-sky-300 font-black shrink-0">
              🌙 ${Account.resin} / ${RESIN_MAX} (Tốn ${DOMAIN_RESIN_COST})
            </span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1 text-[11px]">
            <div class="text-emerald-300"><b>• Bộ 2 món:</b> ${dom.b2}</div>
            <div class="text-amber-300"><b>• Bộ 4 món:</b> ${dom.b4}</div>
          </div>
          <div>
            <div class="text-[11px] text-slate-300 font-bold mb-1">Tỷ lệ phẩm chất Rương Thưởng (+0, rơi 2–3 món):</div>
            <div class="flex flex-wrap gap-1 text-[10px] font-black">
              <span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">Trắng 40%</span>
              <span class="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300">Xanh lá 30%</span>
              <span class="px-1.5 py-0.5 rounded bg-sky-950 text-sky-300">Xanh dương 20%</span>
              <span class="px-1.5 py-0.5 rounded bg-purple-950 text-purple-300">Tím 7%</span>
              <span class="px-1.5 py-0.5 rounded bg-amber-950 text-amber-300">Vàng 2%</span>
              <span class="px-1.5 py-0.5 rounded bg-rose-950 text-rose-300">Đỏ 1%</span>
            </div>
          </div>
          ${!hasEnoughResin ? `<div class="p-2 rounded-lg bg-rose-950/70 border border-rose-500/70 text-rose-200 font-bold">⚠️ Hiện có ${Account.resin}/${RESIN_MAX} Nhựa (&lt; ${DOMAIN_RESIN_COST}). Bạn vẫn có thể vào đánh thử nhưng cần ${DOMAIN_RESIN_COST} Nhựa để mở Rương Thưởng!</div>` : ''}
          ${isClient ? `<div class="p-2 rounded-lg bg-cyan-950/70 border border-cyan-400/60 text-cyan-200 font-bold">🌐 Chủ phòng xác nhận vào cổng sẽ đưa cả đội cùng tiến vào Bí Cảnh!</div>` : ''}
        </div>
        <div class="flex items-center justify-end gap-2">
          <button onclick="UI.closeModal()" class="rpg-btn px-4 py-2.5 rounded-xl bg-slate-700 text-slate-100 font-extrabold">Đóng</button>
          <button onclick="UI.confirmEnterMazeDomain('${dom.id}', ${px}, ${py})"
                  class="rpg-btn px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950 font-extrabold">
            ${isClient ? '📨 Đề Xuất Chủ Phòng Vào' : '⚔️ Bước Vào Bí Cảnh'}
          </button>
        </div>
      </div>`;
  },

  confirmEnterMazeDomain(domainId, px = 0, py = 0) {
    this.closeModal();
    Game.enterArtifactDomain(domainId, false, null, { x: px, y: py });
  },

  useCondensedResinBtn(source = 'quest') {
    const res = Account.useCondensedResin();
    if (!res.ok) return this.toast(res.msg, 'text-rose-400');
    SFX.play('lvl');
    this.toast(`🌙 Đã dùng 1 Nhựa Cô Đặc! +${res.gained} Nhựa (Hiện có ${res.resin}/${RESIN_MAX}).`, 'text-sky-300');
    if (source === 'reward') this.openDomainRewardModal();
    else this.openQuestModal();
  },

  claimDailyResinBtn(source = 'quest') {
    const res = Account.claimDailyResin();
    if (!res.ok) return this.toast(res.msg, 'text-amber-300');
    SFX.play('lvl');
    this.toast(`🎁 Đã nhận Thưởng Ngày: +1 Nhựa Cô Đặc (+40 Nhựa)! (Đang có x${res.condensedResin})`, 'text-emerald-300');
    if (source === 'reward') this.openDomainRewardModal();
    else this.openQuestModal();
  },

  openDomainRewardModal() {
    Account.syncResin(Date.now());
    const ds = Game.domainState;
    if (!ds) return;
    const dom = getDomainDef(ds.domainId);
    const hasResin = Account.resin >= DOMAIN_RESIN_COST;
    this.openModalShell('domain_reward', `🌳 CÂY CỔ THỤ THƯỞNG — ${ds.name.toUpperCase()}`, 'max-w-3xl');

    const dropsHTML = (ds.claimed && Array.isArray(ds.lastDrops))
      ? `<div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 my-3">
          ${ds.lastDrops.map(it => {
            const rar = RARITIES[it.rarity] || RARITIES[0];
            return `
              <div class="p-2.5 rounded-xl bg-slate-950/90 border-2 rar-${it.rarity} flex flex-col gap-1">
                <div class="flex items-center gap-2">
                  ${getSlotVisualHTML(it, rar.color, 30)}
                  <div class="min-w-0">
                    <div class="font-extrabold text-xs truncate" style="color:${rar.color}">${it.name} +0</div>
                    <div class="text-[10px] text-slate-400">${rar.shortName} • ${it.subType}</div>
                  </div>
                </div>
                <div class="text-xs font-extrabold text-amber-300 mt-1">★ ${it.mainStat.label}: +${LootSys.effMain(it)}${it.mainStat.sfx}</div>
                <div class="text-[10px] text-slate-300 space-y-0.5">
                  ${(it.substats || []).map(s => `<div>• +${s.val}${s.sfx} ${s.label}</div>`).join('')}
                </div>
              </div>`;
          }).join('')}
        </div>`
      : '';

    document.getElementById('modalBody').innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="rpg-card p-3 flex flex-wrap items-center justify-between gap-2 border-purple-500/50">
          <div>
            <div class="font-cartoon text-lg font-extrabold" style="color:${dom.color}">${dom.icon} Bộ Thánh Di Vật: ${dom.setName}</div>
            <div class="text-emerald-300"><b>(2 món):</b> ${dom.b2}</div>
            <div class="text-amber-300"><b>(4 món):</b> ${dom.b4}</div>
          </div>
          <div class="text-right">
            <div class="text-sm font-black ${hasResin ? 'text-sky-300' : 'text-rose-400'}">🌙 Nhựa: ${Account.resin} / ${RESIN_MAX}</div>
            <div class="text-[10px] text-cyan-300">${Account.resin < RESIN_MAX ? `⏳ Hồi +1 sau ${Account.formatResinCountdown()}` : '✅ Đã hồi đầy'}</div>
            ${(Account.condensedResin || 0) > 0 ? `<button onclick="UI.useCondensedResinBtn('reward')" class="rpg-btn mt-1 px-2.5 py-1 rounded-lg bg-sky-400 text-slate-950 text-[11px] font-extrabold">🧪 Dùng Nhựa Cô Đặc (+40) • x${Account.condensedResin}</button>` : ''}
          </div>
        </div>

        ${!ds.claimed ? `
          <div class="rpg-card p-4 text-center space-y-3 border-amber-400/60 bg-slate-950/90">
            <div class="text-3xl">🌳</div>
            <div class="font-cartoon text-base font-extrabold text-amber-300">Cây Cổ Thụ Thánh Di Vật đã kết trái!</div>
            <p class="text-slate-300">Tiêu hao <b>${DOMAIN_RESIN_COST} Nhựa</b> để nhận ngay <b>2–3 Thánh Di Vật (+0)</b> thuộc bộ <b style="color:${dom.color}">${dom.setName}</b> (Trắng 40% • Xanh lá 30% • Xanh dương 20% • Tím 7% • Vàng 2% • Đỏ 1%).</p>
            ${!hasResin ? `<div class="p-2 rounded-lg bg-rose-950/75 border border-rose-500 text-rose-200 font-extrabold">🔒 Thiếu Nhựa! Cần ${DOMAIN_RESIN_COST} Nhựa (Hiện có ${Account.resin}/${RESIN_MAX}). Hãy chờ hồi (6 phút/+1) hoặc dùng Nhựa Cô Đặc (+40)!</div>` : ''}
            <button onclick="UI.claimDomainRewardBtn()" ${!hasResin ? 'disabled' : ''}
                    class="rpg-btn px-6 py-3 rounded-xl font-cartoon text-base font-extrabold ${hasResin ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400 text-slate-950' : 'bg-slate-800 text-slate-500 cursor-not-allowed'}">
              ${hasResin ? `🌳 Mở Rương Thưởng (-${DOMAIN_RESIN_COST} Nhựa)` : `🔒 Thiếu Nhựa (${Account.resin}/${DOMAIN_RESIN_COST})`}
            </button>
          </div>
        ` : `
          <div class="rpg-card p-3 border-emerald-400/70 bg-emerald-950/20">
            <div class="font-cartoon text-base font-extrabold text-emerald-300">✨ ĐÃ NHẬN ${(ds.lastDrops || []).length} THÁNH DI VẬT (+0) VÀO TÚI ĐỒ!</div>
            ${dropsHTML}
          </div>
        `}

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button onclick="UI.replayDomainBtn()" class="rpg-btn flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-purple-400 to-fuchsia-400 text-slate-950 font-extrabold">
            🔁 Đánh Lại Ngay
          </button>
          <button onclick="UI.openInventory()" class="rpg-btn py-2.5 px-3 rounded-xl bg-amber-400 text-slate-950 font-extrabold">
            🎒 Mở Kho Đồ
          </button>
          <button onclick="UI.exitDomainToMazeBtn()" class="rpg-btn py-2.5 px-3 rounded-xl bg-sky-500 text-slate-950 font-extrabold">
            🚪 Bước Ra Cổng (Về Mê Cung)
          </button>
        </div>
      </div>`;
  },

  claimDomainRewardBtn() {
    const res = Game.claimDomainReward();
    if (!res.ok) return this.toast(res.msg || 'Không thể mở rương thưởng!', 'text-rose-400');
    const summary = res.items.map(it => `[${RARITIES[it.rarity].shortName}] ${it.name}`).join(', ');
    this.toast(`🌳 Nhận ${res.items.length} Thánh Di Vật (+0): ${summary}!`, 'text-amber-300');
    this.openDomainRewardModal();
  },

  replayDomainBtn() {
    const domId = Game.domainState ? Game.domainState.domainId : null;
    if (!domId) return;
    if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient()) {
      this.toast('🌐 Chỉ Chủ phòng mới có thể khởi động lại Bí Cảnh cho cả đội!', 'text-cyan-300');
      return;
    }
    this.closeModal();
    Game.enterArtifactDomain(domId);
  },

  exitDomainToMazeBtn() {
    if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient()) {
      this.toast('🌐 Chỉ Chủ phòng mới có thể đưa cả đội bước ra Cổng về Mê Cung!', 'text-cyan-300');
      return;
    }
    this.closeModal();
    if (Game.exitDomainToMaze) Game.exitDomainToMaze();
    else Game.teleportToMap(0);
  },

  updateDomainActionBar() {
    const bar = document.getElementById('domainActionBar');
    if (!bar) return;
    const show = !!(
      typeof Game !== 'undefined' &&
      Game.state === 'PLAYING' &&
      Game.currentMap && Game.currentMap.isDomain &&
      Game.domainState && Game.domainState.claimed
    );
    bar.classList.toggle('hidden', !show);
  },

  waystoneGo(mapId, floor = 1) {
    if (!NetMgr.isClient() && !Account.isMapUnlocked(mapId)) {
      const mDef = getMapDef(mapId), prev = mapId > 1 ? getMapDef(mapId - 1) : null;
      this.toast(`🔒 Hạ gục ${prev ? prev.bossName : 'Boss trước'} để mở khóa ${mDef ? mDef.name : 'Chương này'}!`, 'text-rose-400');
      return;
    }
    const maxUnlFloor = (Account.getChapterMaxFloor ? Account.getChapterMaxFloor(mapId) : 1);
    const reqFloor = Math.max(1, Math.floor(Number(floor) || 1));
    if (!NetMgr.isClient() && reqFloor > maxUnlFloor) {
      this.toast(`🔒 Vượt qua Tầng ${reqFloor - 1} để mở khóa dịch chuyển trực tiếp tới Tầng ${reqFloor}!`, 'text-amber-300');
      return;
    }
    this.closeModal();
    if (Game.state === 'PLAYING') {
      if (Game.enterChapter) Game.enterChapter(mapId, false, null, reqFloor);
      else Game.teleportToMap(mapId, false, null, reqFloor);
    } else {
      Account.currentMapId = mapId;
      Game.pendingMapFloor = reqFloor;
      Game.enterBattle(Account.activeHeroId);
    }
  },

  setWT(w) { Account.worldTier = w; Game.enemies = []; Game.activeBoss = null; this.toast(`🌌 Chuyển sang World Tier ${w}!`, 'text-purple-300'); this.openMapModal(); },

  openGuideSettingsModal() {
    this.openModalShell('guide', '📖 HƯỚNG DẪN CHƠI & CÀI ĐẶT HỆ THỐNG', 'max-w-4xl');
    const curQ = (Account.getQualityCaps ? Account.getQualityCaps().id : 'high');
    const curFps = (Account.getFpsLimit ? Account.getFpsLimit() : 'auto');
    const s = Account.settings || { sfxVol: 1.0, bgmVol: 0.8, showFps: true, screenShake: true, autoLowPerf: true, quality: curQ, fpsLimit: curFps };
    const autoLowPerfOn = Account.isAutoLowPerfEnabled ? Account.isAutoLowPerfEnabled() : (s.autoLowPerf !== false);
    const sfxPct = Math.round((s.sfxVol ?? 1) * 100);
    const bgmPct = Math.round((s.bgmVol ?? 0.8) * 100);
    const qDesc = curQ === 'low'
      ? 'DPR ≤ 1.0 • Tắt thời tiết • Hạt ≤ 30 • Hit-VFX ≤ 8 • Số ST ≤ 16 (Tối ưu hiệu năng cao nhất)'
      : curQ === 'medium'
        ? 'DPR ≤ 1.35 • 50% hạt thời tiết • Hạt ≤ 65 • Hit-VFX ≤ 10 • Số ST ≤ 24 (Mặc định Mobile)'
        : 'DPR ≤ 1.75 • Đầy đủ thời tiết • Hạt ≤ 120 • Hit-VFX ≤ 12 • Số ST ≤ 36 (Mặc định PC)';
    document.getElementById('modalBody').innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <!-- Left: Visual Keycaps Controls & New Player 3-Step Guide -->
        <div class="space-y-3">
          <div class="rpg-card p-3.5">
            <div class="font-cartoon text-lg font-extrabold text-amber-300 mb-2.5">⌨️ Bảng Phím Điều Khiển Nhanh</div>
            <div class="space-y-2 text-slate-200">
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1"><span class="keycap">W</span><span class="keycap">A</span><span class="keycap">S</span><span class="keycap">D</span></span>
                <span class="font-bold">Di chuyển nhân vật</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1"><span class="keycap">Chuột Trái</span><span class="text-slate-400">/</span><span class="keycap">J</span></span>
                <span class="font-bold">Đánh thường (+4 Mana)</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="keycap">SPACE</span>
                <span class="font-bold">Lướt né (Bất tử tạm thời)</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1"><span class="keycap">Q</span><span class="keycap">E</span><span class="keycap">R</span></span>
                <span class="font-bold">3 Kỹ năng (Tiêu hao Mana)</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="keycap">F</span>
                <span class="font-bold">Nói chuyện NPC / Vào Cổng / Giữ cứu đồng đội</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1"><span class="keycap">I</span><span class="keycap">K</span><span class="keycap">V</span><span class="keycap">M</span></span>
                <span class="font-bold">Kho đồ • Cây Kỹ Năng • Sổ Quái • Bản đồ</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="flex items-center gap-1"><span class="keycap">Enter</span><span class="keycap">T</span><span class="keycap">ESC</span></span>
                <span class="font-bold">Chat Co-op • Ping nhanh • Tạm dừng</span>
              </div>
            </div>
          </div>

          <div class="rpg-card p-3.5 border-amber-400/50 bg-amber-950/20">
            <div class="font-cartoon text-base font-extrabold text-amber-300 mb-1.5">🧭 Lộ Trình 3 Bước Cho Tân Thủ</div>
            <ol class="list-decimal list-inside space-y-1 text-slate-200 leading-relaxed">
              <li>Tại <b>Thánh Địa Aetheria</b>, chạy tới <b>Học Giả Eldrin</b> bấm <b>[F]</b> nhận nhiệm vụ cốt truyện.</li>
              <li>Ra <b>Bàn Đá Dịch Chuyển</b> ở trung tâm (hoặc bấm <b>[M]</b>) chọn <b>Chương I: Thảo Nguyên Bình Minh</b>.</li>
              <li>Săn quái luyện cấp và hạ <b>Boss Vua Slime Hoàng Kim</b> để nhặt trang bị Sử Thi+ &amp; mở khóa <b>Chương II</b>!</li>
            </ol>
          </div>
        </div>

        <!-- Right: Audio, Graphics & Save Management -->
        <div class="space-y-3">
          <div class="rpg-card p-3.5 space-y-3">
            <div class="font-cartoon text-lg font-extrabold text-sky-300">🔊 Âm Thanh &amp; Đồ Họa</div>
            <div>
              <div class="flex justify-between font-extrabold mb-1">
                <span>🔊 Âm lượng Hiệu ứng (SFX)</span>
                <span id="setSfxVal" class="text-amber-300">${sfxPct}%</span>
              </div>
              <input type="range" min="0" max="100" value="${sfxPct}" oninput="UI.setAudioSetting('sfx', this.value)"
                     class="w-full accent-amber-400 cursor-pointer">
            </div>
            <div>
              <div class="flex justify-between font-extrabold mb-1">
                <span>🎵 Âm lượng Nhạc nền (BGM)</span>
                <span id="setBgmVal" class="text-cyan-300">${bgmPct}%</span>
              </div>
              <input type="range" min="0" max="100" value="${bgmPct}" oninput="UI.setAudioSetting('bgm', this.value)"
                     class="w-full accent-cyan-400 cursor-pointer">
            </div>
            <div class="flex items-center justify-between pt-1">
              <span class="font-bold">🎵 Bật / Tắt Nhạc Nền Theo Vùng Đất</span>
              <button onclick="SFX.toggleBgm(); UI.openGuideSettingsModal();" class="rpg-btn px-3 py-1 rounded-lg ${SFX.bgmOn ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'} font-extrabold">
                ${SFX.bgmOn ? 'ĐANG BẬT' : 'ĐANG TẮT'}
              </button>
            </div>
            <div class="pt-1 border-t border-slate-700/70">
              <div class="flex items-center justify-between font-bold mb-1.5">
                <span>✨ Chất Lượng Hiệu Ứng</span>
                <span class="text-[11px] font-extrabold text-amber-300">${GRAPHICS_PRESETS[curQ] ? GRAPHICS_PRESETS[curQ].label : 'Cao'}</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                ${['low', 'medium', 'high'].map(qKey => {
                  const active = curQ === qKey;
                  const lbl = qKey === 'low' ? 'Thấp' : qKey === 'medium' ? 'Vừa' : 'Cao';
                  return `<button onclick="UI.setGraphicsQuality('${qKey}')" class="rpg-btn py-1.5 px-2 rounded-lg text-[11px] font-extrabold ${active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}">${lbl}</button>`;
                }).join('')}
              </div>
              <div class="text-[10px] text-slate-400 mt-1">${qDesc}</div>
            </div>
            <div class="pt-1 border-t border-slate-700/70">
              <div class="flex items-center justify-between font-bold mb-1.5">
                <span>⚡ Giới Hạn FPS</span>
                <span class="text-[11px] font-extrabold ${curFps === '60' ? 'text-sky-300' : 'text-emerald-300'}">${curFps === '60' ? '60 FPS (Tiết kiệm pin)' : 'Tự động (120Hz+)'}</span>
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <button onclick="UI.setFpsLimit('auto')" class="rpg-btn py-1.5 px-2 rounded-lg text-[11px] font-extrabold ${curFps !== '60' ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}">Tự động (120Hz+)</button>
                <button onclick="UI.setFpsLimit('60')" class="rpg-btn py-1.5 px-2 rounded-lg text-[11px] font-extrabold ${curFps === '60' ? 'bg-sky-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}">60 FPS (Tiết kiệm pin)</button>
              </div>
              <div class="text-[10px] text-slate-400 mt-1">Tự động chạy đúng tần số quét tự nhiên màn hình (60/120/144Hz+); chế độ 60 FPS giúp giảm nóng máy &amp; tiết kiệm pin.</div>
            </div>
            <div class="flex items-center justify-between">
              <span class="font-bold">📶 Hiện FPS &amp; Số Thực Thể trên HUD</span>
              <button onclick="UI.toggleSetting('showFps')" class="rpg-btn px-3 py-1 rounded-lg ${s.showFps !== false ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'} font-extrabold">
                ${s.showFps !== false ? 'BẬT' : 'TẮT'}
              </button>
            </div>
            <div class="flex items-center justify-between">
              <span class="font-bold">💥 Rung Màn Hình Khi Đánh Chí Mạng</span>
              <button onclick="UI.toggleSetting('screenShake')" class="rpg-btn px-3 py-1 rounded-lg ${s.screenShake !== false && curQ !== 'low' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'} font-extrabold">
                ${s.screenShake !== false && curQ !== 'low' ? 'BẬT' : 'TẮT'}
              </button>
            </div>
            <div class="flex items-center justify-between gap-2">
              <div>
                <div class="font-bold">📉 Tự động giảm hiệu ứng khi máy yếu</div>
                <div class="text-[11px] text-slate-400">Tự hạ 60% hạt, ẩn số thường &amp; ánh sáng phụ khi FPS &lt; 38 liên tục 2s${Game.lowPerfThrottle ? ' <span class="text-amber-300 font-bold">(Đang kích hoạt)</span>' : ''}</div>
              </div>
              <button onclick="UI.toggleAutoLowPerf()" class="rpg-btn px-3 py-1 rounded-lg ${autoLowPerfOn ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-200'} font-extrabold shrink-0">
                ${autoLowPerfOn ? 'BẬT' : 'TẮT'}
              </button>
            </div>
            <div class="pt-1 border-t border-slate-700/70">
              <div class="flex items-center justify-between font-bold mb-1.5">
                <span>📱 Chế Độ Điều Khiển</span>
                <span class="text-[11px] font-extrabold text-cyan-300">${s.controlMode === 'always' ? 'Luôn bật (Điện thoại)' : s.controlMode === 'off' ? 'Tắt (PC)' : 'Tự động phát hiện'}</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                ${[
                  { k: 'auto', lbl: 'Tự động' },
                  { k: 'always', lbl: 'Luôn bật (ĐT)' },
                  { k: 'off', lbl: 'Tắt (PC)' }
                ].map(m => {
                  const curCtrl = s.controlMode || 'auto';
                  const active = curCtrl === m.k;
                  return `<button onclick="UI.setControlMode('${m.k}')" class="rpg-btn py-2 px-2 rounded-lg text-[11px] font-extrabold ${active ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'}">${m.lbl}</button>`;
                }).join('')}
              </div>
              <div class="text-[10px] text-slate-400 mt-1">Tự động bật Joystick + cụm kỹ năng ARPG khi chạm hoặc màn hình cảm ứng.</div>
            </div>
          </div>

          <div class="rpg-card p-3.5 space-y-2.5">
            <div class="font-cartoon text-lg font-extrabold text-emerald-300">💾 Quản Lý File Save</div>
            <p class="text-slate-300">Dữ liệu được mã hóa &amp; tự động lưu mỗi 15 giây hoặc khi đổi bản đồ.</p>
            <div class="grid grid-cols-2 gap-2">
              <button onclick="Account.save(true)" class="rpg-btn py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold">💾 Lưu Ngay</button>
              <button onclick="UI.openSaveModal()" class="rpg-btn py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold">📤 Xuất / Nhập Save</button>
            </div>
            ${Account.onboardingDismissed ? `<button onclick="Account.onboardingDismissed=false; Account.save(false); UI.updateOnboardingGuide(); UI.toast('🧭 Đã bật lại bảng gợi ý tân thủ tại Thánh Địa!', 'text-amber-300'); UI.openGuideSettingsModal();" class="rpg-btn w-full py-1.5 rounded-xl bg-slate-800 text-amber-200 font-bold">🧭 Hiện lại Gợi ý Tân thủ</button>` : ''}
          </div>
        </div>
      </div>`;
  },

  setAudioSetting(kind, val) {
    const v = clamp(Number(val) / 100, 0, 1);
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true };
    if (kind === 'sfx') {
      Account.settings.sfxVol = v;
      SFX.setSfxVol(v);
      const lbl = document.getElementById('setSfxVal');
      if (lbl) lbl.textContent = Math.round(v * 100) + '%';
    } else {
      Account.settings.bgmVol = v;
      SFX.setBgmVol(v);
      const lbl = document.getElementById('setBgmVal');
      if (lbl) lbl.textContent = Math.round(v * 100) + '%';
    }
    Account.save(false);
  },

  setGraphicsQuality(level) {
    if (!GRAPHICS_PRESETS[level]) return;
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true };
    Account.settings.quality = level;
    try {
      if (typeof localStorage !== 'undefined' && typeof VFX_QUALITY_STORAGE_KEY !== 'undefined') {
        localStorage.setItem(VFX_QUALITY_STORAGE_KEY, level);
      }
    } catch (e) {}
    const caps = Account.getQualityCaps();
    Account.settings.screenShake = caps.shake;
    if (typeof Pools !== 'undefined' && Pools.applyQuality) Pools.applyQuality(caps, typeof Game !== 'undefined' && !!Game.lowPerfThrottle);
    if (typeof Game !== 'undefined') {
      if (Game.resize) Game.resize();
      if (Game.currentMap && Game.initWeatherParticles) Game.initWeatherParticles(Game.currentMap);
    }
    this.resetHudCache();
    Account.save(false);
    this.updateNetDiagBadge();
    this.toast(`✨ Chất lượng hiệu ứng: ${caps.label} (DPR ≤${caps.maxDpr}, Hạt ≤${caps.maxParticles}, Hit-VFX ≤${caps.maxHitVfx}, Số ST ≤${caps.maxFloats})`, 'text-amber-300');
    this.openGuideSettingsModal();
  },

  setFpsLimit(mode) {
    const next = mode === '60' ? '60' : 'auto';
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true, quality: detectDefaultGraphicsQuality(), fpsLimit: 'auto', controlMode: 'auto' };
    Account.settings.fpsLimit = next;
    try {
      if (typeof localStorage !== 'undefined' && typeof FPS_LIMIT_STORAGE_KEY !== 'undefined') {
        localStorage.setItem(FPS_LIMIT_STORAGE_KEY, next);
      }
    } catch (e) {}
    if (typeof Game !== 'undefined') {
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      Game._fpsCapLastMs = now;
      Game._fpsFrames = 0;
      Game._fpsWinStart = now;
    }
    this.resetHudCache();
    Account.save(false);
    this.updateNetDiagBadge();
    this.toast(next === '60' ? '🔋 Giới hạn FPS: 60 FPS (Tiết kiệm pin)' : '⚡ Giới hạn FPS: Tự động (120Hz+ theo màn hình)', next === '60' ? 'text-sky-300' : 'text-emerald-300');
    this.openGuideSettingsModal();
  },

  setControlMode(mode) {
    if (!['auto', 'always', 'off'].includes(mode)) return;
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true, quality: detectDefaultGraphicsQuality(), controlMode: 'auto' };
    Account.settings.controlMode = mode;
    if (typeof MobileControls !== 'undefined') {
      MobileControls.resetInputs();
      MobileControls.applyModeClass();
      MobileControls.syncHUD();
    }
    this.resetHudCache();
    Account.save(false);
    const lbl = mode === 'always' ? 'Luôn bật (Điện thoại)' : mode === 'off' ? 'Tắt (PC)' : 'Tự động phát hiện';
    this.toast(`📱 Chế độ điều khiển: ${lbl}`, 'text-cyan-300');
    this.openGuideSettingsModal();
  },

  toggleSetting(key) {
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true, autoLowPerf: true, quality: detectDefaultGraphicsQuality() };
    Account.settings[key] = !(Account.settings[key] !== false);
    this.resetHudCache();
    Account.save(false);
    this.updateNetDiagBadge();
    this.openGuideSettingsModal();
  },

  toggleAutoLowPerf() {
    const cur = (Account.isAutoLowPerfEnabled ? Account.isAutoLowPerfEnabled() : ((Account.settings || {}).autoLowPerf !== false));
    const next = !cur;
    Account.settings = Account.settings || { sfxVol: 1, bgmVol: 0.8, showFps: true, screenShake: true, autoLowPerf: true, quality: detectDefaultGraphicsQuality() };
    Account.settings.autoLowPerf = next;
    try {
      if (typeof localStorage !== 'undefined' && typeof AUTO_LOW_PERF_STORAGE_KEY !== 'undefined') {
        localStorage.setItem(AUTO_LOW_PERF_STORAGE_KEY, next ? '1' : '0');
      }
    } catch (e) {}
    if (typeof Game !== 'undefined') {
      Game._lowFpsStreakSec = 0;
      Game._highFpsStreakSec = 0;
      if (!next && Game.setLowPerfThrottle) Game.setLowPerfThrottle(false);
    }
    this.resetHudCache();
    Account.save(false);
    this.updateNetDiagBadge();
    this.toast(next
      ? '📉 Đã BẬT tự động giảm hiệu ứng khi máy yếu (<38 FPS)'
      : '🎨 Đã TẮT tự động giảm hiệu ứng khi máy yếu', next ? 'text-emerald-300' : 'text-amber-300');
    this.openGuideSettingsModal();
  },

  openPause() {
    this.openModalShell('pause', '⏸️ TẠM DỪNG TRÒ CHƠI', 'max-w-sm');
    document.getElementById('modalBody').innerHTML = `
      <div class="flex flex-col gap-2.5">
        <button onclick="UI.closeModal()" class="rpg-btn py-2.5 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-cartoon font-extrabold text-lg">▶ Tiếp Tục</button>
        <button onclick="Game.returnToSelect()" class="rpg-btn py-2.5 rounded-xl bg-indigo-600 text-white font-extrabold text-sm">🧙 Đổi Tướng</button>
        <button onclick="UI.openInventory(Account.activeHeroId)" class="rpg-btn py-2.5 rounded-xl bg-purple-600 text-white font-extrabold text-sm">🎒 Kho Đồ &amp; Trang Bị</button>
        <button onclick="UI.openGuideSettingsModal()" class="rpg-btn py-2.5 rounded-xl bg-slate-700 text-slate-100 font-extrabold text-sm">📖 Hướng Dẫn &amp; Cài Đặt</button>
        <button onclick="MobileControls.toggleFullscreen()" class="rpg-btn py-2.5 rounded-xl bg-sky-600 text-white font-extrabold text-sm">⛶ Toàn Màn Hình</button>
        <button onclick="UI.waystoneGo(0)" class="rpg-btn py-2.5 rounded-xl bg-pink-600 text-white font-extrabold text-sm">🏛️ Về Thánh Địa An Toàn</button>
        <button onclick="Game.returnToTitle()" class="rpg-btn py-2.5 rounded-xl bg-rose-700 text-white font-extrabold text-sm">🏠 Về Menu Chính ${NetMgr.isCoop() ? '(Lưu & Rời Co-op)' : '(Tự Lưu Save)'}</button>
      </div>`;
  },

  openSaveModal() {
    this.openModalShell('save', '💾 QUẢN LÝ SAVE v9 (7 CHƯƠNG + ĐẢO MA CÀ RỒNG + 12 TƯỚNG + BESTIARY)', 'max-w-xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="space-y-3">
        <div class="flex flex-wrap gap-2">
          <button onclick="Account.save(true)" class="rpg-btn px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold">💾 Lưu Thủ Công</button>
          <button onclick="UI.exportSave()" class="rpg-btn px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-extrabold">📤 Xuất & Chép Mã Save</button>
          <button onclick="UI.importSave()" class="rpg-btn px-3.5 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-extrabold">📥 Nhập Mã Save</button>
          <button onclick="UI.resetSaveConfirm()" class="rpg-btn px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold">🗑️ Chơi Lại Từ Đầu</button>
        </div>
        <textarea id="saveTextBox" rows="5" placeholder="Dán mã Save vào đây rồi bấm Nhập Mã Save..." class="w-full bg-slate-950 border-2 border-[#372d52] rounded-xl p-2.5 text-xs text-slate-200"></textarea>
      </div>`;
  },

  exportSave() {
    if (Game.p) Game.syncBackToAccount(); else Account.save(false);
    const raw = localStorage.getItem(Account.KEY) || '';
    const box = document.getElementById('saveTextBox');
    if (box && raw) {
      box.value = raw.startsWith('AETH_SEC_V1:') ? raw : btoa(unescape(encodeURIComponent(raw)));
      box.select();
      try { document.execCommand('copy'); } catch (e) {}
      this.toast('📤 Đã sao chép mã Save có mã hóa & checksum!', 'text-amber-300');
    }
  },

  importSave() {
    const box = document.getElementById('saveTextBox'); if (!box || !box.value.trim()) return;
    try {
      const val = box.value.trim();
      let parsed = null;
      if (val.startsWith('AETH_SEC_V1:') && typeof Security !== 'undefined') {
        parsed = Security.decodePayload(Account.KEY, val);
        if (!parsed) throw new Error('Tampered save');
        Security.secureSave(Account.KEY, parsed);
      } else {
        const json = decodeURIComponent(escape(atob(val)));
        parsed = JSON.parse(json);
        if (typeof Security !== 'undefined') Security.secureSave(Account.KEY, parsed);
        else localStorage.setItem(Account.KEY, json);
      }
      Account.load();
      this.closeModal();
      if (Game.state === 'SELECT') this.renderCharSelect(); else Game.enterBattle(Account.activeHeroId);
      this.toast('📥 Nhập mã Save thành công!', 'text-emerald-300');
    } catch (e) { this.toast('❌ Mã Save không hợp lệ hoặc đã bị chỉnh sửa!', 'text-rose-400'); }
  },

  resetSaveConfirm() {
    if (!confirm('Xóa toàn bộ tiến trình và bắt đầu lại từ đầu?')) return;
    localStorage.removeItem(Account.KEY);
    Account.LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
    Account.createFresh(); Account.save(false); this.closeModal(); Game.returnToSelect();
    this.toast('🗑️ Đã khởi tạo lại dữ liệu mới!', 'text-amber-300');
  },

  /* ==================== 12-HERO SKILL EVOLUTION TREE MODAL (20 LEVELS + 5 MINI-BOSS BREAKTHROUGHS) ==================== */
  skillTreeHeroId: null,
  pendingBranchSlot: null,

  openSkillTreeModal(heroId = Account.activeHeroId) {
    this.skillTreeHeroId = heroId || Account.activeHeroId || 'kael';
    this.pendingBranchSlot = null;
    this.openModalShell('skilltree', '✨ CÂY KỸ NĂNG 20 CẤP — ĐỘT PHÁ NHÁNH (LV.5 / 13) & HẠCH TINH MINI-BOSS', 'max-w-6xl');
    this.renderSkillTreeModal();
  },

  switchSkillTreeHero(heroId) {
    this.skillTreeHeroId = heroId;
    this.pendingBranchSlot = null;
    SFX.play('equip');
    this.renderSkillTreeModal();
  },

  renderSkillTreeModal() {
    const body = document.getElementById('modalBody');
    if (!body || typeof SkillTreeSys === 'undefined') return;
    const hid = this.skillTreeHeroId || Account.activeHeroId || 'kael';
    const hd = Account.heroes[hid];
    const sp = hd.skillPoints || 0;
    const spent = SkillTreeSys.getSpentPoints(hd.skillLevels);
    const orderedSlots = ['Q', 'E', 'R', 'BASIC', 'DASH'];

    body.innerHTML = `
      <div class="space-y-2.5 text-xs">
        <!-- Hero Switcher + SP & Gold Status Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-950/85 p-2.5 rounded-xl border border-amber-400/45">
          <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 flex-1">
            ${HEROES.map(h => {
              const hSp = (Account.heroes[h.id] && Account.heroes[h.id].skillPoints) || 0;
              const unlocked = !Account.isHeroUnlocked || Account.isHeroUnlocked(h.id);
              return `<button onclick="UI.switchSkillTreeHero('${h.id}')" title="${unlocked ? h.title : `🔒 ${Account.getHeroUnlockReason ? Account.getHeroUnlockReason(h.id) : ''}`}" class="rpg-btn relative px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 ${h.id === hid ? 'bg-amber-400 text-slate-950' : (unlocked ? 'bg-slate-800 text-slate-200' : 'bg-slate-900 text-slate-400 opacity-65')}">
                ${unlocked ? '' : '🔒 '}${h.name}
                ${hSp > 0 ? `<span class="ml-1 px-1 rounded bg-rose-500 text-white text-[9px]">${hSp}</span>` : ''}
              </button>`;
            }).join('')}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <span class="px-2.5 py-1 rounded-lg bg-amber-950/90 border border-amber-400/60 font-extrabold text-amber-200">
              ✨ Điểm Tiềm Năng: <b class="text-sm text-amber-300">${sp}</b> <span class="text-slate-400 text-[10px]">(Đã cộng: ${spent})</span>
            </span>
            <span class="px-2.5 py-1 rounded-lg bg-slate-900 border border-yellow-500/50 font-extrabold text-yellow-300">
              🪙 ${fmt(Account.gold)}
            </span>
            <button onclick="UI.respecSkillTreeFromModal('${hid}')" ${spent <= 0 ? 'disabled' : ''} class="rpg-btn px-2.5 py-1.5 rounded-lg bg-sky-400 text-slate-950 font-extrabold ${spent <= 0 ? 'opacity-50 cursor-not-allowed' : ''}">
              🔄 Tẩy SP
            </button>
          </div>
        </div>

        <!-- Skill Cards (Q / E / R = 20 Levels + 5 Mini-Boss Breakthroughs; BASIC 0..5; DASH 0..3) -->
        <div class="space-y-2.5">
          ${orderedSlots.map(slot => {
            const isActive = SkillTreeSys.isActiveSkillSlot(slot);
            const meta = SkillTreeSys.getSlotMeta(hid, slot);
            const minLv = SkillTreeSys.getMinLv(slot);
            const curLv = Math.max(minLv, (hd.skillLevels && typeof hd.skillLevels[slot] === 'number') ? hd.skillLevels[slot] : minLv);
            const curBr1 = hd.skillBranches && hd.skillBranches[slot];
            const curBr2 = hd.skillBranches && hd.skillBranches[slot + '2'];
            const req = Account.checkSkillUpgradeRequirements(hid, slot);
            const curMods = SkillTreeSys.getSkillMods(hid, hd.skillLevels, hd.skillBranches, slot);
            const nextLvLevels = { ...(hd.skillLevels || {}), [slot]: Math.min(meta.maxLv, curLv + 1) };
            const nextMods = SkillTreeSys.getSkillMods(hid, nextLvLevels, hd.skillBranches, slot);

            const isPickingBr1 = this.pendingBranchSlot === slot && req.needsBranch1 && !curBr1;
            const isPickingBr2 = this.pendingBranchSlot === slot && req.needsBranch2 && !curBr2;
            const slotLabel = slot === 'BASIC' ? `⚔️ Đánh Thường: ${meta.name}` : slot === 'DASH' ? `💨 Lướt Né (Space)` : `[${slot}] ${meta.icon} ${meta.name}`;

            // Compact Current -> Next comparison for Q/E/R
            let compareHTML = '';
            if (isActive) {
              const curDmgPct = Math.round((curMods.dmgMult || 1) * 100);
              const nxtDmgPct = Math.round((nextMods.dmgMult || 1) * 100);
              const curCdPct = Math.round((curMods.cdMult || 1) * 100);
              const nxtCdPct = Math.round((nextMods.cdMult || 1) * 100);
              const curRngPct = Math.round((curMods.rangeMult || 1) * 100);
              const nxtRngPct = Math.round((nextMods.rangeMult || 1) * 100);
              compareHTML = req.isMax
                ? `<div class="text-[11px] font-extrabold text-amber-300">👑 TỐI ĐA (Lv.20): Sát thương ${curDmgPct}% • Hồi chiêu ${curCdPct}% • Tầm ${curRngPct}% • Thức Tỉnh Tối Thượng!</div>`
                : `<div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] bg-slate-950/75 px-2.5 py-1 rounded-lg border border-slate-800">
                    <span class="text-slate-300">⚔️ ST: <b>${curDmgPct}%</b> <span class="text-emerald-400 font-black">➔ ${nxtDmgPct}%</span></span>
                    <span class="text-slate-300">⏳ Hồi chiêu: <b>${curCdPct}%</b> ${nxtCdPct < curCdPct ? `<span class="text-cyan-300 font-black">➔ ${nxtCdPct}% ★</span>` : `<span class="text-slate-400">➔ ${nxtCdPct}%</span>`}</span>
                    <span class="text-slate-300">🎯 Tầm: <b>${curRngPct}%</b> <span class="text-sky-300 font-bold">➔ ${nxtRngPct}%</span></span>
                  </div>`;
            }

            // Progress bar with 5 breakthrough markers (5 - 10 - 13 - 15 - 19) for Q/E/R
            let progressHTML = '';
            if (isActive) {
              const pct = clamp(Math.round((curLv / meta.maxLv) * 100), 5, 100);
              const btLevels = SkillTreeSys.SKILL_BREAKTHROUGH_LEVELS; // [5, 10, 13, 15, 19]
              progressHTML = `
                <div class="mt-1.5">
                  <div class="relative w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-700">
                    <div class="h-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-400 transition-all" style="width:${pct}%"></div>
                  </div>
                  <div class="flex items-center justify-between gap-1 mt-1 text-[10px] font-black">
                    <span class="text-slate-400">Lv.1</span>
                    ${btLevels.map(lv => {
                      const passed = curLv >= lv;
                      const isNext = req.nextLv === lv;
                      const tag = lv === 5 ? '5·Nhánh1' : lv === 13 ? '13·Nhánh2' : String(lv);
                      return `<span class="px-1.5 py-0.5 rounded border ${passed ? 'bg-amber-400 text-slate-950 border-amber-200' : isNext ? 'bg-fuchsia-950 text-fuchsia-200 border-fuchsia-400 animate-pulse' : 'bg-slate-900 text-slate-400 border-slate-700'}">💀${tag}</span>`;
                    }).join('')}
                    <span class="px-1.5 py-0.5 rounded border ${curLv >= 20 ? 'bg-amber-300 text-slate-950 border-white' : 'bg-slate-900 text-amber-300/80 border-amber-500/40'}">🌟20</span>
                  </div>
                </div>`;
            } else {
              const nodes = Array.from({ length: meta.maxLv }, (_, idx) => idx + 1);
              progressHTML = `
                <div class="flex items-center gap-1 mt-1.5">
                  ${nodes.map(n => {
                    const lit = curLv >= n;
                    const isBrNode = n === meta.branchAt;
                    return `<span class="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black border-2 ${lit ? (isBrNode && curBr1 === 'B' ? 'bg-orange-400 text-slate-950 border-orange-200' : isBrNode && curBr1 === 'A' ? 'bg-sky-400 text-slate-950 border-sky-200' : 'bg-amber-400 text-slate-950 border-amber-200') : (isBrNode ? 'bg-indigo-950 text-amber-300 border-amber-400/70' : 'bg-slate-900 text-slate-500 border-slate-700')}">${isBrNode ? (curBr1 || 'A/B') : n}</span>`;
                  }).join('<span class="text-slate-600 font-black">-</span>')}
                </div>`;
            }

            // Explicit Cost Strip: Gold | Potential Points | Mini-Boss Breakthrough Material
            let costStripHTML = '';
            if (!req.isMax) {
              const bt = req.breakthrough;
              const btDef = bt && bt.matDef;
              costStripHTML = `
                <div class="flex flex-wrap items-center gap-2 text-[11px] font-extrabold mt-1.5">
                  ${req.goldCost > 0 ? `<span class="px-2 py-0.5 rounded-lg border ${req.hasGold ? 'bg-amber-950/50 border-amber-400/60 text-amber-300' : 'bg-rose-950/75 border-rose-500 text-rose-300'}">💰 Vàng: 🪙${fmt(req.goldCost)}</span>` : ''}
                  <span class="px-2 py-0.5 rounded-lg border ${req.hasSp ? 'bg-emerald-950/50 border-emerald-400/60 text-emerald-300' : 'bg-rose-950/75 border-rose-500 text-rose-300'}">✨ Điểm Tiềm Năng: ${req.spCost} SP</span>
                  ${bt ? `
                    <span class="px-2 py-0.5 rounded-lg border inline-flex items-center gap-1 ${req.hasMat ? 'bg-fuchsia-950/60 border-fuchsia-400/70 text-fuchsia-200' : 'bg-rose-950/85 border-rose-500 text-rose-200'}">
                      ${getMiniBossMaterialVisualHTML(bt.matId, 18)}
                      <span>💀 Đột Phá Lv.${bt.level}: ${bt.count}x ${btDef ? btDef.shortName : bt.matId} (Có ${req.matHave}/${req.matNeed})</span>
                    </span>` : ''}
                </div>`;
            }

            // Button label (clearly communicates missing resource or Branch/Breakthrough action)
            let btnText = '★ TỐI ĐA';
            let btnCls = 'bg-slate-800 text-slate-400 cursor-not-allowed';
            if (!req.isMax) {
              if (!req.ok) {
                if (!req.hasMat && req.breakthrough) {
                  const shortN = req.breakthrough.matDef ? req.breakthrough.matDef.shortName : req.breakthrough.matId;
                  btnText = `🔒 Thiếu ${req.matNeed - req.matHave}x ${shortN}`;
                } else if (!req.hasSp) {
                  btnText = `🔒 Thiếu ${req.spCost - req.spHave} SP`;
                } else {
                  btnText = `🔒 Thiếu 🪙${fmt(req.goldCost - req.goldHave)}`;
                }
                btnCls = 'bg-slate-800 text-rose-300 border border-rose-500/60 opacity-85 cursor-not-allowed';
              } else if (req.needsBranch1 && !curBr1) {
                btnText = `🔀 Đột Phá & Chọn Nhánh 1 (Lv.${req.nextLv})`;
                btnCls = 'bg-gradient-to-r from-sky-300 to-indigo-400 text-slate-950';
              } else if (req.needsBranch2 && !curBr2) {
                btnText = `🌟 Đột Phá & Chọn Nhánh 2 (Lv.${req.nextLv})`;
                btnCls = 'bg-gradient-to-r from-fuchsia-300 to-amber-300 text-slate-950';
              } else if (req.breakthrough) {
                btnText = `💀 Đột Phá Lv.${req.nextLv}`;
                btnCls = 'bg-gradient-to-r from-purple-400 to-amber-400 text-slate-950';
              } else {
                btnText = `➕ Nâng Lv.${req.nextLv}`;
                btnCls = 'bg-emerald-400 text-slate-950';
              }
            }

            return `
              <div class="rpg-card p-3 border-slate-700/85">
                <div class="flex flex-col md:flex-row md:items-start justify-between gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="font-cartoon text-base font-extrabold text-amber-300 flex flex-wrap items-center gap-1.5">
                      <span>${slotLabel}</span>
                      <span class="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-black text-slate-100">Lv.${curLv}/${meta.maxLv}</span>
                      ${curBr1 ? `<span class="px-2 py-0.5 rounded text-[10px] font-black ${curBr1 === 'A' ? 'bg-sky-400 text-slate-950' : 'bg-orange-400 text-slate-950'}">Nhánh 1-${curBr1}: ${curBr1 === 'A' ? meta.branchA.name : meta.branchB.name}</span>` : ''}
                      ${curBr2 && meta.branch2A ? `<span class="px-2 py-0.5 rounded text-[10px] font-black ${curBr2 === 'A' ? 'bg-fuchsia-400 text-slate-950' : 'bg-cyan-300 text-slate-950'}">Nhánh 2-${curBr2}: ${curBr2 === 'A' ? meta.branch2A.name : meta.branch2B.name}</span>` : ''}
                    </div>
                    ${compareHTML || `<div class="text-[11px] text-slate-300 mt-0.5">${meta.lv1Desc}</div>`}
                    ${progressHTML}
                    ${costStripHTML}
                  </div>
                  <div class="flex items-center shrink-0 md:pt-1">
                    <button onclick="UI.upgradeSkillSlot('${slot}')" ${(!req.ok || req.isMax) ? 'disabled' : ''}
                            class="rpg-btn w-full md:w-auto px-3.5 py-2 min-h-[40px] rounded-xl font-black text-xs ${btnCls}">
                      ${btnText}
                    </button>
                  </div>
                </div>

                ${isPickingBr1 ? `
                  <div class="mt-2 p-2.5 rounded-xl bg-slate-950 border-2 border-sky-400/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button onclick="UI.upgradeSkillSlot('${slot}', 'A')" class="rpg-btn p-2.5 rounded-xl bg-sky-950/90 border-2 border-sky-400 text-left hover:brightness-110">
                      <div class="font-black text-sky-300 text-xs">🔵 NHÁNH 1A (Lv.${meta.branchAt}): ${meta.branchA.name}</div>
                      <div class="text-[11px] text-slate-200 mt-1">${meta.branchA.desc}</div>
                    </button>
                    <button onclick="UI.upgradeSkillSlot('${slot}', 'B')" class="rpg-btn p-2.5 rounded-xl bg-orange-950/90 border-2 border-orange-400 text-left hover:brightness-110">
                      <div class="font-black text-orange-300 text-xs">🟠 NHÁNH 1B (Lv.${meta.branchAt}): ${meta.branchB.name}</div>
                      <div class="text-[11px] text-slate-200 mt-1">${meta.branchB.desc}</div>
                    </button>
                  </div>
                ` : isPickingBr2 ? `
                  <div class="mt-2 p-2.5 rounded-xl bg-slate-950 border-2 border-fuchsia-400/80 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button onclick="UI.upgradeSkillSlot('${slot}', 'A')" class="rpg-btn p-2.5 rounded-xl bg-fuchsia-950/90 border-2 border-fuchsia-400 text-left hover:brightness-110">
                      <div class="font-black text-fuchsia-300 text-xs">🟣 NHÁNH 2A (Lv.13): ${meta.branch2A.name}</div>
                      <div class="text-[11px] text-slate-200 mt-1">${meta.branch2A.desc}</div>
                    </button>
                    <button onclick="UI.upgradeSkillSlot('${slot}', 'B')" class="rpg-btn p-2.5 rounded-xl bg-cyan-950/90 border-2 border-cyan-400 text-left hover:brightness-110">
                      <div class="font-black text-cyan-300 text-xs">💠 NHÁNH 2B (Lv.13): ${meta.branch2B.name}</div>
                      <div class="text-[11px] text-slate-200 mt-1">${meta.branch2B.desc}</div>
                    </button>
                  </div>
                ` : `
                  <div class="mt-2 grid grid-cols-1 ${isActive ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-3'} gap-1.5 text-[10.5px]">
                    <div class="p-1.5 rounded-lg border ${curBr1 === 'A' ? 'bg-sky-950/60 border-sky-400 text-sky-100' : 'bg-slate-950/60 border-slate-800 text-slate-300'}">
                      <b class="text-sky-300">🔵 Nhánh 1A (Lv.${meta.branchAt}): ${meta.branchA.name}</b>
                      <div class="mt-0.5 leading-snug">${meta.branchA.desc}</div>
                    </div>
                    <div class="p-1.5 rounded-lg border ${curBr1 === 'B' ? 'bg-orange-950/60 border-orange-400 text-orange-100' : 'bg-slate-950/60 border-slate-800 text-slate-300'}">
                      <b class="text-orange-300">🟠 Nhánh 1B (Lv.${meta.branchAt}): ${meta.branchB.name}</b>
                      <div class="mt-0.5 leading-snug">${meta.branchB.desc}</div>
                    </div>
                    ${isActive ? `
                      <div class="p-1.5 rounded-lg border ${curBr2 ? 'bg-fuchsia-950/55 border-fuchsia-400 text-fuchsia-100' : 'bg-slate-950/60 border-slate-800 text-slate-400'}">
                        <b class="text-fuchsia-300">🟣 Nhánh 2 (Lv.13)</b>
                        <div class="mt-0.5 leading-snug">${curBr2 ? (curBr2 === 'A' ? meta.branch2A.name + ': ' + meta.branch2A.desc : meta.branch2B.name + ': ' + meta.branch2B.desc) : 'Mở tại Lv.13 (cần 4x Hạch Tinh Bậc III): Chọn Đại Sư (+18% Nhánh 1, +5% ST) hoặc Dòng Chảy (+12% Nhánh 1, -6% CD & +15% Tầm).'}</div>
                      </div>` : ''}
                    <div class="p-1.5 rounded-lg border ${curLv >= meta.maxLv ? 'bg-amber-950/60 border-amber-400 text-amber-100' : 'bg-slate-950/60 border-slate-800 text-slate-400'}">
                      <b class="text-amber-300">🌟 Thức Tỉnh (Lv.${meta.maxLv})</b>
                      <div class="mt-0.5 leading-snug">${meta.lv5Desc}</div>
                    </div>
                  </div>
                `}
              </div>`;
          }).join('')}
        </div>
      </div>`;
    if (typeof hydrateBossMaterialCanvases === 'function') {
      hydrateBossMaterialCanvases(body);
    }
  },

  upgradeSkillSlot(slot, chosenBranch = null) {
    const hid = this.skillTreeHeroId || Account.activeHeroId || 'kael';
    const hd = Account.heroes[hid];
    if (!hd || typeof SkillTreeSys === 'undefined') return;
    const req = Account.checkSkillUpgradeRequirements(hid, slot);
    if (!req.ok) {
      SFX.play('blip');
      return this.toast(`🔒 ${req.missingReasons.join(' • ')}`, 'text-rose-400');
    }
    const curBr1 = hd.skillBranches && hd.skillBranches[slot];
    const curBr2 = hd.skillBranches && hd.skillBranches[slot + '2'];
    if (((req.needsBranch1 && !curBr1) || (req.needsBranch2 && !curBr2)) && !chosenBranch) {
      this.pendingBranchSlot = (this.pendingBranchSlot === slot) ? null : slot;
      this.renderSkillTreeModal();
      return;
    }
    if (Account.upgradeHeroSkill(hid, slot, chosenBranch)) {
      this.pendingBranchSlot = null;
      if (Game.p && Game.p.id === hid) {
        Game.p.skillLevels = { ...hd.skillLevels };
        Game.p.skillBranches = { ...hd.skillBranches };
        Game.p.stats = hd.stats;
        const dm = SkillTreeSys.getSkillMods(hid, hd.skillLevels, hd.skillBranches, 'DASH');
        Game.p.dashMaxCharges = dm.maxCharges || 1;
        Game.p.dashCharges = Math.max(Game.p.dashCharges || 0, dm.maxCharges || 1);
      }
      SFX.play('lvl');
      const btNote = req.breakthrough ? ` 💀 Đột phá mốc Lv.${req.nextLv}!` : '';
      this.toast(`✨ Nâng [${slot}] lên Lv.${req.nextLv}/${SkillTreeSys.getMaxLv(slot)}!${btNote}`, 'text-amber-300');
      this.renderSkillTreeModal();
      if (Game.state === 'SELECT') this.renderCharSelect();
      if (Game.state === 'PLAYING') this.updateHUD();
    } else if (Account.lastSkillUpgradeError) {
      SFX.play('blip');
      this.toast(`🔒 ${Account.lastSkillUpgradeError}`, 'text-rose-400');
    }
  },

  respecSkillTreeFromModal(hid) {
    const refunded = Account.respecHeroSkills(hid);
    if (refunded > 0) {
      this.pendingBranchSlot = null;
      if (Game.p && Game.p.id === hid) {
        const hd = Account.heroes[hid];
        Game.p.skillLevels = { ...hd.skillLevels };
        Game.p.skillBranches = { ...hd.skillBranches };
        Game.p.dashMaxCharges = 1; Game.p.dashCharges = 1;
      }
      SFX.play('lvl');
      this.toast(`🔄 Hoàn trả ${refunded} SP cho ${getHeroDef(hid).name}!`, 'text-sky-300');
      this.renderSkillTreeModal();
      if (Game.state === 'SELECT') this.renderCharSelect();
      if (Game.state === 'PLAYING') this.updateHUD();
    }
  },

  /* ==================== PLAYER HOUSING, DECORATE DRAWER, FURNITURE SHOP & WEAPON RACK ==================== */
  updateHousingHUD() {
    const bar = document.getElementById('hudHousingBar');
    const drawer = document.getElementById('decorateDrawer');
    const inHouse = !!(Game.currentMap && Game.currentMap.isHub && Game.hubSubZone === 'house');
    const isClient = typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient();

    if (bar) bar.classList.toggle('hidden', !inHouse);
    if (inHouse && typeof HousingSys !== 'undefined') {
      const housing = Game.getActiveHousingData ? Game.getActiveHousingData() : Account.housing;
      const cozy = HousingSys.computeCozyScore(housing);
      const valEl = document.getElementById('hudCozyVal');
      const tierEl = document.getElementById('hudCozyTier');
      if (valEl) valEl.textContent = String(cozy.score);
      if (tierEl) {
        tierEl.textContent = `${cozy.tier.icon} ${cozy.tier.title}`;
        tierEl.style.color = cozy.tier.color;
      }
      const btnDec = document.getElementById('btnToggleDecorate');
      const guestEl = document.getElementById('hudGuestBadge');
      if (btnDec) {
        btnDec.classList.toggle('hidden', isClient);
        btnDec.textContent = Game.decorateMode ? '✅ Xong Trang Trí' : '🔨 Trang Trí';
      }
      if (guestEl) guestEl.classList.toggle('hidden', !isClient);
    }

    const showDrawer = inHouse && !isClient && !!Game.decorateMode;
    if (drawer) drawer.classList.toggle('hidden', !showDrawer);

    // Hide bottom combat bars & mobile combat pad cleanly while decorating so grid taps never collide!
    const botBar = document.getElementById('hudBottomBar');
    const mobLayer = document.getElementById('mobileCombatLayer');
    if (botBar) botBar.classList.toggle('hidden', showDrawer || (typeof MobileControls !== 'undefined' && MobileControls.isActive && MobileControls.isActive()));
    if (mobLayer && typeof MobileControls !== 'undefined') {
      if (showDrawer) mobLayer.classList.add('hidden');
      else if (MobileControls.applyModeClass) MobileControls.applyModeClass();
    }
    if (showDrawer) this.renderDecorateDrawer();
  },

  toggleDecorateMode(forceState = null) {
    if (!Game.currentMap || !Game.currentMap.isHub || Game.hubSubZone !== 'house') return;
    if (typeof NetMgr !== 'undefined' && NetMgr.isClient && NetMgr.isClient()) {
      this.toast('👁️ Chỉ Chủ phòng mới có thể sắp xếp đồ trong căn phòng này!', 'text-sky-300');
      return;
    }
    const next = forceState === null ? !Game.decorateMode : !!forceState;
    Game.decorateMode = next;
    Game.decorateTool = { mode: 'select', itemId: null, selectedUid: null, rot: 0, hoverGx: -1, hoverGy: -1 };
    Input.atk = false;
    SFX.play('equip');
    this.updateHousingHUD();
    if (next) this.toast('🔨 Chế độ Trang Trí: Chọn món bên dưới rồi chạm/click vào ô lưới để đặt, hoặc chạm vào đồ sẵn có để Xoay/Di chuyển/Cất!', 'text-amber-200');
  },

  setDecorateTab(tabId) {
    Game.decorateTab = tabId;
    SFX.play('blip');
    this.renderDecorateDrawer();
  },

  pickDecorateItem(itemId) {
    if (!Account.housing || typeof HousingSys === 'undefined') return;
    const def = FURNITURE_BY_ID[itemId];
    if (!def) return;
    if (def.placement === 'floor_style') {
      if (!HousingSys.isFloorUnlocked(Account.housing, def.floorKey)) {
        this.toast('🔒 Hãy mua kiểu sàn này tại Tiệm Nội Thất ở Phố Đông!', 'text-rose-300');
        return;
      }
      HousingSys.setFloorStyle(Account.housing, def.floorKey);
      Account.save(false);
      SFX.play('lvl');
      if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
        NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(Account.housing));
      }
      this.toast(`✨ Đã đổi sàn thành ${def.name}!`, 'text-emerald-300');
      this.updateHousingHUD();
      return;
    }
    const avail = HousingSys.getAvailableCount(Account.housing, itemId);
    if (avail <= 0) {
      this.toast('📦 Đã đặt hết món này! Bạn có thể cất bớt món cũ hoặc mua thêm tại Tiệm Nội Thất.', 'text-amber-300');
      return;
    }
    Game.decorateTool = { mode: 'place', itemId, selectedUid: null, rot: 0, hoverGx: -1, hoverGy: -1 };
    SFX.play('blip');
    this.renderDecorateDrawer();
  },

  rotateSelectedFurniture() {
    if (!Account.housing || typeof HousingSys === 'undefined') return;
    const tool = Game.decorateTool;
    if (tool.mode === 'place' && tool.itemId) {
      tool.rot = (tool.rot + 1) & 3;
      SFX.play('blip');
      return;
    }
    if (!tool.selectedUid) return;
    if (HousingSys.rotateItem(Account.housing, tool.selectedUid)) {
      SFX.play('equip');
      Account.save(false);
      if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
        NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(Account.housing));
      }
      this.renderDecorateDrawer();
    } else {
      this.toast('⚠️ Không đủ chỗ xoay món đồ tại vị trí này!', 'text-rose-300');
    }
  },

  startMoveSelectedFurniture() {
    if (!Game.decorateTool || !Game.decorateTool.selectedUid) return;
    Game.decorateTool.mode = 'move';
    SFX.play('blip');
    this.toast('✋ Chạm/Click vào ô lưới mới để đặt lại món đồ!', 'text-sky-300');
    this.renderDecorateDrawer();
  },

  stowSelectedFurniture() {
    if (!Account.housing || !Game.decorateTool || !Game.decorateTool.selectedUid) return;
    if (HousingSys.stowItem(Account.housing, Game.decorateTool.selectedUid)) {
      Game.decorateTool.selectedUid = null;
      Game.decorateTool.mode = 'select';
      SFX.play('equip');
      Account.save(false);
      if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
        NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(Account.housing));
      }
      this.updateHousingHUD();
    }
  },

  renderDecorateDrawer() {
    if (typeof HousingSys === 'undefined') return;
    const tabsEl = document.getElementById('decorateTabs');
    const actEl = document.getElementById('decorateSelectedActions');
    const stripEl = document.getElementById('decorateItemStrip');
    if (!tabsEl || !actEl || !stripEl) return;

    const housing = Account.housing || (Account.housing = HousingSys.createDefaultHousing());
    const curTab = Game.decorateTab || 'furniture';
    const tool = Game.decorateTool || { mode: 'select' };

    tabsEl.innerHTML = FURNITURE_TABS.map(t => `
      <button onclick="UI.setDecorateTab('${t.id}')"
              class="rpg-btn px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${curTab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}">
        ${t.icon} ${t.label}
      </button>`).join('');

    const selPlaced = tool.selectedUid ? (housing.placed || []).find(x => x.uid === tool.selectedUid) : null;
    const selDef = selPlaced ? FURNITURE_BY_ID[selPlaced.itemId] : null;
    let actHtml = '';
    if (tool.mode === 'place' && tool.itemId) {
      const pDef = FURNITURE_BY_ID[tool.itemId];
      actHtml += `<span class="text-[11px] font-extrabold text-emerald-300">📍 Đặt: ${pDef ? pDef.name : ''}</span>`;
      actHtml += `<button onclick="UI.rotateSelectedFurniture()" class="rpg-btn px-2 py-1 rounded-lg bg-sky-500 text-slate-950 text-[11px] font-extrabold">🔄 Xoay</button>`;
      actHtml += `<button onclick="Game.decorateTool.mode='select'; Game.decorateTool.itemId=null; UI.renderDecorateDrawer();" class="rpg-btn px-2 py-1 rounded-lg bg-slate-700 text-white text-[11px] font-extrabold">Hủy</button>`;
    } else if (selPlaced && selDef) {
      actHtml += `<span class="text-[11px] font-extrabold text-amber-300 hidden sm:inline">✨ ${selDef.name}</span>`;
      actHtml += `<button onclick="UI.rotateSelectedFurniture()" class="rpg-btn px-2 py-1 rounded-lg bg-sky-500 text-slate-950 text-[11px] font-extrabold">🔄 Xoay</button>`;
      actHtml += `<button onclick="UI.startMoveSelectedFurniture()" class="rpg-btn px-2 py-1 rounded-lg ${tool.mode === 'move' ? 'bg-emerald-400 text-slate-950' : 'bg-indigo-500 text-white'} text-[11px] font-extrabold">✋ Di Chuyển</button>`;
      if (selDef.isWeaponRack) {
        actHtml += `<button onclick="UI.openWeaponRackModal('${selPlaced.uid}')" class="rpg-btn px-2 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold">⚔️ Treo Vũ Khí</button>`;
      }
      actHtml += `<button onclick="UI.stowSelectedFurniture()" class="rpg-btn px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-extrabold">📦 Cất</button>`;
    } else {
      actHtml += `<span class="text-[10px] text-slate-300 font-bold hidden sm:inline">Chọn món để đặt hoặc chạm vào đồ trong phòng để sửa</span>`;
    }
    actHtml += `<button onclick="UI.toggleDecorateMode(false)" class="rpg-btn px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 text-[11px] font-extrabold">✅ Xong</button>`;
    actEl.innerHTML = actHtml;

    const items = FURNITURE_CATALOG.filter(f => f.tab === curTab);
    stripEl.innerHTML = items.map(def => {
      if (def.placement === 'floor_style') {
        const unlocked = HousingSys.isFloorUnlocked(housing, def.floorKey);
        const active = housing.floorStyle === def.floorKey;
        return `
          <button onclick="UI.pickDecorateItem('${def.id}')"
                  class="decorate-card shrink-0 min-w-[116px] rpg-card p-2 text-left transition ${active ? 'border-emerald-400 bg-emerald-950/60' : unlocked ? 'hover:bg-slate-800/90' : 'opacity-45'}">
            <div class="flex items-center justify-between gap-1">
              ${typeof getFurnitureVisualHTML === 'function' ? getFurnitureVisualHTML(def, 28) : `<span class="text-lg leading-none">${def.icon}</span>`}
              <span class="text-[9px] font-black px-1.5 py-0.2 rounded-full ${active ? 'bg-emerald-400 text-slate-950' : unlocked ? 'bg-sky-500/30 text-sky-200' : 'bg-slate-800 text-slate-400'}">
                ${active ? 'Đang dùng' : unlocked ? 'Đổi sàn' : 'Chưa mua'}
              </span>
            </div>
            <div class="text-[11px] font-extrabold text-amber-200 truncate mt-1">${def.name}</div>
            <div class="text-[9px] text-slate-300 font-bold">🏡 +${def.cozy} Ấm Cúng</div>
          </button>`;
      }
      const owned = (housing.owned && housing.owned[def.id]) || 0;
      const avail = HousingSys.getAvailableCount(housing, def.id);
      const isPicking = tool.mode === 'place' && tool.itemId === def.id;
      return `
        <button onclick="UI.pickDecorateItem('${def.id}')"
                class="decorate-card shrink-0 min-w-[118px] rpg-card p-2 text-left transition ${isPicking ? 'ring-2 ring-emerald-400 border-emerald-400 bg-emerald-950/55' : owned > 0 ? 'hover:bg-slate-800/90' : 'opacity-45'}">
          <div class="flex items-center justify-between gap-1">
            ${typeof getFurnitureVisualHTML === 'function' ? getFurnitureVisualHTML(def, 28) : `<span class="text-lg leading-none">${def.icon}</span>`}
            <span class="text-[9px] font-black px-1.5 py-0.2 rounded-full ${avail > 0 ? 'bg-amber-400 text-slate-950' : owned > 0 ? 'bg-slate-700 text-slate-200' : 'bg-slate-900 text-slate-400'}">
              ${owned > 0 ? `Còn ${avail}/${owned}` : def.dropMapId ? `Boss Ch.${def.dropMapId}` : 'Chưa có'}
            </span>
          </div>
          <div class="text-[11px] font-extrabold text-amber-200 truncate mt-1">${def.name}</div>
          <div class="text-[9px] text-slate-300 font-bold">${def.placement === 'wall' ? '🖼️ Treo tường' : def.placement === 'overhead' ? '✨ Treo trần' : def.placement === 'rug' ? '🧶 Thảm' : `${def.w}×${def.h} ô`} • 🏡+${def.cozy}</div>
        </button>`;
    }).join('');
  },

  openFurnitureShopModal() {
    if (typeof HousingSys === 'undefined') return;
    if (!Account.housing) Account.housing = HousingSys.createDefaultHousing();
    this.openModalShell('furniture_shop', `🛋️ TIỆM NỘI THẤT THỢ MỘC CEDRIC — 🪙 ${fmt(Account.gold)}`, 'max-w-5xl');
    this.renderFurnitureShopModal();
  },

  buyFurnitureFromShop(itemId) {
    const res = Account.buyFurniture(itemId);
    if (!res.ok) return this.toast(`❌ ${res.msg}`, 'text-rose-400');
    SFX.play('lvl');
    this.toast(`🛋️ Đã mua [${res.def.icon} ${res.def.name}]! Về Phòng Riêng ở Khu Tây bấm [🔨 Trang Trí] để đặt ngay.`, 'text-emerald-300');
    this.renderFurnitureShopModal();
    if (Game.state === 'PLAYING') this.updateHUD();
  },

  renderFurnitureShopModal() {
    const body = document.getElementById('modalBody');
    const titleEl = document.getElementById('modalTitle');
    if (!body || typeof HousingSys === 'undefined') return;
    if (titleEl) titleEl.textContent = `🛋️ TIỆM NỘI THẤT THỢ MỘC CEDRIC — 🪙 ${fmt(Account.gold)}`;
    const housing = Account.housing || (Account.housing = HousingSys.createDefaultHousing());
    const cozy = HousingSys.computeCozyScore(housing);
    const shopItems = FURNITURE_CATALOG.filter(f => f.shop);
    const rareItems = FURNITURE_CATALOG.filter(f => f.dropMapId);

    body.innerHTML = `
      <div class="space-y-4 text-xs">
        <div class="rpg-card p-3 bg-amber-950/35 border-amber-400/60 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-cartoon text-base font-extrabold text-amber-300">🏡 Phòng Riêng Của Bạn — ${cozy.tier.icon} ${cozy.tier.title}</div>
            <div class="text-[11px] text-slate-300">Điểm Ấm Cúng hiện tại: <b class="text-amber-300">${cozy.score}</b> (${cozy.distinct} loại đồ khác nhau đã bài trí • Thuần thẩm mỹ)</div>
          </div>
          <div class="text-sm font-black text-amber-300">🪙 ${fmt(Account.gold)} Vàng</div>
        </div>

        <div>
          <h3 class="font-cartoon text-base font-extrabold text-amber-300 mb-2">🪵 Đồ Nội Thất & Sàn Bán Bằng Vàng (${shopItems.length} món)</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            ${shopItems.map(def => {
              const isFloor = def.placement === 'floor_style';
              const ownedFloor = isFloor && HousingSys.isFloorUnlocked(housing, def.floorKey);
              const ownedCnt = isFloor ? (ownedFloor ? 1 : 0) : ((housing.owned && housing.owned[def.id]) || 0);
              const canAfford = Account.gold >= def.price && !ownedFloor;
              return `
                <div class="rpg-card p-2.5 flex flex-col justify-between gap-2">
                  <div>
                    <div class="flex items-start justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        ${typeof getFurnitureVisualHTML === 'function' ? getFurnitureVisualHTML(def, 36) : `<span class="text-2xl leading-none">${def.icon}</span>`}
                        <div class="min-w-0">
                          <div class="font-extrabold text-amber-200 truncate">${def.name}</div>
                          <div class="text-[10px] text-emerald-300 font-bold">🏡 +${def.cozy} Ấm Cúng • ${isFloor ? 'Kiểu Sàn' : def.placement === 'wall' ? 'Treo Tường' : def.placement === 'overhead' ? 'Treo Trần' : `${def.w}×${def.h} ô`}</div>
                        </div>
                      </div>
                      <span class="px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-bold text-slate-300 shrink-0">${ownedCnt > 0 ? `Có: ${ownedCnt}` : 'Chưa có'}</span>
                    </div>
                    <p class="text-[11px] text-slate-300 mt-1.5 leading-snug">${def.desc}</p>
                  </div>
                  <button onclick="UI.buyFurnitureFromShop('${def.id}')" ${ownedFloor ? 'disabled' : ''}
                          class="rpg-btn w-full py-1.5 rounded-xl text-xs font-extrabold ${ownedFloor ? 'bg-emerald-800/60 text-emerald-200 cursor-default' : canAfford ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">
                    ${ownedFloor ? '✅ Đã Sở Hữu Kiểu Sàn' : `🪙 Mua — ${fmt(def.price)} Vàng`}
                  </button>
                </div>`;
            }).join('')}
          </div>
        </div>

        <div>
          <h3 class="font-cartoon text-base font-extrabold text-purple-300 mb-2">🏆 Bộ Sưu Tập 11 Kỷ Vật Trang Trí Rớt Từ Boss 7 Chương (Rớt Kèm — Không Mất Slot Trang Bị!)</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${rareItems.map(def => {
              const cnt = (housing.owned && housing.owned[def.id]) || 0;
              const mapD = getMapDef(def.dropMapId);
              return `
                <div class="rpg-card p-2.5 flex items-center gap-2.5 ${cnt > 0 ? 'border-purple-400/70 bg-purple-950/35' : 'opacity-75'}">
                  ${typeof getFurnitureVisualHTML === 'function' ? getFurnitureVisualHTML(def, 34) : `<span class="text-2xl leading-none">${def.icon}</span>`}
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center justify-between gap-1">
                      <span class="font-extrabold text-purple-200 truncate">${def.name}</span>
                      <span class="text-[10px] font-black px-1.5 py-0.2 rounded ${cnt > 0 ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-400'}">${cnt > 0 ? `Đã có ×${cnt}` : `Ch.${def.dropMapId}`}</span>
                    </div>
                    <div class="text-[10px] text-slate-300 truncate">${mapD ? mapD.chapter + ': ' + mapD.name : ''} • 🏡+${def.cozy}</div>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>
      </div>`;
  },

  openWeaponRackModal(rackUid) {
    if (typeof HousingSys === 'undefined') return;
    if (!Account.housing) Account.housing = HousingSys.createDefaultHousing();
    this._activeRackUid = rackUid;
    this.openModalShell('weapon_rack', '⚔️ GIÁ TREO VŨ KHÍ — CHỌN VŨ KHÍ TRƯNG BÀY TRONG PHÒNG', 'max-w-4xl');
    this.renderWeaponRackModal();
  },

  mountWeaponOnActiveRack(weaponUid) {
    if (!this._activeRackUid || !Account.housing) return;
    const wep = weaponUid ? Account.bag.find(it => it.uid === weaponUid && it.slot === 'weapon') : null;
    if (HousingSys.setWeaponOnRack(Account.housing, this._activeRackUid, wep || null)) {
      Account.save(false);
      SFX.play('equip');
      if (NetMgr.isHost && NetMgr.isHost() && NetMgr.emitHouseLayout) {
        NetMgr.emitHouseLayout(HousingSys.getSerializableHousing(Account.housing));
      }
      this.toast(wep ? `⚔️ Đã trưng bày [${wep.name}] lên Giá Vũ Khí!` : '📦 Đã gỡ vũ khí khỏi Giá Treo.', 'text-amber-300');
      this.updateHousingHUD();
      this.closeModal();
    }
  },

  renderWeaponRackModal() {
    const body = document.getElementById('modalBody');
    if (!body || !Account.housing) return;
    const rack = (Account.housing.placed || []).find(x => x.uid === this._activeRackUid);
    const mounted = rack ? rack.mountedWeapon : null;
    const weaponsInBag = (Account.bag || []).filter(it => it && it.slot === 'weapon');

    body.innerHTML = `
      <div class="space-y-3 text-xs">
        <div class="rpg-card p-3 bg-amber-950/35 border-amber-400/60 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-extrabold text-amber-300">Đang trưng bày trên giá: ${mounted ? `${mounted.name}${mounted.enhance > 0 ? ' +' + mounted.enhance : ''}` : 'Trống'}</div>
            <div class="text-[11px] text-slate-300">Vũ khí được trưng bày trực tiếp bằng hình dáng thật + hào quang phẩm chất (vẫn an toàn trong Kho Đồ của bạn!).</div>
          </div>
          ${mounted ? `<button onclick="UI.mountWeaponOnActiveRack(null)" class="rpg-btn px-3 py-1.5 rounded-xl bg-rose-500 text-white font-extrabold">✕ Gỡ Khỏi Giá</button>` : ''}
        </div>
        ${weaponsInBag.length === 0 ? `
          <div class="rpg-card p-6 text-center text-slate-300 font-bold">
            🎒 Kho Đồ hiện chưa có vũ khí nào dự trữ. Hãy nhặt thêm vũ khí từ 7 Chương hoặc rèn tại Lò Rèn Borin rồi quay lại treo nhé!
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${weaponsInBag.map(w => {
              const rar = RARITIES[w.rarity || 0] || RARITIES[0];
              const isMounted = mounted && mounted.uid === w.uid;
              return `
                <button onclick="UI.mountWeaponOnActiveRack('${w.uid}')"
                        class="rpg-card p-2.5 flex items-center gap-2.5 text-left transition ${isMounted ? 'border-emerald-400 bg-emerald-950/45' : 'hover:bg-slate-800/90'}">
                  <div class="w-10 h-10 rounded-xl bg-slate-950/90 border flex items-center justify-center shrink-0" style="border-color:${rar.color}">
                    ${getSlotVisualHTML(w, rar.color, 26)}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="font-extrabold truncate" style="color:${rar.color}">${w.name}${w.enhance > 0 ? ' +' + w.enhance : ''}</div>
                    <div class="text-[10px] text-slate-300 font-bold">${rar.name} • ${w.subType || getWeaponTypeName(w.weaponType)} • ATK ${LootSys.effMain(w)}</div>
                  </div>
                  ${isMounted ? '<span class="text-[10px] font-black text-emerald-300 shrink-0">Đang treo</span>' : ''}
                </button>`;
            }).join('')}
          </div>`}
      </div>`;
  }
};

window.onload = () => Game.init();
