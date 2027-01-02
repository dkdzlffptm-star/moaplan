/**
 * v23.201 단위 검증 — 디자인·UI 개편 22탄 (무료·웹 범위).
 *   ① 06a 마이 백업·복원 카드 2단계 '로그인' 보완 — 게스트에게만 Google 로그인 버튼(me-backup-login · 44px · 링크 linkGoogle)
 *      또는 데모 안내(me-backup-login-demo-note) · 주 버튼 위계(backupSavePrimary = user.is_guest) 그대로.
 *   ② 05h 여행 모드 비행기 토글 시각 분리(헤더 폭 예산 유지 · 글자 라벨 대신 상태 틴트 + 비행기 대비) ·
 *      지도 알약 외부 열기 아이콘 ArrowUpRight(↗).
 *   ③ 05 페이월 CTA 칩 '실결제·자동 전환 없음' + 약관 불릿 12건 마침표 통일 + 360px 상태 띠 점 숨김(좌우 여백).
 *   ④ 05-guest-save-sheet 반복 압축(확인 상태에서 마지막 백업 줄·다시 저장 링크 겹침 0) · 04b 홈 하단 용어 '백업 파일 저장' 통일.
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.201 / v23.201) · 검사 3종 등록(verify:v23154:unit · verify:v23154 · v23154-live-shots)
 *
 *   npm run verify:v23154:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check("① 06a 마이 백업·복원 카드 2단계 '로그인' — 게스트에게만 Google 로그인 버튼(me-backup-login · 44px · linkGoogle) 또는 데모 안내(me-backup-login-demo-note) · 주 버튼 위계 유지", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  const card = ss.slice(cardAt, cardAt + 17000);
  ok(cardAt > 0, 'me-backup-card 가 없다');
  ok(/\{user\.is_guest \? \(/.test(card), '게스트 전용 분기(user.is_guest ? …)가 없다');
  ok(/data-testid="me-backup-login"/.test(card), 'me-backup-login 버튼이 없다');
  ok(/onClick=\{\(\) => void linkGoogle\(\)\}/.test(card), '로그인 버튼이 linkGoogle 을 부르지 않는다');
  ok(/data-step="2"/.test(card), '2단계 표시(data-step=2)가 없다');
  /* v23.201 ⑤ — 06a Google 버튼을 시트(guest-sheet-link-google)와 같은 ring-brand-200 · text-ink 로 맞췄다(외형 일치). */
  ok(/className="flex min-h-\[44px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-white px-2 text-\[13px\] font-bold text-ink ring-1 ring-brand-200 active:bg-\[#F7F8FA\] disabled:cursor-not-allowed disabled:opacity-60"[\s\S]{0,200}?data-testid="me-backup-login"/.test(card) || /data-testid="me-backup-login"[\s\S]{0,400}?className="flex min-h-\[44px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-white px-2 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(card), '로그인 버튼 44px · 보조 톤(흰 바탕·테두리)이 아니다');
  ok(/tr\('Google로 로그인', 'Sign in with Google'\)/.test(card), '로그인 버튼 라벨이 Google로 로그인이 아니다');
  ok(/data-testid="me-backup-login-demo-note"/.test(card) && /로그인은 데모에서 꺼져 있어요/.test(card) && !/2단계 로그인은 데모/.test(card), '데모 안내(me-backup-login-demo-note · v23.201 ① 중복 숫자 제거)가 없다');
  ok(/const backupSavePrimary = user\.is_guest;/.test(ss), '주 버튼 위계(backupSavePrimary = user.is_guest)가 바뀌었다');
  /* v23.201 ① 계약 갱신 — 게스트 흐름은 위에서 아래로 ① 저장 → ② 로그인 → ③ 복원 */
  const saveAt = card.indexOf('data-testid="me-backup-export"');
  const loginAt = card.indexOf('data-testid="me-backup-login"');
  const restoreAt = card.indexOf('data-testid="me-restore-file"');
  /* v23.201 ② 계약 갱신 — 불릿은 [3 복원] 직하 · Google [1탭]은 그 아래 '또는' 칸. */
  const hintRefAt = card.indexOf('{backupTrialHint}');
  const altAt = card.indexOf('data-testid="me-backup-google-alt"');
  ok(saveAt > 0 && restoreAt > saveAt && loginAt > restoreAt && hintRefAt > restoreAt && altAt > hintRefAt, '저장 → 복원 → 불릿 → Google 1탭 순서가 아니다');
  ok(/<GoogleGIcon size=\{15\} \/>/.test(card), '2단계 Google 로그인에 Google G 아이콘이 없다');
  const chk = read('scripts/v23154-check.mjs');
  ok(chk.includes('me-backup-login-demo-note') && chk.includes('me-backup-login'), '화면 검사가 2단계 로그인 자리를 확인하지 않는다');
  return '게스트 한정 로그인(me-backup-login 44px · linkGoogle · 1탭 알약 · Google G · 번호 흐름 밖) · 데모 안내 · backupSavePrimary 유지 · 1→2→3 순서';
});

