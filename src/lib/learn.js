// ============================================================================
//  Học qua chơi: bảng thuật ngữ, nhiệm vụ, huy hiệu, tiến độ (lưu trên máy)
//  Thiết kế và cơ sở nghiên cứu: docs/hoc-qua-choi.md
// ============================================================================

import { tr } from './i18n.js';

// --- Bảng thuật ngữ ----------------------------------------------------------
export const TERM_CATS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'orbit', label: 'Quỹ đạo' },
  { id: 'impact', label: 'Va chạm' },
  { id: 'defense', label: 'Phòng thủ' },
  { id: 'measure', label: 'Đo lường' },
];

export const GLOSSARY = [
  // Quỹ đạo & thiên thể
  { id: 'neo', cat: 'orbit', term: 'NEO · Thiên thể gần Trái Đất', def: 'Tiểu hành tinh hoặc sao chổi có cận điểm quỹ đạo dưới 1,3 AU, tức có lúc tiến tới gần quỹ đạo Trái Đất.', ex: 'Hơn 39.000 NEO đang được theo dõi; trang Quan sát NEO vẽ từng chấm.' },
  { id: 'pha', cat: 'orbit', term: 'PHA · Vật thể có khả năng nguy hiểm', def: 'NEO lớn hơn khoảng 140 m và có quỹ đạo tiến gần quỹ đạo Trái Đất dưới 0,05 AU (~7,5 triệu km). "Có khả năng" không có nghĩa là sắp va chạm.', ex: 'Apophis là một PHA nổi tiếng.' },
  { id: 'asteroid', cat: 'orbit', term: 'Tiểu hành tinh', def: 'Thiên thể nhỏ bằng đá hoặc kim loại quay quanh Mặt Trời, không có đuôi khí như sao chổi.', ex: 'Bennu rộng ~490 m, được tàu OSIRIS-REx lấy mẫu.' },
  { id: 'comet', cat: 'orbit', term: 'Sao chổi', def: 'Khối băng trộn bụi; khi tới gần Mặt Trời, băng thăng hoa tạo đầu sáng và đuôi dài.', ex: 'Va chạm sao chổi thường nhanh hơn (tới ~70 km/s) nhưng vật chất xốp, nhẹ.' },
  { id: 'meteor', cat: 'orbit', term: 'Sao băng · thiên thạch', def: 'Vật thể vũ trụ bay vào khí quyển và phát sáng gọi là sao băng; mảnh còn sót lại rơi xuống đất gọi là thiên thạch.', ex: 'Mỗi ngày Trái Đất hứng ~100 tấn bụi và đá từ vũ trụ.' },
  { id: 'kepler', cat: 'orbit', term: 'Định luật Kepler', def: 'Hành tinh và tiểu hành tinh chuyển động trên quỹ đạo elip, quét diện tích bằng nhau trong thời gian bằng nhau; chu kỳ² tỉ lệ bán trục lớn³.', ex: 'Vật ở 1 AU quay hết một vòng trong 1 năm, ở 4 AU mất 8 năm.' },
  { id: 'a', cat: 'orbit', term: 'Bán trục lớn (a)', def: 'Nửa đường kính dài nhất của elip quỹ đạo; cho biết "kích thước" quỹ đạo và chu kỳ.', ex: 'Trái Đất có a = 1 AU.' },
  { id: 'e', cat: 'orbit', term: 'Độ lệch tâm (e)', def: 'Độ dẹt của elip: 0 là tròn, gần 1 là rất dẹt.', ex: 'Phaethon có e ≈ 0,89 nên lao sát Mặt Trời rồi bay ra xa.' },
  { id: 'qQ', cat: 'orbit', term: 'Cận điểm · viễn điểm', def: 'Điểm gần nhất (q) và xa nhất (Q) của quỹ đạo so với Mặt Trời: q = a(1 − e), Q = a(1 + e).', ex: 'NEO là vật có q < 1,3 AU.' },
  { id: 'inc', cat: 'orbit', term: 'Độ nghiêng (i)', def: 'Góc giữa mặt phẳng quỹ đạo và mặt phẳng hoàng đạo (mặt phẳng quỹ đạo Trái Đất).', ex: 'Quỹ đạo nghiêng nhiều ít khi cắt ngang đường đi của Trái Đất.' },
  { id: 'groups', cat: 'orbit', term: 'Nhóm Atira · Aten · Apollo · Amor', def: 'Bốn nhóm NEO theo vị trí quỹ đạo so với Trái Đất: Atira nằm hẳn bên trong, Aten và Apollo cắt qua, Amor chỉ tiến lại gần.', ex: 'Phần lớn NEO thuộc nhóm Apollo.' },
  { id: 'H', cat: 'orbit', term: 'Cấp sao tuyệt đối (H)', def: 'Độ sáng chuẩn hoá của tiểu hành tinh. H càng nhỏ, vật càng sáng và thường càng lớn.', ex: 'H = 18 ứng với đường kính ~1 km nếu suất phản chiếu 14%.' },
  { id: 'albedo', cat: 'orbit', term: 'Suất phản chiếu (albedo)', def: 'Tỉ lệ ánh sáng bề mặt phản xạ lại. Vật tối (albedo thấp) phải lớn hơn mới sáng bằng vật sáng.', ex: 'Vì không biết albedo, đường kính ước tính từ H có thể sai gấp 2 lần.' },
  { id: 'approach', cat: 'orbit', term: 'Tiếp cận gần (close approach)', def: 'Lần một vật bay qua gần Trái Đất. Khoảng cách thường tính bằng LD.', ex: 'Apophis sẽ bay qua cách ~32.000 km ngày 13/4/2029.' },
  { id: 'epoch', cat: 'orbit', term: 'Epoch (thời điểm gốc)', def: 'Thời điểm mà bộ số quỹ đạo được đo. Càng xa epoch, vị trí tính theo Kepler càng lệch vì bỏ qua lực hút của các hành tinh.', ex: 'Lệch ~200 km sau 30 ngày, ~50.000 km sau 1 năm.' },
  // Đo lường
  { id: 'au', cat: 'measure', term: 'AU · Đơn vị thiên văn', def: 'Khoảng cách trung bình Trái Đất – Mặt Trời, ~149,6 triệu km.', ex: 'Ánh sáng đi 1 AU mất ~8 phút 20 giây.' },
  { id: 'ld', cat: 'measure', term: 'LD · Khoảng cách Trái Đất – Mặt Trăng', def: 'Đơn vị ~384.400 km, dùng để nói vật bay qua gần cỡ nào.', ex: '"15 LD" nghĩa là xa gấp 15 lần Mặt Trăng.' },
  { id: 'mt', cat: 'measure', term: 'Megaton TNT (Mt)', def: 'Năng lượng của 1 triệu tấn thuốc nổ TNT, 4,184×10¹⁵ J. Kiloton (kt) bằng một phần nghìn.', ex: 'Bom Hiroshima ~15 kt; Tunguska ~10–15 Mt.' },
  { id: 'psi', cat: 'measure', term: 'psi · áp suất dư', def: 'Áp suất vượt trên áp suất khí quyển do sóng xung kích gây ra; 1 psi ≈ 6,9 kPa.', ex: '1 psi làm vỡ kính, 5 psi làm sập hầu hết nhà dân, 20 psi phá huỷ bê tông cốt thép.' },
  { id: 'palermo', cat: 'measure', term: 'Thang Palermo', def: 'Thang logarit so sánh nguy cơ va chạm của một vật với nguy cơ "nền" của mọi vật cùng cỡ. Dưới −2: không đáng lo; trên 0: đáng chú ý.', ex: 'Bennu có Palermo ≈ −1,6.' },
  { id: 'torino', cat: 'measure', term: 'Thang Torino', def: 'Thang 0–10 dành cho công chúng, kết hợp xác suất và sức tàn phá. Gần như mọi vật đều ở mức 0.', ex: '2024 YR4 từng lên mức 3 rồi hạ về 0 khi có thêm quan sát.' },
  { id: 'richter', cat: 'measure', term: 'Độ lớn động đất (M)', def: 'Năng lượng của trận động đất tại nguồn, thang logarit: tăng 1 đơn vị ≈ năng lượng gấp ~32 lần.', ex: 'Va chạm chuyển ~1/10.000 năng lượng thành sóng địa chấn.' },
  { id: 'mercalli', cat: 'measure', term: 'Thang Mercalli (I–XII)', def: 'Cường độ rung cảm nhận tại một nơi cụ thể, theo mức người cảm thấy và nhà cửa hư hại. Càng xa nguồn, cấp càng thấp.', ex: 'Cấp VII: nhà kém bị hư hại đáng kể.' },
  { id: 'utc', cat: 'measure', term: 'UTC · giờ quốc tế', def: 'Giờ chuẩn dùng trong thiên văn. Giờ Việt Nam = UTC + 7.', ex: '9:00 sáng ở Hà Nội là 2:00 UTC.' },
  // Va chạm
  { id: 'airburst', cat: 'impact', term: 'Nổ trên không (airburst)', def: 'Thiên thạch vỡ vụn trong khí quyển, các mảnh giãn ra rồi giải phóng gần hết năng lượng trước khi chạm đất, nên không tạo hố.', ex: 'Tunguska 1908, Chelyabinsk 2013.' },
  { id: 'strength', cat: 'impact', term: 'Độ bền & áp suất khí động', def: 'Khi lao nhanh, không khí phía trước ép lên thiên thạch một áp suất ρv². Vượt quá độ bền vật liệu thì nó vỡ vụn.', ex: 'Thiên thạch sắt bền hơn đá nhiều lần nên dễ xuống tới mặt đất.' },
  { id: 'transient', cat: 'impact', term: 'Hố tạm thời', def: 'Cái hố hình bát được khoét ra trong vài giây đầu, trước khi thành hố sụp và lấp bớt.', ex: 'Hố cuối cùng của hố đơn giản rộng hơn hố tạm thời ~25%.' },
  { id: 'complex', cat: 'impact', term: 'Hố đơn giản · hố phức tạp', def: 'Hố nhỏ có dạng bát. Hố rộng hơn ~3,2 km trên Trái Đất sụp xuống, tạo đáy phẳng, thềm bậc và đỉnh trung tâm.', ex: 'Hố Meteor là hố đơn giản; Ries, Chicxulub là hố phức tạp.' },
  { id: 'fireball', cat: 'impact', term: 'Quả cầu lửa', def: 'Khối khí và hơi đá cực nóng bùng lên ngay khi va chạm, phát bức xạ nhiệt gây bỏng và cháy ở xa.', ex: 'Chỉ hình thành khi vận tốc chạm đất đủ lớn (> ~15 km/s) hoặc nổ trên không.' },
  { id: 'ejecta', cat: 'impact', term: 'Đất đá văng ra (ejecta)', def: 'Đá bị hất khỏi hố, bay theo quỹ đạo đường đạn rồi rơi phủ quanh hố. Lớp phủ mỏng nhanh theo 1/r³.', ex: 'Ries phủ ~9 cm đá vụn ở cách 200 km sau ~3,5 phút.' },
  { id: 'tektite', cat: 'impact', term: 'Tektite (thuỷ tinh va chạm)', def: 'Giọt đá nóng chảy văng rất xa rồi nguội thành thuỷ tinh đen.', ex: 'Tektite Úc–Á nhặt được khắp Việt Nam, ~790.000 năm tuổi.' },
  { id: 'shock', cat: 'impact', term: 'Sóng xung kích', def: 'Bức tường áp suất lan ra từ điểm va chạm với tốc độ cỡ tốc độ âm thanh, kèm gió giật rất mạnh.', ex: 'Ở 200 km, sóng xung kích của vụ Ries tới sau ~10 phút.' },
  { id: 'vandorn', cat: 'impact', term: 'Sóng thần va chạm · hiệu ứng Van Dorn', def: 'Sóng do va chạm có bước sóng ngắn hơn sóng thần động đất nên có thể vỡ ngay trên thềm lục địa, xa bờ. Vì vậy độ cao sóng khi vào bờ rất khó ước tính.', ex: 'IMPACTOR chỉ hiển thị biên độ ngoài khơi như một cận trên.' },
  { id: 'recurrence', cat: 'impact', term: 'Tần suất va chạm', def: 'Trung bình bao lâu Trái Đất hứng một va chạm cỡ đó. Vật càng lớn càng hiếm.', ex: 'Cỡ Chelyabinsk: vài chục năm một lần; cỡ Chicxulub: ~100 triệu năm.' },
  // Phòng thủ
  { id: 'dart', cat: 'defense', term: 'Va chạm động năng (DART)', def: 'Đâm một tàu vũ trụ vào tiểu hành tinh để thay đổi vận tốc của nó. NASA thử thành công với Dimorphos năm 2022.', ex: 'Chu kỳ của Dimorphos ngắn đi 33 phút.' },
  { id: 'beta', cat: 'defense', term: 'Hệ số khuếch đại động lượng (β)', def: 'Đá văng ngược ra sau khi tàu đâm vào đẩy thêm tiểu hành tinh đi. β = 1 nghĩa là không có đá văng; DART đo được β ≈ 3,6.', ex: 'β lớn giúp mỗi tàu hiệu quả hơn.' },
  { id: 'dv', cat: 'defense', term: 'Δv (thay đổi vận tốc)', def: 'Lượng vận tốc ta đẩy thêm cho tiểu hành tinh. Rất nhỏ (vài cm/s) nhưng cộng dồn theo thời gian thành độ lệch hàng nghìn km.', ex: '1 cm/s trước 10 năm ⇒ lệch ~9.500 km.' },
  { id: 'bplane', cat: 'defense', term: 'Mặt phẳng B', def: 'Mặt phẳng tưởng tượng vuông góc với hướng tiểu hành tinh bay tới Trái Đất. Điểm xuyên qua mặt phẳng này cho biết nó trượt qua hay trúng.', ex: 'Mục tiêu của Defender: đẩy điểm xuyên ra khỏi vòng tròn bắt giữ.' },
  { id: 'capture', cat: 'defense', term: 'Bán kính bắt giữ · hội tụ hấp dẫn', def: 'Lực hút Trái Đất bẻ cong đường bay, nên "bia" thực sự lớn hơn Trái Đất. Vật càng chậm, bia càng lớn.', ex: 'Với v∞ = 5 km/s, bán kính bắt giữ ~2,5 lần bán kính Trái Đất.' },
  { id: 'warning', cat: 'defense', term: 'Thời gian cảnh báo', def: 'Khoảng thời gian từ lúc phát hiện tới lúc va chạm. Đây là yếu tố quan trọng nhất của phòng thủ hành tinh.', ex: 'Có 10 năm, một cú đẩy nhẹ là đủ; có 10 ngày thì gần như vô phương.' },
  { id: 'laser', cat: 'defense', term: 'Laser bóc tách', def: 'Chiếu laser làm bốc hơi bề mặt; luồng hơi phụt ra như động cơ phản lực nhỏ, đẩy tiểu hành tinh từ từ.', ex: 'Lực rất nhỏ nhưng tác dụng liên tục trong thời gian dài.' },
  { id: 'sentry', cat: 'defense', term: 'Sentry · Scout (NASA/JPL)', def: 'Sentry tính xác suất va chạm của các NEO đã biết trong 100 năm tới; Scout đánh giá nhanh vật thể vừa phát hiện, chưa xác nhận.', ex: 'Các chip "Mối đe doạ thật" lấy từ Sentry.' },
];
const TERM_BY_ID = Object.fromEntries(GLOSSARY.map(g => [g.id, g]));
export const term = id => TERM_BY_ID[id];

