// ============================================================================
//  Trang 2 — Mô phỏng va chạm thiên thạch
//  Vật lý: src/lib/impact.js (Collins, Melosh & Marcus 2005)
//  Hiển thị: globe.gl — các vùng ảnh hưởng vẽ ĐÚNG bán kính thực trên mặt cầu.
// ============================================================================
import * as THREE from 'three';
import { computeImpact, energyComparison, TARGETS, effectiveMagnitude } from '../lib/impact.js';
import { geodesicRing, destination, haversineKm, normLng } from '../lib/geo.js';
import { HISTORIC_EVENTS, EVENT_GROUPS, COMPOSITIONS, CITIES } from '../lib/places.js';
import { mountPlaceSearch } from '../lib/placesearch.js';
import { createEarthGlobe, isLand, landReady, MAX_SCARS } from '../lib/globe.js';
import * as fmt from '../lib/format.js';
import { initBuddy } from '../mascot/buddy.js';
import { sfx, bindSoundToggle } from '../lib/sfx.js';
import { initDebug } from '../lib/debug.js';
import { report, markSeen, recordPrediction, onMissionDone } from '../lib/learn.js';
import { tr, isEn } from '../lib/i18n.js';
import { loadPopulation as loadPopGrid, populationWithin as popWithin, populationPoints } from '../lib/population.js';
import { loadJpl, vAtmFromInf, oddsText, fetchedText, shortName } from '../lib/jpl.js';
import { mountTopbar, initTooltips, initRanges, paintRange, initCollapsibles, initModals, openModal, toast, loader as makeLoader } from '../lib/ui.js';

mountTopbar('impact', `<a class="hbtn" id="advBtn" href="./advanced.html" title="Chế độ nâng cao: ảnh vệ tinh + địa hình 3D thật, phóng tới tận thành phố"><span aria-hidden="true">🌐</span><span class="lbl">3D nâng cao</span></a><button type="button" class="hbtn" id="presentBtn" title="Chế độ trình chiếu (phím F)"><span aria-hidden="true">▶</span><span class="lbl">Trình chiếu</span></button>`, {
  question: 'Điều gì quyết định sức tàn phá?',
  tour: [
  { title: 'Chào mừng tới Destroyer', text: 'Ở đây bạn tự tạo một vụ va chạm rồi xem hậu quả, tính theo mô hình khoa học của Collins, Melosh và Marcus (2005).' },
  { sel: '#placeSearch', title: 'Tìm địa danh để nhắm', text: 'Gõ tên một thành phố, quốc gia, danh thắng hay toạ độ (có dấu hoặc không) rồi chọn — điểm rơi nhảy tới đó ngay. Nút 🎲 chọn ngẫu nhiên một thành phố.' },
  { sel: '#events', up: '.section', title: 'Bắt đầu từ sự kiện có thật', text: 'Chọn Chelyabinsk, Tunguska hay Chicxulub để tái hiện. Mỗi sự kiện đã điền sẵn kích thước, vận tốc, vị trí.' },
  { sel: '#iDiameter', up: '.section', title: 'Tự chỉnh thiên thạch', text: 'Đổi đường kính, thành phần (khối lượng riêng), vận tốc và góc rơi. Thử chỉ đổi một thông số mỗi lần để thấy nó quan trọng thế nào.' },
  { sel: '#iLat', up: '.section', title: 'Chọn nơi rơi', text: 'Nhấp lên quả địa cầu hoặc nhập toạ độ. Đất liền hay biển được nhận diện tự động; rơi xuống biển có thêm sóng thần.' },
  { sel: '#launch', title: 'Đoán rồi thả', text: 'Bấm Thả thiên thạch. Trước đó trang hỏi bạn đoán thử kết quả: đoán trước giúp nhớ lâu hơn, không có điểm trừ.' },
  { sel: '#resultPanel', title: 'Đọc kết quả', text: 'Năng lượng, hố, quả cầu lửa, sóng xung kích, động đất, dân số trong từng vùng. Nhấp vào một vùng để ẩn hoặc hiện nó trên bản đồ.' },
  { sel: '#share', title: 'Chia sẻ kịch bản', text: 'Sao chép đường dẫn chứa đúng các thông số bạn vừa chọn để gửi cho bạn bè hoặc cả lớp.' },
  { sel: '#presentBtn', title: 'Trình chiếu cho lớp học', text: 'Chế độ trình chiếu (phím F) kể lại vụ va chạm theo từng bước, chữ to, hợp để chiếu lên màn hình.' },
  { sel: '#advBtn', title: '3D nâng cao', text: 'Ảnh vệ tinh và địa hình 3D thật: phóng tới tận thành phố của bạn và xem hố lõm vào mặt đất.' },
  { sel: '#journeyBtn', title: 'Nhiệm vụ & huy hiệu', text: 'Mỗi trang có vài nhiệm vụ nhỏ. Làm xong sẽ nhận huy hiệu, tiến độ được lưu ngay trên máy bạn.' },
  { sel: '#glossaryBtn', title: 'Bảng thuật ngữ', text: 'Gặp chữ có gạch chân chấm thì rê chuột (hoặc chạm) để xem giải thích. Bảng này gom đủ các khái niệm.' },
  { sel: '#mascot', title: 'Bạn đồng hành', text: 'Bấm vào chú chó để làm câu hỏi nhanh, đọc khái niệm chính của trang hoặc tắt lời nhắc.' },
  { sel: '#helpBtn', title: 'Xem lại lúc nào cũng được', text: 'Nút Trợ giúp (phím ?) có tóm tắt cách dùng và nút mở lại hướng dẫn này. Chúc bạn khám phá vui!' },
  ],
  help: `<ul class="about-list">
  <li><span>①</span><div><b>Chọn một sự kiện lịch sử</b> (Chelyabinsk, Tunguska, Chicxulub…) để tái hiện, hoặc tự nhập thông số.</div></li>
  <li><span>②</span><div><b>Thiên thạch:</b> đường kính, thành phần (khối lượng riêng), vận tốc vào khí quyển và góc so với mặt đất.</div></li>
  <li><span>③</span><div><b>Vị trí:</b> nhấp lên quả địa cầu hoặc gõ tên nơi muốn nhắm vào ô 🎯 Tìm địa danh; bề mặt (đất liền/đại dương) được nhận diện tự động.</div></li>
  <li><span>☄</span><div><b>Thả thiên thạch</b> để xem hoạt cảnh và các vùng ảnh hưởng vẽ đúng bán kính thật. Nhấp vào từng vùng trong bảng kết quả để ẩn/hiện.</div></li>
  <li><span>📐</span><div>Nút <b>Phương pháp & công thức</b> trình bày mô hình Collins, Melosh &amp; Marcus (2005) và các giới hạn của nó.</div></li>
</ul>`,
});
initTooltips();
initModals();
initCollapsibles();
const load = makeLoader();

// ---------------------------------------------------------------------------
//  Trạng thái & điều khiển
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const els = {
  diameter: $('iDiameter'), unit: $('iUnit'), comp: $('iComp'), vel: $('iVel'), angle: $('iAngle'),
  lat: $('iLat'), lng: $('iLng'), depth: $('iDepth'), target: $('iTarget'),
};
const state = { popLayer: true, density: 2750, target: 'water', targetAuto: true, layers: {}, result: null, landed: false, scenario: null };

els.comp.innerHTML = COMPOSITIONS.map(c => `<option value="${c.rho}" ${c.rho === 2750 ? 'selected' : ''}>${c.label} — ${fmt.num(c.rho)} kg/m³</option>`).join('')
  + `<option value="custom">Tuỳ chỉnh…</option>`;

const params = () => ({
  diameter: Math.max(0.1, +els.diameter.value || 1) * (els.unit.value === 'km' ? 1000 : 1),
  density: state.density,
  velocity: +els.vel.value,
  angle: +els.angle.value,
  target: state.target,
  waterDepth: +els.depth.value,
  lat: THREE.MathUtils.clamp(+els.lat.value || 0, -90, 90),
  lng: normLng(+els.lng.value || 0),
});

function setTarget(t, auto = false) {
  state.target = t;
  state.targetAuto = auto;
  els.target.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === t));
  $('depthField').classList.toggle('hidden', t !== 'water');
}
function detectSurface() {
  const p = params();
  const land = isLand(p.lat, p.lng);
  if (land === null) { $('iSurfaceAuto').textContent = ''; return; }
  $('iSurfaceAuto').textContent = land ? 'tự nhận diện: đất liền' : 'tự nhận diện: đại dương';
  if (!land && state.target !== 'water') setTarget('water', true);
  if (land && state.target === 'water') setTarget('sedimentary', true);
}

function syncLabels() {
  $('iVelOut').textContent = `${fmt.num(+els.vel.value, 1)} km/s`;
  $('iAngleOut').textContent = `${els.angle.value}°`;
  $('iDepthOut').textContent = `${fmt.num(+els.depth.value)} m`;
  $('iDensityOut').textContent = `${fmt.num(state.density)} kg/m³`;
}

