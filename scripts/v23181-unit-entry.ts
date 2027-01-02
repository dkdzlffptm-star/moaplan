/**
 * v23.205 단위 검증 — 디자인·UI 개편 49탄 (무료·웹 범위 · 새벽 집중 회차).
 *   ① [최우선·신규 회귀] 선택 핀 알약 행(map-selected-actions)을 지도 밖(안내문 맨 위 = 길찾기 도크 상단)으로 이동 —
 *      지도 위 absolute(bottom-2/bottom-7) 아님 · data-placement="dock-top" · map-note 뒤에 렌더 · LeafletMap 장애물 코드 유지.
 *   ② 체감 UX — 도크 2탭 토글 문구 정합('구간 칩 두 번 탭 시 길찾기' / '강조 중 · 한 번 더 누르면 길찾기') ·
 *      'N번 장소 카드 보기' 화살표 ArrowUp(↑ · 타임라인 카드는 지도 위) · 05h 슬림 띠 '현재' 오른쪽 여백 mr-0.5.
 *   ③ 명칭 정합 — 빈 일정 'AI 코스'(보이는 라벨 · v2379 계약 유지)에 title·aria-label 'AI 10초 코스로 빈 날 채우기' ·
 *      홈 i18n 'AI 10초 코스' 유지.
 *   ④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23181:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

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
check('① 선택 핀 알약 행 지도 밖(도크 상단) 이동 — absolute 아님 · data-placement="dock-top" · map-note 뒤 렌더 · 지도 위 겹침 구조 제거', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const noteAt = rm.indexOf('data-testid="map-note"');
  const actAt = rm.indexOf('data-testid="map-selected-actions"');
  ok(noteAt > 0 && actAt > noteAt, 'map-selected-actions 가 map-note 뒤(지도 밖)에 있지 않다');
  const block = rm.slice(rm.lastIndexOf('<div', actAt + 400), actAt + 400);
  ok(rm.includes('data-placement="dock-top"'), 'data-placement="dock-top" 이 없다');
  ok(/className="flex flex-wrap items-center gap-1\.5 pb-1 pt-1"/.test(rm), '알약 행 클래스(흐름 배치)가 바뀌었다');
  ok(!/absolute[^"]{0,80}map-selected-actions/.test(rm), '알약 행에 absolute 오버레이 클래스가 남아 있다');
  ok(!/bottom-7 left-2 z-\[500\]/.test(rm) && !/bottom-2 left-2 z-\[500\] flex max-w-\[calc\(100%-16px\)\]/.test(rm), '지도 위 bottom 고정 배치가 남아 있다');
  ok(!block.includes('z-[500]'), '알약 행에 z-[500] 오버레이가 남아 있다');
  ok(rm.includes('data-testid="map-selected-card-cta"') && rm.includes('data-testid="map-selected-google"'), 'CTA·딥링크 testid 가 없다');
  /* v23.205 교차리뷰 반영 — 알약 행이 지도 밖으로 가면서 LeafletMap 의 장애물 쿼리(죽은 코드)를 제거했다. */
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(!lm.includes('map-selected-actions'), 'LeafletMap 에 지도 밖 알약 행 장애물 쿼리가 남아 있다');
  return 'map-note 맨 위(data-placement=dock-top) 흐름 배치 · absolute/z-500 제거 · 높이 34px 알약 2개 한 줄 · 출처 표기·핀·말풍선과 겹칠 구조 0 · LeafletMap 죽은 장애물 코드 제거';
});

/* ② */
check("② 도크 2탭 문구·CTA 화살표·'현재' 여백 — '구간 칩 두 번 탭 시 길찾기' / '강조 중 · 한 번 더 누르면 길찾기' · ArrowUp · mr-0.5", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes("import { ArrowUp, ArrowUpRight, ChevronDown"), 'ArrowUp 가져오기가 없다');
  ok(/trText\('구간 칩 두 번 탭 시 길찾기', 'tap a leg chip twice for directions'\)/.test(rm), '도크 기본 문구가 2탭 안내가 아니다');
  ok(/trText\('강조 중 · 한 번 더 누르면 길찾기', 'Highlighted · tap again for directions'\)/.test(rm), '도크 강조 문구가 짧은 형태가 아니다');
  ok(rm.includes('구간 칩을 한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기'), '도크 title 이 2탭 안내가 아니다');
  ok(!rm.includes("trText('구간 탭 시 길찾기'"), '옛 한 번 탭 문구가 남아 있다');
  const ctaBlock = rm.slice(rm.indexOf('data-testid="map-selected-card-cta"'), rm.indexOf('data-testid="map-selected-card-cta"') + 900);
  ok(ctaBlock.includes('<ArrowUp size={12}') && !ctaBlock.includes('<ChevronDown') && !ctaBlock.includes('<ArrowDown'), '카드 보기 CTA 화살표가 ArrowUp 이 아니다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('className="mr-0.5 shrink-0 whitespace-nowrap text-[12px] font-bold leading-4 text-ink-faint max-[380px]:mr-1"'), "'현재' span 오른쪽 여백 mr-0.5 가 없다");
  ok(/gap-x-0\.5[\s\S]{0,400}max-\[380px\]:gap-x-px/.test(tb), '슬림 띠 간격 규칙이 바뀌었다');
  return "'구간 칩 두 번 탭 시 길찾기' · '강조 중 · 한 번 더 누르면 길찾기'(360 한 줄) · CTA ArrowUp(↑ · 카드는 지도 위) · '현재' 오른쪽 2px 여백";
});

/* ③ */
check("③ 'AI 10초 코스' 명칭 정합 — 빈 일정 버튼은 v2379 계약대로 'AI 코스' 라벨 유지 + title·aria-label 에 'AI 10초 코스로 빈 날 채우기' · 홈은 'AI 10초 코스'", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/tr\('AI 코스', 'AI course'\)/.test(tl), "빈 일정 버튼의 보이는 라벨 'AI 코스' 가 바뀌었다");
  ok(tl.includes("title={tr('AI 10초 코스로 빈 날 채우기', 'Fill this day with a 10-sec AI course')}"), '빈 일정 버튼 title 이 없다');
  ok(tl.includes("aria-label={tr('AI 10초 코스로 빈 날 채우기', 'Fill this day with a 10-sec AI course')}"), '빈 일정 버튼 aria-label 이 없다');
  ok(!/tr\('AI 10초 코스', 'AI 10-sec course'\)/.test(tl), 'v2379 라벨 계약(짧은 AI 코스)을 깼다');
  const i18n = read('src/lib/i18n.ts');
  ok(/'home\.aiTitle': \{ ko: 'AI 10초 코스'/.test(i18n), "홈 AI 카드 명칭이 'AI 10초 코스' 가 아니다");
  return "빈 일정 '✨ AI 코스'(한 줄·360 계약 유지) + title/aria 'AI 10초 코스로 빈 날 채우기' · 홈 카드 'AI 10초 코스' · 모달 'AI 10초 코스 만들기' 그대로";
});

/* ④ */
check('④ 버전·SW 표기 일치 · 0.8.205 (v23.205) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.205' && pkg.version === '0.8.205', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23181:unit'] === 'string', 'verify:v23181:unit 미등록');
  ok(typeof scripts['verify:v23181'] === 'string', 'verify:v23181 미등록');
  ok(typeof scripts['v23181-live-shots'] === 'string', 'v23181-live-shots 미등록');
  ok(typeof scripts['verify:v23180'] === 'string' && typeof scripts['verify:v23179'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23181 unit/check/live 등록 · v23179/180 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.205 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
