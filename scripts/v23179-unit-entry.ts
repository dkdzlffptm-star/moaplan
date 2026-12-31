/**
 * v23.180 단위 검증 — 디자인·UI 개편 47탄 (무료·웹 범위 · 정기 회차).
 *   ① 핀 말풍선 자동 자리 완성 — 다른 핀 상자 ±20px(보이는 원 15 + 여유 5) · 관용 0 · 장애물에
 *      'N번 장소 카드 보기' 알약 행(map-selected-actions)과 지도 하단 여백 띠 · 위 자리 내려 앉힘(≤6px) ·
 *      위 자리 좌우 비킴 확대(폭 절반−22 · 상한 120) + 꼬리 x 재앵커(tipEl.style.left) · 지도 크기 변화 재배치.
 *   ② 03-map-12places '칩으로' 고아 단어 — 빠짐 안내를 뜻 단위 두 줄(span[data-omitted-line])로 나누고 break-keep ·
 *      두 줄을 빈칸으로 이은 문장은 이전과 같다.
 *   ③ Google Maps 키 활성/OSM 폴백 두 환경 — verify:v23138 · verify:v23139 는 Leaflet 계약이라 지도 선택을
 *      'basic' 으로 고정(명시적 OSM 환경) · v23138 ④ 문구 계약을 현재 문구로.
 *   ④ OSM 폴백 해외 장소 '구글맵에서 보기' 딥링크 — 선택 핀 알약 행(map-selected-actions)에 map-selected-google ·
 *      overseas && activeMap === 'basic' 일 때만 · google 검색 URL · aria '평점·리뷰·영업시간'.
 *   ⑤ 버전 0.8.180 (v23.180) · SW moaplan-v23.180 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23179:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { mapAppUrl } from '../src/lib/mapLinks';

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
check('① 핀 말풍선 자동 자리 완성 — 핀 상자 ±20(여유 5) · 관용 0 · 알약 행·지도 하단 여백 장애물 · 위 자리 내려 앉힘 ≤6 · 좌우 비킴 확대 + 꼬리 재앵커 · 지도 크기 변화 재배치', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/const POPUP_PIN_HALF = 20;/.test(lm), 'POPUP_PIN_HALF 20 이 없다');
  ok(/const POPUP_CLEAR = 4;/.test(lm), 'POPUP_CLEAR 4 가 없다');
  ok(/const MAP_BOTTOM_MARGIN = 6;/.test(lm), '지도 하단 여백 띠 상수(6)가 없다');
  ok(/const MAX_ABOVE_SLIDE = 6;/.test(lm), '위 자리 내려 앉힘 상한(6)이 없다');
  ok(/const MAX_NUDGE = 64;/.test(lm) && /const MAX_NUDGE_CAP = 120;/.test(lm) && /const MAX_NUDGE_BELOW = 44;/.test(lm), '비킴 한도 상수(64·120·44)가 없다');
  ok(lm.includes("document.querySelector('[data-testid=\"map-selected-actions\"]')"), '선택 알약 행을 장애물로 읽지 않는다');
  ok(/obstacles\.push\(\{ l: mapRect\.left, r: mapRect\.right, t: mapRect\.bottom - MAP_BOTTOM_MARGIN, b: mapRect\.bottom \+ 1 \}\)/.test(lm), '지도 하단 여백 띠 장애물이 없다');
  ok(/r\.right > b\.l && r\.left < b\.r && r\.bottom > b\.t && r\.top < b\.b;/.test(lm), '관용 0 겹침 판정이 아니다');
  ok(/const overlapCount = \(r: DOMRect\) => obstacles\.reduce/.test(lm), 'obstacles 로 겹침을 세지 않는다');
  ok(/let slide = 0;/.test(lm) && /slide = Math\.max\(slide, Math\.ceil\(b\.b - base\.top\)\);/.test(lm) && /if \(slide > 0 && slide <= MAX_ABOVE_SLIDE\) candidates\.push\(\{ pos: 'above', dx: 0, dy: slide, below: false \}\);/.test(lm), '위 자리 내려 앉힘 후보가 없다');
  ok(/const maxAboveNudge = Math\.min\(MAX_NUDGE_CAP, Math\.max\(MAX_NUDGE, Math\.round\(base\.width \/ 2\) - 22\)\);/.test(lm), '위 자리 비킴 확대 계산이 없다');
  ok(lm.includes("el.querySelector('.leaflet-popup-tip-container')") && /tipEl\.style\.left = `\$\{off\}px`;/.test(lm), '꼬리 x 재앵커가 없다');
  ok(/if \(size\.x > 0 && size\.y > 0 && popup && !avoidingRef\.current && typeof popup\.isOpen === 'function' && popup\.isOpen\(\)\) \{/.test(lm), '지도 크기 변화 시 재배치가 없다');
  ok(lm.includes('window.cancelAnimationFrame(resizeAvoidRafRef.current)') && lm.includes('const resizeAvoidRafRef = useRef<number | null>(null);'), 'resize 재배치 rAF 디바운스가 없다');
  ok(/el\.setAttribute\('data-mp-popup-pos', best\.pos\)/.test(lm) && /el\.setAttribute\('data-mp-popup-overlap', String\(best\.count\)\)/.test(lm) && /el\.classList\.toggle\('mp-popup-below', below\)/.test(lm), '자리 기록·꼬리 반전이 없다');
  ok((lm.match(/map\.panBy\(/g) ?? []).length === 1, 'panBy 가 한 번이 아니다(최소 팬 유지)');
  return '핀 ±20(여유 5) · 관용 0 · obstacle=핀+알약 행+하단 6px 띠 · 위 자리 dy≤6 내려 앉힘 · 비킴 ≤ min(120, 폭/2−22) · 꼬리 left 재앵커 · invalidate 후 재배치 · panBy 1';
});

/* ② */
check("② 03-map-12places 빠짐 안내 — 뜻 단위 두 줄(span[data-omitted-line]) · break-keep · 두 줄 문장은 이전과 같다", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-route-omitted"/.test(rm) && /break-keep/.test(rm), 'map-route-omitted 또는 break-keep 이 없다');
  ok(rm.includes('data-omitted-line="1"') && rm.includes('data-omitted-line="2"'), '두 줄 span 이 없다');
  ok(/곳만 구글맵에 연결 —`/.test(rm) && /곳만 지도 앱에 연결 —`/.test(rm), '첫 줄이 이음표(—)로 끝나지 않는다');
  ok(rm.includes('`${koList} 빠짐 · 그 구간은 구간 칩으로`'), '둘째 줄 문구가 없다');
  ok(!/곳만 구글맵에 연결 — \$\{koList\} 빠짐/.test(rm), '예전 한 줄 템플릿이 남았다');
  ok(/data-omitted-numbers=\{routeCoverage\.omittedNumbers\.join\(','\)\}/.test(rm), 'data-omitted-numbers 가 바뀌었다');
  return "첫 줄 '좌표 있는 12곳 중 11곳만 구글맵에 연결 —' · 둘째 줄 '11번 빠짐 · 그 구간은 구간 칩으로' · innerText(정규화) 동일";
});

