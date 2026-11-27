// 기록을 모아 숫자로 바꾼다 (정량화)

import { periodRange, inRange, lastDays, addDays, addMonths } from './dates.js';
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

// 그래프용: 일·주·월 단위로 최근 n칸의 합 (오래된 것부터)
export function bucketSeries(logs, activityId, today, unit, n) {
  const md = (key) => `${Number(key.slice(5, 7))}/${Number(key.slice(8))}`;
  let buckets;
  if (unit === 'day') {
    buckets = lastDays(today, n).map((d) => ({ from: d, to: d, label: md(d) }));
  } else if (unit === 'week') {
    const thisMonday = periodRange('week', today).from;
    buckets = Array.from({ length: n }, (_, i) => {
      const from = addDays(thisMonday, (i - n + 1) * 7);
      return { from, to: addDays(from, 6), label: md(from) };
    });
  } else if (unit === 'month') {
    const thisFirst = `${today.slice(0, 7)}-01`;
    buckets = Array.from({ length: n }, (_, i) => {
      const from = addMonths(thisFirst, i - n + 1);
      const to = addDays(addMonths(from, 1), -1);
      const m = Number(from.slice(5, 7));
      return { from, to, label: m === 1 ? `'${from.slice(2, 4)}.1월` : `${m}월` };
    });
  } else {
    throw new Error(`모르는 단위: ${unit}`);
  }
  return buckets.map((b) => ({ ...b, amount: sumLogs(logs, activityId, b) }));
}

export function dailySeries(logs, activityId, today, n) {
  return lastDays(today, n).map((date) => ({ date, amount: sumLogs(logs, activityId, { from: date, to: date }) }));
}
