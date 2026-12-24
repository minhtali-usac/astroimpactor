// ============================================================================
//  Chế độ nâng cao: vùng ảnh hưởng trên ảnh vệ tinh và địa hình 3D thật
//  MapLibre GL (chiếu địa cầu) + ảnh Esri World Imagery + độ cao Terrarium (AWS).
//  Trang riêng, chỉ tải khi người chơi chủ động bấm "3D nâng cao" ở Destroyer,
//  nên không làm nặng các trang chính.
// ============================================================================
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { computeImpact } from '../lib/impact.js';
import { geodesicRing, normLng } from '../lib/geo.js';
import * as fmt from '../lib/format.js';
import { mountTopbar, toast, initRanges } from '../lib/ui.js';
import { sfx, bindSoundToggle } from '../lib/sfx.js';
import { craters, craterFrom, refreshDem, demTiles, waterDepthAt, surfaceAt } from '../lib/crater-dem.js';

const $ = id => document.getElementById(id);
mountTopbar('advanced', '', {
  tour: [
  { title: 'Bản đồ 3D nâng cao', text: 'Ảnh vệ tinh và địa hình thật. Ở đây bạn ném thiên thạch xuống đúng con phố, ngọn núi bạn muốn và xem hố lõm vào mặt đất.' },
  { sel: '#map', title: 'Chọn điểm rơi', text: 'Kéo để di chuyển, cuộn để phóng to, giữ chuột phải (hoặc Ctrl + kéo) để nghiêng. Nhấp một lần để đặt điểm rơi.' },
  { sel: '#aD', up: '.field', title: 'Thông số thiên thạch', text: 'Đường kính, vận tốc và góc rơi. Kéo thanh trượt, kết quả bên dưới cập nhật ngay.' },
  { sel: '#aT', up: '.field', title: 'Bề mặt', text: 'Đá trầm tích, đá kết tinh hay nước cho hố to nhỏ khác nhau. Chọn nước thì độ sâu biển được tra tự động.' },
  { sel: '#aTerrain', title: 'Địa hình 3D', text: 'Bật để thấy núi đồi nổi lên. Thanh Phóng đại độ cao làm địa hình rõ hơn khi vùng đất bằng phẳng.' },
  { sel: '#aLaunch', title: 'Ném!', text: 'Bấm để thả. Nút Xoá hố trả địa hình về như cũ để thử lại.' },
  { sel: '#aStats', title: 'Số liệu', text: 'Kích thước hố, năng lượng và các vùng ảnh hưởng, tính cùng mô hình với trang Destroyer.' },
  { sel: '#helpBtn', title: 'Xem lại lúc nào cũng được', text: 'Nút Trợ giúp (phím ?) có tóm tắt cách dùng và nút mở lại hướng dẫn này.' },
  ],
  help: `<ul class="about-list">
  <li><span>🗺</span><div><b>Di chuyển bản đồ:</b> kéo để đi, cuộn để phóng to, giữ chuột phải hoặc Ctrl + kéo để xoay và nghiêng.</div></li>
  <li><span>📍</span><div><b>Chọn điểm rơi:</b> nhấp một lần lên bản đồ.</div></li>
  <li><span>☄</span><div><b>Thông số:</b> đường kính, vận tốc, góc rơi và bề mặt ở bảng bên trái, rồi bấm nút ném.</div></li>
  <li><span>⛰</span><div><b>Địa hình 3D:</b> bật/tắt và phóng đại độ cao để hố hiện rõ hơn; Xoá hố để làm lại.</div></li>
  <li><span>↩</span><div>Nút quay lại đưa bạn về Destroyer với cùng thông số.</div></li>
</ul>`,
});

// ---- tham số từ địa chỉ (Destroyer truyền sang) ----
const q = new URLSearchParams(location.search);
const st = {
  lat: q.has('lat') ? +q.get('lat') : 21.03,
  lng: q.has('lng') ? normLng(+q.get('lng')) : 105.85,
  rho: +q.get('rho') || 3000,
};
const dM = +q.get('d') || 200;
$('aD').value = Math.log10(Math.min(Math.max(dM, 1), 10000)).toFixed(2);
if (q.has('v')) $('aV').value = q.get('v');
if (q.has('angle')) $('aA').value = q.get('angle');
if (['sedimentary', 'crystalline', 'water'].includes(q.get('target'))) $('aT').value = q.get('target');
initRanges(); // tô phần đã chọn của thanh trượt (theo giá trị vừa nhận) và tô lại mỗi khi kéo

