// 앱 전역 설정
// 나중에 실제 백엔드(Push 서버)를 연결할 때 이 파일만 채우면 됩니다.
window.APP_CONFIG = {
  // TODO: 백엔드에서 발급한 VAPID 공개키를 넣으면 실제 Push API 구독이 활성화됩니다.
  // (web-push 라이브러리의 `web-push generate-vapid-keys`로 생성)
  VAPID_PUBLIC_KEY: "",

  // TODO: 구독 정보를 저장할 백엔드 엔드포인트 (예: https://api.ourclass.app/push/subscribe)
  PUSH_SUBSCRIBE_ENDPOINT: "",

  // TODO: 알림장/게시판 데이터를 실제 서버 API로 바꿀 때 사용할 베이스 URL
  API_BASE_URL: ""
};
