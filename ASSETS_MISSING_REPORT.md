# BÁO CÁO DANH SÁCH ẢNH CÒN THIẾU TRONG `assets/` — AETHERIA CHRONICLES

> **Mục đích:** Liệt kê toàn bộ hình ảnh còn thiếu đang phải vẽ bằng code Canvas/JS để bạn có thể tự vẽ hoặc tạo thêm ảnh PNG (nền trong suốt), giúp game sinh động và đồng bộ đồ họa hơn.  
> **Thống kê hiện tại (đã cập nhật sau đợt 10 ảnh Boss/Quái mới):** Đang có **58 ảnh PNG** trong `assets/`. Toàn bộ **12/12 Tướng** và **9/9 Boss** đã ĐỦ 100%! Còn thiếu **39 ảnh cốt lõi** (5 quái Ch.V–VI, 2 NPC, vũ khí, trang bị, nền/tường map) và **48 ảnh mở rộng** (Phòng Riêng, công trình Thành Phố, vật thể môi trường).

---

## TỔNG QUAN NHANH THEO THƯ MỤC

| Hạng mục | Thư mục | Đã có | Còn thiếu | Cơ chế nạp ảnh hiện tại |
| :--- | :--- | :---: | :---: | :--- |
| 1. Anh Hùng (Heroes) | `assets/heroes/` | **12** | **0** | ✅ Đã đủ 100% |
| 2. Boss Chương & Sự kiện | `assets/bosses/` | **9** | **0** | ✅ Đã đủ 100% (vừa thêm `vampire_lord.png`!) |
| 3. Quái thường 7 Chương | `assets/mobs/` | **21** | **5** | ⚡ Tự nạp ngay khi thả file vào |
| 4. NPC & Dân làng | `assets/npcs/` | **5** | **2** | ⚡ Tự nạp ngay khi thả file vào |
| 5. Vũ khí (8 hệ + Boss Craft) | `assets/weapons/` | **1** | **10** | 🔧 Thả file + thêm tên vào `ASSET_MANIFEST.weapons` |
| 6. Trang bị & Ngọc khảm | `assets/items/` | **1** | **9** | 🔧 Thả file + thêm tên vào `ASSET_MANIFEST.items` |
| 7. Nền đất (Map Tiles) | `assets/tiles/` | **3** | **6** | 🔧 Thả file + thêm đường dẫn vào `ASSET_MANIFEST.tiles` |
| 8. Tường 2.5D Mê Cung | `assets/walls/` | **0** | **7** | ⚡ Tự nạp ngay khi thả file vào |
| 9. Nội thất & Sàn Phòng Riêng | `assets/furniture/` | **0** | **28** | 🧩 Cần nối loader PNG vào `housing.js` sau khi có ảnh |
| 10. Công trình Thành Phố & Props | `assets/buildings/`, `assets/props/` | **6** | **20** | 🧩 Cần nối loader PNG vào `housing.js` / `renderer.js` |

---

## PHẦN A — ƯU TIÊN CAO (THẢ ẢNH VÀO LÀ GAME TỰ NHẬN NGAY — CÒN 14 ẢNH)

Những file dưới đây đã được lập trình sẵn cơ chế tự nạp trong `js/sprites.js`. Bạn chỉ cần đặt **đúng đường dẫn & tên file** là game sẽ lập tức thay bản vẽ Canvas bằng ảnh PNG của bạn!

### 1. Boss (`assets/bosses/`) — ✅ ĐÃ ĐỦ 9/9 (100%)
- [x] `assets/bosses/vampire_lord.png` — **Bá Tước Huyết Ảnh** (Boss Chương IV — ĐÃ TÍCH HỢP PNG!).

*(9 Boss đã có sẵn PNG: `slime_king.png`, `treant.png`, `bone_dragon.png`, `vampire_lord.png`, `magma.png`, `frost_dragon.png`, `void_lord.png`, `bloodwolf.png`, `mimic_king.png`.)*

---

### 2. Quái thường 7 Chương (`assets/mobs/`) — Đã có 21/26, CHỈ CÒN 5 ẢNH!
*Kích thước khuyến nghị: `128x128` hoặc `256x256` PNG nền trong suốt, mặt hướng về bên phải hoặc chính diện.*

