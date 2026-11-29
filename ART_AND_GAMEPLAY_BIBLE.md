# 🎨 HỒ SƠ MỸ THUẬT, NHÂN VẬT, QUÁI VẬT & GAMEPLAY CHI TIẾT
# ⚔️ AETHERIA CHRONICLES — ART & GAMEPLAY PRODUCTION BIBLE

> **Tài liệu này dành riêng cho việc thiết kế đồ họa (nhân vật, quái, Boss, NPC, vũ khí, hiệu ứng chiêu VFX, bản đồ).** Mọi thông số về tỉ lệ, góc nhìn, bảng màu, tư thế và hành vi gameplay đều bám sát 100% engine thực tế của game để ảnh bạn vẽ/tạo ra đưa vào là khớp ngay, đẹp và đồng bộ với 15 ảnh bạn đã làm!

---

## PHẦN 1: QUY CHUẨN ĐỒ HỌA & CẢM GIÁC GAMEPLAY

### 1.1 Phong cách mỹ thuật chung (Art Direction)
- **Thể loại hình ảnh:** 2D Dark Fantasy Anime Chibi (tương đồng *MapleStory / Soul Knight / Archero / Torchlight Chibi*), dễ thương nhưng vẫn ngầu và có chiều sâu kỳ ảo.
- **Đường viền (Lineart):** Viền mực đen tím rất đậm `#14101f`, nét rõ ràng, dày đều (`~2.5px–3.5px` ở kích thước ảnh gốc) giúp nhân vật không bị chìm vào nền cỏ, cát, tuyết hay dung nham.
- **Tô màu (Shading):** Cel-shading 2–3 lớp sáng tối rõ ràng, độ tương phản cao, có điểm nhấn phát quang (mắt sáng, ngọc trên giáp, cổ ngữ rực lửa, tinh vân tím).
- **Góc nhìn (Camera Perspective):** **Top-Down 3/4 nghiêng ~35°–45°** — nhìn thấy rõ mặt biểu cảm, mũ/tóc, giáp thân, áo choàng bay phía sau và hai bàn chân đứng vững.

### 1.2 Quy tắc kỹ thuật BẮT BUỘC khi vẽ / tạo ảnh để ghép vào game
1. **Hướng quay mặc định:** Tất cả Tướng, Quái thường và Boss đều vẽ **quay chếch sang PHẢI (3/4 nhìn sang phải)**. Khi nhân vật di chuyển sang trái, game tự lật ngang (`scaleX = -1`).
2. **Nền & Bóng đất:** Vẽ trên **nền trắng tinh `#FFFFFF`** hoặc **PNG trong suốt (RGBA)**. **KHÔNG vẽ bóng xám dưới chân** (vì game tự vẽ bóng bầu dục động co giãn theo nhịp nhảy).
3. **Bàn tay của Tướng (Hero):** Nên để **tay trống ở tư thế sẵn sàng chiến đấu** (đúng như 12 ảnh tướng hiện tại bạn đã làm!) vì trong game nhân vật sẽ tự cầm thay đổi **19 loại vũ khí khác nhau** ở tay trước.
4. **Quy chuẩn độ phân giải lưu trong thư mục `assets/`:**
   - **Tướng (`assets/heroes/*.png`):** Chiều cao tối đa `360px` (hiển thị trong game cao `~70px`, bán kính va chạm `r = 18px`).
   - **Quái thường (`assets/mobs/*.png`):** Chiều cao `220–260px` (hiển thị trong game `36–46px`; Quái Tinh Anh phóng `1.38x` = `~58px`).
   - **Boss (`assets/bosses/*.png`):** Chiều cao `480px` (hiển thị trong game khổng lồ `156–180px`, gấp ~2.4 lần Tướng!).
   - **Vũ khí (`assets/weapons/*.png`):** `320×320px`, vẽ **nghiêng chéo 45° hướng lên góc trên-phải** (y hệt thanh `inferno_blade.png` hiện tại) để cả icon Kho Đồ lẫn lúc cầm vung tay đều chuẩn góc!
   - **NPC (`assets/npcs/*.png`):** Toàn thân `360px` (đứng trong thế giới) + hoặc chân dung bán thân `256×256px` (hiện trong khung hội thoại RPG).

### 1.3 Vòng lặp Gameplay thực tế (Hiểu để vẽ đồ họa "đã mắt" nhất)
Một ván chơi diễn ra theo **5 nhịp cảm xúc**:
1. **Chuẩn bị tại Thánh Địa (Hub An Toàn — nhịp chậm, ấm áp):**
   - Người chơi dạo quanh sân đá cẩm thạch, ghé **Nữ Tu Sĩ Seraphina** hồi máu + lấy Phước Lành 10 phút, ghé **Thợ Rèn Borin** rèn/cường hóa/khảm ngọc, ghé **Học Giả Eldrin** nhận nhiệm vụ chương & xem Sổ Quái Vật, rồi bước tới **Bàn Đá Dịch Chuyển** (hoặc mời 1–3 bạn qua **Co-op**).
2. **Càn quét quái trên bản đồ Chương (nhịp nhanh, liên tục di chuyển):**
   - Người chơi vừa đi vừa đánh (**Kiting**), liên tục lướt né (`Space` để lại **tàn ảnh mờ**), gom đàn quái 10–20 con rồi tung combo `Q → E → R` nổ tung màn hình.
   - Đạt **25x Combo** kích hoạt **Fever Mode** (vòng hào quang vàng dưới chân, tăng tốc & lực đánh).
   - Đồ họa cần làm rõ: **Tướng phải cực kỳ nổi bật giữa đám đông quái**, đòn đánh thường phải nhìn thấy rõ hình dạng vũ khí đang cầm (kiếm chém cung, thương đâm dài, lưỡi hái quét rộng, cầu phép nổ lan...).
