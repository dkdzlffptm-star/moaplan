/**
 * v23.44 단위 검증 — ① 게스트 저장 안내를 첫 진입 토스트 1회로 ② 페이월 '지금/출시 후' 기준 줄
 *   ③ 타임라인 예산 요약 접이식 1줄 ④ 마이 백업 '가져오기' 위치 안내 + 버전 표기
 *
 *   ① 버전·서비스워커 표기 일치(0.8.44 / v23.44 · 세 곳)
 *   ② 게스트는 상시 배너 없이 첫 진입 토스트 한 번 — 데모·계정은 그대로, 브라우저당 1회, ko/en
 *   ③ 타임라인 요약은 한 줄 — 칩·꺾쇠가 첫 줄에 있고 상세는 접힌 상태(기본 hidden)
 *   ④ 페이월 기준 줄 — 비교표 머리 바로 위, 3,900원은 '출시 후' 맥락에서만
 *   ⑤ 마이 › 고급 — 백업·복원 사이에 '가져오기 위치' 한 줄
 *   ⑥ 무료 원칙 불변 — 이번 변경이 새 유료 게이트/결제를 만들지 않았다
 *
 *   npm run verify:v2344:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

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

/* ① */
check('① 버전·서비스워커 표기 일치(형식 · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  /* v23.45 — 버전 리터럴 대신 '형식 + 세 곳 일치'를 본다(회차마다 이 줄을 고치지 않게). */
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 게스트는 상시 배너 대신 첫 진입 토스트 1회', () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(/const guestLive = dataMode !== 'demo' && user\.is_guest;/.test(home), 'guestLive 분기 없음');
  /* 배너 렌더 조건에 게스트 제외가 붙어야 한다 */
  const guideLine = home.split('data-testid="start-guide"')[0]?.split('\n').slice(-12).join('\n') ?? '';
  ok(/!guestLive/.test(guideLine), `배너가 게스트에게도 그려진다: ${guideLine.slice(-200)}`);
  /* 데모·계정 문구는 그대로 남는다 */
  ok(/데모 · 이 브라우저에만 저장/.test(home), '데모 표시 문구가 사라졌다');
  ok(/계정에 자동 저장 · 기기 바꿔도 그대로 열려요/.test(home), '계정 저장 문구가 사라졌다');
  /* 브라우저당 1회 플래그 + 첫 진입 토스트 문구(ko/en) */
  ok((home.match(/localStorage\.setItem\('moaplan\.storeNotice\.v1'/g) ?? []).length === 1, 'storeNotice 플래그를 쓰는 곳이 한 곳이 아니다');
  ok(/localStorage\.getItem\('moaplan\.storeNotice\.v1'\)/.test(home), 'storeNotice 플래그를 읽지 않는다');
  ok(/이 브라우저에 저장돼요 · 기기를 바꾸려면 마이에서 백업·로그인/.test(home), '토스트 한국어 문구 없음');
  ok(/Saved in this browser · to switch devices, back up and sign in from My page/.test(home), '토스트 영문 문구 없음');
  ok(/duration: 6000/.test(home), '토스트 표시 시간(6초)이 없다');
  /* 1.2초 지연 — 로그인 화면의 '둘러보기' 토스트를 덮지 않게 */
  ok(/\}, 1200\)/.test(home), '첫 진입 토스트가 로그인 토스트와 겹친다(지연 없음)');
  /* 게스트는 배너의 PWA 안내를 잃지 않는다 — 하단 줄로 이동 */
  const footer = home.split('data-testid="home-store-footer"')[1]?.slice(0, 1200) ?? '';
  ok(/guestLive && !isStandalone\(\)/.test(footer), '게스트 PWA 안내가 하단으로 오지 않았다');
  ok(/data-testid="home-pwa-hint"/.test(footer), 'home-pwa-hint 가 하단에 없다');
  return '게스트=토스트 1회 · 데모/계정=배너 유지 · PWA 아이콘은 하단';
});

