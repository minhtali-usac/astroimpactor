// ============================================================================
//  Khoét hố va chạm thật vào dữ liệu độ cao (DEM) của MapLibre
//  Giao thức "crater://" bọc ô độ cao Terrarium: tải ô gốc, giải mã độ cao,
//  cộng thêm mặt cắt hố (lòng chảo, vành nâng, đỉnh trung tâm, lớp ejecta)
//  rồi mã hoá lại. Lớp địa hình 3D và đổ bóng đồi núi dùng chung ô này,
//  nên hố lõm xuống thật và có bóng theo ánh sáng.
// ============================================================================
import maplibregl from 'maplibre-gl';

const SRC = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const R_EARTH = 6_371_008.8;
const D2R = Math.PI / 180;

/** @type {{lat:number,lng:number,R:number,depth:number,rim:number,complex:boolean,prog:number}[]} */
export const craters = [];
let version = 0;

/**
 * Mặt cắt hố (m, cộng vào độ cao gốc) tại khoảng cách r (m) từ tâm.
 * Đơn giản: lòng chảo parabol. Phức hợp: đáy phẳng + đỉnh trung tâm + sườn bậc thang.
 * Ngoài vành: ejecta giảm theo (R/r)³ (McGetchin và cộng sự 1973).
 */
function profile(c, r) {
  const x = r / c.R, d = c.depth * c.prog, h = c.rim * c.prog;
  if (x >= 1) return h * x ** -3;
  if (!c.complex) return h - (d + h) * (1 - x * x);
  const floor = 0.55;
  if (x < floor) {
    const peak = 0.45 * d * Math.exp(-((x / 0.13) ** 2));
    return -d + peak;
  }
  const t = (x - floor) / (1 - floor), s = t * t * (3 - 2 * t);
  const terrace = 0.06 * d * Math.sin(t * Math.PI * 3);                     // bậc sụt trên sườn
  return -d + (d + h) * s + terrace * (1 - s);
}

function distM(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * D2R, dLng = (lng2 - lng1) * D2R;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(a)));
}
const tileLat = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / D2R;

// ---------------------------------------------------------------------------
//  Đáy biển: ở nhiều vùng (Biển Đông, ven bờ…) ô Terrarium từ mức 11 trở lên san
//  phẳng mặt nước thành đúng 0 m, chỉ mức ≤ 10 còn độ sâu (ETOPO/GEBCO). Điểm nào
//  đúng 0 m mà ô mức 10 cha ghi âm thì lấy độ sâu từ ô cha, để đáy biển không nhảy
//  lên mặt nước khi phóng gần và hố đáy biển được khoét đúng chỗ.
// ---------------------------------------------------------------------------
const BATHY_Z = 10;
/** Đọc điểm ảnh của một ảnh. willReadFrequently: canvas nằm ở bộ nhớ thường; mặc định canvas
 *  nằm trên GPU nên getImageData phải chờ GPU chép ngược về (4–10 ms mỗi ô, chặn luồng chính). */
