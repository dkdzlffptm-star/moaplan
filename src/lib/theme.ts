/**
 * 화면 테마(라이트 / 다크 / 시스템).
 *
 * - 사용자가 고른 값은 기기에 저장되고, 앱을 켤 때 main.tsx에서 가장 먼저 적용해
 *   흰 화면이 번쩍이는 현상(FOUC)을 막는다.
 * - `color-scheme`까지 함께 바꿔야 input[type=date/time] 달력 아이콘·스크롤바가
 *   다크모드에서 검게 묻히지 않는다.
 */
export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'moaplan.theme.v1';

export function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

export function applyTheme(mode: ThemeMode) {
  const isDark = resolveIsDark(mode);
  document.documentElement.classList.toggle('dark', isDark);
  document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#10141A' : '#F7F8FA');
}

export function getThemeMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    /* 저장소를 못 읽어도 동작 */
  }
  return 'system';
}

export function setThemeMode(mode: ThemeMode) {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    /* 저장 실패해도 이번 세션에는 적용 */
  }
  applyTheme(mode);
  listeners.forEach((fn) => fn(mode));
}

const listeners = new Set<(mode: ThemeMode) => void>();
/** 시스템 테마 리스너를 한 번만 등록하기 위한 플래그(React StrictMode·HMR 중복 방지). */
let systemListenerBound = false;

export function onThemeChange(fn: (mode: ThemeMode) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 앱 시작 시 1회: 저장된 테마를 적용하고 시스템 테마 변경을 따라간다. */
export function initTheme(): ThemeMode {
  const saved = getThemeMode();
  applyTheme(saved);
  if (!systemListenerBound) {
    systemListenerBound = true;
    try {
      window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (getThemeMode() === 'system') applyTheme('system');
      });
    } catch {
      /* 구형 브라우저는 무시 */
    }
  }
  return saved;
}
