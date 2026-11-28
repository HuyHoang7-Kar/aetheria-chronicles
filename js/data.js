/* ============================================================================
   AETHERIA CHRONICLES v4.0 — CORE GAME DATA
   12 Playable Heroes • 6 Biomes • 6 Equip Slots • 7 Rarities • Mythic Uniques • Quests
   ============================================================================ */
const WORLD_SIZE = 9000;
const INK = '#14101f';

const ROLE_GROUPS = [
  { key: 'all',      label: 'Tất cả (12)', icon: '⚔️' },
  { key: 'fighter',  label: 'Đấu Sĩ',      icon: '🛡️' },
  { key: 'assassin', label: 'Sát Thủ',     icon: '🗡️' },
  { key: 'mage',     label: 'Pháp Sư',     icon: '🔮' },
  { key: 'ranger',   label: 'Xạ Thủ',      icon: '🏹' },
  { key: 'summoner', label: 'Triệu Hồi',   icon: '💀' }
];

const HEROES = [
  {
    id: 'kael', name: 'Kael', title: 'Hiệp Sĩ Thánh Quang', role: 'Đấu Sĩ Cân Bằng', roleKey: 'fighter',
    asset: 'assets/heroes/kael.png',
    matchKeywords: ['paladin', 'kael', 'knight', 'brave', 'silver'],
    weaponPref: 'Kiếm', accent: '#60a5fa',
    passive: 'Ý Chí Thánh Quang: Giảm 12% sát thương nhận vào & hồi nhẹ mỗi đòn đánh trúng.',
    base: { hp: 290, atk: 27, def: 15, crit: 14, critDmg: 170, atkSpd: 1.25, spd: 256 },
    skills: {
      Q: { name: 'Trảm Thánh Quang', icon: '⚡', cd: 4.0, desc: 'Phóng sóng kiếm ánh sáng xuyên kẻ địch gây 260% ATK.' },
      E: { name: 'Khiên Thánh Bảo Hộ', icon: '🛡️', cd: 7.0, desc: 'Tạo Khiên 32% HP, hồi 20% HP và đẩy lùi + gây 185% ATK xung quanh.' },
      R: { name: 'Thiên Phạt Kiếm Trận', icon: '⚔️', cd: 14.0, desc: 'Triệu hồi 5 thanh Thánh Kiếm giáng xuống liên tiếp gây 520% ATK.' }
    }
  },
  {
    id: 'vesper', name: 'Vesper', title: 'Sát Thủ Bóng Đêm', role: 'Tốc Đánh / Chí Mạng', roleKey: 'assassin',
    asset: 'assets/heroes/vesper.png',
    matchKeywords: ['assassin', 'rogue', 'vesper', 'shadow', 'nimble', 'indi'],
    weaponPref: 'Song Đao', accent: '#22d3ee',
    passive: 'Mắt Sát Thủ: +10% Chí Mạng và tăng tốc chạy 25% sau khi hạ quái.',
    base: { hp: 230, atk: 26, def: 9, crit: 25, critDmg: 198, atkSpd: 1.56, spd: 282 },
    skills: {
      Q: { name: 'Phi Tiêu Bóng Đêm', icon: '✴️', cd: 3.2, desc: 'Phóng quạt 5 phi tiêu xuyên thấu gây 165% ATK mỗi tiêu.' },
      E: { name: 'Ảnh Bộ Tàng Hình', icon: '👤', cd: 6.5, desc: 'Dịch chuyển nhanh, để phân thân nổ 220% ATK & tăng +45% Chí Mạng (4s).' },
      R: { name: 'Mưa Kiếm Tử Thần', icon: '💀', cd: 13.5, desc: 'Liên trảm bóng đêm cực nhanh quanh bản thân gây 550% ATK.' }
    }
  },
  {
    id: 'lyra', name: 'Lyra', title: 'Pháp Sư Nguyên Tố', role: 'Phép Thuật / AoE', roleKey: 'mage',
    asset: 'assets/heroes/lyra.png',
    matchKeywords: ['mage', 'lyra', 'arcane', 'wizard', 'mystical', 'poin'],
    weaponPref: 'Trượng', accent: '#c084fc',
    passive: 'Tinh Tú Cộng Hưởng: Giảm 10% hồi chiêu & tăng 15% bán kính phép thuật.',
    base: { hp: 215, atk: 31, def: 8, crit: 15, critDmg: 175, atkSpd: 1.22, spd: 250 },
    skills: {
      Q: { name: 'Cầu Tinh Tú', icon: '🔮', cd: 3.8, desc: 'Bắn cầu tinh tú tự tìm mục tiêu và nổ AoE gây 285% ATK.' },
      E: { name: 'Vòng Xoáy Không Gian', icon: '🌀', cd: 7.5, desc: 'Tạo hố trọng lực kéo toàn bộ quái vào tâm & đốt liên tục (3.5s).' },
      R: { name: 'Mưa Thiên Thạch', icon: '☄️', cd: 15.0, desc: 'Gọi 5 thiên thạch khổng lồ giáng xuống gây 570% ATK + Thiêu Đốt.' }
    }
  },
  {
    id: 'sylvan', name: 'Sylvan', title: 'Cung Thủ Rừng Xanh', role: 'Xạ Thủ / Cơ Động', roleKey: 'ranger',
    asset: 'assets/heroes/sylvan.png',
    matchKeywords: ['ranger', 'elven', 'sylvan', 'elf', 'archer', 'agile', 'emerald'],
    weaponPref: 'Cung', accent: '#4ade80',
    passive: 'Gió Rừng Xanh: Tăng 12% Tốc Đánh, Tốc Chạy và đòn bắn xuyên 2 mục tiêu.',
    base: { hp: 225, atk: 25, def: 9, crit: 20, critDmg: 186, atkSpd: 1.48, spd: 274 },
    skills: {
      Q: { name: 'Tiễn Xuyên Phá', icon: '🏹', cd: 3.5, desc: 'Bắn mũi tên siêu tốc xuyên mọi mục tiêu trên đường thẳng gây 295% ATK.' },
      E: { name: 'Bẫy Dây Leo & Nhảy Lùi', icon: '🍃', cd: 6.0, desc: 'Nhảy lùi né đòn an toàn và đặt bẫy dây leo trói chân + gây 225% ATK.' },
      R: { name: 'Bão Mưa Tên', icon: '🌧️', cd: 14.0, desc: 'Trút mưa tên liên tục 3 giây xuống vùng mục tiêu gây tổng 560% ATK.' }
    }
  },
  {
    id: 'morwen', name: 'Morwen', title: 'Triệu Hồi Sư Tử Linh', role: 'Triệu Hồi / Độc DoT', roleKey: 'summoner',
    asset: 'assets/heroes/morwen.png',
    matchKeywords: ['necromancer', 'morwen', 'skull', 'bone', 'sinister'],
    weaponPref: 'Lưỡi Hái', accent: '#84cc16',
    passive: 'Khế Ước Tử Linh: Đòn đánh kèm Độc rỉa máu và cường hóa Chiến Binh Xương.',
    base: { hp: 240, atk: 28, def: 10, crit: 14, critDmg: 170, atkSpd: 1.22, spd: 252 },
    skills: {
      Q: { name: 'Linh Hồn Đeo Bám', icon: '💀', cd: 3.8, desc: 'Thả 3 đầu lâu nguyền rủa tự đuổi quái gây 155% ATK + Trúng Độc.' },
      E: { name: 'Triệu Hồi Đội Quân Xương', icon: '🦴', cd: 9.0, desc: 'Triệu hồi 3 Chiến Binh Xương đồng minh tự lao vào chém quái trong 20s!' },
      R: { name: 'Vòng Tròn Tử Thần', icon: '☠️', cd: 15.0, desc: 'Mở pháp trận tử khí cực lớn rút máu quái liên tục và hồi máu cho Morwen.' }
    }
  },
  {
    id: 'ragnar', name: 'Ragnar', title: 'Cuồng Chiến Sĩ', role: 'Chống Chịu / Cuồng Nộ', roleKey: 'fighter',
    asset: 'assets/heroes/ragnar.png',
    matchKeywords: ['berserker', 'ragnar', 'warrior', 'fierce', 'crimson'],
    weaponPref: 'Rìu', accent: '#f97316',
    passive: 'Máu Cuồng Chiến: Máu càng thấp càng tăng tới +60% ATK và +22% Hút Máu.',
    base: { hp: 355, atk: 30, def: 17, crit: 13, critDmg: 172, atkSpd: 1.08, spd: 248 },
    skills: {
      Q: { name: 'Chém Cuồng Nộ', icon: '🪓', cd: 4.0, desc: 'Vung rìu vòng cung cực rộng gây 275% ATK và Chảy Máu.' },
      E: { name: 'Chiến Hống Bất Khuất', icon: '🔥', cd: 8.0, desc: 'Gầm vang làm choáng xung quanh, tăng +35% ATK & +18% Hút Máu (5s).' },
      R: { name: 'Bão Rìu Hủy Diệt', icon: '🌪️', cd: 14.0, desc: 'Xoay cuồng phong liên tục 2.6s chém tan mọi kẻ địch xung quanh (590% ATK).' }
    }
  },
  /* ==================== 6 NEW PLAYABLE HEROES (v4.0) ==================== */
  {
    id: 'freya', name: 'Freya', title: 'Nữ Thần Băng Giá', role: 'Khống Chế / Đóng Băng', roleKey: 'mage',
    asset: 'assets/heroes/freya.png',
    matchKeywords: ['freya', 'ice', 'frost', 'valkyrie', 'snow'],
    weaponPref: 'Trượng', accent: '#38bdf8',
    passive: 'Băng Giá Vĩnh Cửu: Đòn đánh làm chậm quái & gây +35% sát thương lên mục tiêu bị Đóng Băng.',
    base: { hp: 255, atk: 29, def: 12, crit: 16, critDmg: 180, atkSpd: 1.25, spd: 256 },
    skills: {
      Q: { name: 'Thương Băng Xuyên Thấu', icon: '❄️', cd: 3.4, desc: 'Phóng 3 thương băng xuyên mục tiêu gây 185% ATK & Làm Chậm 45%.' },
      E: { name: 'Kỷ Băng Hà', icon: '🧊', cd: 7.2, desc: 'Đóng Băng hoàn toàn quái xung quanh 2.4s + tạo Khiên Băng 30% HP.' },
      R: { name: 'Bão Tuyết Tận Thế', icon: '🌨️', cd: 14.5, desc: 'Gọi bão tuyết cực đại (4s) liên tục đóng băng & gây 580% ATK diện rộng.' }
    }
  },
  {
    id: 'nova', name: 'Nova', title: 'Kỹ Sư Cơ Khí', role: 'Triệu Hồi Tháp Pháo', roleKey: 'summoner',
    asset: 'assets/heroes/nova.png',
    matchKeywords: ['nova', 'engineer', 'mecha', 'tech', 'goggles'],
    weaponPref: 'Súng Plasma', accent: '#facc15',
    passive: 'Lõi Năng Lượng: +15% Giảm Hồi Chiêu; Tháp Pháo tự động kế thừa 100% Chí Mạng của Nova.',
    base: { hp: 245, atk: 26, def: 11, crit: 18, critDmg: 180, atkSpd: 1.38, spd: 262 },
    skills: {
      Q: { name: 'Tên Lửa Tầm Nhiệt', icon: '🚀', cd: 3.8, desc: 'Phóng 3 tên lửa tự tìm mục tiêu nổ AoE gây 175% ATK mỗi quả.' },
      E: { name: 'Tháp Pháo Laser', icon: '🤖', cd: 8.5, desc: 'Đặt Tháp Pháo Tự Động bắn laser liên thanh vào quái trong 20s (tối đa 3 tháp)!' },
      R: { name: 'Pháo Quỹ Đạo Hủy Diệt', icon: '🛰️', cd: 15.0, desc: 'Gọi chùm laser vệ tinh giáng xuống thiêu rụi chiến trường gây 620% ATK + Thiêu Đốt.' }
    }
  },
  {
    id: 'vlad', name: 'Vlad', title: 'Lãnh Chúa Huyết Tộc', role: 'Hút Máu / Huyết Phép', roleKey: 'assassin',
    asset: 'assets/heroes/vlad.png',
    matchKeywords: ['vlad', 'vampire', 'alucard', 'crimson', 'blood'],
    weaponPref: 'Song Đao', accent: '#f43f5e',
    passive: 'Huyết Tế Vĩnh Hằng: +12% Hút Máu mặc định; lượng máu hồi vượt Max HP hóa thành Khiên Máu!',
    base: { hp: 260, atk: 29, def: 11, crit: 20, critDmg: 188, atkSpd: 1.42, spd: 272 },
    skills: {
      Q: { name: 'Đàn Dơi Huyết Nguyệt', icon: '🦇', cd: 3.5, desc: 'Phóng 4 dơi huyết tộc tự đuổi quái gây 165% ATK + Chảy Máu & hồi máu.' },
      E: { name: 'Hóa Sương Mù Đỏ', icon: '🩸', cd: 7.0, desc: 'Hóa sương đỏ bất tử (1.4s), tăng mạnh tốc chạy & rút máu mọi quái đi qua.' },
      R: { name: 'Huyết Nguyệt Thôn Phệ', icon: '🌙', cd: 14.0, desc: 'Mở huyết trận cực đại gây 560% ATK, rút cạn sinh lực quái & tạo Khiên Máu.' }
    }
  },
  {
    id: 'ryujin', name: 'Ryujin', title: 'Long Quyền Sư', role: 'Võ Thuật / Liên Kích', roleKey: 'fighter',
    asset: 'assets/heroes/ryujin.png',
    matchKeywords: ['ryujin', 'draco', 'dragon', 'monk', 'martial'],
    weaponPref: 'Quyền Thủ', accent: '#fb923c',
    passive: 'Long Hồn Bùng Cháy: Đánh trúng tích Long Khí (tối đa 5 tầng: +35% ATK & +25% Tốc Đánh)!',
    base: { hp: 300, atk: 28, def: 14, crit: 18, critDmg: 185, atkSpd: 1.5, spd: 276 },
    skills: {
      Q: { name: 'Long Quyền Xung Kích', icon: '🐉', cd: 3.4, desc: 'Đấm sóng khí rồng lửa rộng gây 270% ATK + Thiêu Đốt.' },
      E: { name: 'Phi Long Hỏa Cước', icon: '🔥', cd: 6.2, desc: 'Lao vút tới trước kèm đá xoáy lửa (bất tử), làm choáng & gây 250% ATK.' },
      R: { name: 'Chân Long Gầm Thét', icon: '💥', cd: 13.8, desc: 'Bộc phát 3 đợt sóng chấn động Hỏa Long liên tiếp gây 600% ATK diện rộng!' }
    }
  },
  {
    id: 'vance', name: 'Vance', title: 'Thợ Săn Cơ Khí', role: 'Xạ Thủ Súng Đôi', roleKey: 'ranger',
    asset: 'assets/heroes/vance.png',
    matchKeywords: ['vance', 'gunslinger', 'cowboy', 'hunter', 'steampunk'],
    weaponPref: 'Súng Lục', accent: '#d97706',
    passive: 'Mắt Diều Hâu: Mỗi phát bắn thứ 4 chắc chắn 100% Chí Mạng & xuyên toàn bộ mục tiêu!',
    base: { hp: 235, atk: 27, def: 10, crit: 22, critDmg: 195, atkSpd: 1.52, spd: 268 },
    skills: {
      Q: { name: 'Loạt Đạn Bạc', icon: '🔫', cd: 3.3, desc: 'Xả quạt 6 viên đạn bạc tốc độ cao gây 140% ATK mỗi viên.' },
      E: { name: 'Lộn Nhào & Bom Nổ', icon: '💣', cd: 6.2, desc: 'Lộn né đòn bất tử và ném 2 quả thuốc nổ gây 290% ATK + Choáng.' },
      R: { name: 'Bão Đạn Khai Hỏa', icon: '🎯', cd: 14.0, desc: 'Kích hoạt Bullet-Time xả 18 phát đạn tầm nhiệt liên hoàn (640% ATK)!' }
    }
  },
  {
    id: 'nyx', name: 'Nyx', title: 'Sứ Giả Hư Không', role: 'Phép Không Gian', roleKey: 'mage',
    asset: 'assets/heroes/nyx.png',
    matchKeywords: ['nyx', 'void', 'galaxy', 'cosmic', 'phantom'],
    weaponPref: 'Sách Phép', accent: '#a855f7',
    passive: 'Vết Nứt Vũ Trụ: Toàn bộ sát thương xuyên 25% giáp của kẻ địch & Boss.',
    base: { hp: 220, atk: 32, def: 9, crit: 18, critDmg: 185, atkSpd: 1.28, spd: 262 },
    skills: {
      Q: { name: 'Tinh Thể Hư Không', icon: '✨', cd: 3.4, desc: 'Phóng 3 quả cầu thiên hà tự đuổi mục tiêu gây 185% ATK.' },
      E: { name: 'Dịch Chuyển Không Gian', icon: '🌌', cd: 6.4, desc: 'Tức thời dịch chuyển 240px, kích nổ tinh vân 250% ATK ở cả điểm đi & đến!' },
      R: { name: 'Hố Đen Tận Thế', icon: '🕳️', cd: 15.0, desc: 'Mở Hố Đen hút toàn bộ quái vào tâm 3.2s rồi sụp đổ phát nổ 650% ATK!' }
    }
  }
];