// Ảnh vệ tinh Esri. blankTile=false: ô chưa có ảnh trả lỗi thay vì ảnh chữ
// "Map data not yet available"; khi đó trả ô trong suốt để lộ lớp satLow bên dưới
// (bộ đệm rỗng: MapLibre tự tạo ảnh 1×1 trong suốt).
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
maplibregl.addProtocol('esri', async (params, abort) => {
  try {
    const res = await fetch(`${ESRI}/${params.url.slice(7)}?blankTile=false`, { signal: abort.signal });
    if (res.ok) return { data: await res.arrayBuffer() };
  } catch (e) { if (abort.signal.aborted) throw e; }
  return { data: new ArrayBuffer(0) };
});

/** Độ sâu nước ở điểm rơi (tra dữ liệu đáy biển/hồ, bất đồng bộ) */
let water = null, waterTok = 0;
const bed = () => (water?.lake ? 'hồ' : 'biển');
async function refreshWater() {
  const tok = ++waterTok, key = `${st.lat},${st.lng}`;
  if ($('aT').value !== 'water') { water = null; return; }
  if (water?.key === key) return;
  try {
    const w = await waterDepthAt(st.lat, st.lng);
    if (tok === waterTok) { water = { ...w, key }; update(); }
  } catch { /* mất mạng: giữ mặc định của mô hình */ }
}
const p = () => ({
  diameter: Math.round(10 ** +$('aD').value), velocity: +$('aV').value, angle: +$('aA').value,
  density: st.rho, target: $('aT').value,
  ...($('aT').value === 'water' && water ? { waterDepth: Math.max(1, Math.round(water.depth)) } : {}),
});

// ---- bản đồ ----
const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    // 'globe' của MapLibre = quả cầu tới mức 10, phẳng từ mức 12. Ở dạng quả cầu camera luôn
    // nhìn vào mặt cầu ở mực nước biển (bỏ qua độ cao tâm nhìn), nên ở mức 8–11 trên vùng cao
    // (băng Greenland, Tây Tạng…) điểm rơi và hố lệch hẳn lên trên. Chuyển sang phẳng sớm hơn
    // (vùng cực cần sớm nhất vì cùng mức phóng thì mỗi điểm ảnh chỉ còn cos(vĩ độ) mét):
    // nhìn cả châu lục trở ra vẫn là quả cầu, phóng gần thì độ cao luôn được tính đúng.
    projection: { type: ['interpolate', ['linear'], ['zoom'], 3, 'vertical-perspective', 5, 'mercator'] },
    sources: {
      sat: { type: 'raster', tileSize: 256, maxzoom: 18, tiles: ['esri://{z}/{y}/{x}'], attribution: '© Esri, Maxar, Earthstar Geographics' },
      // giữa đại dương Esri chỉ có ảnh tới mức 13: lớp này phóng to ảnh mức ≤13 làm nền
      satLow: { type: 'raster', tileSize: 256, maxzoom: 13, tiles: ['esri://{z}/{y}/{x}'] },
      dem: { type: 'raster-dem', tileSize: 256, maxzoom: 14, encoding: 'terrarium', tiles: demTiles(), attribution: 'Mapzen Terrarium · AWS Open Data' },
      demHill: { type: 'raster-dem', tileSize: 256, maxzoom: 14, encoding: 'terrarium', tiles: demTiles() },
    },
    layers: [
      { id: 'satLow', type: 'raster', source: 'satLow' },
      { id: 'sat', type: 'raster', source: 'sat' },
      { id: 'hill', type: 'hillshade', source: 'demHill', paint: { 'hillshade-exaggeration': 0.75, 'hillshade-illumination-anchor': 'map', 'hillshade-shadow-color': '#000' } },
    ],
    sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 6, 0.4, 9, 0] },
  },
  center: [st.lng, st.lat],
  zoom: 3,
  pitch: 0,
  maxPitch: 80,
  // màn hình 4K đặt tỉ lệ 225–300%: vẽ quá 2 điểm ảnh thật mỗi điểm CSS gần như không nét hơn
  // mà số điểm phải vẽ (và cỡ các khung đệm của địa hình) tăng gấp 1,3–2,3 lần
  pixelRatio: Math.min(devicePixelRatio, 2),
  attributionControl: false,
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

