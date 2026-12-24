// ============================================================================
//  Đa ngôn ngữ (Tiếng Việt mặc định · English)
//  Mã nguồn viết chữ tiếng Việt như cũ. Ở chế độ English, bộ dịch này thay chữ ngay trong
//  trang: tra từ điển src/i18n/en.js theo "khung" (đoạn chữ giữa hai thẻ, chỗ chèn số liệu
//  là {0}, {1}…). Khung được trích tự động bằng scripts/i18n-extract.mjs; chạy
//  `npm run i18n:check` để biết còn khung nào chưa dịch.
// ============================================================================
const KEY = 'impactor.lang';

export const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'vi') { localStorage.setItem(KEY, q); return q; }
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi';
  } catch { return 'vi'; }
})();
export const isEn = LANG === 'en';

export function setLang(l) {
  try { localStorage.setItem(KEY, l); } catch { /* bộ nhớ trình duyệt bị chặn */ }
  const u = new URL(location.href); u.searchParams.delete('lang');
  location.replace(u.toString());
}

const norm = s => s.replace(/\s+/g, ' ').trim();
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const LEAD = /^[;,·—–:]\s+/;          // dấu nối ở đầu khung ("; ~90% cây đổ")
// Tách chuỗi ghép từ nhiều mảnh, thử dấu "mạnh" trước: " · " / " — ", rồi "; ", " – ", ", "
const SEPS = [/(\s[·—]\s|\s[·—]$)/, /(;\s)/, /(\s–\s)/, /(,\s)/];
const upFirst = s => s.charAt(0).toUpperCase() + s.slice(1);
const lowFirst = s => s.charAt(0).toLowerCase() + s.slice(1);
let exact = null, buckets = null, wild = null;

function addPattern(vi, en) {
  // Hai chỗ chèn liền nhau ({3}{4}) không tách được bằng biểu thức chính quy: gộp làm một
  // nếu bản dịch cũng để chúng liền nhau theo cùng thứ tự.
  let key = vi, out = en;
  for (const m of [...vi.matchAll(/\{(\d+)\}\{(\d+)\}/g)]) {
    if (out.includes(m[0])) { key = key.replace(m[0], `{${m[1]}}`); out = out.replace(m[0], `{${m[1]}}`); }
  }
  const order = [...key.matchAll(/\{(\d+)\}/g)].map(m => +m[1]);
  const re = new RegExp('^' + key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{\d+\\?\}/g, '([\\s\\S]+?)') + '$', 'i');
  const entry = { re, en: out, order, lit: key.replace(/\{\d+\}/g, '').length };
  if (key.startsWith('{')) wild.push(entry);
  else { const k = key[0].toLowerCase(); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(entry); }
}
/** Nạp từ điển (dùng trong kiểm thử; trang web tự nạp qua startI18n). */
export function compile(dict) {
  exact = new Map(); buckets = new Map(); wild = [];
  const add = (vi, en) => (/\{\d+\}/.test(vi) ? addPattern(vi, en) : exact.has(vi) || exact.set(vi, en));
  for (const [vi, en] of Object.entries(dict)) {
    add(vi, en);
    if (LEAD.test(vi)) add(vi.replace(LEAD, ''), en.replace(LEAD, '')); // bản không có dấu nối
  }
  // khung nhiều chữ cố định hơn được thử trước (cụ thể hơn)
  for (const list of [wild, ...buckets.values()]) list.sort((a, b) => b.lit - a.lit);
}

