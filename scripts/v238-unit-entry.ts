/**
 * v23.8 (0.8.8) 2차 파생·연쇄(chain) 단위 테스트 — 제미나이 설계 34선 중 재현 가능한 것.
 *
 *   node_modules/.bin/esbuild scripts/v238-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v238-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v238-unit.mjs qa-results/v238-unit.json
 *
 * 각 묶음(체인)은 'A 동작 → B 상태 변화 → C 후속 화면·요약·공유·정산·내보내기'로 이어진다.
 *   C01 도시 변경 연쇄 (국내→해외→다중시간대→국가명→미정)
 *   C02 기간 단축 연쇄 (남은 Day 합치기 → 항공편 → 요약 → 오프라인 팩 → 공유)
 *   C03 기간 연장·귀국편 연쇄 (도착 +N일 · 정렬 · 서명)
 *   C04 종료 일정 전환 연쇄 (과거로 이동 → 홈 묶음 → D-day → 공유 링크)
 *   C05 다통화 정산 → 리포트 → CSV 연쇄
 *   C06 참여자 제명·중복·사라진 결제자 연쇄 (잔액 합 = 0 불변식)
 *   C07 공유 스냅샷 → 비로그인 열람 연쇄 (이모지·장문·빈 제목·민감정보 제외·잘림)
 *   C08 오프라인 HTML 팩 연쇄 (이스케이프·장소 수·동선 스케치·저장/서명)
 *   C09 라이브 상태 연쇄 (동명이인·레거시 이름 키·3단계)
 *   C10 투표 연쇄 (재투표·복수·마감·없는 선택지·미집계)
 *   C11 날씨 → 준비물 → 휴무 경고 연쇄
 *   C12 항공편 시간대 연쇄 (날짜변경선·정렬·제목·기간 밖)
 *   C13 라우팅·공유 링크 연쇄
 *   C14 백업 검사 → 복원 후 화면 연쇄
 *   C15 권한(체험·패스·복원) 연쇄
 *   C16 환율 계산기 → 지출 → 정산 연쇄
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
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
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

import { addDays, dayCount, dday, formatRange } from '../src/lib/date';
import { isValidTimeZone, offsetDiffLabel, planDayDate, planTimezone, planTodayDayIndex, utcOffsetLabel, zonedDateISO, zonedTimeHHMM, zonedDateTimeToInstant } from '../src/lib/timezone';
import { planEndISO, isPlanEnded, planDaysEnded, splitPlansByEnd } from '../src/lib/planGroups';
import { destinationPatch, destinationTextPatch, autoTitleForDestination, guessDestinationFromPlace, guessOverseasDestinationFromItems, shouldSuggestDestination } from '../src/lib/destinationGuess';
import { dayMapOverseas, destinationOverseas, isKoreaPoint } from '../src/lib/mapScope';
import { mapChoiceAvailable, resolveMapChoice } from '../src/lib/mapProvider';
import { airportItemsForFlight, chronologicalDayOrder, findAirport, flightArrivalDayOffset, flightDurationMinutes, flightRouteIssue, flightTimezones, planFlightAirportSync } from '../src/lib/airports';
import { settleExpenses, splitAmount, validateExactSplit } from '../src/lib/settlement';
import { buildSettlementReport, settlementReportCsv } from '../src/lib/settlementReport';
import { buildScheduleSummary, clipText, maskSecretText } from '../src/lib/scheduleSummary';
import { encodeShareSnapshot, decodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { buildOfflinePack, buildOfflinePackHtml, offlinePackSignature, sketchPoints } from '../src/lib/offlinePack';
import { castBallot, myBallot, normalizePoll, pollTotal, pollWinner, unattributedVotes, voterSummary } from '../src/lib/polls';
import { GUEST_TO_LIVE, liveStatusOf, nextLiveState, withLiveStatus, withoutLiveStatus } from '../src/lib/liveStatus';
import { forecastForDate, isForecastDate, parseOpenMeteo, tempRange, weatherMeta } from '../src/lib/weather';
import { recommendPacking } from '../src/lib/packing';
import { distanceLabel, haversineKm, isClosedOnDay, weekdayKo } from '../src/lib/geo';
import { validateBackupFile } from '../src/lib/backup';
import { parseLocation, shareUrl, stashInviteUrl, sharePayloadCode } from '../src/lib/router';
import { getProInfo, isPro, restoreEntitlement, setPro, startPass, startTrial } from '../src/lib/pro';
import { currencyDecimals, formatAmount, krwFromLocal, localFromKrw, normalizeAmountText, parseAmountInput, quickAmounts, rateLine } from '../src/lib/quickFx';
import { formatRate, rateForPlan, setManualRate, clearManualRate, applySnapshotForTest, resetRatesForTest } from '../src/lib/exchangeRates';
import type { Expense, FlightCard, Member, Plan, PlanItem } from '../src/types';

const results: { id: string; chain: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(chain: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `C-${String(seq).padStart(3, '0')}`, chain, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL C-${String(seq).padStart(3, '0')} · [${chain}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(chain: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(chain, name, a === b, `${a} ≠ ${b}`);
}
function near(chain: string, name: string, actual: number, expected: number, tolerance = 0.0001) {
  rec(chain, name, Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}
function noNaN(chain: string, name: string, value: string) {
  rec(chain, name, !/NaN|undefined|Infinity/.test(value), value.slice(0, 160));
}

function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v238',
    owner_id: 'owner',
    title: '오사카 4박 5일',
    kind: 'travel',
    start_date: '2026-12-14',
    end_date: '2026-12-18',
    destination: '일본 오사카',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v238',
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
    plan_id: 'plan_v238',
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
    code: 'KE723',
    airline: '대한항공',
    leg: '출국편',
    dep_airport: 'ICN 인천국제공항',
    dep_time: '09:00',
    arr_airport: 'KIX 간사이국제공항',
    arr_time: '11:10',
    duration: '',
    gate: '',
    seat: '',
    baggage: '',
    ref: '',
    ...patch,
  };
}

function memberFixture(id: string, name: string, patch: Partial<Member> = {}): Member {
  return { id, plan_id: 'plan_v238', user_id: null, name, is_me: false, role: 'member', ...patch } as Member;
}

function expenseFixture(patch: Partial<Expense>): Expense {
  return {
    id: `ex_${Math.random().toString(36).slice(2, 8)}`,
    plan_id: 'plan_v238',
    payer_id: 'a',
    title: '지출',
    amount: 10000,
    participant_ids: ['a', 'b'],
    category: 'etc',
    split_mode: 'equal',
    created_at: '2026-12-14T00:00:00Z',
    ...patch,
  } as Expense;
}

/** 합계가 0인지(1원 미만 오차 허용) */
function sumBalances(settled: ReturnType<typeof settleExpenses>): number {
  return Object.values(settled.balance).reduce((sum, value) => sum + value, 0);
}

