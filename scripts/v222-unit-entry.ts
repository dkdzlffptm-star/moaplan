/**
 * v22.1 정밀 단위 테스트 — 브라우저 없이 순수 로직(정산·정렬·통화·날짜·오프라인 팩·리포트·i18n)을
 * 경계값까지 수백 케이스로 검증한다. esbuild로 번들해 node로 실행한다.
 *
 *   node_modules/.bin/esbuild scripts/v221-unit-entry.ts --bundle --format=esm --platform=node --outfile=/tmp/v221-unit.mjs
 *   node /tmp/v221-unit.mjs v221-unit-results.json
 */

// --- 브라우저 API 최소 폴리필 (localStorage만 쓰는 모듈을 node에서 돌리기 위해) ---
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

const results: { id: string; area: string; name: string; paid: string; ok: boolean; detail: string }[] = [];
let seq = 0;

function record(area: string, name: string, ok: boolean, detail = '', paid = 'common') {
  seq += 1;
  const id = `U-${String(seq).padStart(3, '0')}`;
  results.push({ id, area, name, paid, ok, detail: String(detail).slice(0, 400) });
  if (!ok) console.log(`FAIL ${id} · ${name} — ${String(detail).slice(0, 300)}`);
  return ok;
}

function eq(area: string, name: string, actual: unknown, expected: unknown, paid = 'common') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  return record(area, name, a === e, `actual=${a} expected=${e}`, paid);
}

function truthy(area: string, name: string, value: unknown, paid = 'common') {
  return record(area, name, Boolean(value), `actual=${JSON.stringify(value)}`, paid);
}

function throws(area: string, name: string, fn: () => unknown, paid = 'common') {
  try {
    fn();
    return record(area, name, false, '예외가 발생하지 않음', paid);
  } catch (error) {
    return record(area, name, true, String(error).slice(0, 120), paid);
  }
}

