/**
 * PWA 서비스 워커 등록 + 새 버전 알림.
 *
 * - 배포 파일(빌드)에서만 등록한다(개발 서버에서는 캐시가 오히려 방해된다).
 * - 새 버전이 설치되면 `moaplan:update` 이벤트를 쏘고, 화면의 배너가 새로고침을 제안한다.
 * - 주소는 항상 배포 base(`/` 또는 `/moaplan/`) 기준으로 만든다. 해시 라우팅은 물론
 *   `/plan/...` 같은 경로형 깊은 링크에서도 sw.js를 정확히 찾기 위해서다.
 * - Capacitor 앱처럼 http(s)가 아닌 곳에서는 조용히 건너뛴다.
 */
let waitingWorker: ServiceWorker | null = null;

export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!location.protocol.startsWith('http')) return;

  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || '/';
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          window.dispatchEvent(new CustomEvent('moaplan:update'));
        }
        registration.addEventListener('updatefound', () => {
          const incoming = registration.installing;
          if (!incoming) return;
          incoming.addEventListener('statechange', () => {
            if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = incoming;
              window.dispatchEvent(new CustomEvent('moaplan:update'));
            }
          });
        });
      })
      .catch(() => {
        /* 등록 실패해도 앱은 그대로 동작한다 */
      });
  });
}

/** 새 버전으로 새로고침한다. */
export function applyUpdate() {
  if (waitingWorker) {
    waitingWorker.postMessage('SKIP_WAITING');
    waitingWorker = null;
  }
  window.setTimeout(() => window.location.reload(), 60);
}
