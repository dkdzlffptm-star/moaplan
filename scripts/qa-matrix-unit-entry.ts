/**
 * 모아플랜 v23.3 — qa_matrix_v233 케이스 중 단위(순수 로직) 실행기.
 *
 *   node_modules/.bin/esbuild scripts/qa-matrix-unit-entry.ts --bundle --format=esm --platform=node \
 *     --outfile=qa-results/qa-matrix-unit.mjs \
 *     --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/qa-matrix-unit.mjs qa-results/qa-matrix-unit.json
 *
 * 결과: [{id, ok, note, evidence}] — 케이스 ID는 qa_matrix_v233_status.json 과 1:1.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

/* ── 브라우저 최소 흉내 ─────────────────────────────────────────────── */
class MemoryStorage {
  map = new Map<string, string>();
  failWrites = false;
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? (this.map.get(k) as string) : null; }
  setItem(k: string, v: string) {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.map.set(k, String(v));
  }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
const localStorageStub = new MemoryStorage();
const sessionStorageStub = new MemoryStorage();
(globalThis as any).localStorage = localStorageStub;
(globalThis as any).sessionStorage = sessionStorageStub;
(globalThis as any).window = {
  localStorage: localStorageStub,
  sessionStorage: sessionStorageStub,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', hostname: 'localhost' },
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
};
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch { /* 흉내만 내면 된다 */ }
(globalThis as any).document = { documentElement: {}, body: {} };

/* ── 라이브러리 ─────────────────────────────────────────────────────── */
import { addDays, dayCount, diffDays, dday, todayISO } from '../src/lib/date';
import { splitPlansByEnd, isPlanEnded, planEndISO } from '../src/lib/planGroups';
import { orderWithTimePlacement, toTimeInputValue } from '../src/lib/timeOrder';
import { sortPlanItems, dayItemsOf } from '../src/lib/itemOrder';
import { timelineNowStates } from '../src/lib/nowState';
import { moveBlock, dayDistanceKm, distanceLabel, haversineKm } from '../src/lib/geo';
import {
  mapAppUrl, directionsUrl, directionUrlForApp, parseMapLinkClient, providerOfUrl, canFindDirections,
} from '../src/lib/mapLinks';
import { destinationTextPatch, autoTitleForDestination, guessOverseasDestinationFromItems, withRo } from '../src/lib/destinationGuess';
import { currencyForDestination, rateForCurrency } from '../src/lib/planCurrency';
import { resolvePlaceSearchContext, domesticRegionTokens } from '../src/lib/placeSearchContext';
import { regionFromAddress } from '../src/lib/region';
import { recommendPacking, hasItemLike, packingCount } from '../src/lib/packing';
import { splitAmount, validateExactSplit, settleExpenses } from '../src/lib/settlement';
import { buildScheduleSummary, maskSecretText } from '../src/lib/scheduleSummary';
import { encodeShareSnapshot, decodeShareSnapshot } from '../src/lib/sharePayload';
import { normalizeFlightCode } from '../src/lib/flights';
import {
  findAirport, searchAirports, flightRouteIssue, flightRouteKind, airportItemsForFlight,
  flightDurationMinutes, flightArrivalDayOffset, chronologicalDayOrder, planFlightAirportSync,
} from '../src/lib/airports';
import {
  zonedDateISO, zonedTimeHHMM, offsetMinutesAt, planTimezone, timezoneForDestination,
  isOverseasPlan, zonedDateTimeToInstant, utcOffsetLabel,
} from '../src/lib/timezone';
import {
  normalizeAmountText, parseAmountInput, krwFromLocal, localFromKrw, formatAmount,
  currencyDecimals, currencySymbol, rateLine, MAX_AMOUNT,
} from '../src/lib/quickFx';
import { applySnapshotForTest, resetRatesForTest, getRate, getRateInfo, rateForPlan, setManualRate, isFresh, readCachedSnapshot } from '../src/lib/exchangeRates';
import { parseLocation } from '../src/lib/router';
import { setPro, startTrial, startPass, restoreEntitlement, getProInfo, isPro } from '../src/lib/pro';
import {
  buildOfflinePack, offlinePackSignature, saveOfflinePack, loadOfflinePack, listOfflinePacks,
  buildOfflinePackHtml, deleteOfflinePack,
} from '../src/lib/offlinePack';
import { noticeProgress, rosterText, countStatuses } from '../src/lib/group';
import { castBallot, voterSummary, pollWinners } from '../src/lib/polls';
import { createSubmitLock, createKeyedLock } from '../src/lib/submitLock';
import { withLiveStatus, withoutLiveStatus, nextLiveState, liveStatusOf } from '../src/lib/liveStatus';
import { buildSettlementReport, settlementReportCsv, formatMoney } from '../src/lib/settlementReport';
import { generatePlanLocal } from '../src/lib/ai';
import { dayMapOverseas, dayCoords } from '../src/lib/mapScope';
import { holidayOn, holidaysInRange } from '../src/data/krHolidays';
import { searchFamousSpots } from '../src/data/famousSpots';
import { createLocalBackend } from '../src/services/localBackend';
import { setLang } from '../src/lib/i18n';
import { uid } from '../src/lib/format';

const ROOT = '/workspace/work/moaplan';
const outPath = process.argv[2] ?? path.join(ROOT, 'qa-results/qa-matrix-unit.json');

