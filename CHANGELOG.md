# 📜 CHANGELOG — AETHERIA CHRONICLES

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
