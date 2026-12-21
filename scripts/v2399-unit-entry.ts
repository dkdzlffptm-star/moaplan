/**
 * v23.99 단위 검증 — v23.99 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.99 / v23.99) · 검사 3종 등록
 *   ② 페이월 CTA 아래 고지·칩을 한 문장으로 고정 — 칩 '지금 무료 · 실결제 없음' +
 *      고지 '누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요' · 한 상자(pro-cta-note-row) 안 ·
 *      '베타' 기준 줄 1곳 · 3,900원 약관 밖 1곳 계약 유지
 *   ③ 외부 API(날씨) 실패 상태 UI — ForecastInfo.failed · fetchForecast 실패 fallback failed:true(캐시 저장 0) ·
 *      ChecklistTab 폴백 줄('날씨를 잠시 불러올 수 없어요' · checklist-weather-retry · '다시 시도') ·
 *      PlanScreen retryWeather(force=true) · TravelBar 실패 시 추정값 대신 안내 문구
 *   ④ 05c 견본 리포트 하단 안내 대비 상향 — 11px ink-soft · sample-preview-footer · 문구 유지
 *   ⑤ 04b 홈 예시 일정 접기·하단 이동 — exampleOverride · examplesOpen = exampleOverride ?? !hasOwnPlan ·
 *      home-example-group / home-example-toggle · AI 코스 카드 뒤에 예시 묶음 · isStarterPlan 분리
 *   ⑥ 03c 지도 메타 아코디언 펼침 높이 절감 — map-meta-body mt-1 · 배지 gap-0.5/px-1.5 py-0 ·
 *      근거 상자 py-[1px] leading-[15px] · 기본 줄 mt-0.5
 *   ⑦ 게스트 이전 안내 재노출 — 공유 시트 share-guest-transfer(백업 전/후 상태 문구) + 32px share-store-reopen(백업·복원 안내) ·
 *      share-store-note 12px ink-soft · 마이 게스트 경고 카드 guest-warn-login-note(로그인 전 백업)
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v2399:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.99 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.99', BUILD_TAG);
  ok(pkg.version === '0.8.99', pkg.version);
  for (const name of ['verify:v2399:unit', 'verify:v2399', 'v2399-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 페이월 CTA 아래 고지·칩 한 문장 고정 — 칩 '지금 무료 · 실결제 없음' + '누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요' · 베타 1곳 · 3,900원 1곳", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('지금 무료 · 실결제 없음', 'Free now · no real payment'\)/.test(pro), "CTA 칩 문구가 바뀌었다");
  ok(/tr\(\s*'누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요',\s*'Turns on 30-day features right away · after launch, only one person pays',\s*\)/.test(pro), 'CTA 고지 한 문장이 없다');
  ok(/data-testid="pro-cta-note-row"[^>]*>/.test(pro) && /rounded-xl bg-\[#FFF9EC\] px-2 py-1 ring-1 ring-\[#FBE7B5\]/.test(pro), 'CTA 고지 상자가 한 상자로 묶이지 않았다');
  ok(/text-\[12\.5px\] font-bold leading-relaxed text-\[#6B4A08\]" data-testid="pro-beta-note"/.test(pro), '고지 줄이 더 또렷해지지 않았다');
  ok(/tr\('30일 무료 체험 켜기', 'Start 30-day free trial'\)/.test(pro), 'CTA 라벨이 바뀌었다');
  ok(/tr\('지금은 베타 기간 · 이 기기 1대에서 무료', 'Beta period now · free on this device'\)/.test(pro), '기준 줄이 바뀌었다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 1곳이 아니다`);
  ok(/priceSub: \{ ko: '출시 후 3,900원', en: '₩3,900 after launch' \}/.test(pro), '옵션 카드 보조 줄이 바뀌었다');
  const paywallBeta = [...outsideTerms.matchAll(/tr\('([^']*)'[^)]*\)/g)]
    .map((m) => m[1])
    .filter((t) => t.includes('베타') && !/팀 패스 체험 중|체험을 껐어요|체험 끄기/.test(t));
  ok(paywallBeta.length === 1 && paywallBeta[0] === '지금은 베타 기간 · 이 기기 1대에서 무료', `페이월 '베타' 표시가 1곳이 아니다: ${JSON.stringify(paywallBeta)}`);
  const live = read('scripts/v2399-live-shots.mjs');
  ok(/⑥d 라이브 페이월 CTA/.test(live) && /출시 후에만 1명이 결제해요/.test(live), '라이브 검사가 새 CTA 고지 문장을 확인하지 않는다');
  return "칩 '지금 무료 · 실결제 없음' + 고지 '누르면 30일 기능이 바로 켜져요 · 출시 후에만 1명이 결제해요' · 한 상자 · 베타 1곳 · 3,900원 1곳";
});

/* ③ */
check("③ 외부 API(날씨) 실패 상태 UI — failed 표시 · ChecklistTab 폴백 줄('날씨를 잠시 불러올 수 없어요' + '다시 시도') · force 재조회 · TravelBar 안내", () => {
  const w = code('src/lib/weather.ts');
  ok(/failed\?: boolean;/.test(w), 'ForecastInfo 에 failed 가 없다');
  ok(/failed: true,/.test(w), '실패 fallback 에 failed: true 가 없다');
  ok(/fetchForecast\(destination: string, force = false\)/.test(w), 'force 재조회 시그니처가 없다');
  ok(/return parsed;/.test(w) && /memory\.set\(cacheKey\(destination\), parsed\);/.test(w), '실패 fallback 을 캐시에 저장하지 않는 구조가 아니다');
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/if \(!forecast \|\| forecast\.failed \|\| !plan\.destination\?\.trim\(\)\) return null;/.test(cl), '실패 시 추정 준비물 추천을 막지 않는다');
  ok(/data-testid="checklist-weather-fallback"/.test(cl) && /tr\('날씨를 잠시 불러올 수 없어요', 'Weather is temporarily unavailable'\)/.test(cl), '날씨 실패 폴백 줄이 없다');
  ok(/data-testid="checklist-weather-retry"/.test(cl) && /tr\('다시 시도', 'Retry'\)/.test(cl), '다시 시도 버튼이 없다');
  ok(/animate-spin motion-reduce:animate-none/.test(cl), '재시도 스피너에 motion-reduce 가 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const retryWeather = useCallback\(\(\) => \{/.test(ps) && /fetchForecast\(destination, true\)/.test(ps), 'PlanScreen 에 force 재조회가 없다');
  ok(/<ChecklistTab[\s\S]*?onRetryWeather=\{retryWeather\}[\s\S]*?weatherRetrying=\{weatherRetrying\}/.test(ps), 'ChecklistTab 에 재시도 핸들러를 넘기지 않는다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/const weatherFailed = Boolean\(forecast\?\.failed\);/.test(tb) && /const weather = weatherFailed \? null : forecast\?\.current \?\? null;/.test(tb), 'TravelBar 가 실패 추정값을 숨기지 않는다');
  ok(/tr\('날씨를 잠시 불러올 수 없어요', 'Weather is temporarily unavailable'\)/.test(tb), 'TravelBar 실패 안내 문구가 없다');
  const chk = read('scripts/v2399-check.mjs');
  ok(/checklist-weather-fallback/.test(chk) && /checklist-weather-retry/.test(chk), '화면 검사가 날씨 폴백·재시도를 확인하지 않는다');
  return "ForecastInfo.failed · 폴백 줄 '날씨를 잠시 불러올 수 없어요' + '다시 시도'(checklist-weather-retry) · fetchForecast(destination, true) · TravelBar 안내";
});

/* ④ */
check("④ 05c 견본 리포트 하단 안내 대비 상향 — 11px ink-soft · sample-preview-footer · 문구 유지", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/className="mt-2\.5 text-center text-\[11px\] leading-relaxed text-ink-soft" data-testid="sample-preview-footer"/.test(sp), '하단 안내가 11px ink-soft 로 바뀌지 않았다');
  ok(/'지금은 전부 무료예요 · 팀 패스\(지금 무료 · 베타\)에서 내 일정으로 이 모양을 만들 수 있어요\.'/.test(sp), '하단 문구가 바뀌었다');
  ok(!/text-center text-\[10px\] leading-relaxed text-ink-faint/.test(sp), '옛 10px ink-faint 안내가 남았다');
  const live = read('scripts/v2399-live-shots.mjs');
  ok(/sample-preview-footer/.test(live), '라이브 검사가 견본 하단 안내 대비를 확인하지 않는다');
  return 'sample-preview-footer · 11px ink-soft (rgb(78,89,104)) · 문구 유지';
});