/** Thước tỉ lệ tính thẳng từ mức phóng. ScaleControl của MapLibre gọi unproject() hai lần mỗi
 *  khung hình camera di chuyển; khi bật địa hình, mỗi lần như vậy phải vẽ thêm một lượt toạ độ
 *  rồi đọc điểm ảnh ngược từ GPU (readPixels), bắt CPU đứng chờ GPU vẽ xong ⇒ tụt khung hình. */
class ScaleBar {
  onAdd(m) {
    this.m = m;
    this.el = document.createElement('div');
    this.el.className = 'maplibregl-ctrl maplibregl-ctrl-scale';
    this.draw = this.draw.bind(this);
    m.on('move', this.draw);
    this.draw();
    return this.el;
  }
  onRemove() { this.m.off('move', this.draw); this.el.remove(); }
  draw() {
    // mét trên một điểm ảnh CSS ở tâm (mức 0: chu vi xích đạo = 512 điểm ảnh; quả cầu của MapLibre
    // cũng giữ đúng tỉ lệ này ở tâm)
    const mpp = 40075016.686 * Math.cos(this.m.getCenter().lat * Math.PI / 180) / (512 * 2 ** this.m.getZoom());
    const max = 100 * mpp, p = 10 ** Math.floor(Math.log10(max)), d = max / p;
    const nice = p * (d >= 5 ? 5 : d >= 3 ? 3 : d >= 2 ? 2 : 1);
    this.el.style.width = `${Math.round(nice / mpp)}px`;
    this.el.textContent = nice >= 1000 ? `${nice / 1000} km` : `${nice} m`;
  }
}
map.addControl(new ScaleBar(), 'bottom-right');

// Máy có card rời mạnh mà vẫn giật thường là do trình duyệt đang vẽ bằng CPU
// (tắt tăng tốc phần cứng, trình điều khiển GPU bị chặn, máy ảo/điều khiển từ xa)
map.once('load', () => {
  const cv = map.getCanvas(), gl = cv.getContext('webgl2') || cv.getContext('webgl');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const gpu = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) {
    toast('Trình duyệt đang vẽ bằng CPU', 'Tăng tốc phần cứng đang tắt nên bản đồ 3D sẽ rất giật. Bật “Use graphics acceleration when available” (Chrome/Edge: Cài đặt → Hệ thống) rồi mở lại trình duyệt.', 'warn', 12000);
  }
});

const marker = new maplibregl.Marker({ color: '#ff7a45' }).setLngLat([st.lng, st.lat]).addTo(map);

const ZONE_SRC = 'zones';
function zonesGeo(r, live = false, scale = 1) {
  const z = [];
  r.thermal.filter(t => t.radius > 0).forEach(t => z.push({ r: t.radius, c: '#ffb347', l: `Bỏng: ${t.label ?? 'nhiệt'}`, k: 'thermal' }));
  r.blast.filter(b => b.radius > 0).forEach(b => z.push({ r: b.radius, c: b.color, l: `${b.psi} psi${b.label ? ` · ${b.label}` : ''}`, k: 'blast' }));
  if (r.fireballRadius > 0) z.push({ r: r.fireballRadius, c: '#ffe08a', l: 'Quả cầu lửa', k: 'fire' });
  if (r.water) {
    const w = r.water, rc = w.cavityDiameter / 2;
    if (w.rimWaveAmplitude > 10) z.push({ r: w.rimWaveAmplitude * rc / 10, c: '#2f8fff', l: 'Sóng thần cao ≥ 10 m', k: 'wave' });
    z.push({ r: rc, c: '#7fd8ff', l: 'Khoang nước bị khoét', k: 'cavity' });
  }
  if (r.crater) {
    const sea = r.crater.seafloor;
    if (!sea) z.push({ r: r.crater.diameter * 1.3, c: '#f1e2c4', l: 'Đất đá văng ra', k: 'ejecta' });
    z.push({ r: r.crater.diameter / 2, c: '#3a2414', l: sea ? `Hố dưới đáy ${bed()}` : 'Hố va chạm', k: 'crater' });
  }
  z.sort((a, b) => b.r - a.r);
  return {
    zones: z,
    geo: {
      type: 'FeatureCollection',
      features: z.map((d, i) => ({
        type: 'Feature', id: i,
        properties: { c: d.c, k: d.k, l: d.l, live: live ? 1 : 0 },
        geometry: { type: 'Polygon', coordinates: [geodesicRing(st.lat, st.lng, Math.max(0.01, Math.min(d.r * scale / 1000, 15000)), 180)] },
      })),
    },
  };
}

