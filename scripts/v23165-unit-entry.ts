/**
 * v23.185 단위 검증 — 디자인·UI 개편 33탄 (무료·웹 범위 · 새벽 집중 회차).
 *   ① 교차리뷰 반영 — home-guest-import-bar 2단계 색(항상 완료 초록 · restoreComplete 시 3칸 모두 초록 · 문구도 importBackupDone)
 *      · GuestRestorePrompt data-step="3" · GuestSaveSheet 3째 칸 중복 삼항 제거
 *   ② 04b 홈 카드·백업 띠 & 05 저장 시트 — 히어로 지역명 줄바꿈('· 일본 오…' 잘림 해소 · home-hero-sub/destination)
 *      · 진행 점 4px→6px(3단계 상태 색 구분) · '백업 완료'→'백업 파일 저장됨'(오독 방지)
 *      · 05 저장 시트 3칸 막대: 1칸 완료 #2E9E6B · 지금 단계 brand · 남은 단계 #D5DBE3 + data-state
 *   ③ 03-map 구간 칩 — '직선 약 450m' / '도보 약 7~8분' 두 줄(shortRouteGapParts) · 폭 157→약 128px · aria 는 routeGapLabel 유지
 *   ④ 06b 백업 버튼 44px · 05c 두 문장 마침표 통일 · 05b 5째 칸 전폭 좌우 분할/머리줄 · 보조문 '—' 시작 정리
 *   ⑤ 버전 0.8.185 (v23.185) · SW moaplan-v23.185 · 검사 3종 등록
 *
 *   npm run verify:v23165:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { routeGapLabel, shortRouteGapLabel, shortRouteGapParts } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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
check('① 교차리뷰 — home-guest-import-bar 2번째 칸 항상 초록 · restoreComplete 시 1·3칸도 초록(importBackupDone) · GuestRestorePrompt data-step="3" · GuestSaveSheet 3째 칸 중복 삼항 제거', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes('const importBackupDone = Boolean(deviceBackupAt || restoreComplete);'), 'importBackupDone 이 없다');
  ok(/data-seg="1" className=\{`h-1 flex-1 rounded-full \$\{importBackupDone \? 'bg-\[#2E9E6B\]' : 'bg-\[#9AA5B3\]'\}`\}/.test(hs), '1칸 색이 importBackupDone 을 쓰지 않는다');
  ok(/data-seg="2" className="h-1 flex-1 rounded-full bg-\[#2E9E6B\]"/.test(hs), '2칸이 항상 완료(초록)가 아니다');
  ok(/data-seg="3" className=\{`h-1 flex-1 rounded-full \$\{restoreComplete \? 'bg-\[#2E9E6B\]' : 'bg-\[#9AA5B3\]'\}`\}/.test(hs), '3칸 색이 restoreComplete 를 쓰지 않는다');
  ok(/importBackupDone \? tr\('1 백업 파일 저장됨'/.test(hs), '1단계 문구가 importBackupDone 을 쓰지 않는다');
  const rp = code('src/components/GuestRestorePrompt.tsx');
  ok(/data-testid="guest-restore-steps"[\s\S]{0,120}data-step="3"/.test(rp), 'GuestRestorePrompt data-step 이 3 이 아니다');
  ok(!/data-testid="guest-restore-steps"[\s\S]{0,120}data-step="2"/.test(rp), 'data-step="2" 가 남았다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(!/\? 'bg-\[#D5DBE3\]' : 'bg-\[#D5DBE3\]'/.test(gs), '3째 칸 중복 삼항이 남았다');
  ok(/data-seg="3" data-state="todo" className="h-1\.5 flex-1 rounded-full bg-\[#D5DBE3\]"/.test(gs), '3째 칸 단일 클래스가 아니다');
  return 'import bar 1=importBackupDone·2=항상 초록·3=restoreComplete · data-step 3 · 중복 삼항 0';
});

/* ② */
check("② 04b 홈 · 05 시트 — 히어로 지역명 줄바꿈(home-hero-sub/destination) · 진행 점 6px(data-seg 1·2·3) · '백업 파일 저장됨' · 05 막대 1칸 #2E9E6B / 지금 brand / 남음 #D5DBE3 + data-state", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-hero-sub"/.test(hs) && /flex flex-wrap items-center gap-x-1\.5/.test(hs), '히어로 부제가 flex-wrap 이 아니다');
  ok(/data-testid="home-hero-destination"/.test(hs) && /<MapPin size=\{11\} className="shrink-0 text-brand" aria-hidden="true" \/>/.test(hs), '히어로 목적지 핀/요소가 없다');
  ok(!/\{planDateLine\(hero\)\}\s*\{hero\.destination \? ` · \$\{planDestinationLabel\(hero\)\}` : ''\}/.test(hs), '옛 한 줄 truncate 목적지가 남았다');
  ok(hs.includes("tr('백업 파일 저장됨', 'Backup file saved')"), "'백업 파일 저장됨' 이 없다");
  ok(!hs.includes("tr('백업 완료', 'Backed up')"), "옛 '백업 완료' 가 남았다");
  ok(/w-\[24px\] shrink-0 items-center gap-\[3px\]/.test(hs) && (hs.match(/h-\[6px\] w-\[6px\] flex-1 rounded-full/g) ?? []).length === 3, '04b 점이 6px 3개가 아니다');
  ok(/data-seg="1"[\s\S]{0,140}lastBackupConfirmed \? 'bg-\[#2E9E6B\]' : 'bg-\[#B07A00\]'/.test(hs), '1점 색이 완료 초록/확인 전 노랑이 아니다');
  ok(/data-seg="2" className=\{`h-\[6px\] w-\[6px\] flex-1 rounded-full \$\{lastBackupConfirmed \? 'bg-brand' : 'bg-\[#9AA5B3\]'\}`\}/.test(hs), '2점이 확인 뒤 brand 가 아니다');
  ok(/data-seg="3" className="h-\[6px\] w-\[6px\] flex-1 rounded-full bg-\[#9AA5B3\]"/.test(hs), '3점이 항상 회색이 아니다');
  ok(!/bg-brand\/30/.test(hs.slice(hs.indexOf('data-testid="home-guest-backup-bar"'), hs.indexOf('data-testid="home-guest-backup-bar"') + 900)), '옛 옅은 3점(bg-brand/30)이 남았다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const bar = gs.slice(gs.indexOf('data-testid="guest-sheet-steps-bar"'), gs.indexOf('data-testid="guest-sheet-steps-bar"') + 900);
  ok(/data-seg="1"[\s\S]{0,160}backupConfirmed \? 'bg-\[#2E9E6B\]' : 'bg-brand'/.test(bar), '05 막대 1칸 색이 완료 초록/지금 brand 가 아니다');
  ok(/data-seg="2"[\s\S]{0,160}backupConfirmed \? 'bg-brand' : 'bg-\[#D5DBE3\]'/.test(bar), '05 막대 2칸이 지금 brand/남음 회색이 아니다');
  ok(/data-seg="1"[\s\S]{0,80}data-state=\{backupConfirmed \? 'done' : 'current'\}/.test(bar), '1칸 data-state 가 없다');
  ok(/data-seg="2"[\s\S]{0,80}data-state=\{backupConfirmed \? 'current' : 'todo'\}/.test(bar), '2칸 data-state 가 없다');
  ok(!/bg-brand\/55|bg-brand\/70/.test(bar), '옛 옅은 브랜드 막대 색이 남았다');
  return '히어로 목적지 wrap · 점 6px(완료/다음/남음) · 백업 파일 저장됨 · 05 막대 초록/brand/회색 + data-state';
});

