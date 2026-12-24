// Kiểm thử dữ liệu tĩnh trong public/data và cách đọc chúng:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitLines } from '../src/lib/format.js';

test('Tách dòng: LF và CRLF cho cùng kết quả', () => {
  assert.deepEqual(splitLines('433\r\n2024YR4\r\n99942'), ['433', '2024YR4', '99942']);
  assert.deepEqual(splitLines('433\n2024YR4\n99942'), ['433', '2024YR4', '99942']);
});

test('Danh sách tên NEO: tra được các tiểu hành tinh nổi tiếng', () => {
  const names = splitLines(readFileSync(new URL('../public/data/neo_names.txt', import.meta.url), 'utf8'));
  const idx = new Set(names);
  for (const k of ['433', '99942', '101955', '2024YR4']) assert.ok(idx.has(k), `thiếu ${k}`);
  assert.ok(names.every(n => !/\s/.test(n)), 'tên không được chứa khoảng trắng hay \\r');
});
