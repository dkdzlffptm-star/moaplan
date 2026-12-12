/**
 * 닉네임을 '필요할 때 한 번' 묻기 위한 작은 창구(v23.25).
 *
 * 예전에는 로그인 없이 둘러보기를 누르면 홈 위에 닉네임·@아이디 시트가 곧바로 떴다.
 * 이제는 화면(App)이 시트를 들고 있고, 일정 화면이 협업 동작(편집·투표·도착 현황·코멘트)을
 * 처음 시도할 때 이 모듈로 물어본다. 사용자가 '나중에'를 고르면 이 기기에서는 다시 묻지 않는다.
 */
import type { AppUser } from '../types';

const SKIP_KEY = 'moaplan.profile.skip';

type Resolver = (user: AppUser | null) => void;
type Handler = (resolve: Resolver) => void;

let handler: Handler | null = null;
/** 시트가 떠 있는 동안의 요청 — 연속 탭이 와도 같은 약속을 함께 기다린다(영원히 매달리는 요청 방지). */
let pending: Promise<AppUser | null> | null = null;

/** App 이 시트를 띄울 수 있게 등록한다. 반환값은 등록 해제. */
export function registerNicknameRequest(next: Handler): () => void {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

export function nicknameSkipped(): boolean {
  try {
    return localStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberNicknameSkip() {
  try {
    localStorage.setItem(SKIP_KEY, '1');
  } catch {
    /* 저장 못 해도 이번에는 넘어간다 */
  }
}

export function clearNicknameSkip() {
  try {
    localStorage.removeItem(SKIP_KEY);
  } catch {
    /* 무시 */
  }
}

/** 이름을 아직 정하지 않은 사람인가 — 게스트이거나 프로필 설정이 남아 있으면 true. */
export function needsNickname(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  if (nicknameSkipped()) return false;
  return Boolean(user.needs_setup) || !user.handle;
}

/**
 * 필요하면 시트를 띄우고 사용자의 선택을 기다린다.
 * - 저장하면 갱신된 사용자, '나중에'면 null.
 * - 시트를 띄울 수 없는 상황(등록 전)이면 null 로 바로 끝난다.
 */
export function askNickname(): Promise<AppUser | null> {
  if (pending) return pending;
  if (!handler) return Promise.resolve(null);
  pending = new Promise<AppUser | null>((resolve) => {
    handler?.((user) => {
      pending = null;
      resolve(user);
    });
  });
  return pending;
}