const EQUIP_SLOTS = [
  { key: 'weapon', label: 'Vũ Khí',  icon: '⚔️' },
  { key: 'armor',  label: 'Áo Giáp', icon: '🛡️' },
  { key: 'helmet', label: 'Mũ / Nón',icon: '👑' },
  { key: 'boots',  label: 'Giày',    icon: '👢' },
  { key: 'ring',   label: 'Nhẫn',    icon: '💍' },
  { key: 'amulet', label: 'Cổ Vật',  icon: '🔮' }
];

const WEAPON_SUBTYPES = [
  { name: 'Kiếm',        range: 140, spd: 1.06, atkMult: 1.22, ranged: false },
  { name: 'Đại Kiếm',    range: 168, spd: 0.96, atkMult: 1.44, ranged: false },
  { name: 'Song Đao',    range: 112, spd: 1.46, atkMult: 0.92, ranged: false },
  { name: 'Quyền Thủ',   range: 108, spd: 1.52, atkMult: 0.94, ranged: false },
  { name: 'Rìu',         range: 142, spd: 0.92, atkMult: 1.38, ranged: false },
  { name: 'Lưỡi Hái',    range: 160, spd: 1.04, atkMult: 1.26, ranged: false },
  { name: 'Trượng',      range: 430, spd: 1.08, atkMult: 1.16, ranged: true },
  { name: 'Sách Phép',   range: 410, spd: 1.22, atkMult: 1.10, ranged: true },
  { name: 'Cung',        range: 460, spd: 1.34, atkMult: 0.98, ranged: true },
  { name: 'Súng Lục',    range: 440, spd: 1.44, atkMult: 0.96, ranged: true },
  { name: 'Súng Plasma', range: 430, spd: 1.30, atkMult: 1.06, ranged: true }
];

