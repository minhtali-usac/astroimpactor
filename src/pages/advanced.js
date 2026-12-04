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
import { mountTopbar } from '../lib/ui.js';

const $ = id => document.getElementById(id);
mountTopbar('advanced');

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

const p = () => ({
  diameter: Math.round(10 ** +$('aD').value), velocity: +$('aV').value, angle: +$('aA').value,
  density: st.rho, target: $('aT').value,
});

// ---- bản đồ ----
const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      sat: {
        type: 'raster', tileSize: 256, maxzoom: 18,
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        attribution: '© Esri, Maxar, Earthstar Geographics',
      },
      dem: {
        type: 'raster-dem', tileSize: 256, maxzoom: 14, encoding: 'terrarium',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        attribution: 'Mapzen Terrarium · AWS Open Data',
      },
    },
    layers: [
      { id: 'sat', type: 'raster', source: 'sat' },
      { id: 'hill', type: 'hillshade', source: 'dem', paint: { 'hillshade-exaggeration': 0.35, 'hillshade-shadow-color': '#000' } },
    ],
    sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 6, 0.4, 9, 0] },
  },
  center: [st.lng, st.lat],
  zoom: 3,
  pitch: 0,
  maxPitch: 80,
  attributionControl: false,
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

const marker = new maplibregl.Marker({ color: '#ff7a45' }).setLngLat([st.lng, st.lat]).addTo(map);

const ZONE_SRC = 'zones';
function zonesGeo(r) {
  const z = [];
  r.thermal.filter(t => t.radius > 0).forEach(t => z.push({ r: t.radius, c: '#ffb347', l: `Bỏng: ${t.label ?? 'nhiệt'}`, k: 'thermal' }));
  r.blast.filter(b => b.radius > 0).forEach(b => z.push({ r: b.radius, c: b.color, l: `${b.psi} psi${b.label ? ` · ${b.label}` : ''}`, k: 'blast' }));
  if (r.fireballRadius > 0) z.push({ r: r.fireballRadius, c: '#ffe08a', l: 'Quả cầu lửa', k: 'fire' });
  if (r.crater) z.push({ r: r.crater.diameter / 2, c: '#5a3a22', l: 'Hố va chạm', k: 'crater' });
  z.sort((a, b) => b.r - a.r);
  return {
    zones: z,
    geo: {
      type: 'FeatureCollection',
      features: z.map((d, i) => ({
        type: 'Feature', id: i,
        properties: { c: d.c, k: d.k, l: d.l },
        geometry: { type: 'Polygon', coordinates: [geodesicRing(st.lat, st.lng, Math.min(d.r / 1000, 15000), 180)] },
      })),
    },
  };
}

let lastR = null;
function update(fly = false) {
  const P = p();
  $('aDOut').textContent = fmt.dist(P.diameter);
  $('aVOut').textContent = `${P.velocity} km/s`;
  $('aAOut').textContent = `${P.angle}°`;
  const r = computeImpact(P);
  lastR = r;
  const { zones, geo } = zonesGeo(r);
  map.getSource(ZONE_SRC)?.setData(geo);
  marker.setLngLat([st.lng, st.lat]);
  $('aStats').innerHTML = `
    <div class="stat"><div class="k">Năng lượng</div><div class="v">${fmt.energy(r.energyMt)}</div></div>
    <div class="stat"><div class="k">${r.isAirburst ? 'Nổ trên không ở' : 'Hố va chạm'}</div><div class="v">${r.isAirburst ? `${fmt.num(r.airburstAlt / 1000, 1)} km` : r.crater ? fmt.dist(r.crater.diameter) : '—'}</div></div>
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
    'fill-opacity': ['match', ['get', 'k'], 'crater', 0.55, 'fire', 0.28, 0.12],
  } });
  map.addLayer({ id: 'zone-line', type: 'line', source: ZONE_SRC, paint: {
    'line-color': ['get', 'c'], 'line-width': ['match', ['get', 'k'], 'crater', 3, 2], 'line-opacity': 0.95,
  } });
  setTerrain($('aTerrain').checked);
  update(true);
});

function setTerrain(on) { map.setTerrain(on ? { source: 'dem', exaggeration: 1.5 } : null); }

map.on('click', e => { st.lat = e.lngLat.lat; st.lng = normLng(e.lngLat.lng); update(); });
map.on('mousemove', 'zone-fill', () => { map.getCanvas().style.cursor = 'crosshair'; });
['aD', 'aV', 'aA', 'aT'].forEach(id => $(id).addEventListener('input', () => update()));
$('aTerrain').addEventListener('change', e => setTerrain(e.target.checked));
document.addEventListener('keydown', e => { if (e.key === 'f' && !e.target.closest('input,select')) flyToImpact(); });
update();
if (new URLSearchParams(location.search).has('debug')) window.IMPACTOR = { map };
