# 🗺️ ROADMAP — AETHERIA CHRONICLES (AUTONOMOUS MARATHON)

## Giai đoạn 1: Kiến trúc, Bảo mật & Build Obfuscation
- [x] Tạo `package.json` và `vite.config.js` tắt hoàn toàn sourcemap (`sourcemap: false`) và tích hợp `rollup-plugin-obfuscator` mức trung bình bảo toàn 60 FPS Canvas.
- [x] Tạo module `js/security.js`: chặn chuột phải, `F12`, `Ctrl+Shift+I`, `Ctrl+Shift+J`, `Ctrl+Shift+C`, `Ctrl+U` và cung cấp `secureSave(key, data)` / `secureLoad(key)` (Base64 + XOR + Checksum chống sửa `localStorage`).
- [x] Tích hợp `Security.secureSave` / `Security.secureLoad` vào `Account` (`js/state.js`) có hỗ trợ tự động di chuyển Save cũ hợp lệ và cảnh báo khi dữ liệu bị sửa trái phép.

## Giai đoạn 2: Phân chia 7 Map Độc Lập (Instanced Maps)
- [x] Tách 1 Thánh Địa An Toàn (Hub `1800×1800`) và 6 Map chiến đấu theo chương (`3400–3600px`) có biên tự nhiên không thể đi xuyên.
- [x] Cổng Cổ Ngữ (Portal) khóa bằng xiềng xích đến khi hạ Boss chương hoặc đủ cấp, cùng Bàn Đá Dịch Chuyển tại Thánh Địa.
- [x] Chuyển cảnh Fade 0.4s + Banner tên chương + thời tiết/hạt môi trường và nhạc nền Web Audio riêng từng vùng.

## Giai đoạn 3: Hệ thống Vũ Khí theo Lớp & 12 Tướng
- [x] Áp dụng bảng tương thích vũ khí và Vũ Khí Trấn Phái (`★TP`) cho toàn bộ 12 tướng.
- [x] 19 loại vũ khí với tầm đánh, tốc độ và hình dạng đòn đánh khác nhau hoàn toàn.
- [x] Smart Loot 65% đúng hệ tướng đang chơi / 35% hệ khác + cảnh báo đỏ trong Kho Đồ Dùng Chung.

## Giai đoạn 4: Hệ thống 5 NPC & Cốt Truyện 6 Chương
- [x] 5 NPC: Học Giả Eldrin (Cốt truyện + Bestiary), Thợ Rèn Borin (Lò Rèn & Chế tạo Boss), Nữ Tu Sĩ Seraphina (Hồi máu + 3 Phước Lành 10p + Tẩy điểm), Thương Nhân Shade (Chợ đen ngẫu nhiên), Kỵ Sĩ Lạc Lối (Giải cứu + Chìa Vàng).
- [x] Phím `[F]` mở hộp thoại RPG chữ chạy Typewriter + dấu `!` vàng / `?` xanh trên đầu NPC.

## Giai đoạn 5: 5 Sự Kiện Đặc Biệt Khác Biệt Lối Chơi
- [x] Huyết Nguyệt Giáng Lâm (Fog of War đỏ + 20 Huyết Ngọc gọi Boss ẩn Huyết Lang Ma Vương).
- [x] Đấu Trường Phong Ấn (Cột Đá Cổ khóa vòng 500px trong 45s + 3 đợt quái + 2 tia Laser xoay).
- [x] Mưa Thiên Thạch Hư Không (sát thương cả quái & người + phá 3 Tinh Thể Vết Nứt).
- [x] Đoàn Quái Kho Báu & Bẫy Mimic King (3 Goblin rải vàng + Rương Khổng Lồ 50% Mimic).
- [x] Đền Thờ Giao Kèo Ác Quỷ (3 lời nguyền đổi thưởng cực đại trong 3 phút).

