/* ============================================================================
   AETHERIA CHRONICLES — AETHERIA CITY, CATHEDRAL SANCTUARY & PLAYER HOUSING
   - Aetheria City (2600x2200, 5 Zones, Y-Sorting, Circle-vs-AABB, 6 Villagers)
   - Grand Cathedral Sanctuary Interior (1280x960, Colonnades, Sunbeams, Dais)
   - Player Housing & Decoration System (1024x720, 48x48 Grid, 28 Items, Weapon Rack, Cozy Score)
   - 60 FPS OffscreenCanvas Static Caching — ZERO shadowBlur!
   ============================================================================ */

/* ==================== 28 FURNITURE ITEMS & FLOOR STYLES ==================== */
const FURNITURE_TABS = [
  { id: 'furniture',      label: 'Nội Thất',          icon: '🪑' },
  { id: 'lights_plants',  label: 'Đèn & Cây',         icon: '🌿' },
  { id: 'rugs_floors',    label: 'Thảm & Sàn',        icon: '🧶' },
  { id: 'trophies_racks', label: 'Kỷ Vật & Giá VK',   icon: '🏆' }
];

const FURNITURE_CATALOG = [
  // ---- 4 FREE STARTER ITEMS (pre-placed in Player House) ----
  {
    id: 'bed_adventurer', name: 'Giường Mạo Hiểm Giả', tab: 'furniture', icon: '🛏️',
    w: 2, h: 2, placement: 'floor', cozy: 16, price: 450, shop: true, starter: true,
    desc: 'Chiếc giường gỗ sồi ấm áp với chăn đỏ viền vàng cho những chuyến nghỉ chân.'
  },
  {
    id: 'table_candle', name: 'Bàn Gỗ Có Nến', tab: 'furniture', icon: '🕯️',
    w: 2, h: 1, placement: 'floor', cozy: 12, price: 320, shop: true, starter: true,
    desc: 'Bàn gỗ mộc đặt cây nến sáp ong cháy dịu, tỏa ánh vàng ấm cúng.'
  },
  {
    id: 'rug_red', name: 'Thảm Đỏ Đơn Giản', tab: 'rugs_floors', icon: '🟥',
    w: 3, h: 2, placement: 'rug', cozy: 12, price: 350, shop: true, starter: true,
    desc: 'Tấm thảm len dệt đỏ thẫm đặt dưới chân, đi lại thoải mái phía trên.'
  },
  {
    id: 'weapon_rack', name: 'Giá Treo Vũ Khí', tab: 'trophies_racks', icon: '⚔️',
    w: 2, h: 1, placement: 'floor', cozy: 20, price: 650, shop: true, starter: true, isWeaponRack: true,
    desc: 'Tương tác [F] để trưng bày 1 vũ khí từ Kho Đồ ngay trên giá kèm hào quang phẩm chất!'
  },

  // ---- GOLD SHOP ITEMS (EAST QUARTER FURNITURE SHOP) ----
  {
    id: 'bookshelf', name: 'Kệ Sách Cổ Điển', tab: 'furniture', icon: '📚',
    w: 2, h: 1, placement: 'floor', cozy: 18, price: 550, shop: true,
    desc: 'Tủ sách gỗ óc chó đầy ắp bản đồ và cổ thư Aetheria.'
  },
  {
    id: 'tea_table', name: 'Bàn Trà Ấm Áp', tab: 'furniture', icon: '🍵',
    w: 2, h: 1, placement: 'floor', cozy: 15, price: 480, shop: true,
    desc: 'Bộ bàn trà thảo mộc kèm ấm sứ viền vàng mời đồng đội ghé thăm.'
  },
  {
    id: 'velvet_chair', name: 'Ghế Nhung Quý Tộc', tab: 'furniture', icon: '🪑',
    w: 1, h: 1, placement: 'floor', cozy: 11, price: 360, shop: true,
    desc: 'Chiếc ghế tựa gỗ chạm khắc bọc nhung đỏ êm ái.'
  },
  {
    id: 'warm_fireplace', name: 'Lò Sưởi Ấm', tab: 'lights_plants', icon: '🔥',
    w: 2, h: 1, placement: 'floor', cozy: 28, price: 1100, shop: true,
    desc: 'Lò sưởi đá cổ bập bùng ngọn lửa vàng rực, xua tan khí lạnh đêm.'
  },
  {
    id: 'golden_chandelier', name: 'Đèn Chùm Vàng', tab: 'lights_plants', icon: '✨',
    w: 2, h: 1, placement: 'overhead', cozy: 26, price: 950, shop: true,
    desc: 'Đèn chùm nến đồng mạ vàng treo cao, rọi vòng sáng dịu khắp gian phòng.'
  },
  {
    id: 'flower_pot', name: 'Chậu Hoa Nở Rộ', tab: 'lights_plants', icon: '🌸',
    w: 1, h: 1, placement: 'floor', cozy: 9, price: 240, shop: true,
    desc: 'Chậu gốm trồng cụm hoa sắc hồng-vàng tươi tắn.'
  },
  {
    id: 'potted_tree', name: 'Cây Cảnh Mini', tab: 'lights_plants', icon: '🪴',
    w: 1, h: 1, placement: 'floor', cozy: 13, price: 380, shop: true,
    desc: 'Chậu cây lá xanh um mang hơi thở rừng rậm vào trong nhà.'
  },
  {
    id: 'wall_painting', name: 'Tranh Treo Tường', tab: 'furniture', icon: '🖼️',
    w: 2, h: 1, placement: 'wall', cozy: 18, price: 650, shop: true,
    desc: 'Bức tranh sơn dầu khung vàng vẽ Đại Thánh Đường Aetheria trong nắng sớm.'
  },
  {
    id: 'window_curtains', name: 'Rèm Cửa Nhung Đỏ', tab: 'furniture', icon: '🪟',
    w: 2, h: 1, placement: 'wall', cozy: 16, price: 520, shop: true,
    desc: 'Bộ rèm nhung viền tua rua vàng buông rủ sang trọng trên tường.'
  },
  {
    id: 'royal_carpet', name: 'Thảm Hoàng Gia', tab: 'rugs_floors', icon: '👑',
    w: 4, h: 2, placement: 'rug', cozy: 26, price: 880, shop: true,
    desc: 'Thảm lớn dệt chỉ vàng họa tiết cổ ngữ — tâm điểm của phòng khách.'
  },

  // ---- 3 FLOOR MATERIALS (rugs_floors TAB) ----
  {
    id: 'floor_wood', name: 'Sàn Gỗ Ấm', tab: 'rugs_floors', icon: '🪵',
    w: 1, h: 1, placement: 'floor_style', floorKey: 'wood_warm', cozy: 0, price: 0, shop: false, starter: true,
    desc: 'Ván gỗ sồi nâu ấm cổ điển — sàn mặc định của Phòng Riêng.'
  },
  {
    id: 'floor_marble', name: 'Sàn Đá Cẩm Thạch', tab: 'rugs_floors', icon: '🏛️',
    w: 1, h: 1, placement: 'floor_style', floorKey: 'marble_bright', cozy: 22, price: 1200, shop: true,
    desc: 'Đá cẩm thạch trắng ngà viền vàng giống sàn Đại Thánh Đường.'
  },
  {
    id: 'floor_carpet', name: 'Sàn Thảm Trải Tối', tab: 'rugs_floors', icon: '🟣',
    w: 1, h: 1, placement: 'floor_style', floorKey: 'carpet_dark', cozy: 24, price: 1400, shop: true,
    desc: 'Thảm trải kín sàn màu tím hoàng hôn thêu hoa văn tinh tế.'
  },

  // ---- 11 RARE CHAPTER 1..7 BOSS / DUNGEON DROPS (BONUS ROLL, NEVER REPLACES GEAR!) ----
  {
    id: 'drop_flower_swing', name: 'Xích Đu Hoa', tab: 'lights_plants', icon: '🌺',
    w: 2, h: 2, placement: 'floor', cozy: 30, price: 0, shop: false, dropMapId: 1, rarity: 3,
    desc: 'Rớt hiếm từ Chương I (Thảo Nguyên Cổ Đại). Khung gỗ quấn dây hoa nở rộ.'
  },
  {
    id: 'drop_slime_crown_cabinet', name: 'Tủ Vương Miện Vua Slime', tab: 'trophies_racks', icon: '👑',
    w: 2, h: 1, placement: 'floor', cozy: 32, price: 0, shop: false, dropMapId: 1, rarity: 4,
    desc: 'Rớt hiếm từ Boss Vua Slime Hoàng Kim (Ch.I). Tủ kính trưng bày chiếc vương miện vàng óng.'
  },
  {
    id: 'drop_glow_mushroom_lamp', name: 'Đèn Nấm Phát Quang', tab: 'lights_plants', icon: '🍄',
    w: 1, h: 1, placement: 'floor', cozy: 28, price: 0, shop: false, dropMapId: 2, rarity: 3,
    desc: 'Rớt hiếm từ Chương II (Đầm Lầy Độc). Cụm nấm lam-ngọc tỏa sáng dịu trong đêm.'
  },
  {
    id: 'drop_ancient_bonsai', name: 'Bonsai Cổ Thụ', tab: 'lights_plants', icon: '🌳',
    w: 2, h: 2, placement: 'floor', cozy: 34, price: 0, shop: false, dropMapId: 2, rarity: 4,
    desc: 'Rớt hiếm từ Boss Cổ Thụ Ma Thần (Ch.II). Chậu cây cổ thụ thu nhỏ tỏa linh khí xanh.'
  },
  {
    id: 'drop_pharaoh_cat', name: 'Tượng Mèo Pharaoh', tab: 'trophies_racks', icon: '🐱',
    w: 1, h: 1, placement: 'floor', cozy: 34, price: 0, shop: false, dropMapId: 3, rarity: 4,
    desc: 'Rớt hiếm từ Chương III (Sa Mạc Pharaoh). Tượng mèo đen khảm vàng mắt ngọc bích.'
  },
  {
    id: 'drop_bone_dragon_head', name: 'Đầu Rồng Xương Treo Tường', tab: 'trophies_racks', icon: '🐉',
    w: 2, h: 1, placement: 'wall', cozy: 40, price: 0, shop: false, dropMapId: 3, rarity: 5,
    desc: 'Rớt hiếm từ Boss Rồng Xương Sa Mạc (Ch.III). Chiến tích đầu rồng cổ treo tường uy nghi.'
  },
  {
    id: 'drop_vampire_chandelier', name: 'Đèn Chùm Ma Cà Rồng', tab: 'lights_plants', icon: '🦇',
    w: 2, h: 1, placement: 'overhead', cozy: 42, price: 0, shop: false, dropMapId: 4, rarity: 4,
    desc: 'Rớt hiếm từ Chương IV (Đảo Ma Cà Rồng). Đèn chùm sắt đen cánh dơi với ngọn nến đỏ huyết.'
  },
  {
    id: 'drop_mini_coffin', name: 'Quan Tài Mini Trưng Bày', tab: 'trophies_racks', icon: '⚰️',
    w: 2, h: 1, placement: 'floor', cozy: 38, price: 0, shop: false, dropMapId: 4, rarity: 5,
    desc: 'Rớt hiếm từ Boss Bá Tước Huyết Ảnh (Ch.IV). Kỷ vật gothic bọc nhung đỏ cực hiếm.'
  },
  {
    id: 'drop_mini_lava_hearth', name: 'Lò Dung Nham Mini', tab: 'lights_plants', icon: '🌋',
    w: 2, h: 1, placement: 'floor', cozy: 44, price: 0, shop: false, dropMapId: 5, rarity: 5,
    desc: 'Rớt hiếm từ Boss Ma Vương Dung Nham (Ch.V). Lò đá hắc diện thạch chứa mạch dung nham sáng rực.'
  },
  {
    id: 'drop_frost_crystal_statue', name: 'Tượng Pha Lê Băng', tab: 'trophies_racks', icon: '❄️',
    w: 1, h: 2, placement: 'floor', cozy: 46, price: 0, shop: false, dropMapId: 6, rarity: 5,
    desc: 'Rớt hiếm từ Boss Băng Long Hoàng Đế (Ch.VI). Khối pha lê băng vĩnh cửu không bao giờ tan.'
  },
  {
    id: 'drop_floating_galaxy_orb', name: 'Quả Cầu Ngân Hà Lơ Lửng', tab: 'trophies_racks', icon: '🌌',
    w: 1, h: 1, placement: 'floor', cozy: 58, price: 0, shop: false, dropMapId: 7, rarity: 6,
    desc: 'Rớt hiếm từ Boss Chúa Tể Hư Không (Ch.VII). Tinh vân thu nhỏ xoay vòng trên bệ cổ ngữ!'
  }
];

const FURNITURE_BY_ID = Object.fromEntries(FURNITURE_CATALOG.map(f => [f.id, f]));

/** Returns a crisp PNG <img> thumbnail for any furniture/floor item registered in ASSET_MANIFEST.furniture, with emoji fallback */
function getFurnitureVisualHTML(def, size = 28) {
  if (!def) return '';
  const floorKeyMap = { wood_warm: 'floor_wood', marble_bright: 'floor_marble', carpet_dark: 'floor_carpet' };
  const key = def.placement === 'floor_style' ? (floorKeyMap[def.floorKey] || 'floor_wood') : def.id;
  if (typeof SpriteMgr !== 'undefined' && SpriteMgr.hasAsset && SpriteMgr.hasAsset('furniture', key)) {
    const extraCls = def.placement === 'floor_style' ? 'rounded border border-slate-700/80 object-cover' : 'object-contain';
    return `<img src="assets/furniture/${key}.png" alt="${def.name || key}" style="width:${size}px;height:${size}px;display:inline-block;vertical-align:middle;" class="${extraCls} shrink-0">`;
  }
  const fontSz = size >= 32 ? 'text-2xl' : 'text-lg';
  return `<span class="${fontSz} leading-none inline-block align-middle">${def.icon || '🪑'}</span>`;
}

const COZY_TIERS = [
  { min: 0,   icon: '🪵', title: 'Túp Lều Mạo Hiểm',    color: '#cbd5e1' },
  { min: 55,  icon: '🕯️', title: 'Căn Phòng Ấm Áp',     color: '#86efac' },
  { min: 130, icon: '🏡', title: 'Tư Dinh Mạo Hiểm',    color: '#38bdf8' },
  { min: 230, icon: '🏰', title: 'Biệt Thự Thanh Lịch', color: '#c084fc' },
  { min: 350, icon: '👑', title: 'Phủ Đệ Hoàng Gia',    color: '#fde047' }
];

/* ==================== AETHERIA CITY (5600 x 4400 — 5 SPACIOUS JRPG PIXEL-ART DISTRICTS), SANCTUARY (1280 x 960), HOUSE (1024 x 720) ==================== */
// Standardized building descriptor: solid collision strictly on bottom 40% base; upper 60% roof/spire supports Y-Sorting & anti-occlusion fade!
function _cityBld(id, kind, x, y, w, h, extra = {}) {
  const colH = Math.round(h * 0.40);
  const inset = kind === 'cathedral' ? 18 : 12;
  return {
    id, kind, x, y, w, h,
    bottomY: y + h,
    col: { x: x + inset, y: y + h - colH, w: w - inset * 2, h: colH },
    sortY: y + h - 14,
    ...extra
  };
}

const CITY_LAYOUT = {
  w: 5600, h: 4400, border: 140,
  bounds: { minX: 140, maxX: 5460, minY: 140, maxY: 4260 },
  spawn: { x: 2800, y: 2360 },
  fountain: { x: 2800, y: 2180, r: 84, drawW: 240, sortY: 2236 },
  oraclePlaza: { x: 2800, y: 1420, r: 64, drawH: 252, sortY: 1432 },
  waystone: { x: 2800, y: 2870 },
  questBoard: { x: 2480, y: 2810 },
  coopBoard: { x: 3120, y: 2810 },
  nextPortal: { x: 2800, y: 4050 },
  pond: { cx: 4360, cy: 3680, rx: 360, ry: 180, bridgeX1: 4270, bridgeX2: 4450 },

  // Doors (every exit spawn is >= 100px clear south of any building collider!)
  doors: [
    { id: 'door_house',     x: 955,  y: 1955, r: 78, targetZone: 'house',     label: '🚪 Vào Phòng Riêng', exitSpawn: { x: 955,  y: 2060 } },
    { id: 'door_sanctuary', x: 2800, y: 950,  r: 92, targetZone: 'sanctuary', label: '🏛️ Vào Thánh Địa',  exitSpawn: { x: 2800, y: 1045 } }
  ],

  // Interactive non-NPC world stations in City
  stations: [
    { id: 'oracle_statue',  kind: 'oracle_statue',  x: 2800, y: 1465, r: 108, label: '✨ Chiêm Ngưỡng Tượng Đài Thần Khải' },
    { id: 'quest_board',    kind: 'quest_board',    x: 2480, y: 2820, r: 92,  label: '📜 Bảng Ủy Thác Mạo Hiểm Giả' },
    { id: 'coop_board',     kind: 'coop_board',     x: 3120, y: 2820, r: 92,  label: '🌐 Bảng Tổ Đội Co-op' },
    { id: 'furniture_shop', kind: 'furniture_shop', x: 4465, y: 2015, r: 96,  label: '🛋️ Tiệm Nội Thất Aetheria' }
  ],

  // 14 Spacious Front-Facing JRPG Pixel-Art Buildings across 5 Districts
  // Guarantees: >= 220px wall gap, >= 270px H-gap, >= 300px V-gap, 0 overlaps, 40% bottom-only foot hitboxes!
  buildings: [
    // DISTRICT 2 (NORTH): Grand Cathedral Exterior Facade (cx = 2800, w = 720, bottomY = 910, wallGap = 210px!)
    _cityBld('cathedral_facade', 'cathedral', 2440, 350, 720, 560, { label: 'ĐẠI THÁNH ĐƯỜNG AETHERIA' }),

    // DISTRICT 3 (WEST — UPPER ROW): Player Private Estate & Borin's Blacksmith Forge Plaza (bottomY = 1920)
    _cityBld('player_house', 'player_house', 780,  1560, 350, 360, { label: 'PHÒNG RIÊNG' }),
    _cityBld('borin_forge',  'forge',        1580, 1500, 340, 420, { label: 'LÒ RÈN BORIN' }),

    // DISTRICT 3 (WEST — LOWER RESIDENTIAL PROMENADE, bottomY = 2800)
    _cityBld('west_house_blue',  'townhouse_blue', 560,  2460, 330, 340),
    _cityBld('west_house_red',   'cottage',        1180, 2460, 330, 340),
    _cityBld('west_house_green', 'manor_green',    1790, 2480, 350, 320),

    // DISTRICT 4 (EAST — NORTH MARKET & LIBRARY ROW, bottomY = 1920)
    _cityBld('eldrin_library',  'library',        3560, 1620, 420, 300, { label: 'THƯ VIỆN ELDRIN' }),
    _cityBld('furniture_stall', 'furniture_shop', 4280, 1580, 370, 340, { label: 'TIỆM NỘI THẤT' }),
    _cityBld('east_house_blue', 'townhouse_blue', 4920, 1580, 320, 340),

    // DISTRICT 4 (EAST — SOUTH TAVERN & BAKERY ROW, bottomY = 2860)
    _cityBld('tavern', 'tavern', 3620, 2440, 350, 420, { label: 'QUÁN TRỌ MẠO HIỂM' }),
    _cityBld('bakery', 'bakery', 4320, 2440, 350, 420, { label: 'TIỆM BÁNH MÌ & CHỢ' }),

    // DISTRICT 5 (SOUTH — ADVENTURER'S GUILD HALL & TWIN PIXEL SOUTH BATTLE GATE WATCHTOWERS)
    _cityBld('guild_hall',   'guild_hall', 2040, 3180, 380, 380, { label: 'HỘI MẠO HIỂM GIẢ' }),
    _cityBld('watchtower_w', 'watchtower', 2440, 3660, 160, 280),
    _cityBld('watchtower_e', 'watchtower', 3000, 3660, 160, 280)
  ],

  // Base-only solid colliders (fountain basin, oracle pedestal, boards, Player yard fences, SE pond wings leaving bridge open!)
  extraColliders: [
    { x: 2716, y: 2158, w: 168, h: 74 },  // Central Fountain stone basin (32% bottom)
    { x: 2744, y: 1384, w: 112, h: 52 },  // Outdoor Oracle Statue octagonal pedestal (21% bottom)
    { x: 2436, y: 2786, w: 88,  h: 34 },  // Quest Board posts
    { x: 3076, y: 2786, w: 88,  h: 34 },  // Co-op Board posts
    // Low pixel garden fences framing Player House front yard (wide 200px walk gate at x: 855..1055!)
    { x: 725,  y: 2055, w: 130, h: 21 },
    { x: 1055, y: 2055, w: 130, h: 21 },
    // SE Lake Park water wings (center 180px Wooden Bridge x: 4270..4450 stays 100% walkable!)
    { x: 4000, y: 3520, w: 266, h: 320 },
    { x: 4454, y: 3520, w: 266, h: 320 }
  ],

  // Ceremonial white-gold banners lining North Sanctuary Avenue & South Battle Gate Avenue
  banners: [
    { x: 2610, y: 1170, col: '#fef08a', trim: '#f59e0b' }, { x: 2990, y: 1170, col: '#fef08a', trim: '#f59e0b' },
    { x: 2610, y: 1620, col: '#fef08a', trim: '#f59e0b' }, { x: 2990, y: 1620, col: '#fef08a', trim: '#f59e0b' },
    { x: 2635, y: 3340, col: '#38bdf8', trim: '#fbbf24' }, { x: 2965, y: 3340, col: '#38bdf8', trim: '#fbbf24' },
    { x: 2635, y: 3580, col: '#38bdf8', trim: '#fbbf24' }, { x: 2965, y: 3580, col: '#38bdf8', trim: '#fbbf24' }
  ],

  // Outdoor pixel oak dining tables on wide East Tavern & Bakery south patio (clear of NPCs!)
  outdoorTables: [
    { x: 3675, y: 2960 }, { x: 3925, y: 2960 }, { x: 4635, y: 2960 }
  ],

  // Low pixel stone-and-timber fences framing Player House courtyard
  fences: [
    { x: 725,  y: 2055, w: 130 },
    { x: 1055, y: 2055, w: 130 }
  ],

  mailbox: { x: 1165, y: 2005 },

  // Y-Sorted pixel-art trees along perimeter greenbelt, avenues & park gardens (0 trees overlapping any NPC!)
  trees: [
    // Perimeter Greenbelt inside city walls
    { x: 205,  y: 440,  s: 1.1 }, { x: 205,  y: 1100, s: 1.1 }, { x: 205,  y: 1800, s: 1.1 },
    { x: 205,  y: 2560, s: 1.1 }, { x: 205,  y: 3320, s: 1.1 }, { x: 205,  y: 4060, s: 1.05 },
    { x: 5395, y: 440,  s: 1.1 }, { x: 5395, y: 1100, s: 1.1 }, { x: 5395, y: 1800, s: 1.1 },
    { x: 5395, y: 2560, s: 1.1 }, { x: 5395, y: 3320, s: 1.1 }, { x: 5395, y: 4060, s: 1.05 },
    { x: 760,  y: 205,  s: 1.1 }, { x: 1580, y: 205,  s: 1.1 }, { x: 4020, y: 205,  s: 1.1 }, { x: 4840, y: 205, s: 1.1 },
    { x: 760,  y: 4195, s: 1.1 }, { x: 1640, y: 4195, s: 1.1 }, { x: 3960, y: 4195, s: 1.1 }, { x: 4840, y: 4195, s: 1.1 },

    // North Sanctuary Marble Avenue flanking trees (cleanly on grass beside avenue & Oracle Dais)
    { x: 2495, y: 1340, s: 1.05 }, { x: 3105, y: 1340, s: 1.05 },
    { x: 2495, y: 1640, s: 1.05 }, { x: 3105, y: 1640, s: 1.05 },

    // NW Botanical Garden Park (x: 460..1950, y: 420..1180)
    { x: 540,  y: 540,  s: 1.18 }, { x: 860,  y: 480,  s: 1.08 }, { x: 1560, y: 480, s: 1.12 }, { x: 1920, y: 560, s: 1.08 },
    { x: 540,  y: 1020, s: 1.12 }, { x: 860,  y: 1090, s: 1.05 }, { x: 1560, y: 1090, s: 1.08 }, { x: 1920, y: 1010, s: 1.12 },

    // NE Orchard Grove (x: 3680..5140, y: 420..1160)
    { x: 3740, y: 540,  s: 1.12 }, { x: 4120, y: 480,  s: 1.08 }, { x: 4720, y: 480, s: 1.15 }, { x: 5080, y: 560, s: 1.08 },
    { x: 3740, y: 1010, s: 1.08 }, { x: 5060, y: 1020, s: 1.12 },

    // West Forge & Residential Pocket Groves (100% on grass, clear of all streets!)
    { x: 540,  y: 1760, s: 1.05 }, { x: 1470, y: 1520, s: 1.02 },
    { x: 1030, y: 2640, s: 0.98 }, { x: 1640, y: 2640, s: 0.98 },
    { x: 640,  y: 3560, s: 1.15 }, { x: 1120, y: 3640, s: 1.10 }, { x: 1580, y: 3580, s: 1.12 },

    // East Market Park & SE Lake Park Scenic Groves (100% on grass, clear of all streets!)
    { x: 5020, y: 2640, s: 1.05 }, { x: 5020, y: 2880, s: 1.05 },
    { x: 3760, y: 3440, s: 1.12 }, { x: 3780, y: 3920, s: 1.15 }, { x: 4100, y: 3980, s: 1.05 },
    { x: 4640, y: 3980, s: 1.08 }, { x: 4960, y: 3440, s: 1.12 }, { x: 4960, y: 3920, s: 1.15 }
  ],

  // Crisp Pixel Street Lamps lining every square, boulevard & park
  lamps: [
    // Central Plaza 4 Octagonal Corners
    { x: 2450, y: 1885 }, { x: 3150, y: 1885 }, { x: 2450, y: 2515 }, { x: 3150, y: 2515 },
    // North Sanctuary Avenue & Oracle Dais
    { x: 2610, y: 1025 }, { x: 2990, y: 1025 },
    { x: 2610, y: 1330 }, { x: 2990, y: 1330 },
    { x: 2610, y: 1520 }, { x: 2990, y: 1520 },
    // West Avenue (Forge & Player Estate)
    { x: 640,  y: 2095 }, { x: 1220, y: 2095 }, { x: 1640, y: 2095 }, { x: 2060, y: 2095 },
    { x: 640,  y: 2305 }, { x: 1220, y: 2305 }, { x: 1860, y: 2305 }, { x: 2240, y: 2305 },
    // West South Residential Promenade
    { x: 720,  y: 3005 }, { x: 1460, y: 3005 }, { x: 2140, y: 3005 },
    // East Market Boulevard (North & South Curbs)
    { x: 3480, y: 2095 }, { x: 4080, y: 2095 }, { x: 4680, y: 2095 }, { x: 5160, y: 2095 },
    { x: 3480, y: 2305 }, { x: 4080, y: 2305 }, { x: 4680, y: 2305 }, { x: 5160, y: 2305 },
    // East South Dining & Park Promenade
    { x: 3560, y: 3005 }, { x: 4160, y: 3005 }, { x: 4780, y: 3005 },
    // South Battle Avenue & Gate
    { x: 2640, y: 2740 }, { x: 2960, y: 2740 },
    { x: 2640, y: 3180 }, { x: 2960, y: 3180 },
    { x: 2640, y: 3740 }, { x: 2960, y: 3740 },
    // SE Lake Park Bridge Ends & NW Botanical Patio
    { x: 4240, y: 3440 }, { x: 4480, y: 3440 }, { x: 4240, y: 3920 }, { x: 4480, y: 3920 },
    { x: 1080, y: 780 },  { x: 1360, y: 780 }
  ],

  benches: [
    // Central Plaza 4 cardinal sides
    { x: 2560, y: 2180, vert: true },  { x: 3040, y: 2180, vert: true },
    { x: 2800, y: 1965, vert: false }, { x: 2800, y: 2445, vert: false },
    // North Oracle Dais flanking benches
    { x: 2560, y: 1420, vert: true },  { x: 3040, y: 1420, vert: true },
    // SE Lake Park lakeside benches
    { x: 4040, y: 3410, vert: false }, { x: 4680, y: 3410, vert: false },
    { x: 4040, y: 3950, vert: false }, { x: 4680, y: 3950, vert: false },
    // NW Botanical Garden & NE Orchard benches
    { x: 1220, y: 645,  vert: false }, { x: 1220, y: 915,  vert: false },
    { x: 4400, y: 660,  vert: false }, { x: 1320, y: 1910, vert: false }
  ],

  signposts: [
    { x: 2290, y: 2075, lines: ['← Lò Rèn Borin & Nhà Riêng', '↑ Thánh Đường & Tượng Oracle'] },
    { x: 3310, y: 2075, lines: ['→ Phố Chợ • Quán Trọ • Thư Viện', '↓ Công Viên Hồ Nước'] },
    { x: 2625, y: 2635, lines: ['← Hội Mạo Hiểm Giả', '↓ Bàn Dịch Chuyển & Cổng Nam'] }
  ],

  // 6 Roaming Villagers patrolling strictly along wide paved boulevards & wooden bridge (0 overlaps with colliders!)
  villagerSpecs: [
    {
      id: 'v1', name: 'Cô Hoa', spriteKey: 'villager_flower', hair: '#b45309', tunic: '#ec4899', apron: '#fef3c7', speed: 50,
      path: [{ x: 2500, y: 1920 }, { x: 3100, y: 1920 }, { x: 3100, y: 2480 }, { x: 2500, y: 2480 }],
      lines: ['Quảng trường trung tâm rộng rãi và lấp lánh quá!', 'Đài phun nước Thiên Thần mát rượi luôn!', 'Chào vị Mạo Hiểm Giả nhé!']
    },
    {
      id: 'v2', name: 'Bác Thợ Bánh', spriteKey: 'villager_baker', hair: '#94a3b8', tunic: '#d97706', apron: '#f8fafc', speed: 46,
      path: [{ x: 4900, y: 2200 }, { x: 3420, y: 2200 }, { x: 3420, y: 2155 }, { x: 4900, y: 2155 }],
      lines: ['Bánh mì mới ra lò thơm nức cả Phố Chợ Đông!', 'Ghé Quán Trọ và Tiệm Bánh thưởng thức bánh nóng nhé!', 'Phố Đông mở rộng đi dạo thoải mái thật!']
    },
    {
      id: 'v3', name: 'Học Đồ Thư Viện', spriteKey: 'villager', hair: '#1e293b', tunic: '#3b82f6', apron: '#fde047', speed: 54,
      path: [{ x: 3500, y: 2115 }, { x: 4160, y: 2115 }, { x: 4160, y: 2245 }, { x: 3500, y: 2245 }],
      lines: ['Sư phụ Eldrin vừa ghi thêm ghi chép mới về 7 Chương!', 'Đừng quên xem Bảng Ủy Thác ở Quảng Trường Nam nhé.', 'Tượng Đài Thần Khải phía Bắc tỏa sáng thật uy nghiêm!']
    },
    {
      id: 'v4', name: 'Thương Khách', spriteKey: 'villager_merchant', hair: '#78350f', tunic: '#10b981', apron: '#fef08a', speed: 48,
      path: [
        { x: 3440, y: 2220 }, { x: 4150, y: 2220 }, { x: 4150, y: 3110 },
        { x: 4360, y: 3110 }, { x: 4360, y: 3960 }, { x: 4360, y: 3110 },
        { x: 4150, y: 3110 }, { x: 4150, y: 2220 }
      ],
      lines: ['Cầu gỗ bắc qua Hồ Nước Đông Nam mát mẻ cực kỳ!', 'Tiệm Nội Thất mới về nhiều đồ trang trí đẹp lắm!', 'Quán Trọ Phố Đông tối nay đông vui lắm đây!']
    },
    {
      id: 'v5', name: 'Bô Lão Thành Phố', spriteKey: 'villager_elder', hair: '#475569', tunic: '#64748b', apron: '#fbbf24', speed: 42,
      path: [{ x: 2690, y: 1120 }, { x: 2910, y: 1120 }, { x: 2910, y: 1690 }, { x: 2690, y: 1690 }],
      lines: ['Tượng Đài Thiên Thần Ánh Sáng trước Đại Thánh Đường đẹp quá!', 'Đại Thánh Đường luôn mở cửa đón các Mạo Hiểm Giả.', 'Thành phố Aetheria thật yên bình dưới nắng sớm!']
    },
    {
      id: 'v6', name: 'Cư Dân Khu Tây', spriteKey: 'villager_market', hair: '#7c3aed', tunic: '#8b5cf6', apron: '#f1f5f9', speed: 46,
      path: [{ x: 960, y: 2200 }, { x: 2240, y: 2200 }, { x: 2240, y: 3090 }, { x: 960, y: 3090 }],
      lines: ['Tiếng búa ở Lò Rèn ông Borin phía Tây nghe rộn ràng quá!', 'Tư dinh mới của bạn ở Khu Tây rộng rãi nhất phố!', 'Hội Quán Mạo Hiểm Giả ngay Đại Lộ Nam rất dễ tìm!']
    }
  ]
};

