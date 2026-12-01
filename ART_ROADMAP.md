# 🎨 ART ROADMAP — CHIẾN DỊCH HOÀN THIỆN ĐỒ HỌA & VFX (AETHERIA CHRONICLES)

> Tuân thủ 100% chuẩn Production Bible: **2D Dark Fantasy Anime Chibi**, viền mực `#14101f` (2.5–3.5px), cel-shading 2–3 lớp, góc nhìn Top-Down 3/4 (~35°–45°), quay chếch PHẢI, không bóng đất tĩnh trong PNG. Kết hợp chiến lược **2 Tầng**:
> - **Tầng 1:** Sinh PNG nền trắng + tách nền BFS Flood-Fill + resize chuẩn vào `assets/` (nếu tool tạo ảnh khả dụng).
> - **Tầng 2:** Offscreen-Cached 2D Cel-Shaded Vector Renderer (cache canvas 2x mịn sắc nét ở 60 FPS) + tự ưu tiên nạp PNG nếu file tồn tại.

---

## BƯỚC 0: QUÉT & BẢO TOÀN ASSET HIỆN CÓ (`assets/`)
- [x] **12/12 Tướng (`assets/heroes/*.png`):** `kael`, `vesper`, `lyra`, `sylvan`, `morwen`, `ragnar`, `freya`, `nova`, `vlad`, `ryujin`, `vance`, `nyx` (`372px` height — bảo toàn nguyên vẹn)
- [x] **6/8 Boss (`assets/bosses/*.png`):** `slime_king`, `treant`, `bone_dragon`, `magma`, `frost_dragon`, `void_lord` (`491–492px` height — bảo toàn nguyên vẹn)
- [x] **4/9 Quái (`assets/mobs/*.png`):** `slime`, `goblin`, `goblin_caravan`, `bat` (`193–252px` — bảo toàn nguyên vẹn)
- [x] **2/5 NPC (`assets/npcs/*.png`):** `eldrin`, `borin` (`372px` height — bảo toàn nguyên vẹn)
- [x] **3/8 Vật thể (`assets/props/*.png`):** `waypoint_hub`, `portal_open`, `portal_locked` (bảo toàn nguyên vẹn)
- [x] **3/7 Ground Tiles (`assets/tiles/*.png`):** `tile_hub`, `tile_ch1_meadow`, `tile_ch2_swamp` (`256×256` seamless — bảo toàn nguyên vẹn)
- [x] **1/24 Vũ khí (`assets/weapons/inferno_blade.png`):** `332×332` góc chéo 45° (bảo toàn nguyên vẹn)
- [x] **1/10 Vật phẩm/Ngọc (`assets/items/gem_ruby.png`):** `186×204` (bảo toàn nguyên vẹn)

---

## ĐỢT 1: 6 BOSS CHƯƠNG & 2 BOSS SỰ KIỆN + HÀO QUANG ĐA PHA
- [x] Bảo toàn 6 PNG Boss Chương (`slime_king`, `treant`, `bone_dragon`, `magma`, `frost_dragon`, `void_lord`)
- [x] Hoàn thiện `assets/bosses/bloodwolf.png` (`474×492`, tách nền BFS, Huyết Lang Ma Vương nổi bật trong Fog of War)
- [x] Hoàn thiện `assets/bosses/mimic_king.png` (`406×492`, tách nền BFS, Vua Rương Quái Vật)
- [x] Khai báo `bloodwolf` và `mimic_king` vào `ASSET_MANIFEST.bosses` + nâng cấp `drawBossPhaseAura` (hào quang Pha 2/Pha 3 xoay 60 FPS & bộ đệm `ArtCache` Offscreen 2x)

## ĐỢT 2: 8 QUÁI THƯỜNG, TRIỆU HỒI & HÀO QUANG ELITE
- [x] Hoàn thiện PNG 5 quái/triệu hồi còn thiếu (`skeleton.png`, `skeleton_ally.png`, `golem.png`, `voidknight.png`, `turret.png`) tách nền BFS Flood-Fill
- [x] Bảo toàn 4 sprite sẵn có (`slime`, `goblin`, `goblin_caravan`, `bat`) + đăng ký đủ 9 mob/summon vào `ASSET_MANIFEST.mobs`
- [x] Nâng cấp Quái Tinh Anh (Elite 1.38x) với vòng hào quang xoay & 3 hạt năng lượng + `drawTurret` (Tháp pháo 3 chân & Drone hộ vệ Nova) + hỗ trợ `skeleton_archer` / `giant` cho Morwen