/* ③ */
check('③ 타임라인 예산 요약은 접이식 1줄', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/const \[budgetOpen, setBudgetOpen\] = useState\(false\)/.test(tl), '접힘 상태가 기본값 false 가 아니다');
  /* 상세(총 예산·기록된 지출)는 budgetOpen 조건 안에만 있다 */
  const detailAt = tl.indexOf('data-testid="timeline-budget-total"');
  ok(detailAt > 0, 'timeline-budget-total 없음');
  const before = tl.slice(0, detailAt);
  const guard = before.lastIndexOf('budgetOpen &&');
  ok(guard > 0, '상세 줄에 budgetOpen 조건이 없다');
  /* 칩은 첫 줄(요약 상자의 첫 div) 안에 있고, 편집 버튼보다 앞에 온다 */
  const chipAt = tl.indexOf('data-testid="budget-chip"');
  const editAt = tl.indexOf('data-testid="timeline-edit-toggle"');
  const summaryAt = tl.indexOf('data-testid="timeline-summary"');
  ok(summaryAt > 0 && chipAt > summaryAt && chipAt < editAt, '칩이 첫 줄 편집 버튼 앞에 있지 않다');
  /* 예전 둘째 줄(별도 div + mt-0.5) 구조가 남아 있지 않다 */
  ok(!/mt-0\.5 flex items-baseline justify-between gap-2 text-\[10\.5px\]/.test(tl), '옛 예산 둘째 줄 구조가 남았다');
  /* 꺾쇠 토글은 24px 보이는 원 + after 로 32px 히트영역 */
  const toggleStart = tl.lastIndexOf('<button', tl.indexOf('data-testid="timeline-budget-toggle"'));
  const toggle = tl.slice(toggleStart, tl.indexOf('data-testid="timeline-budget-toggle"') + 500);
  ok(/after:-inset-1/.test(toggle), '꺾쇠 히트영역 확장이 없다');
  ok(/aria-expanded=\{budgetOpen\}/.test(toggle), 'aria-expanded 없음');
  return '기본 접힘 · 칩은 첫 줄 · 상세는 펼칠 때만';
});

/* ④ */
check('④ 페이월 — "지금은 전부 무료 · 정식 출시 후 3,900원" 기준 줄', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-free-baseline"/.test(pro), '기준 줄이 없다');
  ok(/지금은 베타 기간 · 이 기기 1대에서 30일 체험/.test(pro) && /출시 후 1명 결제로 최대 10명 · 유료 전환 예정/.test(pro), '기준 줄 한국어 문구 불일치(v23.99 상태 두 줄 정리)');
  ok(/Beta period now · 30-day trial on this device/.test(pro) && /After launch: one payer, up to 10 people · paid plan/.test(pro), '기준 줄 영문 문구 불일치(v23.99 상태 두 줄 정리)');
  const baseAt = pro.indexOf('pro-free-baseline');
  /* v23.84 ④ — 접힌 비교표가 사라져 기준 줄은 '패스에서 열려요' 격자 위에 있다. */
  const headAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(baseAt > 0 && headAt > baseAt, '기준 줄이 패스 비교 격자 위에 있지 않다');
  /* 3,900원은 '출시 후'·'일정 1건' 맥락에서만 — 지금 값처럼 읽히는 자리는 없다 */
  const money = [...pro.matchAll(/[^\n]{0,60}3,900원[^\n]{0,30}/g)].map((m) => m[0].trim());
  ok(money.length <= 3, `3,900원 표기가 ${money.length}곳 — 화면이 시끄럽다`);
  for (const line of money) ok(/출시 후|일정 1건|정식/.test(line), `'출시 후' 맥락 없는 3,900원: ${line}`);
  ok(/price: \{ ko: '지금 무료'/.test(pro), '카드 가격이 무료가 아니다');
  return `${money.length}곳 모두 '출시 후/일정 1건' 맥락 · 표 머리 위`;
});

/* ⑤ */
check('⑤ 마이 — 백업·복원 카드가 상단(고급 밖)에 · 복원 버튼 1탭(v23.84 ①)', () => {
  const me = read('src/components/SettingsScreen.tsx');
  const i = me.indexOf('data-testid="me-backup-card"');
  ok(i > 0, 'me-backup-card 없음');
  const block = me.slice(i, i + 5600); /* v23.106 ④ 3단계 체크리스트가 카드 안에 더해져 창을 넓힌다 */
  ok(/백업 파일에서 복원/.test(block) && /백업 파일 저장/.test(block), '저장·복원 두 버튼을 말하지 않는다');
  ok(/data-testid="me-backup-export"/.test(block) && /data-testid="me-restore-file"/.test(block), '저장·복원 버튼 testid 없음');
  const advAt = me.indexOf('data-testid="me-advanced"');
  ok(advAt > i, '백업·복원 카드가 고급보다 위(상단)에 있지 않다');
  return '마이 상단 백업·복원 카드 · 복원 1탭 · 고급 밖';
});

/* ⑥ */
check('⑥ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(!/usePro|requirePro|paywall/i.test(tl), '타임라인이 유료 게이트를 건다');
  const pro = code('src/components/ProModal.tsx');
  ok(!/card_number|cardNumber|CVC|orderId|requestPayment|imp_uid/.test(pro), '결제 수단 코드가 생겼다');
  const home = code('src/components/HomeScreen.tsx');
  ok(!/GoogleMaps|NEXT_PUBLIC_MAP_KEY/.test(home), '유료 지도 키가 홈에 들어왔다');
  return '타임라인·페이월·홈 모두 무료 범위 그대로';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2344 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