**Chương I — Thảo Nguyên Cổ Đại (✅ ĐỦ 100%):**
- [x] `assets/mobs/slime_grass.png` — **Slime Cỏ** *(Đã có PNG)*
- [x] `assets/mobs/goblin_club.png` — **Goblin Cầm Gậy** *(Đã có PNG)*
- [x] `assets/mobs/goblin_archer.png` — **Goblin Cầm Cung** *(Đã có PNG)*

**Chương II — Đầm Lầy Độc (✅ ĐỦ 100%):**
- [x] `assets/mobs/slime_toxic.png` — **Slime Độc** *(Đã có PNG)*
- [x] `assets/mobs/swamp_crab.png` — **Cua Đầm Lầy** *(Đã có PNG)*
- [x] `assets/mobs/lizardman.png` — **Người Thằn Lằn** *(Đã có PNG)*

**Chương III — Sa Mạc Pharaoh (✅ ĐỦ 100%):**
- [x] `assets/mobs/scorpion.png` — **Bọ Cạp Sa Mạc** *(Đã có PNG)*
- [x] `assets/mobs/desert_assassin.png` — **Sát Thủ Sa Mạc** *(Đã có PNG)*
- [x] `assets/mobs/desert_mage.png` — **Pháp Sư Sa Mạc** *(Đã có PNG)*
- [x] `assets/mobs/scarab.png` — **Quái Vật Bọ Hung** *(Đã có PNG)*

**Chương V — Vùng Núi Hỏa (còn 1 ảnh):**
- [x] `assets/mobs/fire_golem.png` — **Golem Hỏa** *(Đã có PNG)*
- [x] `assets/mobs/fire_lizard.png` — **Thằn Lằn Lửa** *(Đã có PNG)*
- [ ] `assets/mobs/slime_fire.png` — **Slime Hỏa** (slime dung nham cam vàng có đốm lửa).

**Chương VI — Đỉnh Tuyết Vĩnh Cửu (còn 4 ảnh):**
- [ ] `assets/mobs/slime_ice.png` — **Slime Băng** (slime pha lê xanh băng trong suốt, gai băng nhỏ).
- [ ] `assets/mobs/ice_mage.png` — **Pháp Sư Băng** (áo choàng trắng-lam mũ chóp tuyết cầm trượng băng).
- [ ] `assets/mobs/ice_golem.png` — **Golem Băng** (khối băng pha lê khổng lồ vai góc cạnh).
- [ ] `assets/mobs/ice_troll.png` — **Troll Băng** (quái thú lông trắng xám cầm chùy băng lớn).

*(21 quái đã có sẵn PNG: `slime`, `slime_grass`, `goblin`, `goblin_club`, `goblin_archer`, `goblin_caravan`, `slime_toxic`, `swamp_crab`, `lizardman`, `scorpion`, `desert_assassin`, `desert_mage`, `scarab`, `bat`, `skeleton`, `skeleton_ally`, `fire_golem`, `fire_lizard`, `golem`, `voidknight`, `turret`.)*

---

### 3. NPC & Dân làng Thành Phố (`assets/npcs/`) — 2 ảnh
*Kích thước khuyến nghị: `256x256` PNG nền trong suốt.*

- [ ] `assets/npcs/carpenter.png` — **Thợ Mộc Cedric** (Chủ Tiệm Nội Thất Phố Đông — tạp dề da nâu, mũ thợ, cầm búa gỗ).
- [ ] `assets/npcs/villager.png` — **Dân Làng Aetheria** (người dân đi dạo quanh quảng trường; nếu muốn làm 6 dân làng khác nhau thì tạo `villager_1.png`..`villager_6.png` rồi báo nối code).

*(5 NPC đã có sẵn PNG: `eldrin.png`, `borin.png`, `seraphina.png`, `shade.png`, `knight.png`.)*

---