els.comp.addEventListener('change', () => {
  if (els.comp.value === 'custom') {
    const v = Number(prompt(tr('Khối lượng riêng (kg/m³):'), state.density));
    if (Number.isFinite(v) && v >= 300 && v <= 9000) state.density = v;
    els.comp.value = [...els.comp.options].some(o => +o.value === state.density) ? String(state.density) : 'custom';
  } else state.density = +els.comp.value;
  onParamChange();
});
els.target.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { setTarget(b.dataset.v); onParamChange(); } });
[els.diameter, els.unit, els.vel, els.angle, els.depth].forEach(el => el.addEventListener('input', onParamChange));
[els.lat, els.lng].forEach(el => el.addEventListener('change', () => { detectSurface(); updateTargetMarker(); onParamChange(); }));

// ---------------------------------------------------------------------------
//  Dân số: lưới WorldPop 2020 toàn cầu (ô 1/8°, ~7,8 tỷ người), tính theo diện tích
// ---------------------------------------------------------------------------
let POP = null;
async function loadPopulation() { POP = await loadPopGrid(); }
const populationWithin = (lat, lng, radiiKm) => popWithin(POP, lat, lng, radiiKm);

// ---------------------------------------------------------------------------
//  Quả địa cầu
// ---------------------------------------------------------------------------
const G = createEarthGlobe($('globe'), { renderHtml: renderHtml });
const { world, R } = G;
world.pointOfView({ lat: 14, lng: 110, altitude: 2.2 }, 0);

function renderHtml(d) {
  const el = document.createElement('div');
  if (d.kind === 'event') {
    el.className = 'g-event';
    el.innerHTML = `<div class="pin" title="${d.name}"></div><div class="tag">${d.name}</div>`;
    el.querySelector('.pin').addEventListener('click', e => { e.stopPropagation(); runEvent(d.id); });
  } else if (d.kind === 'target') {
    el.className = 'g-target';
    el.innerHTML = '<i></i><i></i><i></i><i></i>';
  } else if (d.kind === 'zone') {
    el.className = 'g-zone';
    el.style.color = d.color; el.style.border = `1px solid ${d.color}`;
    el.textContent = d.text;
  }
  return el;
}

let zoneLabels = [];
function refreshHtml() {
  const p = params();
  G.setExtraHtml([
    ...HISTORIC_EVENTS.map(e => ({ ...e, kind: 'event', alt: 0.012 })),
    { kind: 'target', lat: p.lat, lng: p.lng, alt: 0.006 },
    ...zoneLabels,
  ]);
}
function updateTargetMarker() { refreshHtml(); }

function pickLocation({ lat, lng }) {
  lastPick = performance.now();
  state.observer = null; // điểm quan sát mặc định: thành phố gần điểm rơi nhất
  if (anim) return;
  els.lat.value = lat.toFixed(3); els.lng.value = lng.toFixed(3);
  state.scenario = null; $('scenarioName').textContent = 'Kịch bản tuỳ chỉnh';
  document.querySelectorAll('#events .chip').forEach(c => c.classList.remove('on'));
  detectSurface(); clearImpact(); refreshHtml(); onParamChange();
}
world.onGlobeClick(pickLocation);
// Tìm địa danh: chọn xong thì nhắm điểm rơi vào đó và quay quả địa cầu tới
mountPlaceSearch({
  input: $('iPlace'), list: $('placeList'), dice: $('placeRandom'),
  onPick(pl) {
    if (anim) { toast('Đang mô phỏng', 'Đợi vụ va chạm kết thúc rồi chọn nơi khác.', 'warn'); return; }
    pickLocation(pl);
    $('scenarioName').innerHTML = `🎯 <span data-no-i18n></span>`;
    $('scenarioName').lastChild.textContent = pl.name;
    world.pointOfView({ lat: pl.lat, lng: pl.lng, altitude: Math.max(1.2, Math.min(2.2, world.pointOfView().altitude)) }, 1000);
  },
});
// các lớp vẽ đè (vùng ảnh hưởng, chấm đảo) chặn sự kiện nhấp của quả địa cầu ⇒ chuyển tiếp toạ độ
world.onPolygonClick((_, __, c) => c && pickLocation(c));
world.onPointClick((_, __, c) => c && pickLocation(c));
// globe.gl chỉ biết vật dưới con trỏ sau vài khung hình: chạm/nhấp ngay mà chưa rê chuột (điện thoại, sau khi
// vừa vẽ lại các vùng) thì lần nhấp đầu bị bỏ qua ⇒ tự quy đổi điểm nhấp ra toạ độ nếu globe.gl không xử lý
let lastPick = 0;
{
  const cv = world.renderer().domElement;
  let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  cv.addEventListener('pointerup', e => {
    if (!down || e.button !== 0) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), long = performance.now() - down.t;
    down = null;
    if (moved > 6 || long > 600) return; // kéo để xoay, không phải nhấp
    const t0 = performance.now(), r = cv.getBoundingClientRect();
    setTimeout(() => {
      if (lastPick >= t0 || anim) return;
      const c = world.toGlobeCoords(e.clientX - r.left, e.clientY - r.top);
      if (c) pickLocation(c);
    }, 160);
  });
}

// ---------------------------------------------------------------------------
//  Vùng ảnh hưởng
// ---------------------------------------------------------------------------
function zonesFrom(r) {
  const Z = [];
  if (r.water) Z.push({ id: 'cavity', label: 'Khoang nước bị khoét', radius: r.water.cavityDiameter / 2, color: '#9fd8ff', fill: 'rgba(20,60,120,0.75)', desc: `sâu tới ${fmt.dist(Math.min(r.water.depth, r.water.cavityDiameter / 2.8))}` });
  if (r.crater) Z.push({ id: 'crater', label: `Hố ${r.crater.seafloor ? 'đáy biển' : 'va chạm'} (${r.crater.type === 'complex' ? 'phức tạp' : 'đơn giản'})`, radius: r.crater.diameter / 2, color: '#b5651d', fill: 'rgba(60,30,12,0.85)', desc: `sâu ${fmt.dist(r.crater.depth)}` });
  if (r.fireballRadius > 0) Z.push({ id: 'fireball', label: 'Quả cầu lửa', radius: r.fireballRadius, color: '#fff1b8', fill: 'rgba(255,240,190,0.55)', desc: 'mọi thứ bốc hơi' });
  for (const t of r.thermal) Z.push({ id: t.id, label: t.label, radius: t.radius, color: t.color, fill: null, group: 'thermal', desc: `nhiệt lượng ≥ ${fmt.sig(t.threshold / 1e6)} MJ/m²` });
  for (const b of r.blast) Z.push({ id: b.id, label: `${b.psi} psi — ${b.label}`, radius: b.radius, color: b.color, fill: null, group: 'blast', desc: `gió ${fmt.num(b.wind * 3.6)} km/h` });
  if (r.water) {
    const r10 = (r.water.rimWaveAmplitude * (r.water.cavityDiameter / 2)) / 10;
    if (r.water.rimWaveAmplitude > 10) Z.push({ id: 'tsunami', label: 'Sóng thần cao ≥ 10 m', radius: r10, color: '#4da3ff', fill: null, group: 'tsunami', desc: `sóng tại mép ${fmt.dist(r.water.rimWaveAmplitude)}` });
  }
  return Z.filter(z => z.radius > 1);
}
const DEFAULT_LAYERS = { cavity: true, crater: true, fireball: true, op20: true, op5: true, op1: true, th3: false, th2: false, th1: true, tsunami: true };

function drawZones() {
  const r = state.result, p = r?.p;
  document.body.classList.toggle('zones-on', !!(r && state.landed));
  if (!r || !state.landed) { world.polygonsData([]); world.hexBinPointsData([]); zoneLabels = []; refreshHtml(); return; }
  drawPopHex(r);
  const zones = r.zones.filter(z => state.layers[z.id] ?? DEFAULT_LAYERS[z.id]).sort((a, b) => b.radius - a.radius);
  const polys = zones.map((z, i) => {
    const km = Math.min(z.radius / 1000, 15000);
    const jitter = (z.id === 'crater' || z.id === 'cavity') ? (th => 1 + 0.04 * Math.sin(5 * th + 1) + 0.03 * Math.sin(11 * th)) : null;
    return {
      type: 'Feature', properties: { ...z, alt: 0.0015 + i * 0.0015 },
      geometry: { type: 'Polygon', coordinates: [geodesicRing(p.lat, p.lng, km, km > 2000 ? 180 : 120, jitter)] },
    };
  });
  world.polygonsData(polys);
  zoneLabels = zones.filter(z => z.radius > 3000 && z.id.startsWith('op')).map(z => {
    const [lng, lat] = destination(p.lat, p.lng, Math.PI * 0.25, Math.min(z.radius / 1000, 15000) / 6371);
    return { kind: 'zone', lat, lng, alt: 0.003, color: z.color, text: z.id.startsWith('op') ? `${z.label.split(' —')[0]}` : z.label };
  });
  refreshHtml();
}
world
  .polygonsTransitionDuration(400)
  .polygonGeoJsonGeometry('geometry')
  .polygonAltitude(d => d.properties.alt)
  // Vùng rất lớn (> 1.500 km) chỉ vẽ viền: tô kín đa giác khổng lồ trên mặt cầu gây vệt răng cưa
  // Hố / quả cầu lửa đã có vết tàn phá vẽ thẳng lên bề mặt ⇒ chỉ giữ viền để không che mất
  .polygonCapColor(d => d.properties.radius > 1_500_000 || SCAR_ZONES.has(d.properties.id) || state.landed ? 'rgba(0,0,0,0)' : hexA(d.properties.color, 0.08))
  .polygonSideColor(() => 'rgba(0,0,0,0)')
  .polygonStrokeColor(d => d.properties.color)
  .polygonLabel(d => `<div class="g-tip"><b>${d.properties.label}</b><br>bán kính ${fmt.dist(d.properties.radius)}</div>`)
  .ringColor(d => d.color)
  .ringMaxRadius('maxR').ringPropagationSpeed('speed').ringRepeatPeriod('repeat').ringAltitude(0.003);

