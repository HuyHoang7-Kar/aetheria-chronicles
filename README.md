# ⚔️ AETHERIA CHRONICLES: BIÊN NIÊN SỬ 7 THÁNH VỰC (v6.0)

Game **2D Action RPG (Solo & Co-op Online 2–4 người)** chạy trực tiếp trên trình duyệt (HTML5 Canvas + Web Audio API + PeerJS WebRTC + Tailwind CSS), sẵn sàng deploy GitHub Pages không cần server riêng!

## ✨ Tính Năng Nổi Bật (v6.0)
- **🌐 Chế Độ Co-op Online (2–4 người — PeerJS WebRTC):**
  - Không cần backend riêng, chế độ Solo vẫn chạy **100% offline**.
  - Mã phòng 6 ký tự (`AETH-XXXX`), **Sao chép Link mời (`?room=AETH-XXXX`)**, đồng bộ ảnh PNG tùy chỉnh (nén 128×128 WebP).
  - Mô hình **Host-Authoritative (~22Hz)** + **Client-Side Prediction** + **Entity Interpolation (Lerp 60 FPS)**.
  - **Dynamic Difficulty Scaling** theo số người sống (`+65% HP`, `+15% ATK`, `+30% số quái`, `+25% May Mắn` mỗi người thêm) & **Personal Smart Loot** rơi đồ riêng từng máy.
  - **Trọng Thương & Cứu Đồng Đội:** 0 HP → bò chậm đếm ngược 25s + mũi tên chỉ hướng ngoài mép màn hình; đồng đội giữ `[F]` trong `2.5s` để cứu (50% HP + 2s bất tử).
  - Đồng bộ Cổng Cổ Ngữ (đếm ngược 5s kéo cả đội), Party HUD + Ping (ms), **Chat nhanh (`Enter`)** & **Vòng lệnh chiến thuật (`T`)**, bảo toàn 100% đồ nếu Host rớt mạng.
- **🛡️ Bảo Mật & Tối Ưu Build:**
  - `js/security.js`: Chặn chuột phải / DevTools (`F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`) và mã hóa Save (`secureSave`/`secureLoad` XOR + Base64 + FNV-1a checksum chống sửa `localStorage`).
  - `vite.config.js`: Tắt hoàn toàn sourcemap (`sourcemap: false`) và tích hợp `rollup-plugin-obfuscator` mức trung bình bảo toàn 60 FPS Canvas.
  - `js/pool.js`: Object Pooling cho hạt & số sát thương nảy vật lý.
- **🌀 Endgame 300 Giờ:** **Hầm Ngục Vô Tận (Endless Rift)** leo tầng vô hạn, **4 Bộ Trang Bị (Set Bonus 2/4/6 món)**, **Hệ Thống Khảm Ngọc (5 loại × 3 cấp)**, **Thành Tựu** thưởng chỉ số vĩnh viễn và **Boss AI 3 Giai Đoạn**.
- **7 Vùng Đất Tách Biệt (Instanced Maps):**
  - **Thánh Địa Aetheria (Hub An Toàn)**: Bàn Đá Dịch Chuyển, Đài Phun Nước và 3 NPC cốt lõi (*Học Giả Eldrin*, *Thợ Rèn Borin*, *Nữ Tu Sĩ Seraphina*).
  - **6 Chương Chiến Đấu riêng biệt** với tường biên tự nhiên không thể đi xuyên, Cổng Cổ Ngữ khóa bằng xiềng xích (mở khi hạ Boss hoặc đủ cấp), chuyển cảnh Fade + Banner chương, thời tiết & nhạc nền Web Audio riêng:
    1. *Chương I — Thảo Nguyên Bình Minh* (Lá bay)
    2. *Chương II — Đầm Lầy Nấm Cổ* (Bào tử nấm • Boss PNG **Cổ Thụ Ma Thần**)
    3. *Chương III — Sa Mạc Pharaoh* (Bão cát)
    4. *Chương IV — Vùng Núi Hỏa Ngục* (Tro lửa • Boss PNG **Ma Vương Dung Nham**)
    5. *Chương V — Đỉnh Tuyết Vĩnh Hằng* (Tuyết rơi • Boss **Băng Long Hoàng Đế**)
    6. *Chương VI — Vực Hư Không* (Hạt hư không • Boss **Chúa Tể Hư Không**)
- **12 Tướng Độc Lập & Hệ Thống Vũ Khí Trấn Phái (19 loại vũ khí):**
  - Ràng buộc vũ khí theo lớp nhân vật, **lối đánh khác biệt theo từng loại vũ khí** (chém vòng cung, đâm thẳng, quét 240°, tia lăng kính, bắn chùm 3 tên, đập chấn động...), **hiệu ứng Trấn Phái độc quyền** và **Smart Loot (65% đúng hệ tướng / 35% hệ khác)**.
- **5 NPC & Hội Thoại Typewriter (`[F] Nói chuyện`):**
  - **Học Giả Eldrin**: Cốt truyện 6 chương + **Sổ Tay Quái Vật (Bestiary)** cộng chỉ số vĩnh viễn.
  - **Thợ Rèn Borin**: Lò Rèn & Chế tạo vũ khí Huyền Thoại / **🔥 Hỏa Ngục Đại Kiếm** từ nguyên liệu Boss.
  - **Nữ Tu Sĩ Seraphina**: Hồi đầy máu miễn phí, **3 Phước Lành Chuyến Đi (10 phút)** & Tẩy điểm Tiềm Năng.
  - **Thương Nhân Bóng Đêm Shade**: Xuất hiện ngẫu nhiên trong các map chiến đấu bán Rương Bí Ẩn & Cổ Vật.
  - **Kỵ Sĩ Lạc Lối**: Sự kiện giải cứu trong map — kể mảnh cốt truyện ẩn & tặng **Chìa Khóa Rương Vàng**.
- **5 Sự Kiện Đặc Biệt có luật chơi riêng:**
  1. **🩸 Huyết Nguyệt Giáng Lâm**: Sương mù đỏ thu hẹp tầm nhìn, gom 20 Huyết Ngọc triệu hồi Boss ẩn **Huyết Lang Ma Vương**.
  2. **⛓️ Đấu Trường Phong Ấn**: Chạm Cột Đá Cổ khóa vòng 500px trong 45s, sống sót 3 đợt quái & né 2 tia Laser xoay tròn.
  3. **☄️ Mưa Thiên Thạch Hư Không**: Thiên thạch nổ gây sát thương lên **cả quái lẫn người**; phá 3 Tinh Thể Vết Nứt để thắng.
  4. **💰 Đoàn Quái Kho Báu & Bẫy Mimic**: Đuổi 3 Goblin rải vàng & mở Rương Khổng Lồ (50% kho báu / 50% Boss **Vua Rương Quái Vật**).
  5. **😈 Giao Kèo Ác Quỷ**: Chọn 1 trong 3 lời nguyền đổi phần thưởng cực lớn trong 3 phút.

## 🎮 Phím Điều Khiển
- `WASD` / Mũi tên / Joystick cảm ứng: Di chuyển
- `F`: Tương tác NPC / Cổng Cổ Ngữ / Bàn Đá / Sự kiện
- `Chuột trái` / `J`: Tấn công • `Space` / `Shift`: Lướt né • `Q / E / R`: Kỹ năng • `H`: Bình Máu
- `I`: Kho Đồ • `K`: Sổ Quái Vật • `L`: Cốt Truyện • `M`: Bản Đồ 7 Vùng Đất • `ESC`: Tạm dừng
