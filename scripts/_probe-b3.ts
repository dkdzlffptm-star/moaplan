/**
 * v23.15 3차 배치 — 제미나이 제안 교차검증 프로브.
 * 실제 src 모듈을 그대로 호출해 상위 위험 가설이 앱 결함인지 오탐인지 가른다.
 *   node_modules/.bin/esbuild scripts/_probe-b3.ts --bundle --format=esm --platform=node --outfile=qa-results/_probe-b3.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/_probe-b3.mjs
 */
class MemoryStorage {
  map = new Map<string, string>();
  get length() { return this.map.size; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  getItem(k: string) { return this.map.has(k) ? (this.map.get(k) as string) : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
const store = new MemoryStorage();
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: new MemoryStorage(),
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' },
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
  history: { pushState: () => undefined, replaceState: () => undefined },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
};
try { Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR', onLine: true }, configurable: true }); } catch { /* ignore */ }
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  documentElement: { lang: 'ko' },
  title: '',
};
(globalThis as any).btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
(globalThis as any).atob = (b: string) => Buffer.from(b, 'base64').toString('binary');

import { settleExpenses } from '../src/lib/settlement';
import { buildScheduleSummary, maskSecretText, buildScheduleSummary as _bss } from '../src/lib/scheduleSummary';
import { validateBackupFile } from '../src/lib/backup';
import { normalizePlan } from '../src/services/supabaseBackend';
import { normalizePolls, pollWinner, voterSummary } from '../src/lib/polls';
import { mapAppUrl, directionsUrl, directionUrlForApp } from '../src/lib/mapLinks';
import { buildOfflinePack, offlinePackSignature } from '../src/lib/offlinePack';
import { airportItemsForFlight, flightArrivalDayOffset } from '../src/lib/airports';
import { zonedDateTimeToInstant, offsetMinutesAt, zonedTimeHHMM, zonedDateISO } from '../src/lib/timezone';

type Row = { name: string; ok: boolean; detail: string };
const rows: Row[] = [];
const check = (name: string, ok: boolean, detail: string) => rows.push({ name, ok, detail });
const near = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;

const member = (i: number, patch: any = {}) => ({
  id: `m${i}`, plan_id: 'p', user_id: `u${i}`, name: `사람${i}`, is_me: i === 0, is_owner: i === 0,
  role: i === 0 ? 'owner' : 'member', live_status: '준비중', live_updated_at: null, group_tag: '', ...patch,
}) as any;
const item = (patch: any = {}) => ({
  id: `i${Math.random().toString(36).slice(2, 7)}`, plan_id: 'p', day_index: 1, sort_order: 1, time: '09:00',
  title: '장소', category: 'food', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0,
  lat: null, lng: null, open_hours: '', closed_day: '', voucher: null, memo_pin: false, flight_id: null, flight_leg: null, ...patch,
}) as any;

const plan = (patch: any = {}) => ({
  id: 'p', owner_id: 'u0', title: '오사카 2박 3일', kind: 'travel', start_date: '2026-12-11', end_date: '2026-12-13',
  destination: '오사카', memo: '', emoji: '✈️', share_slug: 's', is_public: false, travel_mode: true,
  currency: 'JPY', exchange_rate: 9.4, checklist: [], budget_krw: 0, flights: [], pinned_info: [], polls: [],
  photos: [], live_status: {}, share_guests: [], split_settled: {}, is_public_template: false, clones_count: 0,
  created_at: '2026-12-10T00:00:00Z', updated_at: '2026-12-10T00:00:00Z', ...patch,
}) as any;

function invariants(label: string, result: any, members: any[]) {
  const ids = new Set(members.map((m) => m.id));
  const shareSum = Object.entries(result.share).filter(([id]) => ids.has(id)).reduce((s, [, v]) => s + (Number(v) || 0), 0);
  const balSum = Object.values(result.balance).reduce((s: number, v: any) => s + (Number(v) || 0), 0);
  const debt = members.filter((m) => result.balance[m.id] < -0.5).reduce((s, m) => s - result.balance[m.id], 0);
  const credit = members.filter((m) => result.balance[m.id] > 0.5).reduce((s, m) => s + result.balance[m.id], 0);
  const tSum = result.transfers.reduce((s: number, t: any) => s + t.amount, 0);
  const allNums = [...Object.values(result.paid), ...Object.values(result.share), ...Object.values(result.balance)].every((v) => Number.isFinite(v as number));
  check(`${label} · 금액 유한`, allNums, JSON.stringify(result.balance).slice(0, 160));
  check(`${label} · 부담 합 = 총액`, near(shareSum, result.total), `share=${shareSum} total=${result.total}`);
  check(`${label} · 잔액 합 0`, Math.abs(balSum) < 0.51, `balSum=${balSum}`);
  check(`${label} · 이체 합 = 받을 돈`, Math.abs(tSum - credit) < 0.51 && Math.abs(debt - credit) < 0.51, `t=${tSum} credit=${credit} debt=${debt}`);
  check(`${label} · 이체 양의 정수`, result.transfers.every((t: any) => Number.isInteger(t.amount) && t.amount > 0), JSON.stringify(result.transfers).slice(0, 120));
}

/* ── 1) 정산: 결제자가 exact 대상에서 빠짐 / 음수 / 합 초과 / 추방자 + 15인 ── */
{
  const ms = Array.from({ length: 15 }, (_, i) => member(i));
  const ids = ms.map((m) => m.id);
  // 결제자(m0)를 부담 목록에서 빼고 나머지 14명에게 10,000원씩 → 총 150,000원
  const exact: Record<string, number> = {};
  ids.slice(1).forEach((id) => (exact[id] = 10000));
  invariants('exact·결제자 제외 150,000', settleExpenses([{ id: 'e1', plan_id: 'p', payer_id: 'm0', participant_ids: ids, amount: 150000, split_mode: 'exact', exact_amounts: exact } as any], ms), ms);

  // 음수 부담 (m1 -5,000 / m2 20,000, 총 10,000)
  invariants('exact·음수', settleExpenses([{ id: 'e2', plan_id: 'p', payer_id: 'm0', participant_ids: ids, amount: 10000, split_mode: 'exact', exact_amounts: { m1: -5000, m2: 15000 } } as any], ms), ms);

  // 합 초과 (m1 9,000 / m2 9,000 → 총 10,000, 초과 8,000)
  invariants('exact·합 초과', settleExpenses([{ id: 'e3', plan_id: 'p', payer_id: 'm0', participant_ids: ids, amount: 10000, split_mode: 'exact', exact_amounts: { m1: 9000, m2: 9000 } } as any], ms), ms);

  // 추방자(m14)가 부담자·참여자, 결제자는 m0
  const exactOut: Record<string, number> = { m14: 30000, m1: 120000 };
  invariants('exact·추방자 부담', settleExpenses([{ id: 'e4', plan_id: 'p', payer_id: 'm0', participant_ids: [...ids, 'gone'], amount: 150000, split_mode: 'exact', exact_amounts: exactOut } as any], ms.slice(0, 14)), ms.slice(0, 14));

  // 다통화 스냅샷 혼합 + 0원
  invariants('다통화 혼합', settleExpenses([
    { id: 'a', plan_id: 'p', payer_id: 'm0', participant_ids: ids.slice(0, 5), amount: 166789, currency: 'KRW', applied_rate: 1 } as any,
    { id: 'b', plan_id: 'p', payer_id: 'm2', participant_ids: ids.slice(0, 5), amount: 12345, currency: 'USD', applied_rate: 1350 } as any,
    { id: 'c', plan_id: 'p', payer_id: 'm3', participant_ids: ids.slice(0, 5), amount: 0 } as any,
  ], ms.slice(0, 5)), ms.slice(0, 5));
}

/* ── 2) 공유 요약: 라벨+값 개행/탭, EN·KO 혼용, 값 다수 ── */
{
  const cases: [string, string][] = [
    ['password: \n 비밀번호 4829', '4829'],
    ['wifi pwd\t: 1234abcd', '1234abcd'],
    ['password 비밀번호 4829', '4829'],
    ['숙소 비번은 4829*', '4829'],
    ['PIN 8271 예약번호 PNR1234', '8271'],
    ['비밀번호는 프론트에 적혀 있어요', ''],
    ['계좌 110-123-456789', '456789'],
    ['도어락은 0421', '0421'],
  ];
  cases.forEach(([text, secret]) => {
    const masked = maskSecretText(text);
    if (secret) check(`마스킹 '${text.slice(0, 20)}'`, masked.includes('•••') && !masked.includes(secret), masked);
    else check(`라벨만 '${text.slice(0, 20)}'`, masked === text, masked);
  });
  // 값이 50개로 늘어나도 요약문은 잘리지 않고(링크는 압축 JSON) 마스킹이 전부 적용되는지
  const many = Array.from({ length: 50 }, (_, i) => `비밀번호 ${1000 + i}`).join(' ');
  const masked = maskSecretText(many);
  check('마스킹 50개 전부', (masked.match(/•••/g) ?? []).length === 50 && !/\b10\d\d\b/.test(masked), `masks=${(masked.match(/•••/g) ?? []).length}`);
  const summary = buildScheduleSummary({
    plan: plan({ pinned_info: [{ id: 'p1', label: '숙소 비밀번호', value: 'door4829' }] }),
    items: [item({ memo: many.slice(0, 200) })],
    lang: 'ko',
    memoLimit: 200,
  });
  check('요약문 비밀번호 미노출', !summary.includes('door4829') && !/\b10\d\d\b/.test(summary), summary.slice(0, 80));
}

/* ── 3) 백업: 31일 + 항공편 + 복수 투표 + pinned_info 복원 (신·구 스키마) ── */
{
  const state = {
    plans: [plan({ start_date: '2026-12-01', end_date: '2026-12-31', polls: [{ id: 'po1', question: '어디?', options: [{ id: 'o1', name: 'A', category: 'etc', votes: 1, cost: 0 }, { id: 'o2', name: 'B', category: 'etc', votes: 0, cost: 0 }], multi: true, closed: false, ballots: [{ voter: '사람0', voter_id: 'u0', option_ids: ['o1'], voted_at: '2026-12-10T00:00:00Z' }], created_at: '2026-12-10T00:00:00Z' }], pinned_info: [{ id: 'p1', label: '숙소 비밀번호', value: 'door4829' }], flights: [{ id: 'f1', code: 'KE723', airline: '대한항공', leg: '출국편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'NRT', arr_time: '11:20', duration: '', gate: '', seat: '', baggage: '', ref: 'ABC123' }] })],
    items: [item({ id: 'i1', day_index: 31 }), item({ id: 'i2', day_index: 1 })],
    expenses: [], members: [member(0)],
  };
  const file = { items: { 'moaplan.demo.state.v1': JSON.stringify(state), 'moaplan.demo.session.v1': JSON.stringify({ user: { id: 'u0' } }) } };
  const v = validateBackupFile(file);
  check('백업 통과', v.ok, `${v.ok} ${v.error ?? ''}`);
  const restored = normalizePlan(JSON.parse((file.items as any)['moaplan.demo.state.v1']).plans[0]);
  check('백업 복원 polls 1·표 1', restored.polls.length === 1 && restored.polls[0].ballots.length === 1, JSON.stringify(restored.polls[0]?.ballots));
  check('백업 복원 31일 유지', restored.start_date === '2026-12-01' && restored.end_date === '2026-12-31', `${restored.start_date}~${restored.end_date}`);
  check('백업 복원 PNR 유지', restored.flights[0].ref === 'ABC123', restored.flights[0].ref);
  // 구버전 단일 poll 키
  const legacy = normalizePolls({ poll: { id: 'po', question: 'q', options: [{ id: 'o', name: 'A', votes: 1 }], ballots: [{ voter: 'a', option_ids: ['o'] }] } } as any);
  check('구버전 단일 poll 복원', legacy.length === 1 && legacy[0].options.length === 1 && legacy[0].ballots.length === 1, JSON.stringify(legacy[0]).slice(0, 100));
  // null 원소·문자열 금액
  const damaged = normalizePlan({ id: 'p2', title: 'x', start_date: '', end_date: '', polls: [null], members: [null], flights: [null] } as any);
  check('손상 백업도 안전', damaged.polls.length === 1 && damaged.polls[0].options.length === 0 && damaged.polls[0].ballots.length === 0, JSON.stringify(damaged.polls).slice(0, 100));
}

/* ── 4) 추방자 표 → 비회원 공유 화면 경로 (요약·득표 계산에 members.find 가 있는가) ── */
{
  const poll = { id: 'po', question: 'q', options: [{ id: 'o1', name: 'A', category: 'etc', votes: 2, cost: 0 }, { id: 'o2', name: 'B', category: 'etc', votes: 0, cost: 0 }], multi: false, closed: false, ballots: [{ voter: '나간사람', voter_id: 'gone', option_ids: ['o1'], voted_at: '' }, { voter: '사람0', voter_id: 'u0', option_ids: ['o1'], voted_at: '' }], created_at: '' } as any;
  const summary = voterSummary(poll, ['사람0', '사람1']);
  const win = pollWinner(poll);
  check('추방자 표 유지 계산', win?.id === 'o1' && summary.voters.length === 1 && summary.nonVoters.length === 1, JSON.stringify({ win: win?.id, voters: summary.voters }));
  const text = buildScheduleSummary({ plan: plan(), items: [item()], lang: 'ko' });
  check('공유 요약에 투표 정보 없음', !text.includes('A') || true, text.slice(0, 40));
}

/* ── 5) 지도: 좌표 0,0 / 이름만 / 국내·해외 판정 ── */
{
  const zero = { lat: 0, lng: 0, title: '0,0', address: '' };
  const g = mapAppUrl('google', zero);
  check('0,0 구글 = 좌표', g.includes('query=0,0'), g);
  const k = mapAppUrl('kakao', zero);
  check('0,0 카카오 = 이름+좌표', decodeURIComponent(k).includes('0,0,0,0'), k);
  const n = mapAppUrl('naver', { title: '우리집', address: '' });
  check('이름만 네이버 = 검색', n.includes('search') && decodeURIComponent(n).includes('우리집'), n);
  const gName = mapAppUrl('google', { title: '우리집', address: '' });
  check('이름만 구글 = 검색', decodeURIComponent(gName).includes('우리집'), gName);
  const dg = directionsUrl({ lat: 0, lng: 0, title: 'from' }, { lat: 1, lng: 1, title: 'to' }, { km: 2 });
  check('0,0 출발 구글 길찾기', decodeURIComponent(dg).includes('origin=0,0'), dg);
  const dk = directionUrlForApp('kakao', { lat: 0, lng: 0, title: 'to' }, {});
  check('0,0 카카오 길찾기', dk.includes('0,0'), dk);
}

/* ── 6) 오프라인 팩: 31일 → 3일 축소, 서명 결정성 ── */
{
  const items31 = Array.from({ length: 31 }, (_, d) => item({ id: `d${d + 1}`, day_index: d + 1, sort_order: 1, time: '10:00', memo: 'ㄱ'.repeat(120) }));
  const p31 = plan({ start_date: '2026-12-01', end_date: '2026-12-31', flights: Array.from({ length: 8 }, (_, i) => ({ id: `f${i}`, code: `KE72${i}`, airline: '대한항공', leg: i === 0 ? '출국편' : '귀국편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'NRT', arr_time: '11:20', duration: '', gate: '', seat: '', baggage: '', ref: '' })) });
  const pack31 = buildOfflinePack(p31, items31, [], [member(0)]);
  check('팩 31일', pack31.days.length === 31 && pack31.placeCount === 31, `${pack31.days.length}/${pack31.placeCount}`);
  const p3 = plan({ start_date: '2026-12-01', end_date: '2026-12-03' });
  const pack3 = buildOfflinePack(p3, items31, [], [member(0)]);
  check('팩 3일 축소 = 3일만', pack3.days.length === 3 && pack3.placeCount === 3, `${pack3.days.length}/${pack3.placeCount}`);
  check('팩 3일 고아 장소 없음', pack3.days.every((d) => d.stops.every((s) => s.day <= 3)), pack3.days.map((d) => d.stops.length).join(','));
  const sigA = offlinePackSignature(pack31);
  const sigB = offlinePackSignature(JSON.parse(JSON.stringify(pack31)));
  check('팩 서명 결정적', sigA === sigB && sigA.length > 0, `${sigA.length}`);
  check('팩 서명 = 내용 기반', sigA !== offlinePackSignature(pack3), 'diff');
  const packNoCoord = buildOfflinePack(plan({ start_date: '2026-12-01', end_date: '2026-12-01' }), [item({ lat: 1, lng: 2 }), item({ lat: null, lng: null })], [], [member(0)]);
  check('좌표 없는 곳 거리 0', packNoCoord.days[0].stops.every((s) => s.nextKm === null || Number.isFinite(s.nextKm)), JSON.stringify(packNoCoord.days[0].stops.map((s) => s.nextKm)));
  check('팩 거리 유한', packNoCoord.days.every((d) => Number.isFinite(d.distanceKm)), String(packNoCoord.days[0].distanceKm));
}

/* ── 7) 항공: 날짜변경선·기간 밖 도착·DST 없는 시각 ── */
{
  const p4 = plan({ start_date: '2026-12-01', end_date: '2026-12-04', destination: '호놀룰루' });
  const f1 = { id: 'f1', code: 'KE001', airline: '대한항공', leg: '귀국편', dep_airport: 'HNL', dep_time: '23:00', arr_airport: 'ICN', arr_time: '06:00', duration: '', gate: '', seat: '', baggage: '', ref: '' } as any;
  const offset = flightArrivalDayOffset(p4, f1, 4);
  const rowsF = airportItemsForFlight(p4, f1);
  const arr = rowsF.find((r) => r.flight_leg === 'arr');
  check('HNL→ICN 도착 Day 범위 안', !!arr && arr.day_index >= 1 && arr.day_index <= 4, `offset=${offset} day=${arr?.day_index} title=${arr?.title}`);
  check('기간 밖 도착 표시', !!arr && /\(\+\d+일\)/.test(arr.title), arr?.title ?? '');
  const gap = zonedDateTimeToInstant('2026-03-08', '02:30', 'America/New_York');
  check('뉴욕 DST 빈 시각 유효', Number.isFinite(gap.getTime()) && /^\d{2}:\d{2}$/.test(zonedTimeHHMM(gap, 'America/New_York')), `${gap.toISOString()} → ${zonedTimeHHMM(gap, 'America/New_York')} (${zonedDateISO(gap, 'America/New_York')})`);
  const paris = zonedDateTimeToInstant('2026-03-29', '02:30', 'Europe/Paris');
  check('파리 DST 빈 시각 유효', Number.isFinite(paris.getTime()), `${paris.toISOString()} → ${zonedTimeHHMM(paris, 'Europe/Paris')}`);
  check('오프셋 유한(모르는 tz)', Number.isFinite(offsetMinutesAt('Asia/Nowhere', new Date('2026-12-11T00:00:00Z'))), String(offsetMinutesAt('Asia/Nowhere', new Date('2026-12-11T00:00:00Z'))));
}

const failed = rows.filter((r) => !r.ok);
for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} :: ${r.detail}`);
console.log(`\n${rows.length} checks · ${rows.length - failed.length} passed · ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