// --- Tiến độ -----------------------------------------------------------------
const KEY = 'impactor.progress.v1';
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
const progress = Object.assign({ done: {}, seen: {}, predict: { n: 0, ok: 0 } }, load());
function save() { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* bộ nhớ trình duyệt bị chặn */ } }
export const getProgress = () => progress;

// --- Nhiệm vụ ----------------------------------------------------------------
// check(ev, data) trả về true khi hoàn thành; mỗi nhiệm vụ chỉ hoàn thành một lần.
export const MISSIONS = [
  { id: 'solar-apophis', page: 'solar', title: 'Tìm Apophis', goal: 'Tìm và mở thẻ của tiểu hành tinh 99942 Apophis.',
    hint: 'Gõ "Apophis" vào ô tìm kiếm hoặc bấm chip Apophis.', ev: 'select', check: d => d.name === '99942',
    why: 'Ngày 13/4/2029 Apophis (~340 m) sẽ bay qua cách bề mặt Trái Đất ~32.000 km — gần hơn cả vệ tinh địa tĩnh. Quan sát thêm đã loại trừ khả năng va chạm trong ít nhất 100 năm tới.' },
  { id: 'solar-atira', page: 'solar', title: 'Kẻ ẩn mình trong quỹ đạo', goal: 'Mở thẻ một tiểu hành tinh nhóm Atira.',
    hint: 'Lọc chỉ hiện nhóm Atira (màu tím) rồi bấm vào một chấm.', ev: 'select', check: d => d.cls === 0,
    why: 'Atira nằm hẳn bên trong quỹ đạo Trái Đất, luôn ở gần hướng Mặt Trời nên rất khó quan sát từ mặt đất — chỉ mới biết vài chục vật.' },
  { id: 'solar-approach', page: 'solar', title: 'Sắp bay sượt qua', goal: 'Bấm vào một vật trong danh sách "Sắp bay sượt qua".',
    hint: 'Danh sách nằm ở bảng bên trái, lấy từ NASA/JPL.', ev: 'approach', check: () => true,
    why: 'Mỗi tuần có vài vật bay qua trong khoảng vài LD. Phần lớn chỉ rộng vài chục mét và được phát hiện vài ngày trước đó.' },
  { id: 'solar-realtime', page: 'solar', title: 'Đồng hồ vũ trụ', goal: 'Về thời gian thực và quan sát Trái Đất: nửa sáng là nơi đang ban ngày.',
    hint: 'Bấm nút "Hôm nay" ở thanh thời gian.', ev: 'realtime', check: () => true,
    why: 'Trái Đất tự quay theo giờ sao: so với các vì sao, một vòng mất 23 giờ 56 phút; so với Mặt Trời mất đúng 24 giờ vì Trái Đất còn tiến thêm trên quỹ đạo.' },
  { id: 'impact-tunguska', page: 'impact', title: 'Tái hiện Tunguska', goal: 'Tạo một vụ nổ trên không có năng lượng 3–30 Mt.',
    hint: 'Thiên thạch đá vài chục mét, góc vừa phải. Thử đổi đường kính.', ev: 'impact', check: r => r.isAirburst && r.energyMt >= 3 && r.energyMt <= 30,
    why: 'Thiên thạch đá vỡ khi áp suất khí động ρv² vượt độ bền của nó. Các mảnh giãn ra như chiếc bánh kếp và giải phóng năng lượng trong không khí — không có hố, nhưng sóng xung kích quật đổ hàng chục triệu cây.' },
  { id: 'impact-1km', page: 'impact', title: 'Hố đúng 1 km', goal: 'Khoét một hố có đường kính 0,9–1,1 km.',
    hint: 'Đá dễ nổ trên không; thử thành phần sắt, rồi chỉnh đường kính.', ev: 'impact', check: r => r.crater && r.crater.diameter >= 900 && r.crater.diameter <= 1100,
    why: 'Đường kính hố tăng theo L^0,78·v^0,44: gấp đôi kích thước thiên thạch, hố chỉ rộng thêm ~70%. Cần vật đủ bền để xuống tới mặt đất — giống hố Meteor ở Arizona.' },
  { id: 'impact-tiny', page: 'impact', title: 'Nhỏ mà có võ', goal: 'Tạo hố bằng một thiên thạch đường kính không quá 30 m.',
    hint: 'Vật nhỏ bằng đá sẽ nổ trên không. Thứ gì đặc và bền hơn đá?', ev: 'impact', check: r => r.crater && r.input.diameter <= 30,
    why: 'Sắt–niken đặc gấp ~3 lần đá và bền gấp hàng chục lần, nên chịu được áp suất khí động và xuống tới mặt đất. Phần lớn hố nhỏ trên Trái Đất do thiên thạch sắt tạo ra.' },
  { id: 'impact-ocean', page: 'impact', title: 'Biển nuốt thiên thạch', goal: 'Cho thiên thạch rơi xuống biển mà không tạo hố ở đáy biển.',
    hint: 'Chọn một điểm giữa đại dương, độ sâu lớn, thiên thạch vài trăm mét.', ev: 'impact', check: r => !!r.water && !r.crater && !r.isAirburst,
    why: 'Nước có khối lượng riêng ~1/3 đá. Lớp nước dày vài km hãm thiên thạch như hãm phanh, nên năng lượng dồn vào việc khoét khoang nước và tạo sóng thay vì khoét đáy biển — như vụ Eltanin.' },
  { id: 'impact-far', page: 'impact', title: 'Rung từ xa', goal: 'Làm một thành phố rung cấp VII trở lên trong khi sóng xung kích tới đó yếu hơn 1 psi.',
    hint: 'Xem mục "Nếu bạn đứng ở…". Va chạm lớn tạo hố, thành phố ở cách vài trăm km.', ev: 'impact', check: (r, d) => d.farShake,
    why: 'Sóng địa chấn suy giảm chậm hơn nhiều so với sóng xung kích trong không khí, nên rung chấn là hậu quả lan xa nhất (Collins và cs. 2005).' },
  { id: 'impact-groups', page: 'impact', title: 'Nhà sử học va chạm', goal: 'Thử ít nhất một sự kiện thật trong mỗi nhóm: nổ trên không, hố trên đất liền, rơi xuống biển, hố khổng lồ.',
    hint: 'Các nhóm nằm ở mục "Sự kiện lịch sử".', ev: 'event', check: (_, d) => d.groups >= 4,
    why: 'Cùng một hiện tượng (vật thể vũ trụ va vào Trái Đất) nhưng kết cục rất khác nhau, tuỳ kích thước, vận tốc, độ bền và nơi rơi.' },
  { id: 'impact-predict', page: 'impact', title: 'Nhà tiên tri', goal: 'Dự đoán đúng cả hai câu trước khi thả, 3 lần.',
    hint: 'Bật "Dự đoán trước khi thả". Nhớ: năng lượng tăng theo lập phương đường kính.', ev: 'predict', check: (_, d) => d.perfect >= 3,
    why: 'Năng lượng E = ½mv², mà khối lượng tăng theo L³ — gấp đôi đường kính, năng lượng gấp 8. Vật nhỏ bằng đá thường nổ trên không; vật lớn hoặc bằng sắt thì chạm đất.' },
  { id: 'defense-win', page: 'defense', title: 'Người bảo vệ', goal: 'Đẩy lệch thành công một tiểu hành tinh.',
    hint: 'Phóng sớm: thời gian cảnh báo quan trọng hơn sức đẩy.', ev: 'win', check: () => true,
    why: 'Độ lệch tích luỹ ≈ Δv × thời gian. Một cú đẩy vài cm/s từ nhiều năm trước đủ đẩy điểm xuyên ra khỏi vòng tròn bắt giữ.' },
  { id: 'defense-hard', page: 'defense', title: 'Bất khả thi?', goal: 'Bảo vệ Trái Đất ở độ khó Khó.',
    hint: 'Ít tàu, ít thời gian: nhắm cho trúng và phóng ngay từ đầu.', ev: 'win', check: d => d.level === 'hard',
    why: 'Khi thời gian cảnh báo ngắn, cần Δv lớn hơn rất nhiều — đó là lý do các cơ quan vũ trụ đầu tư vào việc phát hiện sớm (NEO Surveyor).' },
];