function pixelsOf(bmp) {
  const W = bmp.width, H = bmp.height;
  const ctx = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  bmp.close();                                               // đóng xong thì width/height về 0
  return ctx.getImageData(0, 0, W, H);
}
const rawCache = new Map();
/** Độ cao thô (m) của một ô Terrarium, Float32Array W×W */
function rawTile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (!rawCache.has(key)) {
    if (rawCache.size > 64) rawCache.delete(rawCache.keys().next().value);
    rawCache.set(key, fetch(`${SRC}/${key}.png`).then(r => { if (!r.ok) throw new Error(`DEM ${r.status}`); return r.blob(); })
      .then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
      .then(bmp => {
        const W = bmp.width, d = pixelsOf(bmp).data, e = new Float32Array(W * W);
        for (let k = 0; k < e.length; k++) e[k] = d[k * 4] * 256 + d[k * 4 + 1] + d[k * 4 + 2] / 256 - 32768;
        return { W, e };
      })
      .catch(err => { rawCache.delete(key); throw err; }));
  }
  return rawCache.get(key);
}
/** Lấy mẫu song tuyến độ cao tại toạ độ ô liên tục (tx, ty) ở mức z */
function sample(t, fx, fy) {
  const W = t.W, u = Math.max(0, Math.min(W - 1.001, fx * W - 0.5)), v = Math.max(0, Math.min(W - 1.001, fy * W - 0.5));
  const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, e = t.e;
  return (e[j * W + i] * (1 - a) + e[j * W + i + 1] * a) * (1 - b) + (e[(j + 1) * W + i] * (1 - a) + e[(j + 1) * W + i + 1] * a) * b;
}
const toTile = (lat, lng, z) => {
  const n = 2 ** z, fx = ((lng + 180) / 360) * n, fy = ((1 - Math.asinh(Math.tan(lat * D2R)) / Math.PI) / 2) * n;
  return { x: Math.floor(fx), y: Math.floor(fy), fx: fx - Math.floor(fx), fy: fy - Math.floor(fy) };
};
/** Độ cao Terrarium thô (m) tại một điểm ở mức z */
export async function elevationAt(lat, lng, z) {
  const t = toTile(lat, lng, z);
  return sample(await rawTile(z, t.x, t.y), t.fx, t.fy);
}

/**
 * Độ sâu nước tại điểm rơi.
 * Mặt nước: 0 m với biển; với hồ là độ cao mặt hồ (ô chi tiết). Đáy: ô mức 10
 * (có độ sâu biển); nếu ô 10 không có độ sâu (biển Caspi…) thử ô mức 6.
 * Dữ liệu không có độ sâu đáy hồ nhỏ ⇒ estimated = true.
 * @returns {Promise<{depth:number, surface:number, estimated:boolean, lake:boolean}>}
 */
export async function waterDepthAt(lat, lng) {
  const [e12, e10, e6] = await Promise.all([12, BATHY_Z, 6].map(z => elevationAt(lat, lng, z).catch(() => NaN)));
  const fine = Number.isFinite(e12) ? e12 : e10;
  // hồ: mặt nước cao hơn mực biển (trừ ven biển: ô mức 10 là biển mà mặt chỉ vài mét — bãi triều, đảo nhỏ), hoặc thấp hơn nhưng phẳng như nhau ở mức 12/10 và ô thô có đáy sâu hơn hẳn (Caspi)
  const lake = (fine > 1 && !(e10 < -2 && fine < 15)) || (fine < -5 && fine > -450 && Math.abs(fine - e10) < 1 && e6 < fine - 50);
  const surface = lake ? fine : 0;
  let bottom = Math.min(e10, surface);
  if (surface - bottom < 5 && Number.isFinite(e6)) bottom = Math.min(e6, surface);
  const depth = surface - bottom;
  if (depth >= 5) return { depth, surface, estimated: false, lake };
  // không có độ sâu: hồ lấy 100 m, ven biển 20 m (ước lượng thô)
  return { depth: lake ? 100 : 20, surface, estimated: true, lake };
}

