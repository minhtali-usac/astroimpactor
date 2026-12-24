// ============================================================================
//  Lưới dân số toàn cầu (WorldPop 2020, UN-adjusted, gộp về ô 1/8° ≈ 14 km)
//  Tệp public/data/population.bin do scripts/build-population.mjs tạo ra.
//  Số dân trong một vòng tròn được tính theo diện tích: ô nằm trọn trong vòng tính đủ,
//  ô bị vành vòng cắt qua được chia nhỏ 6×6 để lấy phần diện tích nằm trong.
// ============================================================================
const R_KM = 6371;
const DEG = Math.PI / 180;

/** Giải mã tệp nhị phân 'POP3' thành lưới dày Float32 (≈ 13 MB bộ nhớ). */
export function decodePopulation(buf) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'POP3') throw new Error('population.bin: sai định dạng');
  const cols = dv.getUint16(4, true), rows = dv.getUint16(6, true);
  const lng0 = dv.getFloat32(8, true), lat0 = dv.getFloat32(12, true), d = dv.getFloat32(16, true), L = dv.getFloat32(20, true);
  const val = new Float32Array(cols * rows);
  const idx = [];
  let o = 24, total = 0;
  for (let r = 0; r < rows; r++) {
    const runs = dv.getUint16(o, true); o += 2;
    for (let k = 0; k < runs; k++) {
      const s = dv.getUint16(o, true), n = dv.getUint16(o + 2, true); o += 4;
      for (let j = 0; j < n; j++, o++) {
        const v = Math.expm1((dv.getUint8(o) - 0.5) / 255 * L);
        const i = r * cols + s + j;
        val[i] = v; idx.push(i); total += v;
      }
    }
  }
  // sin/cos của tâm từng hàng và từng cột, để tính khoảng cách nhanh
  const rowSin = new Float64Array(rows), rowCos = new Float64Array(rows);
  for (let r = 0; r < rows; r++) { const la = (lat0 - (r + 0.5) * d) * DEG; rowSin[r] = Math.sin(la); rowCos[r] = Math.cos(la); }
  const colSin = new Float64Array(cols), colCos = new Float64Array(cols);
  for (let c = 0; c < cols; c++) { const ln = (lng0 + (c + 0.5) * d) * DEG; colSin[c] = Math.sin(ln); colCos[c] = Math.cos(ln); }
  return { cols, rows, lng0, lat0, d, val, cells: Int32Array.from(idx), total, rowSin, rowCos, colSin, colCos };
}

export async function loadPopulation(url = './data/population.bin') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return decodePopulation(await res.arrayBuffer());
}

export const cellCenter = (g, i) => {
  const r = (i / g.cols) | 0, c = i - r * g.cols;
  return { lat: g.lat0 - (r + 0.5) * g.d, lng: g.lng0 + (c + 0.5) * g.d };
};

/** Gọi fn(chỉ số ô, khoảng cách km tới tâm ô) cho mọi ô có người trong bán kính rKm (+ nửa đường chéo ô). */
function forCells(g, lat, lng, rKm, fn) {
  const s1 = Math.sin(lat * DEG), c1 = Math.cos(lat * DEG), sl = Math.sin(lng * DEG), cl = Math.cos(lng * DEG);
  const cellKm = g.d * DEG * R_KM;
  const reach = rKm + cellKm;                 // đủ rộng để không sót ô bị vành cắt
  const cosReach = Math.cos(Math.min(Math.PI, reach / R_KM));
  const dist = (r, c) => {
    const cosd = s1 * g.rowSin[r] + c1 * g.rowCos[r] * (cl * g.colCos[c] + sl * g.colSin[c]);
    return cosd < cosReach ? -1 : Math.acos(Math.min(1, cosd)) * R_KM;
  };
  const dLat = reach / R_KM / DEG;
  const r0 = Math.max(0, Math.floor((g.lat0 - (lat + dLat)) / g.d)), r1 = Math.min(g.rows - 1, Math.floor((g.lat0 - (lat - dLat)) / g.d));
  const boxRows = r1 - r0 + 1;
  if (boxRows * g.cols > g.cells.length) {     // vòng rất lớn: duyệt danh sách ô có người
    for (const i of g.cells) { const r = (i / g.cols) | 0; if (r < r0 || r > r1) continue; const d = dist(r, i - r * g.cols); if (d >= 0) fn(i, d); }
    return;
  }
  for (let r = r0; r <= r1; r++) {
    const cosLat = g.rowCos[r];
    const x = reach / R_KM >= Math.PI / 2 ? 2 : Math.sin(reach / R_KM) / Math.max(cosLat, 1e-9);
    const dLng = x >= 1 ? 180 : Math.min(180, Math.asin(x) / DEG + g.d);
    const span = Math.min(g.cols, Math.ceil(2 * dLng / g.d) + 2);
    const cStart = Math.floor((lng - dLng - g.lng0) / g.d);
    for (let k = 0; k < span; k++) {
      const c = ((cStart + k) % g.cols + g.cols) % g.cols;
      const i = r * g.cols + c;
      if (!(g.val[i] > 0)) continue;
      const d = dist(r, c);
      if (d >= 0) fn(i, d);
    }
  }
}

