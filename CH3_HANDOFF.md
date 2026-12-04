# CH3 HANDOFF — Sa Mạc Pharaoh (Aetheria Chronicles)

## 1. Audit hiện trạng (Chốt Mục A & Mục B)
- Đã hoàn thiện toàn bộ hook Ch.III còn thiếu trong `js/engine.js`, `js/renderer.js` (`ENEMY_PROJ_VFX_META`, tia ngắm vàng `goldTint` cho `shape: 'line'`), và vá `Pools.allocEProj` / `freeEProj` (`js/pool.js:275-289`) truyền & reset `armorPen` / `poisonStacks`.
- Kiểm thử Edge Headless (`--headless=new`): `index.html` boot 0 lỗi, `verify_ch3_ab.html` 16/16 PASS, `verify_event_bosses.html` 29/29 PASS, `.shadowBlur =` assignment = 0.

## 2. Đã hoàn thành `[x]`
- **[x] [MỤC A — Ảnh, Map & Vật phẩm]:**
  * Assets 8/8 PNGs (`assets/bosses/sand_sorcerer.png`, `desert_stalker.png`, `assets/vfx/bosses/boss_proj_sand_spear.png`, `boss_bone_spike.png`, `assets/props/bone_dragon_nest.png`, `stalker_totem.png`, `assets/items/oasis_elixir.png`, `mirage_cloak_charm.png`) + `js/sprites.js:43-67,122-185`.
  * Data & Buff: Boss Chính Ch.III `sand_sorcerer` (`js/data.js:129-130`), `MINIBOSS_DEFS` (`js/data.js:62`), `SPECIAL_ITEMS` `oasis_elixir` & `mirage_cloak_charm` (`js/data.js:1528-1544`), `mirageCloak` (`+20% SPD`, `+15% Né`) tại `js/state.js:1034,1307,1826-1829` & `js/engine.js:5185,10885-10912`.
  * Map & HUD: Nhánh `roomTag = 'MINIBOSS'` (`bone_graveyard`, `stalker_totem`) không trùng `DOMAIN_PORTAL`/`EVENT` (`js/dungeonGenerator.js:1242-1265`), phím `6` (`index.html:499`, `js/engine.js:488`), Mobile `mBtnOasis` (`index.html:646`, `js/mobileControls.js:311,738-748`), `useOasisElixir()` (`js/engine.js:2017-2050`), starter `bone_dragon_nest` & `stalker_totem` (`js/engine.js:2440-2472,3134-3146,7022-7043,7231-7343`), `isStalkerDarknessActive()` (`js/engine.js:7344`), Co-op `bd`/`st` (`js/engine.js:7445-7487`).
- **[x] [MỤC B — Boss Cuối `sand_sorcerer`]:**
  * AI `updateSandSorcererAI` (`js/engine.js:11932-12136`): giữ `bossUlt` P2 (`js/engine.js:7881`), nghỉ `1.4s`/`1.0s`, dùng `leadPos`:
    1. **Phi Giáo Cát:** gồng `0.48s` tia ngắm vàng (`js/renderer.js:4805-4834`) -> 1 giáo (P2: 3 giáo cách `0.26s`), `speed=960`, `2.4x` ATK, xuyên `35% Giáp` (`armorPen: 0.35`, `boss_proj_sand_spear`).
    2. **Cát Lún (`quicksand_zone`):** 2–3 vùng (`R=135`, `5.5s`), hút `95px/s`, chậm `-45%`, tích `>0.55s` trói `root 1.6s` (`js/engine.js:9048-9080`); ưu tiên bắn ngay Phi Giáo Cát khi thấy người chơi bị trói (`findRootedTarget`).
    3. **Bão Cát (`<=70%` & `<=35% HP`):** `sandstormBlind=28s` (mặt nạ offscreen `getSandstormBlindMask()` `~250px` tại `js/renderer.js:180`, vẽ tại `js/engine.js:10814-10829`) + `sandstormBurn=28s` (`4.5% Max HP/s` đốt chuẩn bỏ qua giáp/khiên tại `js/engine.js:5218-5235,5611-5632`). Bình máu thường không giải được; chỉ `oasis_elixir` xóa + fail-safe xóa khi chết/rời phòng/hạ Boss (`js/engine.js:5154-5165,5611-5625`).

