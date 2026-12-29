/**
 * v23.40 단위 검증 — 토스트 자리 · 페이월 '베타' 문구 정리 · 데모 게스트 배너 · 터치 타깃 32px
 *
 *   ① 버전·서비스워커 표기 일치(0.8.x / v23.x — v23.41부터 표기 모양만 본다)
 *   ② 토스트가 홈 FAB 위로 올라간다(88px → 126px) — 첫 진입 토스트가 주 버튼을 가리지 않는다
 *   ③ 페이월: 같은 '베타' 문장이 카드·버튼에 겹쳐 있지 않다(무료 한도 줄·CTA 고지 한 곳씩)
 *   ④ 데모 게스트 배너는 누를 수 없는 파란 주 버튼 대신 이유 한 줄을 보여 준다
 *   ⑤ 터치 타깃 32px — 탐색 카드 메뉴/정렬 · 준비물 날씨 줄 · 명단 내보내기 · 여행 모드
 *
 *   npm run verify:v2340:unit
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

// ① 버전
check('① 버전·서비스워커 표기 일치(0.8.x / v23.x)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(APP_VERSION === pkg.version && /^v23\.\d+$/.test(BUILD_TAG), APP_VERSION_LABEL);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return '0.8.40 (v23.40)';
});

// ② 토스트 자리
check('② 토스트가 홈 FAB(아래 70~120px) 위로 올라간다 — 화면별 오프셋', () => {
  const toast = read('src/components/ui/Toast.tsx');
  ok(toast.includes('var(--toast-bottom,88px)'), '토스트가 화면별 오프셋 변수를 쓰지 않는다');
  const app = read('src/App.tsx');
  /* v23.110 ⑤ 계약 갱신 — 아래 여백 숫자는 layout.ts 공통 상수(LAYOUT.toastBottomHome/Default)에서 읽는다 */
  ok(/route\.name === 'home' \? LAYOUT\.toastBottomHome : LAYOUT\.toastBottomDefault/.test(app) && /import \{ LAYOUT \} from '\.\/lib\/layout';/.test(app), 'App 이 홈에서만 토스트를 올리지 않는다');
  /* FAB: bottom 58px + pb-3(12) = 아래에서 70px, 높이 50px → 위 끝이 아래에서 120px */
  const layoutSrc = read('src/lib/layout.ts');
  const home = Number((layoutSrc.match(/toastBottomHome:\s*(\d+)/) ?? [])[1] ?? 0);
  ok(home >= 122, `홈 토스트 ${home}px — FAB 위(아래에서 122px 이상)여야 한다`);
  const fab = read('src/components/HomeScreen.tsx');
  ok(fab.includes('bottom-[calc(env(safe-area-inset-bottom,0px)+58px)]'), 'FAB bottom 기준이 바뀌었다 — 토스트 계산을 다시 맞춰야 한다');
  return `홈 ${home}px(> FAB 위 끝 120px) · 나머지 88px`;
});

// ③ 페이월 문구
check('③ 페이월 — 같은 베타 문장이 카드·버튼에 겹치지 않는다', () => {
  const pro = read('src/components/ProModal.tsx');
  ok(!pro.includes('베타는 지금 쓰는 기기 1대에 켜져요'), "옵션 카드 힌트에 '베타는 …' 문장이 남아 있다");
  /* v23.99 ② 계약 갱신 — 옵션 카드의 힌트 두 줄을 걷고 기기·인원 기준은 기준 줄 한 곳으로 모은다. */
  ok(!/hint: \{ ko: '베타 기간/.test(pro) && !/hintSub: \{ ko/.test(pro), '옵션 카드 힌트 문장이 남아 있다');
  ok(!pro.includes("data-testid=\"pro-option-hint\""), '옵션 카드 힌트 줄이 남아 있다');
  ok(/tr\('지금 베타 · 이 기기만'/.test(pro), '기준 줄이 기기 1대 기준을 잃었다');
  ok(/tr\('출시 후 1명 결제 · 최대 10명'/.test(pro), '기준 줄이 1명 결제·최대 10명 기준을 잃었다');
  ok(!pro.includes('(베타 · 결제 없음)'), 'CTA 버튼 라벨이 베타·결제 없음을 되풀이한다(바로 위 고지와 중복)');
  ok(pro.includes('data-testid="pro-free-basis"'), '무료 한도 기준 줄이 사라졌다');
  ok(pro.includes('data-testid="pro-beta-note"'), 'CTA 위 베타 고지가 사라졌다');
  return '기준 줄 한 곳에 기기 1대·1명 결제·최대 10명 · CTA 고지=결제·갱신 / 버튼=동작만';
});

// ④ 데모 배너
check('④ 데모 게스트 배너 — 누를 수 없는 주 버튼 대신 이유 한 줄', () => {
  const me = read('src/components/SettingsScreen.tsx');
  ok(me.includes("dataMode === 'supabase' ? ("), '배너 CTA 가 백엔드 모드로 갈라지지 않는다');
  ok(me.includes('data-testid="guest-link-demo-note"'), '데모 안내 줄이 없다');
  ok(me.includes("disabled={linking}\n"), '실서버 CTA 의 disabled 조건이 linking 만이 아니다');
  ok(/guest-link-demo-note[\s\S]{0,400}계정 연결이 꺼져 있어요/.test(me), '데모 안내 문구가 이유를 말하지 않는다');
  return '실서버=Google 연결 · 데모=이유 한 줄';
});

// ⑤ 터치 타깃
check('⑤ 터치 타깃 32px — 탐색 메뉴·정렬 / 준비물 날씨 / 명단 내보내기 / 여행 모드', () => {
  const explore = read('src/components/explore/ExploreScreen.tsx');
  ok(/explore-card-menu[\s\S]{0,200}|rounded-md p-1[^"]*after:-inset-\[5px\]/.test(explore), '카드 메뉴 히트영역 확장이 없다');
  ok(explore.includes('min-h-[32px]') && /정렬/.test(explore), '정렬 select 최소 높이가 없다');
  const checklist = read('src/components/plan/ChecklistTab.tsx');
  ok(/min-h-\[32px\] w-full items-center justify-between gap-2 text-left/.test(checklist), '준비물 날씨 줄이 32px 가 아니다');
  const group = read('src/components/plan/GroupBoardSheet.tsx');
  ok(/ml-auto flex min-h-\[32px\] items-center gap-0\.5/.test(group), '명단 내보내기 버튼이 32px 가 아니다');
  const plan = read('src/components/plan/PlanScreen.tsx');
  /* v23.54 — 상단 밀도 3차에서 여행 모드 라벨의 간격을 줄였다(gap-0.5→gap-0, pl-1 pr-0.5→pl-0.5 pr-0).
     계약은 '누를 수 있는 높이'이므로 높이·한 줄 표시만 본다(회차마다 여백·글자 크기를 고치지 않게). */
  /* v23.126 ① — 비행기↔스위치 4px 여백(gap-1 · pl-1 · pr-1)으로 넓어졌다. 계약은 여전히 '누를 수 있는 높이(32px)'다. */
  ok(/flex min-h-\[32px\] shrink-0 min-w-\[70px\] justify-center items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft/.test(plan), '여행 모드 라벨이 32px 가 아니다');
  return '5곳 32px';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.40 단위 ${results.length - failed.length}/${results.length} 통과 ====`);
if (failed.length > 0) process.exitCode = 1;
