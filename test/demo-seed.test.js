import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoSeed } from '../src/demo-seed.js';
import { normalizeActivity, normalizeLog, normalizeApplication } from '../src/validate.js';
import { createMemoryBackend } from '../src/memory-backend.js';

const today = '2026-11-27';
const seed = demoSeed(today);

test('샘플 기록은 20개 정도', () => {
  assert.ok(seed.logs.length >= 18 && seed.logs.length <= 24, String(seed.logs.length));
});

test('샘플 활동·기록·지원은 모두 입력 검사를 통과한다', () => {
  for (const a of seed.activities) assert.equal(normalizeActivity(a).ok, true, a.name);
  for (const l of seed.logs) {
    const a = seed.activities.find((x) => x.id === l.activityId);
    assert.ok(a, `활동 없음: ${l.activityId}`);
    assert.equal(normalizeLog(l, a, today).ok, true, JSON.stringify(l));
  }
  for (const p of seed.apps) assert.equal(normalizeApplication(p).ok, true, p.company);
});

test('샘플 기록은 오늘 기준 날짜로, 미래는 없고 오늘 기록이 있다', () => {
  assert.ok(seed.logs.every((l) => l.date <= today));
  assert.ok(seed.logs.some((l) => l.date === today));
  // 월별 그래프가 보이도록 지난달 기록도 있다
  assert.ok(seed.logs.some((l) => l.date < '2026-11-01'));
});

test('샘플 지원 회사명은 샘플임이 드러난다', () => {
  assert.ok(seed.apps.length > 0);
  assert.ok(seed.apps.every((p) => p.company.includes('샘플')));
});

test('같은 날이면 같은 샘플 (createdAt 순서도 정해짐)', () => {
  assert.deepEqual(demoSeed(today), seed);
  const times = seed.logs.map((l) => l.createdAt);
  assert.equal(new Set(times).size, times.length);
});

test('메모리 저장소에 처음 데이터를 넣을 수 있다', async () => {
  const b = createMemoryBackend({ logs: [{ id: 'x', amount: 1 }] });
  let last;
  b.subscribe('logs', (rows) => { last = rows; });
  assert.deepEqual(last, [{ id: 'x', amount: 1 }]);
  const id = await b.add('logs', { amount: 2 });
  assert.notEqual(id, 'x');
  assert.equal(last.length, 2);
});
