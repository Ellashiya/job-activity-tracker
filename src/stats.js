// 기록을 모아 숫자로 바꾼다 (정량화)

import { periodRange, inRange, lastDays } from './dates.js';
import { STATUSES } from './validate.js';

export function sumLogs(logs, activityId, range) {
  let total = 0;
  for (const l of logs) {
    if (l.activityId === activityId && inRange(l.date, range)) total += l.amount;
  }
  return total;
}

export function activitySummary(activity, logs, today) {
  const sum = (p) => sumLogs(logs, activity.id, periodRange(p, today));
  const s = { day: sum('day'), week: sum('week'), month: sum('month'), all: sum('all'), goal: null };
  if (activity.goal) {
    const { amount: target, period } = activity.goal;
    const done = s[period];
    s.goal = { done, target, ratio: Math.min(1, done / target), period, met: done >= target };
  }
  return s;
}

export function applicationSummary(apps, range) {
  const list = range ? apps.filter((a) => inRange(a.appliedDate, range)) : apps;
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const a of list) if (a.status in byStatus) byStatus[a.status] += 1;
  return { total: list.length, byStatus };
}

// 분류별로 묶기. 분류는 처음 나온 순서(만든 순서), 분류 없음('')은 맨 뒤, 보관한 활동은 뺀다.
export function groupActivities(activities) {
  const map = new Map();
  for (const a of activities) {
    if (a.archived) continue;
    const key = a.group || '';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(a);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : 0) - (b === '' ? 1 : 0))
    .map(([group, items]) => ({ group, items }));
}

export function dailySeries(logs, activityId, today, n) {
  return lastDays(today, n).map((date) => ({ date, amount: sumLogs(logs, activityId, { from: date, to: date }) }));
}