3. **Gặp biến cố bất ngờ giữa bản đồ (nhịp cao trào chiến thuật):**
   - Màn hình bất ngờ tối đỏ lại (**Huyết Nguyệt**), hoặc thiên thạch tím rơi dày đặc phá nát cả đàn quái (**Mưa Thiên Thạch**), hoặc 3 con Goblin đeo bao vàng chạy toán loạn (**Đoàn Kho Báu**), hoặc gặp **Kỵ Sĩ Lạc Lối** đang kêu cứu giữa vòng vây, hoặc kích hoạt **Cột Đá Cổ** bị nhốt trong lồng năng lượng né 2 tia laser xoay!
4. **Đấu Boss Chương 3 Giai Đoạn (nhịp căng thẳng, mãn nhãn):**
   - Bước vào vòng tròn đỏ Sào Huyệt Boss → Boss khổng lồ xuất hiện với thanh máu dài ở đỉnh màn hình.
   - Người chơi đọc **vòng cảnh báo đỏ (Telegraph)** trên mặt đất để lướt né. Dưới `55% HP` Boss sang Pha 2; dưới `25% HP` Boss gầm lên sang **Pha 3 Cuồng Nộ** (hào quang đỏ rực, mưa đạn dày đặc).
   - Hạ Boss → mưa cột ánh sáng vàng/đỏ/tím của trang bị rơi + **Nguyên Liệu Boss** + **xiềng xích trên Cổng Cổ Ngữ vỡ tan**!
5. **Endgame & Co-op 4 người:**
   - Leo **Vết Nứt Vô Cực (Endless Rift)** chạy đua với đồng hồ `90s` từng tầng, săn đủ 4 Bộ Set (2/4/6 món) + Ngọc Khảm + vũ khí Boss.
   - Trong Co-op, khi đồng đội còn `0 HP` sẽ thành trạng thái **Trọng Thương** có vòng đếm ngược đỏ 25s và mũi tên chỉ hướng mép màn hình để đồng đội chạy lại giữ `[F]` hồi sinh!

---

## PHẦN 2: HỒ SƠ ĐỒ HỌA & PHONG CÁCH CHIÊU THỨC CỦA 12 TƯỚNG

*(12 ảnh gốc của bạn đã cực kỳ đẹp và nhất quán — phần dưới đây mô tả chi tiết cá tính, bảng màu VFX và hình ảnh từng chiêu để bạn dễ thiết kế thêm Icon chiêu, Skin thức tỉnh hoặc mô tả VFX cho mình code!)*

### 1. KAEL — Hiệp Sĩ Thánh Quang *(Đấu Sĩ Cân Bằng)*
- **Ngoại hình đã có (`kael.png`):** Tóc nâu dựng năng động, mắt nâu cương nghị, giáp bạc viền vàng có thánh giá vàng giữa ngực, áo choàng xanh dương đậm bay phía sau.
- **Bảng màu VFX:** Vàng Thánh Quang `#fbbf24`, Xanh Hoàng Gia `#60a5fa`, Trắng rực `#ffffff`.
- **Cảm giác chơi:** Chắc tay, cứng cáp, vừa công vừa thủ; đòn đánh có lực chặt dứt khoát.
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Kiếm Đơn):* Vệt chém ánh bạc viền vàng; **đòn thứ 3** bắn ra **sóng trăng lưỡi liềm vàng rực** lướt đi kèm vòng khiên lục giác xanh sáng bao quanh Kael.
  - `[Q] Trảm Thánh Quang:` Sóng kiếm lớn màu vàng kim xé gió kèm tia sáng thánh giá dọc đường đi.
  - `[E] Khiên Thánh Bảo Hộ:` Quả cầu kết giới màu xanh-vàng bung ra đẩy lùi quái, trên mặt đất hiện hoa văn khiên thánh xoay nhẹ.
  - `[R] Thiên Phạt Kiếm Trận:` 5 vòng pháp trận vàng hiện trên đất rồi **5 thanh Đại Kiếm ánh sáng khổng lồ** cắm thẳng từ trời xuống gây chấn động và cột sáng bùng lên.

### 2. VESPER — Sát Thủ Bóng Đêm *(Tốc Đánh / Chí Mạng)*
- **Ngoại hình đã có (`vesper.png`):** Trùm mũ chàm đen, bịt mặt kín, đôi mắt phát sáng xanh ngọc điện (`cyan`), khăn choàng xanh ngọc tung bay dài, đồ da bó sát nhiều dây đai.
- **Bảng màu VFX:** Xanh Ngọc Neon `#22d3ee`, Tím Chàm Đêm `#1e1b4b`, Khói đen `#0f172a`.
- **Cảm giác chơi:** Cực nhanh, thoắt ẩn thoắt hiện, liên tục nhảy số Chí Mạng vàng & gây xuất huyết đỏ.
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Song Đao):* Hai vệt chém chữ `X` cực nhanh màu xanh ngọc kèm tia máu bắn ra khi chí mạng.
  - `[Q] Phi Tiêu Bóng Đêm:` 5 phi tiêu 4 cánh quay tít có đuôi khói xanh-đen bay hình quạt.
  - `[E] Ảnh Bộ Tàng Hình:` Nhân vật tan thành làn khói đen dịch chuyển tức thì, để lại **phân thân bóng đen phát nổ** thành chùm gai sáng xanh ngọc.
  - `[R] Mưa Kiếm Tử Thần:` Màn ảnh tối nhẹ trong khoảnh khắc, hàng chục vệt chém sắc lẹm đan chéo chớp nhoáng khắp vòng tròn quanh Vesper.

