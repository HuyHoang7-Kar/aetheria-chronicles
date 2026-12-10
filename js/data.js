/* ============================================================================
   AETHERIA CHRONICLES v5.0 — CORE GAME DATA
   7 Instanced Maps • 12 Heroes & Weapon Class Restrictions • 5 NPCs • Bestiary • Events
   ============================================================================ */
const INK = '#14101f';
const MAX_BAG_SIZE = 200;
const MAX_GEM_BAG = 120;
const BOSS_RESPAWN_MS = 20 * 60 * 1000;      // Đúng 20 phút (1.200 giây) hồi sinh 7 Boss Map chính
const MINIBOSS_RESPAWN_MS = 10 * 60 * 1000;  // Đúng 10 phút (600 giây) hồi sinh Boss Phụ / Mini-Boss
const MAX_CHAPTER_ID = 7;                    // 7 Chương chiến đấu (1..7)
const RIFT_MAP_ID = 8;                       // Hầm Ngục Vô Tận (Endless Rift)

const getBossRespawnKey = (mapId) => `boss_ch${Math.floor(Number(mapId) || 1)}`;

const MINIBOSS_DEFS = {
  goblin_warlord: {
    id: 'goblin_warlord',
    chapter: 1,
    floor: 1,
    name: 'Thủ Lĩnh Chiến Trống',
    title: 'Boss Phụ Chương I (Tầng 1/3) — Trại Rào Gỗ Ngoại Ô',
    mType: 'goblin_warlord',
    bossSprite: 'goblin_warlord',
    fallbackMobSprite: 'goblin_club',
    fallbackScale: 1.48,
    matId: 'miniboss_mat_1',
    respawnMs: MINIBOSS_RESPAWN_MS,
    drumLabel: 'Trống Chiến Goblin'
  },
  slime_matriarch: {
    id: 'slime_matriarch',
    chapter: 1,
    floor: 2,
    name: 'Mẫu Thể Slime Tím',
    title: 'Boss Phụ Chương I (Tầng 2/3) — Phế Tích Đội Tuần Tra',
    mType: 'slime_matriarch',
    bossSprite: 'slime_matriarch',
    fallbackMobSprite: 'slime_toxic',
    fallbackScale: 1.48,
    matId: 'miniboss_mat_1',
    respawnMs: MINIBOSS_RESPAWN_MS
  },
  swamp_hydra: {
    id: 'swamp_hydra',
    chapter: 2,
    sealKey: 'hydra',
    name: 'Mãng Xà 5 Đầu',
    title: 'Boss Phụ Tây Chương II — Hang Mãng Xà',
    mType: 'swamp_hydra',
    bossSprite: 'swamp_hydra',
    matId: 'miniboss_mat_2',
    respawnMs: MINIBOSS_RESPAWN_MS,
    nestLabel: 'Miếu Độc Xà'
  },
  swamp_scorpion_boss: {
    id: 'swamp_scorpion_boss',
    chapter: 2,
    sealKey: 'scorpion',
    name: 'Bọ Cạp Chúa Đầm Lầy',
    title: 'Boss Phụ Đông Chương II — Hố Bọ Cạp Độc',
    mType: 'swamp_scorpion_boss',
    bossSprite: 'swamp_scorpion_boss',
    matId: 'miniboss_mat_2',
    respawnMs: MINIBOSS_RESPAWN_MS,
    nestLabel: 'Ổ Bọ Cạp Độc'
  },
  bone_dragon: {
    id: 'bone_dragon',
    chapter: 3,
    name: 'Rồng Xương Sa Mạc',
    title: 'Boss Phụ 1 Chương III — Nghĩa Địa Cổ Long',
    mType: 'bone_dragon',
    bossSprite: 'bone_dragon',
    matId: 'miniboss_mat_2',
    respawnMs: MINIBOSS_RESPAWN_MS,
    nestLabel: 'Hài Cốt Cổ Long'
  },
  desert_stalker: {
    id: 'desert_stalker',
    chapter: 3,
    name: 'Bóng Ma Sát Thủ Sa Mạc',
    title: 'Boss Phụ 2 Chương III — Phục Kích Sa Mạc',
    mType: 'desert_stalker',
    bossSprite: 'desert_stalker',
    matId: 'miniboss_mat_2',
    respawnMs: MINIBOSS_RESPAWN_MS,
    nestLabel: 'Phục Kích Sa Mạc Bất Ngờ'
  }
};
const getMiniBossDefForChapter = (chapter) => Object.values(MINIBOSS_DEFS).find(mb => mb.chapter === Number(chapter)) || null;
const getMiniBossDefsForChapter = (chapter) => Object.values(MINIBOSS_DEFS).filter(mb => mb.chapter === Number(chapter));

/* ==================== 9 INSTANCED MAPS (1 HUB + 7 CHAPTERS + 1 ENDLESS RIFT) ==================== */
const MAPS = [
  {
    id: 0, isHub: true, chapter: 'THÀNH PHỐ', name: 'Thành Phố Aetheria', icon: '🏛️',
    w: 5600, h: 4400, border: 140, borderType: 'sanctuary',
    ground: '#4f8442', accent: '#fde047', tint: 'rgba(251, 191, 36, 0.04)',
    weather: 'goldmotes', lvMin: 0, lvMax: 0, unlockLv: 1,
    spawn: { x: 2800, y: 2360 },
    waystone: { x: 2800, y: 2870 },
    nextPortal: { x: 2800, y: 4050, targetMapId: 1, label: 'Cổng Nam → Chương I: Thảo Nguyên Cổ Đại' },
    lore: 'Thành phố Aetheria rộng lớn chuẩn phong cách JRPG Pixel Art: Quảng Trường Trung Tâm, Khu Thánh Điện & Tượng Đài Oracle phía Bắc, Khu Lò Rèn & Dân Cư phía Tây, Khu Chợ & Quán Trọ phía Đông, Hội Quán & Cổng Chiến Đấu phía Nam.',
    mobTypes: []
  },
  {
    id: 1, isHub: false, chapter: 'CHƯƠNG I', name: 'Thảo Nguyên Cổ Đại', icon: '🌿',
    w: 3400, h: 3400, border: 140, borderType: 'cliff',
    ground: '#478f4b', accent: '#86efac', tint: 'rgba(134, 239, 172, 0.05)',
    weather: 'leaves', lvMin: 1, lvMax: 20, unlockLv: 1,
    spawn: { x: 460, y: 1700 },
    returnPortal: { x: 260, y: 1700 },
    bossPos: { x: 2560, y: 1700 },
    nextPortal: { x: 3120, y: 1700, targetMapId: 2, label: 'Cổng Chương II: Đầm Lầy Độc' },
    bossName: 'Vua Slime Hoàng Kim', bossType: 'slime', bossSprite: 'slime_king',
    bossMat: { id: 'mat_slime', name: 'Tinh Hạch Hoàng Kim', icon: '💛' },
    lore: 'Đồng cỏ trù phú phía Đông Thánh Địa. Luồng Quỷ Lực của Ma Vương trỗi dậy đã khiến đàn Slime Cỏ hợp nhất thành Vua Slime Hoàng Kim hung dữ cùng bộ tộc Goblin phục kích.',
    rescueLore: 'Đoàn quân của Ma Vương bỗng tràn qua bìa rừng ngay trước khi lũ Slime hóa khổng lồ... Hãy cẩn trọng với nguồn độc từ Đầm Lầy Độc phía trước!',
    mobTypes: ['slime_grass', 'goblin_club', 'goblin_archer'],
    floors: [
      {
        floor: 1,
        layout: 'OPEN_CLEARINGS',
        name: 'Trại Rào Gỗ Ngoại Ô',
        shortName: 'Trại Ngoại Ô',
        bannerTitle: 'Chương I • Tầng 1/3: Trại Rào Gỗ Ngoại Ô',
        mobileBanner: 'Ch.I (1/3): Trại Ngoại Ô',
        bossId: 'boss_ch1_f1_goblin_warlord',
        subBossId: 'boss_ch1_f1_goblin_warlord',
        subBossSprite: 'goblin_warlord',
        subBossName: 'Thủ Lĩnh Chiến Trống',
        lore: 'Quân tiên phong Goblin của Ma Vương dựng trại rào gỗ chiếm đường tiếp tế và vây hãm dân làng.'
      },
      {
        floor: 2,
        layout: 'RUINED_CHAMBERS',
        name: 'Phế Tích Đội Tuần Tra',
        shortName: 'Phế Tích Tuần Tra',
        bannerTitle: 'Chương I • Tầng 2/3: Phế Tích Đội Tuần Tra',
        mobileBanner: 'Ch.I (2/3): Phế Tích',
        bossId: 'boss_ch1_f2_slime_matriarch',
        subBossId: 'boss_ch1_f2_slime_matriarch',
        subBossSprite: 'slime_matriarch',
        subBossName: 'Mẫu Thể Slime Tím',
        lore: 'Các gian đá cổ sụp đổ ngập vũng nhớt tím ăn mòn do Quỷ Lực của Ma Vương tạo ra.'
      },
      {
        floor: 3,
        layout: 'BOSS_ARENA',
        name: 'Thung Lũng Vương Miện',
        shortName: 'Thung Lũng Vương Miện',
        bannerTitle: 'Chương I • Tầng 3/3: Thung Lũng Vương Miện',
        mobileBanner: 'Ch.I (3/3): Thung Lũng',
        bossId: 'boss_ch1_f3_slime_king',
        bossSprite: 'slime_king',
        bossName: 'Vua Slime Hoàng Kim',
        lore: 'Quảng trường thảo nguyên cổ nơi đặt Bệ Vương Miện — sào huyệt quyết chiến với Vua Slime Hoàng Kim.'
      }
    ]
  },
  {
    id: 2, isHub: false, chapter: 'CHƯƠNG II', name: 'Đầm Lầy Độc', icon: '🍄',
    w: 3600, h: 3600, border: 145, borderType: 'moss',
    ground: '#265344', accent: '#a3e635', tint: 'rgba(132, 204, 22, 0.07)',
    weather: 'spores', lvMin: 20, lvMax: 45, unlockLv: 16,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2700, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 3, label: 'Cổng Chương III: Sa Mạc Pharaoh' },
    bossName: 'Cổ Thụ Ma Thần', bossType: 'treant', bossSprite: 'treant',
    bossMat: { id: 'mat_treant', name: 'Tâm Mộc Cổ Thụ', icon: '🌳' },
    lore: 'Vùng đầm lầy hàng nghìn năm tuổi ngập chìm trong khí độc. Slime Độc, Cua Đầm Lầy mai cứng và bộ tộc Người Thằn Lằn canh giữ Cổ Thụ Ma Thần.',
    rescueLore: 'Các cổ thụ từng thì thầm lời chúc phúc, nhưng từ khi Quỷ Lực của Ma Vương thấm vào mạch nước ngầm, rễ cây biến thành xiềng xích giam cầm mọi sinh vật.',
    mobTypes: ['slime_toxic', 'swamp_crab', 'lizardman']
  },
  {
    id: 3, isHub: false, chapter: 'CHƯƠNG III', name: 'Sa Mạc Pharaoh', icon: '🏜️',
    w: 3600, h: 3600, border: 145, borderType: 'canyon',
    ground: '#c28445', accent: '#fde047', tint: 'rgba(251, 191, 36, 0.08)',
    weather: 'sand', lvMin: 45, lvMax: 75, unlockLv: 40,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 4, label: 'Cổng Chương IV: Đảo Ma Cà Rồng' },
    bossName: 'Đại Pháp Sư Cát Hoàng Kim', bossType: 'sand_sorcerer', bossSprite: 'sand_sorcerer',
    bossColor: '#f59e0b', // Boss Phụ 1: Rồng Xương Sa Mạc (bone_dragon) @ Nghĩa Địa Cổ Long | Boss Phụ 2: Sát Thủ Báo Tử (desert_stalker)
    bossMat: { id: 'mat_bone', name: 'Long Cốt Pharaoh', icon: '🦴' },
    lore: 'Vương quốc kim tự tháp cổ đại chôn vùi dưới bão cát. Bọ Cạp độc, Sát Thủ Sa Mạc, Pháp Sư Trói Cát, Bọ Hung và đội quân Người Xương canh giữ Đại Pháp Sư Cát Hoàng Kim; Rồng Xương Sa Mạc ngủ yên ở Nghĩa Địa Cổ Long còn Sát Thủ Báo Tử rình rập trong bóng cát.',
    rescueLore: 'Các Pharaoh cổ từng phong ấn một mảnh ấn ký cổ của Ma Vương dưới đền cát. Phía bên kia bờ biển đêm là Đảo Ma Cà Rồng bị nguyền rủa!',
    mobTypes: ['scorpion', 'desert_assassin', 'desert_mage', 'scarab', 'skeleton']
  },
  {
    id: 4, isHub: false, chapter: 'CHƯƠNG IV', name: 'Đảo Ma Cà Rồng', icon: '🦇',
    w: 3600, h: 3600, border: 155, borderType: 'ocean',
    ground: '#134074', accent: '#38bdf8', tint: 'rgba(14, 165, 233, 0.08)',
    weather: 'seamist', lvMin: 75, lvMax: 105, unlockLv: 68,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 5, label: 'Cổng Chương V: Vùng Núi Hỏa' },
    bossName: 'Bá Tước Huyết Ảnh', bossType: 'vampire_lord', bossSprite: 'vampire_lord',
    bossMat: { id: 'mat_vampire', name: 'Huyết Ấn Bá Tước', icon: '🧛' },
    lore: 'Hòn đảo lâu đài gothic cô lập giữa đại dương xanh thẫm về đêm. Lũ Dơi Huyết Ảnh và Hiệp Sĩ Hư Không canh gác Quan Tài Cổ của Bá Tước Huyết Ảnh.',
    rescueLore: 'Ánh trăng biển xanh rọi xuống tòa lâu đài ngập thảm đỏ. Khi Quan Tài Cổ bật nắp, Bá Tước sẽ hóa thành hàng trăm con dơi xé nát bầu trời!',
    mobTypes: ['bat', 'voidknight', 'lich']
  },
  {
    id: 5, isHub: false, chapter: 'CHƯƠNG V', name: 'Vùng Núi Hỏa', icon: '🌋',
    w: 3600, h: 3600, border: 145, borderType: 'lava',
    ground: '#4a211c', accent: '#fb923c', tint: 'rgba(249, 115, 22, 0.09)',
    weather: 'embers', lvMin: 105, lvMax: 145, unlockLv: 98,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 6, label: 'Cổng Chương VI: Đỉnh Tuyết Vĩnh Cửu' },
    bossName: 'Ma Vương Dung Nham', bossType: 'magma', bossSprite: 'magma',
    bossMat: { id: 'mat_magma', name: 'Lõi Dung Nham', icon: '🔥' },
    lore: 'Miệng núi lửa sôi sục nơi Thợ Rèn cổ đại từng đúc Thần Khí. Golem Hỏa, Thằn Lằn Lửa và Slime Hỏa bảo vệ Ma Vương Dung Nham cùng thanh Hỏa Ngục Đại Kiếm.',
    rescueLore: 'Ma Vương Dung Nham được sinh ra từ chính lò rèn của các vị thần khi nham thạch hòa lẫn năng lượng Hư Không!',
    mobTypes: ['fire_golem', 'fire_lizard', 'slime_fire']
  },
  {
    id: 6, isHub: false, chapter: 'CHƯƠNG VI', name: 'Đỉnh Tuyết Vĩnh Cửu', icon: '❄️',
    w: 3600, h: 3600, border: 145, borderType: 'ice',
    ground: '#33526e', accent: '#7dd3fc', tint: 'rgba(125, 211, 252, 0.08)',
    weather: 'snow', lvMin: 145, lvMax: 190, unlockLv: 138,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: { x: 3320, y: 1800, targetMapId: 7, label: 'Cổng Chương VII: Vực Thẳm Hư Không' },
    bossName: 'Băng Long Hoàng Đế', bossType: 'frostgolem', bossSprite: 'frost_dragon',
    bossMat: { id: 'mat_frost', name: 'Tinh Thể Băng Tâm', icon: '💎' },
    lore: 'Đỉnh núi lạnh giá chạm tầng mây, nơi Slime Băng, Pháp Sư Băng, Golem Băng và Troll Băng hung hãn canh gác cánh cổng dẫn tới Vực Thẳm Hư Không.',
    rescueLore: 'Trên đỉnh tuyết này không khí loãng đến mức pháp lực đóng băng. Chỉ khi diệt Băng Long mới mở được phong ấn Vực Thẳm Hư Không!',
    mobTypes: ['slime_ice', 'ice_mage', 'ice_golem', 'ice_troll']
  },
  {
    id: 7, isHub: false, chapter: 'CHƯƠNG VII', name: 'Vực Thẳm Hư Không', icon: '🌌',
    w: 3600, h: 3600, border: 145, borderType: 'void',
    ground: '#1d1330', accent: '#e879f9', tint: 'rgba(168, 85, 247, 0.1)',
    weather: 'void', lvMin: 190, lvMax: 260, unlockLv: 180,
    spawn: { x: 460, y: 1800 },
    returnPortal: { x: 260, y: 1800 },
    bossPos: { x: 2720, y: 1800 },
    nextPortal: null,
    bossName: 'Chúa Tể Hư Không', bossType: 'voidknight', bossSprite: 'void_lord',
    bossMat: { id: 'mat_void', name: 'Mảnh Hư Không Tối Thượng', icon: '🌌' },
    lore: 'Tâm điểm của mọi tai ương — không gian vỡ vụn trôi nổi giữa tinh vân. Đánh bại Chúa Tể Hư Không sẽ thanh tẩy lục địa và mở World Tier mới!',
    rescueLore: 'Ngươi đã đi tới tận cùng thế giới! Chúa Tể Hư Không không thể bị tiêu diệt hoàn toàn, nhưng mỗi lần hạ hắn sẽ mở ra Cấp Thế Giới cao hơn!',
    mobTypes: ['voidknight', 'skeleton', 'golem']
  },
  {
    id: 8, isHub: false, isRift: true, chapter: 'HẦM NGỤC VÔ TẬN', name: 'Vết Nứt Vô Cực (Endless Rift)', icon: '🌀',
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
    mobTypes: ['slime_grass', 'goblin_club', 'goblin_archer', 'slime_toxic', 'swamp_crab', 'lizardman', 'scorpion', 'desert_assassin', 'desert_mage', 'scarab', 'bat', 'lich', 'skeleton', 'fire_golem', 'fire_lizard', 'ice_mage', 'ice_troll', 'voidknight']
  }
];

/* ==================== MULTI-FLOOR CHAPTER HELPERS ==================== */
const getChapterFloors = (mapId) => {
  const m = MAPS.find(x => x.id === Number(mapId));
  if (!m) return [];
  if (Array.isArray(m.floors) && m.floors.length > 0) return m.floors;
  if (m.isHub || m.isRift) return [];
  return [{
    floor: 1,
    layout: 'STANDARD',
    name: m.name,
    shortName: m.name,
    bannerTitle: `${m.chapter}: ${m.name}`,
    mobileBanner: m.name,
    bossId: `boss_ch${m.id}_f1_${m.bossSprite || m.bossType || 'boss'}`,
    bossSprite: m.bossSprite || null,
    bossName: m.bossName || ''
  }];
};
const getChapterFloorCount = (mapId) => Math.max(1, getChapterFloors(mapId).length);
const getChapterFloorDef = (mapId, floorNum = 1) => {
  const list = getChapterFloors(mapId);
  if (!list.length) return null;
  const idx = Math.max(0, Math.min(list.length - 1, (Math.floor(Number(floorNum) || 1) - 1)));
  return list[idx];
};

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

