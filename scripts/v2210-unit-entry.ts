/**
 * v22.10 (0.7.10) 단위 테스트 — 희귀·파생 케이스 (제미나이 교차검증에서 도출, 실제 재현된 것).
 *
 *   node_modules/.bin/esbuild scripts/v2210-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v2210-unit.mjs
 *   node /tmp/v2210-unit.mjs v2210-unit-results.json
 *
 * 영역:
 *  ① 자정 넘김·날짜변경선 항공편 도착일 (+1/+2, 1일 일정 클램프)
 *  ② 기간 변경 뒤 항공편 공항 일정 동기화 (늘리기·줄이기·구버전 항목)
 *  ③ 목적지 글자 수정의 시간대·통화 파생
 *  ④ 참여자 삭제·차등 분담 오차 뒤 정산 합 보존
 *  ⑤ 오프라인 팩 '바뀜' 서명 (날짜·도시·통화·좌석)
 *  ⑥ 항공편 도착 기준 경고 (기간 밖 도착·같은 날 여러 도착)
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
(globalThis as any).window = {
  localStorage: store,
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '' },
  navigator: { language: 'ko-KR' },
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};

import type { Expense, FlightCard, Member, Plan, PlanItem } from '../src/types';

const results: { id: string; area: string; name: string; ok: boolean; detail: string }[] = [];
let seq = 0;
function record(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  const id = `U-${String(seq).padStart(3, '0')}`;
  results.push({ id, area, name, ok, detail: String(detail).slice(0, 500) });
  if (!ok) console.log(`FAIL ${id} · ${name} — ${String(detail).slice(0, 300)}`);
  return ok;
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  return record(area, name, JSON.stringify(actual) === JSON.stringify(expected), `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

const basePlan = (patch: Partial<Plan> = {}): Plan => ({
  id: 'p1',
  owner_id: 'u1',
  title: '오사카 여행',
  kind: 'travel',
  start_date: '2026-12-10',
  end_date: '2026-12-12',
  destination: '일본 오사카',
  memo: '',
  emoji: '✈️',
  share_slug: 'p1',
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
  is_public_template: false,
  clones_count: 0,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
  ...patch,
});

const flight = (patch: Partial<FlightCard>): FlightCard => ({
  id: 'fl1',
  code: 'KE723',
  airline: '대한항공',
  leg: '출국편',
  dep_airport: '인천국제공항 (ICN)',
  dep_time: '09:00',
  arr_airport: '간사이국제공항 (KIX)',
  arr_time: '10:50',
  duration: '직항',
  gate: '',
  seat: '',
  baggage: '',
  ref: '',
  ...patch,
});

function itemFromRow(row: {
  day_index: number;
  time: string;
  title: string;
  address: string;
  flight_id: string;
  flight_leg: 'dep' | 'arr';
  memo: string;
}, id: string, sort = 0): PlanItem {
  return {
    id,
    plan_id: 'p1',
    day_index: row.day_index,
    sort_order: sort,
    time: row.time,
    title: row.title,
    category: 'move',
    memo: row.memo,
    address: row.address,
    cost: 0,
    is_custom_place: true,
    likes: 0,
    lat: null,
    lng: null,
    open_hours: '',
    closed_day: '',
    voucher: null,
    flight_id: row.flight_id,
    flight_leg: row.flight_leg,
  };
}

async function main() {
  const airports = await import('../src/lib/airports');
  const { destinationTextPatch } = await import('../src/lib/destinationGuess');
  const { settleExpenses } = await import('../src/lib/settlement');
  const { offlinePackSignature } = await import('../src/lib/offlinePack');
  const { flightTimingWarning } = await import('../src/lib/flightTiming');
  const { planTimezone } = await import('../src/lib/timezone');

  // ── ① 자정·날짜변경선 ────────────────────────────────────────────────
  {
    const lax = flight({
      leg: '귀국편',
      dep_airport: '로스앤젤레스국제공항 (LAX)',
      dep_time: '23:00',
      arr_airport: '인천국제공항 (ICN)',
      arr_time: '05:00',
      duration: '직항',
    });
    const p = basePlan({ destination: '미국 로스앤젤레스', end_date: '2026-12-14', flights: [lax] });
    eq('항공 날짜', 'LAX 23:00 → ICN 05:00 은 +2일', airports.flightArrivalDayOffset(p, lax, 5), 2);
    const rows = airports.airportItemsForFlight(p, lax);
    eq('항공 날짜', '+2일 도착은 기간 밖이라 5일차에 (+2일) 표시', rows.find((r) => r.flight_leg === 'arr')?.title.endsWith('(+2일)'), true);
  }
  {
    const overnight = flight({ dep_time: '23:50', arr_time: '01:20', duration: '1시간 30분' });
    const p = basePlan({ end_date: '2026-12-10', flights: [overnight] });
    eq('항공 날짜', '23:50 → 01:20 은 +1일', airports.flightArrivalDayOffset(p, overnight, 1), 1);
    const rows = airports.airportItemsForFlight(p, overnight);
    const arr = rows.find((r) => r.flight_leg === 'arr');
    eq('항공 날짜', '1일 일정: 도착 일정은 1일차에 붙는다', arr?.day_index, 1);
    eq('항공 날짜', '1일 일정: 도착 제목에 (+1일)', arr?.title.endsWith('(+1일)'), true);
    const items = rows.map((row, i) => itemFromRow({ ...row, memo: row.memo }, `i${i}`, i));
    const ordered = airports.chronologicalDayOrder(p, items, 1);
    eq('항공 날짜', '1일 일정: 출발 → (다음 날) 도착 순서', ordered, ['i0', 'i1']);
  }
  {
    const sea = flight({
      dep_time: '13:00',
      arr_time: '08:00',
      dep_airport: '인천국제공항 (ICN)',
      arr_airport: '시애틀 터코마국제공항 (SEA)',
      duration: '직항',
    });
    const p = basePlan({ destination: '미국 시애틀', flights: [sea] });
    eq('항공 날짜', '시애틀 13:00 → 08:00 은 같은 날', airports.flightArrivalDayOffset(p, sea, 1), 0);
  }

  // ── ② 기간 변경 뒤 공항 일정 동기화 ─────────────────────────────────
  {
    const back = flight({
      id: 'fl2',
      leg: '귀국편',
      dep_airport: '간사이국제공항 (KIX)',
      dep_time: '12:00',
      arr_airport: '인천국제공항 (ICN)',
      arr_time: '14:00',
      duration: '2시간',
    });
    const five = basePlan({ end_date: '2026-12-14', flights: [back] });
    const saved = airports.airportItemsForFlight(five, back).map((row, i) => itemFromRow(row, `f${i}`, i));
    const seven = basePlan({ end_date: '2026-12-16', flights: [back] });
    const sync = airports.planFlightAirportSync(seven, saved);
    eq('동기화', '7일로 늘리면 귀국편 공항 2건이 7일차로 이동', sync.updates.map((u) => u.patch.day_index), [7, 7]);
    eq('동기화', '늘리기: 새로 만들지 않는다', sync.creates.length, 0);
    eq('동기화', '늘리기: 지우지 않는다', sync.deletes.length, 0);
    eq('동기화', '늘리기: 영향 Day 는 5·7일차', sync.affectedDays, [5, 7]);

    const three = basePlan({ end_date: '2026-12-12', flights: [back] });
    const sync3 = airports.planFlightAirportSync(three, saved);
    eq('동기화', '3일로 줄이면 3일차로 이동', sync3.updates.map((u) => u.patch.day_index), [3, 3]);

    const same = airports.planFlightAirportSync(five, saved);
    eq('동기화', '기간이 그대로면 아무것도 바꾸지 않는다', [same.updates.length, same.creates.length, same.deletes.length], [0, 0, 0]);
  }
  {
    // 구버전(flight_id 없이 메모로만 표시) 항목도 찾아서 날짜를 고치고 flight_id 를 붙인다.
    const back = flight({ id: 'fl3', code: 'FL3', leg: '귀국편', dep_airport: '간사이국제공항 (KIX)', dep_time: '12:00', arr_airport: '인천국제공항 (ICN)', arr_time: '14:00', duration: '2시간' });
    const five = basePlan({ end_date: '2026-12-14', flights: [back] });
    const legacy: PlanItem[] = [
      {
        ...itemFromRow({ day_index: 5, time: '12:00', title: '오사카 간사이국제공항 출발', address: '간사이국제공항 (KIX)', flight_id: '', flight_leg: 'dep', memo: '[항공편 FL3 귀국편 자동 추가] 12:00 출발' }, 'legacy-dep'),
        flight_id: null,
        flight_leg: null,
        memo: '[항공편 FL3 귀국편 자동 추가] 12:00 출발',
      },
    ];
    const seven = basePlan({ end_date: '2026-12-16', flights: [back] });
    const sync = airports.planFlightAirportSync(seven, legacy);
    const upd = sync.updates.find((u) => u.item.id === 'legacy-dep');
    eq('동기화', '구버전 항목도 7일차로 옮긴다', upd?.patch.day_index, 7);
    eq('동기화', '구버전 항목에 flight_id 를 붙인다', upd?.patch.flight_id, 'fl3');
    eq('동기화', '구버전 항목은 지우지 않는다', sync.deletes.length, 0);
  }
  {
    // 사용자가 메모를 고친 자동 항목 — 메모는 건드리지 않고 날짜만 바꾼다.
    const back = flight({ id: 'fl4', leg: '귀국편', dep_airport: '간사이국제공항 (KIX)', dep_time: '12:00', arr_airport: '인천국제공항 (ICN)', arr_time: '14:00', duration: '2시간' });
    const five = basePlan({ end_date: '2026-12-14', flights: [back] });
    const saved = airports.airportItemsForFlight(five, back).map((row, i) => itemFromRow(row, `g${i}`, i));
    saved[0] = { ...saved[0], memo: '공항 도착 후 환전' };
    const seven = basePlan({ end_date: '2026-12-16', flights: [back] });
    const sync = airports.planFlightAirportSync(seven, saved);
    eq('동기화', '사용자 메모는 패치에 넣지 않는다', 'memo' in (sync.updates[0]?.patch ?? {}), false);
  }
  {
    // 같은 구간 자동 항목이 중복이면 하나만 남기고 나머지는 지운다.
    const back = flight({ id: 'fl5', leg: '귀국편', dep_airport: '간사이국제공항 (KIX)', dep_time: '12:00', arr_airport: '인천국제공항 (ICN)', arr_time: '14:00', duration: '2시간' });
    const five = basePlan({ end_date: '2026-12-14', flights: [back] });
    const rows = airports.airportItemsForFlight(five, back).map((row, i) => itemFromRow(row, `h${i}`, i));
    const dup: PlanItem = { ...rows[0], id: 'dup', sort_order: 9 };
    const sync = airports.planFlightAirportSync(five, [...rows, dup]);
    eq('동기화', '중복 공항 일정은 하나만 남긴다', sync.deletes.map((row) => row.id), ['dup']);
  }

  // ── ③ 목적지 글자 수정 ─────────────────────────────────────────────
  {
    const paris = destinationTextPatch('파리');
    eq('목적지 글자', '파리 → 라벨 정규화', paris.destination, '프랑스 파리');
    eq('목적지 글자', '파리 → 유로', paris.currency, 'EUR');
    eq('목적지 글자', '파리 → 시간대 유지(meta)', (paris.destination_meta as any)?.tz, 'Europe/Paris');
    eq('목적지 글자', '파리 → 여행 모드', paris.travel_mode, true);

    const seoul = destinationTextPatch('서울');
    eq('목적지 글자', '서울 → 원화', seoul.currency, 'KRW');
    eq('목적지 글자', '서울 → 환율 1', seoul.exchange_rate, 1);
    eq('목적지 글자', '서울 → meta 없음', seoul.destination_meta, null);
    eq('목적지 글자', '서울 → 여행 모드 끔', seoul.travel_mode, false);

    const unknown = destinationTextPatch('몽골 테를지');
    eq('목적지 글자', '모르는 해외 도시 → 해외 통화', unknown.currency, 'USD');
    eq('목적지 글자', '모르는 해외 도시 → 옛 도시 meta 를 남기지 않는다', unknown.destination_meta, null);
    eq('목적지 글자', '모르는 해외 도시 → 여행 모드', unknown.travel_mode, true);

    const cleared = destinationTextPatch('');
    eq('목적지 글자', '빈 글자 → 목적지만 비운다', [cleared.destination, cleared.destination_meta, 'currency' in cleared], ['', null, false]);
  }
  {
    // 자동 제목 — 도시를 바꿔도 옛 도시 이름이 남지 않게
    const { autoTitleForDestination } = await import('../src/lib/destinationGuess');
    eq('목적지 글자', "자동 제목 '오사카 2박 3일'", autoTitleForDestination('일본 오사카', '2026-12-10', '2026-12-12'), '오사카 2 nights · 3 days');
    eq('목적지 글자', '자동 제목 파리', autoTitleForDestination('프랑스 파리', '2026-12-10', '2026-12-12'), '파리 2 nights · 3 days');
    eq('목적지 글자', '빈 목적지는 자동 제목 없음', autoTitleForDestination('', '2026-12-10', '2026-12-12'), '');
  }
  {
    // 실제로 저장된 뒤 planTimezone 이 새 도시를 따르는지 (옛 meta 가 남지 않음)
    const oldPlan = basePlan({
      destination: '프랑스 파리',
      destination_meta: {
        city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵',
        lat: 34.69, lng: 135.5, tz: 'Asia/Tokyo', currency: 'JPY',
      },
    });
    const patched = { ...oldPlan, ...destinationTextPatch('파리') };
    eq('목적지 글자', '수정 뒤 planTimezone 이 파리', planTimezone(patched), 'Europe/Paris');

    const toSeoul = { ...oldPlan, ...destinationTextPatch('서울') };
    eq('목적지 글자', '파리 → 서울 수정 뒤 시간대 한국', planTimezone(toSeoul), 'Asia/Seoul');
  }

  // ── ④ 정산 ──────────────────────────────────────────────────────────
  const members: Member[] = [
    { id: 'm1', plan_id: 'p1', name: '나', is_me: true },
    { id: 'm2', plan_id: 'p1', name: '지수', is_me: false },
  ];
  const expense = (patch: Partial<Expense>): Expense => ({
    id: 'e1', plan_id: 'p1', payer_id: 'm1', title: '식사', amount: 60000,
    participant_ids: ['m1', 'm2'], category: 'food', created_at: '2026-12-05T00:00:00Z', ...patch,
  });
  {
    // 참여자 목록에 삭제된 멤버(m3)가 남아 있는 서버 데이터
    const s = settleExpenses([expense({ participant_ids: ['m1', 'm2', 'm3'] })], members);
    eq('정산', '삭제된 참여자가 남아도 잔액 합 0', Math.round(Object.values(s.balance).reduce((a, b) => a + b, 0)), 0);
    eq('정산', '삭제된 참여자 몫은 남은 2명이 나눈다', [s.share.m1, s.share.m2], [30000, 30000]);
    eq('정산', '이체 합계도 총액과 일치', s.transfers.reduce((a, b) => a + b.amount, 0), 30000);
  }
  {
    // 차등 분담 10,000원에 3,330×3 = 9,990원 (10원 모자람)
    const s = settleExpenses([
      expense({ amount: 10000, split_mode: 'exact', participant_ids: ['m1', 'm2'], exact_amounts: { m1: 3330, m2: 3330 } }),
      expense({ id: 'e2', payer_id: 'm2', amount: 10000, participant_ids: ['m1', 'm2'], split_mode: 'exact', exact_amounts: { m1: 3330, m2: 3330 } }),
    ], members);
    eq('정산', '차등 10원 오차 뒤에도 잔액 합 0', Math.round(Object.values(s.balance).reduce((a, b) => a + b, 0)), 0);
    eq('정산', '차등 오차는 결제자 몫에 보정(각 1만원)', [s.share.m1, s.share.m2], [10000, 10000]);
    eq('정산', '차등 이체도 총액 보존', s.transfers.reduce((a, b) => a + b.amount, 0), 0);
  }
  {
    // 결제자가 분담자 목록에 없는 지출(총무 대납) — 오차는 첫 참여자에게
    const s = settleExpenses([
      expense({ amount: 10000, split_mode: 'exact', participant_ids: ['m2'], exact_amounts: { m2: 9990 } }),
    ], members);
    eq('정산', '결제자 미참여 차등도 잔액 합 0', Math.round(Object.values(s.balance).reduce((a, b) => a + b, 0)), 0);
    eq('정산', '결제자 미참여 시 첫 참여자에 보정', s.share.m2, 10000);
  }
  {
    // 큰 금액도 1원까지 보존
    const big = settleExpenses([expense({ amount: 999_999_999, participant_ids: ['m1', 'm2'] })], members);
    eq('정산', '대규모 금액 잔액 합 0', Math.round(Object.values(big.balance).reduce((a, b) => a + b, 0)), 0);
    eq('정산', '대규모 금액 부담 합 = 총액', Object.values(big.share).reduce((a, b) => a + b, 0), 999_999_999);
    eq('정산', '대규모 금액 이체 합 = 반대편 몫', big.transfers.reduce((a, b) => a + b.amount, 0), 499_999_999);
  }
  {
    // 0원·참여자 없음에서도 계산이 깨지지 않는다
    const zero = settleExpenses([expense({ amount: 0 })], members);
    eq('정산', '0원 지출은 이체 없음', [zero.total, zero.transfers.length], [0, 0]);
    const { splitAmount } = await import('../src/lib/settlement');
    eq('정산', '참여자 0명은 나눌 것이 없다', splitAmount(10000, []), {});
    const seven = splitAmount(1_000_000, ['a', 'b', 'c', 'd', 'e', 'f', 'g']);
    eq('정산', '7명 백만원 합 보존', Object.values(seven).reduce((a, b) => a + b, 0), 1_000_000);
  }

  // ── ⑤ 오프라인 팩 서명 ──────────────────────────────────────────────
  {
    const pack = {
      title: '오사카 3일',
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      destination: '일본 오사카',
      currency: 'JPY',
      days: [{ day: 1, stops: [{ time: '10:00', title: '도톤보리', memo: '', localAddress: '', voucherCode: '' }] }],
      pins: [{ label: '숙소', value: '1234' }],
      flights: [{ code: 'KE723', leg: '출국편', depAirport: 'ICN', depTime: '09:00', arrAirport: 'KIX', arrTime: '10:50', gate: '12', seat: '23A', baggage: '23kg', ref: 'ABC123' }],
      checklist: [{ text: '여권', done: false }],
    };
    const base = offlinePackSignature(pack);
    eq('오프라인 팩', '같은 내용은 같은 서명', offlinePackSignature({ ...pack }) === base, true);
    eq('오프라인 팩', '시작일이 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, startDate: '2026-12-11' }) !== base, true);
    eq('오프라인 팩', '종료일이 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, endDate: '2026-12-13' }) !== base, true);
    eq('오프라인 팩', '목적지가 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, destination: '일본 도쿄' }) !== base, true);
    eq('오프라인 팩', '통화가 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, currency: 'KRW' }) !== base, true);
    eq('오프라인 팩', '좌석이 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, flights: [{ ...pack.flights[0], seat: '24B' }] }) !== base, true);
    eq('오프라인 팩', '예약번호가 바뀌면 서명이 달라진다', offlinePackSignature({ ...pack, flights: [{ ...pack.flights[0], ref: 'ZZZ999' }] }) !== base, true);
  }

  // ── ⑥ 항공편 도착 경고 ─────────────────────────────────────────────
  {
    const overnight = flight({ dep_time: '23:50', arr_time: '01:20', duration: '1시간 30분' });
    const oneDay = basePlan({ end_date: '2026-12-10', flights: [overnight] });
    eq('도착 경고', '기간 밖 도착은 그날 일정을 제한하지 않는다', flightTimingWarning(oneDay, 1, '09:00'), null);
  }
  {
    const arrive = flight({ id: 'a1', dep_time: '00:30', arr_time: '10:50', duration: '10시간' });
    const p = basePlan({ flights: [arrive] });
    eq('도착 경고', '10:50 도착 전 09:00 은 경고', flightTimingWarning(p, 1, '09:00')?.time, '10:50');
    eq('도착 경고', '도착 뒤 12:00 은 경고 없음', flightTimingWarning(p, 1, '12:00'), null);
  }
  {
    const a1 = flight({ id: 'b1', code: 'AF1', dep_airport: '인천국제공항 (ICN)', arr_airport: '파리 샤를드골국제공항 (CDG)', dep_time: '00:30', arr_time: '09:00', duration: '13시간' });
    const a2 = flight({ id: 'b2', code: 'AF2', leg: '경유편', dep_airport: '파리 샤를드골국제공항 (CDG)', arr_airport: '런던 히드로공항 (LHR)', dep_time: '18:00', arr_time: '20:00', duration: '2시간' });
    const p = basePlan({ destination: '프랑스 파리', flights: [a1, a2] });
    eq('도착 경고', '같은 날 09:00·20:00 도착 — 12:00 은 경고 없음', flightTimingWarning(p, 1, '12:00'), null);
    eq('도착 경고', '같은 날 09:00·20:00 도착 — 08:00 은 09:00 도착으로 경고', flightTimingWarning(p, 1, '08:00')?.time, '09:00');
  }

  const out = {
    version: 'v22.10',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'v2210-unit-results.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
