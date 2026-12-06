/**
 * v22.10 희귀·파생 케이스 후보 확인용 임시 프로브.
 *   node_modules/.bin/esbuild scripts/v2210-probe.ts --bundle --format=esm --platform=node --outfile=/tmp/v2210-probe.mjs && node /tmp/v2210-probe.mjs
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
};

import { airportItemsForFlight, chronologicalDayOrder } from '../src/lib/airports';
import { settleExpenses } from '../src/lib/settlement';
import { planTimezone } from '../src/lib/timezone';
import { destinationPatch } from '../src/lib/destinationGuess';
import type { Plan, PlanItem, FlightCard, Member, Expense } from '../src/types';

const plan = (patch: Partial<Plan>): Plan => ({
  id: 'p1',
  owner_id: 'u1',
  title: 't',
  kind: 'travel',
  start_date: '2026-12-10',
  end_date: '2026-12-10',
  destination: '일본 오사카',
  memo: '',
  emoji: '✈️',
  share_slug: 'x',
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

console.log('=== H1. 1일 일정, 23:50 출발 01:20(+1일) 도착 ===');
const overnight: FlightCard = {
  id: 'fl1',
  code: 'KE723',
  airline: '대한항공',
  leg: '출국편',
  dep_airport: '인천국제공항 (ICN)',
  dep_time: '23:50',
  arr_airport: '간사이국제공항 (KIX)',
  arr_time: '01:20',
  duration: '1시간 30분',
  gate: '',
  seat: '',
  baggage: '',
  ref: '',
};
const p1 = plan({ flights: [overnight] });
const rows = airportItemsForFlight(p1, overnight);
console.log(rows.map((r) => `${r.day_index}일 ${r.time} ${r.title}`));
const fakeItems: PlanItem[] = rows.map((r, i) => ({
  id: `i${i}`,
  plan_id: 'p1',
  day_index: r.day_index,
  sort_order: i,
  time: r.time,
  title: r.title,
  category: 'move',
  memo: r.memo,
  address: r.address,
  cost: 0,
  is_custom_place: true,
  likes: 0,
  lat: r.lat,
  lng: r.lng,
  open_hours: '',
  closed_day: '',
  voucher: null,
  flight_id: r.flight_id,
  flight_leg: r.flight_leg,
}));
console.log('실제 순간 순서:', chronologicalDayOrder(p1, fakeItems, 1));

console.log('\n=== H2. 기간 확장 후 귀국편 공항 일정 ===');
const back: FlightCard = { ...overnight, id: 'fl2', leg: '귀국편', dep_airport: '간사이국제공항 (KIX)', dep_time: '12:00', arr_airport: '인천국제공항 (ICN)', arr_time: '14:00', duration: '2시간' };
const fiveDays = plan({ end_date: '2026-12-14', flights: [back] });
console.log('5일 일정 귀국편:', airportItemsForFlight(fiveDays, back).map((r) => `${r.day_index}일 ${r.time} ${r.title}`));
const sevenDays = plan({ end_date: '2026-12-16', flights: [back] });
console.log('7일로 늘린 뒤 귀국편이 가야 할 곳:', airportItemsForFlight(sevenDays, back).map((r) => `${r.day_index}일 ${r.time} ${r.title}`), '(기존 저장 항목은 5일차에 남음)');

console.log('\n=== H3. 참여자 삭제 후 정산 ===');
const members: Member[] = [
  { id: 'm1', plan_id: 'p1', name: '나', is_me: true },
  { id: 'm2', plan_id: 'p1', name: '지수', is_me: false },
];
const expenses = [
  { id: 'e1', plan_id: 'p1', payer_id: 'm3', title: '숙소', amount: 300000, participant_ids: ['m1', 'm2', 'm3'], category: 'stay', created_at: '' },
  { id: 'e2', plan_id: 'p1', payer_id: 'm1', title: '식사', amount: 60000, participant_ids: ['m1', 'm2'], category: 'food', created_at: '' },
] as Expense[];
const s = settleExpenses(expenses, members);
console.log('total', s.total, 'paid', s.paid, 'share', s.share, 'balance', s.balance);
console.log('balance 합계', Object.values(s.balance).reduce((a, b) => a + b, 0), 'transfers', s.transfers);

console.log('\n=== H4. 목적지 글자 수정 시 패치 범위 ===');
console.log('destinationPatch(파리):', destinationPatch({ id: 'paris', label: '프랑스 파리', city: '파리' } as any));
console.log('현재 일정 시간대(오사카 meta 없음):', planTimezone(plan({ destination: '프랑스 파리' })));
console.log('현재 일정 시간대(오사카 meta 남음):', planTimezone(plan({ destination: '프랑스 파리', destination_meta: { city: '오사카', cityEn: 'Osaka', country: '일본', countryEn: 'Japan', cc: 'JP', flag: '🇯🇵', lat: 34.69, lng: 135.5, tz: 'Asia/Tokyo', currency: 'JPY' } })));
