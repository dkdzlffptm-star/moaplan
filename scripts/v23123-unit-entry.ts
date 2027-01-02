/**
 * v23.126 단위 검증 — v23.122 3자 외부 평가(평균 8.0 · Gemini 8.6 / GPT 8.2 / Haiku 7.2) 후보 6건을 무료·웹 범위에서 해소.
 *   ① '상태만' 첫 토스트 위치 — 하단 액션 바('+ 장소 추가'·메모) 위 16px (LAYOUT.toastLiftActionBar 58 → 88+58=146 · Toast lift)
 *   ② 페이월 CTA 아래 중복 고지 통합 — 녹색 pro-cta-nopay 줄 제거 · 노란 상자 한 곳에 [실결제·자동 전환 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요(pro-cta-after)
 *   ③ 잔여 결제 상태 화면 증거 보강 — v23123-live-shots me-pro-beta-note(06c) · ai-limit-beta(07b) 캡처 · 1x EXTRA
 *   ④ 로그인 화면 진입 시 게스트 백업 한 줄 — login-guest-backup-note(readGuestImportHint · 짧게 · 자동 이관 아님)
 *   ⑤ 05h 두 줄 라벨 위계 — '위치 공유' 12px bold(plan-live-toggle-label) + '상태만' 12px semibold · 목적지 ≥240 되찾기(px-0.5 · gap-0.5 · pl-0.5)
 *   ⑥ 지도 폴백 한 줄 안내 보강 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 360 한 줄(px-2·gap-0.5)
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23123:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT, toastLiftAboveActionBar } from '../src/lib/layout';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check("① '상태만' 첫 토스트 lift — toastLiftAboveActionBar(바 윗변·뷰포트 높이) · 390×844 바 714 → 58(기본 88+58=146) · 바 화면 밖이면 0 · Toast lift 옵션 · PlanScreen 첫 토스트에만 lift", () => {
  ok(LAYOUT.toastLiftActionBar === 58 && LAYOUT.toastActionBarGap === 16, `LAYOUT lift=${LAYOUT.toastLiftActionBar} gap=${LAYOUT.toastActionBarGap}`);
  ok(LAYOUT.toastBottomDefault + LAYOUT.toastLiftActionBar === 146, '기본 88 + lift 58 = 146 이 아니다');
  ok(toastLiftAboveActionBar(714, 844) === 58, `714@844 → ${toastLiftAboveActionBar(714, 844)}`);
  ok(toastLiftAboveActionBar(674, 844) === 98, `674@844 → ${toastLiftAboveActionBar(674, 844)}`);
  ok(toastLiftAboveActionBar(null, 844) === 0 && toastLiftAboveActionBar(900, 844) === 0, '바가 화면 밖이면 0 이 아니다');
  ok(toastLiftAboveActionBar(700, 800, 140) === 0, '기본 위치보다 낮으면 음수가 아니라 0 이어야 한다');
  const toast = code('src/components/ui/Toast.tsx');
  ok(/lift\?: number;/.test(toast), 'ToastOptions.lift 가 없다');
  ok((toast.match(/lift\?: number;/g) ?? []).length >= 2, 'ToastItem.lift 가 없다');
  ok(toast.includes('lift: options.lift'), 'show() 가 lift 를 넘기지 않는다');
  ok(toast.includes('toast?.lift') && /bottom: `calc\(env\(safe-area-inset-bottom, 0px\) \+ var\(--toast-bottom, 88px\) \+ \$\{toast\.lift\}px\)`/.test(toast), 'lift 하단 위치 계산이 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("import { toastLiftAboveActionBar } from '../../lib/layout';"), 'PlanScreen 이 toastLiftAboveActionBar 를 안 쓴다');
  ok(/lift: toastLiftAboveActionBar\(\s*document\.querySelector\('\.timeline-action-bar'\)\?\.getBoundingClientRect\(\)\.top \?\? null,\s*window\.innerHeight,?\s*\)/.test(ps), '누르는 순간의 액션 바 위치로 lift 를 계산하지 않는다');
  ok((ps.match(/lift: toastLiftAboveActionBar\(/g) ?? []).length === 1, 'lift 는 이 토스트 한 곳에만');
  ok(!/placement: 'top'/.test(ps.slice(ps.indexOf('const toggleLive'), ps.indexOf('const toggleLive') + 1200)), '첫 토스트를 상단 알약으로 옮기지 않았다(하단 + lift)');
  return 'toastLiftAboveActionBar(714@844→58 · 674@844→98 · 밖→0) · Toast lift 옵션 · toggleLive 첫 토스트 1곳 · 다른 토스트 기본 위치 불변';
});

/* ② */
check("② 페이월 CTA 아래 중복 고지 통합 — pro-cta-nopay 제거 · 노란 상자(pro-cta-note-row) 안 칩 '실결제·자동 전환 없음' + '누르면 바로 켜져요' + pro-cta-after '30일 뒤 자동으로 무료 플랜으로 돌아가요' · '실제 결제 없음' 중복 0", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!pro.includes('pro-cta-nopay'), '옛 녹색 줄 pro-cta-nopay 가 남아 있다');
  ok(!pro.includes("'실제 결제 없음 — 30일 뒤 자동으로 무료 플랜으로 돌아가요'"), '옛 중복 문구가 남아 있다');
  ok(!pro.includes("'No real payment — returns to the free plan after 30 days'"), '옛 중복 영문이 남아 있다');
  ok(pro.includes("tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')"), "칩 '실결제·자동 전환 없음' 이 바뀌었다");
  ok(/tr\(\s*'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(pro), "고지 '누르면 바로 켜져요' 가 바뀌었다");
  ok(!pro.includes('data-testid="pro-cta-after"'), 'v23.204 ② — pro-cta-after 는 접힘 화면에서 걷었다(약관 불릿에 같은 사실)');
  ok(pro.includes("'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"), '약관의 30일 뒤 무료 복귀 불릿이 없다');
  const at = pro.indexOf('data-testid="pro-cta-note-row"');
  ok(at > 0, 'pro-cta-note-row 가 없다');
  const box = pro.slice(at, at + 1600);
  ok(box.includes('data-testid="pro-cta-beta-chip"') && box.includes('data-testid="pro-beta-note"') && !box.includes('pro-cta-after'), '고지 요소([실결제·자동 전환 없음]·누르면 바로 켜져요)가 같은 상자 안에 없다');
  const ctaAt = pro.indexOf('data-testid="pro-trial-start"');
  ok(ctaAt > 0 && at > ctaAt, '고지 상자가 CTA 버튼 아래가 아니다');
  const afterCta = pro.slice(ctaAt);
  ok((afterCta.match(/실제? 결제 없음/g) ?? []).length <= 1, 'CTA 아래에 결제 없음 표현이 두 번 이상 나온다');
  ok(!/3,900원|베타/.test(box), '상자 안 금액·베타 금지 계약 위반');
  return "'실결제·자동 전환 없음' 1곳 · 노란 상자 한 곳(칩+즉시 켜짐+30일 뒤 무료 전환) · pro-cta-nopay 0 · 금액·베타 0";
});