const SANCTUARY_LAYOUT = {
  w: 1280, h: 960,
  bounds: { minX: 116, maxX: 1164, minY: 168, maxY: 874 },
  spawn: { x: 640, y: 785 }, // 89px clear of south wall (874)!
  exitDoor: { x: 640, y: 855, r: 74, targetZone: 'city', label: '🚪 Ra Thành Phố Aetheria' },
  oracleStatue: { x: 640, y: 510, r: 96, label: '✨ Chiêm Ngưỡng Đài Thần Khải' },
  dais: { x: 430, y: 175, w: 420, h: 145 },
  // 8 Majestic Marble Columns (left 4 + right 4)
  pillars: [
    { x: 280, y: 275 }, { x: 280, y: 455 }, { x: 280, y: 635 }, { x: 280, y: 790 },
    { x: 1000, y: 275 }, { x: 1000, y: 455 }, { x: 1000, y: 635 }, { x: 1000, y: 790 }
  ],
  colliders: [
    // 8 Column base AABBs
    { x: 254, y: 255, w: 52, h: 38 }, { x: 254, y: 435, w: 52, h: 38 },
    { x: 254, y: 615, w: 52, h: 38 }, { x: 254, y: 770, w: 52, h: 38 },
    { x: 974, y: 255, w: 52, h: 38 }, { x: 974, y: 435, w: 52, h: 38 },
    { x: 974, y: 615, w: 52, h: 38 }, { x: 974, y: 770, w: 52, h: 38 },
    // Central Oracle Pedestal base AABB
    { x: 594, y: 486, w: 92, h: 48 }
  ]
};

const HOUSE_LAYOUT = {
  w: 1024, h: 720,
  tile: 48,
  originX: 128, // 128 .. 896 (16 cols * 48 = 768px)
  originY: 168, // 168 .. 648 (10 rows * 48 = 480px); wall strip is gy = -1 (y: 108..166)
  cols: 16,
  rows: 10,
  bounds: { minX: 144, maxX: 880, minY: 184, maxY: 636 },
  spawn: { x: 512, y: 568 }, // 68px clear of south wall (636)!
  exitDoor: { x: 512, y: 628, r: 74, targetZone: 'city', label: '🚪 Ra Thành Phố Aetheria' }
};

/* ==================== CIRCLE-VS-AABB SMOOTH SLIDING COLLISION ==================== */
function resolveCircleAABB(x, y, radius, rects, bounds) {
  let cx = isFinite(x) ? x : (bounds ? (bounds.minX + bounds.maxX) * 0.5 : 0);
  let cy = isFinite(y) ? y : (bounds ? (bounds.minY + bounds.maxY) * 0.5 : 0);
  const r = Math.max(8, radius || 18);

  if (bounds) {
    cx = clamp(cx, bounds.minX + r, bounds.maxX - r);
    cy = clamp(cy, bounds.minY + r, bounds.maxY - r);
  }
  if (!Array.isArray(rects) || rects.length === 0) return { x: cx, y: cy };

  // Two passes guarantee clean corner sliding even at intersecting AABBs
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < rects.length; i++) {
      const b = rects[i];
      const nearX = clamp(cx, b.x, b.x + b.w);
      const nearY = clamp(cy, b.y, b.y + b.h);
      const dx = cx - nearX;
      const dy = cy - nearY;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = r - d + 0.25;
        cx += (dx / d) * push;
        cy += (dy / d) * push;
      } else {
        // Center is inside AABB: push out along nearest edge
        const left = cx - b.x;
        const right = (b.x + b.w) - cx;
        const top = cy - b.y;
        const bottom = (b.y + b.h) - cy;
        const m = Math.min(left, right, top, bottom);
        if (m === left) cx = b.x - r - 0.5;
        else if (m === right) cx = b.x + b.w + r + 0.5;
        else if (m === top) cy = b.y - r - 0.5;
        else cy = b.y + b.h + r + 0.5;
      }
    }
    if (bounds) {
      cx = clamp(cx, bounds.minX + r, bounds.maxX - r);
      cy = clamp(cy, bounds.minY + r, bounds.maxY - r);
    }
  }
  return { x: cx, y: cy };
}

function getHubSubZoneColliders(subZone) {
  if (subZone === 'sanctuary') {
    return { bounds: SANCTUARY_LAYOUT.bounds, rects: SANCTUARY_LAYOUT.colliders };
  }
  if (subZone === 'house') {
    return { bounds: HOUSE_LAYOUT.bounds, rects: [] };
  }
  const rects = [];
  for (const b of CITY_LAYOUT.buildings) if (b.col) rects.push(b.col);
  for (const c of CITY_LAYOUT.extraColliders) rects.push(c);
  return { bounds: CITY_LAYOUT.bounds, rects };
}

/**
 * Strict urban layout validator:
 * Confirms ZERO overlapping building hitboxes/footprints, >= 200px wall buffer for every building,
 * >= 180px horizontal & >= 200px vertical clearance between neighboring structures, and clean villager routes.
 */