function lookup(n) {
  const e = exact.get(n);
  if (e !== undefined) return e;
  const u = exact.get(upFirst(n));          // "bê tông…" trong câu ↔ khoá "Bê tông…"
  if (u !== undefined && n !== upFirst(n)) return lowFirst(u);
  return undefined;
}
function fill(e, m, depth) {
  return e.en.replace(/\{(\d+)\}/g, (_, i) => translate(m[e.order.indexOf(+i) + 1] ?? '', depth + 1));
}
function translate(n, depth = 0) {
  if (!n || !VI.test(n)) return n;
  let out = lookup(n);
  if (out !== undefined) return out;
  if (depth > 3) return n;
  // 1) khung có chỗ chèn mà phần chèn không còn chữ Việt (thường là số liệu)
  let dirty = null;
  for (const e of [...(buckets.get(n[0].toLowerCase()) || []), ...wild]) {
    const m = e.re.exec(n);
    if (!m) continue;
    if (m.slice(1).every(g => !VI.test(g))) { out = fill(e, m, depth); break; }
    dirty ??= [e, m];
  }
  if (out === undefined) {
    // 2) chuỗi ghép: dịch từng mảnh giữa các dấu nối
    let partial;
    for (const sep of SEPS) {
      const parts = n.split(sep);
      if (parts.length < 2) continue;
      const t = parts.map((p, i) => (i % 2 ? p : translate(p.trim(), depth + 1))).join('');
      if (!VI.test(t)) { out = t; break; }
      if (t !== n) partial ??= t;
    }
    if (out === undefined && !dirty && partial) out = partial;
  }
  if (out === undefined && dirty) out = fill(dirty[0], dirty[1], depth);
  if (out === undefined) return n;
  const isUp = c => c !== c.toLowerCase();
  return isUp(n[0]) && /^[a-z]/.test(out) ? upFirst(out) : out;
}

/** Dịch một chuỗi (đã có từ điển); trả lại nguyên văn nếu không có bản dịch. */
export function tr(s) {
  if (!exact || !s) return s;
  const n = norm(s);
  if (!n) return s;
  const out = translate(n);
  if (out === n) return s;
  // giữ khoảng trắng đầu/cuối (ranh giới với thẻ xung quanh)
  return (/^\s/.test(s) ? ' ' : '') + out + (/\s$/.test(s) ? ' ' : '');
}

const ATTRS = ['title', 'data-tip', 'data-tip-title', 'placeholder', 'aria-label', 'alt'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
const missed = new Set();

let ascii = new Map();   // chữ Việt không dấu ("Popigai (Nga)") — chỉ khớp nguyên văn
function translateText(node) {
  const v = node.nodeValue;
  if (v && !VI.test(v) && ascii.size) { const t = ascii.get(norm(v)); if (t) node.nodeValue = t; return; }
  if (!v || !VI.test(v) || SKIP.has(node.parentNode?.nodeName) || node.parentNode?.closest?.('[data-no-i18n]')) return;
  const t = tr(v);
  if (t !== v) node.nodeValue = t;
  if (DEBUG && VI.test(t)) missed.add(norm(t));
}
function translateAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute?.(a);
    if (v && VI.test(v)) { const t = tr(v); if (t !== v) el.setAttribute(a, t); if (DEBUG && VI.test(t)) missed.add(norm(t)); }
  }
}
function translateTree(root) {
  if (root.nodeType === 3) return translateText(root);
  if (root.nodeType !== 1 || SKIP.has(root.nodeName)) return;
  translateAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? translateText(n) : translateAttrs(n);
}

let DEBUG = false;
/** Chế độ English: tải từ điển, dịch trang hiện có và mọi nội dung được thêm sau đó. */
export async function startI18n() {
  if (!isEn) return;
  document.documentElement.lang = 'en';
  // SEO: bản tiếng Anh (?lang=en) tự nhận mình là địa chỉ chuẩn, khớp với hreflang trong <head>
  const en = document.querySelector('link[rel=alternate][hreflang=en]')?.href;
  if (en) {
    document.querySelector('link[rel=canonical]')?.setAttribute('href', en);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', en);
  }
  document.querySelector('meta[property="og:locale"]')?.setAttribute('content', 'en_US');
  document.querySelector('meta[property="og:locale:alternate"]')?.setAttribute('content', 'vi_VN');
  document.documentElement.classList.add('i18n-pending');
  const reveal = () => document.documentElement.classList.remove('i18n-pending');
  const failsafe = setTimeout(reveal, 2500);
  try {
    const { EN, EN_ASCII } = await import('../i18n/en.js');
    compile(EN);
    ascii = new Map(Object.entries(EN_ASCII || {}));
    DEBUG = new URLSearchParams(location.search).has('i18ndebug');
    document.title = tr(document.title);
    translateTree(document.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') translateText(m.target);
        else if (m.type === 'attributes') translateAttrs(m.target);
        else m.addedNodes.forEach(translateTree);
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    if (DEBUG) window.__i18nMissed = missed;
  } catch (e) { console.warn('i18n', e); }
  clearTimeout(failsafe); reveal();
  // nội dung vẽ lên canvas không đi qua DOM: báo để trang vẽ lại
  window.dispatchEvent(new Event('i18n:ready'));
}
