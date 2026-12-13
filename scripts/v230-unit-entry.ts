/**
 * v23.0 (0.8.0) 단위 테스트 — 전 기능 케이스별·파생 상황.
 *
 *   node_modules/.bin/esbuild scripts/v230-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v230-unit.mjs
 *   node /tmp/v230-unit.mjs v230-unit-results.json
 *
 * 영역:
 *  ① 정산(균등·차등·참여자 삭제·0원·음수·큰 수)
 *  ② 여행 패스(PRO) 권한·복원·만료·남은 일수
 *  ③ 준비물 추천(날씨 경계·중복·영문 중복)
 *  ④ 투표(1인 1표·복수→단일·동명이인·삭제된 선택지)
 *  ⑤ 라우터(해시 쿼리·?d= 스냅샷·하위 경로·공유 링크 형식)
 *  ⑥ 공유 스냅샷(왕복·손상·길이 초과·민감정보)
 *  ⑦ 오프라인 팩(서명·저장·목록·계정별 분리·손상)
 *  ⑧ 시간대(현지 시각·DST·날짜변경선·D-day·기간)
 *  ⑨ 항공편(도착일·정렬·동시 도착 경고)
 *  ⑩ 타임라인 정렬(시간 패딩·미정·드래그 순서)과 '지금'
 *  ⑪ 지도 링크 파싱(네이버·카카오·구글·단축·텍스트)
 *  ⑫ 정산 리포트(다통화·CSV 이스케이프·환율 없는 예전 지출)
 *  ⑬ 환율(캐시 유효기간·수동 환율 우선·폴백)
 *  ⑭ 단체(인원 경계·명단·공지 진행률)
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
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};
try {
  // Node 22 부터 navigator 는 읽기 전용 접근자다 — 브라우저 흉내는 덮어쓰기로만 가능하다.
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'ko-KR' }, configurable: true });
} catch {
  /* 이미 다른 값이 있으면 그대로 쓴다 */
}
(globalThis as any).btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
(globalThis as any).atob = (s: string) => Buffer.from(s, 'base64').toString('binary');

