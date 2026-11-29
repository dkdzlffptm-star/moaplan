/**
 * PWA 서비스 워커 등록 + 새 버전 알림.
 *
 * - 배포 파일(빌드)에서만 등록한다(개발 서버에서는 캐시가 오히려 방해된다).
 * - Capacitor 네이티브 앱(Android/iOS)에서는 등록하지 않고 이미 등록된 것도 해제한다.
 *   앱은 스토어 업데이트로 새 번들을 받는데, 웹뷰 안의 서비스 워커가 옛 JS를 계속 돌려주면
 *   업데이트 후에도 구버전 화면이 뜨는 고질적인 문제가 생긴다.
 * - 새 버전이 설치되면 `moaplan:update` 이벤트를 쏘고, 화면의 배너가 새로고침을 제안한다.
 * - 주소는 항상 배포 base(`/` 또는 `/moaplan/`) 기준으로 만든다. 해시 라우팅은 물론
 *   `/plan/...` 같은 경로형 깊은 링크에서도 sw.js를 정확히 찾기 위해서다.
 */
import { Capacitor } from '@capacitor/core';

let waitingWorker: ServiceWorker | null = null;
let reloading = false;

/** 네이티브 앱인지. 네이티브에서는 서비스 워커를 쓰지 않는다. */
function isNativeApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    /* Capacitor 가 없어도 웹으로 동작한다 */
  }
  return location.protocol === 'capacitor:' || location.protocol === 'ionic:';
}

export function registerServiceWorker() {
  if (!import.meta.env.PROD) return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  if (isNativeApp()) {
    // 이전 버전에서 등록된 워커가 남아 있으면 해제한다(스토어 업데이트가 바로 반영되도록).
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((reg) => reg.unregister()))
      .catch(() => undefined);
    return;
  }
  if (!location.protocol.startsWith('http')) return;

  // 새 워커가 제어권을 넘겨받으면 한 번만 새로고침한다(무한 새로고침 방지).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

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

/**
 * 새 버전으로 전환한다.
 * 새 워커에 활성화를 요청하면 `controllerchange`가 오고 그때 새로고침된다.
 * (컨트롤러가 바뀌지 않는 환경을 위해 1.2초 뒤 한 번 더 확인한다.)
 */
export function applyUpdate() {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    waitingWorker = null;
  }
  window.setTimeout(() => {
    if (!reloading) {
      reloading = true;
      window.location.reload();
    }
  }, 1200);
}
