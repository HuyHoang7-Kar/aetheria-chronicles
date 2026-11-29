/* ============================================================================
   SKILL EVOLUTION TREE SYSTEM — 12 HEROES x (BASIC + Q + E + R) + SPACE DASH
   - Lv.1 & Lv.2: +18% Damage/level, -8% Cooldown/level (or +8% Range/Radius)
   - Lv.3: Mandatory Evolution Branch Choice (Branch A vs Branch B)
   - Lv.4: +25% Branch Signature Effect Power
   - Lv.5: Awakening (Ultimate Capstone + Upgraded VFX)
   - SPACE Dash: Lv.1 (-15% CD), Lv.2 (Branch A Perfect Dodge / Branch B Elemental Trail), Lv.3 (+1 Charge)
   ============================================================================ */
const SkillTreeSys = (() => {
  const SLOTS = ['BASIC', 'Q', 'E', 'R', 'DASH'];

  const DASH_DEF = {
    name: 'Lướt Né (Space)',
    icon: '💨',
    maxLv: 3,
    branchAt: 2,
    lv1Desc: 'Giảm 15% thời gian hồi chiêu Lướt Né.',
    branchA: {
      name: 'Phản Đòn Hoàn Hảo',
      tag: 'A',
      desc: 'Lướt sát/xuyên đạn hoặc vùng nguy hiểm (0.22s) kích hoạt lóe vàng, hồi ngay 2.0s hồi chiêu cho Q/E/R!'
    },
    branchB: {
      name: 'Tàn Ảnh Nguyên Tố',
      tag: 'B',
      desc: 'Để lại vệt lửa/băng/độc/hư không theo hệ tướng gây sát thương & làm chậm 35% quái chạy qua.'
    },
    lv3Desc: 'Thức Tỉnh: Thêm +1 tích trữ lướt (cho phép lướt 2 lần liên tiếp!).'
  };

  const HERO_TREES = {
    kael: {
      element: 'holy',
      color: '#60a5fa',
      BASIC: {
        name: 'Kiếm Pháp Thánh Quang',
        icon: '⚔️',
        branchA: { name: 'Liên Hoàn Thánh Trảm', desc: 'Tăng +18% Tốc Đánh cơ bản; mỗi đòn thứ 2 phóng tia sáng tầm ngắn.' },
        branchB: { name: 'Trọng Kiếm Phá Giáp', desc: 'Đòn đánh thường gây Vỡ Giáp (-25% DEF) & hồi nhẹ Khiên Thánh.' },
        lv5Desc: 'Thức Tỉnh: Đòn thứ 3 phóng 3 sóng kiếm hình quạt cực rộng.'
      },
      Q: {
        name: 'Trảm Thánh Quang',
        branchA: { name: 'Liên Trảm', desc: 'Bắn 2 sóng kiếm chữ V càn quét rộng phía trước.' },
        branchB: { name: 'Kiếm Xuyên Phá', desc: 'Sóng kiếm to gấp đôi, đẩy lùi mạnh và giảm 25% giáp quái.' },
        lv5Desc: 'Thức Tỉnh: Sóng kiếm phát nổ hậu chấn thánh quang khi chạm mục tiêu.'
      },
      E: {
        name: 'Khiên Thánh Bảo Hộ',
        branchA: { name: 'Phản Sát Thương', desc: 'Khiên vỡ hoặc hết hạn tự nổ sóng thánh gây sát thương lớn quanh người.' },
        branchB: { name: 'Hào Quang Hộ Vệ', desc: 'Chia sẻ 60% giáp ảo cho toàn bộ đồng đội Co-op xung quanh.' },
        lv5Desc: 'Thức Tỉnh: Trong lúc còn Khiên Thánh, tăng +25% Công (ATK).'
      },
      R: {
        name: 'Thiên Phạt Kiếm Trận',
        branchA: { name: 'Thánh Kiếm Hủy Diệt', desc: 'Gộp thành 1 Cự Kiếm khổng lồ chí mạng x2.8 + thiêu cháy mặt đất 5s.' },
        branchB: { name: 'Thánh Vực Đồng Minh', desc: '5 thanh kiếm tạo kết giới hồi máu liên tục và +35% tốc đánh cho cả đội.' },
        lv5Desc: 'Thức Tỉnh: Giáng thêm sét thánh quang liên tiếp vào quái trong phạm vi.'
      }
    },

    vesper: {
      element: 'shadow',
      color: '#22d3ee',
      BASIC: {
        name: 'Ám Khí Liên Kích',
        icon: '🗡️',
        branchA: { name: 'Song Ảnh Tốc Kích', desc: '+15% tỉ lệ Chí Mạng cho đòn đánh thường & hồi nhanh nội năng.' },
        branchB: { name: 'Lưỡi Đao Độc Huyết', desc: 'Đòn đánh thường gây chồng tầng Xuất Huyết rút máu liên tục.' },
        lv5Desc: 'Thức Tỉnh: Mỗi đòn thứ 3 phóng thêm 2 phi tiêu bóng tối.'
      },
      Q: {
        name: 'Phi Tiêu Bóng Đêm',
        branchA: { name: 'Bão Tiêu', desc: 'Tăng từ 5 lên 9 phi tiêu phủ kín góc quạt rộng.' },
        branchB: { name: 'Tiêu Truy Đuổi', desc: 'Phi tiêu tự bẻ hướng quay ngược lại (boomerang) đánh trúng 2 lần.' },
        lv5Desc: 'Thức Tỉnh: Toàn bộ phi tiêu gây Xuất Huyết nặng khi chí mạng.'
      },
      E: {
        name: 'Ảnh Bộ Tàng Hình',
        branchA: { name: 'Nhất Kích Đoạt Mệnh', desc: 'Đòn đầu sau tàng hình chắc chắn Chí Mạng 250%, hạ quái hồi ngay chiêu E!' },
        branchB: { name: 'Vũ Điệu Phân Thân', desc: 'Để lại 2 bóng đen ném phi tiêu theo hướng đánh trong 5s.' },
        lv5Desc: 'Thức Tỉnh: Tăng 45% tốc chạy & bất tử hoàn toàn 1.2s sau khi lướt.'
      },
      R: {
        name: 'Mưa Kiếm Tử Thần',
        branchA: { name: 'Huyết Sát', desc: 'Gây chồng tầng Xuất Huyết rút máu cực mạnh lên Boss.' },
        branchB: { name: 'Ảnh Vũ', desc: 'Vesper bất tử suốt thời gian tung chiêu và tự lướt chém theo mục tiêu gần nhất.' },
        lv5Desc: 'Thức Tỉnh: Kích nổ ấn tử thần diện rộng khi kết thúc mưa kiếm.'
      }
    },

    lyra: {
      element: 'arcane',
      color: '#c084fc',
      BASIC: {
        name: 'Pháp Cầu Tinh Tú',
        icon: '🔮',
        branchA: { name: 'Tia Tinh Vân', desc: 'Tăng tốc độ bay & bắn thêm cầu phép nhỏ mỗi đòn thứ 2.' },
        branchB: { name: 'Nổ Cộng Hưởng', desc: 'Tăng +35% bán kính nổ AoE & hồi thêm 2 Mana mỗi phát trúng.' },
        lv5Desc: 'Thức Tỉnh: Đòn đánh thường tự động truy đuổi mục tiêu yếu nhất.'
      },
      Q: {
        name: 'Cầu Tinh Tú',
        branchA: { name: 'Phân Tách Sao', desc: 'Chạm mục tiêu vỡ ra 3 cầu sao nhỏ tiếp tục tìm địch.' },
        branchB: { name: 'Sao Chổi Nặng', desc: 'Tốc độ chậm hơn nhưng bán kính nổ gấp đôi + làm choáng 1.2s.' },
        lv5Desc: 'Thức Tỉnh: Để lại vùng lửa tinh tú đốt cháy mặt đất 2.5s.'
      },
      E: {
        name: 'Vòng Xoáy Không Gian',
        branchA: { name: 'Lỗ Đen Hút Chặt', desc: 'Tăng mạnh lực hút và giữ chân quái lâu thêm 1.5s.' },
        branchB: { name: 'Cộng Hưởng Phép', desc: 'Đứng gần vòng xoáy giảm 40% hồi chiêu cho Q và đánh thường.' },
        lv5Desc: 'Thức Tỉnh: Vòng xoáy phát nổ bùng phát khi hết thời gian.'
      },
      R: {
        name: 'Mưa Thiên Thạch',
        branchA: { name: 'Đại Thiên Thạch', desc: 'Thả 1 thiên thạch khổng lồ sát thương cực đại & choáng diện rộng.' },
        branchB: { name: 'Mưa Sao Băng', desc: 'Thả liên tục 12 thiên thạch nhỏ phủ rộng chiến trường trong 4s.' },
        lv5Desc: 'Thức Tỉnh: Mặt đất cháy rực tinh tú gây thêm sát thương thiêu đốt.'
      }
    },

    sylvan: {
      element: 'nature',
      color: '#4ade80',
      BASIC: {
        name: 'Tiễn Thuật Rừng Xanh',
        icon: '🏹',
        branchA: { name: 'Liên Tiễn Gió', desc: '+18% tốc bắn & tăng tốc độ bay mũi tên cực đại.' },
        branchB: { name: 'Mũi Tên Xuyên Tâm', desc: 'Mỗi mũi tên xuyên thêm mục tiêu & giảm 20% tốc chạy quái.' },
        lv5Desc: 'Thức Tỉnh: Mỗi phát bắn thứ 3 phóng 3 mũi tên hình quạt.'
      },
      Q: {
        name: 'Tiễn Xuyên Phá',
        branchA: { name: 'Tiễn Sấm Gió', desc: 'Bắn nhanh gấp đôi + tia gió lan sang 3 quái lân cận.' },
        branchB: { name: 'Bắn Tỉa Cực Đại', desc: 'Càng xa mục tiêu sát thương càng tăng tối đa +120%.' },
        lv5Desc: 'Thức Tỉnh: Xuyên phá 100% giáp và chắc chắn gây choáng nhẹ.'
      },
      E: {
        name: 'Bẫy Dây Leo',
        branchA: { name: 'Bẫy Gai Độc', desc: 'Gây sát thương độc theo thời gian cực mạnh trong vùng bẫy.' },
        branchB: { name: 'Phong Bộ', desc: 'Nhảy lùi xa hơn và tăng 50% tốc đánh trong 4s.' },
        lv5Desc: 'Thức Tỉnh: Đặt 2 lớp bẫy gai liên hoàn kèm gió xoáy.'
      },
      R: {
        name: 'Bão Mưa Tên',
        branchA: { name: 'Mưa Tên Bám Đuổi', desc: 'Vùng mưa tên tự di chuyển đuổi theo Boss / quái gần nhất.' },
        branchB: { name: 'Mưa Tên Cấm Chế', desc: 'Đóng đinh giảm 60% tốc chạy quái & tăng 25% ST nhận vào từ cả đội.' },
        lv5Desc: 'Thức Tỉnh: Loạt tên ánh sáng cuối cùng dội xuống gấp đôi sát thương.'
      }
    },

    morwen: {
      element: 'poison',
      color: '#84cc16',
      BASIC: {
        name: 'Lưỡi Hái Tử Linh',
        icon: '💀',
        branchA: { name: 'Độc Tố Ăn Mòn', desc: 'Đòn đánh thường gây Độc nặng hơn & lan sang quái bên cạnh.' },
        branchB: { name: 'Chỉ Huy Vong Linh', desc: 'Đánh trúng tăng +25% tốc đánh cho mọi Đệ Xương đang triệu hồi.' },
        lv5Desc: 'Thức Tỉnh: Đòn đánh có tỉ lệ hút sinh lực hồi cho cả Đệ Xương.'
      },
      Q: {
        name: 'Linh Hồn Đeo Bám',
        branchA: { name: 'Bầy Hồn Ma', desc: 'Tăng từ 3 lên 5 đầu lâu ma tự tìm mục tiêu.' },
        branchB: { name: 'Hồn Hút Máu', desc: 'Mỗi đầu lâu nổ hồi máu cho cả Morwen lẫn Đệ Xương.' },
        lv5Desc: 'Thức Tỉnh: Đầu lâu nổ để lại đám mây độc tố rỉa máu 3s.'
      },
      E: {
        name: 'Đội Quân Xương',
        branchA: { name: 'Quân Đoàn Tử Linh', desc: 'Tối đa 6 Đệ Xương (có cả Xương Cung Thủ bắn xa hỗ trợ!).' },
        branchB: { name: 'Golem Xương Cảm Tử', desc: 'Gọi 2 Xương Khổng Lồ trâu bò, khi chết tự nổ vũng độc trừ 40% giáp Boss.' },
        lv5Desc: 'Thức Tỉnh: Đệ Xương triệu hồi ra lập tức Cuồng Nộ trong 5s đầu.'
      },
      R: {
        name: 'Vòng Tròn Tử Thần',
        branchA: { name: 'Tử Địa Vĩnh Hằng', desc: 'Mở rộng diện tích + kéo dài thêm 2.5s thời gian rút máu.' },
        branchB: { name: 'Hiến Tế Hắc Ám', desc: 'Buff toàn bộ Đệ Xương khổng lồ hóa, tăng 100% tốc đánh và sát thương.' },
        lv5Desc: 'Thức Tỉnh: Quái chết trong vòng tự động gọi thêm 1 Xương chiến đấu.'
      }
    },

    ragnar: {
      element: 'fire',
      color: '#f97316',
      BASIC: {
        name: 'Cuồng Chiến Phủ',
        icon: '🪓',
        branchA: { name: 'Huyết Cuồng Trảm', desc: 'Tăng +8% Hút Máu cơ bản & tốc độ vung rìu khi dưới 60% HP.' },
        branchB: { name: 'Sức Mạnh Địa Chấn', desc: 'Mỗi đòn thứ 3 giáng rìu nổ chấn động gây Chảy Máu diện rộng.' },
        lv5Desc: 'Thức Tỉnh: Khi HP < 40%, sát thương cơ bản tăng thêm +35%.'
      },
      Q: {
        name: 'Chém Cuồng Nộ',
        branchA: { name: 'Chém Đôi', desc: 'Chém liên tiếp 2 nhát trái-phải cực nhanh.' },
        branchB: { name: 'Nứt Địa', desc: 'Tạo đường nứt dung nham dài hất tung & làm choáng quái phía trước.' },
        lv5Desc: 'Thức Tỉnh: Bùng nổ dung nham dọc theo đường chém.'
      },
      E: {
        name: 'Chiến Hống',
        branchA: { name: 'Bất Tử Cuồng Huyết', desc: 'Trong 3.5s HP không thể tụt dưới 1!' },
        branchB: { name: 'Hống Khiêu Khích', desc: 'Giảm 30% sát thương quái gây ra cho đồng đội Co-op và hút máu +15%.' },
        lv5Desc: 'Thức Tỉnh: Tiếng gầm làm vỡ giáp toàn bộ kẻ địch trong tầm.'
      },
      R: {
        name: 'Bão Rìu Hủy Diệt',
        branchA: { name: 'Lốc Hút Địch', desc: 'Vừa xoay vừa hút mạnh quái xung quanh vào tầm rìu.' },
        branchB: { name: 'Rìu Hỏa Diệm', desc: 'Vừa xoay vừa văng các lưỡi rìu lửa bay 360° ra xung quanh.' },
        lv5Desc: 'Thức Tỉnh: Kết thúc lốc xoáy bằng cú đập rìu bùng cháy 360°.'
      }
    },

    freya: {
      element: 'frost',
      color: '#38bdf8',
      BASIC: {
        name: 'Pha Lê Vĩnh Cửu',
        icon: '❄️',
        branchA: { name: 'Sương Giá Lan Tỏa', desc: 'Đòn đánh phát nổ vùng lạnh nhỏ làm chậm mọi quái gần đích.' },
        branchB: { name: 'Phá Băng Chí Mạng', desc: 'Tăng +25% ST Chí Mạng lên mục tiêu đang bị Làm Chậm/Đóng Băng.' },
        lv5Desc: 'Thức Tỉnh: Đòn thứ 4 chắc chắn Đóng Băng mục tiêu trong 1.2s.'
      },
      Q: {
        name: 'Thương Băng',
        branchA: { name: 'Liên Hoàn 5 Thương', desc: 'Bắn 5 thương băng hình quạt xuyên thấu.' },
        branchB: { name: 'Thương Vỡ Băng', desc: 'Trúng mục tiêu đang Đóng Băng lập tức nổ băng diện rộng.' },
        lv5Desc: 'Thức Tỉnh: Thương băng xuyên vô hạn & tích 2 tầng lạnh.'
      },
      E: {
        name: 'Kỷ Băng Hà',
        branchA: { name: 'Vĩnh Băng', desc: 'Tăng thời gian Đóng Băng thêm 1.5s toàn vùng.' },
        branchB: { name: 'Giáp Pha Lê', desc: 'Tạo lớp băng hộ thể cho bản thân & đồng đội, quái chạm vào bị đóng băng ngay.' },
        lv5Desc: 'Thức Tỉnh: Kích hoạt xung băng đóng băng thứ cấp sau 1.2s.'
      },
      R: {
        name: 'Bão Tuyết Tận Thế',
        branchA: { name: 'Mưa Mảnh Băng', desc: 'Rơi gai băng lớn gây sát thương đơn mục tiêu Boss cực cao.' },
        branchB: { name: 'Vùng Băng Tuyệt Đối', desc: 'Mở rộng gấp rưỡi, làm chậm đạn quái bay vào bên trong 40%.' },
        lv5Desc: 'Thức Tỉnh: Cú nổ băng tuyệt đối kết thúc bão tuyết.'
      }
    },

    nova: {
      element: 'tech',
      color: '#facc15',
      BASIC: {
        name: 'Hỏa Lực Plasma',
        icon: '🔫',
        branchA: { name: 'Nạp Năng Lượng', desc: 'Mỗi phát bắn giảm thêm 0.25s hồi chiêu Q & E.' },
        branchB: { name: 'Đạn Plasma Nặng', desc: 'Đạn phát nổ diện nhỏ & gây Thiêu Đốt điện từ.' },
        lv5Desc: 'Thức Tỉnh: Bắn chùm tia laser kép mỗi phát thứ 3.'
      },
      Q: {
        name: 'Tên Lửa Tầm Nhiệt',
        branchA: { name: 'Loạt 6 Tên Lửa Nhỏ', desc: 'Phóng 6 tên lửa nhỏ phủ kín diện rộng.' },
        branchB: { name: 'Tên Lửa EMP', desc: 'Làm choáng và phá giáp/khiên của quái Tinh Anh & Boss.' },
        lv5Desc: 'Thức Tỉnh: Sóng xung kích EMP lan rộng +50% bán kính.'
      },
      E: {
        name: 'Tháp Pháo Laser',
        branchA: { name: 'Pháo Đài Điện Từ', desc: 'Đặt tối đa 4 tháp, nối tia sét giật mọi quái chạy qua giữa 2 tháp!' },
        branchB: { name: 'Drone Hộ Vệ', desc: 'Biến thành 2 Drone bay theo sau Nova tự bắn xuyên giáp.' },
        lv5Desc: 'Thức Tỉnh: Tháp pháo & Drone bắn tia laser quá tải gấp đôi tốc độ.'
      },
      R: {
        name: 'Pháo Quỹ Đạo',
        branchA: { name: 'Tia Quét Liên Tục', desc: 'Tia laser quét đuổi theo mục tiêu trong 3s.' },
        branchB: { name: 'Siêu Nổ Vệ Tinh', desc: '1 phát nổ siêu lớn + để lại trường từ tính giảm 30% phòng thủ Boss.' },
        lv5Desc: 'Thức Tỉnh: Giáng thêm 2 tia vệ tinh phụ xung quanh tâm nổ.'
      }
    },

    vlad: {
      element: 'blood',
      color: '#f43f5e',
      BASIC: {
        name: 'Huyết Kiếm Katana',
        icon: '🩸',
        branchA: { name: 'Hút Sinh Lực', desc: '+6% Hút Máu & chuyển phần máu dư thành Khiên Máu dày hơn.' },
        branchB: { name: 'Huyết Nguyệt Trảm', desc: 'Tăng tầm chém bán nguyệt & gây Xuất Huyết sâu hơn.' },
        lv5Desc: 'Thức Tỉnh: Mỗi nhát chém thứ 3 phóng sóng máu xuyên thấu.'
      },
      Q: {
        name: 'Đàn Dơi',
        branchA: { name: 'Bầy 7 Dơi Hút Máu', desc: 'Hồi máu và tạo Khiên Máu cực nhanh với 7 dơi truy đuổi.' },
        branchB: { name: 'Dơi Nổ Huyết', desc: 'Chạm đích nổ lan dấu ấn Huyết Nguyệt tăng 20% ST nhận vào.' },
        lv5Desc: 'Thức Tỉnh: Dơi bay xuyên thêm mục tiêu trước khi nổ.'
      },
      E: {
        name: 'Hóa Sương Mù Đỏ',
        branchA: { name: 'Sương Độc Huyết', desc: 'Đi xuyên qua quái gây sát thương lớn và hồi máu mạnh.' },
        branchB: { name: 'Lướt Đôi Huyết Ảnh', desc: 'Giảm 35% hồi chiêu và tăng tốc độ chạy 40% sau khi hiện hình.' },
        lv5Desc: 'Thức Tỉnh: Hiện hình kích nổ sóng huyết đẩy lùi xung quanh.'
      },
      R: {
        name: 'Huyết Nguyệt Thôn Phệ',
        branchA: { name: 'Huyết Trì', desc: 'Tạo hồ máu tồn tại 4s rút máu liên tục mọi kẻ địch bên trong.' },
        branchB: { name: 'Chúa Tể Bất Diệt', desc: 'Chuyển toàn bộ sát thương gây ra thành Khiên Máu dày gấp đôi cho Vlad.' },
        lv5Desc: 'Thức Tỉnh: Triệu hồi bầy dơi vây quanh rút máu liên hoàn.'
      }
    },

    ryujin: {
      element: 'fire',
      color: '#fb923c',
      BASIC: {
        name: 'Long Quyền Liên Kích',
        icon: '🐉',
        branchA: { name: 'Long Khí Bộc Phát', desc: 'Đánh trúng tích nhanh 2 tầng Long Khí & kéo dài thời gian duy trì.' },
        branchB: { name: 'Xích Long Cước', desc: 'Tầm đánh xa hơn & đòn thứ 3 hất văng nhẹ kèm Thiêu Đốt.' },
        lv5Desc: 'Thức Tỉnh: Khi đủ 5 tầng Long Khí, mọi đòn đánh bắn tia lửa nhỏ.'
      },
      Q: {
        name: 'Long Quyền',
        branchA: { name: 'Song Long Xuất Hải', desc: 'Đấm ra 2 đầu rồng lửa song song càn quét rộng.' },
        branchB: { name: 'Hỏa Long Xuyên Thấu', desc: 'Đầu rồng to gấp rưỡi, đẩy lùi và gây Thiêu Đốt chồng tầng.' },
        lv5Desc: 'Thức Tỉnh: Bùng nổ cột lửa tại vị trí va chạm mạnh nhất.'
      },
      E: {
        name: 'Phi Long Hỏa Cước',
        branchA: { name: 'Liên Hoàn Cước', desc: 'Đá trúng mục tiêu cho phép bấm E lần 2 trong 2 giây!' },
        branchB: { name: 'Chấn Động Địa Long', desc: 'Hạ cánh gây sóng choáng diện rộng quanh mục tiêu.' },
        lv5Desc: 'Thức Tỉnh: Để lại vệt đường lửa cháy rực trên lộ trình lao tới.'
      },
      R: {
        name: 'Chân Long Gầm Thét',
        branchA: { name: '5 Vòng Sóng Lửa', desc: 'Tăng từ 3 lên 5 vòng sóng chấn động liên tiếp.' },
        branchB: { name: 'Hóa Long Trạng Thái', desc: 'Nhận ngay 5 tầng Long Khí tối đa, +40% tốc đánh & mọi đòn đánh thường bắn ra sóng lửa trong 8s!' },
        lv5Desc: 'Thức Tỉnh: Sóng lửa Hóa Long gây chí mạng cháy nổ liên hoàn.'
      }
    },

    vance: {
      element: 'tech',
      color: '#d97706',
      BASIC: {
        name: 'Xạ Thủ Súng Bạc',
        icon: '🎯',
        branchA: { name: 'Nạp Đạn Siêu Tốc', desc: '+18% tốc độ bắn & tốc độ bay viên đạn.' },
        branchB: { name: 'Đạn Bạc Chí Mạng', desc: 'Viên Thứ 4 tăng thêm +45% Sát Thương Chí Mạng.' },
        lv5Desc: 'Thức Tỉnh: Viên Thứ 4 nổ lan sóng bạc xung quanh mục tiêu.'
      },
      Q: {
        name: 'Loạt Đạn Bạc',
        branchA: { name: 'Bắn Đôi', desc: 'Bắn 2 loạt đạn bạc liên tiếp không ngắt quãng.' },
        branchB: { name: 'Đạn Xuyên Giáp', desc: 'Mọi viên đạn xuyên thẳng qua toàn bộ hàng quái.' },
        lv5Desc: 'Thức Tỉnh: Mỗi phát trúng tích 1 nhịp hướng tới Viên Thứ 4.'
      },
      E: {
        name: 'Lộn Nhào & Bom',
        branchA: { name: 'Mưa 4 Quả Bom Chùm', desc: 'Rải kín 4 quả bom chùm dọc đường rút lui.' },
        branchB: { name: 'Nạp Đạn Tức Thì', desc: 'Lộn nhào lập tức kích hoạt viên đạn tiếp theo là Viên Thứ 4 Chí Mạng Vàng!' },
        lv5Desc: 'Thức Tỉnh: Bom để lại khói choáng 1.4s cho quái truy đuổi.'
      },
      R: {
        name: 'Bão Đạn Khai Hỏa',
        branchA: { name: 'Khóa Đích Tập Trung', desc: 'Toàn bộ 18 viên đạn dồn vào Boss gần nhất, tăng sát thương mỗi phát trúng liên tiếp!' },
        branchB: { name: 'Đạn Nảy Bật', desc: 'Mỗi viên đạn nảy sang 2 mục tiêu khác xung quanh.' },
        lv5Desc: 'Thức Tỉnh: Bắn tăng cường lên 24 viên đạn vàng xuyên phá.'
      }
    },

    nyx: {
      element: 'void',
      color: '#a855f7',
      BASIC: {
        name: 'Tinh Thể Vũ Trụ',
        icon: '🌌',
        branchA: { name: 'Thiên Hà Phân Tán', desc: 'Bắn thêm 1 cầu vũ trụ nhỏ ở mỗi đòn đánh thường.' },
        branchB: { name: 'Xé Rách Thực Tại', desc: 'Xuyên thêm +15% giáp quái & làm chậm 20%.' },
        lv5Desc: 'Thức Tỉnh: Mỗi 3 đòn tạo 1 vụ nổ hư không nhỏ tại điểm trúng.'
      },
      Q: {
        name: 'Tinh Thể Hư Không',
        branchA: { name: 'Vòng Tinh Thể', desc: 'Xoay quanh Nyx trước khi phóng, chém quái áp sát.' },
        branchB: { name: 'Pha Lê Xuyên Giáp', desc: 'Bỏ qua 50% phòng thủ của Boss & gây Vỡ Giáp.' },
        lv5Desc: 'Thức Tỉnh: Tinh thể để lại tia năng lượng tím cắt ngang mục tiêu.'
      },
      E: {
        name: 'Dịch Chuyển Không Gian',
        branchA: { name: 'Vết Nứt Đôi', desc: 'Tạo tia năng lượng nối điểm đi và điểm đến cắt ngang mọi quái ở giữa.' },
        branchB: { name: 'Không Gian Bóp Méo', desc: 'Để lại vùng làm chậm 50% và giảm 30% sát thương quái trong 4s.' },
        lv5Desc: 'Thức Tỉnh: Giảm ngay 50% hồi chiêu Q khi dịch chuyển thành công.'
      },
      R: {
        name: 'Hố Đen Tận Thế',
        branchA: { name: 'Hố Đen Kép', desc: 'Mở 2 Hố Đen nhỏ cùng lúc hút quái từ hai hướng.' },
        branchB: { name: 'Siêu Tân Tinh Sụp Đổ', desc: 'Tăng gấp đôi sát thương vụ nổ cuối cùng khi Hố Đen sụp đổ.' },
        lv5Desc: 'Thức Tỉnh: Giáng sét hư không liên tục vào tâm Hố Đen.'
      }
    }
  };

  function getHeroTree(heroId) {
    return HERO_TREES[heroId] || HERO_TREES.kael;
  }

  function createEmptySkillState() {
    return {
      skillLevels: { BASIC: 0, Q: 0, E: 0, R: 0, DASH: 0 },
      skillBranches: { BASIC: null, Q: null, E: null, R: null, DASH: null }
    };
  }

  function getMaxLv(slot) {
    return slot === 'DASH' ? 3 : 5;
  }

  function getBranchMilestone(slot) {
    return slot === 'DASH' ? 2 : 3;
  }

  /** Compute effective multipliers for a given actor's skill slot */
  function getSkillMods(heroId, skillLevels, skillBranches, slot) {
    const lv = Math.max(0, Math.min(getMaxLv(slot), (skillLevels && skillLevels[slot]) || 0));
    const branch = (skillBranches && skillBranches[slot]) || null;

    if (slot === 'DASH') {
      return {
        lv,
        branch: lv >= 2 ? branch : null,
        cdMult: lv >= 1 ? 0.85 : 1.0,
        maxCharges: lv >= 3 ? 2 : 1,
        perfectDodge: lv >= 2 && branch === 'A',
        elemTrail: lv >= 2 && branch === 'B',
        element: getHeroTree(heroId).element
      };
    }

    // Lv.1 & Lv.2: +18% dmg per level, -8% CD per level, +8% radius/range per level
    // Lv.4 amplifies branch effect by +25%; Lv.5 awakens ultimate capstone + extra power
    const dmgBonus = (lv >= 1 ? 0.18 : 0) + (lv >= 2 ? 0.18 : 0) + (lv >= 4 ? 0.16 : 0) + (lv >= 5 ? 0.22 : 0);
    const cdRed = (lv >= 1 ? 0.08 : 0) + (lv >= 2 ? 0.08 : 0) + (lv >= 5 ? 0.06 : 0);
    const rangeBonus = (lv >= 1 ? 0.08 : 0) + (lv >= 2 ? 0.08 : 0) + (lv >= 4 ? 0.08 : 0);

    return {
      lv,
      branch: lv >= 3 ? branch : null,
      dmgMult: 1 + dmgBonus,
      cdMult: Math.max(0.55, 1 - cdRed),
      rangeMult: 1 + rangeBonus,
      branchPower: lv >= 4 ? 1.25 : 1.0,
      awakened: lv >= 5
    };
  }

  function getSpentPoints(skillLevels) {
    if (!skillLevels) return 0;
    let sum = 0;
    for (const sl of SLOTS) sum += Math.max(0, skillLevels[sl] || 0);
    return sum;
  }

  function getSlotMeta(heroId, slot) {
    if (slot === 'DASH') return DASH_DEF;
    const tree = getHeroTree(heroId);
    const hDef = typeof getHeroDef === 'function' ? getHeroDef(heroId) : null;
    const baseSk = hDef && hDef.skills && hDef.skills[slot] ? hDef.skills[slot] : null;
    const node = tree[slot];
    return {
      name: node.name,
      icon: node.icon || (baseSk ? baseSk.icon : '✨'),
      maxLv: 5,
      branchAt: 3,
      lv1Desc: 'Lv.1–2: +18% Sát thương, -8% Hồi chiêu & +8% Tầm mỗi cấp.',
      branchA: { tag: 'A', ...node.branchA },
      branchB: { tag: 'B', ...node.branchB },
      lv4Desc: 'Lv.4: Khuếch đại +25% hiệu lực đặc trưng của nhánh đã chọn.',
      lv5Desc: node.lv5Desc
    };
  }

  return {
    SLOTS,
    DASH_DEF,
    HERO_TREES,
    getHeroTree,
    createEmptySkillState,
    getMaxLv,
    getBranchMilestone,
    getSkillMods,
    getSpentPoints,
    getSlotMeta
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SkillTreeSys;
}
