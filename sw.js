/* 내일 레벨업 · 홈 화면 추가 + 오프라인 실행용 서비스 워커 */
const VERSION = 'naeil-levelup-v2-2026-12-13-f';
const CACHE = VERSION;

const CORE = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon.png',
  './assets/og-cover.jpg',
  './assets/char_rookie.jpg',
  './assets/char_normal.jpg',
  './assets/char_handsome.jpg',
  './assets/char_luxury.jpg',
  './assets/char_crisis.jpg',
  './assets/char_f_rookie.jpg',
  './assets/char_f_normal.jpg',
  './assets/char_f_handsome.jpg',
  './assets/char_f_luxury.jpg',
  './assets/char_f_crisis.jpg',
  './assets/healing_bgm.mp3'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 한 파일이 실패해도 설치는 계속 진행한다.
    await Promise.all(CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('notificationclick', (event) => {
  // 리마인더 알림을 누르면 앱을 연다. 이미 열린 창이 있으면 그 창을 앞으로.
  event.notification.close();
  event.waitUntil((async () => {
    const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) {
      if (w.url && w.url.indexOf(self.registration.scope) === 0) { try { return await w.focus(); } catch (e) { return; } }
    }
    return self.clients.openWindow(url);
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 페이지 이동은 네트워크 우선(새 버전이 바로 반영), 실패하면 저장본으로 연다.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put('./index.html', fresh.clone()).catch(() => {});
        return fresh;
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // 이미지·음악·매니페스트는 저장본 우선.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (e) {
      return hit || Response.error();
    }
  })());
});