const listeners = [];
/** Đăng ký hàm được gọi khi một nhiệm vụ hoàn thành (vd. Chó phi hành gia ăn mừng). */
export function onMissionDone(fn) { listeners.push(fn); }

/** Báo một sự kiện học tập; kiểm tra các nhiệm vụ của trang. Trả về danh sách nhiệm vụ vừa xong. */
export function report(page, ev, a = {}, b = {}) {
  const newly = [];
  for (const m of MISSIONS) {
    if (m.page !== page || m.ev !== ev || progress.done[m.id]) continue;
    let ok = false;
    try { ok = !!m.check(a, b); } catch { ok = false; }
    if (ok) { progress.done[m.id] = Date.now(); newly.push(m); }
  }
  if (newly.length) { save(); newly.forEach(m => listeners.forEach(fn => fn(m))); refreshJourney(); }
  return newly;
}

/** Ghi nhận một mục đã thử (vd. nhóm sự kiện) — trả về số mục khác nhau đã thử trong nhóm key. */
export function markSeen(key, value) {
  const set = new Set(progress.seen[key] || []);
  set.add(value); progress.seen[key] = [...set]; save();
  return set.size;
}

/** Ghi kết quả một lần dự đoán; trả về số lần đúng hoàn toàn. */
export function recordPrediction(correct, total) {
  progress.predict.n++;
  if (correct === total) progress.predict.ok++;
  save(); refreshJourney();
  return progress.predict.ok;
}