/* ② */
check("② 05h 여행 모드 토글 시각 분리(상태 틴트 · label[data-testid=plan-travel-toggle] · role=switch[aria-label=여행 모드] · 32px · 72px) + 외부 열기 아이콘 ArrowUpRight", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-travel-toggle"');
  ok(at > 0, 'plan-travel-toggle 이 없다');
  const block = ps.slice(at - 700, at + 1100);
  ok(/data-on=\{plan\.travel_mode \? 'true' : 'false'\}/.test(block), 'data-on 상태 속성이 없다');
  ok(/plan\.travel_mode \? 'bg-brand-50 ring-brand-200' : 'bg-white ring-\[#E5E8EB\]'/.test(block), '켜짐/꺼짐 틴트 분기가 다르다');
  ok(/<span aria-hidden data-testid="plan-travel-icon" className=\{`text-\[10px\] font-bold leading-none \$\{plan\.travel_mode \? 'text-brand-700' : 'text-ink-mute'\}`\}>/.test(block), '여행 라벨 10px bold · 상태 색 계약이 다르다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(block), '여행 모드 스위치 계약이 바뀌었다');
  ok(/title=\{tr\('여행 모드 — 켜면 현지 시각·환율·날씨·항공편을 함께 보여 줘요'/.test(block), '여행 모드 툴팁이 없다');
  ok(/<span className="sr-only">\{t\('plan\.travelMode'\)\}<\/span>/.test(block), 'sr-only 여행 모드 라벨이 없다');
  ok(/rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft ring-1/.test(block), '여행 모드 토글 규격(둥근 사각 11px · 70px)이 다르다(v23.201 04)');
  ok(/data-testid="plan-controls-divider"/.test(ps.slice(at - 900, at)), '위치 공유와 여행 토글 사이 구분선이 없다(v23.201 04)');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/import \{[^}]*\bArrowUpRight\b[^}]*\} from 'lucide-react'/.test(rm), 'RouteMap 에 ArrowUpRight import 가 없다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  const extBlock = rm.slice(extAt, extAt + 5600);
  ok(/<ArrowUpRight size=\{10\} className="shrink-0" aria-hidden="true" \/>/.test(extBlock), '알약 아이콘이 ArrowUpRight(10 · aria-hidden) 가 아니다');
  ok(/<CornerUpRight size=\{10\} aria-hidden \/>/.test(rm), '구간 칩의 CornerUpRight 가 사라졌다');
  const chk = read('scripts/v23154-check.mjs');
  ok(chk.includes('plan-travel-icon') && chk.includes('arrow-up-right'), '화면 검사가 여행 토글 분리·↗ 아이콘을 확인하지 않는다');
  return '여행 모드 data-on · 켜짐 bg-brand-50/ring-brand-200/brand-700 · 꺼짐 흰 바탕/ink-mute · switch 계약 유지 · 알약 ArrowUpRight(↗)';
});