/** Phần diện tích của ô i nằm trong vòng bán kính rKm quanh (lat, lng), lấy mẫu n×n điểm
 *  (vòng càng nhỏ so với ô, lấy mẫu càng dày, để vòng 1 km trong ô 14 km vẫn tính đúng). */
function coverage(g, i, lat, lng, rKm) {
  const SUB = Math.min(64, Math.max(6, Math.ceil(4 * g.d * DEG * R_KM / rKm)));
  const r = (i / g.cols) | 0, c = i - r * g.cols;
  const s1 = Math.sin(lat * DEG), c1 = Math.cos(lat * DEG), cosR = Math.cos(rKm / R_KM);
  let inside = 0;
  for (let a = 0; a < SUB; a++) {
    const la = (g.lat0 - (r + (a + 0.5) / SUB) * g.d) * DEG, sa = Math.sin(la), ca = Math.cos(la);
    for (let b = 0; b < SUB; b++) {
      const ln = (g.lng0 + (c + (b + 0.5) / SUB) * g.d - lng) * DEG;
      if (s1 * sa + c1 * ca * Math.cos(ln) >= cosR) inside++;
    }
  }
  return inside / (SUB * SUB);
}

/** Số dân trong từng bán kính (km) quanh một điểm. */
export function populationWithin(g, lat, lng, radiiKm) {
  const out = radiiKm.map(() => 0);
  if (!g || !radiiKm.length) return out;
  const maxR = Math.max(...radiiKm);
  if (!(maxR > 0)) return out;
  const half = g.d * DEG * R_KM * 0.75;        // ≈ nửa đường chéo ô (theo kinh tuyến)
  forCells(g, lat, lng, maxR, (i, d) => {
    const v = g.val[i];
    for (let z = 0; z < radiiKm.length; z++) {
      const rz = radiiKm[z];
      if (!(rz > 0) || d - half >= rz) continue;
      out[z] += d + half <= rz ? v : v * coverage(g, i, lat, lng, rz);
    }
  });
  return out;
}

/** Các ô có người trong bán kính rKm, dạng điểm {lat, lng, n} cho lớp cột lục giác.
 *  minKm: cỡ điểm tối thiểu — vòng rất lớn thì gộp k×k ô thành một điểm (tâm theo trọng số)
 *  để lớp lục giác không phải xử lý hàng trăm nghìn điểm. */
export function populationPoints(g, lat, lng, rKm, minKm = 0) {
  const pts = [];
  if (!g || !(rKm > 0)) return pts;
  const k = Math.max(1, Math.floor(minKm / (g.d * DEG * R_KM)));
  if (k > 1) {
    const bins = new Map();
    forCells(g, lat, lng, rKm, (i, d) => {
      if (d > rKm) return;
      const r = (i / g.cols) | 0, c = i - r * g.cols, key = ((r / k) | 0) * 65536 + ((c / k) | 0);
      const { lat: la, lng: ln } = cellCenter(g, i), v = g.val[i];
      let b = bins.get(key);
      if (!b) bins.set(key, b = { la: 0, ln: 0, n: 0, ref: ln });
      b.la += la * v; b.ln += (ln + (ln - b.ref > 180 ? -360 : ln - b.ref < -180 ? 360 : 0)) * v; b.n += v;
    });
    for (const b of bins.values()) if (b.n > 0) pts.push({ lat: b.la / b.n, lng: ((b.ln / b.n + 540) % 360) - 180, n: b.n });
    return pts;
  }
  const cellKm = g.d * DEG * R_KM;
  const split = rKm < 4 * cellKm ? 4 : 1;      // vòng nhỏ: chia ô thành 4×4 điểm để thấy rõ cột
  forCells(g, lat, lng, rKm, (i, d) => {
    if (split === 1 ? d > rKm : d - cellKm > rKm) return;
    const { lat: la, lng: ln } = cellCenter(g, i), v = g.val[i] / (split * split);
    for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
      const p = { lat: la + g.d * ((a + 0.5) / split - 0.5), lng: ln + g.d * ((b + 0.5) / split - 0.5), n: v };
      if (split === 1 || haversine(lat, lng, p.lat, p.lng) <= rKm) pts.push(p);
    }
  });
  return pts;
}

function haversine(a1, b1, a2, b2) {
  const dla = (a2 - a1) * DEG, dlo = (b2 - b1) * DEG;
  const h = Math.sin(dla / 2) ** 2 + Math.cos(a1 * DEG) * Math.cos(a2 * DEG) * Math.sin(dlo / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