const SCAR_ZONES = new Set(['crater', 'cavity', 'fireball']);
// ---------------------------------------------------------------------------
//  Lớp dân cư dạng lục giác: cột cao theo số dân, màu theo mức tàn phá
// ---------------------------------------------------------------------------
function popZoneOf(r, dkm) {
  const z = r.zones.filter(z => (z.group === 'blast' || z.group === 'thermal' || z.id === 'fireball' || z.id === 'crater') && z.radius / 1000 >= dkm)
    .sort((a, b) => a.radius - b.radius)[0];
  return z || null;
}
function drawPopHex(r) {
  const p = r.p;
  if (!POP || !state.popLayer) { world.hexBinPointsData([]); return; }
  const outer = Math.max(0, ...r.zones.filter(z => z.group === 'blast' || z.group === 'thermal').map(z => z.radius)) / 1000;
  if (outer < 1) { world.hexBinPointsData([]); return; }
  // ô lục giác H3 to/nhỏ theo bán kính vùng ảnh hưởng (cạnh ≈ 160 / 60 / 22 / 8,5 / 3,2 km);
  // điểm dân cư được gộp về cỡ ~1/3 cạnh lục giác cho nhẹ
  const res = outer > 3000 ? 2 : outer > 800 ? 3 : outer > 200 ? 4 : outer > 60 ? 5 : 6;
  const pts = populationPoints(POP, p.lat, p.lng, outer, [0, 0, 55, 28, 0, 0, 0][res]);
  const maxW = Math.max(1, ...pts.map(q => q.n));
  const hz = new Map();
  world
    .hexBinResolution(res).hexBinMerge(false).hexTransitionDuration(600).hexMargin(0.15)
    .hexBinPointLat('lat').hexBinPointLng('lng').hexBinPointWeight('n')
    .hexAltitude(h => 0.004 + 0.06 * Math.log1p(h.sumWeight) / Math.log1p(maxW))
    .hexTopColor(h => { const z = zoneFor(h); return z ? hexA(z.color, 0.95) : 'rgba(200,200,200,0.8)'; })
    .hexSideColor(h => { const z = zoneFor(h); return z ? hexA(z.color, 0.45) : 'rgba(200,200,200,0.3)'; })
    .hexLabel(h => {
      const c = centerOf(h), d = haversineKm(p.lat, p.lng, c.lat, c.lng), z = zoneFor(h);
      return `<div class="g-tip"><b>👥 ${fmt.people(h.sumWeight)}</b> người<br>cách tâm ${fmt.num(d)} km${z ? `<br>${z.label}` : ''}</div>`;
    })
    .hexBinPointsData(pts);
  // tâm ô = trung bình các điểm dân cư theo trọng số
  function centerOf(h) {
    let la = 0, ln = 0, w = 0;
    for (const q of h.points) { la += q.lat * q.n; ln += q.lng * q.n; w += q.n; }
    return { lat: la / (w || 1), lng: ln / (w || 1) };
  }
  function zoneFor(h) {
    if (!hz.has(h.h3Idx)) { const c = centerOf(h); hz.set(h.h3Idx, popZoneOf(r, haversineKm(p.lat, p.lng, c.lat, c.lng))); }
    return hz.get(h.h3Idx);
  }
}
world.onHexClick((_, __, c) => c && pickLocation(c));

function hexA(hex, a) {
  const c = new THREE.Color(hex);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}

// ---------------------------------------------------------------------------
//  Bảng kết quả
// ---------------------------------------------------------------------------
/** Khoảng cách (km) tới đất liền gần nhất: dò theo 36 hướng, bước tăng dần (đủ cho ước lượng sóng thần). */
function nearestLandKm(lat, lng) {
  if (isLand(lat, lng) === null) return null;
  const steps = [];
  for (let d = 5; d <= 4000; d *= 1.12) steps.push(d);
  for (const d of steps) {
    for (let b = 0; b < 36; b++) {
      const [lo, la] = destination(lat, lng, (b / 36) * 2 * Math.PI, d / 6371);
      if (isLand(la, lo)) return d;
    }
  }
  return null;
}

/** Thành phố để chọn làm "điểm quan sát": gần nhất trước, luôn có Hà Nội và TP.HCM. */
function observerOptions(p) {
  const all = CITIES.map(c => ({ ...c, d: haversineKm(p.lat, p.lng, c.lat, c.lng) })).sort((a, b) => a.d - b.d);
  const pick = all.slice(0, 8);
  for (const n of ['Hà Nội', 'TP. Hồ Chí Minh']) if (!pick.some(c => c.name === n)) pick.push(all.find(c => c.name === n));
  return pick;
}

/** Diễn biến tại một điểm quan sát, xếp theo thời điểm từng hậu quả ập tới. */
function observerTimeline(r, c) {
  const x = r.effectsAt(Math.max(c.d, 0.01) * 1000);
  const ev = [];
  if (x.fireballVisible) ev.push({ t: 0, ic: '🔥', h: 'Nằm trong quả cầu lửa', b: 'Mọi thứ bị thiêu rụi ngay lập tức.' });
  else if (x.thermal > 1e4) ev.push({ t: 0, ic: '☀️', h: 'Chớp sáng & sức nóng', b: `Nhiệt lượng ${fmt.sig(x.thermal / 1e6)} MJ/m² — ${x.thermalLevel ? `<b>${x.thermalLevel.label.toLowerCase()}</b> với da trần` : 'chưa đủ gây bỏng'}.` });
  if (x.mercalli && x.mercalli.roman !== '—') ev.push({ t: x.seismicArrival, ic: '🌋', h: `Rung chấn cấp ${x.mercalli.roman} (<span data-term="mercalli">Mercalli</span>)`, b: `Như động đất M ${fmt.num(x.seismicMagnitude, 1)} ngay dưới chân: ${x.mercalli.text}` });
  if (x.ejectaThickness > 1e-4 && x.ejectaArrival) ev.push({ t: x.ejectaArrival, ic: '🪨', h: '<span data-term="ejecta">Mưa đất đá</span>', b: `Phủ một lớp dày ${fmt.small(x.ejectaThickness)}${x.ejectaFragment ? `, mảnh trung bình cỡ ${fmt.small(x.ejectaFragment)}` : ''}.` });
  const psi = x.overpressure / 6894.76;
  if (psi >= 0.1) ev.push({ t: x.blastArrival, ic: '💨', h: '<span data-term="shock">Sóng xung kích</span>', b: `Áp suất dư ${fmt.sig(x.overpressure / 1000)} kPa, gió giật ${fmt.num(x.wind)} m/s (${fmt.num(x.wind * 3.6)} km/h) — ${x.blastLevel ? x.blastLevel.label.toLowerCase() : psi >= 0.5 ? 'kính có thể nứt' : 'chỉ nghe tiếng nổ lớn'}${x.wind > 62 ? '; ~90% cây đổ' : x.wind > 40 ? '; ~30% cây đổ' : ''}.` });
  if (r.water && x.tsunami > 0.5) ev.push({ t: x.tsunamiArrival, ic: '🌊', h: '<span data-term="vandorn">Sóng thần</span> (nếu ở ven biển)', b: `Biên độ ngoài khơi tối đa ~${fmt.dist(x.tsunami)}. Đây là cận trên: sóng do va chạm có thể vỡ ngay trên thềm lục địa.` });
  return ev.sort((a, b) => a.t - b.t);
}

const seismicWord = M => M < 4 ? 'nhẹ' : M < 5 ? 'nhẹ, cảm nhận rõ' : M < 6 ? 'trung bình' : M < 7 ? 'mạnh' : M < 8 ? 'rất mạnh' : 'cực mạnh';

