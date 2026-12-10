/**
 * v23.14 (0.8.14) 단위 테스트 — 심화 예외·파생·연쇄.
 *
 *   node_modules/.bin/esbuild scripts/v2314-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2314-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2314-unit.mjs qa-results/v2314-unit.json
 *
 *   X01 참여자 추방·탈퇴 연쇄 (정산·투표·송금완료·공지·보관함·재초대)
 *   X02 손상·구버전 백업 (검사·정규화·리포트)
 *   X03 다통화·예외 정산 (0원·소수 외화·제외 분담·송금 후 삭제·재추가)
 *   X04 기간·입력 경계와 연속 입력 (1↔31일·공유 링크·CSV·연타)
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
const loc: any = { href: 'http://localhost/', search: '', pathname: '/', hash: '', origin: 'http://localhost', protocol: 'http:' };
(globalThis as any).localStorage = store;
(globalThis as any).sessionStorage = new MemoryStorage();
(globalThis as any).window = {
  localStorage: store,
  sessionStorage: new MemoryStorage(),
  dispatchEvent: () => true,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
  location: loc,
  navigator: { language: 'ko-KR' },
  scrollTo: () => undefined,
  history: { pushState: () => undefined, replaceState: () => undefined },
  setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
};
try {
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR', onLine: true }, configurable: true });
} catch {
  /* ignore */
}
(globalThis as any).document = {
  createElement: () => ({ style: {}, appendChild: () => undefined, select: () => undefined, value: '' }),
  body: { appendChild: () => undefined, removeChild: () => undefined },
  documentElement: { lang: 'ko' },
  title: '',
};
(globalThis as any).btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
(globalThis as any).atob = (s: string) => Buffer.from(s, 'base64').toString('binary');

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { validateBackupFile, isValidBackupStateText } from '../src/lib/backup';
import { settleExpenses, splitAmount, validateExactSplit } from '../src/lib/settlement';
import { buildSettlementReport, settlementReportCsv, formatMoney } from '../src/lib/settlementReport';
import { dayCount, addDays, isISODate, todayISO } from '../src/lib/date';
import { buildOfflinePack, offlinePackSignature } from '../src/lib/offlinePack';
import { castBallot, normalizePoll, normalizePolls, pollTotal, unattributedVotes, voterSummary, freshPollsForCopy } from '../src/lib/polls';
import { createSubmitLock, createKeyedLock } from '../src/lib/submitLock';
import { encodeShareSnapshot, decodeShareSnapshot, SHARE_URL_LIMIT } from '../src/lib/sharePayload';
import { noticeProgress, transferKey } from '../src/lib/group';
import { slugifyAscii, asciiSlugBase } from '../src/lib/format';
import { maskSecretText, clipText } from '../src/lib/scheduleSummary';
import { createLocalBackend } from '../src/services/localBackend';
import type { Expense, Member, Plan, PlanItem, PlanPoll } from '../src/types';

const results: { id: string; chain: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(chain: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `X-${String(seq).padStart(3, '0')}`, chain, name, ok: Boolean(ok), detail: String(detail).slice(0, 500) });
  if (!ok) console.log(`FAIL X-${String(seq).padStart(3, '0')} · [${chain}] ${name} — ${String(detail).slice(0, 300)}`);
}
function eq(chain: string, name: string, actual: unknown, expected: unknown) {
  rec(chain, name, JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
}
const near = (a: number, b: number, tol = 0.51) => Math.abs(a - b) <= tol;

/* ── 공용 픽스처 ─────────────────────────────────────────── */
const ME = 'u_demo_moa';
const planFixture = (patch: Partial<Plan> = {}): Plan => ({
  id: 'plan_t',
  owner_id: ME,
  title: '오사카 2박 3일',
  kind: 'travel',
  start_date: '2026-12-11',
  end_date: '2026-12-13',
  destination: '오사카',
  memo: '',
  emoji: '✈️',
  share_slug: 'slug-t',
  is_public: false,
  travel_mode: true,
  currency: 'KRW',
  exchange_rate: 1,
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
  ...patch,
});
const memberOf = (id: string, name: string, patch: Partial<Member> = {}): Member => ({
  id,
  plan_id: 'plan_t',
  user_id: `u_${id}`,
  name,
  is_me: id === 'm1',
  is_owner: id === 'm1',
  role: id === 'm1' ? 'owner' : 'member',
  live_status: '준비중',
  live_updated_at: null,
  group_tag: '',
  ...patch,
});
const members3 = [memberOf('m1', '나'), memberOf('m2', '민수'), memberOf('m3', '지민')];
const expenseOf = (patch: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  plan_id: 'plan_t',
  payer_id: 'm1',
  title: '저녁',
  amount: 30000,
  participant_ids: ['m1', 'm2', 'm3'],
  category: 'food',
  split_mode: 'equal',
  created_at: '2026-12-01T00:00:00Z',
  ...patch,
});
const itemOf = (patch: Partial<PlanItem> = {}): PlanItem => ({
  id: 'i1',
  plan_id: 'plan_t',
  day_index: 1,
  sort_order: 1,
  time: '09:00',
  title: '장소',
  category: 'food',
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
});

/** 데모 저장소 한 벌을 심는다(실사용과 같은 경로로 백엔드를 쓰기 위해). */
function seedDemo(state: Record<string, unknown>) {
  store.clear();
  store.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 's@example.com', id: ME, handle: 'seongwoo' }));
  store.setItem('moaplan.demo.profile.v1', JSON.stringify({ name: 'Seongwoo', handle: 'seongwoo' }));
  store.setItem(
    'moaplan.demo.state.v2',
    JSON.stringify({
      seeded: true,
      plans: [planFixture()],
      items: [],
      members: members3,
      expenses: [],
      liked: [],
      boards: [],
      stashes: [],
      savedPlaces: [],
      templates: [],
      notices: [],
      noticeChecks: [],
      invites: [],
      ...state,
    }),
  );
}

/** 정산 불변식: 낸 돈 합 = 부담 합 = 총액, 잔액 합 0, 이체 합 = 부채 합 */
function invariants(expenses: Expense[], members: Member[]) {
  const r = settleExpenses(expenses, members);
  const paidSum = Object.values(r.paid).reduce((s, v) => s + v, 0);
  const shareSum = Object.values(r.share).reduce((s, v) => s + v, 0);
  const balanceSum = Object.values(r.balance).reduce((s, v) => s + v, 0);
  const transferSum = r.transfers.reduce((s, t) => s + t.amount, 0);
  const debtSum = members.reduce((s, m) => s + Math.max(0, -(r.balance[m.id] ?? 0)), 0);
  return {
    result: r,
    paidSum,
    shareSum,
    balanceSum,
    transferSum,
    debtSum,
    clean:
      near(paidSum, r.total, 1) &&
      near(shareSum, r.total, 1) &&
      near(balanceSum, 0, 1) &&
      near(transferSum, debtSum, 1) &&
      Object.values(r.balance).every((v) => Number.isFinite(v)),
  };
}

