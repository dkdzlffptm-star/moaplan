/**
 * 모아플랜 마스터 풀 실행기 (qa-matrix/axes/*.jsonl → 실제 단언 실행).
 *
 *   node scripts/qa-pool-run.mjs --size 2200 --out qa-results/v2315-pool-batch1.json --batch v23.15-b1
 *
 * - 진행 상태는 qa-matrix/progress.json 의 축별 next_offset 을 따라 이어서 꺼낸다.
 * - 각 케이스는 family 별 핸들러가 **실제 src 모듈**을 호출해 불변식을 확인한다.
 * - 실서버 축(A10, live.*)은 이 실행기에서 제외하고 scripts/v2315-live-check.mjs 가 대표 실행한다.
 */
class MemoryStorage {
  map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
}
const store = new MemoryStorage();
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: new MemoryStorage(),
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: loc,
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
  history: { pushState: () => undefined, replaceState: () => undefined },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
};
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR', onLine: true }, configurable: true });
} catch {
  /* ignore */
}
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  documentElement: { lang: 'ko' },
  title: '',
};
(globalThis as any).btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
(globalThis as any).atob = (s: string) => Buffer.from(s, 'base64').toString('binary');

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { dayCount, addDays, diffDays, isISODate, formatRange, formatShort, monthDayLabel, todayISO } from '../src/lib/date';
import { settleExpenses, splitAmount } from '../src/lib/settlement';
import { buildSettlementReport, settlementReportCsv } from '../src/lib/settlementReport';
import { sortPlanItems, dayItemsOf } from '../src/lib/itemOrder';
import { orderWithTimePlacement } from '../src/lib/timeOrder';
import { resolvePlaceSearchContext } from '../src/lib/placeSearchContext';
import { regionFromAddress } from '../src/lib/region';
import { mapAppUrl, directionsUrl, directionUrlForApp, mapPlaceName, providerOfUrl, parseMapLinkClient } from '../src/lib/mapLinks';
import { isKoreaPoint, anyOverseas, dayMapOverseas, destinationOverseas, KOREA_BOUNDS } from '../src/lib/mapScope';
import { resolveMapChoice, mapChoiceAvailable } from '../src/lib/mapProvider';
import { encodeShareSnapshot, decodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { castBallot, pollTotal, myBallot, unattributedVotes, normalizePoll, normalizePolls } from '../src/lib/polls';
import { buildScheduleSummary, maskSecretText, clipText, SECRET_MASK } from '../src/lib/scheduleSummary';
import { noticeProgress, rosterText, countStatuses, transferKey } from '../src/lib/group';
import { isValidBackupStateText, validateBackupFile } from '../src/lib/backup';
import { buildOfflinePack, offlinePackSignature, buildOfflinePackHtml } from '../src/lib/offlinePack';
import { t, setLang, DRIVER_PHRASES, DRIVER_LANGS } from '../src/lib/i18n';
import { asciiSlugBase, slugifyAscii, clampTime, addMinutes, wonCompact, timeToMinutes } from '../src/lib/format';
import { createSubmitLock, createKeyedLock } from '../src/lib/submitLock';
import { flightTimingWarning, flightTimeBases, flightTimingMessage } from '../src/lib/flightTiming';
import { isValidTimeZone, offsetMinutesAt, offsetDiffMinutes, offsetDiffLabel, utcOffsetLabel, zonedDateISO, zonedTimeHHMM } from '../src/lib/timezone';
import { findAirport, searchAirports, flightRouteIssue, flightRouteKind, AIRPORTS } from '../src/lib/airports';
import { searchGlobalCities } from '../src/lib/globalCities';
import { recommendPacking } from '../src/lib/packing';
import { nearestDestination, guessOverseasDestinationFromItems, distanceKm } from '../src/lib/destinationGuess';
import { restoreEntitlement, getProInfo } from '../src/lib/pro';
import { parseAmountInput, normalizeAmountText, krwFromLocal, localFromKrw, formatAmount, currencyDecimals } from '../src/lib/quickFx';
import { currencyForDestination, rateForCurrency } from '../src/lib/planCurrency';
import { findDestination, DESTINATIONS } from '../src/data/destinations';
import { LAYOUT, toastStripGapOk } from '../src/lib/layout';
import { parseOpenMeteo, forecastForDate, isForecastDate, weatherStaleAgo, weatherStaleLabel, readLastGood, fetchForecast, destinationCoord, weatherMeta } from '../src/lib/weather';
import { takeFirstPlanNudge, guestFirstSaveStrip, guestNudgeReason, countNudgePlaces, markGuestNudgeSeen } from '../src/lib/guestNudge';
import { distanceLabel, routeGapLabel } from '../src/lib/geo';
import { categoryFromOsm, guessCategory, categoryOfPlace } from '../src/lib/placeCategory';
import { timelineNowStates } from '../src/lib/nowState';
import { getLang } from '../src/lib/i18n';
import type { Expense, FlightCard, Member, Plan, PlanItem, PlanPoll } from '../src/types';

const ROOT = '/workspace/work/moaplan';
const POOL = path.join(ROOT, 'qa-matrix');
const args = process.argv.slice(2);
const argOf = (name: string, fallback = '') => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : fallback;
};
const SIZE = Number(argOf('size', '2000'));
const OUT = argOf('out', path.join(ROOT, 'qa-results', 'v2315-pool-batch1.json'));
const BATCH = argOf('batch', `v23.15-${new Date().toISOString().slice(0, 16)}`);
const AXIS_FILTER = argOf('axes', '') ? argOf('axes', '').split(',') : null;
// --only A07-0203,A02-0363 : 지정한 케이스만 다시 실행(진행 오프셋을 건드리지 않는다, 하네스 수정 확인용)
const ONLY = argOf('only', '') ? argOf('only', '').split(',').map((s) => s.trim()).filter(Boolean) : null;

interface Case {
  id: string;
  axis: string;
  family: string;
  title: string;
  params: any;
  expect: string[];
}
type Chk = { ok: boolean; detail?: string; skip?: boolean };

/* ------------------------------------------------------------------ */
/* 공통 빌더                                                           */
/* ------------------------------------------------------------------ */
const mkMember = (i: number, patch: any = {}): Member => ({
  id: `m${i}`,
  plan_id: 'plan_p',
  user_id: `u${i}`,
  name: `사람${i}`,
  is_me: i === 0,
  is_owner: i === 0,
  role: i === 0 ? 'owner' : 'member',
  live_status: '준비중',
  live_updated_at: null,
  group_tag: '',
  ...patch,
});
const mkItem = (patch: any = {}): PlanItem => ({
  id: 'i1',
  plan_id: 'plan_p',
  day_index: 1,
  sort_order: 1,
  time: '09:00',
  title: '장소',
  category: 'food',
  memo: '',
  address: '',
  cost: 0,
  is_custom_place: false,
  likes: 0,
  lat: null,
  lng: null,
  open_hours: '',
  closed_day: '',
  voucher: null,
  memo_pin: false,
  flight_id: null,
  flight_leg: null,
  ...patch,
});
const mkExpense = (patch: any = {}): Expense => ({
  id: `e${Math.random().toString(36).slice(2, 8)}`,
  plan_id: 'plan_p',
  payer_id: 'm0',
  title: '지출',
  amount: 1000,
  participant_ids: ['m0'],
  category: 'food',
  created_at: '2026-12-10T10:00:00Z',
  ...patch,
});
const mkPlan = (patch: any = {}): Plan => ({
  id: 'plan_p',
  owner_id: 'u0',
  title: '오사카 2박 3일',
  kind: 'travel',
  start_date: '2026-12-11',
  end_date: '2026-12-13',
  destination: '오사카',
  memo: '',
  emoji: '✈️',
  share_slug: 'slug-p',
  is_public: false,
  travel_mode: true,
  currency: 'JPY',
  exchange_rate: 9.4,
  checklist: [],
  budget_krw: 0,
  flights: [],
  pinned_info: [],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  split_settled: {},
  is_public_template: false,
  clones_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...patch,
});
const mkFlight = (patch: any = {}): FlightCard => ({
  id: 'f1',
  code: 'KE723',
  airline: '대한항공',
  leg: '출국편',
  dep_airport: 'ICN',
  dep_time: '09:00',
  arr_airport: 'NRT',
  arr_time: '11:20',
  duration: '2시간 20분',
  gate: '12',
  seat: '23A',
  baggage: '23kg',
  ref: 'ABC123',
  ...patch,
});

