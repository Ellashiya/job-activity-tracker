import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMinutes, formatAmount, safeLink } from '../src/format.js';

test('formatMinutes는 시간과 분으로 나눈다', () => {
  assert.equal(formatMinutes(0), '0분');
  assert.equal(formatMinutes(45), '45분');
  assert.equal(formatMinutes(60), '1시간');
  assert.equal(formatMinutes(150), '2시간 30분');
});

test('formatAmount는 활동 형태에 맞게 쓴다', () => {
  assert.equal(formatAmount('count', 7), '7개');
  assert.equal(formatAmount('time', 90), '1시간 30분');
  assert.equal(formatAmount('note', 3), '3건');
});

test('safeLink는 http/https 주소만 남긴다', () => {
  assert.equal(safeLink('https://youtu.be/abc'), 'https://youtu.be/abc');
  assert.equal(safeLink(' http://a.com '), 'http://a.com');
  assert.equal(safeLink('javascript:alert(1)'), '');
  assert.equal(safeLink('youtu.be/abc'), '');
  assert.equal(safeLink(''), '');
  assert.equal(safeLink(undefined), '');
});