/* ⑤ */
check("⑤ 04b 홈 예시 일정 접기·하단 이동 — AI 코스 뒤 예시 묶음 · 내 일정 있으면 기본 접힘 · 토글 home-example-toggle", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const \[exampleOverride, setExampleOverride\] = useState<boolean \| null>\(null\);/.test(hs), 'exampleOverride 상태가 없다');
  ok(/const ownUpcoming = upcomingRest\.filter\(\(p\) => !isStarterPlan\(p\)\);/.test(hs) && /const exampleUpcoming = upcomingRest\.filter\(\(p\) => isStarterPlan\(p\)\);/.test(hs), '예시/내 일정 분리가 없다');
  ok(/const examplesOpen = exampleOverride \?\? !hasOwnPlan;/.test(hs), '기본 접힘 규칙(내 일정 있으면 접힘)이 없다');
  ok(/data-testid="home-example-group"/.test(hs) && /data-open=\{examplesOpen \? '1' : '0'\}/.test(hs), 'home-example-group 이 없다');
  ok(/data-testid="home-example-toggle"/.test(hs) && /tr\(`예시 일정 \$\{exampleUpcoming\.length\}개 접기`/.test(hs) && /tr\(`예시 일정 \$\{exampleUpcoming\.length\}개 더 보기`/.test(hs), '접기/더 보기 토글이 없다');
  const ownAt = hs.indexOf('{ownUpcoming.map((plan) => (');
  const aiAt = hs.indexOf('{hasAnyPlan && aiCard}', ownAt);
  const exAt = hs.indexOf('data-testid="home-example-group"', aiAt);
  ok(ownAt > 0 && aiAt > ownAt && exAt > aiAt, 'AI 코스 카드가 예시 묶음 앞에 오지 않는다');
  const chk = read('scripts/v2399-check.mjs');
  ok(/home-example-toggle/.test(chk) && /home-example-group/.test(chk), '화면 검사가 예시 일정 접기·이동을 확인하지 않는다');
  return 'own → aiCard → home-example-group(접기 토글) · 내 일정 있으면 기본 접힘 · 예시만 있으면 펼침';
});

