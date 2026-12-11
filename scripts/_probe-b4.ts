/**
 * v23.15 4차 배치 — 제미나이 제안 교차검증 프로브.
 * 실제 src 모듈을 그대로 호출해 상위 위험 가설이 앱 결함인지 오탐인지 가른다.
 *   node_modules/.bin/esbuild scripts/_probe-b4.ts --bundle --format=esm --platform=node --outfile=qa-results/_probe-b4.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/_probe-b4.mjs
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
(globalThis as any).atob = (s: string) => Buffer.from(s, 'base64').toString('binary');

import { dayCount, addDays, diffDays, isISODate } from '../src/lib/date';
import { settleExpenses, splitAmount } from '../src/lib/settlement';
import { buildScheduleSummary, maskSecretText, clipText } from '../src/lib/scheduleSummary';
import { normalizePlan } from '../src/services/supabaseBackend';
import { buildOfflinePack, offlinePackSignature } from '../src/lib/offlinePack';
import { encodeShareSnapshot } from '../src/lib/sharePayload';
import { regionFromAddress, regionDisplayLabel } from '../src/lib/region';
import { resolvePlaceSearchContext } from '../src/lib/placeSearchContext';
import { DRIVER_PHRASES, DRIVER_LANGS } from '../src/lib/i18n';

type Row = { name: string; ok: boolean; detail: string };
const rows: Row[] = [];
const check = (name: string, ok: boolean, detail: string) => rows.push({ name, ok, detail });
const near = (a: number, b: number, eps = 0.01) => Math.abs(a - b) <= eps;
const safe = (fn: () => any): { ok: boolean; value?: any; error?: string } => {
  try { return { ok: true, value: fn() }; } catch (err: any) { return { ok: false, error: String(err?.message ?? err) }; }
};

const member = (i: number, patch: any = {}) => ({
  id: `m${i}`, plan_id: 'p', user_id: `u${i}`, name: `사람${i}`, is_me: i === 0, is_owner: i === 0,
  role: i === 0 ? 'owner' : 'member', live_status: '준비중', live_updated_at: null, group_tag: '', ...patch,
}) as any;
const item = (patch: any = {}) => ({
  id: `i${Math.random().toString(36).slice(2, 9)}`, plan_id: 'p', day_index: 1, sort_order: 1, time: '09:00',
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
  const finite = [...Object.values(result.paid), ...Object.values(result.share), ...Object.values(result.balance)].every((v) => Number.isFinite(v as number));
  check(`${label} · 금액 유한`, finite, JSON.stringify(result.balance).slice(0, 160));
  check(`${label} · 부담 합 = 총액`, near(shareSum, result.total), `share=${shareSum} total=${result.total}`);
  check(`${label} · 잔액 합 0`, Math.abs(balSum) < 0.51, `balSum=${balSum}`);
  check(`${label} · 이체 합 = 받을 돈`, Math.abs(tSum - credit) < 0.51 && Math.abs(debt - credit) < 0.51, `t=${tSum} credit=${credit} debt=${debt}`);
  check(`${label} · 이체 양의 정수`, result.transfers.every((t: any) => Number.isInteger(t.amount) && t.amount > 0), JSON.stringify(result.transfers).slice(0, 120));
}

/* ── 6-1) 손상 백업: 날짜 역전 + 참여자 빈 지출 + null 원소 → 화면이 죽는가 ── */
{
  const raw = {
    id: 'p', owner_id: 'u0', title: '역전', kind: 'travel', start_date: '2025-05-10', end_date: '2025-05-01',
    destination: '서울', memo: null, currency: 'KRW', exchange_rate: 1,
    expenses: [{ id: 'e1', plan_id: 'p', payer_id: 'u1', participant_ids: [], amount: 50000, split_mode: 'equal', exact_amounts: null }],
    members: [null, { id: 'u1', name: '나' }], checklist: [null], flights: [null], polls: [null], pinned_info: [null],
  } as any;
  const np = safe(() => normalizePlan(raw));
  check('6-1 normalizePlan 역전·null 원소 예외 없음', np.ok, np.error ?? 'ok');
  const p = np.value ?? raw;
  check('6-1 역전 기간 dayCount = 1', dayCount(p.start_date, p.end_date) === 1, String(dayCount(p.start_date, p.end_date)));
  const ms = [member(0), member(1)];
  const settle = safe(() => settleExpenses([{ id: 'e1', plan_id: 'p', payer_id: 'm0', participant_ids: [], amount: 50000 } as any, { id: 'e2', plan_id: 'p', payer_id: 'gone', participant_ids: ['m1'], amount: 10000 } as any], ms));
  check('6-1 참여자 0·결제자 없음 정산 예외 없음', settle.ok, settle.error ?? 'ok');
  if (settle.ok) invariants('6-1 손상 지출', settle.value, ms);
  check('6-1 splitAmount(50000, []) = {}', JSON.stringify(splitAmount(50000, [])) === '{}', JSON.stringify(splitAmount(50000, [])));
  const sum = safe(() => buildScheduleSummary({ plan: p, items: [item({ day_index: 5, title: '범위 밖' })] }));
  check('6-1 요약 예외 없음', sum.ok, sum.error ?? 'ok');
  const pack = safe(() => buildOfflinePack(p, [item({ day_index: 5 })], [], ms, '나', 'u0'));
  check('6-1 팩 예외 없음', pack.ok, pack.error ?? 'ok');
  if (pack.ok) {
    check('6-1 팩 days = 1', pack.value.days.length === 1, String(pack.value.days.length));
    check('6-1 팩 placeCount = 0', pack.value.placeCount === 0, String(pack.value.placeCount));
    check('6-1 팩 title undefined 없음', !/undefined/.test(pack.value.title ?? ''), String(pack.value.title));
  }
}

