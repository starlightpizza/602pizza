// 서비스 워커: 앱 셸 캐싱(오프라인 지원) + 실제 Push API 이벤트 처리
const CACHE_NAME = "ourclass-shell-v4";
const APP_SHELL = [
  "./",
  "index.html",
  "manifest.json",
  "style.css",
  "config.js",
  "store.js",
  "push.js",
  "app.js",
  "icon-192.png",
  "icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});

// 실제 백엔드에서 Push API로 메시지를 보낼 때 여기서 배너를 띄웁니다.
// 서버가 보내는 payload 예시: { title: "새 알림장", body: "...", url: "index.html?tab=notice" }
self.addEventListener("push", (event) => {
  let payload = { title: "우리반 홈페이지", body: "새 알림이 도착했어요." };
  if (event.data) {
    try {
      payload = Object.assign(payload, event.data.json());
    } catch (e) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      tag: payload.tag || "ourclass-notice",
      data: { url: payload.url || "index.html" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || "index.html";
  const targetUrl = new URL(targetPath, self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.split("?")[0] === targetUrl.split("?")[0] && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