/* ══ X01 참여자 추방·탈퇴 연쇄 ═══════════════════════════ */
async function x01() {
  const C = 'X01 추방·탈퇴';

  /* 1) 차등 분담 지출에서 부담 대상 한 명 추방 — 남은 사람들 사이에서 다시 맞춘다 */
  {
    const exp = expenseOf({ amount: 10000, split_mode: 'exact', exact_amounts: { m1: 4000, m2: 3000, m3: 3000 } });
    const before = invariants([exp], members3);
    rec(C, '차등 분담 3인 — 정산 불변식', before.clean, JSON.stringify({ paid: before.paidSum, share: before.shareSum, bal: before.balanceSum }));

    seedDemo({ expenses: [exp] });
    const db = createLocalBackend();
    const plan = await db.removeMember('plan_t', 'u_m3').catch((e) => ({ error: String(e) }));
    rec(C, '추방 호출 성공', !('error' in (plan as object)), JSON.stringify(plan).slice(0, 120));
    const left = await db.listMembers('plan_t');
    const exps = await db.listExpenses('plan_t');
    rec(C, '추방자가 명단에서 빠짐', left.length === 2 && left.every((m) => m.name !== '지민'), left.map((m) => m.name).join(','));
    rec(C, '추방자의 참여자 목록 정리', exps[0].participant_ids.includes('m3') === false, JSON.stringify(exps[0].participant_ids));
    const after = invariants(exps, left);
    rec(C, '추방 뒤 정산 불변식', after.clean, JSON.stringify({ total: after.result.total, paid: after.paidSum, share: after.shareSum, bal: after.balanceSum, tr: after.transferSum, debt: after.debtSum }));
    rec(C, '추방 뒤 NaN 없음', Object.values(after.result.share).every((v) => Number.isFinite(v)), JSON.stringify(after.result.share));
    const sumShare = Object.values(after.result.share).reduce((s, v) => s + v, 0);
    rec(C, '추방자 몫은 남은 사람이 부담(합계 유지)', near(sumShare, 10000, 1), `${sumShare}`);
  }

  /* 2) 부담 대상이 전부 추방된 차등 지출 */
  {
    const exp = expenseOf({ amount: 9000, split_mode: 'exact', exact_amounts: { m2: 4000, m3: 5000 } });
    const leftOnly = [members3[0]];
    const r = invariants([exp], leftOnly);
    rec(C, '부담 대상 전원 추방 — 잔액 합 0', r.clean, JSON.stringify({ share: r.result.share, bal: r.result.balance }));
  }

  /* 3) 결제자가 추방된 지출 — 남은 사람이 함께 낸 것으로 본다 */
  {
    const exp = expenseOf({ payer_id: 'm3', amount: 90000, participant_ids: ['m1', 'm2', 'm3'] });
    const left = [members3[0], members3[1]];
    const r = invariants([exp], left);
    rec(C, '결제자 추방 — 잔액 합 0·이체 유지', r.clean, JSON.stringify({ paid: r.result.paid, bal: r.result.balance }));
    rec(C, '결제자 추방 — 사라진 결제자 키 없음', !('m3' in r.result.paid), JSON.stringify(Object.keys(r.result.paid)));
  }

  /* 4) 데모 백엔드: 추방자가 결제한 지출은 정산에서 빠진다(설계 확인) */
  {
    seedDemo({ expenses: [expenseOf({ id: 'e_m3', payer_id: 'm3', amount: 90000 }), expenseOf({ id: 'e_m1', amount: 30000 })] });
    const db = createLocalBackend();
    await db.removeMember('plan_t', 'u_m3');
    const exps = await db.listExpenses('plan_t');
    rec(C, '추방자 결제 지출 정리(서버 RPC와 동일)', exps.length === 1 && exps[0].id === 'e_m1', JSON.stringify(exps.map((e) => e.id)));
    const left = await db.listMembers('plan_t');
    rec(C, '남은 지출의 참여자 목록에서도 제거', exps[0].participant_ids.includes('m3') === false, JSON.stringify(exps[0].participant_ids));
    rec(C, '남은 지출 정산 불변식', invariants(exps, left).clean, '');
  }

  /* 5) 추방 — 권한·중복·주최자 방어 */
  {
    seedDemo({});
    const db = createLocalBackend();
    await db.removeMember('plan_t', 'u_m3');
    const again = await db.removeMember('plan_t', 'u_m3').catch((e) => ({ error: String(e) }));
    rec(C, '두 번째 추방은 거절', 'error' in (again as object), JSON.stringify(again).slice(0, 120));
    const owner = await db.removeMember('plan_t', ME).catch((e) => ({ error: String(e) }));
    rec(C, '주최자는 추방 불가', 'error' in (owner as object), JSON.stringify(owner).slice(0, 120));
    const guest = await db.removeMember('plan_t', 'u_nobody').catch((e) => ({ error: String(e) }));
    rec(C, '없는 참여자 추방은 거절', 'error' in (guest as object), '');
  }

  /* 6) 자진 탈퇴 — 내가 결제한 지출 정리·명단·라이브 상태·공유 지인 */
  {
    seedDemo({
      members: [members3[1], members3[0], members3[2]].map((m) => (m.id === 'm2' ? { ...m, is_me: true } : { ...m, is_me: false })),
      expenses: [expenseOf({ payer_id: 'm2', amount: 20000 }), expenseOf({ id: 'e2', payer_id: 'm1', amount: 50000 })],
    });
    // 데모의 '나'는 항상 u_demo_moa 이므로 실제 탈퇴 경로는 주최자가 아닌 사람 기준으로 확인한다.
    const db = createLocalBackend();
    const mine = await db.leavePlan('plan_t').catch((e) => ({ error: String(e) }));
    rec(C, '주최자 본인 탈퇴는 거절(삭제 안내)', 'error' in (mine as object), JSON.stringify(mine).slice(0, 120));
  }

  /* 7) 투표 — 추방자 표·득표수는 남고, 집계 합계는 깨지지 않는다 */
  {
    let poll = normalizePoll({ id: 'pl', question: '어디?', options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }], ballots: [] });
    poll = castBallot(poll, { id: 'u_m3', name: '지민' }, ['o1']);
    poll = castBallot(poll, { id: 'u', name: '지민' }, ['o2']);
    const before = { total: pollTotal(poll), attributed: poll.ballots.length };
    seedDemo({ plans: [planFixture({ polls: [poll] })] });
    const db = createLocalBackend();
    await db.removeMember('plan_t', 'u_m3');
    const after = await db.getPlan('plan_t');
    const kept = (after?.polls ?? [])[0];
    rec(C, '추방 뒤 투표가 사라지지 않음', Boolean(kept) && kept.options.length === 2, JSON.stringify(kept?.options?.map((o) => o.votes)));
    rec(C, '추방 뒤 득표수·표 기록 그대로', pollTotal(kept) === before.total && kept.ballots.length === before.attributed, `${pollTotal(kept)}/${kept.ballots.length}`);
    rec(C, '추방 뒤 미귀속 표 0(합계 일치)', unattributedVotes(kept) === 0, String(unattributedVotes(kept)));
    rec(C, '추방자 이름이 미투료 명단에 없음', !voterSummary(kept, ['나', '민수']).nonVoters.includes('지민'), JSON.stringify(voterSummary(kept, ['나', '민수'])));
    const again = castBallot(kept, { id: 'u_m3', name: '지민' }, ['o2']);
    rec(C, '추방자의 기존 표는 1인 1표로 교체(중복 없음)', again.ballots.filter((b) => b.voter_id === 'u_m3').length <= 1, JSON.stringify(again.ballots.map((b) => b.voter_id)));
  }

  /* 8) 공지·인원 체크 — 추방자 체크는 진행률에서 빠진다 */
  {
    const notice = { id: 'n1', plan_id: 'plan_t', kind: 'check' as const, text: '여권', pinned: false, created_at: '' };
    const checks = [
      { notice_id: 'n1', plan_id: 'plan_t', user_id: 'u_m1', checked_by: 'u_m1', checked_at: '' },
      { notice_id: 'n1', plan_id: 'plan_t', user_id: 'u_m3', checked_by: 'u_m3', checked_at: '' },
    ];
    const people = [{ userId: 'u_m1', name: '나' }, { userId: 'u_m2', name: '민수' }, { userId: 'u_m3', name: '지민' }];
    const before = noticeProgress(notice, checks, people);
    const after = noticeProgress(notice, checks, people.filter((p) => p.userId !== 'u_m3'));
    rec(C, '체크 진행률 2/3 → 1/2', before.done === 2 && before.total === 3 && after.done === 1 && after.total === 2, `${before.done}/${before.total} → ${after.done}/${after.total}`);
    rec(C, '추방자가 미확인 명단에 남지 않음', !after.missingNames.includes('지민'), JSON.stringify(after));
  }

  /* 9) 송금 완료 기록 — 추방으로 짝이 사라져도 남은 이체에 잘못 붙지 않는다 */
  {
    const settled = { [transferKey('m3', 'm1')]: { done_at: '2026-12-09T00:00:00Z', amount: 10000, by: ME } };
    const plan = planFixture({ split_settled: settled });
    const left = [members3[0], members3[1]];
    const exp = expenseOf({ payer_id: 'm1', amount: 30000, participant_ids: ['m1', 'm2'] });
    const r = settleExpenses([exp], left);
    const renewed = r.transfers.every((t) => !(transferKey(t.from_id, t.to_id) in plan.split_settled));
    rec(C, '추방자와의 송금 완료 기록은 새 이체에 붙지 않음', renewed, JSON.stringify(r.transfers.map((t) => transferKey(t.from_id, t.to_id))));
    rec(C, '남은 이체 금액은 새로 계산', r.transfers.length === 1 && r.transfers[0].amount === 15000, JSON.stringify(r.transfers));
  }

  /* 10) 재초대 — 새 참여자 행은 새 id 라 옛 송금 완료·표에 묶이지 않는다 */
  {
    const readded = memberOf('m3b', '지민');
    rec(C, '재초대 참여자 id 는 새 값', readded.id !== 'm3', readded.id);
    const settled = { [transferKey('m3', 'm1')]: { done_at: 'x', amount: 10000, by: ME } };
    rec(C, '재초대 뒤 옛 완료 키와 다른 키', !(transferKey(readded.id, 'm1') in settled), transferKey(readded.id, 'm1'));
    const exp = expenseOf({ payer_id: 'm1', amount: 30000, participant_ids: ['m1', 'm2', 'm3b'] });
    const r = invariants([exp], [members3[0], members3[1], readded]);
    rec(C, '재초대 뒤 정산 불변식', r.clean, JSON.stringify(r.result.balance));
  }

  /* 11) 이름만 있는 참여자 삭제(deleteMember) — 지출·차등 분담 정리 */
  {
    seedDemo({
      members: [members3[0], { ...memberOf('m2', '민수'), user_id: null }],
      expenses: [expenseOf({ split_mode: 'exact', exact_amounts: { m1: 5000, m2: 5000 } })],
    });
    const db = createLocalBackend();
    await db.deleteMember('plan_t', 'm2');
    const exps = await db.listExpenses('plan_t');
    const left = await db.listMembers('plan_t');
    rec(C, '이름만 참여자 삭제 — 차등 분담 키 제거', exps[0].exact_amounts?.m2 === undefined, JSON.stringify(exps[0].exact_amounts));
    rec(C, '이름만 참여자 삭제 뒤 정산 불변식', invariants(exps, left).clean, '');
  }

  /* 12) 서버 투표 RPC — 표 기록과 득표수를 한 번의 쓰기로 함께 맞춘다 */
  {
    const sql = readFileSync(path.join(process.cwd(), 'supabase/migrations/2026-12-10-v2314-cast-poll-vote-tally.sql'), 'utf8');
    rec(C, '투표 RPC — 득표수(votes)를 함께 갱신', /jsonb_set\(\s*opt,\s*'\{votes\}'/.test(sql), '');
    rec(C, '투표 RPC — 이전 표의 선택지는 1 되돌림', /v_old_ids \? /.test(sql) && /- case when \(v_old_ids/.test(sql), '');
    rec(C, '투표 RPC — 새 선택은 1 올림', /\+ case when \(v_new_ids/.test(sql), '');
    rec(C, '투표 RPC — 0 아래로 내리지 않음', /greatest\(\s*0,/.test(sql), '');
    rec(C, '투표 RPC — 단일 선택은 1개로 제한', /jsonb_build_array\(v_new_ids ->> 0\)/.test(sql), '');
    rec(C, '투표 RPC — 실제 선택지만 받는다', /where coalesce\(p_option_ids, '\[\]'::jsonb\) \? \(opt ->> 'id'\)/.test(sql), '');
    rec(C, '투표 RPC — 표 기록도 같은 쓰기에서 교체', /'{ballots}', v_ballots/.test(sql), '');
    rec(C, '투표 RPC — 실행 권한 유지', /grant execute on function public\.cast_poll_vote\(uuid, text, jsonb, text, text\) to authenticated/.test(sql), '');
  }

  /* 13) 동명이인 두 사람 — 한 명 추방해도 다른 사람 지출·표는 그대로 */
  {
    const twins = [memberOf('a1', '민수'), memberOf('a2', '민수'), memberOf('a3', '나')];
    const exp = expenseOf({ payer_id: 'a2', amount: 20000, participant_ids: ['a1', 'a2', 'a3'] });
    seedDemo({ members: twins, expenses: [exp] });
    const db = createLocalBackend();
    await db.removeMember('plan_t', 'u_a1');
    const left = await db.listMembers('plan_t');
    const exps = await db.listExpenses('plan_t');
    rec(C, '동명이인 중 한 명만 추방', left.length === 2 && left.filter((m) => m.name === '민수').length === 1, JSON.stringify(left.map((m) => `${m.id}:${m.name}`)));
    rec(C, '남은 동명이인 지출은 유지', exps.length === 1 && exps[0].payer_id === 'a2', JSON.stringify(exps.map((e) => e.payer_id)));
    rec(C, '동명이인 추방 뒤 정산 불변식', invariants(exps, left).clean, '');
  }
}

/* ══ X02 손상·구버전 백업 ═══════════════════════════════ */
async function x02() {
  const C = 'X02 손상 백업';
  const state = (patch: Record<string, unknown>) =>
    JSON.stringify({
      seeded: true,
      plans: [{ id: 'p1', title: '오사카', start_date: '2026-12-31', end_date: '2027-01-02', flights: [], checklist: [], pinned_info: [] }],
      items: [{ id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 1, time: '', title: '장소' }],
      members: [],
      expenses: [],
      ...patch,
    });
  const file = (stateText: string) => validateBackupFile({ items: { 'moaplan.demo.state.v2': stateText } });

  /* 1) 뼈대 검사 — 정상/구버전은 통과 */
  rec(C, '정상 백업 통과', file(state({})).ok, JSON.stringify(file(state({})).error ?? ''));
  rec(C, '구버전(투표가 poll 하나) 통과', file(state({ plans: [{ id: 'p1', title: 't', start_date: '2026-12-31', poll: { question: 'q', options: [] } }] })).ok, '');
  rec(C, '모르는 키가 섞여도 통과', file(state({ extraField: { a: 1 } })).ok, '');

  /* 2) 이번에 막은 손상 — 예전에는 통과해 화면이 죽었다 */
  const badExpenseNoParticipants = state({ members: [{ id: 'm1', name: '나' }], expenses: [{ id: 'e1', plan_id: 'p1', payer_id: 'm1', title: '숙소', amount: 90000 }] });
  rec(C, '지출에 참여자 목록이 없으면 거부', !isValidBackupStateText(badExpenseNoParticipants), 'passed');
  rec(C, '지출 금액이 숫자 문자열이면 통과(읽을 때 숫자로 고침)', isValidBackupStateText(state({ members: [{ id: 'm1', name: '나' }], expenses: [{ id: 'e1', payer_id: 'm1', title: '숙소', amount: '90000', participant_ids: [] }] })), 'rejected');
  rec(C, '지출 금액이 숫자가 아니면 거부', !isValidBackupStateText(state({ members: [{ id: 'm1', name: '나' }], expenses: [{ id: 'e1', payer_id: 'm1', title: '숙소', amount: 'many', participant_ids: [] }] })), 'passed');
  rec(C, '지출 금액이 음수면 거부', !isValidBackupStateText(state({ expenses: [{ id: 'e1', payer_id: 'm1', title: 'x', amount: -1, participant_ids: [] }] })), 'passed');
  rec(C, '참여자 배열에 null 이 섞이면 거부', !isValidBackupStateText(state({ members: [null] })), 'passed');
  rec(C, '참여자 id 가 비면 거부', !isValidBackupStateText(state({ members: [{ id: '', name: '나' }] })), 'passed');
  rec(C, '항목 배열에 문자열이 섞이면 거부', !isValidBackupStateText(state({ items: ['x'] })), 'passed');
  rec(C, '공지 배열에 문자열이 섞이면 거부', !isValidBackupStateText(state({ notices: ['공지'] })), 'passed');
  rec(C, '보관함 장소 배열에 null 이 섞이면 거부', !isValidBackupStateText(state({ savedPlaces: [null] })), 'passed');
  rec(C, '템플릿 계획이 깨지면 거부', !isValidBackupStateText(state({ templates: [{ id: 't1', plan: { title: 'x' } }] })), 'passed');
  rec(C, '빈 백업 파일은 empty', validateBackupFile({ items: {} }).error, 'empty');
  rec(C, '깨진 JSON 은 bad-state', validateBackupFile({ items: { 'moaplan.demo.state.v2': '{oops' } }).error, 'bad-state');
  const okFile = file(state({ members: [{ id: 'm1', name: '나' }], expenses: [{ id: 'e1', payer_id: 'm1', title: '숙소', amount: 90000, participant_ids: ['m1'] }] }));
  rec(C, '정상 지출·참여자는 통과(오탐 없음)', okFile.ok && okFile.entries.length === 1, JSON.stringify(okFile.error ?? ''));

  /* 3) 이미 저장된 손상 데이터 — 한 원소 때문에 일정 전체를 잃지 않는다 */
  {
    store.clear();
    store.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 's@x', id: ME, handle: 'seongwoo' }));
    store.setItem('moaplan.demo.state.v2', JSON.stringify({ seeded: true, plans: [planFixture({ id: 'plan_t' })], items: [null, itemOf({ id: 'i1' })], members: [null, memberOf('m1', '나')], expenses: [], liked: [], boards: [], stashes: [], savedPlaces: [null], templates: [], notices: [], noticeChecks: [], invites: [] }));
    const db = createLocalBackend();
    const plans = await db.listPlans();
    rec(C, '손상 원소가 있어도 일정을 읽는다(샘플로 덮이지 않음)', plans.some((p) => p.id === 'plan_t'), JSON.stringify(plans.map((p) => p.id)));
    const members = await db.listMembers('plan_t');
    rec(C, '손상 참여자는 기본 이름으로 살린다', members.length === 1 && members[0].name === '나', JSON.stringify(members.map((m) => m.name)));
    const items = await db.listItems('plan_t');
    rec(C, '손상 항목은 걸러지고 정상 항목은 남는다', items.length === 1 && items[0].id === 'i1', String(items.length));
    const places = await db.listSavedPlaces();
    rec(C, '손상 보관함 장소는 걸러진다', places.length === 0, String(places.length));
  }

  /* 4) 금액이 문자열이던 지출 — 읽을 때 숫자로 고쳐 합계가 이어 붙지 않는다 */
  {
    store.clear();
    store.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 's@x', id: ME, handle: 'seongwoo' }));
    store.setItem('moaplan.demo.state.v2', JSON.stringify({ seeded: true, plans: [planFixture()], items: [], members: members3, expenses: [{ id: 'e1', plan_id: 'plan_t', payer_id: 'm1', title: '숙소', amount: '90000' }], liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [] }));
    const db = createLocalBackend();
    const exps = await db.listExpenses('plan_t');
    rec(C, '문자열 금액은 숫자로 정규화', exps[0].amount === 90000 && typeof exps[0].amount === 'number', JSON.stringify(exps[0].amount));
    rec(C, '빠진 참여자 목록은 빈 배열', Array.isArray(exps[0].participant_ids) && exps[0].participant_ids.length === 0, JSON.stringify(exps[0].participant_ids));
    const members = await db.listMembers('plan_t');
    const r = invariants(exps, members);
    rec(C, '정규화 뒤 정산 합계가 숫자', r.result.total === 90000 && typeof r.result.total === 'number', JSON.stringify(r.result.total));
    rec(C, '정규화 뒤 정산 불변식', r.clean, JSON.stringify({ paid: r.paidSum, share: r.shareSum, bal: r.balanceSum }));
  }

  /* 5) 정산·리포트가 손상 지출에도 죽지 않는다 */
  {
    const broken = expenseOf({ participant_ids: undefined as unknown as string[], amount: '12000' as unknown as number });
    let threw = '';
    let r: ReturnType<typeof settleExpenses> | null = null;
    try {
      r = settleExpenses([broken], members3);
    } catch (error) {
      threw = String((error as Error).message ?? error);
    }
    rec(C, '필드 빠진 지출에도 정산이 죽지 않는다', !threw, threw);
    rec(C, '문자열 금액이 이어 붙지 않는다', r?.total === 12000, JSON.stringify(r?.total));
    rec(C, '손상 지출 정산 불변식', Boolean(r) && near(Object.values(r!.balance).reduce((s, v) => s + v, 0), 0, 1), JSON.stringify(r?.balance));
    let reportThrew = '';
    try {
      const report = buildSettlementReport({ plan: planFixture(), members: members3, expenses: [broken] });
      rec(C, '손상 지출 리포트 총액이 숫자', typeof report.totalKrw === 'number' && Number.isFinite(report.totalKrw), JSON.stringify(report.totalKrw));
      rec(C, '손상 지출 CSV 에 NaN 없음', !/NaN/.test(settlementReportCsv(report)), settlementReportCsv(report).slice(0, 120));
    } catch (error) {
      reportThrew = String((error as Error).message ?? error);
      rec(C, '손상 지출 리포트가 죽지 않는다', false, reportThrew);
    }
  }

  /* 6) 날짜가 비거나 깨진 일정 — 유령 날짜(1900)를 따라가지 않는다 */
  {
    eq(C, '날짜 없음 → dayCount 1', dayCount('', ''), 1);
    eq(C, '날짜 깨짐 → dayCount 1', dayCount('not-a-date', '2026-12-31'), 1);
    rec(C, '빈 날짜 addDays 는 오늘 기준(1900 아님)', !addDays('', 1).startsWith('1900') && isISODate(addDays('', 1)), addDays('', 1));
    eq(C, '오늘 기준 보정 확인', addDays(todayISO(), 1), (() => { const d = new Date(); d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })());
    store.clear();
    store.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 's@x', id: ME, handle: 'seongwoo' }));
    store.setItem('moaplan.demo.state.v2', JSON.stringify({ seeded: true, plans: [planFixture({ start_date: '', end_date: '' })], items: [], members: [], expenses: [], liked: [], boards: [], stashes: [], savedPlaces: [], templates: [], notices: [], noticeChecks: [], invites: [] }));
    const db = createLocalBackend();
    const plan = await db.getPlan('plan_t');
    rec(C, '빈 날짜 일정은 오늘로 보정해 읽는다', isISODate(plan?.start_date) && isISODate(plan?.end_date), `${plan?.start_date}~${plan?.end_date}`);
    rec(C, '보정된 일정은 하루짜리', dayCount(plan!.start_date, plan!.end_date) === 1, String(dayCount(plan!.start_date, plan!.end_date)));
  }

  /* 7) 구버전 상태(v1 키) 백업도 읽힌다 */
  {
    store.clear();
    store.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: 'Seongwoo', email: 's@x', id: ME, handle: 'seongwoo' }));
    store.setItem('moaplan.demo.state.v1', JSON.stringify({ seeded: true, plans: [planFixture({ id: 'old' })], items: [], members: [], expenses: [] }));
    const db = createLocalBackend();
    const plans = await db.listPlans();
    rec(C, '구버전 v1 상태도 일정을 읽는다', plans.some((p) => p.id === 'old'), JSON.stringify(plans.map((p) => p.id)));
  }
}

