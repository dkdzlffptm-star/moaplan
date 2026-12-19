/**
 * v23.57 단위 검증 — 지도 탭 ↔ 실제 지도 일치 · 빈 화면 안내 중복 정리 · '기다리지 않기' 뒤 메뉴 펼침 ·
 *                    페이월 5행 상세표 가독성(가림·줄바꿈) · 버전·서비스워커 일치
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.57)
 *   ② MapProviderSwitch — 활성 표시는 **실제 그려진 지도**(active) · 대체된 탭은 '대체' 표시 · 저장된 선택은 보존
 *   ③ 세 지도 화면(RouteMap·MapPickerSheet·PlaceFullMap)이 active={activeMap} 를 넘긴다
 *   ④ TimelineTab — 헤더 말풍선(live-hint)이 떠 있는 동안 빈 화면 한 줄(live-hint-empty)을 그리지 않는다
 *   ⑤ PlaceSheet — '기다리지 않기'가 곧바로 '기타 입력 방식' 메뉴를 펼친다
 *   ⑥ ProModal — 5행 표를 펼치면 고정 CTA 뒤로 숨지 않게 스크롤 · 잘 보이는 문구(줄바꿈)
 *   ⑦ 무료 원칙·보류 항목 불변 · v2356 계약 유지
 *   ⑧ 하네스/계약 — v23.57 화면 검사·라이브 검사가 새 계약(data-map-drawn·data-map-substituted)을 본다
 *
 *   npm run verify:v2357:unit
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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.83$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.83', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② MapProviderSwitch — 활성 표시가 저장된 선택이 아니라 실제 그려진 지도를 따른다', () => {
  const s = code('src/components/map/MapProviderSwitch.tsx');
  ok(/active\?:\s*MapChoice \| null;/.test(s), 'active(실제 그려진 지도) prop 이 없다');
  ok(/const drawn: MapChoice = active \?\? choice;/.test(s), '드로잉 지도 판별(drawn)이 없다');
  ok(/const substituted = active !== null && active !== choice;/.test(s), '대체 판별이 없다');
  ok(/const shown = drawn === tab\.key;/.test(s), '탭 활성 표시가 drawn 을 따르지 않는다(구글맵 활성 + OSM 화면 재발)');
  ok(/aria-pressed=\{shown\}/.test(s), 'aria-pressed 가 drawn 을 따르지 않는다');
  ok(/data-map-tab-state=\{shown \? 'active' : replaced \? 'fallback' : 'idle'\}/.test(s), '탭 상태 속성이 없다');
  ok(/data-map-drawn=\{active \?\? ''\}/.test(s) && /data-map-substituted=\{substituted \? '1' : '0'\}/.test(s), '그룹 상태 속성이 없다');
  ok(/\{tr\('대체', 'alt'\)\}/.test(s), "'대체' 표시가 없다");
  ok(/지금은 기본 지도로 보여 주고 있어요/.test(s), '대체된 탭의 읽기 이름이 없다');
  ok(/onClick=\{\(\) => setChoice\(tab\.key\)\}/.test(s), '탭을 누르면 선택값을 저장하는 동작이 사라졌다');
  return "drawn·substituted · '대체' 표시(aria-label 포함)";
});

/* ③ */
check('③ 세 지도 화면이 실제 지도 상태(activeMap)를 전환 탭에 넘긴다', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/<MapProviderSwitch overseas=\{overseas\} active=\{activeMap\} \/>/.test(rm), 'RouteMap 이 active 를 넘기지 않는다');
  const pick = code('src/components/map/MapPickerSheet.tsx');
  ok(/active=\{activeMap\}/.test(pick), 'MapPickerSheet 이 active 를 넘기지 않는다');
  const full = code('src/components/map/PlaceFullMap.tsx');
  ok(/active=\{activeMap\}/.test(full), 'PlaceFullMap 이 active 를 넘기지 않는다');
  for (const [file, text] of [
    ['RouteMap', rm],
    ['MapPickerSheet', pick],
    ['PlaceFullMap', full],
  ] as const) {
    ok(/onProvider=\{setActiveMap\}/.test(text), `${file}: 지도 → activeMap 보고가 없다`);
  }
  return 'RouteMap · MapPickerSheet · PlaceFullMap = onProvider → activeMap → 탭';
});

