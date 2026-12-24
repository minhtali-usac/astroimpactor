// Ô "Tìm địa danh": gợi ý tức thì từ danh bạ ngoại tuyến (gazetteer.js), nhận toạ độ gõ tay,
// và (khi người dùng nhấn Enter / chọn dòng 🌐) tra thêm trên OpenStreetMap Nominatim.
// Nominatim cấm tự động gợi ý theo từng phím gõ ⇒ chỉ gọi khi người dùng chủ động, tối đa 1 lần/giây, có bộ nhớ đệm.
import { searchPlaces, parseCoords, PLACES } from './gazetteer.js';
import { isEn } from './i18n.js';

const KIND_ICON = { cap: '★', city: '•', nat: '⛰', sea: '🌊', crater: '☄', osm: '🌐', coord: '⌖' };
const KIND_LABEL = { cap: 'Thủ đô', nat: 'Danh thắng', sea: 'Biển', crater: 'Hố va chạm' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const osmCache = new Map();
let lastOsm = 0;
async function searchOsm(q) {
  const key = q.trim().toLowerCase();
  if (osmCache.has(key)) return osmCache.get(key);
  const wait = 1100 - (performance.now() - lastOsm);
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastOsm = performance.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=${isEn ? 'en' : 'vi,en'}&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const out = (await res.json()).map(r => {
    const parts = String(r.display_name).split(', ');
    return { kind: 'osm', name: parts[0], sub: parts.slice(1).filter(Boolean).slice(-3).join(', '), lat: +r.lat, lng: +r.lon };
  }).filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng));
  osmCache.set(key, out);
  return out;
}

const local = p => ({
  kind: p.kind, lat: p.lat, lng: p.lng,
  name: isEn ? p.en : p.vi,
  sub: p.country ? p.country[isEn ? 1 : 0] : '',
});

/**
 * Gắn ô tìm kiếm.
 * @param {{input: HTMLInputElement, list: HTMLElement, dice?: HTMLElement, onPick: (place:{name:string,lat:number,lng:number,kind:string}) => void}} o
 */
export function mountPlaceSearch({ input, list, dice, onPick }) {
  let items = [], active = -1, query = '', osmState = 'idle', osmItems = [];

  function close() { list.classList.add('hidden'); input.setAttribute('aria-expanded', 'false'); active = -1; }

  function render() {
    const rows = [...items, ...osmItems];
    const canOsm = query.trim().length >= 2 && !parseCoords(query);
    if (!rows.length && !canOsm) return close();
    list.innerHTML = rows.map((r, i) => `
      <li role="option" id="ps-opt-${i}" data-i="${i}" class="ps-item${i === active ? ' on' : ''}" aria-selected="${i === active}">
        <span class="ps-ic" aria-hidden="true">${KIND_ICON[r.kind] ?? '•'}</span>
        <span class="ps-txt"><span class="ps-name" data-no-i18n>${esc(r.name)}</span>
        ${r.sub || KIND_LABEL[r.kind] ? `<span class="ps-sub"><span data-no-i18n>${esc(r.sub)}</span>${r.sub && KIND_LABEL[r.kind] ? ' · ' : ''}${KIND_LABEL[r.kind] ? `<span>${KIND_LABEL[r.kind]}</span>` : ''}</span>` : ''}</span>
        <span class="ps-ll">${r.lat.toFixed(2)}°, ${r.lng.toFixed(2)}°</span>
      </li>`).join('')
      + (canOsm ? `<li class="ps-osm${active === rows.length ? ' on' : ''}" id="ps-opt-${rows.length}" data-osm="1" role="option" aria-selected="${active === rows.length}">${
        osmState === 'loading' ? '<span>⏳ Đang tìm trên OpenStreetMap…</span>'
        : osmState === 'error' ? '<span>⚠️ Không kết nối được OpenStreetMap — thử lại</span>'
        : osmState === 'empty' ? '<span>Không tìm thấy trên OpenStreetMap</span>'
        : osmState === 'done' ? '<span class="ps-attr">Kết quả 🌐 từ © OpenStreetMap</span>'
        : `<span>🌐 Tìm “<b data-no-i18n>${esc(query.trim())}</b>” trên toàn thế giới <kbd>Enter</kbd></span>`}</li>` : '');
    list.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
    if (active >= 0) input.setAttribute('aria-activedescendant', `ps-opt-${active}`); else input.removeAttribute('aria-activedescendant');
  }

  function update() {
    query = input.value;
    osmState = 'idle'; osmItems = [];
    const c = parseCoords(query);
    items = c ? [{ kind: 'coord', name: isEn ? 'Coordinates' : 'Toạ độ', sub: '', lat: c.lat, lng: c.lng }] : searchPlaces(query, 8).map(local);
    active = items.length ? 0 : -1;
    render();
  }

  async function goOsm() {
    const q = query.trim();
    if (q.length < 2 || osmState === 'loading') return;
    osmState = 'loading'; render();
    try {
      const r = await searchOsm(q);
      if (input.value !== query) return; // người dùng đã gõ tiếp
      osmItems = r;
      osmState = r.length ? 'done' : 'empty';
      if (active < 0 && r.length) active = items.length;
    } catch { osmState = 'error'; }
    render();
  }

  function pick(i) {
    const r = [...items, ...osmItems][i];
    if (!r) return;
    input.value = r.kind === 'coord' ? `${r.lat.toFixed(3)}, ${r.lng.toFixed(3)}` : r.name;
    close();
    input.blur();
    onPick(r);
  }

  input.addEventListener('input', update);
  input.addEventListener('focus', () => { if (input.value.trim()) update(); });
  input.addEventListener('keydown', e => {
    const canOsm = query.trim().length >= 2 && !parseCoords(query);
    const n = items.length + osmItems.length + (canOsm ? 1 : 0); // dòng 🌐 cuối cùng cũng chọn được bằng phím
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!n) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      render();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Enter: chọn dòng đang sáng nếu khớp tốt; không có gì ⇒ tra OpenStreetMap
      if (active >= 0 && active < items.length + osmItems.length) pick(active); else goOsm();
    } else if (e.key === 'Escape') {
      if (!list.classList.contains('hidden')) { e.stopPropagation(); close(); }
    }
  });
  // mousedown (không phải click) để chọn trước khi ô nhập mất tiêu điểm
  list.addEventListener('mousedown', e => {
    const li = e.target.closest('li');
    if (!li) return;
    e.preventDefault();
    if (li.dataset.osm) goOsm(); else pick(+li.dataset.i);
  });
  list.addEventListener('mousemove', e => {
    const li = e.target.closest('li[data-i]');
    if (li && +li.dataset.i !== active) { active = +li.dataset.i; render(); }
  });
  input.addEventListener('blur', () => setTimeout(close, 120));

  dice?.addEventListener('click', () => {
    const pool = PLACES.filter(p => (p[5] ?? 'city') === 'city' || p[5] === 'cap');
    const p = pool[Math.floor(Math.random() * pool.length)];
    const r = { kind: p[5] ?? 'city', name: isEn ? p[1] : p[0], lat: p[2], lng: p[3] };
    input.value = r.name;
    close();
    onPick(r);
  });
}
