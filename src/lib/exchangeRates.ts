/**
 * 실시간 환율 (KRW 기준) — 무료 공개 API + 12시간 캐시.
 *
 *  ① https://open.er-api.com/v6/latest/KRW     (키 없음·CORS 허용)
 *  ② https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/krw.json
 *
 * 두 곳 모두 'KRW 1원이 각 통화로 얼마'인 값을 준다. 모아플랜은 '1 통화 = ?원'이
 * 필요하므로 역수를 취해 `rates[코드] = 원/1단위` 로 뒤집어 담는다.
 *
 * - 12시간 동안 캐시(localStorage)하고, 만료되면 새로 받아 온다.
 * - 두 API가 모두 실패하면 `CURRENCY_RATES` 고정값으로 조용히 폴백한다(오프라인 포함).
 * - 사용자가 환율을 직접 입력한 일정은 `setManualRate` 로 기기에 표시해 두고,
 *   실시간 값이 아니라 사용자가 넣은 값을 계속 쓴다.
 */
import { CURRENCY_RATES } from '../types';

export interface RateSnapshot {
  base: 'KRW';
  /** 1 단위 통화 = ? 원 (예: JPY 9.52) */
  rates: Record<string, number>;
  /** 환율 기준일 (API가 알려 준 날짜, YYYY-MM-DD) */
  asOf: string;
  /** 받아 온 시각 (ISO) */
  fetchedAt: string;
  source: string;
}

export interface RateInfo {
  rate: number;
  /** 실시간 API 값인가 */
  live: boolean;
  /** 사용자가 직접 입력했는가 */
  manual: boolean;
  /** 기준일 YYYY-MM-DD (실시간일 때) */
  asOf: string | null;
  source: 'live' | 'manual' | 'fixed';
}

const CACHE_KEY = 'moaplan:fx:v1';
const MANUAL_KEY = 'moaplan:fx:manual:v1';
/** 12시간 — 하루에 한두 번이면 여행 예산 감각에 충분하다. */
export const RATE_TTL_MS = 12 * 60 * 60 * 1000;
/** 실패했을 때 너무 자주 호출하지 않도록 30분 쉰다. */
const RETRY_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4500;

const SOURCES = [
  {
    name: 'open.er-api.com',
    url: 'https://open.er-api.com/v6/latest/KRW',
    parse: (payload: unknown) => parseErApi(payload),
  },
  {
    name: 'currency-api (jsdelivr)',
    url: 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/krw.json',
    parse: (payload: unknown) => parseCurrencyApi(payload),
  },
];

function storage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** 응답이 통째로 이상하지 않은지 — USD·JPY·EUR 세 통화로 상식 범위를 확인한다. */
function plausible(rates: Record<string, number>): boolean {
  const inRange = (code: string, min: number, max: number) => {
    const value = rates[code];
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
  };
  return inRange('USD', 500, 5000) && inRange('JPY', 4, 25) && inRange('EUR', 700, 2600);
}

/** open.er-api.com 응답 → 원/1단위 스냅샷 */
export function parseErApi(payload: unknown): RateSnapshot | null {
  const data = payload as {
    result?: string;
    base_code?: string;
    rates?: Record<string, number>;
    time_last_update_unix?: number;
    time_last_update_utc?: string;
  } | null;
  if (!data || data.result !== 'success' || !data.rates || typeof data.rates !== 'object') return null;
  if (data.base_code && data.base_code !== 'KRW') return null;
  const rates: Record<string, number> = {};
  for (const [code, perKrw] of Object.entries(data.rates)) {
    const value = Number(perKrw);
    if (!Number.isFinite(value) || value <= 0) continue;
    const krwPerUnit = 1 / value;
    if (!Number.isFinite(krwPerUnit) || krwPerUnit <= 0) continue;
    rates[code.toUpperCase()] = krwPerUnit;
  }
  rates.KRW = 1;
  if (Object.keys(rates).length < 50 || !plausible(rates)) return null;
  const asOf =
    typeof data.time_last_update_unix === 'number' && data.time_last_update_unix > 0
      ? new Date(data.time_last_update_unix * 1000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
  return { base: 'KRW', rates, asOf, fetchedAt: new Date().toISOString(), source: 'open.er-api.com' };
}

/** currency-api(krw.json) 응답 → 원/1단위 스냅샷 */
export function parseCurrencyApi(payload: unknown): RateSnapshot | null {
  const data = payload as { date?: string; krw?: Record<string, number> } | null;
  if (!data || !data.krw || typeof data.krw !== 'object') return null;
  const rates: Record<string, number> = {};
  for (const [code, perKrw] of Object.entries(data.krw)) {
    const value = Number(perKrw);
    if (!Number.isFinite(value) || value <= 0) continue;
    const krwPerUnit = 1 / value;
    if (!Number.isFinite(krwPerUnit) || krwPerUnit <= 0) continue;
    rates[code.toUpperCase()] = krwPerUnit;
  }
  rates.KRW = 1;
  if (Object.keys(rates).length < 50 || !plausible(rates)) return null;
  const asOf = typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date)
    ? data.date
    : new Date().toISOString().slice(0, 10);
  return { base: 'KRW', rates, asOf, fetchedAt: new Date().toISOString(), source: 'currency-api' };
}

