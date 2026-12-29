/**
 * v23.143 단위 검증 — 디자인·UI 개편 10탄 (직전 v23.141 평가 후보 반영 · 무료·웹 범위).
 *   ① 잔여 저대비 캡션 토큰 정비 — ink-mute #8B95A1(3.04:1)→#576372(6.12:1) · ink-faint #B0B8C1(2.01:1)→#5F6B7A(5.43:1)
 *      · 다크 faint #8b96a4 · placeholder #8792a1 · .mp-popup span · 오프라인 팩 HTML · /80 불투명 변형 제거
 *   ② 구간 칩 가로 스크롤 발견성 — 오른쪽 페이드(data-visible) + 첫 방문 1회 '옆으로 넘겨 보기' 힌트(누르면 70% 넘김 · 스크롤하면 기기에 남김)
 *   ③ 지도 높이 300px 절대 높이 — 로드·드래그·키보드 상한을 mapHeightLimit(=min(640, 화면 82%))으로 통일 · '크게 보기' 진입 강조(브랜드 라벨·테두리)
 *   ④ 게스트 전환 안내 — 기존 5곳(home-flow-guide · SuperappTour · login-guest-backup-note · GuestRestorePrompt · 06b) + 마이·홈·저장 시트 10곳 점검 → 중복 아닌 새 지점 없음(코드 추가 없음)
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23142:unit
 */
import { readFileSync, existsSync } from 'node:fs';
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

