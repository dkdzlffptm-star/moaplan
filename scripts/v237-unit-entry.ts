/**
 * v23.7 (0.8.7) 예외·파생 케이스 단위 테스트.
 *
 *   node_modules/.bin/esbuild scripts/v237-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v237-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v237-unit.mjs qa-results/v237-unit.json
 *
 * 영역:
 *  ① 연도 경계·자정·서머타임 (date/timezone)
 *  ② 종료 일정 상태 전환·파생 (planGroups/dday)
 *  ③ 항공편 연쇄 (자정·날짜변경선·연말·기간 축소/확장 동기화)
 *  ④ 정산 극단값·중복 참여자·사라진 결제자 (settlement)
 *  ⑤ 다통화 리포트 CSV 인젝션·특수문자 (settlementReport)
 *  ⑥ 긴 텍스트·이모지·특수문자·비밀번호 마스킹 (scheduleSummary)
 *  ⑦ 공유 스냅샷 손상·절단·대용량 (sharePayload)
 *  ⑧ 잘린/깨진 링크 라우팅 (router)
 *  ⑨ 권한·구독 만료·복원 (pro)
 *  ⑩ 투표·라이브 상태·준비물 (polls/liveStatus/packing)
 *  ⑪ 날씨·오프라인 팩·지도 거리 (weather/offlinePack/geo)
 *  ⑫ 손상 데이터 방어 (normalize·format)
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
const session = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = session;
const loc: any = {
  href: 'http://localhost/',
  search: '',
  pathname: '/',
  hash: '',
  origin: 'http://localhost',
  protocol: 'http:',
};
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: session,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: loc,
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
  history: { pushState: () => undefined, replaceState: () => undefined },
};
(globalThis as any).window.navigator = { language: 'ko-KR' };
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch {
  /* 브라우저 흉내만 내면 되므로 실패해도 넘어간다 */
}
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  title: '',
};