### 3. LYRA — Pháp Sư Nguyên Tố *(Phép Thuật / AoE)*
- **Ngoại hình đã có (`lyra.png`):** Tóc tím oải hương dài, mắt vàng hổ phách, mũ phù thủy chóp nhọn khổng lồ màu tím thẫm có huy hiệu ngôi sao 4 cánh vàng, áo choàng thêu chòm sao lấp lánh.
- **Bảng màu VFX:** Tím Tinh Tú `#c084fc`, Vàng Sao `#fde047`, Cam Thiên Thạch `#f97316`.
- **Cảm giác chơi:** Khống chế diện rộng mãn nhãn, gom cả đàn quái vào một chỗ rồi thổi bay bằng thiên thạch.
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Trượng Phép):* Bắn quả cầu tím có ngôi sao vàng xoay bên trong, chạm địch nổ thành **vòng sóng sao lấp lánh**.
  - `[Q] Cầu Tinh Tú:` Quả cầu năng lượng tím đậm có đuôi bụi sao uốn lượn tự đuổi mục tiêu, nổ bùng chòm sao.
  - `[E] Vòng Xoáy Không Gian:` Vòng tròn pháp trận chòm sao xoay ngược hút toàn bộ quái vào tâm, bụi sao xoắn ốc liên tục.
  - `[R] Mưa Thiên Thạch:` Bóng tròn đỏ rực trên đất rồi 5 tảng đá vũ trụ bốc lửa cam-tím rơi chéo từ trên cao xuống nổ tung mảnh vỡ.

### 4. SYLVAN — Cung Thủ Rừng Xanh *(Xạ Thủ / Cơ Động)*
- **Ngoại hình đã có (`sylvan.png`):** Yêu tinh tai dài, tóc vàng nắng, mắt xanh ngọc bích, mũ trùm xanh rừng, cầu vai ghép từ lá cây tươi, áo giáp da nâu gọn gàng.
- **Bảng màu VFX:** Xanh Lá Rừng `#4ade80`, Vàng Nắng `#bef264`, Nâu Dây Leo `#65a30d`.
- **Cảm giác chơi:** Linh hoạt, giữ khoảng cách xa (`>220px` tăng sát thương), lướt gió thả diều cực sướng tay.
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Cung Trường):* Mũi tên xanh lục phát sáng kéo theo vệt gió trắng + 2 chiếc lá bay theo đuôi.
  - `[Q] Tiễn Xuyên Phá:` Mũi tên khổng lồ bọc lốc xoáy gió xanh bay xé không khí với vận tốc cực cao.
  - `[E] Bẫy Dây Leo & Nhảy Lùi:` Bật ngược ra sau để lại **vòng gai dây leo mọc trồi từ đất** quấn chặt chân quái.
  - `[R] Bão Mưa Tên:` Vòng ngắm xanh lá trên mặt đất, hàng trăm mũi tên sáng rực cắm mưa liên tục từ trên trời xuống trong 3 giây.

### 5. MORWEN — Triệu Hồi Sư Tử Linh *(Triệu Hồi / Độc DoT)*
- **Ngoại hình đã có (`morwen.png`):** Mũ trùm đen rách nát viền xanh độc, tóc bạc, **một nửa mặt đeo mặt nạ xương sọ**, một mắt phát sáng xanh lục ma quái, có **3 đốm lửa hồn đầu lâu xanh** bay lơ lửng xung quanh.
- **Bảng màu VFX:** Xanh Tử Khí `#84cc16`, Xanh Lục Độc `#22c55e`, Xám Xương `#e7e5e4`, Đen Hắc Ám `#18181b`.
- **Cảm giác chơi:** Dẫn dắt đội quân xương càn quét, rải độc khắp bản đồ và hút sinh lực.
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Lưỡi Hái):* Vết quét lưỡi hái hình bán nguyệt khổng lồ `240°` màu xanh tử khí có bọt độc; khi đánh trúng, mắt các Đệ Xương rực sáng màu vàng Cuồng Nộ!
  - `[Q] Linh Hồn Đeo Bám:` 3 đầu lâu ma xanh lục há miệng kéo đuôi khói uốn lượn tự đuổi theo quái.
  - `[E] Triệu Hồi Đội Quân Xương:` 3 vòng triệu hồi xương nứt dưới đất trồi lên 3 Chiến Binh Xương đồng minh.
  - `[R] Vòng Tròn Tử Thần:` Pháp trận đầu lâu khổng lồ màu đen-xanh bao quanh Morwen, các tia linh hồn xanh bay ngược từ quái về hồi máu cho Morwen.

### 6. RAGNAR — Cuồng Chiến Sĩ *(Chống Chịu / Cuồng Nộ)*
- **Ngoại hình đã có (`ragnar.png`):** Cơ bắp vạm vỡ, râu và tóc đỏ rực hoang dã, mũ sắt cặp sừng bò lớn, cầu vai lông sói xám có huy hiệu đầu sói bạc, thắt lưng da đinh tán.
- **Bảng màu VFX:** Cam Lửa Cuồng Nộ `#f97316`, Đỏ Máu `#dc2626`, Vàng Chấn Động `#facc15`.
- **Cảm giác chơi:** Đầm, nặng, càng mất máu đánh càng điên và hút máu càng khỏe, bổ rìu văng cả đàn quái!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Rìu Chiến):* Đường bổ rìu dày màu đỏ cam làm mặt đất nứt nhẹ và hất văng quái.
  - `[Q] Chém Cuồng Nộ:` Vệt chém rực lửa cực rộng kéo theo vệt máu rách ngang.
  - `[E] Chiến Hống Bất Khuất:` Sóng âm hình vòng tròn đỏ cam bung mạnh quanh Ragnar, trên đầu hiện biểu tượng đầu sói gầm rực lửa.
  - `[R] Bão Rìu Hủy Diệt:` Cơn lốc xoáy lửa-máu xoay điên cuồng quanh thân Ragnar trong 2.6 giây, tia lửa bắn tung tóe.

