/**
 * v23.143 단위 검증 — 디자인·UI 개편 7탄 (직전 v23.138 평가 후보 반영 · 무료·웹 범위).
 *   ① 03c 핀 팝업 하단 inset — 지도 저작권 바(Leaflet | © OpenStreetMap contributors) 위로 하단 경계를 올린다(가로 겹칠 때만 · 4px 여유 · data-mp-popup-bottom-inset)
 *   ② 05-guest-save-sheet 인지 부하 다이어트 — 헤더 워시·회색 알약·요약/자세히/안전 박스 걷기(박스 4 → CTA 1) · '자세히 보기' 맨 아래로 · 3단계 사실·경로·testid 유지
 *   ③ 첫 사용 흐름 안내 + 게스트 수동 이전 1줄 — 기존 home-flow-guide · SuperappTour · login-guest-backup-note · GuestRestorePrompt · 06b 와 중복(새 코드 없음) 확인
 *   ④ 외부 지도 길찾기 링크 출발·도착 좌표 — 카카오 link/by·네이버 directions·구글 origin/destination+waypoints 에 이미 좌표가 들어 있음(변경 없음) 확인
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23139:unit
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
check('① 03c 핀 팝업 하단 inset — 저작권 바(Leaflet | © OpenStreetMap contributors) 위 4px · 가로 겹칠 때만 · data-mp-popup-bottom-inset · panBy 1회 유지', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/const attrEl = map\.getContainer\(\)\.querySelector\('\.leaflet-control-attribution'\) as HTMLElement \| null;/.test(lm), '저작권 바 요소를 찾지 않는다');
  ok(/const attrRect = attrEl\?\.getBoundingClientRect\(\);/.test(lm), '저작권 바 상자를 재지 않는다');
  ok(/let bottomInset = 0;/.test(lm), '하단 inset 기본값이 없다');
  /* 교차검증 [중] 반영 — 확대/축소 버튼 회피(panX 변동) 뒤의 최종 팬(fit)으로 저작권 바 겹침을 판정한다. */
  ok(lm.indexOf('.leaflet-control-attribution') > lm.indexOf('.leaflet-control-zoom'), '저작권 바 판정이 최종 panX(확대/축소 버튼 회피) 뒤가 아니다');
  ok(/const fit = \{ left: rect\.left - panX, right: rect\.right - panX, top: rect\.top - panY, bottom: rect\.bottom - panY \};\s*if \(fit\.right > attrRect\.left - 4 && fit\.left < attrRect\.right \+ 4\)/.test(lm), '가로로 겹칠 때만 반영하는 조건이 없다');
  ok(/bottomInset = Math\.max\(0, Math\.round\(mapRect\.bottom - 2 - \(attrRect\.top - 4\)\)\);/.test(lm), '저작권 바 위 4px inset 계산이 없다');
  ok(/if \(fit\.bottom > attrRect\.top - 4\)\s*\{\s*const fixY = Math\.round\(fit\.bottom - \(attrRect\.top - 4\)\);\s*if \(fit\.top - fixY >= mapRect\.top \+ 2\) panY \+= fixY;/.test(lm), '최종 팬 기준 위 경계를 지키는 보정 팬이 없다');
  ok(/if \(rect\.top - panY < mapRect\.top \+ 2\) panY = rect\.top - \(mapRect\.top \+ 2\);/.test(lm), '위 경계 클램프가 없다');
  ok(/el\.setAttribute\('data-mp-popup-bottom-inset', String\(bottomInset\)\)/.test(lm), '하단 inset 기록이 없다');
  ok((lm.match(/map\.panBy\(/g) ?? []).length === 1, 'panBy 가 한 번이 아니다');
  ok(/if \(rect\.bottom > mapRect\.bottom - 2\) panY = rect\.bottom - \(mapRect\.bottom - 2\);/.test(lm), '지도 바닥 경계 보정이 없다');
  ok(/pos: 'below'/.test(lm) && /MAX_NUDGE = 44/.test(lm) && /\.leaflet-control-zoom/.test(lm), 'v23.138 자리 규칙이 사라졌다');
  return 'attrEl(.leaflet-control-attribution) → 가로 겹침 시 bottomLimit = min(map.bottom−2, attr.top−4) → panY → top 클램프 → data-mp-popup-bottom-inset · panBy 1회 유지';
});

