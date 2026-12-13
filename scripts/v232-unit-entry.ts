/**
 * v23.2 (0.8.2) 단위 테스트 — 1초 환율 계산기 · 타임라인 길 찾기 · 카톡용 일정 요약.
 *
 *   node_modules/.bin/esbuild scripts/v232-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v232-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v232-unit.mjs qa-results/v232-unit.json
 *
 * 영역:
 *  ① 환율 계산 양방향(엔·동·달러, 반올림, 0/빈 입력)
 *  ② 빠른 금액 칩(통화별 지폐 단위·모르는 통화 추정·한국어 '만' 표기)
 *  ③ 길 찾기 URL(구글·카카오·네이버, 좌표 없음, 국내/해외 판별)
 *  ④ 카톡용 일정 요약(날짜·시간순, 메모·준비물, 영문 로케일)
 *  ⑤ 요약문 보안(항공편 PNR·숙소 비밀번호·바우처 미포함, 메모에 적힌 비밀번호 마스킹)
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
  // Node 22 부터 navigator 는 읽기 전용 접근자다.
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch {
  /* 브라우저 흉내만 내면 되므로 실패해도 넘어간다 */
}

import {
  currencyDecimals,
  formatAmount,
  krwFromLocal,
  localFromKrw,
  parseAmountInput,
  quickAmounts,
  quickChipLabel,
  rateLine,
} from '../src/lib/quickFx';
import { canFindDirections, directionUrlForApp, directionsUrl } from '../src/lib/mapLinks';
import {
  airportDisplay,
  airportItemsForFlight,
  findAirport,
  flightArrivalDayOffset,
  flightDurationMinutes,
  flightRouteKind,
  flightTimezones,
  searchAirports,
} from '../src/lib/airports';
import { isKoreaPoint } from '../src/lib/mapScope';
import { buildScheduleSummary, summaryDate, summaryDayCount } from '../src/lib/scheduleSummary';
import type { FlightCard, Plan, PlanItem } from '../src/types';