## Giai đoạn 6: Endgame 300 Giờ, Game Feel (Juice), Boss AI Đa Pha & Tối Ưu 60 FPS
- [ ] **Object Pooling (`js/pool.js`)**: Tái sử dụng mảng/đối tượng cho đạn (`projs`), hạt (`particles`) và số sát thương (`floats`) giữ vững 60 FPS khi đông quái.
- [ ] **Bộ Trang Bị (Set Bonus 2/4/6 món)**: 4 Bộ Thánh Vực (*Thánh Quang*, *Huyết Nguyệt*, *Bão Tố*, *Hư Không*) tự gắn vào trang bị Sử Thi trở lên, kích hoạt mốc 2/4/6 cộng chỉ số + hiệu ứng chiến đấu đặc biệt.
- [ ] **Hệ Thống Khảm Ngọc (Socket & Gems)**: Trang bị Tinh Anh trở lên có 1–3 lỗ khảm ngọc; quái/Boss/Rift rơi 5 loại Ngọc (Hồng Ngọc Công, Lục Ngọc Máu, Lam Ngọc Thủ, Hoàng Ngọc Chí Mạng, Tử Ngọc Tốc Đánh); khảm/tháo trực tiếp tại Kho Đồ.
- [ ] **Hầm Ngục Vô Tận (Endless Rift)**: Truy cập qua Bàn Đá Thánh Địa — leo tầng vô hạn (`Tầng 1, 2, 3...`), giới hạn thời gian tiêu diệt Hộ Vệ Tầng, thưởng Ngọc Khảm + Đồ Bộ + Tinh Chất tăng theo tầng.
- [ ] **Thành Tựu (Achievements)**: Bảng thành tựu thưởng chỉ số vĩnh viễn toàn tài khoản & danh hiệu.
- [ ] **Game Feel (Juice) & Boss Phase 2/3**: Hiệu ứng Vỡ Giáp (`Armor Break`), số sát thương nảy vật lý theo lực đánh, hitstop chí mạng, Boss có thêm Giai đoạn 3 Cuồng Nộ (dưới 25% HP) với đòn vòng lửa/tia quét có telegraph rõ ràng.

## Giai đoạn 7: Co-op Online (2–4 Người Chơi — PeerJS WebRTC Không Cần Server)
- [ ] **Module mạng độc lập `net/`**: `net/syncProtocol.js` (nén gói `{x,y,a,hp,st}` tọa độ nguyên), `net/interpolator.js` (Client-Side Prediction + Entity Interpolation Lerp 60 FPS), `net/networkManager.js` (PeerJS WebRTC DataChannel + Google STUN, tải lười khi vào Co-op, giữ Solo 100% offline).
- [ ] **Lobby Phòng Chờ & Mời Bạn Bè**: Nút `🌐 Chơi Co-op` ở Chọn Tướng & Thánh Địa; mã phòng 6 ký tự (`AETH-XXXX`), nút sao chép link mời `?room=AETH-XXXX`, tối đa 4 người, tự nén & đồng bộ ảnh PNG tùy chỉnh (128×128 WebP).
- [ ] **Host-Authoritative 20–25Hz + Dynamic Scaling + Personal Smart Loot**: Host mô phỏng thế giới & phát Snapshot 45ms; Dynamic Scaling theo số người sống (`+65% HP`, `+15% ATK`, `+30% số quái`, `+25% MF` mỗi người thêm); Personal Smart Loot rơi riêng từng máy lưu vào Save cá nhân.
- [ ] **Trọng Thương & Cứu Đồng Đội (Downed & Revive)**: 0 HP → bò chậm đếm ngược 25s + mũi tên chỉ hướng ngoài mép màn hình; đồng đội đứng trong 90px giữ `[F]` 2.5s hồi sinh 50% HP + 2s bất tử; cả đội gục mới về Thánh Địa.
- [ ] **Đồng Bộ Cổng Map, Kỹ Năng Đội & Sự Kiện**: Đếm ngược 5s / sẵn sàng tại cổng (`1/2 người tại cổng`) kéo cả đội qua map; No Friendly Fire + kỹ năng hồi máu/khiên Kael/Seraphina/triệu hồi Morwen chia sẻ đồng đội; đồng bộ Boss & 5 Sự Kiện Đặc Biệt.
- [ ] **Party HUD, Ping (ms), Chat Nhanh (`Enter`) & Vòng Lệnh (`T`)**: Khung tổ đội góc trái + Ping 2s/lần; bong bóng thoại 4s trên đầu; 4 lệnh nhanh (`Cứu tôi!`, `Tập trung Boss!`, `Chờ mặc đồ!`, `Đi qua cổng!`); rớt mạng Host tự lưu đồ Client và đưa về Thánh Địa Solo an toàn.
