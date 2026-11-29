# 📜 CHANGELOG — AETHERIA CHRONICLES

## [v7.0] — Đại Tu Netcode Co-op 20Hz Chống Lag & Thiết Kế Lại Màn Hình Mở Đầu, Chọn Tướng 3 Cột, Sảnh Co-op 4 Ô
### 1. Kiến trúc Mạng Co-op Chống Giật Lag & Chống Desync
- **Tách bạch tuyệt đối Host / Client & cấp `netId` số nguyên (`nextNetId++`):** Client tắt 100% spawner, AI quái/Boss, tính sát thương, đạn quái và bộ đếm sự kiện; chỉ đối chiếu thực thể theo đúng `netId` và xóa ngay thực thể không còn trong snapshot.
- **Tách 2 luồng gói tin & nén mảng tối giản (`net/syncProtocol.js`):**
  - **State Snapshot đúng 20Hz (`50ms`)** dưới dạng mảng phẳng toàn số nguyên (`[peerId, x, y, vx, vy, aim, hp, maxHp, shield, flags, heroIdx, weaponCode]`, `[netId, typeIdx, x, y, vx, vy, hp, maxHp, flags]`, `[netId, ownerType, x, y, vx, vy, styleIdx]`) kèm **Interest Management bán kính 1400px** (không gửi particles, số dame hay base64 trong snapshot).
  - **Reliable Instant Events (`t: 'E'`)** gửi tức thì: `CHANGE_MAP`, `BOSS_SPAWN`, `SKILL_CAST`, `VFX_HIT`, `VFX_AOE`, `LOOT`, `TEAM_BUFF`, `DOWNED`, `REVIVED`, `CHAT`.
- **Chống giật hình bằng Prediction 3 mức + Smooth Interpolation (`net/interpolator.js`):**
  - Client tự di chuyển 60 FPS, hiệu chỉnh 3 mức (`< 12px` bỏ qua, `12–180px` kéo mượt, `> 180px` đặt thẳng).
  - Đồng đội, Quái, Boss & Đạn nội suy mượt theo thời gian thực `alpha = 1 - Math.exp(-14 * dt)` kết hợp vận tốc `(vx, vy)`.
- **Bắt tay chuyển map `CHANGE_MAP (mapId + seed)` ↔ `MAP_READY`:** Sinh vật thể bản đồ bằng PRNG theo `seed` đồng bộ 100%, ảnh đại diện PNG tùy chỉnh chỉ nén `<= 96×96 WebP @ 0.7` gửi 1 lần duy nhất lúc vào phòng và lưu cache theo `peerId`.
- **Ổn định kết nối & Chẩn đoán mạng trực tiếp:** Tích hợp bảng đa STUN (Google STUN 0–4 + Cloudflare STUN) cùng kênh WSS MQTT/BroadcastChannel, **Heartbeat mỗi 1.5 giây**, **dọn Client/về Solo an toàn sau 8 giây mất tín hiệu**, và huy hiệu HUD hiện **Ping (ms) • FPS • KB/s** kèm chấm màu (`🟢 <60ms`, `🟡 60–150ms`, `🔴 >150ms`). Chế độ **Solo 100% không gọi hàm mạng**.

### 2. Luồng Mở Đầu & Giao Diện Trực Quan 100% Tiếng Việt
- **Màn Hình Chính (`#titleScreen`):** Nền Canvas Thánh Địa động có nhân vật Chibi & hạt sáng, thẻ Tướng đang chọn, 4 nút hành động rõ cấp độ (`⚔️ VÀO CHƠI NGAY (SOLO)` có phụ đề tiếp tục/mới, `🌐 CHƠI CO-OP`, `🧙 CHỌN NHÂN VẬT & KHO ĐỒ`, `📖 HƯỚNG DẪN & CÀI ĐẶT`), và bảng **Vào Phòng Ngay 1 chạm** khi mở link `?room=XXXX`.
- **Màn Hình Chọn Nhân Vật 3 Cột (`#charSelectScreen`):** Lưới 12 tướng có biểu tượng hệ (trái) • Sân khấu nhân vật động + 4 thanh chỉ số trực quan Sát Thương / Chống Chịu / Tốc Độ / Tầm Đánh (giữa) • Tab Bộ 4 Kỹ Năng & Trang Bị 6 Ô (phải) • Thanh chân trang cố định không cần cuộn.
- **Sảnh Chờ Co-op dễ hiểu trong 5 giây:** 2 thẻ lớn Tạo Phòng / Vào Phòng, trạng thái kết nối 3 bước, **4 ô thành viên (Slot 1–4)** hiện ảnh tướng/trạng thái/Ping và nút **`🔄 Đổi Tướng`** ngay trong sảnh không bị thoát phòng.
- **Hướng Dẫn Tân Thủ & Menu ESC hoàn chỉnh:** Bảng phím dạng keycap trực quan, thanh chỉnh âm lượng SFX/BGM & tùy chọn FPS/Rung màn hình, hộp gợi ý 3 bước tân thủ tại Thánh Địa (tự ẩn sau Chương I), và nút **`🏠 Về Menu Chính`** trong ESC tự lưu Save & ngắt Co-op sạch sẽ.