let lastR = null, busy = false;
function update(fly = false) {
  const P = p();
  $('aDOut').textContent = fmt.dist(P.diameter);
  $('aVOut').textContent = `${P.velocity} km/s`;
  $('aAOut').textContent = `${P.angle}°`;
  const r = computeImpact(P);
  lastR = r;
  const { zones, geo } = zonesGeo(r);
  if (!busy) map.getSource(ZONE_SRC)?.setData(geo);
  marker.setLngLat([st.lng, st.lat]);
  $('aStats').innerHTML = `
    <div class="stat"><div class="k">Năng lượng</div><div class="v">${fmt.energy(r.energyMt)}</div></div>
    <div class="stat"><div class="k">${r.isAirburst ? 'Nổ trên không ở' : r.crater?.seafloor ? `Hố đáy ${bed()}` : 'Hố va chạm'}</div><div class="v">${r.isAirburst ? `${fmt.num(r.airburstAlt / 1000, 1)} km` : r.crater ? fmt.dist(r.crater.diameter) : '—'}</div></div>
    ${r.water ? `<div class="stat"><div class="k">${water?.lake ? 'Độ sâu hồ' : 'Độ sâu nước'}</div><div class="v">${fmt.dist(r.water.depth)}${water && !water.estimated ? '' : ' (ước lượng)'}</div></div>` : ''}
    <div class="stat"><div class="k">Điểm rơi</div><div class="v">${fmt.num(st.lat, 2)}°, ${fmt.num(st.lng, 2)}°</div></div>`;
  $('aLegend').innerHTML = zones.map(z => `<div><i style="background:${z.c}"></i>${z.l} <span>${fmt.dist(z.r)}</span></div>`).join('');
  $('back').href = `./impact.html?${new URLSearchParams({ d: P.diameter, rho: P.density, v: P.velocity, angle: P.angle, lat: st.lat.toFixed(3), lng: st.lng.toFixed(3), target: P.target })}`;
  if (fly) flyToImpact();
}

function flyToImpact() {
  const R = Math.max(lastR?.maxRadius ?? 1e5, 2000) / 1000; // km
  // zoom sao cho vùng lớn nhất chiếm khoảng nửa màn hình
  const zoom = Math.max(1.2, Math.min(13, Math.log2((40075 * Math.cos(st.lat * Math.PI / 180) * innerHeight) / (R * 4 * 256))));
  map.flyTo({ center: [st.lng, st.lat], zoom, pitch: zoom > 6 ? 60 : 30, bearing: -20, duration: 2500, padding: innerWidth > 760 ? { left: 340, top: 0, right: 0, bottom: 0 } : 0 });
}

