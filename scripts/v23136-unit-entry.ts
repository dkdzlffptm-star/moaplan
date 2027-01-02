/**
 * v23.143 단위 검증 — 디자인·UI 개편 4탄 (직전 v23.135 평가 후보 반영 · 무료·웹 범위).
 *   ① 05b 페이월 하단 3중 적층 정리 — 고지 상자(2줄) + '아이폰 힌트 · 패스 복원' 한 줄 메타 행(pro-footer-meta) · 360 이하 구분 점 숨김 · 사실·testid·복원 32px 유지
 *   ② 03c 지도 펼침 수직 밀도 추가 다이어트 — map-note py-0.5 · 배지 줄 mb-0.5 · 근거 상자 mt-0.5 · 도크 여백 0 · 앱 링크 줄 mt-0 · 문구·배지 4·근거·구간 칩 유지
 *   ③ 게스트 로그아웃 확인(행동 시점 백업 연결) — 게스트 + 일정 있음 + 백업 파일 전일 때만 guest-logout-guard 모달 · [백업 파일 저장]·[그냥 로그아웃]·취소 · 이미 백업/계정은 바로 로그아웃
 *   ④ 버전·서비스 워커 표기 일치(0.8.143 / v23.143) · 검사 3종 등록
 *
 *   npm run verify:v23136:unit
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
check('① 05b 페이월 하단 정리 — v23.197 ② 계약 갱신: pro-footer-meta 는 가운데 정렬 패스 복원 하나(32px) · 아이폰 힌트·구분 점 제거(약관 불릿에 사실 유지) · CTA 고지 한 줄 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-footer-meta"/.test(pro), 'pro-footer-meta 행이 없다');
  const metaAt = pro.indexOf('data-testid="pro-footer-meta"');
  const meta = pro.slice(metaAt, metaAt + 2600);
  ok(!/data-testid="pro-iphone-webapp-hint"/.test(meta), '아이폰 힌트가 메타 행에 남아 있다(v23.197 ②)');
  ok(/data-testid="pro-restore"/.test(meta), '패스 복원이 메타 행 안에 없다');
  ok(!/max-\[380px\]:hidden/.test(meta) && !/text-ink-faint/.test(meta.slice(0, 400)), '구분 점이 남아 있다(v23.197 ②)');
  ok(/min-h-\[32px\][^"]*after:-inset-y-1\.5/.test(meta), '복원 버튼 32px·44px 누름 띠가 아니다');
  ok(!/mt-1\.5 flex items-center justify-center gap-2/.test(pro), '옛 복원 단독 줄이 남아 있다(3층)');
  const noteAt = pro.indexOf('data-testid="pro-cta-note-row"');
  ok(noteAt > 0 && noteAt < metaAt, '고지 상자가 메타 행 위에 있지 않다');
  ok(/className="mt-1\.5 px-2 text-center(?: max-\[340px\]:mt-1 max-\[340px\]:px-0)?"/.test(pro) && !/bg-\[#F6F8FB\]/.test(pro), 'v23.144 고지 줄이 평평한 두 줄이 아니다');
  for (const t of ["'실결제·자동 전환 없음'", "'누르면 바로 켜져요'", "'패스 복원'", "'아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.'", "'30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.'"]) {
    ok(pro.includes(t), `필수 문구가 빠졌다: ${t}`);
  }
  ok(!/data-testid="pro-cta-after"/.test(pro), 'pro-cta-after 가 남아 있다(v23.197 ②)');
  return 'pro-footer-meta = 패스 복원 하나(32px) · 아이폰 힌트·점·30일 줄 제거(약관 불릿에 사실 유지) · CTA 고지 한 줄';
});

/* ② */
check('② 03c 지도 펼침 수직 밀도 추가 다이어트 — map-note py-0.5 · 배지 줄 mb-0.5 · 근거 상자 mt-0.5 · 도크 여백 0 · 앱 링크 줄 mt-0 · 문구·계약 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/border-t border-\[#F2F4F6\] px-3 py-0\.5(?: max-\[380px\]:py-0)?" data-testid="map-note"/.test(rm), 'map-note 세로 여백이 py-0.5(≤380 py-0) 가 아니다');
  ok(/<div className="mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0" data-testid="map-badges">/.test(rm), '배지 줄 아래 여백이 mb-0.5 가 아니다');
  ok(/className="mt-0\.5 rounded-lg bg-\[#F7F8FA\] px-2\.5 py-0\.5 text-\[12px\] leading-\[17px\] text-ink-soft"\s*\n?\s*data-testid="map-badge-detail"/.test(rm), '근거 상자 위 여백이 mt-0.5 가 아니다');
  ok(/rounded-\[14px\] bg-\[#F4F9FF\] px-1 pb-0 pt-0 ring-1 ring-inset ring-\[#E3EDFB\]" data-testid="map-directions-dock"/.test(rm), '도크 위아래 여백이 0 이 아니다');
  ok(/className="mt-0 flex items-center gap-1 leading-none" data-testid="map-directions-apps"/.test(rm), '앱 링크 줄 위 여백이 mt-0 이 아니다');
  ok(/data-testid="map-note-default-line"/.test(rm) && /data-testid="map-note-estimate"/.test(rm) && /시속 4km 기준 어림값/.test(rm) && /data-testid="map-meta-toggle"/.test(rm), '문구·근거 계약이 사라졌다(v23.148 ① map-note-estimate)');
  ok((rm.match(/data-testid="map-badge-(source|eta|place|transit)"/g) ?? []).length === 4, '배지 4개 계약이 바뀌었다');
  ok(/data-testid="map-external-directions"/.test(rm) && /data-testid="route-map-seg"/.test(rm), '외부 길찾기·구간 칩이 사라졌다');
  return 'map-note py-0.5 · 배지 mb-0.5 · 근거 mt-0.5 · 도크 py 0 · 앱 줄 mt-0 · 배지 4/근거/도크/구간 유지';
});

/* ③ */
check('③ 게스트 로그아웃 확인(행동 시점 백업 연결) — 게스트+일정 있음+백업 파일 저장 전일 때만 guest-logout-guard · 백업/그냥 로그아웃/취소 · 이미 백업·계정은 바로 로그아웃', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="guest-logout-guard"/.test(ss), 'guest-logout-guard 모달이 없다');
  ok(/user\.is_guest && stats\.ownPlans > 0 && !readLastBackupAt\(\)/.test(ss), '표시 조건(게스트·내 일정 있음·백업 파일 저장 전)이 다르다(v23.197 01: 예시 제외 ownPlans)');
  ok(/const doLogout = async/.test(ss) && /await doLogout\(\)/.test(ss), '실제 로그아웃 함수 분리가 없다');
  ok(/data-testid="guest-logout-backup"/.test(ss) && /data-testid="guest-logout-anyway"/.test(ss) && /data-testid="guest-logout-cancel"/.test(ss), '모달 버튼 3개(testid)가 없다');
  ok(/'로그아웃하면 이 게스트 계정은 다시 열 수 없어요'/.test(ss), '모달 제목 문구가 없다');
  ok(/백업 파일을 받아 두면 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮길 수 있어요/.test(ss), '백업 경로 안내 문구가 없다');
  ok(/data-testid="me-guest-logout-note"/.test(ss) && /testId="me-logout-row"/.test(ss), '기존 로그아웃 안내·행이 사라졌다');
  const guardAt = ss.indexOf('data-testid="guest-logout-guard"');
  const backupAt = ss.indexOf('data-testid="guest-logout-backup"');
  ok(guardAt > 0 && backupAt > guardAt && /await exportBackup\(\)/.test(ss.slice(backupAt - 400, backupAt + 400)), '[백업 파일 저장]이 기존 백업 함수를 쓰지 않는다');
  return 'guest-logout-guard · 조건(게스트+plans>0+!lastBackup) · 백업/그냥 로그아웃/취소 · doLogout 분리';
});

/* ④ */
check('④ 버전·서비스 워커 표기 일치 · 0.8.143 (v23.143) · 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.197$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.197', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(/"verify:v23136"/.test(scripts) && /"verify:v23136:unit"/.test(scripts) && /"v23136-live-shots"/.test(scripts), '검사 3종 등록이 없다');
  ok(existsSync('scripts/v23136-live-shots.mjs'), 'v23136-live-shots 스크립트 파일이 없다');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION}`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
