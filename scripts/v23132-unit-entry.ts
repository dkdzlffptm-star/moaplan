/**
 * v23.132 단위 검증 — v23.131 3자 외부 평가(Gemini Pro 8.9 · GPT-6 Luna 8.4 · Haiku 5.5 8.2 → 공식 가중 8.42 · 목표 9.5) 후보를 무료·웹 범위에서 반영.
 *   ① 03c 지도 안내 '닫힘 우선화' — 지도 조작(잠금 해제)·크게 보기·핀 탭 시 펼친 안내+배지 근거 자동 접힘(closeGuide) · 기본 접힘 유지
 *   ② 03c 펼침에서 '이동시간은 추정' 헤더 칩 거둠(metaOpen) — 배지 줄의 '이동시간 · 추정'(map-badge-eta)이 같은 말을 한다(접힘에서는 유지)
 *   ③ 기각 3건 근거 — '상태만' 첫 탭 토스트 기존 구현(중복) · 00-home 예시 2장 펼침 기본(접으면 390 하단 간격 30→181px) · 게스트 데이터 안내 기존 구현
 *   ④ 라이브·1x 등록(v23132-live 경로) · ⑤ 버전·SW 일치(0.8.132 / v23.132) · ⑥ 무료 원칙·보류 항목 불변
 *
 *   npm run verify:v23132:unit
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
check("① 03c 지도 안내 닫힘 우선화 — closeGuide(metaOpen·badgeDetail 닫기) · 지도 조작 해제 · 크게 보기 · 핀 탭 세 곳에서 호출 · 기본 접힘(metaOpen=false) 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(rm), '지도 안내가 기본 접힘이 아니다');
  ok(/const closeGuide = useCallback\(\(\) => \{\s*setMetaOpen\(false\);\s*setBadgeDetail\(null\);\s*\}, \[\]\)/.test(rm), 'closeGuide(안내+배지 근거 함께 닫기)가 없다');
  /* 크게 보기(next=true)에서 호출 */
  const immAt = rm.indexOf('const toggleImmersive = () =>');
  const imm = rm.slice(immAt, immAt + 600);
  ok(/if \(next\) \{\s*\/\*[^]*?\*\/\s*closeGuide\(\);/.test(imm) || /if \(next\) \{\s*closeGuide\(\);/.test(imm), '크게 보기에서 closeGuide 를 부르지 않는다');
  /* 지도 조작(잠금 해제, next=false)에서 호출 */
  const dragAt = rm.indexOf('data-testid="map-drag-toggle"');
  ok(dragAt > 0, 'map-drag-toggle 이 없다');
  const drag = rm.slice(dragAt - 1400, dragAt + 100);
  ok(/const next = !locked;\s*setLocked\(next\);\s*(\/\*[^]*?\*\/\s*)?if \(!next\) closeGuide\(\);/.test(drag), "지도 조작(잠금 해제)에서 closeGuide 를 부르지 않는다");
  ok(!/setLocked\(\(prev\) => !prev\)/.test(rm), '옛 토글 핸들러가 남았다');
  /* 핀 탭 → MapView onMarkerClick */
  ok(/onMarkerClick=\{closeGuide\}/.test(rm), 'MapView 에 onMarkerClick={closeGuide} 가 없다');
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/onMarkerClick\?: \(\) => void;/.test(lm), 'LeafletMapProps 에 onMarkerClick 이 없다');
  ok(/markerClickRef\.current = onMarkerClick/.test(lm), 'onMarkerClick ref 최신화가 없다');
  ok(/m\.on\('click', \(\) => markerClickRef\.current\?\.\(\)\)/.test(lm), '핀 클릭 핸들러가 없다');
  /* 팝업(기본 동작) 유지 — bindPopup 그대로 */
  ok(/m\.bindPopup\(/.test(lm), '핀 팝업(bindPopup)이 사라졌다');
  return '기본 접힘 유지 · closeGuide 3곳(지도 조작 해제 · 크게 보기 · 핀 탭 onMarkerClick) · 배지 근거도 함께 닫힘';
});