/* ③ */
check("③ Google Maps 키 활성/OSM 폴백 두 환경 — verify:v23138 · v23139 는 지도 선택을 'basic' 으로 고정(명시적 OSM) · v23138 ④ 문구 계약 현재 문구", () => {
  for (const f of ['scripts/v23138-check.mjs', 'scripts/v23139-check.mjs']) {
    const s = read(f);
    ok(s.includes("'moaplan.map.choice.v1': 'basic'"), `${f} 가 지도 선택을 basic 으로 고정하지 않는다`);
    ok(/환경에 기대지 않도록/.test(s), `${f} 에 이유 주석이 없다`);
  }
  const c38 = read('scripts/v23138-check.mjs');
  ok(c38.includes('OpenStreetMap(오픈스트리트맵) · 핀·동선을 이 지도 위에 그려요. 영업시간·평점은 담기지 않아요.'), 'v23138 ④ 기대 문구가 현재 문구가 아니다');
  ok(c38.includes("const need = ['핀·동선을', '영업시간·평점은'];"), 'v23138 ④ nowrap 어절이 현재 문구와 다르다');
  return "v23138/v23139 initScript → localStorage 'moaplan.map.choice.v1'='basic' · v23138 ④ = BADGE_DETAIL.source 현 문구";
});

/* ④ */
check("④ OSM 폴백 해외 장소 '구글맵에서 보기' 딥링크 — overseas && activeMap==='basic' · map-selected-google · google 검색 URL · aria 평점·리뷰·영업시간", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('data-testid="map-selected-actions"') && rm.includes('data-testid="map-selected-google"'), '알약 행·딥링크 testid 가 없다');
  ok(/selectedMarker && overseas && activeMap === 'basic'/.test(rm), '해외 OSM 폴백 조건이 아니다');
  ok(/selectedPlaceItem\?\.title \?\? selectedMarker\.title/.test(rm) && /lat: selectedMarker\.lat,\s*lng: selectedMarker\.lng,/.test(rm), '딥링크 좌표·이름이 없다');
  ok(rm.includes("'구글맵에서 이 장소의 평점·리뷰·영업시간 보기 — 무료 · 새 창'") && /구글맵에서 열기 — 평점·리뷰·영업시간 · 새 창/.test(rm), 'aria/title 에 평점·리뷰·영업시간 안내가 없다');
  ok(/href=\{selectedGoogleUrl\}[\s\S]{0,120}target="_blank"[\s\S]{0,80}rel="noreferrer"/.test(rm), '새 창·noreferrer 가 없다');
  const href = mapAppUrl('google', { title: '난바 호텔 체크인', address: '일본 오사카', lat: 34.666, lng: 135.5012 });
  ok(href === `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('난바 호텔 체크인 일본 오사카')}`, href);
  const href2 = mapAppUrl('google', { title: '도톤보리', address: '', lat: 34.6687, lng: 135.5013 });
  ok(href2.startsWith('https://www.google.com/maps/search/?api=1&query='), href2);
  return `구글 검색 딥링크 '${decodeURIComponent(href.split('query=')[1])}' · overseas+basic 에서만 · 알약 행 한 줄(34px)`;
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.180 (v23.180) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.180' && pkg.version === '0.8.180', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23179:unit'] === 'string', 'verify:v23179:unit 미등록');
  ok(typeof scripts['verify:v23179'] === 'string', 'verify:v23179 미등록');
  ok(typeof scripts['v23179-live-shots'] === 'string', 'v23179-live-shots 미등록');
  ok(typeof scripts['verify:v23178'] === 'string' && typeof scripts['verify:v23177'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23179 unit/check/live 등록 · v23177/178 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.180 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
