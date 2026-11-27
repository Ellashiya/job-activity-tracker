// 체험 모드 샘플 데이터. 실제 기록이 아니라 화면을 보여 주기 위한 임의의 예시다.
// 날짜는 오늘 기준 며칠 전으로 정해서, 언제 열어도 최근 기록처럼 보인다.

import { addDays } from './dates.js';

const ACTIVITIES = [
  { id: 'demo-bug', name: '버그 리포트', type: 'count', group: 'QA', goal: { amount: 10, period: 'week' } },
  { id: 'demo-tc', name: 'TC 작성', type: 'count', group: 'QA', goal: null },
  { id: 'demo-play', name: '게임 플레이', type: 'time', group: 'QA', goal: null },
  { id: 'demo-code', name: '프로그래밍 공부', type: 'time', group: '클라이언트', goal: { amount: 120, period: 'day' } },
  { id: 'demo-plan', name: '기획서', type: 'note', group: '기획', goal: { amount: 1, period: 'week' } },
];

// [며칠 전, 활동, 양, 메모, 링크]
const LOGS = [
  [45, 'demo-play', 90, '', ''],
  [40, 'demo-bug', 3, '', ''],
  [36, 'demo-code', 60, '', ''],
  [30, 'demo-tc', 2, '로그인 화면 TC', ''],
  [26, 'demo-bug', 5, '', ''],
  [21, 'demo-plan', 1, '퀘스트 보상 개선 기획서 (샘플)', 'https://example.com/plan-sample'],
  [18, 'demo-code', 90, '', ''],
  [14, 'demo-play', 120, '신작 튜토리얼 구간', ''],
  [12, 'demo-bug', 4, '', ''],
  [10, 'demo-tc', 3, '', ''],
  [8, 'demo-code', 120, '', ''],
  [7, 'demo-plan', 1, '인벤토리 UI 개선안 (샘플)', ''],
  [6, 'demo-bug', 2, '', ''],
  [5, 'demo-play', 60, '', ''],
  [4, 'demo-bug', 3, '', ''],
  [3, 'demo-code', 150, '', ''],
  [2, 'demo-tc', 5, '결제 흐름 TC', ''],
  [1, 'demo-bug', 4, '', ''],
  [1, 'demo-code', 90, '', 'https://example.com/demo-video-sample'],
  [0, 'demo-bug', 2, '', ''],
  [0, 'demo-play', 30, '', ''],
];

const APPS = [
  { id: 'demo-app1', company: '샘플게임즈', role: '게임 QA', daysAgo: 15, status: '서류 합격', memo: '샘플 데이터' },
  { id: 'demo-app2', company: '샘플스튜디오', role: 'QA 테스터', daysAgo: 6, status: '서류 제출', memo: '' },
];

export function demoSeed(today) {
  const base = Date.parse(`${today}T00:00:00Z`);
  const activities = ACTIVITIES.map((a, i) => ({ ...a, archived: false, createdAt: base - 60 * 86400000 + i }));
  const logs = LOGS.map(([ago, activityId, amount, note, link], i) => ({
    id: `demo-log-${i + 1}`,
    activityId,
    date: addDays(today, -ago),
    amount,
    note,
    link,
    createdAt: base - ago * 86400000 + i * 1000,
  }));
  const apps = APPS.map(({ daysAgo, ...p }, i) => ({
    ...p,
    appliedDate: addDays(today, -daysAgo),
    createdAt: base - daysAgo * 86400000 + i,
    updatedAt: base - daysAgo * 86400000 + i,
  }));
  return { activities, logs, apps };
}