### 4. Tường Mê Cung 2.5D 7 Chương (`assets/walls/`) — 7 ảnh
*Kích thước khuyến nghị: `128x128` hoặc `256x256` PNG liền mạch (tileable), góc nhìn 2.5D có phần mái tường + mặt dựng đá.*

- [ ] `assets/walls/wall_ch1.png` — Tường đá rêu xanh **Chương I (Thảo Nguyên Cổ Đại)**.
- [ ] `assets/walls/wall_ch2.png` — Tường rễ cây & gạch đầm lầy **Chương II (Đầm Lầy Độc)**.
- [ ] `assets/walls/wall_ch3.png` — Tường sa thạch kim tự tháp **Chương III (Sa Mạc Pharaoh)**.
- [ ] `assets/walls/wall_ch4.png` — Tường đá gothic lâu đài đêm **Chương IV (Đảo Ma Cà Rồng)**.
- [ ] `assets/walls/wall_ch5.png` — Tường đá núi lửa hắc diện thạch **Chương V (Vùng Núi Hỏa)**.
- [ ] `assets/walls/wall_ch6.png` — Tường băng tuyết pha lê **Chương VI (Đỉnh Tuyết Vĩnh Cửu)**.
- [ ] `assets/walls/wall_ch7.png` — Tường tinh thể Hư Không tím đen **Chương VII (Vực Thẳm Hư Không)**.

---

## PHẦN B — ƯU TIÊN TRUNG BÌNH (CODE ĐÃ SẴN, CHỈ CẦN THÊM KEY VÀO `ASSET_MANIFEST` — 25 ẢNH)

Khi bạn tạo xong các ảnh dưới đây và đặt vào đúng thư mục, chỉ cần thêm tên file vào `SpriteMgr.ASSET_MANIFEST` trong `js/sprites.js` (hoặc bảo mình cập nhật) là ảnh sẽ hiển thị ngay trên tay Tướng, trên Giá Treo Vũ Khí, trong Kho Đồ và trên sàn bản đồ!

### 5. Vũ khí (`assets/weapons/`) — 10 ảnh
*Kích thước khuyến nghị: `128x128` PNG nền trong suốt, mũi vũ khí hướng thẳng lên trên (góc 12h) để khớp góc xoay khi Tướng vung vũ khí và treo trên Giá Vũ Khí.*

**8 loại vũ khí chuẩn của 12 Tướng:**
- [ ] `assets/weapons/greatsword.png` — **Đại Kiếm** (Kael).
- [ ] `assets/weapons/daggers.png` — **Dao Găm** (Vesper).
- [ ] `assets/weapons/staff.png` — **Trượng** (Lyra, Freya).
- [ ] `assets/weapons/longbow.png` — **Cung** (Sylvan).
- [ ] `assets/weapons/grimoire.png` — **Sách Phép** (Morwen, Vlad, Nyx).
- [ ] `assets/weapons/battle_axe.png` — **Rìu Chiến** (Ragnar).
- [ ] `assets/weapons/revolver.png` — **Súng Lục / Súng Khoa Kỹ** (Nova, Vance).
- [ ] `assets/weapons/gauntlets.png` — **Găng Tay Đấm Bốc** (Ryujin).

**2 vũ khí Boss chế tạo có skin riêng:**
- [ ] `assets/weapons/treant_longbow.png` — **Cung Cổ Thụ** (rèn từ Boss Ch.II).
- [ ] `assets/weapons/void_twin_daggers.png` — **Dao Găm Huyết Ảnh** (rèn từ Boss Ch.IV).

*(Đã có sẵn 1 vũ khí PNG: `inferno_blade.png` — Hỏa Ngục Đại Kiếm.)*

---

### 6. Biểu tượng Trang bị & Ngọc khảm (`assets/items/`) — 9 ảnh
*Kích thước khuyến nghị: `128x128` PNG nền trong suốt.*

**5 ô trang bị Kho Đồ:**
- [ ] `assets/items/armor.png` — **Áo Giáp**.
- [ ] `assets/items/helmet.png` — **Mũ / Nón Giáp**.
- [ ] `assets/items/boots.png` — **Giày Chiến Hài**.
- [ ] `assets/items/ring.png` — **Nhẫn**.
- [ ] `assets/items/relic.png` — **Cổ Vật** (slot `amulet`).

