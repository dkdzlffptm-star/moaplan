/**
 * v23.171 단위 검증 — 디자인·UI 개편 23탄 (무료·웹 범위).
 *   ① 06a 마이 백업·복원 카드 1→2→3 동선(게스트 세로 흐름: ① 저장 → ② 로그인 → ③ 복원 · 같은 번호 배지) +
 *      Google G 4색 SVG(GoogleGIcon) + 카카오 로그인(kakaoLoginAvailable 조건부 · 새 계정으로 시작) · backupSavePrimary 유지
 *   ② 05 페이월 화살표 통일(2회 → / 3장 → / 30장 → · ↑ 0) + 베타 1↔12 문맥 정리(12번 불릿에 '30일 베타 체험은 이 기기에만 · 복원 대상 아님' 추가 · 12사실 유지)
 *   ③ 05h 여행 모드 아이콘 비행기(Plane) → 지구본(Globe2) + 다구간 헤더 제목 text-balance(외톨이 줄바꿈) + 지도 카드 헤더 좁은 폭 gap-1
 *   ④ 05-guest-save-sheet 번호 표식 통일 — 경로 줄 1·2 원형(::before) → 1/2·2/2 배지 · Google G 아이콘
 *   ⑤ 버전·서비스 워커 0.8.171 / v23.171 / moaplan-v23.171 · 검사 3종 등록 · 이전 회차 스크립트 유지
 *
 *   npm run verify:v23156:unit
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
check('① 06a 마이 백업·복원 카드 1→2→3 동선 — 게스트 세로 흐름(저장 1 → 로그인 2 → 복원 3) · 같은 번호 배지 · Google G 4색 SVG · 카카오 조건부 · backupSavePrimary = user.is_guest', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  ok(cardAt > 0, 'me-backup-card 가 없다');
  const card = ss.slice(cardAt, cardAt + 12500);
  ok(/\{user\.is_guest \? \(\s*<div className="mt-2\.5 space-y-2" data-backup-primary=\{backupSavePrimary \? 'save' : 'restore'\} data-testid="me-backup-flow">/.test(card), '게스트용 세로 흐름(me-backup-flow · space-y-2 · data-backup-primary)이 없다');
  const saveAt = card.indexOf('data-testid="me-backup-export"');
  const loginAt = card.indexOf('data-testid="me-backup-login"');
  const kakaoAt = card.indexOf('data-testid="me-backup-login-kakao"');
  const noteAt = card.indexOf('data-testid="me-backup-login-demo-note"');
  const restoreAt = card.indexOf('data-testid="me-restore-file"');
  ok(saveAt > 0 && loginAt > saveAt && kakaoAt > loginAt && restoreAt > kakaoAt, '순서가 ① 저장 → ② Google → ② 카카오 → ③ 복원 이 아니다');
  ok(noteAt > saveAt && noteAt < restoreAt, '데모 안내(me-backup-login-demo-note)가 저장과 복원 사이(2단계 자리)가 아니다');
  ok(/data-testid="me-backup-export"[\s\S]{0,120}?data-step="1"|data-step="1"[\s\S]{0,400}?data-testid="me-backup-export"/.test(card), '1단계 저장 버튼에 data-step=1 이 없다');
  ok(/data-testid="me-backup-login"[\s\S]{0,120}?data-step="2"|data-step="2"[\s\S]{0,500}?data-testid="me-backup-login"/.test(card), '2단계 Google 버튼에 data-step=2 가 없다');
  ok(/data-testid="me-restore-file"[\s\S]{0,120}?data-step="3"|data-step="3"[\s\S]{0,500}?data-testid="me-restore-file"/.test(card), '3단계 복원 버튼에 data-step=3 이 없다');
  ok(/data-testid="me-backup-export"[\s\S]{0,900}?aria-hidden="true"\s*>\s*1\s*<\/span>/.test(card), '저장 버튼 번호 배지 1 이 없다');
  /* v23.187 ② — Google 은 1→2→3 백업 순서 밖의 1탭 길: 번호 배지 '2' 대신 '1탭' 알약. */
  ok(/data-testid="me-backup-login"[\s\S]{0,700}?data-testid="me-backup-google-1tap"[\s\S]{0,200}?1탭[\s\S]{0,80}?<\/span>/.test(card), 'Google 버튼 1탭 알약이 없다');
  ok(/data-testid="me-restore-file"[\s\S]{0,900}?aria-hidden="true"\s*>\s*3\s*<\/span>/.test(card), '복원 버튼 번호 배지 3 이 없다');
  ok(/<GoogleGIcon size=\{15\} \/>/.test(card), '2단계 Google 버튼에 GoogleGIcon 이 없다');
  ok(!/<Smartphone size=\{15\} aria-hidden="true" \/>\s*\{linking/.test(card), '2단계 Google 버튼에 스마트폰 아이콘이 남았다');
  ok(/\{kakaoLoginAvailable && \(/.test(card) && /onClick=\{signInKakao\}/.test(card) && /카카오로 로그인 \(새 계정으로 시작\)/.test(card), '2단계 카카오 로그인(조건부 · 새 계정으로 시작)이 없다');
  ok(/import \{ kakaoLoginAvailable, startKakaoLogin \} from '\.\.\/lib\/kakaoLogin'/.test(ss), '카카오 로그인 헬퍼 import 가 없다');
  ok(/const backupSavePrimary = user\.is_guest;/.test(ss), '주 버튼 위계(backupSavePrimary = user.is_guest)가 바뀌었다');
  ok(/backupSavePrimary\s*\?\s*'bg-brand text-white active:opacity-90'\s*:\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'/.test(card), '저장 버튼 주 강조 분기가 다르다');
  ok(/backupSavePrimary\s*\?\s*'bg-brand-50 text-brand ring-1 ring-brand-200 active:bg-white'\s*:\s*'bg-brand text-white active:opacity-90'/.test(card), '복원 버튼 보조 분기가 다르다');
  /* 로그인 계정은 기존 2열 그리드 유지 */
  ok(/\) : \(\s*<div className="mt-2\.5 grid grid-cols-2 gap-2" data-backup-primary=\{backupSavePrimary \? 'save' : 'restore'\}>/.test(card), '로그인 계정용 2열 그리드가 사라졌다');
  const gg = read('src/components/ui/GoogleGIcon.tsx');
  ok(gg.includes('viewBox="0 0 48 48"') && gg.includes('data-testid="google-g-icon"') && gg.includes('aria-hidden="true"'), 'GoogleGIcon 규격(viewBox·testid·aria-hidden)이 다르다');
  for (const fill of ['#FFC107', '#FF3D00', '#4CAF50', '#1976D2']) ok(gg.includes(fill), `Google G 4색 중 ${fill} 이 없다`);
  ok((gg.match(/<path/g) ?? []).length === 4, 'Google G path 가 4개가 아니다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('me-backup-login-demo-note') && chk.includes('me-restore-file'), '화면 검사가 1→2→3 순서를 확인하지 않는다');
  return '게스트 세로 흐름 ①저장 → ②Google(G)·카카오 → ③복원 · 번호 배지 1/2/3 · data-step 1/2/3 · GoogleGIcon 4색 · backupSavePrimary 유지 · 계정 2열 유지';
});

/* ② */
check("② 05 페이월 화살표 통일(2회 → / 3장 → / 30장 → · ↑ 0) + 베타 1↔12 문맥 정리(12번에 '30일 베타 체험은 이 기기에만 · 복원 대상 아님' · 12사실 유지)", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('2회 →', '2 →'\)/.test(pro), 'AI 코스 한도가 2회 → 가 아니다');
  ok(/tr\('3장 →', '3 →'\)/.test(pro), '영수증 한도가 3장 → 가 아니다');
  ok(/tr\('30장 →', '30 →'\)/.test(pro), '포토북 한도가 30장 → 가 아니다');
  ok(!/↑/.test(pro), "ProModal 에 '↑' 화살표가 남았다(→ 로 통일)");
  ok(/tr\('무료', 'Free'\)/.test(pro) && /tr\('팀 패스', 'Team Pass'\)/.test(pro) && /aria-hidden="true"> → <\/span>/.test(pro), '범례 무료 → 팀 패스 가 바뀌었다');
  const groupsAt = pro.indexOf('data-testid="pro-terms-groups"');
  const groupsEnd = pro.indexOf('</details>', groupsAt);
  const groups = pro.slice(groupsAt, groupsEnd);
  const lis = [...groups.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
  ok(lis.length === 12, `약관 불릿이 ${lis.length}개(12 아님)`);
  ok(/패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도 \\'패스 복원\\'으로 되살릴 수 있어요\./.test(lis[11]), '12번 불릿의 패스 복원 사실이 바뀌었다');
  ok(lis[11].includes('30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.'), "12번 불릿에 베타 체험 문맥 정리 문장이 없다");
  ok(/실결제 없이 이 기기에서만 30일 체험해요\./.test(lis[0]), '1번 불릿(이 기기만 30일 체험)이 바뀌었다');
  const kr = lis.map((li) => (li.match(/tr\(\s*'((?:[^'\\]|\\.)*)'/) ?? [])[1] ?? '');
  ok(kr.every((t) => t.length > 0 && t.endsWith('.')), '약관 불릿 12건이 모두 마침표로 끝나지 않는다');
  const facts = ['30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).'];
  for (const f of facts) ok(groups.includes(f), `약관 사실 누락: ${f}`);
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('2회 →') && chk.includes('복원 대상이 아니에요'), '화면 검사가 화살표 통일·문맥 정리를 확인하지 않는다');
  return '2회 → · 3장 → · 30장 → (↑ 0) · 범례 → 유지 · 불릿 12건 모두 마침표 · 12번에 베타 기기 체험 복원 아님 추가 · 12사실 유지';
});

/* ③ */
check('③ 05h 여행 모드 아이콘 Globe2(지구본 · lucide-earth) + 다구간 헤더 제목 text-balance · 지도 카드 헤더 좁은 폭 gap-1', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('data-testid="plan-travel-toggle"');
  ok(at > 0, 'plan-travel-toggle 이 없다');
  const block = ps.slice(at - 700, at + 1100);
  ok(/<Globe2 size=\{12\} aria-hidden data-testid="plan-travel-icon" className=\{plan\.travel_mode \? 'text-brand-700' : 'text-ink-mute'\} \/>/.test(block), '여행 모드 아이콘이 Globe2(12 · data-testid · 상태 색)가 아니다');
  ok(!/<Plane size=\{12\}/.test(block), '여행 모드에 비행기(Plane 12) 아이콘이 남았다');
  ok(/data-on=\{plan\.travel_mode \? 'true' : 'false'\}/.test(block) && /<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(block), '여행 모드 토글 계약이 바뀌었다');
  ok(/text-\[10px\] font-semibold text-ink-soft rounded-full ring-1/.test(block), '여행 모드 알약 규격(72×32)이 다르다');
  ok(/<h1 className="line-clamp-2 break-keep text-balance text-\[16px\] font-extrabold leading-tight tracking-tight text-ink max-\[380px\]:text-\[15px\]">/.test(ps), '헤더 제목 h1 에 text-balance(외톨이 줄바꿈 방지)가 없다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/<div className="flex min-w-0 items-center gap-1\.5 max-\[380px\]:gap-1">/.test(rm), '지도 카드 헤더 좌측 묶음이 좁은 폭 gap-1 이 아니다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('route-map-title') && chk.includes('lucide-earth'), '화면 검사가 지구본 아이콘·다구간 제목 말줄임을 확인하지 않는다');
  return '여행 모드 Globe2(지구본 · data-testid plan-travel-icon · 상태 색 유지) · h1 text-balance · 지도 카드 헤더 gap-1(≤380)';
});

/* ④ */
check('④ 05-guest-save-sheet 번호 표식 통일 — 경로 줄 1·2 원형(::before) 제거 → 1/2·2/2 배지 · Google G 아이콘 · 단계 칩·버튼 1/2·2/2 유지', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(!/before:content-\['1'\]/.test(gs) && !/before:content-\['2'\]/.test(gs), '경로 줄 ::before 1·2 표식이 남았다');
  ok(!/before:inline-flex before:h-4 before:w-4/.test(gs), '경로 줄 ::before 원(16px) 규칙이 남았다');
  const pathAt = gs.indexOf('data-testid="guest-sheet-backup-path"');
  const pathBlock = gs.slice(pathAt, pathAt + 1900);
  ok(pathAt > 0 && />\s*1\/2\s*<\/span>/.test(pathBlock), '경로 줄 1/2 배지가 없다');
  ok(/>\s*2\/2\s*<\/span>/.test(pathBlock), '경로 줄 2/2 배지가 없다');
  ok(pathBlock.includes("tr('다운로드 › moaplan-backup-날짜.json'") && pathBlock.includes("마이 › '백업 파일에서 복원'"), '경로 문구가 바뀌었다');
  ok(/1\/2 백업 저장/.test(gs) && /2\/2 로그인 → 복원/.test(gs), '단계 칩 1/2·2/2 가 바뀌었다');
  ok(/<GoogleGIcon size=\{16\} \/>/.test(gs) && !/<Smartphone/.test(gs), 'Google 로그인 버튼 아이콘이 GoogleGIcon 이 아니다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('guest-sheet-backup-path') && chk.includes('1/2 다운로드'), '화면 검사가 경로 줄 1/2·2/2 통일을 확인하지 않는다');
  return '경로 줄 ::before 1·2 제거 → 1/2·2/2 배지(2곳) · 문구 그대로 · GoogleGIcon 사용 · 단계 칩/버튼 1/2·2/2 유지';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.171 (v23.171) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.171' && pkg.version === '0.8.171', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23156:unit'] === 'string', 'verify:v23156:unit 미등록');
  ok(typeof scripts['verify:v23156'] === 'string', 'verify:v23156 미등록');
  ok(typeof scripts['v23156-live-shots'] === 'string', 'v23156-live-shots 미등록');
  ok(read('scripts/v23154-unit-entry.ts').includes('v23154') && read('scripts/v23154-check.mjs').includes('v23154'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.171 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