function observerHtml(r, p) {
  const opts = observerOptions(p);
  const c = opts.find(o => o.name === state.observer) ?? opts[0];
  const ev = observerTimeline(r, c);
  return `<div class="section obs">
    <div class="section-title">Nếu bạn đứng ở… <span class="info" data-tip-title="Hậu quả tại một điểm" data-tip="Mỗi hậu quả lan đi với tốc độ khác nhau: ánh sáng tới ngay, sóng địa chấn ~5 km/s, đất đá bay theo đường đạn, sóng xung kích ~330 m/s (Collins và cs. 2005, Eq. 41–64)."></span></div>
    <select id="obsSel" class="obs-sel">${opts.map(o => `<option value="${o.name}" ${o === c ? 'selected' : ''}>${o.name} · cách ${fmt.num(o.d)} km</option>`).join('')}</select>
    ${ev.length ? `<ol class="obs-tl">${ev.map(e => `<li><span class="t">${e.t < 1 ? 'tức thì' : '+' + fmt.duration(e.t)}</span><span class="ic">${e.ic}</span><div><b>${e.h}</b><p>${e.b}</p></div></li>`).join('')}</ol>`
      : `<p class="muted">Ở ${c.name} hầu như không cảm nhận được gì — quá xa để chịu ảnh hưởng.</p>`}
  </div>`;
}

function renderResults() {
  const r = state.result, p = r.p;
  const cmp = energyComparison(r.energyMt);
  const hiroshima = r.energyMt / 0.015;
  const radiiKm = r.zones.map(z => z.radius / 1000);
  const pops = populationWithin(p.lat, p.lng, radiiKm);
  r.zones.forEach((z, i) => { z.pop = pops[i]; });
  const outer = Math.max(...r.zones.filter(z => z.group === 'blast' || z.group === 'thermal').map(z => z.radius), 0) / 1000;
  const hitCities = CITIES.map(c => ({ ...c, d: haversineKm(p.lat, p.lng, c.lat, c.lng) })).filter(c => c.d <= outer).sort((a, b) => a.d - b.d);
  const levelOf = dkm => { const z = r.zones.filter(z => z.radius / 1000 >= dkm).sort((a, b) => a.radius - b.radius)[0]; return z ? z.label : ''; };

  const kind = r.isAirburst
    ? `<div class="hero air"><div class="k"><span data-term="airburst">Nổ trên không</span> ở độ cao</div><div class="v">${fmt.num(r.airburstAlt / 1000, 1)} km</div><div class="c">Thiên thạch vỡ vụn ở ${fmt.num(r.breakupAlt / 1000, 1)} km và bùng nổ trước khi chạm đất — <b>không tạo hố</b>.</div></div>`
    : `<div class="hero"><div class="k">${p.target === 'water' ? 'Rơi xuống đại dương' : 'Va chạm mặt đất'} với vận tốc</div><div class="v">${fmt.num(r.impactVelocity / 1000, 1)} km/s</div><div class="c">${r.intact ? 'Thiên thạch đủ bền, xuyên qua khí quyển gần như nguyên vẹn.' : `Vỡ vụn ở ${fmt.num(r.breakupAlt / 1000, 1)} km nhưng các mảnh vẫn chạm đất.`}</div></div>`;

  const shockArrival = hitCities.length ? (() => { const c = hitCities[0]; return `Sóng xung kích tới <b>${c.name}</b> (cách ${fmt.num(c.d)} km) sau khoảng <b>${fmt.num(c.d / 0.34 / 60, 0)} phút</b>.`; })() : '';

  $('results').innerHTML = `
    ${state.landed ? predictHtml() : ''}
    ${state.landed ? '' : `<div class="note" style="margin-top:10px">Kết quả <b>dự kiến</b> · bấm <b>☄️ Thả thiên thạch</b> để xem trên bản đồ</div>`}
    <div class="hero" style="background:linear-gradient(135deg,rgba(139,123,255,.14),rgba(94,231,255,.06));border-color:rgba(139,123,255,.35)">
      <div class="k">Năng lượng giải phóng <span data-term="mt">(TNT)</span></div>
      <div class="v" style="color:#d6ceff">${fmt.energy(r.energyMt)}</div>
      <div class="c">≈ ${fmt.sig(hiroshima)} lần bom Hiroshima · ${cmp.ratio >= 0.67 && cmp.ratio <= 1.5 ? 'tương đương' : cmp.ratio < 1 ? `bằng ${fmt.sig(cmp.ratio * 100)}%` : `gấp ${fmt.sig(cmp.ratio)} lần`} ${cmp.label}</div>
    </div>
    ${kind}
    ${state.landed ? `<div class="scar-key">
      ${r.crater || r.water ? `<span><i style="background:${r.water ? '#0a1a3a' : '#2a1a10'};border-color:${r.water ? '#cfe6ff' : '#8a6a50'}"></i>${r.water ? 'Khoang nước' : 'Hố va chạm'}</span>` : ''}
      <span><i style="background:#0b0806;box-shadow:inset 0 0 0 2px #ff6a1a"></i>Cháy rụi</span>
      <span><i style="background:#4a3020"></i>Đổ sập (5 psi)</span>
      <span><i style="background:#8f8678"></i>Phủ tro (1 psi)</span>
      <label class="pop-toggle"><input type="checkbox" id="popLayer" ${state.popLayer ? 'checked' : ''}> Cột lục giác dân cư <small>(cao = đông dân, màu = mức tàn phá)</small></label>
      <em>${scars.length} / ${MAX_SCARS} hố trên bản đồ — thả tiếp để so sánh, bấm <b>↺ Xoá hết</b> để làm lại.</em>
      ${state.scarBoosted ? '<em>Vết được phóng đại để dễ nhìn — vòng viền là bán kính thật.</em>' : ''}
    </div>` : ''}
    <div class="section">
      <div class="section-title">Diễn biến</div>
      <div class="timeline">
        <div><b>Vào khí quyển</b> ở ${fmt.num(p.velocity, 1)} km/s, khối lượng ${fmt.sig(r.mass / 1000)} tấn</div>
        ${r.breakupAlt ? `<div><b>Vỡ vụn</b> ở ${fmt.num(r.breakupAlt / 1000, 1)} km (áp suất khí động vượt độ bền ${fmt.sig(r.strength / 1e6)} MPa)</div>` : ''}
        <div><b>${r.isAirburst ? 'Bùng nổ' : 'Chạm ' + (p.target === 'water' ? 'mặt nước' : 'đất')}</b>${r.water ? ` — khoét khoang nước rộng ${fmt.dist(r.water.cavityDiameter)}` : ''}${r.crater ? ` — tạo hố ${r.crater.seafloor ? 'đáy biển ' : ''}${fmt.dist(r.crater.diameter)}` : (r.water ? '; nước hãm thiên thạch, không tạo hố đáy biển đáng kể' : '')}</div>
        ${shockArrival ? `<div>${shockArrival}</div>` : ''}
      </div>
    </div>
    <div class="section">
      <div class="section-title">Vùng ảnh hưởng <span class="info" data-tip-title="Bật/tắt lớp" data-tip="Nhấp vào từng vùng để ẩn/hiện trên bản đồ. Dân số tính theo lưới WorldPop 2020 (ô ~14 km), lấy phần diện tích nằm trong mỗi vòng."></span></div>
      ${r.zones.length ? r.zones.map(z => `
        <div class="zone ${(state.layers[z.id] ?? DEFAULT_LAYERS[z.id]) ? '' : 'off'}" data-z="${z.id}">
          <span class="sw" style="background:${z.fill ?? hexA(z.color, 0.35)};border:2px solid ${z.color}"></span>
          <span>${z.label}</span><span class="r">${fmt.dist(z.radius)}</span>
          <span class="sub"><span>${z.desc}</span><span>👥 ${fmt.people(z.pop)}</span></span>
        </div>`).join('') : '<div class="muted">Không có vùng ảnh hưởng đáng kể ở mặt đất.</div>'}
    </div>
    ${hitCities.length ? `<div class="section"><div class="section-title">Thành phố trong vùng ảnh hưởng</div>
      <div class="cities">${hitCities.slice(0, 18).map(c => `<span class="${c.vn ? 'vn' : ''}" title="${levelOf(c.d)}">${c.name} · ${fmt.num(c.d)} km</span>`).join('')}</div></div>` : ''}
    ${observerHtml(r, p)}
    <div class="section">
      <div class="section-title">Số liệu khác</div>
      <div class="stat-grid">
        ${r.crater ? `<div class="stat"><div class="k"><span data-term="complex">Đường kính hố</span> <small>(${r.crater.type === 'complex' ? 'phức tạp' : 'đơn giản'})</small></div><div class="v">${fmt.dist(r.crater.diameter)}</div></div>
        <div class="stat"><div class="k">Độ sâu hố</div><div class="v">${fmt.dist(r.crater.depth)}</div></div>` : ''}
        ${r.seismicMagnitude ? `<div class="stat" data-tip="Độ lớn động đất tương đương do sóng địa chấn từ vụ va chạm (Eq. 40)."><div class="k">Động đất</div><div class="v">M ${fmt.num(r.seismicMagnitude, 1)} <small>${seismicWord(r.seismicMagnitude)}</small></div></div>` : ''}
        <div class="stat" data-tip="Khoảng thời gian trung bình giữa hai va chạm có năng lượng tương tự trên Trái Đất (Eq. 3)."><div class="k"><span data-term="recurrence">Tần suất</span></div><div class="v" style="font-size:14px">1 lần / ${fmt.years(r.recurrenceYears)}</div></div>
        ${r.fireballRadius ? `<div class="stat"><div class="k"><span data-term="fireball">Quả cầu lửa</span></div><div class="v">${fmt.dist(r.fireballRadius)}</div></div>` : ''}
        ${r.water ? (() => {
          const coast = nearestLandKm(p.lat, p.lng);
          const tip = 'Biên độ ngoài khơi giảm ~1/r, sóng dài đi với tốc độ √(g·h). Đây là cận trên: Collins và cs. (2005) cố ý không tính sóng thần vì sóng do va chạm có bước sóng ngắn, dễ vỡ trên thềm lục địa (hiệu ứng Van Dorn).';
          return coast ? `<div class="stat" data-tip="${tip}"><div class="k">Bờ gần nhất ~${fmt.num(coast)} km</div><div class="v">≤ ${fmt.dist(r.water.waveAt(coast * 1000))}</div><div class="k">sóng tới sau ${fmt.duration(coast * 1000 / Math.sqrt(9.81 * p.waterDepth))}</div></div>`
            : `<div class="stat" data-tip="${tip}"><div class="k">Sóng thần cách 1.000 km</div><div class="v">≤ ${fmt.dist(r.water.waveAt(1_000_000))}</div></div>`;
        })() : ''}
      </div>
    </div>
    <div class="section"><button class="btn btn-block" id="methodBtn">📐 Phương pháp & công thức</button></div>`;

  $('methodBtn').addEventListener('click', () => openModal('methodModal'));
  $('obsSel')?.addEventListener('change', e => { state.observer = e.target.value; renderResults(); });
  $('popLayer')?.addEventListener('change', e => { state.popLayer = e.target.checked; drawPopHex(r); });
  $('results').querySelectorAll('.zone').forEach(el => el.addEventListener('click', () => {
    const id = el.dataset.z;
    state.layers[id] = !(state.layers[id] ?? DEFAULT_LAYERS[id]);
    el.classList.toggle('off', !state.layers[id]);
    drawZones();
  }));
}