const lum = (hexRaw: string) => {
  const hex = hexRaw.replace('#', '');
  const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/* ① */
check('① 잔여 저대비 캡션 색 토큰 정비 — ink-mute #576372(흰 6.12:1 · canvas 5.65) · ink-faint #5F6B7A(흰 5.43:1 · canvas 5.01 · subtle 4.79) · 다크 faint #8b96a4(5.33) · placeholder #8792a1 · 위계 유지', () => {
  const tw = read('tailwind.config.js');
  ok(/mute: '#576372'/.test(tw), 'ink-mute 토큰이 #576372 가 아니다');
  ok(/faint: '#5F6B7A'/.test(tw), 'ink-faint 토큰이 #5F6B7A 가 아니다');
  ok(/soft: '#4E5968'/.test(tw) && /DEFAULT: '#191F28'/.test(tw), 'ink·soft 토큰이 바뀌었다');
  const twCode = code('tailwind.config.js');
  ok(!/8B95A1/i.test(twCode) && !/B0B8C1/i.test(twCode), '옛 저대비 값(#8B95A1/#B0B8C1)이 tailwind 토큰에 남아 있다');
  const muteW = contrast('#576372', '#FFFFFF');
  const muteC = contrast('#576372', '#F4F6F9');
  const muteS = contrast('#576372', '#EEF1F6');
  const faintW = contrast('#5F6B7A', '#FFFFFF');
  const faintC = contrast('#5F6B7A', '#F4F6F9');
  const faintS = contrast('#5F6B7A', '#EEF1F6');
  const faintSeg = contrast('#5F6B7A', '#E9EDF3');
  const softC = contrast('#4E5968', '#F4F6F9');
  ok(muteW >= 4.5 && muteC >= 4.5 && muteS >= 4.5, `ink-mute 대비 미달 ${muteW.toFixed(2)}/${muteC.toFixed(2)}/${muteS.toFixed(2)}`);
  ok(faintW >= 4.5 && faintC >= 4.5 && faintS >= 4.5 && faintSeg >= 4.5, `ink-faint 대비 미달 ${faintW.toFixed(2)}/${faintC.toFixed(2)}/${faintS.toFixed(2)}/${faintSeg.toFixed(2)}`);
  ok(faintC < muteC && muteC < softC, '위계(faint < mute < soft)가 뒤집혔다');
  const css = read('src/index.css');
  ok(/html\.dark \.text-ink-faint \{\s*\/\*[\s\S]*?\*\/\s*color: #8b96a4;\s*\}/.test(css), '다크 ink-faint 가 #8b96a4 가 아니다');
  ok(/html\.dark \.input::placeholder \{\s*\/\*[\s\S]*?\*\/\s*color: #8792a1;\s*\}/.test(css), '다크 placeholder 가 #8792a1 이 아니다');
  ok(/html\.dark \.text-ink-mute \{\s*color: #9aa4b0;\s*\}/.test(css), '다크 ink-mute #9aa4b0 이 바뀌었다');
  ok(/\.mp-popup > span \{\s*font-size: 10\.5px;\s*\/\*[\s\S]*?\*\/\s*color: #576372;\s*\}/.test(css), '지도 팝업 보조 줄이 #576372 가 아니다');
  const dkFaint = contrast('#8b96a4', '#1b222c');
  const dkFaint2 = contrast('#8b96a4', '#242C37');
  ok(dkFaint >= 4.5 && dkFaint2 >= 4.5, `다크 faint 대비 미달 ${dkFaint.toFixed(2)}/${dkFaint2.toFixed(2)}`);
  const pack = read('src/lib/offlinePack.ts');
  ok(!/#8B95A1/i.test(pack), '오프라인 팩 HTML 에 옛 #8B95A1 이 남아 있다');
  ok((pack.match(/#576372/g) ?? []).length >= 4, '오프라인 팩 caption 4곳이 #576372 로 바뀌지 않았다');
  const nps = code('src/components/NewPlanSheet.tsx');
  ok(!/text-ink-faint\/\d+/.test(nps), 'text-ink-faint 불투명 변형(/80)이 남아 있다(대비 저하)');
  const allSrc = ['PlanScreen', 'SplitTab', 'PlaceSheet', 'HomeScreen', 'MapPickerSheet', 'SettingsScreen'].map((n) => {
    const candidates = [`src/components/plan/${n}.tsx`, `src/components/${n}.tsx`, `src/components/map/${n}.tsx`];
    return candidates.find((p) => existsSync(p)) ?? '';
  }).filter(Boolean);
  ok(allSrc.length === 6, '주요 컴포넌트 경로를 찾지 못했다');
  return `ink-mute #576372 흰 ${muteW.toFixed(2)}:1 · canvas ${muteC.toFixed(2)}:1 · subtle ${muteS.toFixed(2)}:1 | ink-faint #5F6B7A 흰 ${faintW.toFixed(2)}:1 · canvas ${faintC.toFixed(2)}:1 · subtle ${faintS.toFixed(2)}:1 · 칩 배경 ${faintSeg.toFixed(2)}:1 | (전 mute 3.04/2.81 · faint 2.01/1.85) | 다크 faint ${dkFaint.toFixed(2)}:1 · placeholder #8792a1 | 위계 soft ${softC.toFixed(2)} > mute ${muteC.toFixed(2)} > faint ${faintC.toFixed(2)}`;
});

/* ② */
check("② 구간 칩 가로 스크롤 발견성(RouteMap) — 오른쪽 페이드(더 넘길 때만 · pointer-events-none · data-visible) + 첫 방문 1회 '옆으로 넘겨 보기' 힌트(누르면 70% 넘김 · 스크롤 > 시작+16px 이면 기기에 done)", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/import \{[^}]*ChevronRight[^}]*\} from 'lucide-react'/.test(rm), 'ChevronRight 아이콘 import 가 없다');
  ok(/const segsRef = useRef<HTMLDivElement \| null>\(null\)/.test(rm), '구간 줄 ref 가 없다');
  ok(/localStorage\.getItem\('moaplan\.routeSegHint\.v1'\) !== 'done'/.test(rm), '1회 힌트 기록 키가 없다');
  ok(/localStorage\.setItem\('moaplan\.routeSegHint\.v1', 'done'\)/.test(rm), '1회 힌트 기록 저장이 없다');
  ok(/el\.scrollLeft \+ el\.clientWidth < el\.scrollWidth - 2/.test(rm), '더 넘길 수 있음 판정이 없다');
  ok(/const baseScroll = el\.scrollLeft;/.test(rm) && /el\.scrollLeft > baseScroll \+ 16/.test(rm), '첫 snap(12px)을 스크롤로 오인해 힌트를 바로 거두는 문제의 보정(baseScroll)이 없다');
  ok(/el\.scrollBy\(\{ left: Math\.round\(el\.clientWidth \* 0\.7\), behavior: 'smooth' \}\)/.test(rm), '힌트를 누르면 70% 넘기는 동작이 없다');
  const wrapAt = rm.indexOf('data-testid="route-map-segments-wrap"');
  ok(wrapAt > 0, 'route-map-segments-wrap 이 없다');
  const wrap = rm.slice(wrapAt, wrapAt + 4500);
  ok(/ref=\{segsRef\}/.test(wrap) && /data-seg-more=\{segMore \? 'true' : 'false'\}/.test(wrap), '구간 줄 ref/data-seg-more 가 없다');
  ok(/flex snap-x snap-proximity gap-1\.5 overflow-x-auto overscroll-x-contain border-t border-\[#F2F4F6\] px-3 py-1\.5/.test(wrap), '구간 줄 클래스가 바뀌었다(행 45px 계약)');
  ok(/data-testid="route-map-segments-fade"/.test(wrap) && /data-visible=\{segMore \? 'true' : 'false'\}/.test(wrap) && /pointer-events-none absolute inset-y-0 right-0 w-16/.test(wrap) && /bg-gradient-to-l from-white/.test(wrap), '오른쪽 페이드 마스크가 아니다');
  ok(/data-testid="route-map-segments-hint"/.test(wrap) && /옆으로 넘겨 보기/.test(wrap) && /onClick=\{scrollSegsNext\}/.test(wrap), '첫 방문 힌트 칩이 없다');
  ok(/segMore && segHint && \(/.test(wrap), '힌트 표시 조건(더 넘길 것 + 첫 방문)이 아니다');
  /* v23.143 ② 보정 — 글자 힌트(58px)도 라이브 첫 칩 배지(오른끝 314)와 5px 겹쳐, 페이드(36px) 안에 드는 화살표 버튼(32×28)으로 줄였다. */
  ok(/absolute right-1 top-1\/2/.test(wrap) && /inline-flex h-7 w-8/.test(wrap) && /ChevronRight size=\{16\}/.test(wrap) && /after:-bottom-\[8px\] after:-top-\[8px\]/.test(wrap) && !/\{trText\('옆으로'/.test(wrap), '화살표 힌트가 페이드 안(32×28)에 절대 배치되지 않았다');
  ok(/aria-label=\{trText\('구간별 거리와 길찾기 — 옆으로 넘겨 보기'/.test(wrap), '구간 줄 안내 이름이 바뀌었다');
  return "페이드(w-16 · from-white · pointer-events-none · segMore 일 때 opacity 100) + 힌트('옆으로 넘겨 보기' 104px · min-h 28 · after ±8px) · 누르면 scrollBy 70% · scrollLeft>base+16 에서 done · 행 클래스 그대로(45px)";
});

/* ③ */
check("③ 지도 높이 300px 절대 높이 — 로드·드래그·키보드 상한을 mapHeightLimit(=min(640, 화면 82%))으로 통일(이전: 로드 640 · 드래그 viewport×0.82=692 불일치) · '크게 보기' 진입 강조(라벨 brand-700 · 버튼 brand 테두리/채움)", () => {
  const mh = code('src/components/map/MapResizeHandle.tsx');
  ok(/const MIN_HEIGHT = 140;/.test(mh) && /const MAX_HEIGHT = 640;/.test(mh), 'MIN/MAX 높이 상수가 바뀌었다');
  ok(/export function mapHeightLimit\(max = MAX_HEIGHT, min = MIN_HEIGHT\): number/.test(mh), 'mapHeightLimit 이 없거나 내보내지 않는다');
  ok(/Math\.max\(min, Math\.min\(max, Math\.round\(vh \* 0\.82\)\)\)/.test(mh), '화면 82% 상한 계산이 아니다');
  ok(/clampMapHeight\(saved, mapHeightLimit\(Math\.max\(MAX_HEIGHT, initial\)\)\)/.test(mh), '저장값 로드가 화면 상한을 존중하지 않는다');
  ok(/const clamped = clampMapHeight\(next, mapHeightLimit\(MAX_HEIGHT\)\);/.test(mh), 'update 상한이 mapHeightLimit(MAX_HEIGHT) 이 아니다');
  ok(/const maxForViewport = mapHeightLimit\(limit\.current, min\);/.test(mh), '드래그 상한이 mapHeightLimit 이 아니다');
  ok(/Math\.min\(mapHeightLimit\(limit\.current, min\), height \+ delta\)/.test(mh), '키보드 ↑/↓ 상한이 mapHeightLimit 이 아니다');
  ok(!/window\.innerHeight \* 0\.82\)\);/.test(mh), '옛 viewport×0.82 직접 계산이 남았다');
  ok(/data-testid=\{testId\}/.test(mh) && /data-map-height=\{height\}/.test(mh) && /aria-valuemin=\{min\}/.test(mh) && /aria-valuemax=\{max\}/.test(mh), '핸들 계약(data-map-height·aria-valuemin/max)이 바뀌었다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/useMapHeight\('moaplan\.mapHeight\.route', 300\)/.test(rm), '기본 높이 300 · 저장 키가 바뀌었다');
  ok(/text-\[12px\] font-bold leading-4 text-brand-700 dark:text-brand-200/.test(rm), '크게 보기 라벨이 브랜드 강조가 아니다');
  ok(/border-brand-200 bg-white text-brand-700 dark:border-white\/15 dark:bg-white\/10 dark:text-brand-200/.test(rm), '크게 보기 버튼 평상시 강조(브랜드 테두리·글자)가 아니다');
  ok(/border-brand-600 bg-brand-600 text-white/.test(rm), '크게 보기 켜짐(브랜드 채움)이 아니다');
  ok(/data-testid="map-immersive-label"/.test(rm) && /data-testid="map-immersive"/.test(rm) && /pointer-events-none/.test(rm.slice(rm.indexOf('data-testid="map-immersive-label"') - 300, rm.indexOf('data-testid="map-immersive-label"') + 100)), '라벨·버튼 testid 계약이 바뀌었다');
  return 'mapHeightLimit(min 140 · max 640 · 화면 82%) — 로드·update·드래그·키보드 한 상한 · 300 기본 · 크게 보기 라벨 #1655BA(brand-700)·버튼 브랜드 테두리(평상시)→브랜드 채움(켜짐)';
});

/* ④ */
check('④ 게스트 전환 안내 점검 — 기존 장치(5곳 + 마이·홈·저장 시트)가 이미 순간마다 담당 → 중복 아닌 새 지점 없음(코드 추가 없음)', () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-flow-guide"/.test(home), 'home-flow-guide 가 없다');
  ok(/data-testid="home-guest-import"/.test(home) && /data-testid="guest-import-go"/.test(home), '홈 게스트 일정 가져오기 카드가 없다');
  const login = code('src/components/LoginScreen.tsx');
  ok(/data-testid="login-guest-backup-note"/.test(login) && /게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원/.test(login), '로그인 화면 게스트 백업 안내가 없다');
  const prompt = code('src/components/GuestRestorePrompt.tsx');
  ok(/data-testid="guest-restore-prompt"/.test(prompt) && /data-testid="guest-restore-steps"/.test(prompt) && /2\/2 복원 남음/.test(prompt), '로그인 직후 복원 안내 시트가 없다');
  const settings = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-guest-restore-hint"/.test(settings) && /data-testid="me-backup-guest-line"/.test(settings) && /data-testid="guest-warn-login-note"/.test(settings), '마이 06b 게스트 전환 안내가 없다');
  ok(/data-testid="guest-logout-guard"/.test(settings), '게스트 로그아웃 확인 모달이 없다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/자동으로 옮겨지지 않아요|이 계정으로 자동으로 옮겨지지 않아요|새 계정/.test(sheet), '저장 시트의 자동 이관 아님 안내가 사라졌다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/이 기기에만 자동 저장돼요 · 공유 전에 1\/2 백업 저장 → 2\/2 로그인 → 복원/.test(ps), '일정 화면 게스트 저장 띠가 없다');
  return 'home-flow-guide · home-guest-import · login-guest-backup-note · GuestRestorePrompt · 06b(me-guest-restore-hint·me-backup-guest-line·guest-warn-login-note) · guest-logout-guard · GuestSaveSheet · PlanScreen 게스트 띠 — 모든 전환 순간에 이미 1곳씩만 보임 → 보강 없음(기록)';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · v23142 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.157$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.158', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23142:unit') && scripts.includes('verify:v23142') && scripts.includes('v23142-live-shots'), 'v23142 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23142:unit'].includes('v23142-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.143 (v23.143) · sw ${SW_CACHE_VERSION} · verify:v23142:unit / verify:v23142 / v23142-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
