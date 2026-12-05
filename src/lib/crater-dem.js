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

async function loadTile(params, abort) {
  const [z, x, y] = params.url.split('://')[1].split('/').slice(1).map(Number);
  const res = await fetch(`${SRC}/${z}/${x}/${y}.png`, { signal: abort.signal });
  if (!res.ok) throw new Error(`DEM ${res.status}`);
  const buf = await res.arrayBuffer();
  const n = 2 ** z;
  // ô nào nằm ngoài tầm ảnh hưởng của mọi hố thì trả nguyên
  const lat0 = tileLat(y + 1, n), lat1 = tileLat(y, n), lng0 = (x / n) * 360 - 180, lng1 = ((x + 1) / n) * 360 - 180;
  const near = craters.filter(c => {
    const cl = Math.max(lat0, Math.min(lat1, c.lat)), cg = Math.max(lng0, Math.min(lng1, c.lng));
    return c.prog > 0 && distM(c.lat, c.lng, cl, cg) < c.R * 4;
  });
  if (!near.length) return { data: buf };

  const bmp = await createImageBitmap(new Blob([buf]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const W = bmp.width, H = bmp.height;
  const cv = new OffscreenCanvas(W, H), ctx = cv.getContext('2d', { colorSpace: 'srgb' });
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, W, H), px = img.data;
  for (let j = 0; j < H; j++) {
    const lat = tileLat(y + (j + 0.5) / H, n);
    for (let i = 0; i < W; i++) {
      const lng = ((x + (i + 0.5) / W) / n) * 360 - 180;
      let dz = 0;
      for (const c of near) { const r = distM(c.lat, c.lng, lat, lng); if (r < c.R * 4) dz += profile(c, r); }
      if (!dz) continue;
      const k = (j * W + i) * 4;
      const e = px[k] * 256 + px[k + 1] + px[k + 2] / 256 - 32768 + dz;
      const v = Math.max(0, Math.min(65535.99, e + 32768));
      px[k] = Math.floor(v / 256); px[k + 1] = Math.floor(v) % 256; px[k + 2] = Math.floor((v % 1) * 256); px[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer() };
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
