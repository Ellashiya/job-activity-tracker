// "열심히 하고 있구나"를 보여 주는 계산. 실제 기록에서만 숫자를 만든다.

import { addDays, periodRange, inRange } from './dates.js';

// 이정표: 개수형(개), 시간형(분), 메모형(건), 기록한 날(일), 지원(곳)
export const MILESTONES = {
  count: [10, 30, 50, 100, 200, 300, 500, 1000],
  time: [600, 1800, 3000, 6000, 12000, 30000, 60000], // 10·30·50·100·200·500·1000시간
  note: [5, 10, 30, 50, 100, 200],
  days: [3, 7, 14, 30, 50, 100, 200, 365],
  apps: [1, 5, 10, 20, 30, 50, 100],
};

const daySet = (logs) => new Set(logs.map((l) => l.date));

export function streaks(logs, today) {
  const days = daySet(logs);
  const todayDone = days.has(today);
  let current = 0;
  for (let d = todayDone ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) current += 1;

  let best = 0;
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue; // 이어지는 구간의 첫날에서만 센다
    let n = 0;
    for (let x = d; days.has(x); x = addDays(x, 1)) n += 1;
    best = Math.max(best, n);
  }
  return { current, best, todayDone };
}

// 이번 주(월~오늘)와 지난주 같은 기간(월~같은 요일) 비교
export function weekCompare(logs, today) {
  const thisRange = { from: periodRange('week', today).from, to: today };
  const lastRange = { from: addDays(thisRange.from, -7), to: addDays(today, -7) };
  const pick = (r) => logs.filter((l) => inRange(l.date, r));
  const a = pick(thisRange);
  const b = pick(lastRange);
  return { thisDays: daySet(a).size, lastDays: daySet(b).size, thisLogs: a.length, lastLogs: b.length };
}

// 잔디: 월요일 시작 n주. weeks[주][요일 0=월]
export function heatmap(logs, today, weeks) {
  const counts = new Map();
  for (const l of logs) counts.set(l.date, (counts.get(l.date) ?? 0) + 1);
  const firstMonday = addDays(periodRange('week', today).from, -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const date = addDays(firstMonday, w * 7 + d);
    return { date, count: counts.get(date) ?? 0, future: date > today };
  }));
}

export function heatLevel(count) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

// before → after로 바뀔 때 새로 넘은 가장 큰 이정표 (없으면 null)
export function crossed(thresholds, before, after) {
  let hit = null;
  for (const t of thresholds) if (before < t && after >= t) hit = t;
  return hit;
}

// 날짜순으로 누적해서 각 이정표를 넘은 날짜를 찾는다
function reached(entries, thresholds) {
  const out = [];
  let total = 0;
  let i = 0;
  for (const e of entries) {
    total += e.amount;
    while (i < thresholds.length && total >= thresholds[i]) out.push({ threshold: thresholds[i++], date: e.date });
  }
  return out;
}

const byDate = (a, b) => a.date.localeCompare(b.date) || ((a.createdAt ?? 0) - (b.createdAt ?? 0));

export function achievedMilestones(activities, logs, apps) {
  const out = [];
  for (const a of activities) {
    const mine = logs.filter((l) => l.activityId === a.id).sort(byDate);
    for (const r of reached(mine, MILESTONES[a.type] ?? [])) {
      out.push({ kind: 'activity', key: `${a.id}:${r.threshold}`, label: a.name, type: a.type, ...r });
    }
  }
  const days = [...daySet(logs)].sort().map((date) => ({ date, amount: 1 }));
  for (const r of reached(days, MILESTONES.days)) out.push({ kind: 'days', key: `days:${r.threshold}`, label: '기록한 날', type: 'days', ...r });
  const appEntries = apps.filter((x) => x.appliedDate).map((x) => ({ date: x.appliedDate, amount: 1 })).sort(byDate);
  for (const r of reached(appEntries, MILESTONES.apps)) out.push({ kind: 'apps', key: `apps:${r.threshold}`, label: '지원', type: 'apps', ...r });
  return out.sort((x, y) => y.date.localeCompare(x.date) || y.threshold - x.threshold);
}
