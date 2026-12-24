// Dữ liệu NASA/JPL tải sẵn lúc build (scripts/fetch-jpl.mjs → public/data/jpl.json)
import { isEn } from './i18n.js';
const LOCALE = isEn ? 'en-US' : 'vi-VN';
let cache = null;
export function loadJpl() {
  cache ??= fetch('./data/jpl.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  return cache;
}


/** Vận tốc vào khí quyển (km/s) từ vận tốc ở vô cực */
export const vAtmFromInf = vInf => Math.sqrt(vInf ** 2 + 11.19 ** 2);

/** Xác suất dạng "1 trên N" dễ đọc */
export function oddsText(ip) {
  if (!ip) return '—';
  const n = 1 / ip;
  return n < 1e4 ? `1/${Math.round(n).toLocaleString(LOCALE)}` : `1/${(n / 1e6 >= 1 ? `${(n / 1e6).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} triệu` : Math.round(n).toLocaleString(LOCALE))}`;
}

/** Ngày cập nhật dạng dd/mm/yyyy */
export const fetchedText = j => (j?.fetched ? new Date(j.fetched).toLocaleDateString(LOCALE) : '');

/** Năm sớm nhất trong khoảng "2178-2290" */
export const firstYear = range => Number(String(range).split('-')[0]) || null;

/** Tên gọn: "101955 Bennu (1999 RQ36)" → "Bennu"; "29075 (1950 DA)" → "1950 DA" */
export function shortName(full) {
  const s = String(full).trim();
  const named = s.match(/^\d+\s+([^()]+?)\s*\(/);
  if (named) return named[1];
  const des = s.match(/\(([^)]+)\)/);
  return des ? des[1] : s;
}