/* ==================== 8 STRICT WEAPON TYPES (1 WEAPON TYPE PER HERO) ==================== */
const WEAPON_TYPES = [
  { id: 'greatsword', name: 'Đại Kiếm',         icon: '⚔️', range: 174, spd: 0.96, atkMult: 1.38, ranged: false, shape: 'wide_arc',    sprite: 'greatsword', desc: 'Chém vòng rộng uy lực cực đại' },
  { id: 'dagger',     name: 'Dao Găm',          icon: '🗡️', range: 122, spd: 1.54, atkMult: 0.90, ranged: false, shape: 'double_arc',  sprite: 'daggers',    desc: 'Liên trảm tốc độ chớp nhoáng' },
  { id: 'staff',      name: 'Trượng',           icon: '🪄', range: 445, spd: 1.08, atkMult: 1.18, ranged: true,  shape: 'orb',         sprite: 'staff',      desc: 'Phóng cầu pháp thuật & tia nguyên tố tầm xa' },
  { id: 'bow',        name: 'Cung',             icon: '🏹', range: 495, spd: 1.28, atkMult: 1.08, ranged: true,  shape: 'arrow',       sprite: 'longbow',    desc: 'Bắn mũi tên tầm xa xuyên phá chuẩn xác' },
  { id: 'book',       name: 'Sách',             icon: '📖', range: 430, spd: 1.20, atkMult: 0.92, ranged: true,  shape: 'homing_pair', sprite: 'grimoire',   desc: 'Phóng phép truy đuổi từ cổ thư bí thuật' },
  { id: 'axe',        name: 'Rìu',              icon: '🪓', range: 154, spd: 0.90, atkMult: 1.42, ranged: false, shape: 'heavy_arc',   sprite: 'battle_axe', desc: 'Bổ rìu cực nặng hất văng quái vật' },
  { id: 'gun',        name: 'Súng',             icon: '🔫', range: 455, spd: 1.40, atkMult: 0.98, ranged: true,  shape: 'bullet',      sprite: 'revolver',   desc: 'Xả đạn tốc độ cao xuyên giáp tầm xa' },
  { id: 'gloves',     name: 'Găng Tay Đấm Bốc', icon: '🥊', range: 118, spd: 1.56, atkMult: 0.94, ranged: false, shape: 'double_arc',  sprite: 'gauntlets',  desc: 'Liên quyền tốc độ sấm sét bộc phát hỏa khí' }
];

const ROLE_GROUPS = [
  { key: 'all',      label: 'Tất cả (12)', icon: '⚔️' },
  { key: 'fighter',  label: 'Đấu Sĩ',      icon: '🛡️' },
  { key: 'assassin', label: 'Sát Thủ',     icon: '🗡️' },
  { key: 'mage',     label: 'Pháp Sư',     icon: '🔮' },
  { key: 'ranger',   label: 'Xạ Thủ',      icon: '🏹' },
  { key: 'summoner', label: 'Triệu Hồi',   icon: '💀' }
];

/* ==================== 12 PLAYABLE HEROES (STRICT 1 WEAPON TYPE PER HERO) ==================== */
const HEROES = [
  {
    id: 'kael', name: 'Kael', title: 'Hiệp Sĩ Thánh Quang', role: 'Hiệp Sĩ / Đấu Sĩ', roleKey: 'fighter',
    asset: 'assets/heroes/kael.png',
    matchKeywords: ['paladin', 'kael', 'knight', 'brave', 'silver'],
    weaponType: 'greatsword',
    defaultWeaponName: 'Đại Kiếm Khởi Nguyên',
    accent: '#60a5fa',
    passive: 'Ý Chí Thánh Quang: Giảm 12% sát thương nhận vào, đánh trúng hồi 0.5% Max HP (CD 0.5s); đòn thứ 3 phóng Sóng Kiếm 110% ATK + tạo Khiên 5% Max HP!',
    base: { hp: 295, atk: 27, def: 15, crit: 14, critDmg: 170, atkSpd: 1.24, spd: 256 },
    skills: {
      Q: { name: 'Trảm Thánh Quang', icon: '⚡', cd: 4.0, mp: 20, desc: 'Phóng sóng kiếm ánh sáng xuyên kẻ địch gây 185% ATK.' },
      E: { name: 'Khiên Thánh Bảo Hộ', icon: '🛡️', cd: 7.0, mp: 32, desc: 'Tạo Khiên 20% Max HP (tồn tại 5s), hồi 12% Max HP và đẩy lùi + gây 125% ATK xung quanh.' },
      R: { name: 'Thiên Phạt Kiếm Trận', icon: '⚔️', cd: 14.0, mp: 55, desc: 'Triệu hồi 5 thanh Thánh Kiếm giáng xuống liên tiếp gây tổng 475% ATK (5×95%).' }
    }
  },
  {
    id: 'vesper', name: 'Vesper', title: 'Sát Thủ Bóng Đêm', role: 'Sát Thủ / Chí Mạng', roleKey: 'assassin',
    asset: 'assets/heroes/vesper.png',
    matchKeywords: ['assassin', 'rogue', 'vesper', 'shadow', 'nimble', 'indi'],
    weaponType: 'dagger',
    defaultWeaponName: 'Dao Găm Bóng Đêm',
    accent: '#22d3ee',
    passive: 'Mắt Sát Thủ: +6% Chí Mạng, +10% Tốc Đánh; mọi đòn Chí Mạng gây Xuất Huyết và tăng 25% tốc chạy sau khi hạ quái.',
    base: { hp: 230, atk: 26, def: 9, crit: 25, critDmg: 198, atkSpd: 1.56, spd: 282 },
    skills: {
      Q: { name: 'Phi Tiêu Bóng Đêm', icon: '✴️', cd: 3.2, mp: 18, desc: 'Phóng quạt 5 phi tiêu xuyên thấu gây 72% ATK mỗi tiêu (tiêu thứ 2+ cùng mục tiêu gây 55% ST).' },
      E: { name: 'Ảnh Bộ Tàng Hình', icon: '👤', cd: 6.5, mp: 30, desc: 'Dịch chuyển nhanh, để phân thân nổ 145% ATK & +25% Chí Mạng (4s).' },
      R: { name: 'Phân Thân Bóng Đêm', icon: '👥', cd: 14.0, mp: 55, desc: 'Triệu hồi 2 phân thân bóng tối tồn tại 8s, tự áp sát đánh (32% ATK) và mô phỏng đòn đánh/phi tiêu của Vesper (30% ATK, có thể Chí Mạng).' }
    }
  },
  {
    id: 'lyra', name: 'Lyra', title: 'Pháp Sư Nguyên Tố', role: 'Pháp Sư / AoE', roleKey: 'mage',
    asset: 'assets/heroes/lyra.png',
    matchKeywords: ['mage', 'lyra', 'arcane', 'wizard', 'mystical', 'poin'],
    weaponType: 'staff',
    defaultWeaponName: 'Trượng Tinh Tú',
    accent: '#c084fc',
    passive: 'Tinh Tú Cộng Hưởng: Giảm 10% hồi chiêu, +15% bán kính phép và đòn đánh thường 95% ATK nổ lan nguyên tố 90px.',
    base: { hp: 215, atk: 31, def: 8, crit: 15, critDmg: 175, atkSpd: 1.22, spd: 250 },
    skills: {
      Q: { name: 'Cầu Tinh Tú', icon: '🔮', cd: 3.8, mp: 24, desc: 'Bắn cầu tinh tú tự tìm mục tiêu và nổ AoE gây 195% ATK.' },
      E: { name: 'Vòng Xoáy Không Gian', icon: '🌀', cd: 7.5, mp: 38, desc: 'Tạo hố trọng lực kéo toàn bộ quái vào tâm & đốt liên tục 36% ATK/đợt (3.5s, ~288% ATK).' },
      R: { name: 'Mưa Thiên Thạch', icon: '☄️', cd: 15.0, mp: 65, desc: 'Gọi 5 thiên thạch khổng lồ giáng xuống gây 475% ATK (5×95%) + Thiêu Đốt.' }
    }
  },
  {
    id: 'sylvan', name: 'Sylvan', title: 'Cung Thủ Rừng Xanh', role: 'Cung Thủ / Cơ Động', roleKey: 'ranger',
    asset: 'assets/heroes/sylvan.png',
    matchKeywords: ['ranger', 'elven', 'sylvan', 'elf', 'archer', 'agile', 'emerald'],
    weaponType: 'bow',
    defaultWeaponName: 'Cung Rừng Xanh',
    accent: '#4ade80',
    passive: 'Gió Rừng Xanh: +12% Tốc Đánh & Tốc Chạy; mũi tên xuyên mục tiêu và tăng +25% ST khi bắn từ xa > 220px.',
    base: { hp: 225, atk: 25, def: 9, crit: 20, critDmg: 186, atkSpd: 1.48, spd: 274 },
    skills: {
      Q: { name: 'Tiễn Xuyên Phá', icon: '🏹', cd: 3.5, mp: 18, desc: 'Bắn mũi tên siêu tốc xuyên mọi mục tiêu trên đường thẳng gây 215% ATK.' },
      E: { name: 'Hoa Cỏ Trói Buộc', icon: '🌸', cd: 6.5, mp: 28, desc: 'Tung hạt giống bung nở thảm hoa cỏ rực rỡ (R=150px, 3s), gây 75% ATK & Giữ Chân quái 1.4s (Boss chậm 35%).' },
      R: { name: 'Bão Mưa Tên', icon: '🌧️', cd: 14.0, mp: 55, desc: 'Trút mưa tên liên tục 3.2 giây xuống vùng mục tiêu gây 52% ATK/đợt.' }
    }
  },
  {
    id: 'morwen', name: 'Morwen', title: 'Triệu Hồi Sư Tử Linh', role: 'Triệu Hồi / Độc', roleKey: 'summoner',
    asset: 'assets/heroes/morwen.png',
    matchKeywords: ['necromancer', 'morwen', 'skull', 'bone', 'sinister'],
    weaponType: 'book',
    defaultWeaponName: 'Sách Tử Linh',
    accent: '#84cc16',
    passive: 'Khế Ước Tử Linh: Đòn đánh 2×52% ATK từ Sách Tử Linh kèm Độc rỉa máu & kích hoạt Đệ Xương cuồng nộ!',
    base: { hp: 240, atk: 28, def: 10, crit: 14, critDmg: 170, atkSpd: 1.22, spd: 252 },
    skills: {
      Q: { name: 'Linh Hồn Đeo Bám', icon: '💀', cd: 3.8, mp: 22, desc: 'Thả 3 đầu lâu nguyền rủa tự đuổi quái gây 85% ATK mỗi đầu lâu + Trúng Độc.' },
      E: { name: 'Huyết Ấn Tử Linh', icon: '💚', cd: 9.0, mp: 34, desc: 'Tỏa sóng tử khí hồi ngay 12% Max HP & tăng +22% ST, +25% Tốc Đánh cho Morwen và toàn bộ Đệ Xương (7s).' },
      R: { name: 'Triệu Hồi Đội Quân Xương', icon: '🦴', cd: 14.5, mp: 58, desc: 'Chiêu cuối gọi 4 Chiến Binh Xương (62% ATK) mang hào quang tử khí tự động càn quét trong 20s!' }
    }
  },
  {
    id: 'ragnar', name: 'Ragnar', title: 'Cuồng Chiến Sĩ', role: 'Cuồng Chiến / Hút Máu', roleKey: 'fighter',
    asset: 'assets/heroes/ragnar.png',
    matchKeywords: ['berserker', 'ragnar', 'warrior', 'fierce', 'crimson'],
    weaponType: 'axe',
    defaultWeaponName: 'Rìu Chiến Bắc Địa',
    accent: '#f97316',
    passive: 'Máu Cuồng Chiến: Máu càng thấp càng tăng tới +35% ATK và +8% Hút Máu; bổ rìu hất văng quái cực mạnh.',
    base: { hp: 355, atk: 30, def: 17, crit: 13, critDmg: 172, atkSpd: 1.08, spd: 248 },
    skills: {
      Q: { name: 'Chém Cuồng Nộ', icon: '🪓', cd: 4.0, mp: 20, desc: 'Vung rìu vòng cung cực rộng gây 195% ATK và Chảy Máu.' },
      E: { name: 'Chiến Hống Tạo Giáp', icon: '🛡️', cd: 8.0, mp: 32, desc: 'Gầm vang tạo sóng âm đỏ cam, nhận ngay Giáp Ảo dày 22% Max HP tồn tại 5 giây.' },
      R: { name: 'Rung Chấn Địa Ngục', icon: '🌋', cd: 13.5, mp: 52, desc: 'Đập đất tạo 3 đợt rung chấn cực rộng (260→340px), gây 3×85% ATK, hất văng, Trói 1.4s & Choáng (0.85s quái / 0.30s Boss).' }
    }
  },
  {
    id: 'freya', name: 'Freya', title: 'Nữ Thần Băng Giá', role: 'Pháp Sư Băng', roleKey: 'mage',
    asset: 'assets/heroes/freya.png',
    matchKeywords: ['freya', 'ice', 'frost', 'valkyrie', 'snow'],
    weaponType: 'staff',
    defaultWeaponName: 'Trượng Băng Tinh',
    accent: '#38bdf8',
    passive: 'Băng Giá Vĩnh Cửu: Tia băng xuyên thấu làm chậm tức thì & gây +20% sát thương lên mục tiêu bị Đóng Băng.',
    base: { hp: 255, atk: 29, def: 12, crit: 16, critDmg: 180, atkSpd: 1.25, spd: 256 },
    skills: {
      Q: { name: 'Thương Băng Xuyên Thấu', icon: '❄️', cd: 3.4, mp: 22, desc: 'Phóng 3 thương băng xuyên mục tiêu gây 85% ATK mỗi thương (thương 2+ cùng mục tiêu 55% ST) & Làm Chậm.' },
      E: { name: 'Kỷ Băng Hà', icon: '🧊', cd: 7.2, mp: 38, desc: 'Đóng Băng quái xung quanh (1.1s quái / 0.4s Boss), gây 140% ATK + tạo Khiên Băng cố định 22% Max HP (5s).' },
      R: { name: 'Bão Tuyết Tận Thế', icon: '🌨️', cd: 14.5, mp: 64, desc: 'Gọi bão tuyết cực đại (4.2s) gây 8×48% ATK (384%) + liên tục Đóng Băng & Làm Chậm.' }
    }
  },
  {
    id: 'nova', name: 'Nova', title: 'Kỹ Sư Cơ Khí', role: 'Kỹ Sư Tháp Pháo', roleKey: 'summoner',
    asset: 'assets/heroes/nova.png',
    matchKeywords: ['nova', 'engineer', 'mecha', 'tech', 'goggles'],
    weaponType: 'gun',
    defaultWeaponName: 'Súng Cơ Khí Mk.I',
    accent: '#facc15',
    passive: 'Lõi Năng Lượng: +15% Giảm Hồi Chiêu; mỗi 3 phát bắn giảm 1s hồi Tháp Pháo; Tháp Pháo kế thừa 100% Chí Mạng.',
    base: { hp: 245, atk: 26, def: 11, crit: 18, critDmg: 180, atkSpd: 1.38, spd: 262 },
    skills: {
      Q: { name: 'Tên Lửa Tầm Nhiệt', icon: '🚀', cd: 3.8, mp: 22, desc: 'Phóng 3 tên lửa tự tìm mục tiêu nổ AoE gây 95% ATK mỗi quả.' },
      E: { name: 'Tháp Pháo Laser', icon: '🤖', cd: 8.5, mp: 38, desc: 'Đặt Tháp Pháo Tự Động bắn laser (0.65s/phát, 55% ATK) trong 20s (tối đa 2 tháp)!' },
      R: { name: 'Cộng Hưởng Pháo Laser', icon: '⚡', cd: 13.5, mp: 56, desc: 'Tất cả Tháp Pháo [E] gồng 0.35s rồi bắn Mega Laser (36% ATK/đợt × 7 đợt; tia 2+ cùng mục tiêu còn 45% ST)!' }
    }
  },
  {
    id: 'vlad', name: 'Vlad', title: 'Lãnh Chúa Huyết Tộc', role: 'Sát Thủ Huyết Tộc', roleKey: 'assassin',
    asset: 'assets/heroes/vlad.png',
    matchKeywords: ['vlad', 'vampire', 'alucard', 'crimson', 'blood'],
    weaponType: 'book',
    defaultWeaponName: 'Sách Huyết Tộc',
    accent: '#f43f5e',
    passive: 'Huyết Mạch Cổ Đại: Mặc định hút 1.0% sát thương gây ra thành Máu (tối đa bằng Max HP, không tạo giáp thừa); đòn đánh 2×56% ATK gây Chảy Máu.',
    base: { hp: 260, atk: 29, def: 11, crit: 20, critDmg: 188, atkSpd: 1.42, spd: 272 },
    skills: {
      Q: { name: 'Đàn Dơi Huyết Nguyệt', icon: '🦇', cd: 3.5, mp: 20, desc: 'Phóng 4 dơi huyết tộc tự đuổi quái gây 75% ATK + Chảy Máu, hồi 0.8% ST gây ra.' },
      E: { name: 'Khát Máu Quý Tộc', icon: '🩸', cd: 8.5, mp: 28, desc: 'Tỏa sương đỏ quanh thân (không gây ST): tăng +4%..6% Hút Máu và +20% Tốc Chạy trong 6 giây.' },
      R: { name: 'Huyết Vực Triệu Dơi', icon: '🌙', cd: 14.0, mp: 58, desc: 'Mở pháp trận đỏ rộng (R=240px, 4.5s) cắn xé 10×46% ATK (460%), hồi 0.8% tổng sát thương gây ra.' }
    }
  },
  {
    id: 'ryujin', name: 'Ryujin', title: 'Long Quyền Sư', role: 'Võ Sư Liên Kích', roleKey: 'fighter',
    asset: 'assets/heroes/ryujin.png',
    matchKeywords: ['ryujin', 'draco', 'dragon', 'monk', 'martial'],
    weaponType: 'gloves',
    defaultWeaponName: 'Găng Tay Đấm Bốc Long Quyền',
    accent: '#fb923c',
    passive: 'Long Hồn Bùng Cháy: Đánh trúng 2×48% ATK tích Long Khí (tối đa 5 tầng: +25% ATK & +15% Tốc Đánh); đòn thứ 3 nổ Hỏa Long Quyền 95% ATK!',
    base: { hp: 300, atk: 28, def: 14, crit: 18, critDmg: 185, atkSpd: 1.5, spd: 276 },
    skills: {
      Q: { name: 'Hỏa Long Tức', icon: '🔥', cd: 3.6, mp: 20, desc: 'Phun luồng lửa rồng hình nón rộng (65°, 230px) trong 0.8s gây 5×48% ATK (240%) + Thiêu Đốt.' },
      E: { name: 'Long Hồn Bộc Phát', icon: '🐉', cd: 8.5, mp: 30, desc: 'Bùng cháy hào quang rồng 7s: tăng +20% Sát Thương và kèm tia lửa cháy 25% ATK ở mọi đòn đánh thường.' },
      R: { name: 'Long Mẫu Giáng Thế', icon: '☄️', cd: 15.0, mp: 60, desc: 'Gọi Long Mẫu bay quét làn lửa (220×900px, 270% ATK): tâm làn 1.35x (365% ATK) & chậm 45%, hồi ngay 14% Max HP cho Ryujin!' }
    }
  },
  {
    id: 'vance', name: 'Vance', title: 'Thợ Săn Cơ Khí', role: 'Xạ Thủ Súng', roleKey: 'ranger',
    asset: 'assets/heroes/vance.png',
    matchKeywords: ['vance', 'gunslinger', 'cowboy', 'hunter', 'steampunk'],
    weaponType: 'gun',
    defaultWeaponName: 'Súng Lục Đồng Cổ',
    accent: '#d97706',
    passive: 'Mắt Diều Hâu: +12% Sát Thương Chí Mạng; mỗi phát bắn thứ 4 (125% ATK) chắc chắn 100% Chí Mạng & xuyên toàn bộ mục tiêu!',
    base: { hp: 235, atk: 27, def: 10, crit: 22, critDmg: 195, atkSpd: 1.52, spd: 268 },
    skills: {
      Q: { name: 'Loạt Đạn Bạc', icon: '🔫', cd: 3.3, mp: 18, desc: 'Xả quạt 5 viên đạn bạc tốc độ cao gây 75% ATK mỗi viên (viên 2+ cùng mục tiêu còn 50% ST).' },
      E: { name: 'Lộn Nhào & Bom Nổ', icon: '💣', cd: 6.2, mp: 30, desc: 'Lộn né đòn bất tử và ném 2 quả thuốc nổ gây 2×110% ATK + Choáng.' },
      R: { name: 'Bão Đạn Khai Hỏa', icon: '🎯', cd: 14.0, mp: 56, desc: 'Kích hoạt Bullet-Time 2.2s xả 10 phát đạn tầm nhiệt liên hoàn (42% ATK/viên, ~420% ATK)!' }
    }
  },
  {
    id: 'nyx', name: 'Nyx', title: 'Sứ Giả Hư Không', role: 'Pháp Sư Hư Không', roleKey: 'mage',
    asset: 'assets/heroes/nyx.png',
    matchKeywords: ['nyx', 'void', 'galaxy', 'cosmic', 'phantom'],
    weaponType: 'book',
    defaultWeaponName: 'Sách Hư Không',
    accent: '#a855f7',
    passive: 'Vết Nứt Vũ Trụ: Xuyên 15% giáp mọi kẻ địch & phóng chùm 3 cầu thiên hà (3×42% ATK) truy đuổi từ Sách Hư Không!',
    base: { hp: 220, atk: 32, def: 9, crit: 18, critDmg: 185, atkSpd: 1.28, spd: 262 },
    skills: {
      Q: { name: 'Tinh Thể Hư Không', icon: '✨', cd: 3.4, mp: 24, desc: 'Phóng 3 tinh thể hư không tự đuổi mục tiêu gây 3×95% ATK (285%).' },
      E: { name: 'Dịch Chuyển Không Gian', icon: '🌌', cd: 6.4, mp: 38, desc: 'Tức thời dịch chuyển 240px, kích nổ tinh vân 135% ATK ở cả điểm đi & đến (270%)!' },
      R: { name: 'Hố Đen Tận Thế', icon: '🕳️', cd: 15.0, mp: 66, desc: 'Mở Hố Đen hút toàn bộ quái vào tâm 3.2s gây 6×35% ATK rồi sụp đổ nổ 220% ATK (430%)!' }
    }
  }
];

