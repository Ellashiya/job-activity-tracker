import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toKey, addDays, isDateKey, periodRange, inRange, lastDays } from '../src/dates.js';

test('toKey는 YYYY-MM-DD로 0을 붙인다', () => {
  assert.equal(toKey(new Date(2026, 0, 5)), '2026-01-05');
});

test('addDays는 달과 해를 넘긴다', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('isDateKey는 실제 있는 날짜만 받는다', () => {
  assert.equal(isDateKey('2026-11-27'), true);
  assert.equal(isDateKey('2026-02-30'), false);
  assert.equal(isDateKey('2026-1-5'), false);
  assert.equal(isDateKey(''), false);
  assert.equal(isDateKey(undefined), false);
});

test('periodRange day는 오늘 하루', () => {
  assert.deepEqual(periodRange('day', '2026-11-27'), { from: '2026-11-27', to: '2026-11-27' });
});

test('periodRange week는 월요일부터 일요일', () => {
  // 2026-11-27은 금요일
  assert.deepEqual(periodRange('week', '2026-11-27'), { from: '2026-11-23', to: '2026-11-29' });
  // 일요일은 그 주의 마지막 날
  assert.deepEqual(periodRange('week', '2026-11-29'), { from: '2026-11-23', to: '2026-11-29' });
});

test('periodRange month는 그 달 1일부터 말일', () => {
  assert.deepEqual(periodRange('month', '2026-02-10'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(periodRange('month', '2028-02-10'), { from: '2028-02-01', to: '2028-02-29' });
});

test('periodRange all은 범위 제한 없음', () => {
  assert.deepEqual(periodRange('all', '2026-11-27'), { from: '0000-01-01', to: '9999-12-31' });
});

test('periodRange는 모르는 기간이면 오류', () => {
  assert.throws(() => periodRange('year', '2026-11-27'));
});

test('inRange는 양 끝을 포함한다', () => {
  const r = { from: '2026-11-23', to: '2026-11-29' };
  assert.equal(inRange('2026-11-23', r), true);
  assert.equal(inRange('2026-11-29', r), true);
  assert.equal(inRange('2026-11-30', r), false);
});

test('lastDays는 오늘을 마지막으로 n일', () => {
  assert.deepEqual(lastDays('2026-12-01', 3), ['2026-11-29', '2026-11-30', '2026-12-01']);
});
