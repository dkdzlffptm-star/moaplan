/**
 * v23.194 단위 검증 — 디자인·UI 개편 24탄 (무료·웹 범위).
 *   ① 06a 카카오 공식 말풍선 SVG(KakaoBubbleIcon) + Google·카카오 선택지 대칭 정리('또는 · Google은 기존 계정, 카카오는 새 계정이에요' 구분선 · 버튼 라벨 통일) + 데모 안내 중복 숫자 정리
 *   ② 05h 슬림 띠 '현재' 표기(travelbar-weather-now · 예보 범위 밖 출발일) + 지도 좌상단 해외 안내 칩 Plane → Globe2(lucide-earth)
 *   ③ 05 접힘 페이월 '↻ 패스 복원' 옆 '(정식 결제 후)' 힌트(pro-restore-hint · 11px)
 *   ④ 05-guest-save-sheet 번호 배지 다이어트 — 버튼 배지 제거·경로 줄 1/2·2/2 두 곳만 · 카카오 말풍선 아이콘 · 라벨 대칭
 *   ⑤ 버전·서비스 워커 0.8.194 / v23.194 / moaplan-v23.194 · 검사 3종 등록 · 이전 회차 스크립트 유지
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
check('① 06a 카카오 공식 말풍선 SVG + 선택지 대칭 정리(또는 구분선 · 라벨 통일) + 데모 안내 중복 숫자 0', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  ok(cardAt > 0, 'me-backup-card 가 없다');
  const card = ss.slice(cardAt, cardAt + 14000);
  const saveAt = card.indexOf('data-testid="me-backup-export"');
  const loginAt = card.indexOf('data-testid="me-backup-login"');
  const orAt = card.indexOf('data-testid="me-backup-login-or"');
  const kakaoAt = card.indexOf('data-testid="me-backup-login-kakao"');
  const noteAt = card.indexOf('data-testid="me-backup-login-demo-note"');
  const restoreAt = card.indexOf('data-testid="me-restore-file"');
  /* v23.194 ② 계약 갱신 — 순서: ① 저장 → '또는 · 카카오는 새 계정이에요' → ② 카카오 → ③ 복원 → '또는 · Google…' → Google 1탭. */
  ok(saveAt > 0 && orAt > saveAt && kakaoAt > orAt && restoreAt > kakaoAt && loginAt > restoreAt, '순서가 ① 저장 → 또는 카카오 구분선 → ② 카카오 → ③ 복원 → 또는 Google → Google 1탭 이 아니다');
  ok(noteAt > saveAt && noteAt < restoreAt, '데모 안내(me-backup-login-demo-note)가 저장과 복원 사이(2단계 자리)가 아니다');
  ok(/import \{ KakaoBubbleIcon \} from '\.\/ui\/KakaoBubbleIcon'/.test(ss), 'KakaoBubbleIcon import 가 없다');
  ok(/<KakaoBubbleIcon size=\{12\} \/>/.test(card), '카카오 버튼에 KakaoBubbleIcon 이 없다');
  ok(!/<LogIn size=\{15\} aria-hidden="true" \/>/.test(card), '카카오 버튼에 로그인 화살표(LogIn 15)가 남았다');
  ok(/aria-label=\{tr\('2단계 — 카카오로 로그인, 새 계정으로 시작'/.test(card), '카카오 aria-label 의 새 계정 안내가 바뀌었다');
  ok(/\{tr\('카카오로 로그인', 'Sign in with Kakao'\)\}/.test(card), "카카오 버튼 라벨이 대칭('카카오로 로그인')이 아니다");
  ok(!/카카오로 로그인 \(새 계정으로 시작\)/.test(card), "카카오 버튼에 '(새 계정으로 시작)' 이 남았다");
  ok(card.includes("{tr('또는 · Google은 지금 일정 그대로', 'or · Google keeps the plans as they are')}") && card.includes("{tr('또는 · 카카오는 새 계정이에요', 'or · Kakao starts a new account')}"), "구분선 문구('또는 · Google…' / '또는 · 카카오는 새 계정이에요')가 없다");
  ok(/data-testid="me-backup-login-demo-note"[\s\S]{0,700}?tr\('로그인은 데모에서 꺼져 있어요', 'Sign-in is off in this demo'\)/.test(card), '데모 안내가 중복 숫자 없는 문구가 아니다');
  ok(!/2단계 로그인은 데모에서 꺼져 있어요/.test(card), "데모 안내에 '2단계' 중복 숫자가 남았다");
  ok(/const backupSavePrimary = user\.is_guest;/.test(ss), '주 버튼 위계(backupSavePrimary = user.is_guest)가 바뀌었다');
  const icon = read('src/components/ui/KakaoBubbleIcon.tsx');
  ok(icon.includes('viewBox="0 0 24 24"') && icon.includes('data-testid="kakao-bubble-icon"') && icon.includes('aria-hidden="true"') && icon.includes('fill="currentColor"'), 'KakaoBubbleIcon 규격(viewBox·testid·aria-hidden·currentColor)이 다르다');
  ok((icon.match(/<path/g) ?? []).length === 1, 'KakaoBubbleIcon 말풍선 path 가 1개가 아니다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('me-backup-login-demo-note') && chk.includes('로그인은 데모에서 꺼져 있어요'), '화면 검사가 데모 안내 중복 숫자 정리를 확인하지 않는다');
  return 'KakaoBubbleIcon(말풍선 SVG 1 path · currentColor) · Google → 또는 구분선 → 카카오 순서 · 라벨 카카오로 로그인 · aria 새 계정 유지 · 데모 안내 2 로그인은 데모에서 꺼져 있어요';
});

/* ② */
check('② 05h 슬림 띠 현재 표기 + 지도 좌상단 칩 Globe2(지구본 · lucide-earth)', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/const compactWeatherNow = hasForecastRange && \(selectedDate \? !dayForecast : startIn > 15\);/.test(tb), '슬림 띠 예보 범위 밖 판정(compactWeatherNow)이 없다');
  ok(/data-testid="travelbar-weather-now"/.test(tb) && /tr\('현재', 'Now'\)/.test(tb), "슬림 띠 '현재' 표기(travelbar-weather-now)가 없다");
  ok(/compactWeatherNow && \(/.test(tb), "compactWeatherNow 조건부 렌더가 없다");
  const ma = code('src/components/map/MapAutoNotice.tsx');
  ok(/import \{ Globe2 \} from 'lucide-react'/.test(ma), 'MapAutoNotice 가 Globe2 를 import 하지 않는다');
  ok(!/Plane/.test(ma), 'MapAutoNotice 에 Plane 이 남았다');
  ok((ma.match(/<Globe2 size=\{10\} className="shrink-0 text-brand" \/>/g) ?? []).length === 2, 'MapAutoNotice 두 분기 모두 Globe2(10 · text-brand)가 아니다');
  ok(ma.includes('data-testid={testId}') && ma.includes('data-map-auto="basic"') && ma.includes('data-map-auto="google"'), 'MapAutoNotice testid/데이터 계약이 바뀌었다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('travelbar-weather-now') && chk.includes('lucide-earth'), '화면 검사가 현재 표기·지구본 칩을 확인하지 않는다');
  return "TravelBar compactWeatherNow + travelbar-weather-now('현재') · MapAutoNotice Plane → Globe2(10 · lucide-earth · 두 분기)";
});

/* ③ */
check("③ 05 접힘 페이월 '패스 복원' 옆 '(정식 결제 후)' 힌트", () => {
  const pro = code('src/components/ProModal.tsx');
  const metaAt = pro.indexOf('data-testid="pro-footer-meta"');
  ok(metaAt > 0, 'pro-footer-meta 가 없다');
  const meta = pro.slice(metaAt, metaAt + 2600);
  ok(/data-testid="pro-restore"/.test(meta), '패스 복원 버튼이 메타 행에 없다');
  ok(/data-testid="pro-restore-hint"/.test(meta) && /tr\('\(정식 결제 후\)', '\(after paid launch\)'\)/.test(meta), "'(정식 결제 후)' 힌트가 없다");
  const hintAt = meta.indexOf('data-testid="pro-restore-hint"');
  const restAt = meta.indexOf('data-testid="pro-restore"');
  ok(hintAt > restAt, '힌트가 패스 복원 버튼 뒤에 있지 않다');
  ok(/text-\[12px\] font-semibold leading-none text-ink-faint/.test(meta.slice(hintAt - 300, hintAt + 300)), '힌트가 12px 보조 톤이 아니다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('pro-restore-hint') && chk.includes('(정식 결제 후)'), "화면 검사가 '패스 복원' 힌트를 확인하지 않는다");
  return "pro-footer-meta: 패스 복원 알약 뒤 pro-restore-hint '(정식 결제 후)' 12px ink-faint";
});

/* ④ */
check('④ 05-guest-save-sheet 번호 배지 다이어트 — 버튼 배지 0 · 경로 줄 1/2·2/2 두 곳만 · 카카오 말풍선 · 라벨 대칭', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/import \{ KakaoBubbleIcon \} from '\.\/ui\/KakaoBubbleIcon'/.test(gs), 'GuestSaveSheet 가 KakaoBubbleIcon 을 import 하지 않는다');
  ok((gs.match(/<KakaoBubbleIcon size=\{12\} \/>/g) ?? []).length === 1, '카카오 말풍선 아이콘이 열림·접힘 두 곳에 없다');
  ok(!/<LogIn size=\{15\} \/>/.test(gs), '카카오 버튼에 LogIn 15 가 남았다');
  ok(!/카카오로 로그인 \(새 계정으로 시작\)/.test(gs), "저장 시트 카카오 라벨에 '(새 계정으로 시작)' 이 남았다");
  ok((gs.match(/tr\('카카오로 로그인', 'Sign in with Kakao'\)/g) ?? []).length === 1, '저장 시트 카카오 라벨이 대칭이 아니다');
  /* 버튼 배지 1/2·2/2 가 남지 않았는지: 경로 블록 밖에서 1/2·2/2 span 이 없어야 한다 */
  const pathAt = gs.indexOf('data-testid="guest-sheet-backup-path"');
  const pathEnd = gs.indexOf('</p>', pathAt);
  ok(pathAt > 0 && pathEnd > pathAt, 'guest-sheet-backup-path 블록이 없다');
  const pathBlock = gs.slice(pathAt, pathEnd);
  const outside = gs.slice(0, pathAt) + gs.slice(pathEnd);
  /* v23.194 02 — 경로 줄 1/2·2/2 배지도 걷는다(번호는 단계 칩 한 줄로 단일화 · 경로는 아이콘 두 줄). */
  ok(!/>\s*1\/2\s*<\/span>/.test(pathBlock) && !/>\s*2\/2\s*<\/span>/.test(pathBlock), '경로 줄에 1/2·2/2 배지가 남았다(v23.194 02)');
  ok(/<Download size=\{12\}/.test(pathBlock) && /<FolderOpen size=\{12\}/.test(pathBlock), '경로 줄 아이콘(Download · FolderOpen)이 없다(v23.194 02)');
  ok(!/>\s*1\/2\s*<\/span>/.test(outside) && !/>\s*2\/2\s*<\/span>/.test(outside), '경로 줄 밖(버튼 등)에 1/2·2/2 배지가 남았다');
  /* v23.194 02 — Google 버튼의 '2' 번호 배지도 걷어 카카오 버튼과 대칭으로 맞춘다. */
  ok(!/aria-hidden="true"\s*>\s*\n\s*2\s*\n\s*<\/span>/.test(gs), "Google 버튼의 '2' 배지가 남았다(v23.194 02)");
  ok(/1 백업 파일 저장/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), '단계 칩 1 → 2 → 3 이 바뀌었다');
  ok(pathBlock.includes("tr('다운로드 › moaplan-backup-날짜.json'") && pathBlock.includes("마이 › '백업 파일에서 복원'"), '경로 문구가 바뀌었다');
  const chk = read('scripts/v23156-check.mjs');
  ok(chk.includes('guest-sheet-backup-path') && chk.includes('badges === 0'), '화면 검사가 배지 다이어트를 확인하지 않는다');
  return '버튼 배지 1/2·2/2 6개 제거 → 경로 줄 1/2·2/2 두 곳만 · 단계 칩 유지 · 카카오 말풍선 2곳 · 라벨 카카오로 로그인(2곳)';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.194 (v23.194) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.194' && pkg.version === '0.8.194', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23156:unit'] === 'string', 'verify:v23156:unit 미등록');
  ok(typeof scripts['verify:v23156'] === 'string', 'verify:v23156 미등록');
  ok(typeof scripts['v23156-live-shots'] === 'string', 'v23156-live-shots 미등록');
  ok(read('scripts/v23155-unit-entry.ts').length > 0 && read('scripts/v23155-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.194 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
