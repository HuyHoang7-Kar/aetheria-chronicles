/* ============================================================================
   SKILL EVOLUTION TREE SYSTEM — 20-LEVEL ACTIVE SKILLS (Q / E / R) + BASIC + DASH
   - Active Skills (Q, E, R): Lv.1 -> Lv.20 (maxLevel = 20)
     * +3.5% Damage/Effect per level (1.00x -> 1.665x at Lv.20), CD reduction at 5 / 10 / 15 / 20
     * Branch 1 (A/B) unlocks at Lv.5; Branch 2 (Mastery Evolution) unlocks at Lv.13; Awakening at Lv.20
     * Cost: Potential Points (Lv.1-10: 1 SP, Lv.11-15: 2 SP, Lv.16-20: 3 SP) + Progressive Gold
     * 5 Mandatory Mini-Boss Breakthrough Milestones: Lv.5 (2x Tier 1), Lv.10 (3x Tier 2),
       Lv.13 (4x Tier 3), Lv.15 (5x Tier 4), Lv.19 (6x Tier 5)
   - BASIC (0..5) & SPACE Dash (0..3) preserved cleanly
   ============================================================================ */
const SkillTreeSys = (() => {
  const SLOTS = ['BASIC', 'Q', 'E', 'R', 'DASH'];
  const ACTIVE_SLOTS = ['Q', 'E', 'R'];
  const ACTIVE_SKILL_MIN_LV = 1;
  const ACTIVE_SKILL_MAX_LV = 20;
  const SKILL_CD_MILESTONES = [5, 10, 15, 20];
  const SKILL_BREAKTHROUGH_LEVELS = [5, 10, 13, 15, 19];

  // 5 Mốc đột phá bắt buộc tiêu hao Hạch Tinh Mini-Boss (4->5, 9->10, 12->13, 14->15, 18->19)
  const SKILL_BREAKTHROUGH_MILESTONES = {
    5:  { level: 5,  tier: 1, matId: 'miniboss_mat_1', count: 2 },
    10: { level: 10, tier: 2, matId: 'miniboss_mat_2', count: 3 },
    13: { level: 13, tier: 3, matId: 'miniboss_mat_3', count: 4 },
    15: { level: 15, tier: 4, matId: 'miniboss_mat_4', count: 5 },
    19: { level: 19, tier: 5, matId: 'miniboss_mat_5', count: 6 }
  };

  // Nhánh 2 mở tại Lv.13 cho toàn bộ kỹ năng chủ động Q / E / R
  const BRANCH2_DEFS = {
    A: {
      tag: 'A',
      name: 'Đại Sư Tinh Thông',
      desc: 'Khuếch đại +18% hiệu lực đặc trưng của Nhánh 1 & cộng thêm +5% sát thương kỹ năng.'
    },
    B: {
      tag: 'B',
      name: 'Dòng Chảy Cổ Ngữ',
      desc: 'Tăng +12% hiệu lực đặc trưng Nhánh 1, giảm thêm -6% hồi chiêu & tăng +15% tầm đánh / bán kính.'
    }
  };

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
      desc: 'Để lại vệt lửa/băng (Làm Chậm 35%)/độc/hư không theo hệ tướng gây sát thương & làm chậm 35% quái chạy qua.'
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
        branchA: { name: 'Liên Trảm', desc: 'Bắn 2 sóng kiếm chữ V càn quét rộng phía trước (2×185% ATK).' },
        branchB: { name: 'Kiếm Xuyên Phá', desc: 'Sóng kiếm to hơn (R=46) gây 225% ATK, đẩy lùi mạnh và giảm 35% giáp quái.' },
        lv5Desc: 'Thức Tỉnh: Sóng kiếm phát nổ hậu chấn thánh quang khi chạm mục tiêu.'
      },
      E: {
        name: 'Khiên Thánh Bảo Hộ',
        branchA: { name: 'Phản Sát Thương', desc: 'Khiên vỡ hoặc hết hạn tự nổ sóng thánh gây sát thương lớn quanh người.' },
        branchB: { name: 'Hào Quang Hộ Vệ', desc: 'Chia sẻ 60% giáp ảo (nhân cấp nhánh) cho toàn bộ đồng đội Co-op xung quanh.' },
        lv5Desc: 'Thức Tỉnh: Trong lúc còn Khiên Thánh, tăng +25% Công (ATK).'
      },
      R: {
        name: 'Thiên Phạt Kiếm Trận',
        branchA: { name: 'Thánh Kiếm Hủy Diệt', desc: 'Gộp thành 1 Cự Kiếm khổng lồ gây 380% ATK (nhân cấp nhánh) + thiêu cháy mặt đất.' },
        branchB: { name: 'Thánh Vực Đồng Minh', desc: 'Tạo Thánh Vực gây 55% ATK/đợt, hồi 2.0% Max HP/đợt và +35% tốc đánh cho cả đội.' },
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
        branchA: { name: 'Bão Tiêu', desc: 'Tăng từ 5 lên 7 phi tiêu (62% ATK mỗi tiêu) phủ kín góc quạt rộng.' },
        branchB: { name: 'Tiêu Truy Đuổi', desc: 'Phi tiêu tự bẻ hướng quay ngược lại (boomerang) đánh trúng lần 2 gây 65% ST.' },
        lv5Desc: 'Thức Tỉnh: Toàn bộ phi tiêu gây Xuất Huyết nặng khi chí mạng.'
      },
      E: {
        name: 'Ảnh Bộ Tàng Hình',
        branchA: { name: 'Nhất Kích Đoạt Mệnh', desc: 'Đòn đầu sau tàng hình chắc chắn Chí Mạng 145%, hạ quái trong 3.0s sau khi dùng chiêu hồi ngay chiêu E!' },
        branchB: { name: 'Vũ Điệu Phân Thân', desc: 'Để lại 2 bóng đen ném phi tiêu theo hướng đánh trong 5s.' },
        lv5Desc: 'Thức Tỉnh: Tăng 45% tốc chạy & bất tử hoàn toàn 1.2s sau khi lướt.'
      },
      R: {
        name: 'Phân Thân Bóng Đêm',
        branchA: { name: 'Tam Ảnh Tuyệt Sát', desc: 'Tăng số phân thân lên 3 bóng và kéo dài thêm +3 giây tồn tại (11s).' },
        branchB: { name: 'Bóng Tối Bạo Phát', desc: 'Khi phân thân hết giờ hoặc bị đánh vỡ sẽ phát nổ bóng tối 135% ATK diện rộng gây Xuất Huyết!' },
        lv5Desc: 'Thức Tỉnh: Phân thân gây +20% sát thương & mỗi đòn mô phỏng thứ 3 nổ tung nhát chém bóng tối.'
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
        branchA: { name: 'Phân Tách Sao', desc: 'Chạm mục tiêu vỡ ra 3 cầu sao nhỏ tiếp tục tìm địch (50% ATK × cấp kỹ năng).' },
        branchB: { name: 'Sao Chổi Nặng', desc: 'Tốc độ chậm hơn nhưng bán kính nổ gấp đôi (245px), gây 245% ATK + Choáng (0.85s / Boss 0.30s).' },
        lv5Desc: 'Thức Tỉnh: Để lại vùng lửa tinh tú đốt cháy mặt đất 2.5s.'
      },
      E: {
        name: 'Vòng Xoáy Không Gian',
        branchA: { name: 'Lỗ Đen Hút Chặt', desc: 'Tăng mạnh lực hút và giữ chân quái lâu thêm 1.5s.' },
        branchB: { name: 'Cộng Hưởng Phép', desc: 'Đứng gần vòng xoáy giảm 40% hồi chiêu cho Q và đánh thường.' },
        lv5Desc: 'Thức Tỉnh: Vòng xoáy phát nổ bùng phát 200% ATK khi hết thời gian.'
      },
      R: {
        name: 'Mưa Thiên Thạch',
        branchA: { name: 'Đại Thiên Thạch', desc: 'Thả 1 thiên thạch khổng lồ gây 460% ATK (nhân cấp nhánh) & choáng diện rộng.' },
        branchB: { name: 'Mưa Sao Băng', desc: 'Thả liên tục 9 thiên thạch nhỏ (62% ATK mỗi viên, tổng 558%) phủ rộng chiến trường.' },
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
        branchA: { name: 'Tiễn Sấm Gió', desc: 'Bắn nhanh hơn + tia gió lan sang 3 quái lân cận gây 40% sát thương.' },
        branchB: { name: 'Bắn Tỉa Cực Đại', desc: 'Càng xa mục tiêu sát thương càng tăng tối đa +55%.' },
        lv5Desc: 'Thức Tỉnh: Xuyên phá 100% giáp và gây Choáng (0.85s / Boss 0.30s).'
      },
      E: {
        name: 'Hoa Cỏ Trói Buộc',
        branchA: { name: 'Hoa Độc', desc: 'Thảm hoa cỏ tỏa độc tố gây 38% ATK/đợt lên mọi quái bị trói bên trong.' },
        branchB: { name: 'Rừng Rậm Lan Tỏa', desc: 'Tăng bán kính vùng hoa cỏ +40% (210px) và tăng +35% tốc chạy cho Sylvan khi đứng gần vùng hoa.' },
        lv5Desc: 'Thức Tỉnh: Khi thảm hoa tàn sẽ bung đợt cánh hoa thứ hai làm mới Trói Chân 1s & gây sát thương diện rộng.'
      },
      R: {
        name: 'Bão Mưa Tên',
        branchA: { name: 'Mưa Tên Bám Đuổi', desc: 'Vùng mưa tên tự di chuyển đuổi theo Boss / quái gần nhất.' },
        branchB: { name: 'Mưa Tên Cấm Chế', desc: 'Đóng đinh giảm 45% tốc chạy quái & tăng 25% ST nhận vào từ cả đội.' },
        lv5Desc: 'Thức Tỉnh: Khi kết thúc mưa tên tung đợt nổ cuối 150% ATK diện rộng.'
      }
    },

    morwen: {
      element: 'poison',
      color: '#84cc16',
      BASIC: {
        name: 'Sách Tử Linh',
        icon: '📖',
        branchA: { name: 'Độc Tố Ăn Mòn', desc: 'Đòn đánh thường từ Sách Tử Linh gây Độc nặng hơn & lan sang quái bên cạnh.' },
        branchB: { name: 'Chỉ Huy Vong Linh', desc: 'Đánh trúng tăng +25% tốc đánh cho mọi Đệ Xương đang triệu hồi.' },
        lv5Desc: 'Thức Tỉnh: Mỗi đòn thứ 3 phóng 3 đầu lâu tự đuổi và nổ sương độc 65px.'
      },
      Q: {
        name: 'Linh Hồn Đeo Bám',
        branchA: { name: 'Bầy Hồn Ma', desc: 'Tăng từ 3 lên 5 đầu lâu ma tự tìm mục tiêu (65% ATK mỗi đầu lâu).' },
        branchB: { name: 'Hồn Hút Máu', desc: 'Mỗi đầu lâu trúng đích hồi 1.5% HP cho Morwen và 4% HP cho Đệ Xương.' },
        lv5Desc: 'Thức Tỉnh: Đầu lâu nổ để lại đám mây độc tố rỉa máu 3s.'
      },
      E: {
        name: 'Huyết Ấn Tử Linh',
        branchA: { name: 'Huyết Mạch Bất Tử', desc: 'Tăng lượng hồi máu lên 16% Max HP & giảm 25% sát thương nhận vào cho Morwen và toàn bộ Đệ Xương (7s).' },
        branchB: { name: 'Cuồng Nộ Tử Khí', desc: 'Đẩy buff lên +32% Sát Thương, +40% Tốc Đánh và đòn đánh Đệ Xương nổ lan sóng độc!' },
        lv5Desc: 'Thức Tỉnh: Mỗi 1.5s trong hiệu lực, Morwen và từng Đệ Xương phát ra sóng tử khí gây Độc xung quanh.'
      },
      R: {
        name: 'Triệu Hồi Đội Quân Xương',
        branchA: { name: 'Quân Đoàn Tử Linh', desc: 'Gọi tối đa 5 Chiến Binh Xương tinh nhuệ (62% ATK, kèm 2 Xương Cung Thủ bắn xa hỗ trợ!).' },
        branchB: { name: 'Golem Xương Cảm Tử', desc: 'Gọi 2 Cự Nhân Xương (88% ATK) trâu bò, khi vỡ phát nổ vũng độc trừ 35% giáp Boss.' },
        lv5Desc: 'Thức Tỉnh: Toàn bộ Đệ Xương triệu hồi mang hào quang tử khí Cuồng Nộ ngay 6s đầu & tăng +25% chỉ số.'
      }
    },

    ragnar: {
      element: 'fire',
      color: '#f97316',
      BASIC: {
        name: 'Cuồng Chiến Phủ',
        icon: '🪓',
        branchA: { name: 'Huyết Cuồng Trảm', desc: 'Tăng +3% Hút Máu cơ bản (+4% ở Lv.4) & tốc độ vung rìu khi dưới 60% HP.' },
        branchB: { name: 'Sức Mạnh Địa Chấn', desc: 'Mỗi đòn thứ 3 giáng rìu nổ chấn động 105% ATK gây Chảy Máu diện rộng.' },
        lv5Desc: 'Thức Tỉnh: Khi HP < 40%, sát thương cơ bản tăng thêm +22%.'
      },
      Q: {
        name: 'Chém Cuồng Nộ',
        branchA: { name: 'Chém Đôi', desc: 'Chém liên tiếp 2 nhát trái-phải cực nhanh (2×115% ATK).' },
        branchB: { name: 'Nứt Địa', desc: 'Tạo khe dung nham 135% ATK hất tung & làm choáng quái (0.85s / Boss 0.30s).' },
        lv5Desc: 'Thức Tỉnh: Bùng nổ dung nham 135% ATK dọc theo đường chém.'
      },
      E: {
        name: 'Chiến Hống Tạo Giáp',
        branchA: { name: 'Giáp Huyết Chiến', desc: 'Tăng độ dày Giáp Ảo lên 30% Max HP (5s) & giải ngay các hiệu ứng Làm Chậm/Trói Chân.' },
        branchB: { name: 'Giáp Gai Phản Đòn', desc: 'Khi còn Giáp Ảo, kẻ địch đánh trúng Ragnar bị phản đòn sóng lửa (115% ATK + Chảy Máu) & giảm 20% ST lên đồng đội.' },
        lv5Desc: 'Thức Tỉnh: Khi Giáp Ảo vỡ hoặc hết giờ sẽ nổ sóng âm làm choáng quái xung quanh (0.85s / Boss 0.30s).'
      },
      R: {
        name: 'Rung Chấn Địa Ngục',
        branchA: { name: 'Đại Địa Nứt Toác', desc: 'Mở rộng bán kính rung chấn +28% và tung thêm đợt thứ 4 (4×80% ATK)!' },
        branchB: { name: 'Áp Chế Phá Giáp', desc: 'Quái trúng rung chấn bị Vỡ Giáp (-35% DEF trong 5s) và chịu thêm +20% sát thương từ cả đội.' },
        lv5Desc: 'Thức Tỉnh: Để lại các khe nứt nham thạch cháy rực khắp vùng rung chấn đốt & làm chậm quái trong 4s.'
      }
    },

    freya: {
      element: 'frost',
      color: '#38bdf8',
      BASIC: {
        name: 'Trượng Băng Tinh',
        icon: '❄️',
        branchA: { name: 'Sương Giá Lan Tỏa', desc: 'Đòn đánh phát nổ vùng lạnh nhỏ làm chậm mọi quái gần đích.' },
        branchB: { name: 'Phá Băng Chí Mạng', desc: 'Tăng +25% ST Chí Mạng lên mục tiêu đang bị Làm Chậm/Đóng Băng.' },
        lv5Desc: 'Thức Tỉnh: Đòn thứ 4 nổ sương băng 75px gây thêm 45% ATK và làm mới Làm Chậm.'
      },
      Q: {
        name: 'Thương Băng',
        branchA: { name: 'Liên Hoàn 5 Thương', desc: 'Bắn 5 thương băng hình quạt xuyên thấu (68% ATK mỗi thương, từ thương 2 còn 55% ST).' },
        branchB: { name: 'Thương Vỡ Băng', desc: 'Trúng mục tiêu đang Đóng Băng lập tức nổ băng diện rộng.' },
        lv5Desc: 'Thức Tỉnh: Thương băng xuyên vô hạn, Làm Chậm & gây +20% ST lên địch đang Làm Chậm/Đóng Băng.'
      },
      E: {
        name: 'Kỷ Băng Hà',
        branchA: { name: 'Vĩnh Băng', desc: 'Tăng tối đa thời gian Đóng Băng lên 1.5s quái thường / 0.5s Boss (tuân thủ miễn nhiễm CC).' },
        branchB: { name: 'Giáp Pha Lê', desc: 'Tạo lớp băng hộ thể chia sẻ 50% Khiên cho đồng đội Co-op xung quanh; quái đánh trúng bị Đóng Băng.' },
        lv5Desc: 'Thức Tỉnh: Kích hoạt xung băng đóng băng thứ cấp sau 1.2s.'
      },
      R: {
        name: 'Bão Tuyết Tận Thế',
        branchA: { name: 'Mưa Mảnh Băng', desc: 'Tăng sát thương bão tuyết lên 8×62% ATK (496%) dồn lực mạnh vào tâm.' },
        branchB: { name: 'Vùng Băng Tuyệt Đối', desc: 'Mở rộng gấp rưỡi, làm chậm đạn quái bay vào bên trong 40%.' },
        lv5Desc: 'Thức Tỉnh: Cú nổ băng kết thúc bão tuyết gây 190% ATK.'
      }
    },

    nova: {
      element: 'tech',
      color: '#facc15',
      BASIC: {
        name: 'Hỏa Lực Cơ Khí',
        icon: '🔫',
        branchA: { name: 'Nạp Năng Lượng', desc: 'Mỗi phát bắn giảm thêm 0.25s hồi chiêu Q & E.' },
        branchB: { name: 'Đạn Năng Lượng Nặng', desc: 'Đạn phát nổ diện nhỏ & gây Thiêu Đốt điện từ.' },
        lv5Desc: 'Thức Tỉnh: Bắn chùm tia laser kép mỗi phát thứ 3.'
      },
      Q: {
        name: 'Tên Lửa Tầm Nhiệt',
        branchA: { name: 'Loạt 5 Tên Lửa Nhỏ', desc: 'Phóng 5 tên lửa nhỏ (70% ATK mỗi quả) phủ kín diện rộng.' },
        branchB: { name: 'Tên Lửa EMP', desc: 'Làm choáng và phá giáp/khiên của quái Tinh Anh & Boss.' },
        lv5Desc: 'Thức Tỉnh: Sóng xung kích EMP lan rộng +50% bán kính.'
      },
      E: {
        name: 'Tháp Pháo Laser',
        branchA: { name: 'Pháo Đài Điện Từ', desc: 'Đặt tối đa 3 tháp, nối tia sét (45% ATK mỗi 0.45s) làm Chậm mọi quái chạy qua giữa 2 tháp!' },
        branchB: { name: 'Drone Hộ Vệ', desc: 'Biến thành 2 Drone (55% ATK × cấp kỹ năng) bay theo sau Nova tự bắn xuyên 35% giáp.' },
        lv5Desc: 'Thức Tỉnh: Tháp pháo & Drone bắn tia laser quá tải nhanh hơn (0.45s/phát).'
      },
      R: {
        name: 'Cộng Hưởng Pháo Laser',
        branchA: { name: 'Siêu Quang Xung Kích', desc: 'Tia Mega Laser rộng gấp 1.5 lần & để lại vệt cháy điện trên sàn thiêu đốt quái suốt 3s!' },
        branchB: { name: 'Khóa Đích Đồng Bộ', desc: 'Tia Mega Laser tự khóa xoay nhẹ theo mục tiêu gần nhất và làm mới đầy thời gian tồn tại của toàn bộ Tháp Pháo!' },
        lv5Desc: 'Thức Tỉnh: Tự đặt nhanh 1 Tháp Pháo Ảo nếu trên sân chưa có tháp, nâng Mega Laser lên 44% ATK/đợt.'
      }
    },

    vlad: {
      element: 'blood',
      color: '#f43f5e',
      BASIC: {
        name: 'Sách Huyết Tộc',
        icon: '📖',
        branchA: { name: 'Huyết Mạch Tinh Khiết', desc: '+1.0% Hút Máu cơ bản (tối đa đầy Max HP, không tạo giáp thừa) & +12% tốc đánh.' },
        branchB: { name: 'Huyết Nguyệt Cổ Thư', desc: 'Tăng tầm phép +25% & gây Xuất Huyết sâu hơn.' },
        lv5Desc: 'Thức Tỉnh: Mỗi đòn thứ 3 phóng sóng máu xuyên thấu (hồi theo chỉ số Hút Máu).'
      },
      Q: {
        name: 'Đàn Dơi',
        branchA: { name: 'Bầy 6 Dơi Huyết', desc: 'Phóng 6 dơi truy đuổi (62% ATK mỗi dơi), hồi 0.8% sát thương gây ra.' },
        branchB: { name: 'Dơi Nổ Huyết', desc: 'Chạm đích nổ lan dấu ấn Huyết Nguyệt tăng +20% sát thương nhận vào lên mục tiêu.' },
        lv5Desc: 'Thức Tỉnh: Dơi bay xuyên thêm mục tiêu trước khi nổ.'
      },
      E: {
        name: 'Khát Máu Quý Tộc',
        branchA: { name: 'Huyết Tốc Cuồng Nộ', desc: 'Tăng Tốc Chạy lên +35% và thêm +25% Tốc Đánh suốt 6 giây hiệu lực (không gây ST trực tiếp).' },
        branchB: { name: 'Khát Máu Sâu Thẳm', desc: 'Cộng thêm +2.0% Hút Máu (tổng +6.0%..8.0% từ E) & kéo dài thời gian thêm +2 giây (8s).' },
        lv5Desc: 'Thức Tỉnh: Trong lúc kích hoạt, mỗi đòn đánh giảm 0.4s hồi chiêu Q và gây Chảy Máu sâu.'
      },
      R: {
        name: 'Huyết Vực Triệu Dơi',
        branchA: { name: 'Đàn Dơi Ác Mộng', desc: 'Tăng nhịp cắn của đàn dơi (13×42% ATK) & phá 35% giáp quái trong Huyết Vực.' },
        branchB: { name: 'Huyết Vực Vĩnh Cửu', desc: 'Mở rộng bán kính Huyết Vực +25% (300px), kéo dài 6s (12×42% ATK) & làm chậm kẻ địch bên trong.' },
        lv5Desc: 'Thức Tỉnh: Khi Huyết Vực kết thúc, phóng 6 dơi huyết 85% ATK truy đuổi (hồi 0.8% ST gây ra).'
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
        name: 'Hỏa Long Tức',
        branchA: { name: 'Liệt Hỏa Diện Rộng', desc: 'Mở rộng góc phun lửa lên 95° và tầm phun xa tới 300px thiêu rụi cả đàn quái.' },
        branchB: { name: 'Hỏa Tức Xuyên Giáp', desc: 'Ngọn lửa xanh-vàng tăng sát thương lên 5×60% ATK và gây Vỡ Giáp (-35% DEF) mục tiêu.' },
        lv5Desc: 'Thức Tỉnh: Kết thúc luồng khè lửa bằng cú nổ chấn động 125% ATK ở đầu nón lửa.'
      },
      E: {
        name: 'Long Hồn Bộc Phát',
        branchA: { name: 'Long Uy Bất Tận', desc: 'Tăng buff Sát Thương lên +30% ATK & cộng ngay +2 tầng Long Khí khi kích hoạt!' },
        branchB: { name: 'Thân Pháp Hỏa Long', desc: 'Cộng thêm +25% Tốc Đánh, +20% Tốc Chạy và mỗi 2 đòn đánh phóng thêm sóng lửa!' },
        lv5Desc: 'Thức Tỉnh: Đánh quái đang bị Thiêu Đốt trong lúc buff hồi 0.8% Max HP (CD 0.8s) & giảm 0.3s hồi chiêu Q.'
      },
      R: {
        name: 'Long Mẫu Giáng Thế',
        branchA: { name: 'Hỏa Hải Vô Tận', desc: 'Mở rộng làn bay lên 300px và để lại biển lửa đốt cháy mặt đất suốt 3.5 giây!' },
        branchB: { name: 'Long Mẫu Hộ Thể', desc: 'Tăng hồi máu cho Ryujin lên 20% Max HP (hồi 20% cho đồng đội Co-op trên làn) & tâm làn đạt 1.50x ST (405% ATK)!' },
        lv5Desc: 'Thức Tỉnh: Long Mẫu giáng thế lập tức đầy 5 tầng Long Khí & làm choáng kẻ địch ở trục tâm làn bay!'
      }
    },

    vance: {
      element: 'tech',
      color: '#d97706',
      BASIC: {
        name: 'Xạ Thủ Súng Bạc',
        icon: '🎯',
        branchA: { name: 'Nạp Đạn Siêu Tốc', desc: '+18% tốc độ bắn & tốc độ bay viên đạn.' },
        branchB: { name: 'Đạn Bạc Chí Mạng', desc: 'Viên Thứ 4 tăng thêm hệ số sát thương chí mạng lên 1.20x.' },
        lv5Desc: 'Thức Tỉnh: Viên Thứ 4 nổ lan sóng bạc xung quanh mục tiêu.'
      },
      Q: {
        name: 'Loạt Đạn Bạc',
        branchA: { name: 'Bắn Đôi', desc: 'Xả quạt 7 viên đạn bạc (65% ATK mỗi viên; từ viên 2 cùng mục tiêu còn 50% ST).' },
        branchB: { name: 'Đạn Xuyên Giáp', desc: 'Mọi viên đạn xuyên thẳng qua toàn bộ hàng quái & gây Vỡ Giáp.' },
        lv5Desc: 'Thức Tỉnh: Mỗi phát trúng tích 1 nhịp hướng tới Viên Thứ 4.'
      },
      E: {
        name: 'Lộn Nhào & Bom',
        branchA: { name: 'Mưa 3 Quả Bom Chùm', desc: 'Rải 3 quả bom chùm (3×95% ATK) dọc đường rút lui.' },
        branchB: { name: 'Nạp Đạn Tức Thì', desc: 'Lộn nhào lập tức kích hoạt viên đạn tiếp theo là Viên Thứ 4 Chí Mạng Vàng!' },
        lv5Desc: 'Thức Tỉnh: Bom để lại khói choáng (0.85s quái / 0.30s Boss) cho quái truy đuổi.'
      },
      R: {
        name: 'Bão Đạn Khai Hỏa',
        branchA: { name: 'Khóa Đích Tập Trung', desc: 'Khóa Boss gần nhất, mỗi viên trúng liên tiếp cùng mục tiêu tăng +6% ST (tối đa +48%)!' },
        branchB: { name: 'Đạn Nảy Bật', desc: 'Mỗi viên đạn nảy sang tối đa 2 mục tiêu khác trong 280px với 60% ST.' },
        lv5Desc: 'Thức Tỉnh: Bắn tăng cường lên 12 viên đạn vàng (mỗi 0.18s, 48% ATK/viên, xuyên 2 mục tiêu).'
      }
    },

    nyx: {
      element: 'void',
      color: '#a855f7',
      BASIC: {
        name: 'Tinh Thể Vũ Trụ',
        icon: '🌌',
        branchA: { name: 'Thiên Hà Phân Tán', desc: 'Bắn thêm 1 cầu vũ trụ ở mỗi đòn đánh thường (4×36% ATK).' },
        branchB: { name: 'Xé Rách Thực Tại', desc: 'Xuyên thêm +10% giáp quái & làm chậm.' },
        lv5Desc: 'Thức Tỉnh: Mỗi 3 đòn tạo 1 vụ nổ hư không nhỏ tại điểm trúng.'
      },
      Q: {
        name: 'Tinh Thể Hư Không',
        branchA: { name: 'Vòng Tinh Thể', desc: 'Xoay quanh Nyx trước khi phóng, chém quái áp sát.' },
        branchB: { name: 'Pha Lê Xuyên Giáp', desc: 'Bỏ qua 25% phòng thủ mục tiêu & gây Vỡ Giáp.' },
        lv5Desc: 'Thức Tỉnh: Khi tinh thể trúng địch vẽ vệt rách hư không gây thêm 75% ATK.'
      },
      E: {
        name: 'Dịch Chuyển Không Gian',
        branchA: { name: 'Vết Nứt Đôi', desc: 'Tạo tia năng lượng nối điểm đi và điểm đến cắt ngang mọi quái ở giữa (140% ATK + Choáng).' },
        branchB: { name: 'Không Gian Bóp Méo', desc: 'Để lại vùng làm chậm & giảm -20% ATK của quái đứng bên trong trong 4s.' },
        lv5Desc: 'Thức Tỉnh: Giảm ngay 50% hồi chiêu Q khi dịch chuyển thành công.'
      },
      R: {
        name: 'Hố Đen Tận Thế',
        branchA: { name: 'Hố Đen Kép', desc: 'Mở 2 Hố Đen nhỏ cùng lúc hút quái (mỗi hố 6×26% ATK + sụp đổ 150% ATK).' },
        branchB: { name: 'Siêu Tân Tinh Sụp Đổ', desc: 'Tăng sát thương vụ nổ cuối cùng khi Hố Đen sụp đổ lên 340% ATK!' },
        lv5Desc: 'Thức Tỉnh: Giáng tia sáng hư không nổ thêm 110% ATK khi Hố Đen sụp đổ.'
      }
    }
  };

  function getHeroTree(heroId) {
    return HERO_TREES[heroId] || HERO_TREES.kael;
  }

  function isActiveSkillSlot(slot) {
    return ACTIVE_SLOTS.includes(slot);
  }

  function createEmptySkillState() {
    return {
      skillLevels: { BASIC: 0, Q: 1, E: 1, R: 1, DASH: 0 },
      skillBranches: { BASIC: null, Q: null, E: null, R: null, DASH: null },
      skillBranches2: { Q: null, E: null, R: null }
    };
  }

  function getMinLv(slot) {
    return isActiveSkillSlot(slot) ? ACTIVE_SKILL_MIN_LV : 0;
  }

  function getMaxLv(slot) {
    if (isActiveSkillSlot(slot)) return ACTIVE_SKILL_MAX_LV;
    return slot === 'DASH' ? 3 : 5;
  }

  function getBranchMilestone(slot) {
    if (isActiveSkillSlot(slot)) return 5;  // Mở Nhánh 1 tại Lv.5
    return slot === 'DASH' ? 2 : 3;
  }

  function getBranch2Milestone(slot) {
    return isActiveSkillSlot(slot) ? 13 : null; // Mở Nhánh 2 tại Lv.13
  }

  /** Potential Points (SP) cost for stepping into targetLv (Lv.1-10: 1 SP, Lv.11-15: 2 SP, Lv.16-20: 3 SP) */
  function getUpgradeSpCost(slot, targetLv) {
    if (!isActiveSkillSlot(slot)) return 1;
    const lv = Math.max(1, Math.floor(Number(targetLv) || 1));
    if (lv <= 10) return 1;
    if (lv <= 15) return 2;
    return 3;
  }

  /** Progressive Gold cost synced to tightened 33% Gold economy (Lv.2: 220g -> Lv.5: 1.18K -> Lv.10: 4.25K -> Lv.15: 8.99K -> Lv.20: 15.32K) */
  function getUpgradeGoldCost(slot, targetLv) {
    if (!isActiveSkillSlot(slot)) return 0;
    const lv = Math.max(2, Math.floor(Number(targetLv) || 2));
    return Math.round((60 * Math.pow(lv, 1.85)) / 10) * 10;
  }

  /** Mandatory Mini-Boss material breakthrough check at targetLv in [5, 10, 13, 15, 19] */
  function getBreakthroughReq(slot, targetLv) {
    if (!isActiveSkillSlot(slot)) return null;
    const req = SKILL_BREAKTHROUGH_MILESTONES[Math.floor(Number(targetLv) || 0)];
    if (!req) return null;
    const matDef = (typeof getMiniBossMaterialDef === 'function') ? getMiniBossMaterialDef(req.matId) : null;
    return { ...req, matDef };
  }

  /** Complete resource cost descriptor for upgrading slot from curLv -> curLv + 1 */
  function getUpgradeCost(slot, curLvRaw) {
    const minLv = getMinLv(slot);
    const maxLv = getMaxLv(slot);
    const curLv = Math.max(minLv, Math.min(maxLv, Math.floor(Number(curLvRaw ?? minLv) || minLv)));
    if (curLv >= maxLv) {
      return { isMax: true, curLv, nextLv: maxLv, spCost: 0, goldCost: 0, breakthrough: null, needsBranch1: false, needsBranch2: false };
    }
    const nextLv = curLv + 1;
    const spCost = getUpgradeSpCost(slot, nextLv);
    const goldCost = getUpgradeGoldCost(slot, nextLv);
    const breakthrough = getBreakthroughReq(slot, nextLv);
    return {
      isMax: false,
      curLv,
      nextLv,
      spCost,
      goldCost,
      breakthrough,
      needsBranch1: nextLv === getBranchMilestone(slot),
      needsBranch2: nextLv === getBranch2Milestone(slot)
    };
  }

  /** Compute effective multipliers for a given actor's skill slot (balanced 20-level curve for Q / E / R!) */
  function getSkillMods(heroId, skillLevels, skillBranches, slot, skillBranches2 = null) {
    const minLv = getMinLv(slot);
    const maxLv = getMaxLv(slot);
    const rawLv = (skillLevels && typeof skillLevels[slot] === 'number') ? skillLevels[slot] : minLv;
    const lv = Math.max(minLv, Math.min(maxLv, Math.floor(rawLv)));
    const branch = (skillBranches && skillBranches[slot]) || null;
    const branch2 = (skillBranches2 && skillBranches2[slot]) || (skillBranches && skillBranches[slot + '2']) || null;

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

    if (isActiveSkillSlot(slot)) {
      // Balanced 20-Level Scaling:
      // +3.5% damage/effect per level above Lv.1 (Lv.1 = 1.00x, Lv.5 = 1.14x, Lv.10 = 1.315x, Lv.15 = 1.49x, Lv.20 = 1.665x)
      // Gentle CD reduction at breakthrough milestones 5 / 10 / 15 / 20 (-4% / -8% / -12% / -18%)
      // Branch 1 unlocks at Lv.5; Branch 2 unlocks at Lv.13 (13A: 1.18 + 5% DMG; 13B: 1.12); Awakening at Lv.20
      const br2Active = lv >= 13 ? branch2 : null;
      const dmgBonus = (lv - 1) * 0.035 + (br2Active === 'A' ? 0.05 : 0);
      const cdRed = (lv >= 5 ? 0.04 : 0) + (lv >= 10 ? 0.04 : 0) + (lv >= 15 ? 0.04 : 0) + (lv >= 20 ? 0.06 : 0)
        + (br2Active === 'B' ? 0.06 : 0);
      const rangeBonus = (lv - 1) * 0.015 + (br2Active === 'B' ? 0.15 : 0);

      return {
        lv,
        maxLv: ACTIVE_SKILL_MAX_LV,
        branch: lv >= 5 ? branch : null,
        branch2: br2Active,
        dmgMult: Math.round((1 + dmgBonus) * 1000) / 1000,
        cdMult: Math.max(0.55, Math.round((1 - cdRed) * 1000) / 1000),
        rangeMult: Math.round((1 + rangeBonus) * 1000) / 1000,
        branchPower: lv >= 13 ? (br2Active === 'A' ? 1.18 : 1.12) : 1.0,
        awakened: lv >= 20
      };
    }

    // BASIC attack (Lv.0 -> Lv.5): +7%/cấp (1.00x -> 1.07x -> 1.14x -> 1.21x -> 1.28x -> 1.35x)
    const dmgBonus = lv * 0.07;
    const cdRed = (lv >= 1 ? 0.08 : 0) + (lv >= 2 ? 0.08 : 0) + (lv >= 5 ? 0.06 : 0);
    const rangeBonus = (lv >= 1 ? 0.08 : 0) + (lv >= 2 ? 0.08 : 0) + (lv >= 4 ? 0.08 : 0);

    return {
      lv,
      maxLv: 5,
      branch: lv >= 3 ? branch : null,
      branch2: null,
      dmgMult: Math.round((1 + dmgBonus) * 1000) / 1000,
      cdMult: Math.max(0.55, Math.round((1 - cdRed) * 1000) / 1000),
      rangeMult: Math.round((1 + rangeBonus) * 1000) / 1000,
      branchPower: lv >= 4 ? 1.25 : 1.0,
      awakened: lv >= 5
    };
  }

  /** Total SP invested in a single slot up to level `lv` */
  function getTotalSpSpentForLevel(slot, lvRaw) {
    const minLv = getMinLv(slot);
    const lv = Math.max(minLv, Math.min(getMaxLv(slot), Math.floor(Number(lvRaw ?? minLv) || minLv)));
    let sum = 0;
    for (let target = minLv + 1; target <= lv; target++) {
      sum += getUpgradeSpCost(slot, target);
    }
    return sum;
  }

  function getSpentPoints(skillLevels) {
    if (!skillLevels) return 0;
    let sum = 0;
    for (const sl of SLOTS) sum += getTotalSpSpentForLevel(sl, skillLevels[sl]);
    return sum;
  }

  function getSlotMeta(heroId, slot) {
    if (slot === 'DASH') return DASH_DEF;
    const tree = getHeroTree(heroId);
    const hDef = typeof getHeroDef === 'function' ? getHeroDef(heroId) : null;
    const baseSk = hDef && hDef.skills && hDef.skills[slot] ? hDef.skills[slot] : null;
    const node = tree[slot];
    const active = isActiveSkillSlot(slot);
    return {
      name: node.name,
      icon: node.icon || (baseSk ? baseSk.icon : '✨'),
      minLv: getMinLv(slot),
      maxLv: getMaxLv(slot),
      branchAt: getBranchMilestone(slot),
      branch2At: getBranch2Milestone(slot),
      lv1Desc: active
        ? 'Lv.1→20: +3.5% Sát thương/cấp (tới 166.5% ở Lv.20) • Giảm Hồi Chiêu mốc 5/10/15/20 • Nhánh 1 (Lv.5) • Nhánh 2 (Lv.13) • Thức Tỉnh (Lv.20).'
        : 'Lv.1–5: +7% Sát thương/cấp (tới 135% ở Lv.5), -8% Hồi chiêu (Lv.1–2) / -6% (Lv.5) & +8% Tầm.',
      branchA: { tag: 'A', ...node.branchA },
      branchB: { tag: 'B', ...node.branchB },
      branch2A: BRANCH2_DEFS.A,
      branch2B: BRANCH2_DEFS.B,
      lv4Desc: active ? 'Lv.13: Mở Nhánh 2 (Đại Sư Tinh Thông / Dòng Chảy Cổ Ngữ) khuếch đại Nhánh 1.' : 'Lv.4: Khuếch đại +25% hiệu lực đặc trưng của nhánh đã chọn.',
      lv5Desc: node.lv5Desc
    };
  }

  return {
    SLOTS,
    ACTIVE_SLOTS,
    ACTIVE_SKILL_MIN_LV,
    ACTIVE_SKILL_MAX_LV,
    SKILL_CD_MILESTONES,
    SKILL_BREAKTHROUGH_LEVELS,
    SKILL_BREAKTHROUGH_MILESTONES,
    BRANCH2_DEFS,
    DASH_DEF,
    HERO_TREES,
    isActiveSkillSlot,
    getHeroTree,
    createEmptySkillState,
    getMinLv,
    getMaxLv,
    getBranchMilestone,
    getBranch2Milestone,
    getUpgradeSpCost,
    getUpgradeGoldCost,
    getBreakthroughReq,
    getUpgradeCost,
    getSkillMods,
    getTotalSpSpentForLevel,
    getSpentPoints,
    getSlotMeta
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SkillTreeSys;
}