let renderTimer = 0;
let dog = null;
function onParamChange() {
  syncLabels();
  const p = params();
  const r = computeImpact(p);
  r.p = p;
  r.zones = zonesFrom(r);
  state.result = r;
  if (state.landed) { state.landed = false; world.polygonsData([]); world.hexBinPointsData([]); zoneLabels = []; refreshHtml(); }
  clearTimeout(renderTimer);
  renderTimer = setTimeout(renderResults, 60); // gom các lần kéo thanh trượt liên tiếp
}

// ---------------------------------------------------------------------------
//  Hoạt cảnh thiên thạch lao xuống
// ---------------------------------------------------------------------------
function makeRock() {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const seed = Math.random() * 10;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 2) * Math.sin(v.z * 3.3 + seed * 3);
    v.multiplyScalar(1 + 0.22 * n + 0.08 * Math.sin(v.x * 9 + v.y * 7));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x6b5d52, roughness: 1, emissive: 0xff5a1f, emissiveIntensity: 0.35, flatShading: true }));
}
function glowSprite(inner, outer, opacity = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }));
}

const fx = new THREE.Group();
world.scene().add(fx);
let anim = null;

// ---------------------------------------------------------------------------
//  Vết tàn phá trên bề mặt (vẽ trong shader của quả địa cầu)
//  Vùng quá nhỏ để thấy được thì phóng đại tới kích thước tối thiểu.
// ---------------------------------------------------------------------------
let scarRaf = 0;
const scars = [];   // {i, t0} — mỗi lần thả để lại một vết, giữ tới MAX_SCARS vết
function showScar(r, p) {
  const rad = m => (m || 0) / 6_371_000;
  const c0 = r.isAirburst ? 0 : rad(r.water ? r.water.cavityDiameter / 2 : r.crater?.diameter / 2);
  const op = psi => rad(r.blast.find(b => b.psi === psi)?.radius);
  const crater = c0 ? Math.max(c0, 0.006) : 0;
  const fireball = Math.max(rad(r.fireballRadius), crater * 2.6, 0.014);
  const blast = Math.max(op(5), fireball * 1.8, 0.022);
  const light = Math.min(Math.max(op(1), blast * 1.6, 0.04), 2.6);
  state.scarBoosted = rad(r.fireballRadius) < 0.014 || op(5) < 0.022;
  if (G.scarCount() >= MAX_SCARS) { scars.shift(); scars.forEach(sc => sc.i--); }
  scars.push({ i: G.addScar(p.lat, p.lng, { crater, fireball, blast, light }, { water: !!r.water, complex: r.crater?.type === 'complex' }), t0: performance.now() });
  scarLoop();
  showCompare();
}
// Thanh kéo trước/sau: 0 = bề mặt nguyên vẹn, 1 = sau va chạm (áp cho mọi hố)
let viewAfter = 1;
function applyScarStates(now = performance.now()) {
  let busy = false;
  for (const sc of scars) {
    const t = (now - sc.t0) / 1000;
    const prog = 1 - Math.pow(1 - Math.min(1, t / 2.2), 3), heat = 0.12 + 0.88 * Math.exp(-t / 5);
    G.setScarState(sc.i, prog * viewAfter, heat * viewAfter);
    if (t < 25) busy = true;
  }
  return busy;
}
function scarLoop() {
  cancelAnimationFrame(scarRaf);
  const tick = now => { if (applyScarStates(now)) scarRaf = requestAnimationFrame(tick); };
  scarRaf = requestAnimationFrame(tick);
}
const cmp = $('cmp');
function setViewAfter(v) {
  viewAfter = v;
  cmp.value = Math.round(v * 100); paintRange(cmp);
  $('compare').classList.toggle('before', v < 0.5);
  applyScarStates();
}
function showCompare() { $('compare').classList.toggle('hidden', !scars.length); setViewAfter(1); }
cmp.addEventListener('input', () => setViewAfter(+cmp.value / 100));
$('cmpBefore').addEventListener('click', () => setViewAfter(0));
$('cmpAfter').addEventListener('click', () => setViewAfter(1));
function hideScars() { cancelAnimationFrame(scarRaf); scars.length = 0; G.clearScars(); $('compare').classList.add('hidden'); }

function clearImpact() {
  anim = null;
  fx.clear();
  world.ringsData([]);
  state.landed = false;
  world.polygonsData([]); world.hexBinPointsData([]);
  zoneLabels = [];
}

// ---------------------------------------------------------------------------
//  Học qua chơi: dự đoán trước khi thả (Dự đoán – Quan sát – Giải thích)
// ---------------------------------------------------------------------------
const PREDICT_KEY = 'impactor.predict';
const predictOn = () => { try { return localStorage.getItem(PREDICT_KEY) !== '0'; } catch { return true; } };
const E_BANDS = [
  { id: 0, label: 'Dưới 1 lần', max: 1 },
  { id: 1, label: '1 – 1.000 lần', max: 1e3 },
  { id: 2, label: '1.000 – 1 triệu lần', max: 1e6 },
  { id: 3, label: 'Hơn 1 triệu lần', max: Infinity },
];
const bandOf = mt => E_BANDS.find(b => mt / 0.015 < b.max).id;
function buildPredictModal() {
  const m = document.createElement('div');
  m.className = 'modal'; m.id = 'predictModal';
  m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Dự đoán trước khi thả');
  m.innerHTML = `<div class="modal-card">
    <button type="button" class="btn icon-btn modal-x" data-close aria-label="Đóng">✕</button>
    <h3>🔮 Bạn đoán thử?</h3>
    <p>Đoán trước rồi xem kết quả giúp bạn nhớ lâu hơn. Không có điểm trừ!</p>
    <div class="pd-q">1. Thiên thạch này sẽ…</div>
    <div class="pd-opts" data-q="kind"><button type="button" class="chip" data-v="air">💥 Nổ trên không</button><button type="button" class="chip" data-v="ground" id="pdGround">🕳️ Chạm mặt đất, tạo hố</button></div>
    <div class="pd-q">2. Năng lượng cỡ bao nhiêu lần bom Hiroshima (15 kiloton)?</div>
    <div class="pd-opts" data-q="band">${E_BANDS.map(b => `<button type="button" class="chip" data-v="${b.id}">${b.label}</button>`).join('')}</div>
    <label class="switch" style="margin-top:14px"><input type="checkbox" id="pdOn" checked><span class="track"></span><span class="lbl">Hỏi trước mỗi lần thả</span></label>
    <div class="modal-actions"><button type="button" class="btn" id="pdSkip">Bỏ qua, thả luôn</button><button type="button" class="btn btn-danger" id="pdGo" disabled>☄️ Thả!</button></div>
  </div>`;
  document.body.appendChild(m);
  const pick = {};
  m.querySelectorAll('.pd-opts').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    g.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
    pick[g.dataset.q] = b.dataset.v;
    m.querySelector('#pdGo').disabled = !(pick.kind && pick.band !== undefined);
  }));
  const close = () => m.classList.remove('show');
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) close(); });
  m.querySelector('#pdOn').addEventListener('change', e => { try { localStorage.setItem(PREDICT_KEY, e.target.checked ? '1' : '0'); } catch { /* bỏ qua */ } });
  m.querySelector('#pdSkip').addEventListener('click', () => { close(); state.prediction = null; launch(); });
  m.querySelector('#pdGo').addEventListener('click', () => { close(); state.prediction = { kind: pick.kind, band: +pick.band }; launch(); });
  return { open() {
    Object.keys(pick).forEach(k => delete pick[k]);
    m.querySelectorAll('.chip').forEach(x => x.classList.remove('on'));
    m.querySelector('#pdGo').disabled = true;
    m.querySelector('#pdGround').textContent = params().target === 'water' ? '🌊 Lao xuống mặt biển' : '🕳️ Chạm mặt đất, tạo hố';
    m.querySelector('#pdOn').checked = predictOn();
    m.classList.add('show');
  } };
}
let predictUI = null;
/** Thả thiên thạch, hỏi dự đoán trước nếu người chơi bật tính năng này. */
function requestLaunch() {
  if (anim) return;
  if (pres || !predictOn()) { state.prediction = null; return launch(); }
  (predictUI ??= buildPredictModal()).open();
}

