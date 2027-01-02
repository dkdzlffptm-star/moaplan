/**
 * v23.49 단위 검증 — 3자 외부 평가 후속 4건(전부 무료 범위)
 *   ① 추정 근거 한 줄 — 구간 툴팁·지도 안내가 '도보 시속 4km · 직선거리' 기준을 말한다
 *   ② 게스트 백업 유도 전진 — 장소 3곳 직후 / 공유 직전에 안내 1회(본 적 있으면 다시 없음)
 *   ③ 홈 정보 우선순위 — 새 일정(주 행동) · 일행 초대 라벨, AI 코스는 보조 한 줄
 *   ④ 무료 한도 수치 공개 + 정산 빈 상태 예시 — 홈 AI 배지·영수증 버튼에 숫자, 정산 빈 화면에 예시(시드 없음)
 *   ⑤ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음
 *
 *   npm run verify:v2349:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { AI_FREE_TRIES, RECEIPT_FREE_PER_PLAN, aiTriesLeft, receiptScansLeft } from '../src/lib/freeLimits';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const strip = (file: string) => code(file).replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '');

/* localStorage 대역 — 게스트 안내 '봤음' 기록을 실제 키로 확인한다. */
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

const guestNudge = await import('../src/lib/guestNudge');

/* ① */
check('① 버전·서비스워커 표기 일치(package.json 기준 · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  /* v23.50 — 버전 리터럴 대신 package.json 과 대조한다(회차마다 이 줄을 고치지 않게, v2348 ⑤ 와 같은 방식). */
  ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 구간 툴팁이 추정 근거(도보 시속 4km·직선거리)를 말한다', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/직선거리로 계산한 추정값이에요\(도보 시속 4km 기준\)/.test(tl), '툴팁에 시속 4km 근거가 없다');
  ok(/눌러서 실제 길찾기 열기/.test(tl), '툴팁에 길찾기 안내가 없다(v23.48 계약)');
  ok(/v23\.30/.test(read('src/lib/geo.ts')), '거리 문구 계약(v23.30) 주석이 사라졌다');
  return '툴팁 = 직선거리 추정값(도보 시속 4km 기준) + 실제 길찾기';
});

/* ③ */
check('③ 지도 안내 줄·구간 칩 툴팁도 같은 기준을 밝힌다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/직선거리 환산 어림값/.test(rm), '지도 하단 안내에 기준이 없다');
  ok(/직선거리 추정\(도보 시속 4km 기준\)/.test(rm), '지도 구간 칩 툴팁에 기준이 없다');
  ok(/번호 핀을 누르면 장소 정보/.test(rm), '지도 안내 문구가 통째로 바뀌었다(기존 안내 유지 필요)');
  return '지도 하단 = 직선거리·도보 시속 4km 어림 / 칩 툴팁 = 같은 기준';
});

/* ④ */
check('④ 장소 세기는 메모 핀·주소 없는 줄을 빼고 센다', () => {
  const items = [
    { id: '1', address: '오사카 성', lat: 34.68, memo_pin: false },
    { id: '2', address: '', lat: 34.69, memo_pin: false },
    { id: '3', address: '도톤보리', lat: null, memo_pin: false },
    { id: '4', address: '메모 핀 위치', lat: 34.7, memo_pin: true },
    { id: '5', address: '', lat: null, memo_pin: false },
  ] as any[];
  ok(guestNudge.countNudgePlaces(items) === 3, `3이어야 하는데 ${guestNudge.countNudgePlaces(items)}`);
  ok(guestNudge.GUEST_NUDGE_PLACES === 3, `기준 ${guestNudge.GUEST_NUDGE_PLACES}`);
  return '주소·좌표 있는 장소만 3곳(메모 핀·빈 줄 제외)';
});