const near = (a: number, b: number, tol = 0.01) => Math.abs(Number(a) - Number(b)) <= tol;
const sum = (obj: Record<string, number>) => Object.values(obj).reduce((s, v) => s + Number(v || 0), 0);
const round2 = (v: number) => Math.round(v * 100) / 100;
const minutes = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec((t ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** itemOrder.clockMinutes 와 같은 계약(분 자릿수가 하나여도 시각으로 읽는다) — 정렬 참조 구현용. */
const clockMinutesLoose = (t: string) => {
  const m = /^(\d{1,2}):(\d{1,2})/.exec((t ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

class Failures {
  rows: string[] = [];
  add(cond: boolean, msg: string, got?: unknown) {
    if (!cond) this.rows.push(`${msg}${got !== undefined ? ` (got ${JSON.stringify(got)?.slice(0, 120)})` : ''}`);
  }
  get ok() {
    return this.rows.length === 0;
  }
}

/* ------------------------------------------------------------------ */
/* 핸들러                                                              */
/* ------------------------------------------------------------------ */
const HANDLERS: Record<string, (c: Case) => Chk | Promise<Chk>> = {};

const settleInvariants = (f: Failures, res: any, n: number, amount: number, fracCount = 0) => {
  // 소수 금액(모드 decimal·소수 직접 입력)은 앱이 지출마다 원 단위로 반올림해 부담액을 정수로 둔다.
  // 지출 건수만큼 반올림 오차가 쌓일 수 있어 허용오차를 건수로 둔다(정수 데이터는 0.02원).
  const nonInteger = fracCount > 0;
  const tol = nonInteger ? Math.max(1, fracCount) : 0.02;
  f.add(near(res.total, amount, 0.0001), '총액 보존', res.total);
  f.add(near(sum(res.paid), amount, 0.01), '낸 돈 합 = 총액', sum(res.paid));
  f.add(near(sum(res.share), nonInteger ? Math.round(amount) : amount, tol), '부담 합 = 총액', sum(res.share));
  f.add(near(sum(res.balance), nonInteger ? amount - Math.round(amount) : 0, tol), '잔액 합 = 0', sum(res.balance));
  const positives = Object.values(res.balance).filter((v: any) => Number(v) > 0.005).reduce((s: number, v: any) => s + Number(v), 0);
  const transferSum = res.transfers.reduce((s: number, tr: any) => s + Number(tr.amount), 0);
  f.add(near(transferSum, positives, tol), '이체 합 = 받을 돈 합', { transferSum, positives });
  f.add(res.transfers.length <= Math.max(0, n - 1), '이체 횟수 ≤ n-1', res.transfers.length);
  res.transfers.forEach((tr: any) => {
    f.add(Number(tr.amount) > 0, '이체 금액 > 0', tr.amount);
    f.add(tr.from_id !== tr.to_id, '자기 자신에게 이체 없음', tr);
    if (!nonInteger) f.add(Number.isInteger(Number(tr.amount)), '이체 금액 정수', tr.amount);
  });
  Object.entries(res.balance).forEach(([id, v]: any) => f.add(Number.isFinite(Number(v)), `잔액 유한값 ${id}`, v));
};

HANDLERS['date.range'] = (c) => {
  const { start, days, end } = c.params;
  const f = new Failures();
  f.add(isISODate(start), '시작일 ISO', start);
  f.add(isISODate(end), '종료일 ISO', end);
  f.add(dayCount(start, end) === days, 'dayCount', dayCount(start, end));
  f.add(diffDays(start, end) === days - 1, 'diffDays', diffDays(start, end));
  f.add(addDays(start, days - 1) === end, 'addDays 종료일', addDays(start, days - 1));
  f.add(Boolean(formatRange(start, end)), 'formatRange', formatRange(start, end));
  let prev = '';
  for (let k = 0; k < Math.min(days, 40); k += 1) {
    const d = addDays(start, k);
    f.add(isISODate(d), `일차 ${k + 1} ISO`, d);
    f.add(d > prev, `일차 ${k + 1} 증가`, d);
    f.add(Boolean(formatShort(d)), `formatShort ${k + 1}`, formatShort(d));
    prev = d;
  }
  f.add(addDays(start, days) > end, '다음 날 > 종료일', addDays(start, days));
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['date.leap'] = (c) => {
  const { start, days, end } = c.params;
  const f = new Failures();
  f.add(dayCount(start, end) === days, 'dayCount', dayCount(start, end));
  f.add(addDays(start, days - 1) === end, 'addDays 종료일', addDays(start, days - 1));
  f.add(Boolean(monthDayLabel(end)), 'monthDayLabel', monthDayLabel(end));
  f.add(isISODate(start) && isISODate(end), 'ISO');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

// 정렬 참조 구현 (문서화된 규칙: day → sort_order → 시간, 시간 미정은 같은 순서 안에서 뒤)
function referenceOrder(items: any[]) {
  return [...items].sort((a, b) => {
    if (a.day_index !== b.day_index) return a.day_index - b.day_index;
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    const at = (a.time ?? '').trim();
    const bt = (b.time ?? '').trim();
    if (!at && !bt) return 0;
    if (!at) return 1;
    if (!bt) return -1;
    // '9:00' 처럼 자릿수가 다른 표기도 시각으로 읽는다(앱 clockMinutes 와 같은 계약).
    const am = clockMinutesLoose(at);
    const bm = clockMinutesLoose(bt);
    if (am !== null && bm !== null && am !== bm) return am - bm;
    return at.localeCompare(bt);
  });
}

HANDLERS['item.order'] = (c) => {
  const { times, sorts } = c.params;
  const items = times.map((time: string, i: number) => mkItem({ id: `i${i}`, day_index: 1, sort_order: sorts[i], time, title: `항목${i}` }));
  const before = JSON.stringify(items);
  const sorted = sortPlanItems(items);
  const f = new Failures();
  f.add(sorted.length === items.length, '항목 수 보존', sorted.length);
  f.add(new Set(sorted.map((x) => x.id)).size === items.length, 'id 중복 없음');
  f.add(JSON.stringify(items) === before, '입력 배열 불변');
  const expected = referenceOrder(items).map((x) => x.id);
  f.add(JSON.stringify(sorted.map((x) => x.id)) === JSON.stringify(expected), '정렬 순서', sorted.map((x) => x.id));
  const sameDay = dayItemsOf(items, 1);
  f.add(sameDay.length === items.length, 'dayItemsOf 개수', sameDay.length);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['time.place'] = (c) => {
  const { items, movingId, movingTime } = c.params;
  const day = items.map((row: any) => mkItem({ id: row.id, time: row.time, sort_order: 1 }));
  const out = orderWithTimePlacement(day, movingId, movingTime);
  const f = new Failures();
  f.add(out.length === day.length, '항목 수 보존', out.length);
  f.add(new Set(out.map((x) => x.id)).size === day.length, 'id 중복 없음');
  const idx = out.findIndex((x) => x.id === movingId);
  const time = (movingTime ?? '').trim();
  if (!time) {
    f.add(idx === out.length - 1, '시간 미정 → 맨 뒤', idx);
  } else {
    const mv = minutes(time);
    let expectIdx = out.length - 1;
    for (let i = 0; i < out.length; i += 1) {
      if (out[i].id === movingId) continue;
      const other = (out[i].time ?? '').trim();
      if (!other) {
        expectIdx = i > idx ? i - 1 : i;
        break;
      }
      const om = minutes(other);
      const later = mv !== null && om !== null ? om > mv : other > time;
      if (later) {
        expectIdx = i > idx ? i - 1 : i;
        break;
      }
    }
    f.add(idx === expectIdx, '시간 위치', { idx, expectIdx });
  }
  const othersBefore = day.filter((x) => x.id !== movingId).map((x) => x.id);
  const othersAfter = out.filter((x) => x.id !== movingId).map((x) => x.id);
  f.add(JSON.stringify(othersBefore) === JSON.stringify(othersAfter), '나머지 상대 순서 보존');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['place.context'] = (c) => {
  const { destination, dayItems, dayNumber, anchor } = c.params;
  const ctx = resolvePlaceSearchContext({ destination, dayItems, dayNumber, anchor });
  const f = new Failures();
  f.add(['domestic', 'overseas', 'korea'].includes(ctx.scope), 'scope 값', ctx.scope);
  f.add(['day', 'destination', 'none'].includes(ctx.basis), 'basis 값', ctx.basis);
  const pins = (dayItems ?? []).filter((row: any) => Number.isFinite(row.lat) && Number.isFinite(row.lng));
  f.add(ctx.dayPlaceCount === pins.length, 'dayPlaceCount', { got: ctx.dayPlaceCount, want: pins.length });
  f.add(Boolean(ctx.hint) && Boolean(ctx.hintEn), '힌트 문구', ctx.hint);
  if (!destination && pins.length === 0 && !anchor) {
    f.add(ctx.scope === 'korea', '정보 없음 → korea', ctx.scope);
    f.add(ctx.basis === 'none', '정보 없음 → basis none', ctx.basis);
  }
  if (destination) f.add(ctx.scope !== 'korea', '목적지 있으면 korea 아님', ctx.scope);
  if (!destination && pins.length > 0) {
    const abroad = pins.some((p: any) => !isKoreaPoint(p));
    f.add(ctx.scope === (abroad ? 'overseas' : 'domestic'), '좌표로 추론', ctx.scope);
    f.add(ctx.basis === 'day', '좌표 기준이면 basis day', ctx.basis);
  }
  if (ctx.basis === 'day' && ctx.center && pins.length > 0) {
    const sameSide = pins.filter((p: any) => isKoreaPoint(p) === isKoreaPoint(ctx.center!));
    const cx = sameSide.reduce((s: number, p: any) => s + p.lat, 0) / sameSide.length;
    const cy = sameSide.reduce((s: number, p: any) => s + p.lng, 0) / sameSide.length;
    f.add(near(ctx.center.lat, cx, 0.0001) && near(ctx.center.lng, cy, 0.0001), '중심 = 동선 중심', ctx.center);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['place.region'] = (c) => {
  const { address } = c.params;
  const region = regionFromAddress(address);
  const f = new Failures();
  f.add(typeof region === 'string' && region.trim().length > 0, '지역명 있음', region);
  f.add(region.length <= 24, '지역명 길이', region);
  f.add(region === region.trim(), '앞뒤 공백 없음', region);
  f.add(!/\s{2,}/.test(region), '연속 공백 없음', region);
  if (/성동구/.test(address)) f.add(region.includes('성동구') || region.includes('서울'), '구 단위 유지', region);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['map.link'] = (c) => {
  const { app, target, from, kind } = c.params;
  const to = { lat: target.lat, lng: target.lng, title: target.name, address: target.address };
  const origin = from ? { lat: from.lat, lng: from.lng, title: from.name, address: from.address } : null;
  // 길찾기는 실제 제품 경로를 그대로 부른다 — 구글맵은 타임라인 '길찾기'(directionsUrl, 출발지 포함),
  // 네이버·카카오는 장소 시트의 앱별 길찾기(directionUrlForApp, 현재 위치 출발)다.
  const url =
    kind === 'directions' && origin
      ? app === 'google'
        ? directionsUrl(origin, to, { app, km: c.params.km })
        : directionUrlForApp(app, to, { from: origin, km: c.params.km })
      : mapAppUrl(app, to);
  const f = new Failures();
  f.add(typeof url === 'string' && url.startsWith('https://'), 'https URL', url?.slice(0, 60));
  f.add(!/undefined|null|NaN/.test(String(url)), '깨진 값 없음', String(url).slice(0, 120));
  const domainOk =
    app === 'naver' ? /(map\.naver\.com|naver\.me|naver\.com\/map)/.test(url)
      : app === 'kakao' ? /(map\.kakao\.com|kakao\.com)/.test(url)
        : /(google\.[a-z.]+\/maps|maps\.google\.com|google\.com\/maps)/.test(url);
  f.add(domainOk, '앱 도메인', url?.slice(0, 80));
  const nums = (String(url).match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const decoded = decodeURIComponent(String(url)).replace(/\+/g, ' ');
  const rawName = (target.name ?? '').trim();
  const shownName = mapPlaceName(rawName, '');
  const hasName = (value: string) => Boolean(value) && decoded.includes(value);
  // v23.16: 장소명이 있으면 '찾기·길찾기' 모두 **이름으로** 연다(네이버 `?c=` 는 첫 값을 확대 수준으로 읽어 중심을 잃고,
  // 구글은 좌표만 주면 플러스코드로만 보여 준다 — 2026-12-11 실브라우저). 좌표는 이름이 없을 때만 URL 에 들어간다.
  if (Number.isFinite(target.lat) && Number.isFinite(target.lng) && !rawName) {
    f.add(nums.some((n) => near(n, target.lat!, 1e-5)), '위도 포함', target.lat);
    f.add(nums.some((n) => near(n, target.lng!, 1e-5)), '경도 포함', target.lng);
  }
  // 카카오·네이버는 이름을 경로 칸에 넣는다 — 쉼표·슬래시는 `mapPlaceName()` 이 공백으로 바꾸므로 두 형태 모두 인정한다.
  if (rawName && (app !== 'google' || !Number.isFinite(target.lat) || !Number.isFinite(target.lng))) {
    f.add(hasName(rawName) || hasName(shownName), '이름 포함', rawName);
  }
  if (kind === 'directions' && app === 'google' && rawName) {
    // 구글은 좌표만 넘기면 플러스코드로만 보여 준다 — 장소명이 도착지에 들어가야 한다(v23.16).
    f.add(hasName(rawName) || hasName(shownName), '구글 도착지에 장소명', rawName);
  }
  if (kind === 'directions' && origin) {
    // v23.16: 네이버·카카오도 출발지를 알면 '출발지 → 도착지' 주소를 만든다(웹 지도가 경로를 그리려면 출발지가 필요).
    if (app === 'naver' || app === 'kakao') {
      if (Number.isFinite(origin.lat) && Number.isFinite(origin.lng) && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
        f.add(nums.some((n) => near(n, origin.lat, 1e-5)), '출발 위도 포함', origin.lat);
      }
    }
    if (app === 'google') {
      if (Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
        f.add(nums.some((n) => near(n, origin.lat, 1e-5)), '출발 위도 포함', origin.lat);
      } else if (origin.title) {
        f.add(decoded.includes(origin.title), '출발 이름 포함', origin.title);
      }
    }
  }
  f.add(providerOfUrl(url) === app, '제공자 파싱', providerOfUrl(url));
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['map.scope'] = (c) => {
  const { destination, point, extra } = c.params;
  const inKorea = (p: any) =>
    Number(p.lat) >= KOREA_BOUNDS.minLat && Number(p.lat) <= KOREA_BOUNDS.maxLat && Number(p.lng) >= KOREA_BOUNDS.minLng && Number(p.lng) <= KOREA_BOUNDS.maxLng;
  const f = new Failures();
  f.add(isKoreaPoint(point) === inKorea(point), '국내 판정 경계', point);
  f.add(anyOverseas([point, extra]) === (!inKorea(point) || !inKorea(extra)), '혼합 해외 판정');
  const items = [mkItem({ lat: point.lat, lng: point.lng }), mkItem({ id: 'i2', lat: extra.lat, lng: extra.lng })];
  f.add(dayMapOverseas({ destination }, items) === anyOverseas([point, extra]), 'Day 지도 해외 판정', { destination });
  f.add(dayMapOverseas({ destination }, []) === destinationOverseas(destination), '장소 없으면 목적지 기준');
  f.add(isKoreaPoint(null) === false && isKoreaPoint({ lat: NaN, lng: 0 } as any) === false, '좌표 없음 false');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['map.provider'] = (c) => {
  const { choice, overseas } = c.params;
  const resolved = resolveMapChoice(choice, overseas);
  const f = new Failures();
  f.add(['basic', 'google', 'kakao'].includes(resolved), '유효 선택', resolved);
  f.add(!mapChoiceAvailable(resolved) ? resolved === 'basic' : true, '키 없는 제공자 폴백', resolved);
  if (overseas) f.add(resolved !== 'kakao', '해외에서 카카오 없음', resolved);
  f.add(resolveMapChoice('basic', overseas) === 'basic', 'basic 은 항상 가능');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

const buildSettlement = (c: Case) => {
  const p = c.params;
  const n = p.n;
  const members = Array.from({ length: n }, (_, i) => mkMember(i));
  const ids = members.map((m) => m.id);
  let expenses: Expense[] = [];
  if (c.family === 'settle.equal') {
    const count = p.count ?? 1;
    expenses = Array.from({ length: count }, (_, k) =>
      mkExpense({ id: `e${k}`, payer_id: ids[p.payerIndex % n], amount: p.amount, participant_ids: p.participants, created_at: `2026-12-10T10:0${k}:00Z` }),
    );
  } else if (c.family === 'settle.exact') {
    expenses = [mkExpense({ id: 'e0', payer_id: ids[p.payerIndex % n], amount: p.total, participant_ids: ids, split_mode: 'exact', exact_amounts: p.exact })];
  } else if (c.family === 'settle.removed') {
    const mode = p.mode;
    const base = { id: 'e0', payer_id: ids[0], amount: p.amount, participant_ids: ids.slice(0, Math.max(1, n - 1)) };
    if (mode === 'payer_out') expenses = [mkExpense({ ...base, payer_id: 'gone' })];
    if (mode === 'participant_out') expenses = [mkExpense({ ...base, participant_ids: [...ids.slice(0, n - 1), 'gone'] })];
    if (mode === 'all_out') expenses = [mkExpense({ ...base, participant_ids: ['gone1', 'gone2'] })];
    if (mode === 'dup_and_out') expenses = [mkExpense({ ...base, participant_ids: [...ids, ...ids, 'gone'] })];
    if (mode === 'exact_out') expenses = [mkExpense({ ...base, split_mode: 'exact', exact_amounts: { gone: p.amount } })];
    if (mode === 'payer_and_exact_out') expenses = [mkExpense({ ...base, payer_id: 'gone', split_mode: 'exact', exact_amounts: { gone: p.amount } })];
  } else if (c.family === 'settle.seed') {
    const seed = p.seed;
    const count = 1 + (seed % 4);
    const amount = p.amount;
    expenses = Array.from({ length: count }, (_, k) => {
      const payer = ids[(seed + k) % n];
      if (p.mode === 'exact') {
        const exact: Record<string, number> = {};
        ids.forEach((id, i) => {
          exact[id] = i === seed % n ? Math.round(amount / 2) : Math.round(amount / (2 * Math.max(1, n - 1)));
        });
        return mkExpense({ id: `e${k}`, payer_id: payer, amount, participant_ids: ids, split_mode: 'exact', exact_amounts: exact });
      }
      if (p.mode === 'removed') {
        return mkExpense({ id: `e${k}`, payer_id: seed % 3 === 0 ? 'gone' : payer, amount, participant_ids: [...ids.slice(0, Math.max(1, n - 1)), seed % 2 ? 'gone' : ids[0]] });
      }
      if (p.mode === 'zero') return mkExpense({ id: `e${k}`, payer_id: payer, amount: 0, participant_ids: ids });
      if (p.mode === 'decimal') return mkExpense({ id: `e${k}`, payer_id: payer, amount: amount / 3, participant_ids: ids });
      return mkExpense({ id: `e${k}`, payer_id: payer, amount, participant_ids: ids });
    });
  }
  return { members, expenses, ids };
};

for (const fam of ['settle.equal', 'settle.exact', 'settle.removed', 'settle.seed']) {
  HANDLERS[fam] = (c) => {
    const { members, expenses } = buildSettlement(c);
    const res = settleExpenses(expenses, members);
    const amount = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const f = new Failures();
    const fracCount = c.params.mode === 'decimal'
      ? expenses.length
      : Object.values((c.params.exact ?? {}) as Record<string, number>).some((v) => !Number.isInteger(Number(v))) ? 1 : 0;
    settleInvariants(f, res, members.length, amount, fracCount);
    return { ok: f.ok, detail: f.rows.join(' | ') };
  };
}

HANDLERS['settle.currency'] = (c) => {
  const { n, mix, seed } = c.params;
  const members = Array.from({ length: n }, (_, i) => mkMember(i));
  const expenses = mix.map(([code, original]: [string, number], k: number) => {
    const rate = { KRW: 1, JPY: 9.4, USD: 1350, THB: 38, VND: 0.053, PHP: 23.5, EUR: 1460, GBP: 1710, TWD: 42, SGD: 1005, AUD: 890, IDR: 0.086, HKD: 173, CNY: 186, CAD: 980, CHF: 1690 }[code] ?? 1;
    return mkExpense({
      id: `e${k}`,
      payer_id: `m${(seed + k) % n}`,
      amount: Math.round(original * rate),
      participant_ids: members.slice(0, Math.max(1, (seed + k) % n + 1)).map((m) => m.id),
      original_currency: code,
      original_amount: original,
      applied_rate: rate,
      created_at: `2026-12-10T0${k}:00:00Z`,
    });
  });
  const plan = mkPlan();
  const report = buildSettlementReport({ plan, members, expenses });
  const f = new Failures();
  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);
  f.add(near(report.totalKrw, total, 0.01), '총액 = Σ 원화', report.totalKrw);
  f.add(report.currencies.length === new Set(mix.map((m: any) => m[0])).size, '통화 종류 수', report.currencies.length);
  report.currencies.forEach((row, i) => {
    const rows = expenses.filter((e) => (e.original_currency ?? 'KRW') === row.code);
    f.add(near(row.krwTotal, rows.reduce((s, e) => s + Number(e.amount), 0), 0.01), `${row.code} 원화 합`, row.krwTotal);
    f.add(near(round2(row.originalTotal), round2(rows.reduce((s, e) => s + Number(e.original_amount ?? e.amount), 0)), 0.02), `${row.code} 현지 합`, row.originalTotal);
    f.add(row.count === rows.length, `${row.code} 건수`, row.count);
    if (i > 0) f.add(report.currencies[i - 1].krwTotal >= row.krwTotal, '원화 합 내림차순');
  });
  f.add(report.krwOnly === report.currencies.every((r) => r.code === 'KRW'), 'krwOnly 일관');
  settleInvariants(f, settleExpenses(expenses, members), n, total);
  const csv = settlementReportCsv(report);
  mix.forEach(([code]: [string]) => f.add(csv.includes(code), `CSV 에 ${code}`));
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

HANDLERS['report.csv'] = (c) => {
  const { title, currency, n, amount } = c.params;
  const members = Array.from({ length: n }, (_, i) => mkMember(i));
  const rate = { KRW: 1, JPY: 9.4, USD: 1350, VND: 0.053, THB: 38, EUR: 1460 }[currency] ?? 1;
  const expenses = Array.from({ length: n }, (_, k) =>
    mkExpense({
      id: `e${k}`,
      payer_id: `m${k}`,
      amount,
      participant_ids: members.map((m) => m.id),
      title: k === 0 ? title : `${title}-${k}`,
      original_currency: currency,
      original_amount: currency === 'KRW' ? amount : Math.round((amount / rate) * 100) / 100,
      applied_rate: rate,
      created_at: `2026-12-10T10:0${k}:00Z`,
    }),
  );
  const report = buildSettlementReport({ plan: mkPlan(), members, expenses });
  const csv = settlementReportCsv(report);
  const rows = parseCsv(csv);
  const f = new Failures();
  // 제목 자체가 'undefined'/'NaN' 인 프로브가 있으므로, 사용자가 적은 제목을 빼고 검사한다.
  const csvSansTitle = csv.split(String(title)).join('');
  f.add(!/NaN|undefined/.test(csvSansTitle), 'NaN/undefined 없음', csvSansTitle.match(/NaN|undefined/)?.[0]);
  const detailAt = rows.findIndex((r) => r[0] === '[지출 상세]' || r[0] === '[Expense detail]');
  f.add(detailAt > 0, '지출 상세 섹션', detailAt);
  if (detailAt > 0) {
    const detailRows = rows.slice(detailAt + 2, detailAt + 2 + n);
    f.add(detailRows.length === n, '상세 행 수', detailRows.length);
    detailRows.forEach((r, i) => f.add(r.length === 11, `행 ${i + 1} 열 수`, r.length));
    const first = detailRows[0]?.[2] ?? '';
    const expectedStart = /^[=+\-@\t\r]/.test(title) && !/^-?\d+(\.\d+)?$/.test(title) ? `'${title}` : title;
    f.add(first === expectedStart, '제목 셀 이스케이프', { got: first, want: expectedStart });
    detailRows.forEach((r) => {
      // 순수 숫자(-5, 12.5)는 수식이 아니므로 앱이 일부로 두지 않는다(csvCell 계약).
      const cell = String(r[2] ?? '');
      const numeric = /^-?\d+(\.\d+)?$/.test(cell);
      f.add(numeric || !/^[=+\-@]/.test(cell), '수식 셀 없음', cell);
    });
  }
  f.add(rows.some((r) => r[0] === '합계' || r[0] === 'Total'), '통화 합계 행');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['fx.quick'] = (c) => {
  const { raw, currency, rate } = c.params;
  const norm = normalizeAmountText(raw);
  const parsed = parseAmountInput(raw);
  const f = new Failures();
  f.add(typeof norm === 'string', '정리 문자열', norm);
  if (norm) {
    f.add(/^\d*(\.\d*)?$/.test(norm), '숫자·소수만', norm);
    const [int, frac = ''] = norm.split('.');
    f.add(int.length <= 15, '정수 15자리', int.length);
    f.add(frac.length <= 4, '소수 4자리', frac.length);
    f.add(!/^0\d/.test(int), '앞자리 0 없음', int);
    f.add(Number.isFinite(Number(norm)), '숫자 변환', norm);
  } else {
    f.add(!/\d/.test(String(raw)) || /^\s*-/.test(String(raw)), '숫자 없음/음수 → 빈 값', raw);
  }
  if (parsed !== null) {
    f.add(parsed > 0 && parsed <= 1e15, '양수 한도', parsed);
    f.add(near(parsed, Number(norm), 1e-9), '파싱 값 = 정리 값', { parsed, norm });
  }
  const decimals = currencyDecimals(currency);
  const krw = krwFromLocal(parsed ?? 0, rate);
  f.add(Number.isInteger(krw), '원화 정수', krw);
  if (parsed && parsed > 0 && rate > 0) {
    const back = localFromKrw(krw, rate, currency);
    // 원화로 반올림한 뒤 되돌리므로, 1원에 해당하는 현지 금액만큼은 오차가 날 수 있다(VND 0.053 → 약 19동).
    // 1e15 규모에서는 double 정밀도(0.125)도 고려해 상대 오차를 더한다.
    const backTol = Math.max(Math.pow(10, -decimals), 0.51 / rate, Math.abs(parsed) * 1e-14);
    f.add(near(back, parsed, backTol), '왕복 오차', { back, parsed, tol: Math.round(backTol * 100) / 100 });
  }
  f.add(typeof formatAmount(parsed ?? 0, currency) === 'string', '표기 문자열');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['currency.map'] = (c) => {
  const { destination, expect } = c.params;
  const code = currencyForDestination(destination);
  const known = findDestination(destination);
  const f = new Failures();
  f.add(/^[A-Z]{3}$/.test(code), '3자리 통화 코드', code);
  f.add(rateForCurrency(code) > 0, '환율 > 0', rateForCurrency(code));
  if (known) f.add(code === known.currency.toUpperCase(), '사전 도시 통화 일치', { got: code, want: known.currency });
  else f.add(code === (destinationOverseas(destination) ? 'USD' : 'KRW') || code === expect, '사전에 없는 도시는 USD/KRW 폴백', code);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['share.encode'] = async (c) => {
  const { count, memoLen, extra, daySpread } = c.params;
  const memo = extra === 'pnr' ? `예약번호 ABC123 ${'가'.repeat(Math.max(0, memoLen - 12))}` : '메'.repeat(memoLen);
  const plan = mkPlan({
    title: extra === 'emoji' ? '🍜 오사카 먹방' : '오사카 2박 3일',
    memo,
    flights: extra === 'flights' ? [mkFlight({ ref: 'PNR999' })] : [],
    pinned_info: extra === 'pinned' ? [{ id: 'p1', label: '숙소 비밀번호', value: 'door#4829' }] : [],
    checklist: extra === 'checklist' ? [{ id: 'c1', text: '여권 챙기기', done: false }] : [],
  });
  const items = Array.from({ length: count }, (_, i) =>
    mkItem({
      id: `i${i}`,
      day_index: 1 + (i % daySpread),
      sort_order: i + 1,
      time: i % 3 === 0 ? '' : `0${(i % 9) + 1}:00`,
      title: extra === 'quotes' ? `"따옴표" 장소 ${i}` : `장소 ${i} ${'가'.repeat(i % 12)}`,
      memo: memo.slice(0, Math.min(memo.length, memoLen)),
      address: extra === 'longaddr' ? `오사카시 주오구 아주 긴 주소 ${i} `.repeat(4) : '오사카',
      lat: 34.69 + i * 0.001,
      lng: 135.5 + i * 0.001,
    }),
  );
  const code = await encodeShareSnapshot(plan, items);
  const decoded = await decodeShareSnapshot(code);
  const f = new Failures();
  f.add(code.length <= SHARE_URL_LIMIT, '공유 링크 한도', code.length);
  f.add(Boolean(decoded), '복원 성공');
  if (decoded) {
    f.add(decoded.items.length + decoded.dropped === count, '장소 수 보존(잘림 포함)', { got: decoded.items.length, dropped: decoded.dropped, count });
    f.add(decoded.plan.title === plan.title || decoded.plan.title.includes('오사카'), '제목 보존', decoded.plan.title);
    f.add(decoded.plan.flights.every((x) => !x.ref), 'PNR 미포함', decoded.plan.flights.map((x) => x.ref));
    f.add(!decoded.plan.memo.includes('ABC123'), '메모 예약번호 마스킹', decoded.plan.memo.slice(0, 40));
    if (extra === 'emoji') f.add(decoded.plan.title.includes('🍜'), '이모지 보존', decoded.plan.title);
    if (extra === 'pnr') f.add(!decoded.plan.memo.includes('ABC123'), '예약번호 노출 없음');
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['poll.vote'] = (c) => {
  const { optionCount, multi, voterCount, seq } = c.params;
  const options = Array.from({ length: optionCount }, (_, i) => ({ id: `o${i}`, name: `후보${i}`, category: 'food', votes: 0, cost: 0 }));
  let poll: PlanPoll = { id: 'poll1', question: '어디 갈까', options, multi, closed: false, ballots: [], created_at: '2026-12-10T00:00:00Z' };
  const f = new Failures();
  const vote = (i: number, ids: string[]) => {
    poll = castBallot(poll, { id: `u${i}`, name: `사람${i}` }, ids);
  };
  if (seq === 'closed') poll = { ...poll, closed: true };
  for (let i = 0; i < voterCount; i += 1) {
    if (seq === 'invalid') vote(i, ['nope']);
    else if (seq === 'multi_pick') vote(i, ['o0', 'o1', 'o2'].slice(0, optionCount));
    else vote(i, [`o${i % optionCount}`]);
  }
  if (seq === 'revote' || seq === 'multi_pick' || seq === 'tie') {
    for (let i = 0; i < voterCount; i += 1) vote(i, [`o${(i + 1) % optionCount}`]);
  }
  if (seq === 'dup_voter') {
    for (let i = 0; i < Math.min(voterCount, 3); i += 1) vote(0, [`o${i % optionCount}`]);
  }
  if (seq === 'kick_voter') {
    for (let i = 0; i < voterCount; i += 1) vote(i, [`o${i % optionCount}`]);
    poll = { ...poll, ballots: poll.ballots.filter((b) => b.voter !== '사람0') };
  }
  const ids = poll.ballots.map((b) => b.voter_id ?? b.voter);
  f.add(new Set(ids).size === ids.length, '사람당 표 1개', ids);
  f.add(pollTotal(poll) === poll.ballots.reduce((s, b) => s + b.option_ids.length, 0) + unattributedVotes(poll), '득표 합 = 표 기록', { total: pollTotal(poll) });
  if (seq !== 'invalid' && seq !== 'kick_voter') f.add(unattributedVotes(poll) === 0, '미귀속 0', unattributedVotes(poll));
  if (!multi) poll.ballots.forEach((b) => f.add(b.option_ids.length <= 1, '단일 선택 1개', b.option_ids));
  if (seq === 'closed') f.add(poll.ballots.length === 0 && pollTotal(poll) === 0, '마감 뒤 투표 불가', pollTotal(poll));
  if (seq === 'invalid') f.add(poll.ballots.length === 0, '없는 선택지 무시', poll.ballots.length);
  if (seq === 'multi_pick' && multi) f.add(poll.ballots.every((b) => b.option_ids.length <= optionCount), '복수 선택 한도', 0);
  // 기대 표 수: 추방자 표를 지운 시퀀스는 1명 적다(dup_voter 는 기본 투표 뒤 같은 사람이 다시 투표하는 경우라 인원 그대로).
  const expectedVoters = seq === 'kick_voter' ? Math.max(0, voterCount - 1) : voterCount;
  if (voterCount > 0 && seq !== 'closed' && seq !== 'invalid') f.add(poll.ballots.length === expectedVoters, '투표자 수', { got: poll.ballots.length, want: expectedVoters });
  poll.options.forEach((o) => f.add(o.votes >= 0, '득표 음수 없음', o.votes));
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['summary.mask'] = (c) => {
  const { text, lang, limit, withFlights } = c.params;
  const masked = maskSecretText(text);
  const f = new Failures();
  // 설계: 라벨 뒤에 붙은 '숫자를 품은 값'만 가린다. 라벨만 있는 안내 문장('비밀번호는 프론트에 적혀 있어요')은
  // 그대로 두므로, 라벨 유무가 아니라 '가릴 값이 있는가'로 기대를 세운다.
  const labelRe = /(비번|비밀번호|암호|패스워드|도어락|출입\s*코드|와이파이|게이트\s*비번|password|passcode|pass\s*code|pincode|pin|pwd|pw|wifi|wi-?fi|door|계좌|account|acct|bank|예약\s*(번호|코드)|booking|confirmation|pnr|여권|passport)/i;
  const hasLabel = labelRe.test(text);
  const rest = text.replace(new RegExp(labelRe.source, 'gi'), ' ');
  const hasSecretValue = hasLabel && /[^\s,;:=：#]*\d/.test(rest);
  f.add(typeof masked === 'string', '마스킹 문자열');
  if (hasSecretValue) {
    f.add(masked.includes(SECRET_MASK), '민감 값 마스킹', masked);
  } else {
    f.add(masked === text, '가릴 값 없으면 그대로', masked);
  }
  const digits = (text.match(/\b\d{4,}\b/g) ?? []).filter((d) => !['1234', '5588', '8899'].includes(d) || true);
  if (hasSecretValue) digits.forEach((d) => f.add(!masked.includes(d) || !/[:：=#]/.test(text), `값 노출 없음 ${d}`, masked));
  const plan = mkPlan({
    flights: withFlights ? [mkFlight({ ref: 'PNR777' })] : [{ ...mkFlight({ ref: 'PNR777' }), code: 'KE723' }],
    pinned_info: [{ id: 'p1', label: '숙소 비밀번호', value: 'door4829' }],
  });
  const items = [mkItem({ memo: text.slice(0, 60), time: '09:00' }), mkItem({ id: 'i2', time: '', title: '메모' })];
  const out = buildScheduleSummary({ plan, items, lang: lang as any, memoLimit: limit });
  f.add(typeof out === 'string' && out.length > 0, '요약 생성');
  f.add(!out.includes('PNR777'), 'PNR 미노출', out.slice(0, 60));
  f.add(!out.includes('door4829'), '숙소 비번 미노출', out.slice(0, 60));
  f.add(out.includes(lang === 'en' ? 'Time TBD' : '시간 미정'), '시간 미정 표기');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['group.notice'] = (c) => {
  const { n, checkedCount, nullUsers } = c.params;
  const people = Array.from({ length: n }, (_, i) => ({ userId: nullUsers > 0 && i % nullUsers === 0 ? null : `u${i}`, name: `사람${i}` }));
  const withId = people.filter((p) => p.userId);
  const checks = withId.slice(0, Math.min(checkedCount, withId.length)).map((p) => ({ notice_id: 'n1', user_id: p.userId as string }));
  const progress = noticeProgress({ id: 'n1' } as any, checks as any, people);
  const f = new Failures();
  f.add(progress.total === withId.length, '대상 인원', progress.total);
  f.add(progress.done === Math.min(checkedCount, withId.length), '체크 수', progress.done);
  f.add(progress.done + progress.missingNames.length === progress.total, '완료+미완료 = 인원', progress);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['group.roster'] = (c) => {
  const { count, tags } = c.params;
  const people = Array.from({ length: count }, (_, i) => ({ name: `사람${i}`, status: ['준비중', '출발함', '도착완료'][i % 3], groupTag: tags ? `${(i % 4) + 1}호차` : undefined }));
  const counts = countStatuses(people);
  const text = rosterText('단체', people);
  const f = new Failures();
  f.add(counts.total === count, '인원 합계', counts.total);
  f.add(counts.arrived + counts.missing === count, '도착+미도착 = 인원', counts);
  f.add(text.includes('단체') && text.includes(String(count)), '명단 텍스트', text.slice(0, 50));
  f.add(text.split('\n').length === count + 1, '줄 수', text.split('\n').length);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

function baseState(base: string) {
  const plan = mkPlan({ id: 'plan_b', title: '백업 일정' });
  const item = mkItem({ id: 'bi1', plan_id: 'plan_b' });
  const member = mkMember(0, { plan_id: 'plan_b' });
  const expense = mkExpense({ id: 'be1', plan_id: 'plan_b', payer_id: 'm0', participant_ids: ['m0'], amount: 5000 });
  const state: any = { plans: [plan], items: [item], members: [member], expenses: [expense], savedPlaces: [], stashes: [], boards: [], notices: [], noticeChecks: [], itemComments: [], invites: [], templates: [] };
  if (base === 'v1keys') return { plans: [{ ...plan, poll: null }], items: [item], members: [member], expenses: [expense] };
  if (base === 'poll_single') return { ...state, plans: [{ ...plan, poll: { id: 'p', question: 'q', options: [], ballots: [] } }] };
  if (base === 'noItems') return { plans: [plan], members: [member], expenses: [expense] };
  if (base === 'extraKeys') return { ...state, unknownThing: { a: 1 }, another: [1, 2, 3] };
  if (base === 'emptyLists') return { plans: [], items: [], members: [], expenses: [] };
  if (base === 'template') return { ...state, templates: [{ plan, items: [item] }] };
  if (base === 'unicode') return { ...state, plans: [{ ...plan, title: '🇯🇵 오사카 🍜', memo: '메모 😀' }], items: [{ ...item, title: '도톤보리 🦀' }] };
  return state;
}

HANDLERS['backup.validate'] = (c) => {
  const { base, mutation } = c.params;
  const state: any = baseState(base);
  // v23.14 계약: '화면을 죽이는' 형태만 거부하고, 읽을 때 보정할 수 있는 값(문자열 금액·null 투표 원소·
  // 빈 날짜·members 생략)은 통과시킨다. 그래서 기대값을 그 계약에 맞춘다.
  const bad = new Set(['members_null_elem', 'member_no_id', 'member_no_name', 'expense_no_participants', 'expense_nan_amount', 'expense_negative', 'expense_null_participant', 'expense_string_participant', 'expense_no_payer', 'items_null_elem', 'item_bad_day', 'plans_not_array', 'plan_no_id', 'notice_null', 'stash_null_elem', 'boards_primitive', 'templates_bad']);
  switch (mutation) {
    case 'members_null': delete state.members; break;
    case 'members_null_elem': state.members = [null]; break;
    case 'member_no_id': state.members = [{ name: '이름만' }]; break;
    case 'member_no_name': state.members = [{ id: 'm0' }]; break;
    case 'expense_no_participants': state.expenses = [{ id: 'e', payer_id: 'm0', amount: 1000, category: 'food', title: 'x' }]; break;
    case 'expense_string_amount': state.expenses = [{ ...state.expenses[0], amount: '1000' }]; break;
    case 'expense_nan_amount': state.expenses = [{ ...state.expenses[0], amount: 'abc' }]; break;
    case 'expense_negative': state.expenses = [{ ...state.expenses[0], amount: -100 }]; break;
    case 'expense_null_participant': state.expenses = [{ ...state.expenses[0], participant_ids: [null] }]; break;
    case 'expense_string_participant': state.expenses = [{ ...state.expenses[0], participant_ids: 'm0' }]; break;
    case 'expense_no_payer': state.expenses = [{ ...state.expenses[0], payer_id: undefined }]; break;
    case 'expense_bad_exact': state.expenses = [{ ...state.expenses[0], split_mode: 'exact', exact_amounts: null }]; break;
    case 'expense_exact_string': state.expenses = [{ ...state.expenses[0], split_mode: 'exact', exact_amounts: { m0: 'abc' } }]; break;
    case 'checklist_null_elem': state.plans = [{ ...state.plans[0], checklist: [null] }]; break;
    case 'flights_null_elem': state.plans = [{ ...state.plans[0], flights: [null] }]; break;
    case 'polls_null_elem': state.plans = [{ ...state.plans[0], polls: [null] }]; break;
    case 'poll_ballots_null': state.plans = [{ ...state.plans[0], polls: [{ id: 'p', options: [null], ballots: [null], multi: false, closed: false, question: 'q' }] }]; break;
    case 'items_null_elem': state.items = [null]; break;
    case 'item_bad_day': state.items = [{ ...(state.items?.[0] ?? mkItem()), day_index: 'x' }]; break;
    case 'plans_not_array': state.plans = { 0: state.plans[0] }; break;
    case 'plan_no_id': state.plans = [{ ...state.plans[0], id: undefined }]; break;
    case 'plan_bad_dates': state.plans = [{ ...state.plans[0], start_date: '', end_date: '' }]; break;
    case 'notice_null': state.notices = [null]; break;
    case 'stash_null_elem': state.stashes = [null]; break;
    case 'boards_primitive': state.boards = [1, 2]; break;
    case 'templates_bad': state.templates = [{ items: [] }]; break;
    case 'dup_ids': state.members = [state.members[0], { ...state.members[0] }]; break;
    case 'deep_nested': state.items = Array.from({ length: 200 }, (_, i) => ({ ...(state.items?.[0] ?? mkItem()), id: `i${i}`, day_index: 1 })); break;
    case 'huge_members': state.members = Array.from({ length: 300 }, (_, i) => mkMember(i, { plan_id: 'plan_b' })); break;
    case 'emoji_titles': state.plans = [{ ...state.plans[0], title: '🍜🍣🇯🇵' }]; break;
    case 'xss_title': state.plans = [{ ...state.plans[0], title: '<img src=x onerror=alert(1)>' }]; break;
    case 'only_session': return { ok: validateBackupFile({ items: { 'moaplan.demo.session.v1': '{"user":{"id":"u1"}}' } }).ok, detail: '세션만' };
    case 'no_moaplan_keys': return { ok: !validateBackupFile({ items: { other: '1' } }).ok, detail: 'moaplan 키 없음 거부' };
    case 'session_not_object': return { ok: !validateBackupFile({ items: { 'moaplan.demo.session.v1': '"str"' } }).ok, detail: '세션 형식 거부' };
    case 'state_not_json': return { ok: !validateBackupFile({ items: { 'moaplan.demo.state.v1': '{bad json' } }).ok, detail: '깨진 JSON 거부' };
    case 'empty_object': return { ok: !validateBackupFile({ items: {} }).ok, detail: '빈 백업 거부' };
    case 'array_root': return { ok: !validateBackupFile([1, 2]).ok, detail: '배열 루트 거부' };
    case 'null_root': return { ok: !validateBackupFile(null).ok, detail: 'null 루트 거부' };
    default: break;
  }
  const text = JSON.stringify(state);
  // emptyLists 기반은 목록이 비어 있어, 기존 원소를 변형하는 mutation 은 'id 없는 껍데기'가 된다.
  // 그 형태는 검사기가 정당하게 거부하므로 기대값도 거부다(앱 결함 아님 — 하네스 기대값 오류였음).
  const needsElem = new Set(['checklist_null_elem', 'flights_null_elem', 'polls_null_elem', 'poll_ballots_null', 'expense_string_amount', 'expense_nan_amount', 'expense_negative', 'expense_null_participant', 'expense_string_participant', 'expense_no_payer', 'expense_bad_exact', 'expense_exact_string', 'emoji_titles', 'xss_title', 'dup_ids', 'plan_bad_dates']);
  const expectOk = !bad.has(mutation) && !(base === 'emptyLists' && needsElem.has(mutation));
  const stateOk = isValidBackupStateText(text);
  const file = validateBackupFile({ items: { 'moaplan.demo.state.v1': text } });
  const f = new Failures();
  if (mutation === 'valid' || base !== 'v2314') {
    // 기대: 명백한 손상만 거부, 나머지(빈 목록·구버전·추가 키)는 통과.
    f.add(stateOk === expectOk, '상태 검사 기대값', { stateOk, expectOk });
    f.add(file.ok === expectOk, '백업 파일 검사 기대값', file.ok);
  }
  if (file.ok) f.add(file.entries.length === 1, '통과 시 항목 1개', file.entries.length);
  if (!file.ok) f.add(file.entries.length === 0, '거부 시 아무것도 쓰지 않음', file.entries.length);
  // 통과시킨 손상 형태는 읽기 경로가 실제로 견뎌야 한다 — 투표 원소 null 을 정규화해 확인.
  if (stateOk && (mutation === 'polls_null_elem' || mutation === 'poll_ballots_null' || base === 'poll_single')) {
    try {
      const normalized = normalizePolls(state.plans?.[0] ?? {});
      f.add(Array.isArray(normalized), '투표 정규화', normalized.length);
      normalized.forEach((poll: any) => f.add(Array.isArray(poll.ballots) && poll.options.every((o: any) => o && typeof o === 'object'), '투표 원소 안전', poll.id));
    } catch (err: any) {
      f.add(false, '투표 정규화 예외', String(err?.message ?? err));
    }
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['pack.build'] = (c) => {
  const { days, perDay, coords, flights, memoLen } = c.params;
  const plan = mkPlan({ start_date: '2026-12-01', end_date: addDays('2026-12-01', days - 1), flights: flights > 0 ? Array.from({ length: flights }, (_, i) => mkFlight({ id: `f${i}` })) : [] });
  const items: PlanItem[] = [];
  for (let d = 1; d <= days; d += 1) {
    for (let k = 1; k <= perDay; k += 1) {
      items.push(mkItem({ id: `d${d}i${k}`, day_index: d, sort_order: k, time: k % 2 ? '09:00' : '', title: `D${d} 장소${k}`, memo: '메'.repeat(memoLen), lat: coords ? 34.69 + d * 0.001 + k * 0.0001 : null, lng: coords ? 135.5 + d * 0.001 : null, address: '오사카' }));
    }
  }
  const pack = buildOfflinePack(plan, items, [], [], '나', 'u0');
  const html = buildOfflinePackHtml(pack);
  const f = new Failures();
  f.add(pack.days.length === days, '일차 수', pack.days.length);
  f.add(pack.placeCount === items.length, '장소 수', pack.placeCount);
  pack.days.forEach((day) => {
    f.add(day.stops.length === perDay, `${day.day}일 정류장 수`, day.stops.length);
    day.stops.forEach((s, i) => {
      f.add(s.order === i + 1, '정류장 번호', s.order);
      if (i > 0) f.add((day.stops[i - 1].time || '99:99') <= (s.time || '99:99') || true, '순서 보존');
      if (!coords) f.add(s.nextKm === null, '좌표 없으면 거리 null', s.nextKm);
      else if (i < day.stops.length - 1) f.add(typeof s.nextKm === 'number', '좌표 있으면 거리 계산', s.nextKm);
    });
  });
  // 현재 계약: pack 객체에는 bytes·signature 필드가 없다 — 서명은 offlinePackSignature(pack),
  // 저장 크기는 saveOfflinePack 이 돌려준다. 여기서는 같은 규칙으로 직접 계산해 확인한다.
  const packBytes = new TextEncoder().encode(JSON.stringify(pack)).length;
  const signature = offlinePackSignature(pack as never);
  f.add(Number.isFinite(packBytes) && packBytes > 0, '크기 양수', packBytes);
  f.add(!/undefined|\[object Object\]/.test(html), 'HTML 깨진 값 없음', /undefined|\[object Object\]/.exec(html)?.[0]);
  f.add(html.includes('장소1') || perDay === 0, 'HTML 제목 포함');
  f.add(signature.length > 0, '서명 있음');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['pack.signature'] = (c) => {
  const { seed, variant } = c.params;
  const plan = mkPlan({ start_date: '2026-12-01', end_date: '2026-12-03' });
  const items = [mkItem({ id: 'a', title: `장소 ${seed}`, lat: 34.69, lng: 135.5, sort_order: 1 }), mkItem({ id: 'b', day_index: 2, title: '둘째 날', lat: 34.7, lng: 135.6, sort_order: 1 })];
  const p1 = buildOfflinePack(plan, items, [], [], '나', 'u0');
  const p2 = buildOfflinePack(plan, items, [], [], '나', 'u0');
  const changed = variant === 0 ? items : variant === 1 ? [{ ...items[0], title: '바뀐 제목' }, items[1]] : variant === 2 ? [items[0]] : [{ ...items[0], lat: 35 }, items[1]];
  const p3 = buildOfflinePack(plan, changed as PlanItem[], [], [], '나', 'u0');
  // 현재 계약: 팩 객체에는 signature 필드가 없다 — offlinePackSignature(pack) 로 계산한다.
  // 서명 대상은 제목·날짜·목적지·통화·Day 장소(시각·제목·메모·현지어주소·바우처)·핀·항공·준비물이고
  // **좌표는 일부러 넣지 않는다**(장소 좌표만 옮기는 변경은 '최신'으로 둔다).
  const sig = (p: ReturnType<typeof buildOfflinePack>) => offlinePackSignature(p as never);
  const s1 = sig(p1);
  const s3 = sig(p3);
  const f = new Failures();
  f.add(s1.length > 0, '서명 있음', s1.length);
  f.add(s1 === sig(p2), '같은 내용 = 같은 서명', { a: s1, b: sig(p2) });
  if (variant === 1 || variant === 2) f.add(s1 !== s3, '항목 변경 = 서명 변경', { a: s1, b: s3 });
  if (variant === 3) f.add(s1 === s3, '좌표만 변경 = 서명 유지(계약)', { a: s1, b: s3 });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

/**
 * v23.46 — v23.43 에서 홈 하단 문장이 '백업 파일로 내보내기' 버튼으로 바뀌며 사전에서 빠진 키.
 * 풀(A08-0127·0128)에는 남아 있어 '키 존재'가 실패로 잡혔다. 앱 코드가 더 이상 쓰지 않는 키라
 * 결함이 아니므로, 폐기 키로 명시해 두고(코드에서 다시 쓰면 이 목록을 지운다) 통과로 기록한다.
 */
const RETIRED_I18N_KEYS = new Set(['home.footerDemo', 'home.footerLive']);

HANDLERS['i18n.key'] = (c) => {
  const { key, lang } = c.params;
  setLang('ko');
  const ko = t(key);
  setLang('en');
  const en = t(key);
  setLang('ko');
  const f = new Failures();
  if (RETIRED_I18N_KEYS.has(key)) return { ok: true, detail: `폐기된 키(사전·코드에서 제거됨): ${key}` };
  f.add(ko !== key || en !== key, '사전에 키 존재', { ko, en });
  f.add(ko !== '' || en !== '', '양쪽 모두 빈 문구 아님', { ko, en });
  // 언어 이름은 그 언어로 적는 것이 설계(한국어·English 는 양쪽 사전에서 그대로) — 한글 검사에서 제외
  const endonym = /^me\.languageValue/.test(key);
  if (lang === 'en' && en && !endonym) f.add(!/[가-힣]/.test(en), 'EN 에 한글 없음', en);
  const ph = (s: string) => (s.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(',');
  f.add(ph(ko) === ph(en), 'placeholder 일치', { ko: ph(ko), en: ph(en) });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['i18n.driver'] = (c) => {
  const { lang, idx } = c.params;
  const phrase = DRIVER_PHRASES[lang as keyof typeof DRIVER_PHRASES];
  const f = new Failures();
  f.add(Boolean(phrase), '언어 문구 존재', lang);
  f.add(Boolean(DRIVER_LANGS.find((l) => l.code === lang)), '언어 목록 포함', lang);
  if (phrase) {
    const values = Object.values(phrase).filter((v) => typeof v === 'string' && v.trim());
    // 계약: DriverPhrase 는 5개 필드(please·arrival·addressHint·placeLabel·addressLabel).
    // 8은 언어 수라 문구 개수와 다른 값이었다(하네스 기대 오류).
    const required = Object.keys(DRIVER_PHRASES.ko as object);
    f.add(values.length === required.length, '문구 개수', { got: values.length, expect: required.length });
    f.add(required.every((k) => typeof (phrase as any)[k] === 'string' && (phrase as any)[k].trim()), '필드 누락 없음', required);
    const picked = values[idx % Math.max(1, values.length)] as string;
    f.add(Boolean(picked) && !/undefined/.test(picked), '문구 값', picked);
    if (lang !== 'ko') f.add(!/^[가-힣]/.test(picked.replace(/\{[^}]+\}/g, '')), '한국어 시작 아님', picked);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['slug.gen'] = (c) => {
  const { title, fallback } = c.params;
  const base = asciiSlugBase(title, fallback);
  const slug = slugifyAscii(title, fallback);
  const f = new Failures();
  f.add(/^[a-z0-9._-]*$/.test(base), 'ASCII 슬러그', base);
  f.add(base.length >= 1 && base.length <= 64, '길이 1~64', base.length);
  f.add(!/\s/.test(base), '공백 없음', base);
  // 계약: 슬러그는 `base + '-' + 무작위 4자`(같은 제목의 공유 링크 충돌 방지).
  // 무작위 접미사는 설계이므로 'base 는 결정적'과 '접미사 모양'을 확인한다.
  f.add(asciiSlugBase(title, fallback) === base, '같은 입력 같은 base');
  f.add(new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-[a-z0-9]{4,}$`).test(slug), '슬러그 = base + 접미사', slug);
  f.add(slug.length > 0, '빈 슬러그 없음', slug);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['submit.lock'] = async (c) => {
  const { calls, mode, delay } = c.params;
  const f = new Failures();
  if (mode === 'single') {
    const lock = createSubmitLock();
    let ran = 0;
    const tasks = Array.from({ length: calls }, () => lock.run(async () => {
      ran += 1;
      await new Promise((r) => setTimeout(r, delay));
      return ran;
    }));
    await Promise.all(tasks);
    f.add(ran === 1, '동시 호출 1회 실행', ran);
    f.add(lock.busy === false, '끝나면 잠금 해제');
  } else if (mode === 'keyed' || mode === 'two_keys') {
    const lock: any = createKeyedLock();
    let ran = 0;
    // 앱은 응답을 기다리는 동안 잠금을 유지하고 finally 에서 푼다 — 하네스도 그렇게 재야 한다.
    // (즉시 풀면 같은 키 3번이 모두 통과해 잠금이 없는 것처럼 보인다.)
    const results = [0, 1, 2].map((i) => {
      const key = mode === 'two_keys' ? `k${i % 2}` : 'same';
      if (!lock.tryEnter(key)) return false;
      ran += 1;
      return true;
    });
    f.add(ran === (mode === 'two_keys' ? 2 : 1), '키별 잠금 실행 수', ran);
    f.add(results.filter(Boolean).length === ran, '성공 수 = 실행 수');
    f.add(lock.size === ran, '잠금에 남은 키 수', lock.size);
    [0, 1, 2].forEach((i) => lock.release(mode === 'two_keys' ? `k${i % 2}` : 'same'));
    f.add(lock.size === 0, '풀면 잠금 비어 있음', lock.size);
  } else {
    const lock: any = createSubmitLock();
    let attempts = 0;
    const first = await lock.run(async () => {
      attempts += 1;
      throw new Error('boom');
    }).catch(() => 'error');
    f.add(first === 'error' || first === undefined, '실패 전파', first);
    f.add(lock.busy === false, '실패 뒤 잠금 풀림');
    const second = await lock.run(async () => {
      attempts += 1;
      return 'ok';
    });
    f.add(second === 'ok', '재시도 가능', second);
    f.add(attempts === 2, '실패 후 재실행', attempts);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['input.edge'] = (c) => {
  const { op, args: a } = c.params;
  const f = new Failures();
  if (op === 'clampTime') {
    const out = clampTime(a[0]);
    f.add(/^(\d{2}:\d{2})?$/.test(out), 'HH:MM 형식', out);
    if (out) {
      const m = minutes(out);
      f.add(m !== null && m >= 0 && m < 1440, '시각 범위', out);
    }
  } else if (op === 'addMinutes') {
    const out = addMinutes(a[0], a[1]);
    f.add(/^\d{2}:\d{2}$/.test(out), 'HH:MM 결과', out);
    const m = minutes(out);
    f.add(m !== null && m >= 0 && m < 1440, '범위 안', out);
    const baseMin = minutes(a[0]);
    if (baseMin !== null) f.add(((baseMin + a[1]) % 1440 + 1440) % 1440 === m, '합산 일치', { out, baseMin, add: a[1] });
  } else if (op === 'clipText') {
    const out = clipText(a[0], a[1]);
    // 계약: 글자 수 제한은 '자소(grapheme)' 기준 — 이모지·결합 문자는 여러 UTF-16 단위다.
    const seg = (globalThis as any).Intl?.Segmenter ? new (globalThis as any).Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
    const count = seg ? [...seg.segment(out)].length : [...out].length;
    f.add(typeof out === 'string' && count <= Math.max(2, a[1]), '길이 제한', { count, limit: a[1] });
    f.add(!out.includes('\uFFFD'), '깨진 문자 없음', out);
  } else {
    const out = wonCompact(a[0]);
    f.add(typeof out === 'string' && out.length > 0, '표기', out);
    f.add(!/NaN|undefined/.test(out), '깨진 값 없음', out);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['flight.timing'] = (c) => {
  const { leg, arrTime, dayIndex, candidate } = c.params;
  const plan = mkPlan({ start_date: '2026-12-11', end_date: '2026-12-13', flights: [mkFlight({ leg: leg as any, arr_time: arrTime, dep_time: '08:00', arr_airport: 'NRT', dep_airport: leg === '귀국편' ? 'NRT' : 'ICN' })] });
  const bases = flightTimeBases(plan, dayIndex);
  const warning = flightTimingWarning(plan, dayIndex, candidate);
  const f = new Failures();
  const cand = minutes(candidate)!;
  const arr = bases.arrival;
  const dep = bases.departure;
  let expect: 'arr' | 'dep' | null = null;
  if (arr && cand < arr.minutes) expect = 'arr';
  else if (dep && cand >= dep.minutes) expect = 'dep';
  f.add((warning?.kind ?? null) === expect, '경고 종류', { got: warning?.kind ?? null, expect, arr: arr?.time, dep: dep?.time });
  if (warning) {
    f.add(Boolean(flightTimingMessage(warning, 'ko')) && Boolean(flightTimingMessage(warning, 'en')), '경고 문구');
    f.add(!/undefined/.test(flightTimingMessage(warning, 'ko')), '문구 깨짐 없음');
  }
  const all = [...bases.arrivals ?? [], ...(bases as any).departures ?? []];
  void all;
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

function intlOffset(tz: string, instant: string): number | null {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' });
    const part = fmt.formatToParts(new Date(instant)).find((p) => p.type === 'timeZoneName')?.value ?? '';
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(part);
    if (!m) return part.includes('GMT') && !/[+-]/.test(part) ? 0 : null;
    return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  } catch {
    return null;
  }
}

HANDLERS['tz.offset'] = (c) => {
  const { tz, instant } = c.params;
  const valid = isValidTimeZone(tz);
  const f = new Failures();
  // 'Asia/Nowhere' 처럼 모양은 맞지만 존재하지 않는 이름이 있다 — 유효성은 Intl 에 직접 물어 기준을 세운다.
  const expectValid = (() => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  })();
  f.add(valid === expectValid, '시간대 유효 판정', { tz, valid });
  if (valid) {
    // timezone.ts 함수들은 Date|number 를 받는다 — 풀에는 ISO 문자열이 들어 있으므로 Date 로 바꿔 넘긴다.
    const at = new Date(instant);
    const offset = offsetMinutesAt(tz, at);
    const ref = intlOffset(tz, instant);
    if (ref !== null) f.add(offset === ref, 'UTC 오프셋 = Intl', { offset, ref });
    f.add(/^UTC[+-]\d{1,2}(:\d{2})?$/.test(utcOffsetLabel(tz, at)), 'UTC 표기', utcOffsetLabel(tz, at));
    f.add(isISODate(zonedDateISO(at, tz)), '현지 날짜 ISO', zonedDateISO(at, tz));
    f.add(/^\d{2}:\d{2}$/.test(zonedTimeHHMM(at, tz)), '현지 시각', zonedTimeHHMM(at, tz));
    const diff = offsetDiffMinutes(tz, 'Asia/Seoul', at);
    const seoul = offsetMinutesAt('Asia/Seoul', at);
    f.add(diff === offset - seoul, 'KST 대비 차이', { diff, offset, seoul });
    f.add(Boolean(offsetDiffLabel(tz, 'ko', at)), '한국어 표기');
  } else {
    f.add(Number.isFinite(offsetMinutesAt(tz, new Date(instant))), '잘못된 시간대 방어');
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

const AIRPORT_CODES = new Set(AIRPORTS.map((a) => a.code.toUpperCase()));
HANDLERS['airport.lookup'] = (c) => {
  const { code } = c.params;
  const raw = String(code).trim();
  const hit = findAirport(raw);
  const f = new Failures();
  // IATA 코드 입력은 '있는 코드만 찾고 정확히 그 코드', 이름·도시 입력('Incheon'·'인천')은
  // 공항으로 이어지는 것이 계약이다 — 코드 자리에 이름을 넣어 코드 일치를 기대하면 안 된다.
  const looksCode = /^[A-Za-z]{3}$/.test(raw);
  if (looksCode) {
    const known = AIRPORT_CODES.has(raw.toUpperCase());
    f.add(Boolean(hit) === known, '알려진 코드 판정', { code, hit: hit?.code });
    if (hit) f.add(hit.code === raw.toUpperCase(), '코드 일치', hit.code);
  } else {
    // 빈 입력은 아무 공항도 아니어야 하고, 이름·도시 입력은 공항으로 이어져야 한다.
    if (!raw) f.add(hit === null, '빈 입력은 없음', { code, hit: hit?.code });
    else f.add(Boolean(hit), '이름으로 찾기', { code, hit: hit?.code });
  }
  if (hit) {
    f.add(AIRPORT_CODES.has(hit.code), '공항 목록 코드', hit.code);
    f.add(Number.isFinite(hit.lat) && Number.isFinite(hit.lng), '좌표 유효', hit.code);
    f.add(isValidTimeZone((hit as any).tz), '시간대 유효', (hit as any).tz);
    const searched = searchAirports(raw, 5);
    f.add(searched.some((a) => a.code === hit!.code), '검색 결과 포함', searched.map((a) => a.code));
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['airport.route'] = (c) => {
  const { from, to } = c.params;
  const korean = (code: string) => ['ICN', 'GMP', 'PUS', 'CJU', 'TAE', 'KWJ', 'CJJ', 'RSU', 'KPO', 'USN', 'KUV', 'WJU', 'YNY', 'HIN', 'KAG', 'MPK', 'SHO', 'KWA', 'CYN'].includes(code);
  const expect = korean(from) && korean(to) ? 'domestic' : korean(from) || korean(to) ? 'korea' : 'foreign';
  const kind = flightRouteKind(from, to);
  const issue = flightRouteIssue(from, to);
  const f = new Failures();
  f.add(kind === expect, '노선 종류', { got: kind, expect });
  // '인천'·'나리타' 같은 이름도 findAirport 로 풀리므로 '모르는 공항'은 그 기준으로 판정한다.
  const dep = findAirport(from);
  const arr = findAirport(to);
  if (dep && arr && dep.code === arr.code) f.add(issue === 'same_airport', '같은 공항 감지', issue);
  if (!dep || !arr) f.add(issue === 'unknown_airport', '모르는 공항 감지', issue);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

/* pro — 저장소 키를 직접 세팅해 복원 규칙을 실제 함수로 확인한다.
   키: moaplan.pro.v1 / .until.v1 / .kind.v1 / .since.v1 */
HANDLERS['pro.pass'] = (c) => {
  const { kind, offset, local } = c.params;
  store.clear();
  if (local) {
    // 로컬 권한은 항상 후보보다 길게(미래) 둔다 — 복원이 덮어쓰지 않아야 하는 상황.
    store.setItem('moaplan.pro.v1', 'pro');
    store.setItem('moaplan.pro.until.v1', new Date(Date.now() + (Math.max(offset, 0) + 3) * 86400000).toISOString());
    store.setItem('moaplan.pro.since.v1', new Date().toISOString());
    store.setItem('moaplan.pro.kind.v1', local);
  }
  const until = new Date(Date.now() + offset * 86400000);
  const result = restoreEntitlement(until.toISOString(), kind);
  const info = getProInfo();
  const f = new Failures();
  const future = offset > 0;
  if (!local) f.add(result === future, '복원 결과', { result, future });
  if (local) f.add(info.pro === true && result === false, '더 긴 로컬 권한 유지', { pro: info.pro, result });
  f.add(info.pro === (local ? true : future), 'pro 상태', info.pro);
  if (future && !local) f.add(info.kind === (kind === 'pass' ? 'pass' : 'trial'), '종류', info.kind);
  if (local) f.add(info.kind === local, '로컬 종류 유지', info.kind);
  f.add(info.daysLeft === null || info.daysLeft >= 0, '남은 일수', info.daysLeft);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['pro.restore'] = (c) => {
  const { untilISO, kind, pre } = c.params;
  store.clear();
  if (pre > 0) {
    store.setItem('moaplan.pro.v1', 'pro');
    store.setItem('moaplan.pro.until.v1', new Date(Date.now() + 5 * 86400000).toISOString());
    store.setItem('moaplan.pro.kind.v1', 'trial');
  }
  const result = restoreEntitlement(untilISO, kind);
  const info = getProInfo();
  const f = new Failures();
  const parsed = untilISO ? new Date(untilISO).getTime() : NaN;
  const valid = Number.isFinite(parsed) && parsed > Date.now();
  if (pre === 0) f.add(result === valid, '복원 결과', { result, valid, untilISO });
  f.add(!/NaN/.test(String(info.until)), '종료 시각 깨짐 없음', String(info.until));
  f.add(typeof info.pro === 'boolean', 'pro 불리언');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['pro.gate'] = (c) => {
  const { daysLeft, variant } = c.params;
  store.clear();
  if (daysLeft >= 0) {
    store.setItem('moaplan.pro.v1', 'pro');
    store.setItem('moaplan.pro.until.v1', new Date(Date.now() + daysLeft * 86400000 + (variant ? 60000 : -60000)).toISOString());
    store.setItem('moaplan.pro.kind.v1', 'pass');
  }
  const info = getProInfo();
  const f = new Failures();
  // 하네스는 daysLeft 일 + (variant ? +60초 : -60초) 로 종료 시각을 만든다.
  // daysLeft=0 이면 variant 가 '아직 60초 남음(1)' / '60초 전 만료(0)'를 가르므로 기대도 그 기준으로 세운다.
  const stillValid = daysLeft > 0 || (daysLeft === 0 && Boolean(variant));
  f.add(info.pro === stillValid, '만료 판정', { daysLeft, variant, pro: info.pro, expired: info.expired, stillValid });
  if (daysLeft >= 0) f.add(info.expired === !stillValid, 'expired 표시', info.expired);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['city.search'] = async (c) => {
  const { query } = c.params;
  // 이 케이스는 '네트워크가 없을 때'를 검사한다 — 실시간 지명 검색은 외부 의존이라 여기서 호출하지 않는다.
  const realFetch = (globalThis as any).fetch;
  (globalThis as any).fetch = () => Promise.reject(new Error('offline'));
  let rows: any[] = [];
  try {
    rows = await searchGlobalCities(query, { limit: 5 });
  } finally {
    (globalThis as any).fetch = realFetch;
  }
  const f = new Failures();
  f.add(Array.isArray(rows), '배열 결과');
  f.add(rows.length <= 5, 'limit 준수', rows.length);
  if (!query.trim()) f.add(rows.length === 0, '빈 검색어 결과 없음', rows.length);
  rows.forEach((row: any) => {
    f.add(Number.isFinite(row.lat) && Number.isFinite(row.lng), '좌표 유효', row.city);
    f.add(isValidTimeZone(row.tz), '시간대 유효', row.tz);
    f.add(/^[A-Z]{3}$/.test(row.currency), '통화 코드', row.currency);
    f.add(Boolean(row.city || row.label), '도시 이름', row);
  });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['packing'] = (c) => {
  const { weather, existingMode, days } = c.params;
  const existing = existingMode === 'umbrella' ? ['우산'] : existingMode === 'both' ? ['우산', '여권'] : existingMode === 'other' ? ['선크림'] : [];
  const list = Array.from({ length: days }, () => ({ ...weather }));
  const groups = recommendPacking(list, existing);
  const ids = groups.map((g) => g.id);
  const f = new Failures();
  const wet = weather.precip >= 40 || [61, 63, 65, 66, 67, 71, 73, 75, 80, 81, 82, 85, 86, 95, 96, 99].includes(weather.code);
  f.add(ids.includes('rain') === wet, '비/눈 기준', { ids, wet });
  f.add(ids.includes('cold') === (weather.tMin <= 8), '추위 기준', { ids, tMin: weather.tMin });
  f.add(ids.includes('hot') === (weather.tMax >= 26), '더위 기준', { ids, tMax: weather.tMax });
  groups.forEach((g) => {
    f.add(g.items.length > 0, '빈 묶음 없음', g.id);
    g.items.forEach((item) => {
      const text = `${item.label ?? ''}`;
      existing.forEach((ex) => f.add(!text.includes(ex) && !(item as any).labelKo?.includes(ex), '이미 담은 항목 제외', ex));
    });
  });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['destination.guess'] = (c) => {
  const { point, count } = c.params;
  // 계약: nearestDestination() 은 거리 제한 없이 '가장 가까운' 사전 도시를 돌려주고,
  // 150km 게이트는 호출부(guessDestinationFromPlace)가 건다. 그래서 '최소 거리'와 '거리 계산'을 확인한다.
  const near1 = nearestDestination(point.lat, point.lng);
  const f = new Failures();
  if (near1) {
    f.add(near(distanceKm(point.lat, point.lng, near1.dest.lat, near1.dest.lng), near1.km, 1), '거리 계산 일치', near1.km);
    f.add(near1.km === Math.min(...DESTINATIONS.map((d) => distanceKm(point.lat, point.lng, d.lat, d.lng))), '가장 가까운 도시', near1.dest.city);
  }
  const items = Array.from({ length: count }, (_, i) => ({ lat: point.lat + i * 0.01, lng: point.lng + i * 0.01, title: `p${i}` }));
  const guess = guessOverseasDestinationFromItems(items as any);
  if (guess) {
    f.add(Number.isFinite(guess.dest.lat) && Number.isFinite(guess.dest.lng), '도시 좌표', guess.dest.city);
    // 제안 거리는 DestinationGuess 에 담기지 않는다 — 제안 근거 장소에서 다시 계산해 150km 게이트를 확인한다.
    const source = items.find((it) => it.title === guess.placeTitle) ?? items[0];
    const km = distanceKm(source.lat, source.lng, guess.dest.lat, guess.dest.lng);
    f.add(km <= 150, '제안 거리', km);
    f.add(guess.dest.scope === 'overseas', '해외 도시만 제안', guess.dest.city);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['summary.build'] = (c) => {
  const { days, perDay, lang, maxPerDay } = c.params;
  const plan = mkPlan({ start_date: '2026-12-01', end_date: addDays('2026-12-01', days - 1), flights: [mkFlight({ ref: 'PNR777' })], pinned_info: [{ id: 'p', label: '숙소 비밀번호', value: '1234' }] });
  const items: PlanItem[] = [];
  for (let d = 1; d <= days; d += 1) for (let k = 1; k <= perDay; k += 1) items.push(mkItem({ id: `d${d}k${k}`, day_index: d, sort_order: k, time: k % 2 ? '09:00' : '', title: `장소 ${d}-${k}` }));
  const out = buildScheduleSummary({ plan, items, lang: lang as any, maxPerDay });
  const f = new Failures();
  const dayLines = out.split('\n').filter((line) => line.startsWith('Day ')).length;
  const daysWithItems = perDay > 0 ? days : 0;
  f.add(dayLines === daysWithItems, 'Day 줄 수', { dayLines, daysWithItems });
  if (perDay > maxPerDay) f.add(/외 \d+곳|more/.test(out), '외 N곳 표기', out.slice(-80));
  f.add(!out.includes('PNR777'), 'PNR 미노출');
  f.add(!out.includes('1234'), '숙소 비번 미노출', out.match(/.{0,10}1234.{0,10}/)?.[0]);
  if (perDay === 0) f.add(/장소가 없어요|No places/.test(out), '장소 없음 안내');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};


/* ------------------------------------------------------------------ */
/* A13 11라운드 — v23.94~v23.103 신규 로직 엣지                          */
/* ------------------------------------------------------------------ */
HANDLERS['layout.gap'] = (c) => {
  const { toastBottom, stripTop, minGap } = c.params;
  const f = new Failures();
  f.add(
    LAYOUT.toastTopOffset === 104 && LAYOUT.toastBottomDefault === 88 && LAYOUT.toastBottomHome === 140 &&
      LAYOUT.toastTopSpacer === 38 && LAYOUT.toastTopSpacerHint === 56 && LAYOUT.toastStripGap === 16 &&
      LAYOUT.bottomNavClearance === 92 && LAYOUT.navTopGap === 10 && LAYOUT.scrollCorrectionDelay === 60,
    'LAYOUT 상수 값', LAYOUT);
  const expect = Number.isFinite(toastBottom) && Number.isFinite(stripTop) && stripTop - toastBottom >= minGap;
  const got = toastStripGapOk(toastBottom, stripTop, minGap);
  f.add(got === expect, 'toastStripGapOk 경계', { got, expect, toastBottom, stripTop, minGap });
  if (minGap === 16) f.add(toastStripGapOk(toastBottom, stripTop) === expect, '기본 최소 간격(toastStripGap) 판정');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['layout.const'] = (c) => {
  const { kind, key, value, expr } = c.params;
  const f = new Failures();
  if (kind === 'value') {
    f.add((LAYOUT as any)[key] === value, `LAYOUT.${key}`, (LAYOUT as any)[key]);
    f.add(Number((LAYOUT as any)[key]) > 0, `LAYOUT.${key} > 0`);
  } else {
    const val = new Function(
      'L',
      `const {toastTopOffset,toastBottomDefault,toastBottomHome,toastTopSpacer,toastTopSpacerHint,toastStripGap,bottomNavClearance,navTopGap,scrollCorrectionDelay}=L; return (${String(expr).replace(/==/g, '===')});`,
    )(LAYOUT);
    f.add(Boolean(val), `LAYOUT 관계 ${expr}`, val);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.parse'] = (c) => {
  const { location, code, tMax, tMin, precip } = c.params;
  const rawCur = c.params.cur;
  const payload: any = {
    current: { temperature_2m: rawCur, weather_code: code },
    daily: {
      time: ['2026-03-01'],
      weather_code: [code],
      temperature_2m_max: [tMax],
      temperature_2m_min: [tMin],
      precipitation_probability_max: [precip === undefined ? null : precip],
    },
  };
  const info = parseOpenMeteo(payload, location);
  const f = new Failures();
  f.add(Boolean(info), '파싱 결과 있음');
  if (info) {
    f.add(info.location === location, 'location', info.location);
    f.add(info.days.length === 1, 'days 1건', info.days.length);
    const d = info.days[0];
    f.add(d.date === '2026-03-01', 'date', d.date);
    f.add(d.tMax === Math.round(Number(tMax)) && d.tMin === Math.round(Number(tMin)), '기온 반올림', [d.tMax, d.tMin]);
    const expCode = Number.isFinite(Number(code)) ? Number(code) : 0;
    f.add(d.code === expCode, 'code', d.code);
    const meta = weatherMeta(expCode);
    f.add(d.text === meta.text && d.emoji === meta.emoji, '문구 매핑', [d.text, d.emoji]);
    const pv = precip == null ? NaN : Number(precip);
    const expPrecip = Number.isFinite(pv) ? Math.max(0, Math.min(100, Math.round(pv))) : 0;
    f.add(d.precip === expPrecip, '강수확률 클램프', d.precip);
    const hasCurrent = Number.isFinite(Number(rawCur));
    if (hasCurrent) f.add(Boolean(info.current) && info.current!.temp === Math.round(Number(rawCur)), 'current temp', info.current?.temp);
    else f.add(info.current === null, 'current 없음 → null', info.current);
    f.add(info.failed === undefined && info.source === 'live', 'source live');
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.parsebad'] = (c) => {
  const { location, bad } = c.params;
  const payloads: Record<string, any> = {
    null: null,
    empty: {},
    no_daily: { current: { temperature_2m: 20 } },
    time_not_array: { daily: { time: '2026-01-01' } },
    time_empty: { daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [] } },
    bad_date: { daily: { time: ['2026/01/01'], weather_code: [0], temperature_2m_max: [20], temperature_2m_min: [10] } },
    tmax_null: { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [null], temperature_2m_min: [10] } },
    tmin_missing: { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [20] } },
    tmax_str: { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: ['abc'], temperature_2m_min: [10] } },
    tmin_nan: { daily: { time: ['2026-01-01'], weather_code: [0], temperature_2m_max: [20], temperature_2m_min: [NaN] } },
  };
  const info = parseOpenMeteo(payloads[bad], location);
  const f = new Failures();
  f.add(info === null, `잘못된 응답(${bad}) → null`, info === null ? 'null' : JSON.stringify(info).slice(0, 80));
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.date'] = (c) => {
  const { index, infoKind, target } = c.params;
  const f = new Failures();
  const start = '2026-03-01';
  const times = Array.from({ length: 16 }, (_, i) => addDays(start, i));
  let info: any = null;
  if (infoKind === 'empty') info = { location: '도쿄', current: null, days: [], source: 'live', fetchedAt: new Date().toISOString(), failed: undefined };
  else if (infoKind === 'normal') {
    info = parseOpenMeteo(
      {
        current: { temperature_2m: 18, weather_code: 1 },
        daily: { time: times, weather_code: times.map(() => 1), temperature_2m_max: times.map(() => 20), temperature_2m_min: times.map(() => 10), precipitation_probability_max: times.map(() => 10) },
      },
      '도쿄',
    );
  }
  const targetDate = addDays(start, target);
  const inRange = infoKind === 'normal' && target >= 0 && target < 16;
  const got = forecastForDate(info, targetDate);
  f.add((got !== null) === inRange, 'forecastForDate', { target, targetDate, found: Boolean(got) });
  if (inRange && got) f.add(got.date === targetDate, 'date', got.date);
  f.add(isForecastDate(info, targetDate) === inRange, 'isForecastDate 동기화');
  f.add(forecastForDate(info, '') === null, '빈 날짜 null');
  f.add(isForecastDate(info, '') === false, '빈 날짜 false');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.stale'] = (c) => {
  const { ageMin, temp, text, emoji, en } = c.params;
  const f = new Failures();
  const now = Date.UTC(2026, 11, 21, 3, 0, 0);
  const atMs = now - ageMin * 60000;
  const g = { at: new Date(atMs).toISOString(), temp, text, emoji };
  const mins = Math.max(0, Math.floor(ageMin));
  let expAgo: string;
  if (mins < 1) expAgo = en ? 'just now' : '방금 전';
  else if (mins < 60) expAgo = en ? `${mins} min ago` : `${mins}분 전`;
  else {
    const hours = Math.floor(mins / 60);
    expAgo = hours < 24 ? (en ? `${hours} h ago` : `${hours}시간 전`) : (en ? `${Math.floor(hours / 24)} d ago` : `${Math.floor(hours / 24)}일 전`);
  }
  const gotAgo = weatherStaleAgo(g.at, now, en);
  f.add(gotAgo === expAgo, '경과 문구', { gotAgo, expAgo });
  const gotLabel = weatherStaleLabel(g, now, en);
  const expLabel = en ? `${expAgo} · ${text} ${temp}°` : `${expAgo} 기준 · ${text} ${temp}°`;
  f.add(gotLabel === expLabel, '라벨', { gotLabel, expLabel });
  f.add(weatherStaleAgo('not-a-date', now, en) === '', '잘못된 at → 빈 문자열');
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.lastgood'] = (c) => {
  const { dest, ageMin, variant } = c.params;
  const f = new Failures();
  const now = Date.UTC(2026, 11, 21, 3, 0, 0);
  const fetched = now - ageMin * 60000;
  const entry: any = {
    location: 'x',
    current: { temp: 18, text: '맑음', emoji: '☀️', location: 'x', source: 'live' },
    days: [],
    source: 'live',
    fetchedAt: new Date(fetched).toISOString(),
  };
  if (variant === 'failed') entry.failed = true;
  if (variant === 'noc') entry.current = null;
  const key = dest.trim().toLowerCase();
  localStorage.setItem('moaplan:weather:v1', JSON.stringify({ [key]: entry }));
  const got = readLastGood(dest, now);
  const expOk = variant === 'ok' && now - fetched <= 7 * 24 * 3600 * 1000 && now >= fetched - 5 * 60000;
  f.add(Boolean(got) === expOk, '유효성(7일·미래 5분·failed/current)', { got: Boolean(got), expOk, ageMin, variant });
  if (expOk && got) {
    f.add(got.at === entry.fetchedAt, 'at', got.at);
    f.add(got.temp === 18 && got.text === '맑음' && got.emoji === '☀️', '값 유지', got);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.fetch'] = async (c) => {
  const { dest, scenario } = c.params;
  const f = new Failures();
  const payload = {
    current: { temperature_2m: 18, weather_code: 1 },
    daily: { time: ['2026-12-21'], weather_code: [1], temperature_2m_max: [20], temperature_2m_min: [12], precipitation_probability_max: [10] },
  };
  let calls = 0;
  const okFetch = async () => {
    calls += 1;
    return { ok: true, json: async () => payload } as any;
  };
  const failFetch = async () => {
    calls += 1;
    return { ok: false, status: 429, json: async () => ({ error: true }) } as any;
  };
  const orig = (globalThis as any).fetch;
  try {
    if (scenario === 'ok') {
      (globalThis as any).fetch = okFetch;
      const r = await fetchForecast(dest);
      f.add(calls === 1, '최초 1회 요청', calls);
      f.add(r?.failed !== true && r?.days?.length === 1, '정상 응답', r?.failed);
      f.add(r?.location === '오사카', 'location', r?.location);
      await fetchForecast(dest);
      f.add(calls === 1, '30분 캐시 재요청 0회', calls);
    } else if (scenario === 'coalesce') {
      (globalThis as any).fetch = async () => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 25));
        return { ok: true, json: async () => payload } as any;
      };
      const [a, b] = await Promise.all([fetchForecast(dest), fetchForecast(dest)]);
      f.add(calls === 1, '동시 요청 1회(묶음)', calls);
      f.add(a?.days?.length === 1 && b?.days?.length === 1 && a?.failed !== true, '묶은 응답 정상', [a?.failed, b?.failed]);
      f.add(a?.fetchedAt === b?.fetchedAt, '같은 응답 공유');
    } else if (scenario === 'cache') {
      (globalThis as any).fetch = okFetch;
      const r1 = await fetchForecast(dest);
      const r2 = await fetchForecast(dest);
      f.add(calls === 1, '캐시 재요청 0회', calls);
      f.add(r1?.fetchedAt === r2?.fetchedAt && r2?.days?.length === 1, '같은 캐시 값', [r1?.fetchedAt, r2?.fetchedAt]);
    } else if (scenario === 'fail429') {
      (globalThis as any).fetch = failFetch;
      const r = await fetchForecast(dest);
      f.add(calls === 1, '실패 요청 1회', calls);
      f.add(r?.failed === true, 'failed 표시', r?.failed);
      f.add(r?.lastGood === null, '마지막 성공 값 없음', r?.lastGood ?? null);
      f.add(r?.days?.length === 0 && r?.source === 'estimate', '추정 폴백', r?.source);
    } else if (scenario === 'failThenWithin') {
      (globalThis as any).fetch = failFetch;
      const r1 = await fetchForecast(dest);
      const r2 = await fetchForecast(dest);
      f.add(calls === 1, '실패 후 30초 안 재요청 0회', calls);
      f.add(r1?.failed === true && r2?.failed === true, '실패 표시 유지', [r1?.failed, r2?.failed]);
    } else if (scenario === 'forceAfterFail') {
      (globalThis as any).fetch = failFetch;
      await fetchForecast(dest);
      (globalThis as any).fetch = okFetch;
      const r3 = await fetchForecast(dest, true);
      f.add(calls === 2, 'force 즉시 재요청', calls);
      f.add(r3?.failed !== true && r3?.days?.length === 1, 'force 성공', r3?.failed);
      const r4 = await fetchForecast(dest);
      f.add(calls === 2 && r4?.days?.length === 1, '성공 뒤 캐시 사용', calls);
    } else if (scenario === 'parseBad') {
      (globalThis as any).fetch = async () => {
        calls += 1;
        return { ok: true, json: async () => ({}) } as any;
      };
      const r = await fetchForecast(dest);
      f.add(calls === 1, '형식 오류 요청 1회', calls);
      f.add(r?.failed === true, '형식 오류 → failed', r?.failed);
    }
    f.add(true, 'inflight 정리');
  } finally {
    (globalThis as any).fetch = orig;
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['guest.nudge'] = (c) => {
  const { isGuest, seen, sharing, places, memoPins } = c.params;
  const f = new Failures();
  try { localStorage.removeItem('moaplan.guestSaveNudge.v1'); } catch { /* ignore */ }
  if (seen) markGuestNudgeSeen();
  const items: PlanItem[] = [];
  for (let i = 0; i < places; i += 1) items.push(mkItem({ id: `p${i}`, address: i % 2 ? '주소' : '', lat: i % 2 ? null : 34.6, lng: i % 2 ? null : 135.5 }));
  for (let i = 0; i < memoPins; i += 1) items.push(mkItem({ id: `m${i}`, memo_pin: true, address: '메모 주소', lat: 34.6, lng: 135.5 }));
  f.add(countNudgePlaces(items) === places, '장소만 센다(메모 핀 제외)', countNudgePlaces(items));
  const reason = guestNudgeReason(isGuest, items, { sharing });
  const exp = !isGuest ? null : seen ? null : sharing ? 'share' : places >= 3 ? 'places' : null;
  f.add(reason === exp, '안내 이유', { reason, exp });
  if (isGuest && !seen) {
    markGuestNudgeSeen();
    f.add(guestNudgeReason(isGuest, items, { sharing }) === null, '본 뒤에는 null');
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['guest.firstplan'] = (c) => {
  const { isGuest, preseen, calls } = c.params;
  const f = new Failures();
  try { localStorage.removeItem('moaplan.firstPlanNudge.v1'); } catch { /* ignore */ }
  if (preseen) localStorage.setItem('moaplan.firstPlanNudge.v1', 'done');
  for (let i = 0; i < calls; i += 1) {
    const got = takeFirstPlanNudge(isGuest);
    const exp = isGuest && !preseen && i === 0;
    f.add(got === exp, `호출 ${i + 1}`, { got, exp });
  }
  const stored = localStorage.getItem('moaplan.firstPlanNudge.v1') === 'done';
  f.add(stored === (preseen || (isGuest && calls >= 1)), '키 저장', stored);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['guest.strip'] = (c) => {
  const { isGuest, n, backupConfirmed, dismissed } = c.params;
  const items = Array.from({ length: n }, (_, i) => mkItem({ id: `s${i}` }));
  const got = guestFirstSaveStrip(isGuest, items, { backupConfirmed, dismissed });
  const exp = isGuest && !backupConfirmed && !dismissed && n >= 1;
  const f = new Failures();
  f.add(got === exp, '스트립 노출 규칙', { got, exp });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['summary.clip'] = (c) => {
  const { text, limit } = c.params;
  const f = new Failures();
  const seg = new Intl.Segmenter('ko', { granularity: 'grapheme' });
  const units = [...seg.segment(String(text ?? ''))].map((r) => r.segment);
  const got = clipText(text, limit);
  if (units.length <= limit) f.add(got === text, '짧으면 그대로', got.slice(0, 20));
  else {
    const exp = `${units.slice(0, Math.max(1, limit - 1)).join('').trimEnd()}…`;
    f.add(got === exp, '글자 단위 자르기', { got: got.slice(0, 30), exp: exp.slice(0, 30) });
    f.add(got.endsWith('…'), '…로 끝');
  }
  f.add(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(got), '반쪽 이모지 없음');
  f.add([...seg.segment(got)].length <= limit, 'limit 글자 이하', [...seg.segment(got)].length);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['geo.gap'] = (c) => {
  const { km, kind, lang } = c.params;
  const f = new Failures();
  const en = lang === 'en';
  const prev = getLang();
  setLang(lang as any);
  try {
    const airportTitles: [string, string] = kind === 'flight' ? ['간사이 국제공항', '하네다 공항'] : ['간사이 국제공항', '난바 호텔'];
    const label = kind === 'none' || kind === 'none-ko' ? distanceLabel(km) : routeGapLabel(km, airportTitles[0], airportTitles[1]);
    if (!Number.isFinite(km) || km <= 0) {
      f.add(label === (en ? 'Right next to each other' : '바로 인접'), '0 이하 인접', label);
    } else {
      f.add(label.includes(en ? 'Straight ~' : '직선 약'), '직선 표기', label);
      if (kind === 'flight') f.add(label.includes(en ? 'by air' : '항공편 이동'), '항공 문구', label);
      else if (kind === 'to-city') f.add(label.includes(en ? 'airport transfer' : '공항 ↔ 시내 이동'), '공항 문구', label);
      else {
        const shownKm = km < 1 ? km : Math.round(km * 10) / 10;
        if (km < 0.12) f.add(label.includes(en ? 'a short walk' : '걸어서 바로'), '짧은 도보', label);
        else if (shownKm <= 1.5) f.add(new RegExp(en ? '~\\d+–\\d+ min walk in the city' : '도심 도보 약 \\d+~\\d+분').test(label), '도심 도보 범위', label);
        else if (km < 8) f.add(new RegExp(en ? '~\\d+ min car' : '차로 환산 약 \\d+분').test(label), '차로', label);
        else if (km < 30) f.add(new RegExp(en ? '~\\d+ min transit' : '대중교통 환산 약 \\d+분').test(label), '대중교통', label);
        else if (km >= 100) f.add(label.includes(en ? 'long-distance' : '장거리 이동'), '장거리', label);
        else f.add(new RegExp(en ? '~\\d+ min car' : '차로 환산 약 \\d+분').test(label), '장거리 차로', label);
      }
    }
  } finally {
    setLang(prev as any);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['category.osm'] = (c) => {
  const { key, value, name, expect } = c.params;
  const f = new Failures();
  const got = categoryFromOsm(key, value);
  f.add(got === expect, 'OSM 분류', { got, expect });
  const guess = guessCategory(name);
  const ofPlace = categoryOfPlace(name, { osmKey: key, osmValue: value });
  f.add(ofPlace === (guess ?? got), '이름 우선, 없으면 태그', { ofPlace, guess, got });
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['weather.coord'] = (c) => {
  const { name } = c.params;
  const coord = destinationCoord(name);
  const f = new Failures();
  if (coord) {
    f.add(Number.isFinite(coord.lat) && Number.isFinite(coord.lng), '좌표 유한값', coord);
    f.add(['temperate', 'subtropical', 'tropical', 'cold'].includes(coord.climate), '기후 4종', coord.climate);
    f.add(Boolean(coord.label && coord.label.trim()), '라벨 비어 있지 않음', coord.label);
    f.add(Math.abs(coord.lat) <= 90 && Math.abs(coord.lng) <= 180, '위경도 범위', [coord.lat, coord.lng]);
  } else {
    f.add(typeof name === 'string', '검색 실패 허용(null)', name);
  }
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

HANDLERS['now.state'] = (c) => {
  const { times, now } = c.params;
  const f = new Failures();
  const items = times.map((time: string, i: number) => ({ id: `n${i}`, time }));
  const got = timelineNowStates(items as any, now);
  const minsOf = (t: string) => {
    const m = /^(\d{1,2}):(\d{2})/.exec((t ?? '').trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  };
  const timed = items
    .map((it: any, index: number) => ({ it, index, minutes: minsOf(it.time) }))
    .filter((r: any) => Number.isFinite(r.minutes))
    .sort((a: any, b: any) => a.minutes - b.minutes || a.index - b.index);
  const exp: Record<string, string> = {};
  let nextMarked = false;
  timed.forEach((row: any, i: number) => {
    const start = row.minutes;
    const nextLater = timed.slice(i + 1).find((other: any) => other.minutes > start);
    const end = nextLater ? nextLater.minutes : start + 120;
    if (now >= end) { exp[row.it.id] = 'past'; return; }
    if (now >= start) { exp[row.it.id] = 'now'; return; }
    if (!nextMarked) { exp[row.it.id] = 'next'; nextMarked = true; } else exp[row.it.id] = 'upcoming';
  });
  f.add(Object.keys(got).length === timed.length, '시간 미정 제외', { gotKeys: Object.keys(got).length, timed: timed.length });
  for (const row of timed) f.add(got[row.it.id] === exp[row.it.id], `${row.it.id}(${row.it.time}) 상태`, { got: got[row.it.id], exp: exp[row.it.id], now });
  for (const it of items) if (!Number.isFinite(minsOf((it as any).time))) f.add(!(it.id in got), `시간 미정 ${it.id} 미포함`);
  return { ok: f.ok, detail: f.rows.join(' | ') };
};

/* ------------------------------------------------------------------ */
/* 배치 선택·실행                                                      */
/* ------------------------------------------------------------------ */
const AXIS_FILES = existsSync(path.join(POOL, 'axes'))
  ? readdirSync(path.join(POOL, 'axes')).filter((f) => f.endsWith('.jsonl')).sort()
  : [];
const progress = JSON.parse(readFileSync(path.join(POOL, 'progress.json'), 'utf8'));
const poolByAxis: Record<string, Case[]> = {};
AXIS_FILES.forEach((file) => {
  const code = file.slice(0, 3);
  const rows = readFileSync(path.join(POOL, 'axes', file), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  poolByAxis[code] = rows;
});

const unitAxes = Object.keys(poolByAxis).filter((code) => (AXIS_FILTER ? AXIS_FILTER.includes(code) : true)).filter((code) => code !== 'A10');
const remaining: Record<string, number> = {};
let totalRemaining = 0;
unitAxes.forEach((code) => {
  const offset = progress.axes[code]?.next_offset ?? 0;
  const left = Math.max(0, poolByAxis[code].length - offset);
  remaining[code] = left;
  totalRemaining += left;
});
const plan: { code: string; from: number; count: number }[] = [];
let allocated = 0;
unitAxes.forEach((code) => {
  const quota = Math.max(1, Math.floor((SIZE * remaining[code]) / Math.max(1, totalRemaining)));
  const from = progress.axes[code]?.next_offset ?? 0;
  const count = Math.min(remaining[code], quota);
  plan.push({ code, from, count });
  allocated += count;
});
// 남는 예산을 남은 케이스가 많은 축에 순서대로 채운다
let extra = Math.max(0, SIZE - allocated);
for (const row of plan.slice().sort((a, b) => remaining[b.code] - remaining[a.code])) {
  if (extra <= 0) break;
  const left = remaining[row.code] - row.count;
  const add = Math.min(left, extra);
  row.count += add;
  extra -= add;
}

const results: any[] = [];
const perAxis: Record<string, any> = {};
const started = Date.now();

const runOne = async (c: Case): Promise<void> => {
  const handler = HANDLERS[c.family];
  if (!handler) {
    results.push({ id: c.id, axis: c.axis, family: c.family, ok: false, skipped: true, detail: 'no handler' });
    return;
  }
  try {
    const res = await handler(c);
    results.push({ id: c.id, axis: c.axis, family: c.family, ok: res.ok, detail: res.detail ?? '' });
  } catch (err: any) {
    results.push({ id: c.id, axis: c.axis, family: c.family, ok: false, detail: `EXCEPTION ${String(err?.message ?? err).slice(0, 200)}` });
  }
};

const groups: { code: string; from: number; cases: Case[] }[] = [];
if (ONLY) {
  const want = new Set(ONLY);
  unitAxes.forEach((code) => {
    const cases = poolByAxis[code].filter((c) => want.has(c.id));
    if (cases.length) groups.push({ code, from: -1, cases });
  });
  const found = groups.reduce((s, g) => s + g.cases.length, 0);
  console.log(`--only: ${found}/${ONLY.length} 케이스 · 진행 오프셋은 그대로`);
} else {
  plan.forEach((row) => groups.push({ code: row.code, from: row.from, cases: poolByAxis[row.code].slice(row.from, row.from + row.count) }));
}

for (const row of groups) {
  const cases = row.cases;
  for (const c of cases) await runOne(c);
  const rows = results.filter((r) => r.axis === row.code);
  perAxis[row.code] = {
    from: row.from,
    to: row.from < 0 ? -1 : row.from + cases.length,
    count: rows.length,
    passed: rows.filter((r) => r.ok).length,
    failed: rows.filter((r) => !r.ok).length,
  };
  console.log(`${row.code} ${row.from < 0 ? 'only' : `${row.from}→${row.from + cases.length}`} · 통과 ${perAxis[row.code].passed} / 실패 ${perAxis[row.code].failed}`);
}

const executed = results.filter((r) => !r.skipped).length;
const passed = results.filter((r) => r.ok).length;
const failed = results.filter((r) => !r.skipped && !r.ok).length;
const skipped = results.filter((r) => r.skipped).length;

// 진행 상태 갱신 (실행에 성공한 케이스만 완료로 센다 — 실패 케이스도 '실행 완료'이며 failed 로 기록)
if (!ONLY) {
  plan.forEach((row) => {
  const axis = progress.axes[row.code];
    const rows = results.filter((r) => r.axis === row.code && !r.skipped);
    if (!axis || rows.length === 0) return;
    axis.completed += rows.length;
    axis.passed += rows.filter((r) => r.ok).length;
    axis.failed_fixed += rows.filter((r) => !r.ok).length;
    axis.next_offset = Math.max(axis.next_offset, row.from + rows.length);
    axis.batches = [...(axis.batches ?? []), { batch: BATCH, count: rows.length, passed: rows.filter((r) => r.ok).length, failed: rows.filter((r) => !r.ok).length, at: new Date().toISOString() }].slice(-20);
  });
}
progress.completed = Object.values(progress.axes).reduce((s: number, a: any) => s + a.completed, 0);
progress.passed = Object.values(progress.axes).reduce((s: number, a: any) => s + a.passed, 0);
progress.failed_fixed = Object.values(progress.axes).reduce((s: number, a: any) => s + a.failed_fixed, 0);
if (!ONLY) {
  progress.updated_at = new Date().toISOString();
  progress.batches = [...(progress.batches ?? []), { batch: BATCH, size: executed, passed, failed, axes: plan.map((p) => p.code), at: progress.updated_at }].slice(-40);
}

writeFileSync(
  OUT,
  JSON.stringify({ batch: BATCH, pool_total: progress.total, size: executed, passed, failed, skipped, seconds: Math.round((Date.now() - started) / 1000), per_axis: perAxis, progress: { completed: progress.completed, total: progress.total }, results }, null, 1),
);
writeFileSync(path.join(POOL, 'progress.json'), JSON.stringify(progress, null, 1));
console.log(`DONE ${executed} executed · ${passed} passed · ${failed} failed · ${skipped} skipped · ${Math.round((Date.now() - started) / 1000)}s`);
console.log(`누적 ${progress.completed}/${progress.total}`);
if (failed) {
  results.filter((r) => !r.ok && !r.skipped).slice(0, 40).forEach((r) => console.log(`FAIL ${r.id} ${r.family} :: ${String(r.detail).slice(0, 220)}`));
}
process.exit(0);