// --- Giao diện: hộp thoại Thuật ngữ & Hành trình ------------------------------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let journeyBody = null, currentPage = null;

function modal(id, title, body) {
  const m = document.createElement('div');
  m.className = 'modal'; m.id = id;
  m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', title);
  m.innerHTML = `<div class="modal-card modal-doc"><div class="modal-head"><h2>${title}</h2><button type="button" class="btn icon-btn" data-close aria-label="Đóng">✕</button></div><div class="modal-body">${body}</div></div>`;
  document.body.appendChild(m);
  return m;
}

function glossaryHtml(q = '', cat = 'all') {
  const nq = q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const list = GLOSSARY.filter(g => (cat === 'all' || g.cat === cat) && (!nq || norm(g.term + ' ' + g.def).includes(nq)));
  return list.length ? list.map(g => `<div class="gl-item" id="term-${g.id}"><div class="gl-term">${esc(g.term)}<span class="gl-cat">${TERM_CATS.find(c => c.id === g.cat).label}</span></div><p>${esc(g.def)}</p>${g.ex ? `<p class="gl-ex">Ví dụ: ${esc(g.ex)}</p>` : ''}</div>`).join('')
    : '<p class="muted">Không tìm thấy thuật ngữ nào.</p>';
}

function journeyHtml() {
  const pages = [['solar', 'Quan sát NEO'], ['impact', 'Destroyer'], ['defense', 'Defender']];
  const done = MISSIONS.filter(m => progress.done[m.id]).length;
  const p = progress.predict;
  return `<div class="jr-sum"><div><b>${done}</b> / ${MISSIONS.length}<span>nhiệm vụ</span></div><div><b>${p.n ? Math.round((p.ok / p.n) * 100) : 0}%</b><span>dự đoán đúng (${p.ok}/${p.n})</span></div></div>
    <p class="muted" style="font-size:12.5px">Không có điểm trừ — cứ thử, sai thì thử lại. Tiến độ chỉ lưu trên máy này.</p>
    ${pages.map(([id, name]) => `<div class="section"><div class="section-title">${name}</div>${MISSIONS.filter(m => m.page === id).map(m => {
      const ok = !!progress.done[m.id];
      return `<details class="jr-m ${ok ? 'ok' : ''} ${id === currentPage ? 'here' : ''}"><summary><span class="jr-ic">${ok ? '🏅' : '○'}</span><span><b>${esc(m.title)}</b><small>${esc(m.goal)}</small></span></summary>
        ${ok ? `<p><b>Vì sao?</b> ${esc(m.why)}</p>` : `<p><b>Gợi ý:</b> ${esc(m.hint)}</p>`}</details>`;
    }).join('')}</div>`).join('')}
    <div class="modal-actions"><button type="button" class="btn" id="jrReset">Làm lại từ đầu</button><button type="button" class="btn btn-primary" data-close>Đóng</button></div>`;
}