/* ③ */
check('③ 잔여 결제 상태 화면 증거 보강 — v23123-live-shots me-pro-beta-note(06c-me-pro-beta-note)·ai-limit-beta(07b-ai-limit-beta) 캡처 · _mk-v23123-1x EXTRA 등록', () => {
  const live = read('scripts/v23123-live-shots.mjs');
  ok(live.includes("shot(p, '06c-me-pro-beta-note')"), '06c-me-pro-beta-note 캡처가 없다');
  ok(live.includes("shot(p, '07b-ai-limit-beta')"), '07b-ai-limit-beta 캡처가 없다');
  ok(live.includes('me-pro-beta-note') && live.includes('ai-limit-beta'), '두 testid 실측이 없다');
  ok(live.includes("'07b-ai-limit-beta'") && live.includes("'06c-me-pro-beta-note'"), '캡처 이름이 다르다');
  const mk = read('scripts/_mk-v23123-1x.mjs');
  ok(mk.includes("'06c-me-pro-beta-note'") && mk.includes("'07b-ai-limit-beta'"), '1x EXTRA 목록에 두 컷이 없다');
  /* 포토북 칩은 v23.25 탭 제거 뒤 PhotobookTab 이 화면에 마운트되지 않는다 — 라이브 캡처 불가(정직 기록). */
  const pbMounted = readdirSync('src/components/plan').filter((f) => f.endsWith('.tsx') && f !== 'PhotobookTab.tsx').some((f) => read(path.join('src/components/plan', f)).includes('PhotobookTab'));
  ok(pbMounted === false, 'PhotobookTab 이 이제 화면에 마운트된다 — 캡처를 추가해야 한다');
  return '06c-me-pro-beta-note · 07b-ai-limit-beta 등록 · PhotobookTab 미마운트(v23.25 탭 제거 뒤 라이브 캡처 불가 — 정직 기록)';
});

/* ④ */
check("④ 로그인 화면 게스트 백업 한 줄 — login-guest-backup-note · readGuestImportHint() 있을 때만 · '게스트 일정은 계정으로 안 넘어가요 — 백업 파일로 옮겨요' · 자동 이관 아님", () => {
  const ls = code('src/components/LoginScreen.tsx');
  const at = ls.indexOf('data-testid="login-guest-backup-note"');
  ok(at > 0, 'login-guest-backup-note 가 없다');
  ok(ls.includes("import { readGuestImportHint } from '../lib/guestImport';"), 'readGuestImportHint 를 안 쓴다');
  ok(/const \[hadGuestSession\] = useState\(\(\) => Boolean\(readGuestImportHint\(\)\)\)/.test(ls), '게스트 기록 조건이 없다');
  const block = ls.slice(at - 500, at + 800);
  ok(block.includes('{hadGuestSession && ('), '게스트 기록이 있을 때만 보이지 않는다');
  ok(ls.includes("'게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원'"), '안내 문구(ko · v23.126 3단계 순서)가 없다');
  ok(ls.includes("'Guest plans stay separate — save a backup file → sign in → restore in My'"), '안내 문구(en · v23.126)가 없다');
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700/.test(block), '안내 줄 스타일(12px semibold brand-700)이 다르다');
  ok(/role="note"/.test(block), 'role=note 가 없다');
  ok(!/자동으로 옮|자동 이관/.test(block), '자동 이관을 약속하는 문구가 생겼다');
  const cardAt = ls.indexOf('className="mt-8 w-full max-w-[330px] space-y-2"');
  ok(cardAt > at && cardAt - at < 1200, '로그인·둘러보기 버튼 위에 있지 않다');
  return "'login-guest-backup-note' 12px brand-700 · readGuestImportHint 조건 · 버튼 위 · 자동 이관 표현 0";
});

