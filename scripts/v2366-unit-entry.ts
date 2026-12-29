/**
 * v23.66 단위 검증 — v23.65 3자 외부 평가의 지적 5건을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.66 / v23.66)
 *   ② 지도 카드 오버레이 정리 — 폴백 고지를 지도 위(absolute)에서 안내문 첫 줄(흐름)로 내리고,
 *      `bg-white/97`(Tailwind 3.4 가 만들지 않아 배경이 없던 클래스)을 실제로 생성되는 값으로 고친다
 *   ③ 게스트 첫 저장 스트립 — `×` 로 **이번 세션 동안** 접기(sessionStorage) · 자동 소멸은 유지
 *   ④ 무료 한도 **차감 시점** 한 줄 — AI(코스를 만들면 1회) · 영수증(인식이 끝나면 1장)
 *   ⑤ 홈 백업 안내 톤 — 문구·testid·aria 는 그대로, 색·굵기·그림자만 차분하게
 *   ⑥ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2366:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { GUEST_STRIP_DISMISS_KEY, guestFirstSaveStrip } from '../src/lib/guestNudge';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.160', BUILD_TAG);
  ok(pkg.version === '0.8.160', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 — 폴백 고지가 지도 위를 떠나 안내문 첫 줄로 내려온다 · 배경 클래스가 실제로 생성된다', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  const at = map.indexOf('data-testid="map-route-fallback-notice"');
  ok(at > 0, '폴백 고지가 사라졌다');
  /* 지도 위(absolute)가 아니라 안내문(map-note) 안에 있어야 한다. */
  const noteAt = map.indexOf('data-testid="map-note"');
  ok(noteAt > 0 && at > noteAt, '폴백 고지가 아직 지도 위(안내문 앞)에 있다');
  /* v23.160 ① — fallbackRouteOnly 제거로 조각 끝을 폴백 분기 종료(\) : null})로 잡는다. */
  const block = map.slice(at - 700, map.indexOf(') : null}', at));
  ok(!/absolute/.test(block), '폴백 고지에 absolute 가 남아 지도 위를 덮는다');
  /* v23.68 ③ 계약 갱신 — 고지가 '폴백 카드'(테두리·bg-[#F7FAFF]) 안 첫 줄로 들어가 배경은 카드가 맡는다. */
  ok(/bg-white\b/.test(block) || /map-fallback-block|bg-\[#F7FAFF\]/.test(block), '폴백 고지 배경이 사라졌다');
  ok(/data-testid="map-switch-fallback-hint"[\s\S]{0,160}role="status"/.test(map), '폴백 안내 role=status 회귀(v23.126 — 힌트가 맡는다)');
  ok(/data-testid="map-route-fallback-why"/.test(block), '폴백 이유(sr-only) 회귀');
  /* 지도 위에 남는 오버레이: 해외 자동 안내 + 오른쪽 조작 기둥뿐. */
  /* v23.72 ② 계약 갱신 — 오른쪽 조작 기둥은 지도 밖 상단 바(map-controls-bar)로 옮겼다. 해외 자동 안내는 지도 위에 남는다. */
  ok(/data-testid="map-controls-bar"/.test(map), '지도 상단 조작 바(map-controls-bar) 위치 회귀');
  ok(/MapAutoNotice/.test(map), '해외 자동 안내 회귀');
  /* Tailwind 3.4 가 만들지 않는 /97 은 쓰지 않는다(실측: 생성 CSS 에 규칙 없음 → 배경 없음).
     RouteMap 은 주석에 옛 클래스 이름을 남겨 두므로 **주석을 걷어낸 코드**로 본다. */
  const files = ['src/components/plan/RouteMap.tsx', 'src/components/map/MapAutoNotice.tsx', 'src/components/map/MapPickerSheet.tsx'];
  for (const file of files) ok(!/bg-white\/97/.test(code(file)), `${file} 에 배경이 생성되지 않는 bg-white/97 이 남아 있다`);
  return '지도 위: 자동 안내 1 + 조작 기둥 · 폴백 고지는 안내문 첫 줄';
});