/* ── 3-2) 요약 절단 경계에서 비밀값 일부가 남는가 ── */
{
  // 메모는 40자로 자른 **뒤** 마스킹이 전체 문자열에 적용된다 — 자른 자리에서 값이 잘려도 남지 않아야 한다.
  const memos = [
    `${'x'.repeat(31)} 비밀번호 123456`,
    `${'가'.repeat(28)} 와이파이 pass2026`,
    `${'y'.repeat(33)} PIN 8271`,
    `${'z'.repeat(36)} 예약번호 PNR1234`,
    `${'a'.repeat(30)} 도어락 4829*`,
  ];
  memos.forEach((memo) => {
    const out = buildScheduleSummary({ plan: plan(), items: [item({ memo })] });
    const leaked = /비밀번호 \d|와이파이 pass|PIN \d|예약번호 PNR|도어락 \d|(?<![0-9])123456|pass2026|8271|PNR1234|4829/.test(out);
    check(`3-2 메모 절단·마스킹 '${memo.slice(20, 34)}'`, !leaked, out.split('\n').find((l) => l.includes('· 09:00')) ?? out.slice(0, 80));
  });
  // 한도 경계: clipText 는 항상 '…' 로 끝나므로 잘린 값은 '•••' 로 지워진다(2글자+숫자 조건).
  const cut = clipText('비밀번호 123456', 8);
  check('3-2 clipText 뒤 마스킹', maskSecretText(cut).includes('•••') && !/12/.test(maskSecretText(cut)), `${cut} → ${maskSecretText(cut)}`);
  // 메모가 길어 비밀값이 아예 잘려 나가면 남지 않는다
  const longMemo = `${'내용 '.repeat(20)}비밀번호 4829`;
  const out2 = buildScheduleSummary({ plan: plan(), items: [item({ memo: longMemo })] });
  check('3-2 긴 메모 뒤 비밀값 미노출', !/4829/.test(out2), out2.split('\n').find((l) => l.includes('· 09:00')) ?? '');
}