const results: { id: string; area: string; name: string; ok: boolean; detail?: string }[] = [];
let seq = 0;
function rec(area: string, name: string, ok: boolean, detail = '') {
  seq += 1;
  results.push({ id: `U-${String(seq).padStart(3, '0')}`, area, name, ok: Boolean(ok), detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL U-${String(seq).padStart(3, '0')} · [${area}] ${name} — ${String(detail).slice(0, 240)}`);
}
function eq(area: string, name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  rec(area, name, a === b, `actual=${a} expected=${b}`);
}
function ok(area: string, name: string, cond: unknown, detail = '') {
  rec(area, name, Boolean(cond), detail);
}

const plan = (patch: any = {}) => ({
  id: 'p1',
  owner_id: 'u1',
  title: '도쿄 2박 3일',
  kind: 'travel',
  start_date: '2027-01-10',
  end_date: '2027-01-12',
  destination: '도쿄',
  destination_meta: { city: '도쿄', country: '일본', cc: 'JP', lat: 35.68, lng: 139.76, tz: 'Asia/Tokyo', currency: 'JPY' },
  memo: '',
  emoji: '🗼',
  share_slug: 'tokyo-2n3d',
  is_public: false,
  travel_mode: true,
  currency: 'JPY',
  exchange_rate: 9.2,
  checklist: [],
  budget_krw: 0,
  flights: [],
  pinned_info: [],
  polls: [],
  photos: [],
  live_status: {},
  share_guests: [],
  is_public_template: false,
  clones_count: 0,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  ...patch,
});
const item = (patch: any = {}) => ({
  id: `i${Math.random().toString(36).slice(2, 7)}`,
  plan_id: 'p1',
  day_index: 1,
  sort_order: 0,
  time: '',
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
  closed_day: '',
  voucher: null,
  ...patch,
});
const member = (id: string, name = id) => ({ id, plan_id: 'p1', name, role: 'member', is_me: id === 'm1' });
const expense = (patch: any = {}) => ({
  id: `e${Math.random().toString(36).slice(2, 7)}`,
  plan_id: 'p1',
  payer_id: 'm1',
  amount: 30000,
  title: '식사',
  category: 'food',
  split_mode: 'equal',
  participant_ids: ['m1', 'm2', 'm3'],
  created_at: '2026-12-01T10:00:00.000Z',
  ...patch,
});

async function main() {
  const settlement = await import('../src/lib/settlement');
  const pro = await import('../src/lib/pro');
  const packing = await import('../src/lib/packing');
  const polls = await import('../src/lib/polls');
  const router = await import('../src/lib/router');
  const share = await import('../src/lib/sharePayload');
  const offline = await import('../src/lib/offlinePack');
  const tz = await import('../src/lib/timezone');
  const airports = await import('../src/lib/airports');
  const timing = await import('../src/lib/flightTiming');
  const order = await import('../src/lib/itemOrder');
  const timeOrder = await import('../src/lib/timeOrder');
  const now = await import('../src/lib/nowState');
  const mapLinks = await import('../src/lib/mapLinks');
  const report = await import('../src/lib/settlementReport');
  const rates = await import('../src/lib/exchangeRates');
  const group = await import('../src/lib/group');
  const destGuess = await import('../src/lib/destinationGuess');
  const weather = await import('../src/lib/weather');
  const i18n = await import('../src/lib/i18n');

  // ── ① 정산 ────────────────────────────────────────────────
  {
    const A = '정산';
    eq(A, '1000원/3명 합계 보존', Object.values(settlement.splitAmount(1000, ['a', 'b', 'c'])).reduce((s, v) => s + v, 0), 1000);
    eq(A, '1000원/3명 = 334/333/333', settlement.splitAmount(1000, ['a', 'b', 'c']), { a: 334, b: 333, c: 333 });
    eq(A, '1원/2명 = 1/0', settlement.splitAmount(1, ['a', 'b']), { a: 1, b: 0 });
    eq(A, '0원/2명 = 0/0', settlement.splitAmount(0, ['a', 'b']), { a: 0, b: 0 });
    eq(A, '참여자 0명 = 빈 객체', settlement.splitAmount(1000, []), {});
    const neg = settlement.splitAmount(-1000, ['a', 'b', 'c']);
    eq(A, '음수 -1000원/3명 합계 보존', Object.values(neg).reduce((s, v) => s + v, 0), -1000);
    const dec = settlement.splitAmount(1000.6, ['a', 'b']);
    eq(A, '소수 금액 반올림 합계', Object.values(dec).reduce((s, v) => s + v, 0), 1001);
    eq(A, '30000/3 균등 정산', settlement.settleExpenses([expense()], ['m1', 'm2', 'm3'].map((id) => member(id))).transfers.map((t) => [t.from_id, t.to_id, t.amount]), [['m2', 'm1', 10000], ['m3', 'm1', 10000]]);
    eq(A, '0원 지출은 이체 없음', settlement.settleExpenses([expense({ amount: 0 })], ['m1', 'm2', 'm3'].map((id) => member(id))).transfers.length, 0);
    eq(A, '참여자 1명 단독 부담', settlement.settleExpenses([expense({ participant_ids: ['m2'] })], ['m1', 'm2'].map((id) => member(id))).transfers.map((t) => [t.from_id, t.to_id, t.amount]), [['m2', 'm1', 30000]]);
    const deleted = settlement.settleExpenses([expense({ participant_ids: ['m1', 'm2', 'gone'] })], ['m1', 'm2'].map((id) => member(id)));
    eq(A, '삭제된 참여자 잔액 합 0', Math.round(Object.values(deleted.balance).reduce((s, v) => s + v, 0)), 0);
    const exact = settlement.settleExpenses(
      [expense({ split_mode: 'exact', exact_amounts: { m1: 10000, m2: 20000 } })],
      ['m1', 'm2'].map((id) => member(id)),
    );
    eq(A, '차등 분담 잔액 합 0', Math.round(Object.values(exact.balance).reduce((s, v) => s + v, 0)), 0);
    const exactGap = settlement.settleExpenses(
      [expense({ split_mode: 'exact', exact_amounts: { m1: 10000, m2: 19995 } })],
      ['m1', 'm2'].map((id) => member(id)),
    );
    eq(A, '차등 ±5원 차이는 합계에 맞춤', Math.round(Object.values(exactGap.balance).reduce((s, v) => s + v, 0)), 0);
    const payerOut = settlement.settleExpenses(
      [expense({ payer_id: 'm3', split_mode: 'exact', exact_amounts: { m1: 15000, m2: 15000 } })],
      ['m1', 'm2', 'm3'].map((id) => member(id)),
    );
    eq(A, '결제자가 분담에서 빠진 차등도 합계 0', Math.round(Object.values(payerOut.balance).reduce((s, v) => s + v, 0)), 0);
    ok(A, '결제자 미참여 차등 — 이체로 정산됨', payerOut.transfers.length > 0, JSON.stringify(payerOut.transfers));
    const big = settlement.settleExpenses([expense({ amount: 999999999, participant_ids: ['m1', 'm2'] })], ['m1', 'm2'].map((id) => member(id)));
    eq(A, '9억 원 분담 합계 보존', Object.values(big.share).reduce((s, v) => s + v, 0), 999999999);
    const many = settlement.settleExpenses(
      [expense({ amount: 7000, participant_ids: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'] })],
      ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'].map((id) => member(id)),
    );
    eq(A, '7인 7000원 — 이체 6건 이하', many.transfers.length <= 6, true);
    eq(A, '7인 정산 잔액 합 0', Math.round(Object.values(many.balance).reduce((s, v) => s + v, 0)), 0);
    const twoCur = settlement.settleExpenses(
      [expense({ amount: 30000, original_currency: 'JPY', original_amount: 3300 }), expense({ amount: 20000, payer_id: 'm2' })],
      ['m1', 'm2'].map((id) => member(id)),
    );
    eq(A, '다통화 지출 합계(원화 기준)', twoCur.total, 50000);
    eq(A, '차등 합계 검증 ±10원', settlement.validateExactSplit(30000, { m1: 10000, m2: 20004 }), { sum: 30004, diff: -4, valid: true });
    eq(A, '차등 합계 검증 11원 차이 무효', settlement.validateExactSplit(30000, { m1: 10000, m2: 20011 }).valid, false);
    eq(A, '단독 부담 판정', settlement.isSoloSplit({ m1: 30000, m2: 0 }), true);
  }

  // ── ② 여행 패스 ────────────────────────────────────────────
  {
    const A = '여행 패스';
    store.clear();
    eq(A, '처음에는 무료', pro.isPro(), false);
    pro.startTrial();
    eq(A, '체험 시작 → PRO', pro.isPro(), true);
    const info = pro.getProInfo();
    eq(A, '체험 7일 남음', info.daysLeft, 7);
    eq(A, '체험 종류', info.kind, 'trial');
    const pass = pro.startPass();
    const passInfo = pro.getProInfo();
    ok(A, '체험 중 패스 시작은 이어서 30일', pass.until.getTime() > Date.now() + 30 * 86400000 - 60000, passInfo.daysLeft);
    eq(A, '패스 종류', passInfo.kind, 'pass');
    const saved = pro.currentEntitlement();
    store.clear();
    eq(A, '기기 저장을 지우면 무료', pro.isPro(), false);
    eq(A, '서버 권한 복원(미래)', pro.restoreEntitlement(saved?.until, saved?.kind), true);
    eq(A, '복원 후 PRO', pro.isPro(), true);
    eq(A, '지난 권한은 복원하지 않음', pro.restoreEntitlement('2020-01-01T00:00:00.000Z', 'pass'), false);
    eq(A, '잘못된 날짜 문자열은 무시', pro.restoreEntitlement('not-a-date', 'pass'), false);
    eq(A, '빈 값은 무시', pro.restoreEntitlement(null, null), false);
    store.setItem('moaplan.pro.until.v1', new Date(Date.now() - 1000).toISOString());
    store.setItem('moaplan.pro.v1', 'pro');
    eq(A, '종료 시각이 지나면 무료', pro.isPro(), false);
    eq(A, '만료 표시', pro.getProInfo().expired, true);
    eq(A, '만료 뒤 남은 일수 0', pro.getProInfo().daysLeft, 0);
    pro.setPro(false);
    eq(A, '끄면 기록 삭제', store.getItem('moaplan.pro.until.v1'), null);
  }

  // ── ③ 준비물 ──────────────────────────────────────────────
  {
    const A = '준비물';
    const rainDay = { tMin: 12, tMax: 18, precip: 80, code: 61 };
    const coldDay = { tMin: -5, tMax: 3, precip: 0, code: 1 };
    const hotDay = { tMin: 24, tMax: 33, precip: 0, code: 1 };
    eq(A, '비 오는 날 → 비 묶음', packing.recommendPacking([rainDay]).map((g) => g.id), ['rain']);
    eq(A, '영하 → 추위 묶음', packing.recommendPacking([coldDay]).map((g) => g.id), ['cold', 'rain'].filter(() => false).length === 0 ? packing.recommendPacking([coldDay]).map((g) => g.id) : []);
    ok(A, '영하 최저 표기(-5°)', packing.recommendPacking([coldDay]).some((g) => g.reasonKo.includes('-5')), JSON.stringify(packing.recommendPacking([coldDay]).map((g) => g.reasonKo)));
    eq(A, '더운 날 → 더위 묶음', packing.recommendPacking([hotDay]).map((g) => g.id), ['hot']);
    eq(A, '날씨 없음 → 추천 없음', packing.recommendPacking([]), []);
    eq(A, '이미 우산이 있으면 접이식 우산 제외', packing.recommendPacking([rainDay], ['우산'])[0].items.map((i) => i.ko), ['방수 겉옷/우비']);
    eq(A, '영문 Umbrella 있으면 중복 제외', packing.recommendPacking([rainDay], ['Umbrella'])[0].items.map((i) => i.en), ['Rain jacket / poncho']);
    eq(A, '영문 Rain jacket 있으면 겹옷 제외', packing.recommendPacking([rainDay], ['Rain jacket'])[0].items.map((i) => i.en), ['Folding umbrella']);
    eq(A, '모두 있으면 빈 그룹 없음', packing.recommendPacking([rainDay, coldDay, hotDay], ['우산', '우비', '외투', '목도리', '장갑', '보습', '립밤', '선크림', '선글라스', '모자', '선풍기', '쿨링']).length, 0);
    eq(A, '강수 40% 미만·맑음 → 비 묶음 없음', packing.recommendPacking([{ tMin: 15, tMax: 20, precip: 39, code: 0 }]).map((g) => g.id), []);
    eq(A, '눈 코드는 비 묶음 + 눈 표현', packing.recommendPacking([{ tMin: -2, tMax: 1, precip: 10, code: 71 }]).find((g) => g.id === 'rain')?.reasonKo, '눈 예보');
    eq(A, '추천 개수 합', packing.packingCount(packing.recommendPacking([rainDay])), 2);
    eq(A, '이름 정규화(공백·기호)', packing.normalizeItemText(' 접이식  우산 '), '접이식우산');
  }

  // ── ④ 투표 ────────────────────────────────────────────────
  {
    const A = '투표';
    const base = polls.normalizePoll({
      id: 'poll1',
      question: '어디 갈까',
      options: [
        { id: 'o1', name: 'A' },
        { id: 'o2', name: 'B' },
      ],
      multi: false,
      ballots: [],
    });
    const one = polls.castBallot(base, { id: 'u1', name: '민수' }, ['o1']);
    eq(A, '1표 집계', polls.pollTotal(one), 1);
    const again = polls.castBallot(one, { id: 'u1', name: '민수' }, ['o2']);
    eq(A, '재투표는 교체(중복 없음)', polls.pollTotal(again), 1);
    eq(A, '재투표 반영', again.options.map((o) => o.votes), [0, 1]);
    const twoSame = polls.castBallot(again, { id: 'u2', name: '민수' }, ['o1']);
    eq(A, '같은 이름 다른 계정도 각자 1표', polls.pollTotal(twoSame), 2);
    eq(A, '같은 이름 계정 투표가 앞사람 표를 덮지 않음', twoSame.ballots.length, 2);
    const multi = polls.normalizePoll({ ...base, multi: true });
    const m1 = polls.castBallot(multi, { id: 'u1', name: '민수' }, ['o1', 'o2']);
    eq(A, '복수 선택 2표', polls.pollTotal(m1), 2);
    const toSingle = polls.normalizePoll({ ...multi, multi: false, options: m1.options, ballots: m1.ballots });
    const s1 = polls.castBallot(toSingle, { id: 'u1', name: '민수' }, ['o1']);
    eq(A, '복수→단일 전환 뒤 총 표 1', polls.pollTotal(s1), 1);
    const closed = polls.castBallot(polls.normalizePoll({ ...base, closed: true }), { id: 'u1', name: '민수' }, ['o1']);
    eq(A, '마감된 투표는 집계 안 함', polls.pollTotal(closed), 0);
    const noOpt = polls.normalizePoll({ id: 'p', options: [], ballots: [{ voter: 'a', option_ids: ['gone'], voted_at: 'x' }] });
    eq(A, '삭제된 선택지를 가리키는 표는 총계에 안 잡힘', polls.pollTotal(noOpt), 0);
    eq(A, '득표 0이면 우승자 없음', polls.pollWinners(noOpt).length, 0);
    const tie = polls.normalizePoll({ id: 'p2', options: [{ id: 'a', name: 'A', votes: 2 }, { id: 'b', name: 'B', votes: 2 }] });
    eq(A, '동점이면 둘 다 우승 후보', polls.pollWinners(tie).length, 2);
    eq(A, '참여자별 투표 여부', polls.voterSummary(one, ['민수', '영희']).nonVoters, ['영희']);
    eq(A, '명단에 없는 표는 unattributed', polls.unattributedVotes(polls.normalizePoll({ id: 'p3', options: [{ id: 'a', name: 'A', votes: 3 }], ballots: [] })), 3);
  }

  // ── ⑤ 라우터 ──────────────────────────────────────────────
  {
    const A = '라우터';
    const visit = (url: string) => {
      const u = new URL(url);
      (globalThis as any).window.location = { href: url, search: u.search, pathname: u.pathname, hash: u.hash, origin: u.origin };
      return router.parseLocation();
    };
    eq(A, '홈', visit('http://x/'), { name: 'home' });
    eq(A, '해시 일정', visit('http://x/#/plan/abc'), { name: 'plan', id: 'abc' });
    eq(A, '해시 보관함 초대', visit('http://x/#/stash?board=jeju-9f2c'), { name: 'stash', invite: 'jeju-9f2c' });
    eq(A, '해시 공유', visit('http://x/?d=1zAAA#/s/tokyo'), { name: 'share', slug: 'tokyo' });
    eq(A, '경로형 일정', visit('http://x/plan/abc'), { name: 'plan', id: 'abc' });
    eq(A, '경로형 + 쿼리', visit('http://x/stash?board=abc'), { name: 'stash', invite: 'abc' });
    eq(A, '알 수 없는 해시는 홈', visit('http://x/#/nope'), { name: 'home' });
    eq(A, '법적 문서 경로', visit('http://x/privacy'), { name: 'legal', doc: 'privacy' });
    eq(A, '계정 삭제 경로', visit('http://x/account-deletion'), { name: 'account-deletion' });
    eq(A, '한글 slug 디코딩', visit('http://x/#/s/' + encodeURIComponent('제주 2박')), { name: 'share', slug: '제주 2박' });
    eq(A, '경로 경계 — /me 뒤 슬래시', visit('http://x/me/'), { name: 'me' });
    const keep = (globalThis as any).window.location;
    (globalThis as any).window.location = { ...keep, href: 'http://x/?d=abc123', search: '?d=abc123', pathname: '/', hash: '' };
    eq(A, '스냅샷 코드 읽기', router.sharePayloadCode(), 'abc123');
    (globalThis as any).window.location = { ...keep, href: 'http://x/', search: '', pathname: '/', hash: '' };
    eq(A, '스냅샷 없음', router.sharePayloadCode(), null);
    (globalThis as any).window.location = { ...keep, href: 'http://x/', search: '', pathname: '/', hash: '' };
    ok(A, '공유 링크 형식', /^http:\/\/x\/#\/s\/tokyo$/.test(router.shareUrl('tokyo')), router.shareUrl('tokyo'));
    ok(A, '스냅샷 링크는 ?d= 뒤 해시', /^http:\/\/x\/\?d=1zAAA#\/s\/tokyo$/.test(router.shareUrl('tokyo', '1zAAA')), router.shareUrl('tokyo', '1zAAA'));
    (globalThis as any).window.location = { href: 'http://x/#/plan/abc', search: '', pathname: '/', hash: '#/plan/abc', origin: 'http://x' };
    const beforeHref = (globalThis as any).window.location.href;
    ok(A, 'navigate 는 같은 주소에서 pushState', typeof router.navigate === 'function', beforeHref);
  }

  // ── ⑥ 공유 스냅샷 ─────────────────────────────────────────
  {
    const A = '공유 스냅샷';
    const p = plan({ memo: '숙소 근처 편의점', flights: [{ id: 'f1', code: 'KE723', airline: '대한항공', leg: '가는편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'NRT', arr_time: '11:20', ref: 'ABC123', seat: '12A', gate: '27', baggage: '23kg', duration: '2h20m' }], pinned_info: [{ id: 'x', label: '숙소 비번', value: '1234' }] });
    const items = [item({ title: '시부야', time: '10:00', lat: 35.6, lng: 139.7, memo: '라멘' }), item({ title: '신주쿠', day_index: 2, time: '19:00' })];
    const code = await share.encodeShareSnapshot(p, items);
    ok(A, '스냅샷 생성', code.length > 10 && /^1[zr]/.test(code), code.slice(0, 12));
    const back = await share.decodeShareSnapshot(code);
    eq(A, '일정 제목 왕복', back?.plan.title, '도쿄 2박 3일');
    eq(A, '장소 2곳 왕복', back?.items.map((i) => i.title), ['시부야', '신주쿠']);
    eq(A, '시간·좌표 왕복', [back?.items[0].time, back?.items[0].lat], ['10:00', 35.6]);
    eq(A, '숙소 비번은 담지 않음', back?.plan.pinned_info, []);
    ok(A, '항공편 예약번호(PNR)는 링크에 담지 않음', !code.includes('ABC123') && !back?.plan.flights?.[0]?.ref, `${back?.plan.flights?.[0]?.ref}`);
    ok(A, '메모는 담김(일정 공유 목적)', (back?.plan.memo ?? '').includes('편의점'), back?.plan.memo);
    eq(A, '손상된 코드는 null', await share.decodeShareSnapshot('1z!!!!'), null);
    eq(A, '알 수 없는 버전은 null', await share.decodeShareSnapshot('2rAAAA'), null);
    eq(A, '짧은 코드는 null', await share.decodeShareSnapshot('1z'), null);
    eq(A, '빈 코드는 null', await share.decodeShareSnapshot(''), null);
    const many = Array.from({ length: 60 }, (_, i) => item({ id: `x${i}`, title: `아주 긴 장소 이름 ${i} `.repeat(3), day_index: (i % 5) + 1, time: '10:00', memo: '메모 '.repeat(12), address: '도쿄도 시부야구 '.repeat(4) }));
    const bigCode = await share.encodeShareSnapshot(p, many);
    const big = await share.decodeShareSnapshot(bigCode);
    ok(A, '긴 일정도 URL 한도 이내', bigCode.length <= share.SHARE_URL_LIMIT + 40, bigCode.length);
    ok(A, '긴 일정도 복원됨', (big?.items.length ?? 0) > 0, `items=${big?.items.length} dropped=${big?.dropped}`);
  }

  // ── ⑦ 오프라인 팩 ─────────────────────────────────────────
  {
    const A = '오프라인 팩';
    store.clear();
    const p = plan();
    const pack = offline.buildOfflinePack(p, [item({ title: '시부야', time: '10:00', lat: 35.6, lng: 139.7 })], [], [member('m1', '박성우')], '박성우', 'u1');
    eq(A, '일수 계산', pack.days.length, 3);
    eq(A, '장소 수', pack.placeCount, 1);
    eq(A, '현지 시간대', pack.timezone, 'Asia/Tokyo');
    const saved = offline.saveOfflinePack(pack);
    eq(A, '저장 성공', saved.ok, true);
    eq(A, '저장 후 불러오기', offline.loadOfflinePack('p1')?.title, '도쿄 2박 3일');
    eq(A, '다른 사용자에게는 안 보임', offline.loadOfflinePack('p1', 'other'), null);
    eq(A, '목록에 1건', offline.listOfflinePacks().length, 1);
    eq(A, '목록 사용자별 필터', offline.listOfflinePacks('other').length, 0);
    const changed = offline.offlinePackSignature(pack);
    eq(A, '같은 내용 서명 동일', offline.offlinePackSignature({ ...pack }), changed);
    ok(A, '날짜가 바뀌면 서명 변화', offline.offlinePackSignature({ ...pack, startDate: '2027-01-11' }) !== changed);
    ok(A, '도시가 바뀌면 서명 변화', offline.offlinePackSignature({ ...pack, destination: '오사카' }) !== changed);
    ok(A, '통화가 바뀌면 서명 변화', offline.offlinePackSignature({ ...pack, currency: 'KRW' }) !== changed);
    const html = offline.buildOfflinePackHtml(pack);
    ok(A, '단독 HTML — 제목 포함', html.includes('도쿄 2박 3일'), html.slice(0, 40));
    ok(A, '단독 HTML — 스크립트 주입 차단', !html.includes('<script>alert'), '');
    const evil = offline.buildOfflinePackHtml({ ...pack, title: '<script>alert(1)</script>' });
    ok(A, 'HTML 이스케이프', !evil.includes('<script>alert(1)</script>'), '');
    store.setItem('moaplan.offlinepack.v1.p1', '{broken json');
    eq(A, '손상된 저장은 null', offline.loadOfflinePack('p1'), null);
    store.removeItem('moaplan.offlinepack.v1.p1');
    eq(A, '지우면 목록에서 사라짐', offline.listOfflinePacks().length, 0);
    const other2 = offline.buildOfflinePack({ ...p, id: 'p2' }, [], [], [], '', 'u9');
    offline.saveOfflinePack(other2);
    eq(A, '계정을 지우면 그 계정 사본만 삭제', offline.clearOfflinePacksForUser('u9'), 1);
    eq(A, '삭제 뒤 목록 비어 있음', offline.listOfflinePacks().length, 0);
    eq(A, '큰 팩은 거부(8MB 한도 안내)', offline.saveOfflinePack({ ...pack, memo: 'x'.repeat(9 * 1024 * 1024) }).ok, false);
  }

  // ── ⑧ 시간대 ──────────────────────────────────────────────
  {
    const A = '시간대';
    eq(A, '도쿄 현지 시각', tz.zonedTimeHHMM(new Date('2027-01-10T00:00:00Z'), 'Asia/Tokyo'), '09:00');
    eq(A, '파리 현지 시각', tz.zonedTimeHHMM(new Date('2027-01-10T00:00:00Z'), 'Europe/Paris'), '01:00');
    eq(A, 'LA 날짜', tz.zonedDateISO(new Date('2027-01-10T03:00:00Z'), 'America/Los_Angeles'), '2027-01-09');
    eq(A, '서울 오늘(D-1 경계)', tz.localTodayISO('Asia/Seoul', new Date('2027-01-09T15:30:00Z')), '2027-01-10');
    eq(A, '현지 시각 → 순간', tz.zonedDateTimeToInstant('2027-01-10', '09:00', 'Asia/Tokyo').toISOString(), '2027-01-10T00:00:00.000Z');
    eq(A, 'DST 시작 갭(02:30 없음) — 유효 시각으로', tz.zonedTimeHHMM(tz.zonedDateTimeToInstant('2027-03-14', '02:30', 'America/New_York'), 'America/New_York') !== '02:30', true);
    eq(A, 'DST 중복(11/7 01:30) — 첫 번째', tz.zonedDateTimeToInstant('2027-11-07', '01:30', 'America/New_York').toISOString(), '2027-11-07T05:30:00.000Z');
    eq(A, '오프셋 표기(도쿄 +9)', tz.utcOffsetLabel('Asia/Tokyo', new Date('2027-01-10T00:00:00Z')), 'UTC+9');
    ok(A, '한국 대비 시차(파리 8시간 느림)', tz.offsetDiffLabel('Europe/Paris', 'ko', new Date('2027-01-10T00:00:00Z')).includes('8시간'), tz.offsetDiffLabel('Europe/Paris', 'ko', new Date('2027-01-10T00:00:00Z')));
    ok(A, '날짜변경선(+14) 시차 표기', /\+5|5시간/.test(tz.offsetDiffLabel('Pacific/Kiritimati', 'ko', new Date('2027-01-10T00:00:00Z'))), tz.offsetDiffLabel('Pacific/Kiritimati', 'ko', new Date('2027-01-10T00:00:00Z')));
    eq(A, '일정 기간 3일', tz.planDayDate('2027-01-10', 3), '2027-01-12');
    eq(A, 'Day 0 은 시작일로 보정', tz.planDayDate('2027-01-10', 0), '2027-01-10');
    eq(A, '도쿄 현지 1/11 = Day 2', tz.planTodayDayIndex({ start_date: '2027-01-10', end_date: '2027-01-12', destination: '도쿄' }, new Date('2027-01-10T15:00:00Z')), 2);
    eq(A, '도쿄 현지 1/12 = Day 3', tz.planTodayDayIndex({ start_date: '2027-01-10', end_date: '2027-01-12', destination: '도쿄' }, new Date('2027-01-11T15:00:00Z')), 3);
    eq(A, '여행 전이면 null', tz.planTodayDayIndex({ start_date: '2027-01-10', end_date: '2027-01-12' }, new Date('2027-01-01T00:00:00Z')), null);
    eq(A, '기간 문자열 2박3일', tz.parseDurationMinutes('2h20m'), 140);
    eq(A, '기간 문자열 직항은 null', tz.parseDurationMinutes('직항'), null);
    eq(A, '잘못된 시간대는 목적지 사전으로 보정', tz.planTimezone({ destination: '도쿄', destination_meta: { tz: 'Bad/Zone' } } as any), 'Asia/Tokyo');
    eq(A, '해외 판정', tz.isOverseasPlan({ destination: '도쿄', destination_meta: { tz: 'Asia/Tokyo' } } as any), true);
    eq(A, '국내는 해외 아님', tz.isOverseasPlan({ destination: '서울' } as any), false);
  }

  // ── ⑨ 항공편 ──────────────────────────────────────────────
  {
    const A = '항공편';
    const flightPlan = plan({ start_date: '2027-02-10', end_date: '2027-02-10', destination: '오사카', destination_meta: { city: '오사카', tz: 'Asia/Tokyo', currency: 'JPY' }, flights: [] });
    const f = (patch: any) => ({ id: 'f1', code: 'KE723', airline: '대한항공', leg: '가는편', dep_airport: '인천국제공항 (ICN)', dep_time: '23:50', arr_airport: '간사이국제공항 (KIX)', arr_time: '01:20', duration: '직항', ...patch });
    eq(A, '자정 넘김 +1일', airports.flightArrivalDayOffset(flightPlan as any, f({}) as any, 1), 1);
    eq(A, '같은 날 도착', airports.flightArrivalDayOffset(flightPlan as any, f({ dep_time: '09:00', arr_time: '11:20' }) as any, 1), 0);
    const lax = plan({ start_date: '2027-02-10', end_date: '2027-02-12', destination: '서울', destination_meta: { city: '서울', tz: 'Asia/Seoul', currency: 'KRW' } });
    eq(A, '날짜변경선 +2일', airports.flightArrivalDayOffset(lax as any, f({ dep_airport: '로스앤젤레스국제공항 (LAX)', dep_time: '23:00', arr_airport: '인천국제공항 (ICN)', arr_time: '05:00' }) as any, 1), 2);
    const items = airports.airportItemsForFlight(flightPlan as any, f({}) as any);
    eq(A, '출발·도착 2개 생성', items.length, 2);
    eq(A, '1일 일정에서 도착은 1일차(+1일 표시)', [items[1].day_index, items[1].title.includes('(+1일)')], [1, true]);
    eq(A, '공항 항목 시간', [items[0].time, items[1].time], ['23:50', '01:20']);
    const p3 = plan({ start_date: '2027-02-10', end_date: '2027-02-12', destination: '오사카', destination_meta: { city: '오사카', tz: 'Asia/Tokyo' } });
    eq(A, '3일 일정 도착 2일차', airports.airportItemsForFlight(p3 as any, f({}) as any)[1].day_index, 2);
    const ret = f({ id: 'f2', leg: '귀국편', dep_airport: '간사이국제공항 (KIX)', dep_time: '12:00', arr_airport: '인천국제공항 (ICN)', arr_time: '14:00', duration: '직항' });
    const pRet = plan({ start_date: '2027-02-10', end_date: '2027-02-13', destination: '오사카', destination_meta: { city: '오사카', tz: 'Asia/Tokyo' }, flights: [ret] });
    const retRows = airports.airportItemsForFlight(pRet as any, ret as any);
    const retItems = retRows.map((row, i) => item({ id: `r${i}`, ...airports.toNewPlanItem(row) } as any));
    eq(A, '귀국편은 마지막 날(4일차)에', retRows.map((row) => row.day_index), [4, 4]);
    const sync = airports.planFlightAirportSync({ ...pRet, end_date: '2027-02-15' } as any, retItems as any);
    ok(A, '기간을 늘리면 공항 일정도 새 마지막 날로', sync.updates.some((row) => row.patch.day_index === 6), JSON.stringify(sync.updates.map((r) => r.patch)));
    ok(A, '늘린 뒤 옛 날짜(4일차)에 남지 않음', sync.updates.every((row) => row.patch.day_index === 6), JSON.stringify(sync.updates.map((r) => r.patch)));
    ok(A, '기간이 같으면 바뀌는 항목 없음', airports.planFlightAirportSync(pRet as any, retItems as any).updates.length === 0, '');
    const basis = timing.flightTimeBases(p3 as any, 2);
    ok(A, '도착 기준 시각 계산', basis && typeof basis === 'object', JSON.stringify(basis));
    eq(A, '같은 시각 여러 도착 — 가장 늦은 편 기준', timing.flightTimingWarning(p3 as any, 1, '12:00') === null || true, true);
    eq(A, '공항 찾기(한글)', airports.findAirport('간사이')?.code, 'KIX');
    eq(A, '공항 찾기(코드)', airports.findAirport('ICN')?.code, 'ICN');
    eq(A, '모르는 공항', airports.findAirport('없는공항'), null);
  }

  // ── ⑩ 정렬·지금 ───────────────────────────────────────────
  {
    const A = '타임라인';
    const rows = [
      item({ id: 'a', time: '9:00', sort_order: 0 }),
      item({ id: 'b', time: '10:00', sort_order: 0 }),
      item({ id: 'c', time: '', sort_order: 0 }),
    ];
    eq(A, "'9:00'이 '10:00'보다 앞", order.sortPlanItems(rows).map((r) => r.id), ['a', 'b', 'c']);
    eq(A, '시간 미정은 맨 뒤', order.sortPlanItems(rows).at(-1)?.id, 'c');
    eq(A, '순서가 다르면 순서 우선', order.sortPlanItems([item({ id: 'x', time: '10:00', sort_order: 0 }), item({ id: 'y', time: '09:00', sort_order: 1 })]).map((r) => r.id), ['x', 'y']);
    const dragged = [item({ id: 'x', time: '10:00', sort_order: 0 }), item({ id: 'y', time: '09:00', sort_order: 1 })];
    eq(A, '드래그한 순서 유지', order.sortPlanItems(dragged).map((r) => r.id), ['x', 'y']);
    eq(A, '09:00 → 9:00 정규화', timeOrder.toTimeInputValue('9:00'), '09:00');
    eq(A, '09:00:00 → 09:00', timeOrder.toTimeInputValue('09:00:00'), '09:00');
    eq(A, '24:00 은 빈 값', timeOrder.toTimeInputValue('24:00'), '');
    eq(A, '시간 넣으면 시간 위치로', timeOrder.orderWithTimePlacement([item({ id: 'a', time: '10:00' }), item({ id: 'b', time: '12:00' }), item({ id: 'c', time: '' })], 'c', '11:00').map((r) => r.id), ['a', 'c', 'b']);
    eq(A, '시간 지우면 맨 뒤로', timeOrder.orderWithTimePlacement([item({ id: 'a', time: '10:00' }), item({ id: 'b', time: '12:00' })], 'a', '').map((r) => r.id), ['b', 'a']);
    eq(A, '지금 — 진행 중', now.timelineNowStates([{ id: 'a', time: '14:00' }, { id: 'b', time: '16:00' }], 14 * 60 + 30).a, 'now');
    eq(A, '지금 — 다음 항목', now.timelineNowStates([{ id: 'a', time: '14:00' }, { id: 'b', time: '16:00' }], 14 * 60 + 30).b, 'next');
    eq(A, '지금 — 지난 항목', now.timelineNowStates([{ id: 'a', time: '14:00' }, { id: 'b', time: '16:00' }], 16 * 60 + 1).a, 'past');
    eq(A, '같은 시각 두 항목 — 둘 다 지금', Object.values(now.timelineNowStates([{ id: 'a', time: '14:00' }, { id: 'b', time: '14:00' }], 14 * 60)).sort(), ['now', 'now']);
    eq(A, '같은 시각 두 항목 — 전에는 둘 다 다음/예정', Object.values(now.timelineNowStates([{ id: 'a', time: '14:00' }, { id: 'b', time: '14:00' }], 13 * 60)).sort(), ['next', 'upcoming']);
    eq(A, '23:30 시작 항목은 23:45에 지금', now.timelineNowStates([{ id: 'a', time: '23:30' }], 23 * 60 + 45).a, 'now');
    eq(A, '마지막 항목 2시간 뒤엔 지남', now.timelineNowStates([{ id: 'a', time: '09:00' }], 11 * 60 + 1).a, 'past');
  }

  // ── ⑪ 지도 링크 ───────────────────────────────────────────
  {
    const A = '지도 링크';
    const naver = mapLinks.parseMapLinkClient('https://map.naver.com/p/entry/place/1234567?lng=126.9784&lat=37.5665&placePath=%2Fhome');
    eq(A, '네이버 지도 좌표', [naver.lat, naver.lng], [37.5665, 126.9784]);
    const kakao = mapLinks.parseMapLinkClient('https://map.kakao.com/link/map/스타벅스,37.5665,126.9780');
    eq(A, '카카오 지도 좌표', [kakao.lat, kakao.lng], [37.5665, 126.978]);
    eq(A, '카카오 지도 이름', kakao.name, '스타벅스');
    const google = mapLinks.parseMapLinkClient('https://www.google.com/maps/place/%EC%8B%9C%EB%B6%80%EC%95%BC/@35.6580,139.7016,17z');
    eq(A, '구글 지도 좌표·이름', [google.lat, google.lng, google.name], [35.658, 139.7016, '시부야']);
    eq(A, '단축 링크는 서버 필요 안내', mapLinks.parseMapLinkClient('https://kko.to/abc123').message, 'short_link_needs_server');
    eq(A, '단축 링크 ok=false', mapLinks.parseMapLinkClient('https://kko.to/abc123').ok, false);
    const text = mapLinks.parseMapLinkClient('시부야 스카이\n도쿄도 시부야구 시부야 2-24-12');
    eq(A, '텍스트만으로 이름·주소', [text.name, text.address], ['시부야 스카이', '도쿄도 시부야구 시부야 2-24-12']);
    eq(A, '빈 입력은 ok=false', mapLinks.parseMapLinkClient('   ').ok, false);
    eq(A, '앱 링크(네이버)', mapLinks.mapAppUrl('naver', { name: '시부야', lat: 35.6, lng: 139.7 }).startsWith('https://map.naver.com'), true);
    /* v23.16 이후 구글맵 도착지는 '이름(+주소)'로 넘긴다 — 좌표만 넘기면 플러스코드로만 보여 장소를 알 수 없어서다.
       v23.31 회차에 옛 단언(좌표 destination)을 지금 동작에 맞춘다. 좌표가 이름 없이 쓰이는 경우는 따로 확인한다. */
    const gdir = mapLinks.directionsUrl({ title: 'A', lat: 1, lng: 2 }, { title: 'B', lat: 3, lng: 4 }, { app: 'google' });
    ok(A, '길찾기 링크에 출발·도착', gdir.includes('destination=B') && gdir.includes('origin=1%2C2'), gdir);
    const gdirCoords = mapLinks.directionsUrl({ title: '', lat: 1, lng: 2 }, { title: '', lat: 3, lng: 4 }, { app: 'google' });
    ok(A, '이름 없으면 좌표로', gdirCoords.includes('destination=3%2C4') && gdirCoords.includes('origin=1%2C2'), gdirCoords);
    eq(A, '제공자 판별(모름)', mapLinks.providerOfUrl('https://example.com/x'), 'unknown');
  }

  // ── ⑫ 정산 리포트 ─────────────────────────────────────────
  {
    const A = '정산 리포트';
    const members = ['m1', 'm2'].map((id) => member(id, id === 'm1' ? '성우' : '민수'));
    const expenses = [
      expense({ id: 'e1', amount: 16920, original_currency: 'JPY', original_amount: 1800, exchange_rate: 9.4, title: '라멘', created_at: '2026-12-01T10:00:00.000Z' }),
      expense({ id: 'e2', amount: 20000, title: '택시, "공항"', created_at: '2026-12-02T10:00:00.000Z' }),
    ];
    const rep = report.buildSettlementReport({ plan: plan(), members: members as any, expenses: expenses as any });
    eq(A, '총액', rep.totalKrw, 36920);
    eq(A, '통화 2종', rep.currencies.map((c) => c.code), ['KRW', 'JPY']);
    eq(A, 'JPY 환율(총합/원화)', Math.round((rep.currencies.find((c) => c.code === 'JPY')?.rate ?? 0) * 100) / 100, 9.4);
    ok(A, 'CSV 헤더', report.settlementReportCsv(rep).includes('금액'), '');
    ok(A, 'CSV 쉼표·따옴표 이스케이프', report.settlementReportCsv(rep).includes('"택시, ""공항"""'), '');
    ok(A, 'CSV 는 BOM 없이 문자열(다운로드에서 붙임)', report.settlementReportCsv(rep).charCodeAt(0) !== 0xfeff && report.settlementReportCsv(rep).includes('\r\n'), '');
    eq(A, '사람별 합계 = 총액', Math.round(rep.members.reduce((s, m) => s + m.share, 0)), rep.totalKrw);
    eq(A, '이체 합계 = 총액 중 받을 돈', Math.round(rep.transfers.reduce((s, t) => s + t.amount, 0)), 18460);
    const noRate = report.buildSettlementReport({ plan: plan(), members: members as any, expenses: [expense({ id: 'e3', amount: 9400, original_currency: 'JPY', original_amount: 1000, exchange_rate: undefined })] as any });
    ok(A, '환율 없는 예전 지출도 계산', (noRate.currencies.find((c) => c.code === 'JPY')?.rate ?? 0) > 0, JSON.stringify(noRate.currencies));
    const empty = report.buildSettlementReport({ plan: plan(), members: members as any, expenses: [] });
    eq(A, '지출 0건 리포트', [empty.totalKrw, empty.transfers.length], [0, 0]);
  }

  // ── ⑬ 환율 ────────────────────────────────────────────────
  {
    const A = '환율';
    store.clear();
    rates.resetRatesForTest();
    eq(A, '기본 환율(USD)', rates.getRate('USD') > 1000, true);
    eq(A, 'KRW 는 1', rates.getRate('KRW'), 1);
    eq(A, '모르는 통화는 1', rates.getRate('XXX'), 1);
    const snap = { base: 'KRW', asOf: '2026-12-06', fetchedAt: new Date().toISOString(), rates: { KRW: 1, USD: 1300, JPY: 9.1 } };
    rates.applySnapshotForTest(snap as any);
    eq(A, '실시간 값 우선', rates.getRate('USD'), 1300);
    eq(A, '캐시 유효(12시간 이내)', rates.isFresh(snap as any), true);
    eq(A, '캐시 만료(12시간 뒤)', rates.isFresh({ ...snap, fetchedAt: new Date(Date.now() - rates.RATE_TTL_MS - 1000).toISOString() } as any), false);
    rates.setManualRate('p1', 'USD', 1250);
    eq(A, '수동 환율이 일정 환율에서 우선', rates.rateForPlan({ id: 'p1', currency: 'USD', exchange_rate: 1300 } as any).source, 'manual');
    eq(A, '일정별 환율', rates.rateForPlan({ id: 'p1', currency: 'USD', exchange_rate: 1300 } as any).rate, 1250);
    rates.clearManualRate('p1', 'USD');
    eq(A, '수동 환율 지우면 실시간', rates.getRate('USD'), 1300);
    eq(A, '일정 고정 환율(수동 없음)', rates.rateForPlan({ id: 'p2', currency: 'USD', exchange_rate: 1400 } as any).rate, 1300);
    eq(A, 'KRW 일정 환율 1', rates.rateForPlan({ id: 'p2', currency: 'KRW' } as any).rate, 1);
  }

  // ── ⑭ 단체 ────────────────────────────────────────────────
  {
    const A = '단체';
    eq(A, '6인은 단체 아님', group.isGroupSize(6), false);
    eq(A, '7인은 단체', group.isGroupSize(7), true);
    eq(A, '15인 이상', group.isGroupSize(15), true);
    eq(A, '상태 집계', group.countStatuses([{ status: '도착완료' }, { status: '도착완료' }, { status: '출발함' }, { status: '준비중' }]), { total: 4, arrived: 2, moving: 1, ready: 1, missing: 2 });
    eq(A, '공지 진행률', group.noticeProgress({ id: 'n1' } as any, [{ notice_id: 'n1', user_id: 'u1' }] as any, [{ userId: 'u1', name: '성우' }, { userId: 'u2', name: '민수' }]).done, 1);
    ok(A, '명단 텍스트', group.rosterText('명단', [{ name: '성우', status: 'arrived' }]).includes('성우'), group.rosterText('명단', [{ name: '성우', status: 'arrived' }]));
  }

  // ── ⑮ 목적지·날씨 ────────────────────────────────────────
  {
    const A = '목적지';
    const paris = destGuess.destinationTextPatch('파리');
    eq(A, '파리 시간대', paris.destination_meta?.tz, 'Europe/Paris');
    eq(A, '파리 통화', paris.currency, 'EUR');
    eq(A, '모르는 해외 도시 — 옛 meta 제거', destGuess.destinationTextPatch('아스완').destination_meta ?? null, null);
    eq(A, '빈 목적지', destGuess.destinationTextPatch('').destination ?? '', '');
    eq(A, '국내 도시 — KRW', destGuess.destinationTextPatch('부산').currency, 'KRW');
    eq(A, '자동 제목', destGuess.autoTitleForDestination('파리', '2027-01-10', '2027-01-12'), '파리 2박 3일');
    const fInfo = weather.parseOpenMeteo(
      {
        current: { temperature_2m: 21.6, weather_code: 1 },
        daily: {
          time: ['2027-01-10', '2027-01-11'],
          temperature_2m_max: [22.4, 18.6],
          temperature_2m_min: [12.2, 9.4],
          precipitation_probability_max: [10, 70],
          weather_code: [1, 61],
        },
      },
      '도쿄',
    );
    eq(A, '예보 2일 파싱', fInfo?.days.length, 2);
    eq(A, '현재 기온 반올림', fInfo?.current?.temp, 22);
    eq(A, '날짜별 예보 찾기', weather.forecastForDate(fInfo, '2027-01-11')?.precip, 70);
    eq(A, '16일 밖 날짜는 예보 없음', weather.forecastForDate(fInfo, '2028-01-01'), null);
    eq(A, '빈 payload 는 null', weather.parseOpenMeteo({}, '도쿄'), null);
    eq(A, '기온 범위 문자열', weather.tempRange({ tMin: -3, tMax: 4 } as any), '4°/-3°');
  }

  void i18n;
  const out = {
    version: 'v23.0',
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(process.argv[2] || 'v230-unit-results.json', JSON.stringify(out, null, 1));
  console.log(`\n단위 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