function refreshJourney() {
  if (!journeyBody) return;
  journeyBody.innerHTML = journeyHtml();
  journeyBody.querySelector('#jrReset')?.addEventListener('click', () => {
    if (!confirm(tr('Xoá toàn bộ tiến độ nhiệm vụ và dự đoán trên máy này?'))) return;
    progress.done = {}; progress.seen = {}; progress.predict = { n: 0, ok: 0 }; save(); refreshJourney();
  });
  const badge = document.getElementById('journeyCount');
  if (badge) badge.textContent = MISSIONS.filter(m => progress.done[m.id]).length;
}

const ICON_BOOK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const ICON_MEDAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="15" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 9.8 6 2h4l2 5 2-5h4l-2.5 7.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';

/** Nút trên thanh tiêu đề (chèn vào mountTopbar). */
export const topbarButtonsHtml = () => `
  <button type="button" class="hbtn" id="glossaryBtn" title="Bảng thuật ngữ">${ICON_BOOK}<span class="lbl">Thuật ngữ</span></button>
  <button type="button" class="hbtn" id="journeyBtn" title="Nhiệm vụ & huy hiệu">${ICON_MEDAL}<span class="lbl">Hành trình</span><span class="hb-count" id="journeyCount">${MISSIONS.filter(m => progress.done[m.id]).length}</span></button>`;