## [v6.5] — Sửa Toàn Diện Lỗi Người Chơi Thứ 2 (Co-op Client), Auto-Start, Nhắm Quái, Chiến Đấu & Giữ Host Chạy Nền
- **Sửa triệt để tình trạng "Người thứ 2 vào phòng được nhưng chỉ Chủ phòng chơi được":**
  - **Tự động vào trận không bao giờ bị kẹt ở Phòng Chờ:** Khi Chủ phòng tạo phòng ngay trong game hoặc bấm **VÀO THÁNH ĐỊA!**, Co-op tự động kích hoạt (`started = true`); Client nhận bất kỳ gói nào (`W`, `L`, `S`, `M`, `N`) báo trận đang diễn ra sẽ tự vào trận cùng đúng bản đồ của Chủ phòng, đồng thời bổ sung nút **⚔️ VÀO CHIẾN ĐẤU CÙNG ĐỘI!** rõ ràng.
  - **Giữ Chủ phòng chạy nền khi mở 2 tab cùng máy:** Thêm vòng lặp dự phòng `20Hz` khi tab Chủ phòng ẩn (`document.hidden`) để Chrome không làm đóng băng Host, ngăn kẹt nhân vật tại điểm hồi sinh và tránh bị văng sau 15 giây.
  - **Hết giật lùi (Zero Rubberbanding):** Host tiếp nhận tọa độ di chuyển đã kiểm duyệt `(cx, cy)` của Client (vẫn chặn tường biên & rào Cột Đá Phong Ấn), còn `NetInterpolator` chỉ hiệu chỉnh khi có gói snapshot mới cùng bản đồ.
  - **Sửa kẹt hiệu ứng kỹ năng & rung màn hình vô hạn trên Client:** Tách nhánh thực thi kỹ năng `Q / E / R` gọn nhẹ cho Client, cập nhật đầy đủ `slashArcs`, `beams`, `zones`, `shake`, `potCd`, `buffs`, `blessing`, `devilPact` mỗi khung hình.
  - **Tự ngắm, đánh thường & kỹ năng đúng sức mạnh thật của Người chơi 2:** Sửa `Game.getAim()` quét đúng quái đồng bộ từ Host (`NetInterpolator`), bỏ 4 quái ma cục bộ trên Client, sử dụng đúng chỉ số `ATK / Tốc đánh / Tầm đánh / Hệ tướng` của Client trên Host, chốt cờ OR-latch chống rớt phím `Q / E / R / Space`, hiện số sát thương nảy + hạt lửa trúng đòn + chấm xanh đồng đội trên Minimap, đồng bộ hồi máu từ Bình Máu (`H`) / Seraphina / thay trang bị & gửi đề xuất đổi bản đồ từ Bàn Đá Dịch Chuyển (`M`).