const RARITIES = [
  { id: 0, name: 'Thường',      color: '#cbd5e1', mult: 1.0,  subs: 1, salvage: 8 },
  { id: 1, name: 'Hiếm',        color: '#4ade80', mult: 1.28, subs: 2, salvage: 18 },
  { id: 2, name: 'Tinh Anh',    color: '#60a5fa', mult: 1.62, subs: 3, salvage: 40 },
  { id: 3, name: 'Sử Thi',      color: '#c084fc', mult: 2.12, subs: 4, salvage: 90 },
  { id: 4, name: 'Huyền Thoại', color: '#fbbf24', mult: 2.85, subs: 5, salvage: 200 },
  { id: 5, name: 'Thần Thoại',  color: '#f87171', mult: 3.9,  subs: 6, salvage: 450 },
  { id: 6, name: 'Nguyên Sơ',   color: '#e879f9', mult: 5.35, subs: 6, salvage: 1000 }
];

const SUBSTAT_POOL = [
  { key: 'atk',       label: 'Công (ATK)',     min: 4,   max: 14, sfx: '' },
  { key: 'hp',        label: 'Máu (HP)',       min: 26,  max: 96, sfx: '' },
  { key: 'def',       label: 'Thủ (DEF)',      min: 2,   max: 8,  sfx: '' },
  { key: 'crit',      label: 'Chí Mạng',       min: 1.5, max: 6,  sfx: '%' },
  { key: 'critDmg',   label: 'ST Chí Mạng',    min: 8,   max: 24, sfx: '%' },
  { key: 'atkSpd',    label: 'Tốc Đánh',       min: 3,   max: 11, sfx: '%' },
  { key: 'spd',       label: 'Tốc Chạy',       min: 4,   max: 14, sfx: '' },
  { key: 'lifesteal', label: 'Hút Máu',        min: 1,   max: 4,  sfx: '%' },
  { key: 'cdr',       label: 'Giảm Hồi Chiêu', min: 2,   max: 9,  sfx: '%' }
];

