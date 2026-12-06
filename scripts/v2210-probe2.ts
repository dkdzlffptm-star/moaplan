/** v22.10 프로브 2 — 제미나이 후보 검증 */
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

import { timezoneForDestination, planTimezone } from '../src/lib/timezone';
import { findDestination } from '../src/data/destinations';
import { flightArrivalDayOffset, airportItemsForFlight } from '../src/lib/airports';
import { flightTimeBases } from '../src/lib/flightTiming';
import type { Plan, FlightCard } from '../src/types';

const base = (patch: Partial<Plan> = {}): Plan => ({
  id: 'p', owner_id: 'u', title: 't', kind: 'travel', start_date: '2026-12-10', end_date: '2026-12-14',
  destination: '', memo: '', emoji: '✈️', share_slug: 'x', is_public: true, travel_mode: true,
  currency: 'KRW', exchange_rate: 1, checklist: [], budget_krw: 0, flights: [], pinned_info: [],
  polls: [], photos: [], live_status: {}, is_public_template: false, clones_count: 0,
  created_at: '', updated_at: '', ...patch,
});

console.log('=== #13 나라 이름 때문에 도시 시간대가 틀리는가 ===');
for (const text of ['미국 로스앤젤레스', '미국 샌프란시스코', '미국 시애틀', '미국 하와이', '캐나다 밴쿠버', '호주 퍼스', '호주 멜버른', '브라질 리우데자네이루', '스페인 테네리페', '러시아 블라디보스토크', '인도네시아 발리', '인도 뭄바이', '멕시코 칸쿤', '포르투갈 마데이라']) {
  const d = findDestination(text);
  console.log(text.padEnd(18), 'findDestination=', d ? `${d.label}/${d.tz}` : 'null', ' tzFor=', timezoneForDestination(text));
}

console.log('\n=== #1 LAX 23:00 → ICN 05:00(+2일), duration 직항 ===');
const lax: FlightCard = { id: 'f', code: 'KE018', airline: '대한항공', leg: '귀국편', dep_airport: '로스앤젤레스국제공항 (LAX)', dep_time: '23:00', arr_airport: '인천국제공항 (ICN)', arr_time: '05:00', duration: '직항', gate: '', seat: '', baggage: '', ref: '' };
const pLax = base({ destination: '미국 로스앤젤레스', destination_meta: null, currency: 'USD' });
console.log('offset=', flightArrivalDayOffset(pLax, lax, 5), '(실제 2)');
console.log(airportItemsForFlight(pLax, lax).map((r) => `${r.day_index}일 ${r.time} ${r.title}`));

console.log('\n=== #8 같은 날 도착 2건: 09:00 파리 도착 + 20:00 니스 도착 ===');
const arr1: FlightCard = { id: 'a1', code: 'AF1', airline: '', leg: '출국편', dep_airport: '인천국제공항 (ICN)', dep_time: '00:30', arr_airport: '파리 샤를드골공항 (CDG)', arr_time: '09:00', duration: '14시간', gate: '', seat: '', baggage: '', ref: '' };
const arr2: FlightCard = { id: 'a2', code: 'AF2', airline: '', leg: '경유편', dep_airport: '파리 샤를드골공항 (CDG)', dep_time: '18:00', arr_airport: '니스 코트다쥐르공항 (NCE)', arr_time: '20:00', duration: '2시간', gate: '', seat: '', baggage: '', ref: '' };
const pMulti = base({ destination: '프랑스 파리', start_date: '2026-12-10', end_date: '2026-12-12', flights: [arr1, arr2] });
console.log('12:00 점심 기준:', flightTimeBases(pMulti, 1));
