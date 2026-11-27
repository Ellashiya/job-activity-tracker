# 취업 활동 기록 (job-activity-tracker)

취업 활동을 숫자로 기록하고 모아 보는 웹페이지입니다. PC와 휴대폰 어디서 눌러도 같은 기록이 남습니다.

- **활동은 직접 만듭니다.** 직무·활동 이름·목표 숫자가 미리 정해져 있지 않습니다.
- **기록 형태 3가지:** 개수(+1), 시간(+30분, +1시간, 직접 입력), 메모·링크(작동 영상, 문서 링크 등)
- **목표(선택):** 하루·1주·한 달 단위 목표와 달성률
- **통계:** 이번 주·이번 달·전체 합계, 기록한 날 수, 최근 7일 막대
- **지원 기록:** 회사명(대외비)·직무·지원일·진행 상태. 회사명은 기본으로 가려져 있습니다
- **오프라인:** 연결이 끊겨도 기록하고, 다시 연결되면 자동으로 올라갑니다
- **체험 모드:** 주소 뒤에 `?demo`를 붙이면 저장 없이 둘러볼 수 있습니다

## 기록은 어디에 저장되나

- 코드는 이 GitHub 저장소(공개)에 있고, **기록은 Firebase(Firestore)에만 저장**됩니다. 저장소에는 기록이 올라가지 않습니다.
- 구글 로그인한 본인만 자기 기록(`users/{내 uid}/...`)을 읽고 쓸 수 있습니다 (`firestore.rules`).
- 로그아웃하면 그 기기에 남은 기록 사본도 지웁니다 (공용 PC 대비).
- 백업 파일(JSON)에는 회사명도 들어 있으니 공개된 곳에 두지 않습니다.

## 처음 한 번 설정 (Firebase)

Firebase 무료 요금제(Spark)로 충분합니다.

1. [Firebase 콘솔](https://console.firebase.google.com)에서 **프로젝트 추가** (Google 애널리틱스는 꺼도 됩니다)
2. **Authentication → 시작하기 → 로그인 방법 → Google** 사용 설정
3. **Firestore Database → 데이터베이스 만들기**
   - 위치: `asia-northeast3 (서울)` 추천
   - **프로덕션 모드**로 만든 뒤 **규칙** 탭에 이 저장소의 `firestore.rules` 내용을 붙여넣고 **게시**
4. **프로젝트 설정(톱니바퀴) → 내 앱 → 웹(`</>`)** 으로 앱 등록 → 나오는 `firebaseConfig`에서 `apiKey`, `authDomain`, `projectId`, `appId`를 `firebase-config.js`에 넣기
   - 이 값들은 공개돼도 되는 값입니다. 기록은 3번의 보안 규칙이 지킵니다
   - **서비스 계정 키(JSON)나 비밀번호는 절대 넣지 않습니다**
5. **Authentication → 설정 → 승인된 도메인**에 `ellashiya.github.io` 추가 (`localhost`는 기본으로 들어 있음)
6. 커밋하고 푸시하면 GitHub Actions가 테스트를 돌리고, 통과할 때만 GitHub Pages에 배포합니다

### 더 단단하게 (선택)

- 지금 규칙은 "로그인한 사람은 자기 칸만" 쓸 수 있습니다. 다른 사람이 로그인해서 자기 칸을 만드는 것까지 막으려면, 처음 로그인한 뒤 **Authentication → 사용자**에서 내 **사용자 UID**를 복사해 규칙을 이렇게 바꿉니다:
  `allow read, write: if request.auth != null && request.auth.uid == uid && uid == '내 UID';`
- [Google Cloud 콘솔](https://console.cloud.google.com/apis/credentials)에서 API 키에 **HTTP 리퍼러 제한**(`ellashiya.github.io/*`, `localhost/*`)을 걸 수 있습니다.

## 개발

```bash
node --test          # 계산 로직 테스트
npx serve .          # 로컬에서 열기 (모듈이라 file://로는 안 열림) → http://localhost:3000/?demo
```

| 파일 | 내용 |
| --- | --- |
| `index.html`, `style.css`, `app.js` | 화면 |
| `src/dates.js` | 날짜·기간 계산 |
| `src/format.js` | 표시 글자, 안전한 링크 |
| `src/validate.js` | 입력값 검사 |
| `src/stats.js` | 합계·목표 달성률·지원 상태 집계 |
| `src/memory-backend.js` | 체험 모드 저장소 |
| `src/firebase-backend.js` | 구글 로그인 + Firestore 저장소 |
| `firebase-config.js` | Firebase 웹 앱 설정값 |
| `firestore.rules` | 보안 규칙 (Firebase 콘솔에 붙여넣기) |
