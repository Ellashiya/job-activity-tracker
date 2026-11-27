import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bucketSeries } from '../src/stats.js';
import { addMonths } from '../src/dates.js';

const logs = [
  { activityId: 'a', date: '2026-11-27', amount: 2 },
  { activityId: 'a', date: '2026-11-26', amount: 1 },
  { activityId: 'a', date: '2026-11-20', amount: 4 },
  { activityId: 'a', date: '2026-10-05', amount: 3 },
  { activityId: 'b', date: '2026-11-27', amount: 9 },
];

test('addMonths: 달을 넘기고 말일을 맞춘다', () => {
  assert.equal(addMonths('2026-11-01', 2), '2027-01-01');
  assert.equal(addMonths('2026-03-01', -3), '2025-12-01');
});

test('bucketSeries day: 최근 n일, 오래된 것부터', () => {
  const s = bucketSeries(logs, 'a', '2026-11-27', 'day', 3);
  assert.deepEqual(s, [
    { from: '2026-11-25', to: '2026-11-25', label: '11/25', amount: 0 },
    { from: '2026-11-26', to: '2026-11-26', label: '11/26', amount: 1 },
    { from: '2026-11-27', to: '2026-11-27', label: '11/27', amount: 2 },
  ]);
});

test('bucketSeries week: 월요일 시작 주, 마지막은 이번 주', () => {
  const s = bucketSeries(logs, 'a', '2026-11-27', 'week', 2);
  assert.deepEqual(s, [
    { from: '2026-11-16', to: '2026-11-22', label: '11/16', amount: 4 },
    { from: '2026-11-23', to: '2026-11-29', label: '11/23', amount: 3 },
  ]);
});

test('bucketSeries month: 그 달 전체, 다른 활동은 섞지 않는다', () => {
  const s = bucketSeries(logs, 'a', '2026-11-27', 'month', 3);
  assert.deepEqual(s, [
    { from: '2026-09-01', to: '2026-09-30', label: '9월', amount: 0 },
    { from: '2026-10-01', to: '2026-10-31', label: '10월', amount: 3 },
    { from: '2026-11-01', to: '2026-11-30', label: '11월', amount: 7 },
  ]);
});

test('bucketSeries month: 해가 바뀌는 1월은 연도를 붙인다', () => {
  const s = bucketSeries([], 'a', '2027-01-10', 'month', 2);
  assert.deepEqual(s.map((x) => x.label), ['12월', "'27.1월"]);
});

test('bucketSeries: 모르는 단위면 오류', () => {
  assert.throws(() => bucketSeries(logs, 'a', '2026-11-27', 'year', 3));
});
