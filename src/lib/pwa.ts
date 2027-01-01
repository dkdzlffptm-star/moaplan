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

  /*
   * v23.187 ③ — 첫 방문에는 컨트롤러가 없다. 새 워커가 install→activate(clients.claim) 되면서
   * controllerchange 가 곧바로(첫 화면이 지도를 그리는 도중) 울리고, 예전에는 여기서 즉시
   * window.location.reload() 를 했다. 그 탓에 **공유 링크(#/s/... · ?d= 스냅샷)로 바로 들어온 첫 방문**에서
   * 지도 스크립트가 로드되는 중에 새로고침이 겹쳐 탭이 죽었다(verify:qa 'page.goto: Page crashed' 실측:
   * 637ms controllerchange → 729ms crash · 고치기 전 직접 진입 100% → 고친 뒤 0/6).
   * 그래서 공유 링크로 바로 들어온 첫 클레임은 새로고침하지 않는다(공유 화면은 이미 그려진 그대로 쓴다).
   * 그 밖의 첫 클레임과, 이미 컨트롤러가 있던 페이지에서 다른 워커로 교체될 때는 예전처럼 한 번
   * 새로고침한다(무한 새로고침 방지). — 첫 클레임 새로고침을 전부 없애면, 그 뒤 처음 서비스 워커를 통해
   * 여는 문서(공유 페이지 등)에서 이 브라우저 빌드가 죽는 경우가 늘었다(실측 0/5 → 3/5).
   */
  const landingOnShare = /^#\/s\//.test(location.hash) || /[?&]d=/.test(location.search);
  let hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      if (landingOnShare) return;
      if (reloading) return;
      reloading = true;
      window.location.reload();
      return;
    }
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

/* ────────────────────────────────────────────────────────────
 * 폰 홈 화면 앱(PWA) — 설치 안내와 상태
 *
 * 사용자는 스토어 대신 '홈 화면에 추가'로 폰에서 앱처럼 쓰기로 했다(2026-12-06).
 * - Android Chrome: beforeinstallprompt 를 잡아 두었다가 버튼 한 번으로 설치 창을 띄운다.
 * - iPhone Safari: 설치 API 가 없어 '공유 → 홈 화면에 추가' 순서를 안내한다.
 * - 이미 홈 화면 앱으로 열렸으면(standalone) 안내 대신 상태만 보여 준다.
 * ──────────────────────────────────────────────────────────── */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };

let installEvent: InstallPromptEvent | null = null;
let installListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // 기본 배너 대신 설정 화면의 안내에서 직접 띄운다.
    event.preventDefault();
    installEvent = event as InstallPromptEvent;
    installListeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    installListeners.forEach((fn) => fn());
  });
}

export function subscribeInstall(fn: () => void): () => void {
  installListeners.add(fn);
  return () => installListeners.delete(fn);
}

/** 홈 화면 앱(standalone)으로 실행 중인가 — iOS 사파리·Android 크롬 모두. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (window.matchMedia?.('(display-mode: fullscreen)').matches) return true;
  } catch {
    /* matchMedia 없음 */
  }
  return Boolean((navigator as unknown as { standalone?: boolean }).standalone);
}

/** 브라우저 종류 — 안내 문구를 다르게 보여 주기 위해. */
export function platform(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

export function canPromptInstall(): boolean {
  return Boolean(installEvent);
}

/** Android 크롬 설치 창을 띄운다. 성공적으로 떴으면 true. */
export async function promptInstall(): Promise<boolean> {
  const event = installEvent;
  if (!event) return false;
  try {
    await event.prompt();
    installEvent = null;
    installListeners.forEach((fn) => fn());
    return true;
  } catch {
    return false;
  }
}
