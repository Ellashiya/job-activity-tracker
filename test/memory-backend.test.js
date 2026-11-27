import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryBackend } from '../src/memory-backend.js';

test('구독하면 처음에 빈 목록을 받는다', () => {
  const b = createMemoryBackend();
  const seen = [];
  b.subscribe('logs', (rows) => seen.push(rows));
  assert.deepEqual(seen, [[]]);
});

test('add하면 id가 붙고 구독자에게 알린다', async () => {
  const b = createMemoryBackend();
  let last;
  b.subscribe('logs', (rows) => { last = rows; });
  const id = await b.add('logs', { amount: 1 });
  assert.equal(typeof id, 'string');
  assert.deepEqual(last, [{ id, amount: 1 }]);
});

test('update는 필드를 합치고 remove는 지운다', async () => {
  const b = createMemoryBackend();
  let last;
  b.subscribe('apps', (rows) => { last = rows; });
  const id = await b.add('apps', { company: 'a', status: '서류 제출' });
  await b.update('apps', id, { status: '면접' });
  assert.deepEqual(last, [{ id, company: 'a', status: '면접' }]);
  await b.remove('apps', id);
  assert.deepEqual(last, []);
});

test('컬렉션끼리 섞이지 않고, 구독 해제하면 더 알리지 않는다', async () => {
  const b = createMemoryBackend();
  let calls = 0;
  const off = b.subscribe('logs', () => { calls += 1; });
  await b.add('apps', { company: 'a' });
  assert.equal(calls, 1);
  off();
  await b.add('logs', { amount: 1 });
  assert.equal(calls, 1);
});

test('받은 목록을 고쳐도 저장된 값은 바뀌지 않는다', async () => {
  const b = createMemoryBackend();
  let last;
  b.subscribe('logs', (rows) => { last = rows; });
  await b.add('logs', { amount: 1 });
  last[0].amount = 99;
  await b.add('logs', { amount: 2 });
  assert.equal(last[0].amount, 1);
});