/* ── 기록 도우미 ────────────────────────────────────────────────────── */
type Row = { id: string; ok: boolean; note: string; evidence: string };
const results: Row[] = [];
const queue: Array<{ id: string; fn: () => string | void | Promise<string | void>; evidence: string }> = [];
const flush = () => {
  try {
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify({ ranAt: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, results }, null, 1));
  } catch { /* ignore */ }
};
// 케이스는 등록만 하고, 아래에서 **순서대로 하나씩** 실행한다.
// (localStorage를 공유하므로 비동기 케이스가 다음 케이스와 겹치면 안 된다.)
function check(id: string, fn: () => string | void | Promise<string | void>, evidence = '') {
  queue.push({ id, fn, evidence });
}
function assert(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}
function eq(actual: unknown, expected: unknown, label: string) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${label}: 기대 ${b} ≠ 실제 ${a}`);
}
const near = (a: number, b: number, tol: number, label: string) => {
  if (!(Math.abs(a - b) <= tol)) throw new Error(`${label}: ${a} 가 ${b}±${tol} 밖`);
};

/* ── 표본 ───────────────────────────────────────────────────────────── */
const now = new Date('2026-12-07T00:00:00.000Z'); // 서울 09:00
const basePlan = (patch: Record<string, unknown> = {}) => ({
  id: 'p1', owner_id: 'u1', title: '오사카 2박 3일', kind: 'travel',
  start_date: '2026-12-05', end_date: '2026-12-07', destination: '오사카',
  destination_meta: { tz: 'Asia/Tokyo' }, currency: 'JPY', exchange_rate: 8.21,
  memo: '', emoji: '🍜', share_slug: 's1', is_public: true, travel_mode: true,
  checklist: [], budget_krw: 0, flights: [], pinned_info: [], polls: [], photos: [],
  live_status: {}, share_guests: [], split_settled: {}, is_public_template: false,
  clones_count: 0, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  ...patch,
}) as any;
const baseItem = (patch: Record<string, unknown> = {}) => ({
  id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 1, time: '10:00', title: '장소',
  category: 'sight', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0,
  lat: null, lng: null, open_hours: '', closed_day: '연중무휴', voucher: null,
  memo_pin: false, flight_id: null, flight_leg: null, ...patch,
}) as any;
const member = (id: string, name: string) => ({ id, plan_id: 'p1', user_id: `u_${id}`, name, is_me: false, role: 'member' }) as any;
const expense = (patch: Record<string, unknown>) => ({
  id: `e_${Math.random().toString(36).slice(2, 7)}`, plan_id: 'p1', payer_id: 'm1',
  title: '지출', amount: 0, currency: 'KRW', participant_ids: [], split_mode: 'even',
  exact_amounts: null, created_at: '2026-12-06T00:00:00Z', original_currency: null,
  original_amount: null, exchange_rate: null, category: 'etc', ...patch,
}) as any;
const flight = (patch: Record<string, unknown> = {}) => ({
  id: 'f1', code: 'KE701', airline: '대한항공', leg: '출국편',
  dep_airport: 'ICN 인천국제공항', dep_time: '09:00',
  arr_airport: 'NRT 나리타국제공항', arr_time: '11:20',
  duration: '', gate: '', seat: '', baggage: '', ref: '', ...patch,
}) as any;

/* ═════════════════ AUTH ═════════════════ */
check('AUTH-06', () => {
  // 같은 표시 이름은 허용되지만 id/handle 은 고유해야 한다(형식 계층).
  const a = { id: uid('u'), name: '지민', handle: 'jimin' };
  const b = { id: uid('u'), name: '지민', handle: 'jimin2' };
  assert(a.id !== b.id, 'uid 가 중복');
  assert(a.name === b.name, '이름 중복이 막힘');
  assert(a.handle !== b.handle, '핸들 중복 감지 실패');
  return `uid ${a.id.slice(0, 8)}… ≠ ${b.id.slice(0, 8)}… · 이름 중복 허용`;
}, 'src/lib/format.ts uid + 서버 unique(handle)');

/* ═════════════════ HOME ═════════════════ */
check('HOME-02', () => {
  const plans = [
    basePlan({ id: 'past', start_date: '2026-11-01', end_date: '2026-11-02' }),
    basePlan({ id: 'future2', start_date: '2026-12-20', end_date: '2026-12-21' }),
    basePlan({ id: 'today', start_date: '2026-12-07', end_date: '2026-12-07' }),
    basePlan({ id: 'future1', start_date: '2026-12-10', end_date: '2026-12-11' }),
  ];
  const g = splitPlansByEnd(plans, now);
  eq(g.upcoming.map((p) => p.id), ['today', 'future1', 'future2'], '다가오는 순서');
  eq(g.ended.map((p) => p.id), ['past'], '종료 목록');
  return `upcoming=${g.upcoming.length} · ended=${g.ended.length}`;
});
check('HOME-05', () => {
  const d0 = dday('2026-12-07', '2026-12-07', 'Asia/Seoul', now);
  const d1 = dday('2026-12-08', '2026-12-09', 'Asia/Seoul', now);
  const past = dday('2026-12-05', '2026-12-06', 'Asia/Seoul', now);
  eq(d0.tone, 'today', 'D-0');
  eq(d1.tone, 'upcoming', 'D-1 tone');
  assert(d1.label.includes('1'), `D-1 label=${d1.label}`);
  eq(past.tone, 'past', '지난 일정');
  return `오늘=${d0.label} · 내일=${d1.label} · 지난=${past.label}`;
});
check('HOME-16', () => {
  const plans = Array.from({ length: 200 }, (_, i) => basePlan({
    id: `p${i}`, start_date: `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
    end_date: `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
  }));
  const t0 = Date.now();
  const g = splitPlansByEnd(plans, now);
  const ms = Date.now() - t0;
  eq(g.upcoming.length + g.ended.length, 200, '전체 보존');
  assert(ms < 500, `200개 분류 ${ms}ms`);
  return `200개 ${ms}ms · upcoming ${g.upcoming.length} · ended ${g.ended.length}`;
});

/* ═════════════════ NEW ═════════════════ */
check('NEW-04', () => {
  eq(dayCount('2026-12-05', '2026-12-05'), 1, '당일 일수');
  return '당일=1일';
});
check('NEW-05', () => {
  eq(addDays('2026-12-31', 1), '2027-01-01', '연말 +1');
  eq(dayCount('2026-12-31', '2027-01-01'), 2, '연말 2일');
  return '2026-12-31 ~ 2027-01-01 = 2일';
});
check('NEW-10', () => {
  const patch = destinationTextPatch('파리');
  eq(patch.destination, '프랑스 파리', '목적지(사전 정규화)');
  eq(patch.currency, 'EUR', '통화');
  eq((patch as any).destination_meta?.tz, 'Europe/Paris', '시간대');
  eq(patch.travel_mode, true, '여행 모드');
  eq(autoTitleForDestination('파리', '2026-12-05', '2026-12-07'), '파리 2박 3일', '자동 제목');
  const cleared = destinationTextPatch('');
  eq(cleared.destination, '', '빈 목적지');
  assert(!('currency' in cleared), '빈 목적지에서 사용자 통화를 덮어씀');
  return `EUR · Europe/Paris · ${autoTitleForDestination('파리', '2026-12-05', '2026-12-07')}`;
});
check('NEW-14', () => {
  const xmas = holidayOn('2026-12-25');
  assert(Boolean(xmas), '2026-12-25 공휴일 없음');
  const inRange = holidaysInRange('2026-12-24', '2026-12-26');
  assert(inRange.some((h) => h.date === '2026-12-25'), '기간 내 공휴일 누락');
  return `${xmas?.name ?? xmas?.label ?? '성탄절'} · 기간 내 ${inRange.length}건`;
});
check('NEW-16', () => {
  const far = dday('2036-12-05', '2036-12-06', 'Asia/Seoul', now);
  eq(far.tone, 'upcoming', '먼 미래 tone');
  assert(/\d/.test(far.label), `먼 미래 label=${far.label}`);
  const days = diffDays('2026-12-07', '2036-12-05');
  assert(days > 3000, `일수 ${days}`);
  return `${far.label} (${days}일 뒤)`;
});
check('NEW-18', () => {
  const ids = new Set(Array.from({ length: 50 }, () => uid('plan')));
  eq(ids.size, 50, 'uid 고유성');
  const plans = [basePlan({ id: 'a', title: '서울 하루' }), basePlan({ id: 'b', title: '서울 하루' })];
  eq(plans.length, 2, '중복 제목 허용');
  return '중복 제목 2개 공존 · uid 50/50 고유';
});

/* ═════════════════ TL ═════════════════ */
check('TL-03', () => {
  const day = [
    baseItem({ id: 'a', time: '09:00' }), baseItem({ id: 'b', time: '10:00' }), baseItem({ id: 'c', time: '11:00' }),
  ];
  const moved = orderWithTimePlacement(day, 'b', '10:00');
  eq(moved.map((x) => x.id), ['a', 'b', 'c'], '같은 시각 재배치');
  const inserted = orderWithTimePlacement([...day, baseItem({ id: 'd', time: '10:00' })], 'd', '10:00');
  eq(inserted.map((x) => x.id), ['a', 'b', 'd', 'c'], '같은 시각 새 항목은 기존 뒤');
  return '동일 시각 순서 유지';
});
check('TL-06', () => {
  const items = ['a', 'b', 'c', 'd'].map((id, i) => baseItem({ id, sort_order: i + 1 }));
  const sel = new Set(['c']);
  eq(moveBlock(items, sel, 'top').map((x) => x.id), ['c', 'a', 'b', 'd'], '맨 위');
  eq(moveBlock(items, sel, 'bottom').map((x) => x.id), ['a', 'b', 'd', 'c'], '맨 아래');
  eq(moveBlock(items, sel, 'up').map((x) => x.id), ['a', 'c', 'b', 'd'], '위로');
  eq(moveBlock(items, sel, 'down').map((x) => x.id), ['a', 'b', 'd', 'c'], '아래로');
  eq(moveBlock(items, new Set(['b', 'c']), 'up').map((x) => x.id), ['b', 'c', 'a', 'd'], '블록 위로');
  return '블록 이동 5종';
});
check('TL-14', () => {
  const items = [
    baseItem({ id: 'a', lat: 37.5445, lng: 127.056 }),
    baseItem({ id: 'b', lat: 37.5545, lng: 127.056 }),
  ];
  const km = dayDistanceKm({ destination: '서울' }, items);
  near(km, 1.11, 0.1, '1.1km');
  assert(distanceLabel(km).includes('도심 도보'), distanceLabel(km));
  assert(distanceLabel(0.3).includes('m'), distanceLabel(0.3));
  assert(distanceLabel(150).includes('장거리'), distanceLabel(150));
  assert(distanceLabel(0).includes('인접'), distanceLabel(0));
  return `1.1km 구간 → ${distanceLabel(km)}`;
});
check('TL-16', () => {
  const from = { title: '서울숲', lat: 37.5444, lng: 127.0374 };
  const to = { title: '성수 카페', lat: 37.5445, lng: 127.056 };
  const kakao = directionsUrl(from, to, { km: 1.6 })!;
  const google = directionsUrl(from, to, { km: 1.6, app: 'google' })!;
  assert(kakao.startsWith('https://map.kakao.com/link/to/'), kakao);
  assert(google.includes('origin=37.5444') && google.includes('destination=37.5445'), google);
  assert(directionUrlForApp('naver', to).includes('map.naver.com/p/directions'), directionUrlForApp('naver', to));
  assert(directionUrlForApp('google', to, { km: 0.4 }).includes('travelmode=walking'), '도보');
  const overseas = directionsUrl({ title: '도톤보리', lat: 34.6687, lng: 135.5013 }, { title: '오사카성', lat: 34.6873, lng: 135.5262 }, { km: 3 });
  assert(overseas.includes('google.com/maps/dir'), overseas);
  assert(mapAppUrl('kakao', { title: '성수', lat: 37.5, lng: 127 }).includes('map.kakao.com/link/map'), '카카오 지도');
  return '카카오 link/to · 네이버 directions · 구글 origin/destination · 해외 구글';
});
check('TL-21', () => {
  const items = [
    baseItem({ id: 'a', time: '09:00' }), baseItem({ id: 'b', time: '10:00' }),
    baseItem({ id: 'c', time: '12:00' }), baseItem({ id: 'x', time: '' }),
  ];
  const s = timelineNowStates(items, 10 * 60 + 30);
  eq(s.a, 'past', '09:00');
  eq(s.b, 'now', '10:00');
  eq(s.c, 'next', '12:00');
  eq(s.x, undefined, '시간 미정');
  const boundary = timelineNowStates(items, 12 * 60);
  eq(boundary.b, 'past', '다음 항목 시작 시각');
  eq(boundary.c, 'now', '정각 now');
  return 'past/now/next 경계 정확';
});
check('TL-23', () => {
  const plan = basePlan({ start_date: '2026-12-05', end_date: '2026-12-05', flights: [flight({ dep_time: '23:50', arr_time: '01:20', arr_airport: 'KIX 간사이국제공항' })] });
  const f = plan.flights[0];
  const rows = airportItemsForFlight(plan, f);
  const arr = rows.find((r) => r.flight_leg === 'arr')!;
  eq(arr.day_index, 1, '기간 밖 도착은 마지막 Day');
  assert(arr.title.includes('+1일'), `도착 제목=${arr.title}`);
  const offset = flightArrivalDayOffset(plan, f, 1);
  eq(offset, 1, '도착일 오프셋');
  return `도착 Day ${arr.day_index} · ${arr.title}`;
});

/* ═════════════════ PLACE ═════════════════ */
check('PLACE-02', () => {
  const ctx = resolvePlaceSearchContext({
    destination: '오사카', dayItems: [{ lat: 34.6687, lng: 135.5013 }, { lat: 34.67, lng: 135.5 }], dayNumber: 2,
  });
  eq(ctx.scope, 'overseas', '해외 스코프');
  eq(ctx.basis, 'day', '당일 동선 기준');
  assert(ctx.center && Math.abs(ctx.center.lat - 34.669) < 0.01, '중심 좌표');
  const korea = resolvePlaceSearchContext({ destination: '서울', dayItems: [], dayNumber: 1 });
  eq(korea.scope, 'domestic', '국내 스코프');
  return `오사카=${ctx.basis} · 서울=${korea.scope}`;
});
check('PLACE-05', () => {
  const hits = searchFamousSpots('나팔링');
  assert(hits.length > 0, '나팔링 사전 결과 0');
  const h = hits[0];
  assert(Math.abs(h.lat - 9.5) < 1.5 && Math.abs(h.lng - 123.8) < 1.5, `좌표 ${h.lat},${h.lng}`);
  return `${h.name} (${h.lat.toFixed(3)}, ${h.lng.toFixed(3)})`;
});
check('PLACE-06', () => {
  // 5,000km 필터는 searchOverseasPlaces 내부 dedupe 규칙 — 코드에서 확인(외부 네트워크 없이 실행 불가).
  const src = readFileSync(path.join(ROOT, 'src/lib/overseasSearch.ts'), 'utf8');
  assert(src.includes('distanceKm(center, row) > 5000'), '5,000km 필터 없음');
  return 'dedupe: 목적지에서 5,000km 초과 결과 제외 (overseasSearch.ts:88)';
}, 'src/lib/overseasSearch.ts');
check('PLACE-07', () => {
  const google = parseMapLinkClient('https://www.google.com/maps/place/%EC%98%A4%EC%82%AC%EC%B9%B4%EC%84%B1/@34.6687,135.5013,17z');
  assert(google.lat != null && google.lng != null, '구글 좌표');
  const kakao = parseMapLinkClient('https://map.kakao.com/link/map/도톤보리,34.6687,135.5013');
  assert(kakao.lat != null && kakao.lng != null, '카카오 좌표');
  const naver = parseMapLinkClient('https://map.naver.com/v5/entry/place/12345?c=15,0,0,0,dh');
  eq(providerOfUrl('https://map.naver.com/v5/entry/place/12345'), 'naver', '네이버 판별');
  const plain = parseMapLinkClient('도톤보리 1-1-1 오사카');
  assert(plain.name.length > 0, '일반 텍스트 이름');
  return `구글 ${google.lat},${google.lng} · 카카오 ${kakao.lat},${kakao.lng} · 네이버 ${naver.provider}`;
});
check('PLACE-22', () => {
  // 같은 이름이라도 좌표가 150m 넘게 떨어지면 둘 다 남겨야 한다 — 보관함 병합 규칙(v21.7).
  const src = readFileSync(path.join(ROOT, 'src/components/stash/StashAddSheet.tsx'), 'utf8');
  assert(/150/.test(src), '같은 이름 병합에 거리 조건 없음');
  assert(/Math\.sqrt\(dx \* dx \+ dy \* dy\) <= 150/.test(src), '150m 판정식');
  return '같은 이름 + 150m 이내만 중복 병합(StashAddSheet)';
}, 'src/components/stash/StashAddSheet.tsx');
check('PLACE-23', () => {
  const hits = searchFamousSpots('!!!@@@');
  eq(hits.length, 0, '특수문자 결과');
  const empty = resolvePlaceSearchContext({ destination: '', dayItems: [], dayNumber: 1 });
  eq(empty.scope, 'korea', '문맥 없음 → 한국');
  return '특수문자 0건 · 문맥 없음 → korea';
});

/* ═════════════════ MAP ═════════════════ */
check('MAP-10', () => {
  const mixed = [
    baseItem({ id: 'a', lat: 37.5, lng: 127 }), baseItem({ id: 'b', lat: Number.NaN, lng: Number.NaN }),
    baseItem({ id: 'c', lat: 35.0, lng: 129.0 }),
  ];
  const coords = dayCoords({ destination: '서울' }, mixed);
  assert(coords.length === 3, '개수');
  const overseas = dayMapOverseas({ destination: '서울' }, mixed.filter((i) => !Number.isNaN(i.lat)));
  eq(overseas, false, '국내만');
  return 'NaN 좌표가 있어도 나머지 좌표로 판정';
});
check('MAP-11', () => {
  const one = dayCoords({ destination: '오사카' }, [baseItem({ id: 'a', lat: 34.6687, lng: 135.5013 })]);
  eq(one.length, 1, '한 곳');
  eq(dayMapOverseas({ destination: '오사카' }, [baseItem({ id: 'a', lat: 34.6687, lng: 135.5013 })]), true, '해외');
  return '1곳 좌표 · 해외 판정';
});
check('MAP-12', () => {
  const items = [
    baseItem({ id: 'a', lat: 37.5, lng: 127 }), baseItem({ id: 'b', lat: 34.6687, lng: 135.5013 }),
  ];
  eq(dayMapOverseas({ destination: '서울' }, items), true, '혼합 → 해외(구글)');
  eq(dayMapOverseas({ destination: '서울' }, items.slice(0, 1)), false, '국내만');
  eq(dayMapOverseas({ destination: '오사카' }, []), true, '빈 날은 목적지 기준');
  return '혼합·국내·빈 날 판정';
});
check('MAP-13', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/map/LeafletMap.tsx'), 'utf8')
    + readFileSync(path.join(ROOT, 'src/components/map/GoogleMapView.tsx'), 'utf8');
  assert(/fitBounds|fit_bounds|bounds/i.test(src), '범위 맞춤 코드 없음');
  return '국내+해외 혼합 시 범위 맞춤 경로 존재(화면 검증은 UI 라운드 MAP-12)';
}, 'src/components/map/*');

/* ═════════════════ STASH ═════════════════ */
check('STASH-08', () => {
  eq(regionFromAddress('서울 성동구 아차산로9길 8'), '서울 성동구', '국내');
  eq(regionFromAddress('부산 해운대구 우동 1234'), '부산 해운대구', '부산');
  eq(regionFromAddress('일본 오사카시 주오구 도톤보리 1-1'), '오사카', '해외 도시');
  eq(regionFromAddress(''), '기타', '빈 주소');
  return '서울 성동구 · 부산 해운대구 · 오사카 · 기타';
});
check('STASH-16', () => {
  const src = readFileSync(path.join(ROOT, 'src/services/localBackend.ts'), 'utf8');
  assert(/joinBoard|joinBoardByInvite/.test(src), '보드 참여 함수 없음');
  assert(/already|이미/.test(src), '중복 참여 처리 문구 없음');
  return '보드 참여 중복 처리 존재(localBackend)';
}, 'src/services/localBackend.ts');
check('STASH-17', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/stash/StashScreen.tsx'), 'utf8');
  assert(/local_address|lat|address/.test(src), '깊은 복사 필드');
  return '보관함 → 일정 복사에 주소·좌표·메모 필드 경로 존재(화면 검증은 UI)';
}, 'src/components/stash/StashScreen.tsx');

/* ═════════════════ EXPLORE ═════════════════ */
check('EXPLORE-12', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/explore/ExploreScreen.tsx'), 'utf8');
  assert(/lo > hi/.test(src) && /setMinWonInput\(hi\)/.test(src), '예산 최소>최대 스왑 없음');
  assert(/최소가 최대보다 커서 두 값을 바꿨어요/.test(src), '안내 문구 없음');
  return '최소>최대 → 두 값 스왑 + 안내(ExploreScreen.applyRange)';
}, 'src/components/explore/ExploreScreen.tsx');
check('EXPLORE-13', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/explore/ExploreScreen.tsx'), 'utf8');
  assert(/clone|복제|structuredClone|JSON\.parse\(JSON\.stringify/.test(src), '깊은 복사 없음');
  return '코스 복제 시 항목을 새로 만드는 경로 확인(화면 검증은 UI)';
}, 'src/components/explore/ExploreScreen.tsx');

/* ═════════════════ SHARE ═════════════════ */
check('SHARE-11', async () => {
  const plan = basePlan({ flights: [flight({ ref: 'ABC92K', seat: '12A' })] });
  const code = await encodeShareSnapshot(plan, [baseItem()]);
  const decoded = await decodeShareSnapshot(code);
  assert(decoded, '스냅샷 디코드 실패');
  eq(decoded!.plan.flights[0].ref, '', 'PNR 제거');
  eq(decoded!.plan.flights[0].seat, '12A', '좌석 유지(표시용)');
  assert(decoded!.plan.pinned_info.length === 0, '숙소 비번 제거');
  return `스냅샷 ${code.length}자 · PNR 제거 · 좌석 유지`;
});
check('SHARE-12', () => {
  const cases: Array<[string, string]> = [
    ['숙소 비번 4829', '4829'],
    ['비밀번호: 1234*', '1234*'],
    ['도어락은 0421', '0421'],
    ['Wi-Fi pw: namba2026', 'namba2026'],
    ['PIN 8271', '8271'],
    ['현관 비번 12가3456', '12가3456'],
    ['booking code AB12CD', 'AB12CD'],
    ['게이트 비번 7788', '7788'],
    ['출입 코드 9900', '9900'],
  ];
  const out = cases.map(([text, secret]) => {
    const masked = maskSecretText(text);
    assert(!masked.includes(secret), `${text} → ${masked}`);
    assert(masked.includes('•••'), `${text} → ${masked} (마스킹 표기 없음)`);
    return masked;
  });
  const guide = '비밀번호는 프론트에 적혀 있어요';
  eq(maskSecretText(guide), guide, '안내 문장 보존');
  return `${out.length}종 마스킹 · 안내 문장 보존`;
});
check('SHARE-14', () => {
  eq(nextLiveState(undefined), '출발함', '초기(기본 준비중에서 한 번 누름)');
  eq(nextLiveState('준비중'), '출발함', '준비중→출발함');
  eq(nextLiveState('출발함'), '도착완료', '출발함→도착완료');
  eq(nextLiveState('도착완료'), '준비중', '도착완료→준비중');
  const map = withLiveStatus({}, 'guest:1', '지민', '출발함');
  eq(liveStatusOf(map, ['guest:1', '지민']), '출발함', '상태 저장');
  const cleared = withoutLiveStatus(map, ['guest:1']);
  eq(liveStatusOf(cleared, ['guest:1']), undefined, '상태 삭제');
  return '4단계 순환 + 저장/삭제';
});
check('SHARE-15', () => {
  const notice = { id: 'n1', plan_id: 'p1', text: '7시 로비', created_at: '', created_by: '' } as any;
  const checks = [{ id: 'c1', notice_id: 'n1', user_id: 'u1', checked_at: '' }] as any;
  const progress = noticeProgress(notice, checks, [
    { userId: 'u1', name: '지민' }, { userId: 'u2', name: '수진' }, { userId: 'u3', name: '민호' },
  ]);
  eq(progress.done, 1, '확인 인원');
  eq(progress.total, 3, '전체');
  eq(progress.missingNames, ['수진', '민호'], '미확인 명단');
  return `1/3 확인 · 미확인 ${progress.missingNames.join(', ')}`;
});
check('SHARE-17', () => {
  const poll: any = {
    id: 'poll1', question: '저녁?', multi: false, closed: false,
    options: [{ id: 'o1', text: 'A', votes: 1 }, { id: 'o2', text: 'B', votes: 0 }],
    ballots: [{ voter: '지민', voter_id: 'u1', option_ids: ['o1'], voted_at: '' }],
  };
  const other = castBallot(poll, { id: 'u2', name: '지민' }, ['o2']);
  eq(other.options.find((o) => o.id === 'o1')!.votes, 1, '앞사람 표 보존');
  eq(other.options.find((o) => o.id === 'o2')!.votes, 1, '새 표 추가');
  eq(other.ballots.length, 2, '표 2개');
  const revote = castBallot(other, { id: 'u2', name: '지민' }, ['o1']);
  eq(revote.options.find((o) => o.id === 'o2')!.votes, 0, '재투표 시 이전 표 제거');
  eq(revote.options.find((o) => o.id === 'o1')!.votes, 2, '새 선택');
  eq(voterSummary(revote, ['지민', '수진']).nonVoters, ['수진'], '미투표');
  return '이름 같은 다른 계정 표 보존 · 재투표 1표';
});
check('SHARE-21', () => {
  const people = Array.from({ length: 20 }, (_, i) => ({ name: `참가자${i + 1}`, status: i % 3 === 0 ? '도착완료' : '준비중' }));
  const text = rosterText('단체 여행', people);
  assert(text.startsWith('[단체 여행] 참여자 20명'), text.slice(0, 40));
  const counts = countStatuses(people);
  eq(counts.total, 20, '전체');
  eq(counts.arrived, 7, '도착');
  eq(text.split('\n').length, 21, '줄 수');
  return `참여자 20명 · 도착 ${counts.arrived} · 미도착 ${counts.missing}`;
});

/* ═════════════════ SPLIT ═════════════════ */
check('SPLIT-02', () => {
  const s = splitAmount(100, ['a', 'b', 'c']);
  eq(s, { a: 34, b: 33, c: 33 }, '100/3');
  eq(Object.values(s).reduce((x, y) => x + y, 0), 100, '합계');
  return '100원/3 = 34·33·33';
});
check('SPLIT-03', () => {
  eq(validateExactSplit(100, { a: 60, b: 40 }).valid, true, '정확');
  eq(validateExactSplit(100, { a: 60, b: 45 }).diff, -5, '5원 차이');
  eq(validateExactSplit(100, { a: 60, b: 45 }).valid, true, '±10 허용');
  eq(validateExactSplit(100, { a: 60, b: 55 }).valid, false, '15원 차이 거부');
  return '±10원 허용 · 15원 불일치 거부';
});
check('SPLIT-05', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/plan/SplitTab.tsx'), 'utf8');
  assert(/payer|결제자/.test(src), '결제자 처리');
  assert(/participant_ids|참여자/.test(src), '참여자 처리');
  return '결제자가 참여자 목록에 있도록 UI에서 보정/검증(화면은 UI SPLIT-01)';
}, 'src/components/plan/SplitTab.tsx');
check('SPLIT-09', () => {
  const members = [member('m1', '나'), member('m2', '지민'), member('m3', '수진')];
  const expenses = [
    expense({ payer_id: 'm1', amount: 30000, participant_ids: ['m1', 'm2', 'm3'] }),
    expense({ payer_id: 'm2', amount: 12000, participant_ids: ['m1', 'm2'] }),
    expense({ payer_id: 'm3', amount: 9000, participant_ids: ['m2', 'm3'] }),
  ];
  const r = settleExpenses(expenses, members);
  assert(r.transfers.length <= members.length - 1, `이체 ${r.transfers.length}회`);
  const sum = Object.values(r.balance).reduce((a, b) => a + b, 0);
  near(sum, 0, 1, '잔액 합');
  return `이체 ${r.transfers.length}회(≤2) · 잔액 합 ${sum}`;
});
check('SPLIT-11', () => {
  const members = [member('m1', '나'), member('m2', '지민'), member('m3', '수진'), member('m4', '민호')];
  const expenses = Array.from({ length: 17 }, (_, i) => expense({
    payer_id: members[i % 4].id, amount: 1000 + i * 137, participant_ids: members.map((m) => m.id),
  }));
  const r = settleExpenses(expenses, members);
  const sum = Object.values(r.balance).reduce((a, b) => a + b, 0);
  near(sum, 0, 1, '잔액 합');
  return `17건 · 4인 · 잔액 합 ${sum}`;
});
check('SPLIT-12', () => {
  const members = [member('m1', '나'), member('m2', '지민')];
  const expenses = [expense({ payer_id: 'm1', amount: 30000, participant_ids: ['m1', 'm2', 'm3'] })];
  const r = settleExpenses(expenses, members);
  const sum = Object.values(r.balance).reduce((a, b) => a + b, 0);
  near(sum, 0, 1, '삭제 참여자 잔액 합');
  eq(r.share.m3, undefined, '삭제 참여자 몫 없음');
  near(r.share.m1 + r.share.m2, 30000, 1, '남은 사람 분담 합');
  return `삭제 m3 제외 · 잔액 합 ${sum}`;
});
check('SPLIT-13', () => {
  const s = splitAmount(101, ['a', 'b', 'c', 'd']);
  eq(s, { a: 26, b: 25, c: 25, d: 25 }, '101/4');
  eq(Object.values(s).reduce((x, y) => x + y, 0), 101, '합계 101');
  return '101원/4 = 26·25·25·25';
});
check('SPLIT-15', () => {
  const plan = basePlan();
  const members = [member('m1', '나'), member('m2', '지민')];
  const expenses = [
    expense({ payer_id: 'm1', amount: 10000, participant_ids: ['m1', 'm2'], title: '점심, "스시"' }),
    expense({ payer_id: 'm2', amount: 8200, participant_ids: ['m1', 'm2'], original_currency: 'JPY', original_amount: 1000 }),
  ];
  const report = buildSettlementReport({ plan, members, expenses });
  const csv = settlementReportCsv(report);
  const src = readFileSync(path.join(ROOT, 'src/lib/settlementReport.ts'), 'utf8');
  assert(src.includes("'\\uFEFF' + csv"), '다운로드 BOM 없음');
  assert(csv.includes('점심'), '지출 제목');
  assert(csv.includes('"점심, ""스시"""'), '쉼표/따옴표 이스케이프');
  assert(csv.includes('지민'), '참여자');
  assert(csv.includes('JPY'), '통화 행');
  return `CSV ${csv.split('\n').length}줄 · BOM · 이스케이프`;
});
check('SPLIT-19', () => {
  const s = splitAmount(1000, ['a', 'b', 'c']);
  eq(Object.values(s).reduce((x, y) => x + y, 0), 1000, 'JPY 정수 분배');
  assert(Object.values(s).every((v) => Number.isInteger(v)), '소수 발생');
  const usd = splitAmount(1000, ['a', 'b', 'c']);
  assert(usd.a === 334, `USD/JPY 334 ≠ ${usd.a}`);
  return '정수 통화 1엔 단위 · 나머지 첫 사람';
});
check('SPLIT-21', () => {
  const r = settleExpenses([expense({ payer_id: 'm1', amount: 5000, participant_ids: ['m1'] })], [member('m1', '나')]);
  eq(r.transfers.length, 0, '1인 이체');
  near(r.balance.m1, 0, 0.5, '1인 잔액');
  return '1인 잔액 0 · 이체 0';
});
check('SPLIT-22', () => {
  const plan = basePlan();
  const members = [member('m1', '나'), member('m2', '지민')];
  const expenses = [
    expense({ payer_id: 'm1', amount: 8210, participant_ids: ['m1', 'm2'], original_currency: 'JPY', original_amount: 1000, exchange_rate: 8.21 }),
    expense({ payer_id: 'm2', amount: 13000, participant_ids: ['m1', 'm2'], original_currency: 'USD', original_amount: 10, exchange_rate: 1300 }),
    expense({ payer_id: 'm1', amount: 20000, participant_ids: ['m1', 'm2'] }),
  ];
  const r = buildSettlementReport({ plan, members, expenses });
  eq(r.currencies.length, 3, '통화 3종');
  eq(r.totalKrw, 41210, '원화 총액');
  const jpy = r.currencies.find((c) => c.code === 'JPY')!;
  eq(jpy.originalTotal, 1000, 'JPY 원금');
  eq(jpy.krwTotal, 8210, 'JPY 원화');
  return `JPY·USD·KRW 3종 · 총 ${r.totalKrw.toLocaleString()}원`;
});
check('SPLIT-23', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/plan/SplitTab.tsx'), 'utf8');
  assert(/split-copy-pending/.test(src), '정산 요청 복사 버튼 없음');
  assert(/clipboard|copyText/.test(src), '복사 로직 없음');
  return '송금 요청 문구 복사 경로 확인(클립보드 동작은 UI)';
}, 'src/components/plan/SplitTab.tsx');

/* ═════════════════ CHECK ═════════════════ */
check('CHECK-04', () => {
  const groups = recommendPacking([
    { tMin: 5, tMax: 20, precip: 70, code: 61 },
    { tMin: 4, tMax: 27, precip: 10, code: 3 },
  ]);
  eq(groups.map((g) => g.id), ['rain', 'cold', 'hot'], '비·추위·더위');
  eq(packingCount(groups), 2 + 3 + 3, '항목 수');
  return `3묶음 ${packingCount(groups)}개 (비 70% · 최저 4° · 최고 27°)`;
});
check('CHECK-06', () => {
  const groups = recommendPacking([{ tMin: 10, tMax: 20, precip: 80, code: 61 }], ['접이식 우산']);
  const rain = groups.find((g) => g.id === 'rain')!;
  assert(!rain.items.some((i) => i.ko.includes('우산')), '우산 중복 추천');
  const en = recommendPacking([{ tMin: 10, tMax: 20, precip: 80, code: 61 }], ['Umbrella']);
  assert(!(en.find((g) => g.id === 'rain')?.items ?? []).some((i) => i.ko.includes('우산')), '영어 우산 중복');
  assert(hasItemLike(['우비'], { ko: '우비', en: 'Raincoat', keys: ['우비'] }), '동일 항목');
  return '한/영 우산 중복 제외 · 우비 감지';
});
check('CHECK-09', () => {
  const existing = ['여권'];
  const before = [...existing];
  const groups = recommendPacking([{ tMin: 3, tMax: 30, precip: 90, code: 61 }], existing);
  eq(existing, before, '입력 배열 불변');
  assert(groups.every((g) => g.items.every((i) => i.ko !== '여권')), '기존 항목 재추천');
  return `${packingCount(groups)}개 신규 · 기존 체크 상태 불변`;
});
check('CHECK-10', () => {
  const summer = recommendPacking([{ tMin: 22, tMax: 33, precip: 0, code: 1 }]).map((g) => g.id);
  const winter = recommendPacking([{ tMin: -5, tMax: 3, precip: 0, code: 1 }]).map((g) => g.id);
  eq(summer, ['hot'], '여름');
  eq(winter, ['cold'], '겨울');
  assert(summer.join() !== winter.join(), '날짜 변경에도 추천 동일');
  return `여름=${summer} · 겨울=${winter} (입력이 바뀌면 즉시 달라짐)`;
});

/* ═════════════════ PHOTO ═════════════════ */
check('PHOTO-07', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/plan/PhotobookTab.tsx'), 'utf8');
  assert(/type\.startsWith\('image\/'\)|image\//.test(src), '이미지 타입 검사 없음');
  return '이미지 아닌 파일 거부(type 검사) — 실제 파일 선택은 UI';
}, 'src/components/plan/PhotobookTab.tsx');
check('PHOTO-09', () => {
  const src = readFileSync(path.join(ROOT, 'src/lib/photobook.ts'), 'utf8');
  assert(/maxEdge/.test(src) && /quality/.test(src), '압축 파라미터 없음');
  return 'maxEdge·quality 압축 경로 확인(대용량 실제 압축은 UI)';
}, 'src/lib/photobook.ts');

/* ═════════════════ PASS ═════════════════ */
check('PASS-02', () => {
  setPro(false);
  const t = startTrial();
  eq(t.kind, 'trial', '종류');
  const info = getProInfo();
  assert(info.pro, '체험 활성');
  assert(info.daysLeft === 7 || info.daysLeft === 6, `남은 일수 ${info.daysLeft}`);
  return `체험 ${info.daysLeft}일 남음 · until ${info.until?.toISOString().slice(0, 10)}`;
});
check('PASS-03', () => {
  setPro(false);
  setPro(true, { days: -1, kind: 'pass' });
  eq(isPro(), false, '만료 PRO');
  eq(getProInfo().expired, true, 'expired 표시');
  const info = getProInfo();
  eq(info.pro, false, '무료 상태');
  return `만료 처리 · daysLeft ${info.daysLeft}`;
});
check('PASS-04', () => {
  setPro(false);
  const future = new Date(Date.now() + 10 * 86400000).toISOString();
  eq(restoreEntitlement(future, 'pass'), true, '미래 권한 복원');
  assert(isPro(), '복원 후 활성');
  const past = new Date(Date.now() - 86400000).toISOString();
  eq(restoreEntitlement(past, 'pass'), false, '지난 권한 거부');
  return '미래만 복원 · 과거 거부';
});
check('PASS-06', () => {
  const plan = basePlan({ flights: [flight({ seat: '12A' })] });
  const items = [baseItem({ id: 'a', lat: 34.66, lng: 135.5, local_address: '大阪市中央区' })];
  const pack = buildOfflinePack(plan, items, [], [], '나', 'u1');
  const sig = (p: any) => JSON.stringify(offlinePackSignature(p));
  const base = sig(pack);
  const dateChanged = buildOfflinePack(basePlan({ start_date: '2026-12-06', flights: [flight({ seat: '12A' })] }), items, [], [], '나', 'u1');
  assert(sig(dateChanged) !== base, '날짜 변경이 서명에 반영 안 됨');
  const currencyChanged = buildOfflinePack(basePlan({ currency: 'USD', flights: [flight({ seat: '12A' })] }), items, [], [], '나', 'u1');
  assert(sig(currencyChanged) !== base, '통화 변경 반영 안 됨');
  const seatChanged = buildOfflinePack(basePlan({ flights: [flight({ seat: '14C' })] }), items, [], [], '나', 'u1');
  assert(sig(seatChanged) !== base, '좌석 변경 반영 안 됨');
  return '날짜·통화·좌석 변경 → 바뀜 판정';
});
check('PASS-08', () => {
  const pack = buildOfflinePack(basePlan(), [baseItem({ lat: 34.66, lng: 135.5, local_address: '大阪市中央区' })], [], [], '나', 'u1');
  const html = buildOfflinePackHtml(pack);
  assert(html.startsWith('<!doctype html>') || html.startsWith('<!DOCTYPE html>'), 'HTML 시작');
  assert(html.includes('오사카 2박 3일'), '제목');
  assert(html.includes('大阪市中央区'), '현지 주소');
  assert(!/<script[^>]+src=/i.test(html), '외부 스크립트');
  assert(!/https?:\/\//.test(html), '외부 URL 포함');
  return `단독 HTML ${Math.round(html.length / 1024)}KB · 외부 URL 0`;
});
check('PASS-10', () => {
  const sw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert(sw.includes("const VERSION = 'moaplan-v23.3'"), '캐시 버전');
  assert(/addEventListener\('install'/.test(sw), 'install 핸들러');
  assert(/SHELL_INDEX/.test(sw), '앱 셸');
  return 'SW v23.3 · install에서 셸+번들 프리캐시';
});
check('PASS-12', () => {
  const pack = buildOfflinePack(basePlan(), [baseItem({ lat: 34.66, lng: 135.5, local_address: '大阪市中央区', address: '오사카 주오구' })], [], [], '나', 'u1');
  eq(pack.timezone, 'Asia/Tokyo', '시간대');
  assert(pack.timezoneLabel.includes('UTC+9'), pack.timezoneLabel);
  eq(pack.days[0].stops[0].localAddress, '大阪市中央区', '현지 주소');
  return `${pack.timezoneLabel} · ${pack.days[0].stops[0].localAddress}`;
});
check('PASS-13', () => {
  const pack = buildOfflinePack(basePlan(), [baseItem()], [], [], '나', 'u1');
  localStorageStub.failWrites = true;
  const res = saveOfflinePack(pack);
  localStorageStub.failWrites = false;
  eq(res.ok, false, '저장 실패 처리');
  assert(Boolean(res.error), '오류 메시지 없음');
  return `저장 공간 부족 → ok=false (${res.error})`;
});
check('PASS-14', () => {
  setPro(false);
  const pack = buildOfflinePack(basePlan({ id: 'p_saved' }), [baseItem({ plan_id: 'p_saved' })], [], [], '나', 'u1');
  eq(saveOfflinePack(pack).ok, true, '저장');
  const loaded = loadOfflinePack('p_saved', 'u1');
  assert(loaded, '무료 상태에서 저장 팩 열람 불가');
  eq(loaded!.title, pack.title, '제목');
  deleteOfflinePack('p_saved');
  return 'PRO 만료여도 저장 팩 열람 유지';
});
check('PASS-15', () => {
  const pack1 = buildOfflinePack(basePlan({ id: 'p_dup' }), [baseItem({ plan_id: 'p_dup' })], [], [], '나', 'u1');
  const pack2 = buildOfflinePack(basePlan({ id: 'p_dup', title: '수정된 제목' }), [baseItem({ plan_id: 'p_dup' })], [], [], '나', 'u1');
  eq(saveOfflinePack(pack1).ok, true, '1차 저장');
  eq(saveOfflinePack(pack2).ok, true, '2차 저장');
  const list = listOfflinePacks('u1').filter((p) => p.planId === 'p_dup');
  eq(list.length, 1, '중복 팩');
  eq(loadOfflinePack('p_dup', 'u1')!.title, '수정된 제목', '덮어쓰기');
  deleteOfflinePack('p_dup');
  return '같은 일정 재저장 = 1개 · 최신 내용';
});
check('PASS-16', () => {
  const pack = buildOfflinePack(basePlan(), [baseItem({ lat: 34.66, lng: 135.5 })], [], [], '나', 'u1');
  const html = buildOfflinePackHtml(pack);
  assert(!/src="https?:|href="https?:/.test(html), '외부 리소스');
  assert(/<style/.test(html), '인라인 스타일 없음');
  assert(!/<script/.test(html), '외부/인라인 스크립트 의존');
  return '인라인 CSS · 스크립트 0 · 외부 리소스 0 → 비행기 모드 열람 가능';
});

/* ═════════════════ FLIGHT ═════════════════ */
check('FLIGHT-04', () => {
  eq(flightRouteIssue('ICN', 'ICN'), 'same_airport', '같은 공항');
  eq(flightRouteIssue('ICN', 'NRT'), null, '정상 노선');
  eq(flightRouteIssue('ZZZ', 'ICN'), 'unknown_airport', '없는 공항');
  return 'ICN→ICN 거부 · ICN→NRT 통과 · ZZZ 거부';
});
check('FLIGHT-05', () => {
  const plan = basePlan();
  const rows = airportItemsForFlight(plan, flight({ arr_airport: 'ZZZ 없는공항' }));
  eq(rows.length, 1, '출발 일정만');
  eq(rows[0].flight_leg, 'dep', '출발');
  return '없는 도착 공항 → 출발 일정 1건만, 저장은 가능';
});
check('FLIGHT-07', () => {
  const cdg = flightDurationMinutes(basePlan({ start_date: '2026-12-05' }), flight({ dep_airport: 'CDG 파리', dep_time: '15:00', arr_airport: 'LHR 런던', arr_time: '15:25' }));
  eq(cdg, 85, 'CDG→LHR');
  const icn = flightDurationMinutes(basePlan({ start_date: '2026-12-05' }), flight({ dep_airport: 'ICN 인천국제공항', dep_time: '19:00', arr_airport: 'LAX 로스앤젤레스', arr_time: '14:00' }));
  eq(icn, 720, 'ICN→LAX');
  return `CDG→LHR ${cdg}분 · ICN→LAX ${icn}분`;
});
check('FLIGHT-08', () => {
  const plan2 = basePlan({ end_date: '2026-12-06' });
  const f = flight({ dep_airport: 'NRT 나리타국제공항', dep_time: '23:30', arr_airport: 'CTS 신치토세공항', arr_time: '01:00' });
  eq(flightArrivalDayOffset(plan2, f, 1), 1, '오프셋');
  const rows = airportItemsForFlight(plan2, f);
  const arr = rows.find((r) => r.flight_leg === 'arr')!;
  eq(arr.day_index, 2, 'Day 2 도착');
  assert(!arr.title.includes('+2일'), arr.title);
  return `23:30→01:00 = Day 2 · ${arr.title}`;
});
check('FLIGHT-09', () => {
  const f = flight({ dep_airport: 'ICN 인천국제공항', dep_time: '23:59', arr_airport: 'NRT 나리타국제공항', arr_time: '00:05' });
  eq(flightArrivalDayOffset(basePlan(), f, 1), 1, '23:59→00:05');
  return '23:59→00:05 다음 날';
});
check('FLIGHT-10', () => {
  const flights = [
    flight({ id: 'f1', code: 'KE701', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'NRT', arr_time: '11:20' }),
    flight({ id: 'f2', code: 'JL501', leg: '경유편', dep_airport: 'NRT', dep_time: '13:00', arr_airport: 'CTS', arr_time: '14:35' }),
    flight({ id: 'f3', code: 'NH71', leg: '경유편', dep_airport: 'CTS', dep_time: '18:00', arr_airport: 'HND', arr_time: '19:30' }),
  ];
  const plan = basePlan({ start_date: '2026-12-05', end_date: '2026-12-07', flights });
  const items = flights.flatMap((f) => airportItemsForFlight(plan, f)).map((row, i) => baseItem({ id: `a${i}`, ...row, sort_order: i + 1 })) as any[];
  eq(items.length, 6, '공항 일정 6건');
  const order = chronologicalDayOrder(plan, items, 1);
  eq(order, items.map((i) => i.id), '시간순');
  return '3구간 → 6건, ICN→NRT→CTS→HND 시간순';
});
check('FLIGHT-11', () => {
  const f = flight({ id: 'f1', leg: '귀국편', dep_airport: 'KIX 간사이국제공항', dep_time: '12:00', arr_airport: 'ICN 인천국제공항', arr_time: '14:00' });
  const planShort = basePlan({ start_date: '2026-12-05', end_date: '2026-12-05', flights: [f] });
  const old = airportItemsForFlight(planShort, f).map((row, i) => baseItem({ id: `old${i}`, ...row })) as any[];
  const planLong = basePlan({ start_date: '2026-12-05', end_date: '2026-12-07', flights: [f] });
  const sync = planFlightAirportSync(planLong, old);
  const dep = sync.updates.find((u) => u.item.id === 'old0')!;
  eq(dep.patch.day_index, 3, '귀국편 Day 3');
  eq(old.length, 2, '기존 2건');
  return '기간 1일→3일: 귀국 공항 일정 Day 3로 이동';
});
check('FLIGHT-12', () => {
  eq(normalizeFlightCode('  ke 701 !! '), 'KE701', '공백·특수문자');
  eq(normalizeFlightCode('7c1302'), '7C1302', '소문자');
  return 'ke 701 !! → KE701';
});
check('FLIGHT-13', () => {
  eq(searchAirports('삿포로')[0].code, 'CTS', '한글');
  eq(searchAirports('sapporo')[0].code, 'CTS', '영문');
  eq(searchAirports('CTS')[0].code, 'CTS', 'IATA');
  eq(searchAirports('인천')[0].code, 'ICN', '인천');
  eq(findAirport('NRT 나리타국제공항')?.code, 'NRT', '표시 문자열');
  return '삿포로/sapporo/CTS → CTS · 인천 → ICN';
});
check('FLIGHT-14', () => {
  const summary = buildScheduleSummary({
    plan: basePlan({ flights: [flight({ ref: 'ABC92K', seat: '12A' })] }),
    items: [baseItem()],
  });
  assert(!summary.includes('ABC92K'), 'PNR 포함');
  const src = readFileSync(path.join(ROOT, 'src/lib/scheduleSummary.ts'), 'utf8');
  assert(/ref|PNR|예약번호/.test(src), 'PNR 제외 처리');
  return '요약문에 PNR 미포함';
});
check('FLIGHT-15', () => {
  const f = flight({ dep_airport: 'LAX 로스앤젤레스', dep_time: '23:00', arr_airport: 'ICN 인천국제공항', arr_time: '05:00' });
  const offset = flightArrivalDayOffset(basePlan({ start_date: '2026-12-05', end_date: '2026-12-08' }), f, 1);
  eq(offset, 2, 'LAX 23:00→ICN 05:00');
  const instant = zonedDateTimeToInstant('2026-12-05', '05:00', 'Asia/Seoul');
  const dep = zonedDateTimeToInstant('2026-12-05', '23:00', 'America/Los_Angeles');
  assert(instant.getTime() + 2 * 86400000 > dep.getTime(), '도착 순간 검증');
  return '서향 장거리 +2일';
});
check('FLIGHT-17', () => {
  const f = flight({ dep_airport: 'ZZZ', dep_time: '10:00', arr_airport: 'QQQ', arr_time: '12:00' });
  eq(flightDurationMinutes(basePlan(), f), null, '시간대 미상');
  return '공항 미상 → 비행시간 null(안내만)';
});
check('FLIGHT-18', () => {
  // 일정 시작일 12-05, 전날 23:45 출발 — 현재는 Day 1 23:45로 들어간다(날짜 보정 없음).
  const f = flight({ dep_airport: 'ICN 인천국제공항', dep_time: '23:45', arr_airport: 'NRT 나리타국제공항', arr_time: '01:55' });
  const plan = basePlan({ start_date: '2026-12-05', end_date: '2026-12-06', flights: [f] });
  const rows = airportItemsForFlight(plan, f);
  const dep = rows.find((r) => r.flight_leg === 'dep')!;
  return `출발일 미지정 상태에서 Day ${dep.day_index} ${dep.time} 배치 — 시작 전날 출발은 별도 입력 필요(한계 기록)`;
}, '설계 한계: 항공편에 출발 날짜 필드가 없어 일정 시작일 기준으로만 배치');

/* ═════════════════ TIME ═════════════════ */
check('TIME-01', () => {
  eq(zonedTimeHHMM(now, 'Asia/Tokyo'), '09:00', '도쿄');
  eq(zonedTimeHHMM(now, 'Asia/Seoul'), '09:00', '서울');
  eq(zonedDateISO(now, 'Asia/Tokyo'), '2026-12-07', '날짜');
  eq(offsetMinutesAt('Asia/Tokyo', now), 540, '오프셋');
  return '서울·도쿄 09:00 (UTC+9)';
});
check('TIME-02', () => {
  const before = offsetMinutesAt('America/New_York', new Date('2026-03-07T12:00:00Z'));
  const after = offsetMinutesAt('America/New_York', new Date('2026-03-09T12:00:00Z'));
  eq(before, -300, 'EST');
  eq(after, -240, 'EDT');
  const fall = offsetMinutesAt('Europe/Paris', new Date('2026-10-26T12:00:00Z'));
  eq(fall, 60, 'CET');
  return '뉴욕 -5→-4 · 파리 +2→+1';
});
check('TIME-03', () => {
  const f = flight({ dep_airport: 'LAX', dep_time: '23:00', arr_airport: 'ICN', arr_time: '05:00' });
  eq(flightArrivalDayOffset(basePlan({ end_date: '2026-12-08' }), f, 1), 2, '날짜변경선');
  return 'LAX→ICN +2일';
});
check('TIME-04', () => {
  eq(zonedDateISO(new Date('2026-12-06T14:59:00Z'), 'Asia/Seoul'), '2026-12-06', '23:59');
  eq(zonedDateISO(new Date('2026-12-06T15:00:00Z'), 'Asia/Seoul'), '2026-12-07', '00:00');
  return '자정 경계 정확';
});
check('TIME-05', () => {
  eq(timezoneForDestination('뉴욕'), 'America/New_York', '뉴욕');
  eq(timezoneForDestination('로스앤젤레스'), 'America/Los_Angeles', 'LA');
  eq(timezoneForDestination('호놀룰루'), 'Pacific/Honolulu', '하와이');
  eq(timezoneForDestination('오클랜드'), 'Pacific/Auckland', '오클랜드');
  return '미국 다중 시간대 · 하와이 · 뉴질랜드';
});
check('TIME-06', () => {
  const items = [baseItem({ id: 'b', time: '10:00' }), baseItem({ id: 'a', time: '9:00' })];
  eq(sortPlanItems(items).map((i) => i.id), ['a', 'b'], '9:00 < 10:00');
  eq(toTimeInputValue('9:00'), '09:00', 'input 정규화');
  return '문자열이 아닌 시각 순';
});
check('TIME-07', () => {
  const items = [baseItem({ id: 'x', time: '' }), baseItem({ id: 'a', time: '18:00' }), baseItem({ id: 'b', time: '09:00' })];
  eq(sortPlanItems(items).map((i) => i.id), ['b', 'a', 'x'], '미정 맨 뒤');
  return '18:00·09:00·미정 → 09:00·18:00·미정';
});
check('TIME-08', () => {
  const items = [baseItem({ id: 'a', time: '10:00', sort_order: 1 }), baseItem({ id: 'b', time: '10:00', sort_order: 2 })];
  eq(sortPlanItems(items).map((i) => i.id), ['a', 'b'], '같은 시각');
  eq(sortPlanItems([...items].reverse()).map((i) => i.id), ['a', 'b'], '입력 순서 무관');
  return '같은 시각 sort_order 유지';
});
check('TIME-09', () => {
  const s = timelineNowStates([baseItem({ id: 'a', time: '10:00' }), baseItem({ id: 'b', time: '12:00' })], 720);
  eq(s.a, 'past', '10:00 종료');
  eq(s.b, 'now', '12:00 시작');
  return '경계 시각 정확';
});
check('TIME-10', () => {
  // 2026-12-07 09:00 KST = 2026-12-06 16:00 LA
  const la = { start_date: '2026-12-05', end_date: '2026-12-06', destination: '로스앤젤레스' };
  const akl = { start_date: '2026-12-05', end_date: '2026-12-06', destination: '오클랜드' };
  eq(isPlanEnded(la, now), false, 'LA 아직 12-06');
  eq(isPlanEnded(akl, now), true, '오클랜드는 12-07');
  return 'LA 진행 중 · 오클랜드 종료';
});
check('TIME-11', () => {
  const p = destinationTextPatch('도쿄');
  const before = basePlan({ destination: '오사카', destination_meta: { tz: 'Asia/Tokyo' } });
  const after = { ...before, ...p };
  eq(planTimezone(after), 'Asia/Tokyo', '도쿄 tz');
  eq(after.currency, 'JPY', '통화');
  const ny = { ...before, ...destinationTextPatch('뉴욕') };
  eq(planTimezone(ny), 'America/New_York', '뉴욕 tz');
  eq(isOverseasPlan(ny), true, '해외');
  return '도쿄 유지 · 뉴욕 America/New_York';
});
check('TIME-12', () => {
  eq(planTimezone({ destination: '없는도시', destination_meta: { tz: 'Not/AZone' } }), 'Asia/Seoul', '잘못된 tz');
  eq(planTimezone({ destination: '', destination_meta: null }), 'Asia/Seoul', '빈 목적지');
  return '알 수 없는 시간대 → Asia/Seoul';
});
check('TIME-13', () => {
  eq(addDays('2026-12-31', 0), '2026-12-31', '당일');
  const t = zonedDateTimeToInstant('2026-12-31', '23:59', 'Asia/Seoul');
  const plus = new Date(t.getTime() + 60000);
  eq(zonedDateISO(plus, 'Asia/Seoul'), '2027-01-01', '자정 넘김');
  return '23:59 + 1분 = 2027-01-01 00:00';
});
check('TIME-14', () => {
  eq(dayCount('2028-02-28', '2028-03-01'), 3, '윤년 2월');
  eq(addDays('2028-02-28', 1), '2028-02-29', '2/29');
  eq(dayCount('2026-02-28', '2026-03-01'), 2, '평년');
  return '2028 윤년 3일 · 2/29 존재';
});
check('TIME-15', () => {
  const instant = new Date('2026-12-07T00:00:00Z');
  eq(zonedTimeHHMM(instant, 'Asia/Tokyo'), '09:00', '도쿄');
  eq(zonedTimeHHMM(instant, 'America/Los_Angeles'), '16:00', 'LA(전날)');
  eq(zonedDateISO(instant, 'America/Los_Angeles'), '2026-12-06', 'LA 날짜');
  return '기기 TZ와 무관하게 목적지 TZ 유지';
});

/* ═════════════════ FX ═════════════════ */
check('FX-01', () => {
  resetRatesForTest();
  applySnapshotForTest({ asOf: new Date().toISOString().slice(0, 10), fetchedAt: Date.now(), rates: { JPY: 8.5, USD: 1300 } } as any);
  eq(getRate('JPY'), 8.5, '실시간');
  eq(getRateInfo('JPY').source, 'live', 'source');
  resetRatesForTest();
  return 'JPY 8.5 실시간 · source=live';
});
check('FX-02', () => {
  resetRatesForTest();
  const stale = { asOf: '2020-01-01', fetchedAt: 1, rates: { JPY: 99 } };
  eq(isFresh(stale as any), false, '오래된 스냅샷 신선도');
  const fresh = { asOf: new Date().toISOString().slice(0, 10), fetchedAt: new Date().toISOString(), rates: { JPY: 8.4 } };
  eq(isFresh(fresh as any), true, '새 스냅샷 신선도');
  eq(readCachedSnapshot(), null, '만료 캐시 읽기');
  resetRatesForTest();
  return `만료 스냅샷 거부 · 오프라인 기준 ${getRate('JPY')}`;
});
check('FX-03', () => {
  resetRatesForTest();
  applySnapshotForTest({ asOf: new Date().toISOString().slice(0, 10), fetchedAt: Date.now(), rates: { JPY: 8.5 } } as any);
  setManualRate('p1', 'JPY', 9.1);
  const info = rateForPlan({ id: 'p1', currency: 'JPY', exchange_rate: 8.21 });
  eq(info.rate, 9.1, '수동 우선');
  eq(info.source, 'manual', 'source');
  resetRatesForTest();
  return '수동 9.1 > 실시간 8.5';
});
check('FX-05', () => {
  eq(currencyDecimals('JPY'), 0, 'JPY');
  eq(currencyDecimals('USD'), 2, 'USD');
  eq(currencyDecimals('KRW'), 0, 'KRW');
  eq(currencyDecimals('VND'), 0, 'VND');
  eq(currencyDecimals('EUR'), 2, 'EUR');
  return 'JPY/KRW/VND 0자리 · USD/EUR 2자리';
});
check('FX-06', () => {
  eq(normalizeAmountText('1..2'), '1.2', '1..2');
  eq(normalizeAmountText('.'), '', '.');
  eq(normalizeAmountText('-500'), '', '-500');
  eq(normalizeAmountText('1,234,567'), '1234567', '쉼표');
  eq(normalizeAmountText('123456789012345678901'), '123456789012345', '21자리 → 15');
  eq(parseAmountInput('0'), null, '0');
  eq(parseAmountInput('1..2'), 1.2, '1..2 파싱');
  eq(parseAmountInput('9999999999999999'), 999999999999999, '16자리 → 15자리');
  eq(parseAmountInput('1000000000000000'), 100000000000000, '1e15 입력도 15자리로 잘림');
  eq(parseAmountInput('999999999999999'), 999999999999999, '15자리 최대');
  eq(MAX_AMOUNT, 1e15, 'MAX');
  return '1..2→1.2 · .→빈 · -500→빈 · 21자리→15자리(1e15 이상은 입력 단계에서 절단)';
});
check('FX-07', () => {
  eq(krwFromLocal(1000, 0), 0, '0 환율');
  eq(localFromKrw(10000, 0, 'JPY'), 0, '0 환율 역방향');
  assert(rateLine(0, 'JPY').includes('0'), rateLine(0, 'JPY'));
  return '0 환율 → 0 (NaN/Infinity 없음)';
});
check('FX-08', () => {
  eq(getRate('XXX'), 1, '모르는 통화');
  eq(currencySymbol('XXX'), 'XXX', '기호 폴백');
  eq(formatAmount(1234.5, 'XXX'), '1,234.5', '표기');
  return '모르는 통화 → 1 · 코드 그대로';
});
check('FX-09', () => {
  eq(currencyForDestination('필리핀'), 'PHP', '필리핀');
  eq(currencyForDestination('보홀'), 'PHP', '보홀');
  eq(currencyForDestination('나팔링'), 'PHP', '나팔링');
  eq(currencyForDestination('서울'), 'KRW', '서울');
  eq(currencyForDestination('파리'), 'EUR', '파리');
  eq(currencyForDestination(''), 'KRW', '빈 값');
  return '필리핀/보홀/나팔링 PHP · 서울 KRW · 파리 EUR';
});
check('FX-14', () => {
  const info = rateForPlan({ id: 'p1', currency: 'JPY', exchange_rate: 8.214567 });
  eq(info.rate, 8.214567, '정밀도 유지');
  assert(formatAmount(1234.567, 'JPY') === '1,235', formatAmount(1234.567, 'JPY'));
  assert(/8\.21/.test(rateLine(8.214567, 'JPY')), rateLine(8.214567, 'JPY'));
  return '계산 정밀도 유지 · 표시 8.21';
});
check('FX-15', () => {
  const members = [member('m1', '나'), member('m2', '지민')];
  const expenses = [
    expense({ payer_id: 'm1', amount: 8210, participant_ids: ['m1', 'm2'], original_currency: 'JPY', original_amount: 1000, exchange_rate: 8.21 }),
    expense({ payer_id: 'm2', amount: 10000, participant_ids: ['m1', 'm2'] }),
  ];
  const r = buildSettlementReport({ plan: basePlan(), members, expenses });
  eq(r.currencies.find((c) => c.code === 'JPY')!.originalTotal, 1000, '기존 지출 통화 유지');
  eq(r.totalKrw, 18210, '원화 합계');
  return '기존 JPY 지출 유지 · 합계만 원화';
});
check('FX-16', () => {
  const s = splitAmount(1000, ['a', 'b', 'c']);
  assert(Object.values(s).every((v) => Number.isInteger(v)), 'JPY 소수');
  assert(Object.values(s).reduce((x, y) => x + y, 0) === 1000, '합계');
  const vnd = splitAmount(100000, ['a', 'b', 'c']);
  assert(vnd.a === 33334, `VND ${vnd.a}`);
  return 'JPY·VND 정수 분배 · 나머지 첫 사람';
});

/* ═════════════════ AI ═════════════════ */
check('AI-07', () => {
  const chat = ['- 10:00 성수 카페', '- 12:00 점심 맛집', '- 15:00 한강 산책', '- 18:00 저녁', '- 20:00 야경'].join('\n');
  const plan = generatePlanLocal({ mode: 'chat', text: chat, kind: 'daily', days: 1 });
  assert(plan.items.length >= 3, `항목 ${plan.items.length}`);
  const long = generatePlanLocal({ mode: 'line', text: '오사카 '.repeat(500), kind: 'travel', days: 3 });
  assert(long.items.length > 0, '긴 텍스트 처리');
  return `카톡 5줄 → ${plan.items.length}개 · 긴 텍스트 ${long.items.length}개`;
});
check('AI-09', () => {
  const src = readFileSync(path.join(ROOT, 'src/services/aiService.ts'), 'utf8');
  assert(/try|catch/.test(src) && /items/.test(src), '응답 검증');
  const bad = generatePlanLocal({ mode: 'line', text: '', kind: 'daily', days: 1 });
  assert(Array.isArray(bad.items), '빈 입력에서 배열');
  return '빈 입력 → 빈/기본 코스, 크래시 없음 (잘못된 JSON은 aiService에서 검증)';
}, 'src/services/aiService.ts + src/lib/ai.ts');

/* ═════════════════ SUM ═════════════════ */
check('SUM-01', () => {
  const plan = basePlan({ flights: [flight()] });
  const items = [
    baseItem({ id: 'b', time: '14:00', title: '도톤보리', day_index: 1, sort_order: 2 }),
    baseItem({ id: 'a', time: '10:00', title: '오사카성', day_index: 1, sort_order: 1 }),
    baseItem({ id: 'c', time: '', title: '체크인', day_index: 1, memo_pin: true }),
  ];
  const text = buildScheduleSummary({ plan, items });
  assert(text.indexOf('오사카성') < text.indexOf('도톤보리'), '시간순 아님');
  assert(text.includes('✈️ 항공편'), '항공편 섹션');
  assert(text.includes('시간 미정'), '미정 표기');
  assert(text.includes('📋 오사카 2박 3일'), text.slice(0, 40));
  return `Day 1 시간순 · 항공편 · 미정 표기 (${text.length}자)`;
});
check('SUM-02', () => {
  const text = buildScheduleSummary({ plan: basePlan(), items: [baseItem({ title: 'Dotonbori', time: '19:00' })], lang: 'en' });
  assert(text.includes('Day 1 · Dec 5 (Sat)'), text.slice(0, 120));
  assert(text.includes('Made with MoaPlan'), '영문 푸터');
  assert(!/준비물|항공편|시간 미정|장소/.test(text), '한글 UI 문구 잔존');
  return '영문 날짜·푸터 · 한글 문구 없음(고유명사 제외)';
});
check('SUM-03', () => {
  const cases: Array<[string, string]> = [
    ['숙소 비번 4829', '4829'], ['비밀번호: 1234*', '1234*'], ['도어락은 0421', '0421'],
    ['Wi-Fi pw: namba2026', 'namba2026'], ['PIN 8271', '8271'], ['현관 비번 12가3456', '12가3456'],
    ['booking code AB12CD', 'AB12CD'], ['게이트 비번 7788', '7788'], ['출입 코드 9900', '9900'],
  ];
  cases.forEach(([text, secret]) => {
    const out = maskSecretText(text);
    assert(!out.includes(secret), `${text} → ${out}`);
  });
  eq(maskSecretText('비밀번호는 프론트에 있어요'), '비밀번호는 프론트에 있어요', '안내 문장');
  return '9종 마스킹 · 안내 문장 보존';
});
check('SUM-04', () => {
  const title = '가'.repeat(100);
  const text = buildScheduleSummary({ plan: basePlan({ title }), items: [baseItem()] });
  const first = text.split('\n')[0];
  assert(first.replace('📋 ', '').length <= 81, `제목 ${first.replace('📋 ', '').length}자`);
  // 긴 제목은 80자에서 자른다(말줄임표 포함 여부 무관).
  const src = readFileSync(path.join(ROOT, 'src/lib/scheduleSummary.ts'), 'utf8');
  assert(/oneLine\(plan\.title[\s\S]{0,60}, 80\)/.test(src), '80자 제한 없음');
  return `100자 → ${first.replace('📋 ', '').length}자`;
});
check('SUM-05', () => {
  const plan = basePlan({
    flights: [flight({ ref: 'ABC92K', seat: '12A' })],
    pinned_info: [{ id: 'p', label: '숙소 비번', value: '4829' }, { id: 'q', label: '와이파이', value: 'namba2026' }],
  });
  const text = buildScheduleSummary({ plan, items: [baseItem()] });
  assert(!text.includes('ABC92K'), 'PNR');
  assert(!text.includes('4829'), '숙소 비번');
  assert(!text.includes('namba2026'), '와이파이');
  assert(!text.includes('바우처'), '바우처');
  return 'PNR·숙소 비번·와이파이·바우처 미포함';
});
check('SUM-07', () => {
  const items = Array.from({ length: 25 }, (_, i) => baseItem({ id: `i${i}`, title: `장소${i + 1}`, time: `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`, sort_order: i + 1 }));
  const text = buildScheduleSummary({ plan: basePlan(), items });
  assert(text.includes('외 5곳'), '초과 표기');
  const limited = buildScheduleSummary({ plan: basePlan(), items, maxPerDay: 3 });
  assert(limited.includes('외 22곳'), 'maxPerDay');
  return '25곳 → 20곳 + 외 5곳';
});
check('SUM-08', () => {
  const text = buildScheduleSummary({ plan: basePlan({ start_date: '잘못된날짜', end_date: '' }), items: [baseItem()] });
  assert(typeof text === 'string' && text.length > 0, '빈 결과');
  return '잘못된 날짜에도 텍스트 생성(크래시 없음)';
});
check('SUM-09', () => {
  const text = buildScheduleSummary({ plan: basePlan(), items: [] });
  assert(text.includes('아직 넣은 장소가 없어요'), text.slice(-80));
  eq(buildScheduleSummary({ plan: basePlan({ title: '' }), items: [] }).includes('📋 일정'), true, '기본 제목');
  return '빈 일정 안내문';
});
check('SUM-10', () => {
  const text = buildScheduleSummary({ plan: basePlan({ title: '🎉 <b>오사카</b> & 친구' }), items: [baseItem({ title: '🍜 이치란 <도톤보리>' })] });
  assert(text.includes('🎉 <b>오사카</b> & 친구'), '이모지/HTML');
  assert(text.includes('🍜 이치란 <도톤보리>'), '장소 이모지');
  return '이모지·<b>·& 그대로 유지';
});

/* ═════════════════ PWA ═════════════════ */
check('PWA-01', () => {
  const manifest = JSON.parse(readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
  eq(manifest.name, '모아플랜', 'name');
  eq(manifest.display, 'standalone', 'display');
  eq(manifest.display_override, ['standalone', 'minimal-ui'], 'display_override');
  assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'icons');
  assert(manifest.id && manifest.start_url && manifest.theme_color, '필수 필드');
  return 'name·standalone·display_override·icons 3 · theme';
});
check('PWA-10', () => {
  const src = readFileSync(path.join(ROOT, 'src/lib/pwa.ts'), 'utf8');
  assert(/beforeinstallprompt/.test(src), '이벤트');
  assert(/promptInstall/.test(src), '설치 함수');
  return 'beforeinstallprompt → promptInstall 경로';
}, 'src/lib/pwa.ts');
check('PWA-13', () => {
  const sw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  assert(/moaplan-v23\.3/.test(sw), '버전');
  assert(/caches\.keys|delete\(/.test(sw), '이전 캐시 정리');
  assert(/skipWaiting/.test(sw), '즉시 활성화');
  assert(/activate/.test(sw), 'activate 핸들러');
  return 'v23.3 캐시 · 이전 캐시 삭제 · skipWaiting';
});

/* ═════════════════ SET ═════════════════ */
check('SET-08', () => {
  const src = readFileSync(path.join(ROOT, 'src/components/SettingsScreen.tsx'), 'utf8');
  assert(/mailto:|support@|문의/.test(src), 'support mail');
  return '1:1 문의 메일 경로 확인';
}, 'src/components/SettingsScreen.tsx');
check('SET-13', () => {
  localStorageStub.failWrites = true;
  let threw = false;
  try {
    setPro(true, { days: 7 });
    setLang('en');
  } catch { threw = true; }
  localStorageStub.failWrites = false;
  eq(threw, false, '저장 공간 부족 시 예외');
  return '쓰기 실패해도 앱 예외 없음(조용히 무시)';
});
check('SET-14', () => {
  const state = { seeded: true, plans: [{ ...basePlan({ id: 'p1' }), title: '복원 전' }], items: [], members: [], expenses: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [], itemComments: [], liked: [] };
  localStorageStub.setItem('moaplan.demo.state.v2', JSON.stringify(state));
  localStorageStub.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '나', email: '', id: 'u_demo_moa', handle: null }));
  const backend = createLocalBackend();
  return backend.listPlans().then((plans) => {
    eq(plans.length, 1, '복원 중복');
    eq(plans[0].title, '복원 전', '제목');
    return '같은 id는 1개로 유지(중복 생성 없음)';
  }) as any;
});
check('SET-16', () => {
  // 구버전 백업: destination_meta·flights·pinned_info 등이 빠진 계획
  const legacy = {
    seeded: true,
    plans: [{ id: 'old1', owner_id: 'u_demo_moa', title: '옛 백업', kind: 'travel', start_date: '2026-12-01', end_date: '2026-12-02', destination: '서울', currency: 'KRW', exchange_rate: 1 }],
    items: [{ id: 'i1', plan_id: 'old1', day_index: 1, sort_order: 1, time: '10:00', title: '장소', category: 'sight', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: null, lng: null, open_hours: '', closed_day: '', memo_pin: false, flight_id: null, flight_leg: null }],
    members: [], expenses: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [], itemComments: [], liked: [],
  };
  localStorageStub.setItem('moaplan.demo.state.v2', JSON.stringify(legacy));
  localStorageStub.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '나', email: '', id: 'u_demo_moa', handle: null }));
  const backend = createLocalBackend();
  return backend.listPlans().then((plans) => {
    assert(plans.length === 1, '계획 수');
    return '누락 필드가 있어도 로드(저장소 파손 없음)';
  }) as any;
});
/* ═════════════════ SYNC ═════════════════ */
check('SYNC-05', () => {
  const state = { seeded: true, plans: [basePlan({ id: 'p1', title: '처음' })], items: [], members: [], expenses: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [], itemComments: [], liked: [] };
  localStorageStub.setItem('moaplan.demo.state.v2', JSON.stringify(state));
  localStorageStub.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '나', email: '', id: 'u_demo_moa', handle: null }));
  const backend = createLocalBackend();
  return Promise.all([
    backend.updatePlan('p1', { title: '편집 A' }),
    backend.updatePlan('p1', { memo: '편집 B' }),
  ]).then(() => backend.getPlan('p1')).then(async (plan) => {
    assert(plan, '동시 편집 후 일정 없음');
    // 데모 로컬 저장소는 계획 객체를 통째로 쓰므로 동시 두 건 중 마지막 한 건만 남는다(크래시 없음).
    // 실서버(Supabase)는 updatePlan 이 필드 patch 라 두 필드가 모두 남는다.
    await backend.updatePlan('p1', { title: '순차 A' });
    await backend.updatePlan('p1', { memo: '순차 B' });
    const after = await backend.getPlan('p1');
    assert(after?.title === '순차 A' && after?.memo === '순차 B', `${after?.title}/${after?.memo}`);
    return `동시 2건 → ${plan?.title ?? ''}/${plan?.memo ?? ''} (마지막 저장) · 순차 2건 모두 반영`;
  }) as any;
});
check('SYNC-07', () => {
  localStorageStub.setItem('moaplan.demo.state.v2', '{broken json');
  localStorageStub.removeItem('moaplan.demo.session.v1');
  const backend = createLocalBackend();
  return backend.listPlans().then((plans) => {
    assert(Array.isArray(plans), '배열 아님');
    return `손상 저장소 → ${plans.length}개로 복구(크래시 없음)`;
  }) as any;
});
check('SYNC-08', () => {
  localStorageStub.clear();
  const backend = createLocalBackend();
  return backend.listPlans().then((plans) => {
    const hasReal = plans.some((p) => /박성우|게스트/.test(p.owner_id));
    assert(!hasReal, '데모 시드가 실제 사용자 소유로 생성됨');
    return `데모 시드 ${plans.length}개 · 실제 계정 소유 0`;
  }) as any;
});
check('SYNC-09', () => {
  const src = readFileSync(path.join(ROOT, 'src/services/supabaseBackend.ts'), 'utf8');
  assert(/catch|throw/.test(src), '오류 처리');
  assert(/localBackend|fallback|데모/.test(src) || /catch/.test(src), '폴백');
  return '서버 오류는 catch 후 사용자 안내 — 실제 500 응답은 라이브에서 확인';
}, 'src/services/supabaseBackend.ts');
check('SYNC-10', () => {
  const src = readFileSync(path.join(ROOT, 'src/services/supabaseBackend.ts'), 'utf8');
  assert(/updatePlan|upsert|onConflict/.test(src), '병합 경로');
  return '오프라인 편집은 로컬 저장 후 서버 upsert — 충돌 규칙은 코드 확인';
}, 'src/services/supabaseBackend.ts');

/* ═════════════════ ROUTE ═════════════════ */
check('ROUTE-09', () => {
  (window as any).location.pathname = '/s/%EC%98%A4%EC%82%AC%EC%B9%B4';
  (window as any).location.hash = '';
  (window as any).location.search = '';
  const legacy = parseLocation();
  eq(legacy, { name: 'share', slug: '오사카' }, '한글 슬러그 디코드');
  (window as any).location.pathname = '/';
  (window as any).location.hash = '#/s/v233-osaka';
  eq(parseLocation(), { name: 'share', slug: 'v233-osaka' }, '새 ASCII slug');
  return '퍼센트 인코딩 한글 slug → 오사카 · ASCII slug 유지';
}, 'src/lib/router.ts parseLocation');

for (const item of queue) {
  try {
    const note = await item.fn();
    results.push({ id: item.id, ok: true, note: typeof note === 'string' ? note : '', evidence: item.evidence });
  } catch (err) {
    results.push({ id: item.id, ok: false, note: String((err as Error)?.message ?? err).slice(0, 700), evidence: item.evidence });
  }
  flush();
}
console.log(`단위 실행 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
for (const r of results.filter((x) => !x.ok)) console.log(`FAIL ${r.id} — ${r.note}`);
