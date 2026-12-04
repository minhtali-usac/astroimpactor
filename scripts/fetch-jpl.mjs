// Tải dữ liệu NASA/JPL lúc build (API JPL không cho gọi thẳng từ trình duyệt vì thiếu CORS).
//
//   node scripts/fetch-jpl.mjs
//
// Đầu ra: public/data/jpl.json
//   sentry  — vật thể có xác suất va chạm khác 0 (Sentry), xếp theo thang Palermo
//   cad     — các lần tiếp cận Trái Đất trong 60 ngày tới, gần hơn 0,05 au (~19 LD)
//   scout   — vật thể mới phát hiện, chưa xác nhận, nhiều khả năng là NEO
// Lỗi mạng ⇒ giữ nguyên tệp cũ và thoát mã 0 (không làm hỏng build).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/data/jpl.json', import.meta.url));
const API = 'https://ssd-api.jpl.nasa.gov';
const AU_KM = 149_597_870.7, LD_KM = 384_400;

async function get(path) {
  const r = await fetch(API + path, { headers: { 'User-Agent': 'impactor-build' }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}
const num = v => (v === null || v === undefined || v === '' ? null : Number(v));

try {
  const [sentry, cad, scout] = await Promise.all([
    get('/sentry.api'),
    get('/cad.api?date-min=now&date-max=%2B60&dist-max=0.05&sort=date&diameter=true'),
    get('/scout.api'),
  ]);

  const threats = sentry.data
    .map(o => ({
      des: o.des, name: o.fullname.trim(), diameterM: Math.round(num(o.diameter) * 1000), h: num(o.h),
      vInf: num(o.v_inf), ip: num(o.ip), ps: num(o.ps_cum), ts: num(o.ts_max), range: o.range, nImp: o.n_imp, lastObs: o.last_obs,
    }))
    .filter(o => o.diameterM > 0 && o.vInf)
    .sort((a, b) => b.ps - a.ps)
    .slice(0, 12);

  const f = Object.fromEntries(cad.fields.map((k, i) => [k, i]));
  const approaches = cad.data.map(r => ({
    des: r[f.des], date: r[f.cd], distKm: Math.round(num(r[f.dist]) * AU_KM), ld: +(num(r[f.dist]) * AU_KM / LD_KM).toFixed(2),
    vRel: +num(r[f.v_rel]).toFixed(2), h: num(r[f.h]),
    diameterM: f.diameter !== undefined && r[f.diameter] ? Math.round(num(r[f.diameter]) * 1000) : null,
  }));

  const fresh = scout.data
    .filter(o => o.neoScore >= 80)
    .map(o => ({ name: o.objectName, neoScore: o.neoScore, phaScore: o.phaScore, h: num(o.H), nObs: o.nObs, caDistLD: num(o.caDist), lastRun: o.lastRun }))
    .sort((a, b) => (b.phaScore - a.phaScore) || (b.neoScore - a.neoScore));

  writeFileSync(OUT, JSON.stringify({ fetched: new Date().toISOString(), sentry: threats, cad: approaches, scout: fresh }, null, 1));
  console.log(`jpl.json: ${threats.length} Sentry · ${approaches.length} tiếp cận · ${fresh.length} Scout`);
} catch (err) {
  console.warn(`Không tải được dữ liệu JPL (${err.message}) — ${existsSync(OUT) ? 'giữ tệp cũ' : 'bỏ qua'}.`);
  if (existsSync(OUT)) JSON.parse(readFileSync(OUT, 'utf8')); // xác nhận tệp cũ còn hợp lệ
}
