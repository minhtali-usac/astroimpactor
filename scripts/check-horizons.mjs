// Đối chiếu lịch thiên văn gần đúng trong src/lib/orbit.js với JPL Horizons.
//   npm run check:horizons
// Cần mạng, nên không nằm trong `npm test`.
//  • Hành tinh: planetPosition() (bảng Standish) so với vector nhật tâm của Horizons.
//  • Tiểu hành tinh: lấy yếu tố quỹ đạo dao động tại một mốc từ Horizons, truyền theo
//    Kepler bằng solveKepler()/positionFromE() và so với vị trí thật sau 30/180/365 ngày
//    (sai số tăng dần do nhiễu loạn hành tinh — đúng như kỳ vọng với mô hình hai vật).
import { planetPosition, perifocalBasis, solveKepler, positionFromE, meanMotionRadPerDay, DEG, AU_KM } from '../src/lib/orbit.js';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const JD_MJD = 2_400_000.5;

async function horizons(params) {
  const q = new URLSearchParams({ format: 'json', CENTER: "'500@10'", REF_PLANE: 'ECLIPTIC', REF_SYSTEM: 'ICRF', OUT_UNITS: 'AU-D', CSV_FORMAT: 'YES', ...params });
  const r = await fetch(`${API}?${q}`, { headers: { 'User-Agent': 'impactor-check' }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Horizons HTTP ${r.status}`);
  const j = await r.json();
  const body = j.result.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!body) throw new Error(j.result.slice(0, 400));
  return body.trim().split('\n').map(l => l.split(',').map(s => s.trim()));
}

// Horizons (hoàng đạo x, y, z) → trục three.js của orbit.js (X = x, Y = z, Z = −y)
const toThree = (x, y, z) => [x, z, -y];
const distKm = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * AU_KM;
const fmtKm = km => (km >= 1e6 ? `${(km / 1e6).toFixed(2)} triệu km` : `${Math.round(km).toLocaleString('vi-VN')} km`);

const MJDS = [60310, 60676, 61041, 61406]; // 2024-01-01 … 2027-01-01
const PLANETS = { Mercury: '199', Venus: '299', Earth: '3', Mars: '499', Jupiter: '5', Saturn: '6' }; // Earth = tâm Trái Đất–Mặt Trăng như bảng Standish

let worst = 0;
console.log('— Hành tinh (bảng Standish, hợp lệ 1800–2050) —');
for (const [name, cmd] of Object.entries(PLANETS)) {
  const rows = await horizons({ COMMAND: `'${cmd}'`, EPHEM_TYPE: 'VECTORS', VEC_TABLE: '1', TLIST: MJDS.map(m => `'${m + JD_MJD}'`).join(' ') });
  const errs = rows.map((r, k) => {
    const ref = toThree(+r[2], +r[3], +r[4]);
    const ours = planetPosition(name, MJDS[k] - 69.2 / 86400); // TDB ≈ UT + 69 s, không đáng kể
    return distKm(ours, ref) / (Math.hypot(...ref) * AU_KM);
  });
  const max = Math.max(...errs);
  worst = Math.max(worst, max);
  console.log(`${name.padEnd(8)} sai lệch lớn nhất ${(max * 100).toFixed(3)} % khoảng cách tới Mặt Trời (~${(max * 3438).toFixed(1)}′)`);
}

console.log('\n— Tiểu hành tinh: truyền Kepler từ yếu tố dao động —');
const EPOCH = 61041; // 2026-01-01
for (const [name, cmd] of [['Apophis', "'99942;'"], ['Bennu', "'101955;'"], ['Eros', "'433;'"]]) {
  const [el] = await horizons({ COMMAND: cmd, EPHEM_TYPE: 'ELEMENTS', TLIST: `'${EPOCH + JD_MJD}'` });
  // JDTDB, Cal, EC, QR, IN, OM, W, Tp, N, MA, TA, A, AD, PR
  const e = +el[2], i = +el[4], node = +el[5], peri = +el[6], M0 = +el[9], a = +el[11];
  const basis = perifocalBasis(i, node, peri), n = meanMotionRadPerDay(a);
  const offs = [30, 180, 365];
  const rows = await horizons({ COMMAND: cmd, EPHEM_TYPE: 'VECTORS', VEC_TABLE: '1', TLIST: offs.map(d => `'${EPOCH + d + JD_MJD}'`).join(' ') });
  const parts = rows.map((r, k) => {
    const ours = positionFromE(a, e, basis, solveKepler(M0 * DEG + n * offs[k], e));
    return `${offs[k]} ngày: ${fmtKm(distKm(ours, toThree(+r[2], +r[3], +r[4])))}`;
  });
  console.log(`${name.padEnd(8)} ${parts.join(' · ')}`);
}

const LIMIT = 0.01; // 1 % — đủ cho hiển thị, không đủ cho dự báo va chạm
console.log(`\n${worst <= LIMIT ? '✔' : '✖'} hành tinh: sai lệch lớn nhất ${(worst * 100).toFixed(3)} % (ngưỡng ${LIMIT * 100} %)`);
process.exit(worst <= LIMIT ? 0 : 1);