### 7. FREYA — Nữ Thần Băng Giá *(Khống Chế / Đóng Băng)*
- **Ngoại hình đã có (`freya.png`):** Tóc vàng bạch kim tết đuôi sam dài, mắt xanh băng, vương miện cánh băng, giáp bạc gắn pha lê xanh, áo choàng xanh trong suốt in hoa tuyết.
- **Bảng màu VFX:** Xanh Băng `#38bdf8`, Trắng Tuyết `#e0f2fe`, Xanh Pha Lê `#0284c7`.
- **Cảm giác chơi:** Thanh tao nhưng cực nguy hiểm — đóng băng cứng cả màn hình rồi phá băng gây sát thương nổ!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Cầu Pha Lê):* Tia sáng lăng kính xanh trắng xuyên thẳng hàng kèm bông tuyết rơi.
  - `[Q] Thương Băng Xuyên Thấu:` 3 ngọn giáo băng pha lê sắc nhọn bay hình quạt kéo theo sương lạnh.
  - `[E] Kỷ Băng Hà:` Vòng hoa tuyết 6 cánh khổng lồ nở bung dưới chân, **gai băng trồi lên đóng băng cứng** toàn bộ quái vào khối pha lê xanh!
  - `[R] Bão Tuyết Tận Thế:` Vùng bão tuyết xoay tròn mịt mù, băng giá rơi xuống liên tục làm đóng băng chồng tầng.

### 8. NOVA — Kỹ Sư Cơ Khí *(Triệu Hồi Tháp Pháo / Công Nghệ)*
- **Ngoại hình đã có (`nova.png`):** Cô gái năng động tóc nâu buộc cao, vệt nhọ dầu dễ thương trên má, cặp kính bảo hộ khổng lồ phát sáng xanh điện, bộ đồ kỹ sư vàng-đen-bạc, ba lô năng lượng có 2 ăng-ten phát sáng sau lưng.
- **Bảng màu VFX:** Vàng Công Nghệ `#facc15`, Xanh Plasma `#22d3ee`, Cam Tên Lửa `#fb923c`.
- **Cảm giác chơi:** Chiến thuật dựng căn cứ — đặt 3 Tháp Pháo Laser xả đạn đan lưới rồi gọi Pháo Quỹ Đạo từ vệ tinh!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Súng Plasma):* Cầu điện xanh dương phát nổ tia điện khi chạm quái.
  - `[Q] Tên Lửa Tầm Nhiệt:` 3 quả tên lửa nhỏ có đuôi khói trắng và lửa cam bay cong tự khóa mục tiêu rồi nổ hoa lửa.
  - `[E] Tháp Pháo Laser:` Đặt ụ súng máy chân 3 chạc màu vàng-xám có mắt kính xanh xoay theo quái và **bắn tia laser xanh sắc nét** liên thanh.
  - `[R] Pháo Quỹ Đạo Hủy Diệt:` Vòng ngắm khóa mục tiêu công nghệ hiện trên đất rồi **một cột laser xanh-trắng khổng lồ chiếu thẳng từ ngoài bầu trời xuống** thiêu cháy mặt đất!

### 9. VLAD — Lãnh Chúa Huyết Tộc *(Hút Máu / Huyết Phép)*
- **Ngoại hình đã có (`vlad.png`):** Tóc trắng dài bồng bềnh, tai nhọn ma cà rồng, mắt đỏ rực, răng nanh nhỏ, áo khoác quý tộc dài màu đen lót đỏ thẫm thêu thánh giá bạc, cravat ren trắng gắn ngọc đỏ.
- **Bảng màu VFX:** Đỏ Huyết Thẫm `#be123c`, Hồng Máu Sáng `#f43f5e`, Đen Đêm `#0f0714`.
- **Cảm giác chơi:** Quý phái, bất tử dai dẳng — hút máu vô hạn và chuyển máu dư thành Khiên Máu!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Katana):* Vệt chém mảnh cong màu đỏ thẫm viền đen, giọt máu bay ngược về phía Vlad.
  - `[Q] Đàn Dơi Huyết Nguyệt:` 4 bóng dơi đỏ-đen vỗ cánh bay lượn tự đuổi cắn xé mục tiêu.
  - `[E] Hóa Sương Mù Đỏ:` Cơ thể Vlad tan thành đám mây sương đỏ lấp lánh cánh dơi nhỏ, lướt xuyên qua quái không nhận sát thương.
  - `[R] Huyết Nguyệt Thôn Phệ:` Biểu tượng **Trăng Máu khổng lồ** hiện dưới mặt đất rồi bùng nổ cột huyết năng rút sinh lực mọi quái xung quanh.

