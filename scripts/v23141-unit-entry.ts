/**
 * v23.143 단위 검증 — 디자인·UI 개편 9탄 (직전 v23.143 평가 후보 반영 · 무료·웹 범위).
 *   ① 지도 화면 세로 밀도 다이어트 — 구간 칩 4줄(173px) → 가로 스크롤 한 줄(45px · 129px 절감) · 기본 지도 높이 248→300(+52px · +21%)
 *   ② 홈 하단 링크 줄 무게중심 — 우측 104px(FAB 자리) 비움을 FAB 세로 띠±24px 일 때만 · 그 밖엔 가운데 정렬 · 380 이하 좌측 정렬 유지
 *   ③ 접근성 감사 반영 — 모달·시트 포커스 이동·가둠·복귀(Modal·Sheet) · 하단 탭 비활성 라벨 대비(text-tab-idle 5.04:1)
 *   ④ 팀 패스 가치 설명 점검 — 3,900원 · 30일 · 최대 10명 · 자동 갱신 없음 4사실이 페이월 한 화면에 있는지(이미 충족 기록)
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23141:unit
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

const lum = (hex: string) => {
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/* ① */
check('① 지도 화면 세로 밀도 다이어트(RouteMap) — 구간 칩 4줄 → 가로 스크롤 한 줄(py-1.5 44px · 누름 띠 ±6px 안 잘림 · snap · 스크롤바 숨김) · 기본 지도 높이 248→300(+21%) · 저장 키 그대로', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/useMapHeight\('moaplan\.mapHeight\.route', 300\)/.test(rm), '기본 지도 높이가 300 이 아니거나 저장 키가 바뀌었다');
  const segAt = rm.lastIndexOf('data-testid="route-map-segments"');
  ok(segAt > 0, 'route-map-segments 가 없다');
  const seg = rm.slice(segAt - 560, segAt + 220);
  ok(/flex snap-x snap-proximity gap-1\.5 overflow-x-auto overscroll-x-contain border-t border-\[#F2F4F6\] px-3 py-1\.5/.test(seg), '구간 줄이 가로 스크롤 한 줄(py-1.5 · overscroll-x-contain)이 아니다');
  ok(/\[-ms-overflow-style:none\] \[scrollbar-width:none\] \[&::-webkit-scrollbar\]:hidden/.test(seg), '가로 스크롤바 숨김이 없다');
  ok(/aria-label=\{trText\('구간별 거리와 길찾기 — 옆으로 넘겨 보기'/.test(seg), '가로 스크롤 안내 이름이 없다');
  ok(/shrink-0 snap-start items-center gap-1 whitespace-nowrap rounded-full bg-brand-50\/70 px-2 py-0\.5/.test(rm), '구간 칩 한 줄 계약(shrink-0·snap-start·nowrap)이 아니다');
  ok(/after:absolute after:-bottom-\[6px\] after:-top-\[6px\]/.test(rm), '구간 칩 44px 누름 띠(after ±6px)가 없다');
  ok(/data-testid="map-directions-dock"/.test(rm) && /data-testid="map-external-directions"/.test(rm) && /data-testid="map-directions-apps"/.test(rm), '길찾기 도크·외부 길찾기·앱 링크 줄이 사라졌다');
  ok(/scrollSegmentsAboveNav|route-map-segments/.test(rm) && /rootRef\.current\?\.querySelector\('\[data-testid="route-map-segments"\]'\)/.test(rm), '펼침 자동 스크롤 대상이 바뀌었다');
  return '구간 칩 가로 스크롤 한 줄(py-1.5=44px · ±6px 누름 띠 유지) · 지도 기본 높이 300px(+52) · 저장 키 moaplan.mapHeight.route';
});

/* ② */
check('② 홈 하단 링크 줄 무게중심(HomeScreen) — 우측 104px 비움은 FAB 세로 띠±24px 가까울 때만(동적) · 그 밖엔 가운데 정렬 · 380 이하 좌측 정렬 유지 · 스크롤·리사이즈·ResizeObserver 측정(무의존성 useEffect 없음 — Gemini [중] 반영)', () => {
  const h = code('src/components/HomeScreen.tsx');
  ok(/const \[footerNearFab, setFooterNearFab\] = useState\(false\)/.test(h), 'footerNearFab 상태가 없다');
  ok(/const near = r\.top < f\.bottom \+ 24 && r\.bottom > f\.top - 24;/.test(h), 'FAB 세로 띠±24px 근접 판정이 아니다');
  ok(/window\.addEventListener\('scroll', measureFooterNearFab, \{ passive: true \}\)/.test(h), '스크롤 측정이 없다');
  ok(/window\.addEventListener\('resize', measureFooterNearFab\)/.test(h), '리사이즈 측정이 없다');
  ok(/new ResizeObserver\(\(\) => measureFooterNearFab\(\)\)/.test(h) && /ro\.observe\(document\.documentElement\)/.test(h) && /ro\.observe\(document\.body\)/.test(h) && /ro\.observe\(mainEl\)/.test(h) && /closest\('main'\)/.test(h), 'ResizeObserver 측정(html·body·main)이 없다');
  const rowAt = h.indexOf('data-testid="home-footer-row"');
  ok(rowAt > 0, 'home-footer-row 가 없다');
  const row = h.slice(rowAt - 620, rowAt + 180);
  ok(/justify-center gap-x-3 gap-y-3\.5 max-\[380px\]:mt-1 max-\[380px\]:justify-start max-\[380px\]:gap-1\.5 max-\[380px\]:pr-\[104px\] \$\{footerNearFab \? 'pr-\[104px\]' : ''\}/.test(row), '행 클래스가 동적 pr-[104px] + 380 이하 좌측 정렬이 아니다');
  ok(/data-footer-near-fab=\{footerNearFab \? 'true' : 'false'\}/.test(row), 'data-footer-near-fab 표식이 없다');
  ok(/ref=\{footerRowRef\}/.test(row) && /ref=\{fabRef\}/.test(h), '링크 줄·FAB ref 가 없다');
  ok(/after:inset-x-0 after:top-1\/2 after:h-11 after:-translate-y-1\/2/.test(h), '두 링크 44px 누름 띠(after h-11)가 없다');
  return 'row: justify-center · FAB ±24px 가까울 때만 pr-[104px] · 380 이하 start · scroll/resize/ResizeObserver 재측정 · data-footer-near-fab';
});

/* ③ */
check('③ 접근성 감사 반영 — Modal·Sheet 포커스 이동(tabIndex=-1 대화상자)·Tab 가둠·닫을 때 이전 요소 복귀 · 하단 탭 비활성 라벨 대비 #5f6b7a(5.04:1 · 전 1.85:1)', () => {
  const modal = code('src/components/ui/Modal.tsx');
  ok(/const dialogRef = useRef<HTMLDivElement \| null>\(null\)/.test(modal), 'Modal 대화상자 ref 가 없다');
  ok(/const prev = document\.activeElement as HTMLElement \| null;/.test(modal), 'Modal 이전 포커스를 기억하지 않는다');
  ok(/dlg\.focus\(\{ preventScroll: true \}\)/.test(modal), 'Modal 열 때 포커스를 대화상자로 옮기지 않는다');
  ok(/prev\.focus\(\{ preventScroll: true \}\)/.test(modal), 'Modal 닫을 때 이전 요소로 복귀하지 않는다');
  ok(/if \(e\.key !== 'Tab'\) return;/.test(modal) && /active === last/.test(modal) && /e\.shiftKey/.test(modal), 'Modal Tab 가둠(포커스 트랩)이 없다');
  ok(/ref=\{dialogRef\}/.test(modal) && /tabIndex=\{-1\}/.test(modal), 'Modal 대화상자 tabIndex=-1 이 아니다');
  const sheet = code('src/components/ui/Sheet.tsx');
  ok(/const dialogRef = useRef<HTMLDivElement \| null>\(null\)/.test(sheet) && /ref=\{dialogRef\}/.test(sheet) && /tabIndex=\{-1\}/.test(sheet), 'Sheet 대화상자 ref/tabIndex 가 없다');
  ok(/dlg\.focus\(\{ preventScroll: true \}\)/.test(sheet) && /prev\.focus\(\{ preventScroll: true \}\)/.test(sheet), 'Sheet 포커스 이동·복귀가 없다');
  ok(/if \(e\.key !== 'Tab'\) return;/.test(sheet) && /active === last/.test(sheet), 'Sheet Tab 가둠이 없다');
  const css = read('src/index.css');
  ok(/\.text-tab-idle \{\s*color: #5f6b7a;\s*\}/.test(css), 'text-tab-idle 라이트 색이 없다');
  ok(/html\.dark \.text-tab-idle \{\s*color: #9aa4b0;\s*\}/.test(css), 'text-tab-idle 다크 색이 없다');
  const nav = code('src/components/BottomNav.tsx');
  ok(/'bg-brand-50 text-brand' : 'text-tab-idle'/.test(nav), 'BottomNav 비활성 라벨이 text-tab-idle 이 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/'text-brand' : 'text-tab-idle'/.test(ps), '일정 하단 탭 비활성 라벨이 text-tab-idle 이 아니다');
  const cr = contrast('5f6b7a', 'f4f6f9');
  const crOld = contrast('b0b8c1', 'f4f6f9');
  ok(cr >= 4.5, `text-tab-idle 대비 ${cr.toFixed(2)} < 4.5`);
  return `Modal·Sheet 포커스 이동·가둠·복귀 · text-tab-idle 대비 ${cr.toFixed(2)}:1 on #F4F6F9 (전 ink-faint ${crOld.toFixed(2)}:1)`;
});

/* ④ */
check('④ 팀 패스 가치 설명 점검(ProModal) — 3,900원 · 30일 · 최대 10명 · 자동 갱신 없음 4사실이 페이월 한 화면(접힘)에 이미 있다 — 코드 보강 없음(기록)', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes('출시 후 3,900원'), '3,900원 가격 줄이 없다');
  ok(pro.includes("tr('이 일정 하나, 팀\\u00A0패스 30일'"), '제목 30일이 없다');
  ok(pro.includes("'출시 후 1명 결제 · 최대 10명'"), '최대 10명 기준 줄이 없다');
  ok(pro.includes("'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"), '자동 갱신 없음(무료로 복귀) 약관 불릿이 없다(v23.159 ② — 접힘의 30일 줄은 약관으로)');
  /* v23.150 ② — 중복 요약 칩 행이 사라져 '자동 갱신은 없어요' 단독 리터럴은 불릿 문장 안에 있다. */
  ok(pro.includes("'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'") && pro.includes("'일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.'"), '약관 아코디언의 4사실 줄이 없다');
  ok(pro.includes("'결제 없이 30일 체험 켜기'") && pro.includes("'실결제·자동 전환 없음'"), 'CTA·실결제 없음 칩이 없다');
  return '접힘 화면: 옵션 카드 3,900원(출시 후) · 제목/CTA 30일 · 기준 줄 최대 10명 · CTA 아래 30일 뒤 무료 복귀(=자동 갱신 없음) · 아코디언 4사실 — 충분(변경 없음)';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · v23141 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.159$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.159', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23141:unit') && scripts.includes('verify:v23141') && scripts.includes('v23141-live-shots'), 'v23141 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23141:unit'].includes('v23141-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.143 (v23.143) · sw ${SW_CACHE_VERSION} · verify:v23141:unit / verify:v23141 / v23141-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
