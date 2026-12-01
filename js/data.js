/* ============================================================================
   AETHERIA CHRONICLES v5.0 — CORE GAME DATA
   7 Instanced Maps • 12 Heroes & Weapon Class Restrictions • 5 NPCs • Bestiary • Events
   ============================================================================ */
const INK = '#14101f';
const MAX_BAG_SIZE = 200;
const MAX_GEM_BAG = 120;
const BOSS_RESPAWN_MS = 180000; // Đúng 3 phút (180 giây) hồi sinh Boss sau khi chết

/* ==================== 7 INSTANCED MAPS (1 HUB + 6 CHAPTERS) ==================== */
const MAPS = [
  {
    id: 0, isHub: true, chapter: 'THÁNH ĐỊA', name: 'Thánh Địa Aetheria', icon: '🏛️',
    w: 1800, h: 1800, border: 120, borderType: 'sanctuary',
    ground: '#332b4a', accent: '#fde047', tint: 'rgba(251, 191, 36, 0.04)',
    weather: 'goldmotes', lvMin: 0, lvMax: 0, unlockLv: 1,
    spawn: { x: 900, y: 1020 },
    waystone: { x: 900, y: 840 },
    nextPortal: { x: 900, y: 240, targetMapId: 1, label: 'Cổng Chương I: Thảo Nguyên' },
    lore: 'Pháo đài cổ cuối cùng còn nguyên vẹn ánh sáng Cổ Ngữ, nơi quy tụ các anh hùng trước khi tiến vào 6 vùng đất bị Hư Không ăn mòn.',
    mobTypes: []
  },
  {
    id: 1, isHub: false, chapter: 'CHƯƠNG I', name: 'Thảo Nguyên Bình Minh', icon: '🌿',
    w: 3400, h: 3400, border: 140, borderType: 'cliff',
    ground: '#478f4b', accent: '#86efac', tint: 'rgba(134, 239, 172, 0.05)',
    weather: 'leaves', lvMin: 1, lvMax: 20, unlockLv: 1,
    spawn: { x: 460, y: 1700 },
    returnPortal: { x: 260, y: 1700 },
    bossPos: { x: 2560, y: 1700 },
    nextPortal: { x: 3120, y: 1700, targetMapId: 2, label: 'Cổng Chương II: Đầm Lầy Nấm' },
    bossName: 'Vua Slime Hoàng Kim', bossType: 'slime', bossSprite: 'slime_king',
    bossMat: { id: 'mat_slime', name: 'Tinh Hạch Hoàng Kim', icon: '💛' },
    lore: 'Đồng cỏ trù phú phía Đông Thánh Địa. Vết nứt Hư Không đầu tiên đã khiến đàn Slime hợp nhất thành Vua Slime Hoàng Kim hung dữ.',
    rescueLore: 'Ta thấy những tia sét tím xé toạc bầu trời ngay trước khi lũ Slime hóa khổng lồ... Hãy cẩn trọng với nguồn độc từ Đầm Lầy Nấm phía trước!',
    mobTypes: ['slime', 'goblin']
  },
  {
    id: 2, isHub: false, chapter: 'CHƯƠNG II', name: 'Đầm Lầy Nấm Cổ', icon: '🍄',
    w: 3600, h: 3600, border: 145, borderType: 'moss',
    ground: '#265344', accent: '#a3e635', tint: 'rgba(132, 204, 22, 0.07)',
    weather: 'spores', lvMin: 20, lvMax: 45, unlockLv: 16,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2700, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 3, label: 'Cổng Chương III: Sa Mạc Pharaoh' },
    bossName: 'Cổ Thụ Ma Thần', bossType: 'treant', bossSprite: 'treant',
    bossMat: { id: 'mat_treant', name: 'Tâm Mộc Cổ Thụ', icon: '🌳' },
    lore: 'Khu rừng nấm hàng nghìn năm tuổi ngập chìm trong bào tử độc. Thần rừng bảo hộ xưa nay đã bị ăn mòn thành Cổ Thụ Ma Thần.',
    rescueLore: 'Các cổ thụ từng thì thầm lời chúc phúc, nhưng từ khi Hư Không thấm vào mạch nước ngầm, rễ cây biến thành xiềng xích giam cầm mọi sinh vật.',
    mobTypes: ['goblin', 'bat', 'slime']
  },
  {
    id: 3, isHub: false, chapter: 'CHƯƠNG III', name: 'Sa Mạc Pharaoh', icon: '🏜️',
    w: 3600, h: 3600, border: 145, borderType: 'canyon',
    ground: '#c28445', accent: '#fde047', tint: 'rgba(251, 191, 36, 0.08)',
    weather: 'sand', lvMin: 45, lvMax: 75, unlockLv: 40,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 4, label: 'Cổng Chương IV: Vùng Núi Hỏa Ngục' },
    bossName: 'Rồng Xương Sa Mạc', bossType: 'skeleton', bossSprite: 'bone_dragon',
    bossMat: { id: 'mat_bone', name: 'Long Cốt Pharaoh', icon: '🦴' },
    lore: 'Vương quốc kim tự tháp cổ đại chôn vùi dưới bão cát. Hắc khí đánh thức đội quân Khô Lâu và Rồng Xương Sa Mạc bảo vệ lăng mộ.',
    rescueLore: 'Các Pharaoh cổ từng phong ấn một mảnh Lõi Hư Không dưới đền cát. Kẻ nào phá phong ấn đã mở đường tới Núi Hỏa Ngục!',
    mobTypes: ['skeleton', 'golem']
  },
  {
    id: 4, isHub: false, chapter: 'CHƯƠNG IV', name: 'Vùng Núi Hỏa Ngục', icon: '🌋',
    w: 3600, h: 3600, border: 145, borderType: 'lava',
    ground: '#4a211c', accent: '#fb923c', tint: 'rgba(249, 115, 22, 0.09)',
    weather: 'embers', lvMin: 75, lvMax: 115, unlockLv: 70,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 5, label: 'Cổng Chương V: Đỉnh Tuyết Vĩnh Hằng' },
    bossName: 'Ma Vương Dung Nham', bossType: 'magma', bossSprite: 'magma',
    bossMat: { id: 'mat_magma', name: 'Lõi Dung Nham', icon: '🔥' },
    lore: 'Miệng núi lửa sôi sục nơi Thợ Rèn cổ đại từng đúc Thần Khí. Ma Vương Dung Nham canh giữ thanh Hỏa Ngục Đại Kiếm huyền thoại.',
    rescueLore: 'Ma Vương Dung Nham được sinh ra từ chính lò rèn của các vị thần khi nham thạch hòa lẫn năng lượng Hư Không!',
    mobTypes: ['golem', 'voidknight']
  },
  {
    id: 5, isHub: false, chapter: 'CHƯƠNG V', name: 'Đỉnh Tuyết Vĩnh Hằng', icon: '❄️',
    w: 3600, h: 3600, border: 145, borderType: 'ice',
    ground: '#33526e', accent: '#7dd3fc', tint: 'rgba(125, 211, 252, 0.08)',
    weather: 'snow', lvMin: 115, lvMax: 160, unlockLv: 108,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 6, label: 'Cổng Chương VI: Vực Hư Không' },
    bossName: 'Băng Long Hoàng Đế', bossType: 'frostgolem', bossSprite: 'frost_dragon',
    bossMat: { id: 'mat_frost', name: 'Tinh Thể Băng Tâm', icon: '💎' },
    lore: 'Đỉnh núi lạnh giá chạm tầng mây, nơi bão tuyết che phủ cánh cổng dẫn thẳng tới Vực Hư Không. Băng Long Hoàng Đế đóng băng mọi kẻ xâm nhập.',
    rescueLore: 'Trên đỉnh tuyết này không khí loãng đến mức pháp lực đóng băng. Chỉ khi diệt Băng Long mới mở được ấn phong ấn Vực Hư Không!',
    mobTypes: ['golem', 'bat', 'voidknight']
  },
  {
    id: 6, isHub: false, chapter: 'CHƯƠNG VI', name: 'Vực Hư Không', icon: '🌌',
    w: 3600, h: 3600, border: 145, borderType: 'void',
    ground: '#1d1330', accent: '#e879f9', tint: 'rgba(168, 85, 247, 0.1)',
    weather: 'void', lvMin: 160, lvMax: 240, unlockLv: 150,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: null,
    bossName: 'Chúa Tể Hư Không', bossType: 'voidknight', bossSprite: 'void_lord',
    bossMat: { id: 'mat_void', name: 'Mảnh Hư Không Tối Thượng', icon: '🌌' },
    lore: 'Tâm điểm của mọi tai ương — không gian vỡ vụn trôi nổi giữa tinh vân. Đánh bại Chúa Tể Hư Không sẽ thanh tẩy lục địa và mở World Tier mới!',
    rescueLore: 'Ngươi đã đi tới tận cùng thế giới! Chúa Tể Hư Không không thể bị tiêu diệt hoàn toàn, nhưng mỗi lần hạ hắn sẽ mở ra Cấp Thế Giới cao hơn!',
    mobTypes: ['skeleton', 'voidknight', 'golem']
  },
  {
    id: 7, isHub: false, isRift: true, chapter: 'HẦM NGỤC VÔ TẬN', name: 'Vết Nứt Vô Cực (Endless Rift)', icon: '🌀',
    w: 2400, h: 2400, border: 130, borderType: 'void',
    ground: '#160f28', accent: '#38bdf8', tint: 'rgba(56, 189, 248, 0.08)',
    weather: 'void', lvMin: 15, lvMax: 999, unlockLv: 1,
    spawn: { x: 1200, y: 1200 },
    returnPortal: { x: 1200, y: 2120 },
    bossPos: { x: 1200, y: 760 },
    nextPortal: null,
    bossName: 'Hộ Vệ Vết Nứt', bossType: 'voidknight', bossSprite: null,
    bossMat: { id: 'mat_void', name: 'Mảnh Hư Không Tối Thượng', icon: '🌌' },
    lore: 'Đấu trường vô tận vượt ngoài thời gian. Mỗi tầng tăng mạnh sức mạnh quái vật, đổi lại rớt Ngọc Khảm, Đồ Bộ và Tinh Chất dồi dào!',
    mobTypes: ['slime', 'goblin', 'bat', 'skeleton', 'golem', 'voidknight']
  }
];