### 10. RYUJIN — Long Quyền Sư *(Võ Thuật / Liên Kích)*
- **Ngoại hình đã có (`ryujin.png`):** Chiến binh Long Nhân màu cam vàng rực, có sừng rồng, đuôi rồng có gai lưng, băng trán đỏ bay phấp phới, võ phục cam viền trắng, quấn băng vải trắng kín hai nắm đấm & cổ chân.
- **Bảng màu VFX:** Cam Hỏa Long `#fb923c`, Vàng Long Khí `#fde047`, Đỏ Lửa `#ef4444`.
- **Cảm giác chơi:** Đấm đá liên hoàn cực đã tay, đánh càng lâu Long Khí càng cháy rực quanh người (5 tầng)!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Quyền Thủ):* Cú đấm chớp nhoáng có bóng nắm đấm lửa; **đòn thứ 3** nổ vòng lửa rồng quanh người.
  - `[Q] Long Quyền Xung Kích:` Đấm tung **đầu rồng lửa há miệng** lao thẳng về phía trước thiêu đốt mọi thứ trên đường.
  - `[E] Phi Long Hỏa Cước:` Lao vút tới trước như mũi tên lửa có vệt tàn ảnh đỏ, kết thúc bằng cú đá xoáy lửa gây choáng.
  - `[R] Chân Long Gầm Thét:` 3 vòng sóng rồng lửa mở rộng liên tiếp từ trong ra ngoài (nhỏ → vừa → khổng lồ), mặt đất rực cháy.

### 11. VANCE — Thợ Săn Cơ Khí *(Xạ Thủ Súng Đôi / Bạo Kích)*
- **Ngoại hình đã có (`vance.png`):** Cao bồi Steampunk đội mũ phớt nâu rộng vành gắn kính bảo hộ màu cam cháy + bánh răng đồng, khăn quàng cổ đỏ, áo khoác dài nâu nhiều khóa đồng và túi đạn.
- **Bảng màu VFX:** Vàng Đồng `#d97706`, Vàng Đạn Bạc `#fde047`, Cam Khói Thuốc Súng `#f59e0b`.
- **Cảm giác chơi:** Bắn tỉa dứt khoát kiểu cao bồi, canh **phát thứ 4 chắc chắn Chí Mạng** màu vàng chói xuyên thủng cả hàng quái!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Súng Lục):* Đạn bạc bay siêu nhanh có tia lửa đầu nòng; phát thứ 4 là **viên đạn vàng khổng lồ** kéo vệt sáng dài xuyên mọi mục tiêu.
  - `[Q] Loạt Đạn Bạc:` 6 tia đạn vàng-trắng xả đồng loạt theo hình quạt với tia khói thuốc súng.
  - `[E] Lộn Nhào & Bom Nổ:` Lộn ngược né đòn, thả 2 quả bom tròn có dây cháy chậm nổ thành cầu lửa cam + khói đen.
  - `[R] Bão Đạn Khai Hỏa:` Vance vào trạng thái **Bullet-Time** xả liên thanh 18 viên đạn vàng tầm nhiệt vẽ đầy vệt sáng khắp màn hình.

### 12. NYX — Sứ Giả Hư Không *(Phép Không Gian / Xuyên Giáp)*
- **Ngoại hình đã có (`nyx.png`):** Bay lơ lửng không chạm đất, áo choàng đen rách đuôi **bên trong lót cả dải ngân hà tím đầy sao lấp lánh**, mặt nạ trắng lạnh lùng có khe mắt tím phát sáng, đính tinh thể tím ở ngực.
- **Bảng màu VFX:** Tím Hư Không `#a855f7`, Hồng Tinh Vân `#e879f9`, Đen Vũ Trụ `#090514`.
- **Cảm giác chơi:** Huyền bí, xuyên giáp Boss cực mạnh, dịch chuyển linh hoạt và tạo Hố Đen nghiền nát cả bản đồ!
- **Thiết kế hình ảnh chiêu thức:**
  - *Đánh thường & Trấn Phái (Sách Ma Thuật):* 3 quả cầu ngân hà nhỏ có sao li ti xoay quanh tự truy đuổi mục tiêu.
  - `[Q] Tinh Thể Hư Không:` 3 mảnh pha lê tinh vân phát sáng phóng cong bám đuổi quái.
  - `[E] Dịch Chuyển Không Gian:` Xé toạc không gian tạo 2 vụ nổ tinh vân tím-hồng tại cả điểm biến mất lẫn điểm xuất hiện.
  - `[R] Hố Đen Tận Thế:` Mở **Hố Đen vũ trụ lõi đen viền tím-hồng** hút chặt mọi quái vào tâm suốt 3.2 giây rồi **phát nổ sụp đổ siêu tân tinh** cực lớn!

---

## PHẦN 3: HỒ SƠ ĐỒ HỌA CHI TIẾT QUÁI VẬT & BOSS (BẢN VẼ THIẾT KẾ)

> **Lưu ý mỹ thuật:** Toàn bộ quái và Boss nên vẽ cùng phong cách với **Cổ Thụ Ma Thần (`treant.png`)** và **Ma Vương Dung Nham (`magma.png`)** bạn đã gửi: chi tiết giàu chất liệu (đá, rêu, xương, nham thạch, băng, tinh vân), viền đen đậm `#14101f`, tạo hình uy lực nhưng vẫn hợp tỷ lệ với 12 tướng Chibi!

### 3.1 6 Loài Quái Thường (Cần thiết kế Sprite PNG `220–260px`)