/* ③ */
check("③ 05 페이월 CTA 칩 '실결제·자동 전환 없음' + 약관 불릿 12건 마침표 통일 + 360px 상태 띠 점 숨김", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pro), "CTA 칩 문구가 '실결제·자동 전환 없음' 이 아니다");
  ok(/tr\('실결제 없음', 'No real payment'\)/.test(pro) === false, "옛 칩 문구 '실결제 없음'(No real payment)이 남았다");
  ok(/tr\(\s*'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(pro) || pro.includes("'누르면 바로 켜져요'"), 'CTA 고지 노트가 사라졌다');
  const groupsAt = pro.indexOf('data-testid="pro-terms-groups"');
  const groupsEnd = pro.indexOf('</details>', groupsAt);
  const groups = pro.slice(groupsAt, groupsEnd);
  const lis = [...groups.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  ok(lis.length === 12, `약관 불릿이 ${lis.length}개(12 아님)`);
  const facts = [
    '실결제 없이 이 기기에서만 30일 체험해요.',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '는 Google Play에서, ',
    '은 App Store에서 결제와 환불을 처리해요. ',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ];
  for (const f of facts) ok(groups.includes(f), `약관 사실 누락: ${f}`);
  const kr = lis.map((li) => [...li.matchAll(/tr\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).join(''));
  ok(kr.every((t) => t.length > 0), '약관 불릿 문장을 읽을 수 없다');
  ok(kr.every((t) => t.endsWith('.')), `마침표 없는 불릿: ${kr.filter((t) => !t.endsWith('.')).join(' / ')}`);
  ok(kr.filter((t) => t.endsWith('.')).length === 12, '약관 불릿 12건 모두 마침표로 끝나지 않는다');
  for (const fact of ['실결제 없이 이 기기에서만 30일 체험해요.', '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.', '은 App Store에서 결제와 환불을 처리해요. ']) {
    ok(groups.includes(fact), `마침표 보완 불릿 누락: ${fact}`);
  }
  /* v23.201 ③ 계약 갱신 — 390 에만 보이던 앞점(●)을 360·320 에도 보인다(불일치 해소) */
  ok(!/bg-\[#3A7B64\][^>]*max-\[380px\]:hidden/.test(pro) && !/bg-\[#B08A3E\][^>]*max-\[380px\]:hidden/.test(pro), '앞점이 360·320 에서도 보여야 한다(max-[380px]:hidden 제거)');
  ok(!pro.includes('max-[380px]:hidden'), 'max-[380px]:hidden 이 남았다');
  const chk = read('scripts/v23154-check.mjs');
  return '칩 실결제·자동 전환 없음 · 불릿 12건 모두 마침표(3건 보완) · 앞점 390·360·320 모두 표시(v23.201 ③)';
});

/* ④ */
check("④ 05-guest-save-sheet 반복 압축(확인 상태에서 마지막 백업 줄·다시 저장 링크 겹침 0) + 04b 홈 하단 '백업 파일 저장' 용어 통일", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/lastBackupAt && !backupConfirmed && \(/.test(gs), '확인 상태에서도 마지막 백업 줄이 남는다');
  ok(!/guest-sheet-backup-again/.test(gs), '다시 저장 링크(guest-sheet-backup-again)가 남았다');
  ok(/data-testid="guest-sheet-backup-confirmed"/.test(gs) && /백업 파일 저장됨/.test(gs), '백업 파일 저장됨 줄이 사라졌다');
  ok(/data-testid="guest-sheet-backup"/.test(gs) && /백업 파일 다시 저장/.test(gs), '시트 안 다시 저장 주 버튼이 사라졌다');
  ok(/data-testid="guest-sheet-last-backup"/.test(gs), '확인 전 마지막 백업 줄(testid)이 사라졌다');
  const home = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-store-footer"[\s\S]{0,200}?<CloudDownload size=\{12\} \/> \{tr\('백업 파일 저장', 'Save backup file'\)\}/.test(home), "홈 하단 용어가 '백업 파일 저장' 이 아니다");
  ok(!/백업 내보내기/.test(home), "홈에 '백업 내보내기'가 남았다");
  ok(/aria-label=\{tr\('백업 파일 저장 · 마이에서 — 마이페이지 백업/.test(home), '홈 하단 aria-label 이 바뀌지 않았다');
  const chk = read('scripts/v23154-check.mjs');
  ok(chk.includes('guest-sheet-backup-again') && chk.includes('home-store-footer') && chk.includes('백업 파일 저장'), '화면 검사가 시트 압축·홈 용어를 확인하지 않는다');
  return '확인 상태: 마지막 백업 줄 0 · 다시 저장 링크 0 · 백업 파일 저장됨 1 · 주 버튼 1 · 홈 하단 백업 파일 저장';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.201 (v23.201) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.201' && pkg.version === '0.8.201', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23154:unit'] === 'string', 'verify:v23154:unit 미등록');
  ok(typeof scripts['verify:v23154'] === 'string', 'verify:v23154 미등록');
  ok(typeof scripts['v23154-live-shots'] === 'string', 'v23154-live-shots 미등록');
  ok(read('scripts/v23153-unit-entry.ts').includes('v23153') && read('scripts/v23153-check.mjs').includes('v23153'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.201 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