/* ④ */
check('④ TimelineTab — 헤더 말풍선이 떠 있는 동안 빈 화면 한 줄을 겹쳐 그리지 않는다', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/hintOpen\?: boolean;/.test(tl), 'hintOpen prop 이 없다');
  ok(/hintOpen = false,/.test(tl), '기본값이 없다');
  const at = tl.indexOf('data-testid="live-hint-empty"');
  ok(at > 0, '빈 화면 한 줄이 사라졌다(닫은 뒤에는 보여야 한다)');
  const before = tl.slice(Math.max(0, at - 700), at);
  ok(/\{!hintOpen && \(/.test(before), 'hintOpen 일 때 숨기는 조건이 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/hintOpen=\{liveHintOpen\}/.test(ps), 'PlanScreen 이 말풍선 상태를 넘기지 않는다');
  ok(/data-testid="live-hint"/.test(ps) && /data-testid="live-hint-close"/.test(ps), 'v2355 말풍선 계약이 사라졌다');
  return '말풍선 열림 → 빈 화면 한 줄 숨김 · 닫으면 표시(v2355 계약 유지)';
});

/* ⑤ */
check("⑤ PlaceSheet — '기다리지 않기'가 곧바로 '기타 입력 방식' 메뉴를 펼친다", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  const at = ps.indexOf('data-testid="place-name-wait-skip"');
  ok(at > 0, '대기 건너뛰기 버튼이 없다');
  const block = ps.slice(Math.max(0, at - 500), at);
  ok(/setNameWaitSkipped\(true\);\s*\n\s*setMoreInputOpen\(true\);/.test(block), "'기다리지 않기'가 메뉴를 펼치지 않는다");
  ok(/data-testid="place-more-input-menu"/.test(ps), '기타 입력 방식 메뉴가 없다');
  ok(/zeroResults && moreInputOpen && !linkOpen \? \(/.test(ps), '0건 + 메뉴 열림에서만 메뉴를 그리는 조건이 바뀌었다');
  ok(/if \(moreInputOpen\) setMoreInputOpen\(false\);/.test(ps), '검색어를 바꾸면 메뉴가 접히는 동작이 사라졌다');
  return "'기다리지 않기' → 0건 화면 + 4줄 메뉴 펼침";
});

/* ⑥ */
check('⑥ ProModal — 5행 상세표를 펼치면 고정 CTA 뒤로 숨지 않는다(가독성)', () => {
  const pm = code('src/components/ProModal.tsx');
  const at = pm.indexOf('data-testid="pro-compare-toggle"');
  ok(at > 0, '5행 비교표 토글이 없다');
  const block = pm.slice(at - 300, at + 900);
  ok(/style=\{\{ scrollMarginBottom: 172 \}\}/.test(block), '고정 CTA 높이만큼 scroll-margin 이 없다');
  ok(/onToggle=\{\(e\) => \{/.test(block), '펼칠 때 스크롤하는 처리(onToggle)가 없다');
  ok(/el\.scrollIntoView\(\{ block: 'end'/.test(block), 'scrollIntoView(block: end) 가 없다');
  ok(/CSV·PDF·복사/.test(pm), "팀 패스 칸 문구가 360px 에서 한 줄로 읽히는 형태가 아니다");
  ok(/break-keep pr-1 font-semibold leading-snug text-ink-soft/.test(pm), '항목 이름 칸이 단어 중간에서 끊긴다(keep-all 없음)');
  ok(/data-testid="pro-compare-glance"/.test(pm) && /data-testid="pro-pass-unlocks"/.test(pm), '경계 카드(기준 줄·2열 칸)가 사라졌다');
  /* v23.43 ④ — 금액은 화면에 한 번(기준 줄). 표·카드에서 3,900원을 되풀이하지 않는다. */
  const money = [...pm.matchAll(/3,900원/g)].map((m) => m[0]);
  ok(money.length <= 2, `3,900원 표기가 ${money.length}곳`);
  ok(/3,900원/.test(pm.slice(pm.indexOf('data-testid="pro-free-baseline"') - 200, pm.indexOf('data-testid="pro-free-baseline"') + 400)), '기준 줄에서 3,900원이 사라졌다');
  return 'scroll-margin 172 + onToggle scrollIntoView · CSV·PDF·복사 · break-keep';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v2356 계약 유지', () => {
  const touched = [
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/map/MapPickerSheet.tsx',
    'src/components/map/PlaceFullMap.tsx',
    'src/components/map/MapProviderSwitch.tsx',
    'src/components/ProModal.tsx',
  ];
  for (const file of touched) {
    const text = read(file);
    ok(!/service_role|SERVICE_ROLE/.test(text), `${file}: service_role 이 들어왔다`);
    ok(!/guestMigrat|transferGuestPlan|moveGuestPlans|카카오 승계/.test(text), `${file}: 게스트 자동 이관이 들어왔다`);
    ok(!/paymentRequest|아임포트|포트원|tossPayments/i.test(text), `${file}: 실결제 연동이 들어왔다`);
    ok(!/transitRoute|대중교통 경로 계산|demoCompanion|지출 시드/.test(text), `${file}: 보류 항목이 들어왔다`);
  }
  const copy = code('src/lib/mapCopy.ts');
  ok(/fallbackWhy/.test(copy), 'v2356 ③ 폴백 이유 줄이 사라졌다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/'위치 공유'/.test(tl), "v2356 ② '위치 공유' 낱말이 사라졌다");
  const pm = code('src/components/ProModal.tsx');
  ok(/pro-pass-unlocks/.test(pm), 'v23.83 ③ 무료 한도 → 팀 패스 2열 칸이 사라졌다');
  return '무료 API 만 · 실결제 0 · 자동 이관 0 · 보류 항목 0 · v2356 계약 유지';
});

/* ⑧ */
check('⑧ v23.57 화면·라이브 검사가 새 계약(지도 탭 상태·메뉴 자동 펼침·5행 가림)을 본다', () => {
  const screen = code('scripts/v2357-check.mjs');
  ok(/data-map-substituted/.test(screen), '화면 검사가 대체 상태를 보지 않는다');
  ok(/data-map-tab-state/.test(screen), '화면 검사가 탭 상태를 보지 않는다');
  ok(/live-hint-empty/.test(screen), '화면 검사가 빈 화면 한 줄을 보지 않는다');
  ok(/pro-compare-toggle/.test(screen), '화면 검사가 5행 표를 펼쳐 보지 않는다');
  const live = code('scripts/v2357-live-shots.mjs');
  ok(/place-name-wait-skip/.test(live), "라이브 검사가 '기다리지 않기'를 누르지 않는다");
  ok(/place-more-input-menu/.test(live), "라이브 검사가 메뉴 자동 펼침을 보지 않는다");
  ok(/v23\.57/.test(live), '라이브 검사가 버전을 보지 않는다');
  return 'v2357-check(run) · v2357-live-shots(run) 계약 확인';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
if (failed.length > 0) process.exit(1);