/* ── 1-1) 31일 → 3일 축소: 고아 장소·서명 ── */
{
  const p31 = plan({ start_date: '2026-12-01', end_date: '2026-12-31' });
  const items31: any[] = [];
  for (let d = 1; d <= 31; d += 1) {
    items31.push(item({ day_index: d, sort_order: 1, title: `장소 ${d}-1`, lat: 34.69, lng: 135.5 }));
    items31.push(item({ day_index: d, sort_order: 2, title: `장소 ${d}-2` }));
  }
  const a = buildOfflinePack(p31, items31, [], [], '나', 'u0');
  const sigA = offlinePackSignature(a as never);
  check('1-1 31일 팩 days = 31', a.days.length === 31, String(a.days.length));
  check('1-1 31일 팩 placeCount = 62', a.placeCount === 62, String(a.placeCount));
  const p3 = plan({ start_date: '2026-12-01', end_date: '2026-12-03' });
  const b = buildOfflinePack(p3, items31, [], [], '나', 'u0');
  const sigB = offlinePackSignature(b as never);
  check('1-1 축소 팩 days = 3', b.days.length === 3, String(b.days.length));
  check('1-1 축소 팩 placeCount = 6(고아 0)', b.placeCount === 6, String(b.placeCount));
  check('1-1 축소 시 모든 stop day ≤ 3', b.days.every((d: any) => d.stops.every((s: any) => s.day <= 3)), JSON.stringify(b.days.map((d: any) => d.stops.length)));
  check('1-1 축소 시 서명 변경', sigA !== sigB, `${sigA.length}/${sigB.length}`);
  const out = buildScheduleSummary({ plan: p3, items: items31 });
  check('1-1 범위 밖 장소 안내', /기간\(3일\) 밖 Day의 장소 56곳/.test(out), out.split('\n').find((l) => l.includes('밖 Day')) ?? out.slice(0, 80));
  // 종료일만 하루 밀기 → 서명 변경
  const p3b = buildOfflinePack(plan({ start_date: '2026-12-02', end_date: '2026-12-04' }), items31, [], [], '나', 'u0');
  check('1-1 시작일만 밀면 서명 변경', sigB !== offlinePackSignature(p3b as never), '');
  // 좌표만 바꿈 → 계약상 서명 유지
  const moved = items31.map((it: any, i: number) => (i === 0 ? { ...it, lat: 35.5, lng: 136.5 } : it));
  const c2 = buildOfflinePack(p3, moved, [], [], '나', 'u0');
  check('1-1 좌표만 변경 = 서명 유지(계약)', sigB === offlinePackSignature(c2 as never), '');
}

/* ── 1-2) 윤년·해 넘김: 날짜 문자열이 흔들리지 않는가 ── */
{
  const cases: [string, string][] = [['2028-02-28', '2028-03-01'], ['2028-02-29', '2028-03-02'], ['2026-12-31', '2027-01-02']];
  cases.forEach(([s, e]) => {
    const p = plan({ start_date: s, end_date: e });
    const its = [item({ day_index: 1 }), item({ day_index: 2 }), item({ day_index: 3 })];
    const pack = buildOfflinePack(p, its, [], [], '나', 'u0');
    const dates = pack.days.map((d: any) => d.date);
    const expect = [0, 1, 2].map((i) => addDays(s, i));
    check(`1-2 ${s}~${e} 날짜 경계`, JSON.stringify(dates) === JSON.stringify(expect), JSON.stringify(dates));
    check(`1-2 ${s} days = 3`, pack.days.length === 3, String(pack.days.length));
    const sig = JSON.parse(offlinePackSignature(pack as never));
    check(`1-2 ${s} 서명이 날짜만 담음`, /^\d{4}-\d{2}-\d{2}$/.test(sig.s) && /^\d{4}-\d{2}-\d{2}$/.test(sig.e) && !/T\d\d:/.test(sig.s), `${sig.s} ${sig.e}`);
    check(`1-2 ${s} dayCount = diffDays+1`, dayCount(s, e) === diffDays(s, e) + 1 && isISODate(e), String(dayCount(s, e)));
  });
  const pack = buildOfflinePack(plan({ start_date: '2028-02-29', end_date: '2028-03-02' }), [item({ day_index: 2 })], [], [], '나', 'u0');
  const sig1 = offlinePackSignature(pack as never);
  const pack2 = buildOfflinePack(plan({ start_date: '2028-02-29', end_date: '2028-03-02' }), [item({ id: 'x', day_index: 2 })], [], [], '나', 'u0');
  check('1-2 윤년 서명 결정적', sig1 === offlinePackSignature(pack2 as never), '');
}

