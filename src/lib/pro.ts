import { useSyncExternalStore } from 'react';

const KEY = 'moaplan.pro.v1';
const SINCE_KEY = 'moaplan.pro.since.v1';
/** 베타 체험 기간(일) — 정식 결제 전까지는 켠 날부터 7일로 안내한다. */
export const PRO_TRIAL_DAYS = 7;
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === 'pro';
  } catch {
    return false;
  }
}

let current = read();

function emit() {
  listeners.forEach((fn) => fn());
}

export function isPro(): boolean {
  return current;
}

/** 데모에서 PRO 혜택(포토북 한도·무제한 등)을 체험할 때 사용한다. 결제는 일어나지 않는다. */
export function setPro(next: boolean) {
  current = next;
  try {
    if (next) {
      localStorage.setItem(KEY, 'pro');
      if (!localStorage.getItem(SINCE_KEY)) localStorage.setItem(SINCE_KEY, new Date().toISOString());
    } else {
      localStorage.removeItem(KEY);
      localStorage.removeItem(SINCE_KEY);
    }
  } catch {
    /* ignore */
  }
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function usePro(): boolean {
  return useSyncExternalStore(subscribe, () => current, () => false);
}

export interface ProInfo {
  pro: boolean;
  /** 베타 체험을 켠 시각 (없으면 null) */
  since: Date | null;
  /** 베타 체험 종료 예정일 (켠 날 + 7일) */
  trialEndsAt: Date | null;
  /** 남은 일수 (오늘 포함, 0이면 오늘 종료) */
  daysLeft: number | null;
}

/** 마이 화면·PRO 모달에서 '체험 중 · 종료 예정일'을 정직하게 보여 주기 위한 정보. */
export function getProInfo(): ProInfo {
  let since: Date | null = null;
  try {
    const raw = localStorage.getItem(SINCE_KEY);
    if (raw) {
      const d = new Date(raw);
      if (!Number.isNaN(d.getTime())) since = d;
    }
  } catch {
    /* ignore */
  }
  if (current && !since) since = new Date();
  const trialEndsAt = since ? new Date(since.getTime() + PRO_TRIAL_DAYS * 86400000) : null;
  const daysLeft = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - Date.now()) / 86400000))
    : null;
  return { pro: current, since, trialEndsAt, daysLeft };
}