/* ==================== EQUIPMENT SET BONUSES (2 / 4 / 6 PIECES) ==================== */
const ITEM_SETS = {
  set_holy: {
    id: 'set_holy', name: 'Bộ Thánh Quang', color: '#fde047',
    b2: '+15% Máu Tối Đa & +12% Thủ',
    b4: 'Mỗi 6 giây tự tạo Khiên Thánh 15% HP',
    b6: '+30% Công (ATK) & 20% gây Vỡ Giáp (-35% DEF địch)'
  },
  set_blood: {
    id: 'set_blood', name: 'Bộ Huyết Nguyệt', color: '#f43f5e',
    b2: '+10% Chí Mạng & +5% Hút Máu',
    b4: '+45% Sát Thương Chí Mạng',
    b6: 'Hạ quái hồi ngay 12% HP & +25% Tốc Đánh (4s)'
  },
  set_storm: {
    id: 'set_storm', name: 'Bộ Bão Tố', color: '#38bdf8',
    b2: '+18% Tốc Đánh & +28 Tốc Chạy',
    b4: '+18% Giảm Hồi Chiêu',
    b6: 'Mỗi 4 đòn đánh phóng Sét Dây Chuyền (180% ATK lan 3 mục tiêu)'
  },
  set_void: {
    id: 'set_void', name: 'Bộ Hư Không', color: '#c084fc',
    b2: '+22% Công (ATK)',
    b4: 'Đòn đánh xuyên 20% Giáp mọi kẻ địch',
    b6: '+45% Sát Thương kỹ năng Q/E/R & gây Vỡ Giáp'
  }
};
const SET_IDS = Object.keys(ITEM_SETS);

/* ==================== SOCKETABLE GEMS (5 TYPES x 3 TIERS) ==================== */
const GEM_TYPES = [
  { id: 'ruby',     name: 'Hồng Ngọc',  icon: '🔴', statKey: 'atk',    baseVal: 22,  sfx: '',  label: 'Công' },
  { id: 'emerald',  name: 'Lục Ngọc',   icon: '🟢', statKey: 'hp',     baseVal: 115, sfx: '',  label: 'Máu' },
  { id: 'sapphire', name: 'Lam Ngọc',   icon: '🔵', statKey: 'def',    baseVal: 13,  sfx: '',  label: 'Thủ' },
  { id: 'topaz',    name: 'Hoàng Ngọc', icon: '🟡', statKey: 'crit',   baseVal: 4.5, sfx: '%', label: 'Chí Mạng' },
  { id: 'amethyst', name: 'Tử Ngọc',    icon: '🟣', statKey: 'atkSpd', baseVal: 8,   sfx: '%', label: 'Tốc Đánh' }
];
const getGemDef = id => GEM_TYPES.find(g => g.id === id) || GEM_TYPES[0];
const getGemVal = (gemObj) => {
  const g = getGemDef(gemObj.type);
  const mult = gemObj.tier === 3 ? 2.4 : gemObj.tier === 2 ? 1.6 : 1.0;
  return g.sfx === '%' ? Math.round(g.baseVal * mult * 10) / 10 : Math.round(g.baseVal * mult);
};

/* ==================== ACHIEVEMENTS (PERMANENT ACCOUNT STATS) ==================== */
const ACHIEVEMENTS = [
  { id: 'ach_kill50',  name: 'Thợ Săn Quái Vật',    icon: '⚔️', desc: 'Tiêu diệt 50 quái vật',               check: a => a.progress.kills >= 50,      bonusKey: 'atk',     bonusVal: 12,  bonusLabel: '+12 ATK vĩnh viễn' },
  { id: 'ach_kill200', name: 'Đồ Tể Hư Không',      icon: '💀', desc: 'Tiêu diệt 200 quái vật',              check: a => a.progress.kills >= 200,     bonusKey: 'hp',      bonusVal: 120, bonusLabel: '+120 HP vĩnh viễn' },
  { id: 'ach_combo40', name: 'Bậc Thầy Liên Kích',  icon: '🔥', desc: 'Đạt chuỗi 40x Combo',                 check: a => a.progress.maxCombo >= 40,   bonusKey: 'crit',    bonusVal: 5,   bonusLabel: '+5% Chí Mạng vĩnh viễn' },
  { id: 'ach_boss3',   name: 'Kẻ Diệt Trùm',        icon: '👑', desc: 'Hạ gục 3 Boss bất kỳ',                check: a => a.progress.bossKills >= 3,   bonusKey: 'critDmg', bonusVal: 25,  bonusLabel: '+25% ST Chí Mạng vĩnh viễn' },
  { id: 'ach_enh5',    name: 'Nghệ Nhân Lò Rèn',    icon: '🔨', desc: 'Cường hóa trang bị 5 lần',            check: a => a.progress.enhances >= 5,    bonusKey: 'def',     bonusVal: 12,  bonusLabel: '+12 Thủ vĩnh viễn' },
  { id: 'ach_rift3',   name: 'Nhà Thám Hiểm Vô Cực',icon: '🌀', desc: 'Chinh phục Tầng 3 Hầm Ngục Vô Tận',   check: a => (a.maxRiftFloor || 0) >= 3,  bonusKey: 'spd',     bonusVal: 18,  bonusLabel: '+18 Tốc Chạy vĩnh viễn' },
  { id: 'ach_rift10',  name: 'Huyền Thoại Vô Cực',  icon: '🌌', desc: 'Chinh phục Tầng 10 Hầm Ngục Vô Tận',  check: a => (a.maxRiftFloor || 0) >= 10, bonusKey: 'atk',     bonusVal: 40,  bonusLabel: '+40 ATK vĩnh viễn' },
  { id: 'ach_coop',    name: 'Chiến Hữu Đồng Hành', icon: '🌐', desc: 'Tham gia 1 trận Co-op Online',        check: a => (a.progress.coopGames || 0) >= 1, bonusKey: 'lifesteal', bonusVal: 3, bonusLabel: '+3% Hút Máu vĩnh viễn' }
];

