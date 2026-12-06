/**
 * v23.3 (0.8.3) 단위 테스트 — 스트레스·예외상황 전수 점검.
 *
 *   node_modules/.bin/esbuild scripts/v233-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v233-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v233-unit.mjs qa-results/v233-unit.json
 *
 * 영역:
 *  ① 연타·중복 제출 잠금 (submitLock / keyedLock)
 *  ② 환율 계산기 극단 입력 (0·음수·소수점 중복·15자리·0 환율·모르는 통화·빈 입력)
 *  ③ 항공편 예외 (같은 공항·없는 공항·자정 경계·편명 정리·5구간 혼합·날짜 정렬)
 *  ④ 카톡 요약 (초장문·이모지·HTML 문자·비밀번호/PIN 패턴 마스킹·잘못된 날짜)
 *  ⑤ 대량 데이터 정렬·정산 (하루 25건, 4인 정산 나머지)
 *  ⑥ 홈 종료/다가오는 일정 분리 (종료 15 + 예정 10, 현지 날짜 경계)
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
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: (globalThis as any).sessionStorage,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost' },
  navigator: { language: 'ko-KR' },
};
(globalThis as any).window.navigator = { language: 'ko-KR' };
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch {
  /* 브라우저 흉내만 내면 되므로 실패해도 넘어간다 */
}

import { createSubmitLock, createKeyedLock } from '../src/lib/submitLock';
import {
  MAX_AMOUNT,
  currencyDecimals,
  currencySymbol,
  formatAmount,
  krwFromLocal,
  localFromKrw,
  normalizeAmountText,
  parseAmountInput,
  quickAmounts,
  quickChipLabel,
  rateLine,
} from '../src/lib/quickFx';
import {
  airportItemsForFlight,
  chronologicalDayOrder,
  findAirport,
  flightArrivalDayOffset,
  flightDurationMinutes,
  flightRouteIssue,
  hasAirportItem,
  planFlightAirportSync,
  toNewPlanItem,
} from '../src/lib/airports';
import { normalizeFlightCode } from '../src/lib/flights';
import { flightTimeBases } from '../src/lib/flightTiming';
import { buildScheduleSummary, maskSecretText, summaryDayCount } from '../src/lib/scheduleSummary';
import { splitPlansByEnd, isPlanEnded } from '../src/lib/planGroups';
import { orderWithTimePlacement, toTimeInputValue } from '../src/lib/timeOrder';
import { splitAmount, settleExpenses, validateExactSplit } from '../src/lib/settlement';
import type { Expense, FlightCard, Member, Plan, PlanItem } from '../src/types';

