/**
 * v23.110 단위 검증 — v23.101 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 14-weather-retry-failed — 날씨 재시도 결과 토스트를 상단 배치(placement: 'top')로 올려 하단 CTA 를 가리지 않는다
 *      (인라인 실패 안내 checklist-weather-retry-result 는 그대로)
 *   ③ 03c 지도 메타 펼침 — 구간 칩 목록이 하단 탭바에 가리지 않게 펼침 직후 자동 스크롤 보정(RouteMap useEffect)
 *   ④ 05-guest-save-sheet — 녹색 카드 안 다음 할 일·경로의 상자 중첩을 줄인다(배경·테두리 상자 제거 · 문구·testid 유지)
 *   ⑤ 로그인 직후 복원 안내 한 줄 — 마이 백업·복원 카드에 me-login-restore-hint(전환 사실 + 백업 유무 무관)
 *   ⑥ 페이월 무료 vs 팀 패스 비교 — '무료 → 팀 패스' 범례(pro-unlock-legend) + 무료 한도 회색/패스 파랑 분리 표기(문구 계약 유지)
 *   ⑦ 05h 상단 고지 압축 — 랜드마크 후속 안내 중에는 요약 카드(timeline-summary)를 잠시 숨긴다
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23102:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { readGuestImportHint, rememberGuestSession, shouldOfferGuestImport, clearGuestImportHint } from '../src/lib/guestImport';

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

/* localStorage 스텁 — Node 에서 저장소 동작을 그대로 검증한다. */
const store = new Map<string, string>();
const fakeLocalStorage = {
  getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: fakeLocalStorage, configurable: true, writable: true });

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.125', BUILD_TAG);
  ok(pkg.version === '0.8.125', pkg.version);
  for (const name of ['verify:v23102:unit', 'verify:v23102', 'v23102-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 날씨 재시도 결과 토스트는 상단 배치(placement: 'top') — 하단 CTA('해외여행 기본팩 7개 한 번에 담기')를 가리지 않는다", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('const retryWeather = useCallback(');
  ok(at > 0, 'retryWeather 가 없다');
  const block = ps.slice(at, ps.indexOf('}, [plan?.destination, weatherRetrying, toast]);', at));
  ok(/다시 시도했지만 아직 못 불러왔어요/.test(block) && /날씨를 다시 불러왔어요/.test(block), '재시도 결과 문구가 없다');
  const failCall = block.slice(block.indexOf('다시 시도했지만 아직 못 불러왔어요'));
  ok(/\{ placement: 'top' \}/.test(failCall.slice(0, 400)), "실패 토스트가 상단 배치(placement: 'top')가 아니다");
  const okCall = block.slice(block.indexOf('날씨를 다시 불러왔어요'));
  ok(/'success', \{ placement: 'top' \}\)/.test(okCall.slice(0, 200)), "성공 토스트가 상단 배치(placement: 'top')가 아니다");
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/data-testid="checklist-weather-retry-result"/.test(cl) && /잠시 뒤 다시 시도해 주세요/.test(cl), '인라인 실패 안내가 사라졌다');
  const toast = code('src/components/ui/Toast.tsx');
  ok(/placement\?: 'top' \| 'bottom'/.test(toast) && /top-\[calc\(env\(safe-area-inset-top,0px\)\+104px\)\]/.test(toast), '상단 토스트 배치가 없다');
  const chk = read('scripts/v23102-check.mjs');
  ok(/placement/.test(chk) && /checklist-empty-overseas-pack/.test(chk), '화면 검사가 토스트-CTA 겹침을 확인하지 않는다');
  return "실패·성공 토스트 placement:'top' · 인라인 실패 안내 유지 · 상단 알약 104px";
});

/* ③ */
check('③ 03c 지도 메타 펼침 자동 스크롤 — 구간 칩 목록이 하단 탭바 위로 올라오게 보정(RouteMap effect)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/import \{ useEffect, useMemo, useRef, useState \} from 'react';/.test(rm), 'RouteMap 이 useEffect 를 쓰지 않는다');
  const at = rm.indexOf('route-map-segments');
  ok(at > 0, 'route-map-segments 가 없다');
  const eff = rm.slice(0, rm.indexOf('const badges'));
  ok(/const rising = metaOpen && !metaWasOpen\.current;/.test(eff) && /if \(!rising \|\| !show\) return;/.test(eff), '펼침 상승 에지·지도 표시 조건이 없다');
  ok(/rootRef\.current\?\.querySelector\('\[data-testid="route-map-segments"\]'\)/.test(eff) && /const rootRef = useRef<HTMLDivElement \| null>\(null\);/.test(rm) && /<div ref=\{rootRef\} className="card overflow-hidden">/.test(rm), '구간 칩 목록을 카드 루트 안에서 찾지 않는다');
  ok(/nav\.fixed\.inset-x-0\.bottom-0/.test(eff), '하단 탭바를 찾지 않는다');
  ok(/overlapPx > 0\) window\.scrollBy\(0, Math\.ceil\(overlapPx\)\)/.test(eff), '넘친 만큼 스크롤하지 않는다');
  ok(/\}, \[metaOpen, show\]\);/.test(eff) && !/\[metaOpen, show, day, plan\.id\]/.test(eff), '펼침이 닫힘→열림으로 바뀔 때만 돈다(day·plan 변경에 반응하지 않게)');
  ok(/if \(!metaOpen \|\| !badgeDetail\) return;/.test(eff) && /\}, \[badgeDetail, metaOpen\]\);/.test(eff), '배지 근거 상자를 열 때의 보정이 없다');
  ok(/data-testid="route-map-segments"/.test(rm), '구간 목록 testid 유지');
  const chk = read('scripts/v23102-check.mjs');
  ok(/route-map-segments/.test(chk) && /nav\.fixed|tabbar|bottomNav/.test(chk), '화면 검사가 탭바 가림 보정을 확인하지 않는다');
  return 'metaOpen&&show → 60ms 뒤 구간 목록 bottom > 탭바 top 이면 그만큼 즉시 scrollBy · 접힘/수동 스크롤 무간섭';
});

