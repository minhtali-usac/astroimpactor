# Học qua chơi trong IMPACTOR

> Soạn ngày 24/12/2026, dựa trên góp ý của người dùng ("chưa biết nhiều thuật ngữ", "muốn tìm hiểu nhiều hơn các sự kiện có sẵn") và các nghiên cứu về mô phỏng giáo dục.
> Mục tiêu: người chơi **thoải mái hơn** (không sợ sai, luôn biết bước tiếp theo), **sinh động hơn** (có mục tiêu, có phản hồi ngay), **trực quan hơn** (thấy hậu quả tại một nơi quen thuộc) và **khoa học hơn** (biết vì sao, biết giới hạn của mô hình).

## 1. Nghiên cứu nói gì

| Nguyên lý | Bằng chứng | Áp dụng vào IMPACTOR |
|---|---|---|
| **Dự đoán – Quan sát – Giải thích** (POE) | White & Gunstone (1992), *Probing Understanding*. Bắt người học cam kết với một dự đoán trước khi thấy kết quả làm lộ ra quan niệm sai và khiến kết quả "đáng nhớ" hơn. | Trước khi thả thiên thạch, hỏi nhanh: nổ trên không hay tạo hố? năng lượng cỡ bao nhiêu lần Hiroshima? Sau va chạm chấm điểm và giải thích vì sao. |
| **Thất bại có ích** (productive failure) | Kapur (2008), *Cognition and Instruction* 26(3). Để người học thử – sai với bài toán khó trước khi được giảng giải giúp hiểu sâu hơn. | Nhiệm vụ có ràng buộc (vd. "tạo hố đúng 1 km") buộc người chơi thử nhiều lần, tự khám phá quy luật L³·v². Không phạt khi sai. |
| **Giàn giáo ngầm** (implicit scaffolding) | Podolefsky, Moore & Perkins (2013), PhET. Mô phỏng tốt dẫn dắt bằng chính thiết kế giao diện (mặc định hợp lý, ít lựa chọn lúc đầu) thay vì bằng chữ. | Nhiệm vụ mở dần từ dễ đến khó; mỗi nhiệm vụ có gợi ý ẩn, chỉ mở khi người chơi cần. |
| **Hiệu ứng kiểm tra** (testing effect) | Roediger & Karpicke (2006), *Psychological Science* 17(3). Tự nhớ lại kiến thức giúp nhớ lâu hơn đọc lại. | Câu hỏi nhanh của Chó phi hành gia (đã có) + câu hỏi dự đoán trước mỗi lần thả. |
| **Tự giải thích** | Chi và cs. (1994), *Cognitive Science* 18(3). | Sau mỗi nhiệm vụ: một câu "Vì sao?" nối kết quả với công thức. |
| **Trò chơi hoá có tác dụng, nhưng vừa phải** | Sailer & Homner (2020), *Educational Psychology Review* 32: hiệu ứng nhỏ–trung bình lên kiến thức, động lực và hành vi; mạnh hơn khi có cốt truyện và hợp tác. Clark, Tanner-Smith & Killingsworth (2016), *Review of Educational Research* 86(1): trò chơi số tốt hơn dạy truyền thống khi có giàn giáo và nhiều lượt chơi. | Huy hiệu gắn với **hành động có ý nghĩa khoa học** (thử đủ 4 nhóm sự kiện, dự đoán đúng), không gắn với số lần bấm. Không có bảng xếp hạng toàn cầu gây áp lực. |
| **Thuật ngữ đúng lúc** | Người mới vấp ở từ vựng chuyên ngành (góp ý của người dùng). | **Bảng thuật ngữ** tra cứu được ở mọi trang; từ khó trong giao diện có chú giải khi rê chuột. |

## 2. Thiết kế

### 2.1 Bảng thuật ngữ (mọi trang)
- Nút **📖 Thuật ngữ** trên thanh tiêu đề. Ô tìm kiếm, lọc theo chủ đề (Quỹ đạo · Va chạm · Phòng thủ · Đo lường).
- Mỗi mục: định nghĩa một câu, ví dụ gần gũi, liên kết tới mục liên quan.
- Thuật ngữ xuất hiện trong giao diện (psi, Mercalli, LD, Palermo…) có chú giải khi rê chuột, lấy từ cùng một nguồn.

