/**
 * v23.192 단위 검증 — 디자인·UI 개편 26탄 (무료·웹 범위).
 *   ① 04b 홈 히어로 2줄 균형 제목(text-balance · line-clamp-2 · break-keep) + 실서버 게스트 하단 '백업 파일 저장' 링크 정리
 *   ② 홈 통계 예시 카운트 분리 — 내 일정만 세고, 예시만 있을 때 '예시 일정 N개' · 섞이면 '· 예시 N개'
 *   ③ 저장 위치 문구 전 화면 통일 — 06 저장소 줄 '이 기기에만 저장' (+ 토스트 사실 문장)
 *   ④ 05d 약관 12불릿 해요체 통일 · 아이폰 불릿 안드로이드 바로 뒤 · demo-01 '데모용'·demo-02 데모 게스트 줄
 *   ⑤ 06a↔시트 Google 버튼 외형 일치(ring-brand-200 · 2 배지 · G 15) · 05h '구간 길찾기'·Info 아이콘 · 05c 천 원 반올림 주석
 *   ⑥ 버전·서비스 워커 0.8.192 / v23.192 / moaplan-v23.192 · 검사 3종 등록 · 이전 회차 스크립트 유지
 *
 *   npm run verify:v23158:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 04b 홈 히어로 2줄 균형 제목(text-balance · line-clamp-2 · break-keep) + 실서버 게스트 하단 백업 링크 정리', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/<h3\s+className="line-clamp-2 break-keep text-balance text-\[19px\] font-extrabold leading-snug tracking-\[-0\.025em\] text-ink"\s+data-testid="home-hero-title"/.test(hs), '히어로 제목이 2줄 균형(text-balance · line-clamp-2 · break-keep)이 아니다');
  ok(!/<h3 className="truncate text-\[19px\]/.test(hs), '한 줄 truncate 히어로 제목이 남았다');
  ok(/\{!guestLive && \(\s*<button[\s\S]{0,700}?data-testid="home-store-footer"/.test(hs), '게스트(실서버)에게 하단 백업 링크를 숨기는 조건(!guestLive)이 없다');
  ok(/!guestLive \|\| !isStandalone\(\)/.test(hs), '하단 줄 자체 숨김 조건(!guestLive || !isStandalone())이 없다');
  const chk = read('scripts/v23158-check.mjs');
  ok(chk.includes('home-hero-title') && chk.includes('home-stats'), '화면 검사가 히어로 제목·홈 통계를 확인하지 않는다');
  return 'h3 line-clamp-2 break-keep text-balance 19px · truncate 제거 · !guestLive 일 때 home-store-footer 숨김';
});

/* ② */
check("② 홈 통계 예시 카운트 분리 — 내 일정만 세고 예시만 있으면 '예시 일정 N개' · 섞이면 뒤에 '· 예시 N개'", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const samplePlanCount = \(plans \?\? \[\]\)\.filter\(\(p\) => isStarterPlan\(p\)\)\.length;/.test(hs), 'samplePlanCount 계산식이 없다');
  ok(/const ownUpcomingCount = allGroups\.upcoming\.filter\(\(p\) => !isStarterPlan\(p\)\)\.length;/.test(hs), 'ownUpcomingCount 계산식이 없다');
  ok(/data-testid="home-stats" data-mode=\{statsMode\}/.test(hs), 'home-stats data-mode 가 없다');
  ok(/tr\('예시 일정 \{n\}개', '\{n\} sample plans', \{ n: samplePlanCount \}\)/.test(hs), "예시만 있을 때 '예시 일정 N개' 문구가 없다");
  ok(/tr\(' · 예시 \{n\}개', ' · \{n\} sample', \{ n: samplePlanCount \}\)/.test(hs), "섞였을 때 '· 예시 N개' 문구가 없다");
  const i18n = read('src/lib/i18n.ts');
  /* v23.192 ⑥ — 정의만 되고 쓰이지 않던 키 2개를 삭제(교차리뷰 확인 · 동작 영향 0). */
  ok(!i18n.includes("'home.statsSampleOnly'") && !i18n.includes("'home.statsSampleSuffix'"), '미사용 i18n 키 2개가 남았다(v23.192 06)');
  return 'statsMode own|sample|empty · own 은 다가오는/전체 내 일정만 · sample 은 예시 일정 N개 · own+samples 는 · 예시 N개';
});

/* ③ */
check("③ 저장 위치 문구 전 화면 통일 — 06 저장소 줄 '이 기기에만 저장' + 토스트 사실 문장(거짓 안심 제거)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/tr\('이 기기에만 저장', 'This device only'\)\n\s*:\s*tr\('클라우드 동기화됨', 'Cloud sync on'\)/.test(ss), "06 저장소 줄 게스트 문구가 '이 기기에만 저장'이 아니다");
  ok(!ss.includes('이 기기와 서버에 임시 저장'), '옛 문구(이 기기와 서버에 임시 저장)가 남았다');
  ok(ss.includes('게스트 일정은 이 기기에만 저장돼요 — 로그인 계정이 아니라 이 기기에서만 열리는 임시 게스트 계정이고'), '게스트 토스트 사실 문장이 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes("tr('이 기기에만 저장', 'This device only')"), '04b 홈 칩 문구가 통일되지 않았다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("tr('이 기기에만 저장', 'This device only')"), '05h 미니 칩 문구가 통일되지 않았다');
  const gi18n = read('src/lib/i18n.ts');
  ok(gi18n.includes("'me.guestWarnTitle': { ko: '지금은 이 기기에만 저장돼요'"), '06a 경고 배너 문구가 통일되지 않았다');
  return "06 저장소 '이 기기에만 저장' · 04b 칩 · 05h 칩 · 06a 배너 · 토스트 '이 기기에서만 열리는 임시 게스트 계정'";
});