## ĐỢT 3: 5 NPC TOÀN THÂN & CHÂN DUNG HỘI THOẠI RPG
- [x] Hoàn thiện PNG 3 NPC còn thiếu (`seraphina.png`, `shade.png`, `knight.png` `372px`) + bảo toàn `eldrin.png` & `borin.png` + lò lửa bập bùng & đe sắt Borin + sách cổ bay Eldrin
- [x] Hệ thống tự cắt nửa thân trên sắc nét làm ảnh chân dung trong khung hội thoại RPG (`dlgPortrait` `scale > 1.2`)
- [x] Dấu `!` vàng / `?` xanh nhún nhảy mượt & vòng viền sáng `[F]` khi người chơi áp sát tầm nói chuyện

## ĐỢT 4: NỀN MAP 7 VÙNG ĐẤT, TƯỜNG 2.5D, CỘT & VẬT THỂ SỰ KIỆN
- [x] Nâng cấp Offscreen-Cached Seamless Patterns cho đủ 7 vùng đất (đặc biệt Ch.III–VI & Rift tương phản thấp dịu mắt, bảo toàn `tile_hub`/`tile_ch1_meadow`/`tile_ch2_swamp`)
- [x] Hoàn thiện kiến trúc Tường Mê Cung 2.5D 6 Chương (Top Cap + Front Face 32–36px + bóng đổ + Secret Wall nứt vỡ nổ mảnh + Lockdown Gate hạt sáng tan biến)
- [x] Nâng cấp 4 Cột Đá Điện Boss với **3 trạng thái**: `Nguyên vẹn` → `Nứt vỡ tỏa khói` (`pillarCracked`) → `Đống gạch vụn` + nón che mờ Ult + đồng bộ Co-op `pc`
- [x] Nâng cấp 3 Trụ Phong Ấn (tia liên kết & mảnh vỡ bay về Cổng Boss), 3 PNG mới (`cursed_monolith.png`, `blood_altar.png`, `devil_shrine.png`), `ArtCache` `void_crystal` / `giant_chest` / Props, Lửa Trại có khói & 6 Vật thể Nghi thức Boss riêng từng Chương

## ĐỢT 5: 19 LOẠI VŨ KHÍ, 5 VŨ KHÍ BOSS, 6 Ô TRANG BỊ & NGỌC KHẢM
- [x] Đồ họa nghiêng 45° hướng trên-phải (khớp `inferno_blade.png`) & Offscreen 2x `drawWeaponProp` cho đủ **19 loại vũ khí** & **5 Vũ khí Boss** (`golden_ancient_sword`, `treant_longbow`, `pharaoh_scythe`, `frostheart_orb`, `void_twin_daggers`)
- [x] Đồ họa SVG cel-shading viền `#14101f` cho **5 ô trang bị** (`armor`, `helmet`, `boots`, `ring`, `amulet`/`relic`) & **5 loại Ngọc Khảm** (`gem_ruby.png` sẵn có + `emerald`, `sapphire`, `topaz`, `amethyst`)
- [x] Đồng bộ cầm vũ khí trên tay (bao gồm song cầm `Song Đao` / `Quyền Thủ`) đúng trang bị + hào quang theo 7 bậc hiếm + SVG/Canvas icon sắc nét trong Kho Đồ / Lò Rèn Borin (`craftBossRecipe`)

## ĐỢT 6: NÂNG CẤP VFX CHIÊU THỨC 60 FPS CHO ĐỦ 12 TƯỚNG
- [x] Hệ thống VFX riêng biệt 60 FPS (`drawProjectileVfx`, `drawZoneVfx`, `drawSlashVfx`, `drawBeamVfx`, `playSkillVisual`) cho toàn bộ **12 Tướng** (`kael`, `vesper`, `lyra`, `sylvan`, `morwen`, `ragnar`, `freya`, `nova`, `vlad`, `ryujin`, `vance`, `nyx`)
- [x] Vòng hào quang vàng xoay **25x Combo (Fever Mode)**, tàn ảnh Dash mờ dần, vòng Telegraph Boss xoay đa lớp sắc nét (`drawTelegraphVfx`), Object Pooling mở rộng (`MAX_PARTICLES: 650`, `MAX_FLOATS: 180`) giữ vững 60 FPS kể cả Co-op 4 người
