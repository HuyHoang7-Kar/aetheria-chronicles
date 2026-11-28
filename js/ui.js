/* ============================================================================
   UI CONTROLLER — 12-HERO SELECT, 6-SLOT INVENTORY, SHOP, QUESTS, MAP & SAVE
   ============================================================================ */
const UI = {
  currentModal: null,
  roleFilter: 'all',
  invHeroId: 'kael',
  invFilter: 'all',
  invSort: 'cp',
  selectedItemRef: null,

  toast(msg, col = 'text-amber-300') {
    const el = document.createElement('div');
    el.className = `toast-item rpg-panel px-4 py-2 text-xs md:text-sm font-extrabold ${col}`;
    el.textContent = msg;
    document.getElementById('toastBox').appendChild(el);
    setTimeout(() => el.remove(), 3500);
  },

  refreshSpriteBadges() {
    if (Game.state === 'SELECT') this.renderCharSelect();
    if (Game.state === 'PLAYING') this.syncHeroHUD();
  },

  setRoleFilter(roleKey) {
    this.roleFilter = roleKey;
    SFX.play('equip');
    this.renderCharSelect();
  },

  renderCharSelect() {
    const filterBox = document.getElementById('roleFilterBtns');
    if (filterBox) {
      filterBox.innerHTML = ROLE_GROUPS.map(g => `
        <button onclick="UI.setRoleFilter('${g.key}')"
                class="rpg-btn px-2.5 py-1 rounded-xl text-[11px] font-extrabold ${this.roleFilter === g.key ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/90 text-slate-200'}">
          ${g.icon} ${g.label}
        </button>`).join('');
    }

    const selGold = document.getElementById('selGold');
    if (selGold) {
      selGold.textContent = fmt(Account.gold);
      document.getElementById('selEss').textContent = fmt(Account.essence);
      document.getElementById('selBag').textContent = `${Account.bag.length}/60`;
      document.getElementById('selWT').textContent = Account.worldTier;
      const qDot = document.getElementById('selQuestDot');
      if (qDot) qDot.classList.toggle('hidden', !Account.hasClaimableQuest());
    }

    const grid = document.getElementById('heroGrid');
    if (!grid) return;
    const filtered = HEROES.filter(h => this.roleFilter === 'all' || h.roleKey === this.roleFilter);

    grid.innerHTML = filtered.map(h => {
      const hd = Account.heroes[h.id];
      const st = hd ? (hd.stats || Account.computeHeroStats(h.id)) : h.base;
      const isSel = Account.activeHeroId === h.id;
      const isCustom = !!SpriteMgr.customFlags[h.id];
      const eqCount = hd ? EQUIP_SLOTS.filter(s => hd.equip[s.key]).length : 0;

      return `
        <div onclick="UI.selectHero('${h.id}')"
             class="rpg-card p-2.5 cursor-pointer flex items-center gap-2.5 transition relative ${isSel ? 'ring-4 ring-amber-400 bg-indigo-950/90' : 'hover:bg-slate-800/85'}">
          <div class="relative shrink-0">
            <canvas id="selPrev_${h.id}" width="80" height="86" class="rounded-xl bg-slate-950/90 border-2 border-[#372d52]"></canvas>
            <button onclick="event.stopPropagation(); SpriteMgr.openSinglePicker('${h.id}')"
                    class="rpg-btn absolute -top-1.5 -right-1.5 w-6 h-6 rounded-lg bg-sky-500 text-slate-950 text-[10px] flex items-center justify-center"
                    title="Tùy chỉnh skin PNG cho ${h.name}">📷</button>
            ${isCustom ? `<span class="absolute bottom-1 left-1 px-1 rounded text-[8px] font-black bg-cyan-400 text-slate-950">Custom</span>` : ''}
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-1">
              <span class="font-cartoon font-extrabold text-base text-amber-300 leading-tight truncate">${h.name}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-900 border border-amber-400/40 text-amber-200 font-extrabold">Lv.${hd ? hd.level : 1}</span>
            </div>
            <div class="text-[11px] font-extrabold truncate" style="color:${h.accent}">${h.title}</div>
            <div class="text-[10px] text-slate-300 font-bold truncate">${h.role}</div>
            <div class="flex items-center justify-between text-[10px] mt-1 pt-1 border-t border-slate-700/70">
              <span class="text-amber-300 font-extrabold">⚔️ ${fmt(st.cp || 0)}</span>
              <span class="text-purple-300 font-bold">🛡️ ${eqCount}/6</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const h = getHeroDef(Account.activeHeroId);
    document.getElementById('heroDetailBar').innerHTML = `
      <div class="text-xs text-amber-200 font-bold mb-1.5">✨ <b class="text-amber-300">Nội tại (${h.name} — ${h.title}):</b> ${h.passive}</div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px]">
        <div class="bg-slate-950/85 p-2 rounded-xl border border-[#372d52]"><b class="text-amber-300">[Q] ${h.skills.Q.icon} ${h.skills.Q.name}:</b> ${h.skills.Q.desc}</div>
        <div class="bg-slate-950/85 p-2 rounded-xl border border-[#372d52]"><b class="text-emerald-300">[E] ${h.skills.E.icon} ${h.skills.E.name}:</b> ${h.skills.E.desc}</div>
        <div class="bg-slate-950/85 p-2 rounded-xl border border-[#372d52]"><b class="text-rose-300">[R] ${h.skills.R.icon} ${h.skills.R.name}:</b> ${h.skills.R.desc}</div>
      </div>
    `;
  },

  selectHero(heroId) {
    Account.activeHeroId = heroId;
    SFX.play('equip');
    this.renderCharSelect();
  },

  animateSelectCanvases(t) {
    HEROES.forEach((h, i) => {
      const cv = document.getElementById('selPrev_' + h.id);
      if (!cv) return;
      const c = cv.getContext('2d');
      c.clearRect(0, 0, cv.width, cv.height);
      const isSel = Account.activeHeroId === h.id;
      const hd = Account.heroes[h.id];
      const wep = hd && hd.equip.weapon;
      drawHeroVisual(c, h.id, {
        x: cv.width / 2, y: cv.height * 0.7, time: t + i * 0.65,
        moving: isSel, facing: 1, showWeapon: false,
        weaponType: wep ? wep.subType : h.weaponPref, weaponRarity: wep ? wep.rarity : 1,
        scale: 1.0
      });
    });
  },

  animateModalCanvases(t) {
    if (this.currentModal !== 'inv') return;
    const pd = document.getElementById('invPaperdoll');
    if (pd) {
      const c = pd.getContext('2d');
      c.clearRect(0, 0, pd.width, pd.height);
      const hd = Account.heroes[this.invHeroId];
      const wep = hd.equip.weapon;
      drawHeroVisual(c, this.invHeroId, {
        x: pd.width / 2, y: pd.height * 0.72, time: t,
        moving: true, facing: 1, showWeapon: true,
        weaponType: hd.stats.weaponType, weaponRarity: wep ? wep.rarity : 0,
        weaponSprite: wep ? wep.customSprite : null,
        scale: 1.38
      });
    }
    HEROES.forEach(h => {
      const mc = document.getElementById('invMini_' + h.id);
      if (!mc) return;
      const c = mc.getContext('2d');
      c.clearRect(0, 0, mc.width, mc.height);
      drawHeroVisual(c, h.id, { x: mc.width / 2, y: mc.height * 0.72, time: 0, moving: false, facing: 1, showWeapon: false, scale: 0.48 });
    });
  },

  syncHeroHUD() {
    if (!Game.p) return;
    const def = getHeroDef(Game.p.id);
    document.getElementById('hudName').textContent = def.name;
    document.getElementById('icQ').textContent = def.skills.Q.icon;
    document.getElementById('icE').textContent = def.skills.E.icon;
    document.getElementById('icR').textContent = def.skills.R.icon;
    const c = Game.pCtx;
    c.clearRect(0, 0, 58, 58);
    drawHeroVisual(c, Game.p.id, { x: 29, y: 42, time: 0, moving: false, facing: 1, showWeapon: false, scale: 0.75 });
    this.updateHUD();
  },

  updateHUD() {
    const p = Game.p; if (!p) return;
    const def = getHeroDef(p.id), hd = Account.heroes[p.id], st = hd.stats;
    document.getElementById('hudHpBar').style.width = clamp(p.hp / st.maxHp * 100, 0, 100) + '%';
    document.getElementById('hudShieldBar').style.width = clamp(p.shield / st.maxHp * 100, 0, 100) + '%';
    document.getElementById('hudHpText').textContent = `${fmt(p.hp)} / ${fmt(st.maxHp)}`;
    document.getElementById('hudExpBar').style.width = clamp(hd.exp / hd.expNext * 100, 0, 100) + '%';
    document.getElementById('hudLvBadge').textContent = `Lv.${hd.level}`;
    document.getElementById('hudCP').textContent = `⚔️${fmt(st.cp)}`;
    document.getElementById('hudWT').textContent = `WT ${Account.worldTier}`;
    document.getElementById('hudGold').textContent = fmt(Account.gold);
    document.getElementById('hudEss').textContent = fmt(Account.essence);
    document.getElementById('hudPot').textContent = Account.potions;
    document.getElementById('hudPtsDot').classList.toggle('hidden', hd.statPts <= 0);
    document.getElementById('hudCoords').textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;

    const b = getBiomeAt(p.x, p.y);
    document.getElementById('hudBiome').textContent = `${b.icon} ${b.name} (Lv ${b.lvMin}–${b.lvMax})`;

    document.getElementById('cdDash').style.height = clamp(p.dashCd / 1.8 * 100, 0, 100) + '%';
    document.getElementById('cdPot').style.height = clamp(p.potCd / 4.8 * 100, 0, 100) + '%';
    for (const k of ['Q', 'E', 'R']) {
      const m = def.skills[k].cd * (1 - st.cdr / 100);
      document.getElementById('cd' + k).style.height = clamp(p.cd[k] / m * 100, 0, 100) + '%';
      document.getElementById('txt' + k).textContent = p.cd[k] > 0 ? p.cd[k].toFixed(1) : '';
    }

    // Combo Badge
    const cb = document.getElementById('hudCombo');
    if (p.combo >= 3) {
      cb.classList.remove('hidden');
      document.getElementById('hudComboNum').textContent = p.combo;
      document.getElementById('hudComboLabel').textContent = p.combo >= 25 ? '🔥 FEVER (+15% ATK)!' : 'LIÊN KÍCH!';
    } else cb.classList.add('hidden');

    // Quest Mini-Tracker & Notification Dot
    document.getElementById('hudQuestDot').classList.toggle('hidden', !Account.hasClaimableQuest());
    const nq = Account.getNextActiveQuest();
    const qMini = document.getElementById('hudQuestMini');
    if (nq) {
      qMini.classList.remove('hidden');
      const cur = Math.min(nq.target, Account.progress[nq.statKey] || 0);
      document.getElementById('hudQuestTitle').textContent = `📜 ${nq.title}`;
      document.getElementById('hudQuestProg').textContent = cur >= nq.target ? '✓ NHẬN THƯỞNG!' : `${cur}/${nq.target}`;
      document.getElementById('hudQuestDesc').textContent = nq.desc;
    } else qMini.classList.add('hidden');

    // Active Buffs Strip
    const buffs = [];
    if (p.combo >= 25) buffs.push('🔥 FEVER +15% ATK');
    if (p.id === 'ryujin' && p.qiStacks > 0) buffs.push(`🐉 Long Khí x${p.qiStacks}`);
    if (p.buffs.shrineAtk > 0) buffs.push(`⛩️ Phước Lành ${Math.ceil(p.buffs.shrineAtk)}s`);
    if (p.buffs.atk > 0) buffs.push(`🔥 Cuồng Nộ ${Math.ceil(p.buffs.atk)}s`);
    if (p.buffs.crit > 0) buffs.push(`👤 Ẩn Thân ${Math.ceil(p.buffs.crit)}s`);
    if (p.buffs.mist > 0) buffs.push(`🩸 Sương Mù Đỏ`);
    const turrets = Game.summons.filter(s => s.isTurret).length;
    const skels = Game.summons.filter(s => !s.isTurret).length;
    if (turrets > 0) buffs.push(`🤖 Tháp Pháo x${turrets}`);
    if (skels > 0) buffs.push(`🦴 Đệ Xương x${skels}`);
    document.getElementById('hudBuffs').innerHTML = buffs.map(t => `<span class="px-2 py-0.5 rounded-lg bg-slate-900/90 border border-amber-400/50 text-[10px] font-extrabold text-amber-200">${t}</span>`).join('');

    const ev = document.getElementById('hudEvent');
    if (Game.activeEvent) {
      ev.classList.remove('hidden');
      document.getElementById('hudEventTitle').textContent = Game.activeEvent.title;
      document.getElementById('hudEventDesc').textContent = Game.activeEvent.desc;
      document.getElementById('hudEventTimer').textContent = Math.ceil(Game.activeEvent.timer) + 's';
    } else ev.classList.add('hidden');

    const bb = document.getElementById('hudBoss');
    if (Game.activeBoss && Game.activeBoss.hp > 0) {
      bb.classList.remove('hidden');
      document.getElementById('hudBossName').textContent = `☠️ ${Game.activeBoss.name} (Lv.${Game.activeBoss.level})`;
      document.getElementById('hudBossPhase').textContent = `Giai đoạn ${Game.activeBoss.phase}/2`;
      document.getElementById('hudBossBar').style.width = clamp(Game.activeBoss.hp / Game.activeBoss.maxHp * 100, 0, 100) + '%';
      document.getElementById('hudBossHp').textContent = `${fmt(Game.activeBoss.hp)} / ${fmt(Game.activeBoss.maxHp)}`;
    } else bb.classList.add('hidden');
  },

  /* ==================== MODAL SHELL ==================== */
  openModalShell(type, title, maxW = 'max-w-6xl') {
    Input.keys = {}; Input.atk = false; Input.joyX = 0; Input.joyY = 0;
    if (Game.state !== 'MODAL') Game.prevStateBeforeModal = Game.state;
    Game.state = 'MODAL';
    this.currentModal = type;
    document.getElementById('modalTitle').textContent = title;
    const cont = document.getElementById('modalContainer');
    cont.className = `rpg-panel w-full ${maxW} max-h-[94vh] flex flex-col overflow-hidden`;
    document.getElementById('modalBackdrop').classList.remove('hidden');
  },

  closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
    this.currentModal = null;
    Game.state = Game.prevStateBeforeModal || 'SELECT';
    if (Game.state === 'SELECT') this.renderCharSelect();
    if (Game.state === 'PLAYING' && Game.p) {
      Account.computeHeroStats(Game.p.id);
      this.syncHeroHUD();
    }
    Account.save(false);
  },

  /* ==================== INVENTORY & 12-HERO EQUIPMENT MODAL ==================== */
  openInventory(heroId = Account.activeHeroId) {
    this.invHeroId = heroId || Account.activeHeroId;
    this.selectedItemRef = null;
    this.openModalShell('inv', `🎒 KHO ĐỒ & TRANG BỊ 12 TƯỚNG`, 'max-w-6xl');
    this.renderInventoryModal();
  },

  getSelectedItemObj() {
    if (!this.selectedItemRef) return null;
    if (this.selectedItemRef.source === 'bag') {
      return Account.bag.find(i => i.uid === this.selectedItemRef.uid) || null;
    }
    const hd = Account.heroes[this.invHeroId];
    const eq = hd.equip[this.selectedItemRef.slot];
    return (eq && eq.uid === this.selectedItemRef.uid) ? eq : null;
  },

  renderInventoryModal() {
    const hd = Account.heroes[this.invHeroId];
    const hDef = getHeroDef(this.invHeroId);
    const st = Account.computeHeroStats(this.invHeroId);
    document.getElementById('modalTitle').textContent = `🎒 KHO ĐỒ & TRANG BỊ 12 TƯỚNG — 🪙 ${fmt(Account.gold)} Vàng | ✨ ${fmt(Account.essence)} Tinh Chất`;

    let bagItems = Account.bag.filter(it => this.invFilter === 'all' || it.slot === this.invFilter);
    bagItems.sort((a, b) => this.invSort === 'cp' ? LootSys.itemCP(b) - LootSys.itemCP(a) : (b.rarity - a.rarity) || (LootSys.itemCP(b) - LootSys.itemCP(a)));
    const selItem = this.getSelectedItemObj();

    document.getElementById('modalBody').innerHTML = `
      <!-- 12-HERO SWITCHER STRIP -->
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b-2 border-[#372d52]">
        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
          ${HEROES.map(h => {
            const d = Account.heroes[h.id];
            const active = h.id === this.invHeroId;
            return `
              <button onclick="UI.switchInvHero('${h.id}')"
                      class="rpg-btn px-2 py-1 rounded-xl flex items-center gap-1.5 shrink-0 ${active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}">
                <canvas id="invMini_${h.id}" width="26" height="28" class="rounded bg-slate-950/70 shrink-0"></canvas>
                <div class="text-left leading-tight">
                  <div class="text-[11px] font-extrabold">${h.name}</div>
                  <div class="text-[9px] font-bold opacity-80">Lv.${d.level}</div>
                </div>
              </button>`;
          }).join('')}
        </div>
        ${this.invHeroId !== Account.activeHeroId || Game.prevStateBeforeModal === 'SELECT' ? `
          <button onclick="Game.enterBattle('${this.invHeroId}')" class="rpg-btn px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950 font-cartoon font-extrabold text-sm shrink-0">
            ⚔️ Dùng ${hDef.name} Ra Trận!
          </button>` : ''}
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <!-- LEFT COLUMN -->
        <div class="lg:col-span-5 flex flex-col gap-3">
          <div class="rpg-card p-3">
            <div class="flex items-center gap-3">
              <canvas id="invPaperdoll" width="110" height="122" class="rounded-xl bg-slate-950/90 border-2 border-[#372d52] shrink-0"></canvas>
              <div class="flex-1 min-w-0">
                <div class="font-cartoon text-xl font-extrabold text-amber-300 leading-tight">${hDef.name}</div>
                <div class="text-xs font-extrabold" style="color:${hDef.accent}">${hDef.title}</div>
                <div class="text-xs font-extrabold text-amber-200 mt-1">⚔️ Lực Chiến: <span class="text-amber-400">${fmt(st.cp)}</span></div>
                <div class="text-[11px] text-slate-300 mt-0.5">Cấp ${hd.level} (${fmt(hd.exp)}/${fmt(hd.expNext)} XP)</div>
                <div class="w-full h-2 bg-slate-950 rounded-full overflow-hidden mt-1 border border-slate-700">
                  <div class="h-full bg-amber-400" style="width:${clamp(hd.exp/hd.expNext*100,0,100)}%"></div>
                </div>
                <div class="flex gap-1.5 mt-2">
                  <button onclick="UI.autoEquipBest()" class="rpg-btn flex-1 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-extrabold">⚡ Tự Mặc Mạnh Nhất</button>
                  <button onclick="UI.unequipAll()" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-extrabold">🔓 Tháo Hết</button>
                </div>
              </div>
            </div>

            <!-- 6 Dedicated Equipment Slots -->
            <div class="grid grid-cols-3 gap-2 mt-3">
              ${EQUIP_SLOTS.map(sl => {
                const it = hd.equip[sl.key];
                const isSel = selItem && this.selectedItemRef.source === 'equip' && this.selectedItemRef.slot === sl.key;
                if (!it) {
                  return `
                    <div class="bg-slate-950/75 border-2 border-dashed border-slate-700 rounded-xl p-2 flex flex-col items-center justify-center min-h-[76px] text-slate-500">
                      ${getSlotVisualHTML(sl.key, '#475569', 24)}
                      <span class="text-[10px] font-bold mt-0.5">${sl.label}</span>
                      <span class="text-[9px]">(Trống)</span>
                    </div>`;
                }
                const rCol = RARITIES[it.rarity].color;
                return `
                  <div onclick="UI.selectItem('equip','${it.uid}','${sl.key}')"
                       class="bg-slate-950/90 border-2 rar-${it.rarity} rounded-xl p-1.5 cursor-pointer flex flex-col items-center justify-between min-h-[76px] transition ${isSel ? 'ring-2 ring-white scale-[1.02]' : 'hover:brightness-110'}">
                    <div class="w-full flex items-center justify-between text-[9px] font-black">
                      <span class="text-slate-400">${sl.label}</span>
                      <span class="text-amber-300">${it.enhance > 0 ? '+' + it.enhance : ''}</span>
                    </div>
                    ${getSlotVisualHTML(it, rCol, 26)}
                    <div class="text-[10px] font-extrabold truncate w-full text-center">${it.name}</div>
                  </div>`;
              }).join('')}
            </div>
          </div>

          <div class="rpg-card p-3">
            <div class="flex items-center justify-between mb-2">
              <span class="font-cartoon text-sm font-extrabold text-amber-300">📊 CHỈ SỐ THỰC TẾ</span>
              <span class="text-xs font-extrabold ${hd.statPts > 0 ? 'text-emerald-400' : 'text-slate-400'}">Điểm Tiềm Năng: ${hd.statPts}</span>
            </div>
            <div class="grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] bg-slate-950/75 p-2 rounded-xl border border-slate-800">
              <span>❤️ HP: <b class="text-rose-400">${fmt(st.maxHp)}</b></span>
              <span>⚔️ Công: <b class="text-amber-300">${fmt(st.atk)}</b></span>
              <span>🛡️ Thủ: <b class="text-sky-300">${fmt(st.def)}</b></span>
              <span>⚡ TĐánh: <b class="text-emerald-300">${st.atkSpd}/s</b></span>
              <span>💥 CMạng: <b class="text-yellow-300">${st.crit}%</b></span>
              <span>💢 STCM: <b class="text-orange-300">${st.critDmg}%</b></span>
              <span>👟 TChạy: <b class="text-cyan-300">${st.spd}</b></span>
              <span>🩸 HMáu: <b class="text-red-400">${st.lifesteal}%</b></span>
              <span>⏳ GHChiêu: <b class="text-purple-300">${st.cdr}%</b></span>
            </div>
            <div class="grid grid-cols-2 gap-1.5 mt-2 text-[11px]">
              ${[['str','STR (+ATK/+STCM)'],['agi','AGI (+TĐánh/+CM)'],['int','INT (+ATK/+GHC)'],['vit','VIT (+HP/+DEF)']].map(([k, lbl]) => `
                <div class="flex items-center justify-between bg-slate-950/75 px-2.5 py-1 rounded-lg border border-slate-800">
                  <span>${lbl}: <b class="text-amber-300">${hd.alloc[k]}</b></span>
                  <button onclick="UI.allocStat('${k}')" ${hd.statPts <= 0 ? 'disabled' : ''} class="rpg-btn px-2 py-0.2 rounded bg-emerald-500 text-slate-950 font-black">+</button>
                </div>`).join('')}
            </div>
          </div>
        </div>

        <!-- RIGHT COLUMN -->
        <div class="lg:col-span-7 flex flex-col gap-3">
          <div class="rpg-card p-3 flex flex-col">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div class="font-cartoon text-base font-extrabold text-purple-300">🎒 TÚI ĐỒ DÙNG CHUNG (${Account.bag.length}/60)</div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button onclick="UI.setInvSort('${this.invSort === 'cp' ? 'rar' : 'cp'}')" class="rpg-btn px-2.5 py-1 rounded-lg bg-slate-700 text-slate-100 text-[11px] font-extrabold">
                  🔃 Xếp: ${this.invSort === 'cp' ? 'Lực Chiến' : 'Độ Hiếm'}
                </button>
                <button onclick="UI.salvageBulk(2)" class="rpg-btn px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold">
                  ♻️ Phân Giải (≤ Tinh Anh)
                </button>
              </div>
            </div>

            <div class="flex flex-wrap gap-1 mb-2">
              ${[{ key: 'all', label: 'Tất cả' }, ...EQUIP_SLOTS].map(f => `
                <button onclick="UI.setInvFilter('${f.key}')"
                        class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${this.invFilter === f.key ? 'bg-amber-400 text-slate-950 border-[#14101f]' : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'}">
                  ${f.icon || ''} ${f.label}
                </button>`).join('')}
            </div>

            <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 max-h-[245px] overflow-y-auto pr-1">
              ${bagItems.length === 0
                ? `<div class="col-span-full text-center py-8 text-xs text-slate-400">Không có trang bị nào trong mục này. Ra trận đánh quái hoặc ghé Cửa Hàng!</div>`
                : bagItems.map(it => {
                  const isSel = selItem && this.selectedItemRef.source === 'bag' && this.selectedItemRef.uid === it.uid;
                  const eqCur = hd.equip[it.slot];
                  const better = LootSys.itemCP(it) > LootSys.itemCP(eqCur);
                  return `
                    <div onclick="UI.selectItem('bag','${it.uid}','${it.slot}')"
                         class="bg-slate-950/90 border-2 rar-${it.rarity} rounded-xl p-1.5 cursor-pointer flex flex-col items-center justify-between min-h-[78px] relative transition ${isSel ? 'ring-2 ring-white scale-[1.03]' : 'hover:brightness-110'}">
                      <div class="w-full flex items-center justify-between text-[9px] font-black">
                        <span>${it.locked ? '🔒' : 'iLv' + it.level}</span>
                        <span class="${better ? 'text-emerald-400' : 'text-amber-300'}">${better ? '▲' : ''}${it.enhance > 0 ? '+' + it.enhance : ''}</span>
                      </div>
                      ${getSlotVisualHTML(it, RARITIES[it.rarity].color, 26)}
                      <div class="text-[10px] font-extrabold truncate w-full text-center">${it.name}</div>
                    </div>`;
                }).join('')}
            </div>
          </div>

          <div class="rpg-card p-3 flex-1">
            ${this.renderInspectorHTML(selItem, hd)}
          </div>
        </div>
      </div>
    `;
  },

  renderInspectorHTML(item, hd) {
    if (!item) {
      return `<div class="h-full flex flex-col items-center justify-center py-6 text-slate-400 text-xs text-center">
        <div class="text-2xl mb-1">🔍</div>
        Bấm vào bất kỳ trang bị nào (đang mặc hoặc trong túi) để so sánh chỉ số, cường hóa (+0 → +20) hoặc tẩy dòng!
      </div>`;
    }
    const rar = RARITIES[item.rarity];
    const isBag = this.selectedItemRef.source === 'bag';
    const equippedInSlot = hd.equip[item.slot];
    const cp = LootSys.itemCP(item);
    const eqCp = LootSys.itemCP(equippedInSlot);
    const cpDiff = cp - eqCp;
    const enhGold = (item.enhance + 1) * 180;
    const enhEss = (item.enhance + 1) * 15;

    let compHTML = '';
    if (isBag) {
      const mNew = LootSys.itemStatsMap(item);
      const mCur = LootSys.itemStatsMap(equippedInSlot);
      const keys = [
        ['atk', 'Công'], ['hp', 'Máu'], ['def', 'Thủ'], ['crit', 'Chí Mạng', '%'],
        ['critDmg', 'ST Chí Mạng', '%'], ['atkSpd', 'Tốc Đánh', '%'], ['spd', 'Tốc Chạy'],
        ['lifesteal', 'Hút Máu', '%'], ['cdr', 'Giảm Hồi Chiêu', '%']
      ];
      const diffs = [];
      for (const [k, lbl, sfx = ''] of keys) {
        const d = Math.round((mNew[k] - mCur[k]) * 10) / 10;
        if (d !== 0) diffs.push(`<span class="${d > 0 ? 'text-emerald-400' : 'text-rose-400'} font-extrabold">${d > 0 ? '▲ +' : '▼ '}${d}${sfx} ${lbl}</span>`);
      }
      compHTML = `
        <div class="mt-2 p-2 rounded-lg bg-slate-950/85 border border-slate-800 text-[11px]">
          <div class="text-slate-400 font-bold mb-1">So với đồ ${getHeroDef(hd.id).name} đang mặc (${equippedInSlot ? equippedInSlot.name : 'Trống'}):
            <b class="${cpDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${cpDiff >= 0 ? '▲ +' : '▼ '}${cpDiff} LC</b>
          </div>
          <div class="flex flex-wrap gap-x-3 gap-y-0.5">${diffs.length ? diffs.join('') : '<span class="text-slate-500">Chỉ số tương đương</span>'}</div>
        </div>`;
    }

    return `
      <div class="flex flex-col sm:flex-row gap-3 justify-between">
        <div class="flex-1">
          <div class="flex items-center gap-2">
            <div class="p-1.5 rounded-xl bg-slate-950 border-2 rar-${item.rarity}">${getSlotVisualHTML(item, rar.color, 32)}</div>
            <div>
              <div class="font-cartoon text-lg font-extrabold leading-tight" style="color:${rar.color}">
                ${item.name} ${item.enhance > 0 ? `+${item.enhance}` : ''} ${item.locked ? '🔒' : ''}
              </div>
              <div class="text-[11px] font-bold text-slate-300">
                ${rar.name} • ${EQUIP_SLOTS.find(s => s.key === item.slot).label}${item.subType ? ' (' + item.subType + ')' : ''} • iLv.${item.level} • <b class="text-amber-300">⚔️ ${cp} LC</b>
              </div>
            </div>
          </div>

          <div class="mt-2 text-sm font-extrabold text-amber-300">
            ★ ${item.mainStat.label}: +${LootSys.effMain(item)}${item.mainStat.sfx}
          </div>
          <div class="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-slate-200">
            ${item.substats.map(s => `<div>• +${s.val}${s.sfx} ${s.label}</div>`).join('')}
          </div>
          ${item.uniqueDesc ? `<div class="mt-2 p-2 rounded-lg bg-orange-950/75 border border-orange-500/60 text-xs font-extrabold text-orange-300">${item.uniqueDesc}</div>` : ''}
          ${compHTML}
        </div>

        <div class="flex sm:flex-col flex-wrap gap-1.5 sm:w-44 shrink-0 justify-end">
          ${isBag
            ? `<button onclick="UI.equipSelected()" class="rpg-btn py-2 px-3 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold">⚔️ Mặc Cho ${getHeroDef(hd.id).name}</button>`
            : `<button onclick="UI.unequipSelected()" class="rpg-btn py-2 px-3 rounded-xl bg-slate-600 text-white text-xs font-extrabold">📤 Tháo Về Túi</button>`
          }
          <button onclick="UI.enhanceSelected()" ${item.enhance >= 20 ? 'disabled' : ''} class="rpg-btn py-1.5 px-3 rounded-xl bg-amber-400 text-slate-950 text-[11px] font-extrabold">
            🔨 Cường Hóa +${item.enhance + 1}<br><span class="text-[10px]">🪙${fmt(enhGold)} ✨${fmt(enhEss)}</span>
          </button>
          <button onclick="UI.rerollSelected()" class="rpg-btn py-1.5 px-3 rounded-xl bg-cyan-400 text-slate-950 text-[11px] font-extrabold">
            🎲 Tẩy Dòng (✨35)
          </button>
          <div class="flex gap-1.5">
            <button onclick="UI.toggleLockSelected()" class="rpg-btn flex-1 py-1.5 rounded-xl bg-slate-700 text-slate-100 text-[11px] font-extrabold">
              ${item.locked ? '🔓 Mở' : '🔒 Khóa'}
            </button>
            ${isBag ? `
              <button onclick="UI.salvageSelected()" ${item.locked ? 'disabled' : ''} class="rpg-btn flex-1 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-extrabold">
                ♻️ +${rar.salvage}✨
              </button>` : ''}
          </div>
        </div>
      </div>
    `;
  },

  switchInvHero(id) { this.invHeroId = id; this.selectedItemRef = null; SFX.play('equip'); this.renderInventoryModal(); },
  setInvFilter(f) { this.invFilter = f; this.renderInventoryModal(); },
  setInvSort(s) { this.invSort = s; this.renderInventoryModal(); },
  selectItem(source, uid, slot) { this.selectedItemRef = { source, uid, slot }; this.renderInventoryModal(); },

  allocStat(k) {
    const hd = Account.heroes[this.invHeroId];
    if (hd.statPts <= 0) return;
    hd.statPts--; hd.alloc[k]++;
    Account.computeHeroStats(this.invHeroId);
    SFX.play('equip'); this.renderInventoryModal();
  },

  equipSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    const hd = Account.heroes[this.invHeroId];
    const idx = Account.bag.findIndex(x => x.uid === it.uid);
    if (idx < 0) return;
    const old = hd.equip[it.slot];
    Account.bag.splice(idx, 1);
    hd.equip[it.slot] = it;
    if (old) Account.bag.push(old);
    this.selectedItemRef = { source: 'equip', uid: it.uid, slot: it.slot };
    Account.computeHeroStats(this.invHeroId);
    SFX.play('equip'); this.renderInventoryModal();
  },

  unequipSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (Account.bag.length >= 60) return this.toast('Túi đồ đã đầy (60/60)!', 'text-rose-400');
    const hd = Account.heroes[this.invHeroId];
    hd.equip[it.slot] = null;
    Account.bag.push(it);
    this.selectedItemRef = { source: 'bag', uid: it.uid, slot: it.slot };
    Account.computeHeroStats(this.invHeroId);
    SFX.play('equip'); this.renderInventoryModal();
  },

  autoEquipBest() {
    const hd = Account.heroes[this.invHeroId];
    let changed = 0;
    for (const sl of EQUIP_SLOTS) {
      let bestIdx = -1, bestCp = LootSys.itemCP(hd.equip[sl.key]);
      Account.bag.forEach((it, i) => {
        if (it.slot === sl.key && LootSys.itemCP(it) > bestCp) { bestCp = LootSys.itemCP(it); bestIdx = i; }
      });
      if (bestIdx >= 0) {
        const chosen = Account.bag.splice(bestIdx, 1)[0];
        if (hd.equip[sl.key]) Account.bag.push(hd.equip[sl.key]);
        hd.equip[sl.key] = chosen;
        changed++;
      }
    }
    Account.computeHeroStats(this.invHeroId);
    SFX.play('lvl');
    this.toast(changed ? `⚡ Đã tự động mặc ${changed} món mạnh nhất cho ${getHeroDef(hd.id).name}!` : 'Đang mặc trang bị mạnh nhất rồi!', 'text-emerald-300');
    this.selectedItemRef = null;
    this.renderInventoryModal();
  },

  unequipAll() {
    const hd = Account.heroes[this.invHeroId];
    let count = 0;
    for (const sl of EQUIP_SLOTS) {
      if (hd.equip[sl.key] && Account.bag.length < 60) {
        Account.bag.push(hd.equip[sl.key]);
        hd.equip[sl.key] = null;
        count++;
      }
    }
    Account.computeHeroStats(this.invHeroId);
    this.selectedItemRef = null;
    if (count) SFX.play('equip');
    this.renderInventoryModal();
  },

  enhanceSelected() {
    const it = this.getSelectedItemObj(); if (!it || it.enhance >= 20) return;
    const g = (it.enhance + 1) * 180, e = (it.enhance + 1) * 15;
    if (Account.gold < g || Account.essence < e) return this.toast('Không đủ Vàng hoặc Tinh Chất!', 'text-rose-400');
    Account.gold -= g; Account.essence -= e; it.enhance++;
    Account.progress.enhances++;
    Account.computeHeroStats(this.invHeroId);
    SFX.play('lvl');
    this.toast(`🔨 Cường hóa ${it.name} lên +${it.enhance}!`, 'text-amber-300');
    this.renderInventoryModal();
  },

  rerollSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    if (Account.essence < 35) return this.toast('Cần 35 Tinh Chất để tẩy dòng!', 'text-rose-400');
    Account.essence -= 35;
    const rar = RARITIES[it.rarity];
    const pool = [...SUBSTAT_POOL].sort(() => Math.random() - 0.5);
    it.substats = [];
    for (let i = 0; i < rar.subs; i++) {
      const a = pool[i % pool.length];
      const v = a.sfx === '%'
        ? Math.max(1, Math.round(rand(a.min, a.max) * (0.7 + rar.mult * 0.35) * 10) / 10)
        : Math.max(1, Math.round(rand(a.min, a.max) * rar.mult * 0.55 * (1 + it.level * 0.04)));
      it.substats.push({ key: a.key, label: a.label, val: v, sfx: a.sfx });
    }
    Account.computeHeroStats(this.invHeroId);
    SFX.play('skill');
    this.renderInventoryModal();
  },

  toggleLockSelected() {
    const it = this.getSelectedItemObj(); if (!it) return;
    it.locked = !it.locked;
    this.renderInventoryModal();
  },

  salvageSelected() {
    const it = this.getSelectedItemObj(); if (!it || it.locked) return;
    const idx = Account.bag.findIndex(x => x.uid === it.uid);
    if (idx < 0) return;
    Account.bag.splice(idx, 1);
    const gain = RARITIES[it.rarity].salvage;
    Account.essence += gain;
    this.selectedItemRef = null;
    SFX.play('equip');
    this.toast(`♻️ Phân giải nhận +${gain} Tinh Chất!`, 'text-cyan-300');
    this.renderInventoryModal();
  },

  salvageBulk(maxRar) {
    let gain = 0, cnt = 0;
    Account.bag = Account.bag.filter(it => {
      if (!it.locked && it.rarity <= maxRar) { gain += RARITIES[it.rarity].salvage; cnt++; return false; }
      return true;
    });
    if (cnt > 0) {
      Account.essence += gain;
      this.selectedItemRef = null;
      SFX.play('loot', 2);
      this.toast(`♻️ Đã phân giải ${cnt} món chưa khóa nhận +${gain} Tinh Chất!`, 'text-cyan-300');
      this.renderInventoryModal();
    } else {
      this.toast('Không có món đồ chưa khóa ≤ Tinh Anh nào để phân giải.', 'text-slate-300');
    }
  },

  /* ==================== SHOP & MYTHIC FORGE MODAL ==================== */
  openShopModal() {
    this.openModalShell('shop', `🏪 CỬA HÀNG & LÒ RÈN HUYỀN THOẠI — 🪙${fmt(Account.gold)} | ✨${fmt(Account.essence)}`, 'max-w-4xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5">
          <div>
            <div class="text-2xl mb-1">🧪</div>
            <div class="font-cartoon text-lg font-extrabold text-rose-300">Túi Bình Máu (x3 Bình)</div>
            <p class="text-slate-300">Bổ sung 3 Bình Máu dự trữ (Hiện có: <b>${Account.potions}/20</b>).</p>
          </div>
          <button onclick="UI.buyShop('pot')" class="rpg-btn py-2 rounded-xl bg-rose-500 text-white font-extrabold">Mua — 🪙 250 Vàng</button>
        </div>

        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-purple-400/70">
          <div>
            <div class="text-2xl mb-1">🎁</div>
            <div class="font-cartoon text-lg font-extrabold text-purple-300">Rương Bí Ẩn Sử Thi+</div>
            <p class="text-slate-300">Mở ngẫu nhiên 1 trang bị từ <b>Sử Thi → Nguyên Sơ</b> theo cấp tướng hiện tại.</p>
          </div>
          <button onclick="UI.buyShop('epic')" class="rpg-btn py-2 rounded-xl bg-purple-500 text-white font-extrabold">Mở Rương — 🪙 900 Vàng</button>
        </div>

        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 border-amber-400/80">
          <div>
            <div class="text-2xl mb-1">👑</div>
            <div class="font-cartoon text-lg font-extrabold text-amber-300">Rương Hoàng Kim Huyền Thoại+</div>
            <p class="text-slate-300">Đảm bảo phẩm chất <b>Huyền Thoại → Nguyên Sơ</b> với tỉ lệ Thần Thoại cao!</p>
          </div>
          <button onclick="UI.buyShop('legend')" class="rpg-btn py-2 rounded-xl bg-amber-400 text-slate-950 font-extrabold">Mở Rương — 🪙 2.400 + ✨ 120</button>
        </div>

        <div class="rpg-card p-3.5 flex flex-col justify-between gap-2.5 rar-5 bg-gradient-to-br from-orange-950/75 to-slate-950/90">
          <div class="flex items-center gap-3">
            <img src="assets/weapons/inferno_blade.png" alt="Hỏa Ngục Đại Kiếm" class="w-16 h-16 object-contain shrink-0 drop-shadow-[0_0_10px_#fb923c]">
            <div>
              <div class="font-cartoon text-lg font-extrabold text-orange-300">Rèn Hỏa Ngục Đại Kiếm</div>
              <p class="text-[11px] text-orange-100">Vũ khí <b>Thần Thoại độc nhất</b>! Đòn đánh thiêu đốt & mỗi 3 đòn phóng Sóng Lửa Dung Nham!</p>
            </div>
          </div>
          <button onclick="UI.buyShop('inferno')" class="rpg-btn py-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 text-white font-extrabold">🔥 Rèn Vũ Khí — 🪙 5.000 + ✨ 400</button>
        </div>
      </div>`;
  },

  buyShop(kind) {
    const lv = Account.heroes[Account.activeHeroId] ? Account.heroes[Account.activeHeroId].level : 1;
    if (kind === 'pot') {
      if (Account.gold < 250) return this.toast('Không đủ 250 Vàng!', 'text-rose-400');
      if (Account.potions >= 20) return this.toast('Bình máu đã đầy (20/20)!', 'text-amber-300');
      Account.gold -= 250; Account.potions = Math.min(20, Account.potions + 3);
      SFX.play('equip'); this.toast('🧪 Đã mua +3 Bình Máu!', 'text-emerald-300');
    } else if (kind === 'epic') {
      if (Account.bag.length >= 60) return this.toast('Túi đồ đã đầy (60/60)!', 'text-rose-400');
      if (Account.gold < 900) return this.toast('Không đủ 900 Vàng!', 'text-rose-400');
      Account.gold -= 900;
      const it = LootSys.generate(Math.max(lv, 3), null, 3, 50);
      Account.bag.push(it); SFX.play('loot', it.rarity);
      this.toast(`🎁 Nhận được: [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-purple-300');
    } else if (kind === 'legend') {
      if (Account.bag.length >= 60) return this.toast('Túi đồ đã đầy (60/60)!', 'text-rose-400');
      if (Account.gold < 2400 || Account.essence < 120) return this.toast('Cần 2.400 Vàng + 120 Tinh Chất!', 'text-rose-400');
      Account.gold -= 2400; Account.essence -= 120;
      const it = LootSys.generate(Math.max(lv, 6), null, 4, 140);
      Account.bag.push(it); SFX.play('loot', it.rarity);
      this.toast(`👑 Nhận được: [${RARITIES[it.rarity].name}] ${it.name}!`, 'text-amber-300');
    } else if (kind === 'inferno') {
      if (Account.bag.length >= 60) return this.toast('Túi đồ đã đầy (60/60)!', 'text-rose-400');
      if (Account.gold < 5000 || Account.essence < 400) return this.toast('Cần 5.000 Vàng + 400 Tinh Chất!', 'text-rose-400');
      Account.gold -= 5000; Account.essence -= 400;
      const it = LootSys.createUnique('inferno_blade', Math.max(lv, 15));
      Account.bag.push(it); SFX.play('lvl');
      this.toast('🔥 ĐÃ RÈN THÀNH CÔNG HỎA NGỤC ĐẠI KIẾM! Vào Kho Đồ để trang bị!', 'text-orange-300');
    }
    Account.save(false);
    this.openShopModal();
  },

  /* ==================== QUESTS & BOUNTIES MODAL ==================== */
  openQuestModal() {
    this.openModalShell('quest', '📜 NHIỆM VỤ & THÀNH TỰU HÀNH TRÌNH', 'max-w-4xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="space-y-2.5 text-xs">
        ${QUEST_DEFS.map(q => {
          const cur = Math.min(q.target, Account.progress[q.statKey] || 0);
          const done = cur >= q.target;
          const claimed = !!Account.claimedQuests[q.id];
          const pct = Math.round((cur / q.target) * 100);
          return `
            <div class="rpg-card p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${claimed ? 'opacity-60' : done ? 'border-amber-400' : ''}">
              <div class="flex-1 w-full">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-cartoon text-base font-extrabold ${claimed ? 'text-slate-400 line-through' : 'text-amber-300'}">${q.title}</span>
                  <span class="font-extrabold ${done ? 'text-emerald-400' : 'text-sky-300'}">${cur} / ${q.target}</span>
                </div>
                <p class="text-slate-300 mt-0.5">${q.desc}</p>
                <div class="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-700 mt-1.5">
                  <div class="h-full ${done ? 'bg-emerald-400' : 'bg-sky-400'}" style="width:${pct}%"></div>
                </div>
                <div class="text-[11px] font-extrabold text-amber-200 mt-1">🎁 Phần thưởng: ${q.rewardText}</div>
              </div>
              <button onclick="UI.claimQuestBtn('${q.id}')" ${!done || claimed ? 'disabled' : ''}
                      class="rpg-btn px-4 py-2 rounded-xl shrink-0 font-extrabold ${claimed ? 'bg-slate-700 text-slate-400' : done ? 'bg-gradient-to-b from-amber-300 to-orange-500 text-slate-950' : 'bg-slate-800 text-slate-400'}">
                ${claimed ? '✓ Đã Nhận' : done ? '🎁 Nhận Thưởng' : 'Đang Làm'}
              </button>
            </div>`;
        }).join('')}
      </div>`;
  },

  claimQuestBtn(qid) {
    if (Account.claimQuest(qid)) this.openQuestModal();
  },

  /* ==================== WORLD MAP, PAUSE & SAVE MODALS ==================== */
  openMapModal() {
    this.openModalShell('map', '🗺️ BẢN ĐỒ THẾ GIỚI (9.000 x 9.000) & CẤP THẾ GIỚI', 'max-w-4xl');
    document.getElementById('modalBody').innerHTML = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="rpg-card p-3 space-y-2 text-xs">
          <h3 class="font-cartoon text-lg text-sky-300 font-extrabold">6 Vùng Đất & Trạm Dịch Chuyển</h3>
          ${BIOMES.map(b => `
            <div class="flex items-center justify-between bg-slate-950/85 p-2.5 rounded-xl border border-slate-800 gap-2">
              <div class="flex items-center gap-2 min-w-0">
                ${b.bossSprite ? `<img src="assets/bosses/${b.bossSprite}.png" class="w-10 h-10 object-contain rounded bg-slate-900 p-0.5 shrink-0">` : ''}
                <div class="min-w-0">
                  <div class="font-extrabold truncate" style="color:${b.accent}">${b.icon} ${b.name} (Lv ${b.lvMin}–${b.lvMax})</div>
                  <div class="text-[11px] text-slate-400 truncate">Boss: ${b.bossName}</div>
                </div>
              </div>
              <div class="flex gap-1 shrink-0">
                <button onclick="UI.fastTravel(${b.wp.x},${b.wp.y})" class="rpg-btn px-2.5 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-extrabold">Trại</button>
                <button onclick="UI.fastTravel(${b.bossPos.x},${b.bossPos.y + 360})" class="rpg-btn px-2 py-1.5 rounded-lg bg-rose-600 text-white font-extrabold" title="Dịch chuyển tới gần Boss">☠️</button>
              </div>
            </div>`).join('')}
        </div>
        <div class="rpg-card p-3">
          <h3 class="font-cartoon text-lg text-purple-300 font-extrabold mb-1">Cấp Thế Giới (World Tier 1–10)</h3>
          <p class="text-xs text-slate-300 mb-3">Đánh bại <b>Chúa Tể Hư Không</b> để mở khóa Cấp Thế Giới tiếp theo (+May mắn rơi đồ Nguyên Sơ & EXP).</p>
          <div class="grid grid-cols-2 gap-2 text-xs">
            ${Array.from({ length: 10 }, (_, i) => i + 1).map(w => `
              <button onclick="UI.setWT(${w})" ${w > Account.maxWorldTier ? 'disabled' : ''}
                      class="rpg-btn py-2 rounded-xl font-extrabold ${w === Account.worldTier ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'}">
                World Tier ${w} ${w > Account.maxWorldTier ? '🔒' : w === Account.worldTier ? '✓' : ''}
              </button>`).join('')}
          </div>
        </div>
      </div>`;
  },

  fastTravel(x, y) {
    if (Game.p) {
      Game.p.x = x; Game.p.y = y;
      Game.camX = x; Game.camY = y;
      Game.enemies = []; Game.eProjs = []; Game.telegraphs = []; Game.activeBoss = null;
    }
    this.closeModal();
    this.toast('🌀 Đã dịch chuyển thành công!', 'text-sky-300');
  },

  setWT(w) {
    Account.worldTier = w;
    Game.enemies = []; Game.activeBoss = null;
    this.toast(`🌌 Đã chuyển sang World Tier ${w}!`, 'text-purple-300');
    this.openMapModal();
  },

  openPause() {
    this.openModalShell('pause', '⏸️ TẠM DỪNG TRÒ CHƠI', 'max-w-sm');
    document.getElementById('modalBody').innerHTML = `
      <div class="flex flex-col gap-2.5">
        <button onclick="UI.closeModal()" class="rpg-btn py-2.5 rounded-xl bg-amber-400 text-slate-950 font-cartoon font-extrabold text-lg">▶ Tiếp Tục Chiến Đấu</button>
        <button onclick="UI.openInventory(Account.activeHeroId)" class="rpg-btn py-2.5 rounded-xl bg-purple-600 text-white font-extrabold text-sm">🎒 Kho Đồ & Trang Bị 12 Tướng</button>
        <button onclick="UI.openShopModal()" class="rpg-btn py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm">🏪 Cửa Hàng & Lò Rèn</button>
        <button onclick="UI.openQuestModal()" class="rpg-btn py-2.5 rounded-xl bg-sky-500 text-slate-950 font-extrabold text-sm">📜 Nhiệm Vụ Hành Trình</button>
        <button onclick="Game.returnToSelect()" class="rpg-btn py-2.5 rounded-xl bg-indigo-600 text-white font-extrabold text-sm">👥 Đổi Tướng / Màn Hình Chọn</button>
        <button onclick="Account.save(true)" class="rpg-btn py-2 rounded-xl bg-slate-700 text-slate-100 font-extrabold text-xs">💾 Lưu Tiến Trình Ngay</button>
      </div>`;
  },

  openSaveModal() {
    this.openModalShell('save', '💾 QUẢN LÝ SAVE (LƯU 12 TƯỚNG + KHO ĐỒ + NHIỆM VỤ)', 'max-w-xl');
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
      box.value = btoa(unescape(encodeURIComponent(raw)));
      box.select();
      try { document.execCommand('copy'); } catch (e) {}
      this.toast('📤 Đã xuất và sao chép mã Save!', 'text-amber-300');
    }
  },

  importSave() {
    const box = document.getElementById('saveTextBox');
    if (!box || !box.value.trim()) return;
    try {
      const json = decodeURIComponent(escape(atob(box.value.trim())));
      JSON.parse(json);
      localStorage.setItem(Account.KEY, json);
      Account.load();
      this.closeModal();
      if (Game.state === 'SELECT') this.renderCharSelect();
      else Game.enterBattle(Account.activeHeroId);
      this.toast('📥 Nhập mã Save thành công!', 'text-emerald-300');
    } catch (e) {
      this.toast('❌ Mã Save không hợp lệ!', 'text-rose-400');
    }
  },

  resetSaveConfirm() {
    if (!confirm('Bạn có chắc muốn xóa toàn bộ tiến trình và bắt đầu lại từ đầu không?')) return;
    localStorage.removeItem(Account.KEY);
    localStorage.removeItem(Account.LEGACY_KEY);
    Account.createFresh();
    Account.save(false);
    this.closeModal();
    Game.returnToSelect();
    this.toast('🗑️ Đã khởi tạo lại dữ liệu mới!', 'text-amber-300');
  }
};

window.onload = () => Game.init();