const DEFAULT_UNLOCKED_HEROES = ['kael', 'lyra'];

const HERO_UNLOCK_RULES = {
  kael:   { heroId: 'kael',   starter: true,  chapter: 1, kind: 'starter',      reason: 'Mở khóa sẵn từ đầu hành trình' },
  lyra:   { heroId: 'lyra',   starter: true,  chapter: 1, kind: 'starter',      reason: 'Mở khóa sẵn từ đầu hành trình' },
  sylvan: { heroId: 'sylvan', starter: false, chapter: 2, kind: 'chapter_boss', bossType: 'treant', reason: 'Hoàn thành cốt truyện Chương II — Đầm Lầy Độc' },
  vesper: { heroId: 'vesper', starter: false, chapter: 3, kind: 'ch3_miniboss', bossTypes: ['bone_dragon', 'desert_stalker'], reason: 'Đánh bại Boss Phụ tại Chương III — Sa Mạc Pharaoh' },
  vance:  { heroId: 'vance',  starter: false, chapter: 3, kind: 'chapter_boss', bossType: 'sand_sorcerer', reason: 'Hoàn thành cốt truyện Chương III — Sa Mạc Pharaoh' },
  ragnar: { heroId: 'ragnar', starter: false, chapter: 4, kind: 'chapter_boss', bossType: 'vampire_lord', reason: 'Hoàn thành Chương IV — Đảo Ma Cà Rồng' },
  freya:  { heroId: 'freya',  starter: false, chapter: 4, kind: 'chapter_boss', bossType: 'vampire_lord', reason: 'Hoàn thành Chương IV — Đảo Ma Cà Rồng' },
  morwen: { heroId: 'morwen', starter: false, chapter: 5, kind: 'chapter_boss', bossType: 'magma', reason: 'Hoàn thành Chương V — Vùng Núi Hỏa' },
  vlad:   { heroId: 'vlad',   starter: false, chapter: 5, kind: 'chapter_boss', bossType: 'magma', reason: 'Hoàn thành Chương V — Vùng Núi Hỏa' },
  nova:   { heroId: 'nova',   starter: false, chapter: 6, kind: 'chapter_boss', bossType: 'frostgolem', reason: 'Hoàn thành Chương VI — Đỉnh Tuyết Vĩnh Cửu' },
  ryujin: { heroId: 'ryujin', starter: false, chapter: 6, kind: 'chapter_boss', bossType: 'frostgolem', reason: 'Hoàn thành Chương VI — Đỉnh Tuyết Vĩnh Cửu' },
  nyx:    { heroId: 'nyx',    starter: false, chapter: 7, kind: 'chapter_boss', bossType: 'voidknight', reason: 'Hoàn thành Chương VII — Chuộc lỗi của Nyx' }
};

function getHeroUnlockRule(heroId) {
  return HERO_UNLOCK_RULES[heroId] || { heroId, starter: false, chapter: 7, kind: 'story', reason: 'Hoàn thành cốt truyện tương ứng' };
}

const EQUIP_SLOTS = [
  { key: 'weapon', label: 'Vũ Khí',  icon: '⚔️' },
  { key: 'armor',  label: 'Áo Giáp', icon: '🛡️' },
  { key: 'helmet', label: 'Mũ / Nón',icon: '👑' },
  { key: 'boots',  label: 'Giày',    icon: '👢' },
  { key: 'ring',   label: 'Nhẫn',    icon: '💍' },
  { key: 'amulet', label: 'Cổ Vật',  icon: '🔮' }
];

const RARITIES = [
  { id: 0, key: 'common',    name: 'Trắng (Thường)',     shortName: 'Trắng',     color: '#cbd5e1', mult: 1.00, subs: 0, salvage: 8 },
  { id: 1, key: 'uncommon',  name: 'Xanh Lá (Hiếm)',     shortName: 'Xanh lá',   color: '#4ade80', mult: 1.30, subs: 1, salvage: 18 },
  { id: 2, key: 'rare',      name: 'Xanh Dương (Tinh Anh)', shortName: 'Xanh dương', color: '#60a5fa', mult: 1.65, subs: 2, salvage: 40 },
  { id: 3, key: 'epic',      name: 'Tím (Sử Thi)',       shortName: 'Tím',       color: '#c084fc', mult: 2.10, subs: 3, salvage: 90 },
  { id: 4, key: 'legendary', name: 'Vàng (Huyền Thoại)', shortName: 'Vàng',      color: '#fbbf24', mult: 2.65, subs: 4, salvage: 200 },
  { id: 5, key: 'mythic',    name: 'Đỏ (Thần Thoại)',    shortName: 'Đỏ',        color: '#f87171', mult: 3.25, subs: 4, salvage: 450 },
  { id: 6, key: 'mythic',    name: 'Đỏ (Nguyên Sơ)',     shortName: 'Đỏ',        color: '#e879f9', mult: 3.25, subs: 4, salvage: 650 }
];

const RARITY_KEY_BY_ID = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'mythic'];
const RARITY_ID_BY_KEY = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
function getRarityKey(r) {
  if (typeof r === 'string') return RARITY_ID_BY_KEY[r] !== undefined ? r : 'common';
  return RARITY_KEY_BY_ID[clamp(Math.floor(r || 0), 0, RARITY_KEY_BY_ID.length - 1)] || 'common';
}
function getRarityId(r) {
  if (typeof r === 'number') return clamp(Math.floor(r), 0, 5);
  return RARITY_ID_BY_KEY[r] ?? 0;
}

/* ==================== BALANCED STAT SCALING, 2x ENHANCE COST & DROP ECONOMY ==================== */
const GOLD_DROP_MULT = 0.33; // Siết lượng Vàng rơi xuống 33% (trong khoảng 30%–35%)
const MAX_MYTHIC_DROP_CHANCE = 0.01; // Trần cứng toàn game cho mọi nguồn rơi đồ Đỏ (Mythic) <= 1.0%
const MOB_WEAPON_DROP_CHANCE = 0.10; // Quái thường rơi vũ khí đúng 10%
const MOB_WEAPON_RARITY_WEIGHTS = [
  { rarity: 0, key: 'common',    chance: 90.05 },
  { rarity: 1, key: 'uncommon',  chance: 6.8   },
  { rarity: 2, key: 'rare',      chance: 2.5   },
  { rarity: 3, key: 'epic',      chance: 0.4   },
  { rarity: 4, key: 'legendary', chance: 0.2   },
  { rarity: 5, key: 'mythic',    chance: 0.05  }
];
// Tỷ lệ độ hiếm Rương Kho Báu (treasure_chest & rương thường/thưởng) chính xác 100.0%
const TREASURE_CHEST_RARITY_WEIGHTS = [
  { rarity: 0, key: 'common',    chance: 38.9 },
  { rarity: 1, key: 'uncommon',  chance: 30.0 },
  { rarity: 2, key: 'rare',      chance: 20.0 },
  { rarity: 3, key: 'epic',      chance: 10.0 },
  { rarity: 4, key: 'legendary', chance: 1.0  },
  { rarity: 5, key: 'mythic',    chance: 0.1  }
];
// Rương Mimic / Rương Khổng Lồ: 99.0% biến hình Boss Mimic King | 1.0% Rương Kho Báu Đặc Biệt
const MIMIC_CHEST_REAL_CHANCE = 0.01;
// Bảng tỷ lệ rơi trang bị/vũ khí (+0) của Rương Mimic / Vua Mimic chính xác 100.0% (Trần Đỏ 1.0%)
const MIMIC_CHEST_RARITY_WEIGHTS = [
  { rarity: 0, key: 'common',    chance: 10.0 },
  { rarity: 1, key: 'uncommon',  chance: 20.0 },
  { rarity: 2, key: 'rare',      chance: 36.0 },
  { rarity: 3, key: 'epic',      chance: 25.0 },
  { rarity: 4, key: 'legendary', chance: 8.0  },
  { rarity: 5, key: 'mythic',    chance: 1.0  }
];
// Hằng số Tổ Đội Quái (Squads), Room Pack Respawn & Chất Lượng Quái / Boss (KHÔNG đổi Drop/EXP/Vàng)
const ACTIVE_MOB_CAP_SOLO = 28;         // Trần cứng tối đa 28 quái thường hoạt động đồng thời (Solo — x2)
const ACTIVE_MOB_CAP_COOP = 36;         // Trần cứng tối đa 36 quái thường hoạt động đồng thời (Co-op 2+ người — x2)
const ROOM_PACK_MIN_SIZE = 6;           // Mỗi phòng/cụm 6–10 con quái (gấp đôi 3–5)
const ROOM_PACK_MAX_SIZE = 10;
const ROOM_PACK_RESPAWN_SEC = 8;        // Hồi sinh lại sau đúng 8 giây kể từ khi dọn sạch
const ROOM_PACK_RESPAWN_DIST = 0;       // Cho phép hồi sinh sau 8s ngay cả khi ở gần (mỗi quái tự giữ khoảng cách an toàn >=145px)
const SQUAD_ELITE_CHANCE = 0.24;        // ~22%–25% tổ đội có 1 Quái Tinh Anh dẫn đầu
const MOB_QUALITY_HP_MULT = 2.0;        // Quái thường: HP ×2.0
const ELITE_QUALITY_HP_MULT = 2.4;      // Quái Tinh Anh: HP ×2.4
const MOB_QUALITY_ATK_MULT = 1.25;      // Quái thường: ATK ×1.25
const ELITE_QUALITY_ATK_MULT = 1.35;    // Quái Tinh Anh: ATK ×1.35
const BOSS_QUALITY_HP_MULT = 2.15;      // Boss Chính / Hộ Vệ Vết Nứt / Boss Sự Kiện: HP ×2.15
const BOSS_QUALITY_ATK_MULT = 1.45;     // Boss Chính / Hộ Vệ Vết Nứt / Boss Sự Kiện: ATK ×1.45
const MINIBOSS_QUALITY_HP_MULT = 1.85;  // Mini-Boss (Goblin Warlord, Mãng Xà 5 Đầu, Bọ Cạp Chúa, Rift Ambush): HP ×1.85
const MINIBOSS_QUALITY_ATK_MULT = 1.35; // Mini-Boss: ATK ×1.35
const SHIELD_DURATION_SEC = 5.0;        // Thời gian tồn tại tối đa của mọi loại Giáp Ảo / Khiên (5 giây)
const HERO_EXP_NEXT_MULT = 2.0;         // Giảm tốc độ lên cấp gấp đôi (EXP yêu cầu mỗi cấp ×2.0)
function getHeroExpNext(level) {
  return Math.round(100 * HERO_EXP_NEXT_MULT * Math.pow(1.16, Math.max(0, (Math.floor(level) || 1) - 1)));
}
const CHAPTER_SQUAD_ROLES = {
  1: { front: ['goblin_club', 'slime_grass'],          back: ['goblin_archer'] },
  2: { front: ['swamp_crab', 'slime_toxic'],           back: ['lizardman'] },
  3: { front: ['scarab', 'skeleton', 'scorpion'],      back: ['desert_mage', 'desert_assassin'] },
  4: { front: ['voidknight'],                          back: ['bat'] },
  5: { front: ['fire_golem', 'slime_fire'],            back: ['fire_lizard'] },
  6: { front: ['ice_golem', 'ice_troll', 'slime_ice'], back: ['ice_mage'] },
  7: { front: ['golem', 'skeleton'],                   back: ['voidknight'] },
  8: {
    front: ['goblin_club', 'swamp_crab', 'scarab', 'fire_golem', 'ice_golem', 'ice_troll', 'golem'],
    back:  ['goblin_archer', 'desert_mage', 'desert_assassin', 'bat', 'fire_lizard', 'ice_mage', 'voidknight']
  }
};
const BOSS_DROP_TIERS = {
  tier1WeaponChance: 50,   // 50% Vũ Khí Trắng (+0) thuộc Rổ Vũ Khí Boss
  tier2MatChance: 40,      // 40% Vật Phẩm Boss Cấp 2
  tier3MatChance: 10       // 10% Vật Phẩm Boss Cấp 3
};

const RARITY_STAT_MULT = {
  common:    1.00,
  uncommon:  1.30,
  rare:      1.65,
  epic:      2.10,
  legendary: 2.65,
  mythic:    3.25
};

const WEAPON_BASE_ATK_CURVE = {
  common:    { base: 20, perLvl: 2.0  }, // +0 = 20, +20 = 60
  uncommon:  { base: 26, perLvl: 3.0  }, // +0 = 26, +20 = 86
  rare:      { base: 33, perLvl: 4.0  }, // +0 = 33, +20 = 113
  epic:      { base: 42, perLvl: 5.5  }, // +0 = 42, +20 = 152
  legendary: { base: 53, perLvl: 7.5  }, // +0 = 53, +20 = 203
  mythic:    { base: 65, perLvl: 10.0 }  // +0 = 65, +20 = 265
};

const WEAPON_ATK_BALANCE = {
  greatsword: 1.10,
  axe:        1.10,
  dagger:     0.95,
  bow:        0.95,
  gun:        0.95,
  staff:      1.00,
  book:       1.00,
  gloves:     1.00
};

function getChapterMult(chapter = 1) {
  const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
  return Math.round((1 + (ch - 1) * 0.08) * 100) / 100; // Ch.1 = 1.00x .. Ch.7 = 1.48x
}

// Hằng số cường hóa dùng chung cho Vũ Khí & Thánh Di Vật (đắt gấp đôi mỗi bậc hiếm!)
const MAX_WEAPON_ENHANCE = 20;
const RARITY_COST_MULT = {
  common:    1,
  uncommon:  2,
  rare:      4,
  epic:      8,
  legendary: 16,
  mythic:    32
};
const FODDER_BASE_EXP = {
  common:    100,
  uncommon:  200,
  rare:      400,
  epic:      800,
  legendary: 1600,
  mythic:    3200
};
const WEAPON_ENHANCE_MILESTONES = [4, 8, 12, 16, 20];

/* ==================== RESIN SYSTEM (GENSHIN-STYLE REAL-TIME OFFLINE REGEN) ==================== */
const RESIN_MAX = 160;                  // Giới hạn tối đa 160/160 Nhựa
const RESIN_REGEN_MS = 6 * 60 * 1000;   // 6 phút (360,000 ms) hồi +1 Nhựa thời gian thực
const DOMAIN_RESIN_COST = 20;           // Mở Rương/Cây Cổ Thụ Bí Cảnh tốn 20 Nhựa
const CONDENSED_RESIN_GAIN = 40;        // Nhựa Cô Đặc hồi +40 Nhựa
const CONDENSED_RESIN_ITEM = {
  id: 'condensed_resin',
  name: 'Nhựa Cô Đặc',
  icon: '🌙',
  gain: CONDENSED_RESIN_GAIN,
  color: '#38bdf8',
  desc: 'Tinh thể Nhựa nguyên chất cô đặc. Dùng ngay để hồi +40 Nhựa mở Rương Bí Cảnh Thánh Di Vật.'
};

/* ==================== ARTIFACT SLOTS, DROP RATES (40/30/20/7/2/1%), BALANCED SCALING ==================== */
const ARTIFACT_SLOTS = ['armor', 'helmet', 'boots', 'ring', 'amulet']; // 'relic' là bí danh của 'amulet' (Cổ Vật)
function normalizeArtifactSlot(slot) {
  return slot === 'relic' ? 'amulet' : slot;
}
function isArtifactSlot(slot) {
  return ARTIFACT_SLOTS.includes(normalizeArtifactSlot(slot));
}
const ARTIFACT_SLOT_META = {
  armor:  { key: 'armor',  alias: 'armor',  label: 'Áo Giáp', piecePrefix: 'Giáp',   icon: '🛡️' },
  helmet: { key: 'helmet', alias: 'helmet', label: 'Mũ',      piecePrefix: 'Mũ',     icon: '👑' },
  boots:  { key: 'boots',  alias: 'boots',  label: 'Giày',    piecePrefix: 'Giày',   icon: '👢' },
  ring:   { key: 'ring',   alias: 'ring',   label: 'Nhẫn',    piecePrefix: 'Nhẫn',   icon: '💍' },
  amulet: { key: 'amulet', alias: 'relic',  label: 'Cổ Vật',  piecePrefix: 'Cổ Vật', icon: '🔮' }
};

// Tỷ lệ độ hiếm Rương Bí Cảnh chính xác (tổng 100%): 40 / 30 / 20 / 7 / 2 / 1
const ARTIFACT_RARITY_WEIGHTS = [
  { rarity: 0, key: 'common',    chance: 40 },
  { rarity: 1, key: 'uncommon',  chance: 30 },
  { rarity: 2, key: 'rare',      chance: 20 },
  { rarity: 3, key: 'epic',      chance: 7  },
  { rarity: 4, key: 'legendary', chance: 2  },
  { rarity: 5, key: 'mythic',    chance: 1  }
];

// Hệ số dòng phụ Thánh Di Vật theo độ hiếm
const RARITY_SUB_MULT = {
  common:    1.00,
  uncommon:  1.15,
  rare:      1.30,
  epic:      1.50,
  legendary: 1.75,
  mythic:    2.00
};

// Dòng chính nền (+0), scale × RARITY_STAT_MULT × chapterMult, và tăng đều +11%/cấp (+20 = 3.20x!)
const ARTIFACT_MAIN_ENHANCE_PER_LVL = 0.11;
const ARTIFACT_MAIN_BASE = {
  armor:  { key: 'hp',      label: 'Máu (HP)',      base: 65,  sfx: ''  },
  helmet: { key: 'def',     label: 'Thủ (DEF)',     base: 5,   sfx: ''  },
  boots:  { key: 'spd',     label: 'Tốc Chạy',      base: 6,   sfx: ''  },
  ring:   { key: 'crit',    label: 'Chí Mạng',      base: 2.5, sfx: '%' },
  amulet: { key: 'critDmg', label: 'ST Chí Mạng',   base: 8.0, sfx: '%' }
};