async function main() {
  /* ══ C01 도시 변경 연쇄 ═════════════════════════════ */
  const A = 'C01 도시 변경';
  const patchParis = destinationTextPatch('파리');
  eq(A, '파리: 목적지 라벨', patchParis.destination, '프랑스 파리');
  eq(A, '파리: 통화·환율', [patchParis.currency, patchParis.exchange_rate], ['EUR', 1490]);
  eq(A, '파리: 시간대', (patchParis.destination_meta as any)?.tz, 'Europe/Paris');
  eq(A, '파리: 여행 모드', [patchParis.travel_mode, patchParis.kind], [true, 'travel']);
  const pParis = planFixture({ ...(patchParis as Partial<Plan>) });
  eq(A, '파리: 현지 시각·날짜 계산', planDayDate(pParis.start_date, 3), '2026-12-16');
  eq(A, '파리: 서울 12-16 09:00 → 파리 01:00', zonedTimeHHMM(new Date('2026-12-16T00:00:00Z'), 'Europe/Paris'), '01:00');
  eq(A, '파리: 오늘 일차(현지 12-16)', planTodayDayIndex(pParis, new Date('2026-12-16T12:00:00+09:00')), 3);
  rec(A, '파리: 지도가 해외로 판정', destinationOverseas(pParis.destination), pParis.destination);
  rec(A, '파리: 카카오 지도 불가 환경은 기본 지도로 폴백', resolveMapChoice('kakao', true) === 'basic', String(mapChoiceAvailable('kakao')));
  rec(A, '파리: 자동 제목에 새 도시', autoTitleForDestination(pParis.destination, pParis.start_date, pParis.end_date).includes('파리'), autoTitleForDestination(pParis.destination, pParis.start_date, pParis.end_date));
  const summaryParis = buildScheduleSummary({ plan: pParis, items: [itemFixture({ title: '에펠탑', time: '10:00' })] });
  rec(A, '파리: 카톡 요약 목적지', summaryParis.includes('프랑스 파리'), summaryParis.split('\n')[1]);
  const shareParis = await decodeShareSnapshot(await encodeShareSnapshot(pParis, [itemFixture({ title: '에펠탑', lat: 48.8584, lng: 2.2945 })]));
  eq(A, '파리: 공유 스냅샷 시간대 유지', shareParis ? planTimezone(shareParis.plan) : null, 'Europe/Paris');
  eq(A, '파리: 공유 스냅샷 통화·환율', [shareParis?.plan.currency, shareParis?.plan.exchange_rate], ['EUR', 1490]);
  eq(A, '파리: 공유 스냅샷 좌표', [shareParis?.items[0].lat, shareParis?.items[0].lng], [48.8584, 2.2945]);

  const countryPatch = destinationTextPatch('필리핀');
  eq(A, '나라만 고른 목적지: 통화 추정', [countryPatch.destination, countryPatch.currency], ['필리핀', 'PHP']);
  eq(A, '나라만 고른 목적지: 시간대는 문자열로', planTimezone({ destination: '필리핀', destination_meta: null } as any), 'Asia/Manila');
  const multiTz = destinationTextPatch('호놀룰루');
  eq(A, '다중 시간대 국가 도시: 확정 시간대', (multiTz.destination_meta as any)?.tz, 'Pacific/Honolulu');
  eq(A, '호놀룰루 → 서울 시각 차이', offsetDiffLabel('Pacific/Honolulu', 'ko', new Date('2026-12-16T00:00:00Z')), '한국보다 19시간 느림');

  const domestic = destinationTextPatch('제주');
  eq(A, '국내로 변경: 원화·여행 모드 끔', [domestic.currency, domestic.exchange_rate, domestic.travel_mode], ['KRW', 1, false]);
  eq(A, '국내로 변경: 좌표 저장 없음', domestic.destination_meta, null);
  const pJeju = planFixture({ ...(domestic as Partial<Plan>), destination: '제주', destination_meta: null, currency: 'KRW', exchange_rate: 1, travel_mode: false });
  rec(A, '국내: 지도가 국내로 판정', !destinationOverseas(pJeju.destination), pJeju.destination);
  eq(A, '국내: 지도 선택 유지(기본)', resolveMapChoice('basic', false), 'basic');
  eq(A, '국내: 오사카 좌표를 담아도 그날 지도는 국내', dayMapOverseas(pJeju, [itemFixture({ lat: 33.4996, lng: 126.5312 })]), false);
  eq(A, '해외: 오사카 좌표가 섞이면 해외 지도', dayMapOverseas(pParis, [itemFixture({ lat: 48.8584, lng: 2.2945 })]), true);
  const cleared = destinationTextPatch('   ');
  eq(A, '목적지 비우기: 목적지만 비우고 통화는 유지', [cleared.destination, 'currency' in cleared], ['', false]);

  const guess = guessOverseasDestinationFromItems([
    { title: '파리 에펠탑', address: '프랑스 파리', lat: 48.8584, lng: 2.2945 },
    { title: '루브르 박물관', address: '파리 1구', lat: 48.8606, lng: 2.3376 },
  ]);
  eq(A, '장소 2곳에서 도시 추정', guess?.dest.city, '파리');
  eq(A, '국내 장소는 해외 후보가 아님', guessDestinationFromPlace({ title: '광장시장', lat: 37.5704, lng: 126.9997 })?.scope, 'domestic');
  eq(A, '오사카 라멘(서울 가게)은 주소 우선으로 국내', guessDestinationFromPlace({ title: '오사카 라멘', address: '서울 마포구', lat: 37.5563, lng: 126.9236 })?.scope, 'domestic');
  eq(A, '목적지 있는 일정은 제안 없음', shouldSuggestDestination(planFixture({ destination: '일본 오사카' }), [{ title: '시부야', lat: 35.6586, lng: 139.7017 }]), null);
  rec(A, '국내 좌표 판정', isKoreaPoint({ lat: 33.4996, lng: 126.5312 }) && !isKoreaPoint({ lat: 34.6937, lng: 135.5023 }), '');

  /* ══ C02 기간 단축 연쇄 ═════════════════════════════ */
  const B = 'C02 기간 단축';
  const fOut = flightFixture({ id: 'f_out' });
  const fBack = flightFixture({ id: 'f_back', leg: '귀국편', code: 'KE724', dep_time: '20:00', arr_time: '22:10', dep_airport: 'KIX 간사이국제공항', arr_airport: 'ICN 인천국제공항' });
  const pLong = planFixture({ id: 'plan_long', start_date: '2026-12-14', end_date: '2026-12-18', flights: [fOut, fBack] });
  const longItems = [
    itemFixture({ id: 'l1', day_index: 1, sort_order: 1, time: '09:00', title: '인천국제공항 출발', category: 'move', flight_id: 'f_out', flight_leg: 'dep', lat: 37.46, lng: 126.44 }),
    itemFixture({ id: 'l2', day_index: 1, sort_order: 2, time: '11:10', title: '간사이국제공항 도착', category: 'move', flight_id: 'f_out', flight_leg: 'arr', lat: 34.43, lng: 135.23 }),
    itemFixture({ id: 'l3', day_index: 1, sort_order: 3, time: '15:00', title: '도톤보리', lat: 34.6687, lng: 135.5013 }),
    itemFixture({ id: 'l4', day_index: 2, sort_order: 1, time: '09:00', title: '유니버설 스튜디오', lat: 34.6654, lng: 135.4323 }),
    itemFixture({ id: 'l5', day_index: 3, sort_order: 1, time: '09:00', title: '교토 아라시야마', lat: 35.0094, lng: 135.6668 }),
    itemFixture({ id: 'l6', day_index: 5, sort_order: 1, time: '10:00', title: '마지막 날 온천', lat: 34.66, lng: 135.5 }),
    itemFixture({ id: 'l7', day_index: 5, sort_order: 2, time: '20:00', title: '간사이국제공항 출발', category: 'move', flight_id: 'f_back', flight_leg: 'dep' }),
  ];
  const pShort = { ...pLong, end_date: '2026-12-16' };
  eq(B, '5일 → 3일', dayCount(pShort.start_date, pShort.end_date), 3);
  const syncShort = planFlightAirportSync(pShort, longItems);
  eq(B, '귀국편 출발 항목이 Day 3으로', syncShort.updates.filter((u) => u.item.id === 'l7').map((u) => u.patch.day_index), [3]);
  eq(B, '귀국편 도착 항목 새로 생김(Day 3)', syncShort.creates.map((c) => [c.day_index, c.title]), [[3, '인천국제공항 도착']]);
  rec(B, '공항 제목에 도시명 중복 없음', syncShort.creates.every((c) => !c.title.includes('인천 인천')), syncShort.creates.map((c) => c.title).join(','));
  eq(B, 'Day 1 출발 항목은 날짜가 바뀌지 않음', syncShort.updates.filter((u) => u.item.id === 'l1').every((u) => u.patch.day_index === undefined), true);
  rec(B, 'Day 1 출발 항목 주소는 공항 주소로 채움', syncShort.updates.some((u) => u.item.id === 'l1' && Boolean(u.patch.address)), '');
  // 화면이 하는 일과 같은 순서: 넘치는 Day 를 마지막 Day로 합치고 실제 시각 순으로 다시 놓는다.
  const overflow = longItems.filter((i) => i.day_index > 3);
  let merged = longItems.map((i) => (overflow.some((o) => o.id === i.id) ? { ...i, day_index: 3 } : i));
  merged = merged.map((i) => {
    const u = syncShort.updates.find((x) => x.item.id === i.id);
    return u ? { ...i, ...u.patch } : i;
  });
  const day3Order = chronologicalDayOrder({ ...pShort, flights: [fOut, fBack] }, merged, 3);
  rec(B, '합쳐진 Day 3은 실제 시각 순(교토 09:00 → 온천 10:00 → 출발 20:00)', day3Order.join(',').includes('l5,l6,l7'), day3Order.join(','));
  const summaryShort = buildScheduleSummary({ plan: { ...pShort, title: '오사카 4박 5일' }, items: merged });
  rec(B, '요약에 Day 5 라벨 없음', !/Day 5/.test(summaryShort), '');
  rec(B, '합쳐진 장소는 Day 3에 한 번만', (summaryShort.match(/온천/g) ?? []).length === 1 && summaryShort.includes('Day 3'), (summaryShort.match(/온천/g) ?? []).length);
  rec(B, '요약 머리말은 실제 3일', summaryShort.includes('2박 3일'), summaryShort.split('\n')[1]);
  rec(B, '기간 밖 장소가 있으면 요약이 알린다', buildScheduleSummary({ plan: pShort, items: [itemFixture({ day_index: 5, title: '기간 밖' })] }).includes('기간(3일) 밖'), '');
  const packShort = buildOfflinePack(pShort, merged);
  eq(B, '오프라인 팩 Day 수', packShort.days.length, 3);
  eq(B, '오프라인 팩 장소 수는 기간 안만', packShort.placeCount, merged.filter((i) => i.day_index <= 3).length);
  eq(B, '팩 Day 1 동선 거리 유지', packShort.days[0].stops.length, 3);
  const sigLong = offlinePackSignature(buildOfflinePack(pLong, longItems));
  const sigShort = offlinePackSignature(packShort);
  rec(B, '기간이 바뀌면 팩 서명이 바뀐다', sigLong !== sigShort, '');
  rec(B, '요약에 NaN 없음', !/NaN|undefined/.test(summaryShort), '');
  const shareShort = await decodeShareSnapshot(await encodeShareSnapshot(pShort, merged));
  eq(B, '공유 스냅샷은 3일 일정으로', [shareShort?.plan.start_date, shareShort?.plan.end_date], ['2026-12-14', '2026-12-16']);
  rec(B, '공유 스냅샷에도 사라진 Day 없음', !(shareShort?.items ?? []).some((i) => i.day_index > 3), '');

  /* ══ C03 기간 연장·귀국편 ═══════════════════════════ */
  const C = 'C03 기간 연장';
  const pExtended = { ...pLong, end_date: '2026-12-21' };
  const syncExtended = planFlightAirportSync(pExtended, [
    ...longItems.filter((i) => i.id !== 'l6' && i.id !== 'l7'),
    itemFixture({ id: 'l7b', day_index: 5, sort_order: 2, time: '20:00', title: '간사이국제공항 출발', flight_id: 'f_back', flight_leg: 'dep' }),
  ]);
  eq(C, '연장하면 귀국 출발이 새 마지막 Day(8)로', syncExtended.updates.filter((u) => u.item.id === 'l7b').map((u) => u.patch.day_index), [8]);
  eq(C, '연장하면 도착 항목도 Day 8', syncExtended.creates.map((c) => c.day_index), [8]);
  eq(C, '연장 후 8일', dayCount(pExtended.start_date, pExtended.end_date), 8);
  const fLate = flightFixture({ id: 'f_late', leg: '귀국편', dep_time: '23:50', arr_time: '04:20', dep_airport: 'KIX 간사이국제공향', arr_airport: 'ICN 인천국제공항' });
  const pOneDay = planFixture({ id: 'plan_one', start_date: '2026-12-14', end_date: '2026-12-14', flights: [flightFixture({ id: 'f_late2', leg: '귀국편', dep_time: '23:50', arr_time: '04:20', dep_airport: 'NRT 나리타국제공항', arr_airport: 'ICN 인천국제공항' })] });
  const lateRow = airportItemsForFlight(pOneDay, { ...fLate, id: 'f_late2', dep_airport: 'NRT 나리타국제공항' });
  eq(C, '1일 일정의 자정 넘김 귀국편은 마지막 Day에 붙이고 +1일 표기', lateRow.map((r) => [r.day_index, r.title.includes('+1일')]), [[1, false], [1, true]]);
  rec(C, '항공편 도착 오프셋(자정 넘김)은 1일', flightArrivalDayOffset(pOneDay, { ...fLate, id: 'f_late2', dep_airport: 'NRT 나리타국제공항' }, 1) === 1, String(flightArrivalDayOffset(pOneDay, { ...fLate, id: 'f_late2', dep_airport: 'NRT 나리타국제공항' }, 1)));

  /* ══ C04 종료 일정 전환 연쇄 ═════════════════════════ */
  const D = 'C04 종료 전환';
  const now = new Date('2026-12-20T12:00:00+09:00');
  const pPast = { ...pLong, start_date: '2026-12-01', end_date: '2026-12-03', title: '지난 오사카 2박 3일' };
  rec(D, '과거로 옮기면 종료', isPlanEnded(pPast, now), '');
  eq(D, '종료 후 지난 일수', planDaysEnded(pPast, now), 17);
  const groups = splitPlansByEnd([pPast, { ...pLong, id: 'p_next', start_date: '2026-12-22', end_date: '2026-12-25' }], now);
  eq(D, '홈: 종료 묶음으로 이동', [groups.ended.map((p) => p.id), groups.upcoming.map((p) => p.id)], [['plan_long'], ['p_next']]);
  eq(D, '종료 일정 D-day는 지남', dday(pPast.start_date, pPast.end_date, 'Asia/Seoul', now).tone, 'past');
  const reopened = { ...pPast, end_date: '2026-12-25' };
  rec(D, '종료일을 다시 늘리면 진행 중', !isPlanEnded(reopened, now), '');
  eq(D, '종료일 역전은 시작일로 보정', planEndISO({ start_date: '2026-12-20', end_date: '2026-12-01' }), '2026-12-20');
  eq(D, '종료된 일정도 공유 링크는 열린다', (await decodeShareSnapshot(await encodeShareSnapshot(pPast, [itemFixture({ day_index: 1, title: '부산역' })])))?.plan.title, '지난 오사카 2박 3일');

  /* ══ C05 다통화 정산 → 리포트 → CSV ═════════════════ */
  const E = 'C05 정산 리포트';
  const members3 = [memberFixture('a', '성우', { is_me: true }), memberFixture('b', '민지'), memberFixture('c', '재현')];
  const expenses3 = [
    expenseFixture({ payer_id: 'a', amount: 47000, title: '이자카야', original_currency: 'JPY', original_amount: 5000, applied_rate: 9.4 }),
    expenseFixture({ payer_id: 'b', amount: 13800, title: '택시', original_currency: 'USD', original_amount: 10, applied_rate: 1380 }),
    expenseFixture({ payer_id: 'c', amount: 30000, title: '숙소', participant_ids: ['a', 'b', 'c'] }),
  ];
  const report = buildSettlementReport({ plan: { ...pParis, title: '파리 4박 5일' } as Plan, members: members3, expenses: expenses3, account: '국민 123-456' });
  eq(E, '리포트 총액', report.totalKrw, 90800);
  eq(E, '통화별 합계(많은 금액 순)', report.currencies.map((c) => [c.code, c.krwTotal]), [['JPY', 47000], ['KRW', 30000], ['USD', 13800]]);
  eq(E, '통화별 평균 환율을 보여 준다', report.currencies.find((c) => c.code === 'JPY')?.rate, 9.4);
  eq(E, '참여자 3명', report.memberCount, 3);
  eq(E, '정산 잔액 합 0', Math.round(report.members.reduce((sum, m) => sum + m.balance, 0)), 0);
  const csv = settlementReportCsv(report);
  rec(E, 'CSV에 통화별 합계·참여자·이체', ['[통화별 합계]', '[참여자별 정산]', '[최소 이체]', '[지출 상세]'].every((mark) => csv.includes(mark)), '');
  rec(E, 'CSV에 계좌·기간', csv.includes('국민 123-456') && csv.includes('12.14'), csv.split('\n').find((l) => l.includes('기간')) || '');
  rec(E, 'CSV 줄바꿈·따옴표 정상', !/\bundefined\b|NaN/.test(csv), '');
  rec(E, '이체는 참여자 수 - 1 이하', report.transfers.length <= 2, String(report.transfers.length));
  rec(E, '이체 금액은 모두 양수', report.transfers.every((t) => t.amount > 0), JSON.stringify(report.transfers));
  const positiveBalance = report.members.filter((m) => m.balance > 0).reduce((s, m) => s + m.balance, 0);
  rec(E, '이체 합 = 받을 돈 합', Math.abs(report.transfers.reduce((s, t) => s + t.amount, 0) - positiveBalance) <= 2, `${report.transfers.reduce((s, t) => s + t.amount, 0)} / ${positiveBalance}`);
  const quotient = splitAmount(100000, ['a', 'b', 'c']);
  eq(E, '10만원 3분할 합계 유지', Object.values(quotient).reduce((s, v) => s + v, 0), 100000);
  eq(E, '10만원 3분할 최대-최소 1원', Math.max(...Object.values(quotient)) - Math.min(...Object.values(quotient)), 1);
  rec(E, '10만원 3분할 검증', validateExactSplit(100000, quotient).valid, JSON.stringify(validateExactSplit(100000, quotient)));
  const dupSplit = splitAmount(100, ['a', 'a', 'b']);
  eq(E, '중복 참여자 분할은 사람 수로', [Object.keys(dupSplit).length, Object.values(dupSplit).reduce((s, v) => s + v, 0)], [2, 100]);
  eq(E, '0원 지출 분할', splitAmount(0, ['a', 'b']), { a: 0, b: 0 });

  /* ══ C06 제명·중복·사라진 결제자 ═══════════════════ */
  const F = 'C06 제명·정합성';
  const withGone = settleExpenses([expenseFixture({ payer_id: 'a', amount: 40000, participant_ids: ['a', 'b', 'c', 'd'] })], members3);
  eq(F, '제명된 참여자 몫은 남은 3명이 나눈다', withGone.share, { a: 13334, b: 13333, c: 13333 });
  eq(F, '제명 후 잔액 합 0', Math.round(sumBalances(withGone)), 0);
  rec(F, '제명된 참여자는 이체에 없음', withGone.transfers.every((t) => t.from_id !== 'd' && t.to_id !== 'd'), '');
  const gonePayer = settleExpenses([expenseFixture({ payer_id: 'ghost', amount: 30000, participant_ids: ['a', 'b', 'c'] })], members3);
  eq(F, '사라진 결제자 지출도 잔액 합 0', Math.round(sumBalances(gonePayer)), 0);
  rec(F, '사라진 결제자 키가 남지 않음', !('ghost' in gonePayer.paid), '');
  const exactGone = settleExpenses([expenseFixture({ payer_id: 'a', amount: 30000, participant_ids: ['d'], split_mode: 'exact', exact_amounts: { d: 30000 } })], members3);
  eq(F, '직접분담 대상이 모두 나가면 남은 인원이 나눈다', exactGone.share, { a: 10000, b: 10000, c: 10000 });
  eq(F, '그때도 잔액 합 0', Math.round(sumBalances(exactGone)), 0);
  const exactPartial = settleExpenses([expenseFixture({ payer_id: 'a', amount: 30000, participant_ids: ['b', 'd'], split_mode: 'exact', exact_amounts: { b: 10000, d: 20000 } })], members3);
  eq(F, '직접분담 일부 제명: 남은 금액은 남은 부담자 몫으로 맞춤', exactPartial.share, { a: 0, b: 30000, c: 0 });
  eq(F, '그때도 잔액 합 0', Math.round(sumBalances(exactPartial)), 0);
  const duplicateExpense = settleExpenses([expenseFixture({ payer_id: 'a', amount: 0, participant_ids: ['a', 'a'] })], members3);
  eq(F, '0원·중복 참여자 지출 안전', [duplicateExpense.total, duplicateExpense.transfers.length], [0, 0]);
  const emptyParticipants = settleExpenses([expenseFixture({ payer_id: 'a', amount: 9000, participant_ids: [] })], members3);
  eq(F, '참여자 빈 지출은 전원 분담', emptyParticipants.share, { a: 3000, b: 3000, c: 3000 });
  const oneMember = settleExpenses([expenseFixture({ payer_id: 'a', amount: 9000, participant_ids: ['a'] })], [memberFixture('a', '혼자', { is_me: true })]);
  eq(F, '혼자 정산은 이체 없음', [oneMember.total, oneMember.transfers.length], [9000, 0]);
  const reportOrphan = buildSettlementReport({ plan: pLong, members: members3, expenses: [expenseFixture({ participant_ids: ['a', 'd'] })] });
  rec(F, '리포트 참여자에 없는 이름은 —로', reportOrphan.expenses[0].participants.includes('—'), reportOrphan.expenses[0].participants);

  /* ══ C07 공유 스냅샷 연쇄 ═══════════════════════════ */
  const G = 'C07 공유 스냅샷';
  const emojiMemo = '👨‍👩‍👧‍👦 가족 ✈️ 도어락 4829 비번: Abc(1234) '.repeat(3);
  const manyItems = Array.from({ length: 45 }, (_, i) =>
    itemFixture({ id: `s${i}`, day_index: (i % 5) + 1, sort_order: i, time: `0${(i % 9) + 1}:00`.slice(-5), title: `장소 ${i} 🍜`, memo: emojiMemo, lat: 35 + i / 100, lng: 135 + i / 100 }),
  );
  const pShare = planFixture({ id: 'plan_share', title: '가족 👨‍👩‍👧‍👦 4박 5일', pinned_info: [{ id: 'pin1', label: '숙소 비번', value: '4829#' }], memo: '공용 메모', checklist: [{ id: 'c1', text: '여권', done: false }], flights: [flightFixture({ ref: 'PNR1234' })] });
  const code = await encodeShareSnapshot(pShare, manyItems);
  rec(G, '공유 코드가 한도 이내', code.length <= SHARE_URL_LIMIT, `${code.length} / ${SHARE_URL_LIMIT}`);
  eq(G, '공유 코드 형식', code.slice(0, 2), '1z');
  const decoded = await decodeShareSnapshot(code, 'slug238');
  eq(G, '공유 왕복: 제목·기간', [decoded?.plan.title, decoded?.plan.start_date, decoded?.plan.end_date], ['가족 👨‍👩‍👧‍👦 4박 5일', '2026-12-14', '2026-12-18']);
  eq(G, '공유 왕복: 장소 수', decoded?.items.length, 45);
  eq(G, '공유 왕복: 이모지 유지', decoded?.items[0].memo.startsWith('👨‍👩‍👧‍👦'), true);
  eq(G, '숙소 비밀번호는 링크에 없음', decoded?.plan.pinned_info.length, 0);
  eq(G, 'PNR은 링크에 없음', decoded?.plan.flights[0].ref, '');
  eq(G, '준비물은 담김', decoded?.plan.checklist.map((c) => [c.text, c.done]), [['여권', false]]);
  rec(G, '장소 메모의 비밀번호는 요약에서 가려진다', maskSecretText('숙소 비번 4829').includes('•••'), maskSecretText('숙소 비번 4829'));
  // v23.9: 링크를 받은 누구나 여는 스냅샷이라 라벨이 붙은 비밀번호는 링크 안에서도 가린다.
  const shareMemo = decoded?.items[0].memo ?? '';
  rec(G, '공유 스냅샷 장소 메모의 비밀번호는 가름', !shareMemo.includes('4829') && !shareMemo.includes('Abc(1234)') && shareMemo.includes('•••'), shareMemo.slice(0, 80));
  rec(G, '공유 스냅샷 장소 메모의 보통 글은 유지', shareMemo.includes('가족') && shareMemo.includes('✈️'), shareMemo.slice(0, 80));
  // 제목 왕복 — 비밀번호가 없는 제목은 그대로, 비밀번호가 붙은 제목만 가린다.
  const secretTitle = await decodeShareSnapshot(
    await encodeShareSnapshot(planFixture({ title: '숙소 비번 4829 가족여행' }), [itemFixture({ title: '장소' })]),
  );
  rec(G, '공유 왕복: 제목의 비밀번호는 가름', !(secretTitle?.plan.title ?? '').includes('4829') && (secretTitle?.plan.title ?? '').includes('가족여행'), secretTitle?.plan.title ?? '');
  rec(G, '공유 왕복: 보통 제목은 글자 그대로', decoded?.plan.title === '가족 👨‍👩‍👧‍👦 4박 5일', decoded?.plan.title ?? '');
  const blankTitle = await decodeShareSnapshot(await encodeShareSnapshot(planFixture({ title: '' }), [itemFixture({ title: '장소' })]));
  eq(G, '빈 제목 일정도 링크가 열린다', [blankTitle?.plan.title, blankTitle?.items.length], ['공유된 일정', 1]);
  eq(G, '빈 장소명은 장소로 대체', (await decodeShareSnapshot(await encodeShareSnapshot(planFixture(), [itemFixture({ title: '' })])))?.items[0].title, '장소');
  eq(G, '깨진 코드는 null', await decodeShareSnapshot('1z!!!!'), null);
  eq(G, '다른 버전 코드는 null', await decodeShareSnapshot('1r' + Buffer.from(JSON.stringify({ v: 9, t: 'x' })).toString('base64url')), null);
  const bigItems = Array.from({ length: 140 }, (_, i) => itemFixture({ id: `b${i}`, day_index: (i % 5) + 1, sort_order: i, title: `아주 긴 장소 이름 ${i} `.repeat(3), address: `오사카시 주오구 긴 주소 ${i} `.repeat(2) }));
  const bigCode = await encodeShareSnapshot(planFixture(), bigItems);
  rec(G, '아주 긴 일정도 한도 이내로 줄인다', bigCode.length <= SHARE_URL_LIMIT, `${bigCode.length} / ${SHARE_URL_LIMIT}`);
  const bigDecoded = await decodeShareSnapshot(bigCode);
  rec(G, '줄인 링크는 빠진 장소 수를 알린다', (bigDecoded?.dropped ?? 0) > 0 && (bigDecoded?.items.length ?? 0) > 0, `items=${bigDecoded?.items.length}, dropped=${bigDecoded?.dropped}`);
  rec(G, '줄인 링크도 제목·기간 유지', bigDecoded?.plan.start_date === '2026-12-14', '');
  eq(G, '이모지 자르기는 글자 단위', clipText('😀😀😀😀', 3), '😀😀…');

  /* ══ C08 오프라인 HTML 팩 연쇄 ═════════════════════ */
  const H = 'C08 오프라인 팩';
  const evilPlan = planFixture({ id: 'plan_evil', title: '</script><img src=x onerror=alert(1)>', pinned_info: [{ id: 'p1', label: '숙소 <비번>', value: '4829"' }] });
  const evilPack = buildOfflinePack(
    evilPlan,
    [
      itemFixture({ id: 'e1', day_index: 1, time: '10:00', title: '<b>굵게</b>', memo: '"quoted" & <i>x</i>', address: '<script>alert(2)</script>', lat: 34.6687, lng: 135.5013, voucher: { code: 'A&B', note: '5" 할인', img: '' } }),
      itemFixture({ id: 'e2', day_index: 1, time: '12:00', title: '옆 장소', lat: 34.67, lng: 135.5 }),
    ],
    [expenseFixture({ amount: 1000 })],
    [memberFixture('a', '성우', { is_me: true })],
    '성우',
  );
  const html = buildOfflinePackHtml(evilPack);
  rec(H, 'HTML 팩: 원시 script 태그 없음', !html.includes('<script') && !html.includes('</script><img'), '');
  rec(H, 'HTML 팩: img 태그 없음', !html.includes('<img src=x'), '');
  rec(H, 'HTML 팩: 꺾쇠·따옴표 이스케이프', html.includes('&lt;/script&gt;') && html.includes('&quot;quoted&quot; &amp;'), '');
  rec(H, 'HTML 팩: 숙소 정보 포함', html.includes('4829&quot;'), '');
  rec(H, 'HTML 팩: 바우처 코드 이스케이프', html.includes('A&amp;B'), '');
  rec(H, 'HTML 팩: Day·현지 시각 안내', html.includes('Day 1') && html.includes('현지 시각'), '');
  rec(H, 'HTML 팩: 좌표 스케치', sketchPoints(evilPack).pts.length === 2 && html.includes('<svg'), String(sketchPoints(evilPack).pts.length));
  eq(H, '스케치 좌표는 SVG 상자 안', sketchPoints(evilPack).pts.every((p) => p.x >= 0 && p.x <= 320 && p.y >= 0 && p.y <= 180), true);
  rec(H, 'HTML 팩: 거리 안내', html.includes('km'), '');
  eq(H, 'HTML 팩: 장소 수는 기간 안만', evilPack.placeCount, 2);
  const outOfRangePack = buildOfflinePack(pShort, [...merged, itemFixture({ day_index: 8, title: '기간 밖' })]);
  eq(H, '기간 밖 장소는 팩 개수에서 빠짐', outOfRangePack.placeCount, merged.filter((i) => i.day_index <= 3).length);
  eq(H, '팩에는 기간 밖 Day가 없음', outOfRangePack.days.length, 3);
  const dayPacks = buildOfflinePack(planFixture({ start_date: '2026-12-14', end_date: '2026-12-14' }), [itemFixture({ day_index: 1, title: '하루' })]);
  eq(H, '하루 일정 팩', [dayPacks.days.length, dayPacks.days[0].stops.length], [1, 1]);

  /* ══ C09 라이브 상태 연쇄 ═══════════════════════════ */
  const I = 'C09 라이브 상태';
  let live = withLiveStatus(undefined, 'u1', '김철수', '도착완료');
  live = withLiveStatus(live, 'u2', '김철수', '출발함');
  eq(I, '동명이인 두 명의 상태가 모두 남는다', Object.keys(live).sort(), ['u1', 'u2']);
  eq(I, '동명이인 A 상태 유지', liveStatusOf(live, ['u1']), '도착완료');
  const legacy = { 김철수: '도착완료' } as any;
  const promoted = withLiveStatus(legacy, 'u1', '김철수', '출발함');
  eq(I, '레거시 이름 키는 새 키로 승격', [Object.keys(promoted), liveStatusOf(promoted, ['u1'])], [['u1'], '출발함']);
  const objectLegacy = { 김철수: { name: '김철수', status: '준비중' } } as any;
  eq(I, '레거시 객체 키도 승격', Object.keys(withLiveStatus(objectLegacy, 'u1', '김철수', '출발함')), ['u1']);
  eq(I, '같은 사람 재변경은 키 하나', Object.keys(withLiveStatus(withLiveStatus(undefined, 'u1', '성우', '준비중'), 'u1', '성우', '출발함')), ['u1']);
  eq(I, '3단계 순환', [nextLiveState('준비중'), nextLiveState('출발함'), nextLiveState('도착완료')], ['출발함', '도착완료', '준비중']);
  eq(I, '모르는 상태는 준비중으로', nextLiveState('알수없음'), '준비중');
  eq(I, '초대 지인 상태 매핑', [GUEST_TO_LIVE.shared, GUEST_TO_LIVE.moving, GUEST_TO_LIVE.arrived], ['준비중', '출발함', '도착완료']);
  eq(I, '이름 키만 지우면 user_id 키는 남는다', Object.keys(withoutLiveStatus({ u1: { name: 'A', status: '출발함' } } as any, ['A'])), ['u1']);
  eq(I, 'user_id 키 삭제', Object.keys(withoutLiveStatus({ u1: { name: 'A', status: '출발함' } } as any, ['u1'])), []);
  eq(I, '빈 map 조회는 undefined', liveStatusOf(undefined, ['u1']), undefined);
  eq(I, '레거시 문자열 값도 읽는다', liveStatusOf({ 성우: '출발함' } as any, ['성우']), '출발함');

  /* ══ C10 투표 연쇄 ═══════════════════════════════ */
  const J = 'C10 투표';
  const poll = normalizePoll({ id: 'po1', question: '점심?', options: [{ id: 'o1', name: 'A', votes: 0 }, { id: 'o2', name: 'B', votes: 0 }] });
  const voted1 = castBallot(poll, { id: 'u1', name: '성우' }, ['o1']);
  eq(J, '1표', [voted1.options.map((o) => o.votes), voted1.ballots.length], [[1, 0], 1]);
  const revoted = castBallot(voted1, { id: 'u1', name: '성우' }, ['o2']);
  eq(J, '재투표는 교체', [revoted.options.map((o) => o.votes), revoted.ballots.length], [[0, 1], 1]);
  eq(J, '내 표 찾기', myBallot(revoted, { id: 'u1', name: '성우' })?.option_ids, ['o2']);
  const multi = normalizePoll({ id: 'po2', multi: true, options: [{ id: 'a', name: 'A', votes: 0 }, { id: 'b', name: 'B', votes: 0 }, { id: 'c', name: 'C', votes: 0 }] });
  const multiVote = castBallot(multi, { id: 'u2', name: '민지' }, ['a', 'b', 'a']);
  eq(J, '복수 선택은 중복 제거', multiVote.options.map((o) => o.votes), [1, 1, 0]);
  const singlePick = castBallot(poll, { id: 'u3', name: '재현' }, ['o2', 'o1']);
  eq(J, '단일 선택은 첫 하나만', singlePick.options.map((o) => o.votes), [0, 1]);
  eq(J, '마감된 투표는 그대로', castBallot({ ...poll, closed: true }, { id: 'u1', name: '성우' }, ['o1']).ballots.length, 0);
  eq(J, '없는 선택지는 무시', castBallot(poll, { id: 'u1', name: '성우' }, ['nope']).options.map((o) => o.votes), [0, 0]);
  eq(J, '동점이면 후보 전부', pollWinner(castBallot(castBallot(poll, { id: 'u1', name: 'A' }, ['o1']), { id: 'u2', name: 'B' }, ['o2']))?.name, 'A');
  const legacyBallot = normalizePoll({ id: 'po3', options: [{ id: 'x', name: 'X', votes: 2 }], ballots: [{ voter: '지인', option_ids: ['x'], voted_at: '2026-12-01T00:00:00Z' }] });
  eq(J, '명단 없는 옛 표 수', unattributedVotes(legacyBallot), 1);
  eq(J, '표 합계', pollTotal(revoted), 1);
  eq(J, '투표 참여 현황', voterSummary(voted1, ['성우', '민지']).nonVoters, ['민지']);
  eq(J, '손상된 투표 정리', normalizePoll({ options: [{ id: 'a', name: 'A', votes: -3 as number }] } as any).options[0].votes, 0);

  /* ══ C11 날씨 → 준비물 → 휴무 ═══════════════════════ */
  const K = 'C11 날씨·준비물';
  const payload = {
    timezone: 'Asia/Tokyo',
    daily: {
      time: ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'],
      weather_code: [61, 71, 0, 95, 45],
      temperature_2m_max: [9, 2, 12, 15, 8],
      temperature_2m_min: [3, -3, 5, 9, 1],
      precipitation_probability_max: [80, 70, 0, 90, 10],
    },
  };
  const fc = parseOpenMeteo(payload, '도쿄');
  eq(K, '예보 5일 파싱', fc?.days.length, 5);
  eq(K, '비 코드는 비', [weatherMeta(61).emoji, weatherMeta(71).emoji], ['🌧️', '🌨️']);
  eq(K, '날짜별 예보', forecastForDate(fc, '2026-12-16')?.tMax, 12);
  eq(K, '예보 범위 밖은 null', forecastForDate(fc, '2026-12-25'), null);
  rec(K, '예보 범위 판정', !isForecastDate(fc, '2026-12-25'), '');
  eq(K, '기온 범위 표기', tempRange(fc!.days[1]), '2°/-3°');
  const rainPack = recommendPacking([{ code: 61, tMax: 9, tMin: 3, precip: 80 }, { code: 71, tMax: 2, tMin: -3, precip: 70 }]);
  const rainItems = rainPack.flatMap((g) => g.items.map((i) => i.ko));
  rec(K, '비·눈이면 우산·방수 추천', rainPack.some((g) => g.id === 'rain') && rainItems.some((t) => /우산/.test(t)), rainItems.join(','));
  rec(K, '추위도 함께 추천', rainPack.some((g) => g.id === 'cold'), rainPack.map((g) => g.id).join(','));
  eq(K, '이미 챙긴 우산은 다시 추천하지 않음', recommendPacking([{ code: 61, tMax: 9, tMin: 3, precip: 80 }], ['접이식 우산']).flatMap((g) => g.items.map((i) => i.ko)).includes('접이식 우산'), false);
  eq(K, '휴무일: 월요일 미술관', isClosedOnDay('2026-12-14', 1, '월'), true);
  eq(K, '다음 날로 옮기면 경고 해제', isClosedOnDay('2026-12-14', 2, '월'), false);
  eq(K, '날짜가 하루 밀리면 요일도 밀린다', weekdayKo('2026-12-16', 1), '수');
  eq(K, '연중무휴는 경고 없음', isClosedOnDay('2026-12-14', 1, '연중무휴'), false);
  rec(K, '거리 표기(직선·도심 도보)', distanceLabel(0.32).startsWith('직선 약 320m') && distanceLabel(0.32).includes('도심 도보'), distanceLabel(0.32));
  rec(K, '거리 1km 이상(차로)', distanceLabel(2.4).startsWith('직선 약 2.4km') && distanceLabel(2.4).includes('차로'), distanceLabel(2.4));

  /* ══ C12 항공편 시간대 연쇄 ═════════════════════════ */
  const L = 'C12 항공편';
  const fLa = flightFixture({ id: 'f_la', code: 'KE017', dep_airport: 'ICN 인천국제공항', dep_time: '14:00', arr_airport: 'LAX 로스앤젤레스국제공항', arr_time: '08:50' });
  const pLa = planFixture({ id: 'plan_la', destination: '미국 로스앤젤레스', start_date: '2026-12-14', end_date: '2026-12-18', flights: [fLa], currency: 'USD' });
  const laRows = airportItemsForFlight(pLa, fLa);
  eq(L, '서향 장거리도 같은 날 도착', laRows.map((r) => [r.day_index, r.time]), [[1, '14:00'], [1, '08:50']]);
  eq(L, '공항 시간대', flightTimezones(fLa), { dep: 'Asia/Seoul', arr: 'America/Los_Angeles' });
  eq(L, '비행시간(시차 반영 11시간 50분)', flightDurationMinutes(pLa, fLa), 710);
  eq(L, '도착 오프셋 0일', flightArrivalDayOffset(pLa, fLa, 1), 0);
  eq(L, '공항 제목에 도시명 중복 없음', laRows.map((r) => r.title), ['인천국제공항 출발', '로스앤젤레스국제공항 도착']);
  const order = chronologicalDayOrder(pLa, [...laRows.map((r, idx) => itemFixture({ id: `la${idx}`, day_index: 1, sort_order: idx + 1, time: r.time, title: r.title, flight_id: 'f_la', flight_leg: r.flight_leg, category: 'move' })), itemFixture({ id: 'la_hotel', day_index: 1, sort_order: 9, time: '11:00', title: '호텔' })], 1);
  eq(L, '현지 시각 순서(출발 14:00 KST → 도착 08:50 PST → 호텔 11:00 PST)', order, ['la0', 'la1', 'la_hotel']);
  eq(L, '서향 왕복(+2일) 항공편', airportItemsForFlight(planFixture({ start_date: '2026-12-14', end_date: '2026-12-16' }), flightFixture({ dep_airport: 'LAX 로스앤젤레스국제공항', dep_time: '23:00', arr_airport: 'ICN 인천국제공항', arr_time: '05:00', leg: '귀국편' })).map((r) => r.day_index), [3, 3]);
  eq(L, '같은 공항 왕복은 거부', flightRouteIssue('ICN', 'ICN'), 'same_airport');
  eq(L, '모르는 공항 코드', flightRouteIssue('ICN', 'ZZZ'), 'unknown_airport');
  eq(L, '공항 검색(하와이)', findAirport('하와이')?.code, 'HNL');

  /* ══ C13 라우팅·공유 링크 ═══════════════════════════ */
  const M = 'C13 라우팅';
  eq(M, '공유 링크 형식', shareUrl('abc123'), 'http://localhost/#/s/abc123');
  eq(M, '스냅샷이 붙은 공유 링크', shareUrl('abc123', '1zXYZ'), 'http://localhost/?d=1zXYZ#/s/abc123');
  eq(M, '공동보관함 초대 링크', stashInviteUrl('jeju-9f2c'), 'http://localhost/#/stash?board=jeju-9f2c');
  loc.hash = '#/s/AbC123';
  eq(M, '해시 공유 경로 파싱', parseLocation(), { name: 'share', slug: 'AbC123' });
  loc.hash = '#/plan/plan_x';
  eq(M, '해시 일정 경로 파싱', parseLocation(), { name: 'plan', id: 'plan_x' });
  loc.hash = '#/stash?board=jeju-9f2c';
  eq(M, '해시 보관함 초대 파싱', parseLocation(), { name: 'stash', invite: 'jeju-9f2c' });
  loc.hash = '#/s/%E0%A4%A';
  eq(M, '깨진 퍼센트 인코딩도 앱이 죽지 않음', parseLocation().name, 'share');
  loc.hash = '';
  eq(M, '해시 없으면 홈', parseLocation(), { name: 'home' });
  eq(M, '공유 링크에 코드 없음', sharePayloadCode(), null);
  eq(M, '알 수 없는 경로는 홈', parseLocation().name, 'home');

  /* ══ C14 백업 검사 → 복원 ═══════════════════════════ */
  const N = 'C14 백업 복원';
  const goodState = JSON.stringify({
    seeded: true,
    plans: [{ id: 'p1', title: '파리 4박 5일', start_date: '2026-12-14', end_date: '2026-12-18', flights: [], checklist: [], pinned_info: [] }],
    items: [
      { id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 1, time: '', title: '장소' },
      { id: 'i2', plan_id: 'p1', day_index: 9, sort_order: 2, time: '', title: '기간 밖 장소' },
    ],
    members: [], expenses: [],
  });
  const goodFile = { app: 'moaplan', items: { 'moaplan.demo.state.v2': goodState, 'moaplan.demo.session.v1': JSON.stringify({ id: 'u1' }) } };
  rec(N, '정상 백업 통과', validateBackupFile(goodFile).ok, '');
  rec(N, '일정이 배열이 아니면 거부', !validateBackupFile({ items: { 'moaplan.demo.state.v2': JSON.stringify({ plans: {} }) } }).ok, '');
  rec(N, '날짜가 객체면 거부', !validateBackupFile({ items: { 'moaplan.demo.state.v2': JSON.stringify({ plans: [{ id: 'p', title: 't', start_date: {}, end_date: '2026-12-18' }] }) } }).ok, '');
  rec(N, '항공편이 문자열이면 거부', !validateBackupFile({ items: { 'moaplan.demo.state.v2': JSON.stringify({ plans: [{ id: 'p', title: 't', start_date: '2026-12-14', flights: 'x' }] }) } }).ok, '');
  // v23.11 부터 '항목이 0건'은 파일 오류(invalid)와 구분해 empty 로 알려 준다(복원 화면 문구가 달라진다).
  eq(N, '항목 없는 파일', validateBackupFile({ app: 'moaplan' }).error, 'empty');
  eq(N, '빈 항목 파일', validateBackupFile({ items: { other: 'x' } }).error, 'empty');
  eq(N, '깨진 JSON', validateBackupFile({ items: { 'moaplan.demo.state.v2': '{oops' } }).error, 'bad-state');
  const restored = JSON.parse(goodState);
  const restoredPlan = planFixture(restored.plans[0]);
  const summaryRestored = buildScheduleSummary({ plan: restoredPlan, items: restored.items.map((i: any) => itemFixture(i)) as PlanItem[] });
  rec(N, '복원 후 요약: 기간 밖 장소는 알린다', summaryRestored.includes('기간(5일) 밖'), '');
  eq(N, '복원 후 팩 장소 수(기간 안)', buildOfflinePack(restoredPlan, restored.items.map((i: any) => itemFixture(i))).placeCount, 1);
  eq(N, '복원 후 D-day 계산', dday(restoredPlan.start_date, restoredPlan.end_date, 'Asia/Seoul', new Date('2026-12-13T12:00:00+09:00')).label, 'D-1');
  noNaN(N, '복원 후 기간 표기', formatRange(restoredPlan.start_date, restoredPlan.end_date));

  /* ══ C15 권한 연쇄 ═════════════════════════════════ */
  const O = 'C15 권한';
  setPro(false);
  eq(O, '무료 상태', [isPro(), getProInfo().until], [false, null]);
  const trial = startTrial();
  eq(O, '체험 7일', [trial.kind, getProInfo().daysLeft], ['trial', 7]);
  rec(O, '체험 중 패스 구매는 이어서 더한다', startPass().kind === 'pass' && (getProInfo().daysLeft ?? 0) >= 36, String(getProInfo().daysLeft));
  rec(O, '이미 더 긴 권한이 있으면 서버 복원은 무시', !restoreEntitlement(new Date(Date.now() + 2 * 86400000).toISOString(), 'trial'), '');
  rec(O, '더 긴 서버 권한은 복원', restoreEntitlement(new Date(Date.now() + 90 * 86400000).toISOString(), 'pass'), '');
  eq(O, '복원 후 종류', getProInfo().kind, 'pass');
  rec(O, '만료된 서버 권한은 무시', !restoreEntitlement('2020-01-01T00:00:00Z', 'pass'), '');
  setPro(false);
  eq(O, '끄면 기록 삭제', [isPro(), getProInfo().expired], [false, false]);

  /* ══ C16 환율 계산기 → 지출 → 정산 ══════════════════ */
  const P = 'C16 환율·지출';
  eq(P, '금액 입력 정리(쉼표·통화기호)', normalizeAmountText('₩1,234.5'), '1234.5');
  eq(P, '소수점 두 번은 첫 점만', normalizeAmountText('1..2'), '1.2');
  eq(P, '음수는 빈 값', normalizeAmountText('-5000'), '');
  eq(P, '0.5엔 표기', normalizeAmountText('0.5'), '0.5');
  eq(P, '16자리는 15자리로', normalizeAmountText('12345678901234567').length, 15);
  eq(P, '엔화는 정수 자리', currencyDecimals('JPY'), 0);
  eq(P, '달러는 소수 두 자리', currencyDecimals('USD'), 2);
  eq(P, '5,000엔 × 9.4 = 47,000원', krwFromLocal(5000, 9.4), 47000);
  eq(P, '47,000원 ÷ 9.4 = 5,000엔', localFromKrw(47000, 9.4, 'JPY'), 5000);
  eq(P, '달러 반올림', formatAmount(12.345, 'USD'), '12.35');
  eq(P, '엔 반올림 없음', formatAmount(12.6, 'JPY'), '13');
  eq(P, '쉼표만 있는 입력은 거부', parseAmountInput(',,'), null);
  eq(P, '0은 거부', parseAmountInput('0'), null);
  eq(P, '환율 0이면 0원', krwFromLocal(1000, 0), 0);
  eq(P, '환율 없음(NaN)도 0원', krwFromLocal(1000, Number.NaN), 0);
  eq(P, '엔 빠른 금액 칩', quickAmounts('JPY'), [100, 500, 1000, 5000, 10000]);
  eq(P, '모르는 통화 칩(환율 0)', quickAmounts('XYZ', 0), [10, 50, 100, 500]);
  eq(P, '환율 표기', formatRate(1380.4), '1,380');
  // v23.29 부터 100단위 표기(칩·계산기 공통) — 9.4원처럼 20원 미만 통화는 ¥100 = 940원.
  rec(P, '환율 문구', rateLine(9.4, 'JPY') === '¥100 = 940원', rateLine(9.4, 'JPY'));

  resetRatesForTest();
  applySnapshotForTest({ base: 'KRW', rates: { KRW: 1, JPY: 9.1, USD: 1300, EUR: 1450 }, asOf: '2026-12-13', fetchedAt: new Date().toISOString(), source: 'test' });
  const rateInfo = rateForPlan({ id: 'plan_rate', currency: 'JPY', exchange_rate: 9.4 });
  eq(P, '일정 환율은 실시간 우선', [rateInfo.rate, rateInfo.source], [9.1, 'live']);
  setManualRate('plan_rate', 'JPY', 9.8);
  eq(P, '직접 입력이 가장 우선', [rateForPlan({ id: 'plan_rate', currency: 'JPY', exchange_rate: 9.4 }).rate, rateForPlan({ id: 'plan_rate', currency: 'JPY' }).manual], [9.8, true]);
  clearManualRate('plan_rate', 'JPY');
  eq(P, '직접 입력을 지우면 실시간', rateForPlan({ id: 'plan_rate', currency: 'JPY', exchange_rate: 9.4 }).rate, 9.1);
  applySnapshotForTest(null);
  eq(P, '실시간이 없으면 일정 저장값', rateForPlan({ id: 'plan_rate', currency: 'JPY', exchange_rate: 9.4 }).rate, 9.4);
  eq(P, '손상된 저장값은 고정값', rateForPlan({ id: 'plan_rate', currency: 'JPY', exchange_rate: Number.NaN }).source, 'fixed');
  eq(P, '원화는 1', rateForPlan({ id: 'plan_rate', currency: 'KRW', exchange_rate: 0 }).rate, 1);
  resetRatesForTest();

  /* ══ C17 시간대 경계 연쇄(도시 변경 × 날짜 변경) ═══ */
  const Q = 'C17 시간대 경계';
  eq(Q, '호놀룰루는 한국보다 19시간 느림', offsetDiffLabel('Pacific/Honolulu', 'ko', new Date('2026-12-16T00:00:00Z')), '한국보다 19시간 느림');
  eq(Q, '호놀룰루 오프셋', utcOffsetLabel('Pacific/Honolulu', new Date('2026-12-16T00:00:00Z')), 'UTC-10');
  eq(Q, '호놀룰루 현지 날짜가 하루 전', zonedDateISO(new Date('2026-12-16T05:00:00Z'), 'Pacific/Honolulu'), '2026-12-15');
  const pIsland = planFixture({ start_date: '2026-12-14', end_date: '2026-12-18', destination: '미국 호놀룰루', destination_meta: { tz: 'Pacific/Honolulu' } as any });
  eq(Q, '한국 12-16 아침은 호놀룰루 3일차', planTodayDayIndex(pIsland, new Date('2026-12-16T08:00:00+09:00')), 2);
  eq(Q, '일정 종료도 현지 날짜 기준', isPlanEnded({ ...pIsland, end_date: '2026-12-15' }, new Date('2026-12-16T08:00:00+09:00')), false);
  eq(Q, '한국 날짜로는 이미 다음 날', isPlanEnded(planFixture({ start_date: '2026-12-14', end_date: '2026-12-15' }), new Date('2026-12-16T08:00:00+09:00')), true);
  eq(Q, 'DST 갭 보정', zonedTimeHHMM(zonedDateTimeToInstant('2026-03-29', '02:30', 'Europe/Paris'), 'Europe/Paris'), '03:30');
  eq(Q, '없는 시간대는 서울', planTimezone({ destination: '', destination_meta: { tz: 'Mars/Olympus' } as any }), 'Asia/Seoul');
  rec(Q, '시간대 유효성', !isValidTimeZone('Mars/Olympus'), '');

  /* ══ 결과 ══════════════════════════════════════ */
  const byChain = results.reduce<Record<string, { total: number; failed: number }>>((acc, row) => {
    acc[row.chain] = acc[row.chain] ?? { total: 0, failed: 0 };
    acc[row.chain].total += 1;
    if (!row.ok) acc[row.chain].failed += 1;
    return acc;
  }, {});
  const outData = {
    version: 'v23.8',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    byChain,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'qa-results/v238-unit.json', JSON.stringify(outData, null, 1));
  console.log(`\n단위 ${outData.total}건 · 통과 ${outData.passed} · 실패 ${outData.failed}`);
  console.log(Object.entries(byChain).map(([chain, v]) => `${chain} ${v.total - v.failed}/${v.total}`).join(' · '));
  process.exit(outData.failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