**4 loại Ngọc Khảm còn thiếu:**
- [ ] `assets/items/gem_emerald.png` — **Lục Ngọc** (xanh lá — HP/Tốc đánh).
- [ ] `assets/items/gem_sapphire.png` — **Lam Ngọc** (xanh dương — Giảm hồi chiêu/MP).
- [ ] `assets/items/gem_topaz.png` — **Hoàng Ngọc** (vàng — Chí mạng).
- [ ] `assets/items/gem_amethyst.png` — **Tử Ngọc** (tím — ST Chí mạng/Hút máu).

*(Đã có sẵn 1 item PNG: `gem_ruby.png` — Hồng Ngọc.)*

---

### 7. Nền đất các Chương (`assets/tiles/`) — 6 ảnh
*Kích thước khuyến nghị: `256x256` hoặc `512x512` PNG lát liền mạch (seamless tileable).*

- [ ] `assets/tiles/tile_ch3_desert.png` — Nền cát vàng gợn sóng **Chương III (Sa Mạc Pharaoh)**.
- [ ] `assets/tiles/tile_ch4_vampire.png` — Nền đá lâu đài xanh đêm & thảm cổ **Chương IV (Đảo Ma Cà Rồng)**.
- [ ] `assets/tiles/tile_ch5_volcano.png` — Nền đá núi lửa nứt mạch nham thạch **Chương V (Vùng Núi Hỏa)**.
- [ ] `assets/tiles/tile_ch6_snow.png` — Nền tuyết trắng & băng xanh **Chương VI (Đỉnh Tuyết Vĩnh Cửu)**.
- [ ] `assets/tiles/tile_ch7_void.png` — Nền đá cổ ngữ tinh vân tím **Chương VII (Vực Thẳm Hư Không)**.
- [ ] `assets/tiles/tile_ch8_rift.png` — Nền sàn Vết Nứt Vô Cực **Hầm Ngục Vô Tận (Endless Rift)**.

*(Đã có sẵn 3 nền PNG: `tile_hub.png`, `tile_ch1_meadow.png`, `tile_ch2_swamp.png`.)*

---

## PHẦN C — NÂNG CẤP HOÀN THIỆN TOÀN DIỆN (THAY THẾ CANVAS JS — 48 ẢNH)

Các nhóm dưới đây hiện đang vẽ bằng Canvas 2.5D rất mượt. Nếu bạn làm ảnh PNG theo đúng danh sách tên file bên dưới rồi báo mình, mình sẽ nối loader PNG (tự giữ fallback Canvas cho món nào chưa có ảnh) cực nhanh!

### 8. Nội thất & Sàn Phòng Riêng (`assets/furniture/`) — 28 ảnh
*Kích thước khuyến nghị: `128x128` (đồ 1×1 ô), `256x128` (đồ 2×1 ô), `256x256` (đồ 2×2 ô hoặc thảm lớn), PNG nền trong suốt, góc nhìn Top-Down 3/4.*

**4 món khởi đầu miễn phí:**
- [ ] `assets/furniture/bed_adventurer.png` — Giường Mạo Hiểm Giả (`2×2`)
- [ ] `assets/furniture/table_candle.png` — Bàn Gỗ Có Nến (`2×1`)
- [ ] `assets/furniture/rug_red.png` — Thảm Đỏ Đơn Giản (`3×2`)
- [ ] `assets/furniture/weapon_rack.png` — Giá Treo Vũ Khí rỗng (`2×1` — vũ khí sẽ vẽ đè lên trên!)