// Số dòng phụ ban đầu & số dòng tối đa theo độ hiếm (Trắng 1, Xanh lá 2, Xanh dương 3, Tím 3-4, Vàng/Đỏ 4)
const ARTIFACT_SUB_COUNTS = {
  common:    { minInit: 1, maxInit: 1, maxLines: 1 },
  uncommon:  { minInit: 2, maxInit: 2, maxLines: 2 },
  rare:      { minInit: 3, maxInit: 3, maxLines: 3 },
  epic:      { minInit: 3, maxInit: 4, maxLines: 4 },
  legendary: { minInit: 4, maxInit: 4, maxLines: 4 },
  mythic:    { minInit: 4, maxInit: 4, maxLines: 4 }
};

// Dải giá trị dòng phụ nền (× RARITY_SUB_MULT) & trần chống tràn >100% cho Crit/CDR
const ARTIFACT_SUB_TABLE = [
  { key: 'atk',       label: 'Công (ATK)',     min: 3.0,  max: 6.0,  cap: 120, sfx: ''  },
  { key: 'hp',        label: 'Máu (HP)',       min: 18,   max: 36,   cap: 850, sfx: ''  },
  { key: 'def',       label: 'Thủ (DEF)',      min: 2.0,  max: 4.0,  cap: 75,  sfx: ''  },
  { key: 'crit',      label: 'Chí Mạng',       min: 1.0,  max: 2.2,  cap: 18,  sfx: '%' },
  { key: 'critDmg',   label: 'ST Chí Mạng',    min: 3.5,  max: 6.5,  cap: 55,  sfx: '%' },
  { key: 'atkSpd',    label: 'Tốc Đánh',       min: 1.5,  max: 3.0,  cap: 24,  sfx: '%' },
  { key: 'skillDmg',  label: 'ST Kỹ Năng',     min: 2.0,  max: 4.0,  cap: 32,  sfx: '%' },
  { key: 'spd',       label: 'Tốc Chạy',       min: 2.0,  max: 5.0,  cap: 38,  sfx: ''  },
  { key: 'lifesteal', label: 'Hút Máu',        min: 0.6,  max: 1.4,  cap: 12,  sfx: '%' },
  { key: 'cdr',       label: 'Giảm Hồi Chiêu', min: 1.2,  max: 2.4,  cap: 16,  sfx: '%' }
];

/* ==================== 28 BỘ THÁNH DI VẬT (4 BÍ CẢNH / CHƯƠNG × 7 CHƯƠNG) ==================== */
const ARTIFACT_SETS = {
  // ===== CHƯƠNG I: THẢO NGUYÊN CỔ ĐẠI =====
  art_ch1_1: {
    id: 'art_ch1_1', chapter: 1, index: 1, name: 'Kỵ Sĩ Thảo Nguyên', domainName: 'Đấu Trường Kỵ Sĩ Thảo Nguyên',
    icon: '⚔️', color: '#4ade80',
    b2: '+15% Công (ATK)',
    b4: '+32% Sát thương Đòn Đánh Thường',
    e2: { atkPct: 0.15 },
    e4: { basicDmgPct: 32 }
  },
  art_ch1_2: {
    id: 'art_ch1_2', chapter: 1, index: 2, name: 'Bước Chân Gió Xanh', domainName: 'Thung Lũng Gió Xanh',
    icon: '🍃', color: '#2dd4bf',
    b2: '+12% Tốc Chạy',
    b4: '+22% Tốc Đánh',
    e2: { spdPct: 0.12 },
    e4: { atkSpd: 22 }
  },
  art_ch1_3: {
    id: 'art_ch1_3', chapter: 1, index: 3, name: 'Sinh Mệnh Đại Ngàn', domainName: 'Thánh Lâm Đại Ngàn',
    icon: '💚', color: '#22c55e',
    b2: '+18% Máu Tối Đa (HP)',
    b4: '+35% Hiệu quả Hồi Máu & tự hồi 2% Max HP mỗi 3 giây',
    e2: { hpPct: 0.18 },
    e4: { healBonusPct: 35, hpRegenPct3s: 2 }
  },
  art_ch1_4: {
    id: 'art_ch1_4', chapter: 1, index: 4, name: 'Thợ Săn Tân Binh', domainName: 'Đồi Săn Bắn Cổ Đại',
    icon: '🎯', color: '#a3e635',
    b2: '+10% Tỉ lệ Chí Mạng',
    b4: '+30% Sát thương lên Quái Thường',
    e2: { crit: 10 },
    e4: { normalMobDmgPct: 30 }
  },

  // ===== CHƯƠNG II: ĐẦM LẦY ĐỘC =====
  art_ch2_1: {
    id: 'art_ch2_1', chapter: 2, index: 1, name: 'Nọc Độc Cổ Thụ', domainName: 'Đầm Bào Tử Cổ Thụ',
    icon: '☠️', color: '#84cc16',
    b2: '+35% Sát thương Độc',
    b4: 'Đòn đánh gây Độc (30% ATK/3s); hạ địch dính Độc sẽ lan Độc ra 170px xung quanh',
    e2: { poisonDmgPct: 35 },
    e4: { poisonSpread: true }
  },
  art_ch2_2: {
    id: 'art_ch2_2', chapter: 2, index: 2, name: 'Giáp Mai Đầm Lầy', domainName: 'Hầm Mai Cua Cổ',
    icon: '🛡️', color: '#10b981',
    b2: '+25% Thủ (DEF)',
    b4: 'Giảm 16% mọi sát thương nhận vào',
    e2: { defPct: 0.25 },
    e4: { dmgReductionPct: 16 }
  },
  art_ch2_3: {
    id: 'art_ch2_3', chapter: 2, index: 3, name: 'Linh Hồn Triệu Hồi', domainName: 'Miếu Linh Hồn Đầm Lầy',
    icon: '👻', color: '#34d399',
    b2: '+30% Máu Vật Triệu Hồi (Đệ Xương / Tháp Pháo / Phân Thân)',
    b4: '+40% Sát thương Vật Triệu Hồi & +4 giây thời gian tồn tại',
    e2: { summonHpPct: 30 },
    e4: { summonDmgPct: 40, summonDurBonus: 4 }
  },
  art_ch2_4: {
    id: 'art_ch2_4', chapter: 2, index: 4, name: 'Dây Leo Trói Buộc', domainName: 'Rừng Dây Leo Ma Quái',
    icon: '🌿', color: '#65a30d',
    b2: '+12% Giảm Hồi Chiêu (CDR)',
    b4: '+32% Sát thương lên kẻ địch đang bị Khống Chế (Chậm/Đóng Băng/Choáng/Trói)',
    e2: { cdr: 12 },
    e4: { ccBonusDmgPct: 32 }
  },

  // ===== CHƯƠNG III: SA MẠC PHARAOH =====
  art_ch3_1: {
    id: 'art_ch3_1', chapter: 3, index: 1, name: 'Ánh Dương Pharaoh', domainName: 'Kim Tự Tháp Ánh Dương',
    icon: '☀️', color: '#facc15',
    b2: '+12% Tỉ lệ Chí Mạng',
    b4: '+40% Sát thương Chí Mạng',
    e2: { crit: 12 },
    e4: { critDmg: 40 }
  },
  art_ch3_2: {
    id: 'art_ch3_2', chapter: 3, index: 2, name: 'Bóng Ma Cát Bụi', domainName: 'Đền Ảo Ảnh Sa Mạc',
    icon: '🏜️', color: '#eab308',
    b2: 'Xuyên 15% Giáp kẻ địch',
    b4: '+18% Tỉ lệ Né Tránh hoàn toàn đòn đánh của địch',
    e2: { armorPenPct: 15 },
    e4: { evadePct: 18 }
  },
  art_ch3_3: {
    id: 'art_ch3_3', chapter: 3, index: 3, name: 'Học Giả Cổ Ngữ', domainName: 'Thư Viện Cát Cổ Ngữ',
    icon: '📜', color: '#f59e0b',
    b2: '+12% Giảm Hồi Chiêu (CDR)',
    b4: '+30% Sát thương Kỹ Năng (Q / E / R)',
    e2: { cdr: 12 },
    e4: { skillDmg: 30 }
  },
  art_ch3_4: {
    id: 'art_ch3_4', chapter: 3, index: 4, name: 'Bọ Hung Hoàng Kim', domainName: 'Hầm Mộ Bọ Hung Vàng',
    icon: '🪲', color: '#fbbf24',
    b2: '+30% Độ dày Giáp Ảo nhận được',
    b4: 'Khi đang có Giáp Ảo tăng +28% Công (ATK) & vào chiến đấu tự nhận Giáp Ảo 18% HP',
    e2: { shieldPowerPct: 30 },
    e4: { shieldedAtkPct: 28, startShieldPct: 18 }
  },

  // ===== CHƯƠNG IV: ĐẢO MA CÀ RỒNG =====
  art_ch4_1: {
    id: 'art_ch4_1', chapter: 4, index: 1, name: 'Huyết Tộc Bất Diệt', domainName: 'Đại Sảnh Huyết Nguyệt',
    icon: '🩸', color: '#f43f5e',
    b2: '+6% Hút Máu',
    b4: 'Khi HP ≥ 80%: tăng +28% toàn bộ sát thương gây ra',
    e2: { lifesteal: 6 },
    e4: { highHpDmgPct: 28 }
  },
  art_ch4_2: {
    id: 'art_ch4_2', chapter: 4, index: 2, name: 'Dơi Đêm Huyết Ảnh', domainName: 'Tháp Chuông Dơi Đêm',
    icon: '🦇', color: '#e11d48',
    b2: '+28% Sát thương Chí Mạng',
    b4: 'Đòn Chí Mạng gây Xuất Huyết (45% ATK/3s) & +15% ST lên mục tiêu đang Chảy Máu',
    e2: { critDmg: 28 },
    e4: { bleedOnCrit: true, bleedBonusDmgPct: 15 }
  },
  art_ch4_3: {
    id: 'art_ch4_3', chapter: 4, index: 3, name: 'Quý Tộc Biển Đêm', domainName: 'Bến Cảng Huyết Tộc',
    icon: '🌙', color: '#be123c',
    b2: '+16% Tốc Đánh',
    b4: '+16% Giảm Hồi Chiêu (CDR) & +15 Tốc Chạy',
    e2: { atkSpd: 16 },
    e4: { cdr: 16, spd: 15 }
  },
  art_ch4_4: {
    id: 'art_ch4_4', chapter: 4, index: 4, name: 'Khiên Máu Lâu Đài', domainName: 'Pháo Đài Máu Cổ',
    icon: '🏰', color: '#fb7185',
    b2: '+22% Máu Tối Đa (HP)',
    b4: 'Chuyển hóa 3.5% Máu Tối Đa thành Công (ATK) trực tiếp',
    e2: { hpPct: 0.22 },
    e4: { hpToAtkPct: 0.035 }
  },

  // ===== CHƯƠNG V: VÙNG NÚI HỎA =====
  art_ch5_1: {
    id: 'art_ch5_1', chapter: 5, index: 1, name: 'Hỏa Thần Phẫn Nộ', domainName: 'Đền Thờ Hỏa Thần',
    icon: '🔥', color: '#f97316',
    b2: '+20% Sát thương Kỹ Năng',
    b4: 'Kỹ năng gây Thiêu Đốt (55% ATK/3s) & +20% ST lên kẻ địch đang bị Thiêu Đốt',
    e2: { skillDmg: 20 },
    e4: { skillBurn: true, burnBonusDmgPct: 20 }
  },
  art_ch5_2: {
    id: 'art_ch5_2', chapter: 5, index: 2, name: 'Lõi Dung Nham', domainName: 'Hố Dung Nham Sôi',
    icon: '🌋', color: '#ea580c',
    b2: '+22% Công (ATK)',
    b4: 'Hạ gục kẻ địch kích nổ Dung Nham 150px gây 135% ATK sát thương AoE',
    e2: { atkPct: 0.22 },
    e4: { lavaKillExplode: true }
  },
  art_ch5_3: {
    id: 'art_ch5_3', chapter: 5, index: 3, name: 'Chiến Giáp Hắc Diện', domainName: 'Lò Rèn Hắc Diện Thạch',
    icon: '🪨', color: '#dc2626',
    b2: '+18% Thủ (DEF) & +15% Máu (HP)',
    b4: 'Phản 35% sát thương nhận vào + 65% DEF thành sát thương chuẩn lên kẻ tấn công',
    e2: { defPct: 0.18, hpPct: 0.15 },
    e4: { reflectDmgPct: 35 }
  },
  art_ch5_4: {
    id: 'art_ch5_4', chapter: 5, index: 4, name: 'Long Hồn Bộc Phát', domainName: 'Hang Long Hỏa Cổ',
    icon: '🐉', color: '#fb923c',
    b2: '+16% Sát thương Kỹ Năng & +15% Hồi MP',
    b4: '+55% Sát thương Chiêu Cuối [R]',
    e2: { skillDmg: 16, mpRegenPct: 0.15 },
    e4: { ultDmgPct: 55 }
  },

  // ===== CHƯƠNG VI: ĐỈNH TUYẾT VĨNH CỬU =====
  art_ch6_1: {
    id: 'art_ch6_1', chapter: 6, index: 1, name: 'Băng Tâm Tuyệt Đối', domainName: 'Điện Pha Lê Băng Tâm',
    icon: '❄️', color: '#38bdf8',
    b2: '+12% Tỉ lệ Chí Mạng',
    b4: '+30% Tỉ lệ Chí Mạng lên địch bị Làm Chậm/Đóng Băng & đòn đánh làm chậm 20% (2s)',
    e2: { crit: 12 },
    e4: { frostCritBonus: 30, hitSlow: true }
  },
  art_ch6_2: {
    id: 'art_ch6_2', chapter: 6, index: 2, name: 'Giáp Băng Vĩnh Cửu', domainName: 'Pháo Đài Băng Vĩnh Cửu',
    icon: '🧊', color: '#0ea5e9',
    b2: 'Giảm 12% sát thương nhận vào',
    b4: 'Mỗi 12 giây tự động tạo Giáp Băng dày 22% Max HP (tồn tại 8s)',
    e2: { dmgReductionPct: 12 },
    e4: { autoShield12sPct: 22 }
  },
  art_ch6_3: {
    id: 'art_ch6_3', chapter: 6, index: 3, name: 'Pháp Sư Tuyết Sơn', domainName: 'Tháp Cổ Tuyết Sơn',
    icon: '🌨️', color: '#7dd3fc',
    b2: '+16% Giảm Hồi Chiêu (CDR)',
    b4: '+60% Tốc độ Hồi MP, +30 Max MP & giảm 15% tiêu hao MP kỹ năng',
    e2: { cdr: 16 },
    e4: { mpRegenPct: 0.60, flatMp: 30, mpCostReducePct: 15 }
  },
  art_ch6_4: {
    id: 'art_ch6_4', chapter: 6, index: 4, name: 'Cuồng Nộ Bắc Địa', domainName: 'Đấu Trường Bắc Địa',
    icon: '🪓', color: '#0284c7',
    b2: '+15% Công (ATK) & +5% Hút Máu',
    b4: 'HP càng thấp càng mạnh: nhận tối đa +50% Công (ATK) & +16% Hút Máu khi HP thấp',
    e2: { atkPct: 0.15, lifesteal: 5 },
    e4: { lowHpBerserk: true }
  },

  // ===== CHƯƠNG VII: VỰC THẲM HƯ KHÔNG =====
  art_ch7_1: {
    id: 'art_ch7_1', chapter: 7, index: 1, name: 'Chúa Tể Hư Không', domainName: 'Ngai Vàng Hư Không',
    icon: '🌌', color: '#a855f7',
    b2: 'Xuyên 20% Giáp mọi kẻ địch',
    b4: '+26% Sát thương Toàn Diện (Đánh thường, Kỹ năng & Triệu hồi)',
    e2: { armorPenPct: 20 },
    e4: { allDmgPct: 26 }
  },
  art_ch7_2: {
    id: 'art_ch7_2', chapter: 7, index: 2, name: 'Kẻ Hủy Diệt Tinh Vân', domainName: 'Lõi Tinh Vân Sụp Đổ',
    icon: '💥', color: '#c084fc',
    b2: '+14% Tỉ lệ Chí Mạng & +25% ST Chí Mạng',
    b4: 'Đòn Chí Mạng kích nổ Hư Không 140px gây 115% ATK AoE (hồi chiêu 1.8s)',
    e2: { crit: 14, critDmg: 25 },
    e4: { voidCritExplode: true }
  },
  art_ch7_3: {
    id: 'art_ch7_3', chapter: 7, index: 3, name: 'Thánh Di Vật Thần Khải', domainName: 'Thánh Điện Thần Khải',
    icon: '✨', color: '#e879f9',
    b2: '+18% Giảm Hồi Chiêu (CDR)',
    b4: '+35% Sát thương cho toàn bộ kỹ năng Q / E / R & +15% Bán kính AoE',
    e2: { cdr: 18 },
    e4: { skillDmg: 35, skillRadiusPct: 15 }
  },
  art_ch7_4: {
    id: 'art_ch7_4', chapter: 7, index: 4, name: 'Bất Hoại Vô Cực', domainName: 'Phế Tích Vô Cực',
    icon: '👑', color: '#d946ef',
    b2: '+22% Máu (HP) & +22% Thủ (DEF)',
    b4: 'Hồi sinh 1 lần mỗi trận khi chịu đòn chí tử (hồi 65% Max HP, bất tử 2.5s & đẩy lùi quái)',
    e2: { hpPct: 0.22, defPct: 0.22 },
    e4: { reviveOnce: true }
  }
};

const ARTIFACT_SET_IDS = Object.keys(ARTIFACT_SETS);
const ARTIFACT_DOMAINS = ARTIFACT_SET_IDS.map((sid) => {
  const s = ARTIFACT_SETS[sid];
  return {
    id: 'dom_' + sid,
    setId: sid,
    chapter: s.chapter,
    index: s.index,
    name: s.domainName,
    setName: s.name,
    icon: s.icon,
    color: s.color,
    resinCost: DOMAIN_RESIN_COST,
    waves: 3,
    b2: s.b2,
    b4: s.b4
  };
});
const getArtifactSetDef = (setId) => ARTIFACT_SETS[setId] || null;
const getDomainDef = (domainId) => ARTIFACT_DOMAINS.find(d => d.id === domainId || d.setId === domainId) || ARTIFACT_DOMAINS[0];
const getChapterDomains = (ch) => ARTIFACT_DOMAINS.filter(d => d.chapter === clamp(Math.floor(Number(ch) || 1), 1, 7));

function expNeeded(lvl, rarity) {
  const rKey = getRarityKey(rarity);
  const mult = RARITY_COST_MULT[rKey] || 1;
  return (40 + Math.max(0, Math.floor(lvl || 0)) * 15) * mult;
}

function totalExpForLevels(fromLvl, toLvl, rarity) {
  let sum = 0;
  for (let l = Math.max(0, Math.floor(fromLvl)); l < Math.min(MAX_WEAPON_ENHANCE, Math.floor(toLvl)); l++) {
    sum += expNeeded(l, rarity);
  }
  return sum;
}

function getFodderExp(item) {
  if (!item) return 0;
  const rKey = getRarityKey(item.rarity);
  const baseExp = FODDER_BASE_EXP[rKey] || 100;
  const enhLvl = Math.max(0, Math.floor(item.enhance || 0));
  const invested = (enhLvl > 0 || (item.exp || 0) > 0)
    ? (totalExpForLevels(0, enhLvl, rKey) + Math.max(0, Math.floor(item.exp || 0)))
    : 0;
  return Math.round(baseExp + invested * 0.80);
}

