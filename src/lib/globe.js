// ============================================================================
//  Quả địa cầu 3D dùng chung (globe.gl + three.js cùng một phiên bản từ npm)
//  • Ngày/đêm theo vị trí Mặt Trời thật tại thời điểm hiện tại
//  • Nền sao, khí quyển, mặt nạ lục địa (phân biệt va chạm trên đất liền/đại dương)
//  • Luôn hiển thị nhãn Quần đảo Hoàng Sa & Trường Sa (Việt Nam)
// ============================================================================
import * as THREE from 'three';
import Globe from 'globe.gl';
import { feature as topoFeature, merge as topoMerge } from 'topojson-client';
import { subsolarPoint, pointInMultiPolygon, VIETNAM_ARCHIPELAGOS, VIETNAM_ISLANDS } from './geo.js';
import { CITIES } from './places.js';
import { adaptiveQuality } from './perf.js';
import earthDay from '../images/earth_day_4k.jpg';
import earthNight from '../images/earth_night_4k.jpg';
import earthSpec from '../images/earth_specularmap.jpg';

// --- Mặt nạ lục địa (Natural Earth 1:50m, tải lười để trang mở nhanh) -------
let landMulti = null;
export const landReady = import('world-atlas/land-50m.json').then(m => {
  const topo = m.default;
  const obj = topo.objects.land;
  const geom = obj.type === 'GeometryCollection' ? topoMerge(topo, obj.geometries) : topoFeature(topo, obj).geometry;
  landMulti = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  return landMulti;
}).catch(err => { console.warn('Không tải được mặt nạ lục địa', err); return null; });
/** true = đất liền, false = đại dương, null = chưa có dữ liệu */
export const isLand = (lat, lng) => (landMulti ? pointInMultiPolygon(lng, lat, landMulti) : null);

export const MAX_SCARS = 8;

