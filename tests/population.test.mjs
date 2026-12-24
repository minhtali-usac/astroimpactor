// Lưới dân số WorldPop: tổng dân số, số dân quanh các thành phố, tính theo diện tích
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodePopulation, populationWithin, populationPoints } from '../src/lib/population.js';

const buf = readFileSync(new URL('../public/data/population.bin', import.meta.url));
const g = decodePopulation(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

test('tổng dân số thế giới 2020 ≈ 7,8 tỷ (UN-adjusted)', () => {
  assert.ok(g.total > 7.6e9 && g.total < 8.0e9, `${g.total}`);
});

test('số dân quanh các đô thị lớn đúng cỡ', () => {
  // bán kính 30 km quanh trung tâm; khoảng rộng vì ô lưới ~14 km
  const near = (lat, lng) => populationWithin(g, lat, lng, [30])[0];
  const hanoi = near(21.03, 105.85), hcm = near(10.78, 106.70), tokyo = near(35.68, 139.76);
  assert.ok(hanoi > 4e6 && hanoi < 1.2e7, `Hà Nội ${hanoi}`);
  assert.ok(hcm > 6e6 && hcm < 1.5e7, `TP.HCM ${hcm}`);
  assert.ok(tokyo > 1e7 && tokyo < 2.5e7, `Tokyo ${tokyo}`);
  assert.ok(near(-30, -140) < 1, 'giữa Thái Bình Dương');
});

test('số dân tăng theo bán kính và tỉ lệ với diện tích khi vòng nhỏ hơn ô', () => {
  const [a, b, c, d] = populationWithin(g, 21.03, 105.85, [1, 2, 10, 100]);
  assert.ok(a > 0 && a < b && b < c && c < d);
  assert.ok(Math.abs(b / a - 4) < 1.2, `1 km → 2 km: ×${b / a}`);
});

test('vòng khổng lồ phủ gần hết dân số thế giới, kể cả qua kinh tuyến 180° và cực', () => {
  const [all] = populationWithin(g, 0, 179.9, [21000]);
  assert.ok(all > 0.99 * g.total && all <= g.total * 1.0001, `${all / g.total}`);
  const [pole] = populationWithin(g, 89, 0, [3000]);
  assert.ok(pole >= 0 && pole < 1e7);
});

test('điểm cho lớp lục giác cộng lại bằng số dân trong vòng', () => {
  const r = 300, pts = populationPoints(g, 48.85, 2.35, r);
  const sum = pts.reduce((s, p) => s + p.n, 0), [inside] = populationWithin(g, 48.85, 2.35, [r]);
  assert.ok(Math.abs(sum / inside - 1) < 0.05, `${sum} vs ${inside}`);
});

test('gộp điểm cho vòng lớn: ít điểm hơn nhiều, tổng không đổi', () => {
  const r = 3000, full = populationPoints(g, 21.3, -89.5, r), agg = populationPoints(g, 21.3, -89.5, r, 55);
  const sum = a => a.reduce((s, p) => s + p.n, 0);
  assert.ok(agg.length * 5 < full.length, `${agg.length} / ${full.length}`);
  assert.ok(Math.abs(sum(agg) / sum(full) - 1) < 1e-9);
  assert.ok(agg.every(p => p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180));
});
