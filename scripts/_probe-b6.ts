/**
 * v23.18 교차점검 프로브 — 제미나이 가설을 실제 코드·실행으로 가른다.
 *   node scripts/_probe-b6.ts  →  esbuild 번들 → qa-results/_probe-b6.mjs
 */
import { settleExpenses } from '../src/lib/settlement';
import { buildSettlementReport, formatMoney } from '../src/lib/settlementReport';
import { directionUrlForApp, directionsUrl, mapPlaceName } from '../src/lib/mapLinks';
import { isKoreaPoint } from '../src/lib/mapScope';
import { buildOfflinePack, loadOfflinePack, saveOfflinePack } from '../src/lib/offlinePack';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Expense, Member, Plan, PlanItem } from '../src/types';

const out: { name: string; ok: boolean; detail: string }[] = [];
const chk = (name: string, ok: boolean, detail = '') => out.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 240) });

const mem = (id: string, name: string): Member => ({ id, plan_id: 'p', user_id: `u-${id}`, name, role: 'member', live_status: '준비중', group_tag: '' });
const memberList = [mem('a', 'A'), mem('b', 'B'), mem('c', 'C')];

/* 1) 탈퇴·추방자가 낀 지출 — 정산 불변식 */
{
  const exps: Expense[] = [
    { id: 'e1', plan_id: 'p', payer_id: 'a', title: 'A 결제', amount: 30000, participant_ids: ['a', 'b', 'c'], category: 'etc', created_at: '', split_mode: 'equal', exact_amounts: {} },
  ];
  const withC = settleExpenses(exps, memberList);
  const withoutC = settleExpenses(exps, [mem('a', 'A'), mem('b', 'B')]);
  const sum = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
  const transferSum = (r: typeof withC) => r.transfers.reduce((s, t) => s + t.amount, 0);
  const creditSum = (r: typeof withC) => Object.values(r.balance).filter((v) => v > 0).reduce((s, v) => s + v, 0);
  chk('정산(3인) 잔액 합 0', sum(withC.balance) === 0, JSON.stringify(withC.balance));
  chk('정산(3인) 이체 합 = 받을 돈 합', transferSum(withC) === creditSum(withC), `${transferSum(withC)}/${creditSum(withC)}`);
  chk('C 제외 뒤 잔액 합 0', sum(withoutC.balance) === 0, JSON.stringify(withoutC.balance));
  chk('C 제외 뒤 이체 합 = 받을 돈 합', transferSum(withoutC) === creditSum(withoutC), `${transferSum(withoutC)}/${creditSum(withoutC)}`);
  chk('C 제외 뒤에도 총액 30,000 보존', Object.values(withoutC.paid).reduce((s, v) => s + v, 0) === 30000, JSON.stringify(withoutC.paid));
  const report = buildSettlementReport({ plan: { id: 'p', title: 't', currency: 'KRW', exchange_rate: 1, start_date: '2026-12-01', end_date: '2026-12-02' } as unknown as Plan, members: [mem('a', 'A'), mem('b', 'B')], expenses: exps });
  chk('리포트도 C 없는 명단으로 계산(크래시 없음)', report.transfers.length >= 1 && formatMoney(30000).includes('30,000'), `transfers=${report.transfers.length} fmt=${formatMoney(30000)}`);
}