export function isSnapshotValid(snapshot: RateSnapshot | null): snapshot is RateSnapshot {
  return Boolean(snapshot && snapshot.rates && plausible(snapshot.rates));
}

/** 저장된 캐시(만료돼도 읽는다 — 새로 받기 전까지는 이전 값을 보여 준다). */
export function readCachedSnapshot(): RateSnapshot | null {
  const store = storage();
  if (store) {
    try {
      const raw = store.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RateSnapshot;
        if (isSnapshotValid(parsed)) return parsed;
      }
    } catch {
      /* 손상된 캐시는 버린다 */
    }
  }
  return null;
}

export function isFresh(snapshot: RateSnapshot | null, now = Date.now()): boolean {
  if (!snapshot) return false;
  const fetched = Date.parse(snapshot.fetchedAt);
  if (!Number.isFinite(fetched)) return false;
  return now - fetched >= 0 && now - fetched < RATE_TTL_MS;
}

let snapshot: RateSnapshot | null = readCachedSnapshot();
let inflight: Promise<RateSnapshot | null> | null = null;
let lastAttempt = 0;
let version = 0;
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      /* 화면 하나가 죽어도 다른 화면은 갱신되게 */
    }
  }
}

export function subscribeRates(listener: () => void): () => void {
  listeners.add(listener);
  // 첫 구독에서 한 번 받아 온다(캐시가 살아 있으면 네트워크를 쓰지 않는다).
  void ensureRates();
  return () => {
    listeners.delete(listener);
  };
}

export function getRatesVersion(): number {
  return version;
}

