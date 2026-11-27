import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sumLogs, activitySummary, applicationSummary, groupActivities, dailySeries } from '../src/stats.js';

const logs = [
  { activityId: 'a', date: '2026-11-27', amount: 2 },
  { activityId: 'a', date: '2026-11-27', amount: 1 },
  { activityId: 'a', date: '2026-11-24', amount: 4 }, // 같은 주 월요일
  { activityId: 'a', date: '2026-11-20', amount: 5 }, // 지난주, 같은 달
  { activityId: 'a', date: '2026-10-31', amount: 10 }, // 지난달
  { activityId: 'b', date: '2026-11-27', amount: 60 },
];

test('sumLogs는 활동과 기간으로 더한다', () => {
  assert.equal(sumLogs(logs, 'a', { from: '2026-11-27', to: '2026-11-27' }), 3);
  assert.equal(sumLogs(logs, 'b', { from: '2026-11-27', to: '2026-11-27' }), 60);
  assert.equal(sumLogs(logs, 'c', { from: '0000-01-01', to: '9999-12-31' }), 0);
});

test('activitySummary는 오늘·이번 주·이번 달·전체를 낸다', () => {
  const s = activitySummary({ id: 'a', goal: null }, logs, '2026-11-27');
  assert.deepEqual({ day: s.day, week: s.week, month: s.month, all: s.all }, { day: 3, week: 7, month: 12, all: 22 });
  assert.equal(s.goal, null);
});

test('activitySummary 목표: 기간에 맞춰 진행률을 낸다', () => {
  const s = activitySummary({ id: 'a', goal: { amount: 10, period: 'week' } }, logs, '2026-11-27');
  assert.deepEqual(s.goal, { done: 7, target: 10, ratio: 0.7, period: 'week', met: false });
});

test('activitySummary 목표: 넘으면 ratio는 1에서 멈추고 met', () => {
  const s = activitySummary({ id: 'a', goal: { amount: 2, period: 'day' } }, logs, '2026-11-27');
  assert.deepEqual(s.goal, { done: 3, target: 2, ratio: 1, period: 'day', met: true });
});

test('applicationSummary는 상태별로 센다', () => {
  const apps = [
    { status: '서류 제출' }, { status: '서류 제출' }, { status: '면접' }, { status: '불합격' },
  ];
  const s = applicationSummary(apps);
  assert.equal(s.total, 4);
  assert.equal(s.byStatus['서류 제출'], 2);
  assert.equal(s.byStatus['면접'], 1);
  assert.equal(s.byStatus['최종 합격'], 0);
});

test('applicationSummary는 기간 안의 지원만 셀 수 있다', () => {
  const apps = [{ status: '서류 제출', appliedDate: '2026-11-27' }, { status: '서류 제출', appliedDate: '2026-10-01' }];
  assert.equal(applicationSummary(apps, { from: '2026-11-01', to: '2026-11-30' }).total, 1);
});

test('groupActivities는 분류별로 묶고 분류 없음은 맨 뒤', () => {
  const acts = [
    { id: '1', name: 'TC', group: 'QA' },
    { id: '2', name: '공부 기록', group: '' },
    { id: '3', name: '기획서', group: '기획' },
    { id: '4', name: '버그 리포트', group: 'QA' },
  ];
  const g = groupActivities(acts);
  assert.deepEqual(g.map((x) => x.group), ['QA', '기획', '']);
  assert.deepEqual(g[0].items.map((x) => x.id), ['1', '4']);
});

test('groupActivities는 보관한 활동을 뺀다', () => {
  const g = groupActivities([{ id: '1', name: 'a', group: '', archived: true }, { id: '2', name: 'b', group: '' }]);
  assert.deepEqual(g[0].items.map((x) => x.id), ['2']);
});

test('dailySeries는 최근 n일의 날짜별 합', () => {
  assert.deepEqual(dailySeries(logs, 'a', '2026-11-27', 4), [
    { date: '2026-11-24', amount: 4 },
    { date: '2026-11-25', amount: 0 },
    { date: '2026-11-26', amount: 0 },
    { date: '2026-11-27', amount: 3 },
  ]);
});
