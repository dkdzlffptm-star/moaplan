import { useSyncExternalStore } from 'react';

const KEY = 'moaplan.pro.v1';
const SINCE_KEY = 'moaplan.pro.since.v1';
const UNTIL_KEY = 'moaplan.pro.until.v1';
const KIND_KEY = 'moaplan.pro.kind.v1';

/** 베타 체험 기간(일) — 정식 결제 전까지는 켠 날부터 7일. */
export const PRO_TRIAL_DAYS = 7;
/** 팀 패스 1회 결제 기간(일) — 상품 표기(3,900원 · 30일)와 같은 값. */
export const PRO_PASS_DAYS = 30;
/**
 * v23.63 ① — 팀 패스 1회 가격(원). 상품 표기와 같은 값이며, 정산 화면의 '1인당 약 N원꼴'을
 * 실제 인원수로 계산하는 데만 쓴다(금액을 화면에 한 번만 보이는 v23.43 ④ 계약은 페이월 기준 줄).
 */
export const PRO_PASS_PRICE_KRW = 3900;

export type ProKind = 'trial' | 'pass';

const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function readKind(): ProKind {
  return read(KIND_KEY) === 'pass' ? 'pass' : 'trial';
}

function readSince(): Date | null {
  return parseDate(read(SINCE_KEY));
}

/**
 * 권한 종료 시각.
 *
 * 예전(0.7.0)에는 `moaplan.pro.v1` 만 켜 두고 기간을 두지 않아 '7일 체험'과 '30일 패스'가
 * 사실상 영구 권한이었다. 기존 사용자를 깨지 않으면서 정직하게 만들기 위해,
 * 종료 시각이 없는 예전 기록은 '켠 날 + 7일(체험)'로 한 번 해석해 준다.
 */
function readUntil(): Date | null {
  const stored = parseDate(read(UNTIL_KEY));
  if (stored) return stored;
  if (read(KEY) !== 'pro') return null;
  const since = readSince() ?? new Date();
  const migrated = new Date(since.getTime() + PRO_TRIAL_DAYS * 86400000);
  write(UNTIL_KEY, migrated.toISOString());
  write(KIND_KEY, read(KIND_KEY));
  return migrated;
}

function computeActive(): boolean {
  const until = readUntil();
  if (read(KEY) !== 'pro' || !until) return false;
  return until.getTime() > Date.now();
}

let current = computeActive();
let timer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  listeners.forEach((fn) => fn());
}

/** 만료 시각에 맞춰 화면을 무료 상태로 되돌린다(앱을 켜 둔 채 30일이 지나는 경우). */
function scheduleExpiry() {
  if (timer) clearTimeout(timer);
  timer = null;
  const until = readUntil();
  if (!until) return;
  const ms = until.getTime() - Date.now();
  if (ms <= 0) return;
  // setTimeout 상한(약 24.8일)보다 길면 상한만큼 기다렸다 다시 건다.
  const MAX = 2 ** 31 - 1;
  timer = setTimeout(() => {
    const now = computeActive();
    if (current !== now) {
      current = now;
      emit();
    }
    if (!now) {
      // 만료 — 남은 기록은 지우고(체험/패스 모두) 무료로 떨어진다.
      write(KEY, null);
    }
    scheduleExpiry();
  }, Math.min(ms + 1000, MAX));
}

if (typeof window !== 'undefined') {
  scheduleExpiry();
  window.addEventListener('focus', () => {
    const now = computeActive();
    if (now !== current) {
      current = now;
      emit();
    }
    scheduleExpiry();
  });
}

export function isPro(): boolean {
  const now = computeActive();
  if (now !== current) current = now;
  return current;
}

/**
 * 권한을 켜고/끈다.
 * - next=true: 지금부터 days(기본 7일) 동안. kind='pass'면 30일 패스.
 * - next=false: 기록을 모두 지운다(체험 끄기).
 */