const results: { id: string; area: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `H-${String(seq).padStart(3, '0')}`, area, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL H-${String(seq).padStart(3, '0')} · [${area}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(area, name, a === b, `${a} ≠ ${b}`);
}
function near(area: string, name: string, actual: number, expected: number, tolerance = 0.0001) {
  rec(area, name, Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

/* ──────────────────────────────────────────────────────────────
 * 일정·항목 픽스처 (샘플 일정과 같은 모양: PNR·숙소 비번 포함)
 * ────────────────────────────────────────────────────────────── */
function planFixture(patch: Partial<Plan> = {}): Plan {
  const base: Plan = {
    id: 'plan_v232',
    owner_id: 'owner',
    title: '오사카 2박 3일 먹방 여행',
    kind: 'travel',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '오사카',
    memo: '',
    emoji: '🍜',
    share_slug: 'osaka-v232',
    is_public: true,
    travel_mode: true,
    currency: 'JPY',
    exchange_rate: 9.4,
    checklist: [
      { id: 'ck1', text: '여권', done: false, assignee: '공통' },
      { id: 'ck2', text: '유심', done: false, assignee: '지민' },
      { id: 'ck3', text: '충전기', done: true, assignee: '공통' },
    ],
    budget_krw: 0,
    flights: [
      {
        id: 'fl1',
        code: 'KE723',
        airline: '대한항공',
        leg: '출국편',
        dep_airport: 'ICN 인천 T2',
        dep_time: '09:00',
        arr_airport: 'KIX 간사이 T1',
        arr_time: '10:50',
        duration: '1시간 50분',
        gate: '248',
        seat: '32A',
        baggage: '위탁 23kg',
        ref: 'ABC92K',
      },
    ],
    pinned_info: [
      { id: 'pi1', label: '숙소 비번', value: '4829*' },
      { id: 'pi2', label: '와이파이', value: 'Namba_5G / osaka2026' },
      { id: 'pi3', label: '항공편', value: 'KE723 인천 09:00' },
    ],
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
    plan_id: 'plan_v232',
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

async function main() {
  /* ── ① 환율 계산 양방향 ─────────────────────────────── */
  const A = '환율 계산';
  near(A, '1,000엔 × 8.21원', krwFromLocal(1000, 8.21), 8210);
  near(A, '1,234엔 × 9.4원 (원 단위 반올림)', krwFromLocal(1234, 9.4), 11600);
  near(A, '10,000원 ÷ 8.21원 = 엔', localFromKrw(10000, 8.21, 'JPY'), 1218);
  near(A, '10,000원 ÷ 0.055원 = 동', localFromKrw(10000, 0.055, 'VND'), 181818);
  near(A, '1,000원 ÷ 1,380원 = 달러(소수 둘째)', localFromKrw(1000, 1380, 'USD'), 0.72);
  near(A, 'USD는 소수 둘째 자리', currencyDecimals('USD'), 2);
  near(A, 'JPY는 정수', currencyDecimals('JPY'), 0);
  near(A, 'VND는 정수', currencyDecimals('VND'), 0);
  near(A, '환율 0이면 0원', krwFromLocal(1000, 0), 0);
  near(A, '음수 환율이면 0원', krwFromLocal(1000, -3), 0);
  near(A, '원화 0이면 0', localFromKrw(0, 8.21, 'JPY'), 0);
  eq(A, '빈 입력은 null', parseAmountInput(''), null);
  eq(A, '글자만 있으면 null', parseAmountInput('abc'), null);
  eq(A, '쉼표 섞인 숫자', parseAmountInput('1,250'), 1250);
  eq(A, '통화 기호는 무시', parseAmountInput('¥ 300'), 300);
  eq(A, '0은 null(계산하지 않음)', parseAmountInput('0'), null);
  eq(A, '소수 입력', parseAmountInput('12.5'), 12.5);
  eq(A, '원화 표기(천 단위 쉼표)', formatAmount(1230000, 'KRW'), '1,230,000');
  eq(A, '엔은 정수 표기', formatAmount(1218.4, 'JPY'), '1,218');
  eq(A, '달러는 소수 둘째', formatAmount(12.5, 'USD'), '12.5');
  // v23.29 부터 1단위가 20원 미만인 통화는 100단위로 적는다(칩·계산기·카드 공통 규칙).
  eq(A, '환율 줄(엔)', rateLine(8.21, 'JPY'), '¥100 = 821원');
  eq(A, '환율 줄(동 소수)', rateLine(0.055, 'VND'), '₫100 = 5.5원');

  /* ── ② 빠른 금액 칩 ────────────────────────────────── */
  const B = '빠른 금액 칩';
  eq(B, 'JPY 칩', quickAmounts('JPY'), [100, 500, 1000, 5000, 10000]);
  eq(B, 'VND 칩은 만 단위', quickAmounts('VND'), [10000, 50000, 100000, 500000]);
  eq(B, 'USD 칩', quickAmounts('USD'), [5, 10, 20, 50, 100]);
  eq(B, 'EUR 칩', quickAmounts('EUR'), [5, 10, 20, 50, 100]);
  eq(B, 'THB 칩', quickAmounts('THB'), [50, 100, 300, 500, 1000]);
  eq(B, '모르는 통화(고액)', quickAmounts('XYZ', 900), [5, 10, 20, 50, 100]);
  eq(B, '모르는 통화(소액)', quickAmounts('XYZ', 0.02), [10000, 50000, 100000, 500000]);
  eq(B, '환율 없이 모르는 통화 기본값', quickAmounts('XYZ'), [10, 50, 100, 500]);
  eq(B, '한국어 만 표기', quickChipLabel(10000, 'ko'), '1만');
  eq(B, '한국어 5000 표기', quickChipLabel(5000, 'ko'), '5,000');
  eq(B, '영문 표기', quickChipLabel(10000, 'en'), '10,000');

  /* ── ③ 길 찾기 URL ─────────────────────────────────── */
  const C = '길 찾기';
  const osaka = { title: '오사카성', address: '1-1 Osakajo, Chuo-ku, Osaka', lat: 34.6873, lng: 135.5259 };
  const seongsu = { title: '성수 카페', address: '서울 성동구 성수동', lat: 37.5445, lng: 127.056 };
  const google = directionUrlForApp('google', osaka);
  rec(C, '구글맵 길 안내 주소', google.startsWith('https://www.google.com/maps/dir/?'), google);
  // v23.16 부터 구글맵 도착지는 좌표 대신 '이름 + 주소'로 넘긴다(해외에서 한글 지명이 더 잘 찾힌다).
  rec(C, '구글맵 도착지(이름+주소)', decodeURIComponent(google.split('destination=')[1].split('&')[0]).replace(/\+/g, ' ') === '오사카성 1-1 Osakajo, Chuo-ku, Osaka', google);
  rec(C, '구글맵 출발지는 비워 현재 위치', !google.includes('origin='), google);
  rec(C, '구글맵 이동 수단', google.includes('travelmode=transit'), google);
  const kakao = directionUrlForApp('kakao', seongsu);
  rec(C, '카카오맵 link/to', kakao.startsWith('https://map.kakao.com/link/to/'), kakao);
  rec(C, '카카오맵 이름·좌표', kakao.includes(encodeURIComponent('성수 카페')) && kakao.includes('37.5445,127.056'), kakao);
  const naver = directionUrlForApp('naver', seongsu);
  rec(C, '네이버지도 길찾기 경로', naver.startsWith('https://map.naver.com/p/directions/-/'), naver);
  rec(C, '네이버지도 도착지 좌표(경도,위도)', naver.includes('127.056,37.5445'), naver);
  const noCoords = directionUrlForApp('kakao', { title: '이치란 라멘' });
  rec(C, '좌표 없으면 이름 검색', noCoords.startsWith('https://map.kakao.com/link/search/'), noCoords);
  rec(C, '좌표 없으면 구글 검색', directionUrlForApp('google', { title: '이치란 라멘' }).includes('query') === false, '');
  rec(C, '좌표 없으면 네이버 검색', directionUrlForApp('naver', { title: '이치란 라멘' }).startsWith('https://map.naver.com/p/search/'), '');
  rec(C, '이름 없는 카드도 좌표가 있으면 안내 가능', canFindDirections({ lat: 1, lng: 2 }), '');
  rec(C, '아무 정보 없는 카드는 길 찾기 숨김', !canFindDirections({ title: '  ' }), '');
  rec(C, '기존 두 장소 길찾기(국내→카카오)', directionsUrl(seongsu, { ...seongsu, title: '성수 카페2' }).startsWith('https://map.kakao.com/'), '');
  rec(C, '기존 두 장소 길찾기(해외→구글)', directionsUrl(osaka, osaka).includes('google.com/maps/dir'), '');
  rec(C, '국내 좌표 판별', isKoreaPoint({ lat: 37.5445, lng: 127.056 }), '');
  rec(C, '해외 좌표 판별', !isKoreaPoint({ lat: 34.6873, lng: 135.5259 }), '');

  /* ── ④ 카톡용 일정 요약 ─────────────────────────────── */
  const D = '일정 요약';
  const plan = planFixture();
  const items: PlanItem[] = [
    itemFixture({ id: 'it_d1_b', day_index: 1, sort_order: 2, time: '14:00', title: '도톤보리 산책', memo: '점심은 타코야키', lat: 34.6687, lng: 135.5013 }),
    itemFixture({ id: 'it_d1_a', day_index: 1, sort_order: 1, time: '09:30', title: '난바역 도착', category: 'move' }),
    itemFixture({ id: 'it_d1_tbd', day_index: 1, sort_order: 3, time: '', title: '호텔 체크인', memo_pin: true }),
    itemFixture({ id: 'it_d2_a', day_index: 2, sort_order: 1, time: '10:00', title: '오사카성', memo: '입장권 미리 예약' }),
    itemFixture({
      id: 'it_voucher',
      day_index: 2,
      sort_order: 2,
      time: '19:00',
      title: '이치란 라멘',
      voucher: { code: 'VCH-7788-9911', note: '예약 19시', img: '' },
    }),
  ];
  const ko = buildScheduleSummary({ plan, items, lang: 'ko', shareUrl: 'https://dkdzlffptm-star.github.io/moaplan/#/s/osaka-v232' });
  rec(D, '제목이 첫 줄', ko.split('\n')[0] === '📋 오사카 2박 3일 먹방 여행', ko.split('\n')[0]);
  rec(D, '기간·박수·목적지', /2026\.12\.05\(토\) ~ 2026\.12\.07\(월\) · 2박 3일 · 오사카/.test(ko), ko.split('\n')[1]);
  rec(D, 'Day 1 머리글', ko.includes('Day 1 · 12.05(토)'), '');
  rec(D, 'Day 2 머리글', ko.includes('Day 2 · 12.06(일)'), '');
  rec(D, 'Day 3는 장소가 없어 생략', !ko.includes('Day 3'), '');
  const day1 = ko.slice(ko.indexOf('Day 1'), ko.indexOf('Day 2'));
  rec(D, 'Day 1은 시간순(09:30 → 14:00 → 미정)', /09:30[\s\S]*14:00[\s\S]*시간 미정/.test(day1), day1);
  rec(D, '메모가 한 줄로 붙는다', day1.includes('14:00 도톤보리 산책 — 점심은 타코야키'), '');
  rec(D, '단순 메모는 📝 표시', day1.includes('시간 미정 📝 호텔 체크인'), '');
  rec(D, '항공편 출도착', ko.includes('✈️ 항공편') && ko.includes('KE723') && ko.includes('인천 T2 09:00 → 간사이 T1 10:50'), ko);
  rec(D, '준비물(남은 것만)', ko.includes('🎒 준비물') && ko.includes('여권') && ko.includes('유심(지민)'), '');
  rec(D, '이미 챙긴 준비물은 빠진다', !ko.includes('충전기'), '');
  rec(D, '공유 링크', ko.includes('일정 자세히 보기: https://'), '');
  rec(D, '마무리 문구', ko.trimEnd().endsWith('📍 모아플랜에서 만든 일정이에요.'), ko.trimEnd().split('\n').slice(-1)[0]);
  rec(D, '날짜 표기(한국어)', summaryDate('2026-12-05', 'ko') === '12.05(토)', summaryDate('2026-12-05', 'ko'));
  rec(D, '일수 계산', summaryDayCount('2026-12-05', '2026-12-07') === 3, summaryDayCount('2026-12-05', '2026-12-07'));

  const en = buildScheduleSummary({ plan, items, lang: 'en' });
  rec(D, '영문: Day 머리글', en.includes('Day 1 · Dec 5 (Sat)'), en.split('\n').slice(0, 8).join(' | '));
  rec(D, '영문: Flights', en.includes('✈️ Flights'), '');
  rec(D, '영문: To pack', en.includes('🎒 To pack'), '');
  rec(D, '영문: Time TBD', en.includes('Time TBD'), '');
  rec(D, '영문: 박수', en.includes('2 nights, 3 days'), '');

  const empty = buildScheduleSummary({ plan: planFixture({ flights: [], checklist: [] }), items: [], lang: 'ko' });
  rec(D, '항목 없으면 안내 한 줄', empty.includes('아직 넣은 장소가 없어요'), empty);
  rec(D, '항공편 없으면 항공편 절 없음', !empty.includes('✈️'), '');
  const done = buildScheduleSummary({
    plan: planFixture({ checklist: [{ id: 'c1', text: '여권', done: true, assignee: '공통' }] }),
    items,
    lang: 'ko',
  });
  rec(D, '준비물 다 챙기면 완료 문구', done.includes('준비물: 모두 챙겼어요'), '');
  const long = buildScheduleSummary({
    plan,
    items: Array.from({ length: 25 }, (_, i) => itemFixture({ day_index: 1, sort_order: i + 1, time: `${String(8 + (i % 12)).padStart(2, '0')}:00`, title: `장소 ${i + 1}` })),
    lang: 'ko',
  });
  rec(D, '하루 최대 20곳 + 외 N곳', long.includes('· 외 5곳') && !long.includes('장소 25'), '');

  /* ── ⑤ 요약문 보안 ─────────────────────────────────── */
  const E = '요약 보안';
  const secretPlan = planFixture({
    pinned_info: [
      { id: 'p1', label: '숙소 비번', value: '4829*' },
      { id: 'p2', label: '와이파이', value: 'Namba_5G' },
      { id: 'p3', label: '체크인', value: '15시 이후' },
    ],
  });
  const risky = buildScheduleSummary({
    plan: secretPlan,
    items: [
      ...items,
      itemFixture({ id: 'it_leak', day_index: 1, sort_order: 9, time: '22:00', title: '숙소 도착', memo: '문 비번 4829* 입니다' }),
    ],
    lang: 'ko',
    shareUrl: 'https://dkdzlffptm-star.github.io/moaplan/#/s/osaka-v232',
  });
  rec(E, '항공편 PNR(ABC92K) 없음', !risky.includes('ABC92K'), '');
  rec(E, '좌석 번호 없음', !risky.includes('32A'), '');
  rec(E, '숙소 비밀번호 없음', !risky.includes('4829*'), '');
  rec(E, '와이파이 비밀번호 없음', !risky.includes('Namba_5G'), '');
  rec(E, '바우처 코드 없음', !risky.includes('VCH-7788-9911'), '');
  rec(E, '메모에 적힌 비밀번호는 마스킹', risky.includes('문 비번 ••• 입니다'), risky.split('\n').filter((l) => l.includes('숙소 도착')).join(''));
  rec(E, '일반 고정정보(체크인 시각)도 싣지 않는다', !risky.includes('15시 이후'), '');
  rec(E, '숙소 이름 등 일정 내용은 남음', risky.includes('이치란 라멘'), '');


  /* ── ⑥ 해외 출발 항공편(전 세계 공항·시차·다구간) ────── */
  const F = '항공편';
  eq(F, '한글 도시명 검색(삿포로)', searchAirports('삿포로', 3).map((a) => a.code), ['CTS']);
  eq(F, '영문 도시명 검색(sapporo)', searchAirports('sapporo', 3)[0]?.code, 'CTS');
  eq(F, 'IATA 코드 검색(CTS)', searchAirports('CTS', 3)[0]?.code, 'CTS');
  eq(F, '한글 도시명 검색(파리)', searchAirports('파리', 3)[0]?.code, 'CDG');
  eq(F, '영문 공항명 검색(heathrow)', searchAirports('heathrow', 3)[0]?.code, 'LHR');
  rec(F, '뉴욕 검색은 뉴욕 공항들', searchAirports('뉴욕', 5).every((a) => ['JFK', 'EWR', 'LGA'].includes(a.code)) && searchAirports('뉴욕', 5).length >= 2, searchAirports('뉴욕', 5).map((a) => a.code).join(','));
  rec(F, '없는 곳은 빈 목록', searchAirports('zzzz', 3).length === 0, '');
  eq(F, '저장 표기(CDG)', airportDisplay('CDG'), 'CDG 샤를드골국제공항');
  eq(F, '카드 문자열에서 코드 찾기', findAirport('LHR 히스로공항')?.code, 'LHR');
  eq(F, '한국어 공항명으로 찾기', findAirport('신치토세공항')?.code, 'CTS');
  eq(F, '노선: 한국 출도착', flightRouteKind('ICN', 'NRT'), 'korea');
  eq(F, '노선: 국내', flightRouteKind('ICN', 'GMP'), 'domestic');
  eq(F, '노선: 해외↔해외', flightRouteKind('NRT', 'CTS'), 'foreign');
  eq(F, '노선: 해외↔해외(유럽)', flightRouteKind('CDG', 'LHR'), 'foreign');

  const fp = planFixture({ start_date: '2026-12-05', end_date: '2026-12-07' });
  const flight = (patch: Partial<FlightCard>): FlightCard => ({
    id: 'fl_test',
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
  });
  near(F, 'NRT 09:00 → CTS 10:35 비행시간(95분)', flightDurationMinutes(fp, flight({})) ?? -1, 95);
  eq(F, '같은 날 도착(+0)', flightArrivalDayOffset(fp, flight({})), 0);
  eq(F, 'CDG 10:30 → LHR 10:55 시차 반영 85분', flightDurationMinutes(fp, flight({ dep_airport: 'CDG', arr_airport: 'LHR', dep_time: '10:30', arr_time: '10:55' })) ?? -1, 85);
  eq(F, 'LHR 10:30 → CDG 12:55 같은 날', flightArrivalDayOffset(fp, flight({ dep_airport: 'LHR', arr_airport: 'CDG', dep_time: '10:30', arr_time: '12:55' })), 0);
  eq(F, 'NRT 23:30 → CTS 01:00 다음 날(+1)', flightArrivalDayOffset(fp, flight({ dep_time: '23:30', arr_time: '01:00' })), 1);
  eq(F, 'ICN 13:00 → LAX 08:00 같은 날(서향)', flightArrivalDayOffset(fp, flight({ dep_airport: 'ICN', arr_airport: 'LAX', dep_time: '13:00', arr_time: '08:00' })), 0);
  eq(F, 'ICN 13:00 → LAX 08:00 비행 12시간(12월 표준시)', flightDurationMinutes(fp, flight({ dep_airport: 'ICN', arr_airport: 'LAX', dep_time: '13:00', arr_time: '08:00' })) ?? -1, 720);
  eq(F, '시간대 자동 매칭(파리/런던)', flightTimezones(flight({ dep_airport: 'CDG', arr_airport: 'LHR' })), { dep: 'Europe/Paris', arr: 'Europe/London' });
  eq(F, '시간대 자동 매칭(도쿄/삿포로)', flightTimezones(flight({})), { dep: 'Asia/Tokyo', arr: 'Asia/Tokyo' });

  const cdgRows = airportItemsForFlight(fp, flight({ dep_airport: 'CDG 샤를드골국제공항', arr_airport: 'LHR 히스로공항', dep_time: '10:30', arr_time: '10:55' }));
  eq(F, '해외↔해외 편도 공항 일정 2개', cdgRows.length, 2);
  eq(F, '출발 일정은 1일차 파리', `${cdgRows[0].day_index}|${cdgRows[0].title.includes('파리')}`, '1|true');
  eq(F, '도착 일정은 같은 날 런던', `${cdgRows[1].day_index}|${cdgRows[1].title.includes('런던')}`, '1|true');
  rec(F, '공항 좌표 저장(지도 핀)', typeof cdgRows[0].lat === 'number' && typeof cdgRows[1].lng === 'number', '');
  const overnightRows = airportItemsForFlight(fp, flight({ dep_time: '23:30', arr_time: '01:00' }));
  eq(F, '자정 넘긴 편은 다음 날 도착 일정', overnightRows.find((r) => r.flight_leg === 'arr')?.day_index, 2);

  // 다구간(경유편 + 귀국편): 3일 일정에 4개 공항 일정이 Day 1·3 에 들어간다.
  const multi = planFixture({ start_date: '2026-12-05', end_date: '2026-12-07' });
  const leg1 = flight({ id: 'fl_leg1', leg: '경유편', dep_airport: 'NRT', arr_airport: 'CTS', dep_time: '09:00', arr_time: '10:35' });
  const leg2 = flight({ id: 'fl_leg2', leg: '귀국편', dep_airport: 'CTS', arr_airport: 'NRT', dep_time: '18:00', arr_time: '19:45' });
  const multiRows = [...airportItemsForFlight(multi, leg1), ...airportItemsForFlight(multi, leg2)];
  eq(F, '다구간 공항 일정 4개', multiRows.length, 4);
  eq(F, '경유편은 1일차', multiRows.filter((r) => r.flight_id === 'fl_leg1').map((r) => r.day_index), [1, 1]);
  eq(F, '귀국편은 마지막 날', multiRows.filter((r) => r.flight_id === 'fl_leg2').map((r) => r.day_index), [3, 3]);
  eq(F, '귀국편 출발지는 삿포로', multiRows.find((r) => r.flight_id === 'fl_leg2' && r.flight_leg === 'dep')?.title.includes('삿포로'), true);

  const out = {
    version: 'v23.2',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'qa-results/v232-unit.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