| File PNG đề xuất | Tên & Bản đồ xuất hiện | Thiết kế ngoại hình chi tiết để vẽ | Hành vi chiến đấu trong game |
| :--- | :--- | :--- | :--- |
| `assets/mobs/slime.png` | **Slime Thảo Nguyên** *(Ch.1, Ch.2)* | Khối thạch tròn dẻo màu xanh lá sáng trong suốt, thấy vài bong bóng khí & mầm cỏ nhỏ bên trong, mặt tròn tinh nghịch mắt đen, đỉnh đầu có ánh bóng trắng. | Nhảy phập phồng áp sát cắn cận chiến. |
| `assets/mobs/goblin.png` | **Goblin Đột Kích** *(Ch.1, Ch.2)* | Yêu tinh nhỏ da xanh rêu, tai dài nhọn vểnh ngang, mắt vàng gian xảo, mặc khố da rách & băng quấn, tay cầm chùy gỗ có đinh sắt. | Chạy nhanh áp sát đánh cận chiến. |
| `assets/mobs/goblin_caravan.png` | **Goblin Kho Báu** *(Sự kiện Đoàn Kho Báu)* | Biến thể của Goblin mặc áo đỏ-vàng, **đeo bao tải khổng lồ đầy tiền vàng và ngọc lấp lánh trên lưng**, nét mặt hoảng hốt đang cắm đầu chạy! | Không đánh trả — cắm đầu chạy về Cổng Thoát & rải xu vàng dọc đường. |
| `assets/mobs/bat.png` | **Dơi Bào Tử Độc** *(Ch.2, Ch.5)* | Dơi quái có đôi cánh màng tím thẫm rách mép, tai lớn, mắt vàng rực, miệng nhỏ nanh nhọn, quanh thân có bụi bào tử tím/xanh độc. | Bay lơ lửng giữ khoảng cách, **bắn cầu độc tím tầm xa**. |
| `assets/mobs/skeleton.png` | **Chiến Binh Khô Lâu** *(Ch.3, Ch.6)* | Bộ xương chiến binh trắng ngà, hốc mắt phát lửa đỏ rực, đội mũ khăn kiểu chiến binh Ai Cập/Pharaoh rách nát, cầm thanh kiếm cong rỉ sét & khiên đồng nhỏ. | Áp sát chém cận chiến sát thương cao. *(Đồng minh của Morwen có thể đổi màu lửa mắt sang **xanh lục**!).* |
| `assets/mobs/golem.png` | **Người Đá Cổ Đại** *(Ch.3, Ch.4, Ch.5, Ch.6)* | Thân hình vuông vức lực lưỡng ghép từ nhiều tảng đá xám đen có rãnh cổ ngữ phát sáng xanh lam ở ngực và mắt, hai cánh tay đá to ngoại cỡ. | Đi chậm nhưng cực trâu máu, giáp dày. |
| `assets/mobs/voidknight.png` | **Hiệp Sĩ Hư Không** *(Ch.4, Ch.5, Ch.6)* | Kỵ sĩ hắc ám cao ráo mặc giáp sắt tím đen sắc nhọn, mũ trụ có **cặp sừng tinh thể tím**, khe mặt tối đen chỉ hiện 2 vệt mắt đỏ rực, áo choàng rách tỏa khói tím. | Rất nhanh, sát thương mạnh, hay xuất hiện dạng Tinh Anh. |
| `assets/mobs/turret.png` | **Tháp Pháo Laser (Đồng minh Nova)** | Ụ pháo cơ khí 3 chân chắc chắn màu xám sắt, đầu pháo tròn màu vàng công nghệ giống bộ đồ của Nova, có ống kính tròn phát sáng xanh cyan chĩa về phía mục tiêu. | Đứng yên tự xoay nòng bắn tia laser xanh. |

*(Ghi chú Quái Tinh Anh — **Elite**: Game tự phóng to `1.38x` từ quái thường + thêm hào quang + biết đặt vòng cảnh báo đỏ nổ trên đất. Bạn không cần vẽ riêng từng con Elite trừ khi muốn làm biến thể màu khác!)*

---

### 3.2 8 Con Boss Sử Thi (Cỡ đại `480px`, có 3 Giai Đoạn chiến đấu)

#### Boss 1 — Chương I: **VUA SLIME HOÀNG KIM** (`assets/bosses/slime_king.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Khối Slime khổng lồ màu **vàng mật ong ánh kim trong suốt** (nhìn thấy vài đồng xu vàng, thanh kiếm gãy và vương miện cổ chìm bên trong thân thạch!), trên đỉnh đầu đội **Vương miện hoàng gia vàng gắn hồng ngọc**, biểu cảm vừa bệ vệ vừa giận dữ với đôi mắt sắc lẹm.
- **Tông màu:** Vàng hoàng kim `#facc15`, Hổ phách `#d97706`, Ngọc đỏ `#ef4444`.
- **Chiêu trong game:** Nhảy dậm tạo vòng cầu vàng tỏa 360°, gọi vòng nổ đất liên tiếp; Pha 3 tỏa hào quang đỏ bắn vòng 18 cầu thạch vàng.

#### Boss 2 — Chương II: **CỔ THỤ MA THẦN** (`assets/bosses/treant.png` — *ĐÃ CÓ PNG ✓*)
- **Phân tích ảnh hiện có:** Quái vật cây cổ thụ khổng lồ bằng rễ xoắn phủ rêu xanh, hai vai gắn **hai tấm bia đá cổ chạm cổ ngữ vàng phát sáng**, bên trong lồng ngực phát sáng lõi xanh lục, hai bàn tay rễ cây quấn dây gai đỏ thẫm.
- **Định hướng VFX khớp đồ họa:** Đòn bắn vòng tròn dùng **quả cầu bào tử xanh lục** (`#4ade80`), vòng cảnh báo đỏ khi nổ nên thêm hiệu ứng **rễ gai trồi từ mặt đất**!