/* ③ */
check("③ 03-map 구간 칩 — shortRouteGapParts: '직선 약 450m' / '도보 약 7~8분' 두 줄 · 폭 157→약 128px · 공항 구간 · aria 는 routeGapLabel 유지", () => {
  const p = shortRouteGapParts(0.45, '도톤보리', '난바');
  ok(p.main === '직선 약 450m', `main 이 다르다: ${p.main}`);
  ok(/^도보 약 7~8분$/.test(p.sub), `sub 이 다르다: ${p.sub}`);
  ok(shortRouteGapLabel(0.45, '도톤보리', '난바') === '직선 약 450m · 도보 약 7~8분', `joined: ${shortRouteGapLabel(0.45)}`);
  const drive = shortRouteGapParts(1.9);
  ok(/^직선 약 1\.9km$/.test(drive.main) && /^차로 환산 약 \d+분$/.test(drive.sub), `차로: ${drive.main}/${drive.sub}`);
  const walk = shortRouteGapParts(0.3, 'A', 'B');
  ok(walk.main === '직선 약 300m' && /^도보 약 5~6분$/.test(walk.sub), `300m: ${walk.main}/${walk.sub}`);
  const air = shortRouteGapParts(34.9, '간사이 국제공항', '난바 호텔');
  ok(/^직선 약 34\.9km$/.test(air.main) && air.sub === '공항 ↔ 시내 이동', `공항: ${air.main}/${air.sub}`);
  const full = routeGapLabel(0.45);
  ok(/^직선 약 450m · 도심 도보 약 7~8분$/.test(full), `전체 라벨: ${full}`);
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('shortRouteGapParts(seg.km, seg.fromTitle, seg.toTitle)'), 'RouteMap 이 parts 를 쓰지 않는다');
  ok(/data-testid="route-map-seg-main"/.test(rm) && /data-testid="route-map-seg-sub"/.test(rm), '칩 두 줄 요소가 없다');
  ok(/flex flex-col items-start leading-\[15px\]/.test(rm), '칩 두 줄 컨테이너가 아니다');
  ok(/data-gap-main=\{gp\.main\}/.test(rm), 'data-gap-main 이 없다');
  ok(/aria-label=\{\s*legActive\s*\? trText\(\s*`\$\{seg\.fromTitle\}에서 \$\{seg\.toTitle\}까지 이 구간 강조 중 · 다시 누르면 이 구간 실제 길찾기 열기`[\s\S]{0,400}?: trText\(\s*`\$\{seg\.fromTitle\}에서 \$\{seg\.toTitle\}까지 이 구간 추정 \$\{routeGapLabel\(seg\.km, seg\.fromTitle, seg\.toTitle\)\}/.test(rm), 'aria 전체 라벨이 바뀌었다');
  ok(!/\{seg\.from\}→\{seg\.to\} \{shortRouteGapLabel\(/.test(rm), '옛 한 줄 라벨이 남았다');
  return `450m → ${p.main} / ${p.sub} · 1.9km → ${drive.main} / ${drive.sub} · 공항 → ${air.main} / ${air.sub}`;
});

/* ④ */
check("④ 자투리 — 06b 백업 버튼 44px · 05c 두 문장 마침표 통일 · 05b 5째 칸 전폭 좌우 분할(+>340 머리줄) · 보조문 '—' 시작 정리", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/className="mt-2 flex min-h-\[44px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-white px-2 py-2 text-\[12\.5px\] font-bold text-brand ring-1 ring-brand-200/.test(ss), 'delete-backup-first 가 44px 가 아니다');
  ok(!/delete-backup-first[\s\S]{0,200}min-h-\[36px\]/.test(ss), '36px 가 남았다');
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes("tr('PDF·인쇄로 저장하면 A4 한 장에 이렇게 담겨요.', 'Save as PDF or print and this lands on one A4 page.')"), '첫 문장 마침표가 없다');
  ok(sp.includes("tr('CSV는 같은 숫자를 엑셀 표로 내보내요.', 'CSV exports the same numbers as a spreadsheet.')"), '둘째 문장이 바뀌었다');
  const pm = code('src/components/ProModal.tsx');
  ok(/className="col-span-2 flex items-baseline justify-center gap-1\.5 px-1 max-\[340px\]:col-span-1 max-\[340px\]:justify-between max-\[340px\]:gap-1 min-\[341px\]:border-t min-\[341px\]:border-\[#EEF1F5\] min-\[341px\]:pt-1\.5"/.test(pm), '5째 칸이 ≥341 가운데 정렬 + 머리줄 · ≤340 좌우 분할(v23.185 ①)이 아니다');
  ok(!/col-span-2 px-1 max-\[340px\]:col-span-1 max-\[340px\]:flex/.test(pm), '옛 5째 칸 클래스가 남았다');
  ok(/<span className="max-\[340px\]:block">\{tr\('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets'\)\}<\/span>/.test(pm), '보조문 첫 조각이 바뀌었다');
  ok(/<span aria-hidden="true" className="max-\[340px\]:hidden">\{' — '\}<\/span>/.test(pm), "'—' 구분 기호가 >340 전용으로 분리되지 않았다");
  ok(!/구글 시트 대신 — '/.test(pm), "첫 조각 끝에 '—' 가 남았다");
  return '06b 44px · 05c 두 문장 마침표 · 5째 칸 justify-between + min-[341px] 머리줄 · — 는 넓은 폭 전용';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.185 (v23.185) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.185' && pkg.version === '0.8.185', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23165:unit'] === 'string', 'verify:v23165:unit 미등록');
  ok(typeof scripts['verify:v23165'] === 'string', 'verify:v23165 미등록');
  ok(typeof scripts['v23165-live-shots'] === 'string', 'v23165-live-shots 미등록');
  ok(read('scripts/v23164-unit-entry.ts').length > 0 && read('scripts/v23164-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.185 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
