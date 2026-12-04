# CH3 HANDOFF — Sa Mạc Pharaoh (Aetheria Chronicles)

## 1. Audit hiện trạng (Đã xong Mục A, B, C)
- Hoàn thiện trọn vẹn **Mục C (`bone_dragon`)**: AI 3 chiêu, debuff `Xuất Huyết` / `Vỡ Giáp` (`4s`) / `Chậm -30%`, `bone_breath_beam` (`js/renderer.js:4350-4375`) & drop Solo/Co-op (`js/engine.js:4877-4888,5068-5100`).
- Kiểm thử Edge Headless (`--headless=new`): `index.html` boot 0 lỗi, `verify_ch3_c.html` 6/6 PASS, `verify_ch3_ab.html` 16/16 PASS, `verify_event_bosses.html` 29/29 PASS, `.shadowBlur =` assignment = 0.

## 2. Đã hoàn thành `[x]`
- **[x] [MỤC A — Ảnh, Map & Vật phẩm]:** 8 PNGs (`assets/*`), `js/sprites.js:43-67,122-185`, `js/data.js:62,129-130,1528-1544`, `js/dungeonGenerator.js:1242-1265`, `mirageCloak` (`js/state.js:1034,1307,1826-1829`), phím `6` & `mBtnOasis` (`index.html:499,646`, `js/mobileControls.js:311,738-748`, `js/engine.js:488,2017-2050`), starter `bone_dragon_nest`/`stalker_totem`.
- **[x] [MỤC B — Boss Cuối `sand_sorcerer`]:** `updateSandSorcererAI` (`js/engine.js:12034-12233`): `bossUlt` P2, Phi Giáo Cát `0.48s` tia ngắm vàng (`speed=960`, `2.4x`, xuyên `35%` giáp, P2 `3` giáo cách `0.26s`), Cát Lún `quicksand_zone` (`R=135`, `5.5s`, hút `95px/s`, `-45%`, `>0.55s` trói `1.6s` + ưu tiên bắn giáo), Bão Cát `28s` tại `<=70%`/`<=35%` HP + fail-safe, `Pools.allocEProj`/`freeEProj` (`js/pool.js:275-289`).
- **[x] [MỤC C — Mini-Boss 1 `bone_dragon` (10p)]:**
  * AI `updateBoneDragonAI` (`js/engine.js:12235-12387`), dispatch tại `js/engine.js:10115-10116` & `10231`:
    1. **Hơi Thở Ma Trơi (`spectral_breath`):** quét `70°` dài `380px` (`bone_breath_beam` ở `js/engine.js:9253-9301` & `js/renderer.js:4350-4375`) + 3 vệt lửa `bone_fire_trail` chậm `-30%` (`boneFireSlow` ở `js/engine.js:5656,5961,8261,8611,9219`).
    2. **Mưa Cọc Xương (`bone_spike_rain`):** 2 đợt x 4 cọc `boss_bone_spike` đón đầu `leadPos`, `applyPlayerBleed` & `playerArmorBreak` `4s` (`js/engine.js:5306-5312,5355,9763-9768,9885`).
    3. **`<55% HP` (`sand_bone_maelstrom`):** 2 lốc cát `sand_cyclone` (`mob_sand_vortex`, kẹp trong `boneGraveyard.room` tại `js/engine.js:9169`) + 12 `boss_proj_bone` xoắn ốc.
  * Drop (`js/engine.js:5068-5100` & Co-op `coopExtra` `js/engine.js:4877-4888`): `100%` `1–2x oasis_elixir` + `1–2x miniboss_mat_2` + Vàng + `4% boss_reset_token` + `30%` vũ khí Xanh dương (`2`) / Tím (`3`) (`+0`).

## 3. Còn lại `[ ]` (Kèm điểm chèn chính xác cho lượt sau)
- **[ ] [MỤC D — Mini-Boss 2 `desert_stalker` (Phục kích 10p)]:**
  * Kích hoạt phục kích bất ngờ khi đi mê cung Ch.III trong `updateDungeon(dt)` (`js/engine.js:7644-7715`): kiểm tra ngoài phòng Boss/Bí Cảnh/vùng đệm `220px` quanh cổng, không đang respawn `10p` -> tắt đèn + che Minimap + cảnh báo đỏ -> `1.4s` sau gọi `startDesertStalkerEncounter(false)` cách `260px` trên sàn trống (cấm `bossRoom`).
  * Điều chỉnh HP `desert_stalker` (`~0.72x` Rồng Xương) & ATK (`2.2x` Mini-Boss chuẩn) tại `startDesertStalkerEncounter` (`js/engine.js:7367-7416`).
  * Viết `updateDesertStalkerAI(e, tp, dt, m)` cuối `Game` (`js/engine.js:12387`), móc tại `js/engine.js:10116` & `10231`: (1) Tàng hình `0.65s` -> cảnh báo `0.4s` chém chữ X sau lưng + `applyPlayerBleed`; (2) 2 đường lướt chém `380px` (`speed=900`); (3) `<55% HP`: 2 ảnh ảo ngoài mép tối phi quạt 5 dao đỏ rồi bản thật lao đâm kết liễu.
  * Bóng tối Map: vẽ `GradientSpriteCache.getStalkerDarknessMask()` (`js/renderer.js:197`) `alpha ~0.88` khoét vòng sáng `R=235px` tại `js/engine.js:10931` (ngay sau `isSandstormBlind` ở `10916`) khi `this.isStalkerDarknessActive()` (`js/engine.js:7418`) + fail-safe tắt khi hạ/chết/đổi map. (Minimap blackout đã sẵn tại `js/renderer.js:4265`).
  * Drop `desert_stalker`: cập nhật nhánh riêng tại `js/engine.js:5101-5112` & `coopExtra` (`4888`): `100%` `2x oasis_elixir` + `1–2x miniboss_mat_2` + `6% mirage_cloak_charm` + `4% boss_reset_token` + Vàng + `35%` vũ khí Xanh dương/Tím (`+0`).
- **[ ] [MỤC E — Co-op & Kiểm thử cuối]:**
  * Đồng bộ Host -> Client qua `net/networkManager.js` (`1319-1375`, `1570`, `724`), `net/syncProtocol.js` (`440-444`), `js/engine.js` (`desert_stalker` ambush, `playerBleed`/`playerArmorBreak`/`boneFireSlow` Co-op & `sdk` snapshot flag) và test Co-op Host/Client đầy đủ.

## 4. Build & Commit
- Commit trước: `ddfd262` (Mục A + B).
- Ghi chú: Chưa có `node` trên PATH (`NO_NODE`), kiểm tra cú pháp & runtime bằng Microsoft Edge `--headless=new`; giữ `raw_assets/` untracked.
