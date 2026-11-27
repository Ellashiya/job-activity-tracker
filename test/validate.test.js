import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeActivity, normalizeLog, normalizeApplication, STATUSES } from '../src/validate.js';

// ── 활동 ──
test('활동: 이름과 형태가 있으면 통과, 앞뒤 공백은 지운다', () => {
  const r = normalizeActivity({ name: '  버그 리포트 ', type: 'count', group: ' QA ' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { name: '버그 리포트', type: 'count', group: 'QA', goal: null });
});

test('활동: 이름이 비면 실패', () => {
  assert.equal(normalizeActivity({ name: '   ', type: 'count' }).ok, false);
});

test('활동: 이름은 40자까지', () => {
  assert.equal(normalizeActivity({ name: 'a'.repeat(40), type: 'count' }).ok, true);
  assert.equal(normalizeActivity({ name: 'a'.repeat(41), type: 'count' }).ok, false);
});

test('활동: 형태는 count·time·note만', () => {
  assert.equal(normalizeActivity({ name: 'x', type: 'time' }).ok, true);
  assert.equal(normalizeActivity({ name: 'x', type: 'note' }).ok, true);
  assert.equal(normalizeActivity({ name: 'x', type: 'money' }).ok, false);
});

test('활동: 분류는 비워도 되고 20자까지', () => {
  assert.equal(normalizeActivity({ name: 'x', type: 'count' }).value.group, '');
  assert.equal(normalizeActivity({ name: 'x', type: 'count', group: 'a'.repeat(21) }).ok, false);
});

test('활동: 목표는 선택. 있으면 양의 정수와 기간', () => {
  const r = normalizeActivity({ name: 'x', type: 'count', goal: { amount: '5', period: 'week' } });
  assert.deepEqual(r.value.goal, { amount: 5, period: 'week' });
  assert.equal(normalizeActivity({ name: 'x', type: 'count', goal: { amount: '', period: 'week' } }).value.goal, null);
  assert.equal(normalizeActivity({ name: 'x', type: 'count', goal: { amount: 0, period: 'week' } }).ok, false);
  assert.equal(normalizeActivity({ name: 'x', type: 'count', goal: { amount: 1.5, period: 'week' } }).ok, false);
  assert.equal(normalizeActivity({ name: 'x', type: 'count', goal: { amount: 3, period: 'year' } }).ok, false);
});

test('활동: 시간형 목표는 분 단위로 받는다', () => {
  const r = normalizeActivity({ name: '공부', type: 'time', goal: { amount: 480, period: 'day' } });
  assert.deepEqual(r.value.goal, { amount: 480, period: 'day' });
});

// ── 기록 ──
const countAct = { type: 'count' };
const timeAct = { type: 'time' };
const noteAct = { type: 'note' };

test('기록: 개수형은 1~999 정수', () => {
  assert.deepEqual(normalizeLog({ date: '2026-11-27', amount: '3' }, countAct).value,
    { date: '2026-11-27', amount: 3, note: '', link: '' });
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 0 }, countAct).ok, false);
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 1000 }, countAct).ok, false);
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 2.5 }, countAct).ok, false);
});

test('기록: 시간형은 1~1440분', () => {
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 1440 }, timeAct).ok, true);
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 1441 }, timeAct).ok, false);
});

test('기록: 메모형은 메모나 링크 중 하나가 있어야 하고 양은 1', () => {
  const r = normalizeLog({ date: '2026-11-27', note: ' 기획서 v1 ', link: '' }, noteAct);
  assert.deepEqual(r.value, { date: '2026-11-27', amount: 1, note: '기획서 v1', link: '' });
  assert.equal(normalizeLog({ date: '2026-11-27', note: ' ', link: '' }, noteAct).ok, false);
  assert.equal(normalizeLog({ date: '2026-11-27', link: 'https://youtu.be/x' }, noteAct).ok, true);
});

test('기록: 링크는 http/https만', () => {
  assert.equal(normalizeLog({ date: '2026-11-27', link: 'javascript:alert(1)' }, noteAct).ok, false);
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 1, link: 'ftp://x' }, countAct).ok, false);
});

test('기록: 개수·시간형에도 메모와 링크를 붙일 수 있다', () => {
  const r = normalizeLog({ date: '2026-11-27', amount: 2, note: '메모', link: 'https://a.com' }, countAct);
  assert.deepEqual(r.value, { date: '2026-11-27', amount: 2, note: '메모', link: 'https://a.com' });
});

test('기록: 메모는 500자까지', () => {
  assert.equal(normalizeLog({ date: '2026-11-27', note: 'a'.repeat(501) }, noteAct).ok, false);
});

test('기록: 날짜가 이상하거나 미래면 실패', () => {
  assert.equal(normalizeLog({ date: '2026-13-01', amount: 1 }, countAct).ok, false);
  assert.equal(normalizeLog({ date: '2026-11-28', amount: 1 }, countAct, '2026-11-27').ok, false);
  assert.equal(normalizeLog({ date: '2026-11-27', amount: 1 }, countAct, '2026-11-27').ok, true);
});

// ── 지원 기록 ──
test('지원: 회사명과 날짜, 상태가 있으면 통과', () => {
  const r = normalizeApplication({ company: ' 어느 회사 ', role: ' QA ', appliedDate: '2026-11-20', status: '서류 제출', memo: '' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { company: '어느 회사', role: 'QA', appliedDate: '2026-11-20', status: '서류 제출', memo: '' });
});

test('지원: 회사명이 비면 실패', () => {
  assert.equal(normalizeApplication({ company: '', appliedDate: '2026-11-20', status: '서류 제출' }).ok, false);
});

test('지원: 정해진 상태만', () => {
  assert.equal(normalizeApplication({ company: 'a', appliedDate: '2026-11-20', status: '모름' }).ok, false);
  for (const s of STATUSES) {
    assert.equal(normalizeApplication({ company: 'a', appliedDate: '2026-11-20', status: s }).ok, true);
  }
});

test('지원: 날짜가 이상하면 실패', () => {
  assert.equal(normalizeApplication({ company: 'a', appliedDate: '20261120', status: '서류 제출' }).ok, false);
});