/* ⑤ */
check('⑤ 게스트 3곳 → 1회 유도, 본 뒤·계정·2곳은 유도 없음', () => {
  store.clear();
  const two = [{ address: 'a' }, { address: 'b' }] as any[];
  const three = [{ address: 'a' }, { address: 'b' }, { address: 'c' }] as any[];
  ok(guestNudge.guestNudgeReason(true, two) === null, '2곳에서 유도가 나왔다');
  ok(guestNudge.guestNudgeReason(true, three) === 'places', '3곳에서 유도가 없다');
  ok(guestNudge.guestNudgeReason(false, three) === null, '계정 사용자에게 유도가 나왔다');
  ok(guestNudge.guestNudgeReason(true, two, { sharing: true }) === 'share', '공유 직전 유도가 없다');
  ok(store.getItem('moaplan.guestSaveNudge.v1') === null, '보기 전에 기록이 남았다');
  guestNudge.markGuestNudgeSeen();
  ok(store.getItem('moaplan.guestSaveNudge.v1') === 'done', '봤음 기록 키가 다르다');
  ok(guestNudge.guestNudgeReason(true, three) === null, '본 뒤에도 다시 유도된다');
  ok(guestNudge.guestNudgeReason(true, three, { sharing: true }) === null, '본 뒤 공유에서도 다시 유도된다');
  return '3곳 직후·공유 직전 1회 · 본 뒤 재노출 없음 · 계정 제외';
});

/* ⑥ */
check('⑥ 안내 시트는 열릴 때 봤음으로 남기고, 이유별 제목을 쓴다', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/if \(open\) markGuestNudgeSeen\(\)/.test(gs), '시트가 열릴 때 봤음 기록이 없다');
  ok(/reason === 'places'/.test(gs) && /reason === 'share'/.test(gs), '이유별 문구 분기가 없다');
  ok(/data-nudge=\{reason \?\? ''\}/.test(gs), 'data-nudge 표식이 없다');
  ok(/장소 3곳을 담았어요/.test(gs), '장소 3곳 문구가 없다');
  ok(/공유하기 전에/.test(gs), '공유 직전 문구가 없다');
  return '열림 → 봤음 기록 · places/share 제목 · data-nudge';
});

/* ⑦ */
check('⑦ 일정 화면이 장소 증가·공유 직전에 안내를 띄우고 공유를 이어 준다', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/countNudgePlaces\(items\)/.test(ps), '장소 수를 세지 않는다');
  ok(/prev < GUEST_NUDGE_PLACES && count >= GUEST_NUDGE_PLACES/.test(ps), '3곳을 넘는 순간에만 반응하는 조건이 없다');
  ok(/prev === null\) return/.test(ps), '첫 로딩(이미 3곳)을 걸러 내지 않는다');
  ok(/sharing: true/.test(ps), '공유 직전 분기가 없다');
  ok(/shareAfterNudge\.current = true/.test(ps) && /setShareOpen\(true\)/.test(ps), '공유 이어 열기가 없다');
  ok(/<GuestSaveSheet[\s\S]{0,160}open=\{saveNudge !== null/.test(ps), '시트 렌더가 없다');
  return '장소 증가 → places · 공유 직전 → share → 닫으면 공유 시트';
});

/* ⑧ */
check('⑧ 홈 — 새 일정이 주 행동, AI 코스는 보조 한 줄 · 초대는 라벨 버튼', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-start-primary"/.test(hs), '첫 화면 주 행동 카드가 없다');
  ok(/data-testid="home-start-new"/.test(hs) && /onClick=\{onNewPlan\}/.test(hs), '새 일정 버튼이 주 행동이 아니다');
  ok(/home-start-primary[\s\S]{0,600}home-quick-ai/.test(hs) === false, '주 행동 카드보다 AI 카드가 먼저다');
  ok(!/border-brand\/25 bg-gradient-to-br/.test(hs), 'AI 카드의 큰 그라데이션 변형이 남아 있다');
  ok(/data-testid="plan-share-quick"[\s\S]{0,400}일행 초대/.test(hs), '히어로 초대 버튼에 라벨이 없다');
  return '새 일정 카드 → AI 한 줄 · 히어로 초대 라벨';
});

