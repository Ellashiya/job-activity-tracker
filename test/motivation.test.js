import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  streaks, weekCompare, heatmap, heatLevel, crossed, MILESTONES, achievedMilestones,
} from '../src/motivation.js';

const L = (date, extra = {}) => ({ activityId: 'a', date, amount: 1, ...extra });

// ── 연속 기록 ──
test('streaks: 오늘까지 이어진 날 수', () => {
  const logs = [L('2026-11-25'), L('2026-11-26'), L('2026-11-27'), L('2026-11-27')];
  assert.deepEqual(streaks(logs, '2026-11-27'), { current: 3, best: 3, todayDone: true });
});

test('streaks: 오늘 아직 안 했으면 어제까지로 센다 (아직 끊긴 게 아님)', () => {
  const logs = [L('2026-11-25'), L('2026-11-26')];
  assert.deepEqual(streaks(logs, '2026-11-27'), { current: 2, best: 2, todayDone: false });
});

test('streaks: 어제도 안 했으면 0, 최고 기록은 남는다', () => {
  const logs = [L('2026-11-01'), L('2026-11-02'), L('2026-11-03'), L('2026-11-20')];
  assert.deepEqual(streaks(logs, '2026-11-27'), { current: 0, best: 3, todayDone: false });
});

test('streaks: 기록이 없으면 모두 0', () => {
  assert.deepEqual(streaks([], '2026-11-27'), { current: 0, best: 0, todayDone: false });
});

test('streaks: 달을 넘겨도 이어진다', () => {
  const logs = [L('2026-11-30'), L('2026-12-01')];
  assert.equal(streaks(logs, '2026-12-01').current, 2);
});

// ── 지난주 같은 기간과 비교 ──
test('weekCompare: 이번 주 월~오늘과 지난주 월~같은 요일을 비교', () => {
  // 2026-11-27 금요일. 이번 주 11/23~27, 지난주 11/16~20
  const logs = [
    L('2026-11-23'), L('2026-11-27'), L('2026-11-27'),
    L('2026-11-16'), L('2026-11-21'), // 11/21(토)은 지난주 같은 기간 밖
  ];
  assert.deepEqual(weekCompare(logs, '2026-11-27'), { thisDays: 2, lastDays: 1, thisLogs: 3, lastLogs: 1 });
});

// ── 잔디(달력 칸) ──
test('heatmap: 월요일 시작, n주, 마지막 주에 오늘 포함, 미래 칸 표시', () => {
  const logs = [L('2026-11-27'), L('2026-11-27'), L('2026-11-24')];
  const weeks = heatmap(logs, '2026-11-27', 2);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0][0].date, '2026-11-16');
  assert.equal(weeks[1][0].date, '2026-11-23');
  assert.equal(weeks[1][1].count, 1); // 11/24
  assert.equal(weeks[1][4].count, 2); // 11/27
  assert.equal(weeks[1][4].future, false);
  assert.equal(weeks[1][5].future, true); // 11/28
});

test('heatLevel: 0~4단계', () => {
  assert.equal(heatLevel(0), 0);
  assert.equal(heatLevel(1), 1);
  assert.equal(heatLevel(2), 2);
  assert.equal(heatLevel(4), 3);
  assert.equal(heatLevel(9), 4);
});

// ── 이정표 ──
test('crossed: 이번에 새로 넘은 가장 큰 이정표', () => {
  assert.equal(crossed([10, 30, 50], 9, 10), 10);
  assert.equal(crossed([10, 30, 50], 8, 35), 30);
  assert.equal(crossed([10, 30, 50], 10, 12), null);
  assert.equal(crossed([10, 30, 50], 12, 9), null); // 줄어들면 없음
});

test('MILESTONES: 형태별로 있고 오름차순', () => {
  for (const k of ['count', 'time', 'note', 'days', 'apps']) {
    const t = MILESTONES[k];
    assert.ok(t.length > 0, k);
    assert.deepEqual([...t].sort((a, b) => a - b), t, k);
  }
});

test('achievedMilestones: 활동별로 넘은 이정표와 넘은 날짜', () => {
  const acts = [{ id: 'a', name: '버그 리포트', type: 'count' }];
  const logs = [
    { activityId: 'a', date: '2026-11-20', amount: 6, createdAt: 1 },
    { activityId: 'a', date: '2026-11-22', amount: 5, createdAt: 2 }, // 누적 11 → 10 달성
  ];
  const m = achievedMilestones(acts, logs, []);
  const bug = m.filter((x) => x.kind === 'activity');
  assert.deepEqual(bug, [{ kind: 'activity', key: 'a:10', label: '버그 리포트', type: 'count', threshold: 10, date: '2026-11-22' }]);
});

test('achievedMilestones: 기록한 날 수와 지원 수 이정표', () => {
  const logs = ['2026-11-01', '2026-11-02', '2026-11-05'].map((d) => L(d));
  const apps = [{ appliedDate: '2026-11-03' }];
  const m = achievedMilestones([{ id: 'a', name: 'x', type: 'count' }], logs, apps);
  const days = m.find((x) => x.kind === 'days');
  assert.deepEqual(days, { kind: 'days', key: 'days:3', label: '기록한 날', type: 'days', threshold: 3, date: '2026-11-05' });
  const app = m.find((x) => x.kind === 'apps');
  assert.deepEqual(app, { kind: 'apps', key: 'apps:1', label: '지원', type: 'apps', threshold: 1, date: '2026-11-03' });
});

test('achievedMilestones: 최근 달성이 먼저', () => {
  const acts = [{ id: 'a', name: 'x', type: 'note' }];
  const logs = Array.from({ length: 10 }, (_, i) => L(`2026-11-${String(i + 1).padStart(2, '0')}`));
  const m = achievedMilestones(acts, logs, []);
  const dates = m.map((x) => x.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('achievedMilestones: 지운 활동의 기록은 활동 이정표에서 뺀다', () => {
  const m = achievedMilestones([], [{ activityId: 'gone', date: '2026-11-01', amount: 50 }], []);
  assert.equal(m.filter((x) => x.kind === 'activity').length, 0);
});