#### Boss 3 — Chương III: **RỒNG XƯƠNG SA MẠC** (`assets/bosses/bone_dragon.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Rồng xương cổ đại khổng lồ phủ cát vàng, hộp sọ rồng sắc nhọn đội **vương miện vàng Pharaoh có rắn hổ mang**, đôi cánh xương rách lơ lửng gió cát, trong lồng xương sườn chứa **lõi năng lượng tím-vàng rực cháy**, đuôi xương có chùy gai.
- **Tông màu:** Xương ngà `#e7e5e4`, Vàng Pharaoh `#fbbf24`, Lửa linh hồn xanh-tím `#a855f7`.
- **Chiêu trong game:** Khạc quạt 5 tia lửa xương, bão cát vòng tròn, gọi cột sét/vụ nổ cát dưới chân người chơi.

#### Boss 4 — Chương IV: **MA VƯƠNG DUNG NHAM** (`assets/bosses/magma.png` — *ĐÃ CÓ PNG ✓*)
- **Phân tích ảnh hiện có:** Người khổng lồ đá hắc diện thạch đen góc cạnh, toàn thân nứt rực sáng nham thạch cam-vàng rực rỡ, đầu đội vương miện tinh thể lửa, hai nắm đấm khổng lồ cháy rực.
- **Gắn liền cốt truyện & loot:** Canh giữ và rơi trực tiếp thanh **🔥 Hỏa Ngục Đại Kiếm (`inferno_blade.png`)** (cùng chất liệu đá đen + cổ ngữ nham thạch rực cam — khớp 100% thiết kế!).

#### Boss 5 — Chương V: **BĂNG LONG HOÀNG ĐẾ** (`assets/bosses/frost_dragon.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Rồng/Chiến thần băng tuyết đồ sộ bằng pha lê xanh thẳm và giáp băng sắc nhọn như mũi giáo, cặp sừng băng lớn tỏa sương lạnh, đôi mắt xanh trắng sáng rực, quanh vai bay các mảnh tinh thể băng lục giác, hơi thở sương mù trắng.
- **Tông màu:** Xanh băng đậm `#0284c7`, Xanh pha lê `#7dd3fc`, Trắng tuyết `#f0f9ff`.
- **Chiêu trong game:** Bắn vòng tinh thể băng 360°, gọi vòng băng nổ liên hoàn; Pha 3 bắn dày đặc 18 mảnh băng.

#### Boss 6 — Chương VI (Boss Cuối): **CHÚA TỂ HƯ KHÔNG** (`assets/bosses/void_lord.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Thực thể vũ trụ uy nghiêm bay lơ lửng, mặc chiến giáp đen viền vàng cổ đại bị nứt vỡ lộ **cơ thể tinh vân tím đen đầy sao**, sau lưng có **vòng hào quang nhật thực vỡ nát** xoay chậm và 4–6 cánh tay/xúc tu năng lượng hư không, gương mặt ẩn dưới vương miện sừng cong phát ánh sáng hồng-tím rực rỡ.
- **Tông màu:** Đen vũ trụ `#090514`, Tím Hư Không `#9333ea`, Hồng Neon `#e879f9`, Đỏ Hủy Diệt `#f43f5e`.
- **Vai trò:** Boss tối thượng kết thúc cốt truyện 6 chương & mở khóa World Tier 2–10!

#### Boss Ẩn 7 — Sự Kiện Huyết Nguyệt: **HUYẾT LANG MA VƯƠNG** (`assets/bosses/bloodwolf.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Ma sói khổng lồ đứng dáng bán nhân hung dữ, bộ lông đen thẫm xù gai có **vệt hoa văn phát sáng đỏ máu**, đôi mắt đỏ rực điên dại, móng vuốt dài nhỏ giọt huyết năng, cổ quấn xiềng xích sắt bị đứt phăng.
- **Tông màu:** Đỏ thẫm `#7f1d1d`, Đỏ tươi `#f43f5e`, Đen `#111827`.
- **Bối cảnh xuất hiện:** Xuất hiện trong màn sương đỏ tối mịt (Fog of War) khi hiến tế đủ 20 Huyết Ngọc → mắt đỏ & vệt máu phát sáng càng nổi bật!

#### Boss Ẩn 8 — Sự Kiện Đoàn Kho Báu: **VUA RƯƠNG QUÁI VẬT (MIMIC KING)** (`assets/bosses/mimic_king.png` — *Chưa có PNG*)
- **Ý tưởng tạo hình:** Một chiếc **Rương Kho Báu Hoàng Kim khổng lồ** mở toang nắp để lộ hàm răng trắng nhọn hoắt, **chiếc lưỡi tím dài thè ra ngoằn ngoèo**, hàng chục đồng xu vàng & viên ngọc trào ra từ miệng, trên nắp rương đội vương miện và có 2 con mắt vàng điên cuồng mọc ra, bốn chân gỗ/vàng mọc xuống đất đầy hài hước nhưng đáng sợ!
- **Tông màu:** Vàng kim `#fbbf24`, Gỗ nâu đỏ `#78350f`, Lưỡi tím `#a855f7`, Đỏ `#dc2626`.

---

## PHẦN 4: HỒ SƠ ĐỒ HỌA 5 NPC & VẬT THỂ BẢN ĐỒ

