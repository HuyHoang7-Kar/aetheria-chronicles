# 📜 CHANGELOG — AETHERIA CHRONICLES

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