## 3. Còn lại `[ ]` (Kèm điểm chèn chính xác cho lượt sau)
- **[ ] [MỤC C — Mini-Boss 1 `bone_dragon` (10p)]:**
  * Viết AI 3 chiêu `updateBoneDragonAI(e, tp, dt, m)` cạnh `updateSandSorcererAI` (`js/engine.js:12136`), gắn vào switch AI (`js/engine.js:10014`) & thêm `'bone_dragon'` vào danh sách bỏ qua AI mặc định (`js/engine.js:10129`):
    1. Hơi thở ma trơi quét `70°` dài `380px` + 3 vệt lửa `bone_fire_trail` chậm `-30%` (tạo handler `bone_fire_trail` trong `zones` loop `js/engine.js:9080`).
    2. Mưa cọc xương `boss_bone_spike` (2 đợt x 4 cọc đón đầu `leadPos`, Xuất Huyết + Vỡ Giáp `4s` + `vfxOnHit` trong `telegraphs` `js/engine.js:9789`).
    3. `<55% HP`: 2 lốc cát `sand_cyclone` (`mob_sand_vortex`, đã có ở `js/engine.js:9082`) + 12 `boss_proj_bone` xoắn ốc.
  * Drop `bone_dragon`: bổ sung vào nhánh `isMiniBoss && e.mType === 'bone_dragon'` (`js/engine.js:5053-5069`) và `coopExtra` (`js/engine.js:4845`): `100%` `1–2x oasis_elixir` + `1–2x miniboss_mat_2` + `4% boss_reset_token` + Vàng + `30%` vũ khí Xanh dương/Tím (`+0`).
- **[ ] [MỤC D — Mini-Boss 2 `desert_stalker` (Phục kích 10p)]:**
  * Kích hoạt phục kích bất ngờ khi đi mê cung Ch.III trong `updateDungeon(dt)` (`js/engine.js:7570-7640`): kiểm tra ngoài phòng Boss/Bí Cảnh/vùng đệm `220px` quanh cổng, không đang respawn `10p` -> tắt đèn + che Minimap + cảnh báo đỏ -> `1.4s` sau gọi `startDesertStalkerEncounter(false)` cách `260px` trên sàn trống (cấm `bossRoom`).
  * Điều chỉnh HP `desert_stalker` (`~0.72x` Rồng Xương) & ATK (`2.2x` Mini-Boss chuẩn) tại `startDesertStalkerEncounter` (`js/engine.js:7293`).
  * Viết `updateDesertStalkerAI(e, tp, dt, m)` (`js/engine.js:12136`, móc tại `10014` & `10129`): (1) Tàng hình `0.65s` -> cảnh báo `0.4s` chém chữ X sau lưng + Xuất Huyết; (2) 2 đường lướt chém `380px` (`speed=900`); (3) `<55% HP`: 2 ảnh ảo ngoài mép tối phi quạt 5 dao đỏ rồi bản thật lao đâm kết liễu.
  * Bóng tối Map: vẽ `GradientSpriteCache.getStalkerDarknessMask()` (`js/renderer.js:197`) `alpha ~0.88` khoét vòng sáng `R=235px` tại `js/engine.js:10829` khi `this.isStalkerDarknessActive()` (`js/engine.js:7344`) + fail-safe tắt khi hạ/chết/đổi map. (Minimap blackout đã sẵn tại `js/renderer.js:4265`).
  * Drop `desert_stalker` (`js/engine.js:5053` & `4845`): `100%` `2x oasis_elixir` + `1–2x miniboss_mat_2` + `6% mirage_cloak_charm` + `4% boss_reset_token` + Vàng + `35%` vũ khí Xanh dương/Tím (`+0`).
- **[ ] [MỤC E — Co-op & Kiểm thử cuối]:**
  * Đồng bộ Host -> Client qua `net/networkManager.js` (`1319-1375`, `1570`, `724`), `net/syncProtocol.js` (`440-444`), `js/engine.js` (`emitPersonalLoot` cho `bone_dragon`/`desert_stalker` ở `4845`, `desert_stalker` ambush + `sdk` snapshot flag) và test Co-op Host/Client đầy đủ.

## 4. Build & Commit
- HEAD trước khi commit: `3fc6b5c`.
- Đã giữ `raw_assets/` untracked theo quy tắc repo (không commit vào git).