map.once('style.load', () => {
  map.addSource(ZONE_SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'zone-fill', type: 'fill', source: ZONE_SRC, paint: {
    'fill-color': ['get', 'c'],
    'fill-opacity': ['*', ['get', 'live'], ['match', ['get', 'k'], 'crater', 0.3, 'ejecta', 0.2, 'cavity', 0.35, 'wave', 0.12, 'fire', 0.1, 0.05]],
  } });
  map.addLayer({ id: 'zone-line', type: 'line', source: ZONE_SRC, paint: {
    'line-color': ['get', 'c'], 'line-width': ['match', ['get', 'k'], 'crater', 3, 'cavity', 3, 'ejecta', 0, 2], 'line-opacity': ['case', ['==', ['get', 'live'], 1], 0.95, 0.6],
    'line-dasharray': ['case', ['==', ['get', 'live'], 1], ['literal', [1, 0]], ['literal', [2, 2]]],
  } });
  setTerrain($('aTerrain').checked);
  update(true);
  $('aLaunch').disabled = false;
  $('aLaunch').textContent = '☄️ Ném thiên thạch';
});

function setTerrain(on) { map.setTerrain(on ? { source: 'dem', exaggeration: +$('aExag').value } : null); }
$('aExag').addEventListener('input', e => { $('aExagOut').textContent = `×${e.target.value}`; setTerrain($('aTerrain').checked); });
$('aExagOut').textContent = `×${$('aExag').value}`;

map.on('click', e => { if (busy) return; marker.addTo(map); st.lat = e.lngLat.lat; st.lng = normLng(e.lngLat.lng); update(); refreshWater(); });
['aD', 'aV', 'aA', 'aT'].forEach(id => $(id).addEventListener('input', () => update()));
$('aT').addEventListener('input', refreshWater);
refreshWater();
$('aLaunch').addEventListener('click', launch);
$('aClear').addEventListener('click', () => { craters.length = 0; refreshDem(map); $('aClear').disabled = true; update(); });
bindSoundToggle($('aSound'));
$('aTerrain').addEventListener('change', e => setTerrain(e.target.checked));
document.addEventListener('keydown', e => { if (e.key === 'f' && !e.target.closest('input,select')) flyToImpact(); });
update();
if (new URLSearchParams(location.search).has('debug')) window.IMPACTOR = { map, craters };

// ---------------------------------------------------------------------------
//  Ném thiên thạch: bay camera → vệt sao băng → chớp sáng → sóng xung kích lan ra → hố lõm
// ---------------------------------------------------------------------------
const wait = ms => new Promise(r => setTimeout(r, ms));
// chờ camera bay xong; có hạn giờ phòng khi chuyển động bị ngắt giữa chừng
// chờ bản đồ tải xong các ô đang thấy (sự kiện idle); có hạn giờ phòng mạng chậm
const tilesReady = ms => new Promise(r => {
  if (map.areTilesLoaded() && map.loaded()) return r();
  const t = setTimeout(done, ms);
  function done() { clearTimeout(t); map.off('idle', done); r(); }
  map.on('idle', done);
});
// hạn giờ của settle() có thể hết khi camera vẫn còn bay (máy chậm, tab chạy nền):
// chờ thêm tới khi dừng hẳn, nếu không mọi chỉnh độ cao sẽ bị chuyến bay ghi đè
const still = ms => (map.isMoving() ? new Promise(r => { const t = setTimeout(r, ms); map.once('moveend', () => { clearTimeout(t); r(); }); }) : Promise.resolve());
/** Chờ tới khi bản đồ thật sự có độ cao ở điểm rơi (queryTerrainElevation khác 0).
 *  Ở mực nước biển 0 là giá trị thật nên không chờ. */
async function demAt(at, g, ms) {
  if (!map.getTerrain() || g == null || Math.abs(g) < 5) return;
  const t0 = performance.now();
  while (!terrainAt(at.lng, at.lat) && performance.now() - t0 < ms) await wait(100);
}
const settle =ms => new Promise(r => { const t = setTimeout(r, ms + 400); map.once('moveend', () => { clearTimeout(t); setTimeout(r, 50); }); });

async function launch() {
  if (busy || !map.getSource(ZONE_SRC)) return;
  busy = true; $('aLaunch').disabled = true;
  try { await play(); } finally { busy = false; $('aLaunch').disabled = false; }
}