/* ③ */
check('③ 게스트 스트립 — × 로 이번 세션 동안 접기 · 자동 소멸 유지', () => {
  const one = [{ id: '1', address: '성수동' }] as never;
  ok(guestFirstSaveStrip(true, one) === true, '접지 않았는데 스트립이 없다');
  ok(guestFirstSaveStrip(true, one, { dismissed: true }) === false, '접었는데 스트립이 남는다');
  ok(guestFirstSaveStrip(true, one, { backupConfirmed: true }) === false, '백업 확인 시 자동 소멸 회귀');
  ok(guestFirstSaveStrip(false, one, { dismissed: false }) === false, '계정 사용자에게 스트립이 보인다');
  ok(GUEST_STRIP_DISMISS_KEY.includes('guestFirstSaveStrip'), GUEST_STRIP_DISMISS_KEY);
  const nudge = code('src/lib/guestNudge.ts');
  ok(/sessionStorage\.setItem\(GUEST_STRIP_DISMISS_KEY/.test(nudge), 'sessionStorage 에 접기를 남기지 않는다');
  ok(/sessionStorage\.getItem\(GUEST_STRIP_DISMISS_KEY\)/.test(nudge), '접힘을 읽지 않는다');
  ok(!/localStorage\.setItem\(GUEST_STRIP_DISMISS_KEY/.test(nudge), '탭을 닫아도 꺼진 채로 남는다(localStorage)');
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/data-testid="guest-first-save-strip-close"/.test(plan), '접기 버튼이 없다');
  ok(/dismissGuestStrip\(\)/.test(plan), '접기 버튼이 상태를 남기지 않는다');
  ok(/onClick=\{\(\) => setSaveInfoManual\(true\)\}/.test(plan), '스트립 본문이 안내 시트를 열지 않는다');
  /* 임의색 배경은 html.dark 자동 반전이 없다 — dark: 짝이 없으면 다크 테마에서 밝은 글자가 밝은 배경에 깔린다. */
  ok(/bg-\[#F7F8FA\][^"]*dark:bg-white\/5/.test(plan), '스트립 배경에 다크 테마 짝이 없다');
  ok(!/자동으로 옮|자동 이관 시작/.test(plan), '자동 이관을 약속하고 있다');
  return '게스트 1항목→보임 · ×→세션 동안 숨김 · 백업 확인→자동 소멸';
});

/* ④ */
check('④ 무료 한도 — 차감 시점을 한 줄로 안내한다(실제 코드와 같은 사실)', () => {
  const ai = code('src/components/AiPlanModal.tsx');
  ok(/data-testid="ai-free-limit-when"/.test(ai), 'AI 모달에 차감 시점 줄이 없다');
  ok(/코스를 만들면 1회/.test(ai), 'AI 차감 시점 문구가 실제와 다르다');
  /* 실제 코드: generatePlan 이 끝난 뒤 recordAiTry — 결과를 담지 않아도 차감. */
  const runAt = ai.indexOf('const run = async () =>');
  const recAt = ai.indexOf('recordAiTry(userId)');
  ok(runAt > 0 && recAt > runAt, 'recordAiTry 가 generatePlan 흐름에서 불리지 않는다');
  const receipt = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(/data-testid="receipt-free-limit-when"/.test(receipt), '영수증 시트에 차감 시점 줄이 없다');
  ok(/인식이 끝나면 1장/.test(receipt), '영수증 차감 시점 문구가 실제와 다르다');
  ok(/finally \{\s*consumeScan\(\);/.test(receipt), 'consumeScan 이 finally 에서 불리지 않는다(실패도 차감)');
  return 'AI: 코스 생성 시 1회 · 영수증: 인식 종료 시 1장';
});

/* ⑤ */
check('⑤ 홈 백업 안내 — 문구·testid·aria 유지, 색·굵기만 차분하게', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-guest-backup-nudge"/.test(hs), '홈 백업 안내 줄이 없다');
  ok(/게스트 일정, 백업해 두면 안심이에요/.test(hs), '문구 계약(v2355·v2356)이 사라졌다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요/.test(hs), '읽기 도구 이름 회귀');
  ok(/아직 백업한 적 없어요/.test(hs) && /기기를 바꿔도 이어가요/.test(hs), '상태 문구 회귀');
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  const block = hs.slice(at - 900, at + 1200);
  ok(!/shadow-card/.test(block), '홈 백업 안내에 카드 그림자가 남아 알림처럼 보인다');
  ok(/bg-\[#FBFCFD\]/.test(block), '차분한 배경으로 바뀌지 않았다');
  ok(/bg-\[#EEF1F5\] px-1\.5[^"]*text-ink-soft/.test(block), '게스트 배지 알약이 중립 회색이 아니다(v23.126 ③)');
  ok(/font-semibold/.test(block), '제목 굵기가 그대로다');
  ok(/bg-\[#FBFCFD\][^"]*dark:bg-white\/5/.test(block), '홈 백업 안내 배경에 다크 테마 짝이 없다');
  ok(/bg-\[#EEF1F5\][^"]*dark:bg-white\/10/.test(block), '게스트 배지에 다크 테마 짝이 없다');
  return '그림자 0 · 중립 아이콘 · semibold';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.66 검사 3종 등록', () => {
  const files = [
    'src/components/plan/RouteMap.tsx',
    'src/components/map/MapAutoNotice.tsx',
    'src/components/map/MapPickerSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/AiPlanModal.tsx',
    'src/components/plan/ReceiptScanSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/lib/guestNudge.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2366:unit', 'verify:v2366', 'v2366-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.66 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