/* ── 2-1) 15인·차등·추방 2명·0원 지출 ── */
{
  const ms = Array.from({ length: 13 }, (_, i) => member(i));
  const ids = ms.map((m) => m.id);
  const exact: Record<string, number> = {};
  ids.slice(1).forEach((id, i) => (exact[id] = i === 0 ? 1 : 8332)); // 합 99,985 → 결제자 보정 100,016
  invariants('2-1 차등·추방자 부담 제외 100,001', settleExpenses([
    { id: 'z', plan_id: 'p', payer_id: 'm0', participant_ids: ids, amount: 0 } as any,
    { id: 'e', plan_id: 'p', payer_id: 'm0', participant_ids: [...ids, 'gone1', 'gone2'], amount: 100001, split_mode: 'exact', exact_amounts: { ...exact, gone1: 10000, gone2: 10000 } } as any,
  ], ms), ms);
  // 결제자가 추방된 지출(결제자 사라짐) — 정산이 0으로 계산하고 계속하는가
  invariants('2-1 결제자 추방 지출', settleExpenses([
    { id: 'x', plan_id: 'p', payer_id: 'gone1', participant_ids: ids, amount: 30000 } as any,
  ], ms), ms);
  // 차등 음수 + 0원 혼합
  invariants('2-1 음수·0원 혼합', settleExpenses([
    { id: 'a', plan_id: 'p', payer_id: 'm1', participant_ids: ids, amount: 0 } as any,
    { id: 'b', plan_id: 'p', payer_id: 'm1', participant_ids: ids, amount: 1000, split_mode: 'exact', exact_amounts: { m2: -500, m3: 1500 } } as any,
  ], ms), ms);
  // 시드: 다통화 + 차등 + 0원
  invariants('2-1 다통화·차등·0원', settleExpenses([
    { id: 'a', plan_id: 'p', payer_id: 'm0', participant_ids: ids.slice(0, 5), amount: 166789, currency: 'KRW', applied_rate: 1 } as any,
    { id: 'b', plan_id: 'p', payer_id: 'm2', participant_ids: ids.slice(0, 5), amount: 12345, currency: 'USD', applied_rate: 1350 } as any,
    { id: 'c', plan_id: 'p', payer_id: 'm3', participant_ids: ids.slice(0, 5), amount: 0 } as any,
    { id: 'd', plan_id: 'p', payer_id: 'm4', participant_ids: ids.slice(0, 5), amount: 5000, split_mode: 'exact', exact_amounts: { m0: 1, m1: 1, m2: 1, m3: 1, m4: 4996 } } as any,
  ], ms.slice(0, 5)), ms.slice(0, 5));
}

/* ── 2-2) 동명이인: 정산 키가 id 인가, 이름인가 ── */
{
  const ms = [member(0, { name: '민우' }), member(1, { name: '민우' }), member(2, { name: '지수' })];
  const r = settleExpenses([{ id: 'e1', plan_id: 'p', payer_id: 'm0', participant_ids: ['m0', 'm1', 'm2'], amount: 9000 } as any], ms);
  check('2-2 동명이인 부담 각각 기록', r.share.m0 === 3000 && r.share.m1 === 3000 && r.share.m2 === 3000, JSON.stringify(r.share));
  const balSum = Object.values(r.balance).reduce((s: number, v: any) => s + v, 0);
  check('2-2 동명이인 잔액 합 0', Math.abs(balSum) < 0.51, `sum=${balSum}`);
  // 자기 자신에게 송금하지 않는다
  const selfTransfer = r.transfers.some((t: any) => t.from_id === t.to_id);
  check('2-2 자기 송금 없음', !selfTransfer, JSON.stringify(r.transfers));
  const ms2 = [member(0, { name: '민우' }), member(1, { name: '민우' })];
  const r2 = settleExpenses([{ id: 'e', plan_id: 'p', payer_id: 'm0', participant_ids: ['m0', 'm1'], amount: 10000 } as any], ms2);
  check('2-2 같은 이름 2인 이체 1건', r2.transfers.length === 1 && r2.transfers[0].amount === 5000, JSON.stringify(r2.transfers));
}

