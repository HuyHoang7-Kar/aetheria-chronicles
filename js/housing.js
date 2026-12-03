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

const COZY_TIERS = [
  { min: 0,   icon: '🪵', title: 'Túp Lều Mạo Hiểm',    color: '#cbd5e1' },
  { min: 55,  icon: '🕯️', title: 'Căn Phòng Ấm Áp',     color: '#86efac' },
  { min: 130, icon: '🏡', title: 'Tư Dinh Mạo Hiểm',    color: '#38bdf8' },
  { min: 230, icon: '🏰', title: 'Biệt Thự Thanh Lịch', color: '#c084fc' },
  { min: 350, icon: '👑', title: 'Phủ Đệ Hoàng Gia',    color: '#fde047' }
];

/* ==================== AETHERIA CITY (2600 x 2200), SANCTUARY (1280 x 960), HOUSE (1024 x 720) ==================== */
const CITY_LAYOUT = {
  w: 2600, h: 2200, border: 112,
  bounds: { minX: 112, maxX: 2488, minY: 112, maxY: 2088 },
  spawn: { x: 1300, y: 1295 },
  fountain: { x: 1300, y: 1120, r: 68 },
  waystone: { x: 1300, y: 1455 },
  coopBoard: { x: 1510, y: 1450 },
  questBoard: { x: 1060, y: 1030 },
  nextPortal: { x: 1300, y: 1975 },

  // Doors (every exit spawn is >= 65px away from any solid collider!)
  doors: [
    { id: 'door_house', x: 640, y: 1255, r: 72, targetZone: 'house', label: '🚪 Vào Phòng Riêng', exitSpawn: { x: 640, y: 1325 } },
    { id: 'door_sanctuary', x: 1300, y: 545, r: 84, targetZone: 'sanctuary', label: '🏛️ Vào Thánh Địa', exitSpawn: { x: 1300, y: 630 } }
  ],

  // Interactive non-NPC world stations in City
  stations: [
    { id: 'quest_board', kind: 'quest_board', x: 1060, y: 1050, r: 88, label: '📜 Bảng Ủy Thác Mạo Hiểm Giả' },
    { id: 'coop_board',  kind: 'coop_board',  x: 1510, y: 1455, r: 88, label: '🌐 Bảng Tổ Đội Co-op' },
    { id: 'furniture_shop', kind: 'furniture_shop', x: 1970, y: 1650, r: 92, label: '🛋️ Tiệm Nội Thất Aetheria' }
  ],

  // Y-Sorted Buildings (with roof overhang visually taller than solid base collider!)
  buildings: [
    // North: Grand Cathedral Exterior Facade
    {
      id: 'cathedral_facade', kind: 'cathedral',
      x: 920, y: 160, w: 760, h: 355,
      col: { x: 930, y: 170, w: 740, h: 345 }, // bottom y = 515 -> door at 545, exitSpawn at 630 (115px clear!)
      sortY: 515, label: 'ĐẠI THÁNH ĐƯỜNG AETHERIA'
    },
    // East: Eldrin's Library
    {
      id: 'eldrin_library', kind: 'library',
      x: 1850, y: 680, w: 260, h: 215,
      col: { x: 1858, y: 745, w: 244, h: 150 }, // bottom y = 895 -> Eldrin stands at 965
      sortY: 895, label: 'THƯ VIỆN ELDRIN'
    },
    // East: Borin's Forge
    {
      id: 'borin_forge', kind: 'forge',
      x: 2050, y: 1075, w: 295, h: 215,
      col: { x: 2058, y: 1135, w: 279, h: 155 }, // bottom y = 1290 -> Borin stands at 1360
      sortY: 1290, label: 'LÒ RÈN BORIN'
    },
    // East: Furniture Shop Stall
    {
      id: 'furniture_stall', kind: 'furniture_shop',
      x: 1830, y: 1455, w: 280, h: 175,
      col: { x: 1840, y: 1505, w: 260, h: 125 }, // bottom y = 1630 -> Carpenter at 1700
      sortY: 1630, label: 'TIỆM NỘI THẤT'
    },
    // West: Player's House (Prominent Residence!)
    {
      id: 'player_house', kind: 'player_house',
      x: 495, y: 1005, w: 290, h: 225,
      col: { x: 505, y: 1075, w: 270, h: 155 }, // bottom y = 1230 -> door at 1255, exitSpawn at 1325 (95px clear!)
      sortY: 1230, label: 'PHÒNG RIÊNG'
    },
    // West: Neighbor Cottage North
    {
      id: 'neighbor_1', kind: 'cottage', roofColor: '#7c2d12', roofHi: '#b45309',
      x: 270, y: 680, w: 220, h: 185,
      col: { x: 280, y: 740, w: 200, h: 125 },
      sortY: 865
    },
    // West: Neighbor Cottage South
    {
      id: 'neighbor_2', kind: 'cottage', roofColor: '#1e3a5f', roofHi: '#2563eb',
      x: 270, y: 1465, w: 225, h: 185,
      col: { x: 280, y: 1525, w: 205, h: 125 },
      sortY: 1650
    },
    // West: Cozy Guest Cottage Far-West
    {
      id: 'neighbor_3', kind: 'cottage', roofColor: '#3f6212', roofHi: '#65a30d',
      x: 590, y: 1510, w: 205, h: 170,
      col: { x: 600, y: 1565, w: 185, h: 115 },
      sortY: 1680
    }
  ],

  // Additional solid colliders (fountain basin, board bases, residential fences)
  extraColliders: [
    { x: 1244, y: 1082, w: 112, h: 74 }, // Fountain stone basin
    { x: 1018, y: 1005, w: 84,  h: 34 }, // Quest Board posts
    { x: 1472, y: 1425, w: 76,  h: 32 }, // Co-op Board posts
    // Low stone garden fences in West Residential Quarter (wide walkable gates left open!)
    { x: 485, y: 1270, w: 85, h: 18 },
    { x: 710, y: 1270, w: 85, h: 18 }
  ],

  // Y-Sorted decorative trees, street lamps, signposts, benches, banners
  trees: [
    { x: 225, y: 420, s: 1.15 }, { x: 430, y: 460, s: 1.05 }, { x: 710, y: 480, s: 1.0 },
    { x: 840, y: 760, s: 1.1 },  { x: 220, y: 1120, s: 1.1 }, { x: 230, y: 1840, s: 1.15 },
    { x: 560, y: 1890, s: 1.05 },{ x: 860, y: 1820, s: 1.05 },
    { x: 1740, y: 490, s: 1.05 },{ x: 2240, y: 460, s: 1.15 },{ x: 2380, y: 840, s: 1.05 },
    { x: 2380, y: 1580, s: 1.1 },{ x: 2240, y: 1870, s: 1.15 },{ x: 1750, y: 1860, s: 1.05 },
    { x: 960, y: 1640, s: 0.95 },{ x: 1640, y: 1640, s: 0.95 }
  ],
  lamps: [
    { x: 1140, y: 970 }, { x: 1460, y: 970 }, { x: 1140, y: 1295 }, { x: 1460, y: 1295 },
    { x: 1165, y: 760 }, { x: 1435, y: 760 }, { x: 1175, y: 1680 }, { x: 1425, y: 1680 },
    { x: 890,  y: 1140 },{ x: 810,  y: 1290 },{ x: 530,  y: 1295 },
    { x: 1710, y: 1140 },{ x: 1810, y: 985 }, { x: 1810, y: 1685 }, { x: 2040, y: 1380 }
  ],
  benches: [
    { x: 1190, y: 1120, vert: true }, { x: 1410, y: 1120, vert: true },
    { x: 1300, y: 1005, vert: false },{ x: 1300, y: 1240, vert: false }
  ],
  signposts: [
    { x: 1155, y: 1365, lines: ['← Nhà Riêng', '↑ Thánh Địa'] },
    { x: 1445, y: 1365, lines: ['→ Lò Rèn & Nội Thất', '↓ Ra Chiến Trường'] }
  ],

  // 6 Roaming Villagers with looping patrol routes, unique sprites & everyday Vietnamese chatter (NO collision hitbox!)
  villagerSpecs: [
    {
      id: 'v1', name: 'Cô Hoa', spriteKey: 'villager_flower', hair: '#b45309', tunic: '#ec4899', apron: '#fef3c7', speed: 48,
      path: [{ x: 1165, y: 1040 }, { x: 1440, y: 1040 }, { x: 1440, y: 1260 }, { x: 1165, y: 1260 }],
      lines: ['Hoa ngoài vườn khu Tây nở rộ đẹp quá!', 'Đài phun nước quảng trường mát rượi luôn!', 'Chào vị Mạo Hiểm Giả nhé!']
    },
    {
      id: 'v2', name: 'Bác Thợ Bánh', spriteKey: 'villager_baker', hair: '#94a3b8', tunic: '#d97706', apron: '#f8fafc', speed: 44,
      path: [{ x: 1520, y: 1160 }, { x: 1760, y: 1160 }, { x: 1760, y: 1380 }, { x: 1520, y: 1380 }],
      lines: ['Bánh mì mới ra lò thơm nức phố Đông!', 'Tiếng búa nhà ông Borin vang tận đây rồi.', 'Hôm nay trời quang đãng thật đấy!']
    },
    {
      id: 'v3', name: 'Học Đồ Thư Viện', spriteKey: 'villager', hair: '#1e293b', tunic: '#3b82f6', apron: '#fde047', speed: 52,
      path: [{ x: 1760, y: 985 }, { x: 1940, y: 985 }, { x: 1940, y: 1150 }, { x: 1620, y: 1150 }, { x: 1620, y: 985 }],
      lines: ['Sư phụ Eldrin lại vừa chép thêm trang Sổ Quái Vật!', 'Đừng quên xem Bảng Ủy Thác ở quảng trường nhé.', 'Không khí thành phố hôm nay yên bình quá...']
    },
    {
      id: 'v4', name: 'Thương Khách', spriteKey: 'villager_merchant', hair: '#78350f', tunic: '#10b981', apron: '#fef08a', speed: 46,
      path: [{ x: 1770, y: 1660 }, { x: 1770, y: 1420 }, { x: 1580, y: 1420 }, { x: 1580, y: 1660 }],
      lines: ['Tiệm Nội Thất mới về nhiều đèn chùm đẹp lắm!', 'Nghe nói đánh Boss còn rớt kỷ vật trang trí nhà!', 'Một căn phòng ấm cúng giúp tinh thần khoan khoái hẳn.']
    },
    {
      id: 'v5', name: 'Bô Lão Thành Phố', spriteKey: 'villager_elder', hair: '#475569', tunic: '#64748b', apron: '#fbbf24', speed: 40,
      path: [{ x: 1210, y: 780 }, { x: 1390, y: 780 }, { x: 1390, y: 950 }, { x: 1210, y: 950 }],
      lines: ['Đại Thánh Đường mở cửa tự do cho mọi Mạo Hiểm Giả.', 'Ánh sáng từ ô kính màu hôm nay thật rực rỡ!', 'Thành phố Aetheria thật yên bình dưới ánh nắng sớm!']
    },
    {
      id: 'v6', name: 'Cư Dân Khu Tây', spriteKey: 'villager_market', hair: '#7c3aed', tunic: '#8b5cf6', apron: '#f1f5f9', speed: 45,
      path: [{ x: 860, y: 1160 }, { x: 1080, y: 1160 }, { x: 1080, y: 1350 }, { x: 750, y: 1350 }, { x: 750, y: 1160 }],
      lines: ['Căn nhà mới của bạn ở khu Tây trông khang trang quá!', 'Tối đến đèn đường khu này sáng vàng ấm áp lắm.', 'Ghé qua Phòng Riêng trang trí thêm đi nhé!']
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

  /* ---------- 1. STATIC CACHED AETHERIA CITY GROUND + ROADS + WALLS ---------- */
  _getCityBg() {
    if (this._cityBg) return this._cityBg;
    const W = CITY_LAYOUT.w, H = CITY_LAYOUT.h;
    const cv = _makeOffscreen(W, H);
    if (!cv) return null;
    const c = cv.getContext('2d');

    // Warm sunlit grass/meadow courtyard base
    c.fillStyle = '#4e7c44';
    c.fillRect(0, 0, W, H);
    // Subtle seeded grass variation patches
    for (let i = 0; i < 180; i++) {
      const gx = ((i * 397) % (W - 220)) + 110;
      const gy = ((i * 613) % (H - 220)) + 110;
      c.fillStyle = i % 3 === 0 ? '#5c8d4e' : i % 3 === 1 ? '#446f3c' : '#659654';
      c.beginPath(); c.ellipse(gx, gy, 36 + (i % 28), 22 + (i % 16), 0, 0, Math.PI * 2); c.fill();
    }

    // ---- ZONE 4: North Cathedral White-Gold Marble Plaza & Avenue ----
    c.fillStyle = '#e7e2d3';
    c.fillRect(860, 150, 880, 560);
    c.fillStyle = '#dcd4be';
    c.fillRect(1180, 690, 240, 240);
    // Marble tile grid on Cathedral Plaza
    c.strokeStyle = 'rgba(120, 113, 94, 0.25)'; c.lineWidth = 1.5;
    for (let x = 860; x <= 1740; x += 44) { c.beginPath(); c.moveTo(x, 150); c.lineTo(x, 710); c.stroke(); }
    for (let y = 150; y <= 710; y += 44) { c.beginPath(); c.moveTo(860, y); c.lineTo(1740, y); c.stroke(); }
    // Gold-red ceremonial carpet stripe down North Avenue
    c.fillStyle = '#f59e0b';
    c.fillRect(1262, 515, 76, 405);
    c.fillStyle = '#b91c1c';
    c.fillRect(1270, 515, 60, 405);
    c.fillStyle = '#fde68a';
    c.fillRect(1276, 515, 4, 405);
    c.fillRect(1320, 515, 4, 405);
    // Wide Marble Steps leading up to Cathedral Plaza (y: 685..735)
    for (let s = 0; s < 4; s++) {
      c.fillStyle = s % 2 === 0 ? '#f3efe4' : '#ded6c1';
      c.fillRect(1150 - s * 8, 686 + s * 13, 300 + s * 16, 13);
      c.strokeStyle = '#78716c'; c.lineWidth = 1.6;
      c.strokeRect(1150 - s * 8, 686 + s * 13, 300 + s * 16, 13);
    }

    // ---- MAIN COBBLESTONE AVENUES (Crossroads East-West & North-South) ----
    const drawCobbleRoad = (rx, ry, rw, rh) => {
      c.fillStyle = '#8b7f6e';
      c.fillRect(rx, ry, rw, rh);
      c.strokeStyle = '#574e44'; c.lineWidth = 4;
      c.strokeRect(rx, ry, rw, rh);
      // Warm curb stone trim
      c.fillStyle = '#a89c8a';
      if (rw > rh) { c.fillRect(rx, ry, rw, 8); c.fillRect(rx, ry + rh - 8, rw, 8); }
      else { c.fillRect(rx, ry, 8, rh); c.fillRect(rx + rw - 8, ry, 8, rh); }
      // Individual cobblestone joints
      c.fillStyle = '#9c907e';
      for (let py = ry + 12; py < ry + rh - 12; py += 26) {
        const off = (Math.floor(py / 26) % 2) * 18;
        for (let px = rx + 12 + off; px < rx + rw - 24; px += 38) {
          c.fillRect(px, py, 26, 16);
        }
      }
    };
    drawCobbleRoad(1195, 920, 210, 1140); // North-South Main Avenue to South Gate
    drawCobbleRoad(540, 1275, 1690, 145); // West-East Main Street
    // East Branch Roads to Eldrin, Borin, Furniture Shop
    drawCobbleRoad(1820, 880, 140, 850);
    drawCobbleRoad(1940, 1310, 320, 115);
    // West Residential Cobble Lanes
    drawCobbleRoad(440, 845, 115, 860);

    // ---- ZONE 1: CENTRAL GUILD SQUARE PLAZA ----
    c.save();
    c.fillStyle = '#c9beab';
    c.strokeStyle = '#574e44'; c.lineWidth = 6;
    c.beginPath(); c.arc(1300, 1150, 275, 0, Math.PI * 2); c.fill(); c.stroke();
    // Decorative compass ring inside plaza
    c.fillStyle = '#dfd5c0';
    c.beginPath(); c.arc(1300, 1150, 220, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#a18c6e'; c.lineWidth = 3;
    c.beginPath(); c.arc(1300, 1150, 155, 0, Math.PI * 2); c.stroke();
    // South Waystone & Co-op Paved Courtyard
    c.fillStyle = '#b4a895';
    c.beginPath(); c.roundRect(1140, 1380, 460, 160, 28); c.fill();
    c.strokeStyle = '#574e44'; c.lineWidth = 4; c.stroke();
    c.restore();

    // ---- ZONE 3: WEST RESIDENTIAL FLOWERBEDS & GARDEN DETAIL ----
    const flowerBeds = [
      { x: 485, y: 1235, w: 80, h: 24 }, { x: 710, y: 1235, w: 80, h: 24 },
      { x: 280, y: 880, w: 130, h: 26 }, { x: 280, y: 1665, w: 130, h: 26 },
      { x: 605, y: 1690, w: 150, h: 26 }
    ];
    const fCols = ['#f472b6', '#fde047', '#c084fc', '#fb7185', '#fef08a'];
    for (const fb of flowerBeds) {
      c.fillStyle = '#5c4033'; c.fillRect(fb.x, fb.y, fb.w, fb.h);
      c.strokeStyle = '#78716c'; c.lineWidth = 3; c.strokeRect(fb.x, fb.y, fb.w, fb.h);
      for (let fx = fb.x + 12; fx < fb.x + fb.w - 8; fx += 18) {
        c.fillStyle = '#22c55e'; c.beginPath(); c.arc(fx, fb.y + fb.h * 0.55, 6, 0, Math.PI * 2); c.fill();
        c.fillStyle = fCols[(fx + fb.y) % fCols.length];
        c.beginPath(); c.arc(fx, fb.y + fb.h * 0.42, 4, 0, Math.PI * 2); c.fill();
      }
    }

    // ---- STONE CITY PERIMETER WALLS & BATTLEMENTS ----
    const b = CITY_LAYOUT.border;
    c.fillStyle = '#334155';
    c.fillRect(0, 0, W, b);
    c.fillRect(0, H - b, W, b);
    c.fillRect(0, 0, b, H);
    c.fillRect(W - b, 0, b, H);

    // Wall top cap & stone blocks
    c.fillStyle = '#64748b';
    c.fillRect(18, 18, W - 36, b - 34);
    c.fillRect(18, H - b + 16, W - 36, b - 34);
    c.fillRect(18, 18, b - 34, H - 36);
    c.fillRect(W - b + 16, 18, b - 34, H - 36);

    // Battlement crenels
    c.fillStyle = '#94a3b8'; c.strokeStyle = INK; c.lineWidth = 3;
    for (let x = 40; x < W - 60; x += 68) {
      c.fillRect(x, b - 28, 36, 22); c.strokeRect(x, b - 28, 36, 22);
      if (x < 1140 || x > 1440) { // Leave South Gate archway open visually!
        c.fillRect(x, H - b + 6, 36, 22); c.strokeRect(x, H - b + 6, 36, 22);
      }
    }
    for (let y = 120; y < H - 120; y += 68) {
      c.fillRect(b - 28, y, 22, 36); c.strokeRect(b - 28, y, 22, 36);
      c.fillRect(W - b + 6, y, 22, 36); c.strokeRect(W - b + 6, y, 22, 36);
    }

    // Corner Stone Watchtowers
    for (const [tx, ty] of [[56, 56], [W - 56, 56], [56, H - 56], [W - 56, H - 56]]) {
      c.fillStyle = '#475569'; c.beginPath(); c.arc(tx, ty, 52, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#1e3a8a'; c.beginPath(); c.arc(tx, ty, 36, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(tx, ty, 8, 0, Math.PI * 2); c.fill(); c.stroke();
    }

    // South Gate Arch Pillars
    c.fillStyle = '#64748b';
    c.fillRect(1145, H - b - 10, 56, b + 10); c.strokeRect(1145, H - b - 10, 56, b + 10);
    c.fillRect(1399, H - b - 10, 56, b + 10); c.strokeRect(1399, H - b - 10, 56, b + 10);

    // Subtle zone floor badges (warm carved stone plaques)
    c.font = '800 13px "Baloo 2", sans-serif';
    c.textAlign = 'center';
    c.fillStyle = 'rgba(20, 16, 31, 0.42)';
    c.fillText('QUẢNG TRƯỜNG MẠO HIỂM GIẢ', 1300, 1345);
    c.fillText('TIỀN SẢNH GIÁO HỘI', 1300, 668);
    c.fillText('KHU NHÀ Ở & TƯ DINH', 640, 1412);
    c.fillText('PHỐ ĐÔNG — LÒ RÈN • THƯ VIỆN • NỘI THẤT', 1970, 1412);

    this._cityBg = cv;
    return cv;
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

    // ---- FLOOR MATERIAL ----
    if (key === 'marble_bright') {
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

    // Default: Aetheria City
    const bg = this._getCityBg();
    if (bg) ctx.drawImage(bg, 0, 0);

    // Animated Guild Square Fountain water basin (floor fallback when city_fountain PNG not yet loaded)
    const f = CITY_LAYOUT.fountain;
    const fImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites.city_fountain : null;
    if (!(fImg && fImg.complete && fImg.naturalWidth > 0)) {
      ctx.save();
      ctx.translate(f.x, f.y);
      this._ink(ctx, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.ellipse(0, 4, 72, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.ellipse(0, 0, 60, 36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.ellipse(0, -1, 52, 30, 0, 0, Math.PI * 2); ctx.fill();
      // Animated concentric ripples
      for (let i = 0; i < 3; i++) {
        const prog = ((time * 0.65 + i * 0.33) % 1);
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - prog) * 0.78})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, -2, 12 + prog * 38, 7 + prog * 21, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Door highlight rings on ground for House & Sanctuary gates
    for (const d of CITY_LAYOUT.doors) {
      const near = game.nearbyInteract && game.nearbyInteract.doorId === d.id;
      const pulse = 1 + Math.sin(time * 4.5) * 0.08;
      ctx.save();
      ctx.fillStyle = near ? 'rgba(253, 224, 71, 0.30)' : 'rgba(253, 224, 71, 0.14)';
      ctx.strokeStyle = near ? '#fde047' : 'rgba(251, 191, 36, 0.6)';
      ctx.lineWidth = near ? 3 : 2;
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 34 * pulse, 15 * pulse, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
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

    // ---- ZONE: AETHERIA CITY ----
    // 1. Buildings (Y-sorted so hero walks behind roofs & in front of walls!)
    for (const b of CITY_LAYOUT.buildings) {
      if (!inView(b.x + b.w / 2, b.y + b.h / 2, Math.max(b.w, b.h))) continue;
      renderList.push({ y: b.sortY, fn: () => this._drawBuilding(ctx, b, time) });
    }

    // 2. Fountain Center Spire & Water Arcs
    const f = CITY_LAYOUT.fountain;
    if (inView(f.x, f.y, 120)) {
      renderList.push({ y: f.y + 4, fn: () => this._drawFountainSpire(ctx, f.x, f.y, time) });
    }

    // 3. Quest Board & Co-op Board
    if (inView(CITY_LAYOUT.questBoard.x, CITY_LAYOUT.questBoard.y, 120)) {
      const qbNear = game.nearbyInteract && game.nearbyInteract.kind === 'quest_board';
      renderList.push({ y: CITY_LAYOUT.questBoard.y + 12, fn: () => this._drawNoticeBoard(ctx, CITY_LAYOUT.questBoard.x, CITY_LAYOUT.questBoard.y, 'BẢNG ỦY THÁC', '#f59e0b', qbNear, time, 'quest_board') });
    }
    if (inView(CITY_LAYOUT.coopBoard.x, CITY_LAYOUT.coopBoard.y, 120)) {
      const cbNear = game.nearbyInteract && game.nearbyInteract.kind === 'coop_board';
      renderList.push({ y: CITY_LAYOUT.coopBoard.y + 12, fn: () => this._drawNoticeBoard(ctx, CITY_LAYOUT.coopBoard.x, CITY_LAYOUT.coopBoard.y, 'TỔ ĐỘI CO-OP', '#38bdf8', cbNear, time, 'coop_board') });
    }

    // 4. Mailbox by Player House
    if (inView(798, 1238, 80)) {
      renderList.push({ y: 1244, fn: () => this._drawMailbox(ctx, 798, 1238) });
    }

    // 5. Low residential fences
    for (const fc of [{ x: 485, y: 1270, w: 85 }, { x: 710, y: 1270, w: 85 }]) {
      if (inView(fc.x + fc.w / 2, fc.y, 90)) {
        renderList.push({ y: fc.y + 14, fn: () => this._drawLowStoneFence(ctx, fc.x, fc.y, fc.w) });
      }
    }

    // 6. Trees, Lamps, Benches, Signposts
    for (const tr of CITY_LAYOUT.trees) {
      if (inView(tr.x, tr.y, 110)) renderList.push({ y: tr.y + 12, fn: () => this._drawCityTree(ctx, tr.x, tr.y, tr.s, time) });
    }
    for (const lm of CITY_LAYOUT.lamps) {
      if (inView(lm.x, lm.y, 100)) renderList.push({ y: lm.y + 8, fn: () => this._drawStreetLamp(ctx, lm.x, lm.y, time) });
    }
    for (const bn of CITY_LAYOUT.benches) {
      if (inView(bn.x, bn.y, 80)) renderList.push({ y: bn.y + 6, fn: () => this._drawStoneBench(ctx, bn.x, bn.y, bn.vert) });
    }
    for (const sp of CITY_LAYOUT.signposts) {
      if (inView(sp.x, sp.y, 120)) renderList.push({ y: sp.y + 8, fn: () => this._drawSignpost(ctx, sp.x, sp.y, sp.lines) });
    }

    // 7. 6 Roaming Villagers (Zero collision, smooth walk bob & casual speech bubbles!)
    for (const v of (game.villagers || [])) {
      if (!inView(v.x, v.y, 90)) continue;
      renderList.push({ y: v.y, fn: () => this._drawVillager(ctx, v, time) });
    }
  },

  /* ---------- FOREGROUND OVERLAY (SUNBEAMS, OVERHEAD CHANDELIERS, DECORATE GHOST, FADE) ---------- */
  drawOverlay(ctx, game, viewRect, time) {
    const zone = game.hubSubZone || 'city';
    if (zone === 'sanctuary') {
      // Diagonal Golden Sunbeams streaming down from high stained glass windows (NO shadowBlur!)
      ctx.save();
      for (const bx of [340, 640, 940]) {
        const pulse = 0.11 + Math.sin(time * 1.4 + bx * 0.01) * 0.03;
        const grd = ctx.createLinearGradient(bx, 110, bx + 120, 620);
        grd.addColorStop(0, `rgba(254, 240, 138, ${pulse * 1.65})`);
        grd.addColorStop(0.6, `rgba(253, 224, 71, ${pulse})`);
        grd.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(bx - 36, 110); ctx.lineTo(bx + 36, 110);
        ctx.lineTo(bx + 185, 650); ctx.lineTo(bx + 35, 650);
        ctx.closePath(); ctx.fill();
      }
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

  /* ==================== BUILDING ARTWORK (2.5D PNG SPRITES + CEL-SHADED FALLBACK) ==================== */
  _drawBuilding(ctx, b, time) {
    const keyMap = {
      cathedral: 'cathedral_facade',
      library: 'eldrin_library',
      forge: 'borin_forge',
      furniture_shop: 'furniture_stall',
      player_house: 'player_house',
      cottage: 'cottage'
    };
    const bKey = keyMap[b.kind];
    const bImg = (bKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites[bKey] : null;
    if (bImg && bImg.complete && bImg.naturalWidth > 0) {
      const { x, y, w, h } = b;
      const cx = x + w / 2;
      const aspect = bImg.naturalWidth / Math.max(1, bImg.naturalHeight);
      const drawW = b.kind === 'cathedral' ? Math.round(w * 0.88) : Math.round(w * 1.18);
      const drawH = Math.round(drawW / aspect);
      const baseY = b.kind === 'cathedral' ? (y + h + 22) : (y + h + 14);
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(bImg) : bImg;

      ctx.save();
      // Soft ambient ground shadow underneath building footprint
      ctx.fillStyle = 'rgba(15, 10, 28, 0.30)';
      ctx.beginPath();
      ctx.ellipse(cx, y + h - 2, drawW * 0.44, b.kind === 'cathedral' ? 30 : 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.drawImage(fastImg, cx - drawW / 2, baseY - drawH, drawW, drawH);

      // Subtle living city accents on PNG buildings (no shadowBlur!)
      if (b.kind === 'cathedral') {
        // Gentle golden light shimmer on cathedral entrance archway
        ctx.fillStyle = `rgba(254, 240, 138, ${0.24 + Math.sin(time * 3.2) * 0.1})`;
        ctx.beginPath(); ctx.ellipse(cx, y + h - 38, 42, 22, 0, 0, Math.PI * 2); ctx.fill();
      } else if (b.kind === 'forge') {
        // Rising ember sparks above Borin's furnace
        for (let e = 0; e < 4; e++) {
          const ep = (time * 1.25 + e * 0.25) % 1;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(cx - 28 + Math.sin(time * 7 + e * 3) * 12, baseY - drawH * 0.45 - ep * 34, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        this._drawBuildingSign(ctx, cx, baseY - drawH + 14, '⚒️ LÒ RÈN BORIN', '#fdba74');
      } else if (b.kind === 'library') {
        this._drawBuildingSign(ctx, cx, baseY - drawH + 14, '📖 THƯ VIỆN ELDRIN', '#93c5fd');
      } else if (b.kind === 'furniture_shop') {
        this._drawBuildingSign(ctx, cx, baseY - drawH + 14, '🛋️ TIỆM NỘI THẤT', '#fde047');
      } else if (b.kind === 'player_house') {
        this._drawBuildingSign(ctx, cx, baseY - drawH + 14, '🏠 PHÒNG RIÊNG', '#fde047');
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

    // Neighbor Cottage
    const { x, y, w, h } = b;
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
    ctx.save();
    ctx.font = '900 12px "Baloo 2", sans-serif';
    const tw = Math.max(118, ctx.measureText(text).width + 24);
    ctx.fillStyle = '#1e1b2e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(cx - tw / 2, cy - 12, tw, 24, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(cx - tw / 2 + 2.5, cy - 9.5, tw - 5, 19, 6); ctx.stroke();
    ctx.fillStyle = col; ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy + 4);
    ctx.restore();
  },

  /* ==================== CITY PROPS & SANCTUARY OBJECTS ==================== */
  _drawFountainSpire(ctx, x, y, time) {
    const fImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites.city_fountain : null;
    if (fImg && fImg.complete && fImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(fImg) : fImg;
      const drawW = 192;
      const drawH = Math.round(drawW / (fImg.naturalWidth / Math.max(1, fImg.naturalHeight)));
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(15, 10, 28, 0.30)';
      ctx.beginPath(); ctx.ellipse(0, 28, 86, 36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(fastImg, -drawW / 2, -drawH + 54, drawW, drawH);
      // Subtle animated water sparkle shimmer on basin surface
      for (let i = 0; i < 3; i++) {
        const prog = ((time * 0.65 + i * 0.33) % 1);
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - prog) * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 6, 18 + prog * 44, 9 + prog * 18, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    this._ink(ctx, 2.6);
    // Stone central pedestal & bowl
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-12, -38, 24, 38); ctx.strokeRect(-12, -38, 24, 38);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.ellipse(0, -38, 26, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.ellipse(0, -39, 19, 8, 0, 0, Math.PI * 2); ctx.fill();
    // Top finial
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(0, -54, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 4 Animated parabolic water arcs
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)'; ctx.lineWidth = 2.5;
    for (const dir of [-1, 1]) {
      const sp = Math.sin(time * 7 + dir) * 2;
      ctx.beginPath(); ctx.moveTo(dir * 5, -50); ctx.quadraticCurveTo(dir * 26, -62 + sp, dir * 36, -6); ctx.stroke();
    }
    ctx.restore();
  },

  _drawNoticeBoard(ctx, x, y, title, accent, inRange, time, propKey = null) {
    ctx.save();
    ctx.translate(x, y);
    if (inRange) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.24)';
      ctx.beginPath(); ctx.ellipse(0, 14, 52, 19, 0, 0, Math.PI * 2); ctx.fill();
    }
    const pImg = (propKey && typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites[propKey] : null;
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(pImg) : pImg;
      const drawH = 104;
      const drawW = Math.round(drawH * (pImg.naturalWidth / Math.max(1, pImg.naturalHeight)));
      ctx.fillStyle = 'rgba(15, 10, 28, 0.32)';
      ctx.beginPath(); ctx.ellipse(0, 14, drawW * 0.42, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(fastImg, -drawW / 2, -drawH + 18, drawW, drawH);
      ctx.font = '900 11px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.strokeText(title, 0, -drawH + 10 + Math.sin(time * 3) * 2);
      ctx.fillStyle = accent;
      ctx.fillText(title, 0, -drawH + 10 + Math.sin(time * 3) * 2);
      ctx.restore();
      return;
    }

    this._ink(ctx, 2.6);
    // Wooden posts
    ctx.fillStyle = '#5c361c';
    ctx.fillRect(-34, -26, 10, 42); ctx.strokeRect(-34, -26, 10, 42);
    ctx.fillRect(24, -26, 10, 42); ctx.strokeRect(24, -26, 10, 42);
    // Board backing
    ctx.fillStyle = '#92400e';
    ctx.beginPath(); ctx.roundRect(-42, -62, 84, 52, 5); ctx.fill(); ctx.stroke();
    // Pinned quest parchments
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-34, -54, 20, 26); ctx.strokeRect(-34, -54, 20, 26);
    ctx.fillRect(-10, -52, 22, 28); ctx.strokeRect(-10, -52, 22, 28);
    ctx.fillRect(16, -54, 18, 24); ctx.strokeRect(16, -54, 18, 24);
    // Small roof eave
    ctx.fillStyle = '#451a03';
    ctx.beginPath(); ctx.moveTo(-48, -60); ctx.lineTo(0, -76); ctx.lineTo(48, -60); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Floating label
    ctx.font = '900 11px "Baloo 2", sans-serif'; ctx.textAlign = 'center';
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    ctx.strokeText(title, 0, -82 + Math.sin(time * 3) * 2);
    ctx.fillStyle = accent;
    ctx.fillText(title, 0, -82 + Math.sin(time * 3) * 2);
    ctx.restore();
  },

  _drawMailbox(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.2);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-3, -18, 6, 24); ctx.strokeRect(-3, -18, 6, 24);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.roundRect(-12, -32, 24, 16, [8, 8, 2, 2]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.fillRect(9, -30, 4, 10);
    ctx.restore();
  },

  _drawLowStoneFence(ctx, x, y, w) {
    ctx.save(); this._ink(ctx, 2.2);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(x, y, w, 16); ctx.strokeRect(x, y, w, 16);
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x - 2, y - 4, 12, 22); ctx.strokeRect(x - 2, y - 4, 12, 22);
    ctx.fillRect(x + w - 10, y - 4, 12, 22); ctx.strokeRect(x + w - 10, y - 4, 12, 22);
    ctx.restore();
  },

  _drawCityTree(ctx, x, y, s = 1, time = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(15, 10, 28, 0.28)';
    ctx.beginPath(); ctx.ellipse(0, 12, 30, 11, 0, 0, Math.PI * 2); ctx.fill();

    const tImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.propSprites) ? SpriteMgr.propSprites.tree : null;
    if (tImg && tImg.complete && tImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(tImg) : tImg;
      const drawH = 108;
      const drawW = Math.round(drawH * (tImg.naturalWidth / Math.max(1, tImg.naturalHeight)));
      ctx.rotate(Math.sin(time * 1.6 + x * 0.01) * 0.024);
      ctx.drawImage(fastImg, -drawW / 2, -drawH + 22, drawW, drawH);
      ctx.restore();
      return;
    }

    this._ink(ctx, 2.6);
    const sway = Math.sin(time * 1.8 + x * 0.01) * 2.2;
    // Trunk
    ctx.fillStyle = '#78350f'; ctx.fillRect(-8, -22, 16, 34); ctx.strokeRect(-8, -22, 16, 34);
    // 3-layer Cel-shaded foliage canopy
    ctx.fillStyle = '#15803d';
    ctx.beginPath(); ctx.arc(-16 + sway * 0.5, -32, 22, 0, Math.PI * 2); ctx.arc(16 + sway * 0.5, -32, 22, 0, Math.PI * 2); ctx.arc(sway, -48, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath(); ctx.arc(sway - 4, -50, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.beginPath(); ctx.arc(sway - 8, -56, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  _drawStreetLamp(ctx, x, y, time) {
    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.2);
    const glow = 0.20 + Math.sin(time * 4 + x) * 0.05;
    // Warm amber light pool on ground (NO shadowBlur!)
    ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
    ctx.beginPath(); ctx.ellipse(0, 8, 36, 16, 0, 0, Math.PI * 2); ctx.fill();
    // Iron post
    ctx.fillStyle = '#334155'; ctx.fillRect(-3.5, -52, 7, 58); ctx.strokeRect(-3.5, -52, 7, 58);
    ctx.fillStyle = '#475569'; ctx.fillRect(-8, 0, 16, 7); ctx.strokeRect(-8, 0, 16, 7);
    // Lantern glass
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.roundRect(-9, -68, 18, 18, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.moveTo(-12, -68); ctx.lineTo(0, -78); ctx.lineTo(12, -68); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  _drawStoneBench(ctx, x, y, vert) {
    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.2);
    ctx.fillStyle = '#cbd5e1';
    if (vert) { ctx.fillRect(-10, -24, 20, 48); ctx.strokeRect(-10, -24, 20, 48); }
    else { ctx.fillRect(-26, -10, 52, 20); ctx.strokeRect(-26, -10, 52, 20); }
    ctx.restore();
  },

  _drawSignpost(ctx, x, y, lines) {
    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.2);
    ctx.fillStyle = '#78350f'; ctx.fillRect(-4, -46, 8, 52); ctx.strokeRect(-4, -46, 8, 52);
    ctx.fillStyle = '#b45309';
    ctx.beginPath(); ctx.roundRect(-32, -46, 64, 15, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-28, -28, 56, 15, 3); ctx.fill(); ctx.stroke();
    ctx.font = '800 9px Nunito'; ctx.textAlign = 'center';
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    if (lines && lines[0]) { ctx.strokeText(lines[0], 0, -52); ctx.fillStyle = '#fef3c7'; ctx.fillText(lines[0], 0, -52); }
    ctx.restore();
  },

  _drawMarblePillar(ctx, x, y) {
    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.8);
    ctx.fillStyle = 'rgba(15, 10, 28, 0.25)'; ctx.beginPath(); ctx.ellipse(0, 14, 30, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d6ccb2'; ctx.fillRect(-24, -4, 48, 20); ctx.strokeRect(-24, -4, 48, 20);
    ctx.fillStyle = '#f5f0e2'; ctx.fillRect(-18, -112, 36, 110); ctx.strokeRect(-18, -112, 36, 110);
    ctx.fillStyle = '#e5dcc6'; ctx.fillRect(-8, -110, 6, 106); ctx.fillRect(4, -110, 6, 106);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(-24, -124, 48, 14); ctx.strokeRect(-24, -124, 48, 14);
    ctx.restore();
  },

  _drawOracleStatue(ctx, x, y, time) {
    const sImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.buildingSprites) ? SpriteMgr.buildingSprites.oracle_statue : null;
    if (sImg && sImg.complete && sImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(sImg) : sImg;
      const drawH = 228;
      const drawW = Math.round(drawH * (sImg.naturalWidth / Math.max(1, sImg.naturalHeight)));
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(15, 10, 28, 0.28)';
      ctx.beginPath(); ctx.ellipse(0, 20, 56, 20, 0, 0, Math.PI * 2); ctx.fill();
      // Soft breathing golden radiance around the statue's raised sun orb (NO shadowBlur!)
      const pulse = 1 + Math.sin(time * 3.2) * 0.1;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath(); ctx.arc(0, -drawH + 62, 34 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(fastImg, -drawW / 2, -drawH + 30, drawW, drawH);
      ctx.restore();
      return;
    }

    ctx.save(); ctx.translate(x, y); this._ink(ctx, 2.8);
    // Pedestal base
    ctx.fillStyle = '#d6ccb2'; ctx.beginPath(); ctx.roundRect(-46, -12, 92, 36, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5f0e2'; ctx.beginPath(); ctx.roundRect(-34, -36, 68, 28, 6); ctx.fill(); ctx.stroke();
    // Radiant Holy Oracle Figure
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(-22, -36); ctx.lineTo(-14, -92); ctx.lineTo(14, -92); ctx.lineTo(22, -36); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Spread angel wings
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.moveTo(-14, -84); ctx.quadraticCurveTo(-56, -108, -44, -56); ctx.lineTo(-16, -64); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -84); ctx.quadraticCurveTo(56, -108, 44, -56); ctx.lineTo(16, -64); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Head & floating golden halo
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -106, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const bob = Math.sin(time * 3) * 3;
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(0, -126 + bob, 18, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    // Floating golden orb held at chest
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -72 + bob * 0.5, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  /* ==================== ROAMING VILLAGERS (CEL-SHADED CHIBI 2D + OPTIONAL PNG) ==================== */
  _drawVillager(ctx, v, time) {
    ctx.save();
    ctx.translate(v.x, v.y);
    const bob = v.moving ? Math.abs(Math.sin(time * 9 + v.phase)) * 3.5 : Math.sin(time * 2.5 + v.phase) * 1.2;

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 10, 28, 0.34)';
    ctx.beginPath(); ctx.ellipse(0, 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();

    const sKey = v.spriteKey || 'villager';
    const vImg = (typeof SpriteMgr !== 'undefined' && SpriteMgr.npcSprites)
      ? (SpriteMgr.npcSprites[sKey] || SpriteMgr.npcSprites.villager)
      : null;
    if (vImg && vImg.complete && vImg.naturalWidth > 0) {
      const fastImg = (typeof getFastSprite === 'function') ? getFastSprite(vImg) : vImg;
      ctx.save();
      ctx.translate(0, -bob);
      ctx.scale(v.facing || 1, 1);
      const th = 56, tw = th * (vImg.naturalWidth / Math.max(1, vImg.naturalHeight));
      ctx.drawImage(fastImg, -tw / 2, -th + 16, tw, th);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(0, -bob);
      ctx.scale(v.facing || 1, 1);
      this._ink(ctx, 2.2);
      // Tunic body
      ctx.fillStyle = v.tunic;
      ctx.beginPath(); ctx.roundRect(-10, -4, 20, 18, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = v.apron;
      ctx.fillRect(-5, 0, 10, 13);
      // Chibi head
      ctx.fillStyle = '#ffe0c2';
      ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Hair cap
      ctx.fillStyle = v.hair;
      ctx.beginPath(); ctx.arc(0, -17, 11.4, Math.PI * 0.92, Math.PI * 2.08); ctx.fill(); ctx.stroke();
      // Anime eyes
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-3.5, -13, 1.8, 0, Math.PI * 2); ctx.arc(3.5, -13, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Occasional casual speech bubble
    if (v.bubble && v.bubbleTimer > 0) {
      ctx.font = '800 10px Nunito, sans-serif';
      const tw = Math.min(210, ctx.measureText(v.bubble).width + 18);
      ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-tw / 2, -56, tw, 22, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e1b2e'; ctx.textAlign = 'center';
      ctx.fillText(v.bubble, 0, -41, 198);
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

  /** Crisp 2.5D Cel-Shaded drawing for ALL 28 Furniture Items (ZERO shadowBlur!) */
  drawFurnitureItem(ctx, def, cx, cy, w, h, rot = 0, time = 0, placedObj = null, selected = false) {
    ctx.save();
    ctx.translate(cx, cy);
    if (selected) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 8); ctx.fill(); ctx.stroke();
    }
    this._ink(ctx, 2.4);
    const id = def.id;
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

    // Aetheria City Minimap with Clear Landmark Icons
    const sx = 144 / CITY_LAYOUT.w, sy = 144 / CITY_LAYOUT.h;
    mc.fillStyle = '#3f6a37';
    mc.fillRect(6, 6, 132, 132);
    // Marble Cathedral Plaza & Roads
    mc.fillStyle = '#dfd5c0';
    mc.fillRect(860 * sx, 160 * sy, 880 * sx, 550 * sy);
    mc.fillStyle = '#9c907e';
    mc.fillRect(1195 * sx, 920 * sy, 210 * sx, 1120 * sy);
    mc.fillRect(540 * sx, 1275 * sy, 1690 * sx, 145 * sy);
    mc.beginPath(); mc.arc(1300 * sx, 1150 * sy, 260 * sx, 0, Math.PI * 2); mc.fill();

    // Building blocks
    mc.fillStyle = '#475569';
    for (const b of CITY_LAYOUT.buildings) {
      mc.fillRect(b.x * sx, b.y * sy, Math.max(4, b.w * sx), Math.max(4, b.h * sy));
    }

    // Landmark Icons (🏛️ Thánh Địa, ⚔️ Dịch Chuyển, ⚒️ Borin, 📖 Eldrin, 🛋️ Nội Thất, 🏠 Nhà Riêng)
    const icons = [
      { x: 1300, y: 360,  ic: '🏛️' },
      { x: 1300, y: 1460, ic: '⚔️' },
      { x: 2200, y: 1200, ic: '⚒️' },
      { x: 1980, y: 780,  ic: '📖' },
      { x: 1970, y: 1620, ic: '🛋️' },
      { x: 640,  y: 1120, ic: '🏠' }
    ];
    mc.font = '11px sans-serif';
    mc.textAlign = 'center';
    for (const lm of icons) {
      mc.fillText(lm.ic, lm.x * sx, lm.y * sy + 4);
    }

    this._drawMinimapPlayers(mc, game, sx, sy);
  },

  _drawMinimapPlayers(mc, game, sx, sy) {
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