## [v6.4] — Viết Lại Hạ Tầng Co-op Online (Pure-JS MQTT-over-WSS Xuyên NAT/4G + BroadcastChannel 2 Tab <1ms)
- **Loại bỏ hoàn toàn PeerJS WebRTC P2P dễ bị chặn bởi NAT/4G/tường lửa** và thay bằng giao thức **MQTT 3.1.1 over Secure WebSocket (`wss://`) viết thuần JavaScript (0 thư viện ngoài, 0 tải CDN)**.
- Hỗ trợ tự động chuyển dự phòng 3 cụm máy chủ công khai toàn cầu (`AETH-` EMQX WSS → `AET2-` HiveMQ WSS → `AET3-` Mosquitto WSS), hoạt động ổn định xuyên mọi Wi-Fi/4G/tường lửa kể cả khi mở file cục bộ.
- Tích hợp song song kênh **BroadcastChannel cục bộ (`<1ms`)** khi chơi/test 2 tab trên cùng máy (tự ngắt kênh dư để không trùng gói rơi đồ), bổ sung nút **📋 Chép Mã** 1 chạm và sửa lỗi mất mã phòng trong thông báo khi quá giờ.

## [v6.3] — Hệ Thống Thanh Mana, Khóa Hồi Sinh Boss 3 Phút Theo Thời Gian Thực, Kho Đồ 200 Ô & Săn Boss Rơi Đồ
- **Khóa hồi sinh Boss đúng 3 phút (`180s`) chống spam triệt để:** Lưu mốc thời gian thực `Account.bossRespawnAt[mapId] = Date.now() + 180000` trực tiếp vào Save (`localStorage`), đảm bảo Boss **không thể** hồi sinh lại sớm dù thoát map, đổi tướng, đổi World Tier hay tải lại trang. Hiển thị đồng hồ đếm ngược `MM:SS` nổi bật ngay giữa màn hình HUD, tại Sào Huyệt Boss và trong Bản Đồ 7 Vùng Đất.
- **Hệ thống Thanh Mana (`MP`) & Tiêu Hao Mana khi dùng chiêu:**
  - Bổ sung thanh Mana xanh dương ngay dưới thanh Máu trên HUD cùng nhãn chi phí `💧 MP` trên 3 nút kỹ năng `Q / E / R` (mờ đi khi thiếu Mana, chặn thi triển khi không đủ MP).
  - Cân bằng Mana tối đa & tốc độ hồi Mana theo hệ tướng và điểm `INT`, đánh thường hồi `+4 MP`, bình máu (`H`) hồi kèm `+45% MP`, về Thánh Địa / gặp Seraphina / Lên Cấp hồi đầy `100% HP & MP`.
- **Mở rộng Kho Đồ lên 200 ô (`MAX_BAG_SIZE = 200`)** (gấp 3,3 lần trước đây) cùng lưới hiển thị rộng 6 cột thoáng mắt và mở rộng túi Ngọc lên 120 viên.
- **Cân bằng tỷ lệ rơi trang bị chuẩn săn Boss:** Đánh **Boss** chắc chắn rơi trang bị chất lượng cao (`3 món Sử Thi+`, Nguyên liệu Boss & Ngọc Khảm); đánh **quái thường / Tinh Anh** giảm tỷ lệ rơi đồ xuống cực hiếm **`0.01%`** (khi nổ kỳ tích `0.01%` rơi ngay đồ **Huyền Thoại+**), tránh tràn rác kho đồ mà vẫn giữ đầy đủ Vàng, EXP & Tinh Chất.

## [v6.2] — Sửa Triệt Để Co-op Online, Chu Kỳ Boss 3 Phút & Hầm Ngục Vô Tận Full-Clear + Sự Kiện Bất Ngờ
- **Chống cache trình duyệt (`?v=6.2`):** Thêm tham số phiên bản cho toàn bộ CSS/JS và cập nhật nhãn hiển thị `v6.2` ngoài màn hình chọn tướng để mọi thay đổi hiển thị ngay trên GitHub Pages mà không bị kẹt cache cũ.
- **Sửa triệt để Chế độ Co-op Online:**
  - Sửa lỗi nghiêm trọng khiến `UI.closeModal()` ghi đè `Game.state = 'SELECT'` sau khi bấm **Bắt Đầu Phiêu Lưu Co-op** từ màn hình chính (làm đơ điều khiển Host/Client).
  - Sửa lỗi race-condition PeerJS khiến gói `HELLO` của Client đến trước sự kiện `open` bị rớt, bổ sung bắt tay 2 chiều (`W` ↔ `H` + tự gửi lại).
  - Thêm chuỗi dự phòng 3 CDN (`jsDelivr`, `cdnjs`, `unpkg`), máy chủ STUN + TURN OpenRelay xuyên tường lửa/NAT, mã hóa `json` ổn định, thông báo trạng thái trực tiếp (`#coopStatusBanner`), đồng bộ thanh máu Boss & điều hướng mục tiêu gần nhất cho đồng đội.