### 4.1 5 NPC (Nên vẽ dạng Chibi toàn thân `360px` + dùng cắt làm chân dung hộp thoại!)
1. **Học Giả Eldrin** *(Thánh Địa)*: Cụ già thông thái mặc áo choàng xanh dương đậm viền vàng, chòm râu trắng dài, đội mũ học giả nhỏ, đeo kính tròn, bên cạnh có **quyển Sổ Tay Quái Vật cổ dày cộp tự bay mở trang phát sáng**.
2. **Thợ Rèn Borin** *(Thánh Địa)*: Người lùn vạm vỡ râu cam đỏ tết bím, đeo tạp dề da nâu ám khói lửa, bắp tay nổi cơ, vác chiếc **búa rèn sắt khổng lồ đầu đỏ rực**, đứng cạnh lò lửa và đe sắt.
3. **Nữ Tu Sĩ Seraphina** *(Thánh Địa)*: Thiếu nữ thánh thiện tóc vàng dịu dàng, mặc áo lễ trắng tinh viền hồng-vàng, **vòng hào quang ánh sáng vàng lơ lửng trên đầu**, tay nâng quyền trượng ánh sáng gắn pha lê hồng.
4. **Thương Nhân Bóng Đêm Shade** *(Xuất hiện ngẫu nhiên trong map)*: Nhân vật bí ẩn trùm kín áo choàng tím đen đầy túi bí mật & cổ vật treo quanh thắt lưng, khuôn mặt ẩn trong bóng tối mũ trùm chỉ lộ **đôi mắt hồng-tím sáng rực** và nụ cười bí hiểm, cầm **đèn lồng lửa tím**.
5. **Kỵ Sĩ Lạc Lối** *(Sự kiện giải cứu trong map)*: Kỵ sĩ mặc giáp bạc-vàng hơi trầy xước sau trận đánh, mũ trụ mở mặt lo âu, thắt lưng treo **Chìa Khóa Rương Vàng to bản phát sáng**.

### 4.2 Vật thể tương tác nổi bật trên bản đồ (Prop & Interactive Art)
- **Bàn Đá Dịch Chuyển (Hub):** Bệ đá tròn chạm 7 biểu tượng chương, ở giữa có **khối pha lê xanh thiên thanh khổng lồ xoay lơ lửng** tỏa vòng sáng.
- **Cổng Cổ Ngữ (Portal):** Khung cổng đá hình vòm chạm cổ ngữ phát sáng; **2 trạng thái đồ họa**:
  - *Bị khóa:* Đỏ sậm, chằng chịt **xiềng xích sắt đen bắt chéo + ổ khóa đầu lâu đỏ rực**.
  - *Đã mở:* Vòng xoáy năng lượng vàng/xanh lam sáng rực hút ánh sáng vào tâm.
- **Vật thể 5 Sự Kiện:** Bàn Thờ Máu chạm đầu sói, Cột Đá Cổ (Monolith) khắc ấn tím phát tia laser, Tinh Thể Vết Nứt (tảng pha lê tím nứt rạn), Rương Khổng Lồ viền vàng khảm ngọc, Đền Giao Kèo Ác Quỷ có tượng quỷ sừng đen lửa đỏ.
- **19 Loại Vũ Khí & 6 Ô Trang Bị:** Vẽ đồng bộ góc chéo 45° giống `inferno_blade.png` — đặc biệt 6 món **Vũ Khí Boss chế tạo tại Borin** (*Hỏa Ngục Đại Kiếm, Kiếm Hoàng Kim Cổ, Cung Trường Cổ Thụ, Lưỡi Hái Pharaoh, Cầu Pha Lê Băng Tâm, Song Đao Hư Không*).

---

## PHẦN 5: LỘ TRÌNH ƯU TIÊN THIẾT KẾ ĐỒ HỌA (TẠO ẤN TƯỢNG MẠNH NHẤT)

Để game nâng tầm đồ họa **nhanh nhất và "lột xác" rõ rệt nhất**, bạn nên thiết kế theo đúng thứ tự 5 bước sau:

1. **Ưu tiên #1 — 6 Boss PNG còn lại** (`slime_king`, `bone_dragon`, `frost_dragon`, `void_lord`, `bloodwolf`, `mimic_king`): Khi đủ 8/8 Boss dùng ảnh PNG chất lượng như `treant.png` và `magma.png`, mọi chương chiến đấu và sự kiện ẩn đều đạt chất lượng AAA ngay lập tức!
2. **Ưu tiên #2 — 6 loài Quái Thường + Goblin Kho Báu** (`slime`, `goblin`, `goblin_caravan`, `bat`, `skeleton`, `golem`, `voidknight`): Thay toàn bộ quái vẽ hình tròn/hình vuông hiện tại bằng sprite Chibi chi tiết — bản đồ nhìn sẽ sống động gấp 5 lần!
3. **Ưu tiên #3 — Nâng cấp VFX Chiêu Thức bằng Code cho 12 Tướng:** Không cần vẽ ảnh — bạn chỉ cần duyệt hoặc chỉnh sửa mô tả ở **Phần 2** là mình code ngay hiệu ứng ánh sáng, rồng lửa, gai băng, hố đen, mưa kiếm cực kỳ mượt 60 FPS!
4. **Ưu tiên #4 — Chân dung & Sprite 5 NPC** (`eldrin`, `borin`, `seraphina`, `shade`, `knight`): Làm khung hội thoại RPG và Thánh Địa Hub đẹp lung linh.
5. **Ưu tiên #5 — Icon 19 Vũ Khí, 5 Vũ Khí Boss & Vật Thể Cổng/Đền Thờ:** Hoàn thiện độ chi tiết trong Kho Đồ và môi trường.

> 💡 **Mẹo làm việc nhanh:** Bất cứ khi nào bạn vẽ hoặc tạo xong 1 lô ảnh mới (ví dụ 6 con Boss hoặc 6 con Quái thường trên nền trắng), bạn chỉ cần **gửi thẳng ảnh vào khung chat** kèm tên con nào là gì — mình sẽ tự động tách nền trắng hoàn hảo, cắt khung chuẩn kích thước, đưa vào `assets/` và gắn trực tiếp vào code game cho bạn!
