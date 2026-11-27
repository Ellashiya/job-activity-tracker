import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessType, PRESETS, availablePresets } from '../src/presets.js';
import { normalizeActivity } from '../src/validate.js';

test('guessType: 시간으로 재는 활동', () => {
  for (const n of ['프로그래밍 공부', '게임 플레이', '자격증 공부', '코딩 연습', '강의 듣기', '포트폴리오 작업 시간']) {
    assert.equal(guessType(n), 'time', n);
  }
});

test('guessType: 메모·링크로 남기는 활동', () => {
  for (const n of ['기획서', '작동 영상 녹화', '블로그 글', '회고 메모', '포트폴리오 링크']) {
    assert.equal(guessType(n), 'note', n);
  }
});

test('guessType: 나머지는 개수', () => {
  for (const n of ['버그 리포트', 'TC 작성', '공고 확인', '', '   ']) {
    assert.equal(guessType(n), 'count', JSON.stringify(n));
  }
});

test('guessType: 기획서 공부처럼 둘 다 있으면 메모가 먼저 (만든 결과물이 남는 쪽)', () => {
  assert.equal(guessType('기획서 작성'), 'note');
});

test('PRESETS: 모두 입력 검사를 통과하고 분류·목표는 비어 있다 (직무를 정하지 않음)', () => {
  assert.ok(PRESETS.length >= 6);
  for (const p of PRESETS) {
    const r = normalizeActivity(p);
    assert.equal(r.ok, true, p.name);
    assert.equal(r.value.group, '');
    assert.equal(r.value.goal, null);
  }
});

test('PRESETS: 이름이 겹치지 않는다', () => {
  const names = PRESETS.map((p) => p.name);
  assert.equal(new Set(names).size, names.length);
});

test('availablePresets: 이미 있는 활동(보관 포함, 띄어쓰기·대소문자 무시)은 뺀다', () => {
  const acts = [{ name: '버그리포트' }, { name: 'tc 작성', archived: true }];
  const names = availablePresets(acts).map((p) => p.name);
  assert.ok(!names.includes('버그 리포트'));
  assert.ok(!names.includes('TC 작성'));
  assert.ok(names.includes('게임 플레이'));
});