- **Chu kỳ hồi sinh Boss 3 phút/lần (`180s`):** Sửa lỗi Boss hồi sinh tức thì ngay khi vừa chết; áp dụng bộ đếm ngược **03:00 (180 giây)** cho từng map chiến đấu (hiển thị trực tiếp tại Sào Huyệt Boss & trên thanh Buff HUD, tự động triệu hồi lại khi hết 3 phút).
- **Cải tổ Hầm Ngục Vô Tận (`Map 7`):** Để mở Cổng lên tầng kế tiếp, người chơi bắt buộc phải **quét sạch 100% quái vật của tầng**, **vượt qua Sự Kiện Bất Ngờ bắt buộc giữa tầng** (Bẫy Phong Ấn Lazer 18s, Bão 3 Tinh Thể Hư Không, Phục Kích Vua Mimic & Đoàn Goblin, hoặc Lời Nguyền Huyết Nguyệt Song Lang) và **hạ gục Hộ Vệ Tầng**; bổ sung chấm đỏ quái còn sót trên Minimap.

## [v6.1] — Nâng Cấp Đồ Họa Dark Fantasy Chibi, Bộ Sprite PNG & Universal Asset Loader
- Tạo, tách nền trong suốt RGBA (khử viền trắng & cắt khít) và tích hợp 15 tài nguyên đồ họa mới vào `assets/`:
  - 4 Boss chương mới (`slime_king.png`, `bone_dragon.png`, `frost_dragon.png`, `void_lord.png`) — hoàn thiện **6/6 Boss chương chính** có ảnh riêng (cùng `treant.png`, `magma.png`).
  - 4 Quái vật (`slime.png`, `goblin.png`, `goblin_caravan.png`, `bat.png`) với chuyển động nhún/vỗ cánh & tự quay hướng theo mục tiêu.
  - 2 NPC Thánh Địa (`eldrin.png`, `borin.png`) hiển thị cả ngoài bản đồ lẫn chân dung hộp thoại RPG.
  - 3 Vật thể Bản đồ (`waypoint_hub.png`, `portal_locked.png`, `portal_open.png`) kèm hào quang động.
  - 1 Ngọc Khảm (`gem_ruby.png`) và 3 Nền gạch lặp liền mạch 256×256 (`tile_hub.png`, `tile_ch1_meadow.png`, `tile_ch2_swamp.png`).
- Nâng cấp `js/sprites.js` với `ASSET_MANIFEST` chống lỗi 404, hỗ trợ sẵn toàn bộ 67+ slot tài nguyên từ `ART_AND_GAMEPLAY_BIBLE.md` (chỉ cần thêm PNG mới và khai báo tên vào manifest là game tự hiển thị, chưa có sẽ tự dùng đồ họa Canvas dự phòng mượt mà).
- Cập nhật `js/renderer.js`, `js/data.js`, `js/engine.js`, `js/ui.js`, `net/syncProtocol.js`, `net/interpolator.js` (xoay vòng cả 6 Boss tại Endless Rift, hiển thị ảnh trong Bản Đồ 7 Vùng Đất, Sổ Tay Quái Vật & Khảm Ngọc, đồng bộ hướng quái + Goblin Kho Báu trong Co-op).
- Bổ sung tài liệu thiết kế tổng thể `GAME_DESIGN_DOCUMENT.md` và `ART_AND_GAMEPLAY_BIBLE.md`.