const results: { id: string; area: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `S-${String(seq).padStart(3, '0')}`, area, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL S-${String(seq).padStart(3, '0')} · [${area}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(area, name, a === b, `${a} ≠ ${b}`);
}
function near(area: string, name: string, actual: number, expected: number, tolerance = 0.0001) {
  rec(area, name, Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v233',
    owner_id: 'owner',
    title: '오사카 2박 3일',
    kind: 'travel',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '오사카',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v233',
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
  return { ...base, ...patch };
}

function itemFixture(patch: Partial<PlanItem>): PlanItem {
  return {
    id: `it_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v233',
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
  };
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

async function main() {
  /* ── ① 연타·중복 제출 잠금 ─────────────────────────── */
  const A = '중복 제출 잠금';
  {
    const lock = createSubmitLock();
    let ran = 0;
    const slow = () => new Promise<void>((resolve) => setTimeout(() => { ran += 1; resolve(); }, 40));
    const [first, second] = await Promise.all([lock.run(slow), lock.run(slow)]);
    eq(A, '동시 두 번 호출 → 한 번만 실행', ran, 1);
    rec(A, '두 번째 호출은 undefined', first === undefined && second === undefined, `${first}/${second}`);
    const after = await lock.run(() => 7);
    eq(A, '끝난 뒤에는 다시 실행', after, 7);
    rec(A, '잠금이 풀려 있음', lock.busy === false, '');
  }
  {
    const lock = createSubmitLock();
    let ran = 0;
    const failing = lock.run(async () => {
      ran += 1;
      throw new Error('boom');
    });
    await failing.catch(() => undefined);
    eq(A, '실패해도 한 번만 실행', ran, 1);
    rec(A, '실패 뒤 잠금 해제(재시도 가능)', lock.busy === false, '');
    eq(A, '실패 뒤 재시도 성공', await lock.run(() => 'ok'), 'ok');
  }
  {
    const lock = createSubmitLock();
    rec(A, 'tryEnter 첫 번째 true', lock.tryEnter(), '');
    rec(A, 'tryEnter 두 번째 false', lock.tryEnter() === false, '');
    lock.release();
    rec(A, 'release 뒤 다시 true', lock.tryEnter(), '');
    lock.release();
    let allow = false;
    const gated = await lock.run(() => {
      if (!allow) throw new Error('not yet');
      return 'done';
    }).catch(() => 'caught');
    eq(A, 'run 은 예외를 그대로 전달', gated, 'caught');
  }
  {
    const keyed = createKeyedLock();
    rec(A, '키별 잠금: 첫 요청', keyed.tryEnter('like:a'), '');
    rec(A, '키별 잠금: 같은 키 두 번째 차단', keyed.tryEnter('like:a') === false, '');
    rec(A, '키별 잠금: 다른 키는 통과', keyed.tryEnter('like:b'), '');
    keyed.release('like:a');
    rec(A, '키별 잠금: 풀면 다시 통과', keyed.tryEnter('like:a'), '');
    eq(A, '잠긴 키 개수', keyed.size, 2);
  }

  /* ── ② 환율 계산기 극단 입력 ──────────────────────── */
  const B = '환율 극단 입력';
  eq(B, '빈 입력 → null', parseAmountInput(''), null);
  eq(B, '공백만 → null', parseAmountInput('   '), null);
  eq(B, '0 → null(계산 안 함)', parseAmountInput('0'), null);
  eq(B, '0.00 → null', parseAmountInput('0.00'), null);
  eq(B, '음수 -100 → null', parseAmountInput('-100'), null);
  eq(B, '음수 표기 ₩-1,000 → null', parseAmountInput('₩-1,000'), null);
  eq(B, '소수점만 ".." → null', parseAmountInput('..'), null);
  eq(B, '"." → null', parseAmountInput('.'), null);
  eq(B, '"1..2" → 1.2 (첫 소수점만)', parseAmountInput('1..2'), 1.2);
  eq(B, '"1.2.3" → 1.23', parseAmountInput('1.2.3'), 1.23);
  eq(B, '"000123" → 123', parseAmountInput('000123'), 123);
  eq(B, "' 1 000 ' → 1000", parseAmountInput(' 1 000 '), 1000);
  eq(B, '글자·이모지 → null', parseAmountInput('엔화 💴'), null);
  eq(B, '15자리 금액 유지', parseAmountInput('123456789012345'), 123456789012345);
  eq(B, '30자리 입력은 15자리로 자름', parseAmountInput('1'.repeat(30)), 111111111111111);
  eq(B, '16자리 입력도 15자리로 자름', parseAmountInput('9999999999999999'), 999999999999999);
  eq(B, '15자리 최대 금액은 그대로', parseAmountInput('999999999999999'), 999999999999999);
  eq(B, '소수 4자리 유지', parseAmountInput('12.3456'), 12.3456);
  eq(B, '소수 5자리 이하는 잘라냄', normalizeAmountText('12.34567'), '12.3456');
  eq(B, "'12.' 는 입력 중 표기 유지", normalizeAmountText('12.'), '12.');
  eq(B, "'.5' → '0.5'", normalizeAmountText('.5'), '0.5');
  near(B, '1,000엔 × 8.21원', krwFromLocal(1000, 8.21), 8210);
  near(B, '0엔 → 0원', krwFromLocal(0, 8.21), 0);
  near(B, '음수 금액 → 0원', krwFromLocal(-500, 8.21), 0);
  near(B, '0 환율 → 0원', krwFromLocal(1000, 0), 0);
  near(B, 'NaN 환율 → 0원', krwFromLocal(1000, Number.NaN), 0);
  near(B, '원화 0 → 0', localFromKrw(0, 8.21, 'JPY'), 0);
  near(B, '0 환율로 환산 → 0', localFromKrw(1000, 0, 'JPY'), 0);
  near(B, '1,000원 ÷ 0.055 = 동', localFromKrw(1000, 0.055, 'VND'), 18182);
  near(B, '아주 작은 환율(0.0001)도 반올림', localFromKrw(1, 0.0001, 'USD'), 10000);
  eq(B, '모르는 통화 코드는 소수 2자리', currencyDecimals('ZZZ'), 2);
  eq(B, '소문자 통화도 정수 처리', currencyDecimals('jpy'), 0);
  eq(B, '모르는 통화 기호는 코드 그대로', currencySymbol('ZZZ'), 'ZZZ');
  eq(B, 'NaN 금액 표기 → 0', formatAmount(Number.NaN, 'KRW'), '0');
  eq(B, 'Infinity 금액 표기 → 0', formatAmount(Number.POSITIVE_INFINITY, 'KRW'), '0');
  eq(B, '큰 금액 천 단위 쉼표', formatAmount(123456789012345, 'KRW'), '123,456,789,012,345');
  eq(B, '모르는 통화 빠른 칩 기본값', quickAmounts('ZZZ'), [10, 50, 100, 500]);
  eq(B, '0 환율 모르는 통화 칩 기본값', quickAmounts('ZZZ', 0), [10, 50, 100, 500]);
  eq(B, '큰 환율(900원) 모르는 통화 칩', quickAmounts('ZZZ', 900), [5, 10, 20, 50, 100]);
  eq(B, '만 단위 칩 표기', quickChipLabel(50000, 'ko'), '5만');
  eq(B, '0 환율 줄은 0', rateLine(0, 'JPY'), '1 JPY = 0원');
  eq(B, 'NaN 환율 줄은 0', rateLine(Number.NaN, 'JPY'), '1 JPY = 0원');
  rec(B, 'MAX_AMOUNT 는 1e15', MAX_AMOUNT === 1e15, String(MAX_AMOUNT));

  /* ── ③ 항공편 예외 ─────────────────────────────────── */
  const C = '항공편 예외';
  eq(C, '편명 공백 제거(KE 723)', normalizeFlightCode('KE 723'), 'KE723');
  eq(C, '편명 특수문자 제거(ke723!)', normalizeFlightCode('ke723!'), 'KE723');
  eq(C, '편명 한글 제거', normalizeFlightCode('대한 KE723'), 'KE723');
  eq(C, '편명 10자 제한', normalizeFlightCode('ABCDEFGHIJKL'), 'ABCDEFGHIJ');
  eq(C, '빈 편명', normalizeFlightCode('   '), '');
  eq(C, '같은 공항(ICN→ICN) 감지', flightRouteIssue('ICN 인천', 'ICN 인천국제공항'), 'same_airport');
  eq(C, '없는 공항 코드 감지', flightRouteIssue('ZZZ', 'ICN'), 'unknown_airport');
  eq(C, '정상 노선', flightRouteIssue('ICN', 'KIX'), null);
  const fp = planFixture();
  const sameAirport = flightFixture({ dep_airport: 'ICN', arr_airport: 'ICN', dep_time: '09:00', arr_time: '10:00' });
  const sameRows = airportItemsForFlight(fp, sameAirport);
  eq(C, '같은 공항이어도 자동 일정은 2건(중복 아님)', sameRows.length, 2);
  eq(C, '같은 공항 일정 제목이 서로 다름', sameRows[0].title !== sameRows[1].title, true);
  const unknownFlight = flightFixture({ dep_airport: 'ZZZ', arr_airport: 'QQQ' });
  eq(C, '없는 공항은 자동 일정 없음', airportItemsForFlight(fp, unknownFlight).length, 0);
  eq(C, '없는 공항은 비행시간 계산 불가', flightDurationMinutes(fp, unknownFlight), null);
  eq(C, '없는 공항은 날짜 이동 0', flightArrivalDayOffset(fp, unknownFlight), 0);
  const midnight = flightFixture({ dep_airport: 'NRT', arr_airport: 'CTS', dep_time: '23:59', arr_time: '00:05' });
  eq(C, '23:59 → 00:05 다음 날(+1)', flightArrivalDayOffset(fp, midnight), 1);
  eq(C, '자정 넘김 도착 일정은 Day 2', airportItemsForFlight(fp, midnight).find((r) => r.flight_leg === 'arr')?.day_index, 2);
  rec(C, '23:59 → 00:05 비행 6분', flightDurationMinutes(fp, midnight) === 6, String(flightDurationMinutes(fp, midnight)));
  const reversed = flightFixture({ dep_airport: 'NRT', arr_airport: 'CTS', dep_time: '10:00', arr_time: '09:00' });
  rec(C, '도착이 출발보다 이르면 다음 날로 계산(양수)', (flightDurationMinutes(fp, reversed) ?? 0) > 0, String(flightDurationMinutes(fp, reversed)));
  const longHaul = flightFixture({ dep_airport: 'ICN', arr_airport: 'LAX', dep_time: '13:00', arr_time: '08:00' });
  eq(C, '서향 장거리 같은 날 도착', flightArrivalDayOffset(fp, longHaul), 0);
  eq(C, '서향 장거리 12시간', flightDurationMinutes(fp, longHaul), 720);

  // 5구간 혼합(한국→해외, 해외↔해외, 귀국) — 5일 일정
  const five = planFixture({ start_date: '2026-12-05', end_date: '2026-12-09', destination: '삿포로' });
  const legs: FlightCard[] = [
    flightFixture({ id: 'f1', leg: '출국편', code: 'KE701', dep_airport: 'ICN', arr_airport: 'NRT', dep_time: '09:00', arr_time: '11:20' }),
    flightFixture({ id: 'f2', leg: '경유편', code: 'JL501', dep_airport: 'NRT', arr_airport: 'CTS', dep_time: '13:00', arr_time: '14:35' }),
    flightFixture({ id: 'f3', leg: '경유편', code: 'NH71', dep_airport: 'CTS', arr_airport: 'HND', dep_time: '18:00', arr_time: '19:30' }),
    flightFixture({ id: 'f4', leg: '경유편', code: 'JL92', dep_airport: 'HND', arr_airport: 'ITM', dep_time: '21:00', arr_time: '22:15' }),
    flightFixture({ id: 'f5', leg: '귀국편', code: 'KE724', dep_airport: 'KIX', arr_airport: 'ICN', dep_time: '12:00', arr_time: '14:00' }),
  ];
  const fivePlan = { ...five, flights: legs };
  const rows = legs.flatMap((leg) => airportItemsForFlight(fivePlan, leg));
  eq(C, '5구간 공항 일정 10건', rows.length, 10);
  eq(C, '출국편은 Day 1', rows.filter((r) => r.flight_id === 'f1').map((r) => r.day_index), [1, 1]);
  eq(C, '귀국편은 마지막 날', rows.filter((r) => r.flight_id === 'f5').map((r) => r.day_index), [5, 5]);
  const multiItems = rows.map((row, index) => ({ ...itemFixture({}), ...toNewPlanItem(row), id: `m${index}`, plan_id: 'plan_v233', sort_order: index + 1, time: row.time }));
  eq(C, '연결편 공항 일정 중복 없음', multiItems.filter((item, i) => multiItems.findIndex((x) => x.flight_id === item.flight_id && x.flight_leg === item.flight_leg) === i).length, 10);
  rec(C, '이미 넣은 구간은 다시 만들지 않음', legs.every((leg) => {
    const created = multiItems.filter((item) => item.flight_id === leg.id);
    return hasAirportItem(created, leg, 'dep') && hasAirportItem(created, leg, 'arr');
  }), '');
  const early = flightTimeBases(fivePlan, 1);
  eq(C, 'Day 1 도착 기준은 가장 이른 도착(11:20)', early.arrival?.time, '11:20');
  eq(C, 'Day 1 출발 기준은 여행지에서 떠나는 18:00', early.departure?.time, '18:00');
  const order = chronologicalDayOrder(fivePlan, multiItems, 1);
  const idxDep = order.indexOf('m0');
  const idxArr = order.indexOf('m1');
  rec(C, 'Day 1 시차 순서: ICN 출발이 NRT 도착보다 앞', idxDep < idxArr, `${idxDep}/${idxArr}`);

  // 기간 변경 뒤 공항 일정 동기화 — 3일 → 5일로 늘리면 귀국편 공항 일정이 Day 5로 이동
  const before = planFixture({ start_date: '2026-12-05', end_date: '2026-12-07', flights: [legs[4]] });
  const beforeRows = airportItemsForFlight(before, legs[4]).map((row, i) => ({ ...itemFixture({ id: `sync${i}`, day_index: row.day_index, time: row.time, title: row.title, flight_id: row.flight_id, flight_leg: row.flight_leg, memo: row.memo }), }));
  const after = { ...before, end_date: '2026-12-09' };
  const sync = planFlightAirportSync(after, beforeRows);
  eq(C, '기간을 늘리면 귀국편 출발·도착 일정이 Day 5로 이동', sync.updates.map((u) => u.patch.day_index), [5, 5]);
  eq(C, '동기화는 기존 항목을 지우지 않고 고친다', [sync.creates.length, sync.deletes.length], [0, 0]);

  /* ── ④ 카톡 요약 스트레스·마스킹 ──────────────────── */
  const D = '일정 요약 스트레스';
  const longTitle = '아주 긴 제목 '.repeat(20).trim();
  const longPlan = planFixture({ title: longTitle, flights: [], checklist: [] });
  const longSummary = buildScheduleSummary({ plan: longPlan, items: [], lang: 'ko' });
  const head = longSummary.split('\n')[0];
  rec(D, '80자 넘는 제목은 잘라서 한 줄', head.length <= 84 && head.endsWith('…'), `${head.length}자: ${head.slice(0, 40)}`);
  const weirdPlan = planFixture({ title: '<b>부산</b> & "친구" 😀\n둘째 줄', flights: [], checklist: [] });
  const weirdSummary = buildScheduleSummary({ plan: weirdPlan, items: [], lang: 'ko' });
  rec(D, 'HTML 문자·이모지 제목 그대로(깨짐 없음)', weirdSummary.includes('<b>부산</b> & "친구" 😀'), weirdSummary.split('\n')[0]);
  rec(D, '제목 줄바꿈은 공백으로 합침', !weirdSummary.split('\n')[0].includes('\n'), '');
  const invalidPlan = planFixture({ start_date: 'not-a-date', end_date: '', flights: [], checklist: [] });
  const invalidSummary = buildScheduleSummary({ plan: invalidPlan, items: [], lang: 'ko' });
  rec(D, '잘못된 날짜도 예외 없이 요약', invalidSummary.includes('📋') && invalidSummary.includes('아직 넣은 장소가 없어요'), invalidSummary.slice(0, 80));
  eq(D, '잘못된 날짜는 1일로 계산', summaryDayCount('not-a-date', ''), 1);

  const maskCases: [string, string, string][] = [
    ['숙소 비번 4829*', '4829', '숙소 비번'],
    ['비밀번호: 1234', '1234', '비밀번호'],
    ['도어락은 0421', '0421', '도어락'],
    ['Wi-Fi pw: namba2026', 'namba2026', 'Wi-Fi'],
    ['wifi password osaka2026', 'osaka2026', 'wifi'],
    ['PIN 8271', '8271', 'PIN'],
    ['현관 비번 12가3456', '12가3456', '현관 비번'],
    ['booking code AB12CD', 'AB12CD', 'booking code'],
    ['출입 코드 7788', '7788', '출입 코드'],
  ];
  for (const [raw, secret, label] of maskCases) {
    const masked = maskSecretText(raw);
    rec(D, `마스킹: ${raw}`, !masked.includes(secret) && masked.includes('•••') && masked.includes(label), masked);
  }
  eq(D, '안내 문장은 건드리지 않음', maskSecretText('비밀번호는 프론트에 적혀 있어요'), '비밀번호는 프론트에 적혀 있어요');
  eq(D, '영문 안내 문장도 그대로', maskSecretText('password is required'), 'password is required');
  eq(D, '도어락 모양(4자리+*)만 있어도 마스킹', maskSecretText('문 열 때 4829* 눌러요'), '문 열 때 ••• 눌러요');
  rec(D, '긴 메모는 40자에서 줄임', buildScheduleSummary({
    plan: planFixture({ flights: [], checklist: [] }),
    items: [itemFixture({ day_index: 1, title: '장소', memo: '메'.repeat(80) })],
    lang: 'ko',
  }).includes('…'), '');

  const riskySummary = buildScheduleSummary({
    plan: planFixture({
      title: '비밀번호 공유 금지',
      pinned_info: [
        { id: 'p1', label: '숙소 비번', value: '4829*' },
        { id: 'p2', label: '와이파이', value: 'Namba_5G' },
      ],
    }),
    items: [
      itemFixture({ day_index: 1, sort_order: 1, time: '09:00', title: '숙소 도착', memo: '문 비번 4829* 입니다' }),
      itemFixture({ day_index: 1, sort_order: 2, time: '10:00', title: '카페', memo: '도어락은 0421, wifi password osaka2026' }),
      itemFixture({ day_index: 1, sort_order: 3, time: '11:00', title: '시장', memo: 'PIN 8271 필요' }),
    ],
    lang: 'ko',
  });
  for (const secret of ['4829', 'Namba_5G', '0421', 'osaka2026', '8271']) {
    rec(D, `요약문에 비밀번호 없음(${secret})`, !riskySummary.includes(secret), '');
  }
  rec(D, '마스킹 뒤에도 장소 이름은 남음', riskySummary.includes('숙소 도착') && riskySummary.includes('카페'), '');

  /* ── ⑤ 대량 데이터 정렬·정산 ───────────────────────── */
  const E = '대량 데이터';
  const day25 = [
    ...Array.from({ length: 25 }, (_, i) => itemFixture({ id: `d25_${i}`, day_index: 1, sort_order: i + 1, time: `${String(6 + (i % 17)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}`, title: `장소 ${i + 1}` })),
    itemFixture({ id: 'd25_tbd', day_index: 1, sort_order: 99, time: '', title: '시간 미정' }),
  ];
  const summary25 = buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: day25, lang: 'ko', maxPerDay: 20 });
  rec(E, '하루 25건 + 미정 → 20건 + 외 6곳', summary25.includes('· 외 6곳'), summary25.split('\n').filter((l) => l.includes('외 ')).join('|'));
  const placed = orderWithTimePlacement(day25, 'd25_tbd', '05:30');
  eq(E, '미정을 05:30으로 옮기면 맨 앞', placed[0].id, 'd25_tbd');
  const placedBack = orderWithTimePlacement(placed, 'd25_tbd', '');
  eq(E, '다시 미정으로 옮기면 맨 뒤', placedBack[placedBack.length - 1].id, 'd25_tbd');
  eq(E, '잘못된 시간(24:00)은 빈 값', toTimeInputValue('24:00'), '');
  eq(E, '잘못된 시간(23:60)은 빈 값', toTimeInputValue('23:60'), '');
  eq(E, '9:5 → 09:05', toTimeInputValue('9:5'), '09:05');
  eq(E, '09:00:00 → 09:00', toTimeInputValue('09:00:00'), '09:00');
  const four = ['a', 'b', 'c', 'd'];
  const parts = splitAmount(100, four);
  eq(E, '100원 ÷ 4인 합계 100원', Object.values(parts).reduce((s, v) => s + v, 0), 100);
  eq(E, '나머지는 앞사람부터 1원', Object.values(parts), [25, 25, 25, 25]);
  const parts2 = splitAmount(101, four);
  eq(E, '101원 ÷ 4인 합계 101원', Object.values(parts2).reduce((s, v) => s + v, 0), 101);
  eq(E, '101원 나머지 배분', Object.values(parts2), [26, 25, 25, 25]);
  eq(E, '참여자 0명이면 빈 결과', splitAmount(100, []), {});
  eq(E, '0원 분담', Object.values(splitAmount(0, four)), [0, 0, 0, 0]);
  rec(E, '차등 분담 ±10원 허용', validateExactSplit(10000, { a: 5000, b: 5005 }).valid, '');
  rec(E, '차등 분담 11원 차이는 무효', !validateExactSplit(10000, { a: 5000, b: 5011 }).valid, '');
  const members: Member[] = four.map((id, i) => ({ id, plan_id: 'plan_v233', user_id: null, name: id.toUpperCase(), is_me: i === 0, role: 'member' }));
  const expenses = [
    { id: 'e1', plan_id: 'plan_v233', payer_id: 'a', title: '숙소', amount: 100000, currency: 'KRW', participant_ids: four, split_mode: 'even', exact_amounts: null, created_at: '' },
    { id: 'e2', plan_id: 'plan_v233', payer_id: 'b', title: '식사', amount: 33333, currency: 'KRW', participant_ids: ['b', 'c', 'gone'], split_mode: 'even', exact_amounts: null, created_at: '' },
    { id: 'e3', plan_id: 'plan_v233', payer_id: 'c', title: '택시', amount: 1, currency: 'KRW', participant_ids: four, split_mode: 'even', exact_amounts: null, created_at: '' },
  ] as Expense[];
  const settled = settleExpenses(expenses, members);
  eq(E, '정산 총액', settled.total, 133334);
  eq(E, '잔액 합은 0원', Object.values(settled.balance).reduce((s, v) => s + v, 0), 0);
  rec(E, '삭제된 멤버(gone) 몫이 남지 않음', !('gone' in settled.share), JSON.stringify(settled.share));

  /* ── ⑥ 홈 종료/예정 분리 ──────────────────────────── */
  const F = '홈 일정 분리';
  const now = new Date('2026-12-06T12:00:00+09:00');
  const ended15 = Array.from({ length: 15 }, (_, i) => planFixture({
    id: `ended_${i}`,
    start_date: `2026-11-${String(10 + i).padStart(2, '0')}`,
    end_date: `2026-11-${String(11 + i).padStart(2, '0')}`,
    title: `지난 여행 ${i}`,
  }));
  const upcoming10 = Array.from({ length: 10 }, (_, i) => planFixture({
    id: `up_${i}`,
    start_date: `2026-12-${String(7 + i).padStart(2, '0')}`,
    end_date: `2026-12-${String(8 + i).padStart(2, '0')}`,
    title: `다가오는 여행 ${i}`,
  }));
  const groups = splitPlansByEnd([...ended15, ...upcoming10], now);
  eq(F, '종료 15개', groups.ended.length, 15);
  eq(F, '다가오는 10개', groups.upcoming.length, 10);
  eq(F, '종료 일정은 최근에 끝난 순', groups.ended[0].id, 'ended_14');
  eq(F, '다가오는 일정은 시작일 빠른 순', groups.upcoming[0].id, 'up_0');
  rec(F, '오늘 끝나는 일정은 아직 진행 중', !isPlanEnded(planFixture({ start_date: '2026-12-06', end_date: '2026-12-06' }), now), '');
  rec(F, '어제 끝난 일정은 종료', isPlanEnded(planFixture({ start_date: '2026-12-04', end_date: '2026-12-05' }), now), '');
  rec(F, 'LA 현지 12/5는 아직 진행 중', !isPlanEnded(planFixture({ start_date: '2026-12-04', end_date: '2026-12-05', destination: '로스앤젤레스', destination_meta: { tz: 'America/Los_Angeles' } }), now), '');
  rec(F, '오클랜드 현지 12/7이면 12/6 일정은 종료', isPlanEnded(planFixture({ start_date: '2026-12-05', end_date: '2026-12-06', destination: '오클랜드', destination_meta: { tz: 'Pacific/Auckland' } }), new Date('2026-12-06T23:00:00+09:00')), '');
  rec(F, '종료일이 시작일보다 앞서도 종료일은 시작일', !isPlanEnded(planFixture({ start_date: '2026-12-10', end_date: '2026-12-01' }), now), '');
  const empty = splitPlansByEnd([], now);
  eq(F, '일정 0개', [empty.upcoming.length, empty.ended.length], [0, 0]);

  const out = {
    version: 'v23.3',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'qa-results/v233-unit.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
