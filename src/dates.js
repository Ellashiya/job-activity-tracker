// 날짜 계산. 날짜는 모두 'YYYY-MM-DD' 문자열(기기 시계 기준)로 다룬다.

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return toKey(fromKey(key)) === key;
}

export function addDays(key, n) {
  const date = fromKey(key);
  date.setDate(date.getDate() + n);
  return toKey(date);
}

// 기간: day(오늘) · week(월~일) · month(그 달) · all(전체)
export function periodRange(period, today) {
  if (period === 'day') return { from: today, to: today };
  if (period === 'week') {
    const offset = (fromKey(today).getDay() + 6) % 7; // 월=0 … 일=6
    const from = addDays(today, -offset);
    return { from, to: addDays(from, 6) };
  }
  if (period === 'month') {
    const d = fromKey(today);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return { from: `${today.slice(0, 7)}-01`, to: toKey(last) };
  }
  if (period === 'all') return { from: '0000-01-01', to: '9999-12-31' };
  throw new Error(`모르는 기간: ${period}`);
}

export function inRange(key, range) {
  return key >= range.from && key <= range.to;
}

// 그 달 1일 기준으로 n달 옮긴다 (key는 1일이어야 한다)
export function addMonths(key, n) {
  const d = fromKey(key);
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

export function lastDays(today, n) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}