const BIOMES = [
  {
    id: 0, name: 'Đồng Cỏ Bình Minh', icon: '🌿', lvMin: 1, lvMax: 20,
    ground: '#478f4b', accent: '#86efac',
    wp: { x: 4500, y: 4500 }, shrine: { x: 4860, y: 4160 }, bossPos: { x: 4500, y: 3420 },
    bossName: 'Vua Slime Hoàng Kim', bossType: 'slime', bossSprite: null,
    mobTypes: ['slime', 'goblin']
  },
  {
    id: 1, name: 'Rừng Cổ Thụ Huyền Bí', icon: '🌳', lvMin: 20, lvMax: 45,
    ground: '#265344', accent: '#86efac',
    wp: { x: 2350, y: 4200 }, shrine: { x: 2650, y: 3920 }, bossPos: { x: 1550, y: 3350 },
    bossName: 'Cổ Thụ Ma Thần', bossType: 'treant', bossSprite: 'treant',
    mobTypes: ['goblin', 'bat']
  },
  {
    id: 2, name: 'Sa Mạc Hoàng Hôn', icon: '🏜️', lvMin: 45, lvMax: 75,
    ground: '#c28445', accent: '#fde047',
    wp: { x: 6750, y: 4200 }, shrine: { x: 6420, y: 3880 }, bossPos: { x: 7650, y: 3350 },
    bossName: 'Rồng Xương Sa Mạc', bossType: 'skeleton', bossSprite: null,
    mobTypes: ['skeleton', 'golem']
  },
  {
    id: 3, name: 'Đầm Lầy Độc Khí', icon: '🧪', lvMin: 75, lvMax: 110,
    ground: '#34472e', accent: '#a3e635',
    wp: { x: 2450, y: 6900 }, shrine: { x: 2820, y: 6600 }, bossPos: { x: 1600, y: 7650 },
    bossName: 'Nữ Hoàng Đầm Lầy', bossType: 'bat', bossSprite: null,
    mobTypes: ['slime', 'bat', 'golem']
  },
  {
    id: 4, name: 'Núi Lửa Địa Ngục', icon: '🌋', lvMin: 110, lvMax: 150,
    ground: '#4a211c', accent: '#fb923c',
    wp: { x: 4500, y: 1850 }, shrine: { x: 4860, y: 1620 }, bossPos: { x: 4500, y: 980 },
    bossName: 'Ma Vương Dung Nham', bossType: 'magma', bossSprite: 'magma',
    mobTypes: ['golem', 'voidknight']
  },
  {
    id: 5, name: 'Thành Cổ Hư Không', icon: '🌌', lvMin: 150, lvMax: 250,
    ground: '#241838', accent: '#f43f5e',
    wp: { x: 6800, y: 6900 }, shrine: { x: 6450, y: 6600 }, bossPos: { x: 7750, y: 7750 },
    bossName: 'Chúa Tể Hư Không', bossType: 'voidknight', bossSprite: null,
    mobTypes: ['skeleton', 'voidknight']
  }
];