/* ⑥ */
check('⑥ 03c 지도 메타 아코디언 펼침 높이 절감 — map-meta-body mt-1 · 배지 gap-0.5 px-1.5 py-0 · 근거 상자 py-[1px] leading-[15px]', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/<div id="map-meta-body" className="mt-1" data-testid="map-meta-body">/.test(rm), 'map-meta-body 여백이 줄지 않았다');
  ok(/className="mb-0\.5 flex flex-wrap items-center gap-0\.5" data-testid="map-badges"/.test(rm), '배지 줄 간격이 줄지 않았다');
  ok((rm.match(/rounded-full bg-\[#F2F4F6\] px-1\.5 py-0 text-\[12px\]/g) ?? []).length >= 3 && /bg-\[#FFF7E8\] px-1\.5 py-0 text-\[12px\]/.test(rm), '배지 패딩이 줄지 않았다');
  ok(/className="mt-0\.5 rounded-lg bg-\[#F7F8FA\] px-2 py-\[1px\] text-\[12px\] leading-\[15px\] text-ink-soft"/.test(rm), '근거 상자 패딩이 줄지 않았다');
  ok(/<p className="mt-0\.5 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(rm), '기본 줄 여백이 줄지 않았다');
  return 'map-meta-body mt-1 · badges gap-0.5 px-1.5 py-0 · detail py-[1px] leading-[15px] · default line mt-0.5';
});

/* ⑦ */
check("⑦ 게스트 이전 안내 재노출 — 공유 시트 share-guest-transfer(백업 전/후 문구) + 32px '백업·복원 안내' · 마이 guest-warn-login-note", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const guestBackupAt = user\.is_guest \? readLastBackupAt\(\) : null;/.test(ps), '공유 시트 백업 상태를 읽지 않는다');
  ok(/data-testid="share-guest-transfer"/.test(ps), 'share-guest-transfer 안내 상자가 없다');
  ok(/아직 이 기기에만 있어요 · 공유 전에 백업 저장 → 로그인 → 복원/.test(ps) && /1\/2 백업 저장됨 · 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮겨요/.test(ps), '백업 전/후 상태 문구가 없다');
  ok(/inline-flex min-h-\[32px\] shrink-0 items-center gap-0\.5 rounded-full bg-white px-2\.5 text-\[12px\] font-bold text-brand ring-1 ring-brand-200 active:bg-brand-50"[\s\S]*?data-testid="share-store-reopen"/.test(ps), '공유 시트 재진입 버튼이 32px 로 바뀌지 않았다');
  ok(/data-testid="share-store-note"[\s\S]{0,120}text-\[12px\] leading-relaxed text-ink-soft/.test(ps) || /text-\[12px\] leading-relaxed text-ink-soft" data-testid="share-store-note"/.test(ps), 'share-store-note 대비가 올라가지 않았다');
  const st = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="guest-warn-login-note"/.test(st) && /로그인 전에 1\/2 백업 저장을 먼저/.test(st), '마이 로그인 직전 안내가 없다');
  return 'share-guest-transfer(백업 전/후) + 32px 백업·복원 안내(share-store-reopen) · share-store-note 12px ink-soft · guest-warn-login-note';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
    code('src/components/plan/TravelBar.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/SamplePreviewSheet.tsx'),
    code('src/lib/weather.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.99 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
