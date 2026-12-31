/**
 * v23.179 단위 검증 — 디자인·UI 개편 46탄 (무료·웹 범위 · 정기 회차).
 *   ① 05b-320-expanded 라이브 경계 걸침 실제 수정 — snapFooterBoundary 가 '걸친 줄 내리기' 뒤에도
 *      이음표(—) 끝 줄 보정까지 이어서 확인(최대 4패스 · continue). v23.179 은 걸친 줄에서 return 해
 *      라이브(291.1→286.4)에서 이음표 보정이 한 번도 실행되지 않았다.
 *   ② 핀 선택 말풍선이 흐린 핀을 가리지 않게 — LeafletMap 이 연린 팝업을 기억(openPopupRef)하고
 *      핀 흔들기(spread)가 핀을 옮긴 뒤 그 새 자리 기준으로 avoidPopupOverlap 을 다시 실행한다(재진입 가드 safeAvoidPopup).
 *   ③ 구간 칩 UX — 첫 탭=구간 강조(스티키) · 같은 칩 한 번 더=외부 길찾기. 누르는 동안만 강조하던
 *      onPointerDown/onTouchStart 핸들러 제거 · onClick={onSegClick} · 도크 '구간 강조 중 · 칩을 한 번 더 누르면 길찾기'.
 *   ④ 12곳 초과 시 빠지는 핀 번호 — googleRouteCoverage(points, numbers).omittedNumbers(실제 waypoints slice 제외 ·
 *      12곳 → [11] · 20곳 → 11~19) · RouteMap 이 located.map(r => r.idx + 1) 을 넘겨 data-omitted-numbers · 문구에 '11번 빠짐'.
 *   ⑤ 버전 0.8.179 (v23.179) · SW moaplan-v23.179 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23178:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { GOOGLE_ROUTE_MAX_PLACES, GOOGLE_ROUTE_MAX_WAYPOINTS, googleRouteCoverage, googleRouteUrl } from '../src/lib/mapLinks';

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
check('① 05b-320-expanded — snapFooterBoundary: 걸친 줄을 내린 뒤(continue) 이음표(—) 끝 줄까지 최대 4패스로 확인', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes('for (let pass = 0; pass < 4; pass += 1)'), '4패스 루프 없음');
  ok(/let crossed: \{ top: number \} \| null = null;/.test(pm), '걸친 줄 기록 변수 없음');
  ok(/if \(crossed\) \{\n      const shift = footTop - crossed\.top;\n      if \(shift <= 0 \|\| shift >= 28\) return;\n      dlg\.scrollTop = Math\.max\(0, dlg\.scrollTop - shift\);\n      continue;\n    \}/.test(pm), '걸친 줄 내린 뒤 continue 로 이어지지 않는다');
  ok(pm.includes('/[—–\\-·,]\\s*$/.test(last.text.trim())'), '이음표 끝 판정 없음');
  ok(pm.includes('dlg.scrollTop = Math.max(0, dlg.scrollTop - shift);\n  }\n}\n\nexport function ProModal'), '마지막 보정 뒤 루프 끝 없음');
  return '걸친 줄 1패스(continue) → 이음표 줄 2패스 → 확인 3패스 · 상한 4회';
});

/* ② */
check('② 핀 팝업 — 핀 흔들기 뒤 열린 팝업 자리 재계산(openPopupRef · popupclose · safeAvoidPopup 재진입 가드)', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(lm.includes('const openPopupRef = useRef<L.Popup | null>(null);'), 'openPopupRef 없음');
  ok(lm.includes('openPopupRef.current = popup;'), 'popupopen 기록 없음');
  ok(lm.includes("map.on('popupclose'") && lm.includes('openPopupRef.current = null;'), 'popupclose 정리 없음');
  ok(lm.includes('if (changed && openPopup && !avoidingRef.current && typeof openPopup.isOpen === \'function\' && openPopup.isOpen()) {'), '흔들기 뒤 재계산 조건 없음');
  ok(lm.includes('if (!avoidingRef.current && openPopup.isOpen()) safeAvoidPopup(openPopup);'), '재계산 호출 없음');
  ok(lm.includes('const safeAvoidPopup = (popup: L.Popup) => {') && lm.includes('if (avoidingRef.current) return;') && lm.includes('avoidingRef.current = false;'), '재진입 가드 없음');
  ok(lm.includes('window.requestAnimationFrame(() => safeAvoidPopup(popup));'), 'popupopen 초기 배치가 가드 밖이다');
  return 'spread 로 핀이 움직이면(changed) 열린 팝업을 새 자리에서 다시 배치 · 가드로 panBy→moveend 루프 차단';
});

