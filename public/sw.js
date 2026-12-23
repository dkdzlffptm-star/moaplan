/* 모아플랜 오프라인 캐시 (서비스 워커)
 *
 * - 앱 껍데기(HTML)는 네트워크 우선 → 오프라인이면 마지막으로 받은 화면을 보여 준다.
 * - 해시가 붙은 번들(/assets/...)·폰트·아이콘은 캐시 우선(새 배포는 새 파일 이름이라 자동 갱신).
 * - 지도 타일 같은 외부 요청은 건드리지 않는다(오프라인 안내는 앱이 직접 표시).
 * - 새 버전이 설치되면 바로 활성화하고, 열려 있는 화면은 앱이 '새로고침' 배너로 알린다.
 */
const VERSION = 'moaplan-v23.117';
const SHELL = new URL('./', self.registration.scope).toString();
const SHELL_INDEX = new URL('index.html', self.registration.scope).toString();

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      // 앱 껍데기와, 그 HTML이 가리키는 현재 빌드의 번들·폰트를 함께 담아 둔다.
      // (오프라인에서 새로고침해도 옛 번들/빈 껍데기가 뜨지 않도록 설치 시점에 고정한다.)
      try {
        const res = await fetch(SHELL_INDEX, { cache: 'no-store' });
        if (res.ok) {
          const html = await res.text();
          const put = () => new Response(html, { headers: res.headers });
          await cache.put(SHELL_INDEX, put());
          await cache.put(SHELL, put());
          const assetUrls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
            .map((m) => new URL(m[1], self.registration.scope).toString())
            .filter((u) => u.startsWith(self.registration.scope) && /\.(js|css|woff2)$/.test(u));
          await cache.addAll(assetUrls).catch(() => undefined);
        } else {
          await cache.addAll([SHELL, SHELL_INDEX]).catch(() => undefined);
        }
      } catch {
        await cache.addAll([SHELL, SHELL_INDEX]).catch(() => undefined);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  // 앱은 { type: 'SKIP_WAITING' } 을 보내고, 예전 버전과의 호환을 위해 문자열도 받는다.
  const payload = event.data;
  if (payload === 'SKIP_WAITING' || (payload && payload.type === 'SKIP_WAITING')) self.skipWaiting();
});

function isCacheableAsset(url) {
  const path = url.pathname;
  return (
    path.includes('/assets/') ||
    path.endsWith('.woff2') ||
    path.endsWith('.png') ||
    path.endsWith('.svg') ||
    path.endsWith('.webmanifest') ||
    path.endsWith('.css') ||
    path.endsWith('.js')
  );
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 화면 이동: 네트워크 우선, 실패하면 캐시한 앱 껍데기
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(VERSION);
          cache.put(SHELL, fresh.clone());
          return fresh;
        } catch {
          const cache = await caches.open(VERSION);
          return (
            (await cache.match(SHELL)) ||
            (await cache.match(SHELL_INDEX)) ||
            new Response('오프라인 상태예요. 연결 후 다시 열어 주세요.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })(),
    );
    return;
  }

  if (!isCacheableAsset(url)) return;

  // 정적 파일: 캐시 우선 + 뒤에서 조용히 갱신
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(request);
      if (cached) {
        fetch(request)
          .then((response) => {
            if (response && response.ok) cache.put(request, response.clone());
          })
          .catch(() => undefined);
        return cached;
      }
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch {
        return new Response('', { status: 504 });
      }
    })(),
  );
});