/** Chấm dự đoán, kiểm tra nhiệm vụ sau mỗi lần va chạm. */
function afterLanding(r, p) {
  state.predictResult = null;
  if (state.prediction) {
    const truthKind = r.isAirburst ? 'air' : 'ground', truthBand = bandOf(r.energyMt);
    const ok1 = state.prediction.kind === truthKind, ok2 = state.prediction.band === truthBand;
    const why1 = r.isAirburst
      ? `Áp suất khí động ρv² vượt độ bền ${fmt.sig(r.strength / 1e6)} MPa ở ${fmt.num(r.breakupAlt / 1000, 1)} km; các mảnh giãn ra như bánh kếp rồi nổ ở ${fmt.num(r.airburstAlt / 1000, 1)} km.`
      : r.intact ? `Thiên thạch đủ bền (${fmt.sig(r.strength / 1e6)} MPa) nên áp suất khí động không phá vỡ được nó trước khi chạm ${p.target === 'water' ? 'mặt biển' : 'đất'}.`
      : `Nó vỡ ở ${fmt.num(r.breakupAlt / 1000, 1)} km, nhưng các mảnh chưa kịp giãn đủ rộng (gấp 7 lần) trước khi chạm ${p.target === 'water' ? 'mặt biển' : 'đất'}.`;
    const why2 = `E = ½mv² ≈ ${fmt.sig(r.energyMt / 0.015)} lần Hiroshima. Khối lượng tăng theo lập phương đường kính: gấp đôi đường kính ⇒ năng lượng gấp 8.`;
    state.predictResult = { ok1, ok2, why1, why2 };
    const perfect = recordPrediction((ok1 ? 1 : 0) + (ok2 ? 1 : 0), 2);
    report('impact', 'predict', r, { perfect });
    state.prediction = null;
  }
  // "Rung từ xa": có thành phố rung cấp VII+ mà sóng xung kích tới đó < 1 psi
  const farShake = r.seismicMagnitude != null && CITIES.some(c => {
    const d = haversineKm(p.lat, p.lng, c.lat, c.lng) * 1000;
    return effectiveMagnitude(r.seismicMagnitude, d) >= 6 && r.overpressureAt(d) < 6894.76;
  });
  report('impact', 'impact', r, { farShake });
}
const predictHtml = () => {
  const x = state.predictResult; if (!x) return '';
  return `<div class="pd-res"><div><b>Dự đoán của bạn</b> <span class="stars">${x.ok1 ? '⭐' : '☆'}${x.ok2 ? '⭐' : '☆'}</span></div>
    <p>${x.ok1 ? '✔' : '✘'} ${x.why1}</p><p>${x.ok2 ? '✔' : '✘'} ${x.why2}</p></div>`;
};