/* ④ */
check("④ 05d 약관 12불릿 해요체 통일 · 아이폰 불릿 안드로이드 바로 뒤 · demo-01 '데모용' · demo-02 데모 게스트 줄", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("실결제 없이 이 기기에서만 30일 체험해요."), '1번 불릿 해요체가 아니다');
  ok(pro.includes("30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요."), '2번 불릿 해요체가 아니다');
  ok(pro.includes("웹앱이라 스토어 결제는 아직 없어요."), '4번 불릿 해요체가 아니다');
  ok(pro.includes("일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요."), '정식 출시 후 1번 불릿 해요체가 아니다');
  ok(pro.includes("는 Google Play에서, ") && pro.includes("은 App Store에서 결제와 환불을 처리해요. ") && pro.includes("은 웹에서 결제하고 환불은 고객센터로 요청해요."), '안드로이드·아이폰·웹 불릿 해요체가 아니다');
  ok(pro.includes("패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요)."), '오프라인 팩 불릿 해요체가 아니다');
  const androidAt = pro.indexOf("tr('안드로이드', 'Android')");
  const iphoneAt = pro.indexOf('아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지');
  const refundAt = pro.indexOf('청약철회는 결제 후 7일 이내에 요청할 수 있어요.');
  ok(iphoneAt > 0 && androidAt > iphoneAt && refundAt > androidAt && pro.indexOf('pro-terms-group-now') < iphoneAt && iphoneAt < pro.indexOf('pro-terms-group-after'), '아이폰 불릿은 지금(베타) 묶음, 안드로이드는 청약철회 앞 순서여야 한다');
  ok(!pro.includes("안드로이드: Google Play") && !pro.includes('자동 갱신 없음.'), '옛 명사형 종결 불릿이 남았다');
  ok(pro.includes("tr('데모용', 'demo only')") && /dataMode === 'demo' && \(\s*<span data-testid="pro-beta-note-demo">/.test(pro), "demo-01 데모 고지('데모용')가 없다");
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')") && !ss.includes('여기서 복원 (로그인은 데모에서 꺼져 있어요)'), 'v23.192 카드 첫 줄(아래 순서대로)이 없다');
  /* v23.192 ② — 실서버 게스트 줄도 같은 한 문장(아래 순서대로)으로 통일. */
  ok(ss.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')"), '게스트 줄이 사라졌다');
  return "해요체 6불릿 통일 · 아이폰 → 안드로이드 바로 뒤 · 데모 페이월 '데모용' · 데모 마이 첫 줄 로그인 제외";
});

/* ⑤ */
check('⑤ 06a↔시트 Google 외형 일치(ring-brand-200 · 2 배지 · G 15) · 05h 구간 길찾기·Info · 05c 천 원 반올림 주석', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/className="flex min-h-\[44px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-white px-2 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(ss), '06a Google 버튼이 ring-brand-200·text-ink 가 아니다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const openAt = gs.indexOf('data-state="open"');
  const openBlock = gs.slice(openAt, openAt + 4200);
  ok(/<GoogleGIcon size=\{15\} \/>/.test(openBlock), '시트 Google G 아이콘이 15px 가 아니다');
  /* v23.192 ② — 시트 Google 버튼은 번호 배지 대신 '1탭' 알약(백업 없이 1탭 · 카카오 [2]와 흐름 구분). */
  const badgeAt = openBlock.indexOf('data-testid="guest-sheet-link-google"');
  ok(badgeAt > 0 && /data-testid="guest-sheet-google-1tap"/.test(openBlock.slice(badgeAt, badgeAt + 900)), '시트 Google 버튼에 1탭 알약이 없다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요') && !rm.includes('지도 앱 길찾기가 열려요'), '05h 지도 배너가 구간 길찾기로 통일되지 않았다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(!/<ShieldCheck size=\{11\} className="shrink-0 text-brand" aria-hidden="true" \/>\n\s*\{tr\('이 기기에만 저장'/.test(ps) && /<Info size=\{11\} className="shrink-0 text-brand" aria-hidden="true" \/>\n\s*\{tr\('이 기기에만 저장'/.test(ps), '05h 미니 칩 아이콘이 Info 로 바뀌지 않았다');
  ok(/<Info size=\{12\} className="shrink-0 text-brand" aria-hidden="true" \/>\n\s*<span\n\s*className="min-w-0 flex-1 truncate text-\[12px\] font-bold leading-tight text-ink-soft"/.test(ps), '게스트 띠 아이콘이 Info 가 아니다');
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/data-testid="sample-report-rounding-note"/.test(sp) && sp.includes('≈ 는 천 원 미만을 반올림한 값이에요 — ¥98,400 ÷ 100 × 927 = ₩912,168.'), '05c 반올림 주석이 없다');
  return '06a·시트 Google ring-brand-200·text-ink·G 15·2 배지 · 05h 구간 길찾기·Info 11/12 · 05c 반올림 주석';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치 · 0.8.192 (v23.192) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.192' && pkg.version === '0.8.192', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23158:unit'] === 'string', 'verify:v23158:unit 미등록');
  ok(typeof scripts['verify:v23158'] === 'string', 'verify:v23158 미등록');
  ok(typeof scripts['v23158-live-shots'] === 'string', 'v23158-live-shots 미등록');
  ok(read('scripts/v23157-unit-entry.ts').length > 0 && read('scripts/v23157-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.192 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
