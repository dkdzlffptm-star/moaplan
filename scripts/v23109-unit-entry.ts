/**
 * v23.110 단위 검증 — v23.108 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 05b-360 페이월 하단 노란 알약 1줄 — 고지 '누르면 30일 기능이 바로 켜져요' → '누르면 바로 켜져요'
 *      (바로 위 CTA '결제 없이 30일 체험 켜기' 가 기간을 말하고, 고지는 동작만 짧게 · 칩 '실결제·자동 전환 없음' 그대로)
 *   ③ 03c 펼침 'OSM' 중복 정리 — 펼침(metaOpen)에서는 헤더 출처 배지를 거두고 배지 줄의 출처 배지 하나가 맡는다 ·
 *      폴백 근거 상자 문구를 'OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고
 *      영업시간·평점은 담기지 않아요.' 로 경량화('기본 지도로 보는 중이에요' 반복 0)
 *   ④ 지도 폴백 이유 한 줄 — 폴백 상자 안에 `map-fallback-reason`(12px · MAP_TEXT.fallbackWhyShort
 *      '구글맵이 지금 안 떠서예요')을 눈에 보이게 추가
 *   ⑤ 06b 마이 백업 안내 노출 조건 정리 — 게스트→계정 전환 사실이 남은 동안 백업 기록이 있으면 3단계 체크리스트
 *      (① 백업 저장 ✓ · ② 로그인 ✓ · ③ 복원 남음), 없으면 조건부 한 줄 · 일반 계정에는 둘 다 숨김 ·
 *      복원을 마치면 전환 기록을 거둬 복원 완료 배너 뒤에 다시 뜨지 않음
 *   ⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23109:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.201', BUILD_TAG);
  ok(pkg.version === '0.8.201', pkg.version);
  for (const name of ['verify:v23109:unit', 'verify:v23109', 'v23109-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 05b 페이월 하단 노란 알약 1줄 — 고지 '누르면 바로 켜져요'(en 'Turns on right away') · 옛 15자 문장 0 · 칩 그대로", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\(\s*'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(pro), "CTA 아래 고지가 '누르면 바로 켜져요' 가 아니다");
  ok(!pro.includes('누르면 30일 기능이 바로 켜져요'), '옛 긴 고지 문장이 남았다');
  ok(pro.includes("tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')"), '칩 문구가 바뀌었다');
  ok(pro.includes('whitespace-nowrap text-center text-[12.5px] font-bold leading-relaxed text-[#6B4A08]'), '고지 p 클래스(12.5px · nowrap)가 아니다');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), "바로 위 CTA '결제 없이 30일 체험 켜기' 가 바뀌었다");
  const chk = read('scripts/v23109-check.mjs');
  ok(chk.includes('누르면 바로 켜져요') && chk.includes('sameRow'), '화면 검사가 360 한 줄(같은 행)을 확인하지 않는다');
  return "고지 '누르면 바로 켜져요' · en 'Turns on right away' · nowrap · 칩 '실결제·자동 전환 없음' 유지";
});

/* ③ */
check('③ 03c 펼침 OSM 중복 정리 — 펼침에서 헤더 출처 배지 숨김(배지 줄 하나만) · 폴백 근거 상자 경량화(반복 0)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const headAt = rm.indexOf('const mapMetaHead = (');
  /* v23.201 ① 계약 갱신 — mapGoogleRouteLink 제거로 헤더 조각의 끝은 return ( 앞까지. */
  const headEnd = rm.indexOf('return (', headAt);
  const head = rm.slice(headAt, headEnd);
  ok(/\{!metaOpen && \(/.test(head), '펼침에서 헤더 출처 배지를 거두는 조건이 없다');
  const badgeAt = head.indexOf('data-testid="map-source-badge"');
  const guardAt = head.indexOf('{!metaOpen && (');
  ok(badgeAt > guardAt && guardAt >= 0, '헤더 출처 배지가 metaOpen 가드 안에 없다');
  ok(rm.includes("ko: 'OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'"), '폴백 근거 상자 문구가 경량화되지 않았다');
  ok(!rm.includes('기본 지도로 보는 중이에요'), "'기본 지도로 보는 중이에요' 반복이 남았다");
  ok(/a free open map\. Distances and walk times are estimates, and hours and ratings are not included\./.test(rm), '영문 근거 문구가 바뀌었다');
  ok(/OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요/.test(rm), '근거 상자 출처 전체 이름이 없다');
  return '헤더 출처 배지 {!metaOpen && (…)} · 폴백 근거 = OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요. … · 반복 0';
});

/* ④ */
check("④ 지도 폴백 이유 한 줄 — v23.110 ③ 에서 탭 직하단 map-switch-fallback-hint 로 이동 · 하단 map-fallback-reason 0 · fallbackWhyShort 불변", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(MAP_TEXT.fallbackWhyShort.ko === '구글맵이 지금 안 떠서예요', 'fallbackWhyShort 계약이 바뀌었다');
  ok(!/data-testid="map-fallback-reason"/.test(rm), '하단 이유 줄(map-fallback-reason)이 남았다');
  const barAt = rm.indexOf('data-testid="map-controls-bar"');
  const hintAt = rm.indexOf('data-testid="map-switch-fallback-hint"');
  const mapAt = rm.indexOf('ref={mapBoxRef}');
  ok(barAt > 0 && hintAt > barAt && hintAt < mapAt, '탭 직하단 이유 힌트가 바 차단 지도 상자 사이에 없다');
  const around = rm.slice(hintAt - 400, hintAt + 400);
  ok(/switchFallbackHint\.ko, switchFallbackHint\.en/.test(around), '힌트가 switchFallbackHint 를 쓰지 않는다');
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(around), '힌트 줄이 13px ink-soft 가 아니다(v23.126 ②)');
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', 'switchFallbackHintGoogle 계약이 바뀌었다');
  const metaAt = rm.indexOf('{mapMetaHead}', rm.indexOf('data-testid="map-fallback-block"'));
  ok(metaAt > 0, '하단 폴백 상자의 메타 헤더가 사라졌다');
  const chk = read('scripts/v23109-check.mjs');
  ok(chk.includes('map-switch-fallback-hint'), '화면 검사가 탭 직하단 힌트를 확인하지 않는다');
  return "v23.110 ③ — map-switch-fallback-hint = switchFallbackHint('지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요') · 12px · bar 직하단 · 하단 이유 줄 0";
});