/* ==================== 19 WEAPON SUBTYPES (DISTINCT ATTACK SHAPES & FEEL) ==================== */
const WEAPON_SUBTYPES = [
  { name: 'Kiếm Đơn',          range: 142, spd: 1.14, atkMult: 1.18, ranged: false, shape: 'arc',          desc: 'Chém vòng cung linh hoạt' },
  { name: 'Đại Kiếm',          range: 174, spd: 0.88, atkMult: 1.44, ranged: false, shape: 'wide_arc',     desc: 'Chém vòng rộng uy lực cực đại' },
  { name: 'Thương',            range: 196, spd: 1.06, atkMult: 1.24, ranged: false, shape: 'thrust',       desc: 'Đâm thẳng xuyên nhiều mục tiêu' },
  { name: 'Song Đao',          range: 116, spd: 1.54, atkMult: 0.88, ranged: false, shape: 'double_arc',   desc: 'Song trảm liên hoàn cực nhanh' },
  { name: 'Katana',            range: 154, spd: 1.32, atkMult: 1.12, ranged: false, shape: 'crescent',     desc: 'Rút kiếm bán nguyệt sắc bén' },
  { name: 'Phi Tiêu',          range: 420, spd: 1.48, atkMult: 0.90, ranged: true,  shape: 'shuriken',     desc: 'Phi tiêu xoáy xuyên kẻ địch' },
  { name: 'Trượng Phép',       range: 445, spd: 1.04, atkMult: 1.18, ranged: true,  shape: 'orb',          desc: 'Cầu nguyên tố phát nổ diện rộng' },
  { name: 'Sách Ma Thuật',     range: 425, spd: 1.18, atkMult: 0.80, ranged: true,  shape: 'homing_pair',  desc: 'Bắn cặp cầu phép tự tìm mục tiêu' },
  { name: 'Cầu Pha Lê',        range: 435, spd: 1.12, atkMult: 1.14, ranged: true,  shape: 'beam',         desc: 'Tia lăng kính xuyên thẳng hàng' },
  { name: 'Cung Trường',       range: 495, spd: 1.28, atkMult: 1.06, ranged: true,  shape: 'arrow',        desc: 'Mũi tên tầm xa xuyên phá' },
  { name: 'Nỏ Liên Thanh',     range: 410, spd: 1.38, atkMult: 0.62, ranged: true,  shape: 'burst3',       desc: 'Bắn chùm 3 mũi tên liên thanh' },
  { name: 'Lưỡi Hái',          range: 168, spd: 1.02, atkMult: 1.28, ranged: false, shape: 'reap',         desc: 'Quét lưỡi hái 240° thu hoạch linh hồn' },
  { name: 'Trượng Xương',      range: 430, spd: 1.12, atkMult: 1.08, ranged: true,  shape: 'homing_skull', desc: 'Đầu lâu nguyền rủa tự truy đuổi' },
  { name: 'Lư Hương Linh Hồn', range: 235, spd: 1.16, atkMult: 1.10, ranged: false, shape: 'aura_pulse',   desc: 'Sóng linh hồn tỏa tròn quanh thân' },
  { name: 'Rìu Chiến',         range: 150, spd: 0.88, atkMult: 1.40, ranged: false, shape: 'heavy_arc',    desc: 'Bổ rìu cực nặng hất văng quái' },
  { name: 'Chùy Khổng Lồ',     range: 158, spd: 0.82, atkMult: 1.48, ranged: false, shape: 'slam',         desc: 'Đập đất tạo chấn động diện rộng' },
  { name: 'Quyền Thủ',         range: 112, spd: 1.56, atkMult: 0.92, ranged: false, shape: 'double_arc',   desc: 'Liên quyền tốc độ sấm sét' },
  { name: 'Súng Lục',          range: 455, spd: 1.44, atkMult: 0.96, ranged: true,  shape: 'arrow',        desc: 'Đạn bạc tốc độ cao chuẩn xác' },
  { name: 'Súng Plasma',       range: 440, spd: 1.26, atkMult: 1.10, ranged: true,  shape: 'orb',          desc: 'Đạn plasma bùng nổ năng lượng' }
];

const ROLE_GROUPS = [
  { key: 'all',      label: 'Tất cả (12)', icon: '⚔️' },
  { key: 'fighter',  label: 'Đấu Sĩ',      icon: '🛡️' },
  { key: 'assassin', label: 'Sát Thủ',     icon: '🗡️' },
  { key: 'mage',     label: 'Pháp Sư',     icon: '🔮' },
  { key: 'ranger',   label: 'Xạ Thủ',      icon: '🏹' },
  { key: 'summoner', label: 'Triệu Hồi',   icon: '💀' }
];