/** Thay các điểm ≈0 m (mặt nước bị san phẳng) bằng độ sâu từ ô mức 10 cha. Trả true nếu có thay. */
async function fillSeafloor(px, W, H, z, x, y) {
  if (z <= BATHY_Z) return false;
  // mặt nước san phẳng: |độ cao| < 1 m (dữ liệu có nhiễu nhỏ quanh 0, không phải đúng 0)
  const flat = k => (px[k] === 128 && px[k + 1] === 0) || (px[k] === 127 && px[k + 1] === 255);
  let any = false;
  for (let k = 0; k < px.length; k += 4) if (flat(k)) { any = true; break; }
  if (!any) return false;
  const s = 2 ** (z - BATHY_Z), x0 = Math.floor(x / s), y0 = Math.floor(y / s);
  let parent;
  try { parent = await rawTile(BATHY_Z, x0, y0); } catch { return false; }
  let changed = false;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j * W + i) * 4;
    if (!flat(k)) continue;
    const v = sample(parent, (x - x0 * s + (i + 0.5) / W) / s, (y - y0 * s + (j + 0.5) / H) / s);
    if (v >= -1) continue;                                      // ô cha là đất/bờ ⇒ giữ nguyên
    encode(px, k, v); changed = true;
  }
  return changed;
}
// ---------------------------------------------------------------------------
//  Vùng băng (Greenland, Nam Cực…): ô Terrarium mức 5–10 là đá gốc DƯỚI lớp băng
//  (Vostok −88 m thay vì 3500 m), mức ≥ 11 là mặt băng nhưng trên thềm băng có
//  chỗ hỏng tới −14 000 m. Mức 4 là mặt băng, và gần cực mỗi điểm ảnh chỉ còn
//  1,5–3 km nên đủ làm chuẩn cho mặt băng vốn rất phẳng.
// ---------------------------------------------------------------------------
const POLAR_N = 58, POLAR_S = -60, REF_Z = 4;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const isPolar = (lat0, lat1) => lat1 > POLAR_N || lat0 < POLAR_S;
/** Đưa điểm đá gốc/hỏng về mặt băng theo ô mức 4. Trả true nếu có thay. */
async function fixIce(px, W, H, z, x, y) {
  if (z <= REF_Z) return false;
  const s = 2 ** (z - REF_Z), x0 = Math.floor(x / s), y0 = Math.floor(y / s);
  let ref;
  try { ref = await rawTile(REF_Z, x0, y0); } catch { return false; }
  let changed = false;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = (j * W + i) * 4, e = px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768;
    const r = sample(ref, (x - x0 * s + (i + 0.5) / W) / s, (y - y0 * s + (j + 0.5) / H) / s);
    let v = e;
    if (z <= BATHY_Z) {
      // đá gốc dưới băng: thấp hơn mặt băng quá 150 m thì kéo dần lên (150→450 m chuyển tiếp mềm, không thành vách)
      if (r > 0 && r - e > 150) v = e + (r - e) * smooth(150, 450, r - e);
    } else if (r - e > 2000 || e < -11000) v = r;              // ô chi tiết hỏng trên thềm băng
    if (v !== e) { encode(px, k, v); changed = true; }
  }
  return changed;
}

/**
 * Độ cao mặt đất (m, chưa phóng đại) tại một điểm, tự tra từ ô gốc mức 12 với cùng
 * quy tắc như ô hiển thị (mặt băng, đáy biển, các hố đã khoét). Không phụ thuộc
 * trạng thái bản đồ: queryTerrainElevation() trả 0 khi ô chưa tải xong hoặc khi
 * camera đang ở dưới mặt đất, nên không tin được lúc vừa bay tới hay vừa xoá hố.
 */
export async function surfaceAt(lat, lng) {
  let e = await elevationAt(lat, lng, 12);
  if (lat > POLAR_N || lat < POLAR_S) {
    const r = await elevationAt(lat, lng, REF_Z).catch(() => e);
    if (r - e > 2000 || e < -11000) e = r;
  }
  if (Math.abs(e) < 1) {
    const p = await elevationAt(lat, lng, BATHY_Z).catch(() => 0);
    if (p < -1) e = p;
  }
  for (const c of craters) {
    if (c.prog <= 0) continue;
    const r = distM(c.lat, c.lng, lat, lng);
    if (r < c.R * 4) e += profile(c, r);
  }
  return e;
}

function encode(px, k, e) {
  const v = Math.max(0, Math.min(65535.99, e + 32768));
  px[k] = Math.floor(v / 256); px[k + 1] = Math.floor(v) % 256; px[k + 2] = Math.floor((v % 1) * 256); px[k + 3] = 255;
}

// ---------------------------------------------------------------------------
//  Bộ nhớ đệm ô đã xử lý. Lớp địa hình 3D và lớp đổ bóng xin cùng một ô, và mỗi
//  lần thêm/xoá hố mọi ô được xin lại; nhưng ô không ở gần hố nào thì kết quả y
//  hệt lần trước. Khoá theo ô + các hố ở gần nên chỉ ô quanh hố phải làm lại,
//  tránh nghẽn hàng đợi tải (trình duyệt chỉ mở ~6 kết nối tới một máy chủ).
// ---------------------------------------------------------------------------
const tileCache = new Map();
const TILE_CACHE_MAX = 200;