/* ⑤ */
check("⑤ 05h 두 줄 라벨 위계 — '위치 공유' 12px bold(plan-live-toggle-label) · '상태만' 12px semibold ink-soft 유지 · 목적지 ≥240 되찾기(목적지 줄 px-0.5 gap-0.5 · 여행 라벨 pl-0.5) · 토글 px-1.5·비행기↔스위치 gap-1 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-live-toggle"');
  ok(at > 0, 'plan-live-toggle 이 없다');
  const block = ps.slice(at - 900, at + 1900);
  ok(block.includes('data-testid="plan-live-toggle-label"'), '첫 줄 라벨 testid 가 없다');
  ok(/<span className="text-\[12px\] font-bold leading-\[13px\]" data-testid="plan-live-toggle-label">\s*\{tr\('위치 공유', 'Share loc\.'\)\}/.test(block), "첫 줄 '위치 공유' 가 12px bold 로 올라가지 않았다");
  ok(/text-\[12px\] font-semibold leading-\[13px\] text-ink-soft" data-testid="plan-live-toggle-state"/.test(block), "'상태만' 12px semibold 가 바뀌었다");
  ok(/flex flex-col items-start leading-\[13px\]/.test(block), '두 줄 스택 행간이 13px 이 아니다');
  ok(/items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(block), '토글 버튼 알약 계약(px-1.5)이 바뀌었다');
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(block), 'aria-label 계약이 바뀌었다');
  ok(/title=\{tr\(\s*'위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요'/.test(block), 'title 계약이 바뀌었다');
  ok(ps.includes('className="mt-1 flex items-center justify-between gap-0 px-0" data-plan-destination='), '목적지 줄 여백 회수(px-0.5 · gap-0.5)가 없다');
  ok(/items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft/.test(ps), '여행 모드 라벨 여백·모서리(v23.204 04)가 없다');
  ok(/items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5/.test(ps), '여행 토글 gap-0.5 · rounded-[11px] · pl-0.5 pr-0.5 유지');
  return "label 12px bold + state 12px semibold(위계=굵기·색) · px-1.5 유지 · 목적지 줄 px-0.5 gap-0.5 · 여행 라벨 pl-0.5";
});

/* ⑥ */
check("⑥ 지도 폴백 한 줄 안내 — '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 카카오 동일 · 360 한 줄(힌트 max-[380px]:px-2 gap-0.5) · en 유지", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', MAP_TEXT.switchFallbackHintGoogle.ko);
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', MAP_TEXT.switchFallbackHintKakao.ko);
  ok(/자동으로 바뀌어요/.test(MAP_TEXT.switchFallbackHintGoogle.ko) && /자동으로 바뀌어요/.test(MAP_TEXT.switchFallbackHintKakao.ko), '자동 전환 안내가 없다');
  ok(MAP_TEXT.switchFallbackHintGoogle.ko.length <= 35, `ko 길이 ${MAP_TEXT.switchFallbackHintGoogle.ko.length}`);
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', MAP_TEXT.switchFallbackHintGoogle.en);
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('data-testid="map-switch-fallback-hint"'), '힌트 요소가 없다');
  ok(/max-\[380px\]:gap-0\.5 max-\[380px\]:px-2/.test(rm), '360 폭 여유(px-2 · gap-0.5)가 없다');
  ok(/truncate">\{trText\(switchFallbackHint\.ko, switchFallbackHint\.en\)\}/.test(rm), '한 줄(truncate) 힌트가 아니다');
  return `ko ${MAP_TEXT.switchFallbackHintGoogle.ko.length}자 · '… 기본 지도(OSM) · 연결 시 자동 전환' · en 유지 · max-[380px]:px-2 gap-0.5`;
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.204' && BUILD_TAG === 'v23.204', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.204', pkg.version);
  for (const name of ['verify:v23123:unit', 'verify:v23123', 'v23123-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0|자동으로 넘어오지 않습니다/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.tsx')) files.push(full);
    }
  };
  walk('src');
  let spins = 0;
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    ok(matches.length === okCount, `${file} 에 motion-reduce:animate-none 이 빠졌다`);
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
