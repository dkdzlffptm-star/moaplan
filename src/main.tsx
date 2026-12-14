import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ToastProvider } from './components/ui/Toast';
import { UpdateBanner } from './components/ui/UpdateBanner';
import { initTheme } from './lib/theme';
import { registerServiceWorker } from './lib/pwa';
import { ensureRates } from './lib/exchangeRates';
import './index.css';

/**
 * 구글맵 JS API 는 지도 컨테이너가 같은 프레임에 사라질 때 내부 IntersectionObserver 에
 * 분리된 요소를 넘겨 `Failed to execute 'observe' ...` 예외를 비동기로 던진다.
 * 화면에는 영향이 없지만 콘솔·오류 보고에 남으므로, **구글맵 스크립트에서 온 그 예외만**
 * 조용히 넘긴다(우리 코드의 다른 예외는 그대로 보인다).
 */
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason as { message?: string; stack?: string } | string | undefined;
  const text = typeof reason === 'string' ? reason : `${reason?.message ?? ''} ${reason?.stack ?? ''}`;
  // 스택에 스크립트 출처가 남지 않는 경우도 있어, 이 메시지 서명만으로도 넘긴다.
  // (우리 코드에는 IntersectionObserver 를 쓰는 곳이 없다 — 구글맵 SDK 전용 예외다.)
  if (
    (/IntersectionObserver/.test(text) && /maps\.googleapis\.com/.test(text)) ||
    /Failed to execute 'observe' on 'IntersectionObserver'/.test(text)
  ) {
    event.preventDefault();
  }
});

// 흰 화면이 번쩍이지 않도록 렌더링 전에 테마를 먼저 적용한다.
initTheme();
/**
 * 외부 지도 SDK 방어 — 구글맵 JS API 는 컨테이너가 사라진 뒤 내부 IntersectionObserver 에
 * `null`/`undefined` 를 넘겨 `Failed to execute 'observe' on 'IntersectionObserver': parameter 1 is not of type 'Element'`
 * 를 **동기 예외**로 던진다(v23.38 재현: 데모 키 한도 소진 → 폴백 경로).
 *
 * 아래 unhandledrejection 리스너는 약속 거부만 막을 수 있어 이 동기 예외에는 효과가 없었다.
 * 인자가 Element 가 아닌 호출은 어차피 아무 일도 하지 않는 호출이므로, 그 경우에만 조용히 넘긴다.
 * (우리 코드가 유효한 요소로 부르는 observe 는 그대로 동작한다.)
 */
if (typeof IntersectionObserver !== 'undefined' && typeof Element !== 'undefined') {
  const originalObserve = IntersectionObserver.prototype.observe;
  IntersectionObserver.prototype.observe = function observe(target: Element) {
    const valid = target instanceof Element || (typeof target === 'object' && target !== null && (target as { nodeType?: number }).nodeType === 1);
    if (!valid) return undefined;
    try {
      return originalObserve.call(this, target);
    } catch {
      // 다른 프레임(iframe)의 요소처럼 instanceof 로 걸러지지 않는 경우만 여기로 온다.
      return undefined;
    }
  };
}
// 오프라인에서도 일정·바우처를 열 수 있게 서비스 워커를 등록한다(배포 빌드에서만).
registerServiceWorker();
// 실시간 환율을 미리 받아 둔다(12시간 캐시 — 실패해도 고정 환율로 동작).
void ensureRates();

const root = document.getElementById('root');
if (!root) throw new Error('root 엘리먼트를 찾을 수 없습니다.');

createRoot(root).render(
  <StrictMode>
    <ToastProvider>
      <App />
      <UpdateBanner />
    </ToastProvider>
  </StrictMode>,
);