**10 món Tiệm Nội Thất (mua bằng Vàng):**
- [ ] `assets/furniture/bookshelf.png` — Kệ Sách Cổ Điển (`2×1`)
- [ ] `assets/furniture/tea_table.png` — Bàn Trà Ấm Áp (`2×1`)
- [ ] `assets/furniture/velvet_chair.png` — Ghế Nhung Quý Tộc (`1×1`)
- [ ] `assets/furniture/warm_fireplace.png` — Lò Sưởi Ấm (`2×1`)
- [ ] `assets/furniture/golden_chandelier.png` — Đèn Chùm Vàng (`2×1`, treo trần)
- [ ] `assets/furniture/flower_pot.png` — Chậu Hoa Nở Rộ (`1×1`)
- [ ] `assets/furniture/potted_tree.png` — Cây Cảnh Mini (`1×1`)
- [ ] `assets/furniture/wall_painting.png` — Tranh Treo Tường (`2×1`, treo tường)
- [ ] `assets/furniture/window_curtains.png` — Rèm Cửa Nhung Đỏ (`2×1`, treo tường)
- [ ] `assets/furniture/royal_carpet.png` — Thảm Hoàng Gia (`4×2`)

**3 chất liệu sàn Phòng Riêng (lát liền mạch `256x256`):**
- [ ] `assets/furniture/floor_wood.png` — Sàn Gỗ Ấm
- [ ] `assets/furniture/floor_marble.png` — Sàn Đá Cẩm Thạch Sáng
- [ ] `assets/furniture/floor_carpet.png` — Sàn Thảm Trải Tối Sang Trọng

**11 Kỷ Vật Trang Trí hiếm rớt từ Boss 7 Chương:**
- [ ] `assets/furniture/drop_flower_swing.png` — Xích Đu Hoa (Ch.I, `2×2`)
- [ ] `assets/furniture/drop_slime_crown_cabinet.png` — Tủ Vương Miện Vua Slime (Ch.I, `2×1`)
- [ ] `assets/furniture/drop_glow_mushroom_lamp.png` — Đèn Nấm Phát Quang (Ch.II, `1×1`)
- [ ] `assets/furniture/drop_ancient_bonsai.png` — Bonsai Cổ Thụ (Ch.II, `2×2`)
- [ ] `assets/furniture/drop_pharaoh_cat.png` — Tượng Mèo Pharaoh (Ch.III, `1×1`)
- [ ] `assets/furniture/drop_bone_dragon_head.png` — Đầu Rồng Xương Treo Tường (Ch.III, `2×1`, treo tường)
- [ ] `assets/furniture/drop_vampire_chandelier.png` — Đèn Chùm Ma Cà Rồng (Ch.IV, `2×1`, treo trần)
- [ ] `assets/furniture/drop_mini_coffin.png` — Quan Tài Mini Trưng Bày (Ch.IV, `2×1`)
- [ ] `assets/furniture/drop_mini_lava_hearth.png` — Lò Dung Nham Mini (Ch.V, `2×1`)
- [ ] `assets/furniture/drop_frost_crystal_statue.png` — Tượng Pha Lê Băng (Ch.VI, `1×2`)
- [ ] `assets/furniture/drop_floating_galaxy_orb.png` — Quả Cầu Ngân Hà Lơ Lửng (Ch.VII, `1×1`)

---

### 9. Công trình Thành Phố Aetheria & Thánh Địa (`assets/buildings/`) — 8 ảnh
*Kích thước khuyến nghị: `512x512` (nhà thường) đến `1024x512` (Đại Thánh Đường), PNG nền trong suốt, góc nhìn Top-Down 2.5D.*

- [ ] `assets/buildings/cathedral_facade.png` — **Đại Thánh Đường Aetheria** (mặt tiền Gothic tháp đôi, cửa kính màu vàng lồng họa tiết hư không).
- [ ] `assets/buildings/eldrin_library.png` — **Thư Viện Học Giả Eldrin** (mái ngói xanh dương, kệ sách ngoài hiên).
- [ ] `assets/buildings/borin_forge.png` — **Lò Rèn Thợ Rèn Borin** (mái gỗ mở, ống khói đá, lò rực lửa & đe sắt).
- [ ] `assets/buildings/furniture_stall.png` — **Tiệm Nội Thất** (mái bạt sọc đỏ-kem, quầy bày bàn ghế/nến/thảm mẫu).
- [ ] `assets/buildings/player_house.png` — **Nhà Riêng của Người Chơi** (mái ngói đỏ rượu sang trọng, cửa sổ sáng đèn, biển "Phòng Riêng").
- [ ] `assets/buildings/cottage.png` — **Nhà Hàng Xóm** (nhà gỗ mái ngói ấm áp cho Khu Tây).
- [ ] `assets/buildings/city_fountain.png` — **Đài Phun Nước Quảng Trường**.
- [ ] `assets/buildings/oracle_statue.png` — **Tượng / Đài Thần Khải** ở giữa Nội Điện Thánh Địa.

