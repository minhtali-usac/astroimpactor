// Bộ dịch Việt → Anh: khớp khung có số liệu, chuỗi ghép, chỗ chèn liền nhau
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, tr } from '../src/lib/i18n.js';
import { EN } from '../src/i18n/en.js';
import { allSkeletons } from '../scripts/i18n-extract.mjs';

compile(EN);

test('mọi khung chữ trong mã nguồn đều có bản dịch', () => {
  const missing = [...allSkeletons().keys()].filter(s => !(s in EN));
  assert.deepEqual(missing, []);
});

test('bản dịch giữ đủ các chỗ chèn {n}', () => {
  for (const [vi, en] of Object.entries(EN)) {
    const ph = s => [...new Set(s.match(/\{\d+\}/g) || [])].sort().join();
    assert.equal(ph(en), ph(vi), vi);
  }
});

test('khớp khung có số liệu và chuỗi ghép', () => {
  assert.equal(tr('Còn thiếu 120 km để ra khỏi vòng đỏ.'), '120 km more to get out of the red ring.');
  assert.equal(tr('Quan sát NEO · Hệ Mặt Trời 3D'), 'NEO Observer · 3D Solar System');
  assert.equal(tr('Sao chổi (băng) — 1,000 kg/m³'), 'Comet (ice) — 1,000 kg/m³');
  assert.equal(tr('Overpressure 190 kPa, gusts 277 m/s (996 km/h) — bê tông cốt thép bị phá huỷ; ~90% cây đổ.'.replace(/^Overpressure/, 'Áp suất dư').replace('gusts', 'gió giật')),
    'Overpressure 190 kPa, gusts 277 m/s (996 km/h) — reinforced concrete destroyed; ~90% of trees blown down.');
  assert.equal(tr('Phủ một lớp dày 18 cm, mảnh trung bình cỡ 8.6 cm.'), 'Blanketed by a layer of 18 cm, typical fragment ~8.6 cm.');
  assert.equal(tr('  Hố  va chạm '), ' Impact crater ');
  assert.equal(tr('Không phải tiếng Việt'), 'Không phải tiếng Việt');
});