/* ==================== STRUCTURED PROGRESSION QUESTS ==================== */
const QUEST_DEFS = [
  {
    id: 'q_first_blood', title: 'Khởi Đầu Hành Trình',
    desc: 'Tiêu diệt 12 quái vật bất kỳ trên thế giới Aetheria.',
    statKey: 'kills', target: 12,
    rewardGold: 800, rewardEss: 120, rewardText: '🪙800 + ✨120 + Rương Sử Thi',
    rewardItem: { slot: 'armor', minRar: 3 }
  },
  {
    id: 'q_forge_power', title: 'Rèn Luyện Vũ Trang',
    desc: 'Cường hóa trang bị bất kỳ tổng cộng 3 lần trong Kho Đồ.',
    statKey: 'enhances', target: 3,
    rewardGold: 1000, rewardEss: 180, rewardText: '🪙1.000 + ✨180 + Nhẫn Huyền Thoại',
    rewardItem: { slot: 'ring', minRar: 4 }
  },
  {
    id: 'q_slay_boss', title: 'Diệt Boss Khai Ấn',
    desc: 'Tiêu diệt 1 Boss Khu Vực (Vua Slime, Cổ Thụ Ma Thần, Ma Vương Dung Nham...).',
    statKey: 'bossKills', target: 1,
    rewardGold: 2200, rewardEss: 350, rewardText: '🔥 HỎA NGỤC ĐẠI KIẾM (Thần Thoại) + 🪙2.200',
    rewardUnique: 'inferno_blade'
  },
  {
    id: 'q_combo_master', title: 'Bậc Thầy Liên Kích',
    desc: 'Đạt chuỗi Liên Kích (Combo) tối đa 30x trong chiến đấu.',
    statKey: 'maxCombo', target: 30,
    rewardGold: 1600, rewardEss: 240, rewardText: '🪙1.600 + ✨240 + Cổ Vật Huyền Thoại',
    rewardItem: { slot: 'amulet', minRar: 4 }
  },
  {
    id: 'q_treant_slayer', title: 'Chinh Phục Rừng Cổ Thụ',
    desc: 'Hạ gục Boss Cổ Thụ Ma Thần tại Rừng Cổ Thụ Huyền Bí.',
    statKey: 'treantKills', target: 1,
    rewardGold: 3500, rewardEss: 500, rewardText: '🪙3.500 + ✨500 + Giáp Thần Thoại',
    rewardItem: { slot: 'armor', minRar: 5 }
  },
  {
    id: 'q_magma_slayer', title: 'Huyền Thoại Núi Lửa',
    desc: 'Hạ gục Ma Vương Dung Nham tại Núi Lửa Địa Ngục.',
    statKey: 'magmaKills', target: 1,
    rewardGold: 6000, rewardEss: 900, rewardText: '🔥 HỎA NGỤC ĐẠI KIẾM (Nguyên Sơ!) + 🪙6.000',
    rewardUnique: 'inferno_blade_primal'
  }
];