function makeMaterial(sunDir, aniso = 8) {
  const loader = new THREE.TextureLoader();
  const t = (u, srgb = true) => { const x = loader.load(u); if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = aniso; return x; };
  return new THREE.ShaderMaterial({
    uniforms: { dayMap: { value: t(earthDay) }, nightMap: { value: t(earthNight) }, specMap: { value: t(earthSpec, false) }, sunDir: { value: sunDir },
      // Vết tàn phá sau va chạm — tối đa MAX_SCARS hố cùng lúc (bán kính: radian góc tâm)
      uCount: { value: 0 }, uRelief: { value: 0.9 },
      uImpDir: { value: Array.from({ length: MAX_SCARS }, () => new THREE.Vector3(0, 1, 0)) },
      uImpE: { value: Array.from({ length: MAX_SCARS }, () => new THREE.Vector3(1, 0, 0)) },
      uImpN: { value: Array.from({ length: MAX_SCARS }, () => new THREE.Vector3(0, 0, 1)) },
      uRad: { value: Array.from({ length: MAX_SCARS }, () => new THREE.Vector4()) },
      // (tiến độ lan, độ nóng, là nước, có hố)
      uState: { value: Array.from({ length: MAX_SCARS }, () => new THREE.Vector4()) } },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D dayMap, nightMap, specMap; uniform vec3 sunDir;
      #define MAX_SCARS ${MAX_SCARS}
      uniform float uRelief; uniform int uCount; uniform vec3 uImpDir[MAX_SCARS], uImpE[MAX_SCARS], uImpN[MAX_SCARS]; uniform vec4 uRad[MAX_SCARS], uState[MAX_SCARS];
      varying vec2 vUv; varying vec3 vN; varying vec3 vView;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vnoise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 x) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(x); x *= 2.03; a *= 0.5; } return s; }
      void applyScar(vec3 n, vec3 uImpDir, vec3 uImpE, vec3 uImpN, vec4 uRad, vec4 st, float seed, float dayMix, inout vec3 day, inout vec3 night, inout vec3 glowAdd) {
          float uProg = st.x, uHeat = st.y, uWater = st.z, uCrater = st.w;
          if (dot(n, uImpDir) < cos(min(uRad.w * 1.4, 3.1))) return;   // ngoài vùng ảnh hưởng ⇒ bỏ qua
          // toạ độ cục bộ quanh điểm va chạm
          float ang = acos(clamp(dot(n, uImpDir), -1.0, 1.0));
          float rC = uRad.x * uProg, rF = uRad.y * uProg, rB = uRad.z * uProg, rM = uRad.w * uProg;
          vec3 tq = n - uImpDir * dot(n, uImpDir);
          float phi = atan(dot(tq, uImpN), dot(tq, uImpE));
          float sc = 1.0 / max(uRad.y, 1e-4);              // tần số nhiễu theo kích thước vết
          float nz = fbm(n * sc * 3.0 + seed), nz2 = fbm(n * sc * 9.0 + 7.0 + seed);
          float rays = pow(vnoise(vec3(phi * 7.0, 1.3 + seed, 2.1)) * 0.6 + vnoise(vec3(phi * 23.0, 4.0 + seed, 1.0)) * 0.4, 2.5);
          float edge = 0.72 + 0.56 * nz;                      // mép rách, không tròn đều
          vec3 lum = vec3(dot(day, vec3(0.3, 0.59, 0.11)));
          // 4) vùng 1 psi: bụi tro phủ, màu nhạt đi
          float mM = 1.0 - smoothstep(rM * edge * 0.92, rM * edge, ang);
          day = mix(day, mix(lum, lum * vec3(0.95, 0.8, 0.65), 0.6), 0.55 * mM);
          // 3) vùng sóng xung kích mạnh: cháy xém, vệt cây đổ toả tia
          float mB = 1.0 - smoothstep(rB * edge * 0.9, rB * edge, ang);
          vec3 scorch = vec3(0.09, 0.055, 0.035) * (0.45 + 0.8 * nz2) * (0.55 + 0.9 * rays);
          day = mix(day, scorch, 0.92 * mB);
          day += mB * exp(-pow((ang / max(rB * edge, 1e-6) - 0.97) / 0.03, 2.0)) * vec3(0.35, 0.2, 0.1);
          night = mix(night, vec3(0.0), mB);
          // 2) quả cầu lửa: đất cháy đen, nứt nẻ đỏ rực
          float mF = 1.0 - smoothstep(rF * edge * 0.88, rF * edge, ang);
          float crack = pow(1.0 - abs(fbm(n * sc * 14.0 + seed) * 2.0 - 1.0), 10.0);
          day = mix(day, vec3(0.035, 0.025, 0.02) + 0.05 * nz2, mF);
          glowAdd += mF * crack * vec3(1.0, 0.32, 0.05) * (0.1 + 1.4 * uHeat);
          glowAdd += mF * (1.0 - ang / max(rF, 1e-5)) * vec3(1.0, 0.45, 0.1) * 0.5 * uHeat;
          // 1) hố va chạm / khoang nước: lòng chảo tối, vành nhô, chăn vật liệu bắn ra
          if (uCrater > 0.5) {
            float t = ang / max(rC, 1e-6);
            float tEdge = 1.0 + 0.12 * (nz - 0.5);
            // chăn vật liệu bắn ra (tia sáng toả tới ~3 lần bán kính hố)
            float ej = (1.0 - smoothstep(1.0, 3.2, t)) * step(tEdge, t) * (0.35 + 0.65 * rays);
            day = mix(day, uWater > 0.5 ? vec3(0.75, 0.82, 0.86) : vec3(0.42, 0.36, 0.3) * (0.7 + 0.6 * nz2), 0.75 * ej);
            // vành hố
            float rim = exp(-pow((t - tEdge) / 0.12, 2.0));
            float inside = 1.0 - smoothstep(tEdge - 0.05, tEdge, t);
            vec3 bowl = uWater > 0.5 ? vec3(0.02, 0.06, 0.16) * (0.6 + 0.8 * t) : vec3(0.24, 0.215, 0.2) * (0.55 + 0.6 * t);
            day = mix(day, bowl, inside);
            night = mix(night, vec3(0.0), inside);
            day += rim * (uWater > 0.5 ? vec3(0.8, 0.9, 1.0) : vec3(0.6, 0.5, 0.4)) * 0.8;
            // Phù điêu: hồ sơ độ cao h(t) của hố (lòng chảo → vành nhô → chăn vật liệu thoải dần;
            // hố phức tạp có thêm đỉnh trung tâm). Nghiêng pháp tuyến theo dh/dt rồi chiếu sáng lại.
            if (uWater < 0.5 && t < 3.5) {
              float dh;
              if (t < tEdge) dh = 2.0 * t / (tEdge * tEdge);
              else dh = -1.25 * exp(-(t - tEdge) * 2.5);
              dh += -2.0 * (t - tEdge) / 0.0144 * 0.5 * rim;
              if (uCrater > 1.5) { float pk = exp(-pow(t / 0.16, 2.0)); dh += 0.45 * (-2.0 * t / 0.0256) * pk; }
              vec3 radial = normalize(tq + 1e-7);
              vec3 pn = normalize(n - radial * dh * uRelief * uProg);
              float base = 0.35 + 0.85 * max(dot(n, sunDir), 0.0);
              float lit = 0.35 + 0.85 * max(dot(pn, sunDir), 0.0);
              day *= mix(1.0, clamp(lit / base, 0.25, 2.2), 1.0 - smoothstep(2.8, 3.5, t));
            }
            if (uWater < 0.5) glowAdd += inside * (1.0 - t) * vec3(1.0, 0.4, 0.06) * (0.06 + 1.8 * uHeat) * (0.6 + 0.6 * nz2);
          }
          // phía đêm: vẫn thấy vùng tàn phá nhờ ánh lửa cháy âm ỉ
          glowAdd += (1.0 - dayMix) * (mB * vec3(0.16, 0.05, 0.015) * (0.5 + uHeat) + (mM - mB) * vec3(0.05, 0.045, 0.04));
      }
      void main() {
        vec3 n = normalize(vN);
        float d = dot(n, sunDir);
        float dayMix = smoothstep(-0.1, 0.15, d);
        vec3 day = texture2D(dayMap, vUv).rgb * (0.35 + 0.85 * max(d, 0.0));
        vec3 night = texture2D(nightMap, vUv).rgb * vec3(1.5, 1.3, 1.0) + vec3(0.012, 0.018, 0.035);
        vec3 glowAdd = vec3(0.0);
        for (int i = 0; i < MAX_SCARS; i++) {
          if (i >= uCount) break;
          applyScar(n, uImpDir[i], uImpE[i], uImpN[i], uRad[i], uState[i], float(i) * 17.3, dayMix, day, night, glowAdd);
        }
        vec3 col = mix(night, day, dayMix) + glowAdd;
        vec3 h = normalize(sunDir + vView);
        col += texture2D(specMap, vUv).r * pow(max(dot(n, h), 0.0), 40.0) * 0.45 * dayMix;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function starfield(radius, count = 5000) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    pos.set([radius * s * Math.cos(th), radius * u, radius * s * Math.sin(th)], i * 3);
    c.setHSL(0.55 + Math.random() * 0.15, 0.4, 0.55 + Math.random() * 0.45).toArray(col, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
}

/**
 * Tạo quả địa cầu.
 * @param {HTMLElement} el
 * @param {{showCities?: boolean, extraHtml?: Array, renderHtml?: Function}} opts
 */
export function createEarthGlobe(el, opts = {}) {
  const world = new Globe(el, { animateIn: false, rendererConfig: { antialias: true, powerPreference: 'high-performance' } })
    .width(innerWidth).height(innerHeight)
    .backgroundColor('#03050b')
    .showAtmosphere(true).atmosphereColor('#5fb4ff').atmosphereAltitude(0.16)
    .showGraticules(false);
  world.renderer().setPixelRatio(Math.min(devicePixelRatio, 2));

  const R = world.getGlobeRadius();
  const sub = subsolarPoint(new Date());
  const s = world.getCoords(sub.lat, sub.lng, 0);
  const sunDir = new THREE.Vector3(s.x, s.y, s.z).normalize();
  const material = makeMaterial(sunDir, Math.min(16, world.renderer().capabilities.getMaxAnisotropy()));
  world.globeMaterial(material);
  world.scene().add(starfield(R * 40));
  const light = world.lights?.() || [];
  light.forEach(l => { if (l.isDirectionalLight) l.position.copy(sunDir).multiplyScalar(R * 10); });

  // --- Nhãn HTML: quần đảo Việt Nam + thành phố + phần tử riêng của trang ---
  const archs = VIETNAM_ARCHIPELAGOS.map(a => ({ ...a, kind: 'archipelago' }));
  const cities = opts.showCities === false ? [] : CITIES.map(c => ({ ...c, kind: 'city' }));
  let showCities = true;
  const base = () => (showCities ? [...archs, ...cities] : archs);
  const renderBase = d => {
    const node = document.createElement('div');
    if (d.kind === 'archipelago') {
      node.className = `g-arch ${d.id}`;
      node.innerHTML = `<span class="flag"></span><span><b>${d.name}</b><small>${d.sub}</small></span>`;
    } else if (d.kind === 'city') {
      node.className = `g-city${d.vn ? ' vn' : ''}`;
      node.textContent = d.name;
    }
    return node;
  };
  let extra = opts.extraHtml || [];
  const applyHtml = () => world
    .htmlElementsData([...base(), ...extra])
    .htmlLat('lat').htmlLng('lng')
    .htmlAltitude(d => d.alt ?? (d.kind === 'city' ? 0.004 : 0.01))
    .htmlElement(d => {
      // Bọc trong một thẻ ngoài: CSS2DRenderer ghi đè `transform` của thẻ ngoài,
      // còn thẻ bên trong giữ được độ lệch riêng (vd. nhãn nằm trên/dưới điểm).
      const wrap = document.createElement('div');
      wrap.style.pointerEvents = 'none';
      wrap.appendChild((d.kind === 'archipelago' || d.kind === 'city') ? renderBase(d) : opts.renderHtml(d));
      return wrap;
    })
    .htmlElementVisibilityModifier((node, visible) => { node.style.opacity = visible ? 1 : 0; node.style.visibility = visible ? 'visible' : 'hidden'; });
  applyHtml();

  // Chấm các đảo thuộc hai quần đảo
  const islandPoints = VIETNAM_ISLANDS.map(i => ({ ...i, kind: 'island' }));
  world.pointsData(islandPoints).pointLat('lat').pointLng('lng')
    .pointColor(() => '#ffd23f').pointAltitude(0.002).pointRadius(0.09).pointsMerge(false)
    .pointLabel(d => `<div class="g-tip">${d.name}<br><small>Việt Nam</small></div>`);

  addEventListener('resize', () => world.width(innerWidth).height(innerHeight));
  // Khi nhìn từ xa, thu gọn nhãn để không che Trái Đất
  // Nhìn từ xa: bỏ hẳn nhãn thành phố khỏi DOM (mỗi nhãn tốn một lần cập nhật vị trí mỗi khung hình)
  const onZoom = pov => {
    const far = pov.altitude > 3;
    document.body.classList.toggle('globe-far', far);
    if (showCities === far) { showCities = !far; applyHtml(); }
  };
  world.onZoom(pov => { onZoom(pov); opts.onZoom?.(pov); });
  adaptiveQuality(world.renderer());

  return {
    world, R, sunDir, material, islandPoints,
    /** Thêm một vết tàn phá, trả về chỉ số. radii (radian): {crater, fireball, blast, light}.
     *  Quá MAX_SCARS thì vết cũ nhất bị bỏ. */
    addScar(lat, lng, radii, { water = false, complex = false } = {}) {
      const u = material.uniforms;
      if (u.uCount.value >= MAX_SCARS) {
        for (const k of ['uImpDir', 'uImpE', 'uImpN', 'uRad', 'uState']) u[k].value.push(u[k].value.shift());
        u.uCount.value = MAX_SCARS - 1;
      }
      const i = u.uCount.value++;
      const c = this.vec(lat, lng).normalize();
      const nn = this.vec(Math.min(lat + 0.5, 89.9), lng).normalize();
      const N = nn.sub(c.clone().multiplyScalar(nn.dot(c))).normalize();
      u.uImpDir.value[i].copy(c); u.uImpN.value[i].copy(N); u.uImpE.value[i].crossVectors(N, c).normalize();
      u.uRad.value[i].set(radii.crater || 0, radii.fireball, radii.blast, radii.light);
      u.uState.value[i].set(0, 1, water ? 1 : 0, radii.crater ? (complex ? 2 : 1) : 0);
      return i;
    },
    /** cập nhật tiến độ lan (0–1) và độ nóng (0–1) của vết thứ i */
    setScarState(i, prog, heat) { const v = material.uniforms.uState.value[i]; v.x = prog; v.y = heat; },
    scarCount() { return material.uniforms.uCount.value; },
    clearScars() { material.uniforms.uCount.value = 0; },
    setExtraHtml(list) { extra = list; applyHtml(); },
    /** toạ độ three.js của (lat, lng, độ cao theo bán kính) */
    vec(lat, lng, alt = 0, out = new THREE.Vector3()) { const c = world.getCoords(lat, lng, alt); return out.set(c.x, c.y, c.z); },
    toLatLng(v) { return world.toGeoCoords({ x: v.x, y: v.y, z: v.z }); },
  };
}