/* 2) 특수문자·이모지 이름의 지도 링크 */
{
  const names = ['카페 & 디저트 #1 / 힐링! ☕️', '스타벅스, 강남/역삼점', '100% 국수 ? 점', '경복궁'];
  for (const title of names) {
    const t = { title, address: '서울 종로구 사직로 161', lat: 37.5796, lng: 126.977 };
    const k = directionUrlForApp('kakao', t, { from: { title: '현재위치', lat: 37.5665, lng: 126.978 } });
    const n = directionUrlForApp('naver', t, { from: { title: '현재위치', lat: 37.5665, lng: 126.978 } });
    const g = directionsUrl({ title: '현재위치', lat: 37.5665, lng: 126.978 }, t, { app: 'google' });
    const safeName = mapPlaceName(title);
    chk(`이름 정리(${title.slice(0, 12)}) 쉼표·슬래시 없음`, !/[,/]/.test(safeName), safeName);
    chk(`카카오 URL 이 공백 없이 인코딩(${title.slice(0, 12)})`, !/ /.test(k), k.slice(0, 120));
    chk(`네이버 URL 칸 수 유지(${title.slice(0, 12)})`, (n.match(/\//g) ?? []).length >= 4, n.slice(0, 120));
    chk(`구글 도착지에 이름 포함(${title.slice(0, 12)})`, g.includes(encodeURIComponent(safeName).slice(0, 6)), g.slice(0, 120));
    const params = new URL(g).searchParams;
    chk(`구글 URL 파싱 가능·도착지 유지(${title.slice(0, 12)})`, params.get('destination')?.includes(safeName.slice(0, 4)) ?? false, String(params.get('destination')));
  }
}

/* 3) 0,0 좌표 */
{
  chk('0,0 은 국내로 판정하지 않는다', isKoreaPoint({ lat: 0, lng: 0 }) === false, String(isKoreaPoint({ lat: 0, lng: 0 })));
  const k = directionUrlForApp('kakao', { title: '좌표없음', lat: 0, lng: 0 });
  chk('0,0 좌표는 카카오 링크에 그대로 실린다(데이터 오염 시 주의)', k.includes('0,0'), k.slice(0, 100));
}

/* 4) 오프라인 팩의 계정 격리 */
{
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as unknown as Storage;
  const plan = { id: 'p1', title: 't', start_date: '2026-12-01', end_date: '2026-12-02', destination: '오사카', currency: 'JPY', kind: 'travel', memo: '', emoji: '', exchange_rate: 9.4, budget_krw: 0, flights: [], pinned_info: [], checklist: [], share_slug: 's', is_public: false, travel_mode: true, polls: [], photos: [], live_status: {}, share_guests: [], split_settled: {}, owner_id: 'o', created_at: '', updated_at: '' } as unknown as Plan;
  const items: PlanItem[] = [{ id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 1, time: '10:00', title: '장소', category: 'etc', memo: '', address: '', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '', local_address: '', memo_pin: '' }];
  const pack = buildOfflinePack(plan, items, [], [mem('a', 'A')], 'A', 'user-A');
  saveOfflinePack(pack);
  chk('같은 계정은 팩을 연다', loadOfflinePack('p1', 'user-A') !== null, '');
  chk('다른 계정에는 팩이 보이지 않는다', loadOfflinePack('p1', 'user-B') === null, '');
  chk('userId 없이 부르면(레거시) 연다', loadOfflinePack('p1') !== null, '');
}

/* 5) 참여자에게 주최자 전용 편집 UI 가 열리지 않는지(소스 계약) */
{
  const src = readFileSync(path.join(process.cwd(), 'src/components/plan/PlanScreen.tsx'), 'utf8');
  chk('일자 추가는 주최자 확인 뒤에만 서버를 부른다', /const addDay = async \(\) => \{[\s\S]{0,200}if \(!isOwner\)[\s\S]{0,400}db\.updatePlan\(plan\.id, \{ end_date/.test(src), 'addDay');
  chk('일자 밖으로 옮기기는 주최자만 기간을 늘린다', /const moveItems = async \(ids: string\[\], targetDay: number\) => \{[\s\S]{0,400}if \(!isOwner\)/.test(src), 'moveItems');
  chk('일정 정보 수정 진입은 주최자에게만 보인다', /\{isOwner && \(\s*<button[\s\S]{0,400}setEditOpen\(true\)/.test(src), 'more-edit-plan');
  chk('목적지 변경은 주최자만 시트를 연다', /isOwner\s*\n?\s*\? setDestPickerOpen\(true\)/.test(src), 'destination');
  chk('공유 링크 켜기는 주최자만', /const enableShareLink = async \(\) => \{[\s\S]{0,200}if \(!isOwner\)/.test(src), 'enableShareLink');
  chk('42501 을 화면 문구로 바꾼다', /only the host\|42501/.test(src) && /주최자만 바꿀 수 있어요/.test(src), 'planMetaErrorText');
}

const summary = { total: out.length, passed: out.filter((x) => x.ok).length, failed: out.filter((x) => !x.ok).length, results: out };
console.log(JSON.stringify(summary, null, 1));
for (const r of out) console.log(`${r.ok ? 'PASS' : 'FAIL'} · ${r.name}${r.detail ? ` — ${r.detail}` : ''}`);
process.exitCode = summary.failed ? 1 : 0;