/* ⑤ */
check('⑤ 06b 백업 안내 노출 조건 정리 — 전환 사용자·백업 기록 있을 때만 체크리스트(①✓②✓③) · 없으면 한 줄 · 일반 계정 0 · 복원 후 기록 정리', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/const guestTransition = loginRestoreHint \|\| readRestorePromptSeen\(\);/.test(ss), 'guestTransition 식이 없다');
  /* v23.201 ② — lastBackupAt 이 상태(useState 초기화 readLastBackupAt)로 바뀌었다(백업 직후 배지 갱신). */
  ok(/const (?:\[lastBackupAt, setLastBackupAt\] = useState<string \| null>\(\(\) => readLastBackupAt\(\)\)|lastBackupAt = readLastBackupAt\(\);)/.test(ss), 'lastBackupAt 이 없다');
  ok(/\{!user\.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice && \(/.test(ss), '조건부 한 줄(me-guest-restore-hint) 조건이 바뀌지 않았다');
  ok(/\{!user\.is_guest && guestTransition && Boolean\(lastBackupAt\) && !restoreNotice && \(/.test(ss), '체크리스트 조건이 바뀌지 않았다');
  const olAt = ss.indexOf('data-testid="me-login-restore-steps"');
  const ol = ss.slice(olAt, olAt + 3200);
  ok(/data-step="1" data-done="1"/.test(ol), '체크리스트 ① 이 완료(✓) 표시가 아니다');
  ok(/data-step="2" data-done="1"/.test(ol), '체크리스트 ② 완료 표시가 없다');
  ok(/data-step="3"/.test(ol) && /data-step="3"/.test(ol), '체크리스트 ③ 이 없다');
  ok(!/data-step="3" data-done/.test(ol), '③ 이 완료로 바뀌었다');
  ok(/clearGuestImportHint\(\);\s*\n\s*clearRestorePromptSeen\(\);/.test(ss), '복원 성공 뒤 전환 기록을 거두지 않는다');
  ok(/readRestorePromptSeen/.test(ss) && /clearRestorePromptSeen/.test(ss), '복원 안내 시트 기록을 쓰지 않는다');
  const chk = read('scripts/v23109-check.mjs');
  ok(chk.includes('me-login-restore-steps') && chk.includes('me-guest-restore-hint'), '화면 검사가 두 안내의 배타 조건을 확인하지 않는다');
  return 'guestTransition = loginRestoreHint || readRestorePromptSeen() · 체크리스트=전환+백업기록(①✓②✓③) · 한 줄=전환+백업없음 · 복원 후 기록 정리';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/SettingsScreen.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
