# 📘 TÀI LIỆU THIẾT KẾ GAME TỔNG THỂ (GAME DESIGN DOCUMENT)
# ⚔️ AETHERIA CHRONICLES: BIÊN NIÊN SỬ 7 THÁNH VỰC (v6.0)

> **Mục đích tài liệu:** Tổng hợp toàn bộ kiến trúc kỹ thuật, cốt truyện, bản đồ, 12 tướng, 19 loại vũ khí, trang bị, quái/Boss, 5 NPC, 5 sự kiện đặc biệt, Endgame, Co-op Online, đồ họa và âm thanh hiện có trong game — giúp bạn dễ dàng nắm toàn cảnh, lên kế hoạch nâng cấp mỹ thuật/VFX, viết thêm cốt truyện hoặc mở rộng gameplay.

---

## MỤC LỤC
1. [Tổng Quan & Kiến Trúc Mã Nguồn](#1-tổng-quan--kiến-trúc-mã-nguồn)
2. [Bối Cảnh Thế Giới, Cốt Truyện 6 Chương & 8 Bản Đồ Tách Biệt](#2-bối-cảnh-thế-giới-cốt-truyện-6-chương--8-bản-đồ-tách-biệt)
3. [Hồ Sơ Chi Tiết 12 Tướng Độc Lập](#3-hồ-sơ-chi-tiết-12-tướng-độc-lập)
4. [Cơ Chế Chiến Đấu, Điều Khiển & Trạng Thái](#4-cơ-chế-chiến-đấu-điều-khiển--trạng-thái)
5. [Hệ Thống 19 Loại Vũ Khí, Trang Bị, Bộ Đồ (Set) & Khảm Ngọc](#5-hệ-thống-19-loại-vũ-khí-trang-bị-bộ-đồ-set--khảm-ngọc)
6. [Quái Vật, Boss Đa Pha & Sổ Tay Quái Vật (Bestiary)](#6-quái-vật-boss-đa-pha--sổ-tay-quái-vật-bestiary)
7. [Hệ Thống 5 NPC & Hội Thoại RPG](#7-hệ-thống-5-npc--hội-thoại-rpg)
8. [5 Sự Kiện Đặc Biệt Có Luật Chơi Riêng](#8-5-sự-kiện-đặc-biệt-có-luật-chơi-riêng)
9. [Hệ Thống Endgame: Endless Rift, World Tier & Thành Tựu](#9-hệ-thống-endgame-endless-rift-world-tier--thành-tựu)
10. [Chế Độ Co-op Online (2–4 Người Chơi — PeerJS WebRTC)](#10-chế-độ-co-op-online-24-người-chơi--peerjs-webrtc)
11. [Định Hướng Đồ Họa, VFX, Âm Thanh & Danh Sách Asset Cần Nâng Cấp](#11-định-hướng-đồ-họa-vfx-âm-thanh--danh-sách-asset-cần-nâng-cấp)
12. [Bảo Mật Save, Build Obfuscator & Mẫu Ý Tưởng Mở Rộng](#12-bảo-mật-save-build-obfuscator--mẫu-ý-tưởng-mở-rộng)

---

## 1. TỔNG QUAN & KIẾN TRÚC MÃ NGUỒN

### 1.1 Thông tin chung
- **Thể loại:** 2D Top-Down Action RPG (Hack & Slash + Loot Grinding + Co-op Online 2–4 người).
- **Phong cách nghệ thuật:** Dark Fantasy Cartoon / Anime Chibi viền mực đen đậm (`#14101f`), màu sắc bão hòa rực rỡ, giao diện thẻ RPG nổi khối (`box-shadow` kiểu comic/cartoon).
- **Nền tảng:** Trình duyệt web PC & Mobile (hỗ trợ chuột/phím và Joystick ảo cảm ứng).
- **Công nghệ cốt lõi:** HTML5 Canvas 2D (`60 FPS`), Tailwind CSS, Web Audio API (âm thanh & nhạc nền sinh tự động không cần file MP3), IndexedDB (lưu skin ảnh người chơi tự nạp), PeerJS WebRTC (Co-op P2P không cần backend), Vite + `rollup-plugin-obfuscator` (build đóng gói chống đọc ngược).
- **Link chạy trực tiếp (GitHub Pages):** `https://huyhoang7-kar.github.io/aetheria-chronicles/`

### 1.2 Cấu trúc thư mục dự án
```text
aetheria-chronicles/
├── index.html                  # Giao diện khung HTML: Canvas, Chọn Tướng, HUD, Hộp Thoại NPC, Co-op Chat/Ping
├── css/
│   └── style.css               # Token giao diện RPG, 7 màu phẩm chất, hiệu ứng Fade 0.4s, Banner chương, Joystick
├── js/
│   ├── security.js             # Chặn chuột phải/DevTools + secureSave/secureLoad (XOR + Base64 + FNV-1a Checksum)
│   ├── data.js                 # Toàn bộ dữ liệu tĩnh: 8 Maps, 12 Heroes, 19 Weapons, Sets, Gems, NPCs, Quests, Bestiary
│   ├── audio.js                # Web Audio SFX (14 âm thanh) + 8 bản nhạc nền procedural theo từng vùng đất
│   ├── pool.js                 # Object Pooling cho hạt hiệu ứng (max 420) & số sát thương nảy vật lý (max 150)
│   ├── sprites.js              # Tải sẵn 15 PNG tách nền + bộ lọc BFS tách nền trắng tự động cho ảnh người chơi nạp
│   ├── state.js                # Account v5/v6 Save/Load, Smart Loot 65/35, tính chỉ số tổng hợp (Set + Ngọc + Bestiary + Thành Tựu)
│   ├── renderer.js             # Vẽ 7 kiểu biên bản đồ, Cổng Cổ Ngữ khóa xích, 5 NPC, 12 Tướng, Boss PNG, 19 Vũ khí, 5 Sự Kiện, Co-op Overlay
│   ├── engine.js               # Vòng lặp 60 FPS, State Machine, di chuyển/va chạm, kỹ năng 12 tướng, Boss 3 pha, Endless Rift, Co-op Host/Client
│   └── ui.js                   # Màn hình Chọn Tướng, Kho Đồ 6 ô + Khảm Ngọc, Hộp Thoại Typewriter, Lò Rèn, Chợ Đen, Lobby Co-op
├── net/
│   ├── syncProtocol.js         # Định dạng gói tin nén ({x,y,a,hp,st}), mã phòng AETH-XXXX, Dynamic Scaling, nén ảnh 128x128 WebP
│   ├── interpolator.js         # Nội suy mượt Lerp 60 FPS cho đồng đội/quái & Client-Side Prediction cho người chơi
│   └── networkManager.js       # Quản lý kết nối PeerJS WebRTC + Google STUN (tải lười khi bật Co-op; Solo 100% offline)
├── assets/
│   ├── heroes/                 # 12 file PNG trong suốt (kael, vesper, lyra, sylvan, morwen, ragnar, freya, nova, vlad, ryujin, vance, nyx)
│   ├── bosses/                 # 2 file Boss PNG trong suốt (treant.png, magma.png)
│   └── weapons/                # 1 file Vũ khí Thần Thoại PNG trong suốt (inferno_blade.png)
├── vite.config.js              # Cấu hình Vite build tắt sourcemap + obfuscator mức trung bình tối ưu 60 FPS
├── package.json                # Khai báo script dev/build/preview và thư viện peerjs/vite/obfuscator
├── ROADMAP.md                  # Checklist tiến độ các giai đoạn phát triển
├── CHANGELOG.md                # Lịch sử phiên bản (v4.0 → v6.0)
└── GAME_DESIGN_DOCUMENT.md     # Tài liệu này
```

### 1.3 Máy trạng thái game (State Machine)
Game chạy **duy nhất 1 vòng lặp `requestAnimationFrame`** với 5 trạng thái tách bạch:
1. `SELECT`: Màn hình chọn 12 tướng, lọc vai trò, xem chiêu, vào Kho Đồ / Sổ Quái / Cốt Truyện / Thành Tựu / Co-op Lobby.
2. `PLAYING`: Chiến đấu thời gian thực 60 FPS (hoặc đi dạo trong Thánh Địa Hub).
3. `DIALOGUE`: Tạm dừng nhận phím di chuyển để chạy hội thoại chữ chạy Typewriter với NPC.
4. `MODAL`: Mở bảng Kho Đồ, Bàn Đá Dịch Chuyển, Lò Rèn Borin, Phước Lành Seraphina, Chợ Đen Shade, Giao Kèo Ác Quỷ, Lobby Co-op, Tạm dừng.
5. `DEAD`: Màn hình gục ngã (chỉ hiện trong chế độ Solo; Co-op chuyển sang trạng thái **Trọng Thương**).

---

## 2. BỐI CẢNH THẾ GIỚI, CỐT TRUYỆN 6 CHƯƠNG & 8 BẢN ĐỒ TÁCH BIỆT

### 2.1 Cốt truyện tổng thể
Hàng trăm năm trước, 6 Thánh Vực trù phú của lục địa **Aetheria** nối liền quanh **Thánh Địa Aetheria**. Khi **Chúa Tể Hư Không** xé toạc không gian tạo ra Vết Nứt Hư Không, 6 vùng đất bị tách rời thành các chiều không gian cô lập, ngăn cách bởi **Cổng Cổ Ngữ** khóa chặt bằng xiềng xích. Hắc khí ăn mòn biến các sinh vật và vị thần bảo hộ xưa (như Cổ Thụ Thần Rừng, Lò Rèn Thần Hỏa) thành những con Boss điên loạn.

Người chơi nhập vai thủ lĩnh dẫn dắt đội hình **12 Đấu Sĩ Huyền Thoại**, xuất phát từ Thánh Địa theo sự dẫn dắt của **Học Giả Eldrin**, từng bước thanh tẩy 6 chương để phá phong ấn và cuối cùng chinh phục **Vực Hư Không** lẫn **Vết Nứt Vô Cực (Endless Rift)**.

### 2.2 Bảng chi tiết 8 Bản Đồ Độc Lập (Instanced Maps)
Mỗi bản đồ có không gian tọa độ riêng, **biên địa hình tự nhiên không thể đi xuyên**, hiệu ứng thời tiết/hạt riêng, tông ánh sáng riêng, nhạc nền Web Audio riêng và bảng quái riêng (không lẫn quái giữa các map). Khi chuyển map qua cổng sẽ có hiệu ứng **tối màn hình Fade 0.4s** + **Banner tên Chương** ở giữa màn hình.

| ID | Chương & Tên Map | Kích thước | Biên địa hình | Thời tiết / Ánh sáng | Cấp độ | Điều kiện mở khóa | Boss & Đồ họa | Nguyên Liệu Boss | Quái bản địa |
| :-: | :--- | :---: | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **0** | **Thánh Địa Aetheria (Hub)** | `1800×1800` | Cột đá cẩm thạch & viền vàng | Hạt ánh sáng vàng nhẹ | An toàn | Mở sẵn | Không có (Hồi máu tự động) | — | Không có (3 NPC: Eldrin, Borin, Seraphina) |
| **1** | **Chương I: Thảo Nguyên Bình Minh** | `3400×3400` | Vách đá & rừng cây | Lá xanh bay, nắng ấm | Lv 1–20 | Mở sẵn | **Vua Slime Hoàng Kim** *(Vẽ Canvas)* | 💛 Tinh Hạch Hoàng Kim | Slime, Goblin |
| **2** | **Chương II: Đầm Lầy Nấm Cổ** | `3600×3600` | Tường rêu & rễ cây độc | Bào tử nấm xanh/tím bay lơ lửng | Lv 20–45 | Hạ Boss Ch.1 hoặc Lv.16 | **Cổ Thụ Ma Thần** *(`treant.png`)* | 🌳 Tâm Mộc Cổ Thụ | Goblin, Dơi Độc, Slime |
| **3** | **Chương III: Sa Mạc Pharaoh** | `3600×3600` | Hẻm núi đá sa thạch | Bão cát vàng thổi ngang | Lv 45–75 | Hạ Boss Ch.2 hoặc Lv.40 | **Rồng Xương Sa Mạc** *(Vẽ Canvas)* | 🦴 Long Cốt Pharaoh | Khô Lâu, Người Đá |
| **4** | **Chương IV: Vùng Núi Hỏa Ngục** | `3600×3600` | Vực dung nham phát sáng | Tro lửa bốc lên, ánh cam rực | Lv 75–115 | Hạ Boss Ch.3 hoặc Lv.70 | **Ma Vương Dung Nham** *(`magma.png`)* | 🔥 Lõi Dung Nham *(rơi 65% Hỏa Ngục Đại Kiếm)* | Người Đá, Hiệp Sĩ Hư Không |
| **5** | **Chương V: Đỉnh Tuyết Vĩnh Hằng** | `3600×3600` | Vách băng nhọn tuyết phủ | Tuyết rơi chéo, ánh xanh lạnh | Lv 115–160 | Hạ Boss Ch.4 hoặc Lv.108 | **Băng Long Hoàng Đế** *(Vẽ Canvas)* | 💎 Tinh Thể Băng Tâm | Người Đá, Dơi, Hiệp Sĩ Hư Không |
| **6** | **Chương VI: Vực Hư Không** | `3600×3600` | Khe nứt tinh vân tím đen | Hạt năng lượng tím bay ngược | Lv 160–240 | Hạ Boss Ch.5 hoặc Lv.150 | **Chúa Tể Hư Không** *(Vẽ Canvas)* | 🌌 Mảnh Hư Không Tối Thượng | Khô Lâu, Hiệp Sĩ Hư Không, Người Đá |
| **7** | **Hầm Ngục Vô Tận (Endless Rift)** | `2400×2400` | Đấu trường khe nứt vũ trụ | Hạt hư không xanh/tím | Leo tầng vô hạn | Mở sẵn tại Bàn Đá Hub | **Hộ Vệ Vết Nứt [Tầng N]** *(Luân phiên Magma / Void)* | 🌌 Mảnh Hư Không + Ngọc Khảm + Đồ Bộ | Tất cả 6 loài quái |

### 2.3 Chuỗi 6 Nhiệm Vụ Chính Tuyến (Học Giả Eldrin)
1. **Chương I — Khởi Nguồn Tai Ương:** Hạ Vua Slime Hoàng Kim → Thưởng `🪙1.200 + ✨160 + Vũ Khí Trấn Phái Sử Thi`.
2. **Chương II — Bào Tử Mục Nát:** Thanh tẩy Cổ Thụ Ma Thần → Thưởng `🪙2.200 + ✨280 + Giáp Huyền Thoại`.
3. **Chương III — Lăng Mộ Bão Cát:** Đánh bại Rồng Xương Sa Mạc → Thưởng `🪙3.400 + ✨420 + Nhẫn Huyền Thoại`.
4. **Chương IV — Ngọn Lửa Lò Rèn Cổ:** Hạ Ma Vương Dung Nham → Thưởng `🔥 HỎA NGỤC ĐẠI KIẾM (Thần Thoại) + 🪙5.000 + ✨600`.
5. **Chương V — Phong Ấn Đỉnh Tuyết:** Tiêu diệt Băng Long Hoàng Đế → Thưởng `🪙7.200 + ✨850 + Cổ Vật Thần Thoại`.
6. **Chương VI — Tận Cùng Hư Không:** Hạ Chúa Tể Hư Không → Thưởng `🌌 Vũ Khí Trấn Phái Nguyên Sơ + 🪙12.000 + ✨1.500` & mở khóa World Tier mới.

*(Ngoài ra mỗi chương 1–6 đều có 1 mảnh cốt truyện ẩn kể bởi **Kỵ Sĩ Lạc Lối** sau khi được giải cứu và lưu lại trong sổ Cốt Truyện).*

---

## 3. HỒ SƠ CHI TIẾT 12 TƯỚNG ĐỘC LẬP

Toàn bộ 12 tướng có cấp độ riêng, điểm tiềm năng riêng (`STR / AGI / INT / VIT`), 6 ô trang bị riêng và dùng chung Kho Đồ 60 ô + Vàng + Tinh Chất + Ngọc + Bestiary/Thành Tựu.

### 3.1 Bảng chỉ số gốc & Vũ khí của 12 Tướng

| # | Tên Tướng | Danh Hiệu & Nhóm Vai Trò | File PNG | HP | ATK | DEF | Crit% | CritDmg | AtkSpd | Spd | Vũ Khí Hợp Lệ | Vũ Khí Trấn Phái (`★TP`) |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :--- | :--- |
| 1 | **Kael** | Hiệp Sĩ Thánh Quang *(Đấu Sĩ)* | `kael.png` | 295 | 27 | 15 | 14 | 170% | 1.24 | 256 | Kiếm Đơn, Đại Kiếm, Thương | **Kiếm Đơn** *(Đòn thứ 3 phóng Sóng Kiếm + Khiên 8% HP)* |
| 2 | **Vesper** | Sát Thủ Bóng Đêm *(Sát Thủ)* | `vesper.png` | 230 | 26 | 9 | 25 | 198% | 1.56 | 282 | Song Đao, Katana, Phi Tiêu | **Song Đao** *(+18% Tốc Đánh + Chí Mạng luôn gây Xuất Huyết)* |
| 3 | **Lyra** | Pháp Sư Nguyên Tố *(Pháp Sư)* | `lyra.png` | 215 | 31 | 8 | 15 | 175% | 1.22 | 250 | Trượng Phép, Sách Ma Thuật, Cầu Pha Lê | **Trượng Phép** *(Đòn đánh thường luôn nổ lan AoE 105px)* |
| 4 | **Sylvan** | Cung Thủ Rừng Xanh *(Xạ Thủ)* | `sylvan.png` | 225 | 25 | 9 | 20 | 186% | 1.48 | 274 | Cung Trường, Nỏ Liên Thanh | **Cung Trường** *(Xuyên 2 mục tiêu + bắn xa >220px tăng +28% ST)* |
| 5 | **Morwen** | Triệu Hồi Sư Tử Linh *(Triệu Hồi)* | `morwen.png` | 240 | 28 | 10 | 14 | 170% | 1.22 | 252 | Lưỡi Hái, Trượng Xương, Lư Hương Linh Hồn | **Lưỡi Hái** *(Đánh trúng giúp Đệ Xương Cuồng Nộ +60% TĐánh, +25% ATK)* |
| 6 | **Ragnar** | Cuồng Chiến Sĩ *(Đấu Sĩ)* | `ragnar.png` | 355 | 30 | 17 | 13 | 172% | 1.08 | 248 | Rìu Chiến, Chùy Khổng Lồ, Đại Kiếm | **Rìu Chiến** *(Hất văng quái mạnh + tăng thêm +15% Hút Máu theo % máu mất)* |
| 7 | **Freya** | Nữ Thần Băng Giá *(Pháp Sư)* | `freya.png` | 255 | 29 | 12 | 16 | 180% | 1.25 | 256 | Cầu Pha Lê, Trượng Phép, Thương | **Cầu Pha Lê** *(Tia pha lê băng xuyên thấu + Làm Chậm + +20% ST)* |
| 8 | **Nova** | Kỹ Sư Cơ Khí *(Triệu Hồi)* | `nova.png` | 245 | 26 | 11 | 18 | 180% | 1.38 | 262 | Súng Plasma, Nỏ Liên Thanh, Súng Lục | **Súng Plasma** *(Mỗi 3 đòn giảm 1s hồi chiêu Tháp Pháo Laser)* |
| 9 | **Vlad** | Lãnh Chúa Huyết Tộc *(Sát Thủ)* | `vlad.png` | 260 | 29 | 11 | 20 | 188% | 1.42 | 272 | Katana, Song Đao, Kiếm Đơn | **Katana** *(Chém bán nguyệt kèm Chảy Máu + hút trực tiếp 2.5% HP)* |
| 10 | **Ryujin** | Long Quyền Sư *(Đấu Sĩ)* | `ryujin.png` | 300 | 28 | 14 | 18 | 185% | 1.50 | 276 | Quyền Thủ, Song Đao, Thương | **Quyền Thủ** *(Đòn thứ 3 bộc phát Hỏa Long Quyền thiêu đốt AoE)* |
| 11 | **Vance** | Thợ Săn Cơ Khí *(Xạ Thủ)* | `vance.png` | 235 | 27 | 10 | 22 | 195% | 1.52 | 268 | Súng Lục, Nỏ Liên Thanh, Cung Trường | **Súng Lục** *(+20% ST Chí Mạng + tăng tốc đạn lên 980px/s)* |
| 12 | **Nyx** | Sứ Giả Hư Không *(Pháp Sư)* | `nyx.png` | 220 | 32 | 9 | 18 | 185% | 1.28 | 262 | Sách Ma Thuật, Cầu Pha Lê, Trượng Phép | **Sách Ma Thuật** *(Bắn thêm cầu thiên hà thứ 3 tự truy đuổi xuyên giáp)* |

### 3.2 Bộ kỹ năng chi tiết (Nội Tại + Q / E / R)
- **Kael:** *Nội tại:* Giảm 12% ST nhận & hồi nhẹ khi đánh trúng. `[Q 4s]` Trảm Thánh Quang (sóng kiếm xuyên 260% ATK) • `[E 7s]` Khiên Thánh Bảo Hộ (Khiên 32% HP + hồi 20% HP + đẩy lùi choáng 185% ATK; Co-op chia sẻ đồng đội!) • `[R 14s]` Thiên Phạt Kiếm Trận (5 Thánh Kiếm giáng liên tiếp 520% ATK).
- **Vesper:** *Nội tại:* +10% Crit & tăng tốc chạy 25% khi hạ quái. `[Q 3.2s]` 5 Phi Tiêu xuyên (165% ATK/tiêu) • `[E 6.5s]` Ảnh Bộ (lướt 215px, phân thân nổ 220% ATK, bất tử 1s, +45% Crit 4s) • `[R 13.5s]` Mưa Kiếm Tử Thần (liên trảm quanh thân 550% ATK).
- **Lyra:** *Nội tại:* -10% hồi chiêu & +15% bán kính phép. `[Q 3.8s]` Cầu Tinh Tú tự tìm nổ AoE (285% ATK) • `[E 7.5s]` Vòng Xoáy Không Gian (hố trọng lực hút quái 3.5s) • `[R 15s]` Mưa Thiên Thạch (5 thiên thạch + Thiêu Đốt 570% ATK).
- **Sylvan:** *Nội tại:* +12% Tốc Đánh & +22 Tốc Chạy. `[Q 3.5s]` Tiễn Xuyên Phá siêu tốc (295% ATK) • `[E 6s]` Nhảy lùi 180px + Bẫy dây leo choáng (225% ATK) • `[R 14s]` Bão Mưa Tên (3s AoE 560% ATK).
- **Morwen:** *Nội tại:* Đòn đánh kèm Độc & cường hóa Đệ Xương. `[Q 3.8s]` 3 Đầu Lâu tự đuổi (155% ATK + Độc) • `[E 9s]` Triệu hồi 3 Chiến Binh Xương (tồn tại 20s, tối đa 6) • `[R 15s]` Vòng Tròn Tử Thần (rút máu AoE 4.5s + hồi máu bản thân).
- **Ragnar:** *Nội tại:* Máu càng thấp tăng tới +60% ATK & +22% Hút Máu. `[Q 4s]` Chém Cuồng Nộ (275% ATK + Chảy Máu) • `[E 8s]` Chiến Hống (choáng 185% ATK + 5s +35% ATK & +18% Hút Máu) • `[R 14s]` Bão Rìu Hủy Diệt (xoay 2.6s chém liên hoàn 590% ATK).
- **Freya:** *Nội tại:* Đòn đánh Làm Chậm; đánh quái bị Đóng Băng tăng +35% ST. `[Q 3.4s]` 3 Thương Băng xuyên + Làm Chậm (185% ATK) • `[E 7.2s]` Kỷ Băng Hà (Đóng Băng 2.4s + Khiên 30% HP) • `[R 14.5s]` Bão Tuyết (4s liên tục đóng băng + 580% ATK).
- **Nova:** *Nội tại:* +15% Giảm Hồi Chiêu; Tháp Pháo kế thừa 100% Crit. `[Q 3.8s]` 3 Tên Lửa tự tìm nổ AoE + Thiêu Đốt (175% ATK) • `[E 8.5s]` Đặt Tháp Pháo Laser bắn tia tự động 20s (tối đa 3 tháp) • `[R 15s]` Pháo Quỹ Đạo vệ tinh quét 2.6s + Thiêu Đốt (620% ATK).
- **Vlad:** *Nội tại:* +12% Hút Máu gốc; hồi máu vượt Max HP chuyển thành Khiên Máu! `[Q 3.5s]` 4 Dơi Huyết tự đuổi + Chảy Máu + hồi máu (165% ATK) • `[E 7s]` Hóa Sương Mù Đỏ bất tử 1.4s lướt qua quái rút máu • `[R 14s]` Huyết Nguyệt Thôn Phệ (560% ATK AoE + hồi 38% Max HP).
- **Ryujin:** *Nội tại:* Đánh trúng tích Long Khí (tối đa 5 tầng = +35% ATK & +25% Tốc Đánh). `[Q 3.4s]` Long Quyền Xung Kích (sóng rồng lửa 270% ATK + Thiêu Đốt) • `[E 6.2s]` Phi Long Hỏa Cước (lao 210px bất tử + choáng 250% ATK) • `[R 13.8s]` Chân Long Gầm Thét (3 đợt chấn động mở rộng 600% ATK + max 5 Long Khí).
- **Vance:** *Nội tại:* Phát thứ 4 chắc chắn 100% Chí Mạng & xuyên toàn bộ mục tiêu. `[Q 3.3s]` Loạt 6 Đạn Bạc quạt hình nón (140% ATK/viên) • `[E 6.2s]` Lộn lùi né đòn + ném 2 Bom nổ chậm (Choáng + Thiêu Đốt) • `[R 14s]` Bão Đạn Bullet-Time xả 18 viên tự tìm mục tiêu trong 2.4s (640% ATK).
- **Nyx:** *Nội tại:* Toàn bộ đòn đánh xuyên 25% giáp địch & Boss. `[Q 3.4s]` 3 Cầu Thiên Hà tự tìm (185% ATK) • `[E 6.4s]` Dịch Chuyển Không Gian 240px nổ 250% ATK ở cả điểm đi và đến • `[R 15s]` Hố Đen hút toàn bộ quái 3.2s rồi phát nổ sụp đổ 650% ATK!

---

## 4. CƠ CHẾ CHIẾN ĐẤU, ĐIỀU KHIỂN & TRẠNG THÁI

### 4.1 Điều khiển (PC & Mobile)
| Thao tác | Phím PC | Cảm ứng / Mobile |
| :--- | :--- | :--- |
| Di chuyển | `WASD` hoặc Phím mũi tên | Joystick ảo góc dưới-trái |
| Đánh thường | `Chuột trái` / `J` / Nút `Tự Đánh` | Nút `⚔️` hoặc bật `Tự Đánh` |
| Lướt né (Bất tử 0.36s) | `Space` / `Shift` | Nút `💨` |
| Kỹ năng | `Q` / `E` / `R` | Nút kỹ năng `Q / E / R` |
| Bình Máu (Hồi 48% HP) | `H` | Nút `🧪` |
| Tương tác NPC / Cổng / Sự kiện / Cứu đồng đội | `F` (hoặc giữ `F` 2.5s để cứu) | Chạm trực tiếp nút nổi `[F]` |
| Menu nhanh | `I` (Túi) • `K` (Sổ Quái) • `L` (Cốt Truyện) • `M` (Bản Đồ) • `ESC` (Tạm dừng) | Nút trên thanh HUD |
| Co-op giao tiếp | `Enter` (Chat bong bóng 4s) • `T` (Vòng lệnh 4 ping nhanh) | Nút tương ứng |

### 4.2 Công thức sát thương & Chiến đấu cốt lõi
- **Giảm sát thương theo Giáp (DEF):** `Hệ số = 100 / (100 + HiệuQuảDEF)` (bảo đảm không bao giờ miễn thương tuyệt đối).
- **Xuyên Giáp cộng dồn:** Nội tại Nyx (`-25%`) + Bộ Hư Không 4 món (`-20%`) + Trạng thái Vỡ Giáp (`-35%`), sàn tối thiểu giữ `15%` giáp gốc.
- **Combo & Fever Mode:** Đánh trúng liên tục trong 3.2s tăng Combo; đạt **`25x`** kích hoạt **🔥 FEVER MODE** (`+15% ATK`, `+10% Tốc Chạy`, hào quang vàng quanh chân).
- **Game Feel (Juice):** Hitstop `22ms` + rung màn hình khi Chí Mạng; số sát thương nảy theo trọng lực qua `Pools.spawnFloat`; nam châm tự hút vật phẩm rơi trong `145px`; mũi tên la bàn đỏ quanh nhân vật chỉ hướng Boss.

### 4.3 7 Hiệu ứng trạng thái (Status Effects)
| Trạng thái | Ký hiệu | Tác dụng |
| :--- | :---: | :--- |
| **Đóng Băng (Freeze)** | Khối băng xanh | Bất động hoàn toàn `2.4s` (Boss `1.1s`); Freya gây thêm `+35%` ST |
| **Làm Chậm (Slow)** | Tông chậm | Giảm 45% tốc độ di chuyển & tốc độ ra đòn của quái (`2.5s`) |
| **Choáng (Stun)** | 3 ngôi sao vàng xoay | Bất động hoàn toàn `1.8s` (Boss `0.7s`) |
| **Thiêu Đốt (Burn)** | 🔥 | Đốt `46% ATK/giây` trong `4s` |
| **Chảy Máu (Bleed)** | 🩸 | Rút `42% ATK/giây` trong `4s` |
| **Trúng Độc (Poison)** | ☠️ | Độc `35% ATK/giây` trong `4s` |
| **Vỡ Giáp (Armor Break)** | 🛡️💥 | Giảm 35% giáp của mục tiêu trong `4s` |

---

## 5. HỆ THỐNG 19 LOẠI VŨ KHÍ, TRANG BỊ, BỘ ĐỒ (SET) & KHẢM NGỌC

### 5.1 Bảng 19 loại vũ khí & Hình dạng đòn đánh
| Loại Vũ Khí | Nhóm | Tầm (px) | Tốc độ | Hệ số ATK | Hình dạng đòn đánh (`shape`) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Kiếm Đơn** | Cận chiến | 142 | 1.14x | 1.18x | Chém vòng cung cân bằng |
| **Đại Kiếm** | Cận chiến | 174 | 0.88x | 1.44x | Chém vòng rộng cực nặng |
| **Thương** | Cận chiến | 196 | 1.06x | 1.24x | Đâm thẳng tia dài xuyên nhiều mục tiêu |
| **Song Đao** | Cận chiến | 116 | 1.54x | 0.88x | Song trảm liên hoàn 2 nhát/lần đánh |
| **Katana** | Cận chiến | 154 | 1.32x | 1.12x | Rút kiếm bán nguyệt sắc bén |
| **Lưỡi Hái** | Cận chiến | 168 | 1.02x | 1.28x | Quét vòng cung rộng 240° |
| **Lư Hương Linh Hồn** | Cận chiến | 235 | 1.16x | 1.10x | Tỏa sóng linh hồn 360° quanh nhân vật |
| **Rìu Chiến** | Cận chiến | 150 | 0.88x | 1.40x | Bổ rìu cực nặng hất văng quái 75px |
| **Chùy Khổng Lồ** | Cận chiến | 158 | 0.82x | 1.48x | Đập đất tạo sóng chấn động AoE + Choáng |
| **Quyền Thủ** | Cận chiến | 112 | 1.56x | 0.92x | Liên quyền 2 đòn tốc độ sấm sét |
| **Phi Tiêu** | Tầm xa | 420 | 1.48x | 0.90x | Phi tiêu tốc độ cao xuyên 3 mục tiêu |
| **Trượng Phép** | Tầm xa | 445 | 1.04x | 1.18x | Cầu nguyên tố phát nổ AoE khi chạm đích |
| **Sách Ma Thuật** | Tầm xa | 425 | 1.18x | 0.80x | Cặp 2 cầu phép tự truy đuổi mục tiêu |
| **Cầu Pha Lê** | Tầm xa | 435 | 1.12x | 1.14x | Tia laser lăng kính xuyên tức thì theo đường thẳng |
| **Cung Trường** | Tầm xa | 495 | 1.28x | 1.06x | Mũi tên tầm cực xa |
| **Nỏ Liên Thanh** | Tầm xa | 410 | 1.38x | 0.62x | Bắn chùm 3 mũi tên hình quạt |
| **Trượng Xương** | Tầm xa | 430 | 1.12x | 1.08x | Đầu lâu tự tìm mục tiêu + Trúng Độc |
| **Súng Lục** | Tầm xa | 455 | 1.44x | 0.96x | Đạn bạc tốc độ cao |
| **Súng Plasma** | Tầm xa | 440 | 1.26x | 1.10x | Đạn năng lượng phát nổ AoE |

### 5.2 6 Ô Trang Bị, 7 Phẩm Chất & Smart Loot
- **6 Ô trang bị riêng mỗi tướng:** Vũ Khí (`ATK`), Áo Giáp (`HP`), Mũ/Nón (`DEF`), Giày (`Tốc Chạy`), Nhẫn (`Chí Mạng %`), Cổ Vật (`ST Chí Mạng %`).
- **7 Phẩm Chất:** `0 Thường` (Trắng, 1 dòng phụ) → `1 Hiếm` (Xanh lá, 2 dòng) → `2 Tinh Anh` (Xanh dương, 3 dòng, 1 lỗ ngọc) → `3 Sử Thi` (Tím, 4 dòng, có Bộ Set, 1 lỗ ngọc) → `4 Huyền Thoại` (Vàng, 5 dòng, 2 lỗ ngọc) → `5 Thần Thoại` (Đỏ, 6 dòng, 3 lỗ ngọc) → `6 Nguyên Sơ` (Cầu vồng tím-xanh, 6 dòng, 3 lỗ ngọc).
- **Smart Loot:** Khi rơi vũ khí, **65%** ra đúng loại vũ khí của tướng đang chơi, **35%** ra vũ khí lớp khác. Đồ khác hệ hiển thị nhãn đỏ `⛔ Không tương thích! Dùng cho: [...]` trong Kho Đồ 60 ô.
- **Cường hóa & Tẩy dòng:** Cường hóa `+0 → +20` (+14% chỉ số chính mỗi cấp), Tẩy dòng phụ (`35 Tinh Chất`), Khóa đồ (`🔒`), Phân giải nhanh lấy Tinh Chất.
- **Vũ khí Thần Thoại Độc Nhất — 🔥 Hỏa Ngục Đại Kiếm (`inferno_blade.png`):** Đại Kiếm (Kael, Ragnar), hiệu ứng độc quyền: mọi đòn gây Thiêu Đốt & mỗi 3 đòn phóng Sóng Lửa Dung Nham `200% ATK`!

### 5.3 4 Bộ Trang Bị (Set Bonus 2 / 4 / 6 món)
| Bộ Trang Bị | Mốc 2 Món | Mốc 4 Món | Mốc 6 Món |
| :--- | :--- | :--- | :--- |
| **Bộ Thánh Quang** | +15% HP & +12% DEF | Mỗi 6s tự tạo Khiên 15% HP | +30% ATK & 20% gây Vỡ Giáp |
| **Bộ Huyết Nguyệt** | +10% Crit & +5% Hút Máu | +45% ST Chí Mạng | Hạ quái hồi 12% HP & +25% TĐánh (4s) |
| **Bộ Bão Tố** | +18% TĐánh & +28 TChạy | +18% Giảm Hồi Chiêu | Mỗi 4 đòn phóng Sét Dây Chuyền (180% ATK lan 3 quái) |
| **Bộ Hư Không** | +22% ATK | Xuyên 20% Giáp | +45% ST kỹ năng Q/E/R & gây Vỡ Giáp |

### 5.4 Hệ Thống Khảm Ngọc (5 Loại × 3 Cấp)
- 🔴 **Hồng Ngọc** (`+22 / +35 / +53 ATK`) • 🟢 **Lục Ngọc** (`+115 / +184 / +276 HP`) • 🔵 **Lam Ngọc** (`+13 / +21 / +31 DEF`) • 🟡 **Hoàng Ngọc** (`+4.5% / +7.2% / +10.8% Crit`) • 🟣 **Tử Ngọc** (`+8% / +12.8% / +19.2% Tốc Đánh`).
- Rơi từ Quái Tinh Anh (28%) và Boss/Rift (100%). Khảm và tháo miễn phí ngay trong bảng chi tiết vật phẩm ở Kho Đồ.

---

## 6. QUÁI VẬT, BOSS ĐA PHA & SỔ TAY QUÁI VẬT (BESTIARY)

### 6.1 Quái vật & Sổ Tay Quái Vật (Thưởng chỉ số vĩnh viễn cho cả 12 Tướng)
| Loài Quái | Mốc diệt | Thưởng Vĩnh Viễn | Đặc điểm AI |
| :--- | :---: | :--- | :--- |
| 🟢 **Slime Thảo Nguyên** | 15 | +65 HP | Áp sát nhảy nhịp |
| 👺 **Goblin Đột Kích** | 15 | +12 Tốc Chạy | Chạy nhanh, có biến thể Goblin Kho Báu |
| 🦇 **Dơi Bào Tử Độc** | 15 | +4% Chí Mạng | Bắn cầu phép tầm xa |
| 💀 **Chiến Binh Khô Lâu** | 15 | +14 ATK | Cận chiến sát thương cao |
| 🗿 **Người Đá Cổ Đại** | 15 | +10 DEF | Trâu máu, giáp dày |
| 👾 **Hiệp Sĩ Hư Không** | 12 | +22% ST Chí Mạng | Nhanh, sát thương lớn |
| 🐺 **Huyết Lang Ma Vương** *(Boss ẩn)* | 1 | +3% Hút Máu | Triệu hồi khi gom 20 Huyết Ngọc |
| 🧰 **Vua Rương Quái Vật** *(Boss ẩn)* | 1 | +20 ATK | Biến hình từ 50% bẫy Rương Khổng Lồ |

### 6.2 AI Boss Đa Pha (3 Giai Đoạn)
- **Giai đoạn 1 (`100% – 55% HP`):** Bắn vòng 9 viên đạn, quạt 5 viên hoặc gọi 3 vòng nổ cảnh báo đỏ (telegraph `1.05s`).
- **Giai đoạn 2 (`55% – 25% HP`):** Tăng tốc độ ra chiêu, vòng 14 viên đạn, 4 vòng telegraph.
- **Giai đoạn 3 — CUỒNG NỘ (`< 25% HP`):** Rung màn hình + hào quang đỏ rực, thêm đòn **6 vòng nổ bao quanh Boss** + vòng 18 viên đạn liên hoàn (`0.98s/lượt`).

---

## 7. HỆ THỐNG 5 NPC & HỘI THOẠI RPG

Lại gần NPC trong bán kính `95px` → hiện nút nổi `[F] Nói chuyện` → mở khung hội thoại RPG đáy màn hình với chân dung hoạt họa + chữ chạy **Typewriter** + dấu `!` vàng / `?` xanh trên đầu NPC.

1. **Học Giả Eldrin** *(Thánh Địa — Tây Bắc)*: Giao & trả 6 nhiệm vụ chính tuyến, giải thích nguồn gốc Hư Không, mở **📖 Sổ Tay Quái Vật (Bestiary)**.
2. **Thợ Rèn Borin** *(Thánh Địa — Đông Bắc, cạnh lò lửa)*: Mở **🔥 Lò Rèn Chế Tạo 6 Vũ Khí Boss** từ Nguyên Liệu Boss (*Hỏa Ngục Đại Kiếm, Kiếm Hoàng Kim Cổ, Cung Trường Cổ Thụ, Lưỡi Hái Pharaoh, Cầu Pha Lê Băng Tâm, Song Đao Hư Không*) + lối tắt Cường Hóa / Tẩy Dòng.
3. **Nữ Tu Sĩ Seraphina** *(Thánh Địa — Nam, cạnh Đài Phun Nước)*: Hồi đầy 100% HP miễn phí, chọn **1 trong 3 Phước Lành 10 phút** (*Chiến Thần +20% ATK/+10% Crit* • *Hộ Mệnh +25% HP/+15% DEF* • *Tài Lộc +50% Vàng/EXP/+35% May Mắn*) và **Tẩy Điểm Tiềm Năng** miễn phí.
4. **Thương Nhân Bóng Đêm Shade** *(Xuất hiện ngẫu nhiên 75% trong map chiến đấu)*: Bán Rương Bí Ẩn Sử Thi+, Cổ Vật Huyền Thoại+, Đá Cường Hóa (+120 Tinh Chất), Túi Bình Máu khẩn cấp.
5. **Kỵ Sĩ Lạc Lối** *(Sự kiện giải cứu trong mỗi map chiến đấu)*: Bị 4 quái bao vây; tiêu diệt hết đám phục kích → nói chuyện `[F]` nhận mảnh cốt truyện ẩn của chương & **🗝️ Chìa Khóa Rương Vàng** (mở ngay nhận 850 Vàng + trang bị Sử Thi+).

---

## 8. 5 SỰ KIỆN ĐẶC BIỆT CÓ LUẬT CHƠI RIÊNG

| # | Tên Sự Kiện | Cách kích hoạt | Luật chơi & Cơ chế độc đáo | Phần thưởng |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **🩸 Huyết Nguyệt Giáng Lâm** | Ngẫu nhiên trong map | **Fog of War màu đỏ** thu hẹp tầm nhìn quanh nhân vật; quái nhanh/mạnh hơn và rơi **Huyết Ngọc**. Gom đủ **20 Huyết Ngọc** về Bàn Thờ Máu gọi Boss ẩn **Huyết Lang Ma Vương**. | Trang bị **Thần Thoại** + Bestiary Huyết Lang |
| 2 | **⛓️ Đấu Trường Phong Ấn** | Chạm `[F]` Cột Đá Cổ trên map | Vòng năng lượng tím khóa chặt bán kính `500px` trong `45s`. Sống sót 3 đợt quái đồng thời né **2 tia Laser xoay tròn** từ tâm cột (có thể Lướt xuyên laser). | Chắc chắn 1 trang bị **Sử Thi+** & `+140 Tinh Chất` |
| 3 | **☄️ Mưa Thiên Thạch Hư Không** | Ngẫu nhiên trong map | Thiên thạch cảnh báo đỏ nổ sau `1.5s`, gây sát thương lớn cho **CẢ người chơi lẫn quái vật** (dụ đàn quái vào vòng nổ!). Phá hủy **3 Tinh Thể Vết Nứt** để kết thúc. | `+160 Tinh Chất` & trang bị **Sử Thi+** |
| 4 | **💰 Đoàn Quái Kho Báu & Bẫy Mimic** | Ngẫu nhiên trong map | 3 Goblin đeo bao vàng chạy tới Cổng Thoát rải xu vàng dọc đường. Cuối đường xuất hiện **Rương Khổng Lồ** (`[F]`): **50%** nổ kho báu lớn (1.400 Vàng + 3 đồ Sử Thi/Huyền Thoại), **50%** biến thành Boss **Vua Rương Quái Vật (Mimic King)**! | Kho báu cực lớn + Bestiary Mimic |
| 5 | **😈 Giao Kèo Ác Quỷ** | Chạm `[F]` Đền Hắc Ám trên map | Chọn 1 trong 3 Khế Ước kéo dài **3 phút (180s)**:<br>• *Huyết Tế:* `-50% Max HP` ↔ `x3 rơi đồ Huyền Thoại`<br>• *Bất Động:* `Khóa kỹ năng Lướt` ↔ `+150% ST Chí Mạng`<br>• *Cuồng Sát:* `+40% ST nhận vào` ↔ `+65% ATK & +25% Giảm Hồi Chiêu` | Buff đột biến 3 phút |

---

## 9. HỆ THỐNG ENDGAME: ENDLESS RIFT, WORLD TIER & THÀNH TỰU

- **Hầm Ngục Vô Tận (Map 7 — Endless Rift):** Mỗi tầng có `90 giây` để hạ đủ số quái mục tiêu (`12 + tầng×2`) → gọi **Hộ Vệ Tầng** → hạ Hộ Vệ sẽ ghi kỷ lục `maxRiftFloor`, rơi Ngọc Khảm + Đồ Huyền Thoại/Bộ + mở cổng lên `Tầng N+1` độ khó tăng hàm mũ (`×1.22^tầng`).
- **World Tier (WT 1 → WT 10):** Hạ Boss cuối **Chúa Tể Hư Không (Chương VI)** mở khóa World Tier kế tiếp, tăng mạnh cấp quái, Vàng, EXP và tỷ lệ rơi đồ Nguyên Sơ.
- **8 Thành Tựu vĩnh viễn (`🏆 Thành Tựu`):** Diệt 50 quái (`+12 ATK`), Diệt 200 quái (`+120 HP`), Combo 40x (`+5% Crit`), Hạ 3 Boss (`+25% STCM`), Cường hóa 5 lần (`+12 DEF`), Rift Tầng 3 (`+18 TChạy`), Rift Tầng 10 (`+40 ATK`), Chơi 1 trận Co-op (`+3% Hút Máu`).

---

## 10. CHẾ ĐỘ CO-OP ONLINE (2–4 NGƯỜI CHƠI — PEERJS WEBRTC)

- **Chơi đơn không bị ảnh hưởng:** PeerJS chỉ tải lười từ CDN (`unpkg.com/peerjs`) kèm 3 máy chủ Google STUN khi người chơi mở Lobby Co-op hoặc bấm link `?room=AETH-XXXX`.
- **Host-Authoritative (~22Hz):** Host mô phỏng toàn bộ quái/Boss/sự kiện và phát Snapshot nén `~700 bytes` mỗi `45ms`. Client chạy **Client-Side Prediction** 60 FPS cho nhân vật mình + **Lerp Interpolation** cho đồng đội và quái.
- **Đồng bộ Skin tùy chỉnh:** Nếu người chơi nạp skin PNG cá nhân, hệ thống tự nén xuống `128×128 WebP` gửi 1 lần khi vào phòng.
- **Cân bằng động (Dynamic Scaling):** Với mỗi đồng đội đang sống thêm: Quái/Boss **+65% HP**, **+15% ATK**, **+30% số lượng**, **+25% May Mắn rơi đồ**. Có người thoát → tự hạ hệ số ngay.
- **Personal Smart Loot:** Quái chết → mỗi máy nhận thưởng & sinh đồ riêng theo đúng hệ tướng của mình, lưu thẳng vào Save cá nhân.
- **Trọng Thương & Cứu Đồng Đội:** 0 HP → bò chậm `75px/s`, đếm ngược `25s`, hiện mũi tên đỏ mép màn hình cho đồng đội. Đồng đội đứng trong `90px` giữ **`[F]`** `2.5s` cứu dậy với `50% HP + 2s bất tử`. Cả đội cùng gục mới về Thánh Địa.
- **Đồng bộ Cổng Map & Rớt Mạng An Toàn:** Đứng vào cổng mở đếm ngược `5s` (hoặc đủ người kéo ngay) chuyển map đồng thời. Nếu Host thoát đột ngột, Client tự động lưu toàn bộ đồ/vàng/EXP và trở về Thánh Địa Solo an toàn.

---

## 11. ĐỊNH HƯỚNG ĐỒ HỌA, VFX, ÂM THANH & DANH SÁCH ASSET CẦN NÂNG CẤP

### 11.1 Quy chuẩn hình ảnh (Asset Spec)
- **Định dạng:** PNG 32-bit nền trong suốt (RGBA), cắt sát viền (padding `4–6px`), viền mực đen `#14101f` dày ~2–3px phong cách Dark Fantasy Anime Chibi.
- **Kích thước khuyến nghị:**
  - Tướng (Hero): chiều cao `360px` (`assets/heroes/<id>.png`) — **Đã đủ 12/12 tướng ✓**
  - Boss: chiều cao `480px` (`assets/bosses/<id>.png`) — **Đã có 2/8 Boss (`treant.png`, `magma.png`)**
  - Vũ khí / Vật phẩm đặc biệt: `320px` (`assets/weapons/<id>.png`) — **Đã có 1 (`inferno_blade.png`)**

### 11.2 Danh sách tài nguyên & hiệu ứng còn có thể nâng cấp mạnh nhất!
Đây là những hạng mục hiện đang vẽ bằng Canvas cơ bản — bạn có thể **gửi ảnh** hoặc **mô tả để mình code VFX nâng cấp**:
1. **6 Boss chưa có ảnh PNG vẽ tay:**
   - *Vua Slime Hoàng Kim* (Ch.1)
   - *Rồng Xương Sa Mạc* (Ch.3)
   - *Băng Long Hoàng Đế* (Ch.5)
   - *Chúa Tể Hư Không* (Ch.6)
   - *Huyết Lang Ma Vương* (Boss ẩn Huyết Nguyệt)
   - *Vua Rương Quái Vật — Mimic King* (Boss ẩn Đoàn Kho Báu)
2. **Hiệu ứng chiêu thức (Skill VFX) chuyên sâu cho 12 Tướng:**
   - Hiện các chiêu đang dùng vòng tròn/cầu/vệt chém đơn giản; có thể nâng cấp bằng **Canvas Procedural VFX** cực mãn nhãn (ví dụ: rồng lửa uốn lượn của Ryujin, gai băng trồi lên của Freya, hố đen hút dải ngân hà của Nyx, đàn dơi vỗ cánh của Vlad, thanh Thánh Kiếm cắm xuống đất phát sáng của Kael, vệ tinh bắn tia năng lượng của Nova...).
3. **Chân dung 5 NPC chất lượng cao:** *Eldrin, Borin, Seraphina, Shade, Kỵ Sĩ Lạc Lối* (hiện đang vẽ bằng hình khối cartoon).
4. **Biểu tượng 19 loại Vũ Khí & 5 Vũ Khí Boss rèn được** (hiện dùng SVG đơn giản + `inferno_blade.png`).
5. **Hoạt ảnh chuyển động (Sprite Animation / Trail):** Vệt kiếm phát sáng theo chuyển động tay, hiệu ứng bốc khói/hào quang quanh vũ khí cường hóa `+10 / +15 / +20`.

### 11.3 Âm thanh (Web Audio API)
- **8 bản nhạc nền procedural** (`TRACKS 0..7` trong `js/audio.js`): Đàn hạc Thánh Địa, Sáo Thảo Nguyên, Hợp âm thứ Đầm Lầy, Thang âm Phrygian Sa Mạc, Nhịp dồn dập Núi Lửa, Chuông băng Đỉnh Tuyết, Synth trầm Vực Hư Không, Nhịp nhanh Endless Rift.
- **14 hiệu ứng SFX:** `swing`, `shoot`, `freeze`, `hit`, `crit`, `dash`, `portal`, `blip` (chữ chạy NPC), `curse`, `skill`, `equip`, `loot`, `lvl`, `boss`.

---

## 12. BẢO MẬT SAVE, BUILD OBFUSCATOR & MẪU Ý TƯỞNG MỞ RỘNG

### 12.1 Lưu dữ liệu & Triển khai
- **Key lưu trữ chính:** `aetheria_chronicles_v5_save` (tự động đọc & nâng cấp từ save `v4` / `v3`), mã hóa bằng `Security.secureSave` (XOR + Base64 + checksum FNV-1a kép).
- **Cập nhật lên GitHub Pages:**
  ```powershell
  git add -A
  git commit -m "Mo ta cap nhat"
  git push
  ```
- **Build bản Production có làm rối mã (Obfuscate):**
  ```powershell
  npm install
  npm run build
  ```

### 12.2 Mẫu mô tả nhanh (Bạn điền vào gửi mình là code được ngay!)

#### Mẫu A — Yêu cầu thiết kế Hiệu Ứng Chiêu (VFX)
```text
- Tướng: [Tên tướng, ví dụ: Kael / Freya / Ryujin]
- Chiêu: [Đánh thường / Q / E / R]
- Màu sắc chủ đạo: [ví dụ: Xanh băng + trắng lấp lánh]
- Diễn biến hiệu ứng (từ lúc bấm phím → bay/nổ → tàn dư): [...]
- Cảm giác mong muốn: [nặng nề rung màn hình / sắc bén nhanh gọn / huyền ảo]
```

#### Mẫu B — Yêu cầu thêm Tướng Mới / Boss Mới / Chương Mới
```text
- Tên & Danh hiệu: [...]
- Cốt truyện ngắn (2–3 câu): [...]
- Loại vũ khí hợp lệ & Trấn Phái: [...]
- Nội tại + Chiêu Q / E / R (hoặc đòn đánh của Boss theo Pha 1/2/3): [...]
```