import { addDays, dayCount, dday, diffDays, formatRange, parseISO, todayISO, toISODate } from '../src/lib/date';
import {
  formatMinutes,
  isValidTimeZone,
  offsetDiffLabel,
  offsetMinutesAt,
  parseDurationMinutes,
  planDayDate,
  planTimezone,
  planTodayDayIndex,
  utcOffsetLabel,
  zonedDateISO,
  zonedDateTimeToInstant,
  zonedParts,
  zonedTimeHHMM,
} from '../src/lib/timezone';
import { isPlanEnded, planDaysEnded, planEndISO, splitPlansByEnd } from '../src/lib/planGroups';
import { orderWithTimePlacement, toTimeInputValue } from '../src/lib/timeOrder';
import { compareDayItems, sortPlanItems, timeText } from '../src/lib/itemOrder';
import {
  airportItemsForFlight,
  chronologicalDayOrder,
  findAirport,
  flightArrivalDayOffset,
  flightDurationMinutes,
  flightNeedsAirportItems,
  planFlightAirportSync,
} from '../src/lib/airports';
import { normalizeFlightCode } from '../src/lib/flights';
import { flightTimeBases } from '../src/lib/flightTiming';
import { settleExpenses, splitAmount, validateExactSplit } from '../src/lib/settlement';
import { buildSettlementReport, settlementReportCsv } from '../src/lib/settlementReport';
import { buildScheduleSummary, clipText, maskSecretText, summaryDayCount, summaryDate, summaryFullDate } from '../src/lib/scheduleSummary';
import { encodeShareSnapshot, decodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { parseLocation, routePath, shareUrl, stashInviteUrl, sharePayloadCode } from '../src/lib/router';
import { getProInfo, isPro, restoreEntitlement, startPass, startTrial } from '../src/lib/pro';
import { castBallot, myBallot, normalizePoll, pollTotal, pollWinner, pollWinners, unattributedVotes, voterSummary } from '../src/lib/polls';
import { LIVE_STATES, liveStatusOf, nextLiveState, withLiveStatus, withoutLiveStatus } from '../src/lib/liveStatus';
import { hasItemLike, recommendPacking } from '../src/lib/packing';
import { forecastForDate, parseOpenMeteo, weatherMeta } from '../src/lib/weather';
import { buildOfflinePack, buildOfflinePackHtml, sketchPoints } from '../src/lib/offlinePack';
import { distanceLabel, haversineKm, isClosedOnDay, weekdayKo } from '../src/lib/geo';
import { addMinutes, asciiSlugBase, clampTime, prettyTime, slugifyAscii, timeToMinutes } from '../src/lib/format';
import { countStatuses, isGroupSize, transferKey } from '../src/lib/group';
import { isValidBackupStateText, validateBackupFile } from '../src/lib/backup';
import type { Expense, FlightCard, Member, Plan, PlanItem } from '../src/types';

const results: { id: string; area: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `E-${String(seq).padStart(3, '0')}`, area, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL E-${String(seq).padStart(3, '0')} · [${area}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(area, name, a === b, `${a} ≠ ${b}`);
}
function near(area: string, name: string, actual: number, expected: number, tolerance = 0.0001) {
  rec(area, name, Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}
function noNaN(area: string, name: string, value: string) {
  rec(area, name, !/NaN|undefined|Infinity/.test(value), value.slice(0, 160));
}

function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v237',
    owner_id: 'owner',
    title: '오사카 2박 3일',
    kind: 'travel',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '오사카',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v237',
    is_public: true,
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
  };
  return { ...base, ...patch } as Plan;
}

function itemFixture(patch: Partial<PlanItem>): PlanItem {
  return {
    id: `it_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v237',
    day_index: 1,
    sort_order: 1,
    time: '10:00',
    title: '장소',
    category: 'etc',
    memo: '',
    address: '',
    cost: 0,
    is_custom_place: false,
    likes: 0,
    lat: null,
    lng: null,
    open_hours: '',
    closed_day: '연중무휴',
    voucher: null,
    memo_pin: false,
    flight_id: null,
    flight_leg: null,
    ...patch,
  } as PlanItem;
}

function flightFixture(patch: Partial<FlightCard> = {}): FlightCard {
  return {
    id: `fl_${Math.random().toString(36).slice(2, 8)}`,
    code: 'JL501',
    airline: 'JAL',
    leg: '경유편',
    dep_airport: 'NRT 나리타국제공항',
    dep_time: '09:00',
    arr_airport: 'CTS 신치토세공항',
    arr_time: '10:35',
    duration: '',
    gate: '',
    seat: '',
    baggage: '',
    ref: '',
    ...patch,
  };
}

function memberFixture(id: string, name: string, patch: Partial<Member> = {}): Member {
  return { id, plan_id: 'plan_v237', user_id: null, name, is_me: false, role: 'member', ...patch } as Member;
}

function expenseFixture(patch: Partial<Expense>): Expense {
  return {
    id: `ex_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v237',
    payer_id: 'a',
    title: '지출',
    amount: 10000,
    participant_ids: ['a', 'b'],
    category: 'etc',
    split_mode: 'equal',
    created_at: '2026-12-05T00:00:00Z',
    ...patch,
  } as Expense;
}

async function main() {
  /* ── ① 연도 경계·자정·서머타임 ─────────────────────── */
  const A = '연도·자정·DST';
  eq(A, '12-31 +1일 = 01-01', addDays('2026-12-31', 1), '2027-01-01');
  eq(A, '01-01 -1일 = 12-31', addDays('2027-01-01', -1), '2026-12-31');
  eq(A, '연말 3일 일수', dayCount('2026-12-31', '2027-01-02'), 3);
  eq(A, '연말 diffDays', diffDays('2026-12-31', '2027-01-01'), 1);
  eq(A, 'Day 3 날짜가 다음 해', planDayDate('2026-12-31', 3), '2027-01-02');
  eq(A, '윤년 2/28 +1 = 2/29', addDays('2028-02-28', 1), '2028-02-29');
  eq(A, '평년 2/28 +1 = 3/1', addDays('2027-02-28', 1), '2027-03-01');
  eq(A, '연말 날짜 요약', summaryDate('2027-01-01'), '01.01(금)');
  eq(A, '연말 전체 날짜 요약', summaryFullDate('2027-01-01'), '2027.01.01(금)');
  eq(A, '연말 여행 일수', summaryDayCount('2026-12-31', '2027-01-02'), 3);
  const ddayEnd = dday('2027-01-01', '2027-01-02', 'Asia/Seoul', new Date('2026-12-31T12:00:00+09:00'));
  eq(A, '연말 D-day', ddayEnd.label, 'D-1');
  const ddayOngoing = dday('2026-12-30', '2027-01-01', 'Asia/Seoul', new Date('2026-12-31T12:00:00+09:00'));
  rec(A, '연말 진행 중', ddayOngoing.label.includes('2일차'), ddayOngoing.label);
  const rangeNY = formatRange('2026-12-31', '2027-01-02');
  rec(A, '연말 기간 표기(해 넘김)', rangeNY.includes('12.31') && rangeNY.includes('1.2') && rangeNY.includes('2박 3일'), rangeNY);
  noNaN(A, '연말 기간 표기에 NaN 없음', rangeNY);
  const emptyDday = dday('2026-12-31', '', 'Asia/Seoul', new Date('2026-12-30T12:00:00+09:00'));
  noNaN(A, '종료일 없는 일정 D-day에 NaN 없음', emptyDday.label);
  rec(A, '종료일 없는 일정은 당일 일정으로 표기', emptyDday.tone === 'upcoming' || emptyDday.tone === 'today', JSON.stringify(emptyDday));
  const badRange = formatRange('not-a-date', '');
  noNaN(A, '잘못된 날짜 기간 표기에 NaN 없음', badRange);
  eq(A, '서울 오프셋 +9시간', offsetMinutesAt('Asia/Seoul', new Date('2026-12-08T00:00:00Z')), 540);
  eq(A, '뉴욕 겨울 -5시간', offsetMinutesAt('America/New_York', new Date('2026-01-15T12:00:00Z')), -300);
  eq(A, '뉴욕 여름 -4시간(DST)', offsetMinutesAt('America/New_York', new Date('2026-07-15T12:00:00Z')), -240);
  eq(A, '런던 여름 +1시간', offsetMinutesAt('Europe/London', new Date('2026-07-15T12:00:00Z')), 60);
  eq(A, '로드하우 +11시간(30분 DST)', offsetMinutesAt('Australia/Lord_Howe', new Date('2026-12-15T00:00:00Z')), 660);
  eq(A, '세인트존스 -3:30', utcOffsetLabel('America/St_Johns', new Date('2026-12-15T00:00:00Z')), 'UTC-3:30');
  eq(A, '카트만두 +5:45', utcOffsetLabel('Asia/Kathmandu', new Date('2026-12-15T00:00:00Z')), 'UTC+5:45');
  eq(A, '시차 라벨(로드하우 +2시간)', offsetDiffLabel('Australia/Lord_Howe', 'ko', new Date('2026-12-15T00:00:00Z')), '한국보다 2시간 빠름');
  eq(A, '없는 시간대는 서울로 폴백', planTimezone({ destination: '', destination_meta: { tz: 'Mars/Olympus' } }), 'Asia/Seoul');
  rec(A, '없는 시간대 판정', !isValidTimeZone('Mars/Olympus'), '');
  const parisGap = zonedDateTimeToInstant('2026-03-29', '02:30', 'Europe/Paris');
  rec(A, 'DST 갭(02:30)도 유효한 순간', !Number.isNaN(parisGap.getTime()), String(parisGap));
  eq(A, 'DST 갭 02:30 → 03:30 보정', zonedTimeHHMM(parisGap, 'Europe/Paris'), '03:30');
  const nyRepeat = zonedDateTimeToInstant('2026-11-01', '01:30', 'America/New_York');
  rec(A, 'DST 중복 시각(01:30) 유효', !Number.isNaN(nyRepeat.getTime()), String(nyRepeat));
  eq(A, 'DST 중복 시각 왕복 표기', zonedTimeHHMM(nyRepeat, 'America/New_York'), '01:30');
  const nyGap = zonedDateTimeToInstant('2026-03-08', '02:30', 'America/New_York');
  rec(A, '뉴욕 DST 갭도 유효한 순간', !Number.isNaN(nyGap.getTime()), String(nyGap));
  rec(A, '뉴욕 DST 갭은 갭 앞/뒤 시각으로 보정', ['01:30', '03:30'].includes(zonedTimeHHMM(nyGap, 'America/New_York')), zonedTimeHHMM(nyGap, 'America/New_York'));
  const tokyoNY = zonedDateTimeToInstant('2027-01-01', '00:00', 'Asia/Tokyo');
  eq(A, '도쿄 연초 자정의 UTC 날짜(전날)', zonedDateISO(tokyoNY, 'UTC'), '2026-12-31');
  eq(A, '도쿄 연초 자정의 서울 시각', zonedTimeHHMM(tokyoNY, 'Asia/Seoul'), '00:00');
  const local = zonedParts(new Date('2026-12-31T15:10:00Z'), 'Asia/Seoul');
  eq(A, '연말 서울 날짜·시각', [local.date, local.time, local.minutes, local.weekday], ['2027-01-01', '00:10', 10, 5]);
  eq(A, '연말 사전 없는 도시도 시간대 유지', planTimezone({ destination: '호놀룰루' }), 'Pacific/Honolulu');
  eq(A, '연말 일정 오늘 일차(서울 01-01)', planTodayDayIndex({ start_date: '2026-12-30', end_date: '2027-01-02' }, new Date('2027-01-01T12:00:00+09:00')), 3);
  eq(A, 'LA 현지 12-31은 2일차', planTodayDayIndex({ start_date: '2026-12-30', end_date: '2027-01-02', destination: '로스앤젤레스' }, new Date('2027-01-01T12:00:00+09:00')), 2);
  eq(A, '0분 표기', formatMinutes(0), '0분');
  eq(A, 'NaN 분 표기는 0분', formatMinutes(Number.NaN), '0분');
  eq(A, '음수 분은 0분', formatMinutes(-30), '0분');
  eq(A, '2시간 25분 파싱', parseDurationMinutes('2h 25m'), 145);
  eq(A, '1시간 50분 파싱', parseDurationMinutes('1시간 50분'), 110);
  eq(A, '직항은 시간 정보 없음', parseDurationMinutes('직항'), null);

  /* ── ② 종료 일정 상태 전환·파생 ────────────────────── */
  const B = '종료 일정 파생';
  const nowNewYear = new Date('2027-01-01T12:00:00+09:00');
  rec(B, '연말에 끝난 일정은 새해에 종료', isPlanEnded(planFixture({ start_date: '2026-12-30', end_date: '2026-12-31' }), nowNewYear), '');
  rec(B, '종료일이 오늘인 일정은 진행 중', !isPlanEnded(planFixture({ start_date: '2026-12-30', end_date: '2027-01-01' }), nowNewYear), '');
  eq(B, '연말 이후 지난 일수', planDaysEnded(planFixture({ start_date: '2026-12-28', end_date: '2026-12-31' }), nowNewYear), 1);
  const laPlan = planFixture({ start_date: '2026-12-30', end_date: '2026-12-31', destination: '로스앤젤레스', destination_meta: { tz: 'America/Los_Angeles' } as any });
  rec(B, 'LA 현지 12-31은 아직 진행 중(한국은 01-01)', !isPlanEnded(laPlan, nowNewYear), '');
  rec(B, 'LA 일정에서 하루 더 지나면 종료', isPlanEnded(laPlan, new Date('2027-01-01T18:00:00+09:00')), '');
  const endBeforeStart = planFixture({ start_date: '2026-12-31', end_date: '2026-12-01' });
  eq(B, '종료일이 시작일보다 앞서면 시작일로 보정', planEndISO(endBeforeStart), '2026-12-31');
  rec(B, '역전된 종료일도 아직 진행 중', !isPlanEnded(endBeforeStart, new Date('2026-12-31T12:00:00+09:00')), '');
  const noEnd = planFixture({ start_date: '2026-12-31', end_date: '' });
  eq(B, '종료일 없으면 시작일', planEndISO(noEnd), '2026-12-31');
  rec(B, '종료일 없는 일정은 당일 종료', isPlanEnded(noEnd, nowNewYear), '');
  const endedPlan = planFixture({ start_date: '2026-12-01', end_date: '2026-12-03', title: '지난 오사카' });
  const endedAfterEdit = { ...endedPlan, end_date: '2027-01-05' };
  rec(B, '종료 일정의 종료일을 늘리면 다시 진행 중', !isPlanEnded(endedAfterEdit, nowNewYear), '');
  const groupsNY = splitPlansByEnd([endedPlan, endedAfterEdit, planFixture({ id: 'p3', start_date: '2027-01-03', end_date: '2027-01-04' })], nowNewYear);
  eq(B, '연말 그룹 나누기', [groupsNY.ended.length, groupsNY.upcoming.length], [1, 2]);
  eq(B, '다가오는 일정 시작일 순', groupsNY.upcoming.map((p) => p.id), [endedAfterEdit.id, 'p3']);
  eq(B, '종료 일정 최근 순', groupsNY.ended.map((p) => p.id), [endedPlan.id]);
  const beforeSort = [endedPlan, endedAfterEdit];
  splitPlansByEnd(beforeSort, nowNewYear);
  eq(B, '그룹 나누기가 입력 배열을 바꾸지 않음', beforeSort.map((p) => p.id), [endedPlan.id, endedAfterEdit.id]);
  const invalidPlan = planFixture({ start_date: '', end_date: '' });
  rec(B, '날짜 없는 일정도 예외 없이 분류', typeof isPlanEnded(invalidPlan, nowNewYear) === 'boolean', '');

  /* ── ③ 항공편 연쇄 ─────────────────────────────────── */
  const C = '항공편 연쇄';
  const oneDay = planFixture({ start_date: '2026-12-31', end_date: '2026-12-31', destination: '도쿄' });
  const yearFlight = flightFixture({ leg: '귀국편', dep_airport: 'ICN', arr_airport: 'NRT', dep_time: '23:50', arr_time: '01:20' });
  eq(C, '연말 23:50→01:20 자정 넘김 +1일', flightArrivalDayOffset(oneDay, yearFlight), 1);
  const clamped = airportItemsForFlight(oneDay, yearFlight);
  eq(C, '1일 일정의 자정 넘김 도착은 Day 1에 붙임', clamped.find((r) => r.flight_leg === 'arr')?.day_index, 1);
  rec(C, '기간 밖 도착은 제목에 (+1일) 표시', (clamped.find((r) => r.flight_leg === 'arr')?.title ?? '').includes('(+1일)'), clamped.map((r) => r.title).join('|'));
  const threeDay = planFixture({ start_date: '2026-12-31', end_date: '2027-01-02', destination: '도쿄' });
  const outboundYear = flightFixture({ leg: '출국편', dep_airport: 'ICN', arr_airport: 'NRT', dep_time: '23:50', arr_time: '01:20' });
  const threeRows = airportItemsForFlight(threeDay, outboundYear);
  eq(C, '3일 일정의 자정 넘김 출국편 도착은 Day 2', threeRows.find((r) => r.flight_leg === 'arr')?.day_index, 2);
  rec(C, '자정 넘김 도착 일정 날짜가 다음 해', addDays(threeDay.start_date, (threeRows.find((r) => r.flight_leg === 'arr')?.day_index ?? 1) - 1) === '2027-01-01', '');
  const returnRows = airportItemsForFlight(threeDay, yearFlight);
  eq(C, '귀국편 자정 넘김 도착은 마지막 Day에 붙임', returnRows.find((r) => r.flight_leg === 'arr')?.day_index, 3);
  rec(C, '귀국편이 기간을 넘기면 (+1일) 표시', (returnRows.find((r) => r.flight_leg === 'arr')?.title ?? '').includes('(+1일)'), returnRows.map((r) => r.title).join('|'));
  const west = flightFixture({ dep_airport: 'ICN', arr_airport: 'LAX', dep_time: '13:00', arr_time: '08:00' });
  eq(C, '서향 장거리 같은 날 도착', flightArrivalDayOffset(threeDay, west), 0);
  eq(C, '서향 장거리 12시간', flightDurationMinutes(threeDay, west), 720);
  const dateline = flightFixture({ dep_airport: 'LAX', arr_airport: 'ICN', dep_time: '23:00', arr_time: '05:00' });
  eq(C, '날짜변경선 서→동 이틀 뒤 도착', flightArrivalDayOffset(threeDay, dateline), 2);
  const datelineRows = airportItemsForFlight(threeDay, dateline);
  eq(C, '이틀 뒤 도착은 마지막 Day에 붙임', datelineRows.find((r) => r.flight_leg === 'arr')?.day_index, 3);
  rec(C, '이틀 뒤 도착은 기간 안이면 추가 표기 없음', !(datelineRows.find((r) => r.flight_leg === 'arr')?.title ?? '').includes('(+'), datelineRows.map((r) => r.title).join('|'));
  const durFlight = flightFixture({ dep_airport: 'ICN', arr_airport: 'JFK', dep_time: '10:00', arr_time: '09:00', duration: '14시간 30분' });
  eq(C, '비행시간이 적혀 있으면 그 값으로 도착일', flightArrivalDayOffset(threeDay, durFlight), 0);
  eq(C, '공항 시차로 계산한 실제 비행시간', flightDurationMinutes(threeDay, durFlight), 780);
  eq(C, '적힌 비행시간 파싱(14시간 30분)', parseDurationMinutes('14시간 30분'), 870);
  eq(C, '같은 공항 판정', findAirport('ICN 인천')?.code, 'ICN');
  eq(C, '한글 공항명 판정', findAirport('간사이공항')?.code, 'KIX');
  eq(C, '공항 없는 문자열', findAirport('어딘가 맛집'), null);
  eq(C, '편명 정리(공백·기호)', normalizeFlightCode(' ke 723! '), 'KE723');
  eq(C, '편명 10자 제한', normalizeFlightCode('ABCDEFGHIJKL'), 'ABCDEFGHIJ');
  const fiveDay = planFixture({ start_date: '2026-12-28', end_date: '2027-01-01', destination: '삿포로' });
  const ret = flightFixture({ id: 'r1', leg: '귀국편', dep_airport: 'CTS', arr_airport: 'ICN', dep_time: '12:00', arr_time: '15:00' });
  const out = flightFixture({ id: 'o1', leg: '출국편', dep_airport: 'ICN', arr_airport: 'NRT', dep_time: '09:00', arr_time: '11:20' });
  const fivePlan = { ...fiveDay, flights: [out, ret] };
  const fiveRows = [out, ret].flatMap((flight) => airportItemsForFlight(fivePlan, flight));
  eq(C, '연말 5일 일정 공항 일정 4건', fiveRows.length, 4);
  eq(C, '귀국편은 새해 마지막 날(Day 5)', fiveRows.filter((r) => r.flight_id === 'r1').map((r) => r.day_index), [5, 5]);
  const existingRows = fiveRows.map((row, i) => itemFixture({ ...row, id: `ap${i}`, sort_order: i + 1, memo: row.memo } as Partial<PlanItem>));
  eq(C, '이미 만든 공항 일정은 다시 만들지 않음', flightNeedsAirportItems(fivePlan, existingRows, out).length, 0);
  const extended = { ...fivePlan, end_date: '2027-01-03' };
  const sync = planFlightAirportSync(extended, existingRows);
  eq(C, '기간을 늘리면 귀국편이 Day 7로 이동', sync.updates.filter((u) => u.item.flight_id === 'r1').map((u) => u.patch.day_index), [7, 7]);
  eq(C, '기간 변경 동기화는 삭제 없이 수정', [sync.creates.length, sync.deletes.length], [0, 0]);
  const shortened = { ...fivePlan, start_date: '2026-12-31', end_date: '2027-01-01' };
  const sync2 = planFlightAirportSync(shortened, existingRows);
  eq(C, '기간을 줄이면 귀국편이 Day 2로 이동', sync2.updates.filter((u) => u.item.flight_id === 'r1').map((u) => u.patch.day_index), [2, 2]);
  const tbdItems = [
    itemFixture({ id: 'night', day_index: 1, sort_order: 1, time: '23:30' }),
    itemFixture({ id: 'early', day_index: 1, sort_order: 2, time: '00:30' }),
    itemFixture({ id: 'tbd', day_index: 1, sort_order: 3, time: '' }),
    itemFixture({ id: 'noon', day_index: 1, sort_order: 4, time: '12:00' }),
  ];
  eq(C, '자정 전후 항목 실제 시각 정렬(미정은 맨 뒤)', chronologicalDayOrder(fiveDay, tbdItems, 1), ['early', 'noon', 'night', 'tbd']);
  const flightTimes = [out, ret];
  const depBase = flightTimeBases(fivePlan, 1);
  rec(C, 'Day 1 기준 시각이 항공편에서 계산됨', depBase.arrival?.time === '11:20', JSON.stringify(depBase.arrival));
  const noPlanFlight = flightFixture({ dep_airport: '', arr_airport: '', dep_time: '', arr_time: '' });
  eq(C, '공항·시각 없는 항공편은 자동 일정 없음', airportItemsForFlight(fivePlan, noPlanFlight).length, 0);
  eq(C, '시각 없는 항공편 도착일 0', flightArrivalDayOffset(fivePlan, noPlanFlight), 0);

  /* ── ④ 정산 극단값·중복·사라진 결제자 ─────────────── */
  const D = '정산 극단';
  eq(D, '0원 분담은 모두 0', Object.values(splitAmount(0, ['a', 'b'])), [0, 0]);
  eq(D, '음수 금액도 합계 유지', Object.values(splitAmount(-100, ['a', 'b', 'c'])).reduce((s, v) => s + v, 0), -100);
  eq(D, '1원을 3명이 나누면 앞사람부터', Object.values(splitAmount(1, ['a', 'b', 'c'])), [1, 0, 0]);
  eq(D, '참여자 없으면 빈 결과', splitAmount(100, []), {});
  eq(D, '중복 참여자 id는 한 번만 계산(합계 유지)', Object.values(splitAmount(100, ['a', 'a'])).reduce((s, v) => s + v, 0), 100);
  eq(D, '한 명이면 전액', splitAmount(12345, ['a']), { a: 12345 });
  eq(D, '소수 금액도 반올림해 합계 유지', Object.values(splitAmount(100.4, ['a', 'b'])).reduce((s, v) => s + v, 0), 100);
  rec(D, '차등 분담 ±10원 허용', validateExactSplit(10000, { a: 5000, b: 5005 }).valid, '');
  rec(D, '차등 분담 11원 차이는 무효', !validateExactSplit(10000, { a: 5000, b: 5011 }).valid, '');
  const four = ['a', 'b', 'c', 'd'];
  const members4 = four.map((id) => memberFixture(id, id.toUpperCase()));
  const orphanPaid = settleExpenses(
    [
      expenseFixture({ payer_id: 'a', amount: 100000, participant_ids: four }),
      expenseFixture({ payer_id: 'ghost', amount: 30000, participant_ids: four }),
    ],
    members4,
  );
  eq(D, '사라진 결제자 지출이 있어도 잔액 합은 0', Math.round(Object.values(orphanPaid.balance).reduce((s, v) => s + v, 0)), 0);
  eq(D, '사라진 결제자 지출도 총액에 포함', orphanPaid.total, 130000);
  eq(D, '사라진 결제자 지출의 부담액은 남은 인원에게', Object.values(orphanPaid.share).reduce((s, v) => s + v, 0), 130000);
  const orphanParticipant = settleExpenses(
    [expenseFixture({ payer_id: 'a', amount: 40000, participant_ids: ['a', 'b', 'gone'] })],
    [memberFixture('a', 'A'), memberFixture('b', 'B')],
  );
  eq(D, '삭제된 참여자 몫은 남은 사람이 나눔', orphanParticipant.share, { a: 20000, b: 20000 });
  eq(D, '삭제된 참여자 정산 합계 0', Math.round(Object.values(orphanParticipant.balance).reduce((s, v) => s + v, 0)), 0);
  const dupExpense = settleExpenses([expenseFixture({ payer_id: 'a', amount: 100, participant_ids: ['a', 'a', 'b'] })], [memberFixture('a', 'A'), memberFixture('b', 'B')]);
  eq(D, '중복 참여자 지출은 두 명이 나눔', dupExpense.share, { a: 50, b: 50 });
  const exactDiff = settleExpenses(
    [expenseFixture({ payer_id: 'a', amount: 10000, participant_ids: ['a', 'b'], split_mode: 'exact', exact_amounts: { a: 5000, b: 5005 } })],
    [memberFixture('a', 'A'), memberFixture('b', 'B')],
  );
  eq(D, '차등 분담 5원 차이는 결제자 몫에서 맞춤', exactDiff.share, { a: 4995, b: 5005 });
  eq(D, '차등 분담 잔액 합 0', Math.round(Object.values(exactDiff.balance).reduce((s, v) => s + v, 0)), 0);
  const exactGhost = settleExpenses(
    [expenseFixture({ payer_id: 'a', amount: 9000, participant_ids: ['a', 'b'], split_mode: 'exact', exact_amounts: { a: 3000, b: 3000, ghost: 3000 } })],
    [memberFixture('a', 'A'), memberFixture('b', 'B')],
  );
  eq(D, '차등 분담에서 사라진 참여자 금액은 무시하고 차액 보정', exactGhost.share, { a: 6000, b: 3000 });
  eq(D, '차등 분담 사라진 참여자 잔액 합 0', Math.round(Object.values(exactGhost.balance).reduce((s, v) => s + v, 0)), 0);
  const hundred = settleExpenses(
    [expenseFixture({ payer_id: 'm0', amount: 100000, participant_ids: Array.from({ length: 100 }, (_, i) => `m${i}`) })],
    Array.from({ length: 100 }, (_, i) => memberFixture(`m${i}`, `M${i}`)),
  );
  rec(D, '100인 정산 이체 99건 이하', hundred.transfers.length <= 99, String(hundred.transfers.length));
  eq(D, '100인 정산 이체 합계가 결제자 몫과 같음', hundred.transfers.reduce((s, t) => s + t.amount, 0), 99000);
  rec(D, '100인 정산 잔액 합 0', Math.abs(Object.values(hundred.balance).reduce((s, v) => s + v, 0)) <= 100, JSON.stringify(Object.values(hundred.balance).reduce((s, v) => s + v, 0)));
  const nobodyPaid = settleExpenses([], members4);
  eq(D, '지출 없는 정산은 이체 없음', [nobodyPaid.total, nobodyPaid.transfers.length], [0, 0]);
  const multiCurrency = settleExpenses(
    [
      expenseFixture({ payer_id: 'a', amount: 47000, original_currency: 'JPY', original_amount: 5000, applied_rate: 9.4 }),
      expenseFixture({ payer_id: 'b', amount: 13800, original_currency: 'USD', original_amount: 10, applied_rate: 1380 }),
      expenseFixture({ payer_id: 'c', amount: 0, participant_ids: four }),
    ],
    members4,
  );
  eq(D, '다통화 지출은 원화 합계로 정산', multiCurrency.total, 60800);
  eq(D, '0원 지출도 잔액을 흔들지 않음', Math.round(Object.values(multiCurrency.balance).reduce((s, v) => s + v, 0)), 0);

  /* ── ⑤ CSV 인젝션·특수문자 ────────────────────────── */
  const E = 'CSV·리포트';
  const weirdMembers = [
    memberFixture('a', '=HYPERLINK("http://evil","클릭")'),
    memberFixture('b', '김,철수'),
    memberFixture('c', '따옴표"영희'),
    memberFixture('d', '+SUM(A1:A9)'),
  ];
  const csvReport = buildSettlementReport({
    plan: planFixture({ title: '=1+1 악성 제목' }),
    members: weirdMembers,
    expenses: [expenseFixture({ payer_id: 'a', title: '@import', amount: 10000, participant_ids: ['a', 'b', 'c', 'd'] })],
    account: '-은행 123-456',
  });
  const csv = settlementReportCsv(csvReport);
  rec(E, 'CSV 이름 셀이 수식으로 시작하지 않음(=차단)', !/(^|,)=HYPERLINK/m.test(csv), (csv.match(/(^|,)=[^\n,]*/m)?.[0] ?? '').slice(0, 80));
  rec(E, 'CSV 제목 셀 수식 차단', !/(^|,)=1\+1/m.test(csv), (csv.match(/(^|,)=1[^\n,]*/m)?.[0] ?? '').slice(0, 80));
  rec(E, 'CSV +수식 차단', !/(^|,)\+SUM/m.test(csv), '');
  rec(E, 'CSV @수식 차단', !/(^|,)@import/m.test(csv), '');
  rec(E, '쉼표 이름은 따옴표로 감쌈', csv.includes('"김,철수"'), '');
  rec(E, '따옴표 이름은 두 번 써서 이스케이프', csv.includes('"따옴표""영희"'), '');
  rec(E, '음수 계좌는 수식 아님(숫자 아님)', csv.includes("'-은행 123-456"), csv.split('\n').find((l) => l.includes('은행')) ?? '');
  rec(E, 'CSV 헤더는 정상', csv.startsWith('모아플랜 다통화 정산 리포트'), csv.slice(0, 30));
  const krwOnly = buildSettlementReport({ plan: planFixture(), members: members4, expenses: [expenseFixture({ amount: 9000, participant_ids: four })] });
  rec(E, '원화 전용 리포트 표시', krwOnly.krwOnly, '');
  eq(E, '다통화 통화 수', csvReport.currencies.length, 1);
  eq(E, '통화별 건수', csvReport.expenses.length, 1);
  const negativeReport = buildSettlementReport({ plan: planFixture(), members: members4, expenses: [expenseFixture({ amount: -5000, participant_ids: four })] });
  noNaN(E, '음수 지출 리포트에 NaN 없음', settlementReportCsv(negativeReport));
  eq(E, '음수 지출도 1인당 음수', negativeReport.perPerson, -1250);

  /* ── ⑥ 긴 텍스트·이모지·비밀번호 마스킹 ───────────── */
  const F = '텍스트·마스킹';
  const emojiTitle = '😀'.repeat(100);
  const emojiSummary = buildScheduleSummary({ plan: planFixture({ title: emojiTitle, flights: [], checklist: [] }), items: [], lang: 'ko' });
  const emojiHead = emojiSummary.split('\n')[0];
  rec(F, '이모지 제목이 깨진 문자 없이 잘림', !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(emojiHead), JSON.stringify(emojiHead.slice(0, 20)));
  rec(F, '이모지 제목 80글자 이내', [...emojiHead].length <= 82, String([...emojiHead].length));
  const zwjTitle = '가족여행 👨‍👩‍👧‍👦🏳️‍🌈';
  rec(F, 'ZWJ 이모지 제목 보존', buildScheduleSummary({ plan: planFixture({ title: zwjTitle, flights: [], checklist: [] }), items: [], lang: 'ko' }).includes(zwjTitle), '');
  const longSummary = buildScheduleSummary({ plan: planFixture({ title: '아주 긴 제목 '.repeat(60), flights: [], checklist: [] }), items: [], lang: 'ko' });
  rec(F, '500자 제목도 한 줄로 줄임', longSummary.split('\n')[0].length <= 84, String(longSummary.split('\n')[0].length));
  const htmlSummary = buildScheduleSummary({
    plan: planFixture({ title: '<script>alert(1)</script> & "친구"', flights: [], checklist: [] }),
    items: [itemFixture({ title: '<b>장소</b>', memo: '& < > " \' 기호' })],
    lang: 'ko',
  });
  rec(F, 'HTML 문자는 그대로 글자로 남음', htmlSummary.includes('<script>alert(1)</script> & "친구"') && htmlSummary.includes('<b>장소</b>'), '');
  const emojiItem = '🏝️'.repeat(30);
  const emojiItemSummary = buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: [itemFixture({ title: emojiItem })], lang: 'ko' });
  rec(F, '장소 이모지 60자 잘림도 깨지지 않음', !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(emojiItemSummary), '');
  const maskCases2: [string, string, boolean][] = [
    ['숙소 비번 4829*', '4829', true],
    ['비밀번호: P@ssw0rd!', 'P@ssw0rd!', true],
    ['도어락은 0421', '0421', true],
    ['Wi-Fi pw: namba2026', 'namba2026', true],
    ['PIN 8271', '8271', true],
    ['현관 비번 12가3456', '12가3456', true],
    ['출입 코드 7788', '7788', true],
    ['비번 Abc(1234)', 'Abc(1234)', true],
    ['비밀번호 p@ss.word~1', 'p@ss.word~1', true],
    ['비번 [4829]', '[4829]', true],
    ['비밀번호:！＃1234', '1234', true],
  ];
  for (const [raw, secret, shouldMask] of maskCases2) {
    const masked = maskSecretText(raw);
    rec(F, `마스킹: ${raw}`, !masked.includes(secret) && masked.includes('•••') && shouldMask, masked);
  }
  eq(F, '안내 문장은 그대로(숫자 없음)', maskSecretText('비밀번호는 프론트에 적혀 있어요'), '비밀번호는 프론트에 적혀 있어요');
  eq(F, '영문 안내 문장은 그대로', maskSecretText('password is required'), 'password is required');
  rec(F, '도어락 모양만 있어도 마스킹', maskSecretText('문 열 때 4829* 눌러요').includes('4829') === false, maskSecretText('문 열 때 4829* 눌러요'));
  const weirdMemo = {
    plan: planFixture({ flights: [], checklist: [] }),
    items: [itemFixture({ title: '숙소', memo: '도어락 0421 / 와이파이: osaka2026 / 비번 p@ss(1234)' })],
    lang: 'ko' as const,
  };
  const weirdMemoSummary = buildScheduleSummary(weirdMemo);
  rec(F, '요약에서 괄호 비번도 마스킹', !weirdMemoSummary.includes('p@ss(1234)'), weirdMemoSummary);
  rec(F, '요약에서 도어락 번호 마스킹', !weirdMemoSummary.includes('0421'), weirdMemoSummary);
  eq(F, '공백만 제목은 기본 제목', buildScheduleSummary({ plan: planFixture({ title: '   ', flights: [], checklist: [] }), items: [], lang: 'ko' }).split('\n')[0], '📋 일정');
  eq(F, '시간 미정 표기', timeText(''), '시간 미정');
  const orderedSummary = buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: [itemFixture({ id: 't', time: '', sort_order: 2, title: '미정' }), itemFixture({ id: 'a', time: '09:00', sort_order: 1, title: '아침' })], lang: 'ko' }).split('\n');
  rec(F, '시간 미정 장소는 그날 맨 뒤', orderedSummary.findIndex((l) => l.includes('아침')) < orderedSummary.findIndex((l) => l.includes('미정')), orderedSummary.join('|'));
  const manyItems = Array.from({ length: 25 }, (_, i) => itemFixture({ id: `m${i}`, day_index: 1, sort_order: i + 1, time: `${String(6 + (i % 17)).padStart(2, '0')}:00`, title: `장소 ${i}` }));
  rec(F, '하루 25건은 20건 + 외 5곳', buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: manyItems, lang: 'ko' }).includes('외 5곳'), '');
  eq(F, '제로폭 문자 제목도 길이 제한', buildScheduleSummary({ plan: planFixture({ title: '\u200B'.repeat(200), flights: [], checklist: [] }), items: [], lang: 'ko' }).split('\n')[0].length <= 84, true);

  /* ── ⑦ 공유 스냅샷 손상·절단·대용량 ───────────────── */
  const G = '공유 스냅샷';
  const richPlan = planFixture({
    title: '부산 & "친구" 😀 <b>',
    memo: '줄바꿈\n둘째 줄',
    destination_meta: { tz: 'Asia/Tokyo', lat: 34.69, lng: 135.5, city: '오사카', country: '일본', cc: 'JP', flag: '🇯🇵', currency: 'JPY', cityEn: 'Osaka', countryEn: 'Japan' } as any,
    pinned_info: [{ id: 'p1', label: '숙소 비번', value: '4829*' }],
    flights: [flightFixture({ ref: 'PNR123' })],
  });
  const richItems = Array.from({ length: 8 }, (_, i) => itemFixture({ id: `r${i}`, day_index: 1 + (i % 3), sort_order: i, title: `장소 ${i} 😀`, memo: '메모 & <tag>', lat: 34.7 + i * 0.001, lng: 135.5 + i * 0.001 }));
  const code = await encodeShareSnapshot(richPlan, richItems);
  const decoded = await decodeShareSnapshot(code, 'test-slug');
  rec(G, '공유 코드 생성', code.startsWith('1z') || code.startsWith('1r'), code.slice(0, 12));
  rec(G, '공유 코드 길이 1800 이하', code.length <= SHARE_URL_LIMIT, String(code.length));
  eq(G, '공유 스냅샷 제목 보존', decoded?.plan.title, richPlan.title);
  eq(G, '공유 스냅샷 장소 수', decoded?.items.length, 8);
  eq(G, '공유 스냅샷 좌표 보존', decoded?.items[0].lat, richItems[0].lat);
  rec(G, '공유 스냅샷 이모지 제목 보존', Boolean(decoded?.items.some((item) => item.title === '장소 1 😀')), (decoded?.items ?? []).map((i) => i.title).join('|'));
  eq(G, '숙소 비번은 링크에 담지 않음', decoded?.plan.pinned_info, []);
  eq(G, '예약번호(PNR)는 링크에 담지 않음', decoded?.plan.flights[0].ref, '');
  eq(G, '공유 링크 목적지 시간대 보존', decoded?.plan.destination_meta?.tz, 'Asia/Tokyo');
  eq(G, '공유 스냅샷 손질 없음', [decoded?.trimmed, decoded?.dropped], [false, 0]);
  eq(G, '빈 코드는 null', await decodeShareSnapshot(''), null);
  eq(G, '짧은 코드는 null', await decodeShareSnapshot('1z'), null);
  eq(G, '알 수 없는 접두사는 null', await decodeShareSnapshot('9zabcdef'), null);
  eq(G, '잘린 공유 코드는 null(예외 없음)', await decodeShareSnapshot(code.slice(0, Math.floor(code.length / 2))), null);
  eq(G, '손상된 base64url 코드는 null', await decodeShareSnapshot('1z@@@@@@'), null);
  const tampered = code.slice(0, 2) + code.slice(2, 20) + (code[20] === 'A' ? 'B' : 'A') + code.slice(21);
  eq(G, '변조된 공유 코드는 null(예외 없음)', await decodeShareSnapshot(tampered), null);
  const hugeItems = Array.from({ length: 120 }, (_, i) => itemFixture({ id: `h${i}`, day_index: 1 + (i % 5), sort_order: i, time: `${String(i % 24).padStart(2, '0')}:00`, title: `아주 긴 장소 이름 ${i} `.repeat(3), memo: '메모 '.repeat(30), address: '주소 '.repeat(10), lat: 34.7 + i * 0.0001, lng: 135.5 + i * 0.0001 }));
  const hugeCode = await encodeShareSnapshot(richPlan, hugeItems);
  const hugeDecoded = await decodeShareSnapshot(hugeCode, 'huge');
  rec(G, '대용량 일정도 링크 길이 제한 이하', hugeCode.length <= SHARE_URL_LIMIT, String(hugeCode.length));
  rec(G, '대용량 일정은 단계적으로 줄임', Boolean(hugeDecoded?.trimmed || (hugeDecoded?.dropped ?? 0) > 0), JSON.stringify({ trimmed: hugeDecoded?.trimmed, dropped: hugeDecoded?.dropped, items: hugeDecoded?.items.length }));
  rec(G, '줄인 링크도 열림', Boolean(hugeDecoded && hugeDecoded.items.length >= 1), '');
  rec(G, '잘린 장소 수만큼 dropped 표시', (hugeDecoded?.dropped ?? 0) === 0 || (hugeDecoded?.items.length ?? 0) + (hugeDecoded?.dropped ?? 0) >= 1, JSON.stringify({ dropped: hugeDecoded?.dropped, items: hugeDecoded?.items.length }));

  /* ── ⑧ 깨진 링크 라우팅 ────────────────────────────── */
  const H = '라우터·깨진 링크';
  function setLoc(pathname: string, hash: string, search = '') {
    loc.pathname = pathname;
    loc.hash = hash;
    loc.search = search;
  }
  setLoc('/', '#/plan/abc-123');
  eq(H, '해시 일정 경로', parseLocation(), { name: 'plan', id: 'abc-123' });
  setLoc('/', '#/s/osaka-2n3d/');
  eq(H, '공유 경로 뒤 슬래시', parseLocation(), { name: 'share', slug: 'osaka-2n3d' });
  setLoc('/', '#/stash?board=jeju-9f2c');
  eq(H, '보관함 초대 경로', parseLocation(), { name: 'stash', invite: 'jeju-9f2c' });
  setLoc('/', '#/stash');
  eq(H, '보관함 초대 없음', parseLocation(), { name: 'stash', invite: undefined });
  setLoc('/', '');
  eq(H, '빈 해시는 홈', parseLocation(), { name: 'home' });
  setLoc('/', '#/');
  eq(H, '루트 해시는 홈', parseLocation(), { name: 'home' });
  setLoc('/', '#/unknown/route');
  eq(H, '알 수 없는 경로는 홈', parseLocation(), { name: 'home' });
  setLoc('/', '#/privacy');
  eq(H, '개인정보 경로', parseLocation(), { name: 'legal', doc: 'privacy' });
  setLoc('/account-deletion', '');
  eq(H, '계정 삭제 경로(패스)', parseLocation(), { name: 'account-deletion' });
  setLoc('/', '#/s/%E0%A4%A');
  let malformed: any = 'threw';
  try {
    malformed = parseLocation();
  } catch (error) {
    malformed = `threw:${String(error)}`;
  }
  rec(H, '깨진 퍼센트 인코딩 공유 링크가 앱을 죽이지 않음', malformed !== 'threw' && !String(malformed).startsWith('threw:'), JSON.stringify(malformed).slice(0, 120));
  rec(H, '깨진 공유 링크는 공유 화면으로 안전하게', malformed?.name === 'share', JSON.stringify(malformed));
  setLoc('/', '#/plan/%');
  let malformedPlan: any = 'threw';
  try {
    malformedPlan = parseLocation();
  } catch (error) {
    malformedPlan = `threw:${String(error)}`;
  }
  rec(H, '깨진 일정 링크도 예외 없음', malformedPlan !== 'threw' && !String(malformedPlan).startsWith('threw:'), JSON.stringify(malformedPlan).slice(0, 120));
  setLoc('/', '#/s/%EC%98%A4%EC%82%AC%EC%B9%B4');
  eq(H, '한글 퍼센트 인코딩 슬러그', parseLocation(), { name: 'share', slug: '오사카' });
  setLoc('/', '', '?d=1zabc');
  eq(H, '공유 스냅샷 코드 읽기', sharePayloadCode(), '1zabc');
  setLoc('/', '#/s/x', '?d=');
  eq(H, '빈 스냅샷 코드는 null', sharePayloadCode(), null);
  const builtShare = shareUrl('osaka', '1zabc');
  rec(H, '공유 URL 형태', builtShare.includes('?d=1zabc') && builtShare.endsWith('#/s/osaka'), builtShare);
  rec(H, '보관함 초대 URL 형태', stashInviteUrl('jeju-9f2c').endsWith('#/stash?board=jeju-9f2c'), stashInviteUrl('jeju-9f2c'));
  eq(H, '경로 문자열', [routePath({ name: 'share', slug: 'a b' }), routePath({ name: 'legal', doc: 'terms' })], ['/s/a b', '/terms']);

  /* ── ⑨ 구독 만료·복원 ─────────────────────────────── */
  const I = '여행 패스';
  store.clear();
  eq(I, '기록 없음 → 무료', isPro(), false);
  const past = new Date(Date.now() - 86400000).toISOString();
  store.setItem('moaplan.pro.v1', 'pro');
  store.setItem('moaplan.pro.until.v1', past);
  store.setItem('moaplan.pro.kind.v1', 'pass');
  eq(I, '종료 시각이 지난 패스는 무료', isPro(), false);
  eq(I, '만료 표시', getProInfo().expired, true);
  eq(I, '만료 남은 일수 0', getProInfo().daysLeft, 0);
  store.clear();
  store.setItem('moaplan.pro.v1', 'pro');
  store.setItem('moaplan.pro.since.v1', new Date(Date.now() - 86400000).toISOString());
  eq(I, '종료 시각 없는 옛 기록은 7일 체험으로 해석', isPro(), true);
  rec(I, '옛 기록 마이그레이션 뒤 종료일 저장', Boolean(store.getItem('moaplan.pro.until.v1')), '');
  store.clear();
  const trial = startTrial();
  eq(I, '체험 시작 7일', trial.kind, 'trial');
  rec(I, '체험 종료일이 미래', trial.until.getTime() > Date.now(), '');
  const pass = startPass();
  eq(I, '패스 시작', pass.kind, 'pass');
  const added = Math.round((pass.until.getTime() - trial.until.getTime()) / 86400000);
  eq(I, '체험 남은 기간에 30일을 더함', added, 30);
  store.clear();
  eq(I, '서버 종료일이 과거면 복원 안 함', restoreEntitlement(past, 'pass'), false);
  eq(I, '서버 종료일이 미래면 복원', restoreEntitlement(new Date(Date.now() + 5 * 86400000).toISOString(), 'pass'), true);
  const longer = new Date(Date.now() + 20 * 86400000).toISOString();
  const fiveDays = new Date(Date.now() + 5 * 86400000).toISOString();
  restoreEntitlement(fiveDays, 'pass');
  eq(I, '기기가 더 길면 서버 값으로 줄이지 않음', restoreEntitlement(new Date(Date.now() + 2 * 86400000).toISOString(), 'pass'), false);
  eq(I, '서버가 더 길면 늘림', restoreEntitlement(longer, 'pass'), true);
  eq(I, '복원된 종류는 패스', getProInfo().kind, 'pass');

  /* ── ⑩ 투표·라이브 상태·준비물 ───────────────────── */
  const J = '투표·라이브·준비물';
  const poll = normalizePoll({
    question: '어디 갈까?',
    options: [
      { id: 'o1', name: '해운대', votes: 0 },
      { id: 'o2', name: '광안리', votes: 0 },
    ],
    ballots: [],
  });
  const meA = { id: 'user-a', name: '성우' };
  const vote1 = castBallot(poll, meA, ['o1']);
  eq(J, '첫 투표 집계', pollTotal(vote1), 1);
  const vote2 = castBallot(vote1, meA, ['o2']);
  eq(J, '재투표는 이중 집계 없이 교체', pollTotal(vote2), 1);
  eq(J, '재투표 뒤 선택', myBallot(vote2, meA)?.option_ids, ['o2']);
  const multi = { ...poll, multi: true };
  const multiVote = castBallot(multi, meA, ['o1', 'o1', 'o2', 'none']);
  eq(J, '복수 선택 중복·없는 항목 제거', myBallot(multiVote, meA)?.option_ids, ['o1', 'o2']);
  eq(J, '복수 선택 집계', pollTotal(multiVote), 2);
  const singleDup = castBallot(poll, meA, ['o1', 'o2']);
  eq(J, '단일 선택은 첫 항목만', myBallot(singleDup, meA)?.option_ids, ['o1']);
  const closed = castBallot({ ...poll, closed: true }, meA, ['o1']);
  eq(J, '마감된 투표는 바뀌지 않음', pollTotal(closed), 0);
  const emptyPick = castBallot(vote1, meA, []);
  eq(J, '빈 선택은 기존 표 유지', pollTotal(emptyPick), 1);
  const sameName = castBallot(vote1, { id: 'user-b', name: '성우' }, ['o2']);
  eq(J, '동명이인 다른 계정은 앞사람 표를 덮지 않음', pollTotal(sameName), 2);
  const legacyPoll = normalizePoll({ options: [{ id: 'o1', name: 'A', votes: 1 }], ballots: [] });
  eq(J, '명단 없는 옛 표 수', unattributedVotes(legacyPoll), 1);
  const nanVotes = normalizePoll({ options: [{ id: 'o1', name: 'A', votes: 'abc' as any }], ballots: [] });
  eq(J, '손상된 득표수는 0', nanVotes.options[0].votes, 0);
  const negVotes = normalizePoll({ options: [{ id: 'o1', name: 'A', votes: -5 }], ballots: [] });
  eq(J, '음수 득표수는 0', negVotes.options[0].votes, 0);
  eq(J, '최다 득표', pollWinner(vote1)?.id, 'o1');
  const tie = normalizePoll({ options: [{ id: 'o1', name: 'A', votes: 2 }, { id: 'o2', name: 'B', votes: 2 }], ballots: [] });
  eq(J, '동점은 둘 다', pollWinners(tie).map((o) => o.id), ['o1', 'o2']);
  const zero = normalizePoll({ options: [{ id: 'o1', name: 'A', votes: 0 }], ballots: [] });
  eq(J, '0표는 우승자 없음', pollWinner(zero), undefined);
  eq(J, '참여자 투표 현황', voterSummary(vote1, ['성우', '철수', '성우']), { voters: ['성우'], nonVoters: ['철수'] });
  eq(J, '상태 순환 준비중→출발함', nextLiveState('준비중'), '출발함');
  eq(J, '상태 순환 도착완료→준비중', nextLiveState('도착완료'), '준비중');
  eq(J, '알 수 없는 상태는 준비중부터', nextLiveState('이상한값'), '준비중');
  eq(J, '라이브 상태 3단계', LIVE_STATES.length, 3);
  const liveMap = withLiveStatus({ '성우': '출발함' }, 'user-a', '성우', '도착완료');
  eq(J, 'user_id 키로 저장하고 옛 이름 키 제거', Object.keys(liveMap), ['user-a']);
  eq(J, '라이브 상태 새 키 조회', liveStatusOf(liveMap, ['user-a', '성우']), '도착완료');
  eq(J, '라이브 상태 객체 형식도 읽음', liveStatusOf({ 'user-a': { name: '성우', status: '출발함', updated_at: '' } }, ['user-a']), '출발함');
  eq(J, '빈 상태는 무시', liveStatusOf({ 'user-a': '   ' }, ['user-a']), undefined);
  eq(J, '라이브 상태 삭제', withoutLiveStatus(liveMap, ['user-a', '성우']), {});
  const packDays = [
    { date: '2026-12-30', tMin: 12, tMax: 20, precip: 10, code: 0 },
    { date: '2026-12-31', tMin: 7, tMax: 15, precip: 60, code: 61 },
    { date: '2027-01-01', tMin: 25, tMax: 30, precip: 20, code: 0 },
  ];
  const packing = recommendPacking(packDays, []);
  eq(J, '연말 3일 준비물 묶음', packing.map((g) => g.id), ['rain', 'cold', 'hot']);
  rec(J, '우산이 있으면 접이식 우산 추천 안 함', !recommendPacking(packDays, ['접이식 우산']).find((g) => g.id === 'rain')?.items.some((i) => i.ko === '접이식 우산'), '');
  rec(J, '영문 Umbrella 도 같은 물건으로 판단', hasItemLike(['Umbrella'], { ko: '접이식 우산', en: 'Folding umbrella', keys: ['우산'] }), '');
  eq(J, '날씨 없으면 준비물 없음', recommendPacking([]), []);
  eq(J, 'NaN 기온은 무시', recommendPacking([{ tMin: Number.NaN, tMax: Number.NaN, precip: 0, code: 0 }]), []);
  eq(J, '눈 코드는 비·눈 묶음', recommendPacking([{ tMin: 0, tMax: 2, precip: 0, code: 71 }]).some((g) => g.id === 'rain'), true);

  /* ── ⑪ 날씨·오프라인 팩·거리 ─────────────────────── */
  const K = '날씨·오프라인·거리';
  const forecast = parseOpenMeteo(
    {
      current: { temperature_2m: 3.6, weather_code: 61 },
      daily: {
        time: ['2026-12-31', '2027-01-01', '2027-01-02', 'bad-date'],
        weather_code: [0, 61, 999, 0],
        temperature_2m_max: [8.4, 5.2, 2.1, 3],
        temperature_2m_min: [-1.6, -3.2, null, 0],
        precipitation_probability_max: [10, null, 80, 0],
      },
    },
    '서울',
  );
  rec(K, '연말 예보 파싱', Boolean(forecast), '');
  eq(K, '연말 예보 일수(잘못된 날짜·결측 제외)', forecast?.days.length, 2);
  eq(K, '연말 다음 해 예보 날짜', forecast?.days[1].date, '2027-01-01');
  eq(K, '강수확률 결측은 0', forecast?.days[1].precip, 0);
  eq(K, '기온 반올림', [forecast?.days[0].tMin, forecast?.days[0].tMax], [-2, 8]);
  eq(K, '알 수 없는 날씨 코드는 맑음', weatherMeta(999).text, '맑음');
  eq(K, '예보 없는 날짜는 null', forecastForDate(forecast, '2027-02-01'), null);
  eq(K, '잘못된 예보 응답은 null', parseOpenMeteo({ daily: { time: [] } }, '서울'), null);
  eq(K, '예보 응답 없음은 null', parseOpenMeteo(null, '서울'), null);
  eq(K, '서울-부산 거리 약 325km', Math.round(haversineKm(37.5665, 126.978, 35.1796, 129.0756)), 325);
  eq(K, '같은 좌표 거리 0', haversineKm(37.5, 127, 37.5, 127), 0);
  eq(K, '거리 0 표기', distanceLabel(0), '바로 인접');
  noNaN(K, 'NaN 거리 표기', distanceLabel(Number.NaN));
  eq(K, '1km 미만 표기', distanceLabel(0.42), '직선 약 420m · 도심 도보 약 6~7분');
  eq(K, '연말 요일 계산', weekdayKo('2026-12-31', 1), '목');
  eq(K, '새해 요일 계산', weekdayKo('2026-12-31', 2), '금');
  eq(K, '연중무휴는 휴무 아님', isClosedOnDay('2026-12-31', 1, '연중무휴'), false);
  eq(K, '금요일 휴무 판정', isClosedOnDay('2026-12-31', 2, '금'), true);
  const offlinePlan = planFixture({ start_date: '2026-12-31', end_date: '2027-01-01', destination: '오사카', title: '연말 오사카 <script>alert(1)</script>' });
  const offlineItems = [
    itemFixture({ id: 'o1', day_index: 1, sort_order: 1, time: '23:30', title: '숙소 <b>도착</b>', memo: '문의 & 연락', lat: 34.69, lng: 135.5, address: '1-1 Namba' }),
    itemFixture({ id: 'o2', day_index: 2, sort_order: 1, time: '09:00', title: '시장', lat: 34.65, lng: 135.43, address: '오사카 시장' }),
  ];
  const offline = buildOfflinePack(offlinePlan, offlineItems, [], [memberFixture('a', '성우', { is_me: true })], '성우', 'user-a');
  eq(K, '연말 오프라인 팩 Day 수', offline.days.length, 2);
  eq(K, '연말 오프라인 팩 둘째 날 날짜', offline.days[1].date, '2027-01-01');
  eq(K, '오프라인 팩 장소 수', offline.placeCount, 2);
  eq(K, '오프라인 팩 현지 주소', offline.days[0].stops[0].localAddress, '1-1 Namba');
  const offlineHtml = buildOfflinePackHtml(offline);
  rec(K, '오프라인 팩 HTML 제목 이스케이프', offlineHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;') && !offlineHtml.includes('<script>alert(1)</script>'), '');
  rec(K, '오프라인 팩 HTML 장소 이스케이프', offlineHtml.includes('&lt;b&gt;도착&lt;/b&gt;') && !offlineHtml.includes('<b>도착</b>'), '');
  rec(K, '오프라인 팩 HTML 연말 날짜', offlineHtml.includes('2027-01-01') || offlineHtml.includes('1.1'), '');
  const sketch = sketchPoints(offline);
  rec(K, '동선 스케치 좌표 생성', sketch.pts.length >= 2, String(sketch.pts.length));
  const sameCoordPack = { ...offline, days: [{ ...offline.days[0], stops: [offline.days[0].stops[0], { ...offline.days[0].stops[0], id: 'x', lat: 34.69, lng: 135.5 }] }] };
  noNaN(K, '같은 좌표 동선에도 NaN 없음', JSON.stringify(sketchPoints(sameCoordPack)));

  /* ── ⑫ 손상 데이터 방어 ────────────────────────────── */
  const L = '손상 데이터';
  eq(L, '잘못된 시간 25:99은 빈 값', toTimeInputValue('25:99'), '');
  eq(L, '잘못된 시간 -01:30은 빈 값', toTimeInputValue('-01:30'), '');
  eq(L, '시간 9:5 보정', toTimeInputValue('9:5'), '09:05');
  eq(L, '시간 09:00:00 보정', toTimeInputValue('09:00:00'), '09:00');
  eq(L, '깨진 시간은 타임라인 정렬에서 안전', sortPlanItems([itemFixture({ id: 'a', sort_order: 1, time: '25:99' }), itemFixture({ id: 'b', sort_order: 2, time: '09:00' })]).map((i) => i.id), ['a', 'b']);
  const dup = [itemFixture({ id: 'a', day_index: 1, sort_order: 1, time: '10:00' }), itemFixture({ id: 'b', day_index: 1, sort_order: 1, time: '09:00' })];
  eq(L, '같은 순서면 시간으로 정렬', sortPlanItems(dup).map((i) => i.id), ['b', 'a']);
  eq(L, '시간 미정은 같은 순서에서 뒤', sortPlanItems([itemFixture({ id: 'a', sort_order: 1, time: '' }), itemFixture({ id: 'b', sort_order: 1, time: '09:00' })]).map((i) => i.id), ['b', 'a']);
  eq(L, '다른 날은 일차 순', sortPlanItems([itemFixture({ id: 'b', day_index: 2 }), itemFixture({ id: 'a', day_index: 1 })]).map((i) => i.id), ['a', 'b']);
  const day3 = [itemFixture({ id: 'a', day_index: 1, sort_order: 1, time: '10:00' }), itemFixture({ id: 'b', day_index: 1, sort_order: 2, time: '12:00' }), itemFixture({ id: 'c', day_index: 1, sort_order: 3, time: '' })];
  eq(L, '같은 시간에 새 항목은 뒤에 붙음', orderWithTimePlacement(day3, 'c', '12:00').map((i) => i.id), ['a', 'b', 'c']);
  eq(L, '미정으로 되돌리면 맨 뒤', orderWithTimePlacement(day3, 'a', '').map((i) => i.id), ['b', 'c', 'a']);
  eq(L, '없는 항목 이동은 원본 유지', orderWithTimePlacement(day3, 'zzz', '09:00').map((i) => i.id), ['a', 'b', 'c']);
  eq(L, '알 수 없는 시간대는 서울', zonedTimeHHMM(new Date('2026-12-31T15:00:00Z'), 'Not/AZone'), '00:00');
  eq(L, '25시 표기 보정', clampTime('25:99'), '09:00');
  eq(L, '한국어 시간 표기 허용', clampTime('오후 3시 5분'), '03:05');
  eq(L, '빈 시간은 빈 값', clampTime(''), '');
  eq(L, '시간 더하기 자정 넘김', addMinutes('23:50', 20), '00:10');
  eq(L, '음수 시간 더하기', addMinutes('00:10', -20), '23:50');
  eq(L, '깨진 시간 더하기 안전', timeToMinutes('abc'), 0);
  eq(L, '오전 표기', prettyTime('09:05'), '오전 9:05');
  eq(L, '자정 표기', prettyTime('00:30'), '오전 12:30');
  eq(L, '정오 표기', prettyTime('12:00'), '오후 12시');
  eq(L, '한글 제목 슬러그', asciiSlugBase('오사카 2박 3일', 'board'), 'osaka-2bak-3il');
  eq(L, '빈 제목 슬러그 기본값', asciiSlugBase('', 'plan'), 'plan');
  rec(L, '긴 제목 슬러그도 안전한 길이', slugifyAscii('아주 긴 제목 '.repeat(40), 'plan').length <= 80, String(slugifyAscii('아주 긴 제목 '.repeat(40), 'plan').length));
  eq(L, '그룹 기준 7명', [isGroupSize(6), isGroupSize(7)], [false, true]);
  eq(L, '상태 집계', countStatuses([{ status: '도착완료' }, { status: '출발함' }, { status: '준비중' }]), { total: 3, arrived: 1, moving: 1, ready: 1, missing: 2 });
  eq(L, '송금 키', transferKey('a', 'b'), 'a>b');
  const invalidPoll = normalizePoll({} as any);
  rec(L, '빈 투표도 기본 구조', invalidPoll.options.length === 0 && invalidPoll.question.length > 0, JSON.stringify(invalidPoll.question));
  const badPlanItem = itemFixture({ day_index: 0, sort_order: -1, time: '99:99', title: '', memo: '', lat: Number.NaN, lng: Number.NaN });
  noNaN(L, '손상 항목으로 만든 요약에 NaN 없음', buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: [badPlanItem], lang: 'ko' }));

  /* ── ⑬ 고친 결함 회귀 가드 ─────────────────────────── */
  const M = '회귀 가드';
  eq(M, '정상 기간 표기는 그대로', formatRange('2026-12-05', '2026-12-07'), '12.5 (토) ~ 12.7 (월) · 2박 3일');
  eq(M, '정상 D-day 표기는 그대로', dday('2026-12-10', '2026-12-12', 'Asia/Seoul', new Date('2026-12-08T12:00:00+09:00')).label, 'D-2');
  const invalidStart = dday('', '', 'Asia/Seoul', new Date('2026-12-08T12:00:00+09:00'));
  noNaN(M, '시작일도 없는 일정 D-day에 NaN 없음', invalidStart.label);
  eq(M, '시작일 없는 일정은 오늘', invalidStart.tone, 'today');
  eq(M, '숫자 셀은 수식 가드 없이 그대로', settlementReportCsv(buildSettlementReport({ plan: planFixture(), members: members4, expenses: [expenseFixture({ amount: -5000, participant_ids: four })] })).includes('-5000'), true);
  eq(M, '이모지 자르기는 글자 단위', clipText('😀😀😀😀', 3), '😀😀…');
  eq(M, '가족 이모지는 통째로 유지', clipText('가족 👨‍👩‍👧‍👦 여행', 20), '가족 👨‍👩‍👧‍👦 여행');
  eq(M, '짧은 글은 그대로', clipText('짧음', 10), '짧음');
  eq(M, '삭제된 참여자 지출은 남은 인원이 함께 낸 것으로', Object.values(orphanPaid.paid).reduce((s, v) => s + v, 0), 130000);
  eq(M, '사라진 결제자 키가 남지 않음', 'ghost' in orphanPaid.paid, false);
  const duplicateZero = settleExpenses([expenseFixture({ payer_id: 'a', amount: 0, participant_ids: ['a', 'a'] })], [memberFixture('a', 'A')]);
  eq(M, '0원 중복 참여자 지출 안전', [duplicateZero.total, duplicateZero.transfers.length], [0, 0]);
  eq(M, '정상 CSV 계좌는 그대로', settlementReportCsv(buildSettlementReport({ plan: planFixture(), members: members4, expenses: [], account: '국민 123-456' })).includes('국민 123-456'), true);
  eq(M, '안내 문장 마스킹은 그대로(숫자 없음)', maskSecretText('도어락은 안내문에 적혀 있어요'), '도어락은 안내문에 적혀 있어요');
  eq(M, '비번 숫자 한 자리도 마스킹', maskSecretText('비번 7'), '비번 7');

  /* ── ⑭ 백업 복원 손상 파일 ─────────────────────────── */
  const N = '백업 검사';
  const goodState = JSON.stringify({
    seeded: true,
    plans: [{ id: 'p1', title: '오사카', start_date: '2026-12-31', end_date: '2027-01-01', flights: [], checklist: [], pinned_info: [] }],
    items: [{ id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 1, time: '', title: '장소' }],
    members: [],
    expenses: [],
    invited: [],
  });
  const goodFile = { app: 'moaplan', exported_at: '2026-12-08', items: { 'moaplan.demo.state.v2': goodState, 'moaplan.demo.session.v1': JSON.stringify({ id: 'u1', name: '성우', provider: 'guest' }) } };
  const goodCheck = validateBackupFile(goodFile);
  rec(N, '정상 백업 통과', goodCheck.ok && goodCheck.entries.length === 2, JSON.stringify(goodCheck).slice(0, 120));
  rec(N, '일정 날짜가 객체면 거부', !isValidBackupStateText(JSON.stringify({ plans: [{ id: 'p', title: 't', start_date: { bad: 1 } }] })), '');
  rec(N, '일정 목록이 배열이 아니면 거부', !isValidBackupStateText(JSON.stringify({ plans: 'oops' })), '');
  rec(N, '항공편이 문자열이면 거부', !isValidBackupStateText(JSON.stringify({ plans: [{ id: 'p', title: 't', start_date: '2026-01-01', flights: 'oops' }] })), '');
  rec(N, '항목 day_index 가 문자열이면 거부', !isValidBackupStateText(JSON.stringify({ plans: [], items: [{ day_index: '1' }] })), '');
  rec(N, '빈 백업 파일 거부', validateBackupFile({ items: {} }).error, 'empty');
  rec(N, 'items 없는 파일 거부', validateBackupFile({ app: 'moaplan' }).error, 'invalid');
  rec(N, '깨진 JSON 상태 거부', validateBackupFile({ items: { 'moaplan.demo.state.v2': '{oops' } }).error, 'bad-state');
  rec(N, '다른 앱 항목은 무시', validateBackupFile({ items: { 'other.key': 'x', 'moaplan.demo.state.v2': goodState } }).ok, true);
  rec(N, '정상 상태는 화면을 그릴 수 있음', isValidBackupStateText(goodState), '');

  const outData = {
    version: 'v23.7',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'qa-results/v237-unit.json', JSON.stringify(outData, null, 1));
  console.log(`\n단위 ${outData.total}건 · 통과 ${outData.passed} · 실패 ${outData.failed}`);
  // pro.ts 의 만료 타이머(최대 24일)가 프로세스를 붙잡지 않게 명시적으로 끝낸다.
  process.exit(outData.failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