---

### 10. Vật thể môi trường bản đồ & Thành Phố (`assets/props/`) — 12 ảnh
*Kích thước khuyến nghị: `128x128` hoặc `256x256` PNG nền trong suốt.*

- [ ] `assets/props/tree.png` — Cây xanh tán rộng (Thành Phố & Ch.I).
- [ ] `assets/props/pinetree.png` — Cây thông phủ tuyết (Ch.VI).
- [ ] `assets/props/mushroom.png` — Nấm khổng lồ phát sáng (Ch.II).
- [ ] `assets/props/cactus.png` — Xương rồng sa mạc (Ch.III).
- [ ] `assets/props/sea_brazier.png` — Đuốc đá cổ / chậu lửa gothic (Ch.IV).
- [ ] `assets/props/crystal.png` — Tinh thể tím Hư Không (Ch.VII & Vết Nứt Vô Cực).
- [ ] `assets/props/rock.png` — Đá tảng rải rác trong mê cung.
- [ ] `assets/props/campfire.png` — Lửa Trại hồi sinh trong mê cung.
- [ ] `assets/props/treasure_chest.png` — Rương Kho Báu trong mê cung.
- [ ] `assets/props/ancient_stele.png` — Bia Đá Cổ (+1 Điểm Kỹ Năng).
- [ ] `assets/props/quest_board.png` — Bảng Ủy Thác Mạo Hiểm Giả ở Quảng Trường.
- [ ] `assets/props/coop_board.png` — Bảng Tổ Đội Co-op ở Quảng Trường.

*(6 Props đã có sẵn PNG: `waypoint_hub.png`, `portal_locked.png`, `portal_open.png`, `cursed_monolith.png`, `blood_altar.png`, `devil_shrine.png`.)*

---

## GỢI Ý LỘ TRÌNH LÀM ẢNH NHANH & HIỆU QUẢ NHẤT

1. **Đợt 1 (Sướng mắt nhất — chiến đấu 7 Chương):** Làm **1 Boss** (`vampire_lord.png`) + **14 Quái thường** (`assets/mobs/*.png`) → Thả vào là **tự thay 100% quái 7 Chương thành ảnh PNG ngay lập tức** không cần sửa code!
2. **Đợt 2 (Thành Phố & Kho Đồ):** Làm **2 NPC** (`carpenter.png`, `villager.png`) + **8 Vũ khí chính** + **5 Trang bị & 4 Ngọc** → Nhìn Kho Đồ, tay nhân vật và Giá Treo Vũ Khí đẹp lên rõ rệt.
3. **Đợt 3 (Bản đồ 7 Chương):** Làm **6 Nền đất** (`assets/tiles/`) + **7 Tường 2.5D** (`assets/walls/`).
4. **Đợt 4 (Phòng Riêng & Kiến trúc Thành Phố):** Làm dần **28 món Nội thất** (`assets/furniture/`) và **8 Công trình Thành Phố** (`assets/buildings/`).

### Lưu ý kỹ thuật để ảnh vào game đẹp nhất
- **Phong cách đồng nhất:** `2D Dark Fantasy Anime Chibi`, góc nhìn **Top-Down 2.5D (3/4)**, viền mực đậm `#14101f`, tô mảng sáng tối Cel-shading.
- **Tách nền sạch:** Xuất định dạng **PNG 32-bit nền trong suốt (transparent)**, tránh viền trắng thừa (nếu tạo ảnh nền trắng có thể chạy script tách nền trước khi bỏ vào `assets/`).
- **Cắt sát chân (crop gọn):** Bỏ khoảng trống thừa quá lớn quanh nhân vật/đồ vật để tỷ lệ hiển thị và bóng đổ dưới chân khớp tự nhiên nhất.
