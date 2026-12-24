// Định dạng số liệu: kiểu Việt Nam (dấu phẩy thập phân, dấu chấm phân nghìn) hoặc tiếng Anh
import { isEn } from './i18n.js';
const W = isEn
  ? { none: 'negligible', t: 'tonnes TNT', kt: 'kilotons TNT', mt: 'megatons TNT', gt: 'gigatons TNT', instant: 'instant', s: 's', min: 'min', h: 'h', d: 'days', y: 'years', ky: 'thousand years', my: 'million years', gy: 'billion years', k: 'thousand', m: 'million', b: 'billion' }
  : { none: 'không đáng kể', t: 'tấn TNT', kt: 'kiloton TNT', mt: 'megaton TNT', gt: 'gigaton TNT', instant: 'tức thì', s: 'giây', min: 'phút', h: 'giờ', d: 'ngày', y: 'năm', ky: 'nghìn năm', my: 'triệu năm', gy: 'tỷ năm', k: 'nghìn', m: 'triệu', b: 'tỷ' };
export const WORDS = W;
const nf = (digits = 0) => new Intl.NumberFormat(isEn ? 'en-US' : 'vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const cache = new Map();
export function num(x, digits = 0) {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  if (!cache.has(digits)) cache.set(digits, nf(digits));
  return cache.get(digits).format(x);
}

/** Số có 3 chữ số có nghĩa, kèm luỹ thừa 10 khi quá lớn/nhỏ. */
export function sig(x, s = 3) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e5 || ax < 1e-3) {
    const exp = Math.floor(Math.log10(ax));
    return `${num(x / 10 ** exp, s - 1)}×10${superscript(exp)}`;
  }
  const digits = Math.max(0, s - 1 - Math.floor(Math.log10(ax)));
  return num(x, digits);
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const superscript = n => String(n).split('').map(c => SUP[c] ?? c).join('');

/** Khoảng cách từ mét. */
export function dist(m) {
  if (!Number.isFinite(m)) return '—';
  if (m <= 0) return W.none;
  if (m < 1000) return `${sig(m)} m`;
  if (m < 1e9) return `${sig(m / 1000)} km`;
  return `${sig(m / 1.495978707e11)} AU`;
}

/** Độ dài nhỏ (lớp phủ, cỡ hạt): mm / cm khi dưới 1 m. */
export function small(m) {
  if (!Number.isFinite(m)) return '—';
  if (m < 0.01) return `${sig(m * 1000, 2)} mm`;
  if (m < 1) return `${sig(m * 100, 2)} cm`;
  return dist(m);
}

/** Năng lượng từ megaton TNT. */
export function energy(mt) {
  if (!Number.isFinite(mt)) return '—';
  if (mt < 1e-3) return `${sig(mt * 1e6)} ${W.t}`;
  if (mt < 1) return `${sig(mt * 1e3)} ${W.kt}`;
  if (mt < 1e3) return `${sig(mt)} ${W.mt}`;
  if (mt >= 1e7) return `${sig(mt)} ${W.mt}`;
  return `${sig(mt / 1e3)} ${W.gt}`;
}

/** Khoảng thời gian từ giây: "40 giây", "3,4 phút", "2,1 giờ". */
export function duration(s) {
  if (!Number.isFinite(s)) return '—';
  if (s < 1) return W.instant;
  if (s < 90) return `${num(s)} ${W.s}`;
  if (s < 5400) return `${sig(s / 60, 2)} ${W.min}`;
  if (s < 172800) return `${sig(s / 3600, 2)} ${W.h}`;
  return `${sig(s / 86400, 2)} ${W.d}`;
}

export function years(y) {
  if (!Number.isFinite(y)) return '—';
  if (y < 1) return `${sig(y * 365.25)} ${W.d}`;
  if (y < 1e3) return `${sig(y)} ${W.y}`;
  if (y < 1e6) return `${sig(y / 1e3)} ${W.ky}`;
  if (y < 1e9) return `${sig(y / 1e6)} ${W.my}`;
  return `${sig(y / 1e9)} ${W.gy}`;
}

export function people(n) {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n < 1e3) return num(n);
  if (n < 1e6) return `${sig(n / 1e3)} ${W.k}`;
  if (n < 1e9) return `${sig(n / 1e6)} ${W.m}`;
  return `${sig(n / 1e9)} ${W.b}`;
}

export function dateVN(d, withTime = false) {
  const pad = x => String(x).padStart(2, '0');
  const s = `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  return withTime ? `${s} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC` : s;
}

/** Ngày giờ theo múi giờ của máy, kèm độ lệch UTC, vd. "25/12/2026 09:00 (UTC+7)". */
export function dateLocal(d) {
  const pad = x => String(x).padStart(2, '0');
  const off = -d.getTimezoneOffset(), sign = off >= 0 ? '+' : '−', h = Math.floor(Math.abs(off) / 60), m = Math.abs(off) % 60;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())} (UTC${sign}${h}${m ? ':' + pad(m) : ''})`;
}

export const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Tách dòng chấp nhận cả LF lẫn CRLF (bản checkout Windows có thể đổi tệp dữ liệu sang CRLF). */
export const splitLines = txt => txt.split(/\r?\n/);