/* ③ */
check('③ 구간 칩 UX — 첫 탭 강조 · 같은 칩 한 번 더 외부 길찾기 · 도크 안내 갱신 · 누름 전용 핸들러 제거', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!rm.includes('onPointerDown={pressLeg}') && !rm.includes('onTouchStart={pressLeg}') && !rm.includes('pressLeg'), '누름 전용 핸들러 잔존');
  ok(rm.includes('onClick={onSegClick}'), 'onClick 핸들러 없음');
  ok(rm.includes('if (legActive) return;') && rm.includes('e.preventDefault();') && !rm.includes('e.detail === 0'), '토글 규칙 없음(키보드도 같은 두 단계)');
  ok(rm.includes("trText('구간 강조 중 · 칩을 한 번 더 누르면 길찾기'"), '강조 중 도크 문구 없음');
  ok(rm.includes('다시 누르면 이 구간 실제 길찾기 열기'), '강조 중 aria 없음');
  ok(rm.includes('한 번 누르면 지도에 이 구간 강조 · 한 번 더 누르면 이 구간 실제 길찾기 열기'), '기본 title 두 단계 안내 없음');
  ok(rm.includes("const [activeLeg, setActiveLeg] = useState<{"), 'activeLeg 상태 없음');
  return '첫 탭 setActiveLeg(스티키) · 재탭 <a> 기본 동작 · 키보드 Enter 도 같은 두 단계 · 도크/aria/title 안내';
});

/* ④ */
check('④ googleRouteCoverage — 실제로 빠지는 핀 번호(omittedNumbers): 11곳 0 · 12곳 [11] · 20곳 11~19 · 번호 매핑', () => {
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `P${i + 1}`, lat: 34.5 + i * 0.01, lng: 135.4 + i * 0.01 }));
  ok(GOOGLE_ROUTE_MAX_PLACES === 11 && GOOGLE_ROUTE_MAX_WAYPOINTS === 9, '상수');
  const c11 = googleRouteCoverage(mk(11));
  ok(c11.total === 11 && c11.omitted === 0 && c11.omittedNumbers.length === 0, JSON.stringify(c11));
  const c12 = googleRouteCoverage(mk(12));
  ok(c12.omitted === 1 && JSON.stringify(c12.omittedNumbers) === '[11]', JSON.stringify(c12));
  const c20 = googleRouteCoverage(mk(20));
  ok(c20.omitted === 9 && JSON.stringify(c20.omittedNumbers) === '[11,12,13,14,15,16,17,18,19]', JSON.stringify(c20));
  /* 12곳 URL 의 waypoints 9개 = 2..10번 · 도착 = 12번 → 빠진 곳은 11번 하나(번호와 실제 제외 일치) */
  const url = googleRouteUrl(mk(12)) ?? '';
  const wp = (new URL(url).searchParams.get('waypoints') ?? '').split('|');
  ok(wp.length === 9, `waypoints ${wp.length}`);
  ok(!wp.some((w) => w.includes('34.60') && w.includes('135.50')), '11번 좌표가 waypoints 에 들어 있다');
  /* 번호 매핑(numbers) — 좌표 없는 항목이 섞여 핀 번호가 건너뛰는 경우(idx+1) */
  const points = [...mk(12), { title: 'no-coord' }];
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const mapped = googleRouteCoverage(points, numbers);
  ok(mapped.total === 12 && JSON.stringify(mapped.omittedNumbers) === '[11]', JSON.stringify(mapped));
  const shifted = googleRouteCoverage(points, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  ok(JSON.stringify(shifted.omittedNumbers) === '[12]', JSON.stringify(shifted));
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('located.map((row) => row.idx + 1)'), '핀 번호를 넘기지 않는다');
  ok(rm.includes('data-omitted-numbers={routeCoverage.omittedNumbers.join(\',\')}'), 'data-omitted-numbers 없음');
  ok(rm.includes('빠짐 · 그 구간은 구간 칩으로'), '빠진 번호 안내 문구 없음');
  return '11곳 [] · 12곳 [11] · 20곳 [11..19] · idx+1 매핑 [12] · waypoints 9 · 도착 12번 포함';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.179 (v23.179) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.179' && pkg.version === '0.8.179', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23178:unit'] === 'string', 'verify:v23178:unit 미등록');
  ok(typeof scripts['verify:v23178'] === 'string', 'verify:v23178 미등록');
  ok(typeof scripts['v23178-live-shots'] === 'string', 'v23178-live-shots 미등록');
  ok(typeof scripts['verify:v23177'] === 'string' && typeof scripts['verify:v23176'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23178 unit/check/live 등록 · v23176/177 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.179 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