function verifyCityLayout() {
  const errors = [];
  const W = CITY_LAYOUT.w, H = CITY_LAYOUT.h, B = CITY_LAYOUT.border;
  const blds = CITY_LAYOUT.buildings || [];
  let minWallGap = Infinity;
  let minHorizGap = Infinity;
  let minVertGap = Infinity;
  let overlapCount = 0;

  for (const b of blds) {
    const gL = b.x - B, gR = (W - B) - (b.x + b.w);
    const gT = b.y - B, gB = (H - B) - (b.y + b.h);
    const wMin = Math.min(gL, gR, gT, gB);
    minWallGap = Math.min(minWallGap, wMin);
    if (wMin < 200) errors.push(`Building ${b.id} too close to city wall (${wMin}px < 200px)`);
  }

  for (let i = 0; i < blds.length; i++) {
    for (let j = i + 1; j < blds.length; j++) {
      const a = blds[i], b = blds[j];
      const dx = Math.max(0, Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)));
      const dy = Math.max(0, Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h)));
      if (dx === 0 && dy === 0) {
        overlapCount++;
        errors.push(`Footprint overlap: ${a.id} <-> ${b.id}`);
      }
      if (a.col && b.col) {
        const cdx = Math.max(0, Math.max(b.col.x - (a.col.x + a.col.w), a.col.x - (b.col.x + b.col.w)));
        const cdy = Math.max(0, Math.max(b.col.y - (a.col.y + a.col.h), a.col.y - (b.col.y + b.col.h)));
        if (cdx === 0 && cdy === 0) {
          overlapCount++;
          errors.push(`Hitbox overlap: ${a.id} <-> ${b.col ? b.id : ''}`);
        }
      }
      if (dy === 0 && dx > 0) {
        minHorizGap = Math.min(minHorizGap, dx);
        if (dx < 180) errors.push(`Horizontal gap < 180px: ${a.id} <-> ${b.id} (${dx}px)`);
      }
      if (dx === 0 && dy > 0) {
        minVertGap = Math.min(minVertGap, dy);
        if (dy < 200) errors.push(`Vertical gap < 200px: ${a.id} <-> ${b.id} (${dy}px)`);
      }
    }
  }

  // Verify villager patrol segments stay clear of all building base colliders & pond water colliders
  const allCols = getHubSubZoneColliders('city').rects;
  const segIntersectsRect = (x1, y1, x2, y2, r) => {
    const steps = Math.max(4, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 16));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return true;
    }
    return false;
  };
  for (const v of (CITY_LAYOUT.villagerSpecs || [])) {
    const pts = v.path || [];
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i], p2 = pts[(i + 1) % pts.length];
      for (const rc of allCols) {
        if (segIntersectsRect(p1.x, p1.y, p2.x, p2.y, rc)) {
          errors.push(`Villager ${v.id} path segment ${i} intersects collider (${rc.x},${rc.y},${rc.w}x${rc.h})`);
        }
      }
    }
  }

  // Verify ALL town NPCs (Hub NPCS + Story Ch.I town NPCs) are strictly clear of colliders AND NOT occluded behind buildings/fountain/oracle/trees!
  const npcList = [];
  if (typeof NPCS !== 'undefined') {
    for (const k of ['eldrin', 'borin', 'seraphina', 'carpenter']) {
      if (NPCS[k] && typeof NPCS[k].x === 'number') npcList.push({ id: k, x: NPCS[k].x, y: NPCS[k].y });
    }
  }
  const sc1 = (typeof STORY_CH1 !== 'undefined') ? STORY_CH1 : (typeof window !== 'undefined' ? window.STORY_CH1 : null);
  if (sc1 && Array.isArray(sc1.npcs)) {
    for (const sn of sc1.npcs) {
      if (sn.zone === 'town' && sn.anchor) npcList.push({ id: sn.id, x: sn.anchor.x, y: sn.anchor.y });
    }
  }
  for (const npc of npcList) {
    for (const rc of allCols) {
      if (npc.x >= rc.x - 20 && npc.x <= rc.x + rc.w + 20 && npc.y >= rc.y - 20 && npc.y <= rc.y + rc.h + 20) {
        errors.push(`NPC ${npc.id} (${npc.x},${npc.y}) too close/inside collider (${rc.x},${rc.y},${rc.w}x${rc.h})`);
      }
    }
    for (const b of blds) {
      // NPC must NEVER stand behind a building roof/body silhouette (x inside building span and y <= bottomY + 45)
      if (npc.x >= b.x - 16 && npc.x <= b.x + b.w + 16 && npc.y >= b.y - 20 && npc.y <= b.y + b.h + 45) {
        errors.push(`NPC ${npc.id} (${npc.x},${npc.y}) occluded by building ${b.id} (bottomY=${b.y + b.h})`);
      }
    }
    const f = CITY_LAYOUT.fountain;
    if (f && Math.hypot(npc.x - f.x, npc.y - f.y) < 150) {
      errors.push(`NPC ${npc.id} (${npc.x},${npc.y}) too close/behind fountain (${f.x},${f.y})`);
    }
    const op = CITY_LAYOUT.oraclePlaza;
    if (op && Math.abs(npc.x - op.x) < 110 && npc.y >= op.y - 220 && npc.y <= op.y + 60) {
      errors.push(`NPC ${npc.id} (${npc.x},${npc.y}) occluded by oracle_statue (${op.x},${op.y})`);
    }
    for (const tr of (CITY_LAYOUT.trees || [])) {
      if (Math.abs(npc.x - tr.x) < 55 && npc.y >= tr.y - 95 && npc.y <= tr.y + 35) {
        errors.push(`NPC ${npc.id} (${npc.x},${npc.y}) occluded by tree (${tr.x},${tr.y})`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    buildingCount: blds.length,
    npcCount: npcList.length,
    overlapCount,
    minWallGap,
    minHorizGap,
    minVertGap,
    errors
  };
}

/* ==================== HOUSING DATA & LOGIC SYSTEM ==================== */
const HousingSys = {
  _uidSeq: 1,

  createDefaultHousing() {
    return {
      floorStyle: 'wood_warm',
      unlockedFloors: { wood_warm: true },
      owned: {
        bed_adventurer: 1,
        table_candle: 1,
        rug_red: 1,
        weapon_rack: 1
      },
      placed: [
        { uid: 'h_bed_1',   itemId: 'bed_adventurer', gx: 1,  gy: 0, rot: 0 },
        { uid: 'h_rack_1',  itemId: 'weapon_rack',    gx: 7,  gy: 0, rot: 0, mountedWeapon: null },
        { uid: 'h_tbl_1',   itemId: 'table_candle',   gx: 13, gy: 1, rot: 0 },
        { uid: 'h_rug_1',   itemId: 'rug_red',        gx: 6,  gy: 4, rot: 0 }
      ]
    };
  },

  normalizeHousing(raw) {
    if (!raw || typeof raw !== 'object') return this.createDefaultHousing();
    const def = this.createDefaultHousing();
    const out = {
      floorStyle: ['wood_warm', 'marble_bright', 'carpet_dark'].includes(raw.floorStyle) ? raw.floorStyle : 'wood_warm',
      unlockedFloors: { wood_warm: true, ...(raw.unlockedFloors || {}) },
      owned: { ...(raw.owned || {}) },
      placed: []
    };
    if (Array.isArray(raw.placed)) {
      for (const pl of raw.placed) {
        if (!pl || !FURNITURE_BY_ID[pl.itemId]) continue;
        const item = FURNITURE_BY_ID[pl.itemId];
        if (item.placement === 'floor_style') continue;
        const entry = {
          uid: String(pl.uid || ('h_' + Date.now() + '_' + (this._uidSeq++))),
          itemId: pl.itemId,
          gx: clamp(Math.round(pl.gx || 0), 0, HOUSE_LAYOUT.cols - 1),
          gy: item.placement === 'wall' ? -1 : clamp(Math.round(pl.gy || 0), 0, HOUSE_LAYOUT.rows - 1),
          rot: (Number(pl.rot) || 0) & 3
        };
        if (item.isWeaponRack) {
          entry.mountedWeapon = (pl.mountedWeapon && typeof pl.mountedWeapon === 'object') ? { ...pl.mountedWeapon } : null;
        }
        out.placed.push(entry);
      }
    } else {
      out.placed = def.placed;
    }
    // Ensure counts in owned cover at least placed counts
    const placedCounts = {};
    for (const pl of out.placed) placedCounts[pl.itemId] = (placedCounts[pl.itemId] || 0) + 1;
    for (const [id, cnt] of Object.entries(placedCounts)) {
      if ((out.owned[id] || 0) < cnt) out.owned[id] = cnt;
    }
    return out;
  },

  getFootprint(itemDef, rot = 0) {
    if (!itemDef) return { w: 1, h: 1 };
    if (itemDef.placement === 'wall') return { w: itemDef.w, h: 1 };
    const swap = (rot & 1) === 1;
    return { w: swap ? itemDef.h : itemDef.w, h: swap ? itemDef.w : itemDef.h };
  },

  getPlacedCount(housing, itemId) {
    if (!housing || !Array.isArray(housing.placed)) return 0;
    let c = 0;
    for (const pl of housing.placed) if (pl.itemId === itemId) c++;
    return c;
  },

  getAvailableCount(housing, itemId) {
    if (!housing) return 0;
    const owned = (housing.owned && housing.owned[itemId]) || 0;
    return Math.max(0, owned - this.getPlacedCount(housing, itemId));
  },

  isFloorUnlocked(housing, floorKey) {
    if (!floorKey || floorKey === 'wood_warm') return true;
    return !!(housing && housing.unlockedFloors && housing.unlockedFloors[floorKey]);
  },

  canPlaceAt(housing, itemId, gx, gy, rot = 0, ignoreUid = null) {
    const def = FURNITURE_BY_ID[itemId];
    if (!def || !housing || def.placement === 'floor_style') return false;
    const fp = this.getFootprint(def, rot);

    if (def.placement === 'wall') {
      if (gy !== -1) return false;
      if (gx < 0 || gx + fp.w > HOUSE_LAYOUT.cols) return false;
      // Avoid blocking the 2 sunlit windows at cols 3..4 and 11..12 (curtains CAN go on windows!)
      if (def.id !== 'window_curtains') {
        const overlapsWin = (gx < 5 && gx + fp.w > 3) || (gx < 13 && gx + fp.w > 11);
        if (overlapsWin) return false;
      }
      for (const pl of housing.placed) {
        if (pl.uid === ignoreUid) continue;
        const oDef = FURNITURE_BY_ID[pl.itemId];
        if (!oDef || oDef.placement !== 'wall') continue;
        const ofp = this.getFootprint(oDef, pl.rot);
        if (gx < pl.gx + ofp.w && gx + fp.w > pl.gx) return false;
      }
      return true;
    }

    // Floor, Rug, Overhead
    if (gx < 0 || gy < 0 || gx + fp.w > HOUSE_LAYOUT.cols || gy + fp.h > HOUSE_LAYOUT.rows) return false;
    // Keep the exit doorway clear (cols 7..8, row 9) for solid floor furniture
    if (def.placement === 'floor') {
      if (gx < 9 && gx + fp.w > 7 && gy < 10 && gy + fp.h > 8) return false;
    }

    for (const pl of housing.placed) {
      if (pl.uid === ignoreUid) continue;
      const oDef = FURNITURE_BY_ID[pl.itemId];
      if (!oDef || oDef.placement !== def.placement) continue; // Rugs, floor items & overhead chandeliers can layer cleanly!
      const ofp = this.getFootprint(oDef, pl.rot);
      const overlap = gx < pl.gx + ofp.w && gx + fp.w > pl.gx && gy < pl.gy + ofp.h && gy + fp.h > pl.gy;
      if (overlap) return false;
    }
    return true;
  },

  placeItem(housing, itemId, gx, gy, rot = 0) {
    const def = FURNITURE_BY_ID[itemId];
    if (!def || this.getAvailableCount(housing, itemId) <= 0) return null;
    const tgy = def.placement === 'wall' ? -1 : gy;
    if (!this.canPlaceAt(housing, itemId, gx, tgy, rot)) return null;
    const entry = {
      uid: 'h_' + Date.now() + '_' + (this._uidSeq++),
      itemId, gx, gy: tgy, rot: rot & 3
    };
    if (def.isWeaponRack) entry.mountedWeapon = null;
    housing.placed.push(entry);
    return entry;
  },

  moveItem(housing, uid, gx, gy, rot = null) {
    const pl = housing && housing.placed ? housing.placed.find(x => x.uid === uid) : null;
    if (!pl) return false;
    const def = FURNITURE_BY_ID[pl.itemId];
    const nextRot = rot === null ? pl.rot : (rot & 3);
    const tgy = def && def.placement === 'wall' ? -1 : gy;
    if (!this.canPlaceAt(housing, pl.itemId, gx, tgy, nextRot, uid)) return false;
    pl.gx = gx; pl.gy = tgy; pl.rot = nextRot;
    return true;
  },

  rotateItem(housing, uid) {
    const pl = housing && housing.placed ? housing.placed.find(x => x.uid === uid) : null;
    if (!pl) return false;
    const nextRot = (pl.rot + 1) & 3;
    if (!this.canPlaceAt(housing, pl.itemId, pl.gx, pl.gy, nextRot, uid)) {
      // Try shifting 1 tile left/up if rotated footprint clipped the edge
      if (this.canPlaceAt(housing, pl.itemId, Math.max(0, pl.gx - 1), pl.gy, nextRot, uid)) {
        pl.gx = Math.max(0, pl.gx - 1); pl.rot = nextRot; return true;
      }
      if (pl.gy > 0 && this.canPlaceAt(housing, pl.itemId, pl.gx, pl.gy - 1, nextRot, uid)) {
        pl.gy = pl.gy - 1; pl.rot = nextRot; return true;
      }
      return false;
    }
    pl.rot = nextRot;
    return true;
  },

  stowItem(housing, uid) {
    if (!housing || !Array.isArray(housing.placed)) return false;
    const idx = housing.placed.findIndex(x => x.uid === uid);
    if (idx < 0) return false;
    housing.placed.splice(idx, 1);
    return true;
  },

  setFloorStyle(housing, floorKey) {
    if (!housing || !this.isFloorUnlocked(housing, floorKey)) return false;
    housing.floorStyle = floorKey;
    return true;
  },

  setWeaponOnRack(housing, rackUid, weaponItemOrNull) {
    const pl = housing && housing.placed ? housing.placed.find(x => x.uid === rackUid) : null;
    if (!pl) return false;
    const def = FURNITURE_BY_ID[pl.itemId];
    if (!def || !def.isWeaponRack) return false;
    if (!weaponItemOrNull) {
      pl.mountedWeapon = null;
      return true;
    }
    pl.mountedWeapon = {
      uid: weaponItemOrNull.uid || '',
      name: weaponItemOrNull.name || 'Vũ Khí',
      weaponType: weaponItemOrNull.weaponType || 'greatsword',
      subType: weaponItemOrNull.subType || 'Đại Kiếm',
      rarity: weaponItemOrNull.rarity || 0,
      enhance: weaponItemOrNull.enhance || 0,
      customSprite: weaponItemOrNull.customSprite || null
    };
    return true;
  },

  findPlacedAtGrid(housing, gx, gy) {
    if (!housing || !Array.isArray(housing.placed)) return null;
    // Prefer overhead > floor/wall > rug so picking top items feels natural
    const order = ['overhead', 'wall', 'floor', 'rug'];
    for (const layer of order) {
      for (let i = housing.placed.length - 1; i >= 0; i--) {
        const pl = housing.placed[i];
        const def = FURNITURE_BY_ID[pl.itemId];
        if (!def || def.placement !== layer) continue;
        const fp = this.getFootprint(def, pl.rot);
        if (layer === 'wall') {
          if (gy === -1 && gx >= pl.gx && gx < pl.gx + fp.w) return pl;
        } else if (gx >= pl.gx && gx < pl.gx + fp.w && gy >= pl.gy && gy < pl.gy + fp.h) {
          return pl;
        }
      }
    }
    return null;
  },

  worldToGrid(wx, wy) {
    const gx = Math.floor((wx - HOUSE_LAYOUT.originX) / HOUSE_LAYOUT.tile);
    if (wy >= 88 && wy < HOUSE_LAYOUT.originY) return { gx, gy: -1 };
    const gy = Math.floor((wy - HOUSE_LAYOUT.originY) / HOUSE_LAYOUT.tile);
    return { gx, gy };
  },

  placedCenterWorld(pl) {
    const def = FURNITURE_BY_ID[pl.itemId];
    const fp = this.getFootprint(def, pl.rot);
    const t = HOUSE_LAYOUT.tile;
    const cx = HOUSE_LAYOUT.originX + (pl.gx + fp.w * 0.5) * t;
    const cy = def && def.placement === 'wall'
      ? 124
      : HOUSE_LAYOUT.originY + (pl.gy + fp.h * 0.5) * t;
    return { x: cx, y: cy, w: fp.w * t, h: fp.h * t };
  },

  computeCozyScore(housing) {
    if (!housing) return { score: 0, distinct: 0, tier: COZY_TIERS[0] };
    let score = 0;
    const seen = new Set();
    for (const pl of (housing.placed || [])) {
      const def = FURNITURE_BY_ID[pl.itemId];
      if (!def) continue;
      if (!seen.has(def.id)) {
        seen.add(def.id);
        score += def.cozy;
      } else {
        score += Math.round(def.cozy * 0.25);
      }
      if (def.isWeaponRack && pl.mountedWeapon) {
        score += 8 + (pl.mountedWeapon.rarity || 0) * 3;
      }
    }
    const flItem = FURNITURE_CATALOG.find(f => f.floorKey === housing.floorStyle);
    if (flItem && flItem.cozy) score += flItem.cozy;
    let tier = COZY_TIERS[0];
    for (const t of COZY_TIERS) if (score >= t.min) tier = t;
    return { score, distinct: seen.size, tier };
  },

  getBossDropForMap(mapId) {
    const list = FURNITURE_CATALOG.filter(f => f.dropMapId === Number(mapId));
    if (!list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  },

  getSerializableHousing(housing) {
    const h = this.normalizeHousing(housing);
    return {
      floorStyle: h.floorStyle,
      placed: h.placed.map(pl => ({
        uid: pl.uid, itemId: pl.itemId, gx: pl.gx, gy: pl.gy, rot: pl.rot,
        ...(pl.mountedWeapon ? { mountedWeapon: pl.mountedWeapon } : {})
      }))
    };
  }
};

/* ==================== OFFSCREEN CANVAS HELPER (60 FPS, ZERO shadowBlur) ==================== */
function _makeOffscreen(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    try { return new OffscreenCanvas(w, h); } catch (e) {}
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  return null;
}

/* ==================== 2.5D CITY, SANCTUARY & HOUSING RENDERER ==================== */
/* ==================== 2D JRPG PIXEL-ART CITY PRIMITIVE & OFFSCREEN PROP KIT ==================== */
// All procedural city elements are painted on an integer virtual-pixel grid (PX = 3) with flat 2-3 tone
// palettes and #2b1e2e pixel ink outlines — ZERO arc(), ellipse(), roundRect(), radialGradient or shadowBlur!
const PIXEL_INK = '#2b1e2e';

const CityPixelKit = {
  _cache: null,
  _shadowCache: new Map(),
  _ringCache: new Map(),
  _signCache: new Map(),
  _fenceCache: new Map(),
  _pillarSprite: null,
  _signMeasureCtx: null,

  /** Rasterize a stepped pixel-art filled oval onto an integer PX grid using fillRect strips */
  fillPixelOval(c, cx, cy, rx, ry, color, px = 3) {
    c.fillStyle = color;
    const x0 = Math.round(cx), y0 = Math.round(cy);
    const steps = Math.max(1, Math.round(ry / px));
    for (let i = -steps; i <= steps; i++) {
      const ny = (i * px) / Math.max(1, ry);
      if (Math.abs(ny) >= 1) continue;
      const hw = Math.floor((rx * Math.sqrt(1 - ny * ny)) / px) * px;
      if (hw > 0) c.fillRect(x0 - hw, y0 + i * px, hw * 2, px);
    }
  },

  /** Rasterize a stepped pixel-art oval border ring directly (helper for offscreen bake) */
  _paintPixelRingRaw(c, x0, y0, rx, ry, strokeCol, fillCol = null, px = 3) {
    const steps = Math.max(1, Math.round(ry / px));
    if (fillCol) this.fillPixelOval(c, x0, y0, rx - px, ry - px, fillCol, px);
    c.fillStyle = strokeCol;
    let prevHw = -1;
    for (let i = -steps; i <= steps; i++) {
      const ny = (i * px) / Math.max(1, ry);
      if (Math.abs(ny) > 1) continue;
      const hw = Math.max(px, Math.floor((rx * Math.sqrt(Math.max(0, 1 - ny * ny))) / px) * px);
      const y = y0 + i * px;
      if (i === -steps || i === steps) {
        c.fillRect(x0 - hw, y, hw * 2, px);
      } else {
        const edgeW = prevHw > 0 ? Math.max(px, Math.abs(hw - prevHw) + px) : px;
        c.fillRect(x0 - hw, y, edgeW, px);
        c.fillRect(x0 + hw - edgeW, y, edgeW, px);
      }
      prevHw = hw;
    }
  },

  /** Cached stepped pixel-art oval border ring (1 drawImage per frame instead of fillRect strip loop) */
  drawPixelRing(c, cx, cy, rx, ry, strokeCol, fillCol = null, px = 3) {
    const irx = Math.max(px * 2, Math.round(rx / px) * px);
    const iry = Math.max(px * 2, Math.round(ry / px) * px);
    // Huge plaza/sanctuary floor rings baked once into chunks draw directly to keep cache bounded
    if (irx > 140 || iry > 100 || (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined')) {
      this._paintPixelRingRaw(c, Math.round(cx), Math.round(cy), rx, ry, strokeCol, fillCol, px);
      return;
    }
    const key = `${irx}_${iry}_${strokeCol}_${fillCol || ''}_${px}`;
    let entry = this._ringCache.get(key);
    if (!entry) {
      const pad = px * 2;
      const cw = irx * 2 + pad * 2, ch = iry * 2 + pad * 2;
      const spr = this._makeSprite(cw, ch, (g) => {
        this._paintPixelRingRaw(g, irx + pad, iry + pad, irx, iry, strokeCol, fillCol, px);
      });
      if (!spr) {
        this._paintPixelRingRaw(c, Math.round(cx), Math.round(cy), rx, ry, strokeCol, fillCol, px);
        return;
      }
      if (this._ringCache.size >= 160) {
        const oldest = this._ringCache.keys().next().value;
        this._ringCache.delete(oldest);
      }
      entry = { canvas: spr, ox: irx + pad, oy: iry + pad };
      this._ringCache.set(key, entry);
    }
    c.drawImage(entry.canvas, Math.round(cx - entry.ox), Math.round(cy - entry.oy));
  },

  /** Cached stepped pixel-art ground shadow (1 drawImage per shadow, crisp purple-slate pixel oval) */
  drawPixelShadow(c, cx, cy, rx, ry, alpha = 0.30, px = 3) {
    const irx = Math.max(px, Math.round(rx));
    const iry = Math.max(px, Math.round(ry));
    if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') {
      this.fillPixelOval(c, cx, cy, irx, iry, `rgba(24, 16, 36, ${alpha})`, px);
      return;
    }
    const key = `${irx}_${iry}_${alpha}_${px}`;
    let entry = this._shadowCache.get(key);
    if (!entry) {
      const pad = px + 2;
      const cw = irx * 2 + pad * 2, ch = iry * 2 + pad * 2;
      const spr = this._makeSprite(cw, ch, (g) => {
        this.fillPixelOval(g, irx + pad, iry + pad, irx, iry, `rgba(24, 16, 36, ${alpha})`, px);
      });
      if (!spr) {
        this.fillPixelOval(c, cx, cy, irx, iry, `rgba(24, 16, 36, ${alpha})`, px);
        return;
      }
      if (this._shadowCache.size >= 160) {
        const oldest = this._shadowCache.keys().next().value;
        this._shadowCache.delete(oldest);
      }
      entry = { canvas: spr, ox: irx + pad, oy: iry + pad };
      this._shadowCache.set(key, entry);
    }
    c.drawImage(entry.canvas, Math.round(cx - entry.ox), Math.round(cy - entry.oy));
  },

  /** Rasterize a stepped pixel-art chamfered octagon (for Central Plaza & Oracle Dais!) */
  fillPixelOctagon(c, cx, cy, rx, ry, cut, fillCol, borderCol = null, borderPx = 6, step = 6) {
    const x0 = Math.round(cx), y0 = Math.round(cy);
    const paint = (rrx, rry, rcut, col) => {
      c.fillStyle = col;
      const rows = Math.round(rry / step);
      for (let i = -rows; i <= rows; i++) {
        const dy = Math.abs(i * step);
        const trim = dy > (rry - rcut) ? Math.floor((dy - (rry - rcut)) / step) * step : 0;
        const hw = Math.max(step, Math.floor((rrx - trim) / step) * step);
        c.fillRect(x0 - hw, y0 + i * step, hw * 2, step);
      }
    };
    if (borderCol) paint(rx + borderPx, ry + borderPx, cut + borderPx, borderCol);
    paint(rx, ry, cut, fillCol);
  },

  /** Cached pixel-bordered wooden/slate landmark sign plate (NO per-frame measureText/fillRect!) */
  drawPixelSign(c, cx, cy, text, col = '#fde047') {
    const key = `${text}|${col}`;
    let entry = this._signCache.get(key);
    if (!entry) {
      if (!this._signMeasureCtx) {
        const mcv = _makeOffscreen(8, 8);
        this._signMeasureCtx = mcv ? mcv.getContext('2d') : null;
      }
      const mc = this._signMeasureCtx || c;
      mc.font = '900 12px "Baloo 2", sans-serif';
      const tw = Math.ceil(Math.max(122, mc.measureText(text).width + 26) / 3) * 3;
      const spr = this._makeSprite(tw, 24, (g) => {
        g.font = '900 12px "Baloo 2", sans-serif';
        g.fillStyle = PIXEL_INK;
        g.fillRect(3, 0, tw - 6, 24);
        g.fillRect(0, 3, tw, 18);
        g.fillStyle = '#241c33';
        g.fillRect(3, 3, tw - 6, 18);
        g.fillStyle = col;
        g.fillRect(6, 3, tw - 12, 2);
        g.fillRect(6, 19, tw - 12, 2);
        g.fillRect(3, 6, 2, 12);
        g.fillRect(tw - 5, 6, 2, 12);
        g.textAlign = 'center';
        g.fillText(text, Math.round(tw / 2), 16);
      });
      if (!spr) {
        c.save();
        c.imageSmoothingEnabled = false;
        c.font = '900 12px "Baloo 2", sans-serif';
        const x = Math.round(cx - tw / 2), y = Math.round(cy - 12);
        c.fillStyle = PIXEL_INK; c.fillRect(x + 3, y, tw - 6, 24); c.fillRect(x, y + 3, tw, 18);
        c.fillStyle = '#241c33'; c.fillRect(x + 3, y + 3, tw - 6, 18);
        c.fillStyle = col;
        c.fillRect(x + 6, y + 3, tw - 12, 2); c.fillRect(x + 6, y + 19, tw - 12, 2);
        c.fillRect(x + 3, y + 6, 2, 12); c.fillRect(x + tw - 5, y + 6, 2, 12);
        c.textAlign = 'center'; c.fillText(text, Math.round(cx), y + 16);
        c.restore();
        return;
      }
      if (this._signCache.size >= 64) {
        const oldest = this._signCache.keys().next().value;
        this._signCache.delete(oldest);
      }
      entry = { canvas: spr, w: tw };
      this._signCache.set(key, entry);
    }
    c.drawImage(entry.canvas, Math.round(cx - entry.w / 2), Math.round(cy - 12));
  },

  /** Pre-rendered cached low stone fence segment sprite per width */
  getLowFence(w) {
    const rw = Math.max(24, Math.round(w));
    let entry = this._fenceCache.get(rw);
    if (entry) return entry;
    const ox = 8, oy = 8;
    const cw = rw + 16, ch = 40;
    const spr = this._makeSprite(cw, ch, (g) => {
      this.drawPixelShadow(g, ox + rw / 2, oy + 18, Math.round(rw * 0.50), 6, 0.25, 3);
      g.fillStyle = PIXEL_INK; g.fillRect(ox, oy, rw, 18);
      g.fillStyle = '#94a3b8'; g.fillRect(ox + 3, oy + 3, rw - 6, 12);
      g.fillStyle = '#cbd5e1'; g.fillRect(ox + 3, oy + 3, rw - 6, 3);
      g.fillStyle = '#64748b';
      for (let bx = ox + 21; bx < ox + rw - 12; bx += 21) g.fillRect(bx, oy + 3, 3, 12);
      for (const px of [ox - 3, ox + rw - 12]) {
        g.fillStyle = PIXEL_INK; g.fillRect(px, oy - 6, 15, 27);
        g.fillStyle = '#cbd5e1'; g.fillRect(px + 3, oy - 3, 9, 21);
        g.fillStyle = '#f1f5f9'; g.fillRect(px + 3, oy - 3, 9, 3);
      }
    });
    if (!spr) return null;
    if (this._fenceCache.size >= 48) {
      const oldest = this._fenceCache.keys().next().value;
      this._fenceCache.delete(oldest);
    }
    entry = { canvas: spr, ox, oy };
    this._fenceCache.set(rw, entry);
    return entry;
  },

  /** Pre-rendered cached North Sanctuary Marble Pillar sprite */
  getMarblePillar() {
    if (this._pillarSprite) return this._pillarSprite;
    const ox = 36, oy = 132;
    const spr = this._makeSprite(72, 166, (g) => {
      this.drawPixelShadow(g, ox, oy + 14, 30, 12, 0.25, 3);
      g.fillStyle = PIXEL_INK; g.fillRect(ox - 27, oy - 6, 54, 24);
      g.fillStyle = '#d6ccb2'; g.fillRect(ox - 24, oy - 3, 48, 18);
      g.fillStyle = PIXEL_INK; g.fillRect(ox - 21, oy - 115, 42, 114);
      g.fillStyle = '#f5f0e2'; g.fillRect(ox - 18, oy - 112, 36, 108);
      g.fillStyle = '#e5dcc6'; g.fillRect(ox - 9, oy - 109, 6, 102); g.fillRect(ox + 3, oy - 109, 6, 102);
      g.fillStyle = PIXEL_INK; g.fillRect(ox - 27, oy - 127, 54, 18);
      g.fillStyle = '#fbbf24'; g.fillRect(ox - 24, oy - 124, 48, 12);
    });
    if (!spr) return null;
    this._pillarSprite = { canvas: spr, ox, oy };
    return this._pillarSprite;
  },

  /** Pre-render all repeating pixel-art city props ONCE onto offscreen canvases for 60 FPS blitting */
  _makeSprite(w, h, paintFn) {
    const cv = _makeOffscreen(w, h);
    if (!cv) return null;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    paintFn(g, w, h);
    return cv;
  },

  get() {
    if (this._cache) return this._cache;
    const P = 3;
    const pr = (g, gx, gy, gw, gh, col) => { g.fillStyle = col; g.fillRect(gx * P, gy * P, gw * P, gh * P); };

    // 1. Pixel Street Lamp (iron post + glowing lantern + stepped pixel ground light pool)
    const buildLamp = (bright) => this._makeSprite(28 * P, 34 * P, (g) => {
      // Stepped pixel amber ground pool
      this.fillPixelOval(g, 14 * P, 30 * P, 12 * P, 4 * P, bright ? 'rgba(253, 224, 71, 0.24)' : 'rgba(253, 224, 71, 0.16)', P);
      this.fillPixelOval(g, 14 * P, 30 * P, 7 * P, 2.5 * P, bright ? 'rgba(254, 240, 138, 0.22)' : 'rgba(254, 240, 138, 0.14)', P);
      // Stone plinth base
      pr(g, 11, 28, 6, 4, PIXEL_INK);
      pr(g, 12, 29, 4, 2, '#64748b');
      pr(g, 12, 29, 4, 1, '#94a3b8');
      // Iron post
      pr(g, 12, 12, 4, 17, PIXEL_INK);
      pr(g, 13, 12, 2, 17, '#475569');
      pr(g, 13, 12, 1, 17, '#64748b');
      // Crossbar brackets
      pr(g, 10, 12, 8, 2, PIXEL_INK);
      pr(g, 11, 12, 6, 1, '#64748b');
      // Lantern box
      pr(g, 10, 5, 8, 8, PIXEL_INK);
      pr(g, 11, 6, 6, 6, '#f59e0b');
      pr(g, 12, 7, 4, 4, bright ? '#fef08a' : '#fde047');
      pr(g, 13, 8, 2, 2, '#ffffff');
      // Peaked iron roof cap + finial
      pr(g, 9, 4, 10, 2, PIXEL_INK);
      pr(g, 10, 3, 8, 2, '#334155');
      pr(g, 11, 2, 6, 1, PIXEL_INK);
      pr(g, 12, 1, 4, 2, '#475569');
      pr(g, 13, 0, 2, 1, PIXEL_INK);
    });

    // 2. Pixel Stone Bench (Horizontal & Vertical)
    const benchH = this._makeSprite(22 * P, 12 * P, (g) => {
      this.drawPixelShadow(g, 11 * P, 9 * P, 9 * P, 2.5 * P, 0.30, P);
      pr(g, 3, 6, 3, 4, PIXEL_INK); pr(g, 4, 7, 1, 2, '#78716c');
      pr(g, 16, 6, 3, 4, PIXEL_INK); pr(g, 17, 7, 1, 2, '#78716c');
      pr(g, 1, 2, 20, 6, PIXEL_INK);
      pr(g, 2, 3, 18, 4, '#cbd5e1');
      pr(g, 2, 3, 18, 1, '#f1f5f9');
      pr(g, 2, 6, 18, 1, '#94a3b8');
      pr(g, 8, 3, 1, 4, '#94a3b8'); pr(g, 13, 3, 1, 4, '#94a3b8');
    });
    const benchV = this._makeSprite(12 * P, 22 * P, (g) => {
      this.drawPixelShadow(g, 6 * P, 19 * P, 4.5 * P, 2.5 * P, 0.30, P);
      pr(g, 2, 1, 8, 20, PIXEL_INK);
      pr(g, 3, 2, 6, 18, '#cbd5e1');
      pr(g, 3, 2, 2, 18, '#f1f5f9');
      pr(g, 7, 2, 2, 18, '#94a3b8');
      pr(g, 3, 7, 6, 1, '#94a3b8'); pr(g, 3, 13, 6, 1, '#94a3b8');
    });

    // 3. Pixel Signpost
    const signpost = this._makeSprite(26 * P, 24 * P, (g) => {
      this.drawPixelShadow(g, 13 * P, 21 * P, 5 * P, 2 * P, 0.30, P);
      pr(g, 11, 2, 4, 20, PIXEL_INK);
      pr(g, 12, 3, 2, 18, '#854d0e');
      pr(g, 12, 3, 1, 18, '#a16207');
      // Top arrow plank (pointing left)
      pr(g, 2, 4, 21, 6, PIXEL_INK);
      pr(g, 1, 6, 2, 2, PIXEL_INK);
      pr(g, 3, 5, 19, 4, '#b45309');
      pr(g, 3, 5, 19, 1, '#d97706');
      pr(g, 5, 7, 14, 1, '#78350f');
      // Bottom arrow plank (pointing right)
      pr(g, 4, 11, 19, 6, PIXEL_INK);
      pr(g, 23, 13, 2, 2, PIXEL_INK);
      pr(g, 5, 12, 17, 4, '#92400e');
      pr(g, 5, 12, 17, 1, '#b45309');
      pr(g, 7, 14, 12, 1, '#5c361c');
    });

    // 4. Pixel Hero Mailbox
    const mailbox = this._makeSprite(14 * P, 16 * P, (g) => {
      this.drawPixelShadow(g, 7 * P, 14 * P, 4 * P, 1.5 * P, 0.30, P);
      pr(g, 5, 7, 4, 8, PIXEL_INK);
      pr(g, 6, 8, 2, 6, '#78350f');
      pr(g, 2, 2, 10, 7, PIXEL_INK);
      pr(g, 3, 1, 8, 1, PIXEL_INK);
      pr(g, 3, 2, 8, 6, '#dc2626');
      pr(g, 3, 2, 8, 2, '#ef4444');
      pr(g, 4, 5, 4, 1, '#fef08a');
      // Golden mail flag
      pr(g, 10, 1, 2, 5, '#fbbf24');
      pr(g, 11, 1, 2, 2, '#fde047');
    });

    // 5. Pixel Outdoor Oak Tavern Table + 2 Stools + Frothy Ale Mugs
    const outdoorTable = this._makeSprite(28 * P, 16 * P, (g) => {
      this.drawPixelShadow(g, 14 * P, 12 * P, 11 * P, 3.5 * P, 0.28, P);
      // Left & right stools
      for (const sx of [2, 21]) {
        pr(g, sx, 6, 5, 6, PIXEL_INK);
        pr(g, sx + 1, 7, 3, 2, '#b45309');
        pr(g, sx + 1, 9, 3, 2, '#78350f');
      }
      // Table pedestal & oak tabletop
      pr(g, 12, 9, 4, 5, PIXEL_INK); pr(g, 13, 10, 2, 3, '#5c361c');
      pr(g, 7, 3, 14, 8, PIXEL_INK);
      pr(g, 8, 2, 12, 10, PIXEL_INK);
      pr(g, 8, 4, 12, 6, '#9a5b25');
      pr(g, 9, 3, 10, 5, '#c27834');
      pr(g, 10, 4, 8, 2, '#d9934c');
      // Two pixel mugs with white foam
      pr(g, 10, 2, 3, 4, PIXEL_INK); pr(g, 11, 3, 1, 2, '#fbbf24'); pr(g, 11, 2, 1, 1, '#ffffff');
      pr(g, 15, 3, 3, 4, PIXEL_INK); pr(g, 16, 4, 1, 2, '#fbbf24'); pr(g, 16, 3, 1, 1, '#ffffff');
    });

    // 6. Pixel Ceremonial Banners (Gold & Blue, 2-frame pixel sway)
    const buildBanner = (col, hi, trim, sway) => this._makeSprite(16 * P, 28 * P, (g) => {
      this.drawPixelShadow(g, 8 * P, 26 * P, 4 * P, 1.5 * P, 0.28, P);
      // Pole & finial
      pr(g, 6, 2, 4, 25, PIXEL_INK);
      pr(g, 7, 3, 2, 23, '#78350f');
      pr(g, 6, 0, 4, 3, '#fbbf24'); pr(g, 7, 1, 2, 1, '#fef08a');
      // Crossbar
      pr(g, 1, 3, 14, 3, PIXEL_INK);
      pr(g, 2, 4, 12, 1, '#fbbf24');
      // Hanging cloth body (pixel stepped swallowtail)
      pr(g, 2, 6, 12, 11, PIXEL_INK);
      pr(g, 3 + sway, 17, 10, 3, PIXEL_INK);
      pr(g, 5 + sway, 20, 6, 2, PIXEL_INK);
      pr(g, 7 + sway, 22, 2, 1, PIXEL_INK);
      pr(g, 3, 6, 10, 11, col);
      pr(g, 4 + sway, 17, 8, 2, col);
      pr(g, 6 + sway, 19, 4, 2, col);
      pr(g, 4, 7, 2, 9, hi);
      // Emblem in center
      pr(g, 6 + sway, 9, 4, 5, trim);
      pr(g, 7 + sway, 10, 2, 3, '#ffffff');
    });

    // 7. Front-Facing 2D JRPG Pixel-Art South Gate Watchtower (54x94 virtual px = 162x282 real px!)
    const watchtower = this._makeSprite(54 * P, 94 * P, (g) => {
      // Peaked teal-slate pixel spire roof + fluttering gold pennant
      pr(g, 26, 2, 2, 10, PIXEL_INK);
      pr(g, 28, 3, 9, 4, PIXEL_INK); pr(g, 28, 4, 7, 2, '#f59e0b'); pr(g, 29, 4, 4, 1, '#fde047');
      // Pointed roof tiers
      for (let ry = 0; ry < 24; ry++) {
        const hw = Math.min(24, 2 + ry);
        pr(g, 27 - hw, 12 + ry, hw * 2, 1, PIXEL_INK);
        if (hw > 2) {
          const innerCol = (ry % 4 === 0) ? '#1e4e5f' : (ry % 4 === 1) ? '#2b6b7d' : '#23596b';
          pr(g, 27 - hw + 2, 12 + ry, (hw - 2) * 2, 1, innerCol);
          if (hw > 5) pr(g, 27 - hw + 3, 12 + ry, Math.min(4, hw - 4), 1, '#3b889c');
        }
      }
      // Roof eave trim
      pr(g, 2, 35, 50, 3, PIXEL_INK);
      pr(g, 3, 36, 48, 1, '#64748b');
      // Wooden watch balcony / machicolation gallery
      pr(g, 4, 38, 46, 12, PIXEL_INK);
      pr(g, 6, 40, 42, 8, '#854d0e');
      pr(g, 6, 40, 42, 2, '#a16207');
      for (let bx = 8; bx <= 42; bx += 6) {
        pr(g, bx, 41, 3, 6, '#3b2414'); // embrasure slits
        pr(g, bx + 3, 40, 2, 8, '#5c361c'); // timber posts
      }
      // Stone tower shaft (chunky pixel ashlar courses!)
      pr(g, 7, 50, 40, 42, PIXEL_INK);
      pr(g, 9, 51, 36, 39, '#7c8594');
      for (let by = 52; by < 89; by += 5) {
        const off = ((by / 5) % 2) * 4;
        pr(g, 9, by + 4, 36, 1, '#475569');
        for (let bx = 10 + off; bx < 43; bx += 8) {
          pr(g, bx, by, 6, 3, '#9aa3b2');
          pr(g, bx, by, 6, 1, '#b8c0cc');
          pr(g, bx + 6, by, 1, 4, '#475569');
        }
      }
      // Tower arrow-slit windows
      pr(g, 24, 57, 6, 10, PIXEL_INK); pr(g, 26, 58, 2, 8, '#1e1b2e');
      // Reinforced arched oak doorway at base
      pr(g, 19, 73, 16, 18, PIXEL_INK);
      pr(g, 21, 71, 12, 3, PIXEL_INK);
      pr(g, 21, 74, 12, 16, '#6b3f20');
      pr(g, 22, 73, 10, 2, '#854d0e');
      pr(g, 26, 74, 2, 16, '#3b2414');
      pr(g, 21, 78, 12, 2, '#475569'); // iron strap
      pr(g, 21, 85, 12, 2, '#475569');
      // Stone foundation curb
      pr(g, 5, 89, 44, 5, PIXEL_INK);
      pr(g, 7, 90, 40, 3, '#64748b');
      pr(g, 7, 90, 40, 1, '#94a3b8');
    });

    this._cache = {
      lampOn: buildLamp(true),
      lampDim: buildLamp(false),
      benchH,
      benchV,
      signpost,
      mailbox,
      outdoorTable,
      bannerGold: [buildBanner('#fef08a', '#ffffff', '#d97706', 0), buildBanner('#fef08a', '#ffffff', '#d97706', 1)],
      bannerBlue: [buildBanner('#38bdf8', '#bae6fd', '#f59e0b', 0), buildBanner('#38bdf8', '#bae6fd', '#f59e0b', 1)],
      watchtower
    };
    return this._cache;
  }
};

const CityHousingRenderer = {
  _cityBg: null,
  _sanctuaryBg: null,
  _houseBgCache: {},

  _ink(ctx, lw = 2.6) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  },

  /** Returns true when local player walks behind the upper canopy/roof of a tall city object -> fade to 0.65! */
  _shouldFadeForPlayer(game, objLeft, objTop, objRight, objBottom, sortY) {
    const p = game && game.p;
    if (!p || p.y >= sortY) return false;
    const pm = (typeof getPlayerVisualMetrics === 'function') ? getPlayerVisualMetrics() : { headTopY: -82, footY: 22 };
    const pL = p.x - 24, pR = p.x + 24, pT = p.y + pm.headTopY, pB = p.y + pm.footY;
    return pR > objLeft && pL < objRight && pB > objTop && pT < objBottom;
  },

  /* ---------- 1. LAZY 512x512 CHUNKED PIXEL-ART AETHERIA CITY GROUND (ZERO >2048px GPU TEXTURE / UNCLIPPED BLITS!) ---------- */
  _cityChunks: null,

  _getCityChunk(gx, gy) {
    const W = CITY_LAYOUT.w, H = CITY_LAYOUT.h;
    const CS = 512;
    const ox = gx * CS, oy = gy * CS;
    if (ox >= W || oy >= H || ox < 0 || oy < 0) return null;
    if (!this._cityChunks) this._cityChunks = new Map();
    const key = `${gx}_${gy}`;
    let entry = this._cityChunks.get(key);
    if (entry) return entry;
    const cw = Math.min(CS, W - ox), ch = Math.min(CS, H - oy);
    const cv = _makeOffscreen(cw, ch);
    if (!cv) return null;
    const c = cv.getContext('2d', { alpha: false }) || cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.save();
    c.translate(-ox, -oy);
    const clip = { x0: ox - 64, y0: oy - 64, x1: ox + cw + 64, y1: oy + ch + 64 };
    this._paintCityGround(c, W, H, clip);
    c.restore();
    entry = { canvas: cv, x: ox, y: oy, w: cw, h: ch };
    this._cityChunks.set(key, entry);
    return entry;
  },

  /** Pre-bake ALL 512x512 Aetheria City floor chunks to GPU ImageBitmap during boot loading */
  async prebakeCityChunks(onProgress = null) {
    if (typeof document === 'undefined' || typeof CITY_LAYOUT === 'undefined') return 0;
    const W = CITY_LAYOUT.w, H = CITY_LAYOUT.h, CS = 512;
    const maxGx = Math.ceil(W / CS) - 1;
    const maxGy = Math.ceil(H / CS) - 1;
    const total = Math.max(1, (maxGx + 1) * (maxGy + 1));
    const canBitmap = typeof createImageBitmap === 'function';
    let done = 0;
    for (let gy = 0; gy <= maxGy; gy++) {
      for (let gx = 0; gx <= maxGx; gx++) {
        const ch = this._getCityChunk(gx, gy);
        if (ch && ch.canvas && canBitmap && typeof ch.canvas.getContext === 'function') {
          const bmp = await createImageBitmap(ch.canvas).catch(() => null);
          if (bmp) ch.canvas = bmp;
        }
        done++;
        if (typeof onProgress === 'function') onProgress(done, total);
        if (done % 12 === 0) await new Promise(r => setTimeout(r, 0));
      }
    }
    return done;
  },

  _getCityBg() {
    if (this._cityBg) return this._cityBg;
    const W = CITY_LAYOUT.w, H = CITY_LAYOUT.h;
    const cols = 3, rows = 2;
    const tw = Math.ceil(W / cols), th = Math.ceil(H / rows);
    const tiles = [];
    for (let ry = 0; ry < rows; ry++) {
      for (let rx = 0; rx < cols; rx++) {
        const ox = rx * tw, oy = ry * th;
        const cv = _makeOffscreen(tw, th);
        if (!cv) return null;
        const c = cv.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.save();
        c.translate(-ox, -oy);
        this._paintCityGround(c, W, H, { x0: ox - 64, y0: oy - 64, x1: ox + tw + 64, y1: oy + th + 64 });
        c.restore();
        tiles.push({ canvas: cv, x: ox, y: oy, w: tw, h: th });
      }
    }
    this._cityBg = tiles;
    return tiles;
  },

  _paintCityGround(c, W, H, clip = null) {
    const P = 4; // Crisp 4px ground pixel grid matching chunky JRPG buildings & heroes
    c.imageSmoothingEnabled = false;
    const inClip = (rx, ry, rw, rh) => !clip || !(rx + rw < clip.x0 || rx > clip.x1 || ry + rh < clip.y0 || ry > clip.y1);

    // 1. Lush JRPG Pixel Meadow Grass Base + Stepped-Pixel Grass Patches, Blades & Wildflowers (ZERO ellipse/arc!)
    c.fillStyle = '#4f8442';
    if (clip) {
      const fx0 = Math.max(0, clip.x0), fy0 = Math.max(0, clip.y0);
      const fx1 = Math.min(W, clip.x1), fy1 = Math.min(H, clip.y1);
      if (fx1 > fx0 && fy1 > fy0) c.fillRect(fx0, fy0, fx1 - fx0, fy1 - fy0);
    } else {
      c.fillRect(0, 0, W, H);
    }

    // Deterministic stepped-pixel grass variation patches
    for (let i = 0; i < 420; i++) {
      const gx = (Math.floor(((i * 733 + 173) % (W - 360)) / P) * P) + 180;
      const gy = (Math.floor(((i * 991 + 139) % (H - 360)) / P) * P) + 180;
      const pw = (10 + (i % 9) * 3) * P;
      const ph = (6 + (i % 5) * 2) * P;
      if (clip && (gx + pw < clip.x0 || gx > clip.x1 || gy + ph < clip.y0 || gy > clip.y1)) continue;
      c.fillStyle = i % 3 === 0 ? '#5c944b' : i % 3 === 1 ? '#447539' : '#659e52';
      c.fillRect(gx + P, gy, pw - P * 2, ph);
      c.fillRect(gx, gy + P, pw, ph - P * 2);
    }
    // Crisp 3-pixel JRPG grass tufts & tiny meadow blossoms
    const wildCols = ['#fde047', '#f472b6', '#ffffff', '#bae6fd'];
    for (let i = 0; i < 520; i++) {
      const tx = (Math.floor(((i * 619 + 211) % (W - 320)) / P) * P) + 160;
      const ty = (Math.floor(((i * 853 + 157) % (H - 320)) / P) * P) + 160;
      if (clip && (tx + P * 3 < clip.x0 || tx > clip.x1 || ty + P * 2 < clip.y0 || ty - P > clip.y1)) continue;
      c.fillStyle = '#38632f';
      c.fillRect(tx, ty, P, P * 2);
      c.fillRect(tx + P * 2, ty + P, P, P);
      c.fillStyle = '#75b15e';
      c.fillRect(tx + P, ty - P, P, P * 2);
      if (i % 5 === 0) {
        c.fillStyle = wildCols[i % wildCols.length];
        c.fillRect(tx + P, ty - P, P, P);
      }
    }

    // Helper: Crisp Pixel-Art Cobblestone Road with Stepped Stone Curbs & Brick Flagstones
    const drawPixelCobbleRoad = (rx, ry, rw, rh, curbCol = '#c8bba4', baseCol = '#8e806d', brickCol = '#a69883', darkCol = '#6e6253') => {
      rx = Math.round(rx); ry = Math.round(ry); rw = Math.round(rw); rh = Math.round(rh);
      if (!inClip(rx - 4, ry - 4, rw + 8, rh + 8)) return;
      // Dark pixel outline border
      c.fillStyle = PIXEL_INK;
      c.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
      // Mortar base
      c.fillStyle = baseCol;
      c.fillRect(rx, ry, rw, rh);
      // Curbstones along the road edges
      c.fillStyle = curbCol;
      if (rw >= rh) {
        c.fillRect(rx, ry, rw, 12);
        c.fillRect(rx, ry + rh - 12, rw, 12);
        c.fillStyle = darkCol;
        const cx0 = clip ? rx + Math.max(0, Math.floor((clip.x0 - 36 - rx) / 36)) * 36 : rx;
        const cx1 = clip ? Math.min(rx + rw, clip.x1 + 36) : rx + rw;
        for (let cx = cx0; cx < cx1; cx += 36) {
          c.fillRect(cx, ry, 4, 12);
          c.fillRect(cx, ry + rh - 12, 4, 12);
        }
      } else {
        c.fillRect(rx, ry, 12, rh);
        c.fillRect(rx + rw - 12, ry, 12, rh);
        c.fillStyle = darkCol;
        const cy0 = clip ? ry + Math.max(0, Math.floor((clip.y0 - 36 - ry) / 36)) * 36 : ry;
        const cy1 = clip ? Math.min(ry + rh, clip.y1 + 36) : ry + rh;
        for (let cy = cy0; cy < cy1; cy += 36) {
          c.fillRect(rx, cy, 12, 4);
          c.fillRect(rx + rw - 12, cy, 12, 4);
        }
      }
      // Staggered pixel cobblestones (3-tone flat pixel tiles)
      const xStart = rw >= rh ? rx + 8 : rx + 16;
      const xEnd = rw >= rh ? rx + rw - 28 : rx + rw - 36;
      const yStart = rw >= rh ? ry + 16 : ry + 8;
      const yEnd = rw >= rh ? ry + rh - 28 : ry + rh - 20;
      const rowStart = clip ? Math.max(0, Math.floor((clip.y0 - 24 - yStart) / 24)) : 0;
      const pyLimit = clip ? Math.min(yEnd, clip.y1 + 24) : yEnd;
      for (let row = rowStart, py = yStart + rowStart * 24; py < pyLimit; py += 24, row++) {
        const pxBase = xStart + (row % 2) * 18;
        const colStart = clip ? Math.max(0, Math.floor((clip.x0 - 36 - pxBase) / 36)) : 0;
        const pxLimit = clip ? Math.min(xEnd, clip.x1 + 36) : xEnd;
        for (let px = pxBase + colStart * 36; px < pxLimit; px += 36) {
          const shade = ((px * 7 + py * 13) % 5 === 0) ? darkCol : brickCol;
          c.fillStyle = shade;
          c.fillRect(px, py, 28, 16);
          c.fillStyle = '#bab09c';
          c.fillRect(px, py, 24, 4);
        }
      }
    };

    // Helper: Pixel-Art Flagstone Courtyard / Sidewalk Apron (stepped corners, ZERO roundRect!)
    const drawPixelPlaza = (rx, ry, rw, rh, base = '#cfc2ab', hi = '#dfd4be', seam = '#8c7e6a') => {
      rx = Math.round(rx); ry = Math.round(ry); rw = Math.round(rw); rh = Math.round(rh);
      if (!inClip(rx - 4, ry - 4, rw + 8, rh + 8)) return;
      c.fillStyle = PIXEL_INK;
      c.fillRect(rx + 4, ry - 4, rw - 8, rh + 8);
      c.fillRect(rx - 4, ry + 4, rw + 8, rh - 8);
      c.fillStyle = base;
      c.fillRect(rx, ry, rw, rh);
      c.fillStyle = hi;
      c.fillRect(rx + 4, ry + 4, rw - 8, 8);
      // Pixel flagstone grid
      c.fillStyle = seam;
      const gx0 = clip ? rx + 40 + Math.max(0, Math.floor((clip.x0 - (rx + 40)) / 40)) * 40 : rx + 40;
      const gx1 = clip ? Math.min(rx + rw - 8, clip.x1 + 40) : rx + rw - 8;
      const gy0 = clip ? ry + 40 + Math.max(0, Math.floor((clip.y0 - (ry + 40)) / 40)) * 40 : ry + 40;
      const gy1 = clip ? Math.min(ry + rh - 8, clip.y1 + 40) : ry + rh - 8;
      for (let x = gx0; x < gx1; x += 40) c.fillRect(x, ry + 4, 3, rh - 8);
      for (let y = gy0; y < gy1; y += 40) c.fillRect(rx + 4, y, rw - 8, 3);
      // Subtle pixel brick highlights
      c.fillStyle = hi;
      const hx0 = clip ? rx + 8 + Math.max(0, Math.floor((clip.x0 - 32 - (rx + 8)) / 40)) * 40 : rx + 8;
      const hx1 = clip ? Math.min(rx + rw - 36, clip.x1 + 40) : rx + rw - 36;
      const hy0 = clip ? ry + 8 + Math.max(0, Math.floor((clip.y0 - 32 - (ry + 8)) / 40)) * 40 : ry + 8;
      const hy1 = clip ? Math.min(ry + rh - 36, clip.y1 + 40) : ry + rh - 36;
      for (let y = hy0; y < hy1; y += 40) {
        for (let x = hx0; x < hx1; x += 40) {
          if (((x + y) / 40) % 2 === 0) c.fillRect(x, y, 28, 4);
        }
      }
    };

    // Helper: Front-Door Pixel Stepping Stone Path
    const drawPixelDoorPath = (cx, y1, y2, pw = 80) => {
      const top = Math.round(Math.min(y1, y2));
      const h = Math.round(Math.abs(y2 - y1));
      const left = Math.round(cx - pw / 2);
      if (!inClip(left - 4, top, pw + 8, h)) return;
      c.fillStyle = PIXEL_INK;
      c.fillRect(left - 4, top, pw + 8, h);
      c.fillStyle = '#b9ac96';
      c.fillRect(left, top, pw, h);
      const py0 = clip ? top + 8 + Math.max(0, Math.floor((clip.y0 - 24 - (top + 8)) / 24)) * 24 : top + 8;
      const py1 = clip ? Math.min(top + h - 12, clip.y1 + 24) : top + h - 12;
      for (let py = py0; py < py1; py += 24) {
        c.fillStyle = '#d6cab4';
        c.fillRect(left + 8, py, pw - 16, 14);
        c.fillStyle = '#e7dec9';
        c.fillRect(left + 8, py, pw - 16, 4);
      }
    };

    // Helper: Pixel-Art Framed Flowerbed Strip (flat 3-tone leaves + square pixel blossoms!)
    const fCols = ['#f472b6', '#fde047', '#c084fc', '#fb7185', '#fef08a', '#38bdf8'];
    const drawPixelFlowerBed = (x, y, w, h) => {
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      if (!inClip(x - 3, y - 3, w + 6, h + 6)) return;
      c.fillStyle = PIXEL_INK;
      c.fillRect(x - 3, y - 3, w + 6, h + 6);
      c.fillStyle = '#94a3b8';
      c.fillRect(x, y, w, h);
      c.fillStyle = '#cbd5e1';
      c.fillRect(x, y, w, 3);
      c.fillStyle = '#4d3326';
      c.fillRect(x + 4, y + 4, w - 8, h - 8);
      for (let fx = x + 10; fx < x + w - 14; fx += 18) {
        const fy = y + 7 + ((fx / 18) % 2) * 3;
        c.fillStyle = '#15803d'; c.fillRect(fx, fy + 3, 12, 9);
        c.fillStyle = '#22c55e'; c.fillRect(fx + 2, fy, 8, 9);
        c.fillStyle = fCols[Math.abs(fx + y) % fCols.length];
        c.fillRect(fx + 3, fy, 6, 6);
        c.fillStyle = '#ffffff';
        c.fillRect(fx + 5, fy + 2, 2, 2);
      }
    };

    // 2. OUTER RING BOULEVARD (Wide 120px Perimeter Loop 120px inside 140px walls)
    drawPixelCobbleRoad(260, 260, W - 520, 112);        // North Ring
    drawPixelCobbleRoad(260, H - 372, W - 520, 112);    // South Ring
    drawPixelCobbleRoad(260, 260, 112, H - 520);        // West Ring
    drawPixelCobbleRoad(W - 372, 260, 112, H - 520);    // East Ring

    // 3. NORTH GARDEN PARKS (NW Botanical Garden & NE Orchard Promenade)
    drawPixelCobbleRoad(360, 1200, 2280, 96, '#d1c5ae', '#9c8f7a', '#b0a38e'); // NW Garden Promenade -> North Ave
    drawPixelCobbleRoad(1170, 360, 100, 880, '#d1c5ae', '#9c8f7a', '#b0a38e'); // NW North-South Cross
    drawPixelCobbleRoad(2960, 1200, 2280, 96, '#d1c5ae', '#9c8f7a', '#b0a38e');// NE Orchard Promenade -> North Ave
    drawPixelCobbleRoad(4350, 360, 100, 880, '#d1c5ae', '#9c8f7a', '#b0a38e'); // NE North-South Cross

    // NW Botanical Garden Pixel Octagonal Gazebo Patio
    if (inClip(1220 - 180, 780 - 160, 360, 320)) {
      CityPixelKit.fillPixelOctagon(c, 1220, 780, 168, 152, 54, '#d9ceb8', PIXEL_INK, 4, 6);
      CityPixelKit.fillPixelOctagon(c, 1220, 780, 118, 106, 38, '#ece3d0', '#8c7e6a', 3, 6);
      CityPixelKit.drawPixelRing(c, 1220, 780, 136, 122, '#22c55e', null, 6);
    }
    // NE Orchard Pixel Octagonal Patio
    if (inClip(4400 - 160, 780 - 150, 320, 300)) {
      CityPixelKit.fillPixelOctagon(c, 4400, 780, 144, 130, 46, '#d9ceb8', PIXEL_INK, 4, 6);
      CityPixelKit.fillPixelOctagon(c, 4400, 780, 96, 86, 30, '#ece3d0', '#8c7e6a', 3, 6);
    }

    // 4. DISTRICT 3 (WEST — FORGE PLAZA, PLAYER ESTATE & RESIDENTIAL QUARTER)
    drawPixelCobbleRoad(360, 2110, 2000, 180);  // Wide 180px West Main Boulevard (Forge + Player House)
    drawPixelCobbleRoad(360, 3020, 2320, 140);  // Wide 140px South-West Residential Promenade -> South Ave
    drawPixelCobbleRoad(1290, 1290, 112, 1870); // West Cross-Lane 1 (between Player House & Borin Forge)
    drawPixelCobbleRoad(2160, 1290, 116, 1870); // West Plaza Approach Avenue
    // Player House Front Estate Courtyard & Path
    drawPixelPlaza(710, 1890, 490, 224, '#dcd1bc', '#ece3d0');
    drawPixelDoorPath(955, 1915, 2120, 96);
    // Borin's Blacksmith Forge Paved Work Courtyard (stone charcoal-slate apron!)
    drawPixelPlaza(1470, 1895, 560, 220, '#b5a99a', '#c9beb0', '#786e63');
    drawPixelDoorPath(1750, 1915, 2120, 108);
    // South-West Residential Front Courtyards & Door Paths
    drawPixelPlaza(520, 2785, 1650, 240, '#cfc2ab', '#e0d5bf');
    drawPixelDoorPath(725,  2795, 3030, 78);
    drawPixelDoorPath(1345, 2795, 3030, 78);
    drawPixelDoorPath(1965, 2795, 3030, 78);

    // 5. DISTRICT 4 (EAST — MARKET STREET, LIBRARY, FURNITURE, TAVERN & BAKERY)
    drawPixelCobbleRoad(3240, 2110, 2000, 180); // Wide 180px East Market Boulevard
    drawPixelCobbleRoad(3260, 3020, 1980, 140); // Wide 140px East South Dining & Park Promenade
    drawPixelCobbleRoad(3340, 1290, 116, 1870); // East Plaza Approach Avenue
    drawPixelCobbleRoad(4080, 1290, 112, 1870); // East Cross-Lane between Library/Tavern & Furniture/Bakery
    drawPixelCobbleRoad(4740, 1290, 112, 1870); // Far-East Cross-Lane connecting NE Orchard -> South Promenade
    // Wide North Market Pedestrian Sidewalk (Library + Furniture Shop + Blue Townhouse)
    drawPixelPlaza(3520, 1900, 1740, 216, '#d6cab4', '#e8dec9');
    drawPixelDoorPath(3770, 1915, 2120, 92);
    drawPixelDoorPath(4465, 1915, 2120, 92);
    drawPixelDoorPath(5080, 1915, 2120, 84);
    // Wide South Market Tavern & Bakery Outdoor Dining Patio
    drawPixelPlaza(3560, 2845, 1200, 182, '#d5c7af', '#e5d9c2');
    drawPixelDoorPath(3795, 2855, 3030, 92);
    drawPixelDoorPath(4495, 2855, 3030, 92);

    // 6. DISTRICT 5 (SOUTH — ADVENTURER'S ASSEMBLY SQUARE, GUILD HALL & BATTLE GATE)
    drawPixelCobbleRoad(2660, 2600, 280, 1660); // Wide 280px South Grand Battle Avenue!
    // Open Adventurer's Assembly Square (Waystone, Quest Board & Co-op Board)
    drawPixelPlaza(2320, 2640, 960, 460, '#cfc2ab', '#e2d7c2');
    // Guild Hall Assembly Forecourt -> South Avenue
    drawPixelPlaza(1990, 3540, 690, 240, '#c8bba4', '#dbd0bc');
    drawPixelDoorPath(2230, 3555, 3780, 100);
    // South Battle Gate Ceremonial Plaza between Twin Pixel Watchtowers
    drawPixelPlaza(2410, 3860, 780, 290, '#c4b8a4', '#d8ccb8');

    // 7. DISTRICT 2 (NORTH — GRAND WHITE-GOLD MARBLE AVENUE, ORACLE STATUE DAIS & CATHEDRAL FORECOURT)
    // Wide 320px White-Gold Pixel Marble Avenue (x: 2640..2960, y: 870..1800)
    if (inClip(2636, 866, 328, 938)) {
      c.fillStyle = PIXEL_INK; c.fillRect(2636, 866, 328, 938);
      c.fillStyle = '#ca8a04'; c.fillRect(2640, 870, 320, 930);
      c.fillStyle = '#efe9dc'; c.fillRect(2648, 870, 304, 930);
    }
    // Grand Cathedral Forecourt Marble Plaza (x: 2180..3420, y: 310..1180)
    drawPixelPlaza(2180, 310, 1240, 870, '#efe9dc', '#f8f4ea', '#cfc4ac');
    // Marble tile lines down avenue
    if (inClip(2648, 1180, 304, 620)) {
      c.fillStyle = '#d3c8b0';
      for (let y = 1180; y < 1800; y += 44) c.fillRect(2648, y, 304, 3);
      for (let x = 2704; x <= 2896; x += 64) c.fillRect(x, 1180, 3, 620);
    }
    // Royal Gold-Crimson Pixel Runner Carpet down North Sanctuary Avenue
    if (inClip(2752, 870, 96, 920)) {
      c.fillStyle = '#f59e0b'; c.fillRect(2752, 870, 96, 920);
      c.fillStyle = '#991b1b'; c.fillRect(2760, 870, 80, 920);
      c.fillStyle = '#fde68a'; c.fillRect(2768, 870, 4, 920); c.fillRect(2828, 870, 4, 920);
    }
    // Stepped-Pixel 4-Tier White Marble Steps up to Cathedral Forecourt
    if (inClip(2500, 1140, 600, 80)) {
      for (let s = 0; s < 4; s++) {
        const sw = 420 + s * 24, sx = 2800 - sw / 2, sy = 1152 + s * 14;
        c.fillStyle = PIXEL_INK; c.fillRect(sx - 3, sy - 2, sw + 6, 16);
        c.fillStyle = s % 2 === 0 ? '#f8f4ea' : '#e2d9c5';
        c.fillRect(sx, sy, sw, 12);
      }
    }
    // Ornate Octagonal Pixel Marble Dais beneath Outdoor Oracle Statue (cx: 2800, cy: 1420)
    if (inClip(2560, 1250, 480, 340)) {
      CityPixelKit.fillPixelOctagon(c, 2800, 1420, 224, 152, 58, '#e8dec9', PIXEL_INK, 4, 6);
      CityPixelKit.fillPixelOctagon(c, 2800, 1420, 188, 124, 46, '#f7f2e6', '#ca8a04', 4, 6);
      CityPixelKit.drawPixelRing(c, 2800, 1420, 134, 86, '#d97706', null, 4);
    }

    // 8. DISTRICT 1 (CENTRAL PLAZA — MASSIVE 960x840 PIXEL OCTAGONAL SQUARE, cx: 2800, cy: 2200)
    if (inClip(2300, 1760, 1000, 880)) {
      CityPixelKit.fillPixelOctagon(c, 2800, 2200, 480, 420, 132, '#cfc2ab', PIXEL_INK, 6, 6);
      CityPixelKit.fillPixelOctagon(c, 2800, 2200, 432, 376, 118, '#e5dcc8', '#a68d68', 4, 6);
      // Crisp stepped pixel compass rings & cardinal stone rays around Central Fountain
      CityPixelKit.drawPixelRing(c, 2800, 2180, 288, 246, '#b4975a', null, 4);
      CityPixelKit.drawPixelRing(c, 2800, 2180, 180, 150, '#ca8a04', '#efe7d6', 4);
      c.fillStyle = '#c2ad86';
      c.fillRect(2794, 1860, 12, 160); c.fillRect(2794, 2340, 12, 160);
      c.fillRect(2400, 2174, 210, 12); c.fillRect(2990, 2174, 210, 12);
    }

    // 9. SOUTHEAST LAKE PARK — PIXEL-ART POND + PIXEL WOODEN FOOTBRIDGE (ZERO arc/ellipse!)
    const pd = CITY_LAYOUT.pond;
    drawPixelDoorPath(pd.cx, 3155, pd.cy - pd.ry - 56, 144);
    drawPixelDoorPath(pd.cx, pd.cy + pd.ry + 56, H - 365, 144);
    if (inClip(pd.cx - pd.rx - 100, pd.cy - pd.ry - 100, pd.rx * 2 + 200, pd.ry * 2 + 200)) {
      // Pixel cobblestone lakeside walk & park connectors
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx + 84, pd.ry + 76, PIXEL_INK, 6);
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx + 78, pd.ry + 70, '#bfb39d', 6);
      // Inner green lawn collar + stepped pixel stone bank + layered pixel water
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx + 42, pd.ry + 36, '#5c944b', 6);
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx + 18, pd.ry + 18, PIXEL_INK, 6);
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx + 12, pd.ry + 12, '#94a3b8', 6);
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy, pd.rx, pd.ry, '#0284c7', 6);
      CityPixelKit.fillPixelOval(c, pd.cx, pd.cy - 6, pd.rx - 24, pd.ry - 18, '#38bdf8', 6);
      CityPixelKit.fillPixelOval(c, pd.cx - 54, pd.cy - 18, Math.round(pd.rx * 0.46), Math.round(pd.ry * 0.38), '#7dd3fc', 6);
      // Pixel lily pads & square-pixel pink lotus blossoms
      const lilies = [
        { x: pd.cx - 240, y: pd.cy - 36, fl: true },  { x: pd.cx - 190, y: pd.cy + 62, fl: false },
        { x: pd.cx - 275, y: pd.cy + 28, fl: false }, { x: pd.cx + 210, y: pd.cy - 48, fl: true },
        { x: pd.cx + 255, y: pd.cy + 36, fl: false }, { x: pd.cx + 180, y: pd.cy + 76, fl: true }
      ];
      for (const lp of lilies) {
        CityPixelKit.fillPixelOval(c, lp.x, lp.y, 18, 12, PIXEL_INK, 3);
        CityPixelKit.fillPixelOval(c, lp.x, lp.y, 15, 9, '#16a34a', 3);
        c.fillStyle = '#4ade80'; c.fillRect(lp.x - 6, lp.y - 3, 6, 3);
        if (lp.fl) {
          c.fillStyle = '#f472b6'; c.fillRect(lp.x - 3, lp.y - 6, 9, 6);
          c.fillStyle = '#fef08a'; c.fillRect(lp.x, lp.y - 3, 3, 3);
        }
      }
      // Pixel-Art Wooden Footbridge spanning across pond center (x: 4270..4450)
      const bx = pd.bridgeX1, bw = pd.bridgeX2 - pd.bridgeX1, by = pd.cy - pd.ry - 24, bh = (pd.ry + 24) * 2;
      c.fillStyle = 'rgba(20, 14, 34, 0.30)';
      c.fillRect(bx + 12, by + 12, bw, bh - 12);
      c.fillStyle = PIXEL_INK; c.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
      c.fillStyle = '#9a6234'; c.fillRect(bx, by, bw, bh);
      for (let py = by + 8; py < by + bh - 8; py += 16) {
        c.fillStyle = ((py / 16) % 2 === 0) ? '#b57842' : '#8d582e';
        c.fillRect(bx + 12, py, bw - 24, 12);
        c.fillStyle = '#4a2b14';
        c.fillRect(bx + 12, py + 12, bw - 24, 4);
      }
      // Bridge handrails & pixel timber posts
      c.fillStyle = PIXEL_INK;
      c.fillRect(bx, by, 14, bh); c.fillRect(bx + bw - 14, by, 14, bh);
      c.fillStyle = '#6b3f20';
      c.fillRect(bx + 3, by + 3, 8, bh - 6); c.fillRect(bx + bw - 11, by + 3, 8, bh - 6);
      for (let py = by; py <= by + bh - 18; py += 72) {
        c.fillStyle = PIXEL_INK;
        c.fillRect(bx - 4, py, 20, 18); c.fillRect(bx + bw - 16, py, 20, 18);
        c.fillStyle = '#8d582e';
        c.fillRect(bx - 1, py + 3, 14, 12); c.fillRect(bx + bw - 13, py + 3, 14, 12);
        c.fillStyle = '#b57842';
        c.fillRect(bx - 1, py + 3, 14, 4); c.fillRect(bx + bw - 13, py + 3, 14, 4);
      }
    }

    // 10. PIXEL FLOWERBEDS FRAMING PLAZAS, AVENUES & COURTYARDS
    const flowerBeds = [
      // Central Plaza 4 corners
      { x: 2380, y: 1830, w: 112, h: 28 }, { x: 3108, y: 1830, w: 112, h: 28 },
      { x: 2380, y: 2545, w: 112, h: 28 }, { x: 3108, y: 2545, w: 112, h: 28 },
      // North Oracle Dais flanking flowerbeds
      { x: 2510, y: 1325, w: 72, h: 26 }, { x: 3018, y: 1325, w: 72, h: 26 },
      { x: 2510, y: 1500, w: 72, h: 26 }, { x: 3018, y: 1500, w: 72, h: 26 },
      // Player House front garden beds
      { x: 745,  y: 1965, w: 112, h: 28 }, { x: 1055, y: 1965, w: 112, h: 28 },
      // West Residential & East Market flowerbeds
      { x: 580,  y: 2835, w: 96, h: 26 }, { x: 1810, y: 2835, w: 96, h: 26 },
      { x: 3580, y: 1945, w: 96, h: 26 }, { x: 4940, y: 1945, w: 96, h: 26 },
      // SE Lake Park flowerbeds
      { x: 3920, y: 3365, w: 120, h: 28 }, { x: 4680, y: 3365, w: 120, h: 28 },
      { x: 3920, y: 3985, w: 120, h: 28 }, { x: 4680, y: 3985, w: 120, h: 28 }
    ];
    for (const fb of flowerBeds) drawPixelFlowerBed(fb.x, fb.y, fb.w, fb.h);

    // 11. CRISP PIXEL STONE PERIMETER CITY WALLS (140px THICK) + BATTLEMENTS + SQUARE PIXEL CORNER BASTIONS
    const b = CITY_LAYOUT.border;
    c.fillStyle = '#2d3748';
    c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b);
    c.fillRect(0, 0, b, H); c.fillRect(W - b, 0, b, H);
    // Wall Top Walkway & Pixel Stone Parapet
    c.fillStyle = '#64748b';
    c.fillRect(20, 20, W - 40, b - 40);
    c.fillRect(20, H - b + 20, W - 40, b - 40);
    c.fillRect(20, 20, b - 40, H - 40);
    c.fillRect(W - b + 20, 20, b - 40, H - 40);
    // Pixel wall inner shadow trim
    c.fillStyle = PIXEL_INK;
    c.fillRect(b - 4, b - 4, W - b * 2 + 8, 4);
    c.fillRect(b - 4, H - b, W - b * 2 + 8, 4);
    c.fillRect(b - 4, b - 4, 4, H - b * 2 + 8);
    c.fillRect(W - b, b - 4, 4, H - b * 2 + 8);
    // Chunky Pixel Battlement Crenels (leaving wide 360px South Battle Gate clear at x: 2620..2980!)
    for (let x = 52; x < W - 80; x += 80) {
      c.fillStyle = PIXEL_INK; c.fillRect(x - 3, b - 34, 46, 28);
      c.fillStyle = '#94a3b8'; c.fillRect(x, b - 31, 40, 22);
      c.fillStyle = '#cbd5e1'; c.fillRect(x, b - 31, 40, 6);
      if (x < 2600 || x > 2960) {
        c.fillStyle = PIXEL_INK; c.fillRect(x - 3, H - b + 6, 46, 28);
        c.fillStyle = '#94a3b8'; c.fillRect(x, H - b + 9, 40, 22);
        c.fillStyle = '#cbd5e1'; c.fillRect(x, H - b + 9, 40, 6);
      }
    }
    for (let y = 148; y < H - 148; y += 80) {
      c.fillStyle = PIXEL_INK; c.fillRect(b - 34, y - 3, 28, 46);
      c.fillStyle = '#94a3b8'; c.fillRect(b - 31, y, 22, 40);
      c.fillStyle = '#cbd5e1'; c.fillRect(b - 31, y, 6, 40);
      c.fillStyle = PIXEL_INK; c.fillRect(W - b + 6, y - 3, 28, 46);
      c.fillStyle = '#94a3b8'; c.fillRect(W - b + 9, y, 22, 40);
      c.fillStyle = '#cbd5e1'; c.fillRect(W - b + 9, y, 6, 40);
    }
    // 4 Pixel-Art Square Corner Bastion Turrets (ZERO arc()!)
    for (const [tx, ty] of [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]]) {
      CityPixelKit.fillPixelOctagon(c, tx, ty, 58, 58, 16, '#475569', PIXEL_INK, 4, 4);
      CityPixelKit.fillPixelOctagon(c, tx, ty, 40, 40, 12, '#1e3a8a', PIXEL_INK, 4, 4);
      c.fillStyle = '#3b82f6'; c.fillRect(tx - 24, ty - 24, 16, 16);
      c.fillStyle = PIXEL_INK; c.fillRect(tx - 10, ty - 10, 20, 20);
      c.fillStyle = '#fbbf24'; c.fillRect(tx - 6, ty - 6, 12, 12);
    }
    // South City Gate Grand Pixel Stone Pillars
    for (const gx of [2588, 2948]) {
      c.fillStyle = PIXEL_INK; c.fillRect(gx - 4, H - b - 16, 72, b + 16);
      c.fillStyle = '#64748b'; c.fillRect(gx, H - b - 12, 64, b + 12);
      c.fillStyle = '#94a3b8'; c.fillRect(gx + 6, H - b - 6, 52, 16);
    }

    // 12. SUBTLE CARVED DISTRICT STONE FLOOR PLAQUES
    c.font = '800 15px "Baloo 2", sans-serif';
    c.textAlign = 'center';
    c.fillStyle = 'rgba(43, 30, 46, 0.45)';
    c.fillText('QUẢNG TRƯỜNG TRUNG TÂM AETHERIA', 2800, 2500);
    c.fillText('ĐẠI LỘ THÁNH ĐIỆN & TƯỢNG ĐÀI ORACLE', 2800, 1138);
    c.fillText('KHU LÒ RÈN BORIN & TƯ DINH KHU TÂY', 1360, 2205);
    c.fillText('PHỐ CHỢ • QUÁN TRỌ • THƯ VIỆN PHÍA ĐÔNG', 4220, 2205);
    c.fillText('QUẢNG TRƯỜNG MẠO HIỂM GIẢ & CỔNG CHIẾN ĐẤU NAM', 2800, 3055);
    c.fillText('CÔNG VIÊN HỒ NƯỚC ĐÔNG NAM', 4360, 3365);
    c.fillText('VƯỜN THỰC VẬT TÂY BẮC', 1220, 786);
  },

  /* ---------- 2. STATIC CACHED SANCTUARY INTERIOR (1280 x 960) ---------- */
  _getSanctuaryBg() {
    if (this._sanctuaryBg) return this._sanctuaryBg;
    const W = SANCTUARY_LAYOUT.w, H = SANCTUARY_LAYOUT.h;
    const cv = _makeOffscreen(W, H);
    if (!cv) return null;
    const c = cv.getContext('2d');

    // Deep cathedral stone shell
    c.fillStyle = '#1a1528';
    c.fillRect(0, 0, W, H);

    // Upper Sanctuary Interior Wall (Gothic arches + 3 stained glass windows)
    c.fillStyle = '#dcd4c0';
    c.fillRect(96, 36, W - 192, 134);
    c.strokeStyle = INK; c.lineWidth = 4;
    c.strokeRect(96, 36, W - 192, 134);

    // 3 Grand Stained Glass Windows along north sanctuary wall (golden light + subtle dark-violet void filigree at apex!)
    for (const wx of [340, 640, 940]) {
      this._drawStainedGlassWindow(c, wx, 102, 54, 92);
    }

    // Gleaming Bright Cream-Gold Marble Floor
    c.fillStyle = '#eee7d5';
    c.fillRect(96, 168, W - 192, H - 246);
    // Diamond/Grid Marble Inlay
    c.strokeStyle = 'rgba(180, 155, 100, 0.28)'; c.lineWidth = 1.6;
    for (let x = 96; x <= W - 96; x += 64) { c.beginPath(); c.moveTo(x, 168); c.lineTo(x, H - 78); c.stroke(); }
    for (let y = 168; y <= H - 78; y += 64) { c.beginPath(); c.moveTo(96, y); c.lineTo(W - 96, y); c.stroke(); }

    // Royal White-Gold & Crimson Runner Carpet down center aisle
    c.fillStyle = '#f59e0b'; c.fillRect(574, 290, 132, 585);
    c.fillStyle = '#991b1b'; c.fillRect(584, 290, 112, 585);
    c.fillStyle = '#fef3c7'; c.fillRect(592, 290, 6, 585); c.fillRect(682, 290, 6, 585);

    // North Elevated Empty Dais (reserved for future Pope / Nyx / Void Tower!)
    const ds = SANCTUARY_LAYOUT.dais;
    c.fillStyle = '#d6ccb2';
    c.strokeStyle = INK; c.lineWidth = 3;
    c.beginPath(); c.roundRect(ds.x - 16, ds.y, ds.w + 32, ds.h + 18, 12); c.fill(); c.stroke();
    c.fillStyle = '#f5efe0';
    c.beginPath(); c.roundRect(ds.x, ds.y, ds.w, ds.h - 6, 10); c.fill(); c.stroke();
    // Subtle circular rune-emblem inlaid in empty dais center
    c.strokeStyle = '#d97706'; c.lineWidth = 2.4;
    c.beginPath(); c.ellipse(640, ds.y + 68, 72, 32, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(139, 92, 246, 0.35)'; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(640, ds.y + 68, 42, 18, 0, 0, Math.PI * 2); c.stroke();
    // Gold steps at front of dais
    for (let i = 0; i < 3; i++) {
      c.fillStyle = i % 2 === 0 ? '#e7dec8' : '#d8ceb5';
      c.fillRect(520 - i * 12, ds.y + ds.h - 6 + i * 9, 240 + i * 24, 9);
      c.strokeStyle = '#78716c'; c.lineWidth = 1.5;
      c.strokeRect(520 - i * 12, ds.y + ds.h - 6 + i * 9, 240 + i * 24, 9);
    }

    // Thick Interior Stone Side Walls & South Exit Arch
    c.fillStyle = '#475569'; c.strokeStyle = INK; c.lineWidth = 4;
    c.fillRect(72, 36, 26, H - 96); c.strokeRect(72, 36, 26, H - 96);
    c.fillRect(W - 98, 36, 26, H - 96); c.strokeRect(W - 98, 36, 26, H - 96);
    c.fillRect(72, H - 82, 488, 28); c.strokeRect(72, H - 82, 488, 28);
    c.fillRect(720, H - 82, 488, 28); c.strokeRect(720, H - 82, 488, 28);
    // Glowing South Exit Threshold
    c.fillStyle = '#fde68a';
    c.fillRect(560, H - 84, 160, 30);
    c.strokeRect(560, H - 84, 160, 30);

    this._sanctuaryBg = cv;
    return cv;
  },

  /* ---------- 3. STATIC CACHED PLAYER HOUSE INTERIOR (1024 x 720, BY FLOOR STYLE) ---------- */
  invalidateHouseCache() {
    this._houseBgCache = {};
  },

  _getHouseBg(floorStyle) {
    const key = floorStyle || 'wood_warm';
    if (this._houseBgCache[key]) return this._houseBgCache[key];
    const W = HOUSE_LAYOUT.w, H = HOUSE_LAYOUT.h;
    const ox = HOUSE_LAYOUT.originX, oy = HOUSE_LAYOUT.originY;
    const fw = HOUSE_LAYOUT.cols * HOUSE_LAYOUT.tile, fh = HOUSE_LAYOUT.rows * HOUSE_LAYOUT.tile;
    const cv = _makeOffscreen(W, H);
    if (!cv) return null;
    const c = cv.getContext('2d');

    // Outer dark cozy room backdrop
    c.fillStyle = '#14101f';
    c.fillRect(0, 0, W, H);

    // Timber outer frame
    c.fillStyle = '#452b1a';
    c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.roundRect(ox - 24, 48, fw + 48, fh + 144, 14); c.fill(); c.stroke();

    // Stone-and-Wood Upper Interior Wall (y: 66..168)
    c.fillStyle = '#b99c7b';
    c.fillRect(ox, 66, fw, oy - 66);
    // Wood wainscot lower trim + ceiling beam
    c.fillStyle = '#7c4d2b';
    c.fillRect(ox, oy - 24, fw, 24);
    c.fillStyle = '#5c361c';
    c.fillRect(ox, 66, fw, 14);
    // Vertical timber wall beams
    c.fillStyle = '#6b3f20';
    for (let bx = ox; bx <= ox + fw; bx += 192) {
      c.fillRect(bx - 6, 66, 12, oy - 66);
    }
    // 2 Sunlit Arched Windows (centered at cols 3.5..4.5 and 11.5..12.5)
    for (const colStart of [3, 11]) {
      const wx = ox + colStart * 48 + 8, wy = 84, ww = 80, wh = 62;
      c.fillStyle = '#fef08a';
      c.beginPath(); c.roundRect(wx, wy, ww, wh, [18, 18, 4, 4]); c.fill();
      c.fillStyle = '#bae6fd';
      c.beginPath(); c.roundRect(wx + 4, wy + 4, ww - 8, wh - 10, [14, 14, 2, 2]); c.fill();
      // Sky clouds & sunlight highlight inside window
      c.fillStyle = 'rgba(254, 249, 195, 0.72)';
      c.fillRect(wx + 6, wy + 26, ww - 12, 26);
      // Mullion wood crossbars
      c.strokeStyle = '#5c361c'; c.lineWidth = 4;
      c.beginPath(); c.roundRect(wx, wy, ww, wh, [18, 18, 4, 4]); c.stroke();
      c.beginPath();
      c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh);
      c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2);
      c.stroke();
    }

    // ---- FLOOR MATERIAL (Seamless 256x256 PNG Tiles + Procedural Canvas Fallback) ----
    const floorKeyMap = { wood_warm: 'floor_wood', marble_bright: 'floor_marble', carpet_dark: 'floor_carpet' };
    const fKey = floorKeyMap[key] || 'floor_wood';
    const fImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.furnitureSprites) ? SpriteMgr.furnitureSprites[fKey] : null;
    if (fImg && fImg.complete && fImg.naturalWidth > 0) {
      c.save();
      c.beginPath(); c.rect(ox, oy, fw, fh); c.clip();
      const tileDraw = 192; // Exact 4x4 grid cells (48px * 4) for crisp interior scale
      for (let py = oy; py < oy + fh; py += tileDraw) {
        for (let px = ox; px < ox + fw; px += tileDraw) {
          c.drawImage(fImg, px, py, tileDraw, tileDraw);
        }
      }
      if (key === 'carpet_dark') {
        c.strokeStyle = '#ca8a04'; c.lineWidth = 3;
        c.strokeRect(ox + 8, oy + 8, fw - 16, fh - 16);
      }
      c.restore();
    } else if (key === 'marble_bright') {
      c.fillStyle = '#e7e0d0';
      c.fillRect(ox, oy, fw, fh);
      for (let r = 0; r < HOUSE_LAYOUT.rows; r++) {
        for (let col = 0; col < HOUSE_LAYOUT.cols; col++) {
          if ((r + col) % 2 === 0) {
            c.fillStyle = '#f3eee2';
            c.fillRect(ox + col * 48, oy + r * 48, 48, 48);
          }
        }
      }
      c.strokeStyle = 'rgba(180, 155, 100, 0.35)'; c.lineWidth = 1.5;
      for (let x = ox; x <= ox + fw; x += 48) { c.beginPath(); c.moveTo(x, oy); c.lineTo(x, oy + fh); c.stroke(); }
      for (let y = oy; y <= oy + fh; y += 48) { c.beginPath(); c.moveTo(ox, y); c.lineTo(ox + fw, y); c.stroke(); }
    } else if (key === 'carpet_dark') {
      c.fillStyle = '#2d1e42';
      c.fillRect(ox, oy, fw, fh);
      c.strokeStyle = 'rgba(192, 132, 252, 0.16)'; c.lineWidth = 1.4;
      for (let r = 0; r < HOUSE_LAYOUT.rows; r++) {
        for (let col = 0; col < HOUSE_LAYOUT.cols; col++) {
          const cx = ox + col * 48 + 24, cy = oy + r * 48 + 24;
          c.beginPath(); c.moveTo(cx, cy - 14); c.lineTo(cx + 14, cy); c.lineTo(cx, cy + 14); c.lineTo(cx - 14, cy); c.closePath(); c.stroke();
        }
      }
      c.strokeStyle = '#ca8a04'; c.lineWidth = 3;
      c.strokeRect(ox + 8, oy + 8, fw - 16, fh - 16);
    } else {
      // Warm Oak Planks (wood_warm)
      c.fillStyle = '#8b5e3c';
      c.fillRect(ox, oy, fw, fh);
      for (let r = 0; r < HOUSE_LAYOUT.rows * 2; r++) {
        const py = oy + r * 24;
        c.fillStyle = r % 2 === 0 ? '#966642' : '#835736';
        c.fillRect(ox, py, fw, 23);
        c.fillStyle = 'rgba(40, 22, 10, 0.25)';
        c.fillRect(ox, py + 22, fw, 2);
        const off = (r % 3) * 44;
        for (let px = ox + 64 + off; px < ox + fw - 16; px += 128) {
          c.fillRect(px, py, 2, 24);
        }
      }
    }

    // Soft slanted sunlight pools on the floor from the 2 sunlit windows
    c.fillStyle = 'rgba(254, 243, 199, 0.16)';
    for (const colStart of [3, 11]) {
      const wx = ox + colStart * 48 + 8;
      c.beginPath();
      c.moveTo(wx, oy); c.lineTo(wx + 80, oy);
      c.lineTo(wx + 115, oy + 125); c.lineTo(wx + 15, oy + 125);
      c.closePath(); c.fill();
    }

    // Interior border stroke
    c.strokeStyle = INK; c.lineWidth = 4;
    c.strokeRect(ox, oy, fw, fh);

    // South Exit Door Mat
    const ex = HOUSE_LAYOUT.exitDoor.x, ey = oy + fh;
    c.fillStyle = '#991b1b'; c.strokeStyle = INK; c.lineWidth = 2.6;
    c.beginPath(); c.roundRect(ex - 48, ey - 38, 96, 36, 6); c.fill(); c.stroke();
    c.strokeStyle = '#fbbf24'; c.lineWidth = 2;
    c.strokeRect(ex - 42, ey - 32, 84, 24);
    c.fillStyle = '#fef3c7'; c.font = '800 10px Nunito'; c.textAlign = 'center';
    c.fillText('RA THÀNH PHỐ', ex, ey - 16);

    this._houseBgCache[key] = cv;
    return cv;
  },

  /* ---------- STAINED GLASS WINDOW (HOLY GOLD + SUBTLE VOID VIOLET APEX!) ---------- */
  _drawStainedGlassWindow(ctx, cx, cy, w, h) {
    ctx.save();
    ctx.translate(cx, cy);
    // Pointed Gothic arch clip path
    const buildArch = () => {
      ctx.beginPath();
      ctx.moveTo(-w / 2, h / 2);
      ctx.lineTo(-w / 2, -h * 0.12);
      ctx.quadraticCurveTo(-w / 2, -h * 0.48, 0, -h / 2);
      ctx.quadraticCurveTo(w / 2, -h * 0.48, w / 2, -h * 0.12);
      ctx.lineTo(w / 2, h / 2);
      ctx.closePath();
    };
    buildArch();
    ctx.fillStyle = '#fef08a';
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Lower/Middle Radiant Golden Holy Light Panels
    const grd = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    grd.addColorStop(0, '#3b0764');    // Hidden dark-violet void tint at very apex
    grd.addColorStop(0.24, '#6b21a8'); // Subtle violet filigree transition
    grd.addColorStop(0.42, '#f59e0b'); // Radiant holy gold
    grd.addColorStop(0.75, '#fde047');
    grd.addColorStop(1, '#fffbeb');
    ctx.fillStyle = grd;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    // Golden sun rays in center
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath(); ctx.arc(0, h * 0.08, w * 0.28, 0, Math.PI * 2); ctx.fill();

    // Subtle hidden dark-violet void eye motif tucked into the arch apex
    ctx.fillStyle = '#1e0b36';
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, -h * 0.29);
    ctx.quadraticCurveTo(0, -h * 0.42, w * 0.24, -h * 0.29);
    ctx.quadraticCurveTo(0, -h * 0.18, -w * 0.24, -h * 0.29);
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.29, w * 0.06, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();

    // Lead tracery muntins
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2); ctx.lineTo(0, h / 2);
    ctx.moveTo(-w / 2, 0); ctx.lineTo(w / 2, 0);
    ctx.moveTo(-w / 2, h * 0.26); ctx.lineTo(w / 2, h * 0.26);
    ctx.stroke();
    ctx.restore();

    // Outer heavy Gothic stone arch frame
    buildArch();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.restore();
  },

  /* ---------- FLOOR LAYER ENTRY POINT (CALLED FROM Game.renderWorld) ---------- */
  drawFloor(ctx, game, viewRect, time) {
    const zone = game.hubSubZone || 'city';
    if (zone === 'sanctuary') {
      const bg = this._getSanctuaryBg();
      if (bg) ctx.drawImage(bg, 0, 0);
      this._drawSanctuaryAnimatedFloor(ctx, time);
      return;
    }
    if (zone === 'house') {
      const housing = game.getActiveHousingData ? game.getActiveHousingData() : (Account.housing || HousingSys.createDefaultHousing());
      const bg = this._getHouseBg(housing.floorStyle || 'wood_warm');
      if (bg) ctx.drawImage(bg, 0, 0);
      // Draw wall hangings & flat rugs underneath actors
      this._drawHouseRugsAndWallItems(ctx, housing, game, time);
      if (game.decorateMode) this._drawDecorateGrid(ctx, game, housing, time);
      return;
    }

    // Default: Aetheria City (512x512 lazy frustum-culled + viewport-clipped OffscreenCanvas chunks!)
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const CS = 512;
    const maxGx = Math.ceil(CITY_LAYOUT.w / CS) - 1;
    const maxGy = Math.ceil(CITY_LAYOUT.h / CS) - 1;
    const vL = viewRect ? Math.max(0, Math.floor(viewRect.left - 4)) : 0;
    const vT = viewRect ? Math.max(0, Math.floor(viewRect.top - 4)) : 0;
    const vR = viewRect ? Math.min(CITY_LAYOUT.w, Math.ceil(viewRect.right + 4)) : CITY_LAYOUT.w;
    const vB = viewRect ? Math.min(CITY_LAYOUT.h, Math.ceil(viewRect.bottom + 4)) : CITY_LAYOUT.h;
    const gx0 = Math.max(0, Math.floor(vL / CS)), gx1 = Math.min(maxGx, Math.floor(vR / CS));
    const gy0 = Math.max(0, Math.floor(vT / CS)), gy1 = Math.min(maxGy, Math.floor(vB / CS));
    let chunkOk = false;
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const ch = this._getCityChunk(gx, gy);
        if (!ch) continue;
        chunkOk = true;
        const sx = Math.max(0, vL - ch.x);
        const sy = Math.max(0, vT - ch.y);
        const sw = Math.min(ch.w, vR - ch.x) - sx;
        const sh = Math.min(ch.h, vB - ch.y) - sy;
        if (sw > 0 && sh > 0) ctx.drawImage(ch.canvas, sx, sy, sw, sh, ch.x + sx, ch.y + sy, sw, sh);
      }
    }
    if (!chunkOk) {
      const tiles = this._getCityBg();
      if (Array.isArray(tiles)) {
        for (const tl of tiles) {
          if (viewRect && (tl.x + tl.w < viewRect.left - 32 || tl.x > viewRect.right + 32 || tl.y + tl.h < viewRect.top - 32 || tl.y > viewRect.bottom + 32)) continue;
          ctx.drawImage(tl.canvas, Math.round(tl.x), Math.round(tl.y));
        }
      } else if (tiles) {
        ctx.drawImage(tiles, 0, 0);
      }
    }

    // Crisp Pixel-Art Water Shimmer Bars & Stepped Ripples on SE Lake Park Pond (ZERO arc/ellipse!)
    const pd = CITY_LAYOUT.pond;
    if (pd && (!viewRect || (pd.cx + pd.rx >= viewRect.left && pd.cx - pd.rx <= viewRect.right && pd.cy + pd.ry >= viewRect.top && pd.cy - pd.ry <= viewRect.bottom))) {
      for (let i = 0; i < 4; i++) {
        const prog = (time * 0.45 + i * 0.25) % 1;
        const side = i % 2 === 0 ? -175 : 175;
        const rx = Math.round(12 + prog * 36);
        const ry = Math.round(rx * 0.45);
        ctx.globalAlpha = (1 - prog) * 0.55;
        CityPixelKit.drawPixelRing(ctx, pd.cx + side, pd.cy + (i < 2 ? -24 : 36), rx, ry, '#e0f2fe', null, 3);
      }
      ctx.globalAlpha = 1;
    }

    // Pixel-Art Door Threshold Highlight Rings on Ground for House & Sanctuary Gates (viewport-culled!)
    for (const d of CITY_LAYOUT.doors) {
      if (viewRect && (d.x + 52 < viewRect.left || d.x - 52 > viewRect.right || d.y + 32 < viewRect.top || d.y - 32 > viewRect.bottom)) continue;
      const near = game.nearbyInteract && game.nearbyInteract.doorId === d.id;
      const pulse = Math.round(Math.sin(time * 4.5) * 3);
      CityPixelKit.drawPixelRing(
        ctx, d.x, d.y, 38 + pulse, 16 + Math.round(pulse * 0.5),
        near ? '#fde047' : 'rgba(251, 191, 36, 0.70)',
        near ? 'rgba(253, 224, 71, 0.28)' : 'rgba(253, 224, 71, 0.14)',
        3
      );
    }
    ctx.restore();
  },

  _drawSanctuaryAnimatedFloor(ctx, time) {
    // Soft glowing golden aura ring around central Oracle Statue
    const st = SANCTUARY_LAYOUT.oracleStatue;
    const pulse = 1 + Math.sin(time * 2.6) * 0.06;
    ctx.save();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
    ctx.beginPath(); ctx.ellipse(st.x, st.y + 8, 78 * pulse, 36 * pulse, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(st.x, st.y + 8, 60 * pulse, 28 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    // South exit glow
    const ex = SANCTUARY_LAYOUT.exitDoor;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
    ctx.beginPath(); ctx.ellipse(ex.x, ex.y, 50, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  /* ---------- COLLECT Y-SORTED WORLD OBJECTS (BUILDINGS, TREES, PILLARS, VILLAGERS, FURNITURE) ---------- */
  collectRenderables(ctx, game, renderList, viewRect, time) {
    const zone = game.hubSubZone || 'city';
    const inView = (x, y, pad = 260) => x >= viewRect.left - pad && x <= viewRect.right + pad && y >= viewRect.top - pad && y <= viewRect.bottom + pad;

    if (zone === 'sanctuary') {
      // Twin colonnade tall marble pillars
      for (const pl of SANCTUARY_LAYOUT.pillars) {
        renderList.push({ y: pl.y + 16, fn: () => this._drawMarblePillar(ctx, pl.x, pl.y) });
      }
      // Central Oracle Statue / Holy Pedestal
      const st = SANCTUARY_LAYOUT.oracleStatue;
      renderList.push({ y: st.y + 18, fn: () => this._drawOracleStatue(ctx, st.x, st.y, time) });
      return;
    }

    if (zone === 'house') {
      const housing = game.getActiveHousingData ? game.getActiveHousingData() : (Account.housing || HousingSys.createDefaultHousing());
      for (const pl of (housing.placed || [])) {
        const def = FURNITURE_BY_ID[pl.itemId];
        if (!def || def.placement === 'rug' || def.placement === 'wall' || def.placement === 'overhead') continue;
        const cPos = HousingSys.placedCenterWorld(pl);
        const sortY = HOUSE_LAYOUT.originY + (pl.gy + HousingSys.getFootprint(def, pl.rot).h) * HOUSE_LAYOUT.tile - 6;
        const isSel = game.decorateMode && game.decorateTool && game.decorateTool.selectedUid === pl.uid;
        renderList.push({
          y: sortY,
          fn: () => this.drawFurnitureItem(ctx, def, cPos.x, cPos.y, cPos.w, cPos.h, pl.rot, time, pl, isSel)
        });
      }
      return;
    }

    // ---- ZONE: AETHERIA CITY (UNIFIED BOTTOM-Y DEPTH SORTING + ZERO-CLOSURE POOL!) ----
    const pushNode = renderList._pushNode;
    // 1. Buildings (Y-sorted by bottomY; roofs fade to 0.65 when player walks behind them!)
    for (const b of CITY_LAYOUT.buildings) {
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h) + 120)) continue;
      if (pushNode) pushNode(b.sortY, 10, b, game);
      else renderList.push({ y: b.sortY, fn: () => this._drawBuilding(ctx, b, time, game) });
    }

    // 2. Central Plaza Angel Fountain
    const f = CITY_LAYOUT.fountain;
    if (inView(f.x, f.y, 180)) {
      renderList.push({ y: f.sortY || (f.y + 40), fn: () => this._drawFountainSpire(ctx, f.x, f.y, time, game) });
    }

    // 2b. North Sanctuary Outdoor Oracle Statue Monument (Grand Marble Dais!)
    const op = CITY_LAYOUT.oraclePlaza;
    if (op && inView(op.x, op.y, 200)) {
      renderList.push({ y: op.sortY || (op.y + 12), fn: () => this._drawOracleStatue(ctx, op.x, op.y, time, game, op.drawH || 252) });
    }

    // 3. Quest Board & Co-op Board
    if (inView(CITY_LAYOUT.questBoard.x, CITY_LAYOUT.questBoard.y, 140)) {
      const qbNear = game.nearbyInteract && game.nearbyInteract.kind === 'quest_board';
      renderList.push({ y: CITY_LAYOUT.questBoard.y + 12, fn: () => this._drawNoticeBoard(ctx, CITY_LAYOUT.questBoard.x, CITY_LAYOUT.questBoard.y, 'BẢNG ỦY THÁC', '#f59e0b', qbNear, time, 'quest_board') });
    }
    if (inView(CITY_LAYOUT.coopBoard.x, CITY_LAYOUT.coopBoard.y, 140)) {
      const cbNear = game.nearbyInteract && game.nearbyInteract.kind === 'coop_board';
      renderList.push({ y: CITY_LAYOUT.coopBoard.y + 12, fn: () => this._drawNoticeBoard(ctx, CITY_LAYOUT.coopBoard.x, CITY_LAYOUT.coopBoard.y, 'TỔ ĐỘI CO-OP', '#38bdf8', cbNear, time, 'coop_board') });
    }

    // 4. Mailbox by Player House
    const mb = CITY_LAYOUT.mailbox || { x: 1165, y: 2005 };
    if (inView(mb.x, mb.y, 80)) {
      renderList.push({ y: mb.y + 6, fn: () => this._drawMailbox(ctx, mb.x, mb.y) });
    }

    // 5. Low pixel stone fences framing Player House courtyard
    for (const fc of (CITY_LAYOUT.fences || [])) {
      if (inView(fc.x + fc.w / 2, fc.y, 90)) {
        if (pushNode) pushNode(fc.y + 14, 15, fc);
        else renderList.push({ y: fc.y + 14, fn: () => this._drawLowStoneFence(ctx, fc.x, fc.y, fc.w) });
      }
    }

    // 5b. Ceremonial Pixel Banners & Outdoor Tavern/Bakery Wooden Tables
    for (const bn of (CITY_LAYOUT.banners || [])) {
      if (inView(bn.x, bn.y, 90)) {
        if (pushNode) pushNode(bn.y + 8, 16, bn);
        else renderList.push({ y: bn.y + 8, fn: () => this._drawCeremonialBanner(ctx, bn.x, bn.y, bn.col, bn.trim, time) });
      }
    }
    for (const tb of (CITY_LAYOUT.outdoorTables || [])) {
      if (inView(tb.x, tb.y, 80)) {
        if (pushNode) pushNode(tb.y + 8, 17, tb);
        else renderList.push({ y: tb.y + 8, fn: () => this._drawOutdoorTavernTable(ctx, tb.x, tb.y) });
      }
    }

    // 6. Trees (with anti-occlusion fade!), Pixel Street Lamps, Stone Benches & Signposts
    for (const tr of CITY_LAYOUT.trees) {
      if (inView(tr.x, tr.y, 130)) {
        if (pushNode) pushNode(tr.y + 12, 11, tr, game);
        else renderList.push({ y: tr.y + 12, fn: () => this._drawCityTree(ctx, tr.x, tr.y, tr.s, time, game) });
      }
    }
    for (const lm of CITY_LAYOUT.lamps) {
      if (inView(lm.x, lm.y, 100)) {
        if (pushNode) pushNode(lm.y + 8, 12, lm);
        else renderList.push({ y: lm.y + 8, fn: () => this._drawStreetLamp(ctx, lm.x, lm.y, time) });
      }
    }
    for (const bn of CITY_LAYOUT.benches) {
      if (inView(bn.x, bn.y, 80)) {
        if (pushNode) pushNode(bn.y + 6, 13, bn);
        else renderList.push({ y: bn.y + 6, fn: () => this._drawStoneBench(ctx, bn.x, bn.y, bn.vert) });
      }
    }
    for (const sp of CITY_LAYOUT.signposts) {
      if (inView(sp.x, sp.y, 120)) {
        if (pushNode) pushNode(sp.y + 8, 14, sp);
        else renderList.push({ y: sp.y + 8, fn: () => this._drawSignpost(ctx, sp.x, sp.y, sp.lines) });
      }
    }

    // 7. 6 Roaming Villagers (Zero collision, crisp pixel art & casual speech bubbles!)
    for (const v of (game.villagers || [])) {
      if (!inView(v.x, v.y, 90)) continue;
      if (pushNode) pushNode(v.y, 18, v);
      else renderList.push({ y: v.y, fn: () => this._drawVillager(ctx, v, time) });
    }
  },

  /* ---------- FOREGROUND OVERLAY (SUNBEAMS, OVERHEAD CHANDELIERS, DECORATE GHOST, FADE) ---------- */
  drawOverlay(ctx, game, viewRect, time) {
    const zone = game.hubSubZone || 'city';
    if (zone === 'sanctuary') {
      // Diagonal Golden Sunbeams streaming down from high stained glass windows (cached offscreen gradient!)
      if (!this._sunbeamCanvas && typeof document !== 'undefined') {
        const sc = (typeof OffscreenCanvas !== 'undefined')
          ? new OffscreenCanvas(224, 540)
          : Object.assign(document.createElement('canvas'), { width: 224, height: 540 });
        const sg = sc.getContext('2d');
        if (sg) {
          const grd = sg.createLinearGradient(36, 0, 156, 510);
          grd.addColorStop(0, 'rgba(254, 240, 138, 1)');
          grd.addColorStop(0.6, 'rgba(253, 224, 71, 0.62)');
          grd.addColorStop(1, 'rgba(253, 224, 71, 0)');
          sg.fillStyle = grd;
          sg.beginPath();
          sg.moveTo(0, 0); sg.lineTo(72, 0);
          sg.lineTo(221, 540); sg.lineTo(71, 540);
          sg.closePath(); sg.fill();
          this._sunbeamCanvas = sc;
        }
      }
      ctx.save();
      for (const bx of [340, 640, 940]) {
        const pulse = 0.18 + Math.sin(time * 1.4 + bx * 0.01) * 0.05;
        if (this._sunbeamCanvas) {
          ctx.globalAlpha = pulse;
          ctx.drawImage(this._sunbeamCanvas, bx - 36, 110);
        }
      }
      ctx.globalAlpha = 1;
      // Drifting sacred dust motes
      for (let i = 0; i < 18; i++) {
        const mx = 220 + ((i * 197 + Math.sin(time * 0.5 + i) * 35) % 840);
        const my = 180 + ((i * 131 + time * 14) % 620);
        ctx.fillStyle = `rgba(254, 243, 199, ${0.35 + Math.sin(time * 2.5 + i) * 0.25})`;
        ctx.beginPath(); ctx.arc(mx, my, 2.2 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (zone === 'house') {
      const housing = game.getActiveHousingData ? game.getActiveHousingData() : (Account.housing || HousingSys.createDefaultHousing());
      // Overhead chandeliers rendered cleanly above characters!
      for (const pl of (housing.placed || [])) {
        const def = FURNITURE_BY_ID[pl.itemId];
        if (!def || def.placement !== 'overhead') continue;
        const cPos = HousingSys.placedCenterWorld(pl);
        const isSel = game.decorateMode && game.decorateTool && game.decorateTool.selectedUid === pl.uid;
        this.drawFurnitureItem(ctx, def, cPos.x, cPos.y, cPos.w, cPos.h, pl.rot, time, pl, isSel);
      }
      // Decorate Mode Hover Ghost Preview
      if (game.decorateMode && game.decorateTool) {
        this._drawDecorateGhost(ctx, game, housing, time);
      }
    }
  },

  /* ==================== BUILDING ARTWORK (CRISP FRONT-FACING 2D JRPG PIXEL-ART SPRITES + ANTI-OCCLUSION) ==================== */
  _drawBuilding(ctx, b, time, game = null) {
    const { x, y, w, h } = b;
    const cx = Math.round(x + w / 2);
    const baseY = Math.round(y + h);

    // Front-facing crisp pixel-art South Gate Watchtower (pre-rendered offscreen sprite — zero isometric art!)
    if (b.kind === 'watchtower') {
      const kit = CityPixelKit.get();
      const wt = kit && kit.watchtower;
      if (wt) {
        const drawW = Math.round(w * 1.02);
        const drawH = Math.round(drawW * (wt.height / Math.max(1, wt.width)));
        const dx = Math.round(cx - drawW / 2);
        const dy = Math.round(baseY - drawH);
        const fade = this._shouldFadeForPlayer(game, dx, dy, dx + drawW, baseY - 12, b.sortY);
        ctx.save();
        CityPixelKit.drawPixelShadow(ctx, cx, baseY - 2, Math.round(drawW * 0.44), 15, 0.30, 3);
        if (fade) ctx.globalAlpha = 0.65;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(wt, dx, dy, drawW, drawH);
        ctx.restore();
        return;
      }
    }

    const keyMap = {
      cathedral: 'cathedral_facade',
      library: 'eldrin_library',
      forge: 'borin_forge',
      furniture_shop: 'furniture_stall',
      player_house: 'player_house',
      cottage: 'cottage',
      guild_hall: 'guild_hall',
      tavern: 'tavern',
      bakery: 'bakery',
      townhouse_blue: 'townhouse_blue',
      townhouse_stone: 'townhouse_stone',
      manor_green: 'manor_green'
    };
    const bKey = keyMap[b.kind];
    const bImg = (bKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites[bKey] : null;
    if (bImg && bImg.complete && bImg.naturalWidth > 0) {
      const cMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.cityMeta) ? SpriteMgr.cityMeta[bKey] : null;
      const aspect = (cMeta && cMeta.aspectRatio) || (bImg.naturalWidth / Math.max(1, bImg.naturalHeight));
      const drawW = b.kind === 'cathedral' ? Math.round(w * 0.86) : Math.round(w * 1.02);
      const drawH = Math.round(drawW / aspect);
      const dx = Math.round(cx - drawW / 2);
      const dy = Math.round(baseY - drawH);
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(bImg) : bImg;
      const fade = this._shouldFadeForPlayer(game, dx + 10, dy, dx + drawW - 10, baseY - 12, b.sortY);

      ctx.save();
      if (b.kind !== 'cathedral') {
        // Crisp stepped pixel-art ground shadow beneath non-cathedral buildings
        CityPixelKit.drawPixelShadow(ctx, cx, baseY - 2, Math.round(drawW * 0.45), 18, 0.30, 3);
      } else {
        // Flush pixel stone contact plinth under both wings + bottom stairs so cathedral never appears floating
        const wingStepLift = Math.max(9, Math.round(drawH * 0.052));
        const wingW = Math.round(drawW * 0.25);
        const stairW = Math.round(drawW * 0.34);
        ctx.fillStyle = '#475569';
        ctx.fillRect(Math.round(dx + drawW * 0.02), Math.round(baseY - wingStepLift), wingW, 4);
        ctx.fillRect(Math.round(dx + drawW * 0.73), Math.round(baseY - wingStepLift), wingW, 4);
        ctx.fillStyle = '#334155';
        ctx.fillRect(Math.round(cx - stairW * 0.5), Math.round(baseY - 2), stairW, 3);
      }

      if (fade) ctx.globalAlpha = 0.65;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fastImg, dx, dy, drawW, drawH);

      // Subtle living pixel-art accents & crisp pixel-bordered landmark signs (ZERO arc/ellipse/shadowBlur!)
      if (b.kind === 'cathedral') {
        const stairBaseW = Math.round(drawW * 0.32);
        ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
        ctx.fillRect(Math.round(cx - stairBaseW * 0.5), Math.round(baseY - 1), stairBaseW, 2);
      } else if (b.kind === 'forge') {
        // Crisp 4x4 rising pixel forge embers!
        for (let e = 0; e < 5; e++) {
          const ep = (time * 1.15 + e * 0.20) % 1;
          const ex = Math.round(cx + 46 + Math.sin(time * 6 + e * 2.4) * 14);
          const ey = Math.round(baseY - drawH * 0.32 - ep * 42);
          ctx.fillStyle = e % 2 === 0 ? '#fde047' : '#fb923c';
          ctx.fillRect(ex, ey, 4, 4);
        }
        this._drawBuildingSign(ctx, cx, dy - 12, '⚒️ LÒ RÈN BORIN', '#fdba74');
      } else if (b.kind === 'library') {
        this._drawBuildingSign(ctx, cx, dy - 12, '📖 THƯ VIỆN ELDRIN', '#93c5fd');
      } else if (b.kind === 'furniture_shop') {
        this._drawBuildingSign(ctx, cx, dy - 12, '🛋️ TIỆM NỘI THẤT', '#fde047');
      } else if (b.kind === 'bakery') {
        this._drawBuildingSign(ctx, cx, dy - 12, '🥖 TIỆM BÁNH MÌ & CHỢ', '#fed7aa');
      } else if (b.kind === 'tavern') {
        this._drawBuildingSign(ctx, cx, dy - 12, '🍺 QUÁN TRỌ MẠO HIỂM', '#fbbf24');
      } else if (b.kind === 'guild_hall') {
        this._drawBuildingSign(ctx, cx, dy - 12, '⚔️ HỘI MẠO HIỂM GIẢ', '#38bdf8');
      } else if (b.kind === 'player_house') {
        this._drawBuildingSign(ctx, cx, dy - 12, '🏠 PHÒNG RIÊNG', '#fde047');
      }
      ctx.restore();
      return;
    }

    ctx.save();
    this._ink(ctx, 3);

    if (b.kind === 'cathedral') {
      const { x, y, w, h } = b;
      const cx = x + w / 2;
      // Ground shadow
      ctx.fillStyle = 'rgba(15, 10, 28, 0.32)';
      ctx.fillRect(x - 14, y + h - 8, w + 28, 22);
      // Main Marble Facade Body
      ctx.fillStyle = '#ebe5d6';
      ctx.fillRect(x + 28, y + 70, w - 56, h - 70);
      ctx.strokeRect(x + 28, y + 70, w - 56, h - 70);
      // Flanking Twin Gothic Bell Towers
      for (const tx of [x, x + w - 122]) {
        ctx.fillStyle = '#ddd4be';
        ctx.fillRect(tx, y + 36, 122, h - 36); ctx.strokeRect(tx, y + 36, 122, h - 36);
        // Tall pointed slate-blue Gothic spire
        ctx.fillStyle = '#1e3a5f';
        ctx.beginPath(); ctx.moveTo(tx - 10, y + 40); ctx.lineTo(tx + 61, y - 82); ctx.lineTo(tx + 132, y + 40); ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Gold finial cross
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(tx + 61, y - 82); ctx.lineTo(tx + 61, y - 106); ctx.moveTo(tx + 52, y - 96); ctx.lineTo(tx + 70, y - 96); ctx.stroke();
        this._ink(ctx, 3);
      }
      // Central Grand Gable Roof
      ctx.fillStyle = '#25426b';
      ctx.beginPath(); ctx.moveTo(x + 115, y + 86); ctx.lineTo(cx, y - 34); ctx.lineTo(x + w - 115, y + 86); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Gold Gable Trim
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + 124, y + 84); ctx.lineTo(cx, y - 24); ctx.lineTo(x + w - 124, y + 84); ctx.stroke();
      this._ink(ctx, 3);

      // 3 Grand Stained-Glass Windows (holy golden light + subtle void violet arch apex!)
      this._drawStainedGlassWindow(ctx, x + 225, y + 205, 58, 108);
      this._drawStainedGlassWindow(ctx, cx, y + 148, 80, 124);
      this._drawStainedGlassWindow(ctx, x + w - 225, y + 205, 58, 108);

      // Tall Fluted Marble Columns
      for (const px of [x + 142, x + 305, x + w - 305, x + w - 142]) {
        ctx.fillStyle = '#f5f0e2';
        ctx.fillRect(px - 14, y + 96, 28, h - 96); ctx.strokeRect(px - 14, y + 96, 28, h - 96);
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(px - 18, y + 92, 36, 12); ctx.strokeRect(px - 18, y + 92, 36, 12);
        ctx.fillRect(px - 18, y + h - 14, 36, 14); ctx.strokeRect(px - 18, y + h - 14, 36, 14);
      }

      // Fluttering White-Gold Church Banners
      for (const bx of [x + 61, x + 345, x + w - 345, x + w - 61]) {
        const sway = Math.sin(time * 3.2 + bx * 0.02) * 5;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(bx - 16, y + 115); ctx.lineTo(bx + 16, y + 115);
        ctx.lineTo(bx + 16 + sway, y + 235); ctx.lineTo(bx + sway, y + 258); ctx.lineTo(bx - 16 + sway, y + 235);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx - 4 + sway * 0.4, y + 135, 8, 78);
        ctx.fillRect(bx - 10 + sway * 0.4, y + 155, 20, 7);
      }

      // Central Glowing Light Archway into Sanctuary
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx - 56, y + h); ctx.lineTo(cx - 56, y + h - 92);
      ctx.arc(cx, y + h - 92, 56, Math.PI, 0);
      ctx.lineTo(cx + 56, y + h); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.65 + Math.sin(time * 3.5) * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx - 40, y + h); ctx.lineTo(cx - 40, y + h - 86);
      ctx.arc(cx, y + h - 86, 40, Math.PI, 0);
      ctx.lineTo(cx + 40, y + h); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
      return;
    }

    if (b.kind === 'library') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.28)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 18);
      // Cream stone wall & timber framing
      ctx.fillStyle = '#e2d7c3'; ctx.fillRect(x + 12, y + 72, w - 24, h - 72); ctx.strokeRect(x + 12, y + 72, w - 24, h - 72);
      // Royal indigo slate roof
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 86); ctx.lineTo(x + 28, y + 8); ctx.lineTo(x + w - 28, y + 8); ctx.lineTo(x + w + 10, y + 86); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(x + 28, y + 18, w - 56, 16);
      // Porch bookshelves & map table
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 24, y + h - 66, 48, 58); ctx.strokeRect(x + 24, y + h - 66, 48, 58);
      ctx.fillRect(x + w - 72, y + h - 66, 48, 58); ctx.strokeRect(x + w - 72, y + h - 66, 48, 58);
      for (const sx of [x + 28, x + w - 68]) {
        for (let r = 0; r < 3; r++) {
          ctx.fillStyle = r === 0 ? '#ef4444' : r === 1 ? '#38bdf8' : '#fbbf24';
          ctx.fillRect(sx, y + h - 58 + r * 16, 40, 10);
        }
      }
      // Arched wooden door + book crest
      ctx.fillStyle = '#5c361c';
      ctx.beginPath(); ctx.roundRect(x + w / 2 - 26, y + h - 68, 52, 68, [22, 22, 0, 0]); ctx.fill(); ctx.stroke();
      this._drawBuildingSign(ctx, x + w / 2, y + 92, '📖 THƯ VIỆN ELDRIN', '#93c5fd');
      ctx.restore();
      return;
    }

    if (b.kind === 'forge') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.30)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 18);
      // Stone forge wall + tall chimney
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 14, y + 66, w - 28, h - 66); ctx.strokeRect(x + 14, y + 66, w - 28, h - 66);
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + w - 74, y - 26, 46, 100); ctx.strokeRect(x + w - 74, y - 26, 46, 100);
      // Chimney smoke puffs
      for (let s = 0; s < 3; s++) {
        const sp = (time * 0.7 + s * 0.33) % 1;
        ctx.fillStyle = `rgba(203, 213, 225, ${(1 - sp) * 0.45})`;
        ctx.beginPath(); ctx.arc(x + w - 50 + Math.sin(time * 2 + s) * 8, y - 34 - sp * 42, 10 + sp * 10, 0, Math.PI * 2); ctx.fill();
      }
      // Open timber awning roof
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 84); ctx.lineTo(x + 22, y + 18); ctx.lineTo(x + w - 22, y + 18); ctx.lineTo(x + w + 10, y + 84); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Glowing open furnace hearth + embers
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.roundRect(x + w - 110, y + h - 78, 72, 68, [26, 26, 4, 4]); ctx.fill(); ctx.stroke();
      const flick = Math.sin(time * 14) * 3;
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(x + w - 74, y + h - 32, 22 + flick * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(x + w - 74, y + h - 28, 12 - flick * 0.4, 0, Math.PI * 2); ctx.fill();
      // Rising ember sparks
      for (let e = 0; e < 4; e++) {
        const ep = (time * 1.3 + e * 0.25) % 1;
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(x + w - 74 + Math.sin(time * 8 + e * 3) * 14, y + h - 35 - ep * 38, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      // Weapon display rack & iron anvil under porch
      ctx.fillStyle = '#78350f'; ctx.fillRect(x + 34, y + h - 60, 74, 48); ctx.strokeRect(x + 34, y + h - 60, 74, 48);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x + 48, y + h - 54, 7, 36); ctx.fillRect(x + 68, y + h - 54, 7, 36); ctx.fillRect(x + 88, y + h - 54, 7, 36);
      this._drawBuildingSign(ctx, x + w / 2, y + 92, '⚒️ LÒ RÈN BORIN', '#fdba74');
      ctx.restore();
      return;
    }

    if (b.kind === 'furniture_shop') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.26)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 18);
      // Warm timber booth body
      ctx.fillStyle = '#b47b4a'; ctx.fillRect(x + 12, y + 60, w - 24, h - 60); ctx.strokeRect(x + 12, y + 60, w - 24, h - 60);
      // Striped festival shop awning
      const stripes = 7, sw = (w + 16) / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fef3c7';
        ctx.fillRect(x - 8 + i * sw, y + 18, sw, 52);
        ctx.strokeRect(x - 8 + i * sw, y + 18, sw, 52);
      }
      // Display counter with sample rug, mini table, candle & chair
      ctx.fillStyle = '#991b1b'; ctx.fillRect(x + 28, y + h - 46, 56, 36); ctx.strokeRect(x + 28, y + h - 46, 56, 36);
      ctx.fillStyle = '#78350f'; ctx.fillRect(x + 104, y + h - 46, 68, 36); ctx.strokeRect(x + 104, y + h - 46, 68, 36);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 134, y + h - 60, 8, 16);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(x + 138, y + h - 63, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(x + 218, y + h - 40, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#92400e'; ctx.fillRect(x + 208, y + h - 30, 20, 20); ctx.strokeRect(x + 208, y + h - 30, 20, 20);
      this._drawBuildingSign(ctx, x + w / 2, y + 82, '🛋️ TIỆM NỘI THẤT', '#fde047');
      ctx.restore();
      return;
    }

    if (b.kind === 'player_house') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.30)'; ctx.fillRect(x - 10, y + h - 8, w + 20, 20);
      // Warm cream plaster & oak timber manor cottage
      ctx.fillStyle = '#f5ead6'; ctx.fillRect(x + 14, y + 82, w - 28, h - 82); ctx.strokeRect(x + 14, y + 82, w - 28, h - 82);
      // Timber beams
      ctx.fillStyle = '#7c4d2b';
      ctx.fillRect(x + 14, y + 82, 12, h - 82); ctx.fillRect(x + w - 26, y + 82, 12, h - 82);
      ctx.fillRect(x + 14, y + h - 22, w - 28, 14);
      // Chimney
      ctx.fillStyle = '#78716c'; ctx.fillRect(x + w - 64, y - 4, 34, 68); ctx.strokeRect(x + w - 64, y - 4, 34, 68);
      // Pitched Slate-Burgundy Hero Roof
      ctx.fillStyle = '#9f1239';
      ctx.beginPath(); ctx.moveTo(x - 14, y + 96); ctx.lineTo(x + w / 2, y - 4); ctx.lineTo(x + w + 14, y + 96); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath(); ctx.moveTo(x + 6, y + 86); ctx.lineTo(x + w / 2, y + 10); ctx.lineTo(x + w - 6, y + 86); ctx.closePath();
      ctx.fill();
      // Warm glowing side windows
      for (const wx of [x + 42, x + w - 92]) {
        ctx.fillStyle = '#fef08a'; ctx.fillRect(wx, y + 124, 50, 44); ctx.strokeRect(wx, y + 124, 50, 44);
        ctx.strokeStyle = '#7c4d2b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(wx + 25, y + 124); ctx.lineTo(wx + 25, y + 168); ctx.moveTo(wx, y + 146); ctx.lineTo(wx + 50, y + 146); ctx.stroke();
        this._ink(ctx, 3);
      }
      // Prominent Arched Front Door with Gold Handle
      ctx.fillStyle = '#6b3f20';
      ctx.beginPath(); ctx.roundRect(x + w / 2 - 28, y + h - 74, 56, 74, [24, 24, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(x + w / 2 + 15, y + h - 34, 4.5, 0, Math.PI * 2); ctx.fill();
      // Hanging Sign: "PHÒNG RIÊNG"
      this._drawBuildingSign(ctx, x + w / 2, y + 106, '🏠 PHÒNG RIÊNG', '#fde047');
      ctx.restore();
      return;
    }

    if (b.kind === 'guild_hall') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.28)'; ctx.fillRect(x - 10, y + h - 10, w + 20, 20);
      // Stone lower story + half-timbered upper guild hall
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 14, y + h - 100, w - 28, 100); ctx.strokeRect(x + 14, y + h - 100, w - 28, 100);
      ctx.fillStyle = '#f5e8cc'; ctx.fillRect(x + 10, y + 100, w - 20, h - 196); ctx.strokeRect(x + 10, y + 100, w - 20, h - 196);
      // Slate-blue grand peaked roof
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath(); ctx.moveTo(x - 12, y + 108); ctx.lineTo(x + w / 2, y + 10); ctx.lineTo(x + w + 12, y + 108); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Twin guild banners & crossed-swords crest
      for (const bx of [x + w / 2 - 58, x + w / 2 + 34]) {
        ctx.fillStyle = '#2563eb'; ctx.fillRect(bx, y + 120, 24, 58); ctx.strokeRect(bx, y + 120, 24, 58);
      }
      ctx.fillStyle = '#6b3f20'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 34, y + h - 78, 68, 78, [22, 22, 0, 0]); ctx.fill(); ctx.stroke();
      this._drawBuildingSign(ctx, x + w / 2, y + 96, '⚔️ HỘI MẠO HIỂM GIẢ', '#38bdf8');
      ctx.restore();
      return;
    }

    if (b.kind === 'tavern') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.28)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 18);
      ctx.fillStyle = '#f3e3c3'; ctx.fillRect(x + 12, y + 84, w - 24, h - 84); ctx.strokeRect(x + 12, y + 84, w - 24, h - 84);
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 94); ctx.lineTo(x + w / 2, y + 12); ctx.lineTo(x + w + 10, y + 94); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Stone chimney & ale barrels
      ctx.fillStyle = '#64748b'; ctx.fillRect(x + w - 58, y + 16, 30, 64); ctx.strokeRect(x + w - 58, y + 16, 30, 64);
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(x + w - 42, y + h - 38, 28, 34, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 34, y + 126, 46, 40); ctx.strokeRect(x + 34, y + 126, 46, 40);
      ctx.fillRect(x + w - 80, y + 126, 46, 40); ctx.strokeRect(x + w - 80, y + 126, 46, 40);
      ctx.fillStyle = '#5c361c'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 26, y + h - 68, 52, 68, [16, 16, 0, 0]); ctx.fill(); ctx.stroke();
      this._drawBuildingSign(ctx, x + w / 2, y + 84, '🍺 QUÁN TRỌ MẠO HIỂM', '#fbbf24');
      ctx.restore();
      return;
    }

    if (b.kind === 'bakery') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.25)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 16);
      ctx.fillStyle = '#f5ebd6'; ctx.fillRect(x + 12, y + 72, w - 24, h - 72); ctx.strokeRect(x + 12, y + 72, w - 24, h - 72);
      ctx.fillStyle = '#c2410c';
      ctx.beginPath(); ctx.moveTo(x - 8, y + 82); ctx.lineTo(x + w / 2, y + 10); ctx.lineTo(x + w + 8, y + 82); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Brick bread oven chimney on right & striped awning
      ctx.fillStyle = '#b91c1c'; ctx.fillRect(x + w - 46, y + 26, 28, h - 30); ctx.strokeRect(x + w - 46, y + 26, 28, h - 30);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fef3c7' : '#d97706';
        ctx.fillRect(x + 18 + i * 26, y + 102, 26, 24); ctx.strokeRect(x + 18 + i * 26, y + 102, 26, 24);
      }
      this._drawBuildingSign(ctx, x + w / 2, y + 72, '🥖 TIỆM BÁNH MÌ', '#fed7aa');
      ctx.restore();
      return;
    }

    if (b.kind === 'townhouse_blue') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.25)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 16);
      ctx.fillStyle = '#efe2c6'; ctx.fillRect(x + 14, y + 76, w - 28, h - 76); ctx.strokeRect(x + 14, y + 76, w - 28, h - 76);
      // 2-story timber trim
      ctx.fillStyle = '#5c361c'; ctx.fillRect(x + 12, y + h / 2 + 12, w - 24, 10); ctx.strokeRect(x + 12, y + h / 2 + 12, w - 24, 10);
      ctx.fillStyle = '#1e40af';
      ctx.beginPath(); ctx.moveTo(x - 8, y + 86); ctx.lineTo(x + w / 2, y + 8); ctx.lineTo(x + w + 8, y + 86); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 34, y + 104, 34, 32); ctx.strokeRect(x + 34, y + 104, 34, 32);
      ctx.fillRect(x + w - 68, y + 104, 34, 32); ctx.strokeRect(x + w - 68, y + 104, 34, 32);
      ctx.fillStyle = '#6b3f20'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 20, y + h - 58, 40, 58, [14, 14, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.kind === 'townhouse_stone') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.26)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 16);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 14, y + 76, w - 28, h - 76); ctx.strokeRect(x + 14, y + 76, w - 28, h - 76);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(x - 8, y + 86); ctx.lineTo(x + w / 2, y + 10); ctx.lineTo(x + w + 8, y + 86); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(x + 34, y + 106, 32, 34); ctx.strokeRect(x + 34, y + 106, 32, 34);
      ctx.fillRect(x + w - 66, y + 106, 32, 34); ctx.strokeRect(x + w - 66, y + 106, 32, 34);
      ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 26, y + h - 64, 52, 64, [24, 24, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 19, y + h - 56, 38, 56, [18, 18, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.kind === 'manor_green') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.25)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 16);
      ctx.fillStyle = '#f5ead6'; ctx.fillRect(x + 12, y + 70, w - 24, h - 70); ctx.strokeRect(x + 12, y + 70, w - 24, h - 70);
      ctx.fillStyle = '#3f6212';
      ctx.beginPath(); ctx.moveTo(x - 10, y + 80); ctx.lineTo(x + w / 2, y + 8); ctx.lineTo(x + w + 10, y + 80); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Vine accent & green porch
      ctx.fillStyle = '#4d7c0f'; ctx.fillRect(x + 16, y + 82, 16, 70);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(x + 42, y + 104, 34, 32); ctx.strokeRect(x + 42, y + 104, 34, 32);
      ctx.fillRect(x + w - 76, y + 104, 34, 32); ctx.strokeRect(x + w - 76, y + 104, 34, 32);
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 22, y + h - 56, 44, 56, [14, 14, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    if (b.kind === 'watchtower') {
      const { x, y, w, h } = b;
      ctx.fillStyle = 'rgba(15, 10, 28, 0.28)'; ctx.fillRect(x - 6, y + h - 8, w + 12, 16);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x + 18, y + 92, w - 36, h - 92); ctx.strokeRect(x + 18, y + 92, w - 36, h - 92);
      // Wooden watch deck
      ctx.fillStyle = '#7c4d2b'; ctx.fillRect(x + 10, y + 72, w - 20, 26); ctx.strokeRect(x + 10, y + 72, w - 20, 26);
      // Pointed teal spire & pennant flag
      ctx.fillStyle = '#0f766e';
      ctx.beginPath(); ctx.moveTo(x + 4, y + 74); ctx.lineTo(x + w / 2, y + 14); ctx.lineTo(x + w - 4, y + 74); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(x + w / 2, y + 2, 24, 11); ctx.strokeRect(x + w / 2, y + 2, 24, 11);
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 14, y + h - 46, 28, 46, [12, 12, 0, 0]); ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }

    // Neighbor Cottage fallback
    ctx.fillStyle = 'rgba(15, 10, 28, 0.25)'; ctx.fillRect(x - 8, y + h - 8, w + 16, 16);
    ctx.fillStyle = '#e8dec8'; ctx.fillRect(x + 12, y + 66, w - 24, h - 66); ctx.strokeRect(x + 12, y + 66, w - 24, h - 66);
    ctx.fillStyle = b.roofColor || '#7c2d12';
    ctx.beginPath(); ctx.moveTo(x - 10, y + 78); ctx.lineTo(x + w / 2, y + 4); ctx.lineTo(x + w + 10, y + 78); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x + 32, y + 102, 36, 34); ctx.strokeRect(x + 32, y + 102, 36, 34);
    ctx.fillRect(x + w - 68, y + 102, 36, 34); ctx.strokeRect(x + w - 68, y + 102, 36, 34);
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.roundRect(x + w / 2 - 20, y + h - 58, 40, 58, [16, 16, 0, 0]); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  _drawBuildingSign(ctx, cx, cy, text, col = '#fde047') {
    CityPixelKit.drawPixelSign(ctx, cx, cy, text, col);
  },

  /* ==================== PIXEL-ART CITY PROPS & SANCTUARY OBJECTS (ZERO ARC/ELLIPSE/GRADIENT) ==================== */
  _drawFountainSpire(ctx, x, y, time, game = null) {
    const rx = Math.round(x), ry = Math.round(y);
    const fImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites.city_fountain : null;
    if (fImg && fImg.complete && fImg.naturalWidth > 0) {
      const cMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.cityMeta) ? SpriteMgr.cityMeta.city_fountain : null;
      const asp = (cMeta && cMeta.aspectRatio) || (fImg.naturalWidth / Math.max(1, fImg.naturalHeight));
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(fImg) : fImg;
      const drawW = (CITY_LAYOUT.fountain && CITY_LAYOUT.fountain.drawW) || 240;
      const drawH = Math.round(drawW / asp);
      const dx = Math.round(rx - drawW / 2);
      const dy = Math.round(ry - drawH + 64);
      const sortY = (CITY_LAYOUT.fountain && CITY_LAYOUT.fountain.sortY) || (ry + 56);
      const fade = this._shouldFadeForPlayer(game, dx + 14, dy, dx + drawW - 14, dy + drawH - 60, sortY);

      ctx.save();
      CityPixelKit.drawPixelShadow(ctx, rx, ry + 56, Math.round(drawW * 0.44), 24, 0.30, 3);
      if (fade) ctx.globalAlpha = 0.65;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fastImg, dx, dy, drawW, drawH);

      // Crisp pixel-art water droplets & stepped-pixel ripples on basin surface (ZERO arc/ellipse!)
      for (let i = 0; i < 6; i++) {
        const phase = (time * 2.2 + i * 0.37) % 1;
        const sx = Math.round(rx - 52 + (i % 3) * 52 + (i >= 3 ? 12 : -12));
        const sy = Math.round(ry + 12 + (i >= 3 ? 14 : -4) - Math.sin(phase * Math.PI) * 8);
        ctx.fillStyle = phase < 0.5 ? '#ffffff' : '#bae6fd';
        ctx.fillRect(sx, sy, 4, 4);
      }
      ctx.restore();
      return;
    }

    // Pixel-art fallback fountain (only before PNG loads)
    ctx.save();
    CityPixelKit.drawPixelShadow(ctx, rx, ry + 48, 84, 28, 0.30, 3);
    CityPixelKit.fillPixelOval(ctx, rx, ry + 26, 80, 42, PIXEL_INK, 4);
    CityPixelKit.fillPixelOval(ctx, rx, ry + 24, 74, 36, '#cbd5e1', 4);
    CityPixelKit.fillPixelOval(ctx, rx, ry + 22, 62, 28, '#0284c7', 4);
    CityPixelKit.fillPixelOval(ctx, rx, ry + 20, 50, 22, '#38bdf8', 4);
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 16, ry - 48, 32, 64);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(rx - 12, ry - 44, 24, 56);
    ctx.fillStyle = '#fde047'; ctx.fillRect(rx - 8, ry - 60, 16, 12);
    ctx.restore();
  },

  _drawNoticeBoard(ctx, x, y, title, accent, inRange, time, propKey = null) {
    const rx = Math.round(x), ry = Math.round(y);
    ctx.save();
    if (inRange) {
      CityPixelKit.drawPixelRing(ctx, rx, ry + 14, 54, 18, '#fde047', 'rgba(253, 224, 71, 0.22)', 3);
    }
    const pImg = (propKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites[propKey] : null;
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(pImg) : pImg;
      const pMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propMeta) ? SpriteMgr.propMeta[propKey] : null;
      const aspect = (pMeta && pMeta.aspectRatio) || (pImg.naturalWidth / Math.max(1, pImg.naturalHeight));
      const drawH = 110;
      const drawW = Math.round(drawH * aspect);
      CityPixelKit.drawPixelShadow(ctx, rx, ry + 14, Math.round(drawW * 0.42), 12, 0.30, 3);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fastImg, Math.round(rx - drawW / 2), Math.round(ry - drawH + 18), drawW, drawH);
      const bob = Math.round(Math.sin(time * 3) * 2);
      CityPixelKit.drawPixelSign(ctx, rx, ry - drawH - 2 + bob, title, accent);
      ctx.restore();
      return;
    }

    CityPixelKit.drawPixelShadow(ctx, rx, ry + 14, 44, 12, 0.30, 3);
    ctx.fillStyle = PIXEL_INK;
    ctx.fillRect(rx - 36, ry - 28, 12, 46); ctx.fillRect(rx + 24, ry - 28, 12, 46);
    ctx.fillRect(rx - 45, ry - 66, 90, 54);
    ctx.fillStyle = '#5c361c';
    ctx.fillRect(rx - 33, ry - 25, 6, 40); ctx.fillRect(rx + 27, ry - 25, 6, 40);
    ctx.fillStyle = '#92400e'; ctx.fillRect(rx - 42, ry - 63, 84, 48);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(rx - 33, ry - 54, 18, 24); ctx.fillRect(rx - 9, ry - 51, 21, 27); ctx.fillRect(rx + 18, ry - 54, 15, 21);
    CityPixelKit.drawPixelSign(ctx, rx, ry - 80 + Math.round(Math.sin(time * 3) * 2), title, accent);
    ctx.restore();
  },

  _drawMailbox(ctx, x, y) {
    const kit = CityPixelKit.get();
    if (kit && kit.mailbox) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(kit.mailbox, Math.round(x - kit.mailbox.width / 2), Math.round(y - kit.mailbox.height + 6));
      ctx.restore();
    }
  },

  _drawLowStoneFence(ctx, x, y, w) {
    const rx = Math.round(x), ry = Math.round(y), rw = Math.round(w);
    const spr = CityPixelKit.getLowFence(rw);
    if (spr) {
      ctx.drawImage(spr.canvas, rx - spr.ox, ry - spr.oy);
      return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    CityPixelKit.drawPixelShadow(ctx, rx + rw / 2, ry + 18, Math.round(rw * 0.50), 6, 0.25, 3);
    // Horizontal pixel stone wall rail
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx, ry, rw, 18);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(rx + 3, ry + 3, rw - 6, 12);
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(rx + 3, ry + 3, rw - 6, 3);
    ctx.fillStyle = '#64748b';
    for (let bx = rx + 21; bx < rx + rw - 12; bx += 21) ctx.fillRect(bx, ry + 3, 3, 12);
    // Left & right chunky pixel stone end-pillars
    for (const px of [rx - 3, rx + rw - 12]) {
      ctx.fillStyle = PIXEL_INK; ctx.fillRect(px, ry - 6, 15, 27);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(px + 3, ry - 3, 9, 21);
      ctx.fillStyle = '#f1f5f9'; ctx.fillRect(px + 3, ry - 3, 9, 3);
    }
    ctx.restore();
  },

  _drawCeremonialBanner(ctx, x, y, col = '#fef08a', trim = '#f59e0b', time = 0) {
    const kit = CityPixelKit.get();
    const isBlue = col === '#38bdf8';
    const pair = kit ? (isBlue ? kit.bannerBlue : kit.bannerGold) : null;
    if (pair) {
      const frame = pair[Math.floor(time * 2.5 + x * 0.01) & 1];
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame, Math.round(x - frame.width / 2), Math.round(y - frame.height + 6));
      ctx.restore();
    }
  },

  _drawOutdoorTavernTable(ctx, x, y) {
    const kit = CityPixelKit.get();
    if (kit && kit.outdoorTable) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(kit.outdoorTable, Math.round(x - kit.outdoorTable.width / 2), Math.round(y - kit.outdoorTable.height + 12));
      ctx.restore();
    }
  },

  _drawCityTree(ctx, x, y, s = 1, time = 0, game = null) {
    const rx = Math.round(x), ry = Math.round(y);
    const tImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.tree : null;
    if (tImg && tImg.complete && tImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(tImg) : tImg;
      const tMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propMeta) ? SpriteMgr.propMeta.tree : null;
      const aspect = (tMeta && tMeta.aspectRatio) || (tImg.naturalWidth / Math.max(1, tImg.naturalHeight));
      const drawH = Math.round(124 * s);
      const drawW = Math.round(drawH * aspect);
      const dx = Math.round(rx - drawW / 2);
      const dy = Math.round(ry - drawH + 22);
      const fade = this._shouldFadeForPlayer(game, dx + 10, dy, dx + drawW - 10, ry - 6, ry + 12);

      ctx.save();
      CityPixelKit.drawPixelShadow(ctx, rx, ry + 12, Math.round(drawW * 0.36), Math.round(12 * s), 0.28, 3);
      if (fade) ctx.globalAlpha = 0.65;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fastImg, dx, dy, drawW, drawH);
      ctx.restore();
      return;
    }

    // Crisp pixel-art fallback tree (ZERO arc/ellipse!)
    const sc = s || 1;
    const dx = Math.round(rx - 30 * sc), dy = Math.round(ry - 72 * sc);
    const fade = this._shouldFadeForPlayer(game, dx, dy, dx + Math.round(60 * sc), ry, ry + 12);
    ctx.save();
    CityPixelKit.drawPixelShadow(ctx, rx, ry + 12, Math.round(28 * sc), Math.round(10 * sc), 0.28, 3);
    if (fade) ctx.globalAlpha = 0.65;
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 9, ry - 24, 18, 36);
    ctx.fillStyle = '#78350f'; ctx.fillRect(rx - 6, ry - 21, 12, 30);
    CityPixelKit.fillPixelOval(ctx, rx, ry - 44, Math.round(32 * sc), Math.round(26 * sc), PIXEL_INK, 3);
    CityPixelKit.fillPixelOval(ctx, rx, ry - 44, Math.round(29 * sc), Math.round(23 * sc), '#15803d', 3);
    CityPixelKit.fillPixelOval(ctx, rx - 4, ry - 50, Math.round(20 * sc), Math.round(15 * sc), '#22c55e', 3);
    CityPixelKit.fillPixelOval(ctx, rx - 8, ry - 55, Math.round(10 * sc), Math.round(7 * sc), '#86efac', 3);
    ctx.restore();
  },

  _drawStreetLamp(ctx, x, y, time) {
    const kit = CityPixelKit.get();
    if (kit) {
      const spr = (Math.floor(time * 2.2 + x * 0.03) % 2 === 0) ? kit.lampOn : kit.lampDim;
      if (spr) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(spr, Math.round(x - spr.width / 2), Math.round(y - spr.height + 12));
        ctx.restore();
      }
    }
  },

  _drawStoneBench(ctx, x, y, vert) {
    const kit = CityPixelKit.get();
    const spr = kit ? (vert ? kit.benchV : kit.benchH) : null;
    if (spr) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(spr, Math.round(x - spr.width / 2), Math.round(y - spr.height / 2));
      ctx.restore();
    }
  },

  _drawSignpost(ctx, x, y, lines) {
    const rx = Math.round(x), ry = Math.round(y);
    const kit = CityPixelKit.get();
    if (kit && kit.signpost) {
      ctx.drawImage(kit.signpost, Math.round(rx - kit.signpost.width / 2), Math.round(ry - kit.signpost.height + 9));
    }
    if (lines && lines[0]) {
      if (typeof drawCachedWorldNameplate === 'function') {
        drawCachedWorldNameplate(ctx, lines[0], rx, ry - 70, '#fef3c7', '800 10px Nunito');
      } else {
        ctx.save();
        ctx.font = '800 10px Nunito'; ctx.textAlign = 'center';
        ctx.strokeStyle = PIXEL_INK; ctx.lineWidth = 3;
        ctx.strokeText(lines[0], rx, ry - 66);
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(lines[0], rx, ry - 66);
        ctx.restore();
      }
    }
  },

  _drawMarblePillar(ctx, x, y) {
    const rx = Math.round(x), ry = Math.round(y);
    const spr = CityPixelKit.getMarblePillar();
    if (spr) {
      ctx.drawImage(spr.canvas, rx - spr.ox, ry - spr.oy);
      return;
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    CityPixelKit.drawPixelShadow(ctx, rx, ry + 14, 30, 12, 0.25, 3);
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 27, ry - 6, 54, 24);
    ctx.fillStyle = '#d6ccb2'; ctx.fillRect(rx - 24, ry - 3, 48, 18);
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 21, ry - 115, 42, 114);
    ctx.fillStyle = '#f5f0e2'; ctx.fillRect(rx - 18, ry - 112, 36, 108);
    ctx.fillStyle = '#e5dcc6'; ctx.fillRect(rx - 9, ry - 109, 6, 102); ctx.fillRect(rx + 3, ry - 109, 6, 102);
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 27, ry - 127, 54, 18);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(rx - 24, ry - 124, 48, 12);
    ctx.restore();
  },

  _drawOracleStatue(ctx, x, y, time, game = null, customDrawH = 228) {
    const rx = Math.round(x), ry = Math.round(y);
    const sImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites.oracle_statue : null;
    if (sImg && sImg.complete && sImg.naturalWidth > 0) {
      const cMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.cityMeta) ? SpriteMgr.cityMeta.oracle_statue : null;
      const asp = (cMeta && cMeta.aspectRatio) || (sImg.naturalWidth / Math.max(1, sImg.naturalHeight));
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(sImg) : sImg;
      const drawH = Math.round(customDrawH || 228);
      const drawW = Math.round(drawH * asp);
      const dx = Math.round(rx - drawW / 2);
      const dy = Math.round(ry - drawH + 34);
      const sortY = ry + 12;
      const fade = this._shouldFadeForPlayer(game, dx + 14, dy, dx + drawW - 14, ry - 12, sortY);

      ctx.save();
      CityPixelKit.drawPixelShadow(ctx, rx, ry + 26, Math.round(drawW * 0.40), 21, 0.30, 3);
      if (fade) ctx.globalAlpha = 0.65;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fastImg, dx, dy, drawW, drawH);

      // Crisp pixel-art golden star sparkles around raised sun orb (ZERO arc/radialGradient!)
      const orbY = Math.round(dy + drawH * 0.14);
      for (let i = 0; i < 4; i++) {
        const phase = (time * 1.6 + i * 0.25) % 1;
        const px = Math.round(rx + Math.cos(i * 1.57 + time * 1.2) * 38);
        const py = Math.round(orbY + Math.sin(i * 1.57 + time * 1.2) * 20 - phase * 10);
        ctx.fillStyle = phase < 0.5 ? '#ffffff' : '#fde047';
        ctx.fillRect(px - 2, py, 6, 2);
        ctx.fillRect(px, py - 2, 2, 6);
      }
      ctx.restore();
      return;
    }

    // Crisp pixel-art fallback pedestal
    ctx.save();
    CityPixelKit.drawPixelShadow(ctx, rx, ry + 24, 52, 18, 0.30, 3);
    ctx.fillStyle = PIXEL_INK; ctx.fillRect(rx - 48, ry - 15, 96, 39);
    ctx.fillStyle = '#d6ccb2'; ctx.fillRect(rx - 45, ry - 12, 90, 33);
    ctx.fillStyle = '#f5f0e2'; ctx.fillRect(rx - 33, ry - 36, 66, 27);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(rx - 18, ry - 102, 36, 66);
    ctx.fillStyle = '#fde047'; ctx.fillRect(rx - 9, ry - 126, 18, 18);
    ctx.restore();
  },

  /* ==================== ROAMING VILLAGERS (CRISP 2D PIXEL ART) ==================== */
  _drawVillager(ctx, v, time) {
    const rx = Math.round(v.x), ry = Math.round(v.y);
    ctx.save();
    ctx.translate(rx, ry);
    const bob = Math.round(v.moving ? Math.abs(Math.sin(time * 9 + v.phase)) * 3.5 : Math.sin(time * 2.5 + v.phase) * 1.2);

    const sKey = v.spriteKey || 'villager';
    const vImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.npcSprites)
      ? (SpriteMgr.npcSprites[sKey] || SpriteMgr.npcSprites.villager)
      : null;
    const vMeta = (typeof SpriteMgr !== 'undefined' && SpriteMgr.npcMeta)
      ? (SpriteMgr.npcMeta[sKey] || SpriteMgr.npcMeta.villager)
      : null;

    let headTopY = -36 - bob;
    if (vImg && vImg.complete && vImg.naturalWidth > 0) {
      const npcVisScale = (typeof NPC_VISUAL_SCALE === 'number') ? NPC_VISUAL_SCALE : 1.35;
      const hScale = (vMeta && vMeta.heightScale) ? vMeta.heightScale : 0.96;
      const asp = (vMeta && vMeta.aspectRatio) || (vImg.naturalWidth / Math.max(1, vImg.naturalHeight));
      const th = Math.round(74 * hScale * npcVisScale);
      const tw = Math.round(th * asp);
      const shR = Math.round(Math.max(18, Math.min(30, tw * 0.44)));

      CityPixelKit.drawPixelShadow(ctx, 0, 15, shR, Math.max(7, Math.round(shR * 0.34)), 0.32, 3);

      ctx.save();
      ctx.translate(0, -bob);
      ctx.scale(v.facing || 1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(vImg, Math.round(-tw / 2), Math.round(-th + 16), tw, th);
      ctx.restore();
      headTopY = Math.round(-th + 16 - bob);
    } else {
      const npcVisScale = (typeof NPC_VISUAL_SCALE === 'number') ? NPC_VISUAL_SCALE : 1.35;
      CityPixelKit.drawPixelShadow(ctx, 0, 15, Math.round(15 * npcVisScale), Math.round(6 * npcVisScale), 0.32, 3);
      ctx.save();
      ctx.translate(0, -bob);
      ctx.scale(npcVisScale, npcVisScale);
      ctx.fillStyle = PIXEL_INK; ctx.fillRect(-12, -24, 24, 39);
      ctx.fillStyle = v.tunic; ctx.fillRect(-9, -6, 18, 18);
      ctx.fillStyle = v.apron; ctx.fillRect(-6, -3, 12, 12);
      ctx.fillStyle = '#ffe0c2'; ctx.fillRect(-9, -21, 18, 15);
      ctx.fillStyle = v.hair; ctx.fillRect(-9, -24, 18, 6);
      ctx.restore();
      headTopY = Math.round(-26 * npcVisScale - bob);
    }

    // Crisp pixel-bordered speech bubble anchored cleanly above villager head
    if (v.bubble && v.bubbleTimer > 0) {
      ctx.font = '800 10px Nunito, sans-serif';
      const bw = Math.ceil(Math.min(216, ctx.measureText(v.bubble).width + 20) / 3) * 3;
      const bx = Math.round(-bw / 2);
      const by = Math.round(headTopY - 28);
      ctx.fillStyle = PIXEL_INK;
      ctx.fillRect(bx + 3, by, bw - 6, 22);
      ctx.fillRect(bx, by + 3, bw, 16);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(bx + 3, by + 3, bw - 6, 16);
      ctx.fillStyle = '#1e1b2e'; ctx.textAlign = 'center';
      ctx.fillText(v.bubble, 0, by + 15, 200);
    }
    ctx.restore();
  },

  /* ==================== HOUSE RUGS, WALL ITEMS, DECORATE GRID & 28 FURNITURE SPRITES ==================== */
  _drawHouseRugsAndWallItems(ctx, housing, game, time) {
    for (const pl of (housing.placed || [])) {
      const def = FURNITURE_BY_ID[pl.itemId];
      if (!def || (def.placement !== 'rug' && def.placement !== 'wall')) continue;
      const cPos = HousingSys.placedCenterWorld(pl);
      const isSel = game.decorateMode && game.decorateTool && game.decorateTool.selectedUid === pl.uid;
      this.drawFurnitureItem(ctx, def, cPos.x, cPos.y, cPos.w, cPos.h, pl.rot, time, pl, isSel);
    }
  },

  _drawDecorateGrid(ctx, game, housing, time) {
    const ox = HOUSE_LAYOUT.originX, oy = HOUSE_LAYOUT.originY, t = HOUSE_LAYOUT.tile;
    const fw = HOUSE_LAYOUT.cols * t, fh = HOUSE_LAYOUT.rows * t;
    ctx.save();
    // Subtle translucent grid lines ONLY while Decorate Mode is ON
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.lineWidth = 1.2;
    for (let c = 0; c <= HOUSE_LAYOUT.cols; c++) {
      ctx.beginPath(); ctx.moveTo(ox + c * t, oy); ctx.lineTo(ox + c * t, oy + fh); ctx.stroke();
    }
    for (let r = 0; r <= HOUSE_LAYOUT.rows; r++) {
      ctx.beginPath(); ctx.moveTo(ox, oy + r * t); ctx.lineTo(ox + fw, oy + r * t); ctx.stroke();
    }
    // Wall decoration zone band
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.strokeRect(ox, 96, fw, 64);
    for (let c = 1; c < HOUSE_LAYOUT.cols; c++) {
      ctx.beginPath(); ctx.moveTo(ox + c * t, 96); ctx.lineTo(ox + c * t, 160); ctx.stroke();
    }
    ctx.restore();
  },

  _drawDecorateGhost(ctx, game, housing, time) {
    const tool = game.decorateTool;
    if (!tool || tool.hoverGx < 0 || tool.hoverGx >= HOUSE_LAYOUT.cols) return;
    let itemId = null, rot = tool.rot || 0, ignoreUid = null;
    if (tool.mode === 'place' && tool.itemId) {
      itemId = tool.itemId;
    } else if (tool.mode === 'move' && tool.selectedUid) {
      const pl = (housing.placed || []).find(x => x.uid === tool.selectedUid);
      if (pl) { itemId = pl.itemId; rot = pl.rot; ignoreUid = pl.uid; }
    }
    if (!itemId) return;
    const def = FURNITURE_BY_ID[itemId];
    if (!def || def.placement === 'floor_style') return;
    const gy = def.placement === 'wall' ? -1 : tool.hoverGy;
    if (def.placement !== 'wall' && (gy < 0 || gy >= HOUSE_LAYOUT.rows)) return;

    const ok = HousingSys.canPlaceAt(housing, itemId, tool.hoverGx, gy, rot, ignoreUid);
    const fp = HousingSys.getFootprint(def, rot);
    const t = HOUSE_LAYOUT.tile;
    const rx = HOUSE_LAYOUT.originX + tool.hoverGx * t;
    const ry = def.placement === 'wall' ? 96 : HOUSE_LAYOUT.originY + gy * t;
    const rw = fp.w * t, rh = def.placement === 'wall' ? 60 : fp.h * t;

    ctx.save();
    ctx.fillStyle = ok ? 'rgba(74, 222, 128, 0.30)' : 'rgba(244, 63, 94, 0.34)';
    ctx.strokeStyle = ok ? '#4ade80' : '#f43f5e';
    ctx.lineWidth = 3;
    ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
    ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
    ctx.globalAlpha = 0.72;
    this.drawFurnitureItem(ctx, def, rx + rw / 2, ry + rh / 2, rw, rh, rot, time, null, false);
    ctx.restore();
  },

  /** Crisp 2.5D PNG Sprites + Cel-Shaded Fallback for ALL 28 Furniture Items (ZERO shadowBlur!) */
  drawFurnitureItem(ctx, def, cx, cy, w, h, rot = 0, time = 0, placedObj = null, selected = false) {
    ctx.save();
    ctx.translate(cx, cy);
    if (selected) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 8); ctx.fill(); ctx.stroke();
    }

    const id = def.id;
    const fImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.furnitureSprites) ? SpriteMgr.furnitureSprites[id] : null;
    if (fImg && fImg.complete && fImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(fImg) : fImg;
      const aspect = fImg.naturalWidth / Math.max(1, fImg.naturalHeight);
      const flipX = (rot === 1 || rot === 2) && def.placement !== 'rug' && def.placement !== 'overhead' && !def.isWeaponRack ? -1 : 1;

      if (def.placement === 'rug') {
        // Flat floor rug: preserve exact aspect ratio inside footprint
        const maxW = w - 4, maxH = h - 4;
        const drawW = (maxW / aspect <= maxH) ? maxW : maxH * aspect;
        const drawH = drawW / aspect;
        ctx.drawImage(fastImg, -drawW / 2, -drawH / 2, drawW, drawH);
      } else if (def.placement === 'overhead') {
        // Hanging chandelier: warm breathing candlelight aura + gentle sway (NO shadowBlur!)
        const sway = Math.sin(time * 1.4 + cx * 0.01) * 0.024;
        const pulse = 1 + Math.sin(time * 3.8) * 0.06;
        ctx.fillStyle = id === 'drop_vampire_chandelier' ? 'rgba(168, 85, 247, 0.22)' : 'rgba(253, 224, 71, 0.18)';
        ctx.beginPath(); ctx.ellipse(0, 6, 56 * pulse, 34 * pulse, 0, 0, Math.PI * 2); ctx.fill();
        const drawH = Math.min(96, Math.max(76, h * 1.85));
        const drawW = drawH * aspect;
        ctx.save();
        ctx.rotate(sway);
        ctx.drawImage(fastImg, -drawW / 2, -drawH * 0.56, drawW, drawH);
        ctx.restore();
      } else if (def.placement === 'wall') {
        const maxW = w * 1.04, maxH = 66;
        const drawW = (maxW / aspect <= maxH) ? maxW : maxH * aspect;
        const drawH = drawW / aspect;
        ctx.drawImage(fastImg, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        // Floor furniture (2.5D top-down anchored cleanly to footprint bottom edge)
        const isTall = id === 'bookshelf' || id === 'warm_fireplace' || id === 'drop_slime_crown_cabinet' || id === 'drop_frost_crystal_statue';
        const isRack = !!def.isWeaponRack;
        const baseY = h / 2 + 4;

        // Subtle ambient floor shadow beneath furniture
        ctx.fillStyle = 'rgba(15, 10, 28, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, h / 2 - 2, w * 0.44, Math.min(18, h * 0.24), 0, 0, Math.PI * 2);
        ctx.fill();

        if (id === 'warm_fireplace' || id === 'drop_mini_lava_hearth') {
          const fl = 1 + Math.sin(time * 10) * 0.07;
          ctx.fillStyle = id === 'drop_mini_lava_hearth' ? 'rgba(239, 68, 68, 0.22)' : 'rgba(251, 146, 60, 0.20)';
          ctx.beginPath(); ctx.ellipse(0, h / 2 + 6, 48 * fl, 20 * fl, 0, 0, Math.PI * 2); ctx.fill();
        } else if (id === 'drop_glow_mushroom_lamp' || id === 'drop_floating_galaxy_orb') {
          const fl = 1 + Math.sin(time * 4.2) * 0.08;
          ctx.fillStyle = id === 'drop_glow_mushroom_lamp' ? 'rgba(134, 239, 172, 0.22)' : 'rgba(192, 132, 252, 0.22)';
          ctx.beginPath(); ctx.arc(0, -6, 26 * fl, 0, Math.PI * 2); ctx.fill();
        }

        let drawW, drawH;
        if (isTall) {
          drawW = Math.round(w * 1.02);
          drawH = Math.round(drawW / aspect);
          if (drawH > 106) { drawH = 106; drawW = Math.round(drawH * aspect); }
        } else if (isRack) {
          drawW = Math.round(w * 1.02);
          drawH = Math.round(drawW / aspect);
          if (drawH > 84) { drawH = 84; drawW = Math.round(drawH * aspect); }
        } else {
          const targetW = w * (def.w === 1 && def.h === 1 ? 1.12 : 1.06);
          const maxH = h * (def.w === 2 && def.h === 2 ? 1.12 : 1.55);
          drawW = targetW;
          drawH = drawW / aspect;
          if (drawH > maxH) { drawH = maxH; drawW = drawH * aspect; }
        }

        ctx.save();
        if (flipX < 0) ctx.scale(-1, 1);
        ctx.drawImage(fastImg, -drawW / 2, baseY - drawH, drawW, drawH);
        ctx.restore();

        if (id === 'table_candle') {
          const fl = 1 + Math.sin(time * 11) * 0.06;
          ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
          ctx.beginPath(); ctx.arc(-drawW * 0.14 * flipX, baseY - drawH * 0.78, 18 * fl, 0, Math.PI * 2); ctx.fill();
        }

        // Weapon Rack: overlay mounted weapon cleanly ON TOP of weapon_rack.png hooks!
        if (isRack) {
          const mw = placedObj && placedObj.mountedWeapon;
          if (mw) {
            const rarCol = (typeof RARITIES !== 'undefined' && RARITIES[mw.rarity || 0]) ? RARITIES[mw.rarity || 0].color : '#fbbf24';
            const wy = baseY - drawH * 0.44;
            ctx.fillStyle = rarCol + '38';
            ctx.beginPath(); ctx.ellipse(0, wy, 32 + Math.sin(time * 4) * 3, 15, 0, 0, Math.PI * 2); ctx.fill();
            if (typeof drawWeaponProp === 'function') {
              ctx.save();
              ctx.translate(0, wy + 5);
              ctx.scale(0.95, 0.95);
              drawWeaponProp(ctx, mw.weaponType || mw.subType, mw.rarity || 0, Math.PI * 0.42, mw.customSprite || null, time);
              ctx.restore();
            } else {
              ctx.fillStyle = rarCol; ctx.fillRect(-20, wy - 4, 40, 8); ctx.strokeRect(-20, wy - 4, 40, 8);
            }
          }
        }
      }

      ctx.restore();
      return;
    }

    this._ink(ctx, 2.4);
    const hw = w / 2 - 4, hh = h / 2 - 4;

    if (id === 'rug_red' || id === 'royal_carpet') {
      ctx.fillStyle = id === 'royal_carpet' ? '#7f1d1d' : '#991b1b';
      ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = id === 'royal_carpet' ? '#fde047' : '#f59e0b'; ctx.lineWidth = 2.6;
      ctx.strokeRect(-hw + 6, -hh + 6, hw * 2 - 12, hh * 2 - 12);
      if (id === 'royal_carpet') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(14, 0); ctx.lineTo(0, 14); ctx.lineTo(-14, 0); ctx.closePath(); ctx.fill();
      }
    } else if (id === 'bed_adventurer') {
      ctx.fillStyle = '#5c361c'; ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(-hw + 6, -hh + 8, hw * 2 - 12, hh * 0.55); ctx.strokeRect(-hw + 6, -hh + 8, hw * 2 - 12, hh * 0.55);
      ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.roundRect(-hw + 6, -hh + hh * 0.62, hw * 2 - 12, hh * 1.25, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.fillRect(-hw + 6, -hh + hh * 0.62, hw * 2 - 12, 6);
    } else if (id === 'table_candle' || id === 'tea_table') {
      ctx.fillStyle = 'rgba(15,10,28,0.28)'; ctx.fillRect(-hw + 3, -hh + 6, hw * 2, hh * 2);
      ctx.fillStyle = id === 'tea_table' ? '#92400e' : '#78350f';
      ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b45309'; ctx.fillRect(-hw + 4, -hh + 4, hw * 2 - 8, hh * 2 - 12);
      if (id === 'table_candle') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)'; ctx.beginPath(); ctx.arc(0, -6, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef9c3'; ctx.fillRect(-4, -12, 8, 12); ctx.strokeRect(-4, -12, 8, 12);
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, -16 + Math.sin(time * 12) * 1.2, 4.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(-10, -2, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.arc(12, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else if (id === 'weapon_rack') {
      // Wooden Weapons Display Stand
      ctx.fillStyle = '#5c361c';
      ctx.beginPath(); ctx.roundRect(-hw, -hh - 10, hw * 2, hh * 2 + 6, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-hw + 5, -hh - 6, hw * 2 - 10, hh * 2 - 4);
      const mw = placedObj && placedObj.mountedWeapon;
      if (mw) {
        const rarCol = (typeof RARITIES !== 'undefined' && RARITIES[mw.rarity || 0]) ? RARITIES[mw.rarity || 0].color : '#fbbf24';
        // Soft rarity aura behind mounted weapon (NO shadowBlur!)
        ctx.fillStyle = rarCol + '38';
        ctx.beginPath(); ctx.ellipse(0, -6, 30 + Math.sin(time * 4) * 3, 16, 0, 0, Math.PI * 2); ctx.fill();
        if (typeof drawWeaponProp === 'function') {
          ctx.save();
          ctx.translate(0, -2);
          ctx.scale(0.92, 0.92);
          drawWeaponProp(ctx, mw.weaponType || mw.subType, mw.rarity || 0, Math.PI * 0.42, mw.customSprite || null, time);
          ctx.restore();
        } else {
          ctx.fillStyle = rarCol; ctx.fillRect(-20, -10, 40, 8); ctx.strokeRect(-20, -10, 40, 8);
        }
      } else {
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(22, -4); ctx.stroke(); ctx.setLineDash([]);
      }
    } else if (id === 'bookshelf') {
      ctx.fillStyle = '#5c361c'; ctx.beginPath(); ctx.roundRect(-hw, -hh - 20, hw * 2, hh * 2 + 18, 4); ctx.fill(); ctx.stroke();
      const bCols = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'];
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = bCols[(row * 3 + k) % bCols.length];
          ctx.fillRect(-hw + 6 + k * 12, -hh - 14 + row * 16, 9, 12);
        }
      }
    } else if (id === 'velvet_chair') {
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.roundRect(-14, -18, 28, 34, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#be123c'; ctx.beginPath(); ctx.roundRect(-11, -13, 22, 22, 4); ctx.fill(); ctx.stroke();
    } else if (id === 'warm_fireplace' || id === 'drop_mini_lava_hearth') {
      const isLava = id === 'drop_mini_lava_hearth';
      ctx.fillStyle = isLava ? '#27272a' : '#64748b';
      ctx.beginPath(); ctx.roundRect(-hw, -hh - 20, hw * 2, hh * 2 + 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#14101f';
      ctx.beginPath(); ctx.roundRect(-hw + 14, -hh - 2, hw * 2 - 28, hh * 1.8, [16, 16, 2, 2]); ctx.fill(); ctx.stroke();
      const fl = Math.sin(time * 12) * 3;
      ctx.fillStyle = isLava ? '#dc2626' : '#f97316';
      ctx.beginPath(); ctx.arc(0, 2, 16 + fl * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(0, 4, 9 - fl * 0.3, 0, Math.PI * 2); ctx.fill();
      if (isLava) {
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-hw + 6, -hh - 12); ctx.lineTo(-hw + 20, -hh - 4); ctx.stroke();
      }
    } else if (id === 'golden_chandelier' || id === 'drop_vampire_chandelier') {
      const isVamp = id === 'drop_vampire_chandelier';
      // Warm light circle cast below
      ctx.fillStyle = isVamp ? 'rgba(244, 63, 94, 0.14)' : 'rgba(253, 224, 71, 0.16)';
      ctx.beginPath(); ctx.ellipse(0, 14, 52, 24, 0, 0, Math.PI * 2); ctx.fill();
      const sway = Math.sin(time * 2.2) * 2;
      ctx.translate(sway, -22);
      ctx.fillStyle = isVamp ? '#1e1b2e' : '#eab308';
      ctx.beginPath(); ctx.ellipse(0, 0, 32, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (const ox of [-24, -10, 10, 24]) {
        ctx.fillStyle = isVamp ? '#991b1b' : '#fef9c3';
        ctx.fillRect(ox - 2.5, -12, 5, 10);
        ctx.fillStyle = isVamp ? '#fb7185' : '#fde047';
        ctx.beginPath(); ctx.arc(ox, -15, 3.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'flower_pot' || id === 'potted_tree') {
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(-11, 0, 22, 15, 4); ctx.fill(); ctx.stroke();
      if (id === 'potted_tree') {
        ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(0, -12, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(-4, -16, 7, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(0, -4, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(-6, -8, 5, 0, Math.PI * 2); ctx.arc(6, -7, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -11, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (id === 'wall_painting') {
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(-hw, -22, hw * 2, 42); ctx.strokeRect(-hw, -22, hw * 2, 42);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-hw + 6, -16, hw * 2 - 12, 30);
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-14, -6, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e7e2d3'; ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(12, -10); ctx.lineTo(30, 14); ctx.closePath(); ctx.fill();
    } else if (id === 'window_curtains') {
      ctx.fillStyle = '#9f1239';
      ctx.beginPath(); ctx.roundRect(-hw - 2, -26, 22, 54, 4); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(hw - 20, -26, 22, 54, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-hw - 4, -28, hw * 2 + 8, 6); ctx.strokeRect(-hw - 4, -28, hw * 2 + 8, 6);
    } else if (id === 'drop_flower_swing') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-hw + 4, -hh - 14, 8, hh * 2 + 12); ctx.strokeRect(-hw + 4, -hh - 14, 8, hh * 2 + 12);
      ctx.fillRect(hw - 12, -hh - 14, 8, hh * 2 + 12); ctx.strokeRect(hw - 12, -hh - 14, 8, hh * 2 + 12);
      ctx.fillRect(-hw, -hh - 18, hw * 2, 10); ctx.strokeRect(-hw, -hh - 18, hw * 2, 10);
      const sw = Math.sin(time * 2.2) * 3;
      ctx.fillStyle = '#b45309'; ctx.fillRect(-20 + sw, 4, 40, 14); ctx.strokeRect(-20 + sw, 4, 40, 14);
      ctx.fillStyle = '#f472b6';
      for (const fx of [-24, -8, 8, 24]) { ctx.beginPath(); ctx.arc(fx, -hh - 14, 6, 0, Math.PI * 2); ctx.fill(); }
    } else if (id === 'drop_slime_crown_cabinet') {
      ctx.fillStyle = '#5c361c'; ctx.beginPath(); ctx.roundRect(-hw, -hh - 16, hw * 2, hh * 2 + 14, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)'; ctx.fillRect(-hw + 8, -hh - 10, hw * 2 - 16, 26); ctx.strokeRect(-hw + 8, -hh - 10, hw * 2 - 16, 26);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(-14, 8); ctx.lineTo(-14, -6); ctx.lineTo(-6, 1); ctx.lineTo(0, -8); ctx.lineTo(6, 1); ctx.lineTo(14, -6); ctx.lineTo(14, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (id === 'drop_glow_mushroom_lamp') {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.25)'; ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.fillRect(-5, -6, 10, 18); ctx.strokeRect(-5, -6, 10, 18);
      ctx.fillStyle = '#2dd4bf'; ctx.beginPath(); ctx.arc(0, -10, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a7f3d0'; ctx.beginPath(); ctx.arc(-6, -16, 3, 0, Math.PI * 2); ctx.arc(5, -14, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'drop_ancient_bonsai') {
      ctx.fillStyle = '#7c2d12'; ctx.beginPath(); ctx.roundRect(-24, 6, 48, 20, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5c361c'; ctx.fillRect(-7, -20, 14, 28); ctx.strokeRect(-7, -20, 14, 28);
      ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(-14, -22, 18, 0, Math.PI * 2); ctx.arc(14, -22, 18, 0, Math.PI * 2); ctx.arc(0, -34, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#86efac'; ctx.beginPath(); ctx.arc(-4, -36, 9, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'drop_pharaoh_cat') {
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(-14, 6, 28, 12); ctx.strokeRect(-14, 6, 28, 12);
      ctx.fillStyle = '#1e1b2e'; ctx.beginPath(); ctx.roundRect(-10, -18, 20, 26, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -16); ctx.lineTo(-11, -28); ctx.lineTo(-2, -19); ctx.moveTo(9, -16); ctx.lineTo(11, -28); ctx.lineTo(2, -19); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(-4, -10, 2.2, 0, Math.PI * 2); ctx.arc(4, -10, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'drop_bone_dragon_head') {
      ctx.fillStyle = '#5c361c'; ctx.beginPath(); ctx.roundRect(-hw + 4, -22, hw * 2 - 8, 42, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5f5f4';
      ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.lineTo(14, 14); ctx.lineTo(0, 20); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(-8, -2, 3.5, 0, Math.PI * 2); ctx.arc(8, -2, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'drop_mini_coffin') {
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath(); ctx.moveTo(-hw + 8, -hh); ctx.lineTo(hw - 8, -hh); ctx.lineTo(hw, 0); ctx.lineTo(hw - 12, hh); ctx.lineTo(-hw + 12, hh); ctx.lineTo(-hw, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#991b1b'; ctx.fillRect(-hw + 14, -hh + 6, hw * 2 - 28, hh * 2 - 12);
      ctx.fillStyle = '#fbbf24'; ctx.fillRect(-16, -3, 32, 6); ctx.fillRect(-3, -10, 6, 20);
    } else if (id === 'drop_frost_crystal_statue') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)'; ctx.beginPath(); ctx.ellipse(0, 18, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(0, -38); ctx.lineTo(16, -6); ctx.lineTo(10, 24); ctx.lineTo(-10, 24); ctx.lineTo(-16, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(8, -6); ctx.lineTo(0, 14); ctx.lineTo(-8, -6); ctx.closePath(); ctx.fill();
    } else if (id === 'drop_floating_galaxy_orb') {
      const bob = Math.sin(time * 3.2) * 4;
      ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.roundRect(-14, 6, 28, 12, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(192, 132, 252, 0.28)'; ctx.beginPath(); ctx.arc(0, -14 + bob, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4c1d95'; ctx.beginPath(); ctx.arc(0, -14 + bob, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, -14 + bob, 19, 6, -0.4 + Math.sin(time) * 0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(-4, -17 + bob, 2.5, 0, Math.PI * 2); ctx.arc(5, -11 + bob, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  /* ==================== LABELED HUB MINIMAP (CITY / SANCTUARY / HOUSE) ==================== */
  drawHubMinimap(mc, game) {
    const zone = game.hubSubZone || 'city';
    mc.fillStyle = '#0d0a17';
    mc.fillRect(0, 0, 144, 144);

    if (zone === 'sanctuary') {
      const sx = 144 / SANCTUARY_LAYOUT.w, sy = 144 / SANCTUARY_LAYOUT.h;
      mc.fillStyle = '#dfd6be'; mc.fillRect(96 * sx, 168 * sy, 1088 * sx, 710 * sy);
      mc.fillStyle = '#991b1b'; mc.fillRect(584 * sx, 290 * sy, 112 * sx, 585 * sy);
      mc.fillStyle = '#fde047'; mc.beginPath(); mc.arc(640 * sx, 510 * sy, 5, 0, Math.PI * 2); mc.fill();
      mc.font = '800 9px Nunito'; mc.textAlign = 'center'; mc.fillStyle = '#fef3c7';
      mc.fillText('🏛️ THÁNH ĐỊA', 72, 15);
      this._drawMinimapPlayers(mc, game, sx, sy);
      return;
    }

    if (zone === 'house') {
      const sx = 144 / HOUSE_LAYOUT.w, sy = 144 / HOUSE_LAYOUT.h;
      mc.fillStyle = '#7c4d2b'; mc.fillRect(HOUSE_LAYOUT.originX * sx, HOUSE_LAYOUT.originY * sy, 768 * sx, 480 * sy);
      const housing = game.getActiveHousingData ? game.getActiveHousingData() : Account.housing;
      if (housing && housing.placed) {
        mc.fillStyle = '#fbbf24';
        for (const pl of housing.placed) {
          const cPos = HousingSys.placedCenterWorld(pl);
          mc.fillRect(cPos.x * sx - 2, cPos.y * sy - 2, 4, 4);
        }
      }
      mc.font = '800 9px Nunito'; mc.textAlign = 'center'; mc.fillStyle = '#fef3c7';
      mc.fillText('🏠 PHÒNG RIÊNG', 72, 15);
      this._drawMinimapPlayers(mc, game, sx, sy);
      return;
    }

    // Aetheria City 5-District JRPG Pixel Minimap (5600 x 4400) — pre-rendered static base cached once!
    const sx = 144 / CITY_LAYOUT.w, sy = 144 / CITY_LAYOUT.h;
    if (!this._hubMinimapStatic) {
      const paintStatic = (sc) => {
        sc.fillStyle = '#2d3748';
        sc.fillRect(0, 0, 144, 144);
        sc.fillStyle = '#47783b';
        sc.fillRect(CITY_LAYOUT.border * sx, CITY_LAYOUT.border * sy, (CITY_LAYOUT.w - CITY_LAYOUT.border * 2) * sx, (CITY_LAYOUT.h - CITY_LAYOUT.border * 2) * sy);

        // Outer Ring Road
        sc.strokeStyle = '#9c907e';
        sc.lineWidth = 2.5;
        sc.strokeRect(310 * sx, 310 * sy, (CITY_LAYOUT.w - 620) * sx, (CITY_LAYOUT.h - 620) * sy);

        // North Sanctuary Marble Forecourt & Avenue + Oracle Dais
        sc.fillStyle = '#ede5d2';
        sc.fillRect(2180 * sx, 310 * sy, 1240 * sx, 870 * sy);
        sc.fillRect(2640 * sx, 870 * sy, 320 * sx, 930 * sy);
        sc.fillStyle = '#facc15';
        sc.fillRect(2760 * sx, 1380 * sy, 80 * sx, 80 * sy);

        // Main Boulevards (West Forge & Residential, East Market & Inn, South Battle Avenue)
        sc.fillStyle = '#a39783';
        sc.fillRect(2660 * sx, 2600 * sy, 280 * sx, 1660 * sy); // South Battle Avenue
        sc.fillRect(360 * sx, 2110 * sy, 4880 * sx, 180 * sy);  // Full West-East Main Boulevard
        sc.fillRect(360 * sx, 3020 * sy, 4880 * sx, 140 * sy);  // South Promenades
        sc.fillRect(360 * sx, 1200 * sy, 4880 * sx, 96 * sy);   // North Garden Promenades
        // Central Plaza Square
        sc.fillStyle = '#e5dcc8';
        sc.fillRect(2320 * sx, 1780 * sy, 960 * sx, 840 * sy);
        sc.fillStyle = '#38bdf8';
        sc.fillRect(2740 * sx, 2130 * sy, 120 * sx, 100 * sy);

        // SE Lake Park Pond + Wooden Bridge
        const pd = CITY_LAYOUT.pond;
        if (pd) {
          sc.fillStyle = '#0ea5e9';
          sc.fillRect((pd.cx - pd.rx) * sx, (pd.cy - pd.ry) * sy, (pd.rx * 2) * sx, (pd.ry * 2) * sy);
          sc.fillStyle = '#9a6234';
          sc.fillRect(pd.bridgeX1 * sx, (pd.cy - pd.ry - 24) * sy, (pd.bridgeX2 - pd.bridgeX1) * sx, (pd.ry * 2 + 48) * sy);
        }

        // Color-coded Building Footprints
        for (const b of CITY_LAYOUT.buildings) {
          sc.fillStyle = (b.kind === 'cathedral' || b.kind === 'player_house') ? '#f59e0b'
            : (b.kind === 'guild_hall' || b.kind === 'watchtower') ? '#0284c7'
            : (b.kind === 'forge' || b.kind === 'library' || b.kind === 'furniture_shop' || b.kind === 'tavern' || b.kind === 'bakery') ? '#c2410c'
            : '#475569';
          sc.fillRect(Math.round(b.x * sx), Math.round(b.y * sy), Math.max(4, Math.round(b.w * sx)), Math.max(4, Math.round(b.h * sy)));
        }

        // Clear District Landmark Icons
        const icons = [
          { x: 2800, y: 580,  ic: '🏛️' },
          { x: 2800, y: 1420, ic: '✨' },
          { x: 2800, y: 2870, ic: '⚔️' },
          { x: 955,  y: 1740, ic: '🏠' },
          { x: 1750, y: 1710, ic: '⚒️' },
          { x: 3770, y: 1770, ic: '📖' },
          { x: 4465, y: 1750, ic: '🛋️' },
          { x: 3795, y: 2650, ic: '🍺' },
          { x: 2230, y: 3370, ic: '🛡️' },
          { x: 4360, y: 3680, ic: '💧' }
        ];
        sc.font = '10px sans-serif';
        sc.textAlign = 'center';
        for (const lm of icons) {
          sc.fillText(lm.ic, lm.x * sx, lm.y * sy + 3.5);
        }
      };
      const cv = _makeOffscreen(144, 144);
      if (cv) {
        const sc = cv.getContext('2d');
        sc.imageSmoothingEnabled = false;
        paintStatic(sc);
        this._hubMinimapStatic = cv;
      } else {
        paintStatic(mc);
        this._drawMinimapPlayers(mc, game, sx, sy);
        return;
      }
    }
    mc.drawImage(this._hubMinimapStatic, 0, 0);

    this._drawMinimapPlayers(mc, game, sx, sy);
  },

  _drawMinimapPlayers(mc, game, sx, sy) {
    if (typeof drawMinimapObjectiveDot === 'function') {
      drawMinimapObjectiveDot(mc, game, sx, sy, (game && game.time) || 0);
    }
    if (typeof NetMgr !== 'undefined' && NetMgr.isCoop && NetMgr.isCoop()) {
      const mates = NetMgr.isHost()
        ? [...game.coopPlayers.values()]
        : [...NetInterpolator.getRemotePlayers().values()].filter(rp => rp.id !== NetMgr.getLocalId());
      for (const tm of mates) {
        mc.fillStyle = '#22d3ee';
        mc.beginPath(); mc.arc(tm.x * sx, tm.y * sy, 3.2, 0, Math.PI * 2); mc.fill();
      }
    }
    if (game.p) {
      mc.fillStyle = '#fde047';
      mc.strokeStyle = INK; mc.lineWidth = 1.4;
      mc.beginPath(); mc.arc(game.p.x * sx, game.p.y * sy, 4, 0, Math.PI * 2); mc.fill(); mc.stroke();
    }
  }
};