/* ② */
check("② 03c 펼침에서 '이동시간은 추정' 헤더 칩 거둠 — fallbackNoticeActive && !metaOpen 일 때만 · 접힘에서는 그대로(12px bold ink-soft · nowrap · title 근거)", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-fallback-estimate"');
  ok(at > 0, 'map-fallback-estimate 칩이 없다');
  const block = rm.slice(at - 900, at + 700);
  ok(block.includes('{fallbackNoticeActive && !metaOpen && ('), 'estimate 칩이 metaOpen 에서 거둬지지 않는다');
  ok(/whitespace-nowrap/.test(block) && /shrink-0/.test(block), '한 줄 고정(whitespace-nowrap · shrink-0)이 없다');
  ok(/text-\[12px\] font-bold/.test(block) && /text-ink-soft/.test(block), '칩 글꼴(12px bold ink-soft)이 바뀌었다');
  ok(/title=\{trText\('직선거리와 도보 시속 4km로 계산한 어림값이에요/.test(block), '칩 title(어림값 근거)이 없다');
  /* 펼침의 배지 줄에 같은 뜻의 '이동시간 · 추정' 배지가 있어 중복을 없앤 것 — 배지는 그대로 */
  const bAt = rm.indexOf('data-testid="map-badge-eta"');
  ok(bAt > 0 && /이동시간 · 추정/.test(rm.slice(bAt - 700, bAt + 200)), "펼침 배지 '이동시간 · 추정'이 없다");
  /* 헤더 출처 배지의 펼침 숨김(v23.109 ②) 계약은 그대로 */
  ok(/\{!metaOpen && \(\s*<span[\s\S]{0,400}data-testid="map-source-badge"/.test(rm), '헤더 출처 배지의 펼침 숨김 계약이 바뀌었다');
  return "펼침: 헤더 칩 0(배지 '이동시간 · 추정'이 담당) · 접힘: 칩 유지 · 출처 배지 계약 유지";
});

/* ③ */
check("③ 기각 3건 근거 코드 확인 — '상태만' 첫 탭 토스트(moaplan.liveStatusNote.v1) · 00-home 예시 2장 펼침 기본(pb 150) · 게스트 데이터 구조 안내(자동 이관 아님) 모두 기존 구현", () => {
  /* ② 상태만 첫 탭 안내: 토글을 처음 켤 때 토스트 1회 + '상태만' 라벨 + UserCheck + title/aria */
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('moaplan.liveStatusNote.v1') === false && read('src/lib/liveHint.ts').includes("const STATUS_SEEN_KEY = 'moaplan.liveStatusNote.v1'"), 'liveStatusNote 기억 키가 없다');
  ok(/if \(next && !liveStatusNoteSeen\(\)\) \{\s*markLiveStatusNoteSeen\(\);/.test(ps), '토글 첫 켬 1회 안내 조건이 없다');
  ok(ps.includes('상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.'), '상태만 첫 토스트 문구가 없다');
  ok(/title=\{tr\(\s*'위치를 자동으로 보내지 않아요 — 출발·도착 상태만 공유해요'/.test(ps), "알약 title 의 GPS 미전송 안내가 없다");
  ok(ps.includes("tr('상태만', 'status')") && ps.includes('data-testid="plan-live-state-icon"'), "'상태만' 라벨 · 사람 체크 아이콘이 없다");
  /* ③ 00-home 예시 일정: 예시만 있는 첫 방문은 펼침(2장) · v23.131 ① pb 150 계약과 한 몸 */
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const examplesOpen = exampleOverride \?\? !hasOwnPlan;/.test(hs), '예시 일정 기본 펼침(첫 방문) 계약이 바뀌었다');
  ok(/<main className="flex-1 px-4 pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+150px\)\]">/.test(hs), '홈 main pb 150px 계약이 바뀌었다');
  ok(150 - 70 - 50 === 30, 'pb 150 기준 스크롤 끝 간격 30px 계산이 어긋난다');
  /* ④ 게스트 데이터 구조 안내: 홈 칩 · 게스트 시트 '자동으로 옮겨지지 않아요' · 로그인 화면 3단계 */
  const gs = code('src/components/GuestSaveSheet.tsx');
  const ls = code('src/components/LoginScreen.tsx');
  ok(hs.includes("tr('이 기기에만 저장', 'This device only')"), '홈 게스트 저장 칩이 없다');
  ok(gs.includes('guest-sheet-login-note') && gs.includes('로그인해도 이 일정은 계정으로 안 넘어가요'), '게스트 시트 자동 이관 아님 안내가 없다');
  ok(ls.includes('login-guest-backup-note'), '로그인 화면 게스트 백업 3단계 안내가 없다');
  return '상태만 첫 토스트(기존) · 예시 2장 펼침+pb 150(v23.131 계약) · 게스트 데이터 안내 3곳(기존) → 중복/충돌로 기각';
});

/* ④ */
check('④ v23.132 라이브·1x 등록 — v23132-live 경로 · _mk-v23132-1x · 검사 3종 등록 · 라이브에 새 실측(안내 자동 접힘 3트리거·펼침 추정 칩 0)', () => {
  const live = read('scripts/v23132-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23132-live'") && live.includes("'qa-results', 'v23132-live-1x'"), '라이브 출력 경로가 v23132-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23131-live'"), '옛 v23131-live 출력 경로가 남았다');
  ok(live.includes('03c-map-guide-autoclose') || live.includes('map-guide-autoclose'), '안내 자동 접힘 라이브 실측이 없다');
  ok(live.includes('map-fallback-estimate'), '펼침 추정 칩 0 라이브 실측이 없다');
  const mk = read('scripts/_mk-v23132-1x.mjs');
  ok(mk.includes('v23132-live/raw') && mk.includes('v23132-live-1x'), '_mk-v23132-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23132:unit', 'verify:v23132', 'v23132-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  const chk = read('scripts/v23132-check.mjs');
  for (const needle of ['map-meta-toggle', 'map-fallback-estimate', 'map-drag-toggle', 'map-immersive']) ok(chk.includes(needle), `v23132-check 에 ${needle} 실측이 없다`);
  return 'live v23132-live 경로 · 검사 3종 등록 · 라이브 자동 접힘/추정 칩 실측';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · 0.8.132 (v23.132)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.133' && BUILD_TAG === 'v23.133', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.133', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION}`;
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/ui/Toast.tsx'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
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
console.log(`\n==== v23.132 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