/* ── 3-1) 한 줄 다중 라벨 + '외 N곳' 접기 ── */
{
  const line = '예약번호 AB1234 / 도어락 비밀번호 5678* / 와이파이 pass1234';
  const masked = maskSecretText(line);
  check('3-1 다중 라벨 3개 마스킹', (masked.match(/•••/g) ?? []).length === 3 && !/AB1234|5678|pass1234/.test(masked), masked);
  // 접기는 글자 수가 아니라 장소 수 기준 — 마스킹으로 길이가 줄어도 '외 N곳' 이 유지된다
  const many = Array.from({ length: 25 }, (_, i) => item({ day_index: 1, sort_order: i + 1, title: `장소${i}`, memo: i === 0 ? line : '' }));
  const out = buildScheduleSummary({ plan: plan({ start_date: '2026-12-11', end_date: '2026-12-11' }), items: many });
  check('3-1 25곳 → 외 5곳', out.includes('외 5곳'), out.split('\n').filter((l) => l.includes('외 ')).join(' | '));
  check('3-1 요약에 비밀값 없음', !/AB1234|5678|pass1234/.test(out), '');
  const m20 = Array.from({ length: 20 }, (_, i) => item({ day_index: 1, sort_order: i + 1, title: `장소${i}`, memo: line }));
  const out20 = buildScheduleSummary({ plan: plan({ start_date: '2026-12-11', end_date: '2026-12-11' }), items: m20 });
  check('3-1 20곳은 접지 않음', !/외 \d+곳/.test(out20), out20.split('\n').filter((l) => l.includes('외 ')).join(' | '));
}

/* ── 4-1) 검색 문맥이 일정 간에 섞이는가(순수 함수) ── */
{
  const jeju = resolvePlaceSearchContext({ destination: '제주', destinationMeta: { city: '제주', cityEn: 'Jeju', country: '대한민국', countryEn: 'Korea', cc: 'KR', currency: 'KRW', lat: 33.4996, lng: 126.5312, zoom: 11, tz: 'Asia/Seoul', driverLang: 'ko', flag: '🇰🇷' } as any, dayItems: [], dayNumber: 2, anchor: { label: '제주공항', lat: 33.5104, lng: 126.4914 } });
  const seoul = resolvePlaceSearchContext({ destination: '서울', dayItems: [{ lat: 37.5665, lng: 126.978 }], dayNumber: 1, anchor: null });
  const jejuAgain = resolvePlaceSearchContext({ destination: '제주', destinationMeta: { city: '제주', cityEn: 'Jeju', country: '대한민국', countryEn: 'Korea', cc: 'KR', currency: 'KRW', lat: 33.4996, lng: 126.5312, zoom: 11, tz: 'Asia/Seoul', driverLang: 'ko', flag: '🇰🇷' } as any, dayItems: [], dayNumber: 2, anchor: { label: '제주공항', lat: 33.5104, lng: 126.4914 } });
  check('4-1 제주·서울 문맥 분리', JSON.stringify(jeju.center) !== JSON.stringify(seoul.center), `${JSON.stringify(jeju.center)} / ${JSON.stringify(seoul.center)}`);
  check('4-1 같은 입력 같은 결과(순수)', JSON.stringify(jeju) === JSON.stringify(jejuAgain), '');
  check('4-1 서울은 국내 스코프', seoul.scope === 'domestic', seoul.scope);
}

