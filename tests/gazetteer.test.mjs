import test from 'node:test';
import assert from 'node:assert/strict';
import { searchPlaces, parseCoords, fold, PLACES, COUNTRIES } from '../src/lib/gazetteer.js';

test('bỏ dấu tiếng Việt khi so khớp', () => {
  assert.equal(fold('Hà Nội'), 'ha noi');
  assert.equal(fold('Đà Lạt'), 'da lat');
});

test('tìm có dấu, không dấu, viết liền, tên tiếng Anh, tên gọi khác', () => {
  for (const q of ['Hà Nội', 'ha noi', 'hanoi', 'Hanoi']) assert.equal(searchPlaces(q)[0].vi, 'Hà Nội', q);
  assert.equal(searchPlaces('sai gon')[0].vi, 'TP. Hồ Chí Minh');
  assert.equal(searchPlaces('London')[0].vi, 'Luân Đôn');
  assert.equal(searchPlaces('everest')[0].en, 'Mount Everest');
  assert.equal(searchPlaces('chicxulub')[0].kind, 'crater');
});

test('gõ tên nước ra thủ đô trước', () => {
  assert.equal(searchPlaces('nhat ban')[0].vi, 'Tokyo');
  assert.equal(searchPlaces('France')[0].vi, 'Paris');
});

test('chuỗi rỗng hoặc vô nghĩa không trả gì', () => {
  assert.deepEqual(searchPlaces(''), []);
  assert.deepEqual(searchPlaces('zzqxw'), []);
});

test('toạ độ và mã quốc gia hợp lệ', () => {
  for (const [vi, en, lat, lng, cc] of PLACES) {
    assert.ok(Math.abs(lat) <= 90 && Math.abs(lng) <= 180, vi);
    assert.ok(vi && en, `${vi} thiếu tên`);
    assert.ok(cc === null || COUNTRIES[cc], `${vi}: mã ${cc}`);
  }
});

test('đọc toạ độ gõ tay', () => {
  assert.deepEqual(parseCoords('21.03, 105.85'), { lat: 21.03, lng: 105.85 });
  assert.deepEqual(parseCoords('21,03 105,85'), { lat: 21.03, lng: 105.85 });
  assert.deepEqual(parseCoords('33.9 S 18.4 E'), { lat: -33.9, lng: 18.4 });
  assert.deepEqual(parseCoords('40.7N 74W'), { lat: 40.7, lng: -74 });
  assert.equal(parseCoords('95, 10'), null);
  assert.equal(parseCoords('Paris'), null);
});