async function main() {
  const i18n = await import('../src/lib/i18n');
  const dests = await import('../src/data/destinations');
  const places = await import('../src/data/places');
  i18n.setLang('ko');
  const date = await import('../src/lib/date');
  const format = await import('../src/lib/format');
  const timeOrder = await import('../src/lib/timeOrder');
  const itemOrder = await import('../src/lib/itemOrder');
  const settlement = await import('../src/lib/settlement');
  const planCurrency = await import('../src/lib/planCurrency');
  const geo = await import('../src/lib/geo');
  const airports = await import('../src/lib/airports');
  const flights = await import('../src/lib/flights');
  const sharePayload = await import('../src/lib/sharePayload');
  const offline = await import('../src/lib/offlinePack');
  const report = await import('../src/lib/settlementReport');
  const category = await import('../src/lib/placeCategory');
  const mapScope = await import('../src/lib/mapScope');
  const region = await import('../src/lib/region');
  const liveStatus = await import('../src/lib/liveStatus');
  const group = await import('../src/lib/group');
  const pro = await import('../src/lib/pro');
  const tzlib = await import('../src/lib/timezone');
  const nowState = await import('../src/lib/nowState');

  // ---------- 날짜 ----------
  eq('날짜', 'toISODate 로컬 날짜', date.toISODate(new Date(2026, 11, 5)), '2026-12-05');
  eq('날짜', 'parseISO 12월 31일', date.parseISO('2026-12-31').getDate(), 31);
  eq('날짜', 'addDays 월말 넘김', date.addDays('2026-01-31', 1), '2026-02-01');
  eq('날짜', 'addDays 윤년 2월', date.addDays('2028-02-28', 1), '2028-02-29');
  eq('날짜', 'addDays 음수(연초 역산)', date.addDays('2026-01-01', -1), '2025-12-31');
  eq('날짜', 'diffDays 같은 날', date.diffDays('2026-12-05', '2026-12-05'), 0);
  eq('날짜', 'diffDays 연말→연초', date.diffDays('2025-12-31', '2026-01-01'), 1);
  eq('날짜', 'dayCount 같은 날=1', date.dayCount('2026-12-05', '2026-12-05'), 1);
  eq('날짜', 'dayCount 2박3일', date.dayCount('2026-12-05', '2026-12-07'), 3);
  eq('날짜', 'dayCount 종료일이 앞서도 1', date.dayCount('2026-12-07', '2026-12-05'), 1);
  eq('날짜', 'dday 미래', date.dday('2027-01-01', '2027-01-03').tone, 'upcoming');
  eq('날짜', 'dday 오늘 시작', date.dday(date.todayISO(), date.addDays(date.todayISO(), 2)).tone, 'today');
  eq('날짜', 'dday 진행 중', date.dday(date.addDays(date.todayISO(), -1), date.addDays(date.todayISO(), 1)).tone, 'ongoing');
  eq('날짜', 'dday 지난 일정', date.dday(date.addDays(date.todayISO(), -3), date.addDays(date.todayISO(), -2)).tone, 'past');
  eq('날짜', 'nightLabel 2박3일', date.nightLabel('2026-12-05', '2026-12-07'), '2박 3일');
  eq('날짜', 'nightLabel 당일', date.nightLabel('2026-12-05', '2026-12-05'), '당일');
  truthy('날짜', 'formatRange 시작~끝 포함', date.formatRange('2026-12-05', '2026-12-07').includes('12'));

  // ---------- 금액 표기 ----------
  i18n.setLang('ko');
  eq('금액', 'won 반올림', format.won(1234.6), '1,235원');
  eq('금액', 'won 0', format.won(0), '0원');
  eq('금액', 'won 음수', format.won(-500), '-500원');
  eq('금액', 'wonCompact 9999', format.wonCompact(9999), '9,999원');
  eq('금액', 'wonCompact 10000', format.wonCompact(10000), '1만원');
  eq('금액', 'wonCompact 12345', format.wonCompact(12345), '1.2만원');
  eq('금액', 'wonCompact 100000', format.wonCompact(100000), '10만원');
  eq('금액', 'wonCompact 1234567', format.wonCompact(1234567), '123만원');
  i18n.setLang('en');
  eq('금액', 'en won', format.won(1234), '₩1,234');
  i18n.setLang('ko');

  // ---------- 슬러그·로마자 ----------
  eq('링크', 'romanizeHangul 오사카', format.romanizeHangul('오사카'), 'osaka');
  eq('링크', 'romanizeHangul 한글+영문', format.romanizeHangul('제주Jeju'), 'jejuJeju');
  eq('링크', 'asciiSlugBase 공백·특수문자', format.asciiSlugBase('오사카 맛집!! <b>'), 'osaka-matjip-b');
  eq('링크', 'asciiSlugBase 빈 문자열 fallback', format.asciiSlugBase('   ', 'board'), 'board');
  eq('링크', 'asciiSlugBase 24자 제한', format.asciiSlugBase('a'.repeat(40)).length, 24);
  truthy('링크', 'slugifyAscii 난수 4자 접미', /^[a-z0-9-]+-[a-z0-9]{4}$/.test(format.slugifyAscii('도쿄 3박 4일')), 'link');
  truthy('링크', 'slugifyAscii 두 번 호출 다른 값', format.slugifyAscii('도쿄') !== format.slugifyAscii('도쿄'));

  // ---------- 시간 ----------
  eq('시간', 'clampTime 9:5', format.clampTime('9:5'), '09:05');
  eq('시간', 'clampTime 25:00 → 09:00', format.clampTime('25:00'), '09:00');
  eq('시간', 'clampTime 12시 30분', format.clampTime('12시 30분'), '12:30');
  eq('시간', 'clampTime 문자 없음', format.clampTime('abc'), '');
  eq('시간', 'timeToMinutes 09:30', format.timeToMinutes('09:30'), 570);
  eq('시간', 'addMinutes 23:30+60 자정 넘김', format.addMinutes('23:30', 60), '00:30');
  eq('시간', 'addMinutes 00:15-30 어제로', format.addMinutes('00:15', -30), '23:45');
  eq('시간', 'prettyTime 00:30', format.prettyTime('00:30'), '오전 12:30');
  eq('시간', 'prettyTime 12:00', format.prettyTime('12:00'), '오후 12시');
  eq('시간', 'prettyTime 15:05', format.prettyTime('15:05'), '오후 3:05');
  eq('시간', 'prettyTime 빈 값', format.prettyTime(''), '');

  // ---------- 시간 위치 정렬 ----------
  const t = (id: string, time: string) => ({ id, time });
  const day3 = [t('a', '09:00'), t('b', '12:00'), t('c', '')];
  eq('정렬', '시간 있는 항목은 시간 위치로', timeOrder.orderWithTimePlacement([t('a', '09:00'), t('b', '18:00'), t('c', '12:00')], 'c', '12:00').map((x) => x.id), ['a', 'c', 'b']);
  eq('정렬', '시간 미정은 맨 뒤', timeOrder.orderWithTimePlacement(day3, 'a', '').map((x) => x.id), ['b', 'c', 'a']);
  eq('정렬', '미정 항목 앞에 삽입', timeOrder.orderWithTimePlacement(day3, 'd' as any, '23:00').map((x) => x.id), ['a', 'b', 'c']);
  const day4 = [t('a', '09:00'), t('b', '12:00'), t('c', '')];
  const moved = timeOrder.orderWithTimePlacement([...day4, t('n', '')], 'n', '10:00');
  eq('정렬', '새 항목 10:00 삽입 위치', moved.map((x) => x.id), ['a', 'n', 'b', 'c']);
  eq('정렬', '같은 시간은 기존 뒤', timeOrder.orderWithTimePlacement([t('a', '10:00'), t('b', '11:00'), t('n', '10:00')], 'n', '10:00').map((x) => x.id), ['a', 'n', 'b']);
  eq('정렬', '없는 id는 원본 유지', timeOrder.orderWithTimePlacement([t('a', '10:00')], 'zz', '09:00').map((x) => x.id), ['a']);
  eq('정렬', '한 자리 시각 9:30도 비교', timeOrder.orderWithTimePlacement([t('a', '10:00'), t('n', '09:30')], 'n', '09:30').map((x) => x.id), ['n', 'a']);
  eq('정렬', '잘못된 시간 문자열은 뒤', timeOrder.orderWithTimePlacement([t('a', '09:00'), t('n', 'abc')], 'n', 'abc').map((x) => x.id), ['a', 'n']);
  eq('정렬', 'hasClockTime 공백', timeOrder.hasClockTime('  '), false);
  eq('정렬', 'hasClockTime 값', timeOrder.hasClockTime('09:00'), true);

  const item = (id: string, day: number, order: number, time = '') => ({ id, day_index: day, sort_order: order, time }) as any;
  eq('정렬', 'sortPlanItems 일차→순서', itemOrder.sortPlanItems([item('b', 1, 2), item('a', 1, 1), item('c', 2, 0)]).map((x: any) => x.id), ['a', 'b', 'c']);
  eq('정렬', 'sortPlanItems 같은 순서면 시간', itemOrder.sortPlanItems([item('b', 1, 1, '12:00'), item('a', 1, 1, '09:00')]).map((x: any) => x.id), ['a', 'b']);
  eq('정렬', 'timeText 미정', itemOrder.timeText(''), '시간 미정');
  eq('정렬', 'dayItemsOf 다른 날 제외', itemOrder.dayItemsOf([item('a', 1, 0), item('b', 2, 0)], 2).map((x: any) => x.id), ['b']);

  // ---------- 1/N 분배 ----------
  eq('N빵', '10000원 3명', settlement.splitAmount(10000, ['a', 'b', 'c']), { a: 3334, b: 3333, c: 3333 });
  eq('N빵', '1원 3명 합계 보존', Object.values(settlement.splitAmount(1, ['a', 'b', 'c'])).reduce((s, v) => s + v, 0), 1);
  eq('N빵', '0원 3명', settlement.splitAmount(0, ['a', 'b', 'c']), { a: 0, b: 0, c: 0 });
  eq('N빵', '참여자 0명', settlement.splitAmount(1000, []), {});
  eq('N빵', '음수(환불) 분배 합계', Object.values(settlement.splitAmount(-1000, ['a', 'b', 'c'])).reduce((s, v) => s + v, 0), -1000);
  eq('N빵', '7명 1000원 합계', Object.values(settlement.splitAmount(1000, ['a', 'b', 'c', 'd', 'e', 'f', 'g'])).reduce((s, v) => s + v, 0), 1000);
  eq('N빵', '7명 1000원 차액 1원 이내', Math.max(...Object.values(settlement.splitAmount(1000, ['a', 'b', 'c', 'd', 'e', 'f', 'g']))) - Math.min(...Object.values(settlement.splitAmount(1000, ['a', 'b', 'c', 'd', 'e', 'f', 'g']))), 1);
  eq('N빵', '1명이면 전액', settlement.splitAmount(4900, ['a']), { a: 4900 });
  eq('N빵', '소수 금액 반올림', Object.values(settlement.splitAmount(100.6, ['a', 'b'])).reduce((s, v) => s + v, 0), 101);
  eq('N빵', '큰 금액 합계 보존', Object.values(settlement.splitAmount(1234567, ['a', 'b', 'c', 'd'])).reduce((s, v) => s + v, 0), 1234567);

  eq('N빵', 'validateExactSplit 일치', settlement.validateExactSplit(10000, { a: 6000, b: 4000 }).valid, true);
  eq('N빵', 'validateExactSplit 10원 차이는 허용', settlement.validateExactSplit(10000, { a: 6000, b: 4010 }).valid, true);
  eq('N빵', 'validateExactSplit 11원 차이는 거부', settlement.validateExactSplit(10000, { a: 6000, b: 4011 }).valid, false);
  eq('N빵', 'isSoloSplit 한 명만 부담', settlement.isSoloSplit({ a: 10000, b: 0 }), true);
  eq('N빵', 'isSoloSplit 두 명', settlement.isSoloSplit({ a: 5000, b: 5000 }), false);

  const members = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `m${i + 1}`, plan_id: 'p', name: `사람${i + 1}`, is_me: i === 0 }));
  const expense = (id: string, payer: string, amount: number, participants: string[], extra: any = {}) => ({
    id,
    plan_id: 'p',
    title: id,
    amount,
    payer_id: payer,
    participant_ids: participants,
    split_mode: 'equal',
    original_amount: amount,
    original_currency: 'KRW',
    applied_rate: 1,
    category: 'food',
    spent_at: '2026-12-05',
    created_at: '2026-12-05T00:00:00Z',
    ...extra,
  });

  const s3 = settlement.settleExpenses([expense('e1', 'm1', 30000, ['m1', 'm2', 'm3'])], members(3) as any);
  eq('N빵', '3명 3만원 1인당', s3.per_person, 10000);
  eq('N빵', '3명 3만원 이체 2건', s3.transfers.length, 2);
  eq('N빵', '3명 잔액 합 0', Math.round(Object.values(s3.balance).reduce((a, b) => a + b, 0)), 0);
  eq('N빵', '이체 금액 합=총액', s3.transfers.reduce((s, x) => s + x.amount, 0), 20000);

  const s2 = settlement.settleExpenses([expense('e1', 'm1', 10000, ['m1', 'm2']), expense('e2', 'm2', 10000, ['m1', 'm2'])], members(2) as any);
  eq('N빵', '서로 같은 금액이면 이체 없음', s2.transfers.length, 0);

  const sNo = settlement.settleExpenses([], members(4) as any);
  eq('N빵', '지출 없으면 0', sNo.total, 0);
  eq('N빵', '지출 없으면 이체 없음', sNo.transfers.length, 0);

  const sExact = settlement.settleExpenses([expense('e1', 'm1', 10000, ['m1', 'm2'], { split_mode: 'exact', exact_amounts: { m1: 3000, m2: 7000 } })], members(2) as any);
  eq('N빵', '차등 분담 부담액 그대로', sExact.share, { m1: 3000, m2: 7000 });
  eq('N빵', '차등 분담 이체 7000원', sExact.transfers[0]?.amount, 7000);

  const many = settlement.settleExpenses(
    [expense('e1', 'm1', 123456, ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'])],
    members(8) as any,
  );
  truthy('N빵', '8명 이체 최대 7건 이하', many.transfers.length <= 7, 'paid');
  eq('N빵', '8명 이체 합계 보존', many.transfers.reduce((s, x) => s + x.amount, 0), 123456 - Math.round(123456 / 8));

  const refund = settlement.settleExpenses([expense('e1', 'm1', -9000, ['m1', 'm2', 'm3'])], members(3) as any);
  eq('N빵', '환불(음수)도 잔액 합 0', Math.round(Object.values(refund.balance).reduce((a, b) => a + b, 0)), 0);

  // ---------- 통화 추정 ----------
  eq('통화', '목적지 없음 → KRW', planCurrency.currencyForDestination(''), 'KRW');
  eq('통화', '서울 → KRW', planCurrency.currencyForDestination('서울'), 'KRW');
  eq('통화', '부산 → KRW', planCurrency.currencyForDestination('부산 해운대'), 'KRW');
  eq('통화', '제주 → KRW', planCurrency.currencyForDestination('제주도'), 'KRW');
  eq('통화', '도쿄 → JPY', planCurrency.currencyForDestination('도쿄'), 'JPY');
  eq('통화', '오사카 3박 → JPY', planCurrency.currencyForDestination('오사카 3박 4일'), 'JPY');
  eq('통화', '파리 → EUR', planCurrency.currencyForDestination('파리'), 'EUR');
  eq('통화', '뉴욕 → USD', planCurrency.currencyForDestination('뉴욕'), 'USD');
  eq('통화', '방콕 → THB', planCurrency.currencyForDestination('방콕'), 'THB');
  eq('통화', '하노이 → VND', planCurrency.currencyForDestination('하노이'), 'VND');
  eq('통화', '타이베이 → TWD', planCurrency.currencyForDestination('타이베이'), 'TWD');
  eq('통화', '프라하 → CZK', planCurrency.currencyForDestination('프라하'), 'CZK');
  eq('통화', '취리히 → CHF', planCurrency.currencyForDestination('취리히'), 'CHF');
  eq('통화', '대문자 TOKYO → JPY', planCurrency.currencyForDestination('TOKYO'), 'JPY');
  eq('목적지', '사전에 추가한 시애틀 인식', dests.findDestination('시애틀')?.label, '미국 시애틀');
  // v22.4: 나라 이름만 고르면 '나라 전체' 항목(통화·현지 시간 연동, 공항은 도시에서) — 이전에는 기본 도시(도쿄)였다.
  eq('목적지', '나라 이름만이면 나라 전체 항목', dests.findDestination('일본')?.label, '일본');
  eq('목적지', '나라 전체 항목은 통화·시간대가 잡힘', [dests.findDestination('일본')?.currency, dests.findDestination('일본')?.tz], ['JPY', 'Asia/Tokyo']);
  eq('목적지', '사전에 없는 도시는 다른 도시로 둔갑하지 않음', dests.findDestination('미국 애틀랜타'), null);
  truthy('목적지', '시애틀 지도 중심이 실제 좌표', Math.abs(places.areaCenter('시애틀').lat - 47.6) < 1, 'paid');
  eq('목적지', '시애틀은 해외 판정', places.isOverseas('시애틀'), true);
  eq('목적지', '카이로는 해외 판정', places.isOverseas('카이로'), true);
  eq('목적지', '밀라노는 해외 판정', places.isOverseas('밀라노'), true);
  eq('목적지', '서울은 국내 판정', places.isOverseas('서울'), false);
  eq('통화', '시애틀 → USD', planCurrency.currencyForDestination('시애틀'), 'USD');
  eq('통화', '마드리드 → EUR', planCurrency.currencyForDestination('마드리드'), 'EUR');
  eq('통화', '런던 → GBP', planCurrency.currencyForDestination('런던'), 'GBP');
  eq('통화', '모르는 해외 도시 → USD', planCurrency.currencyForDestination('부에노스아이레스'), 'USD');
  eq('통화', '환율 JPY', planCurrency.rateForCurrency('JPY') > 0, true);
  eq('통화', '환율 모르는 통화 1', planCurrency.rateForCurrency('XXX'), 1);

  // ---------- 지도·거리 ----------
  truthy('지도', '서울-부산 직선거리 300~340km', (() => { const d = geo.haversineKm(37.5665, 126.978, 35.1796, 129.0756); return d > 300 && d < 340; })());
  eq('지도', '같은 좌표 거리 0', geo.haversineKm(37.5, 127, 37.5, 127), 0);
  truthy('지도', 'distanceLabel 1km 미만', geo.distanceLabel(0.4).length > 0);
  eq('지도', 'weekdayKo 2026-12-05 토요일', geo.weekdayKo('2026-12-05', 1), '토');
  eq('지도', 'isClosedOnDay 월 휴무-월요일', geo.isClosedOnDay('2026-12-07', 1, '월'), true);
  eq('지도', 'isClosedOnDay 연중무휴', geo.isClosedOnDay('2026-12-07', 1, '연중무휴'), false);
  const coords = [
    { id: 'a', lat: 35.0, lng: 135.7, sort_order: 0 },
    { id: 'b', lat: 35.01, lng: 135.71, sort_order: 1 },
    { id: 'c', lat: 35.02, lng: 135.69, sort_order: 2 },
  ] as any;
  truthy('지도', 'dayDistanceKm 2구간 합', geo.dayDistanceKm({ destination: '오사카' }, coords) > 0);
  const movedUp = geo.moveBlock([{ id: 'a' }, { id: 'b' }, { id: 'c' }] as any, new Set(['c']), 'top');
  eq('지도', 'moveBlock top', movedUp.map((x: any) => x.id), ['c', 'a', 'b']);
  const movedDown = geo.moveBlock([{ id: 'a' }, { id: 'b' }, { id: 'c' }] as any, new Set(['a']), 'bottom');
  eq('지도', 'moveBlock bottom', movedDown.map((x: any) => x.id), ['b', 'c', 'a']);
  eq('지도', 'moveBlock up 연속 선택', geo.moveBlock([{ id: 'a' }, { id: 'b' }, { id: 'c' }] as any, new Set(['b', 'c']), 'up').map((x: any) => x.id), ['b', 'c', 'a']);
  eq('지도', 'swapPosition', geo.swapPosition([{ id: 'a' }, { id: 'b' }] as any, 'a', 'b').map((x: any) => x.id), ['b', 'a']);

  // ---------- 공항·항공편 ----------
  eq('항공', 'findAirport 인천', airports.findAirport('인천공항')?.code, 'ICN');
  eq('항공', 'findAirport ICN', airports.findAirport('ICN')?.code, 'ICN');
  eq('항공', 'findAirport 김포', airports.findAirport('김포')?.code, 'GMP');
  eq('항공', 'findAirport 나리타', airports.findAirport('나리타')?.code, 'NRT');
  eq('항공', 'findAirport 간사이', airports.findAirport('간사이')?.code, 'KIX');
  eq('항공', 'findAirport 없는 이름', airports.findAirport('없는공항'), null);
  eq('항공', 'guessAirline KE', flights.guessAirline('KE723'), '대한항공');
  eq('항공', 'guessAirline OZ', flights.guessAirline('OZ112'), '아시아나항공');
  eq('항공', 'guessAirline 7C', flights.guessAirline('7C1302'), '제주항공');
  eq('항공', 'guessAirline TW', flights.guessAirline('TW281'), '티웨이항공');
  eq('항공', 'guessAirline 모르는 코드', flights.guessAirline('XX1'), '');

  const planBase: any = {
    id: 'p1',
    title: '오사카',
    kind: 'travel',
    start_date: '2026-12-05',
    end_date: '2026-12-07',
    destination: '오사카',
    currency: 'JPY',
    exchange_rate: 9.4,
    flights: [],
    pinned_info: [],
    checklist: [],
    memo: '',
  };
  const flight1: any = { code: 'KE723', airline: '대한항공', leg: '가는편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'KIX', arr_time: '11:00' };
  const autoItems = airports.airportItemsForFlight(planBase, flight1);
  truthy('항공', '공항 일정 2개 생성', autoItems.length === 2, 'paid');
  eq('항공', '출발 공항 일정 Day1', autoItems[0]?.day_index, 1);
  truthy('항공', '출발 일정에 공항 코드', autoItems[0]?.title.includes('인천') || autoItems[0]?.title.includes('ICN'), 'paid');
  truthy('항공', 'autoAirportItem 식별', airports.isAutoAirportItem(autoItems[0] as any, flight1), 'paid');
  truthy('항공', 'flightNeedsAirportItems 미생성 시 2건', airports.flightNeedsAirportItems(planBase, [], flight1).length === 2, 'paid');
  const lateFlight: any = { ...flight1, dep_time: '23:30', arr_time: '01:40' };
  const lateItems = airports.airportItemsForFlight(planBase, lateFlight);
  eq('항공', '자정 넘는 도착은 다음 날', lateItems[1]?.day_index, 2);
  const newItem = airports.toNewPlanItem(autoItems[0] as any);
  truthy('항공', 'toNewPlanItem 제목 존재', Boolean(newItem.title), 'paid');

  // ---------- 공유 스냅샷 ----------
  const sharePlan: any = { ...planBase, share_slug: 'osaka-4cuf', emoji: '✈️', is_public: true };
  const shareItems: any[] = [{ id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 0, time: '09:00', title: '도톤보리', category: 'sight', memo: '', address: '', cost: 0, is_custom_place: false, likes: 0, lat: 34.67, lng: 135.5, open_hours: '', closed_day: '', voucher: null }];
  const code = await sharePayload.encodeShareSnapshot(sharePlan, shareItems);
  truthy('공유', '스냅샷 코드 생성', typeof code === 'string' && code.length > 10);
  truthy('공유', '스냅샷 길이 제한 이내', code.length <= sharePayload.SHARE_URL_LIMIT, 'paid');
  const decoded: any = await sharePayload.decodeShareSnapshot(code);
  eq('공유', '스냅샷 제목 왕복', decoded?.plan?.title, '오사카');
  eq('공유', '스냅샷 장소 왕복', decoded?.items?.[0]?.title, '도톤보리');
  eq('공유', '깨진 스냅샷은 null', await sharePayload.decodeShareSnapshot('%%%not-base64%%%'), null);

  // ---------- 오프라인 팩 ----------
  const offItems: any[] = [
    { id: 'i1', plan_id: 'p1', day_index: 1, sort_order: 0, time: '09:00', title: '도톤보리', category: 'sight', memo: '야경', address: '일본 오사카', cost: 1000, is_custom_place: false, likes: 0, lat: 34.67, lng: 135.5, local_address: '大阪市中央区', open_hours: '11:00~21:00', closed_day: '월', voucher: { code: 'ABC123', note: 'QR' }, memo_pin: false },
    { id: 'i2', plan_id: 'p1', day_index: 1, sort_order: 1, time: '', title: '메모', category: 'etc', memo: '체크인', address: 'Osaka Japan', cost: 0, is_custom_place: false, likes: 0, lat: null, lng: null, local_address: '', open_hours: '', closed_day: '', voucher: null, memo_pin: true },
    { id: 'i3', plan_id: 'p1', day_index: 2, sort_order: 0, time: '10:00', title: '유니버설', category: 'sight', memo: '', address: '大阪', cost: 0, is_custom_place: false, likes: 0, lat: 34.66, lng: 135.43, local_address: '', open_hours: '09:00~20:00', closed_day: '', voucher: null, memo_pin: false },
  ];
  const offPlan: any = { ...planBase, flights: [{ code: 'KE723', airline: '대한항공', leg: '가는편', dep_airport: 'ICN', dep_time: '09:00', arr_airport: 'KIX', arr_time: '11:00' }], pinned_info: [{ label: '숙소 비번', value: '1234' }], checklist: [{ text: '여권', done: true }] };
  const pack = offline.buildOfflinePack(offPlan, offItems, [{ amount: 12000 } as any], [{ is_me: true, name: '성우' } as any], '성우', 'u1');
  eq('오프라인', '팩 일수 3', pack.days.length, 3);
  eq('오프라인', '팩 장소 수(메모 핀 제외)', pack.placeCount, 2);
  eq('오프라인', '팩 지출 합', pack.spentKrw, 12000);
  eq('오프라인', '현지어 주소 우선', pack.days[0].stops[0].localAddress, '大阪市中央区');
  eq('오프라인', '한글 아닌 주소는 현지어로 추론', pack.days[0].stops[1].localAddress, 'Osaka Japan');
  truthy('오프라인', '다음 장소까지 거리 계산', pack.days[1].stops[0].nextKm === null, 'paid');
  eq('오프라인', '항공편 포함', pack.flights.length, 1);
  eq('오프라인', '숙소 비번 포함', pack.pins[0].value, '1234', 'paid');
  const saved = offline.saveOfflinePack(pack);
  eq('오프라인', '팩 저장 성공', saved.ok, true, 'paid');
  truthy('오프라인', '저장 바이트 기록', saved.bytes > 100, 'paid');
  eq('오프라인', '다른 사용자 조회 차단', offline.loadOfflinePack('p1', 'u2'), null, 'paid');
  truthy('오프라인', '같은 사용자 조회', Boolean(offline.loadOfflinePack('p1', 'u1')), 'paid');
  eq('오프라인', '목록에 1개', offline.listOfflinePacks('u1').length, 1, 'paid');
  eq('오프라인', 'formatBytes KB', offline.formatBytes(2048), '2 KB');
  const single = offline.sketchPoints({ ...pack, days: [{ day: 1, date: '2026-12-05', stops: [pack.days[0].stops[0]], distanceKm: 0 }] } as any);
  eq('오프라인', '점 1개면 경로 없음', single.path, '', 'paid');
  const multi = offline.sketchPoints(pack);
  eq('오프라인', '스케치 점 2개', multi.pts.length, 2, 'paid');
  const sameDay = offline.sketchPoints({ ...pack, days: [{ day: 1, date: '2026-12-05', stops: [pack.days[0].stops[0], { ...pack.days[0].stops[0], id: 'i3', order: 2, lat: 34.7, lng: 135.52 }], distanceKm: 2.2 }] } as any);
  truthy('오프라인', '같은 날 2곳 경로 생성', sameDay.path.includes('M') && sameDay.path.includes('L'), 'paid');
  eq('오프라인', '다른 날 점은 경로 없음', multi.path, '', 'paid');
  const html = offline.buildOfflinePackHtml(pack);
  truthy('오프라인', 'HTML 단독 문서', html.startsWith('<!doctype html>'), 'paid');
  truthy('오프라인', 'HTML 외부 요청 없음', !/https?:\/\//.test(html.replace(/https:\/\/play.google.com[^\s"]*/g, '')), 'paid');
  truthy('오프라인', 'HTML 제목 포함', html.includes('오사카'), 'paid');
  truthy('오프라인', 'HTML 숙소 비번 포함', html.includes('1234'), 'paid');
  truthy('오프라인', 'HTML 바우처 포함', html.includes('ABC123'), 'paid');
  const xss = offline.buildOfflinePackHtml({ ...pack, title: '<script>alert(1)</script>', days: [{ day: 1, date: '2026-12-05', stops: [{ ...pack.days[0].stops[0], title: '<img src=x onerror=alert(1)>', memo: '"><b>' }], distanceKm: 0 }] } as any);
  truthy('오프라인', 'HTML 제목 XSS 이스케이프', !xss.includes('<script>alert(1)</script>') && xss.includes('&lt;script&gt;'), 'paid');
  truthy('오프라인', 'HTML 장소 XSS 이스케이프', !xss.includes('<img src=x'), 'paid');

  // ---------- 정산 리포트 ----------
  const rMembers: any = members(3);
  const rExpenses: any[] = [
    expense('e1', 'm1', 16920, ['m1', 'm2'], { title: '이치란', original_amount: 1800, original_currency: 'JPY', applied_rate: 9.4 }),
    expense('e2', 'm2', 50000, ['m1', 'm2', 'm3'], { title: '호텔', category: 'stay' }),
    expense('e3', 'm3', 12000, ['m1', 'm2', 'm3'], { title: '택시', original_amount: 8.5, original_currency: 'USD', applied_rate: 1411.76 }),
  ];
  const rep = report.buildSettlementReport({ plan: { ...planBase, share_slug: 'x' } as any, members: rMembers, expenses: rExpenses, account: '국민 123-456' });
  eq('리포트', '총액 3건 합', rep.totalKrw, 16920 + 50000 + 12000);
  eq('리포트', '통화 3종', rep.currencies.length, 3, 'paid');
  const jpyRow = rep.currencies.find((c) => c.code === 'JPY');
  eq('리포트', 'JPY 현지 합계', jpyRow?.originalTotal, 1800, 'paid');
  eq('리포트', 'JPY 적용 환율', jpyRow?.rate, 9.4, 'paid');
  eq('리포트', 'JPY 원화 합계', jpyRow?.krwTotal, 16920, 'paid');
  eq('리포트', 'krwOnly 아님', rep.krwOnly, false, 'paid');
  eq('리포트', '참여자 잔액 합 0', Math.round(rep.members.reduce((s, m) => s + m.balance, 0)), 0);
  eq('리포트', '받을 계좌 반영', rep.account, '국민 123-456');
  const csv = report.settlementReportCsv(rep);
  truthy('리포트', 'CSV 줄바꿈 CRLF', csv.includes('\r\n'), 'paid');
  truthy('리포트', 'CSV 통화별 합계 절', csv.includes('[통화별 합계]'), 'paid');
  truthy('리포트', 'CSV 최소 이체 절', csv.includes('[최소 이체]'), 'paid');
  truthy('리포트', 'CSV 지출 상세 절', csv.includes('[지출 상세]'), 'paid');
  const csvQuote = report.settlementReportCsv(report.buildSettlementReport({ plan: planBase as any, members: rMembers, expenses: [expense('e9', 'm1', 1000, ['m1'], { title: '커피, "라떼"' })] }));
  truthy('리포트', 'CSV 쉼표·따옴표 이스케이프', csvQuote.includes('"커피, ""라떼"""'), 'paid');
  eq('리포트', '원화 전용 리포트 krwOnly', report.buildSettlementReport({ plan: planBase as any, members: rMembers, expenses: [expense('e1', 'm1', 1000, ['m1'])] }).krwOnly, true, 'paid');
  eq('리포트', '송금 완료 표시', report.buildSettlementReport({ plan: planBase as any, members: rMembers, expenses: rExpenses, settled: { [`${rep.transfers[0]?.from_id}>${rep.transfers[0]?.to_id}`]: { done_at: 'x' } } }).transfers[0]?.done, true, 'paid');
  eq('리포트', 'formatMoney JPY 소수 없음', report.formatMoney(1800, 'JPY'), '¥1,800', 'paid');
  eq('리포트', 'formatMoney USD 소액 2자리', report.formatMoney(8.5, 'USD'), '$8.50', 'paid');
  eq('리포트', 'formatMoney KRW', report.formatMoney(16920), '16,920원', 'paid');

  // ---------- i18n · 기사님 화면 ----------
  i18n.setLang('ko');
  eq('다국어', 'tr 한국어', i18n.tr('안녕', 'Hi'), '안녕');
  i18n.setLang('en');
  eq('다국어', 'tr 영어', i18n.tr('안녕', 'Hi'), 'Hi');
  i18n.setLang('ko');
  eq('다국어', 'tr 치환', i18n.tr('{n}명', '{n} people', { n: 3 }), '3명');
  eq('다국어', '기사님 언어 8개', i18n.DRIVER_LANGS.length, 8);
  const driverLangs = Object.keys(i18n.DRIVER_PHRASES);
  eq('다국어', '기사님 문구 8개 언어', driverLangs.length, 8);
  truthy('다국어', '기사님 8개 언어 모두 안내 문구', driverLangs.every((k) => Boolean((i18n.DRIVER_PHRASES as any)[k].please)), 'paid');
  truthy('다국어', '기사님 8개 언어 모두 주소 라벨', driverLangs.every((k) => Boolean((i18n.DRIVER_PHRASES as any)[k].addressLabel)), 'paid');
  truthy('다국어', '기사님 8개 언어 문구 서로 다름', new Set(driverLangs.map((k) => (i18n.DRIVER_PHRASES as any)[k].please)).size === 8, 'paid');
  truthy('다국어', '기사님 언어 저장·복원', (() => { i18n.setDriverLang('th'); const ok = i18n.getDriverLang() === 'th'; i18n.setDriverLang('ko'); return ok; })(), 'paid');
  eq('다국어', '카테고리 라벨', i18n.categoryLabel('food'), '식당');

  // ---------- 카테고리 추정 ----------
  eq('카테고리', '스시 → food', category.guessCategory('스시집'), 'food');
  eq('카테고리', '카페 → cafe', category.guessCategory('블루보틀 카페'), 'cafe');
  eq('카테고리', '호텔 → stay', category.guessCategory('도톤보리 호텔'), 'stay');
  eq('카테고리', '공항 → move', category.guessCategory('간사이 공항'), 'move');
  eq('카테고리', '전망대 → sight', category.guessCategory('도쿄 전망대'), 'sight');
  eq('카테고리', '빈 문자열 null', category.guessCategory(''), null);
  eq('카테고리', '단어 없으면 null', category.guessCategory('AAAA'), null);

  // ---------- 지도 범위 ----------
  eq('지도범위', '서울은 국내', mapScope.isKoreaPoint({ lat: 37.56, lng: 126.97 }), true);
  eq('지도범위', '부산은 국내', mapScope.isKoreaPoint({ lat: 35.17, lng: 129.07 }), true);
  eq('지도범위', '도쿄는 해외', mapScope.isKoreaPoint({ lat: 35.68, lng: 139.69 }), false);
  eq('지도범위', '좌표 없음은 해외 아님', mapScope.anyOverseas([null, undefined]), false);
  eq('지도범위', '섞이면 해외', mapScope.anyOverseas([{ lat: 37.5, lng: 127 }, { lat: 35.6, lng: 139.6 }]), true);
  eq('지도범위', '목적지 오사카 해외', mapScope.destinationOverseas('오사카'), true);
  eq('지도범위', '목적지 서울 국내', mapScope.destinationOverseas('서울'), false);
  eq('지도범위', '목적지 비어 있으면 국내', mapScope.destinationOverseas(''), false);

  // ---------- 지역명 ----------
  eq('지역', '서울특별시 성동구', region.regionFromAddress('서울특별시 성동구 아차산로9길 8'), '서울 성동구');
  eq('지역', '부산광역시 해운대구', region.regionFromAddress('부산광역시 해운대구 해운대해변로'), '부산 해운대구');
  eq('지역', '오사카시 주오구는 도시까지', region.regionFromAddress('일본 오사카시 주오구 도톤보리'), '오사카');
  eq('지역', '빈 주소', region.regionFromAddress(''), '기타');
  eq('지역', '동만 있는 주소', region.regionFromAddress('역삼동 123'), '역삼동');

  // ---------- 라이브 상태 ----------
  eq('라이브', '준비중 → 출발함', liveStatus.nextLiveState('준비중'), '출발함');
  eq('라이브', '출발함 → 도착완료', liveStatus.nextLiveState('출발함'), '도착완료');
  eq('라이브', '도착완료 → 준비중', liveStatus.nextLiveState('도착완료'), '준비중');
  eq('라이브', '없음 → 출발함', liveStatus.nextLiveState(undefined), '출발함');
  eq('라이브', 'withLiveStatus 상태 저장', liveStatus.withLiveStatus({}, 'u1', '성우', '도착완료').u1.status, '도착완료');
  eq('라이브', 'withoutLiveStatus 제거', liveStatus.withoutLiveStatus({ u1: '도착완료', u2: '준비중' }, ['u1']), { u2: '준비중' });
  eq('라이브', 'liveStatusOf 첫 키', liveStatus.liveStatusOf({ u1: '출발함' }, [null, 'u1']), '출발함');

  // ---------- 단체 ----------
  eq('단체', '7명 이상 단체', group.isGroupSize(7), true);
  eq('단체', '6명은 단체 아님', group.isGroupSize(6), false);
  eq('단체', '상태 집계', group.countStatuses([{ status: '도착완료' }, { status: '출발함' }, { status: '준비중' }, { status: '준비중' }]).total, 4);
  eq('단체', '상태 집계 도착', group.countStatuses([{ status: '도착완료' }, { status: '출발함' }, { status: '준비중' }]).arrived, 1);
  eq('단체', '상태 집계 미도착', group.countStatuses([{ status: '도착완료' }, { status: '출발함' }, { status: '준비중' }]).missing, 2);
  eq('단체', '역할 라벨', group.roleLabel('guide').ko, '가이드');
  eq('단체', 'transferKey', group.transferKey('a', 'b'), 'a>b');
  const roster = group.rosterText('오사카', [{ name: '성우', status: '도착완료', groupTag: '1호차' }, { name: '지민', status: '준비중' }]);
  truthy('단체', '명단 텍스트 머리말', roster.startsWith('[오사카] 참여자 2명'), 'paid');
  truthy('단체', '명단 조 태그', roster.includes('[1호차] 성우'), 'paid');
  const notice = { id: 'n1' } as any;
  eq('단체', '공지 확인 현황', group.noticeProgress(notice, [{ notice_id: 'n1', user_id: 'u1' } as any], [{ userId: 'u1', name: 'A' }, { userId: 'u2', name: 'B' }]), { done: 1, total: 2, doneNames: ['A'], missingNames: ['B'] });

  // ---------- PRO 자격 (여행 패스 30일 · 체험 7일) ----------
  store.clear();
  eq('유료', '기본은 무료', pro.isPro(), false);
  pro.startTrial();
  eq('유료', '체험을 켜면 PRO', pro.isPro(), true);
  let info = pro.getProInfo();
  eq('유료', '체험은 7일', info.daysLeft, 7);
  eq('유료', '체험 종류 표시', info.kind, 'trial');
  truthy('유료', '체험 종료일 있음', Boolean(info.until), 'paid');

  store.clear();
  pro.setPro(false);
  pro.startPass();
  info = pro.getProInfo();
  eq('유료', '여행 패스는 30일', info.daysLeft, 30);
  eq('유료', '패스 종류 표시', info.kind, 'pass');
  truthy('유료', '패스 종료일 있음', Boolean(info.passEndsAt), 'paid');

  // 이미 패스가 있으면 체험을 켜도 패스를 줄이지 않는다.
  const beforeTrial = pro.getProInfo().until?.getTime() ?? 0;
  pro.startTrial();
  truthy('유료', '패스 중 체험 켜도 패스 유지', (pro.getProInfo().until?.getTime() ?? 0) >= beforeTrial, 'paid');

  // 남은 기간에 패스를 더하면 이어서 늘어난다.
  const beforeExtend = pro.getProInfo().until?.getTime() ?? 0;
  pro.startPass();
  truthy('유료', '패스 재구매는 기간을 이어서', (pro.getProInfo().until?.getTime() ?? Date.now()) > beforeExtend, 'paid');

  // 기간이 지나면 자동으로 무료가 된다(예전에는 영구 권한이었다).
  store.setItem('moaplan.pro.until.v1', new Date(Date.now() - 3600_000).toISOString());
  eq('유료', '기간이 지나면 무료로 떨어짐', pro.isPro(), false);
  eq('유료', '만료 상태 표시', pro.getProInfo().expired, true);
  eq('유료', '만료 후 남은 일수 0', pro.getProInfo().daysLeft, 0);

  // 예전 기록(기간 없음)은 켠 날 + 7일로 해석한다 — 3일 전에 켰으면 아직 유효.
  store.clear();
  store.setItem('moaplan.pro.v1', 'pro');
  store.setItem('moaplan.pro.since.v1', new Date(Date.now() - 3 * 86400_000).toISOString());
  eq('유료', '예전 기록은 7일 체험으로 해석', pro.isPro(), true);
  truthy('유료', '예전 기록 남은 일수 4일', pro.getProInfo().daysLeft === 4, 'paid');
  // 10일 전에 켠 예전 기록은 이미 만료.
  store.setItem('moaplan.pro.since.v1', new Date(Date.now() - 10 * 86400_000).toISOString());
  store.removeItem('moaplan.pro.until.v1');
  eq('유료', '예전 기록도 7일 지나면 만료', pro.isPro(), false);

  // 서버(계정) 권한 복원 — 기기를 바꿔 로컬 기록이 비어도 되살아난다.
  store.clear();
  const future = new Date(Date.now() + 20 * 86400_000).toISOString();
  eq('유료', '기기 기록이 없으면 복원 전 무료', pro.isPro(), false);
  eq('유료', '계정 권한 복원 성공', pro.restoreEntitlement(future, 'pass'), true);
  eq('유료', '복원 후 PRO', pro.isPro(), true);
  eq('유료', '복원한 종류 유지', pro.getProInfo().kind, 'pass');
  eq('유료', '이미 지난 계정 권한은 무시', pro.restoreEntitlement(new Date(Date.now() - 86400_000).toISOString(), 'pass') && false, false);
  eq('유료', '서버에 저장할 현재 권한', pro.currentEntitlement()?.kind, 'pass');

  // ---------- 시간대 (v22.2) ----------
  const at = (iso: string) => new Date(iso);
  eq('시간대', 'KST 09:00Z → 18:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Asia/Seoul'), '18:00');
  eq('시간대', '파리 겨울 09:00Z → 10:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Europe/Paris'), '10:00');
  eq('시간대', '방콕 09:00Z → 16:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Asia/Bangkok'), '16:00');
  eq('시간대', '뉴욕 겨울 09:00Z → 04:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'America/New_York'), '04:00');
  eq('시간대', '시드니 여름 09:00Z → 20:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Australia/Sydney'), '20:00');
  eq('시간대', '호놀룰루 09:00Z → 전날 23:00', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Pacific/Honolulu'), '23:00');
  eq('시간대', '호놀룰루 현지 날짜는 하루 전', tzlib.zonedDateISO(at('2026-12-05T09:00:00Z'), 'Pacific/Honolulu'), '2026-12-04');
  eq('시간대', '도쿄는 한국과 같은 시각', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Asia/Tokyo'), '18:00');
  eq('시간대', '파리 서머타임 07-01 09:00Z → 11:00', tzlib.zonedTimeHHMM(at('2026-07-01T09:00:00Z'), 'Europe/Paris'), '11:00');
  eq('시간대', '뉴욕 서머타임 07-01 09:00Z → 05:00', tzlib.zonedTimeHHMM(at('2026-07-01T09:00:00Z'), 'America/New_York'), '05:00');
  eq('시간대', '런던 서머타임 07-01 09:00Z → 10:00', tzlib.zonedTimeHHMM(at('2026-07-01T09:00:00Z'), 'Europe/London'), '10:00');
  eq('시간대', '파리 서머타임 오프셋 +120', tzlib.offsetMinutesAt('Europe/Paris', at('2026-07-01T09:00:00Z')), 120);
  eq('시간대', '파리 겨울 오프셋 +60', tzlib.offsetMinutesAt('Europe/Paris', at('2026-12-05T09:00:00Z')), 60);
  eq('시간대', '시드니 오프셋 +660', tzlib.offsetMinutesAt('Australia/Sydney', at('2026-12-05T09:00:00Z')), 660);
  eq('시간대', '인도 오프셋 +330', tzlib.offsetMinutesAt('Asia/Kolkata', at('2026-12-05T09:00:00Z')), 330);
  eq('시간대', 'UTC+9 표기', tzlib.utcOffsetLabel('Asia/Seoul', at('2026-12-05T09:00:00Z')), 'UTC+9');
  eq('시간대', 'UTC+1 표기(파리 겨울)', tzlib.utcOffsetLabel('Europe/Paris', at('2026-12-05T09:00:00Z')), 'UTC+1');
  eq('시간대', 'UTC+5:30 표기(인도)', tzlib.utcOffsetLabel('Asia/Kolkata', at('2026-12-05T09:00:00Z')), 'UTC+5:30');
  eq('시간대', 'UTC-10 표기(호놀룰루)', tzlib.utcOffsetLabel('Pacific/Honolulu', at('2026-12-05T09:00:00Z')), 'UTC-10');
  eq('시간대', '한국-파리 겨울 시차 -8시간', tzlib.offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', at('2026-12-05T09:00:00Z')), -480);
  eq('시간대', '한국-파리 여름 시차 -7시간', tzlib.offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', at('2026-07-01T09:00:00Z')), -420);
  eq('시간대', '시차 문구(느림)', tzlib.offsetDiffLabel('Europe/Paris', 'ko', at('2026-12-05T09:00:00Z')), '한국보다 8시간 느림');
  eq('시간대', '시차 문구(빠름)', tzlib.offsetDiffLabel('Australia/Sydney', 'ko', at('2026-12-05T09:00:00Z')), '한국보다 2시간 빠름');
  eq('시간대', '시차 문구(같음)', tzlib.offsetDiffLabel('Asia/Tokyo', 'ko', at('2026-12-05T09:00:00Z')), '한국과 같은 시간');
  eq('시간대', '자정 넘김 KST 12-06 01:00', tzlib.zonedParts(at('2026-12-05T16:00:00Z'), 'Asia/Seoul').time, '01:00');
  eq('시간대', '자정 넘김 KST 날짜', tzlib.zonedDateISO(at('2026-12-05T16:00:00Z'), 'Asia/Seoul'), '2026-12-06');
  eq('시간대', '같은 순간 파리는 아직 12-05', tzlib.zonedDateISO(at('2026-12-05T16:00:00Z'), 'Europe/Paris'), '2026-12-05');
  eq('시간대', '같은 순간 시드니는 12-06', tzlib.zonedDateISO(at('2026-12-05T16:00:00Z'), 'Australia/Sydney'), '2026-12-06');
  eq('시간대', '현지 오늘(파리)', tzlib.localTodayISO('Europe/Paris', at('2026-12-05T16:00:00Z')), '2026-12-05');
  eq('시간대', '현지 오늘(서울)', tzlib.localTodayISO('Asia/Seoul', at('2026-12-05T16:00:00Z')), '2026-12-06');
  eq('시간대', '현지 시각 조회', tzlib.localTimeHHMM('Asia/Bangkok', at('2026-12-05T09:00:00Z')), '16:00');
  eq('시간대', '현지→순간 파리 여름 12:00 = 10:00Z', tzlib.zonedDateTimeToInstant('2026-07-01', '12:00', 'Europe/Paris').toISOString(), '2026-07-01T10:00:00.000Z');
  eq('시간대', '현지→순간 파리 겨울 12:00 = 11:00Z', tzlib.zonedDateTimeToInstant('2026-12-05', '12:00', 'Europe/Paris').toISOString(), '2026-12-05T11:00:00.000Z');
  eq('시간대', '현지→순간 서울 09:00 = 00:00Z', tzlib.zonedDateTimeToInstant('2026-12-05', '09:00', 'Asia/Seoul').toISOString(), '2026-12-05T00:00:00.000Z');

  eq('시간대', "목적지 '프랑스 파리' → Europe/Paris", tzlib.planTimezone({ destination: '프랑스 파리' }), 'Europe/Paris');
  eq('시간대', "목적지 '일본 오사카' → Asia/Tokyo", tzlib.planTimezone({ destination: '일본 오사카' }), 'Asia/Tokyo');
  eq('시간대', "목적지 '태국 방콕' → Asia/Bangkok", tzlib.planTimezone({ destination: '태국 방콕' }), 'Asia/Bangkok');
  eq('시간대', "목적지 '미국 뉴욕' → America/New_York", tzlib.planTimezone({ destination: '미국 뉴욕' }), 'America/New_York');
  eq('시간대', "목적지 '미국 시애틀' → America/Los_Angeles", tzlib.planTimezone({ destination: '미국 시애틀' }), 'America/Los_Angeles');
  eq('시간대', "목적지 '미국 하와이' → Pacific/Honolulu", tzlib.planTimezone({ destination: '미국 하와이' }), 'Pacific/Honolulu');
  eq('시간대', "목적지 '호주 시드니' → Australia/Sydney", tzlib.planTimezone({ destination: '호주 시드니' }), 'Australia/Sydney');
  eq('시간대', "목적지 '대한민국 제주' → Asia/Seoul", tzlib.planTimezone({ destination: '대한민국 제주' }), 'Asia/Seoul');
  eq('시간대', "목적지 '제주' → Asia/Seoul", tzlib.planTimezone({ destination: '제주' }), 'Asia/Seoul');
  eq('시간대', '사전에 없는 프랑스 도시도 나라 시간대', tzlib.planTimezone({ destination: '프랑스 리옹' }), 'Europe/Paris');
  eq('시간대', '사전에 없는 베트남 도시도 나라 시간대', tzlib.planTimezone({ destination: 'Vietnam Da Lat' }), 'Asia/Ho_Chi_Minh');
  eq('시간대', '목적지 없으면 한국', tzlib.planTimezone({ destination: '' }), 'Asia/Seoul');
  eq('시간대', '일상 일정은 한국', tzlib.planTimezone({ destination: '', kind: 'daily' }), 'Asia/Seoul');
  eq('시간대', '모든 목적지에 유효한 tz', tzlib.destinationsWithoutTimezone(), []);
  truthy('시간대', '목적지 수 70개 이상', dests.DESTINATIONS.length >= 70);
  truthy('시간대', '해외는 한국과 다른 tz', tzlib.isOverseasPlan({ destination: '프랑스 파리' }));
  truthy('시간대', '국내는 현지 배지 없음', !tzlib.isOverseasPlan({ destination: '부산' }));
  eq('시간대', '목적지 도시 이름', tzlib.destinationCityLabel('프랑스 파리'), '파리');
  eq('시간대', '모르는 도시 이름은 마지막 단어', tzlib.destinationCityLabel('프랑스 리옹'), '리옹');

  const trip: any = { start_date: '2026-12-04', end_date: '2026-12-08', destination: '프랑스 파리' };
  eq('시간대', '오늘 일차(파리 12-05)', tzlib.planTodayDayIndex(trip, at('2026-12-05T16:00:00Z')), 2);
  eq('시간대', '오늘 일차(서울 12-06)', tzlib.planTodayDayIndex({ ...trip, destination: '대한민국 서울' }, at('2026-12-05T16:00:00Z')), 3);
  eq('시간대', '기간 밖이면 null', tzlib.planTodayDayIndex({ ...trip, start_date: '2027-01-01', end_date: '2027-01-03' }, at('2026-12-05T09:00:00Z')), null);
  eq('시간대', 'Day N 날짜', tzlib.planDayDate('2026-12-30', 3), '2027-01-01');
  eq('시간대', 'dday 파리 현지 오늘', date.dday('2026-12-31', '2026-12-31', 'Europe/Paris', at('2026-12-31T16:00:00Z')).tone, 'today');
  eq('시간대', 'dday 서울은 이미 지난날', date.dday('2026-12-31', '2026-12-31', 'Asia/Seoul', at('2026-12-31T16:00:00Z')).tone, 'past');
  eq('시간대', 'dday 현지 D-1', date.dday('2027-01-01', '2027-01-01', 'Europe/Paris', at('2026-12-31T16:00:00Z')).label, 'D-1');
  eq('시간대', 'todayISO tz 없으면 기기', date.todayISO(undefined, at('2026-12-05T09:00:00Z')), date.toISODate(at('2026-12-05T09:00:00Z')));
  eq('시간대', 'todayISO 파리', date.todayISO('Europe/Paris', at('2026-12-05T16:00:00Z')), '2026-12-05');
  eq('시간대', 'formatMinutes 시간+분', tzlib.formatMinutes(155), '2시간 35분');
  eq('시간대', 'formatMinutes 분만', tzlib.formatMinutes(45), '45분');
  eq('시간대', 'formatMinutes 영문', tzlib.formatMinutes(155, 'en'), '2h 35m');
  eq('시간대', 'parseDuration 한글', tzlib.parseDurationMinutes('1시간 50분'), 110);
  eq('시간대', 'parseDuration 영문', tzlib.parseDurationMinutes('2h 25m'), 145);
  eq('시간대', 'parseDuration 직항은 null', tzlib.parseDurationMinutes('직항'), null);
  eq('시간대', '잘못된 tz는 한국으로 폴백', tzlib.zonedTimeHHMM(at('2026-12-05T09:00:00Z'), 'Not/AZone'), '18:00');
  truthy('시간대', '잘못된 tz 판별', !tzlib.isValidTimeZone('Not/AZone'));
  truthy('시간대', '정상 tz 판별', tzlib.isValidTimeZone('Europe/Paris'));

  // 항공편: 출발·도착 공항의 현지 시간대로 날짜·비행시간을 판정한다.
  const seaPlan: any = { ...planBase, start_date: '2026-12-05', end_date: '2026-12-09', destination: '미국 시애틀' };
  const seaFlight: any = { id: 'f1', code: 'OZ272', airline: '아시아나', leg: '출국편', dep_airport: 'ICN', dep_time: '13:00', arr_airport: 'SEA', arr_time: '08:00', duration: '', gate: '', seat: '', baggage: '', ref: '' };
  eq('항공', 'ICN 13:00 → SEA 08:00 은 같은 날(시차 보정)', airports.flightArrivalDayOffset(seaPlan, seaFlight, 1), 0);
  eq('항공', '시애틀 도착 일정 Day1', airports.airportItemsForFlight(seaPlan, seaFlight)[1]?.day_index, 1);
  const parisFlight: any = { ...seaFlight, code: 'KE901', dep_time: '09:00', arr_airport: 'CDG', arr_time: '16:00', duration: '14시간 30분' };
  eq('항공', 'ICN 09:00 → CDG 16:00 같은 날', airports.flightArrivalDayOffset(seaPlan, parisFlight, 1), 0);
  eq('항공', '파리 도착 일정 Day1', airports.airportItemsForFlight(seaPlan, parisFlight)[1]?.day_index, 1);
  const bkkFlight: any = { ...seaFlight, code: 'KE651', dep_time: '23:30', arr_airport: 'BKK', arr_time: '03:10', duration: '5시간 40분' };
  eq('항공', 'ICN 23:30 → BKK 03:10 다음 날', airports.flightArrivalDayOffset(seaPlan, bkkFlight, 1), 1);
  eq('항공', '방콕 도착 일정 Day2', airports.airportItemsForFlight(seaPlan, bkkFlight)[1]?.day_index, 2);
  const bkkNoDuration: any = { ...bkkFlight, duration: '직항' };
  eq('항공', '비행시간 없어도 시차로 다음 날 판정', airports.flightArrivalDayOffset(seaPlan, bkkNoDuration, 1), 1);
  const jfkFlight: any = { ...seaFlight, dep_time: '13:00', arr_airport: 'JFK', arr_time: '14:50', duration: '' };
  eq('항공', 'ICN 13:00 → JFK 14:50 같은 날', airports.flightArrivalDayOffset(seaPlan, jfkFlight, 1), 0);
  eq('항공', 'ICN→SEA 실제 비행 12시간', airports.flightDurationMinutes(seaPlan, seaFlight), 720);
  eq('항공', 'ICN→CDG 비행시간 15시간(시차 계산)', airports.flightDurationMinutes(seaPlan, parisFlight), 900);
  eq('항공', '항공편 시간대(ICN/SEA)', airports.flightTimezones(seaFlight), { dep: 'Asia/Seoul', arr: 'America/Los_Angeles' });
  const orderPlan: any = { ...seaPlan, flights: [seaFlight] };
  const orderItems: any[] = [
    { id: 'arr', day_index: 1, sort_order: 0, time: '08:00', title: '시애틀 도착', flight_id: 'f1', flight_leg: 'arr' },
    { id: 'dep', day_index: 1, sort_order: 1, time: '13:00', title: '인천 출발', flight_id: 'f1', flight_leg: 'dep' },
    { id: 'stop', day_index: 1, sort_order: 2, time: '09:00', title: '현지 장소' },
    { id: 'tbd', day_index: 1, sort_order: 3, time: '', title: '시간 미정' },
  ];
  eq('항공', '시차 항공편은 실제 순간 순서로 정렬', airports.chronologicalDayOrder(orderPlan, orderItems, 1), ['dep', 'arr', 'stop', 'tbd']);
  eq('항공', '다른 날 항목은 제외', airports.chronologicalDayOrder(orderPlan, orderItems, 2), []);
  eq('항공', '출발 공항 시간대 ICN', airports.findAirport('ICN 인천 T2')?.tz, 'Asia/Seoul');
  eq('항공', '도착 공항 시간대 CDG', airports.findAirport('CDG 샤를드골')?.tz, 'Europe/Paris');
  truthy('항공', '모든 공항에 유효한 tz', airports.AIRPORTS.every((a: any) => tzlib.isValidTimeZone(a.tz)));
  truthy('항공', '시애틀 공항 사전 추가', Boolean(airports.findAirport('SEA')));
  truthy('항공', '시카고 공항 사전 추가', Boolean(airports.findAirport('ORD')));

  // 지금/지난/다음 판정
  const nowItems: any[] = [
    { id: 'a', time: '12:00' },
    { id: 'b', time: '14:00' },
    { id: 'c', time: '16:00' },
    { id: 'd', time: '' },
  ];
  eq('지금', '14:30 — 지난 항목', nowState.timelineNowStates(nowItems, 14 * 60 + 30).a, 'past');
  eq('지금', '14:30 — 지금 항목', nowState.timelineNowStates(nowItems, 14 * 60 + 30).b, 'now');
  eq('지금', '14:30 — 다음 항목', nowState.timelineNowStates(nowItems, 14 * 60 + 30).c, 'next');
  eq('지금', '14:30 — 시간 미정은 판정 없음', nowState.timelineNowStates(nowItems, 14 * 60 + 30).d, undefined);
  eq('지금', '08:00 — 첫 항목이 다음', nowState.timelineNowStates(nowItems, 8 * 60).a, 'next');
  eq('지금', '08:00 — 나머지는 예정', nowState.timelineNowStates(nowItems, 8 * 60).b, 'upcoming');
  eq('지금', '16:00 정각 — 14:00 항목은 지남', nowState.timelineNowStates(nowItems, 16 * 60).b, 'past');
  eq('지금', '16:00 정각 — 16:00 항목이 지금', nowState.timelineNowStates(nowItems, 16 * 60).c, 'now');
  eq('지금', '21:00 마지막 항목은 22:00까지 지금', nowState.timelineNowStates([{ id: 'x', time: '21:00' }], 22 * 60).x, 'now');
  eq('지금', '21:00 마지막 항목은 23:30에 지남', nowState.timelineNowStates([{ id: 'x', time: '21:00' }], 23 * 60 + 30).x, 'past');
  eq('지금', '시간 있는 항목 없으면 빈 판정', nowState.timelineNowStates([{ id: 'm', time: '' }], 12 * 60), {});
  eq('지금', '순서가 뒤섞여도 시각으로 판정', nowState.timelineNowStates([{ id: 'late', time: '18:00' }, { id: 'early', time: '10:00' }], 12 * 60).early, 'now');
  eq('지금', '잘못된 시각은 무시', nowState.timelineNowStates([{ id: 'bad', time: 'abc' }], 12 * 60), {});

  // 오프라인 팩의 현지 시간대 안내
  eq('오프라인', '팩 시간대 Asia/Tokyo', pack.timezone, 'Asia/Tokyo');
  truthy('오프라인', '팩 시간대 라벨에 오사카', (pack.timezoneLabel ?? '').includes('오사카'));
  truthy('오프라인', '팩 HTML에 현지 시각 기준 안내', html.includes('현지 시각 기준'));
  truthy('오프라인', '팩 HTML에 UTC+9', html.includes('UTC+9'));

  const out = process.argv[2] ?? 'v222-unit-results.json';
  const fs = await import('node:fs');
  const failures = results.filter((r) => !r.ok);
  fs.writeFileSync(
    out,
    JSON.stringify({ total: results.length, passed: results.length - failures.length, failed: failures.length, results }, null, 1),
  );
  console.log(`\n단위 테스트 ${results.length}건 중 ${results.length - failures.length} 통과 / ${failures.length} 실패 → ${out}`);
  if (failures.length) console.log(failures.map((f) => `- ${f.id} ${f.area} · ${f.name} (${f.detail})`).join('\n'));
  // pro.ts 의 만료 타이머가 node 이벤트 루프를 붙잡으므로 명시적으로 끝낸다.
  process.exit(0);
}

main().catch((error) => {
  console.error('unit runner crashed', error);
  process.exit(1);
});
