// Gộp lưới dân số WorldPop 2020 (1 km, UN-adjusted) thành lưới thưa nhỏ gọn cho trình duyệt.
//
//   node scripts/build-population.mjs <global_2020_1km_UNadj.tif> [public/data/population.bin] [ô=15]
//
// Nguồn: WorldPop (www.worldpop.org) — Global High Resolution Population Denominators, 2020,
// 30 arc-second, UN-adjusted, CC BY 4.0. doi:10.5258/SOTON/WP00671
//
// Định dạng tệp ra (little-endian):
//   'POP3' | uint16 số cột | uint16 số hàng | float32 kinh độ mép trái | float32 vĩ độ mép trên
//   | float32 cỡ ô (độ) | float32 ln(1 + dân số ô lớn nhất)
//   rồi từng hàng (bắc → nam): uint16 số đoạn, mỗi đoạn: uint16 cột đầu | uint16 độ dài | uint8 giá trị × độ dài
//   giá trị q (1–255) mã hoá logarit: dân số = exp((q − 0,5) / 255 · L) − 1 (giữa bậc), sai số mỗi ô ≤ ~3 %,
//   cộng nhiều ô thì sai số triệt tiêu dần.
import { fromFile } from 'geotiff';
import { writeFileSync } from 'node:fs';

const [src, out = 'public/data/population.bin', fArg = '15'] = process.argv.slice(2);
if (!src) { console.error('Cần đường dẫn tới tệp .tif của WorldPop'); process.exit(1); }
const F = +fArg;                       // số điểm ảnh 30″ gộp thành một ô (15 ⇒ 1/8°)

const tiff = await fromFile(src);
const img = await tiff.getImage();
const W = img.getWidth(), H = img.getHeight();
const [x0, , , y1] = img.getBoundingBox();
const [res] = img.getResolution();
const noData = img.getGDALNoData();
const cols = Math.ceil(W / F), rows = Math.ceil(H / F);
const grid = new Float64Array(cols * rows);
let total = 0;

const STRIP = F * Math.max(1, Math.floor(480 / F));   // đọc theo dải, bội số của F hàng
for (let y = 0; y < H; y += STRIP) {
  const h = Math.min(STRIP, H - y);
  const [band] = await img.readRasters({ window: [0, y, W, y + h], samples: [0] });
  for (let j = 0; j < h; j++) {
    const row = ((y + j) / F) | 0, base = row * cols, off = j * W;
    for (let i = 0; i < W; i++) {
      const v = band[off + i];
      if (v > 0 && v !== noData) { grid[base + ((i / F) | 0)] += v; total += v; }
    }
  }
  process.stdout.write(`\r${(100 * (y + h) / H).toFixed(1)} %   `);
}
console.log(`\ntổng dân số: ${(total / 1e9).toFixed(3)} tỷ · lưới ${cols}×${rows}, ô ${(res * F).toFixed(4)}°`);

let max = 0;
for (const v of grid) if (v > max) max = v;
const L = Math.log1p(max);
const enc = v => Math.max(1, Math.min(255, Math.ceil(Math.log1p(v) / L * 255)));
const MIN = 0.5;                        // bỏ ô gần như không người ở

const parts = [];
const head = Buffer.alloc(24);
head.write('POP3', 0, 'ascii');
head.writeUInt16LE(cols, 4); head.writeUInt16LE(rows, 6);
head.writeFloatLE(x0, 8); head.writeFloatLE(y1, 12); head.writeFloatLE(res * F, 16); head.writeFloatLE(L, 20);
parts.push(head);
let cells = 0, kept = 0;
for (let r = 0; r < rows; r++) {
  const runs = [];
  let c = 0;
  while (c < cols) {
    while (c < cols && grid[r * cols + c] < MIN) c++;
    if (c >= cols) break;
    const s = c;
    while (c < cols && grid[r * cols + c] >= MIN) c++;
    runs.push([s, c - s]);
  }
  const buf = Buffer.alloc(2 + runs.reduce((a, [, n]) => a + 4 + n, 0));
  let o = buf.writeUInt16LE(runs.length, 0);
  for (const [s, n] of runs) {
    o = buf.writeUInt16LE(s, o); o = buf.writeUInt16LE(n, o);
    for (let k = 0; k < n; k++) { const v = grid[r * cols + s + k]; o = buf.writeUInt8(enc(v), o); kept += v; cells++; }
  }
  parts.push(buf);
}
const bin = Buffer.concat(parts);
writeFileSync(out, bin);
let dec = 0;
for (const v of grid) if (v >= MIN) dec += Math.expm1((enc(v) - 0.5) / 255 * L);
console.log(`sau mã hoá: ${(dec / 1e9).toFixed(3)} tỷ (lệch ${(100 * (dec / kept - 1)).toFixed(2)} %)`);
console.log(`${cells} ô có người · giữ ${(100 * kept / total).toFixed(3)} % dân số · ${(bin.length / 1024).toFixed(0)} KB → ${out}`);