const SUBSTAT_POOL = [
  { key: 'atk',       label: 'Công (ATK)',     min: 4,   max: 14, sfx: '' },
  { key: 'hp',        label: 'Máu (HP)',       min: 26,  max: 96, sfx: '' },
  { key: 'def',       label: 'Thủ (DEF)',      min: 2,   max: 8,  sfx: '' },
  { key: 'crit',      label: 'Chí Mạng',       min: 1.5, max: 6,  sfx: '%' },
  { key: 'critDmg',   label: 'ST Chí Mạng',    min: 8,   max: 24, sfx: '%' },
  { key: 'atkSpd',    label: 'Tốc Đánh',       min: 3,   max: 11, sfx: '%' },
  { key: 'skillDmg',  label: 'ST Kỹ Năng',     min: 4,   max: 12, sfx: '%' },
  { key: 'spd',       label: 'Tốc Chạy',       min: 4,   max: 14, sfx: '' },
  { key: 'lifesteal', label: 'Hút Máu',        min: 1,   max: 4,  sfx: '%' },
  { key: 'cdr',       label: 'Giảm Hồi Chiêu', min: 2,   max: 9,  sfx: '%' }
];

/* ==================== 6 MAIN NPCS ==================== */
const NPCS = {
  eldrin: {
    id: 'eldrin', name: 'Học Giả Eldrin', role: 'Lưu Trữ Sư Thư Viện', color: '#60a5fa',
    x: 3770, y: 2025,
    greeting: 'Chào vị anh hùng! Chào mừng tới Thư Viện Phố Đông. Quân đoàn của Ma Vương đang bao trùm bảy vùng đất Aetheria. Hãy xem Sổ Tay Quái Vật hoặc nhận Nhiệm Vụ Chính Tuyến từ ta để cùng nhau dẹp yên tai họa!'
  },
  borin: {
    id: 'borin', name: 'Thợ Rèn Borin', role: 'Bậc Thầy Lò Rèn', color: '#fb923c',
    x: 1750, y: 2030,
    greeting: 'Haha! Nghe tiếng búa đập chưa? Đem Vàng, Tinh Chất hoặc Nguyên Liệu từ các Boss chương tới Khu Lò Rèn Phía Tây, ta sẽ rèn cho ngươi những món Vũ Khí sắc bén đúng chuẩn từng lớp tướng!'
  },
  seraphina: {
    id: 'seraphina', name: 'Nữ Tu Sĩ Seraphina', role: 'Người Giữ Ánh Sáng', color: '#f472b6',
    x: 2570, y: 1040,
    greeting: 'Ánh sáng từ Đại Thánh Đường và Tượng Đài Thần Khải luôn che chở cho ngươi. Hãy nghỉ ngơi hồi phục hoàn toàn sinh lực, nhận một Phước Lành Chuyến Đi kéo dài 10 phút, hoặc thanh tẩy lại điểm Kỹ Năng nếu muốn đổi lối đánh.'
  },
  carpenter: {
    id: 'carpenter', name: 'Thợ Mộc Cedric', role: 'Chủ Tiệm Nội Thất', color: '#fbbf24',
    x: 4465, y: 2025,
    greeting: 'Hoan nghênh ghé Tiệm Nội Thất Aetheria! Nhà riêng của bạn ở Khu Tây đã sẵn sàng rồi đấy — mua thêm bàn ghế, đèn chùm, lò sưởi, thảm hoàng gia hoặc lát sàn mới rồi về Phòng Riêng bấm [🔨 Trang Trí] nhé!'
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

/* ==================== 7-CHAPTER MAIN STORY QUESTS (FROM ELDRIN) ==================== */
const STORY_QUESTS = [
  {
    id: 'st_ch1', chapter: 1, title: 'Chương I: Khởi Nguồn Tai Ương',
    desc: 'Tiến vào Thảo Nguyên Cổ Đại, tiêu diệt Vua Slime Hoàng Kim để mở khóa Cổng sang Đầm Lầy Độc.',
    eldrinIntro: 'Quân đoàn của Ma Vương đang hoành hành tại Thảo Nguyên Cổ Đại. Đàn Slime Cỏ và Goblin đang tụ tập dưới trướng Vua Slime Hoàng Kim. Hãy bước qua Cổng Cổ Ngữ phía Bắc Thánh Địa và hạ gục nó!',
    checkKey: 'bossMap_1', target: 1,
    rewardGold: 1200, rewardEss: 160, rewardCondensedResin: 1, rewardText: '🪙1.200 + ✨160 + 🌙1 Nhựa Cô Đặc (+40) + Vũ Khí Sử Thi',
    rewardWeapon: 3
  },
  {
    id: 'st_ch2', chapter: 2, title: 'Chương II: Bào Tử Mục Nát',
    desc: 'Tiến vào Đầm Lầy Độc và thanh tẩy Cổ Thụ Ma Thần.',
    eldrinIntro: 'Thảo Nguyên đã tạm yên, nhưng mạch độc đang lan từ Đầm Lầy Độc. Cổ Thụ Ma Thần từng là vị thần bảo hộ khu rừng — hãy giải thoát cho nó!',
    checkKey: 'bossMap_2', target: 1,
    rewardGold: 2200, rewardEss: 280, rewardCondensedResin: 1, rewardText: '🪙2.200 + ✨280 + 🌙1 Nhựa Cô Đặc + Giáp Huyền Thoại',
    rewardItem: { slot: 'armor', minRar: 4, setId: 'art_ch2_2' }
  },
  {
    id: 'st_ch3', chapter: 3, title: 'Chương III: Lăng Mộ Bão Cát',
    desc: 'Vượt qua Sa Mạc Pharaoh và đánh bại Rồng Xương Sa Mạc.',
    eldrinIntro: 'Dưới lớp cát nóng Sa Mạc Pharaoh là nơi các vị vua cổ phong ấn luồng Quỷ Lực cổ xưa của Ma Vương. Đại Pháp Sư Cát Hoàng Kim đang khuấy động bão cát — hãy ngăn hắn trước khi bão cát nuốt chửng lục địa!',
    checkKey: 'bossMap_3', target: 1,
    rewardGold: 3400, rewardEss: 420, rewardCondensedResin: 1, rewardText: '🪙3.400 + ✨420 + 🌙1 Nhựa Cô Đặc + Nhẫn Huyền Thoại',
    rewardItem: { slot: 'ring', minRar: 4, setId: 'art_ch3_1' }
  },
  {
    id: 'st_ch4', chapter: 4, title: 'Chương IV: Đảo Huyết Nguyệt Giữa Biển',
    desc: 'Vượt biển đêm lên Đảo Ma Cà Rồng, mở Quan Tài Cổ và tiêu diệt Bá Tước Huyết Ảnh.',
    eldrinIntro: 'Giữa vùng biển đêm xanh thẫm là Đảo Ma Cà Rồng cổ xưa! Bá Tước Huyết Ảnh đang ẩn náu trong lâu đài gothic cùng bầy Dơi và kỵ sĩ hắc ám dưới trướng Ma Vương. Hãy hạ hắn để mở đường tới Vùng Núi Hỏa!',
    checkKey: 'bossMap_4', target: 1,
    rewardGold: 4300, rewardEss: 520, rewardCondensedResin: 2, rewardText: '🪙4.300 + ✨520 + 🌙2 Nhựa Cô Đặc + Giày Huyền Thoại',
    rewardItem: { slot: 'boots', minRar: 4, setId: 'art_ch4_1' }
  },
  {
    id: 'st_ch5', chapter: 5, title: 'Chương V: Ngọn Lửa Lò Rèn Cổ',
    desc: 'Chinh phục Vùng Núi Hỏa và hạ gục Ma Vương Dung Nham.',
    eldrinIntro: 'Vùng Núi Hỏa đang phun trào dữ dội! Ma Vương Dung Nham đã chiếm giữ Lò Rèn của các vị thần và thanh Hỏa Ngục Đại Kiếm. Hãy hạ hắn để đoạt lại sức mạnh lửa thiêng!',
    checkKey: 'bossMap_5', target: 1,
    rewardGold: 5600, rewardEss: 680, rewardCondensedResin: 2, rewardText: '🔥 HỎA NGỤC ĐẠI KIẾM (Đỏ) + 🌙2 Nhựa Cô Đặc + 🪙5.600',
    rewardUnique: 'inferno_blade'
  },
  {
    id: 'st_ch6', chapter: 6, title: 'Chương VI: Phong Ấn Đỉnh Tuyết',
    desc: 'Leo lên Đỉnh Tuyết Vĩnh Cửu và tiêu diệt Băng Long Hoàng Đế.',
    eldrinIntro: 'Băng Long Hoàng Đế đang bảo vệ phong ấn cuối cùng chặn đường tiến vào sào huyệt sâu nhất của Ma Vương. Hãy mang ngọn lửa từ Núi Hỏa lên đỉnh tuyết phá vỡ băng vĩnh cửu!',
    checkKey: 'bossMap_6', target: 1,
    rewardGold: 7800, rewardEss: 900, rewardCondensedResin: 2, rewardText: '🪙7.800 + ✨900 + 🌙2 Nhựa Cô Đặc + Cổ Vật Đỏ',
    rewardItem: { slot: 'amulet', minRar: 5, setId: 'art_ch6_1' }
  },
  {
    id: 'st_ch7', chapter: 7, title: 'Chương VII: Tận Cùng Hư Không',
    desc: 'Bước vào Vực Thẳm Hư Không và tiêu diệt Chúa Tể Hư Không để khai mở World Tier cao hơn!',
    eldrinIntro: 'Đây là trận chiến quyết định vận mệnh Aetheria! Chúa Tể Hư Không đang chờ ở tâm điểm Vực Thẳm Hư Không. Hãy tập hợp trang bị mạnh nhất và kết thúc tai ương này!',
    checkKey: 'bossMap_7', target: 1,
    rewardGold: 13000, rewardEss: 1600, rewardCondensedResin: 3, rewardText: '🌌 Vũ Khí Đỏ đúng hệ Tướng + 🌙3 Nhựa Cô Đặc + 🪙13.000',
    rewardWeapon: 5
  }
];

/* ==================== MONSTER ARCHETYPE STAT & AI PROFILES ==================== */
const MOB_PROFILES = {
  // Ch.I Thảo Nguyên Cổ Đại
  slime_grass:     { name: 'Slime Cỏ',            hpMult: 0.92, atkMult: 0.90, defMult: 0.85, spd: 102, r: 16, ai: 'melee_hop' },
  goblin_club:     { name: 'Goblin Cầm Gậy',      hpMult: 0.96, atkMult: 1.05, defMult: 0.90, spd: 128, r: 16, ai: 'melee_rush' },
  goblin_archer:   { name: 'Goblin Cầm Cung',     hpMult: 0.80, atkMult: 0.98, defMult: 0.78, spd: 104, r: 15, ai: 'archer', rangeMin: 245, rangeMax: 335 },
  // Ch.II Đầm Lầy Độc
  slime_toxic:     { name: 'Slime Độc',           hpMult: 0.98, atkMult: 0.96, defMult: 0.90, spd: 98,  r: 16, ai: 'toxic_slime' },
  swamp_crab:      { name: 'Cua Đầm Lầy',         hpMult: 1.38, atkMult: 1.12, defMult: 2.15, spd: 86,  r: 19, ai: 'crab_shell' },
  lizardman:       { name: 'Người Thằn Lằn',      hpMult: 1.04, atkMult: 1.14, defMult: 1.00, spd: 134, r: 17, ai: 'lunge_melee' },
  // Ch.III Sa Mạc Pharaoh
  scorpion:        { name: 'Bọ Cạp Sa Mạc',       hpMult: 1.02, atkMult: 1.12, defMult: 1.05, spd: 126, r: 17, ai: 'poison_sting' },
  desert_assassin: { name: 'Sát Thủ Sa Mạc',      hpMult: 0.92, atkMult: 1.24, defMult: 0.85, spd: 154, r: 16, ai: 'assassin_dash' },
  desert_mage:     { name: 'Pháp Sư Sa Mạc',      hpMult: 0.88, atkMult: 1.06, defMult: 0.82, spd: 96,  r: 16, ai: 'sand_mage', rangeMin: 245, rangeMax: 340 },
  scarab:          { name: 'Quái Vật Bọ Hung',    hpMult: 1.32, atkMult: 1.18, defMult: 1.85, spd: 96,  r: 18, ai: 'scarab_charge' },
  skeleton:        { name: 'Người Xương',         hpMult: 1.08, atkMult: 1.12, defMult: 1.12, spd: 108, r: 17, ai: 'melee_rush' },
  // Ch.IV Đảo Ma Cà Rồng (Lâu đài Ma Cà Rồng)
  bat:             { name: 'Dơi Huyết Ảnh',          hpMult: 0.88, atkMult: 1.08, defMult: 0.85, spd: 130, r: 16, ai: 'bat_ranged', rangeMin: 240, rangeMax: 330 },
  lich:            { name: 'Pháp Sư Tử Linh (Lich)', hpMult: 0.96, atkMult: 1.18, defMult: 0.90, spd: 98,  r: 17, ai: 'lich_mage',  rangeMin: 250, rangeMax: 345 },
  voidknight:      { name: 'Hiệp Sĩ Hư Không',       hpMult: 1.28, atkMult: 1.26, defMult: 1.35, spd: 124, r: 19, ai: 'lunge_melee' },
  // Ch.V Vùng Núi Hỏa
  fire_golem:      { name: 'Golem Hỏa',           hpMult: 1.65, atkMult: 1.28, defMult: 1.80, spd: 78,  r: 22, ai: 'fire_stomp' },
  fire_lizard:     { name: 'Thằn Lằn Lửa',        hpMult: 1.02, atkMult: 1.16, defMult: 0.95, spd: 132, r: 17, ai: 'fire_spit', rangeMin: 240, rangeMax: 335 },
  slime_fire:      { name: 'Slime Hỏa',           hpMult: 0.95, atkMult: 1.10, defMult: 0.88, spd: 112, r: 16, ai: 'fire_slime' },
  // Ch.VI Đỉnh Tuyết Vĩnh Cửu
  slime_ice:       { name: 'Slime Băng',          hpMult: 1.02, atkMult: 1.02, defMult: 1.05, spd: 100, r: 16, ai: 'ice_slime' },
  ice_mage:        { name: 'Pháp Sư Băng',        hpMult: 0.90, atkMult: 1.14, defMult: 0.85, spd: 94,  r: 16, ai: 'ice_mage', rangeMin: 250, rangeMax: 340 },
  ice_golem:       { name: 'Golem Băng',          hpMult: 1.75, atkMult: 1.26, defMult: 2.05, spd: 74,  r: 23, ai: 'ice_stomp' },
  ice_troll:       { name: 'Troll Băng',          hpMult: 1.58, atkMult: 1.34, defMult: 1.30, spd: 108, r: 22, ai: 'ice_troll' },
  // Legacy & Special
  slime:           { name: 'Slime Cổ Đại',        hpMult: 0.95, atkMult: 0.95, defMult: 0.90, spd: 102, r: 16, ai: 'melee_hop' },
  slime_blood:     { name: 'Slime Huyết',         hpMult: 1.00, atkMult: 1.06, defMult: 0.92, spd: 106, r: 16, ai: 'melee_hop' },
  goblin:          { name: 'Goblin Đột Kích',     hpMult: 0.96, atkMult: 1.02, defMult: 0.90, spd: 124, r: 16, ai: 'melee_rush' },
  golem:           { name: 'Golem Hư Không',      hpMult: 1.65, atkMult: 1.24, defMult: 1.85, spd: 82,  r: 21, ai: 'melee_rush' }
};

/* ==================== MONSTER BESTIARY (PERMANENT STAT BONUSES!) ==================== */
const BESTIARY_DEFS = [
  // Ch.I
  { id: 'slime_grass',     chapter: 'Ch.I',   name: 'Slime Cỏ',            icon: '🟢', target: 15, bonusKey: 'hp',       bonusVal: 45,  bonusLabel: '+45 Máu vĩnh viễn',       bio: 'Sinh vật thạch xanh lá mang mầm cỏ trên đỉnh, nhảy áp sát cắn cận chiến trên Thảo Nguyên Cổ Đại.' },
  { id: 'goblin_club',     chapter: 'Ch.I',   name: 'Goblin Cầm Gậy',      icon: '👺', target: 15, bonusKey: 'spd',      bonusVal: 6,   bonusLabel: '+6 Tốc Chạy vĩnh viễn',   bio: 'Yêu tinh nhanh nhẹn cầm chùy gỗ gai lao thẳng vào áp sát đập mạnh.' },
  { id: 'goblin_archer',   chapter: 'Ch.I',   name: 'Goblin Cầm Cung',     icon: '🏹', target: 15, bonusKey: 'crit',     bonusVal: 2,   bonusLabel: '+2% Chí Mạng vĩnh viễn',  bio: 'Xạ thủ yêu tinh giữ khoảng cách 220–320px, giương cung ngắm bắn mũi tên gỗ từ xa.' },
  // Ch.II
  { id: 'slime_toxic',     chapter: 'Ch.II',  name: 'Slime Độc',           icon: '🟣', target: 15, bonusKey: 'hp',       bonusVal: 50,  bonusLabel: '+50 Máu vĩnh viễn',       bio: 'Thạch tím-lục chứa đầy độc tố đầm lầy; khi tan vỡ để lại vũng độc ăn mòn mặt đất.' },
  { id: 'swamp_crab',      chapter: 'Ch.II',  name: 'Cua Đầm Lầy',         icon: '🦀', target: 12, bonusKey: 'def',      bonusVal: 8,   bonusLabel: '+8 Thủ (DEF) vĩnh viễn',  bio: 'Quái vật giáp mai cực cứng, kẹp càng uy lực và biết co vào mai giảm mạnh sát thương.' },
  { id: 'lizardman',       chapter: 'Ch.II',  name: 'Người Thằn Lằn',      icon: '🦎', target: 15, bonusKey: 'spd',      bonusVal: 7,   bonusLabel: '+7 Tốc Chạy vĩnh viễn',   bio: 'Chiến binh bò sát nhanh nhẹn của đầm lầy, chuyên lao lướt tầm ngắn đâm giáo sắc bén.' },
  // Ch.III
  { id: 'scorpion',        chapter: 'Ch.III', name: 'Bọ Cạp Sa Mạc',       icon: '🦂', target: 15, bonusKey: 'atk',      bonusVal: 8,   bonusLabel: '+8 Công (ATK) vĩnh viễn', bio: 'Bọ cạp khổng lồ với chiếc đuôi chích nọc độc di chuyển thoăn thoắt trên cồn cát.' },
  { id: 'desert_assassin', chapter: 'Ch.III', name: 'Sát Thủ Sa Mạc',      icon: '🥷', target: 12, bonusKey: 'crit',     bonusVal: 2.5, bonusLabel: '+2.5% Chí Mạng vĩnh viễn',bio: 'Kẻ hành thích quấn khăn cát di chuyển cực nhanh, lướt ngắn chém song đoản đao chí tử.' },
  { id: 'desert_mage',     chapter: 'Ch.III', name: 'Pháp Sư Sa Mạc',      icon: '🧙', target: 12, bonusKey: 'critDmg',  bonusVal: 12,  bonusLabel: '+12% ST Chí Mạng vĩnh viễn',bio: 'Triệu hồi vòng cát xoáy dưới chân kẻ địch — chạm phải sẽ bị Trói Cát giữ chân tại chỗ!' },
  { id: 'scarab',          chapter: 'Ch.III', name: 'Quái Vật Bọ Hung',    icon: '🪲', target: 12, bonusKey: 'def',      bonusVal: 8,   bonusLabel: '+8 Thủ (DEF) vĩnh viễn',  bio: 'Bọ hung giáp vàng-đen cứng cáp, tụ lực lao húc thẳng như đạn pháo.' },
  { id: 'skeleton',        chapter: 'Ch.III', name: 'Chiến Binh Khô Lâu',  icon: '💀', target: 15, bonusKey: 'atk',      bonusVal: 10,  bonusLabel: '+10 Công (ATK) vĩnh viễn',bio: 'Cận vệ bất tử của các Pharaoh cổ đại, vung kiếm khiên áp sát chém mạnh.' },
  // Ch.IV
  { id: 'bat',             chapter: 'Ch.IV',  name: 'Dơi Huyết Ảnh',       icon: '🦇', target: 15, bonusKey: 'crit',     bonusVal: 3,   bonusLabel: '+3% Chí Mạng vĩnh viễn',  bio: 'Đàn dơi đêm trên Đảo Ma Cà Rồng, bay lượn phóng sóng âm và cầu huyết năng từ xa.' },
  { id: 'lich',            chapter: 'Ch.IV',  name: 'Pháp Sư Tử Linh',     icon: '💀', target: 12, bonusKey: 'critDmg',  bonusVal: 14,  bonusLabel: '+14% ST Chí Mạng vĩnh viễn', bio: 'Pháp sư tử linh cổ đại phục vụ trong lâu đài huyết tộc, sử dụng quyền trượng triệu hồi ma thuật bóng tối và cầu phép tím từ xa.' },
  { id: 'voidknight',      chapter: 'Ch.IV',  name: 'Hiệp Sĩ Hư Không',    icon: '👾', target: 12, bonusKey: 'critDmg',  bonusVal: 16,  bonusLabel: '+16% ST Chí Mạng vĩnh viễn',bio: 'Chiến binh bóng tối tuần tra lâu đài Ma Cà Rồng và Vực Hư Không với những nhát chém chớp nhoáng.' },
  { id: 'vampire_lord',    chapter: 'Ch.IV',  name: 'Bá Tước Huyết Ảnh',   icon: '🧛', target: 1,  bonusKey: 'lifesteal',bonusVal: 2,   bonusLabel: '+2% Hút Máu vĩnh viễn',   bio: 'Chúa tể lâu đài giữa biển đêm, hóa thân thành đàn dơi lao xé và gọi mưa dơi huyết tộc.' },
  // Ch.V
  { id: 'fire_golem',      chapter: 'Ch.V',   name: 'Golem Hỏa',           icon: '🌋', target: 12, bonusKey: 'hp',       bonusVal: 65,  bonusLabel: '+65 Máu vĩnh viễn',       bio: 'Khối đá núi lửa nứt mạch nham thạch máu cực trâu, dậm đất tạo vòng sóng lửa nóng bỏng.' },
  { id: 'fire_lizard',     chapter: 'Ch.V',   name: 'Thằn Lằn Lửa',        icon: '🦎', target: 15, bonusKey: 'atk',      bonusVal: 10,  bonusLabel: '+10 Công (ATK) vĩnh viễn',bio: 'Bò sát hỏa diệm nhanh nhẹn phun cầu lửa tầm trung thiêu đốt kẻ xâm nhập.' },
  { id: 'slime_fire',      chapter: 'Ch.V',   name: 'Slime Hỏa',           icon: '🔥', target: 15, bonusKey: 'critDmg',  bonusVal: 12,  bonusLabel: '+12% ST Chí Mạng vĩnh viễn',bio: 'Thạch nham thạch phát sáng cam đỏ, phát nổ tia lửa khi bị tiêu diệt.' },
  // Ch.VI
  { id: 'slime_ice',       chapter: 'Ch.VI',  name: 'Slime Băng',          icon: '🧊', target: 15, bonusKey: 'def',      bonusVal: 7,   bonusLabel: '+7 Thủ (DEF) vĩnh viễn',  bio: 'Thạch pha lê băng giá, mỗi cú chạm đều làm chậm tốc chạy kẻ địch.' },
  { id: 'ice_mage',        chapter: 'Ch.VI',  name: 'Pháp Sư Băng',        icon: '❄️', target: 12, bonusKey: 'crit',     bonusVal: 3,   bonusLabel: '+3% Chí Mạng vĩnh viễn',  bio: 'Phóng gai băng tầm xa và trải vòng sương giá đóng băng bước chân đối thủ.' },
  { id: 'ice_golem',       chapter: 'Ch.VI',  name: 'Golem Băng',          icon: '💎', target: 12, bonusKey: 'def',      bonusVal: 10,  bonusLabel: '+10 Thủ (DEF) vĩnh viễn', bio: 'Khối băng pha lê khổng lồ giáp dày, đập đất tạo gai băng sắc nhọn.' },
  { id: 'ice_troll',       chapter: 'Ch.VI',  name: 'Troll Băng',          icon: '👹', target: 12, bonusKey: 'hp',       bonusVal: 75,  bonusLabel: '+75 Máu vĩnh viễn',       bio: 'Quái thú hung hãn vung chùy băng gây choáng nhẹ và tự hồi máu khi không bị đánh.' },
  // Ch.VII & Hidden Bosses
  { id: 'golem',           chapter: 'Ch.VII', name: 'Golem Hư Không',      icon: '🗿', target: 12, bonusKey: 'def',      bonusVal: 10,  bonusLabel: '+10 Thủ (DEF) vĩnh viễn', bio: 'Cự nhân đá mang lõi tinh vân Hư Không, phòng thủ kiên cố trong Vực Thẳm.' },
  { id: 'bloodwolf',       chapter: 'Sự Kiện',name: 'Huyết Lang Ma Vương', icon: '🐺', target: 1,  bonusKey: 'lifesteal',bonusVal: 3,   bonusLabel: '+3% Hút Máu vĩnh viễn',   bio: 'Ác thú xuất hiện ngay khi Huyết Nguyệt giáng lâm; máu càng thấp càng cuồng nộ.' },
  { id: 'mimic',           chapter: 'Sự Kiện',name: 'Vua Rương Quái Vật',  icon: '🧰', target: 1,  bonusKey: 'atk',      bonusVal: 20,  bonusLabel: '+20 Công (ATK) vĩnh viễn',bio: 'Kẻ giả dạng Rương Khổng Lồ cuối Đoàn Quái Kho Báu để nuốt chửng kẻ tham lam.' }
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

/* ==================== 14 NAMED BOSS CRAFTING MATERIALS (TIERS 2 & 3, CH.I -> CH.VII) ==================== */
const BOSS_CRAFT_MATERIALS = {
  boss_mat_t2_ch1: {
    id: 'boss_mat_t2_ch1', chapter: 1, tier: 2, bossName: 'Vua Slime Hoàng Kim',
    name: 'Gel Hoàng Kim Kết Tinh', icon: '🟨', color: '#facc15', accent: '#fef08a',
    desc: 'Khối thạch vàng đặc quánh rỉ ra từ thân Vua Slime, ánh lên tia sáng kim loại.'
  },
  boss_mat_t3_ch1: {
    id: 'boss_mat_t3_ch1', chapter: 1, tier: 3, bossName: 'Vua Slime Hoàng Kim',
    name: 'Mảnh Vương Miện Slime', icon: '👑', color: '#f59e0b', accent: '#ef4444',
    desc: 'Mảnh vàng ròng khảm hồng ngọc vỡ từ vương miện Vua Slime, lưu giữ xung lực Hoàng Kim Chấn.'
  },
  boss_mat_t2_ch2: {
    id: 'boss_mat_t2_ch2', chapter: 2, tier: 2, bossName: 'Cổ Thụ Ma Thần',
    name: 'Nhựa Độc Cổ Thụ', icon: '🧪', color: '#84cc16', accent: '#a855f7',
    desc: 'Lọ nhựa cây tím-lục đặc sánh rỉ từ vỏ Cổ Thụ, bốc hơi axit ăn mòn.'
  },
  boss_mat_t3_ch2: {
    id: 'boss_mat_t3_ch2', chapter: 2, tier: 3, bossName: 'Cổ Thụ Ma Thần',
    name: 'Lõi Tim Rừng Độc', icon: '🌳', color: '#22c55e', accent: '#bef264',
    desc: 'Khối gỗ hóa ngọc đen-lục ở tâm Cổ Thụ, thấm đẫm Độc Tố Rừng Độc.'
  },
  boss_mat_t2_ch3: {
    id: 'boss_mat_t2_ch3', chapter: 3, tier: 2, bossName: 'Đại Pháp Sư Cát Hoàng Kim',
    name: 'Xương Sườn Cổ Long', icon: '🦴', color: '#eab308', accent: '#fef3c7',
    desc: 'Đốt xương trắng ngà cứng như thép phủ cát vàng, khắc mờ ký tự Pharaoh.'
  },
  boss_mat_t3_ch3: {
    id: 'boss_mat_t3_ch3', chapter: 3, tier: 3, bossName: 'Đại Pháp Sư Cát Hoàng Kim',
    name: 'Hồn Ngọc Rồng Xương', icon: '💠', color: '#d97706', accent: '#c084fc',
    desc: 'Tinh thể tím-vàng lấy từ hốc ngực Rồng Xương, ẩn chứa Lời Nguyền Cát Bụi.'
  },
  boss_mat_t2_ch4: {
    id: 'boss_mat_t2_ch4', chapter: 4, tier: 2, bossName: 'Bá Tước Huyết Ảnh',
    name: 'Nanh Dơi Quý Tộc', icon: '🦷', color: '#f43f5e', accent: '#ffe4e6',
    desc: 'Răng nanh sắc lẹm ánh đỏ thẫm của Huyết Tộc Biển Đêm, lạnh toát khi chạm vào.'
  },
  boss_mat_t3_ch4: {
    id: 'boss_mat_t3_ch4', chapter: 4, tier: 3, bossName: 'Bá Tước Huyết Ảnh',
    name: 'Huyết Tinh Bá Tước', icon: '🩸', color: '#be123c', accent: '#fb7185',
    desc: 'Viên hồng ngọc cô đặc từ huyết mạch thuần chủng của Bá Tước, mang sức mạnh Huyết Ảnh Trảo.'
  },
  boss_mat_t2_ch5: {
    id: 'boss_mat_t2_ch5', chapter: 5, tier: 2, bossName: 'Ma Vương Dung Nham',
    name: 'Đá Hắc Diện Nung Đỏ', icon: '🪨', color: '#ea580c', accent: '#fb923c',
    desc: 'Mảnh giáp núi lửa đen nứt mạch nham thạch rực hồng không bao giờ nguội.'
  },
  boss_mat_t3_ch5: {
    id: 'boss_mat_t3_ch5', chapter: 5, tier: 3, bossName: 'Ma Vương Dung Nham',
    name: 'Lõi Hỏa Ngục Tinh Khiết', icon: '🔥', color: '#f97316', accent: '#fde047',
    desc: 'Quả cầu dung nham cô đặc xoay tròn trong lớp vỏ đá cháy, chứa uy lực Bùng Nổ Nham Thạch.'
  },
  boss_mat_t2_ch6: {
    id: 'boss_mat_t2_ch6', chapter: 6, tier: 2, bossName: 'Băng Long Hoàng Đế',
    name: 'Vảy Băng Pha Lê', icon: '❄️', color: '#38bdf8', accent: '#e0f2fe',
    desc: 'Chiếc vảy rồng trong suốt sắc cạnh như kim cương xanh băng, làm đóng sương không khí.'
  },
  boss_mat_t3_ch6: {
    id: 'boss_mat_t3_ch6', chapter: 6, tier: 3, bossName: 'Băng Long Hoàng Đế',
    name: 'Trái Tim Sương Giá', icon: '💎', color: '#0284c7', accent: '#7dd3fc',
    desc: 'Tinh thể băng vĩnh cửu ngưng tụ từ hơi thở Băng Long, phát ra hàn khí Sương Giá Vĩnh Cửu.'
  },
  boss_mat_t2_ch7: {
    id: 'boss_mat_t2_ch7', chapter: 7, tier: 2, bossName: 'Chúa Tể Hư Không',
    name: 'Mảnh Vỡ Tinh Vân', icon: '✨', color: '#a855f7', accent: '#e879f9',
    desc: 'Mảnh tinh thể đen-tím lơ lửng bất chấp trọng lực, rỉ ra năng lượng Hư Không.'
  },
  boss_mat_t3_ch7: {
    id: 'boss_mat_t3_ch7', chapter: 7, tier: 3, bossName: 'Chúa Tể Hư Không',
    name: 'Con Mắt Hư Không', icon: '🌌', color: '#9333ea', accent: '#f0abfc',
    desc: 'Lõi tinh cầu tím sẫm của Chúa Tể Hư Không làm bóp méo không gian, mang sức mạnh Vết Cắt Hư Không.'
  }
};
const BOSS_CRAFT_MATERIAL_LIST = Object.values(BOSS_CRAFT_MATERIALS);
const getBossMaterialDef = id => BOSS_CRAFT_MATERIALS[id] || null;
const getBossMaterialId = (chapter, tier) => `boss_mat_t${tier === 3 ? 3 : 2}_ch${clamp(Math.floor(chapter || 1), 1, 7)}`;

/* ==================== 3-LAYER BORIN MIXING FORGE & 7 RED PASSIVES ==================== */
const FORGE_MODES = {
  2: {
    tier: 2,
    label: 'Rèn Cấp 2',
    coreNeed: 2,
    catalystNeed: 1,
    totalNeed: 3,
    baseGold: 350,
    goldPerChapter: 150,
    rates: [
      { rarity: 2, key: 'rare',      label: 'Xanh dương', chance: 70 },
      { rarity: 3, key: 'epic',      label: 'Tím',        chance: 29 },
      { rarity: 4, key: 'legendary', label: 'Vàng',       chance: 1  }
    ]
  },
  3: {
    tier: 3,
    label: 'Rèn Cấp 3',
    coreNeed: 3,
    catalystNeed: 1,
    totalNeed: 4,
    baseGold: 1000,
    goldPerChapter: 350,
    rates: [
      { rarity: 3, key: 'epic',      label: 'Tím',  chance: 80 },
      { rarity: 4, key: 'legendary', label: 'Vàng', chance: 19 },
      { rarity: 5, key: 'mythic',    label: 'Đỏ',   chance: 1  }
    ]
  }
};

const BOSS_FORGE_PROFILES = {
  1: {
    chapter: 1, bossName: 'Vua Slime Hoàng Kim', themeName: 'Hoàng Kim', color: '#facc15', icon: '👑',
    weaponPool: ['greatsword', 'gauntlets', 'staff'],
    themeDesc: '+20% giá trị dòng HP & cộng thêm HP nền',
    theme: { hpLinePct: 0.20, flatHpBase: 45 },
    redPassive: {
      id: 'hoang_kim_chan', chapter: 1, name: 'Hoàng Kim Chấn', icon: '💛', color: '#facc15',
      desc: '22% tỷ lệ nổ sóng vàng gây sát thương theo 8% HP tối đa + Choáng 0.6s (CD 2.5s).'
    }
  },
  2: {
    chapter: 2, bossName: 'Cổ Thụ Ma Thần', themeName: 'Độc Dược', color: '#84cc16', icon: '🌳',
    weaponPool: ['longbow', 'grimoire', 'staff'],
    themeDesc: '+8% Tốc đánh cơ bản & thêm sát thương độc nhẹ mỗi đòn',
    theme: { atkSpd: 8, poisonHitPct: 0.14 },
    redPassive: {
      id: 'doc_to_rung_doc', chapter: 2, name: 'Độc Tố Rừng Độc', icon: '☠️', color: '#84cc16',
      desc: 'Mỗi đòn áp Trúng Độc 4s, cộng dồn tối đa 5 tầng ăn mòn máu địch.'
    }
  },
  3: {
    chapter: 3, bossName: 'Rồng Xương Sa Mạc', themeName: 'Sa Mạc', color: '#eab308', icon: '🦴',
    weaponPool: ['daggers', 'greatsword', 'longbow'],
    themeDesc: '+4% Tỉ lệ Chí mạng cơ bản',
    theme: { crit: 4 },
    redPassive: {
      id: 'loi_nguyen_cat_bui', chapter: 3, name: 'Lời Nguyền Cát Bụi', icon: '🏜️', color: '#eab308',
      desc: 'Giảm 20% Giáp địch trong 4s & 20% tỷ lệ Trói Chân Cát 0.8s (CD 3s).'
    }
  },
  4: {
    chapter: 4, bossName: 'Bá Tước Huyết Ảnh', themeName: 'Huyết Ảnh', color: '#f43f5e', icon: '🦇',
    weaponPool: ['daggers', 'grimoire', 'revolver'],
    themeDesc: '+3%–5% Hút máu (tăng dần từ Xanh dương → Đỏ)',
    theme: { lifestealByRar: { common: 2.0, uncommon: 2.5, rare: 3.0, epic: 3.6, legendary: 4.3, mythic: 5.0 } },
    redPassive: {
      id: 'huyet_anh_trao', chapter: 4, name: 'Huyết Ảnh Trảo', icon: '🩸', color: '#f43f5e',
      desc: 'Đòn đánh gây Xuất Huyết & triệu hồi Dơi Huyết tấn công mục tiêu mỗi 4s.'
    }
  },
  5: {
    chapter: 5, bossName: 'Ma Vương Dung Nham', themeName: 'Hỏa Ngục', color: '#fb923c', icon: '🔥',
    weaponPool: ['greatsword', 'battle_axe', 'gauntlets'],
    themeDesc: '+12% ATK nền',
    theme: { atkPct: 0.12 },
    redPassive: {
      id: 'bung_no_nham_thach', chapter: 5, name: 'Bùng Nổ Nham Thạch', icon: '🌋', color: '#f97316',
      desc: 'Đòn Chí Mạng kích hoạt nổ lửa AOE nhỏ gây 75% ATK + Thiêu Đốt (CD 0.6s).'
    }
  },
  6: {
    chapter: 6, bossName: 'Băng Long Hoàng Đế', themeName: 'Sương Giá', color: '#38bdf8', icon: '❄️',
    weaponPool: ['battle_axe', 'staff', 'longbow'],
    themeDesc: '+4% Giảm Hồi Chiêu (CDR) cộng thêm',
    theme: { cdr: 4 },
    redPassive: {
      id: 'suong_gia_vinh_cuu', chapter: 6, name: 'Sương Giá Vĩnh Cửu', icon: '🧊', color: '#38bdf8',
      desc: 'Làm chậm địch 35% trong 3s; đủ 5 đòn gây Đóng Băng 1s.'
    }
  },
  7: {
    chapter: 7, bossName: 'Chúa Tể Hư Không', themeName: 'Tinh Vân', color: '#c084fc', icon: '🌌',
    weaponPool: ['revolver', 'grimoire', 'daggers'],
    themeDesc: '+15% Sát thương Chí mạng & hệ số Chương cao nhất (1.48x)',
    theme: { critDmg: 15 },
    redPassive: {
      id: 'vet_cat_hu_khong', chapter: 7, name: 'Vết Cắt Hư Không', icon: '🌌', color: '#c084fc',
      desc: 'Xuyên 25% Giáp mọi đòn & mỗi đòn thứ 4 gây thêm 110% ATK Sát Thương Chuẩn.'
    }
  }
};

const RED_WEAPON_PASSIVES = Object.fromEntries(
  Object.values(BOSS_FORGE_PROFILES).map(p => [p.redPassive.id, p.redPassive])
);
const getBossForgeProfile = ch => BOSS_FORGE_PROFILES[clamp(Math.floor(Number(ch) || 1), 1, 7)] || BOSS_FORGE_PROFILES[1];
const getForgeGoldCost = (tier, coreChapter) => {
  const fm = FORGE_MODES[tier === 3 ? 3 : 2];
  return fm.baseGold + clamp(Math.floor(coreChapter || 1), 1, 7) * fm.goldPerChapter;
};

/* Legacy alias kept empty/mapped cleanly for any external reference */
const BOSS_CRAFT_RECIPES = [];

/* ==================== 5-TIER MINI-BOSS MATERIALS (SKILL BREAKTHROUGH LV.5 / 10 / 13 / 15 / 19) ==================== */
const MINIBOSS_MATERIALS = {
  miniboss_mat_1: {
    id: 'miniboss_mat_1', tier: 1, milestoneLv: 5, reqCount: 2,
    chapters: [1, 2],
    name: 'Huy Hiệu Chiến Tướng Goblin',
    shortName: 'Huy Hiệu Goblin',
    icon: '🛡️', color: '#4ade80', accent: '#bbf7d0',
    asset: 'assets/items/miniboss_mat_1.png',
    source: '100% rơi 1–2x từ Thủ Lĩnh Goblin Bạo Chúa (Doanh Trại Goblin Ch.I) • 15% Quái Tinh Anh Ch.I–II',
    desc: 'Huy hiệu chiến tướng nạm ngọc lục bảo đoạt từ Thủ Lĩnh Goblin Bạo Chúa. Bắt buộc cho đột phá Kỹ Năng mốc Lv.5 (cần 2x).'
  },
  miniboss_mat_2: {
    id: 'miniboss_mat_2', tier: 2, milestoneLv: 10, reqCount: 3,
    chapters: [2, 3],
    name: 'Hạch Tinh Song Độc',
    shortName: 'Hạch Song Độc',
    icon: '💚', color: '#4ade80', accent: '#c084fc',
    asset: 'assets/items/miniboss_mat_2.png',
    source: '100% rơi 1–2x từ Mãng Xà 5 Đầu & Bọ Cạp Chúa Đầm Lầy (Chương II) • 15% Quái Tinh Anh Ch.III',
    desc: 'Tinh thể song độc kết tinh từ Mãng Xà 5 Đầu và Bọ Cạp Chúa Đầm Lầy. Bắt buộc cho đột phá Kỹ Năng mốc Lv.10 (cần 3x).'
  },
  miniboss_mat_3: {
    id: 'miniboss_mat_3', tier: 3, milestoneLv: 13, reqCount: 4,
    chapters: [4],
    name: 'Hạch Tinh Mini-Boss Bậc III (Huyết Đảo)',
    shortName: 'Hạch Tinh Bậc III',
    icon: '🟣', color: '#c084fc', accent: '#f472b6',
    asset: 'assets/items/miniboss_mat_3.png',
    source: 'Mini-Boss Đảo Ma Cà Rồng (Tạm rơi 15% từ Quái Tinh Anh Ch.IV)',
    desc: 'Huyết hạch tím thẫm đập nhịp giữa màn sương Huyết Đảo. Bắt buộc cho đột phá Kỹ Năng mốc Lv.13 & mở Nhánh 2 (cần 4x).'
  },
  miniboss_mat_4: {
    id: 'miniboss_mat_4', tier: 4, milestoneLv: 15, reqCount: 5,
    chapters: [5, 6],
    name: 'Hạch Tinh Mini-Boss Bậc IV (Hỏa – Băng)',
    shortName: 'Hạch Tinh Bậc IV',
    icon: '🟠', color: '#fbbf24', accent: '#fb923c',
    asset: 'assets/items/miniboss_mat_4.png',
    source: 'Mini-Boss Núi Hỏa – Đỉnh Tuyết (Tạm rơi 15% từ Quái Tinh Anh Ch.V–VI)',
    desc: 'Song cực hạch tinh dung hòa ngọn lửa nham thạch và băng vĩnh cửu. Bắt buộc cho đột phá Kỹ Năng mốc Lv.15 (cần 5x).'
  },
  miniboss_mat_5: {
    id: 'miniboss_mat_5', tier: 5, milestoneLv: 19, reqCount: 6,
    chapters: [7],
    name: 'Hạch Tinh Mini-Boss Bậc V (Hư Không)',
    shortName: 'Hạch Tinh Bậc V',
    icon: '🔴', color: '#f87171', accent: '#e879f9',
    asset: 'assets/items/miniboss_mat_5.png',
    source: 'Mini-Boss Vực Thẳm Hư Không (Tạm rơi 15% từ Quái Tinh Anh Ch.VII)',
    desc: 'Hạch tinh đỏ rực xé rách không-thời gian từ Vực Hư Không. Bắt buộc cho đột phá Kỹ Năng tối thượng mốc Lv.19 (cần 6x).'
  }
};
const MINIBOSS_MATERIAL_LIST = Object.values(MINIBOSS_MATERIALS);
const getMiniBossMaterialId = (tier) => `miniboss_mat_${clamp(Math.floor(Number(tier) || 1), 1, 5)}`;
const getMiniBossMaterialDef = (idOrTier) => {
  if (typeof idOrTier === 'number') return MINIBOSS_MATERIALS[getMiniBossMaterialId(idOrTier)] || null;
  return MINIBOSS_MATERIALS[idOrTier] || null;
};
const getMiniBossTierForChapter = (chapter) => {
  const ch = clamp(Math.floor(Number(chapter) || 1), 1, 7);
  if (ch <= 2) return 1;      // Ch.1-2 -> Bậc I
  if (ch === 3) return 2;     // Ch.3 -> Bậc II
  if (ch === 4) return 3;     // Ch.4 -> Bậc III
  if (ch <= 6) return 4;      // Ch.5-6 -> Bậc IV
  return 5;                   // Ch.7 -> Bậc V
};
/* ==================== 5 ALCHEMY MOB MATERIALS, 2 GOBLIN SPECIAL ITEMS & 5 ALCHEMY POTIONS ==================== */
const ALCHEMY_MATERIALS = {
  mat_slime_gel: {
    id: 'mat_slime_gel', name: 'Tinh Chất Thảo Dược', shortName: 'Tinh Chất Thảo',
    icon: '🌿', color: '#4ade80', accent: '#bbf7d0',
    source: 'Slime các loại, Cua Đầm Lầy, Quái Ch.I–II (25–32%)',
    desc: 'Nhựa sinh lực cô đặc từ Slime và sinh vật vùng thảo nguyên – đầm lầy. Nguyên liệu chính chế Bình Hồi Máu & Thuốc Cuồng Chiến.'
  },
  mat_mana_dust: {
    id: 'mat_mana_dust', name: 'Bụi Ma Pháp', shortName: 'Bụi Ma Pháp',
    icon: '✨', color: '#38bdf8', accent: '#bae6fd',
    source: 'Pháp Sư Sa Mạc/Băng, Bọ Hung, Kỵ Sĩ Hư Không, Dơi (25–32%)',
    desc: 'Bụi tinh thể phát sáng mang dòng chảy ma lực tinh khiết. Nguyên liệu chính chế Bình Hồi Mana, Thuốc Ma Lực & Thần Tốc.'
  },
  mat_beast_fang: {
    id: 'mat_beast_fang', name: 'Nanh Thú Cuồng Nộ', shortName: 'Nanh Thú',
    icon: '🦷', color: '#fb923c', accent: '#fed7aa',
    source: 'Goblin Cầm Gậy, Thằn Lằn, Troll Băng, Bọ Cạp, Golem (25–32%)',
    desc: 'Chiếc nanh sắc bén chứa cuồng khí chiến đấu. Dùng luyện Thuốc Cuồng Chiến (+20% Công Vật Lý trong 180s).'
  },
  mat_arcane_core: {
    id: 'mat_arcane_core', name: 'Lõi Năng Lượng Cổ', shortName: 'Lõi Năng Lượng',
    icon: '🔮', color: '#c084fc', accent: '#f5d0fe',
    source: 'Pháp Sư các Chương, Slime Độc/Lửa/Băng, Quái Hư Không (25–32%)',
    desc: 'Lõi cổ ngữ tích tụ nguyên tố đậm đặc. Dùng luyện Thuốc Thức Tỉnh Ma Lực (+20% Công Phép & ST Kỹ Năng Q/E/R trong 180s).'
  },
  mat_swift_wing: {
    id: 'mat_swift_wing', name: 'Lông Vũ Thần Tốc', shortName: 'Lông Thần Tốc',
    icon: '🪶', color: '#2dd4bf', accent: '#ccfbf1',
    source: 'Goblin Cung, Sát Thủ Sa Mạc, Dơi, Bọ Hung (25–32%)',
    desc: 'Chiếc lông vũ nhẹ tênh cắt gió. Dùng luyện Thuốc Thần Tốc (+20% Tốc Độ Đánh trong 180s).'
  }
};
const ALCHEMY_MATERIAL_LIST = Object.values(ALCHEMY_MATERIALS);

const SPECIAL_ITEMS = {
  goblin_greed_charm: {
    id: 'goblin_greed_charm', name: 'Bùa Tham Lam Goblin', shortName: 'Bùa Tham Lam',
    icon: '🪙', color: '#facc15', accent: '#fef08a', rarity: 4,
    asset: 'assets/items/goblin_greed_charm.png',
    durSec: 15 * 60, // 15 phút
    source: '6% rơi từ Thủ Lĩnh Goblin Bạo Chúa (Boss Phụ Ch.I)',
    desc: 'Tiêu hao kích hoạt Buff 15 phút: +40% Vàng rơi & +25% Tỷ lệ rơi vũ khí/nguyên liệu trên toàn bản đồ!'
  },
  boss_reset_token: {
    id: 'boss_reset_token', name: 'Lệnh Bài Tái Chiến', shortName: 'Lệnh Bài Tái Chiến',
    icon: '⏳', color: '#f43f5e', accent: '#fecdd3', rarity: 5,
    asset: 'assets/items/boss_reset_token.png',
    source: '4% rơi từ Thủ Lĩnh Goblin / Mãng Xà 5 Đầu / Bọ Cạp Chúa',
    desc: 'Dùng [T] ngay cạnh Bàn Thờ Boss (20p) hoặc Trống Chiến / Miếu / Ổ Mini-Boss (10p) đang đếm ngược để xóa sạch thời gian chờ và tái chiến lập tức!'
  },
  hydra_venom_sac: {
    id: 'hydra_venom_sac', name: 'Túi Mật Ngũ Xà', shortName: 'Túi Mật Ngũ Xà',
    icon: '🐍', color: '#4ade80', accent: '#c084fc', rarity: 4,
    asset: 'assets/items/hydra_venom_sac.png',
    durSec: 15 * 60, // 15 phút
    source: '5% rơi từ Mãng Xà 5 Đầu (Boss Phụ Tây Chương II)',
    desc: 'Tiêu hao kích hoạt Buff 15 phút: Mọi đòn đánh thêm hiệu ứng Trúng Độc + Kháng 50% sát thương Độc môi trường!'
  },
  scorpion_carapace_charm: {
    id: 'scorpion_carapace_charm', name: 'Giáp Vảy Độc Cạp', shortName: 'Giáp Vảy Cạp',
    icon: '🦂', color: '#a855f7', accent: '#4ade80', rarity: 4,
    asset: 'assets/items/scorpion_carapace_charm.png',
    durSec: 15 * 60, // 15 phút
    source: '5% rơi từ Bọ Cạp Chúa Đầm Lầy (Boss Phụ Đông Chương II)',
    desc: 'Tiêu hao kích hoạt Buff 15 phút: +25% Phòng Thủ & tự động phản lại sát thương Độc khi bị kẻ địch đánh trúng!'
  },
  oasis_elixir: {
    id: 'oasis_elixir', name: 'Bình Cam Lộ Ốc Đảo', shortName: 'Cam Lộ Ốc Đảo',
    icon: '💧', color: '#2dd4bf', accent: '#fde047', rarity: 4,
    asset: 'assets/items/oasis_elixir.png',
    kind: 'oasis', healPct: 0.55, immuneSec: 6.0, slotKey: '6', cd: 1.0,
    source: 'Rơi từ Rồng Xương Sa Mạc & Sát Thủ Báo Tử (2 Boss Phụ Chương III)',
    desc: 'Dùng nhanh [6]: xóa ngay Mù Bão Cát & Đốt Máu Bão Cát, hồi 55% Máu tối đa và miễn nhiễm Bão Cát 6 giây (chống chiêu Bão Cát của Đại Pháp Sư Cát Hoàng Kim)!'
  },
  mirage_cloak_charm: {
    id: 'mirage_cloak_charm', name: 'Áo Choàng Ảo Ảnh', shortName: 'Áo Ảo Ảnh',
    icon: '🌀', color: '#a855f7', accent: '#f43f5e', rarity: 4,
    asset: 'assets/items/mirage_cloak_charm.png',
    durSec: 15 * 60, // 15 phút
    source: 'Rơi từ Rồng Xương Sa Mạc & Sát Thủ Báo Tử (Boss Phụ Chương III)',
    desc: 'Tiêu hao kích hoạt Buff 15 phút: +20% Tốc chạy & +15% Tỷ lệ Né đòn!'
  }
};
const SPECIAL_ITEM_LIST = Object.values(SPECIAL_ITEMS);

/** Hệ Thống Ấn Nguyên Tố Vũ Khí (rơi 35% từ Mini-Boss Ch.I–III, khảm tại Lò Rèn / Chi Tiết Vũ Khí) */
const WEAPON_RUNES = {
  rune_goblin_fury: {
    id: 'rune_goblin_fury',
    name: 'Ấn Cuồng Bạo Goblin',
    shortName: 'Cuồng Bạo Goblin',
    icon: '🔥',
    color: '#fb923c',
    rarity: 3,
    chapter: 1,
    atkSpdBonus: 6,
    bleedChance: 0.15,
    infuseGoldCost: 150,
    dropRatePct: 35,
    source: '35% rơi từ Thủ Lĩnh Goblin Bạo Chúa (Boss Phụ Ch.I)',
    desc: '+6% Tốc đánh & 15% xác suất đòn đánh thường gây Xuất Huyết (4s).'
  },
  rune_swamp_venom: {
    id: 'rune_swamp_venom',
    name: 'Ấn Độc Đầm Lầy',
    shortName: 'Độc Đầm Lầy',
    icon: '☠️',
    color: '#84cc16',
    rarity: 3,
    chapter: 2,
    poisonOnHit: true,
    infuseGoldCost: 250,
    dropRatePct: 35,
    source: '35% rơi từ Mãng Xà 5 Đầu & Bọ Cạp Chúa Đầm Lầy (Boss Phụ Ch.II)',
    desc: 'Mọi đòn đánh gắn hiệu ứng Trúng Độc (4s, rút máu theo giây).'
  },
  rune_desert_pierce: {
    id: 'rune_desert_pierce',
    name: 'Ấn Cát Xuyên Giáp',
    shortName: 'Cát Xuyên Giáp',
    icon: '🔱',
    color: '#f59e0b',
    rarity: 3,
    chapter: 3,
    armorPenPct: 10,
    slowChance: 0.12,
    slowPct: 0.20,
    slowDur: 2.0,
    infuseGoldCost: 400,
    dropRatePct: 35,
    source: '35% rơi từ Rồng Xương Sa Mạc & Sát Thủ Báo Tử (Boss Phụ Ch.III)',
    desc: '+10% Xuyên Giáp & 12% xác suất làm chậm mục tiêu -20% tốc chạy trong 2s.'
  }
};
const WEAPON_RUNE_LIST = Object.values(WEAPON_RUNES);

function getWeaponRuneDef(runeId) {
  return (runeId && WEAPON_RUNES[runeId]) ? WEAPON_RUNES[runeId] : null;
}

function getWeaponRuneVisualHTML(runeId, size = 32) {
  const r = getWeaponRuneDef(runeId);
  if (!r) return '';
  return `<div class="inline-flex items-center justify-center rounded-xl border-2 shrink-0" style="width:${size}px;height:${size}px;border-color:${r.color};background:rgba(15,23,42,0.92);font-size:${Math.round(size * 0.56)}px">${r.icon}</div>`;
}

const ALCHEMY_POTIONS = {
  potion_hp: {
    id: 'potion_hp', slotKey: '1', name: 'Bình Hồi Máu', shortName: 'Hồi Máu',
    icon: '❤️', color: '#ef4444', accent: '#fecaca', bgCls: 'bg-rose-950/90 border-rose-400/75',
    asset: 'assets/items/potion_hp.png',
    kind: 'instant_hp', healPct: 0.45, cd: 8, goldCost: 40,
    recipe: [{ id: 'mat_slime_gel', count: 3 }],
    effectShort: '+45% HP ngay',
    desc: 'Hồi ngay lập tức 45% HP tối đa (Hồi chiêu 8 giây).'
  },
  potion_mp: {
    id: 'potion_mp', slotKey: '2', name: 'Bình Hồi Mana', shortName: 'Hồi Mana',
    icon: '💧', color: '#3b82f6', accent: '#bfdbfe', bgCls: 'bg-sky-950/90 border-sky-400/75',
    asset: 'assets/items/potion_mp.png',
    kind: 'instant_mp', mpPct: 0.55, cd: 8, goldCost: 40,
    recipe: [{ id: 'mat_mana_dust', count: 3 }],
    effectShort: '+55% MP ngay',
    desc: 'Hồi ngay lập tức 55% MP tối đa (Hồi chiêu 8 giây).'
  },
  potion_patk: {
    id: 'potion_patk', slotKey: '3', name: 'Thuốc Cuồng Chiến', shortName: '+20% VL',
    icon: '⚔️', color: '#f97316', accent: '#fed7aa', bgCls: 'bg-orange-950/90 border-orange-400/75',
    asset: 'assets/items/potion_patk.png',
    kind: 'buff', buffKey: 'patk', durSec: 180, cd: 1.0, goldCost: 100,
    recipe: [{ id: 'mat_beast_fang', count: 3 }, { id: 'mat_slime_gel', count: 1 }],
    effectShort: '+20% Công VL (180s)',
    desc: 'Tăng +20% Công Vật Lý (đòn đánh thường & vũ khí vật lý) trong 180 giây. Dùng song song được 3 bình Buff.'
  },
  potion_matk: {
    id: 'potion_matk', slotKey: '4', name: 'Thuốc Thức Tỉnh Ma Lực', shortName: '+20% Phép',
    icon: '🔮', color: '#a855f7', accent: '#e9d5ff', bgCls: 'bg-purple-950/90 border-purple-400/75',
    asset: 'assets/items/potion_matk.png',
    kind: 'buff', buffKey: 'matk', durSec: 180, cd: 1.0, goldCost: 100,
    recipe: [{ id: 'mat_arcane_core', count: 3 }, { id: 'mat_mana_dust', count: 1 }],
    effectShort: '+20% ST Kỹ Năng (180s)',
    desc: 'Tăng +20% Công Phép / Sát Thương Kỹ Năng (Q/E/R) trong 180 giây. Dùng song song được 3 bình Buff.'
  },
  potion_aspd: {
    id: 'potion_aspd', slotKey: '5', name: 'Thuốc Thần Tốc', shortName: '+20% TĐánh',
    icon: '⚡', color: '#14b8a6', accent: '#99f6e4', bgCls: 'bg-teal-950/90 border-teal-400/75',
    asset: 'assets/items/potion_aspd.png',
    kind: 'buff', buffKey: 'aspd', durSec: 180, cd: 1.0, goldCost: 100,
    recipe: [{ id: 'mat_swift_wing', count: 3 }, { id: 'mat_mana_dust', count: 1 }],
    effectShort: '+20% Tốc Đánh (180s)',
    desc: 'Tăng +20% Tốc Độ Đánh trong 180 giây. Dùng song song được 3 bình Buff.'
  }
};
const ALCHEMY_POTION_LIST = [
  ALCHEMY_POTIONS.potion_hp,
  ALCHEMY_POTIONS.potion_mp,
  ALCHEMY_POTIONS.potion_patk,
  ALCHEMY_POTIONS.potion_matk,
  ALCHEMY_POTIONS.potion_aspd
];

const MOB_ALCHEMY_DROP_POOL = {
  slime:           ['mat_slime_gel'],
  slime_grass:     ['mat_slime_gel'],
  swamp_crab:      ['mat_slime_gel'],
  slime_toxic:     ['mat_slime_gel', 'mat_arcane_core'],
  slime_fire:      ['mat_slime_gel', 'mat_arcane_core'],
  slime_ice:       ['mat_slime_gel', 'mat_arcane_core'],
  goblin:          ['mat_beast_fang', 'mat_slime_gel'],
  goblin_club:     ['mat_beast_fang', 'mat_slime_gel'],
  goblin_archer:   ['mat_swift_wing', 'mat_slime_gel'],
  lizardman:       ['mat_beast_fang', 'mat_slime_gel'],
  scorpion:        ['mat_beast_fang'],
  golem:           ['mat_beast_fang'],
  fire_golem:      ['mat_beast_fang'],
  ice_golem:       ['mat_beast_fang'],
  ice_troll:       ['mat_beast_fang'],
  fire_lizard:     ['mat_beast_fang', 'mat_arcane_core'],
  desert_assassin: ['mat_swift_wing'],
  bat:             ['mat_mana_dust', 'mat_swift_wing'],
  lich:            ['mat_mana_dust', 'mat_arcane_core'],
  slime_blood:     ['mat_slime_gel', 'mat_arcane_core'],
  scarab:          ['mat_mana_dust', 'mat_swift_wing'],
  desert_mage:     ['mat_mana_dust', 'mat_arcane_core'],
  ice_mage:        ['mat_mana_dust', 'mat_arcane_core'],
  voidknight:      ['mat_mana_dust', 'mat_arcane_core'],
  skeleton:        ['mat_mana_dust', 'mat_beast_fang']
};

function rollAlchemyMaterialForMob(mType, chapter = 1, isElite = false, dropMult = 1.0) {
  const baseChance = isElite ? 0.32 : 0.27; // Đúng khoảng 25%–32% cho Quái Thường
  const finalChance = Math.min(0.60, baseChance * (dropMult || 1.0));
  if (Math.random() >= finalChance) return null;
  let pool = MOB_ALCHEMY_DROP_POOL[mType];
  if (!pool || !pool.length) {
    pool = chapter <= 2 ? ['mat_slime_gel'] : chapter === 7 ? ['mat_mana_dust', 'mat_arcane_core'] : ['mat_beast_fang', 'mat_mana_dust'];
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

const getAnyMaterialDef = (matId) =>
  BOSS_CRAFT_MATERIALS[matId] || MINIBOSS_MATERIALS[matId] || ALCHEMY_MATERIALS[matId] || SPECIAL_ITEMS[matId] || ALCHEMY_POTIONS[matId] || null;

/* ==================== UTILITY HELPERS ==================== */
const Input = { keys: {}, mx: 0, my: 0, wx: 900, wy: 900, atk: false, joyX: 0, joyY: 0 };
const distSq = (x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  return dx * dx + dy * dy;
};
const dist = (x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => Math.random() * (b - a) + a;
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n).toString();
const getHeroDef = id => HEROES.find(h => h.id === id) || HEROES[0];
const getMapDef = id => MAPS.find(m => m.id === id) || MAPS[0];
const WEAPON_ID_ALIASES = {
  greatsword: 'greatsword',
  daggers: 'dagger',
  dagger: 'dagger',
  staff: 'staff',
  longbow: 'bow',
  bow: 'bow',
  grimoire: 'book',
  book: 'book',
  battle_axe: 'axe',
  axe: 'axe',
  revolver: 'gun',
  gun: 'gun',
  gauntlets: 'gloves',
  gloves: 'gloves'
};
const getWeaponMeta = idOrName => {
  const mapped = WEAPON_ID_ALIASES[idOrName] || idOrName;
  return WEAPON_TYPES.find(w => w.id === mapped || w.name === idOrName || w.sprite === idOrName) || WEAPON_TYPES[0];
};
const getWeaponTypeName = idOrName => getWeaponMeta(idOrName).name;

/** Crisp procedural Canvas fallback renderer for all 14 Boss Materials (used whenever PNG assets/items/<id>.png is absent) */
function drawBossMaterialIconOnCtx(ctx, matId, size = 40) {
  const def = getBossMaterialDef(matId);
  if (!ctx || !def) return;
  const s = size / 40;
  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  // Tier halo background
  const bgGrd = ctx.createRadialGradient(20, 20, 3, 20, 20, 18);
  bgGrd.addColorStop(0, def.color + '66');
  bgGrd.addColorStop(1, def.color + '00');
  ctx.fillStyle = bgGrd;
  ctx.beginPath(); ctx.arc(20, 20, 18, 0, Math.PI * 2); ctx.fill();

  const ch = def.chapter, t3 = def.tier === 3;
  if (ch === 1 && !t3) {
    // Gel Hoàng Kim Kết Tinh: glossy golden jelly cube
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.roundRect(8, 10, 24, 22, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.ellipse(15, 16, 5, 3, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(13, 14.5, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 1 && t3) {
    // Mảnh Vương Miện Slime: gold crown shard with ruby
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.moveTo(7, 30); ctx.lineTo(5, 12); ctx.lineTo(14, 19); ctx.lineTo(20, 7); ctx.lineTo(26, 19); ctx.lineTo(35, 12); ctx.lineTo(33, 30); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(9, 25, 22, 4);
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(20, 20, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (ch === 2 && !t3) {
    // Nhựa Độc Cổ Thụ: glowing purple-green poison vial
    ctx.fillStyle = '#365314'; ctx.beginPath(); ctx.roundRect(15, 6, 10, 6, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(20, 24, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#84cc16'; ctx.beginPath(); ctx.arc(20, 25, 8.5, 0.1, Math.PI - 0.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bef264'; ctx.beginPath(); ctx.arc(17, 22, 2.2, 0, Math.PI * 2); ctx.arc(23, 27, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 2 && t3) {
    // Lõi Tim Rừng Độc: jade-black heartwood crystal
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.moveTo(20, 5); ctx.lineTo(32, 16); ctx.lineTo(28, 34); ctx.lineTo(12, 34); ctx.lineTo(8, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.moveTo(20, 11); ctx.lineTo(27, 19); ctx.lineTo(20, 30); ctx.lineTo(13, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(20, 19, 3, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 3 && !t3) {
    // Xương Sườn Cổ Long: curved ivory dragon rib with golden sand runes
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.moveTo(10, 31); ctx.quadraticCurveTo(8, 12, 29, 9); ctx.lineTo(32, 15); ctx.quadraticCurveTo(16, 17, 16, 33); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(15, 22); ctx.lineTo(19, 20); ctx.moveTo(21, 16); ctx.lineTo(25, 14); ctx.stroke();
  } else if (ch === 3 && t3) {
    // Hồn Ngọc Rồng Xương: gold-purple soul diamond
    ctx.fillStyle = '#9333ea';
    ctx.beginPath(); ctx.moveTo(20, 4); ctx.lineTo(33, 20); ctx.lineTo(20, 36); ctx.lineTo(7, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.moveTo(20, 10); ctx.lineTo(27, 20); ctx.lineTo(20, 30); ctx.lineTo(13, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (ch === 4 && !t3) {
    // Nanh Dơi Quý Tộc: crimson-tipped curved fang
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(12, 8); ctx.quadraticCurveTo(28, 12, 24, 34); ctx.quadraticCurveTo(15, 24, 12, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.moveTo(20, 23); ctx.lineTo(25, 23); ctx.lineTo(24, 34); ctx.closePath(); ctx.fill();
  } else if (ch === 4 && t3) {
    // Huyết Tinh Bá Tước: faceted blood ruby drop
    ctx.fillStyle = '#be123c';
    ctx.beginPath(); ctx.moveTo(20, 5); ctx.quadraticCurveTo(34, 19, 30, 29); ctx.quadraticCurveTo(20, 37, 10, 29); ctx.quadraticCurveTo(6, 19, 20, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(16, 18, 3.5, 6, -0.35, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 5 && !t3) {
    // Đá Hắc Diện Nung Đỏ: cracked obsidian plate glowing orange
    ctx.fillStyle = '#1c1917';
    ctx.beginPath(); ctx.moveTo(10, 9); ctx.lineTo(29, 7); ctx.lineTo(34, 23); ctx.lineTo(24, 34); ctx.lineTo(8, 28); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(13, 14); ctx.lineTo(21, 20); ctx.lineTo(29, 15); ctx.moveTo(21, 20); ctx.lineTo(18, 30); ctx.stroke();
  } else if (ch === 5 && t3) {
    // Lõi Hỏa Ngục Tinh Khiết: swirling lava orb in charred shell
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(20, 20, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(20, 20, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(18, 18, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 6 && !t3) {
    // Vảy Băng Pha Lê: sharp cyan dragon scale
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(20, 6); ctx.lineTo(32, 16); ctx.lineTo(27, 33); ctx.lineTo(13, 33); ctx.lineTo(8, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.moveTo(20, 8); ctx.lineTo(13, 18); ctx.lineTo(20, 28); ctx.closePath(); ctx.fill();
  } else if (ch === 6 && t3) {
    // Trái Tim Sương Giá: frost heart crystal
    ctx.fillStyle = '#0284c7';
    ctx.beginPath(); ctx.moveTo(20, 34); ctx.lineTo(7, 19); ctx.lineTo(13, 9); ctx.lineTo(20, 14); ctx.lineTo(27, 9); ctx.lineTo(33, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.arc(20, 20, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 7 && !t3) {
    // Mảnh Vỡ Tinh Vân: floating dark-violet nebula crystal shard
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath(); ctx.moveTo(22, 5); ctx.lineTo(32, 17); ctx.lineTo(24, 35); ctx.lineTo(10, 24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(19, 18, 3.2, 0, Math.PI * 2); ctx.arc(25, 24, 2, 0, Math.PI * 2); ctx.fill();
  } else {
    // Con Mắt Hư Không: cosmic eye orb
    ctx.fillStyle = '#581c87';
    ctx.beginPath(); ctx.ellipse(20, 20, 15, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(20, 20, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f0720'; ctx.beginPath(); ctx.ellipse(20, 20, 2.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(17.5, 17.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Crisp procedural Canvas fallback renderer for all 5 Mini-Boss Materials (assets/items/miniboss_mat_1..5.png fallback, zero shadowBlur) */
function drawMiniBossMaterialIconOnCtx(ctx, matIdOrTier, size = 40) {
  const def = getMiniBossMaterialDef(matIdOrTier);
  if (!ctx || !def) return;
  const s = size / 40;
  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Radial core glow (no shadowBlur!)
  const bg = ctx.createRadialGradient(20, 20, 2, 20, 20, 18);
  bg.addColorStop(0, def.color + '77');
  bg.addColorStop(1, def.color + '00');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(20, 20, 18, 0, Math.PI * 2); ctx.fill();

  // Outer hexagonal rune ring
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const rx = 20 + Math.cos(a) * 15, ry = 20 + Math.sin(a) * 15;
    if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
  }
  ctx.closePath(); ctx.stroke();

  // Faceted Mini-Boss Core Crystal (distinct crown spikes by Tier 1..5)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(20, 5);
  ctx.lineTo(31, 14);
  ctx.lineTo(28, 31);
  ctx.lineTo(20, 35);
  ctx.lineTo(12, 31);
  ctx.lineTo(9, 14);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Inner luminous core
  ctx.fillStyle = def.accent;
  ctx.beginPath();
  ctx.moveTo(20, 11);
  ctx.lineTo(25, 19);
  ctx.lineTo(20, 28);
  ctx.lineTo(15, 19);
  ctx.closePath();
  ctx.fill();

  // Tier pips at bottom (I..V)
  ctx.fillStyle = '#ffffff';
  const pips = def.tier || 1;
  const startX = 20 - ((pips - 1) * 4.2) / 2;
  for (let p = 0; p < pips; p++) {
    ctx.beginPath(); ctx.arc(startX + p * 4.2, 33, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function getMiniBossMaterialVisualHTML(matIdOrTier, size = 36) {
  const def = getMiniBossMaterialDef(matIdOrTier);
  if (!def) return '';
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', def.id)) {
    return `<img src="assets/items/${def.id}.png?v=2" alt="${def.name}" class="pixel-art item-pixel-art" style="width:${size}px;height:${size}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 5px ${def.color})">`;
  }
  return `<canvas data-miniboss-mat="${def.id}" width="${size}" height="${size}" style="width:${size}px;height:${size}px;display:inline-block;vertical-align:middle;flex-shrink:0"></canvas>`;
}

function getBossMaterialVisualHTML(matId, size = 36) {
  if (MINIBOSS_MATERIALS[matId]) return getMiniBossMaterialVisualHTML(matId, size);
  if (SPECIAL_ITEMS[matId] || ALCHEMY_POTIONS[matId] || ALCHEMY_MATERIALS[matId]) return getAlchemyVisualHTML(matId, size);
  const def = getBossMaterialDef(matId);
  if (!def) return '';
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', matId)) {
    return `<img src="assets/items/${matId}.png?v=2" alt="${def.name}" class="pixel-art item-pixel-art" style="width:${size}px;height:${size}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 5px ${def.color})">`;
  }
  return `<canvas data-boss-mat="${matId}" width="${size}" height="${size}" style="width:${size}px;height:${size}px;display:inline-block;vertical-align:middle;flex-shrink:0"></canvas>`;
}

/** Crisp visual HTML for 5 Potions, Special Items, and Alchemy Materials (pixel-art PNG + fallback, zero shadowBlur) */
function getAlchemyVisualHTML(itemId, size = 36) {
  const def = ALCHEMY_POTIONS[itemId] || SPECIAL_ITEMS[itemId] || ALCHEMY_MATERIALS[itemId] || MINIBOSS_MATERIALS[itemId];
  if (!def) return '';
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset('items', itemId)) {
    return `<img src="assets/items/${itemId}.png?v=2" alt="${def.name}" class="pixel-art item-pixel-art" style="width:${size}px;height:${size}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;display:inline-block;vertical-align:middle">`;
  }
  return `<span style="width:${size}px;height:${size}px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;font-size:${Math.round(size * 0.56)}px;background:${def.color}22;border:1.5px solid ${def.color}99;flex-shrink:0">${def.icon || '🧪'}</span>`;
}

function hydrateBossMaterialCanvases(rootEl = null) {
  if (typeof document === 'undefined') return;
  const host = rootEl || document;
  host.querySelectorAll('canvas[data-boss-mat]').forEach(cv => {
    const mid = cv.getAttribute('data-boss-mat');
    const ctx = cv.getContext('2d');
    if (ctx && mid) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      drawBossMaterialIconOnCtx(ctx, mid, cv.width);
    }
  });
  host.querySelectorAll('canvas[data-miniboss-mat]').forEach(cv => {
    const mid = cv.getAttribute('data-miniboss-mat');
    const ctx = cv.getContext('2d');
    if (ctx && mid) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      drawMiniBossMaterialIconOnCtx(ctx, mid, cv.width);
    }
  });
}

function canHeroEquipWeapon(heroOrId, item) {
  if (!item || item.slot !== 'weapon') return true;
  const h = (typeof heroOrId === 'string') ? getHeroDef(heroOrId) : heroOrId;
  if (!h || !h.weaponType) return false;
  const itemWt = item.weaponType || (item.subType ? getWeaponMeta(item.subType).id : null);
  return itemWt === h.weaponType;
}

function canHeroEquip(heroId, item) {
  return canHeroEquipWeapon(heroId, item);
}

function getCompatibleHeroesLabel(weaponIdOrName) {
  const wt = getWeaponMeta(weaponIdOrName).id;
  const names = HEROES.filter(h => h.weaponType === wt).map(h => h.name);
  return names.length ? names.join(', ') : 'Mọi lớp';
}

const WEAPON_SPRITE_MAP = {
  greatsword:         'greatsword',
  'Đại Kiếm':         'greatsword',
  dagger:             'daggers',
  'Dao Găm':          'daggers',
  staff:              'staff',
  'Trượng':           'staff',
  bow:                'longbow',
  'Cung':             'longbow',
  book:               'grimoire',
  'Sách':             'grimoire',
  axe:                'battle_axe',
  'Rìu':              'battle_axe',
  gun:                'revolver',
  'Súng':             'revolver',
  gloves:             'gauntlets',
  'Găng Tay Đấm Bốc': 'gauntlets'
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
    return `<img src="assets/items/${key}.png?v=2" alt="${gd.name}" class="pixel-art item-pixel-art" style="width:${size}px;height:${size}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;display:inline-block;vertical-align:middle;filter:drop-shadow(0 0 4px rgba(251,191,36,0.45))">`;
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
      return `<img src="assets/weapons/${itemOrSlot.customSprite}.png?v=2" alt="${itemOrSlot.name || 'Vũ khí'}" class="pixel-art weapon-pixel-art" style="width:${size + 6}px;height:${size + 6}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;filter:drop-shadow(0 0 6px ${color})">`;
    }
    if (itemOrSlot.customSprite) wk = itemOrSlot.customSprite;
    if (!wk && itemOrSlot.slot === 'weapon' && (itemOrSlot.weaponType || itemOrSlot.subType)) {
      wk = WEAPON_SPRITE_MAP[itemOrSlot.weaponType] || WEAPON_SPRITE_MAP[itemOrSlot.subType] || null;
      if (wk && hasMgr && SpriteMgr.hasAsset('weapons', wk)) {
        return `<img src="assets/weapons/${wk}.png?v=2" alt="${itemOrSlot.subType || itemOrSlot.weaponType}" class="pixel-art weapon-pixel-art" style="width:${size + 4}px;height:${size + 4}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;filter:drop-shadow(0 0 5px ${color})">`;
      }
    }
  }
  const slot = typeof itemOrSlot === 'string' ? itemOrSlot : itemOrSlot.slot;
  const itemKey = slot === 'amulet' ? 'relic' : slot;
  if (slot !== 'weapon' && hasMgr && SpriteMgr.hasAsset('items', itemKey)) {
    return `<img src="assets/items/${itemKey}.png?v=2" alt="${slot}" class="pixel-art item-pixel-art" style="width:${size + 4}px;height:${size + 4}px;object-fit:contain;image-rendering:pixelated;image-rendering:crisp-edges;filter:drop-shadow(0 0 4px ${color})">`;
  }
  const s = `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" style="filter:drop-shadow(0 0 3px ${color}55)" xmlns="http://www.w3.org/2000/svg">`;
  if (slot === 'weapon') return `${s}${getWeaponIconMarkup(wk || 'greatsword', color)}</svg>`;
  if (slot === 'armor')  return `${s}<path d="M7 7L12 5H20L25 7L27 13L23 15V26H9V15L5 13L7 7Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><path d="M12 6H20V14L16 17L12 14Z" fill="#ffffff" opacity="0.22"/><path d="M16 9V24" stroke="#14101f" stroke-width="2" opacity="0.45"/><circle cx="16" cy="12" r="2.2" fill="#fde047" stroke="#14101f" stroke-width="1.2"/></svg>`;
  if (slot === 'helmet') return `${s}<path d="M7 18C7 9 11 5 16 5C21 5 25 9 25 18V25H20V19H12V25H7V18Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><path d="M16 5V16" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><path d="M9 13C11 9 14 7 16 7" stroke="#ffffff" stroke-width="1.5" opacity="0.45"/></svg>`;
  if (slot === 'boots')  return `${s}<path d="M8 6H18V16L25 18V25H7V6H8Z" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><rect x="7" y="21" width="18" height="4" fill="#14101f" opacity="0.45"/><path d="M8 10H18" stroke="#fde047" stroke-width="2.2"/></svg>`;
  if (slot === 'ring')   return `${s}<circle cx="16" cy="18" r="8" stroke="#14101f" stroke-width="5.5"/><circle cx="16" cy="18" r="8" stroke="${color}" stroke-width="3"/><polygon points="16,4 21,9 16,14 11,9" fill="#fde047" stroke="#14101f" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  return `${s}<path d="M9 6C9 11 12 14 16 14C20 14 23 11 23 6" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/><polygon points="16,12 24,20 16,28 8,20" fill="${color}" stroke="#14101f" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="20" r="3" fill="#ffffff" opacity="0.55"/></svg>`;
}
const lerp = (a, b, t) => a + (b - a) * t;