export function currentSnapshot(): RateSnapshot | null {
  return snapshot;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 실시간 환율을 확보한다. 캐시가 12시간 이내면 그대로 쓰고,
 * 아니면 두 API를 차례로 시도한다. 모두 실패하면 기존 스냅샷(또는 null)을 돌려준다.
 */
export async function ensureRates(force = false): Promise<RateSnapshot | null> {
  const now = Date.now();
  if (!force) {
    if (isFresh(snapshot, now)) return snapshot;
    if (inflight) return inflight;
    if (snapshot && now - lastAttempt < RETRY_MS) return snapshot;
  }

  const run = (async () => {
    lastAttempt = Date.now();
    for (const source of SOURCES) {
      try {
        const payload = await fetchJson(source.url);
        const parsed = payload ? source.parse(payload) : null;
        if (parsed) {
          snapshot = { ...parsed, source: source.name };
          const store = storage();
          try {
            store?.setItem(CACHE_KEY, JSON.stringify(snapshot));
          } catch {
            /* 저장 공간이 없어도 화면은 실시간 값으로 동작한다 */
          }
          emit();
          return snapshot;
        }
      } catch {
        /* 다음 소스로 넘어간다 */
      }
    }
    emit();
    return snapshot;
  })();

  inflight = run;
  try {
    return await run;
  } finally {
    if (inflight === run) inflight = null;
  }
}

/* ------------------------------------------------------------------ *
 * 사용자가 직접 입력한 환율 (기기별)
 * ------------------------------------------------------------------ */
interface ManualRate {
  currency: string;
  rate: number;
  setAt: string;
}

function readManualAll(): Record<string, ManualRate> {
  const store = storage();
  if (!store) return {};
  try {
    const raw = store.getItem(MANUAL_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ManualRate>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeManualAll(map: Record<string, ManualRate>) {
  const store = storage();
  try {
    store?.setItem(MANUAL_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

function manualKey(planId: string, currency: string) {
  return `${planId}:${currency.toUpperCase()}`;
}

export function manualRateFor(planId: string, currency: string): ManualRate | null {
  const entry = readManualAll()[manualKey(planId, currency)];
  return entry && entry.currency === currency.toUpperCase() && Number(entry.rate) > 0 ? entry : null;
}

export function setManualRate(planId: string, currency: string, rate: number) {
  if (!(Number(rate) > 0)) return;
  const map = readManualAll();
  map[manualKey(planId, currency)] = {
    currency: currency.toUpperCase(),
    rate: Number(rate),
    setAt: new Date().toISOString().slice(0, 10),
  };
  writeManualAll(map);
  emit();
}

export function clearManualRate(planId: string, currency: string) {
  const map = readManualAll();
  delete map[manualKey(planId, currency)];
  writeManualAll(map);
  emit();
}

/* ------------------------------------------------------------------ *
 * 조회
 * ------------------------------------------------------------------ */
function fixedRate(currency: string): number {
  return CURRENCY_RATES[currency.toUpperCase()]?.rate ?? 1;
}

/** 통화 하나의 환율. 실시간 값이 있으면 그것, 없으면 고정값. */
export function getRate(currency: string): number {
  const code = (currency || 'KRW').toUpperCase();
  if (code === 'KRW') return 1;
  const live = snapshot?.rates[code];
  if (typeof live === 'number' && Number.isFinite(live) && live > 0) return live;
  return fixedRate(code);
}

export function getRateInfo(currency: string): RateInfo {
  const code = (currency || 'KRW').toUpperCase();
  if (code === 'KRW') return { rate: 1, live: false, manual: false, asOf: null, source: 'fixed' };
  const live = snapshot?.rates[code];
  if (typeof live === 'number' && Number.isFinite(live) && live > 0) {
    return { rate: live, live: true, manual: false, asOf: snapshot?.asOf ?? null, source: 'live' };
  }
  return { rate: fixedRate(code), live: false, manual: false, asOf: null, source: 'fixed' };
}

/** 일정에 실제로 적용할 환율 — 직접 입력 > 실시간 > 일정에 저장된 값 > 고정값. */
export function rateForPlan(plan: {
  id: string;
  currency?: string | null;
  exchange_rate?: number | null;
}): RateInfo {
  const code = (plan.currency || 'KRW').toUpperCase();
  if (code === 'KRW') return { rate: 1, live: false, manual: false, asOf: null, source: 'fixed' };

  const manual = manualRateFor(plan.id, code);
  if (manual) {
    return { rate: manual.rate, live: false, manual: true, asOf: manual.setAt, source: 'manual' };
  }
  const live = snapshot?.rates[code];
  if (typeof live === 'number' && Number.isFinite(live) && live > 0) {
    return { rate: live, live: true, manual: false, asOf: snapshot?.asOf ?? null, source: 'live' };
  }
  const saved = Number(plan.exchange_rate);
  const rate = Number.isFinite(saved) && saved > 0 ? saved : fixedRate(code);
  return { rate, live: false, manual: false, asOf: null, source: 'fixed' };
}

/** 화면 표기용 — 1,380 / 9.52 / 0.055 처럼 크기에 맞춰 자릿수를 줄인다. */
export function formatRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '0';
  if (rate >= 100) return Math.round(rate).toLocaleString('ko-KR');
  if (rate >= 1) return String(Math.round(rate * 100) / 100);
  if (rate >= 0.01) return String(Math.round(rate * 10000) / 10000);
  return String(Math.round(rate * 1000000) / 1000000);
}

/**
 * 표시한 환율로 **실제 계산이 그대로 재현되는** 표기(v23.31).
 * `formatRate` 는 100 이상을 정수로 반올림해 `¥100 = 822원` 이라고 적었지만
 * 실제 환산은 8.2189원을 쓰기 때문에 30,000엔에서 33원이 어긋났다.
 * 이 함수는 100 이상도 소수 둘째 자리까지 살린다: 821.89 / 1,380.41 / 940.
 */
export function formatRateExact(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '0';
  if (rate < 100) return formatRate(rate);
  return (Math.round(rate * 100) / 100).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
}

/**
 * 환율 한 줄 표기 — 상단 환율 칩(TravelBar)과 **같은 단위 규칙**을 쓴다(v23.30).
 * 1단위가 20원 미만인 통화(엔·동)는 100단위로 적어, 칩의 `¥100 = 821.89원`과
 * 지출 카드의 `작성 시점 ¥100 = 940원`을 나란히 비교할 수 있게 한다.
 * 값은 formatRateExact 로 적어, 30,000엔처럼 큰 금액을 곱해도 표시와 환산이 어긋나지 않는다(v23.31).
 *   `ratePairLabel('JPY', 9.4)`    → '¥100 = 940원'
 *   `ratePairLabel('JPY', 8.2189)` → '¥100 = 821.89원'
 *   `ratePairLabel('USD', 1380)`   → '$1 = 1,380원'
 */
export function ratePairLabel(currency: string, rate: number, en = false): string {
  const code = (currency || 'KRW').toUpperCase();
  if (!Number.isFinite(rate) || rate <= 0) return '';
  const unit = code !== 'KRW' && rate < 20 ? 100 : 1;
  const symbol = CURRENCY_RATES[code]?.symbol ?? code;
  const value = formatRateExact(rate * unit);
  return en ? `${symbol}${unit} = ₩${value}` : `${symbol}${unit} = ${value}원`;
}

/** '12월 5일 기준' — 환율 바의 작은 힌트. */
export function rateDateLabel(asOf: string | null): string {
  if (!asOf) return '';
  const [, month, day] = asOf.split('-');
  if (!month || !day) return asOf;
  return `${Number(month)}월 ${Number(day)}일`;
}

/* ------------------------------------------------------------------ *
 * 테스트용
 * ------------------------------------------------------------------ */
export function applySnapshotForTest(next: RateSnapshot | null) {
  snapshot = next;
  lastAttempt = 0;
  emit();
}

export function resetRatesForTest() {
  snapshot = null;
  inflight = null;
  lastAttempt = 0;
  const store = storage();
  try {
    store?.removeItem(CACHE_KEY);
    store?.removeItem(MANUAL_KEY);
  } catch {
    /* ignore */
  }
  emit();
}
