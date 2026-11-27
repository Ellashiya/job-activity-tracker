// 저장하기 전에 입력값을 검사하고 다듬는다.
// 결과: { ok: true, value } 또는 { ok: false, error }

import { isDateKey } from './dates.js';
import { safeLink } from './format.js';

export const TYPES = ['count', 'time', 'note'];
export const PERIODS = ['day', 'week', 'month'];
export const STATUSES = ['준비 중', '서류 제출', '서류 합격', '면접', '최종 합격', '불합격', '지원 취소'];

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const fail = (error) => ({ ok: false, error });
const toInt = (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v);

export function normalizeActivity(input) {
  const name = text(input.name);
  if (!name) return fail('활동 이름을 적어 주세요.');
  if (name.length > 40) return fail('활동 이름은 40자까지예요.');
  if (!TYPES.includes(input.type)) return fail('기록 형태를 골라 주세요.');
  const group = text(input.group);
  if (group.length > 20) return fail('분류는 20자까지예요.');

  let goal = null;
  const g = input.goal;
  if (g && !(g.amount === '' || g.amount === null || g.amount === undefined)) {
    const amount = toInt(g.amount);
    if (!Number.isInteger(amount) || amount < 1) return fail('목표는 1 이상의 정수로 적어 주세요.');
    if (!PERIODS.includes(g.period)) return fail('목표 기간을 골라 주세요.');
    goal = { amount, period: g.period };
  }
  return { ok: true, value: { name, type: input.type, group, goal } };
}

export function normalizeLog(input, activity, today) {
  if (!isDateKey(input.date)) return fail('날짜가 올바르지 않아요.');
  if (today && input.date > today) return fail('미래 날짜에는 기록할 수 없어요.');

  const note = text(input.note);
  if (note.length > 500) return fail('메모는 500자까지예요.');
  const rawLink = text(input.link);
  const link = safeLink(rawLink);
  if (rawLink && !link) return fail('링크는 http:// 또는 https://로 시작해야 해요.');

  let amount;
  if (activity.type === 'note') {
    if (!note && !link) return fail('메모나 링크 중 하나는 적어 주세요.');
    amount = 1;
  } else {
    amount = toInt(input.amount);
    const max = activity.type === 'time' ? 1440 : 999;
    if (!Number.isInteger(amount) || amount < 1 || amount > max) {
      return fail(activity.type === 'time' ? '시간은 1~1440분으로 적어 주세요.' : '개수는 1~999로 적어 주세요.');
    }
  }
  return { ok: true, value: { date: input.date, amount, note, link } };
}

export function normalizeApplication(input) {
  const company = text(input.company);
  if (!company) return fail('회사명을 적어 주세요.');
  if (company.length > 60) return fail('회사명은 60자까지예요.');
  const role = text(input.role);
  if (role.length > 60) return fail('직무는 60자까지예요.');
  if (!isDateKey(input.appliedDate)) return fail('지원일이 올바르지 않아요.');
  if (!STATUSES.includes(input.status)) return fail('진행 상태를 골라 주세요.');
  const memo = text(input.memo);
  if (memo.length > 500) return fail('메모는 500자까지예요.');
  return { ok: true, value: { company, role, appliedDate: input.appliedDate, status: input.status, memo } };
}