async function loadTile(params, abort) {
  const [z, x, y] = params.url.split('://')[1].split('/').slice(1).map(Number);
  const n = 2 ** z;
  const lat0 = tileLat(y + 1, n), lat1 = tileLat(y, n), lng0 = (x / n) * 360 - 180, lng1 = ((x + 1) / n) * 360 - 180;
  const near = craters.filter(c => {
    const cl = Math.max(lat0, Math.min(lat1, c.lat)), cg = Math.max(lng0, Math.min(lng1, c.lng));
    return c.prog > 0 && distM(c.lat, c.lng, cl, cg) < c.R * 4;
  });
  const key = `${z}/${x}/${y}` + near.map(c => `|${c.lat},${c.lng},${c.R},${c.depth},${c.prog}`).join('');
  let job = tileCache.get(key);
  if (job) tileCache.delete(key);                           // đưa lên cuối (dùng gần nhất)
  else {
    job = buildTile(z, x, y, n, lat0, lat1, near);
    job.catch(() => tileCache.delete(key));
  }
  tileCache.set(key, job);
  if (tileCache.size > TILE_CACHE_MAX) tileCache.delete(tileCache.keys().next().value);
  const out = await job;
  if (abort.signal.aborted) throw new DOMException('Tile request aborted', 'AbortError');
  // ô giữ nguyên: PNG gốc (MapLibre tự giải mã ngoài luồng chính). Ô đã sửa: đưa thẳng điểm ảnh,
  // khỏi nén lại PNG rồi MapLibre giải nén lần nữa. Cả hai đều bị MapLibre chuyển giao
  // (detach) sang luồng phụ nên mỗi lần xin phải đưa một bản mới.
  return { data: out instanceof ImageData ? await createImageBitmap(out, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : out.slice(0) };
}

async function buildTile(z, x, y, n, lat0, lat1, near) {
  const res = await fetch(`${SRC}/${z}/${x}/${y}.png`);
  if (!res.ok) throw new Error(`DEM ${res.status}`);
  const buf = await res.arrayBuffer();
  // ô nào nằm ngoài tầm ảnh hưởng của mọi hố thì trả nguyên
  const polar = isPolar(lat0, lat1);
  if (!near.length && z <= BATHY_Z && !polar) return buf;

  const img = pixelsOf(await createImageBitmap(new Blob([buf]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
  const W = img.width, H = img.height, px = img.data;
  const iced = polar && await fixIce(px, W, H, z, x, y);
  const filled = await fillSeafloor(px, W, H, z, x, y);
  if (!near.length && !filled && !iced) return buf;
  for (let j = 0; near.length && j < H; j++) {
    const lat = tileLat(y + (j + 0.5) / H, n);
    for (let i = 0; i < W; i++) {
      const lng = ((x + (i + 0.5) / W) / n) * 360 - 180;
      let dz = 0;
      for (const c of near) { const r = distM(c.lat, c.lng, lat, lng); if (r < c.R * 4) dz += profile(c, r); }
      if (!dz) continue;
      const k = (j * W + i) * 4;
      encode(px, k, px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768 + dz);
    }
  }
  return img;
}

maplibregl.addProtocol('crater', loadTile);

export const demTiles = () => [`crater://v${version}/{z}/{x}/{y}`];

/** Nạp lại ô độ cao (sau khi thêm/xoá hố hoặc đổi độ sâu) */
export function refreshDem(map) {
  version++;
  for (const id of ['dem', 'demHill']) map.getSource(id)?.setTiles(demTiles());
}

/** Tạo bản ghi hố từ kết quả computeImpact */
export function craterFrom(lat, lng, crater) {
  const D = crater.diameter;
  const complex = crater.type === 'complex';
  return {
    lat, lng, R: D / 2, depth: crater.depth,
    rim: complex ? Math.min(0.02 * D, crater.depth * 0.5) : 0.036 * D,   // Melosh 1989
    complex, prog: 0,
  };
}