### 2.2 Dự đoán trước khi thả (Destroyer)
- Bật mặc định, tắt được. Hai câu, mỗi câu 2–4 lựa chọn, trả lời trong vài giây.
- Sau va chạm: ⭐ cho mỗi câu đúng, kèm lời giải thích nguyên nhân (độ bền so với áp suất khí động; năng lượng tỉ lệ L³·v²).
- Lưu tỉ lệ đoán đúng để người chơi thấy mình tiến bộ.

### 2.3 Nhiệm vụ (cả ba trang)
Mỗi nhiệm vụ có: mục tiêu đo được, gợi ý, và phần **"Vì sao?"** mở ra khi hoàn thành.

| Trang | Nhiệm vụ | Khái niệm học được |
|---|---|---|
| Quan sát NEO | Tìm Apophis · Mở một vật thể nhóm Atira · Về thời gian thực | NEO, nhóm quỹ đạo, chuyển động Kepler |
| Destroyer | Tái hiện Tunguska (nổ trên không 3–30 Mt) · Khoét hố đúng 1 km · Thiên thạch nhỏ nhất tạo được hố · Rơi xuống biển mà không chạm đáy · Rung chấn cấp VII ở một thành phố cách xa vùng đổ nhà | Độ bền, quy luật tỉ lệ, vai trò của nước, hậu quả theo khoảng cách |
| Defender | Bảo vệ thành công · Thắng ở độ khó Khó | Δv, thời gian cảnh báo |

### 2.4 Hành trình & huy hiệu
- Nút **🏅 Hành trình**: danh sách nhiệm vụ, huy hiệu, tỉ lệ dự đoán đúng. Lưu trên máy (localStorage), không cần đăng nhập.
- Hoàn thành → Chó phi hành gia ăn mừng và đọc phần "Vì sao?".

### 2.5 Trực quan và khoa học hơn
- **"Nếu bạn đứng ở…"**: chọn một thành phố, xem lần lượt chớp sáng → rung chấn (cấp Mercalli) → mưa đất đá → sóng xung kích, kèm thời điểm tới (Collins và cs. 2005, Eq. 41–64). ✅ đã làm.
- 17 sự kiện thật chia 4 nhóm, mỗi sự kiện kèm một "bài học". ✅ đã làm.
- Sóng thần nêu rõ là cận trên và vì sao (hiệu ứng Van Dorn). ✅ đã làm.

## 3. Đo hiệu quả (đề xuất cho CLB)
- Trước/sau buổi sinh hoạt: 5 câu hỏi khái niệm (nổ trên không, quy luật tỉ lệ, thời gian cảnh báo).
- Thống kê ẩn danh trên máy: tỉ lệ dự đoán đúng theo thời gian (có sẵn trong Hành trình).

## 4. Tài liệu
- White, R. & Gunstone, R. (1992). *Probing Understanding*. Falmer Press.
- Kapur, M. (2008). Productive failure. *Cognition and Instruction* 26(3), 379–424.
- Podolefsky, N. S., Moore, E. B. & Perkins, K. K. (2013). Implicit scaffolding in interactive simulations. arXiv:1306.6544.
- Roediger, H. L. & Karpicke, J. D. (2006). Test-enhanced learning. *Psychological Science* 17(3), 249–255.
- Chi, M. T. H. và cs. (1994). Eliciting self-explanations improves understanding. *Cognitive Science* 18(3), 439–477.
- Sailer, M. & Homner, L. (2020). The gamification of learning: a meta-analysis. *Educational Psychology Review* 32, 77–112.
- Clark, D. B., Tanner-Smith, E. E. & Killingsworth, S. S. (2016). Digital games, design, and learning. *Review of Educational Research* 86(1), 79–122.
- Collins, G. S., Melosh, H. J. & Marcus, R. A. (2005). Earth Impact Effects Program. *Meteoritics & Planetary Science* 40(6), 817–840.
