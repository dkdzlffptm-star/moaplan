import type { LiveStatusMap, LiveStatusValue, ShareGuest } from '../types';

/** 약속 라이브 3단계 — 모든 참여자가 같은 말을 쓴다. */
export const LIVE_STATES = ['준비중', '출발함', '도착완료'] as const;
export type LiveState = (typeof LIVE_STATES)[number];

/** 초대 지인의 4단계(초대→확인→이동→도착)를 멤버와 같은 3단계로 옮긴다. */
export const GUEST_TO_LIVE: Record<ShareGuest['status'], LiveState> = {
  shared: '준비중',
  confirmed: '준비중',
  moving: '출발함',
  arrived: '도착완료',
};

export function isLiveState(value: unknown): value is LiveState {
  return typeof value === 'string' && (LIVE_STATES as readonly string[]).includes(value);
}

function valueStatus(value: LiveStatusValue | undefined): string | undefined {
  if (typeof value === 'string') return value.trim() ? value : undefined;
  if (value && typeof value === 'object' && typeof value.status === 'string') {
    return value.status.trim() ? value.status : undefined;
  }
  return undefined;
}

/**
 * 한 사람의 상태를 찾는다.
 * keys 는 찾는 순서 — 새 형식이면 [user_id, 이름], 레거시 데이터면 이름 키에서 찾는다.
 */
export function liveStatusOf(map: LiveStatusMap | undefined, keys: (string | null | undefined)[]): string | undefined {
  if (!map) return undefined;
  for (const key of keys) {
    if (!key) continue;
    const status = valueStatus(map[key]);
    if (status) return status;
  }
  return undefined;
}

/**
 * 한 사람의 상태를 새 형식(user_id 키)으로 저장한 새 map 을 돌려준다.
 * 같은 사람의 **레거시 이름 키**(계정 없이 이름으로만 저장된 예전 기록)는 지운다.
 *
 * 예전에는 값의 name 이 같은 항목을 모두 지워, 이름이 같은 다른 참여자(닉네임 중복 허용)의
 * 상태까지 사라졌다(v23.8). 지금은 이름을 키로 쓴 항목만 같은 사람의 옛 기록으로 본다.
 */
export function withLiveStatus(
  map: LiveStatusMap | undefined,
  key: string,
  name: string,
  status: string,
): LiveStatusMap {
  const next: LiveStatusMap = { ...(map ?? {}) };
  for (const existingKey of Object.keys(next)) {
    if (existingKey === key) continue;
    if (existingKey === name) delete next[existingKey];
  }
  next[key] = { name, status, updated_at: new Date().toISOString() };
  return next;
}

/** 이 사람의 상태 키를 map 에서 지운다(레거시 이름 키 포함). */
export function withoutLiveStatus(map: LiveStatusMap | undefined, keys: (string | null | undefined)[]): LiveStatusMap {
  const next: LiveStatusMap = { ...(map ?? {}) };
  for (const key of keys) {
    if (key) delete next[key];
  }
  return next;
}

/** 다음 3단계 상태 */
export function nextLiveState(current: string | undefined): LiveState {
  const index = LIVE_STATES.indexOf((current ?? '준비중') as LiveState);
  return LIVE_STATES[(index + 1) % LIVE_STATES.length];
}

/**
 * 약속 라이브에 보일 한 사람.
 * key 는 user_id(없으면 이름) — 상태 조회·변경에 쓴다.
 */
export interface LivePerson {
  key: string;
  /** 로그인 계정의 user_id — 있으면 이 값으로 상태를 저장한다(없으면 이름) */
  userId?: string | null;
  name: string;
  isMe: boolean;
  status: string;
  /** 조·호차 태그 (예: 1호차, A조) */
  groupTag?: string;
  /** 초대 목록에 같은 이름의 기록이 있으면 그 기록(상태 표시용) */
  guest?: ShareGuest;
}