/* ── 4-2) 세종·제주·해외 지역 칩 ── */
{
  const cases: [string, string][] = [
    ['세종특별자치시 도담동 1-1', '세종'],
    ['제주특별자치도 서귀포시 안덕면 사계리', '제주'],
    ['서울 성동구 아차산로9길 8', '서울 성동구'],
    ['Quai du Mont-Blanc 1, 1201 Genève, Suisse', 'Quai'],
  ];
  cases.forEach(([addr, expect]) => {
    const got = safe(() => regionFromAddress(addr));
    check(`4-2 지역 칩 '${addr.slice(0, 18)}'`, got.ok && got.value === expect, `${got.value ?? got.error}`);
  });
  const en = safe(() => regionDisplayLabel("서울 성동구"));
  check('4-2 지역 칩 EN', en.ok && typeof en.value === 'string' && en.value.length > 0, String(en.value ?? en.error));
  const weird = safe(() => regionFromAddress(''));
  check('4-2 빈 주소 = 기타', weird.ok && weird.value === '기타', String(weird.value ?? weird.error));
}

/* ── 5-1) 기사님 문구: 8개 언어 플레이스홀더 일치 ── */
{
  const langs = Object.keys(DRIVER_PHRASES) as (keyof typeof DRIVER_PHRASES)[];
  check('5-1 언어 8개', langs.length === 8 && DRIVER_LANGS.length === 8, `${langs.length}/${DRIVER_LANGS.length}`);
  const koPh = DRIVER_PHRASES.ko as unknown as Record<string, string>;
  langs.forEach((lang) => {
    const phrase = DRIVER_PHRASES[lang] as unknown as Record<string, string>;
    const tok = (s: string) => (String(s ?? '').match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(',');
    const keys = Object.keys(koPh);
    const missing = keys.filter((k) => !phrase[k]);
    check(`5-1 ${lang} 키 ${keys.length}개 존재`, missing.length === 0, missing.join(','));
    const mismatched = keys.filter((k) => phrase[k] && tok(phrase[k]) !== tok(koPh[k]));
    check(`5-1 ${lang} 플레이스홀더 일치`, mismatched.length === 0, mismatched.slice(0, 3).join(','));
    const broken = keys.filter((k) => /undefined|\{|\}/.test(String(phrase[k] ?? '').replace(/\{[a-zA-Z0-9_]+\}/g, '')));
    check(`5-1 ${lang} 깨진 값 없음`, broken.length === 0, broken.slice(0, 3).join(','));
  });
}


/* ── 6-2) 손상 원소(null)가 남긴 화면 사망 경로 — 정규화가 버리는가 ── */
{
  const raw = { id: 'p', owner_id: 'u0', title: '손상', kind: 'travel', start_date: '2026-12-11', end_date: '2026-12-13',
    destination: '오사카', currency: 'JPY', pinned_info: [null], flights: [null], checklist: [null, { id: 'ck1', text: '여권', done: false }] } as any;
  const np = safe(() => normalizePlan(raw));
  check('6-2 normalizePlan checklist null 버림', np.ok && np.value.checklist.length === 1, np.error ?? String(np.value?.checklist?.length));
  check('6-2 normalizePlan flights null 버림', np.ok && np.value.flights.length === 0, String(np.value?.flights?.length));
  check('6-2 normalizePlan pinned null 버림', np.ok && np.value.pinned_info.length === 0, String(np.value?.pinned_info?.length));
  const pack = safe(() => buildOfflinePack(raw, [item()], [], [], '나', 'u0'));
  check('6-2 팩: 손상 원소에도 예외 없음', pack.ok, pack.error ?? 'ok');
  const share = safe(() => encodeShareSnapshot({ plan: raw, items: [item()], members: [], expenses: [] } as any));
  check('6-2 공유 링크: 손상 원소에도 예외 없음', share.ok, share.error ?? 'ok');
  const sum = safe(() => buildScheduleSummary({ plan: raw, items: [item()] }));
  check('6-2 요약: 손상 원소에도 예외 없음', sum.ok, sum.error ?? 'ok');
}

const failed = rows.filter((r) => !r.ok);
rows.forEach((r) => console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} :: ${r.detail}`));
console.log(`\n${rows.length} checks · ${rows.length - failed.length} passed · ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
