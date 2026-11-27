// 활동 등록을 쉽게: 이름으로 기록 형태 추측하기, 한 번에 추가하는 예시
// 예시는 고를 수 있는 보기일 뿐이고, 분류(직무)와 목표는 비워 둔다.

const NOTE_WORDS = ['기획서', '영상', '녹화', '링크', '블로그', '글', '회고', '메모', '일기', '문서', '스크린샷'];
const TIME_WORDS = ['시간', '공부', '플레이', '연습', '강의', '코딩', '프로그래밍', '독서', '운동', '스터디'];

export function guessType(name) {
  const n = typeof name === 'string' ? name : '';
  if (NOTE_WORDS.some((w) => n.includes(w))) return 'note';
  if (TIME_WORDS.some((w) => n.includes(w))) return 'time';
  return 'count';
}

export const PRESETS = [
  { name: '버그 리포트', type: 'count' },
  { name: 'TC 작성', type: 'count' },
  { name: '게임 플레이', type: 'time' },
  { name: '공부', type: 'time' },
  { name: '프로그래밍 공부', type: 'time' },
  { name: '기획서', type: 'note' },
  { name: '작동 영상', type: 'note' },
  { name: '공고 확인', type: 'count' },
];

const key = (s) => s.replace(/\s+/g, '').toLowerCase();

export function availablePresets(activities) {
  const have = new Set(activities.map((a) => key(a.name)));
  return PRESETS.filter((p) => !have.has(key(p.name)));
}
