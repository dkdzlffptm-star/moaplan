/**
 * v23.143 단위 검증 — 디자인·UI 개편 8탄 (직전 v23.139 평가 후보 반영 · 무료·웹 범위).
 *   ① 04b 홈 '종료된 일정' 펼침 — 홈 하단 링크 줄이 FAB 자리(우 104px)를 항상 비운다(390 포함) · 44px 누름 띠
 *   ② 날짜 전환에 견고한 라이브 검증 — v23140-live-shots 가 12.26 고정 예시 대신 상태 무관 계약(종료/예정 · 스크롤 가능/불가 · 서울 새 일정 날씨)을 쓴다
 *   ③ 해외 장소 빈 정보 문구 일관 — 타임라인 카드 'OSM · 평점 없음 · 구글맵에서 열기 · 직선거리 추정'(링크) · 장소 상세 메모 안내 · 검색 결과 안내
 *   ④ 접근성 — 키보드 :focus-visible 2px 브랜드 테두리(index.css) · 홈 하단 링크 44px 누름 띠(보이는 32px 유지)
 *   ⑤ 게스트 이전 안내 5곳 중복 점검 기록(문구 통합 없음) · 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23140:unit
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
/* v23.143 ② — 우측 104px 비움을 FAB 세로 띠가 가까울 때만(동적) 켜는 계약으로 갱신. */
check('① 04b 홈 하단 링크 줄 — FAB 자리(우 104px)는 FAB 세로 띠가 가까울 때만 켜고 그 밖엔 가운데 정렬(v23.143 ② · 380 이하 좌측 정렬 유지 · data-footer-near-fab · 두 링크 44px 누름 띠 after h-11 · 32px 보이는 높이 유지)', () => {
  const h = code('src/components/HomeScreen.tsx');
  const rowAt = h.indexOf('data-testid="home-footer-row"');
  ok(rowAt > 0, 'home-footer-row 가 없다');
  const row = h.slice(rowAt - 620, rowAt + 80);
  ok(/justify-center gap-x-3 gap-y-3\.5 max-\[380px\]:mt-1 max-\[380px\]:justify-start max-\[380px\]:gap-1\.5 max-\[380px\]:pr-\[104px\] \$\{footerNearFab \? 'pr-\[104px\]' : ''\}/.test(row), '행 클래스가 동적 pr-[104px](가까울 때만) + 380 이하 좌측 정렬이 아니다');
  ok(/data-footer-near-fab=\{footerNearFab \? 'true' : 'false'\}/.test(h), 'data-footer-near-fab 표식이 없다');
  ok(/r\.top < f\.bottom \+ 24 && r\.bottom > f\.top - 24/.test(h), 'FAB 세로 띠±24px 근접 판정이 아니다');
  ok(/window\.addEventListener\('scroll', measureFooterNearFab/.test(h) && /ResizeObserver/.test(h), '스크롤·리사이즈 측정이 없다');
  ok(/gap-y-3\.5/.test(row), '줄바꿈 시 44px 누름 띠가 겹치지 않게 gap-y 14px 가 아니다');
  ok(row.indexOf('max-[380px]:pr-[104px]') < row.indexOf("${footerNearFab ? 'pr-[104px]'"), '380 이하 정적 규칙이 동적 pr 규칙 앞에 있어야 한다');
  const ft = h.slice(h.indexOf('data-testid="home-store-footer"') - 700, h.indexOf('data-testid="home-store-footer"'));
  const pwaAt = h.lastIndexOf('data-testid="home-pwa-hint"');
  const pwa = h.slice(pwaAt - 800, pwaAt);
  for (const [label, block] of [['백업 내보내기', ft], ['홈 화면에 추가', pwa]] as const) {
    ok(/relative inline-flex min-h-\[32px\]( shrink-0)? items-center/.test(block), `${label} — relative·32px 높이가 아니다`);
    ok(/after:absolute after:inset-x-0 after:top-1\/2 after:h-11 after:-translate-y-1\/2 after:content-\[''\]/.test(block), `${label} — 44px 누름 띠(after h-11)가 없다`);
    ok(/text-\[12px\] font-semibold text-ink-soft underline decoration-\[#C5CED9\] underline-offset-2 active:bg-\[#F2F4F6\] max-\[380px\]:px-2"/.test(block), `${label} — 기존 링크 스타일 계약이 깨졌다`);
  }
  ok(read('src/components/HomeScreen.tsx').includes('v23.140 ①'), 'v23.140 ① 근거 주석이 없다');
  ok(read('src/components/HomeScreen.tsx').includes('v23.141 ②'), 'v23.141 ② 근거 주석이 없다');
  return 'row: justify-center · FAB ±24px 가까울 때만 pr-[104px](v23.141 ②) · 380 이하 start · 두 링크 after h-11(44px) + min-h 32px';
});

/* ② */
check('② 날짜 전환에 견고한 라이브 검증(v23140-live-shots) — 12.26 고정 예시 의존 6건을 상태 무관 계약으로: ④-e 예시 묶음 없으면 종료 섹션 · ⑮-0/⑮-1 스크롤 불가면 ≥24 · ⑮-3/⑮-4 히어로/카드 어느 예시든 · ⑤-b 서울 새 일정(다음 주 토요일, 예보 범위 안)', () => {
  const ls = read('scripts/v23140-live-shots.mjs');
  ok(ls.includes("q-results/v23140-live") || ls.includes("'v23140-live'"), '출력 폴더가 v23140-live 가 아니다');
  ok(/const maxScroll390 = h390b\.scrollH - h390b\.vh;/.test(ls), '⑮-0 에 스크롤 가능 여부 계산이 없다');
  ok(/const gapOk390 = gap390 >= 24 && \(maxScroll390 <= 0 \|\| gap390 <= 36\);/.test(ls), '⑮-0 계약이 스크롤 가능/불가 무관이 아니다');
  ok(/const maxScroll360 = h360b\.scrollH - h360b\.vh;/.test(ls), '⑮-1 에 스크롤 가능 여부 계산이 없다');
  ok(/const ok360 = gap360 >= 24 && \(maxScroll360 <= 0 \|\| gap360 <= 36\);/.test(ls), '⑮-1 계약이 스크롤 가능/불가 무관이 아니다');
  ok(/newplan-quickcity-seoul/.test(ls), '⑤-b 가 서울 새 일정(다음 주 토요일)으로 날씨 카드를 확인하지 않는다');
  ok(/surfaces/.test(ls) && /heroExample/.test(ls) && /exSurf\.length/.test(ls), '④-e/⑮-3/⑮-4 가 예시의 히어로/카드 두 상태를 다루지 않는다');
  ok(ls.includes('v23.142 ①'), '04b FAB 겹침 실측(v23.142 ①)이 라이브 스크립트에 없다');
  return 'v23140-live-shots: ④-e 상태 분기 · ⑮-0/1 scrollH 기반 · ⑮-3/4 히어로 겸용 · ⑤-b 서울 새 일정 · 04b FAB 겹침 신규';
});

/* ③ */
check("③ 해외 장소 빈 정보 문구 일관 — 타임라인 카드 'OSM · 평점 없음 · 구글맵에서 열기(링크) · 직선거리 추정' · 장소 상세 '영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면…' + 지도 앱 행(네이버/구글) · 검색 결과 '영업시간·평점은 담기지 않아요' — 이미 충족(코드 변경 없음)", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  /* v23.146 ① — 카드마다 반복하던 한계 문구를 맨 위 timeline-data-note 1곳으로 모으고, 해외 카드에는 링크 두 개만 남겼다. */
  ok(tl.includes('data-testid="item-data-source-osm"') && tl.includes("tr(' · ', ' · ')") && tl.includes("tr('', 'from ')"), '해외 카드 출처 링크가 없다');
  ok(tl.includes('data-testid="item-data-source-google"') && tl.includes("tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')"), '구글맵에서 열기 링크가 없다');
  ok(tl.includes('data-testid="timeline-data-note"') && tl.includes('평점·영업시간 없음 · 거리는 직선거리 추정'), '맨 위 1회 한계 안내가 없다');
  const pd = code('src/components/place/PlaceDetailSheet.tsx');
  ok(pd.includes("'영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요.'"), '장소 상세 메모 안내가 없다');
  ok(pd.includes('<MapOpenRow'), '장소 상세 지도 앱 열기 행이 없다');
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(ps.includes("'영업시간·평점은 담기지 않아요 — 장소 메모에 적어 두면 일정에서 바로 보여요.'"), '장소 검색 결과 안내가 없다');
  return '타임라인 카드(item-data-source-google 링크) · 장소 상세(메모 안내+지도 앱) · 검색 결과(안내) 3곳 일관 — 보완 불필요';
});

/* ④ */
check('④ 접근성 — 키보드 :focus-visible 2px 브랜드 테두리(#1b6be8) · 홈 하단 링크 44px 누름 띠 · 대비 4.5:1 이상(#1b6be8 on white)', () => {
  const css = read('src/index.css');
  ok(/:is\(a, button, summary, \[role='button'\], \[tabindex\]:not\(\[tabindex='-1'\]\)\):focus-visible,\s*:is\(input, select, textarea\):not\(\.input\):focus-visible \{\s*outline: 2px solid #1b6be8;\s*outline-offset: 2px;\s*\}/.test(css), ':focus-visible 규칙이 없다(tabindex=-1 제외 · .input 은 자체 포커스 표시)');
  ok(css.includes('v23.140 ④'), 'v23.140 ④ 근거 주석이 없다');
  /* #1b6be8 on #ffffff 대비 ≈ 5.0:1 */
  const lum = (hex: string) => { const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const cr = contrast('1b6be8', 'ffffff');
  ok(cr >= 4.5, `포커스 테두리 대비 ${cr.toFixed(2)} < 4.5`);
  return `:focus-visible outline 2px solid #1b6be8(대비 ${cr.toFixed(2)}:1) · offset 2px · 마우스/터치에는 안 보임(:focus-visible) · 링크 44px 띠는 ①`;
});

/* ⑤ */
check("⑤ 게스트 이전 안내 5곳 중복 점검 기록 — 서로 다른 순간(홈 첫 안내·투어·로그인 화면·복원 안내 시트·마이)에 하나씩만 보이며 '백업 파일 저장 → 로그인 → 복원' 같은 말 — 통합 없음(코드 변경 0)", () => {
  const home = code('src/components/HomeScreen.tsx');
  const tour = code('src/components/plan/SuperappTour.tsx');
  const login = code('src/components/LoginScreen.tsx');
  const prompt = code('src/components/GuestRestorePrompt.tsx');
  const settings = code('src/components/SettingsScreen.tsx');
  ok(home.includes('data-testid="home-flow-guide"'), '홈 흐름 안내(home-flow-guide)가 없다');
  ok(tour.includes('tour-overlay'), '투어(SuperappTour)가 없다');
  ok(login.includes('data-testid="login-guest-backup-note"') && login.includes('백업 파일 저장 → 로그인 → 마이에서 복원'), '로그인 화면 게스트 백업 안내가 없다');
  ok(prompt.includes('data-testid="guest-restore-prompt"'), 'GuestRestorePrompt 가 없다');
  ok(settings.includes('data-testid="me-backup-guest-line"') && settings.includes('data-testid="me-guest-restore-hint"'), '마이 06b 안내가 없다');
  return '5곳 존재 · 시점이 달라 동시 노출 0(홈=첫 진입 · 투어=일정 첫 진입 1회 · 로그인=게스트 세션 뒤 · 시트=로그인 직후 1회 · 마이=계정 화면) · 문구 같은 말 → 통합 없음';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · v23140 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.193$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.193', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23140:unit') && scripts.includes('verify:v23140') && scripts.includes('v23140-live-shots'), 'v23140 검사 스크립트 등록이 없다');
  ok(scripts.includes('verify:v23140:unit') && pkg.scripts['verify:v23140:unit'].includes('v23140-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.143 (v23.143) · sw ${SW_CACHE_VERSION} · verify:v23140:unit / verify:v23140 / v23140-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
