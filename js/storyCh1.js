/* ============================================================================
   CHƯƠNG I: "VẾT NỨT DƯỚI CÁNH RỪNG MỤC" — DỮ LIỆU CỐT TRUYỆN, 12 NPC & MANH MỐI
   Export toàn cục: window.STORY_CH1 (độc lập với engine/renderer — Prompt 1/2)
   ============================================================================ */
(function (global) {
  'use strict';

  /**
   * 7 mốc mục tiêu (step 0 -> step 6) hiển thị gọn gàng trên Quest Tracker HUD.
   */
  const QUEST_STEPS = [
    {
      step: 0,
      id: 'ch1_step_0',
      zone: 'town',
      title: 'Lời Sấm Truyền & Anh Hùng Thánh Đường',
      shortHud: 'Nói chuyện với Nyx tại Quảng Trường Thành Phố',
      hint: 'Tìm Nyx — Anh Hùng Giáo Hội đang đứng ở Quảng Trường Trung Tâm để nhận lệnh ủy thác.'
    },
    {
      step: 1,
      id: 'ch1_step_1',
      zone: 'ch1_forest',
      title: 'Cánh Rừng Bị Ăn Mòn',
      shortHud: 'Vào Rừng Biên Giới (Ch.I) gặp Bác Ba Tiều Phu',
      hint: 'Đi qua Cổng Nam Thành Phố tới Rừng Biên Giới Ch.I và nói chuyện với Bác Ba ngay bìa rừng.'
    },
    {
      step: 2,
      id: 'ch1_step_2',
      zone: 'ch1_forest',
      title: 'Chuyến Xe Ma Thạch Bí Ẩn',
      shortHud: 'Cứu Thương Nhân Hải & kiểm tra Xe Ngựa Vỡ',
      hint: 'Tìm Thương Nhân Hải đang trốn trong hốc rừng an toàn và điều tra xác Xe Ngựa Vỡ của Giáo Hội.'
    },
    {
      step: 3,
      id: 'ch1_step_3',
      zone: 'ch1_forest',
      title: 'Bức Mật Thư Dấu Sáp Đỏ',
      shortHud: 'Hạ Thủ Lĩnh Goblin & đọc Mật Thư trong trại',
      hint: 'Đột kích Doanh Trại Goblin ở Rừng Biên Giới, đánh bại Thủ Lĩnh Goblin Bạo Chúa và xem manh mối.'
    },
    {
      step: 4,
      id: 'ch1_step_4',
      zone: 'ch1_forest',
      title: 'Lõi Đá Dưới Đáy Vũng Lầy',
      shortHud: 'Tiêu diệt Vua Slime Hoàng Kim tại Phòng Boss Ch.I',
      hint: 'Tiến tới Bàn Thờ Boss Vua Slime, phá hủy Lõi Ma Thạch trước khi Quỷ Lực đạt giới hạn.'
    },
    {
      step: 5,
      id: 'ch1_step_5',
      zone: 'town',
      title: 'Vệt Sáng Tím Xé Trời',
      shortHud: 'Về Thành Phố báo cáo Đội Trưởng Tùng & Bé Mây',
      hint: 'Quay lại Thành Phố Aetheria báo cáo Đội Trưởng Tùng gần Cổng Nam và đưa Giỏ Thuốc cho Bé Mây.'
    },
    {
      step: 6,
      id: 'ch1_step_6',
      zone: 'town',
      title: 'Khép Lại Rừng Mục — Hướng Về Đầm Lầy',
      shortHud: 'Hoàn tất Chương I — Tiến sang Đầm Lầy Độc (Ch.II)',
      hint: 'Mạch Quỷ Lực đang dồn về Đầm Lầy Độc. Hãy chuẩn bị trang bị, Ấn Vũ Khí và lên đường tìm Sylvan.'
    }
  ];

  /**
   * Kịch bản chi tiết 6 hồi (7 scene keys) giàu cảm xúc, gieo twist Giáo Hội & Nyx.
   * Format mỗi dòng: { speaker, role, side ('left'|'right'|'center'), color, mood, text }
   */
  const SCENES = {
    ch1_intro_nyx: [
      {
        speaker: 'Cậu Bé Tí',
        role: 'Dân Làng Quảng Trường',
        side: 'right',
        color: '#fde047',
        mood: 'excited',
        text: 'Cô Nyx nhìn kìa! Áo choàng Thánh Đường hôm nay sáng rực luôn! Lớn lên cháu nhất định sẽ trở thành Anh Hùng giống cô!'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'calm',
        text: 'Cảm ơn cháu, Tí. Hãy về phụ mẹ kẻo trời sắp trở gió rồi đấy. ...Ồ, Kael và Lyra? Hai người tới đúng lúc lắm.'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'determined',
        text: 'Quảng trường hôm nay đông thật. Nghe Lính Gác nói Thánh Đường đang phát lệnh phong tỏa Rừng Biên Giới — đã xảy ra chuyện gì sao, Nyx?'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'tense',
        text: 'Đức Giáo Hoàng vừa hạ thánh dụ khẩn. Một đoàn hộ tống gặp phục kích khi áp giải các mảnh Ma Thạch Nhiễm Quỷ Lực qua đường rừng. Quái vật ăn phải mảnh đá đều hóa cuồng.'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'serious',
        text: 'Cậu là người mang Ấn Ký Sấm Truyền, Kael. Giáo Hội ủy thác cậu và Lyra tiến vào Rừng Biên Giới, thu hồi toàn bộ mảnh Ma Thạch thất lạc và dẹp yên lũ quái trước khi dân thường gặp nạn.'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'suspicious',
        text: 'Khoan đã, Nyx. Hầm phong ấn ngay dưới Đại Thánh Đường thừa sức giam giữ Ma Thạch vĩnh viễn. Tại sao Giáo Hội lại chở Ma Thạch sống còn đang rò rỉ Quỷ Lực ra ngoài bằng đường rừng?'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'guarded',
        text: '...Ý chỉ của Giáo Hoàng không dành cho người phàm chất vấn, Lyra. Càng hỏi nhiều chỉ càng tự chuốc lấy rắc rối thôi.'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'observant',
        text: 'Nyx? Tay cô đang run à? Vết bầm tím dưới cổ tay áo kia...'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'shaken',
        text: 'Kh-không có gì! Chỉ là tiếng chuông gió làm đầu tôi hơi ù thôi. Mau lên đường đi, Bác Ba Tiều Phu ở cổng rừng đang chờ tin người tiếp ứng đấy!'
      }
    ],

    ch1_forest_gate: [
      {
        speaker: 'Bác Ba Tiều Phu',
        role: 'Người Đốn Củi Lâu Năm',
        side: 'right',
        color: '#fb923c',
        mood: 'worried',
        text: 'Ôi may quá, cuối cùng Thành Phố cũng cử người tới! Lưỡi rìu sắt rèn mười năm của lão vừa chém trúng một con Slime Cỏ thôi mà sủi bọt tím, mẻ sạch cả sống rìu rồi này!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'focused',
        text: 'Mặt đất quanh đây cũng đổi màu rồi... Ngay cả rễ cây cổ thụ cũng đang bị mục rữa từ bên dưới.'
      },
      {
        speaker: 'Bác Ba Tiều Phu',
        role: 'Người Đốn Củi Lâu Năm',
        side: 'right',
        color: '#fb923c',
        mood: 'anxious',
        text: 'Chưa hết đâu! Lũ Slime vốn hiền khô nay cứ thấy hơi người là lao vào cắn xé. Còn bọn Goblin phía Bắc tự dưng kéo bè dựng trại, canh giữ mấy cái hòm gỗ to đùng có khắc huy hiệu mặt trời của Giáo Hội!'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'shocked',
        text: 'Kael, hít thử xem... Mùi ma tố này không chỉ là Quỷ Lực thông thường. Nó tanh và lạnh đến rợn người — như thể có một khoảng không vô hình đang lặng lẽ nuốt chửng cả ánh sáng mặt trời vậy.'
      },
      {
        speaker: 'Bác Ba Tiều Phu',
        role: 'Người Đốn Củi Lâu Năm',
        side: 'right',
        color: '#fb923c',
        mood: 'urgent',
        text: 'Lúc sáng lão còn nghe tiếng Ông Hải buôn hàng kêu cứu dọc con đường xe ngựa sâu bên trong. Hai cô cậu cẩn thận bước chân nhé, tìm Ông Hải trước rồi hẵng áp sát trại Goblin!'
      }
    ],

    ch1_refugee_cart: [
      {
        speaker: 'Thương Nhân Hải',
        role: 'Thương Buôn Chạy Nạn',
        side: 'right',
        color: '#38bdf8',
        mood: 'terrified',
        text: 'Kh-khoan! Đừng giơ kiếm! Tôi chỉ là dân buôn kẹt giữa rừng thôi! Bọn Slime... con Slime khổng lồ màu vàng kia... nó nuốt chửng cả rương đá rồi!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'reassuring',
        text: 'Bình tĩnh đi bác Hải, tôi là người do Thành Phố cử vào giải cứu. Đoàn tu sĩ Giáo Hội đi cùng xe ngựa vỡ ngoài kia đâu cả rồi?'
      },
      {
        speaker: 'Thương Nhân Hải',
        role: 'Thương Buôn Chạy Nạn',
        side: 'right',
        color: '#38bdf8',
        mood: 'angry',
        text: 'Đừng nhắc lũ tu sĩ áo xám vô lương tâm ấy nữa! Khi đàn Slime vừa lao ra, bọn chúng không hề rút gậy phép chống trả. Tên cầm đầu còn cố tình đá tung chốt thùng xe, đạp hòm Ma Thạch rơi thẳng xuống vũng bùn trước mặt con Slime chúa rồi bỏ chạy biệt tăm!'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'furious',
        text: 'Cố tình đạp rơi hòm Ma Thạch cho quái vật nuốt?! Vậy đây không phải tai nạn vận chuyển — có kẻ muốn nuôi con Slime kia phình to lên!'
      },
      {
        speaker: 'Thương Nhân Hải',
        role: 'Thương Buôn Chạy Nạn',
        side: 'right',
        color: '#38bdf8',
        mood: 'pleading',
        text: 'Còn mấy tên tu sĩ chạy về hướng Doanh Trại Goblin để ném lại một túi giấy cho tên Thủ Lĩnh Goblin nữa! À... lúc trốn vào bụi, tôi còn thấy Ông Năm hái thuốc — bố của Bé Mây ở chợ — ôm cánh tay bị thương chạy dọc ra phía bìa rừng Đông. Cầu xin hai người tìm giúp ông ấy!'
      }
    ],

    ch1_goblin_letter: [
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'victorious',
        text: 'Thủ Lĩnh Goblin Bạo Chúa gục rồi! Hắn làm rơi một viên Ấn rực lửa... và trong giáp ngực còn kẹp một phong thư niêm phong.'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'right',
        color: '#c084fc',
        mood: 'careful',
        text: 'Đó là Ấn Cuồng Bạo Goblin — kết tinh nguyên tố thuần túy chứ không mang tà khí. Nhớ mang về nhờ Lão Bách hoặc Lò Rèn Borin khảm vào vũ khí, đừng dại dùng thẳng mấy món chùy gỗ nhiễm độc của lũ Goblin!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'shocked',
        text: 'Lyra... nhìn con dấu sáp đỏ trên phong thư này đi. Biểu tượng Hoa Hồng Gai của Đại Thánh Đường... Để xem bên trong viết gì:'
      },
      {
        speaker: 'Mật Thư Dấu Sáp Đỏ',
        role: 'Tài Liệu Thánh Đường (Khuyết Danh)',
        side: 'center',
        color: '#f43f5e',
        mood: 'ominous',
        text: '"Cứ để Ma Thạch thấm xuống mạch đất Rừng Biên Giới. Lời sấm truyền cần một Ma Vương thức tỉnh thì Anh Hùng mới có lý do bước lên lễ đài."'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'right',
        color: '#c084fc',
        mood: 'pale',
        text: '...Không ký tên. Chỉ có duy nhất dấu sáp đỏ thuộc quyền Giáo Hoàng. Họ không hề muốn tiêu diệt Ma Vương — chính Giáo Hội đang cố tình dựng nên màn kịch tận thế này sao?!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'grim',
        text: 'Nếu đúng như thế, con Vua Slime đang nuốt Ma Thạch ở Bàn Thờ phía trước chính là ngòi nổ đầu tiên! Không còn thời gian nữa, phải phá tan lõi đá trước khi quá muộn!'
      }
    ],

    ch1_slime_boss_intro: [
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'alarmed',
        text: 'Nhìn vào giữa khối thạch vàng kia kìa! Lõi Ma Thạch tím đen đang nứt toác bên trong cơ thể nó — Quỷ Lực đã bão hòa tới ngưỡng cực đại rồi!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'determined',
        text: 'Mặt đất đang rung chuyển... Nếu lõi đá phát nổ ngay trên long mạch này, thứ gì đó đang ngủ sâu dưới lòng đất sẽ thực sự tỉnh giấc. Chuẩn bị chiến đấu, Lyra — phá nát Vua Slime ngay!'
      }
    ],

    ch1_slime_boss_clear: [
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'panting',
        text: 'Hạ được rồi! ...Hả?! Luồng sáng tím kia không tan đi — nó đang đâm thẳng lên tầng mây!'
      },
      {
        speaker: 'Quỷ Vương (Tiếng Vọng Cổ Xưa)',
        role: 'Từ Phương Xa Vọng Về',
        side: 'center',
        color: '#e879f9',
        mood: 'dread',
        text: '...KHÈÈÈ... XIỀNG XÍCH ĐẦU TIÊN ĐÃ GÃY... MẠCH MÁU CỦA ĐẤT ĐÃ NHỚ LẠI TÊN TA...'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'terrified',
        text: 'Mạch Quỷ Lực vừa chạy ngầm sang hướng Đầm Lầy Độc! Ai đó đang tới gần cửa điện— Nyx?! Sao cô lại xuất hiện ở tận đây nhanh như vậy?!'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'cold',
        text: 'Tôi chỉ tới thu hồi mảnh lõi Ma Thạch còn sót lại như lệnh đã giao thôi. Giao nó cho tôi.'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'confronting',
        text: 'Đứng lại đã, Nyx! Bức mật thư dấu sáp đỏ này là sao?! "Cần một Ma Vương thức tỉnh thì Anh Hùng mới có lý do bước lên lễ đài" — cô biết rõ âm mưu của Giáo Hoàng ngay từ đầu đúng không?!'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'icy',
        text: '...Có những thứ trong bóng tối mà hai người không nên chạm vào.'
      },
      {
        speaker: 'Nyx',
        role: 'Anh Hùng Giáo Hội',
        side: 'right',
        color: '#a855f7',
        mood: 'dark',
        text: 'Nghe cho kỹ đây, Kael. Nếu Ma Vương thật sự tỉnh dậy, lời sấm truyền hay những bài thánh ca chẳng cứu nổi ai cả. Kẻ duy nhất đủ sức sống sót là kẻ nắm sức mạnh lớn nhất.'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'stunned',
        text: 'Nyx!! Cô vừa dùng làn sương tím biến mất... Một Anh Hùng Thánh Đường sao lại mang loại ma pháp Hư Không đó?!'
      }
    ],

    ch1_epilogue_town: [
      {
        speaker: 'Đội Trưởng Lính Gác Tùng',
        role: 'Chỉ Huy Vệ Binh Thành Phố',
        side: 'right',
        color: '#34d399',
        mood: 'grave',
        text: 'Hai người về kịp lúc lắm! Cột sáng tím vừa xé nát bầu trời phía Bắc khiến cả thị trấn nháo nhác. Trạm gác tiền tiêu vừa gửi bồ câu khẩn: mạch Quỷ Lực từ Rừng Biên Giới đã chảy thẳng vào Đầm Lầy Độc, dân làng chài bên đó bặt tin hoàn toàn rồi!'
      },
      {
        speaker: 'Bé Mây',
        role: 'Con Gái Người Hái Thuốc',
        side: 'right',
        color: '#f472b6',
        mood: 'hopeful',
        text: 'Anh Kael! Chị Lyra! Trên tay anh là... Giỏ Dược Thảo của bố cháu! Bố cháu có làm sao không ạ?!'
      },
      {
        speaker: 'Kael',
        role: 'Mạo Hiểm Giả Lời Sấm Truyền',
        side: 'left',
        color: '#60a5fa',
        mood: 'gentle',
        text: 'Đừng khóc nhé Mây, bố cháu an toàn rồi! Trong giỏ có mảnh giấy bố viết vội bằng than củi: lúc bị quái vây, ông đã được một nữ cung thủ mặc áo choàng xanh lá tên Sylvan giải cứu và dẫn qua lánh nạn bên bìa Đầm Lầy Độc.'
      },
      {
        speaker: 'Bé Mây',
        role: 'Con Gái Người Hái Thuốc',
        side: 'right',
        color: '#f472b6',
        mood: 'grateful',
        text: 'Hic... May quá! Cảm ơn anh Kael nhiều lắm! Xin anh hãy cầm lấy số thuốc hồi sức và chút tiền dành dụm này đi đường nhé, nếu gặp chị áo xanh đó xin hãy nói Mây gửi lời cảm ơn!'
      },
      {
        speaker: 'Đội Trưởng Lính Gác Tùng',
        role: 'Chỉ Huy Vệ Binh Thành Phố',
        side: 'right',
        color: '#34d399',
        mood: 'resolute',
        text: 'À, còn cô Nyx — vừa rồi thấy cô ấy lặng lẽ rời khỏi Quảng Trường theo lối bí mật Thánh Đường, chẳng nói một lời. Đội tuần tra trao cho cậu phần thưởng hoàn thành nhiệm vụ Biên Giới. Mọi hy vọng giờ đặt lên vai hai người đấy.'
      },
      {
        speaker: 'Lyra',
        role: 'Pháp Sư Giám Định Ma Tố',
        side: 'left',
        color: '#c084fc',
        mood: 'determined',
        text: 'Đi thôi, Kael. Đầm Lầy Độc ở Chương II đang chờ chúng ta — vừa để giải cứu dân thường và tìm gặp Sylvan, vừa để vén màn bộ mặt thật của Giáo Hội!'
      }
    ]
  };

  /**
   * Dàn 12 NPC đầy đủ (9 tại Thành Phố Aetheria + 3 tại Rừng Biên Giới Ch.I).
   * Tọa độ Hub dựa trên bản đồ Thành Phố 4200x3400 (spawn: 2100,1875; waystone: 2100,2025; cổng nam: 2100,3165).
   * Barks mỗi NPC giữ nghiêm ngặt < 45 ký tự để bong bóng thoại trên đầu sạch đẹp, 60+ FPS.
   */
  const NPCS = [
    // ==================== 9 NPC TẠI THÀNH PHỐ AETHERIA ====================
    {
      id: 'npc_nyx',
      name: 'Nyx',
      title: 'Anh Hùng Giáo Hội',
      zone: 'town',
      roleType: 'story',
      anchor: { x: 2045, y: 1745 }, // Đứng nổi bật giữa Quảng Trường phía trên điểm xuất phát
      hideAfterStep: 5, // Rời Quảng Trường sau biến cố cột sáng tím Step 5
      palette: {
        robe: '#312e81',
        trim: '#a855f7',
        hair: '#e2e8f0',
        skin: '#fde68a',
        hat: 'hood',
        hatColor: '#1e1b4b',
        prop: 'void_orb',
        accent: '#c084fc'
      },
      ambientBarks: {
        preBoss: [
          'Ánh sáng soi đường cho người...',
          'Giáo Hoàng đang chờ tin thắng trận.',
          'Đừng nán lại quảng trường quá lâu.',
          'Tiếng ù đó... lại vang lên nữa rồi.'
        ],
        postBoss: [
          '...Kẻ mạnh nhất mới sống sót.',
          '(Dấu sương tím vẫn còn vương lại.)',
          '(Nyx đã rời khỏi quảng trường rồi.)'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Nyx',
            role: 'Anh Hùng Giáo Hội',
            color: '#a855f7',
            text: 'Lệnh của Đức Giáo Hoàng rất rõ ràng: tiến vào Rừng Biên Giới Ch.I, dẹp loạn lũ Slime & Goblin và thu hồi bằng sạch các mảnh Ma Thạch Nhiễm Quỷ Lực.'
          },
          {
            speaker: 'Nyx',
            role: 'Anh Hùng Giáo Hội',
            color: '#a855f7',
            text: 'Đừng quá để tâm đến lời bàn tán ngoài đường. Người mang sấm truyền như cậu chỉ cần giữ vững thanh kiếm và hoàn thành sứ mệnh.'
          }
        ],
        mid: [
          {
            speaker: 'Nyx',
            role: 'Anh Hùng Giáo Hội',
            color: '#a855f7',
            text: 'Cậu vẫn chưa giải quyết xong Bàn Thờ Vua Slime sao? Nhanh lên... Quỷ Lực dưới mạch rừng đang dao động mạnh hơn dự tính rồi.'
          }
        ],
        post: [
          {
            speaker: 'Nyx',
            role: 'Anh Hùng Giáo Hội',
            color: '#a855f7',
            text: '(Quảng trường chỉ còn lại khoảng trống lạnh lẽo nơi Nyx từng đứng. Người dân vẫn xì xầm về vệt sương tím kỳ dị trước khi cô rời đi.)'
          }
        ]
      }
    },

    {
      id: 'npc_acolyte_mac',
      name: 'Tu Sĩ Mạc',
      title: 'Tu Sĩ Áo Xám Thánh Đường',
      zone: 'town',
      roleType: 'church',
      anchor: { x: 1840, y: 1240 }, // Lẩn khuất gần Đại Lộ Thánh Đường (dưới Seraphina)
      palette: {
        robe: '#475569',
        trim: '#94a3b8',
        hair: '#334155',
        skin: '#fed7aa',
        hat: 'hood',
        hatColor: '#334155',
        prop: 'scroll',
        accent: '#cbd5e1'
      },
      ambientBarks: {
        preBoss: [
          'Lô Ma Thạch sao lại thất lạc chứ...',
          'Chớ có bén mảng lại gần kho thánh!',
          'Dấu sáp đỏ phải giữ thật kín...',
          'Đội hộ tống vô dụng thật sự.'
        ],
        postBoss: [
          'Cột sáng tím! Mọi chuyện bại lộ sao?',
          'Ta không biết gì về mật thư cả!',
          'Mau đốt hết sổ xuất kho đêm qua!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Tu Sĩ Áo Xám Mạc',
            role: 'Thư Ký Thánh Đường',
            color: '#94a3b8',
            text: 'Hử? Ngươi nhìn chằm chằm vào tay ta làm gì?! Chỉ là giấy kiểm kê vật tư bình thường thôi! Lô Ma Thạch bị thất lạc hoàn toàn là do quái rừng tập kích!'
          },
          {
            speaker: 'Tu Sĩ Áo Xám Mạc',
            role: 'Thư Ký Thánh Đường',
            color: '#94a3b8',
            text: 'Ta bận lắm, đừng hỏi lôi thôi rồi đi chỗ khác chơi!'
          }
        ],
        mid: [
          {
            speaker: 'Tu Sĩ Áo Xám Mạc',
            role: 'Thư Ký Thánh Đường',
            color: '#94a3b8',
            text: 'Cái gì?! Ngươi nhặt được mảnh dấu sáp đỏ ở bìa rừng ư?! Nói nhảm! Sáp niêm phong Thánh Đường làm sao rơi vào tay lũ Goblin được... Cút ngay trước khi ta gọi Vệ Binh!'
          }
        ],
        post: [
          {
            speaker: 'Tu Sĩ Áo Xám Mạc',
            role: 'Thư Ký Thánh Đường',
            color: '#94a3b8',
            text: '(Mạc siết chặt tay áo che đi vết sáp đỏ dính ở cổ tay, mắt đảo liên hồi về hướng Thánh Đường) Cột sáng tím đó... kh-không phải lỗi của bọn ta! Ta chỉ làm đúng mật lệnh từ trên thôi!'
          }
        ]
      }
    },

    {
      id: 'npc_innkeeper_sau',
      name: 'Bà Sáu',
      title: 'Chủ Quán Trọ Lữ Khách',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 1715, y: 1850 }, // Bên trái Quảng Trường
      palette: {
        robe: '#7c2d12',
        trim: '#fdba74',
        hair: '#57534e',
        skin: '#fde68a',
        hat: 'apron',
        hatColor: '#fef3c7',
        prop: 'mug',
        accent: '#fb923c'
      },
      ambientBarks: {
        preBoss: [
          'Trọ ấm giá rẻ đây, khách ơi!',
          'Nửa đêm xe ngựa gì mà kín mít thế?',
          'Khách từ Đầm Lầy mất tích mấy hôm rồi.',
          'Trà thảo mộc mới pha thơm phức!'
        ],
        postBoss: [
          'Trời ơi cột sáng tím đáng sợ quá!',
          'Cô Nyx đi đâu vội thế không biết?',
          'Dân làng Đầm Lầy liệu có bình an...'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Bà Sáu',
            role: 'Chủ Quán Trọ Aetheria',
            color: '#fb923c',
            text: 'Vào uống chén trà nóng đi hai đứa! Quán trọ dạo này vắng khách lắm — mấy thương buôn quen từ hướng Đầm Lầy Độc hẹn tuần trước giao cá mà chẳng thấy tăm hơi đâu.'
          },
          {
            speaker: 'Bà Sáu',
            role: 'Chủ Quán Trọ Aetheria',
            color: '#fb923c',
            text: 'Mà lạ lắm nhé, ba hôm liên tiếp hễ quá nửa đêm là có đoàn xe ngựa phủ bạt đen chạy rầm rập thẳng từ cổng Nam vào lối sau mật thất Thánh Đường...'
          }
        ],
        mid: [
          {
            speaker: 'Bà Sáu',
            role: 'Chủ Quán Trọ Aetheria',
            color: '#fb923c',
            text: 'Thấy mấy cậu vác hòm của Giáo Hội ban nãy mặt mày trắng bệch chạy về thành mà bà phát nghi. Ở Rừng Biên Giới có biến lớn lắm đúng không hai đứa?'
          }
        ],
        post: [
          {
            speaker: 'Bà Sáu',
            role: 'Chủ Quán Trọ Aetheria',
            color: '#fb923c',
            text: 'Chà chà, vừa thấy cột sáng tím xé trời xong thì dân quanh đây cứ xì xầm chuyện cô Nyx biến mất không sủi tăm! Cầu trời thương xót cho bà con vùng Đầm Lầy...'
          }
        ]
      }
    },

    {
      id: 'npc_blacksmith_bach',
      name: 'Lão Bách',
      title: 'Thợ Rèn Lão Luyện',
      zone: 'town',
      roleType: 'merchant',
      anchor: { x: 2560, y: 2180 }, // Khu Phố Thương Mại Đông (gần Borin)
      palette: {
        robe: '#78350f',
        trim: '#f59e0b',
        hair: '#d6d3d1',
        skin: '#fed7aa',
        hat: 'bandana',
        hatColor: '#b45309',
        prop: 'hammer',
        accent: '#fbbf24'
      },
      ambientBarks: {
        preBoss: [
          'Keng keng! Thép lại giòn gãy nữa rồi!',
          'Khí Quỷ Lực làm hỏng cả lò than.',
          'Đừng dùng vũ khí Goblin bẩn thỉu!',
          'Đánh Boss Phụ để kiếm Ấn Khảm đi!'
        ],
        postBoss: [
          'Ấn Cuồng Bạo thật là bảo vật hiếm!',
          'Ghé Lò Rèn Borin mà khảm Ấn ngay!',
          'Sang Đầm Lầy nhớ rèn thêm Xuyên Giáp!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Lão Bách',
            role: 'Thợ Rèn Khu Phố Đông',
            color: '#fbbf24',
            text: 'Khụ khụ! Hai hôm nay gió thổi khí Quỷ Lực từ Rừng Biên Giới về làm mẻ thép của lão cứ tôi xong là giòn vụn như bánh đa!'
          },
          {
            speaker: 'Lão Bách',
            role: 'Thợ Rèn Khu Phố Đông',
            color: '#fbbf24',
            text: 'Nghe lão dặn đây: gặp lũ Goblin hay quái có tinh thể, đừng dại nhặt đồ nhiễm độc của chúng. Nếu hạ được Boss Phụ, hãy tìm **Ấn Nguyên Tố** mang tới Lò Rèn Borin khảm vào vũ khí — sạch sẽ mà mạnh gấp bội!'
          }
        ],
        mid: [
          {
            speaker: 'Lão Bách',
            role: 'Thợ Rèn Khu Phố Đông',
            color: '#fbbf24',
            text: 'Ồ, đánh tới trại Thủ Lĩnh Goblin rồi hả? Nếu nhặt được **Ấn Cuồng Bạo Goblin** (+6% tốc đánh & cơ hội Xuất Huyết) thì mở tab "💎 Khảm Ấn Nguyên Tố" tại Lò Rèn để gắn liền tay nhé!'
          }
        ],
        post: [
          {
            speaker: 'Lão Bách',
            role: 'Thợ Rèn Khu Phố Đông',
            color: '#fbbf24',
            text: 'Vệt sáng tím ban nãy làm đe sắt của lão rung bần bật luôn! Sang Đầm Lầy Độc Ch.II nhớ săn Mãng Xà hay Bọ Cạp kiếm **Ấn Độc Đầm Lầy** mà khảm đè hoặc nâng cấp thêm nhé!'
          }
        ]
      }
    },

    {
      id: 'npc_herb_girl_may',
      name: 'Bé Mây',
      title: 'Con Gái Người Hái Thuốc',
      zone: 'town',
      roleType: 'quest',
      anchor: { x: 2290, y: 2140 }, // Giữa Waystone & lối xuống Cổng Nam
      reward: {
        flag: 'ch1_may_basket_done',
        gold: 150,
        potions: [{ id: 'potion_hp', qty: 2 }],
        desc: '2x Bình Hồi Máu + 150 Vàng'
      },
      palette: {
        robe: '#ec4899',
        trim: '#fbcfe8',
        hair: '#78350f',
        skin: '#fde68a',
        hat: 'ribbon',
        hatColor: '#f472b6',
        prop: 'herbs',
        accent: '#f472b6'
      },
      ambientBarks: {
        preBoss: [
          'Bố ơi... sao mãi bố chưa về?',
          'Anh ơi tìm giúp giỏ thuốc bố cháu!',
          'Sáng bố đi hái cỏ giải độc mà...',
          'Cổng Nam dạo này đáng sợ quá.'
        ],
        postBoss: [
          'Cảm ơn cô áo xanh đã cứu bố cháu!',
          'Anh Kael nhớ giữ gìn sức khỏe nhé!',
          'Cháu sẽ chăm chỉ bào chế thuốc!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Bé Mây',
            role: 'Con Gái Người Hái Thuốc',
            color: '#f472b6',
            text: 'Hic... Anh Kael ơi, bố cháu (Ông Năm) mang giỏ mây vào Rừng Biên Giới hái cỏ giải độc từ sáng sớm mà tới giờ vẫn chưa về! Anh mà thấy **Giỏ Dược Thảo** của bố trong rừng, xin hãy nhặt về giúp cháu với!'
          }
        ],
        mid: [
          {
            speaker: 'Bé Mây',
            role: 'Con Gái Người Hái Thuốc',
            color: '#f472b6',
            text: 'Bác Hải vừa chạy về bảo thấy bố cháu bị thương chạy về phía Đông rừng... Anh làm ơn tìm kỹ quanh mấy gốc cổ thụ xem bố có để lại dấu vết gì không nhé!'
          }
        ],
        post: [
          {
            speaker: 'Bé Mây',
            role: 'Con Gái Người Hái Thuốc',
            color: '#f472b6',
            text: 'Vậy là bố cháu được chị cung thủ áo xanh **Sylvan** cứu và dẫn sang lánh nạn ở bìa Đầm Lầy rồi! Cháu yên tâm quá... Cảm ơn anh Kael, xin nhận **2x Bình Máu** cháu tự sắc và **150 Vàng** tiền thuốc nhé!'
          }
        ]
      }
    },

    {
      id: 'npc_grandma_lan',
      name: 'Bà Ngoại Lan',
      title: 'Nhân Chứng 50 Năm Trước',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 1580, y: 2050 }, // Khu Dân Cư Tây yên tĩnh
      palette: {
        robe: '#581c87',
        trim: '#d8b4fe',
        hair: '#f1f5f9',
        skin: '#fde68a',
        hat: 'shawl',
        hatColor: '#7e22ce',
        prop: 'cane',
        accent: '#d8b4fe'
      },
      ambientBarks: {
        preBoss: [
          'Ánh sáng Giáo Hội lạnh quá cháu ơi...',
          'Năm mươi năm trước trời cũng tím thế.',
          'Nghe tiếng gió gầm từ cổ thụ không?',
          'Ánh sáng xưa ấm áp lắm cơ mà...'
        ],
        postBoss: [
          'Lời sấm truyền... hóa ra là giả sao?',
          'Cảnh giác với chiếc áo choàng trắng nhé.',
          'Hư Không đang thức dậy dưới đáy đất.'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Bà Ngoại Lan',
            role: 'Bô Lão Thành Phố',
            color: '#d8b4fe',
            text: 'Ngồi xuống nghỉ chân đi cháu. Năm mươi năm trước, khi trận chiến Ma Vương nổ ra, mặt trời cũng bị nhuộm tím y như luồng khí ngoài rừng hôm nay.'
          },
          {
            speaker: 'Bà Ngoại Lan',
            role: 'Bô Lão Thành Phố',
            color: '#d8b4fe',
            text: 'Chỉ có điều... ánh sáng của Giáo Hội dạo này trắng quá, lạnh quá... không còn ấm như xưa nữa cháu ạ.'
          }
        ],
        mid: [
          {
            speaker: 'Bà Ngoại Lan',
            role: 'Bô Lão Thành Phố',
            color: '#d8b4fe',
            text: 'Mắt bà mờ rồi nhưng tai vẫn thính lắm. Đêm nào bà cũng nghe tiếng tụng kinh rì rầm khác hẳn kinh thánh cổ xưa vọng ra từ dưới chân Thánh Đường...'
          }
        ],
        post: [
          {
            speaker: 'Bà Ngoại Lan',
            role: 'Bô Lão Thành Phố',
            color: '#d8b4fe',
            text: 'Tia sét tím ban nãy... chính xác là thứ ánh sáng năm xưa đã chia cắt bảy vùng đất. Kẻ khơi lại vết nứt này chẳng phải quái vật đâu, cháu hãy tin trực giác của mình khi tới Đầm Lầy nhé.'
          }
        ]
      }
    },

    {
      id: 'npc_kid_ti',
      name: 'Cậu Bé Tí',
      title: 'Cậu Nhóc Mê Kiếm Thuật',
      zone: 'town',
      roleType: 'villager',
      anchor: { x: 2195, y: 1730 }, // Chạy chơi quanh Quảng Trường gần Nyx
      palette: {
        robe: '#0284c7',
        trim: '#bae6fd',
        hair: '#1e293b',
        skin: '#fde68a',
        hat: 'none',
        hatColor: '#0284c7',
        prop: 'wood_sword',
        accent: '#38bdf8'
      },
      ambientBarks: {
        preBoss: [
          'Cháu sẽ làm Anh Hùng giống cô Nyx!',
          'Vù! Kiếm gỗ chém bay Slime luôn!',
          'Cô Nyx ngầu số một Aetheria!',
          'Bao giờ cháu được mặc giáp bạc đây?'
        ],
        postBoss: [
          'Ủa... cô Nyx đi đâu mất tiêu rồi?',
          'Sao chú Tùng bảo đừng kể chuyện sương tím?',
          'Anh Kael còn ngầu hơn cả cô Nyx nữa!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Cậu Bé Tí',
            role: 'Cư Dân Nhí Quảng Trường',
            color: '#38bdf8',
            text: 'Hây! Hây! Lớn lên cháu sẽ làm Anh Hùng giống cô Nyx, một kiếm quét sạch cả trăm con Goblin ngoài Rừng Biên Giới!'
          }
        ],
        mid: [
          {
            speaker: 'Cậu Bé Tí',
            role: 'Cư Dân Nhí Quảng Trường',
            color: '#38bdf8',
            text: 'Anh Kael có thấy lạ không? Hồi nãy cháu chạy lại gần định khoe thanh kiếm gỗ mới, tự nhiên thấy cô Nyx đứng nhìn ra hướng rừng mà mặt buồn lắm, tay còn ôm chặt lấy cổ tay nữa...'
          }
        ],
        post: [
          {
            speaker: 'Cậu Bé Tí',
            role: 'Cư Dân Nhí Quảng Trường',
            color: '#38bdf8',
            text: 'Cô Nyx bỏ đi không từ biệt luôn rồi... Nhưng chú Tùng kể anh Kael với chị Lyra đã đánh tan Vua Slime cứu cả thành phố! Sau này cháu sẽ tập kiếm theo anh Kael!'
          }
        ]
      }
    },

    {
      id: 'npc_guard_tung',
      name: 'Đội Trưởng Tùng',
      title: 'Chỉ Huy Lính Gác Cổng Nam',
      zone: 'town',
      roleType: 'quest',
      anchor: { x: 1965, y: 2945 }, // Đứng gần Cổng Nam ra Mê Cung (2100, 3165)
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
        robe: '#065f46',
        trim: '#34d399',
        hair: '#1f2937',
        skin: '#fed7aa',
        hat: 'helm',
        hatColor: '#64748b',
        prop: 'spear',
        accent: '#34d399'
      },
      ambientBarks: {
        preBoss: [
          'Cẩn thận Goblin phục kích sau trạm!',
          'Tay băng trắng chứ vẫn cầm giáo tốt!',
          'Đừng qua cổng nếu chưa chuẩn bị thuốc!',
          'Quái rừng hôm nay hung hãn gấp đôi.'
        ],
        postBoss: [
          'Mạch độc đang tràn xuống Đầm Lầy!',
          'Báo cáo lại đây nhận thưởng Ch.I nhé!',
          'Cẩn thận Thánh Đường, Kael...'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Đội Trưởng Tùng',
            role: 'Chỉ Huy Vệ Binh Cổng Nam',
            color: '#34d399',
            text: 'Dừng lại kiểm tra chút nào! ...À, Kael và Lyra phải không? Bọn Goblin vừa đánh úp tổ tuần tra của ta sáng nay khiến tay ta phải quấn băng gạc đây. Qua cổng nhớ hỏi thăm Bác Ba ngay bãi đất trống đầu rừng nhé!'
          }
        ],
        mid: [
          {
            speaker: 'Đội Trưởng Tùng',
            role: 'Chỉ Huy Vệ Binh Cổng Nam',
            color: '#34d399',
            text: 'Quái ở trạm giữa đang rục rịch kéo về phía Bàn Thờ Vua Slime. Nếu hai cậu tìm thấy bằng chứng lạ liên quan tới Thánh Đường, cứ giữ chặt trong người — ngoài kia tai vách mạch rừng!'
          }
        ],
        post: [
          {
            speaker: 'Đội Trưởng Tùng',
            role: 'Chỉ Huy Vệ Binh Cổng Nam',
            color: '#34d399',
            text: 'Chiến công vang dội đấy! Tuy nhiên mạch Quỷ Lực từ cột sáng tím vừa trút thẳng xuống **Đầm Lầy Độc (Ch.II)** rồi. Hãy nhận **350 Vàng, 2x Bình Máu và 1x Bình Mana** quân nhu để chuẩn bị tiến vào Chương II!'
          }
        ]
      }
    },

    {
      id: 'npc_baker_minh',
      name: 'Bác Minh',
      title: 'Chủ Lò Bánh Mì Cổng Đông',
      zone: 'town',
      roleType: 'merchant',
      anchor: { x: 2430, y: 1930 }, // Góc Phố Đông gần Quảng Trường
      firstTalkGift: {
        flag: 'ch1_baker_bread_gift',
        potionId: 'potion_hp',
        qty: 1,
        label: '1x Bánh Mì Nóng (Bình Hồi Máu)'
      },
      palette: {
        robe: '#f8fafc',
        trim: '#eab308',
        hair: '#44403c',
        skin: '#fde68a',
        hat: 'chef',
        hatColor: '#ffffff',
        prop: 'bread',
        accent: '#facc15'
      },
      ambientBarks: {
        preBoss: [
          'Bánh mì bơ tỏi nóng hổi mới ra lò!',
          'Đường rừng tắc làm bột mì đắt quá!',
          'Ăn no rồi hãy ra đánh Slime nhé!',
          'Hương thơm bay cả ra Quảng Trường!'
        ],
        postBoss: [
          'Chúc mừng anh hùng diệt Vua Slime!',
          'Cầu cho đường buôn mau thông trở lại!',
          'Bánh nóng ăn kèm súp hành đầm lầy!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Bác Thợ Bánh Minh',
            role: 'Chủ Lò Bánh Mì Thành Phố',
            color: '#facc15',
            text: 'Trời đất ơi, đường Rừng Biên Giới bị quái chặn mấy ngày nay khiến xe chở bột mì kẹt cứng, giá bột tăng gấp ba rồi! Dù sao mạo hiểm giả bảo vệ thành phố thì bác lúc nào cũng quý — cầm ngay **1x Bánh Mì Nóng** (hồi lực như Bình Máu) ăn lấy sức chiến đấu nhé!'
          }
        ],
        mid: [
          {
            speaker: 'Bác Thợ Bánh Minh',
            role: 'Chủ Lò Bánh Mì Thành Phố',
            color: '#facc15',
            text: 'Dạo này bác thấy mấy anh tu sĩ mặc áo xám cứ mua chục ổ bánh mì khô một lúc bảo để đi đường dài... Chắc họ cũng phải trốn đi đâu vội lắm.'
          }
        ],
        post: [
          {
            speaker: 'Bác Thợ Bánh Minh',
            role: 'Chủ Lò Bánh Mì Thành Phố',
            color: '#facc15',
            text: 'Tuyệt quá! Nghe bảo lũ quái Rừng Biên Giới tan rã rồi, mai chắc xe bột mì sẽ thông bến thôi! Sắp đi Đầm Lầy Độc thì nhớ mang thật nhiều thuốc hồi máu trong túi đấy!'
          }
        ]
      }
    },

    // ==================== 3 NPC TRONG MÊ CUNG CHƯƠNG I (RỪNG BIÊN GIỚI) ====================
    {
      id: 'npc_woodcutter_ba',
      name: 'Bác Ba',
      title: 'Tiều Phu Bìa Rừng',
      zone: 'ch1_forest',
      roleType: 'story',
      roomHint: 'start', // Ngay rìa phòng xuất phát START an toàn
      palette: {
        robe: '#713f12',
        trim: '#a3e635',
        hair: '#57534e',
        skin: '#fed7aa',
        hat: 'straw',
        hatColor: '#eab308',
        prop: 'chipped_axe',
        accent: '#fb923c'
      },
      ambientBarks: {
        preBoss: [
          'Cẩn thận bọt tím từ lũ Slime!',
          'Rìu sắt lão mẻ hết vì quái đột biến!',
          'Bọn Goblin dựng trại gần hòm Giáo Hội.',
          'Đừng đứng lâu trên đất bùn tím!'
        ],
        postBoss: [
          'Không khí trong rừng dễ thở hơn rồi!',
          'Nhưng cây cổ thụ vẫn chưa hết vết mục...',
          'Cảm ơn hai cô cậu đã dẹp Vua Slime!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Bác Ba Tiều Phu',
            role: 'Người Đốn Củi Lâu Năm',
            color: '#fb923c',
            text: 'Lão vừa thấy xe ngựa gãy trục nằm phía bên kia ngã rẽ, còn Ông Hải thương nhân thì chạy vào hốc đá tránh lũ Goblin. Hai đứa bám sát theo lối mòn chính mà dò manh mối nhé!'
          }
        ],
        mid: [
          {
            speaker: 'Bác Ba Tiều Phu',
            role: 'Người Đốn Củi Lâu Năm',
            color: '#fb923c',
            text: 'Nghe đồn trong trại Goblin bọn chúng bàn tán chuyện gì về "dấu ấn đỏ" với "người mặc áo choàng tím"... Quái rừng biết phục tùng Giáo Hội từ bao giờ vậy?'
          }
        ],
        post: [
          {
            speaker: 'Bác Ba Tiều Phu',
            role: 'Người Đốn Củi Lâu Năm',
            color: '#fb923c',
            text: 'Con Vua Slime nổ tung rồi mà dưới rễ mấy cây cổ thụ vẫn thoang thoảng thứ khí tím lành lạnh đó... Xem ra gốc rễ tai ương còn nằm sâu hơn Rừng Biên Giới nhiều.'
          }
        ]
      }
    },

    {
      id: 'npc_refugee_hai',
      name: 'Thương Nhân Hải',
      title: 'Chứng Nhân Xe Ngựa Giáo Hội',
      zone: 'ch1_forest',
      roleType: 'story',
      roomHint: 'safe_branch', // Phòng nhánh an toàn trong mê cung
      palette: {
        robe: '#0369a1',
        trim: '#bae6fd',
        hair: '#1e293b',
        skin: '#fde68a',
        hat: 'cap',
        hatColor: '#0c4a6e',
        prop: 'satchel',
        accent: '#38bdf8'
      },
      ambientBarks: {
        preBoss: [
          'Bọn tu sĩ cố tình đạp rơi hòm đá!',
          'Đừng để con Slime ăn thêm Ma Thạch!',
          'Tôi thấy Ông Năm chạy về hướng Đông...',
          'Trại Goblin giữ bức thư mật đấy!'
        ],
        postBoss: [
          'Thoát chết rồi! Tôi phải về thành ngay!',
          'Sự thật về Giáo Hội đáng sợ quá...',
          'Mong Ông Năm được bình an!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Thương Nhân Hải',
            role: 'Thương Buôn Chạy Nạn',
            color: '#38bdf8',
            text: 'Tôi thề mình nhìn thấy tận mắt! Tên tu sĩ mặc áo xám cố ý đá tung chốt thùng gỗ để hòm Ma Thạch lăn xuống hố cho con Slime nuốt, rồi hắn mới chạy thục mạng về phía Doanh Trại Goblin!'
          }
        ],
        mid: [
          {
            speaker: 'Thương Nhân Hải',
            role: 'Thương Buôn Chạy Nạn',
            color: '#38bdf8',
            text: 'Hai vị lấy được mật thư trong trại Goblin rồi sao?! Đấy, tôi đã bảo mà! Cũng đừng quên tìm quanh mấy bụi cây — Ông Năm (bố Bé Mây) đánh rơi Giỏ Thuốc lúc bị quái rượt ở hướng này!'
          }
        ],
        post: [
          {
            speaker: 'Thương Nhân Hải',
            role: 'Thương Buôn Chạy Nạn',
            color: '#38bdf8',
            text: 'Tạ ơn trời đất! Bọn Slime rút hết rồi để tôi thu dọn đồ về thành phố báo tin. Nếu các vị còn ở lại rừng điều tra, nhớ kiểm tra kỹ **Xe Ngựa Vỡ** để Lyra giám định dao động không gian xem sao!'
          }
        ]
      }
    },

    {
      id: 'npc_scout_quan',
      name: 'Lính Trinh Sát Quân',
      title: 'Trinh Sát Bị Thương',
      zone: 'ch1_forest',
      roleType: 'villager',
      roomHint: 'mid_path', // Nấp gần tuyến đường sâu hơn dẫn về Doanh Trại / Boss
      palette: {
        robe: '#334155',
        trim: '#4ade80',
        hair: '#0f172a',
        skin: '#fed7aa',
        hat: 'bandage',
        hatColor: '#f8fafc',
        prop: 'lantern',
        accent: '#4ade80'
      },
      ambientBarks: {
        preBoss: [
          'Khụ... Thủ Lĩnh Goblin cực kỳ hung tợn!',
          'Sương tím đang tỏa ra từ Bàn Thờ Boss!',
          'Canh lúc Vua Slime nhảy hãy né nhanh!',
          'Chân tôi bị trúng mũi tên độc...'
        ],
        postBoss: [
          'Ánh sáng tím kia... như xé rách trời!',
          'Cô Nyx lướt qua nhanh như bóng ma...',
          'Báo về Đội Trưởng Tùng ngay đi!'
        ]
      },
      dialogues: {
        early: [
          {
            speaker: 'Lính Trinh Sát Quân',
            role: 'Tổ Tuần Tra Tiền Tiêu',
            color: '#4ade80',
            text: 'Khụ... Cẩn thận phía trước! Thủ Lĩnh Goblin Bạo Chúa được Ma Thạch kích thích nên đánh rất rát, nhưng nếu hạ được nó sẽ rơi **Huy Hiệu** và biết đâu có cả **Ấn Cuồng Bạo** cực hiếm đấy!'
          }
        ],
        mid: [
          {
            speaker: 'Lính Trinh Sát Quân',
            role: 'Tổ Tuần Tra Tiền Tiêu',
            color: '#4ade80',
            text: 'Luồng sương tím từ **Bàn Thờ Vua Slime** ngày càng đặc quánh lại... Nghe người ta nói khi nó nhảy dậm xuống đất có thể làm choáng cả vùng rộng, nhớ giữ khoảng cách lúc nó gồng mình!'
          }
        ],
        post: [
          {
            speaker: 'Lính Trinh Sát Quân',
            role: 'Tổ Tuần Tra Tiền Tiêu',
            color: '#4ade80',
            text: 'Vừa nãy lúc cột sáng tím tắt, tôi thấp thoáng thấy một bóng người mặc áo choàng Giáo Hội lướt qua bóng cây về phía này... nhưng cô ta đi xuyên thẳng qua bức tường sương mù luôn! Về báo cáo **Đội Trưởng Tùng** ngay đi!'
          }
        ]
      }
    }
  ];

  /**
   * 3 Vật Thể Manh Mối Điều Tra tương tác được trong Mê Cung Chương I.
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
      inspectTextShort: 'Chiếc giỏ mây đan bị rơi bên gốc cây, bên trong vẫn còn lá giải độc và một mảnh giấy viết vội bằng than củi.',
      inspectScene: [
        {
          speaker: 'Kael',
          role: 'Mạo Hiểm Giả Lời Sấm Truyền',
          side: 'left',
          color: '#60a5fa',
          mood: 'observant',
          text: 'Đây chắc chắn là **Giỏ Dược Thảo của Ông Năm** mà Bé Mây nhắc tới! Bên cạnh mớ cỏ giải độc còn có một mảnh giấy xé vội viết bằng than củi...'
        },
        {
          speaker: 'Mảnh Giấy Than Của Ông Năm',
          role: 'Nhắn Gửi Bé Mây',
          side: 'center',
          color: '#fde68a',
          mood: 'urgent',
          text: '"Con gái đừng lo. Khi bố bị đàn Slime vây ở bìa Đông, một cô gái cung thủ áo xanh lá tên **Sylvan** đã bắn tên cứu bố và đưa bố tạm lánh nạn qua bìa Đầm Lầy Độc. Hẹn gặp con khi rừng yên!"'
        },
        {
          speaker: 'Lyra',
          role: 'Pháp Sư Giám Định Ma Tố',
          side: 'right',
          color: '#c084fc',
          mood: 'relieved',
          text: 'Thật may quá! Ông ấy an toàn và đang ở cùng người tên Sylvan bên bìa Chương II. Cất kỹ chiếc giỏ này để mang về báo tin mừng cho Bé Mây nhé!'
        }
      ]
    },
    {
      id: 'prop_broken_cart',
      name: 'Xe Ngựa Vỡ Huy Hiệu Giáo Hội',
      icon: '🛞',
      color: '#a855f7',
      roomHint: 'main_path',
      palette: {
        wood: '#78350f',
        metal: '#94a3b8',
        emblem: '#facc15',
        mist: '#9333ea'
      },
      inspectTextShort: 'Xác xe ngựa gỗ khắc phù hiệu Mặt Trời Giáo Hội, trục bánh vỡ toác và rò rỉ luồng sương tím đen lạnh buốt.',
      inspectScene: [
        {
          speaker: 'Lyra',
          role: 'Pháp Sư Giám Định Ma Tố',
          side: 'left',
          color: '#c084fc',
          mood: 'shocked',
          text: 'Kael, lùi lại nửa bước... Thùng gỗ mang phù hiệu Đại Thánh Đường này không bị búa Goblin đập vỡ đâu — chốt khóa đã bị rút gọn từ bên ngoài trước khi đạp đổ!'
        },
        {
          speaker: 'Lyra',
          role: 'Pháp Sư Giám Định Ma Tố',
          side: 'left',
          color: '#c084fc',
          mood: 'grave',
          text: 'Và thứ sương tím đen đang rò rỉ từ vụn đá này... Tầng năng lượng dưới lớp Quỷ Lực có bước sóng giống hệt một **"vết rách không gian"** — thứ ma pháp cấm kỵ của **Hư Không** chứ không chỉ là Quỷ Tộc đơn thuần!'
        },
        {
          speaker: 'Kael',
          role: 'Mạo Hiểm Giả Lời Sấm Truyền',
          side: 'right',
          color: '#60a5fa',
          mood: 'grim',
          text: 'Giáo Hội giấu thứ liên quan tới Hư Không trong xe áp giải... Bảo sao cả Nyx cũng lảng tránh khi cô hỏi tới nguồn gốc lô hàng.'
        }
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
      inspectTextShort: 'Nửa mảnh sáp niêm phong màu đỏ thẫm khắc hoa văn Hoa Hồng Gai của Thánh Đường rơi ngay lối vào Doanh Trại Goblin.',
      inspectScene: [
        {
          speaker: 'Kael',
          role: 'Mạo Hiểm Giả Lời Sấm Truyền',
          side: 'left',
          color: '#60a5fa',
          mood: 'suspicious',
          text: 'Trên bùn lầy trước cổng Doanh Trại Goblin lại rơi một mảnh sáp đỏ vỡ... Hoa văn Hoa Hồng Gai mười hai cánh — ấn triện mật của cấp cao Thánh Đường!'
        },
        {
          speaker: 'Lyra',
          role: 'Pháp Sư Giám Định Ma Tố',
          side: 'right',
          color: '#c084fc',
          mood: 'sharp',
          text: 'Nó còn rất mới, chưa bị nước mưa rừng làm nhòe. Chắc chắn tên Goblin đầu đàn trong trại đang giữ bức mật thư còn lại khớp vừa khít với mảnh dấu sáp này!'
        }
      ]
    }
  ];

  // ==================== HELPER TRUY VẤN GỌN NHẸ (DÙNG CHO LƯỢT 2) ====================
  function getStepDef(stepNum) {
    const s = Math.max(0, Math.min(QUEST_STEPS.length - 1, Math.floor(Number(stepNum) || 0)));
    return QUEST_STEPS[s] || QUEST_STEPS[0];
  }

  function getScene(sceneId) {
    return (sceneId && SCENES[sceneId]) ? SCENES[sceneId] : null;
  }

  function getNpcDef(npcId) {
    return NPCS.find(n => n.id === npcId) || null;
  }

  function getNpcsByZone(zone) {
    return NPCS.filter(n => !zone || n.zone === zone);
  }

  function getNpcStageKey(stepNum) {
    const s = Math.floor(Number(stepNum) || 0);
    if (s >= 5) return 'post';
    if (s >= 3) return 'mid';
    return 'early';
  }

  function getNpcDialogue(npcId, stepNum) {
    const npc = getNpcDef(npcId);
    if (!npc || !npc.dialogues) return [];
    const stage = getNpcStageKey(stepNum);
    return npc.dialogues[stage] || npc.dialogues.early || [];
  }

  function getAmbientBark(npcId, postBoss = false, seedIdx = null) {
    const npc = getNpcDef(npcId);
    if (!npc || !npc.ambientBarks) return '';
    const pool = (postBoss && Array.isArray(npc.ambientBarks.postBoss) && npc.ambientBarks.postBoss.length > 0)
      ? npc.ambientBarks.postBoss
      : (npc.ambientBarks.preBoss || []);
    if (!pool.length) return '';
    const idx = (typeof seedIdx === 'number')
      ? (Math.abs(Math.floor(seedIdx)) % pool.length)
      : Math.floor(Math.random() * pool.length);
    return pool[idx];
  }

  function getLorePropDef(propId) {
    return LORE_PROPS.find(p => p.id === propId) || null;
  }

  global.STORY_CH1 = {
    chapterId: 1,
    chapterTitle: 'Chương I — Vết Nứt Dưới Cánh Rừng Mục',
    questSteps: QUEST_STEPS,
    scenes: SCENES,
    npcs: NPCS,
    loreProps: LORE_PROPS,
    getStepDef,
    getScene,
    getNpcDef,
    getNpcsByZone,
    getNpcStageKey,
    getNpcDialogue,
    getAmbientBark,
    getLorePropDef
  };
})(typeof window !== 'undefined' ? window : globalThis);