/* ② */
check('② 05-guest-save-sheet 인지 부하 다이어트 — 헤더 워시·회색 알약·요약/안전/자세히/로그인 접기 박스 걷기 · 자세히는 맨 아래 · 사실·경로·testid 유지', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!/bg-gradient-to-b from-\[#EDF4FF\]/.test(g), '헤더 워시 박스가 남았다');
  ok(/className="flex items-start justify-between gap-2"/.test(g), '평문 헤더 행이 아니다');
  ok(/className="flex items-center gap-1 text-\[12px\] font-bold leading-4 text-ink-soft"/.test(g) && /게스트로 둘러보는 중/.test(g), '게스트 평문 줄이 없다');
  ok(!/rounded-full bg-\[#EEF1F5\] px-2\.5 py-0\.5 text-\[12px\] font-extrabold text-ink-soft/.test(g), '회색 게스트 알약이 남았다');
  ok(/className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2 py-\[2px\] text-\[12px\] font-extrabold leading-4 text-brand-700 ring-1 ring-\[#B9D6FF\]"\s*data-testid="guest-sheet-progress"/.test(g), '진행 알약이 없다');
  ok(/className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary"/.test(g), '평평한 요약 줄이 아니다');
  ok(!/rounded-\[20px\] bg-white px-3 py-1\.5 ring-1 ring-\[#E3E8EF\]/.test(g), '경고 요약 박스(ring)가 남았다');
  ok(/className="mt-1.5 border-t border-\[#EEF1F5\] pt-1.5" data-testid="guest-sheet-safe-card"/.test(g), '안전 섹션(구분선)이 아니다');
  ok(!/rounded-\[22px\] bg-\[#F3F8FF\]/.test(g), '안전 카드 배경 박스가 남았다');
  ok(/group mt-1\.5 border-t border-\[#F0F2F5\] pt-0\.5" data-testid="guest-sheet-more"/.test(g), '자세히 보기 평평한 줄이 아니다');
  ok(/group !mt-2"\s*data-testid="guest-sheet-login-fold"/.test(g), '로그인 접기 평평한 줄이 아니다(윗선 없음 — 자세히 보기 구분선과 중복 방지)');
  /* 자세히 보기는 주 버튼·로그인 접기 뒤(맨 아래) */
  const moreAt = g.indexOf('data-testid="guest-sheet-more"');
  const backupAt = g.indexOf('data-testid="guest-sheet-backup"');
  const foldAt = g.indexOf('data-testid="guest-sheet-login-fold"');
  ok(moreAt > backupAt && moreAt > foldAt, '자세히 보기가 맨 아래가 아니다');
  /* 사실·경로·testid 유지 */
  for (const t of [
    '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요',
    '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
    '다운로드 › moaplan-backup-날짜.json',
    "마이 › '백업 파일에서 복원'",
    '1/2 백업 저장',
    '2/2 로그인 → 복원',
    '어디에 저장되나요',
    '이럴 때 사라져요',
    '지금 해 두면 안전해요',
    "게스트로 둘러보는 중",
  ]) ok(g.includes(t), `사실 문구가 빠졌다: ${t}`);
  for (const id of ['guest-save-summary', 'guest-sheet-progress', 'guest-sheet-safe-card', 'guest-sheet-steps', 'guest-sheet-steps-note', 'guest-sheet-next-step', 'guest-sheet-backup-path', 'guest-sheet-backup', 'guest-sheet-more', 'guest-sheet-login-fold', 'guest-save-where', 'guest-save-risk', 'guest-save-keep']) {
    ok(g.includes(`data-testid="${id}"`), `testid 가 빠졌다: ${id}`);
  }
  return '워시·회색 알약·3박스(요약/안전/자세히)+로그인 접기 박스 → 평문 헤더 + 평평한 줄·구분선 섹션 · CTA 1박스 · 자세히 맨 아래 · 사실·경로·testid 13종 유지';
});

/* ③ */
check('③ 첫 사용 흐름 안내 + 게스트 수동 이전 1줄 — 기존 장치가 이미 담당(중복 → 새 코드 없음) 확인', () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-flow-guide"/.test(home) && /일정 만들기/.test(home) && /링크 공유/.test(home) && /일행 참여/.test(home), '첫 사용 흐름 안내(home-flow-guide)가 없다');
  ok(/!hasOwnPlan &&/.test(home), '첫 사용 흐름 안내 조건이 없다');
  ok(existsSync('src/components/plan/SuperappTour.tsx'), 'SuperappTour 가 없다');
  const tour = code('src/components/plan/SuperappTour.tsx');
  ok(/title: tr\('일정은 시간 순서대로 보여요'/.test(tour) && /title: tr\('여기를 눌러 장소를 추가해요'/.test(tour) && /title: tr\('공유하면 함께 고쳐요'/.test(tour), 'SuperappTour 3단계가 바뀌었다');
  const login = code('src/components/LoginScreen.tsx');
  ok(/data-testid="login-guest-backup-note"/.test(login) && /게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원/.test(login), '로그인 화면 게스트 수동 이전 1줄이 없다');
  ok(existsSync('src/components/GuestRestorePrompt.tsx'), 'GuestRestorePrompt 가 없다');
  const prompt = code('src/components/GuestRestorePrompt.tsx');
  ok(/data-testid="guest-restore-prompt"/.test(prompt) && /계정으로 옮기기 2\/2 — 복원/.test(prompt), '로그인 직후 복원 안내 시트가 바뀌었다');
  const settings = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-guest-restore-hint"/.test(settings) && /게스트 때 백업해 두었다면 — 백업 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요\./.test(settings), '마이(06b) 게스트 복원 안내가 없다');
  ok(/data-testid="me-backup-guest-line"/.test(settings) && /게스트 일정: 백업 저장 → 로그인 → 여기서 복원/.test(settings), '마이(06b) 게스트 백업 경로 한 줄이 없다');
  ok(/data-testid="me-restore-file"/.test(settings), '마이 복원 버튼(me-restore-file)이 없다');
  return 'home-flow-guide(일정 만들기 → 링크 공유 → 일행 참여) · SuperappTour 3단계 · login-guest-backup-note · GuestRestorePrompt · 06b(me-guest-restore-hint·me-backup-guest-line) — 모두 기존 담당 → 중복 기각';
});

/* ④ */
check('④ 외부 지도 길찾기 링크 출발·도착 좌표 — 카카오 link/by(from,to 좌표) · 네이버 directions(from,to lng,lat) · 구글 origin/destination(이름 우선·좌표 대체)+waypoints 좌표 (이미 충족 · 변경 없음)', () => {
  const links = code('src/lib/mapLinks.ts');
  ok(/https:\/\/map\.kakao\.com\/link\/by\/\$\{mode\}\/\$\{fromName\},\$\{coordText\(from\.lat\)\},\$\{coordText\(from\.lng\)\}\/\$\{toName\},\$\{coordText\(to\.lat\)\},\$\{coordText\(to\.lng\)\}/.test(links), '카카오 길찾기에 출발·도착 좌표가 없다');
  ok(/map\.naver\.com\/p\/directions\/\$\{coordText\(from\.lng\)\},\$\{coordText\(from\.lat\)\},\$\{fromName\},,\/\$\{coordText\(to\.lng\)\},\$\{coordText\(to\.lat\)\},\$\{encodeURIComponent\(name\)\},,\/-\/\$\{mode\}/.test(links), '네이버 길찾기에 출발·도착 좌표가 없다');
  ok(/if \(from && hasCoords\(from\)\) params\.set\('origin', `\$\{coordText\(from\.lat\)\},\$\{coordText\(from\.lng\)\}`\);/.test(links), '구글 길찾기 출발 좌표 규칙이 없다');
  ok(/if \(nameQuery\) params\.set\('destination', nameQuery\);\s*else if \(hasCoords\(to\)\) params\.set\('destination', `\$\{coordText\(to\.lat\)\},\$\{coordText\(to\.lng\)\}`\)/.test(links), '구글 길찾기 도착(이름 우선·좌표 대체) 규칙이 없다');
  ok(/params\.set\('destination', placeText\(last\) \|\| at\(last\)\);/.test(links) && /params\.set\('origin', placeText\(first\) \|\| at\(first\)\);/.test(links) && /waypoints\.map\(at\)/.test(links), '구글 동선 링크(출발·도착·경유지) 규칙이 없다');
  ok(!/googleapis\.com\/maps\/api/.test(links), '유료 지도 API 가 생겼다');
  const dir = code('src/components/map/DirectionsSheet.tsx');
  ok(/directionUrlForApp\(app, target, \{ from \}\)/.test(dir), '길찾기 시트가 출발지(현재 위치)를 넘기지 않는다');
  return '카카오 link/by 이름,lat,lng/이름,lat,lng · 네이버 directions lng,lat,이름(출발·도착) · 구글 origin 좌표·destination 이름(없으면 좌표)·경로 waypoints 좌표 — 이미 충족';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록 · 기존 확인 장치 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.143$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.143', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23139"/.test(scripts) && /"verify:v23139:unit"/.test(scripts) && /"v23139-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23139-check.mjs') && existsSync('scripts/v23139-live-shots.mjs') && existsSync('scripts/v23139-unit-entry.ts'), 'v23139 검사 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 검사 3종 등록 · 중복 안내 없음(기존 장치 5곳 유지)`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