function launch() {
  clearImpact();
  const r = state.result, p = r.p;
  const n = G.vec(p.lat, p.lng, 0).normalize();
  const north = G.vec(p.lat + 0.05, p.lng, 0).sub(G.vec(p.lat, p.lng, 0)).normalize();
  const east = G.vec(p.lat, p.lng + 0.05, 0).sub(G.vec(p.lat, p.lng, 0)).normalize();
  const theta = THREE.MathUtils.degToRad(p.angle), heading = THREE.MathUtils.degToRad(70);
  const horiz = north.clone().multiplyScalar(Math.cos(heading)).addScaledVector(east, Math.sin(heading));
  const dir = horiz.multiplyScalar(Math.cos(theta)).addScaledVector(n, -Math.sin(theta)).normalize();
  // Độ cao nổ được phóng đại ×4 để thấy rõ (30 km thật ≈ 0,5% bán kính Trái Đất)
  const burstAltR = r.isAirburst ? Math.max(0.006, (r.airburstAlt / 6_371_000) * 4) : 0;
  const end = n.clone().multiplyScalar(R * (1 + burstAltR));
  const start = end.clone().addScaledVector(dir, -R * 1.5);

  const rock = makeRock();
  const size = R * 0.012 * THREE.MathUtils.clamp(Math.log10(p.diameter) / 2, 0.6, 2.6);
  rock.scale.setScalar(size);
  const glow = glowSprite('rgba(255,250,220,1)', 'rgba(255,140,40,0.6)');
  glow.scale.setScalar(size * 9);
  const TRAIL = 48;
  const trailGeo = new THREE.BufferGeometry();
  const trailPos = new Float32Array(TRAIL * 3), trailCol = new Float32Array(TRAIL * 3);
  for (let i = 0; i < TRAIL; i++) { start.toArray(trailPos, i * 3); new THREE.Color().setHSL(0.07, 1, 0.6 * (1 - i / TRAIL)).toArray(trailCol, i * 3); }
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trail = new THREE.Points(trailGeo, new THREE.PointsMaterial({ size: size * 3.2, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  fx.add(rock, glow, trail);

  // camera nhìn chéo về điểm va chạm
  // đặt điểm va chạm giữa khoảng trống hai bảng, đủ gần để thấy rõ vết tàn phá
  const op5 = (r.blast.find(b => b.psi === 5)?.radius ?? 0) / 6_371_000;
  const altView = THREE.MathUtils.clamp(Math.max(op5 * 9, (r.maxRadius / 6_371_000) * 1.6), 0.28, 2.6);
  world.pointOfView({ lat: p.lat - 4 * Math.min(1, altView), lng: p.lng, altitude: altView }, 1100);

  sfx.whistle(2.3, 0.9);
  anim = { phase: 'fly', t0: performance.now() + 900, dur: 2300, start, end, dir, rock, glow, trail, trailPos, r, p, n };
  $('launch').disabled = true;
  requestAnimationFrame(step);
}

function step(now) {
  if (!anim) return;
  const a = anim;
  if (a.phase === 'fly') {
    const t = Math.max(0, (now - a.t0) / a.dur);
    const k = Math.min(1, t * t * (1.2 - 0.2 * t));          // tăng tốc dần
    const pos = a.start.clone().lerp(a.end, k);
    a.rock.position.copy(pos);
    a.rock.rotation.x += 0.05; a.rock.rotation.y += 0.03;
    a.glow.position.copy(pos);
    a.glow.material.opacity = 0.6 + 0.4 * Math.random();
    a.trailPos.copyWithin(3, 0, a.trailPos.length - 3);
    pos.toArray(a.trailPos, 0);
    a.trail.geometry.attributes.position.needsUpdate = true;
    if (k >= 1) explode(a);
  } else if (a.phase === 'boom') {
    const t = (now - a.t0) / 1000;
    const e = 1 - Math.exp(-t * 2.2);
    a.fireball.scale.setScalar(a.fbSize * (0.2 + e));
    a.fireball.material.opacity = Math.max(0, 1 - t / 2.6);
    a.flashSprite.scale.setScalar(a.fbSize * (1 + t * 6));
    a.flashSprite.material.opacity = Math.max(0, 1 - t / 0.9);
    const P = a.debris.geometry.attributes.position, V = a.debrisVel;
    for (let i = 0; i < V.length; i += 3) {
      P.array[i] += V[i] * 0.016; P.array[i + 1] += V[i + 1] * 0.016; P.array[i + 2] += V[i + 2] * 0.016;
      V[i] *= 0.965; V[i + 1] *= 0.965; V[i + 2] *= 0.965;
      // trọng trường kéo mảnh vỡ về tâm Trái Đất
      V[i] -= a.n.x * 0.04; V[i + 1] -= a.n.y * 0.04; V[i + 2] -= a.n.z * 0.04;
    }
    P.needsUpdate = true;
    a.debris.material.opacity = Math.max(0, 1 - t / 3);
    if (t > 3.2) { fx.clear(); anim = null; $('launch').disabled = false; return; }
  }
  requestAnimationFrame(step);
}

function explode(a) {
  const { r, p } = a;
  fx.remove(a.rock, a.trail);
  a.glow.visible = false;
  // chớp sáng toàn màn hình tại vị trí va chạm
  const sc = world.getScreenCoords(p.lat, p.lng, 0);
  const fl = $('flash');
  fl.style.setProperty('--fx', `${sc.x}px`); fl.style.setProperty('--fy', `${sc.y}px`);
  fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
  document.body.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-6px,4px)' }, { transform: 'translate(5px,-5px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' }],
    { duration: 500 + Math.min(900, r.energyMt * 2), easing: 'ease-out' });

  const fbSize = R * THREE.MathUtils.clamp(Math.max(r.fireballRadius, 2000) / 6_371_000 * 2.2, 0.02, 0.5);
  const fireball = glowSprite('rgba(255,255,240,1)', 'rgba(255,120,30,0.85)');
  fireball.position.copy(a.end);
  const flashSprite = glowSprite('rgba(255,255,255,1)', 'rgba(255,220,160,0.5)');
  flashSprite.position.copy(a.end);
  const count = 600, dpos = new Float32Array(count * 3), vel = new Float32Array(count * 3), dcol = new Float32Array(count * 3);
  const up = a.n, tmp = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    a.end.toArray(dpos, i * 3);
    tmp.randomDirection();
    if (tmp.dot(up) < 0) tmp.reflect(up);                    // chỉ phun lên phía trên mặt đất
    tmp.multiplyScalar(R * (0.02 + Math.random() * 0.12) * THREE.MathUtils.clamp(Math.log10(r.energyMt + 1) / 3, 0.4, 2.2));
    tmp.toArray(vel, i * 3);
    c.setHSL(0.03 + Math.random() * 0.08, 1, 0.45 + Math.random() * 0.3).toArray(dcol, i * 3);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dg.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  const debris = new THREE.Points(dg, new THREE.PointsMaterial({ size: R * 0.004, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  fx.add(fireball, flashSprite, debris);
  sfx.boom(r.energyMt);
  showScar(r, p);
  Object.assign(a, { phase: 'boom', t0: performance.now(), fireball, flashSprite, fbSize, debris, debrisVel: vel });

  // Sóng xung kích (vòng lan rộng tới bán kính 1 psi thật) + sóng thần
  const deg = m => (m / 1000) / 111.195;
  const op1 = r.blast.find(b => b.psi === 1)?.radius ?? 0;
  const rings = [];
  if (op1 > 0) rings.push({ lat: p.lat, lng: p.lng, maxR: deg(op1), speed: deg(op1) / 2.4, repeat: 1e9, color: t => `rgba(255,170,90,${Math.sqrt(1 - t)})` });
  const ts = r.zones.find(z => z.id === 'tsunami');
  if (ts) rings.push({ lat: p.lat, lng: p.lng, maxR: deg(ts.radius), speed: deg(ts.radius) / 3.5, repeat: 700, color: t => `rgba(80,160,255,${0.9 * (1 - t) ** 1.5})` });
  world.ringsData(rings);
  setTimeout(() => world.ringsData([]), 4200);

  setTimeout(() => {
    state.landed = true;
    if (!pres) afterLanding(r, p);
    drawZones();
    renderResults();
    const pop = r.zones.find(z => z.id === 'op5')?.pop ?? 0;
    if (pres) presentLanded(r);
    else if (dog) {
      const line = r.isAirburst
        ? `Bùm! Nổ trên không ở ${fmt.num(r.airburstAlt / 1000, 1)} km, không tạo hố.`
        : r.energyMt > 1e5 ? `Thảm hoạ toàn cầu: ${fmt.energy(r.energyMt)}!`
        : `${fmt.energy(r.energyMt)}${r.crater ? `, hố rộng ${fmt.dist(r.crater.diameter)}` : ''}.`;
      const s2 = world.getScreenCoords(p.lat, p.lng, 0);
      dog.visit(s2.x, s2.y + 110, { say: line, mood: r.energyMt > 1e3 ? 'sad' : 'think', stay: 5500 });
    }
    if (!pres) toast(r.isAirburst ? 'Nổ trên không!' : 'Va chạm!', `${fmt.energy(r.energyMt)}${pop ? ` · ~${fmt.people(pop)} người trong vùng 5 psi` : ''}`, r.energyMt > 100 ? 'danger' : 'warn', 4500);
  }, 900);
}

$('launch').addEventListener('click', requestLaunch);
$('reset').addEventListener('click', () => { clearImpact(); hideScars(); refreshHtml(); renderResults(); $('launch').disabled = false; });
$('share').addEventListener('click', async () => {
  const p = params();
  const u = new URL(location.href);
  u.search = new URLSearchParams({ d: p.diameter, rho: p.density, v: p.velocity, angle: p.angle, lat: p.lat, lng: p.lng, target: p.target }).toString();
  try { await navigator.clipboard.writeText(u.toString()); toast('Đã sao chép đường dẫn', 'Gửi cho bạn bè để họ xem cùng kịch bản.', 'ok'); }
  catch { prompt(tr('Sao chép đường dẫn:'), u.toString()); }
});
bindSoundToggle($('sound'));
$('advBtn').addEventListener('click', e => {
  const p = params();
  e.currentTarget.href = `./advanced.html?${new URLSearchParams({ d: p.diameter, rho: p.density, v: p.velocity, angle: p.angle, lat: p.lat, lng: p.lng, target: p.target })}`;
});
$('mParams').addEventListener('click', () => $('paramPanel').classList.toggle('m-hide'));

// ---------------------------------------------------------------------------
//  Sự kiện lịch sử
// ---------------------------------------------------------------------------
function applyParams(pp, { lat, lng } = {}) {
  const d = pp.diameter;
  if (d >= 1000) { els.diameter.value = +(d / 1000).toFixed(3); els.unit.value = 'km'; } else { els.diameter.value = d; els.unit.value = 'm'; }
  state.density = pp.density;
  els.comp.value = [...els.comp.options].some(o => +o.value === pp.density) ? String(pp.density) : 'custom';
  els.vel.value = pp.velocity; els.angle.value = pp.angle;
  if (pp.waterDepth) els.depth.value = pp.waterDepth;
  if (lat !== undefined) { els.lat.value = lat; els.lng.value = lng; }
  [els.vel, els.angle, els.depth].forEach(paintRange);
  if (pp.target) setTarget(pp.target); else detectSurface();
}

function runEvent(id) {
  const ev = HISTORIC_EVENTS.find(e => e.id === id);
  if (!ev || anim) return;
  applyParams(ev.params, ev);
  state.scenario = ev;
  $('scenarioName').innerHTML = `${ev.name} · <a href="${isEn && ev.wikiEn ? ev.wikiEn : ev.wiki}" target="_blank" rel="noopener">Wikipedia ↗</a>`;
  document.querySelectorAll('#events .chip').forEach(c => c.classList.toggle('on', c.dataset.id === id));
  if (!pres) toast(ev.name, ev.text, 'info', 6000);
  if (!pres && dog && !dog.muted && !predictOn()) setTimeout(() => dog.say(`${ev.name}: nổ trên không hay tạo hố? Đoán thử nhé!`, 'think'), 400);
  clearImpact(); refreshHtml(); onParamChange();
  if (!pres) report('impact', 'event', ev, { groups: markSeen('groups', ev.group) });
  setTimeout(pres ? launch : requestLaunch, 200);
}
$('events').innerHTML = EVENT_GROUPS.map(g => `<div class="ev-group"><span class="ev-label">${g.label}</span>${HISTORIC_EVENTS.filter(e => e.group === g.id)
  .map(e => `<button class="chip" data-id="${e.id}" data-tip-title="${e.name}" data-tip="${e.text}">${e.name}</button>`).join('')}</div>`).join('');
// ---------------------------------------------------------------------------
//  Mối đe doạ thật (NASA/JPL Sentry, tải sẵn lúc build)
// ---------------------------------------------------------------------------
let THREATS = [];
function runThreat(t) {
  if (anim) return;
  applyParams({ diameter: t.diameterM, density: 2750, velocity: THREE.MathUtils.clamp(+vAtmFromInf(t.vInf).toFixed(1), 11, 72), angle: 45 });
  detectSurface();
  state.scenario = null;
  $('scenarioName').textContent = `${t.name} · JPL Sentry`;
  document.querySelectorAll('#events .chip, #threats .chip').forEach(c => c.classList.toggle('on', c.dataset.des === t.des));
  if (!pres) toast(t.name, `Đường kính ~${fmt.dist(t.diameterM)} · xác suất va chạm ${oddsText(t.ip)} trong ${t.range} · Palermo ${fmt.num(t.ps, 2)}. Vị trí thả là vị trí bạn đang chọn.`, 'info', 7000);
  clearImpact(); refreshHtml(); onParamChange();
  setTimeout(launch, 200);
}
loadJpl().then(j => {
  if (!j?.sentry?.length) return;
  THREATS = j.sentry.slice(0, 6);
  $('threatDate').textContent = `cập nhật ${fetchedText(j)}`;
  $('threats').innerHTML = THREATS.map(t => `<button class="chip" data-des="${t.des}" data-tip-title="${t.name}" data-tip="~${fmt.dist(t.diameterM)} · ${fmt.num(t.vInf, 1)} km/s · xác suất ${oddsText(t.ip)} (${t.range})">${shortName(t.name)} · ${fmt.dist(t.diameterM)}</button>`).join('');
  $('threatSection').classList.remove('hidden');
});
$('threats').addEventListener('click', e => { const b = e.target.closest('.chip'); const t = b && THREATS.find(x => x.des === b.dataset.des); if (t) runThreat(t); });

$('events').addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) runEvent(b.dataset.id); });

// ---------------------------------------------------------------------------
//  Chế độ trình chiếu: ẩn bảng, chữ lớn, tự chạy lần lượt các sự kiện
//  từ nhỏ tới lớn. Phím: ← → chuyển, Space dừng/chạy, Esc / F thoát.
// ---------------------------------------------------------------------------
const PRESENT_IDS = ['chelyabinsk', 'tunguska', 'meteor', 'ries', 'chicxulub'];
const HOLD_MS = 10000;
let pres = null;   // { i, playing, timer }
function presentCard(ev, i) {
  $('prStep').textContent = `${i + 1} / ${PRESENT_IDS.length}`;
  $('prTitle').textContent = ev.name;
  $('prText').textContent = ev.text;
  $('prStats').innerHTML = '<span class="pr-wait">☄️ Đang lao vào khí quyển…</span>';
  $('present').querySelectorAll('.pr-dots i').forEach((d, k) => d.classList.toggle('on', k <= i));
  const bar = $('prProg'); bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth;
}
function presentGo(i) {
  if (!pres) return;
  clearTimeout(pres.timer);
  if (i >= PRESENT_IDS.length || i < 0) { hideScars(); i = (i + PRESENT_IDS.length) % PRESENT_IDS.length; }
  pres.i = i;
  const ev = HISTORIC_EVENTS.find(e => e.id === PRESENT_IDS[i]);
  presentCard(ev, i);
  anim = null; fx.clear();                      // ngắt hoạt cảnh đang dở nếu chuyển nhanh
  $('launch').disabled = false;
  runEvent(ev.id);
}
function presentLanded(r) {
  if (r !== state.result) return;              // kết quả của sự kiện đã bị chuyển qua
  const stat = (k, v) => `<div><span class="k">${k}</span><span class="v">${v}</span></div>`;
  const op5 = r.zones.find(z => z.id === 'op5');
  $('prStats').innerHTML = [
    stat('Năng lượng', fmt.energy(r.energyMt)),
    r.isAirburst ? stat('Nổ trên không ở', `${fmt.num(r.airburstAlt / 1000, 1)} km`) : r.crater ? stat('Hố rộng', fmt.dist(r.crater.diameter)) : '',
    op5 ? stat('Nhà đổ sập trong', `${fmt.dist(op5.radius)}`) : '',
    stat('Cứ bao lâu một lần', fmt.years(r.recurrenceYears)),
  ].join('');
  presentSchedule(HOLD_MS);
}
function presentSchedule(ms) {
  if (!pres?.playing) return;
  const bar = $('prProg');
  bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth;
  bar.style.transition = `width ${ms}ms linear`; bar.style.width = '100%';
  pres.timer = setTimeout(() => presentGo(pres.i + 1), ms);
}
function presentPlay(on) {
  pres.playing = on;
  $('prPlay').textContent = on ? '⏸' : '▶';
  $('prPlay').title = on ? 'Tạm dừng (Space)' : 'Chạy tiếp (Space)';
  clearTimeout(pres.timer);
  const bar = $('prProg');
  if (on) { if (state.landed) presentSchedule(4000); }
  else { bar.style.width = getComputedStyle(bar).width; bar.style.transition = 'none'; }
}
function startPresent() {
  if (pres) return;
  pres = { i: 0, playing: true, timer: 0 };
  document.body.classList.add('presenting');
  $('present').classList.remove('hidden');
  document.documentElement.requestFullscreen?.().catch(() => {});
  clearImpact(); hideScars();
  presentPlay(true);
  presentGo(0);
}
function stopPresent() {
  if (!pres) return;
  clearTimeout(pres.timer); pres = null;
  document.body.classList.remove('presenting');
  $('present').classList.add('hidden');
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
$('present').querySelector('.pr-dots').innerHTML = PRESENT_IDS.map(() => '<i></i>').join('');
$('presentBtn').addEventListener('click', startPresent);
$('prExit').addEventListener('click', stopPresent);
$('prPrev').addEventListener('click', () => presentGo(pres.i - 1));
$('prNext').addEventListener('click', () => presentGo(pres.i + 1));
$('prPlay').addEventListener('click', () => presentPlay(!pres.playing));
addEventListener('keydown', e => {
  if (e.target.matches?.('input, select, textarea')) return;
  const k = e.key.toLowerCase();
  if (!pres) { if (k === 'f' && !e.repeat) startPresent(); return; }
  if (k === 'escape' || k === 'f') stopPresent();
  else if (k === 'arrowright') presentGo(pres.i + 1);
  else if (k === 'arrowleft') presentGo(pres.i - 1);
  else if (k === ' ') { e.preventDefault(); presentPlay(!pres.playing); }
});
// thoát toàn màn hình bằng Esc của trình duyệt cũng thoát trình chiếu
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && pres?.wasFull) stopPresent(); if (document.fullscreenElement && pres) pres.wasFull = true; });