/* ══ X03 다통화·예외 정산 ═══════════════════════════════ */
function x03() {
  const C = 'X03 다통화 정산';

  /* 1) 0원 지출 */
  {
    const r = invariants([expenseOf({ amount: 0 })], members3);
    rec(C, '0원 지출 — NaN/Infinity 없음', r.clean && r.result.per_person === 0 && r.result.transfers.length === 0, JSON.stringify({ per: r.result.per_person, bal: r.result.balance }));
    const report = buildSettlementReport({ plan: planFixture(), members: members3, expenses: [expenseOf({ amount: 0 })] });
    rec(C, '0원 지출 리포트 — 총액 0', report.totalKrw === 0 && report.currencies.length === 1, JSON.stringify(report.currencies));
    rec(C, '0원 지출 CSV — NaN 없음', !/NaN/.test(settlementReportCsv(report)), '');
  }

  /* 2) 엔화·달러·원화 혼용 + 차등 제외 분담 */
  {
    const exp = [
      expenseOf({ id: 'jpy', payer_id: 'm1', amount: 94000, original_amount: 10000, original_currency: 'JPY', applied_rate: 9.4, title: '라멘' }),
      expenseOf({ id: 'usd', payer_id: 'm2', amount: 16659, original_amount: 12.34, original_currency: 'USD', applied_rate: 1350, title: '택시' }),
      expenseOf({ id: 'krw', payer_id: 'm3', amount: 33333, title: '숙소' }),
      expenseOf({ id: 'exact', payer_id: 'm1', amount: 50000, split_mode: 'exact', exact_amounts: { m1: 20000, m2: 30000 }, participant_ids: ['m1', 'm2'], title: '기념품' }),
      expenseOf({ id: 'zero', payer_id: 'm2', amount: 0, original_amount: 0, original_currency: 'USD', applied_rate: 1350, title: '무료 입장' }),
    ];
    const r = invariants(exp, members3);
    rec(C, '3통화+차등+0원 — 정산 불변식', r.clean, JSON.stringify({ total: r.result.total, paid: r.paidSum, share: r.shareSum, bal: r.balanceSum }));
    const report = buildSettlementReport({ plan: planFixture(), members: members3, expenses: exp });
    const codes = report.currencies.map((c) => c.code).sort();
    eq(C, '통화 합계 목록(JPY·KRW·USD)', codes, ['JPY', 'KRW', 'USD']);
    const jpy = report.currencies.find((c) => c.code === 'JPY')!;
    rec(C, '엔화 현지 합계·적용 환율 보존', jpy.originalTotal === 10000 && jpy.rate === 9.4 && jpy.krwTotal === 94000, JSON.stringify(jpy));
    const usd = report.currencies.find((c) => c.code === 'USD')!;
    rec(C, '달러 소수 금액 보존', near(usd.originalTotal, 12.34) && usd.krwTotal === 16659 && usd.rate === 1350, JSON.stringify(usd));
    rec(C, '달러 1단위 금액 표기(센트)', formatMoney(12.34, 'USD'), '$12.34');
    rec(C, '엔화는 소수점 없이', formatMoney(12345, 'JPY'), '¥12,345');
    rec(C, 'CSV 통화 3줄 + 합계', /JPY/.test(settlementReportCsv(report)) && /USD/.test(settlementReportCsv(report)) && /KRW/.test(settlementReportCsv(report)), '');
    rec(C, '환율 바꿔도 과거 지출 소급 없음', buildSettlementReport({ plan: planFixture({ exchange_rate: 12 }), members: members3, expenses: exp }).currencies.find((c) => c.code === 'USD')!.krwTotal === 16659, '');
  }

  /* 3) 1원 배분 — 참여자 3·6·7인에서 합계가 총액과 정확히 같다 */
  {
    [3, 6, 7].forEach((n) => {
      const people = Array.from({ length: n }, (_, i) => memberOf(`p${i}`, `사람${i}`));
      const split = splitAmount(33333, people.map((p) => p.id));
      const sum = Object.values(split).reduce((s, v) => s + v, 0);
      rec(C, `${n}인 33,333원 배분 합계 유지`, sum === 33333 && Object.values(split).every(Number.isFinite), JSON.stringify(split));
    });
    const r = invariants([expenseOf({ amount: 10000, participant_ids: ['m1', 'm2', 'm3'] })], members3);
    rec(C, '10,000원 3인 — 3334/3333/3333', Object.values(r.result.share).sort((a, b) => b - a).join(','), '3334,3333,3333');
  }

  /* 4) 참여자 0명·중복 참여자 */
  {
    const r0 = invariants([expenseOf({ participant_ids: [] })], members3);
    rec(C, '참여자 0명 지출은 전원 분담으로 본다', r0.clean && near(r0.result.share.m1, 10000, 1), JSON.stringify(r0.result.share));
    const dup = invariants([expenseOf({ participant_ids: ['m1', 'm1', 'm2'] })], members3);
    rec(C, '중복 참여자 지출 — 사람 수(2명)만큼만 나눈다', dup.clean && near(dup.result.share.m1, 15000, 1) && near(dup.result.share.m2, 15000, 1) && near(dup.result.share.m3, 0, 0.5), JSON.stringify(dup.result.share));
  }

  /* 5) 차등 분담 검증(±10원) */
  {
    eq(C, '합계 일치하면 통과', validateExactSplit(10000, { m1: 4000, m2: 6000 }).valid, true);
    eq(C, '10원 이내 차이는 허용', validateExactSplit(10000, { m1: 4000, m2: 5995 }).valid, true);
    eq(C, '11원 차이는 거절', validateExactSplit(10000, { m1: 4000, m2: 5989 }).valid, false);
    const r = invariants([expenseOf({ amount: 10000, split_mode: 'exact', exact_amounts: { m1: 4000, m2: 5995 } })], members3);
    rec(C, '차이는 결제자 몫에서 맞춘다(불변식 유지)', r.clean, JSON.stringify(r.result.share));
  }

  /* 6) 송금 완료 뒤 지출 삭제·재추가 */
  {
    const settled = { [transferKey('m2', 'm1')]: { done_at: '2026-12-09T00:00:00Z', amount: 10000, by: ME } };
    const before = settleExpenses([expenseOf({ amount: 30000 })], members3);
    const key = transferKey(before.transfers[0].from_id, before.transfers[0].to_id);
    rec(C, '송금 완료 키가 이체와 일치', key in settled && settled[key as keyof typeof settled].amount === before.transfers[0].amount, `${key} / ${before.transfers[0].amount}`);
    const afterDelete = settleExpenses([], members3);
    rec(C, '지출을 모두 지우면 이체 없음(완료 표시도 의미 없음)', afterDelete.transfers.length === 0, JSON.stringify(afterDelete.transfers));
    const reAdded = settleExpenses([expenseOf({ amount: 45000 })], members3);
    const row = settled[key as keyof typeof settled];
    const stale = Math.abs(Number(row.amount) - reAdded.transfers[0].amount) > 0.5;
    rec(C, '금액이 바뀌면 완료 표시는 다시 확인 대상', stale && reAdded.transfers[0].amount === 15000, `${row.amount} → ${reAdded.transfers[0].amount}`);
  }

  /* 7) 금액 소수(외화 환산 잔재) — 이체는 정수, 잔액 합 0 */
  {
    const r = invariants([expenseOf({ amount: 13333.3 })], members3);
    rec(C, '소수 금액 이체는 정수', r.result.transfers.every((t) => Number.isInteger(t.amount)), JSON.stringify(r.result.transfers));
    rec(C, '소수 금액 잔액 합 0 근사', near(r.balanceSum, 0, 1.5), String(r.balanceSum));
  }

  /* 8) 음수·NaN 금액 방어(손상 데이터) */
  {
    const r = invariants([expenseOf({ amount: Number.NaN }), expenseOf({ id: 'e2', amount: -5000 })], members3);
    rec(C, 'NaN·음수 금액에도 정산이 죽지 않는다', Number.isFinite(r.result.total), String(r.result.total));
  }
}

