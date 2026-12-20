// 앱 설정. 버전은 tools/bump.py 가 자동으로 바꿔요.
const CONFIG = {
  APP_VERSION: "1.1.0",
  // ── 나중에 '선생님이 온라인으로 전체 기록 보기'를 켤 때 채우는 곳 ──
  // 비워 두면 기록은 이 기기 안에만 저장되고, 서버로는 아무것도 보내지 않아요.
  SYNC_URL: "",   // 예: Apps Script 웹앱 주소 (docs: README.md '온라인 기록 모으기')
  SYNC_KEY: ""    // 서버와 맞추는 비밀 문구
};