/* ==================== 12 PLAYABLE HEROES WITH WEAPON CLASS RESTRICTIONS ==================== */
const HEROES = [
  {
    id: 'kael', name: 'Kael', title: 'Hiệp Sĩ Thánh Quang', role: 'Hiệp Sĩ / Đấu Sĩ', roleKey: 'fighter',
    asset: 'assets/heroes/kael.png',
    matchKeywords: ['paladin', 'kael', 'knight', 'brave', 'silver'],
    allowedWeapons: ['Kiếm Đơn', 'Đại Kiếm', 'Thương'],
    signatureWeapon: 'Kiếm Đơn',
    signatureDesc: 'Trấn Phái (Kiếm Đơn): Đòn thứ 3 phóng Sóng Kiếm Thánh Quang + hồi Khiên 8% HP!',
    accent: '#60a5fa',
    passive: 'Ý Chí Thánh Quang: Giảm 12% sát thương nhận vào & hồi nhẹ khi đánh trúng.',
    base: { hp: 295, atk: 27, def: 15, crit: 14, critDmg: 170, atkSpd: 1.24, spd: 256 },
    skills: {
      Q: { name: 'Trảm Thánh Quang', icon: '⚡', cd: 4.0, mp: 20, desc: 'Phóng sóng kiếm ánh sáng xuyên kẻ địch gây 260% ATK.' },
      E: { name: 'Khiên Thánh Bảo Hộ', icon: '🛡️', cd: 7.0, mp: 32, desc: 'Tạo Khiên 32% HP, hồi 20% HP và đẩy lùi + gây 185% ATK xung quanh.' },
      R: { name: 'Thiên Phạt Kiếm Trận', icon: '⚔️', cd: 14.0, mp: 55, desc: 'Triệu hồi 5 thanh Thánh Kiếm giáng xuống liên tiếp gây 520% ATK.' }
    }
  },
  {
    id: 'vesper', name: 'Vesper', title: 'Sát Thủ Bóng Đêm', role: 'Sát Thủ / Chí Mạng', roleKey: 'assassin',
    asset: 'assets/heroes/vesper.png',
    matchKeywords: ['assassin', 'rogue', 'vesper', 'shadow', 'nimble', 'indi'],
    allowedWeapons: ['Song Đao', 'Katana', 'Phi Tiêu'],
    signatureWeapon: 'Song Đao',
    signatureDesc: 'Trấn Phái (Song Đao): +18% Tốc Đánh và mọi đòn Chí Mạng gây Xuất Huyết!',
    accent: '#22d3ee',
    passive: 'Mắt Sát Thủ: +10% Chí Mạng và tăng tốc chạy 25% sau khi hạ quái.',
    base: { hp: 230, atk: 26, def: 9, crit: 25, critDmg: 198, atkSpd: 1.56, spd: 282 },
    skills: {
      Q: { name: 'Phi Tiêu Bóng Đêm', icon: '✴️', cd: 3.2, mp: 18, desc: 'Phóng quạt 5 phi tiêu xuyên thấu gây 165% ATK mỗi tiêu.' },
      E: { name: 'Ảnh Bộ Tàng Hình', icon: '👤', cd: 6.5, mp: 30, desc: 'Dịch chuyển nhanh, để phân thân nổ 220% ATK & +45% Chí Mạng (4s).' },
      R: { name: 'Mưa Kiếm Tử Thần', icon: '💀', cd: 13.5, mp: 55, desc: 'Liên trảm bóng đêm cực nhanh quanh bản thân gây 550% ATK.' }
    }
  },
  {
    id: 'lyra', name: 'Lyra', title: 'Pháp Sư Nguyên Tố', role: 'Pháp Sư / AoE', roleKey: 'mage',
    asset: 'assets/heroes/lyra.png',
    matchKeywords: ['mage', 'lyra', 'arcane', 'wizard', 'mystical', 'poin'],
    allowedWeapons: ['Trượng Phép', 'Sách Ma Thuật', 'Cầu Pha Lê'],
    signatureWeapon: 'Trượng Phép',
    signatureDesc: 'Trấn Phái (Trượng Phép): Đòn đánh thường luôn nổ lan nguyên tố diện rộng!',
    accent: '#c084fc',
    passive: 'Tinh Tú Cộng Hưởng: Giảm 10% hồi chiêu & tăng 15% bán kính phép thuật.',
    base: { hp: 215, atk: 31, def: 8, crit: 15, critDmg: 175, atkSpd: 1.22, spd: 250 },
    skills: {
      Q: { name: 'Cầu Tinh Tú', icon: '🔮', cd: 3.8, mp: 24, desc: 'Bắn cầu tinh tú tự tìm mục tiêu và nổ AoE gây 285% ATK.' },
      E: { name: 'Vòng Xoáy Không Gian', icon: '🌀', cd: 7.5, mp: 38, desc: 'Tạo hố trọng lực kéo toàn bộ quái vào tâm & đốt liên tục (3.5s).' },
      R: { name: 'Mưa Thiên Thạch', icon: '☄️', cd: 15.0, mp: 65, desc: 'Gọi 5 thiên thạch khổng lồ giáng xuống gây 570% ATK + Thiêu Đốt.' }
    }
  },
  {
    id: 'sylvan', name: 'Sylvan', title: 'Cung Thủ Rừng Xanh', role: 'Cung Thủ / Cơ Động', roleKey: 'ranger',
    asset: 'assets/heroes/sylvan.png',
    matchKeywords: ['ranger', 'elven', 'sylvan', 'elf', 'archer', 'agile', 'emerald'],
    allowedWeapons: ['Cung Trường', 'Nỏ Liên Thanh'],
    signatureWeapon: 'Cung Trường',
    signatureDesc: 'Trấn Phái (Cung Trường): Xuyên 2 mục tiêu & giữ khoảng cách > 220px tăng +28% sát thương!',
    accent: '#4ade80',
    passive: 'Gió Rừng Xanh: Tăng 12% Tốc Đánh & Tốc Chạy khi chiến đấu.',
    base: { hp: 225, atk: 25, def: 9, crit: 20, critDmg: 186, atkSpd: 1.48, spd: 274 },
    skills: {
      Q: { name: 'Tiễn Xuyên Phá', icon: '🏹', cd: 3.5, mp: 18, desc: 'Bắn mũi tên siêu tốc xuyên mọi mục tiêu trên đường thẳng gây 295% ATK.' },
      E: { name: 'Bẫy Dây Leo & Nhảy Lùi', icon: '🍃', cd: 6.0, mp: 28, desc: 'Nhảy lùi né đòn an toàn và đặt bẫy dây leo trói chân + gây 225% ATK.' },
      R: { name: 'Bão Mưa Tên', icon: '🌧️', cd: 14.0, mp: 55, desc: 'Trút mưa tên liên tục 3 giây xuống vùng mục tiêu gây tổng 560% ATK.' }
    }
  },
  {
    id: 'morwen', name: 'Morwen', title: 'Triệu Hồi Sư Tử Linh', role: 'Triệu Hồi / Độc', roleKey: 'summoner',
    asset: 'assets/heroes/morwen.png',
    matchKeywords: ['necromancer', 'morwen', 'skull', 'bone', 'sinister'],
    allowedWeapons: ['Lưỡi Hái', 'Trượng Xương', 'Lư Hương Linh Hồn'],
    signatureWeapon: 'Lưỡi Hái',
    signatureDesc: 'Trấn Phái (Lưỡi Hái): Đánh trúng quái khiến Đệ Xương nổi điên (+60% Tốc Đánh & +25% ATK)!',
    accent: '#84cc16',
    passive: 'Khế Ước Tử Linh: Đòn đánh kèm Độc rỉa máu và cường hóa Chiến Binh Xương.',
    base: { hp: 240, atk: 28, def: 10, crit: 14, critDmg: 170, atkSpd: 1.22, spd: 252 },
    skills: {
      Q: { name: 'Linh Hồn Đeo Bám', icon: '💀', cd: 3.8, mp: 22, desc: 'Thả 3 đầu lâu nguyền rủa tự đuổi quái gây 155% ATK + Trúng Độc.' },
      E: { name: 'Triệu Hồi Đội Quân Xương', icon: '🦴', cd: 9.0, mp: 40, desc: 'Triệu hồi 3 Chiến Binh Xương đồng minh tự lao vào chém quái trong 20s!' },
      R: { name: 'Vòng Tròn Tử Thần', icon: '☠️', cd: 15.0, mp: 62, desc: 'Mở pháp trận tử khí cực lớn rút máu quái liên tục và hồi máu cho Morwen.' }
    }
  },
  {
    id: 'ragnar', name: 'Ragnar', title: 'Cuồng Chiến Sĩ', role: 'Cuồng Chiến / Hút Máu', roleKey: 'fighter',
    asset: 'assets/heroes/ragnar.png',
    matchKeywords: ['berserker', 'ragnar', 'warrior', 'fierce', 'crimson'],
    allowedWeapons: ['Rìu Chiến', 'Chùy Khổng Lồ', 'Đại Kiếm'],
    signatureWeapon: 'Rìu Chiến',
    signatureDesc: 'Trấn Phái (Rìu Chiến): Đánh hất văng quái cực mạnh & tăng thêm +15% Hút Máu theo % máu đã mất!',
    accent: '#f97316',
    passive: 'Máu Cuồng Chiến: Máu càng thấp càng tăng tới +60% ATK và +22% Hút Máu.',
    base: { hp: 355, atk: 30, def: 17, crit: 13, critDmg: 172, atkSpd: 1.08, spd: 248 },
    skills: {
      Q: { name: 'Chém Cuồng Nộ', icon: '🪓', cd: 4.0, mp: 20, desc: 'Vung rìu vòng cung cực rộng gây 275% ATK và Chảy Máu.' },
      E: { name: 'Chiến Hống Bất Khuất', icon: '🔥', cd: 8.0, mp: 32, desc: 'Gầm vang làm choáng xung quanh, tăng +35% ATK & +18% Hút Máu (5s).' },
      R: { name: 'Bão Rìu Hủy Diệt', icon: '🌪️', cd: 14.0, mp: 55, desc: 'Xoay cuồng phong liên tục 2.6s chém tan mọi kẻ địch xung quanh (590% ATK).' }
    }
  },
  {
    id: 'freya', name: 'Freya', title: 'Nữ Thần Băng Giá', role: 'Pháp Sư Băng', roleKey: 'mage',
    asset: 'assets/heroes/freya.png',
    matchKeywords: ['freya', 'ice', 'frost', 'valkyrie', 'snow'],
    allowedWeapons: ['Cầu Pha Lê', 'Trượng Phép', 'Thương'],
    signatureWeapon: 'Cầu Pha Lê',
    signatureDesc: 'Trấn Phái (Cầu Pha Lê): Tia pha lê băng xuyên thấu + gây Làm Chậm tức thì!',
    accent: '#38bdf8',
    passive: 'Băng Giá Vĩnh Cửu: Đòn đánh làm chậm quái & gây +35% sát thương lên mục tiêu bị Đóng Băng.',
    base: { hp: 255, atk: 29, def: 12, crit: 16, critDmg: 180, atkSpd: 1.25, spd: 256 },
    skills: {
      Q: { name: 'Thương Băng Xuyên Thấu', icon: '❄️', cd: 3.4, mp: 22, desc: 'Phóng 3 thương băng xuyên mục tiêu gây 185% ATK & Làm Chậm 45%.' },
      E: { name: 'Kỷ Băng Hà', icon: '🧊', cd: 7.2, mp: 38, desc: 'Đóng Băng hoàn toàn quái xung quanh 2.4s + tạo Khiên Băng 30% HP.' },
      R: { name: 'Bão Tuyết Tận Thế', icon: '🌨️', cd: 14.5, mp: 64, desc: 'Gọi bão tuyết cực đại (4s) liên tục đóng băng & gây 580% ATK diện rộng.' }
    }
  },
  {
    id: 'nova', name: 'Nova', title: 'Kỹ Sư Cơ Khí', role: 'Kỹ Sư Tháp Pháo', roleKey: 'summoner',
    asset: 'assets/heroes/nova.png',
    matchKeywords: ['nova', 'engineer', 'mecha', 'tech', 'goggles'],
    allowedWeapons: ['Súng Plasma', 'Nỏ Liên Thanh', 'Súng Lục'],
    signatureWeapon: 'Súng Plasma',
    signatureDesc: 'Trấn Phái (Súng Plasma): Mỗi 3 đòn đánh giảm ngay 1s hồi chiêu Tháp Pháo Laser!',
    accent: '#facc15',
    passive: 'Lõi Năng Lượng: +15% Giảm Hồi Chiêu; Tháp Pháo kế thừa 100% Chí Mạng của Nova.',
    base: { hp: 245, atk: 26, def: 11, crit: 18, critDmg: 180, atkSpd: 1.38, spd: 262 },
    skills: {
      Q: { name: 'Tên Lửa Tầm Nhiệt', icon: '🚀', cd: 3.8, mp: 22, desc: 'Phóng 3 tên lửa tự tìm mục tiêu nổ AoE gây 175% ATK mỗi quả.' },
      E: { name: 'Tháp Pháo Laser', icon: '🤖', cd: 8.5, mp: 38, desc: 'Đặt Tháp Pháo Tự Động bắn laser liên thanh vào quái trong 20s (tối đa 3 tháp)!' },
      R: { name: 'Pháo Quỹ Đạo Hủy Diệt', icon: '🛰️', cd: 15.0, mp: 62, desc: 'Gọi chùm laser vệ tinh giáng xuống thiêu rụi chiến trường gây 620% ATK + Thiêu Đốt.' }
    }
  },
  {
    id: 'vlad', name: 'Vlad', title: 'Lãnh Chúa Huyết Tộc', role: 'Sát Thủ Huyết Tộc', roleKey: 'assassin',
    asset: 'assets/heroes/vlad.png',
    matchKeywords: ['vlad', 'vampire', 'alucard', 'crimson', 'blood'],
    allowedWeapons: ['Katana', 'Song Đao', 'Kiếm Đơn'],
    signatureWeapon: 'Katana',
    signatureDesc: 'Trấn Phái (Katana): Chém bán nguyệt gây Chảy Máu và hút trực tiếp 3% Max HP!',
    accent: '#f43f5e',
    passive: 'Huyết Tế Vĩnh Hằng: +12% Hút Máu mặc định; máu hồi vượt Max HP hóa thành Khiên Máu!',
    base: { hp: 260, atk: 29, def: 11, crit: 20, critDmg: 188, atkSpd: 1.42, spd: 272 },
    skills: {
      Q: { name: 'Đàn Dơi Huyết Nguyệt', icon: '🦇', cd: 3.5, mp: 20, desc: 'Phóng 4 dơi huyết tộc tự đuổi quái gây 165% ATK + Chảy Máu & hồi máu.' },
      E: { name: 'Hóa Sương Mù Đỏ', icon: '🩸', cd: 7.0, mp: 32, desc: 'Hóa sương đỏ bất tử (1.4s), tăng tốc chạy & rút máu mọi quái đi qua.' },
      R: { name: 'Huyết Nguyệt Thôn Phệ', icon: '🌙', cd: 14.0, mp: 58, desc: 'Mở huyết trận cực đại gây 560% ATK, rút cạn sinh lực quái & tạo Khiên Máu.' }
    }
  },
  {
    id: 'ryujin', name: 'Ryujin', title: 'Long Quyền Sư', role: 'Võ Sư Liên Kích', roleKey: 'fighter',
    asset: 'assets/heroes/ryujin.png',
    matchKeywords: ['ryujin', 'draco', 'dragon', 'monk', 'martial'],
    allowedWeapons: ['Quyền Thủ', 'Song Đao', 'Thương'],
    signatureWeapon: 'Quyền Thủ',
    signatureDesc: 'Trấn Phái (Quyền Thủ): Đòn thứ 3 bộc phát Hỏa Long Quyền thiêu đốt xung quanh!',
    accent: '#fb923c',
    passive: 'Long Hồn Bùng Cháy: Đánh trúng tích Long Khí (tối đa 5 tầng: +35% ATK & +25% Tốc Đánh)!',
    base: { hp: 300, atk: 28, def: 14, crit: 18, critDmg: 185, atkSpd: 1.5, spd: 276 },
    skills: {
      Q: { name: 'Long Quyền Xung Kích', icon: '🐉', cd: 3.4, mp: 18, desc: 'Đấm sóng khí rồng lửa rộng gây 270% ATK + Thiêu Đốt.' },
      E: { name: 'Phi Long Hỏa Cước', icon: '🔥', cd: 6.2, mp: 30, desc: 'Lao vút tới trước kèm đá xoáy lửa (bất tử), làm choáng & gây 250% ATK.' },
      R: { name: 'Chân Long Gầm Thét', icon: '💥', cd: 13.8, mp: 55, desc: 'Bộc phát 3 đợt sóng chấn động Hỏa Long liên tiếp gây 600% ATK diện rộng!' }
    }
  },
  {
    id: 'vance', name: 'Vance', title: 'Thợ Săn Cơ Khí', role: 'Xạ Thủ Súng Lục', roleKey: 'ranger',
    asset: 'assets/heroes/vance.png',
    matchKeywords: ['vance', 'gunslinger', 'cowboy', 'hunter', 'steampunk'],
    allowedWeapons: ['Súng Lục', 'Nỏ Liên Thanh', 'Cung Trường'],
    signatureWeapon: 'Súng Lục',
    signatureDesc: 'Trấn Phái (Súng Lục): +20% Sát Thương Chí Mạng và tăng tốc độ đạn!',
    accent: '#d97706',
    passive: 'Mắt Diều Hâu: Mỗi phát bắn thứ 4 chắc chắn 100% Chí Mạng & xuyên toàn bộ mục tiêu!',
    base: { hp: 235, atk: 27, def: 10, crit: 22, critDmg: 195, atkSpd: 1.52, spd: 268 },
    skills: {
      Q: { name: 'Loạt Đạn Bạc', icon: '🔫', cd: 3.3, mp: 18, desc: 'Xả quạt 6 viên đạn bạc tốc độ cao gây 140% ATK mỗi viên.' },
      E: { name: 'Lộn Nhào & Bom Nổ', icon: '💣', cd: 6.2, mp: 30, desc: 'Lộn né đòn bất tử và ném 2 quả thuốc nổ gây 290% ATK + Choáng.' },
      R: { name: 'Bão Đạn Khai Hỏa', icon: '🎯', cd: 14.0, mp: 56, desc: 'Kích hoạt Bullet-Time xả 18 phát đạn tầm nhiệt liên hoàn (640% ATK)!' }
    }
  },
  {
    id: 'nyx', name: 'Nyx', title: 'Sứ Giả Hư Không', role: 'Pháp Sư Hư Không', roleKey: 'mage',
    asset: 'assets/heroes/nyx.png',
    matchKeywords: ['nyx', 'void', 'galaxy', 'cosmic', 'phantom'],
    allowedWeapons: ['Sách Ma Thuật', 'Cầu Pha Lê', 'Trượng Phép'],
    signatureWeapon: 'Sách Ma Thuật',
    signatureDesc: 'Trấn Phái (Sách Ma Thuật): Bắn thêm cầu thiên hà thứ 3 truy đuổi xuyên giáp!',
    accent: '#a855f7',
    passive: 'Vết Nứt Vũ Trụ: Toàn bộ sát thương xuyên 25% giáp của kẻ địch & Boss.',
    base: { hp: 220, atk: 32, def: 9, crit: 18, critDmg: 185, atkSpd: 1.28, spd: 262 },
    skills: {
      Q: { name: 'Tinh Thể Hư Không', icon: '✨', cd: 3.4, mp: 24, desc: 'Phóng 3 quả cầu thiên hà tự đuổi mục tiêu gây 185% ATK.' },
      E: { name: 'Dịch Chuyển Không Gian', icon: '🌌', cd: 6.4, mp: 38, desc: 'Tức thời dịch chuyển 240px, kích nổ tinh vân 250% ATK ở cả điểm đi & đến!' },
      R: { name: 'Hố Đen Tận Thế', icon: '🕳️', cd: 15.0, mp: 66, desc: 'Mở Hố Đen hút toàn bộ quái vào tâm 3.2s rồi sụp đổ phát nổ 650% ATK!' }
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

/* ==================== 5 MAIN NPCS ==================== */
const NPCS = {
  eldrin: {
    id: 'eldrin', name: 'Học Giả Eldrin', role: 'Lưu Trữ Sư Thánh Địa', color: '#60a5fa',
    x: 560, y: 690,
    greeting: 'Chào vị đấu sĩ! Bảy vùng đất của Aetheria từng là một thể thống nhất, cho đến khi Vết Nứt Hư Không tách rời chúng thành các thực tại cô lập. Hãy xem Sổ Tay Quái Vật hoặc nhận Nhiệm Vụ Chính Tuyến từ ta!'
  },
  borin: {
    id: 'borin', name: 'Thợ Rèn Borin', role: 'Bậc Thầy Lò Rèn', color: '#fb923c',
    x: 1240, y: 690,
    greeting: 'Haha! Nghe tiếng búa đập chưa? Đem Vàng, Tinh Chất hoặc Nguyên Liệu từ các Boss chương tới đây, ta sẽ rèn cho ngươi những thanh Vũ Khí Trấn Phái sắc bén nhất lục địa!'
  },
  seraphina: {
    id: 'seraphina', name: 'Nữ Tu Sĩ Seraphina', role: 'Người Giữ Ánh Sáng', color: '#f472b6',
    x: 900, y: 1280,
    greeting: 'Ánh sáng Thánh Địa luôn che chở cho ngươi. Hãy nghỉ ngơi hồi phục hoàn toàn sinh lực, nhận một Phước Lành Chuyến Đi kéo dài 10 phút, hoặc thanh tẩy lại điểm Tiềm Năng nếu muốn đổi lối đánh.'
  },
  shade: {
    id: 'shade', name: 'Thương Nhân Bóng Đêm Shade', role: 'Chợ Đen Lữ Hành', color: '#c084fc',
    greeting: 'Suỵt... Ngươi tìm thấy ta giữa vùng đất nguy hiểm này là có duyên đấy. Ta có Rương Bí Ẩn, Cổ Vật Hiếm và Đá Cường Hóa — đổi bằng Vàng hoặc Tinh Chất Boss, chỉ bán trước khi ta biến mất!'
  },
  knight: {
    id: 'knight', name: 'Kỵ Sĩ Lạc Lối', role: 'Lữ Khách Gặp Nạn', color: '#fde047',
    greeting: 'Đa tạ ngươi đã cứu mạng ta khỏi vòng vây quái vật! Hãy nhận lấy Chìa Khóa Rương Vàng này và lắng nghe bí mật ta khám phá được về vùng đất này...'
  }
};

/* ==================== 6-CHAPTER MAIN STORY QUESTS (FROM ELDRIN) ==================== */
const STORY_QUESTS = [
  {
    id: 'st_ch1', chapter: 1, title: 'Chương I: Khởi Nguồn Tai Ương',
    desc: 'Tiến vào Thảo Nguyên Bình Minh, tiêu diệt Vua Slime Hoàng Kim để mở khóa Cổng sang Đầm Lầy Nấm.',
    eldrinIntro: 'Vết nứt đầu tiên xuất hiện ở Thảo Nguyên Bình Minh. Đàn Slime bị tiêm nhiễm hắc khí đã hợp thể thành Vua Slime Hoàng Kim. Hãy bước qua Cổng Cổ Ngữ phía Bắc Thánh Địa và hạ gục nó!',
    checkKey: 'bossMap_1', target: 1,
    rewardGold: 1200, rewardEss: 160, rewardText: '🪙1.200 + ✨160 + Vũ Khí Trấn Phái Sử Thi',
    rewardSignature: 3
  },
  {
    id: 'st_ch2', chapter: 2, title: 'Chương II: Bào Tử Mục Nát',
    desc: 'Tiến vào Đầm Lầy Nấm Cổ và thanh tẩy Cổ Thụ Ma Thần.',
    eldrinIntro: 'Thảo Nguyên đã tạm yên, nhưng mạch độc đang lan từ Đầm Lầy Nấm Cổ. Cổ Thụ Ma Thần từng là vị thần bảo hộ khu rừng — hãy giải thoát cho nó!',
    checkKey: 'bossMap_2', target: 1,
    rewardGold: 2200, rewardEss: 280, rewardText: '🪙2.200 + ✨280 + Giáp Huyền Thoại',
    rewardItem: { slot: 'armor', minRar: 4 }
  },
  {
    id: 'st_ch3', chapter: 3, title: 'Chương III: Lăng Mộ Bão Cát',
    desc: 'Vượt qua Sa Mạc Pharaoh và đánh bại Rồng Xương Sa Mạc.',
    eldrinIntro: 'Dưới lớp cát nóng Sa Mạc Pharaoh là nơi các vị vua cổ phong ấn mảnh Lõi Hư Không. Rồng Xương Sa Mạc đã thức tỉnh — hãy ngăn nó trước khi bão cát nuốt chửng lục địa!',
    checkKey: 'bossMap_3', target: 1,
    rewardGold: 3400, rewardEss: 420, rewardText: '🪙3.400 + ✨420 + Nhẫn Huyền Thoại',
    rewardItem: { slot: 'ring', minRar: 4 }
  },
  {
    id: 'st_ch4', chapter: 4, title: 'Chương IV: Ngọn Lửa Lò Rèn Cổ',
    desc: 'Chinh phục Vùng Núi Hỏa Ngục và hạ gục Ma Vương Dung Nham.',
    eldrinIntro: 'Núi Hỏa Ngục đang phun trào dữ dội! Ma Vương Dung Nham đã chiếm giữ Lò Rèn của các vị thần và thanh Hỏa Ngục Đại Kiếm. Hãy hạ hắn để đoạt lại sức mạnh lửa thiêng!',
    checkKey: 'bossMap_4', target: 1,
    rewardGold: 5000, rewardEss: 600, rewardText: '🔥 HỎA NGỤC ĐẠI KIẾM (Thần Thoại) + 🪙5.000',
    rewardUnique: 'inferno_blade'
  },
  {
    id: 'st_ch5', chapter: 5, title: 'Chương V: Phong Ấn Đỉnh Tuyết',
    desc: 'Leo lên Đỉnh Tuyết Vĩnh Hằng và tiêu diệt Băng Long Hoàng Đế.',
    eldrinIntro: 'Băng Long Hoàng Đế đang bảo vệ phong ấn cuối cùng chặn lối vào Vực Hư Không. Hãy mang ngọn lửa từ Núi Hỏa Ngục lên đỉnh tuyết phá vỡ băng vĩnh cửu!',
    checkKey: 'bossMap_5', target: 1,
    rewardGold: 7200, rewardEss: 850, rewardText: '🪙7.200 + ✨850 + Cổ Vật Thần Thoại',
    rewardItem: { slot: 'amulet', minRar: 5 }
  },
  {
    id: 'st_ch6', chapter: 6, title: 'Chương VI: Tận Cùng Hư Không',
    desc: 'Bước vào Vực Hư Không và tiêu diệt Chúa Tể Hư Không để khai mở World Tier cao hơn!',
    eldrinIntro: 'Đây là trận chiến quyết định vận mệnh Aetheria! Chúa Tể Hư Không đang chờ ở tâm điểm Vực Hư Không. Hãy tập hợp trang bị mạnh nhất và kết thúc tai ương này!',
    checkKey: 'bossMap_6', target: 1,
    rewardGold: 12000, rewardEss: 1500, rewardText: '🌌 Vũ Khí Trấn Phái Nguyên Sơ + 🪙12.000',
    rewardSignature: 6
  }
];

/* ==================== MONSTER BESTIARY (PERMANENT STAT BONUSES!) ==================== */
const BESTIARY_DEFS = [
  { id: 'slime',       name: 'Slime Thảo Nguyên',   icon: '🟢', target: 15, bonusKey: 'hp',      bonusVal: 65,  bonusLabel: '+65 Máu vĩnh viễn',       bio: 'Sinh vật gel hiền hòa trên thảo nguyên, nhưng trở nên hung hãn khi hấp thụ bụi Hư Không.' },
  { id: 'goblin',      name: 'Goblin Đột Kích',     icon: '👺', target: 15, bonusKey: 'spd',     bonusVal: 12,  bonusLabel: '+12 Tốc Chạy vĩnh viễn',  bio: 'Tộc yêu tinh nhanh nhẹn chuyên phục kích lữ khách và cướp bóc cổ vật.' },
  { id: 'bat',         name: 'Dơi Bào Tử Độc',      icon: '🦇', target: 15, bonusKey: 'crit',    bonusVal: 4,   bonusLabel: '+4% Chí Mạng vĩnh viễn',  bio: 'Sinh sống trong Đầm Lầy Nấm, bắn ra cầu độc tố làm suy yếu con mồi từ xa.' },
  { id: 'skeleton',    name: 'Chiến Binh Khô Lâu',  icon: '💀', target: 15, bonusKey: 'atk',     bonusVal: 14,  bonusLabel: '+14 Công (ATK) vĩnh viễn',bio: 'Cận vệ bất tử của các Pharaoh cổ đại, thức tỉnh khi phong ấn sa mạc rạn nứt.' },
  { id: 'golem',       name: 'Người Đá Cổ Đại',     icon: '🗿', target: 15, bonusKey: 'def',     bonusVal: 10,  bonusLabel: '+10 Thủ (DEF) vĩnh viễn', bio: 'Khối đá sống mang lõi năng lượng địa nhiệt, giáp dày và sức chịu đựng phi thường.' },
  { id: 'voidknight',  name: 'Hiệp Sĩ Hư Không',    icon: '👾', target: 12, bonusKey: 'critDmg', bonusVal: 22,  bonusLabel: '+22% ST Chí Mạng vĩnh viễn',bio: 'Những chiến binh sa ngã bị tinh vân Hư Không điều khiển, mang sức mạnh hủy diệt.' },
  { id: 'bloodwolf',   name: 'Huyết Lang Ma Vương', icon: '🐺', target: 1,  bonusKey: 'lifesteal',bonusVal: 3,  bonusLabel: '+3% Hút Máu vĩnh viễn',   bio: 'Ác thú ẩn chỉ xuất hiện khi hiến tế đủ 20 Huyết Ngọc trong sự kiện Huyết Nguyệt.' },
  { id: 'mimic',       name: 'Vua Rương Quái Vật',  icon: '🧰', target: 1,  bonusKey: 'atk',     bonusVal: 20,  bonusLabel: '+20 Công (ATK) vĩnh viễn',bio: 'Kẻ giả dạng Rương Khổng Lồ cuối Đoàn Quái Kho Báu để nuốt chửng kẻ tham lam.' }
];

/* ==================== SERAPHINA BLESSINGS (10 MINUTES = 600s) ==================== */
const BLESSINGS = [
  { id: 'war',     name: 'Phước Lành Chiến Thần', icon: '⚔️', dur: 600, desc: '+20% Công (ATK) & +10% Tỉ lệ Chí Mạng trong 10 phút.' },
  { id: 'aegis',   name: 'Phước Lành Hộ Mệnh',    icon: '🛡️', dur: 600, desc: '+25% Máu Tối Đa & +15% Thủ (DEF) trong 10 phút.' },
  { id: 'fortune', name: 'Phước Lành Tài Lộc',    icon: '🍀', dur: 600, desc: '+50% Vàng, +50% EXP & +35% May Mắn rơi đồ hiếm trong 10 phút.' }
];

/* ==================== DEVIL'S BARGAIN PACTS (3 MINUTES = 180s) ==================== */
const DEVIL_PACTS = [
  {
    id: 'glass_loot', name: 'Khế Ước Huyết Tế', icon: '🩸', dur: 180,
    curse: 'Máu tối đa giảm 50%',
    reward: 'Tỉ lệ rơi đồ Huyền Thoại x3!'
  },
  {
    id: 'no_dash_crit', name: 'Khế Ước Bất Động', icon: '⛓️', dur: 180,
    curse: 'Khóa kỹ năng Lướt (Space/Shift)',
    reward: 'Sát thương Chí Mạng +150%!'
  },
  {
    id: 'berserk_pact', name: 'Khế Ước Cuồng Sát', icon: '🔥', dur: 180,
    curse: 'Sát thương nhận vào tăng +40%',
    reward: '+65% Công (ATK) & +25% Giảm Hồi Chiêu!'
  }
];

/* ==================== BORIN BOSS-MATERIAL CRAFTING RECIPES ==================== */
const BOSS_CRAFT_RECIPES = [
  { id: 'craft_inferno',  name: 'Hỏa Ngục Đại Kiếm',   subType: 'Đại Kiếm',    matId: 'mat_magma',  matNeed: 1, gold: 3200, ess: 250, unique: 'inferno_blade', desc: 'Vũ khí Thần Thoại độc nhất — Sóng Lửa Dung Nham (Kael, Ragnar).' },
  { id: 'craft_slime',    name: 'Kiếm Hoàng Kim Cổ',   subType: 'Kiếm Đơn',    sprite: 'golden_ancient_sword', matId: 'mat_slime',  matNeed: 1, gold: 1400, ess: 120, minRar: 4, desc: 'Vũ khí Trấn Phái Huyền Thoại cho Kael / Vlad.' },
  { id: 'craft_treant',   name: 'Cung Trường Cổ Thụ',  subType: 'Cung Trường', sprite: 'treant_longbow',       matId: 'mat_treant', matNeed: 1, gold: 1800, ess: 160, minRar: 4, desc: 'Vũ khí Trấn Phái Huyền Thoại cho Sylvan / Vance.' },
  { id: 'craft_bone',     name: 'Lưỡi Hái Pharaoh',    subType: 'Lưỡi Hái',    sprite: 'pharaoh_scythe',       matId: 'mat_bone',   matNeed: 1, gold: 2400, ess: 200, minRar: 5, desc: 'Vũ khí Trấn Phái Thần Thoại cho Morwen.' },
  { id: 'craft_frost',    name: 'Cầu Pha Lê Băng Tâm', subType: 'Cầu Pha Lê',  sprite: 'frostheart_orb',       matId: 'mat_frost',  matNeed: 1, gold: 3500, ess: 280, minRar: 5, desc: 'Vũ khí Trấn Phái Thần Thoại cho Freya / Lyra / Nyx.' },
  { id: 'craft_void',     name: 'Song Đao Hư Không',   subType: 'Song Đao',    sprite: 'void_twin_daggers',    matId: 'mat_void',   matNeed: 1, gold: 5000, ess: 420, minRar: 6, desc: 'Vũ khí Trấn Phái Nguyên Sơ cho Vesper / Vlad / Ryujin.' }
];

/* ==================== UTILITY HELPERS ==================== */
const Input = { keys: {}, mx: 0, my: 0, wx: 900, wy: 900, atk: false, joyX: 0, joyY: 0 };
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => Math.random() * (b - a) + a;
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toString();
const getHeroDef = id => HEROES.find(h => h.id === id) || HEROES[0];
const getMapDef = id => MAPS.find(m => m.id === id) || MAPS[0];
const getWeaponMeta = name => WEAPON_SUBTYPES.find(w => w.name === name) || WEAPON_SUBTYPES[0];

function canHeroEquip(heroId, item) {
  if (!item || item.slot !== 'weapon' || !item.subType) return true;
  const h = getHeroDef(heroId);
  return h.allowedWeapons.includes(item.subType);
}

function getCompatibleHeroesLabel(weaponSubType) {
  const names = HEROES.filter(h => h.allowedWeapons.includes(weaponSubType)).map(h => h.name);
  return names.length ? names.join(', ') : 'Mọi lớp';
}

const WEAPON_SPRITE_MAP = {
  'Kiếm Đơn': 'sword',
  'Đại Kiếm': 'greatsword',
  'Thương': 'spear',
  'Song Đao': 'daggers',
  'Katana': 'katana',
  'Phi Tiêu': 'shuriken',
  'Trượng Phép': 'staff',
  'Sách Ma Thuật': 'grimoire',
  'Cầu Pha Lê': 'orb',
  'Cung Trường': 'longbow',
  'Nỏ Liên Thanh': 'crossbow',
  'Lưỡi Hái': 'scythe',
  'Trượng Xương': 'bone_staff',
  'Lư Hương Linh Hồn': 'censer',
  'Rìu Chiến': 'battle_axe',
  'Chùy Khổng Lồ': 'warhammer',
  'Quyền Thủ': 'gauntlets',
  'Súng Lục': 'revolver',
  'Súng Plasma': 'plasma_gun'
};

const GEM_COLORS = {
  ruby:     { dark: '#9f1239', mid: '#f43f5e', hi: '#fecdd3' },
  emerald:  { dark: '#065f46', mid: '#10b981', hi: '#a7f3d0' },
  sapphire: { dark: '#1e3a8a', mid: '#38bdf8', hi: '#e0f2fe' },
  topaz:    { dark: '#92400e', mid: '#facc15', hi: '#fef9c3' },
  amethyst: { dark: '#581c87', mid: '#c084fc', hi: '#f3e8ff' }
};

function getGemVisualHTML(gemId, size = 18) {
  const gd = getGemDef(gemId);
  const key = 'gem_' + gd.id;
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', key)) {
    return `<img src="assets/items/${key}.png" alt="${gd.name}" style="width:${size}px;height:${size}px;object-fit:contain;display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 4px rgba(251,191,36,0.45))">`;
  }
  const gc = GEM_COLORS[gd.id] || GEM_COLORS.ruby;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 3px ${gc.mid})" xmlns="http://www.w3.org/2000/svg"><polygon points="12,2 21,9 18,21 6,21 3,9" fill="${gc.dark}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><polygon points="12,3 19,9 16,19 8,19 5,9" fill="${gc.mid}"/><polygon points="12,5 15,9 12,15 9,9" fill="${gc.hi}" opacity="0.88"/><circle cx="9.5" cy="7.5" r="1.4" fill="#ffffff"/></svg>`;
}

function getWeaponIconMarkup(wk, color) {
  const hilt = '<path d="M5 27L11 21M7 19L13 25" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/><path d="M4.5 27.5L10.5 21.5" stroke="#14101f" stroke-width="1" stroke-linecap="round"/>';
  if (wk === 'inferno_blade') return `<path d="M26 3L29 6L15 21L10 16L26 3Z" fill="#f97316" stroke="#14101f" stroke-width="2"/><path d="M25 6L14 18" stroke="#fef08a" stroke-width="2"/>${hilt}`;
  if (wk === 'golden_ancient_sword' || wk === 'sword' || wk === 'greatsword' || wk === 'katana') {
    const w = wk === 'greatsword' ? 'M26 3L29 6L14 22L9 17Z' : wk === 'katana' ? 'M27 4Q20 12 12 20L10 18Q18 10 25 3Z' : 'M26 4L28 6L14 20L11 17Z';
    const bladeCol = wk === 'golden_ancient_sword' ? '#facc15' : color;
    return `<path d="${w}" fill="${bladeCol}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><path d="M13 18L24 7" stroke="#ffffff" stroke-width="1.4" opacity="0.7"/>${hilt}`;
  }
  if (wk === 'daggers' || wk === 'void_twin_daggers') {
    const c1 = wk === 'void_twin_daggers' ? '#c084fc' : color;
    return `<path d="M25 5L14 16L11 13L22 4Z" fill="${c1}" stroke="#14101f" stroke-width="1.8"/><path d="M27 16L16 27L13 24L24 15Z" fill="#f472b6" stroke="#14101f" stroke-width="1.8"/><path d="M9 15L6 18M11 26L8 29" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  if (wk === 'spear') return `<line x1="5" y1="27" x2="22" y2="10" stroke="#92400e" stroke-width="3" stroke-linecap="round"/><polygon points="27,5 24,14 21,11 18,8" fill="${color}" stroke="#14101f" stroke-width="1.8"/>`;
  if (wk === 'shuriken') return `<polygon points="16,3 19,13 29,16 19,19 16,29 13,19 3,16 13,13" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="16" r="3" fill="#14101f"/>`;
  if (wk === 'staff' || wk === 'bone_staff') {
    const rod = wk === 'bone_staff' ? '#e7e5e4' : '#78350f';
    const gem = wk === 'bone_staff' ? '#4ade80' : '#c084fc';
    return `<line x1="6" y1="26" x2="21" y2="11" stroke="${rod}" stroke-width="3.2" stroke-linecap="round"/><circle cx="23" cy="9" r="5" fill="${gem}" stroke="#14101f" stroke-width="2"/><circle cx="22" cy="7.5" r="1.6" fill="#ffffff"/>`;
  }
  if (wk === 'grimoire') return `<rect x="7" y="6" width="18" height="21" rx="3" fill="${color}" stroke="#14101f" stroke-width="2"/><rect x="9" y="8" width="4" height="17" fill="#14101f" opacity="0.25"/><circle cx="17" cy="16" r="4" fill="#fde047" stroke="#14101f" stroke-width="1.5"/>`;
  if (wk === 'orb' || wk === 'frostheart_orb') {
    const oc = wk === 'frostheart_orb' ? '#38bdf8' : color;
    return `<circle cx="16" cy="16" r="10" fill="${oc}" stroke="#14101f" stroke-width="2"/><ellipse cx="13" cy="12" rx="4" ry="2.5" transform="rotate(-35 13 12)" fill="#ffffff" opacity="0.78"/><ellipse cx="16" cy="16" rx="13" ry="4" transform="rotate(-30 16 16)" stroke="#fde047" stroke-width="1.8" fill="none"/>`;
  }
  if (wk === 'longbow' || wk === 'treant_longbow') {
    const wc = wk === 'treant_longbow' ? '#4ade80' : '#d97706';
    return `<path d="M8 25C4 16 16 4 25 8" stroke="${wc}" stroke-width="3.6" stroke-linecap="round" fill="none"/><line x1="8" y1="25" x2="25" y2="8" stroke="#e2e8f0" stroke-width="1.3"/><line x1="8" y1="24" x2="26" y2="6" stroke="${color}" stroke-width="2"/><polygon points="27,5 21,6 26,11" fill="#fde047" stroke="#14101f" stroke-width="1.3"/>`;
  }
  if (wk === 'crossbow') return `<path d="M9 11Q16 5 25 14" stroke="#92400e" stroke-width="3.2" fill="none"/><line x1="7" y1="25" x2="24" y2="8" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/><polygon points="27,5 21,7 25,11" fill="#fde047" stroke="#14101f" stroke-width="1.4"/>`;
  if (wk === 'scythe' || wk === 'pharaoh_scythe') {
    const sc = wk === 'pharaoh_scythe' ? '#fbbf24' : '#4ade80';
    return `<line x1="6" y1="27" x2="23" y2="10" stroke="#334155" stroke-width="3.2" stroke-linecap="round"/><path d="M22 10Q10 2 5 11Q15 11 21 14Z" fill="${sc}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/>`;
  }
  if (wk === 'censer') return `<line x1="7" y1="25" x2="18" y2="14" stroke="#78350f" stroke-width="2.5"/><circle cx="21" cy="11" r="6" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M19 6C19 3 23 3 23 6" stroke="#fde047" stroke-width="2"/>`;
  if (wk === 'battle_axe') return `<line x1="6" y1="26" x2="24" y2="8" stroke="#78350f" stroke-width="3" stroke-linecap="round"/><path d="M17 9Q26 3 27 14Q21 15 16 12Z" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M19 15Q25 22 14 23Q14 17 17 14Z" fill="${color}" stroke="#14101f" stroke-width="2"/>`;
  if (wk === 'warhammer') return `<line x1="6" y1="26" x2="22" y2="10" stroke="#78350f" stroke-width="3" stroke-linecap="round"/><rect x="15" y="4" width="13" height="9" rx="2" transform="rotate(45 21 9)" fill="${color}" stroke="#14101f" stroke-width="2"/>`;
  if (wk === 'gauntlets') return `<rect x="7" y="10" width="17" height="15" rx="5" fill="${color}" stroke="#14101f" stroke-width="2"/><path d="M9 14H22M11 19H20" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>`;
  if (wk === 'revolver' || wk === 'plasma_gun') {
    const gc = wk === 'plasma_gun' ? '#38bdf8' : '#94a3b8';
    return `<path d="M6 25L10 17H24V12H11L6 20Z" fill="${gc}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><rect x="22" y="11" width="5" height="6" fill="${wk === 'plasma_gun' ? '#fde047' : '#cbd5e1'}" stroke="#14101f" stroke-width="1.5"/>`;
  }
  return `<path d="M24 4L28 8L15 21L11 17L24 4Z" fill="${color}" stroke="#14101f" stroke-width="2"/>${hilt}`;
}

function getSlotVisualHTML(itemOrSlot, color = '#fbbf24', size = 28) {
  const hasMgr = typeof SpriteMgr !== 'undefined';
  let wk = null;
  if (itemOrSlot && typeof itemOrSlot === 'object') {
    if (itemOrSlot.customSprite && hasMgr && SpriteMgr.hasAsset('weapons', itemOrSlot.customSprite)) {
      return `<img src="assets/weapons/${itemOrSlot.customSprite}.png" alt="${itemOrSlot.name || 'Vũ khí'}" style="width:${size + 6}px;height:${size + 6}px;object-fit:contain;filter:drop-shadow(0 0 6px ${color})">`;
    }
    if (itemOrSlot.customSprite) wk = itemOrSlot.customSprite;
    if (!wk && itemOrSlot.slot === 'weapon' && itemOrSlot.subType) {
      wk = WEAPON_SPRITE_MAP[itemOrSlot.subType] || null;
      if (wk && hasMgr && SpriteMgr.hasAsset('weapons', wk)) {
        return `<img src="assets/weapons/${wk}.png" alt="${itemOrSlot.subType}" style="width:${size + 4}px;height:${size + 4}px;object-fit:contain;filter:drop-shadow(0 0 5px ${color})">`;
      }
    }
  }
  const slot = typeof itemOrSlot === 'string' ? itemOrSlot : itemOrSlot.slot;
  const itemKey = slot === 'amulet' ? 'relic' : slot;
  if (slot !== 'weapon' && hasMgr && SpriteMgr.hasAsset('items', itemKey)) {
    return `<img src="assets/items/${itemKey}.png" alt="${slot}" style="width:${size + 4}px;height:${size + 4}px;object-fit:contain;filter:drop-shadow(0 0 4px ${color})">`;
  }
  const s = `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" style="filter:drop-shadow(0 0 3px ${color}55)" xmlns="http://www.w3.org/2000/svg">`;
  if (slot === 'weapon') return `${s}${getWeaponIconMarkup(wk || 'sword', color)}</svg>`;
  if (slot === 'armor')  return `${s}<path d="M7 7L12 5H20L25 7L27 13L23 15V26H9V15L5 13L7 7Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><path d="M12 6H20V14L16 17L12 14Z" fill="#ffffff" opacity="0.22"/><path d="M16 9V24" stroke="#14101f" stroke-width="2" opacity="0.45"/><circle cx="16" cy="12" r="2.2" fill="#fde047" stroke="#14101f" stroke-width="1.2"/></svg>`;
  if (slot === 'helmet') return `${s}<path d="M7 18C7 9 11 5 16 5C21 5 25 9 25 18V25H20V19H12V25H7V18Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><path d="M16 5V16" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><path d="M9 13C11 9 14 7 16 7" stroke="#ffffff" stroke-width="1.5" opacity="0.45"/></svg>`;
  if (slot === 'boots')  return `${s}<path d="M8 6H18V16L25 18V25H7V6H8Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><rect x="7" y="21" width="18" height="4" fill="#14101f" opacity="0.45"/><path d="M8 10H18" stroke="#fde047" stroke-width="2.2"/></svg>`;
  if (slot === 'ring')   return `${s}<circle cx="16" cy="18" r="8" stroke="#14101f" stroke-width="5.5"/><circle cx="16" cy="18" r="8" stroke="${color}" stroke-width="3"/><polygon points="16,4 21,9 16,14 11,9" fill="#fde047" stroke="#14101f" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  return `${s}<path d="M9 6C9 11 12 14 16 14C20 14 23 11 23 6" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/><polygon points="16,12 24,20 16,28 8,20" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="20" r="3" fill="#ffffff" opacity="0.55"/></svg>`;
}
const lerp = (a, b, t) => a + (b - a) * t;