/** Tạo hộp thoại Thuật ngữ và Hành trình, gắn vào nút trên thanh tiêu đề. */
export function mountLearn(page, bar) {
  currentPage = page;
  const gl = modal('glossaryModal', 'Bảng thuật ngữ', `
    <div class="gl-tools"><input type="search" id="glQ" placeholder="Tìm: NEO, psi, Mercalli, Δv…" autocomplete="off">
      <div class="gl-cats">${TERM_CATS.map(c => `<button type="button" class="chip ${c.id === 'all' ? 'on' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}</div></div>
    <div class="gl-list" id="glList">${glossaryHtml()}</div>`);
  let cat = 'all';
  const q = gl.querySelector('#glQ'), list = gl.querySelector('#glList');
  const redraw = () => { list.innerHTML = glossaryHtml(q.value, cat); };
  q.addEventListener('input', redraw);
  gl.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
    cat = b.dataset.cat; gl.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x === b)); redraw();
  }));
  const jr = modal('journeyModal', 'Hành trình của bạn', '');
  journeyBody = jr.querySelector('.modal-body');
  refreshJourney();
  bar.querySelector('#glossaryBtn')?.addEventListener('click', () => openGlossary());
  bar.querySelector('#journeyBtn')?.addEventListener('click', () => { refreshJourney(); jr.classList.add('show'); });
  // bấm vào thuật ngữ có data-term (ngoài chú giải khi rê chuột) ⇒ mở bảng thuật ngữ tại mục đó
  document.addEventListener('click', e => {
    const t = e.target.closest?.('[data-term]');
    if (t && !t.closest('#glossaryModal')) openGlossary(t.dataset.term);
  });
}

/** Mở bảng thuật ngữ, cuộn tới mục id (nếu có). */
export function openGlossary(id) {
  const gl = document.getElementById('glossaryModal');
  if (!gl) return;
  if (id) { const q = gl.querySelector('#glQ'); q.value = ''; q.dispatchEvent(new Event('input')); }
  gl.classList.add('show');
  if (id) requestAnimationFrame(() => {
    const el = gl.querySelector(`#term-${CSS.escape(id)}`);
    el?.scrollIntoView({ block: 'center' }); el?.classList.add('flash'); setTimeout(() => el?.classList.remove('flash'), 1600);
  });
}
