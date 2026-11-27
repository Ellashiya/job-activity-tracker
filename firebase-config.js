// Firebase 설정값. Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)에서 복사해 넣는다.
// 이 값들은 공개돼도 되는 값이다 (비밀번호가 아님). 기록을 지키는 것은 firestore.rules의 보안 규칙이다.
// 단, 서비스 계정 키(JSON)나 비밀번호는 절대 여기에 넣지 않는다.
export const firebaseConfig = {
  apiKey: 'AIzaSyDLP2l1Ngwgo9ecUwtz_GESIbtnd25_8rI',
  authDomain: 'job-activity-tracker-728d4.firebaseapp.com',
  projectId: 'job-activity-tracker-728d4',
  appId: '1:463847810281:web:d30d1da799d0dedec47c78',
};

export const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