async function play() {
  const at = { lat: st.lat, lng: st.lng };
  // độ cao mặt đất ở điểm rơi tự tra từ dữ liệu gốc (ô ở đó có thể chưa tải nên bản đồ chưa biết).
  // Chạy song song với chuyến bay: yêu cầu tải có thể phải xếp hàng sau các ô bản đồ.
  const g0p = surfaceAt(at.lat, at.lng).catch(() => null);
  await Promise.race([refreshWater(), wait(1500)]);         // thường đã tra xong lúc chọn điểm
  let P = p(), r = computeImpact(P);
  lastR = r;
  // 1) nhìn nghiêng vào điểm rơi ở tầm thấy cả vùng 5 psi
  const R5 = Math.max(r.blast.find(b => b.psi === 5)?.radius ?? 5e4, r.crater ? r.crater.diameter * 3 : 0, 3000) / 1000;
  map.getSource(ZONE_SRC).setData({ type: 'FeatureCollection', features: [] });
  map.stop();
  const arrive = settle(1800);
  // Lưu ý: khi bật địa hình, flyTo của MapLibre bỏ qua `elevation` và tự lấy theo ô đang có;
  // độ cao đúng được đặt lại sau khi tới nơi.
  const ex = map.getTerrain()?.exaggeration;
  map.flyTo({ center: [at.lng, at.lat], zoom: zoomFor(R5 * 2.2), pitch: 62, bearing: -25, duration: 1800, padding: pad(),
    ...(ex ? {} : { elevation: 0 }) });
  await arrive;
  await still(4000);
  const g0 = await Promise.race([g0p, wait(3000).then(() => null)]);
  if (P.target === 'water') { await Promise.race([refreshWater(), wait(1500)]); P = p(); r = lastR = computeImpact(P); }
  // bản đồ chưa có ô độ cao ở điểm rơi (trả 0): đặt tạm theo dữ liệu tự tra để camera không
  // lọt dưới núi/cao nguyên băng, nhờ vậy ô ở đó mới được nạp
  if (ex && g0 != null && !terrainAt(at.lng, at.lat)) { elevAnim++; setElev(g0 * ex); }
  // chờ ô ở điểm đến (cả ô độ cao ngay điểm rơi), nếu không mặt đất thật sẽ lệch khỏi tâm
  await Promise.all([tilesReady(2500), demAt(at, g0, 3000)]);
  await fixCenterElevation(); // chỉnh theo đúng mặt đất đang hiển thị
  // 2) vệt sao băng từ góc trời xuống điểm rơi (góc rơi càng thấp, vệt càng dài và nghiêng)
  // camera vừa bay tới điểm rơi nên điểm rơi nằm ở tâm vùng nhìn (trừ phần bảng che).
  // Không dùng map.project(): hàm này bỏ qua độ cao địa hình nên lệch lên trên.
  const box = map.getContainer().getBoundingClientRect(), pd = pad();
  const end = { x: box.left + pd.left + (box.width - pd.left) / 2, y: box.top + box.height / 2 };
  const len = Math.min(innerWidth, innerHeight) * (0.55 + 0.4 * Math.cos(P.angle * Math.PI / 180));
  const dir = { x: Math.cos(P.angle * Math.PI / 180), y: -Math.sin(P.angle * Math.PI / 180) };
  const start = { x: end.x + dir.x * len, y: end.y + dir.y * len };
  const met = $('meteor'), dur = 1500;
  met.style.setProperty('--rot', `${Math.atan2(-dir.y, -dir.x)}rad`);
  met.classList.add('on');
  sfx.whistle(dur / 1000);
  const t0 = performance.now();
  await new Promise(res => {
    const step = now => {
      const t = Math.min(1, (now - t0) / dur), e = t * t;
      met.style.transform = `translate(${start.x + (end.x - start.x) * e}px, ${start.y + (end.y - start.y) * e}px) rotate(var(--rot)) scale(${0.5 + t})`;
      if (t < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
    setTimeout(res, dur + 400); // khi tab bị ẩn rAF dừng, vẫn đi tiếp
  });
  met.classList.remove('on');
  // 3) chớp sáng + tiếng nổ
  const fl = $('aFlash');
  fl.style.setProperty('--fx', `${end.x}px`); fl.style.setProperty('--fy', `${end.y}px`);
  fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
  sfx.boom(r.energyMt);
  marker.remove();
  // 4) khoét hố vào địa hình
  if (r.crater) {
    const exag = map.getTerrain()?.exaggeration || 1;
    // độ cao mặt đất trước va chạm (nếu lúc nãy tra chưa xong thì chờ thêm chút)
    const ground = g0 ?? await Promise.race([g0p, wait(1500).then(() => null)])
      ?? (map.queryTerrainElevation([at.lng, at.lat]) ?? 0) / exag;
    craters.push({ ...craterFrom(at.lat, at.lng, r.crater), prog: 1, ground });
    refreshDem(map);
    $('aClear').disabled = false;
  }
  // 5) sóng xung kích lan ra
  const t1 = performance.now(), grow = 2200;
  await new Promise(res => {
    const step = now => {
      const t = Math.min(1, (now - t1) / grow);
      map.getSource(ZONE_SRC).setData(zonesGeo(r, true, 1 - (1 - t) ** 3).geo);
      if (t < 1) setTimeout(() => requestAnimationFrame(step), 40); else res();
    };
    requestAnimationFrame(step);
  });
  map.getSource(ZONE_SRC).setData(zonesGeo(r, true).geo);
  const sea = r.water && !r.isAirburst;
  toast(r.isAirburst ? 'Nổ trên không!' : 'Va chạm!', sea
    ? `Nước bị khoét khoang ${fmt.dist(r.water.cavityDiameter)}, sóng cao ${fmt.dist(r.water.rimWaveAmplitude)} ở mép. ${r.crater ? `Đáy ${bed()} sâu ${fmt.dist(r.water.depth)} bị đào hố ${fmt.dist(r.crater.diameter)}${r.crater.diameter > 300 ? ' — đang lặn xuống xem…' : '.'}` : `Nước hãm hết lực, đáy ${bed()} không có hố.`}`
    : r.crater
    ? `Hố ${fmt.dist(r.crater.diameter)}, sâu ${fmt.dist(r.crater.depth)} — đang hạ cánh xuống xem…`
    : `Thiên thạch vỡ ở độ cao ${fmt.num((r.airburstAlt || 0) / 1000, 1)} km nên không tạo hố`, 'warn', 4500);
  // 6) sà xuống sát mép hố để thấy độ lõm
  if (r.crater && !(sea && r.crater.diameter <= 300)) { // hố đáy biển quá nhỏ thì đứng trên mặt nước xem khoang
    await wait(600);
    const down = settle(3500);
    // hố nhỏ: lùi xa hơn và bớt nghiêng để camera không chui sau vách hố
    const Dk = r.crater.diameter / 1000, small = Dk < 5;
    elevAnim++; // huỷ lần trượt độ cao đang chạy; flyTo tự đưa độ cao về mặt đất trước va chạm
    if (map.getCenterClampedToGround()) map.setCenterClampedToGround(false);
    map.flyTo({ elevation: groundAt(at.lat, at.lng), center: [at.lng, at.lat], zoom: Math.min(zoomFor(Dk * (small ? 4.5 : 2.4)), 15), pitch: small ? 50 : 65, bearing: map.getBearing() + 40, duration: 3500, padding: pad() });
    await down;
  }
}

function zoomFor(spanKm) {
  return Math.max(1.2, Math.min(15.5, Math.log2((40075 * Math.cos(st.lat * Math.PI / 180) * innerHeight) / (Math.max(spanKm, 0.2) * 512))));
}
const pad = () => (innerWidth > 760 ? { left: 340, top: 0, right: 0, bottom: 0 } : { left: 0, top: 0, right: 0, bottom: 0 });

// ---------------------------------------------------------------------------
//  Camera và hố: MapLibre mặc định đặt tâm nhìn bám mặt đất, nên khi tâm nằm
//  trong lòng hố, camera tụt xuống đáy và chỉ thấy vách. Khi tâm ở trong hố,
//  giữ tâm ở độ cao mặt đất trước va chạm; ra khỏi hố thì bám đất như cũ.
// ---------------------------------------------------------------------------
function craterAt(lat, lng) {
  return craters.find(c => {
    const dLat = (lat - c.lat) * 111_195, dLng = (lng - c.lng) * 111_195 * Math.cos(c.lat * Math.PI / 180);
    return Math.hypot(dLat, dLng) < c.R * 1.6;
  });
}
function groundAt(lat, lng) {
  const c = craterAt(lat, lng);
  return c ? c.ground * (map.getTerrain()?.exaggeration || 1) : undefined;
}
function holdAboveCraters() {
  const { lat, lng } = map.getCenter();
  const e = $('aTerrain').checked ? groundAt(lat, lng) : undefined;
  if (e === undefined) { fixCenterElevation(); return; }
  if (map.getCenterClampedToGround()) map.setCenterClampedToGround(false);
  easeElevation(e);
}
map.on('moveend', () => { if (!busy && !ownElev) holdAboveCraters(); });
$('aExag').addEventListener('change', holdAboveCraters);
$('aClear').addEventListener('click', holdAboveCraters);

/** Độ cao địa hình (đã nhân hệ số phóng đại) tại một điểm; null nếu chưa có dữ liệu */
function terrainAt(lng, lat) {
  if (!map.getTerrain()) return 0;
  const e = map.queryTerrainElevation([lng, lat]);
  return e == null ? undefined : e;
}
/** Đặt tâm nhìn đúng độ cao mặt đất. MapLibre đôi khi giữ độ cao tâm = 0 sau flyTo
 *  dù đang bám đất, làm điểm nhìn bị lệch lên trên màn hình. */
async function fixCenterElevation() {
  const { lat, lng } = map.getCenter();
  let e = terrainAt(lng, lat);
  if (map.getCenterClampedToGround()) map.setCenterClampedToGround(false);
  // MapLibre trả 0 (không phải null) khi ô chưa tải xong (vừa xoá hố, vừa bay tới) hoặc
  // khi camera lọt dưới mặt đất (cao nguyên băng) ⇒ tự tra lại cho chắc
  if (!e && map.getTerrain()) {
    const g = await surfaceAt(lat, lng).catch(() => null);
    const c = map.getCenter(), ex = map.getTerrain()?.exaggeration;
    if (c.lat !== lat || c.lng !== lng || !ex) return;           // camera đã đi chỗ khác / tắt địa hình
    if (g != null) e = g * ex;
  }
  if (e === undefined) return;
  return easeElevation(e);
}
/** Trượt độ cao tâm nhìn tới e thay vì nhảy tức thì (tránh camera giật khi ô độ cao
 *  chi tiết tải xong sau khi bay tới). Chênh ít thì đặt luôn. */
function easeElevation(e) {
  const d = Math.abs(map.getCenterElevation() - e);
  if (d <= 1) return Promise.resolve();
  if (d < 15) { setElev(e); return Promise.resolve(); }
  // easeTo/flyTo không nội suy elevation khi chỉ đổi mỗi nó, nên tự trượt từng khung hình
  const from = map.getCenterElevation(), dur = Math.min(900, 300 + d * 0.5), t0 = performance.now(), id = ++elevAnim;
  return new Promise(res => {
    const end = () => { if (id === elevAnim) { if (!map.isEasing()) setElev(e); elevAnim++; } res(); };
    const guard = setTimeout(end, dur + 300); // rAF bị bóp (tab ẩn) vẫn chốt đúng giá trị cuối
    const step = now => {
      // bị thay bằng lần trượt khác, hoặc camera đang bay (setCenterElevation sẽ cắt ngang chuyến bay)
      if (id !== elevAnim || map.isEasing()) { clearTimeout(guard); if (id === elevAnim) elevAnim++; return res(); }
      const t = Math.min(1, (now - t0) / dur);
      if (t >= 1) { clearTimeout(guard); return end(); }
      setElev(from + (e - from) * t * (2 - t));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
let elevAnim = 0;
/** setCenterElevation() là một jumpTo nên bắn cả moveend; đánh dấu để trình nghe moveend
 *  không coi đó là người dùng vừa kéo bản đồ rồi khởi động lại vòng trượt ở mỗi khung hình */
let ownElev = false;
function setElev(v) { ownElev = true; try { map.setCenterElevation(v); } finally { ownElev = false; } }
