// Trích mọi đoạn chữ tiếng Việt trong mã nguồn thành "khung" để dịch, rồi so với từ điển.
//   node scripts/i18n-extract.mjs          → in số khung còn thiếu bản dịch tiếng Anh
//   node scripts/i18n-extract.mjs --list   → in toàn bộ khung còn thiếu (mỗi dòng một khung, dạng JSON)
// Khung = một đoạn chữ nằm giữa hai thẻ HTML; chỗ chèn biểu thức ${…} được thay bằng {0}, {1}…
// Bộ dịch lúc chạy (src/lib/i18n.js) khớp nội dung nút chữ trong trang với các khung này.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'rollup/parseAst';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
const ATTRS = /\b(?:title|data-tip|data-tip-title|placeholder|aria-label|alt)="([^"]*)"/g;
// Tệp không hiển thị cho người dùng (chú thích dev, bảng gỡ lỗi)
const SKIP = new Set(['src/lib/debug.js', 'src/i18n/en.js', 'src/lib/gazetteer.js']); // gazetteer: tên địa danh đã có sẵn bản tiếng Anh

/** Chuẩn hoá khoảng trắng như cách trình duyệt hiển thị nút chữ. */
export const norm = s => s.replace(/\s+/g, ' ').trim();

/** Tách một đoạn có thể chứa HTML thành các khung chữ (kể cả giá trị thuộc tính chú giải). */
export function segments(html) {
  const out = [];
  for (const m of html.matchAll(/<\/?[a-zA-Z!][^>]*>/g)) for (const a of m[0].matchAll(ATTRS)) out.push(a[1]);
  for (const part of html.split(/<\/?[a-zA-Z!][^>]*>/)) out.push(part);
  return out.map(s => norm(s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<')))
    .filter(s => VI.test(s.replace(/\{\d+\}/g, '')) && !/^https?:|gl_|\bvec[234]\b|texture2D|uniform |varying /.test(s));
}

function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const k in node) {
    const v = node[k];
    if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, visit));
    else if (v && typeof v.type === 'string' && k !== 'parent') walk(v, visit);
  }
}

export function extractJs(code) {
  const out = [];
  walk(parseAst(code), n => {
    if (n.type === 'Literal' && typeof n.value === 'string') out.push(...segments(n.value));
    else if (n.type === 'TemplateLiteral') {
      const s = n.quasis.map((q, i) => (q.value.cooked ?? q.value.raw) + (i < n.expressions.length ? `{${i}}` : '')).join('');
      out.push(...segments(s));
    }
  });
  return out;
}

export function extractHtml(code) {
  return segments(code.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, ''));
}

function files() {
  const list = [];
  const visit = dir => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) visit(p);
      else if (/\.js$/.test(f)) list.push(p);
    }
  };
  visit(join(ROOT, 'src'));
  for (const f of readdirSync(ROOT)) if (f.endsWith('.html')) list.push(join(ROOT, f));
  return list.filter(p => !SKIP.has(relative(ROOT, p).replace(/\\/g, '/')));
}

/** Tất cả khung (không trùng) kèm tệp đầu tiên chứa nó. */
export function allSkeletons() {
  const seen = new Map();
  for (const p of files()) {
    const code = readFileSync(p, 'utf8');
    const segs = p.endsWith('.html') ? extractHtml(code) : extractJs(code);
    for (const s of segs) if (!seen.has(s)) seen.set(s, relative(ROOT, p).replace(/\\/g, '/'));
  }
  return seen;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { EN } = await import('../src/i18n/en.js').catch(() => ({ EN: {} }));
  const all = allSkeletons();
  const missing = [...all].filter(([s]) => !(s in EN));
  if (process.argv.includes('--list')) for (const [s, f] of missing) console.log(JSON.stringify(s), '//', f);
  else console.log(`${all.size} khung chữ · đã dịch ${all.size - missing.length} · còn thiếu ${missing.length}`);
}
