# Đề xuất công cụ & repo tham khảo cho IMPACTOR

> Bản nháp để xem qua trước khi làm. Ngày soạn: 05/12/2026.
> Mỗi mục ghi rõ: **là gì → dùng vào đâu trong IMPACTOR → công sức ước tính**.
> Các repo hackathon chưa kiểm tra kỹ giấy phép và mức độ bảo trì, nên đọc tham khảo ý tưởng, không chép mã khi chưa xem license.

---

## 1. Nguồn dữ liệu thật (ưu tiên cao)

| Công cụ | Là gì | Dùng vào đâu | Công sức |
|---|---|---|---|
| [JPL Sentry API](https://ssd-api.jpl.nasa.gov/doc/sentry.html) | Danh sách vật thể có xác suất va chạm (bảng virtual impactor) | Defender: nút **“Lấy mối đe doạ thật”**. Ví dụ `sentry.api?des=99942` (Apophis) cho đường kính, v∞, xác suất. Destroyer: thêm chip “Mối đe doạ hiện tại” | Thấp: fetch JSON, không cần key |
| [JPL SBDB Close-Approach API](https://ssd-api.jpl.nasa.gov/doc/cad.html) | Các lần tiếp cận gần Trái Đất, có lọc theo khoảng cách/ngày | Trang Quan sát NEO: dòng thời gian **“Sắp bay sượt qua”** trong 30 ngày tới, bấm vào thì camera bay tới | Thấp |
| [JPL Scout API](https://ssd-api.jpl.nasa.gov/doc/scout.html) | Vật thể mới phát hiện, chưa xác nhận | Huy hiệu “Mới phát hiện hôm nay” để tạo cảm giác tin tức đang diễn ra | Thấp |
| [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) | Lịch thiên văn chính xác | Kiểm tra lại quỹ đạo trong `orbit.js` (đối chiếu sai số) | Trung bình |

> Lưu ý: các API JPL có thể bị chặn CORS khi gọi thẳng từ trình duyệt. Cách an toàn: thêm bước build trong `scripts/build-neo-data.mjs` để tải về `public/data/` theo lịch (GitHub Actions đã có sẵn `deploy.yml`).

## 2. Repo tham khảo cùng chủ đề

| Repo | Có gì hay để học |
|---|---|
| [typpo/spacekit](https://github.com/typpo/spacekit) | Engine 3D cho không gian trên three.js (của tác giả Asterank). Tham khảo cách vẽ **hàng chục nghìn quỹ đạo bằng shader**, có thể giúp trang Quan sát NEO mượt hơn |
| [Meteor Madness – NASA Space Apps 2025](https://stiffis.github.io/cool-stuff/meteor-madness) ([bài viết](https://ralphramosgit.github.io/projects/nasahackathon25.html)) | Cùng đề bài với IMPACTOR. Họ ghép **dữ liệu USGS** (địa hình, động đất) để vẽ hố trên địa hình thật. Đáng xem cách họ chuyển kết quả vật lý thành hiển thị |
| [CosmoRisk](https://gh.r-mj.com/SpaceEngineerSS/CosmoRisk) (bản mirror, cần tìm repo gốc) | Phần tính toán viết bằng Rust và chạy qua WASM, phần hiển thị dùng three.js. Học cách **đưa phần tích phân quỹ đạo sang WebAssembly** nếu Defender cần nhanh hơn |
| [Endurance Protocol](https://gh.r-mj.com/JittoJoseph/Endurance-Protocol) (mirror) | Viết bằng React Three Fiber. Tham khảo luồng chơi phòng thủ hành tinh |
| [Live Asteroid Sim 3D](https://stardance.hackclub.com/projects/38159) | Dùng NeoWs để lấy tiểu hành tinh theo thời gian thực, có chế độ bảo vệ |
| [Telios/meteorvis](https://github.com/Telios/meteorvis) | Hiển thị dữ liệu sao băng |
| [three.js forum – Impact shock wave](https://discourse.threejs.org/t/impact-shock-wave/5988) | Kỹ thuật **mảng uniform nhiều điểm va chạm trong fragment shader**. Đây chính là bước tiếp theo của vết tàn phá vừa làm, giúp giữ được nhiều hố cùng lúc |
| [vasturiano/three-globe](https://github.com/vasturiano/three-globe) (lõi của globe.gl đang dùng) | Các lớp `hexBin`, `heatmap`, `tiles` có sẵn. Có thể vẽ **mật độ dân bị ảnh hưởng** dạng lục giác |

Tham chiếu vật lý gốc: chương trình *Earth Impact Effects* của Collins và cộng sự (Imperial College), đúng mô hình mà `impact.js` đang dùng. Nên đặt liên kết trong modal “Phương pháp” để người chơi so kết quả.

## 3. Ý tưởng tính năng xếp theo ưu tiên

### P1: làm ngay, ít công
1. **Nhiều hố cùng lúc + nút “Xoá hết”**: mở rộng shader vừa làm thành mảng 8 điểm va chạm (theo kỹ thuật trong thread three.js ở trên). Người chơi có thể ném liên tiếp rồi so sánh các hố.
2. **Thanh trượt “trước / sau”**: kéo để xem bề mặt trước và sau va chạm (thay đổi `uProg` từ 0 đến 1). Rất trực quan khi trình chiếu ở CLB.
3. **Chip “Mối đe doạ thật”** lấy từ Sentry (mục 1).
4. **Âm thanh** (Web Audio, không cần thư viện): tiếng rít khi rơi, tiếng nổ trầm có độ trễ theo khoảng cách sóng xung kích.

### P2: trung bình
5. **Lớp dân số dạng lục giác** (`hexBinPointsData` của three-globe) trong vùng 5 psi.
6. **Địa hình nổi** cho vùng hố: dùng tile độ cao (DEM) để lõm hố thật thay vì đổ bóng giả. Tham khảo [gonnavis/globe-terrain](https://github.com/gonnavis/globe-terrain).
7. **Chế độ trình chiếu** cho buổi sinh hoạt CLB: ẩn bảng, phóng chữ lớn, tự chạy lần lượt Tunguska → Chelyabinsk → Chicxulub.
8. **Bảng xếp hạng Defender** (lưu cục bộ): số Δv dùng ít nhất, số tàu còn lại.

### P3: lớn, cân nhắc sau
9. Chuyển tích phân quỹ đạo sang **WASM** (theo cách làm của CosmoRisk) để Defender mô phỏng được nhiều tiểu hành tinh.
10. **Cesium / Resium** cho địa hình 3D toàn cầu thật. Chất lượng rất cao nhưng bundle nặng và phải viết lại phần globe, nên chỉ làm nếu muốn zoom xuống tận thành phố.

## 4. Công cụ phát triển nên thêm

| Công cụ | Vì sao |
|---|---|
| **Playwright** (đã có `tests/uat.mjs`) | Thêm bài chụp ảnh so sánh (visual regression) cho vết tàn phá, để lần sửa shader sau không làm hỏng mà không ai biết |
| **lil-gui** | Bảng tinh chỉnh tham số shader (màu cháy xém, kích thước tối thiểu) khi dev, ẩn ở bản build |
| **stats.js / `renderer.info`** | Đo FPS trên máy yếu của CLB (đã có `perf.js`, có thể hiển thị khi thêm `?debug`) |

---

### Cần anh/chị quyết
- Có muốn gọi API JPL trực tiếp không, hay tải sẵn dữ liệu lúc build (an toàn hơn với CORS)?
- Ưu tiên làm trước những mục nào trong P1?

---

## 5. Tình trạng thực hiện (cập nhật 05/12/2026)

| Mục | Trạng thái |
|---|---|
| JPL Sentry / CAD / Scout | ✅ Tải sẵn lúc build (`npm run data:jpl`, GitHub Actions chạy hằng ngày) → chip mối đe doạ (Destroyer, Defender), lịch bay sượt + huy hiệu Scout (Quan sát NEO) |
| JPL Horizons | ✅ `npm run check:horizons`: hành tinh lệch tối đa ~0,16 % (Sao Thổ), tiểu hành tinh truyền Kepler lệch ~200 km sau 30 ngày, ~50 000 km sau 1 năm (do bỏ qua nhiễu loạn) |
| P1.1 Nhiều hố + “Xoá hết” | ✅ |
| P1.2 Thanh trước / sau | ✅ |
| P1.3 Chip mối đe doạ thật | ✅ |
| P1.4 Âm thanh | ✅ Destroyer và Defender |
| P2.5 Lớp dân số lục giác | ✅ |
| P2.6 Địa hình nổi cho hố | ✅ Đổ bóng phù điêu trong shader (lòng chảo, vành, đỉnh trung tâm của hố phức hợp). Địa hình DEM thật nằm ở chế độ 3D nâng cao |
| P2.7 Chế độ trình chiếu | ✅ |
| P2.8 Bảng xếp hạng Defender | ✅ Lưu trên máy, xếp theo Δv rồi số tàu |
| P3.9 WASM / Web Worker | ⏸ Chưa làm: chưa đo thấy nghẽn ở Defender; cần đo trên máy yếu của CLB trước (`?debug` có sẵn bảng FPS) |
| P3.10 3D toàn cầu | ✅ Làm dưới dạng **chế độ nâng cao tự chọn** (`advanced.html`, nút “🌐 3D nâng cao” trên Destroyer). Dùng MapLibre GL (chiếu địa cầu) thay Cesium cho nhẹ hơn, ảnh vệ tinh Esri + độ cao Terrarium trên AWS, không cần key |
| Kiểm thử hình ảnh | ✅ `npm run visual` (`--update` để chụp lại ảnh mẫu). Cần chạy trên máy có Edge/Chrome |
| lil-gui + `renderer.info` | ✅ Thêm `?debug` vào địa chỉ Destroyer |