// ---------------------------------------------------------------------------
//  Khởi động
// ---------------------------------------------------------------------------
(async () => {
  // Mặc định: Biển Đông, gần hai quần đảo của Việt Nam
  els.lat.value = 13.5; els.lng.value = 113.5;
  const q = new URLSearchParams(location.search);
  if (q.has('d')) {
    applyParams({ diameter: +q.get('d'), density: +q.get('rho') || 2750, velocity: THREE.MathUtils.clamp(+q.get('v') || 20, 11, 72), angle: +q.get('angle') || 45, target: q.get('target') || undefined },
      q.has('lat') ? { lat: +q.get('lat'), lng: +q.get('lng') } : {});
    if (q.get('name')) $('scenarioName').textContent = `Kịch bản: ${q.get('name')}`;
  }
  setTarget(q.get('target') || 'water', !q.get('target'));
  initRanges();
  syncLabels();
  refreshHtml();
  onParamChange();
  load.set(0.4, 'Tải mặt nạ lục địa & dân số…');
  await Promise.all([landReady, loadPopulation().catch(e => console.warn('population', e))]);
  if (!q.get('target')) detectSurface();
  onParamChange();
  load.done();
  dog = initBuddy('impact', { explain: () => {
    const r = state.result; if (!r) return '';
    const p = r.p;
    return `${fmt.energy(r.energyMt)} — ${r.isAirburst ? `vỡ ở ${fmt.num(r.breakupAlt / 1000, 1)} km vì không khí ép mạnh hơn độ bền đá` : r.crater ? `tạo hố ${fmt.dist(r.crater.diameter)}` : 'bị nước hãm lại'}. Cứ ~${fmt.years(r.recurrenceYears)} mới có một vụ.`;
  } });
  onMissionDone(m => { toast(`🏅 Hoàn thành: ${m.title}`, m.why, 'ok', 9000); dog?.celebrate(`Nhiệm vụ "${m.title}" xong rồi! Mở 🏅 Hành trình để xem vì sao nhé.`); });
  if (innerWidth < 900) $('resultPanel').classList.add('m-hide');
  initDebug({
    renderer: world.renderer(), expose: { G, world, state, scars },
    controls: gui => {
      const u = G.material.uniforms, f = gui.addFolder('Vết tàn phá');
      f.add(u.uRelief, 'value', 0, 2, 0.05).name('độ nổi hố');
      const heat = { lock: false, v: 0.12 };
      f.add(heat, 'lock').name('khoá độ nóng');
      f.add(heat, 'v', 0, 1, 0.01).name('độ nóng').onChange(v => { if (heat.lock) scars.forEach(sc => G.setScarState(sc.i, 1, v)); });
      f.add({ zoom: () => { const p = state.result?.p; if (p) world.pointOfView({ lat: p.lat, lng: p.lng, altitude: 0.08 }, 800); } }, 'zoom').name('zoom sát hố');
      f.add({ zonesOff: () => { world.polygonsData([]); world.hexBinPointsData([]); } }, 'zonesOff').name('ẩn vòng & cột');
    },
  });
  if (q.has('d')) world.pointOfView({ lat: +els.lat.value, lng: +els.lng.value, altitude: 1.8 }, 1000);
})();