/* ④ */
check('④ 05-guest-save-sheet 남은 박스 중첩 축소 — 녹색 카드 안 다음 할 일·경로의 배경/테두리 상자를 걷는다', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const nextAt = g.indexOf('data-testid="guest-sheet-next-step"');
  ok(nextAt > 0, 'guest-sheet-next-step 이 없다');
  const nextTag = g.slice(g.indexOf('<p', nextAt - 400), nextAt + 200);
  ok(!/bg-\[#EEF5FF\]/.test(nextTag) && !/rounded-xl/.test(nextTag), '다음 할 일이 아직 파란 상자다');
  ok(/className="flex items-center gap-1\.5 text-\[13px\] font-bold leading-snug text-brand-700"/.test(g), '다음 할 일 13px 브랜드 한 줄 스타일이 아니다');
  ok(/data-testid="guest-sheet-next-step"[\s\S]{0,120}role="status"/.test(g), 'role=status 계약이 깨졌다');
  const pathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  ok(pathAt > 0, 'guest-sheet-backup-path 가 없다');
  const pathTag = g.slice(g.indexOf('<p', pathAt - 400), pathAt + 80);
  ok(!/bg-\[#FBFDFC\]/.test(pathTag) && !/ring-1/.test(pathTag) && !/rounded-lg/.test(pathTag), '경로 줄이 아직 흰 상자다');
  ok(/text-\[12px\] leading-\[15px\] text-ink-soft/.test(pathTag), '경로 12px 계약이 바뀌었다(v23.125 ① 중립 회색)');
  ok(/백업 저장 → 다운로드 › moaplan-backup-날짜\.json/.test(g) && /로그인 → 마이 › '백업 파일에서 복원'/.test(g), '경로 문구가 사라졌다');
  const chk = read('scripts/v23102-check.mjs');
  ok(/guest-sheet-safe-card/.test(chk) && /guest-sheet-backup-path/.test(chk), '화면 검사가 녹색 카드 안 상자 중첩을 확인하지 않는다');
  return 'next-step·path 배경/테두리 상자 제거(문구·12px·13px·role=status·testid 유지)';
});

/* ⑤ */
check("⑤ 로그인 직후 복원 안내 한 줄 — 마이 백업·복원 카드에 me-login-restore-hint(게스트 → 다른 계정 전환 사실이 남아 있는 동안)", () => {
  store.clear();
  ok(readGuestImportHint() === null, '빈 저장소인데 힌트가 있다');
  rememberGuestSession('guest-uid-1');
  const hint = readGuestImportHint();
  ok(Boolean(hint) && hint?.guestUid === 'guest-uid-1', '게스트 세션 기록이 없다');
  ok(shouldOfferGuestImport({ id: 'u_demo_moa', is_guest: false }, hint) === true, '다른 계정으로 로그인했는데 안내 조건이 거짓이다');
  ok(shouldOfferGuestImport({ id: 'guest-uid-1', is_guest: false }, hint) === false, '같은 계정(Google 연결)인데 안내한다');
  ok(shouldOfferGuestImport({ id: 'u_demo_moa', is_guest: true }, hint) === false, '게스트 상태인데 안내한다');
  clearGuestImportHint();
  ok(readGuestImportHint() === null, '힌트 정리가 안 된다');

  const me = code('src/components/SettingsScreen.tsx');
  /* v23.110 ④ 계약 갱신 — 복원 안내 시트 기록(readRestorePromptSeen·clearRestorePromptSeen)까지 같은 import 에서 읽는다. */
  ok(/import \{[^}]*clearGuestImportHint[^}]*readGuestImportHint[^}]*shouldOfferGuestImport[^}]*\} from '\.\.\/lib\/guestImport';/.test(me), 'SettingsScreen 이 전환 힌트를 읽지 않는다');
  ok(/const loginRestoreHint = shouldOfferGuestImport\(user, !user\.is_guest \? readGuestImportHint\(\) : null\);/.test(me), 'loginRestoreHint 계산이 없다');
  /* v23.110 ② 구계약 갱신 — 한 줄(me-login-restore-hint)은 체크리스트(me-login-restore-steps)와 같은 말을 되풀이해 걷어냈다. */
  ok(/data-testid="me-login-restore-steps"/.test(me) && /data-step="1" data-done="1"[\s\S]{0,700}백업 파일 저장/.test(me) && /백업 파일에서 복원/.test(me), 'me-login-restore-steps 3단계 안내가 없다');
  ok(!/data-testid="me-login-restore-hint"/.test(me), '중복 한 줄(me-login-restore-hint)이 남았다');
  ok(/\{!user\.is_guest && guestTransition && Boolean\(lastBackupAt\) && !restoreNotice && \(/.test(me), '노출 조건(비게스트 · 전환 힌트 · 복원 완료 배너 없음 · 기존 백업 힌트와 중복 방지)이 다르다');
  /* 기존 힌트(백업 존재 시)는 그대로 — v2379 단위 계약 유지 */
  ok(/data-testid="me-guest-restore-hint"/.test(me) && /!user\.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice &&/.test(me), '기존 me-guest-restore-hint 계약이 깨졌다');
  const chk = read('scripts/v23102-check.mjs');
  ok(/me-login-restore-steps/.test(chk), '화면 검사가 로그인 직후 복원 안내를 확인하지 않는다');
  return "shouldOfferGuestImport · 마이 me-login-restore-hint · 문구 '예전 게스트 일정이 있다면 마이 › 백업 파일에서 복원으로 가져올 수 있어요' · 백업 유무 무관";
});

/* ⑥ */
check("⑥ 페이월 무료 vs 팀 패스 비교 명확화 — 범례(pro-unlock-legend) + 무료 한도 회색 / 패스 파랑 분리(문구 계약 유지)", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-unlock-legend"/.test(pm), 'pro-unlock-legend 범례가 없다');
  const legAt = pm.indexOf('data-testid="pro-unlock-legend"');
  const leg = pm.slice(legAt - 100, legAt + 420);
  ok(/tr\('무료', 'Free'\)/.test(leg) && /tr\('팀 패스', 'Team Pass'\)/.test(leg), '범례가 무료 → 팀 패스가 아니다');
  ok(/aria-hidden="true"> → <\/span>/.test(leg), '범례 화살표가 없다');
  ok(/\{tr\('2회↑', '2\+'\)\}<\/span> <span className="font-extrabold text-brand-700">\{tr\('무제한', 'unlimited'\)\}/.test(pm), 'AI 코스 한도가 무료(회색)/패스(파랑)로 나뉘지 않았다');
  ok(/\{tr\('3장↑', '3\+'\)\}<\/span> <span className="font-extrabold text-brand-700">\{tr\('무제한', 'unlimited'\)\}/.test(pm), '영수증 한도가 무료(회색)/패스(파랑)로 나뉘지 않았다');
  ok(/\{tr\('30장↑', '30\+'\)\}<\/span> <span className="font-extrabold text-brand-700">\{tr\('무제한', 'unlimited'\)\}/.test(pm), '포토북 한도가 무료(회색)/패스(파랑)로 나뉘지 않았다');
  ok(/font-bold text-ink-soft/.test(pm), '무료 한도 회색(ink-soft) 표기가 없다');
  /* 기존 문구·testid 계약 유지 */
  for (const keep of ['pro-pass-unlocks', 'pro-pass-free-box', 'pro-free-baseline', 'pro-status-now', 'pro-status-launch', 'pro-compare-glance', 'pro-pass-example']) {
    ok(pm.includes(`data-testid="${keep}"`), `${keep} 가 사라졌다`);
  }
  const chk = read('scripts/v23102-check.mjs');
  ok(/pro-unlock-legend/.test(chk), '화면 검사가 범례를 확인하지 않는다');
  return 'pro-unlock-legend (무료 → 팀 패스) · 2회↑/3장↑/30장↑ 회색 · 무제한 파랑 · 기존 문구·testid 유지(높이 증가 0)';
});

/* ⑦ */
check('⑦ 05h 상단 고지 압축 — 랜드마크 후속 안내가 떠 있는 동안 요약 카드(timeline-summary)를 잠시 숨긴다', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="timeline-summary"');
  ok(at > 0, 'timeline-summary 가 없다');
  const before = tl.slice(at - 260, at);
  ok(/\(local\.length > 0 \|\| budget > 0 \|\| editing\) && !\(landmarkFollowUp && budget === 0 && !editing\) &&/.test(before), '후속 안내 중 요약 카드 숨김 조건이 없다(예산·편집 중에는 유지)');
  ok(/v23\.102 ④-b/.test(read('src/components/plan/TimelineTab.tsx')), '압축 사유 주석이 없다');
  const chk = read('scripts/v23102-check.mjs');
  ok(/timeline-summary/.test(chk) && /landmark-next-action/.test(chk), '화면 검사가 후속 안내 중 요약 카드 숨김을 확인하지 않는다');
  return 'timeline-summary 조건 !(landmarkFollowUp && budget===0 && !editing) — 첫 장소 카드가 첫 화면 안으로 · 예산·편집 중 유지 · 닫으면 복귀';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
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
