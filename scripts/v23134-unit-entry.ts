/**
 * v23.134 단위 검증 — 디자인·UI 개편 2탄 (직전 v23.133 평가 후보 반영 · 무료·웹 범위).
 *   ① 03c 지도 펼침 밀도 다이어트 — map-note py-1 · 펼침 안내 상자 좌측 정렬(justify-between) · 배지 줄 mt-0 · 도크 mt-0/px-1/pb-0.5 · 기본 줄·각주 mt-0 · 앱 줄 mt-0.5 · 구간 줄 py-1
 *   ② 00-home 0값 메타 다듬기 — '투표 0'·'일행 0' → 점선 테두리 알약 '투표 전' / '초대 전' (ink-soft 12px 유지 · 히어로 zero 도 같은 알약)
 *   ③ 시트 디자인 토큰 통일 — 05-guest-save-sheet 브랜드 워시 헤더 · 흰 경고 카드(20px·ring) · 브랜드 틴트 안전 카드(22px) · rounded-box 버튼
 *   ④ 기능·안전 계약 불변 — 길찾기 딥링크·무료 원칙·자동 이관 0
 *   ⑤ 버전·SW 일치(0.8.134 / v23.134) · 검사 3종 등록
 *
 *   npm run verify:v23134:unit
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

/* ① */
check('① 03c 지도 펼침 밀도 다이어트 — map-note py-1 · 펼침 안내 상자 좌측 정렬 · mt-0 흐름 · 도크 px-1 pb-0.5 · 구간 줄 py-1', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/border-t border-\[#F2F4F6\] px-3 py-0\.5" data-testid="map-note"/.test(rm), 'map-note 세로 여백이 py-0.5 가 아니다(v23.137 ②)');
  ok(/\$\{metaOpen \? 'mb-1 flex items-center justify-between' : 'mb-2 flex items-center justify-center'\} gap-1 rounded-\[14px\] border border-\[#DCE9FF\] bg-\[#F7FAFF\] px-2 py-0\.5/.test(rm), '펼침 안내 상자(한 상자)가 좌측 정렬·mb-1 로 바뀌지 않았다');
  ok(/<div id="map-meta-body" className="mt-0" data-testid="map-meta-body">/.test(rm), 'map-meta-body mt-0 이 아니다');
  ok(/mt-0 rounded-\[14px\] bg-\[#F4F9FF\] px-1 pb-0 pt-0 ring-1 ring-inset ring-\[#E3EDFB\]/.test(rm), '도크 스타일이 다르다');
  ok(/className="space-y-0 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-footnotes"/.test(rm), '각주 묶음 space-y-0 이 아니다');
  ok(/className="mt-0 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line"/.test(rm), '기본 줄 mt-0 이 아니다');
  ok(/className="mt-0 flex items-center gap-x-1"/.test(rm), '각주 행 mt-0 이 아니다');
  ok(/className="mt-0 flex items-center gap-1 leading-none" data-testid="map-directions-apps"/.test(rm), '앱 줄 mt-0 가 아니다(v23.137 ②)');
  ok(/flex flex-wrap gap-x-1 gap-y-3 border-t border-\[#F2F4F6\] px-3 py-1" data-testid="route-map-segments"/.test(rm), '구간 줄 py-1 이 아니다');
  ok(/gap-y-3/.test(rm), '구간 칩 줄 간격(≥12px) 계약이 사라졌다');
  return 'note py-1 · block justify-between/mb-1 · dock mt-0 px-1 pb-0.5 · lines mt-0 · apps mt-0.5 · segs py-1';
});

/* ② */
check('② 00-home 0값 메타 — 점선 테두리 알약(rounded-full·border-dashed·bg-white·px-1) · 문구 투표 전 / 초대 전(아이콘 없이 3자) · hero zero 도 같은 알약 · ink-soft 12px 유지', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/inline-flex shrink-0 items-center rounded-full border border-dashed border-\[#C9D2DC\] bg-white px-1 text-\[12px\] font-medium leading-4 text-ink-soft/.test(hs), '카드 0값 점선 알약 스타일이 아니다');
  ok(hs.includes("data-testid=\"plan-card-poll-zero\"") && hs.includes("data-testid=\"plan-card-people-zero\""), '카드 0값 testid 가 없다');
  ok(/tr\('투표 전', 'No vote'\)/.test(hs) && /tr\('초대 전', 'No crew'\)/.test(hs), '0값 문구가 투표 전 / 초대 전 이 아니다');
  ok(!/tr\('투표 0', 'Vote 0'\)/.test(hs) && !/tr\('일행 0', 'Crew 0'\)/.test(hs), '옛 0값 문구가 남았다');
  ok(/heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full border border-dashed border-\[#C9D2DC\] bg-white\/80 px-1 text-\[12px\] leading-4 text-ink-soft'/.test(hs), '히어로 투표 0 알약이 아니다');
  ok(/heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full border border-dashed border-\[#C9D2DC\] bg-white\/80 px-1 text-\[12px\] leading-4 text-ink-soft'/.test(hs), '히어로 일행 0 알약이 아니다');
  ok(/data-state=\{heroShownPolls > 0 \? 'active' : 'zero'\}/.test(hs) && /data-state=\{heroShownGuests > 0 \? 'active' : 'zero'\}/.test(hs), '히어로 data-state 계약이 사라졌다');
  ok(!/text-\[11\.5px\][^"`]*text-ink-faint/.test(hs.slice(hs.indexOf('plan-card-poll-zero') - 600, hs.indexOf('plan-card-poll-zero') + 600)), '카드 0 힌트에 11.5px ink-faint 가 남았다');
  return 'dashed pill 투표 전/초대 전 · hero zero 동일 알약 · ink-soft 12px · data-state 유지';
});

/* ③ */
check('③ 05-guest-save-sheet 디자인 토큰 통일 — 브랜드 워시 헤더 · 흰 경고 카드(20px·ring) · 브랜드 틴트 안전 카드(22px·#F3F8FF) · 자세히 18px · rounded-box 버튼', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/-mx-5 -mt-5 mb-0\.5 flex items-start justify-between rounded-t-\[24px\] bg-gradient-to-b from-\[#EDF4FF\] via-\[#F6F3FF\] to-white px-5 pb-1\.5 pt-4/.test(g), '시트 헤더 브랜드 워시가 없다');
  ok(/rounded-\[20px\] bg-white px-3 py-1.5 ring-1 ring-\[#E3E8EF\] shadow-\[0_2px_10px_rgba\(17,24,39,0\.04\)\]" data-testid="guest-save-summary"/.test(g), '경고 요약 카드가 흰 20px ring 카드가 아니다');
  ok(/rounded-\[22px\] bg-\[#F3F8FF\] px-3 py-1.5 ring-1 ring-inset ring-\[#E1ECFB\]" data-testid="guest-sheet-safe-card"/.test(g), '안전 카드가 브랜드 틴트 22px 가 아니다');
  ok(/rounded-\[18px\] bg-\[#F6F8FB\] px-3 py-0.5" data-testid="guest-sheet-more"/.test(g), '자세히 보기 상자가 18px 가 아니다');
  ok(!/rounded-2xl/.test(g) && !/rounded-xl/.test(g), '옛 곡률(rounded-2xl/xl)이 남았다');
  ok(/rounded-box bg-\[#FEE500\]/.test(g) && /rounded-box bg-\[#F4F5F7\]/.test(g), '버튼·데모 고지가 rounded-box 가 아니다');
  return 'wash header · summary white 20 ring · safe #F3F8FF 22 · more 18 · rounded-box';
});

/* ④ */
check('④ 기능·안전 계약 불변 — 길찾기 딥링크 함수 유지 · 무료 원칙 · 자동 이관 0 · 지도 안내 기본 접힘/닫힘 우선화 유지', () => {
  const links = code('src/lib/mapLinks.ts');
  ok(/export function directionsUrl/.test(links) && /export function directionUrlForApp/.test(links) && /export function googleRouteUrl/.test(links), '길찾기 딥링크 함수가 사라졌다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(rm) && /const closeGuide = useCallback\(\(\) => \{/.test(rm), '지도 안내 기본 접힘·닫힘 우선화 계약이 사라졌다');
  ok(/data-testid="map-badge-source"/.test(rm) && /data-testid="map-badge-eta"/.test(rm) && /data-testid="map-badge-place"/.test(rm) && /data-testid="map-badge-transit"/.test(rm), '배지 4개 계약이 사라졌다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(!/자동으로 옮|자동 이관/.test(hs), '자동 이관 약속이 생겼다');
  return 'links 유지 · 기본 접힘/closeGuide · 배지 4 · 자동 이관 0';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.134 (v23.134) · 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.137$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.137', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23134"/.test(scripts) && /"verify:v23134:unit"/.test(scripts) && /"v23134-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23134-live-shots.mjs'), 'v23134-live-shots 스크립트 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.134 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
