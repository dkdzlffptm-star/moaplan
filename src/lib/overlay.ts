/**
 * 모달·바텀시트 뒤로가기 처리.
 *
 * 안드로이드(웹·Capacitor WebView)에서 시트가 열린 채 하드웨어/브라우저 뒤로가기를 누르면
 * 이전 화면으로 튕기거나 앱이 종료되던 문제를 막는다.
 * 시트가 열릴 때 히스토리 항목을 하나 쌓고, 뒤로가기가 오면 최상위 시트부터 닫는다.
 *
 * v23.3 — 시트를 바꿔 여는 경우(1초 계산기 → 환율 설정)의 히스토리 경합 수정:
 * 계산기를 닫으면서 설정 시트를 같은 렌더에서 열면, 계산기의 정리(history.back)와 설정의
 * pushState 가 겹쳐 설정 시트의 보호 항목이 사라졌다. 그 상태에서 뒤로가기를 누르면
 * 시트가 아니라 앱 화면 자체를 벗어났다(about:blank). 이제 닫히는 시트의 항목은
 * 같은 틱에 새로 열리는 시트가 **이어받아**(replaceState) 히스토리 개수를 유지한다.
 */
interface Overlay {
  close: () => void;
  /** 이 시트가 쌓은 히스토리 항목이 아직 남아 있는지 */
  guarded: boolean;
  /** 이 시트가 소유한 히스토리 토큰 */
  token: string;
}

const stack: Overlay[] = [];
let listening = false;
let suppress = 0;
let seq = 0;

/** 닫히는 시트가 같은 틱에 새 시트로 항목을 넘겨줄 수 있도록 잠깐 보류한다. */
let handoff: { token: string; entry: Overlay; timer: number } | null = null;

function onPopState() {
  if (suppress > 0) {
    suppress -= 1;
    return;
  }
  const top = stack.pop();
  if (!top) return;
  top.guarded = false;
  top.close();
  // 아래에 다른 시트가 남아 있으면 지금 위치한 히스토리 항목이 그 시트의 보호 항목이 된다.
  if (stack.length > 0) stack[stack.length - 1].guarded = true;
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', onPopState);
}

function stateToken(): string | undefined {
  try {
    return (window.history.state as { moaplanOverlay?: string } | null)?.moaplanOverlay;
  } catch {
    return undefined;
  }
}

/** 시트가 열릴 때 호출한다. 반환값을 effect 정리 함수로 쓰면 닫힐 때 히스토리도 정리된다. */
export function registerOverlay(close: () => void): () => void {
  listen();
  const token = `moaplan-ov-${(seq += 1)}`;
  const entry: Overlay = { close, guarded: true, token };

  // 방금 닫힌 시트가 남긴 항목을 이어받는다 — pushState 로 항목을 또 쌓지 않는다.
  const adopt = handoff && handoff.token === stateToken();
  if (adopt && handoff) {
    window.clearTimeout(handoff.timer);
    handoff = null;
    try {
      window.history.replaceState({ ...(window.history.state ?? {}), moaplanOverlay: token }, '');
      entry.token = token;
    } catch {
      entry.guarded = false;
    }
  } else {
    try {
      window.history.pushState({ ...(window.history.state ?? {}), moaplanOverlay: token }, '');
    } catch {
      entry.guarded = false;
    }
  }
  stack.push(entry);

  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    const index = stack.indexOf(entry);
    if (index < 0) return;
    stack.splice(index, 1);
    if (!entry.guarded) return;
    if (index !== stack.length) return;
    // 시트를 닫는 사이 다른 화면으로 이동했다면 히스토리를 건드리지 않는다.
    if (stateToken() !== entry.token) return;
    // 같은 커밋에서 다음 시트가 열릴 수 있으므로 한 틱 미뤄 확인한다.
    const timer = window.setTimeout(() => {
      if (handoff?.entry === entry) handoff = null;
      // 미루는 사이 화면이 바뀌었으면(새 시트가 항목을 이어받았거나 라우트 이동) 건드리지 않는다.
      if (stateToken() !== entry.token) return;
      suppress += 1;
      try {
        window.history.back();
      } catch {
        suppress = Math.max(0, suppress - 1);
      }
    }, 0);
    handoff = { token: entry.token, entry, timer };
  };
}