/* ⑨ */
check('⑨ 무료 한도 숫자 공개 — 홈 AI 배지·영수증 버튼·한도 값 계약', () => {
  ok(AI_FREE_TRIES === 2 && RECEIPT_FREE_PER_PLAN === 3, `${AI_FREE_TRIES}/${RECEIPT_FREE_PER_PLAN}`);
  ok(aiTriesLeft('u-new', false) === 2, '새 계정 남은 AI 횟수가 2가 아니다');
  ok(receiptScansLeft('plan-new', false) === 3, '새 일정 남은 영수증이 3이 아니다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-ai-free-badge"/.test(hs), '홈 AI 배지 표식이 없다');
  ok(/무료 \$\{aiFreeLeft\}\/\$\{AI_FREE_TRIES\}회/.test(hs), '홈 배지에 무료 한도 숫자가 없다');
  const st = code('src/components/plan/SplitTab.tsx');
  ok(/data-testid="receipt-free-left"/.test(st), '영수증 무료 잔여 표식이 없다');
  ok(/무료 \$\{scansLeft\}\/\$\{RECEIPT_FREE_PER_PLAN\}장 남음/.test(st), '영수증 버튼에 숫자가 없다');
  return `AI ${AI_FREE_TRIES}회 · 영수증 ${RECEIPT_FREE_PER_PLAN}장을 화면에 숫자로`;
});

/* ⑩ */
check('⑩ 정산 빈 상태에 예시가 있다 — DB 시드 없이 화면 안내만 (v23.205: 예시 하나 66,000원 · 정적 45,000원 카드·중복 CTA 제거)', () => {
  const st = strip('src/components/plan/SplitTab.tsx');
  ok(/data-testid="split-empty"/.test(st), '빈 상태 상자가 없다');
  ok(/예시 · 3명이 66,000원/.test(st), '예시 숫자가 없다(v23.205 통일: 66,000원)');
  ok(/amount: 45000/.test(st) && /amount: 12000/.test(st) && /amount: 9000/.test(st), '예시 3건(45,000 + 12,000 + 9,000 = 66,000) 구성이 아니다');
  ok(/data-testid="split-demo-transfer"/.test(st) && /settleExpenses\(rows, people\)/.test(st), '예시 결과(송금 줄)·정산 함수가 없다');
  ok(!/예시 · 3명이 저녁 45,000원/.test(st), '옛 45,000원 정적 예시가 남았다');
  ok(!/split-empty-example-cta/.test(st) && !/split-empty-banner/.test(st), '첫 지출 CTA 중복(예시 옆 버튼·점선 배너)이 남았다');
  ok(!/data-testid="split-empty-add"/.test(st), '빈 상태 별도 첫 지출 버튼이 남았다(하단 고정 바 하나로 통일)');
  /* 시드 금지 — 빈 상태에서 지출을 만들어 넣는 코드가 없어야 한다(요청: DB 시드 없이 UI 안내). */
  const around = st.slice(Math.max(0, st.indexOf('split-empty') - 1200), st.indexOf('split-empty') + 2400);
  ok(!/db\.(addExpense|createExpense|seed)/.test(around), '빈 상태에서 지출을 시드하고 있다');
  return '예시 3명·66,000원 → 1인당 22,000원 · 시드 없음';
});

/* ⑪ */
check('⑪ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const files = [
    'src/lib/guestNudge.ts',
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
  ];
  const joined = files.map(code).join('\n');
  ok(!/VITE_GOOGLE_MAPS_API_KEY\s*\?\s*pay|checkout|결제하기|카드\s*등록/.test(joined), '결제·카드 등록 문구가 생겼다');
  ok(!/requirePro\(|isPaidFeature|paywallForced/.test(joined), '새 유료 게이트 함수가 생겼다');
  ok(!/fetch\('https?:\/\/(?!.*supabase)/.test(joined), '새 외부 유료 API 호출이 생겼다');
  return '새 유료 게이트·결제·카드 등록 0건';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.49 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