/* ==================== UTILITY HELPERS ==================== */
const Input = { keys: {}, mx: 0, my: 0, wx: 4500, wy: 4500, atk: false, joyX: 0, joyY: 0 };
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => Math.random() * (b - a) + a;
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toString();
const getHeroDef = id => HEROES.find(h => h.id === id) || HEROES[0];

function getBiomeAt(x, y) {
  if (dist(x, y, 4500, 4500) < 1550) return BIOMES[0];
  let best = BIOMES[1], bd = Infinity;
  for (let i = 1; i < BIOMES.length; i++) {
    const d = dist(x, y, BIOMES[i].wp.x, BIOMES[i].wp.y);
    if (d < bd) { bd = d; best = BIOMES[i]; }
  }
  return best;
}

function getSlotVisualHTML(itemOrSlot, color = '#fbbf24', size = 28) {
  // Custom weapon sprite for Mythic Inferno Runeblade!
  if (itemOrSlot && typeof itemOrSlot === 'object' && itemOrSlot.customSprite === 'inferno_blade') {
    return `<img src="assets/weapons/inferno_blade.png" alt="Hỏa Ngục Đại Kiếm" style="width:${size + 6}px;height:${size + 6}px;object-fit:contain;filter:drop-shadow(0 0 6px #fb923c)">`;
  }
  const slot = typeof itemOrSlot === 'string' ? itemOrSlot : itemOrSlot.slot;
  const s = `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">`;
  if (slot === 'weapon') return `${s}<path d="M24 4L28 8L15 21L11 17L24 4Z" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M8 15L17 24M10 22L5 27" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/></svg>`;
  if (slot === 'armor')  return `${s}<path d="M7 7L12 5H20L25 7L27 13L23 15V26H9V15L5 13L7 7Z" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M16 9V22" stroke="#14101f" stroke-width="2" opacity="0.45"/></svg>`;
  if (slot === 'helmet') return `${s}<path d="M7 18C7 10 11 6 16 6C21 6 25 10 25 18V24H20V19H12V24H7V18Z" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M16 6V15" stroke="#fde047" stroke-width="2.5"/></svg>`;
  if (slot === 'boots')  return `${s}<path d="M9 6H17V17L25 19V25H8V6H9Z" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M8 22H25" stroke="#14101f" stroke-width="2"/></svg>`;
  if (slot === 'ring')   return `${s}<circle cx="16" cy="18" r="8" stroke="${color}" stroke-width="4"/><polygon points="16,5 20,10 16,13 12,10" fill="#fde047" stroke="#14101f" stroke-width="1.5"/></svg>`;
  return `${s}<path d="M10 6C10 11 13 14 16 14C19 14 22 11 22 6" stroke="#fde047" stroke-width="2.2"/><polygon points="16,13 23,20 16,28 9,20" fill="${color}" stroke="#14101f" stroke-width="2"/></svg>`;
}