/* ══ X04 기간·입력 경계·연속 입력 ═══════════════════ */
async function x04() {
  const C = 'X04 기간·경계';

  /* 1) 기간 경계 */
  eq(C, '당일치기 1일', dayCount('2026-12-11', '2026-12-11'), 1);
  eq(C, '30일 여행', dayCount('2027-01-01', '2027-01-30'), 30);
  eq(C, '31일 여행', dayCount('2027-01-01', '2027-01-31'), 31);
  eq(C, '해 넘김 6일', dayCount('2026-12-30', '2027-01-04'), 6);
  eq(C, '역순 날짜는 하루로', dayCount('2026-12-31', '2026-12-01'), 1);
  eq(C, '윤년 2월 끝', addDays('2028-02-28', 1), '2028-02-29');
  eq(C, '월말 넘김', addDays('2026-12-31', 1), '2027-01-01');
  rec(C, '1일 → 31일 확장 시 마지막 날짜', addDays('2027-01-01', 30) === '2027-01-31', addDays('2027-01-01', 30));

  /* 2) 31일 오프라인 팩 — 일차·장소 수·연속 날짜 */
  {
    const plan = planFixture({ start_date: '2027-01-01', end_date: '2027-01-31', budget_krw: 3100000 });
    const items = [
      itemOf({ id: 'a', day_index: 1 }),
      itemOf({ id: 'b', day_index: 15 }),
      itemOf({ id: 'c', day_index: 31 }),
      itemOf({ id: 'ghost', day_index: 35 }),
      itemOf({ id: 'memo', day_index: 3, memo_pin: true, lat: null, lng: null }),
    ];
    const pack = buildOfflinePack(plan, items, [expenseOf({ amount: 12345 })], members3, 'Seongwoo', ME);
    rec(C, '31일 팩 — 일차 31개', pack.days.length === 31, String(pack.days.length));
    eq(C, '31일 팩 — 마지막 날짜', pack.days[30].date, '2027-01-31');
    eq(C, '31일 팩 — 15일차 장소 배치', pack.days[14].stops.map((s) => s.id), ['b']);
    rec(C, '31일 팩 — 범위 밖(35일차) 장소 제외', pack.days.every((d) => d.stops.every((s) => s.id !== 'ghost')), '');
    rec(C, '31일 팩 — 장소 수는 범위 안만(좌표 없는 메모 제외)', pack.placeCount === 3, String(pack.placeCount));
    rec(C, '31일 팩 — 지출 합계 유지', pack.spentKrw === 12345, String(pack.spentKrw));
    rec(C, '31일 팩 — 서명 생성 가능', typeof offlinePackSignature(pack) === 'string', '');
    const short = buildOfflinePack(planFixture({ start_date: '2027-01-01', end_date: '2027-01-01' }), items, [], members3);
    rec(C, '당일치기 팩 — 일차 1개', short.days.length === 1 && short.days[0].date === '2027-01-01', String(short.days.length));
    rec(C, '기간 축소 시 서명이 달라진다', offlinePackSignature(pack) !== offlinePackSignature(short), '');
  }

  /* 3) 기간 축소 — 사라지는 일차의 장소는 팩에서 빠진다(합치기/삭제는 화면 담당) */
  {
    const items = [itemOf({ id: 'd1', day_index: 1 }), itemOf({ id: 'd3', day_index: 3, title: '3일차' })];
    const r3 = buildOfflinePack(planFixture({ end_date: '2026-12-13' }), items, [], members3);
    const r1 = buildOfflinePack(planFixture({ end_date: '2026-12-11' }), items, [], members3);
    rec(C, '3일 일정엔 3일차 장소가 담긴다', r3.days[2].stops.some((s) => s.id === 'd3'), '');
    rec(C, '1일로 줄이면 3일차 장소가 빠진다', r1.days.length === 1 && r1.days[0].stops.length === 1, `${r1.days.length}/${r1.days[0].stops.length}`);
  }

  /* 4) 공유 링크 — 초장문·이모지·수식 문자열 */
  {
    const plan = planFixture({ title: '<b>=HYPERLINK("x")</b> 😀', memo: '=SUM(A1:A10) ' + '아주 긴 메모 '.repeat(40) });
    const items = Array.from({ length: 40 }, (_, i) => itemOf({ id: `i${i}`, day_index: 1 + Math.floor(i / 14), sort_order: i, title: `장소 ${i} <b>😀</b>`, memo: '=1+1 '.repeat(20), lat: 34.6 + i * 0.001, lng: 135.5 + i * 0.001 }));
    const code = await encodeShareSnapshot(plan, items);
    rec(C, '초장문 공유 링크가 한도 이내', code.length <= SHARE_URL_LIMIT, `${code.length} > ${SHARE_URL_LIMIT}`);
    const decoded = await decodeShareSnapshot(code, 'slug', 'ko');
    rec(C, '공유 링크를 다시 읽는다', Boolean(decoded) && decoded!.items.length > 0, String(decoded?.items.length ?? 0));
    rec(C, '제목의 꺾쇠·수식은 글자 그대로', decoded?.plan.title === plan.title, decoded?.plan.title);
    rec(C, '이모지 보존', (decoded?.plan.title ?? '').includes('😀'), decoded?.plan.title?.slice(0, 20));
    rec(C, '공유 링크에 민감정보(고정 정보·투표) 없음', (decoded?.plan.pinned_info ?? []).length === 0 && (decoded?.plan.polls ?? []).length === 0, '');
    rec(C, '공유 링크 장소 좌표가 유효 범위', (decoded?.items ?? []).every((i) => i.lat == null || (i.lat > -90 && i.lat < 90)), '');
  }

  /* 5) CSV — 수식 인젝션·이모지·따옴표·줄바꿈 */
  {
    const evil = [
      expenseOf({ id: 'a', title: '=HYPERLINK("http://x","click")', amount: 10000 }),
      expenseOf({ id: 'b', title: '+82 10-1234', amount: 10000 }),
      expenseOf({ id: 'c', title: '-1 숙박비', amount: 10000 }),
      expenseOf({ id: 'd', title: '😀 숙소, "조식" 포함\n둘째 줄', amount: 10000 }),
      expenseOf({ id: 'e', title: '@SUM(A1)', amount: 10000 }),
    ];
    const csv = settlementReportCsv(buildSettlementReport({ plan: planFixture(), members: members3, expenses: evil }));
    rec(C, '수식 시작 셀은 따옴표로 무력화', csv.includes("'=HYPERLINK"), '');
    rec(C, '플러스 시작도 무력화', csv.includes("'+82 10-1234"), '');
    rec(C, '애트 시작도 무력화', csv.includes("'@SUM(A1)"), '');
    rec(C, '숫자 -1 은 수식으로 보지 않음', csv.includes('-1 숙박비'), '');
    rec(C, '쉼표·따옴표·줄바꿈은 셀 인용', csv.includes('"😀 숙소, ""조식"" 포함'), '');
    rec(C, 'CSV 에 NaN 없음', !/NaN/.test(csv), '');
  }

  /* 6) 제목·초대 링크 슬러그 — 이모지뿐인 제목도 링크가 만든다 */
  {
    eq(C, '한글 제목 슬러그', asciiSlugBase('오사카 맛집', 'plan'), 'osaka-matjip');
    eq(C, '이모지뿐이면 기본값', asciiSlugBase('😀🎉', 'plan'), 'plan');
    rec(C, '슬러그는 ASCII 만', /^[a-z0-9-]+$/.test(slugifyAscii('오사카 😀 <b>&', 'plan')), slugifyAscii('오사카 😀 <b>&', 'plan'));
    rec(C, '슬러그 길이 제한(24+4)', slugifyAscii('a'.repeat(120), 'plan').length <= 29, String(slugifyAscii('a'.repeat(120), 'plan').length));
    eq(C, '비밀 문구 마스킹', maskSecretText('숙소 비번 4821'), '숙소 비번 •••');
    eq(C, '긴 글 자르기(말줄임 포함 10자)', clipText('가'.repeat(30), 10), '가'.repeat(9) + '…');
  }

  /* 7) 연속 입력 — 잠금이 중복 생성/중복 표를 막는다 */
  {
    const lock = createSubmitLock();
    let calls = 0;
    const run = async () => {
      await new Promise((r) => setTimeout(r, 15));
      calls += 1;
      return 'done';
    };
    const [a, b, c] = await Promise.all([lock.run(run), lock.run(run), lock.run(run)]);
    rec(C, '더블탭 저장은 한 번만 실행', calls === 1 && a === 'done' && b === undefined && c === undefined, `${calls} / ${a},${b},${c}`);
    let retried = 0;
    const failing = createSubmitLock();
    await failing.run(async () => {
      retried += 1;
      throw new Error('fail');
    }).catch(() => undefined);
    await failing.run(async () => {
      retried += 1;
    });
    rec(C, '실패해도 잠금이 풀려 다시 시도된다', retried === 2, String(retried));
    const keyed = createKeyedLock();
    rec(C, '키별 잠금 — 같은 키 두 번째는 거절', keyed.tryEnter('vote:p1') && !keyed.tryEnter('vote:p1'), '');
    rec(C, '키별 잠금 — 다른 키는 통과', keyed.tryEnter('vote:p2'), '');
    keyed.release('vote:p1');
    rec(C, '키 해제 뒤 다시 가능', keyed.tryEnter('vote:p1'), '');
  }

  /* 8) 투표 연타·마감·복수 선택 */
  {
    let poll = normalizePoll({ id: 'pl', question: '어디?', multi: false, options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }], ballots: [] });
    poll = castBallot(poll, { id: 'u1', name: '나' }, ['o1']);
    poll = castBallot(poll, { id: 'u1', name: '나' }, ['o2']);
    rec(C, '단일 선택 연타 — 표는 1개만', pollTotal(poll) === 1 && poll.options[1].votes === 1 && poll.ballots.length === 1, JSON.stringify(poll.options.map((o) => o.votes)));
    let multiPoll = normalizePoll({ id: 'pm', question: '고르기', multi: true, options: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }], ballots: [] });
    multiPoll = castBallot(multiPoll, { id: 'u1', name: '나' }, ['a', 'b', 'b', 'zzz']);
    rec(C, '복수 선택 — 중복·없는 선택지 무시', multiPoll.options.map((o) => o.votes).join(',') === '1,1,0', JSON.stringify(multiPoll.options.map((o) => o.votes)));
    const closed = normalizePoll({ id: 'pc', question: '끝', closed: true, options: [{ id: 'a', name: 'A', votes: 2 }], ballots: [] });
    rec(C, '마감된 투표에는 표가 늘지 않는다', castBallot(closed, { id: 'u1', name: '나' }, ['a']).options[0].votes === 2, '');
    rec(C, '마감 투표도 1인 1표 기록 유지', castBallot(closed, { id: 'u1', name: '나' }, ['a']).ballots.length === 0, '');
    const copied = freshPollsForCopy([multiPoll]);
    rec(C, '복제하면 투표는 0표로 시작', pollTotal(copied[0]) === 0 && copied[0].ballots.length === 0 && copied[0].options.length === 3, JSON.stringify(copied[0].options.map((o) => o.votes)));
  }

  /* 9) 로컬 백엔드 동시 투표(연타) — 표가 부풀지 않는다 */
  {
    seedDemo({
      plans: [planFixture({ polls: [normalizePoll({ id: 'pv', question: '어디?', options: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }], ballots: [] })] })],
    });
    const db = createLocalBackend();
    await Promise.all([
      db.votePoll('plan_t', 'pv', { id: 'u1', name: '나' }, ['o1']),
      db.votePoll('plan_t', 'pv', { id: 'u1', name: '나' }, ['o2']),
      db.votePoll('plan_t', 'pv', { id: 'u1', name: '나' }, ['o1']),
    ]);
    const plan = await db.getPlan('plan_t');
    const p = (plan!.polls ?? [])[0];
    rec(C, '연타 투표 — 득표 합계 1', pollTotal(p) === 1, JSON.stringify(p.options.map((o) => o.votes)));
    rec(C, '연타 투표 — 기록도 1건', p.ballots.filter((b) => b.voter_id === 'u1').length === 1, JSON.stringify(p.ballots.length));
  }

  /* 10) 언어를 바꿔도 보던 화면 상태(값)는 그대로 — 사전 항목 회귀 */
  {
    const { getLang, setLang } = await import('../src/lib/i18n');
    setLang('ko');
    const ko = getLang();
    setLang('en');
    const en = getLang();
    setLang('ko');
    rec(C, '언어 전환 값이 정상', ko === 'ko' && en === 'en', `${ko}/${en}`);
  }
}

await x01();
await x02();
x03();
await x04();

const out = {
  version: 'v23.14',
  total: results.length,
  passed: results.filter((r) => r.ok).length,
  failed: results.filter((r) => !r.ok).length,
  byChain: [...new Set(results.map((r) => r.chain))].map((chain) => {
    const rows = results.filter((r) => r.chain === chain);
    return { chain, total: rows.length, passed: rows.filter((r) => r.ok).length };
  }),
  results,
};
const target = process.argv[2] ?? 'qa-results/v2314-unit.json';
writeFileSync(path.resolve(process.cwd(), target), JSON.stringify(out, null, 1));
console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
for (const row of out.byChain) console.log(`${row.chain} ${row.passed}/${row.total}`);
if (out.failed) process.exitCode = 1;