## [v6.0] — Chế Độ Co-op Online 2–4 Người Chơi (PeerJS WebRTC — Giai đoạn 7)
- Tách toàn bộ logic mạng vào thư mục `net/` (`syncProtocol.js`, `interpolator.js`, `networkManager.js`), nạp lười PeerJS từ CDN + Google STUN để chế độ Solo chạy 100% offline.
- Thêm Phòng Chờ Co-op (`🌐 Chơi Co-op`) với mã phòng 6 ký tự (`AETH-XXXX`), link mời `?room=AETH-XXXX` tự mở phòng, đồng bộ ảnh tùy chỉnh 128×128 WebP.
- Triển khai Host-Authoritative ~22Hz (`45ms`), Client-Side Prediction + Entity Interpolation Lerp 60 FPS, Dynamic Difficulty Scaling (`+65% HP`, `+15% ATK`, `+30% quái`, `+25% MF` mỗi người thêm), Personal Smart Loot rơi đồ riêng từng máy.
- Thêm cơ chế Trọng Thương 25s + Mũi tên chỉ hướng mép màn hình + Giữ `[F]` 2.5s hồi sinh đồng đội, đếm ngược 5s kéo cả đội qua Cổng Cổ Ngữ, Party HUD + Ping (ms), Chat nhanh (`Enter`) & Vòng Lệnh chiến thuật (`T`), xử lý rớt Host tự lưu đồ về Thánh Địa an toàn.

## [v5.2] — Endgame 300 Giờ, Set Bonus, Khảm Ngọc, Endless Rift & Object Pooling (Giai đoạn 6)
- Thêm `js/pool.js` (Object Pooling cho hạt & số sát thương nảy vật lý theo lực chí mạng).
- Thêm 4 Bộ Trang Bị (mốc 2/4/6 món: Thánh Quang, Huyết Nguyệt, Bão Tố Sét Dây Chuyền, Hư Không Vỡ Giáp).
- Thêm Hệ thống Khảm Ngọc (5 loại Ngọc × 3 cấp, 1–3 lỗ khảm, khảm/tháo ngay trong Kho Đồ).
- Thêm Hầm Ngục Vô Tận (`Map 7 — Endless Rift`) leo tầng vô hạn với Hộ Vệ Tầng 3 giai đoạn và bảng Thành Tựu thưởng chỉ số vĩnh viễn.

## [v5.1] — Bảo Mật Save & Cấu Hình Vite Obfuscator (Giai đoạn 1)
- Tạo `vite.config.js` (`sourcemap: false`, tích hợp `rollup-plugin-obfuscator` mức trung bình tối ưu 60 FPS Canvas) và `package.json`.
- Tạo module `js/security.js` vô hiệu hóa chuột phải / phím DevTools (`F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`) và mã hóa `secureSave`/`secureLoad` bằng Base64 + XOR + checksum FNV-1a kép.
- Tích hợp mã hóa Save trực tiếp vào `Account.save()` / `Account.load()` và xuất/nhập mã Save.

## [v5.0] — Biên Niên Sử 7 Thánh Vực
- Tái cấu trúc thành 7 Instanced Maps (1 Thánh Địa Hub + 6 Chương chiến đấu) có biên tự nhiên, Cổng Cổ Ngữ khóa xiềng xích, chuyển cảnh Fade + Banner, thời tiết và nhạc nền riêng.
- Mở rộng 19 loại vũ khí với lối đánh khác biệt, quy tắc tương thích theo lớp tướng, Vũ Khí Trấn Phái (`★TP`) và Smart Loot (65%/35%).
- Thêm 5 NPC (Eldrin + Sổ Quái Vật, Borin + Lò Rèn Boss, Seraphina + 3 Phước Lành 10p, Shade Chợ Đen, Kỵ Sĩ Lạc Lối) cùng hộp thoại RPG chữ chạy Typewriter (`[F]`).
- Thay thế toàn bộ sự kiện bằng 5 Sự Kiện Đặc Biệt có cơ chế gameplay riêng (Huyết Nguyệt, Đấu Trường Phong Ấn, Mưa Thiên Thạch, Đoàn Kho Báu/Mimic, Giao Kèo Ác Quỷ).

## [v4.0] — Huyền Thoại 12 Đấu Sĩ
- Tích hợp sẵn 12 tướng PNG tách nền, 2 Boss PNG (Cổ Thụ Ma Thần, Ma Vương Dung Nham) và vũ khí Thần Thoại Hỏa Ngục Đại Kiếm.
- Bổ sung Cửa Hàng, Nhiệm Vụ, Combo Fever Mode, Nhạc nền Web Audio và Joystick cảm ứng.
