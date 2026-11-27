// 화면에 보여 줄 글자 만들기

export function formatMinutes(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}분`;
  return m === 0 ? `${h}시간` : `${h}시간 ${m}분`;
}

export function formatAmount(type, amount) {
  if (type === 'time') return formatMinutes(amount);
  if (type === 'note') return `${amount}건`;
  return `${amount}개`;
}

// 링크는 http/https 주소만 쓴다 (javascript: 같은 주소 막기)
export function safeLink(url) {
  if (typeof url !== 'string') return '';
  const u = url.trim();
  return /^https?:\/\/\S+$/i.test(u) ? u : '';
}