export function setPro(next: boolean, options: { days?: number; kind?: ProKind } = {}) {
  if (next) {
    const kind: ProKind = options.kind ?? 'pass';
    const days = options.days ?? (kind === 'pass' ? PRO_PASS_DAYS : PRO_TRIAL_DAYS);
    const now = new Date();
    const until = new Date(now.getTime() + days * 86400000);
    write(KEY, 'pro');
    write(SINCE_KEY, now.toISOString());
    write(UNTIL_KEY, until.toISOString());
    write(KIND_KEY, kind);
    current = true;
  } else {
    write(KEY, null);
    write(SINCE_KEY, null);
    write(UNTIL_KEY, null);
    write(KIND_KEY, null);
    current = false;
  }
  scheduleExpiry();
  emit();
}

/** 베타 체험 켜기 — 이미 쓰고 있는 패스가 있으면 그대로 둔다. */
export function startTrial(): { kind: ProKind; until: Date } {
  const info = getProInfo();
  if (info.pro && info.kind === 'pass' && info.until) return { kind: 'pass', until: info.until };
  setPro(true, { kind: 'trial', days: PRO_TRIAL_DAYS });
  return { kind: 'trial', until: new Date(Date.now() + PRO_TRIAL_DAYS * 86400000) };
}

/** 팀 패스 시작 — 이번 여행 한 번(30일). 남은 기간이 있으면 이어서 더한다. */
export function startPass(): { kind: ProKind; until: Date } {
  const info = getProInfo();
  const base = info.pro && info.until && info.until.getTime() > Date.now() ? info.until.getTime() : Date.now();
  const now = new Date();
  const until = new Date(base + PRO_PASS_DAYS * 86400000);
  write(KEY, 'pro');
  write(SINCE_KEY, (info.since ?? now).toISOString());
  write(UNTIL_KEY, until.toISOString());
  write(KIND_KEY, 'pass');
  current = true;
  scheduleExpiry();
  emit();
  return { kind: 'pass', until };
}

/**
 * 서버에 남아 있는 권한을 복원한다(다른 기기·재설치·시크릿 창).
 * 서버 종료 시각이 기기보다 늦을 때만 덮어써서, 기기에서 체험을 켜 둔 상태를 잃지 않는다.
 */
export function restoreEntitlement(untilISO?: string | null, kind?: string | null): boolean {
  const until = parseDate(untilISO ?? null);
  if (!until || until.getTime() <= Date.now()) return false;
  const local = getProInfo();
  if (local.pro && local.until && local.until.getTime() >= until.getTime()) return false;
  write(KEY, 'pro');
  write(SINCE_KEY, new Date().toISOString());
  write(UNTIL_KEY, until.toISOString());
  write(KIND_KEY, kind === 'pass' ? 'pass' : 'trial');
  current = true;
  scheduleExpiry();
  emit();
  return true;
}

/** 서버에 저장할 현재 권한(없으면 null). */
export function currentEntitlement(): { until: string; kind: ProKind } | null {
  const info = getProInfo();
  if (!info.pro || !info.until) return null;
  return { until: info.until.toISOString(), kind: info.kind };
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
  kind: ProKind;
  /** 권한 종료 시각 */
  until: Date | null;
  /** 베타 체험을 켠 시각 (없으면 null) */
  since: Date | null;
  /** 체험 종료 예정일 (호환용 — until 과 같은 값) */
  trialEndsAt: Date | null;
  /** 팀 패스 종료 예정일 (패스일 때만) */
  passEndsAt: Date | null;
  /** 남은 일수 (오늘 포함, 0이면 오늘 종료) */
  daysLeft: number | null;
  /** 기간이 끝났는지(기록은 남아 있으나 무료) */
  expired: boolean;
}

/** 마이 화면·PRO 모달에서 '체험/패스 · 종료 예정일'을 정직하게 보여 주기 위한 정보. */
export function getProInfo(): ProInfo {
  const until = readUntil();
  const since = readSince();
  const active = computeActive();
  const kind = readKind();
  const daysLeft = until ? Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400000)) : null;
  return {
    pro: active,
    kind,
    until,
    since,
    trialEndsAt: until,
    passEndsAt: kind === 'pass' ? until : null,
    daysLeft,
    expired: Boolean(until && until.getTime() <= Date.now()),
  };
}
