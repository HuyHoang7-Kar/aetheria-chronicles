/* ============================================================================
   CHƯƠNG I: "LỜI SẤM TRUYỀN & QUỶ LỰC RỪNG BIÊN GIỚI"
   Dữ liệu cốt truyện, 9 cảnh thoại, 12 NPC, 4 vật thể manh mối, 3 manh mối & 2 giải đố
   Export toàn cục: window.STORY_CH1 (tập trung Ma Vương & Giáo Hoàng Valerius hiền từ)
   ============================================================================ */
(function (global) {
  'use strict';

  function makeLine(speaker, title, side, color, text) {
    return { speaker, title, role: title, side, color, text };
  }

  /**
   * 7 mốc mục tiêu HUD (step 0 -> step 6).
   */
  const QUEST_STEPS = [
    '📜 Ch.I (1/7): Đến Quảng Trường gặp Nyx & Giáo Hội',
    '📜 Ch.I (2/7): Ghé Lò Rèn Lão Bách nhận Ổ Khảm Thánh Ấn',
    '📜 Ch.I (3/7): Ra Rừng Biên Giới nói chuyện với Bác Ba Tiều Phu',
    '📜 Ch.I (4/7): Cứu Thương Nhân Hải trong Rừng Biên Giới',
    '📜 Ch.I (5/7): Đột kích Doanh Trại Goblin & hạ Thủ Lĩnh Goblin',
    '📜 Ch.I (6/7): Tiến vào Bàn Thờ Rừng đánh bại Vua Slime',
    '📜 Ch.I (7/7): Về Thành Phố báo cáo Đội Trưởng Tùng & Bé Mây'
  ];

  const QUEST_STEP_HINTS = [
    'Đến Quảng Trường Thành Phố gặp Nyx, Hồng Y Malakor, Đại Giám Mục Thaddeus và Đức Giáo Hoàng Valerius.',
    'Ghé Lò Rèn Lão Bách ở Thành Phố Aetheria nhận Ổ Khảm Thánh Ấn do Đức Giáo Hoàng gửi tặng.',
    'Qua Cổng Nam tiến vào Rừng Biên Giới Ch.I và nói chuyện với Bác Ba Tiều Phu.',
    'Tìm và giải cứu Thương Nhân Hải trong Rừng Biên Giới, thu thập manh mối về chuyến xe nửa đêm.',
    'Đột kích Doanh Trại Goblin và đánh bại Mini-Boss Thủ Lĩnh Goblin.',
    'Tiến vào Bàn Thờ Rừng đánh bại Boss Vua Slime để chặn đứng lõi Ma Thạch.',
    'Quay về Thành Phố Aetheria báo cáo Đội Trưởng Tùng và trao tin bình an cho Bé Mây.'
  ];

  /**
   * Toàn bộ 9 cảnh thoại nguyên văn Chương I.
   * Màu nhân vật:
   * Kael #f59e0b | Lyra #38bdf8 | Nyx #a855f7 | Valerius #fde047 | Thaddeus #60a5fa
   * Malakor #ef4444 | Dân làng/Lính #86efac | Quái #f43f5e | Dẫn chuyện #cbd5e1
   */
  const SCENES = {
    ch1_intro_square: [
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Giữa quảng trường ngập cờ trắng viền vàng của Giáo Hội, lòng bàn tay Kael bỗng bừng lên Dấu Ấn Sấm Truyền diệt Ma Vương. Đám đông dân chúng xì xào vây kín bậc thềm Thánh Đường.'
      ),
      makeLine(
        'Hồng Y Malakor', 'Thủ Lĩnh Phái Kim Quyền (70%)', 'right', '#ef4444',
        'Kẻ lang thang nào dám giả mạo Sấm Truyền ngay trước Thánh Đường?! Cả vương quốc này đều biết Tiểu thư Nyx đã được Giáo Hội sắc phong làm Anh Hùng diệt Ma Vương từ nửa năm trước!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Ngươi cũng muốn tranh danh hiệu này sao? Nếu chỉ dựa vào vết sáng mờ nhạt trên tay, bước ra khỏi cổng thành nửa dặm là đủ làm mồi cho quân đoàn Ma Vương rồi.'
      ),
      makeLine(
        'Đại Giám Mục Thaddeus', 'Thủ Lĩnh Phái Thánh Thuần (30%)', 'left', '#60a5fa',
        'Dừng lại, Malakor! Ta đã đích thân kiểm chứng dao động trên tay cậu thanh niên này. Đó là Thánh Ấn Sấm Truyền thật sự — dấu hiệu cho thấy Ma Vương đang thức tỉnh nhanh hơn chúng ta tưởng.'
      ),
      makeLine(
        'Hồng Y Malakor', 'Thủ Lĩnh Phái Kim Quyền (70%)', 'right', '#ef4444',
        'Thaddeus! Ông dám hạ thấp Anh Hùng do đa số Thánh Điện công nhận?! Phái của ông chỉ chiếm ba phần mười Giáo Hội mà muốn chia rẽ nội bộ lúc đại họa sắp đến sao?!'
      ),
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Lính áo vàng rút giáo chĩa thẳng về phía Thaddeus. Đúng lúc không khí căng như dây đàn, tiếng trượng vàng gõ nhẹ xuống thềm đá. Giáo Hoàng Valerius bước ra với nụ cười hiền từ.'
      ),
      makeLine(
        'Giáo Hoàng Valerius', 'Giáo Hoàng Thánh Quang', 'right', '#fde047',
        'Bình tĩnh nào các con của ta. Bóng tối của Ma Vương đang bao trùm biên giới. Một ngọn đuốc đã quý, nay có hai ngọn đuốc cùng cháy há chẳng phải phúc phần lớn nhất của nhân loại sao?'
      ),
      makeLine(
        'Giáo Hoàng Valerius', 'Giáo Hoàng Thánh Quang', 'right', '#fde047',
        'Kael, Nyx — Giáo Hội không được phép chia rẽ khi kẻ thù chung là Ma Vương đang trỗi dậy. Từ hôm nay hai con sẽ đồng hành cùng nhau, dẫn đội tiên phong dẹp loạn Ma Thạch ngoài Rừng Biên Giới. Ta cử thêm Lyra — học giả giỏi nhất của Thaddeus — đi cùng hỗ trợ.'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Chào anh, Kael. Phái bảy mươi phần trăm của Hồng Y luôn nặng chuyện địa vị và tiền tài, nhưng trước mặt Đức Giáo Hoàng họ không dám làm trái đâu. Chúng ta cứ tập trung hết sức ngăn chặn Ma Vương thôi.'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Tuân lệnh Đức Giáo Hoàng. Nhưng ta nói trước với tên lính mới này: mục tiêu của ta là tiêu diệt Ma Vương, kẻ nào yếu ớt kéo chân ta sẽ bị bỏ lại phía sau đấy. Trước khi ra cổng, ghé qua Lò Rèn Lão Bách nhận lễ vật của Đức Giáo Hoàng đi.'
      )
    ],

    ch1_forge_socket: [
      makeLine(
        'Lão Bách', 'Thợ Rèn Thành Phố', 'right', '#86efac',
        'À, cậu là Kael trong lời đồn đấy à? Vừa nãy sứ giả của Đức Giáo Hoàng mang tới cho ta chiếc hộp nhung này, dặn bằng mọi giá phải gắn lên vũ khí của cậu trước khi lên đường đánh Ma Vương.'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Đây là cái gì vậy bác Bách? Một ổ khảm đá cổ à?'
      ),
      makeLine(
        'Lão Bách', 'Thợ Rèn Thành Phố', 'right', '#86efac',
        'Ngài gọi nó là \'Ổ Khảm Thánh Ấn\'. Mỗi khi cậu hạ được bọn Thủ Lĩnh quái vật, lấy Ấn Nguyên Tố rơi từ chúng khảm vào đây thì vũ khí sẽ chuyển hóa sức mạnh của chúng thành lưỡi thép chống lại quân đoàn Ma Vương.'
      ),
      makeLine(
        'Lão Bách', 'Thợ Rèn Thành Phố', 'right', '#86efac',
        'Đúng là kỹ nghệ rèn cổ xưa thất truyền, ghép vào kiếm phát sáng đẹp thật! À mà khoan... sáng nay ta thấy gã Tu Sĩ Mạc đi ngang cửa lò, đôi ủng dính đầy đất sét đỏ vùng Rừng Đông dù miệng cứ chối bay chối biến là chưa từng bước chân ra khỏi Thánh Đường.'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Đất sét đỏ Rừng Đông ư? Lạ thật, để tôi ghi chú lại chi tiết đó để kiểm tra xem có ai đang buôn lậu vật tư chiến tranh không. Còn bây giờ ra cổng gặp Bác Ba Tiều Phu trước thôi, Kael!'
      )
    ],

    ch1_forest_gate: [
      makeLine(
        'Bác Ba Tiều Phu', 'Dân Làng Ven Rừng', 'right', '#86efac',
        'Khoan đã các vị đại nhân! Đừng xông vào sâu! Cả cánh rừng này phát điên từ đêm qua rồi!'
      ),
      makeLine(
        'Bác Ba Tiều Phu', 'Dân Làng Ven Rừng', 'right', '#86efac',
        'Lũ Slime mọi ngày hiền khô nay tự dưng sủi bọt tím đen, ăn mòn cả rìu sắt của tôi. Đám Goblin thì kéo nhau dựng rào chắn, chúng vái lạy một cái hòm gỗ vỡ có khắc hình mặt trời vàng — y hệt huy hiệu trên áo choàng của cô gái tóc tím kia!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Huy hiệu Phái Kim Quyền của Hồng Y Malakor?! Không thể nào... Tại sao hòm đồ chứa Ma Thạch lại rơi vào giữa doanh trại lũ Goblin?'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Nồng độ Quỷ Lực từ khu rừng này đang tăng vọt, chứng tỏ tàn dư của Ma Vương đang khuếch tán rất nhanh. Bác Ba, bác mau về cổng thành báo cho Đội Trưởng Tùng gia cố phòng thủ đi. Chúng tôi sẽ vào sâu xử lý ngay.'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Đi thôi Nyx, Lyra. Nhớ để ý xem còn người dân nào kẹt trong rừng không — bố của Bé Mây ở thành phố vẫn chưa thấy về.'
      )
    ],

    ch1_refugee_and_pillar: [
      makeLine(
        'Thương Nhân Hải', 'Người Chạy Nạn', 'right', '#86efac',
        'Cứu tôi với! Cảm ơn trời đất, là các vị Anh Hùng! Đoàn xe của tôi bị kẹt ngay cạnh chiếc xe ngựa vỡ kia...'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Bình tĩnh bác Hải, quái quanh đây đã dọn rồi. Chiếc xe ngựa khắc huy hiệu Giáo Hội kia xảy ra chuyện gì?'
      ),
      makeLine(
        'Thương Nhân Hải', 'Người Chạy Nạn', 'right', '#86efac',
        'Kinh khủng lắm! Khoảng nửa đêm giờ Tý hôm qua, đám tu sĩ áo xám áp tải mấy hòm đá tím đi qua đường Rừng Đông. Vừa thấy lũ quái lao ra, chúng chẳng thèm đánh mà cố tình đạp tung một hòm đá xuống vũng bùn cho con Slime khổng lồ nuốt trọn, rồi bỏ chạy thục mạng!'
      ),
      makeLine(
        'Thương Nhân Hải', 'Người Chạy Nạn', 'right', '#86efac',
        'Tôi còn nhặt được mảnh giấy vận chuyển đóng Dấu Sáp Đỏ ghi \'Cổng Đông — 00:30\' rơi từ xe chúng nữa. À, lúc sáng tôi thấy Ông Năm hái thuốc bị thương ở chân, ông ấy chạy về hướng bìa rừng rồi làm rơi lại giỏ thuốc quanh đây.'
      ),
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Bất ngờ một con Goblin Tinh Anh ẩn nấp sau tán cây lao vụt ra chém thẳng vào góc khuất sau lưng Nyx! Giáp phép của Nyx vỡ tan trong tích tắc.'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Không... tránh ra!! Ta không muốn chết ở cái xó rừng bẩn thỉu này!!'
      ),
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Đôi mắt Nyx ánh lên nỗi sợ hãi tột độ khác hẳn vẻ kiêu ngạo thường ngày. Kael lập tức lao tới vung đại kiếm gạt phăng nhát chém, vai sượt một đường máu, còn Lyra tung Cầu Tinh Tú đánh gục con quái.'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Cô không sao chứ, \'Anh Hùng\'? Chúng ta cùng chung mục tiêu hạ Ma Vương, lúc hết giáp phép cứ lùi sau lưng tôi, đừng cố gồng một mình!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        '...Cảm ơn. Cầm lấy lọ thuốc băng vai đi, ta không thích nợ ơn ai. Nhưng... cú đỡ vừa rồi không tệ đâu, Kael. Có lẽ đồng hành cùng hai người là lựa chọn đúng đắn.'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Chúng ta đã có đủ manh mối về chiếc xe nửa đêm rồi. Tiến thẳng tới Doanh Trại Goblin dọn sạch đám tay sai của Ma Vương thôi!'
      )
    ],

    ch1_goblin_intro: [
      makeLine(
        'Thủ Lĩnh Goblin', 'Mini-Boss Chương I', 'right', '#f43f5e',
        'Khè khè! Đá tím của Ma Vương! Áo vàng vứt đá tím! Nghiền nát loài người!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Áo vàng vứt đá tím cho ngươi?! Lũ khốn Phái Kim Quyền dám bỏ mặc biên giới để trục lợi giữa lúc Ma Vương sắp hồi sinh sao?! Kael, đập tan doanh trại này cùng tôi!'
      )
    ],

    ch1_goblin_clear: [
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Thủ Lĩnh Goblin ngã gục, rơi ra một viên Ấn Cuồng Bạo Goblin rực đỏ cùng một lá mật thư đóng Dấu Sáp Đỏ. Khi Kael cầm viên Ấn lên, Ổ Khảm Thánh Ấn trên vũ khí bừng sáng ấm áp, hấp thụ trọn luồng Quỷ Lực vừa tỏa ra từ xác quái.'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Tuyệt vời! Ổ Khảm của Đức Giáo Hoàng thật sự thanh lọc được Quỷ Lực từ bọn Thủ Lĩnh để cường hóa vũ khí cho anh. Nhớ mang viên Ấn Cuồng Bạo này về Lò Rèn Lão Bách khảm vào kiếm nhé!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Hai người xem tờ mật thư trong người tên Goblin này đi... \'Cứ để lũ quái biên giới làm loạn thêm vài tuần. Dân chúng càng hoảng sợ Ma Vương thì Nhà Vua càng phải rót thêm ngân khố vào quỹ chiến tranh của ta.\' — Đóng dấu sáp đỏ của Hồng Y Malakor!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Khốn kiếp... ta tưởng bọn họ tôn ta làm Anh Hùng là để bảo vệ vương quốc! Hóa ra trong mắt Hồng Y Malakor, cả ta lẫn dân lành đều chỉ là công cụ kiếm tiền và địa vị!'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Đừng để cơn giận làm mình rối trí, Nyx. Lúc này con Vua Slime nuốt hòm Ma Thạch ở Bàn Thờ Rừng mới là mối nguy trước mắt. Chúng ta hạ nó trước để bảo vệ thành phố!'
      )
    ],

    ch1_slime_intro: [
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Cẩn thận! Vua Slime đã nuốt trọn cả hòm Ma Thạch, Quỷ Lực bên trong bụng nó đang cộng hưởng thẳng với ấn ký của Ma Vương!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Kael, anh thu hút đòn chính diện, tôi và Lyra sẽ dồn phép phá lõi của nó! Hãy cho cả thành phố thấy chúng ta là đồng đội thật sự!'
      )
    ],

    ch1_slime_clear: [
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Vua Slime nổ tan thành hàng trăm mảnh. Luồng Quỷ Lực khổng lồ bên trong lõi Ma Thạch bắn thẳng lên bầu trời thành một cột sáng tím rực xé mây — tiếng gầm cổ xưa của Ma Vương vọng về từ chân trời xa!'
      ),
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        'Cùng lúc đó, phần tinh hoa còn lại của Vua Slime hòa thẳng vào Ổ Khảm Thánh Ấn trên vũ khí của Kael khiến lưỡi kiếm tỏa sáng rực rỡ và sắc bén hơn hẳn.'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Lưỡi kiếm tràn đầy sức mạnh rồi... Nhưng cột sáng vừa rồi là điềm chẳng lành.'
      ),
      makeLine(
        'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
        'Không ổn rồi! Cột Quỷ Lực vừa nãy là tín hiệu thức tỉnh quân đoàn Ma Vương — và dòng khí độc đang chảy thẳng về hướng Đầm Lầy Độc ở phía Nam!'
      ),
      makeLine(
        'Nyx', 'Anh Hùng Giáo Hội', 'right', '#a855f7',
        'Đỡ vai anh đi Kael, vai anh vẫn chảy máu kìa. Hôm nay không có anh và Lyra thì tôi tiêu rồi... Về Thành Phố báo cáo ngay cho Đội Trưởng Tùng và Đại Giám Mục Thaddeus để chuẩn bị tiến quân xuống Đầm Lầy thôi!'
      )
    ],

    ch1_epilogue_town: [
      makeLine(
        'Đội Trưởng Tùng', 'Lính Gác Phái Thánh Thuần (30%)', 'right', '#86efac',
        'Ba vị đã trở về bình an! Cả thành phố vừa thấy cột Quỷ Lực ngoài rừng. Đại Giám Mục Thaddeus xác nhận tàn quân của Ma Vương đang tràn xuống Đầm Lầy Độc — dân làng chài dưới đó đã mất liên lạc hoàn toàn!'
      ),
      makeLine(
        'Bé Mây', 'Con Gái Người Hái Thuốc', 'right', '#86efac',
        'Chú Kael ơi! Trong giỏ thuốc chú mang về có mẩu giấy viết bằng than của bố cháu! Bố cháu viết là bị thương ở chân nhưng được một cô cung thủ áo xanh tên Sylvan cứu và đưa sang bìa Đầm Lầy Độc lánh nạn rồi! Cháu cảm ơn các chú cô nhiều lắm!'
      ),
      makeLine(
        'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
        'Vậy mục tiêu tiếp theo đã rõ: chúng ta tiến xuống Đầm Lầy Độc (Chương II), cứu Ông Năm, tìm gặp nữ cung thủ Sylvan và chặn đứng bước tiến của Ma Vương!'
      ),
      makeLine(
        'Dẫn chuyện', '', 'left', '#cbd5e1',
        '--- TẠI ĐẠI SẢNH THÁNH ĐƯỜNG AETHERIA ---'
      ),
      makeLine(
        'Hồng Y Malakor', 'Thủ Lĩnh Phái Kim Quyền (70%)', 'right', '#ef4444',
        'Thưa Đức Giáo Hoàng, con bé Nyx đang ngày càng thân thiết với tên Kael và còn dám điều tra lô hàng của phái chúng thần ngoài rừng. Xin Ngài hãy ra lệnh tách hai đứa chúng nó ra—'
      ),
      makeLine(
        'Giáo Hoàng Valerius', 'Giáo Hoàng Thánh Quang', 'right', '#fde047',
        'Đủ rồi, Malakor. Hãy gạt bỏ lòng tham của ngươi sang một bên đi. Nhân loại đang đối mặt với Ma Vương; Kael và Nyx càng đồng tâm hiệp lực, thu thập thật nhiều Ấn Nguyên Tố và tiêu diệt Ma Vương càng sớm thì càng tốt.'
      ),
      makeLine(
        'Giáo Hoàng Valerius', 'Giáo Hoàng Thánh Quang', 'right', '#fde047',
        'Hãy tiếp tục hỗ trợ tốt nhất cho hai vị Anh Hùng tiến xuống Đầm Lầy Độc. Chỉ khi Ma Vương ngã xuống hoàn toàn, một kỷ nguyên mới thật sự mới có thể bắt đầu...'
      )
    ]
  };

  /**
   * 3 Manh Mối cho Giải Đố 1 (Đối chất Tu Sĩ Mạc tại Thành Phố).
   */
  const CLUES = {
    clue_midnight_cart: {
      id: 'clue_midnight_cart',
      title: 'Lời khai xe ngựa lúc nửa đêm',
      sourceNpcId: 'npc_innkeeper_sau',
      sourceName: 'Bà Sáu',
      icon: '🌙',
      summary: 'Đúng nửa đêm giờ Tý hôm qua, Bà Sáu thấy cỗ xe ngựa đen khắc huy hiệu mặt trời của Hồng Y lén rời kho hậu cần nhà thờ lao thẳng ra Cổng Đông, bánh xe dính đầy đất sét đỏ.'
    },
    clue_red_mud_boots: {
      id: 'clue_red_mud_boots',
      title: 'Đôi ủng dính đất sét đỏ Rừng Đông',
      sourceNpcId: 'npc_blacksmith_bach',
      sourceName: 'Lão Bách',
      icon: '🥾',
      summary: 'Sáng sớm nay Lão Bách thấy tận mắt đôi ủng của Tu Sĩ Mạc dính đầy đất sét đỏ Rừng Đông — loại bùn chỉ có ở lối đi ra Rừng Biên Giới.'
    },
    clue_east_manifest: {
      id: 'clue_east_manifest',
      title: 'Tờ vận đơn Dấu Sáp Đỏ (Cổng Đông — 00:30)',
      sourceNpcId: 'npc_refugee_hai',
      sourceName: 'Thương Nhân Hải',
      icon: '📜',
      summary: 'Mảnh giấy vận chuyển đóng Dấu Sáp Đỏ ghi "Cổng Đông — 00:30" rơi từ xe ngựa chở mấy hòm Ma Thạch ngoài Rừng Biên Giới.'
    }
  };

  /**
   * Dàn 12 NPC chi tiết (9 NPC Thành Phố Aetheria + 3 NPC Rừng Biên Giới Ch.I).
   */
  const NPCS = [
    // ==================== 9 NPC TẠI THÀNH PHỐ AETHERIA ====================
    {
      id: 'npc_nyx',
      name: 'Nyx',
      title: 'Anh Hùng Giáo Hội',
      zone: 'town',
      roleType: 'story',
      anchor: { x: 2595, y: 2350 },
      palette: {
        cloak: '#581c87',
        robe: '#581c87',
        trim: '#facc15',
        hair: '#c084fc',
        skin: '#fde68a',
        hat: 'hood',
        hatColor: '#3b0764',
        prop: 'orb',
        accent: '#facc15'
      },
      ambientBarks: [
        'Đừng tưởng có Sấm Truyền là giỏi...',
        'Mục tiêu của ta là tiêu diệt Ma Vương!',
        'Chuẩn bị đủ thuốc trước khi ra rừng.'
      ],
      dialogues: {
        early: 'Nếu ngươi sẵn sàng chứng minh bản thân trước cuộc chiến diệt Ma Vương thì nói chuyện với ta để bắt đầu lễ xuất quân.',
        mid: 'Ghé Lão Bách nhận Ổ Khảm Thánh Ấn rồi ra Rừng Biên Giới ngay. Ta sẽ bám sát phía sau.',
        post: 'Không ngờ đám Hồng Y lại tham tiền đến mức bỏ mặc biên giới. Kệ bọn chúng đi, Kael — chúng ta cứ đồng lòng hạ sạch tay sai Ma Vương ở Đầm Lầy Độc đã!'
      }
    },

    {
      id: 'npc_acolyte_mac',
      name: 'Tu Sĩ Mạc',
      title: 'Tu Sĩ Áo Xám — Phái 70%',
      zone: 'town',
      roleType: 'puzzle',
      anchor: { x: 3040, y: 1075 },
      palette: {
        cloak: '#475569',
        robe: '#475569',
        trim: '#ef4444',
        hair: '#1e293b',
        skin: '#fed7aa',
        hat: 'hood',
        hatColor: '#334155',
        prop: 'scroll',
        accent: '#ef4444'
      },
      ambientBarks: [
        'Hừ, tránh ra, ta đang cầu nguyện!',
        'Đêm qua ta ngủ say trong nhà thờ mà...',
        'Mấy tên mạo hiểm giả lắm chuyện thật!'
      ],
      dialogues: {
        early: 'Nhìn gì? Đêm qua ta ở lì trong Thánh Đường cầu nguyện cho vương quốc chiến thắng Ma Vương, chẳng hề bước chân ra khỏi cổng thành nửa bước đâu nhé!',
        mid: 'Hừ, có bằng chứng gì mà cứ lảng vảng quanh ta? Không có chứng cứ thì câm miệng lại!',
        post: '(Khi đã bị giải đố vạch mặt) Đ-đừng nói với Hồng Y là ta làm rơi chìa khóa hòm quỹ đen... ta chỉ làm theo lệnh thôi mà!'
      }
    },

    {
      id: 'npc_innkeeper_sau',
      name: 'Bà Sáu',
      title: 'Chủ Quán Trọ',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 3795, y: 2970 },
      grantsClue: { stage: 'early', clueId: 'clue_midnight_cart' },
      palette: {
        cloak: '#b45309',
        robe: '#b45309',
        trim: '#fef08a',
        hair: '#78350f',
        skin: '#fde68a',
        hat: 'apron',
        hatColor: '#fef3c7',
        prop: 'mug',
        accent: '#fef08a'
      },
      ambientBarks: [
        'Nửa đêm xe chạy ầm ầm ai ngủ được!',
        'Khách buôn Đầm Lầy bặt tăm cả tuần...',
        'Cầu cho hai vị Anh Hùng thắng Ma Vương!'
      ],
      dialogues: {
        early: '(Cấp Manh Mối 1: clue_midnight_cart) Này cậu Kael, ghé tai lại đây tôi kể: đúng nửa đêm giờ Tý hôm qua, tôi thức pha trà thì thấy một cỗ xe ngựa đen khắc huy hiệu mặt trời của Hồng Y lén rời kho hậu cần nhà thờ, lao thẳng ra Cổng Đông, bánh xe dính đầy đất sét đỏ! Hỏi đám tu sĩ áo xám thì chúng chối bay chối biến!',
        mid: 'Gã Tu Sĩ Mạc đứng ở góc kia kìa, sáng nay mặt cắt không còn giọt máu. Cậu gom thêm chứng cứ ngoài rừng rồi thử ra đối chất với hắn xem!',
        post: 'Cột Quỷ Lực ngoài rừng làm cả quán tôi rung rinh bát đĩa! Các cậu đi Đầm Lầy Độc nhớ cẩn thận nhé!'
      }
    },

    {
      id: 'npc_blacksmith_bach',
      name: 'Lão Bách',
      title: 'Thợ Rèn Lão Luyện',
      zone: 'town',
      roleType: 'merchant',
      anchor: { x: 1545, y: 2045 },
      grantsClue: { stage: 'mid', clueId: 'clue_red_mud_boots' },
      palette: {
        cloak: '#374151',
        robe: '#374151',
        trim: '#f97316',
        hair: '#d1d5db',
        skin: '#fed7aa',
        hat: 'bandana',
        hatColor: '#b45309',
        prop: 'hammer',
        accent: '#f97316'
      },
      ambientBarks: [
        'Rèn thép tốt nhất cho đội diệt Ma Vương!',
        'Mang Ấn Boss Phụ tới ta khảm cho!',
        'Ủng gã Tu Sĩ Mạc dính bùn đỏ lòm!'
      ],
      dialogues: {
        early: 'Lại đây Kael, ta có hộp Ổ Khảm Thánh Ấn đích thân Đức Giáo Hoàng gửi riêng cho cậu để chống lại quân đoàn Ma Vương.',
        mid: '(Cấp Manh Mối 2: clue_red_mud_boots) Nhắc lại kẻo cậu quên: sáng sớm nay ta thấy tận mắt đôi ủng của Tu Sĩ Mạc dính đầy đất sét đỏ Rừng Đông, thứ bùn chỉ có ở lối đi ra Rừng Biên Giới! À, hạ Boss phụ nhớ mang Ấn Khảm về đây ta ép vào vũ khí cho.',
        post: 'Thanh kiếm của cậu sau trận Vua Slime sáng rực sắc khí quá! Cứ mang thêm Ấn Độc từ Đầm Lầy về đây ta khảm tiếp để đập tan Ma Vương!'
      }
    },

    {
      id: 'npc_herb_girl_may',
      name: 'Bé Mây',
      title: 'Con Gái Người Hái Thuốc',
      zone: 'town',
      roleType: 'quest',
      anchor: { x: 3120, y: 3050 },
      reward: {
        flag: 'ch1_may_basket_done',
        gold: 150,
        potions: [{ id: 'potion_hp', qty: 2 }],
        desc: '2x Bình Hồi Máu + 150 Vàng'
      },
      palette: {
        cloak: '#15803d',
        robe: '#15803d',
        trim: '#86efac',
        hair: '#3f2305',
        skin: '#fde68a',
        hat: 'ribbon',
        hatColor: '#f472b6',
        prop: 'herbs',
        accent: '#86efac'
      },
      ambientBarks: [
        'Bố ơi, sao bố chưa về...',
        'Mấy chú lính áo vàng đuổi cháu đi...',
        'Chú Kael ơi giúp cháu tìm bố với!'
      ],
      dialogues: {
        early: 'Chú Kael ơi, bố cháu là Ông Năm vào Rừng Biên Giới hái cỏ giải độc từ sáng sớm mà chưa về. Nếu chú thấy chiếc Giỏ Dược Thảo của bố trong rừng thì mang về cho cháu nhé!',
        mid: 'Chú đã tìm thấy dấu vết của bố cháu ngoài Rừng Biên Giới chưa ạ? Cháu lo quá...',
        post: 'Bố cháu được cô cung thủ Sylvan cứu sang bìa Đầm Lầy rồi! Cháu tặng chú số thuốc tốt nhất của nhà cháu để chú lên đường cứu bố và đánh bại Ma Vương nhé!'
      }
    },

    {
      id: 'npc_grandma_lan',
      name: 'Bà Ngoại Lan',
      title: 'Trưởng Lão Khu Phố',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 1345, y: 2935 },
      palette: {
        cloak: '#64748b',
        robe: '#64748b',
        trim: '#e2e8f0',
        hair: '#f1f5f9',
        skin: '#fde68a',
        hat: 'shawl',
        hatColor: '#475569',
        prop: 'cane',
        accent: '#e2e8f0'
      },
      ambientBarks: [
        'Năm mươi năm trước Ma Vương từng đánh...',
        'Nhìn hai vị Anh Hùng trẻ mà mừng quá!',
        'Cầu trời che chở lũ trẻ!'
      ],
      dialogues: {
        early: 'Bà sống ở Aetheria này bảy chục năm rồi cháu ạ. Năm mươi năm trước Ma Vương từng suýt san phẳng kinh thành. May mà lần này có cả cháu lẫn cô bé Nyx cùng đứng lên bảo vệ bà con.',
        mid: 'Nghe nói ngoài rừng có căn phòng chứa Ba Trụ Cổ Ngữ từ trận chiến Ma Vương đời trước. Muốn mở rương phong ấn thì phải đọc kỹ bia đá, đánh đúng thứ tự Trăng - Mặt Trời - Nhật Thực hay sao ấy.',
        post: 'Cột sáng tím đó... hệt như đêm Ma Vương xuất hiện năm xưa. Cháu, Lyra và cô bé Nyx nhớ phải luôn tin tưởng và bảo vệ nhau nhé.'
      }
    },

    {
      id: 'npc_kid_ti',
      name: 'Cậu Bé Tí',
      title: 'Trẻ Con Quảng Trường',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 3005, y: 2350 },
      palette: {
        cloak: '#0284c7',
        robe: '#0284c7',
        trim: '#fde047',
        hair: '#1c1917',
        skin: '#fde68a',
        hat: 'none',
        hatColor: '#0284c7',
        prop: 'wood_sword',
        accent: '#fde047'
      },
      ambientBarks: [
        'Lớn lên cháu làm Anh Hùng như cô Nyx!',
        'Vèo vèo! Chém bay Ma Vương!',
        'Cô Nyx từng cho cháu hai đồng bạc đấy!'
      ],
      dialogues: {
        early: 'Chú cũng là Anh Hùng mới à? Cháu thích cô Nyx lắm! Hồi mùa đông nhà cháu hết gạo, cô Nyx lén ném cho cháu hai đồng bạc rồi chạy biến luôn, cô ấy tốt bụng lắm!',
        mid: 'Chú Kael với cô Nyx cố lên nhé! Đánh bay hết lũ Goblin ngoài rừng đi!',
        post: 'Oa! Chú Kael với cô Nyx hạ được cả Vua Slime luôn! Hai người phối hợp ngầu quá!'
      }
    },

    {
      id: 'npc_guard_tung',
      name: 'Đội Trưởng Tùng',
      title: 'Lính Gác — Phái Thánh Thuần 30%',
      zone: 'town',
      roleType: 'story',
      anchor: { x: 2640, y: 4005 },
      reward: {
        flag: 'ch1_tung_epilogue_done',
        gold: 350,
        potions: [
          { id: 'potion_hp', qty: 2 },
          { id: 'potion_mp', qty: 1 }
        ],
        desc: '350 Vàng + 2x Bình Máu + 1x Bình Mana'
      },
      palette: {
        cloak: '#1d4ed8',
        robe: '#1d4ed8',
        trim: '#93c5fd',
        hair: '#1e293b',
        skin: '#fed7aa',
        hat: 'helm',
        hatColor: '#64748b',
        prop: 'spear',
        accent: '#93c5fd'
      },
      ambientBarks: [
        'Cảnh giác cao độ tại cổng rừng!',
        'Phái Thánh Thuần sẽ bảo vệ dân thường!',
        'Cùng nhau chặn đứng quân đoàn Ma Vương!'
      ],
      dialogues: {
        early: 'Chào Kael! Tôi thuộc lực lượng của Đại Giám Mục Thaddeus. Ngoài cổng lũ quái của Ma Vương đang tụ tập rất đông, cậu ghé Lão Bách chuẩn bị kỹ rồi hãy ra rừng.',
        mid: 'Bác Ba vừa chạy về báo tình hình rồi. Trong rừng có Doanh Trại Goblin và Bàn Thờ Vua Slime — cậu cố dọn sạch cả hai để bảo vệ thành phố nhé!',
        post: 'Xuất sắc! Đây là phần thưởng công trạng từ Đại Giám Mục Thaddeus (350 Vàng + 2x Bình Máu + 1x Bình Mana). Đường xuống Đầm Lầy Độc đã mở, chúc đội cậu thượng lộ bình an!'
      }
    },

    {
      id: 'npc_baker_minh',
      name: 'Bác Thợ Bánh Minh',
      title: 'Chủ Quầy Bánh Mì',
      zone: 'town',
      roleType: 'quest',
      anchor: { x: 4495, y: 2970 },
      firstTalkGift: {
        flag: 'ch1_baker_bread_gift',
        potionId: 'potion_hp',
        qty: 1,
        label: '1x Bánh Mì Nóng (1x Bình Máu)'
      },
      palette: {
        cloak: '#a16207',
        robe: '#a16207',
        trim: '#fef3c7',
        hair: '#451a03',
        skin: '#fde68a',
        hat: 'chef',
        hatColor: '#ffffff',
        prop: 'bread',
        accent: '#fef3c7'
      },
      ambientBarks: [
        'Bánh mì nóng hổi đây!',
        'Thuế Phái Kim Quyền tăng gấp đôi rồi!',
        'Ủng hộ đội diệt Ma Vương nào!'
      ],
      dialogues: {
        early: 'Cảm ơn cậu vừa đuổi khéo hai tên tu sĩ đòi thuế cắt cổ kia! Lũ phe bảy mươi phần trăm của Hồng Y cứ mượn cớ đánh Ma Vương để bòn rút dân đen. Cầm lấy Bánh Mì Nóng (1x Bình Máu) này ăn lấy sức ra rừng nhé!',
        mid: 'Bột mì đắt đỏ vì đường rừng bị Goblin chặn hết rồi. Cậu cố dẹp bọn chúng giúp bà con nhé!',
        post: 'Đường rừng thông thoáng rồi! Mẻ bánh hôm nay thơm nức mũi, cảm ơn đội của cậu nhiều lắm!'
      }
    },

    // ==================== 3 NPC TRONG MÊ CUNG CHƯƠNG I (RỪNG BIÊN GIỚI) ====================
    {
      id: 'npc_woodcutter_ba',
      name: 'Bác Ba Tiều Phu',
      title: 'Dân Làng Ven Rừng',
      zone: 'ch1_forest',
      roleType: 'story',
      roomHint: 'start',
      palette: {
        cloak: '#713f12',
        robe: '#713f12',
        trim: '#a3e635',
        hair: '#292524',
        skin: '#fed7aa',
        hat: 'straw',
        hatColor: '#eab308',
        prop: 'chipped_axe',
        accent: '#a3e635'
      },
      ambientBarks: [
        'Slime tím ăn mòn cả rìu sắt rồi!',
        'Cẩn thận Doanh Trại Goblin!',
        'Bọn quái của Ma Vương điên hết rồi!'
      ],
      dialogues: {
        early: 'Lũ Slime tự dưng sủi bọt tím ăn mòn cả rìu sắt! Tôi vừa chạy thoát ra đây, còn nghe tiếng Thương Nhân Hải kẹt gần chiếc xe ngựa vỡ bên trong. Cậu hãy tìm cứu ông ấy trước khi tiến vào Doanh Trại Goblin!',
        mid: 'Các vị đã tìm thấy Thương Nhân Hải chưa? Đường sâu hơn nữa dẫn thẳng vào Doanh Trại Goblin — lũ quái đang canh giữ mấy hòm Ma Thạch khắc huy hiệu mặt trời vàng đấy!',
        post: 'Rừng biên giới yên ả lại phần nào rồi! Tôi sẽ chạy về báo ngay cho Đội Trưởng Tùng gia cố phòng tuyến Thành Phố!'
      }
    },

    {
      id: 'npc_refugee_hai',
      name: 'Thương Nhân Hải',
      title: 'Người Chạy Nạn',
      zone: 'ch1_forest',
      roleType: 'story',
      roomHint: 'safe_branch',
      grantsClue: { stage: 'early', clueId: 'clue_east_manifest' },
      palette: {
        cloak: '#0f766e',
        robe: '#0f766e',
        trim: '#fcd34d',
        hair: '#334155',
        skin: '#fde68a',
        hat: 'cap',
        hatColor: '#0c4a6e',
        prop: 'satchel',
        accent: '#fcd34d'
      },
      ambientBarks: [
        'Đám tu sĩ áo xám cố tình vứt hòm đá!',
        'Có ai ở đó không, cứu tôi!',
        'Giỏ thuốc của Ông Năm ở gần đây!'
      ],
      dialogues: {
        early: '(Cấp Manh Mối 3: clue_east_manifest) Cảm ơn trời đất! Khoảng 00:30 nửa đêm qua, đám tu sĩ áo xám cố tình đạp tung một hòm đá tím cho con Slime khổng lồ nuốt rồi bỏ chạy! Tôi nhặt được tờ vận đơn đóng Dấu Sáp Đỏ ghi "Cổng Đông — 00:30" rơi từ xe chúng — cầm lấy đi, cùng với tin Ông Năm làm rơi giỏ thuốc gần bìa rừng!',
        mid: 'Đám Goblin đang dựng rào phía trước, chúng giữ chặt thùng hàng của bọn áo xám! Cậu cứ giữ kỹ tờ vận đơn Dấu Sáp Đỏ đó để về đối chất tại thành phố!',
        post: 'Thật hú vía! May mà có đội các vị kịp dẹp tan Vua Slime. Để tôi thu dọn hàng hóa rồi quay về Thành Phố Aetheria ngay.'
      }
    },

    {
      id: 'npc_scout_quan',
      name: 'Lính Trinh Sát Quân',
      title: 'Trinh Sát Phái 30%',
      zone: 'ch1_forest',
      roleType: 'villager',
      roomHint: 'mid_path',
      palette: {
        cloak: '#1e40af',
        robe: '#1e40af',
        trim: '#38bdf8',
        hair: '#0f172a',
        skin: '#fed7aa',
        hat: 'bandage',
        hatColor: '#f8fafc',
        prop: 'lantern',
        accent: '#38bdf8'
      },
      ambientBarks: [
        'Trong rừng có 3 Trụ Cổ Ngữ thời xưa...',
        'Thủ Lĩnh Goblin giữ mật thư đấy!',
        'Đọc kỹ bia đá trước khi đánh trụ!'
      ],
      dialogues: {
        early: 'Khụ... Chân tôi bị thương nên đang nghỉ tạm ở phòng nhánh này. Phía trong rừng còn có Phòng Ba Trụ Cổ Ngữ từ thời cuộc chiến Ma Vương đời trước — nhớ đọc kỹ Bia Đá Cổ rồi dùng đòn đánh thường kích hoạt đúng thứ tự 3 trụ!',
        mid: 'Tên Thủ Lĩnh Goblin giữ một bức mật thư rất quan trọng đấy! Còn trong phòng Ba Trụ Cổ Ngữ, hãy đánh thường theo đúng bài thơ khắc trên bia đá kẻo bị phục kích!',
        post: 'Các vị đã dọn sạch Vua Slime rồi sao?! Thật đáng khâm phục! Nếu chưa mở Rương Cổ Vật ở Phòng Ba Trụ Cổ Ngữ thì nhớ đọc kỹ Bia Đá Cổ nhé.'
      }
    }
  ];

  /**
   * 4 Vật Thể Manh Mối (`loreProps`) trong Rừng Biên Giới Chương I.
   */
  const LORE_PROPS = [
    {
      id: 'prop_herb_basket',
      name: 'Giỏ Dược Thảo của Ông Năm',
      icon: '🧺',
      color: '#4ade80',
      roomHint: 'mid_branch',
      palette: {
        body: '#92400e',
        rim: '#d97706',
        herbs: '#4ade80',
        note: '#fef3c7'
      },
      inspectTextShort: 'Giỏ dược thảo của Ông Năm cùng mẩu giấy viết bằng than.',
      noteText: 'Mây ơi, bố bị thương ở chân nhưng được một cô cung thủ áo xanh tên Sylvan cứu và dẫn sang bìa Đầm Lầy Độc rồi. Đừng lo cho bố!',
      inspectScene: [
        makeLine(
          'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
          'Đây rồi — Giỏ Dược Thảo của Ông Năm! Trong giỏ vẫn còn bó cỏ giải độc và một mẩu giấy viết bằng than...'
        ),
        makeLine(
          'Mẩu Giấy Than Của Ông Năm', 'Nhắn Gửi Bé Mây', 'center', '#fde047',
          'Mây ơi, bố bị thương ở chân nhưng được một cô cung thủ áo xanh tên Sylvan cứu và dẫn sang bìa Đầm Lầy Độc rồi. Đừng lo cho bố!'
        ),
        makeLine(
          'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
          'Ông Năm an toàn rồi! Cất chiếc giỏ này mang về cho Bé Mây nhé.'
        )
      ]
    },
    {
      id: 'prop_broken_cart',
      name: 'Xe Ngựa Vỡ Huy Hiệu Giáo Hội',
      icon: '🛞',
      color: '#a855f7',
      roomHint: 'main_path',
      grantsClue: 'clue_east_manifest',
      palette: {
        wood: '#78350f',
        metal: '#94a3b8',
        emblem: '#facc15',
        mist: '#9333ea'
      },
      inspectTextShort: 'Xe ngựa gỗ khắc huy hiệu mặt trời của Giáo Hội, chứa mảnh giấy vận chuyển và các thùng Ma Thạch.',
      inspectScene: [
        makeLine(
          'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
          'Chốt khóa hòm gỗ không hề bị quái cạy — có người đã tự tay mở tung nó từ bên ngoài, cạnh bánh xe còn vương mảnh giấy vận chuyển "Cổng Đông — 00:30"!'
        ),
        makeLine(
          'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
          'Thùng gỗ này chứa đầy Ma Thạch đậm đặc Quỷ Lực của Ma Vương! Chắc chắn có kẻ trong Phái Kim Quyền cố tình đưa hòm đá vào rừng.'
        )
      ]
    },
    {
      id: 'prop_red_seal_clue',
      name: 'Mảnh Dấu Sáp Đỏ Vỡ',
      icon: '🔖',
      color: '#f43f5e',
      roomHint: 'goblin_camp_approach',
      palette: {
        wax: '#be123c',
        parchment: '#fde68a',
        goldInk: '#fbbf24'
      },
      inspectTextShort: 'Mảnh Dấu Sáp Đỏ vỡ rơi gần Doanh Trại Goblin, khớp hoàn toàn dấu sáp trên mật thư của Hồng Y Malakor.',
      inspectScene: [
        makeLine(
          'Kael', 'Mạo Hiểm Giả Sấm Truyền', 'left', '#f59e0b',
          'Ngay gần Doanh Trại Goblin có rơi một mảnh sáp đỏ khắc ấn triện của Hồng Y Malakor!'
        ),
        makeLine(
          'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
          'Mảnh dấu sáp này khớp hoàn toàn với dấu sáp trên mật thư của Hồng Y Malakor trong trại Goblin!'
        )
      ]
    },
    {
      id: 'prop_ancient_tablet',
      name: 'Bia Đá Cổ Chiến Tranh',
      icon: '🗿',
      color: '#93c5fd',
      roomHint: 'PUZZLE_CH1',
      palette: {
        stone: '#475569',
        rune: '#93c5fd',
        moss: '#16a34a'
      },
      inspectTextShort: 'Bia Đá Cổ đặt ngay lối vào phòng 3 Trụ Cổ Ngữ.',
      poemText: 'Khi màn đêm buông xuống, TRĂNG KHUYẾT trỗi dậy đầu tiên; nó che khuất ánh sáng rực rỡ của MẶT TRỜI; để rồi khi cả hai hòa làm một, màn NHẬT THỰC sẽ mở cánh cửa kho báu cổ xưa.',
      inspectScene: [
        makeLine(
          'Bia Đá Cổ Chiến Tranh', 'Manh Mối Giải Đố 2', 'center', '#cbd5e1',
          'Khi màn đêm buông xuống, TRĂNG KHUYẾT trỗi dậy đầu tiên; nó che khuất ánh sáng rực rỡ của MẶT TRỜI; để rồi khi cả hai hòa làm một, màn NHẬT THỰC sẽ mở cánh cửa kho báu cổ xưa.'
        ),
        makeLine(
          'Lyra', 'Học Giả Phái Thánh Thuần', 'left', '#38bdf8',
          'Bài thơ chỉ rõ thứ tự đánh vào 3 Trụ Cổ Ngữ trong phòng đấy, Kael!'
        )
      ]
    }
  ];

  /**
   * Cấu hình trọn vẹn 2 sự kiện giải đố suy luận Chương I (`puzzles`).
   */
  const PUZZLES = {
    townInterrogation: {
      id: 'townInterrogation',
      npcId: 'npc_acolyte_mac',
      triggerLabel: '🔍 Đối chất về chuyến xe Ma Thạch',
      minCluesRequired: 2,
      requiredClueIds: ['clue_midnight_cart', 'clue_red_mud_boots', 'clue_east_manifest'],
      questions: [
        {
          id: 'q1',
          macClaim: 'Ta ngủ say trong Thánh Đường cả đêm cầu nguyện diệt Ma Vương, chưa từng ra khỏi cổng thành nửa bước!',
          options: [
            {
              key: 'A',
              text: 'Ngài quên mang theo đèn lồng.',
              wrongReply: 'Lyra: "Không thuyết phục đâu Kael, nhớ xem Lão Bách đã nhìn thấy gì trên người hắn sáng nay!"'
            },
            {
              key: 'B',
              text: 'Đôi ủng của ngài dính đầy đất sét đỏ Rừng Đông — Lão Bách đã nhìn thấy tận mắt sáng nay!',
              wrongReply: ''
            },
            {
              key: 'C',
              text: 'Bác Thợ Bánh nói ngài ăn bánh mì quá nhiều.',
              wrongReply: 'Lyra: "Chuyện đó chẳng liên quan gì tới vụ xe ngựa cả, tập trung vào dấu vết bùn đất đi anh!"'
            }
          ],
          correctIndex: 1,
          correctKey: 'B'
        },
        {
          id: 'q2',
          macClaim: 'À... ta chỉ đi dạo hít thở ban ngày thôi! Còn mấy cái hòm Ma Thạch là do bọn cướp lấy đi lúc trưa, chẳng liên quan gì tới phái chúng ta!',
          options: [
            {
              key: 'A',
              text: 'Chắc là lũ Slime tự biết lái xe ngựa.',
              wrongReply: 'Lyra: "Đùa không đúng lúc rồi Kael, nhớ lại giờ khởi hành mà Bà Sáu và tờ vận đơn ghi xem!"'
            },
            {
              key: 'B',
              text: 'Vua Slime nói với tôi là ngài bán cho nó.',
              wrongReply: 'Lyra: "Hắn sẽ không nhận tội vì câu đó đâu, dùng bằng chứng thời gian nửa đêm giờ Tý đi!"'
            },
            {
              key: 'C',
              text: 'Bà Sáu thấy xe khắc huy hiệu Hồng Y rời kho lúc nửa đêm giờ Tý, khớp y hệt tờ vận đơn Dấu Sáp Đỏ ghi \'Cổng Đông — 00:30\'!',
              wrongReply: ''
            }
          ],
          correctIndex: 2,
          correctKey: 'C'
        }
      ],
      successResult: {
        itemDropped: 'Chìa Khóa Hòm Quỹ Đen & Mảnh Ghi Chép Của Phái 70%',
        noteText: 'Mật lệnh Hồng Y Malakor: Kéo dài tình hình quái loạn ở Rừng Biên Giới để ép Nhà Vua tăng thuế chiến tranh; đồng thời cử người xuống Đầm Lầy Độc thu gom toàn bộ thuốc giải độc để bán giá gấp mười lần!',
        lyraReaction: 'Lyra tức giận trước sự tham lam của Hồng Y Malakor và càng quyết tâm sớm xuống Đầm Lầy Độc giúp dân!'
      },
      reward: {
        gold: 250,
        potions: [
          { id: 'potion_hp', qty: 2 },
          { id: 'potion_mp', qty: 1 }
        ],
        desc: '+250 Vàng, +2x Bình Máu, +1x Bình Mana'
      }
    },

    forestRunes: {
      id: 'forestRunes',
      roomType: 'PUZZLE_CH1',
      tabletPropId: 'prop_ancient_tablet',
      pillars: [
        { id: 'moon', name: '🌙 Trăng Khuyết', icon: '🌙', label: 'Trăng Khuyết', color: '#93c5fd' },
        { id: 'sun', name: '☀️ Mặt Trời', icon: '☀️', label: 'Mặt Trời', color: '#fbbf24' },
        { id: 'eclipse', name: '🌑 Nhật Thực', icon: '🌑', label: 'Nhật Thực', color: '#a855f7' }
      ],
      correctOrder: ['moon', 'sun', 'eclipse'],
      wrongAmbush: {
        spawnCount: 3,
        mobTypes: ['slime', 'goblin'],
        hintAfterFails: 2,
        lyraHint: 'Lyra: Đọc lại bia đá đi Kael — Trăng Khuyết đầu tiên, tới Mặt Trời, cuối cùng là Nhật Thực!'
      },
      chestName: 'Rương Cổ Vật Chiến Tranh',
      reward: {
        gold: 200,
        potions: [{ id: 'potion_hp', qty: 2 }],
        mythicCap: 0.001,
        desc: '+200 Vàng, +2x Bình Máu, 1 lượt roll trang bị rương chuẩn (trần Mythic 0.1%)'
      },
      successLoreTitle: 'Sử Ký Chiến Tranh Cổ',
      successLore: 'Năm trăm năm trước, các chiến binh tiền bối từng rèn ra những Ổ Khảm hấp thụ Quỷ Lực để đánh bại Ma Vương đời đầu. Sức mạnh của chúng vang danh thiên hạ, nhưng kỳ lạ thay, toàn bộ sử sách sau ngày Ma Vương ngã xuống đều bị xé mất trang cuối...',
      lyraReaction: 'Lyra: "Kỳ lạ thật... Sao lại có người cố tình xé mất những trang sử cuối cùng về trận chiến năm xưa?"'
    }
  };

  // ==================== HELPER TRUY VẤN AN TOÀN ====================
  const SCENE_ALIASES = {
    ch1_intro_nyx: 'ch1_intro_square',
    ch1_refugee_cart: 'ch1_refugee_and_pillar',
    ch1_goblin_letter: 'ch1_goblin_clear',
    ch1_slime_boss_intro: 'ch1_slime_intro',
    ch1_slime_boss_clear: 'ch1_slime_clear'
  };

  function getStepDef(stepNum) {
    const s = Math.max(0, Math.min(QUEST_STEPS.length - 1, Math.floor(Number(stepNum) || 0)));
    const text = QUEST_STEPS[s] || QUEST_STEPS[0];
    return {
      step: s,
      label: text,
      title: text,
      shortHud: text,
      hint: QUEST_STEP_HINTS[s] || text
    };
  }

  function getScene(sceneId) {
    if (!sceneId) return null;
    if (SCENES[sceneId]) return SCENES[sceneId];
    const aliased = SCENE_ALIASES[sceneId];
    return (aliased && SCENES[aliased]) ? SCENES[aliased] : null;
  }

  function getNpcDef(npcId) {
    return NPCS.find(n => n.id === npcId) || null;
  }

  function getNpcsByZone(zone) {
    return NPCS.filter(n => !zone || n.zone === zone);
  }

  function getNpcStageKey(stepNum) {
    const s = Math.floor(Number(stepNum) || 0);
    if (s >= 6) return 'post';
    if (s >= 3) return 'mid';
    return 'early';
  }

  function getNpcDialogue(npcId, stepNum) {
    const npc = getNpcDef(npcId);
    if (!npc || !npc.dialogues) return [];
    const stage = getNpcStageKey(stepNum);
    const val = npc.dialogues[stage] || npc.dialogues.early;
    if (Array.isArray(val)) return val;
    if (typeof val === 'string' && val.length > 0) {
      return [{
        speaker: npc.name,
        title: npc.title,
        role: npc.title,
        color: (npc.palette && npc.palette.accent) || '#fde047',
        text: val
      }];
    }
    return [];
  }

  function getAmbientBark(npcId, postBoss = false, seedIdx = null) {
    const npc = getNpcDef(npcId);
    if (!npc || !npc.ambientBarks) return '';
    const pool = Array.isArray(npc.ambientBarks)
      ? npc.ambientBarks
      : (postBoss && Array.isArray(npc.ambientBarks.postBoss) && npc.ambientBarks.postBoss.length > 0
        ? npc.ambientBarks.postBoss
        : (npc.ambientBarks.preBoss || []));
    if (!pool.length) return '';
    const idx = (typeof seedIdx === 'number')
      ? (Math.abs(Math.floor(seedIdx)) % pool.length)
      : Math.floor(Math.random() * pool.length);
    return pool[idx];
  }

  function getLorePropDef(propId) {
    return LORE_PROPS.find(p => p.id === propId) || null;
  }

  function getClueDef(clueId) {
    return (clueId && CLUES[clueId]) ? CLUES[clueId] : null;
  }

  global.STORY_CH1 = {
    chapterId: 1,
    chapterTitle: 'Chương I — Ngọn Đuốc Sấm Truyền & Rừng Biên Giới',
    questSteps: QUEST_STEPS,
    scenes: SCENES,
    npcs: NPCS,
    loreProps: LORE_PROPS,
    puzzles: PUZZLES,
    clues: CLUES,
    getStepDef,
    getScene,
    getNpcDef,
    getNpcsByZone,
    getNpcStageKey,
    getNpcDialogue,
    getAmbientBark,
    getLorePropDef,
    getClueDef
  };

  /* ==================== UNIFIED STORY TRACKER & DIEGETIC WAYFINDING ==================== */
  const StoryGuide = {
    _findMapNpc(game, id) {
      if (!game || !Array.isArray(game.mapNpcs)) return null;
      const n = game.mapNpcs.find(x => x && x.id === id);
      return n ? { x: n.x, y: n.y, label: n.name || id, kind: 'npc' } : null;
    },

    _findLiveBoss(game) {
      if (!game || !Array.isArray(game.enemies)) return null;
      const b = game.enemies.find(e => e && !e.isAlly && !e.isMiniBoss && e.isBoss && e.hp > 0);
      return b ? { x: b.x, y: b.y, label: b.name || 'Boss Chương', kind: 'boss' } : null;
    },

    _findNearestEnemy(game) {
      if (!game || !game.p || !Array.isArray(game.enemies)) return null;
      let best = null, bestD2 = Infinity;
      for (const e of game.enemies) {
        if (!e || e.isAlly || e.hp <= 0) continue;
        const dx = e.x - game.p.x, dy = e.y - game.p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; best = e; }
      }
      return best ? { x: best.x, y: best.y, label: best.name || 'Quái vật', kind: 'enemy' } : null;
    },

    getActiveObjective(game) {
      if (!game || !game.currentMap) return null;
      const m = game.currentMap;
      const acc = typeof Account !== 'undefined' ? Account : null;
      const ch1Step = (acc && acc.getCh1Step) ? acc.getCh1Step() : 0;
      const activeSq = (acc && acc.getActiveStoryQuest) ? acc.getActiveStoryQuest() : null;
      const canClaimSq = !!(acc && acc.hasClaimableStory && acc.hasClaimableStory());

      // Interior safety: guide out to door when inside Sanctuary or House
      const subZone = game.hubSubZone || 'city';
      if (m.isHub && subZone !== 'city') {
        const door = subZone === 'sanctuary'
          ? (typeof SANCTUARY_LAYOUT !== 'undefined' && SANCTUARY_LAYOUT.exitDoor)
          : (typeof HOUSE_LAYOUT !== 'undefined' && HOUSE_LAYOUT.exitDoor);
        if (canClaimSq && subZone === 'sanctuary') {
          return {
            title: '📜 Báo Cáo Eldrin',
            desc: 'Gặp Học Giả Eldrin hoặc bước ra Thành Phố để nhận thưởng!',
            progressText: '✓ Trả Q',
            target: door ? { x: door.x, y: door.y, label: 'Cửa Ra Thành Phố', kind: 'portal' } : null,
            color: '#4ade80',
            nearHideDist: 85
          };
        }
        return {
          title: '🏛️ Ra Quảng Trường',
          desc: 'Bước ra cửa để trở lại Thành Phố Aetheria và tiếp tục hành trình!',
          progressText: m.chapter || 'Thành Phố',
          target: door ? { x: door.x, y: door.y, label: 'Cửa Ra Thành Phố', kind: 'portal' } : null,
          color: '#38bdf8',
          nearHideDist: 85
        };
      }

      // 1) Completed main Story Quest waiting for Eldrin turn-in
      if (canClaimSq) {
        if (m.isHub) {
          const eldrinPos = this._findMapNpc(game, 'eldrin') || { x: 2450, y: 1580, label: 'Học Giả Eldrin', kind: 'npc' };
          return {
            title: '📜 Báo Cáo Học Giả Eldrin',
            desc: 'Đến gặp Học Giả Eldrin để nhận thưởng nhiệm vụ sử thi!',
            progressText: '✓ Trả Q',
            target: eldrinPos,
            color: '#4ade80',
            nearHideDist: 95
          };
        }
        if (m.returnPortal) {
          return {
            title: '🏛️ Về Thành Phố Trả Q',
            desc: 'Vào Cổng Xanh quay về Thánh Địa gặp Eldrin nhận thưởng!',
            progressText: '✓ Hoàn thành',
            target: { x: m.returnPortal.x, y: m.returnPortal.y, label: 'Cổng Về Thành Phố', kind: 'portal' },
            color: '#4ade80',
            nearHideDist: 95
          };
        }
      }

      // 2) Hub City (id === 0)
      if (m.isHub) {
        if (ch1Step === 0) {
          const nyx = this._findMapNpc(game, 'npc_nyx') || this._findMapNpc(game, 'eldrin') || (m.nextPortal ? { x: m.nextPortal.x, y: m.nextPortal.y - 160, label: 'Tiên Tri Nyx', kind: 'npc' } : null);
          return {
            title: '🔮 Nhận Mật Chỉ Chương I',
            desc: 'Gặp Tiên Tri Nyx (hoặc Eldrin) hỏi tin tức quân đoàn Ma Vương ở Chương I.',
            progressText: 'Bước 1/6',
            target: nyx,
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
        if (ch1Step === 1) {
          const smith = this._findMapNpc(game, 'npc_blacksmith_bach') || this._findMapNpc(game, 'borin');
          return {
            title: '⚒️ Ghé Lò Rèn Lão Bách',
            desc: 'Hỏi Thợ Rèn Lão Bách / Borin về dấu vết bọn tay sai Ma Vương.',
            progressText: 'Bước 2/6',
            target: smith,
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
        const sqChap = (activeSq && activeSq.chapter) ? activeSq.chapter : 1;
        if (sqChap === 1 && m.nextPortal) {
          return {
            title: '🌿 Ra Thảo Nguyên Cổ Đại',
            desc: 'Đi xuống Cổng Nam (phía dưới Thành Phố) để tiến vào Chương I!',
            progressText: ch1Step >= 6 ? 'Chương I' : `Bước ${Math.min(6, ch1Step + 1)}/6`,
            target: { x: m.nextPortal.x, y: m.nextPortal.y, label: 'Cổng Nam (Chương I)', kind: 'portal' },
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
        if (m.waystone && sqChap > 1 && acc && acc.isMapUnlocked && acc.isMapUnlocked(sqChap)) {
          const targetMapName = (typeof MAPS !== 'undefined' && MAPS[sqChap]) ? MAPS[sqChap].name : `Chương ${sqChap}`;
          return {
            title: `🧭 Chương ${sqChap}: ${targetMapName}`,
            desc: `Chạm Đá Dịch Chuyển Trung Tâm [F] để tiến vào ${targetMapName}!`,
            progressText: `Ch.${sqChap}`,
            target: { x: m.waystone.x, y: m.waystone.y, label: 'Đá Dịch Chuyển', kind: 'portal' },
            color: '#38bdf8',
            nearHideDist: 95
          };
        }
        if (m.nextPortal) {
          return {
            title: '⚔️ Khởi Hành Xuất Trận',
            desc: 'Tiến qua Cổng Nam hoặc Đá Dịch Chuyển để chinh chiến!',
            progressText: 'Thành Phố',
            target: { x: m.nextPortal.x, y: m.nextPortal.y, label: 'Cổng Nam', kind: 'portal' },
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
      }

      // 3) Domain or Rift special maps
      if (m.isDomain) {
        if (game.domainState && game.domainState.cleared && !game.domainState.claimed && game.domainState.rewardTree) {
          const rt = game.domainState.rewardTree;
          return {
            title: '🌳 Nhận Kho Báu Bí Cảnh',
            desc: 'Tiến tới Cây Cổ Thụ Cổ Xưa [F] nhận Cổ Vật!',
            progressText: '✓ Xong',
            target: { x: rt.x, y: rt.y, label: 'Cây Cổ Thụ', kind: 'reward' },
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
        return {
          title: '🏯 Thanh Tẩy Bí Cảnh',
          desc: 'Tiêu diệt hết quái vật để kích hoạt Cây Cổ Thụ!',
          progressText: 'Bí Cảnh',
          target: this._findNearestEnemy(game) || (m.returnPortal ? { x: m.returnPortal.x, y: m.returnPortal.y, label: 'Cổng Ra', kind: 'portal' } : null),
          color: '#c084fc',
          nearHideDist: 95
        };
      }
      if (m.isRift) {
        const open = game.riftState && game.riftState.nextPortalOpen;
        return {
          title: open ? '🌀 Qua Tầng Mới' : `🌀 Khe Nứt Vô Tận Tầng ${(game.riftState && game.riftState.floor) || 1}`,
          desc: open ? 'Bước vào Cổng Xanh chính giữa để sang tầng kế!' : 'Hạ quái vật mở Cổng sang tầng tiếp theo!',
          progressText: `Tầng ${(game.riftState && game.riftState.floor) || 1}`,
          target: open ? { x: 1200, y: 1200, label: 'Cổng Tầng Mới', kind: 'portal' } : this._findNearestEnemy(game),
          color: open ? '#38bdf8' : '#ef4444',
          nearHideDist: 95
        };
      }

      // 4) Chapter I (id === 1): keep 100% free of Void wording, spotlight Ma Vương & Vua Slime
      const liveBoss = this._findLiveBoss(game);
      if (liveBoss) {
        return {
          title: `👑 Quyết Chiến ${liveBoss.label}`,
          desc: `Hạ gục ${liveBoss.label} để giải trừ Quỷ Lực của Ma Vương!`,
          progressText: '⚔️ Boss',
          target: liveBoss,
          color: '#ef4444',
          nearHideDist: 140
        };
      }

      const bossDead = !!(
        (acc && acc.defeatedBossMaps && acc.defeatedBossMaps[m.id]) ||
        (game.dungeonState && game.dungeonState.bossRitualState === 'defeated')
      );

      if (m.id === 1) {
        if (!bossDead && ch1Step < 2) {
          const woodNpc = this._findMapNpc(game, 'npc_woodcutter_ba');
          if (woodNpc) {
            return {
              title: '🪓 Điều Tra Bìa Rừng',
              desc: 'Hỏi Tiều Phu Ba về đoàn quân tay sai Ma Vương trong rừng.',
              progressText: 'Ch.1',
              target: woodNpc,
              color: '#fbbf24',
              nearHideDist: 95
            };
          }
        }
        if (!bossDead && ch1Step >= 2 && ch1Step <= 3) {
          const refNpc = this._findMapNpc(game, 'npc_refugee_hai');
          if (refNpc) {
            return {
              title: '🧭 Theo Dấu Đoàn Xe Mật',
              desc: 'Gặp Người Tị Nạn Hai để biết lối vào sào huyệt Vua Slime!',
              progressText: 'Ch.1',
              target: refNpc,
              color: '#fbbf24',
              nearHideDist: 95
            };
          }
        }
      }

      // Defeated Chapter Boss -> guide cleanly to Next Portal or Return Portal
      if (bossDead) {
        if (m.nextPortal && acc && acc.isMapUnlocked && acc.isMapUnlocked(m.nextPortal.targetMapId)) {
          return {
            title: `🌀 Mở Lối Sang Chương ${m.nextPortal.targetMapId}`,
            desc: `Bước vào Cổng Vàng để tiến tới ${m.nextPortal.label}!`,
            progressText: '✓ Xong Boss',
            target: { x: m.nextPortal.x, y: m.nextPortal.y, label: m.nextPortal.label, kind: 'portal' },
            color: '#fbbf24',
            nearHideDist: 95
          };
        }
        if (m.returnPortal) {
          return {
            title: '🏛️ Về Thành Phố Cường Hóa',
            desc: 'Vào Cổng Xanh quay về Thánh Địa khảm Ấn & nâng cấp trang bị!',
            progressText: '✓ Xong Boss',
            target: { x: m.returnPortal.x, y: m.returnPortal.y, label: 'Cổng Về Thành Phố', kind: 'portal' },
            color: '#38bdf8',
            nearHideDist: 95
          };
        }
      }

      // Rescue NPC if unrescued in chapter
      if (game.rescueState && !game.rescueState.rescued && Array.isArray(game.mapNpcs)) {
        const prisoner = game.mapNpcs.find(n => n && (n.id === 'knight' || n.needRescue));
        if (prisoner) {
          return {
            title: '🗝️ Giải Cứu Đồng Minh',
            desc: `Tìm & mở lồng giải cứu ${prisoner.name || 'Hiệp Sĩ'} ở phía trước!`,
            progressText: m.chapter,
            target: { x: prisoner.x, y: prisoner.y, label: prisoner.name || 'Đồng Minh', kind: 'npc' },
            color: '#38bdf8',
            nearHideDist: 95
          };
        }
      }

      // Unbroken dungeon seal pillars if ritual sealed
      if (game.dungeon && Array.isArray(game.dungeon.sealPillars) && game.dungeonState && Array.isArray(game.dungeonState.brokenSeals)) {
        let nearestSeal = null, bestD2 = Infinity;
        for (let i = 0; i < game.dungeon.sealPillars.length; i++) {
          if (game.dungeonState.brokenSeals[i]) continue;
          const sp = game.dungeon.sealPillars[i];
          if (!sp) continue;
          const dx = sp.x - game.p.x, dy = sp.y - game.p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < bestD2) { bestD2 = d2; nearestSeal = sp; }
        }
        if (nearestSeal) {
          return {
            title: '🔱 Phá Ấn Phong Ấn Boss',
            desc: 'Tới trụ phong ấn gần nhất để mở đường vào Sào Huyệt Boss!',
            progressText: m.chapter,
            target: { x: nearestSeal.x, y: nearestSeal.y, label: 'Trụ Phong Ấn', kind: 'ritual' },
            color: '#c084fc',
            nearHideDist: 95
          };
        }
      }

      // Active Ritual Altar / Boss Arena destination
      const bossDest = (game.dungeon && game.dungeon.bossPos) || m.bossPos;
      if (bossDest) {
        return {
          title: `⚔️ Sào Huyệt ${m.bossName}`,
          desc: `Đi theo mũi tên tới Bệ Nghi Thức khiêu chiến ${m.bossName}!`,
          progressText: m.chapter,
          target: { x: bossDest.x, y: bossDest.y, label: `Bệ ${m.bossName}`, kind: 'boss' },
          color: '#fbbf24',
          nearHideDist: 105
        };
      }

      return null;
    }
  };

  global.StoryGuide = StoryGuide;
})(typeof window !== 'undefined' ? window : globalThis);
