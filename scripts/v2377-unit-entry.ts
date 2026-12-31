/**
 * v23.77 단위 검증 — v23.76 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.77 / v23.77)
 *   ② 지도 상단 2단 바(제공자 탭 줄 + 크게 보기/지도 조작 줄)를 한 줄로 통합 — 지도 뷰포트 40px 이상 확보 ·
 *      44px 히트 띠(±7px) · 간격 8px · 힌트/라벨 either-or(탭 있는 줄에서는 라벨만)
 *   ③ 지도 메타 아코디언 접힘 상태 출처 한 단어 — `지도 안내 · 출처(OSM|Google|Kakao|구글|카카오)` · mapSourceLabel 공용
 *   ④ 게스트 시트 백업 버튼 — 그 자리에서 백업 파일 저장(exportBackupFile) → 1단계 즉시 초록 · 2단계 안내 전환
 *   ⑤ 백업 내보내기 공용화(lib/backupExport) — 마이 › 고급과 같은 함수 · 자동 이관 0
 *   ⑥ 홈 0 상태 흐린 힌트 대비 상향 — ink-faint → ink-mute
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.77 검사 3종 등록
 *
 *   npm run verify:v2377:unit
 */
import { readFileSync } from 'node:fs';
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.183', BUILD_TAG);
  ok(pkg.version === '0.8.183', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 지도 상단 바 한 줄 통합 — 제공자 탭 + 조작 버튼 같은 줄(py-1) · 지도 상자 바로 아래 · 히트 띠 ±7px · 간격 8px · either-or', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const barAt = rm.indexOf('data-testid="map-controls-bar"');
  ok(barAt > 0, 'map-controls-bar 가 없다');
  const bar = rm.slice(barAt - 400, rm.indexOf('<div className="relative" ref={mapBoxRef}>', barAt));
  ok(bar.length > 400, '상단 바 범위를 찾지 못했다');
  /* 탭 줄이 바 안으로 들어왔다 — 별도 border-t 줄이 없다 */
  const switchAt = bar.indexOf('data-testid="map-switch-row"');
  ok(switchAt > 0 && switchAt < bar.indexOf('data-testid="map-immersive"'), '제공자 탭(map-switch-row)이 상단 바 안 왼쪽에 없다');
  ok(!/pb-1 pt-1\.5/.test(rm), '옛 제공자 전용 줄(pb-1 pt-1.5)이 남았다');
  ok(/justify-between gap-2 border-t border-\[#F2F4F6\] px-2\.5 pb-1\.5 pt-1(?: max-\[380px\]:pb-1 max-\[380px\]:pt-0\.5)?"/.test(rm), '상단 바 세로 여백(px-2.5 pt-1 pb-1.5 · v23.143 · ≤380 pb-1/pt-0.5)이 아니다');
  ok((rm.match(/border-t border-\[#F2F4F6\] px-2/g) ?? []).length === 1, '지도 위에 border-t 줄이 두 겹이다');
  /* 순서: 탭 → (힌트/라벨) → 크게 → 잠금 · 힌트/라벨 either-or(탭 있는 줄에서는 힌트 칩 억제) */
  const hintAt = bar.indexOf('data-testid="map-immersive-hint"');
  const labelAt = bar.indexOf('data-testid="map-immersive-label"');
  const immAt = bar.indexOf('data-testid="map-immersive"');
  const lockAt = bar.indexOf('data-testid="map-drag-toggle"');
  ok(hintAt > switchAt && labelAt > hintAt && immAt > labelAt && lockAt > immAt, '상단 바 요소 순서(탭 → 힌트/라벨 → 크게 → 잠금)가 아니다');
  ok(/immersiveHint && !immersive && !\(canSwitchMap && !overseas\) \?/.test(bar.slice(hintAt - 700, hintAt)), '탭 있는 줄에서 1회 힌트 칩을 내리지 않는다(폭 넘침)');
  ok(/justify-end gap-2/.test(bar.slice(0, immAt + 200)), '버튼 간격(gap-2 = 8px)이 없다');
  ok((rm.match(/data-testid="map-immersive-label"/g) ?? []).length === 1, '상시 라벨이 1개가 아니다');
  /* 크게 보기 32×32 · after ±7px / 지도 조작 32px · after 위아래 7px (그대로) */
  const immBtn = bar.slice(bar.lastIndexOf('<button', immAt), bar.indexOf('</button>', immAt));
  ok(/flex h-8 w-8/.test(immBtn) && /after:-top-\[7px\]/.test(immBtn) && /after:-bottom-\[7px\]/.test(immBtn) && /after:-left-\[7px\]/.test(immBtn) && /after:-right-\[7px\]/.test(immBtn), '크게 보기 32×32 · 히트 띠 ±7px 회귀');
  const lockBtn = bar.slice(bar.lastIndexOf('<button', lockAt), bar.indexOf('</button>', lockAt));
  ok(/min-h-\[32px\]/.test(lockBtn) && /after:-top-\[7px\]/.test(lockBtn) && /after:-bottom-\[7px\]/.test(lockBtn), '지도 조작 32px · 히트 띠 위아래 7px 회귀');
  /* 상단 바의 다음 형제가 지도 상자 — 사이에 다른 줄이 없다 */
  const afterBar = rm.slice(rm.indexOf('</div>', rm.indexOf('data-testid="map-drag-toggle"')) + 6, rm.indexOf('<div className="relative" ref={mapBoxRef}>', barAt));
  ok(!/data-testid="map-switch-row"/.test(afterBar) && !/map-immersive/.test(afterBar), '상단 바와 지도 상자 사이에 다른 요소가 남았다');
  return '한 줄 map-controls-bar(py-1 · 탭 왼쪽 + 조작 오른쪽) · gap 8px · after ±7px · 탭 줄에선 라벨만(힌트 칩 억제)';
});

/* ③ */
check('③ 지도 메타 접힘 상태 출처 한 단어 — `지도 안내 · 출처(${mapSourceLabel})` · activeMap 으로 OSM/Google/Kakao', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const mapSourceLabel = activeMap === 'google' \? trText\('구글', 'Google'\) : activeMap === 'kakao' \? trText\('카카오', 'Kakao'\) : 'OSM';/.test(rm), 'mapSourceLabel 계산이 없다');
  const toggleAt = rm.indexOf('data-testid="map-meta-toggle"');
  ok(toggleAt > 0, 'map-meta-toggle 이 없다');
  const block = rm.slice(toggleAt - 900, toggleAt + 500);
  ok(/metaOpen \? trText\('안내 접기', 'Hide guide'\) : trText\('지도 안내', 'Map guide'\)/.test(block) && /data-testid="map-source-badge"/.test(rm), '접힘 토글은 지도 안내 · 출처 배지는 map-source-badge 로 상시 표시한다');
  ok(/aria-expanded=\{metaOpen\}/.test(block) && /aria-controls="map-meta-body"/.test(block), 'aria 계약이 바뀌었다');
  ok(/지도 안내 · 데이터 출처/.test(rm) === false, '옛 문구(지도 안내 · 데이터 출처)가 남았다');
  /* 배지 출처 표기와 같은 값(OSM/Google/Kakao) — '자세히' 안내는 그대로 */
  ok(/\{trText\('지도', 'Map'\)\} · \{activeMap === 'google' \? trText\('구글', 'Google'\) : activeMap === 'kakao' \? trText\('카카오', 'Kakao'\) : 'OSM'\}/.test(rm), '배지 출처 표기가 바뀌었다');
  ok(!/map-note-more/.test(rm) && /map-meta-body/.test(rm) && /data-testid="map-note-detail"/.test(rm), "v23.80 ② 단일 메타 본문·상세 안내 계약이 사라졌다");
  return '접힘 토글 `지도 안내 · 출처(${mapSourceLabel})` ↔ 펼침 안내 접기 · OSM/Google/Kakao · aria 유지';
});

/* ④ */
check('④ 게스트 시트 백업 버튼 — 그 자리에서 exportBackupFile(user) → markBackupConfirmed → 1단계 즉시 완료·2단계 전환 · 자동 이관 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/import \{ exportBackupFile \} from '\.\.\/lib\/backupExport';/.test(g), 'exportBackupFile 을 쓰지 않는다');
  ok(/user\?: AppUser \| null;/.test(g) && /user = null,/.test(g), 'user prop 이 없다');
  const runAt = g.indexOf('const runBackup = async () => {');
  ok(runAt > 0, 'runBackup 이 없다');
  const run = g.slice(runAt, runAt + 1200);
  ok(/await exportBackupFile\(user\)/.test(run), 'runBackup 이 exportBackupFile(user)를 부르지 않는다');
  ok(/markBackupConfirmed\(\)/.test(run) && /setConfirmedAt\(new Date\(\)\.toISOString\(\)\)/.test(run), '백업 직후 1단계 완료(확인) 전환이 없다');
  ok(/if \(!user\) \{\s*goBackup\(\);/.test(run), 'user 없을 때 옛 경로(마이 › 고급) 폴백이 없다');
  /* 버튼: 두 분기 모두 runBackup · 저장 중 잠금 · 완료 후 '다시 저장' */
  ok((g.match(/onClick=\{\(\) => void runBackup\(\)\}/g) ?? []).length === 2, '백업 버튼(2분기)이 runBackup 을 부르지 않는다');
  ok(/disabled=\{backupBusy\}/.test(g), '저장 중 중복 클릭 잠금이 없다');
    ok(/backupConfirmed \? tr\('백업 파일 다시 저장', 'Save the backup again'\)/.test(g), '완료 후 다시 저장 문구가 없다');
  /* 완료 뒤 2단계(Google) 강조 · 자동 이관 약속 없음 — v23.80 ② 계약 갱신: Google 은 브랜드 채움(btn-primary) 주 버튼, 백업은 흰 테두리 보조로 물러난다 */
  const openGroupAt = g.indexOf('data-testid="guest-sheet-login-group"');
  const openGroup = g.slice(openGroupAt, openGroupAt + 1500);
  const foldAt2 = g.indexOf('data-testid="guest-sheet-login-fold"');
  const foldBlock = g.slice(foldAt2, foldAt2 + 2600);
  ok(openGroupAt > 0 && /className="flex min-h-\[48px\] w-full items-center justify-center gap-1\.5 rounded-box bg-white px-2 py-2\.5 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(openGroup) && !/className="btn-primary disabled:opacity-60"/.test(openGroup) && /data-testid="guest-sheet-link-google"/.test(openGroup) && /data-emphasis="primary"/.test(openGroup), '백업 완료 뒤 Google 버튼(2단계)이 흰 바탕 주 버튼(ring-brand-200 · data-emphasis=primary)이 아니다(v23.183 ①)');
  ok(/data-emphasis="outline"/.test(foldBlock) && !/btn-primary/.test(foldBlock.split('guest-sheet-link-google')[1]?.split("</button>")[0] ?? ''), '접힌 상태의 Google 버튼이 보조(outline)가 아니다(v23.88 ②)');
  ok(/data-emphasis=\{backupConfirmed \? 'secondary' : 'primary'\}/.test(g), '백업 버튼 data-emphasis 전환이 없다');
  ok(/const nextStep = backupConfirmed \? 2 : 1;/.test(g), 'nextStep 계산이 바뀌었다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(g), '자동 이관 아님 안내가 사라졌다');
  /* 호출부 3곳이 user 를 넘긴다 */
  ok(/<GuestSaveSheet open=\{saveSheetOpen\} onClose=\{\(\) => setSaveSheetOpen\(false\)\} user=\{user\} \/>/.test(code('src/components/HomeScreen.tsx')), '홈 호출부가 user 를 넘기지 않는다');
  ok(/<GuestSaveSheet open=\{saveInfoOpen\} onClose=\{\(\) => setSaveInfoOpen\(false\)\} user=\{user\} \/>/.test(code('src/components/SettingsScreen.tsx')), '마이 호출부가 user 를 넘기지 않는다');
  ok(/<GuestSaveSheet\s+open=\{saveNudge !== null \|\| saveInfoManual\}[\s\S]{0,200}user=\{user\}/.test(code('src/components/plan/PlanScreen.tsx')), '일정 화면 호출부가 user 를 넘기지 않는다');
  return 'runBackup → exportBackupFile(user) → markBackupConfirmed·setConfirmedAt → 1 완료(초록)·2 강조 · 자동 이관 0 · 호출부 3곳 user';
});

/* ⑤ */
check('⑤ 백업 내보내기 공용화(lib/backupExport) — 마이 › 고급과 같은 함수 · 파일명·기록 유지', () => {
  const lib = code('src/lib/backupExport.ts');
  ok(/export async function exportBackupFile\(/.test(lib), 'exportBackupFile 이 없다');
  ok(/moaplan-backup-\$\{todayISO\(\)\}\.json/.test(lib), '백업 파일명이 바뀌었다');
  ok(/version: APP_VERSION/.test(lib), '백업 파일 version 이 APP_VERSION 이 아니다');
  ok(/markBackupSaved\(\)/.test(lib), '백업 기록(markBackupSaved)이 없다');
  ok(/moaplan\./.test(lib) && /startsWith\('moaplan\.'\)/.test(lib), '기기 설정(items)을 담지 않는다');
  ok(/shared_plans_skipped: plans\.length - owned\.length/.test(lib), '남의 일정 제외 표시가 바뀌었다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/const result = await exportBackupFile\(user\);/.test(ss), '마이 › 고급 백업이 공용 함수를 쓰지 않는다');
  ok(!/link\.download = `moaplan-backup/.test(ss), '마이 › 고급에 옛 내보내기 코드가 남았다');
  return 'lib/backupExport.ts exportBackupFile(APP_VERSION · moaplan-backup-날짜.json · markBackupSaved) · SettingsScreen 공용 사용';
});

/* ⑥ */
check('⑥ 홈 0 상태 힌트 대비 상향 — ink-soft (카드·히어로) · 11.5px 유지 (v23.80 ③ 계약 갱신)', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(hs) && /font-medium (?:leading-4 )?text-ink-soft/.test(hs), '카드 0 상태 힌트가 ink-soft 12px 가 아니다(v23.84 ② · v23.148 ③)');
  ok(/heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 투표 0 흐림이 ink-soft 가 아니다');
  ok(/heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 일행 0 흐림이 ink-soft 가 아니다(v23.84 ② 활성=brand-700)');
  ok(!/gap-y-0\.5 text-\[11\.5px\] font-medium text-ink-mute/.test(hs), '카드 0 힌트에 ink-mute 가 남았다');
  return '카드 0 힌트 · 히어로 0 배지 = text-ink-soft(#4E5968, 흰 배경 대비 약 7:1) · 11.5px 유지';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.77 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/lib/backupExport.ts',
    'src/components/SettingsScreen.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2377:unit', 'verify:v2377', 'v2377-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.77 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
