/**
 * 모달·바텀시트 뒤로가기 처리.
 *
 * 안드로이드(웹·Capacitor WebView)에서 시트가 열린 채 하드웨어/브라우저 뒤로가기를 누르면
 * 이전 화면으로 튕기거나 앱이 종료되던 문제를 막는다.
 * 시트가 열릴 때 히스토리 항목을 하나 쌓고, 뒤로가기가 오면 최상위 시트부터 닫는다.
 */
interface Overlay {
  close: () => void;
  /** 이 시트가 쌓은 히스토리 항목이 아직 남아 있는지 */
  guarded: boolean;
}

const stack: Overlay[] = [];
let listening = false;
let suppress = 0;
let seq = 0;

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

/** 시트가 열릴 때 호출한다. 반환값을 effect 정리 함수로 쓰면 닫힐 때 히스토리도 정리된다. */
export function registerOverlay(close: () => void): () => void {
  listen();
  const entry: Overlay = { close, guarded: true };
  stack.push(entry);
  const token = `moaplan-ov-${(seq += 1)}`;
  try {
    window.history.pushState({ ...(window.history.state ?? {}), moaplanOverlay: token }, '');
  } catch {
    entry.guarded = false;
  }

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
    const state = window.history.state as { moaplanOverlay?: string } | null;
    if (state?.moaplanOverlay !== token) return;
    suppress += 1;
    try {
      window.history.back();
    } catch {
      suppress = Math.max(0, suppress - 1);
    }
  };
}
