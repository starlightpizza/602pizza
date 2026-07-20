// 알림 권한 요청 + Push API 구독 + (백엔드 없이도 동작하는) 로컬 알림 배너
// 구조:
//   1) requestAndSubscribe()  : 사용자가 "알림 켜기"를 누르면 권한 요청 → (VAPID 키가 설정돼 있으면) 실제 Push 구독까지 진행
//   2) notifyLocal()          : 알림장을 쓰는 즉시, 서버 없이도 서비스워커를 통해 배너를 띄움 (지금 바로 동작)
//   3) 나중에 백엔드가 생기면 sendSubscriptionToServer()의 TODO만 채우면
//      선생님이 알림장을 쓸 때 서버 -> Push 서비스 -> 모든 구독자 배너로 자연스럽게 확장됩니다.
(function () {
  function isSupported() {
    return "serviceWorker" in navigator && "Notification" in window;
  }

  function isPushSupported() {
    return isSupported() && "PushManager" in window;
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async function sendSubscriptionToServer(subscription) {
    const endpoint = window.APP_CONFIG && window.APP_CONFIG.PUSH_SUBSCRIBE_ENDPOINT;
    if (!endpoint) {
      console.info("[push] 백엔드 미연결 상태 - 구독 정보를 서버로 보내지 않음", subscription);
      return;
    }
    // TODO: 백엔드 준비되면 이 fetch가 실제로 저장을 수행합니다.
    await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription)
    });
  }

  async function requestAndSubscribe() {
    if (!isSupported()) {
      throw new Error("이 브라우저는 알림을 지원하지 않습니다.");
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { permission, subscription: null };
    }

    const registration = await navigator.serviceWorker.ready;

    if (!isPushSupported()) {
      // Push API 자체가 없는 환경(예: 일부 iOS 버전) - 로컬 알림만 사용 가능
      return { permission, subscription: null };
    }

    const vapidKey = window.APP_CONFIG && window.APP_CONFIG.VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      // 백엔드/VAPID 키가 아직 없으면 실제 구독은 만들지 않고,
      // 알림 권한만 확보한 상태로 로컬 알림을 사용합니다.
      console.info("[push] VAPID_PUBLIC_KEY 미설정 - 로컬 알림 모드로 동작");
      return { permission, subscription: null };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey)
      });
    }

    await sendSubscriptionToServer(subscription);
    return { permission, subscription };
  }

  // 서버 없이도 지금 바로 동작하는 로컬 알림 배너
  async function notifyLocal(title, body, data) {
    if (!isSupported() || Notification.permission !== "granted") return;
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, {
      body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      tag: (data && data.tag) || "ourclass-notice",
      data: data || {}
    });
  }

  window.Push = {
    isSupported,
    isPushSupported,
    requestAndSubscribe,
    notifyLocal
  };
})();
